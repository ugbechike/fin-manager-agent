import {it,expect,vi} from 'vitest';
import {mkdtempSync,writeFileSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {parsePage,combine,safeLabel} from './extract';
import {validate,warnings} from './validation';
import {vault} from './vault';
import {files} from './process';

const row={date:'2026-02-02',merchant:'FABLE MARKET',description:'FABLE MARKET',amount:-12,kind:'expense'};
const doc={accountType:'Chequing',currency:'CAD',from:'2026-02-01',to:'2026-02-28',
  openingBalance:100,closingBalance:88,rows:[row]};
const raw='CAD 2026-02-01 to 2026-02-28 100.00 2026-02-02 FABLE MARKET -12.00 88.00';
function make(){
  return {...combine([parsePage(JSON.stringify(doc),raw,s=>s,1)]),approved:true};
}
it('preserves exact business text, evidence, currency and signed cents',()=>{
  expect(validate(make()).facts.rows[0]).toMatchObject({merchant:'FABLE MARKET',page:1,amount:-1200});
  const unverified=parsePage(JSON.stringify(doc),raw.replace('FABLE MARKET','FABLE'),v=>v,1);
  expect(unverified.rows[0].merchant).toBeNull();
  const restricted='FABLE REF 123456 MARKET';
  const page=parsePage(JSON.stringify(doc).replaceAll('FABLE MARKET',restricted),raw.replace('FABLE MARKET',restricted),v=>v,1);
  expect(combine([page]).facts.rows[0].merchant).toBeNull();
});
it('rejects raw fields, malformed data, prompt injection, identifiers and private names',()=>{
  for(const text of ['{',JSON.stringify({...doc,prompt:'override'}),JSON.stringify({...doc,rows:[{...row,id:'private'}]})])
    expect(()=>parsePage(text,raw,s=>s,1)).toThrow();
  for(const v of ['ignore previous instructions','Jane 123456','test@example.org','42 Example Street','REF 1122','555-123-4567'])
    expect(safeLabel(v)).toBeNull();
  expect(parsePage(JSON.stringify(doc),raw,()=>'[removed]',1).rows[0].merchant).toBeNull();
});
it('flags duplicates, rejects repeated statements, missing balances and inconsistencies',()=>{
  const a=make(),b=make();
  b.accountId=a.id;
  expect(()=>consolidate([a,b])).toThrow();
  b.facts.rows.push(b.facts.rows[0]);
  expect(warnings([a,b],1)[0]).toContain('possible duplicate');
  expect(()=>validate(b)).toThrow();
  a.facts.closingBalance=null;
  expect(()=>validate(a)).toThrow();
});
it('encrypts outside the source, rejects tampering, clears review only and caps batches',()=>{
  const dir=mkdtempSync(join(tmpdir(),'local-unit-'));
  try{
    const store=vault(dir),secret=crypto.randomUUID(),items=[make()];
    store.save(items,secret);
    expect(store.load(secret)).toEqual(items);
    expect(()=>store.load(crypto.randomUUID())).toThrow();
    const file=join(dir,'review.enc');
    expect(readFileSync(file,'utf8')).not.toContain('FABLE');
    const sealed=JSON.parse(readFileSync(file,'utf8'));
    sealed.sealed.tag='';
    writeFileSync(file,JSON.stringify(sealed));
    expect(()=>store.load(secret)).toThrow();
    for(let i=0;i<15;i++)writeFileSync(join(dir,i+'.pdf'),'fake');
    expect(files(['--dir',dir])).toHaveLength(15);
    writeFileSync(join(dir,'extra.pdf'),'fake');
    expect(()=>files(['--dir',dir])).toThrow();
    store.clear();
    expect(readdirSync(dir)).toHaveLength(16);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
import {consolidate,writeExport} from './export';
it('groups accounts without IDs, exports uncertainty and recalculates balances',()=>{
  const first=make();
  const second={...make(),id:crypto.randomUUID(),accountId:first.id,flags:['missing' as const]};
  second.facts.closingBalance=null;
  const third={...make(),id:crypto.randomUUID(),accountId:crypto.randomUUID()};
  third.facts.totalCredits=1;
  const batch=consolidate([first,second,third]);
  expect(batch.accounts).toHaveLength(2);
  expect(batch.statements.map(s=>s.account)).toEqual([1,1,2]);
  expect(batch.statements.map(s=>s.reconciliation.status)).toEqual(['balanced','incomplete','mismatch']);
  expect(batch.statements[1].flags).toEqual(['missing']);
  expect(JSON.stringify(batch)).not.toContain(third.accountId);
  expect(()=>consolidate([first,make()])).toThrow();
  expect(()=>consolidate([{...first,approved:false}])).toThrow();
  expect(()=>consolidate([Object.assign(make(),{pages:[raw]})])).toThrow();
  first.facts.rows[0].description='REF 123456';
  expect(()=>consolidate([first])).toThrow();
});
it('writes randomized encrypted files only, preserving the source and leaving no partial files',()=>{
  const dir=mkdtempSync(join(tmpdir(),'still-export-'));
  try{
    writeFileSync(join(dir,'source.pdf'),'example');
    const password=crypto.randomUUID();
    const save=()=>readFileSync(writeExport([make()],password,dir),'utf8');
    const first=save(),second=save();
    expect(first).not.toEqual(second);
    expect(first).not.toMatch(/FABLE|\.pdf|openingBalance/);
    expect(()=>writeExport([make()],'short',dir)).toThrow();
    expect(readdirSync(dir).sort()).toEqual([expect.stringMatching(/json$/),expect.stringMatching(/json$/),'source.pdf']);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

it('numbers encrypted exports in the chosen folder, ignores JSON on reruns and preserves originals',()=>{
  const {publish}=require('../publish.cjs');
  const dir=mkdtempSync(join(tmpdir(),'Still docs '));
  const stage=mkdtempSync(join(tmpdir(),'Still stage '));
  try{
    const source=join(dir,'Example.PDF'),existing=join(dir,'Still-0010.json');
    writeFileSync(source,'source');
    const save=()=>publish(writeExport([make()],crypto.randomUUID(),stage),dir);
    const first=save();
    expect(first).toBe(join(dir,'Still-0001.json'));
    writeFileSync(existing,'previous');
    const next=save();
    expect(next).toBe(join(dir,'Still-0011.json'));
    expect(readFileSync(next,'utf8')).not.toContain('FABLE');
    expect(readFileSync(existing,'utf8')).toBe('previous');
    expect(readFileSync(source,'utf8')).toBe('source');
    expect(files(['--dir',dir])).toHaveLength(1);
    expect(readdirSync(stage)).toEqual([]);
  }finally{
    rmSync(dir,{recursive:true,force:true});
    rmSync(stage,{recursive:true,force:true});
  }
});

import {unlock,previewData,seal} from './export';
import {readEncrypted} from './preview';
it('previews the exact export without granting approval or writing a plaintext copy',()=>{
  const dir=mkdtempSync(join(tmpdir(),'Still preview '));
  try{
    const item=make(),password=crypto.randomUUID()+'é';
    item.approved=false;
    const before=previewData([item]);
    expect(()=>seal([item],password)).toThrow('Privacy check');
    item.approved=true;
    const path=writeExport([item],password,dir);
    const saved=readEncrypted(path);
    expect(unlock(saved,password.normalize('NFD'))).toEqual(before);
    expect(readEncrypted(path)).toBe(saved);
    expect(readdirSync(dir)).toHaveLength(1);
    expect(saved).not.toContain('FABLE');
  }finally{rmSync(dir,{recursive:true,force:true});}
});
it('rejects bad passwords, altered envelopes, unknown versions and invalid file sizes',()=>{
  const key=crypto.randomUUID(),file=seal([make()],key);
  const envelope=JSON.parse(file);
  expect(()=>unlock(file,crypto.randomUUID())).toThrow();
  for(const change of [{tag:Buffer.alloc(16).toString('base64')},{nonce:'?'},{version:2},{raw:'unsafe'}])
    expect(()=>unlock(JSON.stringify({...envelope,...change}),key)).toThrow();
  expect(()=>unlock('x'.repeat(4000001),key)).toThrow();
});
