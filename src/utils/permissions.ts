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
        // QA_HEAD: {
        //     view: ['*'],
        //     edit: ['investigation', 'risk_management', 'closure'],
        //     state_transitions: ['RESOLVED', 'REJECTED', 'CLOSED']
        // },
        // INVESTIGATOR: {
        //     view: ['*'],
        //     edit: ['investigation', 'customer_communication'],
        //     state_transitions: ['UNDER_INVESTIGATION', 'RESOLVED']
        // },
        // MANAGER: {
        //     view: ['*'],
        //     edit: ['received_info', 'customer_communication'],
        //     state_transitions: ['UNDER_INVESTIGATION']
        // },
        // CUSTOMER_SUPPORT: {
        //     view: ['submission_date', 'customer', 'product_details', 'status'],
        //     edit: ['received_info'],
        //     state_transitions: [] // No state transitions allowed
        // }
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
