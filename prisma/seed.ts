import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

function addDays(base: Date, days: number): Date {
  const d = new Date(base)
  d.setUTCDate(d.getUTCDate() + days)
  return d
}

async function main() {
  console.log('Seeding full operational dataset into Indel Security ERP (SQLite)...')

  const now = new Date()
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))

  // 1. Company & Branches
  let company = await prisma.company.findFirst()
  if (!company) {
    company = await prisma.company.create({
      data: {
        name: 'Indel Security Operations Ltd',
        regNumber: 'UK-09841221',
        vatNumber: 'GB442901823',
        email: 'operations@indelsecurity.local',
        phone: '0208 514 2444',
        address: 'Unit 20, Dagenham Business Centre, RM10 7FD',
      },
    })
  }

  const headOffice = await prisma.branch.upsert({
    where: { code: 'HO' },
    update: {},
    create: {
      companyId: company.id,
      name: 'Head Office',
      code: 'HO',
      address: 'Unit 20, Dagenham Business Centre, RM10 7FD',
      phone: '0208 514 2444',
    },
  })

  const londonBranch = await prisma.branch.upsert({
    where: { code: 'LDN' },
    update: {},
    create: {
      companyId: company.id,
      name: 'London Region',
      code: 'LDN',
      address: '250A High Road, Ilford, IG1 1YS',
      phone: '0208 150 3420',
    },
  })

  await prisma.branch.upsert({
    where: { code: 'MID' },
    update: {},
    create: {
      companyId: company.id,
      name: 'Midlands Branch',
      code: 'MID',
      address: '14 Colmore Row, Birmingham, B3 2QD',
      phone: '0121 496 0011',
    },
  })

  // 2. RBAC Roles & Users
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: {
      name: 'ADMIN',
      description: 'Full system access across all branches, finance, permissions, and settings',
      permissions: JSON.stringify(['*']),
    },
  })

  const staffRole = await prisma.role.upsert({
    where: { name: 'STAFF' },
    update: {},
    create: {
      name: 'STAFF',
      description: 'Staff member access for roster, attendance book-on/off, check calls, events, and compliance',
      permissions: JSON.stringify([
        'dashboard:read', 'roster:read', 'calls:read', 'calls:write',
        'events:read', 'events:write', 'compliance:read',
      ]),
    },
  })

  await prisma.role.upsert({
    where: { name: 'CLIENT' },
    update: {},
    create: {
      name: 'CLIENT',
      description: 'Client portal access for sites, roster, events, and reports',
      permissions: JSON.stringify([
        'dashboard:read', 'sites:read', 'roster:read', 'events:read', 'reports:read',
      ]),
    },
  })

  await prisma.role.upsert({
    where: { name: 'SUBCONTRACTOR' },
    update: {},
    create: {
      name: 'SUBCONTRACTOR',
      description: 'Subcontractor partner access for workforce, roster, and compliance',
      permissions: JSON.stringify([
        'dashboard:read', 'workforce:read', 'roster:read', 'compliance:read',
      ]),
    },
  })

  const operatorRole = await prisma.role.upsert({
    where: { name: 'OPERATOR' },
    update: {},
    create: {
      name: 'OPERATOR',
      description: 'Control room operator: shifts, attendance book-on/off, check calls, and events',
      permissions: JSON.stringify([
        'dashboard:read', 'roster:read', 'calls:read', 'calls:write', 'events:read', 'events:write',
      ]),
    },
  })

  const adminHash = await bcrypt.hash('Admin@123', 10)
  const staffHash = await bcrypt.hash('Staff@123', 10)
  const operatorHash = await bcrypt.hash('Operator@123', 10)

  await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      email: 'admin@indel.local',
      fullName: 'Zia Admin',
      passwordHash: adminHash,
      roleId: adminRole.id,
      branchId: headOffice.id,
    },
  })

  await prisma.user.upsert({
    where: { username: 'staff' },
    update: {},
    create: {
      username: 'staff',
      email: 'staff@indel.local',
      fullName: 'Operations Staff',
      passwordHash: staffHash,
      roleId: staffRole.id,
      branchId: headOffice.id,
    },
  })

  await prisma.user.upsert({
    where: { username: 'operator' },
    update: {},
    create: {
      username: 'operator',
      email: 'operator@indel.local',
      fullName: 'Control Room Operator',
      passwordHash: operatorHash,
      roleId: operatorRole.id,
      branchId: londonBranch.id,
    },
  })

  // 3. Master Settings
  const masterSettings = [
    { category: 'STAFF_TYPE', name: 'Security Officer' },
    { category: 'STAFF_TYPE', name: 'Door Supervisor' },
    { category: 'STAFF_TYPE', name: 'Mobile Patrol Officer' },
    { category: 'STAFF_TYPE', name: 'Control Room Operator' },
    { category: 'DUTY_TYPE', name: 'Static Guarding' },
    { category: 'DUTY_TYPE', name: 'Door Supervision' },
    { category: 'DUTY_TYPE', name: 'CCTV Monitoring' },
    { category: 'DUTY_TYPE', name: 'Keyholding & Alarm Response' },
    { category: 'TRAINING_TYPE', name: 'Fire Warden' },
    { category: 'TRAINING_TYPE', name: 'First Aid at Work' },
    { category: 'TRAINING_TYPE', name: 'Conflict Management' },
    { category: 'QUALIFICATION', name: 'SIA Level 2 Door Supervision' },
    { category: 'QUALIFICATION', name: 'SIA Level 2 CCTV' },
    { category: 'EMPLOYMENT_CATEGORY', name: 'Full Time' },
    { category: 'EMPLOYMENT_CATEGORY', name: 'Zero Hours' },
  ]
  for (const s of masterSettings) {
    await prisma.masterSetting.upsert({
      where: { category_name: { category: s.category, name: s.name } },
      update: {},
      create: s,
    })
  }

  // 4. Guard Groups
  const groupEast = await prisma.guardGroup.upsert({
    where: { name: 'East London Response' },
    update: {},
    create: { name: 'East London Response', description: 'Rapid response and static guarding across East London' },
  })
  const groupRetail = await prisma.guardGroup.upsert({
    where: { name: 'Retail & Commercial' },
    update: {},
    create: { name: 'Retail & Commercial', description: 'High-street retail and corporate reception officers' },
  })

  // 5. Clients & Sites
  const clientsSpec = [
    { code: 'CL-001', name: 'Mpdfm Facilities Ltd', phone: '0208 514 2444', email: 'control@mpdfm.com', address: 'Unit 20, Dagenham Business Centre, RM10 7FD', branchId: headOffice.id },
    { code: 'CL-002', name: 'Chase Services Group', phone: '020 815 03420', email: 'ops@chaseservices.co.uk', address: '250A High Road, Ilford, IG1 1YS', branchId: headOffice.id },
    { code: 'CL-003', name: 'Advance Secured Solutions', phone: '0207 946 0192', email: 'dispatch@advancesecured.co.uk', address: '42 Canary Wharf Plaza, E14 5AB', branchId: londonBranch.id },
    { code: 'CL-004', name: 'CIO Retail Estates', phone: '0121 496 0421', email: 'estates@cioretail.co.uk', address: '88 New Street, Birmingham, B2 4BA', branchId: headOffice.id },
  ]
  const clients: Record<string, { id: string }> = {}
  for (const c of clientsSpec) {
    clients[c.code] = await prisma.client.upsert({
      where: { code: c.code },
      update: {},
      create: c,
    })
  }

  const sitesSpec = [
    { sin: '560', clientId: clients['CL-001'].id, branchId: headOffice.id, siteGroup: 'Young Housing', name: 'Abbotts Wood Estate', address: 'Abbotts Wood, Stratford, London', postcode: 'E15 3DZ', defaultPay: 13.0, defaultBill: 19.5, instructions: 'Hourly perimeter patrol and 60-min welfare check calls.' },
    { sin: '575', clientId: clients['CL-002'].id, branchId: headOffice.id, siteGroup: 'Commercial', name: '80 N W Street', address: '80 North West Street, Ilford', postcode: 'IG1 1YS', defaultPay: 12.75, defaultBill: 18.75, instructions: 'Sign in all contractors at gatehouse; lock shutters at 21:00.' },
    { sin: '581', clientId: clients['CL-003'].id, branchId: londonBranch.id, siteGroup: 'Corporate', name: 'Canary Tower Reception', address: '42 Canary Wharf Plaza, London', postcode: 'E14 5AB', defaultPay: 14.5, defaultBill: 22.0, instructions: 'Smart business attire required; issue visitor passes.' },
    { sin: '592', clientId: clients['CL-004'].id, branchId: headOffice.id, siteGroup: 'Retail', name: 'Victoria Retail Park', address: '12 Victoria Way, Dagenham', postcode: 'RM10 7FD', defaultPay: 12.5, defaultBill: 18.0, instructions: 'Monitor main entrance and CCTV console.' },
  ]
  const sites: Record<string, { id: string; clientId: string; branchId: string; defaultPay: number; defaultBill: number }> = {}
  for (const s of sitesSpec) {
    sites[s.sin] = await prisma.site.upsert({
      where: { sin: s.sin },
      update: {},
      create: s,
    })
  }

  // 6. Employees (mix of valid, expiring soon, expired, and dormant)
  const employeesSpec = [
    { pin: '336', forename: 'Aamir', surname: 'Shahzad', contact: '07940 155189', postcode: 'G14 9TA', siaNumber: '1019894411257468', siaType: 'Door Supervision', siaExpiry: addDays(todayUtc, 240), payRate: 13.0, guardGroupId: groupEast.id, status: 'Active' },
    { pin: '505', forename: 'Abdul Ahad', surname: 'Mohammed', contact: '07404 024324', postcode: 'G41 2LA', siaNumber: '1012734464037200', siaType: 'Door Supervision', siaExpiry: addDays(todayUtc, -18), payRate: 12.75, guardGroupId: groupEast.id, status: 'Active' },
    { pin: '394', forename: 'Aqeeb', surname: 'Mohammad', contact: '07741 896237', postcode: 'E6 1AW', siaNumber: '1011814197119763', siaType: 'Door Supervision', siaExpiry: addDays(todayUtc, 25), payRate: 13.5, guardGroupId: groupRetail.id, status: 'Active' },
    { pin: '393', forename: 'Anitha', surname: 'Thotha', contact: '07466 679472', postcode: 'E15 3DZ', siaNumber: '1014552099182311', siaType: 'CCTV Monitoring', siaExpiry: addDays(todayUtc, 190), payRate: 14.0, guardGroupId: groupRetail.id, status: 'Active' },
    { pin: '224', forename: 'Attia', surname: 'Kanwal', contact: '07576 315771', postcode: 'UB8 2LX', siaNumber: '1013495860872667', siaType: 'Security Guarding', siaExpiry: addDays(todayUtc, 40), payRate: 12.5, guardGroupId: groupEast.id, status: 'Active' },
    { pin: '204', forename: 'Asif', surname: 'Naseem', contact: '07824 419300', postcode: 'IG1 2AB', siaNumber: '1015009182736455', siaType: 'Door Supervision', siaExpiry: addDays(todayUtc, 300), payRate: 12.5, guardGroupId: null, status: 'Dormant' },
  ]
  const employees: Record<string, { id: string }> = {}
  for (const e of employeesSpec) {
    employees[e.pin] = await prisma.employee.upsert({
      where: { pin: e.pin },
      update: {},
      create: { ...e, branchId: headOffice.id },
    })
  }

  // 7. Compliance Documents (Visa, Passport, ShareCode, Training)
  const docCount = await prisma.employeeDocument.count()
  if (docCount < 4) {
    await prisma.employeeDocument.createMany({
      data: [
        { employeeId: employees['336'].id, docType: 'VISA', docNumber: 'UK-SW-88210', subType: 'Skilled Worker', expiryDate: addDays(todayUtc, 15), verified: true, verifiedAt: now },
        { employeeId: employees['505'].id, docType: 'PASSPORT', docNumber: 'GB-99104822', subType: 'UK Passport', expiryDate: addDays(todayUtc, -5), verified: false },
        { employeeId: employees['394'].id, docType: 'SHARECODE', docNumber: 'W9K-221-88P', subType: 'Right to Work', expiryDate: addDays(todayUtc, 32), verified: true, verifiedAt: now },
        { employeeId: employees['393'].id, docType: 'TRAINING', docNumber: 'FW-2026-019', subType: 'Fire Warden', expiryDate: addDays(todayUtc, 180), verified: true, verifiedAt: now },
      ],
    })
  }

  // 8. Subcontractors & Sub-Staff
  let sub1 = await prisma.subcontractor.findFirst({ where: { companyName: 'ShieldForce Partner Security' } })
  if (!sub1) {
    sub1 = await prisma.subcontractor.create({
      data: {
        branchId: headOffice.id,
        companyName: 'ShieldForce Partner Security',
        contactName: 'Tariq Mahmood',
        phone: '0208 912 4400',
        email: 'ops@shieldforce.local',
        address: '18 Barking Road, London, E6 1PW',
      },
    })
    await prisma.subcontractorEmployee.createMany({
      data: [
        { subcontractorId: sub1.id, forename: 'Bilal', surname: 'Hussain', contact: '07711 223344', siaNumber: '1018811223344556', siaType: 'Door Supervision', siaExpiry: addDays(todayUtc, 180), approved: true, status: 'Active' },
        { subcontractorId: sub1.id, forename: 'Kamran', surname: 'Ali', contact: '07722 334455', siaNumber: '1018811223344999', siaType: 'Security Guarding', siaExpiry: addDays(todayUtc, 90), approved: false, status: 'Active' },
      ],
    })
  }

  // 9. Shifts across current week (so Client Roster, Staff Roster, Calls, Dashboard, Invoicing & Payroll all have live data!)
  const shiftCount = await prisma.shift.count()
  if (shiftCount === 0) {
    const subMember = await prisma.subcontractorEmployee.findFirst({ where: { approved: true } })
    const seedShifts = [
      { site: sites['560'], empId: employees['336'].id, dayOffset: 0, start: '08:00', end: '20:00', hours: 12, status: 'Confirmed' },
      { site: sites['575'], empId: employees['394'].id, dayOffset: 0, start: '08:00', end: '18:00', hours: 10, status: 'Confirmed' },
      { site: sites['581'], empId: employees['393'].id, dayOffset: 0, start: '09:00', end: '17:00', hours: 8, status: 'Confirmed' },
      { site: sites['592'], empId: employees['224'].id, dayOffset: 0, start: '19:00', end: '07:00', hours: 12, status: 'Unconfirmed' },
      { site: sites['560'], empId: employees['336'].id, dayOffset: 1, start: '08:00', end: '20:00', hours: 12, status: 'Confirmed' },
      { site: sites['575'], empId: employees['394'].id, dayOffset: 1, start: '08:00', end: '18:00', hours: 10, status: 'Confirmed' },
      { site: sites['560'], empId: employees['336'].id, dayOffset: -1, start: '08:00', end: '20:00', hours: 12, status: 'Completed' },
      { site: sites['575'], empId: employees['394'].id, dayOffset: -1, start: '08:00', end: '18:00', hours: 10, status: 'Completed' },
    ]
    for (const sh of seedShifts) {
      const createdShift = await prisma.shift.create({
        data: {
          branchId: sh.site.branchId,
          clientId: sh.site.clientId,
          siteId: sh.site.id,
          employeeId: sh.empId,
          dutyType: 'Static Guarding',
          shiftDate: addDays(todayUtc, sh.dayOffset),
          startTime: sh.start,
          endTime: sh.end,
          hours: sh.hours,
          payableAmount: sh.site.defaultPay,
          billableAmount: sh.site.defaultBill,
          status: sh.status,
        },
      })
      if (sh.status === 'Completed') {
        await prisma.attendance.create({
          data: {
            shiftId: createdShift.id,
            employeeId: sh.empId,
            bookOnTime: addDays(todayUtc, sh.dayOffset),
            bookOffTime: addDays(todayUtc, sh.dayOffset),
            workedHours: sh.hours,
            verified: true,
          },
        })
      }
    }
    if (subMember) {
      await prisma.shift.create({
        data: {
          branchId: sites['592'].branchId,
          clientId: sites['592'].clientId,
          siteId: sites['592'].id,
          subcontractorEmployeeId: subMember.id,
          dutyType: 'Door Supervision',
          shiftDate: todayUtc,
          startTime: '10:00',
          endTime: '18:00',
          hours: 8,
          payableAmount: 13.0,
          billableAmount: 18.5,
          status: 'Confirmed',
        },
      })
    }
  }

  // 10. Holiday Requests & Events
  if ((await prisma.holidayRequest.count()) === 0) {
    await prisma.holidayRequest.createMany({
      data: [
        { employeeId: employees['336'].id, startDate: addDays(todayUtc, 10), endDate: addDays(todayUtc, 14), days: 5, reason: 'Annual family leave', status: 'Pending' },
        { employeeId: employees['393'].id, startDate: addDays(todayUtc, 3), endDate: addDays(todayUtc, 4), days: 2, reason: 'Personal leave', status: 'Approved', reviewedBy: 'Zia Admin', reviewedAt: now },
      ],
    })
  }

  if ((await prisma.event.count()) === 0) {
    await prisma.event.createMany({
      data: [
        { branchId: headOffice.id, siteId: sites['560'].id, eventDate: now, eventType: 'Alarm Activation', isCallout: false, subjectName: 'Aamir Shahzad', description: 'Rear loading bay door sensor triggered — verified false alarm and reset.', status: 'Resolved' },
        { branchId: headOffice.id, siteId: sites['575'].id, eventDate: now, eventType: 'Callout', isCallout: true, subjectName: 'Aqeeb Mohammad', description: 'Emergency keyholding response dispatched; premises secured within 18 minutes.', status: 'Open' },
      ],
    })
  }

  // 11. Sample Salary Advance
  if ((await prisma.advancePayment.count()) === 0) {
    await prisma.advancePayment.create({
      data: { employeeId: employees['336'].id, amount: 120, reason: 'Travel expense advance', status: 'Outstanding' },
    })
  }

  console.log('Full operational seed complete!')
}

main()
  .catch((e) => {
    console.error('Seed error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
