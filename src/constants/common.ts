export const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/svg+xml'
]

export const VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/mpeg',
  'video/ogg',
  'video/webm',
  'video/quicktime'
]

export const DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'application/msword', // .doc
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'application/vnd.ms-excel', // .xls
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-powerpoint', // .ppt
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
  'text/plain', // .txt
]

export enum role {
  'super_admin' = 'super-admin',
    'support' = 'support',
    'qa' = 'qa',
    'production' = 'production',
    'software' = 'software',
    'hardware' = 'hardware',
    'ai_ml_team' = 'ai/ml team',
    'qc_team' = 'qc team',
}
export type Role = typeof role
export type RoleType = "super-admin" | "support" | "qa" | "production";

export enum ComplaintStatus {
  SUBMITTED = 'SUBMITTED',
  UNDER_INVESTIGATION = 'UNDER_INVESTIGATION',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
  CLOSED = 'CLOSED',
}

export type ComplaintStatusType = "SUBMITTED" | "UNDER_INVESTIGATION" | "RESOLVED" | "REJECTED" | "CLOSED";
