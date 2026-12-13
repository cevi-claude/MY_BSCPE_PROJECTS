-- QR member cards. Each member has one secret card code, shown as a QR on "My member card" and read by the
-- door scanner. Codes live in their own table with RLS on and no policies, so nobody can list them: members
-- is readable council-wide, and a classmate's code would let someone be scanned in for them.
create table public.member_cards (
  member_id uuid primary key,
  org_id uuid not null references public.organizations on delete cascade,
  code text not null unique default translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/', '-_'),
  created_at timestamptz not null default now(),
  foreign key (org_id, member_id) references public.members (org_id, id) on delete cascade
);
alter table public.member_cards enable row level security;

-- The signed-in person's own card code, made on first use. Null when the account isn't linked to a member.
create function public.my_card_code()
returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_member uuid := public.auth_member_id();
  v_code text;
begin
  if v_member is null then return null; end if;
  insert into public.member_cards (member_id, org_id)
    select m.id, m.org_id from public.members m where m.id = v_member
    on conflict (member_id) do nothing;
  select code into v_code from public.member_cards where member_id = v_member;
  return v_code;
end;
$$;

revoke execute on function public.my_card_code() from public, anon;
grant execute on function public.my_card_code() to authenticated;
