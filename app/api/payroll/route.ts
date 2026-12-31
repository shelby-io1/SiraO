import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function GET() {
  const auth = await requireAuth('finance:read')
  if (auth.error) return auth.error

  const payrolls = await prisma.payroll.findMany({
    include: {
      items: {
        include: {
          employee: { select: { id: true, pin: true, forename: true, surname: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json({ payrolls })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('finance:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const periodStart = String(body.periodStart || '').trim()
    const periodEnd = String(body.periodEnd || '').trim()
    const periodLabel = String(body.periodLabel || `${periodStart} to ${periodEnd}`).trim()

    if (!periodStart || !periodEnd) {
      return NextResponse.json({ error: 'Period start and end dates are required.' }, { status: 400 })
    }

    const shifts = await prisma.shift.findMany({
      where: {
        deletedAt: null,
        isUnpaid: false,
        employeeId: { not: null },
        status: { not: 'Cancelled' },
        shiftDate: {
          gte: new Date(`${periodStart}T00:00:00.000Z`),
          lte: new Date(`${periodEnd}T23:59:59.999Z`),
        },
      },
    })

    if (shifts.length === 0) {
      return NextResponse.json(
        { error: 'No payable assigned shifts found in this date range.' },
        { status: 400 }
      )
    }

    const periodStartDate = new Date(`${periodStart}T00:00:00.000Z`)
    const periodEndDate = new Date(`${periodEnd}T23:59:59.999Z`)
    const periodDays = Math.max(
      1,
      Math.round((periodEndDate.getTime() - periodStartDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
    )
    // Overtime threshold: pro-rated at 48 hours per 7-day week (minimum 48h)
    const overtimeThreshold = Math.round(((48 * periodDays) / 7) * 100) / 100
    const overtimeMultiplier = 1.5

    const employeeIds = Array.from(new Set(shifts.map((s) => s.employeeId!)))
    const advances = await prisma.advancePayment.findMany({
      where: { employeeId: { in: employeeIds }, status: 'Outstanding' },
    })

    const items = employeeIds.map((empId) => {
      const empShifts = shifts.filter((s) => s.employeeId === empId)
      const totalHours = Math.round(empShifts.reduce((sum, s) => sum + s.hours, 0) * 100) / 100
      const baseGross = empShifts.reduce((sum, s) => sum + s.hours * s.payableAmount, 0)
      const avgRate = totalHours > 0 ? baseGross / totalHours : 0
      const regularHours = Math.round(Math.min(totalHours, overtimeThreshold) * 100) / 100
      const overtimeHours = Math.round(Math.max(0, totalHours - overtimeThreshold) * 100) / 100
      const grossWage =
        Math.round(
          (regularHours * avgRate + overtimeHours * avgRate * overtimeMultiplier) * 100
        ) / 100
      const expenses = Math.round(empShifts.reduce((sum, s) => sum + s.payableExpenses, 0) * 100) / 100
      const penalties = Math.round(empShifts.reduce((sum, s) => sum + s.penaltyDeduction, 0) * 100) / 100
      const empAdvances = Math.round(
        advances.filter((a) => a.employeeId === empId).reduce((sum, a) => sum + a.amount, 0) * 100
      ) / 100
      const netSalary = Math.max(
        0,
        Math.round((grossWage + expenses - penalties - empAdvances) * 100) / 100
      )
      return {
        employeeId: empId,
        regularHours,
        overtimeHours,
        grossWage,
        expenses,
        penalties,
        advances: empAdvances,
        otherDeduction: 0,
        netSalary,
      }
    })

    const totalNet = Math.round(items.reduce((sum, i) => sum + i.netSalary, 0) * 100) / 100

    const payroll = await prisma.payroll.create({
      data: {
        periodLabel,
        periodStart: new Date(`${periodStart}T00:00:00.000Z`),
        periodEnd: new Date(`${periodEnd}T23:59:59.999Z`),
        totalNet,
        status: 'Draft',
        items: { create: items },
      },
      include: {
        items: {
          include: {
            employee: { select: { id: true, pin: true, forename: true, surname: true } },
          },
        },
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'Payroll',
      entityId: payroll.id,
      details: { periodLabel, employeeCount: items.length, totalNet },
    })

    return NextResponse.json({ payroll }, { status: 201 })
  } catch (err) {
    console.error('Create payroll error:', err)
    return NextResponse.json({ error: 'Failed to generate payroll.' }, { status: 500 })
  }
}
