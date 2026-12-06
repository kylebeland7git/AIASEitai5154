Final Project Outline

VERCEL DEPLOYMENT LINK: https://aias-eitai5154.vercel.app/
Join My SmartDice Fantasy League! Code:C37D178BB87C

SmartDice

A. PROJECT OUTLINE
1. Web, Mobile, Or Desktop
    SmartDice will be a Web app designed as a mock gambling website in which you can log in and make fake bets that track in real time.

2. Multiple AI Tools
    I Will mostly use Claude for the coding aspects of this project, as that is the one I am most familiar with and have a pro plan with. I will use ChatGPT for prompt engineering and planning. Gemini for any image generation.

    Claude: Architecture, UI Design, Testing, Implementation
    ChatGPT: Architecture, Documentation
    Gemini: Graphic Design(Logos, color decision)
3. SDLC - ChatGPT


B. PROJECT REVIEW

1. Project Overview
    SmartDice
    Purpose:
        Provide a landscape for sports bettors to make bets and tracking simulated earnings without losing real money.
    Main Features:
        - Real time simulated bets that you can track for upcoming sports events
        - A progress bar that shows all time 'earnings and losses' as well as recent
        - Daily Shuffle of new bets
        -Customize own bets based on catalog of events
        -Betting Fantasy league where you can invite other players. ( Parameters include: bets per day max, league/sport selection, season modes, etc)

2. Architecture Summary
    Development Environment:
        I will use HTML, CSS, React, TypeScript, Vite, and SQL for this project.
        Supabase will provide authentication and backend services, with PostgreSQL as the database.

        I Gave ChatGPT the context of the application and it confirmed the development set I should use.

        From the DevStructure Screenshot I was able to start to build simple architecture for my project
            Frontend: HTML, CSS, React, TypeScript
            Backend: Supabase (Authorization, Authentication, Data Processing)
            Database: PostgreSQL


3. AI Models & Tools Used
Gemini 
-Used for Logo

ChatGPT
-Used for prompt engineering
-Testing
-Spec Files
-Next Steps

Claude
-UI Design
-SQL Generation
-Deployment & Implementation
-Architecture
4. AI Engineering Analysis
What AI Tools did particularly well
    -Claude quick code that works. Testing was quick
    -ChatGPT Cleaning up prompt generation was amazing

What AI Tools Struggled with
    -Claude context of the application and its purposes
    -Claude project architecture understanding, despite spec file instructions
    -ChatGPT had little scope as it was not tied to a terminal or VS Code.

Tradeoffs & Challenges
    - Challenges
        -As a first project, understanding how databases tie together was a completely new challenge that took alot for me to understand
        -The scope of even a small project like this is larger than I would anticipate. It took alot of moving parts and there are still alot of things I continue to miss that I dont consider whilst developing

    Chain of thought prompting worked really well when trying to rework an idea. Spec files were very useful for claude to reference.

5. Engineering Reflection
    How you would have approached the project without AI.
        -Without AI, I would not have been able to complete much of this project at all. as someone with base level experience with all languages that this project used, I would not have had a fully functional mock gambling website with an integrated database.
    What AI helped you accomplish more effectively.
        Speed, accuracy, and understanding of the next steps
    What AI made more difficult or potentially worse.
        Mistake mitigation, as someone with little context on a development environment, this was somethiing I had to be extra cautious of. Claude in particular is something that has alot of power and does not always explain what it is doing.
    What you learned about engineering software with AI.
        AI is so powerful and efficient. I think we should embrace AI's capabilities as long as we can ensure a safe environment to do so. Regardless, software development still needs a human guide in order for AI to reach its full potential.

6. Supporting Docs
    architecture.md
    security.md
    CLAUDE.md
    testing.md


**Project Name:** SmartDice

**Project Purpose:**

SmartDice is a simulated sports betting web application designed to give users an environment to place fictional bets and track their simulated earnings and losses without risking real money.

