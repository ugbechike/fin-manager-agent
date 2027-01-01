import React,{useState} from 'react';
import {View} from 'react-native';
import {router} from 'expo-router';
import {Body,Button,Card,Heading,Page,Row,Title,colors} from '@fin/design-system';
import {Pencil,Plus} from 'lucide-react-native';
import {useDashboard,useOverview} from '../../shared/api';
import {Pill} from '../../shared/visual';
import {FormSpec,incomeForm,obligationForm} from '../../shared/forms';
import {EntryForm} from '../../shared/EntryForm';
import {editForm} from '../../shared/editForm';
import {LoadState} from '../../shared/LoadState';
import {money} from '../../shared/format';
import {PlanCard} from './PlanCard';
import {Goals} from '../home/Goals';
import {GoalOutlook} from '../home/GoalOutlook';
export default function PlanScreen(){
  const query=useOverview(),data=query.data;
  const [form,setForm]=useState<FormSpec>();
  const current=useDashboard().data?.window;
  const active=data?.plans.find(p=>p.status==='approved');
  const proposal=data?.plans.find(p=>p.status==='proposed'&&p.version>(active?.version??0));
  if(form)return <Page><EntryForm spec={form} onClose={()=>setForm(undefined)}/></Page>;
  return <Page><Heading eyebrow="Still" title="Your plan"/>
    <LoadState loading={query.isPending} error={query.isError} retry={()=>query.refetch()}/>
    {data&&<>
      {!!current&&<Card><Row label="Budget remaining" value={money(current.remaining,data.currency??'CAD')}/>
        <Body>Logged activity after {current.from} · Next payday {current.to}</Body></Card>}
      {proposal&&<PlanCard key={proposal.id} plan={proposal}/>}
      {active&&<PlanCard key={active.id} plan={active}/>}
      <Button label={active?'Revisit with Still':'Plan with Still'} onPress={()=>router.push('/manager')}/>
      <Goals goals={data.goals}/>
      {!!data.goals.length&&<GoalOutlook goals={data.goals}/>}
      <Card><Title>Pay & bills</Title>
        {data.income&&<Row label={'Next pay · '+data.nextPayday} value={money(data.income.amountPerPayday,data.income.currency)}/>}
        <Pill icon={Pencil} label={data.income?'Edit pay':'Add pay'} onPress={()=>setForm(data.income?editForm(incomeForm,data.income,'/income','Update pay'):incomeForm)}/>
        {[...data.obligations].sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).map(b=>
          <View key={b.id} style={{borderLeftWidth:3,borderColor:colors.gold,paddingLeft:12,gap:8}}>
            <Row label={b.label+' · '+b.dueDate} value={money(b.amount,b.currency)}/>
            <Body>{money(b.reserved,b.currency)} reserved · {b.cadence}</Body>
            <Pill icon={Pencil} label="Edit bill" onPress={()=>setForm(editForm(obligationForm,b,'/obligations/'+b.id,'Edit bill'))}/>
          </View>)}
        <Pill icon={Plus} label="Add bill" onPress={()=>setForm(obligationForm)}/>
      </Card>
    </>}
  </Page>;
}
