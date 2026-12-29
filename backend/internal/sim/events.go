package sim

import "strings"

type Choice struct {
	Label, Result                                         string
	Minutes, Energy, Stress, Trust, Reputation, Integrity int
}
type Event struct {
	Title, Body, Category, Chain string
	Choices                      []Choice
	Critical                     bool
}

const catalog = `Pengiriman tertahan|Truk belum berangkat, lini produksi menunggu.|Atur jadwal susulan|Eskalasi ke logistik
Besok Harus Sudah Ada|Spare part mesin habis di pemasok biasa. Produksi perlu besok.|Tunggu stok reguler|Ajukan ongkir ekspres Rp250.000|Cari pemasok lain|Minta persetujuan spesifikasi alternatif
Diskon kilat|Ada slot produksi kosong. Mau minta harga baru?|Minta rincian diskon|Bandingkan dulu
Penawaran mau tutup|Vendor mengingatkan batas konfirmasi. Harga lama tetap sesuai dokumen.|Minta perpanjangan|Cari pembanding
PIC baru|Nomor lama sudah tidak aktif. Saya penggantinya.|Verifikasi lewat kantor|Minta surat resmi
Spesifikasi meleset|Harga rendah ternyata untuk model berbeda.|Minta revisi teknis|Libatkan pengguna
Bebas ongkir|Rute pengiriman bisa digabung. Ongkir perlu konfirmasi tertulis.|Minta revisi tertulis|Pertahankan rute
Pabrik penuh|Satu lini produksi sedang servis.|Pesan slot berikut|Cari kapasitas cadangan
Produksi menunggu|Barang prioritas perlu dibahas sekarang.|Validasi kebutuhan|Susun antrean
Jumlah berubah|Tim pengguna minta tambahan unit.|Minta PR baru|Cek stok dahulu
PR kembar|Judulnya sama, nomornya beda. Jangan sampai beli dua kali.|Cocokkan nomor aset|Konfirmasi pemohon
Spesifikasi kosong|Ukuran barang belum dicantumkan.|Kirim formulir teknis|Jadwalkan diskusi
Mesin mogok|Teknisi butuh komponen pengganti.|Cek suku cadang|Eskalasi produksi
Batal pakai|Departemen mengusulkan pembatalan.|Minta bukti tertulis|Cek kebutuhan lain
Titipan direksi|Ada permintaan baru untuk ruang rapat.|Buat daftar kebutuhan|Minta skala prioritas
Tenggat dimajukan|Jadwal proyek berubah lagi.|Negosiasi jadwal|Minta dukungan tim
Budget Dipotong 20 Persen|Target penghematan baru dari saldo bebas. Komitmen lama tetap dilindungi.|Prioritaskan PR kritis|Tunda belanja rutin
Dana darurat|Finance membuka pengajuan dana khusus.|Siapkan justifikasi|Gunakan antrean biasa
Ongkir tambahan|Kurir mengusulkan biaya tambahan di luar PO.|Tolak biaya informal|Minta rincian kontrak
Pajak berbeda|Angka pajak pada draf tagihan perlu dicocokkan.|Minta koreksi|Konsultasi Finance
Pembayaran tertunda|Batch transfer simulasi terlewat.|Beri kabar pemasok|Periksa jadwal
Refund tak terduga|Ada usulan refund dari pemasok.|Rekonsiliasi dokumen|Teruskan ke Finance
Pak Bambang Lagi Meeting|Harga segera habis masa berlakunya. Pak Bambang masih rapat.|Minta perpanjangan|Hubungi delegasi resmi|Konfirmasi tertulis|Cari penawaran lain
Laporan direktur|Maya minta angka sebelum rapat.|Kirim ringkasan|Siapkan analisis
Audit Internal Mendadak|Auditor meminta jejak keputusan dan harga.|Susun bukti|Buka temuan sendiri
Hemat sekarang|Manajemen minta peluang penghematan.|Bandingkan ongkir|Tinjau syarat bayar
Senior cuti|Meja sebelah kosong sampai besok.|Bagi pekerjaan|Susun prioritas
Vendor cadangan|Direksi minta pilihan kedua.|Cek rekam jejak|Undang presentasi
Kemasan penyok|Gudang menemukan kardus rusak.|Dokumentasikan|Panggil pemeriksa
Barang sebagian|Armada pertama hanya membawa separuh.|Hitung ulang|Minta jadwal sisa
Model keliru|Label tidak sesuai pesanan.|Karantina barang|Minta penggantian
Rak penuh|Gudang meminta pengiriman bertahap.|Cari rak cadangan|Atur slot masuk
Surat jalan hilang|Kurir hanya membawa foto dokumen.|Minta salinan resmi|Koordinasi gudang
Bahan naik|Harga bahan baku mulai naik.|Cek indeks|Cari substitusi
Kurs bergerak|Pemasok impor ingin meninjau harga berikut.|Minta harga rupiah|Cek sumber lokal
Promo musiman|Diskon akhir musim sedang ramai.|Cek harga dasar|Tinjau volume
Jalur macet|Waktu transit bertambah di beberapa rute.|Cek rute lain|Tambah buffer
Stok regional tipis|Distributor membatasi alokasi.|Verifikasi stok|Bandingkan wilayah
Titipan Supplier|Ada voucher pribadi kalau penawaran kami dipilih. Bagaimana?|Tolak dan laporkan|Terima secara pribadi|Tolak dengan sopan
Saudara teman|Teman merekomendasikan perusahaan keluarganya.|Ungkap konflik|Sembunyikan hubungan
Lewati saja|Boleh janji dulu tanpa persetujuan?|Ikuti prosedur|Janjikan jalur pintas
Belum lengkap|Tolong bilang barang lengkap meski masih kurang.|Laporkan kekurangan|Janjikan tutup mata
Tanggal fleksibel|Bisa janji ubah tanggal invoice?|Tolak dan catat|Setujui permintaan
Mesin kopi mogok|Mesinnya juga butuh cuti rupanya.|Seduh manual|Lapor fasilitas
Wi-Fi menghilang|Sinyalnya ikut meeting di lantai atas.|Rapikan arsip|Hubungi IT
Rapat dadakan|Rapat untuk membahas kenapa terlalu banyak rapat.|Kirim agenda|Ikut sebentar
Dimas minta bantuan|Excel saya berubah jadi pagar semua. Bisa bantu?|Lebarkan kolom|Kirim panduan
Makan siang terlambat|Nasi padang sudah dekat, kata kurir sejak tadi.|Berbagi camilan|Tunggu di pantry
Toner habis|Printer mencetak dokumen transparan.|Minta toner|Pakai PDF
Kejutan HR|Lomba menghias meja dimulai siang ini.|Ikut tim|Jadi juri`

