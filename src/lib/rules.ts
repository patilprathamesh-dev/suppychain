/**
 * Business rules shared by pages and the store.
 * Every function returns an error message (shown to the user) or null when the action is allowed.
 */
import type { DB } from "./store";
import type { Customer, Order, OrderStatus, Trip, Vehicle } from "./types";
import { formatINR, orderTotal, paidFor } from "./utils";

export const deliveredQty = (db: DB, orderId: string, excludeTripId?: string) =>
  db.trips.filter((t) => t.orderId === orderId && t.id !== excludeTripId).reduce((s, t) => s + t.quantity, 0);

export const remainingQty = (db: DB, o: Order, excludeTripId?: string) => Math.max(0, o.quantity - deliveredQty(db, o.id, excludeTripId));

export const openTripsFor = (db: DB, orderId: string) => db.trips.filter((t) => t.orderId === orderId && t.status === "Open");

/** Orders that can still receive a new trip. */
export const dispatchableOrders = (db: DB) =>
  db.orders.filter((o) => (o.status === "Pending" || o.status === "In Progress") && remainingQty(db, o) > 0);

/** Invoices are raised once delivery has started. */
export const canInvoice = (o: Order) => o.status === "In Progress" || o.status === "Completed";

export function statusChangeError(db: DB, o: Order, next: OrderStatus): string | null {
  if (o.status === next) return null;
  const trips = db.trips.filter((t) => t.orderId === o.id);
  const paid = paidFor(o.id, db.payments);
  const delivered = deliveredQty(db, o.id);
  if (next === "Cancelled") {
    if (trips.length) return `Can't cancel — ${trips.length} trip(s) already dispatched for this order.`;
    if (paid > 0) return `Can't cancel — ${formatINR(paid)} has been received. Adjust the payment first.`;
    if (db.invoices.some((i) => i.orderId === o.id)) return "Can't cancel — an invoice has already been generated.";
  }
  if (next === "Completed") {
    const open = openTripsFor(db, o.id).length;
    if (open) return `Close ${open} open trip(s) before completing this order.`;
    if (delivered < o.quantity) return `Only ${delivered} of ${o.quantity} delivered. Dispatch the remaining ${o.quantity - delivered} via trips first.`;
  }
  if (next === "Pending" && trips.length) return "Order already has trips — it can't go back to Pending.";
  return null;
}

export function orderEditError(db: DB, existing: Order | undefined, form: Pick<Order, "quantity" | "rate" | "gstRate">, advance = 0): string | null {
  if (form.quantity <= 0 || form.rate <= 0) return "Quantity and rate must be greater than zero.";
  const total = orderTotal({ ...form } as Order);
  if (advance < 0) return "Advance can't be negative.";
  if (advance > total) return `Advance can't exceed the order total of ${formatINR(total)}.`;
  if (existing) {
    const delivered = deliveredQty(db, existing.id);
    if (form.quantity < delivered) return `Quantity can't be less than the ${delivered} already delivered.`;
    const paid = paidFor(existing.id, db.payments);
    if (total < paid) return `New total ${formatINR(total)} is less than the ${formatINR(paid)} already received.`;
  }
  return null;
}

export function tripError(db: DB, t: Omit<Trip, "id" | "tripNo"> & { id?: string }): string | null {
  if (!t.orderId) return "Select an order.";
  if (!t.vehicleId || !t.driverId) return "Select a vehicle and driver.";
  if (!t.loadingChallan.trim()) return "Loading challan number is required.";
  const o = db.orders.find((x) => x.id === t.orderId);
  const v = db.vehicles.find((x) => x.id === t.vehicleId);
  const d = db.drivers.find((x) => x.id === t.driverId);
  if (!o || !v || !d) return "Invalid order, vehicle or driver.";
  if (!t.id && (o.status === "Cancelled" || o.status === "Completed")) return `Order ${o.orderNo} is ${o.status.toLowerCase()} — no new trips allowed.`;
  if (t.quantity <= 0) return "Trip quantity must be greater than zero.";
  if (t.quantity > v.capacity) return `${v.number} can carry max ${v.capacity} brass per trip.`;
  const remaining = remainingQty(db, o, t.id);
  if (t.quantity > remaining) return remaining === 0 ? `Order ${o.orderNo} is fully dispatched.` : `Only ${remaining} brass remaining on ${o.orderNo}.`;
  if (t.date < o.date) return "Trip date can't be before the order date.";
  if (t.distance < 0 || t.diesel < 0) return "Distance and diesel can't be negative.";
  if (v.status === "Maintenance") return `${v.number} is under maintenance.`;
  if (d.status === "On Leave") return `${d.name} is on leave.`;
  if (t.status === "Open") {
    const busyV = db.trips.find((x) => x.status === "Open" && x.vehicleId === v.id && x.id !== t.id);
    if (busyV) return `${v.number} is already on trip ${busyV.tripNo}. Close it first.`;
    const busyD = db.trips.find((x) => x.status === "Open" && x.driverId === d.id && x.id !== t.id);
    if (busyD) return `${d.name} is already on trip ${busyD.tripNo}. Close it first.`;
  }
  const dup = db.trips.find((x) => x.loadingChallan.toUpperCase() === t.loadingChallan.trim().toUpperCase() && x.id !== t.id);
  if (dup) return `Loading challan ${t.loadingChallan} is already used on ${dup.tripNo}.`;
  return null;
}

export function vehicleError(db: DB, v: Omit<Vehicle, "id"> & { id?: string }): string | null {
  if (!/^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{0,3}\s?\d{4}$/i.test(v.number.trim())) return "Enter a valid vehicle number, e.g. MH 12 AB 1234.";
  const norm = (s: string) => s.replace(/\s/g, "").toUpperCase();
  if (db.vehicles.some((x) => norm(x.number) === norm(v.number) && x.id !== v.id)) return `${v.number.toUpperCase()} already exists.`;
  if (v.capacity <= 0 || v.mileage <= 0) return "Capacity and mileage must be greater than zero.";
  if (v.status === "Maintenance" && v.id && db.trips.some((t) => t.vehicleId === v.id && t.status === "Open")) return "Vehicle has an open trip — close it before moving to Maintenance.";
  return null;
}

export function customerError(db: DB, c: Pick<Customer, "name" | "mobile" | "gst"> & { id?: string }): string | null {
  if (!c.name.trim()) return "Customer name is required.";
  if (!/^[6-9]\d{9}$/.test(c.mobile)) return "Enter a valid 10-digit mobile number.";
  if (c.gst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(c.gst.toUpperCase())) return "GST number format looks invalid (e.g. 27AABCS1234F1Z5).";
  const dup = db.customers.find((x) => x.mobile === c.mobile && x.id !== c.id);
  if (dup) return `Mobile number already belongs to ${dup.name}.`;
  return null;
}

/** Vehicle status follows its trips, except vehicles parked for maintenance. */
export function syncVehicles(db: DB): DB {
  return {
    ...db,
    vehicles: db.vehicles.map((v) => {
      if (v.status === "Maintenance") return v;
      const busy = db.trips.some((t) => t.vehicleId === v.id && t.status === "Open");
      const status = busy ? "On Trip" : "Available";
      return v.status === status ? v : { ...v, status };
    }),
  };
}
