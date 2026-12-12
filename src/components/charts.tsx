"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "@/lib/store";
import { cn, formatINR } from "@/lib/utils";

/** Validated categorical palette (fixed order — never cycled). Dark steps are the same hues tuned for the dark surface. */
export const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
export const SERIES_DARK = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];

/** Theme-aware chart tokens. */
export function useChartTheme() {
  const { theme } = useStore();
  const dark = theme === "dark";
  return {
    series: dark ? SERIES_DARK : SERIES,
    grid: dark ? "#2a2624" : "#f0eeec",
    cursor: dark ? "#262220" : "#f5f5f4",
    surface: dark ? "#1b1917" : "#ffffff",
    axis: { fontSize: 11, fill: dark ? "#8c857f" : "#78716c" },
  };
}

function TipBox({ title, rows }: { title: string; rows: { color: string; label: string; value: string }[] }) {
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-stone-200">
      <p className="mb-1 font-semibold text-stone-800">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2 text-stone-600">
          <span className="size-2 rounded-sm" style={{ background: r.color }} />
          {r.label}<span className="ml-auto pl-3 font-medium tabular-nums text-stone-900">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5 text-xs text-stone-600">
          <span className="size-2.5 rounded-sm" style={{ background: i.color }} />{i.label}
        </span>
      ))}
    </div>
  );
}

export function RevenueChart({ data, className }: { data: { month: string; billed: number; collected: number }[]; className?: string }) {
  const t = useChartTheme();
  const SERIES = t.series;
  return (
    <div className={cn("w-full min-h-0", className ?? "h-72")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis dataKey="month" tick={t.axis} axisLine={false} tickLine={false} />
          <YAxis tick={t.axis} axisLine={false} tickLine={false} tickFormatter={(v) => (v >= 1e5 ? `₹${(v / 1e5).toFixed(1)}L` : v > 0 ? `₹${Math.round(v / 1e3)}K` : "₹0")} width={52} />
          <Tooltip
            cursor={{ fill: t.cursor }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <TipBox
                  title={String(label)}
                  rows={payload.map((p, i) => ({ color: SERIES[i], label: p.dataKey === "billed" ? "Billed" : "Collected", value: formatINR(Number(p.value)) }))}
                />
              ) : null
            }
          />
          <Bar dataKey="billed" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="collected" fill={SERIES[1]} radius={[4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DonutChart({ data, center, className }: { data: { name: string; value: number; color: string }[]; center: { label: string; value: string }; className?: string }) {
  const t = useChartTheme();
  return (
    <div className={cn("relative", className ?? "h-52 w-full")}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="94%" paddingAngle={1.5} stroke={t.surface} strokeWidth={2} cornerRadius={4} animationDuration={600}>
            {data.map((d) => <Cell key={d.name} fill={d.color} />)}
          </Pie>
          <Tooltip
            content={({ active, payload }) =>
              active && payload?.length ? (
                <TipBox title={String(payload[0].name)} rows={[{ color: String(payload[0].payload.color), label: "Sales", value: formatINR(Number(payload[0].value)) }]} />
              ) : null
            }
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-[11px] text-stone-500">{center.label}</p>
          <p className="text-lg font-semibold tabular-nums text-stone-900">{center.value}</p>
        </div>
      </div>
    </div>
  );
}

export function SimpleBarChart({ data, valueLabel, format = (v: number) => String(v), color: colorProp, height = 256 }: {
  data: { name: string; value: number }[]; valueLabel: string; format?: (v: number) => string; color?: string; height?: number;
}) {
  const t = useChartTheme();
  const color = colorProp ?? t.series[0];
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={t.grid} />
          <XAxis dataKey="name" tick={t.axis} axisLine={false} tickLine={false} interval={0} />
          <YAxis tick={t.axis} axisLine={false} tickLine={false} tickFormatter={(v) => format(v)} width={60} />
          <Tooltip
            cursor={{ fill: t.cursor }}
            content={({ active, payload, label }) =>
              active && payload?.length ? <TipBox title={String(label)} rows={[{ color, label: valueLabel, value: format(Number(payload[0].value)) }]} /> : null
            }
          />
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
