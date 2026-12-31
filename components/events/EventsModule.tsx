'use client'

import { useState, useEffect, useCallback } from 'react'
import { Bell, Plus, Search, Trash2, CheckCircle2, X, Paperclip } from 'lucide-react'

interface EventsModuleProps {
  activeSubTab: string
  onSubTabChange: (subTab: string) => void
}

interface EventRecord {
  id: string
  eventDate: string
  eventType: string
  isCallout: boolean
  subjectName: string | null
  description: string
  attachmentPath?: string | null
  status: string
  site?: { id: string; name: string } | null
  employee?: { id: string; pin: string; forename: string; surname: string } | null
  subcontractor?: { id: string; companyName: string } | null
}

interface SiteOption {
  id: string
  name: string
}

interface EmployeeOption {
  id: string
  pin: string
  forename: string
  surname: string
}

interface SubcontractorOption {
  id: string
  companyName: string
}

export default function EventsModule({ activeSubTab }: EventsModuleProps) {
  const isCalloutMode = activeSubTab === 'CALLOUT'
  const [events, setEvents] = useState<EventRecord[]>([])
  const [sites, setSites] = useState<SiteOption[]>([])
  const [employees, setEmployees] = useState<EmployeeOption[]>([])
  const [subcontractors, setSubcontractors] = useState<SubcontractorOption[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null)
  const [form, setForm] = useState({
    siteId: '',
    employeeId: '',
    subcontractorId: '',
    eventType: isCalloutMode ? 'Callout' : 'Incident',
    subjectName: '',
    description: '',
    status: 'Open',
  })

  useEffect(() => {
    Promise.all([
      fetch('/api/sites?view=ACTIVE').then((r) => (r.ok ? r.json() : { sites: [] })),
      fetch('/api/employees?view=ACTIVE').then((r) => (r.ok ? r.json() : { employees: [] })),
      fetch('/api/subcontractors?view=ACTIVE').then((r) => (r.ok ? r.json() : { subcontractors: [] })),
    ])
      .then(([st, emp, sub]) => {
        setSites(st.sites || [])
        setEmployees(emp.employees || [])
        setSubcontractors(sub.subcontractors || [])
      })
      .catch(() => {})
  }, [])

  const fetchEvents = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({
        isCallout: isCalloutMode ? 'true' : 'false',
        search,
      })
      const res = await fetch(`/api/events?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setEvents(data.events || [])
      }
    } finally {
      setLoading(false)
    }
  }, [isCalloutMode, search])

  useEffect(() => {
    fetchEvents()
  }, [fetchEvents])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      let attachmentPath: string | null = null
      if (attachmentFile) {
        const fd = new FormData()
        fd.append('file', attachmentFile)
        const upRes = await fetch('/api/uploads', { method: 'POST', body: fd })
        if (upRes.ok) {
          const upData = await upRes.json()
          attachmentPath = upData.filePath || null
        }
      }
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          isCallout: isCalloutMode,
          eventType: isCalloutMode ? 'Callout' : form.eventType,
          attachmentPath,
        }),
      })
      if (res.ok) {
        setShowCreate(false)
        setAttachmentFile(null)
        setForm({ siteId: '', employeeId: '', subcontractorId: '', eventType: isCalloutMode ? 'Callout' : 'Incident', subjectName: '', description: '', status: 'Open' })
        fetchEvents()
      }
    } finally {
      setSaving(false)
    }
  }

  const handleStatusChange = async (id: string, status: string) => {
    await fetch(`/api/events/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    fetchEvents()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this log entry?')) return
    await fetch(`/api/events/${id}`, { method: 'DELETE' })
    fetchEvents()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {isCalloutMode ? 'Emergency Callouts' : 'Operational Events & Incidents'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {events.length} record{events.length === 1 ? '' : 's'} logged in SQLite
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events..."
              className="h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg w-52"
            />
          </div>
          <button onClick={() => setShowCreate(true)} className="erp-btn-primary h-9">
            <Plus className="w-4 h-4" />
            {isCalloutMode ? 'Log Callout' : 'Log Event'}
          </button>
        </div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Site</th>
                <th className="py-3 px-4">Officer / Subject</th>
                <th className="py-3 px-4">Details</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    Loading logs...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <Bell className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    <div className="text-sm font-medium text-slate-700">
                      No {isCalloutMode ? 'callouts' : 'events'} recorded yet
                    </div>
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {new Date(ev.eventDate).toLocaleString([], {
                        year: 'numeric',
                        month: 'short',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{ev.eventType}</td>
                    <td className="py-3 px-4 text-slate-700">{ev.site?.name || 'General'}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {ev.employee ? (
                        <div>
                          <div className="font-medium text-slate-900">{ev.employee.forename} {ev.employee.surname}</div>
                          <div className="text-[10.5px] font-mono text-slate-400">Staff · PIN {ev.employee.pin}</div>
                        </div>
                      ) : ev.subcontractor ? (
                        <div>
                          <div className="font-medium text-slate-900">{ev.subcontractor.companyName}</div>
                          <div className="text-[10.5px] text-teal-700">Subcontractor</div>
                        </div>
                      ) : (
                        ev.subjectName || '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-sm">
                      <div>{ev.description}</div>
                      {ev.attachmentPath && (
                        <a
                          href={`/api/uploads/${ev.attachmentPath.split('/').pop()}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 hover:underline mt-1"
                        >
                          <Paperclip className="w-3 h-3" /> View Attachment
                        </a>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={ev.status}
                        onChange={(e) => handleStatusChange(ev.id, e.target.value)}
                        className="h-7 px-2 text-xs bg-white border border-slate-200 rounded-md"
                      >
                        <option>Open</option>
                        <option>Investigating</option>
                        <option>Resolved</option>
                        <option>Closed</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDelete(ev.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                {isCalloutMode ? 'Log Emergency Callout' : 'Log Operational Event'}
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {!isCalloutMode && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Category</label>
                  <select
                    value={form.eventType}
                    onChange={(e) => setForm({ ...form, eventType: e.target.value })}
                    className="w-full h-9 px-3 text-sm bg-white border rounded-lg"
                  >
                    <option>Incident</option>
                    <option>Alarm Activation</option>
                    <option>Late Book On</option>
                    <option>Missed Check Call</option>
                    <option>Client Complaint</option>
                  </select>
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Site</label>
                <select
                  value={form.siteId}
                  onChange={(e) => setForm({ ...form, siteId: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border rounded-lg"
                >
                  <option value="">General / No specific site</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Linked Employee</label>
                <select
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value, subcontractorId: '' })}
                  className="w-full h-9 px-3 text-sm bg-white border rounded-lg"
                >
                  <option value="">None</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.forename} {emp.surname} ({emp.pin})</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Or Linked Subcontractor</label>
                <select
                  value={form.subcontractorId}
                  onChange={(e) => setForm({ ...form, subcontractorId: e.target.value, employeeId: '' })}
                  className="w-full h-9 px-3 text-sm bg-white border rounded-lg"
                >
                  <option value="">None</option>
                  {subcontractors.map((sub) => (
                    <option key={sub.id} value={sub.id}>{sub.companyName}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">Additional Subject Note (Optional)</label>
                <input
                  type="text"
                  value={form.subjectName}
                  onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                  placeholder="Optional responder / witness / subject label"
                  className="w-full h-9 px-3 text-sm border rounded-lg"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">Description *</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Describe the incident, response action, and outcome..."
                  className="w-full p-3 text-sm border rounded-lg"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">Attachment (Optional — PDF/Image/DOC)</label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                  onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-200 file:bg-slate-50 file:text-xs file:font-medium hover:file:bg-slate-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowCreate(false)} className="erp-btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="erp-btn-primary">
                <CheckCircle2 className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Log'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
