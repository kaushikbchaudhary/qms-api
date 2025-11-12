import { sendMail, isMailEnabled } from '../../../../services/mailService';
import config from '../../../../utils/config';

export const sendPasswordResetEmail = async ({
  email,
  name,
  token,
}: {
  email: string;
  name?: string;
  token: string;
}) => {
  if (!isMailEnabled()) return;
  if (!email || !token) return;

  const link = `${config.app.passwordResetUrl}${
    config.app.passwordResetUrl.includes('?') ? '&' : '?'
  }token=${encodeURIComponent(token)}`;

  const safeName = name || 'there';
  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;font-size:14px;line-height:1.6;color:#0f172a;">
      <p>Hello ${safeName},</p>
      <p>We received a request to reset your password for the QMS portal. If this was you, please click the button below within the next hour.</p>
      <p style="margin:24px 0;">
        <a href="${link}" style="display:inline-block;padding:12px 20px;background:#111827;color:#fff;text-decoration:none;border-radius:6px;">
          Reset password
        </a>
      </p>
      <p>If the button doesn’t work, copy and paste this link into your browser:</p>
      <p style="word-break:break-all;color:#2563eb;">${link}</p>
      <p style="margin-top:24px;">If you didn’t request this reset, you can safely ignore this email.</p>
      <p style="margin-top:24px;">Regards,<br/>QMS Support</p>
    </div>
  `;

  await sendMail({
    to: email,
    subject: 'Reset your QMS password',
    html,
    text: `Hello ${safeName},

We received a request to reset your password for the QMS portal. Use the link below within the next hour:
${link}

If you didn’t request this, you can ignore this email.

Regards,
QMS Support`,
  });
};
