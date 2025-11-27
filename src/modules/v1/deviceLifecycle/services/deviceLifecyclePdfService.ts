import puppeteer from 'puppeteer';
import { DeviceLifecycleLookupInput } from '../validators/deviceLifecycleValidators';
import { fetchDeviceLifecycle } from './deviceLifecycleService';
import fs from 'node:fs';
import path from 'node:path';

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
  if (value === undefined || value === null) return '';
  const str = String(value).trim();
  if (!str || str === '-' || str === '—') return '';
  return escapeHtml(str);
};

const detectMime = (filePath: string) => {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  return 'application/octet-stream';
};

const loadImageDataUri = (filePath: string) => {
  try {
    const data = fs.readFileSync(filePath);
    const mime = detectMime(filePath);
    return `data:${mime};base64,${data.toString('base64')}`;
  } catch {
    return null;
  }
};

const resolveImageMarkup = (candidates: string[], alt: string, className?: string, style?: string) => {
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (/^data:/i.test(candidate) || /^https?:\/\//i.test(candidate)) {
      return `<img src="${candidate}" alt="${escapeHtml(alt)}" ${className ? `class="${className}"` : ''} ${
        style ? `style="${style}"` : ''
      } />`;
    }
    const absolute = path.isAbsolute(candidate) ? candidate : path.resolve(process.cwd(), candidate);
    if (fs.existsSync(absolute)) {
      const uri = loadImageDataUri(absolute);
      if (uri) {
        return `<img src="${uri}" alt="${escapeHtml(alt)}" ${className ? `class="${className}"` : ''} ${
          style ? `style="${style}"` : ''
        } />`;
      }
    }
  }
  return escapeHtml(alt);
};

