insert into public.events (
  sport,
  league,
  home_team,
  away_team,
  starts_at,
  status
)
select
  samples.sport,
  samples.league,
  samples.home_team,
  samples.away_team,
  samples.starts_at,
  'scheduled'
from (
  values
    (
      'Soccer',
      'Practice League',
      'North City FC',
      'Southport United',
      now() + interval '1 day'
    ),
    (
      'Basketball',
      'Practice League',
      'Metro Comets',
      'Harbor Wolves',
      now() + interval '2 days'
    ),
    (
      'Baseball',
      'Practice League',
      'Pine Valley',
      'Lakeview',
      now() + interval '3 days'
    )
) as samples(sport, league, home_team, away_team, starts_at)
where not exists (
  select 1
  from public.events as existing
  where existing.home_team = samples.home_team
    and existing.away_team = samples.away_team
    and existing.starts_at > now()
);

insert into public.event_markets (
  event_id,
  market_type,
  name,
  period
)
select
  event.id,
  'moneyline',
  'Moneyline',
  'full_game'
from public.events as event
where event.home_team in ('North City FC', 'Metro Comets', 'Pine Valley')
  and event.away_team in ('Southport United', 'Harbor Wolves', 'Lakeview')
  and not exists (
    select 1
    from public.event_markets as existing
    where existing.event_id = event.id
      and existing.market_type = 'moneyline'
      and existing.name = 'Moneyline'
      and existing.period = 'full_game'
  );

insert into public.market_outcomes (market_id, outcome_key, label, odds)
select
  market.id,
  outcome.outcome_key,
  outcome.label,
  outcome.odds
from public.event_markets as market
join public.events as event on event.id = market.event_id
cross join lateral (
  values
    ('home', event.home_team, 2.10::numeric),
    (
      'draw',
      'Draw',
      case when event.sport = 'Soccer' then 3.25::numeric else null::numeric end
    ),
    (
      'away',
      event.away_team,
      case when event.sport = 'Soccer' then 3.40::numeric
        when event.sport = 'Basketball' then 2.05::numeric
        else 1.75::numeric
      end
    )
) as outcome(outcome_key, label, odds)
where market.market_type = 'moneyline'
  and market.name = 'Moneyline'
  and market.period = 'full_game'
  and event.home_team in ('North City FC', 'Metro Comets', 'Pine Valley')
  and event.away_team in ('Southport United', 'Harbor Wolves', 'Lakeview')
  and outcome.odds is not null
  and not exists (
    select 1
    from public.market_outcomes as existing
    where existing.market_id = market.id
      and existing.outcome_key = outcome.outcome_key
  );
