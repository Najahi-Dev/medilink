# MediLink Backend Requirements Audit

**Scope:** Backend code and the source 15-page screen-wise requirements PDF. Frontend files were not inspected. This corrected report reflects the current backend source and current regression tests.
**Evidence:** Re-extracted all 15 PDF pages; re-read this report; reviewed current backend controllers, routes, models, middleware, services, jobs, configuration, seed, tests, and Postman collection; ran the backend suite including isolated MongoDB replica-set regression tests. External email/SMS/payment delivery and deployed MongoDB indexes remain unverified. This is not a production-readiness certification.

## 1. Executive Summary

MediLink has a substantial Express/Mongoose backend, but it does not implement the complete PDF workflow. Current code fixes several defects reported in the initial audit; this report replaces the stale statuses below rather than preserving the initial snapshot. Remaining gaps include patient preferences and assisted recovery, complete doctor scheduling and dashboard functions, appointment internal notes/policy snapshots, attachments, reporting/export requirements, and enforced operational settings.

**Most important findings**

1. **Appointment cancellation slot release — verified fixed:** cancellation releases the referenced booked slot in the same transaction before clearing the appointment references. The regression test confirms the correct slot becomes available and an unrelated slot stays booked.
2. **Super-admin MFA replay — verified fixed:** a valid TOTP consumes the challenge atomically; the database-backed controller regression test confirms replay is rejected and creates no second login session. Backup-code consumption uses the same one-use challenge guard; live provider delivery is not involved.
3. **Clinic access — verified fixed for the audited flows:** active doctor membership is resolved by `clinicScope`; ticket replies and conversations are constrained by `req.clinicId`; patient conversation creation checks clinic appointment membership. Regression tests cover cross-clinic ticket reply and conversation creation rejection.
4. **Clinic/staff reactivation — verified fixed in code and isolated database tests:** clinic reactivation captures affected doctor IDs before clearing clinic flags, restores doctor accounts and clinic memberships, and user reactivation restores eligible memberships only for active clinics.
5. **Appointment data and doctor workflows — present but partial:** appointments receive a UUID booking reference and persist reason, source, cancellation requester/reason, and reschedule reason. Doctors can list their own appointments, cancel only their own, and create/view their own availability rules. Additional notes are passed by a booking caller but are not in the strict Appointment schema and are discarded; calendar filters and schedule mutation remain incomplete.
6. **Remaining implementation gaps:** generic settings do not enforce all PDF policies; reporting lacks required exports/filters; patient profile/recovery and support-ticket fields remain incomplete.

Current tests include app-envelope/schema/validator checks plus isolated replica-set controller/service regressions for cancellation, MFA replay, reactivation, clinic scope, and doctor workflows. Database-backed tests invoke handlers with test request/response objects; they do not exercise the HTTP router/authentication middleware end-to-end. No production database or real email/SMS/payment provider was used.

### 1.1 Verification scope and evidence levels

- **Code-verified:** behavior was traced through current route middleware, controller, service, and schema. This does not imply external delivery or production deployment verification.
- **Test-verified:** the behavior also has a regression test running against an isolated in-memory MongoDB replica set; these are the appointment cancellation, MFA replay, clinic/staff reactivation, cross-clinic authorization, and doctor listing/availability flows. Database-backed tests invoke controllers/services directly and do not cover the full HTTP/auth middleware stack.
- **Externally unverified:** SMTP, SMS, payment gateway, deployment MongoDB/index state, and production configuration were not exercised.

The matrix below is re-rated against the current backend and source PDF. The matrix remains a count of the same 92 backend behaviors; the status totals and percentages have been recalculated.

## 2. Requirements Document Analysis

The source PDF was available at `C:\Users\User\Downloads\Screen_Wise_Breakdown_MEDILINK_Clinic_Appointment_System_docx.pdf`. All 15 pages were extracted and reviewed. It specifies common screens plus Patient, Doctor, Reception Staff, Clinic Admin, and Super Admin workflows, including authentication, appointments, clinical records, scheduling, support/chat, reports, audit, configuration, and explicitly optional payments/calendar features.

The accompanying database/ERD image was treated as **supplementary design context**, not as a substitute for PDF requirements. Its proposed collections include the core clinic and appointment entities. The code defines 19 Mongoose models, including `Setting` and `LoginSession`; the diagram’s stated 18-table count is not an authoritative PDF requirement.

## 3. Backend Architecture

- Express 5 API; prefix `/api/v1`; standalone health endpoint `/api/health`.
- MongoDB/Mongoose models are declared together in [models/index.js](./backend/models/index.js).
- Route modules: [authRoutes.js](./backend/routes/authRoutes.js), [masterRoutes.js](./backend/routes/masterRoutes.js), [appointmentRoutes.js](./backend/routes/appointmentRoutes.js), and [workflowRoutes.js](./backend/routes/workflowRoutes.js).
- Controllers: auth, master data/users, appointment/scheduling, and workflow/report controllers.
- Services include transactional booking, audit recording, notification delivery, and email/SMS adapters.
- `server.js` connects to MongoDB before listening; booking operations use transactions, so the database must support replica sets.
- The Postman collection has 106 requests including health; after follow-up changes, the route files declare 105 versioned route handlers.

## 4. Common Features Audit

- Staff email/password login, patient ID/OTP login, temporary-password change, MFA setup/login, session revocation, and notification read operations have API implementations.
- Staff password recovery uses an OTP-based reset, not the PDF’s reset-link workflow. Password policy is enforced at the API validator, but no UI/password meter is a backend feature.
- Notification records and read flags exist. Email/SMS delivery depends on configured providers; development stubs only log simulated messages.
- User profile reads exist, but profile editing is narrow. There is no avatar upload, staff profile-edit route, or complete patient preference data model.
- Layout, navigation, responsive behavior, icons, dialogs, and visual success/error states are frontend-only and were not evaluated.

## 5. Patient Audit

