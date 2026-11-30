-- Phase 4: events and attendance. Fine generation/undo as atomic functions; locked events freeze attendance.

-- Present = has Time In, and Time Out too when the event requires it. Mirrored in lib/attendance.ts.

-- ───────────────────────── lock ─────────────────────────
create function public.check_event_unlocked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- During an event delete cascade the event row is already gone, so this passes.
  if (select locked from public.events where id = coalesce(new.event_id, old.event_id)) then
    raise exception 'This event is locked because fines were generated. Undo the fines to change attendance.';
  end if;
  return coalesce(new, old);
end $$;

create trigger check_event_unlocked before insert or update or delete on public.attendance
  for each row execute function public.check_event_unlocked();

-- ───────────────────────── generate fines ─────────────────────────
-- One fine per absent active member at the event's officer/member rate (officer = holds a term in the
-- event's semester). Skips anyone already fined for this event, so it is safe after an undo that kept
-- paid fines. Runs as the caller: RLS limits it to staff of the event's org.
create function public.generate_event_fines(p_event uuid) returns int
language plpgsql set search_path = '' as $$
declare e public.events; n int;
begin
  if not public.is_staff() then raise exception 'Only officers and admins can generate fines.'; end if;
  select * into e from public.events where id = p_event and org_id = public.auth_org_id() for update;
  if not found then raise exception 'Event not found.'; end if;
  if e.fines_generated then raise exception 'Fines were already generated for this event.'; end if;

  insert into public.obligations (org_id, member_id, semester_id, type, amount, description, event_id)
  select e.org_id, x.member_id, e.semester_id, 'fine', x.rate,
         case when x.position is not null then 'Absent (' || x.position || '): ' else 'Absent: ' end || e.name,
         e.id
  from (
    select m.id as member_id, t.position,
           case when t.member_id is not null then e.officer_fine else e.member_fine end as rate,
           coalesce(a.time_in is not null and (not e.require_time_out or a.time_out is not null), false) as present
    from public.members m
    left join public.officer_terms t on t.member_id = m.id and t.semester_id = e.semester_id
    left join public.attendance a on a.event_id = e.id and a.member_id = m.id
    where m.org_id = e.org_id and m.active
  ) x
  where not x.present
    and x.rate > 0
    and not exists (select 1 from public.obligations o
                    where o.event_id = e.id and o.member_id = x.member_id and o.type = 'fine');
  get diagnostics n = row_count;

  update public.events set fines_generated = true, locked = true where id = e.id;
  return n;
end $$;

-- ───────────────────────── undo fines ─────────────────────────
-- Admin only. Deletes the event's unpaid fines and unlocks it. Paid fines stay (money was received).
create function public.undo_event_fines(p_event uuid) returns int
language plpgsql set search_path = '' as $$
declare n int;
begin
  if public.auth_role() is distinct from 'admin' then raise exception 'Only admins can undo fines.'; end if;
  delete from public.obligations o
    where o.event_id = p_event and o.type = 'fine' and o.org_id = public.auth_org_id()
      and not exists (select 1 from public.payments p where p.obligation_id = o.id);
  get diagnostics n = row_count;
  update public.events set fines_generated = false, locked = false
    where id = p_event and org_id = public.auth_org_id();
  if not found then raise exception 'Event not found.'; end if;
  return n;
end $$;

revoke execute on function public.check_event_unlocked() from public, anon, authenticated;
revoke execute on function public.generate_event_fines(uuid), public.undo_event_fines(uuid) from public, anon;
grant execute on function public.generate_event_fines(uuid), public.undo_event_fines(uuid) to authenticated;
