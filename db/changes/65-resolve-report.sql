-- Story #65: the library admin resolves a report.
-- Run once in Supabase (SQL Editor) by the Data Lead, after it was tested. Safe to run twice.
-- One function does both changes together, or none of them:
--   reports.resolved_at is set, and a moderation_log row with action 'report_resolved' is added.
create or replace function public.resolve_report(p_report_id bigint)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_listing_id  bigint;
  v_reason      text;
  v_resolved_at timestamptz;
begin
  if not public.is_admin() then
    raise exception 'NOT_ADMIN: only library staff can resolve a report';
  end if;

  select listing_id, reason, resolved_at
    into v_listing_id, v_reason, v_resolved_at
    from public.reports
   where report_id = p_report_id
   for update;

  if not found then
    raise exception 'REPORT_NOT_FOUND: no report %', p_report_id;
  end if;

  if v_resolved_at is not null then
    raise exception 'REPORT_ALREADY_RESOLVED: report % is already resolved', p_report_id;
  end if;

  update public.reports
     set resolved_at = now()
   where report_id = p_report_id;

  insert into public.moderation_log (listing_id, admin_id, action, reason)
  values (v_listing_id, auth.uid(), 'report_resolved', 'Report ' || p_report_id || ': ' || v_reason);
end;
$$;

revoke all on function public.resolve_report(bigint) from public, anon;
grant execute on function public.resolve_report(bigint) to authenticated;

