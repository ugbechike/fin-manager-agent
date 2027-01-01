import React from 'react';
import {Body,Button,Choices} from '@fin/design-system';

export function displayMerchant(words?:string[]){
  return words?.join(' ')||'No merchant selected';
}

export function MerchantReview({words=[],change}:{words?:string[];change:(words:string[])=>void}){
  const [original]=React.useState(words);
  const restore=original.length>words.length&&<Button secondary label="Restore suggested name" onPress={()=>change(original)}/>;
  if(!words.length)return <><Body>No business name will be saved.</Body>{restore}</>;
  return <>
    <Body>Keep only the business name. Remove personal details and references.</Body>
    <Choices label="Tap a word to remove it" values={words.map((word,i)=>
      words.indexOf(word)===words.lastIndexOf(word)?word:word+' · '+(i+1))}
      value="" onChange={choice=>change(words.filter((word,i)=>word!==choice&&word+' · '+(i+1)!==choice))}/>
    {restore}
    <Button secondary label="Omit merchant" onPress={()=>change([])}/>
  </>;
}
