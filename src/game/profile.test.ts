import { expect, it } from "vitest";
import { profileLink, readProfile } from "./profile";
it("preserves portable profile fields", () => {
  const encoded = profileLink("Ayu & Co", 2, "Normal");
  expect(readProfile(decodeURIComponent(encoded.split(",")[1]))).toEqual({
    version: 1,
    name: "Ayu & Co",
    avatar: 2,
    difficulty: "Normal",
  });
});
it.each([
  { avatar: 8 },
  { avatar: -1 },
  { version: 2 },
  { wallet: 1000 },
  { xp: 500 },
  { role: "Manager" },
  { name: "  " },
])("rejects invalid or privileged data %o", (patch) => {
  expect(() =>
    readProfile(
      JSON.stringify({
        version: 1,
        name: "Ayu",
        avatar: 0,
        difficulty: "Normal",
        ...patch,
      }),
    ),
  ).toThrow();
});
