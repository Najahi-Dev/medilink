# MediLink System Workflow & Frontend Plan

How MediLink works end to end, every screen the frontend needs, and the order we build them in.
Source: the requirements list and the **Screen-Wise Breakdown / UI Screen Specifications** (screen IDs
such as `P7`, `D5`, `S8` below refer to that spec). All UI work also follows
[`docs/ui-ux-rules.md`](ui-ux-rules.md).

**Stack:** Next.js 16 frontend (this repo root) · Express 5 + MongoDB backend (`backend/`) · PayHere
(payments) · SMSlenz (SMS) · Postman · Jira · GitHub.

---

## 1. Big picture

Five roles share one appointment record. Each role sees and changes a different part of it:

```
            ┌──────────── Super Admin (all clinics) ────────────┐
            │ Clinics · Clinic admins · Users & roles · Audit   │
            └───────────────────────┬───────────────────────────┘
                                    │ creates
            ┌───────────── Clinic Admin (one branch) ───────────┐
            │ Doctors · Reception · Services · Hours · Tickets  │
            └───────┬──────────────────────────────┬────────────┘
                    │ creates                      │ creates
              ┌─────▼─────┐                  ┌─────▼──────┐
              │  Doctor   │◄── APPOINTMENT ──►│ Reception  │
              │ availab., │      (core)       │ walk-in,   │
              │ notes     │                   │ check-in   │
              └───────────┘        ▲          └────────────┘
                                   │ books / reschedules / cancels
                              ┌────┴────┐
                              │ Patient │── Support request / chat ──► Clinic staff & admin
                              └─────────┘
```

Build the **appointment** first, because every role reads or writes it.

### Architecture

```
Browser ──httpOnly cookies──► Next.js (pages, Server Components, /api/* pass-through)
                                   │ Bearer token, forwarded client IP
                                   ▼
                              Express :5000 (auth, data, rate limits, audit) ──► MongoDB
```

- The browser only talks to Next.js, so cookies stay first-party and no browser CORS is needed.
- Express owns users, tokens, data, rate limiting and the audit log. Next.js `/api/*` routes become thin
  pass-throughs; `proxy.ts` keeps verifying tokens with the shared secret.
- Until the backend endpoints exist, `lib/services/*` reads the mock data in `lib/mock/db.ts`. When an
  endpoint lands, only that service function changes — pages stay the same.

---

## 2. Core workflows

### A. Sign-in

```
Staff (Doctor, Reception, Clinic Admin):
  Email + password (+ Remember me) ─► [first login? ─► Change temporary password] ─► role home
Super Admin:
  Email + password ─► 6-digit code (OTP / authenticator / backup code) ─► [first time? ─► MFA setup] ─► home
Patient (no password):
  Register ─► Patient ID issued (8 digits, shown + sent by email & SMS)
  Patient ID ─► choose SMS or email ─► 6-digit code ─► [first login? ─► Complete profile] ─► home
```

- One staff login screen (A1); patients use their own Patient ID screen (P2a).
- Temporary passwords: created by an admin, sent to the user, and **no other screen is reachable** until
  changed (A3).
- Lockouts: repeated wrong passwords, Patient IDs or codes lock the account/ID temporarily.
- Forgot password is for staff only (A2). Patients recover their **ID** instead (flow B).

### B. Patient ID recovery

```
NIC + date of birth (+ name) ─► code to registered mobile or email ─► show + resend Patient ID
                                 └─ lost both? ─► "Visit reception with your NIC"
Reception (R4a): verify identity ─► update mobile/email (code to the new contact) ─► resend ID
                 every action audited; the Patient ID itself never changes
```

The ID is never shown before the code is verified.

### C. Appointment lifecycle

```
            ┌─────────► Rescheduled (new slot, same record + history)
            │
Booked ──► Confirmed ──► Arrived ──► Completed (doctor adds consultation information)
  │            │
  │            └──────► No-show (reception)
  └────────────┴──────► Cancelled (reason required; who requested it is recorded)
```

- Auto-confirm is a clinic setting (C14); otherwise Booked waits for staff/doctor confirmation.
- Cancel / reschedule cut-off hours are clinic settings. Doctors must cancel **at least 1 day** before the
  start time.
- Every change is added to the status history and triggers notifications (flow G).

### D. Booking

- **Patient (P5 → P8):** Search → Doctor profile → pick slot → Details (type, reason, notes, attachment)
  → Review (policy note + agreement) → *Payment (optional, PayHere)* → Confirmation + notification.
  If someone else takes the slot first, show a "slot taken" error and keep the other inputs.
- **Reception (R4 → R6):** **Search patient first** → found? select : register new (duplicate check on
  NIC and phone) → service, doctor, date, slot, type, source (walk-in / phone), payment status → confirm.

### E. Doctor blocks time (conflict flow, D7)

```
Doctor sets leave/block ─► system checks existing bookings in that range
   ├─ none ─► save
   └─ some ─► Conflict popup lists affected appointments
                ├─ Block and notify patients
                ├─ Reschedule them first
                └─ Cancel the block
```

### F. Support requests & chat

```
Patient support request (P14): Inquiry / Complaint / Feedback (+ star rating) / Appointment request
   Open ─► In progress ─► Resolved ─► Closed      (reply thread is read-only once Closed)
Chat (P13): patient ↔ clinic staff, optional link to an appointment
Reception inbox (R9): reply, quick templates, "Convert to booking", close
Admin (C11): assign, priority, internal notes, status; C12: admin ↔ staff chat + announcements
```

### G. Notification triggers

| Trigger | Recipients | Channels |
| --- | --- | --- |
| Booked / confirmed | Patient, Doctor | In-app, SMS, email |
| Rescheduled | Patient, Doctor | In-app, SMS, email |
| Cancelled | Patient, Doctor | In-app, SMS, email |
| Reminder (clinic setting, e.g. 24 h and 2 h before) | Patient | SMS, email |
| Doctor schedule change / block conflict | Affected patients | In-app, SMS |
| Support reply / status change | Patient | In-app, email |
| New booking or change since last login | Doctor | In-app |
| Patient ID issued / resent | Patient | SMS, email |

