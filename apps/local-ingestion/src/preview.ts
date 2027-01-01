import {openSync,closeSync,fstatSync,readSync,constants} from 'node:fs';
import type {Transfer} from '@fin/api-contracts';
import {ask,privateScreen,write} from './terminal';
import {unlock} from './export';

export function readEncrypted(path:string){
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const info=fstatSync(fd);
    if(!info.isFile()||!info.size||info.size>4000000)throw Error();
    const buffer=Buffer.alloc(info.size);
    for(let n=0;n<buffer.length;){
      const count=readSync(fd,buffer,n,buffer.length-n,null);
      if(!count)throw Error();
      n+=count;
    }
    return buffer.toString('utf8');
  }finally{closeSync(fd);}
}

export function showJson(data:Transfer){
  const lines=JSON.stringify(data,null,2).split('\n');
  const rows=data.statements.reduce((n,s)=>n+s.facts.rows.length,0);
  const history:number[]=[];
  let first=0,query='',message='';
  while(true){
    const size=Math.max(1,(process.stdout.rows||24)-5);
    const width=Math.max(20,(process.stdout.columns||80)-1);
    let last=first,space=size;
    while(last<lines.length){
      const cost=Math.ceil(lines[last].replace(/[^\x00-\x7F]/g,'xx').length/width);
      if(last!==first&&cost>space)break;
      last++;space-=cost;
    }
    write('\x1b[2J\x1b[HStill JSON · Statements '+data.statements.length+' · Rows '+rows+' · amounts in cents\n');
    write(lines.slice(first,last).join('\n')+'\n');
    write('Lines '+(first+1)+'–'+last+' of '+lines.length+'   '+message+'\n');
    const command=ask('Return next · B back · /text find · N next match · Q close  >').toLowerCase();
    message='';
    if(command==='q')return;
    if(command==='b')first=history.pop()??0;
    if(!command&&last<lines.length){history.push(first);first=last;}
    if(command.startsWith('/'))query=command.slice(1).trim();
    if(query&&(command.startsWith('/')||command==='n')){
      let index=first;
      do{
        index=(index+1)%lines.length;
        if(lines[index].toLowerCase().includes(query))break;
      }while(index!==first);
      if(lines[index].toLowerCase().includes(query)){history.push(first);first=index;}
      else message='No match';
    }
  }
}

export function previewFile(path:string){
  let file;
  try{file=readEncrypted(path);}
  catch{write('Choose a readable Still export up to 4 MB.\n');process.exitCode=1;return;}
  for(let attempt=0;attempt<3;attempt++){
    const password=ask('Export password (Return to cancel):',true);
    if(!password)return;
    let data;
    try{data=unlock(file,password);}
    catch{write('Check your password and make sure this is an intact Still v1 export.\n');continue;}
    privateScreen(()=>showJson(data));
    return;
  }
  process.exitCode=1;
}
