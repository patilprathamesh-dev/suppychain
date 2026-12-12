"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, BarChart3, Bell, Boxes, CheckCircle2, ChevronDown, CircleAlert, FileText, Info, LayoutDashboard,
  LogOut, Menu, Moon, Mountain, Sun, RotateCcw, Route, Search, ShieldCheck, Truck, UserRound, Users, Wallet, X, ClipboardList,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ACCESS, type Module, useLookups, useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { cn, daysBetween, formatDate, formatINR, orderTotal, paidFor, TODAY } from "@/lib/utils";
import { Avatar, Button } from "./ui";

const NAV: { group: string; items: { href: string; label: string; icon: LucideIcon; module: Module }[] }[] = [
  { group: "Overview", items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" }] },
  {
    group: "Operations",
    items: [
      { href: "/orders", label: "Orders", icon: ClipboardList, module: "orders" },
      { href: "/trips", label: "Trips", icon: Route, module: "trips" },
      { href: "/vehicles", label: "Vehicles", icon: Truck, module: "vehicles" },
      { href: "/drivers", label: "Drivers", icon: UserRound, module: "drivers" },
    ],
  },
  {
    group: "Masters",
    items: [
      { href: "/customers", label: "Customers", icon: Users, module: "customers" },
      { href: "/materials", label: "Materials", icon: Boxes, module: "materials" },
    ],
  },
  {
    group: "Finance",
    items: [
      { href: "/payments", label: "Payments", icon: Wallet, module: "payments" },
      { href: "/invoices", label: "Invoices", icon: FileText, module: "invoices" },
    ],
  },
  {
    group: "Insights",
    items: [
      { href: "/reports", label: "Reports", icon: BarChart3, module: "reports" },
      { href: "/activity", label: "Activity Log", icon: Activity, module: "activity" },
    ],
  },
];

export const ALL_NAV = NAV.flatMap((g) => g.items);

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-amber-500 shadow-sm">
        <Mountain className="size-5 text-white" strokeWidth={2.4} />
      </span>
      <div className="leading-tight">
        <p className={cn("text-[15px] font-bold tracking-tight", light ? "text-white" : "text-stone-900")}>SupplyFlow</p>
        <p className={cn("text-[10px] font-medium uppercase tracking-[0.14em]", light ? "text-stone-400" : "text-stone-500")}>Sand · Crush · Soil</p>
      </div>
    </div>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useStore();
  const dark = theme === "dark";
  return (
    <button
      onClick={toggleTheme}
      className={cn("grid size-10 place-items-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-800 transition-colors cursor-pointer", className)}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  );
}

