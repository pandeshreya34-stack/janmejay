import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Ticket, Users } from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import {
  calculateOccupancyPct,
  classifyCrowd,
  estimateWaitMinutes,
} from '../utils/intelligence';
import { CrowdLabel, FacilityStatusLabel } from '../components/CrowdLabel';

export function QueueSystemPage() {
  const {
    currentUser,
    facilities,
    queues,
    joinQueue,
    cancelQueueToken,
    openFacilityInExplorer,
  } = useCampus();

  const queueFacilities = facilities.filter((f) => f.supportsQueue);
  const [selectedFacilityId, setSelectedFacilityId] = useState(
    queueFacilities.find((f) => f.id === 'fac-admin-office')?.id ??
      queueFacilities[0]?.id ??
      ''
  );
  const [servicePurpose, setServicePurpose] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const selectedFacility = facilities.find((f) => f.id === selectedFacilityId);

  const activeQueues = queues.filter(
    (q) => q.status === 'waiting' || q.status === 'called' || q.status === 'serving'
  );

  const myActiveTokens = activeQueues.filter((q) => q.userId === currentUser.id);
  const myPastTokens = queues
    .filter(
      (q) =>
        q.userId === currentUser.id &&
        (q.status === 'completed' || q.status === 'cancelled')
    )
    .slice(0, 5);

  const alreadyHasToken = myActiveTokens.some(
    (t) => t.facilityId === selectedFacilityId
  );

  const handleGenerateToken = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = joinQueue(selectedFacilityId, servicePurpose);
    if (!res.ok) {
      setFormError(res.message);
    } else {
      setServicePurpose('');
    }
  };

  function getPositionInLine(tokenId: string, facilityId: string): number {
    const line = activeQueues.filter((q) => q.facilityId === facilityId);
    const idx = line.findIndex((q) => q.id === tokenId);
    return idx === -1 ? 0 : idx + 1;
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-slate-500">
          Digital Queue System · Signed in as {currentUser.name}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-slate-950 tracking-tight">
          Virtual Service Queues &amp; Token Tracker
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
          Claim a digital queue token before walking across campus. Duplicate active
          tokens for the same service are automatically blocked.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Generate Queue Token Form */}
        <section className="lg:col-span-5 border border-slate-200 bg-white rounded-xl p-6">
          <h2 className="font-display text-xl font-bold text-slate-950 flex items-center gap-2">
            <Ticket className="w-5 h-5 text-blue-700" />
            Generate Queue Token
          </h2>

          <form onSubmit={handleGenerateToken} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Select Campus Service
              </label>
              <select
                value={selectedFacilityId}
                onChange={(e) => {
                  setSelectedFacilityId(e.target.value);
                  setFormError(null);
                }}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-2 focus:outline-blue-700"
              >
                {queueFacilities.map((f) => {
                  const activeCount = activeQueues.filter(
                    (q) => q.facilityId === f.id
                  ).length;
                  return (
                    <option key={f.id} value={f.id}>
                      {f.name} ({activeCount} in line ·{' '}
                      {f.status === 'closed'
                        ? 'Closed'
                        : `${estimateWaitMinutes(f, activeCount)}m wait`}
                      )
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedFacility && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Current Occupancy</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {selectedFacility.occupancy} / {selectedFacility.capacity}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Status</span>
                  <div className="flex items-center gap-3">
                    <FacilityStatusLabel status={selectedFacility.status} />
                    <CrowdLabel
                      level={classifyCrowd(
                        selectedFacility.occupancy,
                        selectedFacility.capacity
                      )}
                      pct={calculateOccupancyPct(
                        selectedFacility.occupancy,
                        selectedFacility.capacity
                      )}
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Service Purpose
              </label>
              <input
                type="text"
                value={servicePurpose}
                onChange={(e) => {
                  setServicePurpose(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. Transcript pickup, ID card renewal, GPU access"
                required
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-blue-700"
              />
            </div>

            {alreadyHasToken && (
              <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  You already have an active token for this service. Cancel your
                  existing token before requesting a new one.
                </span>
              </div>
            )}

            {formError && (
              <div className="flex items-start gap-2 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-3">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={selectedFacility?.status === 'closed'}
              className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {selectedFacility?.status === 'closed'
                ? 'Service Currently Closed'
                : 'Issue Digital Queue Token'}
            </button>
          </form>
        </section>

        {/* Active Tokens & Live Service Lines */}
        <div className="lg:col-span-7 space-y-6">
          {/* Student's Active Tokens */}
          <section className="border border-slate-200 bg-white rounded-xl p-6">
            <h2 className="font-display text-xl font-bold text-slate-950">
              Your Active Tokens
            </h2>

            {myActiveTokens.length === 0 ? (
              <p className="mt-4 text-sm text-slate-600">
                You have no active queue tokens. Select a service on the left to join a
                virtual line.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-200">
                {myActiveTokens.map((token) => {
                  const fac = facilities.find((f) => f.id === token.facilityId);
                  const position = getPositionInLine(token.id, token.facilityId);
                  return (
                    <div
                      key={token.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-lg font-bold text-blue-700 tabular-nums">
                            {token.tokenCode}
                          </span>
                          <span className="text-sm font-semibold text-slate-950">
                            {fac?.name ?? 'Campus Service'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {token.servicePurpose} · Issued at {token.createdAt}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-medium">
                          <span className="text-slate-800 font-mono tabular-nums">
                            Position: #{position} in line
                          </span>
                          <span className="text-slate-800 font-mono tabular-nums">
                            Est. Wait: {token.estimatedWaitMinutes} min
                          </span>
                          <span
                            className={`capitalize font-semibold ${
                              token.status === 'called' || token.status === 'serving'
                                ? 'text-emerald-700'
                                : 'text-amber-800'
                            }`}
                          >
                            Status: {token.status}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {fac && (
                          <button
                            type="button"
                            onClick={() => openFacilityInExplorer(fac.id)}
                            className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
                          >
                            View Space
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => cancelQueueToken(token.id)}
                          className="px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 rounded-lg hover:bg-rose-100 cursor-pointer"
                        >
                          Cancel Token
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Campus Service Queue Board */}
          <section className="border border-slate-200 bg-white rounded-xl p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-slate-950 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-700" />
                Live Service Queue Depth
              </h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {activeQueues.length} active tokens campus-wide
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-3 pr-4 font-medium">Facility</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-3 font-medium text-right">Waiting</th>
                    <th className="py-3 pl-3 font-medium text-right">Est. Wait</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {queueFacilities.map((fac) => {
                    const count = activeQueues.filter(
                      (q) => q.facilityId === fac.id
                    ).length;
                    const wait = estimateWaitMinutes(fac, count);
                    return (
                      <tr key={fac.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          {fac.name}
                        </td>
                        <td className="py-3 px-3">
                          <FacilityStatusLabel status={fac.status} />
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                          {count}
                        </td>
                        <td className="py-3 pl-3 text-right font-mono tabular-nums text-slate-800">
                          {fac.status === 'closed' ? '—' : `${wait} min`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {myPastTokens.length > 0 && (
              <div className="mt-6 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-500 mb-2">
                  Recent Token History
                </h3>
                <div className="space-y-1.5">
                  {myPastTokens.map((t) => {
                    const fac = facilities.find((f) => f.id === t.facilityId);
                    return (
                      <div
                        key={t.id}
                        className="flex items-center justify-between text-xs text-slate-600"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-mono">{t.tokenCode}</span> ·{' '}
                          {fac?.name ?? 'Service'}
                        </span>
                        <span className="capitalize">{t.status}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
