Project: SmartDice
Purpose: Refine the existing application's structure, navigation,
user flows, and visual consistency without rebuilding working
functionality.
1. Product Overview
SmartDice is a simulated sports-betting web application. Users can
explore sporting events, place fictional bets, and track simulated
performance without using real money.

The application has two distinct betting experiences:
1. Personal Betting --- a private practice environment for tracking
   an individual user's bets and performance.
2. Fantasy League --- a competitive, social environment where users
   join leagues and place league-associated practice bets that count
   toward league standings.
These experiences must remain separate in navigation, betting history,
performance calculations, and simulated balances. The Home Page is the
central hub that connects users to both experiences and to supporting
features.
Product constraints
- No real-money deposits, withdrawals, prizes, or cash-outs.
- All balances, wagers, returns, and performance figures are
  simulated.
- Existing authentication, event catalog, market data, bet lifecycle,
  and database protections should be preserved unless a specific
  change is required.
- Do not fabricate sporting events, markets, odds, or results.
- This specification is a refinement of the existing project, not a
  request to replace the current application with a new
  implementation.
2. Primary Information Architecture
2.1 Main navigation model
The signed-in application should be organized around a clear Home Page
and two separate betting destinations.
SmartDice
│
├── Home
│   ├── Personal Betting overview
│   ├── Fantasy League overview
│   └── Feature shortcuts
│
├── Personal Betting
│   ├── Personal Dashboard
│   ├── Browse Events / Bet Catalog
│   ├── Bet Slip
│   ├── Active Bets
│   ├── Bet History
│   ├── Daily Shuffle
│   └── Personal Betting Calendar
│
├── Fantasy League
│   ├── League Dashboard
│   ├── My Leagues
│   ├── Create League
│   ├── Join League
│   ├── League Standings
│   ├── League Bet Catalog / Bet Slip
│   └── League Activity and History
│
├── Previous Session Results
└── Account / Settings
The exact route names may follow the existing project's conventions. The
important requirement is that Personal Betting and Fantasy League have
distinct page destinations and do not share or combine their balances.
2.2 Home Page responsibilities
The Home Page is a navigation and overview hub. It should not become a
crowded version of every feature page.

It must:
- Clearly introduce SmartDice and provide access to the two primary
  experiences.
- Present Personal Betting and Fantasy League as separate,
  prominent destinations.
- Show a concise overview for each destination without combining their
  financial or performance data.
- Provide shortcuts to supporting features, including Daily Shuffle,
  Previous Session Results, Betting Calendar, and bet browsing.
- Make it easy to return Home from any feature page.
- Avoid duplicating the full functionality of the Personal Betting or
  Fantasy League dashboards.
Suggested page hierarchy:
1. Header with SmartDice branding and primary navigation.
2. Welcome area with a concise product message.
3. Two primary destination panels:
   - Personal Betting: personal balance, personal performance
     summary, and a clear link to enter.
   - Fantasy League: league membership/standings summary and a clear
     link to enter.
4. Supporting feature shortcuts.
5. Optional recent activity or notifications, kept visually secondary.
If a user has not joined a league, the Fantasy League panel should
explain that they can create or join one. It must not display a
misleading league balance or standings.
3. Separate Betting Environments and Balances
3.1 Personal Betting
Personal Betting is the user's private simulated betting environment.

It must have its own:
- Simulated wallet balance.
- Bet slip and wager submission flow.
- Active and settled bet lists.
- Bet history.
- Earnings/losses and win-rate calculations.
- Daily Shuffle participation, where applicable.
- Calendar and performance reporting.
Only bets placed in the Personal Betting environment should affect the
Personal Betting balance and personal performance statistics.
3.2 Fantasy League
Fantasy League is a competitive environment in which users create or
join leagues and place bets that count toward a league's standings.

It must have its own simulated balance, separate from Personal Betting.

