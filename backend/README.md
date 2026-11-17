# MediLink API

CommonJS REST API for MediLink, built with Express 5, MongoDB, and Mongoose.

## Setup

Requirements: Node.js 20+, npm, and MongoDB running as a **replica set**. Transactions are required for booking, rescheduling, and cancellation; standalone MongoDB instances do not support them.

```powershell
cd backend
Copy-Item .env.example .env
# Set unique secrets, MongoDB URI, and mail/SMS provider settings in .env.
npm install
npm run seed
npm run dev
```

Equivalent dependency install command:

```text
npm install express mongoose bcryptjs jsonwebtoken dotenv cors helmet express-rate-limit express-validator morgan speakeasy qrcode node-cron nodemailer
```

The API listens on `http://localhost:5000` by default. Health check: `GET /api/health`. API prefix: `/api/v1`. Run `npm test` for HTTP-envelope, model-schema, regression, and Postman artifact/route checks.

Seed data is idempotent. Configure `SUPER_ADMIN_PASSWORD` (at least 14 characters) before seeding. Super-admin MFA is mandatory: sign in, use the returned `setupToken` to request the QR code, then verify the code and store the one-time backup codes. Staff temporary passwords are auto-generated and emailed; with no SMTP configured, development email/SMS stubs write simulated messages to the backend console.

For local replica-set development, configure MongoDB with a single-node replica set and use a URI such as `mongodb://127.0.0.1:27017/medilink_dev?replicaSet=rs0`.

## Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default `5000`) |
| `NODE_ENV` | `development` or `production` |
| `DB_MODE` | Select `local` or `atlas` |
| `MONGO_LOCAL_URI` | Local MongoDB replica-set URI |
| `MONGO_ATLAS_URI` | Atlas replica-set URI |
| `JWT_ACCESS_SECRET` | Random secret, at least 32 characters |
| `JWT_ACCESS_EXPIRES_IN` | JWT lifetime (default `15m`) |
| `JWT_REFRESH_SECRET` | Refresh-token signing secret, at least 32 characters and different from `JWT_ACCESS_SECRET` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh-token lifetime without Remember me (default `7d`) |
| `JWT_REFRESH_REMEMBER_EXPIRES_IN` | Refresh-token lifetime with Remember me (default `30d`) |
| `TRUST_PROXY` | Express `trust proxy` setting (default `loopback`). Use a hop count (e.g. `1`) or subnet list behind a load balancer so rate limits and audit logs see real client IPs |
| `AUTH_RATE_LIMIT_PER_IP` | Auth requests per client IP per 15 minutes (default `60`) |
| `OTP_SENDS_PER_ACCOUNT` | Login codes sent to one Patient ID per hour (default `6`) |
| `SLOT_JOB_CRON` | Schedule for rolling slot generation (default `15 0 * * *`, daily 00:15) |
| `OTP_EXPIRES_MINUTES` | OTP expiry (default `5`) |
| `OTP_MAX_ATTEMPTS` | Wrong codes allowed before the code is invalidated (default `5`; the account is not locked) |
| `OTP_RESEND_COOLDOWN_SECONDS` | OTP cooldown (default `60`) |
| `PATIENT_ID_RESEND_COOLDOWN_SECONDS` | Patient ID recovery cooldown (default `300`) |
| `FRONTEND_URL` | Comma-separated allowed browser origins; required in production |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Nodemailer SMTP connection |
| `EMAIL_FROM` | Sender address |
| `SMS_PROVIDER_URL`, `SMS_PROVIDER_TOKEN`, `SMS_FROM` | Optional JSON SMS-provider adapter settings |
| `PAYMENT_GATEWAY_WEBHOOK_SECRET` | HMAC-SHA256 secret for the generic `/payments/gateway/callback` |
| `PAYHERE_MERCHANT_ID`, `PAYHERE_MERCHANT_SECRET` | PayHere merchant credentials |
| `PAYHERE_MODE` | `sandbox` (default) or `live` |
| `PAYHERE_RETURN_URL`, `PAYHERE_CANCEL_URL` | Frontend pages PayHere sends the browser back to |
| `PAYHERE_NOTIFY_URL` | Public URL of `/api/v1/payments/payhere/notify` (PayHere calls it server-to-server) |
| `PAYHERE_DEFAULT_CITY` | City sent to PayHere when the patient has none (default `Colombo`) |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | Seeded super-admin credentials |
| `SEED_CLINIC_NAME` | Seed clinic display name |
| `SEED_CLINIC_ADMIN_EMAIL`, `SEED_DOCTOR_EMAIL`, `SEED_RECEPTION_EMAIL` | Seed account email overrides |

