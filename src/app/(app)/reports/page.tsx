"use client";

import { withData } from "@/lib/gate";
import { useState } from "react";
import { BarChart3, CalendarRange, Download, Fuel, IndianRupee, Printer, Route, Truck, UserRound, Users, Wallet, Boxes, BookOpen, Banknote } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SimpleBarChart } from "@/components/charts";
import { CustomerLedger } from "@/components/ledger";
import { Card, Input, PageHeader, Button, Select } from "@/components/ui";
import { COMPANY } from "@/lib/data";
import { type DB, useStore } from "@/lib/store";
import { cn, downloadCSV, formatCompactINR, formatDate, formatINR, formatNum, monthLabel, orderTotal, paidFor, subtotal, TODAY, daysBetween } from "@/lib/utils";

type Cell = string | number;
interface Built { headers: string[]; rows: Cell[][]; total?: Cell[]; money?: number[]; chart?: { data: { name: string; value: number }[]; label: string; format: (v: number) => string } }
interface Report { id: string; group: "Operational" | "Sales" | "Financial"; title: string; desc: string; icon: LucideIcon; build?: (db: DB, from: string, to: string) => Built }

const inRange = (d: string, from: string, to: string) => (!from || d >= from) && (!to || d <= to);
const sum = (rows: Cell[][], i: number) => rows.reduce((s, r) => s + Number(r[i] || 0), 0);

