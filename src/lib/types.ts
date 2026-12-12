export type Role = "Admin" | "Operator" | "Accountant";

export interface User {
  name: string;
  email: string;
  role: Role;
}

export interface Customer {
  id: string;
  name: string;
  mobile: string;
  address: string;
  gst?: string;
  contactPerson: string;
  email?: string;
  createdAt: string;
}

export type MaterialCategory = "Sand" | "Crush" | "Soil" | "Murum" | "Other";

export interface Material {
  id: string;
  name: string;
  category: MaterialCategory;
  unit: "Brass" | "Ton";
  rate: number;
  gstRate: number;
  hsn: string;
  active: boolean;
}

export type VehicleStatus = "Available" | "On Trip" | "Maintenance";

export interface Vehicle {
  id: string;
  number: string;
  type: string;
  ownerName: string;
  ownership: "Own" | "Hired";
  capacity: number; // brass per trip
  mileage: number; // km per litre
  regDate: string;
  insuranceExpiry: string;
  fitnessExpiry: string;
  status: VehicleStatus;
}

export interface Driver {
  id: string;
  name: string;
  mobile: string;
  license: string;
  licenseExpiry: string;
  address: string;
  vehicleId?: string;
  status: "Active" | "On Leave";
}

export type OrderStatus = "Pending" | "In Progress" | "Completed" | "Cancelled";

export interface Order {
  id: string;
  orderNo: string;
  date: string;
  customerId: string;
  materialId: string;
  quantity: number;
  rate: number;
  gstRate: number;
  deliveryAddress: string;
  status: OrderStatus;
  vehicleId?: string;
  driverId?: string;
  notes?: string;
}

export interface Trip {
  id: string;
  tripNo: string;
  orderId: string;
  vehicleId: string;
  driverId: string;
  date: string;
  loadingLocation: string;
  loadingChallan: string;
  unloadingLocation: string;
  unloadingChallan: string;
  quantity: number;
  distance: number;
  diesel: number;
  status: "Open" | "Closed";
  remarks?: string;
}

export type PaymentMode = "Cash" | "UPI" | "NEFT" | "Cheque";

export interface Payment {
  id: string;
  receiptNo: string;
  orderId: string;
  customerId: string;
  date: string;
  amount: number;
  mode: PaymentMode;
  type: "Advance" | "Payment";
  reference?: string;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  orderId: string;
  date: string;
  dueDate: string;
}

export interface Activity {
  id: string;
  user: string;
  role: Role;
  action: string;
  module: string;
  time: string; // ISO-ish "2026-12-10 09:42"
}

export type PaymentStatus = "Paid" | "Partially Paid" | "Pending";
