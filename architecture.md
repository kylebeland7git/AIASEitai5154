# Architecture

SmartDice uses a React, TypeScript, and Vite frontend with Supabase Auth and PostgreSQL. The browser uses only the Supabase publishable key; row-level security and database functions protect user data and state changes.

## Current simulated betting workflow

- `public.events` is the shared event catalog. Authenticated users can read it; the browser cannot manage event status.
- `public.event_markets` stores event-level moneyline, spread, total, and player-prop lines. `public.market_outcomes` stores labels, odds, and trusted final results. Authenticated users have read-only access.
- `public.bets` stores one single- or multi-selection slip. `public.bet_legs` links its selections to market outcomes and snapshots each leg's odds. Users can read only their own bets and legs; direct browser writes are denied.
- `public.simulated_wallets` stores the user's personal practice balance. `public.fantasy_league_wallets` stores one separate fantasy balance per user and league. Neither table grants browser writes; RLS allows users to read only their own fantasy wallet for leagues they belong to. Each wallet starts at $1,000.
- `get_betting_summary()` returns personal-only all-time and rolling seven-day aggregates and initializes the personal wallet if needed. Personal and league submissions use the same validated database placement core through `place_simulated_bet()` and `place_simulated_league_bet()`, but lock and debit the wallet for the selected context. Both retain event-window, market, wager, projected-payout, ownership, and league membership/daily-limit checks. A per-user request ID makes retries idempotent across contexts.
- Settlement credits the same wallet context that funded the bet. League membership removal preserves that member's wallet for a later rejoin; deleting a league with bet history is restricted so bets cannot silently become personal bets.
- Event states are `scheduled`, `live`, `completed`, and `cancelled`. Bets may be placed only on scheduled events starting within the next 168 hours. A slip settles when every selected leg has a final result. If any leg is void or its event is cancelled, the entire stake is refunded and net is zero; otherwise a losing leg loses the slip and an all-winning slip pays using its saved odds.
- Supabase Realtime watches event and bet changes. Dashboard performance is derived from actual bet rows: only settled wagers count toward net results, the seven-day view uses settlement time, and voided bets have zero net.

The current UI provides the event catalog with available lines, a multi-selection bet slip, context-labeled personal or fantasy balances, personal performance and history, daily shuffle, previous-session summaries, a calendar, and fantasy leagues/standings.

Fantasy leagues allow at most 10 members, including the creator, and each user may belong to at most 2 leagues across both created and joined leagues. The create/join RPCs enforce these limits with transaction-scoped advisory locks and a league row lock; the UI limits are only a convenience, not the security boundary. League members can read and share their league's invite code.

The personal event catalog hides events from prior local calendar days, sorts the remaining supplied events by sport and start time, and keeps each supplied market line available in a compact expandable group. Its bet-placement controls remain limited to scheduled events starting within the next 168 hours.

The workflow migrations are `supabase/migrations/20261204103000_add_simulated_betting_workflow.sql`, `supabase/migrations/20261204111500_enforce_seven_day_betting_window.sql`, `supabase/migrations/20261205100000_add_markets_and_parlays.sql`, `supabase/migrations/20261206100000_add_fantasy_leagues.sql`, `supabase/migrations/20261208100000_add_fantasy_league_wallets.sql`, and `supabase/migrations/20261208110000_enforce_fantasy_league_limits.sql`; apply them in order after the original event/bet migration. The market migration backfills existing home/draw/away odds and bet history into markets and legs before removing the obsolete event-odds and single-selection columns. `supabase/seed.sql` contains optional synthetic events for development only.
