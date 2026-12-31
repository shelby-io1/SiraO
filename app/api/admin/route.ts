import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { hashPassword, logAudit } from '@/lib/auth'

const CORE_USER_ROLES = [
  {
    name: 'ADMIN',
    description: 'Full system access across all branches, finance, permissions, and settings',
    permissions: JSON.stringify(['*']),
  },
  {
    name: 'STAFF',
    description: 'Staff member access for roster, attendance book-on/off, check calls, events, and compliance',
    permissions: JSON.stringify([
      'dashboard:read', 'roster:read', 'calls:read', 'calls:write',
      'events:read', 'events:write', 'compliance:read',
    ]),
  },
  {
    name: 'CLIENT',
    description: 'Client portal access for sites, roster, events, and reports',
    permissions: JSON.stringify([
      'dashboard:read', 'sites:read', 'roster:read', 'events:read', 'reports:read',
    ]),
  },
  {
    name: 'SUBCONTRACTOR',
    description: 'Subcontractor partner access for workforce, roster, and compliance',
    permissions: JSON.stringify([
      'dashboard:read', 'workforce:read', 'roster:read', 'compliance:read',
    ]),
  },
] as const

const ROLE_ORDER = ['ADMIN', 'STAFF', 'CLIENT', 'SUBCONTRACTOR']

async function ensureCoreRoles() {
  for (const role of CORE_USER_ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: {},
      create: role,
    })
  }
}

