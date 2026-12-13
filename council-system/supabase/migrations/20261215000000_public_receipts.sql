-- Public e-receipt links (/r/{code}): a student can open and share their receipt without signing in.

-- Every payment gets an unguessable code (72 random bits, URL-safe). Adding the column with a volatile default
-- fills existing rows one by one in a table rewrite: no UPDATE, so no payment trigger or audit row fires.
alter table public.payments
  add column receipt_code text not null unique
  default translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', '-_');

-- The receipt behind a code. One OR can cover several charges paid together; those rows are inserted in one
-- statement, so they share created_at, member and collector. Any code of the batch shows the whole receipt.
-- Callable signed out, and returns only that receipt: the payments table itself stays closed to anon.
create function public.get_receipt(p_code text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  with p as (select * from public.payments where receipt_code = p_code),
  lines as (
    select s.* from public.payments s, p
    where s.org_id = p.org_id and s.created_at = p.created_at and s.type = p.type
      and s.member_id is not distinct from p.member_id
      and s.received_by is not distinct from p.received_by
      and (p.type = 'payment' or s.id = p.id)
  )
  select jsonb_build_object(
    'code', p.receipt_code,
    'receipt_no', p.receipt_no,
    'paid_at', p.paid_at,
    'type', p.type,
    'org', jsonb_build_object(
      'name', o.name, 'short_name', o.short_name, 'school_name', o.school_name, 'address', o.address,
      'primary_logo_path', o.primary_logo_path, 'secondary_logo_path', o.secondary_logo_path, 'brand_color', o.brand_color),
    'member', case when m.id is null then null
      else jsonb_build_object('full_name', m.full_name, 'id_number', m.id_number) end,
    'received_by', coalesce(rm.full_name, r.full_name),
    'lines', (
      select jsonb_agg(jsonb_build_object('label', coalesce(ob.description, s.description), 'type', coalesce(ob.type, s.type), 'amount', s.amount)
        order by ob.created_at nulls last, s.id)
      from lines s left join public.obligations ob on ob.id = s.obligation_id),
    'total', (select sum(amount) from lines)
  )
  from p
  join public.organizations o on o.id = p.org_id
  left join public.members m on m.id = p.member_id
  left join public.profiles r on r.id = p.received_by
  left join public.members rm on rm.id = r.member_id;
$$;

revoke execute on function public.get_receipt(text) from public;
grant execute on function public.get_receipt(text) to anon, authenticated;
