// Last line of defence for the assistant: strips contact details that people typed
// into free text (a job description, a question), and writes the audit log.
import { recordEvent } from './audit-store.js';

export const RESTRICTED_MESSAGE =
  'The assistant cannot share personal or private information such as phone numbers, email addresses or other contact details.';

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu;
// Starts with + or 0 and has 9–16 digits. Dates, salaries and decimals do not match.
const PHONE = /(?<![\w.+])(?:\+\(?\d|\(?0\d)(?:[\s().-]{0,2}\d){7,14}(?!\w)/g;

export const redactText = s => s.replace(EMAIL, '[email removed]').replace(PHONE, '[phone removed]');

/** Redacts every string inside rows returned by PostgreSQL. */
export function redact(value) {
  if (typeof value === 'string') return redactText(value);
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object' && !(value instanceof Date))
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [redactText(k), redact(v)]));
  return value;
}

/** One line per request: who, what was decided, why. Never the question, the SQL or the data. */
export function audit(req, session, outcome, details = {}) {
  console.log('[chatbot-audit]', JSON.stringify({
    at: new Date().toISOString(), session: session.id, role: session.role, ip: req.ip, outcome, ...details,
  }));
  if (outcome !== 'answered')
    recordEvent({ role: session.role, action: `chatbot_${outcome}`, resource: 'nl2sql', reason: details.reason, persist: outcome === 'denied' });
}
