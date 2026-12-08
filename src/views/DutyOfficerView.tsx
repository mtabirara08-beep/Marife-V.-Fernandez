import React, { useState } from 'react';
import { StationTelemetry, IncidentReport } from '../types';

interface DutyOfficerViewProps {
  stations: StationTelemetry[];
  incidents: IncidentReport[];
  onUpdateIncidentStatus: (id: string, status: IncidentReport['status']) => void;
}

export const DutyOfficerView: React.FC<DutyOfficerViewProps> = ({
  stations,
  incidents,
  onUpdateIncidentStatus,
}) => {
  const [activeTab, setActiveTab] = useState<'stations' | 'incidents' | 'fallback'>('stations');
  const [fallbackMessage, setFallbackMessage] = useState<string>('');
  const [broadcastTarget, setBroadcastTarget] = useState<string>('Puroks 6 & 7 (Bandillo & Megaphone Relay)');
  const [fallbackHistory, setFallbackHistory] = useState<Array<{ id: string; time: string; target: string; msg: string; status: string }>>([
    {
      id: 'FB-101',
      time: '2026-12-06 17:15',
      target: 'Puroks 6 & 7 (Bandillo & Megaphone Relay)',
      msg: 'GSM gateway intermittent. Purok Leader relay activated. Residents instructed to stay alert.',
      status: 'Dispatched via PA & Runner',
    }
  ]);

  const [fallbackSuccess, setFallbackSuccess] = useState<boolean>(false);

  const handleSendFallback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fallbackMessage) return;
    const newEntry = {
      id: `FB-${Date.now().toString().slice(-3)}`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      target: broadcastTarget,
      msg: fallbackMessage,
      status: 'Manual Relay Dispatched',
    };
    setFallbackHistory([newEntry, ...fallbackHistory]);
    setFallbackMessage('');
    setFallbackSuccess(true);
    setTimeout(() => setFallbackSuccess(false), 4000);
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-sky-950 text-white rounded-2xl p-5 sm:p-6 shadow-xl border border-slate-700">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase tracking-wide">
                BDRRMC Duty Officer Only
              </span>
              <span className="text-xs text-slate-400">BDRRMC Command Center</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-1">
              IoT Sensor Telemetry &amp; Incident Verification Queue
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Monitoring 2 autonomous solar-powered ESP32 monitoring stations equipped with ultrasonic water-level sensors and tipping-bucket rain gauges.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('stations')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition ${
                activeTab === 'stations' ? 'bg-sky-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              IoT Telemetry (2)
            </button>
            <button
              onClick={() => setActiveTab('incidents')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition ${
                activeTab === 'incidents' ? 'bg-sky-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Incidents ({incidents.length})
            </button>
            <button
              onClick={() => setActiveTab('fallback')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition ${
                activeTab === 'fallback' ? 'bg-sky-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Manual Fallback
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'stations' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Field Monitoring Stations Telemetry (Raw vs Filtered & Signal Quality)
            </h3>
            <span className="text-xs text-slate-500 font-mono">ESP32 + GSM/LTE + Solar LiFePO4</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {stations.map((st) => (
              <div
                key={st.stationId}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-mono text-sky-600 dark:text-sky-400">{st.stationId}</span>
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">{st.name}</h4>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> {st.status}
                  </span>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400">{st.location}</p>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-2">
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700/60">
                    <div className="text-[11px] text-slate-500 uppercase font-mono">Filtered Water</div>
                    <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                      {st.filteredWaterLevelCm} <span className="text-xs font-normal text-slate-500">cm</span>
                    </div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700/60">
                    <div className="text-[11px] text-slate-500 uppercase font-mono">Raw Water (Spike)</div>
                    <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                      {st.rawWaterLevelCm || st.filteredWaterLevelCm} <span className="text-xs font-normal text-slate-500">cm</span>
                    </div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700/60">
                    <div className="text-[11px] text-slate-500 uppercase font-mono">Rainfall Rate</div>
                    <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                      {st.rainfallCurrentMmHr} <span className="text-xs font-normal text-slate-500">mm/hr</span>
                    </div>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg border border-slate-200 dark:border-slate-700/60">
                    <div className="text-[11px] text-slate-500 uppercase font-mono">Rate of Rise</div>
                    <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                      {st.rateOfRiseCmHr} <span className="text-xs font-normal text-slate-500">cm/hr</span>
                    </div>
                  </div>
                </div>

                {/* Diagnostics Ribbon */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-100 dark:bg-slate-800 p-3 rounded-lg font-mono">
                  <div>
                    <span className="text-slate-500 block">Battery / Solar:</span>
                    <strong className="text-slate-900 dark:text-white">{st.batteryV}V / {st.solarV}V</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">RSSI Signal:</span>
                    <strong className="text-slate-900 dark:text-white">{st.signalRssi} dBm</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Uptime / MAE:</span>
                    <strong className="text-slate-900 dark:text-white">{st.uptimePct}% / {st.maeCm}cm</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Packet Success:</span>
                    <strong className="text-slate-900 dark:text-white">{st.packetSuccessPct}%</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Hourly Telemetry Log Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Hourly Rainfall & Water-Level Monitoring Log (Tabular Numerals)
            </h4>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Station ID</th>
                    <th className="py-3 px-4">Rainfall (mm/hr)</th>
                    <th className="py-3 px-4">3-Hr Accum (mm)</th>
                    <th className="py-3 px-4">Water Level (cm)</th>
                    <th className="py-3 px-4">Rate of Rise</th>
                    <th className="py-3 px-4">Filter Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  <tr>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">2026-12-06 19:00</td>
                    <td className="py-3 px-4 text-sky-600 font-semibold">STN-IoT-01</td>
                    <td className="py-3 px-4 tabular-nums">12.4</td>
                    <td className="py-3 px-4 tabular-nums">48.0</td>
                    <td className="py-3 px-4 tabular-nums font-bold">142.5</td>
                    <td className="py-3 px-4 tabular-nums">+18.2</td>
                    <td className="py-3 px-4 text-emerald-600">Nominal (Spike Filtered)</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">2026-12-06 18:00</td>
                    <td className="py-3 px-4 text-sky-600 font-semibold">STN-IoT-01</td>
                    <td className="py-3 px-4 tabular-nums">10.1</td>
                    <td className="py-3 px-4 tabular-nums">41.2</td>
                    <td className="py-3 px-4 tabular-nums font-bold">124.0</td>
                    <td className="py-3 px-4 tabular-nums">+14.0</td>
                    <td className="py-3 px-4 text-emerald-600">Nominal</td>
                  </tr>
                  <tr>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">2026-12-06 19:00</td>
                    <td className="py-3 px-4 text-sky-600 font-semibold">STN-IoT-02</td>
                    <td className="py-3 px-4 tabular-nums">14.1</td>
                    <td className="py-3 px-4 tabular-nums">52.0</td>
                    <td className="py-3 px-4 tabular-nums font-bold">138.0</td>
                    <td className="py-3 px-4 tabular-nums">+16.5</td>
                    <td className="py-3 px-4 text-emerald-600">Nominal</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'incidents' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Crowdsourced Incident & Rescue Verification Queue
            </h3>
            <span className="text-xs text-slate-500 font-mono">Actions: Verify, Merge Duplicate, Escalate, Resolve</span>
          </div>

          <div className="space-y-4">
            {incidents.map((inc) => (
              <div
                key={inc.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="space-y-2 max-w-2xl">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-sky-600 dark:text-sky-400 font-bold">{inc.id}</span>
                    <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {inc.purok}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded text-xs font-bold uppercase tracking-wider ${
                      inc.severity === 'critical' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' :
                      inc.severity === 'moderate' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                      'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                    }`}>
                      {inc.severity} Severity
                    </span>
                    <span className="text-xs text-slate-400">{inc.timestamp}</span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white capitalize">
                    {inc.incidentType.replace('_', ' ')} — Reported by {inc.reporterName}
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{inc.notes}</p>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-2 shrink-0">
                  <div className="text-xs font-mono mb-1 sm:mb-0 sm:mr-2">
                    Status: <strong className="uppercase text-sky-600">{inc.status}</strong>
                  </div>
                  <button
                    onClick={() => onUpdateIncidentStatus(inc.id, 'verified')}
                    className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 transition"
                  >
                    Verify
                  </button>
                  <button
                    onClick={() => onUpdateIncidentStatus(inc.id, 'escalated')}
                    className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 transition"
                  >
                    Escalate Rescue
                  </button>
                  <button
                    onClick={() => onUpdateIncidentStatus(inc.id, 'resolved')}
                    className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-medium hover:bg-slate-300 transition"
                  >
                    Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'fallback' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Manual Fallback Logger (Cellular / SMS Gateway Outage Protocol)
            </h3>
            <span className="text-xs text-slate-500 font-mono">Purok Leader Relay & Barangay Bandillo / PA</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
              <h4 className="text-base font-bold text-slate-900 dark:text-white">Dispatch Manual Broadcast</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                When SMS gateway or cellular towers fail in Virac, use this manual fallback to log PA megaphone announcements and Purok Leader runners.
              </p>

              {fallbackSuccess && (
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
                  Manual Fallback Broadcast logged and dispatched to Purok leaders!
                </div>
              )}

              <form onSubmit={handleSendFallback} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Broadcast Target / Method
                  </label>
                  <select
                    value={broadcastTarget}
                    onChange={(e) => setBroadcastTarget(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="Puroks 6 & 7 (Bandillo & Megaphone Relay)">Puroks 6 & 7 (Bandillo & Megaphone Relay)</option>
                    <option value="All Puroks 1-7 (Barangay PA System)">All Puroks 1-7 (Barangay PA System)</option>
                    <option value="Purok Leaders Direct Radio">Purok Leaders Direct Radio (VHF)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Announcement Message / Script
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={fallbackMessage}
                    onChange={(e) => setFallbackMessage(e.target.value)}
                    placeholder="Enter manual announcement read by Purok leader or PA system..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs shadow transition"
                >
                  Log & Broadcast Manual Fallback
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
              <h4 className="text-base font-bold text-slate-900 dark:text-white">Fallback Dispatch History</h4>
              
              <div className="space-y-3">
                {fallbackHistory.map((item) => (
                  <div key={item.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                    <div className="flex items-center justify-between font-mono text-slate-500">
                      <span>{item.id} · {item.time}</span>
                      <span className="text-emerald-600 font-semibold">{item.status}</span>
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white">{item.target}</div>
                    <p className="text-slate-600 dark:text-slate-300">{item.msg}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
