/**
 * Logical backup via pg_dump (PostgreSQL custom format, -Fc).
 * Requires pg_dump on PATH (PostgreSQL client tools).
 */
import { config } from "dotenv";
import { resolve } from "path";
import { mkdirSync } from "fs";
import { spawn } from "child_process";

config({ path: resolve(process.cwd(), ".env") });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }
  const outDir = resolve(process.cwd(), process.env.BACKUP_DIR ?? "backups");
  mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const file = resolve(outDir, `erp-${stamp}.dump`);

  await new Promise<void>((ok, fail) => {
    const child = spawn("pg_dump", ["--dbname", url, "-Fc", "-f", file, "--no-owner", "--no-acl"], {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    child.on("error", (e) => fail(e));
    child.on("close", (code) => (code === 0 ? ok() : fail(new Error(`pg_dump exited ${code}`))));
  });

  console.log(`db-backup: wrote ${file}`);
  console.log("restore: pg_restore --clean --if-exists --dbname=%DATABASE_URL% -Fc", file);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});