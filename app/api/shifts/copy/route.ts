import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

function getMondayUtc(isoDate: string): Date {
  const d = new Date(`${isoDate}T00:00:00.000Z`)
  const day = d.getUTCDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setUTCDate(d.getUTCDate() + diff)
  return d
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('roster:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const mode = String(body.mode || 'CLIENT').toUpperCase() // CLIENT | STAFF | SUB
    const sourceWeekStr = String(body.sourceWeekStart || '').trim()
    const targetWeekStr = String(body.targetWeekStart || '').trim()
    const customiseCopy = String(body.customiseCopy || 'AS_IS') // AS_IS | UNCONFIRMED | UNASSIGNED | CONFIRMED_ONLY

    if (!sourceWeekStr || !targetWeekStr) {
      return NextResponse.json(
        { error: 'Source week and target week are required.' },
        { status: 400 }
      )
    }

    const sourceMonday = getMondayUtc(sourceWeekStr)
    const targetMonday = getMondayUtc(targetWeekStr)

    if (Number.isNaN(sourceMonday.getTime()) || Number.isNaN(targetMonday.getTime())) {
      return NextResponse.json({ error: 'Invalid date format.' }, { status: 400 })
    }

    if (sourceMonday.getTime() === targetMonday.getTime()) {
      return NextResponse.json(
        { error: 'Target week must be different from the current source week.' },
        { status: 400 }
      )
    }

    const sourceSunday = new Date(sourceMonday)
    sourceSunday.setUTCDate(sourceSunday.getUTCDate() + 6)
    sourceSunday.setUTCHours(23, 59, 59, 999)

    const targetSunday = new Date(targetMonday)
    targetSunday.setUTCDate(targetSunday.getUTCDate() + 6)
    targetSunday.setUTCHours(23, 59, 59, 999)

    const where: Record<string, unknown> = {
      deletedAt: null,
      status: { not: 'Cancelled' },
      shiftDate: { gte: sourceMonday, lte: sourceSunday },
    }

    if (body.branchId && body.branchId !== 'ALL') {
      where.branchId = String(body.branchId)
    }

    if (mode === 'CLIENT') {
      if (body.clientId && body.clientId !== 'ALL') where.clientId = String(body.clientId)
      if (body.siteId && body.siteId !== 'ALL') where.siteId = String(body.siteId)
      if (body.siteGroup && body.siteGroup !== 'ALL') {
        where.site = { siteGroup: String(body.siteGroup) }
      }
    } else if (mode === 'STAFF') {
      if (body.employeeId && body.employeeId !== 'ALL') {
        where.employeeId = String(body.employeeId)
      } else if (body.guardGroupId && body.guardGroupId !== 'ALL') {
        where.employee = { guardGroupId: String(body.guardGroupId) }
      } else {
        where.employeeId = { not: null }
      }
    } else if (mode === 'SUB') {
      if (body.subcontractorEmployeeId && body.subcontractorEmployeeId !== 'ALL') {
        where.subcontractorEmployeeId = String(body.subcontractorEmployeeId)
      } else if (body.subcontractorId && body.subcontractorId !== 'ALL') {
        where.subcontractorEmployee = { subcontractorId: String(body.subcontractorId) }
      } else {
        where.subcontractorEmployeeId = { not: null }
      }
    }

    if (customiseCopy === 'CONFIRMED_ONLY') {
      where.status = { in: ['Confirmed', 'Completed'] }
    }

    const sourceShifts = await prisma.shift.findMany({
      where,
      orderBy: [{ shiftDate: 'asc' }, { startTime: 'asc' }],
    })

    if (sourceShifts.length === 0) {
      return NextResponse.json(
        { error: 'No matching shifts found in the current week to copy.' },
        { status: 404 }
      )
    }

    // Fetch existing shifts in target week to avoid accidental exact duplicates
    const existingTargetShifts = await prisma.shift.findMany({
      where: {
        deletedAt: null,
        shiftDate: { gte: targetMonday, lte: targetSunday },
      },
      select: {
        siteId: true,
        shiftDate: true,
        startTime: true,
        endTime: true,
        employeeId: true,
        subcontractorEmployeeId: true,
      },
    })

    const existingKeys = new Set(
      existingTargetShifts.map(
        (s) =>
          `${s.siteId}|${s.shiftDate.toISOString().slice(0, 10)}|${s.startTime}|${s.endTime}|${s.employeeId || ''}|${s.subcontractorEmployeeId || ''}`
      )
    )

    const deltaMs = targetMonday.getTime() - sourceMonday.getTime()
    const toCreate = []
    let skippedCount = 0

    for (const s of sourceShifts) {
      const targetDate = new Date(s.shiftDate.getTime() + deltaMs)
      const nextEmployeeId = customiseCopy === 'UNASSIGNED' ? null : s.employeeId
      const nextSubId = customiseCopy === 'UNASSIGNED' ? null : s.subcontractorEmployeeId
      const nextStatus =
        customiseCopy === 'UNCONFIRMED' || customiseCopy === 'UNASSIGNED'
          ? 'Unconfirmed'
          : customiseCopy === 'CONFIRMED_ONLY'
            ? 'Confirmed'
            : s.status === 'Completed'
              ? 'Confirmed'
              : s.status

      const key = `${s.siteId}|${targetDate.toISOString().slice(0, 10)}|${s.startTime}|${s.endTime}|${nextEmployeeId || ''}|${nextSubId || ''}`
      if (existingKeys.has(key)) {
        skippedCount++
        continue
      }
      existingKeys.add(key)

      toCreate.push({
        branchId: s.branchId,
        clientId: s.clientId,
        siteId: s.siteId,
        employeeId: nextEmployeeId,
        subcontractorEmployeeId: nextSubId,
        dutyType: s.dutyType,
        shiftDate: targetDate,
        startTime: s.startTime,
        endTime: s.endTime,
        hours: s.hours,
        breakMinutes: s.breakMinutes,
        payableRateType: s.payableRateType,
        payableAmount: s.payableAmount,
        payableExpenses: s.payableExpenses,
        billableRateType: s.billableRateType,
        billableAmount: s.billableAmount,
        billableExpenses: s.billableExpenses,
        penaltyDeduction: 0,
        checkCallIntervalMins: s.checkCallIntervalMins,
        isUnpaid: s.isUnpaid,
        isTraining: s.isTraining,
        status: nextStatus,
        poStatus: s.poStatus,
        comments: s.comments,
        instructions: s.instructions,
      })
    }

    if (toCreate.length > 0) {
      await prisma.$transaction(toCreate.map((data) => prisma.shift.create({ data })))
    }

    await logAudit({
      userId: auth.user.id,
      action: 'COPY_ROSTER',
      entityType: 'Shift',
      details: {
        mode,
        sourceWeekStart: sourceMonday.toISOString().slice(0, 10),
        targetWeekStart: targetMonday.toISOString().slice(0, 10),
        customiseCopy,
        createdCount: toCreate.length,
        skippedCount,
      },
    })

    return NextResponse.json({
      ok: true,
      createdCount: toCreate.length,
      skippedCount,
      targetWeekStart: targetMonday.toISOString().slice(0, 10),
    })
  } catch (err) {
    console.error('Copy roster error:', err)
    return NextResponse.json({ error: 'Failed to copy roster shifts.' }, { status: 500 })
  }
}