const formatDate = (value?: string | Date | null): string => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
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

  const logoMarkup = resolveImageMarkup(
    [
      'public/logo/oom_logo_black.svg',
      path.resolve(process.cwd(), 'public/logo/oom_logo_black.svg'),
    ],
    'Oom logo',
    undefined,
    'max-width:32mm; max-height:16mm; object-fit:contain;'
  );

  const masterCopyStamp = resolveImageMarkup(
    [
      'public/logo/mastercopy  2.jpeg',
      path.resolve(process.cwd(), 'public/logo/mastercopy  2.jpeg'),
    ],
    'MASTER COPY',
    undefined,
    'max-height:12mm; object-fit:contain;'
  );

  const controlCopyStamp = resolveImageMarkup(
    [
      'public/logo/Controlled copy stamp 1.jpg',
      path.resolve(process.cwd(), 'public/logo/Controlled copy stamp 1.jpg'),
    ],
    'CONTROL COPY',
    undefined,
    'max-height:10mm; object-fit:contain;'
  );

  const accessoriesTableRows = accessories.length
    ? accessories
        .map(
          (item: any, idx: number) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${sanitize(item?.name)}</td>
          <td>${sanitize(item?.qty)}</td>
          <td>${sanitize(item?.packed)}</td>
        </tr>`
        )
        .join('')
    : `
        <tr><td>1</td><td>Electrodes</td><td></td><td></td></tr>
        <tr><td>2</td><td>Disposable Razor</td><td></td><td></td></tr>
        <tr><td>3</td><td>Alcohol swab</td><td></td><td></td></tr>
        <tr><td>4</td><td>User Manual</td><td></td><td></td></tr>
        <tr><td>5</td><td>Adhesive Overlay (Chest Stickers)</td><td></td><td></td></tr>
        <tr><td>6</td><td>Adhesive Overlay (Lead Stickers)</td><td></td><td></td></tr>
        <tr><td>7</td><td>Micro USB Charging Cable</td><td></td><td></td></tr>
        <tr><td>8</td><td>UART Cable</td><td></td><td></td></tr>
      `;

  return `
    <html>
      <head>
        <style>
          @page { margin: 16mm 12mm 18mm 12mm; }
          body { font-family: "Times New Roman", serif; padding: 0; color: #000; }
          .page { width: 100%; box-sizing: border-box; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #000; padding: 6px 8px; font-size: 11pt; vertical-align: top; }
          .header { padding: 0 6mm 4mm; }
          .header .stamp { text-align: center; font-size: 10pt; font-weight: 700; letter-spacing: 0.5pt; margin-bottom: 4mm; }
          .header-table td { border: 1px solid #000; font-size: 11pt; }
          .logo { font-weight: 700; font-size: 18pt; text-align: center; }
          .title { font-weight: 700; text-align: center; }
          .small { font-size: 10pt; }
          .section-title { font-weight: 700; margin: 10px 0 4px; font-size: 11.5pt; }
          .form-table th { background: #f5f5f5; }
          .footer { width: 100%; font-size: 10pt; display: flex; justify-content: space-between; padding: 6mm 6mm 0; box-sizing: border-box; }
          .no-border td { border: none; }
        </style>
      </head>
      <body>
        <div class="page">
          <div class="header">
            <div class="stamp">${masterCopyStamp}</div>
            <table class="header-table">
              <tr>
                <td class="logo" rowspan="3" style="width:90px;">${logoMarkup}</td>
                <td class="title" colspan="2">Kali Medtech Pvt Ltd.</td>
                <td class="small" style="width:130px;">Document number</td>
                <td style="width:140px;">FOR/SID/006/01</td>
              </tr>
              <tr>
                <td class="title" colspan="2">Device Issuance, Assign and Return Acknowledgement Form</td>
                <td class="small">Revision No.</td>
                <td>01</td>
              </tr>
              <tr>
                <td colspan="2"></td>
                <td class="small">Effective date</td>
                <td>13/05/2025</td>
              </tr>
            </table>
          </div>

          <div class="section-title">1. Patient / User Information (if applicable)</div>
          <table class="form-table">
            <tr><td style="width:220px;">Name</td><td>${sanitize(patient.name)}</td></tr>
            <tr><td>Age</td><td>${sanitize(patient.age)}</td></tr>
            <tr><td>Gender</td><td>${sanitize(patient.gender)}</td></tr>
            <tr><td>Mobile number</td><td>${sanitize(patient.mobile)}</td></tr>
            <tr><td>Address</td><td>${sanitize(patient.address)}</td></tr>
          </table>

          <div class="section-title">2. Device Information</div>
          <table class="form-table">
            <tr><td style="width:220px;">Device Name</td><td>${sanitize(device.name)}</td></tr>
            <tr><td>Device Model No.</td><td>${sanitize(device.model_no)}</td></tr>
            <tr><td>Batch No.</td><td>${sanitize(device.batchNo)}</td></tr>
            <tr><td>Serial No. Patch</td><td>${sanitize(device.serialNo)}</td></tr>
            <tr><td>Manufacturing Date</td><td>${formatDate(device.manufacturingDate)}</td></tr>
            <tr><td>Issuance Type (Rental/Lease/Sell/Internal testing)</td><td>${sanitize(device.issuanceType)}</td></tr>
            <tr><td>Device Issuance Date</td><td>${formatDate(device.createdAt || dates.deviceWearDate)}</td></tr>
          </table>

          <div class="section-title">3. Clinic/Distributor/Technician Information (if applicable)</div>
          <table class="form-table">
            <tr><td style="width:220px;">Clinic/Distributor/Technician Name</td><td>${sanitize(clinicDistributor.name)}</td></tr>
            <tr><td>Mobile number</td><td>${sanitize(clinicDistributor.mobile)}</td></tr>
            <tr><td>Address</td><td>${sanitize(clinicDistributor.address)}</td></tr>
          </table>

          <table class="form-table" style="margin-top:10px;">
            <tr><td style="width:220px;">4. Date of device wear</td><td>${formatDate(dates.deviceWearDate)}</td></tr>
            <tr><td>5. Enrolment Period (If Rental/Lease)</td><td>${sanitize(dates.enrolmentPeriod)}</td></tr>
          </table>

          <div class="section-title">6. List of accessories packed as per enrolment day (If applicable)</div>
          <table>
            <thead>
              <tr>
                <th style="width:50px;">Sr no.</th>
                <th>Material / Component name</th>
                <th style="width:60px;">Qty</th>
                <th style="width:90px;">Packed (Yes/No)</th>
              </tr>
            </thead>
            <tbody>
              ${accessoriesTableRows}
            </tbody>
          </table>
          <div class="section-title" style="margin-top:6px;">Packed By Sign & Date: ${sanitize(signatures.packedBy)}</div>

          <div class="section-title">7. Return Information</div>
          <table class="form-table">
            <tr><td style="width:220px;">7.1 Patch Return Date from Customer/User</td><td>${formatDate(returnInfo.patchReturnDate)}</td></tr>
            <tr><td>7.2 Returned to the store by (Sign & Date)</td><td>${sanitize(returnInfo.returnedToStoreBy)}</td></tr>
            <tr><td>7.3 Received By Store (Sign & Date)</td><td>${sanitize(returnInfo.storeReceivedBy)}</td></tr>
          </table>

          <div class="section-title">7.4 Device Condition at Return checked by Store Personnel</div>
          <table>
            <thead>
              <tr><th style="width:220px;">Field</th><th>Options / Instructions</th></tr>
            </thead>
            <tbody>
              <tr><td>Return Condition (Visual)</td><td>${sanitize(returnCondition.visual)}</td></tr>
              <tr><td>Accessories Returned</td><td>${sanitize(returnCondition.accessoriesReturned)}</td></tr>
              <tr><td>Any Accessory Missing?</td><td>${sanitize(returnCondition.missingAccessories)}</td></tr>
              <tr><td>Sanitization Needed?</td><td>${sanitize(returnCondition.sanitizationNeeded)}</td></tr>
              <tr><td>QA Notified (if required)</td><td>${sanitize(returnCondition.qaNotified)}</td></tr>
            </tbody>
          </table>

          <table class="form-table" style="margin-top:10px;">
            <tr><td style="width:220px;">Checked By Sign & Date (Store Personnel)</td><td>${sanitize(signatures.storeCheckedBy)}</td></tr>
            <tr><td>Reviewed By Sign & Date (QC Personnel)</td><td>${sanitize(signatures.qcReviewedBy)}</td></tr>
          </table>
        </div>
        <div class="footer">
          <div>${controlCopyStamp}</div>
          <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
        </div>
      </body>
    </html>
  `;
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
