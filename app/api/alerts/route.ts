import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { resolveBranchScope } from '@/lib/security'

export async function GET() {
  const auth = await requireAuth()
  if (auth.error) return auth.error

  const branchScope = resolveBranchScope(auth.user, null)
  const branchFilter = branchScope ? { branchId: branchScope } : {}
  const now = new Date()
  const horizon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

  const [missedCalls, expiringDocs, expiringSias, pendingHolidays] = await Promise.all([
    prisma.checkCall.findMany({
      where: {
        status: { in: ['Missed', 'Escalated'] },
        ...(branchScope ? { shift: { branchId: branchScope } } : {}),
      },
      include: {
        shift: {
          include: {
            site: { select: { name: true } },
            employee: { select: { forename: true, surname: true } },
          },
        },
      },
      orderBy: { scheduledTime: 'desc' },
      take: 10,
    }),
    prisma.employeeDocument.findMany({
      where: {
        expiryDate: { lte: horizon },
        employee: { deletedAt: null, ...branchFilter },
      },
      include: { employee: { select: { forename: true, surname: true } } },
      orderBy: { expiryDate: 'asc' },
      take: 10,
    }),
    prisma.employee.findMany({
      where: {
        deletedAt: null,
        status: 'Active',
        siaExpiry: { lte: horizon },
        ...branchFilter,
      },
      select: { id: true, forename: true, surname: true, siaExpiry: true },
      orderBy: { siaExpiry: 'asc' },
      take: 10,
    }),
    prisma.holidayRequest.count({
      where: {
        status: 'Pending',
        employee: { deletedAt: null, ...branchFilter },
      },
    }),
  ])

  const alerts: {
    id: string
    severity: 'critical' | 'warning' | 'info'
    title: string
    detail: string
    tab: string
  }[] = []

  for (const call of missedCalls) {
    alerts.push({
      id: `call-${call.id}`,
      severity: 'critical',
      title: `${call.status} Check Call`,
      detail: `${call.shift.site.name} — ${call.shift.employee ? `${call.shift.employee.forename} ${call.shift.employee.surname}` : 'Unassigned'}`,
      tab: 'CALLS',
    })
  }

  for (const emp of expiringSias) {
    if (!emp.siaExpiry) continue
    const expired = emp.siaExpiry < now
    alerts.push({
      id: `sia-${emp.id}`,
      severity: expired ? 'critical' : 'warning',
      title: expired ? 'SIA Licence Expired' : 'SIA Licence Expiring',
      detail: `${emp.forename} ${emp.surname} (${emp.siaExpiry.toISOString().slice(0, 10)})`,
      tab: 'COMPLIANCE',
    })
  }

  for (const doc of expiringDocs) {
    if (!doc.expiryDate) continue
    const expired = doc.expiryDate < now
    alerts.push({
      id: `doc-${doc.id}`,
      severity: expired ? 'critical' : 'warning',
      title: `${doc.docType} ${expired ? 'Expired' : 'Expiring'}`,
      detail: `${doc.employee.forename} ${doc.employee.surname} (${doc.expiryDate.toISOString().slice(0, 10)})`,
      tab: 'COMPLIANCE',
    })
  }

  if (pendingHolidays > 0) {
    alerts.push({
      id: 'holidays-pending',
      severity: 'info',
      title: `${pendingHolidays} Pending Holiday Request${pendingHolidays === 1 ? '' : 's'}`,
      detail: 'Requires manager review in Workforce → Holidays',
      tab: 'WORKFORCE',
    })
  }

  return NextResponse.json({
    totalCount: alerts.length,
    criticalCount: alerts.filter((a) => a.severity === 'critical').length,
    alerts: alerts.slice(0, 20),
  })
}
