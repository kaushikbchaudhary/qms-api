import path from 'node:path';
import fs from 'node:fs';
import puppeteer from 'puppeteer';
import type { Browser } from 'puppeteer';
import { listDeviceMaterialIssues } from './deviceMaterialIssueService';
import { DeviceMaterialIssueStatus } from '../../../../constants/deviceMaterialIssue';

type ExportQuery = Record<string, any>;

const ORGANISATION_NAME = process.env.DEVICE_MATERIAL_FORM_ORG ?? 'Kali Medtech Pvt Ltd.';
const DOCUMENT_NUMBER = process.env.DEVICE_MATERIAL_FORM_DOC_NO ?? 'FOR/SID/001/01';
const REVISION_NUMBER = process.env.DEVICE_MATERIAL_FORM_REVISION ?? '02';
const EFFECTIVE_DATE = process.env.DEVICE_MATERIAL_FORM_EFFECTIVE_DATE ?? '—';
const FOOTER_NOTE =
  process.env.DEVICE_MATERIAL_FORM_NOTE ?? 'Note: This format may be filled out electronically.';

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

const sanitize = (value?: unknown): string => {
  if (value === undefined || value === null) {
    return '—';
  }
  const str = String(value).trim();
  return str.length > 0 ? escapeHtml(str) : '—';
};

const sanitizeMultiline = (value?: unknown): string => {
  if (value === undefined || value === null) {
    return '—';
  }
  const str = String(value).trim();
  if (str.length === 0) {
    return '—';
  }
  return escapeHtml(str).replace(/\r?\n/g, '<br />');
};

