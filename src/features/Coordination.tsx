import { contacts } from "../game/data";
import { coordination } from "../game/network";
import type { PurchaseRequest } from "../game/model";
import { openApp, useGame } from "../game/store";
import { useSim } from "../api/simulation";
import { byKey, currentTopic } from "../game/stories";

export function Coordination({
  request,
  onSelect,
}: {
  request: PurchaseRequest;
  onSelect?: (id: number) => void;
}) {
  const messages = useGame((g) => g.messages);
  const day = useGame((g) => g.day);
  const rows = coordination(messages, request);
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m.topic !== request.id || m.mine || !byKey(m.key)?.picks) continue;
    const decision = messages
      .slice(i + 1)
      .find(
        (v) =>
          v.mine &&
          v.topic === m.topic &&
          v.contact === m.contact &&
          byKey(v.key)?.scene === m.key,
      );
    const result =
      decision?.body ??
      (!currentTopic(m.key, request)
        ? "Tahap ini sudah selesai"
        : (m.day ?? 0) < day - 1
          ? "Waktu tanggapan berakhir"
          : undefined);
    rows.unshift({
      source: "Hari " + m.day + " · " + m.time,
      contact: m.contact,
      question: m.body,
      result,
    });
  }
  if (!rows.length) return null;
  const pending = rows.filter((row) => !row.result).length;
  return (
    <details key={request.id} className="coordination">
      <summary>
        Koordinasi {request.id} ·{" "}
        {pending ? pending + " menunggu balasan" : "Sudah ditanggapi"}
      </summary>
      {rows.map((row, i) => (
        <div key={row.source + "/" + row.contact + "/" + i}>
          <b>
            {row.source} → {contacts[row.contact].name}
          </b>
          <p>{row.result ?? row.question}</p>
          <button
            onClick={() => {
              useSim.setState({ focus: "" });
              if (onSelect) onSelect(row.contact);
              else openApp("OfficeChat", row.contact, request.id);
            }}
          >
            {row.result ? "Lihat obrolan" : "Tanggapi"} ·{" "}
            {contacts[row.contact].name}
          </button>
        </div>
      ))}
    </details>
  );
}
