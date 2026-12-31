import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

function calcShiftHours(startTime: string, endTime: string, breakMinutes = 0): number {
  const [sh, sm] = startTime.split(':').map(Number)
  const [eh, em] = endTime.split(':').map(Number)
  if (Number.isNaN(sh) || Number.isNaN(eh)) return 0
  let startMins = sh * 60 + (sm || 0)
  let endMins = eh * 60 + (em || 0)
  if (endMins <= startMins) endMins += 24 * 60 // overnight shift
  const netMins = Math.max(0, endMins - startMins - breakMinutes)
  return Math.round((netMins / 60) * 100) / 100
}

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

export async function GET(req: NextRequest) {
  const auth = await requireAuth('roster:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const dateFrom = searchParams.get('dateFrom')
  const dateTo = searchParams.get('dateTo')
  const branchId = searchParams.get('branchId')
  const clientId = searchParams.get('clientId')
  const siteGroup = searchParams.get('siteGroup')
  const siteIdsParam = searchParams.get('siteIds')
  const dutyType = searchParams.get('dutyType')
  const status = searchParams.get('status')
  const guardGroupId = searchParams.get('guardGroupId')
  const employeeId = searchParams.get('employeeId')
  const subcontractorId = searchParams.get('subcontractorId')
  const subcontractorEmployeeId = searchParams.get('subcontractorEmployeeId')

  const where: Record<string, unknown> = { deletedAt: null }
  const branchScope = resolveBranchScope(auth.user, branchId)
  if (branchScope) where.branchId = branchScope
  if (clientId && clientId !== 'ALL') where.clientId = clientId
  if (siteGroup && siteGroup !== 'ALL') where.site = { siteGroup }
  if (siteIdsParam) {
    const ids = siteIdsParam
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (ids.length > 0) where.siteId = { in: ids }
  }
  if (dutyType && dutyType !== 'ALL') where.dutyType = dutyType
  if (status && status !== 'ALL') {
    if (status === 'UNASSIGNED') {
      where.employeeId = null
      where.subcontractorEmployeeId = null
    } else {
      where.status = status
    }
  }
  if (employeeId && employeeId !== 'ALL') where.employeeId = employeeId
  if (guardGroupId && guardGroupId !== 'ALL') {
    where.employee = { guardGroupId }
  }
  if (subcontractorEmployeeId && subcontractorEmployeeId !== 'ALL') {
    where.subcontractorEmployeeId = subcontractorEmployeeId
  } else if (subcontractorId && subcontractorId !== 'ALL') {
    where.subcontractorEmployee = { subcontractorId }
  }
  if (dateFrom || dateTo) {
    where.shiftDate = {
      ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
      ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
    }
  }

  const shifts = await prisma.shift.findMany({
    where,
    include: {
      branch: { select: { id: true, name: true } },
      client: { select: { id: true, name: true } },
      site: { select: { id: true, name: true, sin: true, siteGroup: true, postcode: true, address: true, instructions: true } },
      employee: { select: { id: true, pin: true, forename: true, surname: true, contact: true, siaNumber: true, guardGroupId: true } },
      subcontractorEmployee: {
        select: {
          id: true,
          forename: true,
          surname: true,
          subcontractorId: true,
          subcontractor: { select: { id: true, companyName: true } },
        },
      },
      attendance: true,
      checkCalls: { orderBy: { scheduledTime: 'asc' } },
    },
    orderBy: [{ shiftDate: 'asc' }, { startTime: 'asc' }],
  })

  return NextResponse.json({ shifts })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('roster:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const siteId = String(body.siteId || '').trim()
    const startDateStr = String(body.startDate || '').trim()
    const endDateStr = String(body.endDate || startDateStr).trim()
    const startTime = String(body.startTime || '08:00').trim()
    const endTime = String(body.endTime || '20:00').trim()
    const employeeId = body.employeeId ? String(body.employeeId).trim() : null
    const subcontractorEmployeeId = body.subcontractorEmployeeId ? String(body.subcontractorEmployeeId).trim() : null

    if (!siteId || !startDateStr) {
      return NextResponse.json({ error: 'Site and start date are required.' }, { status: 400 })
    }

    const site = await prisma.site.findUnique({ where: { id: siteId } })
    if (!site || site.deletedAt) {
      return NextResponse.json({ error: 'Selected site not found.' }, { status: 404 })
    }

    const breakMinutes = Number(body.breakMinutes) || 0
    const hours = calcShiftHours(startTime, endTime, breakMinutes)
    const startD = new Date(`${startDateStr}T00:00:00.000Z`)
    const endD = new Date(`${endDateStr}T00:00:00.000Z`)
    if (endD < startD) {
      return NextResponse.json({ error: 'End date cannot be before start date.' }, { status: 400 })
    }

    const dates: Date[] = []
    const cur = new Date(startD)
    while (cur <= endD && dates.length < 31) {
      dates.push(new Date(cur))
      cur.setUTCDate(cur.getUTCDate() + 1)
    }

    // Conflict & Approved Holiday validation for assigned employee across all generated dates
    if (employeeId) {
      const [existing, approvedHolidays] = await Promise.all([
        prisma.shift.findMany({
          where: {
            employeeId,
            deletedAt: null,
            status: { not: 'Cancelled' },
            shiftDate: { gte: startD, lte: new Date(endD.getTime() + 86399000) },
          },
          include: { site: { select: { name: true } } },
        }),
        prisma.holidayRequest.findMany({
          where: {
            employeeId,
            status: 'Approved',
            startDate: { lte: new Date(endD.getTime() + 86399000) },
            endDate: { gte: startD },
          },
        }),
      ])

      for (const d of dates) {
        const dStr = d.toISOString().slice(0, 10)
        const holiday = approvedHolidays.find(
          (h) =>
            h.startDate.toISOString().slice(0, 10) <= dStr &&
            h.endDate.toISOString().slice(0, 10) >= dStr
        )
        if (holiday) {
          return NextResponse.json(
            {
              error: `Holiday conflict on ${dStr}: employee has approved leave (${holiday.startDate.toISOString().slice(0, 10)} to ${holiday.endDate.toISOString().slice(0, 10)}).`,
            },
            { status: 409 }
          )
        }
        const clash = existing.find(
          (ex) =>
            ex.shiftDate.toISOString().slice(0, 10) === dStr &&
            timesOverlap(startTime, endTime, ex.startTime, ex.endTime)
        )
        if (clash) {
          return NextResponse.json(
            {
              error: `Shift conflict on ${dStr}: employee is already assigned to "${clash.site.name}" (${clash.startTime}–${clash.endTime}).`,
            },
            { status: 409 }
          )
        }
      }
    }

    const payableAmount =
      body.payableAmount !== undefined && body.payableAmount !== ''
        ? Number(body.payableAmount)
        : site.defaultPay
    const billableAmount =
      body.billableAmount !== undefined && body.billableAmount !== ''
        ? Number(body.billableAmount)
        : site.defaultBill

    const created = await prisma.$transaction(
      dates.map((shiftDate) =>
        prisma.shift.create({
          data: {
            branchId: site.branchId,
            clientId: site.clientId,
            siteId: site.id,
            employeeId,
            subcontractorEmployeeId,
            dutyType: body.dutyType || 'Static Guarding',
            shiftDate,
            startTime,
            endTime,
            hours,
            breakMinutes,
            payableRateType: body.payableRateType || 'Hourly',
            payableAmount,
            payableExpenses: Number(body.payableExpenses) || 0,
            billableRateType: body.billableRateType || 'Hourly',
            billableAmount,
            billableExpenses: Number(body.billableExpenses) || 0,
            penaltyDeduction: Number(body.penaltyDeduction) || 0,
            checkCallIntervalMins: Number(body.checkCallIntervalMins) || 60,
            isUnpaid: Boolean(body.isUnpaid),
            isTraining: Boolean(body.isTraining),
            status: body.status || 'Confirmed',
            poStatus: body.poStatus ? String(body.poStatus).trim() : null,
            comments: body.comments ? String(body.comments).trim() : null,
            instructions: body.instructions ? String(body.instructions).trim() : site.instructions,
          },
          include: {
            client: { select: { id: true, name: true } },
            site: { select: { id: true, name: true, sin: true } },
            employee: { select: { id: true, forename: true, surname: true } },
          },
        })
      )
    )

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'Shift',
      entityId: created[0]?.id,
      details: { count: created.length, siteId, startDateStr, endDateStr, employeeId },
    })

    return NextResponse.json({ shifts: created, count: created.length }, { status: 201 })
  } catch (err) {
    console.error('Create shift error:', err)
    return NextResponse.json({ error: 'Failed to create shift(s).' }, { status: 500 })
  }
}
