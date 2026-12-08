# Phase 3 — Schema domains (reference)

Source of truth: `src/db/schema.ts` (+ `drizzle/0000_baseline.sql`).

## Domains

| Domain | Tables | Notes |
|--------|--------|-------|
| Auth & config | `users`, `sessions`, `settings`, `counters`, `audit_log` | Roles: admin, accountant, sales, viewer |
| Master data | `parties`, `products`, `categories`, `warehouses`, `currencies`, `freight_rates`, `accounts` | Party `credit_limit` |
| Procurement | `purchases`, `purchase_items`, `shipments`, `shipment_history`, `expenses`, `expense_allocs` | FIFO lots on `purchase_items` |
| Sales | `sales`, `sale_items`, `sale_returns`, `sale_return_items`, `consumptions` | FIFO link |
| Export | `export_orders`, `export_items`, `export_returns`, `export_return_items` | Partial returns |
| Treasury | `payments`, `exchange_tx`, `exchange_rates`, `partner_tx`, `partners`, `distributions`, `distribution_items` | Multi-currency |
| Inventory | `stock_movements`, `split_sets`, `split_items` | Warehouse transfers |
| GL | `journal_entries`, `journal_lines` | Double-entry; period lock via `settings.locked_to` |

## Polymorphic traces

- `consumptions.ref_type` + `item_id` — enforced in application.
- `journal_entries.ref_type` + `ref_id` — document linkage.

## Idempotency

`idem_key` unique on commercial headers (`sales`, `purchases`, `export_orders`, `payments`, etc.).