-- Late fine: optional per-event amount, charged when a scanned (CSV) Time In is after late_after.
-- Added on top of any absent / no-Time-Out fine, so each person still gets at most one fine per event
-- (keeps undo and the "already fined" check simple). Mirrored in lib/attendance.ts fineCents().

alter table public.events add column if not exists late_fine numeric(12,2) not null default 0 check (late_fine >= 0);

create or replace function public.generate_event_fines(p_event uuid) returns int
language plpgsql set search_path = '' as $$
declare e public.events; n int;
begin
  if not public.is_staff() then raise exception 'Only officers and admins can generate fines.'; end if;
  select * into e from public.events where id = p_event and org_id = public.auth_org_id() for update;
  if not found then raise exception 'Event not found.'; end if;
  if e.fines_generated then raise exception 'Fines were already generated for this event.'; end if;

  insert into public.obligations (org_id, member_id, semester_id, type, amount, description, event_id)
  select e.org_id, y.member_id, e.semester_id, 'fine', y.amount,
         concat_ws(' + ',
           case when y.late then 'Late' end,
           case y.status when 'absent' then 'Absent' when 'no_time_out' then 'No Time Out' end)
           || case when y.position is not null then ' (' || y.position || '): ' else ': ' end || e.name,
         e.id
  from (
    select x.*,
           case x.status
             when 'absent' then x.rate
             when 'no_time_out' then case when e.half_fine_no_time_out then round(x.rate / 2, 2) else x.rate end
             else 0
           end
           + case when x.late then e.late_fine else 0 end as amount
    from (
      select m.id as member_id, t.position,
             case when t.member_id is not null then e.officer_fine else e.member_fine end as rate,
             case when a.time_in is null then 'absent'
                  when e.require_time_out and a.time_out is null then 'no_time_out'
                  else 'present' end as status,
             -- Manila wall-clock cutoff on the event's date; manual check-ins carry the save time, so never late.
             coalesce(e.late_after is not null and a.source <> 'manual'
                      and a.time_in > ((e.date + e.late_after) at time zone 'Asia/Manila'), false) as late
      from public.members m
      left join public.officer_terms t on t.member_id = m.id and t.semester_id = e.semester_id
      left join public.attendance a on a.event_id = e.id and a.member_id = m.id
      where m.org_id = e.org_id and m.active
    ) x
  ) y
  where y.amount > 0
    and not exists (select 1 from public.obligations o
                    where o.event_id = e.id and o.member_id = y.member_id and o.type = 'fine');
  get diagnostics n = row_count;

  update public.events set fines_generated = true, locked = true where id = e.id;
  return n;
end $$;
