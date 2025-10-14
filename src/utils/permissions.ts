import {role} from "../constants/common";

export const permissions = {
    // Role definitions with allowed actions and fields
    roles: {
        [role.super_admin]: {
            view: ['*'],
            edit: ['*'],
            state_transitions: ['*']
        },
        [role.support]: {
            view: ['*'],
            edit: ['received_info', 'customer_communication', 'risk_management'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'REJECTED']
        },
        [role.qa]: {
            view: ['*'],
            edit: ['received_info', 'investigation', 'customer_communication', 'risk_management', 'closure'],
            state_transitions: ['UNDER_INVESTIGATION', 'RESOLVED', 'REJECTED', 'CLOSED']
        },
        [role.production]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.software]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.hardware]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.ai_ml_team]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.qc_team]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['UNDER_INVESTIGATION', 'RESOLVED']
        },
    },


    // Field-level access control
    fieldAccess: {
        received_info: ['MANAGER', 'INVESTIGATOR', 'QA_HEAD', 'SUPER_ADMIN',role.super_admin,role.support,role.qa,role.production],
        investigation: [role.support,role.super_admin, 'QA_HEAD', 'SUPER_ADMIN',role.production,role.qa],
        customer_communication: ['INVESTIGATOR', 'MANAGER', 'QA_HEAD', 'SUPER_ADMIN',role.super_admin,role.production,role.qa,role.support],
        risk_management: ['QA_HEAD', 'SUPER_ADMIN', role.super_admin, role.support, role.qa],
        closure: ['QA_HEAD', 'SUPER_ADMIN', role.super_admin, role.qa],
    },

    // State transition rules
    stateTransitions: {
        SUBMITTED: ['SUBMITTED','UNDER_INVESTIGATION', 'REJECTED'],
        UNDER_INVESTIGATION: ['RESOLVED', 'REJECTED'],
        RESOLVED: ['CLOSED'],
        REJECTED: ['CLOSED'],
        CLOSED: [] // No transitions from closed state
    }
};

export type fieldAccessKeys = keyof typeof permissions.fieldAccess;
