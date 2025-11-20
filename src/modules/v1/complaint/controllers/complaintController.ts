import { Request, Response } from 'express';
import * as complaintService from '../services/complaintService';
import { successResponse } from '../../../../utils/httpResponse';
import { createError } from '../../../../utils/createError';
import { getPublicFilePath } from '../../../../utils/common';
import path from 'path';
import fs from 'fs';
import {ComplaintModel} from "../../../../models/complaintModel";
import {buildDeadlineMetadata, calculateWorkingDays, filterFieldsByRole, hasFieldAccess, isValidTransition, mapAssignmentsToInvestigatingOfficers} from "../../../../utils/complaintHelpers";
import {ComplaintStatus, role as RoleEnum} from "../../../../constants/common";
import mongoose from "mongoose";
import {
    updateComplaintStatus,
    assignInvestigators as assignInvestigatorsService,
    markInvestigationAssignmentRead,
    getComplaintStats as getComplaintStatsService
} from "../services/complaintService";
import {generateComplaintPDF} from "../services/pdfDownload";
import { getSiteConfig } from "../../siteConfig/services/siteConfigService";
import {
    DEFAULT_INVESTIGATION_REQUIREMENTS,
    DEFAULT_CUSTOMER_COMMUNICATION_REQUIREMENTS,
    DEFAULT_COMPLAINT_CLOSURE_REQUIREMENTS,
    DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS,
} from "../../../../constants/formRequirements";
import {
    enforceCustomerCommunicationRequirements,
    enforceInvestigationRequirements,
    enforceComplaintClosureRequirements,
    enforceComplaintSubmissionRequirements,
} from "../../../../utils/formRequirements";
import { linkCapaToComplaint } from '../../capa/services/capaService';
import { sendTeamsNotification } from '../../../../utils/teamsNotifier';

const EDIT_FORBIDDEN_RESPONSE = {
    success: false,
    message: "You are not allowed to edit this complaint."
};

const normalizeUserId = (value: any): string | null => {
    if (!value) return null;

    if (typeof value === 'string') return value;

    const idCandidate = value?._id ?? value?.id ?? value;
    if (typeof idCandidate === 'string') return idCandidate;
    if (idCandidate && typeof idCandidate.toString === 'function') return idCandidate.toString();

    return null;
};

const canUserEditComplaint = (complaint: any, user: any) => {
    if (!complaint || complaint.status !== ComplaintStatus.SUBMITTED) return false;

    const createdBy = normalizeUserId((complaint as any).created_by ?? (complaint as any).createdBy);
    const userId = normalizeUserId(user?._id ?? user?.id ?? user);

    return Boolean(createdBy && userId && createdBy === userId);
};

const denyEditResponse = (res: Response) => res.status(403).json(EDIT_FORBIDDEN_RESPONSE);

const loadRequirementMaps = async () => {
    const config = await getSiteConfig();
    return {
        investigation: (config as any).investigationRequirements ?? DEFAULT_INVESTIGATION_REQUIREMENTS,
        customerCommunication: (config as any).customerCommunicationRequirements ?? DEFAULT_CUSTOMER_COMMUNICATION_REQUIREMENTS,
        closure: (config as any).complaintClosureRequirements ?? DEFAULT_COMPLAINT_CLOSURE_REQUIREMENTS,
    };
};

export const createComplaint = async (req: any, res: Response) => {
    const requestUserId = normalizeUserId(req.user?._id ?? req.user?.id);
    if (requestUserId && !req.body.created_by) {
        req.body.created_by = requestUserId;
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const response: any = await complaintService.createComplaint(req.body, {
            createdByUser: req.user,
            session,
        });

        await updateComplaintStatus({
            id: response?._id || response.id,
            newStatus: ComplaintStatus.SUBMITTED,
            comments: "Complaint created, waiting for investigation",
            user: req.user,
            session,
        });

        await session.commitTransaction();
        successResponse(res, "Complaint created successfully.", response);
    } catch (err) {
        await session.abortTransaction();
        throw err;
    } finally {
        session.endSession();
    }
}

export const listComplaint = async (req: Request, res: Response) => {
  const response = await complaintService.listComplaint(req.body);
  successResponse(res, "Complaint list fetched successfully.", response);
}

