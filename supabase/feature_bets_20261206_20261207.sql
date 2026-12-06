-- Curated SmartDice feature lines for December 6-7, 2026 (Eastern Time).
-- Apply after the event fixture schedule and market/parlay migration.
begin;

with picks (
  date_key,
  sport,
  league,
  home_team,
  away_team,
  selected_team,
  market_type,
  market_name,
  player_name,
  stat_type,
  market_line,
  outcome_key,
  outcome_label,
  outcome_line,
  american_odds
) as (
  values
    ('2026-12-06', 'Hockey', 'NHL', 'Pittsburgh Penguins', 'San Jose Sharks', 'Pittsburgh Penguins',
      'moneyline', 'Featured Moneyline', null, null, null, 'home', 'Pittsburgh Penguins', null, -145),
    ('2026-12-06', 'Hockey', 'NHL', 'St. Louis Blues', 'Nashville Predators', null,
      'total', 'Featured Total', null, 'goals', 5.5, 'over', 'Over', null, -110),
    ('2026-12-06', 'Hockey', 'NHL', 'Chicago Blackhawks', 'Edmonton Oilers', null,
      'player_prop', 'Featured Player Prop', 'Connor McDavid', 'points', 1.5, 'over', 'Over', null, -110),
    ('2026-12-06', 'Hockey', 'NHL', 'Anaheim Ducks', 'Winnipeg Jets', 'Winnipeg Jets',
      'moneyline', 'Featured Moneyline', null, null, null, 'away', 'Winnipeg Jets', null, -125),
    ('2026-12-06', 'Football', 'NFL', 'New England Patriots', 'Buffalo Bills', 'Buffalo Bills',
      'spread', 'Featured Spread', null, null, null, 'away', 'Buffalo Bills', -3.5, -110),
    ('2026-12-06', 'Football', 'NFL', 'Minnesota Vikings', 'Carolina Panthers', 'Minnesota Vikings',
      'moneyline', 'Featured Moneyline', null, null, null, 'home', 'Minnesota Vikings', null, -250),
    ('2026-12-07', 'Hockey', 'NHL', 'New Jersey Devils', 'New York Rangers', 'New York Rangers',
      'moneyline', 'Featured Moneyline', null, null, null, 'home', 'New York Rangers', null, -120),
    ('2026-12-07', 'Hockey', 'NHL', 'Colorado Avalanche', 'New York Islanders', 'Colorado Avalanche',
      'spread', 'Featured Spread', null, null, null, 'away', 'Colorado Avalanche', -1.5, 120),
    ('2026-12-07', 'Hockey', 'NHL', 'Columbus Blue Jackets', 'Tampa Bay Lightning', 'Tampa Bay Lightning',
      'moneyline', 'Featured Moneyline', null, null, null, 'home', 'Tampa Bay Lightning', null, -150),
    ('2026-12-07', 'Hockey', 'NHL', 'New Jersey Devils', 'New York Rangers', null,
      'total', 'Featured Total', null, 'goals', 6.5, 'under', 'Under', null, -115),
    ('2026-12-07', 'Hockey', 'NHL', 'Columbus Blue Jackets', 'Tampa Bay Lightning', null,
      'total', 'Featured Total', null, 'goals', 5.5, 'over', 'Over', null, -110),
    ('2026-12-07', 'Football', 'NFL', 'Seattle Seahawks', 'Dallas Cowboys', 'Seattle Seahawks',
      'spread', 'Featured Spread', null, null, null, 'home', 'Seattle Seahawks', -2.5, -110)
),
target_events as (
  select
    picks.*,
    event.id as event_id,
    event.home_team as event_home_team
  from picks
  join public.events as event
    on event.sport = picks.sport
    and event.league = picks.league
    and (
      event.home_team = picks.home_team
      and event.away_team = picks.away_team
      or event.home_team = picks.away_team
      and event.away_team = picks.home_team
    )
    and event.starts_at >= (picks.date_key || ' 00:00:00 America/New_York')::timestamptz
    and event.starts_at < ((picks.date_key::date + 1)::text || ' 00:00:00 America/New_York')::timestamptz
),
inserted_markets as (
  insert into public.event_markets (
    event_id,
    market_type,
    name,
    period,
    player_name,
    stat_type,
    line_value
  )
  select
    event_id,
    market_type,
    market_name,
    'full_game',
    player_name,
    stat_type,
    market_line
  from target_events
  where not exists (
    select 1
    from public.event_markets as existing
    where existing.event_id = target_events.event_id
      and existing.market_type = target_events.market_type
      and existing.name = target_events.market_name
      and existing.period = 'full_game'
      and existing.player_name is not distinct from target_events.player_name
      and existing.stat_type is not distinct from target_events.stat_type
      and existing.line_value is not distinct from target_events.market_line
  )
  returning id, event_id, market_type, name, period, player_name, stat_type, line_value
),
target_markets as (
  select
    target_events.*,
    inserted.id as market_id
  from target_events
  join inserted_markets as inserted
    on inserted.event_id = target_events.event_id
    and inserted.market_type = target_events.market_type
    and inserted.name = target_events.market_name
    and inserted.period = 'full_game'
    and inserted.player_name is not distinct from target_events.player_name
    and inserted.stat_type is not distinct from target_events.stat_type
    and inserted.line_value is not distinct from target_events.market_line
  union all
  select
    target_events.*,
    market.id as market_id
  from target_events
  join public.event_markets as market
    on market.event_id = target_events.event_id
    and market.market_type = target_events.market_type
    and market.name = target_events.market_name
    and market.period = 'full_game'
    and market.player_name is not distinct from target_events.player_name
    and market.stat_type is not distinct from target_events.stat_type
    and market.line_value is not distinct from target_events.market_line
  where not exists (
    select 1
    from inserted_markets as inserted
    where inserted.event_id = target_events.event_id
      and inserted.market_type = target_events.market_type
      and inserted.name = target_events.market_name
      and inserted.period = 'full_game'
      and inserted.player_name is not distinct from target_events.player_name
      and inserted.stat_type is not distinct from target_events.stat_type
      and inserted.line_value is not distinct from target_events.market_line
  )
),
inserted_outcomes as (
  insert into public.market_outcomes (
    market_id,
    outcome_key,
    label,
    odds,
    line_value
  )
  select
    target_markets.market_id,
    case
      when target_markets.selected_team is null then target_markets.outcome_key
      when target_markets.event_home_team = target_markets.selected_team then 'home'
      else 'away'
    end,
    target_markets.outcome_label,
    case
      when target_markets.american_odds > 0
        then 1 + target_markets.american_odds::numeric / 100
      else 1 + 100::numeric / abs(target_markets.american_odds)
    end,
    target_markets.outcome_line
  from target_markets
  where not exists (
    select 1
    from public.market_outcomes as existing
    where existing.market_id = target_markets.market_id
      and existing.outcome_key = target_markets.outcome_key
  )
  returning id
)
select
  (select count(*) from target_events) as matched_feature_events,
  (select count(*) from target_markets) as matched_feature_markets,
  (select count(*) from inserted_outcomes) as inserted_feature_outcomes;

commit;
