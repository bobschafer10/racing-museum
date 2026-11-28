create table if not exists nie.queue_track_corrections (
  page_id bigint not null,
  block_no integer not null,
  rejected_track_slug text not null,
  source_track_name text not null,
  evidence text not null,
  primary key(page_id,block_no,rejected_track_slug)
);
grant select on nie.queue_track_corrections to service_role;
insert into nie.queue_track_corrections
select p.id,f.block_no,'dells-motor-speedway-wi','New Smyrna Speedway, Florida','Page 6 heading: NEW SMYRNA (CONTINUED)'
from nie.pages p join nie.feature_list_blocks f on f.page_id=p.id
where p.publication_code='checkered-flag-racing-news' and p.issue_date='1982-03-03'
  and p.storage_path='newspapers/checkered-flag-racing-news/1982-03-03/006.jpg'
  and f.block_no between 1 and 4
on conflict do nothing;
create or replace function public.nie_audit_queue(p_track text default null,p_year integer default null,p_limit integer default 100,p_offset integer default 0)
returns setof nie.audit_review_queue
language sql stable set search_path = ''
as $$
with selected_pages as materialized (
  select p.id,p.issue_date,p.publication_code,p.page_label,p.storage_path,min(m.track_slug) track_slug
  from nie.pages p join nie.page_track_mentions m on m.page_id=p.id
  where p_year is null or extract(year from p.issue_date)=p_year
  group by p.id
  having count(distinct m.track_slug)=1 and (p_track is null or min(m.track_slug)=p_track)
), candidates as materialized (
  select p.*,i.block_no,i.proposed_position,i.raw_name,i.suggested_driver_id, f.evidence
  from selected_pages p join nie.combined_feature_identities_v3 i on i.page_id=p.id and i.identity_options=1
  join nie.feature_list_blocks f on f.page_id=i.page_id and f.block_no=i.block_no
  where not exists (select 1 from nie.queue_track_corrections c
    where c.page_id=p.id and c.block_no=i.block_no and c.rejected_track_slug=p.track_slug)
  order by p.issue_date,p.id,i.block_no,i.proposed_position
  limit least(greatest(p_limit,1),1000) offset greatest(p_offset,0)
)
select p.id,p.block_no,p.proposed_position,p.raw_name,p.suggested_driver_id,p.track_slug,p.issue_date,
  r.matching_events,r.candidate_event_id,p.publication_code,p.page_label,p.storage_path,p.evidence,
  case when r.matching_events=1 then 'possible_existing' when r.matching_events>1 then 'ambiguous_event' else 'unresolved' end
from candidates p
cross join lateral (
  select count(distinct v.event_id) as matching_events,min(v.event_id) as candidate_event_id
  from public.results_canonical_view v
  where v.track_slug=p.track_slug and v.driver_id=p.suggested_driver_id and v.finishing_position=p.proposed_position
    and v.race_date between p.issue_date-14 and p.issue_date
) r
order by p.issue_date,p.id,p.block_no,p.proposed_position
$$;
