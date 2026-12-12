"use client";

import { withData } from "@/lib/gate";
import { useMemo, useState } from "react";
import { BarChart3, CalendarClock, Fuel, Gauge, Pencil, Plus, Truck, UserRound } from "lucide-react";
import { SimpleBarChart } from "@/components/charts";
import { Badge, Button, Card, CardHeader, DataTable, Field, Input, Modal, PageHeader, Select, StatusBadge, ViewOnly } from "@/components/ui";
import { byVehicle } from "@/lib/analytics";
import { useOpenOnNewParam } from "@/lib/hooks";
import { vehicleError } from "@/lib/rules";
import { useLookups, useStore } from "@/lib/store";
import type { Vehicle, VehicleStatus } from "@/lib/types";
import { cn, daysBetween, formatDate, formatNum, TODAY } from "@/lib/utils";

const blank: Omit<Vehicle, "id"> = { number: "", type: "Hyva Tipper (10 Wheel)", ownerName: "", ownership: "Own", capacity: 5, mileage: 3.5, regDate: "", insuranceExpiry: "", fitnessExpiry: "", status: "Available" };

function Expiry({ label, date }: { label: string; date: string }) {
  const d = daysBetween(TODAY, date);
  const tone = d < 0 ? "text-red-600" : d <= 30 ? "text-amber-700" : "text-stone-600";
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-stone-400">{label}</span>
      <span className={cn("font-medium", tone)}>{formatDate(date)}{d <= 30 && ` · ${d < 0 ? "expired" : `${d}d left`}`}</span>
    </div>
  );
}

