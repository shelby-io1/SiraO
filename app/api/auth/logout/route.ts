import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { getCurrentUser, logAudit, SESSION_COOKIE_NAME } from '@/lib/auth'

export async function POST() {
  try {
    const user = await getCurrentUser()
    const token = cookies().get(SESSION_COOKIE_NAME)?.value

    if (token) {
      await prisma.session.deleteMany({ where: { token } })
    }

    if (user) {
      await logAudit({
        userId: user.id,
        action: 'LOGOUT',
        entityType: 'User',
        entityId: user.id,
      })
    }

    const res = NextResponse.json({ ok: true })
    res.cookies.set(SESSION_COOKIE_NAME, '', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    })
    return res
  } catch (err) {
    console.error('Logout error:', err)
    return NextResponse.json({ error: 'Logout failed.' }, { status: 500 })
  }
}