export const handleAttachmentUpload = (req: Request, res: Response) => {
  if (!req.file) throw createError("FILE_NOT_UPLOADED");

  successResponse(res, "Complaint attachment uploaded successfully.", {
    filename: req.file.filename,
    path: getPublicFilePath('complaint-attachments', req.file.filename)
  });
}

export const handleSignatureUpload = (req: Request, res: Response) => {
    if (!req.file) throw createError("FILE_NOT_UPLOADED");

    successResponse(res, "Signature uploaded successfully.", {
        filename: req.file.filename,
        path: getPublicFilePath('investigator-signatures', req.file.filename)
    });
}

export const deleteFile = (req: Request, res: Response) => {
    const { path: filePath } = req.query as { path: string };

    // Prevent directory traversal securely
    const normalizedPath = path.normalize(filePath);
    if (normalizedPath.includes('..')) {
        throw createError('INVALID_FILE_PATH');
    }

    const absolutePath = path.join(process.cwd(), normalizedPath);
    if (!fs.existsSync(absolutePath)) {
        throw createError('FILE_NOT_FOUND');
    }

    fs.unlinkSync(absolutePath);
    successResponse(res, "File deleted successfully.");
}

export const getComplaintAttachment = (req: Request, res: Response) => {
  const { path: filePath } = req.query as { path: string };

  // Prevent directory traversal securely
  const normalizedPath = path.normalize(filePath);
  if (normalizedPath.includes('..')) {
    throw createError('INVALID_FILE_PATH');
  }

  const absolutePath = path.join(process.cwd(), normalizedPath);
  if (!fs.existsSync(absolutePath)) {
    throw createError('FILE_NOT_FOUND');
  }

  res.sendFile(absolutePath);
}

export const getComplaint = async (req: any, res: Response) => {
  const { id } = req.params;
  console.log('getComplaint id', id);
  if (!id) throw createError("COMPLAINT_ID_REQUIRED");
  const complaint = await ComplaintModel.findById(id)
      .populate('status_history.changed_by', 'firstName lastName emailId role');
  if (!complaint) throw createError("COMPLAINT_NOT_FOUND");
  const deadlines = buildDeadlineMetadata(complaint);
  const filteredComplaint = filterFieldsByRole(req.user.role, complaint) as Record<string, any>;
  filteredComplaint.deadlines = deadlines;
  successResponse(res, "Complaint fetched successfully.", filteredComplaint);
}

export const downloadComplaintReport = async (req: any, res: Response) => {
    const { id } = req.params;
    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const complaint = await ComplaintModel.findById(id)
        .populate('status_history.changed_by', 'firstName lastName emailId role');

    if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

    const resolveStampPath = (envVariableName: string, defaultRelatives: string[]) => {
        const candidates: string[] = [];

        const envValue = process.env[envVariableName];
        if (envValue) {
            candidates.push(path.isAbsolute(envValue) ? envValue : path.resolve(process.cwd(), envValue));
        }

        for (const relative of defaultRelatives) {
            if (!relative) continue;
            candidates.push(path.resolve(process.cwd(), relative));
            candidates.push(path.resolve(__dirname, '../../../../', relative));
        }

        for (const candidate of candidates) {
            if (candidate && fs.existsSync(candidate)) {
                return candidate;
            }
        }

        return null;
    };

    const resolveLogoPath = () => {
        const candidates: string[] = [];

        const envPath = process.env.COMPLAINT_PDF_LOGO_PATH;
        if (envPath) {
            candidates.push(path.isAbsolute(envPath) ? envPath : path.resolve(process.cwd(), envPath));
        }

        const defaultRelative = 'public/logo/oom_logo_black.svg';
        candidates.push(path.resolve(process.cwd(), defaultRelative));
        candidates.push(path.resolve(__dirname, '../../../../', defaultRelative));

        for (const candidate of candidates) {
            if (candidate && fs.existsSync(candidate)) {
                return candidate;
            }
        }

        return null;
    };

    const logoPath = resolveLogoPath();
    const masterCopyPath = resolveStampPath('COMPLAINT_PDF_MASTER_COPY_PATH', [
        'public/logo/mastercopy  2.jpeg',
        'public/logo/mastercopy 2.jpeg',
        'public/logo/mastercopy.jpeg',
        'public/logo/mastercopy.jpg',
        'public/logo/mastercopy.png',
    ]);
    const controlledCopyPath = resolveStampPath('COMPLAINT_PDF_CONTROLLED_COPY_PATH', [
        'public/logo/Controlled copy stamp 1.jpg',
        'public/logo/controlled copy stamp 1.jpg',
        'public/logo/controlled copy stamp.jpg',
        'public/logo/controlled_copy_stamp.jpg',
        'public/logo/controlled_copy_stamp.png',
    ]);

    const baseFromEnv = process.env.PDF_ATTACHMENT_BASE_URL || process.env.PUBLIC_API_BASE_URL || process.env.API_BASE_URL;
    const normalizedBase = baseFromEnv?.replace(/\/$/, '');
    const attachmentBaseUrl = normalizedBase || `${req.protocol}://${req.get('host')}`;

    await generateComplaintPDF(complaint, res, {
        logoPath,
        attachmentBaseUrl,
        masterCopyPath,
        controlledCopyPath,
    });
};

