export enum DeviceMaterialIssueStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  APPROVED = 'APPROVED',
  IN_PRODUCTION = 'IN_PRODUCTION',
  READY_FOR_PICKUP = 'READY_FOR_PICKUP',
  ISSUED = 'ISSUED',
  CLOSED = 'CLOSED',
  REJECTED = 'REJECTED',
}

export type DeviceMaterialIssueStatusType =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'IN_PRODUCTION'
  | 'READY_FOR_PICKUP'
  | 'ISSUED'
  | 'CLOSED'
  | 'REJECTED';

export const DEVICE_MATERIAL_ISSUE_STATUS_TRANSITIONS: Record<DeviceMaterialIssueStatusType, DeviceMaterialIssueStatusType[]> =
  {
    DRAFT: ['SUBMITTED', 'CLOSED'],
    SUBMITTED: ['UNDER_REVIEW', 'REJECTED'],
    UNDER_REVIEW: ['APPROVED', 'REJECTED'],
    APPROVED: ['IN_PRODUCTION', 'REJECTED'],
    IN_PRODUCTION: ['READY_FOR_PICKUP'],
    READY_FOR_PICKUP: ['ISSUED'],
    ISSUED: ['CLOSED'],
    CLOSED: [],
    REJECTED: ['CLOSED'],
  };

export const DEVICE_MATERIAL_ISSUE_ROLE_PERMISSIONS: Record<
  string,
  {
    view: string[];
    edit: string[];
    transitions: DeviceMaterialIssueStatusType[];
    override?: boolean;
  }
> = {
  'super-admin': {
    view: ['*'],
    edit: ['*'],
    transitions: Object.values(DeviceMaterialIssueStatus),
    override: true,
  },
  support: {
    view: ['*'],
    edit: ['requester_snapshot', 'device_details', 'purpose', 'priority', 'pickup'],
    transitions: ['DRAFT', 'SUBMITTED'],
  },
  production: {
    view: ['*'],
    edit: ['production', 'attachments', 'pickup', 'quality_checks'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP', 'ISSUED'],
  },
  qa: {
    view: ['*'],
    edit: ['approval', 'attachments', 'quality_checks'],
    transitions: ['UNDER_REVIEW', 'APPROVED', 'REJECTED'],
  },
};

export const DEVICE_MATERIAL_ISSUE_DEFAULT_SORT = {
  sort_by: 'request_metadata.requested_on',
  sort_order: 1,
};
