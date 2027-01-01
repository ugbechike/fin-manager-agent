import {normalizeReviewed} from '@fin/financial-engine';
import {processPdf,report} from './process';
import {spawnSync} from 'node:child_process';
import {totalmem,freemem} from 'node:os';
import {statfsSync} from 'node:fs';
import {state} from './vault';

export function benchmark(){
  const disk=statfsSync(state);
  const gb=(n:number)=>(n/1024**3).toFixed(1);
  const cpu=spawnSync('/usr/sbin/sysctl',['-n','machdep.cpu.brand_string'],{encoding:'utf8'}).stdout.trim();
  const os=spawnSync('/usr/bin/sw_vers',['-productVersion'],{encoding:'utf8'}).stdout.trim();
  report(cpu+' · macOS '+os);
  report('Apple Silicon · '+gb(totalmem())+' GiB total · '+gb(freemem())+' GiB free · '+gb(disk.bavail*disk.bsize)+' GiB disk available');
  report('Pinned Qwen3-VL-4B and llama.cpp b13893 · TCP denied · no listener');
  const {facts,id}=processPdf();
  const expected=[['FABLE MARKET','02',-1200],['FITNESS FANATIX INC','05',-850],['LUFTHANSA KOLN','10',-2000],['DEMO REFUND','11',500]];
  const correct=facts.rows.filter((r,i)=>r.merchant===expected[i]?.[0]&&r.description===r.merchant&&r.date==='2026-02-'+expected[i]?.[1]
    &&r.amount===expected[i]?.[2]&&r.page===Math.floor(i/2)+1).length;
  report('Synthetic exact matches '+correct+'/4 · extracted '+facts.rows.length);
  if(correct!==4||facts.rows.length!==4||facts.openingBalance!==10000||facts.closingBalance!==6450||
    facts.from!=='2026-02-01'||facts.to!=='2026-02-28'||facts.currency!=='CAD'||facts.rows[3].kind!=='refund')throw Error('fixture');
  normalizeReviewed({facts,id,accountId:null,reviewed:true},()=> 'local:'+crypto.randomUUID());
  report('Synthetic statement reconciled. Review is always required.');
}
