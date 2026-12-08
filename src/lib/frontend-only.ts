import type { User } from "./server";
import { resolveDatabaseUrl } from "./database-url";

/** UI preview without Postgres. Set FRONTEND_ONLY=0 to require DB; =1 to force preview. */
export function isFrontendOnly(): boolean {
  if (process.env.FRONTEND_ONLY === "0") return false;
  if (process.env.FRONTEND_ONLY === "1") return true;
  return !resolveDatabaseUrl();
}

export const PREVIEW_USER: User = {
  id: 0,
  username: "preview",
  name: "پیش‌نمایش",
  role: "admin",
};

export const PREVIEW_SETTINGS: Record<string, string> = {
  bizName: "TradeERP",
  invoiceFooter: "",
  lastBackup: "",
  date_calendar: "gregorian",
};