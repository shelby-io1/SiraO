import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth } from '@/lib/apiAuth'
import { logAudit } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const auth = await requireAuth('calls:write')
  if (auth.error) return auth.error

  try {
    const body = await req.json()
    const shiftId = String(body.shiftId || '').trim()
    const action = String(body.action || '').trim() // BOOK_ON | BOOK_OFF | VERIFY

    if (!shiftId || !action) {
      return NextResponse.json({ error: 'shiftId and action are required.' }, { status: 400 })
    }

    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      include: { attendance: true },
    })

    if (!shift || !shift.employeeId) {
      return NextResponse.json(
        { error: 'Shift must have an assigned employee before recording attendance.' },
        { status: 400 }
      )
    }

    const now = new Date()
    let attendance

    if (action === 'BOOK_ON') {
      const gpsLabel = body.gps ? String(body.gps).slice(0, 120) : 'Manual control room entry (no GPS)'
      attendance = await prisma.attendance.upsert({
        where: { shiftId },
        update: {
          bookOnTime: now,
          bookOnGps: gpsLabel,
          notes: body.notes ? String(body.notes) : undefined,
        },
        create: {
          shiftId,
          employeeId: shift.employeeId,
          bookOnTime: now,
          bookOnGps: gpsLabel,
          notes: body.notes ? String(body.notes) : null,
        },
      })
      await prisma.shift.update({
        where: { id: shiftId },
        data: { status: 'InProgress' },
      })
    } else if (action === 'BOOK_OFF') {
      const gpsLabel = body.gps ? String(body.gps).slice(0, 120) : 'Manual control room entry (no GPS)'
      const existing = shift.attendance
      const bookOn = existing?.bookOnTime || now
      const workedHours = Math.max(
        shift.hours,
        Math.round(((now.getTime() - bookOn.getTime()) / (1000 * 60 * 60)) * 100) / 100
      )
      attendance = await prisma.attendance.upsert({
        where: { shiftId },
        update: {
          bookOffTime: now,
          bookOffGps: gpsLabel,
          workedHours,
        },
        create: {
          shiftId,
          employeeId: shift.employeeId,
          bookOnTime: bookOn,
          bookOffTime: now,
          bookOffGps: gpsLabel,
          workedHours,
        },
      })
      await prisma.shift.update({
        where: { id: shiftId },
        data: { status: 'Completed' },
      })
    } else if (action === 'VERIFY') {
      if (!shift.attendance) {
        return NextResponse.json({ error: 'Record Book On/Off before verifying.' }, { status: 400 })
      }
      attendance = await prisma.attendance.update({
        where: { shiftId },
        data: { verified: !shift.attendance.verified },
      })
    } else {
      return NextResponse.json({ error: 'Invalid attendance action.' }, { status: 400 })
    }

    await logAudit({
      userId: auth.user.id,
      action,
      entityType: 'Attendance',
      entityId: attendance.id,
      details: { shiftId },
    })

    return NextResponse.json({ attendance })
  } catch (err) {
    console.error('Attendance error:', err)
    return NextResponse.json({ error: 'Failed to update attendance.' }, { status: 500 })
  }
}
