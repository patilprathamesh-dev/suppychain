"use client";

import { withData } from "@/lib/gate";
import { useEffect, useMemo, useState } from "react";
import { Download, FilePlus2, FileText, Mail, MessageCircle, Printer, Receipt } from "lucide-react";
import { Logo } from "@/components/shell";
import { Button, Card, type Column, DataTable, Modal, PageHeader, SearchInput, StatCard, StatusBadge, Tabs } from "@/components/ui";
import { COMPANY } from "@/lib/data";
import { canInvoice } from "@/lib/rules";
import { useLookups, useStore } from "@/lib/store";
import type { Invoice } from "@/lib/types";
import { amountInWords, formatCompactINR, formatDate, formatINR, orderTotal, paidFor, subtotal, taxAmount, TODAY } from "@/lib/utils";

type InvStatus = "Paid" | "Partially Paid" | "Pending" | "Overdue";

function InvoicesPage() {
  const { db, generateInvoice, toast } = useStore();
  const L = useLookups();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<InvStatus | "All">("All");
  const [openId, setOpenId] = useState<string | null>(null);
  const [genOpen, setGenOpen] = useState(false);

  const statusOf = (inv: Invoice): InvStatus => {
    const o = L.order[inv.orderId];
    const paid = paidFor(o.id, db.payments);
    if (paid >= orderTotal(o)) return "Paid";
    if (inv.dueDate < TODAY) return "Overdue";
    return paid > 0 ? "Partially Paid" : "Pending";
  };

  // Open/generate invoice when arriving from an order (?order=O001)
  const { ready, can } = useStore();
  useEffect(() => {
    if (!ready || !can("invoices")) return;
    const oid = new URLSearchParams(window.location.search).get("order");
    if (oid && L.order[oid] && (canInvoice(L.order[oid]) || db.invoices.some((i) => i.orderId === oid))) {
      const inv = generateInvoice(oid);
      setOpenId(inv.id); // eslint-disable-line react-hooks/set-state-in-effect
      window.history.replaceState(null, "", "/invoices");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const rows = useMemo(() => db.invoices
    .map((inv) => ({ inv, o: L.order[inv.orderId], status: statusOf(inv) }))
    .filter((r) => r.o)
    .filter((r) => tab === "All" || r.status === tab)
    .filter((r) => !q || (r.inv.invoiceNo + L.customer[r.o.customerId]?.name + r.o.orderNo).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.inv.invoiceNo.localeCompare(a.inv.invoiceNo)), // eslint-disable-next-line react-hooks/exhaustive-deps
  [db, tab, q, L]);

  const all = db.invoices.map((inv) => ({ inv, o: L.order[inv.orderId], status: statusOf(inv) })).filter((r) => r.o);
  const totalInvoiced = all.reduce((s, r) => s + orderTotal(r.o), 0);
  const overdue = all.filter((r) => r.status === "Overdue");
  const taxTotal = all.reduce((s, r) => s + taxAmount(r.o), 0);
  const uninvoiced = db.orders.filter((o) => canInvoice(o) && !db.invoices.some((i) => i.orderId === o.id));

  type R = (typeof rows)[number];
  const cols: Column<R>[] = [
    { key: "n", header: "Invoice #", render: (r) => <div><p className="font-medium text-stone-800">{r.inv.invoiceNo}</p><p className="text-xs text-stone-400">{r.o.orderNo}</p></div> },
    { key: "c", header: "Customer", render: (r) => <div><p>{L.customer[r.o.customerId]?.name}</p><p className="font-mono text-[11px] text-stone-400">{L.customer[r.o.customerId]?.gst ?? "Unregistered"}</p></div> },
    { key: "d", header: "Invoice date", render: (r) => formatDate(r.inv.date) },
    { key: "due", header: "Due date", render: (r) => <span className={r.status === "Overdue" ? "font-medium text-red-600" : ""}>{formatDate(r.inv.dueDate)}</span> },
    { key: "tx", header: "Taxable", align: "right", render: (r) => formatINR(subtotal(r.o)) },
    { key: "g", header: "GST", align: "right", render: (r) => formatINR(taxAmount(r.o)) },
    { key: "t", header: "Total", align: "right", render: (r) => <span className="font-semibold">{formatINR(orderTotal(r.o))}</span> },
    { key: "s", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "a", header: "", align: "right", render: (r) => <Button size="sm" variant="ghost" icon={FileText} onClick={(e) => { e.stopPropagation(); setOpenId(r.inv.id); }}>View</Button> },
  ];

  const inv = openId ? db.invoices.find((i) => i.id === openId) : undefined;

  return (
    <div>
      <PageHeader
        title="Invoices"
        description="GST tax invoices generated from delivered orders."
        actions={<Button icon={FilePlus2} onClick={() => setGenOpen(true)}>Generate Invoice{uninvoiced.length ? ` (${uninvoiced.length})` : ""}</Button>}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Invoices raised" value={db.invoices.length} icon={Receipt} tone="amber" />
        <StatCard label="Total invoiced" value={formatCompactINR(totalInvoiced)} icon={FileText} tone="blue" />
        <StatCard label="GST collected" value={formatCompactINR(taxTotal)} icon={FileText} tone="violet" hint="CGST + SGST @ 2.5% each" />
        <StatCard label="Overdue invoices" value={overdue.length} icon={Receipt} tone="red" hint={`${formatINR(overdue.reduce((s, r) => s + orderTotal(r.o) - paidFor(r.o.id, db.payments), 0))} pending`} />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
          <Tabs value={tab} onChange={setTab} tabs={(["All", "Paid", "Partially Paid", "Pending", "Overdue"] as const).map((t) => ({ value: t, label: t, count: t === "All" ? all.length : all.filter((r) => r.status === t).length }))} />
          <SearchInput value={q} onChange={setQ} placeholder="Invoice #, customer, order…" className="xl:w-72" />
        </div>
        <DataTable columns={cols} rows={rows} rowKey={(r) => r.inv.id} onRowClick={(r) => setOpenId(r.inv.id)} />
      </Card>

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Generate invoice" subtitle="Orders that are delivered or in progress without an invoice">
        <div className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">
          {uninvoiced.length === 0 && <p className="p-6 text-center text-sm text-stone-400">All eligible orders are invoiced 🎉</p>}
          {uninvoiced.map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-medium">{o.orderNo} · {L.customer[o.customerId]?.name}</p>
                <p className="text-xs text-stone-500">{L.material[o.materialId]?.name} · {o.quantity} br · {formatINR(orderTotal(o))} <StatusBadge status={o.status} /></p>
              </div>
              <Button size="sm" onClick={() => { const i = generateInvoice(o.id); toast(`Invoice ${i.invoiceNo} generated`); setGenOpen(false); setOpenId(i.id); }}>Generate</Button>
            </div>
          ))}
        </div>
      </Modal>

      <Modal open={!!inv} onClose={() => setOpenId(null)} size="xl" title={inv ? `Invoice ${inv.invoiceNo}` : ""} subtitle="Tax invoice preview"
        footer={inv && <InvoiceActions inv={inv} />}>
        {inv && <InvoiceDocument inv={inv} />}
      </Modal>
    </div>
  );
}

function InvoiceActions({ inv }: { inv: Invoice }) {
  const { db, toast } = useStore();
  const L = useLookups();
  const o = L.order[inv.orderId];
  const c = L.customer[o.customerId];
  const due = orderTotal(o) - paidFor(o.id, db.payments);
  const msg = `Dear ${c.contactPerson || c.name},\n\nPlease find invoice ${inv.invoiceNo} dated ${formatDate(inv.date)} for ${L.material[o.materialId]?.name} (${o.quantity} ${L.material[o.materialId]?.unit}).\nInvoice amount: ${formatINR(orderTotal(o))}\nBalance due: ${formatINR(due)}\nDue date: ${formatDate(inv.dueDate)}\n\nThank you,\n${COMPANY.name}\n${COMPANY.phone}`;
  return (
    <div className="flex w-full flex-wrap justify-end gap-2">
      <Button variant="secondary" icon={MessageCircle} onClick={() => window.open(`https://wa.me/91${c.mobile}?text=${encodeURIComponent(msg)}`, "_blank")}>WhatsApp</Button>
      <Button variant="secondary" icon={Mail} onClick={() => { window.location.href = `mailto:${c.email ?? ""}?subject=${encodeURIComponent(`Invoice ${inv.invoiceNo} — ${COMPANY.name}`)}&body=${encodeURIComponent(msg)}`; }}>Email</Button>
      <Button variant="secondary" icon={Download} onClick={() => { toast("Choose “Save as PDF” in the print dialog", "info"); setTimeout(() => window.print(), 400); }}>Download PDF</Button>
      <Button variant="dark" icon={Printer} onClick={() => window.print()}>Print</Button>
    </div>
  );
}

function InvoiceDocument({ inv }: { inv: Invoice }) {
  const { db } = useStore();
  const L = useLookups();
  const o = L.order[inv.orderId];
  const c = L.customer[o.customerId];
  const m = L.material[o.materialId];
  const trips = db.trips.filter((t) => t.orderId === o.id);
  const pays = db.payments.filter((p) => p.orderId === o.id).sort((a, b) => a.date.localeCompare(b.date) || (a.type === "Advance" ? -1 : 1));
  const paid = pays.reduce((s, p) => s + p.amount, 0);
  const tax = taxAmount(o);
  const total = orderTotal(o);

  return (
    <div id="print-area" className="mx-auto max-w-[820px] bg-surface text-[13px] text-stone-800 ring-1 ring-stone-200 sm:p-8 p-4 rounded-xl">
      <div className="flex flex-col justify-between gap-6 border-b-2 border-stone-900 pb-5 sm:flex-row">
        <div>
          <Logo />
          <p className="mt-3 text-base font-bold">{COMPANY.name}</p>
          <p className="max-w-xs text-xs text-stone-500">{COMPANY.address}</p>
          <p className="text-xs text-stone-500">{COMPANY.phone} · {COMPANY.email}</p>
          <p className="mt-1 text-xs"><b>GSTIN:</b> {COMPANY.gst}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-2xl font-bold tracking-tight text-stone-900">TAX INVOICE</p>
          <p className="text-xs text-stone-500">Original for recipient</p>
          <table className="mt-3 text-xs sm:ml-auto">
            <tbody>
              {[["Invoice No.", inv.invoiceNo], ["Invoice Date", formatDate(inv.date)], ["Due Date", formatDate(inv.dueDate)], ["Order Ref.", o.orderNo], ["Place of Supply", "Maharashtra (27)"]].map(([k, v]) => (
                <tr key={k}><td className="pr-3 text-stone-500 sm:text-right">{k}</td><td className="font-medium">{v}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 py-5 sm:grid-cols-2">
        <div className="rounded-lg bg-stone-50 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">Bill to</p>
          <p className="mt-1 font-semibold">{c.name}</p>
          <p className="text-xs text-stone-600">{c.address}</p>
          <p className="text-xs text-stone-600">Contact: {c.contactPerson} · +91 {c.mobile}</p>
          <p className="mt-1 text-xs"><b>GSTIN:</b> {c.gst ?? "Unregistered"}</p>
        </div>
        <div className="rounded-lg bg-stone-50 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">Ship to / Site</p>
          <p className="mt-1 text-xs text-stone-600">{o.deliveryAddress}</p>
          <p className="mt-2 text-xs text-stone-600">Delivered in <b>{trips.length}</b> trips{trips.length ? ` · Challans ${trips[0].loadingChallan}${trips.length > 1 ? ` – ${trips.at(-1)!.loadingChallan}` : ""}` : ""}</p>
          {o.vehicleId && <p className="text-xs text-stone-600">Vehicle: {L.vehicle[o.vehicleId]?.number}</p>}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-stone-900 text-left text-stone-50">
              <th className="px-3 py-2 font-medium">#</th><th className="px-3 py-2 font-medium">Description</th><th className="px-3 py-2 font-medium">HSN</th>
              <th className="px-3 py-2 text-right font-medium">Qty</th><th className="px-3 py-2 font-medium">Unit</th><th className="px-3 py-2 text-right font-medium">Rate</th><th className="px-3 py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-stone-200">
              <td className="px-3 py-3">1</td>
              <td className="px-3 py-3"><p className="font-medium">{m.name}</p><p className="text-stone-500">{m.category} — supplied & transported to site</p></td>
              <td className="px-3 py-3">{m.hsn}</td>
              <td className="px-3 py-3 text-right tabular-nums">{o.quantity}</td>
              <td className="px-3 py-3">{m.unit}</td>
              <td className="px-3 py-3 text-right tabular-nums">{formatINR(o.rate)}</td>
              <td className="px-3 py-3 text-right tabular-nums">{formatINR(subtotal(o))}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-6 sm:grid-cols-[1fr_280px]">
        <div className="space-y-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">Amount in words</p>
            <p className="font-medium">{amountInWords(total)}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">Payment summary</p>
            <table className="mt-1 w-full max-w-sm text-xs">
              <tbody>
                {pays.map((p) => <tr key={p.id}><td className="py-0.5">{formatDate(p.date)} · {p.type} ({p.mode})</td><td className="text-right tabular-nums">{formatINR(p.amount)}</td></tr>)}
                {pays.length === 0 && <tr><td className="py-0.5 text-stone-400">No payments received yet</td></tr>}
                <tr className="border-t border-stone-200 font-semibold"><td className="pt-1">Balance due</td><td className={`pt-1 text-right tabular-nums ${total - paid > 0 ? "text-red-600" : "text-emerald-700"}`}>{total - paid > 0 ? formatINR(total - paid) : "Nil — fully paid"}</td></tr>
              </tbody>
            </table>
          </div>
          <div className="text-xs text-stone-500">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">Bank details</p>
            <p>{COMPANY.bank.name}, {COMPANY.bank.branch} · A/c {COMPANY.bank.account} · IFSC {COMPANY.bank.ifsc}</p>
          </div>
        </div>
        <div>
          <table className="w-full text-xs">
            <tbody className="[&_td]:py-1.5">
              <tr><td className="text-stone-500">Taxable value</td><td className="text-right tabular-nums">{formatINR(subtotal(o))}</td></tr>
              <tr><td className="text-stone-500">CGST @ {o.gstRate / 2}%</td><td className="text-right tabular-nums">{formatINR(tax / 2)}</td></tr>
              <tr><td className="text-stone-500">SGST @ {o.gstRate / 2}%</td><td className="text-right tabular-nums">{formatINR(tax - Math.round(tax / 2))}</td></tr>
              <tr className="border-t-2 border-stone-900 text-sm font-bold"><td className="pt-2">Grand total</td><td className="pt-2 text-right tabular-nums">{formatINR(total)}</td></tr>
              <tr className="text-emerald-700"><td>Received</td><td className="text-right tabular-nums">− {formatINR(paid)}</td></tr>
            </tbody>
          </table>
          <div className="mt-10 border-t border-stone-300 pt-2 text-center text-xs text-stone-500">For {COMPANY.name}<br />Authorised Signatory</div>
        </div>
      </div>
      <p className="mt-6 border-t border-stone-100 pt-3 text-center text-[10px] text-stone-400">This is a computer-generated invoice. Subject to Pune jurisdiction. Goods once delivered will not be taken back.</p>
    </div>
  );
}

export default withData(InvoicesPage);
