import { expect, it } from "vitest";
import { mockReply } from "./mockChat";
import { fresh } from "./data";
const { requests } = fresh({
  id: "001",
  name: "Riski",
  avatar: 0,
  difficulty: "Normal",
  xp: 0,
  energy: 100,
  reputation: 50,
  integrity: 50,
  level: 1,
});
const msg = (body: string, contact = 0) => ({
  body,
  contact,
  read: true,
  mine: true,
  time: "08:00",
});
it("keeps mock follow-ups in their own conversation", () => {
  const conversation = [
    msg("Laptop gimana?"),
    msg("PR-1002", 5),
    msg("Kapan sampai?"),
  ];
  expect(mockReply(0, conversation, requests)).toContain("PR-1001");
  expect(mockReply(5, conversation, requests)).toContain("PR-1002");
});
it("answers small talk without adding a purchase request", () => {
  expect(mockReply(0, [msg("Pak, sudah makan?")], requests)).toContain("makan");
  expect(mockReply(5, [msg("makasih", 5)], requests)).toContain("Sama-sama");
  expect(mockReply(0, [msg("acak")], requests)).not.toContain("PR-");
});
