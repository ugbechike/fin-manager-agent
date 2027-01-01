// Symbol keys stay outside JSON, even if a batch preview is serialized.
export const localWords=Symbol('local merchant words');

// Read a bounded business prefix, never a directory lookup or a purpose prediction.
export function merchantWords(value?:string):string[]{
  if(!value||/[\r\n]|^\s*[=+@-]/.test(value))return [];
  const text=value.slice(0,160).normalize('NFKC').toUpperCase()
    .replace(/(?:\b[A-Z](?=\d)|\d|[#@]|\.COM\b|\.CA\b|_[FV]\b).*$/u,'')
    .replace(/[^\p{L}&+'-]+/gu,' ').trim()
    .replace(/^(?:(?:POS|VISA|DEBIT|PURCHASE|RECURRING|ONLINE|SQ|TST|PAYMENT)(?: |$))+/,'');
  if(/\b(?:E-?TRANSFER|TRANSFER|INTERAC|PAYEE|PAYROLL|DEPOSIT|REMITTANCE|EFT|CHEQUE|IGNORE|INSTRUCTIONS|SYSTEM|PROMPT)\b/.test(text))return [];
  const words:string[]=[];
  for(const word of text.split(' ')){
    if(words.length===6 || !word || word.length>20 || [...words,word].join(' ').length>64 ||
      /^(REF|REFERENCE|AUTH|ACCT|ACCOUNT|CARD|NUMBER|TEL|PHONE|ORDER|ID|FOREIGN|FROM|TO|STREET|ROAD|AVE|AVENUE|PRIVATE|SECRET|UNKNOWN)$/.test(word))break;
    words.push(word);
  }
  return words.some(w=>/\p{L}/u.test(w))?words:[];
}
