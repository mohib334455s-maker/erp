"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookPlus } from "lucide-react";
import { useT } from "./Lang";
import { Modal } from "./Forms";
import { errText } from "./ui";
import { createManualJournal } from "@/actions/finance";
import { today } from "@/lib/fmt";

type Acc = { code: string; name: string };

export default function ManualJournalForm({ accounts }: { accounts: Acc[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today());
  const [memo, setMemo] = useState("");
  const [lines, setLines] = useState([{ code: accounts[0]?.code || "", debit: "", credit: "" }, { code: accounts[1]?.code || accounts[0]?.code || "", debit: "", credit: "" }]);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  const setLine = (i: number, k: string, v: string) => setLines((rows) => rows.map((r, n) => (n === i ? { ...r, [k]: v } : r)));

  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}><BookPlus size={16} /> {t("acct.manual")}</button>
      {open && (
        <Modal title={t("acct.manual")} onClose={() => setOpen(false)} wide>
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault(); setErr("");
            start(async () => {
              const r = await createManualJournal({ date, memo, lines });
              if (!r.ok) return setErr(errText(t, r));
              setOpen(false); setMemo(""); router.refresh();
            });
          }}>
            <div className="grid gap-3 md:grid-cols-2">
              <div><label className="label">{t("col.date")}</label><input type="date" className="input" required value={date} onChange={(e) => setDate(e.target.value)} /></div>
              <div><label className="label">{t("col.desc")}</label><input className="input" required value={memo} onChange={(e) => setMemo(e.target.value)} /></div>
            </div>
            <div className="space-y-2">
              {lines.map((l, i) => (
                <div key={i} className="grid grid-cols-3 gap-2">
                  <select className="input" value={l.code} onChange={(e) => setLine(i, "code", e.target.value)}>
                    {accounts.map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}
                  </select>
                  <input className="input" type="number" step="any" placeholder={t("col.debit")} value={l.debit} onChange={(e) => setLine(i, "debit", e.target.value)} />
                  <input className="input" type="number" step="any" placeholder={t("col.credit")} value={l.credit} onChange={(e) => setLine(i, "credit", e.target.value)} />
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-sm" onClick={() => setLines([...lines, { code: accounts[0]?.code || "", debit: "", credit: "" }])}>{t("common.addLine")}</button>
            {err && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">{err}</div>}
            <button className="btn btn-primary" disabled={pending}>{t("common.save")}</button>
          </form>
        </Modal>
      )}
    </>
  );
}
