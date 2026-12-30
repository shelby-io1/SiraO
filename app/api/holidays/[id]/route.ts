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
    const status = String(body.status || '') // Approved | Rejected | Pending
    if (!['Approved', 'Rejected', 'Pending'].includes(status)) {
      return NextResponse.json({ error: 'Invalid holiday status.' }, { status: 400 })
    }

    const holiday = await prisma.holidayRequest.update({
      where: { id: params.id },
      data: {
        status,
        reviewedBy: auth.user.fullName,
        reviewedAt: new Date(),
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: status.toUpperCase(),
      entityType: 'HolidayRequest',
      entityId: holiday.id,
      details: { status },
    })

    return NextResponse.json({ holiday })
  } catch (err) {
    console.error('Update holiday error:', err)
    return NextResponse.json({ error: 'Failed to update holiday request.' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  await prisma.holidayRequest.delete({ where: { id: params.id } })
  return NextResponse.json({ ok: true })
}
