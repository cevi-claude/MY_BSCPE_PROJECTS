-- RLS smoke test. Paste into the Supabase SQL editor and run. Everything rolls back.
-- Success = "RLS OK" notice. Any failure raises an exception naming the leak.
-- Safe on a database with real data: every lookup made as the owner (outside "set local role")
-- is scoped to the test org via test.org_a.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin-a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'admin-b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'member-a@test.local');

-- Admin A creates org A with a semester, a member, and a fine.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
select set_config('test.org_a', public.create_org('Org A', 'A', 'Test School', null, null, '{President}', 50, 25)::text, true);
insert into public.semesters (org_id, name, is_active) values (public.auth_org_id(), '1st Sem', true);
insert into public.members (org_id, id_number, full_name)
  values (public.auth_org_id(), '0001', 'Test Member One'), (public.auth_org_id(), '0002', 'Test Member Two');
insert into public.obligations (org_id, member_id, semester_id, type, amount)
  select public.auth_org_id(), m.id, s.id, 'fine', 25 from public.members m, public.semesters s;
reset role;

-- Link user C to member 0001 of org A as a plain member.
update public.profiles set org_id = current_setting('test.org_a')::uuid,
  member_id = (select id from public.members where id_number = '0001' and org_id = current_setting('test.org_a')::uuid)
  where id = '00000000-0000-0000-0000-00000000000c';

do $$ begin
  if (select count(*) from public.audit_log
      where table_name = 'obligations' and org_id = current_setting('test.org_a')::uuid) <> 2 then
    raise exception 'audit trigger did not log obligations';
  end if;
end $$;

-- Admin B (different org) must see none of org A.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
select public.create_org('Org B', 'B', 'Test School', null, null, '{}', 0, 0);
do $$ begin
  if exists (select 1 from public.members) then raise exception 'LEAK: org B sees org A members'; end if;
  if exists (select 1 from public.obligations) then raise exception 'LEAK: org B sees org A obligations'; end if;
  if (select count(*) from public.organizations) <> 1 then raise exception 'LEAK: org B sees org A'; end if;
end $$;
-- Admin B can't write into org A even knowing its id.
do $$ begin
  insert into public.members (org_id, id_number, full_name)
    values (current_setting('test.org_a')::uuid, 'x', 'x');
  raise exception 'LEAK: org B inserted into org A';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Member C sees only their own fine, and can't insert money rows.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  if (select count(*) from public.obligations) <> 1 then raise exception 'LEAK: member sees others'' obligations'; end if;
  if exists (select 1 from public.audit_log) then raise exception 'LEAK: member reads audit log'; end if;
  begin
    insert into public.expenses (org_id, semester_id, amount, description, date)
      select public.auth_org_id(), id, 100, 'x', current_date from public.semesters;
    raise exception 'LEAK: member inserted an expense';
  exception when insufficient_privilege then null;
  end;
  update public.profiles set role = 'admin' where id = auth.uid();
  if public.auth_role() <> 'member' then raise exception 'LEAK: member escalated own role'; end if;
end $$;
reset role;

-- ── phase 2 ──
-- Admin A appoints member C (0001) as officer for the active semester.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
insert into public.officer_terms (org_id, member_id, semester_id, position)
  select public.auth_org_id(), m.id, s.id, 'President'
  from public.members m, public.semesters s where m.id_number = '0001' and s.is_active;
reset role;

-- C is now an officer: can edit the roster, can't appoint officers or call link_member.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  if public.auth_role() <> 'officer' then raise exception 'officer role not derived from active term'; end if;
  insert into public.members (org_id, id_number, full_name) values (public.auth_org_id(), '0003', 'Test Member Three');
  begin
    insert into public.officer_terms (org_id, member_id, semester_id, position)
      select public.auth_org_id(), m.id, s.id, 'Auditor' from public.members m, public.semesters s
      where m.id_number = '0002' and s.is_active;
    raise exception 'LEAK: officer appointed an officer';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.link_member(auth.uid(), 'x@test.local');
    raise exception 'LEAK: link_member callable by users';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- A confirmed sign-up whose email is on the roster joins that org as that member.
update public.members set email = 'linkme@test.local'
  where id_number = '0002' and org_id = current_setting('test.org_a')::uuid;
insert into auth.users (id, email, email_confirmed_at)
  values ('00000000-0000-0000-0000-00000000000d', 'linkme@test.local', now());
do $$ begin
  if (select m.id_number from public.profiles p join public.members m on m.id = p.member_id
      where p.id = '00000000-0000-0000-0000-00000000000d') is distinct from '0002' then
    raise exception 'roster email did not link the new user';
  end if;
end $$;

