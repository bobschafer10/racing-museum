import type { Metadata } from 'next'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { getPhotoUrl } from '@/lib/photos'
import archive from '@/data/media-members/neil-miller-newspaper-credits.json'
import styles from '../vercauteren-brothers/room.module.css'

export const dynamic = 'force-dynamic'
export const revalidate = 0
export const metadata: Metadata = {
  title: 'Neil Miller — Photo Finishes | Media Room 003 | Upper Midwest Auto Racing Museum',
  description: 'A tribute to Rice Lake racing photographer Neil Eric Miller, with his museum photography and original racing newspaper sources.',
  robots: { index: false, follow: true },
}

type PhotoRecord = {
  photo_id: number
  file_name: string
  track_slug: string | null
  driver_slug: string | null
  photographer_slug: string | null
  credit_type: string | null
  year: string | null
  needs_review: boolean | null
}
type ArchivePage = (typeof archive.pages)[number]
const OBITUARY = 'https://www.skinnerfh.com/obituaries/Neil-Miller?obId=20324556'
const highlights = [
  { date: '1995-07-12', page: '007.jpg', title: 'Photo Finishes in print', note: 'The newspaper explicitly prints the combined Neil Miller / Photo Finishes credit.' },
  { date: '1995-08-09', page: '015.jpg', title: 'Rice Lake feature winners', note: 'Hometown speedway coverage, including Karen Koultunski’s mini-stock win.' },
  { date: '1995-08-23', page: '006.jpg', title: 'Rice Lake season championships', note: 'Championship racing photographs with Miller credits.' },
  { date: '1995-09-13', page: '010.jpg', title: 'Superior Speedway', note: 'Feature-winner coverage in several divisions.' },
  { date: '1998-06-24', page: '021.jpg', title: 'Red Cedar’s 25th anniversary', note: 'Anniversary race coverage at Menomonie.' },
  { date: '2001-02-07', page: '003.jpg', title: 'King of the 360s at East Bay', note: 'Photo Finishes credits in the Florida sprint car coverage.' },
  { date: '2001-04-18', page: '005.jpg', title: 'Cedar Lake Speedway', note: 'Early-season racing coverage, including late models and street stocks.' },
  { date: '2001-06-06', page: '014.jpg', title: 'Dirt racing at Bristol', note: 'National dirt-track coverage attributed to Miller.' },
  { date: '2005-02-23', page: '008.jpg', title: 'Florida Speedweeks', note: 'East Bay late model and modified coverage.' },
]
const sections = [
  { title: 'Rice Lake Speedway', slug: 'rice-lake-speedway', description: 'His hometown speedway and the drivers who made its weekly racing memorable.', limit: 9 },
  { title: 'Cedar Lake Speedway', slug: 'cedar-lake-speedway', description: 'Western Wisconsin dirt racing through Miller’s lens.', limit: 9 },
  { title: 'Red Cedar Speedway', slug: 'red-cedar-speedway', description: 'A photographic record of racing in Menomonie.', limit: 6 },
  { title: 'Yellow River and beyond', slug: '', description: 'Other identified racing locations in the museum collection.', limit: 6 },
]
function pretty(value: string | null, fallback: string) {
  if (!value || value.startsWith('unknown-')) return fallback
  return value.split('-').filter(Boolean).map(v => v.charAt(0).toUpperCase() + v.slice(1)).join(' ')
}
function photoUrl(photo: PhotoRecord) {
  return getPhotoUrl(['photos/master', photo.track_slug || 'unknown-track', photo.year || 'unknown-year', photo.file_name].join('/'))
}
function photoLabel(photo: PhotoRecord) {
  return pretty(photo.driver_slug, 'Unidentified driver') + ' · ' + pretty(photo.track_slug, 'Track not identified')
}
function PhotoCard({ photo, eager = false }: { photo: PhotoRecord; eager?: boolean }) {
  return <Link href={'/photo/' + encodeURIComponent(photo.file_name)} className={styles.authenticPhoto}>
    <img src={photoUrl(photo)} loading={eager ? 'eager' : 'lazy'} decoding="async" alt={photoLabel(photo)} />
    <span><strong>{pretty(photo.driver_slug, 'Unidentified driver')}</strong>
      <small>{pretty(photo.track_slug, 'Track not identified')} · {photo.year && /^\d{4}$/.test(photo.year) ? photo.year : 'Date unknown'}</small>
      <small>Credit: Neil Miller / Photo Finishes{photo.needs_review ? ' · Metadata under review' : ''}</small>
    </span>
  </Link>
}
function pageNumber(page: ArchivePage) {
  return Number.parseInt(page.page_label, 10)
}
function newspaperUrl(page: ArchivePage) {
  return '/media/newspapers/' + page.publication_code + '/' + page.issue_date + '?sourcePage=' + pageNumber(page) + '&q=Neil%20Miller'
}
function publication(page: ArchivePage) {
  return page.publication_code === 'checkered-flag-racing-news' ? 'Checkered Flag Racing News' : 'Midwest Racing News'
}
function uniqueDrivers(photos: PhotoRecord[], limit: number) {
  const used = new Set<string>()
  return photos.filter(p => {
    const driver = p.driver_slug
    if (!driver || driver.startsWith('unknown-') || used.has(driver)) return false
    used.add(driver)
    return true
  }).slice(0, limit)
}

