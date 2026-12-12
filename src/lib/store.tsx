"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { buildSeed, DEMO_USERS } from "./data";
import type { Activity, Customer, Driver, Invoice, Material, Order, Payment, Role, Trip, User, Vehicle } from "./types";
import { deliveredQty, openTripsFor, statusChangeError, syncVehicles } from "./rules";
import { addDays, nextNumber, nowLocal, setToday, todayLocal, uid } from "./utils";

export interface DB {
  customers: Customer[];
  materials: Material[];
  vehicles: Vehicle[];
  drivers: Driver[];
  orders: Order[];
  trips: Trip[];
  payments: Payment[];
  invoices: Invoice[];
  activities: Activity[];
}

const emptyDB = (): DB => ({ customers: [], materials: [], vehicles: [], drivers: [], orders: [], trips: [], payments: [], invoices: [], activities: [] });

const DB_KEY = "supplyflow-db-v2";
const USER_KEY = "supplyflow-user-v1";
export const THEME_KEY = "supplyflow-theme";
export type Theme = "light" | "dark";

export type Module =
  | "dashboard" | "customers" | "materials" | "orders" | "trips" | "vehicles"
  | "drivers" | "payments" | "invoices" | "reports" | "activity";

export const ACCESS: Record<Role, Module[]> = {
  Admin: ["dashboard", "customers", "materials", "orders", "trips", "vehicles", "drivers", "payments", "invoices", "reports", "activity"],
  Operator: ["dashboard", "customers", "orders", "trips", "vehicles", "drivers", "payments"],
  Accountant: ["dashboard", "customers", "payments", "invoices", "reports"],
};

/** Modules each role may add to or change (per the BRS). Pages outside this list are view-only. */
export const EDIT: Record<Role, Module[]> = {
  Admin: ["customers", "materials", "orders", "trips", "vehicles", "drivers", "payments", "invoices"],
  Operator: ["orders", "trips", "payments"],
  Accountant: ["payments", "invoices"],
};

interface Toast { id: number; message: string; tone: "success" | "error" | "info" }

interface Store {
  ready: boolean;
  db: DB;
  user: User | null;
  login: (u: User) => void;
  logout: () => void;
  switchRole: (r: Role) => void;
  can: (m: Module) => boolean;
  /** True when the signed-in role may create or edit records in this module. */
  canEdit: (m: Module) => boolean;
  /** Admin-only actions such as cancelling or re-opening an order. */
  isAdmin: boolean;
  toasts: Toast[];
  toast: (message: string, tone?: Toast["tone"]) => void;
  resetDemo: () => void;
  theme: Theme;
  toggleTheme: () => void;

  saveCustomer: (c: Omit<Customer, "id" | "createdAt"> & { id?: string }) => void;
  saveMaterial: (m: Omit<Material, "id"> & { id?: string }) => void;
  saveVehicle: (v: Omit<Vehicle, "id"> & { id?: string }) => void;
  saveDriver: (d: Omit<Driver, "id"> & { id?: string }) => void;
  saveOrder: (o: Omit<Order, "id" | "orderNo"> & { id?: string }, advance?: { amount: number; mode: Payment["mode"]; reference?: string }) => Order;
  /** Returns an error message when the change isn't allowed. */
  setOrderStatus: (id: string, status: Order["status"]) => string | null;
  saveTrip: (t: Omit<Trip, "id" | "tripNo"> & { id?: string }) => void;
  closeTrip: (id: string, unloadingChallan: string) => void;
  addPayment: (p: Omit<Payment, "id" | "receiptNo" | "customerId">) => void;
  generateInvoice: (orderId: string) => Invoice;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [db, setDb] = useState<DB>(emptyDB);
  const [user, setUser] = useState<User | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [theme, setTheme] = useState<Theme>("light");

