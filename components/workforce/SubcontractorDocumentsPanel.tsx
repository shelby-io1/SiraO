'use client'

import { useState, useEffect, useCallback } from 'react'
import { FileText, Upload, Trash2, CheckCircle2, AlertCircle, X } from 'lucide-react'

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

export default function SubcontractorDocumentsPanel() {
  const [docs, setDocs] = useState<SubDocRecord[]>([])
  const [staff, setStaff] = useState<SubStaffLite[]>([])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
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

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.subcontractorEmployeeId) return
    setBusy(true)
    setNotice(null)
    try {
      let filePath: string | null = null
      if (selectedFile) {
        const fd = new FormData()
        fd.append('file', selectedFile)
        const upRes = await fetch('/api/uploads', { method: 'POST', body: fd })
        if (!upRes.ok) {
          const err = await upRes.json().catch(() => ({}))
          setNotice({ type: 'err', text: err.error || 'Upload failed.' })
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
        setNotice({ type: 'ok', text: 'Subcontractor document uploaded & verified.' })
        setForm((p) => ({ ...p, docNumber: '', expiryDate: '' }))
        setSelectedFile(null)
        loadData()
      }
    } finally {
      setBusy(false)
    }
  }

  const handleToggleVerify = async (doc: SubDocRecord) => {
    await fetch('/api/subcontractors/documents', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: doc.id, verified: !doc.verified }),
    })
    loadData()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this subcontractor document?')) return
    await fetch(`/api/subcontractors/documents?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
    loadData()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Subcontractor Staff Documents</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Upload, verify, and monitor compliance documents for subcontractor officers.
        </p>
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
            {docs.length === 0 ? (
              <tr><td colSpan={7} className="py-10 text-center text-xs text-slate-500">No subcontractor documents uploaded yet.</td></tr>
            ) : (
              docs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">
                      {d.subcontractorEmployee.forename} {d.subcontractorEmployee.surname}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {d.subcontractorEmployee.subcontractor.companyName}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{d.docType}</td>
                  <td className="py-3 px-4 font-mono text-xs">{d.docNumber || '—'}</td>
                  <td className="py-3 px-4 font-mono text-xs">{d.expiryDate ? d.expiryDate.slice(0, 10) : '—'}</td>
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
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
