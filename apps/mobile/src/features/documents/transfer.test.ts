import {it,expect,vi} from 'vitest';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {configureApi,saveVerifiedDocument} from '@fin/api-client';
import {readExport,forReview} from './transfer';
import {initialReview,reviewed} from './review';
import {seal,consolidate} from '../../../../local-ingestion/src/export';
import {combine,parsePage} from '../../../../local-ingestion/src/extract';

function sample(){
  const data={accountType:'Savings',currency:'CAD',from:'2026-04-01',to:'2026-04-30',
    openingBalance:50,closingBalance:45,rows:[{date:'2026-04-08',amount:-5,kind:'expense',merchant:'DEMO SHOP'}]};
  return {...combine([parsePage(JSON.stringify(data),'CAD 2026-04-01 2026-04-30 50.00 45.00 2026-04-08 DEMO SHOP 5.00',s=>s,1)]),approved:true};
}
function reader(value:string|null){
  return {chooseExport:async()=>['json'],unlockExport:async()=>value,clearPrivate:vi.fn(async()=>{})};
}
it('releases the file on cancellation, malformed input, inconsistent reconciliation or unlock failure',async()=>{
  const data=consolidate([sample()]);
  data.statements[0].reconciliation.difference=1;
  for(const invalid of ['{',JSON.stringify(data),JSON.stringify({...data,version:2}),JSON.stringify({...data,raw:'x'})]){
    const source=reader(invalid);
    await expect(readExport(source)).rejects.toThrow();
    expect(source.clearPrivate).toHaveBeenCalledOnce();
  }
  const cancelled=reader(null);
  expect(await readExport(cancelled)).toBeUndefined();
  expect(cancelled.clearPrivate).toHaveBeenCalledOnce();
  await expect(readExport({...cancelled,unlockExport:async()=>{throw Error();}})).rejects.toThrow();
  expect(cancelled.clearPrivate).toHaveBeenCalledTimes(2);
});
it('reviews offline and sends only confirmed normalized facts through authenticated mobile transport',async()=>{
  const request=vi.fn(async()=>new Response(JSON.stringify({added:1,duplicates:0,reconciled:0})));
  vi.stubGlobal('fetch',request);
  try{
    const source=reader(JSON.stringify(consolidate([sample()])));
    const batch=await readExport(source);
    expect(source.clearPrivate).toHaveBeenCalledOnce();
    const [r]=forReview(batch!);
    const {entries,amounts}=initialReview(r,{id:r.id,alias:1,format:'json',pages:[],counts:{},
      reviewed:false,status:'Review',attempts:0},[r]);
    const approve=()=>reviewed(r.id,null,r.extraction,entries,amounts);
    expect(approve).toThrow('Confirm row');
    entries[0].confirmed=true;
    amounts.closingBalance='46';
    expect(approve).toThrow();
    amounts.closingBalance='45';
    expect(request).not.toHaveBeenCalled();
    configureApi({baseUrl:'https://synthetic.invalid',getToken:async()=>'test-only'});
    await saveVerifiedDocument(approve());
    expect(request).toHaveBeenCalledWith('https://synthetic.invalid/imports/verified',
      expect.objectContaining({headers:expect.objectContaining({Authorization:'Bearer test-only'})}));
    expect(JSON.stringify(request.mock.calls)).not.toMatch(/ciphertext|salt|password|reconciliation|flags|pages|raw|analyse/);
  }finally{vi.unstubAllGlobals();}
});
it.skipIf(process.platform!=='darwin')('decrypts the Node export with the actual iOS Swift implementation',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'still-interop-'));
  try{
    const main=join(dir,'main.swift'),app=join(dir,'check');
    writeFileSync(main,`import Foundation
let password = readLine()!
let data = Data(readLine()!.utf8)
do { print(try StillExport.decrypt(data, password:password)) } catch { exit(1) }`);
    const result=spawnSync('swiftc',['-module-cache-path',join(dir,'cache'),
      'apps/mobile/modules/still-pdf/ios/StillExport.swift',main,'-o',app],{encoding:'utf8'});
    expect(result.status,result.stderr).toBe(0);
    const pass=crypto.randomUUID()+'é',file=seal([sample()],pass);
    const unlock=(s:string,key=pass.normalize('NFD'))=>spawnSync(app,[],{input:key+'\n'+s+'\n',encoding:'utf8'});
    expect(unlock(file,crypto.randomUUID()).status).toBe(1);
    const modified=JSON.parse(file);
    modified.tag=Buffer.alloc(16).toString('base64');
    expect(unlock(JSON.stringify(modified)).status).toBe(1);
    const opened=unlock(file);
    expect(opened.status).toBe(0);
    expect(await readExport(reader(opened.stdout))).toEqual(consolidate([sample()]));
  }finally{rmSync(dir,{recursive:true,force:true});}
},90000);
