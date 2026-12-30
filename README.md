# SiraO — Security Operations ERP

**SiraO** (Indel Security ERP) is a full-stack security operations management platform built with **Next.js 14**, **TypeScript**, **Prisma (SQLite)**, **Tailwind CSS**, and **Electron** for optional offline-first Windows desktop packaging.

It centralizes workforce management, client & site contracts, shift rostering, control-room call monitoring, incident/event tracking, compliance, invoicing, payroll, reporting, and role-based access control (RBAC).

---

## Key Modules & Features

- **Dashboard** — Operational overview with live KPIs, shift coverage, and visual charts (`recharts`).
- **Workforce Management**
  - **Employees** — Guard profiles, guard groups, screening/onboarding, holiday requests, and document uploads.
  - **Subcontractors** — Subcontractor companies, approval workflows, and subcontractor staff tracking.
- **Clients & Sites** — Client accounts, multi-branch site assignments, contract details, and soft-delete/trash management.
- **Roster & Scheduling** — Client rosters, site rosters, employee rosters, shift assignment, and attendance book-on/book-off tracking.
- **Call Monitor** — Control room check-call scheduling and monitoring.
- **Events & Callouts** — Incident logging, operational events, and callout dispatch tracking.
- **Compliance** — License/document expiry tracking and compliance status monitoring.
- **Finance**
  - **Invoicing** — Client invoices, payments, and credit notes.
  - **Payroll** — Employee payroll runs, marking, and salary advance payments.
- **Reports** — Structured operational, workforce, roster, and finance report catalog.
- **Permissions & RBAC** — Multi-branch user management, granular role-based permissions (`ADMIN`, `MANAGER`, `OPERATOR`), session management, and audit logs.
- **Settings** — Company profile, branch configuration, and system preferences.
- **Desktop App (Electron)** — Runs locally as a standalone Windows desktop application with built-in SQLite database backup support.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 14 (App Router), React 18, TypeScript |
| **Styling & Motion** | Tailwind CSS, Framer Motion, Lucide React |
| **Charts** | Recharts |
| **Database & ORM** | SQLite via Prisma 5 (`@prisma/client`) |
| **Authentication** | Cookie/session-based auth with `bcryptjs` password hashing & RBAC |
| **Desktop Packaging** | Electron & Electron Builder (Windows NSIS installer) |

---

## Project Structure

```text
├── app/
│   ├── api/            # REST API route handlers (auth, workforce, clients, sites, shifts, finance, etc.)
│   ├── globals.css     # Global styles
│   ├── layout.tsx      # Root layout
│   └── page.tsx        # Main ERP workspace shell
├── components/         # Feature modules (dashboard, workforce, clients, sites, roster, calls, events, compliance, finance, reports, permissions, settings, layout, auth)
├── electron/           # Electron main & preload scripts (desktop window + SQLite backup IPC)
├── lib/                # Prisma client, auth helpers, API guards, and report catalog
├── prisma/
│   ├── schema.prisma   # SQLite database schema
│   └── seed.ts         # Operational sample dataset & default users
└── scripts/            # End-to-end test scripts
```

---

## Getting Started

### Prerequisites

- **Node.js** 18+ (20+ recommended)
- **npm**

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Create a `.env` file in the project root:

```env
DATABASE_URL="file:./indel.db"
```

### 3. Initialize & Seed the Database

Generate the Prisma client, push the schema, and seed the sample operational dataset:

```bash
npm run db:generate
npm run db:setup
```

### 4. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Default Seed Accounts

After running `npm run db:setup`, you can sign in with the seeded development accounts:

| Role | Username | Password |
| :--- | :--- | :--- |
| **Admin** | `admin` | `Admin@123` |
| **Manager** | `manager` | `Manager@123` |
| **Operator** | `operator` | `Operator@123` |

> Change or remove default passwords before deploying to any production environment.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the Next.js production bundle |
| `npm run start` | Start the Next.js production server |
| `npm run lint` | Run Next.js ESLint checks |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:push` | Push Prisma schema to SQLite |
| `npm run db:seed` | Seed the SQLite database |
| `npm run db:setup` | Push schema and seed the database |
| `npm run desktop:dev` | Run Next.js (port 3001) alongside Electron in dev mode |
| `npm run desktop:build` | Build Next.js and package a Windows installer (`dist-desktop/`) |
