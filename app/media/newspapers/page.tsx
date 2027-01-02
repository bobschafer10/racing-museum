import Link from "next/link"
import { getNewspaperIssues } from "@/lib/newspapers"
import { supabase } from "@/lib/supabase"
import NewspaperSearch from "./NewspaperSearch"
import "../archive-dark.css"
import "./ocr-search.css"

type PublicationGroup = { slug: string; name: string; years: Record<string, number>; issueCount: number; latestCover?: string }
type OcrCoverageRow = { issue_date: string }

export const revalidate = 43200

// These are conservative floors from the live archive as of 2026-10-09. They
// prevent a temporary PostgREST timeout during a deployment from freezing the
// newspaper landing page at "0 OCR pages" for the whole revalidation window.
// Live database values still win whenever they are available and larger.
const OCR_SEARCHABLE_PAGE_FLOOR = 30317
const OCR_FIRST_YEAR_FLOOR = 1959
const OCR_LAST_YEAR_FLOOR = 2007

// CFRN's earliest archive years had naturally smaller annual issue runs. Beginning
// with 1976, treat any represented year with fewer than 28 preserved issues as a
// partial archive so the label stays accurate as more issues are added.
const CFRN_PARTIAL_ARCHIVE_START_YEAR = 1976
const CFRN_COMPLETE_ARCHIVE_ISSUE_FLOOR = 28

const PUBLICATION_LOGOS: Record<string, string> = {
  "checkered-flag-racing-news": "/newspaper-assets/checkered-flag-racing-news.jpg",
  "midwest-racing-news": "/newspaper-assets/midwest-racing-news.jpg",
  "national-speed-sport-news": "/newspaper-assets/national-speed-sport-news.jpg",
  "hawkeye-racing-news": "/newspaper-assets/hawkeye-racing-news.jpg",
  "all-the-dirt-racing-news": "/newspaper-assets/all-the-dirt-racing-news.jpg",
}

function yearRange(first: number | null, last: number | null) {
  if (!first || !last || last < first) return []
  return Array.from({ length: last - first + 1 }, (_, index) => first + index)
}

function isPartialArchiveYear(publicationSlug: string, year: string, issueCount: number) {
  if (publicationSlug !== "checkered-flag-racing-news") return false
  const numericYear = Number(year)
  return numericYear >= CFRN_PARTIAL_ARCHIVE_START_YEAR && issueCount < CFRN_COMPLETE_ARCHIVE_ISSUE_FLOOR
}

