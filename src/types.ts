export type Outcome = 'Interested' | 'Follow-up' | 'Not Interested' | 'Closed';
export type VisitStatus = 'Pending' | 'Syncing' | 'Synced' | 'Failed';
export type VisitLocation = {
  latitude: number;
  longitude: number;
  capturedAt: number;
};
export type ProductInterest = {
  productName: string;
  quantity?: number;
  unit?: string;
  sampleRequested: boolean;
  orderInterest: boolean;
};
export type PlannedShop = {
  shopId: string;
  shopName: string;
  completed: boolean;
};
export type DailyPlan = {
  dateKey: string;
  target: number;
  stops: PlannedShop[];
};
export type Visit = {
  id: string;
  shopId?: string;
  shopName: string;
  outcome: Outcome;
  followUpDate?: string;
  location?: VisitLocation;
  products?: ProductInterest[];
  notes: string;
  createdAt: number;
  dateKey: string;
  status: VisitStatus;
  retryCount: number;
  lastError?: string;
  syncedAt?: number;
};
export type Shop = {
  id: string;
  name: string;
  address: string;
  contact: string;
};
