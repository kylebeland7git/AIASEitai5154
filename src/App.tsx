import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import smartDiceLogo from './assets/SmartDice.png'
import {
  BETTING_WINDOW_MILLISECONDS,
  MAX_SIMULATED_PAYOUT,
  calculateBetNet,
  calculateCombinedOdds,
  calculatePerformance,
  calculateParlayPayout,
  isBettingWindowOpen,
  type BettingTotals,
  type BetStatus,
} from './lib/bettingMath'
import { supabase } from './lib/supabase'
import './App.css'

type AuthMode = 'signin' | 'signup'
type MarketResult = 'pending' | 'won' | 'lost' | 'void'
type MarketStatus = 'open' | 'closed' | 'settled' | 'void'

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
  return odds === null ? '—' : Number(odds).toFixed(2)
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
  'period' | 'player_name' | 'stat_type' | 'line_value'
>) {
  const details = [
    market.player_name,
    market.stat_type?.replaceAll('_', ' '),
    market.line_value === null ? null : `Line ${market.line_value}`,
    market.period === 'full_game' ? null : market.period.replaceAll('_', ' '),
  ].filter(Boolean)

  return details.join(' · ')
}

function getOutcomeDisplayLabel(
  outcome: Pick<MarketOutcome, 'label' | 'line_value'>,
  market: Pick<EventMarket, 'market_type' | 'line_value'>,
) {
  const line = outcome.line_value ?? market.line_value
  if (line === null || line === undefined) return outcome.label
  if (market.market_type === 'spread') {
    return `${outcome.label} (${line > 0 ? '+' : ''}${line})`
  }
  if (market.market_type === 'total' || market.market_type === 'player_prop') {
    return `${outcome.label} ${line}`
  }
  return outcome.label
}

function formatParlayOdds(odds: number) {
  return Number.isFinite(odds) ? odds.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') : '—'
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

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [authMode, setAuthMode] = useState<AuthMode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [selectedOutcomeByMarket, setSelectedOutcomeByMarket] = useState<Record<string, string>>({})
  const [stakeInput, setStakeInput] = useState('')
  const [isSubmittingBet, setIsSubmittingBet] = useState(false)
  const [betError, setBetError] = useState('')
  const [betMessage, setBetMessage] = useState('')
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
      const [summaryResult, eventsResult, betsResult] = await Promise.all([
        supabase.rpc('get_betting_summary').single().returns<BettingTotals>(),
        supabase
          .from('events')
          .select(
            'id, sport, league, home_team, away_team, starts_at, status, event_markets(id, market_type, name, period, player_name, stat_type, line_value, status, market_outcomes(id, outcome_key, label, odds, line_value, result))',
          )
          .in('status', ['scheduled', 'live'])
          .order('starts_at', { ascending: true })
          .returns<EventRow[]>(),
        supabase
          .from('bets')
          .select(
            'id, stake, status, payout, placed_at, settled_at, bet_legs(id, market_id, odds_at_placement, market:event_markets!bet_legs_market_id_fkey(market_type, name, period, player_name, stat_type, line_value, event:events!event_markets_event_id_fkey(id, sport, league, home_team, away_team, starts_at, status)), outcome:market_outcomes!bet_legs_outcome_market_fkey(outcome_key, label, line_value, result))',
          )
          .eq('user_id', userId)
          .order('placed_at', { ascending: false })
          .limit(100)
          .returns<BetRow[]>(),
      ])

      if (summaryResult.error) throw new Error(summaryResult.error.message)
      if (eventsResult.error) throw new Error(eventsResult.error.message)
      if (betsResult.error) throw new Error(betsResult.error.message)
      if (summaryResult.data === null) {
        throw new Error('Could not load your betting performance.')
      }

      setDashboard({
        userId,
        events: eventsResult.data ?? [],
        bets: betsResult.data ?? [],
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

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let isMounted = true
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (isMounted) {
        setSession(nextSession)
      }
    })

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return
        if (error) setAuthError(error.message)
        else setSession(data.session)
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
      || stake > Math.min(currentDashboard?.summary.balance ?? 0, 1000)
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
    const fingerprint = `${stake.toFixed(2)}:${outcomeIds.join(',')}`
    if (requestBySlip.current?.fingerprint !== fingerprint) {
      requestBySlip.current = { fingerprint, id: crypto.randomUUID() }
    }
    const requestId = requestBySlip.current.id
    setIsSubmittingBet(true)

    try {
      const { error } = await supabase.rpc('place_simulated_bet', {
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
    } catch (error: unknown) {
      setBetError(getErrorMessage(error))
    } finally {
      setIsSubmittingBet(false)
    }
  }

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthError('')
    setAuthMessage('')
    setIsSubmitting(true)

    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })

        if (error) {
          setAuthError(error.message)
        } else if (data.session) {
          setSession(data.session)
          setAuthMessage('Your account is ready.')
        } else {
          setAuthMessage('Account created. Check your email to confirm it, then sign in.')
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (error) {
          setAuthError(error.message)
        } else {
          setSession(data.session)
        }
      }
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
        <a className="brand" href="/" aria-label="SmartDice home">
          <img className="brand-logo" src={smartDiceLogo} alt="" />
        </a>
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
                  {authMode === 'signin' ? 'Welcome back' : 'Create your account'}
                </h2>
                <p className="muted">
                  {authMode === 'signin'
                    ? 'Sign in to see the latest matchups.'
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
                </form>

                <p className="auth-footnote">
                  Your account is managed securely by Supabase Auth.
                </p>
              </div>
            </section>
          </section>
        ) : (
          <section className="events-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">YOUR PRACTICE ARENA</p>
                <h1>Matchups &amp; performance</h1>
                <p className="muted">
                  Place fictional wagers and follow your results. No real-money betting.
                </p>
              </div>
              <span className="signed-in-badge">SIGNED IN</span>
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

                {performance && (
                  <section className="dashboard-overview" aria-labelledby="performance-title">
                    <h2 id="performance-title">Your performance</h2>
                    <div className="stats-grid">
                      <article className="stat-card balance-stat">
                        <span>Simulated balance</span>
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

                <section className="matchups-section" aria-labelledby="matchups-title">
                  <div className="subsection-heading">
                    <div>
                      <h2 id="matchups-title">Event catalog</h2>
                      <p className="muted">
                        Wagers open during the seven days before an event starts.
                      </p>
                    </div>
                  </div>

                  {betError && <p className="form-message error" role="alert">{betError}</p>}
                  {betMessage && <p className="form-message success" role="status">{betMessage}</p>}

                  {currentDashboard.events.length === 0 ? (
                    <div className="empty-state">
                      <h2>No events in the catalog yet</h2>
                      <p>Add scheduled events and their market lines to Supabase to make them available here.</p>
                    </div>
                  ) : (
                    <div className="event-grid">
                      {currentDashboard.events.map((matchup) => {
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
                                  return (
                                  <section className="market-group" key={market.id}>
                                    <div className="market-heading">
                                      <h3>{market.name}</h3>
                                      {marketDetails && <span>{marketDetails}</span>}
                                    </div>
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
                                  </section>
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
                          Add up to 10 selections. One selection per market; canceled legs refund the full stake.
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
                                  {market.name} · {getOutcomeDisplayLabel(outcome, market)}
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
                          max={Math.min(currentDashboard.summary.balance, 1000)}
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
                            && stake <= Math.min(currentDashboard.summary.balance, 1000)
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

                <section className="bet-history" aria-labelledby="bet-history-title">
                  <div className="subsection-heading">
                    <div>
                      <h2 id="bet-history-title">Your bets</h2>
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
