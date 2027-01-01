import React,{useState} from 'react';
import { Body, Button, Card, Choices, Field, Notice, Row, Title } from '@fin/design-system';
import { FormSpec } from './forms';
import { useEntryForm } from './useEntryForm';
export function EntryForm({ spec, onClose,onSaved,compact=false }: { compact?:boolean; spec: FormSpec; onClose: () => void; onSaved?:()=>void }) {
  const [editing,setEditing]=useState(!compact);
  const { values, error, change, save, busy } = useEntryForm(spec, onSaved??onClose);
  return <Card><Title>{spec.title}</Title><Body>{spec.description}</Body>
    {spec.fields.map(field => !editing&&field.initial&&field.key!=='kind'&&field.key!=='category'&&field.key!=='protected'?
      <Row key={field.key} label={field.label.replace(' (YYYY-MM-DD)','')} value={field.kind==='money'?'$'+field.initial:field.initial}/>:
      !editing&&field.key==='holidays'?null:field.values ? <Choices key={field.key} label={field.label} values={field.values}
      value={values[field.key]} onChange={value => change(field.key, value)} /> :
      <Field key={field.key} label={field.label} value={values[field.key]} onChangeText={value => change(field.key, value)}
        autoCapitalize="none" keyboardType={field.kind === 'number' ? 'number-pad' : 'default'} />)}
    {!editing&&<Button label="Edit details" secondary onPress={()=>setEditing(true)}/>}
    {error && <Notice error>{error}</Notice>}<Button label={spec.submit ?? 'Save'} onPress={save} busy={busy} />
    <Button label="Cancel" onPress={onClose} secondary disabled={busy} />
  </Card>;
}
