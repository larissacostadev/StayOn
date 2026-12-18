import { config, isTest } from './config.js';

export type Mail = { to: string; subject: string; text: string };

/** Messages "sent" during tests, so they can read the codes. */
export const testOutbox: Mail[] = [];

/**
 * Transactional e-mail. In development it prints the message in the API terminal (no account needed).
 * In production, MAIL_PROVIDER=resend uses resend.com (free tier) with RESEND_API_KEY, kept only on the server.
 */
export async function sendMail(mail: Mail): Promise<void> {
  if (isTest) { testOutbox.push(mail); return; }
  if (config.MAIL_PROVIDER === 'resend') {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${config.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: config.MAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Envio de e-mail falhou (${res.status}).`);
    return;
  }
  const line = '─'.repeat(52);
  console.log(`\n${line}\n✉️  E-mail (modo desenvolvimento, não foi enviado de verdade)\nPara: ${mail.to}\nAssunto: ${mail.subject}\n\n${mail.text}\n${line}\n`);
}
