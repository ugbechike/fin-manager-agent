import React from 'react';
import { GoalAssessments, GoalType } from '@fin/api-contracts';
import { useGetGoalAssessments } from '@fin/api-client';
import { Body, Card, Notice, Row, Title } from '@fin/design-system';
import { money } from '../../shared/format';
import { LoadState } from '../../shared/LoadState';
export function GoalOutlook({ goals }: { goals: GoalType[] }) {
  const query = useGetGoalAssessments({ query: { queryKey: ['goal-assessments'], select: data => GoalAssessments.parse(data) } });
  if (!goals.length) return null;
  return <Card><Title>Goal outlook</Title>
    <LoadState loading={query.isPending} error={query.isError} retry={() => query.refetch()} />
    {query.data?.map(assessment => {
      const goal = goals.find(item => item.id === assessment.goalId);
      if (!goal) return null;
      return <React.Fragment key={assessment.goalId}><Title>{goal.purpose}</Title>
        {assessment.current ? <>
          <Row label="Estimated arrival" value={assessment.current.projectedDate ?? 'No funded timeline yet'} />
          <Row label="Needed monthly" value={money(assessment.current.requiredMonthly, goal.currency)} />
          <Notice error={!assessment.current.feasible}>{assessment.current.feasible ? assessment.current.sooner ? 'The evidence supports reaching this goal sooner.' : 'Your desired timeline appears achievable under these assumptions.' : 'Your current contribution does not support the desired date. Review a later date or a different contribution.'}</Notice>
          {assessment.allocatedMonthlyContribution !== null && <Row label="Plan supports" value={money(assessment.allocatedMonthlyContribution, goal.currency)} />}

        </> : <Notice>More verified financial information is needed before estimating a timeline.</Notice>}
        {assessment.alternative && <><Row label="Alternative date" value={assessment.alternative.projectedDate ?? 'No funded alternative yet'} />
          <Body>This assumes your whole verified surplus goes to this goal alone.</Body>
          </>}

      </React.Fragment>;
    })}
  </Card>;
}
