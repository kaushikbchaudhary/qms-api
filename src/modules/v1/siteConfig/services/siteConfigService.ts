import SiteConfigModel, { SITE_CONFIG_ID, LoginMode } from '../../../../models/siteConfigModel';

export interface SiteConfigPayload {
    loginMode?: LoginMode;
}

const ensureConfig = async () => {
    const existing = await SiteConfigModel.findById(SITE_CONFIG_ID);
    if (existing) return existing;
    return SiteConfigModel.create({ _id: SITE_CONFIG_ID });
};

export const getSiteConfig = async () => {
    const config = await SiteConfigModel.findById(SITE_CONFIG_ID).lean();
    if (config) return config;
    const created = await ensureConfig();
    return created.toObject();
};

export const updateSiteConfig = async (payload: SiteConfigPayload, updatedBy?: { id: string; name?: string }) => {
    await ensureConfig();

    const updates: Record<string, unknown> = {};

    if (payload.loginMode) {
        updates.loginMode = payload.loginMode;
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

    return config;
};
