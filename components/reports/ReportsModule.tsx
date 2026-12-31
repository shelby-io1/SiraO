'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Plus,
  Minus,
  Search,
  ArrowLeft,
  Download,
  FileDown,
  FileSpreadsheet,
  RefreshCw,
  Users,
  FileText,
  List,
  Calendar,
  User,
  ShieldCheck,
  DollarSign,
  Clock,
  BookOpen,
  BarChart3,
  ChevronsUpDown,
  X,
} from 'lucide-react'
import { REPORT_CATEGORIES, type ReportItemDef, type ReportCategoryDef } from '@/lib/reportCatalog'
import {
  exportReportCsv,
  exportReportExcel,
  exportReportPdf,
  type ExportCompanyInfo,
} from '@/lib/reportExport'

interface FilterOption {
  id: string
  name: string
  code?: string
  siteGroup?: string | null
}

interface SummaryStat {
  label: string
  value: string
}

function ReportIcon({ type }: { type: ReportItemDef['icon'] }) {
  const cls = 'w-4 h-4 text-white'
  switch (type) {
    case 'users':
      return <Users className={cls} />
    case 'user':
      return <User className={cls} />
    case 'list':
      return <List className={cls} />
    case 'calendar':
      return <Calendar className={cls} />
    case 'search':
      return <Search className={cls} />
    case 'shield':
      return <ShieldCheck className={cls} />
    case 'dollar':
      return <DollarSign className={cls} />
    case 'clock':
      return <Clock className={cls} />
    case 'book':
      return <BookOpen className={cls} />
    default:
      return <FileText className={cls} />
  }
}

