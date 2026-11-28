-- Newspaper OCR remains in the existing archive. The RPCs are restricted to
-- the server role. OCR extraction itself can only write private NIE tables.
create or replace function public.nie_layout_pages(
  p_publication text, p_year integer, p_track text, p_after bigint default 0
)
returns table(id bigint, issue_date date, page_label text, storage_path text, ocr_text text, line_layout jsonb, track_names text[], ocr_hash text)
language sql stable set search_path = ''
as $$
  with names as (
    select t.track_name as name from public."Tracks" t where t.slug = p_track
    union
    select a.alias_name from public.track_aliases a where a.track_slug = p_track
      and a.is_published and coalesce(a.start_year,p_year) <= p_year and coalesce(a.end_year,p_year) >= p_year
  )
  select p.id, p.issue_date, p.page_label, p.storage_path, p.ocr_text, p.ocr_json->'line_layout'->'lines',
    array(
      select distinct n.name from (
        select t.track_name name from public."Tracks" t where t.is_published
        union all
        select a.alias_name from public.track_aliases a where a.is_published
          and coalesce(a.start_year,p_year)<=p_year and coalesce(a.end_year,p_year)>=p_year
      ) n where length(n.name)>=5 and strpos(lower(p.ocr_text),lower(n.name))>0
      order by n.name
    ), md5(p.ocr_text)
  from public.newspaper_ocr_search_pages p
  where p.publication_code = p_publication and p.issue_date >= make_date(p_year,1,1)
    and p.issue_date < make_date(p_year+1,1,1) and p.id > p_after
    and p.status = 'complete' and length(p.ocr_text) between 1 and 100000
    and exists (select 1 from names n where strpos(lower(p.ocr_text),lower(n.name)) > 0)
  order by p.id limit 12
$$;

create or replace function public.nie_store_local_page(p_source bigint, p_hash text, p_output jsonb)
returns bigint language plpgsql set search_path = ''
as $$
declare
  src public.newspaper_ocr_search_pages%rowtype;
  job bigint;
  pid bigint;
  attempt integer;
  a jsonb;
  f jsonb;
begin
  select * into strict src from public.newspaper_ocr_search_pages
    where id=p_source and md5(ocr_text)=p_hash and status='complete' and length(ocr_text) between 1 and 100000;
  if jsonb_typeof(p_output->'articles') is distinct from 'array' or
      jsonb_array_length(p_output->'articles') > 500 then
    raise exception 'Invalid extraction';
  end if;
  for a in select value from jsonb_array_elements(p_output->'articles') loop
    if nullif(a->>'evidence','') is null or strpos(src.ocr_text,a->>'evidence')=0 or
        jsonb_typeof(a->'facts') is distinct from 'array' then
      raise exception 'Article evidence does not match archive';
    end if;
    for f in select value from jsonb_array_elements(a->'facts') loop
      if nullif(f->>'evidence','') is null or strpos(a->>'evidence',f->>'evidence')=0 then
        raise exception 'Fact evidence does not match article';
      end if;
    end loop;
  end loop;
  insert into nie.jobs(publication_code,year,extractor_version)
    values(src.publication_code,extract(year from src.issue_date)::integer,'local-v4')
    on conflict do nothing;
  select j.id into strict job from nie.jobs j where j.publication_code=src.publication_code
    and j.year=extract(year from src.issue_date)::integer and j.extractor_version='local-v4';
  insert into nie.pages(job_id,publication_code,issue_date,page_label,storage_path,ocr_hash)
    values(job,src.publication_code,src.issue_date,src.page_label,src.storage_path,md5(src.ocr_text))
    on conflict do nothing;
  select id into strict pid from nie.pages where job_id=job and storage_path=src.storage_path and ocr_hash=md5(src.ocr_text) for update;
  update nie.pages set status='running',attempts=attempts+1,lease_until=now()+interval '10 minutes'
    where id=pid and status='pending' returning attempts into attempt;
  if found then perform public.nie_finish_page(pid,attempt,p_output); end if;
  return pid;
end
$$;

create or replace function nie.name_key(p_name text)
returns text language sql immutable strict set search_path = ''
as $$ select regexp_replace(lower(p_name),'[^[:alnum:]]','','g') $$;

