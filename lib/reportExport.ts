export interface ExportCompanyInfo {
  name?: string | null
  address?: string | null
  phone?: string | null
  email?: string | null
  regNumber?: string | null
  vatNumber?: string | null
}

export interface ExportSummaryStat {
  label: string
  value: string
}

export interface ExportReportPayload {
  reportId: string
  reportCode: string
  reportTitle: string
  categoryTitle: string
  columns: string[]
  rows: string[][]
  summary: ExportSummaryStat[]
  company?: ExportCompanyInfo | null
  filters?: {
    dateFrom?: string
    dateTo?: string
    clientCode?: string
    clientName?: string
    siteName?: string
    siteGroup?: string
    employeeName?: string
  }
}

export interface ExportInvoicePayload {
  invoiceNumber: string
  issueDate: string
  dueDate?: string
  status?: string
  clientName: string
  clientCode?: string
  items: {
    description: string
    hours: number
    rate: number
    amount: number
  }[]
  subtotal: number
  taxAmount: number
  totalAmount: number
  paidAmount: number
  company?: ExportCompanyInfo | null
}

function sanitizeFilename(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
}

function formatGeneratedTimestamp(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`
}

function cleanCellValue(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return ''
  const s = String(val).trim()
  if (s === '—' || s === '–') return ''
  return s
}

function csvEscape(val: string | number | null | undefined): string {
  const s = cleanCellValue(val)
  if (s === '') return ''
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function padRow(cells: string[], colCount: number): string[] {
  const out = [...cells]
  while (out.length < colCount) out.push('')
  return out
}

function isNumericColumn(colName: string, rows: string[][], colIdx: number): boolean {
  const lower = colName.toLowerCase()
  if (
    lower.includes('hour') ||
    lower.includes('hrs') ||
    lower.includes('amount') ||
    lower.includes('total') ||
    lower.includes('rate') ||
    lower.includes('payable') ||
    lower.includes('billable') ||
    lower.includes('margin') ||
    lower.includes('vat') ||
    lower.includes('paid') ||
    lower.includes('balance') ||
    lower.includes('subtotal') ||
    lower.includes('count') ||
    lower.includes('shifts') ||
    lower.includes('£')
  ) {
    return true
  }
  const sample = rows.slice(0, 10).map((r) => cleanCellValue(r[colIdx])).filter(Boolean)
  if (sample.length === 0) return false
  return sample.every((v) => /^[£$€-]?\d[\d,.]*%?$/.test(v))
}

// =============================================================================
// STRUCTURED CSV EXPORT (Matches Indel / SiraO Operational Sheet Format)
// =============================================================================
export function exportReportCsv(payload: ExportReportPayload): void {
  const { reportId, reportCode, reportTitle, columns, rows, summary, company, filters } = payload
  const colCount = Math.max(columns.length, 4)

  const companyName = company?.name?.trim() || 'SiraO Security Operations Ltd'
  const companyAddress = company?.address?.trim() || ''
  const companyBanner = companyAddress
    ? `${companyName} : ${companyName} ${companyAddress}`
    : companyName

  const titleLine = `${reportTitle.toUpperCase()} (${reportCode.toUpperCase()})`

  // Row 3: Structured Metadata Bar (CID, Client Name, Site/Group, Period/Employee)
  const cidVal = filters?.clientCode || (filters?.clientName ? 'Selected' : 'All')
  const clientVal = filters?.clientName || 'All Clients'
  const siteGroupVal = filters?.siteGroup || filters?.siteName || ''
  const periodVal =
    filters?.dateFrom || filters?.dateTo
      ? `${filters?.dateFrom || 'Start'} to ${filters?.dateTo || 'Present'}`
      : ''

  const metaRow = new Array<string>(colCount).fill('')
  metaRow[0] = `CID: ${cidVal}`
  if (colCount >= 3) {
    metaRow[Math.min(2, colCount - 1)] = `Client Name: ${clientVal}`
  } else {
    metaRow[1] = `Client Name: ${clientVal}`
  }
  if (colCount >= 6) {
    metaRow[5] = `Site Group Name: ${siteGroupVal}`
  } else if (colCount >= 4) {
    metaRow[3] = `Site Group Name: ${siteGroupVal}`
  }

  // Optional extra filter row if Period or Employee is selected
  const extraMetaParts: string[] = []
  if (periodVal) extraMetaParts.push(`Period: ${periodVal}`)
  if (filters?.employeeName) extraMetaParts.push(`Employee: ${filters.employeeName}`)
  extraMetaParts.push(`Generated: ${formatGeneratedTimestamp()}`)

  const lines: string[][] = [
    padRow([companyBanner], colCount),
    padRow([titleLine], colCount),
    metaRow,
    padRow(extraMetaParts, colCount),
    new Array<string>(colCount).fill(''), // Blank separator row before table headers
    columns.map((c) => c.toUpperCase()),
    ...rows.map((r) => padRow(r.map(cleanCellValue), colCount)),
    new Array<string>(colCount).fill(''),
    new Array<string>(colCount).fill(''),
  ]

  // Right-aligned Summary / Totals block in the last 2 columns (matches reference sheet)
  const effectiveSummary: ExportSummaryStat[] =
    summary.length > 0 ? summary : [{ label: 'Total Records', value: String(rows.length) }]

  for (const stat of effectiveSummary) {
    const sRow = new Array<string>(colCount).fill('')
    sRow[Math.max(0, colCount - 2)] = stat.label
    sRow[Math.max(1, colCount - 1)] = stat.value
    lines.push(sRow)
  }

  // Prepend UTF-8 BOM so Microsoft Excel displays £ and Unicode characters cleanly
  const csvContent = '\uFEFF' + lines.map((line) => line.map(csvEscape).join(',')).join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `sirao-${sanitizeFilename(reportId)}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// =============================================================================
// REDESIGNED EXECUTIVE PDF EXPORT (Direct .pdf download via jsPDF + AutoTable)
// =============================================================================
export async function exportReportPdf(payload: ExportReportPayload): Promise<void> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const { reportId, reportCode, reportTitle, categoryTitle, columns, rows, summary, company, filters } =
    payload

  const isLandscape = columns.length >= 6
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 12
  const contentWidth = pageWidth - margin * 2

  const companyName = company?.name?.trim() || 'SiraO Security Operations Ltd'
  const companyAddress = company?.address?.trim() || ''
  const contactBits = [company?.phone, company?.email].filter(Boolean).join('  •  ')
  const generatedAt = formatGeneratedTimestamp()

  // ---------------------------------------------------------------------------
  // 1. TOP EXECUTIVE HEADER BANNER
  // ---------------------------------------------------------------------------
  const bannerHeight = 24
  doc.setFillColor(15, 23, 42) // #0F172A Slate 900
  doc.rect(0, 0, pageWidth, bannerHeight, 'F')

  // Teal accent bar along bottom of banner
  doc.setFillColor(15, 118, 110) // #0F766E Teal 700
  doc.rect(0, bannerHeight, pageWidth, 1.5, 'F')

  // Company title & details (left)
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13.5)
  doc.text(companyName, margin, 10)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(203, 213, 225) // #CBD5E1
  const subLine = [companyAddress, contactBits].filter(Boolean).join('   |   ')
  if (subLine) {
    doc.text(subLine, margin, 16)
  }
  if (company?.regNumber || company?.vatNumber) {
    const regLine = [
      company.regNumber ? `Reg: ${company.regNumber}` : '',
      company.vatNumber ? `VAT: ${company.vatNumber}` : '',
    ]
      .filter(Boolean)
      .join('   •   ')
    doc.setFontSize(7.2)
    doc.setTextColor(148, 163, 184)
    doc.text(regLine, margin, 20.8)
  }

  // Report code pill & generated timestamp (right)
  const badgeText = reportCode.toUpperCase()
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  const badgeWidth = Math.max(22, doc.getTextWidth(badgeText) + 8)
  doc.setFillColor(15, 118, 110)
  doc.roundedRect(pageWidth - margin - badgeWidth, 5.5, badgeWidth, 6.5, 1.5, 1.5, 'F')
  doc.setTextColor(255, 255, 255)
  doc.text(badgeText, pageWidth - margin - badgeWidth / 2, 9.8, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(148, 163, 184)
  doc.text(`Generated: ${generatedAt}`, pageWidth - margin, 17.5, { align: 'right' })

  // ---------------------------------------------------------------------------
  // 2. REPORT TITLE & METADATA STRIP
  // ---------------------------------------------------------------------------
  let cursorY = bannerHeight + 8

  doc.setTextColor(15, 23, 42)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12.5)
  doc.text(reportTitle.toUpperCase(), margin, cursorY)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(100, 116, 139)
  doc.text(`${categoryTitle}  •  ${rows.length} ${rows.length === 1 ? 'record' : 'records'}`, margin, cursorY + 4.8)

  cursorY += 8.5

  // Metadata info card
  const metaItems: { label: string; value: string }[] = [
    { label: 'CID', value: filters?.clientCode || (filters?.clientName ? 'Selected' : 'All') },
    { label: 'CLIENT', value: filters?.clientName || 'All Clients' },
    { label: 'SITE / GROUP', value: filters?.siteGroup || filters?.siteName || 'All Sites' },
    {
      label: 'PERIOD',
      value:
        filters?.dateFrom || filters?.dateTo
          ? `${filters?.dateFrom || 'Start'} → ${filters?.dateTo || 'Present'}`
          : 'All Dates',
    },
  ]
  if (filters?.employeeName) {
    metaItems.push({ label: 'EMPLOYEE', value: filters.employeeName })
  }

  const metaBoxH = 11
  doc.setFillColor(248, 250, 252) // #F8FAFC
  doc.setDrawColor(226, 232, 240) // #E2E8F0
  doc.setLineWidth(0.3)
  doc.roundedRect(margin, cursorY, contentWidth, metaBoxH, 1.5, 1.5, 'FD')

  const metaColW = contentWidth / metaItems.length
  metaItems.forEach((item, i) => {
    const x = margin + i * metaColW + 3
    if (i > 0) {
      doc.setDrawColor(226, 232, 240)
      doc.line(margin + i * metaColW, cursorY + 2, margin + i * metaColW, cursorY + metaBoxH - 2)
    }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.5)
    doc.setTextColor(100, 116, 139)
    doc.text(item.label, x, cursorY + 4.2)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(15, 23, 42)
    const maxChars = Math.max(14, Math.floor(metaColW / 2))
    const valText = item.value.length > maxChars ? `${item.value.slice(0, maxChars - 1)}…` : item.value
    doc.text(valText, x, cursorY + 8.6)
  })

  cursorY += metaBoxH + 4.5

  // ---------------------------------------------------------------------------
  // 3. KPI SUMMARY STRIP
  // ---------------------------------------------------------------------------
  if (summary.length > 0) {
    const gap = 3
    const cardCount = Math.min(summary.length, 4)
    const cardW = (contentWidth - gap * (cardCount - 1)) / cardCount
    const cardH = 13.5

    summary.slice(0, 4).forEach((stat, idx) => {
      const x = margin + idx * (cardW + gap)
      doc.setFillColor(255, 255, 255)
      doc.setDrawColor(226, 232, 240)
      doc.setLineWidth(0.3)
      doc.roundedRect(x, cursorY, cardW, cardH, 1.5, 1.5, 'FD')

      // Subtle teal left accent pill
      doc.setFillColor(15, 118, 110)
      doc.rect(x, cursorY + 2.2, 1.1, cardH - 4.4, 'F')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(6.8)
      doc.setTextColor(100, 116, 139)
      doc.text(stat.label.toUpperCase(), x + 4, cursorY + 4.8)

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(15, 23, 42)
      doc.text(stat.value, x + 4, cursorY + 10.6)
    })

    cursorY += cardH + 5
  }

  // ---------------------------------------------------------------------------
  // 4. DATA TABLE
  // ---------------------------------------------------------------------------
  const columnStyles: Record<number, { halign?: 'left' | 'right' | 'center' }> = {}
  columns.forEach((col, idx) => {
    if (isNumericColumn(col, rows, idx)) {
      columnStyles[idx] = { halign: 'right' }
    }
  })

  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin, bottom: 16 },
    head: [columns.map((c) => c.toUpperCase())],
    body: rows.map((r) => r.map((cell) => cleanCellValue(cell) || '-')),
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'helvetica',
      fontSize: columns.length > 9 ? 7 : 7.8,
      cellPadding: { top: 2.4, right: 2.5, bottom: 2.4, left: 2.5 },
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      fillColor: [15, 23, 42], // #0F172A Slate 900
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: columns.length > 9 ? 6.8 : 7.4,
      cellPadding: { top: 3, right: 2.5, bottom: 3, left: 2.5 },
      lineColor: [15, 23, 42],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
  })

  // ---------------------------------------------------------------------------
  // 5. RIGHT-ALIGNED TOTALS / SUMMARY FOOTER BLOCK
  // ---------------------------------------------------------------------------
  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 20
  const effectiveSummary: ExportSummaryStat[] =
    summary.length > 0 ? summary : [{ label: 'Total Records', value: String(rows.length) }]

  const summaryBoxW = 72
  const rowH = 6.5
  const summaryBoxH = effectiveSummary.length * rowH + 3
  let boxY = finalY + 5

  if (boxY + summaryBoxH > pageHeight - 16) {
    doc.addPage()
    boxY = 16
  }

  const boxX = pageWidth - margin - summaryBoxW
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(203, 213, 225)
  doc.setLineWidth(0.3)
  doc.roundedRect(boxX, boxY, summaryBoxW, summaryBoxH, 1.5, 1.5, 'FD')

  // Teal left strip
  doc.setFillColor(15, 118, 110)
  doc.rect(boxX, boxY, 1.4, summaryBoxH, 'F')

  effectiveSummary.forEach((stat, idx) => {
    const ry = boxY + 5.2 + idx * rowH
    if (idx > 0) {
      doc.setDrawColor(226, 232, 240)
      doc.line(boxX + 3, ry - 4.2, boxX + summaryBoxW - 3, ry - 4.2)
    }
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(71, 85, 105)
    doc.text(stat.label, boxX + 4.5, ry)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(15, 23, 42)
    doc.text(stat.value, boxX + summaryBoxW - 3.5, ry, { align: 'right' })
  })

  // ---------------------------------------------------------------------------
  // 6. RUNNING PAGE FOOTER ON EVERY PAGE
  // ---------------------------------------------------------------------------
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    const footerY = pageHeight - 8
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.25)
    doc.line(margin, footerY - 3.5, pageWidth - margin, footerY - 3.5)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(100, 116, 139)
    doc.text(`${companyName}  •  SiraO Security Operations ERP`, margin, footerY)
    doc.text('Confidential Operational Report', pageWidth / 2, footerY, { align: 'center' })
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, footerY, { align: 'right' })
  }

  doc.save(`sirao-${sanitizeFilename(reportId)}-${new Date().toISOString().slice(0, 10)}.pdf`)
}

