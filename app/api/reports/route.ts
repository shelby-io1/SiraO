import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { resolveBranchScope } from '@/lib/security'

const fmtDate = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : '—')
const fmtDateTime = (d: Date | null | undefined) =>
  d ? d.toISOString().replace('T', ' ').slice(0, 16) : '—'
const fmtMoney = (n: number | null | undefined) => `£${Number(n || 0).toFixed(2)}`
const daysUntil = (d: Date | null | undefined) => {
  if (!d) return null
  return Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
}
const expiryStatus = (d: Date | null | undefined) => {
  const days = daysUntil(d)
  if (days === null) return 'Not Set'
  if (days < 0) return `Expired (${Math.abs(days)}d ago)`
  if (days <= 30) return `Expiring (${days}d)`
  return `Valid (${days}d)`
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth('reports:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)

  if (searchParams.get('meta') === 'filters') {
    const [company, branches, clients, sites, employees] = await Promise.all([
      prisma.company.findFirst({
        select: {
          name: true,
          regNumber: true,
          vatNumber: true,
          email: true,
          phone: true,
          address: true,
        },
      }),
      prisma.branch.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.client.findMany({
        where: { deletedAt: null },
        select: { id: true, code: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.site.findMany({
        where: { deletedAt: null },
        select: { id: true, sin: true, name: true, siteGroup: true, clientId: true },
        orderBy: { name: 'asc' },
      }),
      prisma.employee.findMany({
        where: { deletedAt: null },
        select: { id: true, pin: true, forename: true, surname: true },
        orderBy: { forename: 'asc' },
      }),
    ])
    return NextResponse.json({
      company,
      branches,
      clients,
      sites,
      employees: employees.map((e) => ({ id: e.id, name: `${e.pin} — ${e.forename} ${e.surname}` })),
    })
  }

  const reportType = searchParams.get('type') || 'Workforce-01'
  const dateFrom = searchParams.get('dateFrom') || ''
  const dateTo = searchParams.get('dateTo') || ''
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))
  const clientId = searchParams.get('clientId') || ''
  const siteId = searchParams.get('siteId') || ''
  const employeeId = searchParams.get('employeeId') || ''

  const dateRange =
    dateFrom || dateTo
      ? {
          ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
          ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
        }
      : undefined

  // Helper to fetch shifts with optional filters
  const getShifts = (extraWhere: Record<string, unknown> = {}) =>
    prisma.shift.findMany({
      where: {
        deletedAt: null,
        ...(branchScope ? { branchId: branchScope } : {}),
        ...(dateRange ? { shiftDate: dateRange } : {}),
        ...(clientId ? { clientId } : {}),
        ...(siteId ? { siteId } : {}),
        ...(employeeId ? { employeeId } : {}),
        ...extraWhere,
      },
      include: {
        client: { select: { id: true, code: true, name: true, vatRate: true } },
        site: { select: { id: true, sin: true, name: true, postcode: true, defaultBill: true, defaultPay: true } },
        employee: { select: { id: true, pin: true, forename: true, surname: true, contact: true, siaNumber: true, siaExpiry: true, payRate: true } },
        subcontractorEmployee: {
          include: { subcontractor: { select: { companyName: true } } },
        },
        attendance: true,
      },
      orderBy: { shiftDate: 'desc' },
      take: 500,
    })

  // =========================================================================
  // 1. WORKFORCE REPORTS
  // =========================================================================
  if (reportType === 'Workforce-01' || reportType === 'WORKFORCE') {
    const rows = await prisma.employee.findMany({
      where: { deletedAt: null },
      include: { branch: { select: { name: true } }, guardGroup: { select: { name: true } } },
      orderBy: { forename: 'asc' },
    })
    const active = rows.filter((r) => r.status === 'Active').length
    return NextResponse.json({
      columns: ['PIN', 'Full Name', 'Branch', 'Group', 'Staff Type', 'Contact', 'Email', 'SIA Number', 'SIA Expiry', 'Pay Rate', 'Status'],
      rows: rows.map((r) => [
        r.pin,
        `${r.forename} ${r.surname}`,
        r.branch.name,
        r.guardGroup?.name || '—',
        r.staffType,
        r.contact,
        r.email || '—',
        r.siaNumber || '—',
        fmtDate(r.siaExpiry),
        fmtMoney(r.payRate),
        r.status,
      ]),
      summary: [
        { label: 'Total Staff', value: String(rows.length) },
        { label: 'Active', value: String(active) },
        { label: 'Dormant / Other', value: String(rows.length - active) },
      ],
    })
  }

  if (reportType === 'Workforce-02' || reportType === 'Workforce-07') {
    const rows = await prisma.employee.findMany({
      where: { deletedAt: null, ...(employeeId ? { id: employeeId } : {}) },
      include: { branch: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json({
      columns: ['PIN', 'Forename', 'Middle Name', 'Surname', 'Employment Type', 'Staff Type', 'Branch', 'Contact', 'Email', 'Address', 'Postcode', 'SIA No.', 'SIA Type', 'Pay Rate', 'Vetting'],
      rows: rows.map((r) => [
        r.pin,
        r.forename,
        r.middlename || '—',
        r.surname,
        r.employmentType,
        r.staffType,
        r.branch.name,
        r.contact,
        r.email || '—',
        r.address || '—',
        r.postcode || '—',
        r.siaNumber || '—',
        r.siaType || '—',
        fmtMoney(r.payRate),
        r.vettingStatus,
      ]),
      summary: [{ label: 'Employee Forms', value: String(rows.length) }],
    })
  }

  if (reportType === 'Workforce-03') {
    const rows = await prisma.employee.findMany({
      where: { deletedAt: null, ...(employeeId ? { id: employeeId } : {}) },
      include: { documents: true },
      orderBy: { forename: 'asc' },
    })
    return NextResponse.json({
      columns: ['PIN', 'Employee', 'Employment Type', 'Vetting Status', 'Verified Docs', 'SIA Licence', 'SIA Status', 'Disclaimer Status'],
      rows: rows.map((r) => {
        const verifiedDocs = r.documents.filter((d) => d.verified).length
        return [
          r.pin,
          `${r.forename} ${r.surname}`,
          r.employmentType,
          r.vettingStatus,
          `${verifiedDocs}/${r.documents.length}`,
          r.siaNumber || '—',
          expiryStatus(r.siaExpiry),
          r.vettingStatus === 'Verified' ? 'Signed & Cleared' : 'Pending Declaration',
        ]
      }),
      summary: [{ label: 'Staff Reviewed', value: String(rows.length) }],
    })
  }

  if (reportType === 'Workforce-04') {
    const rows = await prisma.subcontractor.findMany({
      where: { deletedAt: null },
      include: { branch: { select: { name: true } }, _count: { select: { staff: true } } },
      orderBy: { companyName: 'asc' },
    })
    return NextResponse.json({
      columns: ['Company Name', 'Branch', 'Contact Person', 'Phone', 'Email', 'Address', 'Staff Count', 'Status'],
      rows: rows.map((r) => [
        r.companyName,
        r.branch.name,
        r.contactName || '—',
        r.phone || '—',
        r.email || '—',
        r.address || '—',
        String(r._count.staff),
        r.status,
      ]),
      summary: [{ label: 'Subcontractors', value: String(rows.length) }],
    })
  }

  if (reportType === 'Workforce-05') {
    const rows = await prisma.subcontractorEmployee.findMany({
      where: { deletedAt: null },
      include: { subcontractor: { select: { companyName: true, contactName: true, phone: true } } },
      orderBy: { forename: 'asc' },
    })
    return NextResponse.json({
      columns: ['Subcontractor Company', 'Agency Contact', 'Sub Staff Name', 'Contact', 'SIA Number', 'SIA Type', 'SIA Expiry', 'Approved', 'Status'],
      rows: rows.map((r) => [
        r.subcontractor.companyName,
        r.subcontractor.contactName || '—',
        `${r.forename} ${r.surname}`,
        r.contact || '—',
        r.siaNumber || '—',
        r.siaType || '—',
        fmtDate(r.siaExpiry),
        r.approved ? 'Yes' : 'Pending',
        r.status,
      ]),
      summary: [
        { label: 'Total Sub Staff', value: String(rows.length) },
        { label: 'Approved', value: String(rows.filter((r) => r.approved).length) },
      ],
    })
  }

  if (reportType === 'Workforce-06') {
    const shifts = await getShifts({ employeeId: { not: null } })
    const map = new Map<string, { client: string; pin: string; name: string; contact: string; sia: string; shifts: number; hours: number }>()
    for (const s of shifts) {
      if (!s.employee) continue
      const key = `${s.clientId}:${s.employeeId}`
      const cur = map.get(key) || {
        client: s.client.name,
        pin: s.employee.pin,
        name: `${s.employee.forename} ${s.employee.surname}`,
        contact: s.employee.contact,
        sia: s.employee.siaNumber || '—',
        shifts: 0,
        hours: 0,
      }
      cur.shifts += 1
      cur.hours += s.hours
      map.set(key, cur)
    }
    const items = Array.from(map.values())
    return NextResponse.json({
      columns: ['Client', 'PIN', 'Employee Name', 'Contact', 'SIA Number', 'Shifts Worked', 'Total Hours'],
      rows: items.map((i) => [i.client, i.pin, i.name, i.contact, i.sia, String(i.shifts), i.hours.toFixed(2)]),
      summary: [{ label: 'Unique Assignments', value: String(items.length) }],
    })
  }

  if (reportType === 'Workforce-08') {
    const docs = await prisma.employeeDocument.findMany({
      where: { docType: { in: ['TRAINING', 'QUALIFICATION'] } },
      include: { employee: { select: { pin: true, forename: true, surname: true, status: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json({
      columns: ['PIN', 'Employee', 'Record Type', 'Course / Qualification', 'Certificate #', 'Issue Date', 'Expiry Date', 'Verified', 'Status'],
      rows: docs.map((d) => [
        d.employee.pin,
        `${d.employee.forename} ${d.employee.surname}`,
        d.docType,
        d.subType || 'General Training',
        d.docNumber || '—',
        fmtDate(d.issueDate),
        fmtDate(d.expiryDate),
        d.verified ? 'Verified' : 'Unverified',
        expiryStatus(d.expiryDate),
      ]),
      summary: [{ label: 'Training Records', value: String(docs.length) }],
    })
  }

  if (reportType === 'Workforce-09') {
    const rows = await prisma.employee.findMany({
      where: { deletedAt: null, ...(dateRange ? { createdAt: dateRange } : {}) },
      include: { branch: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json({
      columns: ['Joined Date', 'PIN', 'Name', 'Branch', 'Staff Type', 'Contact', 'SIA Number', 'Vetting', 'Status'],
      rows: rows.map((r) => [
        fmtDate(r.createdAt),
        r.pin,
        `${r.forename} ${r.surname}`,
        r.branch.name,
        r.staffType,
        r.contact,
        r.siaNumber || '—',
        r.vettingStatus,
        r.status,
      ]),
      summary: [{ label: 'New Staff', value: String(rows.length) }],
    })
  }

  // =========================================================================
  // 2. CLIENT AND SITES REPORTS
  // =========================================================================
  if (reportType === 'Client-01' || reportType === 'Client-02') {
    const rows = await prisma.client.findMany({
      where: { deletedAt: null, ...(clientId ? { id: clientId } : {}) },
      include: { branch: { select: { name: true } }, _count: { select: { sites: true, invoices: true } } },
      orderBy: { name: 'asc' },
    })
    return NextResponse.json({
      columns: ['Code', 'Client Name', 'Branch', 'Contact', 'Phone', 'Email', 'Billing Email', 'VAT %', 'Sites', 'Invoices', 'Status'],
      rows: rows.map((r) => [
        r.code,
        r.name,
        r.branch.name,
        r.contactName || '—',
        r.phone || '—',
        r.email || '—',
        r.billingEmail || '—',
        `${r.vatRate}%`,
        String(r._count.sites),
        String(r._count.invoices),
        r.status,
      ]),
      summary: [{ label: 'Total Clients', value: String(rows.length) }],
    })
  }

  if (reportType === 'Site-01' || reportType === 'Site-02' || reportType === 'CLIENTS_SITES') {
    const rows = await prisma.site.findMany({
      where: {
        deletedAt: null,
        ...(clientId ? { clientId } : {}),
        ...(siteId ? { id: siteId } : {}),
      },
      include: { client: { select: { name: true } }, branch: { select: { name: true } } },
      orderBy: { name: 'asc' },
    })
    return NextResponse.json({
      columns: ['SIN', 'Site Name', 'Client', 'Branch', 'Group', 'Address', 'Postcode', 'Contact', 'Pay Rate', 'Bill Rate', 'Status'],
      rows: rows.map((r) => [
        r.sin,
        r.name,
        r.client.name,
        r.branch.name,
        r.siteGroup || '—',
        r.address || '—',
        r.postcode || '—',
        r.contactPhone || r.contactName || '—',
        fmtMoney(r.defaultPay),
        fmtMoney(r.defaultBill),
        r.status,
      ]),
      summary: [{ label: 'Total Sites', value: String(rows.length) }],
    })
  }

  // =========================================================================
  // 3. ROSTER REPORTS
  // =========================================================================
  if (
    reportType === 'Roster-01' ||
    reportType === 'Roster-04' ||
    reportType === 'Roster-06' ||
    reportType === 'Roster-09' ||
    reportType === 'Roster-10' ||
    reportType === 'SHIFTS'
  ) {
    const shifts = await getShifts()
    const totalHours = shifts.reduce((s, r) => s + r.hours, 0)
    const totalPay = shifts.reduce((s, r) => s + r.hours * r.payableAmount + r.payableExpenses, 0)
    const totalBill = shifts.reduce((s, r) => s + r.hours * r.billableAmount + r.billableExpenses, 0)
    return NextResponse.json({
      columns: ['Date', 'Client', 'Site', 'Officer', 'Duty Type', 'Time', 'Hours', 'Payable', 'Billable', 'Status'],
      rows: shifts.map((r) => [
        fmtDate(r.shiftDate),
        r.client.name,
        r.site.name,
        r.employee
          ? `${r.employee.forename} ${r.employee.surname}`
          : r.subcontractorEmployee
            ? `${r.subcontractorEmployee.forename} ${r.subcontractorEmployee.surname} (Sub)`
            : 'Unassigned',
        r.dutyType,
        `${r.startTime}-${r.endTime}`,
        r.hours.toFixed(2),
        fmtMoney(r.hours * r.payableAmount + r.payableExpenses),
        fmtMoney(r.hours * r.billableAmount + r.billableExpenses),
        r.status,
      ]),
      summary: [
        { label: 'Shifts', value: String(shifts.length) },
        { label: 'Total Hours', value: totalHours.toFixed(1) },
        { label: 'Total Payable', value: fmtMoney(totalPay) },
        { label: 'Total Billable', value: fmtMoney(totalBill) },
      ],
    })
  }

  if (reportType === 'Roster-02') {
    const shifts = await getShifts()
    const rows = shifts.map((s) => {
      const scheduledStart = new Date(`${fmtDate(s.shiftDate)}T${s.startTime}:00.000Z`)
      const bookOn = s.attendance?.bookOnTime
      let lateMins = 0
      let note = 'No Book-On'
      if (bookOn) {
        lateMins = Math.max(0, Math.round((bookOn.getTime() - scheduledStart.getTime()) / 60000))
        note = lateMins > 5 ? `Late (${lateMins} mins)` : 'On Time'
      }
      return [
        fmtDate(s.shiftDate),
        s.site.name,
        s.employee ? `${s.employee.forename} ${s.employee.surname}` : 'Unassigned',
        s.startTime,
        fmtDateTime(bookOn),
        String(lateMins),
        note,
      ]
    })
    return NextResponse.json({
      columns: ['Date', 'Site', 'Employee', 'Scheduled Start', 'Actual Book-On', 'Late (Mins)', 'Attendance Status'],
      rows,
      summary: [{ label: 'Shifts Audited', value: String(rows.length) }],
    })
  }

  if (reportType === 'Roster-03') {
    const shifts = await getShifts({ subcontractorEmployeeId: { not: null } })
    const totalHours = shifts.reduce((s, r) => s + r.hours, 0)
    return NextResponse.json({
      columns: ['Date', 'Subcontractor', 'Sub Guard', 'Client', 'Site', 'Time', 'Hours', 'Payable', 'Status'],
      rows: shifts.map((r) => [
        fmtDate(r.shiftDate),
        r.subcontractorEmployee?.subcontractor.companyName || '—',
        r.subcontractorEmployee ? `${r.subcontractorEmployee.forename} ${r.subcontractorEmployee.surname}` : '—',
        r.client.name,
        r.site.name,
        `${r.startTime}-${r.endTime}`,
        r.hours.toFixed(2),
        fmtMoney(r.hours * r.payableAmount),
        r.status,
      ]),
      summary: [
        { label: 'Sub Shifts', value: String(shifts.length) },
        { label: 'Total Hours', value: totalHours.toFixed(1) },
      ],
    })
  }

  if (reportType === 'Roster-05') {
    const shifts = await getShifts()
    return NextResponse.json({
      columns: ['Date', 'Client', 'Site', 'PIN', 'Guard Name', 'Contact', 'SIA Number', 'SIA Expiry', 'Shift Time', 'Hours', 'Status'],
      rows: shifts.map((r) => [
        fmtDate(r.shiftDate),
        r.client.name,
        r.site.name,
        r.employee?.pin || 'SUB',
        r.employee
          ? `${r.employee.forename} ${r.employee.surname}`
          : r.subcontractorEmployee
            ? `${r.subcontractorEmployee.forename} ${r.subcontractorEmployee.surname}`
            : 'Unassigned',
        r.employee?.contact || r.subcontractorEmployee?.contact || '—',
        r.employee?.siaNumber || r.subcontractorEmployee?.siaNumber || '—',
        fmtDate(r.employee?.siaExpiry || r.subcontractorEmployee?.siaExpiry),
        `${r.startTime}-${r.endTime}`,
        r.hours.toFixed(2),
        r.status,
      ]),
      summary: [{ label: 'Guard Assignments', value: String(shifts.length) }],
    })
  }

  if (reportType === 'Roster-07') {
    const shifts = await getShifts()
    const byStatus = new Map<string, { count: number; hours: number; billable: number }>()
    for (const s of shifts) {
      const cur = byStatus.get(s.status) || { count: 0, hours: 0, billable: 0 }
      cur.count += 1
      cur.hours += s.hours
      cur.billable += s.hours * s.billableAmount
      byStatus.set(s.status, cur)
    }
    return NextResponse.json({
      columns: ['Shift Status', 'Shift Count', 'Total Hours', 'Total Billable £'],
      rows: Array.from(byStatus.entries()).map(([status, v]) => [
        status,
        String(v.count),
        v.hours.toFixed(2),
        fmtMoney(v.billable),
      ]),
      summary: [{ label: 'Total Shifts', value: String(shifts.length) }],
    })
  }

  if (reportType === 'Roster-08' || reportType === 'Payroll-05') {
    const shifts = await getShifts({ employeeId: { not: null } })
    return NextResponse.json({
      columns: ['Date', 'PIN', 'Employee', 'Site', 'Scheduled', 'Book-On', 'Book-Off', 'Scheduled Hrs', 'Worked Hrs', 'Verified'],
      rows: shifts.map((s) => [
        fmtDate(s.shiftDate),
        s.employee?.pin || '—',
        s.employee ? `${s.employee.forename} ${s.employee.surname}` : '—',
        s.site.name,
        `${s.startTime}-${s.endTime}`,
        fmtDateTime(s.attendance?.bookOnTime),
        fmtDateTime(s.attendance?.bookOffTime),
        s.hours.toFixed(2),
        s.attendance?.workedHours != null ? s.attendance.workedHours.toFixed(2) : s.hours.toFixed(2),
        s.attendance?.verified ? 'Yes' : 'Pending',
      ]),
      summary: [{ label: 'Timesheet Entries', value: String(shifts.length) }],
    })
  }

  if (reportType === 'Roster-11' || reportType === 'Invoice-13') {
    const shifts = await getShifts()
    const map = new Map<string, { client: string; site: string; shifts: number; hours: number; billable: number }>()
    for (const s of shifts) {
      const key = `${s.clientId}:${s.siteId}`
      const cur = map.get(key) || { client: s.client.name, site: s.site.name, shifts: 0, hours: 0, billable: 0 }
      cur.shifts += 1
      cur.hours += s.hours
      cur.billable += s.hours * s.billableAmount
      map.set(key, cur)
    }
    const items = Array.from(map.values())
    return NextResponse.json({
      columns: ['Client', 'Site', 'Scheduled Shifts', 'Contracted Hours', 'Billable Value £'],
      rows: items.map((i) => [i.client, i.site, String(i.shifts), i.hours.toFixed(2), fmtMoney(i.billable)]),
      summary: [
        { label: 'Sites Covered', value: String(items.length) },
        { label: 'Total Hours', value: items.reduce((a, b) => a + b.hours, 0).toFixed(1) },
      ],
    })
  }

  if (reportType === 'Roster-12') {
    const shifts = await getShifts({ isTraining: true })
    return NextResponse.json({
      columns: ['Date', 'Client', 'Site', 'Trainee Officer', 'Duty Type', 'Time', 'Hours', 'Unpaid', 'Status'],
      rows: shifts.map((s) => [
        fmtDate(s.shiftDate),
        s.client.name,
        s.site.name,
        s.employee ? `${s.employee.forename} ${s.employee.surname}` : 'Unassigned',
        s.dutyType,
        `${s.startTime}-${s.endTime}`,
        s.hours.toFixed(2),
        s.isUnpaid ? 'Yes' : 'No',
        s.status,
      ]),
      summary: [{ label: 'Training Shifts', value: String(shifts.length) }],
    })
  }

  if (reportType === 'Roster-13') {
    const shifts = await getShifts()
    const map = new Map<string, { sin: string; site: string; client: string; guards: Set<string>; shifts: number; hours: number }>()
    for (const s of shifts) {
      const cur = map.get(s.siteId) || {
        sin: s.site.sin,
        site: s.site.name,
        client: s.client.name,
        guards: new Set<string>(),
        shifts: 0,
        hours: 0,
      }
      if (s.employeeId) cur.guards.add(s.employeeId)
      if (s.subcontractorEmployeeId) cur.guards.add(`sub:${s.subcontractorEmployeeId}`)
      cur.shifts += 1
      cur.hours += s.hours
      map.set(s.siteId, cur)
    }
    const items = Array.from(map.values())
    return NextResponse.json({
      columns: ['SIN', 'Site Name', 'Client', 'Unique Staff', 'Total Shifts', 'Total Staff Hours'],
      rows: items.map((i) => [i.sin, i.site, i.client, String(i.guards.size), String(i.shifts), i.hours.toFixed(2)]),
      summary: [{ label: 'Sites', value: String(items.length) }],
    })
  }

  if (reportType === 'Roster-14') {
    const shifts = await getShifts()
    const map = new Map<string, { client: string; officer: string; shifts: number; hours: number; payable: number; billable: number }>()
    for (const s of shifts) {
      const officer = s.employee ? `${s.employee.forename} ${s.employee.surname}` : 'Sub/Unassigned'
      const key = `${s.clientId}:${officer}`
      const cur = map.get(key) || { client: s.client.name, officer, shifts: 0, hours: 0, payable: 0, billable: 0 }
      cur.shifts += 1
      cur.hours += s.hours
      cur.payable += s.hours * s.payableAmount
      cur.billable += s.hours * s.billableAmount
      map.set(key, cur)
    }
    const items = Array.from(map.values())
    return NextResponse.json({
      columns: ['Client', 'Employee', 'Shifts', 'Total Hours', 'Payable £', 'Billable £', 'Margin £'],
      rows: items.map((i) => [
        i.client,
        i.officer,
        String(i.shifts),
        i.hours.toFixed(2),
        fmtMoney(i.payable),
        fmtMoney(i.billable),
        fmtMoney(i.billable - i.payable),
      ]),
      summary: [{ label: 'Analysis Rows', value: String(items.length) }],
    })
  }

  // =========================================================================
  // 4. CALL REPORTS
  // =========================================================================
  if (reportType === 'Call-01' || reportType === 'Call-02') {
    const calls = await prisma.checkCall.findMany({
      where: {
        ...(dateRange ? { scheduledTime: dateRange } : {}),
        ...(reportType === 'Call-01' ? { status: { in: ['Missed', 'Escalated'] } } : {}),
      },
      include: {
        shift: {
          include: {
            site: { select: { name: true } },
            employee: { select: { forename: true, surname: true, contact: true } },
          },
        },
      },
      orderBy: { scheduledTime: 'desc' },
      take: 300,
    })
    return NextResponse.json({
      columns: ['Scheduled Time', 'Completed Time', 'Site', 'Officer', 'Contact', 'Status', 'Escalated To', 'Notes'],
      rows: calls.map((c) => [
        fmtDateTime(c.scheduledTime),
        fmtDateTime(c.completedTime),
        c.shift.site.name,
        c.shift.employee ? `${c.shift.employee.forename} ${c.shift.employee.surname}` : 'Unassigned',
        c.shift.employee?.contact || '—',
        c.status,
        c.escalatedTo || '—',
        c.notes || '—',
      ]),
      summary: [
        { label: 'Total Calls', value: String(calls.length) },
        { label: 'Missed/Escalated', value: String(calls.filter((c) => c.status === 'Missed' || c.status === 'Escalated').length) },
      ],
    })
  }

  // =========================================================================
  // 5. FINANCE REPORTS (INVOICE)
  // =========================================================================
  if (
    reportType === 'Invoice-01' ||
    reportType === 'Invoice-12' ||
    reportType === 'Invoice-14' ||
    reportType === 'INVOICES'
  ) {
    const rows = await prisma.invoice.findMany({
      where: {
        ...(dateRange ? { issueDate: dateRange } : {}),
        ...(clientId ? { clientId } : {}),
      },
      include: { client: { select: { name: true, code: true } } },
      orderBy: { issueDate: 'desc' },
    })
    const totalAmt = rows.reduce((s, r) => s + r.totalAmount, 0)
    const totalPaid = rows.reduce((s, r) => s + r.paidAmount, 0)
    return NextResponse.json({
      columns: ['Invoice #', 'Client', 'Issue Date', 'Due Date', 'Subtotal', 'VAT', 'Total', 'Paid', 'Balance', 'Status'],
      rows: rows.map((r) => [
        r.invoiceNumber,
        r.client.name,
        fmtDate(r.issueDate),
        fmtDate(r.dueDate),
        fmtMoney(r.subtotal),
        fmtMoney(r.taxAmount),
        fmtMoney(r.totalAmount),
        fmtMoney(r.paidAmount),
        fmtMoney(r.totalAmount - r.paidAmount),
        r.status,
      ]),
      summary: [
        { label: 'Invoices', value: String(rows.length) },
        { label: 'Total Billed', value: fmtMoney(totalAmt) },
        { label: 'Total Paid', value: fmtMoney(totalPaid) },
        { label: 'Outstanding', value: fmtMoney(totalAmt - totalPaid) },
      ],
    })
  }

  if (reportType === 'Invoice-02') {
    const payments = await prisma.clientPayment.findMany({
      where: {
        ...(dateRange ? { paymentDate: dateRange } : {}),
        ...(clientId ? { invoice: { clientId } } : {}),
      },
      include: { invoice: { include: { client: { select: { name: true } } } } },
      orderBy: { paymentDate: 'desc' },
    })
    const total = payments.reduce((s, p) => s + p.amount, 0)
    return NextResponse.json({
      columns: ['Payment Date', 'Invoice #', 'Client', 'Method', 'Reference', 'Amount Paid £'],
      rows: payments.map((p) => [
        fmtDate(p.paymentDate),
        p.invoice.invoiceNumber,
        p.invoice.client.name,
        p.method,
        p.reference || '—',
        fmtMoney(p.amount),
      ]),
      summary: [
        { label: 'Payments', value: String(payments.length) },
        { label: 'Total Received', value: fmtMoney(total) },
      ],
    })
  }

  if (reportType === 'Invoice-03' || reportType === 'Invoice-15') {
    const shifts = await getShifts()
    const map = new Map<string, { client: string; site: string; hours: number; billable: number; expenses: number; vatRate: number }>()
    for (const s of shifts) {
      const cur = map.get(s.siteId) || {
        client: s.client.name,
        site: s.site.name,
        hours: 0,
        billable: 0,
        expenses: 0,
        vatRate: s.client.vatRate,
      }
      cur.hours += s.hours
      cur.billable += s.hours * s.billableAmount
      cur.expenses += s.billableExpenses
      map.set(s.siteId, cur)
    }
    const items = Array.from(map.values())
    return NextResponse.json({
      columns: ['Client', 'Site', 'Total Hours', 'Net Billable', 'Expenses', 'VAT', 'Gross Total'],
      rows: items.map((i) => {
        const net = i.billable + i.expenses
        const vat = (net * i.vatRate) / 100
        return [i.client, i.site, i.hours.toFixed(2), fmtMoney(i.billable), fmtMoney(i.expenses), fmtMoney(vat), fmtMoney(net + vat)]
      }),
      summary: [{ label: 'Sites Invoiced', value: String(items.length) }],
    })
  }

  if (reportType === 'Invoice-04' || reportType === 'Payroll-09') {
    const shifts = await getShifts({ subcontractorEmployeeId: { not: null } })
    const map = new Map<string, { agency: string; shifts: number; hours: number; payable: number; billable: number }>()
    for (const s of shifts) {
      const agency = s.subcontractorEmployee?.subcontractor.companyName || 'Unknown'
      const cur = map.get(agency) || { agency, shifts: 0, hours: 0, payable: 0, billable: 0 }
      cur.shifts += 1
      cur.hours += s.hours
      cur.payable += s.hours * s.payableAmount + s.payableExpenses
      cur.billable += s.hours * s.billableAmount + s.billableExpenses
      map.set(agency, cur)
    }
    const items = Array.from(map.values())
    return NextResponse.json({
      columns: ['Subcontractor Agency', 'Shifts', 'Total Hours', 'Subcontractor Payable £', 'Client Billable £', 'Margin £'],
      rows: items.map((i) => [i.agency, String(i.shifts), i.hours.toFixed(2), fmtMoney(i.payable), fmtMoney(i.billable), fmtMoney(i.billable - i.payable)]),
      summary: [{ label: 'Subcontractors', value: String(items.length) }],
    })
  }

  if (reportType === 'Invoice-05') {
    const shifts = await getShifts({
      OR: [{ employeeId: null, subcontractorEmployeeId: null }, { status: { in: ['Unconfirmed', 'Cancelled'] } }],
    })
    return NextResponse.json({
      columns: ['Date', 'Client', 'Site', 'Time', 'Hours', 'Assigned Officer', 'Billable At Risk £', 'Status'],
      rows: shifts.map((s) => [
        fmtDate(s.shiftDate),
        s.client.name,
        s.site.name,
        `${s.startTime}-${s.endTime}`,
        s.hours.toFixed(2),
        s.employee ? `${s.employee.forename} ${s.employee.surname}` : 'Unassigned',
        fmtMoney(s.hours * s.billableAmount),
        s.status,
      ]),
      summary: [{ label: 'Missing / Unconfirmed Shifts', value: String(shifts.length) }],
    })
  }

  if (reportType === 'Invoice-06') {
    const shifts = await getShifts()
    return NextResponse.json({
      columns: ['Date', 'Site', 'Client', 'Officer', 'Time', 'Hours', 'Bill Rate', 'Billable £', 'PO Status', 'Status'],
      rows: shifts.map((s) => [
        fmtDate(s.shiftDate),
        s.site.name,
        s.client.name,
        s.employee ? `${s.employee.forename} ${s.employee.surname}` : 'Sub/Unassigned',
        `${s.startTime}-${s.endTime}`,
        s.hours.toFixed(2),
        fmtMoney(s.billableAmount),
        fmtMoney(s.hours * s.billableAmount),
        s.poStatus || 'No PO',
        s.status,
      ]),
      summary: [{ label: 'Site Shifts', value: String(shifts.length) }],
    })
  }

  if (reportType === 'Invoice-07') {
    const shifts = await getShifts()
    const withPo = shifts.filter((s) => s.poStatus && s.poStatus.trim() !== '').length
    return NextResponse.json({
      columns: ['Date', 'Client', 'Site', 'Hours', 'Billable £', 'PO Reference / Status', 'PO Category'],
      rows: shifts.map((s) => [
        fmtDate(s.shiftDate),
        s.client.name,
        s.site.name,
        s.hours.toFixed(2),
        fmtMoney(s.hours * s.billableAmount),
        s.poStatus || '—',
        s.poStatus && s.poStatus.trim() !== '' ? 'Has PO' : 'No PO',
      ]),
      summary: [
        { label: 'With PO', value: String(withPo) },
        { label: 'Without PO', value: String(shifts.length - withPo) },
      ],
    })
  }

  if (reportType === 'Invoice-08') {
    const shifts = await getShifts()
    const map = new Map<string, { client: string; hours: number; revenue: number; cost: number }>()
    for (const s of shifts) {
      const cur = map.get(s.clientId) || { client: s.client.name, hours: 0, revenue: 0, cost: 0 }
      cur.hours += s.hours
      cur.revenue += s.hours * s.billableAmount + s.billableExpenses
      cur.cost += s.hours * s.payableAmount + s.payableExpenses
      map.set(s.clientId, cur)
    }
    const items = Array.from(map.values())
    const totalRev = items.reduce((a, b) => a + b.revenue, 0)
    const totalCost = items.reduce((a, b) => a + b.cost, 0)
    return NextResponse.json({
      columns: ['Client', 'Hours', 'Revenue (Billable)', 'Direct Cost (Payable)', 'Gross Profit £', 'Margin %'],
      rows: items.map((i) => {
        const profit = i.revenue - i.cost
        const pct = i.revenue > 0 ? `${((profit / i.revenue) * 100).toFixed(1)}%` : '0.0%'
        return [i.client, i.hours.toFixed(2), fmtMoney(i.revenue), fmtMoney(i.cost), fmtMoney(profit), pct]
      }),
      summary: [
        { label: 'Total Revenue', value: fmtMoney(totalRev) },
        { label: 'Total Cost', value: fmtMoney(totalCost) },
        { label: 'Gross Profit', value: fmtMoney(totalRev - totalCost) },
      ],
    })
  }

  if (reportType === 'Invoice-09') {
    const events = await prisma.event.findMany({
      where: { isCallout: true, ...(dateRange ? { eventDate: dateRange } : {}) },
      include: { site: { include: { client: { select: { name: true } } } } },
      orderBy: { eventDate: 'desc' },
    })
    return NextResponse.json({
      columns: ['Date', 'Client', 'Site', 'Event Type', 'Subject', 'Description', 'Status'],
      rows: events.map((e) => [
        fmtDateTime(e.eventDate),
        e.site?.client.name || '—',
        e.site?.name || '—',
        e.eventType,
        e.subjectName || '—',
        e.description,
        e.status,
      ]),
      summary: [{ label: 'Call Out Records', value: String(events.length) }],
    })
  }

  if (reportType === 'Invoice-10' || reportType === 'Invoice-11') {
    const shifts = await getShifts()
    const map = new Map<string, { client: string; shifts: number; hours: number; avgRate: number; billable: number }>()
    for (const s of shifts) {
      const cur = map.get(s.clientId) || { client: s.client.name, shifts: 0, hours: 0, avgRate: 0, billable: 0 }
      cur.shifts += 1
      cur.hours += s.hours
      cur.billable += s.hours * s.billableAmount
      map.set(s.clientId, cur)
    }
    const items = Array.from(map.values())
    return NextResponse.json({
      columns: ['Client', 'Total Shifts', 'Total Hours', 'Effective Rate £/hr', 'Total Billable £'],
      rows: items.map((i) => [
        i.client,
        String(i.shifts),
        i.hours.toFixed(2),
        fmtMoney(i.hours > 0 ? i.billable / i.hours : 0),
        fmtMoney(i.billable),
      ]),
      summary: [
        { label: 'Total Hours', value: items.reduce((a, b) => a + b.hours, 0).toFixed(1) },
        { label: 'Total Billable', value: fmtMoney(items.reduce((a, b) => a + b.billable, 0)) },
      ],
    })
  }

  // =========================================================================
  // 6. FINANCE REPORTS (PAYROLL)
  // =========================================================================
  if (reportType === 'Payroll-01' || reportType === 'Payroll-08' || reportType === 'Payroll-10') {
    const items = await prisma.payrollItem.findMany({
      where: {
        ...(employeeId ? { employeeId } : {}),
        ...(dateRange ? { payroll: { periodStart: dateRange } } : {}),
      },
      include: {
        payroll: { select: { periodLabel: true, status: true } },
        employee: { select: { pin: true, forename: true, surname: true } },
      },
      orderBy: { payroll: { periodStart: 'desc' } },
    })
    const totalNet = items.reduce((s, i) => s + i.netSalary, 0)
    return NextResponse.json({
      columns: ['Period', 'PIN', 'Employee', 'Reg Hrs', 'OT Hrs', 'Gross Wage', 'Expenses', 'Deductions', 'Net Salary', 'Payment Status'],
      rows: items.map((i) => [
        i.payroll.periodLabel,
        i.employee.pin,
        `${i.employee.forename} ${i.employee.surname}`,
        i.regularHours.toFixed(2),
        i.overtimeHours.toFixed(2),
        fmtMoney(i.grossWage),
        fmtMoney(i.expenses),
        fmtMoney(i.penalties + i.advances + i.otherDeduction),
        fmtMoney(i.netSalary),
        i.paymentStatus,
      ]),
      summary: [
        { label: 'Payslips', value: String(items.length) },
        { label: 'Total Net Pay', value: fmtMoney(totalNet) },
      ],
    })
  }

  if (reportType === 'Payroll-02' || reportType === 'PAYROLL') {
    const rows = await prisma.payroll.findMany({
      where: dateRange ? { periodStart: dateRange } : undefined,
      include: { _count: { select: { items: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json({
      columns: ['Period', 'Start Date', 'End Date', 'Staff Count', 'Total Net £', 'Finalized At', 'Status'],
      rows: rows.map((r) => [
        r.periodLabel,
        fmtDate(r.periodStart),
        fmtDate(r.periodEnd),
        String(r._count.items),
        fmtMoney(r.totalNet),
        fmtDateTime(r.finalizedAt),
        r.status,
      ]),
      summary: [
        { label: 'Payroll Runs', value: String(rows.length) },
        { label: 'Total Disbursed', value: fmtMoney(rows.reduce((a, b) => a + b.totalNet, 0)) },
      ],
    })
  }

  if (reportType === 'Payroll-03') {
    const shifts = await getShifts({ employeeId: { not: null } })
    return NextResponse.json({
      columns: ['Date', 'PIN', 'Employee', 'Site', 'Hours', 'Type', 'Payable £', 'Status'],
      rows: shifts.map((s) => [
        fmtDate(s.shiftDate),
        s.employee?.pin || '—',
        s.employee ? `${s.employee.forename} ${s.employee.surname}` : '—',
        s.site.name,
        s.hours.toFixed(2),
        s.isUnpaid ? 'Unpaid Shift' : s.isTraining ? 'Training Shift' : 'Paid Shift',
        s.isUnpaid ? fmtMoney(0) : fmtMoney(s.hours * s.payableAmount),
        s.status,
      ]),
      summary: [
        { label: 'Paid Shifts', value: String(shifts.filter((s) => !s.isUnpaid).length) },
        { label: 'Unpaid Shifts', value: String(shifts.filter((s) => s.isUnpaid).length) },
      ],
    })
  }

  if (reportType === 'Payroll-04') {
    const shifts = await getShifts({ employeeId: { not: null } })
    const map = new Map<string, { pin: string; emp: string; site: string; shifts: number; hours: number; payable: number }>()
    for (const s of shifts) {
      if (!s.employee) continue
      const key = `${s.employeeId}:${s.siteId}`
      const cur = map.get(key) || {
        pin: s.employee.pin,
        emp: `${s.employee.forename} ${s.employee.surname}`,
        site: s.site.name,
        shifts: 0,
        hours: 0,
        payable: 0,
      }
      cur.shifts += 1
      cur.hours += s.hours
      cur.payable += s.hours * s.payableAmount
      map.set(key, cur)
    }
    const items = Array.from(map.values())
    return NextResponse.json({
      columns: ['PIN', 'Employee', 'Site', 'Shifts', 'Total Hours', 'Total Payable £'],
      rows: items.map((i) => [i.pin, i.emp, i.site, String(i.shifts), i.hours.toFixed(2), fmtMoney(i.payable)]),
      summary: [{ label: 'Employee-Site Pairs', value: String(items.length) }],
    })
  }

  if (reportType === 'Payroll-06' || reportType === 'Payroll-07') {
    const shifts = await getShifts()
    const withIds = reportType === 'Payroll-07'
    return NextResponse.json({
      columns: withIds
        ? ['Shift ID', 'Date', 'Client Code', 'Client', 'SIN', 'Site', 'PIN', 'Officer', 'Hours', 'Payable £', 'Billable £', 'Margin £']
        : ['Date', 'Client', 'Site', 'Officer', 'Hours', 'Payable £', 'Billable £', 'Margin £', 'Status'],
      rows: shifts.map((s) => {
        const pay = s.hours * s.payableAmount + s.payableExpenses
        const bill = s.hours * s.billableAmount + s.billableExpenses
        const officer = s.employee ? `${s.employee.forename} ${s.employee.surname}` : 'Sub/Unassigned'
        return withIds
          ? [s.id.slice(0, 8), fmtDate(s.shiftDate), s.client.code, s.client.name, s.site.sin, s.site.name, s.employee?.pin || 'SUB', officer, s.hours.toFixed(2), fmtMoney(pay), fmtMoney(bill), fmtMoney(bill - pay)]
          : [fmtDate(s.shiftDate), s.client.name, s.site.name, officer, s.hours.toFixed(2), fmtMoney(pay), fmtMoney(bill), fmtMoney(bill - pay), s.status]
      }),
      summary: [{ label: 'Matched Shifts', value: String(shifts.length) }],
    })
  }

  if (reportType === 'Payroll-11') {
    const loans = await prisma.advancePayment.findMany({
      where: employeeId ? { employeeId } : undefined,
      include: { employee: { select: { pin: true, forename: true, surname: true } } },
      orderBy: { issuedDate: 'desc' },
    })
    const outstanding = loans.filter((l) => l.status === 'Outstanding').reduce((a, b) => a + b.amount, 0)
    return NextResponse.json({
      columns: ['Issued Date', 'PIN', 'Employee', 'Reason', 'Amount £', 'Status'],
      rows: loans.map((l) => [
        fmtDate(l.issuedDate),
        l.employee.pin,
        `${l.employee.forename} ${l.employee.surname}`,
        l.reason || '—',
        fmtMoney(l.amount),
        l.status,
      ]),
      summary: [
        { label: 'Total Loans', value: String(loans.length) },
        { label: 'Outstanding', value: fmtMoney(outstanding) },
      ],
    })
  }

  if (reportType === 'Payroll-12') {
    const holidays = await prisma.holidayRequest.findMany({
      where: {
        ...(employeeId ? { employeeId } : {}),
        ...(dateRange ? { startDate: dateRange } : {}),
      },
      include: { employee: { select: { pin: true, forename: true, surname: true } } },
      orderBy: { startDate: 'desc' },
    })
    return NextResponse.json({
      columns: ['PIN', 'Employee', 'Start Date', 'End Date', 'Days', 'Reason', 'Status', 'Reviewed By'],
      rows: holidays.map((h) => [
        h.employee.pin,
        `${h.employee.forename} ${h.employee.surname}`,
        fmtDate(h.startDate),
        fmtDate(h.endDate),
        String(h.days),
        h.reason || '—',
        h.status,
        h.reviewedBy || '—',
      ]),
      summary: [
        { label: 'Requests', value: String(holidays.length) },
        { label: 'Total Days', value: String(holidays.reduce((a, b) => a + b.days, 0)) },
      ],
    })
  }

  // =========================================================================
  // 7. PERMISSION REPORTS
  // =========================================================================
  if (reportType === 'PERMISSION-01') {
    const users = await prisma.user.findMany({
      where: { deletedAt: null },
      include: { role: true, branch: { select: { name: true } } },
      orderBy: { fullName: 'asc' },
    })
    return NextResponse.json({
      columns: ['Username', 'Full Name', 'Email', 'Role', 'Branch', 'Active', 'Last Login', 'Permissions'],
      rows: users.map((u) => [
        u.username,
        u.fullName,
        u.email,
        u.role.name,
        u.branch?.name || 'All Branches',
        u.isActive ? 'Active' : 'Disabled',
        fmtDateTime(u.lastLoginAt),
        u.role.permissions,
      ]),
      summary: [{ label: 'System Users', value: String(users.length) }],
    })
  }

  // =========================================================================
  // 8. HR & COMPLIANCE REPORTS
  // =========================================================================
  if (reportType === 'HR-01' || reportType === 'HR-02') {
    const rows = await prisma.employee.findMany({
      where: { deletedAt: null },
      orderBy: { siaExpiry: 'asc' },
    })
    return NextResponse.json({
      columns: ['PIN', 'Employee', 'SIA Number', 'SIA Type', 'SIA Expiry', 'Licence Status', 'Employment Status'],
      rows: rows.map((r) => [
        r.pin,
        `${r.forename} ${r.surname}`,
        r.siaNumber || 'Missing',
        r.siaType || '—',
        fmtDate(r.siaExpiry),
        expiryStatus(r.siaExpiry),
        r.status,
      ]),
      summary: [
        { label: 'Staff Checked', value: String(rows.length) },
        { label: 'Expiring / Expired', value: String(rows.filter((r) => { const d = daysUntil(r.siaExpiry); return d !== null && d <= 30 }).length) },
      ],
    })
  }

  if (reportType === 'HR-03' || reportType === 'HR-06') {
    const rows = await prisma.subcontractorEmployee.findMany({
      where: { deletedAt: null },
      include: { subcontractor: { select: { companyName: true } } },
      orderBy: { siaExpiry: 'asc' },
    })
    return NextResponse.json({
      columns: ['Subcontractor', 'Sub Guard', 'Contact', 'SIA Number', 'SIA Type', 'SIA Expiry', 'Licence Status', 'Approved'],
      rows: rows.map((r) => [
        r.subcontractor.companyName,
        `${r.forename} ${r.surname}`,
        r.contact || '—',
        r.siaNumber || 'Missing',
        r.siaType || '—',
        fmtDate(r.siaExpiry),
        expiryStatus(r.siaExpiry),
        r.approved ? 'Approved' : 'Pending',
      ]),
      summary: [{ label: 'Sub Staff Checked', value: String(rows.length) }],
    })
  }

  if (reportType === 'HR-04' || reportType === 'HR-05' || reportType === 'Compliance-01') {
    const docs = await prisma.employeeDocument.findMany({
      where: {
        ...(reportType === 'HR-04' ? { docType: 'VISA' } : {}),
        ...(employeeId ? { employeeId } : {}),
      },
      include: { employee: { select: { pin: true, forename: true, surname: true } } },
      orderBy: { expiryDate: 'asc' },
    })
    return NextResponse.json({
      columns: ['PIN', 'Employee', 'Document Type', 'Doc Number', 'Sub Type', 'Issue Date', 'Expiry Date', 'Status', 'Verified'],
      rows: docs.map((d) => [
        d.employee.pin,
        `${d.employee.forename} ${d.employee.surname}`,
        d.docType,
        d.docNumber || '—',
        d.subType || '—',
        fmtDate(d.issueDate),
        fmtDate(d.expiryDate),
        expiryStatus(d.expiryDate),
        d.verified ? 'Yes' : 'No',
      ]),
      summary: [{ label: 'Documents', value: String(docs.length) }],
    })
  }

  if (reportType === 'HR-07') {
    const rows = await prisma.employee.findMany({
      where: { deletedAt: null },
      include: { documents: true, branch: { select: { name: true } } },
      orderBy: { forename: 'asc' },
    })
    return NextResponse.json({
      columns: ['PIN', 'Employee', 'Branch', 'Vetting Status', 'SIA Status', 'Documents Verified', 'Overall Clearance'],
      rows: rows.map((r) => {
        const verified = r.documents.filter((d) => d.verified).length
        const cleared = r.vettingStatus === 'Verified' && (daysUntil(r.siaExpiry) ?? -1) > 0
        return [
          r.pin,
          `${r.forename} ${r.surname}`,
          r.branch.name,
          r.vettingStatus,
          expiryStatus(r.siaExpiry),
          `${verified}/${r.documents.length}`,
          cleared ? 'Cleared' : 'Action Required',
        ]
      }),
      summary: [
        { label: 'Total Staff', value: String(rows.length) },
        { label: 'Verified', value: String(rows.filter((r) => r.vettingStatus === 'Verified').length) },
      ],
    })
  }

  // =========================================================================
  // 9. EVENT REPORTS
  // =========================================================================
  if (reportType === 'Events-01') {
    const events = await prisma.event.findMany({
      where: {
        ...(dateRange ? { eventDate: dateRange } : {}),
        ...(siteId ? { siteId } : {}),
      },
      include: { site: { select: { name: true } }, branch: { select: { name: true } } },
      orderBy: { eventDate: 'desc' },
      take: 300,
    })
    return NextResponse.json({
      columns: ['Date & Time', 'Branch', 'Site', 'Event Type', 'Call Out', 'Subject', 'Description', 'Status'],
      rows: events.map((e) => [
        fmtDateTime(e.eventDate),
        e.branch.name,
        e.site?.name || '—',
        e.eventType,
        e.isCallout ? 'Yes' : 'No',
        e.subjectName || '—',
        e.description,
        e.status,
      ]),
      summary: [
        { label: 'Total Events', value: String(events.length) },
        { label: 'Open', value: String(events.filter((e) => e.status === 'Open').length) },
      ],
    })
  }

  // =========================================================================
  // 10. LOG REPORTS
  // =========================================================================
  if (reportType === 'Logs-01' || reportType === 'AUDIT_LOGS') {
    const logs = await prisma.auditLog.findMany({
      where: dateRange ? { createdAt: dateRange } : undefined,
      include: { user: { select: { username: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 250,
    })
    return NextResponse.json({
      columns: ['Timestamp', 'Username', 'Action', 'Entity Type', 'Entity ID', 'Details'],
      rows: logs.map((l) => [
        fmtDateTime(l.createdAt),
        l.user?.username || 'System',
        l.action,
        l.entityType,
        l.entityId || '—',
        l.details || '—',
      ]),
      summary: [{ label: 'Log Entries', value: String(logs.length) }],
    })
  }

  if (reportType === 'Logs-02') {
    const logs = await prisma.auditLog.findMany({
      where: {
        action: { in: ['LOGIN', 'LOGOUT', 'FORCE_LOGOUT'] },
        ...(dateRange ? { createdAt: dateRange } : {}),
      },
      include: { user: { select: { username: true, fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 250,
    })
    return NextResponse.json({
      columns: ['Timestamp', 'Username', 'Full Name', 'Email', 'Event', 'Details'],
      rows: logs.map((l) => [
        fmtDateTime(l.createdAt),
        l.user?.username || 'Unknown',
        l.user?.fullName || '—',
        l.user?.email || '—',
        l.action,
        l.details || '—',
      ]),
      summary: [{ label: 'Login Events', value: String(logs.length) }],
    })
  }

  if (reportType === 'Logs-03') {
    const logs = await prisma.auditLog.findMany({
      where: {
        entityType: { in: ['Shift', 'Attendance', 'CheckCall'] },
        ...(dateRange ? { createdAt: dateRange } : {}),
      },
      include: { user: { select: { username: true } } },
      orderBy: { createdAt: 'desc' },
      take: 250,
    })
    return NextResponse.json({
      columns: ['Timestamp', 'User', 'Action', 'Entity', 'Record ID', 'Details'],
      rows: logs.map((l) => [
        fmtDateTime(l.createdAt),
        l.user?.username || 'System',
        l.action,
        l.entityType,
        l.entityId || '—',
        l.details || '—',
      ]),
      summary: [{ label: 'Shift Log Entries', value: String(logs.length) }],
    })
  }

  return NextResponse.json({ columns: [], rows: [], summary: [] })
}
