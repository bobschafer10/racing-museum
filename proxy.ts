import { NextRequest, NextResponse } from 'next/server'

const CANONICAL_MUSEUM = 'https://racing-museum.vercel.app'

export function proxy(request: NextRequest) {
  const quarantined = process.env.RENDER === 'true' || process.env.UMARM_RENDER_QUARANTINE === 'true'
  if (!quarantined) return NextResponse.next()

  // Keep Render's lightweight health probe local so the legacy service stays
  // stable while every public request is sent to the authoritative Vercel site.
  if (['/api/homepage-health', '/admin/newspaper-audit', '/api/newspaper-audit'].includes(request.nextUrl.pathname)) {
    return NextResponse.next()
  }

  const canonical = new URL(request.nextUrl.pathname + request.nextUrl.search, CANONICAL_MUSEUM)
  return NextResponse.redirect(canonical, 308)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
