import { NextResponse, type NextRequest } from 'next/server'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function middleware(req: NextRequest) {
  // CSRF same-origin enforcement on state-changing API requests
  if (req.nextUrl.pathname.startsWith('/api/') && !SAFE_METHODS.has(req.method)) {
    const origin = req.headers.get('origin')
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host')
    if (origin && host) {
      try {
        const originHost = new URL(origin).host
        if (originHost.toLowerCase() !== host.toLowerCase()) {
          return NextResponse.json(
            { error: 'CSRF validation failed: cross-origin request blocked.' },
            { status: 403 }
          )
        }
      } catch {
        return NextResponse.json(
          { error: 'CSRF validation failed: invalid Origin header.' },
          { status: 403 }
        )
      }
    }
  }

  const res = NextResponse.next()

  // Hardened security response headers
  res.headers.set('X-Content-Type-Options', 'nosniff')
  res.headers.set('X-Frame-Options', 'SAMEORIGIN')
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)')

  return res
}

export const config = {
  matcher: ['/api/:path*', '/((?!_next/static|_next/image|favicon.ico|icon.png|logo.png).*)'],
}
