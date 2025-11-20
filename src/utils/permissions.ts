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
            state_transitions: ['SUBMITTED','UNDER_INVESTIGATION', 'RESOLVED', 'REJECTED', 'CLOSED']
        },
        [role.quality_assurance]: {
            view: ['*'],
            edit: ['received_info', 'investigation', 'customer_communication', 'risk_management', 'closure'],
            state_transitions: ['SUBMITTED','UNDER_INVESTIGATION', 'RESOLVED', 'REJECTED', 'CLOSED']
        },
        [role.production]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.software]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.design_development]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.devops]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.clinical_research]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.ai_ml_team]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.qc_team]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.quality_analyst_software]: {
            view: ['*'],
            edit: ['received_info', 'investigation', 'customer_communication', 'risk_management', 'closure'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED', 'REJECTED', 'CLOSED']
        },
        [role.qa_hardware]: {
            view: ['*'],
            edit: ['received_info', 'investigation', 'customer_communication', 'risk_management', 'closure'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED', 'REJECTED', 'CLOSED']
        },
        [role.engineering_maintenance]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.embedded_hardware_firmware]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.regulatory_affairs]: {
            view: ['*'],
            edit: ['received_info', 'investigation', 'customer_communication', 'risk_management', 'closure'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED', 'REJECTED', 'CLOSED']
        },
        [role.store_inventory]: {
            view: ['*'],
            edit: ['investigation'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED']
        },
        [role.sales_marketing]: {
            view: ['*'],
            edit: ['received_info', 'customer_communication', 'risk_management'],
            state_transitions: ['SUBMITTED', 'UNDER_INVESTIGATION', 'REJECTED']
        }
    },


    // Field-level access control
    fieldAccess: {
        received_info: [
            'MANAGER',
            'INVESTIGATOR',
            'QA_HEAD',
            'SUPER_ADMIN',
            role.super_admin,
            role.support,
            role.qa,
            role.quality_assurance,
            role.production,
            role.quality_analyst_software,
            role.qa_hardware,
            role.regulatory_affairs,
            role.sales_marketing,
        ],
        investigation: [
            role.support,
            role.super_admin,
            'QA_HEAD',
            'SUPER_ADMIN',
            role.production,
            role.qa,
            role.quality_assurance,
            role.software,
            role.design_development,
            role.devops,
            role.clinical_research,
            role.ai_ml_team,
            role.qc_team,
            role.quality_analyst_software,
            role.qa_hardware,
            role.engineering_maintenance,
            role.embedded_hardware_firmware,
            role.store_inventory,
        ],
        customer_communication: [
            'INVESTIGATOR',
            'MANAGER',
            'QA_HEAD',
            'SUPER_ADMIN',
            role.super_admin,
            role.production,
            role.qa,
            role.quality_assurance,
            role.support,
            role.quality_analyst_software,
            role.qa_hardware,
            role.regulatory_affairs,
            role.sales_marketing,
        ],
        risk_management: [
            'QA_HEAD',
            'SUPER_ADMIN',
            role.super_admin,
            role.support,
            role.qa,
            role.quality_assurance,
            role.quality_analyst_software,
            role.qa_hardware,
            role.regulatory_affairs,
        ],
        closure: [
            'QA_HEAD',
            'SUPER_ADMIN',
            role.super_admin,
            role.qa,
            role.quality_assurance,
            role.quality_analyst_software,
            role.qa_hardware,
            role.regulatory_affairs,
        ],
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
