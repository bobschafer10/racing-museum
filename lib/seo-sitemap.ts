import { supabase } from '@/lib/supabase'

export const SITE = 'https://www.uppermidwestautoracingmuseum.org'
export const DRIVER_SHARD_SIZE = 5000
const BATCH = 1000
const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>'

export function xmlEscape(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

export function xmlResponse(body: string) {
  return new Response(XML_HEADER + body, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=43200, stale-while-revalidate=86400' },
  })
}

export function sitemapUnavailable(error: unknown) {
  console.error('Museum sitemap query failed', error)
  return new Response('Sitemap temporarily unavailable', { status: 503, headers: { 'Retry-After': '3600', 'Cache-Control': 'no-store' } })
}

export async function driverCount() {
  const { count, error } = await supabase.from('driver_landing_directory_view')
    .select('driver_id', { count: 'exact', head: true })
    .not('driver_slug', 'is', null)
  if (error || count === null) throw new Error(error?.message || 'Missing driver count')
  return count
}

export async function driverPaths(shard: number) {
  const paths: string[] = []
  const start = shard * DRIVER_SHARD_SIZE
  for (let offset = 0; offset < DRIVER_SHARD_SIZE; offset += BATCH) {
    const { data, error } = await supabase.from('driver_landing_directory_view')
      .select('driver_id,driver_slug').not('driver_slug', 'is', null)
      .order('driver_id', { ascending: true }).order('driver_slug', { ascending: true })
      .range(start + offset, start + offset + BATCH - 1)
    if (error || !data) throw new Error(error?.message || 'Missing driver rows')
    for (const row of data) {
      if (row.driver_slug && !['unknown', 'unknown-driver'].includes(row.driver_slug)) paths.push('/drivers/' + encodeURIComponent(row.driver_slug))
    }
    if (data.length < BATCH) break
  }
  return paths
}

export async function corePaths() {
  const paths = ['/', '/tracks', '/drivers', '/series', '/events', '/results', '/media', '/photos', '/photographers', '/stats/feature-winners', '/hall-of-fame', '/media/newspapers']
  for (let offset = 0; ; offset += BATCH) {
    const { data, error } = await supabase.from('track_landing_directory_view')
      .select('track_id,slug').order('track_id', { ascending: true }).range(offset, offset + BATCH - 1)
    if (error || !data) throw new Error(error?.message || 'Missing track rows')
    for (const row of data) if (row.slug) {
      const path = '/tracks/' + encodeURIComponent(row.slug)
      paths.push(path, path + '/results', path + '/standings', path + '/champions', path + '/feature-winners', path + '/photos')
    }
    if (data.length < BATCH) break
  }
  for (let offset = 0; ; offset += BATCH) {
    const { data, error } = await supabase.from('series_landing_stats_view')
      .select('id,slug').eq('is_published', true).order('id', { ascending: true }).range(offset, offset + BATCH - 1)
    if (error || !data) throw new Error(error?.message || 'Missing series rows')
    for (const row of data) if (row.slug && row.slug !== 'mid-american-stock-car-series') paths.push('/series/' + encodeURIComponent(row.slug))
    if (data.length < BATCH) break
  }
  return paths
}

export function urlset(paths: string[]) {
  return xmlResponse('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    [...new Set(paths)].map(path => '<url><loc>' + xmlEscape(SITE + path) + '</loc></url>').join('') + '</urlset>')
}
