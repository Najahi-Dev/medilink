---
name: medilink-screen-port
description: Port a screen or component from the copied Magic Patterns project into MediLink, preserving the reference design while adapting it to Next.js, MediLink tokens, accessibility rules, Express APIs, MongoDB, and existing tests.
---

# MediLink screen port

Use this skill when the user provides:

- A Magic Patterns source path under `megic-patterns/`
- A destination path under `app/`, `components/`, or both
- An optional backend/collection requirement

Also read [the porting instructions](../../../docs/medilink-screen-port-instructions.md) and [the MediLink UI rules](../../../docs/ui-ux-rules.md).

## Required process

1. Read the source component and any source context it imports.
2. Locate the destination page and existing adjacent MediLink components.
3. Search for an existing backend endpoint or matching controller implementation before creating a new one.
4. Adapt the UI to Next.js and MediLink conventions:
   - Semantic Tailwind classes and existing tokens only
   - Existing `components/ui/*`, `PageHeader`, `Section`, and confirm/dialog components
   - Lucide icons
   - Sonner for action success/failure
   - Native forms and controls first
   - Responsive 320 px to desktop layouts
5. Implement the page as a Server Component where data can be loaded server-side.
6. Implement interactions in a focused `"use client"` component.
7. Integrate MongoDB through Express and the Next.js `/api/v1` pass-through.
8. Reuse existing services and conflict handling instead of duplicating business rules.
9. Add or update targeted backend tests when behavior changes.
10. Lint and build the implementation.

## Backend rules

- Read endpoints server-side with `apiGet<T>()`.
- Browser mutations use `apiFetch<T>()`.
- Resolve a doctor's identity from the signed-in user and `req.clinicId`; never trust a doctor ID supplied by a doctor.
- Put route authorization and validation in `backend/routes/`.
- Put data and audit behavior in `backend/controllers/` or `backend/services/`.
- Respect clinic scope and role permissions.
- Keep `doctoravailabilities`/`DoctorAvailability` changes in the existing model and slot-generation logic.
- Return 409 with affected data for destructive or conflict-sensitive schedule changes.
- Add inline errors and conflict dialogs in the frontend; do not silently ignore failures.

## UI rules

Do not copy source framework dependencies. Translate them to MediLink equivalents.

- Do not copy React Router, Magic Patterns UI primitives, or mock context providers.
- Do not copy raw colors or Tailwind palette classes.
- Use `formatClockTime`, `formatDayOfWeek`, `formatCount`, and `formatDateTime` instead of hand-formatting.
- Use the source for layout and interaction intent, not as an independent design system.
- Every screen must support touch, mouse, keyboard, dark mode, and reduced motion.

## Completion checks

Run the smallest relevant checks:

```powershell
npx.cmd eslint <changed-next-files>
npm.cmd run build
cd backend
node --test --test-name-pattern="<target>" tests\<test-file>.js
```

The task is not complete until the UI and backend behavior are verified and the source project files remain excluded from Next.js compilation.
