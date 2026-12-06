-- The budder reveal: at a time the team chooses, each participant learns who
-- has been looking after them.
--
-- Until then the original privacy contract holds unchanged — get_home_view()
-- returns the budder's hints and nothing that identifies them. The difference
-- is that the contract now has an end date, budder_reveal_at, decided on the
-- database's own clock like every other phase, so no request and no device
-- clock can bring it forward.

-- ---------------------------------------------------------------------------
-- When the budder is revealed. Null means never — the default, so nothing
-- changes for anyone until an admin sets it.
-- ---------------------------------------------------------------------------

alter table public.settings add column budder_reveal_at timestamptz;

alter table public.settings add constraint settings_budder_reveal_after_reveal
  check (budder_reveal_at is null or budder_reveal_at >= reveal_at);

comment on column public.settings.budder_reveal_at is
  'When each participant may learn their budder''s identity. Null: never.';


-- ---------------------------------------------------------------------------
-- Who has tapped to reveal their budder, so the reveal plays once and every
-- later visit opens straight onto the named budder. Kept out of profiles so
-- the identity-field lock and its trigger never have to know about it.
-- ---------------------------------------------------------------------------

create table public.budder_reveal_seen (
  user_id uuid primary key references public.profiles (user_id) on delete cascade,
  seen_at timestamptz not null default now()
);

comment on table public.budder_reveal_seen is
  'One row per participant who has opened the budder reveal. Reached only through mark_budder_seen() and get_home_view().';

-- Like match_runs: RLS on, no policy, no browser privileges. The two
-- security-definer functions below are the only way in.
alter table public.budder_reveal_seen enable row level security;
revoke all on public.budder_reveal_seen from anon, authenticated;


create function public.mark_budder_seen()
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_at   timestamptz;
begin
  if v_user is null then
    return false;
  end if;

  select s.budder_reveal_at into v_at from public.settings s where s.id = 1;

  -- Before the reveal there is nothing to have seen. Refusing here keeps the
  -- flag honest: a row can only exist for a reveal that has really happened.
  if v_at is null or now() < v_at then
    return false;
  end if;

  if not exists (select 1 from public.profiles p where p.user_id = v_user) then
    return false;
  end if;

  insert into public.budder_reveal_seen (user_id)
  values (v_user)
  on conflict (user_id) do nothing;

  return true;
end
$$;

comment on function public.mark_budder_seen() is
  'Records that the caller opened their budder reveal. A no-op before budder_reveal_at.';

revoke all on function public.mark_budder_seen() from public;
grant execute on function public.mark_budder_seen() to authenticated;


-- ---------------------------------------------------------------------------
-- get_home_view(), extended.
--
-- The return type changes, which CREATE OR REPLACE cannot do, so the function
-- is dropped and created again in this one migration. Its privacy contract:
--   * Nothing before reveal_at, nothing without a confirmed run — as before.
--   * The buddy without their student ID — as before.
--   * The budder: hints only, UNTIL budder_reveal_at. Their identity is read by
--     a separate query that runs only once that time has passed on the
--     database clock. Even then the student ID and the budder's own message
--     (written to THEIR budder, not to the caller) are never selected.
--   * hint_2 until hint2_at — or until the budder is revealed, since a hint
--     about someone whose name is on the screen keeps no secret.
-- ---------------------------------------------------------------------------

drop function public.get_home_view();

