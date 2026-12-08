# Decimal / money strategy (Phase 5)

## Database

All money and quantities use PostgreSQL `numeric(18,4)` or `numeric(18,3)` — **correct**.

## Application today

Drizzle `mode: "number"` maps to JavaScript `number`. Rounding at boundaries uses `r2` / `r4` in `src/lib/fmt.ts`.

## Risks

IEEE double cannot represent all decimal fractions; chained arithmetic may drift before `r2`/`r4`.

## Target hardening (incremental)

1. Keep `numeric` in PostgreSQL.
2. At **write boundaries** (posting, FIFO consume): round with `r4` before persist.
3. Optional later: switch Drizzle to `mode: "string"` or use `decimal.js` in ledger kernel only.
4. Reports: compare totals with ±0.01 AFN tolerance (see `test-db-integrity`).

No schema change required for Phase 5.