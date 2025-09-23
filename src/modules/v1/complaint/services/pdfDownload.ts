import PDFDocument from 'pdfkit'
import { Response } from 'express'

type ComplaintDocument = Record<string, any> & {
  complaint_number?: string
}

const formatDate = (value?: string | Date | null) => {
  if (!value) return undefined
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date.toLocaleDateString()
}

const checkbox = (checked: boolean) => (checked ? '[X]' : '[ ]')
const line = (length = 40) => '_'.repeat(length)
const multilinePlaceholder = (lines = 3, length = 90) =>
  Array.from({ length: lines }, () => line(length)).join('\n')

/**
 * Draw a simple table
 * @param doc PDFDocument
 * @param startX left margin
 * @param startY top position
 * @param colWidths array of widths per column
 * @param headers array of header labels
 * @param rows array of row arrays
 */
function drawTable(
  doc: PDFKit.PDFDocument,
  startX: number,
  startY: number,
  colWidths: number[],
  headers: string[],
  rows: string[][]
) {
  const rowHeight = 20
  const tableWidth = colWidths.reduce((a, b) => a + b, 0)

  // draw header background
  doc.rect(startX, startY, tableWidth, rowHeight).fill('#eeeeee').stroke()
  doc.fillColor('#000').font('Helvetica-Bold').fontSize(9)

  // headers
  let x = startX
  headers.forEach((h, i) => {
    doc.text(h, x + 4, startY + 5, { width: colWidths[i] - 8, align: 'left' })
    x += colWidths[i]
  })

  // rows
  let y = startY + rowHeight
  doc.font('Helvetica').fontSize(9)
  rows.forEach((row) => {
    x = startX
    row.forEach((cell, i) => {
      doc.rect(x, y, colWidths[i], rowHeight).stroke()
      doc.text(cell ?? '', x + 4, y + 5, { width: colWidths[i] - 8, align: 'left' })
      x += colWidths[i]
    })
    y += rowHeight
  })

  return y // return last y for continuing content
}


