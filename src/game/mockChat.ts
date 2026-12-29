import type { ChatMessage, PurchaseRequest } from "./model";

// Desktop-only mock. Never generate a transaction or make a server request.
export function mockReply(
  contact: number,
  messages: ChatMessage[],
  requests: PurchaseRequest[],
) {
  const history = messages
    .filter((m) => m.contact === contact)
    .slice(-12)
    .reverse();
  const text = history[0]?.body.toLowerCase() ?? "";
  const last = history.find((m) => !m.mine)?.body;
  const pick = (a: string, b: string) => (last === a ? b : a);
  if (/\bmakan\b/.test(text))
    return contact === 5
      ? "Belum nih, mau bareng ke kantin?"
      : "Belum sempat. Kamu sendiri sudah makan?";
  if (/\b(apa kabar|gimana kabarnya|sehat)\b/.test(text))
    return "Baik, makasih sudah nanya. Kamu gimana?";
  if (/\b(makasi+h?|terima kasih|thanks|thx)\b/.test(text))
    return pick("Sama-sama!", "Siap, senang bisa bantu.");
  if (/\b(siap|oke|ok|sip)\b/.test(text))
    return "Oke, kabari kalau ada kendala ya.";
  if (contact >= 9 && /diskon|harga|ongkir|%/.test(text))
    return "Barang yang mana, Kak? Coba cek penawaran kami di SupplierHub ya.";
  if (contact < 9) {
    const find = (s: string) => {
      const id = s.match(/\bpr[ -]?(\d{4,})\b/i);
      if (id) return requests.find((r) => r.id === "PR-" + id[1]);
      const hits = requests.filter((r) =>
        s
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .includes(r.item.split(" ")[0].toLowerCase()),
      );
      return hits.length === 1 ? hits[0] : undefined;
    };
    const prior =
      /kapan|gimana|terus|yang tadi|status|sampai|diskon|%/.test(text) &&
      !/\b(pr|po)[ -]?\d/i.test(text)
        ? history.slice(1).find((m) => m.mine && find(m.body))
        : undefined;
    const request = find(text) ?? (prior && find(prior.body));
    if (request)
      return (
        request.id +
        " (" +
        request.item +
        ") di ERP masih tercatat sebagai " +
        request.status +
        "."
      );
  }
  if (/approval|\bpr\b|\bpo\b|pengiriman|status/.test(text))
    return "Dokumen yang mana? Kirim nomornya ya.";
  if (/\b(halo|hai|pagi|siang|sore|hi)\b/.test(text))
    return pick("Halo, ada yang bisa saya bantu?", "Iya, ada apa?");
  return pick(
    "Boleh jelaskan sedikit lagi?",
    "Bagian mana yang mau kamu bahas?",
  );
}
