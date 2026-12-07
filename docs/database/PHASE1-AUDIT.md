# Phase 1 — Existing Database Architecture Audit

**Project:** Trade ERP (`erp`)  
**Audit date:** 2026-03-27  
**Scope:** Read-only inspection. No schema mutations, no data destruction, no production resets.  
**Auditor role:** Principal DB / backend data architecture review.

---

## 1. Executive summary

The system is a **single-tenant** import/export trade ERP backed by **PostgreSQL** (expected **16** via `docker-compose.yml`), accessed through **Drizzle ORM** (`drizzle-orm` 0.45) and the **`pg`** driver with a connection **pool**. Business logic is concentrated in **`src/lib/ledger.ts`** (double-entry journal, FIFO inventory, period lock) and **server actions** under `src/actions/*`. Schema is defined in **`src/db/schema.ts`** (~38 tables).

**Strengths:** `numeric(18,4)` for money; transactional document posting; `idem_key` on major documents; FIFO with `FOR UPDATE` row locks; journal balance checks; soft cancel via `status` + reversal patterns; period lock (`settings.locked_to`).

**Critical gaps for production:** no versioned **SQL migration history** (push + ad-hoc `migrate-gaps.ts` only); **few database-level CHECK/ENUM** constraints (status values enforced in app only); **weak FK coverage** on polymorphic/trace tables; **numeric parsed to JavaScript `number`** (precision risk); backups are **JSON files on local disk** without verified restore automation; **no DB RLS / tenant isolation** (acceptable for single-tenant); **minimal automated integration test suite**; **no slow-query / pool monitoring**.

---

## 2. Database engine and deployment

| Item | Finding |
|------|---------|
| Engine | PostgreSQL (`postgresql://` in `DATABASE_URL`) |
| Version (target) | 16 (`postgres:16-alpine` in `docker-compose.yml`) |
| ORM | Drizzle (`src/db/schema.ts`, `drizzle-kit push` via `npm run db:push`) |
| Migrations | **No `migrations/` folder.** Schema sync via `drizzle-kit push`. Supplemental **`scripts/migrate-gaps.ts`** runs raw `ALTER`/`CREATE` for drift. |
| Connection | `pg.Pool`, singleton on `globalThis` (`src/db/index.ts`) |
| Preview mode | Without `DATABASE_URL`, app skips DB (`src/lib/frontend-only.ts`) — not a persistence layer |

---

## 3. Entity inventory (38 tables)

### 3.1 Security & configuration
- `users`, `sessions`, `audit_log`, `settings`, `counters`

### 3.2 Master data
- `currencies`, `exchange_rates`, `parties`, `categories`, `warehouses`, `products`, `freight_rates`

### 3.3 Operations
- `shipments`, `shipment_history`, `purchases`, `purchase_items` (FIFO lots), `exchange_tx`, `expenses`, `expense_allocs`
- `sales`, `sale_items`, `consumptions`, `sale_returns`, `sale_return_items`
- `export_orders`, `export_items`, `export_returns`, `export_return_items`
- `stock_movements`

### 3.4 Accounting
- `accounts`, `journal_entries`, `journal_lines`, `payments`

### 3.5 Partners / profit share
- `partners`, `partner_tx`, `split_sets`, `split_items`, `distributions`, `distribution_items`

---

## 4. Relationship model (high level)

```mermaid
erDiagram
  parties ||--o{ purchases : supplier
  parties ||--o{ sales : customer
  parties ||--o{ export_orders : buyer
  parties ||--o{ payments : party
  shipments ||--o{ purchases : contains
  purchases ||--o{ purchase_items : lots
  purchase_items ||--o{ consumptions : fifo
  sales ||--o{ sale_items : lines
  sale_items ||--o{ consumptions : consumes
  export_orders ||--o{ export_items : lines
  journal_entries ||--o{ journal_lines : lines
  accounts ||--o{ journal_lines : account
  expenses ||--o{ expense_allocs : alloc
  purchase_items ||--o{ expense_allocs : lot
```

