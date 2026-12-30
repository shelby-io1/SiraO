import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('sites:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const data: Record<string, unknown> = {}

    if (body.restore === true) {
      data.deletedAt = null
      data.status = 'Active'
    } else {
      for (const f of ['name', 'siteGroup', 'address', 'postcode', 'contactName', 'contactPhone', 'instructions', 'status', 'clientId']) {
        if (body[f] !== undefined) data[f] = body[f]
      }
      if (body.defaultPay !== undefined) data.defaultPay = Number(body.defaultPay) || 12.5
      if (body.defaultBill !== undefined) data.defaultBill = Number(body.defaultBill) || 18.0
    }

    const site = await prisma.site.update({
      where: { id: params.id },
      data,
    })

    await logAudit({
      userId: auth.user.id,
      action: body.restore ? 'RESTORE' : 'UPDATE',
      entityType: 'Site',
      entityId: site.id,
      details: data,
    })

    return NextResponse.json({ site })
  } catch (err) {
    console.error('Update site error:', err)
    return NextResponse.json({ error: 'Failed to update site.' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('sites:write')
  if (auth.error) return auth.error

  try {
    await prisma.site.update({
      where: { id: params.id },
      data: { deletedAt: new Date() },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'DELETE',
      entityType: 'Site',
      entityId: params.id,
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Delete site error:', err)
    return NextResponse.json({ error: 'Failed to delete site.' }, { status: 500 })
  }
}
