import SiteConfigModel, {
    SITE_CONFIG_ID,
    LoginMode,
    ComplaintSubmissionRequirementSetting,
    InvestigationRequirementSetting,
    CustomerCommunicationRequirementSetting,
    ComplaintClosureRequirementSetting,
} from '../../../../models/siteConfigModel';
import {
    COMPLAINT_SUBMISSION_FIELDS,
    DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS,
    ComplaintSubmissionRequirementMap,
    INVESTIGATION_FIELDS,
    DEFAULT_INVESTIGATION_REQUIREMENTS,
    InvestigationRequirementMap,
    CUSTOMER_COMMUNICATION_FIELDS,
    DEFAULT_CUSTOMER_COMMUNICATION_REQUIREMENTS,
    CustomerCommunicationRequirementMap,
    COMPLAINT_CLOSURE_FIELDS,
    DEFAULT_COMPLAINT_CLOSURE_REQUIREMENTS,
    ComplaintClosureRequirementMap,
} from '../../../../constants/formRequirements';
import { setSocketServiceEnabled } from '../../../../socket/socketManager';

export interface SiteConfigPayload {
    loginMode?: LoginMode;
    complaintSubmissionRequirements?: Partial<ComplaintSubmissionRequirementMap>;
    investigationRequirements?: Partial<InvestigationRequirementMap>;
    customerCommunicationRequirements?: Partial<CustomerCommunicationRequirementMap>;
    complaintClosureRequirements?: Partial<ComplaintClosureRequirementMap>;
    socketServiceEnabled?: boolean;
}

const ensureConfig = async () => {
    const existing = await SiteConfigModel.findById(SITE_CONFIG_ID);
    if (existing) return existing;
    return SiteConfigModel.create({ _id: SITE_CONFIG_ID });
};

const serializeComplaintRequirements = (
    map: ComplaintSubmissionRequirementMap
): ComplaintSubmissionRequirementSetting[] =>
    Object.entries(map).map(([field, required]) => ({ field, required }));

const deserializeComplaintRequirements = (
    settings?: ComplaintSubmissionRequirementSetting[]
): ComplaintSubmissionRequirementMap => {
    const defaults = { ...DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS };
    if (!settings) {
        return defaults;
    }

    const allowedFields = new Set(COMPLAINT_SUBMISSION_FIELDS.map((field) => field.path));

    settings.forEach(({ field, required }) => {
        if (allowedFields.has(field)) {
            defaults[field] = required;
        }
    });

    return defaults;
};

const serializeInvestigationRequirements = (
    map: InvestigationRequirementMap
): InvestigationRequirementSetting[] =>
    Object.entries(map).map(([field, required]) => ({ field, required }));

const deserializeInvestigationRequirements = (
    settings?: InvestigationRequirementSetting[]
): InvestigationRequirementMap => {
    const defaults = { ...DEFAULT_INVESTIGATION_REQUIREMENTS };
    if (!settings) {
        return defaults;
    }

    const allowedFields = new Set(INVESTIGATION_FIELDS.map((field) => field.path));
    settings.forEach(({ field, required }) => {
        if (allowedFields.has(field)) {
            defaults[field] = required;
        }
    });

    return defaults;
};

const serializeCustomerCommunicationRequirements = (
    map: CustomerCommunicationRequirementMap
): CustomerCommunicationRequirementSetting[] =>
    Object.entries(map).map(([field, required]) => ({ field, required }));

const deserializeCustomerCommunicationRequirements = (
    settings?: CustomerCommunicationRequirementSetting[]
): CustomerCommunicationRequirementMap => {
    const defaults = { ...DEFAULT_CUSTOMER_COMMUNICATION_REQUIREMENTS };
    if (!settings) {
        return defaults;
    }

    const allowedFields = new Set(CUSTOMER_COMMUNICATION_FIELDS.map((field) => field.path));
    settings.forEach(({ field, required }) => {
        if (allowedFields.has(field)) {
            defaults[field] = required;
        }
    });

    return defaults;
};

const serializeComplaintClosureRequirements = (
    map: ComplaintClosureRequirementMap
): ComplaintClosureRequirementSetting[] =>
    Object.entries(map).map(([field, required]) => ({ field, required }));

const deserializeComplaintClosureRequirements = (
    settings?: ComplaintClosureRequirementSetting[]
): ComplaintClosureRequirementMap => {
    const defaults = { ...DEFAULT_COMPLAINT_CLOSURE_REQUIREMENTS };
    if (!settings) {
        return defaults;
    }

    const allowedFields = new Set(COMPLAINT_CLOSURE_FIELDS.map((field) => field.path));
    settings.forEach(({ field, required }) => {
        if (allowedFields.has(field)) {
            defaults[field] = required;
        }
    });

    return defaults;
};

