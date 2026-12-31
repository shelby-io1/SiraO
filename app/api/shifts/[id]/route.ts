import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

function timesOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  const toRange = (s: string, e: string): [number, number] => {
    const [sh, sm] = s.split(':').map(Number)
    const [eh, em] = e.split(':').map(Number)
    const start = sh * 60 + (sm || 0)
    let end = eh * 60 + (em || 0)
    if (end <= start) end += 24 * 60
    return [start, end]
  }
  const [a1, b1] = toRange(s1, e1)
  const [a2, b2] = toRange(s2, e2)
  return a1 < b2 && a2 < b1
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('roster:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const existing = await prisma.shift.findUnique({ where: { id: params.id } })
    if (!existing) {
      return NextResponse.json({ error: 'Shift not found.' }, { status: 404 })
    }

    const data: Record<string, unknown> = {}
    for (const f of ['status', 'employeeId', 'subcontractorEmployeeId', 'dutyType', 'startTime', 'endTime', 'comments', 'instructions', 'poStatus']) {
      if (body[f] !== undefined) data[f] = body[f] === '' ? null : body[f]
    }
    for (const n of ['payableAmount', 'billableAmount', 'payableExpenses', 'billableExpenses', 'penaltyDeduction', 'hours']) {
      if (body[n] !== undefined) data[n] = Number(body[n]) || 0
    }

    const nextEmployeeId =
      body.employeeId !== undefined
        ? body.employeeId === '' || body.employeeId === null
          ? null
          : String(body.employeeId)
        : existing.employeeId
    const nextStartTime = (data.startTime as string | undefined) || existing.startTime
    const nextEndTime = (data.endTime as string | undefined) || existing.endTime
    const nextStatus = (data.status as string | undefined) || existing.status

    // Enforce approved-holiday and shift-overlap validation on assignment or time change
    if (
      nextEmployeeId &&
      nextStatus !== 'Cancelled' &&
      (body.employeeId !== undefined || body.startTime !== undefined || body.endTime !== undefined)
    ) {
      const shiftDateStr = existing.shiftDate.toISOString().slice(0, 10)
      const dayStart = new Date(`${shiftDateStr}T00:00:00.000Z`)
      const dayEnd = new Date(`${shiftDateStr}T23:59:59.999Z`)

      const [approvedHoliday, otherShifts] = await Promise.all([
        prisma.holidayRequest.findFirst({
          where: {
            employeeId: nextEmployeeId,
            status: 'Approved',
            startDate: { lte: dayEnd },
            endDate: { gte: dayStart },
          },
        }),
        prisma.shift.findMany({
          where: {
            id: { not: existing.id },
            employeeId: nextEmployeeId,
            deletedAt: null,
            status: { not: 'Cancelled' },
            shiftDate: { gte: dayStart, lte: dayEnd },
          },
          include: { site: { select: { name: true } } },
        }),
      ])

      if (approvedHoliday) {
        return NextResponse.json(
          {
            error: `Holiday conflict on ${shiftDateStr}: employee has approved leave (${approvedHoliday.startDate.toISOString().slice(0, 10)} to ${approvedHoliday.endDate.toISOString().slice(0, 10)}).`,
          },
          { status: 409 }
        )
      }

      const clash = otherShifts.find((s) =>
        timesOverlap(nextStartTime, nextEndTime, s.startTime, s.endTime)
      )
      if (clash) {
        return NextResponse.json(
          {
            error: `Shift conflict on ${shiftDateStr}: employee is already assigned to "${clash.site.name}" (${clash.startTime}–${clash.endTime}).`,
          },
          { status: 409 }
        )
      }
    }

    const shift = await prisma.shift.update({
      where: { id: params.id },
      data,
    })

    await logAudit({
      userId: auth.user.id,
      action: 'UPDATE',
      entityType: 'Shift',
      entityId: shift.id,
      details: data,
    })

    return NextResponse.json({ shift })
  } catch (err) {
    console.error('Update shift error:', err)
    return NextResponse.json({ error: 'Failed to update shift.' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('roster:write')
  if (auth.error) return auth.error

  try {
    await prisma.shift.update({
      where: { id: params.id },
      data: { deletedAt: new Date() },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'DELETE',
      entityType: 'Shift',
      entityId: params.id,
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Delete shift error:', err)
    return NextResponse.json({ error: 'Failed to delete shift.' }, { status: 500 })
  }
}
