import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('compliance:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const docType = searchParams.get('docType')
  const search = (searchParams.get('search') || '').trim().toLowerCase()
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const where: Record<string, unknown> = {
    employee: {
      deletedAt: null,
      ...(branchScope ? { branchId: branchScope } : {}),
    },
  }
  if (docType && docType !== 'ALL') where.docType = docType

  const documents = await prisma.employeeDocument.findMany({
    where,
    include: {
      employee: {
        select: { id: true, pin: true, forename: true, surname: true, contact: true },
      },
    },
    orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
  })

  const filtered = search
    ? documents.filter((d) =>
        `${d.docType} ${d.docNumber || ''} ${d.subType || ''} ${d.employee.forename} ${d.employee.surname} ${d.employee.pin}`
          .toLowerCase()
          .includes(search)
      )
    : documents

  return NextResponse.json({ documents: filtered })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const employeeId = String(body.employeeId || '').trim()
    const docType = String(body.docType || 'SIA').trim()

    if (!employeeId) {
      return NextResponse.json({ error: 'Employee is required.' }, { status: 400 })
    }

    const doc = await prisma.employeeDocument.create({
      data: {
        employeeId,
        docType,
        docNumber: body.docNumber ? String(body.docNumber).trim() : null,
        subType: body.subType ? String(body.subType).trim() : null,
        issueDate: body.issueDate ? new Date(body.issueDate) : null,
        expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
        filePath: body.filePath ? String(body.filePath).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
        verified: Boolean(body.verified),
        verifiedAt: body.verified ? new Date() : null,
      },
      include: {
        employee: { select: { id: true, pin: true, forename: true, surname: true, contact: true } },
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'EmployeeDocument',
      entityId: doc.id,
      details: { employeeId, docType, docNumber: doc.docNumber },
    })

    return NextResponse.json({ document: doc }, { status: 201 })
  } catch (err) {
    console.error('Create compliance doc error:', err)
    return NextResponse.json({ error: 'Failed to add document.' }, { status: 500 })
  }
}