function parseConfigs(rows: { category: string; name: string }[]) {
  const configs: Record<string, Record<string, string>> = {}
  for (const row of rows) {
    if (!row.category.startsWith('CONFIG:')) continue
    const parts = row.category.split(':')
    if (parts.length < 3) continue
    const section = parts[1]
    const key = parts.slice(2).join(':')
    if (!configs[section]) configs[section] = {}
    configs[section][key] = row.name
  }
  return configs
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth('permissions:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const scope = searchParams.get('scope') || 'ALL'

  if (scope === 'SETTINGS') {
    const allSettings = await prisma.masterSetting.findMany({
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    })
    return NextResponse.json({
      settings: allSettings.filter((s) => !s.category.startsWith('CONFIG:')),
      configs: parseConfigs(allSettings),
    })
  }

  await ensureCoreRoles()

  const [users, rawRoles, branches, sessions, allSettings, company] = await Promise.all([
    prisma.user.findMany({
      where: { deletedAt: null },
      include: { role: true, branch: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.role.findMany({
      where: { name: { not: 'MANAGER' } },
      orderBy: { name: 'asc' },
    }),
    prisma.branch.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } }),
    prisma.session.findMany({
      include: { user: { select: { username: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.masterSetting.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] }),
    prisma.company.findFirst(),
  ])

  const roles = [...rawRoles].sort((a, b) => {
    const ai = ROLE_ORDER.indexOf(a.name)
    const bi = ROLE_ORDER.indexOf(b.name)
    if (ai !== -1 && bi !== -1) return ai - bi
    if (ai !== -1) return -1
    if (bi !== -1) return 1
    return a.name.localeCompare(b.name)
  })

  return NextResponse.json({
    users: users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email,
      fullName: u.fullName,
      role: u.role.name,
      branch: u.branch?.name || 'All Branches',
      isActive: u.isActive,
      lastLoginAt: u.lastLoginAt,
    })),
    roles,
    branches,
    sessions,
    settings: allSettings.filter((s) => !s.category.startsWith('CONFIG:')),
    configs: parseConfigs(allSettings),
    company,
  })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('permissions:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const action = String(body.action || '')

    if (action === 'CREATE_USER') {
      const username = String(body.username || '').trim()
      const email = String(body.email || '').trim()
      const fullName = String(body.fullName || '').trim()
      const password = String(body.password || '')
      const roleId = String(body.roleId || '')

      if (!username || !email || !fullName || !password || !roleId) {
        return NextResponse.json({ error: 'All user fields are required.' }, { status: 400 })
      }

      const selectedRole = await prisma.role.findUnique({ where: { id: roleId } })
      if (!selectedRole || !ROLE_ORDER.includes(selectedRole.name)) {
        return NextResponse.json({ error: 'Invalid role selected.' }, { status: 400 })
      }

      const passwordHash = await hashPassword(password)
      const user = await prisma.user.create({
        data: {
          username,
          email,
          fullName,
          passwordHash,
          roleId,
          branchId: body.branchId || null,
        },
      })

      await logAudit({
        userId: auth.user.id,
        action: 'CREATE',
        entityType: 'User',
        entityId: user.id,
        details: { username },
      })
      return NextResponse.json({ user: { id: user.id, username: user.username } }, { status: 201 })
    }

    if (action === 'FORCE_LOGOUT') {
      const sessionId = String(body.sessionId || '')
      await prisma.session.delete({ where: { id: sessionId } })
      await logAudit({
        userId: auth.user.id,
        action: 'FORCE_LOGOUT',
        entityType: 'Session',
        entityId: sessionId,
      })
      return NextResponse.json({ ok: true })
    }

    if (action === 'CREATE_SETTING') {
      const category = String(body.category || 'DUTY_TYPE').trim()
      const name = String(body.name || '').trim()
      if (!name) return NextResponse.json({ error: 'Setting name is required.' }, { status: 400 })
      const setting = await prisma.masterSetting.create({ data: { category, name } })
      return NextResponse.json({ setting }, { status: 201 })
    }

    if (action === 'CREATE_BRANCH') {
      const name = String(body.name || '').trim()
      const code = String(body.code || '').trim().toUpperCase()
      if (!name || !code) {
        return NextResponse.json({ error: 'Branch name and code are required.' }, { status: 400 })
      }
      const company = await prisma.company.findFirst()
      if (!company) return NextResponse.json({ error: 'Company record missing.' }, { status: 400 })
      const branch = await prisma.branch.create({
        data: {
          companyId: company.id,
          name,
          code,
          address: body.address ? String(body.address).trim() : null,
          phone: body.phone ? String(body.phone).trim() : null,
        },
      })
      await logAudit({ userId: auth.user.id, action: 'CREATE', entityType: 'Branch', entityId: branch.id, details: { name, code } })
      return NextResponse.json({ branch }, { status: 201 })
    }

    if (action === 'UPDATE_COMPANY') {
      const existing = await prisma.company.findFirst()
      if (!existing) return NextResponse.json({ error: 'Company not found.' }, { status: 404 })
      const company = await prisma.company.update({
        where: { id: existing.id },
        data: {
          name: body.name ? String(body.name).trim() : existing.name,
          regNumber: body.regNumber !== undefined ? String(body.regNumber).trim() : existing.regNumber,
          vatNumber: body.vatNumber !== undefined ? String(body.vatNumber).trim() : existing.vatNumber,
          email: body.email !== undefined ? String(body.email).trim() : existing.email,
          phone: body.phone !== undefined ? String(body.phone).trim() : existing.phone,
          address: body.address !== undefined ? String(body.address).trim() : existing.address,
        },
      })
      await logAudit({ userId: auth.user.id, action: 'UPDATE', entityType: 'Company', entityId: company.id })
      return NextResponse.json({ company })
    }

    if (action === 'SAVE_SECTION_CONFIG') {
      const section = String(body.section || '').trim().toUpperCase()
      const values = body.values as Record<string, unknown> | undefined
      if (!section || !values || typeof values !== 'object') {
        return NextResponse.json({ error: 'Section and values are required.' }, { status: 400 })
      }

      const entries = Object.entries(values)
      await prisma.$transaction(async (tx) => {
        for (const [key, rawVal] of entries) {
          const category = `CONFIG:${section}:${key}`
          const strVal = String(rawVal ?? '')
          const existing = await tx.masterSetting.findFirst({ where: { category } })
          if (existing) {
            await tx.masterSetting.update({
              where: { id: existing.id },
              data: { name: strVal, isActive: true },
            })
          } else {
            await tx.masterSetting.create({
              data: { category, name: strVal, isActive: true },
            })
          }
        }
      })

      await logAudit({
        userId: auth.user.id,
        action: 'UPDATE',
        entityType: 'SystemConfig',
        entityId: section,
        details: { section, keys: entries.map(([k]) => k) },
      })
      return NextResponse.json({ ok: true })
    }

    if (action === 'TOGGLE_SETTING') {
      const id = String(body.id || '')
      const current = await prisma.masterSetting.findUnique({ where: { id } })
      if (!current) return NextResponse.json({ error: 'Setting not found.' }, { status: 404 })
      const setting = await prisma.masterSetting.update({
        where: { id },
        data: { isActive: !current.isActive },
      })
      return NextResponse.json({ setting })
    }

    return NextResponse.json({ error: 'Unknown admin action.' }, { status: 400 })
  } catch (err) {
    console.error('Admin action error:', err)
    return NextResponse.json({ error: 'Failed to process admin request.' }, { status: 500 })
  }
}
