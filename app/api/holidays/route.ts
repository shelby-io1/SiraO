import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('workforce:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status')

  const where: Record<string, unknown> = {
    employee: { deletedAt: null },
  }
  if (status && status !== 'ALL') where.status = status

  const holidays = await prisma.holidayRequest.findMany({
    where,
    include: {
      employee: { select: { id: true, pin: true, forename: true, surname: true, contact: true } },
    },
    orderBy: { startDate: 'desc' },
  })

  return NextResponse.json({ holidays })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const employeeId = String(body.employeeId || '').trim()
    const startDateStr = String(body.startDate || '').trim()
    const endDateStr = String(body.endDate || startDateStr).trim()

    if (!employeeId || !startDateStr) {
      return NextResponse.json({ error: 'Employee and start date are required.' }, { status: 400 })
    }

    const startDate = new Date(`${startDateStr}T00:00:00.000Z`)
    const endDate = new Date(`${endDateStr}T00:00:00.000Z`)
    if (endDate < startDate) {
      return NextResponse.json({ error: 'End date cannot be before start date.' }, { status: 400 })
    }

    const days = Math.max(
      1,
      Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
    )

    const holiday = await prisma.holidayRequest.create({
      data: {
        employeeId,
        startDate,
        endDate,
        days,
        reason: body.reason ? String(body.reason).trim() : null,
        status: 'Pending',
      },
      include: {
        employee: { select: { id: true, pin: true, forename: true, surname: true } },
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'HolidayRequest',
      entityId: holiday.id,
      details: { employeeId, startDateStr, endDateStr, days },
    })

    return NextResponse.json({ holiday }, { status: 201 })
  } catch (err) {
    console.error('Create holiday error:', err)
    return NextResponse.json({ error: 'Failed to create holiday request.' }, { status: 500 })
  }
}
