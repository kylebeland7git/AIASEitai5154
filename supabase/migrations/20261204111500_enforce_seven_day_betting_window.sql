create or replace function public.place_simulated_bet(
  p_event_id uuid,
  p_selection text,
  p_stake numeric,
  p_request_id uuid
)
returns public.bets
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_event public.events%rowtype;
  v_balance numeric(12, 2);
  v_odds numeric(7, 3);
  v_bet public.bets%rowtype;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if p_request_id is null then
    raise exception using errcode = '22023', message = 'A request ID is required';
  end if;

  if p_selection is null or p_selection not in ('home', 'draw', 'away') then
    raise exception using errcode = '22023', message = 'Select a valid event outcome';
  end if;

  if p_stake is null
    or p_stake < 1
    or p_stake > 1000
    or p_stake <> round(p_stake, 2)
  then
    raise exception using errcode = '22023', message = 'Wagers must be between 1.00 and 1000.00';
  end if;

  select *
  into v_bet
  from public.bets
  where user_id = v_user_id
    and request_id = p_request_id;

  if found then
    return v_bet;
  end if;

  select *
  into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found then
    raise exception using errcode = '22023', message = 'Event not found';
  end if;

  if v_event.status <> 'scheduled' or v_event.starts_at <= now() then
    raise exception using errcode = '22023', message = 'This event is no longer accepting bets';
  end if;

  if v_event.starts_at > now() + interval '168 hours' then
    raise exception using
      errcode = '22023',
      message = 'Wagers open no more than seven days before an event starts';
  end if;

  v_odds := case p_selection
    when 'home' then v_event.home_odds
    when 'draw' then v_event.draw_odds
    when 'away' then v_event.away_odds
  end;

  if v_odds is null then
    raise exception using errcode = '22023', message = 'That outcome is not available';
  end if;

  insert into public.simulated_wallets (user_id)
  values (v_user_id)
  on conflict (user_id) do nothing;

  select balance
  into v_balance
  from public.simulated_wallets
  where user_id = v_user_id
  for update;

  select *
  into v_bet
  from public.bets
  where user_id = v_user_id
    and request_id = p_request_id;

  if found then
    return v_bet;
  end if;

  if p_stake > v_balance then
    raise exception using
      errcode = '22023',
      message = 'Your simulated balance is too low for this wager';
  end if;

  insert into public.bets (
    user_id,
    event_id,
    selection,
    stake,
    odds_at_placement,
    request_id
  )
  values (
    v_user_id,
    p_event_id,
    p_selection,
    p_stake,
    v_odds,
    p_request_id
  )
  returning * into v_bet;

  update public.simulated_wallets
  set balance = balance - p_stake,
      updated_at = now()
  where user_id = v_user_id;

  return v_bet;
end;
$$;

revoke all on function public.place_simulated_bet(uuid, text, numeric, uuid) from public, anon, authenticated;
grant execute on function public.place_simulated_bet(uuid, text, numeric, uuid) to authenticated;
