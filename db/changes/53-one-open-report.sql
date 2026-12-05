-- Story #53: a student reports a listing.
-- Run once in Supabase (SQL Editor) by the Data Lead, after it was tested. Safe to run twice.

-- 1. A reason must have text, not only spaces.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'reports_reason_not_blank') then
    alter table public.reports
      add constraint reports_reason_not_blank check (btrim(reason) <> '');
  end if;
end $$;

-- 2. One open (unresolved) report per student per listing.
create unique index if not exists one_open_report_per_student
  on public.reports (listing_id, reporter_id)
  where resolved_at is null;
