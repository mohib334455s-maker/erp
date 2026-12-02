import {
  pgTable, serial, text, integer, numeric, date, timestamp, boolean, index,
} from "drizzle-orm/pg-core";

const num = (n: string, scale = 4) =>
  numeric(n, { precision: 18, scale, mode: "number" }).notNull().default(0);
const dt = (n: string) => date(n, { mode: "string" });
const created = () => timestamp("created_at").notNull().defaultNow();

/* ───────── Users, sessions, audit, settings ───────── */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("viewer"), // admin | accountant | sales | viewer
  active: boolean("active").notNull().default(true),
  createdAt: created(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  expiresAt: timestamp("expires_at").notNull(),
});

export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  userName: text("user_name"),
  action: text("action").notNull(),
  entity: text("entity"),
  entityId: text("entity_id"),
  details: text("details"),
  createdAt: created(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

export const counters = pgTable("counters", {
  key: text("key").primaryKey(),
  value: integer("value").notNull().default(0),
});

/* ───────── Currencies & rates ───────── */
export const currencies = pgTable("currencies", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  symbol: text("symbol").notNull().default(""),
  isBase: boolean("is_base").notNull().default(false),
  active: boolean("active").notNull().default(true),
});

export const exchangeRates = pgTable("exchange_rates", {
  id: serial("id").primaryKey(),
  currency: text("currency").notNull().references(() => currencies.code),
  rate: num("rate", 6), // 1 unit of currency = rate AFN
  effectiveDate: dt("effective_date").notNull(),
  note: text("note"),
  createdAt: created(),
});

/* ───────── Parties, catalog ───────── */
export const parties = pgTable("parties", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(), // customer | supplier | exchanger | foreign_buyer | other
  name: text("name").notNull(),
  phone: text("phone"),
  address: text("address"),
  country: text("country"),
  notes: text("notes"),
  image: text("image"),
  creditLimit: num("credit_limit"), // AFN; 0 = no limit
  active: boolean("active").notNull().default(true),
  createdAt: created(),
}, (t) => [index("parties_type_idx").on(t.type)]);

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const warehouses = pgTable("warehouses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location"),
  isMain: boolean("is_main").notNull().default(false),
  active: boolean("active").notNull().default(true),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  categoryId: integer("category_id").references(() => categories.id),
  unit: text("unit").notNull().default("piece"),
  description: text("description"),
  image: text("image"),
  barcode: text("barcode"),
  sellPrice: num("sell_price"),
  minStock: num("min_stock", 3),
  active: boolean("active").notNull().default(true),
  createdAt: created(),
});

export const freightRates = pgTable("freight_rates", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id),
  rate: num("rate"), // AFN
  unit: text("unit").notNull().default("per_unit"), // per_unit | per_kg
  weightKg: num("weight_kg", 3), // kg per unit (used for per_kg)
  otherCost: num("other_cost"), // other fixed cost per unit, AFN
  effectiveFrom: dt("effective_from").notNull(),
  note: text("note"),
  createdAt: created(),
});

/* ───────── Shipments & purchases ───────── */
export const shipments = pgTable("shipments", {
  id: serial("id").primaryKey(),
  no: text("no").notNull().unique(),
  country: text("country"),
  supplierId: integer("supplier_id").references(() => parties.id),
  purchaseDate: dt("purchase_date"),
  shipDate: dt("ship_date"),
  arriveDate: dt("arrive_date"),
  status: text("status").notNull().default("registered"),
  notes: text("notes"),
  createdAt: created(),
});

export const shipmentHistory = pgTable("shipment_history", {
  id: serial("id").primaryKey(),
  shipmentId: integer("shipment_id").notNull().references(() => shipments.id),
  status: text("status").notNull(),
  note: text("note"),
  userName: text("user_name"),
  at: timestamp("at").notNull().defaultNow(),
});

