import type { Metadata } from 'next'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { getPhotoUrl } from '@/lib/photos'
import archive from '@/data/rooms/mars-newspaper-sources.json'
import styles from './room.module.css'

export const dynamic = 'force-dynamic'
export const revalidate = 0
export const metadata: Metadata = {
  title: 'MARS Late Model Series | Room 004 | Upper Midwest Auto Racing Museum',
  description: 'The independent spirit of Midwest racing: Gary Vercauteren, the asphalt Midwest All-Star Racing Series, its champions, original newspaper stories, and race results from 1999–2005.',
  alternates: { canonical: 'https://www.uppermidwestautoracingmuseum.org/rooms/mars-late-model-series' },
}

const SERIES = '/series/mars-late-model-series'
const HERO = getPhotoUrl('photos/master/wisconsin-international-raceway/2003/wisconsin-international-raceway_2003_jeff-vanoudenhoven_corey-juelich_photo_112.jpg')
const YEARS = [1999, 2000, 2001, 2002, 2003, 2004, 2005]
const CHAMPIONS = ['Lowell Bennett','Lowell Bennett','Todd Kluever','Terry Baldry','Jeff Van Oudenhoven','Jeff Van Oudenhoven','Jeff Van Oudenhoven']
const CHAMPION_SLUGS = ['lowell-bennett','lowell-bennett','todd-kluever','terry-baldry','jeff-vanoudenhoven','jeff-vanoudenhoven','jeff-vanoudenhoven']
type PageRef = {publication:string;date:string;page:number}
type Story = (typeof archive.curated)[number]
type Season = {id:number;year:number;champion_name:string|null;races:number|null}
type Race = {id:number;season_id:number;race_number:number;race_date:string;track_name:string;winner_name:string|null;track_slug:string|null}
const publicationName = (p:PageRef) => p.publication === 'midwest-racing-news' ? 'Midwest Racing News' : 'Checkered Flag Racing News'
const sourceHref = (p:PageRef) => '/media/newspapers/' + p.publication + '/' + p.date + '?sourcePage=' + p.page + '&q=MARS'
const imageHref = (p:PageRef) => 'https://newspapers.uppermidwestautoracingmuseum.org/newspapers/' + p.publication + '/' + p.date + '/' + String(p.page).padStart(3,'0') + '.jpg'
const storyKey = (p:PageRef) => p.publication + '/' + p.date + '/' + p.page

function SourceCard({story}:{story:Story}) {
  return <Link className={styles.artifact} href={sourceHref(story)}>
    <img src={imageHref(story)} alt={publicationName(story) + ', ' + story.date + ', page ' + story.page + ': original newspaper scan'} loading="lazy" decoding="async" />
    <div><small>{publicationName(story)} · {story.date} · p. {story.page}</small><h3>{story.title}</h3><p>{story.note}</p><span>Open original page →</span></div>
  </Link>
}
function SourceRow({story}:{story:Story}) {
  return <li><Link href={sourceHref(story)}><strong>{story.title}</strong><span>{publicationName(story)} · {story.date} · p. {story.page}</span><p>{story.note}</p></Link></li>
}

