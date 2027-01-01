import React, { useState } from 'react';
import { Body, Button, Card, Field, Heading, Notice, Page, Row, Title } from '@fin/design-system';
import { useOverview } from '../../shared/api';
import { FormSpec, incomeForm, obligationForm } from '../../shared/forms';
import { EntryForm } from '../../shared/EntryForm';
import { editForm } from '../../shared/editForm';
import { LoadState } from '../../shared/LoadState';
import { money, today } from '../../shared/format';
import { PlanCard } from './PlanCard';
import { usePlanActions } from './usePlanActions';
export default function PlanScreen() {
  const query = useOverview();
  const action = usePlanActions();
  const [form, setForm] = useState<FormSpec | null>(null);
  const [date, setDate] = useState(today());
  const data = query.data;
  return <Page><Heading eyebrow="PLAN / GIVE EVERY DOLLAR A PURPOSE" title={"A plan for\nyour real life."}
    subtitle="Protect what matters, see what is possible, and choose your next step." />
    <LoadState loading={query.isPending} error={query.isError} retry={() => query.refetch()} />
    {data && <>
      <Card><Title>Your pay rhythm</Title>{data.income ? <><Row label={data.income.schedule} value={money(data.income.amountPerPayday, data.income.currency)} />
        <Body>Next payday: {data.nextPayday ?? 'Not available'}</Body></> : <Body>Add your income schedule and the cash buffer you want to protect.</Body>}
        <Button secondary label={data.income ? 'Update pay rhythm' : 'Set pay rhythm'} onPress={() => setForm(data.income ? editForm(incomeForm, data.income, '/income', 'Update your pay rhythm') : incomeForm)} />
      </Card>
      <Card><Title>Upcoming commitments</Title>{data.obligations.length === 0 && <Body>No bills added yet. Include essentials, debt minimums, and irregular obligations before planning.</Body>}
        {data.obligations.map(bill => <React.Fragment key={bill.id}><Row label={`${bill.label} · ${bill.dueDate}`} value={money(bill.amount, bill.currency)} />
          <Body>{money(bill.reserved, bill.currency)} already reserved · {bill.protected ? 'Protected' : 'Reviewable'} · {bill.cadence}</Body>
          <Button secondary label={`Update ${bill.label} reserve / due date`} onPress={() => setForm(editForm(obligationForm, bill, `/obligations/${bill.id}`, 'Update a commitment'))} /></React.Fragment>)}
        <Button secondary label="Add a commitment" onPress={() => setForm(obligationForm)} />
      </Card>
      {form && <EntryForm key={form.path} spec={form} onClose={() => setForm(null)} />}
      <Card><Title>Make a plan for today</Title><Body>First update every account balance in Money for the selected date. Confirm all bills, existing reserves, and your baseline. A proposal always needs your approval.</Body>
        <Field label="Plan date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
        {!data.baseline && <Notice>Confirm your manual or imported history in Money before proposing a plan.</Notice>}
        {action.error && <Notice error>{action.error}</Notice>}
        <Button label="Balances verified — propose a plan" onPress={() => action.propose(date)} busy={action.busy} disabled={!data.baseline || !data.income} />
      </Card>
      {data.plans.filter(plan => plan.status !== 'superseded').map(plan => <PlanCard key={plan.id} plan={plan} />)}
    </>}
  </Page>;
}