---

## 3. Screen map

### Public and sign-in

| Route | Spec | Screen |
| --- | --- | --- |
| `/login` | A1 | Staff login: email, password (show/hide), Remember me, Forgot password, Patient login link |
| `/login/verify` | S1 | Super Admin code step; first-time MFA setup (QR, manual key, backup codes) |
| `/forgot-password`, `/reset-password` | A2 | Send reset link → new password with strength meter + rules checklist; expired-link state |
| `/change-password` | A3 | Forced temporary-password change |
| `/register` → `/register/success` | P1, P2 | Patient registration (no password) → Patient ID with Copy + Resend (cooldown) |
| `/patient-login` → `/patient-login/verify` | P2a, P2b | Patient ID → choose SMS/email → 6 separate code boxes, resend countdown |
| `/recover-id` | P2c | NIC + date of birth → code → reveal and resend ID |

### Patient — `/patient` (mobile-first; bottom tabs: Home · Doctors · Appointments · Messages · Profile)

| Route | Spec | Screen |
| --- | --- | --- |
| `/patient/welcome` | P3 | Complete profile (first login, skippable, editable later) |
| `/patient` | P4 | Dashboard: completion bar, quick actions, next-appointment card, upcoming / previous, notifications, services |
| `/patient/doctors` | P5 | Search: Doctors / Services tabs, filters, sort, empty state |
| `/patient/doctors/[id]` | P6 | Doctor profile, clinic + map, fee, date strip + slot grid |
| `/patient/book` | P7, P8 | Booking steps (+ optional payment) → confirmation |
| `/patient/appointments` | P9 | Upcoming / Previous / Cancelled tabs with filters |
| `/patient/appointments/[id]` | P10, P12 | Details, status timeline, consultation info; Cancel = confirmation popup with reason |
| `/patient/appointments/[id]/reschedule` | P11 | Current card, new date + slots, policy note |
| `/patient/messages` | P13 | Conversation list + thread |
| `/patient/support` | P14 | New request / My requests (+ reply thread) |
| `/patient/notifications`, `/patient/profile` | P15, P16 | Profile shows Patient ID (Copy); changing email/mobile needs a code on the new contact |

### Doctor — `/doctor` (desktop-first, responsive)

| Route | Spec | Screen |
| --- | --- | --- |
| `/doctor` | D3 | Stat cards, today's schedule with quick actions, activity feed, mini calendar, weekly chart |
| `/doctor/appointments` | D4 | List / Calendar (day, week) toggle, filters, patient search |
| `/doctor/appointments/[id]` | D5 | Patient card, info, status history; Confirm / Complete / Cancel (reason) |
| `/doctor/appointments/[id]/consultation` | D6 | Findings, advice, prescription rows, tests, follow-up, visible-to-patient, previous notes; Save draft / Submit |
| `/doctor/availability` | D7 | Weekly schedule, leave / block form (single, range, recurring), calendar, conflict popup |
| `/doctor/notifications`, `/doctor/profile` | D8, D9 | Profile extras: specialization, qualifications, bio, languages, types, fee (some admin-locked) |

### Reception — `/reception` (own clinic only; clinic name in top bar, no switcher)

| Route | Spec | Screen |
| --- | --- | --- |
| `/reception` | R3 | Date picker, stat cards, schedule board (column per doctor) or grouped list |
| `/reception/patients` | R4 | Search by ID, name, NIC, phone, email; "No patient found" → Register |
| `/reception/patients/new` | R5 | Register walk-in/phone patient, duplicate warning, ID issued |
| `/reception/patients/[id]/recovery` | R4a | Identity check, update contact (code to new contact), resend ID |
| `/reception/book` | R6 | Book for a patient (`?patient=`) |
| `/reception/appointments/[id]` | R7, R8 | Arrived (check-in time), No-show, Reschedule popup, Cancel (reason + requested by), print slip |
| `/reception/requests` | R9 | Inbox + thread, quick replies, Convert to booking, Close |
| `/reception/reports` | R10 | Daily appointments, arrivals, no-shows, cancellations; chart + table; export / print |
| `/reception/profile` | R11 | Profile |

### Clinic Admin — `/admin`

| Route | Spec | Screen |
| --- | --- | --- |
| `/admin` | C3 | KPI cards; charts (over time, by status, service demand, doctor workload, busiest hours); lists |
| `/admin/doctors` (+ `/[id]`) | C4 | List, form (temp password on create), deactivate with future-appointment handling, detail page (✅ CA-3; add is a side panel, not `/new`) |
| `/admin/staff` | C5 | Reception staff list + form, reset password, deactivate; everyone at the clinic (✅ CA-4) |
| `/admin/patients` (+ `/[id]`) | C6 | List, detail (history, requests), edit contact, deactivate / reactivate (✅ CA-7; contact changes stay at reception) |
| `/admin/services` | C7 | Services list + form (doctors assigned, types, duration, fee) (✅ CA-2) |
| `/admin/clinic` | C8 | Clinic info, opening hours per weekday, holidays / closures (✅ CA-1) |
| `/admin/schedules` | C9 | Doctor schedule grid, shifts, rooms, conflict highlights, copy week (✅ CA-5 without rooms and copy week) |
| `/admin/appointments` | C10 | Monitoring table + Cancellations tab, detail drawer, export (✅ CA-6) |
| `/admin/tickets` (+ `/[id]`) | C11 | Complaints & inquiries: thread, internal notes, assign, priority, status; feedback summary (✅ CA-10) |
| `/admin/chat` | C12 | Admin ↔ staff chat, announcements (✅ CA-10) |
| `/admin/reports` | C13 | Report types, filters, charts, table, export PDF / Excel / CSV (✅ CA-9, CSV) |
| `/admin/users`, `/admin/settings` | C14 | Clinic users; slot length, booking window, cut-offs, reminders, auto-confirm, templates |
| `/admin/notifications`, `/admin/profile` | C15, C16 | — |