-- ── phase 3 ──
-- Admin A takes ₱20 on member 0002's ₱25 fine; a further ₱10 would overpay and must fail.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
insert into public.payments (org_id, obligation_id, amount, type)
  select o.org_id, o.id, 20, 'payment' from public.obligations o join public.members m on m.id = o.member_id
  where m.id_number = '0002';
do $$ begin
  begin
    insert into public.payments (org_id, obligation_id, amount, type)
      select o.org_id, o.id, 10, 'payment' from public.obligations o join public.members m on m.id = o.member_id
      where m.id_number = '0002';
    raise exception 'LEAK: overpayment accepted';
  exception when raise_exception then
    if sqlerrm like 'LEAK%' then raise; end if;
  end;
end $$;
reset role;

-- Member D (linked to 0002) sees only their own balance, and org totals via finance_summary.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
do $$ begin
  if (select count(*) from public.obligation_balances) <> 1 then raise exception 'LEAK: member sees others'' balances'; end if;
  if (select remaining from public.obligation_balances) <> 5 then raise exception 'balance wrong: expected 5'; end if;
  if (public.finance_summary() ->> 'income')::numeric <> 20 then raise exception 'finance_summary income wrong'; end if;
end $$;
reset role;

-- ── phase 4 ──
-- Event requires Time Out. 0001 (officer) no scan, 0002 Time In only, 0003 full scan.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
insert into public.events (org_id, semester_id, name, date, officer_fine, member_fine, require_time_out)
  select public.auth_org_id(), id, 'Test Assembly', current_date, 50, 25, true from public.semesters where is_active;
insert into public.attendance (org_id, event_id, member_id, time_in, time_out, source)
  select e.org_id, e.id, m.id, now(), case when m.id_number = '0003' then now() end, 'manual'
  from public.events e, public.members m where e.name = 'Test Assembly' and m.id_number in ('0002', '0003');
do $$
declare v_event uuid := (select id from public.events where name = 'Test Assembly');
begin
  if public.generate_event_fines(v_event) <> 2 then raise exception 'expected 2 fines (0001 absent, 0002 no Time Out)'; end if;
  if (select o.amount from public.obligations o join public.members m on m.id = o.member_id
      where o.event_id = v_event and m.id_number = '0001') <> 50 then raise exception 'officer not fined at officer rate'; end if;
  begin
    perform public.generate_event_fines(v_event);
    raise exception 'LEAK: fines generated twice';
  exception when raise_exception then if sqlerrm like 'LEAK%' then raise; end if;
  end;
  begin
    insert into public.attendance (org_id, event_id, member_id, time_in, source)
      select org_id, v_event, id, now(), 'manual' from public.members where id_number = '0001';
    raise exception 'LEAK: attendance changed on a locked event';
  exception when raise_exception then if sqlerrm like 'LEAK%' then raise; end if;
  end;
end $$;
reset role;

-- Officer C can't undo; admin A can.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  perform public.undo_event_fines((select id from public.events where name = 'Test Assembly'));
  raise exception 'LEAK: officer undid fines';
exception when raise_exception then if sqlerrm like 'LEAK%' then raise; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$ begin
  if public.undo_event_fines((select id from public.events where name = 'Test Assembly')) <> 2 then
    raise exception 'undo did not delete the 2 unpaid fines';
  end if;
end $$;
reset role;

-- ── phase 6 ──
-- Admin A writes a draft, a published announcement, and a reminder; member D sees only the published one.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
insert into public.announcements (org_id, title, status) values
  (public.auth_org_id(), 'Draft notice', 'draft'),
  (public.auth_org_id(), 'Published notice', 'published');
insert into public.reminders (org_id, platform, caption, due_date) values (public.auth_org_id(), 'FB Page', 'x', current_date);
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
do $$ begin
  if (select count(*) from public.announcements) <> 1 then raise exception 'LEAK: member sees draft announcements'; end if;
  if exists (select 1 from public.reminders) then raise exception 'LEAK: member sees reminders'; end if;
end $$;
reset role;

-- ── phase 7 ──
-- Numbers auto-increment per year; members see approved ones only.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
insert into public.resolutions (org_id, series_year, title, status) values
  (public.auth_org_id(), 2026, 'A Resolution one', 'approved'),
  (public.auth_org_id(), 2026, 'A Resolution two', 'draft'),
  (public.auth_org_id(), 2027, 'A Resolution three', 'draft');
do $$ begin
  if (select array_agg(number order by title) from public.resolutions) <> array[1, 1, 2] then
    raise exception 'resolution numbering wrong: %', (select array_agg(number order by title) from public.resolutions);
  end if;
  begin
    update public.resolutions set number = 9 where title = 'A Resolution one';
    raise exception 'LEAK: resolution number changed';
  exception when raise_exception then if sqlerrm like 'LEAK%' then raise; end if;
  end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
