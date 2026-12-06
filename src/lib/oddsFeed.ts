export type CoreMarketType = 'moneyline' | 'spread' | 'total'

export type OddsApiOutcome = {
  name: string
  price: number
  point?: number
}

export type OddsApiMarket = {
  key: string
  outcomes: OddsApiOutcome[]
}

export type OddsApiEvent = {
  id: string
  sport_key: string
  commence_time: string
  home_team: string
  away_team: string
  bookmakers: Array<{
    markets: OddsApiMarket[]
  }>
}

export type OddsApiEventReference = {
  id: string
  sport_key: string
  commence_time: string
  home_team: string
  away_team: string
}

export type OddsApiScoreEvent = OddsApiEventReference & {
  completed: boolean
  scores: Array<{ name: string; score: string }> | null
}

export type ScheduledEventForOdds = {
  id: string
  odds_api_event_id?: string | null
  sport: string
  league: string | null
  home_team: string
  away_team: string
  starts_at: string
  status: string
}

export type ImportedOutcome = {
  outcome_key: string
  label: string
  odds: number
  line_value: number | null
}

export type ImportedMarket = {
  market_type: CoreMarketType
  name: string
  line_value: number | null
  outcomes: ImportedOutcome[]
}

export type ScoreMarket = {
  market_type: string
  line_value: number | string | null
  market_outcomes: Array<{
    id: string
    outcome_key: string
    line_value: number | string | null
    result: string
  }>
}

export type ResolvedScoreOutcome = {
  id: string
  result: 'won' | 'lost' | 'void'
}

export type CompletedGameScore = {
  homeScore: number
  awayScore: number
  result: 'home' | 'draw' | 'away'
}

export const ODDS_API_SPORTS = [
  { key: 'americanfootball_nfl', sport: 'Football', league: 'NFL', scoresSupported: true },
  { key: 'icehockey_nhl', sport: 'Hockey', league: 'NHL', scoresSupported: true },
  { key: 'soccer_epl', sport: 'Soccer', league: 'Premier League', scoresSupported: false },
  { key: 'soccer_usa_mls', sport: 'Soccer', league: 'MLS Cup Playoffs', scoresSupported: false },
  { key: 'mma_mixed_martial_arts', sport: 'UFC', league: 'UFC', scoresSupported: false },
] as const

const MATCH_TIME_TOLERANCE_MILLISECONDS = 5 * 60 * 1000
const API_MARKET_NAMES: Record<CoreMarketType, string> = {
  moneyline: 'Moneyline (best US odds)',
  spread: 'Spread (best US odds)',
  total: 'Total (best US odds)',
}

