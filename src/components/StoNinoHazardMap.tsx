import React from 'react';
import { StationTelemetry, HazardLevel } from '../types';

interface StoNinoHazardMapProps {
  stations: StationTelemetry[];
}

export const StoNinoHazardMap: React.FC<StoNinoHazardMapProps> = ({ stations }) => {
  const st1 = stations[0] || { filteredWaterLevelCm: 142.5, rainfallCurrentMmHr: 12.4, status: 'online' };
  const waterMeters = st1.filteredWaterLevelCm / 100;

  // Determine hazard level based on live water level
  const getPurokLevel = (purokNum: number): { label: string; color: string } => {
    if (purokNum === 6 || purokNum === 7) {
      if (waterMeters > 1.8) return { label: 'Emergency', color: '#e11d48' }; // rose
      if (waterMeters > 1.4) return { label: 'Alert', color: '#d97706' }; // amber
      return { label: 'Advisory', color: '#0284c7' }; // sky
    }
    // Purok 5 is normal
    return { label: 'Normal', color: '#16a34a' }; // green
  };

  const p1 = getPurokLevel(1);
  const p2 = getPurokLevel(2);
  const p3 = getPurokLevel(3);
  const p4 = getPurokLevel(4);
  const p5 = getPurokLevel(5);
  const p6 = getPurokLevel(6);
  const p7 = getPurokLevel(7);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase text-slate-500 tracking-wider font-mono">
          Hazard map · puroks (1-7) &amp; evacuation centers
        </h2>
        <span className="text-xs font-mono text-sky-600 dark:text-sky-400">
          Live Sensor WL-01: {waterMeters.toFixed(2)}m
        </span>
      </div>

      <div className="relative w-full overflow-hidden rounded-lg bg-slate-900 border border-slate-800">
        <svg viewBox="0 0 300 300" className="w-full max-h-[340px] sm:max-h-[380px]" preserveAspectRatio="xMidYMid meet">
          {/* Purok 1 */}
          <g>
            <path d="M10 10 L110 10 L110 100 L10 100 Z" fill={p1.color} fillOpacity="0.55" stroke="#0f172a" strokeWidth="2" />
            <text x="60" y="52" textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="700">Purok 1</text>
            <text x="60" y="64" textAnchor="middle" fontSize="8" fill="#e2e8f0">{p1.label}</text>
          </g>

          {/* Purok 2 */}
          <g>
            <path d="M110 10 L200 10 L200 100 L110 100 Z" fill={p2.color} fillOpacity="0.55" stroke="#0f172a" strokeWidth="2" />
            <text x="155" y="52" textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="700">Purok 2</text>
            <text x="155" y="64" textAnchor="middle" fontSize="8" fill="#e2e8f0">{p2.label}</text>
          </g>

          {/* Purok 3 */}
          <g>
            <path d="M200 10 L290 10 L290 100 L200 100 Z" fill={p3.color} fillOpacity="0.55" stroke="#0f172a" strokeWidth="2" />
            <text x="245" y="52" textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="700">Purok 3</text>
            <text x="245" y="64" textAnchor="middle" fontSize="8" fill="#e2e8f0">{p3.label}</text>
          </g>

          {/* Purok 4 */}
          <g>
            <path d="M10 100 L150 100 L150 185 L10 185 Z" fill={p4.color} fillOpacity="0.55" stroke="#0f172a" strokeWidth="2" />
            <text x="80" y="138" textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="700">Purok 4</text>
            <text x="80" y="150" textAnchor="middle" fontSize="8" fill="#e2e8f0">{p4.label}</text>
          </g>

          {/* Purok 5 */}
          <g>
            <path d="M150 100 L290 100 L290 185 L150 185 Z" fill={p5.color} fillOpacity="0.55" stroke="#0f172a" strokeWidth="2" />
            <text x="220" y="138" textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="700">Purok 5</text>
            <text x="220" y="150" textAnchor="middle" fontSize="8" fill="#e2e8f0">{p5.label}</text>
          </g>

          {/* Purok 6 (High Risk) */}
          <g>
            <path d="M10 185 L150 185 L150 290 L10 290 Z" fill={p6.color} fillOpacity="0.65" stroke="#0f172a" strokeWidth="2" />
            <text x="80" y="230" textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="700">Purok 6 (River)</text>
            <text x="80" y="242" textAnchor="middle" fontSize="8" fill="#e2e8f0">{p6.label}</text>
          </g>

          {/* Purok 7 (High Risk) */}
          <g>
            <path d="M150 185 L290 185 L290 290 L150 290 Z" fill={p7.color} fillOpacity="0.65" stroke="#0f172a" strokeWidth="2" />
            <text x="220" y="230" textAnchor="middle" fontSize="10" fill="#ffffff" fontWeight="700">Purok 7 (River)</text>
            <text x="220" y="242" textAnchor="middle" fontSize="8" fill="#e2e8f0">{p7.label}</text>
          </g>

          {/* Sto. Niño River / Creek */}
          <path d="M0 285 C80 260 120 300 300 270" stroke="#38bdf8" strokeWidth="5" fill="none" />

          {/* Barangay Hall (Command Post) in Purok 4 */}
          <g transform="translate(40, 130)">
            <rect width="12" height="12" fill="#16a34a" stroke="#0f172a" />
            <text x="16" y="10" fontSize="7" fill="#ffffff" fontWeight="600">⌂ Barangay Hall (Purok 4)</text>
          </g>

          {/* Sto. Niño Elementary School in Purok 1 */}
          <g transform="translate(30, 30)">
            <rect width="12" height="12" fill="#16a34a" stroke="#0f172a" />
            <text x="16" y="10" fontSize="7" fill="#ffffff" fontWeight="600">⌂ Sto. Niño ES (Purok 1)</text>
          </g>

          {/* Sto. Niño Chapel (Evac Center #2) in Purok 3 */}
          <g transform="translate(210, 30)">
            <rect width="12" height="12" fill="#ca8a04" stroke="#0f172a" />
            <text x="16" y="10" fontSize="7" fill="#ffffff" fontWeight="600">⌂ Sto. Niño Chapel (Purok 3)</text>
          </g>

          {/* Live Sensor WL-01 Node */}
          <g transform="translate(150, 280)">
            <circle cx="0" cy="0" r="5" fill="#0284c7" />
            <circle cx="0" cy="0" r="10" fill="none" stroke="#0284c7" strokeWidth="1.5" className="animate-ping" />
            <text x="12" y="3" fontSize="7" fill="#ffffff" fontWeight="600">Sensor WL-01</text>
          </g>
        </svg>
      </div>
    </div>
  );
};
