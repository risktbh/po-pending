import { useEffect, useState } from "react";
const scenes = [
  [
    "floor",
    "Explore the Office",
    "Naik lift ke lantai dua. Temui Dimas sebelum duduk di meja.",
  ],
  [
    "desktop6",
    "Manage Procurement",
    "Buka email Budi dan bandingkan tiga penawaran.",
  ],
  [
    "trade",
    "Negotiate with Suppliers",
    "Minta diskon, lalu periksa harga dan ongkir revisi.",
  ],
  [
    "inspection",
    "Handle Unexpected Events",
    "Periksa kiriman dan laporkan masalah sebelum menerima barang.",
  ],
  [
    "p5-skills",
    "Build Your Career",
    "Selesaikan misi dan pilih keterampilan untuk kariermu.",
  ],
  [
    "p5-mart",
    "Personalize Your Workspace",
    "Pakai gaji pribadi untuk belanja di OfficeMart.",
  ],
];
export default function Portfolio() {
  const [install, setInstall] = useState<
    (Event & { prompt: () => Promise<void> }) | null
  >(null);
  useEffect(() => {
    const capture = (e: Event) => {
      e.preventDefault();
      setInstall(e as Event & { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", capture);
    document.getElementById(location.pathname.slice(1))?.scrollIntoView();
    return () => window.removeEventListener("beforeinstallprompt", capture);
  }, []);
  return (
    <main className="folio">
      <header>
        <a href="/">
          <img src="/icon.svg" width="32" alt="" />
          PO PENDING
        </a>
        <nav>
          <a href="#preview">Gameplay</a>
          <a href="#technology">Technology</a>
          {install && (
            <button
              onClick={() => {
                void install.prompt();
                setInstall(null);
              }}
            >
              Install
            </button>
          )}
        </nav>
      </header>
      <section className="hero">
        <div>
          <small>PT SINAR KARYA NUSANTARA • JAKARTA</small>
          <h1>PO PENDING</h1>
          <h2>
            Everyone wants it today.
            <br />
            Nobody approved it yesterday.
          </h2>
          <p>
            Selamat datang di dunia Procurement. Cari supplier, negosiasi harga,
            kejar approval, dan pastikan barang datang sebelum satu kantor
            mencari kamu.
          </p>
          <div className="actions">
            <a href="/play">Play Now</a>
            <a href="/demo">Quick Demo</a>
            <a href="#how-to-play">How to Play</a>
          </div>
        </div>
        <figure>
          <figcaption>
            ● &nbsp; Procurement · Floor 02 <span>08.00 WIB</span>
          </figcaption>
          <img alt="Lantai Procurement di dalam game" src="/floor.png" />
        </figure>
      </section>
      <section id="preview">
        <small>01 / GAMEPLAY</small>
        <h2>A day at the office</h2>
        <div className="gallery">
          {scenes.map(([image, title, desc]) => (
            <article key={image}>
              <a href={"/" + image + ".png"}>
                <img loading="lazy" alt={title} src={"/" + image + ".png"} />
              </a>
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="how-to-play">
        <small>02 / FIELD GUIDE</small>
        <h2>How to Play</h2>
        <ol>
          <li>
            Aktifkan Jelajahi kantor. Gerak dengan WASD atau ketuk tujuan. M
            membuka peta, E untuk interaksi. Absen di G lalu naik lift ke lantai
            2.
          </li>
          <li>
            Pilih Meja saya. Klik dua kali MailBox, buka permintaan laptop lalu
            ikuti tautan PR-1001.
          </li>
          <li>
            Bandingkan harga di ProcureERP. Negosiasikan Q-0-1, terima revisi,
            pilih vendor dan ajukan approval. Periksa anggaran di Finance.
          </li>
          <li>
            Pada hari pengiriman, cocokkan SKU dan jumlah di gudang G. Cek XP di
            My Career. Tekan Ctrl + S dan tunggu Saved sebelum keluar.
          </li>
        </ol>
      </section>
      <section id="technology">
        <small>03 / ENGINEERING</small>
        <h2>Built with React, Phaser & Go</h2>
        <p>
          TypeScript and Zustand connect the desktop to a Phaser office. A* uses
          a binary heap to find a route. The Go REST API checks save versions
          and commits purchase orders and budget changes in a PostgreSQL
          transaction.
        </p>
        <a href="/how-to-play">Player guide</a> ·{" "}
        <a href="/changelog">Release history</a>
      </section>
      <footer>
        <div id="credits">
          PO Pending · 1.0.0-rc.1 · Developed by Riski Mardianto.
        </div>
        <p id="privacy">
          Privacy · Career mode stores account and game data on the server and
          uses a session cookie. Quick Demo resets on reload and awards no
          career progress.
        </p>
        <div id="changelog">
          RC 1 · Guided demo, weighted comparison and stricter payment checks.
        </div>
      </footer>
    </main>
  );
}
