import type { GameState, PurchaseRequest } from "./model";
import { dateLabel, rp } from "./data";

type Exchange = [string, string];
type Scene = [string, Exchange, Exchange];

const scenes: Record<number, Scene> = {
  0: [
    "Ada waktu sebentar. Apa yang mau kamu bahas?",
    [
      "Pak, kalau dua penawaran harganya mirip?",
      "Saya biasanya lihat risiko telatnya. Selisih sedikit bisa sepadan kalau barangnya datang tepat waktu.",
    ],
    [
      "Apa yang perlu saya lampirkan?",
      "Tanggal kebutuhan, janji kirim masing-masing vendor, dan total setelah ongkir. Tulis juga alasan pilihanmu.",
    ],
  ],
  1: [
    "Boleh ganggu sebentar? Saya lagi cocokkan angka.",
    [
      "Ada yang sering terlewat, Bu?",
      "Ongkir. Harga satuannya masuk anggaran, begitu ditotal malah lewat.",
    ],
    [
      "Kalau ongkirnya belum tertulis?",
      "Minta rincian tertulis dulu. Kolom kosong belum tentu berarti gratis, lho.",
    ],
  ],
  2: [
    "Pas banget ketemu! Aku lagi nyusun jadwal instalasi buat anak baru.",
    [
      "Kenapa laptopnya perlu datang lebih awal?",
      "Masih harus kupasang aplikasi dan akun kantor satu-satu. Kalau datang pas hari pertama, mereka cuma bisa lihat aku kerja.",
    ],
    [
      "Kalau pengirimannya bertahap?",
      "Kasih tahu jumlah dan tanggal tiap kiriman dulu, ya. Biar aku bisa atur giliran instalasi.",
    ],
  ],
  3: [
    "Hai! Baru sempat keluar dari meja juga?",
    [
      "Lagi sibuk apa, Sin?",
      "Nyusun jadwal orientasi. Yang paling susah itu bikin orang IT dan HR kosong di jam yang sama.",
    ],
    [
      "Aku bisa bantu apa?",
      "Kalau sudah ada kepastian barang datang, kabari Budi juga, ya. Dia yang atur instalasinya.",
    ],
  ],
  4: [
    "Sini, lewat samping aja. Jalur tengah buat troli.",
    [
      "Gus, biasanya cek apa dulu?",
      "Kode barang. Dus yang kelihatannya kembar kadang beda seri satu huruf.",
    ],
    [
      "Kalau serinya beda?",
      "Pisahkan dulu, catat selisihnya di inspeksi. Jangan tanda tangan sebelum jelas.",
    ],
  ],
  5: [
    "Sini, duduk bentar. Gimana, udah akrab sama inbox?",
    [
      "Mas, kok semua email minta cepat?",
      "Haha, selamat datang di Procurement. Coba tanya, kalau telat sehari, kerjaan siapa yang berhenti?",
    ],
    [
      "Kalau semuanya tetap mendesak?",
      "Cek mana yang waktu kirimnya paling mepet. Kalau masih seri, bawa dua pilihannya ke Pak Bambang.",
    ],
  ],
  6: [
    "Saya lagi cek kebutuhan untuk giliran kerja berikutnya.",
    [
      "Bagian mana yang paling rawan telat, Pak?",
      "Suku cadang yang harus dipesan khusus. Mesin berhenti kalau komponen itu habis.",
    ],
    [
      "Kalau ada barang pengganti?",
      "Kirim spesifikasinya ke produksi dulu. Kami perlu cek kecocokannya.",
    ],
  ],
  7: [
    "Eh, pas ketemu. Aku lagi merapikan tabel penawaran buat grup.",
    [
      "Ran, kenapa ada dua kolom harga?",
      "Yang kiri harga satuan. Yang kanan total sampai gudang. Coba tebak mana yang sering bikin urutannya berubah?",
    ],
    [
      "Ongkirnya, ya?",
      "Tepat. Kalau ada yang masih kosong, titip tanyakan ke vendor sebelum aku kirim tabelnya ke Bu Ratna.",
    ],
  ],
  14: [
    "Sebentar, aku lagi cocokkan dua versi penawaran.",
    [
      "Bayu, yang mana versi terakhir?",
      "Cek nomor revisi dan tanggal berlakunya. Kadang lampiran lama ikut terkirim lagi.",
    ],
    [
      "Kalau dua-duanya masih berlaku?",
      "Minta vendor menegaskan versi yang dipakai. Aku bantu tandai yang lama supaya tim nggak salah ambil.",
    ],
  ],
  15: [
    "Baru mau nyari kamu. Ada waktu buat bahas berkas persetujuan?",
    [
      "Indah, biasanya berkas dikembalikan karena apa?",
      "Angkanya lengkap, tapi alasan pilih vendornya kosong. Pak Bambang jadi harus tanya lagi.",
    ],
    [
      "Kalau pilih yang lebih mahal?",
      "Tulis apa yang kita dapat dari selisih itu. Misalnya berapa hari lebih cepat atau tambahan garansinya.",
    ],
  ],
  8: [
    "Ada kiriman yang mau dikoordinasikan?",
    [
      "Apa yang perlu disiapkan?",
      "Nomor PO, jumlah koli, dan perkiraan jam tiba. Biar tim bisa atur ruang bongkar.",
    ],
    [
      "Kalau truknya terlambat?",
      "Kabari Agus begitu ada jam baru. Jangan sampai tim nunggu di pintu yang salah.",
    ],
  ],
  30: [
    "Halo, lagi cari ruangan?",
    [
      "Procurement di mana, ya?",
      "Naik lift ke lantai dua. Cari Dimas, dia bisa tunjukkan mejamu.",
    ],
    [
      "Absen di mana?",
      "Di samping meja resepsionis ini. Absen dulu sebelum naik, ya.",
    ],
  ],
  31: [
    "Hati-hati di pintu masuk, ya.",
    [
      "Kenapa, Pak?",
      "Kadang kurir berhenti mendadak buat tanya alamat gudang.",
    ],
    [
      "Kalau ada kurir cari saya?",
      "Kasih tahu nomor PO ke tim gudang dulu. Biar mereka tahu kiriman siapa.",
    ],
  ],
  32: [
    "Kamu dari Procurement, ya? Aku lagi cocokkan daftar inventaris.",
    [
      "Apa semua barang perlu nomor aset?",
      "Kalau dipakai berulang seperti kursi dan laptop, cek dulu dengan GA. Kertas dan tinta kami catat terpisah.",
    ],
    [
      "Data apa yang perlu disiapkan?",
      "Lokasi, nama pengguna dan nomor seri kalau ada. Foto labelnya sebelum barang dibagikan, ya.",
    ],
  ],
  34: [
    "Saya ada beberapa menit sebelum rapat. Bagaimana kabar tim?",
    [
      "Apa yang perlu masuk laporan pengadaan, Pak?",
      "Saya ingin tahu pekerjaan mana yang bisa tertunda dan keputusan apa yang perlu saya ambil.",
    ],
    [
      "Perlu semua rincian harga?",
      "Cukup tunjukkan selisih dua opsi terbaik. Bawa rinciannya kalau nanti ada pertanyaan.",
    ],
  ],
  35: [
    "Aku lagi cari tempat yang agak sepi buat telepon.",
    [
      "Maya, lagi menunggu kabar apa?",
      "Konfirmasi peserta orientasi. Satu orang pindah jadwal, daftar kebutuhan ikut berubah.",
    ],
    [
      "Nanti aku pakai daftar yang mana?",
      "Minta rekap terbaru dari Sinta. Biar kita nggak pesan dua kali untuk orang yang sama.",
    ],
  ],
  36: [
    "Sebentar, biar truknya lewat dulu.",
    [
      "Pak Joko, kalau ada kiriman besar lewat mana?",
      "Arahkan ke area bongkar. Jangan sampai pintu masuk karyawan tertutup.",
    ],
    [
      "Kalau dua truk datang bersamaan?",
      "Minta Logistik atur giliran. Kasih tahu Agus ukuran muatannya supaya tempatnya cukup.",
    ],
  ],
  33: [
    "Mau istirahat sebentar?",
    [
      "Lagi ramai, ya?",
      "Begitu jam makan, satu kantor mendadak punya jadwal yang sama.",
    ],
    [
      "Biar nggak lama antre gimana?",
      "Pilih menunya dulu sambil antre. Biasanya paling lama itu mikir mau makan apa.",
    ],
  ],
};

