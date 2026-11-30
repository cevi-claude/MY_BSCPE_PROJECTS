-- Phase 3: finance. Recorded-by columns, payment rules, balances view, dashboard summary.

-- ───────────────────────── columns ─────────────────────────
alter table public.obligations add column recorded_by uuid references public.profiles default auth.uid();
alter table public.expenses add column recorded_by uuid references public.profiles default auth.uid();
alter table public.payments alter column received_by set default auth.uid();
alter table public.payments add column description text;
alter table public.payments add column semester_id uuid;
alter table public.payments add foreign key (org_id, semester_id) references public.semesters (org_id, id);

-- ───────────────────────── payment rules ─────────────────────────
-- A payment against an obligation inherits its member and semester, and can never push the total paid
-- past the amount owed. The row lock serializes two officers paying the same obligation at once.
create function public.check_payment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_member uuid; v_semester uuid; v_amount numeric; v_paid numeric;
begin
  if new.obligation_id is null then return new; end if;

  select member_id, semester_id, amount into v_member, v_semester, v_amount
    from public.obligations where id = new.obligation_id for update;
  new.member_id := v_member;
  new.semester_id := v_semester;

  select coalesce(sum(amount), 0) into v_paid
    from public.payments where obligation_id = new.obligation_id and id <> new.id;
  if v_paid + new.amount > v_amount then
    raise exception 'Payment of ₱% is more than the remaining balance of ₱%.', new.amount, v_amount - v_paid;
  end if;
  return new;
end $$;

create trigger check_payment before insert or update on public.payments
  for each row execute function public.check_payment();

create function public.check_obligation_amount() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.amount < (select coalesce(sum(amount), 0) from public.payments where obligation_id = new.id) then
    raise exception 'The amount can''t be less than what has already been paid.';
  end if;
  return new;
end $$;

create trigger check_obligation_amount before update of amount on public.obligations
  for each row execute function public.check_obligation_amount();

-- ───────────────────────── balances ─────────────────────────
-- Runs as the caller, so members see only their own obligations (and payments).
create view public.obligation_balances with (security_invoker = true) as
  select o.*, coalesce(p.paid, 0)::numeric(12,2) as paid, (o.amount - coalesce(p.paid, 0))::numeric(12,2) as remaining
  from public.obligations o
  left join (select obligation_id, sum(amount) as paid from public.payments group by obligation_id) p
    on p.obligation_id = o.id;

-- Org-wide totals for the dashboard. Security definer so members get the aggregate numbers without
-- row access to other members' money. Scoped to the caller's org.
create function public.finance_summary(p_semester uuid default null) returns json
language sql stable security definer set search_path = '' as $$
  with
  pay as (
    select p.amount, coalesce(o.type, 'contribution') as category
    from public.payments p left join public.obligations o on o.id = p.obligation_id
    where p.org_id = public.auth_org_id() and (p_semester is null or p.semester_id = p_semester)
  ),
  obl as (
    select o.type, o.amount - coalesce((select sum(amount) from public.payments where obligation_id = o.id), 0) as remaining
    from public.obligations o
    where o.org_id = public.auth_org_id() and (p_semester is null or o.semester_id = p_semester)
  ),
  exp as (
    select amount from public.expenses
    where org_id = public.auth_org_id() and (p_semester is null or semester_id = p_semester)
  )
  select json_build_object(
    'income', (select coalesce(sum(amount), 0) from pay),
    'expenses', (select coalesce(sum(amount), 0) from exp),
    'income_by_category', (select coalesce(json_object_agg(category, total), '{}') from
                            (select category, sum(amount) as total from pay group by category) x),
    'unpaid_by_type', (select coalesce(json_object_agg(type, total), '{}') from
                        (select type, sum(remaining) as total from obl group by type having sum(remaining) > 0) y)
  )
$$;

revoke all on public.obligation_balances from anon;
grant select on public.obligation_balances to authenticated;
revoke execute on function public.check_payment(), public.check_obligation_amount() from public, anon, authenticated;
revoke execute on function public.finance_summary(uuid) from public, anon;
grant execute on function public.finance_summary(uuid) to authenticated;
