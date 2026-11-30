-- Council System: initial schema, RLS, audit triggers, storage buckets.
-- Run once in the Supabase SQL editor (or `supabase db push`).

-- ───────────────────────── organizations & profiles ─────────────────────────

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  short_name text not null,
  school_name text not null,
  address text,
  primary_logo_path text,
  secondary_logo_path text,
  brand_color text not null default '#1a3a7a' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  default_officer_fine numeric(12,2) not null default 0 check (default_officer_fine >= 0),
  default_member_fine numeric(12,2) not null default 0 check (default_member_fine >= 0),
  officer_positions text[] not null default '{}'
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  org_id uuid references public.organizations on delete set null,
  full_name text,
  role text not null default 'member' check (role in ('admin', 'officer', 'member')),
  member_id uuid
);

-- Every new auth user gets a profile with no org. The setup wizard (create_org) or an admin invite assigns one.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS helpers. security definer so policies on profiles don't recurse.
create function public.auth_org_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = auth.uid()
$$;

create function public.auth_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

create function public.auth_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select member_id from public.profiles where id = auth.uid()
$$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select role in ('admin', 'officer') from public.profiles where id = auth.uid()), false)
$$;

-- ───────────────────────── org data ─────────────────────────
-- Child rows reference parents by (org_id, id) so a row can never point into another org.

create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  name text not null,
  start_date date,
  end_date date,
  is_active boolean not null default false,
  unique (org_id, id)
);
create unique index semesters_one_active on public.semesters (org_id) where is_active;

create table public.members (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  id_number text not null,
  full_name text not null,
  section text,
  year_level text,
  email text,
  active boolean not null default true,
  unique (org_id, id_number),
  unique (org_id, id)
);

alter table public.profiles
  add foreign key (org_id, member_id) references public.members (org_id, id) on delete set null (member_id);

create table public.officer_terms (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  member_id uuid not null,
  semester_id uuid not null,
  position text not null,
  unique (member_id, semester_id),
  foreign key (org_id, member_id) references public.members (org_id, id) on delete cascade,
  foreign key (org_id, semester_id) references public.semesters (org_id, id) on delete cascade
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  semester_id uuid not null,
  name text not null,
  date date not null,
  venue text,
  description text,
  officer_fine numeric(12,2) not null default 0 check (officer_fine >= 0),
  member_fine numeric(12,2) not null default 0 check (member_fine >= 0),
  require_time_out boolean not null default false,
  fines_generated boolean not null default false,
  locked boolean not null default false,
  unique (org_id, id),
  foreign key (org_id, semester_id) references public.semesters (org_id, id)
);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  event_id uuid not null,
  member_id uuid not null,
  time_in timestamptz,
  time_out timestamptz,
  source text not null check (source in ('csv', 'manual')),
  raw_name text,
  unique (event_id, member_id),
  foreign key (org_id, event_id) references public.events (org_id, id) on delete cascade,
  foreign key (org_id, member_id) references public.members (org_id, id) on delete cascade
);

-- Obligations: what a member owes. Fines from an event carry event_id and cascade with it.
create table public.obligations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  member_id uuid not null,
  semester_id uuid not null,
  type text not null check (type in ('fine', 'due', 'collectible')),
  amount numeric(12,2) not null check (amount > 0),
  description text,
  event_id uuid,
  due_date date,
  unique (org_id, id),
  foreign key (org_id, member_id) references public.members (org_id, id),
  foreign key (org_id, semester_id) references public.semesters (org_id, id),
  foreign key (org_id, event_id) references public.events (org_id, id) on delete cascade
);
create index obligations_event on public.obligations (event_id);
create index obligations_member on public.obligations (member_id);

-- Payments: money in. Settles an obligation, or a plain contribution.
-- restrict: a paid obligation (and so its event) can't be deleted out from under its payment.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  obligation_id uuid,
  member_id uuid,
  amount numeric(12,2) not null check (amount > 0),
  paid_at timestamptz not null default now(),
  received_by uuid references public.profiles,
  type text not null check (type in ('payment', 'contribution')),
  check (type = 'contribution' or obligation_id is not null),
  foreign key (org_id, obligation_id) references public.obligations (org_id, id) on delete restrict,
  foreign key (org_id, member_id) references public.members (org_id, id)
);
create index payments_obligation on public.payments (obligation_id);
create index payments_member on public.payments (member_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  semester_id uuid not null,
  amount numeric(12,2) not null check (amount > 0),
  description text not null,
  date date not null,
  receipt_path text,
  foreign key (org_id, semester_id) references public.semesters (org_id, id)
);

create table public.resolutions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  number int not null,
  series_year int not null,
  title text not null,
  whereas jsonb not null default '[]',
  resolved jsonb not null default '[]',
  approved_date date,
  place text,
  status text not null default 'draft' check (status in ('draft', 'approved', 'archived')),
  signatories jsonb not null default '[]',
  unique (org_id, series_year, number)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  title text not null,
  body text not null default '',
  event_id uuid,
  status text not null default 'draft' check (status in ('draft', 'published')),
  unique (org_id, id),
  foreign key (org_id, event_id) references public.events (org_id, id) on delete set null (event_id)
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null references public.organizations on delete cascade,
  event_id uuid,
  announcement_id uuid,
  platform text not null,
  caption text not null default '',
  due_date date not null,
  status text not null default 'pending' check (status in ('pending', 'posted', 'skipped')),
  posted_by uuid references public.profiles,
  posted_at timestamptz,
  foreign key (org_id, event_id) references public.events (org_id, id) on delete cascade,
  foreign key (org_id, announcement_id) references public.announcements (org_id, id) on delete cascade
);

