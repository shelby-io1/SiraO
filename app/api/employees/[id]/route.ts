import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const data: Record<string, unknown> = {}

    if (body.restore === true) {
      data.deletedAt = null
      data.status = 'Active'
    } else {
      const fields = [
        'forename',
        'middlename',
        'surname',
        'email',
        'contact',
        'postcode',
        'address',
        'employmentType',
        'staffType',
        'siaNumber',
        'siaType',
        'status',
        'vettingStatus',
        'branchId',
      ]
      for (const f of fields) {
        if (body[f] !== undefined) data[f] = body[f]
      }
      if (body.siaExpiry !== undefined) {
        data.siaExpiry = body.siaExpiry ? new Date(body.siaExpiry) : null
      }
      if (body.payRate !== undefined) {
        data.payRate = Number(body.payRate) || 12.5
      }
    }

    const employee = await prisma.employee.update({
      where: { id: params.id },
      data,
      include: { branch: { select: { id: true, name: true } } },
    })

    await logAudit({
      userId: auth.user.id,
      action: body.restore ? 'RESTORE' : 'UPDATE',
      entityType: 'Employee',
      entityId: employee.id,
      details: data,
    })

    return NextResponse.json({ employee })
  } catch (err) {
    console.error('Update employee error:', err)
    return NextResponse.json({ error: 'Failed to update employee.' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    await prisma.employee.update({
      where: { id: params.id },
      data: { deletedAt: new Date() },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'DELETE',
      entityType: 'Employee',
      entityId: params.id,
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Delete employee error:', err)
    return NextResponse.json({ error: 'Failed to delete employee.' }, { status: 500 })
  }
}
