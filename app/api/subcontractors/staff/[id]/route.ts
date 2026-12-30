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
    if (body.approved !== undefined) data.approved = Boolean(body.approved)
    if (body.status !== undefined) data.status = String(body.status)

    const member = await prisma.subcontractorEmployee.update({
      where: { id: params.id },
      data,
    })

    await logAudit({
      userId: auth.user.id,
      action: 'UPDATE',
      entityType: 'SubcontractorEmployee',
      entityId: member.id,
      details: data,
    })

    return NextResponse.json({ member })
  } catch (err) {
    console.error('Update sub-staff error:', err)
    return NextResponse.json({ error: 'Failed to update subcontractor staff.' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  await prisma.subcontractorEmployee.update({
    where: { id: params.id },
    data: { deletedAt: new Date() },
  })
  return NextResponse.json({ ok: true })
}
