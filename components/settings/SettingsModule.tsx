'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Settings,
  Plus,
  CheckCircle2,
  Building2,
  Save,
  Users,
  FileCheck,
  Globe,
  Smartphone,
  UserCheck,
  Briefcase,
  Building,
  Calendar,
  PhoneCall,
  TrendingUp,
  ShieldCheck,
  FileSpreadsheet,
  Download,
  AlertCircle,
} from 'lucide-react'

interface SettingsModuleProps {
  activeSubTab: string
  onSubTabChange: (subTab: string) => void
}

interface SettingRow {
  id: string
  category: string
  name: string
  isActive: boolean
}

type ConfigMap = Record<string, Record<string, string>>

interface FieldDef {
  key: string
  label: string
  type: 'text' | 'number' | 'select' | 'toggle'
  defaultValue: string
  placeholder?: string
  description?: string
  options?: { value: string; label: string }[]
  colSpan?: 2
}

interface SectionConfig {
  id: string
  title: string
  subtitle: string
  cardTitle: string
  icon: any
  fields: FieldDef[]
  masterCategories?: { id: string; label: string }[]
}

const SECTION_CONFIGS: Record<string, SectionConfig> = {
  WORKFORCE_GENERAL: {
    id: 'WORKFORCE_GENERAL',
    title: 'Workforce — General Settings',
    subtitle: 'Default employee onboarding parameters, pay rates, and staff classification lists.',
    cardTitle: 'Employee Defaults',
    icon: Users,
    fields: [
      { key: 'defaultPayRate', label: 'Default Hourly Pay Rate (£)', type: 'number', defaultValue: '12.50' },
      { key: 'pinPrefix', label: 'Employee PIN Prefix', type: 'text', defaultValue: 'IND', placeholder: 'e.g. IND' },
      {
        key: 'defaultEmploymentType',
        label: 'Default Employment Type',
        type: 'select',
        defaultValue: 'Operational',
        options: [
          { value: 'Operational', label: 'Operational' },
          { value: 'Non-operational', label: 'Non-operational' },
        ],
      },
      {
        key: 'defaultVettingStatus',
        label: 'Initial Vetting Status',
        type: 'select',
        defaultValue: 'Pending',
        options: [
          { value: 'Pending', label: 'Pending' },
          { value: 'In Progress', label: 'In Progress' },
          { value: 'Verified', label: 'Verified' },
        ],
      },
      {
        key: 'autoGeneratePin',
        label: 'Auto-generate Employee PIN on creation',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Automatically assign sequential PIN numbers to new employees.',
        colSpan: 2,
      },
    ],
    masterCategories: [
      { id: 'STAFF_TYPE', label: 'Staff Types' },
      { id: 'EMPLOYMENT_CATEGORY', label: 'Employment Categories' },
  { id: 'AVAILABILITY', label: 'Availability Categories' },
    ],
  },
  WORKFORCE_HR: {
    id: 'WORKFORCE_HR',
    title: 'Workforce — HR Configuration',
    subtitle: 'Holiday allowances, leave approval policies, and training/qualification master lists.',
    cardTitle: 'HR & Leave Policies',
    icon: FileCheck,
    fields: [
      { key: 'annualHolidayDays', label: 'Annual Holiday Entitlement (Days)', type: 'number', defaultValue: '28' },
      {
        key: 'holidayYearStart',
        label: 'Holiday Year Start Month',
        type: 'select',
        defaultValue: 'April',
        options: [
          { value: 'January', label: 'January' },
          { value: 'April', label: 'April' },
          { value: 'July', label: 'July' },
          { value: 'October', label: 'October' },
        ],
      },
      { key: 'minNoticeDays', label: 'Minimum Leave Notice (Days)', type: 'number', defaultValue: '14' },
      { key: 'probationMonths', label: 'Probation Period (Months)', type: 'number', defaultValue: '3' },
      {
        key: 'requireHolidayApproval',
        label: 'Require Manager Approval for Holiday Requests',
        type: 'toggle',
        defaultValue: 'true',
        description: 'All staff leave requests stay Pending until reviewed by HR or Operations.',
        colSpan: 2,
      },
      {
        key: 'blockUnvettedActive',
        label: 'Require BS7858 Vetting Before Activating Staff',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Warn or restrict rostering for staff whose vetting status is not Verified.',
        colSpan: 2,
      },
    ],
    masterCategories: [
      { id: 'TRAINING_TYPE', label: 'Training Types' },
      { id: 'QUALIFICATION', label: 'Qualifications' },
    ],
  },
  WORKFORCE_STAFF_PORTAL: {
    id: 'WORKFORCE_STAFF_PORTAL',
    title: 'Workforce — Staff Web Portal',
    subtitle: 'Configure self-service capabilities available to employees on the web portal.',
    cardTitle: 'Web Portal Access & Permissions',
    icon: Globe,
    fields: [
      {
        key: 'portalEnabled',
        label: 'Enable Staff Web Portal',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Allow active employees to sign in to the self-service web portal.',
        colSpan: 2,
      },
      {
        key: 'allowShiftConfirm',
        label: 'Allow Shift Viewing & Confirmation',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Staff can view published rosters and confirm assigned shifts.',
        colSpan: 2,
      },
      {
        key: 'allowHolidayRequests',
        label: 'Allow Online Holiday Requests',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Employees can submit leave requests directly from their portal.',
        colSpan: 2,
      },
      {
        key: 'allowPayslipDownload',
        label: 'Allow Payslip Downloads',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Grant access to finalized payroll statements.',
        colSpan: 2,
      },
      {
        key: 'allowDocumentUpload',
        label: 'Allow Compliance Document Uploads',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Let staff upload renewed SIA, visa, and passport scans for verification.',
        colSpan: 2,
      },
      { key: 'sessionTimeoutMins', label: 'Portal Session Timeout (Minutes)', type: 'number', defaultValue: '60' },
    ],
  },
  WORKFORCE_STAFF_APP: {
    id: 'WORKFORCE_STAFF_APP',
    title: 'Workforce — Staff Mobile App',
    subtitle: 'Control mobile book-on/book-off rules, GPS geofencing, and field check-calls.',
    cardTitle: 'Mobile App & Field Verification',
    icon: Smartphone,
    fields: [
      {
        key: 'appEnabled',
        label: 'Enable Staff Mobile App',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Allow guards to use the SiraO mobile app for shift attendance.',
        colSpan: 2,
      },
      {
        key: 'requireGpsBookOn',
        label: 'Require GPS Coordinates on Book-On / Book-Off',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Capture and store latitude/longitude when guards book on or off shift.',
        colSpan: 2,
      },
      { key: 'geofenceRadiusMeters', label: 'Site Geofence Radius (Meters)', type: 'number', defaultValue: '150' },
      { key: 'earlyBookOnMins', label: 'Early Book-On Window (Minutes)', type: 'number', defaultValue: '15' },
      {
        key: 'requirePhotoBookOn',
        label: 'Require Selfie / Photo Verification on Book-On',
        type: 'toggle',
        defaultValue: 'false',
        description: 'Prompt guards for a live photo at the start of each shift.',
        colSpan: 2,
      },
      {
        key: 'enablePushNotifications',
        label: 'Enable Push Notifications for Shift & Check-Call Alerts',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Notify guards immediately about new shifts, changes, and upcoming check-calls.',
        colSpan: 2,
      },
    ],
  },
  WORKFORCE_SUB_APPROVAL: {
    id: 'WORKFORCE_SUB_APPROVAL',
    title: 'Workforce — Sub Staff Approval',
    subtitle: 'Approval workflow and compliance gates for subcontractor personnel.',
    cardTitle: 'Subcontractor Staff Approval Rules',
    icon: UserCheck,
    fields: [
      {
        key: 'requireManagerApproval',
        label: 'Require Manager Approval Before Rostering',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Newly added subcontractor staff remain Unapproved until vetted and approved.',
        colSpan: 2,
      },
      {
        key: 'requireSiaNumber',
        label: 'Mandatory SIA Licence Number',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Block approval unless a valid SIA licence number and expiry date are provided.',
        colSpan: 2,
      },
      {
        key: 'autoSuspendExpiredSia',
        label: 'Auto-Suspend Sub Staff on SIA Expiry',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Automatically flag subcontractor guards as inactive once their SIA licence expires.',
        colSpan: 2,
      },
      { key: 'siaReminderDays', label: 'SIA Expiry Reminder Lead Time (Days)', type: 'number', defaultValue: '30' },
      { key: 'insuranceReminderDays', label: 'Insurance Certificate Reminder (Days)', type: 'number', defaultValue: '30' },
    ],
  },
  WORKFORCE_SUB_PORTAL: {
    id: 'WORKFORCE_SUB_PORTAL',
    title: 'Workforce — Subcontractor Portal',
    subtitle: 'Configure what external partner agencies can view and submit.',
    cardTitle: 'Subcontractor Portal Settings',
    icon: Briefcase,
    fields: [
      {
        key: 'subPortalEnabled',
        label: 'Enable Subcontractor Portal',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Provide approved subcontractor companies with portal access.',
        colSpan: 2,
      },
      {
        key: 'allowShiftView',
        label: 'Allow Viewing Allocated Shifts',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Subcontractors can review shifts assigned to their personnel.',
        colSpan: 2,
      },
      {
        key: 'allowStaffSubmission',
        label: 'Allow Submitting New Sub Staff for Approval',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Partner agencies can register new guards into the Unapproved Sub Staff queue.',
        colSpan: 2,
      },
      {
        key: 'allowInvoiceSubmission',
        label: 'Allow Subcontractor Invoice Uploads',
        type: 'toggle',
        defaultValue: 'false',
        description: 'Enable partner agencies to submit monthly billing statements.',
        colSpan: 2,
      },
    ],
  },
  CLIENT: {
    id: 'CLIENT',
    title: 'Client & Site Settings',
    subtitle: 'Defaults for client onboarding, billing rates, purchase orders, and site cards.',
    cardTitle: 'Client & Site Defaults',
    icon: Building,
    fields: [
      { key: 'clientCodePrefix', label: 'Client Code Prefix', type: 'text', defaultValue: 'CL', placeholder: 'e.g. CL' },
      { key: 'siteSinPrefix', label: 'Site SIN Prefix', type: 'text', defaultValue: 'SIN', placeholder: 'e.g. SIN' },
      { key: 'defaultVatRate', label: 'Default Client VAT Rate (%)', type: 'number', defaultValue: '20' },
      { key: 'defaultBillRate', label: 'Default Site Billable Rate (£/hr)', type: 'number', defaultValue: '18.00' },
      { key: 'defaultPaymentTermsDays', label: 'Default Payment Terms (Days)', type: 'number', defaultValue: '30' },
      {
        key: 'requirePoOnShift',
        label: 'Require Purchase Order (PO) Reference on Shifts',
        type: 'toggle',
        defaultValue: 'false',
        description: 'Highlight shifts missing a client PO number during rostering and invoicing.',
        colSpan: 2,
      },
      {
        key: 'autoSendSiteInstructions',
        label: 'Auto-Attach Site Instructions on Shift Confirmation',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Include assignment instructions when guards confirm a site shift.',
        colSpan: 2,
      },
    ],
  },
  ROSTER: {
    id: 'ROSTER',
    title: 'Roster & Scheduling Settings',
    subtitle: 'Shift defaults, rest-period rules, conflict checks, and duty type definitions.',
    cardTitle: 'Scheduling Rules & Defaults',
    icon: Calendar,
    fields: [
      { key: 'defaultShiftHours', label: 'Default Shift Duration (Hours)', type: 'number', defaultValue: '12' },
      { key: 'defaultBreakMinutes', label: 'Default Break Deduction (Minutes)', type: 'number', defaultValue: '0' },
      { key: 'minRestHours', label: 'Minimum Rest Period Between Shifts (Hours)', type: 'number', defaultValue: '11' },
      { key: 'defaultCheckCallMins', label: 'Default Check-Call Interval (Minutes)', type: 'number', defaultValue: '60' },
      {
        key: 'preventDoubleBooking',
        label: 'Prevent Overlapping / Double-Booked Shifts',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Block assigning an employee to two overlapping shifts on the same date.',
        colSpan: 2,
      },
      {
        key: 'requireConfirmation',
        label: 'Require Guard Confirmation Before Shift Start',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Keep newly scheduled shifts Unconfirmed until acknowledged.',
        colSpan: 2,
      },
      {
        key: 'allowSubcontractorFallback',
        label: 'Allow Subcontractor Staff Allocation on Client Roster',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Permit assigning approved subcontractor personnel to open shifts.',
        colSpan: 2,
      },
    ],
    masterCategories: [{ id: 'DUTY_TYPE', label: 'Duty Types' }],
  },
  CALL: {
    id: 'CALL',
    title: 'Call & Check-Call Settings',
    subtitle: 'Control room welfare check intervals, late book-on thresholds, and escalation rules.',
    cardTitle: 'Check-Call & Escalation Rules',
    icon: PhoneCall,
    fields: [
      { key: 'defaultIntervalMins', label: 'Standard Check-Call Interval (Minutes)', type: 'number', defaultValue: '60' },
      { key: 'gracePeriodMins', label: 'Missed Call Grace Period (Minutes)', type: 'number', defaultValue: '15' },
      { key: 'lateBookOnMins', label: 'Late Book-On Alert Threshold (Minutes)', type: 'number', defaultValue: '10' },
      { key: 'escalationPhone', label: 'Control Room Escalation Phone', type: 'text', defaultValue: '', placeholder: '+44 20 7946 0000' },
      {
        key: 'autoEscalateMissed',
        label: 'Auto-Escalate Missed Check-Calls to Events Log',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Automatically open an escalation event when a guard misses a scheduled check-call.',
        colSpan: 2,
      },
      {
        key: 'enableSmsAlerts',
        label: 'Enable Automated Escalation Alerts',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Flag the header threat indicator and notify duty controllers on missed calls.',
        colSpan: 2,
      },
    ],
  },
  FINANCE: {
    id: 'FINANCE',
    title: 'Finance — Invoicing & Payroll Settings',
    subtitle: 'Configure currency, VAT, invoice numbering, payroll cycles, and overtime rules.',
    cardTitle: 'Financial & Payroll Defaults',
    icon: TrendingUp,
    fields: [
      {
        key: 'currency',
        label: 'Base Currency',
        type: 'select',
        defaultValue: 'GBP',
        options: [
          { value: 'GBP', label: 'GBP (£) — British Pound' },
          { value: 'USD', label: 'USD ($) — US Dollar' },
          { value: 'EUR', label: 'EUR (€) — Euro' },
        ],
      },
      { key: 'defaultVatRate', label: 'Standard VAT Rate (%)', type: 'number', defaultValue: '20' },
      { key: 'invoicePrefix', label: 'Invoice Number Prefix', type: 'text', defaultValue: 'INV-', placeholder: 'INV-' },
      { key: 'creditNotePrefix', label: 'Credit Note Prefix', type: 'text', defaultValue: 'CN-', placeholder: 'CN-' },
      { key: 'paymentTermsDays', label: 'Invoice Payment Terms (Days)', type: 'number', defaultValue: '30' },
      {
        key: 'payrollCycle',
        label: 'Payroll Cycle',
        type: 'select',
        defaultValue: 'Monthly',
        options: [
          { value: 'Weekly', label: 'Weekly' },
          { value: 'Bi-Weekly', label: 'Bi-Weekly' },
          { value: 'Monthly', label: 'Monthly' },
        ],
      },
      { key: 'overtimeThresholdHours', label: 'Weekly Overtime Threshold (Hours)', type: 'number', defaultValue: '48' },
      { key: 'overtimeMultiplier', label: 'Overtime Pay Multiplier', type: 'number', defaultValue: '1.5' },
      {
        key: 'autoDeductAdvances',
        label: 'Auto-Deduct Outstanding Advances in Payroll',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Include active employee loan/advance balances automatically when generating payroll.',
        colSpan: 2,
      },
    ],
  },
  COMPLIANCE: {
    id: 'COMPLIANCE',
    title: 'Compliance & Vetting Settings',
    subtitle: 'Document expiry warning thresholds, SIA licence enforcement, and BS7858 vetting rules.',
    cardTitle: 'Compliance Thresholds & Enforcement',
    icon: ShieldCheck,
    fields: [
      { key: 'siaWarningDays', label: 'SIA Licence Expiry Warning (Days)', type: 'number', defaultValue: '30' },
      { key: 'visaWarningDays', label: 'Visa / Right-to-Work Warning (Days)', type: 'number', defaultValue: '60' },
      { key: 'passportWarningDays', label: 'Passport Expiry Warning (Days)', type: 'number', defaultValue: '90' },
      { key: 'vettingWindowYears', label: 'BS7858 Vetting History Window (Years)', type: 'number', defaultValue: '5' },
      {
        key: 'blockExpiredSia',
        label: 'Block Rostering Staff with Expired SIA Licences',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Prevent scheduling operational guards whose SIA licence date has passed.',
        colSpan: 2,
      },
      {
        key: 'requireDocVerification',
        label: 'Require Admin Verification on Uploaded Documents',
        type: 'toggle',
        defaultValue: 'true',
        description: 'New compliance documents must be explicitly verified before clearing warnings.',
        colSpan: 2,
      },
    ],
  },
  DATA_REPORTS: {
    id: 'DATA_REPORTS',
    title: 'Data & Reports Settings',
    subtitle: 'Configure report export defaults, audit log retention, and local configuration backups.',
    cardTitle: 'Reporting & Data Governance',
    icon: FileSpreadsheet,
    fields: [
      {
        key: 'defaultExportFormat',
        label: 'Default Export Format',
        type: 'select',
        defaultValue: 'CSV',
        options: [
          { value: 'CSV', label: 'CSV (Spreadsheet)' },
          { value: 'PDF', label: 'PDF (Printable Report)' },
          { value: 'JSON', label: 'JSON (Raw Data)' },
        ],
      },
      {
        key: 'defaultDateRangeDays',
        label: 'Default Report Window',
        type: 'select',
        defaultValue: '30',
        options: [
          { value: '7', label: 'Last 7 Days' },
          { value: '30', label: 'Last 30 Days' },
          { value: '90', label: 'Last 90 Days' },
          { value: '365', label: 'Last 12 Months' },
        ],
      },
      { key: 'auditRetentionDays', label: 'Audit Log Retention (Days)', type: 'number', defaultValue: '365' },
      {
        key: 'includeDormantDefault',
        label: 'Include Dormant Records by Default',
        type: 'toggle',
        defaultValue: 'false',
        description: 'Include dormant employees and sites in standard operational reports.',
        colSpan: 2,
      },
      {
        key: 'includeCompanyHeader',
        label: 'Include Registered Company Header on Exports',
        type: 'toggle',
        defaultValue: 'true',
        description: 'Print company name, VAT number, and address on generated reports.',
        colSpan: 2,
      },
    ],
  },
}

