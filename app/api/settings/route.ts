import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'

export async function GET() {
  const auth = await requireAuth()
  if (auth.error) return auth.error

  const [allSettings, company, openCallouts, openEvents] = await Promise.all([
    prisma.masterSetting.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    }),
    prisma.company.findFirst({ select: { name: true, email: true, phone: true } }),
    prisma.event.count({ where: { isCallout: true, status: { in: ['Open', 'Investigating'] } } }),
    prisma.event.count({ where: { isCallout: false, status: { in: ['Open', 'Investigating'] } } }),
  ])

  const settings = allSettings.filter((s) => !s.category.startsWith('CONFIG:'))
  const threatLevel = openCallouts > 0 ? 'Elevated' : openEvents > 0 ? 'Guarded' : 'None'

  return NextResponse.json({
    settings,
    company,
    threatLevel,
    openCallouts,
    openEvents,
  })
}
