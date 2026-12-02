import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env") });

const BG: Record<string, string> = {
  customer: "#0b2340",
  supplier: "#0e6e6a",
  exchanger: "#8d6a2f",
  foreign_buyer: "#8c3a3a",
  other: "#16375c",
};

async function main() {
  const { db } = await import("../src/db");
  const s = await import("../src/db/schema");
  const { isNull, eq } = await import("drizzle-orm");
  const rows = await db.select().from(s.parties).where(isNull(s.parties.image));
  for (const p of rows) {
    const letter = (p.name.trim()[0] || "·");
    const bg = BG[p.type] || BG.other;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="${bg}"/><text x="80" y="104" text-anchor="middle" font-size="72" fill="#e8d5a1" font-family="sans-serif">${letter}</text></svg>`;
    await db.update(s.parties).set({ image: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` }).where(eq(s.parties.id, p.id));
  }
  console.log("avatars", rows.length);
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
