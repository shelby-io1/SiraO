'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  FileText,
  Plus,
  DollarSign,
  Lock,
  CheckCircle2,
  AlertCircle,
  FileDown,
  CreditCard,
  X,
} from 'lucide-react'
import { exportInvoicePdf, exportPayslipPdf, exportReportPdf } from '@/lib/reportExport'

interface FinanceModuleProps {
  activeSubTab: string
  financeType: 'INVOICE' | 'PAYROLL'
  onSubTabChange: (subTab: string) => void
}

interface InvoiceRecord {
  id: string
  invoiceNumber: string
  issueDate: string
  dueDate: string
  subtotal: number
  taxAmount: number
  totalAmount: number
  paidAmount: number
  status: string
  client: { id: string; name: string; code: string }
  items: { id: string; description: string; quantity: number; unitPrice: number; expenses: number; lineTotal: number }[]
  payments?: { id: string; amount: number; paymentDate: string; method: string; reference: string | null }[]
  creditNotes?: { id: string; creditNo: string; amount: number; reason: string; issuedDate: string }[]
}

interface PayrollRecord {
  id: string
  periodLabel: string
  periodStart: string
  periodEnd: string
  totalNet: number
  status: string
  items: {
    id: string
    regularHours: number
    overtimeHours: number
    grossWage: number
    expenses: number
    penalties: number
    advances: number
    otherDeduction: number
    netSalary: number
    paymentStatus: string
    paymentRef: string | null
    employee: { id: string; pin: string; forename: string; surname: string }
  }[]
}

interface AdvanceRecord {
  id: string
  amount: number
  issuedDate: string
  reason: string | null
  status: string
  employee: { id: string; pin: string; forename: string; surname: string }
}

