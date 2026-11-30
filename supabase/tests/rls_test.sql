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

do $$ begin raise notice 'RLS OK'; end $$;
rollback;
