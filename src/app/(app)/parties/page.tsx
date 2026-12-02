import { getT, guard } from "@/lib/server";
import { options, partyNets } from "@/lib/queries";
import { PageHeader, Tabs } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal, type Field } from "@/components/Forms";
import { deactivateParty, saveParty } from "@/actions/catalog";
import { crudCols } from "@/lib/crud-cols";
import { createPayment } from "@/actions/trading";
import { PARTY_TYPES } from "@/lib/fmt";

export const dynamic = "force-dynamic";

export function partyFields(t: (k: string) => string, type?: string): Field[] {
  return [
    { name: "name", label: t("col.name"), required: true },
    { name: "type", label: t("party.type"), type: "select", def: type && type !== "all" ? type : "customer", options: PARTY_TYPES.map((p) => ({ value: p, label: t("ptype." + p) })) },
    { name: "phone", label: t("party.phone") },
    { name: "country", label: t("col.country") },
    { name: "creditLimit", label: t("party.creditLimit"), type: "number", def: 0, hint: t("party.creditHint") },
    { name: "address", label: t("party.address"), type: "textarea" },
    { name: "notes", label: t("col.notes"), type: "textarea" },
    { name: "image", label: t("party.photo"), type: "image" },
  ];
}

export default async function PartiesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { write } = await guard("parties");
  const { t } = await getT();
  const sp = await searchParams;
  const type = sp.type && (PARTY_TYPES as readonly string[]).includes(sp.type) ? sp.type : "all";
  const rows = (await partyNets(type === "all" ? undefined : type)).map((p) => ({
    id: p.id, name: p.name, image: p.image, type: t("ptype." + p.type), phone: p.phone, balance: Math.abs(p.net),
    side: p.net > 0.004 ? "debtor" : p.net < -0.004 ? "creditor" : "settled",
    can_delete: Math.abs(p.net) < 0.01,
  }));
  const parties = await options("parties");
  return (
    <div>
      <PageHeader title={t("nav.parties")}>
        {write && (
          <>
            <FormModal variant="teal" autoOpen={sp.pay === "1"} label={t("party.payment")} fields={[
              { name: "partyId", label: t("party.party"), type: "select", options: parties, required: true },
              { name: "kind", label: t("col.type"), type: "select", options: [{ value: "receipt", label: t("pay.receipt") }, { value: "payment", label: t("pay.payment") }] },
              { name: "amount", label: t("col.amount"), type: "number", required: true },
              { name: "account", label: t("pay.account"), type: "select", options: [{ value: "cash", label: t("acc.cash") }, { value: "bank", label: t("acc.bank") }] },
              { name: "date", label: t("col.date"), type: "date", def: "today", required: true },
              { name: "note", label: t("col.notes") },
            ]} action={createPayment} />
            <FormModal label={t("party.new")} fields={partyFields(t, type)} action={saveParty} />
          </>
        )}
      </PageHeader>
      <Tabs active={type} items={["all", ...PARTY_TYPES].map((k) => ({ key: k, href: k === "all" ? "/parties" : `/parties?type=${k}`, label: k === "all" ? t("common.all") : t("ptype." + k) }))} />
      <DataTable exportName="parties" title={t("nav.parties")} columns={[
        { key: "image", label: t("party.photo"), type: "avatar" },
        { key: "name", label: t("col.name"), type: "link", href: "/parties/{id}" },
        { key: "type", label: t("party.type") },
        { key: "phone", label: t("party.phone") },
        { key: "balance", label: t("party.balance"), type: "money", sum: false },
        { key: "side", label: t("col.status"), type: "badge" },
        ...(write ? crudCols(t, "/parties/{id}", undefined, { action: deactivateParty, confirm: t("common.confirmDelete"), showKey: "can_delete" }) : []),
      ]} rows={rows} />
    </div>
  );
}
