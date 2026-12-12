"use client";

import { withData } from "@/lib/gate";
import { useMemo, useState } from "react";
import { Banknote, CreditCard, HandCoins, Plus, Smartphone, Wallet } from "lucide-react";
import { CustomerLedger } from "@/components/ledger";
import { Button, Card, type Column, DataTable, Field, Input, Modal, PageHeader, SearchInput, Select, StatCard, StatusBadge, Tabs } from "@/components/ui";
import { summary } from "@/lib/analytics";
import { useOpenOnNewParam } from "@/lib/hooks";
import { useLookups, useStore } from "@/lib/store";
import type { Order, Payment, PaymentMode } from "@/lib/types";
import { formatCompactINR, formatDate, formatINR, orderTotal, paidFor, paymentStatus, todayLocal } from "@/lib/utils";

type View = "balances" | "receipts" | "ledger";
type Form = { orderId: string; amount: number; mode: PaymentMode; type: Payment["type"]; date: string; reference: string };

const MODE_ICON: Record<PaymentMode, typeof Wallet> = { Cash: Banknote, UPI: Smartphone, NEFT: CreditCard, Cheque: CreditCard };

function PaymentsPage() {
  const { db, addPayment, toast } = useStore();
  const L = useLookups();
  const [view, setView] = useState<View>("balances");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const s = useMemo(() => summary(db), [db]);

  const openNew = (orderId = "") => {
    const o = L.order[orderId];
    setForm({ orderId, amount: o ? orderTotal(o) - paidFor(o.id, db.payments) : 0, mode: "UPI", type: "Payment", date: todayLocal(), reference: "" });
  };
  useOpenOnNewParam(() => openNew(new URLSearchParams(window.location.search).get("order") ?? ""));

  const orderRows = useMemo(() => db.orders
    .filter((o) => o.status !== "Cancelled")
    .map((o) => {
      const ps = db.payments.filter((p) => p.orderId === o.id);
      const advance = ps.filter((p) => p.type === "Advance").reduce((a, p) => a + p.amount, 0);
      const cash = ps.filter((p) => p.type === "Payment" && p.mode === "Cash").reduce((a, p) => a + p.amount, 0);
      const online = ps.filter((p) => p.type === "Payment" && p.mode !== "Cash").reduce((a, p) => a + p.amount, 0);
      const total = orderTotal(o);
      return { o, total, advance, cash, online, balance: total - advance - cash - online, status: paymentStatus(o, db.payments), last: ps.map((p) => p.date).sort().at(-1) };
    })
    .filter((r) => !status || r.status === status)
    .filter((r) => !q || (r.o.orderNo + L.customer[r.o.customerId]?.name).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.balance - a.balance), [db, status, q, L]);

  type R = (typeof orderRows)[number];
  const balanceCols: Column<R>[] = [
    { key: "o", header: "Order", render: (r) => <div><p className="font-medium">{r.o.orderNo}</p><p className="text-xs text-stone-400">{L.customer[r.o.customerId]?.name}</p></div> },
    { key: "t", header: "Order Total", align: "right", render: (r) => formatINR(r.total) },
    { key: "a", header: "Advance", align: "right", render: (r) => r.advance ? formatINR(r.advance) : <span className="text-stone-300">—</span> },
    { key: "c", header: "Cash", align: "right", render: (r) => r.cash ? formatINR(r.cash) : <span className="text-stone-300">—</span> },
    { key: "on", header: "Online", align: "right", render: (r) => r.online ? formatINR(r.online) : <span className="text-stone-300">—</span> },
    { key: "d", header: "Last Payment", render: (r) => <span className="text-stone-500">{r.last ? formatDate(r.last) : "—"}</span> },
    { key: "b", header: "Remaining", align: "right", render: (r) => <span className={r.balance > 0 ? "font-semibold text-red-600" : "text-emerald-700"}>{formatINR(Math.max(0, r.balance))}</span> },
    { key: "s", header: "Status", render: (r) => <StatusBadge status={r.status} /> },
    { key: "x", header: "", align: "right", render: (r) => r.balance > 0 ? <Button size="sm" variant="secondary" icon={Plus} onClick={() => openNew(r.o.id)}>Record</Button> : null },
  ];

  const receipts = [...db.payments].filter((p) => !q || (p.receiptNo + L.customer[p.customerId]?.name + (p.reference ?? "")).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date) || b.receiptNo.localeCompare(a.receiptNo));
  const receiptCols: Column<Payment>[] = [
    { key: "r", header: "Receipt", render: (p) => <div><p className="font-medium">{p.receiptNo}</p><p className="text-xs text-stone-400">{formatDate(p.date)}</p></div> },
    { key: "c", header: "Customer", render: (p) => L.customer[p.customerId]?.name },
    { key: "o", header: "Order", render: (p) => L.order[p.orderId]?.orderNo },
    { key: "t", header: "Type", render: (p) => <StatusBadge status={p.type === "Advance" ? "Advance" : "Payment"} /> },
    { key: "m", header: "Mode", render: (p) => { const I = MODE_ICON[p.mode]; return <span className="flex items-center gap-1.5"><I className="size-3.5 text-stone-400" />{p.mode}</span>; } },
    { key: "ref", header: "Reference", render: (p) => <span className="font-mono text-xs text-stone-500">{p.reference || "—"}</span> },
    { key: "a", header: "Amount", align: "right", render: (p) => <span className="font-semibold text-emerald-700">{formatINR(p.amount)}</span> },
  ];

  const fo: Order | undefined = form ? L.order[form.orderId] : undefined;
  const due = fo ? orderTotal(fo) - paidFor(fo.id, db.payments) : 0;

  const submit = () => {
    if (!form || !fo) return toast("Select an order", "error");
    if (form.amount <= 0) return toast("Enter a valid amount", "error");
    if (form.amount > due) return toast(`Amount exceeds remaining balance of ${formatINR(due)}`, "error");
    if (form.date < fo.date) return toast("Payment date can't be before the order date", "error");
    if (form.mode !== "Cash" && !form.reference.trim()) return toast("Enter UTR / UPI / cheque reference", "error");
    addPayment(form);
    toast(`Payment of ${formatINR(form.amount)} recorded`);
    setForm(null);
  };

  return (
    <div>
      <PageHeader title="Payments" description="Record collections, track balances and view customer ledgers." actions={<Button icon={Plus} onClick={() => openNew()}>Record Payment</Button>} />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total Billed" value={formatCompactINR(s.revenue)} icon={Wallet} tone="amber" />
        <StatCard label="Received" value={formatCompactINR(s.received)} icon={HandCoins} tone="green" hint={`${db.payments.length} receipts`} />
        <StatCard label="Outstanding" value={formatCompactINR(s.outstanding)} icon={Banknote} tone="red" hint={`${orderRows.filter((r) => r.balance > 0).length} orders with balance`} />
        <StatCard label="Advance Received" value={formatCompactINR(s.advance)} icon={CreditCard} tone="violet" />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between no-print">
          <Tabs value={view} onChange={setView} tabs={[{ value: "balances", label: "Order balances" }, { value: "receipts", label: "Receipts", count: db.payments.length }, { value: "ledger", label: "Customer ledger" }]} />
          {view !== "ledger" && (
            <div className="flex flex-col gap-2 sm:flex-row">
              {view === "balances" && (
                <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44">
                  <option value="">All statuses</option><option>Paid</option><option>Partially Paid</option><option>Pending</option>
                </Select>
              )}
              <SearchInput value={q} onChange={setQ} placeholder="Search order, customer, reference…" className="sm:w-72" />
            </div>
          )}
        </div>
        {view === "balances" && <DataTable columns={balanceCols} rows={orderRows} rowKey={(r) => r.o.id} />}
        {view === "receipts" && <DataTable columns={receiptCols} rows={receipts} rowKey={(p) => p.id} />}
        {view === "ledger" && <CustomerLedger />}
      </Card>

      <Modal open={!!form} onClose={() => setForm(null)} title="Record payment" subtitle="Receipt number is generated automatically"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button onClick={submit}>Save payment</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Order *" className="sm:col-span-2">
              <Select value={form.orderId} onChange={(e) => { const o = L.order[e.target.value]; setForm({ ...form, orderId: e.target.value, amount: o ? orderTotal(o) - paidFor(o.id, db.payments) : 0 }); }}>
                <option value="">Select order with balance</option>
                {db.orders.filter((o) => o.status !== "Cancelled" && orderTotal(o) - paidFor(o.id, db.payments) > 0).map((o) => (
                  <option key={o.id} value={o.id}>{o.orderNo} · {L.customer[o.customerId]?.name} · due {formatINR(orderTotal(o) - paidFor(o.id, db.payments))}</option>
                ))}
              </Select>
            </Field>
            {fo && (
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-center sm:col-span-2">
                <div><p className="text-[11px] text-stone-500">Order total</p><p className="text-sm font-semibold">{formatINR(orderTotal(fo))}</p></div>
                <div><p className="text-[11px] text-stone-500">Paid so far</p><p className="text-sm font-semibold text-emerald-700">{formatINR(paidFor(fo.id, db.payments))}</p></div>
                <div><p className="text-[11px] text-stone-500">Remaining</p><p className="text-sm font-semibold text-red-600">{formatINR(due)}</p></div>
              </div>
            )}
            <Field label="Amount (₹) *"><Input type="number" value={form.amount || ""} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></Field>
            <Field label="Payment date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Payment mode">
              <div className="grid grid-cols-4 gap-1.5">
                {(["Cash", "UPI", "NEFT", "Cheque"] as PaymentMode[]).map((m) => (
                  <button key={m} type="button" onClick={() => setForm({ ...form, mode: m })}
                    className={`h-10 rounded-lg text-xs font-medium ring-1 cursor-pointer ${form.mode === m ? "bg-amber-50 ring-2 ring-amber-500 text-amber-900" : "ring-stone-200 text-stone-600 hover:bg-stone-50"}`}>{m}</button>
                ))}
              </div>
            </Field>
            <Field label="Type"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Payment["type"] })}><option>Payment</option><option>Advance</option></Select></Field>
            {form.mode !== "Cash" && <Field label={form.mode === "Cheque" ? "Cheque number *" : "UTR / Transaction ID *"} className="sm:col-span-2"><Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} /></Field>}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default withData(PaymentsPage);
