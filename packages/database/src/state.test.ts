import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { InMemoryRepository } from './state';
const account = () => ({id: randomUUID(), label: 'Chequing' as const, balance: 10000, currency: 'CAD' as const, asOf: '2026-12-31'});
describe('repository transaction semantics', () => {
  it('serializes simultaneous updates and isolates returned state', async () => {
    const repository = new InMemoryRepository();
    await Promise.all([repository.update(s => s.accounts.push(account())), repository.update(s => s.accounts.push(account()))]);
    const state = await repository.read();
    expect(state.accounts).toHaveLength(2);
    state.accounts.length = 0;
    expect((await repository.read()).accounts).toHaveLength(2);
  });
  it('rolls back a rejected mutation', async () => {
    const repository = new InMemoryRepository();
    await expect(repository.update(s => { s.accounts.push(account()); throw new Error('reject'); })).rejects.toThrow();
    expect((await repository.read()).accounts).toHaveLength(0);
  });
  it('deletes every retained record', async () => {
    const repository = new InMemoryRepository();
    await repository.update(s => s.accounts.push(account()));
    await repository.deleteAll();
    expect((await repository.read()).accounts).toEqual([]);
  });
  it('preserves immutable verified baseline', async () => {
    const repository = new InMemoryRepository();
    await repository.update(s => { s.baseline = {id: randomUUID(), from: '2026-10-01', to: '2026-12-31', currency: 'CAD',
      income: 1, spending: 1, savings: 0, investments: 0, debtPrincipal: 0, interest: 0, netWorth: 0, createdAt: '2026-12-31'}; });
    await expect(repository.update(s => { s.baseline = null; })).rejects.toThrow('immutable');
  });
  it('preserves approved plan contents and prevents historical reactivation', async () => {
    const repository = new InMemoryRepository();
    const id = randomUUID();
    await repository.update(s => { s.plans = [{id, version: 1, status: 'approved', createdAt: '2026-12-31', approvedAt: '2026-12-31',
      result: {currency: 'CAD', date: '2026-12-31', nextPayday: '2027-01-15', available: 10000, reserveTotal: 20000,
        minimumCash: 0, spendable: 0, shortage: 10000, allocations: [], goalAllocations: [], savingsTotal: 0,
        assumptions: [], warnings: []}}]; });
    await expect(repository.update(s => { s.plans[0].result.spendable = 5000; })).rejects.toThrow('immutable');
    await repository.update(s => { s.plans[0].status = 'superseded'; });
    await expect(repository.update(s => { s.plans[0].status = 'approved'; })).rejects.toThrow('reactivated');
    expect((await repository.read()).plans[0].status).toBe('superseded');
  });

});
