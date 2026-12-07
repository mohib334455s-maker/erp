# Reporting metrics — definitions & sources

Single source for KPI SQL semantics. Application code should reference this document when adding aggregates.

## Financial

| Metric | Definition | Source |
|--------|------------|--------|
| **Net profit (period)** | Sum(credit − debit) on accounts with `type IN ('revenue','expense')` for journal lines in `[from, to]` | `finance.netProfit()` |
| **Revenue (dashboard)** | Negated sum of balances on codes 4000, 4100, 4200 | `balances()` + `bal()` in dashboard |
| **COGS** | Account 5000 movement (and export cost 5460 as applicable) | Journal |
| **Cash** | 1010 + 1020 ledger balances | `bal(b, "1010") + bal(b, "1020")` |
| **Inventory value** | Sum(`remaining_qty * unit_cost`) received lots OR account 1200 | `stockByProduct()` / GL 1200 |
| **Debtors** | Party nets > 0 OR AR 1100 (dashboard uses party nets) | `partyNets()` |
| **Creditors** | Party nets < 0 + AP 2010/2030 | `partyNets()` + `bal()` |

## Trade documents

| Metric | Definition | Source |
|--------|------------|--------|
| **Sale total** | `sales.total - sales.returned_total` (active only in reports via filter) | `sales` table |
| **Purchase landed** | `purchases.total_afn` | `purchases` |
| **Export total (AFN)** | `export_orders.total_afn` | `export_orders` |

## Inventory

| Metric | Definition | Source |
|--------|------------|--------|
| **On-hand qty** | Sum `purchase_items.remaining_qty` where `received` | `stockByProduct()` |
| **Lot unit cost** | `purchase_items.unit_cost` after allocations | Lot row |

## Partner profit share

| Metric | Definition | Source |
|--------|------------|--------|
| **Undistributed profit** | Cumulative `netProfit(all)` − sum final `distributions.amount` | `finance.ts` |
| **Allocated share** | `distribution_items.amount` where distribution `status=final` | DB |

When dashboard and reports disagree, **reports + GL** win; dashboard SQL must be aligned in code review.