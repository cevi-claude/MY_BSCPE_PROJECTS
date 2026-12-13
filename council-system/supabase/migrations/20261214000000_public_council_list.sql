-- Council picker on the Join sign-up page: signed-out visitors need the list of councils.
-- Deliberately public (the security advisor's lint 0028 will flag it): it returns only what is
-- already printed on every report header, and the logos already live in a public bucket.
-- Fines, officer positions and everything else stay behind the organizations RLS policies.
create function public.list_councils()
returns table (id uuid, name text, short_name text, school_name text, address text, primary_logo_path text, brand_color text)
language sql stable security definer set search_path = ''
as $$
  select o.id, o.name, o.short_name, o.school_name, o.address, o.primary_logo_path, o.brand_color
  from public.organizations o
  order by o.school_name, o.name;
$$;

revoke execute on function public.list_councils() from public;
grant execute on function public.list_councils() to anon, authenticated;
