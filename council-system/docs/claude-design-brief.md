# Council System: design brief for Claude Design

Paste everything below the line into Claude Design. Add a last line saying what you want designed (see "What to ask for" at the end).

---

## The product

The Council System is a web app that runs the day-to-day work of a student council: money, events and attendance, fines, resolutions, announcements, and social media reminders. It started as the finance tracker for the Computer Engineering Department council at St. Vincent's College Inc. (Dipolog City, Philippines) and is built so any department council or Supreme Student Government can use it. Nothing about one school is hardcoded: org name, school, logos, brand colour, officer positions and fine amounts all come from settings.

- Live at cevi-student-council.vercel.app. Built with Next.js, Supabase, Tailwind CSS and shadcn/ui.
- Phones first. Most officers and students open it on Android phones at 360–400 px, often on mobile data.
- Currency is Philippine peso, written ₱1,234.56. Dates like "Dec 8, 2026". Times like "8:50 AM". Timezone Asia/Manila.
- The app never posts to Facebook. It writes captions and tells officers what to post and when.

## Who uses it

| Role | What they do |
|---|---|
| Admin | Everything: org setup, officers, roles, deleting records, reopening resolutions, undoing fines |
| Officer | Day-to-day work: events, check-in, fines, payments, expenses, announcements, reminders, resolution drafts |
| Adviser | Read-only view of everything officers see (finance, expenses, events, reports, audit log) |
| Member (student) | Their own balance and ledger, announcements, approved and archived resolutions |

## Look and feel

- **Officer screens:** clean and calm, like a banking app. Numbers first, status chips, short rows, no decoration.
- **Student screens:** friendly and warm, but the same system. A student should see "You owe ₱75.00" before anything else.
- **Printed output** (reports, resolutions): formal, A4, letterhead with both logos, serif type, signature lines.
- **Brand colour comes from the council's settings.** The first council uses maroon; the default is navy `#1a3a7a`. Designs must work with any brand colour.
- Fixed status colours, never derived from the brand: owed red `#c4342a` on `#fff0ee`, paid green `#0b7a50` on `#e7f7ef`. Page background `#f5f6f8` behind white cards.
- Type: Figtree (sans) for the app, serif for printed documents. Radius 12 px for controls, about 22 px for cards.
- Every tap target is at least 44 px. Inputs are 16 px on phones so iOS doesn't zoom.
- Navigation: a grouped sidebar on desktop (Money, People, Comms, Records, Admin). On phones, a bottom tab bar with 4 tabs plus a "More" sheet. Staff tabs: Home, Events, Finance, Members. Student tabs: Home, Announcements, Resolutions.

### Building blocks already in the app

- **PageHeader:** title, one-line subtitle, optional back link and action buttons.
- **Panel:** a button such as "+ New announcement" that opens a form in place, so forms stay folded on phones.
- **Section:** heading plus "See all" link, wrapping a **List** of **Rows**. A Row has an icon tile or date tile or initials circle, a title, a subtitle and an end slot (chip, amount or button).
- **Chip:** owed (red), paid (green), brand, muted.
- **ActionButton:** asks to confirm, shows "Working…", then shows the result inline.
- **Semester chips:** pills for switching between semesters on lists and reports.
- Search field, native select (44 px), copy-to-clipboard button, and an inline status line under forms.

## Screens and features

### Sign in and setup
- Sign in, sign up, forgot password, reset password.
- First-run setup wizard for a new council: org and school names, address, two logos, brand colour, officer positions (free list, reordered by rank), semester, default fines. All of it stays editable in Settings.

### Home (dashboard)
- **Staff:** cash on hand, income this semester, expenses this semester, unpaid total, events this semester, money received in the last 7 days.
- **Quick actions:** Record payment, Charge, New event, Announce.
- **Needs attention:**
  - Past events whose fines haven't been generated.
  - The 4 members who owe the most, one row per person.
- **Admin-only "Set up" card:** missing Auditor position, unfilled officer positions.
- **"Post today":** social media reminders due today.
- Upcoming events, recent transactions, latest announcements.
- **Students:** their own balance first, what they owe and for what, upcoming events, announcements.

### Finance
- **Charges:** dues, fines, collectibles. A charge is money owed by a member, and payments settle it.
- **Record payment:**
  - Optional OR (official receipt) number and paid date.
  - The confirm names who paid, how much, and the OR number.
- **Contributions:** money received that isn't owed.
- Unpaid charge cards searchable by name, ID number or section, with filters.
- Payment history shows who collected each payment. "Show all payments" pages through older ones.

### Expenses
- Add an expense: amount, date, description, receipt photo or PDF, and the resolution that approved it.
- Edit before certification. A missing receipt shows a "No receipt" chip.
- **Certification:**
  - The Auditor certifies expenses, but never one they recorded themselves.
  - A certified expense is locked. Only an admin can un-certify it.
