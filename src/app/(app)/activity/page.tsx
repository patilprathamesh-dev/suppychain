"use client";

import { withData } from "@/lib/gate";
import { useMemo, useState } from "react";
import { Activity, ClipboardList, FileText, Route, ShieldCheck, Truck, Users, Wallet, Boxes, BarChart3 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Avatar, Badge, Card, PageHeader, SearchInput, Select } from "@/components/ui";
import { useStore } from "@/lib/store";
import { formatDate } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = { Orders: ClipboardList, Trips: Route, Payments: Wallet, Invoices: FileText, Vehicles: Truck, Customers: Users, Materials: Boxes, Reports: BarChart3, Drivers: Users };

function ActivityPage() {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const [mod, setMod] = useState("");
  const list = useMemo(() => db.activities.filter((a) => (!mod || a.module === mod) && (!q || (a.action + a.user).toLowerCase().includes(q.toLowerCase()))), [db.activities, q, mod]);
  const groups = useMemo(() => {
    const g = new Map<string, typeof list>();
    list.forEach((a) => { const d = a.time.slice(0, 10); g.set(d, [...(g.get(d) ?? []), a]); });
    return [...g.entries()];
  }, [list]);

  return (
    <div>
      <PageHeader title="Activity Log" description="Audit trail of every user action across modules." />
      <Card className="p-4 sm:p-6">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row">
          <SearchInput value={q} onChange={setQ} placeholder="Search activity or user…" className="sm:w-80" />
          <Select value={mod} onChange={(e) => setMod(e.target.value)} className="sm:w-48">
            <option value="">All modules</option>
            {[...new Set(db.activities.map((a) => a.module))].map((m) => <option key={m}>{m}</option>)}
          </Select>
        </div>
        {groups.length === 0 && <p className="py-12 text-center text-sm text-stone-400">No activity found</p>}
        <div className="space-y-8">
          {groups.map(([day, items]) => (
            <div key={day}>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-400">{formatDate(day)}</p>
              <ol className="relative space-y-4 border-l border-stone-200 pl-6">
                {items.map((a) => {
                  const I = ICONS[a.module] ?? Activity;
                  return (
                    <li key={a.id} className="relative">
                      <span className="absolute -left-[37px] grid size-6 place-items-center rounded-full bg-surface ring-1 ring-stone-200"><I className="size-3 text-stone-500" /></span>
                      <div className="flex flex-col gap-2 rounded-xl p-3 ring-1 ring-stone-100 hover:bg-stone-50 sm:flex-row sm:items-center">
                        <Avatar name={a.user} className="size-8" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-stone-800">{a.action}</p>
                          <p className="flex items-center gap-1.5 text-xs text-stone-500">{a.user} · <ShieldCheck className="size-3" />{a.role}</p>
                        </div>
                        <div className="flex items-center gap-2"><Badge dot={false}>{a.module}</Badge><span className="text-xs tabular-nums text-stone-400">{a.time.slice(11)}</span></div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export default withData(ActivityPage);
