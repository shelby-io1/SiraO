'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  PhoneCall,
  LogIn,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Clock,
} from 'lucide-react'

interface ShiftWithAttendance {
  id: string
  shiftDate: string
  startTime: string
  endTime: string
  hours: number
  status: string
  client: { name: string }
  site: { name: string; postcode: string | null }
  employee: { id: string; pin: string; forename: string; surname: string; contact: string } | null
  attendance: {
    id: string
    bookOnTime: string | null
    bookOffTime: string | null
    workedHours: number | null
    verified: boolean
  } | null
  checkCalls: {
    id: string
    status: string
    scheduledTime: string
    completedTime: string | null
  }[]
}

export default function CallsModule() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [shifts, setShifts] = useState<ShiftWithAttendance[]>([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)

  const fetchShifts = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ dateFrom: date, dateTo: date })
      const res = await fetch(`/api/shifts?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setShifts(data.shifts || [])
      }
    } finally {
      setLoading(false)
    }
  }, [date])

  useEffect(() => {
    fetchShifts()
  }, [fetchShifts])

  const handleAttendance = async (shiftId: string, action: 'BOOK_ON' | 'BOOK_OFF' | 'VERIFY') => {
    setNotice(null)
    const res = await fetch('/api/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shiftId, action }),
    })
    const data = await res.json()
    if (!res.ok) {
      setNotice(data.error || 'Action failed.')
    } else {
      setNotice(`Attendance ${action.replace('_', ' ').toLowerCase()} recorded.`)
      fetchShifts()
    }
  }

  const handleCheckCall = async (shiftId: string, status: 'Completed' | 'Missed' | 'Escalated') => {
    setNotice(null)
    const res = await fetch('/api/checkcalls', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shiftId, status }),
    })
    if (res.ok) {
      setNotice(`Check call marked as ${status}.`)
      fetchShifts()
    }
  }

  const bookedOnCount = shifts.filter((s) => s.attendance?.bookOnTime && !s.attendance?.bookOffTime).length
  const completedCalls = shifts.reduce(
    (sum, s) => sum + s.checkCalls.filter((c) => c.status === 'Completed').length,
    0
  )
  const missedCalls = shifts.reduce(
    (sum, s) => sum + s.checkCalls.filter((c) => c.status === 'Missed' || c.status === 'Escalated').length,
    0
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Attendance &amp; Check-Call Monitoring
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live control room board for officer Book On/Off, attendance verification, and welfare check calls
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg"
          />
          <button onClick={fetchShifts} className="erp-btn-secondary h-9">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Shifts Today</div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">{shifts.length}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Currently Booked On</div>
          <div className="text-2xl font-semibold text-teal-700 tabular-nums mt-1">{bookedOnCount}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Completed Check Calls</div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">{completedCalls}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Missed / Escalated</div>
          <div className="text-2xl font-semibold text-red-600 tabular-nums mt-1">{missedCalls}</div>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* LIVE BOARD */}
      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Site &amp; Shift</th>
                <th className="py-3 px-4">Officer</th>
                <th className="py-3 px-4">Book On / Off</th>
                <th className="py-3 px-4">Check Calls</th>
                <th className="py-3 px-4">Payroll Verify</th>
                <th className="py-3 px-4 text-right">Control Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    Loading shifts for {date}...
                  </td>
                </tr>
              ) : shifts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <PhoneCall className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    <div className="text-sm font-medium text-slate-700">No shifts scheduled on {date}</div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Schedule shifts in Roster first to monitor Book On/Off and Check Calls.
                    </p>
                  </td>
                </tr>
              ) : (
                shifts.map((s) => {
                  const okCalls = s.checkCalls.filter((c) => c.status === 'Completed').length
                  const badCalls = s.checkCalls.filter((c) => c.status !== 'Completed').length

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{s.site.name}</div>
                        <div className="text-[11.5px] text-slate-400 flex items-center gap-1.5">
                          <Clock className="w-3 h-3" />
                          <span className="font-mono">{s.startTime}–{s.endTime}</span>
                          <span>&middot; {s.client.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {s.employee ? (
                          <div>
                            <div className="font-medium text-slate-900">
                              {s.employee.forename} {s.employee.surname}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">{s.employee.contact}</div>
                          </div>
                        ) : (
                          <span className="erp-pill-danger">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">
                        <div>
                          In: {s.attendance?.bookOnTime ? new Date(s.attendance.bookOnTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </div>
                        <div>
                          Out: {s.attendance?.bookOffTime ? new Date(s.attendance.bookOffTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="erp-pill-active">{okCalls} OK</span>
                          {badCalls > 0 && <span className="erp-pill-danger">{badCalls} Missed</span>}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleAttendance(s.id, 'VERIFY')}
                          disabled={!s.attendance}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium disabled:opacity-40 ${
                            s.attendance?.verified
                              ? 'bg-teal-50 text-teal-800 border border-teal-200'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {s.attendance?.verified ? 'Verified' : 'Verify'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                          <button
                            onClick={() => handleAttendance(s.id, 'BOOK_ON')}
                            disabled={!s.employee}
                            className="px-2.5 py-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <LogIn className="w-3 h-3" /> Book On
                          </button>
                          <button
                            onClick={() => handleAttendance(s.id, 'BOOK_OFF')}
                            disabled={!s.employee}
                            className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40"
                          >
                            <LogOut className="w-3 h-3" /> Book Off
                          </button>
                          <button
                            onClick={() => handleCheckCall(s.id, 'Completed')}
                            className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1"
                            title="Log completed check call"
                          >
                            <PhoneCall className="w-3 h-3 text-teal-600" /> Call OK
                          </button>
                          <button
                            onClick={() => handleCheckCall(s.id, 'Missed')}
                            className="px-2 py-1 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium inline-flex items-center gap-1"
                            title="Log missed check call"
                          >
                            <AlertTriangle className="w-3 h-3" /> Missed
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
