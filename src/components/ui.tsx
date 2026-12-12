"use client";

import { ChevronLeft, ChevronRight, Loader2, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "dark";
export function Button({
  variant = "primary", size = "md", icon: Icon, className, children, loading, ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md"; icon?: LucideIcon; loading?: boolean }) {
  const v: Record<BtnVariant, string> = {
    primary: "bg-amber-500 text-amber-950 hover:bg-amber-400 shadow-sm shadow-amber-500/20",
    dark: "bg-stone-900 text-stone-50 hover:bg-stone-800",
    secondary: "bg-surface text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50 hover:ring-stone-300",
    ghost: "text-stone-600 hover:bg-stone-100",
    danger: "bg-red-500 text-white hover:bg-red-400",
  };
  return (
    <button
      {...p}
      disabled={p.disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap",
        size === "sm" ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm",
        v[variant], className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : Icon && <Icon className={size === "sm" ? "size-3.5" : "size-4"} />}
      {children}
    </button>
  );
}

export function Card({ className, children, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cn("rounded-2xl bg-surface ring-1 ring-stone-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:ring-stone-200 dark:shadow-none", className)}>{children}</div>;
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
      <div>
        <h3 className="font-semibold text-stone-900">{title}</h3>
        {subtitle && <p className="text-xs text-stone-500 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const TONES = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/25",
  blue: "bg-sky-50 text-sky-700 ring-sky-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/20",
  gray: "bg-stone-100 text-stone-600 ring-stone-500/20",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/20",
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = "gray", children, dot = true }: { tone?: Tone; children: React.ReactNode; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap", TONES[tone])}>
      {dot && <span className="size-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}

const STATUS_TONE: Record<string, Tone> = {
  Completed: "green", Paid: "green", Closed: "gray", Available: "green", Active: "green",
  "In Progress": "blue", "On Trip": "blue", Open: "blue", "Partially Paid": "amber",
  Pending: "amber", Maintenance: "red", Cancelled: "red", Overdue: "red", "On Leave": "gray",
  Advance: "violet", Payment: "green",
};
export const StatusBadge = ({ status }: { status: string }) => <Badge tone={STATUS_TONE[status] ?? "gray"}>{status}</Badge>;

/** Shown in place of add buttons when the role can only view a module. */
export function ViewOnly() {
  return (
    <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-stone-100 px-3 text-xs font-medium text-stone-600 ring-1 ring-stone-200" title="Your role can view this page but not change it">
      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
      View only
    </span>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">{title}</h1>
        {description && <p className="text-sm text-stone-500 mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label, value, icon: Icon, hint,
}: { label: string; value: React.ReactNode; icon: LucideIcon; hint?: React.ReactNode; tone?: "amber" | "green" | "blue" | "red" | "stone" | "violet" }) {
  // `tone` is accepted for compatibility; all stat icons share one neutral style
  const t = "bg-stone-100 text-stone-600 ring-1 ring-stone-200/70";
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-stone-500">{label}</p>
          <p className="mt-2 text-xl sm:text-2xl font-semibold tracking-tight text-stone-900 tabular-nums truncate">{value}</p>
        </div>
        <span className={cn("hidden sm:grid size-10 shrink-0 place-items-center rounded-xl", t)}><Icon className="size-5" /></span>
      </div>
      {hint && <div className="mt-3 text-xs text-stone-500">{hint}</div>}
    </Card>
  );
}

export function SearchInput({ value, onChange, placeholder = "Search…", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-lg bg-surface pl-9 pr-3 text-sm ring-1 ring-stone-200 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
      />
    </div>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: React.ReactNode; hint?: string; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-xs font-medium text-stone-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-stone-400">{hint}</span>}
    </label>
  );
}

const inputCls = "h-10 w-full rounded-lg bg-surface px-3 text-sm text-stone-900 ring-1 ring-stone-200 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:bg-stone-50 disabled:text-stone-500";
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cn(inputCls, p.className)} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cn(inputCls, "pr-8", p.className)} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cn(inputCls, "h-auto py-2 min-h-20", p.className)} />;

export function Modal({
  open, onClose, title, subtitle, children, footer, size = "md",
}: { open: boolean; onClose: () => void; title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; size?: "md" | "lg" | "xl" }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open) return null;
  const w = { md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 no-print-backdrop">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px] animate-fade" onClick={onClose} />
      <div className={cn("relative w-full flex flex-col max-h-[92vh] rounded-t-2xl sm:rounded-2xl bg-surface shadow-2xl animate-pop", w)}>
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-stone-900">{title}</h2>
            {subtitle && <p className="text-xs text-stone-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer" aria-label="Close"><X className="size-4" /></button>
        </div>
        <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-stone-100 px-4 py-3 sm:px-6 sm:py-4 bg-stone-50/60 sm:rounded-b-2xl pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
  align?: "right" | "left";
  /** Set false to hide this column in the phone card layout. */
  mobile?: boolean;
  /** Span the full card width in the phone layout (for long values like routes). */
  wide?: boolean;
}

export function DataTable<T>({
  columns, rows: allRows, rowKey, onRowClick, empty = "No records found", footer, pageSize = 12,
}: { columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; onRowClick?: (r: T) => void; empty?: string; footer?: React.ReactNode; pageSize?: number }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(allRows.length / pageSize));
  const p = Math.min(page, pages - 1);
  const rows = allRows.slice(p * pageSize, (p + 1) * pageSize);
  // Phone layout: each row becomes a card — first column is the title, columns with an
  // empty header are actions, the rest are label/value pairs.
  const [titleCol, ...restCols] = columns;
  const actionCols = restCols.filter((c) => !c.header);
  const fieldCols = restCols.filter((c) => c.header && c.mobile !== false);
  return (
    <div>
    <div className="divide-y divide-stone-100 border-t border-stone-100 md:hidden">
      {rows.length === 0 && <p className="px-4 py-12 text-center text-sm text-stone-400">{empty}</p>}
      {rows.map((r) => (
        <div
          key={rowKey(r)}
          onClick={onRowClick ? () => onRowClick(r) : undefined}
          className={cn("px-4 py-3.5 active:bg-stone-50", onRowClick && "cursor-pointer")}
        >
          <div className="min-w-0 text-sm text-stone-800">{titleCol?.render(r)}</div>
          {fieldCols.length > 0 && (
            <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
              {fieldCols.map((c) => (
                <div key={c.key} className={cn("min-w-0", c.wide && "col-span-2")}>
                  <dt className="text-[10px] font-medium uppercase tracking-wider text-stone-400">{c.header}</dt>
                  <dd className="mt-0.5 min-w-0 break-words text-sm text-stone-700 [&_.max-w-48]:max-w-full [&_.max-w-56]:max-w-full">{c.render(r)}</dd>
                </div>
              ))}
            </dl>
          )}
          {actionCols.length > 0 && (
            <div className="mt-3 flex flex-wrap justify-end gap-2" onClick={(e) => e.stopPropagation()}>
              {actionCols.map((c) => <div key={c.key}>{c.render(r)}</div>)}
            </div>
          )}
        </div>
      ))}
    </div>
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-y border-stone-100 bg-stone-50/70">
            {columns.map((c) => (
              <th key={c.key} className={cn("px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 whitespace-nowrap", c.align === "right" ? "text-right" : "text-left")}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.length === 0 && (
            <tr><td colSpan={columns.length} className="px-4 py-14 text-center text-sm text-stone-400">{empty}</td></tr>
          )}
          {rows.map((r) => (
            <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={cn("transition-colors hover:bg-amber-50/40", onRowClick && "cursor-pointer")}>
              {columns.map((c) => (
                <td key={c.key} className={cn("px-4 py-3 text-stone-700 whitespace-nowrap", c.align === "right" && "text-right tabular-nums", c.className)}>{c.render(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer}
      </table>
    </div>
    {pages > 1 && (
      <div className="flex items-center justify-center gap-2 border-t border-stone-100 px-4 py-3 text-xs text-stone-500 sm:justify-between">
        <span className="hidden sm:inline">Showing <b className="text-stone-700">{p * pageSize + 1}–{Math.min((p + 1) * pageSize, allRows.length)}</b> of <b className="text-stone-700">{allRows.length}</b></span>
        <div className="flex items-center gap-1">
          <button onClick={() => setPage(p - 1)} disabled={p === 0} className="grid size-8 place-items-center rounded-lg ring-1 ring-stone-200 hover:bg-stone-50 disabled:opacity-40 cursor-pointer" aria-label="Previous page"><ChevronLeft className="size-4" /></button>
          <span className="px-2 tabular-nums">{p + 1} / {pages}</span>
          <button onClick={() => setPage(p + 1)} disabled={p >= pages - 1} className="grid size-8 place-items-center rounded-lg ring-1 ring-stone-200 hover:bg-stone-50 disabled:opacity-40 cursor-pointer" aria-label="Next page"><ChevronRight className="size-4" /></button>
        </div>
      </div>
    )}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl bg-stone-100 p-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-all cursor-pointer",
            value === t.value ? "bg-surface text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", value === t.value ? "bg-amber-100 text-amber-800" : "bg-stone-200 text-stone-600")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const palette = ["bg-amber-100 text-amber-800", "bg-sky-100 text-sky-800", "bg-emerald-100 text-emerald-800", "bg-violet-100 text-violet-800", "bg-rose-100 text-rose-800", "bg-stone-200 text-stone-700"];
  const idx = name.split("").reduce((s, ch) => s + ch.charCodeAt(0), 0) % palette.length;
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", palette[idx], className)}>{ini}</span>;
}

export function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wider text-stone-400">{label}</dt>
      <dd className="mt-1 text-sm text-stone-800">{value || "—"}</dd>
    </div>
  );
}

export function ProgressBar({ value, tone = "amber" }: { value: number; tone?: "amber" | "green" | "blue" }) {
  const c = { amber: "bg-amber-500", green: "bg-emerald-500", blue: "bg-sky-500" }[tone];
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
      <div className={cn("h-full rounded-full transition-all", c)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}
