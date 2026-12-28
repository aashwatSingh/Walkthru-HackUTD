-- Walkthrough 011_evidence_and_closing.sql
-- Paste the whole file into Supabase → SQL Editor → New query → Run. It runs as one transaction: if any
-- step fails, nothing changes. Safe to run again. Tested with tests/sql/ (npm run test:sql).
-- Needs 010_scale_and_safety.sql. The site that is live before this runs keeps working after it.
--
-- What it closes:
--   A. The same photo twice. A student could download their move-in photo and upload the same file as the
--      move-out photo: identical photos, so "no change". A file now counts once, for one item and one phase.
--   B. Rooms nobody could finish. If a student never submitted, housing could not bill, close or hand over the
--      room. submit_for_student() lets housing submit an open phase, with a reason the student sees. A finished
--      room can be given to the next student in the same semester.
--   C. A disputed charge could be raised, without a word, after the student had used their one dispute.
--   D. Housing could rename the student, room or semester on a record that was already locked.
--   E. An admin limited to one building could read every student's name and email.
--   F. Any signed-in user could work out the paths of other rooms' files by counting them prefix by prefix.
-- A, C and D are triggers of their own, so running 001, 005, 006 or 008 again does not undo them.

begin;

do $$ begin
  if to_regprocedure('public.admin_of_unit(uuid)') is null then
    raise exception 'admin_of_unit() is missing: run 010_scale_and_safety.sql first. Nothing was changed.';
  end if;
end $$;

-- ───────────── A. One file, one use ─────────────
-- Compares fingerprints, so a copy under a new name is caught too. The room's audit log is searched as well:
-- a photo that was retaken or removed is no longer on any item, but it has been used. Putting a photo back on
-- the same item and phase is fine. Seed photos are shared by design. A camera never produces the same bytes
-- twice, so an honest photo is never refused.
create or replace function evidence_used_elsewhere(p_item uuid, p_unit uuid, p_phase text, p_sha text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from inspection_items where before_sha256 = p_sha and not (id = p_item and p_phase = 'before'))
      or exists (select 1 from inspection_items where after_sha256 = p_sha and not (id = p_item and p_phase = 'after'))
      or exists (select 1 from audit_log where unit_id = p_unit and table_name = 'inspection_items'
                 and ((new_row->>'before_sha256' = p_sha and not (row_id = p_item and p_phase = 'before'))
                   or (new_row->>'after_sha256' = p_sha and not (row_id = p_item and p_phase = 'after'))));
$$;
-- SECURITY DEFINER: it runs on every edit of an item, and callers may not search for fingerprints themselves.
create or replace function evidence_is_new() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.before_sha256 is distinct from old.before_sha256 and new.before_media_path not like '/seed/%'
     and evidence_used_elsewhere(new.id, new.unit_id, 'before', new.before_sha256)
  or new.after_sha256 is distinct from old.after_sha256 and new.after_media_path not like '/seed/%'
     and evidence_used_elsewhere(new.id, new.unit_id, 'after', new.after_sha256) then
    raise exception 'This exact file is already used as evidence. Take a new photo.';
  end if;
  return new;
end $$;
drop trigger if exists inspection_items_file_is_new on inspection_items;
create trigger inspection_items_file_is_new before update on inspection_items
  for each row execute function evidence_is_new();
create index if not exists items_before_sha_idx on inspection_items (before_sha256) where before_sha256 is not null;
create index if not exists items_after_sha_idx on inspection_items (after_sha256) where after_sha256 is not null;

-- ───────────── B. Rooms the student never submits ─────────────
alter table units add column if not exists move_in_closed_reason text;    -- set only when housing submitted the phase
alter table units add column if not exists move_out_closed_reason text;

-- Housing submits the open phase in the student's place: move-in open → locked, move-out open → completed.
-- Missing photos stay missing. The reason is on the student's page and the report, and the audit log names the
-- admin. The student can still dispute every charge.
create or replace function submit_for_student(p_unit_id uuid, p_reason text) returns units
language plpgsql security definer set search_path = public as $$
declare
  u units%rowtype;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if not admin_of_unit(p_unit_id) then raise exception 'Admins only'; end if;
  if length(v_reason) < 10 then raise exception 'Give a reason of at least 10 characters: the student sees it'; end if;
  if length(v_reason) > 500 then raise exception 'That text is too long'; end if;
  select * into u from units where id = p_unit_id for update;
  if u.inspection_phase = 'MOVE_IN_OPEN' then
    update units set inspection_phase = 'MOVE_IN_LOCKED', move_in_locked_at = now(), move_in_closed_reason = v_reason
      where id = u.id returning * into u;
  elsif u.inspection_phase = 'MOVE_OUT_OPEN' then
    update units set inspection_phase = 'COMPLETED', move_out_locked_at = now(), move_out_closed_reason = v_reason
      where id = u.id returning * into u;
  else
    raise exception 'Nothing to submit while the unit is %', u.inspection_phase;
  end if;
  return u;
