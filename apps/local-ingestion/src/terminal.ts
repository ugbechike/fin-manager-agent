import {readSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
export function write(s:string){
  if(!process.stdin.isTTY||!process.stdout.isTTY)throw Error();
  process.stdout.write(s);
}
export function ask(prompt:string,hidden=false){
  write(prompt+' ');
  const byte=Buffer.alloc(1),bytes:number[]=[];
  const echo=(value:string)=>spawnSync('/bin/stty',[value],{stdio:'inherit'}).status===0;
  if(hidden&&!echo('-echo'))throw Error();
  try{
    while(bytes.length<16384){
      try{
        if(readSync(0,byte,0,1,null)!==1)throw Error();
      }catch(error){
        if((error as NodeJS.ErrnoException).code!=='EAGAIN')throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,50);
        continue;
      }
      if(byte[0]===10)return Buffer.from(bytes).toString('utf8').trim();
      bytes.push(byte[0]);
    }
    throw Error();
  }finally{if(hidden){echo('echo');write('\n');}}
}
export function privateScreen<T>(action:()=>T){
  write('\x1b[?1049h');
  try{return action();}finally{write('\x1b[?1049l');}
}
