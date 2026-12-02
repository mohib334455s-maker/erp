import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env") });

const t = (k: string) => k;

async function main() {
  const { REPORTS, buildReport } = await import("../src/lib/reports");
  const { today, yearStart } = await import("../src/lib/fmt");
  const f = { from: yearStart(), to: today() };
  const failures: string[] = [];
  for (const r of REPORTS) {
    try {
      const rep = await buildReport(r.key, f, t, "fa");
      if (!rep) {
        failures.push(`${r.key}: null report`);
        continue;
      }
      if (!Array.isArray(rep.rows) || !rep.columns?.length) {
        failures.push(`${r.key}: bad shape`);
        continue;
      }
      console.log(`ok  ${r.key} (${rep.rows.length} rows)`);
    } catch (e: unknown) {
      failures.push(`${r.key}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (failures.length) {
    console.error("report failures:\n" + failures.join("\n"));
    process.exit(1);
  }
  console.log("test-reports: all ok");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});