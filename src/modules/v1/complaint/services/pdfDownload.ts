import path from 'node:path'
import { existsSync, promises as fs } from 'node:fs'
import { Response } from 'express'
import puppeteer, { Browser } from 'puppeteer'
import { mapAssignmentsToInvestigatingOfficers } from '../../../../utils/complaintHelpers'

type ComplaintDocument = Record<string, any> & {
  complaint_number?: string
}

const INLINE_PLACEHOLDER = '__________'
const BLOCK_PLACEHOLDER = '________________________________________'
const CHECKED = '☑'
const UNCHECKED = '☐'

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.svg', '.webp'])
const VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v'])
const PDF_EXTENSIONS = new Set(['.pdf'])

const formatDate = (value?: string | Date | null) => {
  if (!value) return INLINE_PLACEHOLDER
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? INLINE_PLACEHOLDER : date.toLocaleDateString()
}

const escapeHtml = (input: string) =>
  input.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      case "'":
        return '&#39;'
      default:
        return char
    }
  })

const sanitizeInline = (value?: unknown) => {
  if (value === undefined || value === null) return INLINE_PLACEHOLDER
  const str = String(value).trim()
  return str.length === 0 ? INLINE_PLACEHOLDER : escapeHtml(str)
}

const sanitizeBlock = (value?: unknown) => {
  if (value === undefined || value === null) return BLOCK_PLACEHOLDER
  const str = String(value).trim()
  if (str.length === 0) return BLOCK_PLACEHOLDER
  return escapeHtml(str).replace(/\r?\n/g, '<br>')
}

const checkbox = (checked: boolean) => (checked ? CHECKED : UNCHECKED)

const normalizeYesNo = (value: any) => {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (['yes', 'y', 'true', '1'].includes(normalized)) return 'yes'
    if (['no', 'n', 'false', '0'].includes(normalized)) return 'no'
  }
  if (typeof value === 'boolean') return value ? 'yes' : 'no'
  return undefined
}

const yesNoCheckboxes = (value: any) => {
  const normalized = normalizeYesNo(value)
  return {
    yes: checkbox(normalized === 'yes'),
    no: checkbox(normalized === 'no'),
  }
}

const resolveTemplatePath = () => {
  const candidates = [
    path.resolve(process.cwd(), 'report.html'),
    path.resolve(process.cwd(), 'qms-api', 'report.html'),
    path.resolve(__dirname, '../../../../report.html'),
  ]

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate
    }
  }

  throw new Error('report.html template not found')
}

let cachedTemplate: string | null = null
let cachedTemplatePath: string | null = null

const loadTemplate = async () => {
  const templatePath = resolveTemplatePath()
  if (cachedTemplate && cachedTemplatePath === templatePath) {
    return cachedTemplate
  }

  const template = await fs.readFile(templatePath, 'utf-8')
  cachedTemplate = template
  cachedTemplatePath = templatePath
  return template
}

const applyTemplate = (template: string, tokens: Record<string, string>) =>
  template.replace(/{{\s*([\w]+)\s*}}/g, (_, key: string) => tokens[key] ?? '')

const headerTemplateSource = `
<style>
  .pdf-header { width: 100%; font-family: Arial, sans-serif; font-size: 12pt; box-sizing: border-box; padding: 4mm 15mm 6mm 15mm; }
  .pdf-header .master-copy-wrapper { display: flex; justify-content: center; margin-bottom: 20px; }
  .pdf-header table { width: 100%; border-collapse: collapse; }
  .pdf-header th, .pdf-header td { border: 1px solid #000; padding: 6px; text-align: center; vertical-align: middle; }
  .pdf-header .logo-cell { width: 120px; height: 60px; }
  .pdf-header .logo-cell img { max-width: 100%; max-height: 55px; object-fit: contain; }
  .pdf-header .title { font-size: 14pt; font-weight: bold; }
  .pdf-header img.master-copy-stamp { max-height: 42px; object-fit: contain; }
</style>
<div class="pdf-header">
  <div class="master-copy-wrapper">{{masterCopyStamp}}</div>
  <table>
    <tr>
      <td class="logo-cell" rowspan="3">{{logo}}</td>
      <th class="title">Kali MedTech Pvt. Ltd.</th>
      <td><strong>Document number</strong></td>
      <td>FOR/SMD/001/04</td>
    </tr>
    <tr>
      <td rowspan="2"><strong>Complaint Form</strong></td>
      <td><strong>Revision No.</strong></td>
      <td>02</td>
    </tr>
    <tr>
      <td><strong>Effective date</strong></td>
      <td>21/04/2025</td>
    </tr>
  </table>
</div>
`

