import { role } from './common';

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
    CLOSED: ['UNDER_REVIEW'],
    REJECTED: ['CLOSED', 'UNDER_REVIEW'],
  };

export const DEVICE_MATERIAL_ISSUE_ROLE_PERMISSIONS: Record<
  (typeof role)[keyof typeof role],
  {
    view: string[];
    edit: string[];
    transitions: DeviceMaterialIssueStatusType[];
  }
> = {
  [role.super_admin]: {
    view: ['*'],
    edit: ['*'],
    transitions: Object.values(DeviceMaterialIssueStatus),
  },
  [role.support]: {
    view: ['*'],
    edit: ['requester_snapshot', 'device_details', 'purpose', 'priority'],
    transitions: ['DRAFT', 'SUBMITTED'],
  },
  [role.production]: {
    view: ['*'],
    edit: ['production'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP'],
  },
  [role.qa]: {
    view: ['*'],
    edit: [],
    transitions: ['UNDER_REVIEW', 'APPROVED', 'REJECTED'],
  },
  [role.quality_assurance]: {
    view: ['*'],
    edit: [],
    transitions: ['UNDER_REVIEW', 'APPROVED', 'REJECTED'],
  },
  [role.software]: {
    view: ['*'],
    edit: ['production'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP'],
  },
  [role.design_development]: {
    view: ['*'],
    edit: ['production'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP'],
  },
  [role.devops]: {
    view: ['*'],
    edit: ['production'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP'],
  },
  [role.clinical_research]: {
    view: ['*'],
    edit: ['production'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP'],
  },
  [role.ai_ml_team]: {
    view: ['*'],
    edit: ['production'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP'],
  },
  [role.qc_team]: {
    view: ['*'],
    edit: ['production'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP'],
  },
  [role.quality_analyst_software]: {
    view: ['*'],
    edit: [],
    transitions: ['UNDER_REVIEW', 'APPROVED', 'REJECTED'],
  },
  [role.qa_hardware]: {
    view: ['*'],
    edit: [],
    transitions: ['UNDER_REVIEW', 'APPROVED', 'REJECTED'],
  },
  [role.engineering_maintenance]: {
    view: ['*'],
    edit: ['production', 'pickup'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP', 'ISSUED'],
  },
  [role.embedded_hardware_firmware]: {
    view: ['*'],
    edit: ['production', 'pickup'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP', 'ISSUED'],
  },
  [role.regulatory_affairs]: {
    view: ['*'],
    edit: [],
    transitions: ['UNDER_REVIEW', 'APPROVED', 'REJECTED'],
  },
  [role.store_inventory]: {
    view: ['*'],
    edit: ['production', 'pickup'],
    transitions: ['APPROVED', 'IN_PRODUCTION', 'READY_FOR_PICKUP', 'ISSUED'],
  },
  [role.sales_marketing]: {
    view: ['*'],
    edit: ['requester_snapshot', 'device_details', 'purpose', 'priority'],
    transitions: ['DRAFT', 'SUBMITTED'],
  },
};

export const DEVICE_MATERIAL_ISSUE_DEFAULT_SORT = {
  sort_by: 'request_metadata.requested_on',
  sort_order: 1,
};
