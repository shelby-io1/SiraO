import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { resolveBranchScope } from '@/lib/security'
import { sendNotification } from '@/lib/notifications'

/**
 * Dispatches automated compliance renewal reminders for all SIA licenses and HR documents
 * expiring within 30 days (or already expired). Can be triggered manually from the
 * Notification Centre or scheduled via cron / Celery beat.
 */
export async function POST() {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  const branchScope = resolveBranchScope(auth.user, null)
  const branchFilter = branchScope ? { branchId: branchScope } : {}
  const now = new Date()
  const horizon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

  const [expiringSias, expiringDocs] = await Promise.all([
    prisma.employee.findMany({
      where: {
        deletedAt: null,
        status: 'Active',
        siaExpiry: { lte: horizon },
        ...branchFilter,
      },
      select: { id: true, forename: true, surname: true, email: true, contact: true, siaExpiry: true },
    }),
    prisma.employeeDocument.findMany({
      where: {
        expiryDate: { lte: horizon },
        employee: { deletedAt: null, ...branchFilter },
      },
      include: {
        employee: { select: { id: true, forename: true, surname: true, email: true, contact: true } },
      },
    }),
  ])

  const results = []
  for (const emp of expiringSias) {
    const expiry = emp.siaExpiry ? emp.siaExpiry.toISOString().slice(0, 10) : 'soon'
    const isExpired = emp.siaExpiry ? emp.siaExpiry < now : false
    results.push(
      await sendNotification({
        channel: emp.email ? 'EMAIL' : 'SMS',
        recipient: emp.email || emp.contact,
        subject: isExpired ? 'URGENT: SIA Licence Expired' : 'SIA Licence Renewal Reminder',
        message: `Dear ${emp.forename}, your SIA licence ${isExpired ? 'expired' : 'expires'} on ${expiry}. Please upload renewal proof.`,
        entityType: 'Employee',
        entityId: emp.id,
        userId: auth.user.id,
      })
    )
  }

  for (const doc of expiringDocs) {
    const expiry = doc.expiryDate ? doc.expiryDate.toISOString().slice(0, 10) : 'soon'
    const isExpired = doc.expiryDate ? doc.expiryDate < now : false
    results.push(
      await sendNotification({
        channel: doc.employee.email ? 'EMAIL' : 'SMS',
        recipient: doc.employee.email || doc.employee.contact,
        subject: isExpired ? `URGENT: ${doc.docType} Expired` : `${doc.docType} Renewal Reminder`,
        message: `Dear ${doc.employee.forename}, your ${doc.docType} document ${isExpired ? 'expired' : 'expires'} on ${expiry}.`,
        entityType: 'EmployeeDocument',
        entityId: doc.id,
        userId: auth.user.id,
      })
    )
  }

  const liveSent = results.filter((r) => r.mode === 'live' && r.sent).length
  const queued = results.filter((r) => r.mode === 'logged' && r.sent).length

  return NextResponse.json({
    ok: true,
    totalReminders: results.length,
    liveSent,
    queued,
    message:
      results.length === 0
        ? 'No expiring compliance documents within 30 days.'
        : `Dispatched ${results.length} renewal reminder${results.length === 1 ? '' : 's'} (${liveSent} live, ${queued} logged locally).`,
  })
}
