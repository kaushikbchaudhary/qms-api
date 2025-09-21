import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { Response } from 'express';

type ComplaintDocument = Record<string, any> & {
    complaint_number?: string;
};

const formatDate = (value?: string | Date | null) => {
    if (!value) return undefined;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toLocaleDateString();
};

const formatDateTime = (value?: string | Date | null) => {
    if (!value) return undefined;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date.toLocaleString();
};

const resolveFilePath = (filePath?: string | null) => {
    if (!filePath) return null;
    const normalized = path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath);
    return fs.existsSync(normalized) ? normalized : null;
};

const stringifyValue = (value: unknown) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        return String(value);
    }
    if (value instanceof Date) {
        return value.toLocaleString();
    }
    try {
        return JSON.stringify(value, null, 2);
    } catch (error) {
        return String(value);
    }
};

export const generateComplaintPDF = async (
    complaintDoc: ComplaintDocument,
    res: Response,
    options: { logoPath?: string | null } = {}
) => {
    try {
        const complaint = typeof (complaintDoc as any).toObject === 'function'
            ? (complaintDoc as any).toObject({ getters: true, virtuals: false })
            : complaintDoc;

        const doc = new PDFDocument({
            size: 'A4',
            margin: 50,
            info: {
                Title: `Complaint Report - ${complaint.complaint_number ?? ''}`,
                Author: 'Complaint Management System',
                Subject: `Complaint ${complaint.complaint_number ?? ''}`,
                Keywords: 'complaint, report, customer service'
            }
        });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="complaint-${complaint.complaint_number ?? 'report'}.pdf"`);

        doc.pipe(res);

        const logoPath = resolveFilePath(options.logoPath ?? null);
        if (logoPath) {
            doc.image(logoPath, 50, 45, { width: 100 });
            doc.moveDown(3);
        }

        doc.fontSize(24)
            .fillColor('#2c3e50')
            .text('COMPLAINT INVESTIGATION REPORT', { align: 'center' })
            .moveDown(0.5);

        doc.fontSize(12)
            .fillColor('#7f8c8d')
            .text(`Report Generated: ${new Date().toLocaleString()}`, { align: 'center' })
            .moveDown(1);

        const addSection = (title: string) => {
            doc.fontSize(16)
                .fillColor('#34495e')
                .text(title, { underline: true })
                .moveDown(0.5);
        };

        const addField = (label: string, value: unknown) => {
            const text = stringifyValue(value);
            if (!text) return;
            doc.fontSize(10)
                .fillColor('#2c3e50')
                .text(`${label}: `, { continued: true })
                .fillColor('#555')
                .text(text)
                .moveDown(0.3);
        };

        const addList = (label: string, items?: unknown[]) => {
            if (!items || items.length === 0) return;
            doc.fontSize(12)
                .fillColor('#34495e')
                .text(`${label}:`, { underline: true })
                .moveDown(0.3);
            items.forEach((item, index) => {
                const text = stringifyValue(item);
                if (!text) return;
                doc.fontSize(9)
                    .fillColor('#2c3e50')
                    .text(`${index + 1}. ${text}`)
                    .moveDown(0.2);
            });
            doc.moveDown(0.5);
        };

        const addSignature = async (signaturePath?: string | null, label?: string) => {
            const resolvedPath = resolveFilePath(signaturePath ?? null);
            if (!resolvedPath) {
                if (signaturePath) {
                    doc.fontSize(10)
                        .fillColor('#e74c3c')
                        .text(`${label ?? 'Signature'}: [Signature file not accessible]`)
                        .moveDown(0.3);
                }
                return;
            }

            doc.fontSize(10)
                .fillColor('#2c3e50')
                .text(`${label ?? 'Signature'}:`)
                .moveDown(0.2);
            doc.image(resolvedPath, { width: 150, height: 50 })
                .moveDown(0.5);
        };

        addSection('COMPLAINT DETAILS');
        addField('Complaint Number', complaint.complaint_number);
        addField('Submission Date', formatDate(complaint.submission_date));
        addField('Current Status', complaint.status);
        addField('Created On', formatDateTime(complaint.created_on));
        addField('Updated On', formatDateTime(complaint.updated_on));
        addField('Archived On', formatDateTime(complaint.archived_on));
        addField('Customer Impact', complaint.customer_impact);
        addField('Attachments Count', complaint.attachments?.length);
        doc.moveDown(0.5);

        addSection('CUSTOMER INFORMATION');
        addField('Name', complaint.customer?.name);
        addField('Company', complaint.customer?.company);
        addField('Contact Number', complaint.customer?.contact_number);
        addField('Email', complaint.customer?.email);
        doc.moveDown(0.5);

        addSection('PRODUCT DETAILS');
        addField('Model', complaint.product_details?.model);
        addField('Serial Number', complaint.product_details?.serial_number);
        addField('Purchase Date', formatDate(complaint.product_details?.purchase_date));
        addField('Configuration', complaint.product_details?.config);
        doc.moveDown(0.5);

        addSection('COMPLAINT TYPE');
        addField('Type', complaint.complaint_type?.name);
        addField('Description', complaint.complaint_type?.description);
        addField('Configuration', complaint.complaint_type?.config);
        doc.moveDown(0.5);

        addSection('ISSUE DETAILS');
        addField('Description', complaint.issue_details?.description);
        addField('Problem Start Date', formatDate(complaint.issue_details?.problem_start_date));
        addField('Occurred Before', complaint.issue_details?.occurred_before);
        addField('Replication Steps', complaint.issue_details?.replication_steps);
        doc.moveDown(0.5);

        addSection('PREVIOUS CONTACT INFORMATION');
        addField('Reported Before', complaint.previous_contact?.reported_before);
        addField('Reference Number', complaint.previous_contact?.reference_number);
        addField('Contact Date', formatDate(complaint.previous_contact?.contact_date));
        addField('Person Contacted', complaint.previous_contact?.person_contacted);
        doc.moveDown(0.5);

        addSection('CUSTOMER ACTIONS');
        addField('Troubleshooting Done', complaint.customer_actions?.troubleshooting_done);
        addField('Troubleshooting Description', complaint.customer_actions?.troubleshooting_description);
        doc.moveDown(0.5);

        addSection('PREFERRED RESOLUTION METHOD');
        addField('Method', complaint.preferred_resolution_method?.name);
        addField('Description', complaint.preferred_resolution_method?.description);
        addField('Configuration', complaint.preferred_resolution_method?.config);
        doc.moveDown(0.5);

        addSection('REPLACEMENT DETAILS');
        addField('Batch Number', complaint.replacement_details?.batch_number);
        addField('Serial Number', complaint.replacement_details?.serial_number);
        addField('Manufacturing Date', formatDate(complaint.replacement_details?.mfg_date));
        doc.moveDown(0.5);

        addSection('AUDIT METADATA');
        addField('Created By', complaint.created_by);
        addField('Updated By', complaint.updated_by);
        addField('Archived By', complaint.archived_by);
        addField('Additional Config', complaint.config);
        doc.moveDown(0.5);

        addSection('STATUS HISTORY');
        if (complaint.status_history?.length) {
            for (let index = 0; index < complaint.status_history.length; index += 1) {
                const history = complaint.status_history[index];
                doc.fontSize(10)
                    .fillColor('#2c3e50')
                    .text(`${index + 1}. Status: ${history.status}`)
                    .text(`   Changed At: ${formatDateTime(history.changed_at) ?? 'N/A'}`)
                    .text(`   Comments: ${history.comments || 'N/A'}`);
                if (history.changed_by) {
                    const changer = typeof history.changed_by === 'object'
                        ? `${history.changed_by.firstName ?? ''} ${history.changed_by.lastName ?? ''} (${history.changed_by.emailId ?? history.changed_by._id ?? ''})`
                        : history.changed_by;
                    doc.text(`   Changed By: ${changer}`);
                }
                doc.moveDown(0.3);
            }
            doc.moveDown(0.5);
        } else {
            doc.fontSize(10).fillColor('#555').text('No status history recorded.').moveDown(0.5);
        }

        addSection('RECEIVED INFORMATION');
        addField('Receiver Name', complaint.received_info?.receiver_name);
        addField('Receiver Role', complaint.received_info?.receiver_role);
        addField('Received Date', formatDate(complaint.received_info?.received_date));
        doc.moveDown(0.5);

        if (complaint.investigation) {
            addSection('INVESTIGATION DETAILS');
            addField('Investigation Date', formatDate(complaint.investigation.investigation_date));
            if (complaint.investigation.investigating_officers?.length) {
                doc.fontSize(12)
                    .fillColor('#34495e')
                    .text('Investigating Officers:', { underline: true })
                    .moveDown(0.3);
                for (let index = 0; index < complaint.investigation.investigating_officers.length; index += 1) {
                    const officer = complaint.investigation.investigating_officers[index];
                    doc.fontSize(10)
                        .fillColor('#2c3e50')
                        .text(`${officer.sr_no ?? index + 1}. ${officer.name ?? 'N/A'} - ${officer.designation ?? 'N/A'}`)
                        .moveDown(0.2);
                    await addSignature(officer.signature, `Signature of ${officer.name ?? `Officer ${index + 1}`}`);
                }
            }
            addField('Root Cause - Identified', complaint.investigation.root_cause?.identified);
            addField('Root Cause - Description', complaint.investigation.root_cause?.description);
            addField('Corrective Action', complaint.investigation.corrective_action);
            if (complaint.investigation.capa) {
                addField('CAPA Initiated', complaint.investigation.capa.initiated ? 'Yes' : 'No');
                addField('CAPA Number', complaint.investigation.capa.number);
                addField('CAPA Details', complaint.investigation.capa.details);
            }
            addField('Action Taken', complaint.investigation.action_taken);
            if (complaint.investigation.completion_details) {
                doc.fontSize(12)
                    .fillColor('#34495e')
                    .text('Investigation Completion:', { underline: true })
                    .moveDown(0.3);
                addField('Completed By', complaint.investigation.completion_details.name);
                addField('Completion Date', formatDate(complaint.investigation.completion_details.date));
                await addSignature(
                    complaint.investigation.completion_details.signature,
                    `Completion Signature`
                );
            }
            doc.moveDown(0.5);
        }

        if (complaint.customer_communication) {
            addSection('CUSTOMER COMMUNICATION');
            addField('Response Date', formatDate(complaint.customer_communication.response_date));
            addField('Communication Mode', complaint.customer_communication.mode);
            addField('Summary', complaint.customer_communication.summary);
            addList('Communication Attachments', complaint.customer_communication.attachments);
        }

        if (complaint.risk_management) {
            addSection('RISK MANAGEMENT');
            addField('Update Required', complaint.risk_management.update_required ? 'Yes' : 'No');
            addField('Details', complaint.risk_management.details);
            doc.moveDown(0.5);
        }

        if (complaint.closure) {
            addSection('COMPLAINT CLOSURE');
            addField('Final Disposition', complaint.closure.final_disposition);
            addField('Closure Comments', complaint.closure.closure_comments);
            if (complaint.closure.reviewed_by?.length) {
                doc.fontSize(12)
                    .fillColor('#34495e')
                    .text('Reviewed By:', { underline: true })
                    .moveDown(0.3);
                for (let index = 0; index < complaint.closure.reviewed_by.length; index += 1) {
                    const reviewer = complaint.closure.reviewed_by[index];
                    doc.fontSize(10)
                        .fillColor('#2c3e50')
                        .text(`${reviewer.sr_no ?? index + 1}. ${reviewer.name ?? 'N/A'} - ${reviewer.designation ?? 'N/A'}`)
                        .moveDown(0.2);
                    await addSignature(
                        reviewer.signature,
                        `Signature of ${reviewer.name ?? `Reviewer ${index + 1}`}`
                    );
                }
            }
            if (complaint.closure.approved_by) {
                doc.fontSize(12)
                    .fillColor('#34495e')
                    .text('Final Approval:', { underline: true })
                    .moveDown(0.3);
                addField('QA Head', complaint.closure.approved_by.qa_head_name);
                addField('Approval Date', formatDate(complaint.closure.approved_by.date));
                await addSignature(complaint.closure.approved_by.signature, 'QA Head Signature');
            }
            doc.moveDown(0.5);
        }

        addSection('SUPPORTING ATTACHMENTS');
        addList('Complaint Attachments', complaint.attachments);

        doc.fontSize(8)
            .fillColor('#95a5a6')
            .text('This is a system-generated report. For any queries, please contact the complaint management team.',
                50, doc.page.height - 100, { align: 'center' })
            .text(`Generated on: ${new Date().toLocaleString()}`,
                50, doc.page.height - 85, { align: 'center' });

        doc.end();
    } catch (error: any) {
        console.error('Error generating PDF:', error);
        if (!res.headersSent) {
            res.status(500).json({
                error: 'Failed to generate PDF',
                details: error?.message ?? 'Unknown error'
            });
        }
    }
};

export default generateComplaintPDF;
