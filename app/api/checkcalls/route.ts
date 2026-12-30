import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const auth = await requireAuth('calls:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const shiftId = String(body.shiftId || '').trim()
    const status = String(body.status || 'Completed').trim() // Completed | Missed | Escalated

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
