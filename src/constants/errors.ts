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
  INVALID_STATUS_TRANSITION:{
    status: 403,
    code: 'INVALID_STATUS_TRANSITION',
    message: 'Invalid status transition for your role.',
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
  RECEIVED_INFO_ALREADY_EXISTS:{
    status: 409,
    code: 'RECEIVED_INFO_ALREADY_EXISTS',
    message: 'Received information already exists for this complaint.'
  }
} as const;

export type ErrorType = keyof typeof ErrorTypes;
