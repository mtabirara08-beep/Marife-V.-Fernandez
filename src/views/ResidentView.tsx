import React, { useState, useEffect } from 'react';
import { PublicAlert, IncidentReport, StationTelemetry, HazardLevel, UserProfile } from '../types';
import { StoNinoHazardMap } from '../components/StoNinoHazardMap';

interface ResidentViewProps {
  alerts: PublicAlert[];
  stations: StationTelemetry[];
  incidents: IncidentReport[];
  onSubmitIncident: (incident: Omit<IncidentReport, 'id' | 'timestamp' | 'status'>) => void;
  isOnline: boolean;
  userProfile?: UserProfile;
}

export const ResidentView: React.FC<ResidentViewProps> = ({
  alerts,
  stations,
  incidents,
  onSubmitIncident,
  isOnline,
  userProfile,
}) => {
  const [selectedPurok, setSelectedPurok] = useState<string>(userProfile?.purok || 'Purok 6');
  const [incidentType, setIncidentType] = useState<IncidentReport['incidentType']>('rising_water');
  const [severity, setSeverity] = useState<IncidentReport['severity']>('moderate');
  const [reporterName, setReporterName] = useState<string>(userProfile?.name || '');
  const [notes, setNotes] = useState<string>('');
  const [consentRa10173, setConsentRa10173] = useState<boolean>(false);
  const [submittedSuccess, setSubmittedSuccess] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    if (userProfile?.name && !reporterName) {
      setReporterName(userProfile.name);
    }
    if (userProfile?.purok && userProfile.purok.startsWith('Purok')) {
      setSelectedPurok(userProfile.purok);
    }
  }, [userProfile, reporterName]);

  const activeAlerts = alerts.filter((a) => a.status === 'active');
  const st1 = stations[0] || { rainfallCurrentMmHr: 11.5, rainfallAccum3hMm: 88.1, filteredWaterLevelCm: 142.5, rateOfRiseCmHr: 11.0 };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reporterName.trim() || !notes.trim() || !consentRa10173) {
      setFormError('Please fill in your name, details, and agree to the RA 10173 Privacy Consent.');
      return;
    }
    setFormError('');
    onSubmitIncident({
      reporterName: reporterName.trim(),
      purok: selectedPurok,
      incidentType,
      severity,
      notes: notes.trim(),
      consentRa10173,
      syncedOffline: !isOnline,
    });
    setSubmittedSuccess(true);
    setNotes('');
    setConsentRa10173(false);
    setTimeout(() => setSubmittedSuccess(false), 5000);
  };

  const getHazardBadgeClass = (level: HazardLevel) => {
    switch (level) {
      case 'emergency':
        return 'bg-rose-600 text-white';
      case 'alert':
        return 'bg-amber-600 text-white';
      case 'advisory':
        return 'bg-sky-600 text-white';
      default:
        return 'bg-emerald-600 text-white';
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Metrics Row (Matching Lovable Prototype) */}
      <section className="grid grid-cols-2 gap-4 lg:col-span-2 md:grid-cols-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <p className="text-xs uppercase text-slate-500 font-mono">Rain intensity</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-slate-900 dark:text-white">
            {st1.rainfallCurrentMmHr}<span className="ml-1 text-sm text-slate-500 font-normal">mm/hr</span>
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <p className="text-xs uppercase text-slate-500 font-mono">Accumulated 24h</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-slate-900 dark:text-white">
            {st1.rainfallAccum3hMm}<span className="ml-1 text-sm text-slate-500 font-normal">mm</span>
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <p className="text-xs uppercase text-slate-500 font-mono">Water level</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-slate-900 dark:text-white">
            {(st1.filteredWaterLevelCm / 100).toFixed(2)}<span className="ml-1 text-sm text-slate-500 font-normal">m</span>
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <p className="text-xs uppercase text-slate-500 font-mono">Rise rate</p>
          <p className="mt-1 font-mono text-3xl font-semibold text-slate-900 dark:text-white">
            {(st1.rateOfRiseCmHr / 100).toFixed(2)}<span className="ml-1 text-sm text-slate-500 font-normal">m/hr</span>
          </p>
        </div>

        {/* Water Level Trend Chart Card */}
        <div className="col-span-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:col-span-4 shadow-sm">
          <div className="mb-2 flex justify-between text-xs text-slate-500 font-mono">
            <span>Water level trend · Node WL-01 (Sto. Niño creek)</span>
            <span>Packet OK · 1.2s latency</span>
          </div>
          <svg viewBox="0 0 300 100" className="h-32 w-full rounded bg-slate-50 dark:bg-slate-950/50" preserveAspectRatio="none">
            <line x1="0" x2="300" y1="35" y2="35" stroke="#f59e0b" strokeDasharray="4" />
            <polyline
              points="0,70 30,68 60,65 90,62 120,60 150,58 180,55 210,52 240,48 270,45 300,42"
              fill="none"
              stroke="#0284c7"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      </section>

      {/* Active Public Warnings Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase text-slate-500 tracking-wider font-mono">
            Active Authorized Public Warnings
          </h3>
        </div>

        {activeAlerts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-slate-500 text-sm">
            No active emergency alerts at this hour. Conditions are currently monitored.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {activeAlerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-3"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={`px-2.5 py-1 rounded text-xs font-bold uppercase tracking-wider ${getHazardBadgeClass(alert.hazardLevel)}`}>
                      {alert.hazardLevel}
                    </span>
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">{alert.title}</h4>
                  </div>
                  <div className="text-xs font-mono text-slate-500">
                    Issued: {alert.timestamp} · Expires: {alert.expiresAt}
                  </div>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {alert.summary}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-mono text-slate-500">
                  <div>Affected: {alert.affectedPuroks.join(', ')}</div>
                  <div>Authority: {alert.issuingAuthority}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Hazard Map & Evacuation Centers (Puroks 1-7 Hazard SVG Map) */}
      <section className="space-y-4" id="evacuation-centers">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <StoNinoHazardMap stations={stations} />
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Designated Evacuation Centers</h4>
            
            <div className="space-y-3 text-xs">
              <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-800/50 space-y-1">
                <div className="flex justify-between font-bold">
                  <span>1. Sto. Niño Elementary School</span>
                  <span className="text-emerald-600">OPEN</span>
                </div>
                <p className="text-slate-500">Main Evacuation Center (Classrooms 1-6)</p>
                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">Occupancy: 120 / 450 (26%)</div>
              </div>

              <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-800/50 space-y-1">
                <div className="flex justify-between font-bold">
                  <span>2. Sto. Niño Chapel</span>
                  <span className="text-amber-600">SECONDARY</span>
                </div>
                <p className="text-slate-500">High ground assembly & shelter</p>
                <div className="font-mono text-[11px] text-slate-600 dark:text-slate-400">Occupancy: 45 / 150 (30%)</div>
              </div>

              <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-800/50 space-y-1">
                <div className="flex justify-between font-bold">
                  <span>Sto. Niño Barangay Hall</span>
                  <span className="text-sky-600">HQ</span>
                </div>
                <p className="text-slate-500">BDRRMC Command Post & First Aid</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Incident & Rescue Requests + Resident Report Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Incident Requests Queue */}
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold uppercase text-slate-500 tracking-wider font-mono">
            My incident &amp; rescue requests
          </h3>
          <div className="space-y-3">
            {incidents.length === 0 ? (
              <div className="rounded border border-dashed border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-500 text-center">
                No incident reports submitted by your account yet. Use the form to report flooding or request rescue.
              </div>
            ) : (
              incidents.map((inc) => (
                <div key={inc.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 dark:border-slate-800 p-3 text-sm bg-slate-50 dark:bg-slate-800/40">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {inc.incidentType.replace('_', ' ')} · {inc.purok} <span className="font-mono text-xs text-slate-500">{inc.timestamp}</span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{inc.notes}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-xs uppercase font-mono ${
                    inc.status === 'verified' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {inc.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Resident Report Form (Mobile View style) */}
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold uppercase text-slate-500 tracking-wider font-mono">
            Resident report (mobile view)
          </h3>

          {formError && (
            <div className="rounded bg-rose-50 dark:bg-rose-950 p-3 text-xs text-rose-800 dark:text-rose-200 font-semibold">
              {formError}
            </div>
          )}

          {submittedSuccess && (
            <div className="rounded bg-emerald-50 dark:bg-emerald-950 p-3 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
              Report submitted successfully to BDRRMC!
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Your Name</label>
              <input
                type="text"
                required
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Full name..."
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Purok</label>
                <select
                  value={selectedPurok}
                  onChange={(e) => setSelectedPurok(e.target.value)}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs"
                >
                  <option value="Purok 1">Purok 1</option>
                  <option value="Purok 2">Purok 2</option>
                  <option value="Purok 3">Purok 3</option>
                  <option value="Purok 4">Purok 4</option>
                  <option value="Purok 5">Purok 5</option>
                  <option value="Purok 6">Purok 6</option>
                  <option value="Purok 7">Purok 7</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Incident Type</label>
                <select
                  value={incidentType}
                  onChange={(e) => setIncidentType(e.target.value as IncidentReport['incidentType'])}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs"
                >
                  <option value="rising_water">Rising water</option>
                  <option value="trapped_resident">Rescue request</option>
                  <option value="landslide_risk">Landslide</option>
                  <option value="blocked_drain">Flooded road</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Description</label>
              <textarea
                required
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe the situation..."
                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                required
                checked={consentRa10173}
                onChange={(e) => setConsentRa10173(e.target.checked)}
                className="rounded border-slate-300 text-sky-600"
              />
              <span>I agree to RA 10173 data privacy consent for emergency response.</span>
            </label>

            <button
              type="submit"
              className="w-full rounded-md bg-rose-600 hover:bg-rose-700 py-2 font-bold text-white text-xs uppercase tracking-wider transition"
            >
              Send report
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
