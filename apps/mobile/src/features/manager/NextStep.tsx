import React,{useState} from 'react';
import {router} from 'expo-router';
import {View} from 'react-native';
import {AccountType,NextCard,OverviewType,understand} from '@fin/api-contracts';
import {Body,Button,Card,Notice,Title} from '@fin/design-system';
import {CalendarDays,Plus,ShieldCheck,Target,Wallet} from 'lucide-react-native';
import {Pill,feedback} from '../../shared/visual';
import {EntryForm} from '../../shared/EntryForm';
import {accountForm,baselineForm,FormSpec,goalForm,incomeForm,obligationForm,reviewForm,transactionForm} from '../../shared/forms';
import {editForm} from '../../shared/editForm';
import {money,today} from '../../shared/format';
import {useDashboard} from '../../shared/api';
import {useMerchantBook} from '../money/useMerchantBook';
import {PlanCard} from '../plan/PlanCard';
import {usePlanActions} from '../plan/usePlanActions';
import {GoalOutlook} from '../home/GoalOutlook';
type Key=typeof NextCard._type;
function fill(spec:FormSpec,values:Record<string,string|undefined>,submit:string){
  return {...spec,submit,fields:spec.fields.map(f=>({...f,initial:values[f.key]??f.initial}))};
}
export function NextStep({data,card,messages,attach}:{data:OverviewType;card?:Key;messages:string[];attach:()=>void}){
  const names=useMerchantBook();
  const dashboard=useDashboard().data;
  const plan=usePlanActions();
  const [form,show]=useState<FormSpec>();
  const [dismiss,setDismiss]=useState(false);
  const [reviewed,finishReview]=useState(false);
  const [noBills,skip]=useState(false);
  const [more,setMore]=useState(false);
  const [saved,setSaved]=useState('');
  const [revising,setRevising]=useState(false);
  const approved=data.plans.find(p=>p.status==='approved');
  const pending=data.plans.find(p=>p.status==='proposed'&&p.version>(data.plans.find(p=>p.status==='approved')?.version??0));
  const cash=data.accounts.find(a=>a.label==='Chequing');
  const currency=data.currency??'CAD';
  const suggestions:Record<string,string>={currency};
  for(const message of messages.slice(-4)){
    for(const [k,v] of Object.entries(understand(message)))if(typeof v==='string')suggestions[k]=v;
  }
  const hints=understand(messages.at(-1)??'');
  const account=fill(accountForm,{currency,balance:hints.balance},'Confirm account');
  const goal=fill(goalForm,{...suggestions,targetDate:suggestions.targetDate??'',current:suggestions.current??'0'},'Confirm goal');
  const income=fill(incomeForm,{currency,amountPerPayday:hints.amountPerPayday,minimumCash:hints.minimumCash,schedule:hints.schedule,anchorDate:hints.anchorDate},'Confirm pay schedule');
  const bill=fill(obligationForm,{currency,label:hints.bill,amount:hints.due,dueDate:hints.dueDate},'Confirm bill');
  const review=fill(reviewForm,{...suggestions,category:suggestions.category??data.recurring[0]?.category},'Remember my choice');
  const update=(a:AccountType)=>editForm(accountForm,a,'/accounts/'+a.id,'Check your current balance');
  const stale=data.accounts.find(a=>a.asOf!==today());
  const needsReview=!reviewed&&data.recurring.some(r=>r.needsReview&&!data.facts.some(f=>f.category===r.category));
  const missing:Key=!data.goals.length?'goal':!cash?'cash':!data.baseline?'history':needsReview?'review':!data.income?'income':
    (!data.obligations.length&&!noBills)?'bill':'plan';
  const suggested=hints.amountPerPayday?'income':hints.balance?'cash':hints.due?'bill':hints.target?'goal':card;
  const requested=suggested==='goal'&&data.goals.some(g=>g.targetDate===suggestions.targetDate)?undefined:suggested;
  const next=(!dismiss&&requested&&requested!=='none'&&requested!=='plan')?requested:missing;
  function open(s:FormSpec){show(s);setSaved('');}
  function close(){show(undefined);setDismiss(true);setMore(false);}
  if(form)return <EntryForm compact key={form.path} spec={form} onClose={close} onSaved={()=>{feedback();close();setSaved('Saved.');}}/>;
  return <View style={{gap:10}}>
    {!!saved&&<Body>{saved} {missing==='cash'?'How much is available in chequing today?':missing==='income'?'How much do you take home, and how often?':missing==='bill'?'Which bills need to be covered before payday?':''}</Body>}
    {pending&&!revising?<><PlanCard plan={pending}/><Button secondary label="Revise proposal" onPress={()=>setRevising(true)}/></>:
    approved&&!revising&&(!requested||requested==='plan'||requested==='none'||dismiss)?
    <Card><Title>Plan approved</Title>
      <Body>{money(approved.result.spendable,currency)} spending budget · {approved.result.date}</Body>
      <Button label="View my dashboard" onPress={()=>router.push('/')}/>
      <Button secondary label="Update my plan" onPress={()=>{setRevising(true);setDismiss(true);}}/></Card>:<>
      {next==='goal'&&<Button label={suggestions.target?'Review your goal':'Set a goal'} onPress={()=>open(goal)}/>}
      {next==='cash'&&<Button label="Confirm available cash" onPress={()=>open(cash?fill(update(cash),{balance:hints.balance,asOf:today()},'Confirm balance'):account)}/>}
      {next==='history'&&<Card><Title>What came in and went out?</Title>
        <Body>Add statements or record your activity here. Include all accounts for the same dates.</Body>
        <Button label="Add statements" onPress={attach}/>
        {data.accounts.map((a,i)=><Button key={a.id} secondary label={'Log activity · '+a.label+' '+(i+1)} onPress={()=>open(transactionForm(a.id,a.currency))}/>)}
        {!cash&&<Button secondary label="Add chequing account" onPress={()=>open(account)}/>}
        {!!data.recentTransactions.length&&!data.baseline&&<Button label="Review starting dates" onPress={()=>open(fill(baselineForm,
          {from:dashboard?.first??'',to:dashboard?.last??''},'Confirm complete history'))}/>}
        {data.baseline&&<Button label="Continue" onPress={close}/>}
      </Card>}
      {next==='income'&&<Button label="Review pay schedule" onPress={()=>open(data.income?editForm(income,data.income,'/income','Update pay'):income)}/>}
      {next==='bill'&&<><Button label="Set aside a bill" onPress={()=>open(bill)}/>
        <Button label="No more bills to add" secondary onPress={()=>{skip(true);close();}}/></>}
      {next==='review'&&<Card><Title>What should we protect?</Title>
        {data.recurring.slice(0,4).map((r,i)=><Button secondary key={i}
          label={`${r.merchantName??names.display(r.merchant)??r.category} · ${money(r.amount,currency)} × ${r.count}`}
          onPress={()=>open(fill(review,{category:r.category},'Confirm category preference'))}/>)}
        <Button label="Review a category" onPress={()=>open(review)}/>
        <Button secondary label="Continue discovery" onPress={()=>{finishReview(true);close();}}/></Card>}
      {next==='plan'&&<>
        {stale?<Button label={'Update '+stale.label+' balance'} onPress={()=>open({...update(stale),fields:update(stale).fields.map(f=>f.key==='asOf'?{...f,initial:today()}:f)})}/>:
          <Card><Title>{data.plans.length?'Refresh your plan':'Ready for a plan?'}</Title>
            <Body>Confirm that balances, bills and reserves are current for {today()}. You’ll review the proposal before approval.</Body>
            {data.accounts.map((a,i)=><Button secondary key={a.id} label={a.label+' '+(i+1)+' · '+money(a.balance,currency)} onPress={()=>open(update(a))}/>)}
            <Button label="Confirm balances and propose" onPress={async()=>{if(await plan.propose(today()))setRevising(false);}} busy={plan.busy}/>
            {!!plan.error&&<Notice error>{plan.error}</Notice>}
          </Card>}
        {data.goals.length>0&&<GoalOutlook goals={data.goals}/>}
      </>}
    </>}
    <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
      <Pill icon={Plus} label={more?'Fewer actions':'More actions'} onPress={()=>setMore(!more)}/>
      {more&&<><Pill icon={Target} label="Goal" onPress={()=>open(goal)}/><Pill icon={Wallet} label="Account" onPress={()=>open(account)}/>
        <Pill icon={CalendarDays} label="Bill" onPress={()=>open(bill)}/><Pill icon={ShieldCheck} label="Preferences" onPress={()=>open(review)}/>
        <Pill icon={Wallet} label="Pay" onPress={()=>open(income)}/>
        {data.accounts.map((a,i)=><Pill icon={Plus} label={'Entry · '+a.label+' '+(i+1)} key={a.id} onPress={()=>open(transactionForm(a.id,a.currency))}/>)}</>}
    </View>
  </View>;
}
