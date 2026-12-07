# Phase 2 — Risks & Target Database Architecture

**Status:** Complete (design only — no production DDL applied)  
**Prerequisites:** [PHASE1-AUDIT.md](./PHASE1-AUDIT.md) approved  
**Tenant model:** Single business (no `tenant_id`)

---

## 1. Design goals

1. **Financial correctness** — GL is source of truth; document totals are derivable or reconcilable.
2. **FIFO integrity** — `purchase_items.remaining_qty` never negative; consumptions traceable.
3. **Safe evolution** — versioned, reviewable migrations; no blind `db push` in production.
4. **Recoverability** — defined RPO/RTO; restores tested before declaring backup valid.
5. **Decimal safety** — money handled without silent IEEE drift at application boundaries.
6. **Observable** — slow queries, pool health, failed transactions, backup status.

Non-goals (this product): multi-tenant RLS, read replicas, columnar analytics warehouse (until volume warrants).

---

## 2. Risk remediation map (Phase 1 → action)

| ID | Risk | Target state | Phase |
|----|------|--------------|-------|
| R1 | Ad-hoc schema sync | Drizzle `generate` + SQL migrations in repo; CI validates | 4, 11 |
| R2 | JSON disk backup | `pg_dump` custom format + off-server storage; monthly restore drill | 8 |
| R3 | numeric → float | Keep `numeric` in PG; app uses string or `decimal.js` at boundaries; audit `r2`/`r4` | 5 |
| R4 | Weak FK on traces | Add FK where polymorphic allows; else CHECK + triggers | 4 |
| R5 | Free-text enums | PG `CHECK` or controlled ENUM types for `status`, `role`, doc `type` | 4 |
| R6 | Report indexes | Composite indexes on hot filters (see §5) | 7 |
| R7 | Single superuser | App role + optional read-only role for reporting | 6 |
| R8 | TRUNCATE restore | Restore into staging first; require explicit confirm + backup pre-restore | 8 |
| R9 | Deadlocks | Retry wrapper (2–3x) on `40001` for stock transactions | 5 |
| R10 | Metric drift | `docs/database/METRICS.md` — single definition per KPI | 10 |

---

## 3. Target logical architecture

```
┌─────────────────────────────────────────────────────────┐
│  Application (Next.js server actions)                    │
│  guard / idem_key / db.transaction                       │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│  Ledger kernel (ledger.ts)                               │
│  post() · reverse() · consumeFifo() · period lock        │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│  PostgreSQL 16                                           │
│  OLTP tables · constraints · indexes · optional RLS off  │
└─────────────────────────────────────────────────────────┘

Async / ops (outside request path):
  pg_dump ──► object storage     metrics: pg_stat_statements, pool
  restore drill ──► staging DB
```

**Transactional vs analytical:** All current reporting stays **OLTP SQL** with indexes. Materialized views only if p95 report latency > 2s on realistic data (benchmark in Phase 7).

---

## 4. Integrity rules (canonical business invariants)

These must hold after every committed transaction:

| ID | Invariant |
|----|-----------|
| I1 | Sum(debit) = Sum(credit) per `journal_entries.id` (±0.01 AFN). |
| I2 | Active sale/export lines: consumptions qty ≤ lot `remaining_qty` at commit time. |
| I3 | `purchase_items.remaining_qty` ∈ [0, original qty] for received lots. |
| I4 | Cancelled document: `status=cancelled`, stock restored, journals reversed or compensating entries exist. |
| I5 | `idem_key` uniqueness prevents duplicate document creation. |
| I6 | Posting date > `settings.locked_to` when lock set. |
| I7 | Party subledger (AR 1100, AP 2010, etc.) aligns with open items (reconciliation job). |

**Enforcement:** Application today (I1–I6). Phase 4 adds DB constraints/triggers where cheap; Phase 12 adds integration tests per invariant.

---

## 5. Index plan (Phase 7 — apply after baseline migration)

Proposed indexes (create only after `EXPLAIN ANALYZE` on realistic data):

| Table | Index | Purpose |
|-------|--------|---------|
| `sales` | `(status, date DESC)` | Lists, reports |
| `purchases` | `(status, date DESC)` | Lists, reports |
| `export_orders` | `(status, date DESC)` | Lists |
| `expenses` | `(scope, status, date)` | Expense reports |
| `journal_entries` | `(date)` | Period reports |
| `journal_lines` | `(entry_id)` | Entry detail (if not PK clustering) |
| `sale_items` | `(sale_id)` | Detail pages |
| `purchase_items` | `(purchase_id)` | Landing cost |
| `payments` | `(party_id, date)` | Party statement |
| `stock_movements` | `(product_id, date)` | Warehouse history |

