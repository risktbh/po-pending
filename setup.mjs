import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
if (!existsSync(".env"))
  writeFileSync(
    ".env",
    readFileSync(".env.example", "utf8").replace(
      /^(POSTGRES_PASSWORD|JWT_SECRET)=$/gm,
      (_, key) => key + "=" + randomBytes(32).toString("hex"),
    ),
    { flag: "wx", mode: 0o600 },
  );
else console.log("Existing .env retained");
