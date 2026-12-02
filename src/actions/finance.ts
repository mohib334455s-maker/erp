"use server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import * as s from "@/db/schema";
import { A, AppError, nextDoc, payCode, post, reverse, type Line } from "@/lib/ledger";
import { guarded, nid, num, required } from "@/lib/server";
import { distributedTotal, netProfit, splitSetFor } from "@/lib/finance";
import { r2, today } from "@/lib/fmt";

type V = Record<string, any>;

export async function savePartner(v: V) {
  return guarded("partners", "partner.save", async () => {
    const name = String(required(v.name)).trim();
    if (nid(v.id)) {
      await db.update(s.partners).set({ name, phone: v.phone || null, active: !(v.active === "false" || v.active === false) }).where(eq(s.partners.id, Number(v.id)));
      return { id: Number(v.id) };
    }
    const [p] = await db.insert(s.partners).values({ name, phone: v.phone || null }).returning();
    return { id: p.id };
  });
}

export async function saveSplit(v: V) {
  return guarded("partners", "split.save", async () =>
    db.transaction(async (t) => {
      const items = ((v.items as V[]) || []).filter((i) => num(i.percent) > 0);
      const sum = items.reduce((a, i) => a + num(i.percent), 0);
      if (Math.abs(sum - 100) > 0.001) throw new AppError("err.splitSum", String(sum));
      const [set] = await t
        .insert(s.splitSets)
        .values({ effectiveFrom: String(required(v.effectiveFrom)), note: v.note || null })
        .returning();
      await t.insert(s.splitItems).values(
        items.map((i) => ({ setId: set.id, kind: String(i.kind), partnerId: nid(i.partnerId), label: String(i.label || i.kind), percent: num(i.percent) })),
      );
      return { id: set.id };
    }),
  );
}

export async function createPartnerTx(v: V) {
  return guarded("partners", "partner.tx", async (u) =>
    db.transaction(async (t) => {
      const idem = String(required(v.idemKey));
      const ex = await t.select().from(s.partnerTx).where(eq(s.partnerTx.idemKey, idem));
      if (ex[0]) return { id: ex[0].id, docNo: ex[0].docNo };
      const kind = String(required(v.kind));
      if (!["capital_in", "drawing", "share_payment", "charity_payment"].includes(kind)) throw new AppError("err.generic");
      const amount = r2(num(v.amount));
      if (amount <= 0) throw new AppError("err.amount");
      const partnerId = nid(v.partnerId);
      if (kind !== "charity_payment" && kind !== "capital_in" && !partnerId) throw new AppError("err.required");
      const date = String(required(v.date));
      const account = v.account === "bank" ? "bank" : "cash";
      const docNo = await nextDoc(t, "PTX", date);
      const [r] = await t.insert(s.partnerTx).values({ docNo, idemKey: idem, date, partnerId, kind, amount, account, note: v.note || null }).returning();
      const cash = payCode(account);
      const L: Line[] =
        kind === "capital_in" ? [{ code: cash, debit: amount }, { code: A.capital, credit: amount, partnerId }]
        : kind === "drawing" ? [{ code: A.drawings, debit: amount, partnerId }, { code: cash, credit: amount }]
        : kind === "share_payment" ? [{ code: A.partnerPay, debit: amount, partnerId }, { code: cash, credit: amount }]
        : [{ code: A.charityPay, debit: amount }, { code: cash, credit: amount }];
      await post(t, { date, memo: `${kind} ${docNo}`, refType: "partner_tx", refId: r.id, by: u.name, lines: L });
      return { id: r.id, docNo };
    }),
  );
}

export async function cancelPartnerTx(id: number) {
  return guarded("partners", "partner.tx.cancel", async (u) =>
    db.transaction(async (t) => {
      const [r] = await t.select().from(s.partnerTx).where(eq(s.partnerTx.id, id)).for("update");
      if (!r || r.status !== "active") throw new AppError("err.notFound");
      await reverse(t, "partner_tx", id, u.name, today());
      await t.update(s.partnerTx).set({ status: "cancelled" }).where(eq(s.partnerTx.id, id));
      return { id };
    }),
  );
}

