import { ComplaintModel } from "../../../../models/complaintModel";
import NotificationModel from "../../../../models/notificationModel";
import {createError} from "../../../../utils/createError";
import {isValidTransition} from "../../../../utils/complaintHelpers";
import {ComplaintStatusType} from "../../../../constants/common";

export const createComplaint = async (data: any) => {
  return await ComplaintModel.create(data);
}

export const listComplaint = async (data: any = {}) => {
  if (!data.sort_by) data.sort_by = 'updated_on';
  const condition: Record<string, any> = { archived_on: null };

  if (data.assigned_to) {
    condition.assigned_to = data.assigned_to;
  }

  if (data.assignee_read === 'unread') {
    condition.assignee_read_at = null;
  }

  if (data.status) {
    condition.status = data.status;
  }

  if (data.investigator_user) {
    const assignmentMatch: Record<string, any> = { user: data.investigator_user };
    if (data.investigator_read === 'unread') {
      assignmentMatch.read_at = { $exists: false };
    }
    condition['investigation.assignments'] = { $elemMatch: assignmentMatch };
  }

  return await (ComplaintModel as any).paginate(data, condition);
}

// complaint.service.ts
export const updateComplaintStatus = async ({
                                              id,
                                              newStatus,
                                              comments,
                                              user
                                            }: {
  id: string;
  newStatus: ComplaintStatusType;
  comments?: string;
  user: any;
}) => {
    console.log('newStatus______', newStatus);
  const complaint: any = await ComplaintModel.findById(id);
  console.log('complaint', complaint);
  if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

  if (!isValidTransition(user.role[0], complaint.status, newStatus)) {
    throw createError("INVALID_STATUS_TRANSITION");
  }

  complaint.status = newStatus;
  complaint.status_history.push({
    status: newStatus,
    changed_by: user._id,
    comments
  });

  await complaint.save();
  return complaint;
};

export const assignComplaint = async ({
  id,
  assigneeId,
  assignedBy,
  note
}: {
  id: string;
  assigneeId: string;
  assignedBy: any;
  note?: string;
}) => {
  const complaint: any = await ComplaintModel.findById(id);
  if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

  const now = new Date();

  complaint.assigned_to = assigneeId;
  complaint.assigned_at = now;
  complaint.assignee_read_at = null;

  complaint.assignment_history = complaint.assignment_history || [];
  complaint.assignment_history.push({
    assigned_to: assigneeId,
    assigned_by: assignedBy?._id ?? assignedBy,
    assigned_at: now,
    note
  });

  await complaint.save();

  await NotificationModel.create({
    user: assigneeId,
    type: 'COMPLAINT_ASSIGNED',
    complaint: complaint._id,
    payload: {
      complaint_number: complaint.complaint_number,
      note
    },
    metadata: {
      created_by: assignedBy?._id ?? assignedBy
    }
  });

  return complaint;
};

export const assignInvestigators = async ({
  id,
  assignees,
  assignedBy
}: {
  id: string;
  assignees: { userId: string; note?: string }[];
  assignedBy: any;
}) => {
  const complaint: any = await ComplaintModel.findById(id);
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

  await complaint.save();

  if (uniqueAssignees.length) {
    await NotificationModel.insertMany(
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
      }))
    );
  }

  return complaint;
};

export const markComplaintAssignmentRead = async ({
  id,
  userId
}: {
  id: string;
  userId: string;
}) => {
  const complaint: any = await ComplaintModel.findById(id);
  if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

  if (!complaint.assigned_to || complaint.assigned_to.toString() !== userId) {
    throw createError('COMPLAINT_NOT_ASSIGNED_TO_USER');
  }

  complaint.assignee_read_at = new Date();
  await complaint.save();

  await NotificationModel.updateMany(
    {
      user: userId,
      complaint: complaint._id,
      type: 'COMPLAINT_ASSIGNED',
      read_at: { $exists: false }
    },
    { read_at: new Date() }
  );

  return complaint;
};

export const markInvestigationAssignmentRead = async ({
  id,
  userId
}: {
  id: string;
  userId: string;
}) => {
  const complaint: any = await ComplaintModel.findById(id);
  if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

  const assignments = complaint.investigation?.assignments || [];
  const assignment = assignments.find((item: any) => item.user?.toString() === userId);
  if (!assignment) {
    throw createError('INVESTIGATION_ASSIGNMENT_NOT_FOUND');
  }

  assignment.read_at = new Date();
  await complaint.save();

  await NotificationModel.updateMany(
    {
      user: userId,
      complaint: complaint._id,
      type: 'INVESTIGATION_ASSIGNED',
      read_at: { $exists: false }
    },
    { read_at: new Date() }
  );

  return complaint;
};