function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { user, can, logout } = useStore();
  const router = useRouter();
  return (
    <>
      {open && <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden animate-fade" onClick={onClose} />}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-stone-200 bg-surface transition-transform lg:translate-x-0 no-print",
        open ? "translate-x-0 shadow-2xl lg:shadow-none" : "-translate-x-full",
      )}>
        <div className="flex h-16 items-center justify-between border-b border-stone-100 px-5">
          <Logo />
          <button className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 lg:hidden" onClick={onClose} aria-label="Close menu"><X className="size-5" /></button>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV.map((g) => {
            const items = g.items.filter((i) => can(i.module));
            if (!items.length) return null;
            return (
              <div key={g.group}>
                <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">{g.group}</p>
                <div className="space-y-0.5">
                  {items.map((i) => {
                    const active = pathname.startsWith(i.href);
                    return (
                      <Link
                        key={i.href}
                        href={i.href}
                        onClick={onClose}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          active ? "bg-amber-50 text-amber-800" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
                        )}
                      >
                        {active && <span className="absolute -left-3 top-1.5 bottom-1.5 w-1 rounded-r-full bg-amber-500" />}
                        <i.icon className={cn("size-[18px]", active ? "text-amber-600" : "text-stone-400 group-hover:text-stone-600")} />
                        {i.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
        {user && (
          <div className="border-t border-stone-100 p-3">
            <div className="flex items-center gap-3 rounded-xl bg-stone-50 p-2.5 ring-1 ring-stone-100">
              <Avatar name={user.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-stone-800">{user.name}</p>
                <p className="flex items-center gap-1 text-[11px] text-stone-500"><ShieldCheck className="size-3" />{user.role}</p>
              </div>
              <button
                onClick={() => { logout(); router.replace("/"); }}
                className="rounded-lg p-2 text-stone-400 hover:bg-stone-200/60 hover:text-stone-800 cursor-pointer"
                title="Sign out"
                aria-label="Sign out"
              ><LogOut className="size-4" /></button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}

function GlobalSearch() {
  const { db } = useStore();
  const L = useLookups();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false); // full-width search bar on phones
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const r: { label: string; sub: string; href: string; kind: string }[] = [];
    db.customers.filter((c) => (c.name + c.mobile + c.contactPerson).toLowerCase().includes(s)).slice(0, 4)
      .forEach((c) => r.push({ label: c.name, sub: c.mobile, href: `/customers?q=${encodeURIComponent(c.name)}`, kind: "Customer" }));
    db.orders.filter((o) => (o.orderNo + (L.customer[o.customerId]?.name ?? "")).toLowerCase().includes(s)).slice(0, 4)
      .forEach((o) => r.push({ label: o.orderNo, sub: `${L.customer[o.customerId]?.name} · ${formatINR(orderTotal(o))}`, href: `/orders?q=${o.orderNo}`, kind: "Order" }));
    db.vehicles.filter((v) => v.number.toLowerCase().replace(/\s/g, "").includes(s.replace(/\s/g, ""))).slice(0, 3)
      .forEach((v) => r.push({ label: v.number, sub: v.type, href: `/vehicles`, kind: "Vehicle" }));
    db.trips.filter((t) => (t.tripNo + t.loadingChallan + t.unloadingChallan).toLowerCase().includes(s)).slice(0, 3)
      .forEach((t) => r.push({ label: t.tripNo, sub: `${t.loadingChallan} → ${t.unloadingLocation}`, href: `/trips?q=${t.tripNo}`, kind: "Trip" }));
    return r;
  }, [q, db, L]);

  const close = () => { setOpen(false); setMobile(false); setQ(""); };
  return (
    <>
    {!mobile && (
      <button onClick={() => setMobile(true)} className="grid size-10 place-items-center rounded-xl text-stone-500 hover:bg-stone-100 md:hidden" aria-label="Search">
        <Search className="size-5" />
      </button>
    )}
    <div ref={ref} className={mobile ? "fixed inset-x-0 top-0 z-40 flex h-16 items-center gap-2 border-b border-stone-200 bg-surface px-4 animate-fade" : "relative hidden w-full max-w-md md:block"}>
      <div className="relative min-w-0 flex-1">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
        <input
          value={q}
          autoFocus={mobile}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search customers, orders, vehicles, challans…"
          className="h-10 w-full rounded-xl bg-stone-100 pl-9 pr-3 text-sm placeholder:text-stone-400 focus:bg-surface focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>
      {mobile && <button onClick={close} className="grid size-10 shrink-0 place-items-center rounded-xl text-stone-500 hover:bg-stone-100" aria-label="Close search"><X className="size-5" /></button>}
      {open && q.trim().length >= 2 && (
        <div className={cn("absolute z-50 overflow-hidden rounded-xl bg-surface shadow-xl ring-1 ring-stone-200 animate-pop", mobile ? "inset-x-3 top-16" : "left-0 right-0 top-12")}>
          {results.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-stone-400">No matches for “{q}”</p>
          ) : results.map((r, i) => (
            <button
              key={i}
              onClick={() => { router.push(r.href); close(); setTimeout(() => window.dispatchEvent(new Event("sf-query")), 50); }}
              className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-stone-50 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-stone-800">{r.label}</p>
                <p className="truncate text-xs text-stone-500">{r.sub}</p>
              </div>
              <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-500">{r.kind}</span>
            </button>
          ))}
        </div>
      )}
    </div>
    </>
  );
}

function Notifications() {
  const { db } = useStore();
  const L = useLookups();
  const [open, setOpen] = useState(false);
  const items = useMemo(() => {
    const out: { title: string; sub: string; tone: "red" | "amber" }[] = [];
    db.vehicles.forEach((v) => {
      const ins = daysBetween(TODAY, v.insuranceExpiry);
      const fit = daysBetween(TODAY, v.fitnessExpiry);
      if (ins <= 30) out.push({ title: `Insurance expiring · ${v.number}`, sub: `Due ${formatDate(v.insuranceExpiry)} (${ins} days)`, tone: ins <= 15 ? "red" : "amber" });
      if (fit <= 30) out.push({ title: `Fitness certificate due · ${v.number}`, sub: `Due ${formatDate(v.fitnessExpiry)} (${fit} days)`, tone: "amber" });
    });
    db.drivers.forEach((d) => {
      const days = daysBetween(TODAY, d.licenseExpiry);
      if (days <= 45) out.push({ title: `Licence renewal · ${d.name}`, sub: `Expires ${formatDate(d.licenseExpiry)}`, tone: "amber" });
    });
    db.invoices.forEach((inv) => {
      const o = L.order[inv.orderId];
      if (!o) return;
      const due = orderTotal(o) - paidFor(o.id, db.payments);
      if (due > 0 && inv.dueDate < TODAY) out.push({ title: `Overdue · ${inv.invoiceNo}`, sub: `${L.customer[o.customerId]?.name} owes ${formatINR(due)}`, tone: "red" });
    });
    return out;
  }, [db, L]);

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="relative grid size-10 place-items-center rounded-xl text-stone-500 hover:bg-stone-100 cursor-pointer" aria-label="Notifications">
        <Bell className="size-5" />
        {items.length > 0 && <span className="absolute right-1.5 top-1.5 grid min-w-4 h-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{items.length}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-12 z-50 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl bg-surface shadow-xl ring-1 ring-stone-200 animate-pop">
            <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
              <p className="text-sm font-semibold">Alerts</p>
              <span className="text-xs text-stone-400">{items.length} need attention</span>
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-stone-100">
              {items.map((n, i) => (
                <div key={i} className="flex gap-3 px-4 py-3">
                  <CircleAlert className={cn("mt-0.5 size-4 shrink-0", n.tone === "red" ? "text-red-500" : "text-amber-500")} />
                  <div>
                    <p className="text-sm font-medium text-stone-800">{n.title}</p>
                    <p className="text-xs text-stone-500">{n.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function RoleSwitcher() {
  const { user, switchRole, resetDemo } = useStore();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const roles: { role: Role; desc: string }[] = [
    { role: "Admin", desc: "Full access to all modules" },
    { role: "Operator", desc: "Orders, trips & loading updates" },
    { role: "Accountant", desc: "Invoices, payments & finance reports" },
  ];
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 hover:bg-stone-100 cursor-pointer">
        <Avatar name={user.name} />
        <div className="hidden text-left sm:block">
          <p className="text-sm font-medium leading-tight text-stone-800">{user.name}</p>
          <p className="text-[11px] text-stone-500">{user.role}</p>
        </div>
        <ChevronDown className="hidden size-4 text-stone-400 sm:block" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-12 z-50 w-72 overflow-hidden rounded-xl bg-surface shadow-xl ring-1 ring-stone-200 animate-pop">
            <p className="px-4 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">Demo · switch role</p>
            {roles.map((r) => (
              <button
                key={r.role}
                onClick={() => { switchRole(r.role); setOpen(false); }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-stone-50 cursor-pointer"
              >
                <ShieldCheck className={cn("size-4", user.role === r.role ? "text-amber-600" : "text-stone-300")} />
                <div className="flex-1">
                  <p className="text-sm font-medium text-stone-800">{r.role}</p>
                  <p className="text-xs text-stone-500">{r.desc} · {ACCESS[r.role].length} modules</p>
                </div>
                {user.role === r.role && <CheckCircle2 className="size-4 text-amber-600" />}
              </button>
            ))}
            <div className="border-t border-stone-100 p-2">
              <button onClick={() => { resetDemo(); setOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-stone-600 hover:bg-stone-50 cursor-pointer">
                <RotateCcw className="size-4" /> Reset demo data
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="fixed inset-x-4 bottom-4 z-[60] flex flex-col items-stretch gap-2 sm:left-auto sm:items-end no-print">
      {toasts.map((t) => (
        <div key={t.id} className="flex items-center gap-3 rounded-xl bg-stone-900 px-4 py-3 text-sm text-stone-50 shadow-2xl ring-1 ring-black/5 animate-slide">
          {t.tone === "success" && <CheckCircle2 className="size-4 text-emerald-400" />}
          {t.tone === "error" && <CircleAlert className="size-4 text-red-400" />}
          {t.tone === "info" && <Info className="size-4 text-sky-400" />}
          {t.message}
        </div>
      ))}
    </div>
  );
}

function NoAccess() {
  const { user } = useStore();
  return (
    <div className="grid place-items-center py-24 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-red-50 text-red-500"><ShieldCheck className="size-7" /></span>
      <h2 className="mt-4 text-lg font-semibold">Access restricted</h2>
      <p className="mt-1 max-w-sm text-sm text-stone-500">The <b>{user?.role}</b> role doesn’t have permission to view this module. Switch role from the profile menu to explore.</p>
      <Link href="/dashboard" className="mt-5"><Button variant="secondary">Back to dashboard</Button></Link>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, user, can } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (ready && !user) router.replace("/");
  }, [ready, user, router]);

  const current = ALL_NAV.find((n) => pathname.startsWith(n.href));
  const allowed = !current || can(current.module);
  const loading = !ready || !user;

  // The page segment ({children}) is always rendered — hidden until data has loaded —
  // so Next.js can prerender and validate it (instant navigation).
  return (
    <>
    {loading && (
      <div className="fixed inset-0 z-[70] grid place-items-center bg-stone-50">
        <div className="flex flex-col items-center gap-3 text-stone-400">
          <span className="size-8 animate-spin rounded-full border-2 border-stone-200 border-t-amber-500" />
          <p className="text-sm">Loading workspace…</p>
        </div>
      </div>
    )}
    <div className={cn("min-h-screen bg-stone-50", loading && "hidden")} aria-hidden={loading || undefined}>
      {!loading && <Sidebar open={menu} onClose={() => setMenu(false)} />}
      <div className="lg:pl-64">
        {!loading && (
          <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-stone-200/70 bg-surface/80 px-4 backdrop-blur-md sm:gap-3 sm:px-6 no-print">
            <button className="grid size-10 place-items-center rounded-xl text-stone-600 hover:bg-stone-100 lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu">
              <Menu className="size-5" />
            </button>
            <div className="min-w-0 flex-1 truncate font-semibold text-stone-900 md:flex-none lg:hidden">{current?.label ?? "SupplyFlow"}</div>
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-1">
              <span className="mr-2 hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-600/20 xl:flex">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" /> Demo workspace
              </span>
              <ThemeToggle />
              <Notifications />
              <RoleSwitcher />
            </div>
          </header>
        )}
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {!loading && !allowed && <NoAccess />}
          <div className={allowed ? undefined : "hidden"}>{children}</div>
        </main>
      </div>
      {!loading && <Toasts />}
    </div>
    </>
  );
}
