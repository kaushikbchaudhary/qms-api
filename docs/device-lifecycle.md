# Device Lifecycle Lookup & PDF (qms-api)

Purpose: provide a dedicated endpoint (no coupling with device material issue) to fetch device lifecycle data by serial number and generate a PDF, proxying the downstream device service (ecg-backend → erp-module).

## Endpoints
- `POST /api/v1/device-lifecycle/lookup`
  - Body: `{ serialNo: string, fromDate?: string, toDate?: string, page?: number, limit?: number }`
  - Auth: required (same as other QMS APIs).
  - Returns: lifecycle payload from device service (device, currentAssignment, subscription, history + pagination).

- `POST /api/v1/device-lifecycle/export/pdf`
  - Body: same as lookup.
  - Auth: required.
  - Returns: PDF (attachment) of the lifecycle data.

## Config
- Env vars (new):
  - `DEVICE_API_BASE_URL` — base URL of the device lifecycle service (e.g., ecg-backend fronting erp-module).
  - `DEVICE_API_TOKEN` (optional) — bearer token for the downstream call.

## Notes
- No references to “ERP” in naming; generic “device service.”
- Device material issue flow is untouched; this is a separate module at `src/modules/v1/deviceLifecycle`.
- Error handling: downstream errors mapped to QMS errors (invalid input, not found, unauthorized, or service unavailable). PDF generation uses puppeteer with a lightweight template.