The Fantasy League experience must support:
- Creating a league.
- Joining a league through an invite code.
- Viewing a user's leagues.
- Viewing league-specific standings and activity.
- Selecting the league context before placing a league bet.
- Tracking league-associated bets separately from personal bets.
- Enforcing each league's sport/competition and daily bet limit.
- Displaying the applicable standings period.
A user may belong to multiple leagues. The interface must make the
currently selected league obvious before a bet is submitted.
3.3 Balance separation rules
The two balances must never be merged or treated as interchangeable.
  Data / action           Personal Betting        Fantasy League
  Starting / available    Separate personal       Separate fantasy wallet
balance                 wallet                  or league-specific
practice balance

  Bet placement           Personal-only bet       Bet associated with the
selected league

  Available balance check Personal balance only   Fantasy balance only

  Bet history             Personal bets only      League-associated bets
only

  Earnings and losses     Personal performance    Fantasy performance /
only                    league results only

  Standings               Not applicable          Based on eligible
league bets

  Daily bet limit         Existing personal rules League-specific limit
Calendar / reporting    Personal activity       League activity where
provided
Important implementation requirement: Inspect the existing database
and wallet model before making schema changes. If the current
application has one wallet or one balance shared by all bets, extend the
model deliberately so that personal and fantasy activity are isolated.
Do not simulate separation by merely displaying two different numbers in
React while both experiences still use the same underlying wallet.

A bet must be assigned to exactly one context at placement:
- personal, or
- a specific fantasy league.
The application must not silently copy one wager into both contexts. A
league bet must not reduce the personal balance, and a personal bet must
not affect league standings.

If the existing database already represents league association through a
league identifier, preserve and build on that relationship. Determine
whether fantasy funds should be a user-level fantasy wallet or a
per-league wallet based on the existing data model and intended league
rules. Whichever model is selected must be consistent throughout the UI,
database, and calculations.
4. Feature Requirements and Page Flows
4.1 Personal Betting flow
Home
  → Personal Betting
      → Personal Dashboard
      → Browse Events
          → Select Market / Outcome
          → Add to Bet Slip
          → Review Stake and Potential Return
          → Confirm Simulated Bet
      → Active Bets
      → Bet History
      → Daily Shuffle
      → Betting Calendar
The Personal Betting dashboard should prioritize:
- Available personal balance.
- All-time net earnings/losses.
- Recent performance, using the existing rolling seven-day
  calculation.
- Active bet count.
- Recent personal bets.
- Shortcuts to browse events, view active bets, and open the calendar.
4.2 Fantasy League flow
Home
  → Fantasy League
      → My Leagues
          → Select League
              → League Dashboard
              → Standings
              → League Activity
              → Place League Bet
      → Create League
      → Join League with Invite Code
League creation and membership should retain the supported
configuration:
- Sport or competition.
- Daily bet limit (1--50).
- Standings period:
  - All-time
  - Full season
  - Calendar month
  - Rolling 30-day period
The League Dashboard should show the selected league's identity, the
user's position, standings, league activity, applicable rules, and the
fantasy balance relevant to the chosen wallet model.

League bet placement should follow the same clear event/market/slip
interaction pattern as Personal Betting, but must be explicitly scoped
to the selected league and fantasy balance.
4.3 Daily Shuffle
Daily Shuffle should be accessible from Home and Personal Betting.
- Present the day's selection as a distinct feature.
- Use only events and priced markets available in the existing
  catalog.
- Refresh or reorder according to the existing local-day behavior.
- Do not invent events, odds, or recommendations.
- Make it clear whether selecting a bet sends the user into the
  Personal Betting flow or another supported context.
- Do not let a Daily Shuffle selection bypass normal wager, balance,
  event-window, or database validation.
4.4 Previous Session Results
Previous Session Results should be accessible from Home.
- Show results when the user returns on a different local calendar
  day.
- Compare settled results since the previous visit.
- Include only the signed-in user's eligible personal results unless a
  separate league-results view is explicitly provided.
- Clearly label the date range and the relevant time zone.
- Do not count pending bets as wins or losses.
- Avoid exposing login/session details to other users.
4.5 Betting Calendar
The Personal Betting Calendar should be accessible from Home and
Personal Betting.
- Group settled personal net results by date using the existing
  settlement-date convention.