`services/smsService.js` exports `configureSmsProvider(fn)` for plugging in a provider. The default email/SMS behavior is development-only; production requires SMTP and an SMS provider URL/function.

## Conventions and assumptions

- All JSON endpoints use `{ "success": boolean, "message": string, "data": any }`. CSV export endpoints return `text/csv`.
- List endpoints accept `page`, `limit` (maximum 100), `sortBy`, `sortOrder`, and supported resource filters.
- Authenticated requests use `Authorization: Bearer <accessToken>`. Error responses may also carry a stable `code` (e.g. `SLOT_TAKEN`, `SCHEDULE_CONFLICT`, `ACCESS_TOKEN_EXPIRED`, `RATE_LIMITED`).
- **Sessions:** every login returns `accessToken` (15 min) and `refreshToken` (7 days, or 30 days with `rememberMe: true`). When the access token expires, `POST /api/v1/auth/refresh` with the refresh token returns a new pair. Refresh tokens are single-use: reusing an old one revokes the whole session. The browser should never hold these tokens directly; the Next.js frontend keeps them in httpOnly cookies and calls this API server-side.
- **Client IP:** the API trusts `X-Forwarded-For` from the configured proxy (`TRUST_PROXY`). The Next.js server must forward the browser IP in `X-Forwarded-For` so per-IP rate limits apply per user, not to the whole frontend.
- **Rate limits:** auth routes are limited per IP and per account (Patient ID, email or NIC). Too many wrong codes invalidates the code instead of locking the account, so nobody can lock a patient out by guessing. Staff passwords still lock the account for 15 minutes after 5 failures.
- **Notifications** never fail a request: the in-app notification is stored immediately and email/SMS are sent in the background (failures are logged). Chat messages notify in-app only.
- **Slots** are generated automatically for every active doctor up to the clinic's `bookingWindowDays` setting (default 30): on start-up, daily, and right after weekly availability changes. `POST /availability/generate-slots` remains for manual top-ups.
- **Leave and blocked time** (doctor or clinic admin) close all free slots in the period. If the period has bookings, the API returns `409 SCHEDULE_CONFLICT` with the affected appointments until the caller sends `action: "block_notify"` (save and notify patients), `"reschedule_first"` or `"cancel_block"`.
- Clinic staff clinic IDs are loaded from active `ClinicStaff` records; clinic routes scope database filters to that clinic.
- Appointment and schedule dates are ISO-8601. Weekly schedule clock times are `HH:mm` in the clinic timezone. Clinics with no opening-hours configuration are treated as open every day.
- Slot holds last five minutes. Booking operations require MongoDB transactions.
- Appointments receive a unique `bookingReference` and store a reason, booking source, cancellation requester, and reschedule reason when provided. Doctors can list their own appointments and manage their own availability; their clinic scope is resolved from the active clinic membership.
- `backend/models` was empty at implementation time (only `.gitkeep` existed), despite the prompt describing pre-existing model files. `models/index.js` therefore defines the requested model set and adds `LoginSession`; review/merge these schemas if authoritative schemas are supplied later.
- Patient clinic membership is recorded in `User.clinicIds` when reception registers a patient or an appointment is booked. Patient records are scoped to clinics where the patient is registered or has an appointment.
- Reception search (`GET /patients/search`) matches partial text within the clinic, and an **exact** Patient ID, NIC, mobile or email across all clinics, so online-registered patients are found instead of re-registered. Cross-clinic matches return masked contacts and `linkedToClinic: false`; booking them links the patient to the clinic. Reception registration that hits a duplicate returns the matching patient in `existingPatient`.
- **PayHere:** `POST /payments/payhere/checkout` returns `checkoutUrl` and signed form `fields` for the patient's appointment (amount = the service price). The frontend posts a form with those fields to PayHere. PayHere then calls `POST /payments/payhere/notify` (form-encoded, verified with `md5sig`); only that call marks the payment paid. The browser `return_url` is never trusted.
- The generic `/payments/gateway/callback` expects an `x-gateway-signature` HMAC-SHA256 hex digest of the JSON body, signed with `PAYMENT_GATEWAY_WEBHOOK_SECRET`.

## Routes

