import { describe, expect, it } from 'vitest';
import { InMemoryRepository } from '@fin/database';
import { FinancialManager } from '@fin/agent';
import { PlansService } from '../src/finance/plans.service';
import { ConversationInput } from '@fin/api-contracts';
describe('model boundary',()=>{
  it('rejects invalid model output without persisting conversation or facts',async()=>{
    const repo = new InMemoryRepository();
    const manager = {reply:async()=>({message:'invalid',automaticPlanApproval:true})} as unknown as FinancialManager;
    const service = new PlansService(repo,manager);
    await expect(service.converse({message:'Help me',shareWithModel:true})).rejects.toThrow('manager is unavailable');
    const state = await repo.read();expect(state.conversations).toHaveLength(0);expect(state.facts).toHaveLength(0);expect(state.plans).toHaveLength(0);
  });
  it('allows ordinary ISO dates in conversation',()=>{
    expect(ConversationInput.safeParse({message:'Plan for 2026-12-31',shareWithModel:false}).success).toBe(true);
  });
  it('rejects accidental raw statement and identifier pastes at the contract boundary',()=>{
    for(const message of ['account number: 123456789','date,amount\n2026-12-01,-20\n2026-12-02,30','contact@example.com']) {
      expect(ConversationInput.safeParse({message,shareWithModel:true}).success).toBe(false);
    }
  });
});