function normalizeName(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function matchesLeague(
  event: ScheduledEventForOdds,
  sport: (typeof ODDS_API_SPORTS)[number],
) {
  if (event.sport !== sport.sport || !event.league) return false
  if (sport.key === 'mma_mixed_martial_arts') {
    return event.league.toLowerCase().startsWith('ufc')
  }
  return event.league === sport.league
}

export function matchOddsEventToScheduled(
  oddsEvent: OddsApiEvent,
  events: ScheduledEventForOdds[],
) {
  return matchProviderEventToRows(oddsEvent, events, ['scheduled'])
}

export function matchOddsEventToExisting(
  oddsEvent: OddsApiEventReference,
  events: ScheduledEventForOdds[],
) {
  return matchProviderEventToRows(oddsEvent, events, ['scheduled', 'live'])
}

function matchProviderEventToRows(
  oddsEvent: OddsApiEventReference,
  events: ScheduledEventForOdds[],
  allowedStatuses: string[],
) {
  const sport = ODDS_API_SPORTS.find(({ key }) => key === oddsEvent.sport_key)
  if (!sport) return null

  const startTime = Date.parse(oddsEvent.commence_time)
  if (!Number.isFinite(startTime)) return null

  const homeTeam = normalizeName(oddsEvent.home_team)
  const awayTeam = normalizeName(oddsEvent.away_team)
  const matches = events.filter((event) => {
    const eventTime = Date.parse(event.starts_at)
    return allowedStatuses.includes(event.status)
      && matchesLeague(event, sport)
      && normalizeName(event.home_team) === homeTeam
      && normalizeName(event.away_team) === awayTeam
      && Number.isFinite(eventTime)
      && Math.abs(eventTime - startTime) <= MATCH_TIME_TOLERANCE_MILLISECONDS
  })

  return matches.length === 1 ? matches[0] : null
}

function getNumericScore(value: string) {
  if (value.trim() === '') return null
  const score = Number(value)
  return Number.isFinite(score) && score >= 0 ? score : null
}

function getLineValue(value: number | string | null) {
  if (value === null) return null
  const line = Number(value)
  return Number.isFinite(line) ? line : null
}

export function getCompletedGameScore(
  scoreEvent: OddsApiScoreEvent,
): CompletedGameScore | null {
  if (!scoreEvent.completed || !scoreEvent.scores) return null

  const homeScores = scoreEvent.scores.filter(
    (score) => normalizeName(score.name) === normalizeName(scoreEvent.home_team),
  )
  const awayScores = scoreEvent.scores.filter(
    (score) => normalizeName(score.name) === normalizeName(scoreEvent.away_team),
  )
  if (homeScores.length !== 1 || awayScores.length !== 1) return null

  const homeScore = getNumericScore(homeScores[0].score)
  const awayScore = getNumericScore(awayScores[0].score)
  if (homeScore === null || awayScore === null) return null

  return {
    homeScore,
    awayScore,
    result: homeScore === awayScore ? 'draw' : homeScore > awayScore ? 'home' : 'away',
  }
}

export function resolveGameScoreOutcomes(
  scoreEvent: OddsApiScoreEvent,
  markets: ScoreMarket[],
): ResolvedScoreOutcome[] {
  const score = getCompletedGameScore(scoreEvent)
  if (!score) return []

  const { homeScore, awayScore, result: winner } = score
  const totalScore = homeScore + awayScore
  const resolved: ResolvedScoreOutcome[] = []

  for (const market of markets) {
    for (const outcome of market.market_outcomes) {
      if (outcome.result !== 'pending') continue

      if (market.market_type === 'moneyline') {
        if (!['home', 'away', 'draw'].includes(outcome.outcome_key)) continue
        const hasDrawSelection = market.market_outcomes.some((item) => item.outcome_key === 'draw')
        resolved.push({
          id: outcome.id,
          result: winner === 'draw' && !hasDrawSelection
            ? 'void'
            : outcome.outcome_key === winner ? 'won' : 'lost',
        })
        continue
      }

      if (market.market_type === 'spread') {
        if (outcome.outcome_key !== 'home' && outcome.outcome_key !== 'away') continue
        const line = getLineValue(outcome.line_value ?? market.line_value)
        if (line === null) continue
        const adjustedScore = outcome.outcome_key === 'home'
          ? homeScore + line
          : awayScore + line
        const otherScore = outcome.outcome_key === 'home' ? awayScore : homeScore
        resolved.push({
          id: outcome.id,
          result: adjustedScore === otherScore
            ? 'void'
            : adjustedScore > otherScore ? 'won' : 'lost',
        })
        continue
      }

      if (market.market_type !== 'total') continue
      if (outcome.outcome_key !== 'over' && outcome.outcome_key !== 'under') continue
      const line = getLineValue(outcome.line_value ?? market.line_value)
      if (line === null) continue
      resolved.push({
        id: outcome.id,
        result: totalScore === line
          ? 'void'
          : (outcome.outcome_key === 'over') === (totalScore > line) ? 'won' : 'lost',
      })
    }
  }

  return resolved
}

function validPrice(outcome: OddsApiOutcome) {
  return Number.isFinite(outcome.price) && outcome.price > 1
}

function betterPrice(current: ImportedOutcome | undefined, next: ImportedOutcome) {
  return current === undefined || next.odds > current.odds ? next : current
}

function addBestOutcome(
  outcomes: Map<string, ImportedOutcome>,
  outcome: ImportedOutcome,
) {
  outcomes.set(
    outcome.outcome_key,
    betterPrice(outcomes.get(outcome.outcome_key), outcome),
  )
}

function teamOutcomeKey(name: string, event: OddsApiEvent) {
  const normalized = normalizeName(name)
  if (normalized === normalizeName(event.home_team)) return 'home'
  if (normalized === normalizeName(event.away_team)) return 'away'
  if (normalized === 'draw') return 'draw'
  return null
}

function getMarket(bookmaker: OddsApiEvent['bookmakers'][number], key: string) {
  return bookmaker.markets.find((market) => market.key === key)
}

export function buildImportedMarkets(event: OddsApiEvent): ImportedMarket[] {
  const moneylineOutcomes = new Map<string, ImportedOutcome>()
  const spreadGroups = new Map<string, {
    homePoint: number
    awayPoint: number
    outcomes: Map<string, ImportedOutcome>
  }>()
  const totalGroups = new Map<number, Map<string, ImportedOutcome>>()

  for (const bookmaker of event.bookmakers) {
    const moneyline = getMarket(bookmaker, 'h2h')
    for (const outcome of moneyline?.outcomes ?? []) {
      const key = teamOutcomeKey(outcome.name, event)
      if (!key || !validPrice(outcome)) continue
      const label = key === 'home'
        ? event.home_team
        : key === 'away'
          ? event.away_team
          : 'Draw'
      addBestOutcome(moneylineOutcomes, {
        outcome_key: key,
        label,
        odds: outcome.price,
        line_value: null,
      })
    }

    const spreads = getMarket(bookmaker, 'spreads')
    const homeSpread = spreads?.outcomes.find(
      (outcome) => teamOutcomeKey(outcome.name, event) === 'home',
    )
    const awaySpread = spreads?.outcomes.find(
      (outcome) => teamOutcomeKey(outcome.name, event) === 'away',
    )
    if (
      homeSpread
      && awaySpread
      && typeof homeSpread.point === 'number'
      && Number.isFinite(homeSpread.point)
      && typeof awaySpread.point === 'number'
      && Number.isFinite(awaySpread.point)
      && validPrice(homeSpread)
      && validPrice(awaySpread)
    ) {
      const homePoint = homeSpread.point
      const awayPoint = awaySpread.point
      const key = `${homePoint}:${awayPoint}`
      const group = spreadGroups.get(key) ?? {
        homePoint,
        awayPoint,
        outcomes: new Map<string, ImportedOutcome>(),
      }
      addBestOutcome(group.outcomes, {
        outcome_key: 'home',
        label: event.home_team,
        odds: homeSpread.price,
        line_value: homePoint,
      })
      addBestOutcome(group.outcomes, {
        outcome_key: 'away',
        label: event.away_team,
        odds: awaySpread.price,
        line_value: awayPoint,
      })
      spreadGroups.set(key, group)
    }

    const totals = getMarket(bookmaker, 'totals')
    for (const outcome of totals?.outcomes ?? []) {
      const key = outcome.name.toLowerCase()
      if (
        (key !== 'over' && key !== 'under')
        || typeof outcome.point !== 'number'
        || !Number.isFinite(outcome.point)
        || !validPrice(outcome)
      ) {
        continue
      }

      const point = outcome.point
      const outcomes = totalGroups.get(point) ?? new Map<string, ImportedOutcome>()
      addBestOutcome(outcomes, {
        outcome_key: key,
        label: key === 'over' ? 'Over' : 'Under',
        odds: outcome.price,
        line_value: point,
      })
      totalGroups.set(point, outcomes)
    }
  }

  const markets: ImportedMarket[] = []
  if (moneylineOutcomes.has('home') && moneylineOutcomes.has('away')) {
    markets.push({
      market_type: 'moneyline',
      name: API_MARKET_NAMES.moneyline,
      line_value: null,
      outcomes: [...moneylineOutcomes.values()],
    })
  }

  for (const group of spreadGroups.values()) {
    if (!group.outcomes.has('home') || !group.outcomes.has('away')) continue
    markets.push({
      market_type: 'spread',
      name: API_MARKET_NAMES.spread,
      line_value: group.homePoint,
      outcomes: [...group.outcomes.values()],
    })
  }

  for (const [point, outcomes] of totalGroups) {
    if (!outcomes.has('over') || !outcomes.has('under')) continue
    markets.push({
      market_type: 'total',
      name: API_MARKET_NAMES.total,
      line_value: point,
      outcomes: [...outcomes.values()],
    })
  }

  return markets
}
