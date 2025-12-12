import { ComplaintModel } from "../../../../models/complaintModel";
import NotificationModel from "../../../../models/notificationModel";
import UserModel from "../../../../models/userModal";
import {createError} from "../../../../utils/createError";
import {
  INVESTIGATION_USER_PROJECTION,
  applyInvestigationOfficerDetails,
  buildDeadlineMetadata,
  buildUserDisplayName,
  formatDesignation,
  getInvestigationPopulateConfig,
  isValidTransition,
  resolveComplaintClinicName,
  resolveComplaintCustomerName,
  resolveComplaintIssueSummary,
  resolveComplaintProductSummary,
  resolveComplaintUserName
} from "../../../../utils/complaintHelpers";
import {ComplaintStatus, ComplaintStatusType} from "../../../../constants/common";
import { getSiteConfig } from "../../siteConfig/services/siteConfigService";
import { DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS } from "../../../../constants/formRequirements";
import { enforceComplaintSubmissionRequirements } from "../../../../utils/formRequirements";
import { emitComplaintEvent, emitNotificationEvent } from "../../../../socket/socketManager";
import { sendTeamsNotification } from "../../../../utils/teamsNotifier";
import { buildPaginationComponents } from "../../../../models/plugins/paginate";
import config from "../../../../utils/config";
import { ClientSession } from "mongoose";
import { getMrnPattern } from "../../../../services/mrnPatternService";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildComplaintLink = (complaintId?: string | null) => {
  if (!complaintId) return null;
  const baseUrl = config.app.publicBaseUrl?.replace(/\/+$/, '') ?? '';
  if (!baseUrl) return null;
  return `${baseUrl}/dashboard/complaints/${complaintId}`;
};

const resolveComplaintId = (complaint: any): string | undefined => {
  const rawId = complaint?._id ?? complaint?.id;
  if (typeof rawId === 'string') {
    return rawId;
  }
  if (rawId && typeof rawId.toString === 'function') {
    return rawId.toString();
  }
  return undefined;
};

export const createComplaint = async (
  data: any,
  options?: { createdByUser?: any; session?: ClientSession | null }
) => {
  const config = await getSiteConfig();
  const requirements = (config as any).complaintSubmissionRequirements ?? DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS;
  enforceComplaintSubmissionRequirements(data, requirements);
  const createdById =
    options?.createdByUser?._id ??
    options?.createdByUser?.id ??
    data?.created_by ??
    data?.createdBy ??
    data?.createdByUser;

  if (createdById && !data.created_by) {
    data.created_by = createdById;
  }

  if (!data.complaint_number) {
    data.complaint_number = await getMrnPattern('complaint', options?.session ?? null);
  }

  const complaintDocs = await ComplaintModel.create([data], { session: options?.session ?? undefined });
  const complaint = Array.isArray(complaintDocs) ? complaintDocs[0] : complaintDocs;
  const complaintId = resolveComplaintId(complaint);
  if (complaintId) {
    emitComplaintEvent('complaint:created', {
      complaintId,
    });
  }
  const complaintNumber = complaint?.complaint_number ?? 'N/A';
  const complaintLink = buildComplaintLink(complaintId);
  const createdByUser =
    options?.createdByUser ??
    data?.created_by ??
    data?.createdBy ??
    data?.createdByUser;
  const createdByUserName = resolveComplaintUserName(createdByUser);
  const clinicName = resolveComplaintClinicName(complaint);
  const customerName = resolveComplaintCustomerName(complaint);
  const productSummary = resolveComplaintProductSummary(complaint);
  const issueSummary = resolveComplaintIssueSummary(complaint);

  const creationLines = [
    `Complaint ${complaintNumber} created by ${createdByUserName}.`,
    `Clinic: ${clinicName}`,
    `Customer: ${customerName}`,
    `Product: ${productSummary}`,
    `Issue: ${issueSummary}`
  ];

  if (complaintLink) {
    creationLines.push(`View in QMS: ${complaintLink}`);
  }

  const creationMessage = creationLines.join('\n');

  try {
    await sendTeamsNotification(
      "New Complaint Created",
      creationMessage
    );
  } catch (err) {
    console.error("Teams notification failed:", err);
  }

  return complaint;
}

const shouldApplyDeadlineFilter = (data: any) => (
  typeof data?.deadline_stage === 'string' && typeof data?.deadline_status === 'string'
);