- Registration uses a no-password flow, validates contact data, checks duplicates, generates an eight-digit ID, and attempts email/SMS delivery.
- Registration currently requires `dateOfBirth`, although the PDF marks it optional. Gender and other profile fields are absent.
- Patient login, one-time OTP verification, expiry, attempt counters, lockout, and resend cooldown are implemented. The channel can be selected as email or SMS.
- ID recovery verifies NIC and date of birth before sending the ID after OTP verification. It does not collect the full name required by the PDF, and there is no reception-assisted identity-check/contact-recovery workflow.
- Profile completion only changes name and marks the profile complete; the many listed preferences, address, emergency contacts, language, and consultation preference fields are missing.
- Booking and appointment-history APIs exist. Appointment reason, UUID booking reference, source, cancellation requester/reason, and optional reschedule reason are represented. Additional notes are not persisted because `internalNotes` is absent from the strict schema; fee/policy snapshots and several filters are also absent.
- Chat, support requests, feedback, and notifications have partial API implementations. Attachments, ticket reference/type/priority, and appointment linkage are missing.

## 6. Doctor Audit

- Staff authentication and mandatory temporary-password gating are present.
- Dashboard stats exist but do not provide the PDF’s full dashboard cards, activity feed, calendar, and appointment timeline.
- A doctor-scoped appointment-list route now filters by assigned doctor and supports date, status, and patient search. It does not expose a calendar-specific contract or the full consultation-type filter set. The dashboard remains limited.
- Doctors can cancel their own active appointments with a required reason. Status changes are doctor-scoped and transition-checked; database-backed controller regressions cover the supported confirmation-to-completion sequence and cancellation ownership.
- Consultation records support diagnosis, notes, prescriptions, follow-up, draft/submitted status, and visibility. Tests, reason-for-visit, previous notes panel, and last-editor metadata are missing.
- Doctors can list their own schedule, create weekly/leave/block availability rules, and inspect their own conflicts. They cannot use the clinic-admin block-resolution, slot-generation, or copy-week workflows, and cannot update/delete existing rules through a self-service endpoint.
- A self-service doctor profile update route is absent.

## 7. Reception Staff Audit

- Receptionist login and first-login password enforcement are present.
- Clinic scoping uses active `ClinicStaff` membership and clinic state.
- Clinic schedule, appointment status/check-in/no-show, slot booking, reschedule/cancel, and printable slip APIs exist.
- Patient search covers patient ID, name, NIC, email, and mobile, and duplicate checks exist on registration.
- Reception ID recovery/contact update with identity-check confirmation and reason is absent.
- Booking source, reason, cancellation reason/requester, and reschedule reason are stored. `internalNotes` is not persisted despite being supplied by one booking path. Quick replies, appointment-request type, and some report filters/visualizations are absent.
- Daily clinic statistics and CSV export exist; PDF export and receptionist profile editing are not implemented.

## 8. Clinic Admin Audit

- Clinic-scoped staff and data access is implemented for most clinic-admin routes.
- Doctor and receptionist creation generates a temporary password, marks it for change, and attempts email delivery. Staff details supported by the schema/forms are narrower than the PDF.
- Doctor deactivation checks future appointments and requires cancel/reschedule strategy; appointment notifications are sent by the booking service.
- Patient listing, details, edits, and activation/deactivation exist, but patient history/support history and total appointment details are incomplete.
- Services, clinic opening hours/holidays, doctor schedules, appointment schedule, support tickets, conversations, announcements, settings, and reports have APIs.
- System settings are generic key/value records. No enforced booking window, reschedule cutoff, auto-confirm setting, message templates, or maintenance-mode behavior is implemented.
- Clinic report provides several aggregations and CSV; it does not meet the PDF’s full report filters or PDF/Excel exports.

## 9. Super Admin Audit

- Password-first login, TOTP setup/QR generation, backup codes, login lockout, session list, and logout-all are implemented.
- Successful TOTP and backup-code verification consume a one-use challenge; the TOTP replay case is test-verified. The MFA secret remains application-readable in the database, and MFA external delivery/setup UX has not been verified.
- Clinic create/update/deactivate/reactivate, admin creation, users/role changes, password reset, force logout, audit queries, and system report routes exist.
- Clinic deactivation is a soft deactivation with future appointment resolution. Reactivation restores clinic-disabled doctor profiles/accounts and staff memberships; this has isolated database regression coverage. The multi-document deactivate/reactivate flow is not transactional, so partial database failures remain a reliability risk.
- System dashboard and cross-clinic reports are narrower than required: no cancellation-rate/new-patient/security-alert cards, multi-clinic filters, report-type/group-by selections, or PDF/Excel exports.
- Audit filters, before/after snapshots, IP, user agent, flagged/off-hours indicators, and CSV export exist. Result/success field and full audit coverage are absent.
- System settings do not enforce the full requested policy, integration, or maintenance controls.

## 10. API Audit

### Inventory

The initial 104 versioned routes were declared in the four route modules listed above; follow-up changes add a 105th versioned route. The Postman collection now has 106 requests (health plus all 105 versioned routes). Shared JSON responses use `{ success, message, data }`; validation uses `express-validator`; lists generally use pagination with a maximum limit of 100.

