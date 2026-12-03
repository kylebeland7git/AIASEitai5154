import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './App.css'

type AuthMode = 'signin' | 'signup'

type EventRow = {
  id: string
  sport: string
  league: string | null
  home_team: string
  away_team: string
  starts_at: string
  status: 'scheduled' | 'live' | 'completed' | 'cancelled'
  home_odds: number
  draw_odds: number | null
  away_odds: number
}

type EventView = {
  userId: string
  events: EventRow[]
  error: string
  isLoading: boolean
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function formatOdds(odds: number | null) {
  return odds === null ? '—' : Number(odds).toFixed(2)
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
  const [eventView, setEventView] = useState<EventView | null>(null)
  const userId = session?.user.id ?? null
  const currentEventView =
    userId && eventView?.userId === userId ? eventView : null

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
    if (!userId) return

    const currentUserId = userId
    let isCurrent = true

    async function loadEvents() {
      setEventView({ userId: currentUserId, events: [], error: '', isLoading: true })

      try {
        const { data, error } = await supabase
          .from('events')
          .select(
            'id, sport, league, home_team, away_team, starts_at, status, home_odds, draw_odds, away_odds',
          )
          .in('status', ['scheduled', 'live'])
          .order('starts_at', { ascending: true })
          .returns<EventRow[]>()

        if (!isCurrent) return
        if (error) {
          setEventView({
            userId: currentUserId,
            events: [],
            error: error.message,
            isLoading: false,
          })
        } else {
          setEventView({
            userId: currentUserId,
            events: data ?? [],
            error: '',
            isLoading: false,
          })
        }
      } catch (error: unknown) {
        if (!isCurrent) return
        setEventView({
          userId: currentUserId,
          events: [],
          error: getErrorMessage(error),
          isLoading: false,
        })
      }
    }

    void loadEvents()

    return () => {
      isCurrent = false
    }
  }, [userId])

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
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>SmartDice</span>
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
                <h1>Upcoming matchups</h1>
                <p className="muted">Browse events to explore simulated betting.</p>
              </div>
              <span className="signed-in-badge">SIGNED IN</span>
            </div>

            {authError && <p className="form-message error" role="alert">{authError}</p>}

            {!currentEventView || currentEventView.isLoading ? (
              <div className="empty-state"><p>Loading events...</p></div>
            ) : currentEventView.error ? (
              <div className="empty-state error-state">
                <h2>Could not load events</h2>
                <p>{currentEventView.error}</p>
                <p className="muted">
                  Check that the events migration has been run and that this account can read events.
                </p>
              </div>
            ) : currentEventView.events.length === 0 ? (
              <div className="empty-state">
                <h2>No upcoming events yet</h2>
                <p>Add a scheduled event in the Supabase Table Editor and it will appear here.</p>
              </div>
            ) : (
              <div className="event-grid">
                {currentEventView.events.map((event) => (
                  <article className="event-card" key={event.id}>
                    <div className="event-card-top">
                      <div>
                        <span className="event-sport">{event.sport}</span>
                        {event.league && <span className="event-league">{event.league}</span>}
                      </div>
                      <span className={event.status === 'live' ? 'event-status live' : 'event-status'}>
                        {event.status === 'live' ? 'LIVE' : 'UPCOMING'}
                      </span>
                    </div>

                    <p className="event-time">
                      {new Date(event.starts_at).toLocaleString([], {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>

                    <div className="teams">
                      <div><span>HOME</span><strong>{event.home_team}</strong></div>
                      <span className="versus">VS</span>
                      <div className="away-team"><span>AWAY</span><strong>{event.away_team}</strong></div>
                    </div>

                    <div className="odds-row" aria-label="Winner odds">
                      <div><span>Home</span><strong>{formatOdds(event.home_odds)}</strong></div>
                      <div><span>Draw</span><strong>{formatOdds(event.draw_odds)}</strong></div>
                      <div><span>Away</span><strong>{formatOdds(event.away_odds)}</strong></div>
                    </div>
                  </article>
                ))}
              </div>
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
