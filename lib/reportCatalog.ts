export interface ReportItemDef {
  id: string
  code: string
  title: string
  color: string
  icon: 'users' | 'file' | 'list' | 'calendar' | 'search' | 'user' | 'shield' | 'dollar' | 'clock' | 'book'
  supportsDateRange?: boolean
  supportsClientFilter?: boolean
  supportsSiteFilter?: boolean
  supportsEmployeeFilter?: boolean
}

export interface ReportCategoryDef {
  id: string
  title: string
  reports: ReportItemDef[]
}

export const REPORT_CATEGORIES: ReportCategoryDef[] = [
  {
    id: 'WORKFORCE',
    title: 'WORKFORCE REPORTS',
    reports: [
      { id: 'Workforce-01', code: 'No. Workforce-01', title: 'STAFF LIST', color: 'bg-sky-500', icon: 'users' },
      { id: 'Workforce-02', code: 'No. Workforce-02', title: 'APPLICATION FORM', color: 'bg-fuchsia-500', icon: 'user', supportsEmployeeFilter: true },
      { id: 'Workforce-03', code: 'No. Workforce-03', title: 'DISCLAIMER REPORT', color: 'bg-amber-400', icon: 'file', supportsEmployeeFilter: true },
      { id: 'Workforce-04', code: 'No. Workforce-04', title: 'SUBCONTRACTORS LIST', color: 'bg-emerald-500', icon: 'list' },
      { id: 'Workforce-05', code: 'No. Workforce-05', title: 'SUBCONTRACTOR DETAIL', color: 'bg-cyan-500', icon: 'file' },
      { id: 'Workforce-06', code: 'No. Workforce-06', title: "CLIENT ROSTER EMPLOYEE'S LIST", color: 'bg-blue-500', icon: 'calendar', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Workforce-07', code: 'No. Workforce-07', title: 'NEW EMPLOYEE FORM', color: 'bg-sky-600', icon: 'user', supportsEmployeeFilter: true },
      { id: 'Workforce-08', code: 'No. Workforce-08', title: 'TRAINING MATRIX REPORT', color: 'bg-red-500', icon: 'search' },
      { id: 'Workforce-09', code: 'No. Workforce-09', title: 'NEW STAFF REPORT', color: 'bg-green-500', icon: 'search', supportsDateRange: true },
    ],
  },
  {
    id: 'CLIENT_SITES',
    title: 'CLIENT AND SITES REPORTS',
    reports: [
      { id: 'Client-01', code: 'No. Client-01', title: 'CLIENT DETAIL', color: 'bg-fuchsia-500', icon: 'file', supportsClientFilter: true },
      { id: 'Client-02', code: 'No. Client-02', title: 'CLIENTS LIST', color: 'bg-emerald-500', icon: 'list' },
      { id: 'Site-01', code: 'No. Site-01', title: 'SITE DETAIL', color: 'bg-sky-500', icon: 'file', supportsClientFilter: true, supportsSiteFilter: true },
      { id: 'Site-02', code: 'No. Site-02', title: 'SITES LIST', color: 'bg-red-500', icon: 'list', supportsClientFilter: true },
    ],
  },
  {
    id: 'ROSTER',
    title: 'ROSTER REPORTS',
    reports: [
      { id: 'Roster-01', code: 'No. Roster-01', title: 'EMPLOYEES / CLIENT ROSTER', color: 'bg-sky-500', icon: 'file', supportsDateRange: true, supportsClientFilter: true, supportsEmployeeFilter: true },
      { id: 'Roster-02', code: 'No. Roster-02', title: 'LATENESS REPORT', color: 'bg-cyan-500', icon: 'list', supportsDateRange: true, supportsEmployeeFilter: true },
      { id: 'Roster-03', code: 'No. Roster-03', title: 'SUBCONTRACTORS ROSTER', color: 'bg-fuchsia-500', icon: 'user', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Roster-04', code: 'No. Roster-04', title: 'MASTER CLIENT ROSTER REPORT', color: 'bg-emerald-500', icon: 'list', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Roster-05', code: 'No. Roster-05', title: 'CLIENT ROSTER WITH GUARD DETAILS', color: 'bg-indigo-500', icon: 'users', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Roster-06', code: 'No. Roster-06', title: 'SITE ROSTER', color: 'bg-red-500', icon: 'search', supportsDateRange: true, supportsSiteFilter: true },
      { id: 'Roster-07', code: 'No. Roster-07', title: 'SHIFT STATUS REPORT', color: 'bg-amber-400', icon: 'file', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Roster-08', code: 'No. Roster-08', title: 'WEEKLY TIME SHEET', color: 'bg-yellow-500', icon: 'file', supportsDateRange: true, supportsEmployeeFilter: true },
      { id: 'Roster-09', code: 'No. Roster-09', title: 'WEEKLY ROSTER VIEW', color: 'bg-rose-500', icon: 'calendar', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Roster-10', code: 'No. Roster-10', title: 'MASTER ROSTER REPORT', color: 'bg-sky-500', icon: 'calendar', supportsDateRange: true, supportsClientFilter: true, supportsSiteFilter: true },
      { id: 'Roster-11', code: 'No. Roster-11', title: 'CONTRACTED HOURS REPORT', color: 'bg-amber-500', icon: 'clock', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Roster-12', code: 'No. Roster-12', title: 'LIST OF TRAINING SHIFTS REPORT', color: 'bg-emerald-500', icon: 'list', supportsDateRange: true },
      { id: 'Roster-13', code: 'No. Roster-13', title: 'SITE REPORT WITH TOTAL STAFF HOURS', color: 'bg-red-500', icon: 'search', supportsDateRange: true, supportsSiteFilter: true },
      { id: 'Roster-14', code: 'No. Roster-14', title: 'EMPLOYEES AND CLIENTS HOURS ANALYSIS REPORT', color: 'bg-rose-600', icon: 'search', supportsDateRange: true, supportsClientFilter: true },
    ],
  },
  {
    id: 'CALL',
    title: 'CALL REPORTS',
    reports: [
      { id: 'Call-01', code: 'No. Call-01', title: 'CHASE UP HISTORY REPORT', color: 'bg-amber-400', icon: 'file', supportsDateRange: true },
      { id: 'Call-02', code: 'No. Call-02', title: 'CALLS REPORT', color: 'bg-emerald-500', icon: 'list', supportsDateRange: true },
    ],
  },
  {
    id: 'FINANCE_INVOICE',
    title: 'FINANCE REPORTS (INVOICE)',
    reports: [
      { id: 'Invoice-01', code: 'No. Invoice-01', title: 'CLIENT INVOICE', color: 'bg-indigo-500', icon: 'users', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-02', code: 'No. Invoice-02', title: 'CLIENT INVOICE PAYMENTS', color: 'bg-red-500', icon: 'file', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-03', code: 'No. Invoice-03', title: 'SITE WISE INVOICE', color: 'bg-emerald-500', icon: 'dollar', supportsDateRange: true, supportsClientFilter: true, supportsSiteFilter: true },
      { id: 'Invoice-04', code: 'No. Invoice-04', title: 'SUBCONTRACTOR INVOICE', color: 'bg-indigo-400', icon: 'users', supportsDateRange: true },
      { id: 'Invoice-05', code: 'No. Invoice-05', title: 'MISSING SHIFTS', color: 'bg-amber-500', icon: 'file', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-06', code: 'No. Invoice-06', title: 'SITE SHIFTS REPORT', color: 'bg-emerald-500', icon: 'list', supportsDateRange: true, supportsSiteFilter: true },
      { id: 'Invoice-07', code: 'No. Invoice-07', title: 'PO / NO PO INVOICES', color: 'bg-sky-500', icon: 'file', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-08', code: 'No. Invoice-08', title: 'PROFIT & LOSS STATEMENT', color: 'bg-red-500', icon: 'search', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-09', code: 'No. Invoice-09', title: 'CALL OUT INVOICE REPORT', color: 'bg-indigo-500', icon: 'list', supportsDateRange: true },
      { id: 'Invoice-10', code: 'No. Invoice-10', title: 'TOTAL NUMBER OF HOURS', color: 'bg-emerald-500', icon: 'list', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-11', code: 'No. Invoice-11', title: 'CLIENT HOURS ANALYSIS', color: 'bg-fuchsia-500', icon: 'clock', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-12', code: 'No. Invoice-12', title: 'SIMPLE FORMAT CLIENT INVOICE', color: 'bg-amber-500', icon: 'search', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-13', code: 'No. Invoice-13', title: 'WEEKLY CONTRACTED HOURS', color: 'bg-emerald-500', icon: 'calendar', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-14', code: 'No. Invoice-14', title: 'CLIENT INVOICE WITH BANK HOLIDAYS', color: 'bg-indigo-500', icon: 'users', supportsDateRange: true, supportsClientFilter: true },
      { id: 'Invoice-15', code: 'No. Invoice-15', title: 'SITE WISE INVOICE WITH BANK HOLIDAYS', color: 'bg-teal-500', icon: 'dollar', supportsDateRange: true, supportsSiteFilter: true },
    ],
  },
  {
    id: 'FINANCE_PAYROLL',
    title: 'FINANCE REPORTS (PAYROLL)',
    reports: [
      { id: 'Payroll-01', code: 'No. Payroll-01', title: 'EMPLOYEE WISE PAYROLL', color: 'bg-indigo-500', icon: 'users', supportsDateRange: true, supportsEmployeeFilter: true },
      { id: 'Payroll-02', code: 'No. Payroll-02', title: 'ALL EMPLOYEES PAYROLL', color: 'bg-fuchsia-500', icon: 'user', supportsDateRange: true },
      { id: 'Payroll-03', code: 'No. Payroll-03', title: 'PAID / UNPAID SHIFTS & HOLIDAYS', color: 'bg-emerald-500', icon: 'list', supportsDateRange: true, supportsEmployeeFilter: true },
      { id: 'Payroll-04', code: 'No. Payroll-04', title: 'EMPLOYEE SITE WISE HOURS', color: 'bg-sky-500', icon: 'file', supportsDateRange: true, supportsEmployeeFilter: true },
      { id: 'Payroll-05', code: 'No. Payroll-05', title: 'TIME SHEET', color: 'bg-red-500', icon: 'clock', supportsDateRange: true, supportsEmployeeFilter: true },
      { id: 'Payroll-06', code: 'No. Payroll-06', title: 'MASTER PAYROLL & INVOICE REPORT', color: 'bg-slate-600', icon: 'file', supportsDateRange: true },
      { id: 'Payroll-07', code: 'No. Payroll-07', title: 'MASTER PAYROLL & INVOICE REPORT (With IDs Detail)', color: 'bg-indigo-500', icon: 'calendar', supportsDateRange: true },
      { id: 'Payroll-08', code: 'No. Payroll-08', title: 'PAYMENT CALCULATION', color: 'bg-amber-400', icon: 'file', supportsDateRange: true, supportsEmployeeFilter: true },
      { id: 'Payroll-09', code: 'No. Payroll-09', title: 'SUBCONTRACTOR HOURS REPORTS', color: 'bg-fuchsia-500', icon: 'file', supportsDateRange: true },
      { id: 'Payroll-10', code: 'No. Payroll-10', title: 'BANK HOLIDAYS EMPLOYEE WISE PAYROLL', color: 'bg-emerald-500', icon: 'search', supportsDateRange: true, supportsEmployeeFilter: true },
      { id: 'Payroll-11', code: 'No. Payroll-11', title: 'LOAN REPORT', color: 'bg-red-500', icon: 'list', supportsEmployeeFilter: true },
      { id: 'Payroll-12', code: 'No. Payroll-12', title: 'EMPLOYEE WISE HOLIDAY REPORT', color: 'bg-indigo-500', icon: 'list', supportsDateRange: true, supportsEmployeeFilter: true },
    ],
  },
  {
    id: 'PERMISSION',
    title: 'PERMISSION REPORTS',
    reports: [
      { id: 'PERMISSION-01', code: 'No. PERMISSION-01', title: 'PERMISSION REPORT', color: 'bg-indigo-500', icon: 'calendar' },
    ],
  },
  {
    id: 'HR',
    title: 'HR REPORTS',
    reports: [
      { id: 'HR-01', code: 'No. HR-01', title: 'EMPLOYEES SIA EXPIRY', color: 'bg-indigo-500', icon: 'list' },
      { id: 'HR-02', code: 'No. HR-02', title: 'SIA LICENSE CHECK', color: 'bg-sky-500', icon: 'list' },
      { id: 'HR-03', code: 'No. HR-03', title: 'SUBCONTRACTOR SIA EXPIRY', color: 'bg-emerald-500', icon: 'list' },
      { id: 'HR-04', code: 'No. HR-04', title: 'EMPLOYEE VISA EXPIRY', color: 'bg-amber-400', icon: 'list' },
      { id: 'HR-05', code: 'No. HR-05', title: 'HR DOCUMENT REPORT', color: 'bg-red-500', icon: 'list', supportsEmployeeFilter: true },
      { id: 'HR-06', code: 'No. HR-06', title: 'SUB EMPLOYEE DOCUMENT REPORT', color: 'bg-sky-500', icon: 'file' },
      { id: 'HR-07', code: 'No. HR-07', title: 'SCREENING AND VETTING REPORT', color: 'bg-red-500', icon: 'search' },
    ],
  },
  {
    id: 'EVENT',
    title: 'EVENT REPORTS',
    reports: [
      { id: 'Events-01', code: 'No. Events-01', title: 'EVENTS REPORT', color: 'bg-emerald-500', icon: 'list', supportsDateRange: true, supportsSiteFilter: true },
    ],
  },
  {
    id: 'COMPLIANCE',
    title: 'COMPLIANCE REPORTS',
    reports: [
      { id: 'Compliance-01', code: 'No. Compliance-01', title: 'COMPLIANCE EXPIRY OVERVIEW', color: 'bg-teal-500', icon: 'shield' },
    ],
  },
  {
    id: 'LOG',
    title: 'LOG REPORTS',
    reports: [
      { id: 'Logs-01', code: 'No. Logs-01', title: 'SYSTEM LOG REPORT', color: 'bg-sky-500', icon: 'file', supportsDateRange: true },
      { id: 'Logs-02', code: 'No. Logs-02', title: 'LOG REPORT FOR STAFF LOGINS', color: 'bg-red-500', icon: 'list', supportsDateRange: true },
      { id: 'Logs-03', code: 'No. Logs-03', title: 'SHIFT LOGS', color: 'bg-emerald-500', icon: 'book', supportsDateRange: true },
    ],
  },
]

export function findReportById(id: string): { category: ReportCategoryDef; report: ReportItemDef } | null {
  for (const category of REPORT_CATEGORIES) {
    const report = category.reports.find((r) => r.id === id)
    if (report) return { category, report }
  }
  return null
}