- Exclude pending bets from realized performance.
- Treat voided/refunded bets as zero net.
- Provide a way to select a date and inspect the corresponding bets.
- Label the time zone/date convention clearly.
If league calendar reporting is added, it must be clearly separated from
the personal calendar and must use only the selected league's eligible
activity.
4.6 Event catalog and bet slip
- For the active date, show exactly six curated feature bets and no other
  dates; label the date in Eastern Time. Every feature must resolve
  to its scheduled event, market, and supplied priced outcome in the
  existing catalog.
- Keep the broader supplied event catalog available to the daily shuffle;
  do not generate or infer fixtures, markets, or odds for feature picks.
- Support the existing market types: moneyline, spread, total, and
  player props where supplied.
- Allow up to 10 selections per slip, with no more than one selection
  per market, in accordance with current application rules.
- Display locked odds, stake, and potential return clearly before
  confirmation.
- Clearly identify whether the slip is Personal or League-scoped.
- Do not allow a user to submit a bet without a valid context and the
  corresponding available balance.
5. Existing Betting Rules to Preserve
The UI and navigation refactor must not weaken or silently change the
existing betting rules.
- All wagers are simulated and must be between $1.00 and $1,000.00.
- A wager cannot exceed the available balance for its betting context.
- Bets are accepted only for scheduled events starting within the
  next 168 hours.
- Events more than seven days away may remain visible but cannot
  accept bets yet.
- Live, started, completed, or cancelled events cannot accept new
  bets.
- A slip may contain up to 10 selections, with one selection per
  market.
- Odds are captured when the slip is placed.
- Pending bets are excluded from realized net and win rate.
- A completed slip settles after all selected legs have final results.
- A losing leg causes the slip to lose, subject to the existing
  void/cancellation refund rule.
- If a leg is void or its event is cancelled, the full stake is
  refunded and the slip records zero net gain/loss.
- Payouts, outcomes, wallet balances, and ownership remain controlled
  by trusted database logic.
- Bet submission must continue to use the existing Supabase RPC
  workflow and its duplicate-request protections.
The interface must communicate rejected or unavailable actions clearly,
but client-side checks must never replace database enforcement.
6. Visual and Interaction Design Direction
6.1 Overall design goal
Create a clean, modern sports interface that feels organized and
intentional. The design should be visually engaging without becoming
cluttered or resembling a dense sportsbook screen.

Priorities:
1. Clear separation between Personal Betting and Fantasy League.
2. Strong visual hierarchy.
3. Consistent page layouts and reusable components.
4. Easy-to-understand balances and performance.
5. Fast access to common actions.
6. Responsive behavior on desktop and mobile.
Retain the existing SmartDice brand identity and any visual assets that
already fit the application. Improve consistency rather than introducing
an unrelated visual theme.
6.2 Layout principles
- Use a consistent header and navigation system across signed-in
  pages.
- Keep page titles, descriptions, content widths, spacing, and
  alignment consistent.
- Use cards or panels to group related information.
- Give primary actions a clear visual emphasis.
- Keep secondary actions visually quieter.
- Use consistent status treatments for scheduled, live, pending, won,
  lost, void, and cancelled states.
- Use readable typography and sufficient contrast.
- Avoid excessive gradients, shadows, borders, animations, and
  decorative elements.
- Do not make every section a card; use spacing and hierarchy to avoid
  a repetitive interface.
- Keep important balance information visible without allowing it to
  dominate every page.
6.3 Page consistency
Each feature page should follow a shared layout pattern:
- Global header/navigation.
- Breadcrumb or clear page context where useful.
- Page title and short explanatory subtitle.
- Primary page content.
- Context-specific secondary navigation or actions.
- Consistent loading, empty, error, and success states.
The user should always be able to identify:
- Which section they are in.
- Whether they are using Personal Betting or Fantasy League.
- Which balance will be used.
- Which league is selected, if applicable.
- What action will happen when they submit a bet.
6.4 Balance and performance presentation
- Label balances explicitly as Personal Balance or Fantasy
  Balance.
- Never display an unlabeled balance where the context could be
  ambiguous.