const filterByDeadlines = async (args: {
  data: any;
  condition: Record<string, any>;
}) => {
  const { data, condition } = args;
  const stage = data.deadline_stage === 'closure' ? 'closure' : 'investigation';
  const status = data.deadline_status;
  const components = buildPaginationComponents(ComplaintModel, data, condition);
  const { filtersObj, sortField, sortOrder, skip, limit } = components;

  const docs = await ComplaintModel.find(filtersObj)
    .sort({ [sortField]: sortOrder });

  const filtered = docs.filter((doc: any) => {
    const deadlines = buildDeadlineMetadata(doc);
    const summary = deadlines?.[stage];
    if (!summary || !summary.startDate) return false;
    if (status === 'overdue') return summary.status === 'overdue';
    if (status === 'due_soon') return summary.status === 'due_soon';
    if (status === 'on_track') return summary.status === 'on_track';
    if (status === 'not_started') return summary.status === 'not_started';
    return false;
  });

  const total = filtered.length;
  const sliceStart = skip;
  const sliceEnd = skip + limit;
  const paginated = filtered.slice(sliceStart, sliceEnd).map((doc: any) => {
    const plain = typeof doc?.toObject === 'function'
      ? doc.toObject({ virtuals: true })
      : doc;
    plain.deadlines = buildDeadlineMetadata(doc);
    return plain;
  });

  return {
    count: total,
    list: paginated,
  };
};

export const listComplaint = async (data: any = {}) => {
  if (!data.sort_by) data.sort_by = 'updated_on';
  const condition: Record<string, any> = { archived_on: null };
  const unassignedInvestigation = Boolean(data.unassigned_investigation);

  if (data.assigned_to) {
    condition.assigned_to = data.assigned_to;
  }

  if (data.assignee_read === 'unread') {
    condition.assignee_read_at = null;
  }

  if (data.status) {
    condition.status = data.status;
  }

  if (unassignedInvestigation) {
    condition.status = ComplaintStatus.UNDER_INVESTIGATION;
    condition.$or = [
      { 'investigation.assignments': { $exists: false } },
      { 'investigation.assignments': { $size: 0 } },
    ];
  }

  if (data.investigator_user) {
    const assignmentMatch: Record<string, any> = { user: data.investigator_user };
    if (data.investigator_read === 'unread') {
      assignmentMatch.read_at = { $exists: false };
    }
    condition['investigation.assignments'] = { $elemMatch: assignmentMatch };
  }

  if (shouldApplyDeadlineFilter(data)) {
    const result = await filterByDeadlines({ data, condition });
    return result;
  }

  const result = await (ComplaintModel as any).paginate(data, condition);

  if (data.include_deadlines) {
    result.list = result.list.map((doc: any) => {
      const plain = typeof doc?.toObject === 'function'
        ? doc.toObject({ virtuals: true })
        : doc;
      return {
        ...plain,
        deadlines: buildDeadlineMetadata(doc),
      };
    });
  }

  return result;
}

export const getComplaintsForExport = async () => {
  return ComplaintModel.find({ archived_on: null })
    .populate('assigned_to', INVESTIGATION_USER_PROJECTION)
    .sort({ created_on: -1 })
    .lean({ getters: true });
};

