import React,{useState} from 'react';
import {View} from 'react-native';
import {router} from 'expo-router';
import {Body,Button,Card,Heading,Page,Row,Title} from '@fin/design-system';
import {Pencil,Plus,History} from 'lucide-react-native';
import {useOverview,useDashboard} from '../../shared/api';
import {accountForm,FormSpec,transactionForm} from '../../shared/forms';
import {EntryForm} from '../../shared/EntryForm';
import {editForm} from '../../shared/editForm';
import {LoadState} from '../../shared/LoadState';
import {money} from '../../shared/format';
import {Pill} from '../../shared/visual';
import {usePreferences} from '../onboarding/Preferences';
import {ImportFlow} from './ImportFlow';
import {TransactionList} from './TransactionList';
export default function MoneyScreen(){
  const {ai}=usePreferences();
  const query=useOverview(),history=useDashboard();
  const [form,setForm]=useState<FormSpec>();
  const [upload,setUpload]=useState(false);
  const [open,setOpen]=useState(false);
  if(upload)return <ImportFlow share={ai} close={()=>setUpload(false)} done={()=>{setUpload(false);router.push('/manager');}}/>;
  if(form)return <Page><EntryForm spec={form} onClose={()=>setForm(undefined)}/></Page>;
  return <Page><Heading eyebrow="Still" title="Money"/>
    <Button label="Add statements" onPress={()=>setUpload(true)}/>
    <LoadState loading={query.isPending} error={query.isError} retry={()=>query.refetch()}/>
    {query.data&&<>
      <Card><Title>Accounts</Title>
        {query.data.accounts.map((a,i)=><View key={a.id} style={{gap:7}}>
          <Row label={a.label+' '+(i+1)} value={money(a.balance,a.currency)}/><Body>As of {a.asOf}</Body>
          <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
            <Pill label="Balance" icon={Pencil} onPress={()=>setForm(editForm(accountForm,a,'/accounts/'+a.id,'Update balance'))}/>
            <Pill label="Log entry" icon={Plus} onPress={()=>setForm(transactionForm(a.id,a.currency))}/>
          </View>
        </View>)}
        <Pill icon={Plus} label="New account" onPress={()=>setForm(accountForm)}/>
      </Card>
      <Pill icon={History} label="Import history" onPress={()=>setOpen(!open)}/>
      {open&&<Card>
        <LoadState loading={history.isPending} error={history.isError} retry={()=>history.refetch()}/>
        {history.data?.imports.length===0&&<Body>No statements yet.</Body>}
        {history.data?.imports.map(({statement:s,accountId,id,currency})=><View key={id}>
          <Row label={query.data.accounts.find(a=>a.id===accountId)?.label??'Account'} value={s.closingBalance===undefined?currency:money(s.closingBalance,currency)}/>
          <Body>{s.from} – {s.to}</Body>
        </View>)}
      </Card>}
      <TransactionList/>
    </>}
  </Page>;
}
