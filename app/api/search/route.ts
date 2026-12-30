import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'

export async function GET(req: NextRequest) {
  const auth = await requireAuth()
  if (auth.error) return auth.error

  const q = (new URL(req.url).searchParams.get('q') || '').trim().toLowerCase()
  if (q.length < 2) {
    return NextResponse.json({ results: [] })
  }

  const [employees, clients, sites, subcontractors] = await Promise.all([
    prisma.employee.findMany({ where: { deletedAt: null }, take: 50 }),
    prisma.client.findMany({ where: { deletedAt: null }, take: 50 }),
    prisma.site.findMany({ where: { deletedAt: null }, include: { client: { select: { name: true } } }, take: 50 }),
    prisma.subcontractor.findMany({ where: { deletedAt: null }, take: 30 }),
  ])

  const results: { type: string; title: string; subtitle: string; tab: string; subType?: string }[] = []

  for (const e of employees) {
    if (`${e.pin} ${e.forename} ${e.surname} ${e.siaNumber || ''} ${e.contact}`.toLowerCase().includes(q)) {
      results.push({
        type: 'Employee',
        title: `${e.forename} ${e.surname}`,
        subtitle: `PIN ${e.pin}${e.siaNumber ? ` · SIA ${e.siaNumber}` : ''}`,
        tab: 'WORKFORCE',
        subType: 'EMPLOYEES',
      })
    }
  }

  for (const c of clients) {
    if (`${c.code} ${c.name} ${c.email || ''}`.toLowerCase().includes(q)) {
      results.push({
        type: 'Client',
        title: c.name,
        subtitle: `${c.code}${c.phone ? ` · ${c.phone}` : ''}`,
        tab: 'CLIENTS',
      })
    }
  }

  for (const s of sites) {
    if (`${s.sin} ${s.name} ${s.postcode || ''} ${s.client.name}`.toLowerCase().includes(q)) {
      results.push({
        type: 'Site',
        title: s.name,
        subtitle: `SIN ${s.sin} · ${s.client.name}`,
        tab: 'SITES',
      })
    }
  }

  for (const sub of subcontractors) {
    if (`${sub.companyName} ${sub.contactName || ''}`.toLowerCase().includes(q)) {
      results.push({
        type: 'Subcontractor',
        title: sub.companyName,
        subtitle: sub.phone || sub.email || 'Subcontractor agency',
        tab: 'WORKFORCE',
        subType: 'SUBCONTRACTORS',
      })
    }
  }

  return NextResponse.json({ results: results.slice(0, 10) })
}
