import {createCipheriv,createDecipheriv,pbkdf2Sync,randomBytes,randomUUID} from 'node:crypto';
import {writeFileSync,unlinkSync,linkSync} from 'node:fs';
import {z} from 'zod/v3';
import {join} from 'node:path';
import {StillExport,type Transfer} from '@fin/api-contracts';
import {reconcileExport} from '@fin/financial-engine';
import {RecordItem,type Item} from './extract';

export function consolidate(batch:Item[]){
  if(!batch.every(item=>item.approved===true))throw Error('Privacy check required');
  return previewData(batch);
}

export function previewData(batch:Item[]){
  const aliases=new Map<string,number>();
  const accounts:Transfer['accounts']=[];
  const statements=batch.map(raw=>{
    const {id,accountId,facts,flags}=RecordItem.parse(raw);
    const key=accountId??id;
    if(!aliases.has(key)){
      aliases.set(key,accounts.length+1);
      accounts.push({alias:accounts.length+1,accountType:facts.accountType,currency:facts.currency});
    }
    return {id,account:aliases.get(key),facts,flags,reconciliation:reconcileExport(facts)};
  });
  return StillExport.parse({version:1,accounts,statements});
}

const aad=Buffer.from('still.export.v1');
function derive(password:string,salt:Buffer){
  const secret=password.normalize('NFC');
  if(secret.length<16||secret.length>256)throw Error();
  return pbkdf2Sync(secret,salt,600000,32,'sha256');
}
export function seal(batch:Item[],password:string){
  const payload=Buffer.from(JSON.stringify(consolidate(batch)));
  const salt=randomBytes(16),nonce=randomBytes(12);
  if(payload.length>2800000)throw Error();
  const key=derive(password,salt);
  try{
    const cipher=createCipheriv('aes-256-gcm',key,nonce);
    cipher.setAAD(aad);
    const ciphertext=Buffer.concat([cipher.update(payload),cipher.final()]);
    return JSON.stringify({version:1,salt:salt.toString('base64'),nonce:nonce.toString('base64'),
      ciphertext:ciphertext.toString('base64'),tag:cipher.getAuthTag().toString('base64')});
  }finally{key.fill(0);payload.fill(0);}
}
const bytes=(size?:number)=>z.string().min(1).transform(s=>{
  const data=Buffer.from(s,'base64');
  if(data.toString('base64')!==s||(size?data.length!==size:data.length>2800000))throw Error();
  return data;
});
const Envelope=z.object({version:z.literal(1),nonce:bytes(12),salt:bytes(16),tag:bytes(16),ciphertext:bytes()}).strict();

export function unlock(file:string,password:string){
  if(Buffer.byteLength(file)>4000000)throw Error();
  const {nonce,salt,tag,ciphertext}=Envelope.parse(JSON.parse(file));
  const key=derive(password,salt);
  let plaintext:Buffer|undefined;
  try{
    const decipher=createDecipheriv('aes-256-gcm',key,nonce);
    decipher.setAAD(aad);
    decipher.setAuthTag(tag);
    plaintext=decipher.update(ciphertext);
    decipher.final();
    return StillExport.parse(JSON.parse(plaintext.toString('utf8')));
  }finally{key.fill(0);plaintext?.fill(0);}
}

export function writeExport(batch:Item[],password:string,directory:string){
  const file=join(directory,'Still-'+randomUUID()+'.json');
  const data=seal(batch,password);
  const temp=file+'.partial';
  try{
    writeFileSync(temp,data,{mode:0o600,flag:'wx',flush:true});
    linkSync(temp,file);
    return file;
  }finally{
    try{unlinkSync(temp);}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
  }
}
