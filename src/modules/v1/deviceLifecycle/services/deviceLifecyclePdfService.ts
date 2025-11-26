import puppeteer from 'puppeteer';
import { DeviceLifecycleLookupInput } from '../validators/deviceLifecycleValidators';
import { fetchDeviceLifecycle } from './deviceLifecycleService';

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
  if (value === undefined || value === null) return '—';
  const str = String(value).trim();
  return str.length > 0 ? escapeHtml(str) : '—';
};

const formatDate = (value?: string | Date | null): string => {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

const renderInfoRow = (label: string, value: string) => `
  <div class="info-row">
    <div class="label">${label}</div>
    <div class="value">${value}</div>
  </div>
`;

const renderHistoryTable = (history: any[]) => {
  const rows = history
    .map((item) => {
      const date = formatDate(item?.date);
      const type = sanitize(item?.type);
      const details = sanitize(item?.details);
      const reason = sanitize(item?.reason);
      const createdBy = sanitize(item?.createdBy?.name || item?.createdBy?.email || item?.createdBy?.id);
      const updatedBy = sanitize(item?.updatedBy?.name || item?.updatedBy?.email || item?.updatedBy?.id);

      return `
        <tr>
          <td>${date}</td>
          <td>${type}</td>
          <td>${details}</td>
          <td>${reason}</td>
          <td>${createdBy}</td>
          <td>${updatedBy}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <table class="history-table">
      <thead>
        <tr>
          <th>Date</th>
          <th>Type</th>
          <th>Details</th>
          <th>Reason</th>
          <th>Created By</th>
          <th>Updated By</th>
        </tr>
      </thead>
      <tbody>
        ${rows || '<tr><td colspan="6">No history in range.</td></tr>'}
      </tbody>
    </table>
  `;
};

const renderHtml = (payload: any) => {
  const device = payload?.device ?? {};
  const current = payload?.currentAssignment ?? {};
  const subscription = payload?.subscription ?? null;
  const history = Array.isArray(payload?.history) ? payload.history : [];

  // Use pdf-friendly mapping if provided
  const pdf = payload?.pdf ?? {};
  const patient = pdf?.patient ?? {};
  const clinicDistributor = pdf?.clinicDistributor ?? {};
  const dates = pdf?.dates ?? {};
  const returnInfo = pdf?.returnInfo ?? {};
  const returnCondition = pdf?.returnCondition ?? {};
  const signatures = pdf?.signatures ?? {};
  const accessories = Array.isArray(pdf?.accessories) ? pdf.accessories : [];

  const content = `
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
          h1 { margin-bottom: 4px; text-align: center; }
          h2 { margin-top: 16px; margin-bottom: 6px; font-size: 16px; }
          .section { margin-bottom: 12px; }
          .info-row { display: flex; margin-bottom: 6px; }
          .label { width: 200px; font-weight: 600; color: #444; }
          .value { flex: 1; border-bottom: 1px solid #ccc; min-height: 16px; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #000; padding: 6px 8px; font-size: 12px; }
          th { background: #f5f5f5; text-align: left; }
          .table-title { margin: 8px 0 4px; font-weight: 600; }
          .small-note { font-size: 11px; color: #444; margin-top: 4px; }
        </style>
      </head>
      <body>
        <h1>Device Issuance, Assign and Return Acknowledgement</h1>
        <div class="small-note" style="text-align:center;margin-bottom:12px;">
          Kali Medtech Pvt Ltd. • Document No: FOR/SID/006/01 • Revision No: 01 • Effective date: 13/05/2025
        </div>

        <div class="section">
          <h2>1. Patient / User Information (if applicable)</h2>
          ${renderInfoRow('Name', sanitize(patient.name))}
          ${renderInfoRow('Age', sanitize(patient.age))}
          ${renderInfoRow('Gender', sanitize(patient.gender))}
          ${renderInfoRow('Mobile number', sanitize(patient.mobile))}
          ${renderInfoRow('Address', sanitize(patient.address))}
        </div>

        <div class="section">
          <h2>2. Device Information</h2>
          ${renderInfoRow('Device Name', sanitize(device.name))}
          ${renderInfoRow('Device Model No.', sanitize(device.model_no))}
          ${renderInfoRow('Batch No.', sanitize(device.batchNo))}
          ${renderInfoRow('Serial No. Patch', sanitize(device.serialNo))}
          ${renderInfoRow('Manufacturing Date', formatDate(device.manufacturingDate))}
          ${renderInfoRow('Issuance Type', sanitize(device.issuanceType))}
          ${renderInfoRow('Device Issuance Date', formatDate(device.createdAt || dates.deviceWearDate))}
        </div>

        <div class="section">
          <h2>3. Clinic / Distributor / Technician (if applicable)</h2>
          ${renderInfoRow('Clinic/Distributor/Technician Name', sanitize(clinicDistributor.name))}
          ${renderInfoRow('Mobile number', sanitize(clinicDistributor.mobile))}
          ${renderInfoRow('Address', sanitize(clinicDistributor.address))}
        </div>

        <div class="section">
          ${renderInfoRow('4. Date of device wear', formatDate(dates.deviceWearDate))}
          ${renderInfoRow('5. Enrolment Period (if Rental/Lease)', sanitize(dates.enrolmentPeriod))}
        </div>

        <div class="section">
          <h2>6. Accessories packed (if applicable)</h2>
          <table class="history-table">
            <thead>
              <tr>
                <th>Sr no.</th>
                <th>Material / Component name</th>
                <th>Qty</th>
                <th>Packed (Yes/No)</th>
              </tr>
            </thead>
            <tbody>
              ${accessories.length
                ? accessories.map((item: any, idx: number) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td>${sanitize(item?.name)}</td>
                    <td>${sanitize(item?.qty)}</td>
                    <td>${sanitize(item?.packed)}</td>
                  </tr>`).join('')
                : `
                  <tr><td>1</td><td>Electrodes</td><td></td><td></td></tr>
                  <tr><td>2</td><td>Disposable Razor</td><td></td><td></td></tr>
                  <tr><td>3</td><td>Alcohol swab</td><td></td><td></td></tr>
                  <tr><td>4</td><td>User Manual</td><td></td><td></td></tr>
                  <tr><td>5</td><td>Adhesive Overlay (Chest Stickers)</td><td></td><td></td></tr>
                  <tr><td>6</td><td>Adhesive Overlay (Lead Stickers)</td><td></td><td></td></tr>
                  <tr><td>7</td><td>Micro USB Charging Cable</td><td></td><td></td></tr>
                  <tr><td>8</td><td>UART Cable</td><td></td><td></td></tr>
                `}
            </tbody>
          </table>
          ${renderInfoRow('Packed By (Sign & Date)', sanitize(signatures.packedBy))}
        </div>

        <div class="section">
          <h2>7. Return Information</h2>
          ${renderInfoRow('7.1 Patch Return Date from Customer/User', formatDate(returnInfo.patchReturnDate))}
          ${renderInfoRow('7.2 Returned to store by (Sign & Date)', sanitize(returnInfo.returnedToStoreBy))}
          ${renderInfoRow('7.3 Received by Store (Sign & Date)', sanitize(returnInfo.storeReceivedBy))}
        </div>

        <div class="section">
          <h2>7.4 Device Condition at Return (Store)</h2>
          <table class="history-table">
            <thead>
              <tr>
                <th>Field</th>
                <th>Options / Instructions</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Return Condition (Visual)</td>
                <td>${sanitize(returnCondition.visual)}</td>
              </tr>
              <tr>
                <td>Accessories Returned</td>
                <td>${sanitize(returnCondition.accessoriesReturned)}</td>
              </tr>
              <tr>
                <td>Any Accessory Missing?</td>
                <td>${sanitize(returnCondition.missingAccessories)}</td>
              </tr>
              <tr>
                <td>Sanitization Needed?</td>
                <td>${sanitize(returnCondition.sanitizationNeeded)}</td>
              </tr>
              <tr>
                <td>QA Notified (if required)</td>
                <td>${sanitize(returnCondition.qaNotified)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="section">
          <h2>History (audit)</h2>
          ${renderHistoryTable(history)}
        </div>

        <div class="section">
          ${renderInfoRow('Checked By (Store Personnel) Sign & Date', sanitize(signatures.storeCheckedBy))}
          ${renderInfoRow('Reviewed By (QC Personnel) Sign & Date', sanitize(signatures.qcReviewedBy))}
        </div>
      </body>
    </html>
  `;

  return content;
};

export const generateDeviceLifecyclePdf = async (input: DeviceLifecycleLookupInput) => {
  const lifecycle = await fetchDeviceLifecycle(input);
  const html = renderHtml(lifecycle);

  let browser;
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
      margin: { top: '20mm', bottom: '20mm', left: '12mm', right: '12mm' },
    });

    const filename = `device-lifecycle-${input.serialNo}.pdf`;
    return { buffer, filename };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
};
