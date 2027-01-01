package server

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"fmt"
	"pending/internal/game"
	"strings"
)

//go:embed choices.json
var choiceData []byte

type dialogueChoice struct {
	Actor, Score               int
	Lines, Variants            []string
	Scene, Next, Warm, Guarded string
	Key, Line, Reply           string
	Delta                      int
	Target                     *int
	Incoming                   string
}

var dialogueLines = map[string]dialogueChoice{}
var dialogueKeys = map[string]string{}

func init() {
	var choices []dialogueChoice
	if err := json.Unmarshal(bytes.TrimPrefix(choiceData, []byte{0xef, 0xbb, 0xbf}), &choices); err != nil {
		panic(err)
	}
	for _, entry := range choices {
		dialogueLines[entry.Line] = entry
		dialogueKeys[entry.Key] = entry.Line
	}
}

func (r Repo) choiceReply(t game.Clock, code int, body string) (string, bool) {
	line, pr, _ := strings.Cut(body, " · ")
	entry, ok := dialogueLines[line]
	if !ok || len(entry.Lines) > 0 {
		return "", false
	}
	if entry.Scene != "" {
		return r.storyReply(t, code, entry, pr), true
	}
	answer := entry.Reply
	if entry.Target != nil {
		sender := r.one("select name from chat_conversations where game_save_id=? and code=?", r.save, code)
		name := sender["name"].(string)
		if code >= 9 {
			name += " (supplier)"
		}
		return r.refer(t, entry, pr, name, code), true
	}
	if entry.Key == "deadline" || entry.Key == "status" || entry.Key == "promise" || entry.Key == "update" {
		docs := r.many("select status,deadline_day from purchase_requests where game_save_id=? and pr_number=?", r.save, pr)
		if len(docs) == 0 {
			return "Boleh cek lagi nomor permintaannya?", true
		}
		d := docs[0]
		if entry.Key == "deadline" {
			answer = fmt.Sprintf("Target %s hari kerja ke-%d. Itu tanggal kebutuhan, ya.", pr, num(d, "deadline_day"))
		}
		if entry.Key == "status" || entry.Key == "update" {
			stage := map[string]string{
				"Draft":            "masih berupa draf. Cek spesifikasinya dulu.",
				"Submitted":        "baru diajukan. Coba cek detailnya di ProcureERP.",
				"In Review":        "sedang ditinjau. Kalau sudah cocok, minta penawaran.",
				"RFQ":              "sudah masuk tahap penawaran. Bandingkan harga dan waktu kirimnya.",
				"Pending Approval": "masih menunggu persetujuan di Approval Center.",
				"Approved":         "sudah disetujui. Cek jadwal kirimnya di PO.",
				"Rejected":         "ditolak. Baca catatan penolakannya dulu sebelum revisi.",
				"Completed":        "sudah selesai. Penerimaan barangnya sudah tercatat.",
			}[d["status"].(string)]
			if entry.Key == "status" {
				answer = pr + " " + stage
			} else if r.count(`select count(*) from chat_messages m join chat_conversations c on c.id=m.conversation_id
 left join career_records d on d.game_save_id=m.game_save_id and d.kind='dialogue' and d.entity=m.id::text
 where c.game_save_id=? and c.code=? and m.mine and m.day=? and ((d.detail->>'key'='promise' and d.detail->>'pr'=?) or (d.id is null and m.body=?))`, r.save, code, t.CurrentDay-1, pr, dialogueKeys["promise"]+" · "+pr) > 0 {
				answer = "Makasih sudah memberi kabar sesuai janji. " + pr + " " + stage
				r.recordCareer("teamDecision", fmt.Sprint(t.CurrentDay, "/", pr), M{"contact": code, "pr": pr, "key": "kept", "score": 1, "body": pr + " · Menepati janji memberi kabar."})
			}
		}
	}
	if entry.Delta != 0 && r.count("select count(*) from npc_states where game_save_id=? and code=?", r.save, code) > 0 {
		r.relate(t, code, entry.Delta, "chat", pr, line, 25)
	}
	return r.tone(t, code, entry, answer), true
}

