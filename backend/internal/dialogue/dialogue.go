package dialogue

import (
	"fmt"
	"math/big"
	"pending/internal/sim"
	"regexp"
	"strconv"
	"strings"
)

var qty = regexp.MustCompile(`(\d+)\s*(unit|pcs|buah|set)\b`)
var money = regexp.MustCompile(`\d+(?:[.,]\d+)*\s*(?:juta|jt|ribu|rb|k|%)?`)
var grouped = regexp.MustCompile(`^\d{1,3}(?:\.\d{3})+$`)

func Intent(s string) string {
	switch strings.ToLower(strings.Trim(strings.TrimSpace(s), "!?.")) {
	case "deal", "setuju", "saya setuju", "sepakat", "terima tawaran", "oke setuju":
		return "ACCEPT_OFFER"
	case "tolak", "tidak setuju", "saya tolak":
		return "REJECT_OFFER"
	case "halo", "pagi", "selamat pagi", "makasih", "terima kasih":
		return "SMALL_TALK"
	case "maksudnya", "bisa dijelaskan", "detailnya":
		return "ASK_CLARIFICATION"
	}
	return "UNKNOWN"
}
func Parse(s string, v sim.Terms) (sim.Proposal, bool) {
	s = strings.ToLower(strings.TrimSpace(s))
	var p sim.Proposal
	if len(qty.FindAllString(s, -1)) > 1 {
		return p, false
	}
	if len(s) > 500 || strings.ContainsAny(s, "-+<>") || v.Qty < 1 {
		return p, false
	}
	if m := qty.FindStringSubmatch(s); m != nil {
		p.Quantity, _ = strconv.Atoi(m[1])
		s = qty.ReplaceAllString(s, " ")
		if p.Quantity != v.Qty {
			return p, false
		}
		p.Strategy = "bulk"
	}
	for _, k := range []string{"ongkir", "pengiriman gratis", "free shipping", "garansi", "cepat", "termin", "diskon", "discount", "volume", "langganan", "kompetitor", "terakhir", "final", "antar", "instalasi", "aksesoris", "penggantian"} {
		if strings.Contains(s, k) {
			if k == "diskon" && p.Quantity > 0 {
				break
			}
			p.Strategy = map[string]string{"ongkir": "shipping", "pengiriman gratis": "shipping", "free shipping": "shipping", "garansi": "warranty", "cepat": "delivery", "termin": "payment", "diskon": "discount", "discount": "discount", "volume": "bulk", "langganan": "partnership", "kompetitor": "competitor", "terakhir": "final", "final": "final", "antar": "delivery", "instalasi": "installation", "aksesoris": "accessories", "penggantian": "replacement"}[k]
			break
		}
	}
	m := money.FindAllString(s, -1)
	if len(m) == 0 {
		return p, p.Strategy != "" && p.Strategy != "final"
	}
	if len(m) != 1 {
		return p, false
	}
	raw := strings.TrimSpace(m[0])
	a := strings.TrimSpace(strings.TrimRight(raw, "jutairbk%"))
	mult := int64(1)
	switch {
	case strings.HasSuffix(raw, "%"):
		n, e := strconv.Atoi(a)
		if e != nil || n < 1 || n >= 100 {
			return p, false
		}
		p.Strategy = "price"
		p.Price = v.Unit * int64(100-n) / 100
		return p, p.Price > 0
	case strings.Contains(raw, "j"):
		mult = 1000000
	case strings.ContainsAny(raw, "rk"):
		mult = 1000
	case grouped.MatchString(a):
		a = strings.ReplaceAll(a, ".", "")
	case strings.ContainsAny(a, ",."):
		return p, false
	}
	z, ok := new(big.Rat).SetString(strings.ReplaceAll(a, ",", "."))
	if !ok {
		return p, false
	}
	z.Mul(z, big.NewRat(mult, 1))
	if !z.IsInt() || !z.Num().IsInt64() {
		return p, false
	}
	n := z.Num().Int64()
	if n < 100 {
		return p, false
	}
	if p.Strategy == "shipping" {
		p.Freight = n
		return p, n > 0 && n < v.Shipping
	}
	if strings.Contains(s, "total") || strings.Contains(s, "budget") && !strings.Contains(s, "per unit") {
		n = (n - v.Shipping) / int64(v.Qty)
	}
	if p.Strategy != "final" && p.Strategy != "bulk" && p.Strategy != "competitor" {
		p.Strategy = "price"
	}
	p.Price = n
	return p, n > 0 && n <= v.Unit
}
func Rp(n int64) string {
	s := fmt.Sprint(n)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "." + s[i:]
	}
	return "Rp" + s
}
func Ask(p sim.Proposal) string {
	a := map[string]string{"discount": "Ada ruang untuk diskon?", "price": "Mohon pertimbangkan harga", "bulk": "Untuk volume ini, boleh harga grosir?", "competitor": "Ada penawaran lain yang lebih rendah. Bisa disesuaikan?", "delivery": "Pengiriman bisa dipercepat sehari?", "payment": "Bagaimana kalau NET 14?", "shipping": "Bisa dibantu bebas ongkir?", "warranty": "Boleh tambah garansi enam bulan?", "installation": "Bisa termasuk pemasangan?", "partnership": "Boleh harga khusus untuk kerja sama jangka panjang?", "final": "Penawaran terakhir kami", "accessories": "Aksesori bisa disertakan?", "moq": "Minimum pemesanan bisa satu?", "replacement": "Bisa termasuk jaminan penggantian?"}[p.Strategy]
	if p.Freight > 0 {
		a = "Bisa dibantu ongkir " + Rp(p.Freight) + "?"
	}
	if p.Price > 0 {
		a += " " + Rp(p.Price) + " per unit."
	}
	return strings.TrimSpace(a + " " + p.Justification)
}
func Phrases(style string) []string {
	raw := map[string]string{
		"formal":    "Terima kasih atas rinciannya.|Sesuai tinjauan kami, berikut tanggapannya.|Tim komersial sudah meninjau usulan ini.|Berikut hasil evaluasi kami.|Kami sudah memeriksa rincian biaya.",
		"hangat":    "Saya bantu cek lagi, ya.|Makasih sudah sabar menunggu.|Sudah saya tanyakan ke tim, nih.|Nah, kabarnya sudah ada.|Senang bisa diskusi lagi!",
		"langsung":  "Langsung saja.|Waktunya mepet.|Singkat saja, ya.|Ini posisi kami.|Saya terus terang saja.",
		"solutif":   "Kita cari jalan tengah.|Sudah saya hitung ulang.|Saya coba beberapa opsi.|Begini hasilnya.|Saya cek dari sisi operasional.",
		"akrab":     "Terima kasih sudah kembali.|Senang bisa ngobrol lagi.|Kita jaga kerja sama ini, ya.|Saya sudah bicara dengan tim.|Makasih atas kepercayaannya.",
		"komersial": "Pasar sedang bergerak.|Saya cek hitungan hari ini.|Kita bicara angka, ya.|Dengan kondisi sekarang, begini hasilnya.|Saya sudah cek margin.",
		"santai":    "Maaf, baru sempat balas.|Tadi sinyal naik turun.|Akhirnya dapat kabar juga.|Baru selesai rapat, nih.|Maaf menunggu, saya cek dulu tadi."}[style]
	return strings.Split(raw, "|")
}
func Reply(prefix, decision string, v sim.Terms) string {
	line := map[string]string{"ACCEPT": "Usulan bisa kami terima.", "COUNTER_OFFER": "Belum bisa di angka itu. Ini penawaran balik kami.", "REJECT": "Permintaan itu belum bisa kami penuhi. Ada opsi lain?", "REQUEST_JUSTIFICATION": "Boleh dibantu alasan kebutuhan dan rencana kerja samanya?", "END_NEGOTIATION": "Pembahasan kami tutup dulu, ya.", "FINAL_OFFER": "Harga sudah mentok, Pak. Ini batas kami.", "OFFER_ALTERNATIVE_TERMS": "Harganya tetap, tapi garansi bisa ditambah."}[decision]
	if decision != "REJECT" && decision != "END_NEGOTIATION" && decision != "REQUEST_JUSTIFICATION" {
		line += fmt.Sprintf(" %s/unit, ongkir %s, %d hari, NET %d, garansi %d bulan. Mohon konfirmasi.", Rp(v.Unit), Rp(v.Shipping), v.Lead, v.Net, v.Warranty)
	}
	return prefix + " " + line
}
