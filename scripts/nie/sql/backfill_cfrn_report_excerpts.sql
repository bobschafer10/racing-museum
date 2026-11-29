-- Run one CFRN issue year at a time with psql -v year=1983.
-- Adds evidence-linked excerpts for existing completed events.
with pages as materialized (
 select id,issue_date,page_label,storage_path,ocr_json from public.newspaper_ocr_search_pages
 where publication_code='checkered-flag-racing-news' and status='complete' and issue_date>=make_date((:'year'::integer),1,1) and issue_date<make_date((:'year'::integer)+1,1,1)
 and jsonb_typeof(ocr_json->'line_layout'->'lines')='array'
), datelines as materialized (
 select p.id,p.issue_date,p.page_label,p.storage_path,p.ocr_json,b->>'t' dateline,(b->>'x')::float x,(b->>'y')::float y
 from pages p cross join lateral jsonb_array_elements(p.ocr_json->'line_layout'->'lines') b
 where b->>'t' ~* '^[^0-9]{3,35},[ ]*[a-z]{2}[., ]+[^0-9]{3,10}[ ]+[0-9]{1,2}[ ]*[-–—]'
), context as materialized (
 select a.*, k.body,k.bottom,k.right_edge
 from datelines a cross join lateral (
 select string_agg(l->>'t',' ' order by (l->>'y')::float,(l->>'x')::float) body,
 max((l->>'y')::float+(l->>'h')::float) bottom,max((l->>'x')::float+(l->>'w')::float) right_edge
 from jsonb_array_elements(a.ocr_json->'line_layout'->'lines') l
 where (l->>'x')::float between a.x-.027 and a.x+.28 and (l->>'x')::float+(l->>'w')::float<=a.x+.34
 and (l->>'y')::float>=a.y-.002 and (l->>'y')::float<least(a.y+.49,coalesce((select min(d.y) from datelines d where d.id=a.id and abs(d.x-a.x)<.045 and d.y>a.y+.012),1.0))
 ) k where k.body ilike '%feature:%'
), races as materialized (
 select e.id,e.race_date,e.track_id,t.track_name,t.city,t.slug,c.name division,
 min(regexp_replace(regexp_replace(lower(d.driver_name),'[, ]+(jr|sr|ii|iii)[.]?$',''),'^.* +','')) filter(where r.finishing_position=1) winner,
 min(regexp_replace(regexp_replace(lower(d.driver_name),'[, ]+(jr|sr|ii|iii)[.]?$',''),'^.* +','')) filter(where r.finishing_position=2) runner
 from public."Events" e join public."Tracks" t using(track_id) join public."Classes" c on c.id=e.class_id
 join public."Results" r on r.race_id=e.race_id and r.finishing_position in (1,2) join public."Drivers" d using(driver_id)
 where e.race_date between make_date((:'year'::integer),1,1)-14 and make_date((:'year'::integer),12,31) and e.is_published and lower(e.race_status)='completed'
 group by e.id,t.track_name,t.city,t.slug,c.name
 having count(*) filter(where r.finishing_position=1)=1 and count(*) filter(where r.finishing_position=2)=1
), matches as materialized (
 select r.id event_id,a.id source_id,a.issue_date,a.page_label,a.storage_path,r.track_name,r.division,r.race_date,a.dateline,
 greatest(0,a.x-.029) x,greatest(0,a.y-.045) y,least(1,a.right_edge+.005) right_edge,least(1,a.bottom+.005) bottom
 from context a join races r on r.race_date between a.issue_date-14 and a.issue_date
 and length(r.city)>2 and strpos(lower(a.dateline),lower(r.city))>0
 and lower(a.dateline) ~ ('[, .]'||lower(to_char(r.race_date,'Mon'))||'[a-z.]*[ ]+0?'||extract(day from r.race_date)::integer||'[ ]*[-–—]')
 where (strpos(lower(left(a.body,450)),lower(r.track_name))>0 or exists(select 1 from public.track_aliases ta where ta.track_slug=r.slug and ta.is_published and length(ta.alias_name)>6 and coalesce(ta.start_year,(:'year'::integer))<=(:'year'::integer) and coalesce(ta.end_year,(:'year'::integer))>=(:'year'::integer) and strpos(lower(left(a.body,450)),lower(ta.alias_name))>0))
 and r.winner ~ '^[a-z]{4,}$' and r.runner ~ '^[a-z]{4,}$' and r.winner<>r.runner
 and lower(a.body) ~ ('feature:[^;:.]{0,80}[[:<:]]'||r.winner||'[[:>:]][^;:.]{0,45};[^;:.]{0,70}[[:<:]]'||r.runner||'[[:>:]]')
 and a.right_edge-a.x between .13 and .34 and a.bottom-a.y between .08 and .51
), unique_matches as (
 select *,count(*) over(partition by event_id,source_id) alternatives from matches
)
, inserted as (
insert into public.event_newspaper_clippings(event_id,publication_code,publication_name,issue_date,page_label,storage_path,headline,crop_x,crop_y,crop_w,crop_h,display_order)
select u.event_id,'checkered-flag-racing-news','Checkered Flag Racing News',u.issue_date,u.page_label,u.storage_path,
 u.track_name||' — '||to_char(u.race_date,'YYYY-MM-DD')||' race report excerpt',u.x,u.y,u.right_edge-u.x,u.bottom-u.y,0
from unique_matches u
where u.alternatives=1 and not exists(select 1 from public.event_newspaper_clippings c where c.event_id=u.event_id and c.publication_code='checkered-flag-racing-news' and c.storage_path=u.storage_path)
returning event_id,storage_path,crop_x,crop_y,crop_w,crop_h)
select count(*) links,count(distinct (storage_path,crop_x,crop_y,crop_w,crop_h)) regions from inserted;