create or replace view nie.local_comparison as
select f.id fact_id, p.publication_code, p.issue_date, p.page_label, p.storage_path, p.ocr_hash,
  t.slug track_slug, f.kind, f.race_date, f.season_year, f.division_name, f.driver_name,
  f.position, f.points, a.evidence, d.driver_id, t.track_id, c.class_id,
  e.race_id, r.result_id, r.current_position,
  case
    when d.driver_id is null or t.track_id is null or c.class_id is null then 'review'
    when f.kind='result' and e.race_id is null then 'review'
    when f.kind='result' and r.exact=1 and r.occupied=1 then 'matched'
    when f.kind='result' and r.occupied=0 then 'missing'
    when f.kind='result' then 'conflict'
    when f.season_year is null then 'review'
    when f.kind='standing' and s.exact=1 and s.occupied=1 then 'matched'
    when f.kind='standing' and s.occupied=0 then 'missing'
    when f.kind='standing' then 'conflict'
    when f.kind='championship' and ch.exact=1 and ch.occupied=1 then 'matched'
    when f.kind='championship' and ch.occupied=0 then 'missing'
    when f.kind='championship' then 'conflict'
    else 'review'
  end comparison
from nie.facts f
join nie.articles a on a.id=f.article_id
join nie.pages p on p.id=a.page_id and p.status='complete'
join nie.jobs j on j.id=p.job_id and j.extractor_version='local-v4'
left join lateral (
  select min(x.track_id) track_id,min(x.slug) slug from public."Tracks" x
  where x.is_published and (
    nie.name_key(x.track_name)=nie.name_key(f.track_name) or exists (
      select 1 from public.track_aliases ta
      where ta.track_slug=x.slug and ta.is_published
        and nie.name_key(ta.alias_name)=nie.name_key(f.track_name)
        and coalesce(ta.start_year,j.year)<=j.year and coalesce(ta.end_year,j.year)>=j.year
    )
  ) having count(distinct x.track_id)=1
) t on true
left join lateral (
  select min(x.driver_id) driver_id from (
    select dd.driver_id from public."Drivers" dd
      where dd.is_published and nie.name_key(dd.driver_name)=nie.name_key(f.driver_name)
    union
    select da.museum_driver_id from public.driver_aliases da
      join public."Drivers" dd on dd.driver_id=da.museum_driver_id and dd.is_published
      where nie.name_key(da.source_driver_name)=nie.name_key(f.driver_name)
  ) x having count(*)=1
) d on true
left join lateral (
  select min(x.id) class_id from public."Classes" x where x.is_published and
    nie.name_key(x.name)=case nie.name_key(f.division_name)
      when 'sportsmen' then 'sportsman' when 'figure8' then 'figureeight'
      when 'latemodels' then 'latemodel'
      when 'ministocks' then 'ministock' else nie.name_key(f.division_name) end
    having count(*)=1
) c on true
left join lateral (
  select min(ev.race_id) filter(where ev.is_published and lower(ev.race_status)='completed') race_id
  from public."Events" ev
  where f.kind='result' and ev.track_id=t.track_id and ev.class_id=c.class_id and ev.race_date=f.race_date
  having count(*)=1
) e on true
left join lateral (
  select count(*) occupied,count(*) filter(where x.driver_id=d.driver_id and x.finishing_position=f.position) exact,
    min(x.id) filter(where x.driver_id=d.driver_id) result_id,
    min(x.finishing_position) filter(where x.driver_id=d.driver_id) current_position
  from public."Results" x
  where x.race_id=e.race_id and (x.driver_id=d.driver_id or x.finishing_position=f.position)
) r on true
left join lateral (
  select count(*) occupied,count(*) filter(where x.driver_id=d.driver_id and x.finishing_position=f.position and x.points=f.points::text) exact
  from public."TrackStandings" x
  where f.kind='standing' and x.track_id=t.track_id and x.class_id=c.class_id and x.year=f.season_year
    and x.is_final is distinct from false
    and (x.driver_id=d.driver_id or x.finishing_position=f.position or nie.name_key(x.driver_name)=nie.name_key(f.driver_name))
) s on true
left join lateral (
  select count(*) occupied,count(*) filter(where x.driver_id=d.driver_id) exact
  from public."TrackChampions" x where f.kind='championship' and x.track_id=t.track_id
    and x.class_id=c.class_id and x.year=f.season_year
) ch on true;

create or replace function public.nie_local_report(p_publication text,p_year integer,p_track text,p_after bigint default 0)
returns setof jsonb language sql stable set search_path = ''
as $$
  select to_jsonb(q) - 'ocr_hash' from nie.local_comparison q
  where q.publication_code=p_publication and q.issue_date>=make_date(p_year,1,1)
    and q.issue_date<make_date(p_year+1,1,1) and q.track_slug=p_track and q.fact_id>p_after
    and exists(select 1 from public.newspaper_ocr_search_pages src
      where src.storage_path=q.storage_path and src.publication_code=q.publication_code
        and src.issue_date=q.issue_date and src.status='complete' and md5(src.ocr_text)=q.ocr_hash)
  order by q.fact_id limit 100