const buildHeaderTemplate = (tokens: Record<string, string>) => applyTemplate(headerTemplateSource, tokens)

const footerTemplateSource = `
<style>
  .pdf-footer { font-family: Arial, sans-serif; font-size: 8pt; width: 100%; color: #555; padding: 4mm 15mm; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; }
  .pdf-footer .footer-stamp { display: flex; align-items: center; justify-content: flex-start; min-height: 24px; min-width: 120px; }
  .pdf-footer .footer-stamp img { max-height: 32px; object-fit: contain; }
  .pdf-footer .page-info { margin-left: auto; text-align: right; }
</style>
<div class="pdf-footer">
  <div class="footer-stamp">{{controlledCopyStamp}}</div>
  <div class="page-info">
    Page <span class="pageNumber"></span> of <span class="totalPages"></span>
  </div>
</div>
`

const buildFooterTemplate = (tokens: Record<string, string>) => applyTemplate(footerTemplateSource, tokens)

const resolveFilePath = (targetPath: string) => {
  if (!targetPath) return targetPath
  if (path.isAbsolute(targetPath)) return targetPath
  return path.resolve(process.cwd(), targetPath)
}

const createSignatureMarkup = async (
  signaturePath?: string | null,
  options: { inline?: boolean; className?: string } = {}
) => {
  if (!signaturePath) return '&nbsp;'

  const { inline = false, className } = options
  const baseStyle = inline
    ? 'max-width:90px; max-height:45px; object-fit:contain; display:inline-block; vertical-align:middle; margin-left:8px;'
    : 'max-width:90px; max-height:45px; object-fit:contain; display:block; margin:0 auto;'
  const classAttr = className ? ` class="${className}"` : ''

  if (signaturePath.startsWith('data:')) {
    return `<img src="${signaturePath}" alt="Signature"${classAttr} style="${baseStyle}" />`
  }

  const absolutePath = resolveFilePath(signaturePath)

  try {
    const binary = await fs.readFile(absolutePath)
    const ext = path.extname(absolutePath).toLowerCase()
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : ext === '.svg'
            ? 'image/svg+xml'
            : 'image/png'

    const dataUri = `data:${mime};base64,${binary.toString('base64')}`
    return `<img src="${dataUri}" alt="Signature"${classAttr} style="${baseStyle}" />`
  } catch (error) {
    console.warn('Failed to load signature for PDF generation:', signaturePath, error)
    return 'Signature not available'
  }
}

const renderInvestigatingOfficers = async (complaint: ComplaintDocument) => {
  const officersFromComplaint: any[] = Array.isArray(complaint?.investigation?.investigating_officers)
    ? complaint.investigation.investigating_officers
    : []
  const derivedOfficers = mapAssignmentsToInvestigatingOfficers(
    complaint?.investigation?.assignments ?? [],
    officersFromComplaint
  )
  const officers: any[] = officersFromComplaint.length > 0 ? officersFromComplaint : derivedOfficers
  const rowCount = Math.max(officers.length, 2)
  const rows: string[] = []

  for (let index = 0; index < rowCount; index += 1) {
    const officer = officers[index]
    const srNo = officer?.sr_no ?? index + 1
    const name = officer?.name ? escapeHtml(String(officer.name)) : '&nbsp;'
    const designation = officer?.designation ? escapeHtml(String(officer.designation)) : '&nbsp;'
    const signatureMarkup = await createSignatureMarkup(officer?.signature)

    rows.push(
      `<tr><td>${escapeHtml(String(srNo))}</td><td>${name}</td><td>${designation}</td><td>${signatureMarkup}</td></tr>`
    )
  }

  return rows.join('\n')
}

