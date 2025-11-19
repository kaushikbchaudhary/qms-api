# QMS API Reference

This document summarises the public HTTP endpoints exposed by the QMS backend (`qms-api`). All routes are mounted under the `/api/v1` prefix. Unless stated otherwise, responses follow the same envelope:

```json
{
  "success": true,
  "message": "Human-readable summary",
  "data": { /* endpoint-specific payload */ }
}
```

Errors return `success: false` together with an HTTP status code and a machine-readable `code` drawn from `src/constants/errors.ts`.

## Authentication & Sessions

The API supports two mutually exclusive login flows, controlled by the site configuration (`OTP` or `PASSWORD`).

* **OTP flow** – Request an OTP via email or phone and verify it. Successful verification sets an HTTP-only cookie named `jwt_qms` containing a JWT.
* **Password flow** – Submit email/password credentials. Successful login also sets the `jwt_qms` cookie.

Authenticated routes read the JWT from either the `jwt_qms` cookie or a `Bearer` token in the `Authorization` header. Logout clears the cookie but does not revoke tokens server-side.

## Common Concepts

* **Roles** – `super-admin`, `support`, `qa`, `production`.
* **Complaint status** – `SUBMITTED`, `UNDER_INVESTIGATION`, `RESOLVED`, `REJECTED`, `CLOSED`.
* **Device material issue status** – `DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `APPROVED`, `IN_PRODUCTION`, `READY_FOR_PICKUP`, `ISSUED`, `CLOSED`, `REJECTED`.
* **Device material issue priority** – `LOW`, `MEDIUM`, `HIGH`, `URGENT`.
* **Paginated list responses** – `POST /complaint/list` and `POST /users/list` return `{ count, list }`, where `count` is the total matches and `list` contains the current page.
* **File uploads** – Multipart uploads use specific field names (`attachment`, `signature`). Successful uploads return the stored filename and public path.

## Authentication Module

| Method | Path | Description | Auth |
| --- | --- | --- | --- |
| `POST` | `/auth/otp/request` | Trigger OTP delivery to email or phone. | No |
| `POST` | `/auth/otp/verify` | Validate OTP and establish a session. | No |
| `POST` | `/auth/login` | Email + password login (enabled when login mode is `PASSWORD`). | No |
| `GET` | `/auth/logout` | Clear the session cookie. | Yes |

### Request Bodies

#### `POST /auth/otp/request`
```json
{
  "email": "user@example.com"
  // OR
  // "countryCode": "+91",
  // "contact": "9000000000"
}
```
Exactly one identifier (email or `countryCode` + `contact`) must be provided.

#### `POST /auth/otp/verify`
```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```
Returns the authenticated user object in `data` and sets `jwt_qms`.

#### `POST /auth/login`
```json
{
  "email": "user@example.com",
  "password": "000000"
}
```
Returns the authenticated user and sets `jwt_qms`. New users start with password `000000` until they change it.

## Site Configuration Module

| Method | Path | Description | Auth |
| --- | --- | --- | --- |
| `GET` | `/site-config/public` | Public snapshot of the login settings. | No |
| `GET` | `/site-config` | Full site config (includes metadata). | Yes (super-admin) |
| `PATCH` | `/site-config` | Update site configuration. | Yes (super-admin) |

### `PATCH /site-config`
```json
{
  "loginMode": "OTP" // or "PASSWORD"
}
```
Returns the persisted document:
```json
{
  "_id": "default",
  "loginMode": "PASSWORD",
  "updatedBy": {
    "id": "64f…",
    "name": "Jane Doe"
  },
  "createdAt": "2024-02-15T10:12:30.000Z",
  "updatedAt": "2024-02-21T07:03:11.000Z"
}
```

## Users Module

| Method | Path | Description | Auth |
| --- | --- | --- | --- |
| `POST` | `/users` | Create a user. | Yes |
| `POST` | `/users/list` | Paginated user listing. | *(should be protected – currently unauthenticated)* |
| `POST` | `/users/signature` | Upload a profile signature (`multipart/form-data`, field `signature`). | Yes |
| `GET` | `/users/signature?path=…` | Download a signature file. | Yes |
| `DELETE` | `/users/signature?path=…` | Delete a signature file. | Yes |
| `GET` | `/users/:id` | Fetch a user by id. | No |
| `PATCH` | `/users/:id` | Update a user (partial payload). | Yes |
| `PATCH` | `/users/:id/password` | Change the caller’s password. | Yes (must match `:id`) |
| `DELETE` | `/users/deleteMe/:id` | Soft-delete (deactivate) a user. | Yes |

### Payloads

#### Create / Update User
Derived from `CreateUserBody`:
```json
{
  "firstName": "John",
  "middleName": "Q",
  "lastName": "Public",
  "contact": "9000000000",
  "countryCode": "+1",
  "emailId": "john.public@example.com",
  "role": ["support"],
  "organization": "Acme Corp",
  "signature": {
    "path": "uploads/user-signatures/signature-12345.png",
    "filename": "signature.png"
  }
}
```
All string fields are stored encrypted. `role` is optional; omitted values default based on the seeder.

#### `POST /users/list`
```json
{
  "page_size": 25,
  "page_index": 1,
  "global_value": "john",
  "global_filter": ["firstName", "lastName", "emailId"],
  "sort_by": "updated_on",
  "sort_order": -1,
  "filters": []
}
```
Returns `{ "count": number, "list": User[] }`.

#### `PATCH /users/:id/password`
```json
{
  "currentPassword": "000000",
  "newPassword": "N3wP@ss"
}
```
Rejects identical passwords or invalid current credentials.

## Notifications Module

| Method | Path | Description | Auth |
| --- | --- | --- | --- |
| `GET` | `/notifications` | List notifications. Optional query: `status=unread`, `scope=active`, `limit=20`. | Yes |
| `PATCH` | `/notifications/:id/read` | Mark a notification as read. | Yes |
| `PATCH` | `/notifications/read/all` | Mark all notifications as read. | Yes |

List responses return an array of notification documents with fields such as `_id`, `type`, `complaint`, `payload`, `complaintStatus`, `complaintNumber`, `isResolved`, `created_at`, `updated_at`, and `read_at`.

## Master Data Module

| Method | Path | Description | Auth |
| --- | --- | --- | --- |
| `GET` | `/master/lookup?type=COMPLAINT_TYPE` | Fetch lookup entries for the supplied master data type. | No |

The response is an array of master records `{ _id, name, description, config }` that can be used to populate dropdowns in the UI.

## Complaints Module

All complaint endpoints require authentication. Certain updates enforce role-based access and status transition rules.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/complaint` | Create a complaint. |
| `POST` | `/complaint/list` | Paginated query. |
| `POST` | `/complaint/complaint-attachment` | Upload an attachment (`multipart/form-data`, field `attachment`). |
| `POST` | `/complaint/investigator-signatures` | Upload an investigator signature (`multipart/form-data`, field `signature`). |
| `POST` | `/complaint/:id/investigation/assignments` | Assign investigation officers. |
| `PATCH` | `/complaint/:id/investigation/assignments/read` | Mark the caller’s assignment as read. |
| `DELETE` | `/complaint/delete-file` | Delete a previously uploaded file (`?path=`). |
| `GET` | `/complaint/complaint-attachment` | Download an attachment (`?path=`). |
| `GET` | `/complaint/investigator-signatures` | Download an investigator signature (`?path=`). |
| `GET` | `/complaint/:id/pdf` | Generate and stream a PDF report. |
| `GET` | `/complaint/stats` | Aggregated complaint metrics. |
| `GET` | `/complaint/:id` | Retrieve a single complaint (fields filtered by caller’s role). |
| `PUT` | `/complaint/:id/status` | Transition to a new status. |
| `PUT` | `/complaint/:id/investigation` | Update investigation details (role restricted). |
| `PUT` | `/complaint/:id/risk-management` | Update the risk management section. |
| `PUT` | `/complaint/:id/customer-communication` | Update customer communication info. |
| `PUT` | `/complaint/:id/closure` | Update closure information. |
| `PUT` | `/complaint/:id/received-info` | Record who received the complaint (auto-moves to `UNDER_INVESTIGATION`). |

