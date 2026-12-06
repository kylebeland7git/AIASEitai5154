import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import smartDiceLogo from './assets/SmartDice.png'
import {
  BETTING_WINDOW_MILLISECONDS,
  MAX_SIMULATED_PAYOUT,
  calculateBetNet,
  calculateCombinedOdds,
  calculateDailyNet,
  calculatePerformance,
  calculateParlayPayout,
  isBettingWindowOpen,
  type BettingTotals,
  type BetStatus,
} from './lib/bettingMath'
import {
  getFantasyWalletBalance,
  type FantasyWalletBalance,
} from './lib/bettingContext'
import { getCurrentAndUpcomingEvents } from './lib/eventCatalog'
import { formatLoginTimestamp, getPreviousLoginTimestamp } from './lib/loginHistory'
import {
  ACTIVE_FEATURE_BET_DATE,
  formatAmericanOdds,
  formatEasternDateLabel,
  formatEasternEventTime,
  getDailyFeaturedBets,
  type DailyFeaturedBet,
} from './lib/featureBets'
import { supabase } from './lib/supabase'
import './App.css'

type AuthMode = 'signin' | 'signup'
type AppPage = 'home' | 'progress' | 'bet' | 'shuffle' | 'results' | 'calendar' | 'league'
type MarketResult = 'pending' | 'won' | 'lost' | 'void'
type MarketStatus = 'open' | 'closed' | 'settled' | 'void'

type FantasyLeague = {
  id: string
  name: string
  invite_code: string
  sport: string
  league: string
  max_bets_per_day: number
  season_mode: 'all_time' | 'calendar_month' | 'rolling_30_days' | 'full_season'
  created_at: string
  member_count: number
}

type FantasyStanding = {
  user_id: string
  player_name: string
  net: number
  wins: number
  losses: number
  active_bets: number
}

type PreviousLogin = {
  since: string
  priorDate: string
}

const pagePaths: Record<AppPage, string> = {
  home: '/',
  progress: '/progress',
  bet: '/bet',
  shuffle: '/shuffle',
  results: '/results',
  calendar: '/calendar',
  league: '/league',
}

function getPageFromPath(path: string): AppPage {
  const match = Object.entries(pagePaths).find(([, pagePath]) => pagePath === path)
  return (match?.[0] as AppPage | undefined) ?? 'home'
}

type EventRow = {
  id: string
  sport: string
  league: string | null
  home_team: string
  away_team: string
  starts_at: string
  status: 'scheduled' | 'live' | 'completed' | 'cancelled'
  event_markets: EventMarket[]
}

type MarketOutcome = {
  id: string
  outcome_key: string
  label: string
  odds: number
  line_value: number | null
  result: MarketResult
}

type EventMarket = {
  id: string
  market_type: 'moneyline' | 'spread' | 'total' | 'player_prop'
  name: string
  period: string
  player_name: string | null
  stat_type: string | null
  line_value: number | null
  status: MarketStatus
  market_outcomes: MarketOutcome[]
}

type EventSummary = Pick<
  EventRow,
  'id' | 'sport' | 'league' | 'home_team' | 'away_team' | 'starts_at' | 'status'
>

type BetLegRow = {
  id: string
  market_id: string
  odds_at_placement: number
  market: (Pick<
    EventMarket,
    'market_type' | 'name' | 'period' | 'player_name' | 'stat_type' | 'line_value'
  > & { event: EventSummary | null }) | null
  outcome: Pick<MarketOutcome, 'outcome_key' | 'label' | 'line_value' | 'result'> | null
}

type BetRow = {
  id: string
  stake: number
  status: BetStatus
  payout: number | null
  placed_at: string
  settled_at: string | null
  bet_legs: BetLegRow[]
}

type DashboardData = {
  userId: string
  events: EventRow[]
  bets: BetRow[]
  summary: BettingTotals
  error: string
  isLoading: boolean
}

const emptyBettingTotals: BettingTotals = {
  balance: 0,
  net: 0,
  recentNet: 0,
  totalWagered: 0,
  totalPayouts: 0,
  settledWagered: 0,
  recentSettledWagered: 0,
  wins: 0,
  losses: 0,
  activeBets: 0,
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (
    typeof error === 'object'
    && error !== null
    && 'message' in error
    && typeof error.message === 'string'
  ) {
    return error.message
  }
  return 'Something went wrong. Please try again.'
}

function formatOdds(odds: number | null) {
  return formatAmericanOdds(odds === null ? null : Number(odds))
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount)
}

function formatSignedCurrency(amount: number) {
  return `${amount > 0 ? '+' : amount < 0 ? '−' : ''}${formatCurrency(Math.abs(amount))}`
}

function formatPercentage(percentage: number | null) {
  return percentage === null ? '—' : `${percentage.toFixed(1)}%`
}

function getEventStatusLabel(status: EventRow['status']) {
  if (status === 'scheduled') return 'UPCOMING'
  return status.toUpperCase()
}

function isCombatSport(sport: string) {
  return ['mma', 'ufc'].includes(sport.toLowerCase())
}

function getMatchupText(event: Pick<EventRow, 'sport' | 'home_team' | 'away_team'>) {
  return isCombatSport(event.sport)
    ? `${event.home_team} vs ${event.away_team}`
    : `${event.away_team} at ${event.home_team}`
}

function getBetStatusLabel(status: BetStatus) {
  if (status === 'pending') return 'ACTIVE'
  if (status === 'void') return 'VOID · FULL REFUND'
  return status.toUpperCase()
}

function getMarketDetails(market: Pick<
  EventMarket,
  'period'
>) {
  return market.period === 'full_game' ? '' : market.period.replaceAll('_', ' ')
}

function getMarketTitle(market: Pick<
  EventMarket,
  'market_type' | 'name' | 'player_name' | 'stat_type'
>) {
  const stat = market.stat_type?.replaceAll('_', ' ')
  const formattedStat = stat
    ? `${stat.charAt(0).toUpperCase()}${stat.slice(1)}`
    : null
  if (market.market_type === 'player_prop') {
    return [market.player_name ?? 'Player prop', formattedStat].filter(Boolean).join(' · ')
  }
  if (market.market_type === 'total') {
    return 'Game total'
  }
  if (market.market_type === 'spread') return 'Point spread'
  return market.name
}

function getOutcomeDisplayLabel(
  outcome: Pick<MarketOutcome, 'label' | 'line_value'>,
  market: Pick<EventMarket, 'market_type' | 'line_value' | 'stat_type'>,
) {
  const line = outcome.line_value ?? market.line_value
  if (line === null || line === undefined) return outcome.label
  if (market.market_type === 'spread') {
    return `${outcome.label} (${line > 0 ? '+' : ''}${line})`
  }
  if (market.market_type === 'total' || market.market_type === 'player_prop') {
    const stat = market.stat_type?.replaceAll('_', ' ')
    return `${outcome.label} ${line}${stat ? ` ${stat}` : ''}`
  }
  return outcome.label
}

function formatParlayOdds(odds: number) {
  return Number.isFinite(odds) ? odds.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') : '—'
}

