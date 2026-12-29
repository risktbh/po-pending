import { useState } from "react";
import { Avatar } from "../components/ui";
import { useGame, editGame, openApp } from "../game/store";
import type { AppId } from "../game/model";
const goals = [
  "Buka MailBox. Klik dua kali ikon di desktop.",
  "Baca email laptop dari Budi.",
  "Klik tautan ProcureERP di email Budi.",
  "Buka PR-1001 di Purchase Requests.",
  "Sekarang buka SupplierHub.",
  "Centang tiga supplier IT lalu klik Compare.",
  "Buka OfficeChat.",
  "Kirim pesan ke Pak Bambang. Sopan dikit, ya.",
  "Di ProcureERP, buka Approval Center lalu klik nomor PR untuk cek approval.",
  "Buka menu ProcurementOS lalu Save Game. Atau tekan Ctrl + S.",
];
const links: AppId[] = [
  "MailBox",
  "MailBox",
  "ProcureERP",
  "ProcureERP",
  "SupplierHub",
  "SupplierHub",
  "OfficeChat",
  "OfficeChat",
  "ProcureERP",
  "Settings",
];
export function Tutorial() {
  const step = useGame((g) => g.step),
    [page, set] = useState(-1),
    [mini, toggle] = useState(false);
  if (step > 10) return null;
  const i = page === -1 ? step : Math.min(step, page);
  function close() {
    editGame((g) => {
      g.step = 11;
    });
  }
  return (
    <aside className={"mentor popup " + (mini ? "tiny" : "")}>
      <div className="row">
        <Avatar id={5} size={mini ? 26 : 48} />
        <b className="grow">Dimas · {Math.min(step + 1, 10)}/10</b>
        <button aria-label="Toggle tutorial" onClick={() => toggle(!mini)}>
          {mini ? "+" : "−"}
        </button>
      </div>
      {!mini &&
        (step === 10 ? (
          <>
            <h2>Welcome to Corporate Life</h2>
            <button onClick={close}>Terima kasih!</button>
          </>
        ) : (
          <>
            <progress value={step} max={10} />
            {!i && (
              <p>
                Halo, gue Dimas, senior lo di Procurement! Cari barang bagus,
                murah, datang tepat waktu. Yang bikin susah biasanya manusianya.
              </p>
            )}
            <p>{goals[i]}</p>
            <div className="row">
              {i > 0 && <button onClick={() => set(i - 1)}>Prev</button>}
              {i < step ? (
                <button onClick={() => set(i + 1 === step ? -1 : i + 1)}>
                  Next
                </button>
              ) : (
                i < 9 && (
                  <button
                    className="gold"
                    onClick={() => openApp(links[i], i === 7 ? 0 : undefined)}
                  >
                    {links[i]}
                  </button>
                )
              )}
              <button onClick={close}>Skip tutorial</button>
            </div>
          </>
        ))}
    </aside>
  );
}