export const purchases = pgTable("purchases", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  idemKey: text("idem_key").unique(),
  shipmentId: integer("shipment_id").notNull().references(() => shipments.id),
  supplierId: integer("supplier_id").notNull().references(() => parties.id),
  country: text("country"),
  date: dt("date").notNull(),
  currency: text("currency").notNull(),
  rate: num("rate", 6), // snapshot: foreign -> AFN
  totalForeign: num("total_foreign"),
  goodsAfn: num("goods_afn"),
  freightAfn: num("freight_afn"),
  otherAfn: num("other_afn"),
  feeAfn: num("fee_afn"),
  totalAfn: num("total_afn"), // landed
  exchangerId: integer("exchanger_id").references(() => parties.id),
  paidToExchangerAfn: num("paid_to_exchanger_afn"),
  remittedForeign: num("remitted_foreign"),
  remitDate: dt("remit_date"),
  remitReceiptNo: text("remit_receipt_no"),
  payAccount: text("pay_account").notNull().default("cash"),
  paymentStatus: text("payment_status").notNull().default("unpaid"),
  shippingStatus: text("shipping_status").notNull().default("not_shipped"),
  notes: text("notes"),
  status: text("status").notNull().default("active"), // active | cancelled
  createdBy: text("created_by"),
  createdAt: created(),
});

// each row is an independent cost LOT (never merged)
export const purchaseItems = pgTable("purchase_items", {
  id: serial("id").primaryKey(),
  purchaseId: integer("purchase_id").notNull().references(() => purchases.id),
  productId: integer("product_id").notNull().references(() => products.id),
  warehouseId: integer("warehouse_id").notNull().references(() => warehouses.id),
  qty: num("qty", 3),
  unitPriceForeign: num("unit_price_foreign"),
  unitPriceAfn: num("unit_price_afn"),
  goodsAfn: num("goods_afn"),
  freightRate: num("freight_rate"), // snapshot
  freightUnit: text("freight_unit").notNull().default("per_unit"),
  freightAfn: num("freight_afn"),
  otherAfn: num("other_afn"),
  feeShareAfn: num("fee_share_afn"),
  allocatedAfn: num("allocated_afn"), // later shipment costs
  totalCost: num("total_cost"),
  unitCost: num("unit_cost"),
  remainingQty: num("remaining_qty", 3),
  received: boolean("received").notNull().default(false),
  receivedAt: timestamp("received_at"),
}, (t) => [index("lots_product_idx").on(t.productId)]);

export const exchangeTx = pgTable("exchange_tx", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  idemKey: text("idem_key").unique(),
  date: dt("date").notNull(),
  exchangerId: integer("exchanger_id").notNull().references(() => parties.id),
  supplierId: integer("supplier_id").references(() => parties.id),
  purchaseId: integer("purchase_id").references(() => purchases.id),
  toCurrency: text("to_currency").notNull(),
  rate: num("rate", 6),
  paidAfn: num("paid_afn"),
  remittedForeign: num("remitted_foreign"),
  feeAfn: num("fee_afn"),
  differenceAfn: num("difference_afn"),
  receiptNo: text("receipt_no"),
  payAccount: text("pay_account").notNull().default("cash"),
  notes: text("notes"),
  status: text("status").notNull().default("active"),
  createdAt: created(),
});

/* ───────── Expenses ───────── */
export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  idemKey: text("idem_key").unique(),
  date: dt("date").notNull(),
  category: text("category").notNull(),
  scope: text("scope").notNull(), // shipment | general
  shipmentId: integer("shipment_id").references(() => shipments.id),
  purchaseId: integer("purchase_id").references(() => purchases.id),
  vendorId: integer("vendor_id").references(() => parties.id),
  description: text("description"),
  amount: num("amount"),
  paidAmount: num("paid_amount"),
  payAccount: text("pay_account").notNull().default("cash"),
  auto: boolean("auto").notNull().default(false),
  status: text("status").notNull().default("active"),
  createdBy: text("created_by"),
  createdAt: created(),
});

export const expenseAllocs = pgTable("expense_allocs", {
  id: serial("id").primaryKey(),
  expenseId: integer("expense_id").notNull().references(() => expenses.id),
  itemId: integer("item_id").notNull().references(() => purchaseItems.id),
  amount: num("amount"),
});

