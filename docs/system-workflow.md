# MediLink System Workflow (Frontend-first Plan)

This document describes the system workflow for MediLink and the order in which the frontend will be built.
The backend (Next.js API routes + MongoDB, PayHere, SMSlenz) will be added later; the frontend is built
against a mock service layer so the backend can be swapped in without touching screens.

---

## 1. Big picture

Five roles share one appointment record. Each role sees and changes a different part of it:

```
            ┌──────────── Super Admin (all clinics) ────────────┐
            │   Clinics · Clinic Admins · Roles · Audit logs    │
            └───────────────────────┬───────────────────────────┘
                                    │ creates
            ┌───────────── Clinic Admin (one branch) ───────────┐
            │ Doctors · Reception · Services · Hours · Tickets  │
            └───────┬──────────────────────────────┬────────────┘
                    │ creates                      │ creates
              ┌─────▼─────┐                  ┌─────▼──────┐
              │  Doctor   │◄── APPOINTMENT ──►│ Reception  │
              │ availab., │      (core)       │ walk-in,   │
              │ notes     │                   │ arrival    │
              └───────────┘        ▲          └────────────┘
                                   │ books / reschedules / cancels
                              ┌────┴────┐
                              │ Patient │── Support ticket ──► Admin/Staff chat
                              └─────────┘
```

Build the **appointment** first, because every role reads or writes it.

---

## 2. Core workflows

### A. Authentication (shared by every role)

```
Patient:  Register → "Link sent" → Verify email → Login → MFA → Complete profile → Dashboard
Staff:    Login → Password → MFA (OTP) → [first login? → Change temp password] → role dashboard
```

There is one login screen. After MFA, the user's role decides which area they land in.

### B. Appointment lifecycle (the most important part)

```
            ┌─────────► Rescheduled (new slot, same record + history)
            │
Booked ──► Confirmed ──► Arrived ──► Completed (doctor adds consultation notes)
  │            │
  │            └──────► No-show (reception)
  └────────────┴──────► Cancelled (patient / reception / doctor ≥ 24 h before start)
```

Each change triggers a notification (in-app now; SMS via SMSlenz later).

### C. Booking

- **Patient (self):** Search doctors → Doctor profile → Pick slot → Details → Review & confirm → (PayHere) → Confirmation + notification
- **Reception (walk-in/phone):** **Search patient first** → found? choose them : register new → choose doctor → slot → confirm

### D. Doctor blocks time (conflict flow)

```
Doctor sets leave/block → system finds existing bookings in that range
   ├─ none → save
   └─ some → Conflict popup lists the affected patients → Confirm
                → appointments marked for reschedule/cancel → affected patients notified
```

### E. Support ticket

```
Patient creates ticket (feedback/complaint/inquiry) → Open → In progress → Resolved → Closed
                                   └─ chat with admin is enabled only while the ticket is not Closed
```

Patients can view their past submissions and their status.

### F. Notification triggers

| Trigger | Recipients |
| --- | --- |
| Booking confirmed | Patient, Doctor |
| Rescheduled | Patient, Doctor |
| Cancelled | Patient, Doctor |
| Reminder (e.g. 24 h before) | Patient |
| Doctor block conflict | Affected patients |
| Ticket reply / status change | Patient |

---

## 3. Frontend structure (Next.js App Router)

```
app/
  (public)/          landing, search doctors, doctor profile
  (auth)/            login, mfa, register, verify-email, change-password
  patient/           dashboard, appointments/[id], book, reschedule, support, chat, notifications, profile
  doctor/            dashboard, appointments, availability, notifications, profile
  reception/         schedule, patients, book, chat, reports, profile
  admin/             dashboard, doctors, staff, patients, services, schedules, appointments, tickets, chat, reports, settings
  super-admin/       dashboard, clinics, users, reports, audit-logs, settings, security
```

Each role folder gets its own `layout.tsx` with a shared **AppShell**: a sidebar on `lg`, and a bottom
nav or drawer on phones (see `docs/ui-ux-rules.md`).

---

## 4. Frontend-only now, backend later

1. **`lib/types.ts`** – domain types: `User`, `Role`, `Clinic`, `Doctor`, `Patient`, `Appointment`,
   `AppointmentStatus`, `Slot`, `Availability`, `Ticket`, `Message`, `Notification`, `AuditLog`.
   Write these once; the MongoDB schemas are modelled on them later.
