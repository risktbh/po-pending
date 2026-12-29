package dialogue

import (
	"fmt"
	"regexp"
	"strings"
)

// History is newest first, scoped to a single conversation.
type Turn struct {
	Text string
	Mine bool
}
type Chat struct {
	Code, Trust        int
	Availability, Mood string
	History            []Turn
}
type Document struct {
	Number, Title, Status, Order string
	ETA, Deadline                int
}

var reference = regexp.MustCompile(`\b(pr|po)[ -]*(\d{4,})\b`)
var percent = regexp.MustCompile(`\b([0-9]{1,2})\s*%`)
var separators = regexp.MustCompile(`[^a-z0-9%]+`)

var aliases = strings.NewReplacer(" blm ", " belum ", " udh ", " sudah ", " udah ", " sudah ", " gmn ", " gimana ", " brp ", " berapa ", " kpn ", " kapan ", " knp ", " kenapa ", " sy ", " saya ", " lptop ", " laptop ", " leptop ", " laptop ", " gmnnya ", " gimana ", " barangnya ", " barang ", " diskonnya ", " diskon ", " harganya ", " harga ", " approvalnya ", " approval ")

func clean(s string) string {
	s = strings.ToLower(s)
	return aliases.Replace(" " + strings.TrimSpace(separators.ReplaceAllString(s, " ")) + " ")
}
func has(s string, alternatives ...string) bool {
	for _, a := range alternatives {
		if strings.Contains(s, " "+a+" ") {
			return true
		}
	}
	return false
}
func Gratitude(s string) bool {
	return has(clean(s), "terima kasih", "makasih", "makasi", "mksh", "trims", "thanks", "thank you", "thx", "tks")
}
func (c Chat) pick(lines ...string) string {
	for _, line := range lines {
		used := false
		for _, h := range c.History {
			if !h.Mine && strings.Contains(h.Text, line) {
				used = true
				break
			}
		}
		if !used {
			return line
		}
	}
	for _, h := range c.History {
		if !h.Mine {
			if strings.Contains(h.Text, lines[0]) {
				return lines[1]
			}
			break
		}
	}
	return lines[0]
}

