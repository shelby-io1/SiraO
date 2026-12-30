'use client'

import { useState } from 'react'
import {
  LayoutDashboard,
  Users,
  Building2,
  MapPin,
  CalendarDays,
  PhoneCall,
  Bell,
  ShieldCheck,
  Wallet,
  BarChart3,
  KeyRound,
  Settings,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  X,
  HardDrive,
} from 'lucide-react'
import type { ClientAuthUser } from '@/components/auth/LoginScreen'

interface SidebarProps {
  activeTab: string
  workforceType: 'EMPLOYEES' | 'SUBCONTRACTORS'
  financeType: 'INVOICE' | 'PAYROLL'
  collapsed: boolean
  mobileOpen: boolean
  user?: ClientAuthUser | null
  onLogout?: () => void
  onToggleCollapse: () => void
  onCloseMobile: () => void
  onTabChange: (tabId: string, subType?: string) => void
}

interface NavGroup {
  title: string
  items: {
    id: string
    label: string
    icon: any
    children?: { id: string; subType: string; label: string }[]
  }[]
}

const navGroups: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { id: 'DASHBOARD', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    title: 'Operations',
    items: [
      { id: 'ROSTER', label: 'Roster', icon: CalendarDays },
      { id: 'SITES', label: 'Sites', icon: MapPin },
      { id: 'CALLS', label: 'Calls', icon: PhoneCall },
      { id: 'EVENTS', label: 'Events', icon: Bell },
    ],
  },
  {
    title: 'People & Accounts',
    items: [
      {
        id: 'WORKFORCE',
        label: 'Workforce',
        icon: Users,
        children: [
          { id: 'WORKFORCE', subType: 'EMPLOYEES', label: 'Employees' },
          { id: 'WORKFORCE', subType: 'SUBCONTRACTORS', label: 'Subcontractors' },
        ],
      },
      { id: 'CLIENTS', label: 'Clients', icon: Building2 },
    ],
  },
  {
    title: 'Finance & Governance',
    items: [
      {
        id: 'FINANCE',
        label: 'Finance',
        icon: Wallet,
        children: [
          { id: 'FINANCE', subType: 'INVOICE', label: 'Invoicing' },
          { id: 'FINANCE', subType: 'PAYROLL', label: 'Payroll' },
        ],
      },
      { id: 'COMPLIANCE', label: 'Compliance', icon: ShieldCheck },
      { id: 'REPORTS', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    title: 'Administration',
    items: [
      { id: 'PERMISSIONS', label: 'Permissions', icon: KeyRound },
      { id: 'SETTINGS', label: 'Settings', icon: Settings },
    ],
  },
]

export default function Sidebar({
  activeTab,
  workforceType,
  financeType,
  collapsed,
  mobileOpen,
  user,
  onLogout,
  onToggleCollapse,
  onCloseMobile,
  onTabChange,
}: SidebarProps) {
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    WORKFORCE: true,
    FINANCE: true,
  })

  const canAccessTab = (tabId: string) => {
    if (!user) return true
    if (user.role === 'ADMIN' || user.permissions.includes('*')) return true
    const permMap: Record<string, string> = {
      DASHBOARD: 'dashboard:read',
      WORKFORCE: 'workforce:read',
      CLIENTS: 'clients:read',
      SITES: 'sites:read',
      ROSTER: 'roster:read',
      CALLS: 'calls:read',
      EVENTS: 'events:read',
      COMPLIANCE: 'compliance:read',
      FINANCE: 'finance:read',
      REPORTS: 'reports:read',
      PERMISSIONS: 'permissions:read',
      SETTINGS: 'settings:read',
    }
    const req = permMap[tabId]
    return !req || user.permissions.includes(req)
  }

  const handleBackupDb = async () => {
    const desktop = (window as unknown as { indelDesktop?: { backupDatabase: () => Promise<{ ok: boolean; filePath?: string; error?: string; canceled?: boolean }> } }).indelDesktop
    if (desktop?.backupDatabase) {
      const res = await desktop.backupDatabase()
      if (res.ok && res.filePath) {
        alert(`Database backed up to:\n${res.filePath}`)
      }
    }
  }

  const toggleExpand = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handleSelect = (tabId: string, subType?: string) => {
    onTabChange(tabId, subType)
    onCloseMobile()
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/90 select-none">
      {/* BRAND HEADER */}
      <div className={`h-14 px-4 flex items-center border-b border-slate-200/80 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <button
          onClick={() => handleSelect('DASHBOARD')}
          className="flex items-center gap-2.5 text-left group"
          title="SiraO Security ERP"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center shrink-0 shadow-sm">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none">
              <path
                d="M12 3L4 6.5V12.5C4 16.9 7.4 20.6 12 22C16.6 20.6 20 16.9 20 12.5V6.5L12 3Z"
                stroke="#F8FAFC"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M9 12.2L11.1 14.3L15.3 9.8"
                stroke="#2DD4BF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-tight text-slate-900">SiraO</div>
              <div className="text-[11px] font-medium text-slate-500">Security ERP</div>
            </div>
          )}
        </button>

        {!collapsed && (
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex w-7 h-7 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}

        <button
          onClick={onCloseMobile}
          className="lg:hidden w-7 h-7 flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* EXPAND BUTTON WHEN COLLAPSED */}
      {collapsed && (
        <div className="hidden lg:flex justify-center py-2 border-b border-slate-100">
          <button
            onClick={onToggleCollapse}
            className="w-8 h-8 flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* NAVIGATION GROUPS */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((i) => canAccessTab(i.id))
          if (visibleItems.length === 0) return null
          return (
          <div key={group.title} className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                {group.title}
              </div>
            )}
            {visibleItems.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              const hasChildren = Boolean(item.children?.length)
              const isExpanded = expandedGroups[item.id]

              return (
                <div key={item.id}>
                  <button
                    onClick={() => {
                      if (hasChildren && !collapsed) {
                        toggleExpand(item.id)
                        if (!isActive) {
                          handleSelect(item.id, item.children?.[0]?.subType)
                        }
                      } else {
                        handleSelect(item.id, item.children?.[0]?.subType)
                      }
                    }}
                    title={collapsed ? item.label : undefined}
                    className={`w-full flex items-center gap-2.5 rounded-lg text-[13px] font-medium ${
                      collapsed ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2'
                    } ${
                      isActive
                        ? 'bg-teal-50/90 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`w-[17px] h-[17px] shrink-0 ${
                        isActive ? 'text-teal-700' : 'text-slate-400'
                      }`}
                    />
                    {!collapsed && (
                      <>
                        <span className="flex-1 text-left truncate">{item.label}</span>
                        {hasChildren && (
                          isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          )
                        )}
                      </>
                    )}
                  </button>

                  {hasChildren && !collapsed && isExpanded && (
                    <div className="mt-1 ml-4 pl-3 border-l border-slate-200/80 space-y-0.5">
                      {item.children!.map((child) => {
                        const isChildActive =
                          isActive &&
                          ((item.id === 'WORKFORCE' && workforceType === child.subType) ||
                            (item.id === 'FINANCE' && financeType === child.subType))

                        return (
                          <button
                            key={child.subType}
                            onClick={() => handleSelect(child.id, child.subType)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-md text-[12.5px] font-medium ${
                              isChildActive
                                ? 'bg-slate-100 text-slate-900 font-semibold'
                                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                            }`}
                          >
                            {child.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          )
        })}
      </nav>

      {/* USER PROFILE FOOTER */}
      <div className="p-3 border-t border-slate-200/80 space-y-2">
        {!collapsed && (
          <button
            onClick={handleBackupDb}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100"
            title="Backup local SQLite database"
          >
            <HardDrive className="w-3.5 h-3.5 text-teal-600" />
            <span>Offline DB Backup</span>
          </button>
        )}
        <div
          className={`flex items-center gap-2.5 rounded-lg p-2 bg-slate-50 border border-slate-200/60 ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {(user?.fullName || 'U').charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {user?.fullName || 'User'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {user?.role || 'STAFF'} &middot; {user?.branchName || 'All Branches'}
                </div>
              </div>
              <button
                onClick={onLogout}
                className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 z-30 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[70px]' : 'w-60'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative w-64 max-w-[82vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  )
}
