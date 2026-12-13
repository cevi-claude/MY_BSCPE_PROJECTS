-- Door scanner: officers scan member cards at an event. A scan counts like a QR CSV row (late rules apply),
-- so attendance gets a third source, 'scan'. Audit rows come from the attendance triggers.
alter table public.attendance drop constraint attendance_source_check;
alter table public.attendance add constraint attendance_source_check check (source in ('csv', 'manual', 'scan'));

-- One scan. p_out = Time Out scan. Staff only, same council only; the card table stays unreadable, this is
-- the one way to turn a code into a member. Returns what the door screen shows:
-- status in | out | already_in | already_out | no_time_in | unknown | locked.
create function public.scan_card(p_event uuid, p_code text, p_out boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_org uuid := public.auth_org_id();
  v_event public.events;
  v_member public.members;
  v_row public.attendance;
  v_status text;
begin
  if v_org is null or public.auth_role() not in ('admin', 'officer') then
    raise exception 'Only officers can scan cards.' using errcode = 'insufficient_privilege';
  end if;
  select * into v_event from public.events where id = p_event and org_id = v_org;
  if not found then raise exception 'Event not found.'; end if;
  if v_event.locked then return jsonb_build_object('status', 'locked'); end if;

  select m.* into v_member from public.member_cards c join public.members m on m.id = c.member_id
    where c.code = p_code and c.org_id = v_org;
  if not found then return jsonb_build_object('status', 'unknown'); end if;

  select * into v_row from public.attendance where event_id = p_event and member_id = v_member.id;

  if not p_out then
    if v_row.time_in is not null then
      v_status := 'already_in';
    else
      insert into public.attendance (org_id, event_id, member_id, time_in, source)
        values (v_org, p_event, v_member.id, now(), 'scan')
        on conflict (event_id, member_id) do update set time_in = now()
        returning * into v_row;
      v_status := 'in';
    end if;
  elsif v_row.time_in is null then
    v_status := 'no_time_in';
  elsif v_row.time_out is not null then
    v_status := 'already_out';
  else
    update public.attendance set time_out = now() where id = v_row.id returning * into v_row;
    v_status := 'out';
  end if;

  return jsonb_build_object(
    'status', v_status,
    'name', v_member.full_name,
    'id_number', v_member.id_number,
    'section', v_member.section,
    'active', v_member.active,
    'time_in', v_row.time_in,
    'time_out', v_row.time_out,
    'late', coalesce(v_event.late_after is not null and v_row.source <> 'manual'
                     and v_row.time_in > ((v_event.date + v_event.late_after) at time zone 'Asia/Manila'), false)
  );
end;
$$;

revoke execute on function public.scan_card(uuid, text, boolean) from public, anon;
grant execute on function public.scan_card(uuid, text, boolean) to authenticated;