const formatDate = (value?: string | Date | null): string => {
  if (!value) {
    return '—';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

const formatOptionalDate = (value?: string | Date | null): string | null => {
  const formatted = formatDate(value);
  return formatted === '—' ? null : formatted;
};

const getCustomField = (request: any, key: string) => {
  const customFields = request?.custom_fields;
  if (!customFields) {
    return undefined;
  }
  if (typeof customFields.get === 'function') {
    return customFields.get(key);
  }
  return customFields[key];
};

const getCustomFieldString = (request: any, key: string): string | undefined => {
  const raw = getCustomField(request, key);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed.length ? trimmed : undefined;
  }
  return undefined;
};

const getCustomFieldDate = (request: any, key: string): string | Date | undefined => {
  const raw = getCustomField(request, key);
  if (!raw) {
    return undefined;
  }
  if (raw instanceof Date) {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw;
  }
  return undefined;
};

const formatDeviceCell = (request: any): string => {
  const { device_details: deviceDetails } = request ?? {};
  if (!deviceDetails) {
    return '—';
  }
  const lines: string[] = [];
  if (deviceDetails.category) {
    lines.push(`<span class="cell-primary">${escapeHtml(deviceDetails.category)}</span>`);
  }
  if (deviceDetails.specification) {
    lines.push(`<span class="cell-muted">${escapeHtml(deviceDetails.specification)}</span>`);
  }
  return lines.length ? lines.join('<br />') : '—';
};

const formatModelCell = (request: any): string => {
  const { device_details: deviceDetails } = request ?? {};
  if (!deviceDetails) {
    return '—';
  }
  const lines: string[] = [];
  if (deviceDetails.model) {
    lines.push(escapeHtml(deviceDetails.model));
  }
  if (deviceDetails.serial_number) {
    lines.push(`<span class="cell-muted">Serial: ${escapeHtml(deviceDetails.serial_number)}</span>`);
  }
  return lines.length ? lines.join('<br />') : '—';
};

const formatQuantity = (request: any): string => {
  const { quantity, unit } = request.device_details ?? {};
  if (typeof quantity !== 'number' || Number.isNaN(quantity)) {
    return '—';
  }
  const qty = Number.isInteger(quantity) ? `${quantity}` : quantity.toFixed(2).replace(/\.0+$/, '');
  return unit ? `${escapeHtml(qty)} ${escapeHtml(unit)}` : escapeHtml(qty);
};

const SIGNATURE_MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

const resolveFilePath = (targetPath: string) => {
  if (!targetPath) return targetPath;
  if (path.isAbsolute(targetPath)) {
    return targetPath;
  }
  const normalized = targetPath.startsWith('/') ? targetPath.slice(1) : targetPath;
  return path.resolve(process.cwd(), normalized);
};

const loadSignatureDataUri = (signaturePath?: string | null) => {
  if (!signaturePath) {
    return null;
  }

  if (/^data:/i.test(signaturePath) || /^https?:\/\//i.test(signaturePath)) {
    return signaturePath;
  }

  const absolutePath = resolveFilePath(signaturePath);

  try {
    const binary = fs.readFileSync(absolutePath);
    const ext = path.extname(absolutePath).toLowerCase();
    const mime = SIGNATURE_MIME_MAP[ext] ?? 'image/png';
    return `data:${mime};base64,${binary.toString('base64')}`;
  } catch (error) {
    console.warn('Failed to load signature for export:', signaturePath, error);
    return null;
  }
};

const formatSignatureBlock = ({
  signaturePath,
  signedAt,
}: {
  signaturePath?: string | null;
  signedAt?: string | Date | null;
}): string => {
  const formattedDate = formatOptionalDate(signedAt);
  const pieces: string[] = [];

  const signatureDataUri = loadSignatureDataUri(signaturePath);

  if (signatureDataUri) {
    pieces.push(
      `<div style="height: 48px; display: flex; align-items: center; justify-content: center;"><img src="${signatureDataUri}" alt="Signature" style="max-height: 45px; max-width: 100%; object-fit: contain;" /></div>`,
    );
  } else {
    pieces.push('<div style="height: 48px; border: 1px dashed #888; display: flex; align-items: center; justify-content: center; font-size: 9pt; color: #666;">Unsigned</div>');
  }

  pieces.push(`<div style="margin-top: 4px; font-size: 10pt;">${formattedDate ?? '—'}</div>`);

  return pieces.join('');
};

const buildTableRows = (issues: any[]) =>
  issues
    .map((request, index) => {
      const requestedByName =
        getCustomFieldString(request, 'requested_by_name') ?? request.requester_snapshot?.name;
      const requestedBySignedAt =
        getCustomFieldDate(request, 'requested_by_signed_at') ?? request.progress_metadata?.requested_on;
      const requestedBySignaturePath = getCustomFieldString(request, 'requested_by_signature_path');

      const storeSignaturePath = request.pickup?.store_signature_path;
      const storeSignedAt = request.pickup?.store_signed_at ?? request.pickup?.issued_at;
      const recipientSignaturePath = request.recipient?.signature_path;
      const recipientSignedAt = request.recipient?.signed_at;

      const batchOrLot =
        request.production?.batch_number ??
        request.device_details?.serial_number ??
        request.device_details?.specification;

      return `
        <tr>
          <td class="center">${index + 1}</td>
          <td>${formatDeviceCell(request)}</td>
          <td>${formatModelCell(request)}</td>
          <td>${sanitizeMultiline(request.purpose?.description)}</td>
          <td class="center">${formatQuantity(request)}</td>
          <td>${formatSignatureBlock({
            signaturePath: requestedBySignaturePath,
            signedAt: requestedBySignedAt ?? null,
          })}</td>
          <td>${sanitize(batchOrLot)}</td>
          <td>${formatSignatureBlock({
            signaturePath: storeSignaturePath,
            signedAt: storeSignedAt ?? null,
          })}</td>
          <td>${formatSignatureBlock({
            signaturePath: recipientSignaturePath,
            signedAt: recipientSignedAt ?? null,
          })}</td>
        </tr>
      `;
    })
    .join('');

const buildHtmlDocument = (issues: any[], query: ExportQuery) => {
  const requestedDate =
    issues.length === 1
      ? formatDate(issues[0]?.progress_metadata?.requested_on ?? issues[0]?.created_at)
      : formatDate(new Date());

  const scopeLabel =
    query.status === DeviceMaterialIssueStatus.ISSUED
      ? 'Issued (completed) requests'
      : query.status
        ? `${sanitize(query.status)} requests`
        : 'All requests';

  const tableBody =
    issues.length > 0
      ? buildTableRows(issues)
      : `<tr><td colspan="9" class="center">No device/material issue records matched the selected filters.</td></tr>`;

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Device/Material Issue request list</title>
    <style>
      @page {
        size: A4;
        margin: 20mm 16mm 22mm 16mm;
      }
      html {
        -webkit-print-color-adjust: exact;
      }
      body {
        font-family: "Helvetica Neue", Arial, sans-serif;
        font-size: 11pt;
        color: #222;
        margin: 0;
        counter-reset: page;
      }
      .container {
        padding: 0;
      }
      .header-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 12px;
      }
      .header-table th,
      .header-table td {
        border: 1px solid #000;
        padding: 6px 8px;
        vertical-align: middle;
        text-align: center;
      }
      .header-table .logo-cell {
        width: 110px;
      }
      .header-table .title {
        font-size: 14pt;
        font-weight: 600;
      }
      .header-table .label {
        font-weight: 600;
        width: 130px;
      }
      .form-title {
        text-align: center;
        font-size: 14pt;
        font-weight: 600;
        text-transform: none;
        margin: 4px 0 12px;
      }
      .meta-row {
        font-size: 11pt;
        margin-bottom: 12px;
      }
      .meta-row strong {
        font-weight: 600;
      }
      .data-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 10pt;
      }
      .data-table th,
      .data-table td {
        border: 1px solid #000;
        padding: 6px 6px;
        vertical-align: top;
      }
      .data-table th {
        text-align: center;
        font-weight: 600;
      }
      .data-table td.center {
        text-align: center;
      }
      .cell-primary {
        font-weight: 600;
      }
      .cell-muted {
        font-size: 9pt;
        color: #555;
      }
      .status {
        font-weight: 600;
        display: inline-block;
      }
      .status.signed {
        color: #136f2a;
      }
      .status.unsigned {
        color: #a61c1c;
      }
      .note {
        font-size: 9pt;
        margin-top: 16px;
      }
      .footer {
        position: fixed;
        right: 16mm;
        bottom: 12mm;
        font-size: 9pt;
        color: #555;
      }
      .footer::after {
        content: "Page " counter(page) " of " counter(pages);
      }
    </style>
  </head>
  <body>
    <div class="container">
      <table class="header-table">
        <tr>
          <td class="logo-cell" rowspan="3">&nbsp;</td>
          <th class="title" rowspan="3">${escapeHtml(ORGANISATION_NAME)}</th>
          <td class="label">Document number</td>
          <td>${escapeHtml(DOCUMENT_NUMBER)}</td>
        </tr>
        <tr>
          <td class="label">Revision No.</td>
          <td>${escapeHtml(REVISION_NUMBER)}</td>
        </tr>
        <tr>
          <td class="label">Effective date</td>
          <td>${escapeHtml(EFFECTIVE_DATE)}</td>
        </tr>
      </table>

      <h1 class="form-title">Device/Material Issue request form</h1>

      <div class="meta-row">
        <strong>Date:</strong> ${requestedDate} &nbsp;&nbsp; <strong>Scope:</strong> ${scopeLabel}
      </div>

      <table class="data-table">
        <thead>
          <tr>
            <th style="width: 6%;">Sr No.</th>
            <th style="width: 17%;">Device/Material name</th>
            <th style="width: 14%;">Model no.<br />(Applicable to device only)</th>
            <th style="width: 15%;">Purpose</th>
            <th style="width: 10%;">Required Quantity</th>
            <th style="width: 14%;">Requested by<br />sign &amp; Date</th>
            <th style="width: 12%;">Batch/lot no. of issued material</th>
            <th style="width: 12%;">Issued by<br />sign &amp; Date<br />(Store personnel)</th>
            <th style="width: 12%;">Received by<br />sign &amp; Date</th>
          </tr>
        </thead>
        <tbody>
          ${tableBody}
        </tbody>
      </table>

      <p class="note">${escapeHtml(FOOTER_NOTE)}</p>
    </div>
    <div class="footer"></div>
  </body>
