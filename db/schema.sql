-- =====================================================================
-- Campus Textbook Exchange System — database schema (Supabase / Postgres)
-- Column names match the acceptance criteria in the story issues. Change both together,
-- and only through a pull request the Data Lead and the story owners read.
--
-- Run once in Supabase: SQL Editor → New query → paste → Run.
-- Keys:  PK = primary key, FK = foreign key (marked in comments).
-- Security: row-level security (RLS) is enabled on EVERY table.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

-- profiles: one row per user, created automatically at sign-up (see section 2)
create table public.profiles (
  id          uuid primary key                                  -- PK, FK → auth.users.id
              references auth.users (id) on delete cascade,
  full_name   text not null,
  student_id  text not null unique,
  email       text not null unique,
  role        text not null default 'student'
              check (role in ('student', 'admin')),
  created_at  timestamptz not null default now()
);

-- courses: maintained by library staff
create table public.courses (
  course_code   text primary key,                               -- PK, e.g. 'ACC 101'
  course_title  text not null,
  department    text not null
);

-- syllabus_books: the approved textbook (edition + ISBN) for each course
create table public.syllabus_books (
  syllabus_book_id  bigint generated always as identity primary key,   -- PK
  course_code       text not null
                    references public.courses (course_code) on update cascade,  -- FK → courses
  isbn              text not null check (isbn ~ '^([0-9]{9}[0-9X]|[0-9]{13})$'),
  title             text not null,
  author            text,
  approved_edition  text not null,
  list_price_kwd    numeric(8,3) check (list_price_kwd >= 0),  -- price of a new copy
  semester          text not null,                               -- e.g. 'Fall 2026'
  is_active         boolean not null default true,
  unique (course_code, isbn, semester)
);

-- listings: a student's used textbook offered for sale or swap
create table public.listings (
  listing_id        bigint generated always as identity primary key,   -- PK
  seller_id         uuid not null
                    references public.profiles (id) on delete cascade, -- FK → profiles
  syllabus_book_id  bigint
                    references public.syllabus_books (syllabus_book_id), -- FK → syllabus_books (set by the edition check)
  course_code       text not null
                    references public.courses (course_code) on update cascade, -- FK → courses
  isbn              text not null,
  condition         text not null check (condition in ('like_new', 'good', 'fair')),
  trade_type        text not null check (trade_type in ('sell', 'swap', 'either')),
  price_kwd         numeric(8,3) check (price_kwd >= 0),
  notes             text,
  status            text not null default 'available'
                    check (status in ('available', 'reserved', 'exchanged', 'removed')),
  edition_verified  boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  -- a price is required unless the book is offered as a swap only
  check (trade_type = 'swap' or price_kwd is not null)
);

-- campus_locations: approved on-campus handoff points
create table public.campus_locations (
  location_id  bigint generated always as identity primary key,  -- PK
  name         text not null,
  building     text,
  is_active    boolean not null default true
);

-- exchange_requests: a buyer's request for a listing, and the handoff that follows
create table public.exchange_requests (
  request_id     bigint generated always as identity primary key,  -- PK
  listing_id     bigint not null
                 references public.listings (listing_id) on delete cascade,   -- FK → listings
  buyer_id       uuid not null
                 references public.profiles (id) on delete cascade,          -- FK → profiles
  location_id    bigint not null
                 references public.campus_locations (location_id),            -- FK → campus_locations
  proposed_time  timestamptz not null,
  message        text,
  status         text not null default 'requested'
                 check (status in ('requested', 'accepted', 'declined', 'cancelled', 'completed')),
  created_at     timestamptz not null default now(),
  responded_at   timestamptz,
  completed_at   timestamptz
);

-- reports: a student flags a listing for the library to check
create table public.reports (
  report_id    bigint generated always as identity primary key,  -- PK
  listing_id   bigint not null
               references public.listings (listing_id) on delete cascade,  -- FK → listings
  reporter_id  uuid not null
               references public.profiles (id) on delete cascade,         -- FK → profiles
  reason       text not null,
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz
);

-- moderation_log: every action library staff take on a listing
create table public.moderation_log (
  log_id      bigint generated always as identity primary key,   -- PK
  listing_id  bigint not null
              references public.listings (listing_id) on delete cascade,  -- FK → listings
  admin_id    uuid not null
              references public.profiles (id),                            -- FK → profiles
  action      text not null check (action in ('removed', 'restored', 'report_resolved')),
  reason      text,
  created_at  timestamptz not null default now()
);


-- One open request per buyer per listing (story: One open request per buyer per book)
create unique index one_open_request_per_buyer
  on public.exchange_requests (listing_id, buyer_id)
  where status in ('requested', 'accepted');

-- One unresolved report per student per listing (story: Student reports a listing)
create unique index one_open_report_per_student
  on public.reports (listing_id, reporter_id)
  where resolved_at is null;