// export const StatusUpdateComplaint = async (req: any, res: Response) => {
//     const { id } = req.params;
//     const { newStatus, comments } = req.body;
//
//     if (!id) throw createError("COMPLAINT_ID_REQUIRED");
//     const complaint:any = await ComplaintModel.findById(id);
//     if (!complaint) throw createError("COMPLAINT_NOT_FOUND");
//     // Validate transition
//     if (!isValidTransition(req.user.role[0], complaint.status, newStatus)) {
//         throw createError("INVALID_STATUS_TRANSITION");
//     }
//
//     // Update status and add to history
//     complaint.status = newStatus;
//
//     complaint.status_history.push({
//         status: newStatus,
//         changed_by: req.user._id,
//         comments
//     });
//
//     await complaint.save();
//     successResponse(res, "Complaint status updated successfully.", complaint);
// }
export const StatusUpdateComplaint = async (req: any, res: Response) => {
    console.log('StatusUpdateComplaint req.body', req.body);
    const { id } = req.params;
    const { newStatus, comments } = req.body;

    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const updatedComplaint = await updateComplaintStatus({
        id,
        newStatus,
        comments,
        user: req.user
    });

    successResponse(res, "Complaint status updated successfully.", updatedComplaint);
};

export const updateInvestigationSection = async (req: any, res: Response) => {
    console.log('req.user.role[0]', req.user.role[0]);

    if (!hasFieldAccess(req.user.role[0], 'investigation')) {
        // return res.status(403).json({ error: 'Access denied to investigation section' });
        throw createError("ACCESS_DENIED_TO_INVESTIGATION_SECTION");
    }

    const { id } = req.params;
    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const complaint = await ComplaintModel.findById(id);
    if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

    if (!canUserEditComplaint(complaint, req.user)) {
        return denyEditResponse(res);
    }

    if (complaint.investigation) {
        const { investigation } = await loadRequirementMaps();
        const updatePayload = Object.entries(req.body ?? {}).reduce<Record<string, any>>((acc, [key, value]) => {
            if (value !== undefined) {
                acc[key] = value;
            }
            return acc;
        }, {});

        const currentInvestigation = (complaint.investigation as any)?.toObject?.() ?? complaint.investigation;

        const mergedInvestigation = {
            ...currentInvestigation,
            ...updatePayload,
        } as Record<string, any>;
        console.log('mergedInvestigation', mergedInvestigation,mergedInvestigation.completion_details);

        console.log(!mergedInvestigation.completion_details,Object.keys(mergedInvestigation.completion_details).length === 0); 
        if (!mergedInvestigation.completion_details || Object.keys(mergedInvestigation.completion_details).length === 0) {
            console.log('Setting completion_details');
            const userFirstName = typeof req.user?.firstName === 'string' ? req.user.firstName : '';
            const userLastName = typeof req.user?.lastName === 'string' ? req.user.lastName : '';
            const name = `${userFirstName} ${userLastName}`.trim() || req.user?.emailId || req.user?._id?.toString?.() || 'System';

            const signaturePath = (req.user as any)?.signature?.path
                ?? (typeof (req.user as any)?.signature === 'string' ? (req.user as any).signature : '');

            mergedInvestigation.completion_details = {
                name,
                signature: signaturePath || 'N/A',
                date: new Date(),
            };
        }

        enforceInvestigationRequirements(mergedInvestigation, investigation);

        const capaNumberRaw = mergedInvestigation?.capa?.number;
        const normalizedCapaNumber =
            typeof capaNumberRaw === 'string'
                ? capaNumberRaw.trim()
                : capaNumberRaw !== undefined && capaNumberRaw !== null
                    ? String(capaNumberRaw).trim()
                    : '';

        if (mergedInvestigation?.capa) {
            if (normalizedCapaNumber.length) {
                mergedInvestigation.capa.number = normalizedCapaNumber;
            } else {
                delete mergedInvestigation.capa.number;
            }
        }

        const complaintIdStr = (complaint._id as any)?.toString?.() ?? String(complaint._id);

        await linkCapaToComplaint({
            complaintId: complaintIdStr,
            capaId: normalizedCapaNumber.length ? normalizedCapaNumber : null,
        });

        if (normalizedCapaNumber.length) {
            const complaintNumber = complaint?.complaint_number ?? 'N/A';
            try {
                await sendTeamsNotification(
                    "CAPA Linked to Complaint",
                    `Complaint ${complaintNumber} linked to CAPA ${normalizedCapaNumber}.`
                );
            } catch (err) {
                console.error("Teams notification failed:", err);
            }
        }

        const completionDate = mergedInvestigation?.completion_details?.date;
        const complaintInvestigation = complaint.investigation as Record<string, any> | undefined;
        const complaintReceivedInfo = complaint.received_info as Record<string, any> | undefined;
        const investigationBaseDate =
            (mergedInvestigation as Record<string, any>)?.investigation_date ??
            complaintInvestigation?.investigation_date ??
            complaintReceivedInfo?.received_date ??
            complaint.submission_date ??
            complaint.created_on;

        if (completionDate && investigationBaseDate) {
            const workingDays = calculateWorkingDays(investigationBaseDate, completionDate);
            if (workingDays > 20) {
                throw createError('INVESTIGATION_COMPLETION_DEADLINE_EXCEEDED');
            }
        }

        complaint.investigation = mergedInvestigation;

        await complaint.save();

// await notifyNewComplaint({
//     complaintNumber: complaint.number,
//     customerName: complaint.customerName,
//     issue: complaint.issue,
//   })

// await notifyComplaintAssignment({
//     complaintNumber: complaint.number,
//     component: complaint.component,
//     assignedUsers: users, // array of { name, email }
//   })

        successResponse(res, "Investigation section updated successfully.", complaint);
    } else {
        console.log('complaint.investigation', complaint.investigation);
        throw createError("INTERNAL_ERROR");
    }
}