export async function finalizeDistribution(v: V) {
  return guarded("partners", "distribution.final", async (u) =>
    db.transaction(async (t) => {
      const date = String(required(v.date));
      const from = String(required(v.periodFrom));
      const to = String(required(v.periodTo));
      if (from > to) throw new AppError("err.dates");
      const amount = r2(num(v.amount));
      if (amount <= 0) throw new AppError("err.amount");
      const overlap = await t
        .select({ id: s.distributions.id })
        .from(s.distributions)
        .where(and(eq(s.distributions.status, "final")));
      const ov = (await t.select().from(s.distributions).where(eq(s.distributions.status, "final"))).some((d) => d.periodFrom <= to && d.periodTo >= from);
      void overlap;
      if (ov) throw new AppError("err.overlap");
      const periodProfit = await netProfit(from, to);
      const undistributed = r2((await netProfit("0001-01-01", to)) - (await distributedTotal()));
      if (amount > undistributed + 0.005) throw new AppError("err.exceedsProfit", String(undistributed));
      const set = await splitSetFor(date);
      if (!set) throw new AppError("err.noSplit");
      const docNo = await nextDoc(t, "DST", date);
      const [d] = await t
        .insert(s.distributions)
        .values({ docNo, date, periodFrom: from, periodTo: to, netProfit: periodProfit, amount, setId: set.id, note: v.note || null })
        .returning();
      let left = amount;
      const rows = set.items.map((i, idx) => {
        const share = idx === set.items.length - 1 ? left : r2((amount * i.percent) / 100);
        left = r2(left - share);
        return { ...i, share };
      });
      await t.insert(s.distributionItems).values(
        rows.map((r) => ({ distId: d.id, kind: r.kind, partnerId: r.partner_id, label: r.label, percent: r.percent, amount: r.share })),
      );
      const L: Line[] = [{ code: A.distrib, debit: amount }];
      for (const r of rows)
        L.push({
          code: r.kind === "partner" ? A.partnerPay : r.kind === "capital" ? A.capInc : r.kind === "expense" ? A.expReserve : A.charityPay,
          credit: r.share, partnerId: r.partner_id,
        });
      await post(t, { date, memo: `Profit distribution ${docNo}`, refType: "distribution", refId: d.id, by: u.name, lines: L });
      return { id: d.id, docNo };
    }),
  );
}

export async function cancelDistribution(id: number) {
  return guarded("partners", "distribution.cancel", async (u) =>
    db.transaction(async (t) => {
      const [d] = await t.select().from(s.distributions).where(eq(s.distributions.id, id)).for("update");
      if (!d || d.status !== "final") throw new AppError("err.notFound");
      await reverse(t, "distribution", id, u.name, today());
      await t.update(s.distributions).set({ status: "cancelled" }).where(eq(s.distributions.id, id));
      return { id };
    }),
  );
}

/** Manual balanced journal entry (accountant correction). */
export async function createManualJournal(v: V) {
  return guarded("accounting", "journal.manual", async (u) =>
    db.transaction(async (t) => {
      const date = String(required(v.date));
      const memo = String(required(v.memo)).trim();
      const raw = ((v.lines as V[]) || []).filter((l) => l.code && (num(l.debit) > 0 || num(l.credit) > 0));
      if (raw.length < 2) throw new AppError("err.noItems");
      const lines: Line[] = raw.map((l) => ({
        code: String(l.code),
        debit: num(l.debit),
        credit: num(l.credit),
        partyId: nid(l.partyId),
        partnerId: nid(l.partnerId),
      }));
      const d = r2(lines.reduce((a, l) => a + (l.debit || 0), 0));
      const c = r2(lines.reduce((a, l) => a + (l.credit || 0), 0));
      if (Math.abs(d - c) > 0.011) throw new AppError("err.unbalanced", `${d} / ${c}`);
      const refId = Date.now() % 2_000_000_000;
      await post(t, { date, memo, refType: "manual", refId, by: u.name, lines });
      return { refId };
    }),
  );
}
