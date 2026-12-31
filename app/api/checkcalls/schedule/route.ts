import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

/**
 * Automated Check-Call Scheduler
 * Generates scheduled check-call slots for all shifts on the requested date based on
 * each shift's `checkCallIntervalMins` setting, skipping slots that already exist.
 * Can be called manually from the Control Room board or triggered by cron / Celery beat.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAuth('calls:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json().catch(() => ({}))
    const dateStr = String(body.date || new Date().toISOString().slice(0, 10)).trim()
    const dayStart = new Date(`${dateStr}T00:00:00.000Z`)
    const dayEnd = new Date(`${dateStr}T23:59:59.999Z`)
    const branchScope = resolveBranchScope(auth.user, body.branchId)

    const shifts = await prisma.shift.findMany({
      where: {
        deletedAt: null,
        status: { not: 'Cancelled' },
        shiftDate: { gte: dayStart, lte: dayEnd },
        ...(branchScope ? { branchId: branchScope } : {}),
      },
      include: {
        checkCalls: { select: { scheduledTime: true } },
      },
    })

    const toCreate: { shiftId: string; scheduledTime: Date; status: string }[] = []

    for (const shift of shifts) {
      const intervalMins = Math.max(15, shift.checkCallIntervalMins || 60)
      const [sh, sm] = shift.startTime.split(':').map(Number)
      const [eh, em] = shift.endTime.split(':').map(Number)
      const startDateTime = new Date(`${dateStr}T00:00:00.000Z`)
      startDateTime.setUTCHours(sh || 0, sm || 0, 0, 0)
      const endDateTime = new Date(`${dateStr}T00:00:00.000Z`)
      endDateTime.setUTCHours(eh || 0, em || 0, 0, 0)
      if (endDateTime <= startDateTime) {
        endDateTime.setUTCDate(endDateTime.getUTCDate() + 1)
      }

      const existingTimestamps = new Set(
        shift.checkCalls.map((c) => Math.floor(c.scheduledTime.getTime() / 60000))
      )

      const cursor = new Date(startDateTime.getTime() + intervalMins * 60000)
      let slotsForShift = 0
      while (cursor < endDateTime && slotsForShift < 24) {
        const key = Math.floor(cursor.getTime() / 60000)
        if (!existingTimestamps.has(key)) {
          toCreate.push({
            shiftId: shift.id,
            scheduledTime: new Date(cursor),
            status: 'Scheduled',
          })
          existingTimestamps.add(key)
        }
        cursor.setUTCMinutes(cursor.getUTCMinutes() + intervalMins)
        slotsForShift++
      }
    }

    if (toCreate.length > 0) {
      await prisma.$transaction(
        toCreate.map((data) => prisma.checkCall.create({ data }))
      )
    }

    await logAudit({
      userId: auth.user.id,
      action: 'SCHEDULE_CHECK_CALLS',
      entityType: 'CheckCall',
      details: { dateStr, shiftCount: shifts.length, createdCount: toCreate.length },
    })

    return NextResponse.json({
      ok: true,
      date: dateStr,
      shiftCount: shifts.length,
      createdCount: toCreate.length,
    })
  } catch (err) {
    console.error('Schedule check-calls error:', err)
    return NextResponse.json({ error: 'Failed to schedule check calls.' }, { status: 500 })
  }
}
