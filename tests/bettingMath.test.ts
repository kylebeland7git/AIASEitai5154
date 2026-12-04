import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BETTING_WINDOW_MILLISECONDS,
  MAX_SIMULATED_PAYOUT,
  calculateBetNet,
  calculateCombinedOdds,
  calculateDailyNet,
  calculateParlayPayout,
  calculatePerformance,
  isBettingWindowOpen,
  type BettingTotals,
} from '../src/lib/bettingMath.ts'

test('performance ratios use actual settled totals', () => {
  const totals: BettingTotals = {
    balance: 957,
    net: 6,
    recentNet: 16,
    totalWagered: 43,
    totalPayouts: 41,
    settledWagered: 35,
    recentSettledWagered: 20,
    wins: 1,
    losses: 1,
    activeBets: 1,
  }

  const summary = calculatePerformance(totals)

  assert.equal(summary.wins, 1)
  assert.equal(summary.losses, 1)
  assert.equal(summary.activeBets, 1)
  assert.equal(summary.winPercentage, 50)
  assert.equal(summary.returnPercentage, (6 / 35) * 100)
  assert.equal(summary.recentReturnPercentage, 80)
  assert.equal(summary.returnBarWidth, (6 / 35) * 50)
  assert.equal(summary.recentReturnBarWidth, 40)
})

test('performance reports an empty baseline without settled wagers', () => {
  const summary = calculatePerformance({
    balance: 975,
    net: 0,
    recentNet: 0,
    totalWagered: 25,
    totalPayouts: 0,
    settledWagered: 0,
    recentSettledWagered: 0,
    wins: 0,
    losses: 0,
    activeBets: 1,
  })
  assert.equal(summary.net, 0)
  assert.equal(summary.recentNet, 0)
  assert.equal(summary.activeBets, 1)
  assert.equal(summary.winPercentage, null)
  assert.equal(summary.returnPercentage, null)
  assert.equal(summary.recentReturnPercentage, null)
  assert.equal(summary.returnBarWidth, 0)
  assert.equal(summary.recentReturnBarWidth, 0)
})

test('negative returns remain losses and the bar stays within its half-scale', () => {
  const summary = calculatePerformance({
    balance: 900,
    net: -25,
    recentNet: -2,
    totalWagered: 35,
    totalPayouts: 10,
    settledWagered: 10,
    recentSettledWagered: 8,
    wins: 0,
    losses: 2,
    activeBets: 1,
  })

  assert.equal(summary.returnPercentage, -250)
  assert.equal(summary.recentReturnPercentage, -25)
  assert.equal(summary.returnBarWidth, 50)
  assert.equal(summary.recentReturnBarWidth, 12.5)
  assert.equal(summary.winPercentage, 0)
})

test('potential payout rounds to cents like the database calculation', () => {
  assert.equal(calculateParlayPayout(10.5, [1.95]), 20.48)
})

test('parlay odds multiply each selected leg and gross return rounds to cents', () => {
  const combinedOdds = calculateCombinedOdds([1.95, 2.1, 1.8])
  assert.ok(Math.abs(combinedOdds - 7.371) < Number.EPSILON * 10)
  assert.equal(calculateParlayPayout(10, [1.95, 2.1, 1.8]), 73.71)
  assert.equal(calculateParlayPayout(1000, [1.999, 1.999, 1.999]), 7988.01)
  assert.ok(calculateParlayPayout(1000, [9999.999, 9999.999]) > MAX_SIMULATED_PAYOUT)
  assert.equal(calculateCombinedOdds([]), 1)
})

test('voided slips have zero net and unsettled slips have no realized net', () => {
  assert.equal(calculateBetNet('void', 25, 25), 0)
  assert.equal(calculateBetNet('pending', 25, null), null)
  assert.equal(calculateBetNet('won', 25, 48.75), 23.75)
  assert.equal(calculateBetNet('lost', 25, 0), -25)
})

test('calendar totals include settled results only and keep voids at zero', () => {
  assert.deepEqual(calculateDailyNet([
    { status: 'won', stake: 10, payout: 19.5, settledAt: '2026-12-04T10:00:00.000Z' },
    { status: 'lost', stake: 5, payout: 0, settledAt: '2026-12-04T18:00:00.000Z' },
    { status: 'void', stake: 12, payout: 12, settledAt: '2026-12-05T00:00:00.000Z' },
    { status: 'pending', stake: 8, payout: null, settledAt: null },
    { status: 'won', stake: 8, payout: 16, settledAt: 'invalid' },
  ]), {
    '2026-12-04': 4.5,
    '2026-12-05': 0,
  })
})

test('wager window includes exactly seven days and excludes later or started events', () => {
  const now = new Date('2026-12-04T12:00:00.000Z')
  const eventAt = (offset: number) => new Date(now.getTime() + offset).toISOString()

  assert.equal(isBettingWindowOpen(eventAt(BETTING_WINDOW_MILLISECONDS), now), true)
  assert.equal(isBettingWindowOpen(eventAt(BETTING_WINDOW_MILLISECONDS + 1), now), false)
  assert.equal(isBettingWindowOpen(eventAt(1), now), true)
  assert.equal(isBettingWindowOpen(eventAt(0), now), false)
  assert.equal(isBettingWindowOpen(eventAt(-1), now), false)
  assert.equal(isBettingWindowOpen('not-a-timestamp', now), false)
})