### Super Admin — `/super-admin`

| Route | Spec | Screen |
| --- | --- | --- |
| `/super-admin` | S2 | System KPIs incl. security alerts; charts by clinic, trend, user growth, service demand; audit feed |
| `/super-admin/clinics` | S3 | List, form, deactivate (soft delete); remove requires typing the clinic name |
| `/super-admin/clinic-admins` | S4 | Create (temp password), reset, deactivate, reassign clinic |
| `/super-admin/users` (+ `/roles`) | S5 | All users, change role, force logout; permissions matrix |
| `/super-admin/reports` | S6 | Cross-clinic comparison, group by clinic / service / month, export |
| `/super-admin/audit-logs` | S7 | Read-only log, filters, before/after drawer, suspicious-event flags, export |
| `/super-admin/settings` | S8 | Tabs: General, Security, Notifications, Payments, Appointments, Integrations, Maintenance |
| `/super-admin/profile` | S9 | Password, MFA status, backup codes, active sessions, log out all devices |

### Shared frame (A6)

Top bar: logo, notification bell with unread count, user menu (Profile, Logout). Side menu on desktop;
bottom tab bar (patient) or drawer (staff) on phones. Only the screens for the signed-in role are shown.

---

## 4. Component inventory

**Built:** Button, Input, Label, Card, Badge, StatusBadge, Separator, Loader, Dialog / bottom sheet,
AlertDialog, ConfirmDialog, Toast (sonner), Alert, AppointmentCard, PageHeader / Section / StatTile /
EmptyState, Stepper, DateStrip, SlotPicker, NavLinks, AppShell. Previews: `/preview/components`,
`/preview/theme`.

**To build:**

| Group | Components |
| --- | --- |
| Sign-in | OtpInput (separate boxes, auto-advance, paste), PasswordInput (show/hide), PasswordStrength (meter + checklist), CopyButton, ResendCountdown, MaskedContact, MFA QR + backup codes |
| Forms | Select, Combobox, MultiSelect, Checkbox, Switch, Tabs, RadioCards, Textarea, DatePicker, DateRangePicker, TimePicker, FileUpload, AvatarUpload, StarRating, FormField (label + hint + error + ARIA) |
| Data | DataTable (sort, filter, paginate, row actions, cards on phones), FilterBar / filter sheet, Pagination, ExportMenu, Drawer, StatusTimeline, ActivityFeed |
| Calendars | MiniCalendar, Day/Week calendar, ScheduleBoard (column per doctor, list on phones), WeeklyAvailabilityEditor, OpeningHoursEditor |
| Communication | NotificationBell + NotificationList, ConversationList, MessageThread, Composer, QuickReplies |
| Charts | Line, Bar, horizontal Bar, Donut, Stacked bar, Heatmap — token colours, data table fallback |
| Layout | TopBar, PatientBottomTabs, ProfileCompletionBar, PermissionMatrix |

---

## 5. Cross-cutting decisions

- **Data access:** Server Components read through `lib/services/*`; browser mutations use `apiFetch`
  → Next `/api/*` → Express.
- **Forms:** react-hook-form + zod; zod schemas shared with the backend. *(Pending approval.)*
- **Tables:** TanStack Table inside our own `DataTable`. *(Pending approval.)*
- **Charts:** Recharts (what shadcn charts use) with `chart-*` tokens and an accessible table behind each
  chart. *(Pending approval.)*
- **Live updates** (chat, notifications, bell count): poll every 15–30 s first; server-sent events later.
- **Access:** role guard in `proxy.ts` + `requireRole()`; reception and clinic admin always scoped to their
  clinic; forced password change blocks every other route; contacts and NICs masked in lists.
- **Payments:** PayHere redirect with success / failure return pages, behind a feature flag.
- **Exports:** CSV in the browser; PDF generated by the backend.

---

## 6. Data model additions

Extend `lib/types.ts` first; the Mongoose models in `backend/` follow the same shapes.

- **Patient:** `patientId` (8 digits, unique, never changes), gender, address, city, alternative phone,
  emergency contact, preferences (clinic, language, consultation type, notification channel, time of day),
  allergies / medical notes, profile completion.
- **Appointment:** reason, notes, attachments, source (online / walk-in / phone), check-in time, cancel
  reason + requested by, reschedule history, consultation info (findings, advice, prescription rows, tests,
  follow-up date, visible-to-patient, draft, last updated by / at).
- **Ticket:** type adds "Appointment request"; priority, assigned to, star rating, internal notes,
  related appointment.
- **Clinic:** code, city, email, map location, logo, facilities, holidays. **Service:** specialization,
  doctors assigned, consultation types, status.
- **User:** last login, failed attempts, locked until, MFA secret, backup codes, sessions.
- **Settings:** clinic level (slot length, booking window, cut-offs, reminder timing, auto-confirm,
  templates) and system level (S8 tabs).
- **AuditLog:** before / after values, device, result (success / failure), suspicious flag.

---

## 7. Build order

| Phase | Scope | Status |
| --- | --- | --- |
| **0. Foundation** | Types, mock data + services, auth tokens, rate limiting, AppShell, role dashboards, dialogs / toasts / alerts, preview pages | ✅ Done |
| **1. Foundation 2** | Form stack, sign-in + form components, DataTable, TopBar + bell + patient bottom tabs, password-change gate, extended types | Partly done (sign-in components, password-change gate) |
| **2. Sign-in** | Staff login (lockout, Remember me), forgot / reset, temp password, Super Admin MFA + setup; patient register → ID → login → code → recover → complete profile | ✅ Done — connected to the backend (`/login`, `/patient-login`, `/register`, `/recover-id`, `/forgot-password`, `/change-password`, `/patient/welcome`) |
| **3. Patient** | P3–P16: profile, home, find a doctor, booking on real data, payment, my appointments, records, messages, support — see §13 (PT-0 to PT-8) | ✅ Done |
| **4. Doctor** | D3–D7 incl. calendar and conflict popup | |
| **5. Reception** | R3–R11: schedule board, search-first registration, walk-in booking, check-in, ID recovery — see §12 (RC-0 to RC-7) | ✅ Done |
| **6. Messaging** | Support requests, all chat screens, notifications for every role | |
| **7. Clinic Admin** | C3–C16: management, schedules, settings, charts, reports — see §11 (CA-0 to CA-10) | ✅ Done |
| **8. Super Admin** | S2–S9: clinics, users & roles, audit logs, settings, security — built first, see §10 | ✅ Done |
| **9. Integrations** | PayHere, exports, live updates, full device QA | |

