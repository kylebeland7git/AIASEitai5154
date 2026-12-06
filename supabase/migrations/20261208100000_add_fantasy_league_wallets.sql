create table public.fantasy_league_wallets (
  league_id uuid not null
    references public.fantasy_leagues (id) on delete cascade,
  user_id uuid not null
    references auth.users (id) on delete cascade,
  balance numeric(12, 2) not null default 1000.00 check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (league_id, user_id)
);

alter table public.fantasy_league_wallets enable row level security;
revoke all on table public.fantasy_league_wallets from public, anon, authenticated;
grant select on table public.fantasy_league_wallets to authenticated;

create policy "Users can read their own fantasy league wallets"
  on public.fantasy_league_wallets
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    and public.is_fantasy_league_member(league_id)
  );

alter table public.bets
  drop constraint if exists bets_league_id_fkey;

alter table public.bets
  add constraint bets_league_id_fkey
  foreign key (league_id)
  references public.fantasy_leagues (id)
  on delete restrict;

with wallet_owners as (
  select member.league_id, member.user_id
  from public.fantasy_league_members as member
  union
  select bet.league_id, bet.user_id
  from public.bets as bet
  where bet.league_id is not null
)
insert into public.fantasy_league_wallets (league_id, user_id, balance)
select
  owner.league_id,
  owner.user_id,
  greatest(
    0::numeric,
    1000::numeric
      - coalesce(sum(bet.stake), 0)
      + coalesce(sum(bet.payout), 0)
  )
from wallet_owners as owner
left join public.bets as bet
  on bet.user_id = owner.user_id
  and bet.league_id = owner.league_id
group by owner.league_id, owner.user_id
on conflict (league_id, user_id) do nothing;

insert into public.simulated_wallets (user_id)
select distinct bet.user_id
from public.bets as bet
where bet.league_id is null
on conflict (user_id) do nothing;

update public.simulated_wallets as wallet
set balance = greatest(
  0::numeric,
  1000::numeric
    - coalesce((
      select sum(bet.stake)
      from public.bets as bet
      where bet.user_id = wallet.user_id
        and bet.league_id is null
    ), 0)
    + coalesce((
      select sum(bet.payout)
      from public.bets as bet
      where bet.user_id = wallet.user_id
        and bet.league_id is null
    ), 0)
),
updated_at = now();

