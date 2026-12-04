create table public.event_markets (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null
    constraint event_markets_event_id_fkey references public.events (id) on delete restrict,
  market_type text not null
    check (market_type in ('moneyline', 'spread', 'total', 'player_prop')),
  name text not null check (length(trim(name)) > 0),
  period text not null default 'full_game',
  player_name text,
  stat_type text,
  line_value numeric(9, 3),
  status text not null default 'open'
    check (status in ('open', 'closed', 'settled', 'void')),
  created_at timestamptz not null default now(),
  constraint event_markets_player_prop_details check (
    market_type <> 'player_prop'
    or (
      player_name is not null
      and length(trim(player_name)) > 0
      and stat_type is not null
      and length(trim(stat_type)) > 0
    )
  ),
  constraint event_markets_total_and_prop_line_required check (
    market_type not in ('total', 'player_prop')
    or line_value is not null
  )
);

create index event_markets_event_status_idx
  on public.event_markets (event_id, status);

create table public.market_outcomes (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null
    constraint market_outcomes_market_id_fkey references public.event_markets (id) on delete restrict,
  outcome_key text not null check (length(trim(outcome_key)) > 0),
  label text not null check (length(trim(label)) > 0),
  odds numeric(7, 3) not null check (odds > 1),
  line_value numeric(9, 3),
  result text not null default 'pending'
    check (result in ('pending', 'won', 'lost', 'void')),
  created_at timestamptz not null default now(),
  constraint market_outcomes_market_key_unique unique (market_id, outcome_key),
  constraint market_outcomes_id_market_unique unique (id, market_id)
);

create index market_outcomes_market_idx
  on public.market_outcomes (market_id);

create function public.require_spread_outcome_line()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_market_type text;
begin
  select market_type
  into v_market_type
  from public.event_markets
  where id = new.market_id;

  if v_market_type = 'spread' and new.line_value is null then
    raise exception using
      errcode = '22023',
      message = 'Spread outcomes require a line value';
  end if;

  return new;
end;
$$;

revoke all on function public.require_spread_outcome_line() from public, anon, authenticated;

create trigger require_spread_outcome_line
  before insert or update of market_id, line_value on public.market_outcomes
  for each row
  execute function public.require_spread_outcome_line();

create unique index event_markets_legacy_moneyline_idx
  on public.event_markets (event_id)
  where market_type = 'moneyline'
    and name = 'Moneyline'
    and period = 'full_game';

insert into public.event_markets (
  event_id,
  market_type,
  name,
  period,
  status
)
select
  event.id,
  'moneyline',
  'Moneyline',
  'full_game',
  case
    when event.status = 'completed' then 'settled'
    when event.status = 'cancelled' then 'void'
    else 'open'
  end
from public.events as event;

insert into public.market_outcomes (
  market_id,
  outcome_key,
  label,
  odds,
  result
)
select
  market.id,
  outcome.outcome_key,
  outcome.label,
  outcome.odds,
  case
    when event.status = 'cancelled' then 'void'
    when event.status = 'completed' and event.result = outcome.outcome_key then 'won'
    when event.status = 'completed' then 'lost'
    else 'pending'
  end
from public.events as event
join public.event_markets as market
  on market.event_id = event.id
  and market.market_type = 'moneyline'
  and market.name = 'Moneyline'
  and market.period = 'full_game'
cross join lateral (
  values
    ('home', event.home_team, event.home_odds),
    ('draw', 'Draw', event.draw_odds),
    ('away', event.away_team, event.away_odds)
) as outcome(outcome_key, label, odds)
where outcome.odds is not null;

do $$
begin
  if exists (
    select 1
    from public.bets as bet
    left join public.event_markets as market
      on market.event_id = bet.event_id
      and market.market_type = 'moneyline'
      and market.name = 'Moneyline'
      and market.period = 'full_game'
    left join public.market_outcomes as outcome
      on outcome.market_id = market.id
      and outcome.outcome_key = bet.selection
    where outcome.id is null
  ) then
    raise exception 'Could not migrate every existing bet to a market outcome';
  end if;
end;
$$;

