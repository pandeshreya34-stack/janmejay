export type UserRole = 'student' | 'admin';

export type AppPage =
  | 'landing'
  | 'dashboard'
  | 'explorer'
  | 'queue'
  | 'analytics'
  | 'admin';

export type FacilityPurpose =
  | 'study'
  | 'dining'
  | 'computing'
  | 'printing'
  | 'admin_services';

export type FacilityStatus = 'open' | 'limited' | 'closed';

export type CrowdLevel = 'Low' | 'Moderate' | 'High';

export type QueueStatus =
  | 'waiting'
  | 'called'
  | 'serving'
  | 'completed'
  | 'cancelled';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  department: string;
}

export interface FacilityCoordinates {
  x: number; // 0..100 campus map percentage X
  y: number; // 0..100 campus map percentage Y
}

export interface Facility {
  id: string;
  code: string;
  name: string;
  type: string;
  purpose: FacilityPurpose;
  zone: string;
  capacity: number;
  occupancy: number;
  status: FacilityStatus;
  avgServiceMinutes: number;
  coordinates: FacilityCoordinates;
  resources: string[];
  quietHours: string;
  peakHours: string;
  imageUrl?: string;
  dataSourceLabel: 'Admin-reported' | 'User-reported' | 'Simulated baseline';
  lastUpdated: string;
  supportsQueue: boolean;
  supportsBooking: boolean;
}

export interface QueueToken {
  id: string;
  tokenCode: string;
  userId: string;
  userName: string;
  facilityId: string;
  status: QueueStatus;
  servicePurpose: string;
  createdAt: string;
  estimatedWaitMinutes: number;
}

export interface Booking {
  id: string;
  userId: string;
  userName: string;
  facilityId: string;
  resourceName: string;
  date: string;
  timeSlot: string;
  status: 'confirmed' | 'cancelled';
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  userId: string;
  userName: string;
  facilityId: string;
  rating: number;
  reportedCrowd: CrowdLevel;
  comment: string;
  createdAt: string;
}

export interface UsageHistoryRecord {
  id: string;
  facilityId: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // HH:MM
  occupancyCount: number;
  capacity: number;
}

export interface FacilityRecommendation {
  facility: Facility;
  occupancyPct: number;
  crowdLevel: CrowdLevel;
  estimatedWaitMinutes: number;
  walkMinutes: number;
  score: number;
  reason: string;
}

export interface SlotPrediction {
  timeSlot: string;
  predictedPct: number;
  predictedCount: number;
  crowdLevel: CrowdLevel;
  sampleCount: number;
  historicalPercentages: number[];
}