export default async function NewspapersPage() {
  const issues = await getNewspaperIssues()
  const publications = Object.values(issues.reduce((acc, issue) => {
    if (!acc[issue.publicationSlug]) acc[issue.publicationSlug] = { slug: issue.publicationSlug, name: issue.publication, years: {}, issueCount: 0, latestCover: issue.thumbnailImage || issue.thumbnail || issue.coverImage }
    acc[issue.publicationSlug].years[String(issue.year)] = (acc[issue.publicationSlug].years[String(issue.year)] || 0) + 1
    acc[issue.publicationSlug].issueCount += 1
    acc[issue.publicationSlug].latestCover = issue.thumbnailImage || issue.thumbnail || issue.coverImage || acc[issue.publicationSlug].latestCover
    return acc
  }, {} as Record<string, PublicationGroup>)).sort((a,b) => b.issueCount - a.issueCount)

  const pageCount = issues.reduce((sum, issue) => sum + (issue.pages?.length || 0), 0)
  const heroCover = issues.map(i => i.thumbnailImage || i.thumbnail || i.coverImage).find(Boolean)

  // Keep OCR coverage checks tiny and cacheable. If a deployment happens while
  // Supabase is temporarily overloaded, the verified floor values below keep the
  // public archive from falsely reporting that its OCR corpus disappeared.
  const [{ count: searchablePages, data: oldestRows }, { data: newestRows }] = await Promise.all([
    supabase
      .from("newspaper_ocr_search_pages")
      .select("issue_date", { count: "exact" })
      .eq("status", "complete")
      .order("issue_date", { ascending: true })
      .limit(1),
    supabase
      .from("newspaper_ocr_search_pages")
      .select("issue_date")
      .eq("status", "complete")
      .order("issue_date", { ascending: false })
      .limit(1),
  ])

  const oldestIssue = ((oldestRows || []) as OcrCoverageRow[])[0]?.issue_date
  const newestIssue = ((newestRows || []) as OcrCoverageRow[])[0]?.issue_date
  const rawFirstSearchableYear = oldestIssue ? Number(oldestIssue.slice(0, 4)) : null
  const rawLastSearchableYear = newestIssue ? Number(newestIssue.slice(0, 4)) : null
  const firstSearchableYear = Number.isFinite(rawFirstSearchableYear)
    ? Math.min(rawFirstSearchableYear as number, OCR_FIRST_YEAR_FLOOR)
    : OCR_FIRST_YEAR_FLOOR
  const lastSearchableYear = Number.isFinite(rawLastSearchableYear)
    ? Math.max(rawLastSearchableYear as number, OCR_LAST_YEAR_FLOOR)
    : OCR_LAST_YEAR_FLOOR
  const searchableYears = yearRange(firstSearchableYear, lastSearchableYear)
  const searchableYearLabel = searchableYears.length
    ? searchableYears.length === 1
      ? String(searchableYears[0])
      : `${searchableYears[0]}–${searchableYears[searchableYears.length - 1]}`
    : `${OCR_FIRST_YEAR_FLOOR}–${OCR_LAST_YEAR_FLOOR}`
  const searchablePageCount = Math.max(searchablePages || 0, OCR_SEARCHABLE_PAGE_FLOOR)

  return (
    <main className="ma-page">
      <style>{`
        @media (min-width: 1001px) {
          .ma-hero-grid.ma-newspaper-hero-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 39%); }
        }
        .ma-hero-media.ma-newspaper-mastheads {
          display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px; width: 100%; max-width: 500px; justify-self: end;
        }
        .ma-newspaper-mastheads .ma-logo {
          display: block; box-sizing: border-box; width: 100%; max-width: none;
          height: 76px; padding: 10px; object-fit: contain;
        }
        .ma-newspaper-mastheads .ma-hrn-masthead {
          grid-column: 1 / -1; justify-self: center;
          width: calc((100% - 12px) / 2); height: 100px; object-fit: cover;
          object-position: center 52%;
        }
        @media (max-width: 1000px) {
          .ma-newspaper-mastheads { justify-self: start; }
        }
        @media (max-width: 480px) {
          .ma-newspaper-mastheads .ma-logo { height: 58px; padding: 6px; }
          .ma-newspaper-mastheads .ma-hrn-masthead { height: 78px; }
        }
      `}</style>
      <section className="ma-hero" style={heroCover ? { backgroundImage: `linear-gradient(90deg,rgba(5,8,10,.97),rgba(5,8,10,.82) 50%,rgba(5,8,10,.48)),url(${heroCover})`, backgroundSize:'cover', backgroundPosition:'center 20%' } : undefined}>
        <div className="ma-hero-inner">
          <div className="ma-breadcrumbs"><Link href="/">Home</Link><span>›</span><Link href="/media">Media Archive</Link><span>›</span><span>Newspapers</span></div>
          <div className="ma-hero-grid ma-newspaper-hero-grid">
            <div>
              <div className="ma-eyebrow">Searchable Newspaper Archive</div>
              <h1 className="ma-title">Racing Newspapers</h1>
              <div className="ma-subtitle">The Weekly Record of the Sport</div>
              <p className="ma-lede">Browse digitized racing newspapers by publication, year, and issue—or search OCR-indexed pages for drivers, tracks, results, point standings, and the day-to-day history surrounding Upper Midwest racing.</p>
              <div className="ma-actions"><Link href="/media" className="ma-button">Back to Media Archive</Link><Link href="/media/race-programs" className="ma-button-ghost">Race Programs</Link></div>
            </div>
            <div className="ma-hero-media ma-newspaper-mastheads">
              <img src={PUBLICATION_LOGOS["midwest-racing-news"]} alt="Midwest Racing News" className="ma-logo" />
              <img src={PUBLICATION_LOGOS["checkered-flag-racing-news"]} alt="Checkered Flag Racing News" className="ma-logo" />
              <img src={PUBLICATION_LOGOS["hawkeye-racing-news"]} alt="Hawkeye Racing News" className="ma-logo ma-hrn-masthead" />
            </div>
          </div>
          <div className="ma-stats">
            <div className="ma-stat"><strong>{issues.length.toLocaleString()}</strong><span>Digitized Issues</span></div>
            <div className="ma-stat"><strong>{publications.length}</strong><span>Publications</span></div>
            <div className="ma-stat"><strong>{pageCount.toLocaleString()}</strong><span>Preserved Pages</span></div>
            <div className="ma-stat"><strong>{searchablePageCount.toLocaleString()}</strong><span>OCR Searchable Pages</span></div>
            <div className="ma-stat"><strong>{searchableYearLabel}</strong><span>Searchable Years</span></div>
          </div>
        </div>
      </section>

      <section className="ma-section" id="newspaper-search">
        <NewspaperSearch searchablePages={searchablePageCount} searchableYears={searchableYears} />
      </section>

      <section className="ma-section">
        <div className="ma-section-head"><div><div className="ma-kicker">Browse Publications</div><h2 className="ma-h2">Newspaper Collections</h2></div><div className="ma-note">Open a publication to browse its complete year-by-year issue archive.</div></div>
        <div className="ma-grid-3">
          {publications.map(pub => {
            const pubYears = Object.keys(pub.years).map(Number).sort((a,b)=>a-b)
            return <Link key={pub.slug} href={`/media/newspapers/${pub.slug}`} className="ma-card">
              <div className="ma-card-media contain">{PUBLICATION_LOGOS[pub.slug] ? <img src={PUBLICATION_LOGOS[pub.slug]} alt={pub.name} /> : pub.latestCover ? <img src={pub.latestCover} alt={pub.name} /> : null}</div>
              <div className="ma-card-body"><div className="ma-card-label">Publication Archive</div><div className="ma-card-title">{pub.name}</div><div className="ma-card-meta">{pubYears[0]}–{pubYears[pubYears.length-1]} • {pub.issueCount} issues • {pubYears.length} years represented</div><span className="ma-card-link">Browse publication →</span></div>
            </Link>
          })}
        </div>
      </section>

      <section className="ma-section">
        <div className="ma-section-head"><div><div className="ma-kicker">Research Directory</div><h2 className="ma-h2">Browse by Year</h2></div><div className="ma-note">Jump directly into a year within any newspaper collection.</div></div>
        <div className="ma-grid-2">
          {publications.map(pub => <div className="ma-panel" key={pub.slug}>
            <div className="ma-card-label">{pub.name}</div>
            <div className="ma-card-title">{pub.issueCount} Archived Issues</div>
            <div className="ma-year-grid">{Object.keys(pub.years).sort((a,b)=>Number(b)-Number(a)).map(year => <Link className="ma-year" key={year} href={`/media/newspapers/${pub.slug}/year/${year}`}><strong>{year}</strong><span>{pub.years[year]} issue{pub.years[year]===1?'':'s'}</span>{isPartialArchiveYear(pub.slug, year, pub.years[year]) ? <span className="ma-year-status">Partial Archive</span> : null}</Link>)}</div>
          </div>)}
        </div>
      </section>

      <section className="ma-section"><div className="ma-footer-links"><Link href="/media" className="ma-footer-link">Media Archive<span>Return to media archive →</span></Link><Link href="/media/race-programs" className="ma-footer-link">Race Programs<span>Browse printed publications →</span></Link><Link href="/photographers" className="ma-footer-link">Photographers<span>Explore image-makers →</span></Link></div></section>
    </main>
  )
}