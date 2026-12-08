import React, { useState } from 'react';
import {
  AlertTriangle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import { FacilityPurpose, FacilityStatus } from '../types/campus';
import {
  calculateOccupancyPct,
  classifyCrowd,
  predictAllSlotsForFacility,
  PURPOSE_LABELS,
} from '../utils/intelligence';
import { CrowdLabel, FacilityStatusLabel } from '../components/CrowdLabel';

export function AdminDashboard() {
  const {
    currentUser,
    switchRole,
    facilities,
    queues,
    feedback,
    usageHistory,
    updateFacilityOccupancy,
    updateFacilityConfig,
    addFacility,
    advanceQueueToken,
    resetDemoData,
    notify,
  } = useCampus();

  const [allowOverride, setAllowOverride] = useState(false);
  const [occDrafts, setOccDrafts] = useState<Record<string, string>>({});
  const [capDrafts, setCapDrafts] = useState<Record<string, string>>({});
  const [showAddForm, setShowAddForm] = useState(false);

  // Add Facility form state
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newType, setNewType] = useState('Study Annex');
  const [newPurpose, setNewPurpose] = useState<FacilityPurpose>('study');
  const [newZone, setNewZone] = useState('');
  const [newCapacity, setNewCapacity] = useState('40');
  const [newServiceMin, setNewServiceMin] = useState('6');
  const [newResources, setNewResources] = useState('Quiet Desks, Power Outlets');
  const [newSupportsQueue, setNewSupportsQueue] = useState(true);
  const [newSupportsBooking, setNewSupportsBooking] = useState(true);
  const [addError, setAddError] = useState<string | null>(null);

  const activeQueues = queues.filter(
    (q) => q.status === 'waiting' || q.status === 'called' || q.status === 'serving'
  );

  // Identify repeated high-congestion periods from historical records
  const repeatedCongestion = facilities
    .map((fac) => {
      const slots = predictAllSlotsForFacility(fac, usageHistory);
      const highSlots = slots.filter((s) => s.predictedPct > 75);
      return { facility: fac, highSlots };
    })
    .filter((entry) => entry.highSlots.length > 0);

  const handleSaveOccupancy = (facilityId: string, fallbackOcc: number) => {
    const raw = occDrafts[facilityId];
    const parsed = raw !== undefined ? Number(raw) : fallbackOcc;
    const res = updateFacilityOccupancy(facilityId, parsed, allowOverride);
    if (!res.ok) {
      notify('error', res.message);
    } else {
      notify('success', res.message);
    }
  };

  const handleStepOccupancy = (
    facilityId: string,
    currentOcc: number,
    delta: number
  ) => {
    const next = Math.max(0, currentOcc + delta);
    const res = updateFacilityOccupancy(facilityId, next, allowOverride);
    if (!res.ok) {
      notify('error', res.message);
    } else {
      setOccDrafts((prev) => ({ ...prev, [facilityId]: String(next) }));
    }
  };

  const handleSaveCapacity = (facilityId: string, currentCap: number) => {
    const raw = capDrafts[facilityId];
    const parsed = raw !== undefined ? Number(raw) : currentCap;
    const res = updateFacilityConfig(facilityId, { capacity: parsed });
    if (!res.ok) {
      notify('error', res.message);
    }
  };

  const handleCreateFacility = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const res = addFacility({
      name: newName,
      code: newCode,
      type: newType,
      purpose: newPurpose,
      zone: newZone,
      capacity: Number(newCapacity),
      avgServiceMinutes: Number(newServiceMin),
      resources: newResources
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      quietHours: '08:00 – 11:00',
      peakHours: '12:00 – 15:00',
      supportsQueue: newSupportsQueue,
      supportsBooking: newSupportsBooking,
    });
    if (!res.ok) {
      setAddError(res.message);
    } else {
      setNewName('');
      setNewCode('');
      setNewZone('');
      setShowAddForm(false);
    }
  };

  if (currentUser.role !== 'admin') {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="border border-slate-200 bg-white rounded-xl p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-950">
            Admin &amp; Facility Manager Console
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
            You are currently browsing in Student mode ({currentUser.name}). Switch to
            the Campus Operations Admin role to update occupancy, manage capacities, and
            dispatch queue tokens.
          </p>
          <button
            type="button"
            onClick={() => switchRole('admin')}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
          >
            Enter Admin Console as Dr. Aris Patel
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Admin Console · {currentUser.name} ({currentUser.department})
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-slate-950 tracking-tight">
            Facility Operations &amp; Queue Dispatch
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={allowOverride}
              onChange={(e) => setAllowOverride(e.target.checked)}
              className="rounded border-slate-300 text-blue-700"
            />
            Allow capacity override
          </label>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {showAddForm ? 'Close Form' : 'Add Facility'}
          </button>

          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>

          <button
            type="button"
            onClick={() => switchRole('student')}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer whitespace-nowrap"
          >
            Switch to Student
          </button>
        </div>
      </div>

      {/* Add New Facility Panel */}
      {showAddForm && (
        <section className="border border-slate-200 bg-white rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-950 mb-4">
            Register New Campus Facility
          </h2>
          <form
            onSubmit={handleCreateFacility}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Facility Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Architecture Studio Annex"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Short Code (2–4 chars)
              </label>
              <input
                type="text"
                required
                maxLength={4}
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="ASA"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Purpose Category
              </label>
              <select
                value={newPurpose}
                onChange={(e) => setNewPurpose(e.target.value as FacilityPurpose)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(PURPOSE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Campus Zone
              </label>
              <input
                type="text"
                required
                value={newZone}
                onChange={(e) => setNewZone(e.target.value)}
                placeholder="South Design Court"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Facility Type
              </label>
              <input
                type="text"
                value={newType}
                onChange={(e) => setNewType(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Max Capacity
              </label>
              <input
                type="number"
                min={1}
                required
                value={newCapacity}
                onChange={(e) => setNewCapacity(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Avg Service (min)
              </label>
              <input
                type="number"
                min={1}
                required
                value={newServiceMin}
                onChange={(e) => setNewServiceMin(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Resources (comma separated)
              </label>
              <input
                type="text"
                value={newResources}
                onChange={(e) => setNewResources(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-5 text-xs font-medium text-slate-700">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newSupportsQueue}
                    onChange={(e) => setNewSupportsQueue(e.target.checked)}
                  />
                  Enable Digital Queue
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newSupportsBooking}
                    onChange={(e) => setNewSupportsBooking(e.target.checked)}
                  />
                  Enable Resource Booking
                </label>
              </div>

              <div className="flex items-center gap-3">
                {addError && (
                  <span className="text-xs font-medium text-rose-700">
                    {addError}
                  </span>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                >
                  Save Facility
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Facility Occupancy & Capacity Management Table */}
      <section className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">
              Manage Occupancy, Capacity &amp; Service Status
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes immediately update crowd classifications and student recommendations.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">Facility</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 px-3 font-medium">Crowd</th>
                <th className="py-3 px-3 font-medium">Occupancy Control</th>
                <th className="py-3 px-4 font-medium">Max Capacity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facilities.map((fac) => {
                const pct = calculateOccupancyPct(fac.occupancy, fac.capacity);
                const level = classifyCrowd(fac.occupancy, fac.capacity);
                const draftOcc =
                  occDrafts[fac.id] !== undefined
                    ? occDrafts[fac.id]
                    : String(fac.occupancy);
                const draftCap =
                  capDrafts[fac.id] !== undefined
                    ? capDrafts[fac.id]
                    : String(fac.capacity);

                return (
                  <tr key={fac.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-950">{fac.name}</p>
                      <p className="text-xs text-slate-500">
                        {fac.code} · {fac.zone}
                      </p>
                    </td>

                    <td className="py-3.5 px-3">
                      <select
                        value={fac.status}
                        onChange={(e) =>
                          updateFacilityConfig(fac.id, {
                            status: e.target.value as FacilityStatus,
                          })
                        }
                        aria-label={`Status for ${fac.name}`}
                        className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md"
                      >
                        <option value="open">Open</option>
                        <option value="limited">Limited</option>
                        <option value="closed">Closed</option>
                      </select>
                    </td>

                    <td className="py-3.5 px-3">
                      {fac.status === 'closed' ? (
                        <FacilityStatusLabel status="closed" />
                      ) : (
                        <CrowdLabel level={level} pct={pct} />
                      )}
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleStepOccupancy(fac.id, fac.occupancy, -5)
                          }
                          className="px-2 py-1 text-xs font-mono font-semibold bg-slate-100 hover:bg-slate-200 rounded border border-slate-200 cursor-pointer"
                        >
                          -5
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={draftOcc}
                          onChange={(e) =>
                            setOccDrafts((prev) => ({
                              ...prev,
                              [fac.id]: e.target.value,
                            }))
                          }
                          aria-label={`Occupancy for ${fac.name}`}
                          className="w-16 px-2 py-1 text-xs font-mono text-right border border-slate-300 rounded tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleStepOccupancy(fac.id, fac.occupancy, 5)
                          }
                          className="px-2 py-1 text-xs font-mono font-semibold bg-slate-100 hover:bg-slate-200 rounded border border-slate-200 cursor-pointer"
                        >
                          +5
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveOccupancy(fac.id, fac.occupancy)
                          }
                          className="px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded hover:bg-slate-800 cursor-pointer"
                        >
                          Set
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={draftCap}
                          onChange={(e) =>
                            setCapDrafts((prev) => ({
                              ...prev,
                              [fac.id]: e.target.value,
                            }))
                          }
                          aria-label={`Capacity for ${fac.name}`}
                          className="w-16 px-2 py-1 text-xs font-mono text-right border border-slate-300 rounded tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveCapacity(fac.id, fac.capacity)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200 cursor-pointer"
                        >
                          Update
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Queue Token Dispatcher & Repeated Congestion Periods */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Queue Dispatcher */}
        <section className="lg:col-span-7 border border-slate-200 bg-white rounded-xl p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
              <Ticket className="w-4 h-4 text-blue-700" />
              Active Queue Tokens ({activeQueues.length})
            </h2>
          </div>

          {activeQueues.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 text-center">
              All campus service queues are currently clear.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {activeQueues.map((token) => {
                const fac = facilities.find((f) => f.id === token.facilityId);
                return (
                  <div
                    key={token.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-950">
                        <span className="font-mono text-blue-700 mr-2">
                          {token.tokenCode}
                        </span>
                        {token.userName} · {fac?.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {token.servicePurpose} · Current status:{' '}
                        <strong className="capitalize text-slate-800">
                          {token.status}
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {token.status === 'waiting' && (
                        <button
                          type="button"
                          onClick={() => advanceQueueToken(token.id, 'called')}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer"
                        >
                          Call
                        </button>
                      )}
                      {(token.status === 'waiting' || token.status === 'called') && (
                        <button
                          type="button"
                          onClick={() => advanceQueueToken(token.id, 'serving')}
                          className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
                        >
                          Serve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => advanceQueueToken(token.id, 'completed')}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 rounded-md hover:bg-slate-200 cursor-pointer"
                      >
                        Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => advanceQueueToken(token.id, 'cancelled')}
                        className="px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 rounded-md hover:bg-rose-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Repeated Congestion Periods & Recent Student Reports */}
        <section className="lg:col-span-5 border border-slate-200 bg-white rounded-xl p-6 space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Repeated Congestion Windows
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Time slots averaging &gt;75% utilization across recent campus days
            </p>

            <div className="mt-4 divide-y divide-slate-100">
              {repeatedCongestion.map(({ facility, highSlots }) => (
                <div key={facility.id} className="py-3">
                  <p className="text-sm font-semibold text-slate-950">
                    {facility.name}
                  </p>
                  <p className="text-xs font-mono text-rose-700 mt-0.5 tabular-nums">
                    Peak slots:{' '}
                    {highSlots
                      .map((s) => `${s.timeSlot} (${s.predictedPct}%)`)
                      .join(' · ')}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-sm font-bold text-slate-950">
              Latest Student Reports
            </h3>
            <div className="mt-3 space-y-3">
              {feedback.slice(0, 3).map((fb) => {
                const fac = facilities.find((f) => f.id === fb.facilityId);
                return (
                  <div key={fb.id} className="text-xs text-slate-600">
                    <p className="font-semibold text-slate-800">
                      {fac?.name} · {fb.reportedCrowd} ({fb.rating}/5)
                    </p>
                    <p className="mt-0.5">{fb.comment}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
