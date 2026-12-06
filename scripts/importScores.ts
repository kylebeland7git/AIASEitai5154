import { createClient } from '@supabase/supabase-js'
import process from 'node:process'
import {
  getCompletedGameScore,
  matchOddsEventToExisting,
  ODDS_API_SPORTS,
  resolveGameScoreOutcomes,
  type OddsApiScoreEvent,
  type ScheduledEventForOdds,
  type ScoreMarket,
} from '../src/lib/oddsFeed.ts'

type EventMarketRow = {
  id: string
  market_type: string
  line_value: number | string | null
  status: string
}

type MarketOutcomeRow = {
  id: string
  market_id: string
  outcome_key: string
  line_value: number | string | null
  result: string
}

function getRequiredEnvironmentVariable(name: string) {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Set ${name} in .env.odds.local.`)
  }
  return value
}

const apiKey = getRequiredEnvironmentVariable('THE_ODDS_API_KEY')
const supabaseUrl = getRequiredEnvironmentVariable('SUPABASE_URL')
const serviceRoleKey = getRequiredEnvironmentVariable('SUPABASE_SERVICE_ROLE_KEY')
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false },
})

async function fetchSportScores(sportKey: string): Promise<OddsApiScoreEvent[]> {
  const url = new URL(`https://api.the-odds-api.com/v4/sports/${sportKey}/scores`)
  url.searchParams.set('daysFrom', '3')
  url.searchParams.set('includeScores', 'true')
  url.searchParams.set('dateFormat', 'iso')

  const response = await fetch(url, { headers: { 'x-api-key': apiKey } })
  const body = await response.text()
  if (!response.ok) {
    throw new Error(
      `The Odds API score request for ${sportKey} failed (${response.status}): ${body}`,
    )
  }

  const events: unknown = JSON.parse(body)
  if (!Array.isArray(events)) {
    throw new Error(`The Odds API returned an invalid score list for ${sportKey}.`)
  }

  const remaining = response.headers.get('x-requests-remaining')
  const used = response.headers.get('x-requests-used')
  console.log(
    `${sportKey}: ${events.length} score events; quota used ${used ?? 'unknown'}, remaining ${remaining ?? 'unknown'}.`,
  )
  return events as OddsApiScoreEvent[]
}

async function getRecentEvents() {
  const recentCutoff = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase
    .from('events')
    .select('id, odds_api_event_id, sport, league, home_team, away_team, starts_at, status')
    .gte('starts_at', recentCutoff)
    .in('status', ['scheduled', 'live', 'completed'])
  if (error) throw new Error(`Could not load recent events: ${error.message}`)
  return (data ?? []) as ScheduledEventForOdds[]
}

async function getEventMarkets(eventId: string) {
  const { data, error } = await supabase
    .from('event_markets')
    .select('id, market_type, line_value, status')
    .eq('event_id', eventId)
    .eq('period', 'full_game')
    .in('name', [
      'Moneyline (best US odds)',
      'Spread (best US odds)',
      'Total (best US odds)',
    ])
  if (error) throw new Error(`Could not load game markets for event ${eventId}: ${error.message}`)
  return (data ?? []) as EventMarketRow[]
}

async function resolveEvent(event: ScheduledEventForOdds, scoreEvent: OddsApiScoreEvent) {
  const score = getCompletedGameScore(scoreEvent)
  if (!score) return false

  const markets = await getEventMarkets(event.id)
  const marketIds = markets.map((market) => market.id)
  let outcomes: MarketOutcomeRow[] = []
  if (marketIds.length > 0) {
    const { data, error } = await supabase
      .from('market_outcomes')
      .select('id, market_id, outcome_key, line_value, result')
      .in('market_id', marketIds)
    if (error) throw new Error(`Could not load game outcomes for event ${event.id}: ${error.message}`)
    outcomes = (data ?? []) as MarketOutcomeRow[]
  }

  const groupedOutcomes = new Map<string, MarketOutcomeRow[]>()
  for (const outcome of outcomes) {
    const group = groupedOutcomes.get(outcome.market_id) ?? []
    group.push(outcome)
    groupedOutcomes.set(outcome.market_id, group)
  }
  const scoreMarkets: ScoreMarket[] = markets.map((market) => ({
    market_type: market.market_type,
    line_value: market.line_value,
    market_outcomes: (groupedOutcomes.get(market.id) ?? []).map((outcome) => ({
      id: outcome.id,
      outcome_key: outcome.outcome_key,
      line_value: outcome.line_value,
      result: outcome.result,
    })),
  }))

  const resolvedOutcomes = resolveGameScoreOutcomes(scoreEvent, scoreMarkets)
  for (const outcome of resolvedOutcomes) {
    const { error } = await supabase
      .from('market_outcomes')
      .update({ result: outcome.result })
      .eq('id', outcome.id)
      .eq('result', 'pending')
    if (error) throw new Error(`Could not resolve market outcome ${outcome.id}: ${error.message}`)
  }

  const resolvedIds = new Set(resolvedOutcomes.map((outcome) => outcome.id))
  for (const market of markets) {
    const hasPending = (groupedOutcomes.get(market.id) ?? []).some(
      (outcome) => outcome.result === 'pending' && !resolvedIds.has(outcome.id),
    )
    const { error } = await supabase
      .from('event_markets')
      .update({ status: hasPending ? 'closed' : 'settled' })
      .eq('id', market.id)
      .neq('status', 'void')
    if (error) throw new Error(`Could not close resolved market ${market.id}: ${error.message}`)
  }

  const { error } = await supabase
    .from('events')
    .update({ status: 'completed', result: score.result })
    .eq('id', event.id)
    .in('status', ['scheduled', 'live'])
  if (error) throw new Error(`Could not complete event ${event.id}: ${error.message}`)
  return true
}

async function main() {
  const recentEvents = await getRecentEvents()
  let completed = 0
  const unmatched: string[] = []

  for (const sport of ODDS_API_SPORTS.filter((item) => item.scoresSupported)) {
    const scoreEvents = await fetchSportScores(sport.key)
    for (const scoreEvent of scoreEvents) {
      if (!scoreEvent.completed) continue
      const knownEvent = recentEvents.find((item) => item.odds_api_event_id === scoreEvent.id)
      if (knownEvent?.status === 'completed') continue
      const event = knownEvent ?? matchOddsEventToExisting(scoreEvent, recentEvents)
      if (!event) {
        unmatched.push(`${scoreEvent.sport_key}: ${scoreEvent.away_team} at ${scoreEvent.home_team}`)
        continue
      }
      if (await resolveEvent(event, scoreEvent)) completed += 1
    }
  }

  console.log(`Completed ${completed} events from trusted provider scores.`)
  if (unmatched.length > 0) {
    console.log(`Skipped ${unmatched.length} completed scores with no unique active fixture match.`)
  }
}

await main()
