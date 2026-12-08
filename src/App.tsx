/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, OperationType, handleFirestoreError } from './firebase';
import {
  ScenarioPreset,
  StationTelemetry,
  IncidentReport,
  PublicAlert,
  AuditLogEntry,
  UserProfile,
} from './types';
import {
  INITIAL_STATIONS,
  INITIAL_ALERTS,
  SCENARIO_PRESETS_CONFIG,
  ROLE_CLASSIFICATIONS,
} from './data/mockData';
import { AuthPortal } from './components/AuthPortal';
import { Navbar } from './components/Navbar';
import { ScenarioSimulator } from './components/ScenarioSimulator';
import { SensorCalibrationModal } from './components/SensorCalibrationModal';
import { ResidentView } from './views/ResidentView';
import { DutyOfficerView } from './views/DutyOfficerView';
import { ApproverView } from './views/ApproverView';
import { AdminView } from './views/AdminView';

const OFFLINE_QUEUE_KEY = 'ligtasnet_offline_incidents';

export default function App() {
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [currentPreset, setCurrentPreset] = useState<ScenarioPreset>('persistent_rain');
  const [isLiveSensorActive, setIsLiveSensorActive] = useState<boolean>(true);
  const [isSensorModalOpen, setIsSensorModalOpen] = useState<boolean>(false);

  const [stations, setStations] = useState<StationTelemetry[]>(INITIAL_STATIONS);
  const [fieldObservation, setFieldObservation] = useState<number>(45);
  const [alerts, setAlerts] = useState<PublicAlert[]>(INITIAL_ALERTS);
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Sync dark mode class with documentElement
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
        if (userSnap.exists()) {
          const data = userSnap.data();
          setUserProfile({
            uid: data.uid,
            name: data.name,
            email: data.email,
            role: data.role,
            purok: data.purok,
            badgeNumber: data.badgeNumber,
            photoURL: data.photoURL || fbUser.photoURL || undefined,
          });
        } else {
          setUserProfile(null);
        }
      } catch (err) {
        console.error('Failed to load user profile:', err);
        setUserProfile(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Live telemetry interval ticker simulating ESP32 MQTT / LoRa packets
  useEffect(() => {
    if (!isLiveSensorActive) return;
    const interval = setInterval(() => {
      setStations((prev) =>
        prev.map((st) => {
          const waterDrift = (Math.random() - 0.48) * 0.8;
          const rainDrift = (Math.random() - 0.5) * 0.5;
          const newWater = Math.round(Math.max(30, st.filteredWaterLevelCm + waterDrift) * 10) / 10;
          const newRain = Math.round(Math.max(0, st.rainfallCurrentMmHr + rainDrift) * 10) / 10;
          const rssiDrift = Math.floor((Math.random() - 0.5) * 4);
          return {
            ...st,
            waterLevelCm: newWater,
            filteredWaterLevelCm: newWater,
            rainfallCurrentMmHr: newRain,
            signalRssi: Math.min(-65, Math.max(-85, st.signalRssi + rssiDrift)),
            lastUpdated: 'Just now (Live Packet)',
          };
        })
      );
    }, 3000);
    return () => clearInterval(interval);
  }, [isLiveSensorActive]);

  const uid = userProfile?.uid;
  const userRole = userProfile?.role;

  // Subscribe to Firestore alerts when authenticated
  useEffect(() => {
    if (!authReady || !uid) return;
    const alertsQuery = query(
      collection(db, 'alerts'),
      where('status', 'in', ['active', 'superseded', 'expired']),
      limit(25)
    );
    const unsubscribe = onSnapshot(
      alertsQuery,
      (snapshot) => {
        if (snapshot.empty) {
          setAlerts(INITIAL_ALERTS);
          return;
        }
        const loaded: PublicAlert[] = snapshot.docs.map((d) => {
          const data = d.data();
          const created = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
          return {
            id: data.id,
            hazardLevel: data.hazardLevel,
            title: data.title,
            summary: data.summary,
            affectedPuroks: data.affectedPuroks || [],
            issuingAuthority: data.issuingAuthority,
            timestamp: created.toLocaleString([], {
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            }),
            expiresAt: data.expiresAt,
            status: data.status,
            smsDispatchedCount: data.smsDispatchedCount || 0,
            manualFallbackActive: Boolean(data.manualFallbackActive),
          };
        });
        setAlerts(loaded.sort((a, b) => (a.status === 'active' ? -1 : b.status === 'active' ? 1 : 0)));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'alerts');
      }
    );
    return unsubscribe;
  }, [authReady, uid]);

  // Subscribe to Firestore incidents scoped strictly by role
  useEffect(() => {
    if (!authReady || !uid || !userRole) return;
    const incidentsQuery =
      userRole === 'resident'
        ? query(collection(db, 'incidents'), where('authorUid', '==', uid), limit(50))
        : query(collection(db, 'incidents'), limit(50));

    const unsubscribe = onSnapshot(
      incidentsQuery,
      (snapshot) => {
        const loaded: IncidentReport[] = snapshot.docs.map((d) => {
          const data = d.data();
          const created = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
          return {
            id: data.id,
            reporterName: data.reporterName,
            purok: data.purok,
            incidentType: data.incidentType,
            severity: data.severity,
            notes: data.notes,
            consentRa10173: Boolean(data.consentRa10173),
            status: data.status,
            timestamp: created.toLocaleString([], {
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            }),
            syncedOffline: Boolean(data.syncedOffline),
          };
        });
        setIncidents(loaded);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'incidents');
      }
    );
    return unsubscribe;
  }, [authReady, uid, userRole]);

  // Subscribe to Firestore audit logs
  useEffect(() => {
    if (!authReady || !uid || !userRole) return;
    const logsQuery =
      userRole === 'admin'
        ? query(collection(db, 'audit_logs'), limit(50))
        : query(collection(db, 'audit_logs'), where('actorUid', '==', uid), limit(25));

    const unsubscribe = onSnapshot(
      logsQuery,
      (snapshot) => {
        const loaded: AuditLogEntry[] = snapshot.docs.map((d) => {
          const data = d.data();
          const created = data.createdAt?.toDate ? data.createdAt.toDate() : new Date();
          return {
            id: data.id,
            timestamp: created.toLocaleString(),
            actor: data.actor,
            role: data.role,
            action: data.action,
            details: data.details,
            category: data.category,
          };
        });
        setAuditLogs(loaded);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'audit_logs');
      }
    );
    return unsubscribe;
  }, [authReady, uid, userRole]);

  const appendAuditLog = useCallback(
    async (action: string, details: string, category: AuditLogEntry['category']) => {
      if (!userProfile?.uid) return;
      const logId = `AUD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      try {
        await setDoc(doc(db, 'audit_logs', logId), {
          id: logId,
          actorUid: userProfile.uid,
          actor: userProfile.name.slice(0, 120),
          role: ROLE_CLASSIFICATIONS[userProfile.role].accountLabel.slice(0, 80),
          action: action.slice(0, 80),
          details: details.slice(0, 500),
          category,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `audit_logs/${logId}`);
      }
    },
    [userProfile]
  );

  // Sync queued offline incidents when coming back online
  useEffect(() => {
    if (!isOnline || !userProfile?.uid) return;
    const rawQueue = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!rawQueue) return;
    try {
      const queued: Array<Omit<IncidentReport, 'id' | 'timestamp' | 'status'>> = JSON.parse(rawQueue);
      if (!Array.isArray(queued) || queued.length === 0) return;
      localStorage.removeItem(OFFLINE_QUEUE_KEY);

      queued.forEach(async (item) => {
        const incId = `INC-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
        try {
          await setDoc(doc(db, 'incidents', incId), {
            id: incId,
            authorUid: userProfile.uid,
            reporterName: item.reporterName.slice(0, 120),
            purok: item.purok.slice(0, 40),
            incidentType: item.incidentType,
            severity: item.severity,
            notes: item.notes.slice(0, 500),
            consentRa10173: Boolean(item.consentRa10173),
            status: 'pending',
            syncedOffline: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `incidents/${incId}`);
        }
      });
    } catch {
      localStorage.removeItem(OFFLINE_QUEUE_KEY);
    }
  }, [isOnline, userProfile?.uid]);

  const handleLogout = async () => {
    await appendAuditLog('USER_LOGOUT', 'User signed out of Google session.', 'auth');
    await signOut(auth);
    setUserProfile(null);
  };

  const handleSelectPreset = (presetKey: ScenarioPreset) => {
    setCurrentPreset(presetKey);
    const presetConfig = SCENARIO_PRESETS_CONFIG[presetKey];
    setFieldObservation(presetConfig.fieldObservation);

    setStations((prev) =>
      prev.map((st, idx) => {
        const pData = presetConfig.stations[idx] || {};
        return {
          ...st,
          ...pData,
          lastUpdated: 'Just now',
        };
      })
    );

    appendAuditLog(
      'SCENARIO_LOADED',
      `Loaded scenario preset: "${presetConfig.name}"`,
      'sensor'
    );
  };

  const handleSubmitIncident = async (
    newInc: Omit<IncidentReport, 'id' | 'timestamp' | 'status'>
  ) => {
    if (!userProfile?.uid) return;
    if (!isOnline) {
      const existingRaw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const queue = existingRaw ? JSON.parse(existingRaw) : [];
      queue.push({ ...newInc, syncedOffline: true });
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));

      const localInc: IncidentReport = {
        ...newInc,
        id: `INC-OFFLINE-${Math.floor(100 + Math.random() * 900)}`,
        timestamp: 'Queued Offline',
        status: 'pending',
        syncedOffline: true,
      };
      setIncidents((prev) => [localInc, ...prev]);
      return;
    }

    const incId = `INC-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    try {
      await setDoc(doc(db, 'incidents', incId), {
        id: incId,
        authorUid: userProfile.uid,
        reporterName: newInc.reporterName.slice(0, 120),
        purok: newInc.purok.slice(0, 40),
        incidentType: newInc.incidentType,
        severity: newInc.severity,
        notes: newInc.notes.slice(0, 500),
        consentRa10173: Boolean(newInc.consentRa10173),
        status: 'pending',
        syncedOffline: Boolean(newInc.syncedOffline),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await appendAuditLog(
        'INCIDENT_SUBMITTED',
        `Reported ${newInc.incidentType} in ${newInc.purok} (${newInc.severity} severity).`,
        'incident'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `incidents/${incId}`);
    }
  };

  const handleUpdateIncidentStatus = async (id: string, status: IncidentReport['status']) => {
    try {
      await updateDoc(doc(db, 'incidents', id), {
        status,
        updatedAt: serverTimestamp(),
      });
      await appendAuditLog(
        'INCIDENT_STATUS_UPDATED',
        `Updated incident ${id} status to: ${status.toUpperCase()}`,
        'incident'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `incidents/${id}`);
    }
  };

  const handlePublishAlert = async (newAlertData: Omit<PublicAlert, 'id' | 'timestamp'>) => {
    if (!userProfile?.uid) return;
    const alertId = `ALT-2026-${Date.now().toString().slice(-5)}`;
    try {
      // Supersede any active Firestore alerts
      for (const existing of alerts) {
        if (existing.status === 'active' && existing.id !== 'ALT-2026-003') {
          await updateDoc(doc(db, 'alerts', existing.id), {
            status: 'superseded',
          });
        }
      }

      await setDoc(doc(db, 'alerts', alertId), {
        id: alertId,
        authorUid: userProfile.uid,
        hazardLevel: newAlertData.hazardLevel,
        title: newAlertData.title.slice(0, 160),
        summary: newAlertData.summary.slice(0, 1000),
        affectedPuroks: newAlertData.affectedPuroks.slice(0, 10),
        issuingAuthority: newAlertData.issuingAuthority.slice(0, 160),
        expiresAt: newAlertData.expiresAt.slice(0, 64),
        status: 'active',
        smsDispatchedCount: newAlertData.smsDispatchedCount,
        manualFallbackActive: Boolean(newAlertData.manualFallbackActive),
        createdAt: serverTimestamp(),
      });

      await appendAuditLog(
        'ALERT_PUBLISHED',
        `Published public warning (${newAlertData.hazardLevel.toUpperCase()}): "${newAlertData.title}". SMS dispatched to ${newAlertData.smsDispatchedCount} households.`,
        'alert_gate'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `alerts/${alertId}`);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="mx-auto h-10 w-10 rounded-xl bg-sky-600 text-white flex items-center justify-center font-bold animate-pulse">
            LN
          </div>
          <p className="text-xs font-mono text-slate-500">Connecting to LigtasNet Sto. Niño...</p>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <AuthPortal
        onAuthenticated={(profile) => setUserProfile(profile)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
      />
    );
  }

  const exclusiveRole = userProfile.role;

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors overflow-x-hidden">
      <Navbar
        isOnline={isOnline}
        onToggleOnline={() => setIsOnline((prev) => !prev)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        userProfile={userProfile}
        onLogout={handleLogout}
        onOpenSensorModal={() => setIsSensorModalOpen(true)}
      />

      {/* Scenario Simulator available only for BDRRMC, Approver, and System Admin */}
      {exclusiveRole !== 'resident' && (
        <ScenarioSimulator
          currentPreset={currentPreset}
          onSelectPreset={handleSelectPreset}
          isLiveSensorActive={isLiveSensorActive}
          onToggleLiveSensor={() => setIsLiveSensorActive((prev) => !prev)}
        />
      )}

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-5 min-w-0">
        {exclusiveRole === 'resident' && (
          <ResidentView
            alerts={alerts}
            stations={stations}
            incidents={incidents}
            onSubmitIncident={handleSubmitIncident}
            isOnline={isOnline}
            userProfile={userProfile}
          />
        )}

        {exclusiveRole === 'bdrrmc_officer' && (
          <DutyOfficerView
            stations={stations}
            incidents={incidents}
            onUpdateIncidentStatus={handleUpdateIncidentStatus}
          />
        )}

        {exclusiveRole === 'approver' && (
          <ApproverView
            stations={stations}
            fieldObservation={fieldObservation}
            onPublishAlert={handlePublishAlert}
          />
        )}

        {exclusiveRole === 'admin' && (
          <AdminView
            auditLogs={auditLogs}
            stations={stations}
            alerts={alerts}
            incidents={incidents}
            fieldObservation={fieldObservation}
          />
        )}
      </main>

      {exclusiveRole !== 'resident' && (
        <SensorCalibrationModal
          isOpen={isSensorModalOpen}
          onClose={() => setIsSensorModalOpen(false)}
          stations={stations}
          onUpdateStations={setStations}
        />
      )}
    </div>
  );
}
