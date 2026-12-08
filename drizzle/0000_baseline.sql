CREATE TABLE "accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"name_en" text NOT NULL,
	"type" text NOT NULL,
	CONSTRAINT "accounts_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"user_name" text,
	"action" text NOT NULL,
	"entity" text,
	"entity_id" text,
	"details" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "categories_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "consumptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"ref_type" text NOT NULL,
	"item_id" integer NOT NULL,
	"lot_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"qty" numeric(18, 3) DEFAULT 0 NOT NULL,
	"unit_cost" numeric(18, 4) DEFAULT 0 NOT NULL,
	"returned_qty" numeric(18, 3) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "counters" (
	"key" text PRIMARY KEY NOT NULL,
	"value" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "currencies" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"symbol" text DEFAULT '' NOT NULL,
	"is_base" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "distribution_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"dist_id" integer NOT NULL,
	"kind" text NOT NULL,
	"partner_id" integer,
	"label" text NOT NULL,
	"percent" numeric(18, 3) DEFAULT 0 NOT NULL,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "distributions" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"date" date NOT NULL,
	"period_from" date NOT NULL,
	"period_to" date NOT NULL,
	"net_profit" numeric(18, 4) DEFAULT 0 NOT NULL,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL,
	"set_id" integer,
	"status" text DEFAULT 'final' NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "distributions_doc_no_unique" UNIQUE("doc_no")
);
--> statement-breakpoint
CREATE TABLE "exchange_rates" (
	"id" serial PRIMARY KEY NOT NULL,
	"currency" text NOT NULL,
	"rate" numeric(18, 6) DEFAULT 0 NOT NULL,
	"effective_date" date NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exchange_tx" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"idem_key" text,
	"date" date NOT NULL,
	"exchanger_id" integer NOT NULL,
	"supplier_id" integer,
	"purchase_id" integer,
	"to_currency" text NOT NULL,
	"rate" numeric(18, 6) DEFAULT 0 NOT NULL,
	"paid_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"remitted_foreign" numeric(18, 4) DEFAULT 0 NOT NULL,
	"fee_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"difference_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"receipt_no" text,
	"pay_account" text DEFAULT 'cash' NOT NULL,
	"notes" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "exchange_tx_doc_no_unique" UNIQUE("doc_no"),
	CONSTRAINT "exchange_tx_idem_key_unique" UNIQUE("idem_key")
);
--> statement-breakpoint
CREATE TABLE "expense_allocs" (
	"id" serial PRIMARY KEY NOT NULL,
	"expense_id" integer NOT NULL,
	"item_id" integer NOT NULL,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expenses" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"idem_key" text,
	"date" date NOT NULL,
	"category" text NOT NULL,
	"scope" text NOT NULL,
	"shipment_id" integer,
	"purchase_id" integer,
	"vendor_id" integer,
	"description" text,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL,
	"paid_amount" numeric(18, 4) DEFAULT 0 NOT NULL,
	"pay_account" text DEFAULT 'cash' NOT NULL,
	"auto" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_doc_no_unique" UNIQUE("doc_no"),
	CONSTRAINT "expenses_idem_key_unique" UNIQUE("idem_key")
);
--> statement-breakpoint
CREATE TABLE "export_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"export_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"qty" numeric(18, 3) DEFAULT 0 NOT NULL,
	"unit_price_foreign" numeric(18, 4) DEFAULT 0 NOT NULL,
	"line_foreign" numeric(18, 4) DEFAULT 0 NOT NULL,
	"cogs" numeric(18, 4) DEFAULT 0 NOT NULL,
	"returned_qty" numeric(18, 3) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "export_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"idem_key" text,
	"date" date NOT NULL,
	"country" text,
	"buyer_id" integer NOT NULL,
	"currency" text NOT NULL,
	"rate" numeric(18, 6) DEFAULT 0 NOT NULL,
	"total_foreign" numeric(18, 4) DEFAULT 0 NOT NULL,
	"total_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"received_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"transport_cost_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"other_cost_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"pay_account" text DEFAULT 'cash' NOT NULL,
	"shipping_status" text DEFAULT 'preparing' NOT NULL,
	"docs_note" text,
	"cogs" numeric(18, 4) DEFAULT 0 NOT NULL,
	"profit" numeric(18, 4) DEFAULT 0 NOT NULL,
	"returned_total" numeric(18, 4) DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "export_orders_doc_no_unique" UNIQUE("doc_no"),
	CONSTRAINT "export_orders_idem_key_unique" UNIQUE("idem_key")
);
--> statement-breakpoint
CREATE TABLE "export_return_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"return_id" integer NOT NULL,
	"export_item_id" integer NOT NULL,
	"qty" numeric(18, 3) DEFAULT 0 NOT NULL,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "export_returns" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"export_id" integer NOT NULL,
	"date" date NOT NULL,
	"reason" text,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL,
	"refund" numeric(18, 4) DEFAULT 0 NOT NULL,
	"account" text DEFAULT 'cash' NOT NULL,
	"cogs_back" numeric(18, 4) DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "export_returns_doc_no_unique" UNIQUE("doc_no")
);
--> statement-breakpoint
CREATE TABLE "freight_rates" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"rate" numeric(18, 4) DEFAULT 0 NOT NULL,
	"unit" text DEFAULT 'per_unit' NOT NULL,
	"weight_kg" numeric(18, 3) DEFAULT 0 NOT NULL,
	"other_cost" numeric(18, 4) DEFAULT 0 NOT NULL,
	"effective_from" date NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "journal_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"date" date NOT NULL,
	"memo" text,
	"ref_type" text NOT NULL,
	"ref_id" integer NOT NULL,
	"reversed" boolean DEFAULT false NOT NULL,
	"reversal_of" integer,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "journal_entries_doc_no_unique" UNIQUE("doc_no")
);
--> statement-breakpoint
CREATE TABLE "journal_lines" (
	"id" serial PRIMARY KEY NOT NULL,
	"entry_id" integer NOT NULL,
	"account_id" integer NOT NULL,
	"party_id" integer,
	"partner_id" integer,
	"debit" numeric(18, 4) DEFAULT 0 NOT NULL,
	"credit" numeric(18, 4) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parties" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"address" text,
	"country" text,
	"notes" text,
	"image" text,
	"credit_limit" numeric(18, 4) DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partner_tx" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"idem_key" text,
	"date" date NOT NULL,
	"partner_id" integer,
	"kind" text NOT NULL,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL,
	"account" text DEFAULT 'cash' NOT NULL,
	"note" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "partner_tx_doc_no_unique" UNIQUE("doc_no"),
	CONSTRAINT "partner_tx_idem_key_unique" UNIQUE("idem_key")
);
--> statement-breakpoint
CREATE TABLE "partners" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"idem_key" text,
	"date" date NOT NULL,
	"kind" text NOT NULL,
	"party_id" integer NOT NULL,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL,
	"account" text DEFAULT 'cash' NOT NULL,
	"sale_id" integer,
	"export_id" integer,
	"method" text,
	"note" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payments_doc_no_unique" UNIQUE("doc_no"),
	CONSTRAINT "payments_idem_key_unique" UNIQUE("idem_key")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"category_id" integer,
	"unit" text DEFAULT 'piece' NOT NULL,
	"description" text,
	"image" text,
	"barcode" text,
	"sell_price" numeric(18, 4) DEFAULT 0 NOT NULL,
	"min_stock" numeric(18, 3) DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "products_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "purchase_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"purchase_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"warehouse_id" integer NOT NULL,
	"qty" numeric(18, 3) DEFAULT 0 NOT NULL,
	"unit_price_foreign" numeric(18, 4) DEFAULT 0 NOT NULL,
	"unit_price_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"goods_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"freight_rate" numeric(18, 4) DEFAULT 0 NOT NULL,
	"freight_unit" text DEFAULT 'per_unit' NOT NULL,
	"freight_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"other_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"fee_share_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"allocated_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"total_cost" numeric(18, 4) DEFAULT 0 NOT NULL,
	"unit_cost" numeric(18, 4) DEFAULT 0 NOT NULL,
	"remaining_qty" numeric(18, 3) DEFAULT 0 NOT NULL,
	"received" boolean DEFAULT false NOT NULL,
	"received_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "purchases" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"idem_key" text,
	"shipment_id" integer NOT NULL,
	"supplier_id" integer NOT NULL,
	"country" text,
	"date" date NOT NULL,
	"currency" text NOT NULL,
	"rate" numeric(18, 6) DEFAULT 0 NOT NULL,
	"total_foreign" numeric(18, 4) DEFAULT 0 NOT NULL,
	"goods_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"freight_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"other_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"fee_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"total_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"exchanger_id" integer,
	"paid_to_exchanger_afn" numeric(18, 4) DEFAULT 0 NOT NULL,
	"remitted_foreign" numeric(18, 4) DEFAULT 0 NOT NULL,
	"remit_date" date,
	"remit_receipt_no" text,
	"pay_account" text DEFAULT 'cash' NOT NULL,
	"payment_status" text DEFAULT 'unpaid' NOT NULL,
	"shipping_status" text DEFAULT 'not_shipped' NOT NULL,
	"notes" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "purchases_doc_no_unique" UNIQUE("doc_no"),
	CONSTRAINT "purchases_idem_key_unique" UNIQUE("idem_key")
);
--> statement-breakpoint
CREATE TABLE "sale_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"sale_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"qty" numeric(18, 3) DEFAULT 0 NOT NULL,
	"unit_price" numeric(18, 4) DEFAULT 0 NOT NULL,
	"line_total" numeric(18, 4) DEFAULT 0 NOT NULL,
	"cogs" numeric(18, 4) DEFAULT 0 NOT NULL,
	"returned_qty" numeric(18, 3) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sale_return_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"return_id" integer NOT NULL,
	"sale_item_id" integer NOT NULL,
	"qty" numeric(18, 3) DEFAULT 0 NOT NULL,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sale_returns" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"sale_id" integer NOT NULL,
	"date" date NOT NULL,
	"reason" text,
	"amount" numeric(18, 4) DEFAULT 0 NOT NULL,
	"refund" numeric(18, 4) DEFAULT 0 NOT NULL,
	"account" text DEFAULT 'cash' NOT NULL,
	"cogs_back" numeric(18, 4) DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sale_returns_doc_no_unique" UNIQUE("doc_no")
);
--> statement-breakpoint
CREATE TABLE "sales" (
	"id" serial PRIMARY KEY NOT NULL,
	"doc_no" text NOT NULL,
	"idem_key" text,
	"customer_id" integer,
	"date" date NOT NULL,
	"subtotal" numeric(18, 4) DEFAULT 0 NOT NULL,
	"discount" numeric(18, 4) DEFAULT 0 NOT NULL,
	"total" numeric(18, 4) DEFAULT 0 NOT NULL,
	"paid" numeric(18, 4) DEFAULT 0 NOT NULL,
	"method" text DEFAULT 'cash' NOT NULL,
	"pay_account" text DEFAULT 'cash' NOT NULL,
	"cogs" numeric(18, 4) DEFAULT 0 NOT NULL,
	"profit" numeric(18, 4) DEFAULT 0 NOT NULL,
	"returned_total" numeric(18, 4) DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_by" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sales_doc_no_unique" UNIQUE("doc_no"),
	CONSTRAINT "sales_idem_key_unique" UNIQUE("idem_key")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shipment_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"shipment_id" integer NOT NULL,
	"status" text NOT NULL,
	"note" text,
	"user_name" text,
	"at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shipments" (
	"id" serial PRIMARY KEY NOT NULL,
	"no" text NOT NULL,
	"country" text,
	"supplier_id" integer,
	"purchase_date" date,
	"ship_date" date,
	"arrive_date" date,
	"status" text DEFAULT 'registered' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shipments_no_unique" UNIQUE("no")
);
--> statement-breakpoint
CREATE TABLE "split_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"set_id" integer NOT NULL,
	"kind" text NOT NULL,
	"partner_id" integer,
	"label" text NOT NULL,
	"percent" numeric(18, 3) DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "split_sets" (
	"id" serial PRIMARY KEY NOT NULL,
	"effective_from" date NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stock_movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"warehouse_id" integer NOT NULL,
	"product_id" integer NOT NULL,
	"lot_id" integer,
	"type" text NOT NULL,
	"qty" numeric(18, 3) DEFAULT 0 NOT NULL,
	"unit_cost" numeric(18, 4) DEFAULT 0 NOT NULL,
	"reason" text,
	"ref_type" text,
	"ref_id" integer,
	"user_name" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'viewer' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "warehouses" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"location" text,
	"is_main" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "consumptions" ADD CONSTRAINT "consumptions_lot_id_purchase_items_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."purchase_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "distribution_items" ADD CONSTRAINT "distribution_items_dist_id_distributions_id_fk" FOREIGN KEY ("dist_id") REFERENCES "public"."distributions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "distribution_items" ADD CONSTRAINT "distribution_items_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "distributions" ADD CONSTRAINT "distributions_set_id_split_sets_id_fk" FOREIGN KEY ("set_id") REFERENCES "public"."split_sets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_currency_currencies_code_fk" FOREIGN KEY ("currency") REFERENCES "public"."currencies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_tx" ADD CONSTRAINT "exchange_tx_exchanger_id_parties_id_fk" FOREIGN KEY ("exchanger_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_tx" ADD CONSTRAINT "exchange_tx_supplier_id_parties_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exchange_tx" ADD CONSTRAINT "exchange_tx_purchase_id_purchases_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "public"."purchases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_allocs" ADD CONSTRAINT "expense_allocs_expense_id_expenses_id_fk" FOREIGN KEY ("expense_id") REFERENCES "public"."expenses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expense_allocs" ADD CONSTRAINT "expense_allocs_item_id_purchase_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."purchase_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_purchase_id_purchases_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "public"."purchases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_vendor_id_parties_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_items" ADD CONSTRAINT "export_items_export_id_export_orders_id_fk" FOREIGN KEY ("export_id") REFERENCES "public"."export_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_items" ADD CONSTRAINT "export_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_orders" ADD CONSTRAINT "export_orders_buyer_id_parties_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_return_items" ADD CONSTRAINT "export_return_items_return_id_export_returns_id_fk" FOREIGN KEY ("return_id") REFERENCES "public"."export_returns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_return_items" ADD CONSTRAINT "export_return_items_export_item_id_export_items_id_fk" FOREIGN KEY ("export_item_id") REFERENCES "public"."export_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_returns" ADD CONSTRAINT "export_returns_export_id_export_orders_id_fk" FOREIGN KEY ("export_id") REFERENCES "public"."export_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "freight_rates" ADD CONSTRAINT "freight_rates_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_entry_id_journal_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."journal_entries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journal_lines" ADD CONSTRAINT "journal_lines_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partner_tx" ADD CONSTRAINT "partner_tx_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_party_id_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_export_id_export_orders_id_fk" FOREIGN KEY ("export_id") REFERENCES "public"."export_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_purchase_id_purchases_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "public"."purchases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_supplier_id_parties_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_exchanger_id_parties_id_fk" FOREIGN KEY ("exchanger_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_return_items" ADD CONSTRAINT "sale_return_items_return_id_sale_returns_id_fk" FOREIGN KEY ("return_id") REFERENCES "public"."sale_returns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_return_items" ADD CONSTRAINT "sale_return_items_sale_item_id_sale_items_id_fk" FOREIGN KEY ("sale_item_id") REFERENCES "public"."sale_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sale_returns" ADD CONSTRAINT "sale_returns_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_customer_id_parties_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipment_history" ADD CONSTRAINT "shipment_history_shipment_id_shipments_id_fk" FOREIGN KEY ("shipment_id") REFERENCES "public"."shipments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_supplier_id_parties_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."parties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "split_items" ADD CONSTRAINT "split_items_set_id_split_sets_id_fk" FOREIGN KEY ("set_id") REFERENCES "public"."split_sets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "split_items" ADD CONSTRAINT "split_items_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_warehouse_id_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."warehouses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_lot_id_purchase_items_id_fk" FOREIGN KEY ("lot_id") REFERENCES "public"."purchase_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "je_ref_idx" ON "journal_entries" USING btree ("ref_type","ref_id");--> statement-breakpoint
CREATE INDEX "jl_acc_idx" ON "journal_lines" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "jl_party_idx" ON "journal_lines" USING btree ("party_id");--> statement-breakpoint
CREATE INDEX "parties_type_idx" ON "parties" USING btree ("type");--> statement-breakpoint
CREATE INDEX "lots_product_idx" ON "purchase_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "mov_product_idx" ON "stock_movements" USING btree ("product_id");