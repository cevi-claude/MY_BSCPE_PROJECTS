-- Phase 6: members see only published announcements; reminders are internal to officers/admins.

drop policy "org read" on public.announcements;
create policy "read announcements" on public.announcements for select to authenticated
  using (org_id = public.auth_org_id() and (public.is_staff() or status = 'published'));

drop policy "org read" on public.reminders;
create policy "staff read reminders" on public.reminders for select to authenticated
  using (org_id = public.auth_org_id() and public.is_staff());

create index reminders_due on public.reminders (org_id, status, due_date);
