package server

import (
	"fmt"
	"github.com/google/uuid"
	"pending/internal/game"
	"pending/internal/sim"
	"strings"
)

// Keep stable IDs alongside the message, even when the displayed wording changes.
func (r Repo) tagged(t game.Clock, code int, body string, mine bool, key, pr string) {
	id := uuid.NewString()
	if r.exec("insert into chat_messages(id,game_save_id,conversation_id,body,mine,is_read,day,minute) select ?,?,id,?,?,?,?,? from chat_conversations where game_save_id=? and code=?", id, r.save, body, mine, mine, t.CurrentDay, t.CurrentMinute, r.save, code) > 0 {
		r.recordCareer("dialogue", id, M{"key": key, "pr": pr, "contact": code, "mine": mine})
	}
}

func (r Repo) exchange(t game.Clock, code int, body, reply string) {
	line, pr, _ := strings.Cut(body, " · ")
	entry, ok := dialogueLines[line]
	if !ok {
		r.chat(t, code, body, true)
		r.chat(t, code, reply, false)
		return
	}
	r.tagged(t, code, body, true, entry.Key, pr)
	r.chat(t, code, reply, false)
}

func (r Repo) prompt(t game.Clock, key, pr string) {
	scene := dialogueLines[dialogueKeys[key]]
	if pr != "" && r.count("select count(*) from career_records where game_save_id=? and kind='dialogue' and detail->>'mine'='false' and detail->>'key'=? and detail->>'pr'=? and day>=?", r.save, key, pr, t.CurrentDay-1) > 0 {
		return
	}
	if len(scene.Lines) == 0 {
		return
	}
	n := r.c.Counts["scene/"+key]
	r.c.Counts["scene/"+key] = n + 1
	body := scene.Lines[n%len(scene.Lines)]
	if pr != "" {
		body = pr + " · " + body
	}
	actor := scene.Actor
	if key == "dispatch" {
		actor = r.count("select vendor+9 from purchase_requests where game_save_id=? and pr_number=?", r.save, pr)
	}
	r.tagged(t, actor, body, false, key, pr)
	r.notice(t, "OfficeChat", "Chat", body)
}

func (r Repo) initiative(t game.Clock) {
	if t.CurrentMinute >= 1020 || t.CurrentMinute < 555 {
		return
	}
	c := r.c.Counts
	if t.CurrentMinute >= 720 && t.CurrentMinute < 840 && c["lunchDay"] != t.CurrentDay {
		c["lunchDay"] = t.CurrentDay
		key := []string{"coffee", "photo", "group"}[(t.CurrentDay-1)%3]
		if key == "coffee" && c["answer/taste"]+c["answer/milk"] > 0 && c["scene/coffeeAgain"] == 0 {
			key = "coffeeAgain"
		}
		if key == "photo" && c["answer/stamp"]+c["answer/mug"] > 0 && c["scene/album"] == 0 {
			key = "album"
		}
		actor := dialogueLines[dialogueKeys[key]].Actor
		if r.count("select count(*) from chat_messages m join chat_conversations c on c.id=m.conversation_id where c.game_save_id=? and c.code=? and not m.is_read and m.day=?", r.save, actor, t.CurrentDay) == 0 {
			r.prompt(t, key, "")
		}
	}
	if c["workDay"] == t.CurrentDay || t.CurrentMinute >= 960 {
		return
	}
	c["workDay"] = t.CurrentDay
	rows := r.many(`select pr_number,title,status from purchase_requests p where game_save_id=? and status not in ('Completed','Draft')
 and not exists(select 1 from career_records d where d.game_save_id=p.game_save_id and d.kind='initiative' and d.detail->>'pr'=p.pr_number and d.day>=?)
 order by case when p.code=0 and ?=1 then 0 when status='Approved' then 1 when deadline_day<=? then 2 when priority='Urgent' then 3 else 4 end,deadline_day,code`, r.save, t.CurrentDay-2, t.CurrentDay, t.CurrentDay)
	if len(rows) == 0 {
		return
	}
	// An expired prompt may be retried, but a completed scene should not
	// award the same decision again just because the request is still open.
	answered := map[[2]string]bool{}
	for _, d := range r.many("select detail->>'pr' pr,detail->>'key' choice from career_records where game_save_id=? and kind='storyDecision' and detail->>'pr'<>''", r.save) {
		scene := dialogueLines[dialogueKeys[d["choice"].(string)]].Scene
		answered[[2]string{d["pr"].(string), scene}] = true
	}
	for _, row := range rows {
		pr := row["pr_number"].(string)
		key := "due"
		switch row["status"] {
		case "Approved":
			key = "dock"
		case "Rejected":
			key = "revise"
		case "Pending Approval":
			key = "managerCheck"
		default:
			if strings.Contains(strings.ToLower(row["title"].(string)), "laptop") {
				key = "rush"
			}
		}
		if answered[[2]string{pr, key}] {
			continue
		}
		if r.recordCareer("initiative", fmt.Sprint(t.CurrentDay), M{"pr": pr, "key": key}) {
			r.prompt(t, key, pr)
		}
		return
	}
}

