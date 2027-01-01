import registry from '../../../skills/registry.json';
import type { OverviewType } from '@fin/api-contracts';
export type SkillName = keyof typeof registry.skills;
export function classifyIntent(message: string): SkillName {
  if (/debt|interest|credit|loan/i.test(message)) return 'debt-management';
  if (/salary|payday|paycheque|rent|bill|cash flow/i.test(message)) return 'cash-flow-optimization';
  if (/goal|sav(e|ing)|deadline|target/i.test(message)) return 'goal-discovery';
  if (/import|statement|transaction/i.test(message)) return 'statement-analysis';
  if (/subscription|cancel|expense|reduce|merchant|duplicate|recurring/i.test(message)) return 'expense-optimization';
  if (/progress|improv|baseline/i.test(message)) return 'progress-evaluation';
  if (/remember|family|work|essential/i.test(message)) return 'financial-memory';
  if (/budget|spend/i.test(message)) return 'budget-management';
  if (/plan|allocat/i.test(message)) return 'financial-planning';
  return 'financial-discovery';
}
export function selectSkills(message: string, overview: OverviewType): SkillName[] {
  const skills = new Set<SkillName>([classifyIntent(message), 'financial-memory']);
  if (!overview.goals.length) skills.add('goal-discovery');
  if (!overview.baseline) skills.add('statement-analysis');
  if (overview.recurring.length) skills.add('expense-optimization');
  return [...skills];
}
export function instructionsFor(skills: SkillName[]): string {
  return `Runtime skills ${registry.version}\n` + skills.map(name => `${name}: ${registry.skills[name]}`).join('\n');
}
