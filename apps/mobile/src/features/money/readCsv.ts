import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { previewStatement,readTable,type LocalTable } from '@fin/statement-parser';
import type { AccountType } from '@fin/api-contracts';

function isPickerCopy(uri: string) {
  // iOS Expo picker uses UIDocumentPicker(asCopy: true), even with cache copies off.
  const normalize = (s: string) => s.replace(/^file:\/\/\/private\/var\//, 'file:///var/');
  const documents = normalize(Paths.document.uri).replace(/\/$/, '');
  if (!documents.endsWith('/Documents')) return false;
  const path = normalize(uri);
  const root = documents.slice(0,-'Documents'.length);
  return (path.startsWith(root + 'tmp/') || path.startsWith(documents + '/Inbox/')) &&
    !/\/\.\.?\/|%2e|%2f|%5c|\\|[?#]/i.test(path);
}

type Asset=DocumentPicker.DocumentPickerAsset;
export type Preview=ReturnType<typeof previewStatement>;
export type Selection={index:number;preview?:Preview;table?:LocalTable;error?:string};

async function consume(asset:Asset,currency:AccountType['currency'],skip:boolean) {
  const web=asset.file;
  const owned=!web && Platform.OS==='ios' && isPickerCopy(asset.uri);
  const content=Platform.OS==='android' && asset.uri.startsWith('content://');
  if(!web && !owned && !content)throw new Error('Unsupported source');
  const native=web?undefined:new File(asset.uri);
  try {
    if(skip)return;
    const file=web??native!;
    const pdf=/\.pdf$/i.test(asset.name);
    const limit=pdf?8_000_000:1_000_000;
    if(pdf&&(file.size>limit||(asset.size??0)>limit))throw new Error('PDF_LIMIT');
    if(!/\.(csv|pdf)$/i.test(asset.name)||!file.size||file.size>limit||(asset.size??0)>limit)throw new Error('Unsupported document');
    if(pdf){
      if(!owned)throw new Error('PDF_PLATFORM');
      const reader=requireOptionalNativeModule<{extract:(uri:string)=>Promise<string>}>('StillPDF');
      if(!reader)throw new Error('Unsupported document');
      const text=await reader.extract(asset.uri);
      // Extract candidates independently. A strict match can pre-fill the account step.
      const table=readTable(text,currency);
      try{
        const preview=previewStatement('pdf',text,currency);
        if(!table.blocked&&preview.draft.transactions.length===table.rows.length)return {preview};
      }catch{ /* Leave unresolved fields for review on this device. */ }
      return {table};
    }
    return {preview:previewStatement('csv',await file.text(),currency)};
  } finally {
    if(owned)native?.delete();
    if(web && asset.uri.startsWith('blob:'))URL.revokeObjectURL(asset.uri);
  }
}
export async function readLocalCsv(account: AccountType) {
  const selection = await DocumentPicker.getDocumentAsync({
    type: ['text/csv','text/plain','application/vnd.ms-excel'], copyToCacheDirectory: false,
    multiple: false, base64: false,
  });
  if (selection.canceled) return null;
  const result=await consume(selection.assets[0],account.currency,false);
  return result?.preview?.draft ?? null;
}
const messages=new Map([
  ['PDF_PASSWORD','Password not accepted. Check the PDF password from your bank and select the file again.'],
  ['PDF_CANCELLED','Unlock cancelled. Select this file again to retry.'],
  ['PDF_IMAGE','A page has no readable text. Choose a digital statement or export CSV.'],
  ['PDF_RESTRICTED','This document does not allow copying text. Request an accessible copy or export CSV.'],
  ['PDF_INVALID','Unable to open this PDF. Download it again from your bank.'],
  ['PDF_LIMIT','Use a smaller statement (up to 8 MB, 40 pages and 2,000 entries).'],
  ['PDF_PLATFORM','PDF import requires the Still iOS app. You can also choose CSV.'],
  ['PDF_DATE_PERIOD','The statement period is missing or unreadable. Select the original PDF with the first page included.'],
  ['PDF_DATE_RANGE','A date falls outside the statement period or is invalid. Check the dates in this file.'],
  ['PDF_DATE_CONFLICT','This PDF shows conflicting statement periods. Choose one statement per file.'],
  ['PDF_DATE_POSTING','A card entry is missing its posting date. Try the bank’s CSV export.'],
  ['PDF_DATE_ROW','Still could not match an amount to a dated row. Try the bank’s CSV export.'],
  ['PDF_DATE','The date format or statement period is ambiguous. Check the original dates or use CSV.'],
  ['PDF_BALANCES','Could not find both starting and ending balances. Try the full statement or CSV.'],
  ['PDF_COLUMNS','Could not tell deposits from withdrawals. Try a CSV with signed amounts.'],
  ['PDF_CONFLICT_ACCOUNT_TYPE','The PDF shows different account types. Choose one account per file.'],
  ['PDF_CONFLICT_CURRENCY','The PDF shows different account currencies. Choose one currency per file.'],
  ['PDF_CONFLICT_OPENING_BALANCE','The starting balances disagree. Check the PDF pages.'],
  ['PDF_CONFLICT_CLOSING_BALANCE','The ending balances disagree. Check the PDF pages.'],
  ['PDF_CONFLICT_MINIMUM_PAYMENT','The PDF shows conflicting minimum payments.'],
  ['PDF_CONFLICT_INTEREST_CHARGES','The PDF shows conflicting interest totals.'],
  ['PDF_MISMATCH_TOTALS','The printed totals do not match the transactions. Check for missing pages.'],
  ['PDF_MISMATCH','The transactions do not match the balances. Check the full statement or export CSV.'],
]);
function errorCode(error:unknown){
  return (error as {code?:string})?.code??(error instanceof Error?error.message:'');
}
function pdfProblem(error:unknown){
  return messages.get(errorCode(error))??'Still could not read this transaction layout. Try a CSV export from your bank.';
}
export function groupBatch(batch:Selection[]){
  const ready=batch.filter(item=>item.preview||item.table);
  const failures=batch.filter(item=>!item.preview&&!item.table);
  return {ready,failures};
}
export async function pickStatements(currency:AccountType['currency'],progress:(n:number,total:number)=>void){
  const selection=await DocumentPicker.getDocumentAsync({multiple:true,base64:false,copyToCacheDirectory:false,
    type:['text/csv','text/plain','application/vnd.ms-excel','application/pdf']});
  if(selection.canceled)return [];
  const results:Selection[]=[];
  const total=selection.assets.length;
  const invalid=total>10;
  for(const [index,asset] of selection.assets.entries()){
    try{
      progress(index+1,total);
      const preview=await consume(asset,currency,invalid);
      if(preview)results.push({index,...preview});
    }catch(error){
      const pdf=/\.pdf$/i.test(asset.name);
      results.push({index,error:pdf?pdfProblem(error):
        'Choose a CSV under 1 MB with date and signed amount columns. Use one account per file.'});
    }
  }
  if(invalid)throw new Error('Select up to ten documents at once.');
  return results;
}