create table public.bet_legs (
  id uuid primary key default gen_random_uuid(),
  bet_id uuid not null
    constraint bet_legs_bet_id_fkey references public.bets (id) on delete cascade,
  market_id uuid not null
    constraint bet_legs_market_id_fkey references public.event_markets (id) on delete restrict,
  outcome_id uuid not null,
  odds_at_placement numeric(7, 3) not null check (odds_at_placement > 1),
  created_at timestamptz not null default now(),
  constraint bet_legs_outcome_market_fkey
    foreign key (outcome_id, market_id)
    references public.market_outcomes (id, market_id)
    on delete restrict,
  constraint bet_legs_one_pick_per_market unique (bet_id, market_id)
);

create index bet_legs_bet_idx on public.bet_legs (bet_id);

insert into public.bet_legs (bet_id, market_id, outcome_id, odds_at_placement)
select
  bet.id,
  market.id,
  outcome.id,
  bet.odds_at_placement
from public.bets as bet
join public.event_markets as market
  on market.event_id = bet.event_id
  and market.market_type = 'moneyline'
  and market.name = 'Moneyline'
  and market.period = 'full_game'
join public.market_outcomes as outcome
  on outcome.market_id = market.id
  and outcome.outcome_key = bet.selection;

alter table public.bets
  drop constraint if exists bets_event_id_fkey,
  drop column event_id,
  drop column selection,
  drop column odds_at_placement;

drop index if exists public.bets_event_status_idx;

drop trigger if exists settle_bets_after_event_completion on public.events;
drop trigger if exists prevent_finalized_event_rewrite on public.events;
drop function if exists public.settle_bets_for_event();
drop function if exists public.prevent_finalized_event_rewrite();
drop function if exists public.place_simulated_bet(uuid, text, numeric, uuid);

alter table public.events
  drop constraint if exists events_result_matches_status,
  drop column home_odds,
  drop column draw_odds,
  drop column away_odds,
  drop column result;

alter table public.event_markets enable row level security;
alter table public.market_outcomes enable row level security;
alter table public.bet_legs enable row level security;

revoke all on table public.event_markets, public.market_outcomes, public.bet_legs
  from public, anon, authenticated;
grant select on table public.event_markets, public.market_outcomes to authenticated;
grant select on table public.bet_legs to authenticated;

create policy "Authenticated users can read event markets"
  on public.event_markets
  for select
  to authenticated
  using (true);

create policy "Authenticated users can read market outcomes"
  on public.market_outcomes
  for select
  to authenticated
  using (true);

create policy "Users can read legs for their own bets"
  on public.bet_legs
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.bets
      where bets.id = bet_legs.bet_id
        and bets.user_id = (select auth.uid())
    )
  );

create or replace function public.prevent_finalized_event_rewrite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status in ('completed', 'cancelled')
    and new.status is distinct from old.status
  then
    raise exception using
      errcode = '22023',
      message = 'Finalized event status cannot be changed';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_finalized_event_rewrite() from public, anon, authenticated;

create trigger prevent_finalized_event_rewrite
  before update of status on public.events
  for each row
  execute function public.prevent_finalized_event_rewrite();

create or replace function public.prevent_final_market_outcome_rewrite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.result <> 'pending' and new.result is distinct from old.result then
    raise exception using
      errcode = '22023',
      message = 'Finalized market outcomes cannot be changed';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_final_market_outcome_rewrite() from public, anon, authenticated;

create trigger prevent_final_market_outcome_rewrite
  before update of result on public.market_outcomes
  for each row
  execute function public.prevent_final_market_outcome_rewrite();

