"use client";

import { withData } from "@/lib/gate";
import { useMemo, useState } from "react";
import { Building2, Download, History, Pencil, Phone, Plus, Users } from "lucide-react";
import { Avatar, Badge, Button, Card, type Column, DataTable, Detail, Field, Input, Modal, PageHeader, SearchInput, StatCard, StatusBadge, Textarea, ViewOnly } from "@/components/ui";
import { byCustomer } from "@/lib/analytics";
import { useOpenOnNewParam, useSearchQuery } from "@/lib/hooks";
import { customerError } from "@/lib/rules";
import { useLookups, useStore } from "@/lib/store";
import type { Customer } from "@/lib/types";
import { downloadCSV, formatCompactINR, formatDate, formatINR, orderTotal, paymentStatus } from "@/lib/utils";

type Row = ReturnType<typeof byCustomer>[number];
const empty = { name: "", mobile: "", address: "", gst: "", contactPerson: "", email: "" };

function CustomersPage() {
  const { db, saveCustomer, toast, canEdit } = useStore();
  const editable = canEdit("customers");
  const L = useLookups();
  const [q, setQ] = useSearchQuery();
  const [form, setForm] = useState<(typeof empty & { id?: string }) | null>(null);
  const [view, setView] = useState<Customer | null>(null);
  useOpenOnNewParam(() => { if (editable) setForm({ ...empty }); });

  const rows = useMemo(() => {
    const s = q.toLowerCase();
    return byCustomer(db)
      .filter((r) => !s || [r.customer.name, r.customer.mobile, r.customer.contactPerson, r.customer.gst ?? "", r.customer.address].join(" ").toLowerCase().includes(s))
      .sort((a, b) => b.billed - a.billed);
  }, [db, q]);

  const all = byCustomer(db);
  const withGst = db.customers.filter((c) => c.gst).length;

  const submit = () => {
    if (!form) return;
    const err = customerError(db, form);
    if (err) return toast(err, "error");
    saveCustomer({ ...form, name: form.name.trim(), gst: form.gst?.toUpperCase() || undefined, email: form.email || undefined });
    toast(form.id ? "Customer updated" : "Customer added");
    setForm(null);
  };

  const cols: Column<Row>[] = [
    {
      key: "name", header: "Customer", render: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.customer.name} />
          <div>
            <p className="font-medium text-stone-800">{r.customer.name}</p>
            <p className="text-xs text-stone-500">{r.customer.contactPerson}</p>
          </div>
        </div>
      ),
    },
    { key: "mobile", header: "Mobile", render: (r) => <span className="tabular-nums">+91 {r.customer.mobile}</span> },
    { key: "gst", header: "GSTIN", render: (r) => r.customer.gst ? <span className="font-mono text-xs">{r.customer.gst}</span> : <Badge dot={false}>Unregistered</Badge> },
    { key: "orders", header: "Orders", align: "right", render: (r) => r.orders },
    { key: "billed", header: "Total Billed", align: "right", render: (r) => formatINR(r.billed) },
    { key: "due", header: "Outstanding", align: "right", render: (r) => <span className={r.outstanding > 0 ? "font-medium text-red-600" : "text-stone-400"}>{formatINR(r.outstanding)}</span> },
    { key: "last", header: "Last Order", render: (r) => <span className="text-stone-500">{r.lastOrder ? formatDate(r.lastOrder) : "—"}</span> },
    {
      key: "act", header: "", align: "right", render: (r) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="ghost" icon={History} onClick={() => setView(r.customer)}>History</Button>
          {editable && <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setForm({ ...empty, ...r.customer, gst: r.customer.gst ?? "", email: r.customer.email ?? "" })} aria-label="Edit" />}
        </div>
      ),
    },
  ];

  const history = view ? db.orders.filter((o) => o.customerId === view.id).sort((a, b) => b.date.localeCompare(a.date)) : [];
  const viewStats = view ? all.find((r) => r.customer.id === view.id) : undefined;

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Builders, contractors and individual buyers you supply to."
        actions={<>
          <Button variant="secondary" icon={Download} onClick={() => downloadCSV("customers.csv", [["Name", "Contact", "Mobile", "GSTIN", "Address", "Orders", "Billed", "Outstanding"], ...rows.map((r) => [r.customer.name, r.customer.contactPerson, r.customer.mobile, r.customer.gst ?? "", r.customer.address, r.orders, r.billed, r.outstanding])])}>Export</Button>
          {editable ? <Button icon={Plus} onClick={() => setForm({ ...empty })}>Add Customer</Button> : <ViewOnly />}
        </>}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3">
        <StatCard label="Total Customers" value={db.customers.length} icon={Users} tone="amber" />
        <StatCard label="GST Registered" value={`${withGst} / ${db.customers.length}`} icon={Building2} tone="blue" />
        <StatCard label="Total Receivable" value={formatCompactINR(all.reduce((s, r) => s + r.outstanding, 0))} icon={Phone} tone="red" />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput value={q} onChange={setQ} placeholder="Search by name, mobile, GSTIN, area…" className="sm:w-96" />
          <p className="text-xs text-stone-500">{rows.length} of {db.customers.length} customers</p>
        </div>
        <DataTable columns={cols} rows={rows} rowKey={(r) => r.customer.id} onRowClick={(r) => setView(r.customer)} />
      </Card>

      {/* Add / edit */}
      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.id ? "Edit customer" : "Add new customer"}
        subtitle="Customer details appear on orders and invoices"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button onClick={submit}>{form?.id ? "Save changes" : "Add customer"}</Button></>}
      >
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Customer / Firm name *" className="sm:col-span-2"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Shree Ganesh Constructions" /></Field>
            <Field label="Contact person"><Input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></Field>
            <Field label="Mobile number *"><Input value={form.mobile} maxLength={10} inputMode="numeric" onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") })} placeholder="10-digit mobile" /></Field>
            <Field label="GST number" hint="Optional — required for B2B tax invoice"><Input value={form.gst} onChange={(e) => setForm({ ...form, gst: e.target.value.toUpperCase() })} placeholder="27AABCS1234F1Z5" maxLength={15} /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="For invoice emails" /></Field>
            <Field label="Address / Site location" className="sm:col-span-2"><Textarea value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          </div>
        )}
      </Modal>

      {/* History */}
      <Modal open={!!view} onClose={() => setView(null)} title={view?.name ?? ""} subtitle="Customer profile & order history" size="xl">
        {view && viewStats && (
          <div className="space-y-6">
            <dl className="grid gap-4 rounded-xl bg-stone-50 p-4 sm:grid-cols-4">
              <Detail label="Contact" value={view.contactPerson} />
              <Detail label="Mobile" value={`+91 ${view.mobile}`} />
              <Detail label="GSTIN" value={view.gst} />
              <Detail label="Customer since" value={formatDate(view.createdAt)} />
              <div className="sm:col-span-4"><Detail label="Address" value={view.address} /></div>
            </dl>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Orders", viewStats.orders], ["Quantity", `${viewStats.qty} brass`], ["Billed", formatINR(viewStats.billed)], ["Outstanding", formatINR(viewStats.outstanding)]].map(([k, v]) => (
                <div key={k} className="rounded-xl p-3 ring-1 ring-stone-200"><p className="text-xs text-stone-500">{k}</p><p className="mt-1 font-semibold tabular-nums">{v}</p></div>
              ))}
            </div>
            <div className="overflow-hidden rounded-xl ring-1 ring-stone-200">
              <DataTable
                rows={history}
                rowKey={(o) => o.id}
                empty="No orders yet"
                columns={[
                  { key: "no", header: "Order", render: (o) => <span className="font-medium">{o.orderNo}</span> },
                  { key: "d", header: "Date", render: (o) => formatDate(o.date) },
                  { key: "m", header: "Material", render: (o) => `${L.material[o.materialId]?.name} · ${o.quantity} br` },
                  { key: "a", header: "Amount", align: "right", render: (o) => formatINR(orderTotal(o)) },
                  { key: "s", header: "Status", render: (o) => <StatusBadge status={o.status} /> },
                  { key: "p", header: "Payment", render: (o) => o.status === "Cancelled" ? "—" : <StatusBadge status={paymentStatus(o, db.payments)} /> },
                ]}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default withData(CustomersPage);
