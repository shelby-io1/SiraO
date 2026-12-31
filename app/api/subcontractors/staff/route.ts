import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('workforce:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const filter = searchParams.get('filter') || 'ALL' // ALL | DORMANT | UNAPPROVED
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const where: Record<string, unknown> = { deletedAt: null }
  if (branchScope) where.subcontractor = { branchId: branchScope }
  if (filter === 'DORMANT') where.status = 'Dormant'
  if (filter === 'UNAPPROVED') where.approved = false

  const staff = await prisma.subcontractorEmployee.findMany({
    where,
    include: {
      subcontractor: { select: { id: true, companyName: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json({ staff })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const subcontractorId = String(body.subcontractorId || '').trim()
    const forename = String(body.forename || '').trim()
    const surname = String(body.surname || '').trim()

    if (!subcontractorId || !forename || !surname) {
      return NextResponse.json(
        { error: 'Subcontractor company, forename, and surname are required.' },
        { status: 400 }
      )
    }

    const member = await prisma.subcontractorEmployee.create({
      data: {
        subcontractorId,
        forename,
        surname,
        contact: body.contact ? String(body.contact).trim() : null,
        siaNumber: body.siaNumber ? String(body.siaNumber).trim() : null,
        siaType: body.siaType ? String(body.siaType).trim() : 'Door Supervision',
        siaExpiry: body.siaExpiry ? new Date(body.siaExpiry) : null,
        approved: Boolean(body.approved),
        status: 'Active',
      },
      include: { subcontractor: { select: { id: true, companyName: true } } },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'SubcontractorEmployee',
      entityId: member.id,
      details: { subcontractorId, name: `${forename} ${surname}` },
    })

    return NextResponse.json({ member }, { status: 201 })
  } catch (err) {
    console.error('Create sub-staff error:', err)
    return NextResponse.json({ error: 'Failed to add subcontractor employee.' }, { status: 500 })
  }
}