var rows = strings.Split(catalog, "\n")
var branches = map[int][]string{
	1:  {"Barang Belum Datang, Produksi Sudah Menunggu", "Produksi bisa bergeser satu shift.", "Logistik dapat armada pengganti.", "Atur shift|Koordinasi armada", "Gudang minta jadwal akhir.", "Terima jadwal baru|Aktifkan rute cadangan"},
	6:  {"Quotation Murah, Masalah Belakangan", "Vendor mengirim lembar revisi.", "Pengguna menemukan perbedaan model.", "Tes sampel|Minta pembanding", "Tim teknis siap menyimpulkan.", "Rekomendasikan uji lanjut|Rekomendasikan tender ulang"},
	17: {"Budget Dipotong Mendadak", "Produksi sudah menyusun kebutuhan kritis.", "Belanja rutin masuk daftar tunda.", "Renegosiasi penawaran terbuka|Minta justifikasi tambahan", "Finance menunggu prioritas akhir.", "Pertahankan prioritas kritis|Tunda belanja nonkritis"},
	2:  {"Supplier Langganan Bermasalah", "Produksi minta kepastian jadwal reguler.", "Tim menunggu persetujuan opsi darurat.", "Periksa kapasitas|Ajukan mitigasi", "Manajer meminta rencana cadangan.", "Pantau pemasok lama|Rekomendasikan pemasok alternatif"},
	25: {"Audit Internal Mendadak", "Auditor meninjau riwayat revisi.", "Tim meminta kronologi lengkap.", "Lampirkan bukti|Ungkap kekurangan", "Auditor menunggu tindak lanjut.", "Susun tindakan korektif|Ajukan pemeriksaan independen"}}

