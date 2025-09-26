import { ComplaintSubmissionRequirementMap, COMPLAINT_SUBMISSION_FIELDS } from '../constants/formRequirements';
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
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return true;
    return false;
};

const getFieldLabel = (fieldPath: string): string => {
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
        message: `${getFieldLabel(fieldPath)} is required`,
    }));

    throw createError('MANDATORY_FIELDS_MISSING', undefined, errors);
};