---

## 8. Auth & security

### Built in Phase 0

| Piece | Where | Notes |
| --- | --- | --- |
| Access token (JWT HS256, 15 min) | `ml_at` httpOnly cookie, path `/` | Claims: `sub`, `role`, `clinicId`, `sid`, `mcp` |
| Refresh token (JWT, separate key, 7 days) | `ml_rt` httpOnly cookie, path `/api/auth` | Rotated on every use; replaying an old one revokes the session |
| Code challenge (JWT, 5 min) | `ml_mfa` httpOnly cookie | 6-digit code, max 5 attempts, single use |
| IP rate limiting | `lib/auth/rate-limit.ts` | Login 10/15 min (+5 per IP + email), code 10/15 min, refresh 60/15 min, API 120/min; 429 + `Retry-After` |
| Route guard | `proxy.ts` | Checks token + role; expired → `/api/auth/refresh?next=` → back |
| Server check | `requireRole()` / `getSession()` in `lib/auth/session.ts` | Also checks revocation + account status |
| Client fetch | `lib/api/client.ts` | 401 → one shared refresh → retry |
| CSRF | SameSite=Lax cookies + Origin check on auth POSTs | |

### Changes required by the screen spec (Phase 1–2)

- Code step only for **Super Admin**; Doctor, Reception and Clinic Admin sign in with email + password.
- **Patients:** Patient ID + one-time code (SMS or email); no password.
- **Remember me:** longer refresh-token lifetime (proposed 30 days vs 7).
- **Lockout** after repeated failures (staff password, Patient ID, codes), on top of IP rate limiting.
- **Forced password change:** `proxy.ts` redirects every route to `/change-password` while `mcp` is set.
- **Move to Express:** sessions, codes, lockouts and rate-limit counters move from memory to the backend
  (MongoDB / Redis); Next.js forwards the client IP, and Express sets `trust proxy`.
- Codes are delivered through SMSlenz / email instead of being shown on screen (mock mode only).

---

## 9. Open decisions

1. **Booking steps:** allow the optional 4th Payment step? (`ui-ux-rules.md` §4.4 currently says exactly 3.)
2. **Doctor search:** public browsing with sign-in to book, or patients only after sign-in?
3. **Libraries:** approve react-hook-form, TanStack Table and Recharts?
4. **Backend:** root ESLint still lints `backend/` (CommonJS) — add `backend/**` to the root ignores.

### Decided (sign-in, 2026-11)

- Patients choose SMS or email for each sign-in code (P2b).
- Remember me: 30-day refresh token (7 days without it).
- Date of birth is required at registration (Patient ID recovery uses NIC + date of birth).
- Recovery shows the Patient ID on screen after the code is verified, and also sends it.
- Password policy: 8+ characters with upper and lower case, a number and a symbol (frontend and backend).
- Mobile numbers are stored as `+94XXXXXXXXX`; NIC accepts the old (9 digits + V/X) and new (12 digits) formats.
- Backend review items (CORS allow-list, error handler, env checks, `trust proxy`, bcryptjs only) are done.

---

## 10. Super Admin section (S1–S9)

Built before the other roles. S1 (sign-in with authenticator code, first-time setup, backup codes) is
done. Each phase below ships backend changes, screens and tests together.

