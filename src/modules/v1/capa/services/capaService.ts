import path from 'node:path';
import { promises as fs, existsSync, readFileSync } from 'node:fs';
import { Types, ClientSession } from 'mongoose';
import puppeteer, { Browser } from 'puppeteer';
import CapaModel from '../../../../models/capaModel';
import { CreateCapaInput } from '../validators/capaSchema';
import { createError } from '../../../../utils/createError';
import { getMrnPattern } from '../../../../services/mrnPatternService';

const PROJECT_ROOT = path.resolve(__dirname, '../../../../../');

const PLACEHOLDER = '';
const CHECKED = '✓';
const UNCHECKED = '';
const IMAGE_MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

const LOGO_FALLBACKS = [
  'public/logo/oom_logo_black.svg',
  'public/logo/oom_logo_black.png',
  'public/logo/oom_logo.png',
];

const MASTER_COPY_FALLBACKS = [
  'public/logo/mastercopy  2.jpeg',
  'public/logo/mastercopy 2.jpeg',
  'public/logo/mastercopy.jpeg',
  'public/logo/mastercopy.jpg',
  'public/logo/mastercopy.png',
];

const CONTROLLED_COPY_FALLBACKS = [
  'public/logo/Controlled copy stamp 1.jpg',
  'public/logo/controlled copy stamp 1.jpg',
  'public/logo/controlled copy stamp.jpg',
  'public/logo/controlled_copy_stamp.jpg',
  'public/logo/controlled_copy_stamp.png',
];

const ORGANISATION_NAME = 'Kali Medtech Pvt Ltd.';
const DOCUMENT_NUMBER = 'FOR/QAD/026/01';
const REVISION_NUMBER = '03';
const EFFECTIVE_DATE = '21/04/2025';

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return char;
    }
  });

const sanitize = (value?: string | null) => {
  if (value === undefined || value === null) {
    return PLACEHOLDER;
  }
  const trimmed = value.trim();
  if (!trimmed.length) {
    return PLACEHOLDER;
  }
  return escapeHtml(trimmed).replace(/\r?\n/g, '<br />');
};

const formatCategoryLabel = (value?: string | null) => {
  if (!value) {
    return undefined;
  }
  return value
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(' ');
};

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);

const toCheckbox = (value: boolean) => (value ? CHECKED : UNCHECKED);

const buildImageMarkup = (src: string | null, alt: string, className?: string, style?: string) => {
  if (!src) {
    return `<span>${escapeHtml(alt)}</span>`;
  }
  const classAttr = className ? ` class="${className}"` : '';
  const styleAttr = style ? ` style="${style}"` : '';
  return `<img src="${src}" alt="${escapeHtml(alt)}"${classAttr}${styleAttr} />`;
};

const toAbsolutePath = (candidate: string) =>
  path.isAbsolute(candidate) ? candidate : path.resolve(process.cwd(), candidate);

const loadImageDataUri = (absolutePath: string) => {
  try {
    const binary = readFileSync(absolutePath);
    const ext = path.extname(absolutePath).toLowerCase();
    const mime = IMAGE_MIME_MAP[ext] ?? 'image/png';
    return `data:${mime};base64,${binary.toString('base64')}`;
  } catch (error) {
    console.warn('Failed to load CAPA asset:', absolutePath, error);
    return null;
  }
};

const resolveAssetMarkup = ({
  envKey,
  fallbacks,
  alt,
  className,
  style,
}: {
  envKey: string;
  fallbacks: string[];
  alt: string;
  className?: string;
  style?: string;
}) => {
  const candidates: string[] = [];
  const envPath = process.env[envKey];
  if (envPath) {
    if (/^data:/i.test(envPath) || /^https?:\/\//i.test(envPath)) {
      return buildImageMarkup(envPath, alt, className, style);
    }
    candidates.push(envPath);
  }

  fallbacks.forEach((relativePath) => {
    candidates.push(relativePath);
    candidates.push(path.resolve(PROJECT_ROOT, relativePath));
  });

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (/^data:/i.test(candidate) || /^https?:\/\//i.test(candidate)) {
      return buildImageMarkup(candidate, alt, className, style);
    }
    const absolute = toAbsolutePath(candidate);
    if (existsSync(absolute)) {
      const dataUri = loadImageDataUri(absolute);
      if (dataUri) {
        return buildImageMarkup(dataUri, alt, className, style);
      }
    }
  }

  return `<span>${escapeHtml(alt)}</span>`;
};

