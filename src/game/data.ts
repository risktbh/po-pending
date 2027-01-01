import type {
  Employee,
  Supplier,
  PurchaseRequest,
  GameState,
  Player,
  Quotation,
  Transaction,
} from "./model";
export const company = "PT Sinar Karya Nusantara",
  role = "Junior Procurement Staff";
const money = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
export const rp = (n: number) => money.format(n);
export const clock = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  ":" +
  String(m % 60).padStart(2, "0");
export const date = (day: number) =>
  new Date(2026, 0, 5 + day - 1 + 2 * Math.floor((day - 1) / 5));
export const key = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export const dateLabel = (day: number) =>
  date(day).toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
export const suppliers: Supplier[] = [
  "Awan Komputindo",
  "Piksel Mandiri",
  "Nusa Digital",
  "Pena Mentari",
  "Kertas Cemerlang",
  "Helm Sentosa",
  "Baja Kencana",
  "Sinar Konveksi",
  "Kursi Bersama",
  "Kemas Lestari",
  "Roda Pagi",
  "Dapur Melati",
].map((n, i) => ({
  id: "SUP-" + (101 + i),
  name: "PT " + n,
  category: [
    "IT",
    "IT",
    "IT",
    "ATK",
    "ATK",
    "Safety",
    "Mesin",
    "Tekstil",
    "Furnitur",
    "Kemasan",
    "Transport",
    "Katering",
  ][i],
  city: ["Jakarta", "Bandung", "Bekasi", "Depok"][i % 4],
  rating: (40 + ((i * 7) % 10)) / 10,
  price: 75 + i * 2,
  quality: 98 - i,
  delivery: 85 + i,
  relationship: 60 + i * 3,
  terms: "NET " + [30, 14, 45][i % 3],
  contact: [
    "Rina",
    "Tono",
    "Wulan",
    "Anisa",
    "Bayu",
    "Bima",
    "Roni",
    "Rio",
    "Nia",
    "Eva",
    "Adit",
    "Putri",
  ][i],
  personality: ["Persuasif", "Teliti", "Santai"][i % 3],
}));
export const staff: Employee[] = [
  [
    "Pak Bambang",
    "Procurement Manager",
    "Procurement",
    "Singkat",
    "PO kemarin sudah sampai mana ya?",
    "Oke. Kirim perbandingan harga dulu. Saya cek habis meeting.",
  ],
  [
    "Bu Ratna",
    "Finance Manager",
    "Finance",
    "Teliti",
    "Ini urgent banget, tapi budget belum turun.",
    "Cek lagi angkanya, ya. Nolnya suka jalan-jalan.",
  ],
  [
    "Budi Santoso",
    "IT Staff",
    "IT",
    "Terburu-buru",
    "Laptopnya bisa Jumat, kan?",
    "Makasih! HR sudah nanya lagi nih.",
  ],
  [
    "Sinta",
    "HR Staff",
    "HR",
    "Ramah",
    "Pagi! Ada tambahan peserta training.",
    "Siap, aku kirim daftar final. Semoga kali ini beneran final.",
  ],
  [
    "Agus",
    "Warehouse Staff",
    "Warehouse",
    "Praktis",
    "Barang datang kabari saya ya.",
    "Sip, saya kosongkan rak dulu.",
  ],
  [
    "Dimas",
    "Senior Procurement",
    "Procurement",
    "Jenaka",
    "Pak Bambang lagi meeting, coba nanti habis makan siang.",
    "Jangan lupa follow up. PO nggak bisa jalan sendiri, bro.",
  ],
  [
    "Pak Hendra",
    "Production Manager",
    "Production",
    "Tegas",
    "Mesin jangan sampai berhenti.",
    "Saya tunggu ETA hari ini.",
  ],
  [
    "Tim Procurement",
    "Group",
    "Procurement",
    "Santai",
    "Ada yang lihat stempel PO?",
    "Dimas: Coba cek di bawah tumpukan revisi.",
  ],
  [
    "Gudang & Logistik",
    "Group",
    "Warehouse",
    "Sigap",
    "Truk datang jam tiga.",
    "Agus: Siap, tim sudah di lokasi.",
  ],
].map(([name, role, department, personality, message, reply], i) => ({
  name,
  role,
  department,
  personality,
  message,
  reply,
  online: i !== 3 && i !== 6,
}));
export const contacts = staff.concat(
  suppliers.map((s, i) => ({
    name: s.contact,
    department: s.name,
    role: "Supplier Sales",
    personality: s.personality,
    message:
      "Halo, saya " + s.contact + " dari " + s.name + ". Ada kebutuhan baru?",
    reply: [
      "Untuk diskon saya coba ajukan ke bos dulu ya!",
      "Mohon kirim spesifikasi lengkap dan tanggal kirim.",
      "Siap Kak, harga teman kantor.",
    ][i % 3],
    online: true,
  })),
);
const items: [
  string,
  number,
  number,
  number,
  PurchaseRequest["priority"],
  PurchaseRequest["status"],
  string,
][] = [
  [
    "Laptop karyawan baru",
    2,
    10,
    120,
    "Urgent",
    "Submitted",
    "Mohon bantuannya untuk pengadaan 10 unit laptop buat karyawan baru minggu depan. Kalau bisa barangnya sudah datang hari Jumat ya. Maaf mendadak, baru dapat info dari HR.",
  ],
  [
    "Kertas A4",
    5,
    50,
    3,
    "Medium",
    "Pending Approval",
    "Stok tinggal dua rim. Tolong kejar tanda tangan Pak Bambang sebelum semua orang pindah ke printer lantai dua.",
  ],
  [
    "Tinta printer",
    2,
    8,
    4,
    "High",
    "RFQ",
    "Tinta hitam hampir habis. Tolong cari yang orisinal supaya garansi tetap berlaku.",
  ],
  [
    "Safety helmet",
    4,
    40,
    6,
    "High",
    "In Review",
    "Ada audit K3 minggu depan. Ukuran standar, warna kuning ya.",
  ],
  [
    "Mesin produksi",
    6,
    1,
    95,
    "Urgent",
    "Submitted",
    "Mohon minta harga mesin lini kedua termasuk instalasi dan pelatihan operator.",
  ],
  [
    "Seragam karyawan",
    3,
    80,
    12,
    "Low",
    "Draft",
    "Rekap ukuran menyusul. Bisa minta contoh kain dulu?",
  ],
  [
    "Kursi kantor",
    3,
    12,
    9,
    "Medium",
    "Submitted",
    "Sandaran kursi ruang rapat sudah miring semua. Cari yang ada garansinya ya.",
  ],
  [
    "Monitor komputer",
    2,
    5,
    15,
    "High",
    "RFQ",
    "Tim desain minta layar 27 inci. Tolong bandingkan tiga penawaran.",
  ],
  [
    "Material packaging",
    4,
    500,
    5,
    "High",
    "Submitted",
    "Kardus harus tahan lembap untuk pengiriman antarpulau.",
  ],
  [
    "Spare part mesin",
    6,
    3,
    18,
    "Urgent",
    "In Review",
    "Bearing cadangan tinggal satu. Pastikan nomor seri sesuai.",
  ],
  [
    "AC ruang meeting",
    5,
    2,
    13,
    "Medium",
    "Rejected",
    "Pengajuan kemarin ditolak. Mohon revisi biaya pemasangan.",
  ],
  [
    "Sewa kendaraan operasional",
    4,
    2,
    8,
    "Low",
    "Submitted",
    "Perlu mobil untuk kunjungan pabrik. Tolong cek apakah sudah termasuk sopir.",
  ],
  [
    "Konsumsi training",
    3,
    60,
    3,
    "Medium",
    "Submitted",
    "Peserta minta menu tanpa kacang. Tolong konfirmasi ke katering.",
  ],
  [
    "Lisensi software",
    2,
    20,
    10,
    "High",
    "Submitted",
    "Lisensi tahunan mau habis. Mohon cek diskon perpanjangan.",
  ],
  [
    "Peralatan kebersihan",
    5,
    10,
    2,
    "Low",
    "Draft",
    "Tim kebersihan minta pel baru dan cairan pembersih lantai.",
  ],
];
export const vendors = [0, 3, 3, 5, 6, 7, 8, 0, 9, 6, 6, 10, 11, 0, 3];
export function quote(
  requests: PurchaseRequest[],
  pr: number,
  vendor: number,
): Quotation {
  return {
    pr,
    vendor,
    total:
      requests[pr].quotes?.[vendor] ??
      Math.round(
        (requests[pr].budget * (110 - suppliers[vendor].price / 4)) / 100,
      ),
  };
}
export const transactions = (requests: PurchaseRequest[]): Transaction[] =>
  requests.flatMap((r, pr) =>
    r.status === "Approved" || r.status === "Completed"
      ? [
          {
            order: {
              ...quote(requests, pr, r.vendor ?? vendors[pr]),
              id: "PO-" + (1001 + pr),
            },
            department: staff[r.employee].department,
            paid: r.status === "Completed",
            date: r.history.at(-1)!.split(" · ")[0],
          },
        ]
      : [],
  );