**Project Scope:**

The application will include the following primary features:

- **User Authentication:** Users can create accounts, log in, and access their personal betting history.
- **Simulated Betting:** Users can place fictional bets on upcoming sporting events using simulated funds.
- **Bet Tracking:** Users can track active bets and view their results as sporting events are completed.
- **Earnings and Losses:** A progress bar and statistics dashboard will display users' overall simulated earnings and losses, including recent performance.
- **Daily Shuffle:** A daily feature that presents users with a new selection of betting opportunities.
- **Personal and Fantasy Bet Activity:** Users can see their balance and active or settled bets in the matching betting context.

**Project Constraints and Assumptions:**

- The application will not support real-money gambling, deposits, withdrawals, or cash-outs.
- All betting activity and financial statistics will be simulated.
- Users will need an internet connection to access the application and its backend services.
- Supabase will handle authentication and database services.
- Sports event information and results will need to come from a data source or simulated development data.
- The application will be developed within the time constraints of the final project.

**Development Approach:**

The project will follow an iterative development approach. Instead of attempting to build the entire application at once, development will be divided into smaller features. AI will assist with planning, generating code, debugging, and improving each feature throughout development.

## 2. Requirements Engineering

### Functional Requirements

The application must provide the following functionality:

1. **Account Management:** Users must be able to register, log in, and securely access their accounts.
2. **User Dashboard:** Users must have access to a dashboard displaying their betting activity and performance.
3. **Bet Placement:** Users must be able to select a sporting event, choose a betting option, enter a simulated wager, and submit it. Wagers are accepted only for scheduled events starting within the next 168 hours; events farther out remain visible but unavailable for betting.
4. **Bet Status Tracking:** The application must distinguish between active, won, and lost bets.
5. **Earnings and Losses:** The application must calculate and display simulated earnings and losses based on completed bets.
6. **Daily Shuffle:** Users must receive a refreshed selection of betting opportunities each day.
7. **Data Persistence:** User accounts, betting history, and relevant statistics must persist between sessions.

### Non-Functional Requirements

1. **Security:** User information and betting records must be protected through authentication, authorization, and database security policies.
2. **Performance:** The application should load efficiently and update betting information without unnecessary delays.
3. **Usability:** The interface should be simple to navigate, with clearly displayed betting information and statistics.
4. **Reliability:** Betting records and calculated statistics should remain consistent when users refresh or revisit the application.
5. **Maintainability:** The application should use organized, reusable components and a structured codebase.
6. **Responsiveness:** The application should function across desktop and mobile screen sizes.
7. **Data Integrity:** Users must not be able to manipulate their simulated betting results or access another user's records.

### User Personas

**Persona 1: Casual Sports Bettor**

- Interested in sports and betting but does not necessarily want to risk real money.
- Wants a simple way to experiment with different bets.
- Values an easy-to-understand interface and performance tracking.

**Persona 2: Competitive Sports Bettor**

- Frequently follows sporting events and betting odds.
- Wants to track betting performance over time.
- Values accurate calculations, betting history, and updated event information.

### User Stories

- As a user, I want to create an account so that I can save my betting history.
- As a user, I want to place simulated bets so that I can experiment without risking real money.
- As a user, I want to track active bets so that I can see how my selections are performing.
- As a user, I want to view my overall earnings and losses so that I can evaluate my performance.
- As a user, I want a daily selection of new bets so that I have new opportunities to participate.
- As a user, I want to see active and settled bets separately for my personal balance and each selected fantasy league.

## 3. System Design and UI Design

### System Architecture

SmartDice will use a client-server architecture with a React frontend connected to Supabase backend services.

**Frontend:**
- HTML
- CSS
- React
- TypeScript
- Vite

**Backend:**
- Supabase Authentication
- Supabase backend services
- PostgreSQL database

**Architecture Responsibilities:**