const renderReviewedBy = async (complaint: ComplaintDocument) => {
  const closureReviewers: any[] = Array.isArray(complaint?.closure?.reviewed_by)
    ? complaint.closure.reviewed_by
    : []

  const fallbackInvestigators: any[] = Array.isArray(complaint?.investigation?.investigating_officers)
    ? complaint.investigation.investigating_officers
    : []

  const reviewers = closureReviewers.length > 0 ? closureReviewers : fallbackInvestigators

  if (!reviewers.length) {
    return '<p>No reviewer details recorded.</p>'
  }

  const rows: string[] = []

  for (let index = 0; index < reviewers.length; index += 1) {
    const reviewer = reviewers[index] ?? {}
    const srNo = reviewer?.sr_no ?? index + 1
    const name = reviewer?.name ? escapeHtml(String(reviewer.name)) : '&nbsp;'
    const designation = reviewer?.designation ? escapeHtml(String(reviewer.designation)) : '&nbsp;'
    const signatureMarkup = await createSignatureMarkup(reviewer?.signature)

    rows.push(
      `<tr><td>${escapeHtml(String(srNo))}</td><td>${name}</td><td>${designation}</td><td>${signatureMarkup}</td></tr>`
    )
  }

  return `
<table>
  <thead>
    <tr>
      <th>Sr. No</th>
      <th>Name</th>
      <th>Designation</th>
      <th>Signature</th>
    </tr>
  </thead>
  <tbody>
    ${rows.join('\n')}
  </tbody>
</table>
`
}

const createLogoMarkup = async (logoPath?: string | null) => {
  if (!logoPath) return 'LOGO'

  try {
    const binary = await fs.readFile(logoPath)
    const ext = path.extname(logoPath).toLowerCase()
    const mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : ext === '.svg'
            ? 'image/svg+xml'
            : 'image/png'

    const dataUri = `data:${mime};base64,${binary.toString('base64')}`
    return `<img src="${dataUri}" alt="Logo" />`
  } catch (error) {
    console.warn('Failed to load logo for PDF generation:', error)
    return 'LOGO'
  }
}

const createStampMarkup = async (
  stampPath?: string | null,
  className?: string,
  alt: string = 'Stamp'
) => {
  if (!stampPath) return '&nbsp;'

  try {
    const absolutePath = resolveFilePath(stampPath)
    const dataUri = await toDataUri(absolutePath, 'image/png')
    const classAttr = className ? ` class="${className}"` : ''
    return `<img src="${dataUri}" alt="${escapeHtml(alt)}"${classAttr} />`
  } catch (error) {
    console.warn('Failed to load stamp for PDF generation:', stampPath, error)
    return '&nbsp;'
  }
}

const extensionMimeMap: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}

const toDataUri = async (absolutePath: string, fallbackMime = 'application/octet-stream') => {
  const ext = path.extname(absolutePath).toLowerCase()
  const mime = extensionMimeMap[ext] ?? fallbackMime
  const binary = await fs.readFile(absolutePath)
  return `data:${mime};base64,${binary.toString('base64')}`
}

