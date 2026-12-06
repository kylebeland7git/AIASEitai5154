export type FantasyLeagueView = 'overview' | 'create' | 'join' | 'details'

export function getFantasyLeagueView(search: string): FantasyLeagueView {
  const params = new URLSearchParams(search)
  const view = params.get('view')

  if (params.get('league')) return 'details'
  if (view === 'create' || view === 'join') return view
  return 'overview'
}

export function getFantasyLeagueUrl(view: FantasyLeagueView, leagueId?: string) {
  const params = new URLSearchParams()

  if (view === 'create' || view === 'join') {
    params.set('view', view)
  } else if (view === 'details') {
    if (!leagueId) throw new Error('A league ID is required to open league details.')
    params.set('league', leagueId)
  }

  const query = params.toString()
  return query ? `/league?${query}` : '/league'
}