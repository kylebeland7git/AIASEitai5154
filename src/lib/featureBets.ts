export type FeaturedBetSpec = {
  id: string
  dateKey: string
  sport: string
  league: string
  homeTeam: string
  awayTeam: string
  matchupLabel: string
  marketType: 'moneyline' | 'spread' | 'total' | 'player_prop'
  marketName: string
  marketLine: number | null
  playerName: string | null
  statType: string | null
  outcomeKey: string
  selectedTeam: string | null
  outcomeLine: number | null
  americanOdds: number
  pickLabel: string
}

export type FeaturedBetOutcome = {
  id: string
  outcome_key: string
  label: string
  odds: number
  line_value: number | null
  result: string
}

export type FeaturedBetMarket = {
  id: string
  market_type: FeaturedBetSpec['marketType']
  name: string
  period: string
  player_name: string | null
  stat_type: string | null
  line_value: number | null
  status: string
  market_outcomes: FeaturedBetOutcome[]
}

export type FeaturedBetEvent = {
  id: string
  sport: string
  league: string | null
  home_team: string
  away_team: string
  starts_at: string
  status: string
  event_markets: FeaturedBetMarket[]
}

export type DailyFeaturedBet = {
  spec: FeaturedBetSpec
  event: FeaturedBetEvent | null
  market: FeaturedBetMarket | null
  outcome: FeaturedBetOutcome | null
}

export const FEATURE_BET_DATES = ['2026-12-06', '2026-12-07'] as const
export const ACTIVE_FEATURE_BET_DATE = '2026-12-06'

