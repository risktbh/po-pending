import { z } from "zod";

// Portable character preferences only. Never hydrate an authoritative save.
const profile = z.strictObject({
  version: z.literal(1),
  name: z.string().trim().min(1).max(24),
  avatar: z.number().int().min(0).max(7),
  difficulty: z.enum(["Normal", "Relaxed", "Challenging"]),
});
export function readProfile(raw: string) {
  return profile.parse(JSON.parse(raw));
}
export function profileLink(name: string, avatar: number, difficulty: string) {
  const data = profile.parse({ version: 1, name, avatar, difficulty });
  return (
    "data:application/json;charset=utf-8," +
    encodeURIComponent(JSON.stringify(data))
  );
}
