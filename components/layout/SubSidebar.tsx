'use client'

import { useState, useRef, useEffect } from 'react'
import {
  UserPlus,
  List,
  Trash2,
  UserX,
  Grid,
  Layers,
  UserCheck,
  PlusCircle,
  Users,
  Edit,
  Bell,
  DollarSign,
  CreditCard,
  Lock,
  FileText,
  RotateCw,
  PhoneCall,
  FileCheck,
  Building2,
  Building,
  Calendar,
  TrendingUp,
  ShieldCheck,
  FileSpreadsheet,
  ChevronDown,
} from 'lucide-react'

interface SubSidebarProps {
  mainTab: string
  activeSubTab: string
  onSubTabChange: (subTab: string) => void
  workforceType?: 'EMPLOYEES' | 'SUBCONTRACTORS'
  financeType?: 'INVOICE' | 'PAYROLL'
}

interface SubTabItem {
  id: string
  label: string
  icon: any
  matchIds?: string[]
  dropdown?: {
    section?: string
    items: { id: string; label: string }[]
  }[]
}

export default function SubSidebar({
  mainTab,
  activeSubTab,
  onSubTabChange,
  workforceType = 'EMPLOYEES',
  financeType = 'INVOICE',
}: SubSidebarProps) {
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null)
  const navRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null)
      }
    }
    const handleScrollOrResize = () => {
      setOpenMenu(null)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('resize', handleScrollOrResize)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [])

  if (['DASHBOARD', 'COMPLIANCE', 'REPORTS', 'CALLS'].includes(mainTab)) {
    return null
  }

  let items: SubTabItem[] = []

  if (mainTab === 'WORKFORCE' && workforceType === 'EMPLOYEES') {
    items = [
      { id: 'VIEW', label: 'All Employees', icon: List },
      { id: 'ADD', label: 'Add Employee', icon: UserPlus },
      { id: 'DORMANT', label: 'Dormant Staff', icon: UserX },
      { id: 'GROUPS', label: 'Guard Groups', icon: Grid },
      { id: 'SCREENING', label: 'Screening & Vetting', icon: ShieldCheck },
      { id: 'APPLICATIONS', label: 'Online Applications', icon: UserPlus },
      {
        id: 'STAFF_HOLIDAYS',
        label: 'Holidays',
        icon: Layers,
        matchIds: ['STAFF_HOLIDAYS', 'HOLIDAY_CALENDAR', 'HOLIDAY_REQUESTS'],
        dropdown: [
          {
            items: [
              { id: 'STAFF_HOLIDAYS', label: 'Staff Holidays' },
              { id: 'HOLIDAY_CALENDAR', label: 'Monthly Calendar' },
              { id: 'HOLIDAY_REQUESTS', label: 'Holiday Requests' },
            ],
          },
        ],
      },
      { id: 'HR', label: 'HR Documents', icon: UserCheck },
      { id: 'TRASH', label: 'Trash', icon: Trash2 },
    ]
  } else if (mainTab === 'WORKFORCE' && workforceType === 'SUBCONTRACTORS') {
    items = [
      { id: 'VIEW', label: 'All Subcontractors', icon: List },
      { id: 'ADD', label: 'Add Subcontractor', icon: PlusCircle },
      { id: 'DORMANT', label: 'Dormant Sub Staff', icon: Layers },
      { id: 'UNAPPROVED', label: 'Unapproved Sub Staff', icon: UserCheck },
      { id: 'SUB_DOCS', label: 'Sub Staff Docs', icon: FileText },
      { id: 'TRASH', label: 'Trash', icon: Trash2 },
    ]
  } else if (mainTab === 'CLIENTS') {
    items = [
      { id: 'VIEW', label: 'All Clients', icon: List },
      { id: 'ADD', label: 'Add Client', icon: PlusCircle },
      { id: 'TRASH', label: 'Trash', icon: Trash2 },
    ]
  } else if (mainTab === 'SITES') {
    items = [
      { id: 'VIEW', label: 'Active Sites', icon: List },
      { id: 'ADD', label: 'Add Site', icon: PlusCircle },
      { id: 'DORMANT', label: 'Dormant Sites', icon: Layers },
      { id: 'TRASH', label: 'Trash', icon: Trash2 },
    ]
  } else if (mainTab === 'ROSTER') {
    items = [
      { id: 'CLIENT_ROSTER', label: 'Client Roster', icon: Layers },
      { id: 'STAFF_ROSTER', label: 'Staff Roster', icon: Users },
      { id: 'SUB_ROSTER', label: 'Sub Staff Roster', icon: Users },
      { id: 'ADD_SHIFT', label: 'Add Shifts', icon: PlusCircle },
      { id: 'MULTIPLE_EDIT', label: 'Multiple Edit', icon: Edit },
      { id: 'SITE_CARD', label: 'Site Card', icon: RotateCw },
      { id: 'SHIFT_REQUESTS', label: 'Shift Requests', icon: PhoneCall },
    ]
  } else if (mainTab === 'EVENTS') {
    items = [
      { id: 'EVENTS', label: 'Events Log', icon: List },
      { id: 'CALLOUT', label: 'Call Out', icon: Bell },
    ]
  } else if (mainTab === 'FINANCE' && financeType === 'PAYROLL') {
    items = [
      { id: 'MANAGE_PAYROLL', label: 'Manage Payroll', icon: FileText, matchIds: ['MANAGE_PAYROLL', 'INVOICES'] },
      { id: 'PAYROLL_MARKING', label: 'Manage Payments', icon: Edit, matchIds: ['PAYROLL_MARKING', 'PAYMENTS'] },
      { id: 'ADVANCE_PAYMENTS', label: 'Loan Payments', icon: FileCheck, matchIds: ['ADVANCE_PAYMENTS', 'CREDIT'] },
    ]
  } else if (mainTab === 'FINANCE' && financeType === 'INVOICE') {
    items = [
      { id: 'INVOICES', label: 'Manage Invoices', icon: FileText },
      { id: 'PAYMENTS', label: 'Manage Payments', icon: DollarSign },
      { id: 'CREDIT', label: 'Credit Notes', icon: CreditCard },
    ]
  } else if (mainTab === 'PERMISSIONS') {
    items = [
      { id: 'USERS', label: 'Users', icon: UserCheck },
      { id: 'GROUPS', label: 'Groups', icon: Grid },
      { id: 'BRANCH', label: 'Branches', icon: Lock },
      { id: 'LOGGED_IN', label: 'Active Sessions', icon: UserX },
    ]
  } else if (mainTab === 'SETTINGS') {
    items = [
      { id: 'COMPANY', label: 'Company', icon: Building2 },
      {
        id: 'WORKFORCE_GENERAL',
        label: 'Workforce',
        icon: Users,
        matchIds: [
          'WORKFORCE_GENERAL',
          'WORKFORCE_HR',
          'WORKFORCE_STAFF_PORTAL',
          'WORKFORCE_STAFF_APP',
          'WORKFORCE_SUB_APPROVAL',
          'WORKFORCE_SUB_PORTAL',
        ],
        dropdown: [
          {
            section: 'Employees',
            items: [
              { id: 'WORKFORCE_GENERAL', label: 'General Settings' },
              { id: 'WORKFORCE_HR', label: 'HR Configuration' },
              { id: 'WORKFORCE_STAFF_PORTAL', label: 'Staff Web Portal' },
              { id: 'WORKFORCE_STAFF_APP', label: 'Staff Mobile App' },
            ],
          },
          {
            section: 'Subcontractors',
            items: [
              { id: 'WORKFORCE_SUB_APPROVAL', label: 'Sub Staff Approval' },
              { id: 'WORKFORCE_SUB_PORTAL', label: 'Subcontractor Portal' },
            ],
          },
        ],
      },
      { id: 'CLIENT', label: 'Client', icon: Building },
      { id: 'ROSTER', label: 'Roster', icon: Calendar },
      { id: 'CALL', label: 'Call', icon: PhoneCall },
      { id: 'FINANCE', label: 'Finance', icon: TrendingUp },
      { id: 'COMPLIANCE', label: 'Compliance', icon: ShieldCheck },
      { id: 'DATA_REPORTS', label: 'Data Reports', icon: FileSpreadsheet },
    ]
  }

  if (items.length === 0) return null

  const activeDropdownItem = openMenu
    ? items.find((i) => i.id === openMenu && i.dropdown)
    : null

  return (
    <div
      ref={navRef}
      className="bg-white border-b border-slate-200/80 px-4 lg:px-6 relative z-30"
    >
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-2">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = item.matchIds
            ? item.matchIds.includes(activeSubTab)
            : activeSubTab === item.id
          const isOpen = openMenu === item.id

          return (
            <div key={item.id} className="relative shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  if (item.dropdown) {
                    if (isOpen) {
                      setOpenMenu(null)
                    } else {
                      const rect = e.currentTarget.getBoundingClientRect()
                      const maxLeft = Math.max(12, window.innerWidth - 252)
                      setMenuPos({
                        top: rect.bottom + 6,
                        left: Math.min(rect.left, maxLeft),
                      })
                      setOpenMenu(item.id)
                    }
                  } else {
                    setOpenMenu(null)
                    onSubTabChange(item.id)
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-teal-300' : 'text-slate-400'}`} />
                <span>{item.label}</span>
                {item.dropdown && (
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    } ${isActive ? 'text-slate-300' : 'text-slate-400'}`}
                  />
                )}
              </button>
            </div>
          )
        })}
      </div>

      {activeDropdownItem?.dropdown && menuPos && (
        <div
          style={{ top: menuPos.top, left: menuPos.left }}
          className="fixed w-60 bg-white rounded-xl border border-slate-200 shadow-popover py-1.5 z-50 erp-popover-enter"
        >
          {activeDropdownItem.dropdown.map((group, idx) => (
            <div
              key={group.section || idx}
              className={idx > 0 ? 'mt-1.5 pt-1.5 border-t border-slate-100' : ''}
            >
              {group.section && (
                <div className="px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.section}
                </div>
              )}
              {group.items.map((sub) => {
                const subActive = activeSubTab === sub.id
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      setOpenMenu(null)
                      onSubTabChange(sub.id)
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-medium flex items-center justify-between ${
                      subActive
                        ? 'bg-teal-50 text-teal-800 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span>{sub.label}</span>
                    {subActive && <span className="w-1.5 h-1.5 rounded-full bg-teal-600" />}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
