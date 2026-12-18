import { Outcome, Visit } from '../types';

export type VisitOutcomeFilter = Outcome | 'All';

export function filterVisits(
  visits: Visit[],
  query: string,
  dateFilter: string,
  outcomeFilter: VisitOutcomeFilter,
): Visit[] {
  const search = query.trim().toLocaleLowerCase();
  const date = dateFilter.trim();

  return visits
    .filter(visit => {
      const matchesQuery = !search || [
        visit.shopName,
        visit.outcome,
        visit.notes,
        visit.dateKey,
        new Date(visit.createdAt).toLocaleDateString(),
      ].some(value => value.toLocaleLowerCase().includes(search));
      const matchesDate = !date || visit.dateKey.startsWith(date);
      const matchesOutcome = outcomeFilter === 'All' || visit.outcome === outcomeFilter;
      return matchesQuery && matchesDate && matchesOutcome;
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}
