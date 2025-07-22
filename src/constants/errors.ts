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
  UNAUTHORIZED: {
    status: 401,
    code: 'UNAUTHORIZED',
    message: 'Unauthorized access.',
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
  }
} as const;

export type ErrorType = keyof typeof ErrorTypes;