**Cardinality notes:**
- `purchase_items` rows are **cost lots** (explicitly not merged) — correct for FIFO.
- `consumptions` links sale/export lines to lots but **`item_id` has no FK** (polymorphic by `ref_type`).
- `journal_lines.party_id` / `partner_id` are **not FK-constrained** in schema.
- `journal_entries.reversal_of` is **not FK-constrained**.

---

## 5. Indexes (declared in schema)

| Table | Index |
|-------|--------|
| `parties` | `parties_type_idx` (`type`) |
| `purchase_items` | `lots_product_idx` (`product_id`) |
| `stock_movements` | `mov_product_idx` (`product_id`) |
| `journal_entries` | `je_ref_idx` (`ref_type`, `ref_id`) |
| `journal_lines` | `jl_acc_idx` (`account_id`), `jl_party_idx` (`party_id`) |

**Uniques (document identity):** widespread `doc_no` unique constraints; `idem_key` unique on purchases, sales, exports, expenses, exchange, payments, partner_tx.

**Likely missing for production load:** composite indexes on `(date)`, `(status, date)` for ledger documents; `journal_lines(entry_id)`; `sale_items(sale_id)`; `purchase_items(purchase_id)`; party statement queries (`party_id, account_id` partial).

---

## 6. Constraints and data types

### 6.1 Positive patterns
- Money quantities use **`numeric(18,4)`** or **`numeric(18,3)`** for qty — **not float**.
- Widespread **`NOT NULL`** on amounts with default `0` via Drizzle helper `num()`.
- **`active`** boolean soft-delete on parties, products, users, partners.
- Document **`status`** (`active` | `cancelled`) on commercial docs — **application-enforced**, not DB CHECK.

### 6.2 Weaknesses
- **No PostgreSQL ENUM** types — `type`, `status`, `role`, `category` are free `text`.
- **No CHECK** constraints (e.g. `debit >= 0`, `qty > 0`, `percent` 0–100).
- **FK ON DELETE** behavior: Drizzle defaults (typically `NO ACTION`) — deleting a party/product may fail or orphan depending on path.
- **`consumptions.product_id`** duplicates lot product — redundancy risk if not validated in code.
- **`sessions`** has no expiry index; cleanup not visible in schema.
- **`audit_log`**: `entity`/`entityId` optional; no FK; retention policy undefined.

### 6.3 Application-layer numeric handling
- `pg` type parsers convert `numeric` → **`parseFloat`** (`src/db/index.ts`). Business rounding uses **`r2`/`r4`** in `src/lib/fmt.ts`. Residual risk for very large values or accumulated IEEE error — acceptable at current scale but **not bank-grade decimal arithmetic in DB layer**.

---

## 7. Access patterns and query layer

| Pattern | Location | Assessment |
|---------|----------|------------|
| Parameterized SQL via Drizzle | `db.execute(sql\`...\`)`, `q()` in `server.ts` | **Low injection risk** when used with tagged templates |
| Raw SQL | `migrate-gaps.ts`, `backup.ts` `TRUNCATE` | Controlled scripts; restore uses **destructive TRUNCATE** |
| Reporting | `src/lib/reports.ts`, `src/lib/queries.ts` | Large aggregated SQL; no materialized views |
| Server actions | `src/actions/*.ts` | Primary write path; wrapped in `db.transaction` |
| N+1 | Mostly avoided | List pages use set-based SQL |

**Duplicate metric risk:** Dashboard aggregates SQL in `page.tsx`; reports reuse similar logic in `reports.ts` / `queries.ts` — definitions must stay synchronized (Phase 10 reporting doc).

---

## 8. Transaction and concurrency

