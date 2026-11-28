create index if not exists nie_drivers_published_name_key on public."Drivers" (nie.name_key(driver_name)) where is_published;
create index if not exists nie_driver_alias_source_key on public.driver_aliases (nie.name_key(source_driver_name));

create or replace function public.nie_local_report(p_publication text,p_year integer,p_track text,p_after bigint default 0)
returns setof jsonb language sql stable set search_path = ''
as $$
  with track_names as materialized (
    select nie.name_key(t.track_name) as key from public."Tracks" t where t.slug=p_track and t.is_published
    union
    select nie.name_key(a.alias_name) from public.track_aliases a where a.track_slug=p_track and a.is_published
      and coalesce(a.start_year,p_year)<=p_year and coalesce(a.end_year,p_year)>=p_year
  ), scoped_facts as materialized (
    select f.id from nie.jobs j join nie.pages p on p.job_id=j.id and p.status='complete'
    join nie.articles a on a.page_id=p.id join nie.facts f on f.article_id=a.id
    where j.publication_code=p_publication and j.year=p_year and j.extractor_version='local-v4'
      and f.id>p_after and nie.name_key(f.track_name) in (select key from track_names)
      and exists (select 1 from public.newspaper_ocr_search_pages src
        where src.storage_path=p.storage_path and src.publication_code=p.publication_code
          and src.issue_date=p.issue_date and src.status='complete' and md5(src.ocr_text)=p.ocr_hash)
  )
  select to_jsonb(q) - 'ocr_hash' from scoped_facts f
  cross join lateral (
    select * from nie.local_comparison cmp where cmp.fact_id=f.id and cmp.track_slug=p_track offset 0
  ) q
  order by f.id limit 100
$$;
