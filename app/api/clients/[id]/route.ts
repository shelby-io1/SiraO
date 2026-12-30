import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('clients:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const data: Record<string, unknown> = {}

    if (body.restore === true) {
      data.deletedAt = null
      data.status = 'Active'
    } else {
      for (const f of ['name', 'contactName', 'phone', 'fax', 'email', 'address', 'billingEmail', 'notes', 'status']) {
        if (body[f] !== undefined) data[f] = body[f]
      }
    }

    const client = await prisma.client.update({
      where: { id: params.id },
      data,
    })

    await logAudit({
      userId: auth.user.id,
      action: body.restore ? 'RESTORE' : 'UPDATE',
      entityType: 'Client',
      entityId: client.id,
      details: data,
    })

    return NextResponse.json({ client })
  } catch (err) {
    console.error('Update client error:', err)
    return NextResponse.json({ error: 'Failed to update client.' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('clients:write')
  if (auth.error) return auth.error

  try {
    await prisma.client.update({
      where: { id: params.id },
      data: { deletedAt: new Date() },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'DELETE',
      entityType: 'Client',
      entityId: params.id,
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Delete client error:', err)
    return NextResponse.json({ error: 'Failed to delete client.' }, { status: 500 })
  }
}
