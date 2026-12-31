'use client'

import { useState, useEffect, useCallback } from 'react'
import { ShieldCheck, Plus, Search, Trash2, CheckCircle2, X, Send } from 'lucide-react'
import { toast } from 'sonner'
import SubcontractorDocumentsPanel from '@/components/workforce/SubcontractorDocumentsPanel'
import WorkforceExtras from '@/components/workforce/WorkforceExtras'

interface DocRecord {
  id: string
  docType: string
  docNumber: string | null
  subType: string | null
  issueDate: string | null
  expiryDate: string | null
  verified: boolean
  notes: string | null
  employee: { id: string; pin: string; forename: string; surname: string; contact: string }
}

interface EmployeeOption {
  id: string
  pin: string
  forename: string
  surname: string
}

export default function ComplianceModule() {
  const [scope, setScope] = useState<'EMPLOYEES' | 'SUBCONTRACTORS' | 'VETTING'>('EMPLOYEES')
  const [sendingReminders, setSendingReminders] = useState(false)
  const [documents, setDocuments] = useState<DocRecord[]>([])
  const [employees, setEmployees] = useState<EmployeeOption[]>([])
  const [docType, setDocType] = useState('ALL')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    employeeId: '',
    docType: 'VISA',
    docNumber: '',
    subType: '',
    issueDate: '',
    expiryDate: '',
    verified: true,
    notes: '',
  })

  useEffect(() => {
    fetch('/api/employees?view=ACTIVE')
      .then((r) => (r.ok ? r.json() : { employees: [] }))
      .then((d) => {
        const list = d.employees || []
        setEmployees(list)
        if (list.length > 0) setForm((prev) => ({ ...prev, employeeId: list[0].id }))
      })
      .catch(() => {})
  }, [])

  const fetchDocs = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ docType, search })
      const res = await fetch(`/api/compliance?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setDocuments(data.documents || [])
      }
    } finally {
      setLoading(false)
    }
  }, [docType, search])

  useEffect(() => {
    fetchDocs()
  }, [fetchDocs])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch('/api/compliance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (res.ok) {
        setShowAdd(false)
        setForm((prev) => ({ ...prev, docNumber: '', subType: '', issueDate: '', expiryDate: '', notes: '' }))
        fetchDocs()
      }
    } finally {
      setSaving(false)
    }
  }

  const handleToggleVerify = async (doc: DocRecord) => {
    await fetch(`/api/compliance/${doc.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verified: !doc.verified }),
    })
    fetchDocs()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this compliance document?')) return
    await fetch(`/api/compliance/${id}`, { method: 'DELETE' })
    fetchDocs()
  }

  const handleDispatchReminders = async () => {
    setSendingReminders(true)
    try {
      const res = await fetch('/api/alerts/dispatch', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success(data.message || 'Expiry reminders dispatched.')
      } else {
        toast.error(data.error || 'Failed to dispatch reminders.')
      }
    } finally {
      setSendingReminders(false)
    }
  }

  const scopeTabs = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
        {(
          [
            { id: 'EMPLOYEES', label: 'Employee Compliance' },
            { id: 'SUBCONTRACTORS', label: 'Subcontractor Compliance' },
            { id: 'VETTING', label: 'Vetting Checklist' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setScope(tab.id)}
            className={`px-3 py-1.5 rounded-md font-medium ${
              scope === tab.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={sendingReminders}
        onClick={handleDispatchReminders}
        className="erp-btn-secondary h-9 disabled:opacity-60"
      >
        <Send className="w-3.5 h-3.5 text-teal-600" />
        {sendingReminders ? 'Sending...' : 'Send Expiry Reminders'}
      </button>
    </div>
  )

  if (scope === 'SUBCONTRACTORS') {
    return (
      <div className="space-y-4">
        {scopeTabs}
        <SubcontractorDocumentsPanel />
      </div>
    )
  }

  if (scope === 'VETTING') {
    return (
      <div className="space-y-4">
        {scopeTabs}
        <WorkforceExtras activeSubTab="SCREENING" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {scopeTabs}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Compliance &amp; Vetting Hub</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track SIA licenses, visas, passports, share codes, and training records with expiry alerts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
            className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="ALL">All Document Types</option>
            <option value="SIA">SIA License</option>
            <option value="VISA">Visa</option>
            <option value="PASSPORT">Passport</option>
            <option value="SHARECODE">Share Code</option>
            <option value="TRAINING">Training</option>
            <option value="QUALIFICATION">Qualification</option>
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or doc..."
              className="h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg w-52"
            />
          </div>
          <button onClick={() => setShowAdd(true)} className="erp-btn-primary h-9">
            <Plus className="w-4 h-4" />
            Add Document
          </button>
        </div>
      </div>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Document Type</th>
                <th className="py-3 px-4">Number / Code</th>
                <th className="py-3 px-4">Expiry Date</th>
                <th className="py-3 px-4">Verification</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    Loading compliance records...
                  </td>
                </tr>
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <ShieldCheck className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    <div className="text-sm font-medium text-slate-700">No compliance documents logged</div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Add employee visas, passports, share codes, or SIA records to monitor expiries.
                    </p>
                  </td>
                </tr>
              ) : (
                documents.map((doc) => {
                  const expired = doc.expiryDate && new Date(doc.expiryDate) < new Date()
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {doc.employee.forename} {doc.employee.surname}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">PIN {doc.employee.pin}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-800">{doc.docType}</span>
                        {doc.subType && <div className="text-[11px] text-slate-400">{doc.subType}</div>}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">{doc.docNumber || '—'}</td>
                      <td className="py-3 px-4 font-mono text-xs">
                        {doc.expiryDate ? (
                          <span className={expired ? 'erp-pill-danger' : 'text-slate-600'}>
                            {doc.expiryDate.slice(0, 10)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleToggleVerify(doc)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                            doc.verified
                              ? 'bg-teal-50 text-teal-800 border border-teal-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {doc.verified ? 'Verified' : 'Unverified'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDelete(doc.id)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Delete document"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* ADD DOCUMENT MODAL */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleAdd} className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Add Compliance Document</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">Employee *</label>
                <select
                  required
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border rounded-lg"
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.forename} {emp.surname} (PIN {emp.pin})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Document Type</label>
                <select
                  value={form.docType}
                  onChange={(e) => setForm({ ...form, docType: e.target.value })}
                  className="w-full h-9 px-3 text-sm bg-white border rounded-lg"
                >
                  <option value="SIA">SIA License</option>
                  <option value="VISA">Visa</option>
                  <option value="PASSPORT">Passport</option>
                  <option value="SHARECODE">Share Code</option>
                  <option value="TRAINING">Training</option>
                  <option value="QUALIFICATION">Qualification</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Sub-Type</label>
                <input
                  type="text"
                  value={form.subType}
                  onChange={(e) => setForm({ ...form, subType: e.target.value })}
                  placeholder="e.g. Skilled Worker / Fire Warden"
                  className="w-full h-9 px-3 text-sm border rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Document / Reference No.</label>
                <input
                  type="text"
                  value={form.docNumber}
                  onChange={(e) => setForm({ ...form, docNumber: e.target.value })}
                  className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Expiry Date</label>
                <input
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="erp-btn-primary">{saving ? 'Saving...' : 'Save Document'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