create function public.initialize_fantasy_league_wallet()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.fantasy_league_wallets (league_id, user_id)
  values (new.league_id, new.user_id)
  on conflict (league_id, user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.initialize_fantasy_league_wallet() from public, anon, authenticated;

create trigger initialize_fantasy_league_wallet_after_membership
  after insert on public.fantasy_league_members
  for each row
  execute function public.initialize_fantasy_league_wallet();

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

  if v_bet.league_id is null then
    insert into public.simulated_wallets (user_id)
    values (v_bet.user_id)
    on conflict (user_id) do nothing;

    update public.simulated_wallets
    set balance = balance + v_payout,
        updated_at = now()
    where user_id = v_bet.user_id;
  else
    insert into public.fantasy_league_wallets (league_id, user_id)
    values (v_bet.league_id, v_bet.user_id)
    on conflict (league_id, user_id) do nothing;

    update public.fantasy_league_wallets
    set balance = balance + v_payout,
        updated_at = now()
    where league_id = v_bet.league_id
      and user_id = v_bet.user_id;
  end if;
end;
$$;

revoke all on function public.settle_simulated_bet(uuid) from public, anon, authenticated;

create or replace function public.get_betting_summary()
returns table (
  balance numeric(12, 2),
  total_wagered numeric,
  total_payouts numeric,
  net numeric,
  recent_net numeric,
  settled_wagered numeric,
  recent_settled_wagered numeric,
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
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  insert into public.simulated_wallets (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  return query
  select
    wallet.balance,
    coalesce(sum(bet.stake), 0),
    coalesce(sum(bet.payout), 0),
    coalesce(sum(
      case when bet.status <> 'pending' then bet.payout - bet.stake else 0 end
    ), 0),
    coalesce(sum(
      case
        when bet.status <> 'pending'
          and bet.settled_at >= now() - interval '7 days'
        then bet.payout - bet.stake
        else 0
      end
    ), 0),
    coalesce(sum(
      case when bet.status <> 'pending' then bet.stake else 0 end
    ), 0),
    coalesce(sum(
      case
        when bet.status <> 'pending'
          and bet.settled_at >= now() - interval '7 days'
        then bet.stake
        else 0
      end
    ), 0),
    count(*) filter (where bet.status = 'won'),
    count(*) filter (where bet.status = 'lost'),
    count(*) filter (where bet.status = 'pending')
  from public.simulated_wallets as wallet
  left join public.bets as bet
    on bet.user_id = wallet.user_id
    and bet.league_id is null
  where wallet.user_id = v_user_id
  group by wallet.balance;
end;
$$;

revoke all on function public.get_betting_summary() from public, anon, authenticated;
grant execute on function public.get_betting_summary() to authenticated;

create function public.place_simulated_bet_in_context(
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

  perform pg_advisory_xact_lock(
    hashtextextended(v_user_id::text || ':' || p_request_id::text, 0)
  );

  select *
  into v_bet
  from public.bets
  where user_id = v_user_id
    and request_id = p_request_id;

  if found then
    if v_bet.league_id is distinct from p_league_id then
      raise exception using
        errcode = '22023',
        message = 'This request ID is already associated with another betting context';
    end if;
    return v_bet;
  end if;

  if p_league_id is not null then
    perform 1
    from public.fantasy_league_members as member
    where member.league_id = p_league_id
      and member.user_id = v_user_id
    for key share;

    if not found then
      raise exception using
        errcode = '42501',
        message = 'Join this league before placing a league bet';
    end if;
  end if;

  if p_selections is null or jsonb_typeof(p_selections) <> 'array' then
    raise exception using errcode = '22023', message = 'Select one or more market outcomes';
  end if;

  v_leg_count := jsonb_array_length(p_selections);

  if v_leg_count < 1 or v_leg_count > 10 then
    raise exception using
      errcode = '22023',
      message = 'A bet slip must contain between 1 and 10 selections';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_selections) as selection(value)
    where jsonb_typeof(selection.value) <> 'object'
      or jsonb_typeof(selection.value -> 'outcome_id') <> 'string'
  ) then
    raise exception using
      errcode = '22023',
      message = 'Every selection must include a valid outcome ID';
  end if;

  if p_stake is null
    or p_stake < 1
    or p_stake > 1000
    or p_stake <> round(p_stake, 2)
  then
    raise exception using errcode = '22023', message = 'Wagers must be between 1.00 and 1000.00';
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

  if p_league_id is null then
    insert into public.simulated_wallets (user_id)
    values (v_user_id)
    on conflict (user_id) do nothing;

    select balance
    into v_balance
    from public.simulated_wallets
    where user_id = v_user_id
    for update;
  else
    insert into public.fantasy_league_wallets (league_id, user_id)
    values (p_league_id, v_user_id)
    on conflict (league_id, user_id) do nothing;

    select balance
    into v_balance
    from public.fantasy_league_wallets
    where league_id = p_league_id
      and user_id = v_user_id
    for update;

    if not found then
      raise exception using
        errcode = '42501',
        message = 'A fantasy wallet is not available for this league membership';
    end if;
  end if;

  if p_stake > v_balance then
    if p_league_id is null then
      raise exception using
        errcode = '22023',
        message = 'Your personal practice balance is too low for this wager';
    else
      raise exception using
        errcode = '22023',
        message = 'Your fantasy league balance is too low for this wager';
    end if;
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

  if p_league_id is null then
    update public.simulated_wallets
    set balance = balance - p_stake,
        updated_at = now()
    where user_id = v_user_id;
  else
    update public.bets
    set league_id = p_league_id
    where id = v_bet.id
      and user_id = v_user_id
    returning * into v_bet;

    update public.fantasy_league_wallets
    set balance = balance - p_stake,
        updated_at = now()
    where league_id = p_league_id
      and user_id = v_user_id;
  end if;

  return v_bet;
end;
$$;

revoke all on function public.place_simulated_bet_in_context(jsonb, numeric, uuid, uuid)
  from public, anon, authenticated;

create or replace function public.place_simulated_bet(
  p_selections jsonb,
  p_stake numeric,
  p_request_id uuid
)
returns public.bets
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.place_simulated_bet_in_context(
    p_selections,
    p_stake,
    p_request_id,
    null
  );
end;
$$;

revoke all on function public.place_simulated_bet(jsonb, numeric, uuid)
  from public, anon, authenticated;
grant execute on function public.place_simulated_bet(jsonb, numeric, uuid)
  to authenticated;

create or replace function public.place_simulated_league_bet(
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
begin
  if p_league_id is null then
    raise exception using
      errcode = '22023',
      message = 'A fantasy league is required for a league bet';
  end if;

  return public.place_simulated_bet_in_context(
    p_selections,
    p_stake,
    p_request_id,
    p_league_id
  );
end;
$$;

revoke all on function public.place_simulated_league_bet(jsonb, numeric, uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.place_simulated_league_bet(jsonb, numeric, uuid, uuid)
  to authenticated;