- **React:** Handles the application's user interface and interactive components.
- **TypeScript:** Provides structured typing and helps prevent errors during development.
- **Vite:** Provides the development environment and application build tools.
- **Supabase Authentication:** Handles user registration, login, and authentication sessions.
- **PostgreSQL:** Stores user information, betting records, event information, and historical results.
- **Supabase Row Level Security (RLS):** Restricts database access so users can only access records they are authorized to view or modify.

### Database Design

The database will need to support the following primary information:

- User profiles and account information.
- Sporting events and betting options.
- Individual simulated bets and wager amounts.
- Bet outcomes and payout calculations.
- Historical performance and session results.
- Daily Shuffle selections.

### UI/UX Design

The application will use a sports betting-inspired interface while maintaining a simple and accessible layout.

Primary interface components will include:

- **Dashboard:** Displays the user's overall betting performance and recent activity.
- **Betting Interface:** Displays available sporting events, betting options, and wager entry.
- **Bet History:** Displays previous bets and their outcomes.
- **Daily Shuffle:** Displays the daily selection of betting opportunities.
- **Account Interface:** Provides account management and authentication.

### Important Design Decisions

- React and TypeScript were selected to support reusable components and organized application development.
- Supabase was selected to simplify authentication and backend development.
- PostgreSQL was selected to provide a structured database for user accounts and betting records.
- The application will use simulated betting rather than real-money transactions to avoid introducing actual financial risk.
- User-specific records will be protected through database-level authorization rather than relying exclusively on frontend restrictions.

## 4. Implementation

### AI-Assisted Development

AI will be used throughout implementation to generate, review, debug, and improve the application.

The primary AI development tool will be Claude, with ChatGPT assisting in planning, architecture, and documentation. Gemini will be used for image generation and visual assets.

**Claude – Primary Development Tool**

- Generate React components and application features.
- Develop TypeScript functionality.
- Assist with Supabase integration and database operations.
- Improve UI layouts and styling.
- Identify and resolve programming errors.
- Assist with implementation testing.

**ChatGPT – Planning and Documentation**

- Develop the SDLC and project requirements.
- Review architectural decisions.
- Assist with prompt engineering.
- Organize technical documentation.
- Evaluate AI-generated solutions and development decisions.

**Gemini – Visual Design**

- Generate visual assets and supporting graphics.
- Explore design concepts and visual styles.
- Assist with the application's overall visual identity.

### Implementation Iterations

Development will be completed through multiple iterations rather than a single code-generation process.

**Iteration 1 – Initial Structure**
- Establish the React, TypeScript, and Vite development environment.
- Create the initial project structure.
- Develop the basic application layout and navigation.

**Iteration 2 – Authentication and Database**
- Integrate Supabase.
- Create user registration and login functionality.
- Establish the database structure and user-specific data access.

**Iteration 3 – Core Betting Functionality**
- Develop the betting interface.
- Implement simulated wager submission.
- Create bet tracking and outcome calculations.
- Allow wager placement only during the 168 hours before a scheduled event starts, enforced by both the UI and database.

**Iteration 4 – Dashboard and Additional Features**
- Implement earnings and losses statistics.
- Develop the Daily Shuffle feature.

**Iteration 5 – Refinement**
- Improve the interface and responsiveness.
- Resolve remaining bugs.
- Review application security and overall performance.

Screenshots of important prompts, generated code, and resulting changes will be included as evidence of these iterations.

## 5. Testing

### Testing Strategy

Testing will be performed throughout development to verify that individual features work correctly and that the application functions as a complete system.

**Manual Testing**

- Verify that users can register, log in, and log out.
- Verify that users can successfully place simulated bets.
- Verify that an event exactly seven days away is bettable, one more than seven days away is not, and started events are closed.
- Verify that bet outcomes are reflected correctly.
- Confirm that earnings and losses update after completed bets.
- Verify that personal and fantasy balances and their corresponding bet histories remain separate and visible.
- Verify that Daily Shuffle selections refresh as intended.
- Test the application across desktop and mobile screen sizes.

