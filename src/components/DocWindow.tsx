"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { X } from "lucide-react";

export default function DocWindow({ title, closeHref, children }: { title: string; closeHref: string; children: ReactNode }) {
  return (
    <div className="no-print fixed inset-0 z-50 flex items-stretch justify-center bg-black/50 md:items-center md:p-6">
      <Link href={closeHref} className="absolute inset-0" aria-label="close" />
      <div className="doc-window relative flex max-h-[100dvh] w-full flex-col overflow-hidden shadow-2xl md:max-h-[92dvh] md:max-w-5xl md:rounded-xl md:border">
        <div className="window-bar flex items-center justify-between gap-3 px-4 py-3 md:px-5">
          <h2 className="text-base font-bold text-[var(--app-ink)]">{title}</h2>
          <Link href={closeHref} className="btn btn-sm"><X size={16} /></Link>
        </div>
        <div className="overflow-y-auto px-4 py-4 md:px-6 md:py-5">{children}</div>
      </div>
    </div>
  );
}
