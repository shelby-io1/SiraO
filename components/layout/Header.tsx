'use client'

import { useState, useEffect, useRef } from 'react'
import { Menu, Search, Headphones, Shield, ChevronRight, X, HardDrive, Mail } from 'lucide-react'

interface HeaderProps {
  activeTab: string
  activeSubTab?: string
  workforceType?: 'EMPLOYEES' | 'SUBCONTRACTORS'
  financeType?: 'INVOICE' | 'PAYROLL'
  onOpenMobileMenu?: () => void
  onTabChange: (tabId: string, subType?: string) => void
}

interface SearchHit {
  type: string
  title: string
  subtitle: string
  tab: string
  subType?: string
}

const tabLabels: Record<string, string> = {
  DASHBOARD: 'Dashboard',
  WORKFORCE: 'Workforce',
  CLIENTS: 'Clients',
  SITES: 'Sites',
  ROSTER: 'Roster',
  CALLS: 'Calls',
  EVENTS: 'Events',
  COMPLIANCE: 'Compliance',
  FINANCE: 'Finance',
  REPORTS: 'Reports',
  PERMISSIONS: 'Permissions',
  SETTINGS: 'Settings',
}

export default function Header({
  activeTab,
  workforceType,
  financeType,
  onOpenMobileMenu,
  onTabChange,
}: HeaderProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchHit[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [threatLevel, setThreatLevel] = useState<string>('None')
  const [companyEmail, setCompanyEmail] = useState<string>('')
  const searchRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.threatLevel) setThreatLevel(d.threatLevel)
        if (d?.company?.email) setCompanyEmail(d.company.email)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      setResults([])
      return
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`)
      if (res.ok) {
        const data = await res.json()
        setResults(data.results || [])
        setSearchOpen(true)
      }
    }, 180)
    return () => clearTimeout(timer)
  }, [query])

  const currentLabel = tabLabels[activeTab] || activeTab
  const secondaryLabel =
    activeTab === 'WORKFORCE'
      ? workforceType === 'SUBCONTRACTORS'
        ? 'Subcontractors'
        : 'Employees'
      : activeTab === 'FINANCE'
        ? financeType === 'PAYROLL'
          ? 'Payroll'
          : 'Invoicing'
        : null

  return (
    <>
      <header className="sticky top-0 z-20 h-14 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-6 flex items-center justify-between gap-4">
        {/* LEFT: MOBILE TRIGGER & BREADCRUMB */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          <nav className="flex items-center gap-1.5 text-sm min-w-0" aria-label="Breadcrumb">
            <button
              onClick={() => onTabChange('DASHBOARD')}
              className="text-slate-400 hover:text-slate-700 font-medium hidden sm:inline"
            >
              SiraO
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300 hidden sm:inline shrink-0" />
            <span className="font-semibold text-slate-900 truncate">{currentLabel}</span>
            {secondaryLabel && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                <span className="font-medium text-teal-700 bg-teal-50 border border-teal-200/70 px-2 py-0.5 rounded-md text-xs truncate">
                  {secondaryLabel}
                </span>
              </>
            )}
          </nav>
        </div>

        {/* RIGHT: LIVE GLOBAL SEARCH, THREAT STATUS & SUPPORT */}
        <div className="flex items-center gap-2.5">
          <div className="hidden md:block relative" ref={searchRef}>
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onFocus={() => results.length > 0 && setSearchOpen(true)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search staff, clients, sites, SIA..."
              className="w-64 lg:w-80 pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:bg-white"
            />

            {searchOpen && (
              <div className="absolute right-0 mt-1.5 w-80 bg-white rounded-xl border border-slate-200 shadow-popover py-1.5 z-50 erp-popover-enter">
                {results.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-500 text-center">
                    No matching records for &ldquo;{query}&rdquo;
                  </div>
                ) : (
                  results.map((hit, idx) => (
                    <button
                      key={`${hit.type}-${hit.title}-${idx}`}
                      onClick={() => {
                        setSearchOpen(false)
                        setQuery('')
                        onTabChange(hit.tab, hit.subType)
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-50 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 truncate">{hit.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">{hit.subtitle}</div>
                      </div>
                      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        {hit.type}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <button
            onClick={() => onTabChange('EVENTS')}
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${
              threatLevel === 'Elevated'
                ? 'bg-red-50 border-red-200/80 text-red-800'
                : threatLevel === 'Guarded'
                  ? 'bg-amber-50 border-amber-200/80 text-amber-800'
                  : 'bg-emerald-50 border-emerald-200/80 text-emerald-800'
            }`}
            title="Live threat status derived from open events & callouts"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                threatLevel === 'Elevated'
                  ? 'bg-red-500'
                  : threatLevel === 'Guarded'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
            />
            <Shield className="w-3.5 h-3.5" />
            <span>Threat: {threatLevel}</span>
          </button>

          <button
            onClick={() => setSupportOpen(true)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 text-xs font-medium inline-flex items-center gap-1.5"
            title="Offline Diagnostics & Support"
          >
            <Headphones className="w-3.5 h-3.5 text-slate-500" />
            <span className="hidden sm:inline">Support</span>
          </button>
        </div>
      </header>

      {/* SUPPORT & OFFLINE STATUS MODAL */}
      {supportOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Headphones className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-semibold text-slate-900">SiraO Support &amp; System Info</h3>
              </div>
              <button onClick={() => setSupportOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-600">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                  <HardDrive className="w-4 h-4 text-teal-600" /> Local SQLite Database
                </span>
                <span className="erp-pill-active">Connected</span>
              </div>
              <p>
                Running in <strong>Offline Desktop Mode</strong>. All employees, sites, shifts, invoices, payroll runs, and audit logs are stored locally in <code className="font-mono bg-slate-100 px-1 rounded">prisma/indel.db</code>.
              </p>
              <div className="pt-2 flex gap-2">
                <a
                  href={`mailto:${companyEmail || ''}?subject=SiraO%20ERP%20Support`}
                  className="erp-btn-primary flex-1"
                >
                  <Mail className="w-3.5 h-3.5" /> Email Support
                </a>
                <button onClick={() => setSupportOpen(false)} className="erp-btn-secondary">
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
