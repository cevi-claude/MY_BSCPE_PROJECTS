-- Security advisor (lint 0028): signed-out visitors could call these SECURITY DEFINER functions over
-- /rest/v1/rpc. They returned nothing useful without a session, but they shouldn't be callable at all.
-- RLS policies are all "to authenticated", so only that role needs EXECUTE.
-- Revoking from PUBLIC also drops authenticated's implicit grant, so grant it back explicitly.
revoke execute on function
  public.auth_org_id(),
  public.auth_role(),
  public.auth_member_id(),
  public.is_staff(),
  public.create_org(text, text, text, text, text, text[], numeric, numeric)
from public, anon;

grant execute on function
  public.auth_org_id(),
  public.auth_role(),
  public.auth_member_id(),
  public.is_staff(),
  public.create_org(text, text, text, text, text, text[], numeric, numeric)
to authenticated;
