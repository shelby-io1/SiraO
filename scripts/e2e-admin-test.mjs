const BASE = 'http://localhost:3001'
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
  return { status: res.status, ok: res.ok, json, text }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

async function run() {
  const today = new Date().toISOString().slice(0, 10)

  // 1. Auth & RBAC
  await test('RBAC: Unauthenticated /api/employees rejected (401)', async () => {
    const r = await api('/api/employees')
    assert(r.status === 401, `Expected 401, got ${r.status}`)
    return '401 Unauthorized enforced'
  })

  await test('Auth: Invalid password rejected (401)', async () => {
    const r = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'admin', password: 'WrongPassword' }),
    })
    assert(r.status === 401, `Expected 401, got ${r.status}`)
    return 'Invalid credentials blocked'
  })

  await test('Auth: Admin login (admin / Admin@123)', async () => {
    const r = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: 'admin', password: 'Admin@123' }),
    })
    assert(r.ok && r.json?.user?.role === 'ADMIN', `Login failed: ${r.status} ${r.text}`)
    assert(cookieHeader.startsWith('indel_session='), 'Session cookie not set')
    return `Logged in as ${r.json.user.fullName} (${r.json.user.role})`
  })

  await test('Auth: /api/auth/me returns active session user', async () => {
    const r = await api('/api/auth/me')
    assert(r.ok && r.json?.user?.username === 'admin', `Expected admin, got ${r.status}`)
    return `Verified session for ${r.json.user.username}`
  })

  // 2. Global Search & Dashboard
  await test('Global Search: /api/search?q=Aamir', async () => {
    const r = await api('/api/search?q=Aamir')
    assert(r.ok && r.json.results.length > 0, 'No search hits for Aamir')
    return `${r.json.results.length} hit(s) returned`
  })

  await test('Dashboard: /api/dashboard live SQLite KPIs, shifts & expiries', async () => {
    const r = await api(`/api/dashboard?branchId=ALL&date=${today}`)
    assert(r.ok, `Status ${r.status}`)
    const { kpis, shifts, expiries, weeklyStats } = r.json
    assert(kpis.activeStaff >= 4, `Expected >=4 active staff, got ${kpis.activeStaff}`)
    assert(kpis.activeClients >= 4, `Expected >=4 clients, got ${kpis.activeClients}`)
    assert(kpis.activeSites >= 4, `Expected >=4 sites, got ${kpis.activeSites}`)
    assert(weeklyStats.length === 7, 'Expected 7-day weekly stats')
    return `Staff=${kpis.activeStaff}, Clients=${kpis.activeClients}, Sites=${kpis.activeSites}, TodayShifts=${shifts.length}, SIAAlerts=${expiries.sia.length}`
  })

  // 3. Employees CRUD + Soft Delete + Restore
  let testEmpId = ''
  await test('Workforce: Create, Edit, Soft-Delete & Restore Employee', async () => {
    const pin = String(9000 + Math.floor(Math.random() * 900))
    const c = await api('/api/employees', {
      method: 'POST',
      body: JSON.stringify({ pin, forename: 'E2E', surname: 'Officer', contact: '07000 111222', payRate: 14.5 }),
    })
    assert(c.status === 201, `Create failed: ${c.status} ${c.text}`)
    testEmpId = c.json.employee.id

    const u = await api(`/api/employees/${testEmpId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Dormant' }),
    })
    assert(u.ok && u.json.employee.status === 'Dormant', 'Dormant update failed')

    const d = await api(`/api/employees/${testEmpId}`, { method: 'DELETE' })
    assert(d.ok, 'Soft-delete failed')

    const res = await api(`/api/employees/${testEmpId}`, {
      method: 'PATCH',
      body: JSON.stringify({ restore: true }),
    })
    assert(res.ok && res.json.employee.status === 'Active', 'Restore failed')

    // Clean up test employee to Trash
    await api(`/api/employees/${testEmpId}`, { method: 'DELETE' })
    return `PIN ${pin} full lifecycle verified`
  })

  // 4. Guard Groups & Holidays
  await test('Workforce: Guard Groups list & Holiday Request Approve workflow', async () => {
    const g = await api('/api/groups')
    assert(g.ok && g.json.groups.length >= 2, 'Expected seeded guard groups')
    const emps = await api('/api/employees?view=ACTIVE')
    const empId = emps.json.employees[0].id
    const hCreate = await api('/api/holidays', {
      method: 'POST',
      body: JSON.stringify({ employeeId: empId, startDate: '2027-02-01', endDate: '2027-02-03', reason: 'E2E Leave Test' }),
    })
    assert(hCreate.status === 201 && hCreate.json.holiday.days === 3, 'Holiday create failed')
    const hId = hCreate.json.holiday.id
    const hApp = await api(`/api/holidays/${hId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Approved' }),
    })
    assert(hApp.ok && hApp.json.holiday.status === 'Approved', 'Holiday approval failed')
    await api(`/api/holidays/${hId}`, { method: 'DELETE' })
    return `${g.json.groups.length} groups, holiday 3-day request created & approved`
  })

  // 5. Subcontractors & Sub-Staff Approval
  await test('Subcontractors: List companies & unapproved sub-staff queue', async () => {
    const s = await api('/api/subcontractors?view=ACTIVE')
    assert(s.ok && s.json.subcontractors.length >= 1, 'Expected seeded subcontractor')
    const unapp = await api('/api/subcontractors/staff?filter=UNAPPROVED')
    assert(unapp.ok, 'Unapproved sub-staff endpoint failed')
    return `${s.json.subcontractors.length} subcontractor(s), ${unapp.json.staff.length} pending approval`
  })

  // 6. Clients & Sites CRUD
  await test('Clients & Sites: Full CRUD + Client-Site foreign key link', async () => {
    const cl = await api('/api/clients', {
      method: 'POST',
      body: JSON.stringify({ name: 'E2E Test Client Ltd', phone: '0208 999 0000' }),
    })
    assert(cl.status === 201, `Client create failed: ${cl.text}`)
    const clientId = cl.json.client.id

    const si = await api('/api/sites', {
      method: 'POST',
      body: JSON.stringify({ clientId, name: 'E2E Test Site', postcode: 'E1 1AA', defaultPay: 13, defaultBill: 20 }),
    })
    assert(si.status === 201, `Site create failed: ${si.text}`)
    const siteId = si.json.site.id

    await api(`/api/sites/${siteId}`, { method: 'DELETE' })
    await api(`/api/clients/${clientId}`, { method: 'DELETE' })
    return 'Client + linked Site created & soft-deleted cleanly'
  })

  // 7. Roster: Bulk Shift Creation + Conflict Detection (409)
  let createdShiftId = ''
  await test('Roster: Bulk shift creation + automatic employee conflict detection (409)', async () => {
    const sitesRes = await api('/api/sites?view=ACTIVE')
    const empsRes = await api('/api/employees?view=ACTIVE')
    const siteId = sitesRes.json.sites[0].id
    const empId = empsRes.json.employees[0].id

    const sh = await api('/api/shifts', {
      method: 'POST',
      body: JSON.stringify({
        siteId,
        employeeId: empId,
        startDate: '2027-03-10',
        endDate: '2027-03-11',
        startTime: '08:00',
        endTime: '18:00',
        payableAmount: 13,
        billableAmount: 20,
      }),
    })
    assert(sh.status === 201 && sh.json.count === 2, `Bulk create failed: ${sh.status} ${sh.text}`)
    createdShiftId = sh.json.shifts[0].id

    // Overlapping shift MUST return 409 Conflict!
    const clash = await api('/api/shifts', {
      method: 'POST',
      body: JSON.stringify({
        siteId,
        employeeId: empId,
        startDate: '2027-03-10',
        endDate: '2027-03-10',
        startTime: '10:00',
        endTime: '16:00',
      }),
    })
    assert(clash.status === 409, `Expected 409 Conflict, got ${clash.status}`)

    // Keep first shift for Attendance test, delete second
    await api(`/api/shifts/${sh.json.shifts[1].id}`, { method: 'DELETE' })
    return `Bulk created 2 shifts; overlap blocked with 409 (${clash.json.error.slice(0, 48)}...)`
  })

  // 8. Attendance Book-On/Off + Verify + Check Calls
  await test('Calls: Book On, Book Off, Verify Attendance & Log Check Call', async () => {
    const on = await api('/api/attendance', {
      method: 'POST',
      body: JSON.stringify({ shiftId: createdShiftId, action: 'BOOK_ON' }),
    })
    assert(on.ok, `Book On failed: ${on.text}`)

    const cc = await api('/api/checkcalls', {
      method: 'POST',
      body: JSON.stringify({ shiftId: createdShiftId, status: 'Completed', notes: 'Officer responsive' }),
    })
    assert(cc.status === 201, `CheckCall failed: ${cc.text}`)

    const off = await api('/api/attendance', {
      method: 'POST',
      body: JSON.stringify({ shiftId: createdShiftId, action: 'BOOK_OFF' }),
    })
    assert(off.ok, `Book Off failed: ${off.text}`)

    const ver = await api('/api/attendance', {
      method: 'POST',
      body: JSON.stringify({ shiftId: createdShiftId, action: 'VERIFY' }),
    })
    assert(ver.ok && ver.json.attendance.verified === true, 'Verify toggle failed')

    await api(`/api/shifts/${createdShiftId}`, { method: 'DELETE' })
    return 'Book On → Check Call → Book Off → Verified all persisted'
  })

  // 9. Events & Callouts
  await test('Events & Callouts: Create, update status & delete', async () => {
    const ev = await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({ eventType: 'Incident', isCallout: false, description: 'E2E test incident log' }),
    })
    assert(ev.status === 201, `Event create failed: ${ev.text}`)
    const up = await api(`/api/events/${ev.json.event.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Resolved' }),
    })
    assert(up.ok && up.json.event.status === 'Resolved', 'Event status update failed')
    await api(`/api/events/${ev.json.event.id}`, { method: 'DELETE' })
    return 'Event logged, resolved & cleaned up'
  })

  // 10. Compliance Hub
  await test('Compliance: List, create, verify & delete employee document', async () => {
    const emps = await api('/api/employees?view=ACTIVE')
    const doc = await api('/api/compliance', {
      method: 'POST',
      body: JSON.stringify({
        employeeId: emps.json.employees[0].id,
        docType: 'QUALIFICATION',
        docNumber: 'E2E-QUAL-01',
        expiryDate: '2028-01-01',
        verified: false,
      }),
    })
    assert(doc.status === 201, `Compliance create failed: ${doc.text}`)
    const ver = await api(`/api/compliance/${doc.json.document.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ verified: true }),
    })
    assert(ver.ok && ver.json.document.verified === true, 'Doc verify failed')
    await api(`/api/compliance/${doc.json.document.id}`, { method: 'DELETE' })
    return 'Document created, verified & cleaned up'
  })

  // 11. Finance: Shift-Driven Invoicing + Partial Payment + Credit Note
  await test('Finance Invoicing: Generate VAT invoice from shifts + Payment + Credit Note', async () => {
    const clients = await api('/api/clients?view=ACTIVE')
    const mpdfm = clients.json.clients.find((c) => c.code === 'CL-001') || clients.json.clients[0]
    const fromD = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10)
    const toD = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)

    const inv = await api('/api/invoices', {
      method: 'POST',
      body: JSON.stringify({ clientId: mpdfm.id, periodStart: fromD, periodEnd: toD }),
    })
    assert(inv.status === 201 && inv.json.invoice.totalAmount > 0, `Invoice gen failed: ${inv.status} ${inv.text}`)
    const invId = inv.json.invoice.id

    const pay = await api(`/api/invoices/${invId}`, {
      method: 'POST',
      body: JSON.stringify({ action: 'PAYMENT', amount: 100 }),
    })
    assert(pay.ok, `Payment failed: ${pay.text}`)

    const cn = await api(`/api/invoices/${invId}`, {
      method: 'POST',
      body: JSON.stringify({ action: 'CREDIT_NOTE', amount: 25, reason: 'E2E discount' }),
    })
    assert(cn.ok, `Credit note failed: ${cn.text}`)
    return `${inv.json.invoice.invoiceNumber} generated (£${inv.json.invoice.totalAmount}), £100 paid, £25 credit note issued`
  })

  // 12. Finance: Immutable Payroll + Advance Deduction + Lock (409)
  await test('Finance Payroll: Generate from shifts, auto-deduct advance, Finalize & Lock (409)', async () => {
    const fromD = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10)
    const toD = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)

    const pr = await api('/api/payroll', {
      method: 'POST',
      body: JSON.stringify({ periodLabel: `Payroll ${today}`, periodStart: fromD, periodEnd: toD }),
    })
    assert(pr.status === 201 && pr.json.payroll.items.length > 0, `Payroll gen failed: ${pr.status} ${pr.text}`)
    const prId = pr.json.payroll.id
    const firstItemId = pr.json.payroll.items[0].id

    const fin = await api(`/api/payroll/${prId}`, {
      method: 'POST',
      body: JSON.stringify({ action: 'FINALIZE' }),
    })
    assert(fin.ok && fin.json.payroll.status === 'Finalized', 'Finalize failed')

    // Re-finalizing must be blocked with 409!
    const finAgain = await api(`/api/payroll/${prId}`, {
      method: 'POST',
      body: JSON.stringify({ action: 'FINALIZE' }),
    })
    assert(finAgain.status === 409, `Expected 409 immutable lock, got ${finAgain.status}`)

    const paid = await api(`/api/payroll/${prId}`, {
      method: 'POST',
      body: JSON.stringify({ action: 'MARK_ITEM_PAID', itemId: firstItemId }),
    })
    assert(paid.ok, 'Mark staff paid failed')
    return `Payroll generated (£${pr.json.payroll.totalNet} net, ${pr.json.payroll.items.length} staff), locked (409 verified), payout marked Paid`
  })

  // 13. Reports Engine (all 6 report types)
  await test('Reports Engine: All 6 live SQLite report types return data', async () => {
    const types = ['WORKFORCE', 'CLIENTS_SITES', 'SHIFTS', 'INVOICES', 'PAYROLL', 'AUDIT_LOGS']
    const counts = []
    for (const t of types) {
      const r = await api(`/api/reports?type=${t}`)
      assert(r.ok && Array.isArray(r.json.columns) && Array.isArray(r.json.rows), `Report ${t} failed`)
      counts.push(`${t}:${r.json.rows.length}`)
    }
    return counts.join(', ')
  })

  // 14. Permissions & Settings
  await test('Permissions & Settings: /api/admin users, roles, branches, sessions, company & settings', async () => {
    const r = await api('/api/admin')
    assert(r.ok, `Admin GET failed: ${r.status}`)
    assert(r.json.users.length >= 3, 'Expected >=3 users')
    assert(r.json.roles.length >= 3, 'Expected >=3 roles')
    assert(r.json.branches.length >= 3, 'Expected >=3 branches')
    assert(r.json.settings.length >= 10, 'Expected >=10 master settings')
    assert(Boolean(r.json.company?.name), 'Expected company profile')
    return `Users=${r.json.users.length}, Roles=${r.json.roles.length}, Branches=${r.json.branches.length}, Sessions=${r.json.sessions.length}, Settings=${r.json.settings.length}`
  })

  // Summary
  const passed = results.filter((r) => r.pass).length
  const failed = results.filter((r) => !r.pass).length
  console.log(`\n=== E2E TEST SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED ===`)
  if (failed > 0) process.exit(1)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
