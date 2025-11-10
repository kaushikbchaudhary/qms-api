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
  super_admin = 'super-admin',
  support = 'support',
  qa = 'qa',
  production = 'production',
  software = 'software',
  design_development = 'design-development',
  devops = 'devops',
  clinical_research = 'clinical-research',
  ai_ml_team = 'ai-ml-team',
  qc_team = 'qc-team',
  quality_assurance = 'quality-assurance',
  quality_analyst_software = 'quality-analyst-software',
  qa_hardware = 'quality-assurance-hardware',
  engineering_maintenance = 'engineering-maintenance',
  embedded_hardware_firmware = 'embedded-hardware-firmware',
  regulatory_affairs = 'regulatory-affairs',
  store_inventory = 'store-inventory',
  sales_marketing = 'sales-marketing',
}
export type Role = typeof role
export type RoleType = (typeof role)[keyof typeof role];

export const ROLE_LABELS: Record<RoleType, string> = {
  [role.super_admin]: 'Super Admin',
  [role.support]: 'Support',
  [role.qa]: 'Quality Assurance',
  [role.quality_assurance]: 'Quality Assurance',
  [role.production]: 'Production',
  [role.software]: 'Software Development',
  [role.design_development]: 'Design & Development Department',
  [role.devops]: 'DevOps Department',
  [role.clinical_research]: 'Clinical Research Department',
  [role.ai_ml_team]: 'AI/ML Team',
  [role.qc_team]: 'Quality Control',
  [role.quality_analyst_software]: 'Quality Analyst (Software)',
  [role.qa_hardware]: 'Quality Assurance (Hardware)',
  [role.engineering_maintenance]: 'Engineering & Maintenance',
  [role.embedded_hardware_firmware]: 'Embedded Hardware and Firmware Department',
  [role.regulatory_affairs]: 'Regulatory Affairs',
  [role.store_inventory]: 'Store & Inventory',
  [role.sales_marketing]: 'Sales & Marketing',
};

export const getRoleLabel = (value?: string | null): string => {
  if (!value) return 'Investigation Officer';
  const normalized = value as RoleType;
  if (ROLE_LABELS[normalized]) {
    return ROLE_LABELS[normalized];
  }
  return value
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

export enum ComplaintStatus {
  SUBMITTED = 'SUBMITTED',
  UNDER_INVESTIGATION = 'UNDER_INVESTIGATION',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
  CLOSED = 'CLOSED',
}

export type ComplaintStatusType = "SUBMITTED" | "UNDER_INVESTIGATION" | "RESOLVED" | "REJECTED" | "CLOSED";