-- No FK on org_id: the log outlives deleted rows, and cascading deletes still write audit rows.
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  org_id uuid not null,
  actor_id uuid,
  action text not null,
  table_name text not null,
  record_id uuid,
  before jsonb,
  after jsonb
);
create index audit_log_org_time on public.audit_log (org_id, created_at desc);

-- ───────────────────────── audit trigger ─────────────────────────
-- Done in the DB so no write path can skip it.

create function public.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_log (org_id, actor_id, action, table_name, record_id, before, after)
  values (
    coalesce(new.org_id, old.org_id),
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    coalesce(new.id, old.id),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['events', 'attendance', 'obligations', 'payments', 'expenses', 'resolutions'] loop
    execute format('create trigger audit after insert or update or delete on public.%I
                    for each row execute function public.write_audit()', t);
  end loop;
end $$;

-- ───────────────────────── setup wizard RPC ─────────────────────────

create function public.create_org(
  p_name text, p_short_name text, p_school_name text, p_address text,
  p_brand_color text, p_officer_positions text[],
  p_officer_fine numeric, p_member_fine numeric
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if (select org_id from public.profiles where id = auth.uid()) is not null then
    raise exception 'already in an organization';
  end if;

  insert into public.organizations (name, short_name, school_name, address, brand_color,
                                    officer_positions, default_officer_fine, default_member_fine)
  values (p_name, p_short_name, p_school_name, p_address, coalesce(p_brand_color, '#1a3a7a'),
          coalesce(p_officer_positions, '{}'), coalesce(p_officer_fine, 0), coalesce(p_member_fine, 0))
  returning id into v_org;

  update public.profiles set org_id = v_org, role = 'admin' where id = auth.uid();
  return v_org;
end $$;

-- ───────────────────────── RLS ─────────────────────────

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;

create policy "read own org" on public.organizations for select to authenticated
  using (id = public.auth_org_id());
create policy "admin updates org" on public.organizations for update to authenticated
  using (id = public.auth_org_id() and public.auth_role() = 'admin')
  with check (id = public.auth_org_id());
-- No insert policy: orgs are created through create_org().

create policy "read self and org" on public.profiles for select to authenticated
  using (id = auth.uid() or (org_id = public.auth_org_id() and public.is_staff()));
create policy "admin manages org profiles" on public.profiles for update to authenticated
  using (org_id = public.auth_org_id() and public.auth_role() = 'admin')
  with check (org_id = public.auth_org_id());

-- Standard org tables: everyone in the org reads, officers/admins write, only admins delete.
do $$
declare t text;
begin
  foreach t in array array['semesters', 'members', 'officer_terms', 'events', 'attendance',
                           'obligations', 'payments', 'expenses', 'resolutions',
                           'announcements', 'reminders'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "staff insert" on public.%I for insert to authenticated
                    with check (org_id = public.auth_org_id() and public.is_staff())', t);
    execute format('create policy "staff update" on public.%I for update to authenticated
                    using (org_id = public.auth_org_id() and public.is_staff())
                    with check (org_id = public.auth_org_id())', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated
                    using (org_id = public.auth_org_id() and public.auth_role() = ''admin'')', t);
    if t not in ('obligations', 'payments', 'resolutions') then
      execute format('create policy "org read" on public.%I for select to authenticated
                      using (org_id = public.auth_org_id())', t);
    end if;
  end loop;
end $$;

-- Members see only their own money; staff see the whole org.
create policy "read obligations" on public.obligations for select to authenticated
  using (org_id = public.auth_org_id() and (public.is_staff() or member_id = public.auth_member_id()));
create policy "read payments" on public.payments for select to authenticated
  using (org_id = public.auth_org_id() and (public.is_staff() or member_id = public.auth_member_id()));
-- Members see approved resolutions only.
create policy "read resolutions" on public.resolutions for select to authenticated
  using (org_id = public.auth_org_id() and (public.is_staff() or status = 'approved'));

-- Audit log: staff read, nobody writes directly (trigger is security definer).
alter table public.audit_log enable row level security;
create policy "staff read audit" on public.audit_log for select to authenticated
  using (org_id = public.auth_org_id() and public.is_staff());

-- Explicit grants (newer Supabase projects don't auto-expose public tables). RLS still applies.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.audit_log from authenticated;
revoke execute on function public.write_audit(), public.handle_new_user() from public, anon, authenticated;
grant execute on function public.create_org(text, text, text, text, text, text[], numeric, numeric) to authenticated;

-- ───────────────────────── storage ─────────────────────────
-- Object paths start with the org id: <org_id>/<file>.

insert into storage.buckets (id, name, public) values
  ('logos', 'logos', true),
  ('receipts', 'receipts', false),
  ('attendance-uploads', 'attendance-uploads', false),
  ('resolutions', 'resolutions', false)
on conflict (id) do nothing;

create policy "org reads own files" on storage.objects for select to authenticated
  using (bucket_id in ('logos', 'receipts', 'attendance-uploads', 'resolutions')
         and (storage.foldername(name))[1] = public.auth_org_id()::text);
create policy "staff uploads org files" on storage.objects for insert to authenticated
  with check (bucket_id in ('logos', 'receipts', 'attendance-uploads', 'resolutions')
              and (storage.foldername(name))[1] = public.auth_org_id()::text
              and public.is_staff());
create policy "staff updates org files" on storage.objects for update to authenticated
  using (bucket_id in ('logos', 'receipts', 'attendance-uploads', 'resolutions')
         and (storage.foldername(name))[1] = public.auth_org_id()::text
         and public.is_staff());
create policy "admin deletes org files" on storage.objects for delete to authenticated
  using (bucket_id in ('logos', 'receipts', 'attendance-uploads', 'resolutions')
         and (storage.foldername(name))[1] = public.auth_org_id()::text
         and public.auth_role() = 'admin');
