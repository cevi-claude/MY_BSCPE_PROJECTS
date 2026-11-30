# Council System

A web app that runs the day-to-day work of a student council: finances, events and attendance, fines, resolutions, announcements, and social media reminders. It started as the CpE Department finance tracker at St. Vincent's College Incorporated (SVCI), Dipolog City, and is being rebuilt so any department council or SSG can use it.

Read `docs/SPEC.md` before building anything. It has the modules, data model, roles, and build order.

## Stack

- Next.js (App Router, TypeScript)
- Supabase: Postgres, Auth, Storage, Row Level Security
- Tailwind CSS + shadcn/ui
- Recharts for dashboard charts
- Papa Parse for CSV import
- Deploy target: Vercel (frontend) + Supabase (backend), Singapore region

Environment variables go in `.env.local` (never commit it):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

## Folder contents

- `docs/SPEC.md` full product spec
- `assets/logos/` SVCI and CpE Department logos (default branding for the first org, moved to Supabase Storage on setup)
- `reference/finance-tracker-prototype.jsx` the single-file React prototype built in claude.ai. Use it for UI ideas and business logic (fine generation, report layout, stats). Do not copy its patterns wholesale: it inlines base64 logos, uses inline styles, and stores everything in one JSON blob.
- `reference/sample-attendance.csv` example of the QR attendance export format

## Rules for this codebase

- Nothing about SVCI or CpE is hardcoded. Org name, school name, logos, colors, officer positions, and fine amounts all come from the database.
- Every table that holds org data has an `org_id` column and an RLS policy scoped to it. Test RLS, do not trust the client.
- Money is stored as `numeric(12,2)`, never float.
- Currency is PHP, formatted `₱1,234.56` with `en-PH` locale. Timezone is Asia/Manila.
- Every write to transactions, events, attendance, and resolutions also writes a row to `audit_log`.
- Generated fines link back to their event (`event_id`) so deleting or regenerating an event's fines is clean.
- Keep components small and in `components/<module>/`. Server actions or route handlers for writes, not direct client inserts for anything financial.
- Prefer built-in browser and Postgres features over new dependencies.

## Owner

Vince Jolo Buot, Governor, CpE Department student council, SVCI. 4th year BSCpE.