/* ───────── Sales ───────── */
export const sales = pgTable("sales", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  idemKey: text("idem_key").unique(),
  customerId: integer("customer_id").references(() => parties.id),
  date: dt("date").notNull(),
  subtotal: num("subtotal"),
  discount: num("discount"),
  total: num("total"),
  paid: num("paid"),
  method: text("method").notNull().default("cash"),
  payAccount: text("pay_account").notNull().default("cash"),
  cogs: num("cogs"),
  profit: num("profit"),
  returnedTotal: num("returned_total"),
  status: text("status").notNull().default("active"),
  notes: text("notes"),
  createdBy: text("created_by"),
  createdAt: created(),
});

export const saleItems = pgTable("sale_items", {
  id: serial("id").primaryKey(),
  saleId: integer("sale_id").notNull().references(() => sales.id),
  productId: integer("product_id").notNull().references(() => products.id),
  qty: num("qty", 3),
  unitPrice: num("unit_price"),
  lineTotal: num("line_total"),
  cogs: num("cogs"),
  returnedQty: num("returned_qty", 3),
});

// FIFO trace: which lots were consumed by which sale/export line
export const consumptions = pgTable("consumptions", {
  id: serial("id").primaryKey(),
  refType: text("ref_type").notNull(), // sale | export
  itemId: integer("item_id").notNull(),
  lotId: integer("lot_id").notNull().references(() => purchaseItems.id),
  productId: integer("product_id").notNull(),
  qty: num("qty", 3),
  unitCost: num("unit_cost"),
  returnedQty: num("returned_qty", 3),
});

export const saleReturns = pgTable("sale_returns", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  saleId: integer("sale_id").notNull().references(() => sales.id),
  date: dt("date").notNull(),
  reason: text("reason"),
  amount: num("amount"),
  refund: num("refund"),
  account: text("account").notNull().default("cash"),
  cogsBack: num("cogs_back"),
  createdAt: created(),
});

export const saleReturnItems = pgTable("sale_return_items", {
  id: serial("id").primaryKey(),
  returnId: integer("return_id").notNull().references(() => saleReturns.id),
  saleItemId: integer("sale_item_id").notNull().references(() => saleItems.id),
  qty: num("qty", 3),
  amount: num("amount"),
});

/* ───────── Exports ───────── */
export const exportOrders = pgTable("export_orders", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  idemKey: text("idem_key").unique(),
  date: dt("date").notNull(),
  country: text("country"),
  buyerId: integer("buyer_id").notNull().references(() => parties.id),
  currency: text("currency").notNull(),
  rate: num("rate", 6),
  totalForeign: num("total_foreign"),
  totalAfn: num("total_afn"),
  receivedAfn: num("received_afn"),
  transportCostAfn: num("transport_cost_afn"),
  otherCostAfn: num("other_cost_afn"),
  payAccount: text("pay_account").notNull().default("cash"),
  shippingStatus: text("shipping_status").notNull().default("preparing"),
  docsNote: text("docs_note"),
  cogs: num("cogs"),
  profit: num("profit"),
  returnedTotal: num("returned_total"),
  status: text("status").notNull().default("active"),
  notes: text("notes"),
  createdBy: text("created_by"),
  createdAt: created(),
});

export const exportItems = pgTable("export_items", {
  id: serial("id").primaryKey(),
  exportId: integer("export_id").notNull().references(() => exportOrders.id),
  productId: integer("product_id").notNull().references(() => products.id),
  qty: num("qty", 3),
  unitPriceForeign: num("unit_price_foreign"),
  lineForeign: num("line_foreign"),
  cogs: num("cogs"),
  returnedQty: num("returned_qty", 3),
});

export const exportReturns = pgTable("export_returns", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  exportId: integer("export_id").notNull().references(() => exportOrders.id),
  date: dt("date").notNull(),
  reason: text("reason"),
  amount: num("amount"),
  refund: num("refund"),
  account: text("account").notNull().default("cash"),
  cogsBack: num("cogs_back"),
  createdAt: created(),
});

export const exportReturnItems = pgTable("export_return_items", {
  id: serial("id").primaryKey(),
  returnId: integer("return_id").notNull().references(() => exportReturns.id),
  exportItemId: integer("export_item_id").notNull().references(() => exportItems.id),
  qty: num("qty", 3),
  amount: num("amount"),
});

