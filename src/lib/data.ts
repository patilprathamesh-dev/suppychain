/**
 * Demo data — a small, realistic set (5–10 records per module, max 10 brass per order)
 * that covers every business scenario. All dates are relative to "today", so the demo
 * always looks current. Built on the client after load (see store).
 *
 * Scenarios covered
 *  Orders   : Completed + Paid · Completed + Partially Paid · Completed + Overdue (unpaid)
 *             In Progress with an open trip · In Progress partly delivered · Pending with advance
 *             Pending without advance · Cancelled
 *  Trips    : Closed (with unloading challan) · Open (awaiting challan)
 *  Vehicles : On Trip · Available · Maintenance · Own / Hired · insurance & fitness due soon
 *  Drivers  : Active · On Leave · licence renewal due
 *  Customers: GST registered firms · unregistered individual
 *  Payments : Advance · Cash · UPI · NEFT · Cheque
 */
import type { DB } from "./store";
import type { Activity, Customer, Driver, Invoice, Material, Order, OrderStatus, Payment, PaymentMode, Trip, Vehicle } from "./types";
import { addDays, orderTotal } from "./utils";

export const COMPANY = {
  name: "Shivam Sand & Crush Suppliers",
  tagline: "Sand • Crush • Soil • Murum • Transport",
  address: "Gat No. 214, Pune–Solapur Highway, Loni Kalbhor, Pune – 412201",
  phone: "+91 98220 00000",
  email: "accounts@shivamsupply.in",
  gst: "27ABCFS4321M1Z9",
  bank: { name: "Bank of Maharashtra", account: "60123456789", ifsc: "MAHB0000123", branch: "Loni Kalbhor" },
};

export const DEMO_USERS = {
  Admin: { name: "Sunil Kale", email: "admin@shivamsupply.in", role: "Admin" as const },
  Operator: { name: "Rahul Kale", email: "operator@shivamsupply.in", role: "Operator" as const },
  Accountant: { name: "Priya Deshpande", email: "accounts@shivamsupply.in", role: "Accountant" as const },
};

const LOAD = {
  sand: "Bhima River Sand Ghat, Daund",
  crusher: "Sai Stone Crusher, Wagholi",
  quarry: "Malwadi Soil Quarry, Loni",
};