- Display available balance separately from stake and potential
  return.
- Distinguish pending potential returns from realized earnings.
- Use consistent definitions for net earnings/losses, win rate, and
  recent performance.
- Do not combine personal and fantasy statistics in a shared total.
6.5 Responsive design
- Desktop: use available horizontal space for dashboards and event
  lists without stretching text excessively.
- Tablet: reduce columns and maintain clear separation between the two
  betting environments.
- Mobile: stack panels, use compact navigation, and keep bet-slip
  review and confirmation usable.
- Avoid horizontal overflow in tables, standings, market lists, and
  calendar views.
7. Navigation and Context Safety
The application must make betting context explicit throughout
navigation.
- Entering Personal Betting sets the context to personal.
- Entering a league sets the context to that selected league.
- Moving between contexts must visibly update the page title, balance
  label, bet slip, and relevant history.
- Do not preserve a stale league selection after the user navigates
  into Personal Betting.
- Do not submit a league bet if the selected league is no longer valid
  or the user is no longer a member.
- Do not submit a personal bet using fantasy funds, or vice versa.
- Confirm the betting context in the final review step before
  submission.
- When a user opens a direct URL, validate access and context rather
  than relying on navigation state alone.
8. Data, Backend, and Security Requirements
Keep the current React, TypeScript, Vite, Supabase Auth, and PostgreSQL
architecture unless inspection shows a necessary change.
- Reuse existing components, hooks, services, RPCs, tables, and
  migrations where practical.
- Inspect the current schema before creating new tables, wallet
  models, or duplicate functionality.
- Enforce personal/fantasy ownership and balance separation in
  PostgreSQL or trusted backend logic.
- Maintain Row Level Security on exposed tables.
- Ensure users can only access their own personal betting records and
  fantasy leagues in which they are authorized members.
- Validate league membership, selected competition, daily limits, and
  fantasy balance when a league bet is placed.
- Keep privileged keys and service-role operations out of browser
  code.
- Keep bet outcomes, odds snapshots, payouts, and balance changes
  server/database controlled.
- Use atomic operations for bet placement and balance updates.
- Ensure duplicate submissions cannot create duplicate bets.
- Do not trust client-provided balance, ownership, odds, payout,
  result, or privilege fields.
Refer to security.md for the detailed security checklist. All
applicable controls remain requirements during UI refactoring.
9. Suggested Component Organization
Adapt this to the existing codebase rather than moving files solely to
match this example.
src/
├── app/
│   ├── routes/
│   ├── layouts/
│   └── providers/
├── components/
│   ├── navigation/
│   ├── layout/
│   ├── dashboard/
│   ├── betting/
│   ├── fantasy/
│   ├── calendar/
│   └── ui/
├── features/
│   ├── home/
│   ├── personal-betting/
│   ├── fantasy-leagues/
│   ├── daily-shuffle/
│   ├── previous-session/
│   └── betting-calendar/
├── hooks/
├── lib/
│   ├── supabase/
│   ├── calculations/
│   └── validation/
├── services/
├── types/
└── styles/
Organize code by feature responsibility where it improves
maintainability. Avoid duplicate implementations of bet slips, market
selection, formatting, and status components. Shared presentation
components may be reused, but context-specific data access and balance
logic must remain separate.
10. Acceptance Criteria
The refinement is complete when all of the following are true:
Structure and navigation
- [ ] Home Page acts as the central hub.
- [ ] Personal Betting and Fantasy League are separate, prominent
  destinations.
- [ ] Supporting features are accessible from Home.
- [ ] Each major feature opens its own page.
- [ ] Users can identify their current section and return Home easily.
Separate environments
- [ ] Personal Betting has its own balance and personal performance.
- [ ] Fantasy League has a separate fantasy balance model.
- [ ] Personal bets do not affect fantasy balances or league
  standings.
- [ ] League bets do not affect the personal balance or personal
  statistics.
- [ ] League selection and betting context are clear before
  submission.
- [ ] Multiple league memberships are handled without mixing league
  activity.