// MatchDocuments prefers exact identifiers. Never silently replace an unknown ID with a title match.
func MatchDocuments(text string, docs []Document) []Document {
	refs := reference.FindAllStringSubmatch(text, -1)
	var matches []Document
	best := 0
	for _, d := range docs {
		if len(refs) > 0 {
			for _, m := range refs {
				id := strings.ToUpper(m[1]) + "-" + m[2]
				if id == d.Number || id == d.Order {
					matches = append(matches, d)
					break
				}
			}
			continue
		}
		score := 0
		for _, word := range strings.Fields(clean(d.Title)) {
			if len(word) >= 2 && !has(" baru karyawan ruang kantor kerja ", word) && has(text, word, word+"nya") {
				score++
			}
		}
		if score > best {
			matches = nil
			best = score
		}
		if score > 0 && score == best {
			matches = append(matches, d)
		}
	}
	return matches
}
func (c Chat) Reply(message string, lookup func(string) []Document) string {
	switch c.Availability {
	case "OFFLINE":
		return "Jam kerja sudah selesai. Pesanmu masuk, kita lanjut besok ya."
	case "ON_LEAVE":
		return "Aku sedang cuti. Kalau mendesak, bisa hubungi tim dulu?"
	}
	s := clean(message)
	supplier := c.Code >= 9 && c.Code < 109
	busy := c.Availability == "BUSY" || c.Mood == "Impatient" || c.Mood == "Frustrated"
	intro := ""
	switch c.Availability {
	case "IN_MEETING":
		intro = "Saya sedang rapat, jadi saya jawab singkat ya. "
	case "LUNCH":
		intro = "Lagi istirahat makan siang nih. "
	case "BUSY":
		intro = "Lagi dikejar tenggat, tapi saya bisa jawab sebentar. "
	}
	if !reference.MatchString(s) && has(s, "makan", "makan siang", "udah mam", "sudah mam") && !has(s, "konsumsi", "pr", "po") {
		switch c.Availability {
		case "IN_MEETING":
			return "Belum sempat, saya masih rapat. Kamu sudah makan?"
		case "LUNCH":
			return "Pas banget, lagi makan nih. Kamu juga sudah istirahat?"
		}
		if c.Code == 5 {
			return c.pick("Belum nih, mau bareng ke kantin?", "Baru mau ke kantin. Kamu mau titip apa?")
		}
		return c.pick("Belum sempat. Kamu sendiri sudah makan?", "Baru mau cari makan. Kamu sudah istirahat?")
	}
	if !reference.MatchString(s) && has(s, "apa kabar", "gimana kabarnya", "gmn kabarnya", "sehat") && !has(s, "pr", "po", "barang", "laptop", "pengiriman") {
		if busy {
			return "Agak kewalahan hari ini, tapi masih aman. Kamu gimana?"
		}
		return intro + c.pick("Baik, makasih sudah nanya. Kamu gimana?", "Sejauh ini lancar. Gimana harimu?")
	}
	if !reference.MatchString(s) && has(s, "lagi apa", "sibuk", "lagi rapat", "lagi meeting", "ada waktu", "bisa ganggu", "boleh tanya", "boleh nanya") && !has(s, "pr", "po", "approval", "laptop", "harga") {
		if intro != "" {
			return intro + "Ada apa?"
		}
		return c.pick("Bisa, saya dengarkan. Ada apa?", "Ada waktu kok. Mau bahas apa?")
	}
	if !reference.MatchString(s) && !has(s, "barang", "pesanan", "supplier", "approval", "pr", "po", "pengiriman") {
		if has(s, "grogi", "presentasi", "gugup", "deg degan", "demam panggung") {
			if c.Code == 5 {
				return "Grogi itu wajar, kok. Mau latihan pembukaannya sama gue dulu?"
			}
			return "Mulai dari bagian yang paling kamu kuasai dulu. Mau coba latihan sebentar?"
		}
		if has(s, "lupa mau ngomong", "takut lupa", "blank", "lupa ngomong") {
			return "Coba tulis kata kuncinya di kartu kecil. Kalau mendadak lupa, ambil napas dan lihat kartunya sebentar."
		}
	}
	if !reference.MatchString(s) && has(s, "capek", "lelah", "pusing", "bingung", "stres", "stress") && !has(s, "pr", "po", "approval", "rfq", "laptop") {
		return c.pick("Kedengarannya berat. Bagian mana yang paling bikin kamu kepikiran?", "Pelan-pelan dulu ya. Mau kita urutkan satu per satu?")
	}
	discount := has(s, "diskon", "potongan", "nego", "negoisasi", "negosiasi", "harga", "ongkir", "penawaran", "quotation") || percent.MatchString(s)
	delivery := has(strings.ReplaceAll(s, " tiba tiba ", " "), "sampai", "sampainya", "datang", "tiba", "kirim", "dikirim", "pengiriman", "eta", "kapan", "telat")
	approval := has(s, "approval", "approve", "disetujui", "persetujuan", "diapprove", "acc", "ttd", "tanda tangan")
	work := approval || discount || delivery || has(s, "pr", "po", "rfq", "status", "statusnya", "progres", "progress", "budget", "anggaran", "barang", "deadline", "invoice")
	follow := has(s, "itu", "tadi", "yang tadi", "lanjut", "terus", "lalu", "gimana", "gmn", "kenapa", "kok", "sudah", "udah", "belum", "kapan", "berapa", "maksudnya", "selanjutnya", "berikutnya")
	if !work && !reference.MatchString(s) && len(c.History) > 0 && !c.History[0].Mine {
		last := clean(c.History[0].Text)
		if has(last, "sudah ada revisinya", "sudah kasih penawaran tertulis") {
			if has(s, "belum", "blm", "ga", "nggak", "tidak") {
				return "Minta supplier kirim revisi tertulis dulu ya, supaya angka yang diajukan sama dengan yang disepakati."
			}
			if has(s, "sudah", "udh", "ada", "iya", "ada pak") {
				return "Oke, cocokkan total dan ongkir di revisinya. Kalau sudah sesuai, pakai quotation itu saat mengajukan approval."
			}
		}
		if has(last, "kamu gimana", "gimana harimu") && has(s, "baik", "aman", "lancar", "sehat") {
			return "Syukurlah. Ada yang bisa saya bantu hari ini?"
		}
		if has(last, "makan", "kantin") && has(s, "ayo", "yuk", "boleh", "gas") {
			return "Yuk, ketemu di kantin ya."
		}
	}
	if supplier && discount {
		if p := percent.FindString(s); p != "" {
			return intro + "Kak, untuk usulan " + p + " itu, pilih quotation di menu negosiasi dan kirim angkanya di sana ya. Harga belum berubah."
		}
		return intro + c.pick("Untuk barang yang mana, Kak? Buka menu negosiasi di atas supaya kita bisa cek penawarannya.", "Kak, pilih quotation dulu ya. Kita bisa bahas harga dan ongkir di menu negosiasi.")
	}
	if !supplier && has(s, "budget", "anggaran") && !reference.MatchString(s) && !has(s, "laptop", "kertas") {
		return intro + "Coba buka Finance. Lihat saldo yang masih tersedia setelah komitmen PO. Kamu mau cek anggaran untuk PR yang mana?"
	}
	docs := lookup(s)
	if len(docs) == 0 && !reference.MatchString(s) && (work || follow) {
		for _, h := range c.History {
			prev := clean(h.Text)
			if has(prev, "makan", "kantin", "apa kabar", "istirahat", "kabar", "capek") && !reference.MatchString(prev) {
				if !work && has(prev, "makan", "kantin", "istirahat") {
					if has(s, "belum", "blm") {
						return "Jangan lupa makan ya. Mau istirahat sebentar dulu?"
					}
					if has(s, "sudah", "udah", "udh") {
						return "Syukurlah. Tadi makan apa?"
					}
				}
				break
			}
			docs = lookup(prev)
			if len(docs) > 0 || reference.MatchString(prev) {
				break
			}
		}
	}
	if len(docs) > 1 {
		return intro + "Yang kamu maksud " + docs[0].Number + " (" + docs[0].Title + ") atau " + docs[1].Number + " (" + docs[1].Title + ")?"
	}
	if len(docs) == 1 {
		return c.documentReply(docs[0], s, intro, supplier, discount, delivery)
	}
	if reference.MatchString(s) {
		return intro + "Nomor itu belum saya temukan. Bisa cek lagi nomor PR atau PO-nya?"
	}
	if work {

		if supplier {
			return intro + "Boleh kirim nomor PO yang ditujukan ke kami, Kak? Saya perlu itu untuk cek pengirimannya."
		}
		if approval {
			return intro + "Yang mau diajukan untuk approval itu PR yang mana? Sebut nomor atau nama barangnya ya."
		}
		if delivery {
			return intro + "Pengiriman barang yang mana? Kirim nomor PO atau nama barangnya ya."
		}
		return intro + "Untuk barang apa ya? Nomor PR atau PO juga bisa."
	}
	if Gratitude(message) {
		if c.Code == 5 {
			return c.pick("Sama-sama, bro. Kalau mentok lagi, kabarin aja.", "Santai, kita satu tim kok.")
		}
		return c.pick("Sama-sama, senang bisa bantu.", "Dengan senang hati.", "Siap, kabari kalau ada yang masih kurang jelas ya.")
	}
	if has(s, "siap", "oke", "ok", "baik", "sip", "noted", "siapp", "saya cek", "aku cek") {
		return c.pick("Oke, kabari kalau ada kendala ya.", "Sip, saya tunggu kabarnya.")
	}
	if has(s, "halo", "hallo", "haloo", "hai", "hi", "hey", "pagi", "siang", "sore", "malam", "permisi", "assalamualaikum", "ping") && len(strings.Fields(s)) <= 4 || has(s, "pak", "bu", "bro", "mas", "kak") && len(strings.Fields(s)) == 1 {
		if busy {
			return intro + "Ada yang mendesak?"
		}
		if supplier {
			return intro + c.pick("Halo, Kak. Lagi cari barang apa?", "Halo, ada yang bisa kami bantu?")
		}
		if c.Code == 5 {
			return intro + c.pick("Hei, gimana hari ini? Ada yang nyangkut?", "Yo, ada apa nih?")
		}
		if c.Trust >= 70 {
			return intro + c.pick("Hai, senang dengar kabarmu. Gimana hari ini?", "Halo lagi! Ada cerita apa?")
		}
		return intro + c.pick("Halo, ada yang bisa saya bantu?", "Iya, saya dengarkan. Ada apa?", "Halo juga. Mau bahas apa?")
	}
	return intro + c.pick("Maaf, saya belum menangkap maksudnya. Bisa ceritakan sedikit lagi?", "Boleh kasih contoh biar saya nggak salah paham?", "Bagian mana yang ingin kita bahas dulu?")
}

