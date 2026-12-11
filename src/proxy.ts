import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"
import { mobileEntryTarget } from "./lib/pwa/entry"
import { sessionWithinPolicy } from "./lib/auth/session-policy"

// Rutas públicas que no requieren autenticación
const publicRoutes = ['/', '/auth/login', '/auth/register']

export default withAuth(
  function proxy(req) {
    const { pathname } = req.nextUrl
    
    // Verificar si el usuario está intentando acceder a rutas de auth cuando ya está autenticado
    // Misma regla que `authorized`: un token viejo/revocado no cuenta, si no /auth <-> /dashboard entran en bucle
    const token = req.nextauth.token
    const authenticated = Boolean(token?.id && sessionWithinPolicy(token.sessionStartedAt))
    const entry = mobileEntryTarget(pathname, req.headers.get('user-agent') ?? '', req.nextUrl.searchParams.get('pwa') === '1', authenticated)
    if (entry) return NextResponse.redirect(new URL(entry, req.url))
    if (token?.id && sessionWithinPolicy(token.sessionStartedAt) && pathname.startsWith('/auth/')) {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    }
    
    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl
        
        // Rutas públicas no requieren autenticación
        if (publicRoutes.includes(pathname)) {
          return true
        }
        
        // Si está intentando acceder a rutas de auth, no requiere autenticación
        if (pathname.startsWith('/auth/')) {
          return true
        }
        
        // Para otras rutas, requiere token (usuario autenticado)
        return Boolean(token?.id) && sessionWithinPolicy(token?.sessionStartedAt)
      },
    },
  }
)

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (las rutas API manejan auth dentro del handler)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - robots.txt / sitemap.xml / llms.txt / opengraph-image (SEO: crawlers sin sesion)
     * - manifest.json / sw.js / workbox-*.js (la PWA los pide sin sesion;
     *   si pasan por el middleware se redirigen al login y no se instala)
     * - public files (public directory)
     */
    '/((?!api|\\.well-known/oauth-protected-resource|\\.well-known/oauth-authorization-server|_next/static|_next/image|favicon.ico|manifest.json|robots.txt|sitemap.xml|llms.txt|llms-full.txt|opengraph-image|twitter-image|sw.js|workbox-.*\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|json|webmanifest|txt|xml)$).*)',
  ],
}
