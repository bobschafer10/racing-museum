import { SITE, DRIVER_SHARD_SIZE, driverCount, xmlEscape, xmlResponse, sitemapUnavailable } from '@/lib/seo-sitemap'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const count = await driverCount()
    const paths = ['/sitemaps/core.xml', ...Array.from({ length: Math.ceil(count / DRIVER_SHARD_SIZE) }, (_, i) => '/sitemaps/drivers-' + i + '.xml')]
    return xmlResponse('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      paths.map(path => '<sitemap><loc>' + xmlEscape(SITE + path) + '</loc></sitemap>').join('') + '</sitemapindex>')
  } catch (error) { return sitemapUnavailable(error) }
}