export const budget = (requests: PurchaseRequest[]) =>
  (requests[0]?.allocation ?? 150000000) -
  transactions(requests).reduce((sum, t) => sum + t.order.total, 0);

export function fresh(player: Player): GameState {
  const requests = items.map(
    ([item, employee, qty, cost, priority, status], i) => ({
      id: "PR-" + (1001 + i),
      employee,
      item,
      qty,
      budget: cost * 1e6,
      priority,
      status,
      history: [key(date(1)) + " · " + status],
      day: 1,
      deadline: i ? 2 + (i % 10) : 5,
    }),
  );
  const folders = [
    "Purchase Requests",
    "Quotations",
    "Purchase Orders",
    "Supplier Documents",
    "Reports",
    "Personal Documents",
  ];
  return {
    player,
    requests,
    day: 1,
    minute: 480,
    windows: [],
    positions: {},
    recent: [],
    fired: [],
    favorites: [],
    alerts: [],
    step: 0,
    stats: { sent: 0, reviewed: [], read: 0 },
    emails: requests.map((r, i) => ({
      id: i,
      from: staff[r.employee].name,
      to: player.name,
      pr: i,
      read: false,
      star: false,
      folder: "Inbox",
      subject:
        (r.priority === "Urgent" ? "URGENT! " : "") + "Pengadaan " + r.item,
      body:
        "Selamat pagi,\n\n" +
        r.id +
        " · " +
        r.item +
        "\n\n" +
        items[i][6] +
        "\nBudget maksimal " +
        rp(r.budget) +
        ".\n\nTerima kasih,\n" +
        staff[r.employee].name,
    })),
    messages: contacts.map((c, i) => {
      const request = i === 2 ? requests[0] : undefined;
      return {
        contact: i,
        body: request
          ? `Aku baru kirim email soal ${request.id}. Laptopnya bisa sampai Jumat? Aku masih perlu waktu buat instalasi.`
          : c.message,
        time: "08:00",
        mine: false,
        read: ![0, 2, 5].includes(i),
      };
    }),
    events: [
      "09:30 · Meeting " + suppliers[0].name,
      "13:00 · Approval Pak Bambang",
      "15:00 · Pengiriman sampel",
    ].map((label) => ({ label, date: key(date(1)) })),
    files: folders.map((folder, i) => ({
      folder,
      name: [
        "PR-1001.txt",
        "Laptop.txt",
        "PO Template.txt",
        "Supplier Directory.txt",
        "Budget.txt",
        "Employee ID.txt",
      ][i],
      deleted: false,
      content: [
        requests[0].item + " × 10 · " + rp(requests[0].budget),
        suppliers[0].name + " · " + rp(quote(requests, 0, 0).total),
        company + "\nVendor __________\nTotal __________",
        suppliers.map((s) => s.name + " · " + s.contact).join("\n"),
        "Opening allocation · " + rp(150000000),
        player.name + " · " + player.id,
      ][i],
    })),
    notes: [
      {
        id: 1,
        body: "To-do hari ini:\n- Cek email\n- Follow up supplier\n- Minta approval Pak Bambang\n- Jangan lupa makan siang",
        color: "#ffe690",
        x: 9999,
        y: 24,
        pinned: true,
        check: false,
        done: [],
      },
    ],
  };
}
