import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  buildInitialUsageHistory,
  DEMO_USERS,
  INITIAL_BOOKINGS,
  INITIAL_FACILITIES,
  INITIAL_FEEDBACK,
  INITIAL_QUEUES,
} from '../data/seedData';
import {
  AppPage,
  Booking,
  CrowdLevel,
  Facility,
  FacilityPurpose,
  FacilityStatus,
  FeedbackEntry,
  QueueStatus,
  QueueToken,
  UsageHistoryRecord,
  User,
  UserRole,
} from '../types/campus';
import { estimateWaitMinutes } from '../utils/intelligence';

const STORAGE_KEY = 'flowcampus_state_v1';

interface PersistedState {
  facilities: Facility[];
  queues: QueueToken[];
  bookings: Booking[];
  feedback: FeedbackEntry[];
  usageHistory: UsageHistoryRecord[];
  tokenSeq: number;
}

interface ActionResult {
  ok: boolean;
  message: string;
}

interface CampusContextValue {
  activePage: AppPage;
  setActivePage: (page: AppPage) => void;
  selectedFacilityId: string;
  setSelectedFacilityId: (id: string) => void;
  selectedTimeSlot: string;
  setSelectedTimeSlot: (slot: string) => void;
  currentUser: User;
  switchRole: (role: UserRole) => void;
  facilities: Facility[];
  queues: QueueToken[];
  bookings: Booking[];
  feedback: FeedbackEntry[];
  usageHistory: UsageHistoryRecord[];
  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  clearToast: () => void;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
  openFacilityInExplorer: (facilityId: string) => void;
  joinQueue: (facilityId: string, servicePurpose: string) => ActionResult;
  cancelQueueToken: (tokenId: string) => ActionResult;
  advanceQueueToken: (tokenId: string, nextStatus: QueueStatus) => ActionResult;
  createBooking: (
    facilityId: string,
    resourceName: string,
    date: string,
    timeSlot: string
  ) => ActionResult;
  cancelBooking: (bookingId: string) => ActionResult;
  submitFeedback: (
    facilityId: string,
    rating: number,
    reportedCrowd: CrowdLevel,
    comment: string
  ) => ActionResult;
  updateFacilityOccupancy: (
    facilityId: string,
    newOccupancy: number,
    allowOverride?: boolean
  ) => ActionResult;
  updateFacilityConfig: (
    facilityId: string,
    updates: {
      capacity?: number;
      status?: FacilityStatus;
      avgServiceMinutes?: number;
    }
  ) => ActionResult;
  addFacility: (input: {
    name: string;
    code: string;
    type: string;
    purpose: FacilityPurpose;
    zone: string;
    capacity: number;
    avgServiceMinutes: number;
    resources: string[];
    quietHours: string;
    peakHours: string;
    supportsQueue: boolean;
    supportsBooking: boolean;
  }) => ActionResult;
  resetDemoData: () => void;
}

const CampusContext = createContext<CampusContextValue | null>(null);

function loadInitialState(): PersistedState {
  const fallback: PersistedState = {
    facilities: INITIAL_FACILITIES,
    queues: INITIAL_QUEUES,
    bookings: INITIAL_BOOKINGS,
    feedback: INITIAL_FEEDBACK,
    usageHistory: buildInitialUsageHistory(),
    tokenSeq: 25,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      !Array.isArray(parsed.facilities) ||
      parsed.facilities.length === 0 ||
      !Array.isArray(parsed.usageHistory)
    ) {
      return fallback;
    }
    return {
      facilities: parsed.facilities,
      queues: Array.isArray(parsed.queues) ? parsed.queues : INITIAL_QUEUES,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : INITIAL_BOOKINGS,
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : INITIAL_FEEDBACK,
      usageHistory: parsed.usageHistory,
      tokenSeq: typeof parsed.tokenSeq === 'number' ? parsed.tokenSeq : 25,
    };
  } catch {
    return fallback;
  }
}