### Create Complaint (`POST /complaint`)
Payload mirrors the `Complaint` schema:
```json
{
  "customer": {
    "name": "Jane Customer",
    "company": "Acme Hospital",
    "contact_number": "9876543210",
    "email": "jane@example.com"
  },
  "product_details": {
    "model": "Device X",
    "serial_number": "SN-123",
    "purchase_date": "2024-02-01T00:00:00.000Z"
  },
  "complaint_type": {
    "name": "Hardware Failure",
    "description": "Device stopped"
  },
  "issue_details": {
    "description": "Unit rebooted unexpectedly",
    "problem_start_date": "2024-02-10T00:00:00.000Z",
    "occurred_before": "No",
    "replication_steps": "Press start"
  },
  "customer_impact": "Production stopped",
  "previous_contact": {
    "reported_before": "No"
  },
  "customer_actions": {
    "troubleshooting_done": "Yes",
    "troubleshooting_description": "Reboot attempted"
  },
  "preferred_resolution_method": {
    "name": "Replacement"
  },
  "replacement_details": {
    "serial_number": "SN-999"
  },
  "attachments": [
    "uploads/complaint-attachments/attachment-12345.pdf"
  ]
}
```
Upon creation the backend seeds the status history and sets status to `SUBMITTED`.

### Complaint Listing (`POST /complaint/list`)
```json
{
  "page_size": 10,
  "page_index": 1,
  "global_value": "serial",
  "global_filter": [
    "customer.name",
    "product_details.serial_number",
    "complaint_type.name"
  ],
  "sort_by": "submission_date",
  "sort_order": -1,
  "filters": [
    { "field": "status", "operator": "eq", "value": "UNDER_INVESTIGATION" },
    {
      "field": "submission_date",
      "operator": "ltegte",
      "subType": "date",
      "value": { "min": "2024-02-01", "max": "2024-02-29" }
    }
  ],
  "assigned_to": "65a…",           // optional, limits to assignee
  "assignee_read": "unread",       // optional ("unread" | undefined)
  "investigator_user": "65a…",     // optional, limits to investigator assignments
  "investigator_read": "unread"    // optional ("unread" | undefined)
}
```
Returns `{ "count": number, "list": Complaint[] }`.