const buildAttachmentCards = async (attachments: any[], attachmentBaseUrl?: string): Promise<string> => {
  if (!Array.isArray(attachments) || attachments.length === 0) {
    return '<div class="attachments-empty">No attachments provided.</div>'
  }

  const cards: string[] = []

  for (let index = 0; index < attachments.length; index += 1) {
    const attachment = attachments[index]
    const rawPath = typeof attachment === 'string'
      ? attachment
      : attachment?.path ?? attachment?.url ?? attachment?.location ?? ''

    const nameFromAttachment = attachment?.originalname ?? attachment?.name ?? ''
    const fileName = nameFromAttachment
      ? String(nameFromAttachment)
      : rawPath
        ? path.basename(rawPath)
        : `Attachment ${index + 1}`
    const sanitizedName = escapeHtml(fileName)

    const isRemote = typeof rawPath === 'string' && /^https?:/i.test(rawPath)
    let previewInner = '<span>📎</span>'
    let previewClass = 'icon'

    if (rawPath) {
      const ext = path.extname(rawPath).toLowerCase()

      try {
        if (rawPath.startsWith('data:image')) {
          previewClass = 'image'
          previewInner = `<img src="${rawPath}" alt="${sanitizedName}" />`
        } else if (isRemote && IMAGE_EXTENSIONS.has(ext)) {
          previewClass = 'image'
          previewInner = `<img src="${rawPath}" alt="${sanitizedName}" />`
        } else if (IMAGE_EXTENSIONS.has(ext)) {
          const absolutePath = resolveFilePath(rawPath)
          const dataUri = await toDataUri(absolutePath, 'image/png')
          previewClass = 'image'
          previewInner = `<img src="${dataUri}" alt="${sanitizedName}" />`
        } else if (VIDEO_EXTENSIONS.has(ext)) {
          previewClass = 'video'
          previewInner = '<span>🎥</span>'
        } else if (PDF_EXTENSIONS.has(ext)) {
          previewClass = 'icon'
          previewInner = '<span>📄</span>'
        } else {
          previewClass = 'icon'
          previewInner = `<span>${ext ? ext.replace('.', '').toUpperCase() : '📎'}</span>`
        }
      } catch (error) {
        console.warn('Failed to render attachment preview:', rawPath, error)
      }
    }

    let href = '#'
    if (rawPath) {
      if (isRemote) {
        href = rawPath
      } else {
        const cleaned = rawPath.startsWith('/') ? rawPath.slice(1) : rawPath
        const relativePath = cleaned.startsWith('uploads/') ? cleaned : `uploads/${cleaned}`
        href = attachmentBaseUrl ? `${attachmentBaseUrl}/${relativePath}` : `/${relativePath}`
      }
    }

    cards.push(`
      <a href="${href}" target="_blank" rel="noopener noreferrer" download="${sanitizedName}" class="attachment-card">
        <div class="attachment-preview-wrapper ${previewClass}">${previewInner}</div>
        <div class="attachment-name">${sanitizedName}</div>
      </a>
    `)
  }

  return `<div class="attachments-grid">${cards.join('\n')}</div>`
}