const REPORTS: Report[] = [
  {
    id: "daily", group: "Operational", title: "Daily Trips Report", desc: "Trips, quantity, distance & diesel by day", icon: Route,
    build: (db, from, to) => {
      const map = new Map<string, { trips: number; qty: number; km: number; diesel: number; veh: Set<string> }>();
      db.trips.filter((t) => inRange(t.date, from, to)).forEach((t) => {
        const r = map.get(t.date) ?? { trips: 0, qty: 0, km: 0, diesel: 0, veh: new Set() };
        r.trips++; r.qty += t.quantity; r.km += t.distance; r.diesel += t.diesel; r.veh.add(t.vehicleId);
        map.set(t.date, r);
      });
      const rows = [...map.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([d, r]) => [formatDate(d), r.trips, r.veh.size, r.qty, r.km, Math.round(r.diesel * 10) / 10]);
      return { headers: ["Date", "Trips", "Vehicles used", "Qty (brass)", "Distance (km)", "Diesel (L)"], rows, total: ["Total", sum(rows, 1), "", sum(rows, 3), sum(rows, 4), Math.round(sum(rows, 5))] };
    },
  },
  {
    id: "vehicle", group: "Operational", title: "Vehicle Report", desc: "Vehicle-wise trips & utilisation", icon: Truck,
    build: (db, from, to) => {
      const rows = db.vehicles.map((v) => {
        const ts = db.trips.filter((t) => t.vehicleId === v.id && inRange(t.date, from, to));
        return [v.number, v.type, v.ownership, ts.length, sum(ts.map((t) => [t.quantity]), 0), sum(ts.map((t) => [t.distance]), 0), new Set(ts.map((t) => t.date)).size];
      });
      return { headers: ["Vehicle", "Type", "Ownership", "Trips", "Qty (brass)", "Distance (km)", "Active days"], rows, total: ["Total", "", "", sum(rows, 3), sum(rows, 4), sum(rows, 5), ""], chart: { data: rows.map((r) => ({ name: String(r[0]).slice(-7), value: Number(r[3]) })), label: "Trips", format: (v) => String(v) } };
    },
  },
  {
    id: "driver", group: "Operational", title: "Driver Report", desc: "Driver-wise trips and distance", icon: UserRound,
    build: (db, from, to) => {
      const rows = db.drivers.map((d) => {
        const ts = db.trips.filter((t) => t.driverId === d.id && inRange(t.date, from, to));
        return [d.name, d.mobile, d.vehicleId ? db.vehicles.find((v) => v.id === d.vehicleId)?.number ?? "" : "—", ts.length, sum(ts.map((t) => [t.quantity]), 0), sum(ts.map((t) => [t.distance]), 0)];
      });
      return { headers: ["Driver", "Mobile", "Vehicle", "Trips", "Qty (brass)", "Distance (km)"], rows, total: ["Total", "", "", sum(rows, 3), sum(rows, 4), sum(rows, 5)] };
    },
  },
  {
    id: "diesel", group: "Operational", title: "Diesel Consumption Report", desc: "Fuel usage, efficiency & est. cost @ ₹94/L", icon: Fuel,
    build: (db, from, to) => {
      const rows = db.vehicles.map((v) => {
        const ts = db.trips.filter((t) => t.vehicleId === v.id && inRange(t.date, from, to));
        const km = sum(ts.map((t) => [t.distance]), 0); const l = Math.round(sum(ts.map((t) => [t.diesel]), 0) * 10) / 10;
        return [v.number, ts.length, km, l, l ? (km / l).toFixed(2) : "—", Math.round(l * 94)];
      });
      return { headers: ["Vehicle", "Trips", "Distance (km)", "Diesel (L)", "km / L", "Est. cost (₹)"], rows, money: [5], total: ["Total", sum(rows, 1), sum(rows, 2), Math.round(sum(rows, 3)), "", sum(rows, 5)], chart: { data: rows.map((r) => ({ name: String(r[0]).slice(-7), value: Number(r[3]) })), label: "Diesel", format: (v) => `${formatNum(v)} L` } };
    },
  },
  {
    id: "customer-sales", group: "Sales", title: "Customer-wise Sales", desc: "Orders, quantity and value by customer", icon: Users,
    build: (db, from, to) => {
      const rows = db.customers.map((c) => {
        const os = db.orders.filter((o) => o.customerId === c.id && o.status !== "Cancelled" && inRange(o.date, from, to));
        return [c.name, os.length, os.reduce((s, o) => s + o.quantity, 0), os.reduce((s, o) => s + subtotal(o), 0), os.reduce((s, o) => s + orderTotal(o), 0)];
      }).filter((r) => Number(r[1]) > 0).sort((a, b) => Number(b[4]) - Number(a[4]));
      return { headers: ["Customer", "Orders", "Qty (brass)", "Taxable (₹)", "Total incl. GST (₹)"], rows, money: [3, 4], total: ["Total", sum(rows, 1), sum(rows, 2), sum(rows, 3), sum(rows, 4)] };
    },
  },
  {
    id: "material-sales", group: "Sales", title: "Material-wise Sales", desc: "Volume and revenue by material", icon: Boxes,
    build: (db, from, to) => {
      const rows = db.materials.map((m) => {
        const os = db.orders.filter((o) => o.materialId === m.id && o.status !== "Cancelled" && inRange(o.date, from, to));
        const qty = os.reduce((s, o) => s + o.quantity, 0); const val = os.reduce((s, o) => s + subtotal(o), 0);
        return [m.name, m.category, os.length, qty, qty ? Math.round(val / qty) : 0, val];
      }).sort((a, b) => Number(b[5]) - Number(a[5]));
      return { headers: ["Material", "Category", "Orders", "Qty (brass)", "Avg rate (₹)", "Sales (₹)"], rows, money: [4, 5], total: ["Total", "", sum(rows, 2), sum(rows, 3), "", sum(rows, 5)], chart: { data: rows.map((r) => ({ name: String(r[0]).split(" (")[0], value: Number(r[5]) })), label: "Sales", format: (v) => formatCompactINR(v) } };
    },
  },
  {
    id: "monthly", group: "Sales", title: "Monthly Revenue", desc: "Billing and collection month on month", icon: IndianRupee,
    build: (db, from, to) => {
      const map = new Map<string, { orders: number; billed: number; collected: number }>();
      db.orders.filter((o) => o.status !== "Cancelled" && inRange(o.date, from, to)).forEach((o) => { const k = o.date.slice(0, 7); const r = map.get(k) ?? { orders: 0, billed: 0, collected: 0 }; r.orders++; r.billed += orderTotal(o); map.set(k, r); });
      db.payments.filter((p) => inRange(p.date, from, to)).forEach((p) => { const k = p.date.slice(0, 7); const r = map.get(k) ?? { orders: 0, billed: 0, collected: 0 }; r.collected += p.amount; map.set(k, r); });
      const rows = [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, r]) => [monthLabel(k), r.orders, r.billed, r.collected, r.billed ? `${Math.round((r.collected / r.billed) * 100)}%` : "—"]);
      return { headers: ["Month", "Orders", "Billed (₹)", "Collected (₹)", "Collection %"], rows, money: [2, 3], total: ["Total", sum(rows, 1), sum(rows, 2), sum(rows, 3), ""], chart: { data: rows.map((r) => ({ name: String(r[0]), value: Number(r[2]) })), label: "Billed", format: (v) => formatCompactINR(v) } };
    },
  },
  {
    id: "collection", group: "Financial", title: "Payment Collection Report", desc: "All receipts with mode & reference", icon: Wallet,
    build: (db, from, to) => {
      const rows = db.payments.filter((p) => inRange(p.date, from, to)).sort((a, b) => b.date.localeCompare(a.date)).map((p) => [formatDate(p.date), p.receiptNo, db.customers.find((c) => c.id === p.customerId)?.name ?? "", db.orders.find((o) => o.id === p.orderId)?.orderNo ?? "", p.type, p.mode, p.amount]);
      const modes = ["Cash", "UPI", "NEFT", "Cheque"].map((m) => ({ name: m, value: db.payments.filter((p) => p.mode === m && inRange(p.date, from, to)).reduce((s, p) => s + p.amount, 0) }));
      return { headers: ["Date", "Receipt", "Customer", "Order", "Type", "Mode", "Amount (₹)"], rows, money: [6], total: ["Total", `${rows.length} receipts`, "", "", "", "", sum(rows, 6)], chart: { data: modes, label: "Collected", format: (v) => formatCompactINR(v) } };
    },
  },
  {
    id: "outstanding", group: "Financial", title: "Outstanding Report", desc: "Order-wise dues with ageing", icon: Banknote,
    build: (db, from, to) => {
      const rows = db.orders.filter((o) => o.status !== "Cancelled" && inRange(o.date, from, to))
        .map((o) => ({ o, due: orderTotal(o) - paidFor(o.id, db.payments) })).filter((r) => r.due > 0)
        .sort((a, b) => a.o.date.localeCompare(b.o.date))
        .map(({ o, due }) => { const age = daysBetween(o.date, TODAY); return [o.orderNo, formatDate(o.date), db.customers.find((c) => c.id === o.customerId)?.name ?? "", orderTotal(o), paidFor(o.id, db.payments), due, `${age} days`, age > 60 ? "60+ days" : age > 30 ? "31–60 days" : "0–30 days"]; });
      return { headers: ["Order", "Date", "Customer", "Total (₹)", "Received (₹)", "Outstanding (₹)", "Age", "Bucket"], rows, money: [3, 4, 5], total: ["Total", "", "", sum(rows, 3), sum(rows, 4), sum(rows, 5), "", ""] };
    },
  },
  { id: "ledger", group: "Financial", title: "Customer Ledger", desc: "Debit / credit statement per customer", icon: BookOpen },
];

