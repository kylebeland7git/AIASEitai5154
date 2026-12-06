import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getBetsForLeague,
  getFantasyWalletBalance,
} from '../src/lib/bettingContext.ts'

test('bet activity remains scoped to the personal balance or selected fantasy league', () => {
  const bets = [
    { id: 'personal', league_id: null },
    { id: 'league-a', league_id: 'league-a' },
    { id: 'league-b', league_id: 'league-b' },
  ]

  assert.deepEqual(getBetsForLeague(bets, null), [bets[0]])
  assert.deepEqual(getBetsForLeague(bets, 'league-a'), [bets[1]])
  assert.deepEqual(getBetsForLeague(bets, 'league-b'), [bets[2]])
})

test('fantasy balance is unavailable without an explicitly selected league', () => {
  assert.equal(getFantasyWalletBalance('', { leagueId: 'league-a', balance: 425 }), null)
})

test('league betting uses only the selected league wallet', () => {
  assert.equal(
    getFantasyWalletBalance('league-a', { leagueId: 'league-a', balance: 425 }),
    425,
  )
})

test('league betting has no available balance until its own wallet is loaded', () => {
  assert.equal(getFantasyWalletBalance('league-a', null), null)
  assert.equal(
    getFantasyWalletBalance('league-a', { leagueId: 'league-b', balance: 425 }),
    null,
  )
})