**Functional Testing**

- Verify that all buttons, navigation elements, and interactive components work as expected.
- Test invalid wager amounts and incomplete inputs.
- Verify that active, won, and lost bets display the correct information.
- Confirm that user information persists after refreshing or logging out.

**Security Testing**

- Verify that users cannot access another user's betting records.
- Test authentication and authorization restrictions.
- Confirm that database access is restricted through Row Level Security.
- Verify that privileged credentials are not exposed in frontend code.
- Test that users cannot manipulate their betting results through modified client requests.

**AI-Assisted Testing**

Claude will assist with identifying potential bugs, reviewing code, and developing test cases. ChatGPT can help evaluate test coverage and organize testing documentation.

All AI-generated testing suggestions will be reviewed and executed against the actual application before being considered successful.

### Testing Documentation

Testing results will be documented with:

- Test descriptions and expected results.
- Actual results.
- Pass/fail status.
- Screenshots of successful tests.
- Examples of bugs discovered and how they were resolved.

## 6. Documentation

The project will include technical documentation explaining the application's architecture, security, implementation, and development process.

**Supporting Documentation:**

- **architecture.md:** Explains the system architecture, technology stack, database structure, and relationships between application components.
- **security.md:** Documents authentication, authorization, database security, and protection of user information.
- **CLAUDE.md:** Provides Claude with project-specific instructions, development conventions, architecture information, and coding expectations.

**AI Workflow Documentation:**

An important part of the project is documenting how AI was used throughout the development lifecycle.

The documentation will include:

1. Screenshots of prompts used with Claude, ChatGPT, and Gemini.
2. Examples of initial prompts and improved prompts.
3. Examples of AI-generated code and the resulting implementation.
4. Examples of bugs or incorrect solutions produced by AI.
5. Examples of manually correcting or rejecting AI-generated solutions.
6. Explanations of how AI contributed to architectural and development decisions.
7. Reflections on the strengths and limitations of each AI tool.

The purpose of this documentation is to demonstrate the development process and evaluate AI as an engineering tool, rather than simply presenting the final application.

## Current functional MVP: simulated betting

The connected betting flow uses the existing event and bet lifecycle, a $1,000 starting practice balance, active/settled bet history, and actual all-time and rolling seven-day performance. The Place a bet page currently shows only six curated picks for December 6, 2026 (Eastern Time); the active date is set explicitly, and December 7 remains hidden until the slate is refreshed. Visitors can preview the supplied picks before signing in; after sign-in, each selection must resolve to an available event, market, and priced outcome in the database, and placement uses the existing database RPC. The daily shuffle continues to use the broader supplied event catalog. Events can have moneyline, spread, total, and player-prop markets. A slip can contain up to 10 selections, with one selection per market; each leg's odds are captured when the slip is placed.

Business rules:

- Wagers are simulated only, from $1.00 to $1,000.00, and cannot exceed the available balance.
- Slips whose potential return exceeds the supported simulated wallet balance are rejected by both the UI and database.
- Bets are accepted only for `scheduled` events starting within the next 168 hours. Events more than seven days away remain scheduled but cannot accept bets yet; `live` events do not accept new bets.
- A `public.bets` row is one single or multi-selection slip. `public.bet_legs` stores each selected outcome and its locked odds; the browser can read but cannot write bets, legs, outcomes, or wallet balances.
- Market outcomes are set to `won`, `lost`, or `void` by trusted database access. A completed event settles a slip once all its selected legs have final results. If any leg is void or its event is cancelled, the full stake is refunded and the slip records zero net gain/loss. Otherwise, any losing leg loses the slip; all winning legs pay the stake multiplied by their saved odds.
- Pending bets are excluded from realized net and win rate. Voided bets are refunded and have zero net. The seven-day performance period is based on settlement time.
- Event outcomes, payouts, wallet balances, and bet ownership are controlled in PostgreSQL; the browser cannot write those tables directly.