// complaint.service.ts
export const updateComplaintStatus = async ({
                                              id,
                                              newStatus,
                                              comments,
                                              user,
                                              session
                                            }: {
  id: string;
  newStatus: ComplaintStatusType;
  comments?: string;
  user: any;
  session?: ClientSession | null;
}) => {
  const query = ComplaintModel.findById(id);
  if (session) {
    query.session(session);
  }
  const complaint: any = await query;
  if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

  const previousStatus = complaint.status;

  if (!isValidTransition(user.role[0], complaint.status, newStatus)) {
    throw createError("INVALID_STATUS_TRANSITION");
  }

  if (newStatus === ComplaintStatus.RESOLVED) {
    const assignments = complaint.investigation?.assignments ?? [];
    const activeAssignments = assignments.filter(
      (assignment: any) => assignment?.status !== 'declined'
    );

    if (activeAssignments.length === 0) {
      throw createError('INVESTIGATION_ASSIGNMENTS_REQUIRED');
    }

    const pendingAcknowledgements = activeAssignments.filter((assignment: any) => !assignment?.read_at);

    if (pendingAcknowledgements.length > 0) {
      throw createError('INVESTIGATION_ASSIGNMENTS_PENDING');
    }
  }

  complaint.status = newStatus;
  complaint.status_history.push({
    status: newStatus,
    changed_by: user._id,
    comments
  });

  await complaint.save({ session: session ?? undefined });
  await complaint.populate('status_history.changed_by', 'firstName lastName emailId role');

  const complaintNumber = complaint?.complaint_number ?? 'N/A';
  const complaintId = resolveComplaintId(complaint);
  const complaintLink = buildComplaintLink(complaintId);
  const updatedByUserName = buildUserDisplayName(user) || user?.emailId || 'System';
  const clinicName = resolveComplaintClinicName(complaint);
  const customerName = resolveComplaintCustomerName(complaint);
  const productSummary = resolveComplaintProductSummary(complaint);
  const issueSummary = resolveComplaintIssueSummary(complaint);

  const statusLines = [
    `Complaint ${complaintNumber} changed status from ${previousStatus} to ${newStatus}.`,
    `Updated by ${updatedByUserName}.`,
    `Clinic: ${clinicName}`,
    `Customer: ${customerName}`,
    `Product: ${productSummary}`,
    `Issue: ${issueSummary}`
  ];

  if (complaintLink) {
    statusLines.push(`View in QMS: ${complaintLink}`);
  }

  const statusMessage = statusLines.join('\n');

  try {
    await sendTeamsNotification(
      "Complaint Status Updated",
      statusMessage
    );
  } catch (err) {
    console.error("Teams notification failed:", err);
  }

  const complaintIdForEvent = resolveComplaintId(complaint);
  if (complaintIdForEvent) {
    emitComplaintEvent('complaint:updated', {
      complaintId: complaintIdForEvent,
      status: complaint.status,
    });
  }

  return complaint;
};

export const assignInvestigators = async ({
  id,
  assignees,
  assignedBy,
  session,
}: {
  id: string;
  assignees: { userId: string; note?: string }[];
  assignedBy: any;
  session?: ClientSession | null;
}) => {
  const query = ComplaintModel.findById(id);
  if (session) {
    query.session(session);
  }
  const complaint: any = await query;
  if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

  if (!complaint.investigation) {
    complaint.investigation = {};
  }

  const uniqueAssigneesMap = new Map<string, { userId: string; note?: string }>();
  assignees.forEach(({ userId, note }) => {
    if (userId) {
      uniqueAssigneesMap.set(userId, { userId, note });
    }
  });
  const uniqueAssignees = Array.from(uniqueAssigneesMap.values());

  const now = new Date();
  complaint.investigation.assignments = complaint.investigation.assignments || [];

  uniqueAssignees.forEach(({ userId, note }) => {
    const existing = complaint.investigation.assignments.find(
      (assignment: any) => assignment.user?.toString() === userId
    );

    if (existing) {
      existing.assigned_at = now;
      existing.assigned_by = assignedBy?._id ?? assignedBy;
      existing.read_at = undefined;
      existing.accepted_at = undefined;
      existing.status = 'pending';
      existing.note = note;
    } else {
      complaint.investigation.assignments.push({
        user: userId,
        assigned_by: assignedBy?._id ?? assignedBy,
        assigned_at: now,
        note
      });
    }
  });

  const userIds = uniqueAssignees.map(({ userId }) => userId);
  const users = userIds.length
    ? await UserModel.find({ _id: { $in: userIds } })
    : [];

  const investigatorDetails = uniqueAssignees.map(({ userId }, index) => {
    const userDoc = users.find((doc: any) => doc._id?.toString?.() === userId);
    const name = userDoc ? buildUserDisplayName(userDoc) : userId;
    const designation = userDoc ? formatDesignation(userDoc) : 'Investigation Officer';
    const signaturePath = userDoc?.signature?.path ?? '';

    return {
      sr_no: index + 1,
      user: userId,
      name,
      designation,
      signature: signaturePath,
    };
  });

  if (investigatorDetails.length > 0) {
    complaint.investigation.investigating_officers = investigatorDetails;
    complaint.markModified('investigation.investigating_officers');
  }

  await complaint.save({ session: session ?? undefined });

  await complaint.populate(getInvestigationPopulateConfig());
  applyInvestigationOfficerDetails(complaint);

  if (uniqueAssignees.length) {
    const notifications = await NotificationModel.insertMany(
      uniqueAssignees.map(({ userId, note }) => ({
        user: userId,
        type: 'INVESTIGATION_ASSIGNED',
        complaint: complaint._id,
        payload: {
          complaint_number: complaint.complaint_number,
          note
        },
        metadata: {
          created_by: assignedBy?._id ?? assignedBy
        }
      })),
      { ordered: false, session: session ?? undefined }
    );

    notifications.forEach((notificationDoc) => {
      const userId = notificationDoc.user?.toString?.();
      if (userId) {
        emitNotificationEvent(userId, {
          notificationId: notificationDoc._id.toString(),
        });
      }
    });
  }

  const complaintId = resolveComplaintId(complaint);
  if (complaintId) {
    emitComplaintEvent('complaint:updated', {
      complaintId,
    });
  }

  return complaint;
};

