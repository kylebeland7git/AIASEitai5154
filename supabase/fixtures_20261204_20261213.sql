-- User-supplied fixtures, interpreted in America/New_York (EST, UTC-05:00).
-- This imports event rows only; no odds, market outcomes, or user bets were supplied.
-- Safe to rerun: an event with the same sport, league, teams, and start time is skipped.
with fixtures (sport, league, home_team, away_team, starts_at) as (
  values
    ('Hockey', 'NHL', 'New York Islanders', 'San Jose Sharks', '2026-12-04 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'St. Louis Blues', 'Chicago Blackhawks', '2026-12-04 20:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Vancouver Canucks', 'Buffalo Sabres', '2026-12-04 21:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Anaheim Ducks', 'Seattle Kraken', '2026-12-04 22:00:00-05:00'::timestamptz),

    ('Hockey', 'NHL', 'Boston Bruins', 'Detroit Red Wings', '2026-12-05 13:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Montreal Canadiens', 'Florida Panthers', '2026-12-05 13:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Nashville Predators', 'Columbus Blue Jackets', '2026-12-05 14:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Pittsburgh Penguins', 'New Jersey Devils', '2026-12-05 15:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Calgary Flames', 'Washington Capitals', '2026-12-05 15:30:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Ottawa Senators', 'Tampa Bay Lightning', '2026-12-05 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'New York Rangers', 'Colorado Avalanche', '2026-12-05 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Carolina Hurricanes', 'Toronto Maple Leafs', '2026-12-05 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Vegas Golden Knights', 'Winnipeg Jets', '2026-12-05 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Minnesota Wild', 'Philadelphia Flyers', '2026-12-05 20:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Los Angeles Kings', 'Utah Mammoth', '2026-12-05 22:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Vancouver Canucks', 'Dallas Stars', '2026-12-05 22:00:00-05:00'::timestamptz),

    ('Hockey', 'NHL', 'Pittsburgh Penguins', 'San Jose Sharks', '2026-12-06 15:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'St. Louis Blues', 'Nashville Predators', '2026-12-06 17:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Montreal Canadiens', 'Ottawa Senators', '2026-12-06 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Chicago Blackhawks', 'Edmonton Oilers', '2026-12-06 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Anaheim Ducks', 'Winnipeg Jets', '2026-12-06 20:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Seattle Kraken', 'Buffalo Sabres', '2026-12-06 20:00:00-05:00'::timestamptz),

    ('Hockey', 'NHL', 'New York Islanders', 'Colorado Avalanche', '2026-12-07 13:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Tampa Bay Lightning', 'Columbus Blue Jackets', '2026-12-07 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'New York Rangers', 'New Jersey Devils', '2026-12-07 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Vancouver Canucks', 'Washington Capitals', '2026-12-07 21:00:00-05:00'::timestamptz),

    ('Hockey', 'NHL', 'Montreal Canadiens', 'Vegas Golden Knights', '2026-12-08 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Ottawa Senators', 'Anaheim Ducks', '2026-12-08 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Florida Panthers', 'Boston Bruins', '2026-12-08 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Carolina Hurricanes', 'New York Rangers', '2026-12-08 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Winnipeg Jets', 'Philadelphia Flyers', '2026-12-08 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Pittsburgh Penguins', 'Chicago Blackhawks', '2026-12-08 19:30:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'St. Louis Blues', 'Colorado Avalanche', '2026-12-08 20:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Calgary Flames', 'Nashville Predators', '2026-12-08 20:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Minnesota Wild', 'Edmonton Oilers', '2026-12-08 20:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'San Jose Sharks', 'Seattle Kraken', '2026-12-08 22:00:00-05:00'::timestamptz),

    ('Hockey', 'NHL', 'New Jersey Devils', 'Detroit Red Wings', '2026-12-09 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Dallas Stars', 'Toronto Maple Leafs', '2026-12-09 19:30:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Los Angeles Kings', 'San Jose Sharks', '2026-12-09 21:30:00-05:00'::timestamptz),

    ('Hockey', 'NHL', 'Buffalo Sabres', 'Edmonton Oilers', '2026-12-10 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Montreal Canadiens', 'Anaheim Ducks', '2026-12-10 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Ottawa Senators', 'Vegas Golden Knights', '2026-12-10 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Tampa Bay Lightning', 'Boston Bruins', '2026-12-10 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Florida Panthers', 'Pittsburgh Penguins', '2026-12-10 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'New York Islanders', 'Calgary Flames', '2026-12-10 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Columbus Blue Jackets', 'Minnesota Wild', '2026-12-10 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Winnipeg Jets', 'Chicago Blackhawks', '2026-12-10 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Utah Mammoth', 'St. Louis Blues', '2026-12-10 21:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Vancouver Canucks', 'Nashville Predators', '2026-12-10 21:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Seattle Kraken', 'Washington Capitals', '2026-12-10 21:30:00-05:00'::timestamptz),

    ('Hockey', 'NHL', 'Detroit Red Wings', 'New York Rangers', '2026-12-11 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Philadelphia Flyers', 'Calgary Flames', '2026-12-11 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Carolina Hurricanes', 'New York Islanders', '2026-12-11 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'San Jose Sharks', 'Los Angeles Kings', '2026-12-11 22:00:00-05:00'::timestamptz),

    ('Hockey', 'NHL', 'Boston Bruins', 'New Jersey Devils', '2026-12-12 13:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Columbus Blue Jackets', 'Montreal Canadiens', '2026-12-12 13:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Tampa Bay Lightning', 'Pittsburgh Penguins', '2026-12-12 15:30:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Minnesota Wild', 'Winnipeg Jets', '2026-12-12 15:30:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Buffalo Sabres', 'Anaheim Ducks', '2026-12-12 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Toronto Maple Leafs', 'Vegas Golden Knights', '2026-12-12 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Ottawa Senators', 'Edmonton Oilers', '2026-12-12 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Detroit Red Wings', 'Florida Panthers', '2026-12-12 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Chicago Blackhawks', 'Utah Mammoth', '2026-12-12 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Dallas Stars', 'St. Louis Blues', '2026-12-12 20:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Colorado Avalanche', 'Washington Capitals', '2026-12-12 21:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Los Angeles Kings', 'Vancouver Canucks', '2026-12-12 22:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Seattle Kraken', 'Nashville Predators', '2026-12-12 22:00:00-05:00'::timestamptz),

    ('Hockey', 'NHL', 'Carolina Hurricanes', 'Boston Bruins', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'New York Rangers', 'Columbus Blue Jackets', '2026-12-13 18:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'Toronto Maple Leafs', 'Anaheim Ducks', '2026-12-13 19:00:00-05:00'::timestamptz),
    ('Hockey', 'NHL', 'St. Louis Blues', 'Tampa Bay Lightning', '2026-12-13 20:00:00-05:00'::timestamptz),

    ('Football', 'NFL', 'Atlanta Falcons', 'Detroit Lions', '2026-12-06 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Chicago Bears', 'Jacksonville Jaguars', '2026-12-06 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Cleveland Browns', 'Cincinnati Bengals', '2026-12-06 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'New Orleans Saints', 'Green Bay Packers', '2026-12-06 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Tampa Bay Buccaneers', 'Los Angeles Chargers', '2026-12-06 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'New York Giants', 'San Francisco 49ers', '2026-12-06 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Tennessee Titans', 'Washington Commanders', '2026-12-06 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Denver Broncos', 'Miami Dolphins', '2026-12-06 16:05:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Arizona Cardinals', 'Philadelphia Eagles', '2026-12-06 16:05:00-05:00'::timestamptz),
    ('Football', 'NFL', 'New England Patriots', 'Buffalo Bills', '2026-12-06 16:25:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Minnesota Vikings', 'Carolina Panthers', '2026-12-06 16:25:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Pittsburgh Steelers', 'Houston Texans', '2026-12-06 20:20:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Seattle Seahawks', 'Dallas Cowboys', '2026-12-07 20:15:00-05:00'::timestamptz),
    ('Football', 'NFL', 'New England Patriots', 'Minnesota Vikings', '2026-12-10 20:15:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Baltimore Ravens', 'Tampa Bay Buccaneers', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Carolina Panthers', 'New Orleans Saints', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Cleveland Browns', 'Atlanta Falcons', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Detroit Lions', 'Tennessee Titans', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Miami Dolphins', 'Chicago Bears', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'New York Jets', 'Denver Broncos', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Philadelphia Eagles', 'Indianapolis Colts', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Washington Commanders', 'Houston Texans', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Cincinnati Bengals', 'Kansas City Chiefs', '2026-12-13 13:00:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Las Vegas Raiders', 'Los Angeles Chargers', '2026-12-13 16:05:00-05:00'::timestamptz),
    ('Football', 'NFL', 'San Francisco 49ers', 'Los Angeles Rams', '2026-12-13 16:25:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Seattle Seahawks', 'New York Giants', '2026-12-13 16:25:00-05:00'::timestamptz),
    ('Football', 'NFL', 'Green Bay Packers', 'Buffalo Bills', '2026-12-13 20:20:00-05:00'::timestamptz),

    ('Soccer', 'MLS Cup Playoffs', 'New England Revolution', 'Columbus Crew', '2026-12-05 19:30:00-05:00'::timestamptz),
    ('Soccer', 'MLS Cup Playoffs', 'Charlotte FC', 'FC Cincinnati', '2026-12-06 12:00:00-05:00'::timestamptz),
    ('Soccer', 'MLS Cup Playoffs', 'FC Dallas', 'St. Louis City SC', '2026-12-06 15:30:00-05:00'::timestamptz),
    ('Soccer', 'MLS Cup Playoffs', 'Vancouver Whitecaps', 'San Jose Earthquakes', '2026-12-06 18:30:00-05:00'::timestamptz),

    ('Soccer', 'Premier League', 'Chelsea', 'Liverpool', '2026-12-05 07:30:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Aston Villa', 'Crystal Palace', '2026-12-05 10:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Bournemouth', 'Hull City', '2026-12-05 10:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Leeds United', 'Ipswich Town', '2026-12-05 10:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Manchester United', 'Coventry City', '2026-12-05 10:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Nottingham Forest', 'Brighton', '2026-12-05 12:30:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Brentford', 'Manchester City', '2026-12-05 15:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Everton', 'Fulham', '2026-12-06 09:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Newcastle United', 'Sunderland', '2026-12-06 09:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Tottenham', 'Arsenal', '2026-12-06 11:30:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Fulham', 'Brentford', '2026-12-12 10:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Hull City', 'Tottenham', '2026-12-12 10:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Ipswich Town', 'Newcastle United', '2026-12-12 10:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Liverpool', 'Leeds United', '2026-12-12 10:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Manchester City', 'Chelsea', '2026-12-12 12:30:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Arsenal', 'Bournemouth', '2026-12-13 09:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Brighton', 'Everton', '2026-12-13 09:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Sunderland', 'Nottingham Forest', '2026-12-13 09:00:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Coventry City', 'Aston Villa', '2026-12-13 11:30:00-05:00'::timestamptz),
    ('Soccer', 'Premier League', 'Crystal Palace', 'Manchester United', '2026-12-13 14:00:00-05:00'::timestamptz),

    ('UFC', 'UFC Fight Night: Adesanya vs. Kopylov', 'Israel Adesanya', 'Roman Kopylov', '2026-12-05 13:00:00-05:00'::timestamptz),
    ('UFC', 'UFC Fight Night: Adesanya vs. Kopylov', 'Ian Machado Garry', 'Yaroslav Amosov', '2026-12-05 13:00:00-05:00'::timestamptz),
    ('UFC', 'UFC 335: Oliveira vs. Lopes', 'Charles Oliveira', 'Diego Lopes', '2026-12-12 21:00:00-05:00'::timestamptz),
    ('UFC', 'UFC 335: Oliveira vs. Lopes', 'Alex Pereira', 'Sergei Pavlovich', '2026-12-12 21:00:00-05:00'::timestamptz)
),
inserted as (
  insert into public.events (
    sport,
    league,
    home_team,
    away_team,
    starts_at,
    status
  )
  select
    fixture.sport,
    fixture.league,
    fixture.home_team,
    fixture.away_team,
    fixture.starts_at,
    'scheduled'
  from fixtures as fixture
  where not exists (
    select 1
    from public.events as existing
    where existing.sport = fixture.sport
      and existing.league = fixture.league
      and existing.home_team = fixture.home_team
      and existing.away_team = fixture.away_team
      and existing.starts_at = fixture.starts_at
  )
  returning id
)
select count(*) as inserted_fixture_count
from inserted;
