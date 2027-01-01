import {createHash} from 'node:crypto';
import {z} from 'zod/v3';
import {AccountInput,Currency,Day,Interpretation,Money,TransactionKind,scrubLine,safeLabel,ExtractionFlag} from '@fin/api-contracts';
import {decimalToMinor} from '@fin/statement-parser';
import {checkSources} from '@fin/financial-engine';

const dollars=z.union([z.string().max(18),z.number().finite()]).transform(v=>decimalToMinor(String(v))).pipe(Money).nullish();
const words=z.string().max(240).nullish();
const financial=['openingBalance','closingBalance','interestCharges','minimumPayment','outstandingDebt'] as const;
const Page=z.object({
  accountType:AccountInput.shape.label.nullish(),currency:Currency.nullish(),
  from:Day.nullish(),to:Day.nullish(),paymentDue:Day.nullish(),
  openingBalance:dollars,closingBalance:dollars,interestCharges:dollars,minimumPayment:dollars,outstandingDebt:dollars,
  rows:z.array(z.object({date:Day.nullish(),merchant:words,description:words,amount:dollars,
    kind:TransactionKind.nullish()}).strict()).max(200),
}).strict();
export const Draft=Interpretation.omit({observations:true});
export type Facts=z.infer<typeof Draft>;
export const RecordItem=z.object({id:z.string().uuid(),accountId:z.string().uuid().nullable(),facts:Draft,
  approved:z.boolean(),flags:z.array(ExtractionFlag).max(4)}).strict();
export type Item=z.infer<typeof RecordItem>;
export type Filter=(label:string)=>string;


export function parsePage(raw:string,source:string,filter:Filter,page:number){
  const data=Page.parse(JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*/,'').replace(/\s*\x60{3}$/,'')));
  const text=source.replace(/\s+/g,' ').toUpperCase();
  function label(v?:string|null){
    if(!v||!text.includes(v.toUpperCase()))return null;
    const cleaned=filter(v).replace(/\[removed\]/g,' ').trim();
    const safe=scrubLine(cleaned).replace(/\[removed\]/g,' ').replace(/\s+/g,' ').trim();
    return text.includes(safe.toUpperCase())?safeLabel(safe):null;
  }
  const rows=data.rows.map((r,i)=>{
    const merchant=label(r.merchant),description=label(r.description);
    return {page,line:i+1,merchant,description,amount:r.amount??null,date:r.date??null,kind:r.kind??null,
      category:'other' as const,reason:!merchant||!description?'merchant' as const:'purpose' as const};
  });
  return {data,rows,source};
}

export function combine(pages:ReturnType<typeof parsePage>[]):Item{
  const flags=new Set<Item['flags'][number]>();
  function merge(key:keyof typeof pages[number]['data']){
    const values=new Set(pages.map(p=>p.data[key]).filter(x=>x!=null));
    if(values.size>1){flags.add('conflict');return null;}
    return [...values][0]??null;
  }
  const facts=Draft.parse({accountType:merge('accountType'),currency:merge('currency'),from:merge('from'),to:merge('to'),
    totalDebits:null,totalCredits:null,paymentDue:merge('paymentDue'),
    ...Object.fromEntries(financial.map(k=>[k,merge(k)])),rows:pages.flatMap(p=>p.rows)});
  // Validate against the actual PDF text layer, never a second model transcription.
  const sources=pages.map(p=>[p.source.replace(/\s+/g,' ')]);
  const checked=checkSources({...facts,observations:[]},sources,true);
  if(checked.observations.length)flags.add('unverified');
  const {observations,...result}=checked;
  if(result.rows.some(r=>!r.date||!r.amount||!r.merchant||!r.kind))flags.add('uncertain');
  if(!result.from||!result.to||result.openingBalance===null||result.closingBalance===null)flags.add('missing');
  return {facts:result,flags:[...flags],id:identity(result),accountId:null,approved:false};
}
export {safeLabel};
function identity(facts:Facts){
  const hash=createHash('sha256').update(JSON.stringify(facts)).digest('hex');
  return [hash.slice(0,8),hash.slice(8,12),'8'+hash.slice(13,16),'a'+hash.slice(17,20),hash.slice(20,32)].join('-');
}