export const updateRiskManagementSection = async (req: any, res: Response) => {

    if (!hasFieldAccess(req.user.role[0], 'risk_management')) {
        // return res.status(403).json({ error: 'Access denied to risk management section' });
        throw createError("ACCESS_DENIED_TO_INVESTIGATION_SECTION");
    }

    const { id } = req.params;
    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const complaint = await ComplaintModel.findById(id);
    if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

    if (!canUserEditComplaint(complaint, req.user)) {
        return denyEditResponse(res);
    }

    if (complaint.risk_management) {
        complaint.risk_management = { ...complaint.risk_management, ...req.body };
        await complaint.save();
        successResponse(res, "Risk management section updated successfully.", complaint);
    } else {
        throw createError("INTERNAL_ERROR");
    }
}

export const updateCustomerCommunicationSection = async (req: any, res: Response) => {

    if (!hasFieldAccess(req.user.role[0], 'customer_communication')) {
        // return res.status(403).json({ error: 'Access denied to customer communication section' });
        throw createError("ACCESS_DENIED_TO_INVESTIGATION_SECTION");
    }

    const { id } = req.params;
    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const complaint = await ComplaintModel.findById(id);
    if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

    if (!canUserEditComplaint(complaint, req.user)) {
        return denyEditResponse(res);
    }

    if (complaint.customer_communication) {
        const { customerCommunication } = await loadRequirementMaps();
        const { risk_management: riskPayload, ...communicationPayload } = req.body ?? {};
        const mergedCommunication = { ...complaint.customer_communication, ...communicationPayload };
        enforceCustomerCommunicationRequirements(mergedCommunication, customerCommunication);
        complaint.customer_communication = mergedCommunication;

        if (riskPayload !== undefined) {
            if (!hasFieldAccess(req.user.role[0], 'risk_management')) {
                throw createError("ACCESS_DENIED_TO_INVESTIGATION_SECTION");
            }

            const normalizedRisk = {
                update_required: Boolean(riskPayload?.update_required),
                details: riskPayload?.update_required
                    ? String(riskPayload?.details ?? '').trim() || undefined
                    : undefined,
            };

            const existingRisk = complaint.risk_management ?? {};
            const updatedRisk: any = {
                ...existingRisk,
                update_required: normalizedRisk.update_required,
            };

            if (normalizedRisk.update_required) {
                if (normalizedRisk.details) {
                    updatedRisk.details = normalizedRisk.details;
                } else {
                    delete updatedRisk.details;
                }
            } else {
                delete updatedRisk.details;
            }

            complaint.risk_management = updatedRisk;
        }

        await complaint.save();
        successResponse(res, "Customer communication section updated successfully.", complaint);
    } else {
        throw createError("INTERNAL_ERROR");
    }
}

