import { Day } from './domain';
// Fail locally before transport and again at the API boundary. This is a conservative
// accidental-paste guard, not a claim to detect every form of personal information.
export function isSafeConversation(message: string): boolean {
  const identifiers = message.replace(/\b\d{4}-\d{2}-\d{2}\b/g, value => Day.safeParse(value).success ? '' : value);
  if (/\b(?:\d[ -]?){8,}\b/.test(identifiers)) return false;
  if (/\b[A-Z]{2}\d{2}[A-Z0-9 ]{10,30}\b/i.test(message)) return false;
  if (/\b(?:account|card|routing|transit)\s*(?:number|no\.?|#|:)\s*\S+/i.test(message)) return false;
  if (/\b[^\s@]+@[^\s@]+\.[^\s@]+\b/.test(message)) return false;
  if (/%PDF-|data:application\/pdf|JVBERi0/i.test(message) || message.trimStart().startsWith('%PDF')) return false;
  if (/(?:^|[,;\t])\s*"?date"?\s*[,;\t].*amount/im.test(message)) return false;
  if (/\d{4}-\d{2}-\d{2}[" ]*[,;\t]\s*"?[+-]?\d/.test(message)) return false;
  const lines = message.split(/\r?\n/);
  if (lines.length >= 2 && lines.filter(line => /[,;\t]/.test(line)).length > 1) return false;
  return true;
}
