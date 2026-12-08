import React, { useState } from 'react';
import { ArrowRight, CalendarCheck, Compass, Ticket } from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import { FacilityPurpose } from '../types/campus';
import {
  calculateOccupancyPct,
  classifyCrowd,
  estimateWaitMinutes,
  getNextSlot,
  predictSlotCongestion,
  PURPOSE_LABELS,
  recommendFacilities,
  TIME_SLOTS,
} from '../utils/intelligence';
import { CrowdLabel, FacilityStatusLabel } from '../components/CrowdLabel';

const PURPOSE_FILTERS: { id: FacilityPurpose | 'all'; label: string }[] = [
  { id: 'all', label: 'All Purposes' },
  { id: 'study', label: 'Study' },
  { id: 'dining', label: 'Dining' },
  { id: 'computing', label: 'Computing' },
  { id: 'printing', label: 'Printing' },
  { id: 'admin_services', label: 'Admin Office' },
];

export function StudentDashboard() {
  const {
    currentUser,
    facilities,
    queues,
    bookings,
    usageHistory,
    selectedTimeSlot,
    setSelectedTimeSlot,
    openFacilityInExplorer,
    setActivePage,
    joinQueue,
    cancelQueueToken,
    cancelBooking,
  } = useCampus();

  const [purpose, setPurpose] = useState<FacilityPurpose | 'all'>('all');

  const openFacilities = facilities.filter((f) => f.status !== 'closed');
  const totalOcc = openFacilities.reduce((s, f) => s + f.occupancy, 0);
  const totalCap = openFacilities.reduce((s, f) => s + f.capacity, 0);
  const avgCampusPct = calculateOccupancyPct(totalOcc, totalCap);
  const overallCrowd = classifyCrowd(totalOcc, totalCap);

  const avgWaitAll = openFacilities.length
    ? Math.round(
        openFacilities.reduce((sum, f) => {
          const activeQ = queues.filter(
            (q) =>
              q.facilityId === f.id &&
              (q.status === 'waiting' || q.status === 'called' || q.status === 'serving')
          ).length;
          return sum + estimateWaitMinutes(f, activeQ);
        }, 0) / openFacilities.length
      )
    : 0;

  const recommendations = recommendFacilities(facilities, purpose, queues);
  const bestLocation = recommendations[0];

  const myTokens = queues.filter(
    (q) =>
      q.userId === currentUser.id &&
      (q.status === 'waiting' || q.status === 'called' || q.status === 'serving')
  );

  const myBookings = bookings.filter(
    (b) => b.userId === currentUser.id && b.status === 'confirmed'
  );

  const nextSlot = getNextSlot(selectedTimeSlot);
  const upcomingSpikes = openFacilities
    .map((fac) => ({
      facility: fac,
      prediction: predictSlotCongestion(fac, nextSlot, usageHistory),
    }))
    .filter((item) => item.prediction.predictedPct >= 70)
    .sort((a, b) => b.prediction.predictedPct - a.prediction.predictedPct)
    .slice(0, 3);

  const handleQuickQueue = (facilityId: string, facilityName: string) => {
    const res = joinQueue(facilityId, `Quick visit — ${facilityName}`);
    if (!res.ok) {
      openFacilityInExplorer(facilityId);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Purpose Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Student Workspace · {currentUser.name} ({currentUser.department})
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-950 tracking-tight">
            Campus Flow Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-slate-600 flex items-center gap-2">
            Forecast Slot
            <select
              value={selectedTimeSlot}
              onChange={(e) => setSelectedTimeSlot(e.target.value)}
              className="px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-2 focus:outline-blue-700"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* 4-Card Core Metric Strip (Live Application Data) */}
      <section
        aria-label="Live campus summary"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Crowd Level</p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-display text-2xl font-bold text-slate-950 tabular-nums">
              {overallCrowd}
            </span>
            <CrowdLabel level={overallCrowd} pct={avgCampusPct} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {totalOcc} of {totalCap} campus spots occupied
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Average Wait Time</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {avgWaitAll} min
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Weighted by queue depth &amp; utilization
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Best Location</p>
          <p className="mt-2 font-display text-xl font-bold text-blue-700 truncate">
            {bestLocation ? bestLocation.facility.name : 'No open match'}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums truncate">
            {bestLocation
              ? `${bestLocation.occupancyPct}% full · ${bestLocation.estimatedWaitMinutes} min wait`
              : 'Try another purpose filter'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Your Active Items</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {myTokens.length + myBookings.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {myTokens.length} queue token(s) · {myBookings.length} booking(s)
          </p>
        </div>
      </section>

      {/* Smart Recommendation Engine */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-950 flex items-center gap-2">
              <Compass className="w-5 h-5 text-blue-700" />
              Smart Recommendations by Purpose
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Ranked transparently by occupancy ratio, estimated wait time, and walk distance.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter recommendations by purpose"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200"
          >
            {PURPOSE_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={purpose === f.id}
                onClick={() => setPurpose(f.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  purpose === f.id
                    ? 'bg-white text-slate-950 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {recommendations.length === 0 ? (
          <div className="border border-slate-200 bg-white rounded-xl p-8 text-center">
            <p className="text-sm font-medium text-slate-800">
              No open facilities with remaining capacity matched this purpose.
            </p>
            <button
              type="button"
              onClick={() => setPurpose('all')}
              className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              Show All Campus Facilities
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recommendations.map((rec, index) => (
              <article
                key={rec.facility.id}
                className="border border-slate-200 bg-white rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-blue-700">
                      {index === 0 ? '01. Top Match' : `0${index + 1}. Alternative`}
                    </span>
                    <FacilityStatusLabel status={rec.facility.status} />
                  </div>

                  <h3 className="mt-2 font-display text-lg font-bold text-slate-950">
                    {rec.facility.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {PURPOSE_LABELS[rec.facility.purpose]} · {rec.facility.zone}
                  </p>

                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Occupancy</span>
                      <span className="font-mono font-semibold text-slate-950 tabular-nums">
                        {rec.facility.occupancy} / {rec.facility.capacity}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Crowd</span>
                      <CrowdLabel level={rec.crowdLevel} pct={rec.occupancyPct} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Est. Wait &amp; Walk</span>
                      <span className="font-mono text-xs font-medium text-slate-800 tabular-nums">
                        {rec.estimatedWaitMinutes}m wait · {rec.walkMinutes}m walk
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openFacilityInExplorer(rec.facility.id)}
                    className="flex-1 px-3 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {rec.facility.supportsBooking ? 'Book / Inspect' : 'Inspect Space'}
                  </button>
                  {rec.facility.supportsQueue && (
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickQueue(rec.facility.id, rec.facility.name)
                      }
                      className="px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Join Queue
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Two-Column Split: Upcoming Congestion Forecast + Your Queue & Bookings */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Upcoming Congestion Predictions */}
        <div className="lg:col-span-6 border border-slate-200 bg-white rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                Predicted Congestion at {nextSlot}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Calculated from multi-day historical averages for the {nextSlot} slot
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('analytics')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              Full Forecast
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingSpikes.length === 0 ? (
            <p className="py-8 text-sm text-slate-600 text-center">
              No facilities are predicted to hit high congestion during the {nextSlot}{' '}
              time slot.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingSpikes.map(({ facility, prediction }) => {
                const alt = recommendFacilities(
                  facilities.filter((f) => f.id !== facility.id),
                  facility.purpose,
                  queues
                )[0];
                return (
                  <div key={facility.id} className="py-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-950">
                          {facility.name}
                        </p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          Prior {nextSlot} records:{' '}
                          {prediction.historicalPercentages.map((p) => `${p}%`).join(', ')}{' '}
                          → Avg {prediction.predictedPct}%
                        </p>
                      </div>
                      <CrowdLabel
                        level={prediction.crowdLevel}
                        pct={prediction.predictedPct}
                      />
                    </div>

                    {alt && (
                      <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs">
                        <span className="text-slate-700">
                          Suggested redirect:{' '}
                          <strong className="text-slate-950">
                            {alt.facility.name}
                          </strong>{' '}
                          ({alt.occupancyPct}% currently full)
                        </span>
                        <button
                          type="button"
                          onClick={() => openFacilityInExplorer(alt.facility.id)}
                          className="font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Queue Tokens & Reservations */}
        <div className="lg:col-span-6 border border-slate-200 bg-white rounded-xl p-6 space-y-6">
          {/* Active Queue Tokens */}
          <div>
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
                <Ticket className="w-4 h-4 text-blue-700" />
                Your Queue Tokens
              </h2>
              <button
                type="button"
                onClick={() => setActivePage('queue')}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
              >
                Manage Queues
              </button>
            </div>

            {myTokens.length === 0 ? (
              <div className="py-5 text-sm text-slate-500 flex items-center justify-between">
                <span>You have no active queue tokens right now.</span>
                <button
                  type="button"
                  onClick={() => setActivePage('queue')}
                  className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  Get a token
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {myTokens.map((token) => {
                  const fac = facilities.find((f) => f.id === token.facilityId);
                  return (
                    <div
                      key={token.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-950">
                          <span className="font-mono text-blue-700 mr-2">
                            {token.tokenCode}
                          </span>
                          {fac?.name ?? 'Campus Service'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {token.servicePurpose} · Status: {token.status} · Est.{' '}
                          {token.estimatedWaitMinutes} min
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => cancelQueueToken(token.id)}
                        className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 rounded-md hover:bg-rose-100 whitespace-nowrap cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Reservations */}
          <div>
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-blue-700" />
                Your Bookings
              </h2>
              <button
                type="button"
                onClick={() => setActivePage('explorer')}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
              >
                New Booking
              </button>
            </div>

            {myBookings.length === 0 ? (
              <p className="py-5 text-sm text-slate-500">
                No upcoming bookings. Reserve a study room or workstation from the Facility
                Explorer.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {myBookings.map((bk) => {
                  const fac = facilities.find((f) => f.id === bk.facilityId);
                  return (
                    <div
                      key={bk.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-950">
                          {fac?.name ?? 'Campus Facility'}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                          {bk.resourceName} · {bk.date} at {bk.timeSlot}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => cancelBooking(bk.id)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 whitespace-nowrap cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