export const assignInvestigationOfficers = async (req: any, res: Response) => {
    const { id } = req.params;
    const { assignees } = req.body as { assignees: { userId: string; note?: string }[] };

    if (!id) throw createError("COMPLAINT_ID_REQUIRED");
    if (!assignees || !Array.isArray(assignees) || !assignees.length) {
        throw createError("INVESTIGATION_ASSIGNEES_REQUIRED");
    }

    const assignRoles = new Set(['qa', 'super-admin', 'support']);
    const rawRoles = Array.isArray(req.user?.role)
        ? req.user.role
        : req.user?.role
            ? [req.user.role]
            : [];
    const normalizedRoles = rawRoles.map((role: string) => String(role).toLowerCase());

    const canAssign = normalizedRoles.some((role: string) => assignRoles.has(role));
    if (!canAssign) {
        throw createError('ACCESS_DENIED_TO_INVESTIGATION_SECTION');
    }

    const complaint = await assignInvestigatorsService({
        id,
        assignees,
        assignedBy: req.user
    });

    successResponse(res, "Investigation officers assigned successfully.", complaint);
};

export const markInvestigationAssignmentAsRead = async (req: any, res: Response) => {
    const { id } = req.params;

    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const complaint = await markInvestigationAssignmentRead({
        id,
        userId: req.user?._id?.toString?.() ?? req.user?._id ?? req.user?.id ?? ''
    });

    successResponse(res, "Investigation assignment read receipt updated.", complaint);
};

export const getComplaintStats = async (req: any, res: Response) => {
    const roles = Array.isArray(req.user?.role)
        ? req.user.role
        : req.user?.role
            ? [req.user.role]
            : [];

    if (!roles.length) {
        throw createError('UNAUTHORIZED');
    }

    const stats = await getComplaintStatsService();
    successResponse(res, "Complaint stats fetched successfully.", stats);
};