### 8.1 Implemented
- **ACID:** `db.transaction()` on create/cancel flows (sales, purchases, exports, payments, etc.).
- **Idempotency:** `idem_key` checked inside transaction before insert (sales, purchases, exports, expenses, exchange, payments, partner_tx).
- **FIFO concurrency:** `consumeFifo` uses `.for("update", { of: purchase_items })` — **row-level locking** on lots.
- **Period lock:** `assertOpenPeriod` reads `settings.locked_to`.
- **Journal integrity:** `post()` rejects unbalanced entries (> 0.011 AFN tolerance).
- **Cancel flows:** restore stock, reverse journals (`reverse()`), set `status = cancelled` (pattern in `trading.ts`, `purchasing.ts`).

### 8.2 Risks
- **`nextDoc` counter** uses `ON CONFLICT DO UPDATE` — safe under PG row locks within same transaction; concurrent transactions on same prefix/year rely on counter row lock.
- **No explicit `SERIALIZABLE`** isolation — default READ COMMITTED; mitigated by lot locking on stock paths.
- **No deadlock retry** wrapper.
- **Distribution cancel** may not reverse all journal side-effects equally across doc types — needs per-action review in Phase 5.
- **`removeAllocations`** updates lots without re-locking all lots in one `FOR UPDATE` sweep (expense cancel paths) — race under extreme concurrency.

---

## 9. Security

| Area | Status |
|------|--------|
| SQL injection | Low risk with Drizzle `sql` tagged templates; avoid string concatenation in new code |
| AuthZ | **Application-level** (`guard`, `canRead`/`canWrite` in `src/lib/fmt.ts`) — **not DB RLS** |
| Credentials | `DATABASE_URL` in env; not in repo (`.gitignore`) |
| TLS | Depends on connection string (`?sslmode=require` documented for cloud) |
| Least privilege | App uses single DB user — no separate read-only role |
| Session | HTTP-only cookie `sid`; session id stored hashed in DB |
| Passwords | `scrypt` in `server.ts` — not plaintext |
| Audit | `audit_log` + `audit()` on guarded actions |
| Backup API | `GET /api/backup` — **admin only** — full JSON dump |
| Logs | Errors may log stack in server actions — review for PII |

**Tenant isolation:** N/A (single business). No `tenant_id` columns.

---

## 10. Backup and disaster recovery

| Mechanism | Detail |
|-----------|--------|
| `autoBackup()` | Daily JSON file in `./backups/`, 14-day retention, admin-triggered on layout |
| `dumpAll()` / `restoreAll()` | Full logical export; restore **`TRUNCATE ... CASCADE`** then bulk insert |
| Off-server | **Not implemented** |
| Restore tested | **No automated restore test** in CI |
| PITR / WAL | **Not configured** |
| RPO / RTO | **Undocumented / undefined** |

**Risk:** Vercel serverless has **ephemeral filesystem** — auto-backup to local disk **does not persist** on cloud deploy.

---

## 11. Import / export (data I/O)

| Format | Support |
|--------|---------|
| XLSX | Client-side export via `DataTable` + `xlsx` |
| JSON backup | Full DB via `/api/backup` |
| CSV | Not first-class server-side |
| SQL dump | Not implemented (`pg_dump` scripts absent) |
| Streaming large exports | **Not implemented** — tables load in memory for JSON backup |
| Import validation | Restore validates structure loosely; **no row-level validation pipeline** |
| UTF-8 | JSON UTF-8; UI fonts support Dari/Pashto |

---

## 12. Reporting foundation

- **19 report types** in `REPORTS` (`src/lib/reports.ts`); smoke-tested via `npm run test:reports`.
- **GL-based profit:** `netProfit()` in `finance.ts` from journal revenue/expense accounts.
- **Party balances:** subledger via `journal_lines.party_id` on AR/AP/exchanger accounts.
- **FIFO COGS:** stored on documents + trace in `consumptions`.
- **Reconciliation:** No automated trial-balance vs subledger audit job in DB.

---

## 13. Automated testing (current)

| Script | Coverage |
|--------|----------|
| `npm run test:core` | Period lock, unbalanced journal rejection, balanced post, non-negative `remaining_qty` |
| `npm run test:reports` | All report queries execute without throw |
| Integration CRUD | **Minimal** |
| Concurrency / idempotency tests | **Absent** |
| Backup restore test | **Absent** |
| Migration tests | **Absent** |

