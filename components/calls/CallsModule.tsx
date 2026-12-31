'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  PhoneCall,
  LogIn,
  LogOut,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Clock,
  MapPin,
  Search,
  CalendarClock,
  CheckCircle2,
} from 'lucide-react'
import { toast } from 'sonner'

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
    bookOnGps: string | null
    bookOffGps: string | null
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

interface CheckCallHistoryRecord {
  id: string
  scheduledTime: string
  completedTime: string | null
  status: string
  notes: string | null
  escalatedTo: string | null
  shift: {
    site: { name: string }
    client: { name: string }
    employee: { forename: string; surname: string; contact: string } | null
  }
}

function captureGpsCoords(): Promise<string | undefined> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(undefined)
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5)
        const lng = pos.coords.longitude.toFixed(5)
        const acc = Math.round(pos.coords.accuracy || 0)
        resolve(`${lat}, ${lng} (±${acc}m)`)
      },
      () => resolve(undefined),
      { enableHighAccuracy: true, timeout: 4500, maximumAge: 15000 }
    )
  })
}

export default function CallsModule() {
  const [view, setView] = useState<'BOARD' | 'HISTORY'>('BOARD')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [shifts, setShifts] = useState<ShiftWithAttendance[]>([])
  const [history, setHistory] = useState<CheckCallHistoryRecord[]>([])
  const [historyStatus, setHistoryStatus] = useState('ESCALATION_QUEUE')
  const [historySearch, setHistorySearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [scheduling, setScheduling] = useState(false)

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

  const fetchHistory = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ status: historyStatus, search: historySearch })
      const res = await fetch(`/api/checkcalls?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setHistory(data.checkCalls || [])
      }
    } finally {
      setLoading(false)
    }
  }, [historyStatus, historySearch])

  useEffect(() => {
    if (view === 'BOARD') {
      fetchShifts()
    } else {
      fetchHistory()
    }
  }, [view, fetchShifts, fetchHistory])

  const handleAttendance = async (shiftId: string, action: 'BOOK_ON' | 'BOOK_OFF' | 'VERIFY') => {
    let gps: string | undefined
    if (action === 'BOOK_ON' || action === 'BOOK_OFF') {
      gps = await captureGpsCoords()
    }
    const res = await fetch('/api/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shiftId, action, gps }),
    })
    const data = await res.json()
    if (!res.ok) {
      toast.error(data.error || 'Action failed.')
    } else {
      toast.success(
        `${action.replace('_', ' ')} recorded${gps ? ` · GPS ${gps}` : ' (no GPS signal)'}`
      )
      fetchShifts()
    }
  }

  const handleCheckCall = async (shiftId: string, status: 'Completed' | 'Missed' | 'Escalated') => {
    const res = await fetch('/api/checkcalls', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shiftId, status }),
    })
    if (res.ok) {
      toast.success(`Check call marked as ${status}.`)
      fetchShifts()
    }
  }

  const handleUpdateCallStatus = async (id: string, status: 'Completed' | 'Escalated' | 'Missed') => {
    const res = await fetch('/api/checkcalls', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    })
    if (res.ok) {
      toast.success(`Call updated to ${status}.`)
      fetchHistory()
    }
  }

  const handleAutoSchedule = async () => {
    setScheduling(true)
    try {
      const res = await fetch('/api/checkcalls/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date }),
      })
      const data = await res.json()
      if (res.ok) {
        toast.success(
          `Scheduled ${data.createdCount} check-call slot${data.createdCount === 1 ? '' : 's'} across ${data.shiftCount} shift${data.shiftCount === 1 ? '' : 's'}.`
        )
        fetchShifts()
      } else {
        toast.error(data.error || 'Failed to schedule check calls.')
      }
    } finally {
      setScheduling(false)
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
            Live GPS Book On/Off, automated check-call scheduling, escalation alert queue &amp; history search
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setView('BOARD')}
              className={`px-3 py-1 rounded-md font-medium ${view === 'BOARD' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Live Board
            </button>
            <button
              type="button"
              onClick={() => setView('HISTORY')}
              className={`px-3 py-1 rounded-md font-medium ${view === 'HISTORY' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Escalations &amp; History
            </button>
          </div>
          {view === 'BOARD' && (
            <>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg"
              />
              <button
                type="button"
                onClick={handleAutoSchedule}
                disabled={scheduling}
                className="erp-btn-primary h-9 disabled:opacity-60"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                {scheduling ? 'Scheduling...' : 'Auto-Schedule Calls'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => (view === 'BOARD' ? fetchShifts() : fetchHistory())}
            className="erp-btn-secondary h-9"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {view === 'HISTORY' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={historyStatus}
              onChange={(e) => setHistoryStatus(e.target.value)}
              className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
            >
              <option value="ESCALATION_QUEUE">Escalation Queue (Missed / Escalated)</option>
              <option value="ALL">All History</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
              <option value="Missed">Missed</option>
              <option value="Escalated">Escalated</option>
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search site, officer, notes..."
                className="h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg w-64"
              />
            </div>
          </div>

          <div className="erp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Scheduled</th>
                    <th className="py-3 px-4">Site / Client</th>
                    <th className="py-3 px-4">Officer</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Escalated To</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[13px]">
                  {loading ? (
                    <tr><td colSpan={6} className="py-10 text-center text-xs text-slate-400">Loading history...</td></tr>
                  ) : history.length === 0 ? (
                    <tr><td colSpan={6} className="py-12 text-center text-xs text-slate-500">No check calls match this queue filter.</td></tr>
                  ) : (
                    history.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">
                          {new Date(c.scheduledTime).toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{c.shift.site.name}</div>
                          <div className="text-[11px] text-slate-400">{c.shift.client.name}</div>
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {c.shift.employee ? `${c.shift.employee.forename} ${c.shift.employee.surname}` : 'Unassigned'}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={
                              c.status === 'Completed'
                                ? 'erp-pill-active'
                                : c.status === 'Scheduled'
                                  ? 'erp-pill-warning'
                                  : 'erp-pill-danger'
                            }
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{c.escalatedTo || '—'}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {c.status !== 'Completed' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateCallStatus(c.id, 'Completed')}
                                className="px-2 py-1 rounded bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-medium inline-flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Complete
                              </button>
                            )}
                            {c.status !== 'Escalated' && c.status !== 'Completed' && (
                              <button
                                type="button"
                                onClick={() => handleUpdateCallStatus(c.id, 'Escalated')}
                                className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium"
                              >
                                Escalate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <>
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

          {/* LIVE BOARD */}
          <div className="erp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Site &amp; Shift</th>
                    <th className="py-3 px-4">Officer</th>
                    <th className="py-3 px-4">Book On / Off &amp; GPS</th>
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
                      const schedCalls = s.checkCalls.filter((c) => c.status === 'Scheduled').length
                      const badCalls = s.checkCalls.filter((c) => c.status === 'Missed' || c.status === 'Escalated').length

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
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-600 space-y-0.5">
                            <div>
                              In: {s.attendance?.bookOnTime ? new Date(s.attendance.bookOnTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                            </div>
                            <div>
                              Out: {s.attendance?.bookOffTime ? new Date(s.attendance.bookOffTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                            </div>
                            {s.attendance?.bookOnGps && (
                              <div className="inline-flex items-center gap-1 text-[10px] text-teal-700" title={s.attendance.bookOnGps}>
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[140px]">{s.attendance.bookOnGps}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap items-center gap-1 text-[11px]">
                              <span className="erp-pill-active">{okCalls} OK</span>
                              {schedCalls > 0 && <span className="erp-pill-warning">{schedCalls} Due</span>}
                              {badCalls > 0 && <span className="erp-pill-danger">{badCalls} Alert</span>}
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
                              >
                                <PhoneCall className="w-3 h-3 text-teal-600" /> Call OK
                              </button>
                              <button
                                onClick={() => handleCheckCall(s.id, 'Missed')}
                                className="px-2 py-1 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium inline-flex items-center gap-1"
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
        </>
      )}
    </div>
  )
}
