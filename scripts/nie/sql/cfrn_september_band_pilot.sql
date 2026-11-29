-- Read-only benchmark for the September clipping geometry on two 1983 tracks.
-- Candidate matches require source review before publication.
with e as materialized (
select ev.id,ev.race_id,ev.race_date,t.track_name,t.slug from public."Events" ev join public."Tracks" t using(track_id)
where ev.race_date between '1983-01-01' and '1983-12-31' and ev.is_published and lower(ev.race_status)='completed' and t.slug in ('slinger-speedway-wi','shawano-speedway-wi')
), n as materialized (
select e.*,min(regexp_replace(regexp_replace(lower(d.driver_name),'[, ]+(jr|sr|ii|iii)[.]?$',''),'^.* +','')) filter(where r.finishing_position=1) winner,
min(regexp_replace(regexp_replace(lower(d.driver_name),'[, ]+(jr|sr|ii|iii)[.]?$',''),'^.* +','')) filter(where r.finishing_position=2) runner
from e join public."Results" r using(race_id) join public."Drivers" d using(driver_id) where r.finishing_position in (1,2)
group by e.id,e.race_id,e.race_date,e.track_name,e.slug having count(*) filter(where r.finishing_position=1)=1 and count(*) filter(where r.finishing_position=2)=1
), pp as materialized (
select p.* from public.newspaper_ocr_search_pages p where p.publication_code='checkered-flag-racing-news' and p.issue_date between '1983-01-01' and '1984-01-14' and p.status='complete' and p.ocr_text ~* 'slinger|shawano' and jsonb_typeof(ocr_json->'line_layout'->'lines')='array'
), bands as materialized (
select p.issue_date,p.page_label,p.storage_path,b.x,string_agg(lower(l->>'t'),' ' order by (l->>'y')::float) body
from pp p cross join (values(0.0),(0.2),(0.4),(0.6)) b(x) cross join lateral jsonb_array_elements(p.ocr_json->'line_layout'->'lines') l
where (l->>'x')::float+(l->>'w')::float/2 between b.x and b.x+.4
group by 1,2,3,4
), matches as (
select n.id,n.track_name,n.race_date,b.issue_date,b.page_label,b.x,
exists (select 1 from public.event_newspaper_clippings c where c.event_id=n.id and c.storage_path=b.storage_path) existing
from n join bands b on b.issue_date between n.race_date and n.race_date+14
where strpos(b.body,split_part(n.slug,'-',1))>0 and n.winner ~ '^[a-z]{4,}$' and n.runner ~ '^[a-z]{4,}$' and n.winner<>n.runner
and b.body ~ ('feature:[^;:]{0,85}[[:<:]]'||n.winner||'[[:>:]][^;:]{0,48};[^;:]{0,72}[[:<:]]'||n.runner||'[[:>:]]')
)
select track_name,count(distinct(id,issue_date,page_label)) candidate_links,count(distinct(id,issue_date,page_label)) filter(where existing) existing_links from matches group by 1;
