import { Response } from 'express';
import puppeteer from 'puppeteer';
import { DeviceMaterialIssueDocument } from '../../../../models/deviceMaterialIssueModel';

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

const getCustomField = (request: DeviceMaterialIssueDocument, key: string) => {
  const { custom_fields: customFields } = request as DeviceMaterialIssueDocument & {
    custom_fields?: Record<string, unknown>;
  };
  return (customFields ?? {})[key];
};

const getCustomFieldString = (request: DeviceMaterialIssueDocument, key: string): string | undefined => {
  const raw = getCustomField(request, key);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed.length ? trimmed : undefined;
  }
  return undefined;
};

const getCustomFieldDate = (request: DeviceMaterialIssueDocument, key: string): string | Date | undefined => {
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

const resolveName = (input: unknown): string | undefined => {
  if (!input) {
    return undefined;
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    return trimmed.length ? escapeHtml(trimmed) : undefined;
  }
  if (typeof input === 'object') {
    const candidate = input as Record<string, unknown>;
    const parts = [candidate.firstName, candidate.middleName, candidate.lastName]
      .map((part) => (typeof part === 'string' ? part.trim() : ''))
      .filter((part) => part.length > 0);
    if (parts.length > 0) {
      return escapeHtml(parts.join(' '));
    }
    const possibleKeys = ['name', 'fullName', 'email', 'emailId', 'displayName', '_id', 'id'];
    for (const key of possibleKeys) {
      const value = candidate[key];
      if (typeof value === 'string' && value.trim().length > 0) {
        return escapeHtml(value.trim());
      }
    }
    if (typeof (candidate as { toString?: () => string }).toString === 'function') {
      const fallback = candidate.toString();
      if (typeof fallback === 'string' && fallback.trim().length > 0 && fallback !== '[object Object]') {
        return escapeHtml(fallback.trim());
      }
    }
  }
  return undefined;
};

const formatDeviceCell = (request: DeviceMaterialIssueDocument): string => {
  const { device_details: deviceDetails } = request;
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

const formatModelCell = (request: DeviceMaterialIssueDocument): string => {
  const { device_details: deviceDetails } = request;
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

const formatQuantity = (request: DeviceMaterialIssueDocument): string => {
  const { quantity, unit } = request.device_details ?? {};
  if (typeof quantity !== 'number' || Number.isNaN(quantity)) {
    return '—';
  }
  const qty = Number.isInteger(quantity) ? `${quantity}` : quantity.toFixed(2).replace(/\\.0+$/, '');
  return unit ? `${escapeHtml(qty)} ${escapeHtml(unit)}` : escapeHtml(qty);
};

const formatSignatureBlock = ({
  signaturePath,
  signedAt,
  name,
}: {
  signaturePath?: string | null;
  signedAt?: string | Date | null;
  name?: unknown;
}): string => {
  const resolvedName = resolveName(name);
  const hasSignature = Boolean(signaturePath);
  const statusLabel = hasSignature ? 'Signed' : 'Unsigned';
  const formattedDate = formatOptionalDate(signedAt);

  const pieces: string[] = [`<span class="status ${hasSignature ? 'signed' : 'unsigned'}">${statusLabel}</span>`];
  if (resolvedName) {
    pieces.push(`<span>${resolvedName}</span>`);
  }
  if (formattedDate) {
    pieces.push(`<span>${formattedDate}</span>`);
  }

  return pieces.join('<br />');
};

const buildHtml = (request: DeviceMaterialIssueDocument) => {
  const requestedByName =
    getCustomFieldString(request, 'requested_by_name') ?? request.requester_snapshot?.name;
  const requestedBySignedAt =
    getCustomFieldDate(request, 'requested_by_signed_at') ?? request.progress_metadata?.requested_on;
  const requestedBySignaturePath = getCustomFieldString(request, 'requested_by_signature_path');

  const storeSignaturePath = request.pickup?.store_signature_path;
  const storeSignedAt = request.pickup?.store_signed_at ?? request.pickup?.issued_at;
  const storeSignedName = request.pickup?.store_signed_name ?? request.pickup?.issued_by;

  const recipientSignaturePath = request.recipient?.signature_path;
  const recipientSignedAt = request.recipient?.signed_at;
  const recipientName = request.recipient?.name ?? request.recipient?.signed_by;

  const batchOrLot =
    request.production?.batch_number ?? request.device_details?.serial_number ?? request.device_details?.specification;

  const requestedDate = formatDate(request.progress_metadata?.requested_on ?? request.created_at);

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Device/Material Issue request ${escapeHtml(request.request_number)}</title>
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
        <strong>Date:</strong> ${requestedDate}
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
          <tr>
            <td class="center">1</td>
            <td>${formatDeviceCell(request)}</td>
            <td>${formatModelCell(request)}</td>
            <td>${sanitizeMultiline(request.purpose?.description)}</td>
            <td class="center">${formatQuantity(request)}</td>
            <td>${formatSignatureBlock({
              signaturePath: requestedBySignaturePath,
              signedAt: requestedBySignedAt ?? null,
              name: requestedByName,
            })}</td>
            <td>${sanitize(batchOrLot)}</td>
            <td>${formatSignatureBlock({
              signaturePath: storeSignaturePath,
              signedAt: storeSignedAt ?? null,
              name: storeSignedName,
            })}</td>
            <td>${formatSignatureBlock({
              signaturePath: recipientSignaturePath,
              signedAt: recipientSignedAt ?? null,
              name: recipientName,
            })}</td>
          </tr>
        </tbody>
      </table>

      <p class="note">${escapeHtml(FOOTER_NOTE)}</p>
    </div>
    <div class="footer"></div>
  </body>
</html>`;
};

export const downloadDeviceMaterialIssuePdf = async (
  request: DeviceMaterialIssueDocument,
  res: Response,
) => {
  const html = buildHtml(request);
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const buffer = await page.pdf({
      format: 'A4',
      margin: { top: '20mm', bottom: '22mm', left: '16mm', right: '16mm' },
      printBackground: true,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${request.request_number}.pdf"`,
    );
    res.send(buffer);
  } finally {
    await browser.close();
  }
};
