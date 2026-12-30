import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function GET() {
  const auth = await requireAuth('workforce:read')
  if (auth.error) return auth.error

  const groups = await prisma.guardGroup.findMany({
    include: {
      employees: {
        where: { deletedAt: null },
        select: { id: true, pin: true, forename: true, surname: true },
      },
    },
    orderBy: { name: 'asc' },
  })

  return NextResponse.json({ groups })
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    if (body.action === 'ASSIGN') {
      const employeeId = String(body.employeeId || '')
      const guardGroupId = body.guardGroupId ? String(body.guardGroupId) : null
      await prisma.employee.update({
        where: { id: employeeId },
        data: { guardGroupId },
      })
      return NextResponse.json({ ok: true })
    }

    if (body.action === 'DELETE') {
      const id = String(body.id || '')
      await prisma.employee.updateMany({ where: { guardGroupId: id }, data: { guardGroupId: null } })
      await prisma.guardGroup.delete({ where: { id } })
      return NextResponse.json({ ok: true })
    }

    const name = String(body.name || '').trim()
    if (!name) {
      return NextResponse.json({ error: 'Group name is required.' }, { status: 400 })
    }

    const group = await prisma.guardGroup.create({
      data: {
        name,
        description: body.description ? String(body.description).trim() : null,
      },
      include: { employees: true },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'GuardGroup',
      entityId: group.id,
      details: { name },
    })

    return NextResponse.json({ group }, { status: 201 })
  } catch (err) {
    console.error('Guard group error:', err)
    return NextResponse.json({ error: 'Failed to save guard group.' }, { status: 500 })
  }
}