Role labels: **Public** means no token; **Patient**, **Doctor**, **Receptionist**, **Clinic admin**, and **Super admin** require those roles. All authenticated staff routes enforce the temporary-password gate. Receptionist and clinic-admin endpoints are clinic-scoped unless noted otherwise.

### Authentication

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Health/readiness response |
| POST | `/api/v1/auth/patients/register` | Public | Register patient and deliver Patient ID |
| POST | `/api/v1/auth/patients/login` | Public | Start Patient ID OTP login |
| POST | `/api/v1/auth/patients/verify-otp` | Public | Verify patient login OTP |
| POST | `/api/v1/auth/patients/recover-id` | Public | Request Patient ID recovery OTP |
| POST | `/api/v1/auth/patients/recover-id/verify` | Public | Verify recovery OTP and deliver Patient ID |
| POST | `/api/v1/auth/staff/login` | Public | Staff/super-admin email and password login |
| POST | `/api/v1/auth/staff/forgot-password` | Public | Request staff password-reset OTP |
| POST | `/api/v1/auth/staff/reset-password` | Public | Verify OTP and reset staff password |
| POST | `/api/v1/auth/staff/change-password` | Staff, Super admin | Change temporary/current password |
| POST | `/api/v1/auth/super-admin/mfa/login` | Public | Complete TOTP/backup-code login |
| POST | `/api/v1/auth/super-admin/mfa/setup` | Public, setup token | Create MFA secret and QR code |
| POST | `/api/v1/auth/super-admin/mfa/verify-setup` | Public, setup token | Verify and enable MFA; return backup codes once |
| POST | `/api/v1/auth/super-admin/mfa/backup-codes` | Super admin | Regenerate backup codes |
| POST | `/api/v1/auth/refresh` | Public, refresh token | Rotate the refresh token and return a new access/refresh pair |
| POST | `/api/v1/auth/logout` | Authenticated | Revoke current session |
| GET | `/api/v1/auth/sessions` | Authenticated | List current user's active sessions |
| POST | `/api/v1/auth/logout-all` | Authenticated | Revoke every session |
| POST | `/api/v1/auth/patients/contact/otp` | Patient | Send OTP to a proposed new email/mobile |
| POST | `/api/v1/auth/patients/contact/verify` | Patient | Verify new contact and update it |
| PATCH | `/api/v1/auth/patients/profile` | Patient | Complete/update profile (contact changes use OTP routes) |
| GET | `/api/v1/auth/me` | Authenticated | Return safe current-user profile |