export default function FinanceModule({ activeSubTab, financeType }: FinanceModuleProps) {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([])
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([])
  const [advances, setAdvances] = useState<AdvanceRecord[]>([])
  const [clients, setClients] = useState<{ id: string; name: string }[]>([])
  const [employees, setEmployees] = useState<{ id: string; pin: string; forename: string; surname: string }[]>([])
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [viewInvoice, setViewInvoice] = useState<InvoiceRecord | null>(null)

  const today = new Date().toISOString().slice(0, 10)
  const monthStart = `${today.slice(0, 8)}01`

  const [invForm, setInvForm] = useState({ clientId: '', periodStart: monthStart, periodEnd: today })
  const [payForm, setPayForm] = useState({ periodLabel: `Payroll ${today.slice(0, 7)}`, periodStart: monthStart, periodEnd: today })
  const [advForm, setAdvForm] = useState({ employeeId: '', amount: '', reason: '' })

  const loadAll = useCallback(async () => {
    const [invRes, payRes, advRes, clRes, empRes] = await Promise.all([
      fetch('/api/invoices'),
      fetch('/api/payroll'),
      fetch('/api/advances'),
      fetch('/api/clients?view=ACTIVE'),
      fetch('/api/employees?view=ACTIVE'),
    ])
    if (invRes.ok) setInvoices((await invRes.json()).invoices || [])
    if (payRes.ok) setPayrolls((await payRes.json()).payrolls || [])
    if (advRes.ok) setAdvances((await advRes.json()).advances || [])
    if (clRes.ok) {
      const cList = (await clRes.json()).clients || []
      setClients(cList)
      if (cList.length > 0) setInvForm((p) => (p.clientId ? p : { ...p, clientId: cList[0].id }))
    }
    if (empRes.ok) {
      const eList = (await empRes.json()).employees || []
      setEmployees(eList)
      if (eList.length > 0) setAdvForm((p) => (p.employeeId ? p : { ...p, employeeId: eList[0].id }))
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleGenerateInvoice = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setNotice(null)
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invForm),
      })
      const data = await res.json()
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Could not generate invoice.' })
      } else {
        setNotice({ type: 'ok', text: `Generated ${data.invoice.invoiceNumber} (£${data.invoice.totalAmount.toFixed(2)}).` })
        loadAll()
      }
    } finally {
      setBusy(false)
    }
  }

  const handleInvoiceAction = async (id: string, action: 'PAYMENT' | 'CREDIT_NOTE') => {
    const label = action === 'PAYMENT' ? 'Enter payment amount (£):' : 'Enter credit note amount (£):'
    const raw = prompt(label)
    if (!raw) return
    const amount = parseFloat(raw)
    if (Number.isNaN(amount) || amount <= 0) return

    const res = await fetch(`/api/invoices/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, amount }),
    })
    if (res.ok) {
      setNotice({ type: 'ok', text: `${action === 'PAYMENT' ? 'Payment' : 'Credit note'} of £${amount.toFixed(2)} recorded.` })
      loadAll()
    }
  }

  const handleGeneratePayroll = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setNotice(null)
    try {
      const res = await fetch('/api/payroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payForm),
      })
      const data = await res.json()
      if (!res.ok) {
        setNotice({ type: 'err', text: data.error || 'Could not generate payroll.' })
      } else {
        setNotice({ type: 'ok', text: `Payroll "${data.payroll.periodLabel}" generated (£${data.payroll.totalNet.toFixed(2)} net).` })
        loadAll()
      }
    } finally {
      setBusy(false)
    }
  }

  const handleFinalizePayroll = async (payrollId: string) => {
    if (!confirm('Finalize and lock this payroll run? Finalized payroll records are immutable.')) return
    const res = await fetch(`/api/payroll/${payrollId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'FINALIZE' }),
    })
    if (res.ok) {
      setNotice({ type: 'ok', text: 'Payroll finalized and locked.' })
      loadAll()
    }
  }

  const handleMarkItemPaid = async (payrollId: string, itemId: string) => {
    const res = await fetch(`/api/payroll/${payrollId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'MARK_ITEM_PAID', itemId }),
    })
    if (res.ok) {
      setNotice({ type: 'ok', text: 'Staff payment marked as Paid.' })
      loadAll()
    }
  }

  const handleCreateAdvance = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setNotice(null)
    try {
      const res = await fetch('/api/advances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...advForm, amount: parseFloat(advForm.amount) }),
      })
      if (res.ok) {
        setNotice({ type: 'ok', text: 'Salary advance recorded (will auto-deduct on next payroll).' })
        setAdvForm((p) => ({ ...p, amount: '', reason: '' }))
        loadAll()
      }
    } finally {
      setBusy(false)
    }
  }

  const banner = notice && (
    <div className={`p-3 rounded-lg text-xs flex items-center justify-between ${notice.type === 'ok' ? 'bg-teal-50 text-teal-800 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
      <div className="flex items-center gap-2">
        {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
        <span>{notice.text}</span>
      </div>
      <button onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button>
    </div>
  )

  // PAYROLL & SALARY ADVANCES VIEW
  if (financeType === 'PAYROLL') {
    if (activeSubTab === 'PAYROLL_MARKING') {
      const allItems = payrolls.flatMap((run) =>
        run.items.map((item) => ({ ...item, payrollId: run.id, periodLabel: run.periodLabel }))
      )
      return (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Manage Staff Payments</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Mark individual officer payouts as Paid with auto-generated payment references.
            </p>
          </div>
          {banner}
          <div className="erp-card overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Hours</th>
                  <th className="py-3 px-4">Net Salary</th>
                  <th className="py-3 px-4 text-right">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {allItems.length === 0 ? (
                  <tr><td colSpan={5} className="py-10 text-center text-xs text-slate-500">No payroll items generated yet.</td></tr>
                ) : (
                  allItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 text-xs text-slate-600">{item.periodLabel}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{item.employee.forename} {item.employee.surname}</td>
                      <td className="py-3 px-4 font-mono text-xs">{item.regularHours}h</td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">£{item.netSalary.toFixed(2)}</td>
                      <td className="py-3 px-4 text-right">
                        {item.paymentStatus === 'Paid' ? (
                          <span className="erp-pill-active">Paid ({item.paymentRef})</span>
                        ) : (
                          <button onClick={() => handleMarkItemPaid(item.payrollId, item.id)} className="erp-btn-primary py-1 px-3 text-xs">
                            Mark Paid
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )
    }

    if (activeSubTab === 'ADVANCE_PAYMENTS') {
      return (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Salary Advances &amp; Loans</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Outstanding advances automatically deduct when the next payroll run is generated and finalized.
            </p>
          </div>
          {banner}
          <form onSubmit={handleCreateAdvance} className="erp-card p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Employee</label>
              <select
                value={advForm.employeeId}
                onChange={(e) => setAdvForm({ ...advForm, employeeId: e.target.value })}
                className="w-full h-9 px-3 text-xs bg-white border rounded-lg"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.forename} {e.surname} ({e.pin})</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Amount (£)</label>
              <input
                type="number"
                required
                step="1"
                value={advForm.amount}
                onChange={(e) => setAdvForm({ ...advForm, amount: e.target.value })}
                placeholder="150.00"
                className="w-full h-9 px-3 text-xs font-mono border rounded-lg"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Reason</label>
              <input
                type="text"
                value={advForm.reason}
                onChange={(e) => setAdvForm({ ...advForm, reason: e.target.value })}
                placeholder="Emergency advance"
                className="w-full h-9 px-3 text-xs border rounded-lg"
              />
            </div>
            <button type="submit" disabled={busy} className="erp-btn-primary h-9">
              <Plus className="w-4 h-4" /> Issue Advance
            </button>
          </form>

          <div className="erp-card overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {advances.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-xs text-slate-500">No salary advances recorded.</td></tr>
                ) : (
                  advances.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">{a.issuedDate.slice(0, 10)}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{a.employee.forename} {a.employee.surname}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">£{a.amount.toFixed(2)}</td>
                      <td className="py-3 px-4 text-slate-600">{a.reason || '—'}</td>
                      <td className="py-3 px-4">
                        <span className={a.status === 'Deducted' ? 'erp-pill-active' : 'erp-pill-warning'}>{a.status}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )
    }

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Payroll Engine</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate payroll from payable shift records, auto-deduct salary advances, and lock finalized runs.
          </p>
        </div>
        {banner}

        <form onSubmit={handleGeneratePayroll} className="erp-card p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Period Label</label>
            <input type="text" required value={payForm.periodLabel} onChange={(e) => setPayForm({ ...payForm, periodLabel: e.target.value })} className="w-full h-9 px-3 text-xs border rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">From Date</label>
            <input type="date" required value={payForm.periodStart} onChange={(e) => setPayForm({ ...payForm, periodStart: e.target.value })} className="w-full h-9 px-3 text-xs font-mono border rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">To Date</label>
            <input type="date" required value={payForm.periodEnd} onChange={(e) => setPayForm({ ...payForm, periodEnd: e.target.value })} className="w-full h-9 px-3 text-xs font-mono border rounded-lg" />
          </div>
          <button type="submit" disabled={busy} className="erp-btn-primary h-9">
            <Plus className="w-4 h-4" /> Generate Payroll
          </button>
        </form>

        {payrolls.length === 0 ? (
          <div className="erp-card p-10 text-center text-xs text-slate-500">
            No payroll runs generated yet. Schedule shifts first, then generate payroll for the date range.
          </div>
        ) : (
          payrolls.map((run) => (
            <div key={run.id} className="erp-card overflow-hidden">
              <div className="erp-panel-header bg-slate-50/50">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{run.periodLabel}</h3>
                    <span className={run.status === 'Finalized' ? 'erp-pill-active' : 'erp-pill-warning'}>
                      {run.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    {run.periodStart.slice(0, 10)} → {run.periodEnd.slice(0, 10)} &middot; Net Total: £{run.totalNet.toFixed(2)}
                  </p>
                </div>
                {run.status !== 'Finalized' && (
                  <button onClick={() => handleFinalizePayroll(run.id)} className="erp-btn-primary">
                    <Lock className="w-3.5 h-3.5" /> Finalize &amp; Lock
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 px-4">Employee</th>
                      <th className="py-2.5 px-4">Reg / OT</th>
                      <th className="py-2.5 px-4">Gross</th>
                      <th className="py-2.5 px-4">Expenses</th>
                      <th className="py-2.5 px-4">Advances</th>
                      <th className="py-2.5 px-4">Net Salary</th>
                      <th className="py-2.5 px-4 text-right">Payment / Payslip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[13px]">
                    {run.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {item.employee.forename} {item.employee.surname}
                          <span className="text-xs font-mono text-slate-400 ml-1.5">({item.employee.pin})</span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs">
                          {item.regularHours}h
                          {item.overtimeHours > 0 && (
                            <span className="ml-1 text-amber-700 font-semibold">+{item.overtimeHours}h OT</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs">£{item.grossWage.toFixed(2)}</td>
                        <td className="py-2.5 px-4 font-mono text-xs">£{item.expenses.toFixed(2)}</td>
                        <td className="py-2.5 px-4 font-mono text-xs text-red-600">-£{item.advances.toFixed(2)}</td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">£{item.netSalary.toFixed(2)}</td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                exportPayslipPdf({
                                  periodLabel: run.periodLabel,
                                  periodStart: run.periodStart,
                                  periodEnd: run.periodEnd,
                                  employeeName: `${item.employee.forename} ${item.employee.surname}`,
                                  employeePin: item.employee.pin,
                                  regularHours: item.regularHours,
                                  overtimeHours: item.overtimeHours || 0,
                                  grossWage: item.grossWage,
                                  expenses: item.expenses,
                                  penalties: item.penalties,
                                  advances: item.advances,
                                  otherDeduction: item.otherDeduction || 0,
                                  netSalary: item.netSalary,
                                  paymentStatus: item.paymentStatus,
                                  paymentRef: item.paymentRef,
                                })
                              }
                              className="erp-btn-secondary py-1 px-2 text-xs"
                              title="Download Payslip PDF"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                            </button>
                            {item.paymentStatus === 'Paid' ? (
                              <span className="erp-pill-active">Paid ({item.paymentRef})</span>
                            ) : (
                              <button
                                onClick={() => handleMarkItemPaid(run.id, item.id)}
                                className="erp-btn-secondary py-1 px-2.5 text-xs"
                              >
                                Mark Paid
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>
    )
  }

  // CLIENT PAYMENTS LEDGER
  if (activeSubTab === 'PAYMENTS') {
    const allPayments = invoices.flatMap((inv) =>
      (inv.payments || []).map((p) => ({
        ...p,
        invoiceNumber: inv.invoiceNumber,
        clientName: inv.client.name,
      }))
    )
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Client Payments Ledger</h1>
          <p className="text-xs text-slate-500 mt-0.5">All partial and full payments recorded against client invoices.</p>
        </div>
        {banner}
        <div className="erp-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {allPayments.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-xs text-slate-500">No client payments recorded yet.</td></tr>
              ) : (
                allPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{p.paymentDate.slice(0, 10)}</td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">{p.invoiceNumber}</td>
                    <td className="py-3 px-4 text-slate-700">{p.clientName}</td>
                    <td className="py-3 px-4 text-slate-600">{p.method}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-teal-700">£{p.amount.toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  // CREDIT NOTES LEDGER
  if (activeSubTab === 'CREDIT') {
    const allCredits = invoices.flatMap((inv) =>
      (inv.creditNotes || []).map((cn) => ({
        ...cn,
        invoiceNumber: inv.invoiceNumber,
        clientName: inv.client.name,
      }))
    )
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Credit Notes</h1>
          <p className="text-xs text-slate-500 mt-0.5">All credit adjustments issued against client invoices.</p>
        </div>
        {banner}
        <div className="erp-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Credit #</th>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {allCredits.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-xs text-slate-500">No credit notes issued yet.</td></tr>
              ) : (
                allCredits.map((cn) => (
                  <tr key={cn.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">{cn.creditNo}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{cn.invoiceNumber}</td>
                    <td className="py-3 px-4 text-slate-700">{cn.clientName}</td>
                    <td className="py-3 px-4 text-slate-600">{cn.reason}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-amber-700">-£{cn.amount.toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  // CLIENT INVOICING VIEW
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Client Invoicing &amp; Payments</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate VAT invoices directly from billable shifts, record partial/full payments, and issue credit notes.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            exportReportPdf({
              reportId: 'client-invoices',
              reportCode: 'FIN-INV',
              reportTitle: 'Client Invoicing & Payments Ledger',
              categoryTitle: 'Finance',
              columns: ['Invoice #', 'Client', 'Issue Date', 'Due Date', 'Subtotal', 'VAT', 'Total', 'Paid', 'Balance', 'Status'],
              rows: invoices.map((inv) => [
                inv.invoiceNumber,
                inv.client.name,
                inv.issueDate.slice(0, 10),
                inv.dueDate.slice(0, 10),
                `£${inv.subtotal.toFixed(2)}`,
                `£${inv.taxAmount.toFixed(2)}`,
                `£${inv.totalAmount.toFixed(2)}`,
                `£${inv.paidAmount.toFixed(2)}`,
                `£${Math.max(0, inv.totalAmount - inv.paidAmount).toFixed(2)}`,
                inv.status,
              ]),
              summary: [
                { label: 'Total Invoices', value: String(invoices.length) },
                { label: 'Total Billed', value: `£${invoices.reduce((s, i) => s + i.totalAmount, 0).toFixed(2)}` },
                { label: 'Total Paid', value: `£${invoices.reduce((s, i) => s + i.paidAmount, 0).toFixed(2)}` },
                {
                  label: 'Outstanding',
                  value: `£${invoices.reduce((s, i) => s + Math.max(0, i.totalAmount - i.paidAmount), 0).toFixed(2)}`,
                },
              ],
            })
          }
          disabled={invoices.length === 0}
          className="erp-btn-secondary h-9 disabled:opacity-50"
        >
          <FileDown className="w-4 h-4" /> Export PDF
        </button>
      </div>
      {banner}

      <form onSubmit={handleGenerateInvoice} className="erp-card p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Client</label>
          <select
            value={invForm.clientId}
            onChange={(e) => setInvForm({ ...invForm, clientId: e.target.value })}
            className="w-full h-9 px-3 text-xs bg-white border rounded-lg"
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Billable From</label>
          <input type="date" required value={invForm.periodStart} onChange={(e) => setInvForm({ ...invForm, periodStart: e.target.value })} className="w-full h-9 px-3 text-xs font-mono border rounded-lg" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Billable To</label>
          <input type="date" required value={invForm.periodEnd} onChange={(e) => setInvForm({ ...invForm, periodEnd: e.target.value })} className="w-full h-9 px-3 text-xs font-mono border rounded-lg" />
        </div>
        <button type="submit" disabled={busy} className="erp-btn-primary h-9">
          <FileText className="w-4 h-4" /> Generate Invoice
        </button>
      </form>

      <div className="erp-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4">Issued</th>
                <th className="py-3 px-4">Subtotal / VAT</th>
                <th className="py-3 px-4">Total / Paid</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                    No invoices generated yet. Select a client with scheduled shifts above.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <button
                        onClick={() => setViewInvoice(inv)}
                        className="font-mono text-xs font-semibold text-teal-700 hover:underline"
                      >
                        {inv.invoiceNumber}
                      </button>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">{inv.client.name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">{inv.issueDate.slice(0, 10)}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      £{inv.subtotal.toFixed(2)} + £{inv.taxAmount.toFixed(2)} VAT
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">
                      <div className="font-semibold text-slate-900">£{inv.totalAmount.toFixed(2)}</div>
                      <div className="text-teal-700">Paid: £{inv.paidAmount.toFixed(2)}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={inv.status === 'Paid' ? 'erp-pill-active' : 'erp-pill-warning'}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleInvoiceAction(inv.id, 'PAYMENT')}
                          className="erp-btn-secondary py-1 px-2.5 text-xs"
                        >
                          <DollarSign className="w-3.5 h-3.5 text-teal-600" /> Payment
                        </button>
                        <button
                          onClick={() => handleInvoiceAction(inv.id, 'CREDIT_NOTE')}
                          className="erp-btn-secondary py-1 px-2.5 text-xs"
                        >
                          <CreditCard className="w-3.5 h-3.5 text-amber-600" /> Credit Note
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

      {/* INVOICE DETAIL & PRINT MODAL */}
      {viewInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-popover w-full max-w-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-mono text-slate-400">TAX INVOICE</div>
                <h3 className="text-lg font-semibold text-slate-900">{viewInvoice.invoiceNumber}</h3>
                <p className="text-xs text-slate-500">{viewInvoice.client.name} &middot; Issued {viewInvoice.issueDate.slice(0, 10)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportInvoicePdf({
                      invoiceNumber: viewInvoice.invoiceNumber,
                      issueDate: viewInvoice.issueDate,
                      dueDate: viewInvoice.dueDate,
                      status: viewInvoice.status,
                      clientName: viewInvoice.client.name,
                      clientCode: viewInvoice.client.code,
                      items: viewInvoice.items.map((item) => ({
                        description: item.description,
                        hours: item.quantity,
                        rate: item.unitPrice,
                        amount: item.lineTotal,
                      })),
                      subtotal: viewInvoice.subtotal,
                      taxAmount: viewInvoice.taxAmount,
                      totalAmount: viewInvoice.totalAmount,
                      paidAmount: viewInvoice.paidAmount,
                    })
                  }
                  className="erp-btn-secondary py-1.5 px-3 text-xs"
                >
                  <FileDown className="w-3.5 h-3.5" /> Export PDF
                </button>
                <button onClick={() => setViewInvoice(null)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 px-3">Description</th>
                  <th className="py-2 px-3 text-right">Hours</th>
                  <th className="py-2 px-3 text-right">Rate</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewInvoice.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 px-3 text-slate-800">{item.description}</td>
                    <td className="py-2 px-3 text-right font-mono">{item.quantity}</td>
                    <td className="py-2 px-3 text-right font-mono">£{item.unitPrice.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right font-mono font-medium">£{item.lineTotal.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-100 pt-3 flex justify-end">
              <div className="w-56 space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span><span className="font-mono">£{viewInvoice.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>VAT:</span><span className="font-mono">£{viewInvoice.taxAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900 text-sm pt-1 border-t border-slate-100">
                  <span>Total:</span><span className="font-mono">£{viewInvoice.totalAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-teal-700 font-medium">
                  <span>Paid:</span><span className="font-mono">£{viewInvoice.paidAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-red-600 font-semibold">
                  <span>Balance Due:</span><span className="font-mono">£{Math.max(0, viewInvoice.totalAmount - viewInvoice.paidAmount).toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
