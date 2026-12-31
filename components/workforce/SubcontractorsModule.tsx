'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Building2,
  Plus,
  Search,
  Edit3,
  Trash2,
  RotateCcw,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  PlayCircle,
  X,
  Users,
} from 'lucide-react'
import SubcontractorDocumentsPanel from './SubcontractorDocumentsPanel'

interface SubcontractorsModuleProps {
  activeSubTab: string
  onSubTabChange: (subTab: string) => void
}

interface SubStaffRecord {
  id: string
  subcontractorId: string
  forename: string
  surname: string
  contact: string | null
  siaNumber: string | null
  siaType: string | null
  siaExpiry: string | null
  approved: boolean
  status: string
  subcontractor?: { id: string; companyName: string }
}

interface SubcontractorRecord {
  id: string
  companyName: string
  contactName: string | null
  phone: string | null
  email: string | null
  address: string | null
  status: string
  staff: SubStaffRecord[]
}

export default function SubcontractorsModule({
  activeSubTab,
  onSubTabChange,
}: SubcontractorsModuleProps) {
  const [subcontractors, setSubcontractors] = useState<SubcontractorRecord[]>([])
  const [subStaff, setSubStaff] = useState<SubStaffRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [saving, setSaving] = useState(false)

  // Company form & edit
  const [editingCompany, setEditingCompany] = useState<SubcontractorRecord | null>(null)
  const [companyForm, setCompanyForm] = useState({
    companyName: '',
    contactName: '',
    phone: '',
    email: '',
    address: '',
  })

  // Add sub-staff modal
  const [addStaffFor, setAddStaffFor] = useState<SubcontractorRecord | null>(null)
  const [staffForm, setStaffForm] = useState({
    forename: '',
    surname: '',
    contact: '',
    siaNumber: '',
    siaType: 'Door Supervision',
    siaExpiry: '',
    approved: false,
  })

  const loadCompanies = useCallback(async () => {
    setLoading(true)
    try {
      const view = activeSubTab === 'TRASH' ? 'TRASH' : 'ACTIVE'
      const qs = new URLSearchParams({ view, search })
      const res = await fetch(`/api/subcontractors?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setSubcontractors(data.subcontractors || [])
      }
    } finally {
      setLoading(false)
    }
  }, [activeSubTab, search])

  const loadSubStaff = useCallback(async () => {
    setLoading(true)
    try {
      const filter = activeSubTab === 'DORMANT' ? 'DORMANT' : 'UNAPPROVED'
      const res = await fetch(`/api/subcontractors/staff?filter=${filter}`)
      if (res.ok) {
        const data = await res.json()
        setSubStaff(data.staff || [])
      }
    } finally {
      setLoading(false)
    }
  }, [activeSubTab])

  useEffect(() => {
    if (['VIEW', 'TRASH'].includes(activeSubTab)) {
      loadCompanies()
    } else if (['DORMANT', 'UNAPPROVED'].includes(activeSubTab)) {
      loadSubStaff()
    }
  }, [activeSubTab, loadCompanies, loadSubStaff])

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      const res = await fetch('/api/subcontractors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(companyForm),
      })
      const data = await res.json()
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Failed to add subcontractor.' })
      } else {
        setNotice({ type: 'ok', text: `Subcontractor "${data.subcontractor.companyName}" saved.` })
        setCompanyForm({ companyName: '', contactName: '', phone: '', email: '', address: '' })
        onSubTabChange('VIEW')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateCompany = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCompany) return
    setSaving(true)
    try {
      const res = await fetch(`/api/subcontractors/${editingCompany.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(companyForm),
      })
      if (res.ok) {
        setNotice({ type: 'ok', text: `Updated "${companyForm.companyName}".` })
        setEditingCompany(null)
        loadCompanies()
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteCompany = async (sub: SubcontractorRecord) => {
    if (!confirm(`Move "${sub.companyName}" to trash?`)) return
    await fetch(`/api/subcontractors/${sub.id}`, { method: 'DELETE' })
    setNotice({ type: 'ok', text: `"${sub.companyName}" moved to trash.` })
    loadCompanies()
  }

  const handleRestoreCompany = async (sub: SubcontractorRecord) => {
    await fetch(`/api/subcontractors/${sub.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restore: true }),
    })
    setNotice({ type: 'ok', text: `"${sub.companyName}" restored.` })
    loadCompanies()
  }

  const handleAddSubStaff = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addStaffFor) return
    setSaving(true)
    try {
      const res = await fetch('/api/subcontractors/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...staffForm, subcontractorId: addStaffFor.id }),
      })
      if (res.ok) {
        setNotice({
          type: 'ok',
          text: `Added ${staffForm.forename} ${staffForm.surname} to ${addStaffFor.companyName}.`,
        })
        setAddStaffFor(null)
        setStaffForm({
          forename: '',
          surname: '',
          contact: '',
          siaNumber: '',
          siaType: 'Door Supervision',
          siaExpiry: '',
          approved: false,
        })
        loadCompanies()
      }
    } finally {
      setSaving(false)
    }
  }

  const handleApproveStaff = async (id: string, approved: boolean) => {
    await fetch(`/api/subcontractors/staff/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approved }),
    })
    setNotice({ type: 'ok', text: approved ? 'Subcontractor officer approved.' : 'Approval revoked.' })
    if (['DORMANT', 'UNAPPROVED'].includes(activeSubTab)) loadSubStaff()
    else loadCompanies()
  }

  const handleToggleStaffDormant = async (member: SubStaffRecord) => {
    const nextStatus = member.status === 'Dormant' ? 'Active' : 'Dormant'
    await fetch(`/api/subcontractors/staff/${member.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    })
    if (['DORMANT', 'UNAPPROVED'].includes(activeSubTab)) loadSubStaff()
    else loadCompanies()
  }

  const banner = notice && (
    <div className={`p-3 rounded-lg text-xs flex items-center justify-between ${notice.type === 'ok' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
      <div className="flex items-center gap-2">
        {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
        <span>{notice.text}</span>
      </div>
      <button onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button>
    </div>
  )

  if (activeSubTab === 'SUB_DOCS') {
    return <SubcontractorDocumentsPanel />
  }

  if (activeSubTab === 'ADD') {
    return (
      <div className="max-w-3xl space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Register Subcontractor Company</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Add a partner security agency and manage its assigned subcontractor officers.
          </p>
        </div>
        {banner}
        <form onSubmit={handleCreateCompany} className="erp-card p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-slate-700">Company Name *</label>
              <input type="text" required value={companyForm.companyName} onChange={(e) => setCompanyForm({ ...companyForm, companyName: e.target.value })} placeholder="e.g. ShieldForce Subcontracting Ltd" className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Primary Contact</label>
              <input type="text" value={companyForm.contactName} onChange={(e) => setCompanyForm({ ...companyForm, contactName: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Phone</label>
              <input type="text" value={companyForm.phone} onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Email</label>
              <input type="email" value={companyForm.email} onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Address</label>
              <input type="text" value={companyForm.address} onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => onSubTabChange('VIEW')} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="erp-btn-primary">{saving ? 'Saving...' : 'Save Subcontractor'}</button>
          </div>
        </form>
      </div>
    )
  }

  // DORMANT or UNAPPROVED SUB-STAFF VIEWS
  if (activeSubTab === 'DORMANT' || activeSubTab === 'UNAPPROVED') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {activeSubTab === 'UNAPPROVED' ? 'Unapproved Subcontractor Staff' : 'Dormant Subcontractor Staff'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeSubTab === 'UNAPPROVED'
              ? 'Review SIA compliance and approve partner officers before assigning shifts.'
              : 'Reactivate dormant subcontractor officers when returning to active duty.'}
          </p>
        </div>
        {banner}
        <div className="erp-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Officer</th>
                <th className="py-3 px-4">Subcontractor</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">SIA License</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading ? (
                <tr><td colSpan={6} className="py-10 text-center text-xs text-slate-400">Loading...</td></tr>
              ) : subStaff.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                    <Users className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                    No {activeSubTab === 'UNAPPROVED' ? 'unapproved' : 'dormant'} subcontractor staff found.
                  </td>
                </tr>
              ) : (
                subStaff.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-medium text-slate-900">{m.forename} {m.surname}</td>
                    <td className="py-3 px-4 text-slate-700">{m.subcontractor?.companyName || '—'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{m.contact || '—'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {m.siaNumber || '—'} {m.siaExpiry ? `(exp ${m.siaExpiry.slice(0, 10)})` : ''}
                    </td>
                    <td className="py-3 px-4">
                      <span className={m.approved ? 'erp-pill-active' : 'erp-pill-warning'}>
                        {m.approved ? m.status : 'Pending Approval'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {activeSubTab === 'UNAPPROVED' ? (
                        <button onClick={() => handleApproveStaff(m.id, true)} className="erp-btn-primary py-1 px-3 text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                      ) : (
                        <button onClick={() => handleToggleStaffDormant(m)} className="erp-btn-secondary py-1 px-3 text-xs">
                          <PlayCircle className="w-3.5 h-3.5" /> Reactivate
                        </button>
                      )}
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

  // ACTIVE & TRASH SUBCONTRACTORS
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {activeSubTab === 'TRASH' ? 'Deleted Subcontractors' : 'Subcontractors & Partner Staff'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {subcontractors.length} subcontractor{subcontractors.length === 1 ? '' : 's'} in local SQLite database
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subcontractors..."
              className="h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg w-52"
            />
          </div>
          <button onClick={() => onSubTabChange('ADD')} className="erp-btn-primary h-9">
            <Plus className="w-4 h-4" />
            Add Subcontractor
          </button>
        </div>
      </div>

      {banner}

      {loading ? (
        <div className="erp-card p-10 text-center text-xs text-slate-400">Loading subcontractors...</div>
      ) : subcontractors.length === 0 ? (
        <div className="erp-card p-12 text-center space-y-2">
          <Building2 className="w-7 h-7 text-slate-300 mx-auto" />
          <div className="text-sm font-medium text-slate-700">No subcontractors registered yet</div>
          <p className="text-xs text-slate-500">Add a subcontractor company to manage its partner officers.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {subcontractors.map((sub) => (
            <div key={sub.id} className="erp-card overflow-hidden">
              <div className="erp-panel-header bg-slate-50/60">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{sub.companyName}</h3>
                    <span className="erp-pill-active">{sub.staff.length} Staff</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {sub.contactName || 'No contact'} &middot; {sub.phone || '—'} &middot; {sub.email || '—'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {activeSubTab === 'TRASH' ? (
                    <button onClick={() => handleRestoreCompany(sub)} className="erp-btn-secondary py-1 px-2.5 text-xs">
                      <RotateCcw className="w-3.5 h-3.5" /> Restore
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => setAddStaffFor(sub)}
                        className="erp-btn-secondary py-1.5 px-3 text-xs"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-teal-600" /> Add Sub Staff
                      </button>
                      <button
                        onClick={() => {
                          setEditingCompany(sub)
                          setCompanyForm({
                            companyName: sub.companyName,
                            contactName: sub.contactName || '',
                            phone: sub.phone || '',
                            email: sub.email || '',
                            address: sub.address || '',
                          })
                        }}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
                        title="Edit"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteCompany(sub)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                        title="Move to trash"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {sub.staff.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-white border-b border-slate-100 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="py-2 px-4">Officer Name</th>
                        <th className="py-2 px-4">Contact</th>
                        <th className="py-2 px-4">SIA License</th>
                        <th className="py-2 px-4">Approval</th>
                        <th className="py-2 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {sub.staff.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4 font-medium text-slate-900">{m.forename} {m.surname}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-600">{m.contact || '—'}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-600">
                            {m.siaNumber || '—'} {m.siaExpiry ? `· exp ${m.siaExpiry.slice(0, 10)}` : ''}
                          </td>
                          <td className="py-2.5 px-4">
                            <span className={m.approved ? 'erp-pill-active' : 'erp-pill-warning'}>
                              {m.approved ? 'Approved' : 'Unapproved'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              {!m.approved && (
                                <button onClick={() => handleApproveStaff(m.id, true)} className="px-2 py-0.5 rounded bg-teal-600 text-white text-[11px] font-medium hover:bg-teal-700">
                                  Approve
                                </button>
                              )}
                              <button onClick={() => handleToggleStaffDormant(m)} className="p-1 text-slate-400 hover:text-amber-600" title="Toggle Dormant">
                                <PauseCircle className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ADD SUB-STAFF MODAL */}
      {addStaffFor && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleAddSubStaff} className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Add Staff to {addStaffFor.companyName}</h3>
              <button type="button" onClick={() => setAddStaffFor(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input type="text" required placeholder="Forename *" value={staffForm.forename} onChange={(e) => setStaffForm({ ...staffForm, forename: e.target.value })} className="h-9 px-3 text-sm border rounded-lg" />
              <input type="text" required placeholder="Surname *" value={staffForm.surname} onChange={(e) => setStaffForm({ ...staffForm, surname: e.target.value })} className="h-9 px-3 text-sm border rounded-lg" />
              <input type="text" placeholder="Contact Phone" value={staffForm.contact} onChange={(e) => setStaffForm({ ...staffForm, contact: e.target.value })} className="h-9 px-3 text-sm font-mono border rounded-lg col-span-2" />
              <input type="text" placeholder="SIA License Number" value={staffForm.siaNumber} onChange={(e) => setStaffForm({ ...staffForm, siaNumber: e.target.value })} className="h-9 px-3 text-sm font-mono border rounded-lg" />
              <input type="date" value={staffForm.siaExpiry} onChange={(e) => setStaffForm({ ...staffForm, siaExpiry: e.target.value })} className="h-9 px-3 text-sm font-mono border rounded-lg" />
              <label className="col-span-2 inline-flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={staffForm.approved} onChange={(e) => setStaffForm({ ...staffForm, approved: e.target.checked })} />
                Pre-approve for shift assignment immediately
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setAddStaffFor(null)} className="erp-btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="erp-btn-primary">{saving ? 'Saving...' : 'Add Officer'}</button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT COMPANY MODAL */}
      {editingCompany && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleUpdateCompany} className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Edit Subcontractor</h3>
              <button type="button" onClick={() => setEditingCompany(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <div className="space-y-3">
              <input type="text" required value={companyForm.companyName} onChange={(e) => setCompanyForm({ ...companyForm, companyName: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              <input type="text" placeholder="Contact Name" value={companyForm.contactName} onChange={(e) => setCompanyForm({ ...companyForm, contactName: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              <input type="text" placeholder="Phone" value={companyForm.phone} onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              <input type="email" placeholder="Email" value={companyForm.email} onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditingCompany(null)} className="erp-btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="erp-btn-primary">{saving ? 'Saving...' : 'Save Changes'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
