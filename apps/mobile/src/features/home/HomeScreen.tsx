import React from 'react';
import {View,Text} from 'react-native';
import {router} from 'expo-router';
import {Body,Amount,Button,Card,Page,Row,Title,colors} from '@fin/design-system';
import {ArrowUpRight,CalendarDays} from 'lucide-react-native';
import {Brand,Landscape,Rise,Bar,Pill} from '../../shared/visual';
import {useDashboard,useHistory,useOverview,useProgress} from '../../shared/api';
import {LoadState} from '../../shared/LoadState';
import {money} from '../../shared/format';
import {Goals} from './Goals';
export default function HomeScreen(){
  const query=useOverview(),data=query.data,progress=useProgress().data;
  const insight=useHistory().data?.at(-1)?.reply;
  const current=useDashboard().data?.window;
  const plan=data?.plans.find(p=>p.status==='approved')?.result;
  const format=(v:number)=>money(v,data?.currency??'CAD');
  return <Page><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
    <Brand/><Pill label="Ask Still" icon={ArrowUpRight} onPress={()=>router.push('/manager')}/>
  </View>
  <LoadState loading={query.isPending} error={query.isError} retry={()=>query.refetch()}/>
  {data&&<>
    <Text style={{fontSize:30,fontWeight:'500',letterSpacing:-1,color:colors.ink}}>Hi, John.</Text>
    {!plan?<Rise><View style={{gap:16}}><Landscape/>
      <Title>{data.plans.length?'Your proposal is ready':'Let’s shape your first plan'}</Title>
      <Button label={data.plans.length?'Review proposal':'Continue with Still'} onPress={()=>router.push('/manager')}/>
    </View></Rise>:
      <Rise><Card dark><Body light>{current?'Spending budget left':'Approved budget · '+plan.date}</Body>
        <Amount light>{format(current?.remaining??plan.spendable)}</Amount>
        {current&&<><Bar value={current.remaining} total={plan.spendable}/><Body light>Through {current.to} · Based on logged activity after {current.from}</Body></>}
        <View style={{flexDirection:'row',justifyContent:'space-between'}}>
          <View><Body light>Bill reserves</Body><Title light>{format(plan.reserveTotal)}</Title></View>
          <View><Body light>For goals</Body><Title light>{format(plan.savingsTotal)}</Title></View>
        </View>
        <Button secondary label={current?'See allocation':'Refresh with Still'} onPress={()=>router.push(current?'/plan':'/manager')}/>
      </Card></Rise>}
    {data.nextPayday&&<View style={{flexDirection:'row',gap:10,alignItems:'center'}}>
      <CalendarDays color={colors.forest} size={21}/><Body>Next payday · {data.nextPayday}</Body></View>}
    <Goals goals={data.goals}/>
    {progress&&data.accounts.length>0&&<Card><Row label="Net worth" value={format(progress.currentNetWorth)}/>
      {progress.change!==null&&<Row label="Change since starting" value={format(progress.change)}/>}</Card>}
    {insight&&<Card><Title>From Still</Title><Text numberOfLines={3} style={{fontSize:16,lineHeight:22,color:colors.muted}}>{insight.message}</Text>
      <Pill icon={ArrowUpRight} label="Continue conversation" onPress={()=>router.push('/manager')}/></Card>}
  </>}
  </Page>;
}
