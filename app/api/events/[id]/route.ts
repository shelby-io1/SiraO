import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('events:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const event = await prisma.event.update({
      where: { id: params.id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.description ? { description: body.description } : {}),
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'UPDATE',
      entityType: 'Event',
      entityId: event.id,
      details: body,
    })

    return NextResponse.json({ event })
  } catch (err) {
    console.error('Update event error:', err)
    return NextResponse.json({ error: 'Failed to update event.' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('events:write')
  if (auth.error) return auth.error

  await prisma.event.delete({ where: { id: params.id } })
  await logAudit({
    userId: auth.user.id,
    action: 'DELETE',
    entityType: 'Event',
    entityId: params.id,
  })
  return NextResponse.json({ ok: true })
}
