import SiteConfigModel, {
    SITE_CONFIG_ID,
    LoginMode,
    ComplaintSubmissionRequirementSetting,
} from '../../../../models/siteConfigModel';
import {
    COMPLAINT_SUBMISSION_FIELDS,
    DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS,
    ComplaintSubmissionRequirementMap,
} from '../../../../constants/formRequirements';

export interface SiteConfigPayload {
    loginMode?: LoginMode;
    complaintSubmissionRequirements?: ComplaintSubmissionRequirementMap;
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

export const getSiteConfig = async () => {
    const config = await SiteConfigModel.findById(SITE_CONFIG_ID).lean();
    if (config) {
        return {
            ...config,
            complaintSubmissionRequirements: deserializeComplaintRequirements(
                config.complaintSubmissionRequirements as ComplaintSubmissionRequirementSetting[]
            ),
        };
    }
    const created = await ensureConfig();
    const createdObject = created.toObject();
    return {
        ...createdObject,
        complaintSubmissionRequirements: deserializeComplaintRequirements(
            createdObject.complaintSubmissionRequirements as ComplaintSubmissionRequirementSetting[]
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
            if (field in currentRequirements) {
                merged[field] = required;
            }
        });

        updates.complaintSubmissionRequirements = serializeComplaintRequirements(merged);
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

    return {
        ...config,
        complaintSubmissionRequirements: deserializeComplaintRequirements(
            config?.complaintSubmissionRequirements as ComplaintSubmissionRequirementSetting[]
        ),
    };
};
