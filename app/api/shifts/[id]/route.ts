import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('roster:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const data: Record<string, unknown> = {}

    for (const f of ['status', 'employeeId', 'subcontractorEmployeeId', 'dutyType', 'startTime', 'endTime', 'comments', 'instructions', 'poStatus']) {
      if (body[f] !== undefined) data[f] = body[f] === '' ? null : body[f]
    }
    for (const n of ['payableAmount', 'billableAmount', 'payableExpenses', 'billableExpenses', 'penaltyDeduction', 'hours']) {
      if (body[n] !== undefined) data[n] = Number(body[n]) || 0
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
