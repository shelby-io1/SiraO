'use client'

import { useState, useMemo, useEffect } from 'react'
import { X, Plus, Filter, Copy } from 'lucide-react'

export type RosterKind = 'CLIENT' | 'STAFF' | 'SUB'

export interface BranchOption {
  id: string
  name: string
  code: string
}

export interface GuardGroupOption {
  id: string
  name: string
}

export interface RosterSiteOption {
  id: string
  sin: string
  name: string
  siteGroup?: string | null
  branchId?: string
  client: { id: string; name: string }
}

export interface RosterEmployeeOption {
  id: string
  pin: string
  forename: string
  surname: string
  branchId?: string
  guardGroupId?: string | null
  guardGroup?: { id: string; name: string } | null
}

export interface RosterSubStaffOption {
  id: string
  forename: string
  surname: string
  subcontractor: { id: string; companyName: string }
}

export interface RosterFiltersState {
  branchId: string
  clientId: string
  siteGroup: string
  siteIds: string[]
  dutyType: string
  weekDate: string
  selectedDateOnly: boolean
  status: string
  employeesDiary: boolean
  searchAllEmployees: boolean
  guardGroupId: string
  employeeId: string
  subcontractorId: string
  subcontractorEmployeeId: string
}

export const DUTY_TYPE_OPTIONS = [
  'Static Guarding',
  'Door Supervision',
  'Mobile Patrol',
  'CCTV / Control Room',
  'Keyholding & Alarm Response',
  'Concierge',
  'Event Security',
]

export const SHIFT_STATUS_OPTIONS = [
  { value: 'ALL', label: 'All Shifts' },
  { value: 'Confirmed', label: 'Confirmed Shifts' },
  { value: 'Unconfirmed', label: 'Unconfirmed Shifts' },
  { value: 'Completed', label: 'Completed Shifts' },
  { value: 'Cancelled', label: 'Cancelled Shifts' },
  { value: 'UNASSIGNED', label: 'Open / Unassigned Shifts' },
]

export const CUSTOMISE_COPY_OPTIONS = [
  { value: 'AS_IS', label: 'Copy all shifts as it is' },
  { value: 'UNCONFIRMED', label: 'Copy all shifts as Unconfirmed' },
  { value: 'UNASSIGNED', label: 'Copy as Open / Unassigned shifts' },
  { value: 'CONFIRMED_ONLY', label: 'Copy Confirmed shifts only' },
]

