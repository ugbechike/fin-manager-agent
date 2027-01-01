import React,{PropsWithChildren,useEffect,useRef} from 'react';
import {Animated,AccessibilityInfo,Text,View,Pressable,Platform} from 'react-native';
import Svg,{Path,Circle,Ellipse,G} from 'react-native-svg';
import {colors} from '@fin/design-system';
import {LucideIcon} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

export const feedback=()=>{if(Platform.OS==='ios') void Haptics.selectionAsync().catch(()=>undefined);};
export function Rise({children}:PropsWithChildren) {
  const value=useRef(new Animated.Value(0)).current;
  useEffect(()=>{
    let active=true;
    void AccessibilityInfo.isReduceMotionEnabled().catch(()=>true).then(reduced=>{
      if(active) Animated.timing(value,{toValue:1,duration:reduced?0:300,useNativeDriver:Platform.OS!=='web'}).start();
    });
    return ()=>{active=false;};
  },[value]);
  return <Animated.View style={{opacity:value.interpolate({inputRange:[0,1],outputRange:[0.5,1]}),
    transform:[{translateY:value.interpolate({inputRange:[0,1],outputRange:[6,0]})}]}}>{children}</Animated.View>;
}
export function Bloom({size=34,light=false}:{size?:number;light?:boolean}){
  return <Svg width={size} height={size} viewBox="0 0 40 40" accessibilityLabel="Still">
    <G fill={light?'#D4EBBC':colors.forest}>{Array.from({length:9},(_,i)=>
      <Ellipse key={i} cx="20" cy="9.6" rx="3.5" ry="9.4" rotation={i*40} origin="20,20"/>)}</G>
  </Svg>;
}
export function Landscape(){
  return <View style={{borderRadius:28,overflow:'hidden',aspectRatio:1.95,backgroundColor:'#DCE5CF'}}>
    <Svg width="100%" height="100%" viewBox="0 0 360 185" preserveAspectRatio="xMidYMid slice">
      <Circle cx="245" cy="68" r="40" fill="#FCEDBD"/>
      <Path d="M0 96 Q70 26 155 90 T360 62 V185 H0Z" fill="#9BB9A3"/>
      <Path d="M0 122 Q89 100 157 110 Q270 114 360 45 V185 H0Z" fill="#517F6C"/>
      <Path d="M0 59 Q55 74 93 111 T360 144 V185 H0Z" fill="#285747"/>
      <Path d="M0 147 Q92 112 203 147 T360 117 V185 H0Z" fill="#103F33"/>
      <Path d="M208 112 Q85 126 204 144 Q290 161 145 190 H225 Q298 153 211 140 Q110 125 208 112" fill="#D8E8C7"/>
      {[0,1,2].map(i=><Path key={i} d="M0 4 Q4 0 8 5 Q12 0 16 4" x={70+i*23} y={37-i%2*11} stroke="#285747" strokeWidth="1.6" fill="none"/>)}
    </Svg></View>;
}
export function Brand(){return <View style={{flexDirection:'row',gap:9,alignItems:'center'}}>
  <Bloom/><Text style={{color:colors.forest,fontWeight:'600',fontSize:27,letterSpacing:-1}}>Still</Text></View>;}
export function Pill({icon:Icon,label,onPress}:{icon:LucideIcon;label:string;onPress:()=>void}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={()=>{feedback();onPress();}}
    style={({pressed})=>({flexDirection:'row',backgroundColor:pressed?colors.line:colors.sage,borderRadius:24,
      minHeight:44,alignItems:'center',paddingHorizontal:14,gap:7,alignSelf:'flex-start'})}>
    <Icon size={17} color={colors.forest}/><Text style={{color:colors.forest,fontSize:14,fontWeight:'600'}}>{label}</Text>
  </Pressable>;
}
export function Bar({value,total}:{value:number;total:number}){
  if(total<=0)return null;
  const percent=Math.min(100,Math.max(0,Math.round(value/total*100)));
  return <View accessibilityRole="progressbar" accessibilityValue={{min:0,max:100,now:percent}}
    style={{height:9,borderRadius:6,backgroundColor:colors.sage,overflow:'hidden'}}>
    <View style={{height:9,width:`${percent}%`,borderRadius:6,backgroundColor:'#39745A'}}/>
  </View>;
}
