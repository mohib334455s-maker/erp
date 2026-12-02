"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Undo2 } from "lucide-react";
import { useT } from "./Lang";
import { Modal, uid } from "./Forms";
import { errText } from "./ui";
import { createExportReturn, createSaleReturn } from "@/actions/trading";
import { fmt, today } from "@/lib/fmt";

type Item = { id: number; name: string; max: number; price: number };

export default function ReturnForm({
  saleId, exportId, items, hasCustomer = true,
}: { saleId?: number; exportId?: number; items: Item[]; hasCustomer?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState<Record<number, string>>({});
  const [v, setV] = useState({ date: today(), refund: "", account: "cash", reason: "" });
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const key = useRef(uid());
  const isExport = !!exportId;
  return (
    <>
      <button className="btn no-print" onClick={() => setOpen(true)}><Undo2 size={16} /> {isExport ? t("exp.return") : t("sale.return")}</button>
      {open && (
        <Modal title={isExport ? t("exp.return") : t("sale.return")} onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault(); setErr("");
            start(async () => {
              const r = isExport
                ? await createExportReturn({
                    exportId, ...v, idemKey: key.current,
                    items: items.map((i) => ({ exportItemId: i.id, qty: qty[i.id] || 0 })),
                  })
                : await createSaleReturn({
                    saleId, ...v, idemKey: key.current,
                    items: items.map((i) => ({ saleItemId: i.id, qty: qty[i.id] || 0 })),
                  });
              if (!r.ok) return setErr(errText(t, r));
              setOpen(false); router.refresh();
            });
          }}>
            {items.map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
                <div><div className="text-sm font-medium">{i.name}</div><div className="text-xs text-mute">{t("sale.returnable")}: <span className="num">{fmt(i.max, 3)}</span> × <span className="num">{fmt(i.price)}</span></div></div>
                <input type="number" step="any" min={0} max={i.max} disabled={i.max <= 0} className="input w-28" placeholder="0" value={qty[i.id] ?? ""} onChange={(e) => setQty({ ...qty, [i.id]: e.target.value })} />
              </div>
            ))}
            <div className="grid gap-3 md:grid-cols-2">
              <div><label className="label">{t("col.date")}</label><input type="date" className="input" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></div>
              <div><label className="label">{t("sale.refund")}</label><input type="number" step="any" className="input" disabled={!hasCustomer} value={v.refund} onChange={(e) => setV({ ...v, refund: e.target.value })} /></div>
              <div><label className="label">{t("pay.account")}</label>
                <select className="input" value={v.account} onChange={(e) => setV({ ...v, account: e.target.value })}><option value="cash">{t("acc.cash")}</option><option value="bank">{t("acc.bank")}</option></select></div>
              <div><label className="label">{t("sale.reason")}</label><input className="input" value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} /></div>
            </div>
            {err && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{err}</div>}
            <button className="btn btn-primary" disabled={pending}>{t("common.save")}</button>
          </form>
        </Modal>
      )}
    </>
  );
}
