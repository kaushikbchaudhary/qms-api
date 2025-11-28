import { Types } from 'mongoose';
import { sendMail, isMailEnabled } from '../../../../services/mailService';
import { DeviceMaterialIssueDocument } from '../../../../models/deviceMaterialIssueModel';
import User from '../../../../models/userModal';
import { role } from '../../../../constants/common';
import config from '../../../../utils/config';
import { sendTeamsNotification } from '../../../../utils/teamsNotifier';

type DeviceRequestInput = any;

const buildActorName = (user: any): string | undefined => {
  if (!user) return undefined;
  const parts = [user?.firstName, user?.middleName, user?.lastName]
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter(Boolean);
  if (parts.length) {
    return parts.join(' ');
  }
  if (typeof user?.emailId === 'string' && user.emailId.trim()) {
    return user.emailId.trim();
  }
  if (typeof user?.contact === 'string' && user.contact.trim()) {
    return user.contact.trim();
  }
  return undefined;
};

const asPlainObject = (request: DeviceRequestInput) => {
  if (!request) return null;
  if (typeof (request as any).toObject === 'function') {
    return (request as any).toObject({ getters: true, virtuals: true });
  }
  return request;
};

const buildSummary = (request: DeviceRequestInput) => {
  const plain = asPlainObject(request);
  if (!plain) {
    return {
      requestNumber: 'Pending ID',
      priority: 'MEDIUM',
      category: 'Device/material',
      model: '—',
      quantity: '—',
      purpose: '—',
      requesterName: '—',
      requesterDepartment: '—',
      requesterContact: '—',
      requesterEmail: '—',
      batchNumber: '—',
    };
  }
  const requester = plain?.requester_snapshot ?? {};
  const device = plain?.device_details ?? {};
  return {
    requestNumber: plain?.request_number || 'Pending ID',
    priority: plain?.priority || 'MEDIUM',
    category: device?.category || 'Device/material',
    model: device?.model || '—',
    quantity: typeof device?.quantity === 'number' ? device.quantity : '—',
    purpose: plain?.purpose?.description || '—',
    requesterName: requester?.name || '—',
    requesterDepartment: requester?.department || '—',
    requesterContact: requester?.contact_number || '—',
    requesterEmail: requester?.email || '—',
    batchNumber: plain?.production?.batch_number || '—',
  };
};

const getRequestId = (request: DeviceRequestInput) => {
  const rawId = (request as any)?._id;
  if (!rawId) return null;
  if (typeof rawId === 'string') return rawId;
  if (typeof rawId.toString === 'function') return rawId.toString();
  return null;
};

const buildRequestLink = (request: DeviceRequestInput) => {
  const baseUrl = config.app.publicBaseUrl?.replace(/\/+$/, '') ?? '';
  const id = getRequestId(request);
  if (!baseUrl || !id) return null;
  return `${baseUrl}/dashboard/device-material-issues/${id}`;
};

const buildStoreTeamNotificationMessage = (request: DeviceRequestInput) => {
  const summary = buildSummary(request);
  const link = buildRequestLink(request);
  const lines = [
    `Request ${summary.requestNumber} (${summary.priority}) submitted for ${summary.category}.`,
    `Model: ${summary.model}`,
    `Quantity: ${summary.quantity}`,
    `Purpose: ${summary.purpose}`,
    `Requested by ${summary.requesterName} (${summary.requesterDepartment})`
  ];

  if (link) {
    lines.push(`View in QMS: ${link}`);
  }

  return lines.join('\n');
};

const renderList = (items: { label: string; value: string | number; emphasize?: boolean }[]) => {
  const rows = items
    .map(
      (item) => `
        <tr>
          <td style="padding:4px 0;color:#555;font-weight:600;">${item.label}</td>
          <td style="padding:4px 0;color:${item.emphasize ? '#c2410c' : '#111'};">
            ${item.value ?? '—'}
          </td>
        </tr>
      `,
    )
    .join('');

  return `
    <table style="width:100%;border-collapse:collapse;">
      <tbody>${rows}</tbody>
    </table>
  `;
};

const stripHtml = (input: string) => input.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const buildStoreTeamEmail = (request: DeviceRequestInput) => {
  const summary = buildSummary(request);
  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:14px;line-height:1.6;color:#0f172a;">
      <p>Hello Store & Inventory Team,</p>
      <p>A new device/material issuance request is awaiting your review.</p>
      ${renderList([
        { label: 'Request #', value: summary.requestNumber, emphasize: true },
        { label: 'Priority', value: summary.priority },
        { label: 'Category', value: summary.category },
        { label: 'Model', value: summary.model },
        { label: 'Quantity', value: summary.quantity },
        { label: 'Purpose', value: summary.purpose },
        { label: 'Requested By', value: summary.requesterName },
        { label: 'Department', value: summary.requesterDepartment },
        { label: 'Contact', value: summary.requesterContact },
      ])}
      <p style="margin-top:16px;">Please log into QMS to assign a batch number or provide updates.</p>
      <p style="margin-top:24px;">Regards,<br/>QMS Notifications</p>
    </div>
  `;

  return { html, text: stripHtml(html), requestNumber: summary.requestNumber };
};

const buildRequesterReadyEmail = (request: DeviceRequestInput, batchNumber: string) => {
  const summary = buildSummary(request);
  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:14px;line-height:1.6;color:#0f172a;">
      <p>Hello ${summary.requesterName || 'there'},</p>
      <p>Your device/material request <strong>${summary.requestNumber}</strong> is available in the store.</p>
      ${renderList([
        { label: 'Request #', value: summary.requestNumber, emphasize: true },
        { label: 'Batch / Lot', value: batchNumber || summary.batchNumber, emphasize: true },
        { label: 'Category', value: summary.category },
        { label: 'Quantity', value: summary.quantity },
        { label: 'Priority', value: summary.priority },
      ])}
      <p style="margin-top:16px;">Please coordinate with the Store & Inventory team to collect the material.</p>
      <p style="margin-top:24px;">Regards,<br/>QMS Notifications</p>
    </div>
  `;

  return { html, text: stripHtml(html), requestNumber: summary.requestNumber };
};

