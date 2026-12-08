import React from 'react';
import { CrowdLevel, FacilityStatus } from '../types/campus';

export function CrowdLabel({
  level,
  pct,
}: {
  level: CrowdLevel;
  pct?: number;
}) {
  const styles: Record<CrowdLevel, { text: string; square: string; label: string }> = {
    Low: {
      text: 'text-emerald-800',
      square: 'bg-emerald-600',
      label: 'Low Crowd',
    },
    Moderate: {
      text: 'text-amber-800',
      square: 'bg-amber-600',
      label: 'Moderate Crowd',
    },
    High: {
      text: 'text-rose-800',
      square: 'bg-rose-600',
      label: 'High Crowd',
    },
  };

  const s = styles[level];

  return (
    <span className={`inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap ${s.text}`}>
      <span aria-hidden="true" className={`w-2 h-2 rounded-xs shrink-0 ${s.square}`} />
      <span>{s.label}</span>
      {pct !== undefined && (
        <span className="font-mono tabular-nums text-slate-600">({pct}%)</span>
      )}
    </span>
  );
}

export function FacilityStatusLabel({ status }: { status: FacilityStatus }) {
  const map: Record<FacilityStatus, { text: string; label: string }> = {
    open: { text: 'text-emerald-800', label: 'Open' },
    limited: { text: 'text-amber-800', label: 'Limited Capacity' },
    closed: { text: 'text-slate-600', label: 'Closed' },
  };
  const cfg = map[status];
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${cfg.text}`}>
      {cfg.label}
    </span>
  );
}
