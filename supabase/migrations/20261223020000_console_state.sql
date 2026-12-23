-- Persistent private state for stateless/serverless developer console deployments (e.g. Vercel).
-- Uses the same SHA-256-verified SELENE_READER_TOKEN credential as the other console RPCs.
create table if not exists selene_internal.console_kv (
  key text primary key check (key in ('access', 'drive')),
  value text not null check (length(value) <= 8192),
  updated_at timestamptz not null default now()
);
alter table selene_internal.console_kv enable row level security;
revoke all on selene_internal.console_kv from public, anon, authenticated;

create table if not exists selene_internal.console_auth_failures (
  id bigserial primary key,
  at timestamptz not null default now()
);
alter table selene_internal.console_auth_failures enable row level security;
revoke all on selene_internal.console_auth_failures from public, anon, authenticated;

create table if not exists selene_internal.console_locks (
  name text primary key check (name in ('drive')),
  owner text not null check (length(owner) between 16 and 128),
  expires_at timestamptz not null
);
alter table selene_internal.console_locks enable row level security;
revoke all on selene_internal.console_locks from public, anon, authenticated;

create or replace function selene_internal.console_state(credential text, options jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  mode text := options->>'mode';
  k text := options->>'key';
  v text := options->>'value';
  lock_name text := options->>'name';
  lock_owner text := options->>'owner';
  ttl_ms integer := coalesce((options->>'ttl_ms')::integer, 60000);
  stored text;
  n integer;
  acquired boolean;
begin
  if credential is null or length(credential) <> 64 or not exists (
    select 1 from selene_internal.console_access where digest = sha256(convert_to(credential, 'UTF8'))
  ) then
    raise insufficient_privilege using message = 'Developer access required';
  end if;

  if mode = 'get' then
    if k is null or k not in ('access', 'drive') then
      raise exception 'Invalid key';
    end if;
    select value into stored from selene_internal.console_kv where key = k;
    return jsonb_build_object('value', stored);

  elsif mode = 'set' then
    if k is null or k not in ('access', 'drive') or v is null or length(v) > 8192 then
      raise exception 'Invalid value';
    end if;
    insert into selene_internal.console_kv (key, value, updated_at)
    values (k, v, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
    return jsonb_build_object('ok', true);

  elsif mode = 'delete' then
    if k is null or k not in ('access', 'drive') then
      raise exception 'Invalid key';
    end if;
    delete from selene_internal.console_kv where key = k;
    return jsonb_build_object('ok', true);

  elsif mode = 'rate_check' then
    delete from selene_internal.console_auth_failures where at < now() - interval '60 seconds';
    select count(*) into n from selene_internal.console_auth_failures;
    return jsonb_build_object('count', n);

  elsif mode = 'rate_fail' then
    delete from selene_internal.console_auth_failures where at < now() - interval '60 seconds';
    insert into selene_internal.console_auth_failures (at) values (now());
    select count(*) into n from selene_internal.console_auth_failures;
    return jsonb_build_object('count', n);

  elsif mode = 'rate_clear' then
    delete from selene_internal.console_auth_failures where true;
    return jsonb_build_object('ok', true);

  elsif mode = 'lock_acquire' then
    if lock_name is null or lock_name <> 'drive' or lock_owner is null or length(lock_owner) not between 16 and 128 then
      raise exception 'Invalid lock';
    end if;
    ttl_ms := least(greatest(ttl_ms, 5000), 180000);
    insert into selene_internal.console_locks (name, owner, expires_at)
    values (lock_name, lock_owner, now() + make_interval(secs => ttl_ms / 1000.0))
    on conflict (name) do update
      set owner = excluded.owner, expires_at = excluded.expires_at
      where console_locks.expires_at < now() or console_locks.owner = excluded.owner;
    get diagnostics n = row_count;
    acquired := n > 0;
    return jsonb_build_object('acquired', acquired);

  elsif mode = 'lock_release' then
    if lock_name is null or lock_name <> 'drive' or lock_owner is null then
      raise exception 'Invalid lock';
    end if;
    delete from selene_internal.console_locks where name = lock_name and owner = lock_owner;
    return jsonb_build_object('ok', true);

  else
    raise exception 'Invalid mode';
  end if;
end $$;

create or replace function public.console_state(credential text, options jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select selene_internal.console_state(credential, options)
$$;
revoke all on function public.console_state(text, jsonb), selene_internal.console_state(text, jsonb)
  from public, anon, authenticated;
grant execute on function public.console_state(text, jsonb), selene_internal.console_state(text, jsonb) to anon;
