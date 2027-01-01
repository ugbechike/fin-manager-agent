import React,{useState} from 'react';
import {View,Switch,Text} from 'react-native';
import {Body,colors} from '@fin/design-system';
import {LockKeyhole,ChevronDown} from 'lucide-react-native';
import {Pill} from '../../shared/visual';

export function Privacy({enabled,change}:{enabled:boolean;change:(v:boolean)=>void}){
  const [open,setOpen]=useState(false);
  return <View style={{gap:10}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44}}>
      <Text style={{flexShrink:1,fontWeight:'600',fontSize:17,color:colors.ink}}>Use OpenAI for guidance</Text>
      <Switch accessibilityLabel="Use OpenAI for guidance" value={enabled} onValueChange={change} trackColor={{true:colors.forest}}/>
    </View>
    <Body>With permission, Still sends OpenAI selected financial details and conversation summaries. Original files stay on this device.</Body>
    <Pill icon={open?ChevronDown:LockKeyhole} label={open?'Less detail':'Privacy & guidance'} onPress={()=>setOpen(!open)}/>
    {open && <><Body>Approved records and chat messages are encrypted on the server. AI receives selected balances, dates, goals, bill amounts, spending patterns and structured details from recent AI conversations. Manager chat excludes raw messages, business names and account IDs. Separately approving statement analysis sends the redacted text you review, including business names, to OpenAI.</Body>
    <Body>Provider retention rules may apply. Turn this off in Settings to stop future requests on this device. Guided mode still works. Never paste statements or identifiers in chat.</Body>
    <Body>Still suggests changes. You decide what to save or approve. It cannot move money or cancel services.</Body></>}
  </View>;
}
