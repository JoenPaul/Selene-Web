-- The server holds a random 256-bit credential. Only its digest is stored here.
create schema if not exists selene_internal;
create table selene_internal.console_access (
  singleton boolean primary key default true check (singleton),
  digest bytea not null check (octet_length(digest) = 32)
);
alter table selene_internal.console_access enable row level security;
revoke all on selene_internal.console_access from public, anon, authenticated;
grant usage on schema selene_internal to anon;

create function selene_internal.console_reader_metrics(credential text, period_days integer, lookup text, page_number integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  if credential is null or length(credential) <> 64 or not exists (
    select 1 from selene_internal.console_access where digest=sha256(convert_to(credential,'UTF8'))
  ) then raise insufficient_privilege using message = 'Developer access required'; end if;
  if period_days is null or period_days not in (7,14,30,90) or lookup is null or length(lookup)>24
     or page_number is null or page_number not between 0 and 1000000 then
    raise exception 'Invalid report parameters';
  end if;

  return (
    with matches as (
      select id,username,level,current_exp,title,streak,top_genre
      from public.reader_profiles where strpos(lower(username),lower(lookup))>0
    ), directory as (
      select p.username,p.level,p.current_exp,p.title,p.streak,p.top_genre,
        (u.created_at at time zone 'UTC')::date joined,
        (select count(*) from public.reader_follows where followed=p.id) followers,
        (select count(*) from public.reader_follows where follower=p.id) following,
        (select count(*) from public.series_comments where author=p.id and not removed) comments,
        (select count(*) from public.chapter_marks where owner=p.id and reward='earned') earned,
        (select count(*) from public.chapter_marks where owner=p.id and marked) marked
      from matches p join auth.users u on u.id=p.id
      order by lower(p.username) limit 20 offset page_number*20
    ), awards as (
      select owner,earned_day from public.chapter_marks where reward='earned'
      and earned_day between today-period_days+1 and today
    ), activity as (
      select earned_day report_date,count(distinct owner) readers,count(*) chapters from awards group by 1
    ), signups as (
      select (created_at at time zone 'UTC')::date report_date,count(*) joined
      from auth.users join public.reader_profiles using(id)
      where created_at >= ((today-period_days+1)::timestamp at time zone 'UTC') group by 1
    ), discussion as (
      select (created_at at time zone 'UTC')::date report_date,count(*) comments
      from public.series_comments where not removed
      and created_at >= ((today-period_days+1)::timestamp at time zone 'UTC') group by 1
    ), daily as (
      select report_date,coalesce(readers,0) readers,coalesce(chapters,0) chapters,
        coalesce(joined,0) joined,coalesce(comments,0) comments
      from (select today-i report_date from generate_series(0,period_days-1) i) dates
      left join activity using(report_date) left join signups using(report_date) left join discussion using(report_date)
    ), genres as (
      select coalesce(nullif(trim(top_genre),''),'Unspecified') genre,count(*) readers
      from public.reader_profiles group by 1 order by 2 desc,1 limit 5
    )
    select jsonb_build_object(
      'total',(select count(*) from public.reader_profiles),
      'matches',(select count(*) from matches),
      'readers',coalesce((select jsonb_agg(directory order by lower(username)) from directory),'[]'),
      'active',(select count(distinct owner) from awards),
      'daily',(select jsonb_agg(daily order by report_date) from daily),
      'genres',coalesce((select jsonb_agg(genres order by readers desc,genre) from genres),'[]'),
      'follows',(select count(*) from public.reader_follows),
      'comments',(select count(*) from public.series_comments where not removed),
      'reactions',(select count(*) from public.comment_reactions r join public.series_comments c on c.id=r.comment_id where not c.removed),
      'marked',(select count(*) from public.chapter_marks where marked)
    )
  );
end $$;

revoke all on function selene_internal.console_reader_metrics(text,integer,text,integer) from public,anon,authenticated;
grant execute on function selene_internal.console_reader_metrics(text,integer,text,integer) to anon;
create function public.console_reader_metrics(credential text, period_days integer, lookup text, page_number integer)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select selene_internal.console_reader_metrics(credential,period_days,lookup,page_number) $$;
revoke all on function public.console_reader_metrics(text,integer,text,integer) from public,anon,authenticated;
grant execute on function public.console_reader_metrics(text,integer,text,integer) to anon;
