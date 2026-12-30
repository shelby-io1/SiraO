import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import {
  verifyPassword,
  createSession,
  logAudit,
  SESSION_COOKIE_NAME,
} from '@/lib/auth'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const identifier = String(body.username || '').trim()
    const password = String(body.password || '')

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Username and password are required.' },
        { status: 400 }
      )
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
        deletedAt: null,
      },
      include: {
        role: true,
        branch: true,
      },
    })

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: 'Invalid credentials or account disabled.' },
        { status: 401 }
      )
    }

    const valid = await verifyPassword(password, user.passwordHash)
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid username or password.' },
        { status: 401 }
      )
    }

    const { token, expiresAt } = await createSession(
      user.id,
      req.headers.get('user-agent') || undefined,
      req.headers.get('x-forwarded-for') || '127.0.0.1'
    )

    await logAudit({
      userId: user.id,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user.id,
      details: { username: user.username, role: user.role.name },
    })

    let permissions: string[] = []
    try {
      permissions = JSON.parse(user.role.permissions)
    } catch {
      permissions = []
    }

    const res = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role.name,
        permissions,
        branchId: user.branchId,
        branchName: user.branch?.name ?? 'All Branches',
      },
    })

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      expires: expiresAt,
    })

    return res
  } catch (err) {
    console.error('Login error:', err)
    return NextResponse.json(
      { error: 'Authentication service error.' },
      { status: 500 }
    )
  }
}
