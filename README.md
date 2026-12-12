# SupplyFlow — Sand, Crush & Soil Supply Management (MVP)

Front-end MVP built with **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + Recharts**.
All data is realistic dummy data, stored in the browser's localStorage, so the demo is fully interactive with no backend.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
# or production mode
npm run build && npm start
```

Login: pick **Admin / Operator / Accountant** on the sign-in screen (password `demo@123`, pre-filled).
Switch roles any time from the profile menu (top-right). “Reset demo data” restores the original data.

## Theme

Light / dark mode toggle in the top bar (and on the login screen). The choice is saved; the first visit follows the OS setting.
Dark mode works by remapping the colour scale in `src/app/globals.css`, so components need no per-element `dark:` classes.
Printed invoices and reports always use the light palette.

## Business rules (enforced)

See `src/lib/rules.ts`: no trips beyond the ordered quantity or vehicle capacity, a vehicle or driver can't be on two open trips,
challan numbers are unique, an order auto-completes when fully delivered, orders with trips / payments / invoice can't be cancelled,
payments can't exceed the balance, invoices only for orders whose delivery has started, vehicle status follows open trips.

## Role access

| Role | Can add / edit | View only |
|---|---|---|
| Admin | Everything, incl. cancelling / re-opening orders | — |
| Operator | Orders, trips (loading/unloading), payments | Customers, vehicles, drivers |
| Accountant | Payments, invoices | Customers (ledger), reports |

Pages a role can't open show "No access"; view-only pages show a **View only** tag and hide add/edit buttons. The store also refuses saves from a role that isn't allowed.

## Modules (as per BRS)

| BRS module | Where |
|---|---|
| Customer Management | `/customers` — add, edit, search, order history |
| Material Management | `/materials` — create, update rates, material-wise sales |
| Order Management | `/orders` — auto order no., GST totals, status flow, vehicle/driver assignment, advance |
| Trip Management | `/trips` — create, update, close trip (challans, km, diesel), history |
| Vehicle Management | `/vehicles` — fleet, document expiry, vehicle-wise trip & fuel reports |
| Driver Management | `/drivers` — add, assign vehicle, driver-wise trip report |
| Payment Management | `/payments` — record payment, outstanding, customer ledger |
| Invoice Management | `/invoices` — auto invoice no., GST tax invoice, print / PDF / WhatsApp / email |
| Dashboard | `/dashboard` — all KPIs from the BRS + charts |
| Reports | `/reports` — 10 operational, sales & financial reports with date filter, CSV & print |
| Audit | `/activity` — user activity log |
| Security | Login + role-based menu and page access |

## Project structure

```
src/lib/data.ts       seed / dummy data (company details in COMPANY)
src/lib/store.tsx     app state, actions, role access (ACCESS)
src/lib/analytics.ts  KPI & report calculations
src/components/       UI kit, app shell, charts, ledger
src/app/(app)/*       module pages
```

Moving to the full product: replace `store.tsx` actions with API calls — page components stay as-is.
