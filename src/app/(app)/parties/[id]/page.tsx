import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { getSettings, getT, guard, q } from "@/lib/server";
import { Badge, Card, KV, PageHeader, PrintButton, Stat, ActionButton } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal } from "@/components/Forms";
import { saveParty } from "@/actions/catalog";
import { cancelPayment, createPayment } from "@/actions/trading";
import { partyFields } from "../page";
import { fmt } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export default async function PartyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { write } = await guard("parties");
  const { t } = await getT();
  const st = await getSettings();
  const id = Number((await params).id);
  const [p] = await q(sql`select * from parties where id=${id}`);
  if (!p) notFound();
  const lines = await q(sql`
    select l.id, e.date, e.doc_no, e.memo, a.code, l.debit, l.credit
    from journal_lines l join journal_entries e on e.id=l.entry_id join accounts a on a.id=l.account_id
    where l.party_id=${id} and a.code in ('1100','2010','1030','2030') order by e.date, e.id, l.id`);
  let run = 0;
  const stmt = lines.map((l) => {
    run = Math.round((run + l.debit - l.credit) * 100) / 100;
    return { ...l, balance: run };
  });
  const isCust = p.type === "customer" || p.type === "foreign_buyer";
  const sales = isCust
    ? await q(sql`select id, doc_no, date, total, paid, (total - returned_total - paid)::float8 remaining, status from sales where customer_id=${id} order by date desc, id desc`)
    : [];
  const pays = await q(sql`select id, doc_no, date, kind, amount, account, note, status from payments where party_id=${id} order by date desc, id desc`);
  const totalSales = sales.filter((s) => s.status === "active").reduce((a, s) => a + s.total, 0);
  const totalPaid = pays.filter((x) => x.status === "active" && x.kind === "receipt").reduce((a, x) => a + x.amount, 0);
  const openSales = sales.filter((s) => s.status === "active" && s.remaining > 0.004).map((s) => ({ value: s.id, label: `${String(s.date).slice(0, 10)} — ${fmt(s.remaining)}` }));

  return (
    <div>
      <PageHeader title={p.name} sub={t("ptype." + p.type)}>
        <PrintButton label={t("party.printStatement")} />
        {write && (
          <>
            <FormModal variant="teal" label={t("party.payment")} fields={[
              { name: "kind", label: t("col.type"), type: "select", options: [{ value: "receipt", label: t("pay.receipt") }, { value: "payment", label: t("pay.payment") }] },
              { name: "amount", label: t("col.amount"), type: "number", required: true },
              { name: "account", label: t("pay.account"), type: "select", options: [{ value: "cash", label: t("acc.cash") }, { value: "bank", label: t("acc.bank") }] },
              { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
              ...(openSales.length ? [{ name: "saleId", label: t("pay.forSale"), type: "select" as const, blank: true, options: openSales }] : []),
              { name: "note", label: t("col.notes") },
            ]} action={createPayment} extra={{ partyId: id }} />
            <FormModal variant="plain" label={t("common.edit")} fields={partyFields(t).map((f) => ({
              ...f,
              def: f.name === "creditLimit" ? (p.credit_limit ?? 0) : (p[f.name] ?? ""),
            }))} action={saveParty} extra={{ id, active: p.active }} resetOnSuccess={false} />
          </>
        )}
      </PageHeader>

      <div className="print-only mb-3 text-center">
        <div className="text-lg font-bold">{st.bizName}</div>
        <div className="text-sm">{t("party.statement")}: {p.name} — {new Date().toISOString().slice(0, 10)}</div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={run > 0 ? t("st.debtor") : run < 0 ? t("st.creditor") : t("party.balance")} value={Math.abs(run)} tone={run > 0 ? "amber" : run < 0 ? "red" : "navy"} />
        {isCust && <Stat label={t("party.totalSales")} value={totalSales} />}
        {isCust && <Stat label={t("party.totalPaid")} value={totalPaid} tone="green" />}
      </div>
      <section className="card mt-4 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-center">
          {p.image
            ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />
            : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-navy text-xl font-medium text-white">{String(p.name).slice(0, 1)}</span>}
          <div className="min-w-0 flex-1 pb-1">
            <div className="text-lg font-bold text-navy">{p.name}</div>
            <div className="text-sm text-mute">{t("ptype." + p.type)}</div>
            <div className="mt-3">
              <KV items={[{ k: t("party.phone"), v: p.phone }, { k: t("col.country"), v: p.country }, { k: t("party.address"), v: p.address }, { k: t("col.notes"), v: p.notes }]} />
            </div>
          </div>
        </div>
      </section>

      <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("party.statement")}</h2>
      <DataTable exportName={`statement-${p.name}`} title={`${t("party.statement")} — ${p.name}`} pageSize={15} columns={[
        { key: "date", label: t("col.date"), type: "date" }, { key: "doc_no", label: t("col.doc") }, { key: "memo", label: t("col.desc") },
        { key: "debit", label: t("col.debit"), type: "money", sum: true }, { key: "credit", label: t("col.credit"), type: "money", sum: true },
        { key: "balance", label: t("party.balance"), type: "money" },
      ]} rows={stmt} />

      {sales.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 text-base font-bold text-navy">{t("nav.sales")}</h2>
          <DataTable exportName="party-sales" pageSize={8} columns={[
            { key: "doc_no", label: t("col.doc"), type: "link", href: "/sales/{id}" }, { key: "date", label: t("col.date"), type: "date" },
            { key: "total", label: t("col.total"), type: "money" }, { key: "paid", label: t("col.paid"), type: "money" },
            { key: "remaining", label: t("col.remaining"), type: "money" }, { key: "status", label: t("col.status"), type: "badge" },
          ]} rows={sales} />
        </>
      )}

      <h2 className="no-print mb-2 mt-6 text-base font-bold text-navy">{t("party.payments")}</h2>
      <div className="no-print space-y-2">
        {pays.map((x, i) => (
          <div key={x.id} className="card flex flex-wrap items-center justify-between gap-2 p-3">
            <div>
              <div className="text-sm font-semibold text-navy"><span className="num">{i + 1}</span> · <span className="text-mute">{t("pay." + x.kind)}</span></div>
              <div className="text-xs text-mute"><span className="num">{x.date}</span> · {t("acc." + x.account)} {x.note ? `· ${x.note}` : ""}</div>
            </div>
            <div className="flex items-center gap-3">
              <span className="num font-bold text-navy">{fmt(x.amount)}</span>
              <Badge value={x.status} />
              {write && x.status === "active" && <ActionButton action={cancelPayment} arg={x.id} label={t("common.cancelDoc")} danger confirm={t("common.confirmCancel")} />}
            </div>
          </div>
        ))}
        {!pays.length && <div className="py-6 text-center text-sm text-mute">{t("common.empty")}</div>}
      </div>
    </div>
  );
}
