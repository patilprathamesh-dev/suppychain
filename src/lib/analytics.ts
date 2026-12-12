import type { DB } from "./store";
import type { MaterialCategory } from "./types";
import { addDays, monthLabel, orderTotal, paidFor, subtotal, TODAY } from "./utils";

export const CATEGORIES: MaterialCategory[] = ["Sand", "Crush", "Soil", "Murum", "Other"];

export function billable(db: DB) {
  return db.orders.filter((o) => o.status !== "Cancelled");
}

export function summary(db: DB) {
  const orders = billable(db);
  const revenue = orders.reduce((s, o) => s + orderTotal(o), 0);
  const received = db.payments.reduce((s, p) => s + p.amount, 0);
  const advance = db.payments.filter((p) => p.type === "Advance").reduce((s, p) => s + p.amount, 0);
  const since = addDays(TODAY, -60);
  const activeCustomers = new Set(db.orders.filter((o) => o.date >= since && o.status !== "Cancelled").map((o) => o.customerId)).size;
  const distance = db.trips.reduce((s, t) => s + t.distance, 0);
  const diesel = db.trips.reduce((s, t) => s + t.diesel, 0);
  return {
    revenue, received, outstanding: revenue - received, advance,
    customers: db.customers.length, activeCustomers,
    totalOrders: db.orders.length,
    completed: db.orders.filter((o) => o.status === "Completed").length,
    inProgress: db.orders.filter((o) => o.status === "In Progress").length,
    pending: db.orders.filter((o) => o.status === "Pending").length,
    trips: db.trips.length, openTrips: db.trips.filter((t) => t.status === "Open").length,
    distance, diesel,
    quantity: db.trips.reduce((s, t) => s + t.quantity, 0),
  };
}

/** Billed vs collected for the last `count` months, ending with the current month (empty months included). */
export function monthly(db: DB, count = 6) {
  const map = new Map<string, { billed: number; collected: number; orders: number }>();
  const [y, m] = TODAY.split("-").map(Number);
  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 1));
    map.set(dt.toISOString().slice(0, 7), { billed: 0, collected: 0, orders: 0 });
  }
  const touch = (ym: string) => map.get(ym) ?? map.set(ym, { billed: 0, collected: 0, orders: 0 }).get(ym)!;
  billable(db).forEach((o) => { const m = touch(o.date.slice(0, 7)); m.billed += orderTotal(o); m.orders += 1; });
  db.payments.forEach((p) => { touch(p.date.slice(0, 7)).collected += p.amount; });
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-count).map(([ym, v]) => ({ ym, month: monthLabel(ym), ...v }));
}

export function byCategory(db: DB) {
  const mats = Object.fromEntries(db.materials.map((m) => [m.id, m]));
  const totals = Object.fromEntries(CATEGORIES.map((c) => [c, { value: 0, qty: 0 }]));
  billable(db).forEach((o) => {
    const c = mats[o.materialId]?.category ?? "Other";
    totals[c].value += subtotal(o);
    totals[c].qty += o.quantity;
  });
  return CATEGORIES.map((c) => ({ name: c, ...totals[c] }));
}

export function byMaterial(db: DB) {
  return db.materials.map((m) => {
    const os = billable(db).filter((o) => o.materialId === m.id);
    return { material: m, orders: os.length, qty: os.reduce((s, o) => s + o.quantity, 0), value: os.reduce((s, o) => s + subtotal(o), 0) };
  });
}

export function byVehicle(db: DB) {
  const maxTrips = Math.max(1, ...db.vehicles.map((v) => db.trips.filter((t) => t.vehicleId === v.id).length));
  return db.vehicles.map((v) => {
    const ts = db.trips.filter((t) => t.vehicleId === v.id);
    const distance = ts.reduce((s, t) => s + t.distance, 0);
    const diesel = ts.reduce((s, t) => s + t.diesel, 0);
    const days = new Set(ts.map((t) => t.date)).size;
    return {
      vehicle: v, trips: ts.length, distance, diesel, qty: ts.reduce((s, t) => s + t.quantity, 0),
      kmpl: diesel ? distance / diesel : 0, activeDays: days,
      utilization: Math.round((ts.length / maxTrips) * 100),
    };
  });
}

export function byDriver(db: DB) {
  return db.drivers.map((d) => {
    const ts = db.trips.filter((t) => t.driverId === d.id);
    return { driver: d, trips: ts.length, distance: ts.reduce((s, t) => s + t.distance, 0), diesel: ts.reduce((s, t) => s + t.diesel, 0), qty: ts.reduce((s, t) => s + t.quantity, 0) };
  });
}

export function byCustomer(db: DB) {
  return db.customers.map((c) => {
    const os = billable(db).filter((o) => o.customerId === c.id);
    const billed = os.reduce((s, o) => s + orderTotal(o), 0);
    const paid = os.reduce((s, o) => s + paidFor(o.id, db.payments), 0);
    const last = os.map((o) => o.date).sort().at(-1);
    return { customer: c, orders: os.length, qty: os.reduce((s, o) => s + o.quantity, 0), billed, paid, outstanding: billed - paid, lastOrder: last };
  });
}

/** Ledger entries for a customer: debit = order billed, credit = payment. */
export function ledger(db: DB, customerId: string) {
  const entries: { date: string; ref: string; particulars: string; debit: number; credit: number }[] = [];
  const mats = Object.fromEntries(db.materials.map((m) => [m.id, m]));
  billable(db).filter((o) => o.customerId === customerId).forEach((o) => {
    entries.push({ date: o.date, ref: o.orderNo, particulars: `${mats[o.materialId]?.name} · ${o.quantity} ${mats[o.materialId]?.unit} @ ₹${o.rate} + GST`, debit: orderTotal(o), credit: 0 });
  });
  db.payments.filter((p) => p.customerId === customerId).forEach((p) => {
    const o = db.orders.find((x) => x.id === p.orderId);
    entries.push({ date: p.date, ref: p.receiptNo, particulars: `${p.type} received via ${p.mode}${o ? ` against ${o.orderNo}` : ""}`, debit: 0, credit: p.amount });
  });
  entries.sort((a, b) => a.date.localeCompare(b.date) || b.debit - a.debit);
  let bal = 0;
  return entries.map((e) => { bal += e.debit - e.credit; return { ...e, balance: bal }; });
}