export default async function NeilMillerRoom() {
  const hasPortrait = existsSync(join(process.cwd(), 'public/exhibits/neil-miller/neil-miller.webp'))
  const { data, error } = await supabase.from('photos')
    .select('photo_id,file_name,track_slug,driver_slug,photographer_slug,credit_type,year,needs_review')
    .eq('photographer_slug', 'neil-miller').order('photo_id', { ascending: true }).limit(1000)
  if (error) console.error('[Room 003] photo inventory:', error.message)
  const rows = (data || []) as PhotoRecord[]
  const credited = rows.filter(p => p.credit_type === 'photo')
  const driverCount = new Set(credited.map(p => p.driver_slug).filter(p => p && !p.startsWith('unknown-'))).size
  const years = Array.from(new Set(archive.pages.map(p => p.issue_date.slice(0, 4)))).sort()
  const creditCount = archive.pages.reduce((sum, p) => sum + p.n, 0)
  const knownMainTracks = sections.filter(s => s.slug).map(s => s.slug)
  const eligible = credited.filter(p => p.year && /^\d{4}$/.test(p.year) && p.track_slug && !p.track_slug.startsWith('unknown-'))
  const hero = [
    ...uniqueDrivers(eligible.filter(p => p.track_slug === 'rice-lake-speedway'), 1),
    ...uniqueDrivers(eligible.filter(p => p.track_slug === 'cedar-lake-speedway'), 1),
  ]
  const featuredPages = highlights.flatMap(h => {
    const page = archive.pages.find(p => p.publication_code === 'checkered-flag-racing-news' && p.issue_date === h.date && p.page_label === h.page)
    return page ? [{ ...h, source: page }] : []
  })
  return <main className={styles.page}>
    <header className={styles.hero} style={hero[0] ? {
      backgroundImage: 'linear-gradient(90deg,rgba(9,7,5,.98),rgba(9,7,5,.91) 55%,rgba(9,7,5,.8)),url("' + photoUrl(hero[0]) + '")',
    } : undefined}>
      <div className={styles.heroLayout}>
        <div className={styles.heroInner}>
          <Link href="/rooms" className={styles.back}>← Museum Rooms</Link>
          <div className={styles.kicker}>A new room in the museum · Exhibit in development</div>
          <p className={styles.heroRoomLine}>ROOM 003 · MEDIA MEMBER OF THE MONTH</p>
          <h1>Neil Miller<br /><span>Photo Finishes</span></h1>
          <p className={styles.heroNames}>1971–2018 · Rice Lake, Wisconsin</p>
          <p className={styles.heroLead}>Remembering the man behind the camera. From his hometown dirt track to Florida Speedweeks, his photography preserved the people, cars and moments of short-track racing.</p>
          <div className={styles.heroLinks}><a href="#the-story">Enter Room 003 →</a><a href="#racing-press">Explore the original racing press →</a></div>
          <p className={styles.heroOriginalLabel}>Original museum racing photography. {hasPortrait ? 'Portrait supplied for the exhibit; no reconstructed image is used.' : 'Portrait of Neil pending; no substitute or reconstructed image is used.'}</p>
        </div>
        <div className={styles.heroArchive}>
          <div className={styles.heroArchiveHeading}><span>FROM THE MUSEUM ARCHIVE</span><strong>THROUGH HIS LENS</strong></div>
          {hasPortrait && <figure className={styles.heroPortraitCard} style={{margin:0,alignSelf:'center',maxWidth:300,width:'100%'}}>
            <img src="/exhibits/neil-miller/neil-miller.webp" alt="Portrait supplied for the Neil Miller exhibit" width={384} height={548} style={{display:'block',width:'100%',height:'auto'}} />
            <figcaption className={styles.heroPortraitCaption}><strong>Neil Eric Miller</strong><small>Portrait supplied for Room 003 · date and original credit to be confirmed</small></figcaption>
          </figure>}
          <div className={styles.heroPortraitRow}>{hero.map(photo => <PhotoCard key={photo.photo_id} photo={photo} eager />)}</div>
          <div className={styles.columnContext}><strong>Neil Eric Miller</strong><p>May 21, 1971 – September 11, 2018. {hasPortrait ? 'Portrait supplied for this exhibit.' : 'The portrait for this exhibit is being sourced from people who knew him.'}</p></div>
          <p className={styles.heroSourceNote}>The racing photographs depict racing credited to Neil, not Neil himself.</p>
        </div>
      </div>
    </header>
    <nav className={styles.navigation} aria-label="Room 003 sections">
      <a href="#the-story">His Story</a><a href="#timeline">Timeline</a><a href="#photographs">Photography</a><a href="#florida">Florida Speedweeks</a><a href="#racing-press">Racing Press</a><a href="#legacy">Legacy &amp; Sources</a>
    </nav>
    <div className={styles.content}>
      <section id="the-story" className={styles.intro}>
        <div><span className={styles.sectionKicker}>Rice Lake · Photo Finishes</span><h2>A life behind the lens.</h2>
          <p>Neil Eric Miller was born in Rice Lake, Wisconsin, on May 21, 1971, to Richard and Elsie Miller. A 1989 graduate of Rice Lake High School, he developed his photography skills while working various jobs and built a nationally recognized career photographing auto racing under the name <em>Photo Finishes</em>.</p>
          <p>Neil traveled extensively to racing venues, especially in Florida. His favorite Florida track was East Bay Raceway. His surviving photography and newspaper credits connect local dirt racing with national events.</p>
          <p>Neil died September 11, 2018, in Chippewa Falls at age 47. His obituary also remembers his love of animals, particularly dogs and cats. This room honors both the person and the photographer.</p>
          <p><a className={styles.seriesLink} href={OBITUARY} target="_blank" rel="noreferrer">Read the original Skinner Funeral Homes obituary →</a></p>
        </div>
        <aside className={styles.stats}>
          {error ? <p>Photo inventory is temporarily unavailable; the original newspaper index remains accessible.</p> : <>
          <div><strong>{rows.length.toLocaleString()}</strong><span>Existing museum records</span></div>
          <div><strong>{credited.length.toLocaleString()}</strong><span>Explicit photograph credits</span></div>
          <div><strong>{driverCount.toLocaleString()}</strong><span>Identified driver labels</span></div></>}
          <div><strong>{creditCount}</strong><span>Newspaper credit occurrences</span></div>
          <div><strong>{archive.pages.length}</strong><span>Indexed newspaper pages</span></div>
          <p>Photo inventory is live. Newspaper credits are separate OCR findings; not a count of unique additional photographs.</p>
        </aside>
      </section>
      <section id="timeline" className={styles.timelineSection}>
        <span className={styles.sectionKicker}>A life in racing photography</span><h2>From Rice Lake to Florida</h2>
        <div className={styles.timeline}>{[
          ['1971', 'Born in Rice Lake', 'May 21, 1971.'],
          ['1989', 'Rice Lake High School', 'Graduates and develops his photographic skills in the years that follow.'],
          ['1993', 'Western Wisconsin racing', 'A major concentration of the museum’s existing credited photographs is dated 1993.'],
          ['1995–1996', 'Photo Finishes in the racing press', 'Surviving CFRN issues preserve repeated photography credits, including his business name.'],
          ['2001–2005', 'Beyond the Midwest', 'Newspaper credits document his Florida Speedweeks and East Bay Raceway coverage.'],
          ['2008–2014', 'Published online', 'Dirt on Dirt credits photographs to neilericmiller.com, and a June 2014 Lincoln Speedway report credits Photo Finishes and Neil Eric Miller.'],
          ['2018', 'Remembering Neil', 'Neil passes away on September 11, aged 47.'],
        ].map(([date,title,description]) => <article key={date}><span>{date}</span><div><h3>{title}</h3><p>{description}</p></div></article>)}</div>
      </section>
      <section id="photographs" className={styles.gallerySection}>
        <span className={styles.sectionKicker}>From the museum photo collection</span><h2>Through his lens</h2>
        <p>A selection by speedway from existing credited records. Captions use the museum’s current metadata; some identifications are still under review. Every photograph opens its individual museum record.</p>
        {sections.map(section => {
          const list = eligible.filter(p => section.slug ? p.track_slug === section.slug : !knownMainTracks.includes(p.track_slug || ''))
          const selected = uniqueDrivers(list, section.limit)
          return <div key={section.title}><div className={styles.collectionHead}><h3>{section.title}</h3><span>{list.length} dated, credited records</span></div><p>{section.description}</p>
            {selected.length ? <div className={styles.authenticGallery}>{selected.map(photo => <PhotoCard key={photo.photo_id} photo={photo} />)}</div> : <p>No dated photographs currently available for this selection.</p>}
          </div>
        })}
        <div className={styles.researchActions}><Link href="/photographers/neil-miller">Browse the complete Neil Miller collection →</Link></div>
      </section>
      <section id="florida" className={styles.columnSection}>
        <span className={styles.sectionKicker}>His favorite Florida race track</span><h2>East Bay Raceway &amp; Florida Speedweeks</h2>
        <p>His obituary names East Bay as his favorite Florida venue. The original racing newspapers independently preserve his photography credits from that track, including the 2001 sprint car program and the 2005 Winternationals. These are source scans, not newly extracted photographs.</p>
        <div className={styles.columnGrid}>{featuredPages.filter(h => h.title.includes('East Bay') || h.title.includes('Florida')).map(h => <Link className={styles.clippingCard} key={h.date+h.page} href={newspaperUrl(h.source)}>
          <div className={styles.artifactImage}><img loading="lazy" src={h.source.scan_url} alt={'Original CFRN newspaper page, ' + h.date} /></div>
          <div className={styles.clippingCopy}><small>{h.date} · SCAN {pageNumber(h.source)}</small><strong>{h.title}</strong><p>{h.note}</p><em>Open original scan →</em></div>
        </Link>)}</div>
      </section>
      <section id="racing-press" className={styles.pressSection}>
        <span className={styles.sectionKicker}>Midwest Racing News &amp; Checkered Flag Racing News</span><h2>Neil Miller in the racing press</h2>
        <p>The museum’s OCR search identified printed photo credits across {archive.pages.length} pages. The selections below link directly to the original newspaper viewer. OCR-based attributions need visual confirmation before individual photograph crops are registered.</p>
        <div className={styles.pressInventory}>
          <div><strong>{archive.totals['checkered-flag-racing-news'].credits}</strong><span>CFRN credit occurrences</span></div>
          <div><strong>{archive.totals['midwest-racing-news'].credits}</strong><span>MRN credit occurrences</span></div>
          <div><strong>{archive.pages.length}</strong><span>Source pages indexed</span></div>
        </div>
        <div className={styles.newspaperGrid}>{featuredPages.map(h => <Link className={styles.newspaperCard} href={newspaperUrl(h.source)} key={h.date+h.page}>
          <span>CFRN · {h.date} · SCAN {pageNumber(h.source)}</span><strong>{h.title}</strong><p>{h.note}</p><em>Read the original page →</em>
        </Link>)}</div>
        <h3>Complete newspaper credit index</h3>
        {years.map(year => {
          const pages = archive.pages.filter(p => p.issue_date.startsWith(year))
          return <details key={year} style={{borderTop:'1px solid #aa8e67',padding:'14px 0'}}>
            <summary style={{cursor:'pointer',fontWeight:700}}>{year} · {pages.length} pages · {pages.reduce((s,p)=>s+p.n,0)} printed credit occurrences</summary>
            <div className={styles.newspaperGrid} style={{marginTop:12}}>{pages.map(p => <Link href={newspaperUrl(p)} key={p.storage_path} className={styles.newspaperCard}>
              <span>{publication(p)}</span><strong>{p.issue_date} · scan {pageNumber(p)}</strong><small>{p.n} OCR credit occurrence{p.n===1?'':'s'}</small><em>Open source scan →</em>
            </Link>)}</div>
          </details>
        })}
        <p className={styles.archiveNote}>Audit dated {archive.audit_date}. Search coverage depends on available OCR; CFRN 1993–1994 and other missing years are not represented. Newspaper credit occurrences can refer to multiple or repeated images.</p>
      </section>
      <section id="legacy" className={styles.legacySection}>
        <div><span className={styles.sectionKicker}>The photographer remembered</span><h2>His photographs keep the story alive.</h2><p>Race photographers preserve moments that might otherwise disappear: weekly feature winners, season champions, car shows and special events. This exhibit brings Neil’s existing collection together with evidence from the racing press.</p><p>We welcome authentic photographs of Neil and recollections of his work, with permission to display them in the museum.</p></div>
        <aside className={styles.sources}><h3>Original sources &amp; collections</h3>
          <a href={OBITUARY} target="_blank" rel="noreferrer"><strong>Neil Miller — obituary</strong><small>Skinner Funeral Homes · September 2018</small><span>Biographical details, family and racing photography career.</span></a>
          <Link href="/photographers/neil-miller"><strong>Neil Miller photo collection</strong><small>Upper Midwest Auto Racing Museum</small><span>Existing photo records and attribution.</span></Link>
          <a href="https://web.archive.org/web/20120118081247/http://www.neilericmiller.com/" target="_blank" rel="noreferrer"><strong>NeilEricMiller.com — archived website</strong><small>Wayback Machine · January 18, 2012</small><span>Archived website reference supplied for the exhibit; capture contents have not yet been independently inspected.</span></a>
          <a href="https://www.dirtondirt.com/South_1357.html" target="_blank" rel="noreferrer"><strong>Joel Cryderman at Cedar Lake</strong><small>Dirt on Dirt · September 29, 2008</small><span>Published photograph credited to neilericmiller.com.</span></a>
          <a href="https://www.dirtondirt.com/story_1390.html" target="_blank" rel="noreferrer"><strong>Viking Fall Classic</strong><small>Dirt on Dirt · October 5, 2008</small><span>Zach Johnson and Don Shaw racing photograph credited to neilericmiller.com.</span></a>
          <a href="https://www.dirtondirt.com/blog.php?cat=7&amp;month=02&amp;year=2012" target="_blank" rel="noreferrer"><strong>East Bay Speedweeks, 2012</strong><small>Dirt on Dirt · February 19, 2012</small><span>Published Steve Francis photograph credited to neilericmiller.com.</span></a>
          <a href="https://reddirtclay.wordpress.com/2014/06/" target="_blank" rel="noreferrer"><strong>Brady Smith at Lincoln Speedway</strong><small>Red Dirt Clay · June 30, 2014</small><span>Photo credit explicitly identifies Photo Finishes and Neil Eric Miller.</span></a>
          <a href="#racing-press"><strong>MRN / CFRN newspaper credit index</strong><small>Original archive scans · OCR audit</small><span>Printed credits and source-page references.</span></a>
        </aside>
      </section>
      <section className={styles.researchNote}><span className={styles.sectionKicker}>Exhibit development</span><h2>Room 003 is taking shape.</h2><p>{hasPortrait ? 'Portrait source and display permission to be confirmed. ' : 'A suitable original portrait is pending. '}Newspaper images require visual verification, cropping, identity review and deduplication before they can be added to the standalone photographic collection.</p><div className={styles.researchActions}><Link href="/rooms">Return to the museum rooms →</Link></div></section>
    </div>
  </main>
}
