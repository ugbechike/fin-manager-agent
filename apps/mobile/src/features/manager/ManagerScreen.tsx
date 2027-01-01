import React,{useRef,useState} from 'react';
import {Keyboard,ActivityIndicator,KeyboardAvoidingView,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {ArrowUp,Paperclip} from 'lucide-react-native';
import {Body,Button,colors,Notice,Title} from '@fin/design-system';
import {Bloom,Rise,feedback} from '../../shared/visual';
import {useOverview} from '../../shared/api';
import {LoadState} from '../../shared/LoadState';
import {ExpenseDraftCard} from './ExpenseDraftCard';
import {useManager} from './useManager';
import {ImportFlow} from '../money/ImportFlow';
import {NextStep} from './NextStep';

function Bubble({text,mine=false}:{text:string;mine?:boolean}){
  return <View style={{alignSelf:mine?'flex-end':'flex-start',maxWidth:'92%',paddingHorizontal:16,paddingVertical:13,
    borderRadius:21,borderBottomRightRadius:mine?5:21,borderBottomLeftRadius:mine?21:5,backgroundColor:mine?colors.forest:colors.surface}}>
    <Text selectable style={{fontSize:16,lineHeight:23,color:mine?colors.white:colors.ink}}>{text}</Text>
  </View>;
}
export default function ManagerScreen(){
  const query=useOverview(),manager=useManager(),data=query.data;
  const [importing,setImporting]=useState(false);
  const scroll=useRef<React.ElementRef<typeof ScrollView>>(null);
  const cardY=useRef(0);
  const height=useRef(0);
  const history=manager.history.data??[];
  const last=history.at(-1);
  const disabled=manager.busy||!!manager.draft||!data;
  const send=()=>{Keyboard.dismiss();feedback();void manager.send();};
  if(importing)return <ImportFlow share={manager.share} close={()=>setImporting(false)} done={()=>setImporting(false)}/>;
  return <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} keyboardVerticalOffset={0}
    style={{flex:1,width:'100%',maxWidth:680,alignSelf:'center'}}>
    <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:20,paddingVertical:12,gap:12,borderBottomWidth:1,borderColor:colors.line}}>
      <Bloom size={39}/><View><Title>Still</Title><Body>{manager.share?'AI financial manager':'Private guided mode'}</Body></View>
    </View>
    <ScrollView ref={scroll} style={{flex:1}} contentContainerStyle={{paddingHorizontal:17,paddingVertical:18,gap:13}}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      onLayout={e=>{height.current=e.nativeEvent.layout.height;}}
      onContentSizeChange={(_,size)=>requestAnimationFrame(()=>{
        if(manager.busy||manager.draft||manager.error)scroll.current?.scrollToEnd({animated:false});
        else if(cardY.current)scroll.current?.scrollTo({y:Math.min(cardY.current,Math.max(0,size-height.current)),animated:false});
      })}>
      <LoadState loading={query.isPending||manager.history.isPending} error={query.isError||manager.history.isError}
        retry={()=>{void query.refetch();void manager.history.refetch();}}/>
      {!last&&!manager.history.isPending&&data&&<Rise><Bubble text={data.recurring.length?
        'I found recurring payments in your history. Which ones matter most to you?':
        data.goals.length?'What would you like to work on today?':'What would you like your money to make possible? Tell me a goal, an amount and when you’d like to get there.'}/></Rise>}
      {history.map(c=><React.Fragment key={c.id}>
        <Bubble mine text={c.message}/>
        <Bubble text={[c.reply.message,...c.reply.questions].join('\n\n')}/>
      </React.Fragment>)}
      {manager.busy&&<><Bubble mine text={manager.message}/><View style={{flexDirection:'row',gap:9}} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.forest}/><Body>Thinking…</Body></View></>}
      {!!manager.error&&<><Notice error>{manager.error}</Notice><Button secondary label="Try again" onPress={send}/></>}
      {data&&manager.draft&&<ExpenseDraftCard draft={manager.draft} accounts={data.accounts} onCancel={manager.cancelDraft} onDone={manager.finishDraft}/>}
      {data&&!manager.busy&&(!manager.draft||!data.accounts.length)&&
        <View onLayout={e=>{cardY.current=e.nativeEvent.layout.y;}}><NextStep key={last?.id??'welcome'} data={data} messages={history.map(c=>c.message)} card={last?.reply.card} attach={()=>setImporting(true)}/></View>}
    </ScrollView>
    <View style={{padding:10,paddingHorizontal:14,backgroundColor:colors.paper}}>
      <View style={{flexDirection:'row',alignItems:'center',borderRadius:26,padding:4,borderColor:colors.line,borderWidth:1,backgroundColor:colors.surface}}>
        <Pressable accessibilityLabel="Attach statements" accessibilityRole="button" disabled={manager.busy} onPress={()=>setImporting(true)}
          style={{padding:12}}><Paperclip color={colors.forest} size={21}/></Pressable>
        <TextInput value={manager.message} editable={!disabled} onChangeText={manager.setMessage} maxLength={2000}
          onSubmitEditing={send} returnKeyType="send" submitBehavior="submit" multiline accessibilityLabel="Message Still"
          placeholder="Ask Still…" placeholderTextColor={colors.muted} style={{fontSize:16,flex:1,minHeight:44,maxHeight:104,paddingVertical:12,color:colors.ink}}/>
        <Pressable accessibilityLabel="Send message" accessibilityRole="button" disabled={disabled||!manager.message.trim()} onPress={send}
          style={{padding:11,borderRadius:24,backgroundColor:!disabled&&manager.message.trim()?colors.forest:colors.sage}}>
          <ArrowUp color={!disabled&&manager.message.trim()?colors.white:colors.forest} size={22}/>
        </Pressable>
      </View>
    </View>
  </KeyboardAvoidingView>;
}
