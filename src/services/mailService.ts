import nodemailer from 'nodemailer';
import config from '../utils/config';

type MailPayload = {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
};

const smtpConfig = config.email.smtp ?? {};

const isSmtpConfigured =
  Boolean(smtpConfig.host) &&
  Boolean(smtpConfig.user) &&
  Boolean(smtpConfig.pass) &&
  Boolean(smtpConfig.from);

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

const getTransporter = () => {
  if (!isSmtpConfigured) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.port ?? 587,
      secure: smtpConfig.secure ?? (smtpConfig.port === 465),
      auth: {
        user: smtpConfig.user,
        pass: smtpConfig.pass,
      },
    });
  }
  return transporter;
};

export const sendMail = async ({
  to,
  subject,
  html,
  text,
}: MailPayload) => {
  const transport = getTransporter();
  if (!transport) {
    console.warn(
      '[mail] SMTP configuration is missing. Skipping email delivery:',
      subject,
    );
    return;
  }

  const recipients = Array.isArray(to) ? to.filter(Boolean) : [to];
  if (recipients.length === 0) {
    console.warn('[mail] No recipients supplied for email:', subject);
    return;
  }

  try {
    await transport.sendMail({
      from: smtpConfig.from,
      to: recipients.join(','),
      subject,
      html,
      text: text ?? html?.replace(/<[^>]+>/g, ' ') ?? '',
    });
  } catch (error) {
    console.error('[mail] Failed to send email:', subject, error);
  }
};

export const isMailEnabled = () => isSmtpConfigured;