export const updateComplaintDetails = async (req: any, res: Response) => {
    const { id } = req.params;
    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const complaint: any = await ComplaintModel.findById(id);
    if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

    if (!canUserEditComplaint(complaint, req.user)) {
        return denyEditResponse(res);
    }

    const updatableFields: string[] = [
        'customer',
        'product_details',
        'complaint_type',
        'issue_details',
        'customer_impact',
        'previous_contact',
        'customer_actions',
        'preferred_resolution_method',
        'replacement_details',
        'attachments',
        'config'
    ];

    const updates: Record<string, any> = {};
    updatableFields.forEach((field) => {
        const value = (req.body as any)?.[field];
        if (value !== undefined) {
            updates[field] = value;
        }
    });

    const config = await getSiteConfig();
    const requirements = (config as any).complaintSubmissionRequirements ?? DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS;

    const mergedPayload = {
        ...complaint.toObject(),
        ...updates,
        customer: { ...(complaint as any).customer?.toObject?.() ?? complaint.customer ?? {}, ...(updates.customer ?? {}) },
        product_details: { ...(complaint as any).product_details?.toObject?.() ?? complaint.product_details ?? {}, ...(updates.product_details ?? {}) },
        complaint_type: { ...(complaint as any).complaint_type?.toObject?.() ?? complaint.complaint_type ?? {}, ...(updates.complaint_type ?? {}) },
        issue_details: { ...(complaint as any).issue_details?.toObject?.() ?? complaint.issue_details ?? {}, ...(updates.issue_details ?? {}) },
        previous_contact: { ...(complaint as any).previous_contact?.toObject?.() ?? complaint.previous_contact ?? {}, ...(updates.previous_contact ?? {}) },
        customer_actions: { ...(complaint as any).customer_actions?.toObject?.() ?? complaint.customer_actions ?? {}, ...(updates.customer_actions ?? {}) },
        preferred_resolution_method: {
            ...(complaint as any).preferred_resolution_method?.toObject?.() ?? complaint.preferred_resolution_method ?? {},
            ...(updates.preferred_resolution_method ?? {})
        },
        replacement_details: { ...(complaint as any).replacement_details?.toObject?.() ?? complaint.replacement_details ?? {}, ...(updates.replacement_details ?? {}) },
        attachments: updates.attachments ?? complaint.attachments ?? [],
    };

    enforceComplaintSubmissionRequirements(mergedPayload, requirements);

    if (updates.customer) {
        complaint.customer = {
            ...(complaint.customer ?? {}),
            ...updates.customer
        };
    }

    if (updates.product_details) {
        complaint.product_details = {
            ...(complaint.product_details ?? {}),
            ...updates.product_details
        };
    }

    if (updates.complaint_type) {
        complaint.complaint_type = {
            ...(complaint.complaint_type ?? {}),
            ...updates.complaint_type
        };
    }

    if (updates.issue_details) {
        complaint.issue_details = {
            ...(complaint.issue_details ?? {}),
            ...updates.issue_details
        };
    }

    if (updates.customer_impact !== undefined) {
        complaint.customer_impact = updates.customer_impact;
    }

    if (updates.previous_contact) {
        complaint.previous_contact = {
            ...(complaint.previous_contact ?? {}),
            ...updates.previous_contact
        };
    }

    if (updates.customer_actions) {
        complaint.customer_actions = {
            ...(complaint.customer_actions ?? {}),
            ...updates.customer_actions
        };
    }

    if (updates.preferred_resolution_method) {
        complaint.preferred_resolution_method = {
            ...(complaint.preferred_resolution_method ?? {}),
            ...updates.preferred_resolution_method
        };
    }

    if (updates.replacement_details) {
        complaint.replacement_details = {
            ...(complaint.replacement_details ?? {}),
            ...updates.replacement_details
        };
    }

    if ('attachments' in updates) {
        complaint.attachments = updates.attachments;
    }

    if (updates.config) {
        complaint.config = { ...(complaint.config ?? {}), ...updates.config };
    }

    complaint.updated_on = new Date();
    complaint.updated_by = req.user?._id ?? req.user?.id ?? req.user;

    await complaint.save();
    successResponse(res, "Complaint updated successfully.", complaint);
};

export const deleteComplaint = async (req: any, res: Response) => {
    const { id } = req.params;
    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const roles = Array.isArray(req.user?.role)
        ? req.user.role
        : req.user?.role
            ? [req.user.role]
            : [];

    const isSuperAdmin = roles.some((currentRole: string) => String(currentRole).toLowerCase() === RoleEnum.super_admin);
    if (!isSuperAdmin) {
        return res.status(403).json({
            success: false,
            message: "You are not allowed to delete this complaint."
        });
    }

    const complaint = await ComplaintModel.findById(id);
    if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

    complaint.archived_on = new Date();
    complaint.archived_by = req.user?._id ?? req.user?.id ?? req.user;

    await complaint.save();

    successResponse(res, "Complaint deleted successfully.");
};