$$;

revoke all on function public.nie_layout_pages(text,integer,text,bigint),
  public.nie_store_local_page(bigint,text,jsonb),public.nie_local_report(text,integer,text,bigint)
  from public,anon,authenticated;
grant execute on function public.nie_layout_pages(text,integer,text,bigint),
  public.nie_store_local_page(bigint,text,jsonb),public.nie_local_report(text,integer,text,bigint) to service_role;
grant select on nie.local_comparison to service_role;

create or replace function public.nie_apply_reviewed_result(
  p_fact bigint,p_expected_result bigint,p_expected_position integer,p_review_note text
)
returns jsonb language plpgsql set search_path = ''
as $$
declare
  q nie.local_comparison%rowtype;
  prior public."Results"%rowtype;
  applied public."Results"%rowtype;
  rec bigint;
begin
  if length(btrim(coalesce(p_review_note,''))) not between 20 and 1000 then
    raise exception 'Record the source verification and reason for the change';
  end if;
  -- Serialize this short transaction with other result writes, including
  -- imports that do not call NIE. Hold event identities stable as well.
  lock table public."Events" in share mode;
  lock table public."Results" in share row exclusive mode;
  select * into strict q from nie.local_comparison where fact_id=p_fact;
  if q.kind<>'result' or q.comparison not in ('missing','conflict') or q.race_id is null
    or q.driver_id is null or not exists (
      select 1 from public.newspaper_ocr_search_pages src
      where src.storage_path=q.storage_path and src.publication_code=q.publication_code
        and src.issue_date=q.issue_date and src.status='complete' and md5(src.ocr_text)=q.ocr_hash
    ) then raise exception 'Result is no longer eligible'; end if;
  if q.result_id is distinct from p_expected_result or q.current_position is distinct from p_expected_position
    then raise exception 'Museum result changed since review'; end if;
  if exists(select 1 from public."Results" x where x.race_id=q.race_id and x.finishing_position=q.position)
    or (select count(*) from public."Results" x where x.race_id=q.race_id and x.driver_id=q.driver_id)>1
    then raise exception 'Position already occupied or museum result is duplicated'; end if;

  insert into nie.reconciliation(fact_id,status,museum_track_id,museum_driver_id,museum_race_id,notes)
    values(p_fact,'applied',q.track_id,q.driver_id,q.race_id,p_review_note)
    on conflict(fact_id) do update set status='applied',notes=excluded.notes
      where nie.reconciliation.status<>'applied'
    returning id into rec;
  if rec is null then raise exception 'Fact has already been applied'; end if;
  if p_expected_result is null then
    insert into public."Results"(race_id,driver_id,finishing_position)
      values(q.race_id,q.driver_id,q.position) returning * into applied;
  else
    select * into strict prior from public."Results" where id=p_expected_result;
    update public."Results" set finishing_position=q.position where id=prior.id returning * into applied;
  end if;
  insert into nie.change_log(reconciliation_id,target_table,target_key,before_data,after_data)
    values(rec,'Results',jsonb_build_object('id',applied.id),
      case when prior.id is not null then to_jsonb(prior) end,to_jsonb(applied));
  return to_jsonb(applied);
end
$$;
revoke all on function public.nie_apply_reviewed_result(bigint,bigint,integer,text) from public,anon,authenticated;
grant execute on function public.nie_apply_reviewed_result(bigint,bigint,integer,text) to service_role;

create or replace function public.nie_store_local_batch(p_pages jsonb)
returns integer language plpgsql set search_path = ''
as $$
declare
  page jsonb;
  stored integer := 0;
begin
  if jsonb_typeof(p_pages) is distinct from 'array' or jsonb_array_length(p_pages)>12 then
    raise exception 'Invalid extraction batch';
  end if;
  for page in select value from jsonb_array_elements(p_pages)
    order by (value->>'source')::bigint loop
    perform public.nie_store_local_page((page->>'source')::bigint,page->>'hash',page->'output');
    stored := stored+1;
  end loop;
  return stored;
end
$$;
revoke all on function public.nie_store_local_batch(jsonb) from public,anon,authenticated;
grant execute on function public.nie_store_local_batch(jsonb) to service_role;
