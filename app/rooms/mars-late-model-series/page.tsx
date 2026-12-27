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
const OFFICIAL_INDEX = [
  {
    "url": "https://web.archive.org/web/20030604102348/http://racingmidwest.com/results/03%20results/03%20mars%20results/mars_results_051803.html",
    "file": "mars_results_051803.html",
    "capture": "2003-06-04",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20030727141504/http://www.racingmidwest.com/results/03%20results/03%20mars%20results/mars_results_062103.html",
    "file": "mars_results_062103.html",
    "capture": "2003-07-27",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20030802130609/http://racingmidwest.com/results/03%20results/03%20mars%20results/mars_results_072603.html",
    "file": "mars_results_072603.html",
    "capture": "2003-08-02",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20031013213253/http://www.racingmidwest.com/results/03%20results/03%20mars%20results/mars_results_082303.html",
    "file": "mars_results_082303.html",
    "capture": "2003-10-13",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20031013213155/http://www.racingmidwest.com/results/03%20results/03%20mars%20results/mars_results_083103.html",
    "file": "mars_results_083103.html",
    "capture": "2003-10-13",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20031013213810/http://www.racingmidwest.com/results/03%20results/03%20mars%20results/mars_results_092103.html",
    "file": "mars_results_092103.html",
    "capture": "2003-10-13",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20031004000118/http://www.racingmidwest.com/results/03%20results/03%20mars%20results/mars_results_092703.html",
    "file": "mars_results_092703.html",
    "capture": "2003-10-04",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20030720014631/http://www.racingmidwest.com/results/03%20results/03%20mars%20results/mars_results_red_061403.html",
    "file": "mars_results_red_061403.html",
    "capture": "2003-07-20",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20030816165718/http://www.racingmidwest.com/results/03%20results/03%20mars%20results/mars_results_white_071203.html",
    "file": "mars_results_white_071203.html",
    "capture": "2003-08-16",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20040604010634/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_051604.htm",
    "file": "mars_results_051604.htm",
    "capture": "2004-06-04",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20040928143959/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_060504.htm",
    "file": "mars_results_060504.htm",
    "capture": "2004-09-28",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20040814183727/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_061204.htm",
    "file": "mars_results_061204.htm",
    "capture": "2004-08-14",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20040814183846/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_062504.htm",
    "file": "mars_results_062504.htm",
    "capture": "2004-08-14",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20040930031744/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_062604.htm",
    "file": "mars_results_062604.htm",
    "capture": "2004-09-30",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20040814183903/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_071004.htm",
    "file": "mars_results_071004.htm",
    "capture": "2004-08-14",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20040910021501/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_072304.htm",
    "file": "mars_results_072304.htm",
    "capture": "2004-09-10",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20040911140421/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_072404.htm",
    "file": "mars_results_072404.htm",
    "capture": "2004-09-11",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20040930031822/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_082104.htm",
    "file": "mars_results_082104.htm",
    "capture": "2004-09-30",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20041106094059/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_082904.htm",
    "file": "mars_results_082904.htm",
    "capture": "2004-11-06",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20041106094154/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_091904.htm",
    "file": "mars_results_091904.htm",
    "capture": "2004-11-06",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20041106095038/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_slshowdown_091804.htm",
    "file": "mars_results_slshowdown_091804.htm",
    "capture": "2004-11-06",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020105191225/http://www.racingmidwest.com/results/mars/4.28.01.htm",
    "file": "4.28.01.htm",
    "capture": "2002-01-05",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020105144143/http://www.racingmidwest.com/results/mars/408.htm",
    "file": "408.htm",
    "capture": "2002-01-05",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020105145509/http://www.racingmidwest.com/results/mars/5.25.01.htm",
    "file": "5.25.01.htm",
    "capture": "2002-01-05",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020224002455/http://www.racingmidwest.com/results/mars/6.16.01.htm",
    "file": "6.16.01.htm",
    "capture": "2002-02-24",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020105203108/http://www.racingmidwest.com/results/mars/6.23.01.htm",
    "file": "6.23.01.htm",
    "capture": "2002-01-05",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020106110517/http://www.racingmidwest.com/results/mars/6.26.01.htm",
    "file": "6.26.01.htm",
    "capture": "2002-01-06",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020106110204/http://www.racingmidwest.com/results/mars/6.30.01.htm",
    "file": "6.30.01.htm",
    "capture": "2002-01-06",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020108031627/http://www.racingmidwest.com/results/mars/7.03.01.htm",
    "file": "7.03.01.htm",
    "capture": "2002-01-08",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020225193002/http://www.racingmidwest.com/results/mars/Bluerace_results.html",
    "file": "Bluerace_results.html",
    "capture": "2002-02-25",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020106073006/http://www.racingmidwest.com/results/mars/mars7-14-01.html",
    "file": "mars7-14-01.html",
    "capture": "2002-01-06",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20021011152533/http://www.racingmidwest.com/results/mars/mars_141_results.html",
    "file": "mars_141_results.html",
    "capture": "2002-10-11",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020611010422/http://www.racingmidwest.com/results/mars/mars_141rain_pr.html",
    "file": "mars_141rain_pr.html",
    "capture": "2002-06-11",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20021221110848/http://www.racingmidwest.com/results/mars/mars_blue_results8-18-02.html",
    "file": "mars_blue_results8-18-02.html",
    "capture": "2002-12-21",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20021211063250/http://www.racingmidwest.com/results/mars/mars_i94results.html",
    "file": "mars_i94results.html",
    "capture": "2002-12-11",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020610214118/http://www.racingmidwest.com/results/mars/mars_mis_results5-10-02.html",
    "file": "mars_mis_results5-10-02.html",
    "capture": "2002-06-10",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020803224640/http://www.racingmidwest.com/results/mars/mars_results4-21-02.html",
    "file": "mars_results4-21-02.html",
    "capture": "2002-08-03",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020803225214/http://www.racingmidwest.com/results/mars/mars_results6-15-02.html",
    "file": "mars_results6-15-02.html",
    "capture": "2002-08-03",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020803230232/http://www.racingmidwest.com/results/mars/mars_results6-22-02.html",
    "file": "mars_results6-22-02.html",
    "capture": "2002-08-03",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20021221100836/http://www.racingmidwest.com/results/mars/mars_results7-27-02.html",
    "file": "mars_results7-27-02.html",
    "capture": "2002-12-21",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020804003716/http://www.racingmidwest.com/results/mars/mars_results7-3-02.html",
    "file": "mars_results7-3-02.html",
    "capture": "2002-08-04",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020804003829/http://www.racingmidwest.com/results/mars/mars_results_6-8-02.html",
    "file": "mars_results_6-8-02.html",
    "capture": "2002-08-04",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20021009192054/http://www.racingmidwest.com/results/mars/mars_results_8-31-02.html",
    "file": "mars_results_8-31-02.html",
    "capture": "2002-10-09",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20020106072924/http://www.racingmidwest.com/results/mars/mars_rkfrd_results.html",
    "file": "mars_rkfrd_results.html",
    "capture": "2002-01-06",
    "reviewed": true
  },
  {
    "url": "https://web.archive.org/web/20021221101807/http://www.racingmidwest.com/results/mars/marswhite_results7-20-02.html",
    "file": "marswhite_results7-20-02.html",
    "capture": "2002-12-21",
    "reviewed": true
  }
]
const OFFICIAL_FEATURED = [
  [
    "2002 official season results index",
    "2002",
    "https://web.archive.org/web/20030208053007/http://www.racingmidwest.com/results/",
    "The year-end index documents completed programs and rainouts; no Milwaukee Mile MARS event is listed."
  ],
  [
    "2002 championship release",
    "2002",
    "https://web.archive.org/web/20021211062240/http://www.racingmidwest.com/press/mars_02champ_pr.html",
    "A record 164 drivers competed, and Terry Baldry claimed his first MARS title. Includes the final top 30."
  ],
  [
    "2002 season schedule",
    "2002",
    "https://web.archive.org/web/20020803120000/http://www.racingmidwest.com/mars_schedule.htm",
    "The August archive capture records the planned schedule and the rescheduled 141 event."
  ],
  [
    "2000 final championship standings",
    "2000",
    "https://web.archive.org/web/20001215122200/http://www.racingmidwest.com/mars_points.htm",
    "50 published positions; 151 drivers competed."
  ],
  [
    "2000 season opener at WIR",
    "2000",
    "https://web.archive.org/web/20000620103511/http://www.racingmidwest.com/mars1415-7-00.htm",
    "Terry Baldry wins the opening 100-lapper."
  ],
  [
    "2001 original schedule",
    "2001",
    "https://web.archive.org/web/20010504034328/http://www.racingmidwest.com/mars_schedule.htm",
    "Planned schedule, subject to changes and rainouts."
  ],
  [
    "Dan Mills wins at the Milwaukee Mile",
    "2001",
    "https://web.archive.org/web/20020106110204/http://www.racingmidwest.com/results/mars/6.30.01.htm",
    "June 30, 2001: the series’ first Milwaukee Mile appearance."
  ],
  [
    "Official Spring Classic scoring correction",
    "2004",
    "https://web.archive.org/web/20041101000455/http://www.racingmidwest.com/press/04%20press/mars_springclassic_finishchanged_pr.htm",
    "The official finish revision moves Bennett to 13th and Nottestad to 14th."
  ],
  [
    "MARS at Fergus Falls",
    "2004",
    "https://web.archive.org/web/20040910021501/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_072304.htm",
    "July 23: Dan Fredrickson wins at Fergus Falls; not Sauk Centre."
  ],
  [
    "MARS Fall Nationals finale",
    "2004",
    "https://web.archive.org/web/20041106094154/http://www.racingmidwest.com/results/04%20results/04%20mars%20results/mars_results_091904.htm",
    "September 19: Van Oudenhoven wins the 150-lap race."
  ],
  [
    "Series history and records",
    "2005",
    "https://web.archive.org/web/20050404031536/http://www.racingmidwest.com/history.php",
    "The original organization’s retrospective."
  ],
  [
    "Original MARS technical rules",
    "2005",
    "https://web.archive.org/web/20050404114000/http://www.racingmidwest.com/mars/rules.php",
    "Archived original rules page."
  ]
]
const WAYBACK = 'https://web.archive.org/web/20260000000000*/http://racingmidwest.com/'
type PageRef = {publication:string;date:string;page:number}
type Story = (typeof archive.curated)[number]
type Season = {id:number;year:number;champion_name:string|null;races:number|null}
type Race = {id:number;season_id:number;race_number:number;race_date:string;track_name:string;winner_name:string|null;track_slug:string|null;source_url:string|null}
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
    supabase.from('SeriesEvents').select('id,season_id,race_number,race_date,track_name,winner_name,track_slug,source_url').eq('series_id',16).order('race_number',{ascending:true}),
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
    <nav className={styles.nav} aria-label="Room 004 sections"><a href="#the-story">Origins</a><a href="#the-vision">Gary’s vision</a><a href="#photographs">Photographs</a><a href="#champions">Champions</a><a href="#the-circuit">The circuit</a><a href="#the-press">Racing press</a><a href="#official-archive">Official archive</a><a href="#legacy">Legacy</a></nav>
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
      <section id="photographs" className={styles.section}>
        <p className={styles.kicker}>From the MARS years</p><h2>In the pits and on the track</h2>
        <div className={styles.photoGallery}>
          <figure>
            <a href="/rooms/mars/rockford-speedway-2001-steve-rubeck.webp" target="_blank" rel="noopener noreferrer"><img src="/rooms/mars/rockford-speedway-2001-steve-rubeck.webp" width={1820} height={1120} loading="lazy" alt="Steve Rubeck’s black and pink number 61 MARS late model in the Rockford Speedway pit area" /></a>
            <figcaption><h3>Steve Rubeck · #61</h3><p>Rockford Speedway, Illinois · 2001</p><small>Shared by Keith Vercauteren. Original photographer not identified.</small><Link href={SERIES+'/2001'}>Explore the 2001 season →</Link></figcaption>
          </figure>
          <figure>
            <a href="/rooms/mars/wisconsin-international-raceway-circa-2000-sillars-weinkauf.webp" target="_blank" rel="noopener noreferrer"><img src="/rooms/mars/wisconsin-international-raceway-circa-2000-sillars-weinkauf.webp" width={1398} height={840} loading="lazy" alt="Clint Sillars in the red number 2 and Chris Weinkauf in the dark number 75 race side by side at Wisconsin International Raceway" /></a>
            <figcaption><h3>Clint Sillars · #2 &amp; Chris Weinkauf · #75</h3><p>Wisconsin International Raceway, Kaukauna · circa 2000</p><small>Photo by Ken Koppa. Shared by Keith Vercauteren.</small><Link href={SERIES+'/2000'}>Explore the 2000 season →</Link></figcaption>
          </figure>
        </div>
      </section>
      <section id="champions" className={styles.section}>
        <p className={styles.kicker}>The championship roll</p><h2>Seven seasons, four champions</h2>
        <div className={styles.champions}>{YEARS.map((year,i)=>{
          const s = seasons.find(v=>v.year===year)
          return <article key={year}><span>{year}</span><Link href={'/drivers/'+CHAMPION_SLUGS[i]}><h3>{s?.champion_name || CHAMPIONS[i]}</h3></Link><Link href={SERIES+'/'+year}>{s?.races != null ? s.races + ' recorded features · ' : ''}Results & standings →</Link></article>
        })}</div>
        {complete && <p className={styles.note}>Counts are from the detailed series archive, not a claim of a fully reconciled historical schedule. The original 2002 results index corroborates the 17 recorded features. A misdated winner-only Milwaukee entry has been retired: the official record places Dan Mills’s victory on June 30, 2001.</p>}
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
          return <details key={year}><summary>{year} season <span>{list.length} recorded features</span></summary><div className={styles.tableWrap}><table><thead><tr><th>Date</th><th>Speedway</th><th>Winner</th><th>Results</th></tr></thead><tbody>{list.map(r=><tr key={r.id}><td>{r.race_date}</td><td>{r.track_slug ? <Link href={'/tracks/'+r.track_slug}>{r.track_name}</Link>:r.track_name}</td><td>{r.winner_name||'Under review'}</td><td><Link href={SERIES+'/'+year+'/'+r.race_number}>Feature {r.race_number} →</Link>{r.source_url?.includes('web.archive.org') && <><br/><a href={r.source_url} target="_blank" rel="noopener noreferrer">Original report ↗</a></>}</td></tr>)}</tbody></table></div></details>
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
      <section id="official-archive" className={styles.section}>
        <p className={styles.kicker}>The original series website</p><h2>RacingMidwest.com — the official archive</h2>
        <p>The Wayback Machine preserves the series’ original website, with results, schedule announcements, standings, rules and promotional material. These are primary sources, complementary to the museum’s newspaper archive.</p>
        <div className={styles.stats}><div><strong>151</strong><span>Drivers competed in 2000</span></div><div><strong>37.1</strong><span>Average cars per race in 2000</span></div><div><strong>50</strong><span>Published final standings for 2000</span></div><div><strong>{OFFICIAL_INDEX.length}</strong><span>Archived result-related page URLs</span></div></div>
        <p>Source: the <a href="https://web.archive.org/web/20001215122200/http://www.racingmidwest.com/mars_points.htm" target="_blank" rel="noopener noreferrer">official 2000 final standings</a>. All 50 published positions are now represented in the museum’s <Link href={SERIES+'/2000'}>2000 season standings</Link>. The site reports the participation total, but does not list every one of the 151 competitors in those final standings.</p><p>The <a href="https://web.archive.org/web/20021211062240/http://www.racingmidwest.com/press/mars_02champ_pr.html" target="_blank" rel="noopener noreferrer">official 2002 championship release</a> reported a record <strong>164 different drivers</strong>. All 30 published final positions match the museum’s <Link href={SERIES+'/2002'}>2002 standings</Link>.</p>
        <h3 className={styles.subheading}>Selected original records</h3>
        <details className={styles.pressDetails} open><summary>Official documents and race reports<span>{OFFICIAL_FEATURED.length} featured sources</span></summary><ul>{OFFICIAL_FEATURED.map(([title,year,href,note])=><li key={href}><a href={href} target="_blank" rel="noopener noreferrer"><strong>{title}</strong><span>{year} · RacingMidwest.com / Internet Archive</span><p>{note}</p></a></li>)}</ul></details>
        <details className={styles.pressDetails}><summary>Archived race results index<span>{OFFICIAL_INDEX.length} indexed pages</span></summary><p className={styles.note}>An archived URL is not evidence that its complete result list has been reconciled. Pages may contain multiple features, qualifying races, provisional results or rainout announcements. Capture dates are not race dates.</p><div className={styles.index}>{OFFICIAL_INDEX.map(p=><a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer">{p.file} · archived {p.capture}{p.reviewed?' · retrieved':''}</a>)}</div></details>
        <p><a href={WAYBACK} target="_blank" rel="noopener noreferrer">Browse all captures of RacingMidwest.com ↗</a></p>
      </section>
      <section id="legacy" className={styles.section}>
        <p className={styles.kicker}>2005 · The end of an era</p><h2>What MARS left behind</h2>
        <div className={styles.two}><div><p>Jeff Van Oudenhoven won his third consecutive championship in 2005. In October, Gary Vercauteren died at age 55. MARS did not continue into 2006, but it had demonstrated that regional racers could compete on a touring stage while remaining rooted in their home tracks.</p><p>Room 004 remembers an independent promoter’s vision and the drivers, families, officials, tracks and newspapers that made it possible. The modern dirt MARS championship is a separate series and is not included in this historical exhibit.</p><Link href={SERIES}>Explore the entire MARS series archive →</Link><br/><Link href="/rooms">Return to Museum Rooms →</Link></div><SourceCard story={archive.curated[48]}/></div>
      </section>
    </div>
  </main>
}
