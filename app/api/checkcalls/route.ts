import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('calls:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status') || 'ALL'
  const search = (searchParams.get('search') || '').trim().toLowerCase()
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const where: Record<string, unknown> = {
    shift: {
      deletedAt: null,
      ...(branchScope ? { branchId: branchScope } : {}),
    },
  }
  if (status && status !== 'ALL') {
    if (status === 'ESCALATION_QUEUE') {
      where.status = { in: ['Missed', 'Escalated'] }
    } else {
      where.status = status
    }
  }

  const checkCalls = await prisma.checkCall.findMany({
    where,
    include: {
      shift: {
        include: {
          site: { select: { id: true, name: true, postcode: true } },
          client: { select: { id: true, name: true } },
          employee: { select: { id: true, pin: true, forename: true, surname: true, contact: true } },
        },
      },
    },
    orderBy: { scheduledTime: 'desc' },
    take: 150,
  })

  const filtered = search
    ? checkCalls.filter((c) =>
        `${c.shift.site.name} ${c.shift.client.name} ${c.shift.employee?.forename || ''} ${c.shift.employee?.surname || ''} ${c.status} ${c.escalatedTo || ''} ${c.notes || ''}`
          .toLowerCase()
          .includes(search)
      )
    : checkCalls

  return NextResponse.json({ checkCalls: filtered })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('calls:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const shiftId = String(body.shiftId || '').trim()
    const status = String(body.status || 'Completed').trim() // Scheduled | Completed | Missed | Escalated

    if (!shiftId) {
      return NextResponse.json({ error: 'shiftId is required.' }, { status: 400 })
    }

    const now = new Date()
    const checkCall = await prisma.checkCall.create({
      data: {
        shiftId,
        scheduledTime: body.scheduledTime ? new Date(body.scheduledTime) : now,
        completedTime: status === 'Completed' ? now : null,
        status,
        notes: body.notes ? String(body.notes).trim() : null,
        escalatedTo: status === 'Escalated' ? (body.escalatedTo || 'Duty Manager') : null,
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'CheckCall',
      entityId: checkCall.id,
      details: { shiftId, status },
    })

    return NextResponse.json({ checkCall }, { status: 201 })
  } catch (err) {
    console.error('CheckCall error:', err)
    return NextResponse.json({ error: 'Failed to record check call.' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth('calls:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const id = String(body.id || '').trim()
    const status = body.status ? String(body.status).trim() : undefined

    if (!id) {
      return NextResponse.json({ error: 'Check-call ID is required.' }, { status: 400 })
    }

    const data: Record<string, unknown> = {}
    if (status) {
      data.status = status
      if (status === 'Completed') data.completedTime = new Date()
      if (status === 'Escalated') data.escalatedTo = body.escalatedTo || 'Duty Manager'
    }
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes).trim() : null
    if (body.escalatedTo !== undefined) data.escalatedTo = body.escalatedTo ? String(body.escalatedTo).trim() : null

    const checkCall = await prisma.checkCall.update({
      where: { id },
      data,
    })

    await logAudit({
      userId: auth.user.id,
      action: 'UPDATE',
      entityType: 'CheckCall',
      entityId: id,
      details: data,
    })

    return NextResponse.json({ checkCall })
  } catch (err) {
    console.error('Update check call error:', err)
    return NextResponse.json({ error: 'Failed to update check call.' }, { status: 500 })
  }
}
