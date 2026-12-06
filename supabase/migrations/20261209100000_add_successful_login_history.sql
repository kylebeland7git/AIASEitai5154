create table public.login_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_at timestamptz not null,
  unique (user_id, logged_at)
);

create index login_history_user_logged_at_idx
  on public.login_history (user_id, logged_at desc);

alter table public.login_history enable row level security;
revoke all on table public.login_history from public, anon, authenticated;
grant select on table public.login_history to authenticated;

create policy "Users can read their own login history"
  on public.login_history
  for select
  to authenticated
  using (user_id = (select auth.uid()));

insert into public.login_history (user_id, logged_at)
select id, last_sign_in_at
from auth.users
where last_sign_in_at is not null
on conflict (user_id, logged_at) do nothing;

create function public.capture_successful_login()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.last_sign_in_at is not null then
    insert into public.login_history (user_id, logged_at)
    values (new.id, new.last_sign_in_at)
    on conflict (user_id, logged_at) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.capture_successful_login() from public, anon, authenticated;

create trigger capture_successful_login_after_insert
  after insert on auth.users
  for each row
  when (new.last_sign_in_at is not null)
  execute function public.capture_successful_login();

create trigger capture_successful_login_after_update
  after update of last_sign_in_at on auth.users
  for each row
  when (
    new.last_sign_in_at is not null
    and new.last_sign_in_at is distinct from old.last_sign_in_at
  )
  execute function public.capture_successful_login();
