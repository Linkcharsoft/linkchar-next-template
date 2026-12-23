import { NextResponse } from 'next/server'
import { AUTH_ERRORS, AUTHENTICATED_HOME_PATH, SESSION_COOKIE_NAME, LISTENER_COOKIE_NAME } from '@/constants/auth'
import { API_URL } from '@/constants/env'
import { captureError, captureInfo } from '@/utils/captureError'
import { decryptSession } from '@/utils/crypto'
import isRefreshRejected from '@/utils/isRefreshRejected'
import { clearSessionCookies, setSessionCookies } from '@/utils/sessionCookies'
import type { SessionType } from '@/types/auth'
import type { NextRequest } from 'next/server'

const AUTH_PATHS = new Set([
  '/login',
  '/signup',
  '/signup/email-validation',
  '/signup/confirmation',
  '/password-recovery',
  '/password-recovery/confirmation'
])
const AUTH_PATH_PREFIXES = [...AUTH_PATHS].map(p => `${p}/`)

// Links from our emails: they carry their own token, so they work with or without a session.
const EMAIL_LINK_REGEX = /^\/(?:signup\/confirmation\/[^/]+|password-recovery\/confirmation\/[^/]+\/[^/]+)$/

const PUBLIC_PATHS = new Set([
  '/',
  '/sentry-example-page' // Delete
])
// A public parent path also makes its children public ('/blog' → '/blog/my-post'). The root is excluded or everything would be.
const PUBLIC_PATH_PREFIXES = [...PUBLIC_PATHS].filter(p => p !== '/').map(p => `${p}/`)

// eslint-disable-next-line sonarjs/regex-complexity -- flat extension allowlist; readability beats micro-optimizing the alternation count
const STATIC_RESOURCES_REGEX = /\.(png|jpg|jpeg|svg|webp|ico|gif|mp4|webm|mov|woff2?|ttf|otf|eot|json|txt|xml|pdf|zip|map)$/i

// Must match `tunnelRoute` in next.config.ts — Sentry envelopes must reach the rewrite, not the login redirect.
const SENTRY_TUNNEL_PATH = '/monitoring'

const REFRESH_THRESHOLD_SECONDS = 60

// Per-instance dedup: concurrent requests in one edge worker share a single refresh.
// Cross-instance dedup isn't needed (worst case O(instances) refreshes per rotation).
const refreshInFlight = new Map<string, Promise<SessionType | null>>()
const refreshCache = new Map<string, { result: SessionType | null, timestamp: number }>()
const REFRESH_CACHE_TTL_MS = 10_000

// Pruned on use rather than by timer: a setTimeout may never fire in a frozen serverless worker.
const pruneRefreshCache = () => {
  const now = Date.now()
  for (const [key, entry] of refreshCache) {
    if (now - entry.timestamp >= REFRESH_CACHE_TTL_MS) refreshCache.delete(key)
  }
}

