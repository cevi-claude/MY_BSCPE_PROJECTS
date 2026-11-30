-- Phase 2: derived officer role, admin-only officer/semester management, member account linking.

-- ───────────────────────── derived role ─────────────────────────
-- profiles.role stores only admin vs member. "officer" = holds a term in the org's active semester,
-- so officers change automatically when the active semester changes.
create or replace function public.auth_role() returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p.role = 'admin' then 'admin'
    when exists (
      select 1 from public.officer_terms t
      join public.semesters s on s.id = t.semester_id
      where t.member_id = p.member_id and s.is_active
    ) then 'officer'
    else 'member'
  end
  from public.profiles p where p.id = auth.uid()
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.auth_role() in ('admin', 'officer'), false)
$$;

-- ───────────────────────── admin-only: semesters, officer terms ─────────────────────────
-- Officers must not be able to appoint officers or flip the active semester.
do $$
declare t text;
begin
  foreach t in array array['semesters', 'officer_terms'] loop
    execute format('drop policy "staff insert" on public.%I', t);
    execute format('drop policy "staff update" on public.%I', t);
    execute format('create policy "admin insert" on public.%I for insert to authenticated
                    with check (org_id = public.auth_org_id() and public.auth_role() = ''admin'')', t);
    execute format('create policy "admin update" on public.%I for update to authenticated
                    using (org_id = public.auth_org_id() and public.auth_role() = ''admin'')
                    with check (org_id = public.auth_org_id())', t);
  end loop;
end $$;

-- Two statements so the one-active-semester unique index never sees two actives. Runs as the caller,
-- so RLS limits it to admins of their own org.
create function public.set_active_semester(p_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  update public.semesters set is_active = false
    where org_id = public.auth_org_id() and is_active and id <> p_id;
  update public.semesters set is_active = true
    where id = p_id and org_id = public.auth_org_id();
  if not found then raise exception 'semester not found or not allowed'; end if;
end $$;

-- ───────────────────────── member account linking ─────────────────────────
-- A confirmed user with no org whose email matches exactly one active roster entry joins that org as
-- that member. Runs when the user confirms, and when staff add/change a roster email.
create function public.link_member(p_user uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_member uuid; v_count int;
begin
  if p_email is null then return; end if;
  if (select org_id from public.profiles where id = p_user) is not null then return; end if;

  select count(*), min(org_id::text)::uuid, min(id::text)::uuid into v_count, v_org, v_member
    from public.members where lower(email) = lower(p_email) and active;
  if v_count <> 1 then return; end if; -- none, or ambiguous across rosters

  update public.profiles set org_id = v_org, member_id = v_member, role = 'member' where id = p_user;
end $$;

create function public.on_auth_user_link() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null then perform public.link_member(new.id, new.email); end if;
  return new;
end $$;

-- Name sorts after on_auth_user_created, so the profile exists when this fires.
create trigger on_auth_user_link after insert or update of email_confirmed_at, email on auth.users
  for each row execute function public.on_auth_user_link();

create function public.on_member_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is not null and new.active then
    perform public.link_member(u.id, u.email) from auth.users u
      where lower(u.email) = lower(new.email) and u.email_confirmed_at is not null;
  end if;
  return new;
end $$;

create trigger link_on_member_email after insert or update of email, active on public.members
  for each row execute function public.on_member_email();

-- link_member is security definer: callable by a user, it would let anyone join any org.
revoke execute on function public.link_member(uuid, text), public.on_auth_user_link(), public.on_member_email()
  from public, anon, authenticated;
revoke execute on function public.set_active_semester(uuid) from public, anon;
grant execute on function public.set_active_semester(uuid) to authenticated;
