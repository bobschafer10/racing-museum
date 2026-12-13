import { NextRequest, NextResponse } from 'next/server'

const CANONICAL_MUSEUM = 'https://www.uppermidwestautoracingmuseum.org'

export function proxy(request: NextRequest) {
  const quarantined = process.env.RENDER === 'true' || process.env.UMARM_RENDER_QUARANTINE === 'true'
  const host = request.nextUrl.hostname.toLowerCase()
  const path = request.nextUrl.pathname
  if (quarantined && path === '/api/homepage-health') return NextResponse.next()
  if (quarantined || host === 'racing-museum.vercel.app' || host === 'uppermidwestautoracingmuseum.org') {
    return NextResponse.redirect(new URL(path + request.nextUrl.search, CANONICAL_MUSEUM), 308)
  }
  const response = NextResponse.next()
  // Canonical HTTP links for clean public page URLs, not API endpoints,
  // files, or filtered/search URLs whose query parameters may be meaningful.
  if (host === 'www.uppermidwestautoracingmuseum.org' &&
      (request.method === 'GET' || request.method === 'HEAD') &&
      !request.nextUrl.search &&
      (path === '/' || /^\/(tracks|drivers|series|events|results|media|photos|photo|photographers|stats|hall-of-fame|rooms)(\/|$)/.test(path)) &&
      !/\.[a-z0-9]{1,8}$/i.test(path)) {
    response.headers.set('Link', '<' + CANONICAL_MUSEUM + path + '>; rel="canonical"')
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