-- Indexes on the columns used most for search and joins
create index on public.listings (course_code);
create index on public.listings (isbn);
create index on public.listings (seller_id);
create index on public.listings (status);
create index on public.syllabus_books (course_code);
create index on public.exchange_requests (listing_id);
create index on public.exchange_requests (buyer_id);
create index on public.reports (listing_id);
create index on public.moderation_log (listing_id);


-- ---------------------------------------------------------------------
-- 2. HELPERS
-- ---------------------------------------------------------------------

-- Create a profiles row whenever someone signs up.
-- The sign-up form must send full_name and student_id as user metadata:
--   supabase.auth.signUp({ email, password,
--     options: { data: { full_name, student_id } } })
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  -- Restrict sign-up to Kuwait University domain (@ku.edu.kw and subdomains)
  if new.email !~* '^[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)*ku\.edu\.kw$' then
    raise exception 'Registration is restricted to university email addresses (@ku.edu.kw).';
  end if;

  if exists (select 1 from public.profiles where student_id = (new.raw_user_meta_data ->> 'student_id')) then
    raise exception 'This student ID is already registered.';
  end if;

  if exists (select 1 from public.profiles where email = new.email) then
    raise exception 'This email is already registered.';
  end if;

  insert into public.profiles (id, full_name, student_id, email)
  values (new.id,
          new.raw_user_meta_data ->> 'full_name',
          new.raw_user_meta_data ->> 'student_id',
          new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep listings.updated_at current
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger listings_touch_updated_at
  before update on public.listings
  for each row execute function public.touch_updated_at();

-- Is the current user library staff?
-- (security definer so policies can call it without RLS recursion)
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'admin');
$$;

-- Does the current user own this listing?
create or replace function public.is_listing_seller(p_listing_id bigint)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.listings
                 where listing_id = p_listing_id and seller_id = auth.uid());
$$;

-- Has the current user requested this listing?
create or replace function public.has_requested(p_listing_id bigint)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.exchange_requests
                 where listing_id = p_listing_id and buyer_id = auth.uid());
$$;

-- Public names only: lets students see a seller's or buyer's full_name
-- without exposing their email or student_id.
create view public.profile_names as
  select id, full_name from public.profiles;

grant select on public.profile_names to authenticated;
revoke all on public.profile_names from anon;


-- ---------------------------------------------------------------------
-- 3. ROW-LEVEL SECURITY — enabled on every table
-- ---------------------------------------------------------------------

alter table public.profiles          enable row level security;
alter table public.courses           enable row level security;
alter table public.syllabus_books    enable row level security;
alter table public.listings          enable row level security;
alter table public.campus_locations  enable row level security;
alter table public.exchange_requests enable row level security;
alter table public.reports           enable row level security;
alter table public.moderation_log    enable row level security;

-- No policy is written for the anon role, so visitors who are not
-- logged in can read or change nothing.

-- profiles ------------------------------------------------------------
create policy "profiles: read own row, admin reads all"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "profiles: update own row"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Students may change only their name and student ID — never their role
-- (story: Library staff have an admin account).
revoke update on public.profiles from authenticated;
grant update (full_name, student_id) on public.profiles to authenticated;

-- courses, syllabus_books, campus_locations: everyone reads, admin writes
create policy "courses: logged-in users read"
  on public.courses for select to authenticated using (true);
create policy "courses: admin writes"
  on public.courses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "syllabus_books: logged-in users read"
  on public.syllabus_books for select to authenticated using (true);
create policy "syllabus_books: admin writes"
  on public.syllabus_books for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "campus_locations: logged-in users read"
  on public.campus_locations for select to authenticated using (true);
create policy "campus_locations: admin writes"
  on public.campus_locations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- listings ------------------------------------------------------------
create policy "listings: read catalog, own, requested, or admin"
  on public.listings for select to authenticated
  using (
       (status = 'available' and edition_verified)   -- the public catalog
    or seller_id = auth.uid()                         -- my listings
    or public.has_requested(listing_id)               -- books I asked for
    or public.is_admin()
  );

create policy "listings: students create their own"
  on public.listings for insert to authenticated
  with check (seller_id = auth.uid() and status = 'available');

create policy "listings: seller or admin updates"
  on public.listings for update to authenticated
  using (seller_id = auth.uid() or public.is_admin())
  with check (seller_id = auth.uid() or public.is_admin());

create or replace function public.check_listing_edition()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_syllabus_book_id bigint;
begin
  select syllabus_book_id
  into v_syllabus_book_id
  from public.syllabus_books
  where course_code = new.course_code
    and isbn = new.isbn
    and is_active = true
  order by syllabus_book_id desc
  limit 1;

  if found then
    new.edition_verified := true;
    new.syllabus_book_id := v_syllabus_book_id;
  else
    raise exception 'EDITION_MISMATCH';
  end if;

  return new;
end;
$$;

drop trigger if exists check_listing_edition on public.listings;
create trigger check_listing_edition
  before insert on public.listings
  for each row execute function public.check_listing_edition();

