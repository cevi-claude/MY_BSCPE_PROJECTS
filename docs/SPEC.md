# Council System Spec

## Goal

One system that handles the paperwork and tracking work of every council officer, so the council spends time on events and members instead of spreadsheets. It must work for any department council or a Supreme Student Government without code changes.

Out of scope: making pubmats, graphics, or videos. The system writes captions and reminders only.

## Roles

| Role | Can do |
|---|---|
| Admin | Everything, including org setup, officer management, deleting records |
| Officer | Create and edit events, attendance, transactions, announcements, resolution drafts. Cannot delete financial records or change org settings |
| Member | View dashboard, own ledger (dues, fines, payments), approved resolutions, announcements |

The prototype had admin and viewer only. Officer is new.

## First-run setup

When an admin signs up and no org exists for them, show a setup wizard:

1. Organization name (e.g. "Computer Engineering Department Student Council") and short name ("CpE Council")
2. School name and address (e.g. "St. Vincent's College Incorporated, Dipolog City")
3. Upload primary logo (school) and secondary logo (department)
4. Brand color (default navy `#1a3a7a`)
5. Officer positions list (free text, add/remove/reorder; no fixed list)
6. Current academic year and semester
7. Default fine amounts (officer fine, member fine)
8. Import member roster from CSV (Name, ID Number, Section, Year Level) or add manually

All of this stays editable later under Settings.

## Modules

### 1. Dashboard
Income, expenses, balance, event count, unpaid fines total, upcoming events, recent transactions, charts by category. Members see their own balance first.

### 2. Members and officers
Roster with search and section filter. ID Number is the unique key per org. Officer assignment is per semester (officers change every term). Member detail page shows their full ledger.

### 3. Finance
Transaction types: fine, semester due, collectible, contribution, expense. Each has amount, member (except expense), description, date, semester, recorded by.

Track payment status, which the prototype did not: a fine or due is an obligation, and a payment settles it. Members need to see "you owe ₱150" not only "you have 3 transactions". Suggested model: `obligations` (fines, dues, collectibles owed) and `payments` (money received, linked to an obligation). Contributions and expenses are plain ledger entries.

Optional receipt photo upload on expenses (Supabase Storage).

### 4. Events and attendance
Create event: name, date, venue, description, officer fine, member fine, whether Time Out is required.

Attendance sources:
- QR attendance CSV upload (see format below)
- Manual check-in list, separate tabs for officers and members (same as the prototype: mark who is present, unmarked means absent)

CSV import flow:
1. Upload file, parse with Papa Parse
2. Match each row to a member by ID Number. If no ID match, try normalized name (lowercase, trimmed, collapsed spaces)
3. Show a preview: matched, unmatched rows, duplicate scans, and roster members with no scan
4. Officer resolves unmatched rows by picking the member or skipping
5. Confirm saves attendance rows

Present rule: has a Time In. If the event requires Time Out, a missing Time Out counts as absent (or a separate half fine if the org sets one; leave as a setting).

Generate fines: one click creates a fine obligation for every absent officer and member at the event's rates, tagged with `event_id`. Lock the event after generation. Allow "undo fines" for admins only, which deletes the unpaid fines for that event and unlocks it.

### 5. Resolutions
Pending: the owner will upload a sample resolution template. Build the editor around that template when it arrives. Until then, use the standard Philippine student council format:

- Resolution number with series year (e.g. Resolution No. 003, Series of 2026), auto-incremented per org per year
- Title ("A Resolution ...")
- WHEREAS clauses (add, remove, reorder)
- RESOLVED / RESOLVED FURTHER clauses
- Date and place approved
- Signatories pulled from current officers, plus adviser and dean fields
- Status: draft, approved, archived

Export to PDF with the org letterhead (both logos, school name, org name). Archive is searchable by number, title, year.

### 6. Announcements and social media reminders
- Draft announcements with title, body, related event. Copy-to-clipboard button for the final text.
- Caption generator: produce a Facebook page caption and a shorter group chat version from the announcement and event details. Start with templates; an AI-generated option can come later through a server route.
- Reminder schedule per event, e.g. post 7 days before, 3 days before, day of. Each reminder has platform (FB Page, Messenger GC, others the org adds), caption, due date, status (pending, posted, skipped), posted by.
- A "due today" list on the dashboard so the PRO knows what to post.

The system does not post to Facebook itself. It tells officers what to post and when, and tracks that they did.

### 7. Reports
- Semester financial report (print and PDF): letterhead with both logos, summary, income by category, expense detail, events and attendance summary, per-member summary, signature lines for Treasurer, Auditor, and Adviser. Layout reference is the `printReport` function in the prototype. The owner has a DOCX template too and will share it.
- Attendance report per event
- Unpaid balances list
- Export any table to CSV or XLSX

### 8. Audit log
Who did what and when, for every financial and attendance change. Read-only, admin and officer visible.

## QR attendance CSV format

Columns: `Name, ID Number, Time In, Time Out`. See `reference/sample-attendance.csv`. Real exports may vary in header spelling and date format, so map columns by header (case-insensitive) and show a column-mapping step if headers do not match.

## Data model (Supabase)

All tables have `id uuid pk default gen_random_uuid()`, `created_at timestamptz default now()`, and `org_id uuid` (except `organizations`).

- `organizations` name, short_name, school_name, address, primary_logo_path, secondary_logo_path, brand_color, default_officer_fine, default_member_fine, officer_positions text[]
- `profiles` id references auth.users, org_id, full_name, role (admin, officer, member), member_id nullable
- `semesters` name, start_date, end_date, is_active
- `members` id_number (unique per org), full_name, section, year_level, email nullable, active bool
- `officer_terms` member_id, semester_id, position
- `events` semester_id, name, date, venue, description, officer_fine, member_fine, require_time_out, fines_generated, locked
- `attendance` event_id, member_id, time_in, time_out, source (csv, manual), raw_name
- `obligations` member_id, semester_id, type (fine, due, collectible), amount, description, event_id nullable, due_date
- `payments` obligation_id nullable, member_id nullable, amount, paid_at, received_by, type (payment, contribution)
- `expenses` semester_id, amount, description, date, receipt_path nullable
- `resolutions` number, series_year, title, whereas jsonb, resolved jsonb, approved_date, place, status, signatories jsonb
- `announcements` title, body, event_id nullable, status
- `reminders` event_id nullable, announcement_id nullable, platform, caption, due_date, status, posted_by, posted_at
- `audit_log` actor_id, action, table_name, record_id, before jsonb, after jsonb

Storage buckets: `logos`, `receipts`, `attendance-uploads`, `resolutions`.

RLS: members read their own org; members see only their own obligations and payments; officers write within their org; admins everything in their org.

## Build order

1. Next.js + Supabase + Tailwind + shadcn setup, auth, org setup wizard, layout with sidebar and org branding
2. Members, officers, semesters
3. Finance: obligations, payments, expenses, dashboard
4. Events, manual attendance, CSV import, fine generation
5. Reports with letterhead (PDF/print, CSV/XLSX export)
6. Announcements and reminders
7. Resolutions (after the template arrives)
8. Audit log views, polish, deploy to Vercel

Finish and test each phase before the next. Seed data for development should use fake names, not real students.

## Waiting on the owner

- Sample resolution template
- Real QR attendance CSV export
- DOCX financial report template
