import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function GET() {
  const auth = await requireAuth('finance:read')
  if (auth.error) return auth.error

  const advances = await prisma.advancePayment.findMany({
    include: {
      employee: { select: { id: true, pin: true, forename: true, surname: true } },
    },
    orderBy: { issuedDate: 'desc' },
  })

  return NextResponse.json({ advances })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('finance:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const employeeId = String(body.employeeId || '').trim()
    const amount = Number(body.amount) || 0

    if (!employeeId || amount <= 0) {
      return NextResponse.json({ error: 'Employee and positive amount are required.' }, { status: 400 })
    }

    const advance = await prisma.advancePayment.create({
      data: {
        employeeId,
        amount,
        reason: body.reason ? String(body.reason).trim() : null,
        status: 'Outstanding',
      },
      include: {
        employee: { select: { id: true, pin: true, forename: true, surname: true } },
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'AdvancePayment',
      entityId: advance.id,
      details: { employeeId, amount },
    })

    return NextResponse.json({ advance }, { status: 201 })
  } catch (err) {
    console.error('Create advance error:', err)
    return NextResponse.json({ error: 'Failed to create salary advance.' }, { status: 500 })
  }
}
