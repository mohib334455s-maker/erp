import type { ReactNode } from "react";
import Shell from "@/components/Shell";
import { getSettings, requireUser } from "@/lib/server";
import { canRead, type Mod } from "@/lib/fmt";
import { autoBackup } from "@/lib/backup";
import { isFrontendOnly } from "@/lib/frontend-only";

export const dynamic = "force-dynamic";
const MODS: Mod[] = ["dashboard", "sales", "purchases", "shipments", "exchange", "products", "warehouse", "parties", "exports", "expenses", "accounting", "partners", "reports", "settings"];

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const st = await getSettings();
  if (!isFrontendOnly() && user.role === "admin") void autoBackup();
  const allowed = MODS.filter((m) => canRead(user.role, m));
  return (
    <Shell user={{ name: user.name, role: user.role }} allowed={allowed} biz={st.bizName || ""} preview={isFrontendOnly()} onVercel={!!process.env.VERCEL}>
      {children}
    </Shell>
  );
}
