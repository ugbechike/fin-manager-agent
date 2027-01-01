import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {state} from './vault';
import {showJson} from './preview';
import {seal,previewData} from './export';
import type {Item} from './extract';
import {review} from './review';
import {ask,privateScreen,write} from './terminal';
import {report} from './process';

export function exportPassword(){
  for(;;){
    const password=ask('Choose a password to unlock the export on iPhone (16–256 characters):',true);
    const length=password.normalize('NFC').length;
    if(length<16||length>256){report('Please use 16 to 256 characters.');continue;}
    if(password===ask('Confirm password:',true))return password;
    report('Passwords did not match. Try again.');
  }
}

export function checkLabels(items:Item[]){
  const labels=[...new Set(items.flatMap(i=>i.facts.rows.flatMap(r=>[r.merchant,r.description])).filter(Boolean))];
  const action=privateScreen(()=>{
    const size=Math.max(1,Math.floor(((process.stdout.rows||24)-5)/2));
    for(let offset=0;;){
      write('\x1b[2J\x1b[HCheck business names and descriptions for personal details.\n');
      write(labels.slice(offset,offset+size).join('\n')+'\n');
      const last=offset+size>=labels.length;
      const answer=ask(last?'SAVE if safe · JSON to preview · EDIT to change details · CANCEL to stop':
        'Press Return for more, EDIT to change details or CANCEL to stop.').toUpperCase();
      if(last&&answer==='JSON'){showJson(previewData(items));continue;}
      if(answer==='CANCEL'||answer==='EDIT'||(last&&answer==='SAVE'))return answer;
      if(!last&&!answer)offset+=size;
    }
  });
  if(action==='EDIT')review(items,()=>{},true);
  if(action==='SAVE')for(const item of items)item.approved=true;
  return !!items.length&&items.every(i=>i.approved);
}

export function finishFolder(items:Item[],password:string){
  if(!checkLabels(items)){report('Cancelled. No export saved.');return;}
  const name=process.env.STILL_STAGE;
  if(!name||!/^Still-[a-f0-9-]{36}\.json$/.test(name))throw Error();
  writeFileSync(join(state,name),seal(items,password),{flag:'wx',mode:0o600,flush:true});
}
