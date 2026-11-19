<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## UI/UX rules

All UI, styling, component, motion and copy work MUST follow [`docs/ui-ux-rules.md`](docs/ui-ux-rules.md).
Every screen must be mobile-first and responsive on all devices (320 px phones → large desktops, touch and mouse).

## Porting Magic Patterns screens

For components copied from `megic-patterns/` into MediLink, follow
[`docs/medilink-screen-port-instructions.md`](docs/medilink-screen-port-instructions.md).
Use the `medilink-screen-port` skill for the source-to-destination workflow.