| API group | Existing endpoints |
|---|---|
| Auth | `POST /auth/patients/register`, `/auth/patients/login`, `/auth/patients/verify-otp`, `/auth/patients/recover-id`, `/auth/patients/recover-id/verify`, `/auth/staff/login`, `/auth/staff/forgot-password`, `/auth/staff/reset-password`, `/auth/staff/change-password`, `/auth/super-admin/mfa/login`, `/auth/super-admin/mfa/setup`, `/auth/super-admin/mfa/verify-setup`, `/auth/super-admin/mfa/backup-codes`, `/auth/logout`, `/auth/sessions`, `/auth/logout-all`, `/auth/patients/contact/otp`, `/auth/patients/contact/verify`, `/auth/patients/profile`, `/auth/me` |
| Master data/users | `GET/POST /clinics`, `PATCH/DELETE /clinics/:id`, `PATCH /clinics/:id/active`; `GET/POST /specializations`, `PATCH /specializations/:id`, `PATCH /specializations/:id/active`; `GET/POST /services`, `PATCH /services/:id`, `PATCH /services/:id/active`; `GET /doctors`, `GET /doctors/:id`, `POST /doctors`, `PATCH /doctors/:id`, `DELETE /doctors/:id`, `PATCH /doctors/:id/active`; `GET /staff`, `POST /staff/receptionists`, `POST /staff/clinic-admins`, `PATCH /staff/:id`; `GET /patients`, `/patients/search`, `POST /patients/register`, `GET/PATCH /patients/:id`, `PATCH /patients/:id/active`; `GET /users`, `/users/:id`, `PATCH /users/:id/role`, `POST /users/:id/reset-password`, `/users/:id/logout-all`, `PATCH /users/:id/active` |
| Search, appointments, schedules | `GET /search/doctors`, `/search/services`, `/doctors/:id/profile`, `/availability`; `POST /slots/hold`, `/appointments`, `/appointments/:id/reschedule`, `/appointments/:id/cancel`, `/appointments/:id/status`; `GET /appointments/mine`, `/appointments/schedule`, `/appointments/doctor/mine`, `/appointments/:id/print-slip`; `POST /availability`, `/availability/block`, `/availability/generate-slots`, `POST /availability/copy-week`; `GET /availability/:doctorId/conflicts` |
| Clinical/workflow | `POST /consultations`, `GET /consultations/mine`, `POST /reviews`, `/payments`, `/payments/gateway/callback`; `POST/GET /support/tickets`, `POST /support/tickets/:id/reply`, `/support/tickets/:id/feedback`, `GET /support/feedback-summary`; `POST/GET /conversations`, `GET /conversations/unread-counts`, `GET/POST /conversations/:id/messages`, `POST /conversations/:id/close`, `/conversations/:id/convert-to-booking`, `/conversations/announcements`; `GET /notifications`, `/notifications/unread-count`, `PATCH /notifications/read-all`, `/notifications/:id/read`; `GET/PUT /settings`; `GET /audit-logs`, `/audit-logs/export`; `GET /reports/doctor-dashboard`, `/reports/reception-daily`, `/reports/reception-daily/export`, `/reports/clinic`, `/reports/system`, `/reports/system/export` |

### Route quality and missing endpoint families

- Route-level role middleware and request validation exist on most mutating endpoints; some public list/search endpoints are intentionally unauthenticated.
- Exact per-endpoint request fields and response status behavior are in route/controller validators; the Postman collection mostly defines URLs and methods and does not provide complete request examples.
- Remaining endpoint/workflow gaps include reception identity-checked Patient ID recovery/contact change, full patient dashboard aggregation, attachment upload, PDF/Excel reports, and real booking/payment gateway initiation. Doctor appointment listing and basic self-service availability endpoints exist, but the complete calendar and schedule-editing workflows do not.
- Clinic scoping is enforced for the audited doctor ticket-reply and patient conversation flows: ticket queries are clinic-filtered, and patient conversation creation verifies clinic appointment membership. Regression tests reject cross-clinic attempts. This closes the initial audit finding for these flows, not a penetration test of every route.
- The common list helper does not default every public resource to active-only; for example, `/clinics` and `/specializations` can return inactive records unless explicitly filtered. Public doctor/service search methods apply active checks separately.
- No duplicate route declaration was confirmed; the two doctor profile paths serve different contracts (`/doctors/:id` in master routes is authenticated; `/doctors/:id/profile` is public).

## 11. Database Audit

`models/index.js` defines: `User`, `Specialization`, `Clinic`, `ClinicStaff`, `Doctor`, `Service`, `DoctorAvailability`, `TimeSlot`, `Appointment`, `Payment`, `ConsultationRecord`, `Review`, `SupportTicket`, `Conversation`, `Message`, `Notification`, `AuditLog`, `Setting`, and `LoginSession`.

**Strengths:** timestamps on most schemas, role/status enums, references, unique constraints for patient ID/email, clinic code, membership, slot uniqueness and appointment-slot uniqueness, OTP/password/MFA fields excluded from default User selection, and a TTL index for login sessions.

**Schema gaps against PDF and supplementary diagram:** no gender/address/emergency contact/preferences; doctor photo/qualifications/experience/languages; clinic city/map/logo/facilities/description; service-specialization link/consultation modes; appointment internal notes and policy/payment snapshot; consultation tests; support ticket number/type/priority/related appointment; message attachments; notification template/status metadata; and audit result field. `Appointment` does store a generated UUID booking reference, reason, booking source, cancellation reason/requester, and reschedule reason. The booking caller's `internalNotes` value is not declared in the strict schema and is discarded. Doctor schedule schema lacks break times and room assignments.

The app's declared unique fields rely on MongoDB indexes actually being built. The final test run reproduced Mongoose duplicate schema-index warnings for `User.nic`, `User.mobile`, and `Appointment.activeSlotKey`; clean these definitions and verify deployed indexes. The regression tests use a disposable in-memory replica set; no deployed database/index inspection was performed.

### ER overview (actual model references)

```mermaid
erDiagram
  User ||--o{ ClinicStaff : assigned
  Clinic ||--o{ ClinicStaff : has
  User ||--o| Doctor : profile
  Clinic ||--o{ Doctor : employs
  Specialization }o--o{ Doctor : classifies
  Clinic ||--o{ Service : offers
  Doctor ||--o{ DoctorAvailability : schedules
  Doctor ||--o{ TimeSlot : has
  User ||--o{ Appointment : patient
  Doctor ||--o{ Appointment : attends
  Clinic ||--o{ Appointment : hosts
  TimeSlot ||--o| Appointment : reserved_for
  Appointment ||--o{ Payment : payments
  Appointment ||--o| ConsultationRecord : documents
  Appointment ||--o| Review : feedback
  User ||--o{ SupportTicket : creates
  Conversation ||--o{ Message : contains
  User ||--o{ Notification : receives
  User ||--o{ AuditLog : acts
  User ||--o{ LoginSession : sessions
```

