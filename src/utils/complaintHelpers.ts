import {fieldAccessKeys, permissions} from "./permissions";
import {ComplaintStatusType, RoleType} from "../constants/common";

export const INVESTIGATION_USER_PROJECTION = 'firstName middleName lastName emailId role organization signature';

export const buildUserDisplayName = (user: any) => {
    if (!user) return '';
    const parts = [user.firstName, user.middleName, user.lastName]
        .filter((part: string | undefined) => typeof part === 'string' && part.trim().length > 0);
    if (parts.length) return parts.join(' ');
    if (user.emailId) return user.emailId;
    return typeof user === 'string' ? user : user._id ?? '';
};

export const formatDesignation = (user: any) => {
    const primaryRole = Array.isArray(user?.role) && user.role.length > 0 ? user.role[0] : undefined;
    if (primaryRole) {
        return primaryRole
            .replace(/-/g, ' ')
            .replace(/\b\w/g, (char: string) => char.toUpperCase());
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

export const hasFieldAccess = (role:RoleType, field:fieldAccessKeys) => {
    return permissions?.fieldAccess?.[field] && permissions.fieldAccess[field].includes(role) ;
};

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

export const calculateWorkingDays = (start: unknown, end: unknown): number => {
    const startDate = coerceDate(start);
    const endDate = coerceDate(end);

    if (!startDate || !endDate) return 0;
    if (endDate < startDate) return 0;

    const current = new Date(startDate);
    current.setHours(0, 0, 0, 0);

    const endNormalized = new Date(endDate);
    endNormalized.setHours(0, 0, 0, 0);

    let workingDays = 0;

    while (current <= endNormalized) {
        const day = current.getDay();
        if (day !== 0 && day !== 6) {
            workingDays += 1;
        }
        current.setDate(current.getDate() + 1);
    }

    return workingDays;
};
