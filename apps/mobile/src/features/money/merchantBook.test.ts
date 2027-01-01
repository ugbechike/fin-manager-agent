import {expect,it,vi} from 'vitest';
import {ImportInput} from '@fin/api-contracts';
import {localWords,previewStatement,numberOccurrences} from '@fin/statement-parser';
import {approvedBook,businessIndex,merchantStore,resolveMerchant} from './merchantBook';

vi.mock('expo-secure-store',()=>{
  const data=new Map<string,string>();
  return {WHEN_UNLOCKED_THIS_DEVICE_ONLY:1,getItemAsync:async(k:string)=>data.get(k)??null,
    setItemAsync:async(k:string,v:string)=>data.set(k,v),deleteItemAsync:async(k:string)=>data.delete(k)};
});

it('persists only approved words locally and groups repeated charges without transmitting labels',async()=>{
  const store=merchantStore('owner');
  const preview=previewStatement('csv','date,description,amount\n2026-01-01,Maple Works East 12345,-2\n2026-01-01,Maple Works 67890,-2');
  const ids=businessIndex(await store.load(),()=>crypto.randomUUID());
  const words=preview[localWords];
  ids.identify(words[0]);
  words[0].pop();
  const transactions=numberOccurrences(preview.draft.transactions.map((r,i)=>({...r,merchant:ids.identify(words[i])})));
  expect(transactions.map(t=>t.occurrence)).toEqual([1,2]);
  expect(ids.identify([])).toBeUndefined();
  const request=ImportInput.parse({...preview.draft,transactions,reviewed:true});
  expect(JSON.stringify(request)).not.toMatch(/MAPLE|EAST/);
  const book=approvedBook({},ids.pending,transactions);
  expect(Object.values(book)).toEqual(['MAPLE WORKS']);
  await store.save(book);
  expect(await merchantStore('other').load()).toEqual({});
  const loaded=await store.load();
  expect(resolveMerchant(loaded,transactions[0].merchant)).toBe('MAPLE WORKS');
  expect(businessIndex(loaded,()=>crypto.randomUUID()).identify(words[0])).toBe(transactions[0].merchant);
  const many={...book};
  for(let i=0;i<1500;i++)many['local:'+crypto.randomUUID()]='ÉTOILE '+String.fromCharCode(65+i%26);
  await store.save(many);
  expect(await store.load()).toEqual(many);
  await store.clear();
  expect(await store.load()).toEqual({});
});
