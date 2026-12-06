import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildImportedMarkets,
  getCompletedGameScore,
  matchOddsEventToExisting,
  matchOddsEventToScheduled,
  resolveGameScoreOutcomes,
  type OddsApiEvent,
  type OddsApiScoreEvent,
  type ScheduledEventForOdds,
} from '../src/lib/oddsFeed.ts'

const scheduledEvent: ScheduledEventForOdds = {
  id: 'event-1',
  sport: 'Football',
  league: 'NFL',
  home_team: 'Detroit Lions',
  away_team: 'Chicago Bears',
  starts_at: '2026-12-06T18:00:00.000Z',
  status: 'scheduled',
}

const feedEvent: OddsApiEvent = {
  id: 'feed-1',
  sport_key: 'americanfootball_nfl',
  commence_time: '2026-12-06T18:02:00.000Z',
  home_team: 'Detroit Lions',
  away_team: 'Chicago Bears',
  bookmakers: [
    {
      markets: [
        {
          key: 'h2h',
          outcomes: [
            { name: 'Detroit Lions', price: 1.8 },
            { name: 'Chicago Bears', price: 2.1 },
          ],
        },
        {
          key: 'spreads',
          outcomes: [
            { name: 'Detroit Lions', price: 1.9, point: -3.5 },
            { name: 'Chicago Bears', price: 1.9, point: 3.5 },
          ],
        },
        {
          key: 'totals',
          outcomes: [
            { name: 'Over', price: 1.91, point: 44.5 },
            { name: 'Under', price: 1.91, point: 44.5 },
          ],
        },
      ],
    },
    {
      markets: [
        {
          key: 'h2h',
          outcomes: [
            { name: 'Detroit Lions', price: 1.85 },
            { name: 'Chicago Bears', price: 2.05 },
          ],
        },
        {
          key: 'spreads',
          outcomes: [
            { name: 'Detroit Lions', price: 1.95, point: -3.5 },
            { name: 'Chicago Bears', price: 1.85, point: 3.5 },
          ],
        },
        {
          key: 'totals',
          outcomes: [
            { name: 'Over', price: 1.9, point: 45.5 },
            { name: 'Under', price: 1.9, point: 45.5 },
          ],
        },
      ],
    },
  ],
}

const completedScore: OddsApiScoreEvent = {
  id: 'feed-1',
  sport_key: 'americanfootball_nfl',
  commence_time: '2026-12-06T18:02:00.000Z',
  home_team: 'Detroit Lions',
  away_team: 'Chicago Bears',
  completed: true,
  scores: [
    { name: 'Detroit Lions', score: '24' },
    { name: 'Chicago Bears', score: '21' },
  ],
}

test('matches only a unique scheduled event with the same teams and kickoff', () => {
  assert.equal(matchOddsEventToScheduled(feedEvent, [scheduledEvent])?.id, 'event-1')
  assert.equal(
    matchOddsEventToScheduled(feedEvent, [{ ...scheduledEvent, status: 'completed' }]),
    null,
  )
  assert.equal(
    matchOddsEventToScheduled(feedEvent, [
      scheduledEvent,
      { ...scheduledEvent, id: 'duplicate' },
    ]),
    null,
  )
  assert.equal(
    matchOddsEventToScheduled(
      { ...feedEvent, commence_time: '2026-12-06T18:10:00.000Z' },
      [scheduledEvent],
    ),
    null,
  )
})

test('matches score events to active scheduled fixtures', () => {
  assert.equal(matchOddsEventToExisting(completedScore, [scheduledEvent])?.id, 'event-1')
  assert.equal(
    matchOddsEventToExisting(completedScore, [{ ...scheduledEvent, status: 'completed' }]),
    null,
  )
})

