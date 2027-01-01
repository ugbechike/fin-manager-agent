import React,{useState} from 'react';
import {Body,Button,Card,Field,Notice,Row,Title} from '@fin/design-system';
import {displayMerchant,MerchantReview} from './MerchantReview';
import {localWords,confirmTable,resolveDate,type Candidate,type LocalTable} from '@fin/statement-parser';
import {money,minorUnits} from '../../shared/format';
import type {Preview} from './readCsv';

const decimal=(v?:number)=>v===undefined?'':(v/100).toFixed(2);
const size=5;
function dateLabel(row:Candidate,from:string,to:string){
  if(row.date)return row.date;
  if(!row.hint)return 'No date matched to this row · Enter date';
  if((!from||!to)&&/[a-z]/i.test(row.hint)&&!/(?:\d{4}|\/\d{2})$/.test(row.hint))
    return row.hint+' · Add statement dates to fill in the year';
  return row.hint+' · Confirm the date';
}
export function TableReview({initial,next,browse}:{initial:LocalTable;browse?:(table:LocalTable)=>void;next:(preview:Preview)=>void}){
  const [rows,setRows]=useState(initial.rows);
  const [from,start]=useState(initial.from);
  const [to,end]=useState(initial.to);
  const [opening,setOpening]=useState(initial.edits?.opening??decimal(initial.opening));
  const [closing,setClosing]=useState(initial.edits?.closing??decimal(initial.closing));
  const [page,go]=useState(0);
  const [edit,select]=useState<number>();
  const [error,warn]=useState('');
  const [details,expand]=useState(false);
  const [manual]=useState(()=>new Set<number>(initial.edits?.manual));
  function update(i:number,values:Partial<Candidate>){
    warn('');
    if(values.date!==undefined)manual.add(i);
    setRows(old=>old.map((r,n)=>n===i?{...r,...values}:r));
  }
  function dates(a:string,b:string){
    start(a);end(b);warn('');
    setRows(old=>old.map((row,i)=>manual.has(i)?row:{...row,date:resolveDate(row.hint,a,b)}));
  }
  function check(){
    try{
      const preview=confirmTable({...initial,rows,from,to,
        opening:opening?minorUnits(opening):undefined,closing:closing?minorUnits(closing):undefined});
      next(preview);
    }catch(e){
      const message=e instanceof Error?e.message:'';
      const row=message.match(/row (\d+)/);
      if(row){const i=Number(row[1])-1;go(Math.floor(i/size));select(i);}
      else expand(true);
      warn(/^(Check |The printed|Conflicting account)/.test(message)?message:'Check the statement balances and amounts. Nothing has been sent.');
    }
  }
  return <Card>
    {browse&&<Button label="Review another file" secondary onPress={()=>browse({...initial,rows,from,to,
      edits:{opening,closing,manual:[...manual]}})}/>}
    <Title>{rows.length} entries · On this device</Title>
    <Body>Check the rows against your PDF. Repeated entries are shown separately.</Body>
    {initial.blocked&&<Notice error>Statement details conflict. You can inspect these rows, but saving is blocked.</Notice>}
    <Button label={details?'Hide details':from&&to?from+' – '+to:'Add statement dates'} secondary onPress={()=>expand(!details)}/>
    {details&&<>
      <Field label="From (YYYY-MM-DD)" value={from} onChangeText={a=>dates(a,to)}/>
      <Field label="To (YYYY-MM-DD)" value={to} onChangeText={b=>dates(from,b)}/>
      <Body>These dates help fill in missing years. Enter debt balances as negative amounts.</Body>
      <Field label="Opening balance" value={opening} editable={initial.opening===undefined} onChangeText={setOpening}/>
      <Field label="Closing balance" value={closing} editable={initial.closing===undefined} onChangeText={setClosing}/>
    </>}
    {!!error&&<Notice error>{error}</Notice>}
    {rows.slice(page*size,(page+1)*size).map((r,n)=>{
      const i=page*size+n;
      let value=r.unsigned?money(r.unsigned,initial.currency)+' · Check sign':'Check amount';
      if(r.amount){
        try{value=money(minorUnits(r.amount),initial.currency);}catch{value='Check amount';}
      }
      return <Card key={i}>
        <Row label={(i+1)+'. '+displayMerchant(r[localWords])} value={value}/>
        <Body>{dateLabel(r,from,to)}</Body>
        <Button secondary label={edit===i?'Done editing':'Edit row '+(i+1)} onPress={()=>select(edit===i?undefined:i)}/>
        {edit===i&&<>
          <MerchantReview words={r[localWords]}
            change={words=>update(i,{[localWords]:words})}/>
          <Field label="Date (YYYY-MM-DD)" value={r.date} onChangeText={date=>update(i,{date})}/>
          <Field label="Signed amount (negative for debit)" value={r.amount} onChangeText={amount=>update(i,{amount})}/>
        </>}
      </Card>;
    })}
    <Body>Page {page+1} of {Math.ceil(rows.length/size)}</Body>
    {page>0&&<Button secondary label="Previous rows" onPress={()=>go(page-1)}/>}
    {(page+1)*size<rows.length?<Button label="Next rows" onPress={()=>go(page+1)}/>:
      <Button label="Check details and choose account" disabled={initial.blocked} onPress={check}/>}
  </Card>;
}
