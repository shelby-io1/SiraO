'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CalendarDays,
  Plus,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RefreshCw,
  Clock,
  X,
  Check,
  Printer,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Filter,
  Copy,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  RosterFilterModal,
  RosterCopyModal,
  type BranchOption,
  type GuardGroupOption,
  type RosterFiltersState,
  type RosterKind,
} from './RosterModals'

interface RosterModuleProps {
  activeSubTab: string
  onSubTabChange: (subTab: string) => void
}

interface SiteOption {
  id: string
  sin: string
  name: string
  siteGroup?: string | null
  branchId?: string
  address: string | null
  postcode: string | null
  instructions: string | null
  defaultPay: number
  defaultBill: number
  client: { id: string; name: string }
}

interface EmployeeOption {
  id: string
  pin: string
  forename: string
  surname: string
  payRate: number
  branchId?: string
  guardGroupId?: string | null
  guardGroup?: { id: string; name: string } | null
}

interface SubStaffOption {
  id: string
  forename: string
  surname: string
  approved: boolean
  subcontractor: { id: string; companyName: string }
}

interface ShiftRecord {
  id: string
  shiftDate: string
  startTime: string
  endTime: string
  hours: number
  dutyType: string
  payableAmount: number
  payableExpenses: number
  billableAmount: number
  billableExpenses: number
  penaltyDeduction: number
  status: string
  isUnpaid: boolean
  isTraining: boolean
  client: { id: string; name: string }
  site: { id: string; name: string; sin: string; postcode: string | null; address?: string | null; instructions?: string | null }
  employee: { id: string; pin: string; forename: string; surname: string } | null
  subcontractorEmployee?: { id: string; forename: string; surname: string; subcontractor: { companyName: string } } | null
}