const ALL_MASTER_CATEGORIES = [
  { id: 'STAFF_TYPE', label: 'Staff Types' },
  { id: 'DUTY_TYPE', label: 'Duty Types' },
  { id: 'TRAINING_TYPE', label: 'Training Types' },
  { id: 'QUALIFICATION', label: 'Qualifications' },
  { id: 'EMPLOYMENT_CATEGORY', label: 'Employment Categories' },
  { id: 'AVAILABILITY', label: 'Availability Categories' },
]

export default function SettingsModule({ activeSubTab }: SettingsModuleProps) {
  const [settings, setSettings] = useState<SettingRow[]>([])
  const [configs, setConfigs] = useState<ConfigMap>({})
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [category, setCategory] = useState('DUTY_TYPE')
  const [newName, setNewName] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [companyForm, setCompanyForm] = useState({
    name: '',
    regNumber: '',
    vatNumber: '',
    email: '',
    phone: '',
    address: '',
  })

  const section = SECTION_CONFIGS[activeSubTab]

  const load = useCallback(async () => {
    const res = await fetch('/api/admin')
    if (res.ok) {
      const data = await res.json()
      setSettings(data.settings || [])
      setConfigs(data.configs || {})
      if (data.company) {
        setCompanyForm({
          name: data.company.name || '',
          regNumber: data.company.regNumber || '',
          vatNumber: data.company.vatNumber || '',
          email: data.company.email || '',
          phone: data.company.phone || '',
          address: data.company.address || '',
        })
      }
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setNotice(null)
    setError(null)
    if (section) {
      const saved = configs[section.id] || {}
      const initial: Record<string, string> = {}
      for (const field of section.fields) {
        initial[field.key] = saved[field.key] !== undefined ? saved[field.key] : field.defaultValue
      }
      setFormValues(initial)
      if (section.masterCategories && section.masterCategories.length > 0) {
        setCategory(section.masterCategories[0].id)
      }
    }
  }, [activeSubTab, configs, section])

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice(null)
    setError(null)
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'UPDATE_COMPANY', ...companyForm }),
      })
      if (res.ok) {
        setNotice('Company profile saved to local SQLite database.')
        await load()
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.error || 'Failed to save company profile.')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!section) return
    setSaving(true)
    setNotice(null)
    setError(null)
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SAVE_SECTION_CONFIG',
          section: section.id,
          values: formValues,
        }),
      })
      if (res.ok) {
        setNotice(`${section.title} saved to local SQLite database.`)
        await load()
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.error || 'Failed to save settings.')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleAddMaster = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    setNotice(null)
    setError(null)
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CREATE_SETTING', category, name: newName.trim() }),
    })
    if (res.ok) {
      setNewName('')
      setNotice('Master configuration item added.')
      load()
    } else {
      const data = await res.json().catch(() => ({}))
      setError(data.error || 'Failed to add item (it may already exist).')
    }
  }

  const handleToggleMaster = async (id: string) => {
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TOGGLE_SETTING', id }),
    })
    load()
  }

  const handleExportSettingsJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      company: companyForm,
      configs,
      masterSettings: settings,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sirao-settings-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setNotice('Settings backup JSON downloaded.')
  }

  if (activeSubTab === 'COMPANY') {
    return (
      <div className="max-w-3xl space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Company Profile</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Organization details used on invoices, site cards, and operational reports.
          </p>
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSaveCompany} className="erp-card p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Building2 className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">Registered Security Company</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-slate-700">Company Name *</label>
              <input
                type="text"
                required
                value={companyForm.name}
                onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                className="w-full h-9 px-3 text-sm border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Registration Number</label>
              <input
                type="text"
                value={companyForm.regNumber}
                onChange={(e) => setCompanyForm({ ...companyForm, regNumber: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">VAT Number</label>
              <input
                type="text"
                value={companyForm.vatNumber}
                onChange={(e) => setCompanyForm({ ...companyForm, vatNumber: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={companyForm.email}
                onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })}
                className="w-full h-9 px-3 text-sm border rounded-lg"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700">Phone</label>
              <input
                type="text"
                value={companyForm.phone}
                onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })}
                className="w-full h-9 px-3 text-sm font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-slate-700">Head Office Address</label>
              <input
                type="text"
                value={companyForm.address}
                onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })}
                className="w-full h-9 px-3 text-sm border rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button type="submit" disabled={saving} className="erp-btn-primary">
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Company Profile'}
            </button>
          </div>
        </form>
      </div>
    )
  }

  if (section) {
    const SectionIcon = section.icon
    const categoriesToRender = section.masterCategories || []

    return (
      <div className="space-y-6 max-w-4xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">{section.title}</h1>
            <p className="text-xs text-slate-500 mt-0.5">{section.subtitle}</p>
          </div>
          {section.id === 'DATA_REPORTS' && (
            <button
              type="button"
              onClick={handleExportSettingsJson}
              className="erp-btn-secondary text-xs"
            >
              <Download className="w-3.5 h-3.5" /> Export Settings Backup
            </button>
          )}
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSaveSection} className="erp-card p-6 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <SectionIcon className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-slate-900">{section.cardTitle}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {section.fields.map((field) => {
              const val = formValues[field.key] ?? field.defaultValue
              const spanClass = field.colSpan === 2 ? 'sm:col-span-2' : ''

              if (field.type === 'toggle') {
                const checked = val === 'true'
                return (
                  <label
                    key={field.key}
                    className={`${spanClass} flex items-start justify-between gap-4 p-3.5 rounded-lg border border-slate-200/80 bg-slate-50/60 hover:bg-slate-50 cursor-pointer`}
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-slate-800">{field.label}</div>
                      {field.description && (
                        <div className="text-[11.5px] text-slate-500">{field.description}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      onClick={() =>
                        setFormValues((prev) => ({
                          ...prev,
                          [field.key]: checked ? 'false' : 'true',
                        }))
                      }
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                        checked ? 'bg-teal-600' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                          checked ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                        style={{ transform: checked ? 'translateX(18px)' : 'translateX(3px)' }}
                      />
                    </button>
                  </label>
                )
              }

              if (field.type === 'select') {
                return (
                  <div key={field.key} className={`space-y-1.5 ${spanClass}`}>
                    <label className="text-xs font-medium text-slate-700">{field.label}</label>
                    <select
                      value={val}
                      onChange={(e) =>
                        setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg"
                    >
                      {field.options?.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              }

              return (
                <div key={field.key} className={`space-y-1.5 ${spanClass}`}>
                  <label className="text-xs font-medium text-slate-700">{field.label}</label>
                  <input
                    type={field.type}
                    step={field.type === 'number' ? 'any' : undefined}
                    value={val}
                    placeholder={field.placeholder}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className={`w-full h-9 px-3 text-sm border border-slate-200 rounded-lg ${
                      field.type === 'number' ? 'font-mono' : ''
                    }`}
                  />
                </div>
              )
            })}
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button type="submit" disabled={saving} className="erp-btn-primary">
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        {categoriesToRender.length > 0 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Master Data Lists</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Add or toggle lookup values used across this module.
              </p>
            </div>

            <form onSubmit={handleAddMaster} className="erp-card p-5 flex flex-wrap items-end gap-3">
              {categoriesToRender.length > 1 && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg"
                  >
                    {categoriesToRender.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-1 flex-1 min-w-[200px]">
                <label className="text-xs font-medium text-slate-700">
                  New {categoriesToRender.find((c) => c.id === category)?.label || 'Option'} Entry
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Enter option name..."
                  className="w-full h-9 px-3 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <button type="submit" className="erp-btn-primary h-9">
                <Plus className="w-4 h-4" /> Add Option
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {categoriesToRender.map((cat) => {
                const items = settings.filter((s) => s.category === cat.id)
                return (
                  <div key={cat.id} className="erp-card p-5 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <Settings className="w-4 h-4 text-teal-700" />
                        <h3 className="text-sm font-semibold text-slate-900">{cat.label}</h3>
                      </div>
                      <span className="text-xs font-mono text-slate-400">{items.length}</span>
                    </div>
                    <div className="space-y-1.5">
                      {items.length === 0 ? (
                        <div className="text-xs text-slate-400 py-2">No entries yet.</div>
                      ) : (
                        items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/60 text-xs"
                          >
                            <span
                              className={
                                item.isActive
                                  ? 'text-slate-800 font-medium'
                                  : 'text-slate-400 line-through'
                              }
                            >
                              {item.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleMaster(item.id)}
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium ${
                                item.isActive
                                  ? 'bg-teal-50 text-teal-700'
                                  : 'bg-slate-200 text-slate-500'
                              }`}
                            >
                              {item.isActive ? 'Active' : 'Inactive'}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Master Data &amp; System Settings
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure staff types, duty types, training categories, and qualifications stored in SQLite
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      <form onSubmit={handleAddMaster} className="erp-card p-5 flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-9 px-3 text-xs bg-white border rounded-lg"
          >
            {ALL_MASTER_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1 flex-1 min-w-[200px]">
          <label className="text-xs font-medium text-slate-700">Option Name</label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Retail Security Officer"
            className="w-full h-9 px-3 text-xs border rounded-lg"
          />
        </div>
        <button type="submit" className="erp-btn-primary h-9">
          <Plus className="w-4 h-4" /> Add Option
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {ALL_MASTER_CATEGORIES.map((cat) => {
          const items = settings.filter((s) => s.category === cat.id)
          return (
            <div key={cat.id} className="erp-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4 text-teal-700" />
                  <h3 className="text-sm font-semibold text-slate-900">{cat.label}</h3>
                </div>
                <span className="text-xs font-mono text-slate-400">{items.length}</span>
              </div>
              <div className="space-y-1.5">
                {items.length === 0 ? (
                  <div className="text-xs text-slate-400 py-2">No entries yet.</div>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/60 text-xs"
                    >
                      <span
                        className={
                          item.isActive
                            ? 'text-slate-800 font-medium'
                            : 'text-slate-400 line-through'
                        }
                      >
                        {item.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleMaster(item.id)}
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium ${
                          item.isActive
                            ? 'bg-teal-50 text-teal-700'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {item.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