To try this flow in a development project, apply migrations in order: the existing event/bet migration, `supabase/migrations/20261204103000_add_simulated_betting_workflow.sql`, `supabase/migrations/20261204111500_enforce_seven_day_betting_window.sql`, then `supabase/migrations/20261205100000_add_markets_and_parlays.sql`. Optionally run `supabase/seed.sql` in that development database to add synthetic sample events and moneyline markets. Do not run sample data in production.

To add actual scheduled events, provide the sport/league, participants, start timestamp with its time zone, and each available market line and outcome odds. Insert the event into `public.events`, create each line in `public.event_markets`, then insert its priced outcomes in `public.market_outcomes`. The daily shuffle displays supplied events from the current local day onward and their available outcomes; it does not invent fixtures or require an artificial minimum count. The Place a bet page only surfaces its six configured feature picks per date. An event may be inserted earlier and becomes bettable automatically when it enters the 168-hour window. Spread lines belong on each outcome; totals and player-prop lines belong on their market.

The supplied December 4–13 schedule is in `supabase/fixtures_20261204_20261213.sql`. It includes 126 named matchups with Eastern timestamps, skips the two MLS fixtures whose teams are TBD, and follows the listed rows where the stated NFL and Premier League totals disagree. Run it only after the market/parlay migration. To load the supplied December 6–7 feature lines, run `supabase/feature_bets_20261206_20261207.sql`; it adds only the supplied markets and prices to matching scheduled events. The Place a bet page currently exposes only the six December 6 picks. The Connor McDavid prop is a manually trusted result and is not settled by the game-score importer. User bets must only be placed through the authorized database RPCs.

### Importing events and odds from The Odds API (local development)

The local importer requests real US-region moneyline, spread, and total markets for the NFL, NHL, Premier League, MLS, and MMA/UFC sport keys. It matches feed events to existing scheduled fixtures by league, teams, and kickoff time, and creates a fixture only when no matching scheduled team pair exists. An ambiguous timing match is skipped rather than creating a duplicate. New fixtures are created only when the feed provides complete two-way moneyline odds; imported fixture IDs are stored for idempotent refreshes. The importer selects the best decimal price for each outcome among returned US bookmakers, without comparing different spread or total points. Player props are not imported.

