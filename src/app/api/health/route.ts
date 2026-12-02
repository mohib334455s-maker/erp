import { db } from "@/db";
import { sql } from "drizzle-orm";
import { isFrontendOnly } from "@/lib/frontend-only";

export const dynamic = "force-dynamic";

export async function GET() {
  if (isFrontendOnly()) return Response.json({ ok: true, preview: true });
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