export const updateClosureSection = async (req: any, res: Response) => {
    if (!hasFieldAccess(req.user.role[0], 'closure')) {
        // return res.status(403).json({ error: 'Access denied to closure section' });
        throw createError("ACCESS_DENIED_TO_INVESTIGATION_SECTION");
    }

    const { id } = req.params;
    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const complaint = await ComplaintModel.findById(id);
    if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

    if (!canUserEditComplaint(complaint, req.user)) {
        return denyEditResponse(res);
    }

    if (complaint.closure) {
        const { closure } = await loadRequirementMaps();
        const currentClosure = (complaint.closure as any)?.toObject?.() ?? complaint.closure ?? {};
        const mergedClosure = {
            ...currentClosure,
            ...req.body,
        } as Record<string, any>;

        const investigationSection = (complaint.investigation ?? {}) as Record<string, any>;

        const assignmentReviewers = Array.isArray(investigationSection.assignments)
            ? investigationSection.assignments
            : [];
        const fallbackReviewers = Array.isArray(investigationSection.investigating_officers)
            ? investigationSection.investigating_officers
            : [];

        const mappedReviewers = mapAssignmentsToInvestigatingOfficers(assignmentReviewers, fallbackReviewers)
            .map((officer: any, index: number) => ({
                sr_no: officer?.sr_no ?? index + 1,
                name: officer?.name ?? '',
                designation: officer?.designation ?? 'Investigation Officer',
                signature: officer?.signature ?? '',
            }))
            .filter((officer: any) => typeof officer.name === 'string' && officer.name.trim().length > 0);

        mergedClosure.reviewed_by = mappedReviewers.length > 0 ? mappedReviewers : [];

        const userFirstName = typeof req.user?.firstName === 'string' ? req.user.firstName : '';
        const userLastName = typeof req.user?.lastName === 'string' ? req.user.lastName : '';
        const qaHeadName = `${userFirstName} ${userLastName}`.trim()
            || req.user?.emailId
            || mergedClosure?.approved_by?.qa_head_name
            || 'QA Head';

        const qaSignaturePath = ((req.user as any)?.signature && typeof (req.user as any).signature?.path === 'string'
            ? (req.user as any).signature.path
            : mergedClosure?.approved_by?.signature) || '';

        const approvalDate = new Date();

        mergedClosure.approved_by = {
            qa_head_name: qaHeadName,
            signature: qaSignaturePath,
            date: approvalDate,
        };

        enforceComplaintClosureRequirements(mergedClosure, closure);

        const closureReceivedInfo = complaint.received_info as Record<string, any> | undefined;
        const closureBaseDate =
            closureReceivedInfo?.received_date ??
            complaint.submission_date ??
            complaint.created_on;

        if (mergedClosure.approved_by?.date && closureBaseDate) {
            const workingDays = calculateWorkingDays(closureBaseDate, mergedClosure.approved_by.date);
            if (workingDays > 30) {
                throw createError('COMPLAINT_CLOSURE_DEADLINE_EXCEEDED');
            }
        }

        complaint.closure = mergedClosure;
        await complaint.save();
        // const updatedComplaint = await updateComplaintStatus({ update status to closed
        //     id,
        //     newStatus,
        //     comments,
        //     user: req.user
        // });
        successResponse(res, "Closure section updated successfully.", complaint);
    } else {
        throw createError("INTERNAL_ERROR");
    }
}

export const updateReceivedInfoSection = async (req: any, res: Response) => {
    if (!hasFieldAccess(req.user.role[0], 'received_info')) {
        throw createError("ACCESS_DENIED_TO_INVESTIGATION_SECTION");
    }

    const { id } = req.params;
    if (!id) throw createError("COMPLAINT_ID_REQUIRED");

    const complaint: any = await ComplaintModel.findById(id);
    if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

    if (!canUserEditComplaint(complaint, req.user)) {
        return denyEditResponse(res);
    }

    if (complaint.received_info?.receiver_name && complaint.received_info?.receiver_role && complaint.received_info?.received_date) {
        throw createError("RECEIVED_INFO_ALREADY_EXISTS");
    }

    complaint.received_info = { ...complaint.received_info, ...req.body };
    await complaint.save();

    // Update status to under_investigation
    await updateComplaintStatus({
        id,
        newStatus: ComplaintStatus.UNDER_INVESTIGATION,
        comments: "Received info completed, moving to investigation stage",
        user: req.user
    });

    successResponse(res, "Received info section updated successfully.", complaint);
};