Create `.env.odds.local` from `.env.odds.local.example` and set `THE_ODDS_API_KEY`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`. Use the URL and service-role key for the database you intend to update; for a local Supabase instance, these are available from `supabase status -o env`. This file is git-ignored. The service-role key is privileged: keep it in this local file, never add a `VITE_` prefix, and never commit or share it.

After the market/parlay, `supabase/migrations/20261207100000_allow_odds_import_service_role.sql`, and `supabase/migrations/20261208120000_add_odds_api_event_ids.sql` migrations are present in that database, run:

```powershell
npm run odds:import
```

The importer writes event, event-market, and market-outcome rows using the service role. It never writes bets or simulated balances, settles results, or runs as part of a Vercel build. It makes one odds request per configured sport; The Odds API charges quota per requested market and region, so check the provider's quota headers printed by the importer. Run it again to refresh prices. Feed availability depends on the provider's schedule, bookmaker coverage, and subscription.

The trusted score importer uses The Odds API's completed-score endpoint for NFL and NHL only, matches scores to stored fixtures, resolves moneyline, spread, and total outcomes, and marks matched events completed. Run it daily to stay within the provider's recent-score window:

```powershell
npm run scores:import
```

Scores for the configured soccer and MMA feeds are not enabled because their coverage has not been verified. Those events require trusted manual result entry until a supported score source is configured. Player props also require a player-stat results feed before they can be safely offered and settled. Keep all provider keys out of browser environment variables and source control. To cancel an event, set its status to `cancelled`; every pending slip containing a leg from that event receives a full stake refund and zero net.

#### User-triggered manual score updates

Manual score processing is initiated when the user says that results are ready, for example, “midnight results update” or “8 AM EST score update.” The user may request another time whenever official results are published. This is a manual instruction, not a midnight/8 AM scheduler: no score job runs on its own, and a request alone does not supply or verify results.

For each supplied result, the trusted operator must match the existing event and market unambiguously, confirm the event is final, and use final team scores for supported game markets or the actual final player statistic for a player prop. If the event/market is ambiguous, a result is incomplete, or a required player statistic is missing, do not finalize it; ask for the missing information. Apply authoritative market outcomes first, then mark the event completed so the database settlement triggers can process affected slips. Settlement updates the existing personal or league wallet and bet history; never write a bet or balance from the browser or manually credit a wallet. A void or cancelled event refunds the full slip stake. Finalized outcomes are immutable, so verify all supplied results before publishing them. If no authorized database session is available, prepare the trusted update for the project owner to run and do not claim the balance has changed.

Focused checks for this slice:

```powershell
node --experimental-strip-types --test tests/bettingMath.test.ts
node --experimental-strip-types --test tests/bettingContext.test.ts
node --experimental-strip-types --test tests/oddsFeed.test.ts
npm run build
npm run lint
```

## Practice dashboard features

The signed-in home page links to personal betting and Fantasy Leagues and includes a button to reload results and balances already saved in the database, including after the requested 8:00 AM Eastern update. The button does not enter or settle results. Personal betting shows the personal balance, results, and bet history. Fantasy Leagues opens a hub with separate choices to join, create, or open one of your leagues; each league has its own balance, standings, and bet history. Bet placement shows the balance and bets for the selected context. Bet activity remains visible after navigation and refresh. The catalog and daily shuffle use only supplied events and priced markets; they do not invent picks or odds. All bets use the existing Supabase RPCs, and updates come from trusted database state.

Fantasy leagues are created and joined with a shareable invite code. Each league supports at most 10 members (including its creator), and each user may belong to at most 2 leagues across created and joined leagues. The creator selects a sport/competition, a daily bet limit (1–50), and an all-time, full-season, calendar-month, or rolling-30-day standings period. Only league-tagged practice bets count toward standings. Personal bets use the personal wallet; each user has a separate persistent $1,000 starting wallet for each league. The database checks membership, league capacity, sport/competition, daily limits, and the selected wallet when placing a league bet.

Apply `supabase/migrations/20261206100000_add_fantasy_leagues.sql` after the market/parlay migration, then `supabase/migrations/20261208100000_add_fantasy_league_wallets.sql` to add isolated fantasy wallets, and `supabase/migrations/20261208110000_enforce_fantasy_league_limits.sql` to enforce league caps. Creating a league requires at least one signed-in member; other players join by entering its invite code. The wallet migration has been applied to the currently connected hosted Supabase project using the SQL Editor; the league-limit migration still needs to be applied. These behaviors need end-to-end testing with non-production accounts before public launch.

That project has no `supabase_migrations.schema_migrations` history table; reconcile migration history before using `supabase db push`.

### Vercel deployment

Vercel can build this Vite app with `npm run build` and publish the `dist` directory. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as Vercel environment variables for Preview and Production. Do not add the service-role key, database password, or odds-provider key to frontend environment variables.

Set the Supabase Auth Site URL to the production app URL and allow the local Vite origin (`http://localhost:5173/**`) plus the production and Vercel preview app URLs in the Auth redirect allow list. Keep email confirmation enabled. The app directs signup and resend links to the current app origin and does not allow unconfirmed sessions into the account. Verify signup, email confirmation, resend-confirmation, and sign-in using a controlled test account before public launch. The repository's `vercel.json` rewrites app routes to the Vite entry point.





