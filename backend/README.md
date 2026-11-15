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
| `JWT_REFRESH_SECRET` | Reserved for refresh-token integration |
| `JWT_REFRESH_EXPIRES_IN` | Reserved refresh-token lifetime |
| `OTP_EXPIRES_MINUTES` | OTP expiry (default `5`) |
| `OTP_MAX_ATTEMPTS` | Maximum OTP checks before lock (default `5`) |
| `OTP_RESEND_COOLDOWN_SECONDS` | OTP cooldown (default `60`) |
| `PATIENT_ID_RESEND_COOLDOWN_SECONDS` | Patient ID recovery cooldown (default `300`) |
| `FRONTEND_URL` | Comma-separated allowed browser origins; required in production |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Nodemailer SMTP connection |
| `EMAIL_FROM` | Sender address |
| `SMS_PROVIDER_URL`, `SMS_PROVIDER_TOKEN`, `SMS_FROM` | Optional JSON SMS-provider adapter settings |
| `PAYMENT_GATEWAY_WEBHOOK_SECRET` | HMAC-SHA256 callback signing secret |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` | Seeded super-admin credentials |
| `SEED_CLINIC_NAME` | Seed clinic display name |
| `SEED_CLINIC_ADMIN_EMAIL`, `SEED_DOCTOR_EMAIL`, `SEED_RECEPTION_EMAIL` | Seed account email overrides |

`services/smsService.js` exports `configureSmsProvider(fn)` for plugging in a provider. The default email/SMS behavior is development-only; production requires SMTP and an SMS provider URL/function.

## Conventions and assumptions

- All JSON endpoints use `{ "success": boolean, "message": string, "data": any }`. CSV export endpoints return `text/csv`.
- List endpoints accept `page`, `limit` (maximum 100), `sortBy`, `sortOrder`, and supported resource filters.
- Authenticated requests use `Authorization: Bearer <accessToken>`.
- Clinic staff clinic IDs are loaded from active `ClinicStaff` records; clinic routes scope database filters to that clinic.
- Appointment and schedule dates are ISO-8601. Weekly schedule clock times are `HH:mm` in the clinic timezone. Clinics with no opening-hours configuration are treated as open every day.
- Slot holds last five minutes. Booking operations require MongoDB transactions.
- Appointments receive a unique `bookingReference` and store a reason, booking source, cancellation requester, and reschedule reason when provided. Doctors can list their own appointments and manage their own availability; their clinic scope is resolved from the active clinic membership.
- `backend/models` was empty at implementation time (only `.gitkeep` existed), despite the prompt describing pre-existing model files. `models/index.js` therefore defines the requested model set and adds `LoginSession`; review/merge these schemas if authoritative schemas are supplied later.
- Patient clinic membership is recorded in `User.clinicIds` when reception registers a patient or an appointment is booked. Patient records are scoped to clinics where the patient is registered or has an appointment.
- Payment callbacks expect an `x-gateway-signature` HMAC-SHA256 hex digest of the exact JSON request body, signed with `PAYMENT_GATEWAY_WEBHOOK_SECRET`.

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
| GET | `/api/v1/patients/search` | Clinic admin, Receptionist | Search existing patient before registration |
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
| POST | `/api/v1/availability/block` | Clinic admin | Check bookings and block/notify, reschedule-first, or cancel |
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
- `seeds/seed.js` - Idempotent sample data.
- `postman/MediLink_API_Collection.postman_collection.json` and `postman/MediLink_Local.postman_environment.json` - Role-based Postman collection and blank local environment.
- `POSTMAN_TESTING_GUIDE.md`, `API_INVENTORY.md`, and `API_TEST_REPORT_TEMPLATE.md` - Testing instructions, route inventory, and run-report template.
- `CLEANUP_REPORT.md` and `IMPLEMENTATION_SUMMARY.md` - Scoped cleanup and verification notes.
- `postman/MediLink.postman_collection.json` - Retained legacy collection used by an existing test.
