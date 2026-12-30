import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('finance:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const action = String(body.action || '') // FINALIZE | MARK_ITEM_PAID

    const payroll = await prisma.payroll.findUnique({
      where: { id: params.id },
      include: { items: true },
    })
    if (!payroll) {
      return NextResponse.json({ error: 'Payroll run not found.' }, { status: 404 })
    }

    if (action === 'FINALIZE') {
      if (payroll.status === 'Finalized') {
        return NextResponse.json(
          { error: 'Payroll is already finalized and locked.' },
          { status: 409 }
        )
      }

      const empIdsWithAdvances = payroll.items.filter((i) => i.advances > 0).map((i) => i.employeeId)
      if (empIdsWithAdvances.length > 0) {
        await prisma.advancePayment.updateMany({
          where: { employeeId: { in: empIdsWithAdvances }, status: 'Outstanding' },
          data: { status: 'Deducted' },
        })
      }

      const updated = await prisma.payroll.update({
        where: { id: payroll.id },
        data: { status: 'Finalized', finalizedAt: new Date() },
      })

      await logAudit({
        userId: auth.user.id,
        action: 'FINALIZE',
        entityType: 'Payroll',
        entityId: payroll.id,
      })

      return NextResponse.json({ payroll: updated })
    }

    if (action === 'MARK_ITEM_PAID') {
      const itemId = String(body.itemId || '')
      const paymentRef = String(body.paymentRef || `PAY-${Date.now().toString().slice(-6)}`)

      await prisma.payrollItem.update({
        where: { id: itemId },
        data: { paymentStatus: 'Paid', paymentDate: new Date(), paymentRef },
      })

      await logAudit({
        userId: auth.user.id,
        action: 'MARK_PAID',
        entityType: 'PayrollItem',
        entityId: itemId,
        details: { paymentRef },
      })

      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Invalid payroll action.' }, { status: 400 })
  } catch (err) {
    console.error('Payroll action error:', err)
    return NextResponse.json({ error: 'Failed to update payroll.' }, { status: 500 })
  }
}
