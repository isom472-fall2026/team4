-- Story #59: the library admin removes a listing with a reason.
-- Run once in Supabase (SQL Editor) by the Data Lead, after it was tested. Safe to run twice.
-- One function does the three changes together, or none of them:
--   the listing's open requests become cancelled, the listing becomes removed,
--   and a moderation_log row records who removed it and why.
create or replace function public.remove_listing(p_listing_id bigint, p_reason text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_status text;
begin
  if not public.is_admin() then
    raise exception 'NOT_ADMIN: only library staff can remove a listing';
  end if;

  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'REASON_REQUIRED: a reason is needed to remove a listing';
  end if;

  select status into v_status
    from public.listings
   where listing_id = p_listing_id
   for update;

  if not found then
    raise exception 'LISTING_NOT_FOUND: no listing %', p_listing_id;
  end if;

  if v_status = 'removed' then
    raise exception 'LISTING_ALREADY_REMOVED: listing % is already removed', p_listing_id;
  end if;

  update public.exchange_requests
     set status = 'cancelled'
   where listing_id = p_listing_id
     and status in ('requested', 'accepted');

  update public.listings
     set status = 'removed'
   where listing_id = p_listing_id;

  insert into public.moderation_log (listing_id, admin_id, action, reason)
  values (p_listing_id, auth.uid(), 'removed', btrim(p_reason));
end;
$$;

revoke all on function public.remove_listing(bigint, text) from public, anon;
grant execute on function public.remove_listing(bigint, text) to authenticated;
