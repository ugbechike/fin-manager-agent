import React, { useState } from 'react';
import { router } from 'expo-router';
import { Amount, Body, Button, Card, Heading, Notice, Page, Row, Title } from '@fin/design-system';
import { useOverview, useProgress } from '../../shared/api';
import { LoadState } from '../../shared/LoadState';
import { EntryForm } from '../../shared/EntryForm';
import { FormSpec, goalForm } from '../../shared/forms';
import { editForm } from '../../shared/editForm';
import { money } from '../../shared/format';
import { useAuth } from '../../auth/AuthProvider';
import { GoalOutlook } from './GoalOutlook';
export default function HomeScreen() {
  const query = useOverview();
  const progress = useProgress();
  const { signOut, signOutError } = useAuth();
  const [goalEditor, setGoalEditor] = useState<FormSpec | null>(null);
  const overview = query.data;
  const approved = overview?.plans.find(p => p.status === 'approved');
  return <Page><Heading eyebrow="STILL / YOUR FINANCIAL PICTURE" title={"Make room for\nwhat matters."}
    subtitle="A clear view of today. A thoughtful plan for what comes next." />
    <LoadState loading={query.isPending} error={query.isError} retry={() => query.refetch()} />
    {overview && <>
      <Card dark><Body light>{approved ? `Plan snapshot · ${approved.result.date}` : 'Your next chapter'}</Body>
        <Title light>{approved ? 'What you can spend' : 'Start with your goals'}</Title>
        {approved ? <Amount light>{money(approved.result.spendable, approved.result.currency)}</Amount> :
          <Body light>Tell your manager what financial progress would mean for you. No imported data, no assumptions.</Body>}
        <Body light>{overview.nextPayday ? `Next payday · ${overview.nextPayday}` : 'Set your pay rhythm in Plan to see your next payday.'}</Body>
        <Button label={approved ? 'See your plan' : 'Meet your manager'} secondary onPress={() => router.push(approved ? '/plan' : '/manager')} />
      </Card>
      {approved && <Notice>This is an approved plan snapshot. Update balances and propose a new plan when money moves.</Notice>}
      <Card><Title>Your goals</Title>{overview.goals.length === 0 ? <Body>Big or small, your priorities come first.</Body> :
        overview.goals.map(goal => <React.Fragment key={goal.id}><Row label={goal.purpose} value={money(goal.target, goal.currency)} />
          <Body>{money(goal.current, goal.currency)} already saved · desired by {goal.targetDate}</Body>
          <Button secondary label={`Update ${goal.purpose} goal`} onPress={() => setGoalEditor(editForm(goalForm, goal, `/goals/${goal.id}`, "Update your goal"))} /></React.Fragment>)}
        <Button label="Add a goal" onPress={() => setGoalEditor(goalForm)} secondary />
      </Card>
      {goalEditor && <EntryForm key={goalEditor.path} spec={goalEditor} onClose={() => setGoalEditor(null)} />}
      <GoalOutlook goals={overview.goals} />
      <Card><Title>A verified starting point</Title>
        {overview.baseline ? <><Row label="History reviewed" value={`${overview.baseline.from} → ${overview.baseline.to}`} />
          <Row label="Starting net worth" value={money(overview.baseline.netWorth, overview.baseline.currency)} />
          {progress.data && <><Row label="Current net worth" value={money(progress.data.currentNetWorth, overview.baseline.currency)} />
            <Body>{progress.data.message}</Body></>}</> :
          <><Body>Import your history, review it, and confirm a baseline. Progress should rest on real evidence.</Body>
            <Button label="Bring your money into focus" onPress={() => router.push('/money')} secondary /></>}
      </Card>
      <Card><Title>One thoughtful step</Title><Body>Keep your essential household needs protected. Your manager will ask before suggesting a change.</Body>
        <Button label="Talk with your manager" onPress={() => router.push('/manager')} secondary /></Card>
    </>}
    {signOutError && <Notice error>{signOutError}</Notice>}
    <Button label="Sign out" secondary onPress={() => { void signOut(); }} />
  </Page>;
}
