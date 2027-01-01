import { BadRequestException, Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod/v3';
import * as C from '@fin/api-contracts';
import { Repository, State } from '@fin/database';
import { FinancialManager } from '@fin/agent';
import { calculatePlan } from '@fin/financial-engine';
import { REPOSITORY } from './finance.service';
import { overview } from './queries';
export const MANAGER = Symbol('MANAGER');
function calculate(state: State, date: string) {
  if (!state.income || !state.accounts.length || !state.baseline) throw new BadRequestException('Confirm income, accounts, and a verified baseline before proposing a plan.');
  if (!state.accounts.some(a => a.label === 'Chequing')) throw new BadRequestException('Add a verified chequing account. Savings and credit limits are protected from payday spending.');
  if (state.accounts.some(a => a.asOf !== date)) throw new BadRequestException('Update all account balances as of the plan date first.');
  return C.PlanResult.parse(calculatePlan({accounts:state.accounts,obligations:state.obligations,income:state.income,goals:state.goals,date}));
}
@Injectable()
export class PlansService {
  constructor(@Inject(REPOSITORY) private readonly repo: Repository, @Inject(MANAGER) private readonly manager: FinancialManager) {}
  async propose(input: z.infer<typeof C.ProposalInput>) {
    return this.repo.update(s => {
      const result = calculate(s,input.date);
      const plan = C.Plan.parse({id:randomUUID(),version:s.plans.length+1,status:'proposed',createdAt:new Date().toISOString(),approvedAt:null,result});
      s.plans.push(plan); return plan;
    });
  }
  async approve(id: string) {
    return this.repo.update(s => {
      const plan = s.plans.find(p => p.id === id);
      if (!plan) throw new NotFoundException('Plan not found.');
      if (plan.status !== 'proposed') throw new BadRequestException('Only a proposed plan can be approved.');
      const result = calculate(s,plan.result.date);
      if (JSON.stringify(result) !== JSON.stringify(plan.result)) throw new BadRequestException('Your financial inputs changed. Propose a new plan before approving.');
      for (const old of s.plans) if (old.status === 'approved') old.status = 'superseded';
      plan.status = 'approved'; plan.approvedAt = new Date().toISOString();
      return plan;
    });
  }
  async converse(input: z.infer<typeof C.ConversationInput>) {
    const state = await this.repo.read();
    let reply: C.ReplyType;
    try { reply = C.ManagerReply.parse(await this.manager.reply(input.message, overview(state,true), input.shareWithModel,state.conversations.slice(-5))); }
    catch { throw new ServiceUnavailableException('The manager is unavailable. Check the configured model and API credentials, or turn off AI sharing to use guided discovery.'); }
    const conversation = C.Conversation.parse({id:randomUUID(),createdAt:new Date().toISOString(),message:input.message,reply});
    return this.repo.update(s => {
      if (JSON.stringify(s) !== JSON.stringify(state)) throw new BadRequestException('Financial data changed during this conversation. Please retry.');
      s.conversations.push(conversation); return conversation;
    });
  }
}
