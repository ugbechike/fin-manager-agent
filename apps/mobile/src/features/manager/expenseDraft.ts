import { z } from 'zod/v3';
import { Category, Day } from '@fin/api-contracts';
import { minorUnits, today } from '../../shared/format';
export type ExpenseDraft = { amount: number; date: string; category: z.infer<typeof Category> };
export function parseExpenseMessage(message: string, currentDay = today()): ExpenseDraft | null {
  const match = message.trim().match(/^(?:\/expense\s+|(?:i\s+)?spent\s+\$?)(\d+(?:\.\d{1,2})?)\s+(?:on\s+)?([a-z-]+)(?:\s+(?:on\s+)?(\d{4}-\d{2}-\d{2}|today))?\.?$/i);
  if (!match) return null;
  const amount = minorUnits(match[1]);
  if (amount <= 0) throw new Error('Enter an expense greater than zero.');
  return { amount: -amount, category: Category.parse(match[2].toLowerCase()), date: Day.parse(!match[3] || match[3].toLowerCase() === 'today' ? currentDay : match[3]) };
}
