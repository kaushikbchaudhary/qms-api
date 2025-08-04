import {fieldAccessKeys, permissions} from "./permissions";
import {ComplaintStatusType, Role, RoleType} from "../constants/common";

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

export const filterFieldsByRole = (role:RoleType, complaint:any) => {
    const filtered = { ...complaint.toObject() };
    const roleConfig = permissions.roles[role];

    if (!roleConfig.view.includes('*')) {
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