### Master data and users

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/api/v1/clinics` | Public | Search/list clinics |
| POST | `/api/v1/clinics` | Super admin | Create clinic |
| PATCH | `/api/v1/clinics/:id` | Super admin | Update clinic settings/hours |
| DELETE | `/api/v1/clinics/:id` | Super admin | Deactivate after resolving future appointments |
| PATCH | `/api/v1/clinics/:id/active` | Super admin | Reactivate a clinic |
| GET | `/api/v1/specializations` | Public | Search/list specializations |
| POST | `/api/v1/specializations` | Super admin | Create specialization |
| PATCH | `/api/v1/specializations/:id` | Super admin | Update specialization |
| PATCH | `/api/v1/specializations/:id/active` | Super admin | Activate/deactivate specialization |
| GET | `/api/v1/services` | Public | Search/list active clinic services |
| POST | `/api/v1/services` | Clinic admin, Super admin | Create service |
| PATCH | `/api/v1/services/:id` | Clinic admin | Update own-clinic service |
| PATCH | `/api/v1/services/:id/active` | Clinic admin | Activate/deactivate own-clinic service |
| GET | `/api/v1/doctors` | Public | Search/list doctors |
| GET | `/api/v1/doctors/:id` | Authenticated | Read doctor profile and free slots |
| POST | `/api/v1/doctors` | Clinic admin | Create doctor, staff login, and email temporary password |
| PATCH | `/api/v1/doctors/:id` | Clinic admin, Super admin | Update doctor profile |
| DELETE | `/api/v1/doctors/:id` | Clinic admin, Super admin | Resolve future appointments and deactivate doctor |
| PATCH | `/api/v1/doctors/:id/active` | Clinic admin, Super admin | Reactivate doctor |
| GET | `/api/v1/staff` | Clinic admin, Receptionist | List own-clinic staff |
| POST | `/api/v1/staff/receptionists` | Clinic admin | Create receptionist and email temporary password |
| POST | `/api/v1/staff/clinic-admins` | Super admin | Create clinic admin and email temporary password |
| PATCH | `/api/v1/staff/:id` | Clinic admin | Update own-clinic staff membership/profile |
| GET | `/api/v1/patients` | Clinic admin, Receptionist | Paginated clinic patient list |
| GET | `/api/v1/patients/search` | Clinic admin, Receptionist | Search before registering: partial text in this clinic, exact ID/NIC/mobile/email across clinics |
| POST | `/api/v1/patients/register` | Clinic admin, Receptionist | Register patient within own clinic; returns duplicate warning |
| GET | `/api/v1/patients/:id` | Clinic admin, Receptionist | Read own-clinic patient |
| PATCH | `/api/v1/patients/:id` | Clinic admin, Receptionist | Update non-contact patient details |
| PATCH | `/api/v1/patients/:id/active` | Clinic admin | Deactivate/reactivate patient |
| GET | `/api/v1/users` | Super admin | Search/filter/paginate users |
| GET | `/api/v1/users/:id` | Super admin | Read safe user details |
| PATCH | `/api/v1/users/:id/role` | Super admin | Change role, issue temp password, revoke sessions |
| POST | `/api/v1/users/:id/reset-password` | Super admin | Issue temporary password and revoke sessions |
| POST | `/api/v1/users/:id/logout-all` | Super admin | Force-revoke user sessions |
| PATCH | `/api/v1/users/:id/active` | Super admin | Deactivate/reactivate non-doctor user |

### Availability and appointments

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/api/v1/search/doctors` | Public | Search by clinic, specialization, service, date, consultation type, availability, sort |
| GET | `/api/v1/search/services` | Public | Search/list services |
| GET | `/api/v1/doctors/:id/profile` | Public | Doctor profile with paginated free slots |
| GET | `/api/v1/availability` | Clinic admin, Receptionist, Doctor | List own-clinic schedules; doctors are restricted to their own schedule |
| POST | `/api/v1/slots/hold` | Patient, Receptionist | Hold an available future slot temporarily |
| POST | `/api/v1/appointments` | Patient, Receptionist | Book online or create counter/phone booking |
| POST | `/api/v1/appointments/:id/reschedule` | Patient, Receptionist, Clinic admin | Reschedule appointment transactionally |
| POST | `/api/v1/appointments/:id/cancel` | Patient, Doctor, Receptionist, Clinic admin | Cancel with reason and configured policy |
| POST | `/api/v1/appointments/:id/status` | Doctor, Receptionist, Clinic admin | Confirm, check in, start, complete, or mark no-show |
| GET | `/api/v1/appointments/mine` | Patient | List upcoming, previous, or cancelled appointments |
| GET | `/api/v1/appointments/doctor/mine` | Doctor | List own appointments with date, status, and patient search filters |
| GET | `/api/v1/appointments/schedule` | Clinic admin, Receptionist | Paginated clinic appointment schedule |
| GET | `/api/v1/appointments/:id/print-slip` | Patient, Doctor, Receptionist, Clinic admin | Return printable appointment slip data |
| POST | `/api/v1/availability` | Clinic admin, Doctor | Add weekly availability, leave, or a block; doctors can only update their own schedule |
| POST | `/api/v1/availability/block` | Clinic admin, Doctor | Block time or leave; 409 with affected bookings unless `action` is chosen. Doctors only their own time |
| POST | `/api/v1/availability/generate-slots` | Clinic admin | Generate slots for a maximum 31-day range |
| GET | `/api/v1/availability/:doctorId/conflicts` | Clinic admin, Doctor | Report appointment, weekly-overlap, leave, and closure conflicts; doctors can only inspect their own |
| POST | `/api/v1/availability/copy-week` | Clinic admin | Copy one week's weekly schedule |

