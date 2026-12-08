-- Scheduling the same reminders twice (a second tap) must not post them twice.
create unique index reminders_once on public.reminders (announcement_id, platform, due_date);
