import React, { useState } from 'react';
import { router } from 'expo-router';
import { Body, Button, Card, Choices, Field, Heading, Notice, Page, Row, Title } from '@fin/design-system';
import { useOverview } from '../../shared/api';
import { EntryForm } from '../../shared/EntryForm';
import { reviewForm } from '../../shared/forms';
import { money } from '../../shared/format';
import { LoadState } from '../../shared/LoadState';
import { useManager } from './useManager';
import { ExpenseDraftCard } from './ExpenseDraftCard';
export default function ManagerScreen() {
  const manager = useManager();
  const overview = useOverview();
  const [reviewing, setReviewing] = useState(false);
  return <Page><Heading eyebrow="MANAGER / A THOUGHTFUL CONVERSATION" title={"Let's make\nprogress together."}
    subtitle="Your goals set the direction. Your real numbers keep us grounded." />
    <Card dark><Title light>What matters to you?</Title><Body light>Tell me what you are working towards, which expenses support your family or work, and what feels difficult right now.</Body></Card>
    <LoadState loading={manager.history.isPending} error={manager.history.isError} retry={() => manager.history.refetch()} />
    {manager.history.data?.map(conversation => <React.Fragment key={conversation.id}>
      <Card><Body>YOU</Body><Title>{conversation.message}</Title></Card>
      <Card><Body>{conversation.reply.modelUsed ? 'YOUR MANAGER · AI ASSISTED' : 'YOUR MANAGER · GUIDED DISCOVERY'}</Body>
        <Body>{conversation.reply.message}</Body>
        {conversation.reply.evidence.map((item, index) => <Notice key={index}>{item}</Notice>)}
        {conversation.reply.questions.map((question, index) => <Body key={index}>• {question}</Body>)}
        {conversation.reply.suggestedAction === 'goals' && <Button secondary label="Set a goal" onPress={() => router.push('/')} />}
        {conversation.reply.suggestedAction === 'import' && <Button secondary label="Review your money" onPress={() => router.push('/money')} />}
        {conversation.reply.suggestedAction === 'propose-plan' && <Button secondary label="Review a plan proposal" onPress={() => router.push('/plan')} />}
        {conversation.reply.suggestedAction === 'review' && <Button secondary label="Review your priorities" onPress={() => setReviewing(true)} />}
      </Card>
    </React.Fragment>)}
    <Card><Title>Your next thought</Title><Body>To log spending, try “I spent 12.50 on groceries today”. You will review the account and confirm before it is saved.</Body><Field label="Message to your manager" multiline value={manager.message} onChangeText={manager.setMessage} maxLength={2000} />
      <Body>Do not paste statements, account numbers, addresses, or other identifying information here. Messages are encrypted in the application database.</Body>
      <Choices label="Share this message and necessary financial context with OpenAI?" values={['guided only', 'use AI']} value={manager.share ? 'use AI' : 'guided only'} onChange={value => manager.setShare(value === 'use AI')} />
      <Body>AI is optional. When enabled, only selected context is sent with provider storage disabled; provider retention policies still apply. Plans and durable facts always need your confirmation.</Body>
      {manager.error && <Notice error>{manager.error}</Notice>}<Button label="Send message" onPress={manager.send} busy={manager.busy} disabled={!manager.message.trim() || Boolean(manager.draft)} />
    </Card>
    {manager.draft && <ExpenseDraftCard draft={manager.draft} accounts={overview.data?.accounts ?? []} onDone={manager.finishDraft} onCancel={manager.cancelDraft} />}
    <Card><Title>Keep the things that matter</Title><Body>Essential for your household? Important for work? Tell your manager before changing an expense.</Body>
      {overview.data?.recurring.map((item, index) => <React.Fragment key={index}>
        <Row label={`${index+1}. ${item.merchant ?? item.category} · ${item.count} payments`} value={money(item.amount, overview.data?.currency ?? 'CAD')} />
        {item.previousAmount !== undefined && item.previousAmount !== item.amount &&
          <Body>Previously {money(item.previousAmount, overview.data?.currency ?? 'CAD')}. Was this a price change or a different purchase?</Body>}
        {item.possibleOverlap && <Body>Another subscription covers similar dates. Do you use both for different purposes?</Body>}
      </React.Fragment>)}
      <Body>Recurring amounts are candidates for review, not proof that you have a subscription or do not use it.</Body>
      <Button secondary label="Review a category & usage" onPress={() => setReviewing(true)} />
      {overview.data?.facts.map(fact => <Body key={fact.id}>{fact.category}: {fact.decision} · usage {fact.usage}</Body>)}
    </Card>
    {reviewing && <EntryForm spec={reviewForm} onClose={() => setReviewing(false)} />}
  </Page>;
}
