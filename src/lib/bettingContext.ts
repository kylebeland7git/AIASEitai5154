export type FantasyWalletBalance = {
  leagueId: string
  balance: number
}

export function getFantasyWalletBalance(
  selectedLeagueId: string,
  fantasyWallet: FantasyWalletBalance | null,
) {
  if (!selectedLeagueId) return null
  if (fantasyWallet?.leagueId !== selectedLeagueId) return null
  return fantasyWallet.balance
}
