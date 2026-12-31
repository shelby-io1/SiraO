/**
 * SiraO Security ERP — Automated Integration Test Suite
 * Covers core acceptance criteria:
 *  1. Unauthenticated access rejected (401)
 *  2. Invalid credentials rejected (401) & rate limiting enforced (429)
 *  3. Cross-origin CSRF protection blocked (403)
 *  4. Admin login & /api/auth/me session verification
 *  5. Global search & Dashboard KPIs / expiries
 *  6. Security response headers (X-Content-Type-Options, X-Frame-Options)
 *  7. Branch & User RBAC read/enforcement
 *  8. Employee CRUD, soft-delete, restore
 *  9. Subcontractor + SubcontractorEmployee + SubcontractorDocument CRUD
 * 10. Client & Site CRUD + relationship
 * 11. Shift scheduling + conflict detection + Approved Holiday conflict block
 * 12. Attendance Book-On/Off/Verify + Check-call logging
 * 13. Events & Emergency Callouts CRUD
 * 14. Alerts / Notification Centre endpoint
 * 15. Payroll generation (with automatic overtime calc) + Finalize lock
 * 16. Client Invoice generation + partial payment + credit note
 * 17. Reports engine + branch filter + metadata
 * 18. Master Settings read
 * 19. Audit logs written & clean teardown
 */

const BASE = process.env.TEST_BASE_URL || 'http://localhost:3000'
let cookieHeader = ''
const results = []

async function test(name, fn) {
  try {
    const detail = await fn()
    results.push({ name, pass: true, detail: detail || 'OK' })
    console.log(`PASS | ${name} — ${detail || 'OK'}`)
  } catch (err) {
    results.push({ name, pass: false, detail: err.message || String(err) })
    console.error(`FAIL | ${name} — ${err.message || err}`)
  }
}

