import {z} from 'zod/v3';
import {ReviewedDocument} from './documents';
import {scrubLine} from './redaction';
export function safeLabel(value:string){
  let text;
  try{text=scrubLine(value);}catch{return null;}
  if(text!==value||!text.trim()||text.length>120||
    /\d{3}|\[removed\]|[@<>:|=\\]|https?|\b(?:ignore|previous|prompt|send|upload|system|instructions?|secret|address|account|transfer|payee|contact|email|phone|passport|statement)\b/iu.test(text)||
    !/^[\p{L}\p{M}\d &.'’+*/()-]+$/u.test(text))return null;
  return text;
}

export const ExtractionFlag=z.enum(['conflict','missing','uncertain','unverified']);
const alias=z.number().int().min(1).max(15);
const amount=z.number().int().safe().nullable();
const facts=ReviewedDocument.shape.facts;
export const TransferFacts=facts.refine(f=>f.rows.every(row=>
  [row.merchant,row.description].every(s=>s===null||safeLabel(s)===s)));
const account=z.object({alias,accountType:facts.shape.accountType,currency:facts.shape.currency}).strict();
const statement=z.object({
  id:ReviewedDocument.shape.id,account:alias,facts:TransferFacts,
  flags:z.array(ExtractionFlag).max(4),
  reconciliation:z.object({status:z.enum(['balanced','mismatch','incomplete']),
    debits:amount,credits:amount,difference:amount}).strict()
}).strict();
export const StillExport=z.object({
  version:z.literal(1),accounts:z.array(account).min(1).max(15),statements:z.array(statement).min(1).max(15)
}).strict().refine(({accounts,statements})=>
  new Set(statements.map(s=>s.id)).size===statements.length&&
  new Set(statements.map(s=>s.account)).size===accounts.length&&
  accounts.every((a,i)=>a.alias===i+1)&&statements.every(s=>{
    const a=accounts[s.account-1];
    return a&&a.accountType===s.facts.accountType&&a.currency===s.facts.currency;
  }));
export type Transfer=z.infer<typeof StillExport>;