function VehiclesPage() {
  const { db, saveVehicle, toast, canEdit } = useStore();
  const editable = canEdit("vehicles");
  const L = useLookups();
  const [form, setForm] = useState<(Omit<Vehicle, "id"> & { id?: string }) | null>(null);
  const [report, setReport] = useState<string | null>(null);
  useOpenOnNewParam(() => { if (editable) setForm({ ...blank }); });
  const stats = useMemo(() => byVehicle(db), [db]);

  const submit = () => {
    if (!form) return;
    const err = vehicleError(db, form);
    if (err) return toast(err, "error");
    saveVehicle({ ...form, number: form.number.trim().toUpperCase() });
    toast(form.id ? "Vehicle updated" : "Vehicle added to fleet");
    setForm(null);
  };

  const rv = report ? L.vehicle[report] : null;
  const rTrips = report ? db.trips.filter((t) => t.vehicleId === report).sort((a, b) => b.date.localeCompare(a.date)) : [];
  const rStat = stats.find((s) => s.vehicle.id === report);

  return (
    <div>
      <PageHeader
        title="Vehicles"
        description="Your fleet and hired vehicles — status, documents and fuel efficiency."
        actions={editable ? <Button icon={Plus} onClick={() => setForm({ ...blank })}>Add Vehicle</Button> : <ViewOnly />}
      />

      <div className="mb-6 flex flex-wrap gap-2 text-sm">
        {(["Available", "On Trip", "Maintenance"] as VehicleStatus[]).map((s) => (
          <span key={s} className="flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 ring-1 ring-stone-200">
            <StatusBadge status={s} /> <b className="tabular-nums">{db.vehicles.filter((v) => v.status === s).length}</b>
          </span>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {stats.map(({ vehicle: v, trips, distance, diesel, kmpl }) => {
          const driver = db.drivers.find((d) => d.vehicleId === v.id);
          return (
            <Card key={v.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-stone-100 text-stone-600 ring-1 ring-stone-200/70"><Truck className="size-5" /></span>
                  <div>
                    <p className="font-semibold tracking-wide text-stone-900">{v.number}</p>
                    <p className="text-xs text-stone-500">{v.type}</p>
                  </div>
                </div>
                <StatusBadge status={v.status} />
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <Badge tone="gray" dot={false}>{v.ownership === "Own" ? "Own vehicle" : `Hired · ${v.ownerName}`}</Badge>
                <Badge tone="gray" dot={false}>{v.capacity} brass</Badge>
                <Badge tone="gray" dot={false}><UserRound className="size-3" />{driver?.name ?? "No driver"}</Badge>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-stone-50 p-3 text-center">
                <div><p className="text-[10px] uppercase text-stone-400">Trips</p><p className="text-sm font-semibold">{trips}</p></div>
                <div><p className="text-[10px] uppercase text-stone-400">KM</p><p className="text-sm font-semibold">{formatNum(distance)}</p></div>
                <div><p className="text-[10px] uppercase text-stone-400">Diesel</p><p className="text-sm font-semibold">{formatNum(Math.round(diesel))} L</p></div>
                <div><p className="text-[10px] uppercase text-stone-400">km/L</p><p className="text-sm font-semibold">{kmpl.toFixed(1)}</p></div>
              </div>

              <div className="mt-4 space-y-1.5">
                <Expiry label="Insurance" date={v.insuranceExpiry} />
                <Expiry label="Fitness" date={v.fitnessExpiry} />
                <div className="flex items-center justify-between text-xs"><span className="text-stone-400">Registered</span><span className="text-stone-600">{formatDate(v.regDate)}</span></div>
              </div>

              <div className="mt-4 flex gap-2 border-t border-stone-100 pt-4">
                <Button size="sm" variant="secondary" icon={BarChart3} className="flex-1" onClick={() => setReport(v.id)}>Trip report</Button>
                {editable && <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setForm({ ...v })}>Edit</Button>}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Diesel consumption by vehicle" subtitle="Litres, all trips" />
          <div className="px-3 pb-4"><SimpleBarChart data={stats.map((s) => ({ name: s.vehicle.number.slice(-7), value: Math.round(s.diesel) }))} valueLabel="Diesel" format={(v) => `${formatNum(v)} L`} /></div>
        </Card>
        <Card>
          <CardHeader title="Fuel efficiency" subtitle="Average km per litre — higher is better" />
          <div className="space-y-3 px-5 pb-5">
            {[...stats].filter((s) => s.trips).sort((a, b) => b.kmpl - a.kmpl).map((s) => (
              <div key={s.vehicle.id} className="flex items-center gap-3 text-sm">
                <Gauge className="size-4 text-stone-400" />
                <span className="w-32 font-medium">{s.vehicle.number}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-amber-500" style={{ width: `${(s.kmpl / 7) * 100}%` }} /></div>
                <span className="w-16 text-right tabular-nums">{s.kmpl.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.id ? "Edit vehicle" : "Add vehicle"}
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button onClick={submit}>Save vehicle</Button></>}
      >
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vehicle number *"><Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value.toUpperCase() })} placeholder="MH 12 AB 1234" /></Field>
            <Field label="Vehicle type">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {["Hyva Tipper (10 Wheel)", "Tata 2518 Tipper", "Ashok Leyland 1616 (6 Wheel)", "Eicher Pro 6016 Tipper", "BharatBenz 2823 Tipper", "Tractor Trolley (Mahindra 575)", "Other"].map((t) => <option key={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Ownership"><Select value={form.ownership} onChange={(e) => setForm({ ...form, ownership: e.target.value as Vehicle["ownership"] })}><option>Own</option><option>Hired</option></Select></Field>
            <Field label="Owner name"><Input value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></Field>
            <Field label="Capacity (brass / trip)"><Input type="number" step="0.5" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} /></Field>
            <Field label="Mileage (km / L)"><Input type="number" step="0.1" value={form.mileage} onChange={(e) => setForm({ ...form, mileage: Number(e.target.value) })} /></Field>
            <Field label="Registration date"><Input type="date" value={form.regDate} onChange={(e) => setForm({ ...form, regDate: e.target.value })} /></Field>
            <Field label="Status" hint="“On Trip” is set automatically from open trips"><Select value={form.status === "Maintenance" ? "Maintenance" : "Available"} onChange={(e) => setForm({ ...form, status: e.target.value as VehicleStatus })}><option value="Available">In service</option><option value="Maintenance">Under maintenance</option></Select></Field>
            <Field label="Insurance expiry"><Input type="date" value={form.insuranceExpiry} onChange={(e) => setForm({ ...form, insuranceExpiry: e.target.value })} /></Field>
            <Field label="Fitness expiry"><Input type="date" value={form.fitnessExpiry} onChange={(e) => setForm({ ...form, fitnessExpiry: e.target.value })} /></Field>
          </div>
        )}
      </Modal>

      <Modal open={!!rv} onClose={() => setReport(null)} size="xl" title={rv ? `Trip report · ${rv.number}` : ""} subtitle={rv?.type}>
        {rv && rStat && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[[Truck, "Trips", rStat.trips], [CalendarClock, "Active days", rStat.activeDays], [Gauge, "Distance", `${formatNum(rStat.distance)} km`], [Fuel, "Diesel", `${formatNum(Math.round(rStat.diesel))} L`]].map(([I, k, val]) => {
                const Icon = I as typeof Truck;
                return <div key={String(k)} className="rounded-xl p-3 ring-1 ring-stone-200"><p className="flex items-center gap-1.5 text-xs text-stone-500"><Icon className="size-3.5" />{String(k)}</p><p className="mt-1 font-semibold">{String(val)}</p></div>;
              })}
            </div>
            <div className="overflow-hidden rounded-xl ring-1 ring-stone-200">
              <DataTable
                rows={rTrips}
                rowKey={(t) => t.id}
                columns={[
                  { key: "n", header: "Trip", render: (t) => <span className="font-medium">{t.tripNo}</span> },
                  { key: "d", header: "Date", render: (t) => formatDate(t.date) },
                  { key: "o", header: "Customer", render: (t) => L.customer[L.order[t.orderId]?.customerId]?.name },
                  { key: "dr", header: "Driver", render: (t) => L.driver[t.driverId]?.name },
                  { key: "q", header: "Qty", align: "right", render: (t) => `${t.quantity} br` },
                  { key: "k", header: "KM", align: "right", render: (t) => t.distance },
                  { key: "ds", header: "Diesel", align: "right", render: (t) => `${t.diesel} L` },
                  { key: "s", header: "Status", render: (t) => <StatusBadge status={t.status} /> },
                ]}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default withData(VehiclesPage);
