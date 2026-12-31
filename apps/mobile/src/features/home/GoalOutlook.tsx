import React from 'react';
import { GoalAssessments, GoalType } from '@fin/api-contracts';
import { useGetGoalAssessments } from '@fin/api-client';
import { Body, Card, Notice, Row, Title } from '@fin/design-system';
import { money } from '../../shared/format';
import { LoadState } from '../../shared/LoadState';
export function GoalOutlook({ goals }: { goals: GoalType[] }) {
  const query = useGetGoalAssessments({ query: { queryKey: ['goal-assessments'], select: data => GoalAssessments.parse(data) } });
  if (!goals.length) return null;
  return <Card><Title>A realistic way forward</Title><Body>Your desired date is a starting point. These estimates come from the financial engine and your verified history.</Body>
    <LoadState loading={query.isPending} error={query.isError} retry={() => query.refetch()} />
    {query.data?.map(assessment => {
      const goal = goals.find(item => item.id === assessment.goalId);
      if (!goal) return null;
      return <Card key={assessment.goalId}><Title>{goal.purpose}</Title>
        {assessment.current ? <>
          <Row label="Estimated arrival" value={assessment.current.projectedDate ?? 'No funded timeline yet'} />
          <Row label="Needed each month for your desired date" value={money(assessment.current.requiredMonthly, goal.currency)} />
          <Notice error={!assessment.current.feasible}>{assessment.current.feasible ? assessment.current.sooner ? 'The evidence supports reaching this goal sooner.' : 'Your desired timeline appears achievable under these assumptions.' : 'Your current contribution does not support the desired date. Review a later date or a different contribution.'}</Notice>
          {assessment.allocatedMonthlyContribution !== null && <Row label="Contribution supported by current plan" value={money(assessment.allocatedMonthlyContribution, goal.currency)} />}
          {assessment.current.assumptions.map((text, i) => <Body key={i}>{text}</Body>)}
        </> : <Notice>More verified financial information is needed before estimating a timeline.</Notice>}
        {assessment.alternative && <><Row label="Alternative estimated date" value={assessment.alternative.projectedDate ?? 'No funded alternative yet'} />
          <Body>This alternative allocates the entire verified surplus to this one goal. Alternatives for different goals are mutually exclusive and cannot all be funded at once.</Body>
          {assessment.alternative.assumptions.map((text, i) => <Body key={i}>{text}</Body>)}</>}
        {assessment.assumptions.map((text, i) => <Body key={i}>{text}</Body>)}
      </Card>;
    })}
  </Card>;
}
