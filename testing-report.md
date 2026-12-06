# SmartDice Testing Report

**Testing date:** December 6, 2026  
**Overall status:** Local checks pass; controlled database verification is still required before public launch.

## Executive summary

The application builds, passes lint, and passes all 27 automated tests. The reduced experience keeps balances and bet activity visible in their relevant contexts: personal betting uses the personal wallet and personal bets, while a selected fantasy league uses that league's wallet and bets. Bet placement and settlement continue to use trusted Supabase logic.

Local browser verification previously confirmed that `/bet` renders the six configured December 6 feature picks when signed out. A signed-in, database-backed check of wallet balances, bet placement, history refresh, and settlement was not possible with a controlled account and database. No bet was submitted and no production data was changed.

Manual result updates remain on demand. The project owner can request a score update when results publish, including at midnight or 8 AM Eastern. Verify the event and final market/player data before trusted entry; existing database settlement triggers settle bets and credit the appropriate wallet. This is not a scheduled job, and the workflow has not been exercised against a controlled database.

## Test results

### Balance and bet activity visibility

| Test | Expected behavior | Actual behavior | Status |
|---|---|---|---|
| Personal context | Show the personal wallet summary and only personal bet activity | Personal activity is filtered separately from league bets; authenticated browser verification remains outstanding | **PASS — code and unit test; UI E2E blocked** |
| Fantasy context | Show the selected league's wallet and only that league's activity | League activity is filtered by the selected league; wallet refreshes on bet updates | **PASS — code inspection; UI E2E blocked** |
| Context isolation | Personal and fantasy bets do not leak into each other's activity views | Focused `getBetsForLeague` test covers personal-vs-league filtering | **PASS** |
| Signed-in balances and history | Display real wallet balances and persisted bets for a test user | Requires a controlled authenticated account and database data; not tested end-to-end | **BLOCKED** |

### Bet lifecycle and data flow

| Test | Expected behavior | Actual behavior | Status |
|---|---|---|---|
| Direct `/bet` navigation | Render the feature board rather than a blank page | Local browser previously rendered the feature board; route regression test passes | **PASS** |
| Featured picks | Show six supplied picks for the active date | Unit tests confirm six picks per configured date and that only the active date appears | **PASS** |
| Guest availability messaging | Make clear that guests must sign in to confirm availability | Local browser check showed the guest preview and sign-in requirement | **PASS** |
| Betting calculations | Preserve payout, settlement-net, and 168-hour-window behavior | Focused tests cover payout rounding, voids, pending bets, and exact window boundaries | **PASS** |
| Authenticated bet submission and storage | Persist user, event, market, outcome, saved odds, stake, and initial status | Not submitted: no controlled test account/database was available; the frontend uses authorized Supabase RPCs | **BLOCKED** |
| Retrieval and settlement | Show persisted bets and trusted results to the correct user and wallet | Requires controlled database data and settlement execution; not run | **BLOCKED** |
| Fantasy League lifecycle | Keep league bets and balances separate from personal betting | Logic is present, but not exercised with controlled league data | **BLOCKED** |

### Security and application integrity

| Test | Expected behavior | Actual behavior | Status |
|---|---|---|---|
| Browser-side bet/balance writes | All state-changing wagers use trusted database logic | Static inspection confirms the frontend calls existing placement RPCs rather than writing bets or balances directly | **PASS — code inspection only** |
| Server-side bet validation | Enforce ownership, odds, event status/window, stake, and idempotency in trusted code | Existing RPC and RLS implementation were inspected; modified-request and direct API tests were not run | **BLOCKED** |
| Cross-account access | Prevent access to another user's data | Requires at least two controlled accounts; not tested | **BLOCKED** |
| Broader `security.md` controls | Verify auth settings, direct API access, rate limits, deployment headers, and hosting-edge controls | No authorized staging environment or deployment configuration checks were available | **NOT TESTED** |

### User playability

| Test | Expected behavior | Actual behavior | Status |
|---|---|---|---|
| Feature board and navigation | Place a Bet route loads usable content | Local `/bet` route displayed the guest sign-in form and configured feature cards | **PASS** |
| Sign-in requirement | Guests cannot place bets; availability is checked after sign-in | Guest experience is preview-only and prompts sign-in | **PASS** |
| Authenticated slip and confirmation | Users can submit a valid slip and receive truthful confirmation | No bet was submitted; fresh end-to-end verification requires a controlled test database | **BLOCKED** |
| Responsive signed-in flow | Betting remains usable at common screen sizes | Previous 390px check covered only the signed-out feature board; signed-in flows remain unverified | **BLOCKED** |

## Changes in the reduced scope

- Keep personal wallet balance and personal bet activity visible in personal betting.
- Keep each selected fantasy league's balance and bet activity visible in that league context.
- Filter bet activity by personal or selected league context.
- Keep the existing RPC-based placement, row-level access, and database settlement architecture.
- Preserve on-demand, owner-requested result updates; no scheduled result job is introduced.

## Regression results

- `node --experimental-strip-types --test tests/*.test.ts` — **PASS**, 27 tests.
- `npm run build` — **PASS**.
- `npm run lint` — **PASS**.
- Local browser check of `/bet` — **PASS**, configured feature board renders.
- `git diff --check` — **PASS**.

## Blockers and next steps

1. Use controlled, non-production accounts to verify personal and league balances, bet placement, persisted history, account isolation, and refreshed results.
2. Exercise personal and fantasy settlement with controlled events and verify that the existing database triggers credit the correct wallets.
3. Complete applicable `security.md` direct-API, RLS, modified-request, deployment, and hosting-edge checks in staging.
4. Deploy only after the staging checks pass. This work has not been pushed or deployed to Vercel.
5. For a requested score update, verify supplied final data and event/market matches, then apply trusted outcome changes. There is no automatic midnight or 8 AM job.

**Conclusion:** Suitable for continued development, but not verified as production-ready. Local checks pass; authenticated database, settlement, and security verification remain necessary.