const resolveTemplatePath = () => {
  const candidates = [
    path.resolve(process.cwd(), 'capa-template.html'),
    path.resolve(process.cwd(), 'qms-api', 'capa-template.html'),
    path.resolve(PROJECT_ROOT, 'capa-template.html'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw createError('FILE_NOT_FOUND', 'CAPA template not found on server.');
};

let cachedTemplate: string | null = null;
let cachedTemplatePath: string | null = null;

const loadTemplate = async () => {
  const templatePath = resolveTemplatePath();
  if (cachedTemplate && cachedTemplatePath === templatePath) {
    return cachedTemplate;
  }
  const template = await fs.readFile(templatePath, 'utf-8');
  cachedTemplate = template;
  cachedTemplatePath = templatePath;
  return template;
};

const applyTemplate = (template: string, tokens: Record<string, string>) =>
  template.replace(/{{\s*([\w]+)\s*}}/g, (_match, key: string) => tokens[key] ?? PLACEHOLDER);

const buildInlineFilePath = (capaId: string) => `api/v1/capa/${encodeURIComponent(capaId)}/pdf`;

type PreparedByInfo = {
  name?: string;
  designation?: string;
};

const resolvePreparedBy = (user?: any): PreparedByInfo => {
  if (user && typeof user === 'object') {
    const nameCandidate = user.name ?? user.fullName ?? '';
    const designationCandidate = user.designation ?? user.role ?? '';
    return {
      name: typeof nameCandidate === 'string' ? nameCandidate : undefined,
      designation: typeof designationCandidate === 'string' ? designationCandidate : undefined,
    };
  }
  return {};
};

const buildHeaderTemplate = (tokens: Record<string, string>) => `
<style>
  .capa-header { width: 100%; font-family: "Times New Roman", serif; font-size: 10pt; padding: 4mm 15mm 0; box-sizing: border-box; }
  .capa-header .stamp { text-align: center; margin-bottom: 4mm; }
  .capa-header .stamp img { max-height: 12mm; object-fit: contain; }
  .capa-header table { width: 100%; border-collapse: collapse; }
  .capa-header th, .capa-header td { border: 1px solid #000; padding: 2mm; font-size: 10pt; vertical-align: middle; text-align: left; }
  .capa-header td.align-center { text-align: center; }
  .capa-header .logo { width: 32mm; text-align: center; }
  .capa-header .logo img { max-width: 32mm; max-height: 16mm; object-fit: contain; }
</style>
<div class="capa-header">
  <div class="stamp">${tokens.masterCopyStamp}</div>
  <table>
    <tr>
      <td class="logo" rowspan="3">${tokens.logo}</td>
      <td class="align-center">${escapeHtml(tokens.organisationName ?? ORGANISATION_NAME)}</td>
      <td><strong>Document number</strong></td>
      <td>${escapeHtml(tokens.documentNumber ?? DOCUMENT_NUMBER)}</td>
    </tr>
    <tr>
      <td class="align-center" rowspan="2"><strong>Corrective or Preventive Action Request</strong></td>
      <td class="align-center" ><strong>Revision No.</strong></td>
      <td>${escapeHtml(tokens.revisionNumber ?? REVISION_NUMBER)}</td>
    </tr>
    <tr>
      <td class="align-center" ><strong>Effective date</strong></td>
      <td>${escapeHtml(tokens.effectiveDate ?? EFFECTIVE_DATE)}</td>
    </tr>
  </table>
</div>`;

const buildFooterTemplate = (tokens: Record<string, string>) => `
<style>
  .capa-footer { width: 100%; font-family: "Times New Roman", serif; font-size: 9pt; padding: 3mm 12mm; box-sizing: border-box; display: flex; justify-content: space-between; align-items: center; }
  .capa-footer img { max-height: 10mm; object-fit: contain; }
</style>
<div class="capa-footer">
  <div>${tokens.controlCopyStamp}</div>
  <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
</div>`;

const buildTokens = (payload: CreateCapaInput, preparedBy: PreparedByInfo) => {
  const {
    capaInitiationDate,
    capaActionCompletionDate,
    sourceOfCapa,
    complaintReference,
    description,
    capaCategory,
    impactsSafetyOrCompliance,
    isRepeated,
    proceedToCapa,
    rootCauseAnalysis,
    correction,
    correctiveAction,
    preventiveAction,
    extensionJustification,
    effectivenessPlan,
    effectivenessReviewDueDate,
    isCapaClosed,
    capaClosureDate,
  } = payload;

  const logoMarkup = resolveAssetMarkup({
    envKey: 'CAPA_PDF_LOGO_PATH',
    fallbacks: LOGO_FALLBACKS,
    alt: 'Organisation Logo',
    className: 'logo-img',
    style: 'max-width:30mm;max-height:15mm;object-fit:contain;',
  });

  const masterCopyStamp = resolveAssetMarkup({
    envKey: 'CAPA_PDF_MASTER_COPY_PATH',
    fallbacks: MASTER_COPY_FALLBACKS,
    alt: 'Master Copy',
    className: 'stamp-img',
    style: 'max-height:12mm;object-fit:contain;',
  });

  const controlCopyStamp = resolveAssetMarkup({
    envKey: 'CAPA_PDF_CONTROLLED_COPY_PATH',
    fallbacks: CONTROLLED_COPY_FALLBACKS,
    alt: 'Control Copy',
    className: 'stamp-img',
    style: 'max-height:12mm;object-fit:contain;',
  });

  return {
    logo: logoMarkup,
    masterCopyStamp,
    controlCopyStamp,
    organisationName: ORGANISATION_NAME,
    documentNumber: DOCUMENT_NUMBER,
    revisionNumber: REVISION_NUMBER,
    effectiveDate: EFFECTIVE_DATE,
    capaInitiationDate: formatDate(capaInitiationDate),
    capaActionCompletionDate: capaActionCompletionDate ? formatDate(capaActionCompletionDate) : PLACEHOLDER,
    sourceOfCapa: sanitize(sourceOfCapa),
    complaintReference: sanitize(complaintReference),
    description: sanitize(description),
    capaCategory: sanitize(formatCategoryLabel(capaCategory)),
    impactsSafetyOrComplianceText: sanitize(impactsSafetyOrCompliance),
    isRepeatedText: sanitize(isRepeated),
    rootCauseAnalysis: sanitize(rootCauseAnalysis),
    correction: sanitize(correction),
    correctiveAction: sanitize(correctiveAction),
    preventiveAction: sanitize(preventiveAction),
    extensionJustification: sanitize(extensionJustification),
    effectivenessPlan: sanitize(effectivenessPlan),
    effectivenessReviewDueDate: effectivenessReviewDueDate ? formatDate(effectivenessReviewDueDate) : PLACEHOLDER,
    proceedToCapaYes: toCheckbox(Boolean(proceedToCapa)),
    proceedToCapaNo: toCheckbox(!Boolean(proceedToCapa)),
    isCapaClosedYes: toCheckbox(Boolean(isCapaClosed)),
    isCapaClosedNo: toCheckbox(!Boolean(isCapaClosed)),
    capaClosureDate: capaClosureDate ? formatDate(capaClosureDate) : PLACEHOLDER,
    preparedByName: sanitize(preparedBy.name),
    preparedByDesignation: sanitize(preparedBy.designation),
  };
};

const buildFilename = (capaInitiationDate: Date) => {
  const formattedDate = formatDate(capaInitiationDate).replace(/\//g, '-');
  const timestamp = Date.now();
  return `CAPA_${formattedDate}_${timestamp}.pdf`;
};

const renderCapaPdfBuffer = async (payload: CreateCapaInput, preparedBy: PreparedByInfo) => {
  const template = await loadTemplate();
  const tokens = buildTokens(payload, preparedBy);
  const html = applyTemplate(template, tokens);
  const headerTemplate = buildHeaderTemplate(tokens);
  const footerTemplate = buildFooterTemplate(tokens);

  let browser: Browser | null = null;

  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate,
      footerTemplate,
      margin: { top: '55mm', bottom: '30mm', left: '15mm', right: '15mm' },
    });
  } finally {
    if (browser) {
      await browser
        .close()
        .catch((closeError) =>
          console.warn('Unable to close Puppeteer browser for CAPA generation:', closeError),
        );
    }
  }
};

