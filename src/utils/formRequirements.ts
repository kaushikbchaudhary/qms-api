import {
    ComplaintSubmissionRequirementMap,
    COMPLAINT_SUBMISSION_FIELDS,
    InvestigationRequirementMap,
    INVESTIGATION_FIELDS,
    CustomerCommunicationRequirementMap,
    CUSTOMER_COMMUNICATION_FIELDS,
    ComplaintClosureRequirementMap,
    COMPLAINT_CLOSURE_FIELDS,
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
    if (typeof value === 'number') return Number.isFinite(value);
    return false;
};

const getFieldLabel = (
    fieldPath: string,
    type: 'complaint' | 'investigation' | 'customer_communication' | 'complaint_closure'
): string => {
    if (type === 'investigation') {
        const match = INVESTIGATION_FIELDS.find((field) => field.path === fieldPath);
        return match?.label ?? fieldPath;
    }

    if (type === 'customer_communication') {
        const match = CUSTOMER_COMMUNICATION_FIELDS.find((field) => field.path === fieldPath);
        return match?.label ?? fieldPath;
    }

    if (type === 'complaint_closure') {
        const match = COMPLAINT_CLOSURE_FIELDS.find((field) => field.path === fieldPath);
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

export const enforceComplaintClosureRequirements = (
    payload: Record<string, any>,
    requirements: ComplaintClosureRequirementMap
) => {
    const errors: { field: string; message: string }[] = [];

    if (requirements['final_disposition'] && !normalizeValue(payload.final_disposition)) {
        errors.push({
            field: 'final_disposition',
            message: `${getFieldLabel('final_disposition', 'complaint_closure')} is required`,
        });
    }
    if (
        String(payload.final_disposition).toLowerCase() === 'other' &&
        !normalizeValue(payload.final_disposition_other)
    ) {
        errors.push({
            field: 'final_disposition_other',
            message: `${getFieldLabel('final_disposition_other', 'complaint_closure')} is required when selecting Other`,
        });
    }

    const reviewers = Array.isArray(payload.reviewed_by) ? payload.reviewed_by : [];
    if (requirements['reviewed_by'] && !reviewers.length) {
        errors.push({
            field: 'reviewed_by',
            message: `${getFieldLabel('reviewed_by', 'complaint_closure')} is required`,
        });
    }

    reviewers.forEach((reviewer: Record<string, unknown>, index: number) => {
        if (requirements['reviewed_by.sr_no'] && !normalizeValue(reviewer?.sr_no)) {
            errors.push({
                field: `reviewed_by.${index}.sr_no`,
                message: `${getFieldLabel('reviewed_by.sr_no', 'complaint_closure')} is required`,
            });
        }

        if (requirements['reviewed_by.name'] && !normalizeValue(reviewer?.name)) {
            errors.push({
                field: `reviewed_by.${index}.name`,
                message: `${getFieldLabel('reviewed_by.name', 'complaint_closure')} is required`,
            });
        }

        if (requirements['reviewed_by.designation'] && !normalizeValue(reviewer?.designation)) {
            errors.push({
                field: `reviewed_by.${index}.designation`,
                message: `${getFieldLabel('reviewed_by.designation', 'complaint_closure')} is required`,
            });
        }

        if (requirements['reviewed_by.signature'] && !normalizeValue(reviewer?.signature)) {
            errors.push({
                field: `reviewed_by.${index}.signature`,
                message: `${getFieldLabel('reviewed_by.signature', 'complaint_closure')} is required`,
            });
        }
    });

    const approvedBy = (payload.approved_by ?? {}) as Record<string, unknown>;

    if (requirements['approved_by.qa_head_name'] && !normalizeValue(approvedBy.qa_head_name)) {
        errors.push({
            field: 'approved_by.qa_head_name',
            message: `${getFieldLabel('approved_by.qa_head_name', 'complaint_closure')} is required`,
        });
    }

    if (requirements['approved_by.signature'] && !normalizeValue(approvedBy.signature)) {
        errors.push({
            field: 'approved_by.signature',
            message: `${getFieldLabel('approved_by.signature', 'complaint_closure')} is required`,
        });
    }

    if (requirements['approved_by.date']) {
        const dateValue = approvedBy.date instanceof Date ? approvedBy.date : approvedBy.date ? new Date(approvedBy.date as string) : undefined;
        if (!normalizeValue(dateValue)) {
            errors.push({
                field: 'approved_by.date',
                message: `${getFieldLabel('approved_by.date', 'complaint_closure')} is required`,
            });
        }
    }

    if (errors.length) {
        throw createError('MANDATORY_FIELDS_MISSING', undefined, errors);
    }
};
