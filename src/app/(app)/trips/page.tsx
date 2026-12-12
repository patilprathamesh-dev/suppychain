"use client";

import { withData } from "@/lib/gate";
import { useMemo, useState } from "react";
import { CheckCircle2, Download, Fuel, MapPin, Navigation, Pencil, Plus, Route } from "lucide-react";
import { Button, Card, type Column, DataTable, Field, Input, Modal, PageHeader, SearchInput, Select, StatCard, StatusBadge, Tabs, Textarea } from "@/components/ui";
import { useOpenOnNewParam, useSearchQuery } from "@/lib/hooks";
import { dispatchableOrders, remainingQty, tripError } from "@/lib/rules";
import { useLookups, useStore } from "@/lib/store";
import type { Trip } from "@/lib/types";
import { downloadCSV, formatDate, formatNum, todayLocal } from "@/lib/utils";

const LOADING_POINTS = ["Bhima River Sand Ghat, Daund", "Sai Stone Crusher, Wagholi", "Malwadi Soil Quarry, Loni", "Shivam Stock Yard, Loni Kalbhor"];

type Form = Omit<Trip, "id" | "tripNo"> & { id?: string };

function TripsPage() {
  const { db, saveTrip, closeTrip, toast } = useStore();
  const L = useLookups();
  const [q, setQ] = useSearchQuery();
  const [tab, setTab] = useState<"All" | "Open" | "Closed">("All");
  const [vehicle, setVehicle] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [closing, setClosing] = useState<{ id: string; challan: string } | null>(null);

  const activeOrders = dispatchableOrders(db);

  const blankForm = (): Form => ({
    orderId: "", vehicleId: "", driverId: "", date: todayLocal(), loadingLocation: LOADING_POINTS[0], loadingChallan: "",
    unloadingLocation: "", unloadingChallan: "", quantity: 0, distance: 0, diesel: 0, status: "Open", remarks: "",
  });

  /** Fill vehicle, driver, locations and quantity from the chosen order. */
  const withOrder = (base: Form, orderId: string): Form => {
    const o = L.order[orderId];
    if (!o) return { ...base, orderId };
    const m = L.material[o.materialId];
    const busy = (vid: string) => db.trips.some((t) => t.status === "Open" && t.vehicleId === vid && t.id !== base.id);
    const usable = (vid?: string) => !!vid && L.vehicle[vid] && L.vehicle[vid].status !== "Maintenance" && !busy(vid);
    const vId = usable(o.vehicleId) ? o.vehicleId! : usable(base.vehicleId) ? base.vehicleId : db.vehicles.find((v) => usable(v.id))?.id ?? "";
    const v = L.vehicle[vId];
    const vehDriver = db.drivers.find((d) => d.vehicleId === vId && d.status === "Active");
    const loading = m?.category === "Sand" && m.name.includes("River") ? LOADING_POINTS[0] : m?.category === "Soil" || m?.category === "Murum" ? LOADING_POINTS[2] : LOADING_POINTS[1];
    const km = base.distance;
    return {
      ...base, orderId, vehicleId: vId, driverId: vehDriver?.id ?? o.driverId ?? base.driverId,
      unloadingLocation: o.deliveryAddress.split(",").slice(0, 2).join(",").trim(),
      loadingLocation: loading,
      quantity: Math.min(v?.capacity ?? 0, remainingQty(db, o, base.id)),
      diesel: v && km ? Math.round((km / v.mileage) * 10) / 10 : base.diesel,
    };
  };

  const openNew = (orderId?: string) => setForm(orderId ? withOrder(blankForm(), orderId) : blankForm());
  useOpenOnNewParam(() => openNew(new URLSearchParams(window.location.search).get("order") ?? undefined));

  const rows = useMemo(() => {
    const s = q.toLowerCase();
    return [...db.trips]
      .filter((t) => tab === "All" || t.status === tab)
      .filter((t) => !vehicle || t.vehicleId === vehicle)
      .filter((t) => !s || [t.tripNo, t.loadingChallan, t.unloadingChallan, t.loadingLocation, t.unloadingLocation, L.order[t.orderId]?.orderNo, L.driver[t.driverId]?.name].join(" ").toLowerCase().includes(s))
      .sort((a, b) => b.date.localeCompare(a.date) || b.tripNo.localeCompare(a.tripNo));
  }, [db.trips, tab, vehicle, q, L]);

  const totals = rows.reduce((a, t) => ({ km: a.km + t.distance, diesel: a.diesel + t.diesel, qty: a.qty + t.quantity }), { km: 0, diesel: 0, qty: 0 });

  const pickOrder = (orderId: string) => form && setForm(withOrder(form, orderId));

  const setDistance = (km: number) => {
    if (!form) return;
    const v = L.vehicle[form.vehicleId];
    setForm({ ...form, distance: km, diesel: v ? Math.round((km / v.mileage) * 10) / 10 : form.diesel });
  };

  const submit = () => {
    if (!form) return;
    const err = tripError(db, form);
    if (err) return toast(err, "error");
    saveTrip({ ...form, loadingChallan: form.loadingChallan.trim(), unloadingChallan: form.unloadingChallan.trim() });
    toast(form.id ? "Trip updated" : form.status === "Open" ? "Trip dispatched — vehicle marked On Trip" : "Trip recorded as delivered");
    setForm(null);
  };

  const cols: Column<Trip>[] = [
    { key: "no", header: "Trip #", render: (t) => <div><p className="font-medium text-stone-800">{t.tripNo}</p><p className="text-xs text-stone-400">{formatDate(t.date)}</p></div> },
    { key: "o", header: "Order / Customer", render: (t) => <div><p>{L.order[t.orderId]?.orderNo}</p><p className="text-xs text-stone-400">{L.customer[L.order[t.orderId]?.customerId]?.name}</p></div> },
    {
      key: "route", header: "Route", wide: true, render: (t) => (
        <div className="space-y-0.5 text-xs">
          <p className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-amber-500" /><span title={t.loadingLocation}>{t.loadingLocation.split(",")[0]}</span> <span className="text-stone-400">· {t.loadingChallan}</span></p>
          <p className="flex items-center gap-1.5"><MapPin className="size-3 text-sky-600" />{t.unloadingLocation} <span className="text-stone-400">· {t.unloadingChallan || "awaiting challan"}</span></p>
        </div>
      ),
    },
    { key: "v", header: "Vehicle / Driver", render: (t) => <div><p className="text-xs font-medium whitespace-nowrap">{L.vehicle[t.vehicleId]?.number}</p><p className="text-xs text-stone-400">{L.driver[t.driverId]?.name}</p></div> },
    { key: "q", header: "Qty", align: "right", render: (t) => `${t.quantity} br` },
    { key: "km", header: "Km / Diesel", align: "right", render: (t) => <div><p>{t.distance} km</p><p className="text-xs text-stone-400">{t.diesel} L</p></div> },
    {
      key: "s", header: "Status", render: (t) => t.status === "Open"
        ? <Button size="sm" variant="secondary" icon={CheckCircle2} onClick={() => setClosing({ id: t.id, challan: "" })} title="Enter unloading challan">Close trip</Button>
        : <StatusBadge status={t.status} />,
    },
    { key: "a", header: "", align: "right", render: (t) => <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setForm({ ...t })} aria-label="Edit trip" title="Edit trip" /> },
  ];

  return (
    <div>
      <PageHeader
        title="Trip Management"
        description="Loading & unloading challans, distance and diesel for every trip."
        actions={<>
          <Button variant="secondary" icon={Download} onClick={() => downloadCSV("trips.csv", [["Trip", "Date", "Order", "Vehicle", "Driver", "Loading", "Loading Challan", "Unloading", "Unloading Challan", "Qty", "KM", "Diesel", "Status", "Remarks"], ...rows.map((t) => [t.tripNo, t.date, L.order[t.orderId]?.orderNo, L.vehicle[t.vehicleId]?.number, L.driver[t.driverId]?.name, t.loadingLocation, t.loadingChallan, t.unloadingLocation, t.unloadingChallan, t.quantity, t.distance, t.diesel, t.status, t.remarks ?? ""])])}>Export</Button>
          <Button icon={Plus} onClick={() => openNew()}>Create Trip</Button>
        </>}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Trips (filtered)" value={rows.length} icon={Route} tone="amber" hint={`${db.trips.filter((t) => t.status === "Open").length} currently open`} />
        <StatCard label="Material moved" value={`${formatNum(totals.qty)} brass`} icon={CheckCircle2} tone="green" />
        <StatCard label="Distance covered" value={`${formatNum(totals.km)} km`} icon={Navigation} tone="blue" />
        <StatCard label="Diesel consumed" value={`${formatNum(Math.round(totals.diesel))} L`} icon={Fuel} tone="red" hint={totals.diesel ? `Avg ${(totals.km / totals.diesel).toFixed(2)} km/L` : undefined} />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
          <Tabs value={tab} onChange={setTab} tabs={[
            { value: "All", label: "All trips", count: db.trips.length },
            { value: "Open", label: "Open", count: db.trips.filter((t) => t.status === "Open").length },
            { value: "Closed", label: "Closed", count: db.trips.filter((t) => t.status === "Closed").length },
          ]} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select value={vehicle} onChange={(e) => setVehicle(e.target.value)} className="sm:w-52">
              <option value="">All vehicles</option>
              {db.vehicles.map((v) => <option key={v.id} value={v.id}>{v.number}</option>)}
            </Select>
            <SearchInput value={q} onChange={setQ} placeholder="Trip #, challan, location…" className="sm:w-72" />
          </div>
        </div>
        <DataTable columns={cols} rows={rows} rowKey={(t) => t.id} />
      </Card>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        size="lg"
        title={form?.id ? "Update trip" : "Create trip"}
        subtitle="Trip number is generated automatically"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button onClick={submit}>{form?.id ? "Save trip" : "Create trip"}</Button></>}
      >
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Order *" className="sm:col-span-2">
              <Select value={form.orderId} onChange={(e) => pickOrder(e.target.value)} disabled={!!form.id}>
                <option value="">Select active order</option>
                {(form.id ? db.orders : activeOrders).map((o) => <option key={o.id} value={o.id}>{o.orderNo} · {L.customer[o.customerId]?.name} · {L.material[o.materialId]?.name} · {remainingQty(db, o, form.id)} of {o.quantity} br left</option>)}
              </Select>
            </Field>
            <Field label="Vehicle *">
              <Select value={form.vehicleId} onChange={(e) => {
                const v = L.vehicle[e.target.value];
                const d = db.drivers.find((x) => x.vehicleId === e.target.value && x.status === "Active");
                setForm({ ...form, vehicleId: e.target.value, driverId: d?.id ?? form.driverId, diesel: v && form.distance ? Math.round((form.distance / v.mileage) * 10) / 10 : form.diesel });
              }}>
                <option value="">Select vehicle</option>
                {db.vehicles.map((v) => <option key={v.id} value={v.id} disabled={v.status === "Maintenance"}>{v.number} ({v.capacity} br)</option>)}
              </Select>
            </Field>
            <Field label="Driver *">
              <Select value={form.driverId} onChange={(e) => setForm({ ...form, driverId: e.target.value })}>
                <option value="">Select driver</option>
                {db.drivers.map((d) => <option key={d.id} value={d.id} disabled={d.status === "On Leave"}>{d.name}{d.status === "On Leave" ? " (On leave)" : ""}</option>)}
              </Select>
            </Field>
            <Field label="Trip date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Quantity (brass)"><Input type="number" step="0.5" value={form.quantity || ""} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></Field>

            <div className="rounded-xl bg-amber-50/60 p-4 ring-1 ring-amber-100 sm:col-span-2 grid gap-4 sm:grid-cols-2">
              <Field label="Loading location">
                <Select value={form.loadingLocation} onChange={(e) => setForm({ ...form, loadingLocation: e.target.value })}>{LOADING_POINTS.map((l) => <option key={l}>{l}</option>)}</Select>
              </Field>
              <Field label="Loading challan no. *"><Input value={form.loadingChallan} onChange={(e) => setForm({ ...form, loadingChallan: e.target.value.toUpperCase() })} placeholder="LC-5432" /></Field>
              <Field label="Unloading location"><Input value={form.unloadingLocation} onChange={(e) => setForm({ ...form, unloadingLocation: e.target.value })} /></Field>
              <Field label="Unloading challan no." hint="Leave blank until delivered"><Input value={form.unloadingChallan} onChange={(e) => setForm({ ...form, unloadingChallan: e.target.value.toUpperCase(), status: e.target.value ? "Closed" : "Open" })} placeholder="UC-8765" /></Field>
            </div>

            <Field label="Distance — round trip (km)"><Input type="number" value={form.distance || ""} onChange={(e) => setDistance(Number(e.target.value))} /></Field>
            <Field label="Diesel consumed (L)" hint={L.vehicle[form.vehicleId] ? `Auto-estimated @ ${L.vehicle[form.vehicleId].mileage} km/L — edit if needed` : undefined}><Input type="number" step="0.1" value={form.diesel || ""} onChange={(e) => setForm({ ...form, diesel: Number(e.target.value) })} /></Field>
            <Field label="Remarks" className="sm:col-span-2"><Textarea value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} className="min-h-16" placeholder="e.g. Road diversion near Kesnand" /></Field>
          </div>
        )}
      </Modal>

      <Modal
        open={!!closing}
        onClose={() => setClosing(null)}
        title="Close trip"
        subtitle="Enter the unloading challan received at site"
        footer={<><Button variant="secondary" onClick={() => setClosing(null)}>Cancel</Button><Button icon={CheckCircle2} onClick={() => {
          if (!closing?.challan) return toast("Unloading challan number is required", "error");
          const dup = db.trips.find((t) => t.unloadingChallan.toUpperCase() === closing.challan.trim().toUpperCase() && t.id !== closing.id);
          if (dup) return toast(`Unloading challan ${closing.challan} is already used on ${dup.tripNo}`, "error");
          closeTrip(closing.id, closing.challan.trim());
          toast("Trip closed successfully");
          setClosing(null);
        }}>Close trip</Button></>}
      >
        {closing && <Field label="Unloading challan no."><Input autoFocus value={closing.challan} onChange={(e) => setClosing({ ...closing, challan: e.target.value.toUpperCase() })} placeholder="UC-8765" /></Field>}
      </Modal>
    </div>
  );
}

export default withData(TripsPage);