</html>`;
};

const fetchAllIssues = async (query: ExportQuery, user: any) => {
  const pageSize = Math.min(Math.max(Number(query.page_size) || 250, 50), 1000);
  let pageIndex = 1;
  const issues: any[] = [];

  while (true) {
    const response = await listDeviceMaterialIssues(
      {
        ...query,
        page_index: pageIndex,
        page_size: pageSize,
      },
      user,
    );

    const batch = (response.list || []).map((item: any) =>
      typeof item?.toObject === 'function' ? item.toObject({ getters: true, virtuals: false }) : item,
    );

    issues.push(...batch);

    if (issues.length >= (response.count ?? 0) || batch.length === 0) {
      break;
    }

    pageIndex += 1;
  }

  return issues;
};

export const generateDeviceMaterialIssueListPdf = async ({
  query = {},
  user,
}: {
  query?: ExportQuery;
  user: any;
}) => {
  const issues = await fetchAllIssues(
    {
      ...query,
      sort_by: query.sort_by ?? 'progress_metadata.requested_on',
      sort_order: query.sort_order ?? 1,
    },
    user,
  );

  const html = buildHtmlDocument(issues, query);

  let browser: Browser | null = null;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    const buffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '20mm', bottom: '22mm', left: '16mm', right: '16mm' },
    });

    const statusSuffix = query.status ? String(query.status).toLowerCase() : 'all';
    const timestamp = new Date()
      .toISOString()
      .replace(/[-:]/g, '')
      .split('.')[0];

    return {
      buffer,
      filename: `device-material-issues-${statusSuffix}-${timestamp}.pdf`,
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => undefined);
    }
  }
};
