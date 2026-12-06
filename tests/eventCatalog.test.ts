import assert from 'node:assert/strict'
import test from 'node:test'
import { getCurrentAndUpcomingEvents } from '../src/lib/eventCatalog.ts'

test('catalog excludes events from previous local days', () => {
  const now = new Date(2026, 11, 6, 12)
  const events = [
    { id: 'yesterday', sport: 'Hockey', starts_at: new Date(2026, 11, 5, 23).toISOString() },
    { id: 'today', sport: 'Hockey', starts_at: new Date(2026, 11, 6, 13).toISOString() },
    { id: 'future', sport: 'Hockey', starts_at: new Date(2026, 11, 7, 13).toISOString() },
  ]

  assert.deepEqual(
    getCurrentAndUpcomingEvents(events, now).map((event) => event.id),
    ['today', 'future'],
  )
})

test('catalog sorts by date and then sport', () => {
  const now = new Date(2026, 11, 6, 12)
  const events = [
    { id: 'later-football', sport: 'Football', starts_at: new Date(2026, 11, 7, 18).toISOString() },
    { id: 'earlier-hockey', sport: 'Hockey', starts_at: new Date(2026, 11, 6, 13).toISOString() },
    { id: 'earlier-football', sport: 'Football', starts_at: new Date(2026, 11, 6, 14).toISOString() },
    { id: 'same-time-baseball', sport: 'Baseball', starts_at: new Date(2026, 11, 6, 13).toISOString() },
  ]

  assert.deepEqual(
    getCurrentAndUpcomingEvents(events, now).map((event) => event.id),
    ['same-time-baseball', 'earlier-hockey', 'earlier-football', 'later-football'],
  )
})
