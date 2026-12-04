export type BetStatus = 'pending' | 'won' | 'lost' | 'void'

export type BettingTotals = {
  balance: number
  net: number
  recentNet: number
  totalWagered: number
  totalPayouts: number
  settledWagered: number
  recentSettledWagered: number
  wins: number
  losses: number
  activeBets: number
}

export type PerformanceSummary = BettingTotals & {
  winPercentage: number | null
  returnPercentage: number | null
  recentReturnPercentage: number | null
  returnBarWidth: number
  recentReturnBarWidth: number
}

export type SettledBetForCalendar = {
  status: BetStatus
  stake: number
  payout: number | null
  settledAt: string | null
}

export const BETTING_WINDOW_MILLISECONDS = 168 * 60 * 60 * 1000
export const MAX_SIMULATED_PAYOUT = 9999999999.99

export function isBettingWindowOpen(startsAt: string, now = new Date()) {
  const startTime = Date.parse(startsAt)
  const currentTime = now.getTime()

  return Number.isFinite(startTime)
    && startTime > currentTime
    && startTime <= currentTime + BETTING_WINDOW_MILLISECONDS
}

function getReturnPercentage(net: number, wagered: number) {
  return wagered === 0 ? null : (net / wagered) * 100
}

function getBarWidth(returnPercentage: number | null) {
  return returnPercentage === null ? 0 : Math.min(Math.abs(returnPercentage), 100) / 2
}

export function calculatePerformance(totals: BettingTotals): PerformanceSummary {
  const returnPercentage = getReturnPercentage(totals.net, totals.settledWagered)
  const recentReturnPercentage = getReturnPercentage(
    totals.recentNet,
    totals.recentSettledWagered,
  )
  const decidedBets = totals.wins + totals.losses

  return {
    ...totals,
    winPercentage: decidedBets === 0 ? null : (totals.wins / decidedBets) * 100,
    returnPercentage,
    recentReturnPercentage,
    returnBarWidth: getBarWidth(returnPercentage),
    recentReturnBarWidth: getBarWidth(recentReturnPercentage),
  }
}

export function calculatePotentialPayout(stake: number, odds: number) {
  return calculateParlayPayout(stake, [odds])
}

export function calculateCombinedOdds(odds: number[]) {
  return odds.reduce((combined, legOdds) => combined * legOdds, 1)
}

export function calculateParlayPayout(stake: number, odds: number[]) {
  let numerator = BigInt(Math.round(stake * 100))
  let denominator = 1n

  for (const legOdds of odds) {
    numerator *= BigInt(Math.round(legOdds * 1000))
    denominator *= 1000n
  }

  const payoutCents = (numerator * 2n + denominator) / (denominator * 2n)
  return Number(payoutCents) / 100
}

export function calculateBetNet(status: BetStatus, stake: number, payout: number | null) {
  if (status === 'pending' || payout === null) return null
  return status === 'void' ? 0 : payout - stake
}

export function calculateDailyNet(bets: SettledBetForCalendar[]) {
  return bets.reduce<Record<string, number>>((dailyNet, bet) => {
    const net = calculateBetNet(bet.status, bet.stake, bet.payout)
    if (net === null || bet.settledAt === null) return dailyNet

    const settledDate = new Date(bet.settledAt)
    if (!Number.isFinite(settledDate.getTime())) return dailyNet
    const dateKey = settledDate.toISOString().slice(0, 10)
    dailyNet[dateKey] = (dailyNet[dateKey] ?? 0) + net
    return dailyNet
  }, {})
}
