import { Request, Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import { createError } from '../../../../utils/createError';
import { updateSiteConfig, getSiteConfig } from '../services/siteConfigService';
import { role } from '../../../../constants/common';
import {
    DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS,
    DEFAULT_INVESTIGATION_REQUIREMENTS,
    DEFAULT_CUSTOMER_COMMUNICATION_REQUIREMENTS,
    DEFAULT_COMPLAINT_CLOSURE_REQUIREMENTS,
} from '../../../../constants/formRequirements';

const isSuperAdmin = (roles?: string[]) => Array.isArray(roles) && roles.includes(role.super_admin);

const buildUpdaterName = (user: any) => {
    if (!user) return undefined;
    const parts = [user.firstName, user.lastName].filter(Boolean);
    return parts.length ? parts.join(' ') : user.emailId;
};

export const getPublicConfig = async (_req: Request, res: Response) => {
    const config = await getSiteConfig();
    successResponse(res, 'Site configuration fetched successfully.', {
        loginMode: config?.loginMode ?? 'OTP',
        updatedAt: config?.updatedAt ?? null,
        socketServiceEnabled: Boolean(config?.socketServiceEnabled),
        complaintSubmissionRequirements: config?.complaintSubmissionRequirements ?? DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS,
        investigationRequirements: config?.investigationRequirements ?? DEFAULT_INVESTIGATION_REQUIREMENTS,
        customerCommunicationRequirements: config?.customerCommunicationRequirements ?? DEFAULT_CUSTOMER_COMMUNICATION_REQUIREMENTS,
        complaintClosureRequirements: config?.complaintClosureRequirements ?? DEFAULT_COMPLAINT_CLOSURE_REQUIREMENTS,
    });
};

export const getPrivateConfig = async (req: any, res: Response) => {
    if (!isSuperAdmin(req.user?.role)) {
        throw createError('UNAUTHORIZED');
    }
    const config = await getSiteConfig();
    successResponse(res, 'Site configuration fetched successfully.', config);
};

export const updateConfig = async (req: any, res: Response) => {
    if (!isSuperAdmin(req.user?.role)) {
        throw createError('UNAUTHORIZED');
    }

    const config = await updateSiteConfig(req.body, {
        id: req.user?._id?.toString?.() ?? req.user?.id,
        name: buildUpdaterName(req.user),
    });

    successResponse(res, 'Site configuration updated successfully.', config);
};
