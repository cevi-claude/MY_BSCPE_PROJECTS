-- Optional half fine for a missing Time Out, per event (spec: "or a separate half fine if the org sets
-- one; leave as a setting"). Off by default, so existing events keep the old rule. Mirrored in
-- lib/attendance.ts fineCents().

alter table public.events add column half_fine_no_time_out boolean not null default false;

-- Same function as phase 4, plus a third status: Time In but no required Time Out.
-- That person gets half the rate (rounded to the centavo) when the event's setting is on, else the full rate.
create or replace function public.generate_event_fines(p_event uuid) returns int
language plpgsql set search_path = '' as $$
declare e public.events; n int;
begin
  if not public.is_staff() then raise exception 'Only officers and admins can generate fines.'; end if;
  select * into e from public.events where id = p_event and org_id = public.auth_org_id() for update;
  if not found then raise exception 'Event not found.'; end if;
  if e.fines_generated then raise exception 'Fines were already generated for this event.'; end if;

  insert into public.obligations (org_id, member_id, semester_id, type, amount, description, event_id)
  select e.org_id, x.member_id, e.semester_id, 'fine',
         case when x.status = 'no_time_out' and e.half_fine_no_time_out then round(x.rate / 2, 2) else x.rate end,
         case when x.status = 'no_time_out' then 'No Time Out' else 'Absent' end
           || case when x.position is not null then ' (' || x.position || '): ' else ': ' end || e.name,
         e.id
  from (
    select m.id as member_id, t.position,
           case when t.member_id is not null then e.officer_fine else e.member_fine end as rate,
           case when a.time_in is null then 'absent'
                when e.require_time_out and a.time_out is null then 'no_time_out'
                else 'present' end as status
    from public.members m
    left join public.officer_terms t on t.member_id = m.id and t.semester_id = e.semester_id
    left join public.attendance a on a.event_id = e.id and a.member_id = m.id
    where m.org_id = e.org_id and m.active
  ) x
  where x.status <> 'present'
    and x.rate > 0
    and not exists (select 1 from public.obligations o
                    where o.event_id = e.id and o.member_id = x.member_id and o.type = 'fine');
  get diagnostics n = row_count;

  update public.events set fines_generated = true, locked = true where id = e.id;
  return n;
end $$;