func (r Repo) storyReply(t game.Clock, code int, entry dialogueChoice, pr string) string {
	scene := dialogueLines[dialogueKeys[entry.Scene]]
	rows := r.many(`select entity,day from career_records where game_save_id=? and kind='dialogue' and detail->>'mine'='false' and (detail->>'contact')::int=? and detail->>'key'=? and detail->>'pr'=? and day>=? order by created_at desc limit 1`, r.save, code, entry.Scene, pr, t.CurrentDay-1)
	if (scene.Actor >= 0 && scene.Actor != code) || len(rows) == 0 {
		return "Kita bahas lagi kalau topiknya masih relevan, ya."
	}
	if pr != "" {
		docs := r.many("select status from purchase_requests where game_save_id=? and pr_number=?", r.save, pr)
		if len(docs) == 0 {
			return "Nomor permintaannya belum ditemukan."
		}
		status := docs[0]["status"]
		delivery := entry.Scene == "dispatch" || entry.Scene == "dock" || entry.Scene == "truck"
		revision := entry.Scene == "revise" || entry.Scene == "reviewRejection"
		if status == "Completed" || (status == "Rejected") != revision || (entry.Scene != "managerCheck" && (status == "Approved") != delivery) {
			return "Tahap ini sudah lewat. Cek perkembangan terakhir di ProcureERP, ya."
		}
	}
	if !r.recordCareer("storyDecision", rows[0]["entity"].(string), M{"pr": pr, "key": entry.Key, "contact": code}) {
		return "Sudah kita bahas tadi. Aku pegang keputusan sebelumnya, ya."
	}
	r.c.Counts["answer/"+entry.Key]++
	if entry.Delta != 0 {
		r.relate(t, code, entry.Delta, "conversation", pr, entry.Line, 30)
	}
	if entry.Next != "" {
		r.prompt(t, entry.Next, pr)
	}
	if entry.Score != 0 && pr != "" {
		r.recordCareer("teamDecision", fmt.Sprint(t.CurrentDay, "/", pr), M{"contact": code, "pr": pr, "key": entry.Key, "score": entry.Score, "body": pr + " · " + entry.Line + " — " + entry.Reply})
		if entry.Score < 0 && code != 5 {
			r.chat(t, 5, pr+" · Coba cek lagi dampaknya ke tim. Kalau mentok, ajak gue bahas prioritasnya.", false)
		}
	}
	return entry.Reply
}

func (r Repo) tone(t game.Clock, code int, entry dialogueChoice, answer string) string {
	key := fmt.Sprintf("said/%d/%s", code, entry.Key)
	n := r.c.Counts[key]
	r.c.Counts[key]++
	if entry.Key == "late" {
		r.c.Counts[fmt.Sprint("upset/", code)] = t.CurrentDay
	}
	if entry.Key == "repair" {
		delete(r.c.Counts, fmt.Sprint("upset/", code))
	}
	if (len(entry.Variants) == 0 && entry.Warm == "" && entry.Guarded == "") || answer != entry.Reply {
		return answer
	}
	v := r.many("select trust,mood from npc_states where game_save_id=? and code=?", r.save, code)
	if len(v) == 0 {
		return answer
	}
	state := v[0]
	trust := num(state, "trust")
	mood := state["mood"].(string)
	if r.c.Counts[fmt.Sprint("upset/", code)] == t.CurrentDay {
		mood = "Impatient"
	}
	return varied(entry.Key, n, trust, mood, sim.Availability(code, t.CurrentDay, t.CurrentMinute), answer)
}

func varied(key string, n, trust int, mood, availability, answer string) string {
	entry := dialogueLines[dialogueKeys[key]]
	if entry.Guarded != "" && (trust < 48 || mood == "Frustrated" || mood == "Impatient" || mood == "Hesitant") {
		return entry.Guarded
	}
	if availability == "IN_MEETING" || availability == "BUSY" {
		return "Waktu saya sebentar, ya. " + answer
	}
	if entry.Warm != "" && (trust >= 55 || mood == "Friendly" || mood == "Interested") && n%2 == 0 {
		return entry.Warm
	}
	if idx := n % (len(entry.Variants) + 1); idx > 0 {
		return entry.Variants[idx-1]
	}
	return answer
}

// Only completed working weeks count. Save the marker in the same transaction as the memory.
func (r Repo) weeklyFeedback(t game.Clock) {
	if t.CurrentDay <= 1 || (t.CurrentDay-1)%5 != 0 {
		return
	}
	rows := r.many(`select n.code,n.trust,sum((d.detail->>'score')::int)::int net,
 (array_agg(d.detail->>'pr' order by d.day desc,d.created_at desc))[1] pr
 from career_records d join npc_states n on n.game_save_id=d.game_save_id and n.code=(d.detail->>'contact')::int
 where d.game_save_id=? and d.kind='teamDecision' and d.day between ? and ?
 group by n.code,n.trust order by n.code`, r.save, t.CurrentDay-5, t.CurrentDay-1)
	for _, row := range rows {
		code, net, trust := num(row, "code"), num(row, "net"), num(row, "trust")
		if net == 0 {
			continue
		}
		id := fmt.Sprint(t.CurrentDay, "/", code)
		pr := row["pr"].(string)
		delta := sim.Bound(trust+max(-3, min(3, net))) - trust
		if !r.recordCareer("weeklyFeedback", id, M{"contact": code, "pr": pr, "delta": delta}) {
			continue
		}
		body := "Minggu lalu koordinasi kita lancar. Aku lebih yakin mengandalkanmu."
		if net < 0 {
			body = "Minggu lalu koordinasi kita kurang lancar. Tolong kabari aku lebih awal kalau ada risiko."
		}
		line := fmt.Sprintf("%s · %s (Kepercayaan %+d)", pr, body, delta)
		if delta != 0 {
			r.relate(t, code, delta, "weeklyFeedback", pr, line, 50)
		}
		r.chat(t, code, line, false)
		r.notice(t, "OfficeChat", "Chat", line)
	}
}
