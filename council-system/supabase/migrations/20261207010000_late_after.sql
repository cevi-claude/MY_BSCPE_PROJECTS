-- Late arrival tracking: optional per-event cutoff (Asia/Manila wall time). A scanned Time In after it
-- is marked late. Display only, no fine. Rule lives in lib/attendance.ts isLate().
alter table public.events add column if not exists late_after time;