export const FEATURED_BETS: readonly FeaturedBetSpec[] = [
  {
    id: 'dec-6-penguins-moneyline',
    dateKey: '2026-12-06',
    sport: 'Hockey',
    league: 'NHL',
    homeTeam: 'Pittsburgh Penguins',
    awayTeam: 'San Jose Sharks',
    matchupLabel: 'San Jose Sharks at Pittsburgh Penguins',
    marketType: 'moneyline',
    marketName: 'Featured Moneyline',
    marketLine: null,
    playerName: null,
    statType: null,
    outcomeKey: 'home',
    selectedTeam: 'Pittsburgh Penguins',
    outcomeLine: null,
    americanOdds: -145,
    pickLabel: 'Penguins ML',
  },
  {
    id: 'dec-6-predators-blues-over',
    dateKey: '2026-12-06',
    sport: 'Hockey',
    league: 'NHL',
    homeTeam: 'St. Louis Blues',
    awayTeam: 'Nashville Predators',
    matchupLabel: 'Nashville Predators at St. Louis Blues',
    marketType: 'total',
    marketName: 'Featured Total',
    marketLine: 5.5,
    playerName: null,
    statType: 'goals',
    outcomeKey: 'over',
    selectedTeam: null,
    outcomeLine: null,
    americanOdds: -110,
    pickLabel: 'Over 5.5 Goals',
  },
  {
    id: 'dec-6-mcdavid-points-over',
    dateKey: '2026-12-06',
    sport: 'Hockey',
    league: 'NHL',
    homeTeam: 'Chicago Blackhawks',
    awayTeam: 'Edmonton Oilers',
    matchupLabel: 'Edmonton Oilers at Chicago Blackhawks',
    marketType: 'player_prop',
    marketName: 'Featured Player Prop',
    marketLine: 1.5,
    playerName: 'Connor McDavid',
    statType: 'points',
    outcomeKey: 'over',
    selectedTeam: null,
    outcomeLine: null,
    americanOdds: -110,
    pickLabel: 'Connor McDavid Over 1.5 Points',
  },
  {
    id: 'dec-6-jets-moneyline',
    dateKey: '2026-12-06',
    sport: 'Hockey',
    league: 'NHL',
    homeTeam: 'Anaheim Ducks',
    awayTeam: 'Winnipeg Jets',
    matchupLabel: 'Winnipeg Jets at Anaheim Ducks',
    marketType: 'moneyline',
    marketName: 'Featured Moneyline',
    marketLine: null,
    playerName: null,
    statType: null,
    outcomeKey: 'away',
    selectedTeam: 'Winnipeg Jets',
    outcomeLine: null,
    americanOdds: -125,
    pickLabel: 'Jets ML',
  },
  {
    id: 'dec-6-bills-spread',
    dateKey: '2026-12-06',
    sport: 'Football',
    league: 'NFL',
    homeTeam: 'New England Patriots',
    awayTeam: 'Buffalo Bills',
    matchupLabel: 'Buffalo Bills at New England Patriots',
    marketType: 'spread',
    marketName: 'Featured Spread',
    marketLine: null,
    playerName: null,
    statType: null,
    outcomeKey: 'away',
    selectedTeam: 'Buffalo Bills',
    outcomeLine: -3.5,
    americanOdds: -110,
    pickLabel: 'Bills -3.5',
  },
  {
    id: 'dec-6-vikings-moneyline',
    dateKey: '2026-12-06',
    sport: 'Football',
    league: 'NFL',
    homeTeam: 'Minnesota Vikings',
    awayTeam: 'Carolina Panthers',
    matchupLabel: 'Carolina Panthers at Minnesota Vikings',
    marketType: 'moneyline',
    marketName: 'Featured Moneyline',
    marketLine: null,
    playerName: null,
    statType: null,
    outcomeKey: 'home',
    selectedTeam: 'Minnesota Vikings',
    outcomeLine: null,
    americanOdds: -250,
    pickLabel: 'Vikings ML',
  },
  {
    id: 'dec-7-rangers-moneyline',
    dateKey: '2026-12-07',
    sport: 'Hockey',
    league: 'NHL',
    homeTeam: 'New Jersey Devils',
    awayTeam: 'New York Rangers',
    matchupLabel: 'New York Rangers at New Jersey Devils',
    marketType: 'moneyline',
    marketName: 'Featured Moneyline',
    marketLine: null,
    playerName: null,
    statType: null,
    outcomeKey: 'home',
    selectedTeam: 'New York Rangers',
    outcomeLine: null,
    americanOdds: -120,
    pickLabel: 'Rangers ML',
  },
  {
    id: 'dec-7-avalanche-spread',
    dateKey: '2026-12-07',
    sport: 'Hockey',
    league: 'NHL',
    homeTeam: 'Colorado Avalanche',
    awayTeam: 'New York Islanders',
    matchupLabel: 'New York Islanders at Colorado Avalanche',
    marketType: 'spread',
    marketName: 'Featured Spread',
    marketLine: null,
    playerName: null,
    statType: null,
    outcomeKey: 'away',
    selectedTeam: 'Colorado Avalanche',
    outcomeLine: -1.5,
    americanOdds: 120,
    pickLabel: 'Avalanche -1.5',
  },
  {
    id: 'dec-7-lightning-moneyline',
    dateKey: '2026-12-07',
    sport: 'Hockey',
    league: 'NHL',
    homeTeam: 'Columbus Blue Jackets',
    awayTeam: 'Tampa Bay Lightning',
    matchupLabel: 'Tampa Bay Lightning at Columbus Blue Jackets',
    marketType: 'moneyline',
    marketName: 'Featured Moneyline',
    marketLine: null,
    playerName: null,
    statType: null,
    outcomeKey: 'home',
    selectedTeam: 'Tampa Bay Lightning',
    outcomeLine: null,
    americanOdds: -150,
    pickLabel: 'Lightning ML',
  },
  {
    id: 'dec-7-rangers-devils-under',
    dateKey: '2026-12-07',
    sport: 'Hockey',
    league: 'NHL',
    homeTeam: 'New Jersey Devils',
    awayTeam: 'New York Rangers',
    matchupLabel: 'New York Rangers at New Jersey Devils',
    marketType: 'total',
    marketName: 'Featured Total',
    marketLine: 6.5,
    playerName: null,
    statType: 'goals',
    outcomeKey: 'under',
    selectedTeam: null,
    outcomeLine: null,
    americanOdds: -115,
    pickLabel: 'Under 6.5 Goals',
  },
  {
    id: 'dec-7-lightning-blue-jackets-over',
    dateKey: '2026-12-07',
    sport: 'Hockey',
    league: 'NHL',
    homeTeam: 'Columbus Blue Jackets',
    awayTeam: 'Tampa Bay Lightning',
    matchupLabel: 'Tampa Bay Lightning at Columbus Blue Jackets',
    marketType: 'total',
    marketName: 'Featured Total',
    marketLine: 5.5,
    playerName: null,
    statType: 'goals',
    outcomeKey: 'over',
    selectedTeam: null,
    outcomeLine: null,
    americanOdds: -110,
    pickLabel: 'Over 5.5 Goals',
  },
  {
    id: 'dec-7-seahawks-spread',
    dateKey: '2026-12-07',
    sport: 'Football',
    league: 'NFL',
    homeTeam: 'Seattle Seahawks',
    awayTeam: 'Dallas Cowboys',
    matchupLabel: 'Dallas Cowboys at Seattle Seahawks',
    marketType: 'spread',
    marketName: 'Featured Spread',
    marketLine: null,
    playerName: null,
    statType: null,
    outcomeKey: 'home',
    selectedTeam: 'Seattle Seahawks',
    outcomeLine: -2.5,
    americanOdds: -110,
    pickLabel: 'Seahawks -2.5',
  },
]