### Clinical records, payments, support, and chat

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | `/api/v1/consultations` | Doctor | Create/update draft or submitted clinical record |
| GET | `/api/v1/consultations/mine` | Patient | List records visible to patient |
| POST | `/api/v1/reviews` | Patient | Review a completed appointment (one per appointment) |
| POST | `/api/v1/payments` | Patient, Receptionist, Clinic admin | Submit online payment or record counter payment |
| POST | `/api/v1/payments/gateway/callback` | Gateway signature | Verify and apply gateway callback |
| POST | `/api/v1/payments/payhere/checkout` | Patient | Create/reuse a PayHere order and return signed checkout fields |
| POST | `/api/v1/payments/payhere/notify` | PayHere md5sig | PayHere server-to-server notification; marks payment paid/failed |
| POST | `/api/v1/support/tickets` | Authenticated | Create support ticket |
| GET | `/api/v1/support/tickets` | Patient, Receptionist, Clinic admin, Super admin | List own tickets or scoped clinic tickets |
| POST | `/api/v1/support/tickets/:id/reply` | Authenticated | Reply, add internal note, assign, or change status |
| POST | `/api/v1/support/tickets/:id/feedback` | Patient | Add support feedback |
| GET | `/api/v1/support/feedback-summary` | Clinic admin | Aggregate clinic ticket feedback |
| POST | `/api/v1/conversations` | Authenticated | Create a clinic conversation |
| GET | `/api/v1/conversations` | Authenticated | List conversations for current user |
| GET | `/api/v1/conversations/unread-counts` | Authenticated | Return unread message/notification counts |
| GET | `/api/v1/conversations/:id/messages` | Conversation participant | List messages and mark them read |
| POST | `/api/v1/conversations/:id/messages` | Conversation participant | Send message and notify participants |
| POST | `/api/v1/conversations/:id/close` | Conversation participant | Close conversation |
| POST | `/api/v1/conversations/:id/convert-to-booking` | Conversation participant | Book an appointment from conversation |
| POST | `/api/v1/conversations/announcements` | Clinic admin, Super admin | Send clinic-wide or system staff announcement |

### Notifications, audit, reports, and settings

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/api/v1/notifications` | Authenticated | Paginated notifications |
| GET | `/api/v1/notifications/unread-count` | Authenticated | Return unread counts |
| PATCH | `/api/v1/notifications/read-all` | Authenticated | Mark all notifications read |
| PATCH | `/api/v1/notifications/:id/read` | Authenticated | Mark one notification read |
| GET | `/api/v1/settings` | Clinic admin, Super admin | Read scoped settings with secrets masked |
| PUT | `/api/v1/settings` | Clinic admin, Super admin | Update scoped setting and audit change |
| GET | `/api/v1/audit-logs` | Super admin | Filter/paginate audit events |
| GET | `/api/v1/audit-logs/export` | Super admin | Export filtered audit events as CSV |
| GET | `/api/v1/reports/doctor-dashboard` | Doctor | Doctor appointment statistics |
| GET | `/api/v1/reports/reception-daily` | Clinic admin, Receptionist | Daily clinic arrivals and appointment status statistics |
| GET | `/api/v1/reports/reception-daily/export` | Clinic admin, Receptionist | Export daily appointment details as CSV |
| GET | `/api/v1/reports/clinic` | Clinic admin, Super admin | Clinic KPIs/charts, service demand, feedback, and activity |
| GET | `/api/v1/reports/system` | Super admin | Cross-clinic system dashboard |
| GET | `/api/v1/reports/system/export` | Super admin | Export system report data as CSV |

## Files

- `models/index.js` - Mongoose schemas and indexes.
- `controllers/` - Request validation consumers and HTTP orchestration.
- `services/` - Booking transactions, audit, notifications, and delivery adapters.
- `middleware/` - JWT auth, role checks, validation, and clinic scope.
- `jobs/reminderJob.js` - Configurable 24-hour/2-hour reminders and expired-hold release.
- `jobs/slotJob.js` - Daily rolling slot generation for every active doctor.
- `services/tokenService.js` - Login sessions, refresh-token rotation and reuse detection.
- `services/scheduleService.js` - Leave/block conflict handling shared by doctors and clinic admins.
- `services/slotService.js` - Slot generation from weekly availability.
- `services/payhereService.js` - PayHere checkout hash and notification verification.
- `middleware/rateLimits.js` - Per-IP and per-account auth rate limits.
- `seeds/seed.js` - Idempotent sample data.
- `postman/MediLink_API_Collection.postman_collection.json` and `postman/MediLink_Local.postman_environment.json` - Role-based Postman collection and blank local environment.
- `POSTMAN_TESTING_GUIDE.md`, `API_INVENTORY.md`, and `API_TEST_REPORT_TEMPLATE.md` - Testing instructions, route inventory, and run-report template.
- `CLEANUP_REPORT.md` and `IMPLEMENTATION_SUMMARY.md` - Scoped cleanup and verification notes.
- `postman/MediLink.postman_collection.json` - Retained legacy collection used by an existing test.
