export const ErrorTypes = {
  INVALID_INPUT: {
    status: 400,
    code: 'INVALID_INPUT',
    message: 'Invalid input provided.',
  },
  NOT_FOUND: {
    status: 404,
    code: 'NOT_FOUND',
    message: 'Resource not found.',
  },
  USER_ID_REQUIRED:{
    status: 400,
    code: 'USER_ID_REQUIRED',
    message: 'User ID is required.',
  },
  UNAUTHORIZED: {
    status: 401,
    code: 'UNAUTHORIZED',
    message: 'Unauthorized access.',
  },
  TOKEN_EXPIRED: {
    status: 401,
    code: 'TOKEN_EXPIRED',
    message: 'Access token expired.',
  },
  INVALID_REFRESH: {
    status: 401,
    code: 'INVALID_REFRESH',
    message: 'Invalid or expired refresh token.',
  },
  SESSION_NOT_FOUND: {
    status: 404,
    code: 'SESSION_NOT_FOUND',
    message: 'Session not found.',
  },
  CANNOT_LOGOUT_CURRENT_SESSION: {
    status: 400,
    code: 'CANNOT_LOGOUT_CURRENT_SESSION',
    message: 'Cannot log out the current session.',
  },
  INVALID_STATUS_TRANSITION:{
    status: 403,
    code: 'INVALID_STATUS_TRANSITION',
    message: 'Invalid status transition for your role.',
  },
  INVALID_CREDENTIALS: {
    status: 401,
    code: 'INVALID_CREDENTIALS',
    message: 'Invalid email or password.',
  },
  ACCESS_DENIED_TO_INVESTIGATION_SECTION:{
    status: 403,
    code: 'ACCESS_DENIED_TO_INVESTIGATION_SECTION',
    message: 'Access denied to investigation section.',
  },
  INTERNAL_ERROR: {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred. Please try again later.',
  },
  VALIDATION_ERROR: {
    status: 422,
    code: 'VALIDATION_ERROR',
    message: 'Validation failed.',
  },
  MANDATORY_FIELDS_MISSING: {
    status: 422,
    code: 'MANDATORY_FIELDS_MISSING',
    message: 'Required fields are missing.',
  },
  FILE_NOT_UPLOADED: {
    status: 400,
    code: 'FILE_NOT_UPLOADED',
    message: 'No file uploaded.'
  },
  INVALID_FILE_TYPE: {
    status: 400,
    code: 'INVALID_FILE_TYPE',
    message: 'Invalid file type.'
  },
  FILE_TOO_LARGE: {
    status: 413,
    code: 'FILE_TOO_LARGE',
    message: 'File size exceeds the allowed limit.'
  },
  FILE_NOT_FOUND: {
    status: 404,
    code: 'FILE_NOT_FOUND',
    message: 'Requested file does not exist.'
  },
  INVALID_FILE_PATH: {
    status: 400,
    code: 'INVALID_FILE_PATH',
    message: 'Invalid file path.'
  },
  DEVICE_SERVICE_UNAVAILABLE: {
    status: 502,
    code: 'DEVICE_SERVICE_UNAVAILABLE',
    message: 'Device lifecycle service is unavailable.'
  },
  DEVICE_SERVICE_ERROR: {
    status: 500,
    code: 'DEVICE_SERVICE_ERROR',
    message: 'Failed to fetch device lifecycle.'
  },
  MRN_CONFIG_NOT_FOUND: {
    status: 404,
    code: 'MRN_CONFIG_NOT_FOUND',
    message: 'MRN configuration not found for the requested type.'
  },
  MRN_PATTERN_INVALID: {
    status: 400,
    code: 'MRN_PATTERN_INVALID',
    message: 'MRN pattern must include a sequence token.'
  },
  MRN_TYPE_REQUIRED: {
    status: 400,
    code: 'MRN_TYPE_REQUIRED',
    message: 'A valid MRN type is required.'
  },
  DATABASE_OPERATION_FAILED: {
    status: 500,
    code: 'DATABASE_OPERATION_FAILED',
    message: 'Failed to complete database operation.'
  },
  USER_NOT_FOUND: {
    status: 404,
    code: 'USER_NOT_FOUND',
    message: 'User not found.'
  },
  EMAIL_SEND_FAILED: {
    status: 500,
    code: 'EMAIL_SEND_FAILED',
    message: 'Email send failed.',
  },
  IDENTIFIER_OTP_NOT_PROVIDED: {
    status: 400,
    code: 'IDENTIFIER_OTP_NOT_PROVIDED',
    message: 'Please provide identifier and OTP.',
  },
  INVALID_OTP_EXPIRED: {
    status: 400,
    code: 'INVALID_OTP_EXPIRED',
    message: 'Invalid or expired OTP.'
  },
  COMPLAINT_NOT_FOUND:{
    status: 404,
    code: 'COMPLAINT_NOT_FOUND',
    message: 'Complaint not found.'
  },
  COMPLAINT_ID_REQUIRED:{
    status: 400,
    code: 'COMPLAINT_ID_REQUIRED',
    message: 'Complaint ID is required.'
  },
  ASSIGNEE_ID_REQUIRED: {
    status: 400,
    code: 'ASSIGNEE_ID_REQUIRED',
    message: 'Assignee ID is required.'
  },
  INVESTIGATION_ASSIGNEES_REQUIRED: {
    status: 400,
    code: 'INVESTIGATION_ASSIGNEES_REQUIRED',
    message: 'At least one investigating officer must be provided.'
  },
  COMPLAINT_NOT_ASSIGNED_TO_USER: {
    status: 403,
    code: 'COMPLAINT_NOT_ASSIGNED_TO_USER',
    message: 'Complaint is not assigned to the current user.'
  },
  INVESTIGATION_ASSIGNMENT_NOT_FOUND: {
    status: 404,
    code: 'INVESTIGATION_ASSIGNMENT_NOT_FOUND',
    message: 'Investigation assignment not found for the current user.'
  },
  LOGIN_METHOD_DISABLED: {
    status: 403,
    code: 'LOGIN_METHOD_DISABLED',
    message: 'This login method is currently disabled.',
  },
  INVESTIGATION_ASSIGNMENTS_REQUIRED: {
    status: 409,
    code: 'INVESTIGATION_ASSIGNMENTS_REQUIRED',
    message: 'Assign at least one investigation officer before resolving the complaint.'
  },
  INVESTIGATION_ASSIGNMENTS_PENDING: {
    status: 409,
    code: 'INVESTIGATION_ASSIGNMENTS_PENDING',
    message: 'All assigned investigators must acknowledge the complaint before it can be resolved.'
  },
  INVESTIGATION_COMPLETION_DEADLINE_EXCEEDED: {
    status: 422,
    code: 'INVESTIGATION_COMPLETION_DEADLINE_EXCEEDED',
    message: 'Investigation completion must occur within 20 working days.'
  },
  COMPLAINT_CLOSURE_DEADLINE_EXCEEDED: {
    status: 422,
    code: 'COMPLAINT_CLOSURE_DEADLINE_EXCEEDED',
    message: 'Complaint closure must occur within 30 working days.'
  },
  RECEIVED_INFO_ALREADY_EXISTS:{
    status: 409,
    code: 'RECEIVED_INFO_ALREADY_EXISTS',
    message: 'Received information already exists for this complaint.'
  },
  PASSWORD_MISMATCH: {
    status: 400,
    code: 'PASSWORD_MISMATCH',
    message: 'Current password is incorrect.',
  },
  DEVICE_REQUEST_NOT_FOUND: {
    status: 404,
    code: 'DEVICE_REQUEST_NOT_FOUND',
    message: 'Device material issue request not found.',
  },
  DEVICE_REQUEST_ID_REQUIRED: {
    status: 400,
    code: 'DEVICE_REQUEST_ID_REQUIRED',
    message: 'Device material issue request ID is required.',
  },
  ACCESS_DENIED_TO_UPDATE_DEVICE_REQUEST: {
    status: 403,
    code: 'ACCESS_DENIED_TO_UPDATE_DEVICE_REQUEST',
    message: 'You are not allowed to update this device/material request.',
  },
  DEVICE_REQUEST_LOCKED: {
    status: 409,
    code: 'DEVICE_REQUEST_LOCKED',
    message: 'This request cannot be edited after it progresses past Submitted.',
  },
  ACCESS_DENIED_TO_DELETE_DEVICE_REQUEST: {
    status: 403,
    code: 'ACCESS_DENIED_TO_DELETE_DEVICE_REQUEST',
    message: 'You are not allowed to delete this device/material request.',
  },
  DEVICE_REQUEST_CANNOT_BE_DELETED: {
    status: 409,
    code: 'DEVICE_REQUEST_CANNOT_BE_DELETED',
    message: 'This request cannot be deleted after processing has started.',
  },
  INVALID_DEVICE_STATUS_TRANSITION: {
    status: 403,
    code: 'INVALID_DEVICE_STATUS_TRANSITION',
    message: 'Status transition is not permitted for this user or state.',
  },
  FIFO_OVERRIDE_NOT_ALLOWED: {
    status: 409,
    code: 'FIFO_OVERRIDE_NOT_ALLOWED',
    message: 'FIFO override requires super-admin privileges and justification.',
  },
  DEVICE_SIGNATURE_REQUIRED: {
    status: 422,
    code: 'DEVICE_SIGNATURE_REQUIRED',
    message: 'Recipient signature is required to issue the device.',
  },
  DEVICE_ALREADY_ISSUED: {
    status: 409,
    code: 'DEVICE_ALREADY_ISSUED',
    message: 'Device request has already been issued.',
  },
  ACCESS_DENIED_TO_DEVICE_REQUEST_EXPORT: {
    status: 403,
    code: 'ACCESS_DENIED_TO_DEVICE_REQUEST_EXPORT',
    message: 'You do not have permission to export device/material issues.',
  },
  PASSWORD_RESET_TOKEN_INVALID: {
    status: 400,
    code: 'PASSWORD_RESET_TOKEN_INVALID',
    message: 'The password reset link is invalid or has expired.',
  },
  CAPA_NOT_FOUND: {
    status: 404,
    code: 'CAPA_NOT_FOUND',
    message: 'CAPA record not found.',
  },
  CAPA_ALREADY_LINKED: {
    status: 409,
    code: 'CAPA_ALREADY_LINKED',
    message: 'CAPA record is already linked to another case.',
  },
} as const;

export type ErrorType = keyof typeof ErrorTypes;