function getDailyShuffleOrder(event: EventRow, dateKey: string) {
  return Array.from(`${dateKey}:${event.id}`).reduce(
    (hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0,
    7,
  )
}

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(Date.UTC(year, month, 1))
  const offset = firstDay.getUTCDay()
  const dayCount = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const days = Array.from({ length: offset }, () => null as string | null)
  for (let day = 1; day <= dayCount; day += 1) {
    days.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`)
  }
  while (days.length % 7 !== 0) days.push(null)
  return days
}

function PerformanceMeter({
  label,
  net,
  returnPercentage,
  settledWagered,
  barWidth,
}: {
  label: string
  net: number
  returnPercentage: number | null
  settledWagered: number
  barWidth: number
}) {
  const tone = net < 0 ? 'negative' : net > 0 ? 'positive' : 'neutral'

  return (
    <article className="performance-meter">
      <div className="performance-meter-heading">
        <h3>{label}</h3>
        <span className={`performance-return ${tone}`}>
          {returnPercentage === null ? 'No results yet' : `${formatPercentage(returnPercentage)} return`}
        </span>
      </div>
      <p className={`performance-net ${tone}`}>{formatSignedCurrency(net)}</p>
      <div
        className="performance-track"
        role="img"
        aria-label={
          returnPercentage === null
            ? `${label}: no settled bets`
            : `${label}: ${formatPercentage(returnPercentage)} return on settled wagers`
        }
      >
        {barWidth > 0 && (
          <span
            className={`performance-fill ${tone}`}
            style={tone === 'negative'
              ? { right: '50%', width: `${barWidth}%` }
              : { left: '50%', width: `${barWidth}%` }}
          />
        )}
        <span className="performance-center" />
      </div>
      <p className="performance-caption">
        {settledWagered > 0
          ? `Based on ${formatCurrency(settledWagered)} in settled wagers`
          : 'Settled results will appear here'}
      </p>
    </article>
  )
}

function PublicFeaturedBets({
  bets,
}: {
  bets: DailyFeaturedBet[]
}) {
  return (
    <section className="public-feature-preview" aria-labelledby="public-feature-title">
      <div className="subsection-heading">
        <div>
          <h2 id="public-feature-title">Sunday, December 6 feature bets</h2>
          <p className="muted">Six supplied practice picks · Eastern Time</p>
        </div>
      </div>
      <div className="feature-bet-grid">
        {bets.map(({ spec }, index) => {
          const suppliedOdds = spec.americanOdds > 0
            ? `+${spec.americanOdds}`
            : String(spec.americanOdds)

          return (
            <article className="feature-bet-card" key={spec.id}>
              <div className="feature-bet-card-heading">
                <span>FEATURE {index + 1}</span>
                <span className="event-status">PREVIEW ONLY</span>
              </div>
              <div className="feature-bet-matchup">
                <span>{spec.league}</span>
                <strong>{spec.matchupLabel}</strong>
              </div>
              <div className="feature-bet-pick">
                <span>FEATURED PICK</span>
                <strong>{spec.pickLabel}</strong>
                <span className="feature-bet-odds">{suppliedOdds}</span>
              </div>
              <p className="feature-bet-unavailable">
                Sign in to confirm the event is still upcoming and its current market is open.
              </p>
              <a className="button button-primary feature-bet-select" href="#email">
                Sign in to check availability
              </a>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function App() {
  const [activePage, setActivePage] = useState<AppPage>(() => getPageFromPath(window.location.pathname))
  const [session, setSession] = useState<Session | null>(null)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [authMode, setAuthMode] = useState<AuthMode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [selectedOutcomeByMarket, setSelectedOutcomeByMarket] = useState<Record<string, string>>({})
  const [stakeInput, setStakeInput] = useState('')
  const [isSubmittingBet, setIsSubmittingBet] = useState(false)
  const [betError, setBetError] = useState('')
  const [betMessage, setBetMessage] = useState('')
  const [leagues, setLeagues] = useState<FantasyLeague[]>([])
  const [selectedLeagueId, setSelectedLeagueId] = useState(
    () => new URLSearchParams(window.location.search).get('league') ?? '',
  )
  const [fantasyWallet, setFantasyWallet] = useState<FantasyWalletBalance | null>(null)
  const [leagueStandings, setLeagueStandings] = useState<FantasyStanding[]>([])
  const [leagueError, setLeagueError] = useState('')
  const [leagueMessage, setLeagueMessage] = useState('')
  const [leagueName, setLeagueName] = useState('')
  const [leagueSport, setLeagueSport] = useState('all')
  const [leagueCompetition, setLeagueCompetition] = useState('all')
  const [leagueDailyLimit, setLeagueDailyLimit] = useState('5')
  const [leagueSeasonMode, setLeagueSeasonMode] = useState<FantasyLeague['season_mode']>('full_season')
  const [inviteCodeInput, setInviteCodeInput] = useState('')
  const [previousLogin, setPreviousLogin] = useState<PreviousLogin | null>(null)
  const [isLoadingLoginHistory, setIsLoadingLoginHistory] = useState(false)
  const [loginHistoryError, setLoginHistoryError] = useState('')
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date()
    return new Date(Date.UTC(today.getFullYear(), today.getMonth(), 1))
  })
  const [calendarSelectedDay, setCalendarSelectedDay] = useState<string | null>(null)
  const requestBySlip = useRef<{ fingerprint: string; id: string } | null>(null)
  const [now, setNow] = useState(() => new Date())
  const userId = session?.user.id ?? null
  const currentDashboard =
    userId && dashboard?.userId === userId ? dashboard : null
  const selectedLegs = (currentDashboard?.events ?? []).flatMap((event) =>
    event.event_markets.flatMap((market) => {
      const selectedOutcomeId = selectedOutcomeByMarket[market.id]
      const outcome = market.market_outcomes.find((item) => item.id === selectedOutcomeId)
      return outcome ? [{ event, market, outcome }] : []
    }),
  )
  const performance = currentDashboard
    ? calculatePerformance(currentDashboard.summary)
    : null
  const selectedLeague = leagues.find((league) => league.id === selectedLeagueId) ?? null
  const canJoinOrCreateLeague = leagues.length < 2
  const availableBalance = selectedLeagueId
    ? getFantasyWalletBalance(selectedLeagueId, fantasyWallet)
    : currentDashboard?.summary.balance ?? 0
  const settledDailyNet = calculateDailyNet(currentDashboard?.bets.map((bet) => ({
    status: bet.status,
    stake: Number(bet.stake),
    payout: bet.payout === null ? null : Number(bet.payout),
    settledAt: bet.settled_at,
  })) ?? [])
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const allCatalogEvents = getCurrentAndUpcomingEvents(currentDashboard?.events ?? [], now)
  const sportOptions = [...new Set(allCatalogEvents.map((event) => event.sport))].sort()
  const competitionOptions = [...new Set(
    allCatalogEvents
      .filter((event) => leagueSport === 'all' || event.sport === leagueSport)
      .map((event) => event.league)
      .filter((league): league is string => Boolean(league)),
  )].sort()
  const leagueFilteredEvents = (currentDashboard?.events ?? []).filter((event) =>
    !selectedLeague
    || (selectedLeague.sport === 'all' || event.sport.toLowerCase() === selectedLeague.sport.toLowerCase())
    && (selectedLeague.league === 'all' || event.league?.toLowerCase() === selectedLeague.league.toLowerCase()),
  )
  const featureEvents = currentDashboard?.events ?? []
  const featureBets = getDailyFeaturedBets(featureEvents, ACTIVE_FEATURE_BET_DATE)
  const featureDateLabel = formatEasternDateLabel(ACTIVE_FEATURE_BET_DATE)
  const displayedEvents = leagueFilteredEvents
    .filter((event) =>
      event.status === 'scheduled'
      && isBettingWindowOpen(event.starts_at, now)
      && event.event_markets.some((market) =>
        market.status === 'open' && market.market_outcomes.some((outcome) => outcome.result === 'pending'),
      ),
    ).sort((first, second) =>
      getDailyShuffleOrder(first, todayKey) - getDailyShuffleOrder(second, todayKey),
    )
  const returnBets = previousLogin
    ? (currentDashboard?.bets ?? []).filter((bet) =>
      bet.settled_at !== null
      && bet.settled_at >= previousLogin.since
      && bet.status !== 'pending',
    )
    : []

  function navigateTo(page: AppPage, bettingLeagueId?: string) {
    const url = page === 'bet' && bettingLeagueId
      ? `${pagePaths.bet}?league=${encodeURIComponent(bettingLeagueId)}`
      : pagePaths[page]
    window.history.pushState({}, '', url)
    if (page === 'bet' || page === 'shuffle') {
      setSelectedLeagueId(page === 'bet' ? bettingLeagueId ?? '' : '')
      setSelectedOutcomeByMarket({})
      setStakeInput('')
    }
    if (page === 'league' && !selectedLeagueId && leagues.length > 0) {
      setSelectedLeagueId(leagues[0].id)
    }
    setActivePage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const loadDashboard = useCallback(async (showLoading = true) => {
    if (!userId) return

    if (showLoading) {
      setDashboard((current) => current?.userId === userId
        ? { ...current, error: '', isLoading: true }
        : {
          userId,
          events: [],
          bets: [],
          summary: emptyBettingTotals,
          error: '',
          isLoading: true,
        })
    }

    try {
      const loadAllBets = async () => {
        const allBets: BetRow[] = []
        let offset = 0
        let hasMore = true
        while (hasMore) {
          const { data, error } = await supabase
            .from('bets')
            .select(
              'id, stake, status, payout, placed_at, settled_at, bet_legs(id, market_id, odds_at_placement, market:event_markets!bet_legs_market_id_fkey(market_type, name, period, player_name, stat_type, line_value, event:events!event_markets_event_id_fkey(id, sport, league, home_team, away_team, starts_at, status)), outcome:market_outcomes!bet_legs_outcome_market_fkey(outcome_key, label, line_value, result))',
            )
            .eq('user_id', userId)
            .is('league_id', null)
            .order('placed_at', { ascending: false })
            .order('id', { ascending: false })
            .range(offset, offset + 999)
            .returns<BetRow[]>()
          if (error) throw new Error(error.message)

          const page = data ?? []
          allBets.push(...page)
          hasMore = page.length === 1000
          offset += page.length
        }
        return allBets
      }

      const [summaryResult, eventsResult, bets] = await Promise.all([
        supabase.rpc('get_betting_summary').single().returns<BettingTotals>(),
        supabase
          .from('events')
          .select(
            'id, sport, league, home_team, away_team, starts_at, status, event_markets(id, market_type, name, period, player_name, stat_type, line_value, status, market_outcomes(id, outcome_key, label, odds, line_value, result))',
          )
          .in('status', ['scheduled', 'live'])
          .order('starts_at', { ascending: true })
          .returns<EventRow[]>(),
        loadAllBets(),
      ])

      if (summaryResult.error) throw new Error(summaryResult.error.message)
      if (eventsResult.error) throw new Error(eventsResult.error.message)
      if (summaryResult.data === null) {
        throw new Error('Could not load your betting performance.')
      }

      setDashboard({
        userId,
        events: eventsResult.data ?? [],
        bets,
        summary: summaryResult.data,
        error: '',
        isLoading: false,
      })
    } catch (error: unknown) {
      setDashboard((current) => ({
        userId,
        events: current?.userId === userId ? current.events : [],
        bets: current?.userId === userId ? current.bets : [],
        summary: current?.userId === userId ? current.summary : emptyBettingTotals,
        error: getErrorMessage(error),
        isLoading: false,
      }))
    }
  }, [userId])

  const loadLeagues = useCallback(async () => {
    if (!userId) {
      setLeagues([])
      setSelectedLeagueId('')
      setLeagueStandings([])
      return
    }

    try {
      const { data, error } = await supabase
        .from('fantasy_leagues')
        .select('id, name, invite_code, sport, league, max_bets_per_day, season_mode, created_at')
        .order('created_at', { ascending: false })
        .returns<Omit<FantasyLeague, 'member_count'>[]>()
      if (error) throw new Error(error.message)

      const leaguesWithCounts = await Promise.all((data ?? []).map(async (league) => {
        const { count, error: countError } = await supabase
          .from('fantasy_league_members')
          .select('user_id', { count: 'exact', head: true })
          .eq('league_id', league.id)
        if (countError) throw new Error(countError.message)
        if (count === null) throw new Error(`Could not load the roster size for ${league.name}.`)
        return { ...league, member_count: count }
      }))

      setLeagueError('')
      setLeagues(leaguesWithCounts)
      setSelectedLeagueId((current) =>
        leaguesWithCounts.some((league) => league.id === current) ? current : '',
      )
    } catch (error: unknown) {
      setLeagueError(getErrorMessage(error))
    }
  }, [userId])

  const loadFantasyWallet = useCallback(async (leagueId: string) => {
    if (!userId) return null

    const { data, error } = await supabase
      .from('fantasy_league_wallets')
      .select('balance')
      .eq('league_id', leagueId)
      .eq('user_id', userId)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (!data) throw new Error('Your fantasy wallet is unavailable for this league.')

    const balance = Number(data.balance)
    if (!Number.isFinite(balance)) {
      throw new Error('The fantasy wallet returned an invalid balance.')
    }

    const wallet = { leagueId, balance }
    setFantasyWallet(wallet)
    return wallet
  }, [userId])

  useEffect(() => {
    if (!userId || !selectedLeagueId) {
      setFantasyWallet(null)
      return
    }

    let isCurrent = true
    const refreshWallet = async () => {
      try {
        await loadFantasyWallet(selectedLeagueId)
        if (isCurrent) setLeagueError('')
      } catch (error: unknown) {
        if (isCurrent) {
          setFantasyWallet((current) =>
            current?.leagueId === selectedLeagueId ? null : current,
          )
          setLeagueError(getErrorMessage(error))
        }
      }
    }

    void refreshWallet()
    const timer = window.setInterval(() => void refreshWallet(), 30_000)

    return () => {
      isCurrent = false
      window.clearInterval(timer)
    }
  }, [userId, selectedLeagueId, loadFantasyWallet])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      const page = getPageFromPath(window.location.pathname)
      if (page === 'bet' || page === 'shuffle') {
        setSelectedLeagueId(
          page === 'bet' ? new URLSearchParams(window.location.search).get('league') ?? '' : '',
        )
        setSelectedOutcomeByMarket({})
        setStakeInput('')
      }
      setActivePage(page)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    let isCurrent = true
    setPreviousLogin(null)
    setLoginHistoryError('')

    if (!userId) {
      setIsLoadingLoginHistory(false)
      return () => {
        isCurrent = false
      }
    }

    setIsLoadingLoginHistory(true)
    const loadLoginHistory = async () => {
      try {
        const { data, error } = await supabase
          .from('login_history')
          .select('logged_at')
          .eq('user_id', userId)
          .order('logged_at', { ascending: false })
          .limit(2)
        if (!isCurrent) return
        if (error) {
          setLoginHistoryError(error.message)
          return
        }

        const previousLoginAt = getPreviousLoginTimestamp(data ?? [])
        setPreviousLogin(previousLoginAt
          ? {
            since: previousLoginAt,
            priorDate: formatLoginTimestamp(previousLoginAt),
          }
          : null)
      } catch (error: unknown) {
        if (isCurrent) setLoginHistoryError(getErrorMessage(error))
      } finally {
        if (isCurrent) setIsLoadingLoginHistory(false)
      }
    }
    void loadLoginHistory()

    return () => {
      isCurrent = false
    }
  }, [userId])

  useEffect(() => {
    let isMounted = true
    let isClearingUnverifiedSession = false
    const acceptSession = (nextSession: Session | null) => {
      if (!isMounted) return
      if (!nextSession) {
        setSession(null)
        return
      }
      if (!nextSession.user.email_confirmed_at) {
        setSession(null)
        setPendingVerificationEmail(nextSession.user.email ?? '')
        setAuthMessage('Confirm your email before signing in. Check your inbox or resend the confirmation link.')
        if (isClearingUnverifiedSession) return

        isClearingUnverifiedSession = true
        window.setTimeout(() => {
          void supabase.auth.signOut({ scope: 'local' })
            .then(({ error }) => {
              if (isMounted && error) setAuthError(error.message)
            })
            .catch((error: unknown) => {
              if (isMounted) setAuthError(getErrorMessage(error))
            })
            .finally(() => {
              isClearingUnverifiedSession = false
            })
        }, 0)
        return
      }

      setPendingVerificationEmail('')
      setSession(nextSession)
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      acceptSession(nextSession)
    })

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return
        if (error) setAuthError(error.message)
        else acceptSession(data.session)
        setIsCheckingSession(false)
      })
      .catch((error: unknown) => {
        if (!isMounted) return
        setAuthError(getErrorMessage(error))
        setIsCheckingSession(false)
      })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    setSelectedOutcomeByMarket({})
    setStakeInput('')
    requestBySlip.current = null

    if (!userId) {
      setDashboard(null)
      return
    }

    let isCurrent = true
    let refreshTimer: ReturnType<typeof setTimeout> | null = null
    void loadDashboard()

    const channel = supabase
      .channel(`dashboard-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
        if (refreshTimer) clearTimeout(refreshTimer)
        refreshTimer = setTimeout(() => {
          if (isCurrent) void loadDashboard(false)
        }, 100)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event_markets' }, () => {
        if (refreshTimer) clearTimeout(refreshTimer)
        refreshTimer = setTimeout(() => {
          if (isCurrent) void loadDashboard(false)
        }, 100)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'market_outcomes' }, () => {
        if (refreshTimer) clearTimeout(refreshTimer)
        refreshTimer = setTimeout(() => {
          if (isCurrent) void loadDashboard(false)
        }, 100)
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bets', filter: `user_id=eq.${userId}` },
        () => {
          if (refreshTimer) clearTimeout(refreshTimer)
          refreshTimer = setTimeout(() => {
            if (isCurrent) void loadDashboard(false)
          }, 100)
        },
      )
      .subscribe()

    return () => {
      isCurrent = false
      if (refreshTimer) clearTimeout(refreshTimer)
      void supabase.removeChannel(channel)
    }
  }, [userId, loadDashboard])

  useEffect(() => {
    void loadLeagues()
  }, [loadLeagues])

  useEffect(() => {
    if (activePage === 'league' && !selectedLeagueId && leagues.length > 0) {
      setSelectedLeagueId(leagues[0].id)
    }
  }, [activePage, leagues, selectedLeagueId])

  useEffect(() => {
    if (activePage !== 'league' || !selectedLeagueId) {
      setLeagueStandings([])
      return
    }

    let isCurrent = true
    const refreshStandings = async () => {
      try {
        const { data, error } = await supabase
          .rpc('get_fantasy_league_standings', { p_league_id: selectedLeagueId })
          .overrideTypes<FantasyStanding[], { merge: false }>()
        if (!isCurrent) return
        if (error) {
          setLeagueError(error.message)
          return
        }
        if (!Array.isArray(data)) {
          throw new Error('The league standings response was not a list.')
        }
        setLeagueStandings(data)
      } catch (error: unknown) {
        if (isCurrent) setLeagueError(getErrorMessage(error))
      }
    }
    void refreshStandings()
    const refreshTimer = window.setInterval(() => void refreshStandings(), 30_000)

    return () => {
      isCurrent = false
      window.clearInterval(refreshTimer)
    }
  }, [activePage, selectedLeagueId, currentDashboard?.bets])

  async function handlePlaceBet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBetError('')
    setBetMessage('')

    const stake = Number(stakeInput)
    const selectionsOpen = selectedLegs.every(({ event, market, outcome }) =>
      event.status === 'scheduled'
      && market.status === 'open'
      && outcome.result === 'pending'
      && isBettingWindowOpen(event.starts_at, now),
    )
    if (
      selectedLegs.length < 1
      || selectedLegs.length > 10
      || !selectionsOpen
      || !Number.isFinite(stake)
      || stake < 1
      || availableBalance === null
      || stake > Math.min(availableBalance, 1000)
    ) {
      setBetError('Choose 1 to 10 open outcomes within the seven-day window and enter a wager within your balance, from $1.00 to $1,000.00.')
      return
    }

    const potentialPayout = calculateParlayPayout(
      stake,
      selectedLegs.map((leg) => Number(leg.outcome.odds)),
    )
    if (potentialPayout > MAX_SIMULATED_PAYOUT) {
      setBetError('Potential return exceeds the supported simulated balance limit.')
      return
    }

    const outcomeIds = selectedLegs.map((leg) => leg.outcome.id).sort()
    const fingerprint = `${selectedLeagueId}:${stake.toFixed(2)}:${outcomeIds.join(',')}`
    if (requestBySlip.current?.fingerprint !== fingerprint) {
      requestBySlip.current = { fingerprint, id: crypto.randomUUID() }
    }
    const requestId = requestBySlip.current.id
    setIsSubmittingBet(true)

    try {
      const placedLeagueId = selectedLeagueId
      const { error } = selectedLeagueId
        ? await supabase.rpc('place_simulated_league_bet', {
          p_selections: outcomeIds.map((outcome_id) => ({ outcome_id })),
          p_stake: stake,
          p_request_id: requestId,
          p_league_id: selectedLeagueId,
        })
        : await supabase.rpc('place_simulated_bet', {
          p_selections: outcomeIds.map((outcome_id) => ({ outcome_id })),
          p_stake: stake,
          p_request_id: requestId,
        })

      if (error) throw new Error(error.message)

      requestBySlip.current = null
      setSelectedOutcomeByMarket({})
      setStakeInput('')
      setBetMessage(`Bet slip placed with ${selectedLegs.length} ${selectedLegs.length === 1 ? 'selection' : 'selections'}. The odds are locked at the price accepted.`)
      await loadDashboard(false)
      if (placedLeagueId) {
        void loadFantasyWallet(placedLeagueId).catch((walletError: unknown) => {
          setLeagueError(getErrorMessage(walletError))
        })
      }
    } catch (error: unknown) {
      setBetError(getErrorMessage(error))
    } finally {
      setIsSubmittingBet(false)
    }
  }

  async function handleCreateLeague(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLeagueError('')
    setLeagueMessage('')

    try {
      const { data, error } = await supabase.rpc('create_fantasy_league', {
        p_name: leagueName.trim(),
        p_sport: leagueSport,
        p_league: leagueCompetition,
        p_max_bets_per_day: Number(leagueDailyLimit),
        p_season_mode: leagueSeasonMode,
      }).single().returns<{ id: string; invite_code: string }>()
      if (error) throw new Error(error.message)
      if (!data) throw new Error('The league was created without an invite code.')

      setLeagueName('')
      setLeagueMessage(`League created. Share invite code ${data.invite_code} with other players.`)
      await loadLeagues()
      setSelectedLeagueId(data.id)
    } catch (error: unknown) {
      setLeagueError(getErrorMessage(error))
    }
  }

  async function handleJoinLeague(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLeagueError('')
    setLeagueMessage('')

    try {
      const { data, error } = await supabase.rpc('join_fantasy_league', {
        p_invite_code: inviteCodeInput.trim(),
      })
      if (error) throw new Error(error.message)
      if (!data) throw new Error('The league could not be joined.')

      setInviteCodeInput('')
      setLeagueMessage('You joined the league.')
      await loadLeagues()
      setSelectedLeagueId(data)
    } catch (error: unknown) {
      setLeagueError(getErrorMessage(error))
    }
  }

  async function handleCopyInviteCode() {
    if (!selectedLeague) return
    try {
      await navigator.clipboard.writeText(selectedLeague.invite_code)
      setLeagueMessage('Invite code copied.')
      setLeagueError('')
    } catch (error: unknown) {
      setLeagueError(`Could not copy the invite code: ${getErrorMessage(error)}`)
    }
  }

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthError('')
    setAuthMessage('')
    setIsSubmitting(true)

    try {
      const normalizedEmail = email.trim()
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })

        if (error) {
          setAuthError(error.message)
        } else if (data.session?.user.email_confirmed_at) {
          setSession(data.session)
          setPendingVerificationEmail('')
          setAuthMessage('Your account is ready.')
        } else {
          setSession(null)
          setPendingVerificationEmail(normalizedEmail)
          setAuthMessage('Account created. Check your email to confirm it, then sign in.')
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        })

        if (error) {
          setAuthError(error.message)
          if (error.code === 'email_not_confirmed') {
            setPendingVerificationEmail(normalizedEmail)
          }
        } else if (!data.user.email_confirmed_at) {
          setSession(null)
          setPendingVerificationEmail(normalizedEmail)
          setAuthMessage('Confirm your email before signing in. Check your inbox or resend the confirmation link.')
        } else {
          setSession(data.session)
          setPendingVerificationEmail('')
        }
      }
    } catch (error: unknown) {
      setAuthError(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResendVerification() {
    if (!pendingVerificationEmail) return
    setAuthError('')
    setAuthMessage('')
    setIsSubmitting(true)

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: pendingVerificationEmail,
        options: {
          emailRedirectTo: window.location.origin,
        },
      })
      if (error) throw new Error(error.message)
      setAuthMessage('If confirmation is needed, a new link has been sent.')
    } catch (error: unknown) {
      setAuthError(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleSignOut() {
    setAuthError('')

    try {
      const { error } = await supabase.auth.signOut()
      if (error) setAuthError(error.message)
    } catch (error: unknown) {
      setAuthError(getErrorMessage(error))
    }
  }

  function changeAuthMode(mode: AuthMode) {
    setAuthMode(mode)
    setAuthError('')
    setAuthMessage('')
  }

  if (isCheckingSession) {
    return (
      <main className="app-shell centered-state">
        <p>Loading your account...</p>
      </main>
    )
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a
          className="brand"
          href="/"
          aria-label="SmartDice home"
          onClick={(event) => {
            if (session) {
              event.preventDefault()
              navigateTo('home')
            }
          }}
        >
          <img className="brand-logo" src={smartDiceLogo} alt="" />
        </a>
        {session && (
          <nav className="main-navigation" aria-label="Main navigation">
            {([
              ['home', 'Home'],
              ['bet', 'Place a bet'],
              ['progress', 'Personal progress'],
              ['calendar', 'Calendar'],
              ['results', 'Last login'],
              ['league', 'Fantasy league'],
            ] as const).map(([page, label]) => (
              <a
                aria-current={activePage === page ? 'page' : undefined}
                className={activePage === page ? 'navigation-link active' : 'navigation-link'}
                href={pagePaths[page]}
                key={page}
                onClick={(event) => {
                  event.preventDefault()
                  navigateTo(page)
                }}
              >
                {label}
              </a>
            ))}
          </nav>
        )}
        {session && (
          <div className="account-controls">
            <span className="account-email">{session.user.email}</span>
            <button className="button button-quiet" onClick={handleSignOut} type="button">
              Sign out
            </button>
          </div>
        )}
      </header>

      <main className="main-content">
        {!session ? (
          <>
            <section className="auth-layout">
              <div className="intro">
                <p className="eyebrow">SPORTS PICKS, PRACTICE MODE</p>
                <h1>Play the picks.<br />Not the stakes.</h1>
                <p className="intro-copy">
                  Explore sports matchups and track fictional bets with no real-money wagering.
                </p>
                <div className="intro-note">
                  <span className="note-dot" aria-hidden="true" />
                  <span>Practice only. No deposits or cash-outs.</span>
                </div>
                {activePage !== 'bet' && (
                  <button
                    className="button button-primary guest-feature-link"
                    onClick={() => navigateTo('bet')}
                    type="button"
                  >
                    See today's six featured bets
                  </button>
                )}
              </div>

              <section className="auth-card" aria-labelledby="auth-title">
                <div className="auth-tabs" aria-label="Account action">
                  <button
                    aria-pressed={authMode === 'signin'}
                    className={authMode === 'signin' ? 'auth-tab active' : 'auth-tab'}
                    onClick={() => changeAuthMode('signin')}
                    type="button"
                  >
                    Sign in
                  </button>
                  <button
                    aria-pressed={authMode === 'signup'}
                    className={authMode === 'signup' ? 'auth-tab active' : 'auth-tab'}
                    onClick={() => changeAuthMode('signup')}
                    type="button"
                  >
                    Create account
                  </button>
                </div>

                <div className="auth-card-content">
                  <h2 id="auth-title">
                    {authMode === 'signin'
                      ? activePage === 'bet' ? 'Sign in to place a bet' : 'Welcome back'
                      : 'Create your account'}
                  </h2>
                  <p className="muted">
                    {authMode === 'signin'
                      ? activePage === 'bet'
                        ? "Sign in to add a featured pick and place your practice bet."
                        : 'Sign in to see the latest matchups.'
                      : 'Use your email to get started.'}
                  </p>

                  <form className="auth-form" onSubmit={handleAuthSubmit}>
                    <label htmlFor="email">Email</label>
                    <input
                      autoComplete="email"
                      id="email"
                      onChange={(event) => setEmail(event.target.value)}
                      required
                      type="email"
                      value={email}
                    />

                    <label htmlFor="password">Password</label>
                    <input
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      id="password"
                      minLength={6}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                      type="password"
                      value={password}
                    />

                    {authError && <p className="form-message error" role="alert">{authError}</p>}
                    {authMessage && <p className="form-message success" role="status">{authMessage}</p>}

                    <button className="button button-primary submit-button" disabled={isSubmitting} type="submit">
                      {isSubmitting
                        ? 'Please wait...'
                        : authMode === 'signin'
                          ? 'Sign in'
                          : 'Create account'}
                    </button>
                    {pendingVerificationEmail && (
                      <button
                        className="button button-quiet"
                        disabled={isSubmitting}
                        onClick={() => void handleResendVerification()}
                        type="button"
                      >
                        Resend confirmation email
                      </button>
                    )}
                  </form>

                  <p className="auth-footnote">
                    Your account is managed securely by Supabase Auth.
                  </p>
                </div>
              </section>
            </section>
            {activePage === 'bet' && (
              <PublicFeaturedBets
                bets={featureBets}
              />
            )}
          </>
        ) : (
          <section className="events-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR PRACTICE ARENA</p>
                <h1>{{
                  home: 'SmartDice',
                  progress: 'Personal progress',
                  bet: 'Place a bet',
                  shuffle: 'Daily shuffle',
                  results: 'Last login results',
                  calendar: 'Betting calendar',
                  league: 'Fantasy league',
                }[activePage]}</h1>
                {activePage === 'home'
                  ? <h2 className="hero-subheading">Choose how you want to practice.</h2>
                  : <p className="muted">Practice only. No real-money wagering or cash-outs.</p>}
              </div>
              {activePage === 'home' && <span className="signed-in-badge">SIGNED IN</span>}
            </div>

            {authError && <p className="form-message error" role="alert">{authError}</p>}

            {!currentDashboard || (
              currentDashboard.isLoading
              && currentDashboard.events.length === 0
              && currentDashboard.bets.length === 0
              && !currentDashboard.error
            ) ? (
              <div className="empty-state"><p>Loading events...</p></div>
            ) : currentDashboard.error
              && currentDashboard.events.length === 0
              && currentDashboard.bets.length === 0 ? (
              <div className="empty-state error-state">
                <h2>Could not load your betting dashboard</h2>
                <p>{currentDashboard.error}</p>
                <p className="muted">
                  Apply the latest Supabase migration, then reload this page.
                </p>
              </div>
            ) : (
              <>
                {currentDashboard.error && (
                  <p className="form-message error" role="alert">{currentDashboard.error}</p>
                )}

                {activePage === 'home' && (
                  <>
                    <section className="home-feature-grid" aria-label="Main features">
                      <button
                        className="home-feature-card league-feature"
                        onClick={() => navigateTo('league')}
                        type="button"
                      >
                        <span className="feature-kicker">FANTASY LEAGUE</span>
                        <strong>Fantasy League Betting</strong>
                        <span>Practice with friends using a separate league balance and shared standings.</span>
                        <span className="feature-link">Open fantasy league <span aria-hidden="true">↗</span></span>
                      </button>
                      <button
                        className="home-feature-card bet-feature"
                        onClick={() => navigateTo('bet')}
                        type="button"
                      >
                        <span className="feature-kicker">TODAY'S FEATURED PICKS</span>
                        <strong>Place a bet</strong>
                        <span>Choose from six featured practice bets for December 6.</span>
                        <span className="feature-link">Open today's bets <span aria-hidden="true">↗</span></span>
                      </button>
                    </section>

                    <section className="home-quick-links" aria-labelledby="quick-links-heading">
                      <h2 id="quick-links-heading">Quick access</h2>
                      <div className="quick-link-grid">
                        {([
                          ['calendar', 'Calendar', 'See settled daily results.'],
                          ['results', 'Last login', 'Review results since your previous visit.'],
                          ['progress', 'Personal progress', 'Open your stats and practice tools.'],
                        ] as const).map(([page, title, description]) => (
                          <button
                            className="quick-link-card"
                            key={page}
                            onClick={() => navigateTo(page)}
                            type="button"
                          >
                            <strong>{title}</strong>
                            <span>{description}</span>
                          </button>
                        ))}
                      </div>
                    </section>
                  </>
                )}

                {activePage === 'progress' && (
                  <section className="progress-shortcuts" aria-labelledby="progress-tools-heading">
                    <h2 id="progress-tools-heading">Personal practice tools</h2>
                    <div className="quick-link-grid">
                      {([
                        ['bet', 'Place a bet', 'Choose from supplied event and market lines.'],
                        ['calendar', 'Calendar', 'Review settled results by day.'],
                        ['results', 'Last login', 'See what settled since your previous visit.'],
                        ['shuffle', 'Daily shuffle', 'Browse a daily rotation of eligible picks.'],
                      ] as const).map(([page, title, description]) => (
                        <button
                          className="quick-link-card"
                          key={page}
                          onClick={() => navigateTo(page)}
                          type="button"
                        >
                          <strong>{title}</strong>
                          <span>{description}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {performance && activePage === 'progress' && (
                  <section className="dashboard-overview" aria-labelledby="performance-title">
                    <h2 id="performance-title">Your performance</h2>
                    <div className="stats-grid">
                      <article className="stat-card balance-stat">
                        <span>Personal practice balance</span>
                        <strong>{formatCurrency(performance.balance)}</strong>
                        <small>Available for new wagers</small>
                      </article>
                      <article className="stat-card">
                        <span>All-time net</span>
                        <strong className={performance.net < 0 ? 'negative' : 'positive'}>
                          {formatSignedCurrency(performance.net)}
                        </strong>
                        <small>Settled bets only</small>
                      </article>
                      <article className="stat-card">
                        <span>Last 7 days</span>
                        <strong className={performance.recentNet < 0 ? 'negative' : 'positive'}>
                          {formatSignedCurrency(performance.recentNet)}
                        </strong>
                        <small>Net from recent settlements</small>
                      </article>
                      <article className="stat-card">
                        <span>Active bets</span>
                        <strong>{performance.activeBets}</strong>
                        <small>Waiting for event results</small>
                      </article>
                      <article className="stat-card">
                        <span>Total wagered</span>
                        <strong>{formatCurrency(performance.totalWagered)}</strong>
                        <small>Includes active bets</small>
                      </article>
                      <article className="stat-card">
                        <span>Total returned</span>
                        <strong>{formatCurrency(performance.totalPayouts)}</strong>
                        <small>Includes voided stake refunds</small>
                      </article>
                      <article className="stat-card">
                        <span>Win record</span>
                        <strong>{performance.wins}–{performance.losses}</strong>
                        <small>Voided and active bets excluded</small>
                      </article>
                      <article className="stat-card">
                        <span>Win rate</span>
                        <strong>{formatPercentage(performance.winPercentage)}</strong>
                        <small>Wins divided by decided bets</small>
                      </article>
                    </div>

                    <div className="performance-grid">
                      <PerformanceMeter
                        label="All-time performance"
                        net={performance.net}
                        returnPercentage={performance.returnPercentage}
                        settledWagered={performance.settledWagered}
                        barWidth={performance.returnBarWidth}
                      />
                      <PerformanceMeter
                        label="Seven-day performance"
                        net={performance.recentNet}
                        returnPercentage={performance.recentReturnPercentage}
                        settledWagered={performance.recentSettledWagered}
                        barWidth={performance.recentReturnBarWidth}
                      />
                    </div>
                  </section>
                )}

                {(activePage === 'bet' || activePage === 'shuffle') && (
                <section className="matchups-section" aria-labelledby="matchups-title">
                  <div className="subsection-heading">
                    <div>
                      <h2 id="matchups-title">{activePage === 'shuffle' ? "Today's available picks" : "Today's feature bets"}</h2>
                      <p className="muted">
                        {activePage === 'shuffle'
                          ? 'Daily rotation of real catalog markets inside the seven-day betting window.'
                          : 'Six curated practice picks for each date, selected from supplied event and market data.'}
                      </p>
                    </div>
                  </div>

                  {activePage === 'bet' && (
                    <>
                      <div className="feature-date-toolbar">
                        <strong>{featureDateLabel}</strong>
                        <span>Six featured bets · Eastern Time</span>
                      </div>
                      <div className="league-bet-selector">
                        <label htmlFor="bet-league">Betting balance</label>
                        <select
                          id="bet-league"
                          onChange={(event) => {
                            const leagueId = event.target.value
                            setSelectedLeagueId(leagueId)
                            window.history.replaceState(
                              {},
                              '',
                              leagueId
                                ? `${pagePaths.bet}?league=${encodeURIComponent(leagueId)}`
                                : pagePaths.bet,
                            )
                            setSelectedOutcomeByMarket({})
                            setBetError('')
                          }}
                          value={selectedLeagueId}
                        >
                          <option value="">Personal practice</option>
                          {leagues.map((league) => (
                            <option key={league.id} value={league.id}>{league.name}</option>
                          ))}
                        </select>
                        <span>
                          {selectedLeagueId
                            ? `${selectedLeague ? `${selectedLeague.name} · ${selectedLeague.max_bets_per_day} bets per day · ` : ''}Fantasy balance: ${
                              availableBalance === null ? 'Loading…' : formatCurrency(availableBalance)
                            }`
                            : `Personal balance: ${formatCurrency(currentDashboard.summary.balance)}`}
                        </span>
                      </div>
                    </>
                  )}

                  {betError && <p className="form-message error" role="alert">{betError}</p>}
                  {betMessage && <p className="form-message success" role="status">{betMessage}</p>}

                  {activePage === 'bet' ? (
                    <div className="feature-bet-grid">
                      {featureBets.map((featuredBet, index) => {
                        const { spec, event, market, outcome } = featuredBet
                        const isOutsideLeague = Boolean(
                          event && selectedLeague
                          && (
                            (selectedLeague.sport !== 'all'
                              && event.sport.toLowerCase() !== selectedLeague.sport.toLowerCase())
                            || (selectedLeague.league !== 'all'
                              && event.league?.toLowerCase() !== selectedLeague.league.toLowerCase())
                          ),
                        )
                        const isSelected = Boolean(
                          market && outcome
                          && selectedOutcomeByMarket[market.id] === outcome.id,
                        )
                        const canBet = Boolean(
                          !isOutsideLeague
                          &&
                          event?.status === 'scheduled'
                          && market?.status === 'open'
                          && outcome?.result === 'pending'
                          && isBettingWindowOpen(event.starts_at, now),
                        )
                        const canSelect =
                          canBet
                          && (isSelected || selectedLegs.length < 10)
                        const isUnavailable = !event || !market || !outcome

                        return (
                          <article className="feature-bet-card" key={spec.id}>
                            <div className="feature-bet-card-heading">
                              <span>FEATURE {index + 1}</span>
                              <span className={`event-status ${canBet ? 'scheduled' : 'cancelled'}`}>
                                {isUnavailable
                                  ? 'LINE UNAVAILABLE'
                                  : isOutsideLeague
                                  ? 'LEAGUE FILTER'
                                  : canBet ? 'OPEN' : 'CLOSED'}
                              </span>
                            </div>
                            <div className="feature-bet-matchup">
                              <span>{spec.league}</span>
                              <strong>{spec.matchupLabel}</strong>
                              <time>
                                {event
                                  ? formatEasternEventTime(event.starts_at)
                                  : 'Scheduled time unavailable'}
                              </time>
                            </div>
                            <div className="feature-bet-pick">
                              <span>FEATURED PICK</span>
                              <strong>{spec.pickLabel}</strong>
                              <span className="feature-bet-odds">
                                {outcome ? formatOdds(Number(outcome.odds)) : '—'}
                              </span>
                            </div>
                            {isUnavailable && (
                              <p className="feature-bet-unavailable">
                                Supplied event or exact market line is not loaded in the catalog.
                              </p>
                            )}
                            {isOutsideLeague && (
                              <p className="feature-bet-unavailable">
                                This pick does not match the selected fantasy league.
                              </p>
                            )}
                            {event && market && outcome && !canBet && (
                              <p className="feature-bet-unavailable">
                                {event.status === 'scheduled'
                                  ? 'Betting is closed for this scheduled event.'
                                  : `Betting is closed · event ${event.status}.`}
                              </p>
                            )}
                            <button
                              aria-pressed={isSelected}
                              className={`button button-primary feature-bet-select${isSelected ? ' selected' : ''}`}
                              disabled={!canSelect}
                              onClick={() => {
                                setBetError('')
                                setBetMessage('')
                                setSelectedOutcomeByMarket((current) => {
                                  const next = { ...current }
                                  if (isSelected && market) {
                                    delete next[market.id]
                                  } else if (market && outcome) {
                                    next[market.id] = outcome.id
                                  }
                                  return next
                                })
                              }}
                              type="button"
                            >
                              {isSelected ? 'Added to slip' : 'Add to slip'}
                            </button>
                          </article>
                        )
                      })}
                    </div>
                  ) : displayedEvents.length === 0 ? (
                    <div className="empty-state">
                      <h2>No open catalog picks today</h2>
                      <p>
                        The shuffle only uses supplied scheduled events and priced markets inside the seven-day window.
                      </p>
                    </div>
                  ) : (
                    <div className="event-grid">
                      {displayedEvents.map((matchup) => {
                        const startsAt = Date.parse(matchup.starts_at)
                        const isFuture = Number.isFinite(startsAt) && startsAt > now.getTime()
                        const isFight = isCombatSport(matchup.sport)
                        const canBet =
                          matchup.status === 'scheduled'
                          && isBettingWindowOpen(matchup.starts_at, now)
                        const bettingOpensAt = new Date(startsAt - BETTING_WINDOW_MILLISECONDS)

                        return (
                          <article className="event-card" key={matchup.id}>
                            <div className="event-card-top">
                              <div>
                                <span className="event-sport">{matchup.sport}</span>
                                {matchup.league && (
                                  <span className="event-league">{matchup.league}</span>
                                )}
                              </div>
                              <span className={`event-status ${matchup.status}`}>
                                {getEventStatusLabel(matchup.status)}
                              </span>
                            </div>

                            <p className="event-time">
                              {new Date(matchup.starts_at).toLocaleString([], {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                            </p>

                            <div className="teams">
                              <div><span>{isFight ? 'FIGHTER 1' : 'HOME'}</span><strong>{matchup.home_team}</strong></div>
                              <span className="versus">VS</span>
                              <div className="away-team">
                                <span>{isFight ? 'FIGHTER 2' : 'AWAY'}</span><strong>{matchup.away_team}</strong>
                              </div>
                            </div>

                            <div className="market-list">
                              {matchup.event_markets.length === 0 ? (
                                <p className="event-closed-note">No market lines are available yet.</p>
                              ) : (
                                matchup.event_markets.map((market) => {
                                  const marketDetails = getMarketDetails(market)
                                  const selectedMarketOutcome = market.market_outcomes.find(
                                    (outcome) => outcome.id === selectedOutcomeByMarket[market.id],
                                  )
                                  return (
                                  <details className="market-group" key={market.id}>
                                    <summary className="market-summary">
                                      <span>
                                        <strong>{getMarketTitle(market)}</strong>
                                        {marketDetails && <small>{marketDetails}</small>}
                                      </span>
                                      <span className="market-summary-state">
                                        {selectedMarketOutcome
                                          ? `Selected: ${getOutcomeDisplayLabel(selectedMarketOutcome, market)}`
                                          : `${market.market_outcomes.length} lines`}
                                      </span>
                                    </summary>
                                    <div className="market-outcomes">
                                      {market.market_outcomes.map((outcome) => {
                                        const isSelected =
                                          selectedOutcomeByMarket[market.id] === outcome.id
                                        const canSelect =
                                          canBet
                                          && market.status === 'open'
                                          && outcome.result === 'pending'
                                          && (
                                            selectedOutcomeByMarket[market.id] !== undefined
                                            || selectedLegs.length < 10
                                          )
                                        return (
                                          <button
                                            aria-pressed={isSelected}
                                            className={`market-outcome${isSelected ? ' selected' : ''}`}
                                            disabled={!canSelect}
                                            key={outcome.id}
                                            onClick={() => {
                                              setBetError('')
                                              setBetMessage('')
                                              setSelectedOutcomeByMarket((current) => {
                                                const next = { ...current }
                                                if (next[market.id] === outcome.id) {
                                                  delete next[market.id]
                                                } else {
                                                  next[market.id] = outcome.id
                                                }
                                                return next
                                              })
                                            }}
                                            type="button"
                                          >
                                            <span>{getOutcomeDisplayLabel(outcome, market)}</span>
                                            <strong>{formatOdds(Number(outcome.odds))}</strong>
                                          </button>
                                        )
                                      })}
                                    </div>
                                    {market.status !== 'open' && (
                                      <p className="market-closed-note">Market {market.status}</p>
                                    )}
                                  </details>
                                  )
                                })
                              )}
                            </div>

                            {!canBet && (
                              <p className="event-closed-note">
                                {matchup.status === 'scheduled' && !isFuture
                                  ? 'Betting closed · event has started'
                                  : matchup.status === 'scheduled'
                                  ? `Wagers open ${bettingOpensAt.toLocaleString([], {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                  })}`
                                  : 'Betting closed · event in progress'}
                              </p>
                            )}
                          </article>
                        )
                      })}
                    </div>
                  )}

                  <section className="bet-slip" aria-labelledby="bet-slip-title">
                    <div className="subsection-heading">
                      <div>
                        <h2 id="bet-slip-title">Bet slip</h2>
                        <p className="muted">
                          {selectedLeagueId
                            ? `Fantasy league bet${selectedLeague ? ` · ${selectedLeague.name}` : ''} · ${
                              availableBalance === null ? 'Loading fantasy balance…' : `${formatCurrency(availableBalance)} available`
                            }`
                            : `Personal practice bet · ${formatCurrency(currentDashboard.summary.balance)} available`}
                          {' · '}Add up to 10 selections, one per market. Canceled legs refund the full stake.
                        </p>
                      </div>
                    </div>

                    {selectedLegs.length === 0 ? (
                      <p className="bet-slip-empty">Choose an outcome from an open market to start a slip.</p>
                    ) : (
                      <form className="bet-form" onSubmit={(formEvent) => void handlePlaceBet(formEvent)}>
                        <ol className="bet-slip-selections">
                          {selectedLegs.map(({ event, market, outcome }) => (
                            <li key={market.id}>
                              <div>
                                <strong>{getMatchupText(event)}</strong>
                                <span>
                                  {getMarketTitle(market)} · {getOutcomeDisplayLabel(outcome, market)}
                                  {' · '}{formatOdds(Number(outcome.odds))}
                                </span>
                              </div>
                              <button
                                aria-label={`Remove ${outcome.label} from bet slip`}
                                className="remove-selection"
                                onClick={() => {
                                  setSelectedOutcomeByMarket((current) => {
                                  const next = { ...current }
                                  delete next[market.id]
                                  return next
                                  })
                                }}
                                type="button"
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ol>

                        <label htmlFor="slip-stake">Simulated wager</label>
                        <input
                          id="slip-stake"
                          max={availableBalance === null ? undefined : Math.min(availableBalance, 1000)}
                          min="1"
                          onChange={(changeEvent) => {
                            setBetError('')
                            setBetMessage('')
                            setStakeInput(changeEvent.target.value)
                          }}
                          required
                          step="0.01"
                          type="number"
                          value={stakeInput}
                        />

                        {(() => {
                          const stake = Number(stakeInput)
                          const combinedOdds = calculateCombinedOdds(
                            selectedLegs.map((leg) => Number(leg.outcome.odds)),
                          )
                          const potentialPayout =
                            Number.isFinite(stake)
                            && stake >= 1
                            && availableBalance !== null
                            && stake <= Math.min(availableBalance, 1000)
                              ? calculateParlayPayout(
                                stake,
                                selectedLegs.map((leg) => Number(leg.outcome.odds)),
                              )
                              : null
                          const potentialPayoutSupported =
                            potentialPayout !== null && potentialPayout <= MAX_SIMULATED_PAYOUT
                          const allSelectionsOpen = selectedLegs.every(({ event, market, outcome }) =>
                            event.status === 'scheduled'
                            && market.status === 'open'
                            && outcome.result === 'pending'
                            && isBettingWindowOpen(event.starts_at, now),
                          )

                          return (
                            <>
                              {potentialPayout !== null && (
                                <p className="payout-preview">
                                  Combined odds <strong>{formatParlayOdds(combinedOdds)}</strong>
                                  <span>
                                  Potential return {formatCurrency(potentialPayout)} ·
                                  {' '}potential profit {formatCurrency(potentialPayout - stake)}
                                  </span>
                                  {!potentialPayoutSupported && (
                                    <span className="payout-limit-warning">
                                      Potential return exceeds the supported simulated balance limit.
                                    </span>
                                  )}
                                </p>
                              )}
                              <button
                                className="button button-primary submit-button"
                                disabled={
                                  isSubmittingBet
                                  || selectedLegs.length > 10
                                  || !allSelectionsOpen
                                  || !potentialPayoutSupported
                                }
                                type="submit"
                              >
                                {isSubmittingBet ? 'Placing bet slip...' : 'Place simulated bet'}
                              </button>
                            </>
                          )
                        })()}
                      </form>
                    )}
                  </section>
                </section>
                )}

                {activePage === 'results' && (
                  <section className="last-login-panel" aria-labelledby="last-login-heading">
                    <div className="subsection-heading">
                      <div>
                        <h2 id="last-login-heading">Results since your previous successful login</h2>
                        <p className="muted">
                          {previousLogin
                            ? `Your previous login was ${previousLogin.priorDate}.`
                            : 'Only results settled after your previous successful login appear here.'}
                        </p>
                      </div>
                    </div>
                    {isLoadingLoginHistory ? (
                      <div className="empty-state" role="status">Loading your login history…</div>
                    ) : loginHistoryError ? (
                      <div className="empty-state" role="alert">
                        <h2>Login history is unavailable</h2>
                        <p>{loginHistoryError}</p>
                      </div>
                    ) : !previousLogin ? (
                      <div className="empty-state">
                        <h2>No previous login recorded yet</h2>
                        <p>Once another successful login is recorded, results settled since that login will appear here.</p>
                      </div>
                    ) : returnBets.length === 0 ? (
                      <div className="empty-state">
                        <h2>No new settled results</h2>
                        <p>No bets settled after your previous visit. Active bets do not count as earnings or losses.</p>
                      </div>
                    ) : (
                      <div className="bet-list">
                        {returnBets.map((bet) => (
                          <article className="bet-row" key={bet.id}>
                            <div className="bet-row-main">
                              <div>
                                <span className={`bet-status ${bet.status}`}>{getBetStatusLabel(bet.status)}</span>
                                <h3>{bet.bet_legs.length === 1 ? 'Single selection' : `${bet.bet_legs.length}-selection parlay`}</h3>
                              </div>
                              <span className="bet-placed-at">
                                Settled {bet.settled_at ? new Date(bet.settled_at).toLocaleString() : ''}
                              </span>
                            </div>
                            <p className={`performance-net ${(calculateBetNet(bet.status, Number(bet.stake), bet.payout === null ? null : Number(bet.payout)) ?? 0) < 0 ? 'negative' : 'positive'}`}>
                              {formatSignedCurrency(calculateBetNet(bet.status, Number(bet.stake), bet.payout === null ? null : Number(bet.payout)) ?? 0)}
                            </p>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {activePage === 'calendar' && (
                  <section className="calendar-panel" aria-labelledby="calendar-heading">
                    <div className="calendar-toolbar">
                      <div>
                        <h2 id="calendar-heading">Practice progress</h2>
                        <p className="muted">Only settled net results appear on the calendar. Voids are zero; pending slips are excluded.</p>
                      </div>
                      <div className="calendar-month-controls">
                        <button
                          aria-label="Previous month"
                          className="button button-quiet"
                          onClick={() => {
                            setCalendarSelectedDay(null)
                            setCalendarMonth((month) => new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() - 1, 1)))
                          }}
                          type="button"
                        >←</button>
                        <strong>{calendarMonth.toLocaleDateString([], { month: 'long', year: 'numeric', timeZone: 'UTC' })}</strong>
                        <button
                          aria-label="Next month"
                          className="button button-quiet"
                          onClick={() => {
                            setCalendarSelectedDay(null)
                            setCalendarMonth((month) => new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)))
                          }}
                          type="button"
                        >→</button>
                      </div>
                    </div>
                    {(() => {
                      const monthPrefix = `${calendarMonth.getUTCFullYear()}-${String(calendarMonth.getUTCMonth() + 1).padStart(2, '0')}`
                      const monthEntries = Object.entries(settledDailyNet).filter(([date]) => date.startsWith(`${monthPrefix}-`))
                      const monthNet = monthEntries.reduce((total, [, net]) => total + net, 0)
                      const days = getMonthDays(calendarMonth.getUTCFullYear(), calendarMonth.getUTCMonth())
                      return (
                        <>
                          <div className="calendar-summary">
                            <span>Month net</span>
                            <strong className={monthNet < 0 ? 'negative' : monthNet > 0 ? 'positive' : ''}>
                              {formatSignedCurrency(monthNet)}
                            </strong>
                            <span>{monthEntries.length} days with settled bets</span>
                          </div>
                          <div className="calendar-grid" role="grid" aria-label="Settled daily net results">
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                              <span className="calendar-weekday" key={day} role="columnheader">{day}</span>
                            ))}
                            {days.map((date, index) => {
                              if (!date) return <span aria-hidden="true" className="calendar-day empty" key={`empty-${index}`} />
                              const net = settledDailyNet[date]
                              const dayLabel = Number(date.slice(-2))
                              const tone = net === undefined ? '' : net < 0 ? 'negative' : net > 0 ? 'positive' : 'neutral'
                              return (
                                <button
                                  aria-label={`${date}${net === undefined ? ', no settled results' : `, net ${formatSignedCurrency(net)}`}`}
                                  aria-pressed={calendarSelectedDay === date}
                                  className={`calendar-day ${tone}${calendarSelectedDay === date ? ' selected' : ''}`}
                                  key={date}
                                  onClick={() => setCalendarSelectedDay(date)}
                                  role="gridcell"
                                  type="button"
                                >
                                  <span>{dayLabel}</span>
                                  {net !== undefined && <strong>{formatSignedCurrency(net)}</strong>}
                                </button>
                              )
                            })}
                          </div>
                          {calendarSelectedDay && (
                            <p className="calendar-selected-result">
                              {new Date(`${calendarSelectedDay}T00:00:00Z`).toLocaleDateString([], { dateStyle: 'full', timeZone: 'UTC' })}
                              {' · '}
                              {settledDailyNet[calendarSelectedDay] === undefined
                                ? 'No settled bets'
                                : formatSignedCurrency(settledDailyNet[calendarSelectedDay])}
                            </p>
                          )}
                        </>
                      )
                    })()}
                  </section>
                )}

                {activePage === 'league' && (
                  <section className="fantasy-page" aria-labelledby="fantasy-heading">
                    <div className="subsection-heading">
                      <div>
                        <h2 id="fantasy-heading">Compete with practice picks</h2>
                        <p className="muted">Share a private invite code and compare simulated league results. Each league supports 10 members, and each user can belong to 2 leagues.</p>
                      </div>
                    </div>
                    {leagueError && <p className="form-message error" role="alert">{leagueError}</p>}
                    {leagueMessage && <p className="form-message success" role="status">{leagueMessage}</p>}
                    <div className="league-cap-status">
                      <span>Your league memberships</span>
                      <strong>{leagues.length} / 2</strong>
                      {!canJoinOrCreateLeague && (
                        <span>You are at the two-league limit. This includes leagues you created.</span>
                      )}
                    </div>
                    <div className="fantasy-forms">
                      <form className="fantasy-form" onSubmit={(event) => void handleCreateLeague(event)}>
                        <h3>Create a league</h3>
                        <label htmlFor="league-name">League name</label>
                        <input id="league-name" maxLength={60} minLength={3} onChange={(event) => setLeagueName(event.target.value)} placeholder="Name your league" required value={leagueName} />
                        <label htmlFor="league-sport">Sport</label>
                        <select id="league-sport" onChange={(event) => {
                          setLeagueSport(event.target.value)
                          setLeagueCompetition('all')
                        }} value={leagueSport}>
                          <option value="all">All sports</option>
                          {sportOptions.map((sport) => <option key={sport} value={sport}>{sport}</option>)}
                        </select>
                        <label htmlFor="league-competition">League / competition</label>
                        <select id="league-competition" onChange={(event) => setLeagueCompetition(event.target.value)} value={leagueCompetition}>
                          <option value="all">All competitions</option>
                          {competitionOptions.map((competition) => <option key={competition} value={competition}>{competition}</option>)}
                        </select>
                        <label htmlFor="league-limit">Maximum bets per day</label>
                        <input id="league-limit" max="50" min="1" onChange={(event) => setLeagueDailyLimit(event.target.value)} required type="number" value={leagueDailyLimit} />
                        <label htmlFor="league-season">Season mode</label>
                        <select id="league-season" onChange={(event) => setLeagueSeasonMode(event.target.value as FantasyLeague['season_mode'])} value={leagueSeasonMode}>
                          <option value="full_season">Full season</option>
                          <option value="all_time">All time</option>
                          <option value="calendar_month">Calendar month</option>
                          <option value="rolling_30_days">Rolling 30 days</option>
                        </select>
                        <button className="button button-primary" disabled={!canJoinOrCreateLeague} type="submit">Create league</button>
                      </form>

                      <form className="fantasy-form" onSubmit={(event) => void handleJoinLeague(event)}>
                        <h3>Join a league</h3>
                        <p className="muted">Ask a league member for their invite code. The league must have an open member spot.</p>
                        <label htmlFor="invite-code">Invite code</label>
                        <input autoCapitalize="characters" autoComplete="off" id="invite-code" maxLength={12} onChange={(event) => setInviteCodeInput(event.target.value.toUpperCase())} placeholder="Enter 12-character code" required value={inviteCodeInput} />
                        <button className="button button-primary" disabled={!canJoinOrCreateLeague} type="submit">Join league</button>
                      </form>
                    </div>

                    {leagues.length > 0 && (
                      <section className="league-betting-areas" aria-labelledby="league-betting-heading">
                        <div className="subsection-heading">
                          <div>
                            <h3 id="league-betting-heading">Separate league betting areas</h3>
                            <p className="muted">Choose a league to open its own betting context and fantasy wallet.</p>
                          </div>
                        </div>
                        <div className="league-betting-grid">
                          {leagues.map((league) => (
                            <article className="league-betting-card" key={league.id}>
                              <div>
                                <span className="feature-kicker">FANTASY LEAGUE</span>
                                <h4>{league.name}</h4>
                                <p>
                                  {league.sport === 'all' ? 'All sports' : league.sport}
                                  {league.league === 'all' ? '' : ` · ${league.league}`}
                                </p>
                                <small>{league.member_count} / 10 members · Separate league balance</small>
                              </div>
                              <button
                                className="button button-primary"
                                onClick={() => navigateTo('bet', league.id)}
                                type="button"
                              >
                                Place bets in {league.name}
                              </button>
                            </article>
                          ))}
                        </div>
                      </section>
                    )}

                    {leagues.length > 0 && (
                      <section className="league-standings-section" aria-labelledby="standings-heading">
                        <div className="league-heading-row">
                          <div>
                            <h3 id="standings-heading">League standings</h3>
                            <p className="muted">Net uses settled league bets only; open bets are not counted as profit or loss.</p>
                          </div>
                          <select aria-label="Choose a league" onChange={(event) => setSelectedLeagueId(event.target.value)} value={selectedLeagueId}>
                            {leagues.map((league) => <option key={league.id} value={league.id}>{league.name}</option>)}
                          </select>
                        </div>
                        {selectedLeague && (
                          <div className="league-invite">
                            <div>
                              <strong>{selectedLeague.name}</strong>
                              <span>
                                {selectedLeague.sport === 'all' ? 'All sports' : selectedLeague.sport}
                                {selectedLeague.league === 'all' ? '' : ` · ${selectedLeague.league}`}
                                {' · '}{selectedLeague.max_bets_per_day} bets/day · {selectedLeague.season_mode.replaceAll('_', ' ')}
                              </span>
                              <span>{selectedLeague.member_count} / 10 members</span>
                              <span>
                                Fantasy balance: {availableBalance === null
                                  ? 'Loading…'
                                  : formatCurrency(availableBalance)}
                              </span>
                            </div>
                            <div className="invite-code-block">
                              <span>INVITE CODE</span>
                              <code>{selectedLeague.invite_code}</code>
                            </div>
                            <button className="button button-quiet" onClick={() => void handleCopyInviteCode()} type="button">Copy code</button>
                          </div>
                        )}
                        {leagueStandings.length === 0 ? (
                          <div className="empty-state"><p>No league results yet. Place a league-tagged bet to start the standings.</p></div>
                        ) : (
                          <div className="standings-list">
                            {leagueStandings.map((standing, index) => (
                              <article className="standing-row" key={standing.user_id}>
                                <strong className="standing-rank">#{index + 1}</strong>
                                <span>{standing.player_name}{standing.user_id === userId ? ' · You' : ''}</span>
                                <strong className={Number(standing.net) < 0 ? 'negative' : 'positive'}>
                                  {formatSignedCurrency(Number(standing.net))}
                                </strong>
                                <small>{standing.wins}W – {standing.losses}L · {standing.active_bets} active</small>
                              </article>
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </section>
                )}

                {activePage === 'results' && (
                <section className="bet-history" aria-labelledby="bet-history-title">
                  <div className="subsection-heading">
                    <div>
                      <h2 id="bet-history-title">Your bet activity</h2>
                      <p className="muted">Odds are recorded at the time each bet is placed.</p>
                    </div>
                  </div>

                  {currentDashboard.bets.length === 0 ? (
                    <div className="empty-state">
                      <h2>No bets yet</h2>
                      <p>Your active and settled bets will appear here.</p>
                    </div>
                  ) : (
                    <div className="bet-list">
                      {currentDashboard.bets.map((bet) => {
                        const betNet = calculateBetNet(bet.status, bet.stake, bet.payout)
                        return (
                          <article className="bet-row" key={bet.id}>
                            <div className="bet-row-main">
                              <div>
                                <span className={`bet-status ${bet.status}`}>
                                  {getBetStatusLabel(bet.status)}
                                </span>
                                <h3>{bet.bet_legs.length === 1 ? 'Single selection' : `${bet.bet_legs.length}-selection parlay`}</h3>
                              </div>
                              <span className="bet-placed-at">
                                {new Date(bet.placed_at).toLocaleDateString()}
                              </span>
                            </div>
                            <ul className="bet-leg-history">
                              {bet.bet_legs.map((leg) => {
                                const event = leg.market?.event
                                const marketName = leg.market?.name ?? 'Market unavailable'
                                const marketDetails = leg.market ? getMarketDetails(leg.market) : ''
                                const selectionLabel = leg.outcome && leg.market
                                  ? getOutcomeDisplayLabel(leg.outcome, leg.market)
                                  : 'Outcome unavailable'
                                return (
                                  <li key={leg.id}>
                                    <div>
                                      <strong>
                                        {event
                                          ? getMatchupText(event)
                                          : 'Event unavailable'}
                                      </strong>
                                      <span>
                                        {event ? `${event.sport} · ` : ''}
                                        {marketName}
                                        {marketDetails ? ` · ${marketDetails}` : ''}
                                        {` · ${selectionLabel}`}
                                        {leg.outcome?.result && leg.outcome.result !== 'pending'
                                          ? ` · ${leg.outcome.result.toUpperCase()}`
                                          : ''}
                                      </span>
                                    </div>
                                    <span className="locked-odds">
                                      Locked {formatOdds(Number(leg.odds_at_placement))}
                                    </span>
                                  </li>
                                )
                              })}
                            </ul>
                            <div className="bet-row-details">
                              <span>Wager <strong>{formatCurrency(bet.stake)}</strong></span>
                              {bet.payout !== null && (
                                <>
                                  <span>Returned <strong>{formatCurrency(bet.payout)}</strong></span>
                                  <span className={betNet !== null && betNet < 0 ? 'negative' : 'positive'}>
                                    Net <strong>{formatSignedCurrency(betNet ?? 0)}</strong>
                                  </span>
                                </>
                              )}
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  )}
                </section>
                )}
              </>
            )}
          </section>
        )}
      </main>

      <footer className="site-footer">
        <span>SmartDice</span>
        <span>Simulated play only | No real-money wagering</span>
      </footer>
    </div>
  )
}

export default App
