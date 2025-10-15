import { Response } from 'express';
import puppeteer from 'puppeteer';
import { DeviceMaterialIssueDocument } from '../../../../models/deviceMaterialIssueModel';

const formatDate = (value?: Date | string | null) => {
  if (!value) {
    return '—';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleString();
};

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

const sanitize = (value?: unknown) => {
  if (value === undefined || value === null) {
    return '—';
  }
  const str = String(value).trim();
  return str.length > 0 ? escapeHtml(str) : '—';
};

const resolveUserDisplay = (value: any) => {
  if (!value) {
    return '—';
  }
  if (typeof value === 'string') {
    return sanitize(value);
  }

  const parts = [value.firstName, value.middleName, value.lastName]
    .filter(Boolean)
    .map((part: string) => escapeHtml(String(part)));

  if (parts.length > 0) {
    return parts.join(' ');
  }

  if (value.emailId) {
    return escapeHtml(String(value.emailId));
  }

  if (value.name) {
    return escapeHtml(String(value.name));
  }

  if (typeof value.toString === 'function') {
    return escapeHtml(value.toString());
  }

  return '—';
};

const renderChecklist = (items?: string[]) => {
  if (!items || items.length === 0) {
    return '—';
  }

  const content = items
    .filter(Boolean)
    .map((item) => `<li>${escapeHtml(String(item))}</li>`)
    .join('');

  return content ? `<ul>${content}</ul>` : '—';
};

const buildHtml = (request: DeviceMaterialIssueDocument) => {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Device Material Issue Request ${request.request_number}</title>
    <style>
      body {
        font-family: "Helvetica Neue", Arial, sans-serif;
        margin: 24px;
        font-size: 12px;
        color: #1a1a1a;
      }
      h1 {
        font-size: 20px;
        margin-bottom: 20px;
        text-align: center;
      }
      h2 {
        font-size: 16px;
        margin-top: 24px;
        margin-bottom: 8px;
        border-bottom: 1px solid #ccc;
        padding-bottom: 4px;
      }
      table {
        border-collapse: collapse;
        width: 100%;
        margin-bottom: 12px;
      }
      table th,
      table td {
        border: 1px solid #e0e0e0;
        padding: 8px;
        text-align: left;
        vertical-align: top;
      }
      .metadata {
        display: flex;
        justify-content: space-between;
        margin-bottom: 16px;
      }
      .metadata div {
        flex: 1;
      }
      .status-badge {
        display: inline-block;
        padding: 4px 10px;
        border-radius: 12px;
        background-color: #1d4ed8;
        color: #fff;
        font-size: 12px;
        letter-spacing: 0.5px;
        text-transform: uppercase;
      }
      ul {
        margin: 0;
        padding-left: 18px;
      }
    </style>
  </head>
  <body>
    <h1>Device Material Issue Request</h1>
    <div class="metadata">
      <div>
        <strong>Request Number:</strong> ${sanitize(request.request_number)}<br />
        <strong>Status:</strong> <span class="status-badge">${sanitize(request.status)}</span><br />
        <strong>Priority:</strong> ${sanitize(request.priority)}
      </div>
      <div>
        <strong>Requested On:</strong> ${formatDate(request.progress_metadata?.requested_on)}<br />
        <strong>Submitted At:</strong> ${formatDate(request.progress_metadata?.submitted_at)}<br />
        <strong>Updated At:</strong> ${formatDate(request.updated_at)}
      </div>
    </div>

    <h2>Requester Information</h2>
    <table>
      <tr>
        <th>Name</th>
        <td>${sanitize(request.requester_snapshot?.name)}</td>
        <th>Department</th>
        <td>${sanitize(request.requester_snapshot?.department)}</td>
      </tr>
      <tr>
        <th>Contact</th>
        <td>${sanitize(request.requester_snapshot?.contact_number)}</td>
        <th>Email</th>
        <td>${sanitize(request.requester_snapshot?.email)}</td>
      </tr>
      <tr>
        <th>Employee ID</th>
        <td colspan="3">${sanitize(request.requester_snapshot?.employee_id)}</td>
      </tr>
    </table>

    <h2>Device Details</h2>
    <table>
      <tr>
        <th>Category</th>
        <td>${sanitize(request.device_details?.category)}</td>
        <th>Model</th>
        <td>${sanitize(request.device_details?.model)}</td>
      </tr>
      <tr>
        <th>Specification</th>
        <td>${sanitize(request.device_details?.specification)}</td>
        <th>Serial Number</th>
        <td>${sanitize(request.device_details?.serial_number)}</td>
      </tr>
      <tr>
        <th>Quantity</th>
        <td>${sanitize(request.device_details?.quantity)}</td>
        <th>Unit</th>
        <td>${sanitize(request.device_details?.unit)}</td>
      </tr>
      <tr>
        <th>Expected Use Duration</th>
        <td colspan="3">${sanitize(request.device_details?.expected_use_duration)}</td>
      </tr>
    </table>

    <h2>Purpose & Project Reference</h2>
    <table>
      <tr>
        <th>Description</th>
        <td>${sanitize(request.purpose?.description)}</td>
      </tr>
      <tr>
        <th>Project Code</th>
        <td>${sanitize(request.purpose?.project_code)}</td>
      </tr>
      <tr>
        <th>Client Reference</th>
        <td>${sanitize(request.purpose?.client_reference)}</td>
      </tr>
      <tr>
        <th>Justification</th>
        <td>${sanitize(request.purpose?.justification)}</td>
      </tr>
    </table>

    <h2>Production Details</h2>
    <table>
      <tr>
        <th>Assigned To</th>
        <td>${resolveUserDisplay(request.production?.assigned_to)}</td>
        <th>Assigned At</th>
        <td>${formatDate(request.production?.assigned_at)}</td>
      </tr>
      <tr>
        <th>Batch Number</th>
        <td>${sanitize(request.production?.batch_number)}</td>
        <th>Lot Numbers</th>
        <td>${sanitize((request.production?.lot_numbers || []).join(', '))}</td>
      </tr>
      <tr>
        <th>Prepared On</th>
        <td>${formatDate(request.production?.prepared_on)}</td>
        <th>Notes</th>
        <td>${sanitize(request.production?.notes)}</td>
      </tr>
    </table>

    <h2>Approval & Quality</h2>
    <table>
      <tr>
        <th>Approved By</th>
        <td>${resolveUserDisplay(request.approval?.approved_by)}</td>
        <th>Approved At</th>
        <td>${formatDate(request.approval?.approved_at)}</td>
      </tr>
      <tr>
        <th>Approval Notes</th>
        <td colspan="3">${sanitize(request.approval?.notes)}</td>
      </tr>
      <tr>
        <th>Quality Checks</th>
        <td colspan="3">${renderChecklist(request.quality_checks?.checklist)}</td>
      </tr>
      <tr>
        <th>QC Remarks</th>
        <td>${sanitize(request.quality_checks?.remarks)}</td>
        <th>QC Completed At</th>
        <td>${formatDate(request.quality_checks?.completed_at)}</td>
      </tr>
    </table>

    <h2>Pickup & Issuance</h2>
    <table>
      <tr>
        <th>Scheduled For</th>
        <td>${formatDate(request.pickup?.scheduled_for)}</td>
        <th>Location</th>
        <td>${sanitize(request.pickup?.location)}</td>
      </tr>
      <tr>
        <th>Issued By</th>
        <td>${resolveUserDisplay(request.pickup?.issued_by)}</td>
        <th>Issued At</th>
        <td>${formatDate(request.pickup?.issued_at)}</td>
      </tr>
      <tr>
        <th>Recipient Name</th>
        <td>${sanitize(request.recipient?.name)}</td>
        <th>Signed At</th>
        <td>${formatDate(request.recipient?.signed_at)}</td>
      </tr>
      <tr>
        <th>Acknowledgement</th>
        <td colspan="3">${sanitize(request.recipient?.acknowledgement)}</td>
      </tr>
    </table>

    <h2>Status History</h2>
    <table>
      <thead>
        <tr>
          <th>Status</th>
          <th>Changed At</th>
          <th>Changed By</th>
          <th>Notes</th>
        </tr>
      </thead>
      <tbody>
        ${(request.status_history || [])
          .map(
            (entry: any) => `
              <tr>
                <td>${sanitize(entry.status)}</td>
                <td>${formatDate(entry.changed_at)}</td>
                <td>${resolveUserDisplay(entry.changed_by)}</td>
                <td>${sanitize(entry.notes)}</td>
              </tr>
            `,
          )
          .join('')}
      </tbody>
    </table>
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
