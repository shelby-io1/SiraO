import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const data: Record<string, unknown> = {}

    if (body.restore === true) {
      data.deletedAt = null
      data.status = 'Active'
    } else {
      for (const f of ['companyName', 'contactName', 'phone', 'email', 'address', 'status']) {
        if (body[f] !== undefined) data[f] = body[f]
      }
    }

    const subcontractor = await prisma.subcontractor.update({
      where: { id: params.id },
      data,
    })

    await logAudit({
      userId: auth.user.id,
      action: body.restore ? 'RESTORE' : 'UPDATE',
      entityType: 'Subcontractor',
      entityId: subcontractor.id,
      details: data,
    })

    return NextResponse.json({ subcontractor })
  } catch (err) {
    console.error('Update subcontractor error:', err)
    return NextResponse.json({ error: 'Failed to update subcontractor.' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  await prisma.subcontractor.update({
    where: { id: params.id },
    data: { deletedAt: new Date() },
  })

  await logAudit({
    userId: auth.user.id,
    action: 'DELETE',
    entityType: 'Subcontractor',
    entityId: params.id,
  })

  return NextResponse.json({ ok: true })
}
