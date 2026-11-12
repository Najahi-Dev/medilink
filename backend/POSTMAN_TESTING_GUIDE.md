# MediLink Postman testing guide

This guide covers the local backend contract represented by
[`MediLink_API_Collection.postman_collection.json`](./postman/MediLink_API_Collection.postman_collection.json)
and [`MediLink_Local.postman_environment.json`](./postman/MediLink_Local.postman_environment.json).
Requests can create and change database records; use a disposable local database.

## 1. Start MongoDB and the backend

1. Install the backend's declared dependencies with `npm install`.
2. Run MongoDB as a **replica set**. Appointment booking, rescheduling, and
   cancellation use transactions and do not work against a standalone server.
   For a local single-node replica set, configure MongoDB and use a URI such as
   `mongodb://127.0.0.1:27017/medilink_dev?replicaSet=rs0`.
3. Copy `.env.example` to `.env`. Set a unique `JWT_ACCESS_SECRET` of at least
   32 characters and configure the local MongoDB URI. Do not put `.env` values
   in the collection, environment, test report, or source control.
4. Configure `SUPER_ADMIN_PASSWORD` with a unique password of at least 14
   characters. Set seed-account email overrides as needed.
5. From `backend/`, run `npm run seed` and then `npm run dev`. The seed command
   creates the super admin, one clinic, a clinic admin, doctor, receptionist,
   specializations, services, and default settings. It is idempotent.
6. Confirm `GET {{healthUrl}}` returns HTTP 200 before proceeding.

## 2. Import the Postman files

1. In Postman, choose **Import** and import the collection JSON file.
2. Import the local environment JSON file in the same way.
3. Select **MediLink Local** as the active environment.

## 3. Configure the local URL and test accounts

The local environment defaults to `http://localhost:5000/api/v1`; change
`baseUrl` and `healthUrl` only if the backend listens elsewhere. Credential,
OTP, MFA, and token values are intentionally blank. Populate them in Postman's
local environment or request bodies; never commit populated credentials or
tokens.

The seed creates four staff roles, not a patient. Use the email overrides in
`.env` to identify the staff accounts. Staff temporary passwords are generated
by the seed and delivered by the configured mail service; in development, the
email/SMS adapters print simulated messages to the backend console. The seeded
accounts require a password change. Use **Shared / Public > Authentication**
to sign in, change the temporary password, and sign in again.

Super-admin sign-in requires MFA:

1. Sign in through **Super Admin > Authentication**.
2. Use the returned setup token with the MFA setup request.
3. Scan the returned QR code with an authenticator app and submit its current
   six-digit code to verify setup.
4. Store the returned one-time backup codes securely. They are not recoverable
   from the API.
5. Subsequent super-admin sign-ins use the challenge token and TOTP or an unused
   backup code.

Register a patient through **Patient > Authentication** or
**Reception Staff > Master data and users**. Patient ID recovery/login OTPs are
sent through the configured provider; the development stubs print the OTP to
the backend console. Do not use real patient information in a shared Postman
workspace.

## 4. Execute individual requests and role flows

- Run **Shared / Public** health and discovery requests first.
- Run authentication requests for the role you are testing. Successful login
  scripts save tokens by role and save IDs returned by create/list responses.
- Use the matching role folder for protected requests. The environment
  variables `patientToken`, `doctorToken`, `receptionistToken`,
  `clinicAdminToken`, and `superAdminToken` are populated after the respective
  login flow; choose the appropriate token for that role's requests.
- Appointment testing requires an active clinic, doctor, weekly availability,
  generated future slots, and an active patient. Configure these with the
  clinic-admin/doctor scheduling and patient flows before booking.
- Use `{{crossClinicPatientId}}` and `{{crossClinicTicketId}}` only after
  populating them with records belonging to another clinic. These are explicit
  negative authorization checks.
- Requests marked as negative tests intentionally expect an error status and
  assert the standard error envelope. They should not be counted as successful
  business operations.

JSON bodies use `Content-Type: application/json`; protected requests use a
role-specific bearer token. CSV exports assert `text/csv`. Most JSON responses
use `{ "success": true|false, "message": "...", "data": ... }`.

## 5. Run the complete collection

Use the Postman Collection Runner with **MediLink Local** selected. Run the
collection in its listed order; it is stateful and is not guaranteed to pass
without configured accounts, tokens, OTP/MFA codes, IDs, and seed records.
For reliable results:

1. Complete role login/password/MFA setup first.
2. Populate each role token and required IDs.
3. Run the positive workflow requests before the negative slot-conflict and
   cross-clinic requests.
4. Use a disposable database, because create/update/deactivate, appointment,
   payment, notification, and support requests persist changes.
5. If a request depends on a generated or emailed code, obtain it from the
   configured provider or local development console and enter it manually.

The local collection does not fabricate a payment gateway signature or claim
that a gateway callback was exercised. A valid callback requires the configured
`PAYMENT_GATEWAY_WEBHOOK_SECRET` and an `x-gateway-signature` HMAC of the exact
JSON request body. External email, SMS, payment, and hosted database integrations
are outside the local collection's verification.

## 6. Read results and diagnose failures

Each request has Postman tests for its expected status category and response
shape. A red test identifies the request name and assertion in the Runner.
Inspect the response's `message` and `data.errors` for validation failures,
check the selected environment and role token for 401/403 errors, and confirm
clinic membership/data setup for 404/409 errors. A 409 on the repeated booking
request is expected for the slot-conflict test.

The collection verifies request/response behavior only when run against a
configured backend. Static import/route checks and the repository's automated
tests are not substitutes for a completed Postman run. Record actual statuses,
evidence, and blockers in [`API_TEST_REPORT_TEMPLATE.md`](./API_TEST_REPORT_TEMPLATE.md).