/* ───────── Stock ───────── */
export const stockMovements = pgTable("stock_movements", {
  id: serial("id").primaryKey(),
  date: dt("date").notNull(),
  warehouseId: integer("warehouse_id").notNull().references(() => warehouses.id),
  productId: integer("product_id").notNull().references(() => products.id),
  lotId: integer("lot_id").references(() => purchaseItems.id),
  type: text("type").notNull(), // in | out | return | adjust_in | adjust_out | cancel
  qty: num("qty", 3), // signed
  unitCost: num("unit_cost"),
  reason: text("reason"),
  refType: text("ref_type"),
  refId: integer("ref_id"),
  userName: text("user_name"),
  createdAt: created(),
}, (t) => [index("mov_product_idx").on(t.productId)]);

/* ───────── Accounting ───────── */
export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  nameEn: text("name_en").notNull(),
  type: text("type").notNull(), // asset | liability | equity | revenue | expense
});

export const journalEntries = pgTable("journal_entries", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  date: dt("date").notNull(),
  memo: text("memo"),
  refType: text("ref_type").notNull(),
  refId: integer("ref_id").notNull(),
  reversed: boolean("reversed").notNull().default(false),
  reversalOf: integer("reversal_of"),
  createdBy: text("created_by"),
  createdAt: created(),
}, (t) => [index("je_ref_idx").on(t.refType, t.refId)]);

export const journalLines = pgTable("journal_lines", {
  id: serial("id").primaryKey(),
  entryId: integer("entry_id").notNull().references(() => journalEntries.id),
  accountId: integer("account_id").notNull().references(() => accounts.id),
  partyId: integer("party_id"),
  partnerId: integer("partner_id"),
  debit: num("debit"),
  credit: num("credit"),
}, (t) => [index("jl_acc_idx").on(t.accountId), index("jl_party_idx").on(t.partyId)]);

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  idemKey: text("idem_key").unique(),
  date: dt("date").notNull(),
  kind: text("kind").notNull(), // receipt | payment
  partyId: integer("party_id").notNull().references(() => parties.id),
  amount: num("amount"),
  account: text("account").notNull().default("cash"),
  saleId: integer("sale_id").references(() => sales.id),
  exportId: integer("export_id").references(() => exportOrders.id),
  method: text("method"),
  note: text("note"),
  status: text("status").notNull().default("active"),
  createdBy: text("created_by"),
  createdAt: created(),
});

/* ───────── Partners & profit sharing ───────── */
export const partners = pgTable("partners", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone"),
  active: boolean("active").notNull().default(true),
  createdAt: created(),
});

export const partnerTx = pgTable("partner_tx", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  idemKey: text("idem_key").unique(),
  date: dt("date").notNull(),
  partnerId: integer("partner_id").references(() => partners.id),
  kind: text("kind").notNull(), // capital_in | drawing | share_payment | charity_payment
  amount: num("amount"),
  account: text("account").notNull().default("cash"),
  note: text("note"),
  status: text("status").notNull().default("active"),
  createdAt: created(),
});

export const splitSets = pgTable("split_sets", {
  id: serial("id").primaryKey(),
  effectiveFrom: dt("effective_from").notNull(),
  note: text("note"),
  createdAt: created(),
});

export const splitItems = pgTable("split_items", {
  id: serial("id").primaryKey(),
  setId: integer("set_id").notNull().references(() => splitSets.id),
  kind: text("kind").notNull(), // partner | capital | expense | charity
  partnerId: integer("partner_id").references(() => partners.id),
  label: text("label").notNull(),
  percent: num("percent", 3),
});

export const distributions = pgTable("distributions", {
  id: serial("id").primaryKey(),
  docNo: text("doc_no").notNull().unique(),
  date: dt("date").notNull(),
  periodFrom: dt("period_from").notNull(),
  periodTo: dt("period_to").notNull(),
  netProfit: num("net_profit"),
  amount: num("amount"),
  setId: integer("set_id").references(() => splitSets.id),
  status: text("status").notNull().default("final"),
  note: text("note"),
  createdAt: created(),
});

export const distributionItems = pgTable("distribution_items", {
  id: serial("id").primaryKey(),
  distId: integer("dist_id").notNull().references(() => distributions.id),
  kind: text("kind").notNull(),
  partnerId: integer("partner_id").references(() => partners.id),
  label: text("label").notNull(),
  percent: num("percent", 3),
  amount: num("amount"),
});
