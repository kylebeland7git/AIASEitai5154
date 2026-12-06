import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatLoginTimestamp,
  getPreviousLoginTimestamp,
  type LoginHistoryEntry,
} from '../src/lib/loginHistory.ts'

test('previous login is the second-newest valid recorded login', () => {
  const entries: LoginHistoryEntry[] = [
    { logged_at: '2026-12-05T20:00:00.000Z' },
    { logged_at: '2026-12-06T15:00:00.000Z' },
    { logged_at: '2026-12-04T20:00:00.000Z' },
  ]

  assert.equal(getPreviousLoginTimestamp(entries), '2026-12-05T20:00:00.000Z')
})

test('missing, single, duplicate, and invalid login records do not invent a previous login', () => {
  assert.equal(getPreviousLoginTimestamp([]), null)
  assert.equal(getPreviousLoginTimestamp([{ logged_at: '2026-12-06T15:00:00.000Z' }]), null)
  assert.equal(getPreviousLoginTimestamp([
    { logged_at: '2026-12-06T15:00:00.000Z' },
    { logged_at: '2026-12-06T15:00:00.000Z' },
    { logged_at: 'invalid' },
  ]), null)
})

test('login timestamps display in Eastern Time with the applicable zone abbreviation', () => {
  assert.equal(
    formatLoginTimestamp('2026-12-06T15:00:00.000Z'),
    'Dec 6, 2026, 10:00 AM EST',
  )
})
