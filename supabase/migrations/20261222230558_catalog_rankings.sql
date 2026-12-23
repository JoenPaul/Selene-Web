create function selene_internal.catalog_rankings(credential text, term text, category text, page_number integer, metric text, days integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  if credential is null or length(credential) <> 64 or not exists (
    select 1 from selene_internal.console_access where digest=sha256(convert_to(credential,'UTF8'))
  ) then raise insufficient_privilege using message='Developer access required'; end if;
  if metric is null or metric not in ('saves','reading','completed','planToRead','onHold','dropped','favorites','chapters','recent')
     or days is null or days not in (7,30,90) or term is null or length(term)>120 or category is null or length(category)>60 or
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
    ), claims as (
      select owner,selene_internal.catalog_entry(to_jsonb(chapter))->>0 book,
        count(*) chapters,
        count(*) filter(where reward='earned' and earned_day between today-days+1 and today) recent,
        count(*) filter(where reward='earned' and earned_day between today-6 and today) week_count,
        count(*) filter(where reward='earned' and earned_day between today-29 and today) month_count,
        count(*) filter(where reward='earned' and earned_day between today-89 and today) quarter_count
      from public.chapter_marks where reward is not null group by 1,2
    ), saved as (
      select e.owner,trim(item->>'title') title,item->>'library' status,
        item->>'favorite'='true' favorite,
        (item->>'key' is not null or coalesce(item->'progress','0') > '0'::jsonb or c.chapters>0) started,
        c.chapters,c.recent,c.week_count,c.month_count,c.quarter_count,
        row_number() over(partition by e.owner,lower(trim(item->>'title'))
          order by c.chapters desc nulls last,item->>'id',item->>'library') priority,
        array(select distinct regexp_replace(trim(label),'[[:space:]]+',' ','g')
          from jsonb_array_elements_text(case when jsonb_typeof(item->'genres')='array'
            then item->'genres' else '[]'::jsonb end) label
          where length(trim(label)) between 1 and 60 and lower(trim(label)) not in ('unknown','n/a','other','uncategorized')) genres

      from entries e left join claims c on c.owner=e.owner and c.book=item->>'id'
      where item->>'library' in ('reading','completed','planToRead','onHold','dropped')
      and length(trim(item->>'title')) between 1 and 300
    ), tags as (
      select lower(title) k,lower(g) gkey,min(g) label from saved,unnest(genres) g group by 1,2
    ), totals as (
      select lower(title) k,min(title) title,count(*) saves,
        count(*) filter(where status='reading') reading,
        count(*) filter(where status='completed') completed,
        count(*) filter(where status='planToRead') "planToRead",
        count(*) filter(where status='onHold') "onHold",
        count(*) filter(where status='dropped') dropped,
        count(*) filter(where favorite) favorites,count(*) filter(where started) started,
        coalesce(sum(chapters),0) chapters,coalesce(sum(recent),0) recent,
        coalesce(sum(week_count),0) week_count,coalesce(sum(month_count),0) month_count,coalesce(sum(quarter_count),0) quarter_count
      from saved where priority=1 group by 1
    ), scores as (
      select t.*, (to_jsonb(t)->>metric)::bigint score,
        array(select label from tags where tags.k=t.k order by label) genres
      from totals t
    ), genre_scores as (
      select min(label) genre,sum(score) score from scores join tags using(k)
      group by gkey having sum(score)>0
    ), ranked as (
      select *,rank() over(order by score desc) as position from scores
      where score>0 and (category='' or exists(select from unnest(genres) g where lower(g)=lower(category)))
    ), hits as (
      select * from ranked where strpos(lower(title),lower(trim(term)))>0
    ), results as (
      select * from hits order by position,k limit 20 offset page_number*20
    )
    select jsonb_build_object(
      'preferences',coalesce((select jsonb_agg(preferences order by readers desc,genre) from preferences),'[]'),
      'categories',coalesce((select jsonb_agg(label order by label) from (select min(label) label from tags group by gkey) cats),'[]'),
      'genres',coalesce((select jsonb_agg(genre_scores order by score desc,genre) from genre_scores),'[]'),
      'total',(select count(*) from ranked),
      'matches',(select count(*) from hits),
      'titles',coalesce((select jsonb_agg(to_jsonb(results)-'k' order by position,k) from results),'[]')
    )
  );
end $$;
revoke all on function selene_internal.catalog_rankings(text,text,text,integer,text,integer) from public,anon,authenticated;
grant execute on function selene_internal.catalog_rankings(text,text,text,integer,text,integer) to anon;
create function public.catalog_rankings(credential text,term text,category text,page_number integer,metric text,days integer)
returns jsonb language sql stable security invoker set search_path=''
as $$ select selene_internal.catalog_rankings(credential,term,category,page_number,metric,days) $$;
revoke all on function public.catalog_rankings(text,text,text,integer,text,integer) from public,anon,authenticated;
grant execute on function public.catalog_rankings(text,text,text,integer,text,integer) to anon;