const mapCapaDocument = (document: any) => {
  if (!document) {
    return null;
  }

  return {
    capaId: document.capa_id,
    initiationDate: document.capa_initiation_date,
    capaActionCompletionDate: document.capa_action_completion_date ?? null,
    sourceOfCapa: document.source_of_non_conformance ?? null,
    complaintReference: document.complaint_reference ?? null,
    description: document.description ?? null,
    capaCategory: document.capa_category ?? null,
    impactsSafetyOrCompliance: document.impacts_safety_or_compliance ?? null,
    isRepeated: document.is_repeated ?? null,
    proceedToCapa: Boolean(document.proceed_to_capa),
    effectivenessReviewDueDate: document.effectiveness_review_due_date ?? null,
    isCapaClosed: document.is_capa_closed ?? null,
    capaClosureDate: document.capa_closure_date ?? null,
    correction: document.correction ?? null,
    correctiveAction: document.corrective_action ?? null,
    preventiveAction: document.preventive_action ?? null,
    extensionJustification: document.extension_justification ?? null,
    effectivenessPlan: document.effectiveness_plan ?? null,
    preparedBy: document.prepared_by ?? null,
    fileUrl: document.pdf?.path ?? null,
    linkedComplaint: document.linked_complaint ? String(document.linked_complaint) : null,
    linkedNc: typeof document.linked_nc === 'string' && document.linked_nc.trim().length
      ? document.linked_nc
      : null,
    createdAt: document.created_at ?? null,
  };
};
const buildPayloadFromDocument = (document: any): CreateCapaInput => ({
  capaInitiationDate: document.capa_initiation_date,
  capaActionCompletionDate: document.capa_action_completion_date ?? undefined,
  sourceOfCapa: document.source_of_non_conformance ?? undefined,
  complaintReference: document.complaint_reference ?? undefined,
  description: document.description ?? undefined,
  capaCategory: document.capa_category ?? undefined,
  impactsSafetyOrCompliance: document.impacts_safety_or_compliance ?? undefined,
  isRepeated: document.is_repeated ?? undefined,
  proceedToCapa: Boolean(document.proceed_to_capa),
  rootCauseAnalysis: document.root_cause_analysis ?? undefined,
  correction: document.correction ?? undefined,
  correctiveAction: document.corrective_action ?? undefined,
  preventiveAction: document.preventive_action ?? undefined,
  extensionJustification: document.extension_justification ?? undefined,
  effectivenessPlan: document.effectiveness_plan ?? undefined,
  effectivenessReviewDueDate: document.effectiveness_review_due_date ?? undefined,
  isCapaClosed: document.is_capa_closed ?? undefined,
  capaClosureDate: document.capa_closure_date ?? undefined,
});

