import { execSync } from "node:child_process";
import { config } from "dotenv";
import { resolve } from "path";
import { resolveMigrateDatabaseUrl, resolveDatabaseUrl } from "../src/lib/database-url";

config({ path: resolve(process.cwd(), ".env") });

const url = resolveMigrateDatabaseUrl() ?? resolveDatabaseUrl();
if (url) {
  process.env.DATABASE_URL = url;
  console.log("vercel-build: DATABASE_URL resolved — running migrations");
  execSync("tsx scripts/db-migrate.ts", { stdio: "inherit" });
  execSync("tsx scripts/ensure-default-split.ts", { stdio: "inherit" });
} else {
  console.warn(
    "vercel-build: no DATABASE_URL / POSTGRES_URL — deploy will run in UI preview mode until you add Postgres env vars.",
  );
}

execSync("next build", { stdio: "inherit" });