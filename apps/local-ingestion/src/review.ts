import {decimalToMinor} from '@fin/statement-parser';
import {type Item,RecordItem,safeLabel} from './extract';
import {ask,privateScreen,write} from './terminal';
import {validate,warnings} from './validation';
import {render} from './runtime';
const numbers=['openingBalance','closingBalance','minimumPayment','interestCharges','outstandingDebt','totalDebits','totalCredits','amount'];
const money=(v:unknown)=>typeof v==='number'?(v/100).toFixed(2):String(v??'?');
function edit(items:Item[],i:number,command:string){
  const next=structuredClone(items[i]);
  const [field,...words]=command.split(' ');
  const raw=words.join(' ').trim();
  if(!raw)throw Error();
  if(field==='account'){
    if(raw==='new')next.accountId=null;
    else if(/^@\d+$/.test(raw)){
      const index=Number(raw.slice(1))-1;
      if(index<0||index>=i)throw Error();
      next.accountId=items[index].accountId??items[index].id;
    }else throw Error();
  }else if(field==='add'){
    next.facts.rows.push({page:Number(raw),line:next.facts.rows.length+1,date:null,merchant:null,description:null,
      amount:null,kind:null,reason:'missing',category:'other'});
  }else if(field==='remove'){
    const index=Number(raw)-1;
    if(!next.facts.rows[index]||ask('Type REMOVE to exclude this row')!=='REMOVE')throw Error();
    next.facts.rows.splice(index,1);
  }else{
    const [index,key]=field.split('.');
    const name=key??index;
    let value:string|number|null=raw==='-'?null:raw;
    if(value&&numbers.includes(name))value=decimalToMinor(raw);
    if(key){
      if(!['date','merchant','description','amount','kind','category'].includes(key))throw Error();
      if((key==='merchant'||key==='description')&&value!==null&&
        (!safeLabel(raw)||render('sanitize',0,Buffer.from(raw)).toString()!==raw))throw Error();
      Object.assign(next.facts.rows[Number(index)-1],{[name]:value});
    }else{
      if(![...numbers,'from','to','currency','accountType','paymentDue'].includes(name))throw Error();
      Object.assign(next.facts,{[name]:value});
    }
  }
  return RecordItem.parse({...next,approved:false});
}

export function review(items:Item[],checkpoint:()=>void,temporary=false){
  return privateScreen(()=>{
    for(let i=0;i<items.length;i++){
      let message='',first=0;
      for(;;){
        const item=items[i],{rows,...fields}=item.facts;
        write('\x1b[2J\x1b[HStatement '+(i+1)+'/'+items.length+' · Account '+(item.accountId?'@'+(items.findIndex(t=>t.id===item.accountId)+1):'NEW')+'\n');
        write(Object.entries(fields).map(([k,v])=>k+' '+money(v)).join(' | ')+'\n');
        const flags=warnings(items,i);
        const last=first+4>=rows.length;
        rows.slice(first,first+4).forEach((row,j)=>write([first+j+1,'p'+row.page,row.date??'?',row.merchant??'?',row.description??'?',
          money(row.amount),row.kind??'?',row.category,flags[first+j].join(',')].join(' · ')+'\n'));
        let ready=true;
        try{validate(item);}catch(e){
          ready=false;message=e instanceof Error&&e.name==='Error'?e.message:'Invalid statement details.';
        }
        write('Extraction warnings: '+(item.flags.join(', ')||'none')+' · '+(ready?'reconciled':'needs correction on Mac or iPhone')+'\n');
        write('Remove names, addresses and identifiers. Check missed rows, signs, totals and transfers. Amounts in dollars.\n');
        write('Edit: 1.merchant NAME | 1.amount -12.34 | 1.kind transfer | 1.description - | add PAGE | remove 2 | openingBalance 20.00\n');
        write('account new | account @1 (reuse earlier account) | DROP | '+(temporary?'CANCEL':'PAUSE')+'\n'+message+'\n');
        const value=ask(last?'CHECKED after removing personal details | PREV | edit:':'NEXT | PREV | edit:');
        if(value==='NEXT'&&!last){first+=4;continue;}
        if(value==='PREV'){first=Math.max(0,first-4);continue;}
        if(value===(temporary?'CANCEL':'PAUSE'))return;
        if(value==='DROP'&&ask('Confirm DROP')==='DROP'){
          for(const later of items)if(later.accountId===item.id){later.accountId=null;later.approved=false;}
          items.splice(i,1);i--;checkpoint();break;
        }
        if(value==='CHECKED'&&last){
          item.approved=true;checkpoint();break;
        }
        try{items[i]=edit(items,i,value);first=value.startsWith('add ')?Math.floor((items[i].facts.rows.length-1)/4)*4:Math.min(first,items[i].facts.rows.length-1);message='';}
        catch{message='Invalid edit. Only sanitized financial fields are allowed.';continue;}
        checkpoint();
      }
    }
  });
}
