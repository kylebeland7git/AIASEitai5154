create table public.events (
  id uuid primary key default gen_random_uuid(),
  sport text not null,
  league text,
  home_team text not null,
  away_team text not null,
  starts_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'live', 'completed', 'cancelled')),
  home_odds numeric(7, 3) not null check (home_odds > 1),
  draw_odds numeric(7, 3) check (draw_odds is null or draw_odds > 1),
  away_odds numeric(7, 3) not null check (away_odds > 1),
  result text check (result in ('home', 'draw', 'away')),
  created_at timestamptz not null default now(),
  constraint events_result_matches_status check (
    (status = 'completed' and result is not null)
    or (status <> 'completed' and result is null)
  )
);

create index events_status_starts_at_idx
  on public.events (status, starts_at);

alter table public.events enable row level security;

grant select on public.events to authenticated;

create policy "Authenticated users can read events"
  on public.events
  for select
  to authenticated
  using (true);

create table public.bets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete restrict,
  selection text not null check (selection in ('home', 'draw', 'away')),
  stake numeric(12, 2) not null check (stake > 0),
  odds_at_placement numeric(7, 3) not null check (odds_at_placement > 1),
  status text not null default 'pending'
    check (status in ('pending', 'won', 'lost', 'void')),
  payout numeric(14, 2) check (payout is null or payout >= 0),
  placed_at timestamptz not null default now(),
  settled_at timestamptz,
  constraint bets_settlement_fields_match_status check (
    (status = 'pending' and payout is null and settled_at is null)
    or (
      status in ('won', 'lost', 'void')
      and payout is not null
      and settled_at is not null
    )
  )
);

create index bets_user_placed_at_idx
  on public.bets (user_id, placed_at desc);

create index bets_event_status_idx
  on public.bets (event_id, status);

alter table public.bets enable row level security;

grant select on public.bets to authenticated;

create policy "Users can read their own bets"
  on public.bets
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

comment on table public.bets is
  'Bet inserts and settlement should be exposed through trusted logic that validates odds, event status, and simulated balance.';
