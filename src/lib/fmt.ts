// Client-safe helpers: numbers, dates, constants, permissions
export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const r4 = (n: number) => Math.round((n + Number.EPSILON) * 10000) / 10000;

export function fmt(n: number | null | undefined, d = 2) {
  const v = Number(n ?? 0);
  if (!isFinite(v)) return "0";
  return v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: d });
}
export const today = () => new Date().toISOString().slice(0, 10);
export const monthStart = () => today().slice(0, 8) + "01";
export const yearStart = () => today().slice(0, 4) + "-01-01";

export const SHIPMENT_STATUSES = [
  "registered", "pending_ship", "shipped", "in_transit", "at_customs", "clearing", "delivered", "completed",
] as const;
export const EXPENSE_CATS = [
  "freight", "customs", "clearance", "loading", "exchange_fee", "storage", "admin", "other",
] as const;
export const UNITS = ["piece", "kg", "ton", "carton", "meter", "liter", "bag", "box"] as const;
export const PARTY_TYPES = ["customer", "supplier", "exchanger", "foreign_buyer", "other"] as const;
export const ROLES = ["admin", "accountant", "sales", "viewer"] as const;
export const LOCALES = ["fa", "ps", "en"] as const;
export type Lang = "fa" | "ps" | "en";

export type Mod =
  | "dashboard" | "products" | "purchases" | "exchange" | "shipments" | "warehouse" | "sales"
  | "parties" | "exports" | "expenses" | "accounting" | "partners" | "reports" | "settings" | "users";

const WRITE: Record<Mod, string[]> = {
  dashboard: [],
  products: ["admin", "accountant"],
  purchases: ["admin", "accountant"],
  exchange: ["admin", "accountant"],
  shipments: ["admin", "accountant"],
  warehouse: ["admin", "accountant"],
  sales: ["admin", "accountant", "sales"],
  parties: ["admin", "accountant", "sales"],
  exports: ["admin", "accountant"],
  expenses: ["admin", "accountant"],
  accounting: ["admin", "accountant"],
  partners: ["admin"],
  reports: [],
  settings: ["admin"],
  users: ["admin"],
};
const SALES_READ: Mod[] = ["dashboard", "products", "sales", "parties", "warehouse"];

export const canWrite = (role: string, mod: Mod) => WRITE[mod].includes(role);
export const canRead = (role: string, mod: Mod) => {
  if (role === "admin" || role === "accountant") return mod !== "users";
  if (role === "viewer") return mod !== "settings" && mod !== "users";
  if (role === "sales") return SALES_READ.includes(mod);
  return false;
};
