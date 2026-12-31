import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('workforce:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const view = searchParams.get('view') || 'ACTIVE' // ACTIVE | TRASH
  const search = (searchParams.get('search') || '').trim().toLowerCase()
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const subcontractors = await prisma.subcontractor.findMany({
    where: {
      ...(view === 'TRASH' ? { deletedAt: { not: null } } : { deletedAt: null }),
      ...(branchScope ? { branchId: branchScope } : {}),
    },
    include: {
      branch: { select: { id: true, name: true } },
      staff: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' } },
    },
    orderBy: { companyName: 'asc' },
  })

  const filtered = search
    ? subcontractors.filter((s) =>
        `${s.companyName} ${s.contactName || ''} ${s.phone || ''} ${s.email || ''}`
          .toLowerCase()
          .includes(search)
      )
    : subcontractors

  return NextResponse.json({ subcontractors: filtered })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const companyName = String(body.companyName || '').trim()
    if (!companyName) {
      return NextResponse.json({ error: 'Company name is required.' }, { status: 400 })
    }

    let branchId = body.branchId || auth.user.branchId
    if (!branchId) {
      const firstBranch = await prisma.branch.findFirst({ where: { deletedAt: null } })
      branchId = firstBranch?.id
    }
    if (!branchId) {
      return NextResponse.json({ error: 'No active branch found.' }, { status: 400 })
    }

    const subcontractor = await prisma.subcontractor.create({
      data: {
        branchId,
        companyName,
        contactName: body.contactName ? String(body.contactName).trim() : null,
        phone: body.phone ? String(body.phone).trim() : null,
        email: body.email ? String(body.email).trim() : null,
        address: body.address ? String(body.address).trim() : null,
        status: 'Active',
      },
      include: { staff: true },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'Subcontractor',
      entityId: subcontractor.id,
      details: { companyName },
    })

    return NextResponse.json({ subcontractor }, { status: 201 })
  } catch (err) {
    console.error('Create subcontractor error:', err)
    return NextResponse.json({ error: 'Failed to create subcontractor.' }, { status: 500 })
  }
}
