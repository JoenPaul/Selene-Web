-- Exact lookup only. Keep Auth metadata out of the directory and aggregate reports.
create function selene_internal.console_reader_name(credential text, handle text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result_name text;
begin
  if credential is null or length(credential) <> 64 or not exists (
    select 1 from selene_internal.console_access where digest=sha256(convert_to(credential,'UTF8'))
  ) then raise insufficient_privilege using message = 'Developer access required'; end if;
  if handle is null or handle !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'Invalid username';
  end if;
  select coalesce(
    nullif(concat_ws(' ',
      nullif(btrim(u.raw_user_meta_data->>'first_name'),''),
      nullif(btrim(u.raw_user_meta_data->>'last_name'),'')), ''),
    nullif(btrim(u.raw_user_meta_data->>'full_name'),'')
  ) into result_name
  from public.reader_profiles p join auth.users u on u.id=p.id
  where lower(p.username)=lower(handle);
  return jsonb_build_object('name',left(result_name,200));
end $$;
revoke all on function selene_internal.console_reader_name(text,text) from public,anon,authenticated;
grant execute on function selene_internal.console_reader_name(text,text) to anon;
create function public.console_reader_name(credential text, handle text)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select selene_internal.console_reader_name(credential,handle) $$;
revoke all on function public.console_reader_name(text,text) from public,anon,authenticated;
grant execute on function public.console_reader_name(text,text) to anon;
