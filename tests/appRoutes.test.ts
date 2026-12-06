import assert from 'node:assert/strict'
import test from 'node:test'
import { getFantasyLeagueUrl, getFantasyLeagueView } from '../src/lib/appRoutes.ts'

test('fantasy league routes separate overview, create, join, and existing league views', () => {
  assert.equal(getFantasyLeagueView(''), 'overview')
  assert.equal(getFantasyLeagueView('?view=create'), 'create')
  assert.equal(getFantasyLeagueView('?view=join'), 'join')
  assert.equal(getFantasyLeagueView('?league=league-123'), 'details')
  assert.equal(getFantasyLeagueView('?league='), 'overview')
  assert.equal(getFantasyLeagueView('?view=unknown'), 'overview')
})

test('fantasy league navigation URLs preserve the selected view and encode league IDs', () => {
  assert.equal(getFantasyLeagueUrl('overview'), '/league')
  assert.equal(getFantasyLeagueUrl('create'), '/league?view=create')
  assert.equal(getFantasyLeagueUrl('join'), '/league?view=join')
  assert.equal(getFantasyLeagueUrl('details', 'league 123'), '/league?league=league+123')
  assert.throws(() => getFantasyLeagueUrl('details'), /league ID is required/)
})