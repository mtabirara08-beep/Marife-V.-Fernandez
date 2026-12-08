import React, { useState } from 'react';
import { StationTelemetry, HazardLevel, PublicAlert } from '../types';
import { evaluateMamdaniFis } from '../utils/fisEngine';

interface ApproverViewProps {
  stations: StationTelemetry[];
  fieldObservation: number;
  onPublishAlert: (alert: Omit<PublicAlert, 'id' | 'timestamp'>) => void;
}

export const ApproverView: React.FC<ApproverViewProps> = ({
  stations,
  fieldObservation,
  onPublishAlert,
}) => {
  const avgRainfallIntensity = Math.round((stations[0].rainfallCurrentMmHr + stations[1].rainfallCurrentMmHr) / 2 * 10) / 10;
  const avgAccumRainfall = Math.round((stations[0].rainfallAccum3hMm + stations[1].rainfallAccum3hMm) / 2);
  const avgWaterLevel = Math.round((stations[0].filteredWaterLevelCm + stations[1].filteredWaterLevelCm) / 2 * 10) / 10;
  const maxRateOfRise = Math.max(stations[0].rateOfRiseCmHr, stations[1].rateOfRiseCmHr);

  const fisResult = evaluateMamdaniFis(
    avgRainfallIntensity,
    avgAccumRainfall,
    avgWaterLevel,
    maxRateOfRise,
    fieldObservation
  );

  const [overrideLevel, setOverrideLevel] = useState<HazardLevel>(fisResult.recommendedLevel);
  const [approverNotes, setApproverNotes] = useState<string>('');
  const [expirationHours, setExpirationHours] = useState<number>(12);
  const [alertTitle, setAlertTitle] = useState<string>('FLOOD WARNING: Elevated Water Levels in Puroks 6 & 7');
  const [alertSummary, setAlertSummary] = useState<string>('Mamdani FIS and sensor telemetry indicate rising water levels approaching alert threshold. Preemptive precautions advised.');
  const [publishSuccess, setPublishSuccess] = useState<boolean>(false);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const expiryDate = new Date(Date.now() + expirationHours * 3600 * 1000).toLocaleString([], {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

    onPublishAlert({
      hazardLevel: overrideLevel,
      title: alertTitle,
      summary: alertSummary,
      affectedPuroks: ['Purok 6', 'Purok 7'],
      issuingAuthority: 'Hon. Filemon T. Matienzo (Punong Barangay) / Hon. Joel Bozar (BDRRMO Chairman)',
      expiresAt: expiryDate,
      status: 'active',
      smsDispatchedCount: 227,
      manualFallbackActive: false,
    });
    setPublishSuccess(true);
    setTimeout(() => setPublishSuccess(false), 5000);
  };

  const getHazardBadgeClass = (level: HazardLevel) => {
    switch (level) {
      case 'emergency':
        return 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300';
      case 'alert':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300';
      case 'advisory':
        return 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border-sky-300';
      default:
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300';
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-950 via-sky-900 to-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-xl border border-indigo-900">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wide">
            Authorized Approver Only
          </span>
          <span className="text-xs text-indigo-200">Punong Barangay / BDRRMO Approver Gate</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-1">
          Mamdani FIS Hazard Recommendation &amp; Public Warning Gate
        </h2>
        <p className="text-xs sm:text-sm text-indigo-100/90 max-w-3xl leading-relaxed">
          Automated fuzzy recommendations never auto-broadcast public warnings. Review the 5 fuzzy inputs, active rule firings, compare against static baselines, and confirm or override publication with expiration window controls.
        </p>
      </div>

      {publishSuccess && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 p-4 text-sm text-emerald-800 dark:text-emerald-200 font-semibold shadow-sm">
          Public Alert successfully approved, published, and dispatched via SMS broadcast to all 227 registered households!
        </div>
      )}

      {/* FIS vs Baseline Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Mamdani FIS Output Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase text-sky-600 dark:text-sky-400 font-bold">Mamdani FIS Evaluation</span>
            <span className="text-xs font-mono text-slate-500">Confidence: 91.4%</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500">Calculated Fuzzy Index (0-100)</div>
              <div className="text-3xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                {fisResult.fuzzyScore} <span className="text-sm font-normal text-slate-500">/ 100</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500 mb-1">Recommended Level</div>
              <span className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider border ${getHazardBadgeClass(fisResult.recommendedLevel)}`}>
                {fisResult.recommendedLevel}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Active Fuzzy IF-THEN Rules:</div>
            <div className="space-y-1.5">
              {fisResult.activeRules.map((rule, idx) => (
                <div key={idx} className="p-2 rounded bg-slate-50 dark:bg-slate-800/60 font-mono text-[11px] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {rule}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Static Threshold Baseline Comparison */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase text-slate-500 font-bold">Static Threshold Baseline</span>
            <span className="text-xs font-mono text-slate-500">Legacy Rule Check</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500">Comparison Baseline</div>
              <div className="text-3xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                {fisResult.staticBaselineLevel.toUpperCase()}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500 mb-1">Baseline Status</div>
              <span className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider border ${getHazardBadgeClass(fisResult.staticBaselineLevel)}`}>
                {fisResult.staticBaselineLevel}
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-sky-50 dark:bg-sky-950/40 p-4 border border-sky-200 dark:border-sky-900 text-xs text-sky-800 dark:text-sky-200 space-y-2">
            <strong>Thesis Analysis Note:</strong> Mamdani FIS integrates non-linear rainfall saturation and crowdsourced observations whereas static thresholds rely strictly on hard water-level cutoffs. FIS prevents false alarms during short debris spikes.
          </div>
        </div>
      </div>

      {/* 5 Fuzzy Inputs Breakdown */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Transparent 5 Fuzzy Inputs Ingestion
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] text-slate-500 uppercase font-mono">1. Rainfall Intensity</div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums mt-1">
              {avgRainfallIntensity} <span className="text-xs font-normal text-slate-500">mm/hr</span>
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] text-slate-500 uppercase font-mono">2. 3-Hr Accum. Rain</div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums mt-1">
              {avgAccumRainfall} <span className="text-xs font-normal text-slate-500">mm</span>
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] text-slate-500 uppercase font-mono">3. Water Level</div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums mt-1">
              {avgWaterLevel} <span className="text-xs font-normal text-slate-500">cm</span>
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] text-slate-500 uppercase font-mono">4. Rate of Rise</div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums mt-1">
              {maxRateOfRise} <span className="text-xs font-normal text-slate-500">cm/hr</span>
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] text-slate-500 uppercase font-mono">5. Field Observation</div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums mt-1">
              {fieldObservation} <span className="text-xs font-normal text-slate-500">/ 100</span>
            </div>
          </div>
        </div>
      </div>

      {/* Human-in-the-Loop Confirmation & Publication Gate */}
      <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Human-in-the-Loop Alert Publication Gate
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Confirm FIS recommendation or apply official override before broadcasting public warning.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Approver Action Required
          </span>
        </div>

        <form onSubmit={handlePublish} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Select Final Hazard Level (Confirm or Override)
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['normal', 'advisory', 'alert', 'emergency'] as HazardLevel[]).map((lvl) => (
                    <button
                      type="button"
                      key={lvl}
                      onClick={() => setOverrideLevel(lvl)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wider border transition ${
                        overrideLevel === lvl
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900 shadow'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Alert Expiration Window
                </label>
                <select
                  value={expirationHours}
                  onChange={(e) => setExpirationHours(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                >
                  <option value={6}>6 Hours (Short Window)</option>
                  <option value={12}>12 Hours (Standard)</option>
                  <option value={24}>24 Hours (Full Day)</option>
                  <option value={48}>48 Hours (Extended Monsoon)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Approver Justification / Override Notes
                </label>
                <input
                  type="text"
                  value={approverNotes}
                  onChange={(e) => setApproverNotes(e.target.value)}
                  placeholder="Reason for confirming or overriding recommendation..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Public Warning Title
                </label>
                <input
                  type="text"
                  required
                  value={alertTitle}
                  onChange={(e) => setAlertTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Public Announcement Summary
                </label>
                <textarea
                  required
                  rows={3}
                  value={alertSummary}
                  onChange={(e) => setAlertSummary(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs uppercase tracking-wider shadow-lg transition"
                >
                  Approve & Broadcast Public Warning (SMS + PWA)
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
