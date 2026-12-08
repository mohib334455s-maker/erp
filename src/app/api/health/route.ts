import { db } from "@/db";
import { sql } from "drizzle-orm";
import { isFrontendOnly } from "@/lib/frontend-only";
import { resolveDatabaseUrl } from "@/lib/database-url";

export const dynamic = "force-dynamic";

export async function GET() {
  if (isFrontendOnly()) {
    return Response.json({
      ok: true,
      preview: true,
      database: false,
      hint: "Set DATABASE_URL or POSTGRES_URL on the server, then redeploy.",
      vercel: !!process.env.VERCEL,
    });
  }
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, preview: false, database: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "db_error";
    return Response.json(
      { ok: false, preview: false, database: true, connected: false, error: msg, urlPresent: !!resolveDatabaseUrl() },
      { status: 500 },
    );
  }
}