// =============================================================================
// REDESIGNED TAX INVOICE PDF EXPORT
// =============================================================================
export async function exportInvoicePdf(payload: ExportInvoicePayload): Promise<void> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14
  const contentWidth = pageWidth - margin * 2

  const companyName = payload.company?.name?.trim() || 'SiraO Security Operations Ltd'
  const companyAddress = payload.company?.address?.trim() || ''

  // Top Header Banner
  doc.setFillColor(15, 23, 42)
  doc.rect(0, 0, pageWidth, 26, 'F')
  doc.setFillColor(15, 118, 110)
  doc.rect(0, 26, pageWidth, 1.5, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(companyName, margin, 11)

  if (companyAddress) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(203, 213, 225)
    doc.text(companyAddress, margin, 17.5)
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(255, 255, 255)
  doc.text('TAX INVOICE', pageWidth - margin, 11, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(153, 246, 228)
  doc.text(payload.invoiceNumber, pageWidth - margin, 17.5, { align: 'right' })

  // Client & Invoice Details
  let y = 36
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.roundedRect(margin, y, contentWidth, 20, 1.5, 1.5, 'FD')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.setTextColor(100, 116, 139)
  doc.text('BILL TO', margin + 4, y + 5.5)
  doc.setFontSize(10)
  doc.setTextColor(15, 23, 42)
  doc.text(payload.clientName, margin + 4, y + 11.5)
  if (payload.clientCode) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text(`Client Code: ${payload.clientCode}`, margin + 4, y + 16.5)
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(71, 85, 105)
  doc.text(`Issue Date: ${payload.issueDate.slice(0, 10)}`, pageWidth - margin - 4, y + 6.5, { align: 'right' })
  if (payload.dueDate) {
    doc.text(`Due Date: ${payload.dueDate.slice(0, 10)}`, pageWidth - margin - 4, y + 11.8, { align: 'right' })
  }
  if (payload.status) {
    doc.setTextColor(15, 118, 110)
    doc.text(`Status: ${payload.status.toUpperCase()}`, pageWidth - margin - 4, y + 17, { align: 'right' })
  }

  y += 26

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 20 },
    head: [['DESCRIPTION', 'HOURS', 'RATE', 'TOTAL']],
    body: payload.items.map((item) => [
      item.description,
      item.hours.toFixed(2),
      `£${item.rate.toFixed(2)}`,
      `£${item.amount.toFixed(2)}`,
    ]),
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
    },
  })

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 30
  const balance = Math.max(0, payload.totalAmount - payload.paidAmount)
  const totals = [
    { label: 'Subtotal', value: `£${payload.subtotal.toFixed(2)}`, bold: false },
    { label: 'VAT', value: `£${payload.taxAmount.toFixed(2)}`, bold: false },
    { label: 'Invoice Total', value: `£${payload.totalAmount.toFixed(2)}`, bold: true },
    { label: 'Paid', value: `£${payload.paidAmount.toFixed(2)}`, bold: false },
    { label: 'Balance Due', value: `£${balance.toFixed(2)}`, bold: true },
  ]

  const boxW = 72
  const boxX = pageWidth - margin - boxW
  const boxY = finalY + 6
  const boxH = totals.length * 6.8 + 4

  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(203, 213, 225)
  doc.roundedRect(boxX, boxY, boxW, boxH, 1.5, 1.5, 'FD')
  doc.setFillColor(15, 118, 110)
  doc.rect(boxX, boxY, 1.4, boxH, 'F')

  totals.forEach((row, i) => {
    const ry = boxY + 6 + i * 6.8
    doc.setFont('helvetica', row.bold ? 'bold' : 'normal')
    doc.setFontSize(row.bold ? 9 : 8.2)
    doc.setTextColor(row.bold ? 15 : 71, row.bold ? 23 : 85, row.bold ? 42 : 105)
    doc.text(row.label, boxX + 4.5, ry)
    doc.text(row.value, boxX + boxW - 3.5, ry, { align: 'right' })
  })

  // Footer
  const footerY = pageHeight - 8
  doc.setDrawColor(226, 232, 240)
  doc.line(margin, footerY - 3.5, pageWidth - margin, footerY - 3.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(100, 116, 139)
  doc.text(`${companyName}  •  SiraO Security Operations ERP`, margin, footerY)
  doc.text(`Generated ${formatGeneratedTimestamp()}`, pageWidth - margin, footerY, { align: 'right' })

  doc.save(`invoice-${sanitizeFilename(payload.invoiceNumber)}.pdf`)
}

