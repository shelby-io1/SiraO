import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('clients:read')
  if (auth.error) return auth.error

  const contacts = await prisma.clientContact.findMany({
    where: { clientId: params.id },
    orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }],
  })
  return NextResponse.json({ contacts })
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('clients:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const name = String(body.name || '').trim()
    if (!name) {
      return NextResponse.json({ error: 'Contact name is required.' }, { status: 400 })
    }

    const isPrimary = Boolean(body.isPrimary)
    if (isPrimary) {
      await prisma.clientContact.updateMany({
        where: { clientId: params.id },
        data: { isPrimary: false },
      })
    }

    const contact = await prisma.clientContact.create({
      data: {
        clientId: params.id,
        name,
        role: String(body.role || 'Operations').trim(),
        phone: body.phone ? String(body.phone).trim() : null,
        email: body.email ? String(body.email).trim() : null,
        isPrimary,
        notes: body.notes ? String(body.notes).trim() : null,
      },
    })

    await logAudit({
      userId: auth.user.id,
      action: 'CREATE',
      entityType: 'ClientContact',
      entityId: contact.id,
      details: { clientId: params.id, name, role: contact.role },
    })

    return NextResponse.json({ contact }, { status: 201 })
  } catch (err) {
    console.error('Create client contact error:', err)
    return NextResponse.json({ error: 'Failed to create contact.' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth('clients:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const contactId = String(body.contactId || '').trim()
    if (!contactId) {
      return NextResponse.json({ error: 'contactId is required.' }, { status: 400 })
    }

    if (body.isPrimary) {
      await prisma.clientContact.updateMany({
        where: { clientId: params.id },
        data: { isPrimary: false },
      })
    }

    const data: Record<string, unknown> = {}
    for (const f of ['name', 'role', 'phone', 'email', 'notes']) {
      if (body[f] !== undefined) data[f] = body[f] === '' ? null : String(body[f]).trim()
    }
    if (body.isPrimary !== undefined) data.isPrimary = Boolean(body.isPrimary)

    const contact = await prisma.clientContact.update({
      where: { id: contactId },
      data,
    })

    await logAudit({
      userId: auth.user.id,
      action: 'UPDATE',
      entityType: 'ClientContact',
      entityId: contactId,
      details: { clientId: params.id },
    })

    return NextResponse.json({ contact })
  } catch (err) {
    console.error('Update client contact error:', err)
    return NextResponse.json({ error: 'Failed to update contact.' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth('clients:write')
  if (auth.error) return auth.error

  const { searchParams } = new URL(req.url)
  const contactId = searchParams.get('contactId') || ''
  if (!contactId) {
    return NextResponse.json({ error: 'contactId is required.' }, { status: 400 })
  }

  await prisma.clientContact.delete({ where: { id: contactId } })
  return NextResponse.json({ ok: true })
}
