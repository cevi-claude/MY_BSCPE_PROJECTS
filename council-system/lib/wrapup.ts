// Numbers behind the semester wrap-up report. Pure, tested in wrapup.test.mjs. Money is in centavos.

export type Sem = { id: string; name: string; start_date: string | null; end_date: string | null; is_active: boolean; created_at: string };
export type Totals = { income: number; expenses: number };

const starts = (s: Sem) => s.start_date ?? s.created_at.slice(0, 10);

// Semesters that come after this one. Their money is backed out of the all-time totals to get this one's cash.
export const laterThan = (sem: Sem, all: Sem[]) =>
  all.filter((s) => s.id !== sem.id && (starts(s) > starts(sem) || (starts(s) === starts(sem) && s.created_at > sem.created_at)));

// opening + income - expenses = closing, always. For the latest semester closing is the dashboard's cash on hand.
export function termCash(allTime: Totals, term: Totals, later: Totals[]) {
  const net = (t: Totals) => t.income - t.expenses;
  const closing = net(allTime) - later.reduce((sum, t) => sum + net(t), 0);
  return { opening: closing - net(term), closing };
}

// Resolutions aren't tied to a semester, so they go by approval date. Null = the semester's dates don't say
// where it starts or ends (an active semester may still be open-ended).
export function approvedDuring<R extends { approved_date: string | null }>(sem: Sem, resolutions: R[]): R[] | null {
  const { start_date: from, end_date: to } = sem;
  if (!from || (!to && !sem.is_active)) return null;
  return resolutions.filter((r) => r.approved_date && r.approved_date >= from && (!to || r.approved_date <= to));
}

// Whole percent, or null when nobody was expected.
export const rate = (present: number, expected: number) => (expected ? Math.round((present / expected) * 100) : null);