revoke update on public.listings from authenticated;
grant update (condition, trade_type, price_kwd, notes, status) on public.listings to authenticated;

-- Story #73: Listings for a retired textbook are hidden
-- When a syllabus_books row becomes is_active = false, every available
-- listings row with that syllabus_book_id gets edition_verified = false.

create or replace function public.hide_listings_of_retired_book()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.listings
  set edition_verified = false
  where syllabus_book_id = new.syllabus_book_id
    and status = 'available';

  return new;
end;
$$;

drop trigger if exists hide_listings_of_retired_book on public.syllabus_books;
create trigger hide_listings_of_retired_book
  after update of is_active on public.syllabus_books
  for each row
  when (old.is_active = true and new.is_active = false)
  execute function public.hide_listings_of_retired_book();


-- exchange_requests ---------------------------------------------------
create policy "requests: buyer, seller of the book, or admin reads"
  on public.exchange_requests for select to authenticated
  using (buyer_id = auth.uid()
         or public.is_listing_seller(listing_id)
         or public.is_admin());

create policy "requests: buyer creates, not on own book"
  on public.exchange_requests for insert to authenticated
  with check (buyer_id = auth.uid()
              and status = 'requested'
              and not public.is_listing_seller(listing_id));

create policy "requests: buyer or seller updates"
  on public.exchange_requests for update to authenticated
  using (buyer_id = auth.uid() or public.is_listing_seller(listing_id) or public.is_admin())
  with check (buyer_id = auth.uid() or public.is_listing_seller(listing_id) or public.is_admin());
-- Story #45 (with #46, #48, #51): who may change a request's status, and keeping the listing in step.
-- Run once in Supabase (SQL Editor) by the Data Lead, after it was tested. Safe to run twice.

-- 1. BEFORE UPDATE: only allowed status changes, by the right person; stamps the times.
create or replace function public.check_request_status_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  is_buyer  boolean := (old.buyer_id = auth.uid());
  is_seller boolean := public.is_listing_seller(old.listing_id);
begin
  if new.listing_id <> old.listing_id or new.buyer_id <> old.buyer_id then
    raise exception 'REQUEST_FIELDS_LOCKED: the listing and the buyer of a request cannot change';
  end if;

  if new.status = old.status then
    return new;
  end if;

  if not (
       public.is_admin()
    or (is_seller and old.status = 'requested' and new.status in ('accepted', 'declined'))
    or (is_seller and old.status = 'accepted'  and new.status = 'completed')
    or (is_buyer  and old.status in ('requested', 'accepted') and new.status = 'cancelled')
  ) then
    raise exception 'REQUEST_STATUS_NOT_ALLOWED: % -> %', old.status, new.status;
  end if;

  if new.status in ('accepted', 'declined') then
    new.responded_at := now();
  elsif new.status = 'completed' then
    new.completed_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists check_request_status_change on public.exchange_requests;
create trigger check_request_status_change
  before update on public.exchange_requests
  for each row
  execute function public.check_request_status_change();

-- 2. AFTER UPDATE: keep listings.status in step with the request.
create or replace function public.sync_listing_with_request()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.status = old.status then
    return null;
  end if;

  if new.status = 'accepted' then
    update public.listings set status = 'reserved'
      where listing_id = new.listing_id and status = 'available';
    update public.exchange_requests set status = 'declined'
      where listing_id = new.listing_id and request_id <> new.request_id and status = 'requested';
  elsif new.status = 'cancelled' and old.status = 'accepted' then
    update public.listings set status = 'available'
      where listing_id = new.listing_id and status = 'reserved';
  elsif new.status = 'completed' then
    update public.listings set status = 'exchanged'
      where listing_id = new.listing_id;
  end if;

  return null;
end;
$$;

drop trigger if exists sync_listing_with_request on public.exchange_requests;
create trigger sync_listing_with_request
  after update of status on public.exchange_requests
  for each row
  execute function public.sync_listing_with_request();
-- reports -------------------------------------------------------------
create policy "reports: reporter or admin reads"
  on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

create policy "reports: students file their own"
  on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());

create policy "reports: admin resolves"
  on public.reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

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

-- moderation_log ------------------------------------------------------
create policy "moderation_log: admin reads all, seller reads own listings"
  on public.moderation_log for select to authenticated
  using (public.is_admin() or public.is_listing_seller(listing_id));

create policy "moderation_log: admin writes as themselves"
  on public.moderation_log for insert to authenticated
  with check (public.is_admin() and admin_id = auth.uid());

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


-- ---------------------------------------------------------------------
-- 4. MAKING THE FIRST ADMIN
-- After Eng. Mohammed's account (or a test account) signs up, run:
--   update public.profiles set role = 'admin' where email = '<her email>';
-- (The SQL editor runs as the database owner, so RLS does not block it.)
-- ---------------------------------------------------------------------
