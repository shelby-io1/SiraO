import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('events:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const isCalloutParam = searchParams.get('isCallout')
  const search = (searchParams.get('search') || '').trim().toLowerCase()
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const where: Record<string, unknown> = {}
  if (branchScope) where.branchId = branchScope
  if (isCalloutParam === 'true') where.isCallout = true
  if (isCalloutParam === 'false') where.isCallout = false

  const events = await prisma.event.findMany({
    where,
    include: {
      branch: { select: { id: true, name: true } },
      site: { select: { id: true, name: true } },
      employee: { select: { id: true, pin: true, forename: true, surname: true } },
      subcontractor: { select: { id: true, companyName: true } },
    },
    orderBy: { eventDate: 'desc' },
  })

  const filtered = search
    ? events.filter((e) =>
        `${e.eventType} ${e.description} ${e.subjectName || ''} ${e.site?.name || ''} ${e.employee?.forename || ''} ${e.employee?.surname || ''} ${e.subcontractor?.companyName || ''}`
          .toLowerCase()
          .includes(search)
      )
    : events

  return NextResponse.json({ events: filtered })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('events:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const description = String(body.description || '').trim()
    if (!description) {
      return NextResponse.json({ error: 'Event description is required.' }, { status: 400 })
    }

    let branchId = body.branchId || auth.user.branchId
    if (!branchId) {
      const firstBranch = await prisma.branch.findFirst({ where: { deletedAt: null } })
      branchId = firstBranch?.id
    }
    if (!branchId) {
      return NextResponse.json({ error: 'No active branch found.' }, { status: 400 })
    }

    const employeeId = body.employeeId ? String(body.employeeId).trim() : null
    const subcontractorId = body.subcontractorId ? String(body.subcontractorId).trim() : null
    let subjectName = body.subjectName ? String(body.subjectName).trim() : null
    if (!subjectName && employeeId) {
      const emp = await prisma.employee.findUnique({ where: { id: employeeId }, select: { forename: true, surname: true } })
      if (emp) subjectName = `${emp.forename} ${emp.surname}`
    }
    if (!subjectName && subcontractorId) {
      const sub = await prisma.subcontractor.findUnique({ where: { id: subcontractorId }, select: { companyName: true } })
      if (sub) subjectName = sub.companyName
    }

    const event = await prisma.event.create({
      data: {
        branchId,
        siteId: body.siteId ? String(body.siteId) : null,
        employeeId,
        subcontractorId,
        eventDate: body.eventDate ? new Date(body.eventDate) : new Date(),
        eventType: body.eventType || (body.isCallout ? 'Callout' : 'Incident'),
        isCallout: Boolean(body.isCallout),
        subjectName,
        attachmentPath: body.attachmentPath ? String(body.attachmentPath).trim() : null,
        description,
        status: body.status || 'Open',
      },
      include: {
        branch: { select: { id: true, name: true } },
        site: { select: { id: true, name: true } },
        employee: { select: { id: true, pin: true, forename: true, surname: true } },
        subcontractor: { select: { id: true, companyName: true } },
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'Event',
      entityId: event.id,
      details: { eventType: event.eventType, isCallout: event.isCallout },
    })

    return NextResponse.json({ event }, { status: 201 })
  } catch (err) {
    console.error('Create event error:', err)
    return NextResponse.json({ error: 'Failed to create event.' }, { status: 500 })
  }
}
