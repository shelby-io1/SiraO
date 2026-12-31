'use client'

import { useState, useEffect, useRef } from 'react'
import {
  Menu,
  Search,
  Headphones,
  Shield,
  ChevronRight,
  X,
  HardDrive,
  Mail,
  Phone,
  MapPin,
  User,
  AtSign,
  Bell,
  Send,
} from 'lucide-react'
import { toast } from 'sonner'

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
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [alerts, setAlerts] = useState<
    { id: string; severity: 'critical' | 'warning' | 'info'; title: string; detail: string; tab: string }[]
  >([])
  const [alertCount, setAlertCount] = useState(0)
  const [dispatchingAlerts, setDispatchingAlerts] = useState(false)
  const [threatLevel, setThreatLevel] = useState<string>('None')

  const handleDispatchReminders = async () => {
    setDispatchingAlerts(true)
    try {
      const res = await fetch('/api/alerts/dispatch', { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        toast.success(data.message || 'Renewal reminders dispatched.')
      } else {
        toast.error(data.error || 'Unable to dispatch reminders.')
      }
    } catch {
      toast.error('Network error while dispatching reminders.')
    } finally {
      setDispatchingAlerts(false)
    }
  }
  const searchRef = useRef<HTMLDivElement>(null)
  const alertsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.threatLevel) setThreatLevel(d.threatLevel)
      })
      .catch(() => {})
    fetch('/api/alerts')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setAlerts(d.alerts || [])
          setAlertCount(d.totalCount || 0)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!supportOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSupportOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [supportOpen])

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false)
      }
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false)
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

          <div ref={alertsRef} className="relative">
            <button
              type="button"
              onClick={() => setAlertsOpen((v) => !v)}
              className="relative h-8 w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 flex items-center justify-center"
              title="Notifications & Compliance Alerts"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {alertCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-semibold flex items-center justify-center">
                  {alertCount > 9 ? '9+' : alertCount}
                </span>
              )}
            </button>
            {alertsOpen && (
              <div className="absolute right-0 mt-1.5 w-80 bg-white border border-slate-200 rounded-xl shadow-popover overflow-hidden z-50 erp-popover-enter">
                <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">Alerts &amp; Reminders</span>
                  <span className="text-[11px] font-mono text-slate-400">{alertCount} active</span>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {alerts.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-400">
                      All clear — no expiring docs or missed calls.
                    </div>
                  ) : (
                    alerts.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setAlertsOpen(false)
                          onTabChange(a.tab)
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-slate-50 flex items-start gap-2.5"
                      >
                        <span
                          className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                            a.severity === 'critical'
                              ? 'bg-rose-500'
                              : a.severity === 'warning'
                                ? 'bg-amber-500'
                                : 'bg-sky-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-900 truncate">{a.title}</div>
                          <div className="text-[11px] text-slate-500 truncate">{a.detail}</div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
                <div className="px-3.5 py-2.5 border-t border-slate-100 bg-slate-50/70">
                  <button
                    type="button"
                    disabled={dispatchingAlerts}
                    onClick={handleDispatchReminders}
                    className="w-full h-8 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {dispatchingAlerts ? 'Sending...' : 'Send Renewal Reminders'}
                  </button>
                </div>
              </div>
            )}
          </div>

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

      {/* SUPPORT & DEVELOPER DETAILS MODAL */}
      {supportOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSupportOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden erp-popover-enter"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dark Executive Header */}
            <div className="relative bg-slate-900 px-6 py-5 border-b-2 border-teal-500">
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                aria-label="Close support dialog"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-3.5 pr-8">
                <img
                  src="/logo.png"
                  alt="SiraO Security ERP"
                  className="w-11 h-11 rounded-xl object-cover shadow-md ring-2 ring-teal-500/40 shrink-0"
                />
                <div>
                  <h3 className="text-[15px] font-semibold text-white tracking-tight">
                    SiraO Support
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    System Status &amp; Developer Details
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* System Info */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <HardDrive className="w-4 h-4 text-teal-600" />
                    Local SQLite Database
                  </span>
                  <span className="erp-pill-active">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                    Connected
                  </span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-slate-500">
                  Running in <span className="font-medium text-slate-700">Offline Desktop Mode</span>. All operational records are stored locally in{' '}
                  <code className="font-mono text-[11px] bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-700">
                    prisma/indel.db
                  </code>.
                </p>
              </div>

              {/* Developer Details (no action buttons — pure details) */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-1 rounded-full bg-teal-500" />
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Developer Details
                  </h4>
                </div>

                <div className="rounded-xl border border-slate-200/90 divide-y divide-slate-100 bg-white overflow-hidden">
                  <div className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-medium uppercase tracking-wide text-slate-400">
                        Developer
                      </div>
                      <div className="text-[13px] font-semibold text-slate-900">
                        Shahid Zahoor Khan
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-medium uppercase tracking-wide text-slate-400">
                        Phone
                      </div>
                      <div className="text-[13px] font-mono font-medium text-slate-800 select-all">
                        03008307918
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-medium uppercase tracking-wide text-slate-400">
                        Location
                      </div>
                      <div className="text-[13px] font-medium text-slate-800">
                        Pakistan
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-medium uppercase tracking-wide text-slate-400">
                        Email
                      </div>
                      <div className="text-[13px] font-medium text-slate-800 break-all select-all">
                        shahikhan2022@gmail.com
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 px-4 py-3">
                    <div className="w-8 h-8 rounded-lg bg-pink-50 text-pink-600 flex items-center justify-center shrink-0">
                      <AtSign className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10.5px] font-medium uppercase tracking-wide text-slate-400">
                        Instagram
                      </div>
                      <div className="text-[13px] font-mono font-medium text-slate-800 select-all">
                        shahi.khan.io1
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