func Template(code, stage, prev int) Event {
	f := strings.Split(rows[code-1], "|")
	e := Event{Title: f[0], Body: f[1], Critical: code == 1 || code == 17 || code == 25}
	for i, n := range []int{8, 16, 22, 28, 33, 38, 43, 50} {
		if code <= n {
			e.Category = []string{"Supplier", "Procurement", "Finance", "Management", "Warehouse", "Market", "Ethics", "Office"}[i]
			break
		}
	}
	labels := f[2:]
	if b := branches[code]; b != nil {
		e.Chain = b[0]
		if stage == 2 {
			e.Body = b[1+min(1, max(0, prev))]
			if code == 2 && prev >= 2 {
				e.Body = map[int]string{2: "Pemasok cadangan minta konfirmasi kapasitas sebelum mengunci stok.", 3: "Tim teknis perlu meninjau spesifikasi pengganti sebelum memberi persetujuan."}[prev]
			}
			labels = strings.Split(b[3], "|")
		}
		if stage == 3 {
			e.Body = b[4]
			if prev == 1 {
				e.Body = "Opsi kedua perlu pengawasan tambahan. " + e.Body
			}
			labels = strings.Split(b[5], "|")
		}
	}
	for i, l := range labels {
		c := Choice{l, l + " · tercatat", 5 + code%5, 2, 2, 2, 0, 0}
		if i > 0 {
			c.Minutes += 6
			c.Energy += 2
			c.Stress = -3
			c.Reputation = 1
			c.Trust = -1
		}
		if e.Category == "Office" {
			c.Stress -= 6
			c.Energy = 1
		}
		if e.Category == "Ethics" {
			c.Integrity = 4
			c.Trust = -1
			c.Reputation = 2
			if i == 1 {
				c.Integrity = -18
				c.Trust = 2
				c.Reputation = -3
				c.Stress = 8
				c.Result = "Risiko audit meningkat. Dokumen dan kontrol tetap berlaku."
			}
		}
		if code == 2 && stage == 1 {
			c.Minutes = []int{5, 12, 18, 22}[i]
			c.Energy = []int{1, 4, 6, 5}[i]
			c.Stress = []int{5, -3, 1, 2}[i]
			c.Reputation = []int{-1, 1, 2, 2}[i]
		}
		if code == 23 {
			c.Minutes = []int{7, 10, 5, 14}[i]
			c.Result = []string{"Perpanjangan diminta", "Delegasi resmi", "Konfirmasi tertulis diterima. Tunggu rapat selesai untuk approval.", "Pembanding tersedia di ProcureERP. Ajukan ulang bila berganti pemasok."}[i]
		}
		if code == 25 && stage == 3 {
			c.Integrity = 8
		}
		if stage == 3 {
			c.Result = "Selesai · " + l
			if prev == i {
				c.Stress -= 3
				c.Reputation += 2
				c.Result += " · rencana konsisten, tim siap menjalankan"
			}
			if prev != i {
				c.Trust++
				c.Minutes += 4
				c.Result += " · perubahan rencana sudah dikoordinasikan"
			}
			c.Reputation += 2
		}
		e.Choices = append(e.Choices, c)
	}
	return e
}
func Slots(seed RandomSource, day int, difficulty string, pressure int) int {
	n := map[string]int{"Relaxed": 1, "Normal": 2, "Challenging": 3}[difficulty]
	return n + min(n/3+1, max(0, seed.Draw("slots"+string(rune(day)), 2+n/3)+pressure))
}
