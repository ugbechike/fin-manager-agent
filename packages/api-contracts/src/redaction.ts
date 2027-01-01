// Re-run the same checks on the exact preview and at the server boundary.
const rules:[string,RegExp][]=[
  ['contact',/\S+@\S+|(?:https?:\/\/|www\.)\S+|\+?\d?[\s.-]*\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}\b/gi],
  ['address',/\b(?:p\.?\s*o\.?\s*box\s*\d+|\d{1,5}\s+(?:[\p{L}.-]+\s+){1,5}(?:st|street|ave|avenue|road|rd|drive|dr|lane|blvd|court|way|crescent|boulevard)|[a-z]\d[a-z]\s?\d[a-z]\d)\b/giu],
  ['reference',/\b(?:IBAN|BIC|SWIFT|passport|tax id|licen[cs]e|social insurance number)\s*[:#-]?\s*[a-z0-9-]+/gi],
  ['reference',/(?:\b(?:ref(?:erence)?|auth(?:orization)?|confirmation|trace|customer|invoice|order|transaction id|membership|member|sin|ssn)\b\s*(?:no\.?|id|number)?\s*[:#-]?\s*[\w-]+|#\s*[\w-]+|\*{2,}[\w-]+)/gi],
  ['number',/\b\d{3,4}[- ]\d{3,4}\b(?![-./]\d)/g],
  ['number',/\b(?:\d[ -]?){8,}\d\b|(?:[xX*]{2,}[- ]?)?\d{5,}|\b(?=[a-z\d-]*\d{3})[a-z]+[\da-z-]{4,}\b/gi],
  ['number',/\b(?:branch|routing|transit|account|acct|card)\s*(?:no\.?|number|ending(?: in)?|#)?\s*[:#-]?\s*[\dx*-]+/gi],
  ['person',/\b(?:mr|mrs|ms|miss|dr)\.?\s+[\p{L}'-]+(?:\s+[\p{L}'-]+){1,3}/giu],
  ['person',/\b(?:e-?transfer|interac transfer|transfer (?:to|from)|sent to|received from|payee)\b(?:\s+[\p{L}'*-]+)+/giu],
];
export function scrubLine(input:string,counts:Record<string,number>={}){
  let text=input.normalize('NFKC').replace(/\s+/gu,' ').trim();
  if(/[\p{C}\uFFFD]|%PDF|\/(?:Annots|EmbeddedFile|JavaScript)|(?:^|\s)(?:ignore previous|system prompt|developer message)/iu.test(text))
    throw new Error('Unsafe content');
  text=text.replace(/\b\d{5,9}(?=\.\d{2}\b)/g,n=>n.replace(/\B(?=(\d{3})+(?!\d))/g,','));
  for(const [key,re] of rules)text=text.replace(re,match=>{
    counts[key]=(counts[key]??0)+1;
    return '[removed]';
  });
  return text.trim();
}
export function financialLine(text:string){
  return !!text&&!/\b(?:account holder|mailing address|prepared for|customer name|branch no|home address|cardholder|address|client name)\b/i.test(text)&&
    /(?:\d[.,]\d\d\b|\d{1,4}[-/]\d{1,2}[-/]\d{1,4}|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*\d{1,2}(?:\/\d{2,4}|,\s*\d{4})|\b(?:statement|description|activity|withdrawals?|deposits?|amount|balance|minimum payment|payment due|interest|debits?|credits?|chequing|checking|savings|credit card|line of credit|CAD|USD|currency|totals?|foreign currency|exchange rate)\b)/i.test(text);
}
export function safeLine(text:string){
  try{return text==='[removed]'||(financialLine(text)&&scrubLine(text)===text&&!/@|\d{5,}|[A-Za-z0-9+/]{40,}|(?:\d{3,4}[ |*-]{1,5}){2,}\d{3,4}\b/.test(text));}
  catch{return false;}
}
