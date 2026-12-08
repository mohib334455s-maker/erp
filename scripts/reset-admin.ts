/**
 * Reset admin password (local dev). Usage:
 *   tsx scripts/reset-admin.ts
 *   tsx scripts/reset-admin.ts myuser NewPass123
 */
import { config } from "dotenv";
import { resolve } from "path";
import { eq } from "drizzle-orm";

config({ path: resolve(process.cwd(), ".env") });

async function main() {
  const username = process.argv[2] || "admin";
  const password = process.argv[3] || "admin123";
  const { db } = await import("../src/db");
  const s = await import("../src/db/schema");
  const { hashPassword } = await import("../src/lib/server");

  const users = await db.select().from(s.users).where(eq(s.users.username, username));
  const hash = hashPassword(password);
  if (users.length) {
    await db.update(s.users).set({ passwordHash: hash, active: true }).where(eq(s.users.username, username));
    console.log(`reset-admin: password updated for user "${username}"`);
  } else {
    const any = await db.select().from(s.users).limit(1);
    if (!any.length) {
      console.error("No users in database — open /login for first-time setup.");
      process.exit(1);
    }
    const first = any[0];
    await db.update(s.users).set({ passwordHash: hash, active: true, role: "admin" }).where(eq(s.users.id, first.id));
    console.log(`reset-admin: password updated for "${first.username}" (was no user "${username}")`);
    console.log(`  login username: ${first.username}`);
  }
  console.log(`  password: ${password}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});