export const markInvestigationAssignmentRead = async ({
  id,
  userId,
  session
}: {
  id: string;
  userId: string;
  session?: ClientSession | null;
}) => {
  const query = ComplaintModel.findById(id);
  if (session) {
    query.session(session);
  }
  const complaint: any = await query;
  if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

  const assignments = complaint.investigation?.assignments || [];
  const assignment = assignments.find((item: any) => item.user?.toString() === userId);
  if (!assignment) {
    throw createError('INVESTIGATION_ASSIGNMENT_NOT_FOUND');
  }

  assignment.read_at = new Date();
  await complaint.save({ session: session ?? undefined });

  await complaint.populate(getInvestigationPopulateConfig());
  applyInvestigationOfficerDetails(complaint);

  await NotificationModel.updateMany(
    {
      user: userId,
      complaint: complaint._id,
      type: 'INVESTIGATION_ASSIGNED',
      read_at: { $exists: false }
    },
    { read_at: new Date() },
    { session: session ?? undefined }
  );

  return complaint;
};

export const getComplaintStats = async () => {
  const [aggregated] = await ComplaintModel.aggregate([
    {
      $facet: {
        statusCounts: [
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 }
            }
          }
        ],
        assignmentCounts: [
          {
            $group: {
              _id: {
                $cond: [
                  {
                    $gt: [
                      {
                        $size: {
                          $filter: {
                            input: { $ifNull: ['$investigation.assignments', []] },
                            as: 'assignment',
                            cond: { $ne: ['$$assignment.user', null] }
                          }
                        }
                      },
                      0
                    ]
                  },
                  'assigned',
                  'unassigned'
                ]
              },
              count: { $sum: 1 }
            }
          }
        ],
        topAssignees: [
          {
            $project: {
              assignments: {
                $filter: {
                  input: { $ifNull: ['$investigation.assignments', []] },
                  as: 'assignment',
                  cond: { $ne: ['$$assignment.user', null] }
                }
              }
            }
          },
          { $unwind: '$assignments' },
          {
            $group: {
              _id: '$assignments.user',
              count: { $sum: 1 }
            }
          },
          { $sort: { count: -1 } },
          { $limit: 5 }
        ],
        recentComplaints: [
          { $sort: { created_on: -1, created_at: -1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 1,
              complaint_number: 1,
              status: 1,
              assigned_to: 1,
              created_on: 1,
              created_at: 1,
              customer: {
                name: '$customer.name',
                company: '$customer.company'
              }
            }
          }
        ]
      }
    }
  ]);

  const statusCounts = (aggregated?.statusCounts || []).reduce((acc: Record<string, number>, item: any) => {
    if (!item?._id) return acc;
    acc[item._id] = item.count;
    return acc;
  }, {} as Record<string, number>);

  const assignmentSummary = (aggregated?.assignmentCounts || []).reduce(
    (acc: Record<'assigned' | 'unassigned', number>, item: any) => {
      if (item?._id === 'assigned') acc.assigned = item.count;
      if (item?._id === 'unassigned') acc.unassigned = item.count;
      return acc;
    },
    { assigned: 0, unassigned: 0 }
  );

  const totalComplaints = Object.values(statusCounts).reduce<number>(
    (sum, value) => sum + Number(value ?? 0),
    0
  );

  const topAssigneesRaw = aggregated?.topAssignees || [];
  const topAssigneeIds = topAssigneesRaw.map((item: any) => item?._id).filter(Boolean);

  const assigneeDetails = topAssigneeIds.length
    ? await UserModel.find({ _id: { $in: topAssigneeIds } })
        .select('firstName lastName emailId role')
        .lean({ getters: true })
    : [];

  const assigneeMap = new Map<string, any>(
    assigneeDetails.map((user: any) => [user._id?.toString(), user])
  );

  const topAssignees = topAssigneesRaw.map((item: any) => ({
    count: item.count,
    user: assigneeMap.get(item._id?.toString()) ?? null
  }));

  const activeStatuses = [
    ComplaintStatus.SUBMITTED,
    ComplaintStatus.UNDER_INVESTIGATION,
    ComplaintStatus.RESOLVED,
  ];

  const activeComplaints = await ComplaintModel.find({
    archived_on: null,
    status: { $in: activeStatuses },
  })
    .select([
      '_id',
      'complaint_number',
      'status',
      'received_info',
      'submission_date',
      'created_on',
      'investigation',
      'assigned_to',
    ])
    .limit(500)
    .lean();

  const timelineSummary = {
    investigation: {
      overdue: 0,
      dueSoon: 0,
      onTrack: 0,
    },
    closure: {
      overdue: 0,
      dueSoon: 0,
      onTrack: 0,
    },
  };

  type TimelineAlert = {
    _id: string;
    complaint_number?: string;
    status: ComplaintStatus;
    stage: 'investigation' | 'closure';
    dueDate: string | null;
    overdueBy?: number | null;
    remainingDays?: number | null;
  };

  const overdueAlerts: TimelineAlert[] = [];
  const dueSoonAlerts: TimelineAlert[] = [];

  activeComplaints.forEach((complaint: any) => {
    const deadlines = buildDeadlineMetadata(complaint);
    (['investigation', 'closure'] as const).forEach((stage) => {
      const summary = deadlines?.[stage];
      if (!summary || !summary.startDate) return;
      const entry: TimelineAlert = {
        _id: complaint._id?.toString?.() ?? '',
        complaint_number: complaint.complaint_number,
        status: complaint.status,
        stage,
        dueDate: summary.dueDate,
        overdueBy: summary.overdueBy,
        remainingDays: summary.workingDaysRemaining,
      };

      if (summary.status === 'overdue') {
        timelineSummary[stage].overdue += 1;
        if (overdueAlerts.length < 8) {
          overdueAlerts.push(entry);
        }
      } else if (summary.status === 'due_soon') {
        timelineSummary[stage].dueSoon += 1;
        if (dueSoonAlerts.length < 8) {
          dueSoonAlerts.push(entry);
        }
      } else {
        timelineSummary[stage].onTrack += 1;
      }
    });
  });

  return {
    total: totalComplaints,
    statusCounts,
    assignmentSummary,
    topAssignees,
    recentComplaints: aggregated?.recentComplaints || [],
    timelineSummary,
    timelineAlerts: {
      overdue: overdueAlerts,
      dueSoon: dueSoonAlerts,
    },
  };
};

