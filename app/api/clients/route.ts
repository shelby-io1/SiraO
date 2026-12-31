import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('clients:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const view = searchParams.get('view') || 'ACTIVE' // ACTIVE | TRASH
  const search = (searchParams.get('search') || '').trim().toLowerCase()
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const clients = await prisma.client.findMany({
    where: {
      ...(view === 'TRASH' ? { deletedAt: { not: null } } : { deletedAt: null }),
      ...(branchScope ? { branchId: branchScope } : {}),
    },
    include: {
      branch: { select: { id: true, name: true } },
      _count: { select: { sites: true, contacts: true } },
    },
    orderBy: { name: 'asc' },
  })

  const filtered = search
    ? clients.filter((c) =>
        `${c.code} ${c.name} ${c.phone || ''} ${c.email || ''} ${c.address || ''}`
          .toLowerCase()
          .includes(search)
      )
    : clients

  return NextResponse.json({ clients: filtered })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('clients:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const name = String(body.name || '').trim()
    if (!name) {
      return NextResponse.json({ error: 'Client name is required.' }, { status: 400 })
    }

    let branchId = body.branchId || auth.user.branchId
    if (!branchId) {
      const firstBranch = await prisma.branch.findFirst({ where: { deletedAt: null } })
      branchId = firstBranch?.id
    }
    if (!branchId) {
      return NextResponse.json({ error: 'No active branch found.' }, { status: 400 })
    }

    const code = String(body.code || `CL-${Math.floor(100 + Math.random() * 900)}`).trim()

    const client = await prisma.client.create({
      data: {
        branchId,
        code,
        name,
        contactName: body.contactName ? String(body.contactName).trim() : null,
        phone: body.phone ? String(body.phone).trim() : null,
        fax: body.fax ? String(body.fax).trim() : null,
        email: body.email ? String(body.email).trim() : null,
        address: body.address ? String(body.address).trim() : null,
        billingEmail: body.billingEmail ? String(body.billingEmail).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
        status: 'Active',
      },
      include: {
        branch: { select: { id: true, name: true } },
        _count: { select: { sites: true } },
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'Client',
      entityId: client.id,
      details: { code: client.code, name: client.name },
    })

    return NextResponse.json({ client }, { status: 201 })
  } catch (err) {
    console.error('Create client error:', err)
    return NextResponse.json({ error: 'Failed to create client.' }, { status: 500 })
  }
}
