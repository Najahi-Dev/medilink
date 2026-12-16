# MediLink

MediLink is a multi-clinic appointment and patient management system. Patients find a doctor and book a
visit online, reception runs the front desk, doctors manage their day and record consultations, clinic
admins run their branch, and a super admin oversees every clinic, all on one shared appointment record.

The repository holds two apps:

| App | Folder | Stack | Default URL |
| --- | --- | --- | --- |
| Web frontend | repo root | Next.js 16 (App Router), React 19, Tailwind CSS v4 | http://localhost:3000 |
| REST API | `backend/` | Express 5, MongoDB (Mongoose 9), Node.js | http://localhost:5000/api/v1 |

---

## Contents

- [Features by role](#features-by-role)
- [Platform features](#platform-features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Testing](#testing)
- [Deployment](#deployment)
- [Development workflow](#development-workflow)
- [Documentation](#documentation)
- [Team and collaborators](#team-and-collaborators)

---

## Features by role

MediLink has five roles. Each signs in to its own area and sees only what that role needs.

### Patient (`/patient`)
- Sign in with a **Patient ID and a one-time code** sent by SMS or email. You can also register online or recover a forgotten Patient ID.
- **Find doctors** by specialty, clinic and availability, and view doctor profiles and open times.
- **Book in three steps**: Time, then Details, then Review and confirm, followed by a success screen with the booking reference.
- **My appointments**: view, reschedule or cancel (within the clinic's cut-off), add to Google, Apple or Outlook calendar.
- **Appointment QR code** and a **printable invoice** for each booking.
- **Online payment** through PayHere, where the clinic has it enabled.
- Medical **records**, **messages** with the clinic, **support tickets**, notifications and profile.

### Reception (`/reception`)
- Today's **queue board**: check-in, status updates and the next steps for each visit.
- **Booking desk** for walk-in and phone bookings, with patient search and registration. Patients who registered online are found by Patient ID, NIC, mobile or email, so they aren't registered twice.
- Booking **requests**, the appointments list, printable **slips**.
- **Scan a booking QR** with a desk scanner or the device camera to open the full patient and booking details.
- Chat, notifications and reports.

### Doctor (`/doctor`)
- **Dashboard** for the day, plus the appointments list with filters.
- **Consultation form** to record diagnosis and notes.
- **Availability**: weekly schedule, blocked time and leave. Any affected patients are handled before the time is closed.
- **Scan a booking QR** to see the patient's past medical history.
- Profile (visit length, specialty, bio) and notifications.

### Clinic admin (`/admin`)
- Clinic **dashboard** and **appointments**: filters by doctor, status, booking channel and **payment status** (paid, not paid, refunded), a cancellations and no-shows view, and CSV export.
- Manage **doctors**, **reception staff**, **services** (with prices) and **patients**.
- **Schedules**: opening hours, doctors' weekly hours, time off and clinic closures.
- **Clinic settings**: booking window, cancellation cut-off and reminders.
- **Complaints and inquiries** (tickets), chat, reports and QR scanning.

### Super admin (`/super-admin`)
- System **dashboard** with charts across all clinics.
- Manage **clinics** (including opening hours), **clinic admins**, and **users and roles**.
- **Audit logs** of sensitive actions, and **reports**.
- **System settings**: integrations, turning SMS on or off, and the SMSlenz credit balance.
- Two-step sign-in (TOTP) is **mandatory** for super admins, with one-time backup codes.

---

## Platform features

- **Notifications**: in-app, email and SMS. Reminders go out 24 hours and 2 hours before a visit. When SMS is off, one-time codes fall back to email.
- **QR codes** on every appointment. Scanning one opens a different view for reception (booking and patient details) and for doctors (medical history). Every scan is audited.
- **Automatic slots**: generated for each active doctor up to the clinic's booking window, refreshed daily and whenever availability changes. Slot holds expire after 5 minutes.
- **Safe booking**: booking, rescheduling and cancelling run in MongoDB transactions, so a slot can never be double-booked.
- **Security**:
  - access and refresh tokens are kept in httpOnly cookies and never reach browser JavaScript
  - refresh tokens rotate, and reusing an old one revokes the session
  - rate limits per IP and per account
  - staff accounts lock after repeated failed passwords
  - role-based permissions, clinic-scoped data, and an audit trail
- **Accessible, mobile-first UI**:
  - works from 320 px phones to large desktops
  - 48 px touch targets, keyboard and screen-reader support, WCAG 2.1 AA contrast
  - light and dark themes
  - collapsible desktop sidebar (Ctrl+B) and a phone-style bottom tab bar
- **Payments**: PayHere checkout, confirmed only by PayHere's signed server-to-server notification and never by the browser redirect.

---

## Architecture

```
Browser ──► Next.js (Vercel or Node)                 ──►  Express API (backend/)   ──►  MongoDB (replica set)
            · Server Components render pages              · /api/v1 REST routes          · Atlas or local rs0
            · /api/auth/* sets httpOnly cookies           · cron jobs: reminders,
            · /api/v1/* BFF pass-through                    slot generation, holds
            · proxy.ts guards routes by role              · SMSlenz, SMTP, PayHere
```

- The browser **never calls the API directly**. Next.js calls it server-side with the user's token (the backend-for-frontend, or BFF, pattern), so tokens stay in httpOnly cookies.
- The API answers JSON in one envelope: `{ "success": boolean, "message": string, "data": any }`, plus a stable error `code` where useful.
- Background work (reminders every minute, nightly slot generation) runs inside the API process with `node-cron`. That's why the API must run on an always-on host.

---

## Tech stack

**Frontend**
- **Next.js 16.4** with the App Router, Cache Components, partial prerendering and Turbopack, on **React 19**.
- **Tailwind CSS v4**, configured in CSS through `app/globals.css` design tokens.
- **shadcn/ui** components in the `base-nova` style, built on Base UI.
- `lucide-react` icons and `sonner` toasts.
- `motion` for app animation; GSAP only on marketing pages.
- `flatpickr` date and time pickers; `jsqr` for camera QR scanning.
- `zod` validation and `jose` for JWT handling.

**Backend**
- **Express 5** with **Mongoose 9** on **MongoDB** (replica set required).
- Security: `helmet`, `cors`, `express-rate-limit`, `express-validator`.
- `jsonwebtoken` and `bcryptjs` for auth, `speakeasy` for TOTP two-step sign-in.
- `node-cron` for scheduled jobs.
- `nodemailer` (email), the SMSlenz API (SMS), `qrcode` (QR images) and PayHere (payments).
- Tests: Node's built-in test runner with `mongodb-memory-server`.

**Tooling**
- ESLint 9 and TypeScript 5.
- Postman collection in `backend/postman` and `.postman/`.
- GitHub for code and pull requests; Jira for tracking.

---

## Project structure

```
medilink/
├── app/                      Next.js routes (one folder per role area)
│   ├── patient/              Patient portal
│   ├── reception/            Front desk
│   ├── doctor/               Doctor area
│   ├── admin/                Clinic admin
│   ├── super-admin/          Super admin
│   ├── login/, patient-login/, register/, recover-id/, forgot-password/, change-password/
│   ├── api/                  BFF: /api/auth/* (cookies) and /api/v1/* (pass-through)
│   ├── layout.tsx            Fonts, theme script, toasts
│   └── globals.css           Design tokens (light and dark) and Tailwind theme
├── components/
│   ├── ui/                   shadcn/ui primitives (button, input, dialog...)
│   ├── app-shell/            Sidebar, mobile drawer, bottom tabs, sign-out
│   ├── forms/                Date/time pickers, segmented control, field errors
│   ├── patient/ reception/ doctor/ clinic/ super-admin/ scan/ auth/ ...
│   └── status-badge.tsx      Appointment status pills (colour + icon + text)
├── lib/                      API clients, session/auth helpers, formatting, URL state
├── proxy.ts                  Route guard and redirects (Next.js 16 "proxy")
├── public/                   Static assets
├── MediLink_logo/            Source logo artwork
├── docs/                     UI/UX rules, system workflow, porting guide
└── backend/
    ├── server.js / app.js    Entry point and Express app
    ├── config/               Database connection
    ├── routes/               auth, master data, appointments, workflow, patient portal
    ├── controllers/          Request handlers per area
    ├── services/             Booking, slots, schedules, notifications, SMS, email, PayHere, QR, audit
    ├── models/               Mongoose schemas
    ├── middleware/           Auth, permissions, clinic scope, validation, errors
    ├── jobs/                 Cron jobs (reminders, slot generation)
    ├── seeds/                Seed data and sample doctors
    ├── tests/                API tests (node:test + in-memory MongoDB)
    └── postman/              Postman collection and environment
```

---

## Getting started

### 1. Prerequisites

- **Node.js 20 or later** and npm.
- **MongoDB running as a replica set**, because booking uses transactions. Either option works:
  - **MongoDB Atlas**: every Atlas cluster, including the free M0 tier, is a replica set.
  - **Local single-node replica set**:
    ```bash
    mongod --replSet rs0 --dbpath <your-data-folder>
    mongosh --eval "rs.initiate()"
    # URI: mongodb://127.0.0.1:27017/medilink_dev?replicaSet=rs0
    ```

### 2. Clone

```bash
git clone https://github.com/Najahi-Dev/medilink.git
cd medilink
```

### 3. Backend

```bash
cd backend
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
# Edit .env:
#   - DB_MODE and MONGO_LOCAL_URI or MONGO_ATLAS_URI
#   - JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (two different random strings, 32+ characters each)
#   - SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD
npm install
npm run seed                  # super admin, a sample clinic and staff (safe to run again)
npm run seed:doctors          # optional: five sample doctors with weekly availability
npm run dev                   # http://localhost:5000, health check at /api/health
```

Without SMTP or SMS settings, development mode prints emails, one-time codes and staff passwords to the
backend console instead of sending them.

### 4. Frontend

In a second terminal, from the repo root:

```bash
cp .env.example .env.local    # PowerShell: Copy-Item .env.example .env.local
# Make sure BACKEND_API_URL=http://localhost:5000/api/v1
npm install
npm run dev                   # http://localhost:3000
```

### 5. Sign in

- **Staff** (super admin, clinic admin, reception, doctor) sign in at `/login`.
  - The super admin uses the email and password from `backend/.env`.
  - On first sign-in the super admin sets up two-step sign-in with an authenticator app and saves the backup codes.
  - Staff created in the app get a temporary password by email (or in the backend console during development) and must change it on first sign-in.
- **Patients** sign in at `/patient-login` with their Patient ID and a one-time code. New patients can register at `/register`.

---

## Environment variables

### Frontend (`.env.local`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `BACKEND_API_URL` | Yes | Base URL of the API, e.g. `http://localhost:5000/api/v1`. Read only on the server; the browser never sees it. |
| `TRUST_PROXY` | No | Set to `1` when Next.js runs behind a trusted proxy, so the real client IP is forwarded to the API for rate limiting. On Vercel this is detected automatically. |

`.env.example` also lists placeholders for planned integrations, such as maps and video. The frontend
doesn't read them yet.

### Backend (`backend/.env`)

The full table is in [`backend/README.md`](backend/README.md#environment-variables). The most important variables:

| Variable | Purpose |
| --- | --- |
| `DB_MODE`, `MONGO_LOCAL_URI`, `MONGO_ATLAS_URI` | Database selection and connection strings |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Token signing secrets (different, 32+ characters) |
| `FRONTEND_URL` | Allowed browser origins (comma-separated). QR codes also link here. Required in production. |
| `TRUST_PROXY` | Express proxy trust, for real client IPs behind a load balancer |
| `SMTP_*`, `EMAIL_FROM` | Email delivery |
| `SMS_PROVIDER`, `SMSLENZ_USER_ID`, `SMSLENZ_API_KEY`, `SMS_FROM` | SMS delivery through SMSlenz. These can also be set on the System settings screen. |
| `PAYHERE_*` | PayHere merchant settings, plus return, cancel and notify URLs |
| `SUPER_ADMIN_*`, `SEED_*` | Seed accounts |

**Never commit `.env` or `.env.local`.** Both are git-ignored. Use a different set of secrets for production.

---

## Scripts

| Where | Command | What it does |
| --- | --- | --- |
| root | `npm run dev` | Start Next.js in development mode (Turbopack) |
| root | `npm run build` | Production build |
| root | `npm start` | Serve the production build |
| root | `npm run lint` | ESLint |
| backend | `npm run dev` | Start the API with auto-reload (nodemon) |
| backend | `npm start` | Start the API |
| backend | `npm run seed` | Seed the super admin, a sample clinic and staff |
| backend | `npm run seed:doctors` | Seed sample doctors, services and weekly availability |
| backend | `npm run reset-staff` | Development helper: issue and print new temporary passwords for the seeded staff |
| backend | `npm test` | Run the API test suite |

---

## Testing

- **API**: `cd backend && npm test`.
  - Runs every suite in `backend/tests` against an in-memory MongoDB replica set, so it needs no database setup.
  - Covers auth, permissions, booking, schedules, reception, the patient portal, settings, reports and audit logs.
- **Postman**:
  - Import the collection and environment from `backend/postman/`.
  - See [`backend/POSTMAN_TESTING_GUIDE.md`](backend/POSTMAN_TESTING_GUIDE.md).
- **Frontend**:
  - `npm run lint` and `npm run build` must pass.
  - Check UI changes in a browser at 320, 390, 820 and 1280 px widths (see [UI/UX rules](docs/ui-ux-rules.md#13-definition-of-done-for-ui-work)).

---

## Deployment

| Part | Recommended host | Notes |
| --- | --- | --- |
| Frontend | **Vercel** | Import the repo and keep the root directory as `./`. Set `BACKEND_API_URL` to the API's public URL plus `/api/v1`. |
| API | **Render, Railway or a VPS** (always-on) | Root directory `backend`, build `npm ci`, start `npm start`. Use an instance that doesn't sleep: reminders run every minute. |
| Database | **MongoDB Atlas** | Allow the API host's IP addresses in Atlas Network Access. |

Production checklist for the API:

1. Set `NODE_ENV=production` and `DB_MODE=atlas`.
2. Use new JWT secrets, not your local ones.
3. Set `FRONTEND_URL=https://<your-frontend-domain>`.
4. Set `TRUST_PROXY=1`.
5. Set real SMTP, SMSlenz and PayHere credentials. `PAYHERE_NOTIFY_URL` must be the API's public URL.
6. Run `npm run seed` once against the production database.

Both hosts serve HTTPS. The camera QR scanner needs it.

---

## Development workflow

- **Branches**:
  - `main` is the release branch.
  - `develop` collects finished work.
  - each team member works on a personal branch (`najahi`, `nilshad`, `hamthy`, `suhait`, `saadik`).
- **Pull requests**:
  - Open them from your branch into `develop`; `develop` merges into `main` for a release.
  - Pull `develop` into your branch often to keep conflicts small.
- **Commits**: use conventional commit messages, e.g. `feat(backend): ...`, `fix: ...`, `chore: ...`.
- **UI work** must follow [`docs/ui-ux-rules.md`](docs/ui-ux-rules.md). Its rules are binding: mobile-first, design tokens only, WCAG AA, 48 px touch targets.
- **Next.js 16** differs from older versions in several APIs, for example `proxy.ts` and Cache Components. Check `node_modules/next/dist/docs/` before using an API you don't know (see [`AGENTS.md`](AGENTS.md)).

---

## Documentation

| Document | Contents |
| --- | --- |
| [`docs/system-workflow.md`](docs/system-workflow.md) | End-to-end workflow, every screen per role, build order |
| [`docs/ui-ux-rules.md`](docs/ui-ux-rules.md) | Binding UI/UX, accessibility and responsive rules |
| [`docs/medilink-screen-port-instructions.md`](docs/medilink-screen-port-instructions.md) | Porting Magic Patterns screens into the app |
| [`backend/README.md`](backend/README.md) | API setup, every environment variable, conventions, full route list |
| [`backend/POSTMAN_TESTING_GUIDE.md`](backend/POSTMAN_TESTING_GUIDE.md) | Testing the API with Postman |
| [`BACKEND_AUDIT.md`](BACKEND_AUDIT.md) | Backend review findings |

---

## Team and collaborators

| Member | GitHub | Branch | Contributions |
| --- | --- | --- | --- |
| **Najahi** | [@Najahi-Dev](https://github.com/Najahi-Dev) | `najahi` | Project lead and repository owner. Project setup, design system and UI rules, frontend for every role, backend features (clinic admin, reception, patient portal, QR scanning, SMS, payments), reviews and merges pull requests. |
| **Mohamed Nilshad** | [@mohamedNilshad](https://github.com/mohamedNilshad) | `nilshad` | Doctor area: dashboard, appointments, notifications and profile. |
| **Mohamed Hamthy** | [@mohamedhamthy](https://github.com/mohamedhamthy) | `hamthy` | Backend APIs and services. |
| **Suhait** | [@Suhaitsht](https://github.com/Suhaitsht) | `suhait` | Backend foundation: Express API server and MongoDB connection setup. |
| **Saadik** | [@SaadikSiddeek](https://github.com/SaadikSiddeek) | `saadik` | Backend APIs and services. |

Want to contribute? Ask the repository owner for access, then follow the [development workflow](#development-workflow).

---

## License

This is a private project. No open-source license has been granted; all rights are reserved by the MediLink team.