2. **`lib/api/*.ts`** – a service layer (`getAppointments()`, `bookAppointment()`, `blockTime()`…) that
   returns Promises. For now it reads and writes mock data (in memory / `localStorage`). Later, only the
   function bodies change to `fetch('/api/...')`; the screens stay untouched.
3. **Mock auth** – a fake login that stores `{ role, clinicId }` in a cookie, plus route guards per role
   folder. Next 16 changed the middleware conventions, so check `node_modules/next/dist/docs` before
   writing the guard.
4. **Mock data** – 2 clinics, ~6 doctors, ~20 patients and appointments in every status, so each screen
   can show its empty, loading and error states.

---

## 5. Build order

| Phase | What | Why this order |
| --- | --- | --- |
| **0. Foundation** | Types, mock service layer, AppShell + role nav, shared components (AppointmentCard, Calendar/Agenda view, DataTable that turns into cards on phones, Filters sheet, Confirm dialog/bottom sheet, OTP input, ChatThread, NotificationList) | Every later screen reuses these |
| **1. Auth** | Login → MFA → role redirect, register, verify email, change temp password | Gives every role its entry point |
| **2. Patient** ⭐ | Dashboard, search + doctor profile, connect the existing booking flow (`app/book`), my appointments, details, reschedule/cancel, notifications | Patient actions create the appointment data every other role needs |
| **3. Doctor** | Dashboard (today/upcoming/changes), list + filters, status update, consultation notes, availability + conflict popup | Consumes the appointments and adds the conflict logic |
| **4. Reception** | Clinic schedule, patient search → register, walk-in booking (reuse the slot picker), arrival/no-show, daily report | Mostly reuses components from phases 2–3 |
| **5. Support & chat** | Tickets (patient), ticket inbox (admin), chat threads | Shared by Patient, Reception and Admin |
| **6. Clinic Admin** | CRUD for doctors/staff/services, opening hours, monitoring, reports | Mostly tables and forms |
| **7. Super Admin** | Clinics, clinic admin creation, users & roles, cross-clinic reports, audit logs, settings | Builds on the admin screens |

### Where to start

**Phase 0 → 1 → 2.** First task: `lib/types.ts` plus the mock service layer, then refactor
`lib/clinic-data.ts` and `app/book` to use them. Next: the AppShell and the login/MFA screens.

---

## 6. Open questions

- **PayHere:** do patients pay when booking (mandatory?), or at the clinic? This decides whether there is
  a payment step between Review and Confirmation.
- **Patient cancellation rules:** the 24 h rule is written for doctors. Does it also apply to patients?
- **Chat vs. ticket chat:** is "Chat (Patient → Staff)" separate from ticket-based chat with the admin,
  or the same thing? Recommendation: route all patient chat through tickets.
- **Reschedule limits:** how many times can an appointment be rescheduled, and up to how close to the
  start time?

---

## 7. Auth & security (implemented in Phase 0)

| Piece | Where | Notes |
| --- | --- | --- |
| Access token (JWT HS256, 15 min) | `ml_at` httpOnly cookie, path `/` | Claims: `sub`, `role`, `clinicId`, `sid`, `mcp` |
| Refresh token (JWT, separate key, 7 days) | `ml_rt` httpOnly cookie, path `/api/auth` | Rotated on every use; replaying an old one revokes the session |
| MFA challenge (JWT, 5 min) | `ml_mfa` httpOnly cookie | 6-digit code, max 5 attempts, single use |
| IP rate limiting | `lib/auth/rate-limit.ts` | Sliding window per IP: login 10/15 min (+5 per IP+email), MFA 10/15 min, refresh 60/15 min, API 120/min. 429 + `Retry-After` |
| Route guard | `proxy.ts` | Checks token + role; expired → `/api/auth/refresh?next=` → back |
| Server check | `requireRole()` / `getSession()` in `lib/auth/session.ts` | Also checks revocation + account status. Call in every page/handler |
| Client fetch | `lib/api/client.ts` | 401 → one shared refresh → retry |
| CSRF | SameSite=Lax cookies + Origin check on auth POSTs | |

Endpoints: `POST /api/auth/login`, `POST /api/auth/mfa`, `POST|GET /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`.

**Before production:** move sessions, MFA challenges and rate-limit counters from memory to MongoDB/Redis
(in-memory only works on one server); send MFA codes via email/SMSlenz; set `TRUST_PROXY=1` behind a
trusted proxy so rate limiting sees real client IPs.