export function buildSeed(today: string): DB {
  const d = (n: number) => addDays(today, -n); // n days ago
  const ahead = (n: number) => addDays(today, n);

  const customers: Customer[] = [
    { id: "C001", name: "Shree Ganesh Constructions", mobile: "9822012345", address: "Survey No. 45, Wakad, Pune – 411057", gst: "27AABCS1234F1Z5", contactPerson: "Rajesh Patil", email: "rajesh@shreeganesh.in", createdAt: d(140) },
    { id: "C002", name: "Patil Builders & Developers", mobile: "9890123456", address: "Plot 12, Hinjewadi Phase 2, Pune – 411057", gst: "27AAFPP5678K1Z2", contactPerson: "Sunil Patil", email: "sunil@patilbuilders.com", createdAt: d(120) },
    { id: "C003", name: "Deshmukh Road Contractors", mobile: "9850098765", address: "Station Road, Talegaon Dabhade – 410506", gst: "27AAKFD3456P1Z1", contactPerson: "Vijay Deshmukh", createdAt: d(100) },
    { id: "C004", name: "Sahyadri Developers", mobile: "9112345678", address: "Spine Road, Moshi, Pune – 412105", gst: "27AASFS1357T1Z3", contactPerson: "Rohit More", createdAt: d(40) },
    { id: "C005", name: "Kulkarni Residency", mobile: "9423056781", address: "Lane 4, Baner Road, Pune – 411045", contactPerson: "Prakash Kulkarni", createdAt: d(20) },
    { id: "C006", name: "Metro Link Infra Pvt Ltd", mobile: "9011223344", address: "Sector 10, PCNTDA, Pimpri, Pune – 411018", gst: "27AAPCM2468R1Z7", contactPerson: "Neha Joshi", email: "procurement@metrolink.co.in", createdAt: d(10) },
  ];

  const materials: Material[] = [
    { id: "M001", name: "River Sand", category: "Sand", unit: "Brass", rate: 6500, gstRate: 5, hsn: "2505", active: true },
    { id: "M002", name: "M-Sand (Manufactured)", category: "Sand", unit: "Brass", rate: 4200, gstRate: 5, hsn: "2517", active: true },
    { id: "M003", name: "Crush 20 mm", category: "Crush", unit: "Brass", rate: 3200, gstRate: 5, hsn: "2517", active: true },
    { id: "M004", name: "Red Soil", category: "Soil", unit: "Brass", rate: 2200, gstRate: 5, hsn: "2530", active: true },
    { id: "M005", name: "Murum", category: "Murum", unit: "Brass", rate: 1800, gstRate: 5, hsn: "2530", active: true },
    { id: "M006", name: "Stone Dust", category: "Other", unit: "Brass", rate: 1500, gstRate: 5, hsn: "2517", active: true },
  ];

  const vehicles: Vehicle[] = [
    { id: "V001", number: "MH 12 AB 4521", type: "Hyva Tipper (10 Wheel)", ownerName: "Shivam Supply (Own)", ownership: "Own", capacity: 5, mileage: 3.5, regDate: "2022-03-14", insuranceExpiry: ahead(180), fitnessExpiry: ahead(240), status: "On Trip" },
    { id: "V002", number: "MH 12 CD 7834", type: "Tata 2518 Tipper", ownerName: "Shivam Supply (Own)", ownership: "Own", capacity: 4, mileage: 4, regDate: "2021-08-22", insuranceExpiry: ahead(10), fitnessExpiry: ahead(300), status: "Available" },
    { id: "V003", number: "MH 14 EF 1290", type: "Ashok Leyland 1616 (6 Wheel)", ownerName: "Ramesh Bhosale", ownership: "Hired", capacity: 3, mileage: 5, regDate: "2020-11-05", insuranceExpiry: ahead(320), fitnessExpiry: ahead(20), status: "Available" },
    { id: "V004", number: "MH 12 GH 5567", type: "Eicher Pro 6016 Tipper", ownerName: "Shivam Supply (Own)", ownership: "Own", capacity: 3, mileage: 5, regDate: "2023-01-30", insuranceExpiry: ahead(200), fitnessExpiry: ahead(400), status: "Maintenance" },
    { id: "V005", number: "MH 42 JK 3345", type: "BharatBenz 2823 Tipper", ownerName: "Kiran Thorat", ownership: "Hired", capacity: 5, mileage: 3.8, regDate: "2022-06-17", insuranceExpiry: ahead(150), fitnessExpiry: ahead(150), status: "On Trip" },
  ];

  const drivers: Driver[] = [
    { id: "D001", name: "Santosh Jadhav", mobile: "9881234567", license: "MH12 20150012345", licenseExpiry: ahead(2000), address: "Hadapsar, Pune", vehicleId: "V001", status: "Active" },
    { id: "D002", name: "Ganesh Pawar", mobile: "9762345678", license: "MH12 20170045678", licenseExpiry: ahead(2500), address: "Manjari, Pune", vehicleId: "V002", status: "Active" },
    { id: "D003", name: "Raju Shaikh", mobile: "9850345612", license: "MH14 20120078901", licenseExpiry: ahead(30), address: "Chinchwad, Pune", vehicleId: "V003", status: "Active" },
    { id: "D004", name: "Balu More", mobile: "9923456701", license: "MH42 20160023456", licenseExpiry: ahead(1800), address: "Daund, Pune", vehicleId: "V005", status: "Active" },
    { id: "D005", name: "Imran Sayyed", mobile: "9545678123", license: "MH12 20190098765", licenseExpiry: ahead(3000), address: "Uruli Kanchan, Pune", status: "On Leave" },
  ];

  const mat = Object.fromEntries(materials.map((m) => [m.id, m]));
  const cust = Object.fromEntries(customers.map((c) => [c.id, c]));
  const order = (n: number, daysAgo: number, customerId: string, materialId: string, quantity: number, status: OrderStatus, vehicleId?: string, driverId?: string): Order => ({
    id: `O${String(n).padStart(3, "0")}`,
    orderNo: `ORD-26-${String(n).padStart(4, "0")}`,
    date: d(daysAgo), customerId, materialId, quantity,
    rate: mat[materialId].rate, gstRate: mat[materialId].gstRate,
    deliveryAddress: cust[customerId].address, status, vehicleId, driverId,
  });

  const orders: Order[] = [
    order(1, 88, "C001", "M001", 5, "Completed", "V001", "D001"), // paid in full
    order(2, 60, "C002", "M003", 8, "Completed", "V002", "D002"), // part paid, overdue
    order(3, 35, "C003", "M005", 10, "Completed", "V005", "D004"), // unpaid, overdue
    order(4, 12, "C005", "M004", 3, "Completed", "V003", "D003"), // part paid, not yet due
    order(5, 3, "C004", "M002", 8, "In Progress", "V001", "D001"), // 5 delivered, 3 on the road
    order(6, 2, "C006", "M003", 10, "In Progress", "V002", "D002"), // 4 delivered, 6 remaining
    order(7, 1, "C002", "M006", 5, "In Progress", "V005", "D004"), // first load on the road
    order(8, 0, "C001", "M001", 6, "Pending"), // advance received, not dispatched
    order(9, 1, "C003", "M004", 4, "Pending"), // fresh booking
    order(10, 4, "C006", "M005", 6, "Cancelled"),
  ];

  let tn = 0;
  const trip = (orderId: string, daysAgo: number, vehicleId: string, driverId: string, loading: string, quantity: number, km: number, mileage: number, closed: boolean, remarks = ""): Trip => {
    tn++;
    const o = orders.find((x) => x.id === orderId)!;
    return {
      id: `T${String(tn).padStart(3, "0")}`,
      tripNo: `TRP-${String(tn).padStart(4, "0")}`,
      orderId, vehicleId, driverId, date: d(daysAgo),
      loadingLocation: loading, loadingChallan: `LC-${5100 + tn}`,
      unloadingLocation: o.deliveryAddress.split(",").slice(0, 2).join(",").trim(),
      unloadingChallan: closed ? `UC-${8200 + tn}` : "",
      quantity, distance: km, diesel: Math.round((km / mileage) * 10) / 10,
      status: closed ? "Closed" : "Open", remarks,
    };
  };

  const trips: Trip[] = [
    trip("O001", 87, "V001", "D001", LOAD.sand, 5, 136, 3.5, true),
    trip("O002", 59, "V002", "D002", LOAD.crusher, 4, 96, 4, true),
    trip("O002", 58, "V002", "D002", LOAD.crusher, 4, 98, 4, true, "Site gate entry delayed by 30 min"),
    trip("O003", 34, "V005", "D004", LOAD.quarry, 5, 124, 3.8, true),
    trip("O003", 34, "V005", "D004", LOAD.quarry, 5, 126, 3.8, true),
    trip("O004", 11, "V003", "D003", LOAD.quarry, 3, 72, 5, true),
    trip("O005", 2, "V001", "D001", LOAD.crusher, 5, 88, 3.5, true),
    trip("O005", 0, "V001", "D001", LOAD.crusher, 3, 88, 3.5, false, "En route to site"),
    trip("O006", 1, "V002", "D002", LOAD.crusher, 4, 84, 4, true),
    trip("O007", 0, "V005", "D004", LOAD.crusher, 5, 98, 3.8, false, "Loading done, left crusher 10:40"),
  ];

  let pn = 0;
  const pay = (orderId: string, daysAgo: number, amount: number, mode: PaymentMode, type: Payment["type"]): Payment => {
    pn++;
    const o = orders.find((x) => x.id === orderId)!;
    return {
      id: `P${String(pn).padStart(3, "0")}`, receiptNo: `RCPT-${String(pn).padStart(4, "0")}`,
      orderId, customerId: o.customerId, date: d(daysAgo), amount: Math.round(amount), mode, type,
      reference: mode === "UPI" ? `UPI/63${4000 + pn * 17}` : mode === "NEFT" ? `UTR8812${1000 + pn * 31}` : mode === "Cheque" ? `CHQ ${410200 + pn}` : undefined,
    };
  };
  const total = (id: string) => orderTotal(orders.find((o) => o.id === id)!);

  const payments: Payment[] = [
    pay("O001", 88, 10000, "UPI", "Advance"),
    pay("O001", 75, total("O001") - 10000, "NEFT", "Payment"),
    pay("O002", 45, 13000, "Cheque", "Payment"),
    pay("O004", 11, 3000, "Cash", "Payment"),
    pay("O005", 3, 10000, "UPI", "Advance"),
    pay("O006", 2, 8000, "NEFT", "Advance"),
    pay("O008", 0, 10000, "Cash", "Advance"),
  ];

  const inv = (n: number, orderId: string, daysAgo: number): Invoice => ({
    id: `I${String(n).padStart(3, "0")}`, invoiceNo: `INV/26-27/${String(n).padStart(4, "0")}`,
    orderId, date: d(daysAgo), dueDate: addDays(d(daysAgo), 15),
  });
  const invoices: Invoice[] = [inv(1, "O001", 86), inv(2, "O002", 57), inv(3, "O003", 33), inv(4, "O004", 10)];

  const at = (daysAgo: number, time: string) => `${d(daysAgo)} ${time}`;
  const activities: Activity[] = [
    { id: "A008", user: "Rahul Kale", role: "Operator", action: "Dispatched trip TRP-0010 for ORD-26-0007 on MH 42 JK 3345", module: "Trips", time: at(0, "10:42") },
    { id: "A007", user: "Rahul Kale", role: "Operator", action: "Created order ORD-26-0008 for Shree Ganesh Constructions with ₹10,000 advance", module: "Orders", time: at(0, "09:15") },
    { id: "A006", user: "Rahul Kale", role: "Operator", action: "Closed trip TRP-0009 with unloading challan UC-8209", module: "Trips", time: at(1, "17:20") },
    { id: "A005", user: "Priya Deshpande", role: "Accountant", action: "Recorded advance RCPT-0006 of ₹8,000 via NEFT for ORD-26-0006", module: "Payments", time: at(2, "12:05") },
    { id: "A004", user: "Sunil Kale", role: "Admin", action: "Marked order ORD-26-0010 as Cancelled", module: "Orders", time: at(4, "16:30") },
    { id: "A003", user: "Sunil Kale", role: "Admin", action: "Moved vehicle MH 12 GH 5567 to Maintenance", module: "Vehicles", time: at(6, "09:02") },
    { id: "A002", user: "Priya Deshpande", role: "Accountant", action: "Generated invoice INV/26-27/0004", module: "Invoices", time: at(10, "15:48") },
    { id: "A001", user: "Sunil Kale", role: "Admin", action: "Added customer Metro Link Infra Pvt Ltd", module: "Customers", time: at(10, "11:20") },
  ];

  return { customers, materials, vehicles, drivers, orders, trips, payments, invoices, activities };
}
