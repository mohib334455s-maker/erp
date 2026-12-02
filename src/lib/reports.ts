import { sql, type SQL } from "drizzle-orm";
import { q } from "./server";
import { balances, partyNets, stockByProduct } from "./queries";
import type { Col } from "@/components/DataTable";

export type Filters = { from?: string; to?: string; product?: string; customer?: string; supplier?: string; shipment?: string; status?: string; account?: string };
export type FilterKey = keyof Filters;
export type Report = { title: string; columns: Col[]; rows: Record<string, any>[]; filters: FilterKey[] };

type T = (k: string) => string;
const where = (c: SQL[]) => (c.length ? sql`where ${sql.join(c, sql` and `)}` : sql``);
const n = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : null);

export const REPORTS: { key: string; title: string; desc: string; group: "trade" | "finance" }[] = [
  { key: "purchases", title: "rep.purchases", desc: "rep.purchasesD", group: "trade" },
  { key: "sales", title: "rep.sales", desc: "rep.salesD", group: "trade" },
  { key: "product_profit", title: "rep.productProfit", desc: "rep.productProfitD", group: "trade" },
  { key: "shipment_profit", title: "rep.shipmentProfit", desc: "rep.shipmentProfitD", group: "trade" },
  { key: "stock", title: "rep.stock", desc: "rep.stockD", group: "trade" },
  { key: "lots", title: "rep.lots", desc: "rep.lotsD", group: "trade" },
  { key: "exports", title: "rep.exports", desc: "rep.exportsD", group: "trade" },
  { key: "expenses", title: "rep.expenses", desc: "rep.expensesD", group: "finance" },
  { key: "exchange", title: "rep.exchange", desc: "rep.exchangeD", group: "finance" },
  { key: "debtors", title: "rep.debtors", desc: "rep.debtorsD", group: "finance" },
  { key: "creditors", title: "rep.creditors", desc: "rep.creditorsD", group: "finance" },
  { key: "capital", title: "rep.capital", desc: "rep.capitalD", group: "finance" },
  { key: "partners", title: "rep.partners", desc: "rep.partnersD", group: "finance" },
  { key: "cashflow", title: "rep.cashflow", desc: "rep.cashflowD", group: "finance" },
  { key: "journal", title: "acct.journal", desc: "rep.journalD", group: "finance" },
  { key: "ledger", title: "acct.ledger", desc: "rep.ledgerD", group: "finance" },
  { key: "trial", title: "acct.trial", desc: "rep.trialD", group: "finance" },
  { key: "income", title: "acct.income", desc: "rep.incomeD", group: "finance" },
  { key: "balance", title: "acct.balance", desc: "rep.balanceD", group: "finance" },
];

