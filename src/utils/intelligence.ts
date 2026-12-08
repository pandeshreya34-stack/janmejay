import {
  CrowdLevel,
  Facility,
  FacilityCoordinates,
  FacilityPurpose,
  FacilityRecommendation,
  QueueToken,
  SlotPrediction,
  UsageHistoryRecord,
} from '../types/campus';

export const TIME_SLOTS = [
  '08:00',
  '10:00',
  '12:00',
  '14:00',
  '16:00',
  '18:00',
  '20:00',
] as const;

export const PURPOSE_LABELS: Record<FacilityPurpose, string> = {
  study: 'Study Space',
  dining: 'Dining & Café',
  computing: 'Computer Lab',
  printing: 'Printing & Copy',
  admin_services: 'Admin Office',
};

/**
 * A. Crowd Classification
 * Occupancy = (Current Users / Maximum Capacity) * 100
 * 0-40% -> Low | 41-75% -> Moderate | >75% -> High
 */
export function calculateOccupancyPct(occupancy: number, capacity: number): number {
  if (capacity <= 0) return 0;
  return Math.round((Math.max(0, occupancy) / capacity) * 100);
}

export function classifyCrowd(occupancy: number, capacity: number): CrowdLevel {
  const pct = calculateOccupancyPct(occupancy, capacity);
  if (pct <= 40) return 'Low';
  if (pct <= 75) return 'Moderate';
  return 'High';
}

export function classifyCrowdFromPct(pct: number): CrowdLevel {
  if (pct <= 40) return 'Low';
  if (pct <= 75) return 'Moderate';
  return 'High';
}

/**
 * Computes walking distance in minutes between two campus map coordinates.
 */
export function estimateWalkMinutes(
  from: FacilityCoordinates,
  to: FacilityCoordinates
): number {
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const distUnits = Math.sqrt(dx * dx + dy * dy);
  // 100 map units ~ 12 min walk across campus; min 1 min
  return Math.max(1, Math.round((distUnits / 100) * 12));
}

/**
 * Estimates waiting time in minutes based on occupancy utilization and active queue tokens.
 */
export function estimateWaitMinutes(
  facility: Facility,
  activeQueueCount: number
): number {
  if (facility.status === 'closed') return 0;
  const pct = calculateOccupancyPct(facility.occupancy, facility.capacity);
  const queueDelay = activeQueueCount * Math.max(2, Math.round(facility.avgServiceMinutes * 0.75));
  if (pct <= 40) {
    return queueDelay > 0 ? queueDelay : 0;
  }
  if (pct <= 75) {
    const baseWait = Math.round(((pct - 40) / 35) * facility.avgServiceMinutes);
    return baseWait + queueDelay;
  }
  const surgeWait = Math.round(
    facility.avgServiceMinutes + ((pct - 75) / 25) * (facility.avgServiceMinutes * 1.4)
  );
  return surgeWait + queueDelay;
}

/**
 * B. Smart Recommendation Engine
 * Filters out closed and full facilities, then ranks by:
 * 1) Occupancy ratio
 * 2) Estimated wait time
 * 3) Walking distance from student's campus reference point
 */
export function recommendFacilities(
  facilities: Facility[],
  purpose: FacilityPurpose | 'all',
  queues: QueueToken[],
  origin: FacilityCoordinates = { x: 48, y: 50 }
): FacilityRecommendation[] {
  const activeCounts = new Map<string, number>();
  for (const q of queues) {
    if (q.status === 'waiting' || q.status === 'called' || q.status === 'serving') {
      activeCounts.set(q.facilityId, (activeCounts.get(q.facilityId) ?? 0) + 1);
    }
  }

  const suitable = facilities.filter((f) => {
    if (purpose !== 'all' && f.purpose !== purpose) return false;
    if (f.status === 'closed') return false;
    if (f.occupancy >= f.capacity) return false;
    return true;
  });

  const scored: FacilityRecommendation[] = suitable.map((f) => {
    const occupancyPct = calculateOccupancyPct(f.occupancy, f.capacity);
    const ratio = f.capacity > 0 ? f.occupancy / f.capacity : 1;
    const activeCount = activeCounts.get(f.id) ?? 0;
    const wait = estimateWaitMinutes(f, activeCount);
    const walk = estimateWalkMinutes(origin, f.coordinates);
    const crowdLevel = classifyCrowd(f.occupancy, f.capacity);

    // Weighted transparent score (lower is better)
    const statusPenalty = f.status === 'limited' ? 0.15 : 0;
    const score = Number((ratio + wait * 0.015 + walk * 0.01 + statusPenalty).toFixed(3));

    const availableSeats = Math.max(0, f.capacity - f.occupancy);
    const reason =
      wait === 0
        ? `${occupancyPct}% occupied (${availableSeats} spots free) · No wait · ${walk} min walk`
        : `${occupancyPct}% occupied (${availableSeats} spots free) · ~${wait} min wait · ${walk} min walk`;

    return {
      facility: f,
      occupancyPct,
      crowdLevel,
      estimatedWaitMinutes: wait,
      walkMinutes: walk,
      score,
      reason,
    };
  });

  scored.sort((a, b) => {
    if (a.occupancyPct !== b.occupancyPct) {
      return a.occupancyPct - b.occupancyPct;
    }
    if (a.estimatedWaitMinutes !== b.estimatedWaitMinutes) {
      return a.estimatedWaitMinutes - b.estimatedWaitMinutes;
    }
    return a.walkMinutes - b.walkMinutes;
  });

  return scored.slice(0, 3);
}