func (r Repo) refer(t game.Clock, entry dialogueChoice, pr, source string, from int) string {
	target := *entry.Target
	docs := r.many(`select p.status,s.supplier_code vendor from purchase_requests p
 left join purchase_orders o on o.game_save_id=p.game_save_id and o.purchase_request_id=p.id
 left join suppliers s on s.id=o.supplier_id where p.game_save_id=? and p.pr_number=?`, r.save, pr)
	if len(docs) == 0 {
		return "Nomor permintaannya belum ditemukan."
	}
	if target == 9 {
		if docs[0]["vendor"] == nil || docs[0]["status"] != "Approved" {
			return "Belum ada PO aktif untuk supplier ini."
		}
		target += num(docs[0], "vendor")
	}
	if target == from || r.count("select count(*) from chat_conversations where game_save_id=? and code=?", r.save, target) == 0 {
		return "Kontaknya belum tersedia."
	}
	line := pr + " · Info dari " + source + " · " + entry.Incoming
	if r.count(`select count(*) from chat_messages m join chat_conversations c on c.id=m.conversation_id
 where c.game_save_id=? and c.code=? and m.day=? and m.body=?`, r.save, target, t.CurrentDay, line) > 0 {
		return "Sudah saya teruskan hari ini. Cek percakapannya di OfficeChat."
	}
	r.tagged(t, target, line, false, entry.Key, pr)
	r.notice(t, "OfficeChat", "Chat", line)
	return entry.Reply
}

func (r Repo) promisedUpdates(t game.Clock) {
	rows := r.many(`with actions as (
 select m.day,m.conversation_id,coalesce(d.detail->>'pr',split_part(m.body,' · ',2)) pr,
 coalesce(d.detail->>'key',case split_part(m.body,' · ',1) when ? then 'promise' when ? then 'update' end) action
 from chat_messages m left join career_records d on d.game_save_id=m.game_save_id and d.kind='dialogue' and d.entity=m.id::text
 where m.game_save_id=? and m.mine and m.day between ? and ?)
 select distinct c.code,p.pr_number,p.status,a.day from actions a
 join chat_conversations c on c.id=a.conversation_id
 join purchase_requests p on p.game_save_id=c.game_save_id and p.pr_number=a.pr
 where a.action='promise' and not exists(select 1 from actions u where u.conversation_id=a.conversation_id and u.day=a.day+1 and u.action='update' and u.pr=a.pr)`, dialogueKeys["promise"], dialogueKeys["update"], r.save, t.CurrentDay-2, t.CurrentDay-1)
	for _, row := range rows {
		code := num(row, "code")
		pr := row["pr_number"].(string)
		if num(row, "day") == t.CurrentDay-1 {
			line := "Pagi! Kemarin kamu janji kasih kabar. Gimana perkembangan " + pr + "?"
			if row["status"] == "Completed" {
				line = pr + " sudah selesai. Terima kasih sudah mengurusnya!"
			}
			r.chat(t, code, line, false)
			r.notice(t, "OfficeChat", "Chat", line)
			continue
		}
		if row["status"] == "Completed" {
			continue
		}
		line := "Kemarin aku menunggu kabar soal " + pr + ". Kalau belum ada perubahan, bilang saja ya."
		r.exec("insert into career_records(game_save_id,kind,entity,day,detail) values(?,'teamDecision',?,?,?) on conflict do nothing", r.save, fmt.Sprint(t.CurrentDay, "/", pr), t.CurrentDay, jsonText(M{"contact": code, "pr": pr, "key": "missed", "score": -1, "body": pr + " · Janji memberi kabar terlewat."}))
		if r.count("select count(*) from npc_states where game_save_id=? and code=?", r.save, code) > 0 {
			r.relate(t, code, -2, "chat", pr, line, 30)
		}
		r.chat(t, code, line, false)
		r.notice(t, "OfficeChat", "Chat", line)
	}
}