const resolvePreparedByFromDocument = (document: any): PreparedByInfo => ({
  name: document.prepared_by?.name ?? undefined,
  designation: document.prepared_by?.designation ?? undefined,
});

export const createCapaRecord = async (payload: CreateCapaInput, user?: any, session?: ClientSession | null) => {
  const preparedBy = resolvePreparedBy(user);
  const filename = buildFilename(payload.capaInitiationDate);
  const pdfBuffer = await renderCapaPdfBuffer(payload, preparedBy);
  const pdfBase64 = Buffer.from(pdfBuffer).toString('base64');

  try {
    const capaId = await getMrnPattern('capa', session ?? undefined);
    const filePath = buildInlineFilePath(capaId);

    const created = await CapaModel.create([
      {
        capa_id: capaId,
        capa_initiation_date: payload.capaInitiationDate,
        capa_action_completion_date: payload.capaActionCompletionDate,
        source_of_non_conformance: payload.sourceOfCapa,
        complaint_reference: payload.complaintReference,
        description: payload.description,
        capa_category: payload.capaCategory,
        impacts_safety_or_compliance: payload.impactsSafetyOrCompliance,
        is_repeated: payload.isRepeated,
        proceed_to_capa: Boolean(payload.proceedToCapa),
        root_cause_analysis: payload.rootCauseAnalysis,
        correction: payload.correction,
        corrective_action: payload.correctiveAction,
        preventive_action: payload.preventiveAction,
        extension_justification: payload.extensionJustification,
        effectiveness_plan: payload.effectivenessPlan,
        effectiveness_review_due_date: payload.effectivenessReviewDueDate,
        is_capa_closed: Boolean(payload.isCapaClosed),
        capa_closure_date: payload.capaClosureDate,
        prepared_by: {
          name: preparedBy.name,
          designation: preparedBy.designation,
        },
        pdf: {
          filename,
          path: filePath,
          generated_at: new Date(),
        },
        created_by: user?._id,
        created_by_snapshot: user
          ? {
              name: user?.name ?? user?.fullName ?? undefined,
              designation: user?.designation ?? undefined,
            }
          : undefined,
      }
    ], { session: session ?? undefined });

    const document = Array.isArray(created) ? created[0] : created;

    return {
      capaId,
      fileUrl: filePath,
      fileBase64: pdfBase64,
      filename,
      document,
    };
  } catch (error: any) {
    console.error('Failed to create CAPA record:', error);
    throw createError('INTERNAL_ERROR', 'Failed to generate CAPA PDF.');
  }
};

