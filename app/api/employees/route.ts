import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'
import { resolveBranchScope } from '@/lib/security'

export async function GET(req: NextRequest) {
  const auth = await requireAuth('workforce:read')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const view = searchParams.get('view') || 'ACTIVE' // ACTIVE | DORMANT | TRASH | ALL
  const search = (searchParams.get('search') || '').trim().toLowerCase()
  const branchScope = resolveBranchScope(auth.user, searchParams.get('branchId'))

  const where: Record<string, unknown> = {}
  if (branchScope) where.branchId = branchScope

  if (view === 'TRASH') {
    where.deletedAt = { not: null }
  } else {
    where.deletedAt = null
    if (view === 'DORMANT') {
      where.status = 'Dormant'
    } else if (view === 'ACTIVE') {
      where.status = 'Active'
    }
  }

  const employees = await prisma.employee.findMany({
    where,
    include: {
      branch: { select: { id: true, name: true } },
      guardGroup: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const filtered = search
    ? employees.filter((e) =>
        `${e.pin} ${e.forename} ${e.middlename || ''} ${e.surname} ${e.contact} ${e.siaNumber || ''} ${e.postcode || ''}`
          .toLowerCase()
          .includes(search)
      )
    : employees

  return NextResponse.json({ employees: filtered })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const forename = String(body.forename || '').trim()
    const surname = String(body.surname || '').trim()
    const contact = String(body.contact || '').trim()

    if (!forename || !surname || !contact) {
      return NextResponse.json(
        { error: 'Forename, surname, and contact number are required.' },
        { status: 400 }
      )
    }

    let branchId = body.branchId || auth.user.branchId
    if (!branchId) {
      const firstBranch = await prisma.branch.findFirst({ where: { deletedAt: null } })
      branchId = firstBranch?.id
    }
    if (!branchId) {
      return NextResponse.json({ error: 'No active branch found.' }, { status: 400 })
    }

    const pin = String(body.pin || Math.floor(1000 + Math.random() * 9000)).trim()

    const existingPin = await prisma.employee.findUnique({ where: { pin } })
    if (existingPin) {
      return NextResponse.json({ error: `PIN ${pin} is already assigned.` }, { status: 409 })
    }

    const employee = await prisma.employee.create({
      data: {
        pin,
        branchId,
        forename,
        middlename: body.middlename ? String(body.middlename).trim() : null,
        surname,
        email: body.email ? String(body.email).trim() : null,
        contact,
        postcode: body.postcode ? String(body.postcode).trim() : null,
        address: body.address ? String(body.address).trim() : null,
        employmentType: body.employmentType || 'Operational',
        staffType: body.staffType || 'Security Officer',
        siaNumber: body.siaNumber ? String(body.siaNumber).trim() : null,
        siaType: body.siaType ? String(body.siaType).trim() : null,
        siaExpiry: body.siaExpiry ? new Date(body.siaExpiry) : null,
        payRate: Number(body.payRate) || 12.5,
        status: body.status || 'Active',
      },
      include: { branch: { select: { id: true, name: true } } },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'Employee',
      entityId: employee.id,
      details: { pin: employee.pin, name: `${employee.forename} ${employee.surname}` },
    })

    return NextResponse.json({ employee }, { status: 201 })
  } catch (err) {
    console.error('Create employee error:', err)
    return NextResponse.json({ error: 'Failed to create employee.' }, { status: 500 })
  }
}
