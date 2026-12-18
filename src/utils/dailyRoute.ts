import { DailyPlan, PlannedShop, Visit } from '../types';

export function hasVisitForPlannedShop(stop: PlannedShop, visits: Visit[]): boolean {
  return visits.some(visit =>
    visit.shopId === stop.shopId ||
    (!visit.shopId && visit.shopName.trim().toLocaleLowerCase() === stop.shopName.trim().toLocaleLowerCase()),
  );
}

export function isPlannedShopComplete(stop: PlannedShop, visits: Visit[]): boolean {
  return stop.completed || hasVisitForPlannedShop(stop, visits);
}

export function getDailyProgress(visits: Visit[], plan: DailyPlan): number {
  const manuallyCompletedWithoutVisit = plan.stops.filter(stop =>
    stop.completed && !hasVisitForPlannedShop(stop, visits),
  ).length;
  return visits.length + manuallyCompletedWithoutVisit;
}
