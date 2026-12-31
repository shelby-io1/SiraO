import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { logAudit } from '@/lib/auth'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const forename = String(body.forename || '').trim()
    const surname = String(body.surname || '').trim()
    const contact = String(body.contact || '').trim()
    const email = body.email ? String(body.email).trim() : null
    const siaNumber = body.siaNumber ? String(body.siaNumber).trim() : null
    const siaType = body.siaType ? String(body.siaType).trim() : 'Door Supervision'
    const postcode = body.postcode ? String(body.postcode).trim() : null
    const address = body.address ? String(body.address).trim() : null

    if (!forename || !surname || !contact) {
      return NextResponse.json(
        { error: 'First name, last name, and phone number are required.' },
        { status: 400 }
      )
    }

    const firstBranch = await prisma.branch.findFirst({ where: { deletedAt: null, isActive: true } })
    if (!firstBranch) {
      return NextResponse.json({ error: 'Application portal unavailable.' }, { status: 503 })
    }

    const pin = `APP-${Date.now().toString().slice(-6)}`
    const employee = await prisma.employee.create({
      data: {
        pin,
        branchId: firstBranch.id,
        forename,
        surname,
        contact,
        email,
        siaNumber,
        siaType,
        postcode,
        address,
        employmentType: 'Operational',
        staffType: 'Security Officer',
        status: 'Active',
        vettingStatus: 'Applied',
      },
      select: { id: true, pin: true, forename: true, surname: true },
    })

    await logAudit({
      action: 'PUBLIC_APPLICATION',
      entityType: 'Employee',
      entityId: employee.id,
      details: { pin, forename, surname, email },
    })

    return NextResponse.json({ ok: true, reference: pin }, { status: 201 })
  } catch (err) {
    console.error('Public application error:', err)
    return NextResponse.json({ error: 'Unable to submit application.' }, { status: 500 })
  }
}
