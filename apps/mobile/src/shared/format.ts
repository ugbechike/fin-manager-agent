import { ApiError } from '@fin/api-client';
export function money(value: number, currency = 'CAD') {
  return new Intl.NumberFormat('en-CA', { style: 'currency', currency }).format(value / 100);
}
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function minorUnits(value: string) {
  if (!/^-?\d+(\.\d{1,2})?$/.test(value.trim())) throw new Error('Enter an amount with at most two decimal places.');
  const negative = value.startsWith('-');
  const [whole, fraction = ''] = value.replace('-', '').split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(amount)) throw new Error('Amount is too large.');
  return negative ? -amount : amount;
}
export function safeError(error: unknown) {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return error.message;
  return error instanceof Error && error.name === 'ZodError'
    ? 'Please check the form values, dates, and required fields.'
    : 'Unable to save. Check your connection and values, then try again.';
}