export async function buildReport(type: string, f: Filters, t: T, lang: string): Promise<Report | null> {
  const from = f.from || "0001-01-01";
  const to = f.to || "9999-12-31";
  const stat = f.status === "active" || f.status === "cancelled" ? f.status : null;
  const acctName = (r: { name: string; name_en: string }) => (lang === "en" ? r.name_en : r.name);

  switch (type) {
    case "purchases": {
      const c: SQL[] = [sql`p.date >= ${from}`, sql`p.date <= ${to}`];
      if (n(f.product)) c.push(sql`i.product_id = ${n(f.product)}`);
      if (n(f.supplier)) c.push(sql`p.supplier_id = ${n(f.supplier)}`);
      if (n(f.shipment)) c.push(sql`p.shipment_id = ${n(f.shipment)}`);
      if (stat) c.push(sql`p.status = ${stat}`);
      const rows = await q(sql`
        select i.id, p.id pid, p.doc_no, p.date, pa.name supplier, coalesce(sh.country,'—') shipment, pr.name product, i.qty, p.currency, i.unit_price_foreign price, p.rate,
          i.goods_afn goods, i.total_cost total, i.unit_cost unit_cost, p.payment_status, p.status
        from purchase_items i join purchases p on p.id=i.purchase_id join parties pa on pa.id=p.supplier_id
        join shipments sh on sh.id=p.shipment_id join products pr on pr.id=i.product_id ${where(c)} order by p.date, i.id`);
      return {
        title: t("rep.purchases"), filters: ["from", "to", "product", "supplier", "shipment", "status"], rows,
        columns: [
          { key: "doc_no", label: t("col.doc"), type: "link", href: "/purchases/{pid}" }, { key: "date", label: t("col.date"), type: "date" },
          { key: "supplier", label: t("col.supplier") }, { key: "shipment", label: t("col.shipment") }, { key: "product", label: t("col.product") },
          { key: "qty", label: t("col.qty"), type: "qty", sum: true }, { key: "currency", label: t("col.currency") }, { key: "price", label: t("pur.unitPrice"), type: "money" },
          { key: "rate", label: t("pur.rate"), type: "money" }, { key: "goods", label: t("pur.goodsAfn"), type: "money", sum: true },
          { key: "total", label: t("pur.landed"), type: "money", sum: true }, { key: "unit_cost", label: t("prod.landedCost"), type: "money" },
          { key: "payment_status", label: t("pur.payStatus"), type: "badge" }, { key: "status", label: t("col.status"), type: "badge" },
        ],
      };
    }
    case "sales": {
      const c: SQL[] = [sql`s.date >= ${from}`, sql`s.date <= ${to}`];
      if (n(f.customer)) c.push(sql`s.customer_id = ${n(f.customer)}`);
      if (n(f.product)) c.push(sql`exists (select 1 from sale_items x where x.sale_id=s.id and x.product_id=${n(f.product)})`);
      if (stat) c.push(sql`s.status = ${stat}`);
      const rows = await q(sql`
        select s.id, s.doc_no, s.date, coalesce(cu.name,'—') customer, s.total, s.discount, s.returned_total, s.paid,
          (s.total - s.returned_total - s.paid) remaining, s.cogs, s.profit, s.method, s.status
        from sales s left join parties cu on cu.id=s.customer_id ${where(c)} order by s.date, s.id`);
      return {
        title: t("rep.sales"), filters: ["from", "to", "customer", "product", "status"], rows,
        columns: [
          { key: "doc_no", label: t("col.doc"), type: "link", href: "/sales/{id}" }, { key: "date", label: t("col.date"), type: "date" }, { key: "customer", label: t("col.customer") },
          { key: "total", label: t("col.total"), type: "money", sum: true }, { key: "discount", label: t("sale.discount"), type: "money", sum: true },
          { key: "returned_total", label: t("sale.returns"), type: "money", sum: true }, { key: "paid", label: t("col.paid"), type: "money", sum: true },
          { key: "remaining", label: t("col.remaining"), type: "money", sum: true }, { key: "cogs", label: t("col.cogs"), type: "money", sum: true },
          { key: "profit", label: t("col.profit"), type: "money", sum: true }, { key: "status", label: t("col.status"), type: "badge" },
        ],
      };
    }
    case "product_profit": {
      const cs: SQL[] = [sql`s.status='active'`, sql`s.date >= ${from}`, sql`s.date <= ${to}`];
      const ce: SQL[] = [sql`e.status='active'`, sql`e.date >= ${from}`, sql`e.date <= ${to}`];
      if (n(f.customer)) { cs.push(sql`s.customer_id = ${n(f.customer)}`); ce.push(sql`e.buyer_id = ${n(f.customer)}`); }
      const rows = await q(sql`
        select pr.id, pr.name product, sum(z.qty)::float8 qty, sum(z.revenue)::float8 revenue, sum(z.cogs)::float8 cogs, (sum(z.revenue) - sum(z.cogs))::float8 profit,
          case when sum(z.revenue) > 0 then ((sum(z.revenue) - sum(z.cogs)) / sum(z.revenue) * 100)::float8 else 0 end margin
        from (
          select si.product_id, si.qty - si.returned_qty qty,
            (si.qty - si.returned_qty) * si.unit_price * case when s.subtotal>0 then s.total/s.subtotal else 1 end revenue, si.cogs
          from sale_items si join sales s on s.id=si.sale_id ${where(cs)}
          union all
          select x.product_id, x.qty, x.line_foreign * e.rate, x.cogs from export_items x join export_orders e on e.id=x.export_id ${where(ce)}
        ) z join products pr on pr.id=z.product_id ${n(f.product) ? sql`where pr.id=${n(f.product)}` : sql``} group by pr.id order by profit desc`);
      return {
        title: t("rep.productProfit"), filters: ["from", "to", "product", "customer"], rows,
        columns: [
          { key: "product", label: t("col.product"), type: "link", href: "/products/{id}" }, { key: "qty", label: t("col.qty"), type: "qty", sum: true },
          { key: "revenue", label: t("rep.revenue"), type: "money", sum: true }, { key: "cogs", label: t("col.cogs"), type: "money", sum: true },
          { key: "profit", label: t("col.profit"), type: "money", sum: true }, { key: "margin", label: t("rep.margin"), type: "money" },
        ],
      };
    }
    case "shipment_profit": {
      const c: SQL[] = [];
      if (n(f.shipment)) c.push(sql`sh.id = ${n(f.shipment)}`);
      const rows = await q(sql`
        select sh.id, sh.no, sh.status,
          coalesce((select sum(i.total_cost) from purchase_items i join purchases p on p.id=i.purchase_id where p.shipment_id=sh.id and p.status='active'),0)::float8 landed,
          coalesce(sum(z.qty),0)::float8 sold_qty, coalesce(sum(z.revenue),0)::float8 revenue, coalesce(sum(z.cost),0)::float8 cost,
          (coalesce(sum(z.revenue),0) - coalesce(sum(z.cost),0))::float8 profit,
          coalesce((select sum(i.remaining_qty*i.unit_cost) from purchase_items i join purchases p on p.id=i.purchase_id where p.shipment_id=sh.id and p.status='active' and i.received),0)::float8 stock_value
        from shipments sh
        left join (
          select p.shipment_id, (c.qty - c.returned_qty) qty, (c.qty - c.returned_qty) * c.unit_cost cost,
            (c.qty - c.returned_qty) * si.unit_price * case when s.subtotal>0 then s.total/s.subtotal else 1 end revenue, s.date
          from consumptions c join purchase_items i on i.id=c.lot_id join purchases p on p.id=i.purchase_id
          join sale_items si on si.id=c.item_id join sales s on s.id=si.sale_id where c.ref_type='sale' and s.status='active' and s.date >= ${from} and s.date <= ${to}
          union all
          select p.shipment_id, (c.qty - c.returned_qty), (c.qty - c.returned_qty) * c.unit_cost, (c.qty - c.returned_qty) * x.unit_price_foreign * e.rate, e.date
          from consumptions c join purchase_items i on i.id=c.lot_id join purchases p on p.id=i.purchase_id
          join export_items x on x.id=c.item_id join export_orders e on e.id=x.export_id where c.ref_type='export' and e.status='active' and e.date >= ${from} and e.date <= ${to}
        ) z on z.shipment_id = sh.id ${where(c)} group by sh.id order by sh.id desc`);
      return {
        title: t("rep.shipmentProfit"), filters: ["from", "to", "shipment"], rows,
        columns: [
          { key: "no", label: t("ship.no"), type: "link", href: "/shipments/{id}" }, { key: "status", label: t("col.status"), type: "badge" },
          { key: "landed", label: t("ship.totalCost"), type: "money", sum: true }, { key: "sold_qty", label: t("rep.soldQty"), type: "qty", sum: true },
          { key: "revenue", label: t("rep.revenue"), type: "money", sum: true }, { key: "cost", label: t("col.cogs"), type: "money", sum: true },
          { key: "profit", label: t("col.profit"), type: "money", sum: true }, { key: "stock_value", label: t("rep.stockValue"), type: "money", sum: true },
        ],
      };
    }
    case "stock": {
      let rows = (await stockByProduct()).map((p) => ({
        id: p.id, product: p.name, code: p.code, unit: t("unit." + p.unit), qty: p.qty, min: p.min_stock, value: p.value,
        avg: p.qty ? p.value / p.qty : 0, state: p.qty <= 0 ? "out_of_stock" : p.min_stock > 0 && p.qty <= p.min_stock ? "low" : "in_stock",
      }));
      if (n(f.product)) rows = rows.filter((r) => r.id === n(f.product));
      return {
        title: t("rep.stock"), filters: ["product"], rows,
        columns: [
          { key: "product", label: t("col.product"), type: "link", href: "/products/{id}" }, { key: "code", label: t("prod.code") }, { key: "unit", label: t("prod.unit") },
          { key: "qty", label: t("col.stock"), type: "qty", sum: true }, { key: "min", label: t("prod.minStock"), type: "qty" },
          { key: "avg", label: t("prod.avgStockCost"), type: "money" }, { key: "value", label: t("col.value"), type: "money", sum: true }, { key: "state", label: t("col.status"), type: "badge" },
        ],
      };
    }
    case "lots": {
      const c: SQL[] = [sql`pu.status = 'active'`, sql`i.remaining_qty > 0.0001`];
      if (n(f.product)) c.push(sql`i.product_id = ${n(f.product)}`);
      if (n(f.supplier)) c.push(sql`pu.supplier_id = ${n(f.supplier)}`);
      const rows = await q(sql`
        select i.id, pu.id pid, pr.id product_id, pr.name product, pu.date, pa.name supplier, sh.no shipment,
          i.qty, i.remaining_qty rem, i.unit_cost cost, (i.remaining_qty * i.unit_cost)::float8 value
        from purchase_items i join purchases pu on pu.id = i.purchase_id join products pr on pr.id = i.product_id
        join parties pa on pa.id = pu.supplier_id join shipments sh on sh.id = pu.shipment_id ${where(c)} order by pr.name, pu.date, i.id`);
      return {
        title: t("rep.lots"), filters: ["product", "supplier"], rows,
        columns: [
          { key: "product", label: t("col.product"), type: "link", href: "/products/{product_id}" },
          { key: "date", label: t("col.date"), type: "date" },
          { key: "supplier", label: t("col.supplier") },
          { key: "shipment", label: t("col.shipment") },
          { key: "qty", label: t("col.qty"), type: "qty", sum: true },
          { key: "rem", label: t("col.remaining"), type: "qty", sum: true },
          { key: "cost", label: t("prod.landedCost"), type: "money" },
          { key: "value", label: t("col.value"), type: "money", sum: true },
        ],
      };
    }
    case "exports": {
      const c: SQL[] = [sql`e.date >= ${from}`, sql`e.date <= ${to}`];
      if (n(f.customer)) c.push(sql`e.buyer_id = ${n(f.customer)}`);
      if (stat) c.push(sql`e.status = ${stat}`);
      const rows = await q(sql`
        select e.id, e.doc_no, e.date, e.country, b.name buyer, e.currency, e.total_foreign, e.rate, e.total_afn, (e.transport_cost_afn + e.other_cost_afn) costs,
          e.cogs, e.profit, e.shipping_status, e.status
        from export_orders e join parties b on b.id=e.buyer_id ${where(c)} order by e.date, e.id`);
      return {
        title: t("rep.exports"), filters: ["from", "to", "customer", "status"], rows,
        columns: [
          { key: "doc_no", label: t("col.doc"), type: "link", href: "/exports/{id}" }, { key: "date", label: t("col.date"), type: "date" }, { key: "country", label: t("col.country") },
          { key: "buyer", label: t("exp.buyer") }, { key: "currency", label: t("col.currency") }, { key: "total_foreign", label: t("pur.foreignTotal"), type: "money" },
          { key: "total_afn", label: t("col.total"), type: "money", sum: true }, { key: "costs", label: t("exp.costs"), type: "money", sum: true },
          { key: "cogs", label: t("col.cogs"), type: "money", sum: true }, { key: "profit", label: t("col.profit"), type: "money", sum: true },
          { key: "shipping_status", label: t("exp.shipStatus"), type: "badge" }, { key: "status", label: t("col.status"), type: "badge" },
        ],
      };
    }
    case "expenses": {
      const c: SQL[] = [sql`e.date >= ${from}`, sql`e.date <= ${to}`];
      if (n(f.shipment)) c.push(sql`e.shipment_id = ${n(f.shipment)}`);
      if (stat) c.push(sql`e.status = ${stat}`);
      const rows = await q(sql`
        select e.id, e.doc_no, e.date, e.category, e.scope, coalesce(sp.name,'—') shipment, e.amount, e.paid_amount paid, (e.amount - e.paid_amount) remaining, e.status
        from expenses e left join shipments sh on sh.id=e.shipment_id left join parties sp on sp.id=sh.supplier_id ${where(c)} order by e.date, e.id`);
      return {
        title: t("rep.expenses"), filters: ["from", "to", "shipment", "status"],
        rows: rows.map((r) => ({ ...r, category: t("cat." + r.category), scope: t(r.scope === "general" ? "exp.general" : "exp.shipmentScope") })),
        columns: [
          { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "category", label: t("exp.category") },
          { key: "scope", label: t("exp.scope") }, { key: "shipment", label: t("col.shipment") }, { key: "amount", label: t("col.amount"), type: "money", sum: true },
          { key: "paid", label: t("col.paid"), type: "money", sum: true }, { key: "remaining", label: t("col.remaining"), type: "money", sum: true }, { key: "status", label: t("col.status"), type: "badge" },
        ],
      };
    }
    case "exchange": {
      const c: SQL[] = [sql`x.date >= ${from}`, sql`x.date <= ${to}`];
      if (n(f.supplier)) c.push(sql`x.supplier_id = ${n(f.supplier)}`);
      if (stat) c.push(sql`x.status = ${stat}`);
      const rows = await q(sql`
        select x.id, x.doc_no, x.date, ex.name exchanger, coalesce(su.name,'—') supplier, x.to_currency, x.rate, x.paid_afn paid, x.remitted_foreign remitted,
          x.fee_afn fee, x.difference_afn diff, x.receipt_no, x.status
        from exchange_tx x join parties ex on ex.id=x.exchanger_id left join parties su on su.id=x.supplier_id ${where(c)} order by x.date, x.id`);
      return {
        title: t("rep.exchange"), filters: ["from", "to", "supplier", "status"], rows,
        columns: [
          { key: "doc_no", label: t("col.doc") }, { key: "date", label: t("col.date"), type: "date" }, { key: "exchanger", label: t("col.exchanger") },
          { key: "supplier", label: t("col.supplier") }, { key: "to_currency", label: t("col.currency") }, { key: "rate", label: t("pur.rate"), type: "money" },
          { key: "paid", label: t("exch.paidAfn"), type: "money", sum: true }, { key: "remitted", label: t("exch.remitted"), type: "money", sum: true },
          { key: "fee", label: t("pur.fee"), type: "money", sum: true }, { key: "diff", label: t("exch.diff"), type: "money", sum: true },
          { key: "receipt_no", label: t("pur.receiptNo") }, { key: "status", label: t("col.status"), type: "badge" },
        ],
      };
    }
    case "debtors":
    case "creditors": {
      let rows = await partyNets();
      if (n(f.customer)) rows = rows.filter((r) => r.id === n(f.customer));
      if (n(f.supplier)) rows = rows.filter((r) => r.id === n(f.supplier));
      const sel = rows.filter((r) => (type === "debtors" ? r.net > 0.004 : r.net < -0.004));
      return {
        title: t(type === "debtors" ? "rep.debtors" : "rep.creditors"), filters: [type === "debtors" ? "customer" : "supplier"],
        rows: sel.map((r) => ({ id: r.id, name: r.name, type: t("ptype." + r.type), phone: r.phone, amount: Math.abs(r.net) })),
        columns: [
          { key: "name", label: t("col.name"), type: "link", href: "/parties/{id}" }, { key: "type", label: t("party.type") }, { key: "phone", label: t("party.phone") },
          { key: "amount", label: t("col.amount"), type: "money", sum: true },
        ],
      };
    }
    case "capital": {
      const b = await balances(from, to);
      const g = (code: string) => b.find((x) => x.code === code)!;
      const net = -b.filter((x) => x.type === "revenue" || x.type === "expense").reduce((a, x) => a + x.debit - x.credit, 0);
      const rows = [
        { id: 1, item: acctName(g("3010")), amount: g("3010").credit - g("3010").debit },
        { id: 2, item: acctName(g("3020")), amount: g("3020").credit - g("3020").debit },
        { id: 3, item: acctName(g("3025")), amount: g("3025").credit - g("3025").debit },
        { id: 4, item: acctName(g("3030")), amount: -(g("3030").debit - g("3030").credit) },
        { id: 5, item: t("rep.netProfit"), amount: net },
        { id: 6, item: acctName(g("3200")), amount: -(g("3200").debit - g("3200").credit) },
      ];
      rows.push({ id: 7, item: t("dash.capital"), amount: rows.reduce((a, r) => a + r.amount, 0) });
      return { title: t("rep.capital"), filters: ["from", "to"], rows, columns: [{ key: "item", label: t("col.desc") }, { key: "amount", label: t("col.amount"), type: "money" }] };
    }
    case "partners": {
      const rows = await q(sql`
        select p.id, p.name,
          coalesce((select sum(di.amount) from distribution_items di join distributions d on d.id=di.dist_id where di.partner_id=p.id and d.status='final' and d.date >= ${from} and d.date <= ${to}),0) allocated,
          coalesce((select sum(amount) from partner_tx where partner_id=p.id and kind='share_payment' and status='active' and date >= ${from} and date <= ${to}),0) paid,
          coalesce((select sum(amount) from partner_tx where partner_id=p.id and kind='drawing' and status='active' and date >= ${from} and date <= ${to}),0) drawings,
          coalesce((select sum(amount) from partner_tx where partner_id=p.id and kind='capital_in' and status='active' and date >= ${from} and date <= ${to}),0) capital
        from partners p order by p.id`);
      return {
        title: t("rep.partners"), filters: ["from", "to"], rows: rows.map((r) => ({ ...r, payable: r.allocated - r.paid })),
        columns: [
          { key: "name", label: t("partners.partner") }, { key: "allocated", label: t("partners.allocated"), type: "money", sum: true }, { key: "paid", label: t("partners.paid"), type: "money", sum: true },
          { key: "payable", label: t("partners.payable"), type: "money", sum: true }, { key: "drawings", label: t("partners.drawings"), type: "money", sum: true },
          { key: "capital", label: t("partners.contributed"), type: "money", sum: true },
        ],
      };
    }
    case "cashflow": {
      const rows = await q(sql`
        select l.id, e.date, e.doc_no, e.memo, a.code, l.debit, l.credit from journal_lines l
        join journal_entries e on e.id=l.entry_id join accounts a on a.id=l.account_id
        where a.code in ('1010','1020') and e.date >= ${from} and e.date <= ${to} order by e.date, e.id, l.id`);
      return {
        title: t("rep.cashflow"), filters: ["from", "to"], rows: rows.map((r) => ({ ...r, account: t(r.code === "1010" ? "acc.cash" : "acc.bank") })),
        columns: [
          { key: "date", label: t("col.date"), type: "date" }, { key: "doc_no", label: t("col.doc") }, { key: "memo", label: t("col.desc") }, { key: "account", label: t("pay.account") },
          { key: "debit", label: t("rep.in"), type: "money", sum: true }, { key: "credit", label: t("rep.out"), type: "money", sum: true },
        ],
      };
    }
    case "journal": {
      const rows = await q(sql`
        select l.id, e.date, e.doc_no, e.memo, a.code, a.name, a.name_en, l.debit, l.credit, e.ref_type from journal_lines l
        join journal_entries e on e.id=l.entry_id join accounts a on a.id=l.account_id
        where e.date >= ${from} and e.date <= ${to} order by e.date, e.id, l.id`);
      return {
        title: t("acct.journal"), filters: ["from", "to"], rows: rows.map((r) => ({ ...r, account: acctName(r as any), ref_type: t("ref." + r.ref_type) })),
        columns: [
          { key: "date", label: t("col.date"), type: "date" }, { key: "doc_no", label: t("col.doc") }, { key: "memo", label: t("col.desc") }, { key: "ref_type", label: t("acct.source") },
          { key: "account", label: t("acct.account") }, { key: "debit", label: t("col.debit"), type: "money", sum: true }, { key: "credit", label: t("col.credit"), type: "money", sum: true },
        ],
      };
    }
    case "ledger": {
      const code = f.account || "1010";
      const [acc] = await q<{ id: number; name: string; name_en: string; type: string }>(sql`select id, name, name_en, type from accounts where code=${code}`);
      const open = (await q<{ v: number }>(sql`select coalesce(sum(l.debit-l.credit),0)::float8 v from journal_lines l join journal_entries e on e.id=l.entry_id where l.account_id=${acc?.id ?? 0} and e.date < ${from}`))[0]?.v ?? 0;
      const lines = await q(sql`
        select l.id, e.date, e.doc_no, e.memo, l.debit, l.credit, coalesce(p.name,'') party from journal_lines l join journal_entries e on e.id=l.entry_id
        left join parties p on p.id=l.party_id where l.account_id=${acc?.id ?? 0} and e.date >= ${from} and e.date <= ${to} order by e.date, e.id, l.id`);
      let run = open;
      const rows = [{ id: -1, date: "", doc_no: "", memo: t("rep.opening"), debit: 0, credit: 0, party: "", balance: open }, ...lines.map((l) => ({ ...l, balance: (run = Math.round((run + l.debit - l.credit) * 100) / 100) }))];
      return {
        title: `${t("acct.ledger")} — ${code} ${acc ? acctName(acc) : ""}`, filters: ["from", "to", "account"], rows,
        columns: [
          { key: "date", label: t("col.date"), type: "date" }, { key: "doc_no", label: t("col.doc") }, { key: "memo", label: t("col.desc") }, { key: "party", label: t("party.party") },
          { key: "debit", label: t("col.debit"), type: "money", sum: true }, { key: "credit", label: t("col.credit"), type: "money", sum: true }, { key: "balance", label: t("party.balance"), type: "money" },
        ],
      };
    }
    case "trial": {
      const b = await balances(from, to);
      return {
        title: t("acct.trial"), filters: ["from", "to"],
        rows: b.filter((x) => x.debit || x.credit).map((x, i) => ({
          id: i, code: x.code, name: acctName(x), debit: x.debit, credit: x.credit,
          bal_d: Math.max(0, x.debit - x.credit), bal_c: Math.max(0, x.credit - x.debit),
        })),
        columns: [
          { key: "code", label: t("acct.code") }, { key: "name", label: t("acct.account") }, { key: "debit", label: t("col.debit"), type: "money", sum: true, hide: true },
          { key: "credit", label: t("col.credit"), type: "money", sum: true, hide: true }, { key: "bal_d", label: t("acct.balDebit"), type: "money", sum: true }, { key: "bal_c", label: t("acct.balCredit"), type: "money", sum: true },
        ],
      };
    }
    case "income": {
      const b = (await balances(from, to)).filter((x) => x.type === "revenue" || x.type === "expense");
      const rows: Record<string, any>[] = b.filter((x) => x.debit || x.credit).map((x, i) => ({
        id: i, group: t("acct.t." + x.type), code: x.code, name: acctName(x), amount: x.type === "revenue" ? x.credit - x.debit : x.debit - x.credit, sign: x.type === "revenue" ? 1 : -1,
      }));
      const net = rows.reduce((a, r) => a + r.amount * r.sign, 0);
      rows.push({ id: 999, group: "", code: "", name: t("rep.netProfit"), amount: net, sign: 1 });
      return {
        title: t("acct.income"), filters: ["from", "to"], rows,
        columns: [{ key: "group", label: t("acct.group") }, { key: "code", label: t("acct.code") }, { key: "name", label: t("acct.account") }, { key: "amount", label: t("col.amount"), type: "money" }],
      };
    }
    case "balance": {
      const b = await balances("0001-01-01", to);
      const net = -b.filter((x) => x.type === "revenue" || x.type === "expense").reduce((a, x) => a + x.debit - x.credit, 0);
      const rows: Record<string, any>[] = [];
      let id = 0;
      for (const type of ["asset", "liability", "equity"]) {
        const items = b.filter((x) => x.type === type && (x.debit || x.credit));
        for (const x of items) rows.push({ id: id++, group: t("acct.t." + type), name: acctName(x), amount: type === "asset" ? x.debit - x.credit : x.credit - x.debit });
        if (type === "equity") rows.push({ id: id++, group: t("acct.t.equity"), name: t("rep.netProfit"), amount: net });
        const tot = rows.filter((r) => r.group === t("acct.t." + type)).reduce((a, r) => a + r.amount, 0);
        rows.push({ id: id++, group: "", name: `${t("common.total")} — ${t("acct.t." + type)}`, amount: tot });
      }
      return {
        title: t("acct.balance"), filters: ["to"], rows,
        columns: [{ key: "group", label: t("acct.group") }, { key: "name", label: t("acct.account") }, { key: "amount", label: t("col.amount"), type: "money" }],
      };
    }
  }
  return null;
}
