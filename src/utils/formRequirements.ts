import {
    ComplaintSubmissionRequirementMap,
    COMPLAINT_SUBMISSION_FIELDS,
    InvestigationRequirementMap,
    INVESTIGATION_FIELDS,
    CustomerCommunicationRequirementMap,
    CUSTOMER_COMMUNICATION_FIELDS,
} from '../constants/formRequirements';
import { createError } from './createError';

const getValue = (payload: Record<string, any>, path: string): unknown => {
    return path.split('.').reduce<unknown>((acc, segment) => {
        if (acc === undefined || acc === null) {
            return undefined;
        }
        if (typeof acc !== 'object') {
            return undefined;
        }
        return (acc as Record<string, unknown>)[segment];
    }, payload);
};

const normalizeValue = (value: unknown): boolean => {
    if (value === null || value === undefined) return false;
    if (typeof value === 'string') return value.trim().length > 0;
    if (Array.isArray(value)) return value.length > 0;
    if (value instanceof Date) return !isNaN(value.getTime());
    if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length > 0;
    if (typeof value === 'boolean') return true;
    if (typeof value === 'number') return true;
    return false;
};

const getFieldLabel = (fieldPath: string, type: 'complaint' | 'investigation' | 'customer_communication'): string => {
    if (type === 'investigation') {
        const match = INVESTIGATION_FIELDS.find((field) => field.path === fieldPath);
        return match?.label ?? fieldPath;
    }

    if (type === 'customer_communication') {
        const match = CUSTOMER_COMMUNICATION_FIELDS.find((field) => field.path === fieldPath);
        return match?.label ?? fieldPath;
    }

    const match = COMPLAINT_SUBMISSION_FIELDS.find((field) => field.path === fieldPath);
    return match?.label ?? fieldPath;
};

export const enforceComplaintSubmissionRequirements = (
    payload: Record<string, any>,
    requirements: ComplaintSubmissionRequirementMap
) => {
    const missingFields = Object.entries(requirements)
        .filter(([, required]) => required)
        .map(([fieldPath]) => ({
            fieldPath,
            value: getValue(payload, fieldPath),
        }))
        .filter(({ value }) => !normalizeValue(value));

    if (!missingFields.length) {
        return;
    }

    const errors = missingFields.map(({ fieldPath }) => ({
        field: fieldPath,
        message: `${getFieldLabel(fieldPath, 'complaint')} is required`,
    }));

    throw createError('MANDATORY_FIELDS_MISSING', undefined, errors);
};

export const enforceInvestigationRequirements = (
    payload: Record<string, any>,
    requirements: InvestigationRequirementMap
) => {
    const missingFields = Object.entries(requirements)
        .filter(([, required]) => required)
        .map(([fieldPath]) => ({ fieldPath, value: getValue(payload, fieldPath) }))
        .filter(({ value }) => !normalizeValue(value));

    if (!missingFields.length) {
        return;
    }

    const errors = missingFields.map(({ fieldPath }) => ({
        field: fieldPath,
        message: `${getFieldLabel(fieldPath, 'investigation')} is required`,
    }));

    throw createError('MANDATORY_FIELDS_MISSING', undefined, errors);
};

export const enforceCustomerCommunicationRequirements = (
    payload: Record<string, any>,
    requirements: CustomerCommunicationRequirementMap
) => {
    const missingFields = Object.entries(requirements)
        .filter(([, required]) => required)
        .map(([fieldPath]) => ({ fieldPath, value: getValue(payload, fieldPath) }))
        .filter(({ value }) => !normalizeValue(value));

    if (!missingFields.length) {
        return;
    }

    const errors = missingFields.map(({ fieldPath }) => ({
        field: fieldPath,
        message: `${getFieldLabel(fieldPath, 'customer_communication')} is required`,
    }));

    throw createError('MANDATORY_FIELDS_MISSING', undefined, errors);
};
