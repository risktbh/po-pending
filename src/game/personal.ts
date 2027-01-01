// Each visit advances one exchange. Keys survive changes to the wording.
const threads: Record<number, [string, string, string, string]> = {
  0: [
    "Pak, raket di meja itu buat latihan?",
    "Iya. Saya ikut badminton tiap Jumat. Minggu lalu kalah sama anak magang.",
    "Sudah tanding ulang, Pak?",
    "Sudah. Skornya membaik. Sekarang saya kalah dua set tanpa perlu istirahat.",
  ],
  1: [
    "Bu, itu rajutan sendiri?",
    "Iya, syal buat adik saya. Kalau rapat lama, dalam hati saya hitung baris rajutan.",
    "Syalnya sudah selesai, Bu?",
    "Tinggal ujungnya. Adik saya malah pesan satu lagi buat kucingnya.",
  ],
  2: [
    "Bud, kok tombol keyboard kamu warna-warni?",
    "Aku lagi rakit keyboard sendiri. Spacebar-nya masih bunyi kayak pintu kos.",
    "Spacebar kemarin sudah beres?",
    "Sudah! Sekarang yang protes teman sebelah. Katanya jadi nggak tahu kapan aku kerja.",
  ],
  3: [
    "Sin, lagi belajar foto apa?",
    "Foto candid. Tapi setiap aku angkat kamera, Dimas langsung pasang gaya.",
    "Berhasil dapat foto candid?",
    "Dapat. Pas Dimas lagi latihan senyum di pantulan lift.",
  ],
  4: [
    "Gus, tanaman kecil itu punya siapa?",
    "Punyaku. Aku coba tumbuhkan cabai dari sisa makan siang.",
    "Cabainya tumbuh?",
    "Dua tunas! Tim gudang sudah mulai pesan sambal. Ekspektasinya tinggi sekali.",
  ],
  5: [
    "Mas, kenapa ada dua alarm makan siang?",
    "Satu buat gue. Satunya buat ngingetin gue kalau alarm pertama pasti gue matiin.",
    "Alarm keduanya berhasil?",
    "Kemarin berhasil. Tapi sekarang anak satu lantai ikut berdiri pas bunyi.",
  ],
  6: [
    "Pak, sering bersepeda ke kantor?",
    "Baru mulai. Saya sedang cari rute yang tidak terlalu banyak tanjakan.",
    "Sudah ketemu rute enak, Pak?",
    "Ketemu. Agak memutar, tapi ada tukang bubur di ujung jalan.",
  ],
  7: [
    "Ran, lagi gambar apa di buku catatan?",
    "Denah tempat duduk buat anak baru. Aku gambar orangnya sekalian.",
    "Denahmu sudah dipakai?",
    "Sudah. Dimas minta rambutnya digambar lebih tebal.",
  ],
  8: [
    "Tim lagi punya kesibukan di luar kerja?",
    "Kami bikin liga bulu tangkis. Yang sulit itu cari jadwal kosong bersama.",
    "Sudah ada jadwal pertandingan?",
    "Jumat sore. Pak Bambang langsung daftar begitu dengar ada lawan baru.",
  ],
  14: [
    "Bayu, itu teka-teki silang?",
    "Iya. Tinggal satu. Enam huruf, selalu datang saat mau pulang.",
    "Jawabannya revisi, bukan?",
    "Nah! Pantes dari kemarin rasanya dekat sekali dengan kehidupan kita.",
  ],
  15: [
    "Indah, lagi baca buku apa?",
    "Novel detektif. Aku tandai semua petunjuknya pakai stiker.",
    "Sudah ketemu pelakunya?",
    "Belum. Tapi aku menemukan struk makan bulan lalu di tengah bukunya.",
  ],
  30: [
    "Sering hafal nama tamu begitu caranya gimana?",
    "Aku kaitkan nama mereka dengan hal kecil. Kamu yang pertama tanya letak lift sambil berdiri di depannya.",
    "Masih ingat soal lift itu?",
    "Ingat dong. Sekarang kamu sudah bisa jadi penunjuk jalan buat orang baru.",
  ],
  31: [
    "Pak, kucing di pos sudah punya nama?",
    "Anak-anak memanggilnya Absen. Selalu datang paling pagi.",
    "Absen hari ini masuk, Pak?",
    "Masuk. Habis itu tidur di atas buku tamu sampai siang.",
  ],
  32: [
    "Lagi kumpulin tutup botol, ya?",
    "Buat papan mosaik ruang istirahat. Yang biru masih kurang.",
    "Mosaiknya jadi gambar apa?",
    "Peta kecil kota kita. Tutup biru terakhir akhirnya cukup buat sungainya.",
  ],
  33: [
    "Ada ide menu baru?",
    "Lagi coba resep tempe sambal matah. Bingung mau kasih nama apa.",
    "Kalau namanya Tempe Kilat?",
    "Boleh juga. Semoga antreannya ikut kilat.",
  ],
  34: [
    "Ibu masih sempat main piano?",
    "Kadang sepuluh menit sebelum berangkat. Belakangan saya belajar main berdua dengan putri saya.",
    "Latihan berduanya lancar, Bu?",
    "Dia sudah hafal bagiannya. Sekarang saya yang sering diminta mengulang.",
  ],
  35: [
    "Maya, kamu ikut klub lari?",
    "Iya, targetku lima kilometer tanpa berhenti. Baru kuat tiga.",
    "Gimana latihan lima kilometernya?",
    "Kemarin empat setengah. Sisanya jalan sambil cari es kelapa.",
  ],
  36: [
    "Pak Joko, burung apa yang sering hinggap di sana?",
    "Itu burung gereja. Sepasang lagi sibuk bawa ranting.",
    "Sudah kelihatan sarangnya, Pak?",
    "Di bawah atap dekat pohon. Dari sini bisa dilihat tanpa mengganggu mereka.",
  ],
};

export function personal(code: number, stage: number) {
  const pair = threads[code];
  if (!pair || stage >= 2) return;
  return { question: pair[stage * 2], answer: pair[stage * 2 + 1] };
}
