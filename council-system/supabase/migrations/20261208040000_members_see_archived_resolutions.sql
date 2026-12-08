-- Archived resolutions stay on the public record: members can read them, not just approved ones. Drafts stay staff-only.
alter policy "read resolutions" on public.resolutions
  using (org_id = public.auth_org_id() and (public.can_view_all() or status in ('approved', 'archived')));