Avoid indexing low-cardinality alone (`status` only).

---

## 6. Constraint plan (Phase 4)

**Phase 4a (non-breaking):**
- `CHECK (debit >= 0 AND credit >= 0)` on `journal_lines`
- `CHECK (qty >= 0)` on `purchase_items.remaining_qty` where received
- `CHECK (status IN ('active','cancelled'))` on commercial headers (validate app values first)

**Phase 4b (requires data audit):**
- FK `journal_lines.party_id` → `parties(id)` nullable
- FK `consumptions.lot_id` already exists; document `item_id` validation via trigger on insert

**Enums:** Prefer CHECK with explicit lists over PG ENUM for easier migration (Drizzle-friendly).

---

## 7. Decimal strategy (Phase 5)

| Layer | Policy |
|-------|--------|
| PostgreSQL | `numeric(18,4)` money; `numeric(18,3)` qty |
| Driver | Evaluate `pg` `types.setTypeParser(1700, …)` returning **string** or use drizzle `mode: 'string'` |
| App | `r2`/`r4` at boundaries; never `+=` on raw floats in loops without rounding |
| Display | Format in UI; store rounded totals on documents |

---

## 8. Backup & DR targets

| Metric | Initial target | Notes |
|--------|----------------|-------|
| **RPO** | 24 hours | Daily `pg_dump`; can tighten to 1h with WAL archiving later |
| **RTO** | 4 hours | Manual restore procedure + staging validation |

**Production backup chain:**
1. Scheduled `pg_dump -Fc` (custom format, compressed).
2. Upload to S3-compatible / B2 / off-server path (not app container disk).
3. Weekly **restore drill** to staging DB + run `test:core` + trial balance spot-check.
4. Keep existing JSON export as **optional logical export** for migrations, not primary DR.

Local dev: `docker compose` + `npm run db:backup` (to be added Phase 8).

---

## 9. Migration strategy (Phase 4 / 11)

See [MIGRATION-STRATEGY.md](./MIGRATION-STRATEGY.md).

Summary:
- Baseline migration generated from current `schema.ts`.
- `migrate-gaps.ts` folded into numbered migrations; script deprecated after parity.
- Production: `drizzle-kit migrate` only; **no** `push` on production.
- Each migration: up SQL reviewed; rollback documented (manual down where needed).

---

## 10. Security target (Phase 6)

| Control | Implementation |
|---------|----------------|
| SQL injection | Drizzle tagged SQL only; ban `sql.raw` except migrations |
| DB roles | `erp_app` (DML), `erp_read` (SELECT) optional |
| TLS | Required in `DATABASE_URL` for cloud |
| Secrets | Vercel/env only; never in repo |
| Audit | Retain `audit_log`; add retention policy (e.g. 2 years) |
| Backup download | Admin + rate limit; log in audit |

---

## 11. Testing strategy (Phase 12 outline)

| Suite | Scope |
|-------|--------|
| `test:core` | GL balance, period lock, FIFO non-negative |
| `test:db-integrity` (new) | Invariants I1–I6 on seeded scenario |
| `test:idempotency` (new) | Duplicate `idem_key` rejected |
| `test:concurrency` (new) | Two parallel sales on last lot — one fails cleanly |
| `test:reports` | All report SQL |
| `test:restore` (new) | dump → restore staging → smoke |

Run against real PostgreSQL in CI (service container).

---

## 12. Import / export target (Phase 8)

- Keep client XLSX for UI tables.
- Server: CSV/XLSX stream for large reports (`cursor` / chunked).
- Import: staged tables + validation transaction.
- Full backup: `pg_dump` not JSON TRUNCATE-restore for production DR.

---

## 13. Phase 2 completion

| Activity | Done |
|----------|------|
| Risk → remediation mapping | ✅ |
| Target integrity rules | ✅ |
| Index / constraint / decimal plans | ✅ |
| RPO/RTO defined | ✅ |
| Migration & test roadmaps | ✅ |
| DDL applied to production | ❌ Not started |
| Data modified | ❌ None |

**Next:** Phase 3 — detailed improved schema diff vs current; Phase 4 — baseline migration + non-breaking constraints (with your approval per migration).