function nowTimeLabel(): string {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function CampusProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadInitialState());
  const [activePage, setActivePage] = useState<AppPage>('landing');
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>(
    INITIAL_FACILITIES[0].id
  );
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('12:00');
  const [role, setRole] = useState<UserRole>('student');
  const [toast, setToast] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const currentUser = DEMO_USERS[role];

  const notify = (type: 'success' | 'error' | 'info', message: string) => {
    setToast({ type, message });
  };

  const clearToast = () => setToast(null);

  const switchRole = (nextRole: UserRole) => {
    setRole(nextRole);
    notify(
      'info',
      nextRole === 'admin'
        ? `Switched to Admin view (${DEMO_USERS.admin.name})`
        : `Switched to Student view (${DEMO_USERS.student.name})`
    );
  };

  const openFacilityInExplorer = (facilityId: string) => {
    setSelectedFacilityId(facilityId);
    setActivePage('explorer');
  };

  const joinQueue = (facilityId: string, servicePurpose: string): ActionResult => {
    const facility = state.facilities.find((f) => f.id === facilityId);
    if (!facility) {
      return { ok: false, message: 'Selected facility was not found.' };
    }
    if (facility.status === 'closed') {
      return {
        ok: false,
        message: `${facility.name} is currently closed and cannot accept queue tokens.`,
      };
    }
    if (!facility.supportsQueue) {
      return {
        ok: false,
        message: `${facility.name} uses direct seating or reservations instead of a queue.`,
      };
    }

    const cleanPurpose = servicePurpose.trim();
    if (cleanPurpose.length < 3) {
      return {
        ok: false,
        message: 'Please enter a brief service purpose (at least 3 characters).',
      };
    }

    const duplicate = state.queues.find(
      (q) =>
        q.userId === currentUser.id &&
        q.facilityId === facilityId &&
        (q.status === 'waiting' || q.status === 'called' || q.status === 'serving')
    );

    if (duplicate) {
      return {
        ok: false,
        message: `Duplicate blocked: you already hold active token ${duplicate.tokenCode} for ${facility.name}.`,
      };
    }

    const activeAhead = state.queues.filter(
      (q) =>
        q.facilityId === facilityId &&
        (q.status === 'waiting' || q.status === 'called' || q.status === 'serving')
    ).length;

    const nextNum = state.tokenSeq + 1;
    const tokenCode = `${facility.code}-${String(nextNum).padStart(3, '0')}`;
    const waitMins = Math.max(
      facility.avgServiceMinutes,
      estimateWaitMinutes(facility, activeAhead)
    );

    const newToken: QueueToken = {
      id: `q-${Date.now()}`,
      tokenCode,
      userId: currentUser.id,
      userName: currentUser.name,
      facilityId,
      status: 'waiting',
      servicePurpose: cleanPurpose,
      createdAt: nowTimeLabel(),
      estimatedWaitMinutes: waitMins,
    };

    setState((prev) => ({
      ...prev,
      queues: [...prev.queues, newToken],
      tokenSeq: nextNum,
    }));

    notify('success', `Token ${tokenCode} issued for ${facility.name}.`);
    return { ok: true, message: `Issued token ${tokenCode}.` };
  };

  const cancelQueueToken = (tokenId: string): ActionResult => {
    const existing = state.queues.find((q) => q.id === tokenId);
    if (!existing) {
      return { ok: false, message: 'Queue token not found.' };
    }
    if (existing.status === 'completed' || existing.status === 'cancelled') {
      return { ok: false, message: 'This token is already closed.' };
    }

    setState((prev) => ({
      ...prev,
      queues: prev.queues.map((q) =>
        q.id === tokenId ? { ...q, status: 'cancelled' } : q
      ),
    }));
    notify('info', `Token ${existing.tokenCode} cancelled.`);
    return { ok: true, message: `Token ${existing.tokenCode} cancelled.` };
  };

  const advanceQueueToken = (
    tokenId: string,
    nextStatus: QueueStatus
  ): ActionResult => {
    const existing = state.queues.find((q) => q.id === tokenId);
    if (!existing) {
      return { ok: false, message: 'Queue token not found.' };
    }
    setState((prev) => ({
      ...prev,
      queues: prev.queues.map((q) =>
        q.id === tokenId
          ? {
              ...q,
              status: nextStatus,
              estimatedWaitMinutes:
                nextStatus === 'serving' || nextStatus === 'completed'
                  ? 0
                  : q.estimatedWaitMinutes,
            }
          : q
      ),
    }));
    notify('success', `Token ${existing.tokenCode} updated to ${nextStatus}.`);
    return { ok: true, message: `Updated ${existing.tokenCode} to ${nextStatus}.` };
  };

  const createBooking = (
    facilityId: string,
    resourceName: string,
    date: string,
    timeSlot: string
  ): ActionResult => {
    const facility = state.facilities.find((f) => f.id === facilityId);
    if (!facility) {
      return { ok: false, message: 'Facility not found.' };
    }
    if (facility.status === 'closed') {
      return {
        ok: false,
        message: `${facility.name} is closed. Reservations are disabled until it reopens.`,
      };
    }
    if (!facility.supportsBooking) {
      return {
        ok: false,
        message: `${facility.name} does not support advance seat bookings.`,
      };
    }
    if (!resourceName.trim() || !date.trim() || !timeSlot.trim()) {
      return { ok: false, message: 'Please select a resource, date, and time slot.' };
    }

    const duplicate = state.bookings.find(
      (b) =>
        b.userId === currentUser.id &&
        b.facilityId === facilityId &&
        b.date === date &&
        b.timeSlot === timeSlot &&
        b.status === 'confirmed'
    );
    if (duplicate) {
      return {
        ok: false,
        message: `You already have a confirmed booking at ${facility.name} for ${timeSlot} on ${date}.`,
      };
    }

    const newBooking: Booking = {
      id: `bk-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      facilityId,
      resourceName,
      date,
      timeSlot,
      status: 'confirmed',
      createdAt: `Today, ${nowTimeLabel()}`,
    };

    setState((prev) => ({
      ...prev,
      bookings: [newBooking, ...prev.bookings],
    }));

    notify(
      'success',
      `Reserved ${resourceName} at ${facility.name} for ${timeSlot}.`
    );
    return { ok: true, message: 'Reservation confirmed.' };
  };

  const cancelBooking = (bookingId: string): ActionResult => {
    const target = state.bookings.find((b) => b.id === bookingId);
    if (!target) {
      return { ok: false, message: 'Reservation not found.' };
    }
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId ? { ...b, status: 'cancelled' } : b
      ),
    }));
    notify('info', 'Reservation cancelled.');
    return { ok: true, message: 'Reservation cancelled.' };
  };

  const submitFeedback = (
    facilityId: string,
    rating: number,
    reportedCrowd: CrowdLevel,
    comment: string
  ): ActionResult => {
    if (rating < 1 || rating > 5) {
      return { ok: false, message: 'Rating must be between 1 and 5.' };
    }
    const cleanComment = comment.trim();
    if (cleanComment.length < 4) {
      return {
        ok: false,
        message: 'Please share a short observation (at least 4 characters).',
      };
    }

    const entry: FeedbackEntry = {
      id: `fb-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      facilityId,
      rating,
      reportedCrowd,
      comment: cleanComment,
      createdAt: `Today, ${nowTimeLabel()}`,
    };

    setState((prev) => ({
      ...prev,
      feedback: [entry, ...prev.feedback],
    }));
    notify('success', 'Thank you — your campus crowd observation was recorded.');
    return { ok: true, message: 'Feedback submitted.' };
  };

  const updateFacilityOccupancy = (
    facilityId: string,
    newOccupancy: number,
    allowOverride = false
  ): ActionResult => {
    const facility = state.facilities.find((f) => f.id === facilityId);
    if (!facility) {
      return { ok: false, message: 'Facility not found.' };
    }
    if (!Number.isFinite(newOccupancy) || newOccupancy < 0) {
      return { ok: false, message: 'Occupancy cannot be negative.' };
    }
    if (!allowOverride && newOccupancy > facility.capacity) {
      return {
        ok: false,
        message: `Occupancy (${newOccupancy}) exceeds capacity (${facility.capacity}). Enable capacity override if intentional.`,
      };
    }

    const rounded = Math.round(newOccupancy);
    setState((prev) => ({
      ...prev,
      facilities: prev.facilities.map((f) =>
        f.id === facilityId
          ? {
              ...f,
              occupancy: rounded,
              dataSourceLabel: 'Admin-reported',
              lastUpdated: `Today, ${nowTimeLabel()}`,
            }
          : f
      ),
    }));

    return { ok: true, message: `${facility.name} occupancy updated to ${rounded}.` };
  };

  const updateFacilityConfig = (
    facilityId: string,
    updates: {
      capacity?: number;
      status?: FacilityStatus;
      avgServiceMinutes?: number;
    }
  ): ActionResult => {
    const facility = state.facilities.find((f) => f.id === facilityId);
    if (!facility) {
      return { ok: false, message: 'Facility not found.' };
    }
    if (updates.capacity !== undefined && updates.capacity < 1) {
      return { ok: false, message: 'Capacity must be at least 1.' };
    }
    if (
      updates.avgServiceMinutes !== undefined &&
      updates.avgServiceMinutes < 1
    ) {
      return { ok: false, message: 'Average service time must be at least 1 minute.' };
    }

    setState((prev) => ({
      ...prev,
      facilities: prev.facilities.map((f) => {
        if (f.id !== facilityId) return f;
        const nextCap = updates.capacity ?? f.capacity;
        const nextOcc =
          updates.status === 'closed'
            ? 0
            : Math.min(f.occupancy, nextCap);
        return {
          ...f,
          capacity: nextCap,
          status: updates.status ?? f.status,
          avgServiceMinutes: updates.avgServiceMinutes ?? f.avgServiceMinutes,
          occupancy: nextOcc,
          lastUpdated: `Today, ${nowTimeLabel()}`,
        };
      }),
    }));

    notify('success', `Updated configuration for ${facility.name}.`);
    return { ok: true, message: 'Configuration saved.' };
  };

  const addFacility = (input: {
    name: string;
    code: string;
    type: string;
    purpose: FacilityPurpose;
    zone: string;
    capacity: number;
    avgServiceMinutes: number;
    resources: string[];
    quietHours: string;
    peakHours: string;
    supportsQueue: boolean;
    supportsBooking: boolean;
  }): ActionResult => {
    const cleanName = input.name.trim();
    const cleanCode = input.code.trim().toUpperCase().slice(0, 4);
    if (cleanName.length < 3 || cleanCode.length < 2) {
      return {
        ok: false,
        message: 'Facility name (3+ chars) and short code (2-4 chars) are required.',
      };
    }
    if (input.capacity < 1 || input.avgServiceMinutes < 1) {
      return {
        ok: false,
        message: 'Capacity and service duration must be positive numbers.',
      };
    }

    const id = `fac-${Date.now()}`;
    const newFacility: Facility = {
      id,
      code: cleanCode,
      name: cleanName,
      type: input.type.trim() || 'Campus Facility',
      purpose: input.purpose,
      zone: input.zone.trim() || 'Central Campus',
      capacity: Math.round(input.capacity),
      occupancy: 0,
      status: 'open',
      avgServiceMinutes: Math.round(input.avgServiceMinutes),
      coordinates: {
        x: 20 + ((state.facilities.length * 17) % 60),
        y: 25 + ((state.facilities.length * 19) % 55),
      },
      resources:
        input.resources.length > 0 ? input.resources : ['General Seating / Desks'],
      quietHours: input.quietHours.trim() || '08:00 – 11:00',
      peakHours: input.peakHours.trim() || '12:00 – 15:00',
      dataSourceLabel: 'Admin-reported',
      lastUpdated: `Today, ${nowTimeLabel()}`,
      supportsQueue: input.supportsQueue,
      supportsBooking: input.supportsBooking,
    };

    const seedRecords: UsageHistoryRecord[] = [
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ].flatMap((date) =>
      ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'].map(
        (slot, idx) => ({
          id: `hist-${id}-${date}-${slot}`,
          facilityId: id,
          date,
          timeSlot: slot,
          occupancyCount: Math.round(newFacility.capacity * [0.2, 0.35, 0.5, 0.45, 0.35, 0.25, 0.15][idx]),
          capacity: newFacility.capacity,
        })
      )
    );

    setState((prev) => ({
      ...prev,
      facilities: [...prev.facilities, newFacility],
      usageHistory: [...prev.usageHistory, ...seedRecords],
    }));

    notify('success', `Added ${cleanName} (${cleanCode}) to campus directory.`);
    return { ok: true, message: 'Facility added.' };
  };

  const resetDemoData = () => {
    const fresh: PersistedState = {
      facilities: INITIAL_FACILITIES,
      queues: INITIAL_QUEUES,
      bookings: INITIAL_BOOKINGS,
      feedback: INITIAL_FEEDBACK,
      usageHistory: buildInitialUsageHistory(),
      tokenSeq: 25,
    };
    setState(fresh);
    notify('info', 'Demo campus data restored to baseline state.');
  };

  return (
    <CampusContext.Provider
      value={{
        activePage,
        setActivePage,
        selectedFacilityId,
        setSelectedFacilityId,
        selectedTimeSlot,
        setSelectedTimeSlot,
        currentUser,
        switchRole,
        facilities: state.facilities,
        queues: state.queues,
        bookings: state.bookings,
        feedback: state.feedback,
        usageHistory: state.usageHistory,
        toast,
        clearToast,
        notify,
        openFacilityInExplorer,
        joinQueue,
        cancelQueueToken,
        advanceQueueToken,
        createBooking,
        cancelBooking,
        submitFeedback,
        updateFacilityOccupancy,
        updateFacilityConfig,
        addFacility,
        resetDemoData,
      }}
    >
      {children}
    </CampusContext.Provider>
  );
}

export function useCampus() {
  const ctx = useContext(CampusContext);
  if (!ctx) {
    throw new Error('useCampus must be used inside CampusProvider');
  }
  return ctx;
}