- Switch semesters to see past ones.

### Events and attendance
- Create an event:
  - Name, date, venue, description.
  - Officer and member fines, late-after time and late fine.
  - Whether Time Out is required, and a half fine when Time Out is missing.
- **Attendance:**
  - Import a QR attendance CSV export. Rows match members by ID number, then by name.
  - The preview shows matched rows, unmatched rows, duplicate scans, and members with no scan.
  - Manual check-in has separate officer and member lists, search, and "Check all" / "Clear". It warns before you leave with unsaved ticks.
- **Generate fines:** one tap fines every absent or late person at the event's rates, then locks the event. Only an admin can undo it.
- Event list grouped by semester. Past events that still need fines are flagged.

### Members
- **Roster:**
  - Search and filters: Active, Owes money, Not signed up, Inactive, Everyone.
  - Export with position and balance.
- **Member page:** sign-up status, full ledger (charges and payments), attendance this semester.
- **CSV roster import:** download a template, preview the rows, and optionally mark members missing from the file as inactive.

### Officers and Semesters
- Officers are assigned per semester, from the council's own position list. Unfilled positions are listed.
- Semesters: add, and set which one is active. The active semester decides where new records go and who counts as an officer.

### Announcements
- Title, message, related event, and Draft or Published status. Students only see published ones.
- Live Facebook Page caption and group chat caption, each with a Copy button.
- Schedule posting reminders (7, 3, 1 days before, or day of) for chosen platforms such as FB Page, Messenger GC, or any other the council adds.

### Reminders
- **Due now:** each reminder shows platform, event and due date, with Copy caption, Mark posted and Skip.
- **Late:** the event is still ahead but the caption's countdown is now out of date.
- **Missed:** the event is over, offered only as Skip, with a "Skip all missed" button.
- **Recently done:** shows who posted each one and when, with Undo.

### Resolutions
- Standard Philippine student council format:
  - "Resolution No. 003, Series of 2026", numbered automatically per year.
  - Title, WHEREAS clauses, RESOLVED and RESOLVED FURTHER clauses.
  - The date and place it was approved.
  - Signatories: current officers in rank order, plus adviser and dean.
- The editor sits beside a live preview of the printed document.
- **Statuses:** draft, then approved, then archived.
  - A resolution can't be approved without a real title and at least one clause of each kind.
  - Only an admin can reopen one, and reopening says how many expenses cite it.
- Search by number, title or year. Print or save as PDF with the letterhead.

### Reports (print and PDF, tables export to CSV and Excel)
- **Financial report per semester:**
  - Summary: income, expenses, net balance, unpaid.
  - Income by category.
  - Payments received, with OR numbers.
  - Expenses.
  - Signature lines for Treasurer, Auditor and Adviser.
- **Unpaid balances:** grouped by section with subtotals.
- **Attendance report per event.**

### Audit log
- **Read-only.** The database records every change to money, events, attendance and resolutions.
- Each entry is written in plain words, like "Juan added payment · Ana Reyes · ₱100.00". Details read like "Late after 8:50 AM", "Locked No → Yes".
- Bulk actions show as one line, like "added 45 charges", with the full list behind "Show all".
- Filter by type, and page through older entries.

### Settings (admin)
- Org details, logos, brand colour, officer positions, default fines.
- Access: change a person's role (admin, officer, adviser, member), with a warning before you demote yourself.

## Current status (Dec 2026)

- All 8 modules are built, deployed, and reviewed screen by screen at phone width. 37 automated tests pass.
- Real use so far is light: 3 events, a handful of charges and payments, 1 resolution, 1 announcement, and no reminders or expenses yet.
- **Waiting on the council:**
  - The school's own resolution template (the standard format is used until then).
  - A real QR attendance export to test against.
  - The official financial report template (DOCX).
- **Known gaps:**
  - No Auditor position yet, so expenses can't be certified.
  - The adviser hasn't been invited.
  - The only resolution (No. 001) is a blank test that should be reopened or deleted.
- **Not built, on purpose:** posting to Facebook, making pubmats or graphics, AI captions (templates only for now), online payments (payments are recorded by officers).

## What to ask for

Pick one and add it as the last line, for example:

- "Design the student (member) home screen at 375 px: friendly, balance first, using the tokens above."
- "Redesign the officer dashboard at 375 px and 1280 px as a clean banking-style screen."
- "Design the event check-in flow on a phone for an officer checking in 80 students at the door."
- "Design an empty-state set (no events, no payments, no reminders) that tells the user what to do next."
- "Design the printed financial report on A4 with the letterhead and signature lines."