export const generateComplaintPDF = async (
  complaintDoc: ComplaintDocument,
  res: Response,
  _options: { logoPath?: string | null } = {}
) => {
  try {
    const complaint =
      typeof (complaintDoc as any).toObject === 'function'
        ? (complaintDoc as any).toObject({ getters: true, virtuals: false })
        : complaintDoc

    const doc = new PDFDocument({ size: 'A4', margin: 50 })

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="complaint-${complaint.complaint_number ?? 'report'}.pdf"`
    )

    doc.pipe(res)

    // ====== HEADER ======
    // ====== HEADER ======
// ====== HEADER ======
const headerY = 40

// Left: Logo
if (_options.logoPath) {
  try {
    doc.image(_options.logoPath, 50, headerY, { width: 100, height: 50 })
  } catch {
    doc.rect(50, headerY, 100, 50).stroke()
    doc.fontSize(8).text('LOGO', 85, headerY + 20, { align: 'center' })
  }
} else {
  doc.rect(50, headerY, 100, 50).stroke()
  doc.fontSize(8).text('LOGO', 85, headerY + 20, { align: 'center' })
}

// Right: Metadata block
const metaX = 180 // start just to the right of logo
doc.font('Helvetica').fontSize(9)
doc.text('Kali MedTech Pvt. Ltd.', metaX, headerY)
doc.text('Document number: FOR/SMD/001/04', metaX)
doc.text('Complaint Form', metaX)
doc.text('Revision No.: 02', metaX)
doc.text('Effective date: __________', metaX)

// Reset cursor to full-width flow below header
doc.moveTo(50, headerY + 70) // horizontal line if you want a divider
doc.lineTo(545, headerY + 70).stroke()

doc.y = headerY + 80 // drop cursor below header row
doc.x = 50           // reset to left margin


    // Utility printers
    const printField = (label: string, value?: string | number | null, length = 40) => {
      const stringValue =
        value === undefined || value === null || value === '' ? line(length) : String(value)
      doc.font('Helvetica-Bold').fontSize(10).text(`${label}: `, { continued: true })
      doc.font('Helvetica').fontSize(10).text(stringValue)
      doc.moveDown(0.2)
    }

    const printParagraph = (label: string, value?: string | null, lines = 3) => {
      doc.font('Helvetica-Bold').fontSize(10).text(`${label}:`)
      doc.font('Helvetica').fontSize(10)
      if (value && value.trim().length > 0) {
        doc.text(value)
      } else {
        doc.text(multilinePlaceholder(lines))
      }
      doc.moveDown(0.4)
    }

    const printCheckboxRow = (options: { label: string; checked: boolean }[], indent = 0) => {
      const row = options.map((o) => `${checkbox(o.checked)} ${o.label}`).join('    ')
      doc.font('Helvetica').fontSize(10).text(row, { indent })
      doc.moveDown(0.2)
    }

    const normalizeYesNo = (value: any) => {
      if (typeof value === 'string') {
        const n = value.trim().toLowerCase()
        if (['yes', 'y', 'true', '1'].includes(n)) return 'yes'
        if (['no', 'n', 'false', '0'].includes(n)) return 'no'
      }
      if (typeof value === 'boolean') return value ? 'yes' : 'no'
      return undefined
    }

    const printYesNoQuestion = (label: string, value: any) => {
      const normalized = normalizeYesNo(value)
      doc.font('Helvetica-Bold').fontSize(10).text(`${label}:`)
      doc.font('Helvetica').fontSize(10).text(
        `${checkbox(normalized === 'yes')} Yes    ${checkbox(normalized === 'no')} No`
      )
      doc.moveDown(0.2)
    }

    // ====== FORM CONTENT ======
    printField('Date of Complaint Submission', formatDate(complaint.submission_date))
    printField('Complaint No', complaint.complaint_number)

    doc.moveDown(0.4)
    doc.font('Helvetica-Bold').fontSize(12).text('Customer Details:')
    printField('Customer Name', complaint.customer?.name)
    printField('Company (if applicable)', complaint.customer?.company)
    printField('Contact Number', complaint.customer?.contact_number)
    printField('Email Address', complaint.customer?.email)

    doc.moveDown(0.4)
    doc.font('Helvetica-Bold').fontSize(12).text('Product Details:')
    printField('Product Name/Model', complaint.product_details?.model)
    printField('Batch no.', complaint.product_details?.batch_number)
    printField('Serial Number', complaint.product_details?.serial_number)
    printField('Date of Purchase/Rental/Lease', formatDate(complaint.product_details?.purchase_date))

    doc.moveDown(0.4)
    doc.font('Helvetica-Bold').fontSize(12).text('Nature of Complaint:')
    doc.font('Helvetica').fontSize(10).text('Type of Complaint (Select one):')
    printCheckboxRow([
      { label: 'Performance issue', checked: false },
      { label: 'Faulty equipment', checked: false },
    ])
    printCheckboxRow([
      { label: 'Installation/Setup problem', checked: false },
      { label: 'Connectivity issue', checked: false },
    ])
    printCheckboxRow([
      { label: 'User interface issue', checked: false },
      { label: 'Other (please specify)', checked: false },
    ])

    // ====== Investigation Officers Table ======
doc.font('Helvetica-Bold').fontSize(11).text('12.2 Investigating Officer:')

const tableStartY = doc.y + 10
const headers = ['Sr No.', 'Name', 'Designation', 'Sign']
const colWidths = [50, 150, 150, 100]

// sample rows (replace with complaint.investigation.investigating_officers)
const rows = [
  ['1', 'Dr. A. Kumar', 'QA Officer', ''],
  ['2', '', '', '']
]

const endY = drawTable(doc, 50, tableStartY, colWidths, headers, rows)

// move cursor below the table
doc.y = endY + 10


    doc.moveDown(0.4)
    doc.font('Helvetica-Bold').fontSize(12).text('Detailed Description of the Issue:')
    printParagraph('Issue Description')
    printField('When did the problem start?')
    printYesNoQuestion('Has the issue occurred before?', undefined)
    printParagraph('Steps to replicate the issue (if applicable)', '', 3)

    // === Keep adding other sections same as your existing code ===
    // Customer Impact, Previous Contact, Action Taken, Resolution, Attachments, Handling Section, etc.

    // Finish
    doc.end()
  } catch (error: any) {
    console.error('Error generating PDF:', error)
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Failed to generate PDF',
        details: error?.message ?? 'Unknown error',
      })
    }
  }
}
