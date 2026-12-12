"use client";

import { withData } from "@/lib/gate";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Ban, CheckCircle2, Download, FileText, Pencil, Plus, RotateCcw, Route, Truck } from "lucide-react";
import { Button, Card, type Column, DataTable, Detail, Field, Input, Modal, PageHeader, SearchInput, Select, StatusBadge, Tabs, Textarea } from "@/components/ui";
import { useOpenOnNewParam, useSearchQuery } from "@/lib/hooks";
import { canInvoice, orderEditError, statusChangeError } from "@/lib/rules";
import { useLookups, useStore } from "@/lib/store";
import type { Order, OrderStatus, PaymentMode } from "@/lib/types";
import { downloadCSV, formatDate, formatINR, orderTotal, paidFor, paymentStatus, subtotal, taxAmount, todayLocal } from "@/lib/utils";

type Form = {
  id?: string; date: string; customerId: string; materialId: string; quantity: number; rate: number; gstRate: number;
  deliveryAddress: string; status: OrderStatus; vehicleId: string; driverId: string; notes: string; advance: number; advanceMode: PaymentMode; advanceRef: string;
};

function OrdersPage() {
  const { db, saveOrder, setOrderStatus, toast, can, isAdmin } = useStore();
  const L = useLookups();
  const [q, setQ] = useSearchQuery();
  const [tab, setTab] = useState<OrderStatus | "All">("All");
  const [form, setForm] = useState<Form | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const view = viewId ? L.order[viewId] : null;

  const openNew = () => setForm({
    date: todayLocal(), customerId: "", materialId: "", quantity: 1, rate: 0, gstRate: 5, deliveryAddress: "",
    status: "Pending", vehicleId: "", driverId: "", notes: "", advance: 0, advanceMode: "UPI", advanceRef: "",
  });
  useOpenOnNewParam(openNew);

  const rows = useMemo(() => {
    const s = q.toLowerCase();
    return [...db.orders]
      .filter((o) => tab === "All" || o.status === tab)
      .filter((o) => !s || [o.orderNo, L.customer[o.customerId]?.name, L.material[o.materialId]?.name, o.deliveryAddress].join(" ").toLowerCase().includes(s))
      .sort((a, b) => b.date.localeCompare(a.date) || b.orderNo.localeCompare(a.orderNo));
  }, [db.orders, tab, q, L]);

  const count = (s: OrderStatus) => db.orders.filter((o) => o.status === s).length;

  const submit = () => {
    if (!form) return;
    if (!form.customerId || !form.materialId) return toast("Select a customer and a material", "error");
    if (!form.deliveryAddress.trim()) return toast("Delivery address is required", "error");
    const existing = form.id ? L.order[form.id] : undefined;
    const err = orderEditError(db, existing, form, form.id ? 0 : form.advance)
      ?? (existing ? statusChangeError(db, existing, form.status) : null);
    if (err) return toast(err, "error");
    if (form.advance > 0 && !form.id && form.advanceMode !== "Cash" && !form.advanceRef.trim()) return toast("Enter the UTR / UPI / cheque reference for the advance", "error");
    const { advance, advanceMode, advanceRef, vehicleId, driverId, ...rest } = form;
    const o = saveOrder({ ...rest, vehicleId: vehicleId || undefined, driverId: driverId || undefined }, form.id ? undefined : { amount: advance, mode: advanceMode, reference: advanceRef });
    toast(form.id ? `Order ${o.orderNo} updated` : `Order ${o.orderNo} created`);
    setForm(null);
  };

  const preview = form ? { quantity: form.quantity, rate: form.rate, gstRate: form.gstRate } as Order : null;

  const cols: Column<Order>[] = [
    { key: "no", header: "Order #", render: (o) => <div><p className="font-medium text-stone-800">{o.orderNo}</p><p className="text-xs text-stone-400">{formatDate(o.date)}</p></div> },
    { key: "c", header: "Customer", render: (o) => <div><p className="text-stone-800">{L.customer[o.customerId]?.name}</p><p className="max-w-48 truncate text-xs text-stone-400">{o.deliveryAddress}</p></div> },
    { key: "m", header: "Material", render: (o) => L.material[o.materialId]?.name },
    { key: "q", header: "Qty × Rate", align: "right", render: (o) => <div><p>{o.quantity} {L.material[o.materialId]?.unit === "Ton" ? "t" : "br"}</p><p className="text-xs text-stone-400">@ {formatINR(o.rate)}</p></div> },
    { key: "t", header: "Total", align: "right", render: (o) => <span className="font-medium text-stone-900">{formatINR(orderTotal(o))}</span> },
    { key: "v", header: "Vehicle", render: (o) => o.vehicleId ? <span className="text-xs">{L.vehicle[o.vehicleId]?.number}</span> : <span className="text-xs text-stone-300">Unassigned</span> },
    { key: "s", header: "Status", render: (o) => <StatusBadge status={o.status} /> },
    { key: "p", header: "Payment", render: (o) => o.status === "Cancelled" ? <span className="text-stone-300">—</span> : <StatusBadge status={paymentStatus(o, db.payments)} /> },
  ];

  const vTrips = view ? db.trips.filter((t) => t.orderId === view.id) : [];
  const vPays = view ? db.payments.filter((p) => p.orderId === view.id) : [];
  const vInvoice = view ? db.invoices.find((i) => i.orderId === view.id) : undefined;
  const delivered = vTrips.reduce((s, t) => s + t.quantity, 0);
  const remaining = view ? Math.max(0, view.quantity - delivered) : 0;
  const balance = view ? orderTotal(view) - paidFor(view.id, db.payments) : 0;

  const changeStatus = (id: string, status: OrderStatus, ok: string) => {
    const err = setOrderStatus(id, status);
    if (err) toast(err, "error");
    else toast(ok, status === "Cancelled" ? "info" : "success");
  };

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Track every booking from confirmation to delivery."
        actions={<>
          <Button variant="secondary" icon={Download} onClick={() => downloadCSV("orders.csv", [["Order", "Date", "Customer", "Material", "Qty", "Rate", "GST%", "Total", "Status", "Payment"], ...rows.map((o) => [o.orderNo, o.date, L.customer[o.customerId]?.name, L.material[o.materialId]?.name, o.quantity, o.rate, o.gstRate, orderTotal(o), o.status, paymentStatus(o, db.payments)])])}>Export</Button>
          <Button icon={Plus} onClick={openNew}>New Order</Button>
        </>}
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "All", label: "All", count: db.orders.length },
              { value: "Pending", label: "Pending", count: count("Pending") },
              { value: "In Progress", label: "In Progress", count: count("In Progress") },
              { value: "Completed", label: "Completed", count: count("Completed") },
              { value: "Cancelled", label: "Cancelled", count: count("Cancelled") },
            ]}
          />
          <SearchInput value={q} onChange={setQ} placeholder="Search order #, customer, material…" className="xl:w-80" />
        </div>
        <DataTable columns={cols} rows={rows} rowKey={(o) => o.id} onRowClick={(o) => setViewId(o.id)} />
      </Card>

      {/* Create / edit */}
      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        size="lg"
        title={form?.id ? "Edit order" : "Create new order"}
        subtitle="Order number is generated automatically"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button onClick={submit}>{form?.id ? "Save changes" : "Create order"}</Button></>}
      >
        {form && preview && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Customer *">
                <Select value={form.customerId} onChange={(e) => { const c = L.customer[e.target.value]; setForm({ ...form, customerId: e.target.value, deliveryAddress: c?.address ?? "" }); }}>
                  <option value="">Select customer</option>
                  {db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Order date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
              <Field label="Material *">
                <Select value={form.materialId} onChange={(e) => { const m = L.material[e.target.value]; setForm({ ...form, materialId: e.target.value, rate: m?.rate ?? 0, gstRate: m?.gstRate ?? 5 }); }}>
                  <option value="">Select material</option>
                  {db.materials.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name} — ₹{m.rate}/{m.unit}</option>)}
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={`Quantity (${L.material[form.materialId]?.unit ?? "Brass"})`}><Input type="number" min={0} step="0.5" value={form.quantity || ""} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} /></Field>
                <Field label="Rate / unit (₹)"><Input type="number" min={0} value={form.rate || ""} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} /></Field>
              </div>
              <Field label="Delivery address" className="sm:col-span-2"><Textarea value={form.deliveryAddress} onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })} className="min-h-16" /></Field>
            </div>

            <div className="rounded-xl bg-stone-50 p-4 ring-1 ring-stone-100">
              <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500"><Truck className="size-3.5" />Dispatch (optional)</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Assign vehicle">
                  <Select value={form.vehicleId} onChange={(e) => {
                    const d = db.drivers.find((x) => x.vehicleId === e.target.value);
                    setForm({ ...form, vehicleId: e.target.value, driverId: d?.id ?? form.driverId });
                  }}>
                    <option value="">Not assigned</option>
                    {db.vehicles.map((v) => <option key={v.id} value={v.id} disabled={v.status === "Maintenance"}>{v.number} · {v.capacity} br · {v.status}</option>)}
                  </Select>
                </Field>
                <Field label="Assign driver">
                  <Select value={form.driverId} onChange={(e) => setForm({ ...form, driverId: e.target.value })}>
                    <option value="">Not assigned</option>
                    {db.drivers.map((d) => <option key={d.id} value={d.id} disabled={d.status === "On Leave"}>{d.name}{d.status === "On Leave" ? " (On leave)" : ""}</option>)}
                  </Select>
                </Field>
                {form.id && (
                  <Field label="Status">
                    <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as OrderStatus })}>
                      {["Pending", "In Progress", "Completed", "Cancelled"].map((s) => <option key={s}>{s}</option>)}
                    </Select>
                  </Field>
                )}
              </div>
            </div>

            {!form.id && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Advance received (₹)"><Input type="number" min={0} value={form.advance || ""} onChange={(e) => setForm({ ...form, advance: Number(e.target.value) })} placeholder="0" /></Field>
                <Field label="Advance mode"><Select value={form.advanceMode} onChange={(e) => setForm({ ...form, advanceMode: e.target.value as PaymentMode })}>{["Cash", "UPI", "NEFT", "Cheque"].map((m) => <option key={m}>{m}</option>)}</Select></Field>
                {form.advance > 0 && form.advanceMode !== "Cash" && <Field label={form.advanceMode === "Cheque" ? "Cheque number *" : "UTR / Transaction ID *"} className="sm:col-span-2"><Input value={form.advanceRef} onChange={(e) => setForm({ ...form, advanceRef: e.target.value })} /></Field>}
              </div>
            )}

            <div className="rounded-xl bg-stone-50 p-4 text-sm text-stone-600 ring-1 ring-stone-200">
              <div className="flex justify-between"><span>Subtotal ({form.quantity || 0} × {formatINR(form.rate || 0)})</span><span className="tabular-nums">{formatINR(subtotal(preview))}</span></div>
              <div className="mt-1 flex justify-between"><span>GST @ {form.gstRate}% (CGST {form.gstRate / 2}% + SGST {form.gstRate / 2}%)</span><span className="tabular-nums">{formatINR(taxAmount(preview))}</span></div>
              {form.advance > 0 && <div className="mt-1 flex justify-between text-emerald-700"><span>Less: Advance</span><span className="tabular-nums">− {formatINR(form.advance)}</span></div>}
              <div className="mt-3 flex justify-between border-t border-stone-200 pt-3 text-base font-semibold text-stone-900"><span>Order total</span><span className="tabular-nums text-amber-700">{formatINR(orderTotal(preview))}</span></div>
            </div>
          </div>
        )}
      </Modal>

      {/* Order details */}
      <Modal
        open={!!view}
        onClose={() => setViewId(null)}
        size="xl"
        title={view ? `Order ${view.orderNo}` : ""}
        subtitle={view ? `${L.customer[view.customerId]?.name} · placed ${formatDate(view.date)}` : ""}
        footer={view && <>
          {isAdmin && (view.status === "Pending" || view.status === "In Progress") && <Button variant="ghost" icon={Ban} className="sm:mr-auto text-red-600" onClick={() => changeStatus(view.id, "Cancelled", "Order cancelled")}>Cancel order</Button>}
          {view.status !== "Cancelled" && <Button variant="secondary" icon={Pencil} onClick={() => { setViewId(null); setForm({ ...view, vehicleId: view.vehicleId ?? "", driverId: view.driverId ?? "", notes: view.notes ?? "", advance: 0, advanceMode: "UPI", advanceRef: "" }); }}>Edit</Button>}
          {isAdmin && view.status === "Cancelled" && <Button variant="secondary" icon={RotateCcw} onClick={() => changeStatus(view.id, "Pending", "Order re-opened as Pending")}>Re-open order</Button>}
          {view.status === "Pending" && can("trips") && <Link onClick={() => setViewId(null)} href={`/trips?new=1&order=${view.id}`}><Button icon={Route}>Dispatch trip</Button></Link>}
          {view.status === "In Progress" && remaining > 0 && can("trips") && <Link onClick={() => setViewId(null)} href={`/trips?new=1&order=${view.id}`}><Button variant="secondary" icon={Route}>Add trip ({remaining} br left)</Button></Link>}
          {view.status === "In Progress" && <Button icon={CheckCircle2} onClick={() => changeStatus(view.id, "Completed", "Order marked Completed")}>Mark completed</Button>}
        </>}
      >
        {view && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge status={view.status} />{view.status !== "Cancelled" && <StatusBadge status={paymentStatus(view, db.payments)} />}</div>
            <dl className="grid gap-4 rounded-xl bg-stone-50 p-4 sm:grid-cols-4">
              <Detail label="Material" value={L.material[view.materialId]?.name} />
              <Detail label="Quantity" value={`${view.quantity} ${L.material[view.materialId]?.unit}`} />
              <Detail label="Rate" value={`${formatINR(view.rate)} / ${L.material[view.materialId]?.unit}`} />
              <Detail label="Order total" value={<b>{formatINR(orderTotal(view))}</b>} />
              <Detail label="Vehicle" value={view.vehicleId && L.vehicle[view.vehicleId]?.number} />
              <Detail label="Driver" value={view.driverId && L.driver[view.driverId]?.name} />
              <Detail label="Delivered" value={`${delivered} / ${view.quantity} ${L.material[view.materialId]?.unit}`} />
              <Detail label="Balance due" value={<span className="text-red-600 font-medium">{formatINR(Math.max(0, orderTotal(view) - paidFor(view.id, db.payments)))}</span>} />
              <div className="sm:col-span-4"><Detail label="Delivery address" value={view.deliveryAddress} /></div>
            </dl>

            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between"><h4 className="flex items-center gap-2 text-sm font-semibold"><Route className="size-4 text-stone-400" />Trips ({vTrips.length})</h4>{can("trips") && remaining > 0 && (view.status === "Pending" || view.status === "In Progress") && <Link onClick={() => setViewId(null)} href={`/trips?new=1&order=${view.id}`} className="text-xs font-medium text-amber-700 hover:underline">+ Add trip</Link>}</div>
                <div className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">
                  {vTrips.length === 0 && <p className="p-4 text-center text-sm text-stone-400">No trips yet</p>}
                  {vTrips.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                      <div><p className="font-medium">{t.tripNo}</p><p className="text-xs text-stone-400">{formatDate(t.date)} · {t.loadingChallan} → {t.unloadingChallan || "pending"}</p></div>
                      <div className="text-right"><p className="text-xs tabular-nums">{t.quantity} br · {t.distance} km</p><StatusBadge status={t.status} /></div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between"><h4 className="text-sm font-semibold">Payments ({vPays.length})</h4>{can("payments") && view.status !== "Cancelled" && balance > 0 && <Link onClick={() => setViewId(null)} href={`/payments?new=1&order=${view.id}`} className="text-xs font-medium text-amber-700 hover:underline">+ Record payment</Link>}</div>
                <div className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">
                  {vPays.length === 0 && <p className="p-4 text-center text-sm text-stone-400">No payments received</p>}
                  {vPays.map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div><p className="font-medium">{p.receiptNo} <span className="font-normal text-stone-400">· {p.type}</span></p><p className="text-xs text-stone-400">{formatDate(p.date)} · {p.mode} {p.reference}</p></div>
                      <p className="font-medium tabular-nums text-emerald-700">{formatINR(p.amount)}</p>
                    </div>
                  ))}
                </div>
                {can("invoices") && (vInvoice || canInvoice(view)) && (
                  <Link onClick={() => setViewId(null)} href={`/invoices?order=${view.id}`} className="mt-3 block">
                    <Button variant="dark" icon={FileText} className="w-full">{vInvoice ? `View invoice ${vInvoice.invoiceNo}` : "Generate invoice"}</Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default withData(OrdersPage);
