import { sql } from "drizzle-orm";
import { getSettings, getT, guard, q } from "@/lib/server";
import { options } from "@/lib/queries";
import { listBackups } from "@/lib/backup";
import { Badge, Card, PageHeader, Tabs } from "@/components/ui";
import DataTable from "@/components/DataTable";
import { FormModal, SimpleForm } from "@/components/Forms";
import { addFreightRate, addRate, lockPeriod, restoreBackup, saveCurrency, saveSettings, saveUser, saveWarehouse, toggleCurrency } from "@/actions/catalog";
import { ActionButton } from "@/components/ui";
import { ROLES } from "@/lib/fmt";

export const dynamic = "force-dynamic";
const TABS = ["business", "currencies", "freight", "warehouse", "print", "users", "system"];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await guard("settings");
  const { t, lang } = await getT();
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab ?? "") ? sp.tab! : "business";
  const st = await getSettings();
  const acct = [{ value: "0", label: t("common.no") }, { value: "1", label: t("common.yes") }];

  return (
    <div>
      <PageHeader title={t("nav.settings")} />
      <Tabs active={tab} items={TABS.map((k) => ({ key: k, href: `/settings?tab=${k}`, label: t("set." + k) }))} />

      {tab === "business" && (
        <Card title={t("set.business")} className="max-w-2xl">
          <SimpleForm action={saveSettings} resetOnSuccess={false} fields={[
            { name: "bizName", label: t("set.bizName"), def: st.bizName ?? "", span: 2 },
            { name: "bizPhone", label: t("party.phone"), def: st.bizPhone ?? "" },
            { name: "bizTaxId", label: t("set.taxId"), def: st.bizTaxId ?? "" },
            { name: "date_calendar", label: t("set.dateCalendar"), type: "select", def: st.date_calendar || "gregorian", options: [
              { value: "gregorian", label: t("set.calGregorian") },
              { value: "jalali", label: t("set.calJalali") },
            ]},
            { name: "bizAddress", label: t("party.address"), def: st.bizAddress ?? "", type: "textarea", span: 2 },
          ]} />
          <p className="mt-4 text-xs text-mute">{t("set.baseCurrency")}: AFN · {t("set.langNote")}: {lang === "fa" ? "دری" : lang === "ps" ? "پښتو" : "English"}</p>
        </Card>
      )}

      {tab === "currencies" && <Async run={async () => {
        const cur = await q(sql`select code, name, symbol, is_base, active, (select rate from exchange_rates r where r.currency=c.code order by effective_date desc, id desc limit 1) rate from currencies c order by is_base desc, code`);
        const rates = await q(sql`select id, currency, rate::float8 rate, effective_date, note from exchange_rates order by effective_date desc, id desc limit 200`);
        return (
          <>
            <div className="mb-3 flex flex-wrap gap-2">
              <FormModal label={t("set.addRate")} action={addRate} fields={[
                { name: "currency", label: t("col.currency"), type: "select", options: (await options("currencies")).filter((c) => c.value !== "AFN") },
                { name: "rate", label: t("set.rateToAfn"), type: "number", required: true, hint: t("set.rateHint") },
                { name: "effectiveDate", label: t("freight.from"), type: "date", def: "today", required: true },
                { name: "note", label: t("col.notes") },
              ]} />
              <FormModal variant="plain" label={t("set.addCurrency")} action={saveCurrency} fields={[
                { name: "code", label: t("set.code"), required: true }, { name: "name", label: t("col.name"), required: true }, { name: "symbol", label: t("set.symbol") },
              ]} />
            </div>
            <Card className="mb-4 text-xs text-mute">{t("set.rateSnapshot")}</Card>
            <div className="mb-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {cur.map((c) => (
                <div key={c.code} className="card flex items-center justify-between p-3">
                  <div><div className="text-sm font-semibold text-navy">{c.code} <span className="font-normal text-mute">{c.name}</span></div>
                    <div className="num text-xs text-mute">{c.is_base ? "1" : c.rate ?? "—"} AFN</div></div>
                  {c.is_base ? <Badge value="active" label={t("set.base")} /> : <ActionButton action={toggleCurrency} arg={{ code: c.code, active: !c.active }} label={c.active ? t("set.disable") : t("set.enable")} />}
                </div>
              ))}
            </div>
            <h2 className="mb-2 text-base font-bold text-navy">{t("set.rateHistory")}</h2>
            <DataTable exportName="rates" columns={[
              { key: "effective_date", label: t("freight.from"), type: "date" }, { key: "currency", label: t("col.currency") },
              { key: "rate", label: t("set.rateToAfn"), type: "money" }, { key: "note", label: t("col.notes") },
            ]} rows={rates} />
          </>
        );
      }} />}

      {tab === "freight" && <Async run={async () => {
        const rows = await q(sql`select f.id, p.name product, f.rate::float8 rate, f.unit, f.weight_kg::float8 weight, f.other_cost::float8 other, f.effective_from, f.note from freight_rates f join products p on p.id=f.product_id order by f.effective_from desc, f.id desc`);
        return (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <FormModal label={t("freight.add")} action={addFreightRate} fields={[
                { name: "productId", label: t("col.product"), type: "select", required: true, options: await options("products") },
                { name: "rate", label: t("freight.rate"), type: "number", required: true },
                { name: "unit", label: t("freight.unit"), type: "select", options: [{ value: "per_unit", label: t("freight.per_unit") }, { value: "per_kg", label: t("freight.per_kg") }] },
                { name: "weightKg", label: t("freight.weight"), type: "number", def: 1, hint: t("freight.weightHint") },
                { name: "otherCost", label: t("freight.other"), type: "number", def: 0 },
                { name: "effectiveFrom", label: t("freight.from"), type: "date", def: "today", required: true },
                { name: "note", label: t("col.notes") },
              ]} />
              <span className="text-xs text-mute">{t("freight.rule")}</span>
            </div>
            <DataTable exportName="freight-rates" columns={[
              { key: "product", label: t("col.product") }, { key: "effective_from", label: t("freight.from"), type: "date" }, { key: "rate", label: t("freight.rate"), type: "money" },
              { key: "unit", label: t("freight.unit") }, { key: "weight", label: t("freight.weight"), type: "money", hide: true }, { key: "other", label: t("freight.other"), type: "money" },
              { key: "note", label: t("col.notes"), hide: true },
            ]} rows={rows.map((r) => ({ ...r, unit: t("freight." + r.unit) }))} />
          </>
        );
      }} />}

      {tab === "warehouse" && <Async run={async () => {
        const rows = await q(sql`select id, name, location, is_main from warehouses order by id`);
        return (
          <>
            <div className="mb-3"><FormModal label={t("set.addWarehouse")} action={saveWarehouse} fields={[{ name: "name", label: t("col.name"), required: true }, { name: "location", label: t("set.location") }]} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              {rows.map((w) => (
                <Card key={w.id}>
                  <div className="flex items-center justify-between">
                    <div><div className="font-semibold text-navy">{w.name}</div><div className="text-xs text-mute">{w.location || "—"}</div></div>
                    <div className="flex items-center gap-2">{w.is_main && <Badge value="active" label={t("set.main")} />}
                      <FormModal small variant="plain" label={t("common.edit")} action={saveWarehouse} extra={{ id: w.id }} resetOnSuccess={false} fields={[{ name: "name", label: t("col.name"), def: w.name }, { name: "location", label: t("set.location"), def: w.location ?? "" }]} /></div>
                  </div>
                </Card>
              ))}
            </div>
            <Card className="mt-4 text-xs text-mute">{t("wh.futureNote")}</Card>
          </>
        );
      }} />}

      {tab === "print" && (
        <Card title={t("set.print")} className="max-w-2xl">
          <SimpleForm action={saveSettings} resetOnSuccess={false} fields={[
            { name: "invoiceHeader", label: t("set.invHeader"), def: st.invoiceHeader ?? "", span: 2 },
            { name: "invoiceNote", label: t("set.invNote"), def: st.invoiceNote ?? "", type: "textarea" },
            { name: "invoiceFooter", label: t("set.invFooter"), def: st.invoiceFooter ?? "", span: 2 },
            { name: "showSignature", label: t("set.signature"), type: "select", def: st.showSignature ?? "0", options: acct },
          ]} />
        </Card>
      )}

      {tab === "users" && <Async run={async () => {
        const users = await q(sql`select id, username, name, role, active from users order by id`);
        const roleOpts = ROLES.map((r) => ({ value: r, label: t("role." + r) }));
        return (
          <>
            <div className="mb-3"><FormModal label={t("set.addUser")} action={saveUser} fields={[
              { name: "name", label: t("login.fullName"), required: true }, { name: "username", label: t("login.username"), required: true },
              { name: "password", label: t("login.password"), type: "password", required: true }, { name: "role", label: t("set.role"), type: "select", options: roleOpts, def: "sales" },
            ]} /></div>
            <Card className="mb-4 text-xs text-mute">{t("set.rolesNote")}</Card>
            <div className="space-y-2">
              {users.map((u) => (
                <div key={u.id} className="card flex flex-wrap items-center justify-between gap-2 p-3">
                  <div><div className="text-sm font-semibold text-navy">{u.name} <span className="font-normal text-mute" dir="ltr">@{u.username}</span></div>
                    <div className="mt-1 flex gap-2"><Badge value="role" label={t("role." + u.role)} /><Badge value={u.active ? "active" : "cancelled"} /></div></div>
                  <FormModal small variant="plain" label={t("common.edit")} action={saveUser} extra={{ id: u.id }} resetOnSuccess={false} fields={[
                    { name: "name", label: t("login.fullName"), def: u.name }, { name: "role", label: t("set.role"), type: "select", options: roleOpts, def: u.role },
                    { name: "active", label: t("set.active"), type: "select", def: String(u.active), options: [{ value: "true", label: t("common.yes") }, { value: "false", label: t("common.no") }] },
                    { name: "password", label: t("set.newPassword"), type: "password", hint: t("set.passwordHint") },
                  ]} />
                </div>
              ))}
            </div>
          </>
        );
      }} />}

      {tab === "system" && <Async run={async () => {
        const audit = await q(sql`select id, to_char(created_at,'YYYY-MM-DD HH24:MI') at, user_name, action, details from audit_log order by id desc limit 300`);
        const backups = listBackups();
        return (
          <>
            {st.demo_pack === "1" && (
              <Card title={t("set.demoTitle")} className="mb-4 border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white">
                <p className="text-sm text-[var(--app-ink)]">{t("set.demoLoaded")}</p>
                <p className="mt-2 text-xs text-mute">{t("set.demoCmd")}</p>
              </Card>
            )}
            <Card title={t("set.lockPeriod")} className="mb-4 max-w-xl">
              <p className="mb-3 text-sm text-mute">{t("set.lockPeriodHint")}</p>
              <SimpleForm action={lockPeriod} submitLabel={t("set.lockPeriodSave")} resetOnSuccess={false} fields={[
                { name: "locked_to", label: t("set.lockPeriod"), type: "date", def: st.locked_to || "" },
              ]} />
            </Card>
            <Card title={t("set.backup")} className="mb-4">
              <p className="mb-3 text-sm text-mute">{t("set.backupNote")}</p>
              <div className="flex flex-wrap gap-2">
                <a href="/api/backup" className="btn btn-primary">{t("set.downloadBackup")}</a>
              </div>
              {backups.length > 0 && (
                <div className="mt-4 space-y-2">
                  {backups.slice(0, 8).map((b) => (
                    <div key={b.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                      <span className="text-mute">{b.name} · {(b.size / 1024).toFixed(0)} KB</span>
                      <ActionButton action={restoreBackup} arg={{ fileName: b.name }} label={t("set.restoreBackup")} confirm={t("set.restoreConfirm")} danger />
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <h2 className="mb-2 text-base font-bold text-navy">{t("set.audit")}</h2>
            <DataTable exportName="audit" pageSize={20} columns={[
              { key: "at", label: t("col.date") }, { key: "user_name", label: t("col.user") }, { key: "action", label: t("set.action") }, { key: "details", label: t("col.desc"), hide: true },
            ]} rows={audit} />
          </>
        );
      }} />}
    </div>
  );
}

async function Async({ run }: { run: () => Promise<React.ReactNode> }) {
  return <>{await run()}</>;
}
