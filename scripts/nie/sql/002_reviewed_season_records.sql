-- Season records can be added from a reviewed source when the division,
-- season, and driver are all resolved and the destination is empty.
create or replace function public.nie_apply_reviewed_season_record(p_fact bigint,p_review_note text)
returns jsonb language plpgsql set search_path = ''
as $$
declare
  q nie.local_comparison%rowtype;
  applied jsonb;
  rec bigint;
  target text;
  source_label text;
begin
  if length(btrim(coalesce(p_review_note,''))) not between 20 and 1000 then
    raise exception 'Record the source verification and reason for the change';
  end if;
  lock table public."TrackChampions", public."TrackStandings" in share row exclusive mode;
  select * into strict q from nie.local_comparison where fact_id=p_fact;
  if q.kind not in ('standing','championship') or q.comparison<>'missing'
    or q.season_year is null or not exists (
      select 1 from public.newspaper_ocr_search_pages src
      where src.storage_path=q.storage_path and src.publication_code=q.publication_code
        and src.issue_date=q.issue_date and src.status='complete' and md5(src.ocr_text)=q.ocr_hash
    ) then raise exception 'Season record is no longer eligible'; end if;
  source_label := concat(q.publication_code,' ',q.issue_date,' ',q.page_label);
  if q.kind='standing' and q.points is not null then
    target := 'TrackStandings';
    insert into public."TrackStandings" as x
      (track_id, year, class_id, finishing_position, driver_id, driver_name, points,
       is_final, source_label, source_system, source_group_key, source_division_name, notes)
    select q.track_id,q.season_year,q.class_id,q.position,q.driver_id,d.driver_name,q.points::text,
      true,source_label,'newspaper',concat('nie-',q.track_id,'-',q.season_year,'-',q.class_id),
      q.division_name,p_review_note
    from public."Drivers" d where d.driver_id=q.driver_id and d.is_published
    returning to_jsonb(x) into strict applied;
  elsif q.kind='championship' and q.position=1 then
    if exists(select 1 from public."TrackStandings" s where s.track_id=q.track_id
      and s.class_id=q.class_id and s.year=q.season_year and s.is_final is distinct from false
      and s.finishing_position=1 and s.driver_id is distinct from q.driver_id)
      then raise exception 'Champion conflicts with existing final standings'; end if;
    target := 'TrackChampions';
    insert into public."TrackChampions" as x (track_id,year,class_id,driver_id,notes)
    values(q.track_id,q.season_year,q.class_id,q.driver_id,concat(source_label,' — ',p_review_note))
    returning to_jsonb(x) into applied;
  else
    raise exception 'Season record is missing required source data';
  end if;
  insert into nie.reconciliation(fact_id,status,museum_track_id,museum_driver_id,notes)
    values(p_fact,'applied',q.track_id,q.driver_id,p_review_note)
    on conflict(fact_id) do update set status='applied',notes=excluded.notes
      where nie.reconciliation.status<>'applied'
    returning id into rec;
  if rec is null then raise exception 'Fact has already been applied'; end if;
  insert into nie.change_log(reconciliation_id,target_table,target_key,before_data,after_data)
    values(rec,target,jsonb_build_object('id',applied->'id'),null,applied);
  return applied;
end
$$;
revoke all on function public.nie_apply_reviewed_season_record(bigint,text) from public,anon,authenticated;
grant execute on function public.nie_apply_reviewed_season_record(bigint,text) to service_role;
