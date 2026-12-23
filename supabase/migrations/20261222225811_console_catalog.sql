-- Decode the app's JSON-encoded reading cache without trusting individual records.
create function selene_internal.catalog_entry(v jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(v)='object' then return v; end if;
  return (v #>> '{}')::jsonb;
exception when data_exception then return null;
end $$;
revoke all on function selene_internal.catalog_entry(jsonb) from public,anon,authenticated;

create function selene_internal.console_catalog(credential text, term text, category text, page_number integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if credential is null or length(credential) <> 64 or not exists (
    select 1 from selene_internal.console_access where digest=sha256(convert_to(credential,'UTF8'))
  ) then raise insufficient_privilege using message='Developer access required'; end if;
  if term is null or length(term)>120 or category is null or length(category)>60 or
     page_number is null or page_number not between 0 and 1000000 then
    raise exception 'Invalid filters';
  end if;
  return (
    with preferences as (
      select coalesce(nullif(trim(top_genre),''),'Unspecified') genre,count(*) readers
      from public.reader_profiles group by 1
    ), entries as materialized (
      select owner,selene_internal.catalog_entry(value) item
      from public.reader_state where key like 'reading.v1.%'
    ), saved as (
      select owner,trim(item->>'title') title,
        array(select distinct regexp_replace(trim(label),'[[:space:]]+',' ','g')
          from jsonb_array_elements_text(case when jsonb_typeof(item->'genres')='array'
            then item->'genres' else '[]'::jsonb end) label
          where length(trim(label)) between 1 and 60 and lower(trim(label)) not in ('unknown','n/a','other','uncategorized')) genres
      from entries where item->>'library' is not null and length(trim(item->>'title')) between 1 and 300
    ), titles as (
      select min(title) title,count(distinct owner) saves,
        coalesce(array_agg(distinct genre order by genre) filter(where genre is not null),'{}') genres
      from saved left join lateral unnest(genres) genre on true group by lower(title)
    ), ranked as (
      select *,rank() over(order by saves desc) as position from titles
      where category='' or exists(select from unnest(genres) g where lower(g)=lower(category))
    ), hits as (
      select * from ranked where strpos(lower(title),lower(trim(term)))>0
    ), results as (
      select * from hits order by position,lower(title) limit 20 offset page_number*20
    )
    select jsonb_build_object(
      'preferences',coalesce((select jsonb_agg(preferences order by readers desc,genre) from preferences),'[]'),
      'categories',coalesce((select jsonb_agg(label order by label) from (select min(g) label from titles,unnest(genres) g group by lower(g)) cats),'[]'),
      'total',(select count(*) from titles),
      'matches',(select count(*) from hits),
      'titles',coalesce((select jsonb_agg(results order by position,lower(title)) from results),'[]')
    )
  );
end $$;
revoke all on function selene_internal.console_catalog(text,text,text,integer) from public,anon,authenticated;
grant execute on function selene_internal.console_catalog(text,text,text,integer) to anon;
create function public.console_catalog(credential text, term text, category text, page_number integer)
returns jsonb language sql stable security invoker set search_path=''
as $$ select selene_internal.console_catalog(credential,term,category,page_number) $$;
revoke all on function public.console_catalog(text,text,text,integer) from public,anon,authenticated;
grant execute on function public.console_catalog(text,text,text,integer) to anon;