end $$;

-- One OPEN inspection per room and semester (was: one ever), so a finished room can go to the next student.
alter table units drop constraint if exists units_building_name_room_number_semester_key;
create unique index if not exists units_one_open_per_room on units (building_name, room_number, semester)
  where inspection_phase <> 'COMPLETED';

-- ───────────── C. A dispute cannot make things worse ─────────────
alter table inspection_items add column if not exists disputed_fine numeric(8,2);   -- the charge that was disputed
update inspection_items set disputed_fine = estimated_fine
  where condition_status = 'DISPUTE_UNDER_REVIEW' and disputed_fine is null;

create or replace function dispute_rules() returns trigger language plpgsql as $$
declare cap numeric;
begin
  if current_user not in ('authenticated','anon') then return new; end if;
  new.disputed_fine := old.disputed_fine;   -- server-owned
  if old.dispute_reason is null then
    if new.dispute_reason is not null then new.disputed_fine := old.estimated_fine; end if;
    return new;                             -- who may dispute, and when, is decided by protect_inspection_items()
  end if;

  if row(new.condition_status, new.estimated_fine, new.admin_comments)
     is distinct from row(old.condition_status, old.estimated_fine, old.admin_comments) then
    -- Disputes settled before this migration have no disputed_fine.
    cap := coalesce(old.disputed_fine, greatest(old.estimated_fine, old.standard_charge));
    if new.estimated_fine > cap then
      raise exception 'A disputed charge can be kept or lowered, not raised above $%', cap;
    end if;
    if new.condition_status <> 'DISPUTE_UNDER_REVIEW' and trim(coalesce(new.admin_comments, '')) = '' then
      raise exception 'Add a comment explaining your decision. It is required for disputes.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists inspection_items_dispute_rules on inspection_items;
create trigger inspection_items_dispute_rules before update on inspection_items
  for each row execute function dispute_rules();

-- ───────────── D. A locked record keeps its name ─────────────
create or replace function unit_record_rules() returns trigger language plpgsql as $$
begin
  if current_user not in ('authenticated','anon') then return new; end if;
  if tg_op = 'INSERT' then
    new.move_in_closed_reason := null;
    new.move_out_closed_reason := null;
    return new;
  end if;
  new.move_in_closed_reason := old.move_in_closed_reason;     -- only submit_for_student() writes these
  new.move_out_closed_reason := old.move_out_closed_reason;
  if old.inspection_phase <> 'MOVE_IN_OPEN'
     and row(new.building_name, new.room_number, new.semester, new.assigned_student_name)
         is distinct from row(old.building_name, old.room_number, old.semester, old.assigned_student_name) then
    raise exception 'The room and student cannot change after move-in is locked';
  end if;
  return new;
end $$;
drop trigger if exists units_record_rules on units;
create trigger units_record_rules before insert or update on units
  for each row execute function unit_record_rules();

-- ───────────── E. Building-scoped admins see their own students ─────────────
create or replace function admin_of_student(p_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin()
     and (not exists (select 1 from admin_scopes where admin_id = auth.uid())
          or exists (select 1 from units u join admin_scopes s on s.building_name = u.building_name
                     where s.admin_id = auth.uid() and u.assigned_student_email = lower(p_email)));
$$;
drop policy if exists "profiles: self or admin" on profiles;
create policy "profiles: self or admin" on profiles for select to authenticated
  using (id = auth.uid() or admin_of_student(email));

-- ───────────── F. Only count files in your own room ─────────────
-- Same function as in 006 (which was corrected at the same time, for new installs).
create or replace function evidence_file_count(p_folder text) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects
  where p_folder ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/$'
    and exists (select 1 from public.units u where u.id::text = split_part(p_folder, '/', 1)
                and u.assigned_student_email = lower(auth.jwt()->>'email'))
    and bucket_id = 'inspection-media' and name like p_folder || '%';
$$;

-- ───────────── Privileges ─────────────
revoke execute on function submit_for_student(uuid, text), admin_of_student(text),
                           evidence_used_elsewhere(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function submit_for_student(uuid, text), admin_of_student(text) to authenticated, service_role;

insert into schema_migrations (name) values ('011_evidence_and_closing') on conflict (name) do nothing;

commit;

-- Should print one row: evidence_and_closing_installed = true.
select exists (select 1 from schema_migrations where name = '011_evidence_and_closing')
   and (select count(*) from pg_trigger where tgenabled <> 'D' and tgname in
        ('inspection_items_file_is_new', 'inspection_items_dispute_rules', 'units_record_rules')) = 3
   and not has_function_privilege('anon', 'public.submit_for_student(uuid,text)', 'execute')
   as evidence_and_closing_installed;