export default function ReportsModule() {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [activeSelection, setActiveSelection] = useState<{
    category: ReportCategoryDef
    report: ReportItemDef
  } | null>(null)

  // Report viewer state
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [branchId, setBranchId] = useState('')
  const [clientId, setClientId] = useState('')
  const [siteId, setSiteId] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [filterMeta, setFilterMeta] = useState<{
    company: ExportCompanyInfo | null
    branches: FilterOption[]
    clients: FilterOption[]
    sites: FilterOption[]
    employees: FilterOption[]
  }>({ company: null, branches: [], clients: [], sites: [], employees: [] })

  const [columns, setColumns] = useState<string[]>([])
  const [rows, setRows] = useState<string[][]>([])
  const [summary, setSummary] = useState<SummaryStat[]>([])
  const [loading, setLoading] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)

  // Load filter dropdown options once
  useEffect(() => {
    fetch('/api/reports?meta=filters')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setFilterMeta({
            company: d.company || null,
            branches: d.branches || [],
            clients: d.clients || [],
            sites: d.sites || [],
            employees: d.employees || [],
          })
        }
      })
      .catch(() => {})
  }, [])

  const loadReport = useCallback(async () => {
    if (!activeSelection) return
    setLoading(true)
    try {
      const qs = new URLSearchParams({ type: activeSelection.report.id })
      if (dateFrom) qs.set('dateFrom', dateFrom)
      if (dateTo) qs.set('dateTo', dateTo)
      if (branchId) qs.set('branchId', branchId)
      if (clientId) qs.set('clientId', clientId)
      if (siteId) qs.set('siteId', siteId)
      if (employeeId) qs.set('employeeId', employeeId)

      const res = await fetch(`/api/reports?${qs.toString()}`)
      if (res.ok) {
        const data = await res.json()
        setColumns(data.columns || [])
        setRows(data.rows || [])
        setSummary(data.summary || [])
      }
    } finally {
      setLoading(false)
    }
  }, [activeSelection, dateFrom, dateTo, branchId, clientId, siteId, employeeId])

  useEffect(() => {
    if (activeSelection) {
      loadReport()
    }
  }, [activeSelection, loadReport])

  const openReport = (category: ReportCategoryDef, report: ReportItemDef) => {
    setDateFrom('')
    setDateTo('')
    setClientId('')
    setSiteId('')
    setEmployeeId('')
    setColumns([])
    setRows([])
    setSummary([])
    setActiveSelection({ category, report })
  }

  const toggleCategory = (catId: string) => {
    setExpanded((prev) => ({ ...prev, [catId]: !prev[catId] }))
  }

  const allExpanded = useMemo(
    () => REPORT_CATEGORIES.every((c) => expanded[c.id]),
    [expanded]
  )

  const toggleExpandAll = () => {
    const next = !allExpanded
    const map: Record<string, boolean> = {}
    for (const c of REPORT_CATEGORIES) {
      map[c.id] = next
    }
    setExpanded(map)
  }

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return REPORT_CATEGORIES
    return REPORT_CATEGORIES.map((cat) => ({
      ...cat,
      reports: cat.reports.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          cat.title.toLowerCase().includes(q)
      ),
    })).filter((cat) => cat.reports.length > 0)
  }, [searchQuery])

  const buildExportPayload = () => {
    if (!activeSelection) return null
    const selectedClient = filterMeta.clients.find((c) => c.id === clientId)
    const selectedSite = filterMeta.sites.find((s) => s.id === siteId)
    const selectedEmployee = filterMeta.employees.find((e) => e.id === employeeId)
    return {
      reportId: activeSelection.report.id,
      reportCode: activeSelection.report.code,
      reportTitle: activeSelection.report.title,
      categoryTitle: activeSelection.category.title,
      columns,
      rows,
      summary,
      company: filterMeta.company,
      filters: {
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        clientCode: selectedClient?.code,
        clientName: selectedClient?.name,
        siteName: selectedSite?.name,
        siteGroup: selectedSite?.siteGroup || undefined,
        employeeName: selectedEmployee?.name,
      },
    }
  }

  const exportCsv = () => {
    const payload = buildExportPayload()
    if (!payload) return
    exportReportCsv(payload)
  }

  const exportExcel = async () => {
    const payload = buildExportPayload()
    if (!payload) return
    await exportReportExcel(payload)
  }

  const exportPdf = async () => {
    const payload = buildExportPayload()
    if (!payload) return
    setExportingPdf(true)
    try {
      await exportReportPdf(payload)
    } finally {
      setExportingPdf(false)
    }
  }

  // =========================================================================
  // REPORT VIEWER
  // =========================================================================
  if (activeSelection) {
    const { category, report } = activeSelection
    const hasActiveFilters = Boolean(dateFrom || dateTo || branchId || clientId || siteId || employeeId)

    return (
      <div className="space-y-5">
        {/* TOP HEADER & ACTIONS */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setActiveSelection(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Reports Catalog
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold text-slate-900">{report.title}</h1>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-mono font-medium text-slate-600">
                {report.code}
              </span>
              <span className="text-xs text-slate-400">&middot; {category.title}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={loadReport} className="erp-btn-secondary h-9">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={rows.length === 0}
              className="erp-btn-secondary h-9 disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-teal-600" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={exportExcel}
              disabled={rows.length === 0}
              className="erp-btn-secondary h-9 disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={exportPdf}
              disabled={rows.length === 0 || exportingPdf}
              className="erp-btn-primary h-9 disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              {exportingPdf ? 'Exporting PDF...' : 'Export PDF'}
            </button>
          </div>
        </div>

        {/* FILTER BAR */}
        {(report.supportsDateRange ||
          report.supportsClientFilter ||
          report.supportsSiteFilter ||
          report.supportsEmployeeFilter) && (
          <div className="erp-card p-4 flex flex-wrap items-end gap-3">
            {filterMeta.branches.length > 0 && (
              <div className="space-y-1 min-w-[160px]">
                <label className="text-[11px] font-medium text-slate-500">Branch</label>
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="">All Branches</option>
                  {filterMeta.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {report.supportsDateRange && (
              <>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">From Date</label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="block h-9 px-2.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-500">To Date</label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="block h-9 px-2.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </>
            )}

            {report.supportsClientFilter && (
              <div className="space-y-1 min-w-[180px]">
                <label className="text-[11px] font-medium text-slate-500">Client</label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="">All Clients</option>
                  {filterMeta.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {report.supportsSiteFilter && (
              <div className="space-y-1 min-w-[180px]">
                <label className="text-[11px] font-medium text-slate-500">Site</label>
                <select
                  value={siteId}
                  onChange={(e) => setSiteId(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="">All Sites</option>
                  {filterMeta.sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {report.supportsEmployeeFilter && (
              <div className="space-y-1 min-w-[200px]">
                <label className="text-[11px] font-medium text-slate-500">Employee</label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-lg"
                >
                  <option value="">All Employees</option>
                  {filterMeta.employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('')
                  setDateTo('')
                  setBranchId('')
                  setClientId('')
                  setSiteId('')
                  setEmployeeId('')
                }}
                className="h-9 px-3 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Clear
              </button>
            )}
          </div>
        )}

        {/* SUMMARY KPI STRIP */}
        {summary.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {summary.map((stat) => (
              <div key={stat.label} className="erp-card px-4 py-3">
                <div className="text-[11px] font-medium text-slate-500">{stat.label}</div>
                <div className="text-lg font-semibold text-slate-900 font-mono mt-0.5">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* DATA TABLE */}
        <div className="erp-card overflow-hidden">
          <div className="erp-panel-header">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                {report.title} ({report.code})
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-500">{rows.length} rows</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {columns.map((col) => (
                    <th key={col} className="py-2.5 px-4 whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, columns.length)}
                      className="py-12 text-center text-xs text-slate-400"
                    >
                      Running report query...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, columns.length)}
                      className="py-12 text-center text-xs text-slate-500"
                    >
                      No records found matching the current filters.
                    </td>
                  </tr>
                ) : (
                  rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // ACCORDION REPORTS CATALOG (Matches Indel Reference Layout)
  // =========================================================================
  const totalReports = REPORT_CATEGORIES.reduce((sum, c) => sum + c.reports.length, 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Reports</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {totalReports} operational, roster, finance, HR, compliance, and audit reports across{' '}
            {REPORT_CATEGORIES.length} categories
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search report name or code..."
              className="w-60 sm:w-72 h-9 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg placeholder:text-slate-400"
            />
          </div>
          <button
            type="button"
            onClick={toggleExpandAll}
            className="erp-btn-secondary h-9 text-xs"
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
            {allExpanded ? 'Collapse All' : 'Expand All'}
          </button>
        </div>
      </div>

      {filteredCategories.length === 0 ? (
        <div className="erp-card p-10 text-center text-xs text-slate-500">
          No reports matching &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredCategories.map((cat) => {
            const isOpen = Boolean(searchQuery.trim()) || Boolean(expanded[cat.id])
            return (
              <div
                key={cat.id}
                className="bg-white rounded-lg border border-slate-200/90 shadow-xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded flex items-center justify-center text-slate-500">
                      {isOpen ? (
                        <Minus className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <span className="text-[12.5px] font-semibold tracking-wide text-indigo-950">
                      {cat.title}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {cat.reports.length} {cat.reports.length === 1 ? 'report' : 'reports'}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-200/80 divide-y divide-slate-100">
                    {cat.reports.map((report) => (
                      <button
                        key={report.id}
                        type="button"
                        onClick={() => openReport(cat, report)}
                        className="w-full px-5 py-3 flex items-center gap-3.5 text-left hover:bg-slate-50/90 transition-colors group"
                      >
                        <span
                          className={`w-7 h-7 rounded-full ${report.color} flex items-center justify-center shrink-0 shadow-xs`}
                        >
                          <ReportIcon type={report.icon} />
                        </span>
                        <span className="text-xs font-medium text-sky-700 group-hover:text-sky-900 group-hover:underline">
                          {report.title}{' '}
                          <span className="text-sky-600/80 font-normal">({report.code})</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
