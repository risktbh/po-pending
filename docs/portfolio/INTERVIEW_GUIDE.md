# Interview guide • Panduan wawancara
Use the working demo and code to support each answer. Distinguish implementation choices from the author's personal motivations.

|Topic|English|Bahasa Indonesia|
|---|---|---|
|1. Purpose|Model the impact of supplier, budget and deadline decisions in an office game.|Game ini memperlihatkan dampak pilihan pemasok, anggaran, dan tenggat waktu.|
|2. React|Components share desktop controls and render form state. Zustand selectors connect the windows.|Komponen berbagi kontrol desktop. Selektor Zustand menghubungkan jendela ke data game.|
|3. Go|One service keeps related writes in one transaction. A provider interface isolates dialogue selection.|Satu layanan memudahkan transaksi atomik. Antarmuka provider memisahkan pemilihan dialog.|
|4. PostgreSQL|Constraints enforce nonnegative balances. Composite keys tie child rows to a save.|Constraint menjaga saldo. Kunci gabungan membatasi relasi data dalam satu save.|
|5. Phaser|A scene owns sprites, camera and input while React manages menus.|Scene mengatur sprite, kamera, dan input. React menangani menu.|
|6. Workflow|A transition table restricts changes. RFQs use preset quotes. Approval creates a PO.|Tabel transisi membatasi perubahan. Penawaran sudah tersedia. Persetujuan membuat PO.|
|7. Scoring|Price contributes 40%, quality 30%, delivery history 20% and five-star rating 10%. The buyer decides.|Bobot harga 40%, mutu 30%, ketepatan pengiriman 20%, dan rating 10%. Pemain tetap memilih.|
|8. A*|A binary heap prioritizes cost so far plus an estimate to the goal. Walkable tiles form the graph.|Binary heap memprioritaskan biaya yang ditempuh ditambah perkiraan sisa perjalanan. Tile membentuk graf.|
|9. Duplicates|Save locks serialize commands. Revision and request keys prevent stale writes and replayed effects.|Kunci baris mengurutkan perintah. Versi dan kunci permintaan mencegah efek ganda.|
|10. Finance|Available equals total less commitments and spending. Payment moves the same amount between buckets.|Pembayaran memindahkan komitmen ke pengeluaran sehingga anggaran tersedia tidak berkurang dua kali.|
|11. Persistence|The API returns a bootstrap projection, then resource lists. Local mock backups are separate.|API mengembalikan ringkasan dan daftar data. Cadangan lokal terpisah dari akun.|
|12. NPCs|Game time determines destinations. The client routes people on one floor and respawns them across floors.|Jam game menentukan tujuan NPC. Perpindahan antarlantai langsung tampil di tujuan.|
|13. AI validation|Only an allowed greeting identifier is accepted. Commercial terms are computed in Go.|Hanya ID sapaan yang diizinkan. Harga dan ketentuan dihitung di Go.|
|14. Offline rules|Rule-based negotiation works without a paid provider. Career persistence still needs the server.|Negosiasi berbasis aturan berjalan tanpa kunci AI. Karier tetap memerlukan server.|
|15. Bridge|React updates the scene through a mutable bridge. Arrivals and interactions update the UI.|React mengirim data melalui bridge. Kedatangan dan interaksi memperbarui UI.|
|16. Performance|Separate page imports defer Phaser. An actor cache protects sprites still in use.|Impor dinamis menunda Phaser. Cache mempertahankan tekstur yang masih dipakai.|
|17. Testing|Vitest checks local logic. Go tests run against isolated PostgreSQL. Playwright checks user journeys.|Vitest menguji logika lokal, Go menguji transaksi PostgreSQL, Playwright menguji perjalanan pemain.|
|18. Deployment|Nginx serves assets and proxies REST calls. A migration job completes before API startup.|Nginx menyajikan aset dan meneruskan REST. Migrasi selesai sebelum API aktif.|
|19. Trade-off|The compact demo is deterministic. It simplifies lead time and skips real supplier outreach.|Demo deterministik mempercepat waktu pengiriman dan memakai penawaran awal.|
|20. Next iteration|Add independent receipt lines, partial invoice allocation and supplier evaluation, then test on phones.|Tambahkan rincian penerimaan, alokasi invoice parsial, dan evaluasi pemasok. Uji di ponsel fisik.|

For a code walkthrough open src/world/nav.ts, src/game/scoring.ts, backend/internal/server/procurement.go and simulation_test.go. Explain the rollback assertions before discussing production readiness.
