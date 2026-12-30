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
    const doc = await prisma.employeeDocument.update({
      where: { id: params.id },
      data: {
        ...(body.verified !== undefined
          ? { verified: Boolean(body.verified), verifiedAt: body.verified ? new Date() : null }
          : {}),
        ...(body.expiryDate !== undefined
          ? { expiryDate: body.expiryDate ? new Date(body.expiryDate) : null }
          : {}),
        ...(body.notes !== undefined ? { notes: body.notes } : {}),
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'UPDATE',
      entityType: 'EmployeeDocument',
      entityId: doc.id,
      details: body,
    })

    return NextResponse.json({ document: doc })
  } catch (err) {
    console.error('Update compliance doc error:', err)
    return NextResponse.json({ error: 'Failed to update document.' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  await prisma.employeeDocument.delete({ where: { id: params.id } })
  await logAudit({
    userId: auth.user.id,
    action: 'DELETE',
    entityType: 'EmployeeDocument',
    entityId: params.id,
  })
  return NextResponse.json({ ok: true })
}