export default function RosterModule({ activeSubTab, onSubTabChange }: RosterModuleProps) {
  const [shifts, setShifts] = useState<ShiftRecord[]>([])
  const [sites, setSites] = useState<SiteOption[]>([])
  const [employees, setEmployees] = useState<EmployeeOption[]>([])
  const [subStaff, setSubStaff] = useState<SubStaffOption[]>([])
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [guardGroups, setGuardGroups] = useState<GuardGroupOption[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectedSiteCardId, setSelectedSiteCardId] = useState('')
  const [filterModalOpen, setFilterModalOpen] = useState(false)
  const [copyModalOpen, setCopyModalOpen] = useState(false)
  const [shiftMode, setShiftMode] = useState<'SAME' | 'DIFFERENT'>('SAME')
  const [templateRows, setTemplateRows] = useState<
    {
      key: string
      siteId: string
      employeeId: string
      shiftDate: string
      startTime: string
      endTime: string
      dutyType: string
      payableAmount: string
      billableAmount: string
      status: string
    }[]
  >([])

  // Week & Filters
  const getMondayIso = (refDate: Date) => {
    const d = new Date(refDate)
    const day = d.getUTCDay()
    const diff = day === 0 ? -6 : 1 - day
    d.setUTCDate(d.getUTCDate() + diff)
    return d.toISOString().slice(0, 10)
  }

  const today = new Date().toISOString().slice(0, 10)
  const initialMonday = getMondayIso(new Date())
  const addDaysIso = (iso: string, days: number) => {
    const d = new Date(`${iso}T00:00:00.000Z`)
    d.setUTCDate(d.getUTCDate() + days)
    return d.toISOString().slice(0, 10)
  }

  const [dateFrom, setDateFrom] = useState(initialMonday)
  const [dateTo, setDateTo] = useState(addDaysIso(initialMonday, 6))
  const [filterBranch, setFilterBranch] = useState('ALL')
  const [filterClient, setFilterClient] = useState('ALL')
  const [filterSiteGroup, setFilterSiteGroup] = useState('ALL')
  const [filterSiteIds, setFilterSiteIds] = useState<string[]>([])
  const [filterDutyType, setFilterDutyType] = useState('ALL')
  const [filterStatus, setFilterStatus] = useState('ALL')
  const [filterGuardGroup, setFilterGuardGroup] = useState('ALL')
  const [filterEmployee, setFilterEmployee] = useState('ALL')
  const [filterSubcontractor, setFilterSubcontractor] = useState('ALL')
  const [filterSubStaffId, setFilterSubStaffId] = useState('ALL')
  const [selectedDateOnly, setSelectedDateOnly] = useState(false)
  const [employeesDiary, setEmployeesDiary] = useState(false)
  const [rosterViewMode, setRosterViewMode] = useState<'GRID' | 'LIST'>('GRID')
  const [onlyWithShifts, setOnlyWithShifts] = useState(true)

  const currentRosterKind: RosterKind =
    activeSubTab === 'STAFF_ROSTER'
      ? 'STAFF'
      : activeSubTab === 'SUB_ROSTER'
        ? 'SUB'
        : 'CLIENT'

  const activeFilterCount = useMemo(() => {
    let count = 0
    if (filterBranch !== 'ALL') count++
    if (filterClient !== 'ALL') count++
    if (filterSiteGroup !== 'ALL') count++
    if (filterSiteIds.length > 0) count++
    if (filterDutyType !== 'ALL') count++
    if (filterStatus !== 'ALL') count++
    if (filterGuardGroup !== 'ALL') count++
    if (filterEmployee !== 'ALL') count++
    if (filterSubcontractor !== 'ALL') count++
    if (filterSubStaffId !== 'ALL') count++
    if (selectedDateOnly) count++
    return count
  }, [
    filterBranch,
    filterClient,
    filterSiteGroup,
    filterSiteIds,
    filterDutyType,
    filterStatus,
    filterGuardGroup,
    filterEmployee,
    filterSubcontractor,
    filterSubStaffId,
    selectedDateOnly,
  ])

  const resetAllFilters = () => {
    const mon = getMondayIso(new Date())
    setFilterBranch('ALL')
    setFilterClient('ALL')
    setFilterSiteGroup('ALL')
    setFilterSiteIds([])
    setFilterDutyType('ALL')
    setFilterStatus('ALL')
    setFilterGuardGroup('ALL')
    setFilterEmployee('ALL')
    setFilterSubcontractor('ALL')
    setFilterSubStaffId('ALL')
    setSelectedDateOnly(false)
    setEmployeesDiary(false)
    setOnlyWithShifts(true)
    setDateFrom(mon)
    setDateTo(addDaysIso(mon, 6))
  }

  const handleApplyModalFilters = (next: RosterFiltersState) => {
    setFilterBranch(next.branchId)
    setFilterClient(next.clientId)
    setFilterSiteGroup(next.siteGroup)
    setFilterSiteIds(next.siteIds)
    setFilterDutyType(next.dutyType)
    setFilterStatus(next.status)
    setFilterGuardGroup(next.guardGroupId)
    setFilterEmployee(next.employeeId)
    setFilterSubcontractor(next.subcontractorId)
    setFilterSubStaffId(next.subcontractorEmployeeId)
    setSelectedDateOnly(next.selectedDateOnly)
    setEmployeesDiary(next.employeesDiary)
    setOnlyWithShifts(!next.searchAllEmployees)
    if (next.employeesDiary && (currentRosterKind === 'STAFF' || currentRosterKind === 'SUB')) {
      setRosterViewMode('GRID')
    }
    if (next.weekDate) {
      if (next.selectedDateOnly && currentRosterKind === 'CLIENT') {
        setDateFrom(next.weekDate)
        setDateTo(next.weekDate)
      } else {
        const mon = getMondayIso(new Date(`${next.weekDate}T00:00:00.000Z`))
        setDateFrom(mon)
        setDateTo(addDaysIso(mon, 6))
      }
    }
    setFilterModalOpen(false)
  }

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysIso(dateFrom, i)
      const d = new Date(`${iso}T00:00:00.000Z`)
      const label = d.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      })
      return { iso, label }
    })
  }, [dateFrom])

  const shiftWeek = (deltaWeeks: number) => {
    const nextStart = addDaysIso(dateFrom, deltaWeeks * 7)
    setDateFrom(nextStart)
    setDateTo(addDaysIso(nextStart, 6))
  }

  const openQuickAddShift = (site: SiteOption, dateIso: string) => {
    setForm((prev) => ({
      ...prev,
      siteId: site.id,
      employeeId: '',
      subcontractorEmployeeId: '',
      startDate: dateIso,
      endDate: dateIso,
      payableAmount: String(site.defaultPay),
      billableAmount: String(site.defaultBill),
    }))
    onSubTabChange('ADD_SHIFT')
  }

  const openQuickAddForEmployee = (emp: EmployeeOption, dateIso: string) => {
    setForm((prev) => ({
      ...prev,
      employeeId: emp.id,
      subcontractorEmployeeId: '',
      startDate: dateIso,
      endDate: dateIso,
      payableAmount: String(emp.payRate || prev.payableAmount),
    }))
    onSubTabChange('ADD_SHIFT')
  }

  const openQuickAddForSubStaff = (member: SubStaffOption, dateIso: string) => {
    setForm((prev) => ({
      ...prev,
      employeeId: '',
      subcontractorEmployeeId: member.id,
      startDate: dateIso,
      endDate: dateIso,
    }))
    onSubTabChange('ADD_SHIFT')
  }

  // Add Shift Form
  const [form, setForm] = useState({
    siteId: '',
    employeeId: '',
    subcontractorEmployeeId: '',
    dutyType: 'Static Guarding',
    startDate: today,
    endDate: today,
    startTime: '08:00',
    endTime: '20:00',
    breakMinutes: '0',
    payableAmount: '12.50',
    payableExpenses: '0',
    billableAmount: '18.00',
    billableExpenses: '0',
    checkCallIntervalMins: '60',
    status: 'Confirmed',
    poStatus: '',
    isUnpaid: false,
    isTraining: false,
    instructions: '',
  })

  useEffect(() => {
    Promise.all([
      fetch('/api/sites?view=ACTIVE').then((r) => (r.ok ? r.json() : { sites: [] })),
      fetch('/api/employees?view=ACTIVE').then((r) => (r.ok ? r.json() : { employees: [] })),
      fetch('/api/subcontractors/staff?filter=ALL').then((r) => (r.ok ? r.json() : { staff: [] })),
      fetch('/api/branches').then((r) => (r.ok ? r.json() : { branches: [] })),
      fetch('/api/groups').then((r) => (r.ok ? r.json() : { groups: [] })),
    ]).then(([sData, eData, subData, bData, gData]) => {
      const sList: SiteOption[] = sData.sites || []
      setSites(sList)
      setEmployees(eData.employees || [])
      setSubStaff((subData.staff || []).filter((m: SubStaffOption) => m.approved))
      setBranches(bData.branches || [])
      setGuardGroups((gData.groups || []).map((g: { id: string; name: string }) => ({ id: g.id, name: g.name })))
      if (sList.length > 0) {
        setSelectedSiteCardId((prev) => prev || sList[0].id)
        setForm((prev) =>
          prev.siteId
            ? prev
            : {
                ...prev,
                siteId: sList[0].id,
                payableAmount: String(sList[0].defaultPay),
                billableAmount: String(sList[0].defaultBill),
              }
        )
      }
    })
  }, [])

  const fetchShifts = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({
        dateFrom,
        dateTo,
        branchId: filterBranch,
        clientId: filterClient,
        siteGroup: filterSiteGroup,
        dutyType: filterDutyType,
        status: filterStatus,
        guardGroupId: filterGuardGroup,
        employeeId: filterEmployee,
        subcontractorId: filterSubcontractor,
        subcontractorEmployeeId: filterSubStaffId,
      })
      if (filterSiteIds.length > 0) {
        qs.set('siteIds', filterSiteIds.join(','))
      }
      const res = await fetch(`/api/shifts?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setShifts(data.shifts || [])
      }
    } finally {
      setLoading(false)
    }
  }, [
    dateFrom,
    dateTo,
    filterBranch,
    filterClient,
    filterSiteGroup,
    filterSiteIds,
    filterDutyType,
    filterStatus,
    filterGuardGroup,
    filterEmployee,
    filterSubcontractor,
    filterSubStaffId,
  ])

  useEffect(() => {
    if (activeSubTab !== 'ADD_SHIFT') {
      fetchShifts()
      setSelectedIds([])
    }
  }, [activeSubTab, fetchShifts])

  const handleSiteSelect = (siteId: string) => {
    const site = sites.find((s) => s.id === siteId)
    setForm((prev) => ({
      ...prev,
      siteId,
      payableAmount: site ? String(site.defaultPay) : prev.payableAmount,
      billableAmount: site ? String(site.defaultBill) : prev.billableAmount,
    }))
  }

  const handleCreateShifts = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      const res = await fetch('/api/shifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          employeeId: form.employeeId || null,
          subcontractorEmployeeId: form.subcontractorEmployeeId || null,
          breakMinutes: Number(form.breakMinutes) || 0,
          payableAmount: Number(form.payableAmount) || 0,
          payableExpenses: Number(form.payableExpenses) || 0,
          billableAmount: Number(form.billableAmount) || 0,
          billableExpenses: Number(form.billableExpenses) || 0,
          checkCallIntervalMins: Number(form.checkCallIntervalMins) || 60,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Failed to schedule shift.' })
      } else {
        setNotice({
          type: 'ok',
          text: `Created ${data.count} shift${data.count === 1 ? '' : 's'} in local SQLite database.`,
        })
        setDateFrom(form.startDate)
        setDateTo(form.endDate > dateTo ? form.endDate : dateTo)
        onSubTabChange('CLIENT_ROSTER')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleAssignEmployee = async (shiftId: string, employeeId: string) => {
    const res = await fetch(`/api/shifts/${shiftId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ employeeId }),
    })
    if (res.ok) {
      toast.success(employeeId ? 'Officer assigned to shift.' : 'Shift set to unassigned.')
      fetchShifts()
    } else {
      const data = await res.json().catch(() => ({}))
      const msg = data.error || 'Could not assign officer.'
      toast.error(msg)
      setNotice({ type: 'err', text: msg })
    }
  }

  const addTemplateRow = (overrides?: Partial<{ startTime: string; endTime: string; offsetDays: number }>) => {
    const defaultSite = sites.find((s) => s.id === form.siteId) || sites[0]
    const lastDate = templateRows.length > 0 ? templateRows[templateRows.length - 1].shiftDate : form.startDate
    const nextDate = overrides?.offsetDays ? addDaysIso(lastDate, overrides.offsetDays) : lastDate
    setTemplateRows((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        siteId: defaultSite?.id || '',
        employeeId: '',
        shiftDate: nextDate,
        startTime: overrides?.startTime || '08:00',
        endTime: overrides?.endTime || '20:00',
        dutyType: 'Static Guarding',
        payableAmount: String(defaultSite?.defaultPay ?? 12.5),
        billableAmount: String(defaultSite?.defaultBill ?? 18.0),
        status: 'Confirmed',
      },
    ])
  }

  const duplicateTemplateRow = (idx: number) => {
    const src = templateRows[idx]
    if (!src) return
    setTemplateRows((prev) => [
      ...prev,
      {
        ...src,
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        shiftDate: addDaysIso(src.shiftDate, 1),
      },
    ])
  }

  const handleCreateBatchTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (templateRows.length === 0) {
      toast.error('Add at least one shift row to the template.')
      return
    }
    setSaving(true)
    setNotice(null)
    try {
      const res = await fetch('/api/shifts/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shifts: templateRows.map((r) => ({
            siteId: r.siteId,
            employeeId: r.employeeId || null,
            shiftDate: r.shiftDate,
            startTime: r.startTime,
            endTime: r.endTime,
            dutyType: r.dutyType,
            payableAmount: Number(r.payableAmount) || 0,
            billableAmount: Number(r.billableAmount) || 0,
            status: r.status,
          })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = data.error || 'Failed to create shift batch.'
        toast.error(msg)
        setNotice({ type: 'err', text: msg })
      } else {
        toast.success(`Created ${data.count} shift(s) from template.`)
        setNotice({ type: 'ok', text: `Created ${data.count} shift(s) from template builder.` })
        const firstDate = templateRows[0].shiftDate
        setDateFrom(getMondayIso(new Date(`${firstDate}T00:00:00.000Z`)))
        setDateTo(addDaysIso(getMondayIso(new Date(`${firstDate}T00:00:00.000Z`)), 6))
        setTemplateRows([])
        setShiftMode('SAME')
        onSubTabChange('CLIENT_ROSTER')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleAssignSubStaff = async (shiftId: string, subcontractorEmployeeId: string) => {
    const res = await fetch(`/api/shifts/${shiftId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subcontractorEmployeeId }),
    })
    if (res.ok) fetchShifts()
  }

  const handleConfirmShift = async (shift: ShiftRecord) => {
    const next = shift.status === 'Confirmed' ? 'Unconfirmed' : 'Confirmed'
    const res = await fetch(`/api/shifts/${shift.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    })
    if (res.ok) fetchShifts()
  }

  const handleDeleteShift = async (id: string) => {
    if (!confirm('Remove this shift from the roster?')) return
    const res = await fetch(`/api/shifts/${id}`, { method: 'DELETE' })
    if (res.ok) fetchShifts()
  }

  const handleBulkAction = async (action: 'CONFIRM' | 'UNCONFIRM' | 'DELETE') => {
    if (selectedIds.length === 0) return
    if (action === 'DELETE' && !confirm(`Delete ${selectedIds.length} selected shifts?`)) return
    await Promise.all(
      selectedIds.map((id) =>
        action === 'DELETE'
          ? fetch(`/api/shifts/${id}`, { method: 'DELETE' })
          : fetch(`/api/shifts/${id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status: action === 'CONFIRM' ? 'Confirmed' : 'Unconfirmed' }),
            })
      )
    )
    setNotice({ type: 'ok', text: `Bulk ${action.toLowerCase()} applied to ${selectedIds.length} shift(s).` })
    setSelectedIds([])
    fetchShifts()
  }

  const visibleShifts = useMemo(() => {
    if (activeSubTab === 'SHIFT_REQUESTS') {
      return shifts.filter((s) => !s.employee || s.status === 'Unconfirmed')
    }
    if (activeSubTab === 'SUB_ROSTER') {
      return shifts.filter((s) => Boolean(s.subcontractorEmployee) || !s.employee)
    }
    return shifts
  }, [shifts, activeSubTab])

  const totals = useMemo(() => {
    return visibleShifts.reduce(
      (acc, s) => {
        const pay = s.isUnpaid ? 0 : s.hours * s.payableAmount + s.payableExpenses - s.penaltyDeduction
        const bill = s.hours * s.billableAmount + s.billableExpenses
        return { hours: acc.hours + s.hours, pay: acc.pay + pay, bill: acc.bill + bill }
      },
      { hours: 0, pay: 0, bill: 0 }
    )
  }, [visibleShifts])

  // 1. ADD SHIFT VIEW (Same Multiple Shifts & Different Multiple Shifts Template Builder)
  if (activeSubTab === 'ADD_SHIFT') {
    return (
      <div className="max-w-5xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Schedule Shift(s)</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Create identical bulk shifts or build a custom multi-row template with automatic overlap &amp; holiday checks.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setShiftMode('SAME')}
              className={`px-3 py-1.5 rounded-md font-medium ${
                shiftMode === 'SAME' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Same Multiple Shifts
            </button>
            <button
              type="button"
              onClick={() => {
                setShiftMode('DIFFERENT')
                if (templateRows.length === 0) addTemplateRow()
              }}
              className={`px-3 py-1.5 rounded-md font-medium ${
                shiftMode === 'DIFFERENT' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Different Multiple Shifts
            </button>
          </div>
        </div>

        {notice && (
          <div className={`p-3 rounded-lg text-xs flex items-center gap-2 ${notice.type === 'ok' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        {shiftMode === 'DIFFERENT' ? (
          <form onSubmit={handleCreateBatchTemplate} className="erp-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="text-xs text-slate-600 font-medium">
                Custom Shift Template Builder ({templateRows.length} row{templateRows.length === 1 ? '' : 's'})
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => addTemplateRow({ startTime: '08:00', endTime: '20:00', offsetDays: templateRows.length > 0 ? 1 : 0 })}
                  className="erp-btn-secondary py-1 px-2.5 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" /> + Day Shift (08–20)
                </button>
                <button
                  type="button"
                  onClick={() => addTemplateRow({ startTime: '20:00', endTime: '08:00', offsetDays: templateRows.length > 0 ? 1 : 0 })}
                  className="erp-btn-secondary py-1 px-2.5 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" /> + Night Shift (20–08)
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase text-slate-500">
                    <th className="py-2 px-2">Date</th>
                    <th className="py-2 px-2">Start</th>
                    <th className="py-2 px-2">End</th>
                    <th className="py-2 px-2">Site</th>
                    <th className="py-2 px-2">Employee</th>
                    <th className="py-2 px-2">Duty</th>
                    <th className="py-2 px-2 w-20">Pay £</th>
                    <th className="py-2 px-2 w-20">Bill £</th>
                    <th className="py-2 px-2 text-right">Row</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {templateRows.map((row, idx) => (
                    <tr key={row.key}>
                      <td className="py-2 px-1.5">
                        <input
                          type="date"
                          required
                          value={row.shiftDate}
                          onChange={(e) =>
                            setTemplateRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, shiftDate: e.target.value } : r))
                            )
                          }
                          className="h-8 px-1.5 font-mono border rounded-md"
                        />
                      </td>
                      <td className="py-2 px-1.5">
                        <input
                          type="time"
                          required
                          value={row.startTime}
                          onChange={(e) =>
                            setTemplateRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, startTime: e.target.value } : r))
                            )
                          }
                          className="h-8 px-1.5 font-mono border rounded-md"
                        />
                      </td>
                      <td className="py-2 px-1.5">
                        <input
                          type="time"
                          required
                          value={row.endTime}
                          onChange={(e) =>
                            setTemplateRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, endTime: e.target.value } : r))
                            )
                          }
                          className="h-8 px-1.5 font-mono border rounded-md"
                        />
                      </td>
                      <td className="py-2 px-1.5">
                        <select
                          required
                          value={row.siteId}
                          onChange={(e) => {
                            const s = sites.find((x) => x.id === e.target.value)
                            setTemplateRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? {
                                      ...r,
                                      siteId: e.target.value,
                                      payableAmount: s ? String(s.defaultPay) : r.payableAmount,
                                      billableAmount: s ? String(s.defaultBill) : r.billableAmount,
                                    }
                                  : r
                              )
                            )
                          }}
                          className="h-8 px-1.5 bg-white border rounded-md max-w-[160px]"
                        >
                          {sites.map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-1.5">
                        <select
                          value={row.employeeId}
                          onChange={(e) =>
                            setTemplateRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, employeeId: e.target.value } : r))
                            )
                          }
                          className="h-8 px-1.5 bg-white border rounded-md max-w-[140px]"
                        >
                          <option value="">Open</option>
                          {employees.map((e) => (
                            <option key={e.id} value={e.id}>{e.forename} {e.surname}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-1.5">
                        <input
                          value={row.dutyType}
                          onChange={(e) =>
                            setTemplateRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, dutyType: e.target.value } : r))
                            )
                          }
                          className="h-8 px-2 border rounded-md w-28"
                        />
                      </td>
                      <td className="py-2 px-1.5">
                        <input
                          type="number"
                          step="0.25"
                          value={row.payableAmount}
                          onChange={(e) =>
                            setTemplateRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, payableAmount: e.target.value } : r))
                            )
                          }
                          className="h-8 px-1.5 font-mono border rounded-md w-16"
                        />
                      </td>
                      <td className="py-2 px-1.5">
                        <input
                          type="number"
                          step="0.25"
                          value={row.billableAmount}
                          onChange={(e) =>
                            setTemplateRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, billableAmount: e.target.value } : r))
                            )
                          }
                          className="h-8 px-1.5 font-mono border rounded-md w-16"
                        />
                      </td>
                      <td className="py-2 px-1.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => duplicateTemplateRow(idx)}
                          className="p-1 text-slate-400 hover:text-teal-700"
                          title="Duplicate (+1 day)"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setTemplateRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-slate-400 hover:text-red-600"
                          title="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => onSubTabChange('CLIENT_ROSTER')} className="erp-btn-secondary">Cancel</button>
              <button type="submit" disabled={saving || templateRows.length === 0} className="erp-btn-primary">
                {saving ? 'Creating...' : `Create ${templateRows.length} Shift(s)`}
              </button>
            </div>
          </form>
        ) : (
        <form onSubmit={handleCreateShifts} className="erp-card p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Site *</label>
              <select required value={form.siteId} onChange={(e) => handleSiteSelect(e.target.value)} className="w-full h-9 px-3 text-sm bg-white border rounded-lg">
                <option value="">Select site...</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.client.name})</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Assign Employee</label>
              <select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value, subcontractorEmployeeId: '' })} className="w-full h-9 px-3 text-sm bg-white border rounded-lg">
                <option value="">Unassigned (Open Shift)</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.forename} {e.surname} (PIN {e.pin})</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Or Subcontractor Officer</label>
              <select value={form.subcontractorEmployeeId} onChange={(e) => setForm({ ...form, subcontractorEmployeeId: e.target.value, employeeId: '' })} className="w-full h-9 px-3 text-sm bg-white border rounded-lg">
                <option value="">None</option>
                {subStaff.map((m) => (
                  <option key={m.id} value={m.id}>{m.forename} {m.surname} ({m.subcontractor.companyName})</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Start Date *</label>
              <input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value, endDate: e.target.value > form.endDate ? e.target.value : form.endDate })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">End Date (Bulk Range)</label>
              <input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">Start Time</label>
                <input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="w-full h-9 px-2.5 text-sm font-mono border rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">End Time</label>
                <input type="time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="w-full h-9 px-2.5 text-sm font-mono border rounded-lg" />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Payable Rate (£/hr)</label>
              <input type="number" step="0.25" value={form.payableAmount} onChange={(e) => setForm({ ...form, payableAmount: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Payable Expenses (£)</label>
              <input type="number" step="0.50" value={form.payableExpenses} onChange={(e) => setForm({ ...form, payableExpenses: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Billable Rate (£/hr)</label>
              <input type="number" step="0.25" value={form.billableAmount} onChange={(e) => setForm({ ...form, billableAmount: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Billable Expenses (£)</label>
              <input type="number" step="0.50" value={form.billableExpenses} onChange={(e) => setForm({ ...form, billableExpenses: e.target.value })} className="w-full h-9 px-3 text-sm font-mono border rounded-lg" />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-6 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isUnpaid} onChange={(e) => setForm({ ...form, isUnpaid: e.target.checked })} className="rounded border-slate-300" />
              Unpaid Shift
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.isTraining} onChange={(e) => setForm({ ...form, isTraining: e.target.checked })} className="rounded border-slate-300" />
              Training Shift
            </label>
            <div className="flex items-center gap-2">
              <span className="font-medium">Break (mins):</span>
              <input type="number" min="0" value={form.breakMinutes} onChange={(e) => setForm({ ...form, breakMinutes: e.target.value })} className="w-20 h-8 px-2 font-mono border rounded-lg" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-medium">Status:</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="h-8 px-2 bg-white border rounded-lg">
                <option>Confirmed</option>
                <option>Unconfirmed</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => onSubTabChange('CLIENT_ROSTER')} className="erp-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="erp-btn-primary">{saving ? 'Scheduling...' : 'Create Shift(s)'}</button>
          </div>
        </form>
        )}
      </div>
    )
  }

  // 2. PRINTABLE SITE CARD VIEW
  if (activeSubTab === 'SITE_CARD') {
    const site = sites.find((s) => s.id === selectedSiteCardId)
    const siteShifts = shifts.filter((s) => s.site.id === selectedSiteCardId)
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Site Assignment Card</h1>
            <p className="text-xs text-slate-500 mt-0.5">Printable site dossier and upcoming shift schedule</p>
          </div>
          <div className="flex items-center gap-2">
            <select value={selectedSiteCardId} onChange={(e) => setSelectedSiteCardId(e.target.value)} className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg">
              {sites.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.client.name})</option>)}
            </select>
            <button onClick={() => window.print()} className="erp-btn-primary h-9">
              <Printer className="w-4 h-4" /> Print Site Card
            </button>
          </div>
        </div>

        {site ? (
          <div className="erp-card p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{site.name}</h2>
                  <p className="text-xs text-slate-500">{site.client.name} &middot; SIN {site.sin}</p>
                </div>
              </div>
              <div className="text-right text-xs font-mono text-slate-600">
                <div>Pay: £{site.defaultPay.toFixed(2)}/hr</div>
                <div>Bill: £{site.defaultBill.toFixed(2)}/hr</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/70">
                <div className="font-semibold text-slate-700 mb-1">Address &amp; Post Code</div>
                <div className="text-slate-600">{site.address || 'No address recorded'} {site.postcode ? `(${site.postcode})` : ''}</div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/70">
                <div className="font-semibold text-slate-700 mb-1">Site Instructions</div>
                <div className="text-slate-600">{site.instructions || 'Standard guarding instructions apply.'}</div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Scheduled Shifts ({siteShifts.length})
              </h3>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Time</th>
                    <th className="py-2 px-3">Officer</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {siteShifts.length === 0 ? (
                    <tr><td colSpan={4} className="py-6 text-center text-slate-400">No shifts scheduled in selected range.</td></tr>
                  ) : (
                    siteShifts.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 px-3 font-mono">{s.shiftDate.slice(0, 10)}</td>
                        <td className="py-2 px-3 font-mono">{s.startTime}–{s.endTime} ({s.hours}h)</td>
                        <td className="py-2 px-3 font-medium text-slate-800">
                          {s.employee ? `${s.employee.forename} ${s.employee.surname}` : s.subcontractorEmployee ? `${s.subcontractorEmployee.forename} ${s.subcontractorEmployee.surname} (Sub)` : 'Unassigned'}
                        </td>
                        <td className="py-2 px-3"><span className="erp-pill-active">{s.status}</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="erp-card p-10 text-center text-xs text-slate-500">No sites available.</div>
        )}
      </div>
    )
  }

  // 3. ROSTER TABLES (CLIENT_ROSTER, STAFF_ROSTER, SUB_ROSTER, MULTIPLE_EDIT, SHIFT_REQUESTS)
  const headingMap: Record<string, string> = {
    CLIENT_ROSTER: 'Client & Site Roster',
    STAFF_ROSTER: 'Staff Roster',
    SUB_ROSTER: 'Subcontractor Staff Roster',
    MULTIPLE_EDIT: 'Multiple Shift Bulk Editor',
    SHIFT_REQUESTS: 'Open & Unconfirmed Shift Requests',
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            {headingMap[activeSubTab] || 'Roster'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live SQLite shift schedule with separate payable &amp; billable tracking
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['CLIENT_ROSTER', 'STAFF_ROSTER', 'SUB_ROSTER'].includes(activeSubTab) && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white overflow-hidden">
              <button
                onClick={() => shiftWeek(-1)}
                className="h-9 px-2.5 text-slate-600 hover:bg-slate-50"
                title="Previous week"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const mon = getMondayIso(new Date())
                  setDateFrom(mon)
                  setDateTo(addDaysIso(mon, 6))
                }}
                className="h-9 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 border-x border-slate-200"
              >
                This Week
              </button>
              <button
                onClick={() => shiftWeek(1)}
                className="h-9 px-2.5 text-slate-600 hover:bg-slate-50"
                title="Next week"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
          {activeSubTab !== 'CLIENT_ROSTER' && (
            <select value={filterEmployee} onChange={(e) => setFilterEmployee(e.target.value)} className="h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg">
              <option value="ALL">All Officers</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.forename} {e.surname}</option>
              ))}
            </select>
          )}
          {['CLIENT_ROSTER', 'STAFF_ROSTER', 'SUB_ROSTER'].includes(activeSubTab) && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              <button
                onClick={() => setRosterViewMode('GRID')}
                className={`px-2.5 py-1 rounded-md font-medium ${rosterViewMode === 'GRID' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}
              >
                Week Grid
              </button>
              <button
                onClick={() => setRosterViewMode('LIST')}
                className={`px-2.5 py-1 rounded-md font-medium ${rosterViewMode === 'LIST' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}
              >
                List
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setFilterModalOpen(true)}
            className={`h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border ${
              activeFilterCount > 0
                ? 'bg-teal-50 border-teal-300 text-teal-800 hover:bg-teal-100'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-3.5 h-3.5 text-teal-600" />
            Filter
            {activeFilterCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-teal-600 text-white text-[10px] font-semibold">
                {activeFilterCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setCopyModalOpen(true)}
            className="erp-btn-secondary h-9"
          >
            <Copy className="w-3.5 h-3.5 text-teal-600" />
            Copy Roster
          </button>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="h-9 px-2.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1"
              title="Reset all filters"
            >
              <X className="w-3.5 h-3.5" /> Reset
            </button>
          )}
          <button onClick={fetchShifts} className="erp-btn-secondary h-9" title="Refresh">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={() => onSubTabChange('ADD_SHIFT')} className="erp-btn-primary h-9">
            <Plus className="w-4 h-4" /> Add Shift(s)
          </button>
        </div>
      </div>

      {/* BULK ACTION BAR FOR MULTIPLE_EDIT */}
      {activeSubTab === 'MULTIPLE_EDIT' && (
        <div className="erp-card p-3.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <span className="text-xs font-medium text-slate-700">
            {selectedIds.length} shift{selectedIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2">
            <button onClick={() => handleBulkAction('CONFIRM')} disabled={selectedIds.length === 0} className="erp-btn-primary py-1.5 text-xs disabled:opacity-40">
              Bulk Confirm
            </button>
            <button onClick={() => handleBulkAction('UNCONFIRM')} disabled={selectedIds.length === 0} className="erp-btn-secondary py-1.5 text-xs disabled:opacity-40">
              Mark Unconfirmed
            </button>
            <button onClick={() => handleBulkAction('DELETE')} disabled={selectedIds.length === 0} className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium disabled:opacity-40">
              Bulk Delete
            </button>
          </div>
        </div>
      )}

      {/* SUMMARY STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Shown Shifts</div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">{visibleShifts.length}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Total Hours</div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">{totals.hours.toFixed(1)}h</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Total Payable</div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">£{totals.pay.toFixed(2)}</div>
        </div>
        <div className="erp-card p-4">
          <div className="text-xs text-slate-500">Total Billable (Margin)</div>
          <div className="text-2xl font-semibold text-teal-700 tabular-nums mt-1">
            £{totals.bill.toFixed(2)}
            <span className="text-xs font-medium text-slate-400 ml-1.5">(+£{(totals.bill - totals.pay).toFixed(0)})</span>
          </div>
        </div>
      </div>

      {notice && (
        <div className={`p-3 rounded-lg text-xs flex items-center justify-between ${notice.type === 'ok' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* 7-DAY WEEKLY CLIENT ROSTER MATRIX (CLIENT | SID | SITE NAME | Mon..Sun) */}
      {activeSubTab === 'CLIENT_ROSTER' && rosterViewMode === 'GRID' ? (
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1080px]">
              <thead>
                <tr className="bg-teal-800 text-white text-[11.5px] font-semibold tracking-wide divide-x divide-teal-700/80">
                  <th className="py-3 px-3.5 uppercase w-40">CLIENT</th>
                  <th className="py-3 px-3 uppercase w-20">SID</th>
                  <th className="py-3 px-3.5 uppercase w-44">SITE NAME</th>
                  {weekDays.map((day) => (
                    <th key={day.iso} className="py-3 px-2.5 text-center whitespace-nowrap">
                      {day.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {(() => {
                  const filteredSites = sites.filter((site) => {
                    if (filterBranch !== 'ALL' && site.branchId && site.branchId !== filterBranch) return false
                    if (filterClient !== 'ALL' && site.client.id !== filterClient) return false
                    if (filterSiteGroup !== 'ALL' && (site.siteGroup || '') !== filterSiteGroup) return false
                    if (filterSiteIds.length > 0 && !filterSiteIds.includes(site.id)) return false
                    if (!onlyWithShifts) return true
                    return visibleShifts.some((s) => s.site.id === site.id)
                  })
                  if (filteredSites.length === 0) {
                    return (
                      <tr>
                        <td colSpan={10} className="py-12 text-center text-xs text-slate-500 space-y-2">
                          <div>No sites have shifts scheduled in this week.</div>
                          <div className="flex items-center justify-center gap-2 pt-1">
                            {onlyWithShifts && (
                              <button onClick={() => setOnlyWithShifts(false)} className="erp-btn-secondary py-1 px-3 text-xs">
                                Show All Sites
                              </button>
                            )}
                            <button onClick={() => onSubTabChange('ADD_SHIFT')} className="erp-btn-primary py-1 px-3 text-xs">
                              <Plus className="w-3.5 h-3.5" /> Add Shift(s)
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  }
                  return filteredSites.map((site) => (
                    <tr key={site.id} className="divide-x divide-slate-200/80 align-top hover:bg-slate-50/40">
                      <td className="p-3 font-medium text-slate-800 bg-slate-50/40">
                        {site.client.name}
                      </td>
                      <td className="p-3 font-mono text-slate-500 bg-slate-50/40">
                        {site.sin}
                      </td>
                      <td className="p-3 font-semibold text-slate-900 bg-slate-50/40">
                        <div>{site.name}</div>
                        {site.postcode && (
                          <div className="text-[10.5px] font-mono font-normal text-slate-400 mt-0.5">
                            {site.postcode}
                          </div>
                        )}
                      </td>
                      {weekDays.map((day) => {
                        const cellShifts = visibleShifts.filter(
                          (s) => s.site.id === site.id && s.shiftDate.slice(0, 10) === day.iso
                        )
                        return (
                          <td key={day.iso} className="p-2 min-w-[125px] bg-white">
                            <div className="space-y-1.5">
                              {cellShifts.map((s) => (
                                <div
                                  key={s.id}
                                  className={`p-2 rounded-lg border text-[11px] space-y-1 ${
                                    s.status === 'Confirmed' || s.status === 'Completed'
                                      ? 'bg-teal-50/70 border-teal-200/80 text-teal-950'
                                      : 'bg-amber-50/70 border-amber-200/80 text-amber-950'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 font-mono font-semibold">
                                    <span>{s.startTime}–{s.endTime}</span>
                                    <button
                                      onClick={() => handleDeleteShift(s.id)}
                                      className="text-slate-400 hover:text-red-600"
                                      title="Delete shift"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                  <div className="font-medium truncate">
                                    {s.employee
                                      ? `${s.employee.forename} ${s.employee.surname}`
                                      : s.subcontractorEmployee
                                        ? `${s.subcontractorEmployee.forename} ${s.subcontractorEmployee.surname} (Sub)`
                                        : 'Unassigned'}
                                  </div>
                                  <div className="flex items-center justify-between text-[10px] opacity-80">
                                    <span>{s.hours}h</span>
                                    <button
                                      onClick={() => handleConfirmShift(s)}
                                      className="underline hover:opacity-100"
                                    >
                                      {s.status}
                                    </button>
                                  </div>
                                </div>
                              ))}
                              <button
                                onClick={() => openQuickAddShift(site, day.iso)}
                                className="w-full py-1 rounded-md border border-dashed border-slate-200 text-slate-400 hover:border-teal-500 hover:text-teal-700 hover:bg-teal-50/40 text-[11px] flex items-center justify-center gap-0.5"
                                title={`Add shift for ${site.name} on ${day.label}`}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))
                })()}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeSubTab === 'STAFF_ROSTER' && rosterViewMode === 'GRID' ? (
        /* 7-DAY WEEKLY STAFF ROSTER MATRIX (STAFF NAME | Mon..Sun) */
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="bg-teal-800 text-white text-[11.5px] font-semibold tracking-wide divide-x divide-teal-700/80">
                  <th className="py-3 px-4 uppercase w-56">STAFF NAME</th>
                  {weekDays.map((day) => (
                    <th key={day.iso} className="py-3 px-2.5 text-center whitespace-nowrap">
                      {day.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {employees
                  .filter((emp) => {
                    if (filterBranch !== 'ALL' && emp.branchId && emp.branchId !== filterBranch) return false
                    if (filterGuardGroup !== 'ALL' && (emp.guardGroupId || emp.guardGroup?.id || '') !== filterGuardGroup) return false
                    if (filterEmployee !== 'ALL' && emp.id !== filterEmployee) return false
                    if (!onlyWithShifts) return true
                    return shifts.some((s) => s.employee?.id === emp.id)
                  })
                  .map((emp) => {
                    const empWeekHours = shifts
                      .filter((s) => s.employee?.id === emp.id)
                      .reduce((sum, s) => sum + s.hours, 0)
                    return (
                      <tr key={emp.id} className="divide-x divide-slate-200/80 align-top hover:bg-slate-50/40">
                        <td className="p-3 bg-slate-50/40">
                          <div className="font-semibold text-slate-900">
                            {emp.forename} {emp.surname}
                          </div>
                          <div className="text-[10.5px] font-mono text-slate-400 mt-0.5">
                            PIN {emp.pin} &middot; {empWeekHours.toFixed(1)}h this week
                          </div>
                        </td>
                        {weekDays.map((day) => {
                          const cellShifts = shifts.filter(
                            (s) => s.employee?.id === emp.id && s.shiftDate.slice(0, 10) === day.iso
                          )
                          return (
                            <td key={day.iso} className="p-2 min-w-[125px] bg-white">
                              <div className="space-y-1.5">
                                {cellShifts.map((s) => (
                                  <div
                                    key={s.id}
                                    className={`p-2 rounded-lg border text-[11px] space-y-1 ${
                                      s.status === 'Confirmed' || s.status === 'Completed'
                                        ? 'bg-teal-50/70 border-teal-200/80 text-teal-950'
                                        : 'bg-amber-50/70 border-amber-200/80 text-amber-950'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1 font-mono font-semibold">
                                      <span>{s.startTime}–{s.endTime}</span>
                                      <button
                                        onClick={() => handleDeleteShift(s.id)}
                                        className="text-slate-400 hover:text-red-600"
                                        title="Delete shift"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                    <div className="font-medium truncate">{s.site.name}</div>
                                    <div className="flex items-center justify-between text-[10px] opacity-80">
                                      <span>{s.hours}h</span>
                                      <button onClick={() => handleConfirmShift(s)} className="underline">
                                        {s.status}
                                      </button>
                                    </div>
                                  </div>
                                ))}
                                <button
                                  onClick={() => openQuickAddForEmployee(emp, day.iso)}
                                  className="w-full py-1 rounded-md border border-dashed border-slate-200 text-slate-400 hover:border-teal-500 hover:text-teal-700 hover:bg-teal-50/40 text-[11px] flex items-center justify-center"
                                  title={`Assign shift to ${emp.forename} ${emp.surname} on ${day.label}`}
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                {employees.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-xs text-slate-500">
                      No active employees found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeSubTab === 'SUB_ROSTER' && rosterViewMode === 'GRID' ? (
        /* 7-DAY WEEKLY SUB STAFF ROSTER MATRIX (SUB STAFF NAME | Mon..Sun) */
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="bg-teal-800 text-white text-[11.5px] font-semibold tracking-wide divide-x divide-teal-700/80">
                  <th className="py-3 px-4 uppercase w-56">SUB STAFF NAME</th>
                  {weekDays.map((day) => (
                    <th key={day.iso} className="py-3 px-2.5 text-center whitespace-nowrap">
                      {day.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {subStaff
                  .filter((member) => {
                    if (filterSubcontractor !== 'ALL' && member.subcontractor.id !== filterSubcontractor) return false
                    if (filterSubStaffId !== 'ALL' && member.id !== filterSubStaffId) return false
                    if (!onlyWithShifts) return true
                    return shifts.some((s) => s.subcontractorEmployee?.id === member.id)
                  })
                  .map((member) => (
                  <tr key={member.id} className="divide-x divide-slate-200/80 align-top hover:bg-slate-50/40">
                    <td className="p-3 bg-slate-50/40">
                      <div className="font-semibold text-slate-900">
                        {member.forename} {member.surname}
                      </div>
                      <div className="text-[10.5px] text-slate-400 mt-0.5">
                        {member.subcontractor.companyName}
                      </div>
                    </td>
                    {weekDays.map((day) => {
                      const cellShifts = shifts.filter(
                        (s) => s.subcontractorEmployee?.id === member.id && s.shiftDate.slice(0, 10) === day.iso
                      )
                      return (
                        <td key={day.iso} className="p-2 min-w-[125px] bg-white">
                          <div className="space-y-1.5">
                            {cellShifts.map((s) => (
                              <div key={s.id} className="p-2 rounded-lg border bg-teal-50/70 border-teal-200/80 text-teal-950 text-[11px] space-y-1">
                                <div className="flex items-center justify-between font-mono font-semibold">
                                  <span>{s.startTime}–{s.endTime}</span>
                                  <button onClick={() => handleDeleteShift(s.id)} className="text-slate-400 hover:text-red-600">
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                                <div className="font-medium truncate">{s.site.name}</div>
                              </div>
                            ))}
                            <button
                              onClick={() => openQuickAddForSubStaff(member, day.iso)}
                              className="w-full py-1 rounded-md border border-dashed border-slate-200 text-slate-400 hover:border-teal-500 hover:text-teal-700 hover:bg-teal-50/40 text-[11px] flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      )
                    })}
                  </tr>
                ))}
                {subStaff.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-xs text-slate-500">
                      No approved subcontractor staff found. Add &amp; approve staff under Workforce → Subcontractors.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {activeSubTab === 'MULTIPLE_EDIT' && <th className="py-3 px-4 w-10">Sel</th>}
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Client / Site</th>
                <th className="py-3 px-4">Time &amp; Hours</th>
                <th className="py-3 px-4">{activeSubTab === 'SUB_ROSTER' ? 'Subcontractor Officer' : 'Assigned Officer'}</th>
                <th className="py-3 px-4">Pay / Bill</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {loading ? (
                <tr><td colSpan={8} className="py-10 text-center text-xs text-slate-400">Loading roster...</td></tr>
              ) : visibleShifts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <CalendarDays className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    <div className="text-sm font-medium text-slate-700">No shifts match this view</div>
                  </td>
                </tr>
              ) : (
                visibleShifts.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    {activeSubTab === 'MULTIPLE_EDIT' && (
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(s.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                            )
                          }
                        />
                      </td>
                    )}
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{s.shiftDate.slice(0, 10)}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{s.site.name}</div>
                      <div className="text-[11.5px] text-slate-400">{s.client.name} &middot; {s.dutyType}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">
                      <div className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {s.startTime}–{s.endTime}
                      </div>
                      <div className="text-[11px] text-slate-400">{s.hours} hrs</div>
                    </td>
                    <td className="py-3 px-4">
                      {activeSubTab === 'SUB_ROSTER' ? (
                        <select
                          value={s.subcontractorEmployee?.id || ''}
                          onChange={(e) => handleAssignSubStaff(s.id, e.target.value)}
                          className="h-8 px-2 text-xs bg-white border border-slate-200 rounded-md max-w-[200px]"
                        >
                          <option value="">Unassigned Sub Staff</option>
                          {subStaff.map((m) => (
                            <option key={m.id} value={m.id}>{m.forename} {m.surname} ({m.subcontractor.companyName})</option>
                          ))}
                        </select>
                      ) : (
                        <select
                          value={s.employee?.id || ''}
                          onChange={(e) => handleAssignEmployee(s.id, e.target.value)}
                          className="h-8 px-2 text-xs bg-white border border-slate-200 rounded-md max-w-[180px]"
                        >
                          <option value="">Unassigned</option>
                          {employees.map((emp) => (
                            <option key={emp.id} value={emp.id}>{emp.forename} {emp.surname} ({emp.pin})</option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">
                      £{s.payableAmount.toFixed(2)} / £{s.billableAmount.toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      <span className={s.status === 'Confirmed' || s.status === 'Completed' ? 'erp-pill-active' : 'erp-pill-warning'}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button onClick={() => handleConfirmShift(s)} className="p-1.5 rounded-md text-slate-500 hover:text-teal-700 hover:bg-teal-50" title="Toggle Confirmed">
                          <Check className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteShift(s.id)} className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50" title="Delete">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
      {/* FILTER & COPY ROSTER MODALS */}
      <RosterFilterModal
        open={filterModalOpen}
        rosterKind={currentRosterKind}
        branches={branches}
        guardGroups={guardGroups}
        sites={sites}
        employees={employees}
        subStaff={subStaff}
        initialFilters={{
          branchId: filterBranch,
          clientId: filterClient,
          siteGroup: filterSiteGroup,
          siteIds: filterSiteIds,
          dutyType: filterDutyType,
          weekDate: dateFrom,
          selectedDateOnly,
          status: filterStatus,
          employeesDiary,
          searchAllEmployees: !onlyWithShifts,
          guardGroupId: filterGuardGroup,
          employeeId: filterEmployee,
          subcontractorId: filterSubcontractor,
          subcontractorEmployeeId: filterSubStaffId,
        }}
        onApply={handleApplyModalFilters}
        onReset={() => {
          resetAllFilters()
          setFilterModalOpen(false)
        }}
        onClose={() => setFilterModalOpen(false)}
      />

      <RosterCopyModal
        open={copyModalOpen}
        rosterKind={currentRosterKind}
        sourceWeekStart={dateFrom}
        branches={branches}
        guardGroups={guardGroups}
        sites={sites}
        employees={employees}
        subStaff={subStaff}
        onCopied={({ createdCount, skippedCount, targetWeekStart }) => {
          setCopyModalOpen(false)
          setDateFrom(targetWeekStart)
          setDateTo(addDaysIso(targetWeekStart, 6))
          setSelectedDateOnly(false)
          setNotice({
            type: 'ok',
            text: `Copied ${createdCount} shift${createdCount === 1 ? '' : 's'} into week of ${targetWeekStart}${
              skippedCount > 0 ? ` (${skippedCount} duplicate${skippedCount === 1 ? '' : 's'} skipped)` : ''
            }.`,
          })
        }}
        onClose={() => setCopyModalOpen(false)}
      />
    </div>
  )
}