create or replace function public.settle_simulated_bet(p_bet_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bet public.bets%rowtype;
  v_leg record;
  v_leg_count integer := 0;
  v_all_resolved boolean := true;
  v_has_losing_leg boolean := false;
  v_has_void_leg boolean := false;
  v_combined_odds numeric := 1;
  v_status text;
  v_payout numeric(14, 2);
begin
  select *
  into v_bet
  from public.bets
  where id = p_bet_id
    and status = 'pending'
  for update;

  if not found then
    return;
  end if;

  for v_leg in
    select
      leg.odds_at_placement,
      outcome.result,
      event.status as event_status
    from public.bet_legs as leg
    join public.event_markets as market on market.id = leg.market_id
    join public.market_outcomes as outcome on outcome.id = leg.outcome_id
    join public.events as event on event.id = market.event_id
    where leg.bet_id = v_bet.id
  loop
    v_leg_count := v_leg_count + 1;
    v_combined_odds := v_combined_odds * v_leg.odds_at_placement;
    v_has_losing_leg := v_has_losing_leg or v_leg.result = 'lost';
    v_has_void_leg := v_has_void_leg
      or v_leg.result = 'void'
      or v_leg.event_status = 'cancelled';
    v_all_resolved := v_all_resolved
      and v_leg.event_status = 'completed'
      and v_leg.result in ('won', 'lost');
  end loop;

  if v_leg_count = 0 then
    raise exception 'Bet % has no legs', v_bet.id;
  end if;

  if v_has_void_leg then
    v_status := 'void';
    v_payout := v_bet.stake;
  elsif not v_all_resolved then
    return;
  elsif v_has_losing_leg then
    v_status := 'lost';
    v_payout := 0;
  else
    v_status := 'won';
    v_payout := round(v_bet.stake * v_combined_odds, 2);
  end if;

  update public.bets
  set status = v_status,
      payout = v_payout,
      settled_at = now()
  where id = v_bet.id;

  insert into public.simulated_wallets (user_id)
  values (v_bet.user_id)
  on conflict (user_id) do nothing;

  update public.simulated_wallets
  set balance = balance + v_payout,
      updated_at = now()
  where user_id = v_bet.user_id;
end;
$$;

revoke all on function public.settle_simulated_bet(uuid) from public, anon, authenticated;

create or replace function public.settle_bets_for_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bet_id uuid;
begin
  for v_bet_id in
    select distinct leg.bet_id
    from public.bet_legs as leg
    join public.event_markets as market on market.id = leg.market_id
    join public.bets as bet on bet.id = leg.bet_id
    where market.event_id = new.id
      and bet.status = 'pending'
    order by leg.bet_id
  loop
    perform public.settle_simulated_bet(v_bet_id);
  end loop;

  return new;
end;
$$;

revoke all on function public.settle_bets_for_event() from public, anon, authenticated;

create trigger settle_bets_after_event_completion
  after update of status on public.events
  for each row
  when (
    new.status in ('completed', 'cancelled')
    and old.status not in ('completed', 'cancelled')
  )
  execute function public.settle_bets_for_event();

create or replace function public.settle_bets_for_outcome()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bet_id uuid;
begin
  for v_bet_id in
    select leg.bet_id
    from public.bet_legs as leg
    join public.bets as bet on bet.id = leg.bet_id
    where leg.outcome_id = new.id
      and bet.status = 'pending'
    order by leg.bet_id
  loop
    perform public.settle_simulated_bet(v_bet_id);
  end loop;

  return new;
end;
$$;

revoke all on function public.settle_bets_for_outcome() from public, anon, authenticated;

create trigger settle_bets_after_market_outcome
  after update of result on public.market_outcomes
  for each row
  when (new.result <> 'pending' and old.result = 'pending')
  execute function public.settle_bets_for_outcome();

create function public.place_simulated_bet(
  p_selections jsonb,
  p_stake numeric,
  p_request_id uuid
)
returns public.bets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_leg_count integer;
  v_matched_count integer;
  v_market_count integer;
  v_balance numeric(12, 2);
  v_combined_odds numeric := 1;
  v_projected_payout numeric;
  v_odds numeric;
  v_bet public.bets%rowtype;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if p_request_id is null then
    raise exception using errcode = '22023', message = 'A request ID is required';
  end if;

  if p_selections is null or jsonb_typeof(p_selections) <> 'array' then
    raise exception using errcode = '22023', message = 'Select one or more market outcomes';
  end if;

  v_leg_count := jsonb_array_length(p_selections);

  if v_leg_count < 1 or v_leg_count > 10 then
    raise exception using errcode = '22023', message = 'A bet slip must contain between 1 and 10 selections';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_selections) as selection(value)
    where jsonb_typeof(selection.value) <> 'object'
      or jsonb_typeof(selection.value -> 'outcome_id') <> 'string'
  ) then
    raise exception using errcode = '22023', message = 'Every selection must include a valid outcome ID';
  end if;

  if p_stake is null
    or p_stake < 1
    or p_stake > 1000
    or p_stake <> round(p_stake, 2)
  then
    raise exception using errcode = '22023', message = 'Wagers must be between 1.00 and 1000.00';
  end if;

  select *
  into v_bet
  from public.bets
  where user_id = v_user_id
    and request_id = p_request_id;

  if found then
    return v_bet;
  end if;

  perform event.id
  from public.events as event
  join public.event_markets as market on market.event_id = event.id
  join public.market_outcomes as outcome on outcome.market_id = market.id
  where outcome.id in (
    select (selection.value ->> 'outcome_id')::uuid
    from jsonb_array_elements(p_selections) as selection(value)
  )
  order by event.id, market.id, outcome.id
  for update of event, market, outcome;

  select
    count(*),
    count(distinct market.id)
  into v_matched_count, v_market_count
  from public.events as event
  join public.event_markets as market on market.event_id = event.id
  join public.market_outcomes as outcome on outcome.market_id = market.id
  where outcome.id in (
      select (selection.value ->> 'outcome_id')::uuid
      from jsonb_array_elements(p_selections) as selection(value)
    )
    and event.status = 'scheduled'
    and event.starts_at > now()
    and event.starts_at <= now() + interval '168 hours'
    and market.status = 'open'
    and outcome.result = 'pending';

  if v_matched_count <> v_leg_count then
    raise exception using
      errcode = '22023',
      message = 'One or more selections are unavailable or outside the seven-day betting window';
  end if;

  if v_market_count <> v_leg_count then
    raise exception using
      errcode = '22023',
      message = 'A bet slip can include only one selection from each market';
  end if;

  for v_odds in
    select outcome.odds
    from public.market_outcomes as outcome
    where outcome.id in (
      select (selection.value ->> 'outcome_id')::uuid
      from jsonb_array_elements(p_selections) as selection(value)
    )
  loop
    v_combined_odds := v_combined_odds * v_odds;
  end loop;

  v_projected_payout := round(p_stake * v_combined_odds, 2);
  if v_projected_payout > 9999999999.99 then
    raise exception using
      errcode = '22023',
      message = 'Potential return exceeds the supported simulated balance limit';
  end if;

  insert into public.simulated_wallets (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  select balance
  into v_balance
  from public.simulated_wallets
  where user_id = v_user_id
  for update;

  select *
  into v_bet
  from public.bets
  where user_id = v_user_id
    and request_id = p_request_id;

  if found then
    return v_bet;
  end if;

  if p_stake > v_balance then
    raise exception using
      errcode = '22023',
      message = 'Your simulated balance is too low for this wager';
  end if;

  insert into public.bets (user_id, stake, request_id)
  values (v_user_id, p_stake, p_request_id)
  returning * into v_bet;

  insert into public.bet_legs (bet_id, market_id, outcome_id, odds_at_placement)
  select
    v_bet.id,
    market.id,
    outcome.id,
    outcome.odds
  from jsonb_array_elements(p_selections) as selection(value)
  join public.market_outcomes as outcome
    on outcome.id = (selection.value ->> 'outcome_id')::uuid
  join public.event_markets as market on market.id = outcome.market_id;

  update public.simulated_wallets
  set balance = balance - p_stake,
      updated_at = now()
  where user_id = v_user_id;

  return v_bet;
end;
$$;

revoke all on function public.place_simulated_bet(jsonb, numeric, uuid) from public, anon, authenticated;
grant execute on function public.place_simulated_bet(jsonb, numeric, uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'event_markets'
    ) then
      execute 'alter publication supabase_realtime add table public.event_markets';
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'market_outcomes'
    ) then
      execute 'alter publication supabase_realtime add table public.market_outcomes';
    end if;
  end if;
end;
$$;
