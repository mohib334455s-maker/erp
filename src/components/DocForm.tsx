"use client";
import { useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { useT } from "./Lang";
import { errText } from "./ui";
import { uid, type Opt } from "./Forms";
import { fmt, r2, today } from "@/lib/fmt";
import type { Res } from "@/lib/server";

export type ProductInfo = {
  id: number; name: string; unit: string; stock: number; lastPrice: number;
  freight?: { rate: number; unit: string; weightKg: number; other: number };
};
type Props = {
  mode: "purchase" | "sale" | "export";
  action: (v: any) => Promise<Res<any>>;
  products: ProductInfo[];
  parties: Opt[];
  exchangers?: Opt[];
  shipments?: Opt[];
  currencies?: { code: string; label: string; rate: number }[];
  customerPrices?: Record<string, number>;
  redirectBase: string;
};

export default function DocForm({ mode, action, products, parties, exchangers = [], shipments = [], currencies = [], customerPrices = {}, redirectBase }: Props) {
  const t = useT();
  const router = useRouter();
  const key = useRef(uid());
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const isP = mode === "purchase", isS = mode === "sale", isE = mode === "export";
  const importCur = currencies.find((c) => c.code === "IRT") ?? currencies.find((c) => c.code !== "AFN");
  const [showExchange, setShowExchange] = useState(false);
  const [h, setH] = useState<Record<string, any>>({
    date: today(), partyId: "", country: isP ? "ایران" : "", currency: isS ? "AFN" : importCur?.code ?? "AFN", rate: importCur?.rate || "",
    shipmentId: "", shippingStatus: isP ? "not_shipped" : "preparing", method: "cash", payAccount: "cash", discount: "", paid: "",
    exchangerId: "", paidToExchangerAfn: "", remittedForeign: "", feeAfn: "", remitDate: "", remitReceiptNo: "",
    transportCostAfn: "", otherCostAfn: "", receivedAfn: "", docsNote: "", notes: "",
  });
  const [items, setItems] = useState([{ productId: "", qty: "", unitPrice: "" }]);
  const set = (k: string, v: any) => setH((p) => ({ ...p, [k]: v }));
  const upd = (i: number, k: string, v: string) => setItems((p) => p.map((x, n) => (n === i ? { ...x, [k]: v } : x)));
  const prod = (id: string) => products.find((p) => String(p.id) === String(id));
  const rate = h.currency === "AFN" ? 1 : Number(h.rate) || 0;

  const calc = useMemo(() => {
    let foreign = 0, freight = 0, other = 0, stockErr = "";
    const need: Record<string, number> = {};
    for (const it of items) {
      const q = Number(it.qty) || 0, pr = Number(it.unitPrice) || 0;
      foreign += q * pr;
      const p = prod(it.productId);
      if (p?.freight) {
        freight += p.freight.rate * q * (p.freight.unit === "per_kg" ? p.freight.weightKg : 1);
        other += p.freight.other * q;
      }
      if (p) need[p.id] = (need[p.id] || 0) + q;
    }
    if (!isP) for (const [id, q] of Object.entries(need)) { const p = prod(id)!; if (q > p.stock) stockErr = `${p.name}: ${fmt(p.stock, 3)}`; }
    const goods = isS ? foreign : r2(foreign * rate);
    return { foreign: r2(foreign), goods, freight: r2(freight), other: r2(other), stockErr };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, rate, products]);

  const discount = Number(h.discount) || 0;
  const total = isS ? r2(calc.goods - discount) : calc.goods;
  const fee = Number(h.feeAfn) || 0;

  function priceFor(productId: string, partyId: string) {
    const p = prod(productId);
    return customerPrices[`${partyId}:${productId}`] ?? p?.lastPrice ?? "";
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    start(async () => {
      const payload = { ...h, idemKey: key.current, items, ...(isP ? { supplierId: h.partyId } : isS ? { customerId: h.partyId } : { buyerId: h.partyId }) };
      const r = await action(payload);
      if (!r.ok) return setErr(errText(t, r));
      router.push(`${redirectBase}/${(r.data as any).id}`);
      router.refresh();
    });
  }

  const partyLabel = isP ? t("col.supplier") : isS ? t("col.customer") : t("exp.buyer");

  return (
    <form onSubmit={submit} className="space-y-5">
      <section className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t("col.date")}>
            <input type="date" required className="input" value={h.date} onChange={(e) => set("date", e.target.value)} />
          </Field>
          <Field label={partyLabel}>
            <select className="input" required={!isS} value={h.partyId} onChange={(e) => {
              set("partyId", e.target.value);
              if (isS) setItems((p) => p.map((x) => (x.productId ? { ...x, unitPrice: String(priceFor(x.productId, e.target.value)) } : x)));
            }}>
              <option value="">{isS ? t("sale.walkIn") : t("common.select")}</option>
              {parties.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          {isS ? (
            <>
              <Field label={t("sale.method")}>
                <select className="input" value={h.method} onChange={(e) => set("method", e.target.value)}>
                  <option value="cash">{t("sale.cash")}</option>
                  <option value="credit">{t("sale.credit")}</option>
                </select>
              </Field>
              <Field label={t("pay.account")}>
                <select className="input" value={h.payAccount} onChange={(e) => set("payAccount", e.target.value)}>
                  <option value="cash">{t("acc.cash")}</option>
                  <option value="bank">{t("acc.bank")}</option>
                </select>
              </Field>
            </>
          ) : (
            <>
              <Field label={t("col.country")}>
                <input className="input" value={h.country} onChange={(e) => set("country", e.target.value)} />
              </Field>
              {!isE && (
                <Field label={t("col.shipment")}>
                  <select className="input" value={h.shipmentId} onChange={(e) => set("shipmentId", e.target.value)}>
                    <option value="">{t("pur.newShipment")}</option>
                    {shipments.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </Field>
              )}
            </>
          )}
        </div>

        {!isS && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label={t("col.currency")}>
              <select className="input" value={h.currency} onChange={(e) => { const c = currencies.find((x) => x.code === e.target.value); set("currency", e.target.value); set("rate", c?.rate || ""); }}>
                {currencies.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </Field>
            <Field label={t("pur.rate")}>
              <input type="number" step="any" className="input" disabled={h.currency === "AFN"} required={h.currency !== "AFN"} value={h.currency === "AFN" ? 1 : h.rate} onChange={(e) => set("rate", e.target.value)} />
            </Field>
            {isP ? (
              <Field label={t("pur.shipStatus")}>
                <select className="input" value={h.shippingStatus} onChange={(e) => set("shippingStatus", e.target.value)}>
                  {["not_shipped", "shipped", "arrived"].map((s) => <option key={s} value={s}>{t("st." + s)}</option>)}
                </select>
              </Field>
            ) : (
              <Field label={t("exp.shipStatus")}>
                <select className="input" value={h.shippingStatus} onChange={(e) => set("shippingStatus", e.target.value)}>
                  {["preparing", "shipped", "arrived"].map((s) => <option key={s} value={s}>{t("st." + s)}</option>)}
                </select>
              </Field>
            )}
          </div>
        )}

        {isS && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label={t("sale.discount")}>
              <input type="number" step="any" className="input" value={h.discount} onChange={(e) => set("discount", e.target.value)} />
            </Field>
            {h.method === "credit" && (
              <Field label={t("col.paid")}>
                <input type="number" step="any" className="input" value={h.paid} onChange={(e) => set("paid", e.target.value)} />
              </Field>
            )}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-line">
        <div className="hidden bg-navy-soft/40 text-xs font-medium text-mute md:grid md:grid-cols-12 md:gap-2 md:px-3 md:py-2">
          <div className="md:col-span-5">{t("col.product")}</div>
          <div className="md:col-span-2">{t("col.qty")}</div>
          <div className="md:col-span-3">{isP ? t("pur.unitPrice") : t("sale.unitPrice")}</div>
          <div className="md:col-span-2">{t("col.total")}</div>
        </div>
        <div className="divide-y divide-line">
          {items.map((it, i) => {
            const line = (Number(it.qty) || 0) * (Number(it.unitPrice) || 0);
            return (
              <div key={i} className="grid grid-cols-1 gap-2 p-3 md:grid-cols-12 md:items-end md:gap-2 md:py-2.5">
                <div className="md:col-span-5">
                  <label className="label md:sr-only">{t("col.product")}</label>
                  <select className="input" required value={it.productId} onChange={(e) => {
                    upd(i, "productId", e.target.value);
                    if (!isP) upd(i, "unitPrice", String(priceFor(e.target.value, h.partyId)));
                  }}>
                    <option value="">{t("common.select")}</option>
                    {products.map((x) => <option key={x.id} value={x.id}>{x.name}{!isP ? ` (${fmt(x.stock, 3)})` : ""}</option>)}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="label md:sr-only">{t("col.qty")}</label>
                  <input type="number" step="any" inputMode="decimal" required className="input" value={it.qty} onChange={(e) => upd(i, "qty", e.target.value)} />
                </div>
                <div className="md:col-span-3">
                  <label className="label md:sr-only">{t("sale.unitPrice")}</label>
                  <input type="number" step="any" inputMode="decimal" required className="input" value={it.unitPrice} onChange={(e) => upd(i, "unitPrice", e.target.value)} />
                </div>
                <div className="flex items-center justify-between gap-2 md:col-span-2">
                  <span className="num text-sm font-semibold">{fmt(line)}</span>
                  {items.length > 1 && (
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => setItems((x) => x.filter((_, n) => n !== i))} aria-label="remove">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="border-t border-line px-3 py-2">
          <button type="button" className="btn btn-sm" onClick={() => setItems((x) => [...x, { productId: "", qty: "", unitPrice: "" }])}>
            <Plus size={14} /> {t("doc.addLine")}
          </button>
        </div>
      </section>

      {isP && (
        <>
          <button type="button" className="btn btn-sm" onClick={() => setShowExchange((x) => !x)}>{t("nav.exchange")}{showExchange ? " −" : " +"}</button>
          {showExchange && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-line p-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label={t("col.exchanger")}>
                <select className="input" value={h.exchangerId} onChange={(e) => set("exchangerId", e.target.value)}>
                  <option value="">{t("common.select")}</option>
                  {exchangers.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
              <Field label={t("pur.paidExchanger")}><input type="number" step="any" className="input" value={h.paidToExchangerAfn} onChange={(e) => set("paidToExchangerAfn", e.target.value)} /></Field>
              <Field label={`${t("pur.remitted")} (${h.currency})`}><input type="number" step="any" className="input" value={h.remittedForeign} onChange={(e) => set("remittedForeign", e.target.value)} /></Field>
              <Field label={t("pur.fee")}><input type="number" step="any" className="input" value={h.feeAfn} onChange={(e) => set("feeAfn", e.target.value)} /></Field>
              <Field label={t("pay.account")}>
                <select className="input" value={h.payAccount} onChange={(e) => set("payAccount", e.target.value)}>
                  <option value="cash">{t("acc.cash")}</option><option value="bank">{t("acc.bank")}</option>
                </select>
              </Field>
            </div>
          )}
        </>
      )}

      {isE && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label={t("exp.transport")}><input type="number" step="any" className="input" value={h.transportCostAfn} onChange={(e) => set("transportCostAfn", e.target.value)} /></Field>
          <Field label={t("exp.otherCost")}><input type="number" step="any" className="input" value={h.otherCostAfn} onChange={(e) => set("otherCostAfn", e.target.value)} /></Field>
          <Field label={t("exp.received")}><input type="number" step="any" className="input" value={h.receivedAfn} onChange={(e) => set("receivedAfn", e.target.value)} /></Field>
        </div>
      )}

      <div>
        <label className="label">{t("col.notes")}</label>
        <textarea className="input" rows={2} value={h.notes} onChange={(e) => set("notes", e.target.value)} />
      </div>

      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {isP ? (
            <>
              <Sum k={t("pur.goodsAfn")} v={calc.goods} />
              <Sum k={t("col.total")} v={r2(calc.goods + calc.freight + calc.other + fee)} bold />
            </>
          ) : (
            <Sum k={t("col.total")} v={isE ? calc.goods : total} bold />
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {calc.stockErr && <p className="text-sm text-red-600">{t("err.stock")}: {calc.stockErr}</p>}
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button className="btn btn-primary w-full sm:w-auto" disabled={pending || !!calc.stockErr}>{pending ? "…" : t("common.save")}</button>
        </div>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div><label className="label">{label}</label>{children}</div>;
}
function Sum({ k, v, bold }: { k: string; v: number; bold?: boolean }) {
  return (
    <div>
      <span className="text-mute">{k}: </span>
      <span className={`num ${bold ? "font-bold text-navy" : "font-semibold"}`}>{fmt(v)}</span>
    </div>
  );
}