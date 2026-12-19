import { config, isTest } from './config.js';

export type Mail = { to: string; subject: string; text: string };

/** Messages "sent" during tests, so they can read the codes. */
export const testOutbox: Mail[] = [];

/**
 * Transactional e-mail. In development it prints the message in the API terminal (no account needed).
 * In production: MAIL_PROVIDER=brevo (brevo.com, free 300/day, sender confirmed in Brevo) or resend (needs a domain).
 * Both send over HTTPS: Render's free plan blocks SMTP ports. Keys stay only on the server.
 */
export async function sendMail(mail: Mail): Promise<void> {
  if (isTest) { testOutbox.push(mail); return; }
  // Demo accounts use example.com, a domain that never receives mail: nothing to send.
  if (mail.to.toLowerCase().endsWith('@example.com')) { console.log('✉️ Conta demo (example.com): e-mail não enviado.'); return; }
  if (config.MAIL_PROVIDER === 'brevo') {
    const { name, email } = parseFrom(config.MAIL_FROM);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': config.BREVO_API_KEY!, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name, email }, to: [{ email: mail.to }], subject: mail.subject, textContent: mail.text }),
      signal: AbortSignal.timeout(10_000),
    });
    // Brevo's reason (no secrets in it), e.g. sender not confirmed or IP not authorised.
    if (!res.ok) throw new Error(`Envio de e-mail falhou (Brevo ${res.status}): ${(await res.text().catch(() => '')).slice(0, 300)}`);
    console.log(`✉️  E-mail aceito pelo Brevo: "${mail.subject}" para ${maskEmail(mail.to)}`);
    return;
  }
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

/** "StayOn <voce@gmail.com>" → name and address. */
export function parseFrom(from: string): { name: string; email: string } {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return m ? { name: m[1] || 'StayOn', email: m[2].trim() } : { name: 'StayOn', email: from.trim() };
}

/** "larissa@gmail.com" → "la***@gmail.com" (logs never carry the full address). */
const maskEmail = (e: string) => e.replace(/^(.{0,2}).*@/, '$1***@');
