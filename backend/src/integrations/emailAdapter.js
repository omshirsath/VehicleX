import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.smtp.host) return null;
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    socketTimeout: 5000,
  });
  return transporter;
}

export async function sendTransactionalEmail({ to, subject, text }) {
  if (!to) {
    throw new Error('Recipient email is missing');
  }
  const smtp = getTransporter();
  if (!smtp) {
    // Dev / test safe transport: structured log without leaking secrets
    logger.info('Simulated email dispatched', {
      toDomain: String(to).split('@')[1] || 'unknown',
      subject,
    });
    return { simulated: true, messageId: `sim-${Date.now()}` };
  }
  const info = await smtp.sendMail({
    from: env.smtp.from,
    to,
    subject,
    text,
  });
  return { simulated: false, messageId: info.messageId };
}
