import type { Career } from "../api/career";

export function levelProgress({ floor, next, profile }: Pick<Career, "floor" | "next"> & { profile: Pick<Career["profile"], "Level" | "XP"> }) {
  if (profile.Level >= 50 || next <= floor) return { max: 1, value: 1 };
  const max = next - floor;
  return { max, value: Math.max(0, Math.min(max, profile.XP - floor)) };
}