const buildTokens = async (
  complaint: ComplaintDocument,
  options: {
    logoPath?: string | null
    attachmentBaseUrl?: string
    masterCopyPath?: string | null
    controlledCopyPath?: string | null
  } = {}
) => {
  const { logoPath, attachmentBaseUrl, masterCopyPath, controlledCopyPath } = options
  const complaintTypeName = complaint?.complaint_type?.name ?? ''
  const complaintTypeDescription = complaint?.complaint_type?.description ?? ''
  const complaintType = complaintTypeName.toLowerCase()
  const sanitizedTypeName = complaintTypeName.trim().length > 0 ? escapeHtml(complaintTypeName) : ''
  const sanitizedTypeDescription =
    complaintTypeDescription && complaintTypeDescription.trim().length > 0
      ? escapeHtml(complaintTypeDescription)
      : ''

  const matchesType = (...needles: string[]) => {
    if (!complaintType) return false
    return needles.some((needle) => complaintType.includes(needle))
  }

  const naturePerformance = matchesType('performance')
  const natureFaulty = matchesType('faulty', 'equipment')
  const natureInstallation = matchesType('installation', 'setup', 'set-up')
  const natureCommunication = matchesType('communication', 'connectivity')
  const natureUI = matchesType('interface', 'ui')
  const natureHandled = naturePerformance || natureFaulty || natureInstallation || natureCommunication || natureUI

  const preferredResolutionName = complaint?.preferred_resolution_method?.name ?? ''
  const preferredResolution = preferredResolutionName.toLowerCase()
  const matchesResolution = (...needles: string[]) => {
    if (!preferredResolution) return false
    return needles.some((needle) => preferredResolution.includes(needle))
  }

  const preferredReplacement = matchesResolution('replace', 'replacement')
  const preferredRefund = matchesResolution('refund')
  const preferredTechnical = matchesResolution('technical', 'assist')
  const preferredFurtherInvestigation = matchesResolution('further', 'investigation')
  const preferredHandled =
    preferredReplacement || preferredRefund || preferredTechnical || preferredFurtherInvestigation

  const rootCauseIdentified = complaint?.investigation?.root_cause?.identified ?? ''
  const rootCause = String(rootCauseIdentified).toLowerCase()
  const matchesRootCause = (...needles: string[]) => {
    if (!rootCause) return false
    return needles.some((needle) => rootCause.includes(needle))
  }

  const closureDisposition = complaint?.closure?.final_disposition ?? ''
  const closure = String(closureDisposition).toLowerCase()
  const closureIsOther = closure === 'other'
  const matchesClosure = (...needles: string[]) => {
    if (!closure) return false
    return needles.some((needle) => closure.includes(needle))
  }

  const issueOccurred = yesNoCheckboxes(complaint?.issue_details?.occurred_before)
  const reportedBefore = yesNoCheckboxes(complaint?.previous_contact?.reported_before)
  const troubleshootingDone = yesNoCheckboxes(complaint?.customer_actions?.troubleshooting_done)
  const capaInitiated = yesNoCheckboxes(complaint?.investigation?.capa?.initiated)
  const communicationMode = String(complaint?.customer_communication?.mode ?? '').toLowerCase()

  const attachmentList = Array.isArray(complaint?.attachments) ? complaint.attachments : []
  const attachmentsGrid = await buildAttachmentCards(attachmentList, attachmentBaseUrl)

  const receivedInfo = complaint?.received_info
  const receivedByName = sanitizeInline(receivedInfo?.receiver_name)
  const receivedByPosition = sanitizeInline(receivedInfo?.receiver_role)
  const receivedByDate = formatDate(receivedInfo?.received_date)

  const investigatingOfficersRows = await renderInvestigatingOfficers(complaint)

  const reviewedByTable = await renderReviewedBy(complaint)

  const replacementDetails = complaint?.replacement_details ?? {}
  const replacementBatch = sanitizeInline(replacementDetails?.batch_number)
  const replacementSerial = sanitizeInline(replacementDetails?.serial_number)
  const replacementMfgDate = formatDate(replacementDetails?.mfg_date)

  const investigationSummary = sanitizeBlock(
    complaint?.investigation?.summary ??
      complaint?.investigation?.notes ??
      complaint?.investigation?.remarks ??
      complaint?.investigation?.details
  )
  const investigationDate = formatDate(complaint?.investigation?.investigation_date)

  const completionDetails = complaint?.investigation?.completion_details ?? {}
  const investigationCompletionName = sanitizeInline(completionDetails?.name)
  const investigationCompletionSignature = await createSignatureMarkup(completionDetails?.signature, {
    inline: true,
  })
  const investigationCompletionApprovalDate = formatDate(completionDetails?.date)

  const riskUpdate = yesNoCheckboxes(complaint?.risk_management?.update_required)
  const riskManagementDetails = sanitizeBlock(complaint?.risk_management?.details)

  const closureApprovedInfo = complaint?.closure?.approved_by ?? {}
  const closureApprovedName = sanitizeInline(closureApprovedInfo?.qa_head_name)
  const closureApprovedSignature = await createSignatureMarkup(closureApprovedInfo?.signature, {
    inline: true,
  })
  const closureApprovedDate = formatDate(closureApprovedInfo?.date)

  const rootCauseDescriptionText = sanitizeBlock(complaint?.investigation?.root_cause?.description)

  const natureOtherText = natureHandled
    ? `${UNCHECKED} Other (please specify): ${sanitizedTypeDescription || '__________'}`
    : sanitizedTypeName || sanitizedTypeDescription
      ? `${CHECKED} Other (please specify): ${
          sanitizedTypeDescription
            ? sanitizedTypeName
              ? `${sanitizedTypeName} - ${sanitizedTypeDescription}`
              : sanitizedTypeDescription
            : sanitizedTypeName
        }`
      : `${UNCHECKED} Other (please specify): __________`

  const logo = await createLogoMarkup(logoPath)
  const masterCopyStamp = await createStampMarkup(masterCopyPath, 'master-copy-stamp', 'Master Copy')
  const controlledCopyStamp = await createStampMarkup(
    controlledCopyPath,
    'controlled-copy-stamp',
    'Controlled Copy'
  )

  const rootCauseDescription = complaint?.investigation?.root_cause?.description ?? ''
  const otherRootCause =
    !matchesRootCause('device', 'failure') &&
    !matchesRootCause('manufacturing') &&
    !matchesRootCause('labelling', 'labeling', 'ifu') &&
    !matchesRootCause('customer', 'misuse') &&
    !matchesRootCause('no fault', 'no-fault') &&
    (rootCauseIdentified || rootCauseDescription)

  const closureOtherDetails = closureIsOther
    ? sanitizeBlock(complaint?.closure?.final_disposition_other ?? '__________')
    : '__________'

  return {
    logo,
    submissionDate: formatDate(complaint?.submission_date),
    complaintNumber: sanitizeInline(complaint?.complaint_number),
    customerName: sanitizeInline(complaint?.customer?.name),
    customerCompany: sanitizeInline(complaint?.customer?.company),
    customerContact: sanitizeInline(complaint?.customer?.contact_number),
    customerEmail: sanitizeInline(complaint?.customer?.email),
    productName: sanitizeInline(complaint?.product_details?.model),
    productBatch: sanitizeInline(complaint?.product_details?.batch_number),
    productSerial: sanitizeInline(complaint?.product_details?.serial_number),
    purchaseDate: formatDate(complaint?.product_details?.purchase_date),
    naturePerformance: checkbox(naturePerformance),
    natureFaulty: checkbox(natureFaulty),
    natureInstallation: checkbox(natureInstallation),
    natureCommunication: checkbox(natureCommunication),
    natureUI: checkbox(natureUI),
    natureOther: natureOtherText,
    issueDescription: sanitizeBlock(complaint?.issue_details?.description),
    problemStartDate: formatDate(complaint?.issue_details?.problem_start_date),
    issueOccurredBeforeYes: issueOccurred.yes,
    issueOccurredBeforeNo: issueOccurred.no,
    replicationSteps: sanitizeBlock(complaint?.issue_details?.replication_steps),
    customerImpact: sanitizeBlock(complaint?.customer_impact),
    reportedBeforeYes: reportedBefore.yes,
    reportedBeforeNo: reportedBefore.no,
    referenceNumber: sanitizeInline(complaint?.previous_contact?.reference_number),
    contactDate: formatDate(complaint?.previous_contact?.contact_date),
    personContacted: sanitizeInline(complaint?.previous_contact?.person_contacted),
    troubleshootingDoneYes: troubleshootingDone.yes,
    troubleshootingDoneNo: troubleshootingDone.no,
    troubleshootingDescription: sanitizeBlock(complaint?.customer_actions?.troubleshooting_description),
    preferredReplacement: checkbox(preferredReplacement),
    preferredRefund: checkbox(preferredRefund),
    preferredTechnical: checkbox(preferredTechnical),
    preferredFurtherInvestigation: checkbox(preferredFurtherInvestigation),
    preferredOther: preferredHandled
      ? `${UNCHECKED} Other (please specify): __________`
      : preferredResolutionName
        ? `${CHECKED} Other (please specify): ${escapeHtml(preferredResolutionName)}`
        : `${UNCHECKED} Other (please specify): __________`,
    replacementBatch,
    replacementSerial,
    replacementMfgDate,
    attachmentsGrid,
    masterCopyStamp,
    controlledCopyStamp,
    receivedByName,
    receivedByPosition,
    receivedByDate,
    investigationSummary,
    investigationDate,
    investigatingOfficersRows,
    rootCauseDeviceFailure: checkbox(matchesRootCause('device', 'failure')),
    rootCauseManufacturing: checkbox(matchesRootCause('manufacturing')),
    rootCauseLabelling: checkbox(matchesRootCause('labelling', 'labeling', 'ifu')),
    rootCauseCustomerMisuse: checkbox(matchesRootCause('customer', 'misuse')),
    rootCauseNoFaultFound: checkbox(matchesRootCause('no fault', 'no-fault')),
    rootCauseOther: otherRootCause
      ? `${CHECKED} Other: ${escapeHtml(String(rootCauseIdentified || rootCauseDescription))}`
      : `${UNCHECKED} Other: __________`,
    rootCauseDescription: rootCauseDescriptionText,
    capaInitiatedYes: capaInitiated.yes,
    capaInitiatedNo: capaInitiated.no,
    capaNumber: sanitizeInline(complaint?.investigation?.capa?.number),
    investigationCompletionDate: formatDate(
      complaint?.investigation?.completion_details?.date ||
        complaint?.investigation?.investigation_date
    ),
    investigationCompletionName,
    investigationCompletionSignature,
    investigationCompletionApprovalDate,
    responseDate: formatDate(complaint?.customer_communication?.response_date),
    modeEmail: checkbox(communicationMode.includes('email')),
    modeCall: checkbox(communicationMode.includes('call')),
    modeLetter: checkbox(communicationMode.includes('letter')),
    modeOther: checkbox(
      communicationMode.length > 0 &&
        !communicationMode.includes('email') &&
        !communicationMode.includes('call') &&
        !communicationMode.includes('letter')
    ),
    communicationSummary: sanitizeBlock(complaint?.customer_communication?.summary),
    riskUpdateYes: riskUpdate.yes,
    riskUpdateNo: riskUpdate.no,
    riskManagementDetails,
    closureDeviceDefect: checkbox(matchesClosure('device defect')), 
    closureNoFault: checkbox(matchesClosure('no fault')), 
    closureMisuse: checkbox(matchesClosure('misuse')), 
    closureDuplicate: checkbox(matchesClosure('duplicate')), 
    closureOther: closureIsOther
      ? `${CHECKED} Other (please specify): ${escapeHtml(String(complaint?.closure?.final_disposition_other || '__________'))}`
      : `${UNCHECKED} Other (please specify): __________`,
    closureOtherDetails,
    reviewedByTable,
    closureApprovedName,
    closureApprovedSignature,
    closureApprovedDate,
  }
}

