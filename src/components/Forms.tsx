"use client";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { useT } from "./Lang";
import { errText } from "./ui";
import { today } from "@/lib/fmt";
import type { Res } from "@/lib/server";

export type Opt = { value: string | number; label: string };
export type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "select" | "textarea" | "password" | "image" | "checkbox";
  options?: Opt[];
  required?: boolean;
  def?: string | number | boolean;
  placeholder?: string;
  span?: 1 | 2;
  step?: string;
  hint?: string;
  blank?: boolean; // select: allow empty option
};

export const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()) + Math.random());

export function initial(fields: Field[]) {
  const o: Record<string, any> = {};
  for (const f of fields) {
    o[f.name] = f.def === "today" ? today() : f.def ?? (f.type === "checkbox" ? false : f.type === "select" && !f.blank && f.options?.length ? f.options[0].value : "");
  }
  return o;
}

export function Input({ f, value, onChange }: { f: Field; value: any; onChange: (v: any) => void }) {
  const t = useT();
  const common = { className: "input", required: f.required, placeholder: f.placeholder } as const;
  if (f.type === "select")
    return (
      <select {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {(f.blank || !f.options?.length) && <option value="">{t("common.select")}</option>}
        {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  if (f.type === "textarea") return <textarea {...common} rows={3} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
  if (f.type === "checkbox")
    return <input type="checkbox" className="h-5 w-5 accent-sky-600" checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
  if (f.type === "image")
    return (
      <div className="flex items-center gap-3">
        {value && /* eslint-disable-next-line @next/next/no-img-element */ <img src={value} alt="" className="h-12 w-12 rounded-lg border border-line object-cover" />}
        <input
          type="file" accept="image/*" className="text-xs"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const img = new Image();
            img.onload = () => {
              const max = 360, k = Math.min(1, max / Math.max(img.width, img.height));
              const c = document.createElement("canvas");
              c.width = img.width * k; c.height = img.height * k;
              c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
              onChange(c.toDataURL("image/jpeg", 0.75));
            };
            img.src = URL.createObjectURL(file);
          }}
        />
      </div>
    );
  return (
    <input
      {...common}
      type={f.type ?? "text"}
      step={f.type === "number" ? f.step ?? "any" : undefined}
      inputMode={f.type === "number" ? "decimal" : undefined}
      value={value ?? ""}
      onChange={(e) => onChange(f.type === "number" && e.target.value !== "" ? e.target.value : e.target.value)}
    />
  );
}

export function SimpleForm({
  fields, action, submitLabel, onDone, extra, redirect, resetOnSuccess = true,
}: {
  fields: Field[];
  action: (v: any) => Promise<Res<any>>;
  submitLabel?: string;
  onDone?: () => void;
  extra?: Record<string, unknown>;
  redirect?: string; // e.g. /purchases/{id}
  resetOnSuccess?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const [vals, setVals] = useState(() => initial(fields));
  const key = useRef(uid());
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();

  return (
    <form
      className="grid grid-cols-1 gap-3 md:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setErr("");
        start(async () => {
          const r = await action({ ...vals, ...extra, idemKey: key.current });
          if (!r.ok) return setErr(errText(t, r));
          key.current = uid();
          if (resetOnSuccess) setVals(initial(fields));
          if (redirect) router.push(redirect.replace("{id}", String((r.data as any)?.id ?? "")));
          else router.refresh();
          onDone?.();
        });
      }}
    >
      {fields.map((f) => (
        <div key={f.name} className={f.span === 2 || f.type === "textarea" || f.type === "image" ? "md:col-span-2" : ""}>
          <label className="label">{f.label}{f.required && <span className="text-red-500"> *</span>}</label>
          <Input f={f} value={vals[f.name]} onChange={(v) => setVals((p) => ({ ...p, [f.name]: v }))} />
        </div>
      ))}
      {err && <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 md:col-span-2">{err}</div>}
      <div className="md:col-span-2">
        <button className="btn btn-primary w-full md:w-auto" disabled={pending}>{pending ? "…" : submitLabel ?? t("common.save")}</button>
      </div>
    </form>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center md:p-6" onClick={onClose}>
      <div className={`doc-window flex max-h-[100dvh] w-full flex-col overflow-hidden shadow-2xl md:max-h-[92dvh] md:rounded-xl ${wide ? "md:max-w-5xl" : "md:max-w-2xl"}`} onClick={(e) => e.stopPropagation()}>
        <div className="window-bar flex items-center justify-between gap-3 px-4 py-3 md:px-5">
          <h3 className="text-base font-bold text-[var(--app-ink)]">{title}</h3>
          <button className="btn btn-sm" onClick={onClose} aria-label="close"><X size={16} /></button>
        </div>
        <div className="overflow-y-auto p-4 md:p-5">{children}</div>
      </div>
    </div>
  );
}

export function FormModal({
  label, title, variant = "primary", small, icon, autoOpen, ...form
}: {
  label: string; title?: string; variant?: "primary" | "plain" | "teal"; small?: boolean; icon?: ReactNode; autoOpen?: boolean;
  fields: Field[]; action: (v: any) => Promise<Res<any>>; submitLabel?: string; extra?: Record<string, unknown>; redirect?: string;
  resetOnSuccess?: boolean;
}) {
  const [open, setOpen] = useState(!!autoOpen);
  return (
    <>
      <button className={`btn no-print ${variant === "primary" ? "btn-primary" : variant === "teal" ? "btn-teal" : ""} ${small ? "btn-sm" : ""}`} onClick={() => setOpen(true)}>
        {icon ?? <Plus size={16} />} {label}
      </button>
      {open && (
        <Modal title={title ?? label} onClose={() => setOpen(false)}>
          <SimpleForm {...form} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}
