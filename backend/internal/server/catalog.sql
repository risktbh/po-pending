insert into departments(code,name) values
('Procurement','Procurement'),
('Finance','Finance'),
('HR','Human Resources'),
('IT','IT Infrastructure'),
('Production','Production'),
('Warehouse','Warehouse'),
('GA','General Affairs'),
('Management','Management') on conflict do nothing;
insert into employees(employee_code,name,department_id,position,email,avatar_id,personality,communication_style,opening,online) values
(0,'Pak Bambang',(select id from departments where code='Procurement'),'Procurement Manager','staff0@skn.example',0,'Singkat','Oke. Kirim perbandingan harga dulu. Saya cek habis meeting.','PO kemarin sudah sampai mana ya?',true),
(1,'Bu Ratna',(select id from departments where code='Finance'),'Finance Manager','staff1@skn.example',1,'Teliti','Cek lagi angkanya, ya. Nolnya suka jalan-jalan.','Ini urgent banget, tapi budget belum turun.',true),
(2,'Budi Santoso',(select id from departments where code='IT'),'IT Staff','staff2@skn.example',2,'Terburu-buru','Makasih! HR sudah nanya lagi nih.','Laptopnya bisa Jumat, kan?',true),
(3,'Sinta',(select id from departments where code='HR'),'HR Staff','staff3@skn.example',3,'Ramah','Siap, aku kirim daftar final. Semoga kali ini beneran final.','Pagi! Ada tambahan peserta training.',false),
(4,'Agus',(select id from departments where code='Warehouse'),'Warehouse Staff','staff4@skn.example',4,'Praktis','Sip, saya kosongkan rak dulu.','Barang datang kabari saya ya.',true),
(5,'Dimas',(select id from departments where code='Procurement'),'Senior Procurement','staff5@skn.example',5,'Jenaka','Jangan lupa follow up. PO nggak bisa jalan sendiri, bro.','Pak Bambang lagi meeting, coba nanti habis makan siang.',true),
(6,'Pak Hendra',(select id from departments where code='Production'),'Production Manager','staff6@skn.example',6,'Tegas','Saya tunggu ETA hari ini.','Mesin jangan sampai berhenti.',false),
(7,'Tim Procurement',(select id from departments where code='Procurement'),'Group','staff7@skn.example',7,'Santai','Dimas: Coba cek di bawah tumpukan revisi.','Ada yang lihat stempel PO?',true),
(8,'Gudang & Logistik',(select id from departments where code='Warehouse'),'Group','staff8@skn.example',8,'Sigap','Agus: Siap, tim sudah di lokasi.','Truk datang jam tiga.',true),
(9,'Maya',(select id from departments where code='Management'),'Direktur','staff9@skn.example',9,'Singkat','Oke. Kirim perbandingan harga dulu. Saya cek habis meeting.','PO kemarin sudah sampai mana ya?',true),
(10,'Yusuf',(select id from departments where code='GA'),'Admin','staff10@skn.example',10,'Teliti','Cek lagi angkanya, ya. Nolnya suka jalan-jalan.','Ini urgent banget, tapi budget belum turun.',true),
(11,'Tari',(select id from departments where code='Warehouse'),'Kurir','staff11@skn.example',11,'Terburu-buru','Makasih! HR sudah nanya lagi nih.','Laptopnya bisa Jumat, kan?',true),
(12,'Indra',(select id from departments where code='Production'),'Teknisi','staff12@skn.example',12,'Ramah','Siap, aku kirim daftar final. Semoga kali ini beneran final.','Pagi! Ada tambahan peserta training.',false),
(13,'Dewi',(select id from departments where code='IT'),'IT Support','staff13@skn.example',13,'Praktis','Sip, saya kosongkan rak dulu.','Barang datang kabari saya ya.',true) on conflict do nothing;
insert into suppliers(supplier_code,company_name,category,location,email,phone,contact_person,personality,rating,quality_score,delivery_score,price_score,payment_terms,logo_id,opening,reply) values
(0,'PT Awan Komputindo','IT','Jakarta','sales@vendor0.example','021-0000-100','Rina','Persuasif',4,98,85,75,'NET 30',0,'Halo, saya Rina dari PT Awan Komputindo. Ada kebutuhan baru?','Untuk diskon saya coba ajukan ke bos dulu ya!'),
(1,'PT Piksel Mandiri','IT','Bandung','sales@vendor1.example','021-0000-101','Tono','Teliti',4.7,97,86,77,'NET 14',1,'Halo, saya Tono dari PT Piksel Mandiri. Ada kebutuhan baru?','Mohon kirim spesifikasi lengkap dan tanggal kirim.'),
(2,'PT Nusa Digital','IT','Bekasi','sales@vendor2.example','021-0000-102','Wulan','Santai',4.4,96,87,79,'NET 45',2,'Halo, saya Wulan dari PT Nusa Digital. Ada kebutuhan baru?','Siap Kak, harga teman kantor.'),
(3,'PT Pena Mentari','ATK','Depok','sales@vendor3.example','021-0000-103','Anisa','Persuasif',4.1,95,88,81,'NET 30',3,'Halo, saya Anisa dari PT Pena Mentari. Ada kebutuhan baru?','Untuk diskon saya coba ajukan ke bos dulu ya!'),
(4,'PT Kertas Cemerlang','ATK','Jakarta','sales@vendor4.example','021-0000-104','Bayu','Teliti',4.8,94,89,83,'NET 14',4,'Halo, saya Bayu dari PT Kertas Cemerlang. Ada kebutuhan baru?','Mohon kirim spesifikasi lengkap dan tanggal kirim.'),
(5,'PT Helm Sentosa','Safety','Bandung','sales@vendor5.example','021-0000-105','Bima','Santai',4.5,93,90,85,'NET 45',5,'Halo, saya Bima dari PT Helm Sentosa. Ada kebutuhan baru?','Siap Kak, harga teman kantor.'),
(6,'PT Baja Kencana','Mesin','Bekasi','sales@vendor6.example','021-0000-106','Roni','Persuasif',4.2,92,91,87,'NET 30',6,'Halo, saya Roni dari PT Baja Kencana. Ada kebutuhan baru?','Untuk diskon saya coba ajukan ke bos dulu ya!'),
(7,'PT Sinar Konveksi','Tekstil','Depok','sales@vendor7.example','021-0000-107','Rio','Teliti',4.9,91,92,89,'NET 14',7,'Halo, saya Rio dari PT Sinar Konveksi. Ada kebutuhan baru?','Mohon kirim spesifikasi lengkap dan tanggal kirim.'),
(8,'PT Kursi Bersama','Furnitur','Jakarta','sales@vendor8.example','021-0000-108','Nia','Santai',4.6,90,93,91,'NET 45',8,'Halo, saya Nia dari PT Kursi Bersama. Ada kebutuhan baru?','Siap Kak, harga teman kantor.'),
(9,'PT Kemas Lestari','Kemasan','Bandung','sales@vendor9.example','021-0000-109','Eva','Persuasif',4.3,89,94,93,'NET 30',9,'Halo, saya Eva dari PT Kemas Lestari. Ada kebutuhan baru?','Untuk diskon saya coba ajukan ke bos dulu ya!'),
(10,'PT Roda Pagi','Transport','Bekasi','sales@vendor10.example','021-0000-110','Adit','Teliti',4,88,95,95,'NET 14',10,'Halo, saya Adit dari PT Roda Pagi. Ada kebutuhan baru?','Mohon kirim spesifikasi lengkap dan tanggal kirim.'),
(11,'PT Dapur Melati','Katering','Depok','sales@vendor11.example','021-0000-111','Putri','Santai',4.7,87,96,97,'NET 45',11,'Halo, saya Putri dari PT Dapur Melati. Ada kebutuhan baru?','Siap Kak, harga teman kantor.'),
(12,'PT Maju Jaya Teknologi','IT','Jakarta','sales@vendor12.example','021-0000-112','Arni','Persuasif',4,98,85,75,'NET 30',12,'Halo, saya Arni dari PT Maju Jaya Teknologi. Ada kebutuhan baru?','Baik, kami cek dulu ya.'),
(13,'CV Cahaya Teknik','Mesin','Bekasi','sales@vendor13.example','021-0000-113','Wawan','Persuasif',4.2,92,91,87,'NET 30',13,'Halo, saya Wawan dari CV Cahaya Teknik. Ada kebutuhan baru?','Baik, kami cek dulu ya.'),
(14,'PT Prima Office Supply','ATK','Jakarta','sales@vendor14.example','021-0000-114','Raka','Teliti',4.8,94,89,83,'NET 14',14,'Halo, saya Raka dari PT Prima Office Supply. Ada kebutuhan baru?','Baik, kami cek dulu ya.') on conflict do nothing;
insert into products(product_code,name,category,unit,reference_price) values
(0,'Laptop karyawan baru','IT','unit',12000000),
(1,'Kertas A4','ATK','unit',60000),
(2,'Tinta printer','ATK','unit',500000),
(3,'Safety helmet','Safety','unit',150000),
(4,'Mesin produksi','Mesin','unit',95000000),
(5,'Seragam karyawan','Tekstil','unit',150000),
(6,'Kursi kantor','Furnitur','unit',750000),
(7,'Monitor komputer','IT','unit',3000000),
(8,'Material packaging','Kemasan','unit',10000),
(9,'Spare part mesin','Mesin','unit',6000000),
(10,'AC ruang meeting','Mesin','unit',6500000),
(11,'Sewa kendaraan operasional','Transport','unit',4000000),
(12,'Konsumsi training','Katering','unit',50000),
(13,'Lisensi software','IT','unit',500000),
(14,'Peralatan kebersihan','ATK','unit',200000),
(15,'Meja kerja','Furnitur','unit',100000),
(16,'Router','IT','unit',100000),
(17,'Sepatu safety','Safety','unit',100000),
(18,'Label gudang','Kemasan','unit',100000),
(19,'Sewa mobil','Transport','unit',100000),
(20,'Pulpen','ATK','unit',100000),
(21,'Kopi','Katering','unit',100000),
(22,'Tisu','ATK','unit',100000),
(23,'Lampu LED','Mesin','unit',100000),
(24,'Kabel HDMI','IT','unit',100000),
(25,'Papan tulis','ATK','unit',100000),
(26,'Proyektor','IT','unit',100000),
(27,'Mouse','IT','unit',100000),
(28,'Keyboard','IT','unit',100000),
(29,'Buku agenda','ATK','unit',100000) on conflict do nothing;
insert into request_templates(code,product_id,requester_id,qty,priority,status,budget,deadline,subject,body,vendor) values
(0,(select id from products where product_code=0),(select id from employees where employee_code=2),10,'Urgent','Submitted',120000000,5,'URGENT! Pengadaan Laptop karyawan baru','Selamat pagi,

Mohon bantuannya untuk pengadaan 10 unit laptop buat karyawan baru minggu depan. Kalau bisa barangnya sudah datang hari Jumat ya. Maaf mendadak, baru dapat info dari HR.
Budget maksimal Rp 120.000.000.

Terima kasih,
Budi Santoso',0),
(1,(select id from products where product_code=1),(select id from employees where employee_code=5),50,'Medium','Pending Approval',3000000,3,'Pengadaan Kertas A4','Selamat pagi,

Stok tinggal dua rim. Tolong kejar tanda tangan Pak Bambang sebelum semua orang pindah ke printer lantai dua.
Budget maksimal Rp 3.000.000.

Terima kasih,
Dimas',3),
(2,(select id from products where product_code=2),(select id from employees where employee_code=2),8,'High','RFQ',4000000,4,'Pengadaan Tinta printer','Selamat pagi,

Tinta hitam hampir habis. Tolong cari yang orisinal supaya garansi tetap berlaku.
Budget maksimal Rp 4.000.000.

Terima kasih,
Budi Santoso',3),
(3,(select id from products where product_code=3),(select id from employees where employee_code=4),40,'High','In Review',6000000,5,'Pengadaan Safety helmet','Selamat pagi,

Ada audit K3 minggu depan. Ukuran standar, warna kuning ya.
Budget maksimal Rp 6.000.000.

Terima kasih,
Agus',5),
(4,(select id from products where product_code=4),(select id from employees where employee_code=6),1,'Urgent','Submitted',95000000,6,'URGENT! Pengadaan Mesin produksi','Selamat pagi,

Mohon minta harga mesin lini kedua termasuk instalasi dan pelatihan operator.
Budget maksimal Rp 95.000.000.

Terima kasih,
Pak Hendra',6),
(5,(select id from products where product_code=5),(select id from employees where employee_code=3),80,'Low','Draft',12000000,7,'Pengadaan Seragam karyawan','Selamat pagi,

Rekap ukuran menyusul. Bisa minta contoh kain dulu?
Budget maksimal Rp 12.000.000.

Terima kasih,
Sinta',7),
(6,(select id from products where product_code=6),(select id from employees where employee_code=3),12,'Medium','Submitted',9000000,8,'Pengadaan Kursi kantor','Selamat pagi,

Sandaran kursi ruang rapat sudah miring semua. Cari yang ada garansinya ya.
Budget maksimal Rp 9.000.000.

Terima kasih,
Sinta',8),
(7,(select id from products where product_code=7),(select id from employees where employee_code=2),5,'High','RFQ',15000000,9,'Pengadaan Monitor komputer','Selamat pagi,

Tim desain minta layar 27 inci. Tolong bandingkan tiga penawaran.
Budget maksimal Rp 15.000.000.

Terima kasih,
Budi Santoso',0),
(8,(select id from products where product_code=8),(select id from employees where employee_code=4),500,'High','Submitted',5000000,10,'Pengadaan Material packaging','Selamat pagi,

Kardus harus tahan lembap untuk pengiriman antarpulau.
Budget maksimal Rp 5.000.000.

Terima kasih,
Agus',9),
(9,(select id from products where product_code=9),(select id from employees where employee_code=6),3,'Urgent','In Review',18000000,11,'URGENT! Pengadaan Spare part mesin','Selamat pagi,

Bearing cadangan tinggal satu. Pastikan nomor seri sesuai.
Budget maksimal Rp 18.000.000.

Terima kasih,
Pak Hendra',6),
(10,(select id from products where product_code=10),(select id from employees where employee_code=5),2,'Medium','Rejected',13000000,2,'Pengadaan AC ruang meeting','Selamat pagi,

Pengajuan kemarin ditolak. Mohon revisi biaya pemasangan.
Budget maksimal Rp 13.000.000.

Terima kasih,
Dimas',6),
(11,(select id from products where product_code=11),(select id from employees where employee_code=4),2,'Low','Submitted',8000000,3,'Pengadaan Sewa kendaraan operasional','Selamat pagi,

Perlu mobil untuk kunjungan pabrik. Tolong cek apakah sudah termasuk sopir.
Budget maksimal Rp 8.000.000.

Terima kasih,
Agus',10),
(12,(select id from products where product_code=12),(select id from employees where employee_code=3),60,'Medium','Submitted',3000000,4,'Pengadaan Konsumsi training','Selamat pagi,

Peserta minta menu tanpa kacang. Tolong konfirmasi ke katering.
Budget maksimal Rp 3.000.000.

Terima kasih,
Sinta',11),
(13,(select id from products where product_code=13),(select id from employees where employee_code=2),20,'High','Submitted',10000000,5,'Pengadaan Lisensi software','Selamat pagi,

Lisensi tahunan mau habis. Mohon cek diskon perpanjangan.
Budget maksimal Rp 10.000.000.

Terima kasih,
Budi Santoso',0),
(14,(select id from products where product_code=14),(select id from employees where employee_code=5),10,'Low','Draft',2000000,6,'Pengadaan Peralatan kebersihan','Selamat pagi,

Tim kebersihan minta pel baru dan cairan pembersih lantai.
Budget maksimal Rp 2.000.000.

Terima kasih,
Dimas',3),
(15,(select id from products where product_code=15),(select id from employees where employee_code=5),10,'Urgent','Submitted',1000000,5,'Meja kerja','Pagi, mohon penawaran Meja kerja.',8),
(16,(select id from products where product_code=16),(select id from employees where employee_code=5),10,'Medium','Submitted',1000000,3,'Router','Pagi, mohon penawaran Router.',0),
(17,(select id from products where product_code=17),(select id from employees where employee_code=5),10,'High','Submitted',1000000,4,'Sepatu safety','Pagi, mohon penawaran Sepatu safety.',5),
(18,(select id from products where product_code=18),(select id from employees where employee_code=5),10,'High','Submitted',1000000,5,'Label gudang','Pagi, mohon penawaran Label gudang.',9),
(19,(select id from products where product_code=19),(select id from employees where employee_code=5),10,'Urgent','Submitted',1000000,6,'Sewa mobil','Pagi, mohon penawaran Sewa mobil.',10) on conflict do nothing;
insert into supplier_products(supplier_id,product_id,unit_price) select s.id,p.id,round(p.reference_price*(440-s.price_score)/400.0) from suppliers s cross join products p on conflict do nothing;
