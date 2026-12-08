import React, { useState } from 'react';
import { BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import {
  calculateOccupancyPct,
  classifyCrowd,
  computeRedirectionImpact,
  estimateWaitMinutes,
  predictAllSlotsForFacility,
  predictSlotCongestion,
  TIME_SLOTS,
} from '../utils/intelligence';
import { CrowdLabel } from '../components/CrowdLabel';

export function AnalyticsPage() {
  const { facilities, queues, usageHistory, openFacilityInExplorer } = useCampus();
  const [selectedSlot, setSelectedSlot] = useState<string>('12:00');
  const [inspectedFacilityId, setInspectedFacilityId] = useState<string>(
    facilities[0]?.id ?? ''
  );

  const openFacilities = facilities.filter((f) => f.status !== 'closed');

  const rankedByUtilization = [...facilities]
    .map((fac) => {
      const pct = calculateOccupancyPct(fac.occupancy, fac.capacity);
      const activeQ = queues.filter(
        (q) =>
          q.facilityId === fac.id &&
          (q.status === 'waiting' || q.status === 'called' || q.status === 'serving')
      ).length;
      return {
        facility: fac,
        pct,
        crowd: classifyCrowd(fac.occupancy, fac.capacity),
        wait: estimateWaitMinutes(fac, activeQ),
      };
    })
    .sort((a, b) => b.pct - a.pct);

  const mostCrowded = rankedByUtilization[0];
  const avgUtilization = openFacilities.length
    ? Math.round(
        openFacilities.reduce(
          (s, f) => s + calculateOccupancyPct(f.occupancy, f.capacity),
          0
        ) / openFacilities.length
      )
    : 0;

  const avgWaitAll = openFacilities.length
    ? Math.round(
        rankedByUtilization
          .filter((r) => r.facility.status !== 'closed')
          .reduce((s, r) => s + r.wait, 0) / openFacilities.length
      )
    : 0;

  const impact = computeRedirectionImpact(facilities, queues);

  // Compute campus-wide average predicted occupancy per hour slot
  const campusHourlyCurve = TIME_SLOTS.map((slot) => {
    const preds = facilities.map((f) =>
      predictSlotCongestion(f, slot, usageHistory)
    );
    const avgPct = preds.length
      ? Math.round(
          preds.reduce((sum, p) => sum + p.predictedPct, 0) / preds.length
        )
      : 0;
    return { slot, avgPct };
  });

  const peakHour = [...campusHourlyCurve].sort((a, b) => b.avgPct - a.avgPct)[0];

  const inspectedFacility =
    facilities.find((f) => f.id === inspectedFacilityId) ?? facilities[0];
  const inspectedSlotPred = inspectedFacility
    ? predictSlotCongestion(inspectedFacility, selectedSlot, usageHistory)
    : null;

  // Build SVG polyline points for campus hourly trend
  const svgW = 640;
  const svgH = 210;
  const padX = 44;
  const padY = 24;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const curvePoints = campusHourlyCurve.map((pt, idx) => {
    const x =
      padX +
      (idx / Math.max(1, campusHourlyCurve.length - 1)) * plotW;
    const y = padY + plotH - (pt.avgPct / 100) * plotH;
    return { ...pt, x, y };
  });

  const polylineStr = curvePoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaStr =
    curvePoints.length > 0
      ? `${padX},${padY + plotH} ${polylineStr} ${curvePoints[curvePoints.length - 1].x},${padY + plotH}`
      : '';

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Analytics &amp; Congestion Prediction
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-950 tracking-tight">
            Campus Utilization &amp; Demand Forecast
          </h1>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span>Inspect forecast slot:</span>
          <select
            value={selectedSlot}
            onChange={(e) => setSelectedSlot(e.target.value)}
            aria-label="Forecast time slot"
            className="px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900"
          >
            {TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4-Column Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Most Crowded Now</p>
          <p className="mt-2 font-display text-xl font-bold text-slate-950 truncate">
            {mostCrowded ? mostCrowded.facility.name : '—'}
          </p>
          <p className="mt-1.5 text-xs font-mono text-rose-700 font-semibold tabular-nums">
            {mostCrowded ? `${mostCrowded.pct}% occupied (${mostCrowded.wait}m wait)` : ''}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Peak Usage Window</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 font-mono tabular-nums">
            {peakHour?.slot ?? '12:00'}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {peakHour?.avgPct ?? 0}% campus-wide average load
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Avg Facility Utilization</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-950 font-mono tabular-nums">
            {avgUtilization}%
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Avg wait across open sites: {avgWaitAll} min
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Redirect Efficiency Gain</p>
          <p className="mt-2 font-display text-2xl font-bold text-blue-700 font-mono tabular-nums">
            -{impact.waitReductionPct}% wait
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {impact.loadBalanceGainPct} pts lower occupancy on alt sites
          </p>
        </div>
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Facility Utilization Ranking Bar Chart */}
        <section className="lg:col-span-6 border border-slate-200 bg-white rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-700" />
                Facility Utilization Percentage
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Current occupancy relative to capacity thresholds (40% / 75%)
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3.5">
            {rankedByUtilization.map(({ facility, pct, crowd }) => {
              const barColor =
                facility.status === 'closed'
                  ? 'bg-slate-400'
                  : crowd === 'Low'
                    ? 'bg-emerald-600'
                    : crowd === 'Moderate'
                      ? 'bg-amber-500'
                      : 'bg-rose-600';
              return (
                <button
                  key={facility.id}
                  type="button"
                  onClick={() => setInspectedFacilityId(facility.id)}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-800 group-hover:text-blue-700">
                      {facility.name}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {facility.occupancy}/{facility.capacity} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-sm overflow-hidden">
                    <div
                      style={{ width: `${Math.min(100, pct)}%` }}
                      className={`h-full rounded-sm transition-all ${barColor}`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Campus Hourly Trend Curve + Before/After Comparison */}
        <div className="lg:col-span-6 space-y-6">
          <section className="border border-slate-200 bg-white rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-700" />
              Predicted Daily Campus Demand Curve
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mean historical utilization across all facilities by 2-hour window
            </p>

            <div className="mt-4">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto"
                role="img"
                aria-label="Campus hourly occupancy forecast line chart"
              >
                {/* Threshold lines (40% & 75%) */}
                {[25, 50, 75, 100].map((val) => {
                  const y = padY + plotH - (val / 100) * plotH;
                  return (
                    <g key={val}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={padX + plotW}
                        y2={y}
                        stroke={val === 75 ? '#FCA5A5' : '#E2E8F0'}
                        strokeWidth={1}
                        strokeDasharray={val === 75 ? '4 4' : undefined}
                      />
                      <text
                        x={padX - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {val}%
                      </text>
                    </g>
                  );
                })}

                {areaStr && (
                  <polygon points={areaStr} fill="#1D4ED8" fillOpacity="0.08" />
                )}
                {polylineStr && (
                  <polyline
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="2.5"
                    points={polylineStr}
                  />
                )}

                {curvePoints.map((pt) => (
                  <g key={pt.slot}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={pt.slot === selectedSlot ? 5.5 : 4}
                      fill={pt.slot === selectedSlot ? '#1D4ED8' : '#FFFFFF'}
                      stroke="#1D4ED8"
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      className="fill-slate-700 text-[10px] font-mono font-semibold"
                    >
                      {pt.avgPct}%
                    </text>
                    <text
                      x={pt.x}
                      y={svgH - 4}
                      textAnchor="middle"
                      className="fill-slate-500 text-[10px] font-mono"
                    >
                      {pt.slot}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </section>

          {/* Before vs After Recommendations Impact */}
          <section className="border border-slate-200 bg-white rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-emerald-700" />
              Before vs. After Recommendation Routing
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Comparing crowded (&gt;75%) facilities against purpose-matched alternatives
            </p>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-rose-50/70 border border-rose-200">
                <p className="text-xs font-medium text-rose-900">
                  Without Redirect (Crowded)
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-rose-950 tabular-nums">
                  {impact.avgCrowdedWait} min
                </p>
                <p className="mt-1 text-xs text-rose-800">
                  Average wait across {impact.crowdedCount} high-crowd sites
                </p>
              </div>

              <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200">
                <p className="text-xs font-medium text-emerald-900">
                  With FlowCampus Redirect
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-950 tabular-nums">
                  {impact.avgRecommendedWait} min
                </p>
                <p className="mt-1 text-xs text-emerald-800">
                  {impact.waitReductionPct}% wait reduction per student visit
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Multi-Slot Prediction Table */}
      <section className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">
              Slot-Level Congestion Predictions ({selectedSlot} highlighted)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any row to verify its historical average calculation below.
            </p>
          </div>
          {inspectedFacility && inspectedSlotPred && (
            <span className="text-xs font-mono text-blue-800 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-md tabular-nums">
              {inspectedFacility.code} @ {selectedSlot}: (
              {inspectedSlotPred.historicalPercentages.join('% + ')}%) /{' '}
              {inspectedSlotPred.sampleCount} = {inspectedSlotPred.predictedPct}%
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">Facility</th>
                <th className="py-3 px-3 font-medium">10:00</th>
                <th className="py-3 px-3 font-medium">12:00</th>
                <th className="py-3 px-3 font-medium">14:00</th>
                <th className="py-3 px-3 font-medium">16:00</th>
                <th className="py-3 px-3 font-medium">18:00</th>
                <th className="py-3 px-4 font-medium text-right">
                  {selectedSlot} Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facilities.map((fac) => {
                const allSlots = predictAllSlotsForFacility(fac, usageHistory);
                const map = new Map(allSlots.map((s) => [s.timeSlot, s]));
                const chosen = map.get(selectedSlot) ?? allSlots[0];
                return (
                  <tr
                    key={fac.id}
                    onClick={() => setInspectedFacilityId(fac.id)}
                    className={`cursor-pointer transition-colors ${
                      inspectedFacilityId === fac.id
                        ? 'bg-blue-50/60'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openFacilityInExplorer(fac.id);
                        }}
                        className="font-semibold text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                      >
                        {fac.name}
                      </button>
                    </td>
                    {['10:00', '12:00', '14:00', '16:00', '18:00'].map((slot) => {
                      const p = map.get(slot);
                      return (
                        <td
                          key={slot}
                          className={`py-3 px-3 font-mono text-xs tabular-nums ${
                            slot === selectedSlot
                              ? 'font-bold text-slate-950'
                              : 'text-slate-600'
                          }`}
                        >
                          {p ? `${p.predictedPct}%` : '—'}
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right">
                      <CrowdLabel
                        level={chosen.crowdLevel}
                        pct={chosen.predictedPct}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
