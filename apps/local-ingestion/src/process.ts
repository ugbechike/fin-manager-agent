import {openSync,fstatSync,closeSync,constants,readdirSync,readFileSync,lstatSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {combine,parsePage} from './extract';
import {render,infer} from './runtime';
export const report=(text:string)=>process.stdout.write(text+'\n');

export function files(args:string[]){
  const [option,path]=args;
  if(args.length!==2||!['--dir','--file'].includes(option)||lstatSync(path).isSymbolicLink())throw Error();
  const root=realpathSync(path);
  const list=option==='--dir'?readdirSync(root,{withFileTypes:true}).filter(e=>e.isFile()&&/\.pdf$/i.test(e.name))
    .map(e=>join(root,e.name)).sort():[root];
  if(!list.length||list.length>15||list.some(f=>!f.toLowerCase().endsWith('.pdf')))throw Error();
  return list;
}
function pdfBytes(path:string){
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const stat=fstatSync(fd);
    if(!stat.isFile()||stat.size>12000000)throw Error();
    const bytes=readFileSync(fd);
    if(!bytes.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error();
    return bytes;
  }finally{closeSync(fd);}
}
export function processPdf(path?:string){
  const pdf=path?pdfBytes(path):Buffer.alloc(0);
  let step='PDF access';
  const mode=path?'document':'fixture';
  try{
    const count=Number(render(mode,0,pdf).toString());
    if(!Number.isInteger(count)||count<1||count>40)throw Error();
    const pages=[];
    for(let i=1;i<=count;i++){
      const start=Date.now();
      step='text layer on page '+i;
      const source=render(path?'evidence':'fixture-evidence',i,pdf).toString();
      if(!source.trim())throw Error();
      step='rendering page '+i;
      const image=render(mode,i,pdf);
      step='offline inference on page '+i;
      const raw=infer(image);
      step='validating model output on page '+i;
      const cache=new Map<string,string>();
      const page=parsePage(raw,source,value=>{
        if(!cache.has(value))cache.set(value,render('sanitize',0,Buffer.from(value)).toString());
        return cache.get(value)!;
      },i);
      pages.push(page);
      report('Page '+i+'/'+count+' · '+page.rows.length+' entries · '+Math.round((Date.now()-start)/1000)+'s');
    }
    step='checking evidence and statement limits';
    return combine(pages);
  }catch{
    report('Stopped during '+step+'. No partial statement retained.');
    throw Error('Local processing failed');
  }finally{pdf.fill(0);}
}