| Phase | Screens | Backend ready | Backend to add | Status |
| --- | --- | --- | --- | --- |
| **SA-0 Admin foundations** | Top bar (bell with unread count, user menu), data table (sort, filter, paginate, row actions, cards on phones, filters in the URL), side panel, type-to-confirm dialog, CSV export button, server-side data access with the user's token | — | — | ✅ Done (charts move to SA-6) |
| **SA-1 Profile & security (S9)** | Personal details, change password, two-step sign-in status, regenerate backup codes, active sessions, sign out one device / all devices | Change password, backup codes, session list, log out all | Update own name and phone; sign out a single session; last sign-in and MFA status in `/auth/me` | ✅ Done |
| **SA-2 Clinics (S3)** | List (name, code, city, admin, doctors, status), add/edit form with opening hours, deactivate with impact summary + type the name, reactivate | Create, update, deactivate (resolves future appointments), reactivate | `city`, map location; admin + doctor count in the list (`GET /clinics/summary`); impact preview (`GET /clinics/:id/impact`); clear duplicate-code error. Logo deferred until storage is chosen. Deactivation cancels future appointments (moving them to another clinic is backend-only for now) | ✅ Done |
| **SA-3 Clinic admins (S4)** | List with clinic and last sign-in, create (temporary password emailed), reset password, deactivate, reassign clinic | Create, reset password, deactivate | `GET /clinic-admins` (clinic, last sign-in, clinic filter, active-clinic list); `PATCH /clinic-admins/:id/clinic` (reassign, ends sessions); NIC + initial status on create; clear duplicate email / phone / NIC errors; temporary password returned outside production only | ✅ Done |
| **SA-4 Users & roles (S5)** | All users with role / clinic / status filters and search; detail panel: change role, activate / deactivate, reset password, force sign-out; permissions grid | List, detail, change role, reset password, force sign-out, activate / deactivate | `GET /users` with clinic / status filters, clinic and last sign-in per row, search by Patient ID or NIC; `GET /users/:id` with clinics, open sessions and a doctor's upcoming bookings; clear role-change errors (`SAME_ROLE`, `DOCTOR_PROFILE_REQUIRED`, `ACCOUNT_INACTIVE`) and the dev temporary password; "this account has been deactivated" sign-in message (only after a correct password). Permissions grid is editable (see decision 2). Doctors are deactivated through the doctor endpoint (future appointments cancelled) | ✅ Done |
| **SA-5 Audit logs (S7)** | Read-only table, filters, before / after panel, suspicious events highlighted, CSV export | List with most filters, CSV export | `GET /audit-logs` rebuilt (`auditController`): actor and "about" account names, success / failure result, role / area / result / clinic / flagged / out-of-hours / date filters and search (name, email, action, IP) in clinic time (`APP_TIMEZONE`, default Asia/Colombo); export uses the same filters with readable columns and formula-safe cells; "flagged" now means suspicious only (out-of-hours is computed); refused permissions are logged | ✅ Done |
| **SA-6 Dashboard (S2)** | Summary numbers (clinics, active users by role, appointments this month, cancellation rate, new patients, security alerts); charts by clinic, trend, user growth, service demand; clinic performance; recent audit events | Basic counts (`/reports/system`) | `GET /reports/overview`: headline numbers, 12-month appointment and account trends, clinic performance (30 days), service demand (90 days), recent audit events; months in clinic time; rescheduled bookings not double-counted. Charts are built in-house (no chart library) | ✅ Done |
| **SA-7 Cross-clinic reports (S6)** | Filters (several clinics, dates, report type, group by clinic / service / month), comparison charts, table, export | Single-clinic report, system summary | Cross-clinic report with grouping | ✅ Done: `GET /reports/cross-clinic` (several clinics, local dates up to 366 days, group by clinic / service / doctor / month; appointments, completion, cancellation and no-show rates, unique patients, paid revenue, ratings; CSV) |
| **SA-8 System settings (S8)** | Tabs: General, Security, Notifications, Payments, Appointments, Integrations, Maintenance; secrets masked; Save / Reset per tab | Store one setting at a time | Defined settings with validation, save a whole tab, backend actually reads them (today many come from `.env`), maintenance mode that blocks access | ✅ Done: catalog in `backend/config/systemSettings.js`; value = saved → `.env` → default; `GET /settings/system`, `PUT /settings/system/:tab` (all or nothing), `POST /settings/system/:tab/reset`, public `GET /settings/public`; sign-in limits, OTP, email/SMS switches and providers (SMS through SMSlenz by default, or a custom web address; "Send a test SMS" on the Integrations tab), PayHere and booking defaults read from it; maintenance mode blocks everyone but super admins (sign-in pages show a notice) |

**Decisions still needed for the Super Admin section**

1. Libraries: react-hook-form, TanStack Table, Recharts. (SA-6 charts were built without a library: `components/charts/*`.)
2. ~~Permissions grid (S5)~~: editable. Catalog in `backend/config/permissions.js` (each permission lists the roles the code can serve); super admins switch permissions on or off per role (`GET/PATCH /roles/permissions`, saved in `RolePermission`, audited); every route checks `permit(key)` after its role guard. The super admin column is locked and a permission can never go to a role outside its list.
3. Logo uploads (S3, S8): local disk, Cloudinary or S3 — or leave out for now. (Left out of SA-8.)
4. Report exports (S6): CSV first and PDF / Excel later, or all three at once. (SA-7 ships CSV.)
5. Clinics are deactivated, never permanently deleted (as the spec recommends) — confirm.

---

## 11. Clinic Admin section (C3–C16)

Next after the Super Admin section. A clinic admin runs **one** clinic: every screen and endpoint is
scoped to their clinic (`clinicScope`), and every change is audited. Phases follow the order a new
clinic is set up in: clinic details → services → doctors and staff → schedules → appointments.
Each phase ships backend changes, screens and tests together, and reuses the SA building blocks
(DataTable, side panel, ConfirmDialog, charts, ExportButton, settings editor, loading states).

