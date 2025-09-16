const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

/**
 * Generate a comprehensive PDF report for a complaint
 * @param {Object} complaint - The complaint document from MongoDB
 * @param {Object} res - Express response object
 * @param {Object} options - Additional options for PDF generation
 */
const generateComplaintPDF = async (complaint, res, options = {}) => {
    try {
        // Create a new PDF document
        const doc = new PDFDocument({
            size: 'A4',
            margin: 50,
            info: {
                Title: `Complaint Report - ${complaint.complaint_number}`,
                Author: 'Complaint Management System',
                Subject: `Complaint ${complaint.complaint_number}`,
                Keywords: 'complaint, report, customer service'
            }
        });

        // Set response headers for PDF download
        nm .setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="complaint-${complaint.complaint_number}.pdf"`);

        // Pipe the PDF to response
        doc.pipe(res);

        // Add company header/logo if provided
        if (options.logoPath && fs.existsSync(options.logoPath)) {
            doc.image(options.logoPath, 50, 45, { width: 100 });
            doc.moveDown(3);
        }

        // Document header
        doc.fontSize(24)
            .fillColor('#2c3e50')
            .text('COMPLAINT INVESTIGATION REPORT', { align: 'center' })
            .moveDown(0.5);

        doc.fontSize(12)
            .fillColor('#7f8c8d')
            .text(`Report Generated: ${new Date().toLocaleString()}`, { align: 'center' })
            .moveDown(1);

        // Helper functions for consistent formatting
        const addSection = (title) => {
            doc.fontSize(16)
                .fillColor('#34495e')
                .text(title, { underline: true })
                .moveDown(0.5);
        };

        const addField = (label, value, options = {}) => {
            if (value === undefined || value === null || value === '') return;

            doc.fontSize(10)
                .fillColor('#2c3e50')
                .text(`${label}: `, { continued: true, ...options })
                .fillColor('#555')
                .text(typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value))
                .moveDown(0.3);
        };

        const addTable = (title, data) => {
            if (!data || data.length === 0) return;

            doc.fontSize(12)
                .fillColor('#34495e')
                .text(title, { underline: true })
                .moveDown(0.3);

            data.forEach((row, index) => {
                doc.fontSize(9)
                    .fillColor('#2c3e50')
                    .text(`${index + 1}. ${row}`)
                    .moveDown(0.2);
            });
            doc.moveDown(0.5);
        };

        const addSignature = async (signaturePath, label) => {
            if (signaturePath && fs.existsSync(signaturePath)) {
                try {
                    doc.fontSize(10)
                        .fillColor('#2c3e50')
                        .text(`${label}:`)
                        .moveDown(0.2);

                    doc.image(signaturePath, { width: 150, height: 50 })
                        .moveDown(0.5);
                } catch (error) {
                    console.error(`Error adding signature ${label}:`, error);
                    doc.fontSize(10)
                        .fillColor('#e74c3c')
                        .text(`${label}: [Signature file not accessible]`)
                        .moveDown(0.3);
                }
            }
        };

        // Basic Complaint Information
        addSection('COMPLAINT DETAILS');
        addField('Complaint Number', complaint.complaint_number);
        addField('Submission Date', complaint.submission_date?.toLocaleDateString());
        addField('Status', complaint.status);
        addField('Created On', complaint.created_on?.toLocaleDateString());
        doc.moveDown(0.5);

        // Customer Information
        addSection('CUSTOMER INFORMATION');
        if (complaint.customer) {
            addField('Name', complaint.customer.name);
            addField('Company', complaint.customer.company);
            addField('Contact Number', complaint.customer.contact_number);
            addField('Email', complaint.customer.email);
        }
        doc.moveDown(0.5);

        // Product Details
        addSection('PRODUCT DETAILS');
        if (complaint.product_details) {
            addField('Model', complaint.product_details.model);
            addField('Serial Number', complaint.product_details.serial_number);
            addField('Purchase Date', complaint.product_details.purchase_date?.toLocaleDateString());
            if (complaint.product_details.config) {
                addField('Configuration', JSON.stringify(complaint.product_details.config, null, 2));
            }
        }
        doc.moveDown(0.5);

        // Complaint Type
        addSection('COMPLAINT TYPE');
        if (complaint.complaint_type) {
            addField('Type', complaint.complaint_type.name);
            addField('Description', complaint.complaint_type.description);
        }
        doc.moveDown(0.5);

        // Issue Details
        addSection('ISSUE DETAILS');
        if (complaint.issue_details) {
            addField('Description', complaint.issue_details.description);
            addField('Problem Start Date', complaint.issue_details.problem_start_date?.toLocaleDateString());
            addField('Occurred Before', complaint.issue_details.occurred_before);
            addField('Replication Steps', complaint.issue_details.replication_steps);
        }
        doc.moveDown(0.5);

        // Customer Impact
        addSection('CUSTOMER IMPACT');
        addField('Impact Description', complaint.customer_impact);
        doc.moveDown(0.5);

        // Previous Contact
        addSection('PREVIOUS CONTACT INFORMATION');
        if (complaint.previous_contact) {
            addField('Reported Before', complaint.previous_contact.reported_before);
            addField('Reference Number', complaint.previous_contact.reference_number);
            addField('Contact Date', complaint.previous_contact.contact_date?.toLocaleDateString());
            addField('Person Contacted', complaint.previous_contact.person_contacted);
        }
        doc.moveDown(0.5);

        // Customer Actions
        addSection('CUSTOMER ACTIONS');
        if (complaint.customer_actions) {
            addField('Troubleshooting Done', complaint.customer_actions.troubleshooting_done);
            addField('Troubleshooting Description', complaint.customer_actions.troubleshooting_description);
        }
        doc.moveDown(0.5);

        // Preferred Resolution
        addSection('PREFERRED RESOLUTION METHOD');
        if (complaint.preferred_resolution_method) {
            addField('Method', complaint.preferred_resolution_method.name);
            addField('Description', complaint.preferred_resolution_method.description);
        }
        doc.moveDown(0.5);

        // Replacement Details
        if (complaint.replacement_details &&
            (complaint.replacement_details.batch_number ||
                complaint.replacement_details.serial_number ||
                complaint.replacement_details.mfg_date)) {
            addSection('REPLACEMENT DETAILS');
            addField('Batch Number', complaint.replacement_details.batch_number);
            addField('Serial Number', complaint.replacement_details.serial_number);
            addField('Manufacturing Date', complaint.replacement_details.mfg_date?.toLocaleDateString());
            doc.moveDown(0.5);
        }

        // Status History
        if (complaint.status_history && complaint.status_history.length > 0) {
            addSection('STATUS HISTORY');
            complaint.status_history.forEach((history, index) => {
                doc.fontSize(10)
                    .fillColor('#2c3e50')
                    .text(`${index + 1}. Status: ${history.status}`)
                    .text(`   Changed At: ${history.changed_at?.toLocaleString()}`)
                    .text(`   Comments: ${history.comments || 'N/A'}`)
                    .moveDown(0.3);
            });
            doc.moveDown(0.5);
        }

        // Received Info
        if (complaint.received_info) {
            addSection('RECEIVED INFORMATION');
            addField('Receiver Name', complaint.received_info.receiver_name);
            addField('Receiver Role', complaint.received_info.receiver_role);
            addField('Received Date', complaint.received_info.received_date?.toLocaleDateString());
            doc.moveDown(0.5);
        }

        // Investigation Details
        if (complaint.investigation) {
            addSection('INVESTIGATION DETAILS');
            addField('Investigation Date', complaint.investigation.investigation_date?.toLocaleDateString());

            if (complaint.investigation.investigating_officers && complaint.investigation.investigating_officers.length > 0) {
                doc.fontSize(12)
                    .fillColor('#34495e')
                    .text('Investigating Officers:', { underline: true })
                    .moveDown(0.3);

                complaint.investigation.investigating_officers.forEach((officer, index) => {
                    doc.fontSize(10)
                        .fillColor('#2c3e50')
                        .text(`${officer.sr_no || index + 1}. ${officer.name} - ${officer.designation}`)
                        .moveDown(0.2);

                    // Add signature if available
                    if (officer.signature) {
                        await addSignature(officer.signature, `Signature of ${officer.name}`);
                    }
                });
                doc.moveDown(0.5);
            }

            if (complaint.investigation.root_cause) {
                doc.fontSize(12)
                    .fillColor('#34495e')
                    .text('Root Cause Analysis:', { underline: true })
                    .moveDown(0.3);
                addField('Identified Cause', complaint.investigation.root_cause.identified);
                addField('Description', complaint.investigation.root_cause.description);
            }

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
                addField('Completion Date', complaint.investigation.completion_details.date?.toLocaleDateString());

                if (complaint.investigation.completion_details.signature) {
                    await addSignature(complaint.investigation.completion_details.signature, 'Completion Signature');
                }
            }
            doc.moveDown(0.5);
        }

        // Customer Communication
        if (complaint.customer_communication) {
            addSection('CUSTOMER COMMUNICATION');
            addField('Response Date', complaint.customer_communication.response_date?.toLocaleDateString());
            addField('Communication Mode', complaint.customer_communication.mode);
            addField('Summary', complaint.customer_communication.summary);

            if (complaint.customer_communication.attachments && complaint.customer_communication.attachments.length > 0) {
                doc.fontSize(12)
                    .fillColor('#34495e')
                    .text('Communication Attachments:', { underline: true })
                    .moveDown(0.3);
                complaint.customer_communication.attachments.forEach((attachment, index) => {
                    addField(`Attachment ${index + 1}`, attachment);
                });
            }
            doc.moveDown(0.5);
        }

        // Risk Management
        if (complaint.risk_management) {
            addSection('RISK MANAGEMENT');
            addField('Update Required', complaint.risk_management.update_required ? 'Yes' : 'No');
            addField('Details', complaint.risk_management.details);
            doc.moveDown(0.5);
        }

        // Complaint Closure
        if (complaint.closure) {
            addSection('COMPLAINT CLOSURE');
            addField('Final Disposition', complaint.closure.final_disposition);
            addField('Closure Comments', complaint.closure.closure_comments);

            if (complaint.closure.reviewed_by && complaint.closure.reviewed_by.length > 0) {
                doc.fontSize(12)
                    .fillColor('#34495e')
                    .text('Reviewed By:', { underline: true })
                    .moveDown(0.3);

                complaint.closure.reviewed_by.forEach((reviewer, index) => {
                    doc.fontSize(10)
                        .fillColor('#2c3e50')
                        .text(`${reviewer.sr_no || index + 1}. ${reviewer.name} - ${reviewer.designation}`)
                        .moveDown(0.2);

                    if (reviewer.signature) {
                        await addSignature(reviewer.signature, `Signature of ${reviewer.name}`);
                    }
                });
            }

            if (complaint.closure.approved_by) {
                doc.fontSize(12)
                    .fillColor('#34495e')
                    .text('Final Approval:', { underline: true })
                    .moveDown(0.3);
                addField('QA Head', complaint.closure.approved_by.qa_head_name);
                addField('Approval Date', complaint.closure.approved_by.date?.toLocaleDateString());

                if (complaint.closure.approved_by.signature) {
                    await addSignature(complaint.closure.approved_by.signature, 'QA Head Signature');
                }
            }
            doc.moveDown(0.5);
        }

        // Attachments Section
        if (complaint.attachments && complaint.attachments.length > 0) {
            addSection('ATTACHMENTS');
            complaint.attachments.forEach((attachment, index) => {
                addField(`Attachment ${index + 1}`, attachment);
            });
            doc.moveDown(0.5);
        }

        // Footer
        doc.fontSize(8)
            .fillColor('#95a5a6')
            .text('This is a system-generated report. For any queries, please contact the complaint management team.',
                50, doc.page.height - 100, { align: 'center' })
            .text(`Generated on: ${new Date().toLocaleString()}`,
                50, doc.page.height - 85, { align: 'center' });

        // Finalize the PDF
        doc.end();

    } catch (error) {
        console.error('Error generating PDF:', error);
        if (!res.headersSent) {
            res.status(500).json({
                error: 'Failed to generate PDF',
                details: error.message
            });
        }
    }
};

/**
 * Express route handler for downloading complaint PDF
 * Usage in your route file:
 *
 * router.get('/complaint/:id/pdf', async (req, res) => {
 *   try {
 *     const complaint = await ComplaintModel.findById(req.params.id);
 *     if (!complaint) {
 *       return res.status(404).json({ error: 'Complaint not found' });
 *     }
 *
 *     await generateComplaintPDF(complaint, res, {
 *       logoPath: './assets/company-logo.png' // Optional company logo
 *     });
 *   } catch (error) {
 *     res.status(500).json({ error: 'Failed to generate PDF' });
 *   }
 * });
 */

/**
 * Alternative function to save PDF to file system instead of streaming to response
 * @param {Object} complaint - The complaint document
 * @param {string} filePath - Path where to save the PDF file
 * @param {Object} options - Additional options
 */
const saveComplaintPDFToFile = async (complaint, filePath, options = {}) => {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ size: 'A4', margin: 50 });
            const stream = fs.createWriteStream(filePath);

            doc.pipe(stream);

            // Use the same PDF generation logic as above
            // ... (same content generation code)

            doc.end();

            stream.on('finish', () => {
                resolve(filePath);
            });

            stream.on('error', (error) => {
                reject(error);
            });

        } catch (error) {
            reject(error);
        }
    });
};

module.exports = {
    generateComplaintPDF,
    saveComplaintPDFToFile
};