export default async function MarsRoom() {
  const [seasonRes, raceRes] = await Promise.all([
    supabase.from('SeriesSeasons').select('id,year,champion_name,races').eq('series_id',16).order('year',{ascending:true}),
    supabase.from('SeriesEvents').select('id,season_id,race_number,race_date,track_name,winner_name,track_slug').eq('series_id',16).order('race_number',{ascending:true}),
  ])
  const seasons = (seasonRes.data || []) as Season[]
  const races = (raceRes.data || []) as Race[]
  const complete = !seasonRes.error && !raceRes.error && seasons.length === 7
  const raceIds = races.map(r => r.id)
  const counts = raceIds.length ? await supabase.from('SeriesEventResults').select('id',{count:'exact',head:true}).in('series_event_id',raceIds).eq('result_section','feature').not('finishing_position','is',null) : null
  const byTrack = new Map<string,number>()
  const winners = new Map<string,number>()
  for (const r of races) {
    byTrack.set(r.track_name,(byTrack.get(r.track_name)||0)+1)
    if (r.winner_name) winners.set(r.winner_name,(winners.get(r.winner_name)||0)+1)
  }
  const tracks = [...byTrack].sort((a,b)=>b[1]-a[1])
  const leaders = [...winners].sort((a,b)=>b[1]-a[1]).slice(0,8)
  const featured = ['1998-04-15/2','1999-04-08/6','1999-08-05/14','2000-10-05/18','2004-09-01/3','2005-10-19/5'].map(k=>archive.curated.find(s=>s.date+'/'+s.page===k)).filter((s):s is Story=>!!s)
  const pressYears = [...new Set(archive.candidatePages.map(p=>p.date.slice(0,4)))].sort()
  return <main className={styles.room}>
    <header className={styles.hero}>
      <div className={styles.heroCopy}>
        <Link href="/rooms" className={styles.back}>← Museum Rooms</Link>
        <p className={styles.kicker}>ROOM 004 · 1999–2005</p>
        <h1>MARS <span>Late Model Series</span></h1>
        <p className={styles.deck}>The independent spirit of Midwest racing</p>
        <p>At a turning point for asphalt short-track racing, Gary Vercauteren built a touring series that gave local late model competitors a way to race beyond their home speedways.</p>
        <div className={styles.actions}><a href="#the-story">Discover the story →</a><Link href={SERIES}>Explore series results →</Link></div>
      </div>
      <figure className={styles.heroPhoto}>
        <img src={HERO} alt="Jeff Van Oudenhoven’s 2003 late model at Wisconsin International Raceway" />
        <figcaption>Jeff Van Oudenhoven · Wisconsin International Raceway · 2003<br/>Photo: Corey Juelich, museum collection</figcaption>
      </figure>
    </header>
    <nav className={styles.nav} aria-label="Room 004 sections"><a href="#the-story">Origins</a><a href="#the-vision">Gary’s vision</a><a href="#champions">Champions</a><a href="#the-circuit">The circuit</a><a href="#the-press">Racing press</a><a href="#legacy">Legacy</a></nav>
    <div className={styles.content}>
      <div className={styles.stats}>
        <div><strong>7</strong><span>Seasons · 1999–2005</span></div>
        {complete && <div><strong>{races.length}</strong><span>Detailed feature records</span></div>}
        {counts?.count != null && <div><strong>{counts.count.toLocaleString('en-US')}</strong><span>Recorded feature finishers</span></div>}
        <div><strong>{archive.curated.length}</strong><span>Curated newspaper pages</span></div>
      </div>
      <section id="the-story" className={styles.section}>
        <p className={styles.kicker}>1998 · A turning point</p><h2>A new place for the Midwest stars</h2>
        <div className={styles.two}><div>
          <p>ARTGO had been a cornerstone of regional asphalt late model racing since 1975. Its transition to NASCAR sanctioning in 1998 did not end the tour; the former ARTGO series continued as the NASCAR Midwest circuit. But it changed the landscape in which independent tracks and weekly late model racers competed.</p>
          <p>The first MARS announcements appeared in April 1998, a year before the inaugural season. Checkered Flag Racing News explicitly described the planned series as a stepping stone from Mid-American cars, trucks and weekly late model competition toward the former ARTGO and ASA tours. It was a new rung, not a direct organizational successor.</p>
          <p>Gary and Pete Vercauteren already had longstanding ties to the regional racing press, Wisconsin International Raceway and the Mid-American Stock Car Series. Gary brought that background to a new opportunity for asphalt super late models.</p>
          <Link href="/rooms/media-member-of-the-month/vercauteren-brothers">Visit Room 002: The Vercauteren Brothers →</Link>
        </div><SourceCard story={archive.curated[0]}/></div>
      </section>
      <section id="the-vision" className={styles.section}>
        <p className={styles.kicker}>In his own words · April 8, 1999</p><h2>Gary Vercauteren’s vision</h2>
        <div className={styles.two}><div>
          <blockquote className={styles.quote}>“the top rung of semi-professional stock car racing”<cite>Gary Vercauteren · Midwest Racing News, April 8, 1999, p. 6</cite></blockquote>
          <p>Gary’s own article explains why MARS was formed: to give weekly racers an organized tour at lower cost than ASA or NASCAR, and to help them develop before taking the next step. In the fall of 1998, officials discussed keeping existing late models eligible and reconciling differences in rules, engines and weights. Former ARTGO and ASA champion Dave Watson became competition director ahead of the first season.</p>
          <p>At Golden Sands on August 1, 1999, Gary rented the facility himself for the All-Star 100. The newspaper recorded a strong turnout and an exciting finish as Wayne Breitenfeldt came from 19th to win. The event illustrates how the promoter’s idea worked in practice.</p>
          <Link href={SERIES+'/1999/7'}>Read the recovered Golden Sands feature results →</Link>
        </div><SourceCard story={archive.curated[6]}/></div>
      </section>
      <section id="champions" className={styles.section}>
        <p className={styles.kicker}>The championship roll</p><h2>Seven seasons, four champions</h2>
        <div className={styles.champions}>{YEARS.map((year,i)=>{
          const s = seasons.find(v=>v.year===year)
          return <article key={year}><span>{year}</span><Link href={'/drivers/'+CHAMPION_SLUGS[i]}><h3>{s?.champion_name || CHAMPIONS[i]}</h3></Link><Link href={SERIES+'/'+year}>{s?.races != null ? s.races + ' recorded features · ' : ''}Results & standings →</Link></article>
        })}</div>
        {complete && <p className={styles.note}>Counts are from the detailed series archive, not a claim of a fully reconciled historical schedule. One winner-only 2002 Milwaukee entry remains under review.</p>}
        {leaders.length>0 && <><h3 className={styles.subheading}>Leading recorded feature winners</h3><div className={styles.bars}>{leaders.map(([name,count])=><div key={name} className={styles.barRow}><span>{name}</span><div className={styles.barTrack}><b style={{width:(count/leaders[0][1]*100)+'%'}}/></div><strong>{count}</strong></div>)}</div></>}
        <p className={styles.note}>Race and win counts reflect the museum’s working series records; original race reports are used to resolve outstanding dates and finish orders.</p>
      </section>
      <section id="the-circuit" className={styles.section}>
        <p className={styles.kicker}>The raceways</p><h2>From the local short track to the Milwaukee Mile</h2>
        <div className={styles.two}><div><p>Wisconsin International Raceway formed the heart of the early tour. The Red, White and Blue program accommodated twin features, while MARS also took racers to familiar and new tracks in Wisconsin, Michigan, Illinois, Minnesota, Iowa and Missouri.</p>
        <p>Some programs included multiple points-paying features. The original race reports, rather than the number of race dates, determine how the museum counts them. The 1999 Chicago Motor Speedway race was cancelled before a full-distance finish and is not counted as a completed race.</p></div>
        <div className={styles.trackList}>{tracks.map(([name,count])=><div key={name}><span>{name}</span><strong>{count}</strong></div>)}</div></div>
        {complete && <div className={styles.seasons}>{YEARS.map(year=>{
          const s=seasons.find(v=>v.year===year); const list=races.filter(r=>r.season_id===s?.id)
          return <details key={year}><summary>{year} season <span>{list.length} recorded features</span></summary><div className={styles.tableWrap}><table><thead><tr><th>Date</th><th>Speedway</th><th>Winner</th><th>Results</th></tr></thead><tbody>{list.map(r=><tr key={r.id}><td>{r.race_date}</td><td>{r.track_slug ? <Link href={'/tracks/'+r.track_slug}>{r.track_name}</Link>:r.track_name}</td><td>{r.winner_name||'Under review'}</td><td><Link href={SERIES+'/'+year+'/'+r.race_number}>Feature {r.race_number} →</Link></td></tr>)}</tbody></table></div></details>
        })}</div>}
      </section>
      <section id="the-press" className={styles.section}>
        <p className={styles.kicker}>From the museum’s own collection</p><h2>The racing press remembers</h2>
        <p>Midwest Racing News and Checkered Flag Racing News captured the series from its earliest announcement to its final standings. These pages are original archival scans; open each page to read the historical report, photographs and results in context.</p>
        <div className={styles.artifacts}>{featured.map(story=><SourceCard key={storyKey(story)} story={story}/>)}</div>
        <h3 className={styles.subheading}>Read the stories by season</h3>
        {['Origins',...YEARS.map(String)].map(section=><details key={section} className={styles.pressDetails} open={section==='Origins'||undefined}><summary>{section==='Origins'?'The birth of MARS':section}<span>{archive.curated.filter(s=>s.section===section).length} selected stories</span></summary><ul>{archive.curated.filter(s=>s.section===section).map(story=><SourceRow key={storyKey(story)} story={story}/>)}</ul></details>)}
        <details className={styles.pressDetails}><summary>Explore the wider OCR research index<span>{archive.candidatePages.length} candidate pages</span></summary><p className={styles.note}>These pages were retrieved by historical MARS search terms, not individually authenticated as MARS articles. Some are advertisements, standings, references or OCR false matches. Coverage varies with surviving scanned issues.</p>{pressYears.map(y=><details key={y}><summary>{y}<span>{archive.candidatePages.filter(p=>p.date.startsWith(y)).length} matching pages</span></summary><div className={styles.index}>{archive.candidatePages.filter(p=>p.date.startsWith(y)).map(p=><Link key={storyKey(p)} href={sourceHref(p)}>{p.publication==='midwest-racing-news'?'MRN':'CFRN'} · {p.date} · p. {p.page}</Link>)}</div></details>)}</details>
      </section>
      <section id="legacy" className={styles.section}>
        <p className={styles.kicker}>2005 · The end of an era</p><h2>What MARS left behind</h2>
        <div className={styles.two}><div><p>Jeff Van Oudenhoven won his third consecutive championship in 2005. In October, Gary Vercauteren died at age 55. MARS did not continue into 2006, but it had demonstrated that regional racers could compete on a touring stage while remaining rooted in their home tracks.</p><p>Room 004 remembers an independent promoter’s vision and the drivers, families, officials, tracks and newspapers that made it possible. The modern dirt MARS championship is a separate series and is not included in this historical exhibit.</p><Link href={SERIES}>Explore the entire MARS series archive →</Link><br/><Link href="/rooms">Return to Museum Rooms →</Link></div><SourceCard story={archive.curated[48]}/></div>
      </section>
    </div>
  </main>
}