export const getSiteConfig = async () => {
    const config = await SiteConfigModel.findById(SITE_CONFIG_ID).lean();
    if (config) {
        return {
            ...config,
            socketServiceEnabled: Boolean(config?.socketServiceEnabled),
            complaintSubmissionRequirements: deserializeComplaintRequirements(
                config.complaintSubmissionRequirements as ComplaintSubmissionRequirementSetting[]
            ),
            investigationRequirements: deserializeInvestigationRequirements(
                config.investigationRequirements as InvestigationRequirementSetting[]
            ),
            customerCommunicationRequirements: deserializeCustomerCommunicationRequirements(
                config.customerCommunicationRequirements as CustomerCommunicationRequirementSetting[]
            ),
            complaintClosureRequirements: deserializeComplaintClosureRequirements(
                config.complaintClosureRequirements as ComplaintClosureRequirementSetting[]
            ),
        };
    }
    const created = await ensureConfig();
    const createdObject = created.toObject();
    return {
        ...createdObject,
        socketServiceEnabled: Boolean((createdObject as any)?.socketServiceEnabled),
        complaintSubmissionRequirements: deserializeComplaintRequirements(
            createdObject.complaintSubmissionRequirements as ComplaintSubmissionRequirementSetting[]
        ),
        investigationRequirements: deserializeInvestigationRequirements(
            createdObject.investigationRequirements as InvestigationRequirementSetting[]
        ),
        customerCommunicationRequirements: deserializeCustomerCommunicationRequirements(
            createdObject.customerCommunicationRequirements as CustomerCommunicationRequirementSetting[]
        ),
        complaintClosureRequirements: deserializeComplaintClosureRequirements(
            createdObject.complaintClosureRequirements as ComplaintClosureRequirementSetting[]
        ),
    };
};

export const updateSiteConfig = async (payload: SiteConfigPayload, updatedBy?: { id: string; name?: string }) => {
    const existing = await ensureConfig();
    const existingObject = existing.toObject();

    const updates: Record<string, unknown> = {};

    if (payload.loginMode) {
        updates.loginMode = payload.loginMode;
    }

    if (payload.complaintSubmissionRequirements) {
        const currentRequirements = deserializeComplaintRequirements(
            existingObject.complaintSubmissionRequirements as ComplaintSubmissionRequirementSetting[]
        );

        const merged: ComplaintSubmissionRequirementMap = { ...currentRequirements };
        Object.entries(payload.complaintSubmissionRequirements).forEach(([field, required]) => {
            if (field in currentRequirements && typeof required === 'boolean') {
                merged[field] = required;
            }
        });

        updates.complaintSubmissionRequirements = serializeComplaintRequirements(merged);
    }

    if (payload.investigationRequirements) {
        const currentRequirements = deserializeInvestigationRequirements(
            existingObject.investigationRequirements as InvestigationRequirementSetting[]
        );

        const merged: InvestigationRequirementMap = { ...currentRequirements };
        Object.entries(payload.investigationRequirements).forEach(([field, required]) => {
            if (field in currentRequirements && typeof required === 'boolean') {
                merged[field] = required;
            }
        });

        updates.investigationRequirements = serializeInvestigationRequirements(merged);
    }

    if (payload.customerCommunicationRequirements) {
        const currentRequirements = deserializeCustomerCommunicationRequirements(
            existingObject.customerCommunicationRequirements as CustomerCommunicationRequirementSetting[]
        );

        const merged: CustomerCommunicationRequirementMap = { ...currentRequirements };
        Object.entries(payload.customerCommunicationRequirements).forEach(([field, required]) => {
            if (field in currentRequirements && typeof required === 'boolean') {
                merged[field] = required;
            }
        });

        updates.customerCommunicationRequirements = serializeCustomerCommunicationRequirements(merged);
    }

    if (payload.complaintClosureRequirements) {
        const currentRequirements = deserializeComplaintClosureRequirements(
            existingObject.complaintClosureRequirements as ComplaintClosureRequirementSetting[]
        );

        const merged: ComplaintClosureRequirementMap = { ...currentRequirements };
        Object.entries(payload.complaintClosureRequirements).forEach(([field, required]) => {
            if (field in currentRequirements && typeof required === 'boolean') {
                merged[field] = required;
            }
        });

        updates.complaintClosureRequirements = serializeComplaintClosureRequirements(merged);
    }

    if (typeof payload.socketServiceEnabled === 'boolean') {
        updates.socketServiceEnabled = payload.socketServiceEnabled;
    }

    if (Object.keys(updates).length === 0) {
        return getSiteConfig();
    }

    if (updatedBy?.id) {
        updates.updatedBy = {
            id: updatedBy.id,
            name: updatedBy.name ?? '',
        };
    }

    const config = await SiteConfigModel.findByIdAndUpdate(
        SITE_CONFIG_ID,
        { $set: updates },
        { new: true, upsert: true, runValidators: true }
    ).lean();

    setSocketServiceEnabled(Boolean(config?.socketServiceEnabled));

    return {
        ...config,
        socketServiceEnabled: Boolean(config?.socketServiceEnabled),
        complaintSubmissionRequirements: deserializeComplaintRequirements(
            config?.complaintSubmissionRequirements as ComplaintSubmissionRequirementSetting[]
        ),
        investigationRequirements: deserializeInvestigationRequirements(
            config?.investigationRequirements as InvestigationRequirementSetting[]
        ),
        customerCommunicationRequirements: deserializeCustomerCommunicationRequirements(
            config?.customerCommunicationRequirements as CustomerCommunicationRequirementSetting[]
        ),
        complaintClosureRequirements: deserializeComplaintClosureRequirements(
            config?.complaintClosureRequirements as ComplaintClosureRequirementSetting[]
        ),
    };
};
