'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Building2,
  Plus,
  Search,
  Edit3,
  Trash2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'

interface ClientsModuleProps {
  activeSubTab: string
  onSubTabChange: (subTab: string) => void
}

interface ClientContactRecord {
  id: string
  name: string
  role: string
  phone: string | null
  email: string | null
  isPrimary: boolean
  notes: string | null
}

interface ClientRecord {
  id: string
  code: string
  name: string
  contactName: string | null
  phone: string | null
  email: string | null
  billingEmail: string | null
  address: string | null
  notes: string | null
  status: string
  _count?: { sites: number; contacts?: number }
}

export default function ClientsModule({ activeSubTab, onSubTabChange }: ClientsModuleProps) {
  const [clients, setClients] = useState<ClientRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Add / Edit form state
  const [editing, setEditing] = useState<ClientRecord | null>(null)
  const [contactsFor, setContactsFor] = useState<ClientRecord | null>(null)
  const [contacts, setContacts] = useState<ClientContactRecord[]>([])
  const [contactForm, setContactForm] = useState({
    name: '',
    role: 'Operations',
    phone: '',
    email: '',
    isPrimary: false,
  })
  const [form, setForm] = useState({
    code: '',
    name: '',
    contactName: '',
    phone: '',
    email: '',
    billingEmail: '',
    address: '',
    notes: '',
  })
  const [saving, setSaving] = useState(false)

  const viewMode = activeSubTab === 'TRASH' ? 'TRASH' : 'ACTIVE'

  const fetchClients = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ view: viewMode, search })
      const res = await fetch(`/api/clients?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setClients(data.clients || [])
      }
    } finally {
      setLoading(false)
    }
  }, [viewMode, search])

  useEffect(() => {
    if (activeSubTab !== 'ADD') {
      fetchClients()
    }
  }, [activeSubTab, fetchClients])

  const resetForm = () => {
    setForm({
      code: '',
      name: '',
      contactName: '',
      phone: '',
      email: '',
      billingEmail: '',
      address: '',
      notes: '',
    })
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Failed to create client.' })
      } else {
        setNotice({ type: 'ok', text: `Client "${data.client.name}" saved to local database.` })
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
      const res = await fetch(`/api/clients/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (res.ok) {
        setNotice({ type: 'ok', text: `Updated "${form.name}".` })
        setEditing(null)
        fetchClients()
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (client: ClientRecord) => {
    if (!confirm(`Move "${client.name}" to trash?`)) return
    const res = await fetch(`/api/clients/${client.id}`, { method: 'DELETE' })
    if (res.ok) {
      setNotice({ type: 'ok', text: `"${client.name}" moved to trash.` })
      fetchClients()
    }
  }

  const handleRestore = async (client: ClientRecord) => {
    const res = await fetch(`/api/clients/${client.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restore: true }),
    })
    if (res.ok) {
      setNotice({ type: 'ok', text: `"${client.name}" restored.` })
      fetchClients()
    }
  }

  const openContacts = async (client: ClientRecord) => {
    setContactsFor(client)
    setContacts([])
    const res = await fetch(`/api/clients/${client.id}/contacts`)
    if (res.ok) setContacts((await res.json()).contacts || [])
  }

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!contactsFor) return
    const res = await fetch(`/api/clients/${contactsFor.id}/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(contactForm),
    })
    if (res.ok) {
      toast.success('Contact added to directory.')
      setContactForm({ name: '', role: 'Operations', phone: '', email: '', isPrimary: false })
      openContacts(contactsFor)
      fetchClients()
    }
  }

  const handleSetPrimaryContact = async (contactId: string) => {
    if (!contactsFor) return
    await fetch(`/api/clients/${contactsFor.id}/contacts`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contactId, isPrimary: true }),
    })
    openContacts(contactsFor)
  }

  const handleDeleteContact = async (contactId: string) => {
    if (!contactsFor) return
    await fetch(`/api/clients/${contactsFor.id}/contacts?contactId=${encodeURIComponent(contactId)}`, {
      method: 'DELETE',
    })
    toast.success('Contact removed.')
    openContacts(contactsFor)
    fetchClients()
  }

  const openEdit = (client: ClientRecord) => {
    setEditing(client)
    setForm({
      code: client.code,
      name: client.name,
      contactName: client.contactName || '',
      phone: client.phone || '',
      email: client.email || '',
      billingEmail: client.billingEmail || '',
      address: client.address || '',
      notes: client.notes || '',
    })
  }

  if (activeSubTab === 'ADD') {
    return (
      <div className="max-w-3xl space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Add New Client</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Register a client organization in the local SQLite database.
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
              <label className="text-xs font-medium text-slate-700">Client Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Apex Facilities Ltd"
                className="w-full h-9 px-3 text-sm border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Client Code (auto if blank)</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="e.g. CL-104"
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Primary Contact</label>
              <input
                type="text"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                placeholder="Contact person name"
                className="w-full h-9 px-3 text-sm border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0208 514 2444"
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Operations Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="ops@client.co.uk"
                className="w-full h-9 px-3 text-sm border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Billing Email</label>
              <input
                type="email"
                value={form.billingEmail}
                onChange={(e) => setForm({ ...form, billingEmail: e.target.value })}
                placeholder="accounts@client.co.uk"
                className="w-full h-9 px-3 text-sm border rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Full registered business address"
              className="w-full h-9 px-3 text-sm border rounded-lg"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Notes</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Contract notes, billing terms, escalation instructions..."
              className="w-full p-3 text-sm border rounded-lg"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onSubTabChange('VIEW')}
              className="erp-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="erp-btn-primary">
              {saving ? 'Saving...' : 'Save Client'}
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
            {viewMode === 'TRASH' ? 'Deleted Clients' : 'Client Directory'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {clients.length} client{clients.length === 1 ? '' : 's'} in local SQLite database
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clients..."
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
            Add Client
          </button>
        </div>
      </div>

      {notice && (
        <div className={`p-3 rounded-lg text-xs flex items-center justify-between ${notice.type === 'ok' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          <div className="flex items-center gap-2">
            {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span>{notice.text}</span>
          </div>
          <button onClick={() => setNotice(null)} className="text-current opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Client Name</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Sites</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                    Loading clients from local database...
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    <Building2 className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                    No clients found.
                  </td>
                </tr>
              ) : (
                clients.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{c.code}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{c.name}</div>
                      {c.address && (
                        <div className="text-[11.5px] text-slate-400 truncate max-w-xs">{c.address}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{c.phone || '—'}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{c.email || '—'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{c._count?.sites ?? 0}</td>
                    <td className="py-3 px-4">
                      <span className="erp-pill-active">{c.status}</span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {viewMode === 'TRASH' ? (
                          <button
                            onClick={() => handleRestore(c)}
                            className="erp-btn-secondary py-1 px-2.5 text-xs"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => openContacts(c)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-teal-50 hover:border-teal-200 hover:text-teal-700 text-[11px] font-medium text-slate-600"
                              title="Manage client contact directory"
                            >
                              <Users className="w-3.5 h-3.5" />
                              Contacts ({c._count?.contacts ?? 0})
                            </button>
                            <button
                              onClick={() => openEdit(c)}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                              title="Edit client"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(c)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                              title="Move to trash"
                            >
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
              <h3 className="text-sm font-semibold text-slate-900">Edit Client — {editing.code}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">Client Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-9 px-3 text-sm border rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Phone</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full h-9 px-3 text-sm border rounded-lg"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium text-slate-700">Address</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full h-9 px-3 text-sm border rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditing(null)} className="erp-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="erp-btn-primary">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* CLIENT CONTACT DIRECTORY MODAL */}
      {contactsFor && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl p-6 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Contact Directory — {contactsFor.name}</h3>
                <p className="text-[11px] text-slate-500">Manage multiple operations, billing, and emergency contacts</p>
              </div>
              <button type="button" onClick={() => setContactsFor(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddContact} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 items-end">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">Name *</label>
                <input required value={contactForm.name} onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })} className="w-full h-8 px-2.5 text-xs bg-white border rounded-md" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">Role</label>
                <select value={contactForm.role} onChange={(e) => setContactForm({ ...contactForm, role: e.target.value })} className="w-full h-8 px-2 text-xs bg-white border rounded-md">
                  <option>Operations</option>
                  <option>Billing</option>
                  <option>Site Manager</option>
                  <option>Emergency</option>
                  <option>Director</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">Phone / Email</label>
                <div className="flex gap-1">
                  <input placeholder="Phone" value={contactForm.phone} onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })} className="w-1/2 h-8 px-2 text-[11px] font-mono bg-white border rounded-md" />
                  <input type="email" placeholder="Email" value={contactForm.email} onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })} className="w-1/2 h-8 px-2 text-[11px] bg-white border rounded-md" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                  <input type="checkbox" checked={contactForm.isPrimary} onChange={(e) => setContactForm({ ...contactForm, isPrimary: e.target.checked })} />
                  Primary
                </label>
                <button type="submit" className="erp-btn-primary h-8 text-xs flex-1">
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {contacts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">No extra contacts added yet.</div>
              ) : (
                contacts.map((ct) => (
                  <div key={ct.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{ct.name}</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">{ct.role}</span>
                        {ct.isPrimary && <span className="erp-pill-active text-[10px] py-0">Primary</span>}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {ct.phone || '—'} {ct.email ? `· ${ct.email}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!ct.isPrimary && (
                        <button type="button" onClick={() => handleSetPrimaryContact(ct.id)} className="erp-btn-secondary py-1 px-2 text-[11px]">
                          Make Primary
                        </button>
                      )}
                      <button type="button" onClick={() => handleDeleteContact(ct.id)} className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