create function public.get_home_view()
returns table (
  revealed          boolean,
  has_buddy         boolean,
  buddy_nickname    text,
  buddy_prefix      public.name_prefix,
  buddy_first_name  text,
  buddy_last_name   text,
  buddy_faculty     public.faculty,
  buddy_year        smallint,
  buddy_instagram   text,
  buddy_message     text,
  budder_hint_1     text,
  budder_hint_2     text,
  hint2_at          timestamptz,
  budder_revealed   boolean,
  budder_seen       boolean,
  budder_nickname   text,
  budder_prefix     public.name_prefix,
  budder_first_name text,
  budder_last_name  text,
  budder_faculty    public.faculty,
  budder_year       smallint,
  budder_instagram  text,
  budder_reveal_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_user             uuid := auth.uid();
  v_reveal_at        timestamptz;
  v_hint2_at         timestamptz;
  v_budder_reveal_at timestamptz;
  v_run              uuid;
  v_budder_open      boolean;

  v_buddy_nickname   text;
  v_buddy_prefix     public.name_prefix;
  v_buddy_first_name text;
  v_buddy_last_name  text;
  v_buddy_faculty    public.faculty;
  v_buddy_year       smallint;
  v_buddy_instagram  text;
  v_buddy_message    text;

  v_budder_hint_1 text;
  v_budder_hint_2 text;

  v_budder_nickname   text;
  v_budder_prefix     public.name_prefix;
  v_budder_first_name text;
  v_budder_last_name  text;
  v_budder_faculty    public.faculty;
  v_budder_year       smallint;
  v_budder_instagram  text;
begin
  if v_user is null then
    return;
  end if;

  select s.reveal_at, s.hint2_at, s.budder_reveal_at
    into v_reveal_at, v_hint2_at, v_budder_reveal_at
  from public.settings s
  where s.id = 1;

  select r.id into v_run
  from public.match_runs r
  where r.status = 'confirmed'
  limit 1;

  -- Before the reveal, or before a run is confirmed, there is nothing to say.
  -- The two dates are public, so the page can still show them.
  if v_reveal_at is null or now() < v_reveal_at or v_run is null then
    return query
      select false, false,
             null::text, null::public.name_prefix, null::text, null::text,
             null::public.faculty, null::smallint, null::text, null::text,
             null::text, null::text, v_hint2_at,
             false, false,
             null::text, null::public.name_prefix, null::text, null::text,
             null::public.faculty, null::smallint, null::text,
             v_budder_reveal_at;
    return;
  end if;

  v_budder_open := v_budder_reveal_at is not null and now() >= v_budder_reveal_at;

  -- The buddy: public fields only. student_id is not selected.
  select p.nickname, p.prefix, p.first_name, p.last_name,
         p.faculty, p.year, p.instagram, p.message_to_budder
    into v_buddy_nickname, v_buddy_prefix, v_buddy_first_name, v_buddy_last_name,
         v_buddy_faculty, v_buddy_year, v_buddy_instagram, v_buddy_message
  from public.assignments a
  join public.profiles p on p.user_id = a.buddy_id
  where a.run_id = v_run
    and a.budder_id = v_user;

  -- The budder's hints. Unchanged: hints only, whatever the time.
  select p.hint_1, p.hint_2
    into v_budder_hint_1, v_budder_hint_2
  from public.assignments a
  join public.profiles p on p.user_id = a.budder_id
  where a.run_id = v_run
    and a.buddy_id = v_user;

  -- The budder's identity: this query does not run at all before
  -- budder_reveal_at, so before then the values never exist to leak. Even
  -- after it, student_id and message_to_budder are not selected.
  if v_budder_open then
    select p.nickname, p.prefix, p.first_name, p.last_name,
           p.faculty, p.year, p.instagram
      into v_budder_nickname, v_budder_prefix, v_budder_first_name, v_budder_last_name,
           v_budder_faculty, v_budder_year, v_budder_instagram
    from public.assignments a
    join public.profiles p on p.user_id = a.budder_id
    where a.run_id = v_run
      and a.buddy_id = v_user;
  end if;

  return query
    select true,
           v_buddy_nickname is not null,
           v_buddy_nickname,
           v_buddy_prefix,
           v_buddy_first_name,
           v_buddy_last_name,
           v_buddy_faculty,
           v_buddy_year,
           v_buddy_instagram,
           v_buddy_message,
           v_budder_hint_1,
           case when v_budder_open or (v_hint2_at is not null and now() >= v_hint2_at)
                then v_budder_hint_2
           end,
           v_hint2_at,
           v_budder_open and v_budder_nickname is not null,
           v_budder_open and exists (
             select 1 from public.budder_reveal_seen seen where seen.user_id = v_user
           ),
           v_budder_nickname,
           v_budder_prefix,
           v_budder_first_name,
           v_budder_last_name,
           v_budder_faculty,
           v_budder_year,
           v_budder_instagram,
           v_budder_reveal_at;
end
$$;

comment on function public.get_home_view() is
  'Fixed-shape reveal payload for the signed-in participant. Returns the budder''s identity only once budder_reveal_at has passed, never their student ID, and never hint 2 before hint2_at or the budder reveal.';

revoke all on function public.get_home_view() from public;
grant execute on function public.get_home_view() to authenticated;


-- ---------------------------------------------------------------------------
-- The admin schedule gains the budder reveal. The signature changes, so the
-- old four-argument version goes rather than lingering as a way to save a
-- schedule that silently drops the new field.
-- ---------------------------------------------------------------------------

drop function public.admin_save_schedule(timestamptz, timestamptz, timestamptz, timestamptz);

create function public.admin_save_schedule(
  p_open   timestamptz,
  p_close  timestamptz,
  p_reveal timestamptz,
  p_hint2  timestamptz,
  p_budder timestamptz
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.admin_only();

  -- Checked here as well as by the table constraints, so the admin sees a
  -- sentence rather than a constraint name.
  if p_open >= p_close then
    raise exception 'เวลาเปิดลงทะเบียนต้องมาก่อนเวลาปิด';
  end if;
  if p_close > p_reveal then
    raise exception 'เวลาปิดลงทะเบียนต้องไม่เกินเวลาประกาศผล';
  end if;
  if p_hint2 is not null and p_hint2 < p_reveal then
    raise exception 'เวลาเปิดคำใบ้ 2 ต้องไม่มาก่อนเวลาประกาศผล';
  end if;
  if p_budder is not null and p_budder < p_reveal then
    raise exception 'เวลาเฉลยบัดเดอร์ต้องไม่มาก่อนเวลาประกาศบัดดี้';
  end if;

  update public.settings
  set register_open_at = p_open,
      register_close_at = p_close,
      reveal_at = p_reveal,
      hint2_at = p_hint2,
      budder_reveal_at = p_budder
  where id = 1;
end
$$;

revoke all on function public.admin_save_schedule(timestamptz, timestamptz, timestamptz, timestamptz, timestamptz) from public;
grant execute on function public.admin_save_schedule(timestamptz, timestamptz, timestamptz, timestamptz, timestamptz) to authenticated;
