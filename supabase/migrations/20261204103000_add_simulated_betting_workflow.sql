create table public.simulated_wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance numeric(12, 2) not null default 1000.00 check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.simulated_wallets enable row level security;
revoke all on table public.simulated_wallets from public, anon, authenticated;

revoke all on table public.events, public.bets from public, anon, authenticated;
grant select on table public.events, public.bets to authenticated;

alter table public.bets
  add column request_id uuid;

create unique index bets_user_request_id_idx
  on public.bets (user_id, request_id)
  where request_id is not null;

create index bets_user_settled_at_idx
  on public.bets (user_id, settled_at desc)
  where settled_at is not null;

insert into public.simulated_wallets (user_id, balance)
select
  user_id,
  greatest(0::numeric, 1000::numeric - sum(stake) + sum(coalesce(payout, 0)))
from public.bets
group by user_id
on conflict (user_id) do nothing;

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
  left join public.bets as bet on bet.user_id = wallet.user_id
  where wallet.user_id = v_user_id
  group by wallet.balance;
end;
$$;

revoke all on function public.get_betting_summary() from public, anon, authenticated;
grant execute on function public.get_betting_summary() to authenticated;

create or replace function public.place_simulated_bet(
  p_event_id uuid,
  p_selection text,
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
  v_event public.events%rowtype;
  v_balance numeric(12, 2);
  v_odds numeric(7, 3);
  v_bet public.bets%rowtype;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if p_request_id is null then
    raise exception using errcode = '22023', message = 'A request ID is required';
  end if;

  if p_selection is null or p_selection not in ('home', 'draw', 'away') then
    raise exception using errcode = '22023', message = 'Select a valid event outcome';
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

  select *
  into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found then
    raise exception using errcode = '22023', message = 'Event not found';
  end if;

  if v_event.status <> 'scheduled' or v_event.starts_at <= now() then
    raise exception using errcode = '22023', message = 'This event is no longer accepting bets';
  end if;

  v_odds := case p_selection
    when 'home' then v_event.home_odds
    when 'draw' then v_event.draw_odds
    when 'away' then v_event.away_odds
  end;

  if v_odds is null then
    raise exception using errcode = '22023', message = 'That outcome is not available';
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
    raise exception using errcode = '22023', message = 'Your simulated balance is too low for this wager';
  end if;

  insert into public.bets (
    user_id,
    event_id,
    selection,
    stake,
    odds_at_placement,
    request_id
  )
  values (
    v_user_id,
    p_event_id,
    p_selection,
    p_stake,
    v_odds,
    p_request_id
  )
  returning * into v_bet;

  update public.simulated_wallets
  set balance = balance - p_stake,
      updated_at = now()
  where user_id = v_user_id;

  return v_bet;
end;
$$;

revoke all on function public.place_simulated_bet(uuid, text, numeric, uuid) from public, anon, authenticated;
grant execute on function public.place_simulated_bet(uuid, text, numeric, uuid) to authenticated;

create or replace function public.prevent_finalized_event_rewrite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status in ('completed', 'cancelled')
    and (new.status is distinct from old.status or new.result is distinct from old.result)
  then
    raise exception using errcode = '22023', message = 'Finalized event results cannot be changed';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_finalized_event_rewrite() from public, anon, authenticated;

create trigger prevent_finalized_event_rewrite
  before update of status, result on public.events
  for each row
  execute function public.prevent_finalized_event_rewrite();

create or replace function public.settle_bets_for_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_bet record;
  v_status text;
  v_payout numeric(14, 2);
begin
  for v_bet in
    select id, user_id, selection, stake, odds_at_placement
    from public.bets
    where event_id = new.id
      and status = 'pending'
    order by user_id, id
    for update
  loop
    if new.status = 'cancelled' then
      v_status := 'void';
      v_payout := v_bet.stake;
    elsif v_bet.selection = new.result then
      v_status := 'won';
      v_payout := round(v_bet.stake * v_bet.odds_at_placement, 2);
    else
      v_status := 'lost';
      v_payout := 0;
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

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'events'
    ) then
      execute 'alter publication supabase_realtime add table public.events';
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'bets'
    ) then
      execute 'alter publication supabase_realtime add table public.bets';
    end if;
  end if;
end;
$$;