## 12. Business Logic Audit

| Rule | Evidence and assessment |
|---|---|
| Unique 8-digit patient ID | Random 8-digit generation plus unique sparse index; implemented. |
| No duplicate patient by email/NIC/mobile | Explicit duplicate lookup plus unique sparse NIC/mobile/email indexes; implemented, subject to database index deployment. |
| OTP one-time, expiration, attempt limit, lockout, cooldown | Hashed OTP, purpose binding, expiration, consumption, attempts, account lock, resend cooldown; implemented in code. |
| No ID disclosure before recovery verification | Recovery sends ID only after OTP check; implemented. Recovery lacks the PDF’s full-name check and staffed identity workflow. |
| Prevent slot double booking | Slot status update, unique slot indexes, transaction; implemented in code. Replica-set runtime testing was not repeated for this audit. |
| Cancellation releases the correct slot | The service captures and releases the exact assigned slot in the same transaction before clearing appointment references. An isolated replica-set regression test confirms the assigned slot is released and an unrelated slot remains booked. |
| Reschedule validates new slot | Checks active slot, doctor/clinic and service, and persists an optional reschedule reason; no configurable cutoff or complete policy enforcement. Partially implemented. |
| Appointment status transitions | Explicit transition map, check-in time, no-show time check, and status history. Doctor confirmation-to-completion and owned-appointment cancellation are regression-tested; invalid transitions remain rejected. |
| Doctor blocked-time and affected patient handling | Clinic-admin-only API checks conflicts and notifies, but does not complete the “reschedule affected patients first” workflow. |
| Clinic admin/reception/doctor isolation | `clinicScope` uses active membership. Ticket replies are scoped to the doctor's clinic; patient conversation creation checks clinic appointment membership. Cross-clinic negative cases are regression-tested for these workflows. |
| Super-admin sensitive action auditing | Many management actions are audited with before/after, IP/user agent; not every mutation is audited. |

## 13. Security Audit

| Severity | Finding | Evidence |
|---|---|---|
| HIGH | Production dependency audit reports Nodemailer 7.0.13 as vulnerable; the available `npm audit fix --force` path requires a major-version upgrade, so no dependency change was made during this audit. | `npm audit --omit=dev`; installed version from `npm ls nodemailer` |
| MEDIUM | MFA TOTP secrets are application-readable in MongoDB (hidden from default query selection but not encrypted at rest by the app). | [models/index.js](./backend/models/index.js) |
| MEDIUM | Generic settings values and arbitrary keys do not enforce allowed settings or operational policy; secret masking depends on `isSecret` being set correctly. | `updateSetting` / `getSettings` in [workflowController.js](./backend/controllers/workflowController.js) |
| LOW | SMS provider requests have no explicit timeout/retry policy. | [smsService.js](./backend/services/smsService.js) |
| LOW | Auth rate limiting is present; other high-volume endpoints do not share a global limiter. | [authRoutes.js](./backend/routes/authRoutes.js), [app.js](./backend/app.js) |

No remaining confirmed defect was found in the named cancellation, MFA replay, clinic-scope, or reactivation fixes. This is a source review plus targeted regression coverage, not a penetration test; untested routes may still contain defects.

**Good controls observed:** bcrypt password hashes; JWT verification/expiry; session records and revocation; role middleware; password-change gate; input validation; escaped search patterns; Helmet; CORS allowlist in production; body-size limit; generic internal 500 response; login/OTP lockouts; webhook timing-safe comparison.

**Additional limitations:** MFA secrets are not app-encrypted; session timeout is only token expiry and not an administrator-controlled idle timeout; no configured password policy management; application logs in development include OTP/Patient ID stub message text; gateway signature is calculated from `JSON.stringify(req.body)` rather than captured raw request bytes, which can fail or mismatch provider raw-body signatures. Production dependency audit found the Nodemailer advisory above. No penetration testing was performed.

## 14. Notifications and Integrations Audit

- In-app notification records, unread counts, mark-one/read-all, chat/support notifications, booking/cancellation/reschedule notifications, and scheduled 24h/2h reminders exist.
- Email: Nodemailer SMTP transport is supported when configured. Without SMTP, development uses a console stub; production throws.
- SMS: provider URL/token adapter and injectable provider exist. Without configuration, development uses a console stub; production throws.
- Delivery is not independently verified. Notification DB records are not proof that an external message reached the recipient; delivery is provider-dependent.
- Doctor schedule-change notifications exist for affected appointments, but no separate reminder templates or template management.
- No attachment upload, calendar integration, or real payment checkout/order creation was found.

## 15. Reports and Analytics Audit

- Doctor dashboard: basic upcoming/completed/by-status counts only.
- Reception: daily total/status/arrivals and CSV export; no PDF export or full report filter set.
- Clinic: appointment time series, status, top services, workload, busy days/hours, feedback and audit activity; CSV supported. Some date filters are present, but doctor/service/status filters requested by the PDF are not.
- System: active clinics, users by role, recent 30-day appointment count, status counts, top clinic volume, CSV; lacks several KPI/chart/filter requirements.
- Audit export: CSV only, capped at 10,000 rows.
- PDF/Excel exports, patient growth, full cross-clinic comparison groupings, and some cancellation/no-show/rate metrics are missing or incomplete.

## 16. Backend Testing Results

| Evidence type | Result |
|---|---|
| Static code review | Completed for backend source and routes; no frontend inspection. |
| Automated tests | `npm --prefix backend test`: **18 passed, 0 failed** in the final run. Includes health/error envelopes, malformed JSON, Postman JSON/count, model exports, selected schema/index behavior, validators, and in-memory replica-set regressions. |
| Regression behaviors | Cancellation slot release/metadata; one-use MFA challenge; clinic/staff reactivation; clinic-isolated ticket/conversation authorization; doctor appointment ownership, status transitions, and availability. Uses disposable in-memory MongoDB only. |
| Test execution boundary | Database-backed regressions invoke controller/service handlers directly with test request/response objects; route middleware and full HTTP authorization were not exercised end-to-end. |
| Real MongoDB data/index verification | **Not performed.** |
| External email/SMS/payment delivery | **Not performed.** |

