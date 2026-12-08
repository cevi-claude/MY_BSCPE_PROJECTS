-- Expense accountability: spending points to the resolution that approved it, and the Auditor
-- certifies it. Whoever recorded an expense can't certify it, and a certified expense is locked.

-- 1. Link to a resolution of the same org. Deleting the resolution only clears the link.
alter table public.resolutions add constraint resolutions_org_id_id_key unique (org_id, id);

alter table public.expenses
  add column resolution_id uuid,
  add column certified_by uuid references public.profiles on delete set null,
  add column certified_at timestamptz,
  add constraint expenses_resolution_fk foreign key (org_id, resolution_id)
    references public.resolutions (org_id, id) on delete set null (resolution_id);

-- 2. The Auditor: holds a position with "auditor" in its name this active semester.
-- ponytail: matched by name, like the financial report's signature lines; add an org setting if a council names it otherwise.
create function public.is_auditor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    join public.officer_terms t on t.member_id = p.member_id
    join public.semesters s on s.id = t.semester_id
    where p.id = auth.uid() and s.is_active and s.org_id = p.org_id and t.position ilike '%auditor%'
  )
$$;

-- 3. Guard: recorded_by (added in phase 3) is stamped on insert and never rewritten; certification changes only
-- through certify_expense(); certified rows can't be edited or deleted.
create function public.guard_expense() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.recorded_by := auth.uid();
    new.certified_by := null;
    new.certified_at := null;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.certified_at is not null then
      raise exception 'This expense is certified. An admin has to un-certify it before it can be deleted.';
    end if;
    return old;
  end if;
  new.recorded_by := old.recorded_by;
  if (new.certified_by, new.certified_at) is distinct from (old.certified_by, old.certified_at)
     and coalesce(current_setting('council.certifying', true), '') <> 'on' then
    raise exception 'Use Certify to change an expense''s certification.';
  end if;
  if old.certified_at is not null and new.certified_at is not null
     and (new.amount, new.description, new.date, new.receipt_path, new.resolution_id, new.semester_id)
         is distinct from (old.amount, old.description, old.date, old.receipt_path, old.resolution_id, old.semester_id) then
    raise exception 'This expense is certified. An admin has to un-certify it before it can be changed.';
  end if;
  return new;
end $$;

create trigger guard_expense before insert or update or delete on public.expenses
  for each row execute function public.guard_expense();

-- 4. Certify (Auditor, not the recorder) or un-certify (admin). The audit trigger logs both.
create function public.certify_expense(p_id uuid, p_certify boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e public.expenses;
begin
  select * into e from public.expenses where id = p_id and org_id = public.auth_org_id();
  if not found then raise exception 'Expense not found.'; end if;
  if p_certify then
    if not public.is_auditor() then raise exception 'Only the Auditor can certify expenses.'; end if;
    if e.recorded_by = auth.uid() then raise exception 'You recorded this expense, so another officer has to certify it.'; end if;
    if e.certified_at is not null then return; end if;
  elsif public.auth_role() <> 'admin' then
    raise exception 'Only an admin can un-certify an expense.';
  end if;
  perform set_config('council.certifying', 'on', true);
  update public.expenses
     set certified_by = case when p_certify then auth.uid() end,
         certified_at = case when p_certify then now() end
   where id = p_id;
  perform set_config('council.certifying', 'off', true);
end $$;

revoke execute on function public.is_auditor(), public.certify_expense(uuid, boolean) from public, anon;
grant execute on function public.is_auditor(), public.certify_expense(uuid, boolean) to authenticated;
