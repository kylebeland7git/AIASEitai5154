import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_FEATURE_BET_DATE,
  FEATURE_BET_DATES,
  FEATURED_BETS,
  americanOddsToDecimal,
  formatAmericanOdds,
  formatEasternDateLabel,
  formatEasternEventTime,
  getDailyFeaturedBets,
  getEasternDateKey,
} from '../src/lib/featureBets.ts'

test('the configured feature board contains six picks for each separate date', () => {
  assert.deepEqual(FEATURE_BET_DATES, ['2026-12-06', '2026-12-07'])
  assert.deepEqual(
    FEATURE_BET_DATES.map((dateKey) =>
      FEATURED_BETS.filter((bet) => bet.dateKey === dateKey).length,
    ),
    [6, 6],
  )
})

test('only the active date is shown on the place-a-bet board', () => {
  assert.equal(ACTIVE_FEATURE_BET_DATE, '2026-12-07')
  assert.equal(
    FEATURED_BETS.filter((bet) => bet.dateKey === ACTIVE_FEATURE_BET_DATE).length,
    6,
  )
})

test('American and decimal odds convert without changing the offered price', () => {
  assert.equal(americanOddsToDecimal(-110), 1 + 100 / 110)
  assert.equal(americanOddsToDecimal(120), 2.2)
  assert.equal(formatAmericanOdds(1.909), '-110')
  assert.equal(formatAmericanOdds(2.2), '+120')
  assert.equal(formatAmericanOdds(1), '—')
  assert.throws(() => americanOddsToDecimal(0), RangeError)
})

test('feature picks require a unique event, matching market, line, and price', () => {
  const spec = FEATURED_BETS[0]
  const event = {
    id: 'event-1',
    sport: spec.sport,
    league: spec.league,
    home_team: spec.homeTeam,
    away_team: spec.awayTeam,
    starts_at: '2026-12-06T20:00:00.000Z',
    status: 'scheduled',
    event_markets: [{
      id: 'market-1',
      market_type: spec.marketType,
      name: spec.marketName,
      period: 'full_game',
      player_name: spec.playerName,
      stat_type: spec.statType,
      line_value: spec.marketLine,
      status: 'open',
      market_outcomes: [{
        id: 'outcome-1',
        outcome_key: spec.outcomeKey,
        label: 'Pittsburgh Penguins',
        odds: americanOddsToDecimal(spec.americanOdds),
        line_value: spec.outcomeLine,
        result: 'pending',
      }],
    }],
  }

  const matched = getDailyFeaturedBets([event], spec.dateKey)[0]
  assert.equal(matched.event?.id, 'event-1')
  assert.equal(matched.market?.id, 'market-1')
  assert.equal(matched.outcome?.id, 'outcome-1')
  assert.equal(getDailyFeaturedBets([event, event], spec.dateKey)[0].event, null)
  assert.equal(
    getDailyFeaturedBets([{ ...event, event_markets: [] }], spec.dateKey)[0].outcome,
    null,
  )
})

test('team picks follow the selected team when the stored fixture sides are reversed', () => {
  const spec = FEATURED_BETS.find((bet) => bet.id === 'dec-7-rangers-moneyline')
  assert.ok(spec)
  const event = {
    id: 'rangers-event',
    sport: spec.sport,
    league: spec.league,
    home_team: spec.awayTeam,
    away_team: spec.homeTeam,
    starts_at: '2026-12-08T00:00:00.000Z',
    status: 'scheduled',
    event_markets: [{
      id: 'rangers-market',
      market_type: spec.marketType,
      name: spec.marketName,
      period: 'full_game',
      player_name: spec.playerName,
      stat_type: spec.statType,
      line_value: spec.marketLine,
      status: 'open',
      market_outcomes: [{
        id: 'rangers-outcome',
        outcome_key: 'home',
        label: 'New York Rangers',
        odds: americanOddsToDecimal(spec.americanOdds),
        line_value: spec.outcomeLine,
        result: 'pending',
      }],
    }],
  }

  assert.equal(getDailyFeaturedBets([event], spec.dateKey)[0].outcome?.id, 'rangers-outcome')
})

test('date keys follow Eastern Time across UTC day boundaries', () => {
  assert.equal(getEasternDateKey(new Date('2026-12-07T04:30:00.000Z')), '2026-12-06')
  assert.equal(getEasternDateKey(new Date('2026-12-07T05:30:00.000Z')), '2026-12-07')
  assert.equal(formatEasternDateLabel('2026-12-06'), 'Sunday, December 6')
  assert.match(formatEasternEventTime('2026-12-06T20:00:00.000Z'), /EST/)
})