function getMondayIso(iso: string): string {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00.000Z`)
  if (Number.isNaN(d.getTime())) return iso
  const day = d.getUTCDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setUTCDate(d.getUTCDate() + diff)
  return d.toISOString().slice(0, 10)
}

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00.000Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function fmtShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00.000Z`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// =============================================================================
// FILTER ROSTER MODAL (Client / Staff / Subcontractor)
// =============================================================================
interface RosterFilterModalProps {
  open: boolean
  rosterKind: RosterKind
  branches: BranchOption[]
  guardGroups: GuardGroupOption[]
  sites: RosterSiteOption[]
  employees: RosterEmployeeOption[]
  subStaff: RosterSubStaffOption[]
  initialFilters: RosterFiltersState
  onApply: (next: RosterFiltersState) => void
  onReset: () => void
  onClose: () => void
}

export function RosterFilterModal({
  open,
  rosterKind,
  branches,
  guardGroups,
  sites,
  employees,
  subStaff,
  initialFilters,
  onApply,
  onReset,
  onClose,
}: RosterFilterModalProps) {
  const [draft, setDraft] = useState<RosterFiltersState>(initialFilters)
  const [pendingSiteId, setPendingSiteId] = useState('')

  useEffect(() => {
    if (open) {
      setDraft(initialFilters)
      setPendingSiteId('')
    }
  }, [open, initialFilters])

  const clients = useMemo(() => {
    const filtered = draft.branchId === 'ALL' ? sites : sites.filter((s) => !s.branchId || s.branchId === draft.branchId)
    return Array.from(new Map(filtered.map((s) => [s.client.id, s.client])).values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    )
  }, [sites, draft.branchId])

  const siteGroups = useMemo(() => {
    const set = new Set<string>()
    for (const s of sites) {
      if (draft.branchId !== 'ALL' && s.branchId && s.branchId !== draft.branchId) continue
      if (draft.clientId !== 'ALL' && s.client.id !== draft.clientId) continue
      if (s.siteGroup && s.siteGroup.trim()) set.add(s.siteGroup.trim())
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [sites, draft.branchId, draft.clientId])

  const filteredSites = useMemo(() => {
    return sites.filter((s) => {
      if (draft.branchId !== 'ALL' && s.branchId && s.branchId !== draft.branchId) return false
      if (draft.clientId !== 'ALL' && s.client.id !== draft.clientId) return false
      if (draft.siteGroup !== 'ALL' && (s.siteGroup || '') !== draft.siteGroup) return false
      return true
    })
  }, [sites, draft.branchId, draft.clientId, draft.siteGroup])

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (draft.branchId !== 'ALL' && e.branchId && e.branchId !== draft.branchId) return false
      if (draft.guardGroupId !== 'ALL' && (e.guardGroupId || e.guardGroup?.id || '') !== draft.guardGroupId) return false
      return true
    })
  }, [employees, draft.branchId, draft.guardGroupId])

  const subcontractors = useMemo(() => {
    return Array.from(new Map(subStaff.map((m) => [m.subcontractor.id, m.subcontractor])).values()).sort((a, b) =>
      a.companyName.localeCompare(b.companyName)
    )
  }, [subStaff])

  const filteredSubStaff = useMemo(() => {
    return subStaff.filter((m) => {
      if (draft.subcontractorId !== 'ALL' && m.subcontractor.id !== draft.subcontractorId) return false
      return true
    })
  }, [subStaff, draft.subcontractorId])

  if (!open) return null

  const title =
    rosterKind === 'CLIENT'
      ? 'FILTER CLIENT ROSTER'
      : rosterKind === 'STAFF'
        ? 'FILTER STAFF ROSTER'
        : 'FILTER SUBCONTRACTOR ROSTER'

  const addSelectedSite = () => {
    if (!pendingSiteId) return
    if (!draft.siteIds.includes(pendingSiteId)) {
      setDraft((prev) => ({ ...prev, siteIds: [...prev.siteIds, pendingSiteId] }))
    }
    setPendingSiteId('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const finalSiteIds =
      pendingSiteId && !draft.siteIds.includes(pendingSiteId)
        ? [...draft.siteIds, pendingSiteId]
        : draft.siteIds
    onApply({ ...draft, siteIds: finalSiteIds })
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden erp-popover-enter">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-teal-600" />
            <h2 className="text-[15px] font-semibold tracking-wide text-slate-800">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-5 space-y-4 max-h-[72vh] overflow-y-auto text-sm">
            {/* Branches (Shared across all roster kinds) */}
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
              <label className="text-xs font-semibold text-slate-600 sm:text-right">Branches</label>
              <select
                value={draft.branchId}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    branchId: e.target.value,
                    clientId: 'ALL',
                    siteGroup: 'ALL',
                    siteIds: [],
                    employeeId: 'ALL',
                  }))
                }
                className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="ALL">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* CLIENT ROSTER FIELDS */}
            {rosterKind === 'CLIENT' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Client Name</label>
                  <select
                    value={draft.clientId}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        clientId: e.target.value,
                        siteGroup: 'ALL',
                        siteIds: [],
                      }))
                    }
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Clients</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Site Group</label>
                  <select
                    value={draft.siteGroup}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        siteGroup: e.target.value,
                        siteIds: [],
                      }))
                    }
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Site Groups</option>
                    {siteGroups.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-start gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right sm:pt-2.5">
                    Site Name
                  </label>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <select
                        value={pendingSiteId}
                        onChange={(e) => setPendingSiteId(e.target.value)}
                        className="flex-1 h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="">Select Site (All Sites)</option>
                        {filteredSites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.sin})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={addSelectedSite}
                        disabled={!pendingSiteId}
                        title="Add site to filter list"
                        className="h-10 w-10 shrink-0 rounded-lg bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white flex items-center justify-center shadow-xs"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    {draft.siteIds.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {draft.siteIds.map((id) => {
                          const site = sites.find((s) => s.id === id)
                          return (
                            <span
                              key={id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-medium"
                            >
                              {site ? site.name : id}
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    siteIds: prev.siteIds.filter((x) => x !== id),
                                  }))
                                }
                                className="text-teal-600 hover:text-red-600"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Duty Type</label>
                  <select
                    value={draft.dutyType}
                    onChange={(e) => setDraft((prev) => ({ ...prev, dutyType: e.target.value }))}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Duty Types</option>
                    {DUTY_TYPE_OPTIONS.map((dt) => (
                      <option key={dt} value={dt}>
                        {dt}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* STAFF ROSTER FIELDS */}
            {rosterKind === 'STAFF' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <span />
                  <div className="space-y-2.5">
                    <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={draft.employeesDiary}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, employeesDiary: e.target.checked }))
                        }
                        className="w-4 h-4 rounded border-slate-300 text-teal-600"
                      />
                      <span>Employees Diary</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={draft.searchAllEmployees}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, searchAllEmployees: e.target.checked }))
                        }
                        className="w-4 h-4 rounded border-slate-300 text-teal-600"
                      />
                      <span>Search All Employees.</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Guard Group</label>
                  <select
                    value={draft.guardGroupId}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        guardGroupId: e.target.value,
                        employeeId: 'ALL',
                      }))
                    }
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Guard Groups</option>
                    {guardGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Employees</label>
                  <select
                    value={draft.employeeId}
                    onChange={(e) => setDraft((prev) => ({ ...prev, employeeId: e.target.value }))}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Employees</option>
                    {filteredEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.forename} {emp.surname} (PIN {emp.pin})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* SUBCONTRACTOR ROSTER FIELDS */}
            {rosterKind === 'SUB' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <span />
                  <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={draft.searchAllEmployees}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, searchAllEmployees: e.target.checked }))
                      }
                      className="w-4 h-4 rounded border-slate-300 text-teal-600"
                    />
                    <span>Search All Subcontractor Staff.</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">
                    Subcontractor Group
                  </label>
                  <select
                    value={draft.subcontractorId}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        subcontractorId: e.target.value,
                        subcontractorEmployeeId: 'ALL',
                      }))
                    }
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Subcontractors</option>
                    {subcontractors.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.companyName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">
                    Subcontractor Staff
                  </label>
                  <select
                    value={draft.subcontractorEmployeeId}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, subcontractorEmployeeId: e.target.value }))
                    }
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Subcontractor Staff</option>
                    {filteredSubStaff.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.forename} {m.surname} ({m.subcontractor.companyName})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Week Date Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
              <label className="text-xs font-semibold text-slate-600 sm:text-right">Week</label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="date"
                  value={draft.weekDate}
                  onChange={(e) => setDraft((prev) => ({ ...prev, weekDate: e.target.value }))}
                  className="flex-1 min-w-[180px] h-10 px-3 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
                {rosterKind === 'CLIENT' && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-red-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={draft.selectedDateOnly}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, selectedDateOnly: e.target.checked }))
                      }
                      className="w-4 h-4 rounded border-slate-300 text-red-600"
                    />
                    Search selected date only
                  </label>
                )}
              </div>
            </div>

            {/* Shift Status */}
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
              <label className="text-xs font-semibold text-slate-600 sm:text-right">Shift Status</label>
              <select
                value={draft.status}
                onChange={(e) => setDraft((prev) => ({ ...prev, status: e.target.value }))}
                className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
              >
                {SHIFT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {rosterKind === 'CLIENT' && (
              <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                <span />
                <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={!draft.searchAllEmployees}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, searchAllEmployees: !e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-teal-600"
                  />
                  <span>With Shifts Only</span>
                </label>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-2 px-6 py-4 bg-slate-50/70 border-t border-slate-200">
            <button
              type="button"
              onClick={onReset}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 px-2 py-1.5 rounded-md hover:bg-slate-200/60"
            >
              Reset Filters
            </button>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="h-9 px-5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold tracking-wide uppercase shadow-xs"
              >
                {rosterKind === 'CLIENT' ? 'FILTER' : 'SEARCH'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold tracking-wide uppercase shadow-xs"
              >
                CLOSE
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

// =============================================================================
// COPY ROSTER MODAL (Client / Staff / Subcontractor)
// =============================================================================
interface RosterCopyModalProps {
  open: boolean
  rosterKind: RosterKind
  sourceWeekStart: string
  branches: BranchOption[]
  guardGroups: GuardGroupOption[]
  sites: RosterSiteOption[]
  employees: RosterEmployeeOption[]
  subStaff: RosterSubStaffOption[]
  onCopied: (result: { createdCount: number; skippedCount: number; targetWeekStart: string }) => void
  onClose: () => void
}

export function RosterCopyModal({
  open,
  rosterKind,
  sourceWeekStart,
  branches,
  guardGroups,
  sites,
  employees,
  subStaff,
  onCopied,
  onClose,
}: RosterCopyModalProps) {
  const defaultTargetWeek = useMemo(() => addDaysIso(getMondayIso(sourceWeekStart), 7), [sourceWeekStart])

  const [branchId, setBranchId] = useState('ALL')
  const [clientId, setClientId] = useState('ALL')
  const [siteGroup, setSiteGroup] = useState('ALL')
  const [siteId, setSiteId] = useState('ALL')
  const [guardGroupId, setGuardGroupId] = useState('ALL')
  const [employeeId, setEmployeeId] = useState('ALL')
  const [subcontractorId, setSubcontractorId] = useState('ALL')
  const [subcontractorEmployeeId, setSubcontractorEmployeeId] = useState('ALL')
  const [targetWeekDate, setTargetWeekDate] = useState(defaultTargetWeek)
  const [customiseCopy, setCustomiseCopy] = useState('AS_IS')
  const [copying, setCopying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setBranchId('ALL')
      setClientId('ALL')
      setSiteGroup('ALL')
      setSiteId('ALL')
      setGuardGroupId('ALL')
      setEmployeeId('ALL')
      setSubcontractorId('ALL')
      setSubcontractorEmployeeId('ALL')
      setTargetWeekDate(addDaysIso(getMondayIso(sourceWeekStart), 7))
      setCustomiseCopy('AS_IS')
      setError(null)
    }
  }, [open, sourceWeekStart])

  const clients = useMemo(() => {
    const filtered = branchId === 'ALL' ? sites : sites.filter((s) => !s.branchId || s.branchId === branchId)
    return Array.from(new Map(filtered.map((s) => [s.client.id, s.client])).values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    )
  }, [sites, branchId])

  const siteGroups = useMemo(() => {
    const set = new Set<string>()
    for (const s of sites) {
      if (branchId !== 'ALL' && s.branchId && s.branchId !== branchId) continue
      if (clientId !== 'ALL' && s.client.id !== clientId) continue
      if (s.siteGroup && s.siteGroup.trim()) set.add(s.siteGroup.trim())
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [sites, branchId, clientId])

  const filteredSites = useMemo(() => {
    return sites.filter((s) => {
      if (branchId !== 'ALL' && s.branchId && s.branchId !== branchId) return false
      if (clientId !== 'ALL' && s.client.id !== clientId) return false
      if (siteGroup !== 'ALL' && (s.siteGroup || '') !== siteGroup) return false
      return true
    })
  }, [sites, branchId, clientId, siteGroup])

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (branchId !== 'ALL' && e.branchId && e.branchId !== branchId) return false
      if (guardGroupId !== 'ALL' && (e.guardGroupId || e.guardGroup?.id || '') !== guardGroupId) return false
      return true
    })
  }, [employees, branchId, guardGroupId])

  const subcontractors = useMemo(() => {
    return Array.from(new Map(subStaff.map((m) => [m.subcontractor.id, m.subcontractor])).values()).sort((a, b) =>
      a.companyName.localeCompare(b.companyName)
    )
  }, [subStaff])

  const filteredSubStaff = useMemo(() => {
    return subStaff.filter((m) => {
      if (subcontractorId !== 'ALL' && m.subcontractor.id !== subcontractorId) return false
      return true
    })
  }, [subStaff, subcontractorId])

  if (!open) return null

  const title =
    rosterKind === 'CLIENT'
      ? 'COPY CLIENT ROSTER'
      : rosterKind === 'STAFF'
        ? 'COPY STAFF ROSTER'
        : 'COPY SUBCONTRACTOR ROSTER'

  const srcMon = getMondayIso(sourceWeekStart)
  const tgtMon = getMondayIso(targetWeekDate)

  const handleCopy = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!targetWeekDate) {
      setError('Please select a target week to copy into.')
      return
    }
    setCopying(true)
    try {
      const res = await fetch('/api/shifts/copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: rosterKind,
          sourceWeekStart: srcMon,
          targetWeekStart: tgtMon,
          branchId,
          clientId,
          siteGroup,
          siteId,
          guardGroupId,
          employeeId,
          subcontractorId,
          subcontractorEmployeeId,
          customiseCopy,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to copy roster.')
      } else {
        onCopied({
          createdCount: data.createdCount,
          skippedCount: data.skippedCount,
          targetWeekStart: data.targetWeekStart,
        })
      }
    } catch {
      setError('Network error while copying roster.')
    } finally {
      setCopying(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden erp-popover-enter">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Copy className="w-4 h-4 text-teal-600" />
            <h2 className="text-[15px] font-semibold tracking-wide text-slate-800">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCopy}>
          <div className="px-6 py-5 space-y-4 max-h-[72vh] overflow-y-auto text-sm">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {error}
              </div>
            )}

            <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <span>
                Source Week:{' '}
                <strong className="text-slate-900 font-mono">
                  {fmtShortDate(srcMon)} – {fmtShortDate(addDaysIso(srcMon, 6))}
                </strong>
              </span>
              {tgtMon && (
                <span>
                  Target Week:{' '}
                  <strong className="text-teal-700 font-mono">
                    {fmtShortDate(tgtMon)} – {fmtShortDate(addDaysIso(tgtMon, 6))}
                  </strong>
                </span>
              )}
            </div>

            {/* Branches */}
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
              <label className="text-xs font-semibold text-slate-600 sm:text-right">Branches</label>
              <select
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value)
                  setClientId('ALL')
                  setSiteGroup('ALL')
                  setSiteId('ALL')
                  setEmployeeId('ALL')
                }}
                className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="ALL">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            {/* CLIENT COPY FIELDS */}
            {rosterKind === 'CLIENT' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Client Name</label>
                  <select
                    value={clientId}
                    onChange={(e) => {
                      setClientId(e.target.value)
                      setSiteGroup('ALL')
                      setSiteId('ALL')
                    }}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Clients</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Site Group</label>
                  <select
                    value={siteGroup}
                    onChange={(e) => {
                      setSiteGroup(e.target.value)
                      setSiteId('ALL')
                    }}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Site Groups</option>
                    {siteGroups.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Site Name</label>
                  <select
                    value={siteId}
                    onChange={(e) => setSiteId(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Sites</option>
                    {filteredSites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.sin})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* STAFF COPY FIELDS */}
            {rosterKind === 'STAFF' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Guard Group</label>
                  <select
                    value={guardGroupId}
                    onChange={(e) => {
                      setGuardGroupId(e.target.value)
                      setEmployeeId('ALL')
                    }}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Guard Groups</option>
                    {guardGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">Employees</label>
                  <select
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Employees</option>
                    {filteredEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.forename} {emp.surname} (PIN {emp.pin})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* SUBCONTRACTOR COPY FIELDS */}
            {rosterKind === 'SUB' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">
                    Subcontractor Group
                  </label>
                  <select
                    value={subcontractorId}
                    onChange={(e) => {
                      setSubcontractorId(e.target.value)
                      setSubcontractorEmployeeId('ALL')
                    }}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Subcontractors</option>
                    {subcontractors.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.companyName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
                  <label className="text-xs font-semibold text-slate-600 sm:text-right">
                    Subcontractor Staff
                  </label>
                  <select
                    value={subcontractorEmployeeId}
                    onChange={(e) => setSubcontractorEmployeeId(e.target.value)}
                    className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ALL">All Subcontractor Staff</option>
                    {filteredSubStaff.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.forename} {m.surname} ({m.subcontractor.companyName})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {/* Copy into the week */}
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
              <label className="text-xs font-semibold text-slate-600 sm:text-right">
                Copy into the week
              </label>
              <input
                type="date"
                required
                value={targetWeekDate}
                onChange={(e) => setTargetWeekDate(e.target.value)}
                className="w-full h-10 px-3 text-xs font-mono bg-white border border-slate-300 rounded-lg"
              />
            </div>

            {/* Customise Copy */}
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] items-center gap-2 sm:gap-4">
              <label className="text-xs font-semibold text-slate-600 sm:text-right">
                Customise Copy
              </label>
              <select
                value={customiseCopy}
                onChange={(e) => setCustomiseCopy(e.target.value)}
                className="w-full h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg"
              >
                {CUSTOMISE_COPY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 px-6 py-4 bg-slate-50/70 border-t border-slate-200">
            <button
              type="submit"
              disabled={copying}
              className="h-9 px-5 rounded-lg bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold tracking-wide uppercase shadow-xs"
            >
              {copying ? 'COPYING...' : 'COPY'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold tracking-wide uppercase shadow-xs"
            >
              CLOSE
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
