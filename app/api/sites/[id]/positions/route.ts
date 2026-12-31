import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('sites:read')
  if (auth.error) return auth.error

  const positions = await prisma.sitePosition.findMany({
    where: { siteId: params.id },
    orderBy: { createdAt: 'asc' },
  })
  return NextResponse.json({ positions })
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('sites:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const roleName = String(body.roleName || '').trim()
    if (!roleName) {
      return NextResponse.json({ error: 'Role / position name is required.' }, { status: 400 })
    }

    const position = await prisma.sitePosition.create({
      data: {
        siteId: params.id,
        roleName,
        requiredCount: Math.max(1, Number(body.requiredCount) || 1),
        shiftPattern: String(body.shiftPattern || 'Day 08:00–20:00').trim(),
        requiredLicence: body.requiredLicence ? String(body.requiredLicence).trim() : null,
        payRate: Number(body.payRate) || 12.5,
        billRate: Number(body.billRate) || 18.0,
        notes: body.notes ? String(body.notes).trim() : null,
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'SitePosition',
      entityId: position.id,
      details: { siteId: params.id, roleName, requiredCount: position.requiredCount },
    })

    return NextResponse.json({ position }, { status: 201 })
  } catch (err) {
    console.error('Create site position error:', err)
    return NextResponse.json({ error: 'Failed to create staffing position.' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth('sites:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const positionId = String(body.positionId || '').trim()
    if (!positionId) {
      return NextResponse.json({ error: 'positionId is required.' }, { status: 400 })
    }

    const data: Record<string, unknown> = {}
    if (body.roleName !== undefined) data.roleName = String(body.roleName).trim()
    if (body.requiredCount !== undefined) data.requiredCount = Math.max(1, Number(body.requiredCount) || 1)
    if (body.shiftPattern !== undefined) data.shiftPattern = String(body.shiftPattern).trim()
    if (body.requiredLicence !== undefined) data.requiredLicence = body.requiredLicence ? String(body.requiredLicence).trim() : null
    if (body.payRate !== undefined) data.payRate = Number(body.payRate) || 0
    if (body.billRate !== undefined) data.billRate = Number(body.billRate) || 0
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes).trim() : null

    const position = await prisma.sitePosition.update({
      where: { id: positionId },
      data,
    })

    return NextResponse.json({ position })
  } catch (err) {
    console.error('Update site position error:', err)
    return NextResponse.json({ error: 'Failed to update position.' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth('sites:write')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const positionId = searchParams.get('positionId') || ''
  if (!positionId) {
    return NextResponse.json({ error: 'positionId is required.' }, { status: 400 })
  }

  await prisma.sitePosition.delete({ where: { id: positionId } })
  return NextResponse.json({ ok: true })
}
