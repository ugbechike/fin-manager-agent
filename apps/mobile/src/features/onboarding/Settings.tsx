import React from 'react';
import {Page,Heading,Button,Notice,Card} from '@fin/design-system';
import {useAuth} from '../../auth/AuthProvider';
import {DeleteData} from '../money/DeleteData';
import {usePreferences} from './Preferences';
import {Privacy} from './Privacy';
export default function Settings(){
  const auth=useAuth(),prefs=usePreferences();
  return <Page><Heading eyebrow="Still" title="Settings"/>
    <Card><Privacy enabled={prefs.ai} change={prefs.change}/>{prefs.error&&<Notice error>{prefs.error}</Notice>}</Card>
    <Button label="Sign out" onPress={auth.signOut} secondary/>
    {auth.signOutError&&<Notice error>{auth.signOutError}</Notice>}<DeleteData/></Page>;
}
