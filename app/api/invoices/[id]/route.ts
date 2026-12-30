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
    const action = String(body.action || '') // PAYMENT | CREDIT_NOTE
    const amount = Number(body.amount) || 0

    if (amount <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than zero.' }, { status: 400 })
    }

    const invoice = await prisma.invoice.findUnique({ where: { id: params.id } })
    if (!invoice) {
      return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 })
    }

    if (action === 'PAYMENT') {
      const payment = await prisma.clientPayment.create({
        data: {
          invoiceId: invoice.id,
          amount,
          method: body.method || 'Bank Transfer',
          reference: body.reference ? String(body.reference).trim() : null,
        },
      })

      const newPaid = Math.round((invoice.paidAmount + amount) * 100) / 100
      const nextStatus = newPaid >= invoice.totalAmount ? 'Paid' : 'Partial'

      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { paidAmount: newPaid, status: nextStatus },
      })

      await logAudit({
        userId: auth.user.id,
        action: 'PAYMENT',
        entityType: 'Invoice',
        entityId: invoice.id,
        details: { amount, method: payment.method },
      })

      return NextResponse.json({ payment, status: nextStatus })
    }

    if (action === 'CREDIT_NOTE') {
      const count = await prisma.creditNote.count()
      const creditNo = `CN-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`
      const creditNote = await prisma.creditNote.create({
        data: {
          creditNo,
          invoiceId: invoice.id,
          amount,
          reason: String(body.reason || 'Billing adjustment').trim(),
        },
      })

      const newTotal = Math.max(0, Math.round((invoice.totalAmount - amount) * 100) / 100)
      const nextStatus = invoice.paidAmount >= newTotal ? 'Paid' : invoice.status

      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { totalAmount: newTotal, status: nextStatus },
      })

      await logAudit({
        userId: auth.user.id,
        action: 'CREDIT_NOTE',
        entityType: 'Invoice',
        entityId: invoice.id,
        details: { creditNo, amount },
      })

      return NextResponse.json({ creditNote })
    }

    return NextResponse.json({ error: 'Invalid invoice action.' }, { status: 400 })
  } catch (err) {
    console.error('Invoice action error:', err)
    return NextResponse.json({ error: 'Failed to process invoice action.' }, { status: 500 })
  }
}
