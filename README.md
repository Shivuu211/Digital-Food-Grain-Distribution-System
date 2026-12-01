# Digital Food Grain Distribution System

A complete full-stack Digital Food Grain Distribution System built with the MERN stack (MongoDB, Express, React, Node.js) with Tailwind CSS + Custom UI/UX components.

## Features
- **Landing Portal**: Three customized access points for BPL Card Holders, Area Rationing Officers, and Ministry Administrators.
- **Customer Dashboard**: Displays BPL card details, family member checklists, dynamic ration calculations, real-time local warehouse stock tracking, historical receipts downloads, and print-ready digital vouchers.
- **Area Officer Dashboard**: Management table with search/filters, pending/completed distributions marker, warehouse stock adjustments with automatic shortage alerts, and calendar-style scheduling.
- **Admin Dashboard**: Overview stats, full cardholder audit records, area officer registries, combined transaction audit logs, and analytical curves using Recharts.

---

## Project Structure
```
grain-distribution/
├── server.ts              # Full-stack Express backend + Vite middleware runner
├── server/
│   ├── db.ts              # Resilient dual MongoDB / Local JSON-File database
│   └── routes.ts          # Express API route controller & JWT authenticators
├── src/
│   ├── pages/             # Frontend Dashboard views
│   ├── context/           # AuthState and authorization contexts
│   ├── types.ts           # Shared type specifications
│   ├── App.tsx            # Main routes and Protected Route guards
│   └── index.css          # Tailwind CSS global styles & print stylesheets
├── package.json           # Unified production configurations
└── README.md              # Technical guidelines
```

---

## Prerequisites
- **Node.js** (v18+)
- **MongoDB** (running locally on `mongodb://localhost:27017/grain_db`)

---

## Technical Installation & Setup

1. **Clone the directory and install dependencies:**
   ```bash
   npm install
   ```

2. **Configure Environmental Variables (`.env`):**
   Create a `.env` file in the root directory:
   ```env
   PORT=3000
   MONGODB_URI="mongodb://localhost:27017/grain_db"
   JWT_SECRET="supersecretkeyforgraindistribution"
   ```

3. **Launch the development platform:**
   ```bash
   npm run dev
   ```
   The backend server and frontend assets will run together on [http://localhost:3000](http://localhost:3000).

4. **Resilient Local Fallback:**
   The application features an automatic local JSON-file-backed database. If your local MongoDB daemon is unreachable, the system gracefully falls back to `server_data/grain_db.json`, keeping all logins, updates, and records 100% functional and persistent!

---

## Pre-seeded Credentials for Demo Testing
Click **Demo Auto-Fill** on any of the login modals to automatically enter:
- **BPL Card Holder**: Card Number: `BPL293847581` / Password: `Customer@123`
- **Area Ration Officer**: Email: `rajesh.officer@grain.gov.in` / Password: `Officer@123`
- **Ministry Admin**: Email: `admin@grain.gov.in` / Password: `Admin@123`
---

### Project Information
Built using JavaScript, React, Node.js, and other modern web technologies.