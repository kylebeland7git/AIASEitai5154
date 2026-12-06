create or replace function public.create_fantasy_league(
  p_name text,
  p_sport text,
  p_league text,
  p_max_bets_per_day integer,
  p_season_mode text
)
returns table (id uuid, invite_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_league public.fantasy_leagues%rowtype;
  v_membership_count bigint;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;
  if p_name is null or length(trim(p_name)) not between 3 and 60 then
    raise exception using errcode = '22023', message = 'League names must be between 3 and 60 characters';
  end if;
  if p_max_bets_per_day is null or p_max_bets_per_day not between 1 and 50 then
    raise exception using errcode = '22023', message = 'The daily bet limit must be between 1 and 50';
  end if;
  if p_season_mode is null
    or p_season_mode not in ('all_time', 'calendar_month', 'rolling_30_days', 'full_season')
  then
    raise exception using errcode = '22023', message = 'Choose a supported season mode';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('fantasy-memberships:' || v_user_id::text, 0)
  );
  select count(*)
  into v_membership_count
  from public.fantasy_league_members as member
  where member.user_id = v_user_id;
  if v_membership_count >= 2 then
    raise exception using errcode = '22023', message = 'You can belong to at most two fantasy leagues';
  end if;

  insert into public.fantasy_leagues (name, created_by, sport, league, max_bets_per_day, season_mode)
  values (
    trim(p_name),
    v_user_id,
    coalesce(nullif(trim(p_sport), ''), 'all'),
    coalesce(nullif(trim(p_league), ''), 'all'),
    p_max_bets_per_day,
    p_season_mode
  )
  returning * into v_league;

  insert into public.fantasy_league_members (league_id, user_id)
  values (v_league.id, v_user_id);

  return query select v_league.id, v_league.invite_code;
end;
$$;

create or replace function public.join_fantasy_league(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_league_id uuid;
  v_membership_count bigint;
  v_member_count bigint;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('fantasy-memberships:' || v_user_id::text, 0)
  );
  select league.id into v_league_id
  from public.fantasy_leagues as league
  where league.invite_code = upper(trim(coalesce(p_invite_code, '')))
  for update;
  if v_league_id is null then
    raise exception using errcode = '22023', message = 'That invite code was not found';
  end if;

  if exists (
    select 1
    from public.fantasy_league_members as member
    where member.league_id = v_league_id
      and member.user_id = v_user_id
  ) then
    return v_league_id;
  end if;

  select count(*)
  into v_membership_count
  from public.fantasy_league_members as member
  where member.user_id = v_user_id;
  if v_membership_count >= 2 then
    raise exception using errcode = '22023', message = 'You can belong to at most two fantasy leagues';
  end if;

  select count(*)
  into v_member_count
  from public.fantasy_league_members as member
  where member.league_id = v_league_id;
  if v_member_count >= 10 then
    raise exception using errcode = '22023', message = 'This fantasy league is full (10 members maximum)';
  end if;

  insert into public.fantasy_league_members (league_id, user_id)
  values (v_league_id, v_user_id);

  return v_league_id;
end;
$$;

revoke all on function public.create_fantasy_league(text, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.join_fantasy_league(text) from public, anon, authenticated;
grant execute on function public.create_fantasy_league(text, text, text, integer, text) to authenticated;
grant execute on function public.join_fantasy_league(text) to authenticated;
