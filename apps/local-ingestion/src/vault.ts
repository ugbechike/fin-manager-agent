import {homedir} from 'node:os';
import {randomBytes,scryptSync} from 'node:crypto';
import {existsSync,writeFileSync,readFileSync,renameSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod/v3';
import {RecordCipher} from '@fin/privacy';
import {RecordItem,type Item} from './extract';
export const state=join(homedir(),'Library/Application Support/StillReview');
const Batch=z.array(RecordItem).min(1).max(15);
const aad='still.local.review.v1';
function cipher(secret:string,salt:string){
  if(secret.length<16||!/^[a-f0-9]{32}$/.test(salt))throw Error();
  const key=scryptSync(secret,salt,32,{N:65536,maxmem:128*1024*1024});
  try{return new RecordCipher({local:key.toString('base64')},'local');}finally{key.fill(0);}
}
export function vault(directory=state){
  const file=join(directory,'review.enc');
  return {
    exists:()=>existsSync(file),
    clear(){
      for(const target of [file,file+'.next'])if(existsSync(target))unlinkSync(target);
    },
    save(items:Item[],secret:string){
      const salt=randomBytes(16).toString('hex');
      const sealed=cipher(secret,salt).encrypt(Batch.parse(items),aad);
      try{
        writeFileSync(file+'.next',JSON.stringify({salt,sealed}),{flag:'wx',mode:0o600,flush:true});
        renameSync(file+'.next',file);
      }finally{if(existsSync(file+'.next'))unlinkSync(file+'.next');}
    },
    load(secret:string){
      const {salt,sealed}=JSON.parse(readFileSync(file,'utf8'));
      return Batch.parse(cipher(secret,salt).decrypt(sealed,aad));
    }
  };
}
