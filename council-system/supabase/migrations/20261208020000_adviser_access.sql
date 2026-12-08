-- Adviser: a read-only account that sees what officers see and changes nothing.
-- Admins invite advisers (and other admins) by email, and set roles in Settings → Access.

-- 1. The role.
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'adviser', 'officer', 'member'));

create or replace function public.auth_role() returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p.role = 'admin' then 'admin'
    when p.role = 'adviser' then 'adviser'
    when exists (
      select 1 from public.officer_terms t
      join public.semesters s on s.id = t.semester_id
      where t.member_id = p.member_id and s.is_active
    ) then 'officer'
    else 'member'
  end
  from public.profiles p where p.id = auth.uid()
$$;

-- 2. Reading everything officers read. Writes keep using is_staff() (admin, officer), so advisers can't change data.
create function public.can_view_all() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.auth_role() in ('admin', 'officer', 'adviser'), false)
$$;

alter policy "read announcements" on public.announcements using (org_id = public.auth_org_id() and (public.can_view_all() or status = 'published'));
alter policy "staff read audit" on public.audit_log using (org_id = public.auth_org_id() and public.can_view_all());
alter policy "read obligations" on public.obligations using (org_id = public.auth_org_id() and (public.can_view_all() or member_id = public.auth_member_id()));
alter policy "read payments" on public.payments using (org_id = public.auth_org_id() and (public.can_view_all() or member_id = public.auth_member_id()));
alter policy "read self and org" on public.profiles using (id = auth.uid() or (org_id = public.auth_org_id() and public.can_view_all()));
alter policy "read resolutions" on public.resolutions using (org_id = public.auth_org_id() and (public.can_view_all() or status = 'approved'));

-- 3. Invites: an email that joins this org as adviser or admin when it signs up (or right away if it already has).
create table public.org_invites (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  email text not null check (email = lower(trim(email)) and email like '%@%'),
  role text not null check (role in ('admin', 'adviser')),
  unique (org_id, email)
);
alter table public.org_invites enable row level security;
grant select, insert, delete on public.org_invites to authenticated; -- RLS below decides who
create policy "admin manages invites" on public.org_invites to authenticated
  using (org_id = public.auth_org_id() and public.auth_role() = 'admin')
  with check (org_id = public.auth_org_id() and public.auth_role() = 'admin');

-- Roster match first (students), then an invite. Used invites are deleted.
create or replace function public.link_member(p_user uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_member uuid; v_count int; v_invite public.org_invites;
begin
  if p_email is null then return; end if;
  if (select org_id from public.profiles where id = p_user) is not null then return; end if;

  select count(*), min(org_id::text)::uuid, min(id::text)::uuid into v_count, v_org, v_member
    from public.members where lower(email) = lower(p_email) and active;
  if v_count = 1 then
    update public.profiles set org_id = v_org, member_id = v_member, role = 'member' where id = p_user;
    return;
  end if;

  select * into v_invite from public.org_invites where email = lower(trim(p_email)) order by created_at limit 1;
  if found then
    update public.profiles set org_id = v_invite.org_id, role = v_invite.role where id = p_user;
    delete from public.org_invites where id = v_invite.id;
  end if;
end $$;

-- Inviting someone who already confirmed an account (and has no org) links them now.
create function public.on_org_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  select id into v_user from auth.users where lower(email) = new.email and email_confirmed_at is not null;
  if v_user is not null then perform public.link_member(v_user, new.email); end if;
  return null;
end $$;
create trigger on_org_invite after insert on public.org_invites
  for each row execute function public.on_org_invite();

-- 4. Who has access, with emails (auth.users isn't readable from the app). Admin only.
create function public.org_people()
returns table (id uuid, full_name text, email text, role text, app_role text, member_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, u.email::text, p.role,
    case
      when p.role in ('admin', 'adviser') then p.role
      when exists (select 1 from public.officer_terms t join public.semesters s on s.id = t.semester_id
                   where t.member_id = p.member_id and s.is_active) then 'officer'
      else 'member'
    end,
    m.full_name
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.members m on m.id = p.member_id
  where p.org_id = public.auth_org_id() and public.auth_role() = 'admin'
  order by p.role = 'admin' desc, p.role = 'adviser' desc, coalesce(m.full_name, p.full_name, u.email)
$$;

-- 5. Never leave a council without an admin.
create function public.keep_an_admin() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.role = 'admin' and old.org_id is not null and (new.role <> 'admin' or new.org_id is distinct from old.org_id)
     and not exists (select 1 from public.profiles where org_id = old.org_id and role = 'admin' and id <> old.id) then
    raise exception 'This is the only admin. Make someone else an admin first.';
  end if;
  return new;
end $$;
create trigger keep_an_admin before update of role, org_id on public.profiles
  for each row execute function public.keep_an_admin();

revoke execute on function public.can_view_all(), public.org_people() from public, anon;
grant execute on function public.can_view_all(), public.org_people() to authenticated;
revoke execute on function public.on_org_invite(), public.keep_an_admin() from public, anon, authenticated;
