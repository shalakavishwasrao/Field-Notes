import { Visit } from '../types';

export function recoverInterruptedVisits(visits: Visit[]): Visit[] {
  return visits.map(visit => visit.status === 'Syncing'
    ? { ...visit, status: 'Pending' }
    : visit);
}
