'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { FileText, Upload, Trash2, Search } from 'lucide-react'
import { toast } from 'sonner'

interface SubDocRecord {
  id: string
  docType: string
  docNumber: string | null
  expiryDate: string | null
  filePath: string | null
  verified: boolean
  subcontractorEmployee: {
    id: string
    forename: string
    surname: string
    subcontractor: { id: string; companyName: string }
  }
}

interface SubStaffLite {
  id: string
  forename: string
  surname: string
  subcontractor?: { id: string; companyName: string }
}

function getExpiryBadge(expiryDate: string | null) {
  if (!expiryDate) return { status: 'NO_DATE', label: 'No expiry', cls: 'text-slate-400' }
  const days = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / 86400000)
  if (days < 0) return { status: 'EXPIRED', label: `Expired (${Math.abs(days)}d)`, cls: 'erp-pill-danger' }
  if (days <= 30) return { status: 'EXPIRING', label: `${expiryDate.slice(0, 10)} (${days}d)`, cls: 'erp-pill-warning' }
  return { status: 'VALID', label: expiryDate.slice(0, 10), cls: 'text-slate-600' }
}

export default function SubcontractorDocumentsPanel() {
  const [docs, setDocs] = useState<SubDocRecord[]>([])
  const [staff, setStaff] = useState<SubStaffLite[]>([])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [expiryFilter, setExpiryFilter] = useState('ALL')
  const [form, setForm] = useState({
    subcontractorEmployeeId: '',
    docType: 'SIA',
    docNumber: '',
    expiryDate: '',
  })

  const loadData = useCallback(async () => {
    const [dRes, sRes] = await Promise.all([
      fetch('/api/subcontractors/documents'),
      fetch('/api/subcontractors/staff?filter=ALL'),
    ])
    if (dRes.ok) setDocs((await dRes.json()).documents || [])
    if (sRes.ok) {
      const list: SubStaffLite[] = (await sRes.json()).staff || []
      setStaff(list)
      if (list.length > 0) {
        setForm((p) => (p.subcontractorEmployeeId ? p : { ...p, subcontractorEmployeeId: list[0].id }))
      }
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const stats = useMemo(() => {
    let expired = 0
    let expiring = 0
    let verified = 0
    for (const d of docs) {
      if (d.verified) verified++
      const b = getExpiryBadge(d.expiryDate)
      if (b.status === 'EXPIRED') expired++
      if (b.status === 'EXPIRING') expiring++
    }
    return { total: docs.length, verified, expired, expiring }
  }, [docs])

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return docs.filter((d) => {
      if (typeFilter !== 'ALL' && d.docType !== typeFilter) return false
      if (expiryFilter !== 'ALL' && getExpiryBadge(d.expiryDate).status !== expiryFilter) return false
      if (q) {
        const hay = `${d.subcontractorEmployee.forename} ${d.subcontractorEmployee.surname} ${d.subcontractorEmployee.subcontractor.companyName} ${d.docType} ${d.docNumber || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [docs, typeFilter, expiryFilter, search])

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.subcontractorEmployeeId) return
    setBusy(true)
    try {
      let filePath: string | null = null
      if (selectedFile) {
        const fd = new FormData()
        fd.append('file', selectedFile)
        const upRes = await fetch('/api/uploads', { method: 'POST', body: fd })
        if (!upRes.ok) {
          const err = await upRes.json().catch(() => ({}))
          toast.error(err.error || 'Upload failed.')
          setBusy(false)
          return
        }
        filePath = (await upRes.json()).filePath || null
      }
      const res = await fetch('/api/subcontractors/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, filePath, verified: true }),
      })
      if (res.ok) {
        toast.success('Subcontractor compliance document saved.')
        setForm((p) => ({ ...p, docNumber: '', expiryDate: '' }))
        setSelectedFile(null)
        loadData()
      } else {
        toast.error('Failed to save subcontractor document.')
      }
    } finally {
      setBusy(false)
    }
  }

  const handleToggleVerify = async (doc: SubDocRecord) => {
    const res = await fetch('/api/subcontractors/documents', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: doc.id, verified: !doc.verified }),
    })
    if (res.ok) {
      toast.success(doc.verified ? 'Marked pending verification.' : 'Document verified.')
      loadData()
    }
  }

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/subcontractors/documents?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
    if (res.ok) {
      toast.success('Subcontractor document deleted.')
      loadData()
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Subcontractor Staff Compliance &amp; Documents</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload, verify, and track SIA, visa, passport, vetting, and training expiry for subcontractor officers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="ALL">All Types</option>
            <option value="SIA">SIA Licence</option>
            <option value="VISA">Visa</option>
            <option value="PASSPORT">Passport</option>
            <option value="SHARECODE">Share Code</option>
            <option value="VETTING">Vetting Form</option>
            <option value="TRAINING">Training</option>
          </select>
          <select
            value={expiryFilter}
            onChange={(e) => setExpiryFilter(e.target.value)}
            className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="ALL">All Expiry States</option>
            <option value="EXPIRED">Expired</option>
            <option value="EXPIRING">Expiring (≤30d)</option>
            <option value="VALID">Valid (&gt;30d)</option>
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search officer or agency..."
              className="h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg w-48"
            />
          </div>
        </div>
      </div>

      {/* Compliance KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="erp-card p-3.5">
          <div className="text-[11px] text-slate-500">Total Sub Docs</div>
          <div className="text-xl font-semibold text-slate-900 font-mono mt-0.5">{stats.total}</div>
        </div>
        <div className="erp-card p-3.5">
          <div className="text-[11px] text-slate-500">Verified</div>
          <div className="text-xl font-semibold text-teal-700 font-mono mt-0.5">{stats.verified}</div>
        </div>
        <div className="erp-card p-3.5">
          <div className="text-[11px] text-slate-500">Expiring ≤ 30d</div>
          <div className="text-xl font-semibold text-amber-600 font-mono mt-0.5">{stats.expiring}</div>
        </div>
        <div className="erp-card p-3.5">
          <div className="text-[11px] text-slate-500">Expired</div>
          <div className="text-xl font-semibold text-rose-600 font-mono mt-0.5">{stats.expired}</div>
        </div>
      </div>

      <form onSubmit={handleUpload} className="erp-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Sub Staff Officer</label>
          <select
            value={form.subcontractorEmployeeId}
            onChange={(e) => setForm({ ...form, subcontractorEmployeeId: e.target.value })}
            className="w-full h-9 px-2.5 text-xs bg-white border rounded-lg"
          >
            {staff.map((m) => (
              <option key={m.id} value={m.id}>
                {m.forename} {m.surname} ({m.subcontractor?.companyName || 'Agency'})
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Doc Type</label>
          <select
            value={form.docType}
            onChange={(e) => setForm({ ...form, docType: e.target.value })}
            className="w-full h-9 px-2.5 text-xs bg-white border rounded-lg"
          >
            <option value="SIA">SIA Licence</option>
            <option value="VISA">Visa</option>
            <option value="PASSPORT">Passport</option>
            <option value="SHARECODE">Share Code</option>
            <option value="VETTING">Vetting Form</option>
            <option value="TRAINING">Training</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Doc Number / Expiry</label>
          <div className="flex gap-1.5">
            <input
              placeholder="No."
              value={form.docNumber}
              onChange={(e) => setForm({ ...form, docNumber: e.target.value })}
              className="w-1/2 h-9 px-2 text-xs font-mono border rounded-lg"
            />
            <input
              type="date"
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              className="w-1/2 h-9 px-1.5 text-xs font-mono border rounded-lg"
            />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">File</label>
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="block w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded file:border file:border-slate-200 file:bg-slate-50"
          />
        </div>
        <button type="submit" disabled={busy || staff.length === 0} className="erp-btn-primary h-9 disabled:opacity-50">
          <Upload className="w-3.5 h-3.5" /> {busy ? 'Uploading...' : 'Upload Doc'}
        </button>
      </form>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Officer / Agency</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Number</th>
                <th className="py-3 px-4">Expiry</th>
                <th className="py-3 px-4">File</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filteredDocs.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-xs text-slate-500">No subcontractor documents match the current filters.</td></tr>
              ) : (
                filteredDocs.map((d) => {
                  const badge = getExpiryBadge(d.expiryDate)
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">
                          {d.subcontractorEmployee.forename} {d.subcontractorEmployee.surname}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {d.subcontractorEmployee.subcontractor.companyName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-medium">{d.docType}</td>
                      <td className="py-3 px-4 font-mono text-xs">{d.docNumber || '—'}</td>
                      <td className="py-3 px-4 font-mono text-xs">
                        <span className={badge.cls}>{badge.label}</span>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {d.filePath ? (
                          <a
                            href={`/api/uploads/${d.filePath.split('/').pop()}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-teal-700 hover:underline"
                          >
                            <FileText className="w-3.5 h-3.5" /> View
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleVerify(d)}
                          className={d.verified ? 'erp-pill-active' : 'erp-pill-warning'}
                        >
                          {d.verified ? 'Verified' : 'Pending'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(d.id)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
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
    </div>
  )
}
