import { getUser, audit } from "@/lib/server";
import { dumpAll } from "@/lib/backup";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await getUser();
  if (!u || u.role !== "admin") return new Response("Forbidden", { status: 403 });
  const data = await dumpAll();
  await audit(u, "backup.download");
  return new Response(JSON.stringify(data), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
