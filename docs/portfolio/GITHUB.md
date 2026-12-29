# PO Pending · Portfolio kit

## GitHub About

A browser-based procurement game set in Jakarta. Explore a pixel-art office, compare suppliers, negotiate prices and reconcile purchase orders. Built with React, TypeScript, Phaser, Go and PostgreSQL.

**Repository name**  `po-pending`

**Topics**  `procurement` `simulation-game` `typescript` `react` `phaser` `golang` `postgresql` `playwright` `ollama` `pixel-art`

## Deskripsi portofolio

**PO Pending — Simulasi pengadaan barang di kantor virtual**

Saya membangun game simulasi pengadaan berbasis web yang menempatkan pemain sebagai staf procurement di Jakarta. Pemain menerima permintaan barang, membandingkan penawaran supplier, menegosiasikan harga, dan memeriksa kiriman. Dalam satu skenario, pemain harus mendapatkan sepuluh laptop sebelum Jumat dengan anggaran Rp120 juta.

Saya menghubungkan kantor pixel art di Phaser dengan desktop interaktif berbasis React dan TypeScript. Pada mode karier, API Go dan PostgreSQL mencatat perubahan anggaran dan status pesanan dalam satu transaksi. Saya menambahkan pemeriksaan versi save dan kunci idempotensi untuk mencegah pencatatan ganda saat pemain mengulangi permintaan. OfficeChat juga mendukung Qwen3 lokal untuk percakapan santai, sementara keputusan transaksi tetap ditangani server.

## English portfolio copy

I built PO Pending, a browser game about the trade-offs behind a purchase order. The player moves through a Jakarta office, opens a simulated desktop and decides which supplier can deliver ten laptops before Friday on a Rp120 million budget.

I connected a Phaser office to a React and TypeScript desktop. In career mode, a Go API and PostgreSQL keep orders and budget entries consistent across retries. I tested the full-quantity purchase path in Chrome and added rollback tests for mismatched invoices and commitments. The standalone demo lets reviewers try the core decisions without a login or database.

## CV highlights

- Built a six-floor Phaser office with A* navigation and a React desktop with twelve apps.
- Implemented transactional purchase orders, save version checks and idempotent writes in Go and PostgreSQL.
- Automated a Chrome purchase journey covering supplier selection, negotiation, approval, receipt validation and payment.

## Share the demo

Run `npm ci`, `npm run build:demo` and `npm run test:standalone` with Node 24 and Chrome. Send `release/demo/index.html` as a downloadable file or attach it to a GitHub Release. The demo contains fictional data, runs in memory and resets on replay. The [recording](quick-demo.webm) shows the guided path. Career screenshots include features outside the demo.

For GitHub Pages, choose GitHub Actions in repository Settings → Pages. Under Actions, run **Publish playable demo** from the default branch. The workflow tests the standalone file and deploys only the demo directory. Copy the URL from the successful deployment to the repository Website field. [GitHub Pages workflow guide](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

Before sharing the full repository, review [asset provenance](../ASSET_MANIFEST.md). Keep private environment files, database dumps and downloaded runtimes out of Git. No game server or model is published by this workflow.