export const generateCapaPdfById = async (capaId: string) => {
  const document = await CapaModel.findOne({ capa_id: capaId });
  if (!document) {
    throw createError('CAPA_NOT_FOUND');
  }

  const payload = buildPayloadFromDocument(document);
  const preparedBy = resolvePreparedByFromDocument(document);
  const pdfBuffer = await renderCapaPdfBuffer(payload, preparedBy);
  const filename = document.pdf?.filename ?? buildFilename(payload.capaInitiationDate);

  return { buffer: pdfBuffer, filename };
};

const availableFilter = {
  $and: [
    { $or: [{ linked_complaint: null }, { linked_complaint: { $exists: false } }] },
    { $or: [{ linked_nc: null }, { linked_nc: { $exists: false } }, { linked_nc: '' }] },
  ],
};

export const listAvailableCapas = async () => {
  const records = await CapaModel.find(availableFilter)
    .sort({ created_at: -1 })
    .limit(50)
    .lean();

  return records.map(mapCapaDocument);
};

export const findCapaByIdentifier = async (capaId: string, options: { requireAvailable?: boolean } = {}) => {
  const normalized = typeof capaId === 'string' ? capaId.trim() : '';
  if (!normalized) {
    throw createError('CAPA_NOT_FOUND');
  }

  const document = await CapaModel.findOne({ capa_id: normalized }).lean();
  if (!document) {
    throw createError('CAPA_NOT_FOUND');
  }

  if (
    options.requireAvailable &&
    (document.linked_complaint || (typeof document.linked_nc === 'string' && document.linked_nc.trim().length > 0))
  ) {
    throw createError('CAPA_ALREADY_LINKED');
  }

  return mapCapaDocument(document);
};

export const linkCapaToComplaint = async ({
  complaintId,
  capaId,
  session = null,
}: {
  complaintId: string;
  capaId?: string | null;
  session?: ClientSession | null;
}) => {
  if (!complaintId || !Types.ObjectId.isValid(complaintId)) {
    throw createError('COMPLAINT_ID_REQUIRED');
  }

  const complaintObjectId = new Types.ObjectId(complaintId);
  const normalizedCapaId = typeof capaId === 'string' ? capaId.trim() : '';

  const resetFilter: Record<string, any> = { linked_complaint: complaintObjectId };
  if (normalizedCapaId) {
    resetFilter.capa_id = { $ne: normalizedCapaId };
  }

  await CapaModel.updateMany(resetFilter, { $set: { linked_complaint: null } }, { session: session ?? undefined });

  if (!normalizedCapaId) {
    return null;
  }

  const document = await CapaModel.findOne({ capa_id: normalizedCapaId }).session(session ?? null);
  if (!document) {
    throw createError('CAPA_NOT_FOUND');
  }

  const linkedComplaintId = document.linked_complaint ? String(document.linked_complaint) : null;
  if (linkedComplaintId && linkedComplaintId !== complaintId) {
    throw createError('CAPA_ALREADY_LINKED');
  }

  document.linked_complaint = complaintObjectId;
  await document.save({ session: session ?? undefined });

  return mapCapaDocument(document.toObject());
};

export const listCapas = async ({
  page = 1,
  pageSize = 10,
  search,
}: {
  page?: number;
  pageSize?: number;
  search?: string;
}) => {
  const normalizedPage = Number.isFinite(page) && page && page > 0 ? Math.floor(page) : 1;
  const normalizedPageSize =
    Number.isFinite(pageSize) && pageSize && pageSize > 0 ? Math.min(Math.floor(pageSize), 100) : 10;

  const filter: Record<string, any> = {};
  const trimSearch = typeof search === 'string' ? search.trim() : '';
  if (trimSearch.length) {
    const regex = new RegExp(trimSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { capa_id: regex },
      { source_of_non_conformance: regex },
      { complaint_reference: regex },
      { description: regex },
      { 'prepared_by.name': regex },
    ];
  }

  const skip = (normalizedPage - 1) * normalizedPageSize;

  const [items, total] = await Promise.all([
    CapaModel.find(filter).sort({ created_at: -1 }).skip(skip).limit(normalizedPageSize).lean(),
    CapaModel.countDocuments(filter),
  ]);

  return {
    list: items.map(mapCapaDocument),
    page: normalizedPage,
    pageSize: normalizedPageSize,
    total,
  };
};
