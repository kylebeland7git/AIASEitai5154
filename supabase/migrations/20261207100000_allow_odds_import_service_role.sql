grant select on public.events to service_role;
grant select, insert, update
  on public.event_markets, public.market_outcomes
  to service_role;