Feature behavior
- [ ] Existing event catalog and available markets remain functional.
- [ ] Existing bet slip and settlement rules remain intact.
- [ ] Daily Shuffle uses real catalog entries and priced markets only.
- [ ] Previous Session Results uses the correct user's eligible
  results.
- [ ] Personal calendar uses settled personal results only.
- [ ] League standings count only eligible bets associated with that
  league.
Visual quality
- [ ] Shared header, spacing, typography, buttons, cards, and status
  indicators are consistent.
- [ ] Home Page has a clear hierarchy and is not overloaded.
- [ ] Personal and fantasy balances are explicitly labeled.
- [ ] Empty, loading, error, and success states are understandable.
- [ ] Desktop, tablet, and mobile layouts are usable without
  horizontal overflow.
Regression and security
- [ ] Existing authentication and route protection still work.
- [ ] RLS and database authorization remain enforced.
- [ ] Bet placement and settlement still use trusted database logic.
- [ ] Existing seven-day betting window and wager limits remain
  enforced.
- [ ] Direct API requests cannot bypass context, balance, or
  membership rules.
- [ ] npm run build and npm run lint pass.
- [ ] Existing betting math and odds-feed tests pass, along with new
  tests for balance separation and betting context.
11. Recommended Implementation Sequence
Work incrementally. Do not rewrite the whole application in one pass.
1. Audit the current codebase
   - Identify existing routes, page components, shared layouts,
     hooks, services, Supabase RPCs, tables, and migrations.
   - Map the current user journey and identify duplicated or
     confusing flows.
   - Document the current wallet and league-bet association model.
   - Do not change code during the audit.
2. Plan the navigation and page structure
   - Define the Home Page as the hub.
   - Define distinct Personal Betting and Fantasy League
     destinations.
   - Map existing features to their appropriate pages.
   - Reuse existing working routes where possible.
3. Implement the shared visual system
   - Standardize the header, page shell, spacing, typography,
     buttons, cards, and status indicators.
   - Keep the current brand identity.
   - Confirm responsive behavior.
4. Refine the Home Page
   - Add two distinct primary destination panels.
   - Add concise, correctly scoped summaries.
   - Add supporting feature shortcuts.
5. Refine Personal Betting
   - Organize its dashboard, catalog, bet slip, active bets, history,
     Daily Shuffle, and calendar.
   - Ensure every displayed metric uses personal-only data and the
     personal balance.
6. Refine Fantasy League
   - Organize league discovery, creation, joining, league dashboard,
     standings, and league bet placement.
   - Ensure the selected league and fantasy balance are explicit.
   - Implement or adapt the separate fantasy balance model only after
     reviewing the existing schema.
7. Verify data separation and security
   - Test personal and fantasy bets with separate test accounts and
     multiple leagues.
   - Verify balance calculations, daily limits, membership, RLS, and
     direct RPC/API behavior.
8. Run regression checks
   - Test all existing betting rules and supporting features.
   - Run build, lint, and automated tests.
   - Fix regressions before adding optional visual enhancements.
12. Instructions for AI-Assisted Development
Use this specification as the product and UI source of truth when asking
an AI coding assistant to refine SmartDice.

The coding assistant must:
- Inspect the existing project before editing.
- Treat this as a refactor and refinement of an existing application,
  not a greenfield rebuild.
- Preserve working functionality, existing database protections, and
  established business rules.
- Avoid replacing working components or migrations without a clear
  reason.
- Identify which files it intends to change and why before making
  broad structural changes.
- Implement in small, reviewable phases.
- Keep Personal Betting and Fantasy League balances and data isolated
  end to end.
- Ask before making an irreversible database or data-model change.
- Avoid unrelated features, unnecessary dependencies, and speculative
  data.
- Run relevant tests, lint, and build checks after each meaningful
  phase.
- Report what changed, what was tested, any migration required, and
  any known limitations.
Highest priority: Improve clarity and usability while preserving the
existing SmartDice betting system. The Home Page connects the
application; Personal Betting and Fantasy League remain two distinct
experiences with separate simulated balances and separate performance
tracking.