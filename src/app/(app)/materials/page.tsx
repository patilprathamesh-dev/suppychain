"use client";

import { withData } from "@/lib/gate";
import { useMemo, useState } from "react";
import { Mountain, Pencil, Plus } from "lucide-react";
import { Badge, Button, Card, CardHeader, Field, Input, Modal, PageHeader, Select, ViewOnly } from "@/components/ui";
import { byMaterial, CATEGORIES } from "@/lib/analytics";
import { useOpenOnNewParam } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import type { Material, MaterialCategory } from "@/lib/types";
import { cn, formatCompactINR, formatINR, formatNum } from "@/lib/utils";

const blank: Omit<Material, "id"> = { name: "", category: "Sand", unit: "Brass", rate: 0, gstRate: 5, hsn: "2505", active: true };

function MaterialsPage() {
  const { db, saveMaterial, toast, canEdit } = useStore();
  const editable = canEdit("materials");
  const [form, setForm] = useState<(Omit<Material, "id"> & { id?: string }) | null>(null);
  const [filter, setFilter] = useState<MaterialCategory | "All">("All");
  useOpenOnNewParam(() => { if (editable) setForm({ ...blank }); });
  const stats = useMemo(() => byMaterial(db), [db]);
  const maxVal = Math.max(1, ...stats.map((s) => s.value));
  const shown = stats.filter((s) => filter === "All" || s.material.category === filter);

  const submit = () => {
    if (!form) return;
    if (!form.name.trim() || form.rate <= 0) return toast("Name and a valid rate are required", "error");
    saveMaterial(form);
    toast(form.id ? "Material updated" : "Material created");
    setForm(null);
  };

  return (
    <div>
      <PageHeader
        title="Materials"
        description="Products you supply, with current rate per unit and GST."
        actions={editable ? <Button icon={Plus} onClick={() => setForm({ ...blank })}>Create Material</Button> : <ViewOnly />}
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {(["All", ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            onClick={() => setFilter(c)}
            className={cn("rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition cursor-pointer", filter === c ? "bg-stone-900 text-stone-50 ring-stone-900" : "bg-surface text-stone-600 ring-stone-200 hover:ring-stone-300")}
          >{c}</button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {shown.map(({ material: m, orders, qty, value }) => (
          <Card key={m.id} className="group overflow-hidden transition-shadow hover:shadow-md">
            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-stone-100 text-stone-600 ring-1 ring-stone-200/70"><Mountain className="size-5" /></span>
                  <div>
                  <h3 className="font-semibold text-stone-900">{m.name}</h3>
                  <p className="text-xs text-stone-500">{m.category} · HSN {m.hsn} · GST {m.gstRate}%</p>
                  </div>
                </div>
                {editable && <button onClick={() => setForm({ ...m })} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer" aria-label="Edit"><Pencil className="size-4" /></button>}
              </div>
              <p className="mt-3 text-2xl font-semibold tabular-nums">{formatINR(m.rate)}<span className="text-sm font-normal text-stone-500"> / {m.unit}</span></p>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-stone-100 pt-3 text-center">
                <div><p className="text-[11px] text-stone-400">Orders</p><p className="text-sm font-semibold">{orders}</p></div>
                <div><p className="text-[11px] text-stone-400">Sold</p><p className="text-sm font-semibold">{formatNum(qty)} br</p></div>
                <div><p className="text-[11px] text-stone-400">Sales</p><p className="text-sm font-semibold">{formatCompactINR(value)}</p></div>
              </div>
              {!m.active && <div className="mt-3"><Badge tone="red">Inactive</Badge></div>}
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <CardHeader title="Material-wise sales" subtitle="Taxable sales value by material" />
        <div className="space-y-4 px-5 pb-5">
          {[...stats].sort((a, b) => b.value - a.value).map((s) => (
            <div key={s.material.id} className="grid grid-cols-[9rem_1fr_6rem] items-center gap-3 text-sm sm:grid-cols-[12rem_1fr_7rem]">
              <span className="truncate font-medium text-stone-700">{s.material.name}</span>
              <div className="h-2.5 overflow-hidden rounded-full bg-stone-100">
                <div className="h-full rounded-full bg-amber-500" style={{ width: `${(s.value / maxVal) * 100}%` }} />
              </div>
              <span className="text-right tabular-nums text-stone-800">{formatCompactINR(s.value)}</span>
            </div>
          ))}
        </div>
      </Card>

      <Modal
        open={!!form}
        onClose={() => setForm(null)}
        title={form?.id ? `Update ${form.name}` : "Create material"}
        subtitle="Rate changes apply to new orders only"
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button onClick={submit}>Save material</Button></>}
      >
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Material name *" className="sm:col-span-2"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Plaster Sand" /></Field>
            <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as MaterialCategory })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Unit"><Select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value as Material["unit"] })}><option>Brass</option><option>Ton</option></Select></Field>
            <Field label="Rate per unit (₹) *"><Input type="number" min={0} value={form.rate || ""} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} /></Field>
            <Field label="GST %"><Select value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}>{[0, 5, 12, 18].map((g) => <option key={g} value={g}>{g}%</option>)}</Select></Field>
            <Field label="HSN code"><Input value={form.hsn} onChange={(e) => setForm({ ...form, hsn: e.target.value })} /></Field>
            <Field label="Status"><Select value={form.active ? "1" : "0"} onChange={(e) => setForm({ ...form, active: e.target.value === "1" })}><option value="1">Active</option><option value="0">Inactive</option></Select></Field>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default withData(MaterialsPage);
