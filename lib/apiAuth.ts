import { NextResponse } from 'next/server'
import { getCurrentUser, hasPermission, type AuthUser } from './auth'

export async function requireAuth(
  permission?: string
): Promise<{ user: AuthUser; error?: never } | { user?: never; error: NextResponse }> {
  const user = await getCurrentUser()
  if (!user) {
    return {
      error: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    }
  }
  if (permission && !hasPermission(user, permission)) {
    return {
      error: NextResponse.json(
        { error: `Permission denied: requires ${permission}` },
        { status: 403 }
      ),
    }
  }
  return { user }
}