export const generateComplaintPDF = async (
  complaintDoc: ComplaintDocument,
  res: Response,
  options: {
    logoPath?: string | null
    attachmentBaseUrl?: string
    masterCopyPath?: string | null
    controlledCopyPath?: string | null
  } = {}
) => {
  let browser: Browser | undefined

  try {
    const complaint =
      typeof (complaintDoc as any).toObject === 'function'
        ? (complaintDoc as any).toObject({ getters: true, virtuals: false })
        : complaintDoc

    const template = await loadTemplate()
    const tokens = await buildTokens(complaint, options)
    const html = applyTemplate(template, tokens)
    const headerTemplate = buildHeaderTemplate(tokens)
    const footerTemplate = buildFooterTemplate(tokens)

    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    })

    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'networkidle0' })

    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate,
      footerTemplate,
      margin: { top: '55mm', bottom: '25mm', left: '15mm', right: '15mm' },
    })

    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="complaint-${complaint.complaint_number ?? 'report'}.pdf"`
      )
    }

    res.send(pdfBuffer)
  } catch (error: any) {
    console.error('Error generating complaint PDF:', error)
    if (!res.headersSent) {
      const message = String(error?.message ?? error ?? '')
      const missingLibraryMatch = message.match(/error while loading shared libraries: ([^:]+):/i)

      if (missingLibraryMatch) {
        res.status(500).json({
          error: 'Failed to generate PDF',
          details: `Missing system library: ${missingLibraryMatch[1]}`,
          resolution: 'Install the Chromium dependencies (e.g. libatk1.0-0, libatk-bridge2.0-0, libdrm2, libxkbcommon0, libgbm1, libpango-1.0-0, libcairo2, libasound2, libxcomposite1, libxdamage1, libxfixes3, libxrandr2, libxcb-dri3-0, libxshmfence1, libnss3, libgtk-3-0) and restart the service.'
        })
      } else {
        res.status(500).json({
          error: 'Failed to generate PDF',
          details: message || 'Unknown error',
        })
      }
    }
  } finally {
    if (browser) {
      await browser.close().catch((closeError: unknown) => {
        console.warn('Failed to close Puppeteer browser:', closeError)
      })
    }
  }
}
