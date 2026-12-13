-- Council picker shows the council's own logo (secondary, "department") and the school logo
-- (primary) in the school heading. Return type changes, so drop and re-create.
drop function public.list_councils();

create function public.list_councils()
returns table (id uuid, name text, short_name text, school_name text, address text,
  primary_logo_path text, secondary_logo_path text, brand_color text)
language sql stable security definer set search_path = ''
as $$
  select o.id, o.name, o.short_name, o.school_name, o.address,
    o.primary_logo_path, o.secondary_logo_path, o.brand_color
  from public.organizations o
  order by o.school_name, o.name;
$$;

revoke execute on function public.list_councils() from public;
grant execute on function public.list_councils() to anon, authenticated;
