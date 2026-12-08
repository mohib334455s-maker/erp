import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/vazirmatn";
import "./globals.css";
import { getLang, getSettings } from "@/lib/server";
import { isFrontendOnly, PREVIEW_SETTINGS } from "@/lib/frontend-only";
import { normalizeCalendar } from "@/lib/dates";
import { DICT } from "@/lib/dict";
import { LangProvider } from "@/components/Lang";
import PWARegister from "@/components/PWARegister";

export const metadata: Metadata = {
  title: "TradeERP — مدیریت تجارت",
  description: "Import / export trade management system",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/brand-emblem.png", apple: "/brand-emblem.png" },
};
export const viewport: Viewport = { themeColor: "#0ea5e9", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = await getLang();
  const st = isFrontendOnly() ? PREVIEW_SETTINGS : await getSettings();
  const dateCalendar = normalizeCalendar(st.date_calendar);
  const i = lang === "en" ? 2 : lang === "ps" ? 1 : 0;
  const dict = Object.fromEntries(Object.entries(DICT).map(([k, v]) => [k, v[i] ?? v[0]]));
  const htmlLang = lang === "fa" ? "fa-AF" : lang === "ps" ? "ps-AF" : "en";
  return (
    <html lang={htmlLang} dir={lang === "en" ? "ltr" : "rtl"}>
      <body>
        <LangProvider lang={lang} dict={dict} dateCalendar={dateCalendar}>
          {children}
        </LangProvider>
        <PWARegister />
      </body>
    </html>
  );
}
