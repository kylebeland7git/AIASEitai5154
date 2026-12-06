import assert from 'node:assert/strict'
import test from 'node:test'
import { getFantasyWalletBalance } from '../src/lib/bettingContext.ts'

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
