import React from 'react';
import { PlanType } from '@fin/api-contracts';
import { Amount, Body, Button, Card, Notice, Row, Title } from '@fin/design-system';
import { usePlanActions } from './usePlanActions';
import { money } from '../../shared/format';
export function PlanCard({ plan }: { plan: PlanType }) {
  const action = usePlanActions();
  return <Card><Body>VERSION {plan.version} · {plan.status.toUpperCase()} · {plan.result.date}</Body>
    <Title>Money with a purpose</Title><Amount>{money(plan.result.spendable, plan.result.currency)}</Amount><Body>What you can spend after the listed reserves and cash buffer.</Body>
    <Row label="Cash available" value={money(plan.result.available, plan.result.currency)} />
    <Row label="Set aside for bills" value={money(plan.result.reserveTotal, plan.result.currency)} />
    <Row label="Toward goals" value={money(plan.result.savingsTotal, plan.result.currency)} />
    {plan.result.goalAllocations.map(item => <Row key={item.goalId} label={`Goal · ${item.purpose}`} value={money(item.amount, plan.result.currency)} />)}
    <Row label="Keep as a cash buffer" value={money(plan.result.minimumCash, plan.result.currency)} />
    {plan.result.shortage > 0 && <Notice error>There is a {money(plan.result.shortage, plan.result.currency)} cash shortage. Review the warnings before making any optional allocation.</Notice>}
    {plan.result.allocations.map(item => <Row key={item.obligationId} label={`${item.label} · due ${item.dueDate}`} value={money(item.amount, plan.result.currency)} />)}
    {plan.result.warnings.map((warning, i) => <Notice error key={i}>{warning}</Notice>)}
    {plan.result.assumptions.map((assumption, i) => <Body key={i}>{assumption}</Body>)}
    {action.error && <Notice error>{action.error}</Notice>}
    {plan.status === 'proposed' && <><Body>Approval activates this plan in your workspace. It does not move money or cancel services.</Body>
      <Button label="Approve this plan" onPress={() => action.approve(plan.id)} busy={action.busy} /></>}
  </Card>;
}