do $$ begin
  if (select count(*) from public.resolutions) <> 1 then raise exception 'LEAK: member sees draft resolutions'; end if;
end $$;
reset role;

-- Member cards: D (0002) and C (0001) each get their own code, the same one every time; nobody can list
-- codes; admin A has no member record, so no card.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
select set_config('test.card_d', public.my_card_code(), true);
do $$ begin
  if current_setting('test.card_d') = '' or public.my_card_code() <> current_setting('test.card_d') then
    raise exception 'member card code missing or not stable';
  end if;
  begin
    if exists (select 1 from public.member_cards) then raise exception 'LEAK: member lists card codes'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
do $$ begin
  if public.my_card_code() = current_setting('test.card_d') then raise exception 'LEAK: two members share a card code'; end if;
  begin
    if exists (select 1 from public.member_cards) then raise exception 'LEAK: officer lists card codes'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
do $$ begin
  if public.my_card_code() is not null then raise exception 'admin without a member record got a card'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  perform public.my_card_code();
  raise exception 'LEAK: anon called my_card_code';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Door scanner: admin A scans D's card in and out; repeats are flagged; a made-up code is unknown; a plain
-- member, another council and anon can't scan; scans are saved as 'scan' and audited.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
insert into public.events (org_id, semester_id, name, date, officer_fine, member_fine, require_time_out)
  select public.auth_org_id(), id, 'Scan Test', current_date, 0, 0, true from public.semesters where is_active;
select set_config('test.scan_event', (select id::text from public.events where name = 'Scan Test'), true);
do $$
declare e uuid := current_setting('test.scan_event')::uuid; c text := current_setting('test.card_d');
begin
  if public.scan_card(e, c, true) ->> 'status' <> 'no_time_in' then raise exception 'Time Out before Time In not caught'; end if;
  if public.scan_card(e, c) ->> 'status' <> 'in' then raise exception 'scan in failed'; end if;
  if public.scan_card(e, c) ->> 'status' <> 'already_in' then raise exception 'double scan in not caught'; end if;
  if public.scan_card(e, c, true) ->> 'status' <> 'out' then raise exception 'scan out failed'; end if;
  if public.scan_card(e, c, true) ->> 'status' <> 'already_out' then raise exception 'double scan out not caught'; end if;
  if public.scan_card(e, 'not-a-real-code') ->> 'status' <> 'unknown' then raise exception 'made-up card accepted'; end if;
  if (select source from public.attendance where event_id = e) <> 'scan' then raise exception 'scan not saved as scan'; end if;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
do $$ begin
  perform public.scan_card(current_setting('test.scan_event')::uuid, current_setting('test.card_d'));
  raise exception 'LEAK: member scanned a card';
exception when insufficient_privilege then null;
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
do $$ begin
  perform public.scan_card(current_setting('test.scan_event')::uuid, current_setting('test.card_d'));
  raise exception 'LEAK: org B scanned into org A';
exception when raise_exception then if sqlerrm like 'LEAK%' then raise; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  perform public.scan_card(current_setting('test.scan_event')::uuid, current_setting('test.card_d'));
  raise exception 'LEAK: anon scanned a card';
exception when insufficient_privilege then null;
end $$;
reset role;
do $$ begin
  if not exists (select 1 from public.audit_log where table_name = 'attendance' and org_id = current_setting('test.org_a')::uuid
                 and after ->> 'source' = 'scan') then
    raise exception 'scan not in audit log';
  end if;
end $$;

-- Signed out: the council picker lists Org A, but the organizations table itself stays closed.
-- A receipt opens by its code (member 0002's ₱20), a made-up code shows nothing, and payments stay closed.
select set_config('test.receipt', (select receipt_code from public.payments
  where org_id = current_setting('test.org_a')::uuid and amount = 20), true);
set local role anon;
do $$
declare r jsonb := public.get_receipt(current_setting('test.receipt'));
begin
  if (r ->> 'total')::numeric is distinct from 20 or r #>> '{member,id_number}' is distinct from '0002' then
    raise exception 'receipt wrong: %', r;
  end if;
  if public.get_receipt('not-a-real-code') is not null then raise exception 'LEAK: made-up receipt code returned data'; end if;
  begin
    if exists (select 1 from public.payments) then raise exception 'LEAK: anon reads payments'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
do $$ begin
  if not exists (select 1 from public.list_councils() where id = current_setting('test.org_a')::uuid) then
    raise exception 'council picker does not list org A';
  end if;
  begin
    if (select count(*) from public.organizations) <> 0 then raise exception 'LEAK: anon reads organizations'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

do $$ begin raise notice 'RLS OK'; end $$;
rollback;