| Phase | Screens | Backend ready | Backend to add | Status |
| --- | --- | --- | --- | --- |
| **CA-0 Foundations & profile (C15, C16)** | Real data on every clinic admin screen (drop the mock services), clinic name + status in the top bar, profile (details, password, sessions), notifications page | Own profile, change password, sessions, notifications | Clinic summary for the signed-in admin (`GET /clinic`: name, code, active) | ✅ Done: `GET /clinic`, `GET /clinic/today` (clinic time), clinic in `/auth/me`; dashboard on real data; shared profile and notifications pages (also used by super admins) |
| **CA-1 Clinic details & hours (C8)** | Clinic info (address, phone, email, map pin), opening hours per weekday, holidays / closures with a calendar list | Clinic model has hours and holidays | `PATCH /clinic` for the admin's own clinic (today only super admins can edit clinics); validation that hours don't overlap; warn when a closure hits booked appointments | ✅ Done: `PATCH /clinic` (contact + map pin; name, code and time zone stay with the super admin), `PUT /clinic/hours`, `POST/DELETE /clinic/closures` (with optional reason); booked appointments outside new hours or on a closure are listed (409) until the admin keeps or cancels them; open slots outside are removed and slots regenerated; permission `clinic.profile` |
| **CA-2 Services (C7)** | List with price, duration, consultation types, doctors assigned; form; deactivate / reactivate | Create, update, deactivate | List including inactive with doctor counts; assign doctors from the service form; stop deactivation silently breaking future bookings | ✅ Done: `GET/POST /clinic/services`, `PATCH /clinic/services/:id` (+ `/active`); names unique per clinic; visit types per service (enforced at booking); doctor assignment keeps the "empty list = every service" rule and never leaves a doctor with none; deactivation reports upcoming bookings and doctors left without a service, then frees open slots |
| **CA-3 Doctors (C4)** | List with search and status, add doctor (temporary password), detail tabs (profile, services, schedule, appointments), edit, deactivate with future-appointment handling (cancel or reschedule), reactivate, reset password | Create, update, deactivate with strategy, reactivate | Clinic-scoped list with filters and paging; clinic-scoped password reset and sign-out | ✅ Done: `GET/POST /clinic/doctors`, `GET/PATCH /clinic/doctors/:id`; doctor profile adds qualifications, SLMC number, experience, languages; deactivate / reactivate reuse `DELETE /doctors/:id` (cancels upcoming bookings) and `PATCH /doctors/:id/active`; list + detail page (schedule, time off, next appointments, account actions) |
| **CA-4 Reception staff & clinic users (C5, C14 users)** | Reception list, add (temporary password), edit, reset password, deactivate / reactivate; read-only list of everyone at the clinic | Create receptionist, update staff, staff list | Clinic-scoped reset password, deactivate / reactivate and sign-out for reception | ✅ Done: `GET /clinic/staff` (everyone at the clinic, role / status / search; people moved to another clinic hidden), `POST/PATCH /clinic/reception`, `PATCH /clinic/reception/:userId/active`, `POST /clinic/staff/:userId/reset-password` and `/sign-out` (doctors and reception only); permission `staff.manage` |
| **CA-5 Schedules (C9)** | Weekly grid per doctor, shifts, leave and blocks, conflict highlights, copy week, generate slots; agenda view on phones | Availability save, block, conflicts, copy week, generate slots | Week view endpoint (all doctors, one week); conflicts against booked appointments shown before saving | ✅ Done: `GET /clinic/schedules?week=` (every doctor, clinic time, conflicts: booked outside hours / during time off / clinic closed, sessions outside clinic hours), `PUT /clinic/schedules/:doctorId/weekly` (replaces the repeating pattern; inside clinic hours; 409 keep / cancel), `POST/DELETE /clinic/schedules/time-off` (clinic time; notify or cancel clashing bookings). Copy week left out (weekly hours already repeat); rooms not built |
| **CA-6 Appointments (C10)** | Monitoring table (date, doctor, status, source filters), Cancellations tab, detail drawer (history, payment, check-in), reschedule / cancel / status, CSV export | Clinic schedule, reschedule, cancel, status, print slip | Paged list with filters and search, cancellation reasons, CSV export | ✅ Done: `GET /clinic/appointments` (clinic-local dates, doctor / status / source / cancelled-by / search, Cancellations view, phones masked), `GET /clinic/appointments/:id` (history, payments, full contact), `/export` (CSV), `GET /clinic/slots` (reschedule picker); actions reuse `/appointments/:id/status`, `/cancel`, `/reschedule` |
| **CA-7 Patients (C6)** | List and search, detail (visits, requests, payments), edit contact, deactivate / reactivate | List, search, detail, update, deactivate | Visit history and payments on the detail; masked phone numbers in lists | ✅ Done: `GET /clinic/patients` (booked or registered here; masked phone and email; visits, missed, last / next visit), `GET /clinic/patients/:id` (full contact, appointments, requests, payments; viewing is audited), `PATCH /clinic/patients/:id` (name, date of birth, message choices; contact details stay with reception verification); deactivate / reactivate reuse `PATCH /patients/:id/active` |
| **CA-8 Clinic settings (C14)** | Slot length, booking window, cancellation cut-off, reminder timing, auto-confirm, message templates; Save / Reset per section | One setting at a time; booking window and cut-off already read per clinic | Clinic-level catalog on top of the SA-8 system settings (clinic value → system value → default), saved a section at a time; backend reads slot length, reminders and auto-confirm from it | ✅ Done: catalog `backend/config/clinicSettings.js` (booking window, cancellation cut-off, auto-confirm, 24h / 2h reminders, 4 message templates with placeholders); value = clinic → system → default; `GET /clinic/settings`, `PUT /clinic/settings/:section`, `POST …/reset`; booking honours auto-confirm; booking / cancel / reschedule / reminder messages use the templates in clinic time. Slot length stays per doctor |
| **CA-9 Dashboard & reports (C3, C13)** | Dashboard: KPIs, appointments over time, by status, service demand, doctor workload, busiest hours, today's list; Reports: report types, filters, charts, table, CSV export | Single-clinic report | Clinic dashboard endpoint (clinic time, rescheduled counted once, like SA-6); report grouped by doctor / service / day / hour with CSV | ✅ Done: `GET /clinic/overview` (this month vs last, 12 months, busiest hours and weekdays, doctor workload, service demand), `GET /clinic/reports` (report engine limited to the clinic; group by service, doctor, month, day, weekday or hour; CSV). Day / weekday / hour groupings also available to super admins |
| **CA-10 Complaints, chat & announcements (C11, C12)** | Complaints & inquiries (thread, internal notes, assign, priority, status, feedback summary); admin ↔ staff chat; announcements | Tickets, replies, feedback summary, conversations, announcements | Ticket list filters and paging; unread counts per thread. Shared with build phase 6 (Messaging) | ✅ Done: tickets gain type, priority, reference (`T-XXXXXX`) and resolved time; `GET /clinic/tickets` (open first by priority, filters, counts, rating summary, assignees), `GET/PATCH /clinic/tickets/:id`, `POST /clinic/tickets/:id/messages` (reply notifies, internal notes never shown to patients); `GET /clinic/conversations` (names, last message, unread); chat, close and announcements reuse `/conversations/*`; messages refresh every 10 s |

**Decisions needed for the Clinic Admin section**

1. Reschedule on doctor deactivation (CA-3): offer "cancel all" only (as SA does today) or also pick new slots per appointment?
2. Schedules (CA-5): rooms are in the spec. Add rooms now, or leave them out like logo uploads?
3. Message templates (CA-8): plain text with placeholders (`{patient}`, `{time}`), English only for now?
4. Reports (CA-9): CSV only, like SA-7?

---

## 12. Reception section (R3–R11)

Built after the Clinic Admin section. Reception works at **one** clinic (clinic name in the top bar, no
switcher) and is the clinic's front desk: today's board, finding or registering patients, booking for
them, checking them in, answering their messages. Speed matters more than anywhere else: search-first,
keyboard friendly, few clicks per patient. Phases follow a receptionist's day and reuse the CA building
blocks (clinic-time helpers, DataTable, side panels, slot picker, appointment actions, chat).

