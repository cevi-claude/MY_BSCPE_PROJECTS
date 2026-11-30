-- RLS smoke test. Paste into the Supabase SQL editor and run. Everything rolls back.
-- Success = "RLS OK" notice. Any failure raises an exception naming the leak.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin-a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'admin-b@test.local'),
  ('00000000-0000-0000-0000-00000000000c', 'member-a@test.local');

-- Admin A creates org A with a semester, a member, and a fine.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
select public.create_org('Org A', 'A', 'Test School', null, null, '{President}', 50, 25);
insert into public.semesters (org_id, name, is_active) values (public.auth_org_id(), '1st Sem', true);
insert into public.members (org_id, id_number, full_name)
  values (public.auth_org_id(), '0001', 'Test Member One'), (public.auth_org_id(), '0002', 'Test Member Two');
insert into public.obligations (org_id, member_id, semester_id, type, amount)
  select public.auth_org_id(), m.id, s.id, 'fine', 25 from public.members m, public.semesters s;
reset role;

-- Link user C to member 0001 of org A as a plain member.
update public.profiles set org_id = (select id from public.organizations where short_name = 'A'),
  member_id = (select id from public.members where id_number = '0001')
  where id = '00000000-0000-0000-0000-00000000000c';
select set_config('test.org_a', (select id::text from public.organizations where short_name = 'A'), true);

do $$ begin
  if (select count(*) from public.audit_log where table_name = 'obligations') <> 2 then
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
update public.members set email = 'linkme@test.local' where id_number = '0002';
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

do $$ begin raise notice 'RLS OK'; end $$;
rollback;
