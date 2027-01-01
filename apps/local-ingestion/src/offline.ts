import {previewFile} from './preview';
import {exportPassword,finishFolder} from './folder';
import {benchmark} from './doctor';
import {verify} from './runtime';
import {files,processPdf,report} from './process';
import {review} from './review';
import {ask} from './terminal';
import {consolidate,writeExport} from './export';
import {state,vault} from './vault';
import {validate} from './validation';
import type {Item} from './extract';

async function main(){
  const [mode,...args]=process.argv.slice(2);
  if(mode==='preview'){previewFile(args[1]);return;}
  const store=vault();
  if(mode==='cancel'){
    if(ask('Type DELETE to discard only the encrypted review batch:')==='DELETE')store.clear();
    return;
  }
  if(mode==='export'){
    const items=store.load(ask('Review passphrase:',true));
    if(!items.every(i=>i.approved)){report('Run ingest:review and check privacy for every statement first.');process.exitCode=1;return;}
    try{consolidate(items);}catch{
      report('Check the account groups for conflicting currencies or types, and remove any private labels in ingest:review.');
      process.exitCode=1;return;
    }
    const password=ask('New export password (16–256 characters):',true);
    if(password!==ask('Repeat export password:',true))throw Error();
    const file=writeExport(items,password,state);
    report('Encrypted export saved to '+file);
    store.clear();
    return;
  }
  await verify();
  if(mode==='doctor'){benchmark();return;}
  if(mode==='review'){
    const key=ask('Review passphrase:',true);
    const items=store.load(key);
    review(items,()=>items.length?store.save(items,key):store.clear());
    report(items.length&&items.every(i=>i.approved)?'Ready for ingest:export.':'Review closed.');
    return;
  }
  const folder=mode==='folder';
  if(mode!=='local'&&!folder)throw Error();
  if(!folder&&store.exists()){report('Finish the current batch with ingest:review and ingest:export, or use ingest:cancel.');process.exitCode=1;return;}
  let list;
  try{list=files(args);}catch{report('Choose an accessible folder with 1 to 15 PDF files.');process.exitCode=1;return;}
  report('Documents discovered: '+list.length);
  const key=folder?exportPassword():ask('New private review passphrase (16+ characters):',true);
  if(!folder&&(key.length<16||key!==ask('Repeat passphrase:',true)))throw Error();
  const items:Item[]=[];
  let skipped=0;
  for(const [i,path] of list.entries()){
    report('Processing document '+(i+1)+'/'+list.length);
    let item;
    try{item=processPdf(path);}
    catch{report('Document failed local verification and was excluded.');continue;}
    if(items.some(other=>other.id===item.id)){skipped++;report('Identical extraction skipped.');continue;}
    items.push(item);
    if(!folder)store.save(items,key);
    try{validate(item);report('Reconciled · verification required.');}
    catch{report('Unresolved · correct in review.');}
  }
  report(items.length+' statements awaiting review · '+skipped+' identical · '+(list.length-items.length-skipped)+' failed · nothing transmitted.');
  if(!items.length)process.exitCode=1;
  else if(folder)finishFolder(items,key);
}
main().catch(()=>{
  report('Stopped safely. Check the sandbox, pinned installation, memory, PDF selection and encrypted batch. No upload attempted.');
  process.exitCode=1;
});
