'use client'

import { useState, useEffect, useCallback } from 'react'
import { UserPlus, LogOut, Shield, Building2, CheckCircle2, AlertCircle, X } from 'lucide-react'

interface PermissionsModuleProps {
  activeSubTab: string
  onSubTabChange: (subTab: string) => void
}

interface AdminData {
  users: {
    id: string
    username: string
    email: string
    fullName: string
    role: string
    branch: string
    isActive: boolean
    lastLoginAt: string | null
  }[]
  roles: { id: string; name: string; description: string | null; permissions: string }[]
  branches: { id: string; name: string; code: string; address: string | null; phone: string | null }[]
  sessions: { id: string; ipAddress: string | null; createdAt: string; expiresAt: string; user: { username: string; fullName: string } }[]
}

const ASSIGNABLE_ROLES = ['ADMIN', 'STAFF', 'CLIENT', 'SUBCONTRACTOR']

export default function PermissionsModule({ activeSubTab }: PermissionsModuleProps) {
  const [data, setData] = useState<AdminData | null>(null)
  const [showAddUser, setShowAddUser] = useState(false)
  const [showAddBranch, setShowAddBranch] = useState(false)
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [form, setForm] = useState({ username: '', email: '', fullName: '', password: '', roleId: '', branchId: '' })
  const [branchForm, setBranchForm] = useState({ name: '', code: '', address: '', phone: '' })

  const load = useCallback(async () => {
    const res = await fetch('/api/admin')
    if (res.ok) {
      const json: AdminData = await res.json()
      setData(json)
      const assignable = json.roles.filter((r) => ASSIGNABLE_ROLES.includes(r.name))
      if (assignable.length > 0) {
        setForm((p) => ({
          ...p,
          roleId: assignable.some((r) => r.id === p.roleId) ? p.roleId : assignable[0].id,
          branchId: p.branchId || json.branches[0]?.id || '',
        }))
      }
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setNotice(null)
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CREATE_USER', ...form }),
    })
    const json = await res.json()
    if (!res.ok) {
      setNotice({ type: 'err', text: json.error || 'Failed to create user.' })
    } else {
      setNotice({ type: 'ok', text: `User "${form.username}" created.` })
      setShowAddUser(false)
      setForm((p) => ({ ...p, username: '', email: '', fullName: '', password: '' }))
      load()
    }
  }

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault()
    setNotice(null)
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CREATE_BRANCH', ...branchForm }),
    })
    const json = await res.json()
    if (!res.ok) {
      setNotice({ type: 'err', text: json.error || 'Failed to create branch.' })
    } else {
      setNotice({ type: 'ok', text: `Branch "${branchForm.name}" created.` })
      setShowAddBranch(false)
      setBranchForm({ name: '', code: '', address: '', phone: '' })
      load()
    }
  }

  const handleForceLogout = async (sessionId: string) => {
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'FORCE_LOGOUT', sessionId }),
    })
    setNotice({ type: 'ok', text: 'Session terminated.' })
    load()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {activeSubTab === 'BRANCH'
              ? 'Branches'
              : activeSubTab === 'GROUPS'
                ? 'Roles & Permission Groups'
                : activeSubTab === 'LOGGED_IN'
                  ? 'Active Sessions'
                  : 'User Accounts & RBAC'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Backend-enforced role permissions, local user accounts, and live session control
          </p>
        </div>

        {activeSubTab === 'USERS' && (
          <button onClick={() => setShowAddUser(true)} className="erp-btn-primary h-9">
            <UserPlus className="w-4 h-4" />
            New User
          </button>
        )}
        {activeSubTab === 'BRANCH' && (
          <button onClick={() => setShowAddBranch(true)} className="erp-btn-primary h-9">
            <Building2 className="w-4 h-4" />
            New Branch
          </button>
        )}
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

      {activeSubTab === 'BRANCH' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(data?.branches || []).map((b) => (
            <div key={b.id} className="erp-card p-5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-teal-700" />
                  <h3 className="text-sm font-semibold text-slate-900">{b.name}</h3>
                </div>
                <span className="font-mono text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded">{b.code}</span>
              </div>
              <p className="text-xs text-slate-500">{b.address || 'No address set'}</p>
              <p className="text-xs font-mono text-slate-600">{b.phone || '—'}</p>
            </div>
          ))}
        </div>
      )}

      {activeSubTab === 'GROUPS' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(data?.roles || []).map((r) => (
            <div key={r.id} className="erp-card p-5 space-y-2.5">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-semibold text-slate-900">{r.name}</h3>
              </div>
              <p className="text-xs text-slate-500">{r.description}</p>
              <div className="pt-2 border-t border-slate-100 text-[11px] font-mono text-slate-600 break-words">
                {r.permissions}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeSubTab === 'LOGGED_IN' && (
        <div className="erp-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">IP Address</th>
                <th className="py-3 px-4">Signed In</th>
                <th className="py-3 px-4">Expires</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {(data?.sessions || []).map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4 font-medium text-slate-900">
                    {s.user.fullName} <span className="text-xs text-slate-400">({s.user.username})</span>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{s.ipAddress || '127.0.0.1'}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500">{new Date(s.createdAt).toLocaleString()}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500">{new Date(s.expiresAt).toLocaleDateString()}</td>
                  <td className="py-3 px-4 text-right">
                    <button onClick={() => handleForceLogout(s.id)} className="erp-btn-secondary py-1 px-2.5 text-xs text-red-600">
                      <LogOut className="w-3.5 h-3.5" /> Force Logout
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!['BRANCH', 'GROUPS', 'LOGGED_IN'].includes(activeSubTab) && (
        <div className="erp-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Branch</th>
                <th className="py-3 px-4">Last Login</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {(data?.users || []).map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{u.fullName}</div>
                    <div className="text-xs font-mono text-slate-400">@{u.username}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{u.email}</td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-teal-800">{u.role}</td>
                  <td className="py-3 px-4 text-slate-600">{u.branch}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-500">
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="py-3 px-4">
                    <span className="erp-pill-active">{u.isActive ? 'Active' : 'Disabled'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* CREATE USER MODAL */}
      {showAddUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleCreateUser} className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Create Local User Account</h3>
              <button type="button" onClick={() => setShowAddUser(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <div className="space-y-3">
              <input type="text" required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              <input type="text" required placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              <input type="email" required placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              <input type="password" required placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              <select value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} className="w-full h-9 px-3 text-sm bg-white border rounded-lg">
                {(data?.roles || [])
                  .filter((r) => ASSIGNABLE_ROLES.includes(r.name))
                  .map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
              </select>
              <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="w-full h-9 px-3 text-sm bg-white border rounded-lg">
                {(data?.branches || []).map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowAddUser(false)} className="erp-btn-secondary">Cancel</button>
              <button type="submit" className="erp-btn-primary">Create User</button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE BRANCH MODAL */}
      {showAddBranch && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form onSubmit={handleCreateBranch} className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Create New Branch</h3>
              <button type="button" onClick={() => setShowAddBranch(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <div className="space-y-3">
              <input type="text" required placeholder="Branch Name (e.g. North Region)" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
              <input type="text" required placeholder="Short Code (e.g. NTH)" value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} className="w-full h-9 px-3 text-sm font-mono uppercase border rounded-lg" />
              <input type="text" placeholder="Phone" value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
              <input type="text" placeholder="Address" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} className="w-full h-9 px-3 text-sm border rounded-lg" />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setShowAddBranch(false)} className="erp-btn-secondary">Cancel</button>
              <button type="submit" className="erp-btn-primary">Create Branch</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
