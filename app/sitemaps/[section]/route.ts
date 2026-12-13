import { corePaths, driverPaths, urlset, sitemapUnavailable } from '@/lib/seo-sitemap'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  try {
    if (section === 'core.xml') return urlset(await corePaths())
    const match = /^drivers-(0|[1-9][0-9]{0,4})\.xml$/.exec(section)
    if (!match) return new Response('Not found', { status: 404 })
    const paths = await driverPaths(Number(match[1]))
    return paths.length ? urlset(paths) : new Response('Not found', { status: 404 })
  } catch (error) { return sitemapUnavailable(error) }
}
