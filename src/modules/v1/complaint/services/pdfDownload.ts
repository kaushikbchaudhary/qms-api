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

        const normalizeYesNo = (value: any) => {
            if (typeof value === 'string') {
                const normalized = value.trim().toLowerCase()
                if (['yes', 'y', 'true', '1'].includes(normalized)) return 'yes'
                if (['no', 'n', 'false', '0'].includes(normalized)) return 'no'
            }
            if (typeof value === 'boolean') {
                return value ? 'yes' : 'no'
            }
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

        const printCheckboxRow = (options: { label: string; checked: boolean }[], indent = 0) => {
            const row = options
                .map((option) => `${checkbox(option.checked)} ${option.label}`)
                .join('    ')
            doc.font('Helvetica').fontSize(10).text(row, { indent })
            doc.moveDown(0.2)
        }

        doc.font('Helvetica-Bold').fontSize(18).text('Complaint Form', { align: 'center' })
        doc.moveDown(0.6)

        printField('Date of Complaint Submission', formatDate(complaint.submission_date))
        printField('Date', formatDate(complaint.submission_date ?? complaint.created_on))
        printField('Complaint No', complaint.complaint_number)

        doc.moveDown(0.4)
        doc.font('Helvetica-Bold').fontSize(12).text('Customer Details:')
        doc.moveDown(0.2)
        printField('Customer Name', complaint.customer?.name)
        printField('Company (if applicable)', complaint.customer?.company)
        printField('Contact Number', complaint.customer?.contact_number)
        printField('Email Address', complaint.customer?.email)

        doc.moveDown(0.4)
        doc.font('Helvetica-Bold').fontSize(12).text('Product Details:')
        doc.moveDown(0.2)
        printField('Product Name/Model', complaint.product_details?.model)
        printField('Product Unique identifier/Batch no.', complaint.product_details?.batch_number)
        printField('Serial Number', complaint.product_details?.serial_number)
        printField('Date of Purchase/Rental/Lease', formatDate(complaint.product_details?.purchase_date))

        doc.moveDown(0.4)
        doc.font('Helvetica-Bold').fontSize(12).text('Nature of Complaint:')
        doc.moveDown(0.2)
        const complaintTypeName = (complaint.complaint_type?.name ?? '').toLowerCase()
        const complaintTypeDescription = complaint.complaint_type?.description
        doc.font('Helvetica-Bold').fontSize(10).text('Type of Complaint (Select one):')
        doc.moveDown(0.1)
        printCheckboxRow([
            { label: 'Performance issue', checked: complaintTypeName === 'performance issue' },
            { label: 'Faulty equipment', checked: complaintTypeName === 'faulty equipment' },
        ])
        printCheckboxRow([
            {
                label: 'Installation/Setup problem',
                checked: complaintTypeName === 'installation/setup problem',
            },
            {
                label: 'Communication or connectivity issue',
                checked: complaintTypeName === 'communication or connectivity issue',
            },
        ])
        printCheckboxRow([
            { label: 'User interface issue', checked: complaintTypeName === 'user interface issue' },
            { label: 'Other (please specify)', checked: complaintTypeName === 'other' },
        ])
        if (complaintTypeName === 'other') {
            printParagraph('If other, description', complaintTypeDescription, 2)
        }

        doc.moveDown(0.2)
        doc.font('Helvetica-Bold').fontSize(12).text('Detailed Description of the Issue:')
        doc.moveDown(0.2)
        printParagraph('Issue Description', complaint.issue_details?.description, 4)
        printField('When did the problem start?', formatDate(complaint.issue_details?.problem_start_date))
        printYesNoQuestion('Has the issue occurred before?', complaint.issue_details?.occurred_before)
        printParagraph('Steps to replicate the issue (if applicable)', complaint.issue_details?.replication_steps, 3)

        doc.moveDown(0.2)
        doc.font('Helvetica-Bold').fontSize(12).text('Customer Impact:')
        doc.moveDown(0.2)
        printParagraph('How is this issue affecting you?', complaint.customer_impact, 3)

        doc.moveDown(0.2)
        doc.font('Helvetica-Bold').fontSize(12).text('Previous Contact Regarding Issue:')
        doc.moveDown(0.2)
        const reportedBefore = normalizeYesNo(complaint.previous_contact?.reported_before)
        printYesNoQuestion('Have you reported this issue before?', complaint.previous_contact?.reported_before)
        if (reportedBefore === 'yes') {
            printField('Reference Number', complaint.previous_contact?.reference_number)
            printField('Date of contact', formatDate(complaint.previous_contact?.contact_date))
            printField('Person contacted (if applicable)', complaint.previous_contact?.person_contacted)
        } else {
            printField('Reference Number', '')
            printField('Date of contact', '')
            printField('Person contacted (if applicable)', '')
        }

        doc.moveDown(0.2)
        doc.font('Helvetica-Bold').fontSize(12).text('Action Taken by Customer (if any):')
        doc.moveDown(0.2)
        const troubleshootingDone = normalizeYesNo(complaint.customer_actions?.troubleshooting_done)
        printYesNoQuestion('Have you attempted any troubleshooting steps?', complaint.customer_actions?.troubleshooting_done)
        if (troubleshootingDone === 'yes') {
            printParagraph('If yes, please describe the actions taken', complaint.customer_actions?.troubleshooting_description, 3)
        } else {
            printParagraph('If yes, please describe the actions taken', '', 3)
        }

        doc.moveDown(0.2)
        doc.font('Helvetica-Bold').fontSize(12).text('Preferred Method of Resolution:')
        doc.moveDown(0.2)
        const resolutionName = (complaint.preferred_resolution_method?.name ?? '').toLowerCase()
        const resolutionDescription = complaint.preferred_resolution_method?.description
        doc.font('Helvetica-Bold').fontSize(10).text('How would you like us to resolve this issue?')
        doc.moveDown(0.1)
        printCheckboxRow([
            { label: 'Replacement', checked: resolutionName === 'replacement' },
            { label: 'Refund', checked: resolutionName === 'refund' },
            { label: 'Technical assistance', checked: resolutionName === 'technical assistance' },
        ])
        printCheckboxRow([
            { label: 'Further investigation', checked: resolutionName === 'further investigation' },
            { label: 'Other (please specify)', checked: resolutionName === 'other' },
        ])
        if (resolutionName === 'other') {
            printParagraph('If other, description', resolutionDescription, 2)
        }

        if (resolutionName === 'replacement') {
            doc.moveDown(0.2)
            doc.font('Helvetica-Bold').fontSize(11).text(
                'If Replacement done Provide Replacement details (Batch no., Serial Number, Mfg. Date etc.):'
            )
            printField('Replacement Batch no.', complaint.replacement_details?.batch_number)
            printField('Replacement Serial Number', complaint.replacement_details?.serial_number)
            printField('Manufacturing Date', formatDate(complaint.replacement_details?.mfg_date))
        }

        doc.moveDown(0.3)
        doc.font('Helvetica-Bold').fontSize(12).text('Attachments (if any):')
        doc.font('Helvetica').fontSize(10).text(
            'Attach supporting documents/images: [Attach files if needed, such as photos of the product or error messages]'
        )
        if (Array.isArray(complaint.attachments) && complaint.attachments.length > 0) {
            doc.moveDown(0.2)
            doc.list(complaint.attachments.map((item: any, index: number) => `${index + 1}. ${item}`))
        } else {
            doc.moveDown(0.2)
            doc.text('No attachments provided.')
        }

        doc.addPage()

        doc.font('Helvetica-Bold').fontSize(12).text('Complaint Handling Section (For Internal Use Only):')
        doc.moveDown(0.4)

        doc.font('Helvetica-Bold').fontSize(11).text('Received By:')
        printField('Name', complaint.received_info?.receiver_name)
        printField('Position', complaint.received_info?.receiver_role)
        printField('Date', formatDate(complaint.received_info?.received_date))

        doc.moveDown(0.2)
        doc.font('Helvetica-Bold').fontSize(11).text('Investigation:')
        printField('Date of Investigation', formatDate(complaint.investigation?.investigation_date))
        doc.font('Helvetica-Bold').fontSize(10).text('12.2 Investigating Officer:')
        if (Array.isArray(complaint.investigation?.investigating_officers) && complaint.investigation.investigating_officers.length > 0) {
            doc.font('Helvetica').fontSize(10)
            doc.text('Sr No.    Name                         Designation                      Sign')
            complaint.investigation.investigating_officers.forEach((officer: any, idx: number) => {
                doc.text(
                    `${officer.sr_no ?? idx + 1}`.padEnd(8) +
                        `${(officer.name ?? '').padEnd(28)}` +
                        `${(officer.designation ?? '').padEnd(32)}` +
                        `${officer.signature ?? ''}`
                )
            })
            doc.moveDown(0.3)
        } else {
            doc.font('Helvetica').fontSize(10)
            doc.text(line(90))
            doc.text(line(90))
            doc.text(line(90))
            doc.moveDown(0.3)
        }

        const rootCause = complaint.investigation?.root_cause?.identified ?? ''
        const rootCauseLower = rootCause.toLowerCase()
        doc.font('Helvetica-Bold').fontSize(10).text('12.3 Root Cause Identified:')
        printCheckboxRow([
            { label: 'Device Failure', checked: rootCauseLower === 'device failure' },
            { label: 'Manufacturing Issue', checked: rootCauseLower === 'manufacturing issue' },
        ])
        printCheckboxRow([
            { label: 'Labelling/IFU', checked: rootCauseLower === 'labelling/ifu' || rootCauseLower === 'labeling/ifu' },
            { label: 'Customer Misuse', checked: rootCauseLower === 'customer misuse' },
        ])
        printCheckboxRow([
            { label: 'No Fault Found', checked: rootCauseLower === 'no fault found' },
            { label: 'Other', checked: rootCauseLower === 'other' },
        ])
        printParagraph('Root Cause Description', complaint.investigation?.root_cause?.description, 3)

        doc.font('Helvetica-Bold').fontSize(11).text('Corrective/Preventive Action (if applicable)')
        printYesNoQuestion('CAPA Initiated?', complaint.investigation?.capa?.initiated)
        printField('CAPA Number', complaint.investigation?.capa?.number)
        printParagraph('Action Taken (if any)', complaint.investigation?.action_taken, 3)
        printField('Investigation Completion date', formatDate(complaint.investigation?.completion_details?.date))
        doc.font('Helvetica-Bold').fontSize(10).text('Above Action Approved By (QA/RA Head or Designee):')
        printField('Name', complaint.investigation?.completion_details?.name)
        printField('Signature', complaint.investigation?.completion_details?.signature)
        printField('Date', formatDate(complaint.investigation?.completion_details?.date))

        doc.moveDown(0.2)
        doc.font('Helvetica-Bold').fontSize(11).text('Customer Communication')
        printField('Date of Response to Customer', formatDate(complaint.customer_communication?.response_date))
        const mode = (complaint.customer_communication?.mode ?? '').toLowerCase()
        printCheckboxRow([
            { label: 'Email', checked: mode === 'email' },
            { label: 'Call', checked: mode === 'call' },
            { label: 'Letter', checked: mode === 'letter' },
            { label: 'Other', checked: mode === 'other' },
        ])
        printParagraph('Summary of Response Provided', complaint.customer_communication?.summary, 3)

        printYesNoQuestion('Update to Risk Management Report Require?', complaint.risk_management?.update_required)
        printParagraph('If Yes, Provide details', complaint.risk_management?.details, 3)

        doc.moveDown(0.2)
        doc.font('Helvetica-Bold').fontSize(11).text('Complaint Closure')
        const finalDisposition = (complaint.closure?.final_disposition ?? '').toLowerCase()
        doc.font('Helvetica-Bold').fontSize(10).text('Final Disposition:')
        printCheckboxRow([
            { label: 'Confirmed Device Defect', checked: finalDisposition === 'confirmed device defect' },
            { label: 'No Fault Found', checked: finalDisposition === 'no fault found' },
        ])
        printCheckboxRow([
            { label: 'Misuse by Customer', checked: finalDisposition === 'misuse by customer' },
            { label: 'Duplicate Complaint', checked: finalDisposition === 'duplicate' },
        ])
        printCheckboxRow([
            { label: 'Other', checked: finalDisposition === 'other' },
        ])
        if (finalDisposition === 'other') {
            printParagraph('Other (please specify)', complaint.closure?.closure_comments, 3)
        } else {
            printParagraph('Closure Comments', complaint.closure?.closure_comments, 3)
        }

        if (Array.isArray(complaint.closure?.reviewed_by) && complaint.closure.reviewed_by.length > 0) {
            doc.font('Helvetica-Bold').fontSize(10).text('Reviewed By (Investigator):')
            doc.font('Helvetica').fontSize(10).text('Sr No.    Name                         Designation                      Sign')
            complaint.closure.reviewed_by.forEach((reviewer: any, idx: number) => {
                doc.text(
                    `${reviewer.sr_no ?? idx + 1}`.padEnd(8) +
                        `${(reviewer.name ?? '').padEnd(28)}` +
                        `${(reviewer.designation ?? '').padEnd(32)}` +
                        `${reviewer.signature ?? ''}`
                )
            })
            doc.moveDown(0.3)
        } else {
            doc.font('Helvetica-Bold').fontSize(10).text('Reviewed By (Investigator):')
            doc.font('Helvetica').fontSize(10).text('Sr No.    Name                         Designation                      Sign')
            doc.moveDown(0.5)
        }

        doc.font('Helvetica-Bold').fontSize(10).text('Approved By (QA/RA Head or Designee):')
        printField('Name', complaint.closure?.approved_by?.qa_head_name)
        printField('Signature', complaint.closure?.approved_by?.signature)
        printField('Date', formatDate(complaint.closure?.approved_by?.date))

        doc.font('Helvetica').fontSize(8).fillColor('#555555').moveDown(1)
        doc.text(
            'This is a system-generated report replicating Appendix IV Complaint Form 2 template. '
                + 'Please review all fields and update as necessary to reflect the current investigation status.'
        )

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

export default generateComplaintPDF
