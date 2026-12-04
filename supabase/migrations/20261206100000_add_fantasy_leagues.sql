create table public.fantasy_leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 3 and 60),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  created_by uuid not null references auth.users (id) on delete cascade,
  sport text not null default 'all',
  league text not null default 'all',
  max_bets_per_day integer not null default 5 check (max_bets_per_day between 1 and 50),
  season_mode text not null default 'full_season'
    check (season_mode in ('all_time', 'calendar_month', 'rolling_30_days', 'full_season')),
  created_at timestamptz not null default now()
);

create table public.fantasy_league_members (
  league_id uuid not null references public.fantasy_leagues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league_id, user_id)
);

alter table public.bets
  add column league_id uuid references public.fantasy_leagues (id) on delete set null;

create index bets_league_user_placed_idx
  on public.bets (league_id, user_id, placed_at desc)
  where league_id is not null;

alter table public.fantasy_leagues enable row level security;
alter table public.fantasy_league_members enable row level security;

revoke all on table public.fantasy_leagues, public.fantasy_league_members from public, anon, authenticated;
grant select on table public.fantasy_leagues, public.fantasy_league_members to authenticated;

create function public.is_fantasy_league_member(p_league_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.fantasy_league_members as member
    where member.league_id = p_league_id
      and member.user_id = auth.uid()
  );
$$;

revoke all on function public.is_fantasy_league_member(uuid) from public, anon;
grant execute on function public.is_fantasy_league_member(uuid) to authenticated;

create policy "League members can read their leagues"
  on public.fantasy_leagues
  for select
  to authenticated
  using (public.is_fantasy_league_member(id));

create policy "League members can read the roster"
  on public.fantasy_league_members
  for select
  to authenticated
  using (public.is_fantasy_league_member(league_id));

create function public.create_fantasy_league(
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

create function public.join_fantasy_league(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_league_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;
  select league.id into v_league_id
  from public.fantasy_leagues as league
  where league.invite_code = upper(trim(coalesce(p_invite_code, '')));
  if v_league_id is null then
    raise exception using errcode = '22023', message = 'That invite code was not found';
  end if;

  insert into public.fantasy_league_members (league_id, user_id)
  values (v_league_id, v_user_id)
  on conflict (league_id, user_id) do nothing;
  return v_league_id;
end;
$$;

create function public.get_fantasy_league_standings(p_league_id uuid)
returns table (
  user_id uuid,
  player_name text,
  net numeric,
  wins bigint,
  losses bigint,
  active_bets bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_season_mode text;
  v_created_at timestamptz;
  v_period_start timestamptz;
begin
  if v_user_id is null or not public.is_fantasy_league_member(p_league_id) then
    raise exception using errcode = '42501', message = 'You are not a member of this league';
  end if;

  select league.season_mode, league.created_at
  into v_season_mode, v_created_at
  from public.fantasy_leagues as league
  where league.id = p_league_id;

  v_period_start := case v_season_mode
    when 'calendar_month' then date_trunc('month', now())
    when 'rolling_30_days' then now() - interval '30 days'
    when 'full_season' then v_created_at
    else '-infinity'::timestamptz
  end;

  return query
  select
    member.user_id,
    'Player ' || left(replace(member.user_id::text, '-', ''), 6),
    coalesce(sum(case when bet.status <> 'pending' then bet.payout - bet.stake else 0 end), 0),
    count(*) filter (where bet.status = 'won'),
    count(*) filter (where bet.status = 'lost'),
    count(*) filter (where bet.status = 'pending')
  from public.fantasy_league_members as member
  left join public.bets as bet
    on bet.user_id = member.user_id
    and bet.league_id = p_league_id
    and (case when bet.status = 'pending' then bet.placed_at else coalesce(bet.settled_at, bet.placed_at) end) >= v_period_start
  where member.league_id = p_league_id
  group by member.user_id
  order by coalesce(sum(case when bet.status <> 'pending' then bet.payout - bet.stake else 0 end), 0) desc;
end;
$$;

create function public.enforce_fantasy_league_bet_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_league public.fantasy_leagues%rowtype;
  v_daily_count bigint;
begin
  if new.league_id is null then
    return new;
  end if;
  if new.status <> 'pending' then
    raise exception using errcode = '22023', message = 'Only new pending bets can be added to a league';
  end if;

  select *
  into v_league
  from public.fantasy_leagues
  where id = new.league_id
  for update;
  if not found or not exists (
    select 1 from public.fantasy_league_members
    where league_id = new.league_id and user_id = new.user_id
  ) then
    raise exception using errcode = '42501', message = 'Join this league before placing a league bet';
  end if;

  if exists (
    select 1
    from public.bet_legs as leg
    join public.event_markets as market on market.id = leg.market_id
    join public.events as event on event.id = market.event_id
    where leg.bet_id = new.id
      and (
        (v_league.sport <> 'all' and lower(event.sport) <> lower(v_league.sport))
        or (v_league.league <> 'all' and lower(coalesce(event.league, '')) <> lower(v_league.league))
      )
  ) then
    raise exception using errcode = '22023', message = 'Every selection must match the league sport and competition';
  end if;

  select count(*)
  into v_daily_count
  from public.bets as bet
  where bet.user_id = new.user_id
    and bet.league_id = new.league_id
    and bet.placed_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC'
    and bet.id <> new.id;
  if v_daily_count >= v_league.max_bets_per_day then
    raise exception using errcode = '22023', message = 'You have reached this league''s daily bet limit';
  end if;

  return new;
end;
$$;

create trigger enforce_fantasy_league_bet_rules
  before insert or update of league_id on public.bets
  for each row
  execute function public.enforce_fantasy_league_bet_rules();

create function public.place_simulated_league_bet(
  p_selections jsonb,
  p_stake numeric,
  p_request_id uuid,
  p_league_id uuid
)
returns public.bets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bet public.bets%rowtype;
begin
  if p_league_id is null or not public.is_fantasy_league_member(p_league_id) then
    raise exception using errcode = '42501', message = 'Join this league before placing a league bet';
  end if;

  v_bet := public.place_simulated_bet(p_selections, p_stake, p_request_id);

  if v_bet.league_id is not null and v_bet.league_id <> p_league_id then
    raise exception using errcode = '22023', message = 'This request ID is already associated with another league';
  end if;
  if v_bet.league_id is null then
    update public.bets
    set league_id = p_league_id
    where id = v_bet.id and user_id = auth.uid()
    returning * into v_bet;
  end if;

  return v_bet;
end;
$$;

revoke all on function public.create_fantasy_league(text, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.join_fantasy_league(text) from public, anon, authenticated;
revoke all on function public.get_fantasy_league_standings(uuid) from public, anon, authenticated;
revoke all on function public.place_simulated_league_bet(jsonb, numeric, uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_fantasy_league(text, text, text, integer, text) to authenticated;
grant execute on function public.join_fantasy_league(text) to authenticated;
grant execute on function public.get_fantasy_league_standings(uuid) to authenticated;
grant execute on function public.place_simulated_league_bet(jsonb, numeric, uuid, uuid) to authenticated;
