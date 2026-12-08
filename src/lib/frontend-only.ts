import type { User } from "./server";

/** UI preview on Vercel/host without PostgreSQL (no DATABASE_URL). Set FRONTEND_ONLY=0 to force DB even if URL is missing. */
export function isFrontendOnly(): boolean {
  if (process.env.FRONTEND_ONLY === "0") return false;
  if (process.env.FRONTEND_ONLY === "1") return true;
  return !process.env.DATABASE_URL?.trim();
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