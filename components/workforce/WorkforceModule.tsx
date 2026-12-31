'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Users,
  UserPlus,
  Search,
  Edit3,
  Trash2,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react'
import WorkforceExtras from './WorkforceExtras'
import { toast } from 'sonner'
import {
  useTableControls,
  SortableHeader,
  TablePagination,
  ConfirmDialog,
} from '@/components/ui/DataTableControls'

interface WorkforceModuleProps {
  activeSubTab: string
  onSubTabChange: (subTab: string) => void
}

interface EmployeeRecord {
  id: string
  pin: string
  forename: string
  middlename: string | null
  surname: string
  email: string | null
  contact: string
  postcode: string | null
  employmentType: string
  staffType: string
  siaNumber: string | null
  siaType: string | null
  siaExpiry: string | null
  payRate: number
  status: string
  branch?: { id: string; name: string }
}

export default function WorkforceModule({ activeSubTab, onSubTabChange }: WorkforceModuleProps) {
  const [employees, setEmployees] = useState<EmployeeRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [editing, setEditing] = useState<EmployeeRecord | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<EmployeeRecord | null>(null)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    pin: '',
    forename: '',
    middlename: '',
    surname: '',
    contact: '',
    email: '',
    postcode: '',
    employmentType: 'Operational',
    staffType: 'Security Officer',
    siaNumber: '',
    siaType: 'Door Supervision',
    siaExpiry: '',
    payRate: '12.50',
  })

  const viewMode =
    activeSubTab === 'TRASH'
      ? 'TRASH'
      : activeSubTab === 'DORMANT'
        ? 'DORMANT'
        : 'ACTIVE'

  const fetchEmployees = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ view: viewMode, search })
      const res = await fetch(`/api/employees?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setEmployees(data.employees || [])
      }
    } finally {
      setLoading(false)
    }
  }, [viewMode, search])

  useEffect(() => {
    if (['VIEW', 'DORMANT', 'TRASH'].includes(activeSubTab)) {
      fetchEmployees()
    }
  }, [activeSubTab, fetchEmployees])

  const resetForm = () => {
    setForm({
      pin: '',
      forename: '',
      middlename: '',
      surname: '',
      contact: '',
      email: '',
      postcode: '',
      employmentType: 'Operational',
      staffType: 'Security Officer',
      siaNumber: '',
      siaType: 'Door Supervision',
      siaExpiry: '',
      payRate: '12.50',
    })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      const res = await fetch('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          payRate: parseFloat(form.payRate) || 12.5,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Failed to add employee.' })
      } else {
        setNotice({
          type: 'ok',
          text: `Employee "${data.employee.forename} ${data.employee.surname}" (PIN ${data.employee.pin}) saved.`,
        })
        resetForm()
        onSubTabChange('VIEW')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    setSaving(true)
    try {
      const res = await fetch(`/api/employees/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          payRate: parseFloat(form.payRate) || 12.5,
        }),
      })
      if (res.ok) {
        setNotice({ type: 'ok', text: `Updated "${form.forename} ${form.surname}".` })
        setEditing(null)
        fetchEmployees()
      }
    } finally {
      setSaving(false)
    }
  }

  const handleToggleDormant = async (emp: EmployeeRecord) => {
    const nextStatus = emp.status === 'Dormant' ? 'Active' : 'Dormant'
    const res = await fetch(`/api/employees/${emp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    })
    if (res.ok) {
      toast.success(`${emp.forename} ${emp.surname} marked ${nextStatus}.`)
      setNotice({ type: 'ok', text: `${emp.forename} ${emp.surname} marked ${nextStatus}.` })
      fetchEmployees()
    }
  }

  const handleDelete = (emp: EmployeeRecord) => {
    setConfirmDelete(emp)
  }

  const executeDelete = async () => {
    if (!confirmDelete) return
    const emp = confirmDelete
    setConfirmDelete(null)
    const res = await fetch(`/api/employees/${emp.id}`, { method: 'DELETE' })
    if (res.ok) {
      toast.success(`${emp.forename} ${emp.surname} moved to trash.`)
      setNotice({ type: 'ok', text: `${emp.forename} ${emp.surname} moved to trash.` })
      fetchEmployees()
    }
  }

  const empTable = useTableControls(
    employees,
    (e, key) => {
      switch (key) {
        case 'pin':
          return e.pin
        case 'name':
          return `${e.forename} ${e.surname}`
        case 'siaExpiry':
          return e.siaExpiry || '9999-99-99'
        case 'payRate':
          return e.payRate
        case 'status':
          return e.status
        default:
          return ''
      }
    },
    10
  )

  const handleRestore = async (emp: EmployeeRecord) => {
    const res = await fetch(`/api/employees/${emp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restore: true }),
    })
    if (res.ok) {
      setNotice({ type: 'ok', text: `${emp.forename} ${emp.surname} restored.` })
      fetchEmployees()
    }
  }

  const openEdit = (emp: EmployeeRecord) => {
    setEditing(emp)
    setForm({
      pin: emp.pin,
      forename: emp.forename,
      middlename: emp.middlename || '',
      surname: emp.surname,
      contact: emp.contact,
      email: emp.email || '',
      postcode: emp.postcode || '',
      employmentType: emp.employmentType,
      staffType: emp.staffType,
      siaNumber: emp.siaNumber || '',
      siaType: emp.siaType || 'Door Supervision',
      siaExpiry: emp.siaExpiry ? emp.siaExpiry.slice(0, 10) : '',
      payRate: String(emp.payRate),
    })
  }

  if (activeSubTab === 'ADD') {
    return (
      <div className="max-w-3xl space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Register New Employee</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Add security staff with SIA license details to the local SQLite database.
          </p>
        </div>

        {notice && (
          <div className={`p-3 rounded-lg text-xs flex items-center gap-2 ${notice.type === 'ok' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{notice.text}</span>
          </div>
        )}

        <form onSubmit={handleCreate} className="erp-card p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Forename *</label>
              <input type="text" required value={form.forename} onChange={(e) => setForm({ ...form, forename: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Middle Name</label>
              <input type="text" value={form.middlename} onChange={(e) => setForm({ ...form, middlename: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Surname *</label>
              <input type="text" required value={form.surname} onChange={(e) => setForm({ ...form, surname: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Contact Number *</label>
              <input type="text" required value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="07700 900123" className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Post Code</label>
              <input type="text" value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} placeholder="E6 1AW" className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Employee PIN (auto if blank)</label>
              <input type="text" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} placeholder="e.g. 601" className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Employment Type</label>
              <select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })} className="w-full h-9 px-3 text-sm bg-white border rounded-lg">
                <option>Operational</option>
                <option>Non-operational</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Hourly Pay Rate (£)</label>
              <input type="number" step="0.25" value={form.payRate} onChange={(e) => setForm({ ...form, payRate: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">SIA License Number</label>
              <input type="text" value={form.siaNumber} onChange={(e) => setForm({ ...form, siaNumber: e.target.value })} placeholder="16-digit SIA badge" className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">SIA License Type</label>
              <select value={form.siaType} onChange={(e) => setForm({ ...form, siaType: e.target.value })} className="w-full h-9 px-3 text-sm bg-white border rounded-lg">
                <option>Door Supervision</option>
                <option>Security Guarding</option>
                <option>CCTV Public Space Surveillance</option>
                <option>Close Protection</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">SIA Expiry Date</label>
              <input type="date" value={form.siaExpiry} onChange={(e) => setForm({ ...form, siaExpiry: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => onSubTabChange('VIEW')} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="erp-btn-primary">{saving ? 'Saving...' : 'Save Employee'}</button>
          </div>
        </form>
      </div>
    )
  }

  // Secondary tabs (Groups, Holidays, Calendar, HR) — all live in SQLite
  if (!['VIEW', 'DORMANT', 'TRASH'].includes(activeSubTab)) {
    return <WorkforceExtras activeSubTab={activeSubTab} />
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {viewMode === 'TRASH'
              ? 'Deleted Employees'
              : viewMode === 'DORMANT'
                ? 'Dormant Staff'
                : 'Active Employees'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {employees.length} employee{employees.length === 1 ? '' : 's'} in local SQLite database
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PIN, name, SIA..."
              className="h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg w-56"
            />
          </div>
          <button
            onClick={() => {
              resetForm()
              onSubTabChange('ADD')
            }}
            className="erp-btn-primary h-9"
          >
            <UserPlus className="w-4 h-4" />
            Add Employee
          </button>
        </div>
      </div>

      {notice && (
        <div className={`p-3 rounded-lg text-xs flex items-center justify-between ${notice.type === 'ok' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          <div className="flex items-center gap-2">
            {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{notice.text}</span>
          </div>
          <button onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <SortableHeader label="PIN" colKey="pin" sortKey={empTable.sortKey} sortDir={empTable.sortDir} onSort={empTable.toggleSort} />
                <SortableHeader label="Employee" colKey="name" sortKey={empTable.sortKey} sortDir={empTable.sortDir} onSort={empTable.toggleSort} />
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">SIA License</th>
                <SortableHeader label="SIA Expiry" colKey="siaExpiry" sortKey={empTable.sortKey} sortDir={empTable.sortDir} onSort={empTable.toggleSort} />
                <SortableHeader label="Rate" colKey="payRate" sortKey={empTable.sortKey} sortDir={empTable.sortDir} onSort={empTable.toggleSort} />
                <SortableHeader label="Status" colKey="status" sortKey={empTable.sortKey} sortDir={empTable.sortDir} onSort={empTable.toggleSort} />
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                    Loading employees from SQLite...
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-slate-500">
                    <Users className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                    No employees found.
                  </td>
                </tr>
              ) : (
                empTable.paged.map((e) => {
                  const isExpired = e.siaExpiry && new Date(e.siaExpiry) < new Date()
                  return (
                    <tr key={e.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">{e.pin}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {e.forename} {e.middlename ? `${e.middlename} ` : ''}{e.surname}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {e.staffType} {e.postcode ? `· ${e.postcode}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">{e.contact}</td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs text-slate-700">{e.siaNumber || '—'}</div>
                        {e.siaType && <div className="text-[11px] text-slate-400">{e.siaType}</div>}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">
                        {e.siaExpiry ? (
                          <span className={isExpired ? 'erp-pill-danger' : 'text-slate-600'}>
                            {e.siaExpiry.slice(0, 10)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">
                        £{e.payRate.toFixed(2)}/hr
                      </td>
                      <td className="py-3 px-4">
                        <span className={e.status === 'Active' ? 'erp-pill-active' : 'erp-pill-warning'}>
                          {e.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {viewMode === 'TRASH' ? (
                            <button onClick={() => handleRestore(e)} className="erp-btn-secondary py-1 px-2.5 text-xs">
                              <RotateCcw className="w-3.5 h-3.5" /> Restore
                            </button>
                          ) : (
                            <>
                              <button onClick={() => openEdit(e)} className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100" title="Edit">
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleToggleDormant(e)}
                                className="p-1.5 rounded-md text-slate-500 hover:text-amber-700 hover:bg-amber-50"
                                title={e.status === 'Dormant' ? 'Reactivate' : 'Mark Dormant'}
                              >
                                {e.status === 'Dormant' ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
                              </button>
                              <button onClick={() => handleDelete(e)} className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50" title="Move to trash">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={empTable.page}
          totalPages={empTable.totalPages}
          totalItems={empTable.totalItems}
          pageSize={empTable.pageSize}
          onPageChange={empTable.setPage}
          onPageSizeChange={empTable.setPageSize}
        />
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Move Employee to Trash"
        message={
          confirmDelete
            ? `Are you sure you want to move ${confirmDelete.forename} ${confirmDelete.surname} (PIN ${confirmDelete.pin}) to Trash? You can restore them later.`
            : ''
        }
        confirmLabel="Move to Trash"
        danger
        onConfirm={executeDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      {/* EDIT MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleUpdate} className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Edit Employee — PIN {editing.pin}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Forename</label>
                <input type="text" required value={form.forename} onChange={(e) => setForm({ ...form, forename: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Surname</label>
                <input type="text" required value={form.surname} onChange={(e) => setForm({ ...form, surname: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Contact</label>
                <input type="text" required value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Pay Rate (£/hr)</label>
                <input type="number" step="0.25" value={form.payRate} onChange={(e) => setForm({ ...form, payRate: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">SIA Number</label>
                <input type="text" value={form.siaNumber} onChange={(e) => setForm({ ...form, siaNumber: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">SIA Expiry</label>
                <input type="date" value={form.siaExpiry} onChange={(e) => setForm({ ...form, siaExpiry: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditing(null)} className="erp-btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="erp-btn-primary">{saving ? 'Saving...' : 'Save Changes'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
