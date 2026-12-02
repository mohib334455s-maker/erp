import Link from "next/link";
import { FileBarChart } from "lucide-react";
import { getT, guard } from "@/lib/server";
import { REPORTS } from "@/lib/reports";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ReportsIndex() {
  await guard("reports");
  const { t } = await getT();
  return (
    <div>
      <PageHeader title={t("nav.reports")} />
      {(["trade", "finance"] as const).map((g) => (
        <div key={g} className="mb-6">
          <h2 className="mb-3 text-sm font-bold text-mute">{t("rep.group." + g)}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {REPORTS.filter((r) => r.group === g).map((r) => (
              <Link key={r.key} href={`/reports/${r.key}`} className="card flex gap-3 p-4 transition-colors hover:bg-navy-soft/50">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-soft text-teal"><FileBarChart size={20} /></span>
                <div className="text-sm font-semibold text-navy">{t(r.title)}</div>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
