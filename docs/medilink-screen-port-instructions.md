# MediLink Magic Patterns screen port instructions

Use this instruction whenever the user says to take a component from `megic-patterns/` and implement it in MediLink.

## What to ask for

Normally the user will give the source and destination paths. If one is missing, ask for both:

```text
Magic Patterns source: megic-patterns/src/components/<area>/<Component>.tsx
MediLink destination: components/<area>/<component>.tsx
MediLink page: app/<role>/<screen>/page.tsx
Backend collection or feature: optional
```

If the backend behavior is not specified, inspect the source mock state and existing MediLink endpoints first.

## Source-first workflow

1. Read the full source component.
2. Read source files it imports when they define data, types, mutations, validation, or dialog behavior.
3. Read the destination page and nearby MediLink components.
4. Search by feature name, collection name, route, or domain model.
5. Decide whether to:
   - reuse an existing endpoint,
   - add a role-specific endpoint around an existing service,
   - or add a controller/service route if no implementation exists.

## File conventions

```text
app/<role>/<screen>/page.tsx
components/<role>/<screen>/<component>.tsx
backend/routes/<feature>Routes.js
backend/controllers/<feature>Controller.js
backend/services/<feature>Service.js
backend/tests/<feature>.test.js
```

Magic Patterns belongs in `megic-patterns/` for reference only. Do not import it from MediLink source code.

## Next.js implementation

- Pages use Server Components by default.
- Call `requireRole(...)` in protected pages.
- Load initial data with `apiGet<T>()`.
- Use a focused client component for stateful interaction.
- Pass serialized initial data as props.
- Use `instant = false` for pages that block on session or API data.
- Keep mutations behind `/api/v1`, never call `BACKEND_API_URL` from browser code.

Example:

```text
Server page -> requireRole -> apiGet -> pass initial data -> client component
Client component -> apiFetch -> Sonner/dialog/inline error -> router.refresh
```

## Backend implementation

MediLink uses:

```text
Browser
  -> Next.js /api/v1/<path>
  -> Express route
  -> controller/service
  -> MongoDB
```

For every mutation:

1. Add Express route authentication and authorization.
2. Add `express-validator` validation.
3. Resolve clinic scope and owned resources.
4. Apply domain validation.
5. Detect conflicts before modifying data.
6. Execute the mutation.
7. Update dependent records or slots.
8. Write an audit entry where MediLink already audits the action.
9. Return the standard `{ success, message, data }` response shape.

### Doctor-owned data

For signed-in doctors:

- Resolve `Doctor` from `req.user._id`.
- Restrict it to `req.clinicId`.
- Ignore or reject a caller-supplied doctor ID that does not belong to the doctor.
- Reuse existing clinic schedule/services for shared rules.

### `doctoravailabilities`

The Mongoose model is `DoctorAvailability`.

For weekly rules, preserve:

- `doctorId`
- `clinicId`
- `type: "weekly"`
- `dayOfWeek`
- `startTime`
- `endTime`
- `isActive`

For leave or blocked periods, preserve:

- `type: "leave"` or `"block"`
- `startAt`
- `endAt`
- `reason`
- `isActive`

Reuse `services/slotService.js` after schedule changes. Reuse existing affected-appointment and cancellation behavior instead of creating separate UI-only logic.

## UI implementation

Follow [the UI/UX rules](ui-ux-rules.md).

- Use semantic tokens: never import raw hex colors or default palette classes.
- Use `cn` for conditional classes.
- Use existing shadcn/Base UI equivalents.
- Use Lucide icons.
- Use Sonner for successful actions.
- Use inline `FormMessage` or `FieldError` for validation and blocking API errors.
- Use `AffectedAppointmentsDialog` or `ConfirmDialog` for conflict or destructive actions.
- Use `router.refresh()` after a successful mutation.
- Add loading, disabled, validation, success, and error states.

At 320 px:

- No page-level horizontal overflow.
- Inputs remain at least 16 px.
- Touch targets remain at least 48 px.
- Long lists become stacked or contained layouts.

## Testing

Before completing:

1. Run targeted ESLint on changed frontend files.
2. Run `npm run build`.
3. Run the most focused existing backend test file.
4. Add a targeted test for new behavior.
5. Verify no Magic Patterns React Router or mock dependencies leaked into MediLink.

Do not claim success if the build, lint, or targeted test fails.
