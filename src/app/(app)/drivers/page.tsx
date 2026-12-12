"use client";

import { withData } from "@/lib/gate";
import { useMemo, useState } from "react";
import { BarChart3, IdCard, Pencil, Phone, Plus } from "lucide-react";
import { Avatar, Button, Card, type Column, DataTable, Field, Input, Modal, PageHeader, SearchInput, Select, StatusBadge, Textarea, ViewOnly } from "@/components/ui";
import { byDriver } from "@/lib/analytics";
import { useOpenOnNewParam } from "@/lib/hooks";
import { useLookups, useStore } from "@/lib/store";
import type { Driver } from "@/lib/types";
import { daysBetween, formatDate, formatNum, TODAY } from "@/lib/utils";

type Row = ReturnType<typeof byDriver>[number];
const blank: Omit<Driver, "id"> = { name: "", mobile: "", license: "", licenseExpiry: "", address: "", vehicleId: "", status: "Active" };

function DriversPage() {
  const { db, saveDriver, toast, canEdit } = useStore();
  const editable = canEdit("drivers");
  const L = useLookups();
  const [q, setQ] = useState("");
  const [form, setForm] = useState<(Omit<Driver, "id"> & { id?: string }) | null>(null);
  const [report, setReport] = useState<string | null>(null);
  useOpenOnNewParam(() => { if (editable) setForm({ ...blank }); });

  const rows = useMemo(() => byDriver(db).filter((r) => !q || (r.driver.name + r.driver.mobile + r.driver.license).toLowerCase().includes(q.toLowerCase())), [db, q]);
  const maxTrips = Math.max(1, ...rows.map((r) => r.trips));

  const submit = () => {
    if (!form) return;
    if (!form.name.trim() || !/^[6-9]\d{9}$/.test(form.mobile) || !form.license.trim()) return toast("Name, a valid 10-digit mobile and licence number are required", "error");
    if (db.drivers.some((d) => d.license.replace(/\s/g, "") === form.license.replace(/\s/g, "") && d.id !== form.id)) return toast("This licence number already exists", "error");
    if (form.status === "On Leave" && form.id && db.trips.some((t) => t.driverId === form.id && t.status === "Open")) return toast("Driver has an open trip — close it before marking On Leave", "error");
    const taken = form.vehicleId ? db.drivers.find((d) => d.vehicleId === form.vehicleId && d.id !== form.id) : undefined;
    if (taken) toast(`${L.vehicle[form.vehicleId!]?.number} moved from ${taken.name}`, "info");
    saveDriver({ ...form, vehicleId: form.vehicleId || undefined });
    toast(form.id ? "Driver updated" : "Driver added");
    setForm(null);
  };

  const cols: Column<Row>[] = [
    { key: "n", header: "Driver", render: (r) => <div className="flex items-center gap-3"><Avatar name={r.driver.name} /><div><p className="font-medium text-stone-800">{r.driver.name}</p><p className="text-xs text-stone-400">{r.driver.address}</p></div></div> },
    { key: "m", header: "Mobile", render: (r) => <a href={`tel:${r.driver.mobile}`} className="flex items-center gap-1.5 hover:text-amber-700" onClick={(e) => e.stopPropagation()}><Phone className="size-3.5 text-stone-400" />{r.driver.mobile}</a> },
    {
      key: "l", header: "Licence", render: (r) => {
        const d = daysBetween(TODAY, r.driver.licenseExpiry);
        return <div><p className="font-mono text-xs">{r.driver.license}</p><p className={`text-[11px] ${d <= 60 ? "text-amber-700 font-medium" : "text-stone-400"}`}>Valid till {formatDate(r.driver.licenseExpiry)}</p></div>;
      },
    },
    { key: "v", header: "Assigned vehicle", render: (r) => r.driver.vehicleId ? L.vehicle[r.driver.vehicleId]?.number : <span className="text-stone-300">—</span> },
    {
      key: "t", header: "Trips", render: (r) => (
        <div className="flex w-36 items-center gap-2"><div className="h-1.5 flex-1 rounded-full bg-stone-100"><div className="h-full rounded-full bg-amber-500" style={{ width: `${(r.trips / maxTrips) * 100}%` }} /></div><span className="w-6 text-right tabular-nums text-xs">{r.trips}</span></div>
      ),
    },
    { key: "km", header: "Distance", align: "right", render: (r) => `${formatNum(r.distance)} km` },
    { key: "s", header: "Status", render: (r) => <StatusBadge status={r.driver.status} /> },
    {
      key: "a", header: "", align: "right", render: (r) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={BarChart3} onClick={() => setReport(r.driver.id)}>Report</Button>
          {editable && <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setForm({ ...r.driver, vehicleId: r.driver.vehicleId ?? "" })} aria-label="Edit" />}
        </div>
      ),
    },
  ];

  const rd = report ? L.driver[report] : null;
  const rTrips = report ? db.trips.filter((t) => t.driverId === report).sort((a, b) => b.date.localeCompare(a.date)) : [];
  const rStat = rows.find((r) => r.driver.id === report);

  return (
    <div>
      <PageHeader title="Drivers" description="Driver details, licence validity and vehicle assignment." actions={editable ? <Button icon={Plus} onClick={() => setForm({ ...blank })}>Add Driver</Button> : <ViewOnly />} />
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 p-4">
          <SearchInput value={q} onChange={setQ} placeholder="Search name, mobile, licence…" className="w-full sm:w-80" />
          <p className="hidden text-xs text-stone-500 sm:block">{db.drivers.filter((d) => d.status === "Active").length} active · {db.drivers.filter((d) => d.status === "On Leave").length} on leave</p>
        </div>
        <DataTable columns={cols} rows={rows} rowKey={(r) => r.driver.id} onRowClick={(r) => setReport(r.driver.id)} />
      </Card>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? "Edit driver" : "Add driver"} size="lg"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button onClick={submit}>Save driver</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Driver name *"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Mobile number *"><Input value={form.mobile} maxLength={10} inputMode="numeric" onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") })} /></Field>
            <Field label="Licence number *"><Input value={form.license} onChange={(e) => setForm({ ...form, license: e.target.value.toUpperCase() })} placeholder="MH12 20150012345" /></Field>
            <Field label="Licence valid till"><Input type="date" value={form.licenseExpiry} onChange={(e) => setForm({ ...form, licenseExpiry: e.target.value })} /></Field>
            <Field label="Assign vehicle">
              <Select value={form.vehicleId} onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}>
                <option value="">Not assigned</option>
                {db.vehicles.map((v) => <option key={v.id} value={v.id}>{v.number} · {v.type}</option>)}
              </Select>
            </Field>
            <Field label="Status"><Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Driver["status"] })}><option>Active</option><option>On Leave</option></Select></Field>
            <Field label="Address" className="sm:col-span-2"><Textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="min-h-16" /></Field>
          </div>
        )}
      </Modal>

      <Modal open={!!rd} onClose={() => setReport(null)} size="xl" title={rd ? `Driver report · ${rd.name}` : ""} subtitle={rd ? `Licence ${rd.license}` : ""}>
        {rd && rStat && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Trips", rStat.trips], ["Material moved", `${rStat.qty} brass`], ["Distance", `${formatNum(rStat.distance)} km`], ["Diesel", `${formatNum(Math.round(rStat.diesel))} L`]].map(([k, v]) => (
                <div key={String(k)} className="rounded-xl p-3 ring-1 ring-stone-200"><p className="flex items-center gap-1.5 text-xs text-stone-500"><IdCard className="size-3.5" />{k}</p><p className="mt-1 font-semibold">{v}</p></div>
              ))}
            </div>
            <div className="overflow-hidden rounded-xl ring-1 ring-stone-200">
              <DataTable rows={rTrips} rowKey={(t) => t.id} columns={[
                { key: "n", header: "Trip", render: (t) => <span className="font-medium">{t.tripNo}</span> },
                { key: "d", header: "Date", render: (t) => formatDate(t.date) },
                { key: "v", header: "Vehicle", render: (t) => L.vehicle[t.vehicleId]?.number },
                { key: "r", header: "Route", render: (t) => <span className="text-xs">{t.loadingLocation.split(",")[0]} → {t.unloadingLocation.split(",")[0]}</span> },
                { key: "k", header: "KM", align: "right", render: (t) => t.distance },
                { key: "s", header: "Status", render: (t) => <StatusBadge status={t.status} /> },
              ]} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default withData(DriversPage);
