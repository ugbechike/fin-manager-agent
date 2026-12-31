import { Day, IncomeInput, type IncomeType } from '@fin/api-contracts';
export const dateOf = (day: string): Date => new Date(Day.parse(day) + 'T00:00:00Z');
export const dayOf = (date: Date): string => date.toISOString().slice(0, 10);
export function addDays(day: string, count: number): string {
  const date = dateOf(day); date.setUTCDate(date.getUTCDate() + count); return dayOf(date);
}
export function addMonths(day: string, count: number): string {
  const date = dateOf(day);
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count + 1, 0));
  return dayOf(new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), Math.min(date.getUTCDate(), end.getUTCDate()))));
}
function adjusted(day: string, income: IncomeType): string {
  if (income.adjustment === 'none') return day;
  const step = income.adjustment === 'previous-business-day' ? -1 : 1;
  for (let i = 0; i < 110; i++) {
    const weekDay = dateOf(day).getUTCDay();
    if (weekDay !== 0 && weekDay !== 6 && !income.holidays.includes(day)) return day;
    day = addDays(day, step);
  }
  throw new Error('No business day found within the configured calendar');
}
export function generatePaydays(input: IncomeType, from: string, to: string): string[] {
  const income = IncomeInput.parse(input); Day.parse(from); Day.parse(to);
  if (to < from) throw new Error('End date precedes start date');
  if (dateOf(to).getTime() - dateOf(from).getTime() > 366 * 10 * 86400000) throw new Error('Maximum schedule is ten years');
  const days: string[] = [];
  const add = (day: string) => { const result = adjusted(day, income); if (result >= from && result <= to) days.push(result); };
  // Include adjacent periods because business-day adjustments can cross month boundaries.
  if (income.schedule === 'biweekly') {
    const offset = Math.floor((dateOf(from).getTime() - dateOf(income.anchorDate).getTime()) / (14 * 86400000)) - 9;
    for (let day = addDays(income.anchorDate, offset * 14); day <= addDays(to, 110); day = addDays(day, 14)) add(day);
  } else {
    const first = dateOf(addMonths(from, -4)); first.setUTCDate(1);
    const last = addMonths(to, 4);
    for (let month = first; dayOf(month) <= last; month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1))) {
      const y = month.getUTCFullYear(), m = month.getUTCMonth();
      const end = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      if (income.schedule === 'semi-monthly') { add(dayOf(new Date(Date.UTC(y, m, 15)))); add(dayOf(new Date(Date.UTC(y, m, end)))); }
      else add(dayOf(new Date(Date.UTC(y, m, Math.min(dateOf(income.anchorDate).getUTCDate(), end)))));
    }
  }
  return days.sort();
}
