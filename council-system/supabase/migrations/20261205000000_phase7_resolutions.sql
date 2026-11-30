-- Phase 7: resolutions. Number auto-increments per org per series year; number and year never change.

create function public.number_resolution() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.number <> old.number or new.series_year <> old.series_year then
      raise exception 'A resolution''s number and series year can''t be changed.';
    end if;
    return new;
  end if;
  -- Serialize numbering per org+year so two officers can't get the same number.
  perform pg_advisory_xact_lock(hashtext(new.org_id::text || ':' || new.series_year));
  select coalesce(max(number), 0) + 1 into new.number
    from public.resolutions where org_id = new.org_id and series_year = new.series_year;
  return new;
end $$;

-- BEFORE triggers run ahead of the NOT NULL check, so inserts omit number.
create trigger number_resolution before insert or update on public.resolutions
  for each row execute function public.number_resolution();

revoke execute on function public.number_resolution() from public, anon, authenticated;
