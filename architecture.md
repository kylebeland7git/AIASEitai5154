# Architecture

SmartDice uses a React, TypeScript, and Vite frontend with Supabase Auth and PostgreSQL. The browser uses only the Supabase publishable key; row-level security and database functions protect user data and state changes.

## Current simulated betting workflow

- `public.events` is the shared event catalog. Authenticated users can read it; the browser cannot manage event status.
- `public.event_markets` stores event-level moneyline, spread, total, and player-prop lines. `public.market_outcomes` stores labels, odds, and trusted final results. Authenticated users have read-only access.
- `public.bets` stores one single- or multi-selection slip. `public.bet_legs` links its selections to market outcomes and snapshots each leg's odds. Users can read only their own bets and legs; direct browser writes are denied.
- `public.simulated_wallets` stores the user's available practice balance. It has no direct browser grants; the balance is created on first dashboard load with a $1,000 starting amount.
- `get_betting_summary()` returns exact all-time and rolling seven-day aggregates for the signed-in user and initializes their wallet if needed. `place_simulated_bet()` validates 1-10 unique market selections, the user, event window, market state, wager limits, projected payout, and available balance in PostgreSQL, snapshots odds, and debits the wallet atomically. A per-user request ID makes retries idempotent.
- Event states are `scheduled`, `live`, `completed`, and `cancelled`. Bets may be placed only on scheduled events starting within the next 168 hours. A slip settles when every selected leg has a final result. If any leg is void or its event is cancelled, the entire stake is refunded and net is zero; otherwise a losing leg loses the slip and an all-winning slip pays using its saved odds.
- Supabase Realtime watches event and bet changes. Dashboard performance is derived from actual bet rows: only settled wagers count toward net results, the seven-day view uses settlement time, and voided bets have zero net.

The current UI provides the event catalog with all available lines, a multi-selection bet slip, a simulated balance, all-time and rolling seven-day performance, and bet history. Daily Shuffle, previous-session summaries, calendar views, and fantasy leagues remain planned work.

The workflow migrations are `supabase/migrations/20261204103000_add_simulated_betting_workflow.sql`, `supabase/migrations/20261204111500_enforce_seven_day_betting_window.sql`, and `supabase/migrations/20261205100000_add_markets_and_parlays.sql`; apply them in order after the original event/bet migration. The latest migration backfills existing home/draw/away odds and bet history into markets and legs before removing the obsolete event-odds and single-selection columns. `supabase/seed.sql` contains optional synthetic events for development only.
