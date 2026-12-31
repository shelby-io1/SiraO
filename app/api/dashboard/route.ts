import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('dashboard:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))
  const dateStr = searchParams.get('date') || new Date().toISOString().slice(0, 10)
  const rangeDaysRaw = Number(searchParams.get('rangeDays') || 7)
  const rangeDays = [7, 30, 90].includes(rangeDaysRaw) ? rangeDaysRaw : 7

  const branchFilter = branchScope ? { branchId: branchScope } : {}

  const [
    activeStaff,
    activeClients,
    activeSites,
    employees,
    documents,
    events,
    recentShifts,
    company,
  ] = await Promise.all([
    prisma.employee.count({ where: { ...branchFilter, deletedAt: null, status: 'Active' } }),
    prisma.client.count({ where: { ...branchFilter, deletedAt: null, status: 'Active' } }),
    prisma.site.count({ where: { ...branchFilter, deletedAt: null, status: 'Active' } }),
    prisma.employee.findMany({
      where: { ...branchFilter, deletedAt: null, status: 'Active' },
      select: {
        id: true,
        pin: true,
        forename: true,
        surname: true,
        contact: true,
        employmentType: true,
        siaNumber: true,
        siaType: true,
        siaExpiry: true,
      },
    }),
    prisma.employeeDocument.findMany({
      where: {
        employee: { ...branchFilter, deletedAt: null },
        expiryDate: { not: null },
      },
      include: {
        employee: { select: { forename: true, surname: true, contact: true } },
      },
      orderBy: { expiryDate: 'asc' },
    }),
    prisma.event.findMany({
      where: branchFilter,
      orderBy: { eventDate: 'desc' },
      take: 5,
      include: { site: { select: { name: true } } },
    }),
    prisma.shift.findMany({
      where: {
        ...branchFilter,
        deletedAt: null,
        status: { not: 'Cancelled' },
      },
      select: { shiftDate: true, hours: true },
    }),
    prisma.company.findFirst({ select: { email: true } }),
  ])

  const dayStart = new Date(`${dateStr}T00:00:00.000Z`)
  const dayEnd = new Date(`${dateStr}T23:59:59.999Z`)

  const shifts = await prisma.shift.findMany({
    where: {
      ...branchFilter,
      deletedAt: null,
      shiftDate: { gte: dayStart, lte: dayEnd },
    },
    include: {
      client: { select: { name: true } },
      site: { select: { name: true, postcode: true } },
      employee: { select: { forename: true, surname: true, contact: true, siaNumber: true } },
    },
    orderBy: { startTime: 'asc' },
  })

  const now = new Date()
  const warningHorizon = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000)

  const formatDaysStatus = (d: Date) => {
    const diffDays = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    if (diffDays < 0) return `Expired (${Math.abs(diffDays)}d ago)`
    if (diffDays === 0) return 'Expires today'
    return `${diffDays} days left`
  }

  // SIA expiries from employee records
  const siaExpiries = employees
    .filter((e) => e.siaExpiry && e.siaExpiry <= warningHorizon)
    .sort((a, b) => (a.siaExpiry!.getTime() - b.siaExpiry!.getTime()))
    .map((e, idx) => ({
      id: idx + 1,
      employeeId: e.id,
      name: `${e.forename} ${e.surname}`.trim(),
      contact: e.contact,
      siaNo: e.siaNumber || '—',
      siaType: e.siaType || 'Security Officer',
      expiry: e.siaExpiry!.toISOString().slice(0, 10),
      status: formatDaysStatus(e.siaExpiry!),
    }))

  const mapDocs = (docType: string) =>
    documents
      .filter((d) => d.docType === docType && d.expiryDate && d.expiryDate <= warningHorizon)
      .map((d, idx) => ({
        sno: idx + 1,
        name: `${d.employee.forename} ${d.employee.surname}`.trim(),
        contact: d.employee.contact,
        docNo: d.docNumber || '—',
        subType: d.subType || docType,
        expiry: d.expiryDate!.toISOString().slice(0, 10),
        status: formatDaysStatus(d.expiryDate!),
      }))

  const operationalCount = employees.filter((e) => e.employmentType === 'Operational').length
  const nonOperationalCount = employees.length - operationalCount
  const doorSupCount = employees.filter((e) => (e.siaType || '').toLowerCase().includes('door')).length
  const guardingCount = Math.max(0, employees.length - doorSupCount)

  // Build real 7-day weekly stats and 6-month history from SQLite shifts
  const weeklyStats = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(dayStart)
    d.setUTCDate(d.getUTCDate() - (6 - i))
    const key = d.toISOString().slice(0, 10)
    const dayMatches = recentShifts.filter((s) => s.shiftDate.toISOString().slice(0, 10) === key)
    return {
      date: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      Hours: Math.round(dayMatches.reduce((sum, s) => sum + s.hours, 0) * 10) / 10,
      Shifts: dayMatches.length,
    }
  })

  const monthlyHistory = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getUTCFullYear(), now.getUTCMonth() - (5 - i), 1)
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const monthMatches = recentShifts.filter((s) => s.shiftDate.toISOString().slice(0, 7) === ym)
    return {
      month: d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }),
      Hours: Math.round(monthMatches.reduce((sum, s) => sum + s.hours, 0) * 10) / 10,
      Shifts: monthMatches.length,
    }
  })

  // Group live TRAINING documents for the Training Certifications chart
  const trainingCounts = new Map<string, number>()
  for (const d of documents) {
    if (d.docType === 'TRAINING') {
      const label = d.subType || 'General Training'
      trainingCounts.set(label, (trainingCounts.get(label) || 0) + 1)
    }
  }
  const trainingPalette = ['#0284C7', '#0F766E', '#0F172A', '#D97706', '#6366F1']
  const trainings = Array.from(trainingCounts.entries()).map(([name, value], idx) => ({
    name,
    value,
    color: trainingPalette[idx % trainingPalette.length],
  }))

  // Period-over-period comparison (selected rangeDays vs immediately preceding rangeDays)
  const anchorEnd = new Date(`${dateStr}T23:59:59.999Z`)
  const curStart = new Date(anchorEnd.getTime() - (rangeDays - 1) * 86400000)
  curStart.setUTCHours(0, 0, 0, 0)
  const prevEnd = new Date(curStart.getTime() - 1)
  const prevStart = new Date(curStart.getTime() - rangeDays * 86400000)

  let currentPeriodShifts = 0
  let currentPeriodHours = 0
  let previousPeriodShifts = 0
  let previousPeriodHours = 0

  for (const s of recentShifts) {
    if (s.shiftDate >= curStart && s.shiftDate <= anchorEnd) {
      currentPeriodShifts += 1
      currentPeriodHours += s.hours
    } else if (s.shiftDate >= prevStart && s.shiftDate <= prevEnd) {
      previousPeriodShifts += 1
      previousPeriodHours += s.hours
    }
  }

  const pctDelta = (cur: number, prev: number) =>
    prev === 0 ? (cur > 0 ? 100 : 0) : Math.round(((cur - prev) / prev) * 1000) / 10

  return NextResponse.json({
    kpis: {
      activeStaff,
      activeClients,
      activeSites,
    },
    comparisons: {
      rangeDays,
      currentPeriodShifts,
      previousPeriodShifts,
      shiftsDeltaPct: pctDelta(currentPeriodShifts, previousPeriodShifts),
      currentPeriodHours: Math.round(currentPeriodHours * 10) / 10,
      previousPeriodHours: Math.round(previousPeriodHours * 10) / 10,
      hoursDeltaPct: pctDelta(currentPeriodHours, previousPeriodHours),
    },
    companyEmail: company?.email || '',
    weeklyStats,
    monthlyHistory,
    shifts: shifts.map((s) => ({
      id: s.id,
      client: s.client.name,
      site: s.site.name,
      postcode: s.site.postcode || '—',
      startTime: s.startTime,
      endTime: s.endTime,
      hours: s.hours,
      employee: s.employee ? `${s.employee.forename} ${s.employee.surname}` : 'Unassigned',
      siaNumber: s.employee?.siaNumber || '—',
      status: s.status,
    })),
    expiries: {
      sia: siaExpiries,
      visa: mapDocs('VISA'),
      passport: mapDocs('PASSPORT'),
      shareCode: mapDocs('SHARECODE'),
    },
    demographics: {
      employmentType: [
        { name: 'Operational', value: operationalCount || 1, color: '#0F766E' },
        { name: 'Non-operational', value: nonOperationalCount, color: '#CBD5E1' },
      ],
      siaLicenses: [
        { name: 'Door Supervision', value: doorSupCount || 1, color: '#0F172A' },
        { name: 'Security Guarding', value: guardingCount, color: '#14B8A6' },
      ],
      trainings,
    },
    events: events.map((ev) => ({
      id: ev.id,
      eventDate: ev.eventDate.toISOString(),
      eventType: ev.eventType,
      siteName: ev.site?.name || 'General',
      description: ev.description,
      status: ev.status,
    })),
  })
}
