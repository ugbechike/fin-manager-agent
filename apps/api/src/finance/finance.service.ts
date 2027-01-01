import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod/v3';
import * as C from '@fin/api-contracts';
import { Repository } from '@fin/database';
import { spendingWindow, assessGoals, reconcile, measureProgress, validateStatement } from '@fin/financial-engine';
import { createBaseline, dayNow, currencyOf, overview, sameCurrency } from './queries';
import {saveReviewed} from './verified';
export const REPOSITORY = Symbol('REPOSITORY');
@Injectable()
export class FinanceService {
  constructor(@Inject(REPOSITORY) private readonly repo: Repository) {}
  async goalAssessments() { return assessGoals(overview(await this.repo.read()), dayNow()); }
  async overview() { return overview(await this.repo.read()); }
  async dashboard() {
    const s = await this.repo.read();
    const dates = s.transactions.map(row=>row.date).sort();
    return {imports:s.imports.slice(-50).reverse(),first:dates[0] ?? null,last:dates.at(-1) ?? null,
      window:spendingWindow(s.plans.find(p=>p.status==='approved'),s.transactions,dayNow())};
  }
  async transactions(offset: number, limit: number) {
    const state = await this.repo.read();
    return {items: [...state.transactions].sort((a,b) => b.date.localeCompare(a.date)).slice(offset,offset+limit), total: state.transactions.length, offset};
  }
  async accounts(input: z.infer<typeof C.AccountInput>, id?: string) {
    return this.repo.update(s => {
      sameCurrency(s,input.currency);
      if ((input.label === 'Credit card' || input.label === 'Line of credit') && input.balance > 0) {
        throw new BadRequestException('Debt account balances must be zero or negative.');
      }
      const account = {...input,id: id ?? randomUUID()};
      if (id) {
        const index = s.accounts.findIndex(a => a.id === id);
        if (index < 0) throw new NotFoundException('Account not found.');
        if (s.accounts[index].currency !== input.currency) throw new BadRequestException('Account currency cannot change.');
        s.accounts[index] = account;
      } else { s.accounts.push(account); }
      return account;
    });
  }
  async goal(input: z.infer<typeof C.GoalInput>, id?: string) {
    return this.repo.update(s => {
      sameCurrency(s,input.currency); const goal = {...input,id:id ?? randomUUID()};
      if (id) {
        const index = s.goals.findIndex(g => g.id === id);
        if (index < 0) throw new NotFoundException('Goal not found.');
        s.goals[index] = goal;
      } else s.goals.push(goal);
      return goal;
    });
  }
  async income(input: z.infer<typeof C.IncomeInput>) {
    return this.repo.update(s => {sameCurrency(s,input.currency); s.income = input; return input;});
  }
  async obligation(input: z.infer<typeof C.ObligationInput>, id?: string) {
    return this.repo.update(s => {
      sameCurrency(s,input.currency);
      if (input.reserved > input.amount) throw new BadRequestException('Reserved money cannot exceed the bill amount.');
      const item = {...input,id:id ?? randomUUID()};
      if (id) {
        const index = s.obligations.findIndex(o => o.id === id);
        if (index < 0) throw new NotFoundException('Obligation not found.');
        s.obligations[index] = item;
      } else s.obligations.push(item);
      return item;
    });
  }
  async verified(input:C.Reviewed){
    return this.repo.update(s=>{
      try{return saveReviewed(s,input);}
      catch(error){
        if(error instanceof BadRequestException)throw error;
        throw new BadRequestException('Check the statement totals and entries.');
      }
    });
  }
  async import(input: z.infer<typeof C.ImportInput>) { return this.addTransactions(input.transactions,'csv',input.statement); }
  async manual(input: z.infer<typeof C.TransactionInput>) { return this.addTransactions([input],'manual'); }
  private async addTransactions(inputs: z.infer<typeof C.TransactionInput>[], source: 'manual'|'csv', statement?: C.StatementType) {
    return this.repo.update(s => {
      if(statement?.sourceImportId)throw new BadRequestException('Review the document first.');
      for (const item of inputs) {
        const account = s.accounts.find(a => a.id === item.accountId);
        if (!account || account.currency !== item.currency) throw new BadRequestException('Select an account with matching currency.');
        sameCurrency(s,item.currency);
      }
      if (source === 'csv') {
        try { validateStatement(inputs,statement); }
        catch { throw new BadRequestException('Check statement dates, amounts, occurrences and balances.'); }
      }
      if (statement) {
        const {accountId,currency} = inputs[0];
        const prior = s.imports.find(record => record.accountId === accountId &&
          record.statement.from === statement.from && record.statement.to === statement.to);
        if (!prior) s.imports.push({id:randomUUID(),accountId,currency,statement});
        else {
          for (const key of ['openingBalance','closingBalance','interestCharges','minimumPayment'] as const) {
            if (prior.statement[key] !== undefined && statement[key] !== undefined && prior.statement[key] !== statement[key]) {
              throw new BadRequestException('Conflicting statement details for this period.');
            }
          }
          const merged = {...prior.statement,...statement};
          if (prior.statement.periodSource === 'statement') merged.periodSource = 'statement';
          try { validateStatement(inputs,merged); }
          catch { throw new BadRequestException('The new activity conflicts with previously reviewed balances.'); }
          prior.statement = merged;
        }
      }
      const result = reconcile(s.transactions, inputs, source);
      s.transactions = result.transactions;
      return {added:result.added,duplicates:result.duplicates,reconciled:result.reconciled};
    });
  }
  async baseline(input: z.infer<typeof C.BaselineInput>) { return this.repo.update(s => createBaseline(s,input)); }
  async fact(input: z.infer<typeof C.FactInput>) {
    return this.repo.update(s => {const fact = {...input,id:randomUUID()}; s.facts = s.facts.filter(f => f.category !== input.category); s.facts.push(fact); return fact;});
  }
  async progress() {
    const s = await this.repo.read();
    return {baseline:s.baseline,...measureProgress(s.accounts,s.baseline),
      message: currencyOf(s) ? 'Based on your confirmed account balances. Update balances to measure progress; this includes market changes and new borrowing liabilities.' : 'Add accounts and verify your baseline to begin.'};
  }
  async conversations() { return (await this.repo.read()).conversations.slice(-50); }
  async deleteAll() { await this.repo.deleteAll(); return {ok:true as const}; }
}
