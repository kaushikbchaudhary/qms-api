import {fieldAccessKeys, permissions} from "./permissions";
import {ComplaintStatusType, RoleType, getRoleLabel} from "../constants/common";

const INVESTIGATION_WORKING_DAYS_LIMIT = 20;
const CLOSURE_WORKING_DAYS_LIMIT = 30;
const MS_IN_DAY = 24 * 60 * 60 * 1000;

const normalizeString = (value: unknown): string =>
    typeof value === 'string' ? value.trim() : '';

export const INVESTIGATION_USER_PROJECTION = 'firstName middleName lastName emailId role organization signature';

export const buildUserDisplayName = (user: any) => {
    if (!user) return '';
    const parts = [user.firstName, user.middleName, user.lastName]
        .filter((part: string | undefined) => typeof part === 'string' && part.trim().length > 0);
    if (parts.length) return parts.join(' ');
    if (user.emailId) return user.emailId;
    return typeof user === 'string' ? user : user._id ?? '';
};

export const resolveComplaintUserName = (user: any) => {
    const name = buildUserDisplayName(user);
    if (typeof name === 'string' && name.trim().length) {
        return name.trim();
    }
    if (user?.emailId) {
        return user.emailId;
    }
    if (user?._id) {
        return user._id.toString?.() ?? String(user._id);
    }
    return 'System';
};

export const resolveComplaintClinicName = (complaint: any) => {
    const customer = complaint?.customer ?? {};
    const company = normalizeString(customer.company);
    if (company) return company;
    const name = normalizeString(customer.name);
    if (name) return name;
    return 'N/A';
};

export const resolveComplaintCustomerName = (complaint: any) => {
    const name = normalizeString(complaint?.customer?.name);
    return name || 'N/A';
};

export const resolveComplaintProductSummary = (complaint: any) => {
    const details = complaint?.product_details ?? {};
    const model = normalizeString(details.model);
    const serial = normalizeString(details.serial_number);
    if (model && serial) return `${model} (SN: ${serial})`;
    if (model) return model;
    if (serial) return `SN: ${serial}`;
    return 'N/A';
};

export const resolveComplaintIssueSummary = (complaint: any, options: { maxLength?: number } = {}) => {
    const description = normalizeString(complaint?.issue_details?.description);
    if (!description) return 'N/A';
    const limit = options.maxLength ?? 200;
    if (description.length <= limit) return description;
    return `${description.slice(0, Math.max(limit - 3, 0))}...`;
};

export const formatDesignation = (user: any) => {
    const primaryRole = Array.isArray(user?.role) && user.role.length > 0 ? user.role[0] : undefined;
    if (primaryRole) {
        return getRoleLabel(primaryRole);
    }
    if (user?.organization) return user.organization;
    return 'Investigation Officer';
};

const buildFallbackMap = (fallbackDetails: any[] = []) => {
    const fallbackMap = new Map<string, any>();
    fallbackDetails.forEach((officer: any) => {
        const key = officer?.user
            ? officer.user.toString?.() ?? String(officer.user)
            : officer?.userId
                ? String(officer.userId)
                : officer?.user_id
                    ? String(officer.user_id)
                    : undefined;
        if (key) {
            fallbackMap.set(key, officer);
        }
    });
    return fallbackMap;
};

export const mapAssignmentsToInvestigatingOfficers = (
    assignments: any[] = [],
    fallbackDetails: any[] = []
) => {
    const fallbackMap = buildFallbackMap(fallbackDetails);

    return assignments
        .map((assignment: any, index: number) => {
            const user = assignment?.user;
            const userId = typeof user === 'string'
                ? user
                : user?._id?.toString?.() ?? user?.id ?? assignment?.user?.toString?.() ?? '';

            const fallback = userId ? fallbackMap.get(userId) : undefined;

            const name = typeof user === 'object' && user
                ? buildUserDisplayName(user)
                : fallback?.name ?? '';

            const designation = typeof user === 'object' && user
                ? formatDesignation(user)
                : fallback?.designation ?? 'Investigation Officer';

            const signature = typeof user === 'object' && user
                ? user?.signature?.path ?? ''
                : fallback?.signature ?? '';

            if (!name) return null;

            return {
                sr_no: index + 1,
                user: userId || fallback?.user,
                name,
                designation,
                signature,
            };
        })
        .filter((entry: any) => entry !== null);
};

