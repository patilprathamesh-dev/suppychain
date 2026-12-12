"use client";

import { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { ledger } from "@/lib/analytics";
import { COMPANY } from "@/lib/data";
import { useStore } from "@/lib/store";
import { downloadCSV, formatDate, formatINR } from "@/lib/utils";
import { Button, Select } from "./ui";

export function CustomerLedger() {
  const { db } = useStore();
  const [cid, setCid] = useState(db.customers[0]?.id ?? "");
  const rows = useMemo(() => ledger(db, cid), [db, cid]);
  const c = db.customers.find((x) => x.id === cid);
  const debit = rows.reduce((s, r) => s + r.debit, 0);
  const credit = rows.reduce((s, r) => s + r.credit, 0);

  return (
    <div>
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between no-print">
        <Select value={cid} onChange={(e) => setCid(e.target.value)} className="sm:w-80">
          {db.customers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </Select>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" icon={Download} onClick={() => downloadCSV(`ledger-${c?.name}.csv`, [["Date", "Ref", "Particulars", "Debit", "Credit", "Balance"], ...rows.map((r) => [r.date, r.ref, r.particulars, r.debit, r.credit, r.balance])])}>CSV</Button>
          <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>Print</Button>
        </div>
      </div>
      <div id="print-area" className="bg-surface">
        <div className="flex flex-col justify-between gap-2 border-y border-stone-100 bg-stone-50/60 px-4 py-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs text-stone-500">Ledger account of</p>
            <p className="font-semibold">{c?.name}</p>
            <p className="text-xs text-stone-500">{c?.address}{c?.gst ? ` · GSTIN ${c.gst}` : ""}</p>
          </div>
          <p className="text-xs text-stone-400 sm:text-right">{COMPANY.name}<br />Statement as on 10 Dec 2026</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-100 text-left text-[11px] uppercase tracking-wider text-stone-500">
                <th className="px-4 py-2.5 font-semibold">Date</th><th className="px-4 py-2.5 font-semibold">Ref</th><th className="px-4 py-2.5 font-semibold">Particulars</th>
                <th className="px-4 py-2.5 text-right font-semibold">Debit</th><th className="px-4 py-2.5 text-right font-semibold">Credit</th><th className="px-4 py-2.5 text-right font-semibold">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-stone-400">No transactions</td></tr>}
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-stone-50">
                  <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(r.date)}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap font-medium">{r.ref}</td>
                  <td className="px-4 py-2.5 text-stone-600">{r.particulars}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{r.debit ? formatINR(r.debit) : ""}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-emerald-700">{r.credit ? formatINR(r.credit) : ""}</td>
                  <td className="px-4 py-2.5 text-right font-medium tabular-nums">{formatINR(Math.abs(r.balance))} {r.balance > 0 ? "Dr" : r.balance < 0 ? "Cr" : ""}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-stone-200 bg-stone-50 font-semibold">
                <td colSpan={3} className="px-4 py-3">Closing balance</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatINR(debit)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-emerald-700">{formatINR(credit)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-red-600">{formatINR(debit - credit)} Dr</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
