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
              <Link key={r.key} href={`/reports/${r.key}`} className="card flex gap-3 border-sky-100 p-4 transition-all hover:border-sky-300 hover:bg-sky-50/60 hover:shadow-sm">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-100 to-sky-200 text-sky-700"><FileBarChart size={20} /></span>
                <div className="text-sm font-semibold text-sky-900">{t(r.title)}</div>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
