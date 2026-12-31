'use client'

import { useState, useEffect } from 'react'
import LoginScreen, { type ClientAuthUser } from '@/components/auth/LoginScreen'
import Sidebar from '@/components/layout/Sidebar'
import Header from '@/components/layout/Header'
import SubSidebar from '@/components/layout/SubSidebar'
import DashboardModule from '@/components/dashboard/DashboardModule'
import WorkforceModule from '@/components/workforce/WorkforceModule'
import SubcontractorsModule from '@/components/workforce/SubcontractorsModule'
import ClientsModule from '@/components/clients/ClientsModule'
import SitesModule from '@/components/sites/SitesModule'
import RosterModule from '@/components/roster/RosterModule'
import CallsModule from '@/components/calls/CallsModule'
import EventsModule from '@/components/events/EventsModule'
import ComplianceModule from '@/components/compliance/ComplianceModule'
import FinanceModule from '@/components/finance/FinanceModule'
import ReportsModule from '@/components/reports/ReportsModule'
import PermissionsModule from '@/components/permissions/PermissionsModule'
import SettingsModule from '@/components/settings/SettingsModule'

export default function IndelERP() {
  const [user, setUser] = useState<ClientAuthUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [activeMainTab, setActiveMainTab] = useState('DASHBOARD')
  const [activeSubTab, setActiveSubTab] = useState('VIEW')
  const [workforceType, setWorkforceType] = useState<'EMPLOYEES' | 'SUBCONTRACTORS'>('EMPLOYEES')
  const [financeType, setFinanceType] = useState<'INVOICE' | 'PAYROLL'>('INVOICE')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    fetch('/api/auth/me', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data) => setUser(data.user || null))
      .catch(() => setUser(null))
      .finally(() => {
        clearTimeout(timer)
        setAuthLoading(false)
      })
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [])

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
    setUser(null)
    setActiveMainTab('DASHBOARD')
  }

  const handleTabChange = (tabId: string, subType?: string) => {
    setActiveMainTab(tabId)
    if (tabId === 'ROSTER') {
      setActiveSubTab('CLIENT_ROSTER')
    } else if (tabId === 'EVENTS') {
      setActiveSubTab('EVENTS')
    } else if (tabId === 'PERMISSIONS') {
      setActiveSubTab('USERS')
    } else if (tabId === 'SETTINGS') {
      setActiveSubTab('COMPANY')
    } else if (tabId === 'FINANCE') {
      if (subType === 'PAYROLL') {
        setFinanceType('PAYROLL')
        setActiveSubTab('MANAGE_PAYROLL')
      } else {
        setFinanceType('INVOICE')
        setActiveSubTab('INVOICES')
      }
    } else {
      setActiveSubTab('VIEW')
    }
    if (tabId === 'WORKFORCE' && subType) {
      setWorkforceType(subType as 'EMPLOYEES' | 'SUBCONTRACTORS')
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-500 text-xs">
          <img
            src="/logo.png"
            alt="SiraO Security ERP"
            className="w-10 h-10 rounded-xl object-cover shadow-md animate-pulse"
          />
          <span>Loading SiraO Security ERP...</span>
        </div>
      </div>
    )
  }

  if (!user) {
    return <LoginScreen onSuccess={(loggedInUser) => setUser(loggedInUser)} />
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900">
      {/* PRIMARY COLLAPSIBLE SIDEBAR */}
      <Sidebar
        activeTab={activeMainTab}
        workforceType={workforceType}
        financeType={financeType}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        user={user}
        onLogout={handleLogout}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onTabChange={handleTabChange}
      />

      {/* RIGHT WORKSPACE COLUMN */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* STICKY TOP COMMAND BAR */}
        <Header
          activeTab={activeMainTab}
          activeSubTab={activeSubTab}
          workforceType={workforceType}
          financeType={financeType}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onTabChange={handleTabChange}
        />

        {/* CONTEXTUAL HORIZONTAL SUB-NAVIGATION */}
        <SubSidebar
          mainTab={activeMainTab}
          activeSubTab={activeSubTab}
          onSubTabChange={setActiveSubTab}
          workforceType={workforceType}
          financeType={financeType}
        />

        {/* MAIN WORKSPACE CONTENT */}
        <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-6 space-y-6">
          {activeMainTab === 'DASHBOARD' && (
            <DashboardModule onNavigate={handleTabChange} />
          )}
          {activeMainTab === 'WORKFORCE' && (
            workforceType === 'EMPLOYEES' ? (
              <WorkforceModule activeSubTab={activeSubTab} onSubTabChange={setActiveSubTab} />
            ) : (
              <SubcontractorsModule activeSubTab={activeSubTab} onSubTabChange={setActiveSubTab} />
            )
          )}
          {activeMainTab === 'CLIENTS' && (
            <ClientsModule activeSubTab={activeSubTab} onSubTabChange={setActiveSubTab} />
          )}
          {activeMainTab === 'SITES' && (
            <SitesModule activeSubTab={activeSubTab} onSubTabChange={setActiveSubTab} />
          )}
          {activeMainTab === 'ROSTER' && (
            <RosterModule activeSubTab={activeSubTab} onSubTabChange={setActiveSubTab} />
          )}
          {activeMainTab === 'CALLS' && <CallsModule />}
          {activeMainTab === 'EVENTS' && (
            <EventsModule activeSubTab={activeSubTab} onSubTabChange={setActiveSubTab} />
          )}
          {activeMainTab === 'FINANCE' && (
            <FinanceModule
              activeSubTab={activeSubTab}
              financeType={financeType}
              onSubTabChange={setActiveSubTab}
            />
          )}
          {activeMainTab === 'REPORTS' && <ReportsModule />}
          {activeMainTab === 'PERMISSIONS' && (
            <PermissionsModule activeSubTab={activeSubTab} onSubTabChange={setActiveSubTab} />
          )}
          {activeMainTab === 'SETTINGS' && (
            <SettingsModule activeSubTab={activeSubTab} onSubTabChange={setActiveSubTab} />
          )}

          {/* COMPLIANCE HUB */}
          {activeMainTab === 'COMPLIANCE' && <ComplianceModule />}
        </main>

        {/* SUBTLE FOOTER */}
        <footer className="border-t border-slate-200/70 bg-white/60 px-6 py-3 text-xs text-slate-400 flex flex-wrap justify-between items-center gap-2">
          <span>Terms of Use &middot; SiraO Security Operations</span>
          <span>SiraO ERP &copy; 2026</span>
        </footer>
      </div>
    </div>
  )
}
