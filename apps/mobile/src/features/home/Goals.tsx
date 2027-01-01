import React,{useState} from 'react';
import {View} from 'react-native';
import {GoalType} from '@fin/api-contracts';
import {Body,Card,Row,Title} from '@fin/design-system';
import {Pencil} from 'lucide-react-native';
import {Bar,Pill} from '../../shared/visual';
import {money} from '../../shared/format';
import {goalForm} from '../../shared/forms';
import {editForm} from '../../shared/editForm';
import {EntryForm} from '../../shared/EntryForm';
export function Goals({goals}:{goals:GoalType[]}){
  const [editing,setEditing]=useState('');
  if(!goals.length)return null;
  return <Card><Title>Goal progress</Title>
    {goals.map(g=>editing===g.id?<EntryForm key={g.id} spec={editForm(goalForm,g,'/goals/'+g.id,'Update progress')} onClose={()=>setEditing('')}/>:
      <View key={g.id} style={{gap:9}}>
        <Row label={g.purpose==='debt'?'Debt repaid':g.purpose==='emergency'?'Emergency fund':g.purpose} value={money(g.current,g.currency)+' / '+money(g.target,g.currency)}/>
        <Bar value={g.current} total={g.target}/>
        <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
          <Body>By {g.targetDate}</Body><Pill icon={Pencil} label="Update" onPress={()=>setEditing(g.id)}/>
        </View>
      </View>)}
  </Card>;
}