export function progress(r: PurchaseRequest) {
  return {
    Draft: "masih berupa draf. Cek jumlah dan spesifikasinya dulu.",
    Submitted: "baru diajukan. Coba buka detailnya di ProcureERP.",
    "In Review":
      "sedang ditinjau. Kalau spesifikasinya cocok, lanjut minta penawaran.",
    RFQ: "sudah masuk tahap penawaran. Bandingkan total harga dan waktu kirimnya.",
    "Pending Approval":
      "masih menunggu persetujuan. Cek antreannya di Approval Center.",
    Approved: "sudah disetujui. Cek jadwal kirimnya di PO.",
    Rejected: "ditolak. Baca catatan penolakannya dulu sebelum revisi.",
    Completed: "sudah selesai. Penerimaan barangnya sudah tercatat.",
  }[r.status];
}

export function conversation(
  code: number,
  game: GameState,
  lunch: boolean,
  selected?: PurchaseRequest,
) {
  const fallback: Scene =
    game.minute < 720
      ? [
          "Hai, udah sempat istirahat?",
          [
            "Sudah sempat istirahat?",
            "Baru mau ambil minum. Dari tadi bolak-balik baca email yang sama.",
          ],
          [
            "Kok bisa?",
            "Kurang tidur, kayaknya. Baca tiga kali baru sadar lampirannya belum dibuka.",
          ],
        ]
      : [
          "Akhirnya bisa rehat sebentar.",
          [
            "Hari ini padat banget, ya?",
            "Iya, baru juga duduk, sudah ada yang manggil lagi.",
          ],
          [
            "Masih banyak kerjaan?",
            "Tinggal merapikan catatan buat besok. Kalau ditunda, biasanya malah lupa.",
          ],
        ];
  const otherIT: Scene = [
    "Aku lagi cocokkan kebutuhan tim IT. Ada yang perlu dicek?",
    [
      "Bud, kalau mereknya kosong, boleh diganti?",
      "Kirim kode tipe dan spesifikasinya dulu. Aku perlu cek kompatibilitasnya.",
    ],
    [
      "Kalau spesifikasinya sama?",
      "Cek juga pengaruhnya ke garansi. Setelah itu baru aku bisa kasih jawaban.",
    ],
  ];
  const finished: Scene = [
    "Urusan " + selected?.item + " sudah selesai. Ada yang mau dibahas?",
    [
      "Apa yang sebaiknya kita simpan?",
      "Simpan penawaran terakhir dan bukti penerimaan bersama nomor PO. Nanti lebih gampang dicari.",
    ],
    [
      "Untuk pesanan berikutnya?",
      "Catat selisih antara perkiraan dan waktu tiba sebenarnya. Itu bisa jadi patokan waktu pemesanan.",
    ],
  ];
  const [greeting, first, second] =
    selected?.status === "Completed" && code < 9
      ? finished
      : code === 2 && selected && !/laptop|notebook/i.test(selected.item)
        ? otherIT
        : (scenes[code] ?? fallback);
  const topics: [Exchange, Exchange][] = [[first, second]];
  const active = game.requests.filter(
    (r) => !["Completed", "Rejected"].includes(r.status),
  );
  const request =
    selected ??
    (code === 0
      ? (active.find((r) => r.status === "Pending Approval") ?? active[0])
      : code === 5
        ? active[0]
        : active.find((r) => r.employee === code));
  if (request && code < 9) {
    topics.push([
      [
        "Gimana soal " + request.item + "?",
        request.id + " " + progress(request),
      ],
      [
        "Batas waktu dan anggarannya?",
        "Targetnya " +
          dateLabel(request.deadline) +
          ", maksimal " +
          rp(request.budget) +
          ". Itu tenggat permintaan, ya. Jadwal kirim perlu dikonfirmasi terpisah.",
      ],
    ]);
  }
  if (lunch)
    topics.unshift([
      [
        "Lagi makan apa?",
        code === 5
          ? "Lagi milih, nih. Lo udah makan belum?"
          : "Masih lihat-lihat menu. Kamu sudah makan?",
      ],
      ["Belum, bareng yuk.", "Yuk, cari tempat dulu sebelum penuh."],
    ]);
  return {
    greeting: lunch ? "Pas jam makan, nih. Mau duduk bareng?" : greeting,
    topics,
  };
}
