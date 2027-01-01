import type { ChatMessage, PurchaseRequest } from "./model";
import { progress } from "./conversation";
import { dateLabel, rp } from "./data";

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
  const text = history[0]?.body.toLowerCase().trim() ?? "";
  const last = history.find((m) => !m.mine)?.body;
  const pick = (a: string, b: string) => (last === a ? b : a);
  if (last?.includes("mau bareng") && /yuk|ayo|boleh|gas/.test(text))
    return "Yuk, ketemu di kantin. Gue cari tempat duduk dulu.";
  if (last?.includes("Kamu gimana") && /baik|sehat|lumayan/.test(text))
    return contact === 5
      ? "Syukurlah. Udah mulai betah di sini?"
      : "Syukurlah. Kerjaannya lancar hari ini?";
  if (
    /\b(sudah|udah|belum) makan\b/.test(text) &&
    !text.includes("?") &&
    last?.includes("sudah makan")
  )
    return text.includes("belum")
      ? "Sempatkan istirahat sebentar, ya."
      : "Enak, dong. Tadi makan apa?";
  if (/\bmakan\b/.test(text))
    return contact === 5
      ? "Belum nih, mau bareng ke kantin?"
      : "Belum sempat. Kamu sendiri sudah makan?";
  if (/\b(apa kabar|gimana kabarnya|sehat)\b/.test(text))
    return "Baik, makasih sudah nanya. Kamu gimana?";
  if (
    /^(makasi+h?|terima kasih|thanks|thx)( ya| pak| bu| mas| bro)*[.! ]*$/.test(
      text,
    )
  )
    return pick("Sama-sama!", "Siap, senang bisa bantu.");
  if (
    /^(siap|oke|ok|sip)\b/.test(text) &&
    !/\?|kapan|gimana|berapa|status|approval|\bpr|harga|sampai/.test(text)
  )
    return contact === 2
      ? "Makasih! Kalau sudah ada tanggalnya, kabari aku ya."
      : contact === 5
        ? "Sip. Kalau mentok, colek gue aja."
        : pick(
            "Oke, kabari kalau ada kendala ya.",
            "Baik, saya tunggu kabarnya.",
          );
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
      /kapan|gimana|terus|yang tadi|status|sampai|diskon|%|anggaran|budget|berapa|jumlah|tenggat|deadline|kirim|approval|jumat|email|selanjutnya/.test(
        text,
      ) && !/\b(pr|po)[ -]?\d/i.test(text)
        ? history.slice(1).find((m) => find(m.body))
        : undefined;
    const request = find(text) ?? (prior && find(prior.body));
    if (request) {
      const { id, status } = request;
      if (/budget|anggaran/.test(text))
        return `Batas anggaran ${id} itu ${rp(request.budget)}.`;
      if (/jumlah|berapa unit/.test(text))
        return `Di ${id} jumlahnya ${request.qty}.`;
      if (/tenggat|deadline/.test(text))
        return `Target ${id} tanggal ${dateLabel(request.deadline)}.`;
      if (
        status === "Completed" ||
        status === "Rejected" ||
        status === "Approved"
      )
        return id + " " + progress(request);
      if (/sampai|kirim|tiba|jumat|kapan datang/.test(text))
        return contact === 2
          ? `Aku butuhnya ${dateLabel(request.deadline)}, tapi ${id} belum punya jadwal kirim. Kalau vendor sudah kasih tanggal, kabari aku ya.`
          : `${id} belum punya jadwal kirim. Target kebutuhannya ${dateLabel(request.deadline)}.`;
      if (contact === 0 && status === "Pending Approval")
        return `${id} sudah masuk antrean saya. Apa pertimbanganmu memilih vendor ini?`;
      if (contact === 5) return `Coba lihat, ${id} ${progress(request)}`;
      return id + " " + progress(request);
    }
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
