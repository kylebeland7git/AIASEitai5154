# SmartDice Testing Report

**Testing date:** December 6, 2026  
**Overall status:** Requires staging/database verification before public launch.

## Executive summary

The local application builds, passes lint, and passes all 30 automated tests. Browser checks confirmed that `/bet` renders the six configured December 6 feature picks when signed out and remains usable at a 390px viewport. The guest cards now clearly say they are previews and require sign-in to verify availability.

The Last Login implementation previously used browser local storage rather than successful authentication history. It now reads a private database history table and formats the previous successful login in Eastern Time. The required SQL migration has been added but has not been applied or exercised against Supabase. Bet placement, persistence, settlement, cross-user isolation, and the broader security checklist also require a controlled test project and non-production accounts. No bet was submitted and no production data was changed.

## Test results

### Last Login

| Test | Expected behavior | Actual behavior | Status |
|---|---|---|---|
| Previous-login selection | Show the second-newest valid login, not the current login | Unit tests cover ordered, unordered, missing, duplicate, and invalid timestamps | **PASS** |
| Time-zone display | Show an accurate timestamp in a consistent time zone | Unit test confirms Eastern Time and EST formatting | **PASS** |
| Successful-login recording | Record successful auth changes, not page visits or refreshes | Database trigger and history table are implemented in a new migration; migration is not applied | **BLOCKED** |
| Existing account baseline | Use the latest existing `last_sign_in_at` as the initial history record | Migration backfills the timestamp; not verified against Supabase | **BLOCKED** |
| Account isolation | A user can read only their own history | RLS policy, grants, and frontend user filter are present; direct API and multi-user tests remain outstanding | **BLOCKED** |
| Results since prior login | Include only the signed-in user's settled personal bets since their previous successful login | Frontend filters the user's already-loaded bets by the resolved timestamp; integration behavior requires the migration and a controlled account | **BLOCKED** |

### Bet lifecycle and data flow

| Test | Expected behavior | Actual behavior | Status |
|---|---|---|---|
| Direct `/bet` navigation | Render the feature board rather than a blank page | Local browser rendered the page successfully | **PASS** |
| Featured picks | Show exactly six December 6 picks and no December 7 picks | Browser showed six December 6 picks, including Connor McDavid Over 1.5 Points at -110 | **PASS** |
| Guest availability messaging | Do not imply a preview pick is definitely open | Cards now say “PREVIEW ONLY” and require sign-in to confirm event and market availability | **PASS** |
| Small-screen layout | Keep the board usable without horizontal overflow | At 390px viewport width, all six cards rendered and document width was 375px | **PASS** |
| Betting calculations | Preserve payout, settlement-net, and 168-hour-window behavior | Existing focused tests passed, including payout rounding, voids, pending bets, and exact window boundaries | **PASS** |
| Authenticated bet submission and storage | Persist the correct user, event, market, outcome, saved odds, stake, and initial status | Not submitted: no controlled test account/database was available; existing frontend uses the authorized Supabase RPCs | **BLOCKED** |
| Retrieval, settlement, and returned results | Show persisted bets and trusted results only to the correct user | Requires controlled database data and settlement execution; not run | **BLOCKED** |
| Duplicate/failure handling | Prevent duplicate writes and avoid success messages for failed writes | Existing idempotent RPC path was inspected but not exercised against a test database | **BLOCKED** |
| Fantasy League lifecycle | Keep league bets and balances separate from personal betting | Not exercised with test accounts or controlled league data | **BLOCKED** |

### Security and application integrity

| Test | Expected behavior | Actual behavior | Status |
|---|---|---|---|
| Browser-side bet/balance writes | All state-changing wagers use trusted database logic | Static inspection confirms the frontend calls the existing placement RPCs rather than writing bets or balances directly | **PASS — code inspection only** |
| Server-side bet validation | Enforce ownership, odds, event status/window, stake, and idempotency in trusted code | Existing RPC and RLS implementation were inspected; modified-request and direct API tests were not run | **BLOCKED** |
| Login-history access | No direct client writes; reads limited to the authenticated user | Migration revokes write privileges, grants authenticated read, and adds a self-only RLS policy; database verification remains outstanding | **BLOCKED** |
| Cross-account access and IDOR | Reject attempts to read or alter another user's data | Requires at least two controlled accounts; not tested | **BLOCKED** |
| Broader `security.md` controls | Verify auth settings, direct API access, rate limits, deployment headers, and hosting-edge controls | No authorized staging environment or deployment configuration checks were available for this run | **NOT TESTED** |

### User playability

| Test | Expected behavior | Actual behavior | Status |
|---|---|---|---|
| Feature board page and navigation | The Place a Bet route loads usable content | Local `/bet` route displayed the sign-in form and six feature cards | **PASS** |
| Sign-in requirement | Guests cannot place bets; availability is checked after sign-in | The guest experience is preview-only and prompts the user to sign in to confirm availability | **PASS** |
| Authenticated slip and confirmation | Users can build and submit a valid slip and receive truthful confirmation | Prior manual browser verification confirmed that a signed-in user could add an open pick and enter a stake; no bet was submitted. Fresh end-to-end retest is blocked by the unavailable test database | **BLOCKED** |
| Responsive signed-in flow | Betting remains usable at common screen sizes | Only the signed-out feature-board layout was checked at mobile width | **BLOCKED** |

## Changes made

- Replaced the local-storage “previous visit” marker with a query of `public.login_history`.
- Added `20261209100000_add_successful_login_history.sql`. It backfills the latest existing sign-in, records new `last_sign_in_at` values through an Auth trigger, and permits users to read only their own records.
- Added loading and visible error states for login-history retrieval; formatted the displayed prior login in Eastern Time.
- Clarified that signed-out feature cards are previews and that sign-in is required to verify availability.
- Added focused login-history tests and updated the README, application specification, and security notes.

## Regression results

- `node --experimental-strip-types --test tests/*.test.ts` — **PASS**, 30 tests.
- `npm run build` — **PASS**.
- `npm run lint` — **PASS**.
- Local browser check of `/bet` — **PASS**, six configured picks and no blank page.
- Mobile-width browser check at 390px — **PASS**, no horizontal overflow.
- `git diff --check` — **PASS**.

## Blockers and next steps

1. Apply `supabase/migrations/20261209100000_add_successful_login_history.sql` to the intended Supabase development/staging project. This migration is required before the Last Login page can query history.
2. Use controlled, non-production accounts to verify first login, subsequent logins, failed login, refresh, session restoration, account switching, and cross-user history isolation.
3. Use a controlled database and test events to execute the Personal Betting and Fantasy League lifecycle scenarios, including failed writes, duplicate requests, settlement, and refreshed results.
4. Complete applicable `security.md` direct-API, RLS, modified-request, deployment, and hosting-edge checks in staging.
5. Deploy the application and migration only after the staging checks pass. This work has not been pushed or deployed to Vercel.

**Conclusion:** Suitable for continued development, but not verified as production-ready. Frontend and local regression checks pass; database migration and end-to-end/security verification remain necessary.
