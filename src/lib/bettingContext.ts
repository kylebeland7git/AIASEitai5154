export type FantasyWalletBalance = {
  leagueId: string
  balance: number
}

export function getBetsForLeague<T extends { league_id: string | null }>(
  bets: T[],
  leagueId: string | null,
) {
  return bets.filter((bet) => bet.league_id === leagueId)
}

export function getFantasyWalletBalance(
  selectedLeagueId: string,
  fantasyWallet: FantasyWalletBalance | null,
) {
  if (!selectedLeagueId) return null
  if (fantasyWallet?.leagueId !== selectedLeagueId) return null
  return fantasyWallet.balance
}
