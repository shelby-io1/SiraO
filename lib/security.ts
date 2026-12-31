import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import type { AuthUser } from './auth'

// =============================================================================
// 1. IN-MEMORY LOGIN RATE LIMITER (Sliding Window)
// =============================================================================
interface RateEntry {
  count: number
  resetAt: number
}

const LOGIN_WINDOW_MS = 15 * 60 * 1000 // 15 minutes
const LOGIN_MAX_ATTEMPTS = 10

const globalForRate = globalThis as unknown as {
  __siraoLoginLimiter?: Map<string, RateEntry>
}
const loginAttempts =
  globalForRate.__siraoLoginLimiter ?? new Map<string, RateEntry>()
globalForRate.__siraoLoginLimiter = loginAttempts

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64)
  return req.headers.get('x-real-ip')?.trim().slice(0, 64) || '127.0.0.1'
}

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSecs: number } {
  const now = Date.now()
  const existing = loginAttempts.get(key)
  if (!existing || existing.resetAt <= now) {
    return { allowed: true, retryAfterSecs: 0 }
  }
  if (existing.count >= LOGIN_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSecs: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    }
  }
  return { allowed: true, retryAfterSecs: 0 }
}

export function recordLoginFailure(key: string): void {
  const now = Date.now()
  const existing = loginAttempts.get(key)
  if (!existing || existing.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS })
  } else {
    existing.count += 1
  }
}

export function clearLoginFailures(key: string): void {
  loginAttempts.delete(key)
}

// =============================================================================
// 2. CSRF / SAME-ORIGIN PROTECTION FOR STATE-CHANGING REQUESTS
// =============================================================================
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function validateSameOrigin(req: NextRequest): NextResponse | null {
  if (SAFE_METHODS.has(req.method.toUpperCase())) return null

  const origin = req.headers.get('origin')
  if (!origin) {
    // Non-browser API clients (curl, server scripts, Electron IPC) typically omit Origin
    return null
  }

  const host = req.headers.get('x-forwarded-host') || req.headers.get('host')
  if (!host) return null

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

  return null
}

// =============================================================================
// 3. BRANCH-LEVEL ACCESS ISOLATION
// =============================================================================
/**
 * Admins (or users with wildcard '*' permission or no assigned branch) can view
 * all branches or filter to any requested branch.
 * Non-admin users assigned to a specific branch are strictly scoped to their branch.
 */
export function resolveBranchScope(
  user: AuthUser,
  requestedBranchId?: string | null
): string | undefined {
  const isUnrestricted =
    user.role === 'ADMIN' || user.permissions.includes('*') || !user.branchId
  if (!isUnrestricted) {
    return user.branchId!
  }
  if (requestedBranchId && requestedBranchId !== 'ALL') {
    return requestedBranchId
  }
  return undefined
}
