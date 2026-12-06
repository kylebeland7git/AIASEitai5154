alter table public.events
  add column if not exists odds_api_event_id text;

create unique index if not exists events_odds_api_event_id_unique_idx
  on public.events (odds_api_event_id);

grant select, insert, update on public.events to service_role;

comment on column public.events.odds_api_event_id is
  'Provider event identifier used by trusted odds and score import scripts.';
