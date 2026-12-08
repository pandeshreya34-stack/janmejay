import React, { useState } from 'react';
import { Building2 } from 'lucide-react';
import { Facility } from '../types/campus';

interface FacilityVisualProps {
  facility: Facility;
  className?: string;
}

export function FacilityVisual({ facility, className = 'h-52' }: FacilityVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (facility.imageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={facility.imageUrl}
          alt={`${facility.name} interior view`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/70 via-slate-950/25 to-transparent"
        />
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-white/95 font-medium">
          <span>{facility.zone}</span>
          <span className="font-mono tabular-nums">{facility.code}</span>
        </div>
      </div>
    );
  }

  // Architectural zone schematic fallback / visual for facilities without photos
  return (
    <div
      className={`relative overflow-hidden bg-slate-100 border-b border-slate-200 flex flex-col justify-between p-5 ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 320 140"
        className="w-full h-28 text-slate-300"
        fill="none"
      >
        <rect x="8" y="8" width="304" height="124" rx="4" stroke="currentColor" strokeWidth="1.25" />
        <line x1="110" y1="8" x2="110" y2="132" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
        <line x1="215" y1="8" x2="215" y2="132" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
        <rect x="24" y="26" width="70" height="36" rx="2" stroke="#94A3B8" strokeWidth="1" fill="#F8FAFC" />
        <rect x="24" y="76" width="70" height="36" rx="2" stroke="#94A3B8" strokeWidth="1" fill="#F8FAFC" />
        <rect x="128" y="34" width="70" height="72" rx="2" stroke="#1D4ED8" strokeOpacity="0.35" strokeWidth="1.2" fill="#EFF6FF" />
        <rect x="232" y="26" width="64" height="86" rx="2" stroke="#94A3B8" strokeWidth="1" fill="#F8FAFC" />
      </svg>
      <div className="flex items-center justify-between text-xs text-slate-600 pt-2">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Building2 className="w-3.5 h-3.5 text-slate-500" />
          {facility.zone}
        </span>
        <span className="font-mono tabular-nums text-slate-500">
          Zone {facility.code}
        </span>
      </div>
    </div>
  );
}