function ReportsPage() {
  const { db, user } = useStore();
  const available = REPORTS.filter((r) => user?.role !== "Accountant" || r.group !== "Operational");
  const [active, setActive] = useState(available[0].id);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const report = available.find((r) => r.id === active) ?? available[0];
  const built = report.build?.(db, from, to);

  const fmt = (v: Cell, i: number) => (built?.money?.includes(i) && typeof v === "number" ? formatINR(v) : typeof v === "number" ? formatNum(v) : v);

  return (
    <div>
      <PageHeader title="Reports" description="Operational, sales and financial reports — export to CSV or print." />
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Phones: pick a report from a dropdown */}
        <div className="no-print lg:hidden">
          <Select value={active} onChange={(e) => setActive(e.target.value)} aria-label="Choose report">
            {(["Operational", "Sales", "Financial"] as const).map((g) => {
              const items = available.filter((r) => r.group === g);
              return items.length ? <optgroup key={g} label={g}>{items.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</optgroup> : null;
            })}
          </Select>
        </div>
        <Card className="hidden h-fit p-2 no-print lg:block">
          {(["Operational", "Sales", "Financial"] as const).map((g) => {
            const items = available.filter((r) => r.group === g);
            if (!items.length) return null;
            return (
              <div key={g} className="mb-2">
                <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-400">{g}</p>
                {items.map((r) => (
                  <button key={r.id} onClick={() => setActive(r.id)}
                    className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm cursor-pointer", active === r.id ? "bg-amber-50 text-amber-900 font-medium" : "text-stone-600 hover:bg-stone-50")}>
                    <r.icon className={cn("size-4", active === r.id ? "text-amber-600" : "text-stone-400")} />{r.title}
                  </button>
                ))}
              </div>
            );
          })}
        </Card>

        <Card className="min-w-0 overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-stone-100 p-5 xl:flex-row xl:items-center xl:justify-between no-print">
            <div>
              <h2 className="flex items-center gap-2 font-semibold"><report.icon className="size-4 text-amber-600" />{report.title}</h2>
              <p className="text-xs text-stone-500">{report.desc}</p>
            </div>
            {built && (
              <div className="flex flex-wrap items-center gap-2">
                <CalendarRange className="size-4 text-stone-400" />
                <div className="w-[calc(50%-1.25rem)] sm:w-36"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 text-xs" aria-label="From date" /></div>
                <span className="text-xs text-stone-400">to</span>
                <div className="w-[calc(50%-1.25rem)] sm:w-36"><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 text-xs" aria-label="To date" /></div>
                <Button size="sm" variant="secondary" icon={Download} onClick={() => downloadCSV(`${report.id}-report.csv`, [built.headers, ...built.rows, ...(built.total ? [built.total] : [])])}>CSV</Button>
                <Button size="sm" variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
              </div>
            )}
          </div>

          {report.id === "ledger" && <CustomerLedger />}

          {built && (
            <div id="print-area" className="bg-surface">
              <div className="hidden px-5 pt-5 print:block">
                <p className="text-lg font-bold">{COMPANY.name}</p>
                <p className="text-sm">{report.title} {from || to ? `· ${from ? formatDate(from) : "start"} – ${to ? formatDate(to) : "today"}` : ""}</p>
              </div>
              {built.chart && built.rows.length > 0 && (
                <div className="border-b border-stone-100 px-3 py-4 no-print">
                  <p className="mb-1 flex items-center gap-1.5 px-2 text-xs font-medium text-stone-500"><BarChart3 className="size-3.5" />{built.chart.label} by {built.headers[0].toLowerCase()}</p>
                  <SimpleBarChart data={built.chart.data} valueLabel={built.chart.label} format={built.chart.format} height={220} />
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-stone-100 bg-stone-50/70">
                      {built.headers.map((h, i) => <th key={h} className={cn("px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 whitespace-nowrap", i > 0 && typeof built.rows[0]?.[i] === "number" ? "text-right" : "text-left")}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {built.rows.length === 0 && <tr><td colSpan={built.headers.length} className="px-4 py-12 text-center text-stone-400">No data for the selected period</td></tr>}
                    {built.rows.map((r, ri) => (
                      <tr key={ri} className="hover:bg-stone-50">
                        {r.map((c, i) => <td key={i} className={cn("px-4 py-2.5 whitespace-nowrap", i === 0 && "font-medium text-stone-800", typeof c === "number" && i > 0 && "text-right tabular-nums")}>{fmt(c, i)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                  {built.total && built.rows.length > 0 && (
                    <tfoot>
                      <tr className="border-t-2 border-stone-200 bg-stone-50 font-semibold">
                        {built.total.map((c, i) => <td key={i} className={cn("px-4 py-3 whitespace-nowrap", typeof c === "number" && "text-right tabular-nums")}>{fmt(c, i)}</td>)}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default withData(ReportsPage);
