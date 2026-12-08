import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  Star,
} from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import { CrowdLevel, FacilityPurpose } from '../types/campus';
import {
  calculateOccupancyPct,
  classifyCrowd,
  estimateWaitMinutes,
  getAlternativeFacilities,
  predictAllSlotsForFacility,
  PURPOSE_LABELS,
  TIME_SLOTS,
} from '../utils/intelligence';
import { CrowdLabel, FacilityStatusLabel } from '../components/CrowdLabel';
import { FacilityVisual } from '../components/FacilityVisual';

export function FacilityExplorer() {
  const {
    facilities,
    queues,
    feedback,
    usageHistory,
    selectedFacilityId,
    setSelectedFacilityId,
    selectedTimeSlot,
    createBooking,
    joinQueue,
    submitFeedback,
    setActivePage,
  } = useCampus();

  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState<FacilityPurpose | 'all'>('all');

  // Booking form state
  const [bookingResource, setBookingResource] = useState('');
  const [bookingDate, setBookingDate] = useState('2026-12-07');
  const [bookingSlot, setBookingSlot] = useState('14:00');
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Feedback form state
  const [rating, setRating] = useState(4);
  const [reportedCrowd, setReportedCrowd] = useState<CrowdLevel>('Moderate');
  const [comment, setComment] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const filteredFacilities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return facilities.filter((f) => {
      if (purposeFilter !== 'all' && f.purpose !== purposeFilter) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.zone.toLowerCase().includes(q) ||
        f.type.toLowerCase().includes(q)
      );
    });
  }, [facilities, purposeFilter, search]);

  const activeFacility =
    facilities.find((f) => f.id === selectedFacilityId) ?? facilities[0];

  const activeQueueCount = queues.filter(
    (q) =>
      q.facilityId === activeFacility.id &&
      (q.status === 'waiting' || q.status === 'called' || q.status === 'serving')
  ).length;

  const occupancyPct = calculateOccupancyPct(
    activeFacility.occupancy,
    activeFacility.capacity
  );
  const crowdLevel = classifyCrowd(
    activeFacility.occupancy,
    activeFacility.capacity
  );
  const estWait = estimateWaitMinutes(activeFacility, activeQueueCount);

  const alternatives = getAlternativeFacilities(activeFacility, facilities, queues);
  const slotPredictions = predictAllSlotsForFacility(activeFacility, usageHistory);
  const selectedSlotPred =
    slotPredictions.find((p) => p.timeSlot === selectedTimeSlot) ??
    slotPredictions[0];

  const facilityFeedback = feedback
    .filter((f) => f.facilityId === activeFacility.id)
    .slice(0, 4);

  const effectiveResource =
    bookingResource && activeFacility.resources.includes(bookingResource)
      ? bookingResource
      : activeFacility.resources[0] ?? 'General Space';

  const handleBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setBookingError(null);
    const res = createBooking(
      activeFacility.id,
      effectiveResource,
      bookingDate,
      bookingSlot
    );
    if (!res.ok) {
      setBookingError(res.message);
    }
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    const res = submitFeedback(activeFacility.id, rating, reportedCrowd, comment);
    if (!res.ok) {
      setFeedbackError(res.message);
    } else {
      setComment('');
    }
  };

  const handleJoinQueueHere = () => {
    const res = joinQueue(
      activeFacility.id,
      `Walk-in service (${activeFacility.name})`
    );
    if (res.ok) {
      setActivePage('queue');
    } else {
      setBookingError(res.message);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="border-b border-slate-200 pb-6 mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Smart Facility Explorer · {facilities.length} Campus Locations
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-950 tracking-tight">
            Inspect Spaces &amp; Lower-Crowd Alternatives
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search facility or zone..."
              aria-label="Search facilities"
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-blue-700 w-60"
            />
          </div>

          <select
            value={purposeFilter}
            onChange={(e) =>
              setPurposeFilter(e.target.value as FacilityPurpose | 'all')
            }
            aria-label="Filter by purpose"
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-2 focus:outline-blue-700"
          >
            <option value="all">All Categories</option>
            <option value="study">Study Space</option>
            <option value="dining">Dining &amp; Café</option>
            <option value="computing">Computer Lab</option>
            <option value="printing">Printing &amp; Copy</option>
            <option value="admin_services">Admin Office</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Directory Rail */}
        <aside className="lg:col-span-4 border border-slate-200 bg-white rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Campus Facilities</span>
            <span className="font-mono tabular-nums">
              {filteredFacilities.length} shown
            </span>
          </div>

          {filteredFacilities.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No facilities match your search filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[720px] overflow-y-auto">
              {filteredFacilities.map((fac) => {
                const pct = calculateOccupancyPct(fac.occupancy, fac.capacity);
                const level = classifyCrowd(fac.occupancy, fac.capacity);
                const isSelected = fac.id === activeFacility.id;
                return (
                  <button
                    key={fac.id}
                    type="button"
                    onClick={() => {
                      setSelectedFacilityId(fac.id);
                      setBookingError(null);
                      setFeedbackError(null);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          isSelected ? 'text-blue-800' : 'text-slate-950'
                        }`}
                      >
                        {fac.name}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {fac.occupancy}/{fac.capacity}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">{fac.zone}</span>
                      {fac.status === 'closed' ? (
                        <FacilityStatusLabel status="closed" />
                      ) : (
                        <CrowdLabel level={level} pct={pct} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right Detailed Inspector */}
        <div className="lg:col-span-8 space-y-6">
          <section className="border border-slate-200 bg-white rounded-xl overflow-hidden">
            <FacilityVisual facility={activeFacility} className="h-56 sm:h-64" />

            <div className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {PURPOSE_LABELS[activeFacility.purpose]} · {activeFacility.type} ·{' '}
                    {activeFacility.dataSourceLabel} ({activeFacility.lastUpdated})
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-slate-950">
                    {activeFacility.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    {activeFacility.zone}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <FacilityStatusLabel status={activeFacility.status} />
                  {activeFacility.status !== 'closed' && (
                    <CrowdLabel level={crowdLevel} pct={occupancyPct} />
                  )}
                </div>
              </div>

              {/* Core Occupancy Metrics */}
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50/70">
                <div className="p-4">
                  <p className="text-xs text-slate-500">Occupancy</p>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                    {activeFacility.occupancy} / {activeFacility.capacity}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500">Available Spots</p>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                    {activeFacility.status === 'closed'
                      ? 0
                      : Math.max(0, activeFacility.capacity - activeFacility.occupancy)}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500">Estimated Wait</p>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                    {activeFacility.status === 'closed' ? 'Closed' : `${estWait} min`}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-500">Queue Line</p>
                  <p className="mt-1 font-mono text-xl font-bold text-slate-950 tabular-nums">
                    {activeQueueCount} waiting
                  </p>
                </div>
              </div>

              {/* Alternative Suggestion Banner when Busy / Closed */}
              {(crowdLevel === 'High' || activeFacility.status === 'closed') &&
                alternatives.length > 0 && (
                  <div className="mt-6 border border-blue-200 bg-blue-50/60 rounded-lg p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-blue-800">
                          Smart Redirect Recommendation
                        </p>
                        <p className="mt-0.5 text-sm text-slate-800">
                          {activeFacility.name} is currently{' '}
                          {activeFacility.status === 'closed' ? 'closed' : 'busy'}. Try{' '}
                          <strong>{alternatives[0].facility.name}</strong> ({alternatives[0].reason}).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedFacilityId(alternatives[0].facility.id)
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Switch to {alternatives[0].facility.code}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

              {/* Resources + Busy/Quiet Windows */}
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-200">
                <div>
                  <h3 className="text-sm font-semibold text-slate-950">
                    Available Resources
                  </h3>
                  <ul className="mt-3 space-y-2 text-sm text-slate-700">
                    {activeFacility.resources.map((res) => (
                      <li key={res} className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                        <span>{res}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-950">
                      Typical Quiet &amp; Peak Windows
                    </h3>
                    <div className="mt-3 space-y-2 text-sm">
                      <p className="flex items-center justify-between text-slate-700">
                        <span className="text-slate-500">Quiet periods</span>
                        <span className="font-mono text-xs font-medium text-emerald-800 tabular-nums">
                          {activeFacility.quietHours}
                        </span>
                      </p>
                      <p className="flex items-center justify-between text-slate-700">
                        <span className="text-slate-500">Peak periods</span>
                        <span className="font-mono text-xs font-medium text-rose-800 tabular-nums">
                          {activeFacility.peakHours}
                        </span>
                      </p>
                    </div>
                  </div>

                  {activeFacility.supportsQueue && (
                    <button
                      type="button"
                      disabled={activeFacility.status === 'closed'}
                      onClick={handleJoinQueueHere}
                      className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {activeFacility.status === 'closed'
                        ? 'Queue Unavailable (Closed)'
                        : 'Get Digital Queue Token'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Historical Congestion Forecast for This Facility */}
          <section className="border border-slate-200 bg-white rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-700" />
                  Hourly Congestion Forecast
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Average occupancy % across past days for each 2-hour campus slot
                </p>
              </div>
              {selectedSlotPred && (
                <span className="text-xs font-mono text-slate-600 tabular-nums">
                  {selectedSlotPred.timeSlot} avg: {selectedSlotPred.predictedPct}% (
                  {selectedSlotPred.sampleCount} prior days)
                </span>
              )}
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4">
              {slotPredictions.map((pred) => {
                const barColor =
                  pred.crowdLevel === 'Low'
                    ? 'bg-emerald-500'
                    : pred.crowdLevel === 'Moderate'
                      ? 'bg-amber-500'
                      : 'bg-rose-500';
                return (
                  <div
                    key={pred.timeSlot}
                    className="flex flex-col items-center h-full justify-end gap-1.5"
                  >
                    <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                      {pred.predictedPct}%
                    </span>
                    <div className="w-full max-w-[38px] bg-slate-100 rounded-t h-24 flex items-end overflow-hidden">
                      <div
                        style={{ height: `${Math.max(4, pred.predictedPct)}%` }}
                        className={`w-full rounded-t transition-all ${barColor}`}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {pred.timeSlot}
                    </span>
                  </div>
                );
              })}
            </div>

            {selectedSlotPred && selectedSlotPred.historicalPercentages.length > 0 && (
              <p className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600 font-mono tabular-nums">
                Transparent formula ({selectedSlotPred.timeSlot}): (
                {selectedSlotPred.historicalPercentages.join('% + ')}%) /{' '}
                {selectedSlotPred.sampleCount} = {selectedSlotPred.predictedPct}% (
                {selectedSlotPred.crowdLevel})
              </p>
            )}
          </section>

          {/* Booking + Feedback Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Resource Booking Form */}
            <section className="border border-slate-200 bg-white rounded-xl p-6">
              <h3 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-700" />
                Reserve a Resource
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Book a specific desk, workstation, or room slot directly.
              </p>

              {!activeFacility.supportsBooking ? (
                <p className="mt-5 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
                  {activeFacility.name} operates on open walk-in seating or counter queues
                  rather than advance bookings.
                </p>
              ) : activeFacility.status === 'closed' ? (
                <div className="mt-5 flex items-start gap-2.5 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    This facility is currently closed. Reservations are paused until an
                    administrator reopens it.
                  </span>
                </div>
              ) : (
                <form onSubmit={handleBookSubmit} className="mt-4 space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Resource
                    </label>
                    <select
                      value={effectiveResource}
                      onChange={(e) => setBookingResource(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
                    >
                      {activeFacility.resources.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Date
                      </label>
                      <input
                        type="date"
                        value={bookingDate}
                        onChange={(e) => setBookingDate(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Time Slot
                      </label>
                      <select
                        value={bookingSlot}
                        onChange={(e) => setBookingSlot(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900"
                      >
                        {TIME_SLOTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {bookingError && (
                    <p className="text-xs font-medium text-rose-700">{bookingError}</p>
                  )}

                  <button
                    type="submit"
                    className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
                  >
                    Confirm Reservation
                  </button>
                </form>
              )}
            </section>

            {/* Student Crowd Report & Feedback */}
            <section className="border border-slate-200 bg-white rounded-xl p-6">
              <h3 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
                <Star className="w-4 h-4 text-blue-700" />
                Report Crowd &amp; Feedback
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Help peers verify real-world conditions on site.
              </p>

              <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Observed Crowd
                    </label>
                    <select
                      value={reportedCrowd}
                      onChange={(e) =>
                        setReportedCrowd(e.target.value as CrowdLevel)
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900"
                    >
                      <option value="Low">Low (0–40%)</option>
                      <option value="Moderate">Moderate (41–75%)</option>
                      <option value="High">High (&gt;75%)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Experience Rating
                    </label>
                    <select
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900"
                    >
                      <option value={5}>5 / 5</option>
                      <option value={4}>4 / 5</option>
                      <option value={3}>3 / 5</option>
                      <option value={2}>2 / 5</option>
                      <option value={1}>1 / 5</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Note for Other Students
                  </label>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="e.g. Quiet desks on level 2 are half open..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                {feedbackError && (
                  <p className="text-xs font-medium text-rose-700">{feedbackError}</p>
                )}

                <button
                  type="submit"
                  className="w-full px-4 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Submit Observation
                </button>
              </form>

              {facilityFeedback.length > 0 && (
                <div className="mt-5 pt-4 border-t border-slate-200 space-y-3">
                  {facilityFeedback.map((fb) => (
                    <div key={fb.id} className="text-xs text-slate-600">
                      <div className="flex items-center justify-between text-slate-800 font-medium">
                        <span>
                          {fb.userName} · Reported {fb.reportedCrowd}
                        </span>
                        <span className="font-mono tabular-nums">
                          {fb.rating}/5 · {fb.createdAt}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600">{fb.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