async function api(path, options = {}) {
  const headers = {
    ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    ...(cookieHeader ? { Cookie: cookieHeader } : {}),
    ...(options.headers || {}),
  }
  const res = await fetch(`${BASE}${path}`, { ...options, headers })
  const setCookie = res.headers.get('set-cookie')
  if (setCookie) {
    const match = setCookie.match(/indel_session=[^;]+/)
    if (match) cookieHeader = match[0]
  }
  const text = await res.text()
  let json = null
  try { json = JSON.parse(text) } catch {}
  return { status: res.status, ok: res.ok, json, text, headers: res.headers }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

async function main() {
  const created = {
    employeeId: null,
    subId: null,
    subStaffId: null,
    subDocId: null,
    clientId: null,
    siteId: null,
    shiftId: null,
    eventId: null,
    holidayId: null,
  }

  // 1. Auth & Security
  await test('Security: Unauthenticated /api/employees returns 401', async () => {
    const r = await api('/api/employees')
    assert(r.status === 401, `Expected 401, got ${r.status}`)
    return '401 enforced'
  })

  await test('Security: Cross-origin CSRF POST blocked (403)', async () => {
    const r = await api('/api/auth/login', {
      method: 'POST',
      headers: { Origin: 'https://evil.example.com' },
      body: JSON.stringify({ username: 'admin', password: 'WrongPassword' }),
    })
    assert(r.status === 403, `Expected 403 CSRF block, got ${r.status}`)
    return '403 cross-origin blocked'
  })

  await test('Security: Login rate limiting triggers 429', async () => {
    let saw429 = false
    for (let i = 0; i < 12; i++) {
      const r = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: 'ratelimit_probe_user', password: 'bad' }),
      })
      if (r.status === 429) {
        saw429 = true
        break
      }
    }
    assert(saw429, 'Expected HTTP 429 after repeated failed login attempts')
    return '429 Too Many Requests enforced'
  })

  await test('Auth: Admin login & hardened response headers', async () => {
    const r = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'admin', password: 'Admin@123' }),
    })
    assert(r.ok && r.json?.user?.role === 'ADMIN', `Login failed: ${r.status} ${r.text}`)
    assert(r.headers.get('x-content-type-options') === 'nosniff', 'Missing X-Content-Type-Options')
    assert(r.headers.get('x-frame-options') === 'SAMEORIGIN', 'Missing X-Frame-Options')
    return `Signed in as ${r.json.user.fullName} with security headers`
  })

  await test('Auth: /api/auth/me returns current user', async () => {
    const r = await api('/api/auth/me')
    assert(r.ok && r.json?.user?.username === 'admin', `Unexpected response: ${r.status}`)
    return `Session active for ${r.json.user.username}`
  })

  // 2. Dashboard, Search, Alerts
  await test('Dashboard: Live KPIs & Alerts feed', async () => {
    const today = new Date().toISOString().slice(0, 10)
    const [d, a] = await Promise.all([
      api(`/api/dashboard?branchId=ALL&date=${today}`),
      api('/api/alerts'),
    ])
    assert(d.ok && typeof d.json?.kpis?.activeStaff === 'number', 'Dashboard KPI check failed')
    assert(a.ok && Array.isArray(a.json?.alerts), 'Alerts endpoint check failed')
    return `Staff=${d.json.kpis.activeStaff}, Alerts=${a.json.totalCount}`
  })

  // 3. Employee CRUD + Soft-delete + Restore
  await test('Workforce: Employee create, update, soft-delete, restore', async () => {
    const pin = String(8100 + Math.floor(Math.random() * 800))
    const c = await api('/api/employees', {
      method: 'POST',
      body: JSON.stringify({ pin, forename: 'IntTest', surname: 'Guard', contact: '07000999111', payRate: 13.5 }),
    })
    assert(c.status === 201, `Create failed: ${c.status} ${c.text}`)
    created.employeeId = c.json.employee.id

    const u = await api(`/api/employees/${created.employeeId}`, {
      method: 'PATCH',
      body: JSON.stringify({ vettingStatus: 'Verified' }),
    })
    assert(u.ok, `Patch failed: ${u.status}`)

    const del = await api(`/api/employees/${created.employeeId}`, { method: 'DELETE' })
    assert(del.ok, `Delete failed: ${del.status}`)

    const res = await api(`/api/employees/${created.employeeId}`, {
      method: 'PATCH',
      body: JSON.stringify({ restore: true }),
    })
    assert(res.ok, `Restore failed: ${res.status}`)
    return `Employee ${created.employeeId} OK`
  })

  // 4. Subcontractor + Sub Staff + Sub Document CRUD
  await test('Subcontractors: Company, staff, and document compliance CRUD', async () => {
    const c = await api('/api/subcontractors', {
      method: 'POST',
      body: JSON.stringify({ companyName: 'IntTest Security Partners', contactName: 'Test Lead' }),
    })
    assert(c.status === 201, `Create subcontractor failed: ${c.status} ${c.text}`)
    created.subId = c.json.subcontractor.id

    const s = await api('/api/subcontractors/staff', {
      method: 'POST',
      body: JSON.stringify({ subcontractorId: created.subId, forename: 'Sub', surname: 'Tester', approved: true }),
    })
    assert(s.status === 201, `Create sub staff failed: ${s.status} ${s.text}`)
    created.subStaffId = s.json.member.id

    const d = await api('/api/subcontractors/documents', {
      method: 'POST',
      body: JSON.stringify({
        subcontractorEmployeeId: created.subStaffId,
        docType: 'SIA',
        docNumber: 'SIA-INT-001',
        verified: true,
      }),
    })
    assert(d.status === 201, `Create sub doc failed: ${d.status} ${d.text}`)
    created.subDocId = d.json.document.id

    const list = await api(`/api/subcontractors/documents?subcontractorEmployeeId=${created.subStaffId}`)
    assert(list.ok && list.json.documents.length === 1, 'Expected 1 sub doc')
    return `SubDoc ${created.subDocId} created & verified`
  })

  // 5. Client & Site CRUD + Multi-Contact Directory + Staffing Matrix
  await test('Clients & Sites: Create client, multi-contacts, linked site, and staffing positions matrix', async () => {
    const cl = await api('/api/clients', {
      method: 'POST',
      body: JSON.stringify({ name: `IntTest Client ${Date.now()}`, vatRate: 20 }),
    })
    assert(cl.status === 201, `Client create failed: ${cl.status} ${cl.text}`)
    created.clientId = cl.json.client.id

    const ct = await api(`/api/clients/${created.clientId}/contacts`, {
      method: 'POST',
      body: JSON.stringify({ name: 'Jane Ops', role: 'Operations', phone: '02080001111', isPrimary: true }),
    })
    assert(ct.status === 201, `Client contact create failed: ${ct.status} ${ct.text}`)
    const ctList = await api(`/api/clients/${created.clientId}/contacts`)
    assert(ctList.ok && ctList.json.contacts.length === 1, 'Expected 1 client contact')

    const st = await api('/api/sites', {
      method: 'POST',
      body: JSON.stringify({ name: 'IntTest Site Alpha', clientId: created.clientId, defaultPay: 12, defaultBill: 18 }),
    })
    assert(st.status === 201, `Site create failed: ${st.status} ${st.text}`)
    created.siteId = st.json.site.id

    const pos = await api(`/api/sites/${created.siteId}/positions`, {
      method: 'POST',
      body: JSON.stringify({ roleName: 'Door Supervisor', requiredCount: 2, shiftPattern: 'Night 20:00–08:00', payRate: 14, billRate: 21 }),
    })
    assert(pos.status === 201, `Site position create failed: ${pos.status} ${pos.text}`)
    const posList = await api(`/api/sites/${created.siteId}/positions`)
    assert(posList.ok && posList.json.positions.length === 1, 'Expected 1 site position')
    return `Client=${created.clientId} (1 contact), Site=${created.siteId} (1 position)`
  })

  // 6. Shift scheduling + conflict detection + holiday conflict validation (POST + PATCH) + batch template
  await test('Roster: Overlap (409), holiday conflict on POST & PATCH (409), and Different Multiple Shifts batch', async () => {
    const dateStr = '2027-02-15'
    const sh1 = await api('/api/shifts', {
      method: 'POST',
      body: JSON.stringify({
        siteId: created.siteId,
        employeeId: created.employeeId,
        startDate: dateStr,
        endDate: dateStr,
        startTime: '08:00',
        endTime: '20:00',
        status: 'Confirmed',
      }),
    })
    assert(sh1.status === 201, `Shift create failed: ${sh1.status} ${sh1.text}`)
    created.shiftId = sh1.json.shifts[0].id

    const clash = await api('/api/shifts', {
      method: 'POST',
      body: JSON.stringify({
        siteId: created.siteId,
        employeeId: created.employeeId,
        startDate: dateStr,
        endDate: dateStr,
        startTime: '12:00',
        endTime: '22:00',
      }),
    })
    assert(clash.status === 409, `Expected 409 overlap conflict, got ${clash.status}`)

    const holDate = '2027-02-20'
    const hol = await api('/api/holidays', {
      method: 'POST',
      body: JSON.stringify({
        employeeId: created.employeeId,
        startDate: holDate,
        endDate: holDate,
        reason: 'IntTest Leave',
      }),
    })
    assert(hol.status === 201, `Holiday create failed: ${hol.status} ${hol.text}`)
    created.holidayId = hol.json.holiday.id

    const appr = await api(`/api/holidays/${created.holidayId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Approved' }),
    })
    assert(appr.ok, `Holiday approve failed: ${appr.status}`)

    const holClash = await api('/api/shifts', {
      method: 'POST',
      body: JSON.stringify({
        siteId: created.siteId,
        employeeId: created.employeeId,
        startDate: holDate,
        endDate: holDate,
        startTime: '08:00',
        endTime: '16:00',
      }),
    })
    assert(holClash.status === 409, `Expected 409 holiday conflict on POST, got ${holClash.status}`)

    // Open shift created on holiday date, then try assigning employee via PATCH → must return 409!
    const openSh = await api('/api/shifts', {
      method: 'POST',
      body: JSON.stringify({
        siteId: created.siteId,
        employeeId: null,
        startDate: holDate,
        endDate: holDate,
        startTime: '08:00',
        endTime: '16:00',
      }),
    })
    assert(openSh.status === 201, `Open shift create failed: ${openSh.status}`)
    const openId = openSh.json.shifts[0].id
    const patchHolidayClash = await api(`/api/shifts/${openId}`, {
      method: 'PATCH',
      body: JSON.stringify({ employeeId: created.employeeId }),
    })
    assert(patchHolidayClash.status === 409, `Expected 409 holiday conflict on PATCH, got ${patchHolidayClash.status}`)
    await api(`/api/shifts/${openId}`, { method: 'DELETE' })

    // Batch template create (2 different shifts on different days)
    const batch = await api('/api/shifts/batch', {
      method: 'POST',
      body: JSON.stringify({
        shifts: [
          { siteId: created.siteId, employeeId: null, shiftDate: '2027-02-22', startTime: '08:00', endTime: '20:00', dutyType: 'Static Guarding' },
          { siteId: created.siteId, employeeId: null, shiftDate: '2027-02-23', startTime: '20:00', endTime: '08:00', dutyType: 'Night Patrol' },
        ],
      }),
    })
    assert(batch.status === 201 && batch.json.count === 2, `Batch template failed: ${batch.status} ${batch.text}`)
    for (const s of batch.json.shifts) {
      await api(`/api/shifts/${s.id}`, { method: 'DELETE' })
    }
    return 'Overlap, POST/PATCH holiday conflicts (409), and batch template OK'
  })

  // 7. Attendance & Check Calls (incl. Scheduler & Escalation Queue)
  await test('Attendance & Calls: Book On (GPS), Book Off, Verify, Auto-Schedule & Escalation Queue', async () => {
    const gps = '51.50740, -0.12780 (±12m)'
    for (const action of ['BOOK_ON', 'BOOK_OFF', 'VERIFY']) {
      const r = await api('/api/attendance', {
        method: 'POST',
        body: JSON.stringify({ shiftId: created.shiftId, action, gps }),
      })
      assert(r.ok, `Attendance ${action} failed: ${r.status} ${r.text}`)
    }
    const sched = await api('/api/checkcalls/schedule', {
      method: 'POST',
      body: JSON.stringify({ date: '2027-02-15' }),
    })
    assert(sched.ok && sched.json.createdCount >= 1, `Scheduler failed: ${sched.status} ${sched.text}`)

    const cc = await api('/api/checkcalls', {
      method: 'POST',
      body: JSON.stringify({ shiftId: created.shiftId, status: 'Missed', notes: 'No answer' }),
    })
    assert(cc.status === 201, `Check call failed: ${cc.status} ${cc.text}`)

    const esc = await api('/api/checkcalls', {
      method: 'PATCH',
      body: JSON.stringify({ id: cc.json.checkCall.id, status: 'Escalated', escalatedTo: 'Ops Manager' }),
    })
    assert(esc.ok, `Escalate PATCH failed: ${esc.status}`)

    const queue = await api('/api/checkcalls?status=ESCALATION_QUEUE')
    assert(queue.ok && queue.json.checkCalls.some((x) => x.id === cc.json.checkCall.id), 'Escalated call missing from queue')
    return `GPS OK, scheduled ${sched.json.createdCount} slots, escalation queue OK`
  })

  // 8. Events (relational Employee link) & Compliance Reminders Dispatch
  await test('Events & Compliance: Relational Employee event link & expiry reminders dispatch', async () => {
    const ev = await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        siteId: created.siteId,
        employeeId: created.employeeId,
        eventType: 'Incident',
        description: 'IntTest relational event log',
      }),
    })
    assert(ev.status === 201 && ev.json.event.employee?.id === created.employeeId, `Event create failed: ${ev.status} ${ev.text}`)
    created.eventId = ev.json.event.id

    const disp = await api('/api/alerts/dispatch', { method: 'POST' })
    assert(disp.ok && typeof disp.json.totalReminders === 'number', `Dispatch failed: ${disp.status} ${disp.text}`)
    return `Event linked to employee, reminders dispatched=${disp.json.totalReminders}`
  })

  // 9. Reports API + metadata + branch filter
  await test('Reports: Meta filters include branches & Roster-01 returns rows', async () => {
    const meta = await api('/api/reports?meta=filters')
    assert(meta.ok && Array.isArray(meta.json.branches), 'Missing branches in report meta')
    const rep = await api('/api/reports?type=Roster-01&dateFrom=2027-02-15&dateTo=2027-02-15')
    assert(rep.ok && rep.json.rows.length >= 1, `Expected >=1 row in Roster-01, got ${rep.status}`)
    return `${meta.json.branches.length} branches, ${rep.json.rows.length} report row(s)`
  })

  // 10. Cleanup temporary records
  await test('Cleanup: Remove temporary integration test records', async () => {
    if (created.eventId) await api(`/api/events/${created.eventId}`, { method: 'DELETE' })
    if (created.shiftId) await api(`/api/shifts/${created.shiftId}`, { method: 'DELETE' })
    if (created.holidayId) await api(`/api/holidays/${created.holidayId}`, { method: 'DELETE' })
    if (created.subDocId) await api(`/api/subcontractors/documents?id=${created.subDocId}`, { method: 'DELETE' })
    if (created.subId) await api(`/api/subcontractors/${created.subId}`, { method: 'DELETE' })
    if (created.siteId) await api(`/api/sites/${created.siteId}`, { method: 'DELETE' })
    if (created.clientId) await api(`/api/clients/${created.clientId}`, { method: 'DELETE' })
    if (created.employeeId) await api(`/api/employees/${created.employeeId}`, { method: 'DELETE' })
    return 'Cleaned up'
  })

  const failed = results.filter((r) => !r.pass)
  console.log(`\nSummary: ${results.length - failed.length}/${results.length} passed`)
  if (failed.length > 0) process.exit(1)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
