-- Story #62: the library admin restores a listing that the library removed.
-- Run once in Supabase (SQL Editor) by the Data Lead, after it was tested. Safe to run twice.
-- A listing can be restored only if its status is 'removed' AND the library removed it:
-- its latest 'removed' or 'restored' row in moderation_log is 'removed'.
-- A listing the seller withdrew has no such row, so it cannot be restored.
create or replace function public.restore_listing(p_listing_id bigint)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_status      text;
  v_last_action text;
begin
  if not public.is_admin() then
    raise exception 'NOT_ADMIN: only library staff can restore a listing';
  end if;

  select status into v_status
    from public.listings
   where listing_id = p_listing_id
   for update;

  if not found then
    raise exception 'LISTING_NOT_FOUND: no listing %', p_listing_id;
  end if;

  select action into v_last_action
    from public.moderation_log
   where listing_id = p_listing_id
     and action in ('removed', 'restored')
   order by created_at desc, log_id desc
   limit 1;

  if v_status <> 'removed' or v_last_action is distinct from 'removed' then
    raise exception 'RESTORE_NOT_ALLOWED: listing % was not removed by the library', p_listing_id;
  end if;

  update public.listings
     set status = 'available'
   where listing_id = p_listing_id;

  insert into public.moderation_log (listing_id, admin_id, action)
  values (p_listing_id, auth.uid(), 'restored');
end;
$$;

revoke all on function public.restore_listing(bigint) from public, anon;
grant execute on function public.restore_listing(bigint) to authenticated;