test('resolves moneyline, spread pushes, and total outcomes from final scores', () => {
  assert.deepEqual(getCompletedGameScore(completedScore), {
    homeScore: 24,
    awayScore: 21,
    result: 'home',
  })

  const resolved = resolveGameScoreOutcomes(completedScore, [
    {
      market_type: 'moneyline',
      line_value: null,
      market_outcomes: [
        { id: 'home', outcome_key: 'home', line_value: null, result: 'pending' },
        { id: 'away', outcome_key: 'away', line_value: null, result: 'pending' },
      ],
    },
    {
      market_type: 'spread',
      line_value: -3,
      market_outcomes: [
        { id: 'home-spread', outcome_key: 'home', line_value: -3, result: 'pending' },
        { id: 'away-spread', outcome_key: 'away', line_value: 3, result: 'pending' },
      ],
    },
    {
      market_type: 'total',
      line_value: 44.5,
      market_outcomes: [
        { id: 'over', outcome_key: 'over', line_value: 44.5, result: 'pending' },
        { id: 'under', outcome_key: 'under', line_value: 44.5, result: 'pending' },
      ],
    },
    {
      market_type: 'total',
      line_value: 45,
      market_outcomes: [
        { id: 'push-over', outcome_key: 'over', line_value: 45, result: 'pending' },
        { id: 'push-under', outcome_key: 'under', line_value: 45, result: 'pending' },
      ],
    },
  ])
  assert.deepEqual(resolved, [
    { id: 'home', result: 'won' },
    { id: 'away', result: 'lost' },
    { id: 'home-spread', result: 'void' },
    { id: 'away-spread', result: 'void' },
    { id: 'over', result: 'won' },
    { id: 'under', result: 'lost' },
    { id: 'push-over', result: 'void' },
    { id: 'push-under', result: 'void' },
  ])
})

test('voids a two-way moneyline when the final score is tied', () => {
  const draw = {
    ...completedScore,
    scores: [
      { name: 'Detroit Lions', score: '0' },
      { name: 'Chicago Bears', score: '0' },
    ],
  }
  assert.deepEqual(
    resolveGameScoreOutcomes(draw, [{
      market_type: 'moneyline',
      line_value: null,
      market_outcomes: [
        { id: 'home', outcome_key: 'home', line_value: null, result: 'pending' },
        { id: 'away', outcome_key: 'away', line_value: null, result: 'pending' },
      ],
    }]),
    [
      { id: 'home', result: 'void' },
      { id: 'away', result: 'void' },
    ],
  )
})

test('leaves incomplete or malformed score events unresolved', () => {
  assert.equal(getCompletedGameScore({ ...completedScore, completed: false }), null)
  assert.equal(
    getCompletedGameScore({ ...completedScore, scores: [{ name: 'Detroit Lions', score: '24' }] }),
    null,
  )
})

test('builds moneyline, spreads, and totals using best prices at each exact line', () => {
  const markets = buildImportedMarkets(feedEvent)

  assert.equal(markets.length, 4)
  const moneyline = markets.find((market) => market.market_type === 'moneyline')
  assert.equal(moneyline?.outcomes.find((outcome) => outcome.outcome_key === 'home')?.odds, 1.85)
  assert.equal(moneyline?.outcomes.find((outcome) => outcome.outcome_key === 'away')?.odds, 2.1)

  const spread = markets.find((market) => market.market_type === 'spread')
  assert.equal(spread?.line_value, -3.5)
  assert.equal(spread?.outcomes.find((outcome) => outcome.outcome_key === 'home')?.odds, 1.95)
  assert.equal(spread?.outcomes.find((outcome) => outcome.outcome_key === 'away')?.line_value, 3.5)

  const totals = markets.filter((market) => market.market_type === 'total')
  assert.deepEqual(totals.map((market) => market.line_value), [44.5, 45.5])
})

test('does not create markets from incomplete or invalid prices', () => {
  const markets = buildImportedMarkets({
    ...feedEvent,
    bookmakers: [{
      markets: [{
        key: 'spreads',
        outcomes: [{ name: 'Detroit Lions', price: 1, point: -3.5 }],
      }],
    }],
  })
  assert.deepEqual(markets, [])
})