export const getComplaintSerialStats = async (serialNumber: string) => {
  const normalizedSerial = typeof serialNumber === 'string' ? serialNumber.trim() : '';
  if (!normalizedSerial) {
    throw createError('INVALID_INPUT', 'Serial number is required.');
  }

  // Use case-insensitive contains match so existing serials with prefix/suffix differences still match.
  const regex = new RegExp(escapeRegex(normalizedSerial), 'i');

  const [aggregated] = await ComplaintModel.aggregate([
    {
      $match: {
        archived_on: null,
        $or: [
          { 'product_details.serial_number': { $regex: regex } },
          { 'replacement_details.serial_number': { $regex: regex } },
        ],
      },
    },
    {
      $facet: {
        totals: [{ $count: 'count' }],
        statusCounts: [
          {
            $group: {
              _id: '$status',
              count: { $sum: 1 },
            },
          },
        ],
        issueCounts: [
          {
            $group: {
              _id: { $ifNull: ['$complaint_type.name', 'Unspecified'] },
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
        ],
        recent: [
          { $sort: { created_on: -1, created_at: -1 } },
          { $limit: 20 },
          {
            $project: {
              _id: 1,
              complaint_number: 1,
              status: 1,
              created_on: 1,
              submission_date: 1,
              product_serial: '$product_details.serial_number',
              replacement_serial: '$replacement_details.serial_number',
              product_model: '$product_details.model',
              complaint_type: '$complaint_type.name',
              issue: '$issue_details.description',
            },
          },
        ],
      },
    },
  ]);

  const total =
    (aggregated?.totals?.[0]?.count as number | undefined) ?? 0;

  const statusCounts = (aggregated?.statusCounts || []).reduce(
    (acc: Record<string, number>, entry: any) => {
      if (entry?._id) {
        acc[entry._id] = entry.count ?? 0;
      }
      return acc;
    },
    {} as Record<string, number>,
  );

  const issues = (aggregated?.issueCounts || []).map((entry: any) => ({
    label: entry?._id || 'Unspecified',
    count: entry?.count ?? 0,
  }));

  return {
    serial_number: normalizedSerial,
    total,
    statusCounts,
    issues,
    recent: aggregated?.recent || [],
  };
};
