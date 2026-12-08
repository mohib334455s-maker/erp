# ERD (logical)

```mermaid
erDiagram
  purchases ||--o{ purchase_items : lines
  purchase_items ||--o{ consumptions : fifo
  sales ||--o{ sale_items : lines
  sale_items ||--o{ consumptions : fifo
  export_orders ||--o{ export_items : lines
  journal_entries ||--o{ journal_lines : lines
  accounts ||--o{ journal_lines : account
  parties ||--o{ payments : party
  products ||--o{ stock_movements : moves
  warehouses ||--o{ stock_movements : warehouse
```

Full column list: see [PHASE1-AUDIT.md](./PHASE1-AUDIT.md) and `drizzle/0000_baseline.sql`.