func (c Chat) documentReply(d Document, s, intro string, supplier, discount, delivery bool) string {
	subject := d.Number + " (" + d.Title + ")"
	if supplier {
		subject = d.Order
	}
	if d.Order != "" && !supplier {
		subject += " · " + d.Order
	}
	if discount && !supplier && d.Order == "" {
		if p := percent.FindString(s); p != "" {
			return intro + "Kalau potongan " + p + " untuk " + subject + " sudah tertulis di quotation, cek juga ongkir dan masa berlakunya sebelum diajukan. Sudah ada revisinya?"
		}
		return intro + "Untuk " + subject + ", coba bandingkan total setelah ongkir. Supplier sudah kasih penawaran tertulis?"
	}
	switch d.Status {
	case "Completed":
		return intro + subject + " sudah selesai. Penerimaan barang sudah tercatat."
	case "Approved":
		return intro + fmt.Sprintf("%s sudah disetujui. Estimasi barang tiba hari ke-%d.", subject, d.ETA)
	case "Pending Approval":
		if c.Code == 0 {
			return intro + c.pick(subject+" sudah masuk antrean persetujuan saya. Cek pembanding harganya di Approval Center ya.", "Saya belum menyetujui "+subject+". Statusnya masih menunggu di Approval Center.")
		}
		return intro + subject + " masih menunggu persetujuan. Coba cek antreannya di Approval Center."
	case "Rejected":
		return intro + subject + " ditolak. Cek catatan penolakan sebelum revisi ya."
	}
	if delivery {
		return intro + subject + " belum punya PO, jadi belum ada jadwal kirim. Tenggat permintaannya hari ke-" + fmt.Sprint(d.Deadline) + "."
	}
	switch d.Status {
	case "Submitted":
		return intro + c.pick(subject+" baru diajukan. Cek spesifikasinya dulu di ERP sebelum minta persetujuan.", "Untuk "+subject+", langkah berikutnya review di ERP. Belum masuk antrean approval.")
	case "In Review":
		return intro + subject + " masih ditinjau. Kalau spesifikasinya sudah cocok, lanjutkan ke RFQ."
	case "RFQ":
		return intro + subject + " masih di tahap RFQ. Bandingkan penawarannya dulu, baru ajukan approval."
	}
	return intro + subject + " sekarang berstatus " + d.Status + "."
}
