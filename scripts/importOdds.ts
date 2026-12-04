import { createClient } from '@supabase/supabase-js'
import process from 'node:process'
import {
  buildImportedMarkets,
  matchOddsEventToScheduled,
  ODDS_API_SPORTS,
  type ImportedMarket,
  type OddsApiEvent,
  type ScheduledEventForOdds,
} from '../src/lib/oddsFeed.ts'

type EventMarketRow = {
  id: string
  market_type: string
  name: string
  line_value: number | string | null
  period: string
  status: string
}

type MarketOutcomeRow = {
  outcome_key: string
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

async function fetchSportOdds(sportKey: string) {
  const url = new URL(`https://api.the-odds-api.com/v4/sports/${sportKey}/odds`)
  url.searchParams.set('regions', 'us')
  url.searchParams.set('markets', 'h2h,spreads,totals')
  url.searchParams.set('oddsFormat', 'decimal')
  url.searchParams.set('dateFormat', 'iso')

  const response = await fetch(url, { headers: { 'x-api-key': apiKey } })
  const body = await response.text()
  if (!response.ok) {
    throw new Error(
      `The Odds API request for ${sportKey} failed (${response.status}): ${body}`,
    )
  }

  const events: unknown = JSON.parse(body)
  if (!Array.isArray(events)) {
    throw new Error(`The Odds API returned an invalid event list for ${sportKey}.`)
  }

  const remaining = response.headers.get('x-requests-remaining')
  const used = response.headers.get('x-requests-used')
  console.log(
    `${sportKey}: ${events.length} feed events; quota used ${used ?? 'unknown'}, remaining ${remaining ?? 'unknown'}.`,
  )
  return events as OddsApiEvent[]
}

async function getScheduledEvents() {
  const { data, error } = await supabase
    .from('events')
    .select('id, sport, league, home_team, away_team, starts_at, status')
    .eq('status', 'scheduled')
  if (error) throw new Error(`Could not load scheduled events: ${error.message}`)
  return (data ?? []) as ScheduledEventForOdds[]
}

function isSameLine(existing: EventMarketRow, offer: ImportedMarket) {
  if (existing.market_type !== offer.market_type || existing.name !== offer.name) {
    return false
  }
  if (offer.line_value === null) return existing.line_value === null
  return existing.line_value !== null && Number(existing.line_value) === offer.line_value
}

async function upsertMarket(
  eventId: string,
  offer: ImportedMarket,
  existingMarkets: EventMarketRow[],
) {
  let market = existingMarkets.find((item) => isSameLine(item, offer))

  if (!market) {
    const { data, error } = await supabase
      .from('event_markets')
      .insert({
        event_id: eventId,
        market_type: offer.market_type,
        name: offer.name,
        period: 'full_game',
        line_value: offer.line_value,
        status: 'open',
      })
      .select('id, market_type, name, line_value, period, status')
      .single()
    if (error) throw new Error(`Could not add ${offer.name}: ${error.message}`)
    market = data as EventMarketRow
    existingMarkets.push(market)
  } else if (market.status !== 'open') {
    if (market.status !== 'closed') return null

    const { data: results, error: resultError } = await supabase
      .from('market_outcomes')
      .select('outcome_key, result')
      .eq('market_id', market.id)
    if (resultError) {
      throw new Error(`Could not check outcomes for ${offer.name}: ${resultError.message}`)
    }
    if (((results ?? []) as MarketOutcomeRow[]).some((outcome) => outcome.result !== 'pending')) {
      return null
    }

    const { error } = await supabase
      .from('event_markets')
      .update({ status: 'open' })
      .eq('id', market.id)
      .eq('status', 'closed')
    if (error) throw new Error(`Could not reopen ${offer.name}: ${error.message}`)
    market.status = 'open'
  }

  const { error } = await supabase
    .from('market_outcomes')
    .upsert(
      offer.outcomes.map((outcome) => ({
        market_id: market.id,
        outcome_key: outcome.outcome_key,
        label: outcome.label,
        odds: outcome.odds,
        line_value: outcome.line_value,
      })),
      { onConflict: 'market_id,outcome_key' },
    )
  if (error) throw new Error(`Could not save outcomes for ${offer.name}: ${error.message}`)
  return market.id
}

async function importEventMarkets(eventId: string, feedEvent: OddsApiEvent) {
  const offers = buildImportedMarkets(feedEvent)
  if (offers.length === 0) return 0

  const { data, error } = await supabase
    .from('event_markets')
    .select('id, market_type, name, line_value, period, status')
    .eq('event_id', eventId)
    .in('name', [
      'Moneyline (best US odds)',
      'Spread (best US odds)',
      'Total (best US odds)',
    ])
    .eq('period', 'full_game')
  if (error) throw new Error(`Could not load existing odds markets: ${error.message}`)

  const markets = (data ?? []) as EventMarketRow[]
  const importedIds = new Set<string>()
  for (const offer of offers) {
    const id = await upsertMarket(eventId, offer, markets)
    if (id) importedIds.add(id)
  }

  for (const market of markets) {
    if (market.status === 'open' && !importedIds.has(market.id)) {
      const { error: closeError } = await supabase
        .from('event_markets')
        .update({ status: 'closed' })
        .eq('id', market.id)
        .eq('status', 'open')
      if (closeError) {
        throw new Error(`Could not close stale odds market ${market.id}: ${closeError.message}`)
      }
    }
  }

  return importedIds.size
}

async function main() {
  const scheduledEvents = await getScheduledEvents()
  let matched = 0
  let importedMarkets = 0
  const unmatched: string[] = []

  for (const sport of ODDS_API_SPORTS) {
    const feedEvents = await fetchSportOdds(sport.key)
    for (const feedEvent of feedEvents) {
      const event = matchOddsEventToScheduled(feedEvent, scheduledEvents)
      if (!event) {
        unmatched.push(`${feedEvent.sport_key}: ${feedEvent.away_team} at ${feedEvent.home_team}`)
        continue
      }

      matched += 1
      importedMarkets += await importEventMarkets(event.id, feedEvent)
    }
  }

  console.log(`Matched ${matched} provider events; imported or refreshed ${importedMarkets} markets.`)
  if (unmatched.length > 0) {
    console.log(`Skipped ${unmatched.length} provider events with no unique scheduled fixture match.`)
  }
}

await main()