| Phase | Screens | Backend ready | Backend to add | Status |
| --- | --- | --- | --- | --- |
| **RC-0 Foundations & profile (R11)** | Real data instead of mock on the reception home, profile (details, password, devices), notifications page, phase labels on "Coming soon" screens | Own profile, sessions, notifications, clinic in `/auth/me`, `/clinic/today` | None | ✅ Done: `/reception/profile`, `/reception/notifications`, bell links to requests, chat and appointments, new reception menu |
| **RC-1 Day board (R3)** | Date picker (today by default), stat cards (booked, waiting, arrived, with doctor, done, no-shows), schedule board with a column per doctor on wide screens and a grouped list on phones, one-tap check-in from the board | Clinic schedule list, status changes | Day board in clinic time (`GET /clinic/board?date=`: doctors, their sessions, every appointment that day); today's `/appointments/schedule` uses UTC days | ✅ Done: `/reception` day board (`GET /clinic/board`), day switcher, one-tap check-in, detail panel, refreshes every minute |
| **RC-2 Find & register patients (R4, R5)** | Search first by Patient ID, name, NIC, phone or email; "No patient found" leads to Register; registration form for walk-in / phone patients with a duplicate warning (same NIC or phone); Patient ID shown and sent by SMS / email; patient card with recent visits | Patient search (exact matches across clinics, masked), patient registration | Duplicate check before saving (NIC / phone / email, with the matching patient masked); link a found patient to this clinic | ✅ Done: `/reception/patients` (search first; exact matches at other clinics, masked), `/reception/patients/new` (a duplicate shows the existing patient), patient page with Book |
| **RC-3 Patient ID recovery at the desk (R4a)** | Identity check (NIC + date of birth, ID shown in person), update mobile or email with a code sent to the new contact, resend the Patient ID | Patient self-service recovery | Staff-assisted recovery: verify identity, contact-change code to the new number / email, resend ID; every step audited | ✅ Done: `/reception/patients/:id/recovery` (NIC + date of birth, resend ID by SMS / email, contact change with a code to the new contact) |
| **RC-4 Book for a patient (R6)** | From a patient (or `?patient=`): service, doctor, day and time (same slot picker as reschedule), visit type, source (walk-in / phone), payment status (paid at desk / pay later); "slot taken" handling keeps the other inputs; confirmation with print slip | Hold slot, book, payments, print slip | Open the clinic slot / doctor / service lists to reception (today admin-only); walk-in "next free slot today" shortcut | ✅ Done: `/reception/book` (walk-in / phone / desk, service, visit type, any doctor or one doctor, next free times or a day, slot-taken reload, from a chat via convert), `/reception/slip/:id` |
| **RC-5 Appointment desk (R7, R8)** | Appointment page: arrive (check-in time), start / complete, no-show, reschedule popup, cancel with reason and **who asked** (patient / clinic), take payment (cash / card), print slip | Status changes, reschedule, cancel, payments, print slip; `/clinic/appointments/:id` | Let reception use the appointment detail; record "requested by" on cancel (today it is inferred from the role) | ✅ Done: `/reception/appointments` (shared view); the panel adds take payment (cash / card), print slip, and who asked to cancel (patient / clinic) |
| **RC-6 Requests & chat inbox (R9)** | One inbox for patient chats and support requests, thread view, quick-reply templates, Convert to booking, Close; unread counts | Conversations, messages, convert to booking, tickets, `/clinic/conversations` and `/clinic/tickets` (admin-only) | Open the inbox lists to reception; quick-reply templates (clinic setting) | ✅ Done: `/reception/chat` (every patient chat at the clinic, staff chats via `GET /clinic/colleagues`, quick replies, Book appointment from a patient chat), `/reception/requests` |
| **RC-7 Daily reports (R10)** | One day (or a short range): appointments, arrivals, no-shows, cancellations; by doctor and by hour; chart + table; CSV export and print | Reception daily stats and CSV | Use clinic time (today UTC); add breakdown by doctor and hour (reuse the report engine) | ✅ Done: `/reception/reports` (one day: totals, by hour, by doctor, CSV, print) |

**Decisions for the Reception section (defaults taken; any can change on request)**

1. Walk-ins never overbook: the desk offers the next free time (RC-4).
2. Payment at the desk is cash or card (optional card receipt number); online payments stay with the patient (RC-4, RC-5).
3. The slip is a browser-printed page (RC-4, RC-5).
4. Quick replies are one fixed set for every clinic (RC-6).
5. Reception can't deactivate patients; only clinic admins and super admins can.

## 13. Patient section (P3–P16)

Built after the Reception section (PT-0 to PT-8 done). Patients sign in with their Patient ID and a one-time code (no
password) and use MediLink mostly on phones, so every screen is designed for one hand first: bottom
tabs, the main action in the thumb zone, few fields, calm wording. Today `/patient` and `/book` still
read the **mock** data (`lib/mock`, `lib/clinic-data`); these phases move them to the real API.
Patients can book at **any** active clinic, so screens show the clinic on every doctor and
appointment, and times are always shown in that clinic's time zone.

