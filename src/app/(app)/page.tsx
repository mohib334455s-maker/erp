import Link from "next/link";
import { sql } from "drizzle-orm";
import { Truck } from "lucide-react";
import { guard, getT, q, requireUser } from "@/lib/server";
import { bal, balances, partyNets, stockByProduct } from "@/lib/queries";
import { Card, DashStat, Badge, PageHeader } from "@/components/ui";
import { TrendPanel } from "@/components/TrendPanel";
import DataTable from "@/components/DataTable";
import { fmt, monthStart, today } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const user = await requireUser();
  await guard("dashboard");
  const { t } = await getT();
  const b = await balances();
  const stock = await stockByProduct();
  const nets = await partyNets();
  const [pur] = await q<{ v: number }>(sql`select coalesce(sum(goods_afn),0)::float8 v from purchases where status='active'`);
  const [expRow] = await q<{ v: number }>(sql`select coalesce(sum(amount),0)::float8 v from expenses where status='active' and date >= ${monthStart()}`);
  const expV = expRow?.v ?? 0;
  const revenue = -(bal(b, "4000") + bal(b, "4100") + bal(b, "4200"));
  const net = -b.filter((x) => x.type === "revenue" || x.type === "expense").reduce((a, x) => a + (x.debit - x.credit), 0);
  const assets = b.filter((x) => x.type === "asset").reduce((a, x) => a + (x.debit - x.credit), 0);
  const liabilities = -b.filter((x) => x.type === "liability").reduce((a, x) => a + (x.debit - x.credit), 0);
  const debtors = nets.filter((n) => n.net > 0).reduce((a, n) => a + n.net, 0);
  const creditors = Math.max(nets.filter((n) => n.net < 0).reduce((a, n) => a - n.net, 0), -(bal(b, "2010") + bal(b, "2030")));
  const invValue = stock.reduce((a, x) => a + x.value, 0);
  const invQty = stock.reduce((a, x) => a + x.qty, 0);
  const lowStock = stock.filter((x) => x.min_stock > 0 && x.qty <= x.min_stock);
  const partnerShare = -bal(b, "2100");
  const cash = bal(b, "1010") + bal(b, "1020");

  const d = new Date();
  const keys = Array.from({ length: 6 }, (_, i) => {
    const x = new Date(d.getFullYear(), d.getMonth() - (5 - i), 15);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
  });
  const mp = await q<{ m: string; v: number }>(sql`select to_char(date,'YYYY-MM') m, sum(goods_afn)::float8 v from purchases where status='active' group by 1`);
  const ms = await q<{ m: string; v: number }>(sql`
    select m, sum(v)::float8 v from (
      select to_char(date,'YYYY-MM') m, total - returned_total v from sales where status='active'
      union all select to_char(date,'YYYY-MM'), total_afn from export_orders where status='active') z group by m`);
  const mf = await q<{ m: string; v: number }>(sql`
    select to_char(e.date,'YYYY-MM') m, sum(l.credit - l.debit)::float8 v from journal_lines l
    join accounts a on a.id=l.account_id join journal_entries e on e.id=l.entry_id
    where a.type in ('revenue','expense') group by 1`);
  const pick = (rows: { m: string; v: number }[]) => keys.map((k) => rows.find((r) => r.m === k)?.v ?? 0);

  const lastPur = await q(sql`select p.id, p.doc_no, p.date, pa.name supplier, p.total_afn from purchases p join parties pa on pa.id=p.supplier_id where p.status='active' order by p.id desc limit 5`);
  const lastSal = await q(sql`select s.id, s.doc_no, s.date, coalesce(c.name,'—') customer, s.total from sales s left join parties c on c.id=s.customer_id where s.status='active' order by s.id desc limit 5`);
  const transit = await q(sql`
    select sh.id, sh.no, sh.status, sh.country, coalesce(sum(i.total_cost),0)::float8 value
    from shipments sh left join purchases p on p.shipment_id=sh.id and p.status='active'
    left join purchase_items i on i.purchase_id=p.id
    where sh.status not in ('delivered','completed') group by sh.id order by sh.id desc limit 6`);

  const welcome = t("dash.welcome").replace("{name}", user.name);

  return (
    <div>
      <PageHeader title={t("nav.dashboard")} sub={today()} />

      <div className="dash-welcome">
        <p className="text-base font-semibold text-[var(--app-ink)]">{welcome}</p>
        <p className="mt-1 text-sm text-[var(--app-mute)]">{t("dash.tagline")}</p>
      </div>

      <section className="dash-section !mt-0">
        <p className="dash-section-title">{t("dash.sectionFinance")}</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <DashStat icon="sales" tone="teal" label={t("dash.sales")} value={revenue} />
          <DashStat icon="purchases" tone="navy" label={t("dash.purchases")} value={pur?.v ?? 0} />
          <DashStat icon="profit" tone={net >= 0 ? "green" : "red"} label={t("dash.netProfit")} value={net} />
          <DashStat icon="expenses" tone="red" label={t("dash.monthExpenses")} value={expV} />
          <DashStat icon="cash" tone="green" label={t("dash.cash")} value={cash} />
          <DashStat icon="capital" tone="navy" label={t("dash.capital")} value={assets - liabilities} />
          <DashStat icon="creditors" tone="red" label={t("dash.creditors")} value={creditors} />
          <DashStat icon="debtors" tone="gold" label={t("dash.debtors")} value={debtors} />
        </div>
      </section>

      <section className="dash-section">
        <p className="dash-section-title">{t("dash.sectionOperations")}</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <DashStat icon="items" tone="sand" label={t("dash.itemsCount")} value={fmt(invQty, 3)} money={false} sub={`${stock.length} ${t("dash.products")}`} />
          <DashStat icon="inventory" tone="gold" label={t("dash.inventoryValue")} value={invValue} />
          <DashStat icon="exchangers" tone="teal" label={t("dash.exchangers")} value={bal(b, "1030")} />
          <DashStat icon="partners" tone="sand" label={t("dash.partnerShare")} value={partnerShare} />
        </div>
      </section>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <Card glass title={t("dash.trend")} className="lg:col-span-2">
          <TrendPanel
            labels={keys.map((k) => k.slice(5))}
            purchases={pick(mp)}
            sales={pick(ms)}
            profit={pick(mf)}
            legend={{ p: t("dash.purchases"), s: t("dash.sales"), f: t("dash.netProfit") }}
          />
        </Card>
        <Card glass title={t("dash.inTransit")}>
          <div className="mb-3 flex justify-center">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-teal-soft text-teal">
              <Truck size={32} strokeWidth={1.5} />
            </div>
          </div>
          <div className="space-y-2.5">
            {transit.map((r) => (
              <Link key={r.id} href={`/shipments/${r.id}`} className="flex items-center justify-between rounded-xl border border-[var(--app-line)] bg-[var(--app-surface-2)] p-3 transition-colors hover:bg-[var(--app-soft)]">
                <div>
                  <div className="text-sm font-semibold text-[var(--app-ink)]">{r.country || "—"}</div>
                  <div className="text-xs text-mute">
                    <span className="num">{fmt(r.value)}</span> AFN
                  </div>
                </div>
                <Badge value={r.status} />
              </Link>
            ))}
            {!transit.length && <div className="py-8 text-center text-sm text-mute">{t("common.empty")}</div>}
          </div>
        </Card>
      </div>

      {lowStock.length > 0 && (
        <Card glass title={t("dash.lowStock")} className="mt-4 low-stock-alert">
          <div className="flex flex-wrap gap-2">
            {lowStock.map((p) => (
              <Link key={p.id} href={`/products/${p.id}`} className="badge bg-amber-100 text-amber-800">
                {p.name}: <span className="num ms-1">{fmt(p.qty, 3)}</span>
              </Link>
            ))}
          </div>
        </Card>
      )}

      <section className="dash-section">
        <p className="dash-section-title">{t("dash.sectionRecent")}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card glass title={t("dash.lastPurchases")}>
          <DataTable
            bare
            pageSize={5}
            columns={[
              { key: "doc_no", label: t("col.doc"), type: "link", href: "/purchases/{id}" },
              { key: "date", label: t("col.date"), type: "date" },
              { key: "supplier", label: t("col.supplier") },
              { key: "total_afn", label: t("col.amount"), type: "money" },
            ]}
            rows={lastPur}
          />
        </Card>
        <Card glass title={t("dash.lastSales")}>
          <DataTable
            bare
            pageSize={5}
            columns={[
              { key: "doc_no", label: t("col.doc"), type: "link", href: "/sales/{id}" },
              { key: "date", label: t("col.date"), type: "date" },
              { key: "customer", label: t("col.customer") },
              { key: "total", label: t("col.amount"), type: "money" },
            ]}
            rows={lastSal}
          />
        </Card>
      </div>
      </section>
    </div>
  );
}