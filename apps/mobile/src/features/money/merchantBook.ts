import {PrivateMerchant} from '@fin/api-contracts';
import {z} from 'zod/v3';
import * as SecureStore from 'expo-secure-store';

export const businessLabel=z.string().min(1).max(64).regex(/^[\p{L}&+'-]{1,20}(?: [\p{L}&+'-]{1,20}){0,5}$/u);
const schema=z.record(PrivateMerchant,businessLabel);
export type Book=Record<string,string>;
export function resolveMerchant(book:Book,id?:string){
  return id && PrivateMerchant.safeParse(id).success ? book[id]??'Private business' : id;
}
export function businessIndex(saved:Book,generate:()=>string){
  const pending:Book={};
  const ids=new Map(Object.entries(saved).map(([id,label])=>[label,id]));
  function identify(words:string[]){
    const label=words.join(' ');
    if(!/\p{L}/u.test(label)||!businessLabel.safeParse(label).success)return;
    const existing=ids.get(label);
    if(existing)return existing;
    const id=PrivateMerchant.parse('local:'+generate());
    pending[id]=label;
    ids.set(label,id);
    return id;
  }
  return {identify,pending};
}
export function approvedBook(saved:Book,pending:Book,rows:{merchant?:string}[]){
  const next={...saved};
  for(const {merchant} of rows)if(merchant&&pending[merchant])next[merchant]=pending[merchant];
  return schema.parse(next);
}

// Keep each SecureStore entry below 2 KB, even for multibyte labels.
// Write the inactive copy first, switching only after all pages have been secured.
export function merchantStore(user:string){
  const key='businesses.'+user;
  const options={keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY};
  async function slot(){
    if(!user)throw new Error('Sign in first');
    return SecureStore.getItemAsync(key);
  }
  async function count(base:string){
    const n=Number(await SecureStore.getItemAsync(base));
    if(!Number.isSafeInteger(n)||n<0||n>10000)throw new Error('Invalid private storage');
    return n;
  }
  async function remove(base:string){
    const length=await count(base);
    for(let i=0;i<length;i++)await SecureStore.deleteItemAsync(base+'.'+i);
    await SecureStore.deleteItemAsync(base);
  }
  return {
    async load():Promise<Book>{
      const active=await slot();
      if(active===null)return {};
      const base=key+'.'+active;
      const length=await count(base);
      const book:Book={};
      if(!length)throw new Error('Business names unavailable');
      for(let i=0;i<length;i++){
        const text=await SecureStore.getItemAsync(base+'.'+i);
        if(!text)throw new Error('Business names unavailable');
        Object.assign(book,schema.parse(JSON.parse(text)));
      }
      return book;
    },
    async save(book:Book){
      const active=await slot();
      const next=active==='a'?'b':'a';
      const base=key+'.'+next;
      const pages:string[]=[];
      let page:Book={},size=0;
      for(const [id,label] of Object.entries(schema.parse(book))){
        const cost=id.length+6+label.length*3;
        if(size+cost>1800){pages.push(JSON.stringify(page));page={};size=0;}
        page[id]=label;
        size+=cost;
      }
      pages.push(JSON.stringify(page));
      if(pages.length>10000)throw new Error('Private storage full');
      await remove(base);
      await SecureStore.setItemAsync(base,String(pages.length),options);
      for(const [i,text] of pages.entries())await SecureStore.setItemAsync(base+'.'+i,text,options);
      await SecureStore.setItemAsync(key,next,options);
      if(active)await remove(key+'.'+active);
    },
    async clear(){
      await SecureStore.deleteItemAsync(key);
      for(const id of ['a','b'])await remove(key+'.'+id);
    },
  };
}