### Status Transition (`PUT /complaint/:id/status`)
```json
{
  "newStatus": "RESOLVED",
  "comments": "Investigation complete"
}
```
The service enforces:
* Valid role-based transitions.
* At least one active investigation assignment before moving to `RESOLVED`.
* All assigned investigators must acknowledge (`read_at` set) before resolving.

### Section Updates
Each section update (`/investigation`, `/risk-management`, `/customer-communication`, `/closure`, `/received-info`) accepts a partial JSON payload and merges it into the existing section. Only roles with the required access can modify specific sections (e.g. investigation updates require investigation access per `complaintHelpers`).

### Assignment Endpoints
* `POST /complaint/:id/investigation/assignments` – `{ "assignees": [{ "userId": "…", "note": "Optional" }] }`. Reuses existing assignments, resetting read/accepted timestamps.
* `PATCH /complaint/:id/investigation/assignments/read` – no body; marks the current user’s assignment as read.

### File Management
* Upload attachment – `multipart/form-data` with a single `attachment` file (< 50 MB), allowed types include images, PDF, Office docs, and common video formats.
* Upload investigator signature – `multipart/form-data` with `signature` image file.
* Delete/download endpoints expect a `path` query pointing to a stored file (`uploads/...`). Paths are validated to prevent directory traversal.

### PDF Export
`GET /complaint/:id/pdf` streams a generated PDF summary. The response is a binary file (`application/pdf`).

### Complaint Statistics
`GET /complaint/stats` returns aggregated counters in the shape produced by `complaintService.getComplaintStats`, including status counts, assignment summary, top assignees, and recent complaints.

## Device Material Issue Module