/**
 * Finds lower-congestion alternative facilities for the same purpose as targetFacility.
 */
export function getAlternativeFacilities(
  target: Facility,
  allFacilities: Facility[],
  queues: QueueToken[]
): FacilityRecommendation[] {
  const candidates = allFacilities.filter(
    (f) => f.id !== target.id && f.purpose === target.purpose
  );
  return recommendFacilities(candidates, target.purpose, queues, target.coordinates);
}

/**
 * C. Congestion Prediction
 * Predicted Occupancy % = Sum(Previous Slot Occupancies %) / Number of Valid Records
 */
export function predictSlotCongestion(
  facility: Facility,
  timeSlot: string,
  history: UsageHistoryRecord[]
): SlotPrediction {
  const matching = history.filter(
    (r) => r.facilityId === facility.id && r.timeSlot === timeSlot && r.capacity > 0
  );

  if (matching.length === 0) {
    const fallbackPct = calculateOccupancyPct(facility.occupancy, facility.capacity);
    return {
      timeSlot,
      predictedPct: fallbackPct,
      predictedCount: facility.occupancy,
      crowdLevel: classifyCrowdFromPct(fallbackPct),
      sampleCount: 0,
      historicalPercentages: [],
    };
  }

  const historicalPercentages = matching.map((r) =>
    Math.round((r.occupancyCount / r.capacity) * 100)
  );
  const sumPct = historicalPercentages.reduce((acc, v) => acc + v, 0);
  const predictedPct = Math.round(sumPct / historicalPercentages.length);
  const predictedCount = Math.round((predictedPct / 100) * facility.capacity);

  return {
    timeSlot,
    predictedPct,
    predictedCount,
    crowdLevel: classifyCrowdFromPct(predictedPct),
    sampleCount: historicalPercentages.length,
    historicalPercentages,
  };
}

export function predictAllSlotsForFacility(
  facility: Facility,
  history: UsageHistoryRecord[]
): SlotPrediction[] {
  return TIME_SLOTS.map((slot) => predictSlotCongestion(facility, slot, history));
}

export function getNextSlot(currentSlot: string): string {
  const idx = TIME_SLOTS.indexOf(currentSlot as (typeof TIME_SLOTS)[number]);
  if (idx === -1 || idx === TIME_SLOTS.length - 1) return TIME_SLOTS[0];
  return TIME_SLOTS[idx + 1];
}

/**
 * Measures improvement between crowded facilities (>75%) and recommended alternatives.
 */
export function computeRedirectionImpact(
  facilities: Facility[],
  queues: QueueToken[]
): {
  crowdedCount: number;
  avgCrowdedWait: number;
  avgRecommendedWait: number;
  waitReductionPct: number;
  loadBalanceGainPct: number;
} {
  const activeCounts = new Map<string, number>();
  for (const q of queues) {
    if (q.status === 'waiting' || q.status === 'called' || q.status === 'serving') {
      activeCounts.set(q.facilityId, (activeCounts.get(q.facilityId) ?? 0) + 1);
    }
  }

  const openFacilities = facilities.filter((f) => f.status !== 'closed');
  const crowded = openFacilities.filter(
    (f) => classifyCrowd(f.occupancy, f.capacity) === 'High'
  );

  if (crowded.length === 0) {
    return {
      crowdedCount: 0,
      avgCrowdedWait: 0,
      avgRecommendedWait: 0,
      waitReductionPct: 0,
      loadBalanceGainPct: 0,
    };
  }

  let totalCrowdedWait = 0;
  let totalAltWait = 0;
  let totalPctGap = 0;
  let pairedCount = 0;

  for (const c of crowded) {
    const cWait = estimateWaitMinutes(c, activeCounts.get(c.id) ?? 0);
    const alts = getAlternativeFacilities(c, openFacilities, queues);
    if (alts.length > 0) {
      totalCrowdedWait += cWait;
      totalAltWait += alts[0].estimatedWaitMinutes;
      totalPctGap += calculateOccupancyPct(c.occupancy, c.capacity) - alts[0].occupancyPct;
      pairedCount += 1;
    }
  }

  if (pairedCount === 0) {
    return {
      crowdedCount: crowded.length,
      avgCrowdedWait: 0,
      avgRecommendedWait: 0,
      waitReductionPct: 0,
      loadBalanceGainPct: 0,
    };
  }

  const avgCrowdedWait = Math.round(totalCrowdedWait / pairedCount);
  const avgRecommendedWait = Math.round(totalAltWait / pairedCount);
  const waitReductionPct =
    avgCrowdedWait > 0
      ? Math.max(0, Math.round(((avgCrowdedWait - avgRecommendedWait) / avgCrowdedWait) * 100))
      : 0;
  const loadBalanceGainPct = Math.max(0, Math.round(totalPctGap / pairedCount));

  return {
    crowdedCount: crowded.length,
    avgCrowdedWait,
    avgRecommendedWait,
    waitReductionPct,
    loadBalanceGainPct,
  };
}
