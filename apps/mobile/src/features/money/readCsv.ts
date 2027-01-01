import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { previewStatement } from '@fin/statement-parser';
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
export type Selection={index:number;preview?:Preview;error?:string};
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
    if(!/\.(csv|pdf)$/i.test(asset.name)||!file.size||file.size>limit||(asset.size??0)>limit)throw new Error('Unsupported document');
    if(pdf){
      if(!owned)throw new Error('Unsupported document');
      const reader=requireOptionalNativeModule<{extract:(uri:string)=>Promise<string>}>('StillPDF');
      if(!reader)throw new Error('Unsupported document');
      return previewStatement('pdf',await reader.extract(asset.uri),currency);
    }
    return previewStatement('csv',await file.text(),currency);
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
  return result?.draft ?? null;
}
export async function pickStatements(currency:AccountType['currency'],progress:(n:number,total:number)=>void){
  const selection=await DocumentPicker.getDocumentAsync({multiple:true,base64:false,copyToCacheDirectory:false,
    type:['text/csv','text/plain','application/vnd.ms-excel','application/pdf']});
  if(selection.canceled)return [];
  const results:Selection[]=[];
  const total=selection.assets.length;
  for(const [index,asset] of selection.assets.entries()){
    try{
      progress(index+1,total);
      const preview=await consume(asset,currency,total>10);
      if(preview)results.push({index,preview});
    }catch{
      const pdf=/\.pdf$/i.test(asset.name);
      results.push({index,error:pdf?'Use a text PDF with dated rows and both balances, or export CSV. Scans and locked PDFs cannot be read.':
        'Choose a CSV under 1 MB with date and signed amount columns. Use one account per file.'});
    }
  }
  if(total>10)throw new Error('Select up to ten documents at once.');
  return results;
}
