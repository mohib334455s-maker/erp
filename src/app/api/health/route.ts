import { db } from "@/db";
import { sql } from "drizzle-orm";
import { isFrontendOnly } from "@/lib/frontend-only";
import { databaseEnvPresent, resolveDatabaseUrl } from "@/lib/database-url";

export const dynamic = "force-dynamic";

export async function GET() {
  const envPresent = databaseEnvPresent();
  if (isFrontendOnly()) {
    return Response.json({
      ok: true,
      preview: true,
      database: false,
      hint: "Add Postgres env vars on Vercel (erp project), then Redeploy. Open Storage → neon DB → ensure Production env is linked.",
      vercel: !!process.env.VERCEL,
      envPresent,
      frontendOnlyFlag: process.env.FRONTEND_ONLY ?? null,
    });
  }
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, preview: false, database: true, envPresent });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "db_error";
    return Response.json(
      {
        ok: false,
        preview: false,
        database: true,
        connected: false,
        error: msg,
        urlResolved: !!resolveDatabaseUrl(),
        envPresent,
      },
      { status: 500 },
    );
  }
}