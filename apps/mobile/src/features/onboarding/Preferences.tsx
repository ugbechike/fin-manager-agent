import React,{createContext,useContext,useEffect,useState,PropsWithChildren} from 'react';
import {ActivityIndicator} from 'react-native';
import {tokenStorage} from '../../auth/storage';
import {Welcome} from './Welcome';
import {router} from 'expo-router';
const Context=createContext({ai:false,change:(_v:boolean)=>{},error:''});
export const usePreferences=()=>useContext(Context);
export function Preferences({id,children}:PropsWithChildren<{id:string}>){
  const [mode,setMode]=useState<string|null>();
  const [error,setError]=useState('');
  const key='still.consent.v1.'+id;
  useEffect(()=>{tokenStorage.getItem(key).then(setMode).catch(()=>setMode(null));},[key]);
  async function save(ai:boolean,initial=false){
    const next=ai?'ai':'guided';
    if(!ai&&!initial)setMode('guided');
    setError('');
    try{
      await tokenStorage.setItem(key,next);
      setMode(next);
      if(initial)router.replace('/manager');
    }catch{setError('Could not save your preference. Please try again.');}
  }
  if(mode===undefined)return <ActivityIndicator/>;
  if(!mode)return <Welcome finish={v=>save(v,true)} error={error}/>;
  return <Context.Provider value={{ai:mode==='ai',change:v=>void save(v),error}}>{children}</Context.Provider>;
}
