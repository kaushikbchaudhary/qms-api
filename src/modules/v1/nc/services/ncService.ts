import path from 'node:path';
import { existsSync, readFileSync, promises as fs } from 'node:fs';
import puppeteer, { Browser } from 'puppeteer';
import NcModel from '../../../../models/ncModel';
import { ClientSession } from 'mongoose';
import { CreateNcInput } from '../validators/ncSchema';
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
const DOCUMENT_NUMBER = 'FOR/QAD/028/04';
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

const formatDate = (date?: Date | null) => {
  if (!date) return PLACEHOLDER;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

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
    console.warn('Failed to load NC asset:', absolutePath, error);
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
    path.resolve(process.cwd(), 'nc-template.html'),
    path.resolve(process.cwd(), 'qms-api', 'nc-template.html'),
    path.resolve(PROJECT_ROOT, 'nc-template.html'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw createError('FILE_NOT_FOUND', 'NC template not found on server.');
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

const buildInlineNcFilePath = (ncNumber: string) => `api/v1/nc/${encodeURIComponent(ncNumber)}/pdf`;

const buildHeaderTemplate = (tokens: Record<string, string>) => `
<style>
  .nc-header { width: 100%; font-family: "Times New Roman", serif; font-size: 10pt; padding: 4mm 15mm 0; box-sizing: border-box; }
  .nc-header .stamp { text-align: center; margin-bottom: 4mm; }
  .nc-header .stamp img { max-height: 12mm; object-fit: contain; }
  .nc-header table { width: 100%; border-collapse: collapse; }
  .nc-header th, .nc-header td { border: 1px solid #000; padding: 2mm; font-size: 10pt; vertical-align: middle; text-align: left; }
  .nc-header td.align-center { text-align: center; }
  .nc-header .logo { width: 32mm; text-align: center; }
  .nc-header .logo img { max-width: 32mm; max-height: 16mm; object-fit: contain; }
</style>
<div class="nc-header">
  <div class="stamp">${tokens.masterCopyStamp}</div>
  <table>
    <tr>
      <td class="logo" rowspan="3">${tokens.logo}</td>
      <td class="align-center">${escapeHtml(tokens.organisationName ?? ORGANISATION_NAME)}</td>
      <td class="align-center" ><strong>Document number</strong></td>
      <td>${escapeHtml(tokens.documentNumber ?? DOCUMENT_NUMBER)}</td>
    </tr>
    <tr>
      <td class="align-center" rowspan="2"><strong>Non-Conformance Report</strong></td>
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
  .nc-footer { width: 100%; font-family: "Times New Roman", serif; font-size: 9pt; padding: 3mm 12mm; box-sizing: border-box; display: flex; justify-content: space-between; align-items: center; }
  .nc-footer img { max-height: 10mm; object-fit: contain; }
</style>
<div class="nc-footer">
  <div>${tokens.controlCopyStamp}</div>
  <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
</div>`;

const SOURCE_KEYS: Record<string, string> = {
  'incoming-material': 'sourceIncomingMaterial',
  'in-process-inspection': 'sourceInProcessInspection',
  'final-inspection': 'sourceFinalInspection',
  'customer-complaint': 'sourceCustomerComplaint',
  'post-market-surveillance': 'sourcePostMarket',
  other: 'sourceOther',
};

const buildTokens = ({
  payload,
  ncNumber,
}: {
  payload: CreateNcInput;
  ncNumber: string;
}) => {
  const {
    reportDate,
    reportedBy,
    department,
    ncType,
    description,
    sources,
    sourceOther,
    productProcessName,
    productCodeOrBatch,
    serialNumber,
    supplier,
    capaRequired,
    capaNumber,
    capaIssuedTo,
    noCapaReason,
    comments,
    qaRemarks,
    approverName,
    approverDesignation,
    approvalDate,
  } = payload;

  const logoMarkup = resolveAssetMarkup({
    envKey: 'NC_PDF_LOGO_PATH',
    fallbacks: LOGO_FALLBACKS,
    alt: 'Organisation Logo',
    className: 'logo-img',
    style: 'max-width:30mm;max-height:15mm;object-fit:contain;',
  });

  const masterCopyStamp = resolveAssetMarkup({
    envKey: 'NC_PDF_MASTER_COPY_PATH',
    fallbacks: MASTER_COPY_FALLBACKS,
    alt: 'Master Copy',
    className: 'stamp-img',
    style: 'max-height:12mm;object-fit:contain;',
  });

  const controlCopyStamp = resolveAssetMarkup({
    envKey: 'NC_PDF_CONTROLLED_COPY_PATH',
    fallbacks: CONTROLLED_COPY_FALLBACKS,
    alt: 'Control Copy',
    className: 'stamp-img',
    style: 'max-height:12mm;object-fit:contain;',
  });

  const tokens: Record<string, string> = {
    logo: logoMarkup,
    masterCopyStamp,
    controlCopyStamp,
    organisationName: ORGANISATION_NAME,
    documentNumber: DOCUMENT_NUMBER,
    revisionNumber: REVISION_NUMBER,
    effectiveDate: EFFECTIVE_DATE,
    ncrNumber: sanitize(ncNumber),
    reportDate: formatDate(reportDate),
    reportedBy: sanitize(reportedBy),
    department: sanitize(department),
    description: sanitize(description),
    productProcessName: sanitize(productProcessName),
    productCodeOrBatch: sanitize(productCodeOrBatch),
    serialNumber: sanitize(serialNumber),
    supplier: sanitize(supplier),
    capaNumber: sanitize(capaNumber),
    capaIssuedTo: sanitize(capaIssuedTo),
    reasonNoCapa: sanitize(noCapaReason),
    comments: sanitize(comments),
    qaRemarks: sanitize(qaRemarks),
    approverName: sanitize(approverName),
    approverDesignation: sanitize(approverDesignation),
    approvalDate: formatDate(approvalDate ?? null),
    ncTypeCritical: toCheckbox(ncType === 'critical'),
    ncTypeMajor: toCheckbox(ncType === 'major'),
    ncTypeMinor: toCheckbox(ncType === 'minor'),
    capaRequiredYes: toCheckbox(Boolean(capaRequired)),
    capaRequiredNo: toCheckbox(!Boolean(capaRequired)),
    sourceOtherDescription: sanitize(sourceOther),
  };

  (sources ?? []).forEach((source) => {
    const key = SOURCE_KEYS[source];
    if (key) {
      tokens[key] = toCheckbox(true);
    }
  });

  // Ensure unchecked boxes render empty squares
  Object.values(SOURCE_KEYS).forEach((key) => {
    if (!tokens[key]) {
      tokens[key] = toCheckbox(false);
    }
  });

  return tokens;
};

const buildFilename = (reportDate: Date) => {
  const formattedDate = formatDate(reportDate).replace(/\//g, '-');
  const timestamp = Date.now();
  return `NC_${formattedDate}_${timestamp}.pdf`;
};

const renderNcPdfBuffer = async (payload: CreateNcInput, ncNumber: string) => {
  const template = await loadTemplate();
  const tokens = buildTokens({ payload, ncNumber });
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
        .catch((closeError) => console.warn('Unable to close Puppeteer browser for NC generation:', closeError));
    }
  }
};

const mapNcDocument = (document: any) => {
  if (!document) return null;
  const productDetails = document.product_details
    ? {
        name: document.product_details.name ?? null,
        codeOrBatch: document.product_details.code_or_batch ?? null,
        serialNumber: document.product_details.serial_number ?? null,
        supplier: document.product_details.supplier ?? null,
      }
    : null;

  const approval = document.approval
    ? {
        remarks: document.approval.remarks ?? null,
        name: document.approval.name ?? null,
        designation: document.approval.designation ?? null,
        date: document.approval.date ?? null,
      }
    : null;

  return {
    ncNumber: document.nc_number,
    reportDate: document.report_date,
    reportedBy: document.reported_by ?? null,
    department: document.department ?? null,
    ncType: document.non_conformance_type ?? null,
    description: document.description ?? null,
    sources: document.sources ?? [],
    sourceOther: document.source_other ?? null,
    productDetails,
    capaRequired: Boolean(document.capa_required),
    capaNumber: document.capa_number ?? null,
    capaIssuedTo: document.capa_issued_to ?? null,
    noCapaReason: document.reason_no_capa ?? null,
    comments: document.comments ?? null,
    approval,
    fileUrl: document.pdf?.path ?? null,
    createdAt: document.created_at ?? null,
  };
};

const buildNcPayloadFromDocument = (document: any): CreateNcInput => ({
  reportDate: document.report_date,
  reportedBy: document.reported_by ?? '',
  department: document.department ?? '',
  ncType: document.non_conformance_type ?? 'minor',
  description: document.description ?? '',
  sources: Array.isArray(document.sources) ? document.sources : [],
  sourceOther: document.source_other ?? undefined,
  productProcessName: document.product_details?.name ?? undefined,
  productCodeOrBatch: document.product_details?.code_or_batch ?? undefined,
  serialNumber: document.product_details?.serial_number ?? undefined,
  supplier: document.product_details?.supplier ?? undefined,
  capaRequired: Boolean(document.capa_required),
  capaNumber: document.capa_number ?? undefined,
  capaIssuedTo: document.capa_issued_to ?? undefined,
  noCapaReason: document.reason_no_capa ?? undefined,
  comments: document.comments ?? undefined,
  qaRemarks: document.approval?.remarks ?? undefined,
  approverName: document.approval?.name ?? undefined,
  approverDesignation: document.approval?.designation ?? undefined,
  approvalDate: document.approval?.date ?? undefined,
});

export const createNcRecord = async (payload: CreateNcInput, user?: any, session?: ClientSession | null) => {
  const ncNumber = await getMrnPattern('nc', session ?? undefined);
  const filename = buildFilename(payload.reportDate);
  const pdfBuffer = await renderNcPdfBuffer(payload, ncNumber);
  const pdfBase64 = Buffer.from(pdfBuffer).toString('base64');

  try {
    const filePath = buildInlineNcFilePath(ncNumber);

    const createdDocs = await NcModel.create([
      {
        nc_number: ncNumber,
        report_date: payload.reportDate,
        reported_by: payload.reportedBy ?? user?.name ?? user?.fullName,
        department: payload.department,
        non_conformance_type: payload.ncType,
        description: payload.description,
        sources: payload.sources ?? [],
        source_other: payload.sourceOther,
        product_details: {
          name: payload.productProcessName,
          code_or_batch: payload.productCodeOrBatch,
          serial_number: payload.serialNumber,
          supplier: payload.supplier,
        },
        capa_required: Boolean(payload.capaRequired),
        capa_number: payload.capaNumber,
        capa_issued_to: payload.capaIssuedTo,
        reason_no_capa: payload.noCapaReason,
        comments: payload.comments,
        approval: {
          remarks: payload.qaRemarks,
          name: payload.approverName,
          designation: payload.approverDesignation,
          date: payload.approvalDate ?? undefined,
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
    const document = Array.isArray(createdDocs) ? createdDocs[0] : createdDocs;

    return {
      ncNumber,
      fileUrl: filePath,
      fileBase64: pdfBase64,
      filename,
      document: mapNcDocument(document.toObject()),
    };
  } catch (error: any) {
    console.error('Failed to create NC record:', error);
    throw createError('INTERNAL_ERROR', 'Failed to generate NC PDF.');
  }
};

export const generateNcPdfByNumber = async (ncNumber: string) => {
  const document = await NcModel.findOne({ nc_number: ncNumber });
  if (!document) {
    throw createError('NOT_FOUND', 'NC record not found.');
  }

  const payload = buildNcPayloadFromDocument(document);
  const pdfBuffer = await renderNcPdfBuffer(payload, ncNumber);
  const filename = document.pdf?.filename ?? buildFilename(payload.reportDate);

  return { buffer: pdfBuffer, filename };
};

export const listNcRecords = async ({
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
      { nc_number: regex },
      { reported_by: regex },
      { department: regex },
      { description: regex },
      { 'product_details.name': regex },
    ];
  }

  const skip = (normalizedPage - 1) * normalizedPageSize;

  const [items, total] = await Promise.all([
    NcModel.find(filter).sort({ created_at: -1 }).skip(skip).limit(normalizedPageSize).lean(),
    NcModel.countDocuments(filter),
  ]);

  return {
    list: items.map(mapNcDocument),
    page: normalizedPage,
    pageSize: normalizedPageSize,
    total,
  };
};
