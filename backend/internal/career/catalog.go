package career

import (
	"strconv"
	"strings"
)

type Badge struct {
	Name, Goal, Key, Category string
	Target                    int
}

var Badges = []Badge{
	{"First Day, First Problem", "Complete the first purchase request review.", "review", "Procurement", 1},
	{"PO Finally Approved", "Issue the first valid purchase order.", "po", "Procurement", 1},
	{"Procurement Rookie", "Complete 5 procurement transactions.", "complete", "Procurement", 5},
	{"Purchasing Machine", "Complete 25 procurement transactions.", "complete", "Procurement", 25},
	{"Procurement Veteran", "Complete 100 procurement transactions.", "complete", "Procurement", 100},
	{"Paperwork Master", "Complete 20 transactions with complete documentation.", "complete", "Procurement", 20},
	{"Quality Guardian", "Detect 5 valid product defects.", "defect", "Procurement", 5},
	{"Invoice Detective", "Detect an invoice discrepancy.", "discrepancy", "Procurement", 1},
	{"Three-Way Champion", "Complete 20 successful invoice matches.", "complete", "Procurement", 20},
	{"Emergency Responder", "Resolve 5 critical procurement requests.", "urgent", "Procurement", 5},
	{"Nego Dulu, Pak!", "Complete the first successful negotiation.", "deal", "Negotiation", 1},
	{"Best Price Hunter", "Achieve a verified 10% commercial discount.", "discount", "Negotiation", 10},
	{"Free Ongkir Enjoyer", "Obtain free shipping through negotiation.", "free", "Negotiation", 1},
	{"Deal Maker", "Complete 10 successful negotiations.", "deal", "Negotiation", 10},
	{"Master Negotiator", "Complete 50 successful negotiations.", "deal", "Negotiation", 50},
	{"Last Offer", "Reach an agreement during the final negotiation round.", "last", "Negotiation", 1},
	{"Win-Win Solution", "Reach an agreement using alternative commercial terms.", "alternative", "Negotiation", 1},
	{"Smooth Talker", "Finish 5 positive negotiation sessions consecutively.", "streak", "Negotiation", 5},
	{"Hemat Pangkal Kaya", "Save Rp1.000.000 in realized eligible savings.", "saved", "Finance", 1000000},
	{"Budget Hero", "Save Rp10.000.000.", "saved", "Finance", 10000000},
	{"Financial Wizard", "Save Rp50.000.000.", "saved", "Finance", 50000000},
	{"Zero Discrepancy", "Complete a review period without financial discrepancies.", "reconciled", "Finance", 1},
	{"Money Well Spent", "Complete a meaningful monthly workload within budget.", "volume", "Finance", 1},
	{"First Payday", "Receive the first salary.", "payday", "Finance", 1},
	{"Personal Savings", "Accumulate Rp20.000.000 in personal savings.", "wealth", "Finance", 20000000},
	{"Welcome to Corporate Life", "Complete the tutorial.", "tutorial", "Career", 1},
	{"Naik Jabatan!", "Receive the first promotion.", "promoted", "Career", 1},
	{"Seniority Matters", "Become Senior Procurement Staff.", "senior", "Career", 1},
	{"Team Leader", "Become Procurement Supervisor.", "supervisor", "Career", 1},
	{"Specialist Mindset", "Choose the Specialist career path.", "specialist", "Career", 1},
	{"Manager Material", "Become Procurement Manager.", "manager", "Career", 1},
	{"The Executive", "Reach Chief Procurement Officer.", "chief", "Career", 1},
	{"Employee of the Month", "Achieve first place in the monthly ranking.", "first", "Career", 1},
	{"Everyone Knows You", "Reach high relationships with 5 NPCs.", "friends", "Relationship", 5},
	{"Supplier Bestie", "Reach trusted supplier status.", "trusted", "Relationship", 1},
	{"Conflict Resolver", "Resolve 5 supplier disputes.", "dispute", "Relationship", 5},
	{"Trusted Employee", "Reach high management trust.", "boss", "Relationship", 1},
	{"Team Player", "Help coworkers complete 10 eligible assignments.", "help", "Relationship", 10},
	{"Clean Hands", "Reject an inappropriate personal benefit.", "refused", "Integrity", 1},
	{"By the Book", "Complete 20 compliant procurement transactions.", "compliant", "Integrity", 20},
	{"Audit Ready", "Pass an eligible internal audit.", "audit", "Integrity", 1},
	{"Integrity First", "Maintain perfect integrity for a full review period.", "clean", "Integrity", 1},
	{"Inbox Zero", "Resolve all actionable inbox tasks for a working day.", "inbox", "Productivity", 1},
	{"Deadline Destroyer", "Complete 10 eligible requests before their deadlines.", "onTime", "Productivity", 10},
	{"Efficiency Expert", "Complete a high-workload day without overdue tasks.", "efficiency", "Productivity", 1},
	{"Work-Life Balance", "Complete 5 consecutive healthy working days.", "healthy", "Productivity", 5},
	{"Siap Pak, Kami Cek", "Encounter the designated slow-response dialogue sequence.", "slow", "Secret", 1},
	{"Pak Bambang Lagi Meeting", "Encounter three valid manager meeting interruptions.", "meeting", "Secret", 3},
	{"Coffee Is Life", "Take 20 eligible coffee breaks across multiple days.", "coffee", "Secret", 20},
	{"Jumat Sore", "Receive an eligible urgent request late on Friday.", "friday", "Secret", 1},
	{"First Day at the Office", "Clock in and finish a working day at SKN.", "officeDay", "Career", 1},
}

