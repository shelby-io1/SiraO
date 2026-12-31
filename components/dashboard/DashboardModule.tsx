'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Users,
  Building2,
  MapPin,
  AlertTriangle,
  CalendarDays,
  ArrowUpRight,
  Search,
  Headphones,
  Mail,
  Bell,
  Clock,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts'

interface DashboardModuleProps {
  onNavigate?: (tabId: string, subType?: string) => void
}

type ExpiryTab = 'SIA' | 'VISA' | 'PASSPORT' | 'SHARECODE'

interface BranchOption {
  id: string
  name: string
  code: string
}

interface DashboardPayload {
  kpis: {
    activeStaff: number
    activeClients: number
    activeSites: number
  }
  comparisons?: {
    rangeDays: number
    currentPeriodShifts: number
    previousPeriodShifts: number
    shiftsDeltaPct: number
    currentPeriodHours: number
    previousPeriodHours: number
    hoursDeltaPct: number
  }
  companyEmail?: string
  weeklyStats?: { date: string; Hours: number; Shifts: number }[]
  monthlyHistory?: { month: string; Hours: number; Shifts: number }[]
  shifts: {
    id: string
    client: string
    site: string
    postcode: string
    startTime: string
    endTime: string
    hours: number
    employee: string
    siaNumber: string
    status: string
  }[]
  expiries: {
    sia: { id: number; name: string; contact: string; siaNo: string; siaType: string; expiry: string; status: string }[]
    visa: { sno: number; name: string; contact: string; docNo: string; subType: string; expiry: string; status: string }[]
    passport: { sno: number; name: string; contact: string; docNo: string; subType: string; expiry: string; status: string }[]
    shareCode: { sno: number; name: string; contact: string; docNo: string; subType: string; expiry: string; status: string }[]
  }
  demographics: {
    employmentType: { name: string; value: number; color: string }[]
    siaLicenses: { name: string; value: number; color: string }[]
    trainings?: { name: string; value: number; color: string }[]
  }
  events: {
    id: string
    eventDate: string
    eventType: string
    siteName: string
    description: string
    status: string
  }[]
}

