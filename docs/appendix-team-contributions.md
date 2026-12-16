# Appendix: Team Members' Individual Contributions

This appendix summarizes the individual responsibilities and technical contributions of each MediLink team member across the frontend web application (`Next.js 16`), REST API (`backend/`), database layer (`MongoDB` / `Mongoose`), testing, and documentation.

---

## Team Overview

| Team Member | GitHub | Branch | Primary Role & Focus Area |
| --- | --- | --- | --- |
| **Najahi** | [@Najahi-Dev](https://github.com/Najahi-Dev) | `najahi` | Full-Stack Architecture, UI/UX System, Clinic Admin, Reception, Patient Portal & Integrations, Diagrams |
| **Mohamed Nilshad** | [@mohamedNilshad](https://github.com/mohamedNilshad) | `nilshad` | Project Lead, Doctor Portal Frontend (Dashboard, Appointments, Notifications, Profile, Final Report, Documentation) |
| **Mohamed Hamthy** | [@mohamedhamthy](https://github.com/mohamedhamthy) | `hamthy` | Core Backend APIs, Services, Middleware & Postman Collection |
| **Suhait** | [@Suhaitsht](https://github.com/Suhaitsht) | `suhait` | Backend Server Foundation, Express Setup & MongoDB Connection |
| **Saadik** | [@SaadikSiddeek](https://github.com/SaadikSiddeek) | `saadik` | Backend APIs, Services & Support |

---

## Individual Contributions

### 1. Najahi (`@Najahi-Dev` — Branch: `najahi`)
**Role:** Project Lead & Full-Stack Developer

- **Project Architecture & Setup:**
  - Initialized the Next.js 16 (App Router, Turbopack, Tailwind CSS v4) frontend and established the BFF (Backend-for-Frontend) authentication architecture (`/api/auth/*` httpOnly cookie sessions, token refresh rotation, and `proxy.ts` route protection).
  - Authored binding UI/UX & accessibility standards (`docs/ui-ux-rules.md`), system workflow documentation (`docs/system-workflow.md`), and `README.md`.
  - Configured Vercel deployment, global design tokens (light/dark themes), responsive app shell (collapsible sidebar + mobile bottom tabs), and MediLink branding assets.
- **Patient Portal (`/patient`):**
  - Implemented patient registration, OTP login, Patient ID recovery, profile completion, doctor search/filtering, 3-step booking wizard (with cancellation terms and PayHere online payment selection), appointment management, QR codes, printable invoices, visit records, real-time AJAX chat, and support tickets.
- **Reception & Clinic Admin Portals (`/reception`, `/admin`):**
  - Built the reception day board (with unpaid-first payment queue and desk check-in/payment recording), walk-in/phone booking desk, Patient ID recovery at the desk, QR scanner, clinic services/staff/doctor/schedule management, complaints & inquiries workspace, clinic chat, and date-range reports with CSV export.
- **Super Admin & Platform Integrations (`/super-admin`):**
  - Implemented clinic & clinic-admin management, user/role permissions, audit logs, cross-clinic reports, system settings, mandatory TOTP MFA, push notifications, SMSlenz integration, and PayHere Sandbox checkout & webhook verification.
- **Repository & Quality:**
  - Reviewed and merged team pull requests into `develop` and `main`; maintained backend test suites (`node:test` + `mongodb-memory-server`).

---

### 2. Mohamed Nilshad (`@mohamedNilshad` — Branch: `nilshad`)
**Role:** Frontend Developer — Doctor Portal

- **Doctor Dashboard (`/doctor`):**
  - Implemented the doctor's daily overview dashboard, today's schedule timeline, weekly appointments chart, mini calendar, and unread activity feed.
- **Doctor Appointments & Consultations (`/doctor/appointments`):**
  - Built the doctor appointments list and calendar views with status, consultation-type, date-range, and patient search filters, plus consultation documentation workflows.
- **Doctor Notifications & Profile (`/doctor/notifications`, `/doctor/profile`):**
  - Implemented the doctor notification feed and doctor profile management UI (`DoctorProfileForm` for languages, consultation types, visit duration, biography, and notification preferences), along with supporting backend profile updates in `backend/controllers/authController.js`.

---

### 3. Mohamed Hamthy (`@mohamedhamthy` — Branch: `hamthy`)
**Role:** Backend Developer — Core APIs & Services

- **Database Models & Validation:**
  - Implemented core Mongoose schemas (`backend/models/index.js`) and request validation rules across authentication, master data, appointments, and workflows.
- **REST API Controllers & Routes:**
  - Built core Express controllers (`authController.js`, `appointmentController.js`, `masterController.js`, `workflowController.js`) and route modules (`authRoutes.js`, `appointmentRoutes.js`, `masterRoutes.js`, `workflowRoutes.js`).
- **Services, Middleware & Background Jobs:**
  - Implemented JWT authentication, role/clinic-scope middleware, audit logging, booking transactions, email/SMS/notification services, and scheduled reminder jobs (`backend/jobs/reminderJob.js`).
- **API Testing & Documentation:**
  - Created initial backend unit/integration tests (`app.test.js`, `models.test.js`, `validators.test.js`, `followUpRegressions.test.js`), Postman collections (`backend/postman/`), and `backend/README.md` / `POSTMAN_TESTING_GUIDE.md`.

---

### 4. Suhait (`@Suhaitsht` — Branch: `suhait`)
**Role:** Backend Developer — Server & Database Foundation

- **Express Server Initialization:**
  - Set up the initial Express API entry point (`backend/server.js`), project dependencies (`backend/package.json`), and `.gitignore` configuration for the backend service.
- **MongoDB Connection & Environment Configuration:**
  - Implemented the database connection module (`backend/config/db.js`) supporting local and MongoDB Atlas replica set URIs, and configured backend environment variable templates (`backend/.env.example`).

---

### 5. Saadik (`@SaadikSiddeek` — Branch: `saadik`)
**Role:** Backend Developer — APIs & Services

- **Backend APIs & Services:**
  - Contributed to backend API endpoints and service-layer implementation supporting clinic operations and workflows.