// =============================================================================
// STRUCTURED EXCEL (.xlsx) EXPORT (Matches SiraO Sheet Format)
// =============================================================================
export async function exportReportExcel(payload: ExportReportPayload): Promise<void> {
  const XLSX = await import('xlsx')
  const { reportId, reportCode, reportTitle, columns, rows, summary, company, filters } = payload
  const colCount = Math.max(columns.length, 4)

  const companyName = company?.name?.trim() || 'SiraO Security Operations Ltd'
  const companyAddress = company?.address?.trim() || ''
  const companyBanner = companyAddress
    ? `${companyName} : ${companyName} ${companyAddress}`
    : companyName

  const titleLine = `${reportTitle.toUpperCase()} (${reportCode.toUpperCase()})`
  const metaRow = new Array<string>(colCount).fill('')
  metaRow[0] = `CID: ${filters?.clientCode || (filters?.clientName ? 'Selected' : 'All')}`
  metaRow[Math.min(2, colCount - 1)] = `Client Name: ${filters?.clientName || 'All Clients'}`
  if (colCount >= 6) {
    metaRow[5] = `Site Group Name: ${filters?.siteGroup || filters?.siteName || ''}`
  }

  const periodParts: string[] = []
  if (filters?.dateFrom || filters?.dateTo) {
    periodParts.push(`Period: ${filters?.dateFrom || 'Start'} to ${filters?.dateTo || 'Present'}`)
  }
  if (filters?.employeeName) periodParts.push(`Employee: ${filters.employeeName}`)
  periodParts.push(`Generated: ${formatGeneratedTimestamp()}`)

  const aoa: (string | number)[][] = [
    padRow([companyBanner], colCount),
    padRow([titleLine], colCount),
    metaRow,
    padRow(periodParts, colCount),
    new Array<string>(colCount).fill(''),
    columns.map((c) => c.toUpperCase()),
    ...rows.map((r) => padRow(r.map(cleanCellValue), colCount)),
    new Array<string>(colCount).fill(''),
  ]

  const effectiveSummary: ExportSummaryStat[] =
    summary.length > 0 ? summary : [{ label: 'Total Records', value: String(rows.length) }]
  for (const stat of effectiveSummary) {
    const sRow = new Array<string>(colCount).fill('')
    sRow[Math.max(0, colCount - 2)] = stat.label
    sRow[Math.max(1, colCount - 1)] = stat.value
    aoa.push(sRow)
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: colCount - 1 } },
  ]
  ws['!cols'] = columns.map((col) => ({ wch: Math.max(14, Math.min(34, col.length + 8)) }))

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Report')
  XLSX.writeFile(wb, `sirao-${sanitizeFilename(reportId)}-${new Date().toISOString().slice(0, 10)}.xlsx`)
}

