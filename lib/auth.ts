import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { cookies } from 'next/headers'
import { prisma } from './prisma'

export const SESSION_COOKIE_NAME = 'indel_session'
const SESSION_DURATION_DAYS = 7

export interface AuthUser {
  id: string
  username: string
  email: string
  fullName: string
  role: string
  permissions: string[]
  branchId: string | null
  branchName: string | null
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export async function createSession(userId: string, userAgent?: string, ipAddress?: string) {
  const token = crypto.randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000)

  await prisma.session.create({
    data: {
      token,
      userId,
      userAgent: userAgent?.slice(0, 255),
      ipAddress: ipAddress?.slice(0, 64),
      expiresAt,
    },
  })

  await prisma.user.update({
    where: { id: userId },
    data: { lastLoginAt: new Date() },
  })

  return { token, expiresAt }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  if (!token) return null

  const session = await prisma.session.findUnique({
    where: { token },
    include: {
      user: {
        include: {
          role: true,
          branch: true,
        },
      },
    },
  })

  if (!session || session.expiresAt < new Date() || !session.user.isActive || session.user.deletedAt) {
    if (session) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {})
    }
    return null
  }

  let permissions: string[] = []
  try {
    permissions = JSON.parse(session.user.role.permissions)
  } catch {
    permissions = []
  }

  return {
    id: session.user.id,
    username: session.user.username,
    email: session.user.email,
    fullName: session.user.fullName,
    role: session.user.role.name,
    permissions,
    branchId: session.user.branchId,
    branchName: session.user.branch?.name ?? 'All Branches',
  }
}

export function hasPermission(user: AuthUser | null, permission: string): boolean {
  if (!user) return false
  if (user.permissions.includes('*') || user.role === 'ADMIN') return true
  return user.permissions.includes(permission)
}

export async function logAudit(params: {
  userId?: string | null
  action: string
  entityType: string
  entityId?: string
  details?: Record<string, unknown>
}) {
  await prisma.auditLog.create({
    data: {
      userId: params.userId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      details: params.details ? JSON.stringify(params.details) : null,
    },
  })
}