export const applyInvestigationOfficerDetails = (complaint: any) => {
    if (!complaint?.investigation) return complaint;
    const assignments = complaint.investigation.assignments || [];
    const existingOfficers = complaint.investigation.investigating_officers || [];
    const officers = mapAssignmentsToInvestigatingOfficers(assignments, existingOfficers);
    if (officers.length > 0) {
        if (typeof complaint.set === 'function') {
            complaint.set('investigation.investigating_officers', officers);
        } else if (complaint.investigation) {
            complaint.investigation.investigating_officers = officers;
        }
    }
    return complaint;
};

export const getInvestigationPopulateConfig = () => ({
    path: 'investigation.assignments.user',
    select: INVESTIGATION_USER_PROJECTION,
});

export const isValidTransition = (userRole:RoleType, currentStatus:ComplaintStatusType, newStatus:ComplaintStatusType) => {
    // Check if the user's role is allowed to make this transition
    const roleTransitions : any = permissions?.roles[userRole as keyof typeof permissions.roles]?.state_transitions;
    if (roleTransitions.includes('*') || roleTransitions.includes(newStatus)) {
        // Check if this is a valid state transition
        // return permissions.stateTransitions[currentStatus].includes(newStatus);
        return (permissions.stateTransitions[currentStatus] as ComplaintStatusType[]).includes(newStatus);
    }
    return false;
};

export const filterFieldsByRole = (role: RoleType | RoleType[] | string | string[], complaint: any) => {
    const normalizedRole = Array.isArray(role) ? role[0] : role;
    const complaintObj = typeof complaint?.toObject === 'function'
        ? complaint.toObject({ getters: true })
        : { ...complaint };

    if (complaintObj?.investigation?.assignments) {
        const officers = mapAssignmentsToInvestigatingOfficers(
            complaintObj.investigation.assignments,
            complaintObj.investigation.investigating_officers
        );
        if (officers.length > 0) {
            complaintObj.investigation.investigating_officers = officers;
        }
    }

    const filtered = { ...complaintObj };
    const roleConfig = permissions.roles[normalizedRole as RoleType];

    if (roleConfig && !roleConfig.view.includes('*')) {
        // Filter fields based on role's view permissions
        Object.keys(filtered).forEach(key => {
            if (!roleConfig.view.includes(key)) {
                delete filtered[key];
            }
        });
    }

    return filtered;
};

// Legacy field-level role checks are deprecated; permission middleware now guards access.
// Keep the function exported for compatibility, but default to allowing access.
export const hasFieldAccess = (_role: RoleType, _field: fieldAccessKeys) => true;

const coerceDate = (value: unknown): Date | null => {
    if (!value) return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value;
    }
    if (typeof value === 'string' || typeof value === 'number') {
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    return null;
};

const isWeekend = (value: Date) => {
    const day = value.getDay();
    return day === 0 || day === 6;
};

export const calculateWorkingDays = (start: unknown, end: unknown): number => {
    const startDate = coerceDate(start);
    const endDate = coerceDate(end);

    if (!startDate || !endDate) return 0;
    if (endDate <= startDate) return 0;

    let totalMs = 0;
    let cursorMs = startDate.getTime();
    const endMs = endDate.getTime();

    while (cursorMs < endMs) {
        const cursorDate = new Date(cursorMs);
        const dayStart = new Date(cursorDate);
        dayStart.setHours(0, 0, 0, 0);
        const dayEndMs = dayStart.getTime() + MS_IN_DAY;
        const segmentEndMs = Math.min(dayEndMs, endMs);

        if (!isWeekend(dayStart)) {
            totalMs += segmentEndMs - cursorMs;
        }

        if (segmentEndMs === endMs) {
            break;
        }

        cursorMs = dayEndMs;
    }

    return totalMs / MS_IN_DAY;
};

