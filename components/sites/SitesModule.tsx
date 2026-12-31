'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  MapPin,
  Plus,
  Search,
  Edit3,
  Trash2,
  RotateCcw,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  X,
  Layers,
} from 'lucide-react'
import { toast } from 'sonner'

interface SitesModuleProps {
  activeSubTab: string
  onSubTabChange: (subTab: string) => void
}

interface SitePositionRecord {
  id: string
  roleName: string
  requiredCount: number
  shiftPattern: string
  requiredLicence: string | null
  payRate: number
  billRate: number
  notes: string | null
}

interface SiteRecord {
  id: string
  sin: string
  siteGroup: string | null
  name: string
  address: string | null
  postcode: string | null
  contactName: string | null
  contactPhone: string | null
  instructions: string | null
  defaultPay: number
  defaultBill: number
  status: string
  clientId: string
  client: { id: string; name: string }
  _count?: { positions?: number }
}

interface ClientOption {
  id: string
  name: string
}

export default function SitesModule({ activeSubTab, onSubTabChange }: SitesModuleProps) {
  const [sites, setSites] = useState<SiteRecord[]>([])
  const [clients, setClients] = useState<ClientOption[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [editing, setEditing] = useState<SiteRecord | null>(null)
  const [positionsFor, setPositionsFor] = useState<SiteRecord | null>(null)
  const [positions, setPositions] = useState<SitePositionRecord[]>([])
  const [posForm, setPosForm] = useState({
    roleName: 'Static Guard',
    requiredCount: '1',
    shiftPattern: 'Day 08:00–20:00',
    requiredLicence: 'SIA Door Supervision',
    payRate: '12.50',
    billRate: '18.00',
  })
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    clientId: '',
    sin: '',
    siteGroup: '',
    name: '',
    address: '',
    postcode: '',
    contactName: '',
    contactPhone: '',
    defaultPay: '12.50',
    defaultBill: '18.00',
    instructions: '',
  })

  const viewMode =
    activeSubTab === 'TRASH'
      ? 'TRASH'
      : activeSubTab === 'DORMANT'
        ? 'DORMANT'
        : 'ACTIVE'

  const fetchSites = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ view: viewMode, search })
      const res = await fetch(`/api/sites?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setSites(data.sites || [])
      }
    } finally {
      setLoading(false)
    }
  }, [viewMode, search])

  useEffect(() => {
    fetch('/api/clients?view=ACTIVE')
      .then((r) => (r.ok ? r.json() : { clients: [] }))
      .then((d) => setClients(d.clients || []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (activeSubTab !== 'ADD') {
      fetchSites()
    }
  }, [activeSubTab, fetchSites])

  const resetForm = () => {
    setForm({
      clientId: clients[0]?.id || '',
      sin: '',
      siteGroup: '',
      name: '',
      address: '',
      postcode: '',
      contactName: '',
      contactPhone: '',
      defaultPay: '12.50',
      defaultBill: '18.00',
      instructions: '',
    })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      const res = await fetch('/api/sites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          defaultPay: parseFloat(form.defaultPay) || 12.5,
          defaultBill: parseFloat(form.defaultBill) || 18.0,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Failed to create site.' })
      } else {
        setNotice({ type: 'ok', text: `Site "${data.site.name}" created.` })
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
      const res = await fetch(`/api/sites/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          defaultPay: parseFloat(form.defaultPay) || 12.5,
          defaultBill: parseFloat(form.defaultBill) || 18.0,
        }),
      })
      if (res.ok) {
        setNotice({ type: 'ok', text: `Updated site "${form.name}".` })
        setEditing(null)
        fetchSites()
      }
    } finally {
      setSaving(false)
    }
  }

  const handleToggleDormant = async (site: SiteRecord) => {
    const nextStatus = site.status === 'Dormant' ? 'Active' : 'Dormant'
    const res = await fetch(`/api/sites/${site.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    })
    if (res.ok) {
      setNotice({ type: 'ok', text: `"${site.name}" marked ${nextStatus}.` })
      fetchSites()
    }
  }

  const handleDelete = async (site: SiteRecord) => {
    if (!confirm(`Move site "${site.name}" to trash?`)) return
    const res = await fetch(`/api/sites/${site.id}`, { method: 'DELETE' })
    if (res.ok) {
      setNotice({ type: 'ok', text: `"${site.name}" moved to trash.` })
      fetchSites()
    }
  }

  const handleRestore = async (site: SiteRecord) => {
    const res = await fetch(`/api/sites/${site.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restore: true }),
    })
    if (res.ok) {
      setNotice({ type: 'ok', text: `"${site.name}" restored.` })
      fetchSites()
    }
  }

  const openPositions = async (site: SiteRecord) => {
    setPositionsFor(site)
    setPositions([])
    setPosForm((p) => ({
      ...p,
      payRate: String(site.defaultPay),
      billRate: String(site.defaultBill),
    }))
    const res = await fetch(`/api/sites/${site.id}/positions`)
    if (res.ok) setPositions((await res.json()).positions || [])
  }

  const handleAddPosition = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!positionsFor) return
    const res = await fetch(`/api/sites/${positionsFor.id}/positions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...posForm,
        requiredCount: Number(posForm.requiredCount) || 1,
        payRate: Number(posForm.payRate) || 0,
        billRate: Number(posForm.billRate) || 0,
      }),
    })
    if (res.ok) {
      toast.success('Staffing position added.')
      openPositions(positionsFor)
      fetchSites()
    }
  }

  const handleDeletePosition = async (positionId: string) => {
    if (!positionsFor) return
    await fetch(`/api/sites/${positionsFor.id}/positions?positionId=${encodeURIComponent(positionId)}`, {
      method: 'DELETE',
    })
    toast.success('Position removed.')
    openPositions(positionsFor)
    fetchSites()
  }

  const openEdit = (site: SiteRecord) => {
    setEditing(site)
    setForm({
      clientId: site.clientId,
      sin: site.sin,
      siteGroup: site.siteGroup || '',
      name: site.name,
      address: site.address || '',
      postcode: site.postcode || '',
      contactName: site.contactName || '',
      contactPhone: site.contactPhone || '',
      defaultPay: String(site.defaultPay),
      defaultBill: String(site.defaultBill),
      instructions: site.instructions || '',
    })
  }

  if (activeSubTab === 'ADD') {
    return (
      <div className="max-w-3xl space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Add Security Site</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Assign a new operational site to an existing client account.
          </p>
        </div>

        {notice && (
          <div className={`p-3 rounded-lg text-xs flex items-center gap-2 ${notice.type === 'ok' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{notice.text}</span>
          </div>
        )}

        <form onSubmit={handleCreate} className="erp-card p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Client *</label>
              <select
                required
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                className="w-full h-9 px-3 text-sm bg-white border rounded-lg"
              >
                <option value="">Select client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Site Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Victoria Plaza North"
                className="w-full h-9 px-3 text-sm border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">SIN (auto if blank)</label>
              <input
                type="text"
                value={form.sin}
                onChange={(e) => setForm({ ...form, sin: e.target.value })}
                placeholder="e.g. 582"
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Site Group</label>
              <input
                type="text"
                value={form.siteGroup}
                onChange={(e) => setForm({ ...form, siteGroup: e.target.value })}
                placeholder="e.g. Retail / Housing"
                className="w-full h-9 px-3 text-sm border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Post Code</label>
              <input
                type="text"
                value={form.postcode}
                onChange={(e) => setForm({ ...form, postcode: e.target.value })}
                placeholder="E15 3DZ"
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Site Contact Phone</label>
              <input
                type="text"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                placeholder="0208 000 0000"
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Default Pay Rate (£/hr)</label>
              <input
                type="number"
                step="0.25"
                value={form.defaultPay}
                onChange={(e) => setForm({ ...form, defaultPay: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Default Bill Rate (£/hr)</label>
              <input
                type="number"
                step="0.25"
                value={form.defaultBill}
                onChange={(e) => setForm({ ...form, defaultBill: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Full site street address"
              className="w-full h-9 px-3 text-sm border rounded-lg"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Assignment Instructions</label>
            <textarea
              rows={3}
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
              placeholder="Check-call intervals, patrol instructions, keyholding notes..."
              className="w-full p-3 text-sm border rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => onSubTabChange('VIEW')} className="erp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="erp-btn-primary">
              {saving ? 'Saving...' : 'Save Site'}
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {viewMode === 'TRASH'
              ? 'Deleted Sites'
              : viewMode === 'DORMANT'
                ? 'Dormant Sites'
                : 'Active Security Sites'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {sites.length} site{sites.length === 1 ? '' : 's'} in local SQLite database
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SIN, site, client..."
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
            <Plus className="w-4 h-4" />
            Add Site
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
                <th className="py-3 px-4">SIN</th>
                <th className="py-3 px-4">Site Name</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Group</th>
                <th className="py-3 px-4">Post Code</th>
                <th className="py-3 px-4">Pay / Bill</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    Loading sites...
                  </td>
                </tr>
              ) : sites.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    <MapPin className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                    No sites found.
                  </td>
                </tr>
              ) : (
                sites.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{s.sin}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{s.name}</div>
                      {s.address && <div className="text-[11.5px] text-slate-400 truncate max-w-xs">{s.address}</div>}
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-medium">{s.client.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{s.siteGroup || '—'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{s.postcode || '—'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">
                      £{s.defaultPay.toFixed(2)} / £{s.defaultBill.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {viewMode === 'TRASH' ? (
                          <button onClick={() => handleRestore(s)} className="erp-btn-secondary py-1 px-2.5 text-xs">
                            <RotateCcw className="w-3.5 h-3.5" /> Restore
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => openPositions(s)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-teal-50 hover:border-teal-200 hover:text-teal-700 text-[11px] font-medium text-slate-600"
                              title="Staffing requirements matrix"
                            >
                              <Layers className="w-3.5 h-3.5" />
                              Positions ({s._count?.positions ?? 0})
                            </button>
                            <button onClick={() => openEdit(s)} className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100" title="Edit">
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleToggleDormant(s)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-amber-700 hover:bg-amber-50"
                              title={s.status === 'Dormant' ? 'Reactivate site' : 'Mark dormant'}
                            >
                              {s.status === 'Dormant' ? <PlayCircle className="w-4 h-4" /> : <PauseCircle className="w-4 h-4" />}
                            </button>
                            <button onClick={() => handleDelete(s)} className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50" title="Move to trash">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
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

      {/* EDIT MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleUpdate} className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Edit Site — SIN {editing.sin}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">Site Name</label>
                <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Post Code</label>
                <input type="text" value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Site Group</label>
                <input type="text" value={form.siteGroup} onChange={(e) => setForm({ ...form, siteGroup: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Pay Rate (£/hr)</label>
                <input type="number" step="0.25" value={form.defaultPay} onChange={(e) => setForm({ ...form, defaultPay: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Bill Rate (£/hr)</label>
                <input type="number" step="0.25" value={form.defaultBill} onChange={(e) => setForm({ ...form, defaultBill: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditing(null)} className="erp-btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="erp-btn-primary">{saving ? 'Saving...' : 'Save Changes'}</button>
            </div>
          </form>
        </div>
      )}
      {/* STAFFING REQUIREMENTS MATRIX MODAL */}
      {positionsFor && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-3xl p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Staffing Requirements Matrix — {positionsFor.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Total required headcount:{' '}
                  <strong className="font-mono text-teal-700">
                    {positions.reduce((sum, p) => sum + p.requiredCount, 0)} officer(s)
                  </strong>
                </p>
              </div>
              <button type="button" onClick={() => setPositionsFor(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddPosition} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 items-end">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-medium text-slate-600">Role / Position *</label>
                <input required value={posForm.roleName} onChange={(e) => setPosForm({ ...posForm, roleName: e.target.value })} className="w-full h-8 px-2.5 text-xs bg-white border rounded-md" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">Headcount</label>
                <input type="number" min="1" value={posForm.requiredCount} onChange={(e) => setPosForm({ ...posForm, requiredCount: e.target.value })} className="w-full h-8 px-2 text-xs font-mono bg-white border rounded-md" />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-medium text-slate-600">Shift Pattern</label>
                <input value={posForm.shiftPattern} onChange={(e) => setPosForm({ ...posForm, shiftPattern: e.target.value })} placeholder="Day 08:00–20:00" className="w-full h-8 px-2 text-xs bg-white border rounded-md" />
              </div>
              <button type="submit" className="erp-btn-primary h-8 text-xs">
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-medium text-slate-600">Required Licence</label>
                <input value={posForm.requiredLicence} onChange={(e) => setPosForm({ ...posForm, requiredLicence: e.target.value })} className="w-full h-8 px-2 text-xs bg-white border rounded-md" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">Pay £/hr</label>
                <input type="number" step="0.25" value={posForm.payRate} onChange={(e) => setPosForm({ ...posForm, payRate: e.target.value })} className="w-full h-8 px-2 text-xs font-mono bg-white border rounded-md" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">Bill £/hr</label>
                <input type="number" step="0.25" value={posForm.billRate} onChange={(e) => setPosForm({ ...posForm, billRate: e.target.value })} className="w-full h-8 px-2 text-xs font-mono bg-white border rounded-md" />
              </div>
            </form>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase text-slate-500">
                    <th className="py-2.5 px-3">Role / Position</th>
                    <th className="py-2.5 px-3 text-center">Qty</th>
                    <th className="py-2.5 px-3">Shift Pattern</th>
                    <th className="py-2.5 px-3">Required Licence</th>
                    <th className="py-2.5 px-3 text-right">Pay / Bill</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {positions.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-slate-400">No positions defined yet.</td></tr>
                  ) : (
                    positions.map((pos) => (
                      <tr key={pos.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{pos.roleName}</td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-teal-700">{pos.requiredCount}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">{pos.shiftPattern}</td>
                        <td className="py-2.5 px-3 text-slate-600">{pos.requiredLicence || '—'}</td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                          £{pos.payRate.toFixed(2)} / £{pos.billRate.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleDeletePosition(pos.id)} className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