// Resolves null when the backend rejects the refresh token; throws on any temporary failure, which is never cached.
async function refreshAccessToken (session: SessionType): Promise<SessionType | null> {
  pruneRefreshCache()

  const cached = refreshCache.get(session.refresh)
  if (cached) return cached.result

  const inFlight = refreshInFlight.get(session.refresh)
  if (inFlight) return inFlight

  const promise = (async (): Promise<SessionType | null> => {
    const res = await fetch(`${API_URL}/api/auth/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: session.refresh }),
      cache: 'no-store'
    })

    if (isRefreshRejected(res.status)) return null
    if (!res.ok) throw new Error(`Refresh endpoint unavailable (${res.status})`)

    const data = await res.json()
    if (!data.access || !data.access_expiration) throw new Error('Refresh endpoint returned no access token')

    return {
      ...session,
      access: data.access,
      access_expiration: data.access_expiration
    }
  })()

  refreshInFlight.set(session.refresh, promise)
  try {
    const result = await promise
    refreshCache.set(session.refresh, { result, timestamp: Date.now() })
    return result
  } finally {
    refreshInFlight.delete(session.refresh)
  }
}

const isAuthPath = (pathname: string): boolean =>
  AUTH_PATHS.has(pathname) || AUTH_PATH_PREFIXES.some(prefix => pathname.startsWith(prefix))

// Static resources, API routes, Next.js chunks, and public paths skip auth entirely.
const shouldBypassProxy = (pathname: string): boolean =>
  STATIC_RESOURCES_REGEX.test(pathname) ||
  pathname.startsWith('/api') ||
  pathname.startsWith('/_next') ||
  pathname === SENTRY_TUNNEL_PATH ||
  PUBLIC_PATHS.has(pathname) ||
  PUBLIC_PATH_PREFIXES.some(prefix => pathname.startsWith(prefix))

// Only same-site relative paths, never an auth page (would bounce forever) — anything else falls back to home.
const safeNextPath = (value: string | null, base: string): string | null => {
  if (!value?.startsWith('/')) return null

  try {
    const url = new URL(value, base)
    // Dot segments can collapse into a leading `//`, which a browser reads as another host.
    if (url.origin !== new URL(base).origin || url.pathname.startsWith('//')) return null
    return isAuthPath(decodeURIComponent(url.pathname)) ? null : `${url.pathname}${url.search}${url.hash}`
  } catch {
    return null
  }
}

// Redirect to /login remembering where the user was going; optionally purging the session cookies on the way out.
function redirectToLogin (req: NextRequest, shouldClearCookies = false): NextResponse {
  const loginUrl = new URL('/login', req.url)
  const { pathname, search } = req.nextUrl
  if (pathname !== '/') loginUrl.searchParams.set('next', `${pathname}${search}`)

  const response = NextResponse.redirect(loginUrl)
  if (shouldClearCookies) clearSessionCookies(response.cookies)
  return response
}

// Drops a dead session. An email link still opens, as it would for a guest; anything else goes to /login.
function endSession (req: NextRequest): NextResponse {
  if (!EMAIL_LINK_REGEX.test(req.nextUrl.pathname)) return redirectToLogin(req, true)

  const response = NextResponse.next()
  clearSessionCookies(response.cookies)
  return response
}

// Result of the proactive-refresh phase: either keep going with an (optionally
// refreshed) session, or signal the caller to kill the session and redirect.
type ResolvedSessionType =
  | { kill: true }
  | { kill: false, session: SessionType, refreshed: boolean }

async function resolveActiveSession (session: SessionType): Promise<ResolvedSessionType> {
  try {
    const accessExp = new Date(session.access_expiration).getTime()
    const secondsLeft = (accessExp - Date.now()) / 1000

    if (secondsLeft < REFRESH_THRESHOLD_SECONDS) {
      const refreshed = await refreshAccessToken(session)
      if (!refreshed) {
        // Expected on normal expiry — info, not an error, so it doesn't eat the Sentry quota.
        captureInfo('proxy-refresh-token', AUTH_ERRORS['refresh-token'])
        return { kill: true }
      }
      return { kill: false, session: refreshed, refreshed: true }
    }
  } catch (error) {
    // Backend down, rate limited or network error: keep the session instead of logging the user out.
    captureError('proxy-refresh-unavailable', error, 'warning')
  }

  return { kill: false, session, refreshed: false }
}

export async function proxy (req: NextRequest) {
  const { pathname } = req.nextUrl

  // ⛔ Skip static resources, API routes, Next.js chunks, and public paths
  if (shouldBypassProxy(pathname)) return NextResponse.next()

  const isAuthFlow = isAuthPath(pathname)

  const authCookie = req.cookies.get(SESSION_COOKIE_NAME)
  const listenerCookie = req.cookies.get(LISTENER_COOKIE_NAME)

  // 🔄 If only one of the two auth cookies exists, the pair is corrupt — purge both.
  // Boolean(a) !== Boolean(b) is XOR: true iff exactly one cookie is present.
  if (Boolean(authCookie) !== Boolean(listenerCookie)) return endSession(req)

  // 🔄 No session at all
  if (!authCookie) {
    if (!isAuthFlow) return redirectToLogin(req)
    return NextResponse.next()
  }

  // 🔓 Decrypt session
  let session: SessionType | null = null
  try {
    session = await decryptSession(authCookie.value)
  } catch (error) {
    // Rotated AUTH_SECRET or a tampered cookie — worth seeing, but the user just gets logged out.
    captureError('proxy-session-decrypt', error, 'warning')
  }

  if (!session) {
    if (isAuthFlow) {
      const response = NextResponse.next()
      clearSessionCookies(response.cookies)
      return response
    }
    return redirectToLogin(req, true)
  }

  // ♻️ Proactive refresh — keeps access token alive ahead of expiry
  const resolved = await resolveActiveSession(session)
  if (resolved.kill) return endSession(req)

  // ✅ Authenticated: auth-flow paths bounce to where the user was going (or home), protected routes and email links proceed
  const nextPath = safeNextPath(req.nextUrl.searchParams.get('next'), req.url)
  const response = isAuthFlow && !EMAIL_LINK_REGEX.test(pathname)
    ? NextResponse.redirect(new URL(nextPath ?? AUTHENTICATED_HOME_PATH, req.url))
    : NextResponse.next()
  if (resolved.refreshed) await setSessionCookies(response.cookies, resolved.session)
  return response
}

export const config = {
  // Never invoked for static files, Next internals, API routes or the Sentry tunnel — none of them needs auth.
  // eslint-disable-next-line unicorn/prefer-string-raw -- Next parses this export statically: it must stay a plain string literal
  matcher: ['/((?!api|_next|monitoring|.*\\.(?:png|jpg|jpeg|svg|webp|ico|gif|mp4|webm|mov|woff2?|ttf|otf|eot|json|txt|xml|pdf|zip|map)$).*)']
}
