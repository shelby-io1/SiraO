import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('sites:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const view = searchParams.get('view') || 'ACTIVE' // ACTIVE | DORMANT | TRASH
  const search = (searchParams.get('search') || '').trim().toLowerCase()
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const where: Record<string, unknown> = {}
  if (branchScope) where.branchId = branchScope
  if (view === 'TRASH') {
    where.deletedAt = { not: null }
  } else {
    where.deletedAt = null
    if (view === 'DORMANT') {
      where.status = 'Dormant'
    } else if (view === 'ACTIVE') {
      where.status = 'Active'
    }
  }

  const sites = await prisma.site.findMany({
    where,
    include: {
      client: { select: { id: true, name: true } },
      branch: { select: { id: true, name: true } },
      _count: { select: { positions: true } },
    },
    orderBy: { name: 'asc' },
  })

  const filtered = search
    ? sites.filter((s) =>
        `${s.sin} ${s.name} ${s.siteGroup || ''} ${s.client.name} ${s.postcode || ''} ${s.address || ''}`
          .toLowerCase()
          .includes(search)
      )
    : sites

  return NextResponse.json({ sites: filtered })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('sites:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const name = String(body.name || '').trim()
    const clientId = String(body.clientId || '').trim()

    if (!name || !clientId) {
      return NextResponse.json({ error: 'Site name and client are required.' }, { status: 400 })
    }

    let branchId = body.branchId || auth.user.branchId
    if (!branchId) {
      const firstBranch = await prisma.branch.findFirst({ where: { deletedAt: null } })
      branchId = firstBranch?.id
    }
    if (!branchId) {
      return NextResponse.json({ error: 'No active branch found.' }, { status: 400 })
    }

    const sin = String(body.sin || Math.floor(100 + Math.random() * 900)).trim()

    const site = await prisma.site.create({
      data: {
        branchId,
        clientId,
        sin,
        siteGroup: body.siteGroup ? String(body.siteGroup).trim() : null,
        name,
        address: body.address ? String(body.address).trim() : null,
        postcode: body.postcode ? String(body.postcode).trim() : null,
        contactName: body.contactName ? String(body.contactName).trim() : null,
        contactPhone: body.contactPhone ? String(body.contactPhone).trim() : null,
        instructions: body.instructions ? String(body.instructions).trim() : null,
        defaultPay: Number(body.defaultPay) || 12.5,
        defaultBill: Number(body.defaultBill) || 18.0,
        status: 'Active',
      },
      include: {
        client: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true } },
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'Site',
      entityId: site.id,
      details: { sin: site.sin, name: site.name, clientId: site.clientId },
    })

    return NextResponse.json({ site }, { status: 201 })
  } catch (err) {
    console.error('Create site error:', err)
    return NextResponse.json({ error: 'Failed to create site.' }, { status: 500 })
  }
}