The regression suite stubs notification and audit side effects and does not connect to a configured application database or send real messages.

## 17. Complete Requirement Traceability Matrix

The matrix uses one row per backend behavior/use-case assessed (92 checks). UI-only requirements are excluded from the backend completion denominator. Optional PDF features are listed separately. Statuses reflect source inspection; rows with regression coverage identify it explicitly. Not every route was executed.

| ID | Role | Requirement | Status | Existing File | Function/API | Missing Work | Priority |
|---|---|---|---|---|---|---|---|
| C-01 | Common | Staff email/password login and session | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js` | `staffLogin`, `/auth/staff/login` | Reset is OTP-based, not link-based | P1 |
| C-02 | Common | Patient ID followed by OTP login | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js` | `patientLogin`, `patientVerifyOtp` | Masked destination and screen states are frontend requirements | P1 |
| C-03 | Staff | Force temporary password change before staff access | FULLY IMPLEMENTED | `backend/middleware/auth.js` | `requirePasswordChanged` | None for API gate | P1 |
| C-04 | Staff | Staff reset password workflow | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js` | `forgotPassword`, `resetPassword` | Use reset-link workflow if exact PDF UX is required | P2 |
| C-05 | Common | Notification list, unread/read, mark all read | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `listNotifications`, `markNotificationRead`, `markAllNotificationsRead` | Missing some event types and delivery guarantees | P2 |
| C-06 | Common | Role-specific profile view/edit and password | PARTIALLY IMPLEMENTED | `backend/routes/authRoutes.js` | `/auth/me`, `/auth/patients/profile`, password route | Staff edit and full profile fields absent | P2 |
| C-07 | Common | Responsive layout, navigation, visual states | NOT APPLICABLE TO BACKEND | — | — | Frontend-only; not reviewed | — |
| P-01 | Patient | Registration name/email/NIC/mobile validation | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js` | `patientRegister` validators | NIC format needs stricter spec; DOB incorrectly required | P1 |
| P-02 | Patient | Passwordless registration | FULLY IMPLEMENTED | `backend/controllers/authController.js` | `patientRegister` | None | P1 |
| P-03 | Patient | Duplicate detection on email, NIC, mobile | FULLY IMPLEMENTED | `backend/controllers/authController.js`, `backend/models/index.js` | duplicate query and unique indexes | Verify indexes in deployment | P1 |
| P-04 | Patient | Unique, immutable 8-digit Patient ID | FULLY IMPLEMENTED | `backend/models/index.js` | `generatePatientId` hook | None observed in normal registration path | P1 |
| P-05 | Patient | Display and deliver ID by email and SMS | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js` | `patientRegister` | Delivery depends on configured providers; no transactional delivery guarantee | P1 |
| P-06 | Patient | Patient ID numeric login validation | FULLY IMPLEMENTED | `backend/routes/authRoutes.js` | `/auth/patients/login` | None | P1 |
| P-07 | Patient | Choose OTP delivery channel | FULLY IMPLEMENTED | `backend/controllers/authController.js` | `patientLogin`, `sendOtp` | API returns channel label, not masked destination | P1 |
| P-08 | Patient | OTP expiry, one-use, limit, lockout, cooldown | FULLY IMPLEMENTED | `backend/controllers/authController.js` | `sendOtp`, `checkOtp` | Runtime integration verification remains | P1 |
| P-09 | Patient | ID recovery using identity and registered contact | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js` | `resendPatientId`, `recoverPatientId` | Full name check and reception-assisted recovery absent | P1 |
| P-10 | Patient | Do not reveal ID before recovery OTP succeeds | FULLY IMPLEMENTED | `backend/controllers/authController.js` | `recoverPatientId` | None in API flow reviewed | P1 |
| P-11 | Patient | Complete profile and save preferences | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js`, `backend/models/index.js` | `completePatientProfile` | Preferences, address, gender, emergency contact etc. absent | P2 |
| P-12 | Patient | Dashboard with appointments, quick actions and preview data | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js` | `/appointments/mine` | No consolidated dashboard endpoint | P2 |
| P-13 | Patient | Doctor/service search filters | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js` | `searchDoctors`, `searchServices` | Keyword/service discovery and availability-range features incomplete | P2 |
| P-14 | Patient | Doctor profile, clinic details and available slots | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js` | `doctorProfile` | Qualifications, experience, photos and some fee/contact fields absent | P2 |
| P-15 | Patient | Hold/book slot and prevent concurrent booking | FULLY IMPLEMENTED | `backend/services/bookingService.js` | `holdSlot`, `bookAppointment` | Requires replica-set Mongo; full concurrency test not run | P1 |
| P-16 | Patient | Store reason, notes, booking reference, policy/payment summary | PARTIALLY IMPLEMENTED | `backend/models/index.js` | `Appointment` schema | Reason, UUID reference, and source persist; `internalNotes` is not in the strict schema; policy/payment snapshot absent | P2 |
| P-17 | Patient | Booking confirmation and confirmation message | PARTIALLY IMPLEMENTED | `backend/services/bookingService.js` | `bookAppointment` | UUID reference is generated; external email/SMS delivery not verified and reference is not human-readable | P2 |
| P-18 | Patient | Upcoming/previous/cancelled appointment tabs and filters | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js` | `myAppointments` | Only group by time/status; requested filters incomplete | P2 |
| P-19 | Patient | Appointment details and consultation/payment view | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `patientRecords`; appointment APIs | Reason/reference persist, but complete appointment-detail and payment-summary response is absent | P2 |
| P-20 | Patient | Reschedule with reason and policy cutoff | PARTIALLY IMPLEMENTED | `backend/services/bookingService.js` | `rescheduleAppointment` | Optional reason persists; no configurable cutoff and same-doctor restrictions remain | P2 |
| P-21 | Patient | Cancel with policy and free the booked slot | FULLY IMPLEMENTED | `backend/services/bookingService.js`, `backend/tests/followUpRegressions.test.js` | `cancelAppointment` | Default cancellation cutoff and slot release are regression-tested; clinic-specific cutoff configuration is code-verified | P1 |
| P-22 | Patient | Chat with clinic/staff | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | conversation/message routes | Clinic membership/appointment authorization is enforced and tested; attachments and richer appointment linkage absent | P2 |
| P-23 | Patient | Complaint/inquiry/feedback and thread history | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | ticket routes | Type, reference, appointment link, priority, attachments absent | P2 |
| P-24 | Patient | Appointment reminders and read notifications | PARTIALLY IMPLEMENTED | `backend/jobs/reminderJob.js` | `sendReminders` | Provider delivery and reschedule/cancel edge paths need tests | P2 |
| P-25 | Patient | Edit contact only after OTP to new contact | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js` | `patientContactOtp`, `verifyPatientContact` | Duplicate-contact/runtime failure handling needs end-to-end verification | P1 |
| P-26 | Patient | Optional appointment payment / gateway | OPTIONAL FEATURE | `backend/controllers/workflowController.js` | `/payments`, `gatewayCallback` | Gateway checkout/provider integration absent | Optional |
| D-01 | Doctor | Staff login/session | FULLY IMPLEMENTED | `backend/controllers/authController.js` | `staffLogin` | Provider not verified | P1 |
| D-02 | Doctor | Forced first-login password change | FULLY IMPLEMENTED | `backend/middleware/auth.js` | `requirePasswordChanged` | None | P1 |
| D-03 | Doctor | Dashboard cards, today list, activity and calendar | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `doctorDashboard` | Only basic counts; no schedule/activity feed | P2 |
| D-04 | Doctor | Appointment list/calendar with date/status/search filters | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js`, `backend/routes/appointmentRoutes.js` | `doctorAppointments` | Doctor-owned list supports date/status/patient search; consultation-type filter and calendar-specific view are absent | P1 |
| D-05 | Doctor | Appointment detail and prior visits | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js` | `printSlip`, status route | No dedicated doctor detail/history response | P2 |
| D-06 | Doctor | Confirm, complete, cancel with valid transitions | FULLY IMPLEMENTED | `backend/controllers/appointmentController.js`, `backend/services/bookingService.js`, `backend/tests/followUpRegressions.test.js` | `changeStatus`, `cancel` | Owned cancellation with reason and valid confirmation-to-completion transitions have regression coverage | P1 |
| D-07 | Doctor | Diagnosis, notes, prescriptions, follow-up | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `saveConsultation` | Tests, required fields and full history/editor metadata absent | P2 |
| D-08 | Doctor | Patient visibility, draft, submitted record | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `saveConsultation`, `patientRecords` | Visibility is tied to submitted status; no separate toggle/history UX | P2 |
| D-09 | Doctor | Doctor self-manages weekly availability and leave | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js`, `backend/routes/appointmentRoutes.js` | doctor availability handlers | Doctors can view/create their own rules; update/delete, slot-generation, copy-week, and full block-resolution workflows remain unavailable to doctors | P1 |
| D-10 | Doctor | Detect schedule conflicts and list affected patients | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js` | `availabilityConflicts`, `blockDoctorTime` | Clinic-admin only; block/reschedule workflow incomplete | P1 |
| D-11 | Doctor | Notify patients after schedule change | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js` | `blockDoctorTime` | Notification delivery not verified; affected appointments remain booked | P2 |
| D-12 | Doctor | Notifications and profile extras | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js`, `backend/models/index.js` | notification routes; doctor schema | No doctor self-profile endpoint or full fields | P2 |
| D-13 | Doctor | Logout | FULLY IMPLEMENTED | `backend/controllers/authController.js` | `logout` | None | P2 |
| R-01 | Reception | Login and temporary-password flow | FULLY IMPLEMENTED | `backend/controllers/authController.js` | staff auth and password routes | None observed | P1 |
| R-02 | Reception | Own-clinic-only access | FULLY IMPLEMENTED | `backend/middleware/clinicScope.js`, `backend/controllers/workflowController.js`, `backend/tests/followUpRegressions.test.js` | clinic membership scope | Active clinic membership is enforced; audited support/conversation flows reject cross-clinic access | P1 |
| R-03 | Reception | Own-clinic schedule and daily stats | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js`, `backend/controllers/workflowController.js` | `clinicSchedule`, `receptionStats` | No full calendar/pending-request board | P2 |
| R-04 | Reception | Search by patient ID/name/NIC/phone/email | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js` | `listPatients` | Last visit/total appointment data not returned | P1 |
| R-05 | Reception | Duplicate-check then register walk-in patient | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js` | `patientRegister` | Duplicate warning exists; some reception form fields absent | P1 |
| R-06 | Reception | Assisted ID recovery/contact update with audit | NOT IMPLEMENTED | `backend/routes/masterRoutes.js` | No matching route | Add identity-checked audited recovery workflow | P1 |
| R-07 | Reception | Phone/walk-in booking and patient notification | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js`, `backend/models/index.js` | `book` | Source/reason persist; counter-payment state and provider delivery remain incomplete/unverified | P1 |
| R-08 | Reception | Appointment details, arrive/no-show, print slip | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js` | `changeStatus`, `printSlip` | Cancellation metadata persists; full history/details response remains incomplete | P2 |
| R-09 | Reception | Reschedule and cancel with reason/notify | PARTIALLY IMPLEMENTED | `backend/services/bookingService.js`, `backend/tests/followUpRegressions.test.js` | `rescheduleAppointment`, `cancelAppointment` | Cancellation slot release and reasons are tested; reschedule cutoff and external notification delivery remain incomplete/unverified | P1 |
| R-10 | Reception | Chat, requests, unread, convert to booking | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js`, `backend/tests/followUpRegressions.test.js` | conversation routes | Cross-clinic access is rejected in tested flows; appointment-request category/templates remain absent | P2 |
| R-11 | Reception | Daily/arrival/no-show/cancellation reports and export | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `receptionStats`, `receptionExport` | CSV only; limited filters and no PDF/chart | P2 |
| R-12 | Reception | Reception profile edit | NOT IMPLEMENTED | `backend/routes/authRoutes.js` | No staff profile update route | Add restricted staff profile update | P3 |
| A-01 | Clinic Admin | Login and forced temporary-password change | FULLY IMPLEMENTED | `backend/controllers/authController.js` | staff auth, `requirePasswordChanged` | None observed | P1 |
| A-02 | Clinic Admin | Dashboard KPIs/open complaints/recent activity | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `clinicReport` | No dedicated dashboard and several KPIs missing | P2 |
| A-03 | Clinic Admin | Doctor add/edit/deactivate and temp password | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js` | `createDoctor`, `updateDoctor`, `deactivateDoctor` | Some profile fields absent; deactivation transactionality needs hardening | P1 |
| A-04 | Clinic Admin | Resolve future appointments when deactivating doctor | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js` | `deactivateDoctor` | Strategy exists; failure can leave partial changes across multiple operations | P1 |
| A-05 | Clinic Admin | Reception staff list/add/edit/deactivate/reset | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js` | staff CRUD/reset handlers | Limited fields; deactivation/update behavior needs consistent membership/account state | P2 |
| A-06 | Clinic Admin | Patient list/details/history/support requests | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js` | `listPatients`, `getPatient` | History, totals, and support-ticket linkage absent | P2 |
| A-07 | Clinic Admin | Patient edit/contact/activate/deactivate | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js` | patient update and active routes | Clinic membership lookup differs between list/detail; contacts are not staff-editable | P2 |
| A-08 | Clinic Admin | Services, category, duration, fee and doctor assignment | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js` | service CRUD | No specialization/category relation or service consultation modes | P2 |
| A-09 | Clinic Admin | Clinic information, hours and closures | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js`, `backend/models/index.js` | clinic CRUD | City, map, logo, facilities and closure reason/range absent | P2 |
| A-10 | Clinic Admin | Doctor weekly schedule, leave, blocks, copy week | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js` | availability methods | Doctors can manage limited self-service rules; breaks, room, recurring patterns and full block-resolution remain absent | P1 |
| A-11 | Clinic Admin | Appointment monitoring and cancellation history | PARTIALLY IMPLEMENTED | `backend/controllers/appointmentController.js`, `backend/models/index.js` | `clinicSchedule` | Source/reference/cancellation metadata exist; clinic schedule filters and full history remain incomplete | P2 |
| A-12 | Clinic Admin | Complaint/inquiry reply, notes, assignment, status | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | ticket handlers | Missing type/reference/priority/related appointment; audit coverage limited | P2 |
| A-13 | Clinic Admin | Staff chat and announcements | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js`, `backend/tests/followUpRegressions.test.js` | conversation/announcement handlers | Tested clinic scoping is enforced; announcement templates and broader workflow coverage remain incomplete | P2 |
| A-14 | Clinic Admin | Clinic reports and exports | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `clinicReport` | No PDF/Excel; requested filters incomplete | P2 |
| A-15 | Clinic Admin | Clinic users and operational settings | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | settings endpoints | Booking window, reschedule cutoff, auto-confirm/templates not enforced | P1 |
| A-16 | Clinic Admin | Notifications and profile | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | notification routes | Staff profile editing and complete event coverage absent | P3 |
| S-01 | Super Admin | Password then MFA setup/login with backup codes | FULLY IMPLEMENTED | `backend/controllers/authController.js`, `backend/tests/followUpRegressions.test.js` | MFA setup/login handlers | TOTP, backup codes, and one-use challenge are code- and regression-test-verified; external email/SMS MFA is not claimed | P1 |
| S-02 | Super Admin | One-use MFA challenge and lockout behavior | FULLY IMPLEMENTED | `backend/controllers/authController.js`, `backend/tests/followUpRegressions.test.js` | `verifyMfaLogin`, `consumeMfaChallenge` | Valid TOTP replay is rejected; lockout logic remains code-verified | P1 |
| S-03 | Super Admin | System dashboard metrics/security alerts | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `systemDashboard` | New patients, cancellation rate, security alerts and time-series absent | P2 |
| S-04 | Super Admin | Clinic CRUD, safe deactivation/reactivation | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js`, `backend/controllers/workflowController.js`, `backend/tests/followUpRegressions.test.js` | `setClinicActive` | Reactivation is regression-tested; deactivation/reactivation spans documents without a transaction and lacks the full PDF impact/confirmation workflow | P1 |
| S-05 | Super Admin | Create/manage clinic admins and reset/reassign | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js` | `createClinicAdmin`, `updateStaff`, password reset | Reassignment/status flow and list details incomplete | P2 |
| S-06 | Super Admin | Users, role changes, activation, reset, force logout | PARTIALLY IMPLEMENTED | `backend/controllers/masterController.js`, `backend/tests/followUpRegressions.test.js` | user management handlers | Eligible clinic memberships restore on reactivation; editable permission matrix and complete role-reassignment behavior remain absent | P1 |
| S-07 | Super Admin | Role-permission matrix | NOT IMPLEMENTED | `backend/middleware/auth.js` | `authorize` role allowlists | No editable/viewable permission matrix | P2 |
| S-08 | Super Admin | Cross-clinic report filters and exports | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `systemDashboard`, `clinicReport` | No multi-clinic/type/group-by filters or PDF/Excel | P2 |
| S-09 | Super Admin | Audit filters, actor, clinic, action, IP/device | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | `auditLogs`, `exportAudit` | Missing result field and some requested filters | P1 |
| S-10 | Super Admin | Read-only audit log with before/after and export | PARTIALLY IMPLEMENTED | `backend/models/index.js`, `backend/services/auditService.js` | immutable save hook, `writeAudit` | Save hook is not a DB-level immutability boundary; API has no edit/delete route | P1 |
| S-11 | Super Admin | Global settings/security/notification/payment/maintenance | PARTIALLY IMPLEMENTED | `backend/controllers/workflowController.js` | settings routes | Generic storage only; settings do not control all stated policies/features | P1 |
| S-12 | Super Admin | Profile, MFA state, sessions, logout devices | PARTIALLY IMPLEMENTED | `backend/controllers/authController.js` | `/auth/me`, sessions, logout-all | Profile edit and idle/session controls incomplete | P2 |
| X-01 | System | 24h/2h appointment reminders | PARTIALLY IMPLEMENTED | `backend/jobs/reminderJob.js` | `sendReminders` | Delivery/idempotency and clinic timezone need integration tests | P2 |
| X-02 | System | Email provider and delivery semantics | PARTIALLY IMPLEMENTED | `backend/services/emailService.js` | `sendEmail` | SMTP configured but no external delivery verification | P2 |
| X-03 | System | SMS provider and delivery semantics | PARTIALLY IMPLEMENTED | `backend/services/smsService.js` | `sendSms` | Adapter exists but production provider not verified | P2 |
| X-04 | System | Audit successful/failed actions with before/after | PARTIALLY IMPLEMENTED | `backend/services/auditService.js` | `writeAudit` | Several workflow mutations are not audited; not all logs are atomic with mutations | P1 |
| X-05 | Optional | Online payment gateway integration | OPTIONAL FEATURE | `backend/controllers/workflowController.js` | `recordPayment`, `gatewayCallback` | No real gateway checkout; optional in PDF | Optional |
| X-06 | Optional | Calendar connection / add-to-calendar | OPTIONAL FEATURE | — | No API found | Optional per PDF; implement only if desired | Optional |

### Count and calculation

Counts are over the **92 matrix rows**, not over visual widgets or fields that require only frontend behavior:

- Fully implemented: **19**
- Partially implemented: **66**
- Not implemented: **3**
- Implemented but broken: **0**
- Not applicable to backend: **1**
- Optional features: **3**

Strict mandatory backend completion:

`19 / (92 - 1 - 3) × 100 = 21.59%`

Completion with partial features weighted at 0.5:

`(19 + 66 × 0.5) / 88 × 100 = 59.09%`

These are **feature-row weighted** estimates. They should not be read as a measure of frontend completion or as proof of production operation. Statuses changed from the initial matrix for P-21, D-04, D-06, D-09, S-01, and S-02. “Fully implemented” is reserved for a backend behavior whose relevant code and constraints were verified; evidence level and remaining boundaries are stated in the row.

## 18. Missing Features

Highest-impact missing work:

- Patient profile fields/preferences, registration optional DOB behavior, reception identity-checked ID/contact recovery.
- Full doctor calendar filters, appointment detail/history, schedule update/delete, slot-generation/copy-week, and doctor block-resolution workflows.
- Appointment `internalNotes`, policy/payment snapshots, and reschedule cutoff enforcement. Booking reference, reason, source, cancellation requester/reason, reschedule reason, and correct slot release are implemented.
- Reception-assisted identity-checked Patient ID recovery/contact changes.
- Support ticket type/reference/priority/appointment link and file attachments.
- Full role-specific reports, required filters, PDF/Excel export.
- Enforced booking-window/reschedule/auto-confirm/template/maintenance/security settings.
- Doctor self-profile and staff profile updates.
- Real external provider verification and payment-gateway checkout.

## 19. Critical Bugs

No remaining confirmed critical bug was found among the follow-up fixes specifically verified for this audit. The prior findings for cancellation slot release, MFA challenge replay, doctor clinic-scoped ticket/conversation authorization, and clinic/staff reactivation are closed by current code; the relevant flows have regression tests. This conclusion is limited to those named paths and is not a full penetration test or production verification.

Remaining implementation/reliability concerns are tracked as partial requirements rather than mislabeled as confirmed critical bugs: clinic deactivate/reactivate operations span multiple documents without a transaction; appointment `internalNotes` is dropped by the strict schema; and external delivery, production indexes, and settings enforcement are unverified or incomplete.

## 20. Development Roadmap

| Priority | Work | Suggested implementation |
|---|---|---|
| P1 | Complete appointment policy/data fields | Persist internal notes and any required policy/payment snapshot; implement and test the reschedule cutoff without regressing the verified metadata and cancellation behavior. |
| P1 | Patient and reception recovery flows | Add identity-confirmed, audited staff recovery/contact update and verified delivery. |
| P1 | Make clinic lifecycle operations failure-safe | Make multi-document deactivation/reactivation atomic or recoverable; preserve the verified doctor/account/membership reactivation behavior. |
| P2 | Complete doctor workbench | Add calendar/consultation-type filters, appointment detail/history, schedule update/delete, slot generation/copy, and doctor conflict resolution. |
| P2 | Patient profile and dashboard APIs | Model profile/preferences and expose a patient-scoped dashboard projection. |
| P2 | Support/chat completeness | Add ticket type/reference/priority/appointment linkage and attachment policy; audit and authorize all mutations. |
| P2 | Reports and export | Add specified filters, correct clinic-local date boundaries, and PDF/Excel where required. |
| P2 | Enforced settings | Define allowed keys/types and wire each setting into booking, reminder, security, and notification code. |
| P3 | Provider and external integration testing | Use provider sandboxes and explicit consent; add delivery status/retry/timeout reporting. |
| Optional | Payment/calendar | Only implement if product scope chooses these explicitly optional features. |

## 21. Final Backend Completion Percentage

Based on the stated 92 feature checks, strict mandatory backend coverage is **21.59%** when only fully implemented features receive credit. With partially implemented features counted at half credit, the estimate is **59.09%**. The principal reason the strict score is lower is that many capabilities have a route or model but lack the complete screen workflow/business rules specified in the PDF.
