"use client";

import { withData } from "@/lib/gate";
import Link from "next/link";
import { useMemo } from "react";
import { ArrowUpRight, HandCoins, MapPin, Plus, Route, Truck } from "lucide-react";
import { DonutChart, Legend, RevenueChart, useChartTheme } from "@/components/charts";
import { Card, StatusBadge } from "@/components/ui";
import { byCategory, byVehicle, monthly, summary } from "@/lib/analytics";
import { useLookups, useStore } from "@/lib/store";
import { cn, formatCompactINR, formatDate, formatINR, formatNum, orderTotal, paymentStatus, TODAY } from "@/lib/utils";

/** Compact KPI tile used in the top strip. */
function Kpi({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: "red" | "green" }) {
  return (
    <Card className="min-w-0 px-4 py-3">
      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p className={cn("mt-1 truncate text-lg font-semibold tabular-nums text-stone-900", tone === "red" && "text-red-600", tone === "green" && "text-emerald-700")}>{value}</p>
      <p className="truncate text-[11px] text-stone-400">{sub}</p>
    </Card>
  );
}

function Panel({ title, subtitle, action, children, className }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Card className={cn("flex min-h-0 flex-col overflow-hidden", className)}>
      <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4 pb-2 sm:px-5">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-stone-900">{title}</h3>
          {subtitle && <p className="truncate text-xs text-stone-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

const ViewAll = ({ href, label = "View all" }: { href: string; label?: string }) => (
  <Link href={href} className="flex shrink-0 items-center gap-1 text-xs font-medium text-amber-700 hover:underline">{label} <ArrowUpRight className="size-3.5" /></Link>
);

function DashboardPage() {
  const { db, user, can } = useStore();
  const L = useLookups();
  const s = useMemo(() => summary(db), [db]);
  const months = useMemo(() => monthly(db), [db]);
  const { series: SERIES } = useChartTheme();
  const cats = useMemo(() => byCategory(db).map((c, i) => ({ ...c, color: SERIES[i] })), [db, SERIES]);
  const fleet = useMemo(() => byVehicle(db), [db]);
  const recent = useMemo(() => [...db.orders].sort((a, b) => b.date.localeCompare(a.date) || b.orderNo.localeCompare(a.orderNo)).slice(0, 6), [db]);
  const catTotal = cats.reduce((a, c) => a + c.value, 0);
  const collection = s.revenue ? Math.round((s.received / s.revenue) * 100) : 0;
  const dueCustomers = new Set(db.orders.filter((o) => o.status !== "Cancelled" && orderTotal(o) > db.payments.filter((p) => p.orderId === o.id).reduce((a, p) => a + p.amount, 0)).map((o) => o.customerId)).size;
  const range = months.length ? `${months[0].month} – ${months.at(-1)!.month}` : "";

  return (
    // On laptops/desktops the dashboard fits one screen (no page scroll); on phones it stacks.
    <div className="flex flex-col gap-4 lg:h-[calc(100dvh-8rem)] lg:min-h-[620px]">
      {/* Header */}
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-stone-900">Welcome back, {user?.name.split(" ")[0]}</h1>
          <p className="text-sm text-stone-500">{formatDate(TODAY)} · Pune depot</p>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex">
          {can("orders") && <Link href="/orders?new=1" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-medium text-amber-950 hover:bg-amber-400 sm:text-sm"><Plus className="size-4" />Order</Link>}
          {can("trips") && <Link href="/trips?new=1" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-surface px-3 text-xs font-medium text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50 sm:text-sm"><Route className="size-4" />Trip</Link>}
          {can("payments") && <Link href="/payments?new=1" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-surface px-3 text-xs font-medium text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50 sm:text-sm"><HandCoins className="size-4" />Payment</Link>}
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        <Kpi label="Total revenue" value={formatCompactINR(s.revenue)} sub={`${s.totalOrders - db.orders.filter((o) => o.status === "Cancelled").length} billable orders`} />
        <Kpi label="Received" value={formatCompactINR(s.received)} sub={`${collection}% collected`} tone="green" />
        <Kpi label="Outstanding" value={formatCompactINR(s.outstanding)} sub={`${dueCustomers} customers`} tone="red" />
        <Kpi label="Advance" value={formatCompactINR(s.advance)} sub={`${db.payments.filter((p) => p.type === "Advance").length} receipts`} />
        <Kpi label="Customers" value={String(s.customers)} sub={`${s.activeCustomers} active (60 days)`} />
        <Kpi label="Orders" value={String(s.totalOrders)} sub={`${s.completed} done · ${s.pending} pending`} />
        <Kpi label="Trips" value={String(s.trips)} sub={`${s.openTrips} on the road · ${formatNum(s.distance)} km`} />
        <Kpi label="Diesel" value={`${formatNum(Math.round(s.diesel))} L`} sub={s.diesel ? `${(s.distance / s.diesel).toFixed(1)} km/L avg` : "—"} />
      </div>

      {/* Main grid — fills the remaining height on large screens */}
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-3 lg:grid-rows-2">
        <Panel title="Billed vs collected" subtitle={`By month · ${range}`} className="lg:col-span-2"
          action={<Legend items={[{ label: "Billed", color: SERIES[0] }, { label: "Collected", color: SERIES[1] }]} />}>
          <div className="min-h-0 flex-1 px-2 pb-3"><RevenueChart data={months} className="h-56 lg:h-full" /></div>
        </Panel>

        <Panel title="Material-wise sales" subtitle="Taxable value by category">
          <div className="flex min-h-0 flex-1 items-center gap-4 px-4 pb-4 sm:px-5">
            <DonutChart data={cats} center={{ label: "Total", value: formatCompactINR(catTotal) }} className="h-36 w-36 shrink-0 lg:h-full lg:max-h-44 lg:w-auto lg:flex-1" />
            <div className="min-w-0 flex-1 space-y-1.5">
              {cats.map((c) => (
                <div key={c.name} className="flex items-center gap-2 text-xs">
                  <span className="size-2.5 shrink-0 rounded-sm" style={{ background: c.color }} />
                  <span className="truncate text-stone-600">{c.name}</span>
                  <span className="ml-auto tabular-nums font-medium text-stone-900">{catTotal ? Math.round((c.value / catTotal) * 100) : 0}%</span>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title="Recent orders" subtitle="Latest bookings" className="lg:col-span-2" action={can("orders") && <ViewAll href="/orders" />}>
          <div className="min-h-0 flex-1 divide-y divide-stone-100 overflow-y-auto border-t border-stone-100">
            {recent.map((o) => (
              <div key={o.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium text-stone-800">{o.orderNo}<span className="hidden text-xs font-normal text-stone-400 sm:inline">{formatDate(o.date)}</span></p>
                  <p className="truncate text-xs text-stone-500">{L.customer[o.customerId]?.name} · {L.material[o.materialId]?.name} · {o.quantity} br</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <span className="text-sm font-semibold tabular-nums text-stone-900">{formatINR(orderTotal(o))}</span>
                  <div className="flex gap-1">
                    <StatusBadge status={o.status} />
                    {o.status !== "Cancelled" && <span className="hidden md:inline"><StatusBadge status={paymentStatus(o, db.payments)} /></span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Fleet today" subtitle={`${fleet.filter((f) => f.vehicle.status === "On Trip").length} on trip · ${fleet.filter((f) => f.vehicle.status === "Available").length} available`} action={can("vehicles") && <ViewAll href="/vehicles" label="Fleet" />}>
          <div className="min-h-0 flex-1 divide-y divide-stone-100 overflow-y-auto border-t border-stone-100">
            {fleet.map(({ vehicle: v, trips }) => {
              const open = db.trips.find((t) => t.vehicleId === v.id && t.status === "Open");
              return (
                <div key={v.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-stone-100 text-stone-500"><Truck className="size-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-stone-800">{v.number}</p>
                    <p className="flex items-center gap-1 truncate text-xs text-stone-500">
                      {open ? <><MapPin className="size-3 shrink-0" /><span className="truncate">{open.unloadingLocation}</span></> : `${trips} trips · ${v.capacity} brass`}
                    </p>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}

export default withData(DashboardPage);