| Phase | Screens | Backend ready | Backend to add | Status |
| --- | --- | --- | --- | --- |
| **PT-0 Foundations & profile (P3, P15, P16)** | Bottom tabs (Home · Doctors · Appointments · Messages · Profile) on phones, sidebar on desktop; complete-profile step after first sign-in (skippable); profile with Patient ID (copy), personal details, change mobile or email with a code to the new contact, message preferences (in app / email / SMS), signed-in devices; notifications page and bell | Patient sign-in, `/patients/profile` (get, update), contact code + verify, sessions, notifications | Notification preferences in the profile response and update; patient sessions list and sign-out if not already patient-scoped | ✅ Done: bottom tabs on phones, `/patient/profile` (Patient ID copy, mobile / email change with a code, the P3 form, devices), `/patient/notifications`, bell links |
| **PT-1 Home (P4)** | Profile completion bar, next appointment card (time in clinic time, doctor, clinic, Get directions, Add to calendar), quick actions (Book, Messages, Support), upcoming and recent visits, latest notifications | `/appointments/mine`, notifications | One "home" call (next appointment, counts, completion) to avoid several round trips | ✅ Done: `/patient` (`GET /patient/home`: completion, next appointment with directions and calendar, quick actions with counts, recent visits, notifications) |
| **PT-2 Find a doctor (P5)** | Search by doctor name, specialty, service or clinic; filters (clinic, specialty, visit type, available today / this week, language); sort (soonest available, rating, fee); doctor cards with next 3 free times; Services tab; empty state with "Clear filters" | `GET /doctors`, `/specializations`, `/services`, `/clinics` (lists only) | Public doctor search: name / specialty / service / clinic search, filters, next free times and rating per doctor, paging; only active doctors at active clinics | ✅ Done: `/patient/doctors` (`GET /patient/doctors`: search by doctor, specialty, service, clinic or city; clinic, specialty, language, visit type, today / this week; sort by soonest, rating, fee; next 3 times) |
| **PT-3 Doctor profile & booking (P6, P7, P8)** | Doctor profile (photo, qualifications, languages, experience, rating and reviews, clinic with map link and hours, services and fees); date strip + slot grid; the existing 3-step booking (Time, Details, Review & confirm) on real data, with slot hold, "slot taken" handling that keeps the inputs, visit type, reason; success screen with reference, Add to calendar, reminders | `/doctors/:id/profile` (with slots), `/slots/hold`, `POST /appointments`, booking notifications | Reviews list on the profile; hold expiry shown to the patient; booking rules from clinic settings (how far ahead, same-day cut-off) | ✅ Done: `/patient/doctors/:id`, `/patient/book?doctor=` (3 steps, 5-minute hold, slot-taken keeps inputs, success with calendar and directions); `/book` now leads here |
| **PT-4 Online payment (P8)** | Optional pay-now step for priced services (PayHere), pay-later at the clinic, receipt on the appointment, failed or cancelled payment message with retry | `POST /payments/payhere/checkout`, PayHere notify, payment records | Payment status on the patient's appointment list and detail; return URL screens (success, cancelled) | ✅ Done: Pay online (PayHere) on the success screen and appointment, only when PayHere is fully set up; `/patient/payments/return` and `/cancelled` (set these as the PayHere return / cancel URLs) |
| **PT-5 My appointments (P9, P10, P11, P12)** | Upcoming / Past / Cancelled tabs; appointment page with status timeline, doctor, clinic, directions, video link for online visits, payment, booking reference; reschedule (same doctor, new day and time, policy note); cancel with reason (confirmation, policy note); leave a review after a completed visit | `/appointments/mine`, reschedule, cancel, `POST /reviews`, `/consultations/mine` | Patient-scoped appointment detail (`GET /appointments/:id/mine` or similar); cancel / reschedule rules from clinic settings shown before the patient confirms (cut-off hours, fee) | ✅ Done: `/patient/appointments` (Upcoming / Past / Cancelled), `/patient/appointments/:id` (timeline, move, cancel, cut-off rules, review); patients can't move a booking inside the cut-off either |
| **PT-6 Visit records (P10)** | Past visit details the doctor chose to share: diagnosis summary, advice, prescriptions, follow-up date; print / download | `/consultations/mine`, permission `records.read` | Mark which consultation fields are visible to the patient; follow-up date suggests a booking | ✅ Done: `/patient/records` and on the appointment: only notes the doctor marked shared |
| **PT-7 Messages (P13)** | Conversation list and thread with a clinic (optionally linked to an appointment), start a new message to a clinic where the patient has an appointment, unread counts, closed chats read-only | Conversations, messages, unread counts (patient can only start chats with clinics they've booked at) | Clinic picker for a new chat (clinics with the patient's appointments); link a chat to an appointment | ✅ Done: `/patient/messages` (`POST /patient/conversations` with a clinic where you've booked; reception is told in the app) |
| **PT-8 Support requests (P14)** | New request (Inquiry / Complaint / Feedback with star rating / Appointment request) to a clinic; My requests list with status; reply thread (read-only once closed); rate the answer | `POST/GET /support/tickets`, reply, feedback | Patient-scoped ticket detail with the public replies only (internal notes hidden); the reference number (T-XXXXXX) on screen | ✅ Done: `/patient/support` (question / complaint / feedback to a clinic or MediLink), `/patient/support/:id` (replies without internal notes, rate the answer) |

**Decisions for the Patient section (defaults taken; any can change on request)**

1. A patient can book any active clinic straight away.
2. Online payment is optional for every priced service (pay at the clinic otherwise), and shown only when PayHere is set up.
3. Visit records show only what the doctor marks "share with patient".
4. Reviews of completed visits show on the doctor's profile right away (first name only).
5. Booking for family members is left for later.

### Appointment QR code (done)

Every appointment has an unguessable scan code (created on first use, not the appointment id). Its QR holds `<site>/scan/<code>`: a phone camera opens it, a USB desk scanner types it into **Scan a booking**. The 8-character booking reference works as a typed fallback.

| Who opens it | What they see |
| --- | --- |
| Reception / clinic admin at that clinic | `/reception/scan/:code`, `/admin/scan/:code`: booking, full patient details, allergies, payment due, check-in, manage booking, print slip |
| Doctor at that clinic | `/doctor/scan/:code`: patient summary, allergies, past medical history (submitted consultation notes from every MediLink clinic, newest first) and past visits here |
| The patient | Their own appointment |
| Anyone else / another clinic | Not found |

Shown to patients on the booking success screen, the appointment page and a printable invoice (`/patient/appointments/:id/invoice`); also on the reception print slip. Every staff scan is audited. API: `GET /scan/:code`, `GET /patient/appointments/:id/qr`, `GET /patient/appointments/:id/invoice`.
