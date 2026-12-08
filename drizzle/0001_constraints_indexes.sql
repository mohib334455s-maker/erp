-- Phase 4/7: non-breaking integrity checks and strategic indexes (idempotent)
--> statement-breakpoint
ALTER TABLE "journal_lines" DROP CONSTRAINT IF EXISTS "journal_lines_nonneg_chk";
--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_nonneg_chk" CHECK (debit >= 0 AND credit >= 0);
--> statement-breakpoint
ALTER TABLE "purchase_items" DROP CONSTRAINT IF EXISTS "purchase_items_remaining_nonneg_chk";
--> statement-breakpoint
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_remaining_nonneg_chk" CHECK (remaining_qty >= 0);
--> statement-breakpoint
ALTER TABLE "sales" DROP CONSTRAINT IF EXISTS "sales_status_chk";
--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_status_chk" CHECK (status IN ('active', 'cancelled'));
--> statement-breakpoint
ALTER TABLE "purchases" DROP CONSTRAINT IF EXISTS "purchases_status_chk";
--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_status_chk" CHECK (status IN ('active', 'cancelled'));
--> statement-breakpoint
ALTER TABLE "export_orders" DROP CONSTRAINT IF EXISTS "export_orders_status_chk";
--> statement-breakpoint
ALTER TABLE "export_orders" ADD CONSTRAINT "export_orders_status_chk" CHECK (status IN ('active', 'cancelled'));
--> statement-breakpoint
ALTER TABLE "expenses" DROP CONSTRAINT IF EXISTS "expenses_status_chk";
--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_status_chk" CHECK (status IN ('active', 'cancelled'));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sales_status_date_idx" ON "sales" ("status", "date" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purchases_status_date_idx" ON "purchases" ("status", "date" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "export_orders_status_date_idx" ON "export_orders" ("status", "date" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "expenses_scope_status_date_idx" ON "expenses" ("scope", "status", "date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_entries_date_idx" ON "journal_entries" ("date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sale_items_sale_id_idx" ON "sale_items" ("sale_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purchase_items_purchase_id_idx" ON "purchase_items" ("purchase_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payments_party_date_idx" ON "payments" ("party_id", "date");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "stock_movements_product_date_idx" ON "stock_movements" ("product_id", "date");