// =============================================================================
// INDIVIDUAL EMPLOYEE PAYSLIP PDF EXPORT
// =============================================================================
export interface ExportPayslipPayload {
  periodLabel: string
  periodStart: string
  periodEnd: string
  employeeName: string
  employeePin: string
  regularHours: number
  overtimeHours: number
  grossWage: number
  expenses: number
  penalties: number
  advances: number
  otherDeduction: number
  netSalary: number
  paymentStatus: string
  paymentRef?: string | null
  company?: ExportCompanyInfo | null
}

export async function exportPayslipPdf(payload: ExportPayslipPayload): Promise<void> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ])

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 14
  const contentWidth = pageWidth - margin * 2
  const companyName = payload.company?.name?.trim() || 'SiraO Security Operations Ltd'

  doc.setFillColor(15, 23, 42)
  doc.rect(0, 0, pageWidth, 24, 'F')
  doc.setFillColor(15, 118, 110)
  doc.rect(0, 24, pageWidth, 1.5, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13.5)
  doc.text(companyName, margin, 11)
  doc.setFontSize(13)
  doc.text('PAYSLIP', pageWidth - margin, 11, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(153, 246, 228)
  doc.text(payload.periodLabel, pageWidth - margin, 17, { align: 'right' })

  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.roundedRect(margin, 32, contentWidth, 18, 1.5, 1.5, 'FD')
  doc.setTextColor(15, 23, 42)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.text(payload.employeeName, margin + 4, 39.5)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(71, 85, 105)
  doc.text(`PIN: ${payload.employeePin}`, margin + 4, 45.5)
  doc.text(`Period: ${payload.periodStart.slice(0, 10)} to ${payload.periodEnd.slice(0, 10)}`, pageWidth - margin - 4, 39.5, { align: 'right' })
  doc.text(
    `Status: ${payload.paymentStatus}${payload.paymentRef ? ` (${payload.paymentRef})` : ''}`,
    pageWidth - margin - 4,
    45.5,
    { align: 'right' }
  )

  autoTable(doc, {
    startY: 56,
    margin: { left: margin, right: margin },
    head: [['ITEM', 'HOURS / QTY', 'AMOUNT (£)']],
    body: [
      ['Regular Hours', `${payload.regularHours.toFixed(2)}h`, '—'],
      ['Overtime Hours (1.5×)', `${payload.overtimeHours.toFixed(2)}h`, '—'],
      ['Gross Wage (incl. Overtime)', '—', `£${payload.grossWage.toFixed(2)}`],
      ['Expenses Reimbursement', '—', `£${payload.expenses.toFixed(2)}`],
      ['Penalties / Deductions', '—', `-£${payload.penalties.toFixed(2)}`],
      ['Salary Advances Deducted', '—', `-£${payload.advances.toFixed(2)}`],
      ['Other Deductions', '—', `-£${payload.otherDeduction.toFixed(2)}`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8 },
    styles: { fontSize: 8.8, cellPadding: 3 },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
  })

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 120
  doc.setFillColor(15, 23, 42)
  doc.roundedRect(pageWidth - margin - 74, finalY + 6, 74, 13, 1.5, 1.5, 'F')
  doc.setTextColor(153, 246, 228)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('NET PAY', pageWidth - margin - 70, finalY + 14)
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(12)
  doc.text(`£${payload.netSalary.toFixed(2)}`, pageWidth - margin - 4, finalY + 14.5, { align: 'right' })

  doc.save(`payslip-${sanitizeFilename(payload.employeePin)}-${sanitizeFilename(payload.periodLabel)}.pdf`)
}
