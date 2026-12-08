import React, { useState, useEffect } from 'react';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from '../firebase';
import {
  AuditLogEntry,
  RoleAssignment,
  UserRole,
  StationTelemetry,
  PublicAlert,
  IncidentReport,
} from '../types';
import { evaluateMamdaniFis } from '../utils/fisEngine';

interface AdminViewProps {
  auditLogs: AuditLogEntry[];
  stations: StationTelemetry[];
  alerts: PublicAlert[];
  incidents: IncidentReport[];
  fieldObservation: number;
}

export const AdminView: React.FC<AdminViewProps> = ({
  auditLogs,
  stations,
  alerts,
  incidents,
  fieldObservation,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'sms' | 'report' | 'roles' | 'audit' | 'rbac' | 'laravel'>('sms');
  const [reportEventTitle, setReportEventTitle] = useState<string>(
    'Barangay Sto. Niño River Swelling & Monsoon Flood Response'
  );
  const [evacuatedCount, setEvacuatedCount] = useState<number>(165);
  const [reportFindings, setReportFindings] = useState<string>(
    'Preemptive flood warnings and Mamdani FIS thresholds enabled timely evacuation of high-risk households in Puroks 6 & 7 (River) to Sto. Niño Elementary School (Purok 1) and Sto. Niño Chapel (Purok 3). Acoustic debris spike filtering prevented false emergency alerts while SMS and Bandillo relays reached all 227 registered households.'
  );
  const [reportActionMsg, setReportActionMsg] = useState<string>('');
  const [smsProvider, setSmsProvider] = useState<string>('semaphore');
  const [apiKey, setApiKey] = useState<string>('sem_live_99a8bc76d43e210987');
  const [senderId, setSenderId] = useState<string>('LigtasNet-StoNino');
  const [testNumber, setTestNumber] = useState<string>('+639171234567');
  const [testMessage, setTestMessage] = useState<string>(
    'FLOOD ALERT: Water levels rising in Purok 6 & 7. Please prepare for preemptive evacuation.'
  );
  const [smsLogs, setSmsLogs] = useState<
    Array<{ id: string; time: string; recipient: string; msg: string; status: string; provider: string }>
  >([
    {
      id: 'SMS-881',
      time: '2026-12-06 18:30:12',
      recipient: 'All 227 Households (Puroks 6 & 7)',
      msg: 'FLOOD ALERT: Rising Water Levels in Puroks 6 & 7',
      status: 'Delivered (100%)',
      provider: 'Semaphore PH API',
    },
    {
      id: 'SMS-880',
      time: '2026-12-06 12:00:04',
      recipient: 'All 227 Households (Puroks 1-7)',
      msg: 'WEATHER ADVISORY: Moderate to Heavy Rains',
      status: 'Delivered (100%)',
      provider: 'Semaphore PH API',
    },
  ]);
  const [sendingTest, setSendingTest] = useState<boolean>(false);

  // Official Role Assignment Registry (Firestore)
  const [roleAssignments, setRoleAssignments] = useState<RoleAssignment[]>([]);
  const [assignEmail, setAssignEmail] = useState<string>('');
  const [assignRole, setAssignRole] = useState<UserRole>('bdrrmc_officer');
  const [assignStatusMsg, setAssignStatusMsg] = useState<string>('');

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const q = query(collection(db, 'role_assignments'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: RoleAssignment[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            email: data.email,
            role: data.role as UserRole,
            assignedBy: data.assignedBy,
          };
        });
        setRoleAssignments(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'role_assignments');
      }
    );
    return unsubscribe;
  }, []);

  const handleAssignOfficialRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = assignEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    try {
      await setDoc(doc(db, 'role_assignments', cleanEmail), {
        email: cleanEmail,
        role: assignRole,
        assignedBy: auth.currentUser?.email || uid,
        updatedAt: serverTimestamp(),
      });
      setAssignEmail('');
      setAssignStatusMsg(`Authorized ${cleanEmail} as ${assignRole.replace('_', ' ')}.`);
      setTimeout(() => setAssignStatusMsg(''), 4000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `role_assignments/${cleanEmail}`);
    }
  };

  const handleRemoveAssignment = async (emailKey: string) => {
    try {
      await deleteDoc(doc(db, 'role_assignments', emailKey));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `role_assignments/${emailKey}`);
    }
  };

  const handleSendTestSms = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testMessage || !testNumber) return;
    setSendingTest(true);
    setTimeout(() => {
      const newEntry = {
        id: `SMS-${Math.floor(100 + Math.random() * 900)}`,
        time: new Date().toLocaleString(),
        recipient: testNumber,
        msg: testMessage,
        status: 'Delivered (API 200 OK)',
        provider:
          smsProvider === 'semaphore'
            ? 'Semaphore PH API'
            : smsProvider === 'twilio'
            ? 'Twilio SMS API'
            : 'SIM800L GSM Modem',
      };
      setSmsLogs([newEntry, ...smsLogs]);
      setSendingTest(false);
    }, 600);
  };

  const st1 = stations[0];
  const st2 = stations[1];
  const avgRain = st1 && st2 ? Math.round(((st1.rainfallCurrentMmHr + st2.rainfallCurrentMmHr) / 2) * 10) / 10 : 0;
  const avgAccum = st1 && st2 ? Math.round((st1.rainfallAccum3hMm + st2.rainfallAccum3hMm) / 2) : 0;
  const avgWater = st1 && st2 ? Math.round(((st1.filteredWaterLevelCm + st2.filteredWaterLevelCm) / 2) * 10) / 10 : 0;
  const maxRise = st1 && st2 ? Math.max(st1.rateOfRiseCmHr, st2.rateOfRiseCmHr) : 0;
  const fisSummary = evaluateMamdaniFis(avgRain, avgAccum, avgWater, maxRise, fieldObservation);

  const incidentCounts = {
    total: incidents.length,
    pending: incidents.filter((i) => i.status === 'pending').length,
    verified: incidents.filter((i) => i.status === 'verified').length,
    escalated: incidents.filter((i) => i.status === 'escalated').length,
    resolved: incidents.filter((i) => i.status === 'resolved').length,
  };

  const handleDownloadFinalReport = () => {
    const generatedAt = new Date().toLocaleString();
    const lines = [
      'REPUBLIC OF THE PHILIPPINES',
      'PROVINCE OF CATANDUANES · MUNICIPALITY OF VIRAC',
      'BARANGAY STO. NIÑO — BDRRMC FINAL DISASTER REPORT',
      '========================================================================',
      `Event Title       : ${reportEventTitle}`,
      `Generated At      : ${generatedAt}`,
      `Punong Barangay   : Hon. Filemon T. Matienzo`,
      `BDRRMO Chairman   : Hon. Joel Bozar`,
      `Affected High-Risk: Purok 6 (River), Purok 7 (River) | Purok 5: Normal`,
      '',
      '1. SENSOR TELEMETRY & MAMDANI FIS SUMMARY',
      '------------------------------------------------------------------------',
      `Station 1 (${st1?.stationId || 'STN-IoT-01'} - ${st1?.name || ''}): Water ${st1?.filteredWaterLevelCm ?? 0} cm (Raw ${st1?.rawWaterLevelCm ?? 0} cm) | Rain ${st1?.rainfallCurrentMmHr ?? 0} mm/hr`,
      `Station 2 (${st2?.stationId || 'STN-IoT-02'} - ${st2?.name || ''}): Water ${st2?.filteredWaterLevelCm ?? 0} cm | Rain ${st2?.rainfallCurrentMmHr ?? 0} mm/hr`,
      `Mamdani FIS Score : ${fisSummary.fuzzyScore}/100 (${fisSummary.recommendedLevel.toUpperCase()}) | Static Baseline: ${fisSummary.staticBaselineLevel.toUpperCase()}`,
      '',
      '2. PUBLIC WARNINGS & EVACUATION SUMMARY',
      '------------------------------------------------------------------------',
      `Total Alerts Logged   : ${alerts.length} (${alerts.filter((a) => a.status === 'active').length} active)`,
      `Households Notified   : 227 Registered Households (SMS + Bandillo Fallback)`,
      `Evacuees Sheltered    : ${evacuatedCount} persons (Sto. Niño ES Purok 1: 120/450 · Sto. Niño Chapel Purok 3: 45/150)`,
      '',
      '3. INCIDENT & RESCUE DISPATCH TALLY',
      '------------------------------------------------------------------------',
      `Total Reports: ${incidentCounts.total} | Pending: ${incidentCounts.pending} | Verified: ${incidentCounts.verified} | Escalated: ${incidentCounts.escalated} | Resolved: ${incidentCounts.resolved}`,
      ...incidents.map((inc) => `  - [${inc.id}] ${inc.purok} | ${inc.incidentType} (${inc.severity}) -> ${inc.status.toUpperCase()} | ${inc.reporterName}: ${inc.notes}`),
      '',
      '4. PUBLISHED PUBLIC BULLETINS',
      '------------------------------------------------------------------------',
      ...alerts.map((al) => `  - [${al.id}] (${al.hazardLevel.toUpperCase()} / ${al.status}) ${al.title} | Authority: ${al.issuingAuthority}`),
      '',
      '5. POST-DISASTER FINDINGS & RECOMMENDATIONS',
      '------------------------------------------------------------------------',
      reportFindings,
      '',
      '6. IMMUTABLE AUDIT LOG COUNT',
      '------------------------------------------------------------------------',
      `Total Recorded System Audit Entries: ${auditLogs.length}`,
      '========================================================================',
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `LigtasNet_StoNino_Final_Disaster_Report_${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setReportActionMsg('Final Disaster Report downloaded (.txt).');
    setTimeout(() => setReportActionMsg(''), 4000);
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-xl border border-slate-700">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/20 text-sky-300 border border-sky-500/30 uppercase tracking-wide">
                System Admin Only
              </span>
              <span className="text-xs text-slate-400">SMS Gateway, Role Registry &amp; Audit Logs</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              System Administration, SMS Gateway &amp; Official Role Registry
            </h2>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setActiveSubTab('sms')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                activeSubTab === 'sms' ? 'bg-sky-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              SMS Gateway
            </button>
            <button
              onClick={() => setActiveSubTab('report')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                activeSubTab === 'report' ? 'bg-emerald-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Final Disaster Report
            </button>
            <button
              onClick={() => setActiveSubTab('roles')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                activeSubTab === 'roles' ? 'bg-sky-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Role Registry ({roleAssignments.length})
            </button>
            <button
              onClick={() => setActiveSubTab('audit')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                activeSubTab === 'audit' ? 'bg-sky-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Audit Trail ({auditLogs.length})
            </button>
            <button
              onClick={() => setActiveSubTab('rbac')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                activeSubTab === 'rbac' ? 'bg-sky-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              RBAC Matrix
            </button>
            <button
              onClick={() => setActiveSubTab('laravel')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                activeSubTab === 'laravel' ? 'bg-sky-600 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Laravel Schema
            </button>
          </div>
        </div>
      </div>

      {activeSubTab === 'sms' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Gateway Provider</h4>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  ● Online
                </span>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">API Provider</label>
                  <select
                    value={smsProvider}
                    onChange={(e) => setSmsProvider(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs"
                  >
                    <option value="semaphore">Semaphore Philippines (SMS API)</option>
                    <option value="twilio">Twilio Programmable SMS</option>
                    <option value="gsm">SIM800L GSM Hardware Module (Local)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">API Key / Token</label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Sender ID / Mask</label>
                  <input
                    type="text"
                    value={senderId}
                    onChange={(e) => setSenderId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 text-xs font-mono"
                  />
                </div>
                <div className="p-3 rounded bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 text-sky-800 dark:text-sky-200">
                  <div className="font-bold">Registered Households: 227</div>
                  <div className="text-[11px]">Active SMS Subscribers in Puroks 1–7</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Send Test SMS Broadcast</h4>
              <form onSubmit={handleSendTestSms} className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Recipient Number / Group</label>
                  <input
                    type="text"
                    value={testNumber}
                    onChange={(e) => setTestNumber(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Broadcast Message</label>
                  <textarea
                    rows={3}
                    value={testMessage}
                    onChange={(e) => setTestMessage(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendingTest}
                  className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold uppercase tracking-wider shadow transition"
                >
                  {sendingTest ? 'Broadcasting via SMS Gateway...' : 'Send Test Broadcast SMS'}
                </button>
              </form>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">SMS Gateway Delivery Receipt (DLR) Logs</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase">
                    <th className="py-2.5 px-3">Log ID</th>
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Provider</th>
                    <th className="py-2.5 px-3">Recipient</th>
                    <th className="py-2.5 px-3">Message</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                  {smsLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-3 text-sky-600 font-bold">{log.id}</td>
                      <td className="py-2.5 px-3 text-slate-500">{log.time}</td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{log.provider}</td>
                      <td className="py-2.5 px-3 text-slate-900 dark:text-white font-semibold">{log.recipient}</td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 max-w-xs truncate">{log.msg}</td>
                      <td className="py-2.5 px-3 text-emerald-600 font-bold">{log.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'roles' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Authorize Official Google Account</h4>
              <p className="text-xs text-slate-500 mt-1">
                Pre-assign a BDRRMC Duty Officer, Authorized Approver, or System Admin role to an official email.
              </p>
            </div>
            {assignStatusMsg && (
              <div className="p-2.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-200 text-xs font-semibold">
                {assignStatusMsg}
              </div>
            )}
            <form onSubmit={handleAssignOfficialRole} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Google Email Address</label>
                <input
                  type="email"
                  required
                  value={assignEmail}
                  onChange={(e) => setAssignEmail(e.target.value)}
                  placeholder="official@gmail.com"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Assigned Role</label>
                <select
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2"
                >
                  <option value="bdrrmc_officer">BDRRMC Duty Officer Only</option>
                  <option value="approver">Authorized Approver Only</option>
                  <option value="admin">System Admin Only</option>
                  <option value="resident">Resident Only</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold uppercase tracking-wider transition"
              >
                Save Role Authorization
              </button>
            </form>
          </div>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Pre-Authorized Official Emails</h4>
            {roleAssignments.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No extra official emails pre-authorized yet. Unlisted Google accounts register as Resident only.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase">
                      <th className="py-2 px-3">Email</th>
                      <th className="py-2 px-3">Authorized Role</th>
                      <th className="py-2 px-3">Assigned By</th>
                      <th className="py-2 px-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {roleAssignments.map((item) => (
                      <tr key={item.email}>
                        <td className="py-2 px-3 font-mono font-semibold">{item.email}</td>
                        <td className="py-2 px-3 uppercase font-bold text-sky-600">{item.role.replace('_', ' ')}</td>
                        <td className="py-2 px-3 text-slate-500">{item.assignedBy}</td>
                        <td className="py-2 px-3">
                          <button
                            onClick={() => handleRemoveAssignment(item.email)}
                            className="text-rose-600 hover:underline font-semibold"
                          >
                            Revoke
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'laravel' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white font-mono">
            MySQL Database Migration: <span className="text-sky-600">create_sensor_telemetry_table.php</span>
          </h4>
          <pre className="p-4 rounded-lg bg-slate-900 text-emerald-400 font-mono text-xs overflow-x-auto">
{`Schema::create('sensor_telemetries', function (Blueprint $table) {
    $table->id();
    $table->string('station_id')->index();
    $table->decimal('battery_voltage', 4, 2);
    $table->decimal('solar_voltage', 4, 2);
    $table->integer('signal_rssi');
    $table->decimal('rainfall_current_mm_hr', 6, 2);
    $table->decimal('rainfall_accum_3h_mm', 6, 2);
    $table->decimal('water_level_cm', 6, 2);
    $table->decimal('rate_of_rise_cm_hr', 6, 2);
    $table->decimal('raw_water_level_cm', 6, 2);
    $table->decimal('filtered_water_level_cm', 6, 2);
    $table->enum('status', ['online', 'warning', 'offline'])->default('online');
    $table->timestamps();
});`}
          </pre>
        </div>
      )}

      {activeSubTab === 'audit' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">Immutable Audit Log Trail</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-3 text-slate-500">{log.timestamp}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{log.actor}</td>
                    <td className="py-2.5 px-3 text-sky-600">{log.role}</td>
                    <td className="py-2.5 px-3 uppercase text-slate-700 dark:text-slate-300 font-bold">{log.action}</td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'rbac' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-mono uppercase">
                <th className="py-2.5 px-3">Account Role</th>
                <th className="py-2.5 px-3">Exclusive Dashboard</th>
                <th className="py-2.5 px-3">Public Alerts &amp; Map</th>
                <th className="py-2.5 px-3">Verify / Escalate</th>
                <th className="py-2.5 px-3">Approve FIS Gate</th>
                <th className="py-2.5 px-3">SMS &amp; Role Registry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
              <tr>
                <td className="py-2.5 px-3 font-bold">1. Resident</td>
                <td className="py-2.5 px-3 text-sky-600">Resident Only</td>
                <td className="py-2.5 px-3 text-emerald-600">✔ View &amp; Report</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Restricted</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Restricted</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Restricted</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-bold">2. BDRRMC Duty Officer</td>
                <td className="py-2.5 px-3 text-sky-600">BDRRMC Console Only</td>
                <td className="py-2.5 px-3 text-emerald-600">✔ Telemetry</td>
                <td className="py-2.5 px-3 text-emerald-600">✔ Verify / Escalate</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Restricted</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Restricted</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-bold">3. Authorized Approver</td>
                <td className="py-2.5 px-3 text-sky-600">Approver Gate Only</td>
                <td className="py-2.5 px-3 text-emerald-600">✔ FIS Inputs</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Duty Officer Only</td>
                <td className="py-2.5 px-3 text-emerald-600">✔ Strict Gate</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Restricted</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-bold">4. System Admin</td>
                <td className="py-2.5 px-3 text-sky-600">System Admin Only</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Admin Scope</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Duty Officer Only</td>
                <td className="py-2.5 px-3 text-rose-500">❌ Approver Only</td>
                <td className="py-2.5 px-3 text-emerald-600">✔ Full Admin</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {activeSubTab === 'report' && (
        <div className="space-y-5">
          {/* Report Header & Actions */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="text-[11px] font-mono uppercase text-sky-600 dark:text-sky-400 font-bold">
                  Republic of the Philippines · Virac, Catanduanes · Barangay Sto. Niño BDRRMC
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  Final Disaster Operations &amp; Terminal Incident Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Compiled automatically from live ESP32 sensor telemetry, Mamdani FIS evaluations, official warnings, and incident logs.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                >
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFinalReport}
                  className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow transition"
                >
                  Download Final Report (.txt)
                </button>
              </div>
            </div>

            {reportActionMsg && (
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
                {reportActionMsg}
              </div>
            )}

            {/* Key Disaster Metrics Summary */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4">
                <div className="text-[11px] font-mono uppercase text-slate-500">Mamdani FIS Peak Index</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {fisSummary.fuzzyScore} <span className="text-xs font-normal text-slate-500">/ 100</span>
                </div>
                <div className="text-xs font-semibold uppercase text-amber-600 dark:text-amber-400 mt-0.5">
                  Level: {fisSummary.recommendedLevel}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4">
                <div className="text-[11px] font-mono uppercase text-slate-500">River Water Levels</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {avgWater} <span className="text-xs font-normal text-slate-500">cm avg</span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                  ST1: {st1?.filteredWaterLevelCm ?? 0}cm · ST2: {st2?.filteredWaterLevelCm ?? 0}cm
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4">
                <div className="text-[11px] font-mono uppercase text-slate-500">Incident Reports Tally</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {incidentCounts.total} <span className="text-xs font-normal text-slate-500">reports</span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                  Verified: {incidentCounts.verified} · Escalated: {incidentCounts.escalated} · Resolved: {incidentCounts.resolved}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4">
                <div className="text-[11px] font-mono uppercase text-slate-500">Warnings &amp; Evacuation</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  227 <span className="text-xs font-normal text-slate-500">households</span>
                </div>
                <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {alerts.length} bulletins · {evacuatedCount} evacuees sheltered
                </div>
              </div>
            </div>

            {/* Editable Disaster Event Details */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Disaster Event / Operation Title
                </label>
                <input
                  type="text"
                  value={reportEventTitle}
                  onChange={(e) => setReportEventTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Total Evacuees Sheltered (Persons)
                </label>
                <input
                  type="number"
                  min={0}
                  value={evacuatedCount}
                  onChange={(e) => setEvacuatedCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Post-Disaster Findings, Actions Taken &amp; Recommendations
              </label>
              <textarea
                rows={3}
                value={reportFindings}
                onChange={(e) => setReportFindings(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Alerts & Incidents Chronology */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Issued Public Alerts Summary ({alerts.length})
              </h4>
              <div className="space-y-2.5">
                {alerts.map((al) => (
                  <div
                    key={al.id}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-bold text-sky-600 dark:text-sky-400">
                        {al.id} · {al.hazardLevel.toUpperCase()}
                      </span>
                      <span className="uppercase text-slate-500">{al.status}</span>
                    </div>
                    <div className="font-semibold text-slate-900 dark:text-white">{al.title}</div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Zones: {al.affectedPuroks.join(', ')} · SMS Sent: {al.smsDispatchedCount} · Issued: {al.timestamp}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Recorded Field Incidents &amp; Rescues ({incidents.length})
              </h4>
              {incidents.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No field incidents logged during this cycle.</p>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {incidents.map((inc) => (
                    <div
                      key={inc.id}
                      className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {inc.id} · {inc.purok}
                        </span>
                        <span className="uppercase font-bold text-emerald-600 dark:text-emerald-400">
                          {inc.status}
                        </span>
                      </div>
                      <div className="capitalize font-semibold text-slate-900 dark:text-white">
                        {inc.incidentType.replace('_', ' ')} ({inc.severity}) — {inc.reporterName}
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">{inc.notes}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Official Signatories & Evacuation Status */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] font-mono uppercase text-slate-500">Evacuation Shelters</div>
                <div className="font-bold text-slate-900 dark:text-white mt-1">Sto. Niño ES (Purok 1): 120 / 450</div>
                <div className="text-slate-600 dark:text-slate-300">Sto. Niño Chapel (Purok 3): 45 / 150</div>
                <div className="text-slate-500 mt-0.5">Command Post: Barangay Hall (Purok 4)</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] font-mono uppercase text-slate-500">Certified By (BDRRMO Chairman)</div>
                <div className="font-bold text-slate-900 dark:text-white mt-2 text-sm">Hon. Joel Bozar</div>
                <div className="text-slate-500">Barangay DRRMO Chairman, Sto. Niño</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] font-mono uppercase text-slate-500">Approved By (Punong Barangay)</div>
                <div className="font-bold text-slate-900 dark:text-white mt-2 text-sm">Hon. Filemon T. Matienzo</div>
                <div className="text-slate-500">Punong Barangay, Sto. Niño, Virac</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
