import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

function calcShiftHours(startTime: string, endTime: string, breakMinutes = 0): number {
  const [sh, sm] = startTime.split(':').map(Number)
  const [eh, em] = endTime.split(':').map(Number)
  if (Number.isNaN(sh) || Number.isNaN(eh)) return 0
  const startMins = sh * 60 + (sm || 0)
  let endMins = eh * 60 + (em || 0)
  if (endMins <= startMins) endMins += 24 * 60
  return Math.round((Math.max(0, endMins - startMins - breakMinutes) / 60) * 100) / 100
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

interface BatchShiftInput {
  siteId: string
  employeeId?: string | null
  subcontractorEmployeeId?: string | null
  shiftDate: string
  startTime: string
  endTime: string
  dutyType?: string
  breakMinutes?: number
  payableAmount?: number
  billableAmount?: number
  status?: string
  isUnpaid?: boolean
  isTraining?: boolean
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('roster:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const rows: BatchShiftInput[] = Array.isArray(body.shifts) ? body.shifts : []
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Add at least one shift row.' }, { status: 400 })
    }
    if (rows.length > 50) {
      return NextResponse.json({ error: 'Maximum 50 shifts per batch.' }, { status: 400 })
    }

    const siteIds = Array.from(new Set(rows.map((r) => r.siteId).filter(Boolean)))
    const sites = await prisma.site.findMany({ where: { id: { in: siteIds }, deletedAt: null } })
    const siteMap = new Map(sites.map((s) => [s.id, s]))

    const prepared: {
      siteId: string
      branchId: string
      clientId: string
      employeeId: string | null
      subcontractorEmployeeId: string | null
      dutyType: string
      shiftDate: Date
      dateStr: string
      startTime: string
      endTime: string
      hours: number
      breakMinutes: number
      payableAmount: number
      billableAmount: number
      status: string
      isUnpaid: boolean
      isTraining: boolean
      instructions: string | null
    }[] = []

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]
      const site = siteMap.get(r.siteId)
      if (!site) {
        return NextResponse.json({ error: `Row ${i + 1}: Invalid site selected.` }, { status: 400 })
      }
      if (!r.shiftDate || !r.startTime || !r.endTime) {
        return NextResponse.json(
          { error: `Row ${i + 1}: Date, start time, and end time are required.` },
          { status: 400 }
        )
      }
      const breakMinutes = Number(r.breakMinutes) || 0
      prepared.push({
        siteId: site.id,
        branchId: site.branchId,
        clientId: site.clientId,
        employeeId: r.employeeId ? String(r.employeeId) : null,
        subcontractorEmployeeId: r.subcontractorEmployeeId ? String(r.subcontractorEmployeeId) : null,
        dutyType: r.dutyType || 'Static Guarding',
        shiftDate: new Date(`${r.shiftDate}T00:00:00.000Z`),
        dateStr: r.shiftDate,
        startTime: r.startTime,
        endTime: r.endTime,
        hours: calcShiftHours(r.startTime, r.endTime, breakMinutes),
        breakMinutes,
        payableAmount: r.payableAmount !== undefined ? Number(r.payableAmount) : site.defaultPay,
        billableAmount: r.billableAmount !== undefined ? Number(r.billableAmount) : site.defaultBill,
        status: r.status || 'Confirmed',
        isUnpaid: Boolean(r.isUnpaid),
        isTraining: Boolean(r.isTraining),
        instructions: site.instructions,
      })
    }

    // Validate approved holidays, DB overlaps, and intra-batch overlaps per assigned employee
    const empIds = Array.from(new Set(prepared.map((p) => p.employeeId).filter(Boolean) as string[]))
    if (empIds.length > 0) {
      const minDate = new Date(Math.min(...prepared.map((p) => p.shiftDate.getTime())))
      const maxDate = new Date(Math.max(...prepared.map((p) => p.shiftDate.getTime())) + 86399000)

      const [existingShifts, approvedHolidays] = await Promise.all([
        prisma.shift.findMany({
          where: {
            employeeId: { in: empIds },
            deletedAt: null,
            status: { not: 'Cancelled' },
            shiftDate: { gte: minDate, lte: maxDate },
          },
          include: { site: { select: { name: true } } },
        }),
        prisma.holidayRequest.findMany({
          where: {
            employeeId: { in: empIds },
            status: 'Approved',
            startDate: { lte: maxDate },
            endDate: { gte: minDate },
          },
        }),
      ])

      for (let i = 0; i < prepared.length; i++) {
        const p = prepared[i]
        if (!p.employeeId) continue

        const holiday = approvedHolidays.find(
          (h) =>
            h.employeeId === p.employeeId &&
            h.startDate.toISOString().slice(0, 10) <= p.dateStr &&
            h.endDate.toISOString().slice(0, 10) >= p.dateStr
        )
        if (holiday) {
          return NextResponse.json(
            { error: `Row ${i + 1}: Holiday conflict on ${p.dateStr} (employee has approved leave).` },
            { status: 409 }
          )
        }

        const dbClash = existingShifts.find(
          (ex) =>
            ex.employeeId === p.employeeId &&
            ex.shiftDate.toISOString().slice(0, 10) === p.dateStr &&
            timesOverlap(p.startTime, p.endTime, ex.startTime, ex.endTime)
        )
        if (dbClash) {
          return NextResponse.json(
            {
              error: `Row ${i + 1}: Conflict on ${p.dateStr} with existing shift at "${dbClash.site.name}" (${dbClash.startTime}–${dbClash.endTime}).`,
            },
            { status: 409 }
          )
        }

        for (let j = 0; j < i; j++) {
          const prev = prepared[j]
          if (
            prev.employeeId === p.employeeId &&
            prev.dateStr === p.dateStr &&
            timesOverlap(p.startTime, p.endTime, prev.startTime, prev.endTime)
          ) {
            return NextResponse.json(
              { error: `Row ${i + 1} overlaps with Row ${j + 1} for the same employee on ${p.dateStr}.` },
              { status: 409 }
            )
          }
        }
      }
    }

    const created = await prisma.$transaction(
      prepared.map(({ dateStr: _dateStr, ...data }) => prisma.shift.create({ data }))
    )

    await logAudit({
      userId: auth.user.id,
      action: 'BATCH_CREATE',
      entityType: 'Shift',
      details: { count: created.length },
    })

    return NextResponse.json({ shifts: created, count: created.length }, { status: 201 })
  } catch (err) {
    console.error('Batch shift create error:', err)
    return NextResponse.json({ error: 'Failed to create shift template batch.' }, { status: 500 })
  }
}
