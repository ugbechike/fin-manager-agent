import { z } from 'zod/v3';
import { Account, StoredStatement, Transaction, Goal, Obligation, IncomeInput, Fact, Baseline, Plan, Conversation } from '@fin/api-contracts';
export const StateSchema = z.object({imports: z.array(StoredStatement).default([]), accounts: z.array(Account), transactions: z.array(Transaction), goals: z.array(Goal),
  obligations: z.array(Obligation), income: IncomeInput.nullable(), facts: z.array(Fact), baseline: Baseline.nullable(),
  plans: z.array(Plan), conversations: z.array(Conversation)}).strict();
export type State = z.infer<typeof StateSchema>;
export const emptyState = (): State => ({imports: [], accounts: [], transactions: [], goals: [], obligations: [], income: null,
  facts: [], baseline: null, plans: [], conversations: []});
export interface Repository {
  read(): Promise<State>;
  update<T>(mutate: (state: State) => T | Promise<T>): Promise<T>;
  deleteAll(): Promise<void>;
  close?(): Promise<void>;
}
export function validateUpdate(before: State, after: State): State {
  const validated = StateSchema.parse(after);
  if (before.baseline && JSON.stringify(before.baseline) !== JSON.stringify(validated.baseline)) {
    throw new Error('The verified baseline is immutable');
  }
  for (const plan of before.plans.filter(p => p.status === 'approved' || p.status === 'superseded')) {
    const updated = validated.plans.find(p => p.id === plan.id);
    if (!updated || JSON.stringify({...plan, status: 'approved'}) !== JSON.stringify({...updated, status: 'approved'})) {
      throw new Error('Approved plan history is immutable');
    }
    if (updated.status === 'proposed') throw new Error('An approved plan cannot become a proposal');
    if (plan.status === 'superseded' && updated.status !== 'superseded') throw new Error('A historical plan cannot be reactivated');
  }
  return validated;
}
// Only for unit/integration tests. Production construction always requires PostgreSQL.
export class InMemoryRepository implements Repository {
  private state: State;
  private queue: Promise<unknown> = Promise.resolve();
  constructor(initial: State = emptyState()) { this.state = StateSchema.parse(initial); }
  async read(): Promise<State> { await this.queue; return structuredClone(this.state); }
  update<T>(mutate: (state: State) => T | Promise<T>): Promise<T> {
    const next = this.queue.then(async () => {
      const draft = structuredClone(this.state);
      const result = await mutate(draft);
      this.state = validateUpdate(this.state, draft);
      return result;
    });
    this.queue = next.catch(() => undefined);
    return next;
  }
  async deleteAll(): Promise<void> {
    const next = this.queue.then(() => { this.state = emptyState(); });
    this.queue = next;
    await next;
  }
}
