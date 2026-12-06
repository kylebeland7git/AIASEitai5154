Claude

## SmartDice betting invariants

- SmartDice is practice-only. Do not add real-money deposits, withdrawals, or cash-outs.
- Reuse `public.events` and `public.bets`; do not create a second event or bet lifecycle.
- Never write bets or simulated balances directly from browser code. Use the authorized Supabase RPCs and preserve database-side validation and row-level access.
- A slip contains 1–10 selections, at most one per market, and captures each leg's odds at placement. Only `scheduled` events starting within the next 168 hours accept wagers; enforce the same boundary in the UI and trusted RPC.
- Pending bets are not realized profit/loss. A voided leg or cancelled event refunds the entire slip stake; net is zero. Otherwise a losing leg loses the slip, and all winning legs settle using saved odds and trusted market results.
- Results may be manually supplied when the project owner requests an update (for example, midnight or 8 AM Eastern after results publish); this is on-demand, not scheduled. Verify the event and final market/player data before trusted entry, then let database settlement triggers credit the existing wallet. Never write balances or bets from the browser, and never rewrite finalized outcomes.
- `public.events` and `public.bets` remain the event and bet lifecycles. Reuse `public.event_markets`, `public.market_outcomes`, and `public.bet_legs`; do not create browser-side bet or balance writes.
- Do not fabricate fixtures or odds. The Place a bet page shows exactly six curated picks per configured date, resolved from supplied events and priced markets; the daily shuffle continues to use all supplied eligible events without a minimum count.
- Add focused tests for business calculations and run the documented build and lint checks when changing the betting flow.