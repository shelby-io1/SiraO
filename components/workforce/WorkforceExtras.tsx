'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Grid,
  Plus,
  Trash2,
  Check,
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  CalendarDays,
  FileText,
} from 'lucide-react'

interface EmployeeLite {
  id: string
  pin: string
  forename: string
  surname: string
  vettingStatus?: string
  guardGroupId?: string | null
}

interface GuardGroupRecord {
  id: string
  name: string
  description: string | null
  employees: { id: string; pin: string; forename: string; surname: string }[]
}

interface HolidayRecord {
  id: string
  startDate: string
  endDate: string
  days: number
  reason: string | null
  status: string
  reviewedBy: string | null
  employee: { id: string; pin: string; forename: string; surname: string }
}

interface DocRecord {
  id: string
  docType: string
  docNumber: string | null
  subType: string | null
  expiryDate: string | null
  filePath: string | null
  verified: boolean
  employee: { id: string; pin: string; forename: string; surname: string }
}

export default function WorkforceExtras({ activeSubTab }: { activeSubTab: string }) {
  const [employees, setEmployees] = useState<EmployeeLite[]>([])
  const [groups, setGroups] = useState<GuardGroupRecord[]>([])
  const [holidays, setHolidays] = useState<HolidayRecord[]>([])
  const [docs, setDocs] = useState<DocRecord[]>([])
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  // Group form
  const [groupForm, setGroupForm] = useState({ name: '', description: '' })
  const [assignEmpId, setAssignEmpId] = useState('')
  const [assignGroupId, setAssignGroupId] = useState('')

  // Holiday form
  const today = new Date().toISOString().slice(0, 10)
  const [holForm, setHolForm] = useState({ employeeId: '', startDate: today, endDate: today, reason: '' })
  const [calMonth, setCalMonth] = useState(() => today.slice(0, 7)) // YYYY-MM

  // HR Document Upload form
  const [docForm, setDocForm] = useState({
    employeeId: '',
    docType: 'SIA',
    docNumber: '',
    subType: '',
    expiryDate: '',
  })
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const loadData = useCallback(async () => {
    const empRes = await fetch('/api/employees?view=ACTIVE')
    if (empRes.ok) {
      const list: EmployeeLite[] = (await empRes.json()).employees || []
      setEmployees(list)
      if (list.length > 0) {
        setAssignEmpId((p) => p || list[0].id)
        setHolForm((p) => (p.employeeId ? p : { ...p, employeeId: list[0].id }))
        setDocForm((p) => (p.employeeId ? p : { ...p, employeeId: list[0].id }))
      }
    }

    if (activeSubTab === 'GROUPS') {
      const res = await fetch('/api/groups')
      if (res.ok) {
        const gList: GuardGroupRecord[] = (await res.json()).groups || []
        setGroups(gList)
        if (gList.length > 0) setAssignGroupId((p) => p || gList[0].id)
      }
    } else if (['STAFF_HOLIDAYS', 'HOLIDAY_REQUESTS', 'HOLIDAY_CALENDAR'].includes(activeSubTab)) {
      const res = await fetch('/api/holidays')
      if (res.ok) setHolidays((await res.json()).holidays || [])
    } else if (activeSubTab === 'HR' || activeSubTab === 'SCREENING') {
      const res = await fetch('/api/compliance')
      if (res.ok) setDocs((await res.json()).documents || [])
    }
  }, [activeSubTab])

  useEffect(() => {
    loadData()
  }, [loadData])

  const banner = notice && (
    <div className={`p-3 rounded-lg text-xs flex items-center justify-between ${notice.type === 'ok' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
      <div className="flex items-center gap-2">
        {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
        <span>{notice.text}</span>
      </div>
      <button onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button>
    </div>
  )

  // ==========================
  // 1. GUARD GROUPS
  // ==========================
  if (activeSubTab === 'GROUPS') {
    const createGroup = async (e: React.FormEvent) => {
      e.preventDefault()
      setBusy(true)
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(groupForm),
      })
      setBusy(false)
      if (res.ok) {
        setGroupForm({ name: '', description: '' })
        setNotice({ type: 'ok', text: 'Guard group created.' })
        loadData()
      } else {
        setNotice({ type: 'err', text: 'Group name already exists or invalid.' })
      }
    }

    const assignMember = async (e: React.FormEvent) => {
      e.preventDefault()
      if (!assignEmpId || !assignGroupId) return
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ASSIGN', employeeId: assignEmpId, guardGroupId: assignGroupId }),
      })
      if (res.ok) {
        setNotice({ type: 'ok', text: 'Employee assigned to guard group.' })
        loadData()
      }
    }

    const deleteGroup = async (id: string) => {
      if (!confirm('Delete this guard group?')) return
      await fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE', id }),
      })
      loadData()
    }

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Guard Groups</h1>
          <p className="text-xs text-slate-500 mt-0.5">Group officers by region, response team, or specialty.</p>
        </div>
        {banner}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={createGroup} className="erp-card p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Create Guard Group</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input type="text" required placeholder="Group name (e.g. East London Team)" value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} className="h-9 px-3 text-xs border rounded-lg" />
              <input type="text" placeholder="Description" value={groupForm.description} onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })} className="h-9 px-3 text-xs border rounded-lg" />
            </div>
            <button type="submit" disabled={busy} className="erp-btn-primary h-9">
              <Plus className="w-4 h-4" /> Create Group
            </button>
          </form>

          <form onSubmit={assignMember} className="erp-card p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Assign Officer to Group</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select value={assignEmpId} onChange={(e) => setAssignEmpId(e.target.value)} className="h-9 px-3 text-xs bg-white border rounded-lg">
                {employees.map((e) => <option key={e.id} value={e.id}>{e.forename} {e.surname} ({e.pin})</option>)}
              </select>
              <select value={assignGroupId} onChange={(e) => setAssignGroupId(e.target.value)} className="h-9 px-3 text-xs bg-white border rounded-lg">
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <button type="submit" disabled={groups.length === 0} className="erp-btn-secondary h-9 disabled:opacity-50">
              Assign Officer
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {groups.length === 0 ? (
            <div className="erp-card p-10 text-center col-span-full text-xs text-slate-500">
              <Grid className="w-6 h-6 text-slate-300 mx-auto mb-2" />
              No guard groups created yet.
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.id} className="erp-card p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{g.name}</h3>
                    {g.description && <p className="text-xs text-slate-500">{g.description}</p>}
                  </div>
                  <button onClick={() => deleteGroup(g.id)} className="p-1 text-slate-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="pt-2 border-t border-slate-100 space-y-1">
                  {g.employees.length === 0 ? (
                    <div className="text-xs text-slate-400">No officers assigned</div>
                  ) : (
                    g.employees.map((e) => (
                      <div key={e.id} className="text-xs text-slate-700 flex justify-between">
                        <span>{e.forename} {e.surname}</span>
                        <span className="font-mono text-slate-400">PIN {e.pin}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    )
  }

  // ==========================
  // 2. HOLIDAY CALENDAR
  // ==========================
  if (activeSubTab === 'HOLIDAY_CALENDAR') {
    const [yr, mo] = calMonth.split('-').map(Number)
    const daysInMonth = new Date(yr, mo, 0).getDate()
    const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1)

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Holiday Monthly Calendar</h1>
            <p className="text-xs text-slate-500 mt-0.5">Visual view of approved and pending employee leave</p>
          </div>
          <input
            type="month"
            value={calMonth}
            onChange={(e) => setCalMonth(e.target.value)}
            className="h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg"
          />
        </div>

        <div className="erp-card p-5">
          <div className="grid grid-cols-7 gap-2">
            {daysArray.map((day) => {
              const dateIso = `${calMonth}-${String(day).padStart(2, '0')}`
              const dayHolidays = holidays.filter((h) => {
                const s = h.startDate.slice(0, 10)
                const e = h.endDate.slice(0, 10)
                return h.status !== 'Rejected' && dateIso >= s && dateIso <= e
              })
              return (
                <div key={day} className="min-h-[82px] p-2 rounded-lg border border-slate-200/80 bg-slate-50/40 space-y-1">
                  <div className="text-xs font-mono font-semibold text-slate-600">{day}</div>
                  {dayHolidays.map((h) => (
                    <div
                      key={h.id}
                      className={`px-1.5 py-0.5 rounded text-[10.5px] font-medium truncate ${
                        h.status === 'Approved'
                          ? 'bg-teal-100 text-teal-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                      title={`${h.employee.forename} ${h.employee.surname} (${h.status})`}
                    >
                      {h.employee.forename} {h.employee.surname[0]}.
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // ==========================
  // 3. STAFF HOLIDAYS & REQUESTS WORKFLOW
  // ==========================
  if (activeSubTab === 'STAFF_HOLIDAYS' || activeSubTab === 'HOLIDAY_REQUESTS') {
    const createHoliday = async (e: React.FormEvent) => {
      e.preventDefault()
      setBusy(true)
      const res = await fetch('/api/holidays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(holForm),
      })
      setBusy(false)
      if (res.ok) {
        setNotice({ type: 'ok', text: 'Holiday request submitted.' })
        setHolForm((p) => ({ ...p, reason: '' }))
        loadData()
      }
    }

    const reviewHoliday = async (id: string, status: 'Approved' | 'Rejected') => {
      await fetch(`/api/holidays/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      setNotice({ type: 'ok', text: `Holiday request ${status.toLowerCase()}.` })
      loadData()
    }

    const visible =
      activeSubTab === 'HOLIDAY_REQUESTS'
        ? holidays.filter((h) => h.status === 'Pending')
        : holidays

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {activeSubTab === 'HOLIDAY_REQUESTS' ? 'Pending Holiday Requests' : 'Staff Holidays'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Submit, approve, or reject annual leave requests with audit logging.
          </p>
        </div>
        {banner}

        <form onSubmit={createHoliday} className="erp-card p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Employee</label>
            <select value={holForm.employeeId} onChange={(e) => setHolForm({ ...holForm, employeeId: e.target.value })} className="w-full h-9 px-3 text-xs bg-white border rounded-lg">
              {employees.map((e) => <option key={e.id} value={e.id}>{e.forename} {e.surname} ({e.pin})</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Start Date</label>
            <input type="date" required value={holForm.startDate} onChange={(e) => setHolForm({ ...holForm, startDate: e.target.value, endDate: e.target.value > holForm.endDate ? e.target.value : holForm.endDate })} className="w-full h-9 px-2.5 text-xs font-mono border rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">End Date</label>
            <input type="date" required value={holForm.endDate} onChange={(e) => setHolForm({ ...holForm, endDate: e.target.value })} className="w-full h-9 px-2.5 text-xs font-mono border rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Reason</label>
            <input type="text" placeholder="Annual leave" value={holForm.reason} onChange={(e) => setHolForm({ ...holForm, reason: e.target.value })} className="w-full h-9 px-3 text-xs border rounded-lg" />
          </div>
          <button type="submit" disabled={busy} className="erp-btn-primary h-9">
            <CalendarDays className="w-4 h-4" /> Submit Leave
          </button>
        </form>

        <div className="erp-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Dates</th>
                <th className="py-3 px-4">Days</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Workflow</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {visible.length === 0 ? (
                <tr><td colSpan={6} className="py-10 text-center text-xs text-slate-500">No holiday requests found.</td></tr>
              ) : (
                visible.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {h.employee.forename} {h.employee.surname}
                      <span className="text-xs font-mono text-slate-400 ml-1.5">({h.employee.pin})</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {h.startDate.slice(0, 10)} → {h.endDate.slice(0, 10)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{h.days}d</td>
                    <td className="py-3 px-4 text-slate-600">{h.reason || '—'}</td>
                    <td className="py-3 px-4">
                      <span className={h.status === 'Approved' ? 'erp-pill-active' : h.status === 'Rejected' ? 'erp-pill-danger' : 'erp-pill-warning'}>
                        {h.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {h.status !== 'Approved' && (
                          <button onClick={() => reviewHoliday(h.id, 'Approved')} className="px-2.5 py-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium inline-flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                        )}
                        {h.status !== 'Rejected' && (
                          <button onClick={() => reviewHoliday(h.id, 'Rejected')} className="px-2.5 py-1 rounded-md bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-medium inline-flex items-center gap-1">
                            <X className="w-3.5 h-3.5" /> Reject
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
    )
  }

  // ==========================
  // 4. SCREENING & VETTING CHECKLIST
  // ==========================
  if (activeSubTab === 'SCREENING') {
    const updateVetting = async (empId: string, vettingStatus: string) => {
      const res = await fetch(`/api/employees/${empId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vettingStatus }),
      })
      if (res.ok) {
        setNotice({ type: 'ok', text: `Vetting status updated to ${vettingStatus}.` })
        loadData()
      }
    }

    const reqTypes = ['SIA', 'PASSPORT', 'VISA', 'SHARECODE', 'TRAINING']
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Screening &amp; Vetting Checklist</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track BS7858-style document verification per officer and approve vetting clearance.
          </p>
        </div>
        {banner}
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Employee</th>
                  {reqTypes.map((t) => (
                    <th key={t} className="py-3 px-3 text-center">{t}</th>
                  ))}
                  <th className="py-3 px-4">Vetting Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {employees.length === 0 ? (
                  <tr><td colSpan={8} className="py-10 text-center text-xs text-slate-400">No employees found.</td></tr>
                ) : (
                  employees.map((emp) => {
                    const empDocs = docs.filter((d) => d.employee.id === emp.id)
                    return (
                      <tr key={emp.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{emp.forename} {emp.surname}</div>
                          <div className="text-[11px] font-mono text-slate-400">PIN {emp.pin}</div>
                        </td>
                        {reqTypes.map((t) => {
                          const match = empDocs.find((d) => d.docType === t)
                          return (
                            <td key={t} className="py-3 px-3 text-center">
                              {match?.verified ? (
                                <span className="inline-flex w-5 h-5 rounded-full bg-teal-100 text-teal-700 items-center justify-center" title="Verified">
                                  <Check className="w-3 h-3" />
                                </span>
                              ) : match ? (
                                <span className="inline-flex px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-medium">Pending</span>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          )
                        })}
                        <td className="py-3 px-4">
                          <span className={emp.vettingStatus === 'Verified' ? 'erp-pill-active' : 'erp-pill-warning'}>
                            {emp.vettingStatus || 'Pending'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => updateVetting(emp.id, emp.vettingStatus === 'Verified' ? 'Pending' : 'Verified')}
                            className="erp-btn-secondary py-1 px-2.5 text-xs"
                          >
                            {emp.vettingStatus === 'Verified' ? 'Mark Pending' : 'Approve Clearance'}
                          </button>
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

  // ==========================
  // 5. ONLINE APPLICATIONS
  // ==========================
  if (activeSubTab === 'APPLICATIONS') {
    const applicants = employees.filter((e) => e.vettingStatus !== 'Verified')
    const onboardApplicant = async (empId: string) => {
      const res = await fetch(`/api/employees/${empId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vettingStatus: 'Verified', status: 'Active' }),
      })
      if (res.ok) {
        setNotice({ type: 'ok', text: 'Applicant verified and onboarded to Active Workforce.' })
        loadData()
      }
    }

    const submitQuickApplication = async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      const fd = new FormData(e.currentTarget)
      setBusy(true)
      try {
        const res = await fetch('/api/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            forename: String(fd.get('forename') || '').trim(),
            surname: String(fd.get('surname') || '').trim(),
            contact: String(fd.get('contact') || '').trim(),
            email: String(fd.get('email') || '').trim() || null,
            siaNumber: String(fd.get('siaNumber') || '').trim() || null,
            vettingStatus: 'Applied',
            status: 'Active',
          }),
        })
        if (res.ok) {
          setNotice({ type: 'ok', text: 'Application submitted for screening review.' })
          e.currentTarget.reset()
          loadData()
        } else {
          const d = await res.json().catch(() => ({}))
          setNotice({ type: 'err', text: d.error || 'Failed to submit application.' })
        }
      } finally {
        setBusy(false)
      }
    }

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Online Applications Queue</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Capture incoming candidate applications and onboard cleared applicants into the active roster.
          </p>
        </div>
        {banner}

        <form onSubmit={submitQuickApplication} className="erp-card p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Forename *</label>
            <input name="forename" required className="w-full h-9 px-3 text-xs border rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Surname *</label>
            <input name="surname" required className="w-full h-9 px-3 text-xs border rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Contact *</label>
            <input name="contact" required className="w-full h-9 px-3 text-xs border rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">SIA Badge No.</label>
            <input name="siaNumber" className="w-full h-9 px-3 text-xs font-mono border rounded-lg" />
          </div>
          <button type="submit" disabled={busy} className="erp-btn-primary h-9">
            <Plus className="w-4 h-4" /> Log Application
          </button>
        </form>

        <div className="erp-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Applicant</th>
                <th className="py-3 px-4">PIN</th>
                <th className="py-3 px-4">Vetting Stage</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {applicants.length === 0 ? (
                <tr><td colSpan={4} className="py-10 text-center text-xs text-slate-500">No pending applications — all active staff are verified.</td></tr>
              ) : (
                applicants.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-medium text-slate-900">{a.forename} {a.surname}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{a.pin}</td>
                    <td className="py-3 px-4"><span className="erp-pill-warning">{a.vettingStatus || 'Applied'}</span></td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onboardApplicant(a.id)}
                        className="erp-btn-primary py-1 px-3 text-xs"
                      >
                        <Check className="w-3.5 h-3.5" /> Verify &amp; Onboard
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  // ==========================
  // 6. HR DOCUMENTS, FILE UPLOAD & VETTING
  // ==========================
  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setNotice(null)
    try {
      let filePath: string | null = null
      if (selectedFile) {
        const fd = new FormData()
        fd.append('file', selectedFile)
        const upRes = await fetch('/api/uploads', { method: 'POST', body: fd })
        const upData = await upRes.json()
        if (!upRes.ok) {
          setNotice({ type: 'err', text: upData.error || 'File upload failed.' })
          setBusy(false)
          return
        }
        filePath = upData.filePath
      }

      const res = await fetch('/api/compliance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...docForm, filePath, verified: true }),
      })
      if (res.ok) {
        setNotice({ type: 'ok', text: 'HR document saved to local disk & SQLite.' })
        setDocForm((p) => ({ ...p, docNumber: '', subType: '', expiryDate: '' }))
        setSelectedFile(null)
        loadData()
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">HR Documents &amp; Screening</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Upload and verify employee SIA badges, visas, passports, and vetting files stored locally on disk.
        </p>
      </div>
      {banner}

      <form onSubmit={handleUploadDoc} className="erp-card p-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Employee</label>
          <select value={docForm.employeeId} onChange={(e) => setDocForm({ ...docForm, employeeId: e.target.value })} className="w-full h-9 px-2.5 text-xs bg-white border rounded-lg">
            {employees.map((e) => <option key={e.id} value={e.id}>{e.forename} {e.surname}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Doc Type</label>
          <select value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })} className="w-full h-9 px-2.5 text-xs bg-white border rounded-lg">
            <option value="SIA">SIA License</option>
            <option value="VISA">Visa</option>
            <option value="PASSPORT">Passport</option>
            <option value="SHARECODE">Share Code</option>
            <option value="TRAINING">Training</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Document No.</label>
          <input type="text" value={docForm.docNumber} onChange={(e) => setDocForm({ ...docForm, docNumber: e.target.value })} placeholder="Reference #" className="w-full h-9 px-2.5 text-xs font-mono border rounded-lg" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Expiry Date</label>
          <input type="date" value={docForm.expiryDate} onChange={(e) => setDocForm({ ...docForm, expiryDate: e.target.value })} className="w-full h-9 px-2.5 text-xs font-mono border rounded-lg" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Attach File (PDF/IMG)</label>
          <input type="file" onChange={(e) => setSelectedFile(e.target.files?.[0] || null)} className="w-full text-xs text-slate-600" />
        </div>
        <button type="submit" disabled={busy} className="erp-btn-primary h-9">
          <Upload className="w-4 h-4" /> Save Document
        </button>
      </form>

      <div className="erp-card overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Employee</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Number</th>
              <th className="py-3 px-4">Expiry</th>
              <th className="py-3 px-4">Local Attachment</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[13px]">
            {docs.length === 0 ? (
              <tr><td colSpan={6} className="py-8 text-center text-xs text-slate-500">No HR documents uploaded yet.</td></tr>
            ) : (
              docs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4 font-medium text-slate-900">{d.employee.forename} {d.employee.surname}</td>
                  <td className="py-3 px-4 text-slate-700">{d.docType}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{d.docNumber || '—'}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{d.expiryDate ? d.expiryDate.slice(0, 10) : '—'}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">
                    {d.filePath ? (
                      <a
                        href={`/api/uploads/${d.filePath.split('/').pop()}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-teal-700 hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5" /> {d.filePath.split('/').pop()}
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span className={d.verified ? 'erp-pill-active' : 'erp-pill-warning'}>
                      {d.verified ? 'Verified' : 'Pending'}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
