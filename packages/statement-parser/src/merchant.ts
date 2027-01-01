import { Merchant } from '@fin/api-contracts';

const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9+&]+/g, ' ').trim();
const aliases = new Map<string, typeof Merchant._type>([
  ...Merchant.options.map(value => [clean(value), value] as const),
  ['AMZN MKTP','Amazon'], ['AMZN PRIME','Amazon Prime'], ['APPLE COM BILL','Apple'],
  ['UBER TRIP','Uber'], ['UBER EATS','Uber Eats'], ['NETFLIX COM','Netflix'],
  ['SPOTIFY AB','Spotify'], ['WAL MART','Walmart'], ['DISNEY PLUS','Disney+'],
]);
const prefixes = [...aliases.keys()].sort((a,b) => b.length - a.length);
export function merchantName(value?: string) {
  if (!value || /[\r\n]|^\s*[=+@-]/.test(value)) return;
  const text = clean(value).replace(/^(?:(?:POS|VISA|DEBIT|PURCHASE|RECURRING|ONLINE|SQ|TST|PAYMENT) )+/, '');
  const match = prefixes.find(key => text === key || text.startsWith(key + ' '));
  // Emit a catalog literal only. No substring of the original is returned.
  return match ? aliases.get(match) : undefined;
}