export function getEasternDateKey(date: Date) {
  if (!Number.isFinite(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const part = (type: 'year' | 'month' | 'day') =>
    parts.find((value) => value.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function formatEasternDateLabel(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))
}

export function formatEasternEventTime(startsAt: string) {
  return new Date(startsAt).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })
}

export function americanOddsToDecimal(americanOdds: number) {
  if (!Number.isFinite(americanOdds) || americanOdds === 0) {
    throw new RangeError('American odds must be a non-zero finite number.')
  }
  return americanOdds > 0
    ? 1 + americanOdds / 100
    : 1 + 100 / Math.abs(americanOdds)
}

export function formatAmericanOdds(decimalOdds: number | null) {
  if (decimalOdds === null || !Number.isFinite(decimalOdds) || decimalOdds <= 1) return '—'
  const americanOdds = decimalOdds >= 2
    ? Math.round((decimalOdds - 1) * 100)
    : -Math.round(100 / (decimalOdds - 1))
  return americanOdds > 0 ? `+${americanOdds}` : String(americanOdds)
}

function normalizeName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function isSameLine(first: number | null, second: number | null) {
  if (first === null || second === null) return first === second
  return Math.abs(first - second) < 0.001
}

export function getDailyFeaturedBets(
  events: FeaturedBetEvent[],
  dateKey: string,
): DailyFeaturedBet[] {
  return FEATURED_BETS
    .filter((spec) => spec.dateKey === dateKey)
    .map((spec) => {
      const eventMatches = events.filter((event) =>
        event.league === spec.league
        && (
          normalizeName(event.home_team) === normalizeName(spec.homeTeam)
          && normalizeName(event.away_team) === normalizeName(spec.awayTeam)
          || normalizeName(event.home_team) === normalizeName(spec.awayTeam)
          && normalizeName(event.away_team) === normalizeName(spec.homeTeam)
        )
        && getEasternDateKey(new Date(event.starts_at)) === spec.dateKey,
      )
      const event = eventMatches.length === 1 ? eventMatches[0] : null
      const marketMatches = event?.event_markets.filter((market) =>
        market.market_type === spec.marketType
        && market.name === spec.marketName
        && market.period === 'full_game'
        && market.player_name === spec.playerName
        && market.stat_type === spec.statType
        && (spec.marketType === 'spread' || isSameLine(market.line_value, spec.marketLine)),
      ) ?? []
      const market = marketMatches.length === 1 ? marketMatches[0] : null
      const selectedOutcomeKey = event && spec.selectedTeam
        ? normalizeName(event.home_team) === normalizeName(spec.selectedTeam) ? 'home' : 'away'
        : spec.outcomeKey
      const outcomeMatches = market?.market_outcomes.filter((outcome) =>
        outcome.outcome_key === selectedOutcomeKey
        && isSameLine(outcome.line_value, spec.outcomeLine)
        && Math.abs(outcome.odds - americanOddsToDecimal(spec.americanOdds)) < 0.001,
      ) ?? []

      return {
        spec,
        event,
        market,
        outcome: outcomeMatches.length === 1 ? outcomeMatches[0] : null,
      }
    })
}