const normalizeDateValue = (value: unknown): Date | null => {
    const date = coerceDate(value);
    if (!date) return null;
    return new Date(date);
};

const addWorkingDays = (startValue: unknown, workingDays: number): Date | null => {
    const startDate = normalizeDateValue(startValue);
    if (!startDate || workingDays <= 0) return startDate;

    const result = new Date(startDate);
    let remaining = workingDays;

    while (remaining > 0) {
        result.setDate(result.getDate() + 1);
        if (isWeekend(result)) {
            continue;
        }
        remaining -= 1;
    }

    return result;
};

const determineDeadlineStatus = (remaining: number | null, started: boolean): 'not_started' | 'on_track' | 'due_soon' | 'overdue' => {
    if (!started) return 'not_started';
    if (remaining === null) return 'on_track';
    if (remaining < 0) return 'overdue';
    if (remaining <= 3) return 'due_soon';
    return 'on_track';
};

const roundWorkingDays = (value: number) => {
    return Number(value.toFixed(2));
};

export const buildDeadlineMetadata = (complaint: any) => {
    const now = new Date();

    const resolveInvestigationStart = () => {
        const assignments = Array.isArray(complaint?.investigation?.assignments)
            ? complaint.investigation.assignments
            : [];
        const assignmentDates = assignments
            .map((assignment: any) => normalizeDateValue(assignment?.assigned_at))
            .filter((date: Date | null): date is Date => date instanceof Date);

        if (assignmentDates.length > 0) {
            return new Date(Math.min(...assignmentDates.map((date: Date) => date.getTime())));
        }

        const investigationDate = normalizeDateValue(complaint?.investigation?.investigation_date);
        if (investigationDate) return investigationDate;

        const receivedDate = normalizeDateValue(complaint?.received_info?.received_date);
        if (receivedDate) return receivedDate;

        const submissionDate = normalizeDateValue(complaint?.submission_date);
        if (submissionDate) return submissionDate;

        return normalizeDateValue(complaint?.created_on);
    };

    const resolveClosureStart = () => {
        const receivedDate = normalizeDateValue(complaint?.received_info?.received_date);
        if (receivedDate) return receivedDate;
        const submissionDate = normalizeDateValue(complaint?.submission_date);
        if (submissionDate) return submissionDate;
        return normalizeDateValue(complaint?.created_on);
    };

    const buildMetadata = (startValue: Date | null, limit: number) => {
        if (!startValue) {
            return {
                startDate: null,
                dueDate: null,
                workingDaysAllotted: limit,
                workingDaysUsed: 0,
                workingDaysRemaining: null,
                overdueBy: null,
                status: 'not_started' as const,
            };
        }

        const dueDate = addWorkingDays(startValue, limit);
        const workingDaysUsedRaw = calculateWorkingDays(startValue, now);
        const workingDaysUsed = roundWorkingDays(workingDaysUsedRaw);
        const workingDaysRemaining = roundWorkingDays(limit - workingDaysUsedRaw);
        const overdueBy = workingDaysRemaining < 0 ? roundWorkingDays(Math.abs(workingDaysRemaining)) : 0;
        const status = determineDeadlineStatus(workingDaysRemaining, true);

        return {
            startDate: startValue.toISOString(),
            dueDate: dueDate ? dueDate.toISOString() : null,
            workingDaysAllotted: limit,
            workingDaysUsed,
            workingDaysRemaining,
            overdueBy,
            status,
        };
    };

    const investigationStart = resolveInvestigationStart();
    const closureStart = resolveClosureStart();

    return {
        investigation: buildMetadata(investigationStart, INVESTIGATION_WORKING_DAYS_LIMIT),
        closure: buildMetadata(closureStart, CLOSURE_WORKING_DAYS_LIMIT),
    };
};