  // Hydrate from localStorage after mount (not available during prerender).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setToday(todayLocal());
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
    try {
      const raw = localStorage.getItem(DB_KEY);
      setDb(raw ? syncVehicles(JSON.parse(raw)) : buildSeed(todayLocal()));
      const u = localStorage.getItem(USER_KEY);
      if (u) setUser(JSON.parse(u));
    } catch {
      setDb(buildSeed(todayLocal())); // corrupted storage: start from demo data
    }
    localStorage.removeItem("supplyflow-db-v1"); // old, larger demo data set
    setReady(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (ready) localStorage.setItem(DB_KEY, JSON.stringify(db));
  }, [db, ready]);

  const toast = useCallback((message: string, tone: Toast["tone"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const log = useCallback(
    (d: DB, action: string, module: string): Activity[] => [
      { id: uid("A", d.activities), user: user?.name ?? "System", role: user?.role ?? "Admin", action, module, time: nowLocal() },
      ...d.activities,
    ],
    [user],
  );

  const login = (u: User) => {
    setUser(u);
    localStorage.setItem(USER_KEY, JSON.stringify(u));
  };
  const logout = () => {
    setUser(null);
    localStorage.removeItem(USER_KEY);
  };
  const switchRole = (r: Role) => login(DEMO_USERS[r]);
  const can = (m: Module) => !!user && ACCESS[user.role].includes(m);
  const canEdit = (m: Module) => !!user && EDIT[user.role].includes(m);
  const isAdmin = user?.role === "Admin";
  const denied = (m: Module) => {
    if (canEdit(m)) return false;
    toast(`Your role (${user?.role ?? "guest"}) can't change ${m}.`, "error");
    return true;
  };

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem(THEME_KEY, next);
    setTheme(next);
  };

  const resetDemo = () => {
    setDb(buildSeed(todayLocal()));
    toast("Demo data has been reset", "info");
  };

  /** Auto-complete an order once its full quantity is delivered and no trip is open. */
  function completeIfDelivered(d: DB, orderId: string): DB {
    const o = d.orders.find((x) => x.id === orderId);
    if (!o || o.status !== "In Progress") return d;
    if (deliveredQty(d, orderId) < o.quantity || openTripsFor(d, orderId).length) return d;
    toast(`All ${o.quantity} brass delivered — ${o.orderNo} marked Completed`, "info");
    return { ...d, orders: d.orders.map((x) => (x.id === orderId ? { ...x, status: "Completed" as const } : x)), activities: log(d, `Order ${o.orderNo} auto-completed after final delivery`, "Orders") };
  }

  function upsert<T extends { id: string }>(list: T[], item: T) {
    return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list];
  }

  const store: Store = {
    ready, db, user, login, logout, switchRole, can, canEdit, isAdmin, toasts, toast, resetDemo, theme, toggleTheme,

    saveCustomer: (c) => !denied("customers") && setDb((d) => {
      const existing = c.id ? d.customers.find((x) => x.id === c.id) : undefined;
      const item: Customer = { ...c, id: c.id ?? uid("C", d.customers), createdAt: existing?.createdAt ?? todayLocal() };
      return { ...d, customers: upsert(d.customers, item), activities: log(d, `${existing ? "Updated" : "Added"} customer ${item.name}`, "Customers") };
    }),

    saveMaterial: (m) => !denied("materials") && setDb((d) => {
      const prev = m.id ? d.materials.find((x) => x.id === m.id) : undefined;
      const item: Material = { ...m, id: m.id ?? uid("M", d.materials) };
      const msg = prev ? (prev.rate !== item.rate ? `Updated ${item.name} rate from ₹${prev.rate} to ₹${item.rate}` : `Updated material ${item.name}`) : `Created material ${item.name}`;
      return { ...d, materials: upsert(d.materials, item), activities: log(d, msg, "Materials") };
    }),

    saveVehicle: (v) => !denied("vehicles") && setDb((d) => {
      const item: Vehicle = { ...v, id: v.id ?? uid("V", d.vehicles) };
      return syncVehicles({ ...d, vehicles: upsert(d.vehicles, item), activities: log(d, `${v.id ? "Updated" : "Added"} vehicle ${item.number}`, "Vehicles") });
    }),

    saveDriver: (dr) => !denied("drivers") && setDb((d) => {
      const item: Driver = { ...dr, id: dr.id ?? uid("D", d.drivers) };
      // one driver per vehicle: unassign the vehicle from anyone else
      const others = item.vehicleId ? d.drivers.map((x) => (x.id !== item.id && x.vehicleId === item.vehicleId ? { ...x, vehicleId: undefined } : x)) : d.drivers;
      return { ...d, drivers: upsert(others, item), activities: log(d, `${dr.id ? "Updated" : "Added"} driver ${item.name}`, "Drivers") };
    }),

    saveOrder: (o, advance) => {
      const d = db;
      const existing = o.id ? d.orders.find((x) => x.id === o.id) : undefined;
      const item: Order = {
        ...o,
        id: o.id ?? uid("O", d.orders),
        orderNo: existing?.orderNo ?? nextNumber("ORD-26-", d.orders.map((x) => x.orderNo)),
        status: !existing && o.vehicleId && o.status === "Pending" ? "In Progress" : o.status,
      };
      const adv: Payment | null = advance && advance.amount > 0 ? {
        id: uid("P", d.payments), receiptNo: nextNumber("RCPT-", d.payments.map((p) => p.receiptNo)),
        orderId: item.id, customerId: item.customerId, date: item.date, amount: advance.amount, mode: advance.mode, type: "Advance", reference: advance.reference || undefined,
      } : null;
      setDb((cur) => ({
        ...cur,
        orders: upsert(cur.orders, item),
        payments: adv ? [adv, ...cur.payments] : cur.payments,
        activities: log(cur, `${existing ? "Updated" : "Created"} order ${item.orderNo}`, "Orders"),
      }));
      return item;
    },

    setOrderStatus: (id, status) => {
      const o = db.orders.find((x) => x.id === id);
      if (!o) return "Order not found.";
      if (!canEdit("orders")) return "Your role can't change orders.";
      if ((status === "Cancelled" || o.status === "Cancelled") && !isAdmin) return "Only an Admin can cancel or re-open an order.";
      const err = statusChangeError(db, o, status);
      if (err) return err;
      setDb((d) => ({ ...d, orders: d.orders.map((x) => (x.id === id ? { ...x, status } : x)), activities: log(d, `Marked order ${o.orderNo} as ${status}`, "Orders") }));
      return null;
    },

    saveTrip: (t) => {
      const existing = t.id ? db.trips.find((x) => x.id === t.id) : undefined;
      const item: Trip = { ...t, id: t.id ?? uid("T", db.trips), tripNo: existing?.tripNo ?? nextNumber("TRP-", db.trips.map((x) => x.tripNo)) };
      let next: DB = { ...db, trips: upsert(db.trips, item) };
      // a trip on a pending order starts delivery and records the dispatch vehicle / driver
      next.orders = next.orders.map((o) => (o.id === item.orderId && o.status === "Pending" ? { ...o, status: "In Progress" as const, vehicleId: item.vehicleId, driverId: item.driverId } : o));
      next.activities = log(next, `${existing ? "Updated" : "Created"} trip ${item.tripNo}${item.status === "Closed" ? " (delivered)" : ""}`, "Trips");
      next = completeIfDelivered(syncVehicles(next), item.orderId);
      setDb(next);
    },

    closeTrip: (id, unloadingChallan) => {
      const t = db.trips.find((x) => x.id === id);
      if (!t) return;
      let next: DB = { ...db, trips: db.trips.map((x) => (x.id === id ? { ...x, status: "Closed" as const, unloadingChallan } : x)) };
      next.activities = log(next, `Closed trip ${t.tripNo} with unloading challan ${unloadingChallan}`, "Trips");
      next = completeIfDelivered(syncVehicles(next), t.orderId);
      setDb(next);
    },

    addPayment: (p) => setDb((d) => {
      const o = d.orders.find((x) => x.id === p.orderId)!;
      const item: Payment = { ...p, id: uid("P", d.payments), receiptNo: nextNumber("RCPT-", d.payments.map((x) => x.receiptNo)), customerId: o.customerId };
      return { ...d, payments: [item, ...d.payments], activities: log(d, `Recorded payment ${item.receiptNo} of ₹${item.amount.toLocaleString("en-IN")} via ${item.mode} for ${o.orderNo}`, "Payments") };
    }),

    generateInvoice: (orderId) => {
      const found = db.invoices.find((i) => i.orderId === orderId);
      if (found) return found;
      const date = todayLocal();
      const inv: Invoice = { id: uid("I", db.invoices), invoiceNo: nextNumber("INV/26-27/", db.invoices.map((i) => i.invoiceNo)), orderId, date, dueDate: addDays(date, 15) };
      setDb((cur) => ({ ...cur, invoices: [inv, ...cur.invoices], activities: log(cur, `Generated invoice ${inv.invoiceNo}`, "Invoices") }));
      return inv;
    },
  };

  const value = useMemo(() => store, [ready, db, user, toasts, theme]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used within StoreProvider");
  return s;
}

/** Lookup helpers built from current db. */
export function useLookups() {
  const { db } = useStore();
  return useMemo(() => ({
    customer: Object.fromEntries(db.customers.map((c) => [c.id, c])) as Record<string, Customer>,
    material: Object.fromEntries(db.materials.map((m) => [m.id, m])) as Record<string, Material>,
    vehicle: Object.fromEntries(db.vehicles.map((v) => [v.id, v])) as Record<string, Vehicle>,
    driver: Object.fromEntries(db.drivers.map((x) => [x.id, x])) as Record<string, Driver>,
    order: Object.fromEntries(db.orders.map((o) => [o.id, o])) as Record<string, Order>,
  }), [db]);
}