The device material issue service mirrors the complaint structure but keeps data, controllers, and PDF output separate. All routes require authentication; permissions and status transitions are role-aware (`support`, `qa`, `production`, `super-admin`). FIFO enforcement ensures the oldest ready-for-pickup request is issued first unless a super-admin override is supplied.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/device-issue` | Draft or submit a new request (`autoSubmit` flag). |
| `POST` | `/device-issue/list` | Paginated and filterable listing. |
| `POST` | `/device-issue/export/pdf` | Export the filtered list as a PDF table. |
| `GET` | `/device-issue/queue/next` | Peek the oldest request awaiting pickup. |
| `GET` | `/device-issue/:id` | Retrieve a single request with status history. |
| `PUT` | `/device-issue/:id` | Update editable sections (subject to role permissions). |
| `PUT` | `/device-issue/:id/status` | Transition to the next lifecycle status. |
| `POST` | `/device-issue/signature/upload` | Upload a recipient signature image (`signature` field). |
| `POST` | `/device-issue/:id/signature` | Record on-site acknowledgement and signature (makes the request `ISSUED`). |
| `POST` | `/device-issue/:id/reopen` | Reopen a closed/rejected request (super-admin override). |

> Signature images for the requester and store personnel are resolved from the associated user profile whenever a request is read. The request record keeps the user reference and timestamps only, so updating a user's stored signature automatically reflects in list/detail responses and PDF exports.

### Create Request (`POST /device-issue`)
```json
{
  "requester_snapshot": {
    "name": "Alex Operator",
    "department": "Manufacturing",
    "contact_number": "+1-555-0100",
    "email": "alex@example.com"
  },
  "device_details": {
    "category": "ECG Patch",
    "model": "ECG-P-01",
    "quantity": 15
  },
  "purpose": {
    "description": "Production validation batch"
  },
  "priority": "HIGH",
  "autoSubmit": true
}
```
The service stamps the requester from the authenticated user, seeds status history, and emits notifications. If `autoSubmit` is omitted or `false`, the request stays in `DRAFT` until manually transitioned to `SUBMITTED`.

### Listing (`POST /device-issue/list`)
```json
{
  "page_index": 1,
  "page_size": 20,
  "status": "READY_FOR_PICKUP",
  "priority": "HIGH"
}
```

### Export list (`POST /device-issue/export/pdf`)
```json
{
  "status": "ISSUED",
  "sort_by": "progress_metadata.requested_on",
  "sort_order": 1
}
```
Streams a PDF containing the full result set for the provided filters (ignoring pagination). The report mirrors the inventory table columns—device/material name, model, purpose, quantity, batch number, and the three signature blocks. Only super-admin users can trigger this export.

### Status Transition (`PUT /device-issue/:id/status`)
```json
{
  "newStatus": "READY_FOR_PICKUP",
  "notes": "Batch prepared and verified"
}
```
Transitions validate against `DEVICE_MATERIAL_ISSUE_STATUS_TRANSITIONS` and the caller’s role permissions. Issuing a device (`ISSUED`) requires a recorded recipient signature first; attempts without signatures return `DEVICE_SIGNATURE_REQUIRED`.

### Recipient Acknowledgement (`POST /device-issue/:id/signature`)
```json
{
  "name": "Jordan Field",
  "acknowledgement": "Received full kit",
  "signature_path": "uploads/device-material-signatures/signature-17123456789.png",
  "metadata": {
    "device_id": "ios-uuid",
    "ip_address": "192.168.1.20"
  }
}
```
Successful acknowledgement stamps `issued_at`, changes status to `ISSUED`, and logs the action in status history. A `FIFO_OVERRIDE_NOT_ALLOWED` error appears if another request is ahead in the queue—requests must be issued in order.

## CAPA Module

The CAPA endpoint generates a PDF that mirrors the official **FOR/QAD/026/01** template. Only the upper portion of the form is populated programmatically; the remainder stays blank for handwritten completion. Generated files are stored under `uploads/capa/` and can be downloaded through the static `/uploads` route.

| Method | Path | Description | Auth |
| --- | --- | --- | --- |
| `GET` | `/capa` | Paginated CAPA records with optional search. | Yes |
| `POST` | `/capa` | Create a CAPA record and return the freshly generated PDF inline (base64). | Yes |
| `GET` | `/capa/:capaId/pdf` | Regenerate/stream a CAPA PDF on demand. | Yes |

### List CAPA (`GET /capa`)

Query parameters:
- `page` (default `1`)
- `pageSize` (default `10`, max `100`)
- `search` (optional text match on CAPA ID, source, description, preparer)

Response:
```json
{
  "success": true,
  "message": "CAPA records fetched successfully.",
  "data": {
    "list": [
      {
        "capaId": "CAPA-9V3K1XG7",
        "initiationDate": "2025-04-21T00:00:00.000Z",
        "sourceOfCapa": "Calibration failure during line audit.",
        "complaintReference": "CMP-2410 / NC-52",
        "description": "Sensor module flagged out-of-spec temperature drift during automated inspection. Sample from batch QMD-2410.",
        "capaCategory": "systemic",
        "impactsSafetyOrCompliance": "Yes — potential labeling risk",
        "isRepeated": "Observed twice in FY25",
        "proceedToCapa": true,
        "effectivenessReviewDueDate": "2025-05-05T00:00:00.000Z",
        "isCapaClosed": false,
        "capaClosureDate": null,
        "correction": "Reload firmware package v1.8 and re-qualify modules.",
        "correctiveAction": "Update programming SOP to enforce checksum verification prior to release.",
        "preventiveAction": "Integrate automated post-flash validation into CI pipeline.",
        "extensionJustification": "Awaiting supplier investigation to conclude.",
        "effectivenessPlan": "Verify five consecutive passing lots and audit supplier firmware process.",
        "preparedBy": {
          "name": "Anita Sharma",
          "designation": "Sr. Quality Engineer"
        },
        "fileUrl": "api/v1/capa/CAPA-9V3K1XG7/pdf",
        "linkedComplaint": "65b12f...",
        "linkedNc": null,
        "createdAt": "2025-04-21T10:32:59.000Z"
      }
    ],
    "page": 1,
    "pageSize": 10,
    "total": 5
  }
}
```

### Create CAPA (`POST /capa`)

```json
{
  "capaInitiationDate": "2025-04-21",
  "sourceOfCapa": "Calibration failure during line audit.",
  "complaintReference": "CMP-2410 / NC-52",
  "description": "Sensor module flagged out-of-spec temperature drift during automated inspection. Sample from batch QMD-2410.",
  "capaCategory": "systemic",
  "impactsSafetyOrCompliance": "Yes — potential labeling risk",
  "isRepeated": "Observed twice in FY25",
  "proceedToCapa": true,
  "rootCauseAnalysis": "Incomplete firmware update applied to production rig; thermal compensation tables not refreshed.",
  "correction": "Reload firmware package v1.8 and re-qualify modules.",
  "correctiveAction": "Update programming SOP to enforce checksum verification prior to release.",
  "preventiveAction": "Integrate automated post-flash validation into CI pipeline.",
  "extensionJustification": "Need additional five working days to validate fix.",
  "effectivenessPlan": "Audit supplier programming process and monitor initial outputs.",
  "effectivenessReviewDueDate": "2025-05-05",
  "isCapaClosed": false,
  "capaClosureDate": null
}
```

Successful requests emit both the inline PDF (base64) and the on-demand download route:

```json
{
  "success": true,
  "message": "CAPA record created successfully.",
  "data": {
    "capaId": "CAPA-9V3K1XG7",
    "fileUrl": "api/v1/capa/CAPA-9V3K1XG7/pdf",
    "filename": "CAPA_21-04-2025_1734785678901.pdf",
    "fileBase64": "JVBERi0xLjQKJcTl8uXrp..."
  }
}
```

`fileBase64` can be converted to a `Blob`/downloaded immediately client-side, while `fileUrl` points to the authenticated regeneration route. The response `capaId` is a system identifier for cross-referencing from complaints, while the official CAPA number is left blank in the PDF so it can be handwritten during the approval process.

## Non-Conformance (NC) Module

NC endpoints generate the official **FOR/QAD/028/04** Non-Conformance Report PDF. Every submission returns the PDF inline (base64) and exposes a regeneration endpoint so downloads never depend on server-stored files.

| Method | Path | Description | Auth |
| --- | --- | --- | --- |
| `GET` | `/nc` | Paginated NC records with optional search. | Yes |
| `POST` | `/nc` | Create an NC record, render the PDF inline, and persist metadata. | Yes |
| `GET` | `/nc/:ncNumber/pdf` | Regenerate/stream the NC PDF on demand. | Yes |

### List NC (`GET /nc`)

Query parameters:
- `page` (default `1`)
- `pageSize` (default `10`, max `100`)
- `search` (optional text match on NCR number, description, reporter, department, or product name)

Response:
```json
{
  "success": true,
  "message": "NC records fetched successfully.",
  "data": {
    "list": [
      {
        "ncNumber": "NC-9V3K1XG7",
        "reportDate": "2025-04-18T00:00:00.000Z",
        "reportedBy": "Priya Varma",
        "department": "Quality",
        "ncType": "major",
        "description": "Batch QMD-2410 showed inconsistent torque measurements during final inspection.",
        "sources": ["final-inspection", "in-process-inspection"],
        "productDetails": {
          "name": "OOM Pulse Monitor",
          "code_or_batch": "QMD-2410",
          "serial_number": "SN-00458",
          "supplier": "Nexus Plastics"
        },
        "capaRequired": true,
        "capaNumber": "CAPA-9V3K1XG7",
        "capaIssuedTo": "Manufacturing Engineering",
        "fileUrl": "api/v1/nc/NC-9V3K1XG7/pdf",
        "createdAt": "2025-04-18T09:04:51.000Z"
      }
    ],
    "page": 1,
    "pageSize": 10,
    "total": 3
  }
}
```

### Create NC (`POST /nc`)

```json
{
  "reportDate": "2025-04-18",
  "reportedBy": "Priya Varma",
  "department": "Quality",
  "ncType": "major",
  "description": "Batch QMD-2410 showed inconsistent torque measurements during final inspection.",
  "sources": ["final-inspection", "in-process-inspection"],
  "sourceOther": "",
  "productProcessName": "OOM Pulse Monitor",
  "productCodeOrBatch": "QMD-2410",
  "serialNumber": "SN-00458",
  "supplier": "Nexus Plastics",
  "capaRequired": true,
  "capaNumber": "CAPA-9V3K1XG7",
  "capaIssuedTo": "Manufacturing Engineering",
  "noCapaReason": "",
  "comments": "Hold shipment until torque fixtures are recalibrated.",
  "qaRemarks": "Proceed with CAPA, notify supplier.",
  "approverName": "Arjun Mehta",
  "approverDesignation": "MR/QAD",
  "approvalDate": "2025-04-19"
}
```

Successful requests respond with both a base64 payload and the regeneration route:

```json
{
  "success": true,
  "message": "NC record created successfully.",
  "data": {
    "ncNumber": "NC-9V3K1XG7",
    "fileUrl": "api/v1/nc/NC-9V3K1XG7/pdf",
    "filename": "NC_18-04-2025_1734789678901.pdf",
    "fileBase64": "JVBERi0xLjQKJcTl8uXrp..."
  }
}
```

If “CAPA Required” is set to `false`, the payload must include `noCapaReason`. Selecting the “other” source checkbox also requires `sourceOther`.

## Error Handling & Validation

* Validation is enforced via `zod` schemas and middleware; invalid payloads return `400` with details under `errors`.
* Common error codes include `UNAUTHORIZED`, `USER_NOT_FOUND`, `INVALID_CREDENTIALS`, `INVALID_FILE_TYPE`, `INVESTIGATION_ASSIGNMENTS_REQUIRED`, etc.
* File endpoints may respond with `FILE_NOT_UPLOADED`, `FILE_NOT_FOUND`, or `INVALID_FILE_PATH` depending on the failure mode.

## Environment & Cookies

* JWT cookie name: `jwt_qms`
* Default password for newly created accounts: `000000`
* Login mode default: `OTP` (configurable via site settings)

---
For deeper implementation details, refer to the corresponding controllers and services under `src/modules/v1/**`.

## OpenAPI & Postman Collection

The repository now ships with an OpenAPI 3.0 specification at `docs/openapi.yaml`. You can regenerate a Postman collection that tracks the latest spec without any paid tooling:

```bash
npm run postman:generate
```

This command uses the free `openapi-to-postmanv2` CLI (fetched via `npx`) to produce `docs/postman_collection.json`, which can be imported or synced with Postman.