---

## 14. Schema drift risk

`migrate-gaps.ts` adds columns/tables **not guaranteed** to be reflected in `schema.ts` if a developer forgets to sync Drizzle schema after gaps script runs. Example: `export_returns` created in gaps script — verify parity with `schema.ts` (currently present in schema — OK).

**Recommendation (Phase 4):** Single source of truth via Drizzle-generated migrations.

---

## 15. Redundant / inconsistent data (logical)

| Issue | Notes |
|-------|-------|
| Document totals vs line sums | Enforced in application on create, not DB triggers |
| `sales.cogs` / `profit` denormalized | Must match sum of lines + consumptions |
| `purchase_items.remaining_qty` vs movements | Must reconcile with `stock_movements` |
| Cancelled docs | Remain in DB with `status=cancelled` — **good for history** |
| Party deactivate | `active=false` — journals retain `party_id` |
| Product deactivate | `active=false` — lots may still hold qty |

---

## 16. Phase 1 risk register (prioritized)

| ID | Severity | Risk | Phase to address |
|----|----------|------|------------------|
| R1 | **High** | No versioned migrations; `db:push` unsafe for production evolution | 4, 11 |
| R2 | **High** | Backups local/ephemeral; no verified restore; no off-site | 8 |
| R3 | **High** | `numeric` → JS float parsing | 5 / 7 |
| R4 | **Medium** | Missing FK on `consumptions.item_id`, journal party refs | 3, 4 |
| R5 | **Medium** | Status/role enums not constrained in DB | 3 |
| R6 | **Medium** | Sparse indexes for date/status reporting at scale | 7 |
| R7 | **Medium** | Single DB superuser; no read replica / RO role | 6 |
| R8 | **Medium** | Restore TRUNCATE destroys all data — operator error | 8 |
| R9 | **Low** | No deadlock retry | 5 |
| R10 | **Low** | Metric definitions duplicated across pages/reports | 10 |

---

## 17. Phase 1 completion checklist

| Item | Status |
|------|--------|
| Engine and version identified | ✅ |
| All tables documented | ✅ |
| ORM and migration path inspected | ✅ |
| Access patterns reviewed | ✅ |
| Integrity constraints audited | ✅ |
| Transactions / FIFO / idempotency reviewed | ✅ |
| Security surface reviewed | ✅ |
| Backup/restore reviewed | ✅ |
| Import/export reviewed | ✅ |
| Reporting data sources mapped | ✅ |
| Tests inventoried | ✅ |
| Destructive changes performed | ❌ **None (by design)** |

---

## 18. Files inspected (read-only)

- `src/db/schema.ts`, `src/db/index.ts`
- `src/lib/ledger.ts`, `src/lib/server.ts`, `src/lib/queries.ts`, `src/lib/reports.ts`, `src/lib/finance.ts`, `src/lib/backup.ts`
- `src/actions/*.ts` (sampling: trading, purchasing, auth, finance, catalog)
- `scripts/migrate-gaps.ts`, `scripts/test-core.ts`, `scripts/test-reports.ts`, `scripts/demo-seed.ts`, `scripts/demo-clear.ts`
- `drizzle.config.json`, `docker-compose.yml`, `package.json`

---

## 19. Recommended Phase 2 focus (preview only — not executed)

1. Formalize **migration strategy** (Drizzle Kit `generate` + review pipeline).
2. Define **RPO/RTO** and replace JSON-on-disk with **pg_dump** + object storage on production.
3. DB constraint hardening plan (CHECK, FK补全, enum strategy).
4. Decimal strategy (`numeric` as string in app vs `decimal.js`).
5. Integration test matrix mapped to business invariants.

**Phase 1 status: COMPLETE.** Awaiting approval to proceed to Phase 2 design and Phase 4+ implementation.