const fetchStoreInventoryEmails = async () => {
  const docs = await User.find({ role: role.store_inventory })
    .select('emailId')
    .exec();
  return docs
    .map((doc) => doc.emailId)
    .filter((email): email is string => Boolean(email));
};

const fetchRequesterEmail = async (userId?: Types.ObjectId | string | null) => {
  if (!userId) return null;
  const doc = await User.findById(userId).select('emailId').exec();
  return doc?.emailId ?? null;
};

export const notifyStoreTeamOfDeviceRequest = async (request: DeviceRequestInput) => {
  if (!request) return;

  if (isMailEnabled()) {
    const recipients = await fetchStoreInventoryEmails();
    console.log('Store team emails:', recipients);
    if (recipients.length) {
      const { html, text, requestNumber } = buildStoreTeamEmail(request);
      await sendMail({
        to: recipients,
        subject: `[QMS] New device/material request ${requestNumber}`,
        html,
        text,
      });
    }
  }

  const storeWebhook = config.integrations.storeWebhookUrl;
  if (storeWebhook) {
    const teamsMessage = buildStoreTeamNotificationMessage(request);
    try {
      await sendTeamsNotification('New Device/Material Request', teamsMessage, {
        webhookUrl: storeWebhook,
      });
    } catch (error) {
      console.error('Store Teams notification failed:', error);
    }
  }
};

export const notifyRequesterReadyForPickup = async (
  request: DeviceRequestInput,
  batchNumber: string,
) => {
  if (!isMailEnabled()) return;
  if (!request) return;
  const to = await fetchRequesterEmail(request?.requested_by as Types.ObjectId);
  if (!to) return;

  const { html, text, requestNumber } = buildRequesterReadyEmail(request, batchNumber);
  await sendMail({
    to,
    subject: `[QMS] Device/material request ${requestNumber} is ready for pickup`,
    html,
    text,
  });
};

const buildChangeEmail = ({
  request,
  action,
  actorName,
}: {
  request: DeviceRequestInput;
  action: 'updated' | 'deleted';
  actorName?: string;
}) => {
  const summary = buildSummary(request);
  const link = buildRequestLink(request);
  const actionLabel = action === 'deleted' ? 'deleted' : 'updated';

  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:14px;line-height:1.6;color:#0f172a;">
      <p>Hello ${summary.requesterName || 'there'},</p>
      <p>Your device/material request <strong>${summary.requestNumber}</strong> was ${actionLabel}${actorName ? ` by ${actorName}` : ''
    }.</p>
      ${renderList([
        { label: 'Request #', value: summary.requestNumber, emphasize: true },
        { label: 'Priority', value: summary.priority },
        { label: 'Category', value: summary.category },
        { label: 'Quantity', value: summary.quantity },
      ])}
      ${link
    ? `<p style="margin-top:16px;">View request: <a href="${link}" style="color:#0ea5e9;">${link}</a></p>`
    : ''
  }
      <p style="margin-top:24px;">Regards,<br/>QMS Notifications</p>
    </div>
  `;

  return { html, text: stripHtml(html), requestNumber: summary.requestNumber };
};

const buildChangeTeamsMessage = ({
  request,
  action,
  actorName,
}: {
  request: DeviceRequestInput;
  action: 'updated' | 'deleted';
  actorName?: string;
}) => {
  const summary = buildSummary(request);
  const link = buildRequestLink(request);
  const label = action === 'deleted' ? 'Request deleted' : 'Request updated';
  const lines = [
    `${label}: ${summary.requestNumber}`,
    `Category: ${summary.category}`,
    `Quantity: ${summary.quantity}`,
    `Priority: ${summary.priority}`,
  ];

  if (actorName) {
    lines.push(`By: ${actorName}`);
  }
  if (link) {
    lines.push(`View in QMS: ${link}`);
  }

  return lines.join('\n');
};

export const notifyRequesterRequestChanged = async ({
  request,
  action,
  actor,
}: {
  request: DeviceRequestInput;
  action: 'updated' | 'deleted';
  actor?: any;
}) => {
  if (!request) return;

  const actorName = buildActorName(actor);
  const requesterEmail = await fetchRequesterEmail(request?.requested_by as Types.ObjectId);

  if (isMailEnabled() && requesterEmail) {
    const { html, text, requestNumber } = buildChangeEmail({ request, action, actorName });
    await sendMail({
      to: requesterEmail,
      subject: `[QMS] Your device/material request ${requestNumber} was ${action}`,
      html,
      text,
    });
  }

  const storeWebhook = config.integrations.storeWebhookUrl;
  if (storeWebhook) {
    const message = buildChangeTeamsMessage({ request, action, actorName });
    try {
      await sendTeamsNotification('Device/Material Request Update', message, {
        webhookUrl: storeWebhook,
      });
    } catch (error) {
      console.error('Change notification to Teams failed:', error);
    }
  }
};