export default function DashboardModule({ onNavigate }: DashboardModuleProps) {
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [branchId, setBranchId] = useState('ALL')
  const [shiftStatus, setShiftStatus] = useState('All Statuses')
  const [shiftDate, setShiftDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(7)
  const [shiftSearch, setShiftSearch] = useState('')
  const [expiryTab, setExpiryTab] = useState<ExpiryTab>('SIA')
  const [expirySearch, setExpirySearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<DashboardPayload | null>(null)

  useEffect(() => {
    fetch('/api/branches')
      .then((r) => (r.ok ? r.json() : { branches: [] }))
      .then((d) => setBranches(d.branches || []))
      .catch(() => {})
  }, [])

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams({ branchId, date: shiftDate, rangeDays: String(rangeDays) })
      const res = await fetch(`/api/dashboard?${qs.toString()}`)
      if (res.ok) {
        setData(await res.json())
      }
    } finally {
      setLoading(false)
    }
  }, [branchId, shiftDate, rangeDays])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const selectedBranchName =
    branchId === 'ALL'
      ? 'All Branches'
      : branches.find((b) => b.id === branchId)?.name || 'Branch'

  const weeklyData = data?.weeklyStats || [
    { date: 'Mon', Hours: 0, Shifts: 0 },
    { date: 'Tue', Hours: 0, Shifts: 0 },
    { date: 'Wed', Hours: 0, Shifts: 0 },
    { date: 'Thu', Hours: 0, Shifts: 0 },
    { date: 'Fri', Hours: 0, Shifts: 0 },
    { date: 'Sat', Hours: 0, Shifts: 0 },
    { date: 'Sun', Hours: 0, Shifts: 0 },
  ]

  const historyData = data?.monthlyHistory || [
    { month: 'Now', Hours: 0, Shifts: 0 },
  ]

  const trainingData = data?.demographics.trainings || []

  const siaList = data?.expiries.sia || []
  const visaList = data?.expiries.visa || []
  const passportList = data?.expiries.passport || []
  const shareCodeList = data?.expiries.shareCode || []

  const totalAlerts =
    siaList.length + visaList.length + passportList.length + shareCodeList.length

  const filteredShifts = useMemo(() => {
    const list = data?.shifts || []
    return list.filter((s) => {
      if (shiftStatus !== 'All Statuses' && s.status !== shiftStatus) return false
      if (!shiftSearch.trim()) return true
      const q = shiftSearch.toLowerCase()
      return `${s.client} ${s.site} ${s.employee} ${s.postcode}`.toLowerCase().includes(q)
    })
  }, [data, shiftStatus, shiftSearch])

  const filteredExpiry = useMemo(() => {
    const q = expirySearch.trim().toLowerCase()
    if (expiryTab === 'SIA') {
      return siaList.filter(
        (r) => !q || r.name.toLowerCase().includes(q) || r.siaNo.toLowerCase().includes(q)
      )
    }
    if (expiryTab === 'VISA') {
      return visaList.filter(
        (r) => !q || r.name.toLowerCase().includes(q) || r.subType.toLowerCase().includes(q)
      )
    }
    if (expiryTab === 'PASSPORT') {
      return passportList.filter(
        (r) => !q || r.name.toLowerCase().includes(q) || r.docNo.toLowerCase().includes(q)
      )
    }
    return shareCodeList.filter(
      (r) => !q || r.name.toLowerCase().includes(q) || r.docNo.toLowerCase().includes(q)
    )
  }, [expiryTab, expirySearch, siaList, visaList, passportList, shareCodeList])

  const scrollToCompliance = () => {
    document.getElementById('compliance-watchlist')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="space-y-6">
      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Operations Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live local SQLite metrics and compliance watchlist for {selectedBranchName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="h-9 px-3 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700"
            aria-label="Select branch"
          >
            <option value="ALL">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <button
            onClick={loadDashboard}
            className="erp-btn-secondary h-9"
            title="Refresh metrics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <button
            onClick={() => onNavigate?.('ROSTER')}
            className="erp-btn-primary h-9"
          >
            <CalendarDays className="w-4 h-4" />
            Open Roster
          </button>
        </div>
      </div>

      {/* PERIOD-OVER-PERIOD COMPARISON STRIP */}
      {data?.comparisons && (
        <div className="erp-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="font-semibold text-slate-700">
              Period Comparison ({data.comparisons.rangeDays}d vs previous {data.comparisons.rangeDays}d):
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-slate-700">
              Shifts: <strong>{data.comparisons.currentPeriodShifts}</strong>
              <span className="text-slate-400">vs {data.comparisons.previousPeriodShifts}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                  data.comparisons.shiftsDeltaPct >= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {data.comparisons.shiftsDeltaPct >= 0 ? '+' : ''}
                {data.comparisons.shiftsDeltaPct}%
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-slate-700">
              Hours: <strong>{data.comparisons.currentPeriodHours}h</strong>
              <span className="text-slate-400">vs {data.comparisons.previousPeriodHours}h</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                  data.comparisons.hoursDeltaPct >= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {data.comparisons.hoursDeltaPct >= 0 ? '+' : ''}
                {data.comparisons.hoursDeltaPct}%
              </span>
            </span>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
                className={`px-2.5 py-1 rounded-md font-medium ${
                  rangeDays === d ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>
      )}

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          onClick={() => onNavigate?.('WORKFORCE', 'EMPLOYEES')}
          className="erp-card erp-card-interactive p-5 text-left flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Staff</span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-end justify-between">
            <div>
              <div className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {loading && !data ? '—' : data?.kpis.activeStaff ?? 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">Stored in local SQLite</div>
            </div>
            <span className="text-xs font-medium text-teal-700 inline-flex items-center gap-0.5">
              View <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        <button
          onClick={() => onNavigate?.('SITES')}
          className="erp-card erp-card-interactive p-5 text-left flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Sites</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-end justify-between">
            <div>
              <div className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {loading && !data ? '—' : data?.kpis.activeSites ?? 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">Linked to client accounts</div>
            </div>
            <span className="text-xs font-medium text-slate-600 inline-flex items-center gap-0.5">
              Manage <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        <button
          onClick={() => onNavigate?.('CLIENTS')}
          className="erp-card erp-card-interactive p-5 text-left flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Clients</span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-end justify-between">
            <div>
              <div className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {loading && !data ? '—' : data?.kpis.activeClients ?? 0}
              </div>
              <div className="text-xs text-slate-500 mt-1">Active service contracts</div>
            </div>
            <span className="text-xs font-medium text-slate-600 inline-flex items-center gap-0.5">
              Directory <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        <button
          onClick={scrollToCompliance}
          className="erp-card erp-card-interactive p-5 text-left flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Expiry Alerts</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-end justify-between">
            <div>
              <div className="text-3xl font-semibold tracking-tight text-red-600 tabular-nums">
                {loading && !data ? '—' : totalAlerts}
              </div>
              <div className="text-xs text-slate-500 mt-1">Expiring within 90 days</div>
            </div>
            <span className="text-xs font-medium text-red-600 inline-flex items-center gap-0.5">
              Review <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>
      </div>

      {/* CURRENT SHIFTS SCHEDULE */}
      <section className="erp-card overflow-hidden">
        <div className="erp-panel-header">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-teal-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Current Shifts — {shiftDate}
              </h2>
              <p className="text-xs text-slate-500">Live shift schedule from local database</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={shiftSearch}
                onChange={(e) => setShiftSearch(e.target.value)}
                placeholder="Filter site or guard..."
                className="h-8 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg w-44 focus:bg-white"
              />
            </div>
            <select
              value={shiftStatus}
              onChange={(e) => setShiftStatus(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
            >
              <option>All Statuses</option>
              <option>Confirmed</option>
              <option>Unconfirmed</option>
              <option>InProgress</option>
            </select>
            <input
              type="date"
              value={shiftDate}
              onChange={(e) => setShiftDate(e.target.value)}
              className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-mono"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4">Client</th>
                <th className="py-2.5 px-4">Site</th>
                <th className="py-2.5 px-4">Post Code</th>
                <th className="py-2.5 px-4">Time</th>
                <th className="py-2.5 px-4">Hours</th>
                <th className="py-2.5 px-4">Employee</th>
                <th className="py-2.5 px-4">SIA License</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filteredShifts.length > 0 ? (
                filteredShifts.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-medium text-slate-900">{s.client}</td>
                    <td className="py-3 px-4 text-slate-700">{s.site}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{s.postcode}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">
                      {s.startTime} – {s.endTime}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{s.hours}h</td>
                    <td className="py-3 px-4 text-slate-800">{s.employee}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{s.siaNumber}</td>
                    <td className="py-3 px-4">
                      <span className="erp-pill-active">{s.status}</span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-2">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center">
                        <CalendarDays className="w-5 h-5" />
                      </div>
                      <div className="text-sm font-medium text-slate-800">
                        No shifts scheduled for {shiftDate}
                      </div>
                      <p className="text-xs text-slate-500">
                        Assign guards to client sites from the Roster module or select another date.
                      </p>
                      <button
                        onClick={() => onNavigate?.('ROSTER')}
                        className="erp-btn-secondary mt-2"
                      >
                        Go to Roster
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* UNIFIED COMPLIANCE & EXPIRY WATCHLIST */}
      <section id="compliance-watchlist" className="erp-card overflow-hidden scroll-mt-20">
        <div className="erp-panel-header">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Compliance &amp; Document Expiry Watchlist
              </h2>
              <p className="text-xs text-slate-500">
                Employees with expired or expiring credentials (within 90 days)
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={expirySearch}
              onChange={(e) => setExpirySearch(e.target.value)}
              placeholder="Search employee or ID..."
              className="h-8 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg w-56 focus:bg-white"
            />
          </div>
        </div>

        <div className="px-5 pt-3 pb-0 border-b border-slate-200/80 flex items-center gap-2 overflow-x-auto bg-slate-50/40">
          {(
            [
              { id: 'SIA', label: 'SIA Licenses', count: siaList.length },
              { id: 'VISA', label: 'Visas', count: visaList.length },
              { id: 'PASSPORT', label: 'Passports', count: passportList.length },
              { id: 'SHARECODE', label: 'Share Codes', count: shareCodeList.length },
            ] as const
          ).map((tab) => {
            const active = expiryTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setExpiryTab(tab.id)}
                className={`pb-2.5 px-3 text-xs font-medium inline-flex items-center gap-2 border-b-2 whitespace-nowrap ${
                  active
                    ? 'border-slate-900 text-slate-900 font-semibold'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-semibold tabular-nums ${
                    active ? 'bg-red-100 text-red-700' : 'bg-slate-200/70 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-4 w-12">#</th>
                <th className="py-2.5 px-4">Employee</th>
                <th className="py-2.5 px-4">Contact</th>
                <th className="py-2.5 px-4">Document / ID</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Expiry Date</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {expiryTab === 'SIA' &&
                (filteredExpiry as typeof siaList).map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 text-slate-400 font-mono text-xs">{row.id}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{row.name}</td>
                    <td className="py-3 px-4 text-slate-600 font-mono text-xs">{row.contact}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{row.siaNo}</td>
                    <td className="py-3 px-4 text-slate-600">{row.siaType}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{row.expiry}</td>
                    <td className="py-3 px-4">
                      <span className="erp-pill-danger">{row.status}</span>
                    </td>
                  </tr>
                ))}

              {expiryTab !== 'SIA' &&
                (filteredExpiry as typeof visaList).map((row) => (
                  <tr key={row.sno} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 text-slate-400 font-mono text-xs">{row.sno}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">{row.name}</td>
                    <td className="py-3 px-4 text-slate-600 font-mono text-xs">{row.contact}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{row.docNo}</td>
                    <td className="py-3 px-4 text-slate-600">{row.subType}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{row.expiry}</td>
                    <td className="py-3 px-4">
                      <span className="erp-pill-danger">{row.status}</span>
                    </td>
                  </tr>
                ))}

              {filteredExpiry.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    No expiring documents in this category.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ANALYTICS ROW */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="erp-card p-5 xl:col-span-2 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Operational Volume</h3>
              <p className="text-xs text-slate-500">Hours and shifts across {selectedBranchName}</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-600" />
                Hours
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-800" />
                Shifts
              </span>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={historyData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="hoursFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="Hours" stroke="#0F766E" strokeWidth={2} fill="url(#hoursFill)" />
                <Area type="monotone" dataKey="Shifts" stroke="#0F172A" strokeWidth={1.75} fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-5">
          <div className="erp-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-900">Recent Events</h3>
              </div>
              <button
                onClick={() => onNavigate?.('EVENTS')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                View all
              </button>
            </div>
            {data?.events && data.events.length > 0 ? (
              <div className="space-y-2">
                {data.events.map((ev) => (
                  <div key={ev.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs">
                    <div className="flex justify-between font-medium text-slate-800">
                      <span>{ev.eventType}</span>
                      <span className="text-slate-400">{ev.siteName}</span>
                    </div>
                    <p className="text-slate-500 truncate mt-0.5">{ev.description}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg bg-slate-50 border border-slate-200/70 p-6 text-center space-y-1.5">
                <div className="text-xs font-medium text-slate-700">No incident logs recorded</div>
                <p className="text-[11.5px] text-slate-500">
                  Escalations and call-out alerts appear here in real time.
                </p>
              </div>
            )}
          </div>

          <div className="erp-card p-5 space-y-3.5 bg-slate-900 text-white border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">SiraO Operations Support</h3>
                <p className="text-xs text-slate-400 mt-0.5">Offline desktop edition &middot; Local SQLite</p>
              </div>
              <div className="w-8 h-8 rounded-lg bg-white/10 text-teal-300 flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onNavigate?.('REPORTS')}
                className="bg-white/10 hover:bg-white/15 text-white text-xs font-medium py-2 px-3 rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Headphones className="w-3.5 h-3.5 text-teal-300" />
                Audit Reports
              </button>
              <a
                href={`mailto:${data?.companyEmail || ''}?subject=SiraO%20ERP%20Support`}
                className="bg-white/10 hover:bg-white/15 text-white text-xs font-medium py-2 px-3 rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-teal-300" />
                Email Team
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* DEMOGRAPHICS */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="erp-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-900">Weekly Shifts</h4>
            <span className="text-[11px] font-mono text-slate-400">7 days</span>
          </div>
          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 6, right: 0, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 12]} tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="Hours" fill="#0F766E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="erp-card p-5 space-y-3">
          <h4 className="text-xs font-semibold text-slate-900">Employment Type</h4>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.demographics.employmentType || [{ name: 'Operational', value: 1, color: '#0F766E' }]}
                  cx="50%"
                  cy="50%"
                  innerRadius={36}
                  outerRadius={54}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {(data?.demographics.employmentType || [{ color: '#0F766E' }]).map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="erp-card p-5 space-y-3">
          <h4 className="text-xs font-semibold text-slate-900">SIA Licenses</h4>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.demographics.siaLicenses || [{ name: 'Door Supervision', value: 1, color: '#0F172A' }]}
                  cx="50%"
                  cy="50%"
                  innerRadius={36}
                  outerRadius={54}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {(data?.demographics.siaLicenses || [{ color: '#0F172A' }]).map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="erp-card p-5 space-y-3">
          <h4 className="text-xs font-semibold text-slate-900">Training Certifications</h4>
          <div className="h-40 flex items-center justify-center">
            {trainingData.length === 0 ? (
              <span className="text-xs text-slate-400">No training records yet</span>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={trainingData} cx="50%" cy="50%" innerRadius={36} outerRadius={54} paddingAngle={3} dataKey="value">
                    {trainingData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
