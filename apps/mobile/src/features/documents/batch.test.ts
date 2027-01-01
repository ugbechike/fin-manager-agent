import {expect,it,vi} from 'vitest';
import {analyse,prepare,removeText} from './batch';
import {redact} from '@fin/statement-parser';
import {AnalysisInput,type AnalysisRequest} from '@fin/api-contracts';
const csv='date,description,amount,account_number,customer name\n2026-01-01,FABLE BOOKS LTD REF XY928,-5.00,123456789,First Last';
const pdf=['Statement period 2026-01-01 to 2026-01-31\nAccount holder: First Last\n123 Main Street\nOpening balance 25.00',
  '2026-01-01 LUFTHANSA C123456 KOLN FOREIGN 5.00\nClosing balance 20.00'];
const reader=()=>({choosePrivate:async()=>['pdf','csv','pdf'],readPrivate:async(i:number)=>i===0?pdf:i===1?[csv]:['%PDF-1.4'],
  clearPrivate:vi.fn(async()=>{})});
const noop=()=>{};
function model({id,alias}:AnalysisRequest){
  return {id,alias,inputTokens:100,outputTokens:100,extraction:{
    accountType:null,currency:null,from:null,to:null,openingBalance:null,closingBalance:null,
    outstandingDebt:null,interestCharges:null,minimumPayment:null,paymentDue:null,totalDebits:null,totalCredits:null,
    rows:[{date:null,merchant:null,description:null,amount:null,page:1,line:1,kind:null,category:null,reason:'missing'}],observations:[]}};
}

it('rebuilds financial lines, drops personal columns and removes contacts, addresses and references',()=>{
  const text=JSON.stringify(redact('pdf',[...pdf,'2026-01-02 Example 555-010-2999 12 Main Street first@example.org 1234 5678 9012 3456 -8.00']));
  expect(text).not.toMatch(/First Last|Main Street|010|1234|@|3456/);
  expect(text).toContain('LUFTHANSA [removed] KOLN FOREIGN');
  const value=redact('csv',[csv]);
  expect(JSON.stringify(value)).not.toMatch(/XY928|123456|First Last/);
  expect(value.pages[0][1]).toContain('FABLE BOOKS LTD');
  expect(()=>redact('csv',['name,account\nFirst,123'])).toThrow();
  expect(()=>redact('pdf',['%PDF-1.4'])).toThrow();
  expect(()=>redact('pdf',Array(41).fill('Amount 5.00'))).toThrow();
});
it('requires review and approval, isolates failures, preserves successful results across retries',async()=>{
  const r=reader(),signal=new AbortController().signal;
  const items=await prepare(r,()=>crypto.randomUUID(),signal,noop);
  expect(r.clearPrivate).toHaveBeenCalledOnce();
  expect(items[2].status).toBe('Blocked');
  const send=vi.fn(async(data:AnalysisRequest)=>model(AnalysisInput.parse(data)));
  await expect(analyse(items,true,send,signal,noop)).rejects.toThrow();
  const checked=items.map(item=>({...item,reviewed:true}));
  await expect(analyse(checked,false,send,signal,noop)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
  const changed=removeText(checked[0],1,0,1);
  expect(changed.reviewed).toBe(false);
  checked[0]={...changed,reviewed:true};
  send.mockRejectedValueOnce(Error('timeout'));
  const first=await analyse(checked,true,send,signal,noop);
  expect(first.map(i=>i.status)).toEqual(['Failed','Ready to check','Blocked']);
  const second=await analyse(first,true,send,signal,noop);
  expect(second[0].analysis).toBeDefined();
  expect(send).toHaveBeenCalledTimes(3);
  expect(JSON.stringify(send.mock.calls)).not.toMatch(/LUFTHANSA|First Last|XY928|%PDF|123456/);
});
it('cancels between documents and fails closed on release errors',async()=>{
  const control=new AbortController();
  const r=reader();
  const batch=await prepare(r,()=>crypto.randomUUID(),control.signal,noop);
  const send=vi.fn(async(input:AnalysisRequest)=>{control.abort();return model(input);});
  const result=await analyse(batch.map(i=>({...i,reviewed:true})),true,send,control.signal,noop);
  expect(result[0].status).toBe('Stopped');
  expect(send).toHaveBeenCalledOnce();
  r.clearPrivate.mockRejectedValueOnce(Error('failed'));
  await expect(prepare(r,()=>crypto.randomUUID(),control.signal,noop)).rejects.toThrow();
  expect(r.clearPrivate).toHaveBeenCalledTimes(2);
});
