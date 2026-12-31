import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('workforce:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const subcontractorEmployeeId = searchParams.get('subcontractorEmployeeId')
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const where: Record<string, unknown> = {
    subcontractorEmployee: {
      deletedAt: null,
      ...(branchScope ? { subcontractor: { branchId: branchScope } } : {}),
    },
  }
  if (subcontractorEmployeeId) {
    where.subcontractorEmployeeId = subcontractorEmployeeId
  }

  const documents = await prisma.subcontractorDocument.findMany({
    where,
    include: {
      subcontractorEmployee: {
        include: { subcontractor: { select: { id: true, companyName: true } } },
      },
    },
    orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
  })

  return NextResponse.json({ documents })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const subcontractorEmployeeId = String(body.subcontractorEmployeeId || '').trim()
    const docType = String(body.docType || 'SIA').trim()
    if (!subcontractorEmployeeId) {
      return NextResponse.json({ error: 'Subcontractor employee is required.' }, { status: 400 })
    }

    const doc = await prisma.subcontractorDocument.create({
      data: {
        subcontractorEmployeeId,
        docType,
        docNumber: body.docNumber ? String(body.docNumber).trim() : null,
        subType: body.subType ? String(body.subType).trim() : null,
        issueDate: body.issueDate ? new Date(body.issueDate) : null,
        expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
        filePath: body.filePath ? String(body.filePath).trim() : null,
        verified: Boolean(body.verified),
        verifiedAt: body.verified ? new Date() : null,
        notes: body.notes ? String(body.notes).trim() : null,
      },
      include: {
        subcontractorEmployee: {
          include: { subcontractor: { select: { id: true, companyName: true } } },
        },
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'SubcontractorDocument',
      entityId: doc.id,
      details: { subcontractorEmployeeId, docType },
    })

    return NextResponse.json({ document: doc }, { status: 201 })
  } catch (err) {
    console.error('Create sub doc error:', err)
    return NextResponse.json({ error: 'Failed to save subcontractor document.' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const id = String(body.id || '').trim()
    if (!id) return NextResponse.json({ error: 'Document ID is required.' }, { status: 400 })

    const verified = Boolean(body.verified)
    const document = await prisma.subcontractorDocument.update({
      where: { id },
      data: { verified, verifiedAt: verified ? new Date() : null },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'VERIFY',
      entityType: 'SubcontractorDocument',
      entityId: id,
      details: { verified },
    })

    return NextResponse.json({ document })
  } catch (err) {
    console.error('Verify sub doc error:', err)
    return NextResponse.json({ error: 'Failed to update document.' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id') || ''
    if (!id) return NextResponse.json({ error: 'Document ID is required.' }, { status: 400 })

    await prisma.subcontractorDocument.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Delete sub doc error:', err)
    return NextResponse.json({ error: 'Failed to delete document.' }, { status: 500 })
  }
}
