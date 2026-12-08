import React, { useState } from 'react';
import { ArrowRight, Clock, Compass, MapPin, ShieldCheck, Users } from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import {
  calculateOccupancyPct,
  classifyCrowd,
  computeRedirectionImpact,
  estimateWaitMinutes,
  PURPOSE_LABELS,
} from '../utils/intelligence';
import { CrowdLabel } from '../components/CrowdLabel';

export function LandingPage() {
  const {
    facilities,
    queues,
    setActivePage,
    switchRole,
    openFacilityInExplorer,
  } = useCampus();
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const openFacilities = facilities.filter((f) => f.status !== 'closed');
  const totalOccupancy = openFacilities.reduce((s, f) => s + f.occupancy, 0);
  const totalCapacity = openFacilities.reduce((s, f) => s + f.capacity, 0);
  const campusPct = calculateOccupancyPct(totalOccupancy, totalCapacity);
  const campusCrowd = classifyCrowd(totalOccupancy, totalCapacity);

  const activeQueuesCount = queues.filter(
    (q) => q.status === 'waiting' || q.status === 'called' || q.status === 'serving'
  ).length;

  const impact = computeRedirectionImpact(facilities, queues);

  const quietestFacility = [...openFacilities].sort(
    (a, b) =>
      calculateOccupancyPct(a.occupancy, a.capacity) -
      calculateOccupancyPct(b.occupancy, b.capacity)
  )[0];

  const hoveredFacility =
    facilities.find((f) => f.id === hoveredId) ?? facilities[0];

  return (
    <main className="bg-slate-50">
      {/* Hero Split Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-sm font-medium text-blue-700 mb-3">
                Northbridge University · Smart Campus Ecosystem
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.1] text-balance">
                Stop walking into crowded campus spaces.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                FlowCampus tracks admin-reported and student-reported occupancy across
                libraries, canteens, computer labs, and service desks—then predicts
                upcoming peak slots and routes you to open alternatives before queues build.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    switchRole('student');
                    setActivePage('dashboard');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  Continue as Student
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    switchRole('admin');
                    setActivePage('admin');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  <ShieldCheck className="w-4 h-4 text-slate-600" />
                  Admin Console
                </button>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
              <span>Transparent slot-average forecasting</span>
              <span aria-hidden="true">·</span>
              <span>Duplicate-safe digital queues</span>
              <span aria-hidden="true">·</span>
              <span>Simulated &amp; admin-reported occupancy</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
              <img
                src="/src/assets/images/hero_campus_commons_1796706370195.jpg"
                alt="Sunlit university campus commons and study atrium"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent"
              />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-xs text-slate-200 font-medium">
                    Current Campus Utilization
                  </p>
                  <p className="font-display text-2xl font-bold tabular-nums">
                    {totalOccupancy} / {totalCapacity} seats occupied ({campusPct}%)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('explorer')}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Explore {facilities.length} Facilities
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Live Campus Activity Strip */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Campus Crowd Status</p>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-display text-2xl font-bold text-slate-950 tabular-nums">
                {campusPct}%
              </span>
              <CrowdLabel level={campusCrowd} />
            </div>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              Across {openFacilities.length} open campus facilities
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Best Open Alternative</p>
            <p className="mt-2 font-display text-xl font-bold text-slate-950 truncate">
              {quietestFacility ? quietestFacility.name : 'All Full'}
            </p>
            <p className="mt-1.5 text-xs text-emerald-700 font-medium tabular-nums">
              {quietestFacility
                ? `${calculateOccupancyPct(quietestFacility.occupancy, quietestFacility.capacity)}% full · ${quietestFacility.capacity - quietestFacility.occupancy} spots open`
                : 'Check back soon'}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Active Queue Tokens</p>
            <p className="mt-2 font-display text-2xl font-bold text-slate-950 tabular-nums">
              {activeQueuesCount}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              Students in virtual service lines
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-medium text-slate-500">Wait Saved via Redirects</p>
            <p className="mt-2 font-display text-2xl font-bold text-blue-700 tabular-nums">
              {impact.waitReductionPct}% less wait
            </p>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {impact.avgCrowdedWait} min crowded vs {impact.avgRecommendedWait} min alt
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Campus Map & Facility Overview */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
                Interactive Campus Spatial Overview
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
                Select any facility marker on the Northbridge Campus map to inspect live
                capacity, queue length, and lower-crowd alternatives nearby.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('explorer')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Full Explorer
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Spatial Map Canvas */}
            <div className="lg:col-span-8 border border-slate-200 rounded-xl bg-slate-50 p-4 sm:p-6">
              <div className="relative w-full h-[380px] sm:h-[430px] rounded-lg border border-slate-200 bg-white overflow-hidden">
                {/* Campus Pathways & Quad Layout SVG */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full"
                >
                  {/* Subtle campus grid */}
                  <defs>
                    <pattern
                      id="campusGrid"
                      width="10"
                      height="10"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M 10 0 L 0 0 0 10"
                        fill="none"
                        stroke="#F1F5F9"
                        strokeWidth="0.4"
                      />
                    </pattern>
                  </defs>
                  <rect width="100" height="100" fill="url(#campusGrid)" />

                  {/* Green Quad Zones */}
                  <rect x="32" y="34" width="32" height="24" rx="3" fill="#F0FDF4" stroke="#DCFCE7" strokeWidth="0.4" />
                  <rect x="12" y="42" width="16" height="24" rx="2" fill="#F0FDF4" stroke="#DCFCE7" strokeWidth="0.4" />

                  {/* Campus Walkways */}
                  <path
                    d="M 22 52 L 48 55 L 78 58 M 46 28 L 48 55 L 40 74 M 48 55 L 60 76 M 46 28 L 68 22 L 72 34 M 26 30 L 46 28"
                    stroke="#CBD5E1"
                    strokeWidth="0.7"
                    strokeDasharray="1.5 1.2"
                    fill="none"
                  />
                </svg>

                <div className="absolute top-3 left-3 text-xs font-medium text-slate-500 bg-white/90 px-2.5 py-1 rounded border border-slate-200">
                  Northbridge Campus · Click any building node
                </div>

                {/* Building Nodes */}
                {facilities.map((fac) => {
                  const pct = calculateOccupancyPct(fac.occupancy, fac.capacity);
                  const level = classifyCrowd(fac.occupancy, fac.capacity);
                  const isSelected = hoveredFacility?.id === fac.id;

                  const markerColor =
                    fac.status === 'closed'
                      ? 'bg-slate-500 border-slate-700 text-white'
                      : level === 'Low'
                        ? 'bg-emerald-600 border-emerald-800 text-white'
                        : level === 'Moderate'
                          ? 'bg-amber-600 border-amber-800 text-white'
                          : 'bg-rose-600 border-rose-800 text-white';

                  return (
                    <button
                      key={fac.id}
                      type="button"
                      onMouseEnter={() => setHoveredId(fac.id)}
                      onFocus={() => setHoveredId(fac.id)}
                      onClick={() => openFacilityInExplorer(fac.id)}
                      style={{
                        left: `${fac.coordinates.x}%`,
                        top: `${fac.coordinates.y}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 transition-transform ${
                        isSelected ? 'z-20 scale-110' : 'z-10 hover:scale-105'
                      }`}
                    >
                      <div
                        className={`px-2.5 py-1.5 rounded-lg border shadow-sm flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${markerColor}`}
                      >
                        <span className="font-mono">{fac.code}</span>
                        <span className="font-mono tabular-nums opacity-95">
                          {fac.status === 'closed' ? 'OFF' : `${pct}%`}
                        </span>
                      </div>
                      <span className="hidden sm:block mt-1 px-1.5 py-0.5 rounded bg-white/95 border border-slate-200 text-[11px] font-medium text-slate-800 whitespace-nowrap shadow-xs">
                        {fac.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                  Low (0–40%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-600" />
                  Moderate (41–75%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-rose-600" />
                  High (&gt;75%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-500" />
                  Closed
                </span>
              </div>
            </div>

            {/* Selected Node Live Inspector Card */}
            <div className="lg:col-span-4 border border-slate-200 rounded-xl bg-white p-6">
              {hoveredFacility && (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{PURPOSE_LABELS[hoveredFacility.purpose]}</span>
                    <span className="font-mono">{hoveredFacility.code}</span>
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-slate-950">
                    {hoveredFacility.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {hoveredFacility.zone}
                  </p>

                  <div className="mt-5 pt-5 border-t border-slate-200 space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Occupancy</span>
                      <span className="font-mono font-semibold text-slate-950 tabular-nums">
                        {hoveredFacility.occupancy} / {hoveredFacility.capacity}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Classification</span>
                      <CrowdLabel
                        level={classifyCrowd(
                          hoveredFacility.occupancy,
                          hoveredFacility.capacity
                        )}
                        pct={calculateOccupancyPct(
                          hoveredFacility.occupancy,
                          hoveredFacility.capacity
                        )}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Estimated Wait</span>
                      <span className="font-mono font-semibold text-slate-950 tabular-nums">
                        {estimateWaitMinutes(
                          hoveredFacility,
                          queues.filter(
                            (q) =>
                              q.facilityId === hoveredFacility.id &&
                              (q.status === 'waiting' || q.status === 'called')
                          ).length
                        )}{' '}
                        min
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Source</span>
                      <span className="text-xs text-slate-600">
                        {hoveredFacility.dataSourceLabel}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => openFacilityInExplorer(hoveredFacility.id)}
                      className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
                    >
                      Inspect Facility &amp; Alternatives
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePage('dashboard')}
                      className="w-full px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      Open Student Dashboard
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Three Core Intelligence Pillars */}
      <section className="border-t border-slate-200 bg-slate-50 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Built to redirect demand, not just display crowds
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Every decision in FlowCampus uses transparent occupancy math, historical
              time-slot averages, and capacity-aware queue routing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-slate-950">
                01. Slot-Based Congestion Prediction
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Averages historical occupancy across identical daily time slots to flag
                upcoming moderate or high-crowd windows before they peak.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
                <Compass className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-slate-950">
                02. Purpose-Matched Redirects
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Ranks open facilities matching your goal by occupancy ratio, estimated
                wait time, and walking minutes to balance campus traffic.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-slate-950">
                03. Connected Queues &amp; Booking
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Book an available desk or claim a duplicate-protected queue token directly
                from any recommendation card with live position updates.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
