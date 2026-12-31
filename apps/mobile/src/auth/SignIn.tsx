import React, { useState } from 'react';
import { Body, Button, Card, Field, Heading, Notice, Page, Title } from '@fin/design-system';
import { configured, supabase } from './client';
export function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function signIn() {
    if (!supabase) return;
    setBusy(true); setError('');
    try {
      const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) setError('Sign-in failed. Check your email and password.');
      else setPassword('');
    } catch { setError('Unable to connect. Please try again.'); } finally { setBusy(false); }
  }
  return <Page><Heading eyebrow="STILL / PRIVATE FINANCIAL MANAGER" title={"More clarity.\nMore possibility."}
    subtitle="A thoughtful place to understand your money and make room for what matters." />
    <Card dark><Title light>Your money, with purpose.</Title><Body light>Start with your goals. Build a plan around your real life. Every change stays in your hands.</Body></Card>
    {!configured ? <Notice>Setup needed: configure the API URL and Supabase public settings in apps/mobile/.env. Use the private account created by your administrator.</Notice> :
      <Card><Title>Welcome back</Title><Body>Sign in to your private workspace.</Body>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
        {error && <Notice error>{error}</Notice>}<Button label="Sign in" onPress={signIn} busy={busy} disabled={!email || !password} />
      </Card>}
    <Body>Private access only. Your original bank statements stay on this device.</Body>
  </Page>;
}
