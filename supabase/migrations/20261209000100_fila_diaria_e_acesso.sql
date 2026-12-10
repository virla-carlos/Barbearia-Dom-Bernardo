create schema app_private;

revoke all on schema app_private from public, anon, authenticated;

create table app_private.queue_operators (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table app_private.queue_days (
  day date primary key,
  revision integer not null default 1 check (revision > 0),
  state jsonb not null,
  public_state jsonb not null,
  updated_at timestamptz not null default statement_timestamp(),
  check ((state ->> 'status' in ('open', 'intake-closed', 'closed')) is true),
  check ((public_state ->> 'status' = state ->> 'status') is true),
  check ((jsonb_typeof(state #> '{snapshot,waiting}') = 'array') is true),
  check ((jsonb_typeof(state #> '{snapshot,paused}') = 'array') is true),
  check ((jsonb_typeof(state -> 'nextId') = 'number') is true),
  check (
    state ->> 'status' <> 'closed'
    or (
      (state #> '{snapshot,active}' = 'null'::jsonb) is true
      and jsonb_array_length(state #> '{snapshot,waiting}') = 0
      and jsonb_array_length(state #> '{snapshot,paused}') = 0
    )
  )
);

create unique index one_operating_queue_day
  on app_private.queue_days ((true))
  where state ->> 'status' in ('open', 'intake-closed');

alter table app_private.queue_operators enable row level security;
alter table app_private.queue_days enable row level security;
revoke all on app_private.queue_operators, app_private.queue_days from public, anon, authenticated;

create function app_private.current_queue(p_local_day date)
returns setof app_private.queue_days
language sql
stable
set search_path = ''
as $$
  select q.*
  from app_private.queue_days as q
  where q.day = p_local_day
    or q.state ->> 'status' in ('open', 'intake-closed')
  order by (q.state ->> 'status' in ('open', 'intake-closed')) desc, q.day desc
  limit 1;
$$;

revoke all on function app_private.current_queue(date) from public, anon, authenticated;

create function public.queue_is_operator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from app_private.queue_operators where user_id = auth.uid()
  );
$$;

create function public.read_public_queue()
returns table (day text, revision integer, now double precision, queue jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(q.day, local_clock.day)::text,
    q.revision,
    (extract(epoch from statement_timestamp()) / 60)::double precision,
    q.public_state
  from (select (statement_timestamp() at time zone 'America/Sao_Paulo')::date as day) as local_clock
  left join lateral app_private.current_queue(local_clock.day) as q on true;
$$;

create function public.read_queue_state()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'day', coalesce(q.day, local_clock.day)::text,
    'revision', q.revision,
    'now', (extract(epoch from statement_timestamp()) / 60)::double precision,
    'session', q.state
  )
  from (select (statement_timestamp() at time zone 'America/Sao_Paulo')::date as day) as local_clock
  left join lateral app_private.current_queue(local_clock.day) as q on true;
$$;

create function public.save_queue_state(
  p_day date,
  p_revision integer,
  p_state jsonb,
  p_public_state jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_revision is null then
    insert into app_private.queue_days (day, state, public_state)
    select p_day, p_state, p_public_state
    where p_day = (statement_timestamp() at time zone 'America/Sao_Paulo')::date
      and p_state ->> 'status' = 'open'
    on conflict do nothing;
  else
    update app_private.queue_days
    set state = p_state,
        public_state = p_public_state,
        revision = revision + 1,
        updated_at = statement_timestamp()
    where day = p_day
      and revision = p_revision
      and (
        state ->> 'status' = 'open'
        or (
          state ->> 'status' = 'intake-closed'
          and p_state ->> 'status' in ('intake-closed', 'closed')
          and state ->> 'nextId' = p_state ->> 'nextId'
        )
      );
  end if;

  return found;
end;
$$;

revoke all on function public.queue_is_operator() from public, anon, authenticated, service_role;
revoke all on function public.read_public_queue() from public, anon, authenticated, service_role;
revoke all on function public.read_queue_state() from public, anon, authenticated, service_role;
revoke all on function public.save_queue_state(date, integer, jsonb, jsonb) from public, anon, authenticated, service_role;

grant execute on function public.queue_is_operator() to authenticated;
grant execute on function public.read_public_queue() to anon, authenticated;
grant execute on function public.read_queue_state() to service_role;
grant execute on function public.save_queue_state(date, integer, jsonb, jsonb) to service_role;