type Skill struct {
	ID, Name, Branch, Effect, Requires string
	Level, Cost                        int
}

var Skills = skills()

func skills() []Skill {
	names := strings.Split("Basic Bargaining|Supplier Psychology|Commercial Persuasion|Strategic Negotiator|Master Negotiator|Price Analysis|Market Awareness|Risk Assessment|Financial Analysis|Procurement Strategist|Organized Desk|Fast Reviewer|Efficient Communication|Multitasking|Productivity Expert|Effective Communication|Professional Networking|Conflict Resolution|Trusted Partner|Strategic Partnership|Team Communication|Task Delegation|Workload Planning|Team Development|Strategic Leadership", "|")
	effects := strings.Split("Respons harga alternatif|Baca sinyal mood|Fleksibilitas +5|Respons komersial tambahan|+1 ronde nonagresif|Bandingkan harga dasar|Tren pasar periode|Peringatan risiko kirim|Biaya per unit lengkap|Rekomendasi pemasok|Administrasi −5%|Hemat 1 energi review|Hemat 1 energi proposal|Administrasi −10% lagi|Administrasi −10% lagi|Trust chat +1|Perkenalan supplier|Redam konflik 1 poin|Trust efektif +4|Kemitraan khusus|Bimbing staf|Delegasi tugas|Pratinjau jadwal|Delegasi lebih cepat|Proyek departemen", "|")
	var out []Skill
	for i, n := range names {
		pre := ""
		if i%5 > 0 {
			pre = strconv.Itoa(i)
		}
		out = append(out, Skill{strconv.Itoa(i + 1), n, []string{"Negotiation", "Analysis", "Time", "Relationships", "Leadership"}[i/5], effects[i], pre, []int{2, 4, 7, 10, 14}[i%5], 1})
	}
	return out
}
func Valid(nodes []Skill) bool {
	by := map[string]Skill{}
	for _, n := range nodes {
		if _, ok := by[n.ID]; ok || n.ID == "" {
			return false
		}
		by[n.ID] = n
	}
	done := map[string]bool{}
	for _, n := range nodes {
		seen := map[string]bool{}
		for id := n.ID; id != "" && !done[id]; id = by[id].Requires {
			if _, ok := by[id]; !ok || seen[id] {
				return false
			}
			seen[id] = true
		}
		done[n.ID] = true
	}
	return true
}
func init() {
	if !Valid(Skills) {
		panic("invalid skill graph")
	}
}

type Item struct {
	ID, Name, Category, Rarity, Color string
	Price                             int
}

var Items = items()

func items() []Item {
	var out []Item
	for i, n := range strings.Split("Classic Coffee Mug|Mini Cactus|Mechanical Keyboard|Retro Green|Cat Wallpaper|Executive Office|Golden Employee Badge|Kopi Susu|Monstera|Radio Sore|Senja|Awan Pagi|Koi|Biru Laut|Mint|Bintang|Pita|Kacamata|Kemeja Kotak|Batik Jumat|Pilot|Arsitek|Jam Meja|Model Truk|Piala Emas|Teh Tarik|Anggrek", "|") {
		cat := strings.Fields("Mug Plant Accessory Theme Wallpaper Theme Badge Mug Plant Decor Theme Wallpaper Wallpaper Cursor Cursor Badge Badge Accessory Outfit Outfit Avatar Avatar Decor Decor Decor Mug Plant")[i]
		price := []int{50, 75, 450, 150, 100, 1500, 0, 65, 100, 200, 350, 75, 120, 80, 50, 120, 150, 320, 175, 500, 260, 280, 115, 160, 950, 55, 220}[i] * 1000
		rarity := "COMMON"
		switch {
		case price == 0:
			rarity = "LEGENDARY"
		case price > 500000:
			rarity = "EPIC"
		case price >= 200000:
			rarity = "RARE"
		case price >= 100000:
			rarity = "UNCOMMON"
		}
		out = append(out, Item{strconv.Itoa(i + 1), n, cat, rarity, []string{"#da7459", "#54ad83", "#799ce4", "#47ae9d", "#df98b6", "#c49863", "#f2b733"}[i%7], price})
	}
	return out
}

var Projects = []string{"Konsolidasi pemasok", "Kontrak harga tahunan", "Pembelian volume", "Diversifikasi risiko", "Strategi kategori"}

type Mission struct {
	ID, Name               string
	Count, Target, XP, End int
	Done                   bool
}

func Missions(day int, refresh bool, work, weekly map[string]int) []Mission {
	list := []Mission{}
	for i, k := range []string{"work", "break", "contact", "energy"} {
		if i == 3 && !refresh || i == 1 && refresh {
			continue
		}
		list = append(list, Mission{k, []string{"Tinjau PR atau kerjakan tugas", "Ambil jeda", "Kirim pesan OfficeChat", "Tutup hari dengan energi >30"}[i], work[k], 1, XP("daily"), day, work[k] >= 1})
	}
	for i, k := range []string{"bronze", "silver", "gold"} {
		goal := []int{1, 3, 5}[i]
		list = append(list, Mission{k, k + " · PO selesai", weekly["complete"], goal, XP(k), ((day-1)/5 + 1) * 5, weekly["complete"] >= goal})
	}
	return list
}
