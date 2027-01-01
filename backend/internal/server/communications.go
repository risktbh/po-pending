package server

import (
	"github.com/google/uuid"
	"pending/internal/game"
	"strings"
	"time"
)

func (r Repo) communication(a *API, c *C, op, id string, t game.Clock) {
	sid := r.save
	switch op {
	case "/conversations":
		var b struct {
			Employee *string
			Supplier *string
		}
		decode(c, &b)
		if (b.Employee == nil) == (b.Supplier == nil) {
			fail(422, "ONE_CONTACT_REQUIRED")
		}
		cid := uuid.NewString()
		if b.Supplier != nil {
			r.one("select id from suppliers where id=?", validID(*b.Supplier))
			r.exec("insert into chat_conversations(id,game_save_id,code,name,reply) select ?,?,supplier_code+9,contact_person,reply from suppliers where id=? on conflict do nothing", cid, sid, *b.Supplier)
		} else {
			r.one("select id from employees where id=?", validID(*b.Employee))
			r.exec("insert into chat_conversations(id,game_save_id,code,name,reply) select ?,?,case when employee_code<9 then employee_code else employee_code+100 end,name,communication_style from employees where id=? on conflict do nothing", cid, sid, *b.Employee)
		}
		r.exec("insert into chat_participants(game_save_id,conversation_id,employee_id,supplier_id) select ?,id,?,? from chat_conversations where game_save_id=? and id=?", sid, b.Employee, b.Supplier, sid, cid)
	case "/conversations/:id/messages", "/conversations/:id/read":
		conv := r.one("select c.id,c.code,s.mode,coalesce(n.trust,50) trust,coalesce(n.mood,'Neutral') mood from chat_conversations c join simulation_states s on s.game_save_id=c.game_save_id left join npc_states n on n.game_save_id=c.game_save_id and n.code=c.code where c.game_save_id=? and c.id=?", sid, id)
		if strings.HasSuffix(op, "read") {
			r.exec("update chat_messages set is_read=true where game_save_id=? and conversation_id=?", sid, id)
			return
		}
		var x struct {
			Body string `validate:"required,max=2000"`
		}
		a.input(c, &x)
		answer := r.reply(a, c, t, conv, x.Body)
		r.exchange(t, num(conv, "code"), x.Body, answer)
	case "/emails/:id/read", "/emails/:id/star", "/emails/:id/folder":
		if strings.HasSuffix(op, "folder") {
			var x struct {
				Folder string `validate:"oneof=Inbox Archive Trash Sent Drafts"`
			}
			a.input(c, &x)
			r.update("emails", id, M{"folder": x.Folder})
			return
		}
		var x struct {
			Value *bool `validate:"required"`
		}
		a.input(c, &x)
		if strings.HasSuffix(op, "star") {
			r.update("emails", id, M{"is_starred": *x.Value})
		} else {
			old := r.one("select is_read from emails where game_save_id=? and id=?", sid, id)
			if *x.Value && old["is_read"] == false {
				r.log(t, "read", id)
			}
			r.update("emails", id, M{"is_read": *x.Value})
		}
	case "/emails", "/emails/:id", "/emails/:id/reply", "/emails/:id/forward":
		if c.Request.Method == "DELETE" {
			r.update("emails", id, M{"folder": "Trash"})
			return
		}
		var x struct {
			Code    int64  `validate:"min=0,max=9007199254740991"`
			To      string `validate:"max=160"`
			Subject string `validate:"max=300"`
			Body    string `validate:"max=20000"`
			Folder  string `validate:"omitempty,oneof=Drafts Sent"`
		}
		a.input(c, &x)
		if x.Folder == "" {
			x.Folder = "Sent"
		}
		if x.Code > 0 && x.Code < 1000000 {
			fail(422, "RESERVED_MESSAGE_CODE")
		}
		if x.Code == 0 {
			x.Code = time.Now().UnixMicro()
		}
		data := M{"sender": "Me", "recipient": x.To, "subject": x.Subject, "body": x.Body, "folder": x.Folder, "is_read": true, "day": t.CurrentDay, "minute": t.CurrentMinute}
		if id != "" {
			p := r.one("select * from emails where game_save_id=? and id=?", sid, id)
			if op == "/emails/:id" {
				if p["folder"] != "Drafts" {
					fail(409, "NOT_DRAFT")
				}
			} else {
				data["parent_id"] = id
				data["purchase_request_id"] = p["purchase_request_id"]
				if strings.HasSuffix(op, "reply") {
					data["recipient"] = p["sender"]
					data["subject"] = "Re: " + p["subject"].(string)
				} else {
					data["subject"] = "Fwd: " + p["subject"].(string)
				}
			}
		}
		if x.Folder == "Sent" && (data["recipient"] == "" || data["subject"] == "" || x.Body == "") {
			fail(422, "INCOMPLETE_MESSAGE")
		}
		if op == "/emails/:id" {
			r.update("emails", id, data)
			r.exec("delete from email_recipients where game_save_id=? and email_id=?", sid, id)
		} else {
			id = uuid.NewString()
			data["id"] = id
			data["code"] = x.Code
			r.insert("emails", data)
		}
		r.insert("email_recipients", M{"email_id": id, "address": data["recipient"]})
		if x.Folder == "Sent" {
			for _, recipient := range r.many("select code from chat_conversations where game_save_id=? and name=? order by code limit 1", sid, data["recipient"]) {
				code := num(recipient, "code")
				line, _, _ := strings.Cut(x.Body, "\n\n— Pesan diteruskan —\n")
				if answer, ok := r.choiceReply(t, code, line); ok {
					r.exchange(t, code, line, answer)
					r.notice(t, "OfficeChat", "Chat", answer)
				}
			}
		}
	default:
		fail(404, "UNKNOWN_ACTION")
	}
}
