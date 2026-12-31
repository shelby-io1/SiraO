import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('finance:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const invoices = await prisma.invoice.findMany({
    where: branchScope ? { client: { branchId: branchScope } } : undefined,
    include: {
      client: { select: { id: true, name: true, code: true, vatRate: true } },
      items: true,
      payments: { orderBy: { paymentDate: 'desc' } },
      creditNotes: { orderBy: { issuedDate: 'desc' } },
    },
    orderBy: { issueDate: 'desc' },
  })

  return NextResponse.json({ invoices })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('finance:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const clientId = String(body.clientId || '').trim()
    const periodStart = String(body.periodStart || '').trim()
    const periodEnd = String(body.periodEnd || '').trim()

    if (!clientId || !periodStart || !periodEnd) {
      return NextResponse.json(
        { error: 'Client, period start, and period end are required.' },
        { status: 400 }
      )
    }

    const client = await prisma.client.findUnique({ where: { id: clientId } })
    if (!client) {
      return NextResponse.json({ error: 'Client not found.' }, { status: 404 })
    }

    const shifts = await prisma.shift.findMany({
      where: {
        clientId,
        deletedAt: null,
        status: { not: 'Cancelled' },
        shiftDate: {
          gte: new Date(`${periodStart}T00:00:00.000Z`),
          lte: new Date(`${periodEnd}T23:59:59.999Z`),
        },
      },
      include: { site: { select: { name: true } } },
      orderBy: { shiftDate: 'asc' },
    })

    if (shifts.length === 0) {
      return NextResponse.json(
        { error: 'No billable shifts found for this client in the selected date range.' },
        { status: 400 }
      )
    }

    // Group shifts into clean invoice line items per site + dutyType
    const grouped = new Map<
      string,
      { description: string; hours: number; rate: number; expenses: number }
    >()
    for (const s of shifts) {
      const key = `${s.site.name}|${s.dutyType}|${s.billableAmount}`
      const existing = grouped.get(key)
      if (existing) {
        existing.hours += s.hours
        existing.expenses += s.billableExpenses
      } else {
        grouped.set(key, {
          description: `${s.site.name} — ${s.dutyType} (${periodStart} to ${periodEnd})`,
          hours: s.hours,
          rate: s.billableAmount,
          expenses: s.billableExpenses,
        })
      }
    }

    const items = Array.from(grouped.values()).map((g) => ({
      description: g.description,
      quantity: Math.round(g.hours * 100) / 100,
      unitPrice: g.rate,
      expenses: Math.round(g.expenses * 100) / 100,
      lineTotal: Math.round((g.hours * g.rate + g.expenses) * 100) / 100,
    }))

    const subtotal = Math.round(items.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100
    const discount = Number(body.discount) || 0
    const taxable = Math.max(0, subtotal - discount)
    const taxAmount = Math.round(taxable * (client.vatRate / 100) * 100) / 100
    const totalAmount = Math.round((taxable + taxAmount) * 100) / 100

    const count = await prisma.invoice.count()
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 101).padStart(4, '0')}`
    const dueDate = new Date(Date.now() + 30 * 86400000)

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber,
        clientId,
        dueDate,
        subtotal,
        taxAmount,
        discount,
        totalAmount,
        status: 'Sent',
        notes: body.notes ? String(body.notes).trim() : null,
        items: { create: items },
      },
      include: {
        client: { select: { id: true, name: true, code: true } },
        items: true,
        payments: true,
        creditNotes: true,
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'Invoice',
      entityId: invoice.id,
      details: { invoiceNumber, clientId, totalAmount, shiftCount: shifts.length },
    })

    return NextResponse.json({ invoice }, { status: 201 })
  } catch (err) {
    console.error('Create invoice error:', err)
    return NextResponse.json({ error: 'Failed to generate invoice.' }, { status: 500 })
  }
}
