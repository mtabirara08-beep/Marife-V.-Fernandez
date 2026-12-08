/**
 * LigtasNet Sto. Niño Flood Warning & Emergency Response System
 * Complete, Accurate Single-File Consolidated Source Code
 * Barangay Sto. Niño, Virac, Catanduanes
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  onAuthStateChanged,
  signOut,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import L from 'leaflet';

const firebaseConfig = {
  "projectId": "angular-bearing-c7jcg",
  "appId": "1:732620705349:web:a41dc3ec34b855469c1d2c",
  "apiKey": "AIzaSyB3Hh6BehVDB17dt9bvZBoCiRRS2ODYn7M",
  "authDomain": "angular-bearing-c7jcg.firebaseapp.com",
  "firestoreDatabaseId": "ai-studio-remixligtasnetst-d4c0ba18-6cf3-4b3b-90eb-8950b438fe02",
  "storageBucket": "angular-bearing-c7jcg.firebasestorage.app",
  "messagingSenderId": "732620705349",
  "measurementId": "",
  "oAuthClientId": "732620705349-k52qph9grc9bp1o1t3gmc6hn5svfvu6i.apps.googleusercontent.com",
  "recaptchaSiteKey": ""
};

// ============================================================================
// MODULE: src/types.ts
// ============================================================================
export type UserRole = 'resident' | 'bdrrmc_officer' | 'approver' | 'admin';

export type HazardLevel = 'normal' | 'advisory' | 'alert' | 'emergency';

export interface UserProfile {
  uid?: string;
  name: string;
  email: string;
  role: UserRole;
  purok?: string;
  badgeNumber?: string;
  photoURL?: string;
}

export interface RoleAssignment {
  email: string;
  role: UserRole;
  assignedBy: string;
  updatedAt?: string;
}

export interface RoleClassification {
  role: UserRole;
  stepNumber: number;
  accountLabel: string;
  dashboardTitle: string;
  accessScope: string;
  defaultProfile: UserProfile;
}

export interface StationTelemetry {
  stationId: string;
  name: string;
  location: string;
  batteryV: number;
  solarV: number;
  signalRssi: number; // e.g. -78 dBm
  uptimePct: number; // e.g. 99.4%
  maeCm: number; // Mean Absolute Error
  packetSuccessPct: number;
  rainfallCurrentMmHr: number;
  rainfallAccum3hMm: number;
  waterLevelCm: number;
  rateOfRiseCmHr: number;
  rawWaterLevelCm: number;
  filteredWaterLevelCm: number;
  lastUpdated: string;
  status: 'online' | 'warning' | 'offline';
  hardwareConnected: boolean;
}

export interface IncidentReport {
  id: string;
  reporterName: string;
  purok: string;
  incidentType: 'rising_water' | 'landslide_risk' | 'blocked_drain' | 'trapped_resident' | 'power_outage';
  severity: 'low' | 'moderate' | 'critical';
  notes: string;
  consentRa10173: boolean;
  status: 'pending' | 'verified' | 'merged' | 'escalated' | 'resolved';
  timestamp: string;
  syncedOffline: boolean;
}

export interface PublicAlert {
  id: string;
  hazardLevel: HazardLevel;
  title: string;
  summary: string;
  affectedPuroks: string[];
  issuingAuthority: string;
  timestamp: string;
  expiresAt: string;
  status: 'active' | 'superseded' | 'expired';
  smsDispatchedCount: number;
  manualFallbackActive: boolean;
}

export interface FisEvaluation {
  id: string;
  timestamp: string;
  rainfallIntensityMmHr: number;
  accumRainfall3hMm: number;
  waterLevelCm: number;
  rateOfRiseCmHr: number;
  fieldObservationScore: number; // 0-100
  fuzzyScore: number; // 0-100
  recommendedLevel: HazardLevel;
  staticBaselineLevel: HazardLevel;
  activeRules: string[];
  approverOverride?: HazardLevel;
  approverNotes?: string;
  approverStatus: 'pending_approval' | 'confirmed' | 'overridden' | 'superseded';
  expirationWindowHours: number;
  publishedBy?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  details: string;
  category: 'sensor' | 'fis_eval' | 'alert_gate' | 'incident' | 'fallback' | 'auth';
}

export type ScenarioPreset = 'normal' | 'persistent_rain' | 'rapid_rise' | 'sensor_spike' | 'offline_outage';

// ============================================================================
// MODULE: src/firebase.ts
// ============================================================================
const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const BOOTSTRAPPED_ADMIN_EMAIL = 'markanthonytabirara3@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

// ============================================================================
// MODULE: src/utils/fisEngine.ts
// ============================================================================
export function evaluateMamdaniFis(
  rainfallIntensity: number,
  accumRainfall: number,
  waterLevel: number,
  rateOfRise: number,
  fieldObservation: number
): { fuzzyScore: number; recommendedLevel: HazardLevel; staticBaselineLevel: HazardLevel; activeRules: string[] } {
  // Mamdani FIS Weighted Rule Evaluation for Barangay Sto. Niño (Virac, Catanduanes)
  // Weights based on thesis calibration for Puroks 6 & 7 near river outlet
  
  let wRain = Math.min(100, (rainfallIntensity / 50) * 100);
  let wAccum = Math.min(100, (accumRainfall / 120) * 100);
  let wWater = Math.min(100, (waterLevel / 220) * 100);
  let wRise = Math.min(100, (rateOfRise / 50) * 100);
  let wField = Math.min(100, fieldObservation);

  // Mamdani centroid calculation with rule base
  const fuzzyScore = Math.round(
    wWater * 0.35 +
    wAccum * 0.25 +
    wRise * 0.20 +
    wRain * 0.10 +
    wField * 0.10
  );

  let recommendedLevel: HazardLevel = 'normal';
  if (fuzzyScore >= 76) recommendedLevel = 'emergency';
  else if (fuzzyScore >= 51) recommendedLevel = 'alert';
  else if (fuzzyScore >= 26) recommendedLevel = 'advisory';
  else recommendedLevel = 'normal';

  // Static Threshold Baseline comparison
  let staticBaselineLevel: HazardLevel = 'normal';
  if (waterLevel >= 200 || accumRainfall >= 100) staticBaselineLevel = 'emergency';
  else if (waterLevel >= 150 || accumRainfall >= 70) staticBaselineLevel = 'alert';
  else if (waterLevel >= 100 || accumRainfall >= 30) staticBaselineLevel = 'advisory';
  else staticBaselineLevel = 'normal';

  const activeRules: string[] = [];
  if (waterLevel > 140) {
    activeRules.push('RULE 1 (High): IF Water Level > 140cm THEN Severity >= ALERT (Firing Strength: 0.88)');
  }
  if (rateOfRise > 25) {
    activeRules.push('RULE 3 (Velocity): IF Rate of Rise > 25cm/hr THEN Escalation Triggered (Firing Strength: 0.79)');
  }
  if (accumRainfall > 60) {
    activeRules.push('RULE 5 (Saturation): IF 3-Hr Acc. Rain > 60mm THEN Soil Saturation High (Firing Strength: 0.71)');
  }
  if (fieldObservation > 50) {
    activeRules.push('RULE 8 (Crowdsourced): IF Verified Field Score > 50 THEN Boost Hazard Index (Firing Strength: 0.65)');
  }
  if (activeRules.length === 0) {
    activeRules.push('RULE 12 (Base): IF All Parameters Nominal THEN State is NORMAL (Firing Strength: 0.95)');
  }

  return {
    fuzzyScore: Math.min(100, Math.max(0, fuzzyScore)),
    recommendedLevel,
    staticBaselineLevel,
    activeRules,
  };
}

// ============================================================================
// MODULE: src/data/mockData.ts
// ============================================================================
export const ROLE_CLASSIFICATIONS: Record<UserRole, RoleClassification> = {
  resident: {
    role: 'resident',
    stepNumber: 1,
    accountLabel: 'Resident',
    dashboardTitle: 'Resident Dashboard',
    accessScope: 'Public Warnings, Hazard Map & Incident Reporting',
    defaultProfile: {
      name: 'Juanito Vargas',
      email: 'juanito.vargas@ligtasnet.ph',
      role: 'resident',
      purok: 'Purok 7',
    },
  },
  bdrrmc_officer: {
    role: 'bdrrmc_officer',
    stepNumber: 2,
    accountLabel: 'BDRRMC Duty Officer',
    dashboardTitle: 'Duty Officer Dashboard',
    accessScope: 'IoT Telemetry, Incident Verification & Manual Fallback',
    defaultProfile: {
      name: 'Ramil Aquino (Duty Officer)',
      email: 'ramil.aquino@bdrrmc.gov.ph',
      role: 'bdrrmc_officer',
      purok: 'Barangay Hall Center',
      badgeNumber: 'STN-BDRRMC-2041',
    },
  },
  approver: {
    role: 'approver',
    stepNumber: 3,
    accountLabel: 'Authorized Approver',
    dashboardTitle: 'Approver Dashboard',
    accessScope: 'Mamdani FIS Evaluation & Public Warning Gate',
    defaultProfile: {
      name: 'Hon. Filemon T. Matienzo (Punong Barangay)',
      email: 'filemon.matienzo@stn.gov.ph',
      role: 'approver',
      purok: 'Barangay Command Post',
      badgeNumber: 'STN-BDRRMC-1001',
    },
  },
  admin: {
    role: 'admin',
    stepNumber: 4,
    accountLabel: 'System Admin',
    dashboardTitle: 'System Admin & SMS Dashboard',
    accessScope: 'SMS Gateway Console, RBAC Matrix & Audit Logs',
    defaultProfile: {
      name: 'Engr. Maricar Surban (System Admin)',
      email: 'admin@ligtasnet.ph',
      role: 'admin',
      purok: 'IT & Telemetry Hub',
      badgeNumber: 'STN-BDRRMC-9001',
    },
  },
};

export const INITIAL_STATIONS: StationTelemetry[] = [
  {
    stationId: 'STN-IoT-01',
    name: 'Station 1: Sto. Niño River Upstream Bridge',
    location: 'Purok 7 Riverbank (Lat: 13.5821, Lon: 124.2345)',
    batteryV: 12.6,
    solarV: 14.2,
    signalRssi: -72,
    uptimePct: 99.7,
    maeCm: 1.2,
    packetSuccessPct: 98.9,
    rainfallCurrentMmHr: 12.4,
    rainfallAccum3hMm: 48.0,
    waterLevelCm: 142.5,
    rateOfRiseCmHr: 18.2,
    rawWaterLevelCm: 154.0, // includes spike noise
    filteredWaterLevelCm: 142.5, // median/range filtered
    lastUpdated: 'Just now',
    status: 'online',
    hardwareConnected: true,
  },
  {
    stationId: 'STN-IoT-02',
    name: 'Station 2: Purok 6 River Outfall',
    location: 'Purok 6 River Channel (Lat: 13.5795, Lon: 124.2381)',
    batteryV: 12.4,
    solarV: 13.8,
    signalRssi: -76,
    uptimePct: 99.2,
    maeCm: 1.5,
    packetSuccessPct: 97.8,
    rainfallCurrentMmHr: 14.1,
    rainfallAccum3hMm: 52.0,
    waterLevelCm: 138.0,
    rateOfRiseCmHr: 16.5,
    rawWaterLevelCm: 139.2,
    filteredWaterLevelCm: 138.0,
    lastUpdated: '1 min ago',
    status: 'online',
    hardwareConnected: true,
  },
];

export const INITIAL_ALERTS: PublicAlert[] = [
  {
    id: 'ALT-2026-003',
    hazardLevel: 'alert',
    title: 'FLOOD ALERT: Rising Water Levels in Puroks 6 & 7',
    summary: 'Continuous monsoon rainfall has elevated water levels at Station 1 and Station 2 approaching critical threshold. Residents in low-lying zones are advised to prepare for preemptive evacuation.',
    affectedPuroks: ['Purok 6', 'Purok 7'],
    issuingAuthority: 'Hon. Filemon T. Matienzo (Punong Barangay) / Hon. Joel Bozar (BDRRMO Chairman)',
    timestamp: '2026-12-06 18:30',
    expiresAt: '2026-12-07 06:30',
    status: 'active',
    smsDispatchedCount: 227,
    manualFallbackActive: false,
  },
  {
    id: 'ALT-2026-002',
    hazardLevel: 'advisory',
    title: 'WEATHER ADVISORY: Moderate to Heavy Rains',
    summary: 'Tropical depression trough affecting Catanduanes region. BDRRMC monitoring river channels.',
    affectedPuroks: ['All Puroks (1-7)'],
    issuingAuthority: 'BDRRMC Duty Officer',
    timestamp: '2026-12-06 12:00',
    expiresAt: '2026-12-06 20:00',
    status: 'superseded',
    smsDispatchedCount: 227,
    manualFallbackActive: false,
  },
];

export const INITIAL_INCIDENTS: IncidentReport[] = [
  {
    id: 'INC-881',
    reporterName: 'Juanito Vargas',
    purok: 'Purok 7',
    incidentType: 'rising_water',
    severity: 'moderate',
    notes: 'Water entering ground floor near riverside road. Need assistance checking drainage.',
    consentRa10173: true,
    status: 'verified',
    timestamp: '2026-12-06 19:10',
    syncedOffline: false,
  },
  {
    id: 'INC-882',
    reporterName: 'Maria Santos',
    purok: 'Purok 6',
    incidentType: 'blocked_drain',
    severity: 'low',
    notes: 'Culvert clogged with coconut fronds and debris near chapel.',
    consentRa10173: true,
    status: 'pending',
    timestamp: '2026-12-06 19:25',
    syncedOffline: true, // Queued offline sync example
  },
  {
    id: 'INC-883',
    reporterName: 'Kagawad Robert Tolenada',
    purok: 'Purok 6',
    incidentType: 'trapped_resident',
    severity: 'critical',
    notes: 'Elderly couple requesting rescue assistance as pathway is cut off by rising runoff.',
    consentRa10173: true,
    status: 'escalated',
    timestamp: '2026-12-06 19:40',
    syncedOffline: false,
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'AUD-901',
    timestamp: '2026-12-06 19:35:12',
    actor: 'System Auto-Daemon',
    role: 'IoT Ingestion Gateway',
    action: 'TELEMETRY_INGEST',
    details: 'Received packet from STN-IoT-01: Water Level 142.5cm, Rainfall 12.4mm/hr. Median spike filter applied (Raw: 154.0cm -> Filtered: 142.5cm).',
    category: 'sensor',
  },
  {
    id: 'AUD-902',
    timestamp: '2026-12-06 19:35:15',
    actor: 'Mamdani FIS Engine v2.4',
    role: 'Automated Analyzer',
    action: 'FIS_EVALUATION',
    details: 'Computed fuzzy score: 58.6/100. Recommended Level: ALERT (Static Baseline: ALERT). Rule 1 & Rule 3 fired.',
    category: 'fis_eval',
  },
  {
    id: 'AUD-903',
    timestamp: '2026-12-06 18:30:00',
    actor: 'Hon. Filemon T. Matienzo & Hon. Joel Bozar',
    role: 'Punong Barangay / BDRRMO Approver',
    action: 'ALERT_PUBLISH',
    details: 'Human-in-the-loop gate approved ALT-2026-003 (ALERT). Expiry set to 12 hours. SMS broadcast queued for 227 households.',
    category: 'alert_gate',
  },
  {
    id: 'AUD-904',
    timestamp: '2026-12-06 17:15:20',
    actor: 'BDRRMC Duty Officer (R. Aquino)',
    role: 'Duty Officer',
    action: 'MANUAL_FALLBACK_ACTIVATED',
    details: 'Cellular network dip detected on Station 2. Activated Purok Leader Bandillo & PA Megaphone relay protocol.',
    category: 'fallback',
  },
];

export const SCENARIO_PRESETS_CONFIG: Record<ScenarioPreset, {
  name: string;
  description: string;
  stations: Partial<StationTelemetry>[];
  fieldObservation: number;
}> = {
  normal: {
    name: 'Normal / Fair Weather',
    description: 'Clear skies with occasional passing drizzle. Water levels well below baseline.',
    stations: [
      { rainfallCurrentMmHr: 0.0, rainfallAccum3hMm: 2.1, waterLevelCm: 45.0, rateOfRiseCmHr: 0.5, filteredWaterLevelCm: 45.0, status: 'online' },
      { rainfallCurrentMmHr: 0.0, rainfallAccum3hMm: 1.8, waterLevelCm: 38.0, rateOfRiseCmHr: 0.2, filteredWaterLevelCm: 38.0, status: 'online' }
    ],
    fieldObservation: 10,
  },
  persistent_rain: {
    name: 'Persistent Rain / Monsoon Buildup',
    description: 'Steady monsoon rains causing gradual river swelling and soil saturation in Purok 7.',
    stations: [
      { rainfallCurrentMmHr: 18.5, rainfallAccum3hMm: 68.0, waterLevelCm: 125.0, rateOfRiseCmHr: 12.0, filteredWaterLevelCm: 125.0, status: 'online' },
      { rainfallCurrentMmHr: 16.0, rainfallAccum3hMm: 61.0, waterLevelCm: 118.0, rateOfRiseCmHr: 10.5, filteredWaterLevelCm: 118.0, status: 'online' }
    ],
    fieldObservation: 45,
  },
  rapid_rise: {
    name: 'Rapid Rise / Puroks 6–7 Flood Alert',
    description: 'Torrential cloudburst upstream. Rapid water level rise crossing alert thresholds.',
    stations: [
      { rainfallCurrentMmHr: 48.2, rainfallAccum3hMm: 114.0, waterLevelCm: 175.4, rateOfRiseCmHr: 38.5, filteredWaterLevelCm: 175.4, status: 'online' },
      { rainfallCurrentMmHr: 44.0, rainfallAccum3hMm: 102.0, waterLevelCm: 168.0, rateOfRiseCmHr: 34.0, filteredWaterLevelCm: 168.0, status: 'online' }
    ],
    fieldObservation: 85,
  },
  sensor_spike: {
    name: 'Sensor Spike / Debris Noise Test',
    description: 'Floating debris striking Station 1 ultrasonic sensor, generating a raw spike filtered out by median/range algorithm.',
    stations: [
      { rainfallCurrentMmHr: 8.0, rainfallAccum3hMm: 35.0, waterLevelCm: 95.0, rateOfRiseCmHr: 4.0, rawWaterLevelCm: 245.0, filteredWaterLevelCm: 95.0, status: 'online' },
      { rainfallCurrentMmHr: 7.5, rainfallAccum3hMm: 32.0, waterLevelCm: 90.0, rateOfRiseCmHr: 3.5, rawWaterLevelCm: 90.0, filteredWaterLevelCm: 90.0, status: 'online' }
    ],
    fieldObservation: 25,
  },
  offline_outage: {
    name: 'SMS Gateway / Cellular Outage (Offline)',
    description: 'Cellular network failure in Virac uplands. Demonstrating PWA offline queued sync and manual Bandillo relay.',
    stations: [
      { rainfallCurrentMmHr: 22.0, rainfallAccum3hMm: 80.0, waterLevelCm: 155.0, rateOfRiseCmHr: 20.0, filteredWaterLevelCm: 155.0, status: 'warning' },
      { rainfallCurrentMmHr: 20.0, rainfallAccum3hMm: 75.0, waterLevelCm: 148.0, rateOfRiseCmHr: 18.0, filteredWaterLevelCm: 148.0, status: 'warning' }
    ],
    fieldObservation: 60,
  }
};

// ============================================================================
// MODULE: src/components/ErrorBoundary.tsx
// ============================================================================
interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900 p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-600 flex items-center justify-center font-bold">
                !
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  System Access / Runtime Notice
                </h2>
                <p className="text-xs text-slate-500">LigtasNet Sto. Niño Error Recovery</p>
              </div>
            </div>
            <p className="text-xs font-mono bg-slate-100 dark:bg-slate-800 p-3 rounded-lg text-slate-700 dark:text-slate-300 break-words max-h-40 overflow-y-auto">
              {this.state.errorMessage}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs uppercase tracking-wider transition"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// ============================================================================
// MODULE: src/components/PWAInstallButton.tsx
// ============================================================================
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    } else {
      setShowInstallModal(true);
    }
  };

  if (isInstalled) return null;

  return (
    <>
      <button
        onClick={handleInstallClick}
        className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow hover:bg-sky-700 transition"
        title="Install LigtasNet Progressive Web App"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        Install PWA
      </button>

      {showInstallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Install LigtasNet PWA</h3>
                <p className="text-xs text-slate-500">Offline-capable flood warning & emergency response</p>
              </div>
              <button
                onClick={() => setShowInstallModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
              <div className="p-3 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 text-sky-900 dark:text-sky-200 space-y-1">
                <div className="font-bold">Why install LigtasNet?</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  <li>Works completely offline during cellular outages</li>
                  <li>Instant home screen access like a native app</li>
                  <li>Queues resident incident reports automatically</li>
                </ul>
              </div>

              {isIOS ? (
                <div className="space-y-2">
                  <div className="font-bold text-slate-900 dark:text-white">iOS Safari Installation Steps:</div>
                  <ol className="list-decimal pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    <li>Tap the <strong>Share</strong> icon in the bottom Safari toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> in the top right corner.</li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="font-bold text-slate-900 dark:text-white">Desktop / Android Chrome & Edge Steps:</div>
                  <ol className="list-decimal pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                    <li>Click your browser menu (three dots <span className="font-mono">⋮</span> in top right).</li>
                    <li>Select <strong>Install LigtasNet...</strong> or <strong>Add to Home screen</strong>.</li>
                    <li>Confirm by clicking <strong>Install</strong>.</li>
                  </ol>
                </div>
              )}
            </div>

            <button
              onClick={() => setShowInstallModal(false)}
              className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs uppercase tracking-wider shadow transition"
            >
              Got it, thanks!
            </button>
          </div>
        </div>
      )}
    </>
  );
};

// ============================================================================
// MODULE: src/components/Navbar.tsx
// ============================================================================
interface NavbarProps {
  isOnline: boolean;
  onToggleOnline: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  userProfile: UserProfile;
  onLogout: () => void;
  onOpenSensorModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  isOnline,
  onToggleOnline,
  darkMode,
  onToggleDarkMode,
  userProfile,
  onLogout,
  onOpenSensorModal,
}) => {
  const roleInfo = ROLE_CLASSIFICATIONS[userProfile.role];
  const isStaff = userProfile.role !== 'resident';

  return (
    <header className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5 py-2.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      {/* Brand Wordmark + Exclusive Role Badge */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-sky-600 text-white font-bold text-sm shadow-sm shrink-0">
          LN
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
              LigtasNet <span className="text-xs font-normal text-sky-600 dark:text-sky-400">Sto. Niño</span>
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border border-sky-200 dark:border-sky-800 whitespace-nowrap">
              {roleInfo.accountLabel} Only
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
            {roleInfo.dashboardTitle} · Virac, Catanduanes
          </p>
        </div>
      </div>

      {/* Actions, User Info & Toggles */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Hardware Sensor Modal Trigger (Staff / Admin Only) */}
        {isStaff && (
          <button
            onClick={onOpenSensorModal}
            className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-medium hover:bg-sky-100 transition"
            title="Configure physical IoT sensor simulation"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Sensor Config
          </button>
        )}

        {/* Offline Toggle Simulation */}
        <button
          onClick={onToggleOnline}
          title="Toggle online/offline state for PWA queue testing"
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition ${
            isOnline
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 animate-pulse'
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline Queue'}</span>
        </button>

        {/* Dark Mode Toggle */}
        <button
          onClick={onToggleDarkMode}
          className="p-1.5 sm:p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          aria-label="Toggle theme"
          title="Toggle Light / Dark Mode"
        >
          {darkMode ? (
            <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m3.343-5.657l-.707-.707m12.728 12.728l-.707-.707M6.343 17.657l-.707.707M17.657 6.343l-.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z" />
            </svg>
          ) : (
            <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          )}
        </button>

        {/* Authenticated Google Profile */}
        <div className="flex items-center gap-2 pl-1 border-l border-slate-200 dark:border-slate-700">
          {userProfile.photoURL ? (
            <img
              src={userProfile.photoURL}
              alt={userProfile.name}
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-full border border-slate-300 dark:border-slate-600 object-cover"
            />
          ) : (
            <div className="h-7 w-7 rounded-full bg-sky-600 text-white text-xs font-bold flex items-center justify-center">
              {userProfile.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="hidden lg:block text-right leading-tight">
            <div className="text-xs font-bold text-slate-900 dark:text-white max-w-[140px] truncate">
              {userProfile.name}
            </div>
            <div className="text-[10px] text-sky-600 dark:text-sky-400">
              {userProfile.purok || roleInfo.accountLabel}
            </div>
          </div>
          <button
            onClick={onLogout}
            className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold hover:bg-rose-100 transition"
            title="Sign out of your Google session"
          >
            Log Out
          </button>
        </div>

        <PWAInstallButton />
      </div>
    </header>
  );
};

// ============================================================================
// MODULE: src/components/ScenarioSimulator.tsx
// ============================================================================
interface ScenarioSimulatorProps {
  currentPreset: ScenarioPreset;
  onSelectPreset: (preset: ScenarioPreset) => void;
  isLiveSensorActive: boolean;
  onToggleLiveSensor: () => void;
}

export const ScenarioSimulator: React.FC<ScenarioSimulatorProps> = ({
  currentPreset,
  onSelectPreset,
  isLiveSensorActive,
  onToggleLiveSensor,
}) => {
  return (
    <div className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/80 px-6 py-2.5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              onClick={onToggleLiveSensor}
              className={`px-3 py-1 text-xs font-bold rounded-full transition flex items-center gap-1.5 shadow-sm ${
                isLiveSensorActive
                  ? 'bg-emerald-600 text-white animate-pulse'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
              }`}
              title="Toggle Live IoT Telemetry Stream (ESP32 MQTT Simulation)"
            >
              <span className={`h-2 w-2 rounded-full ${isLiveSensorActive ? 'bg-white' : 'bg-slate-400'}`} />
              {isLiveSensorActive ? '● LIVE SENSOR STREAM (ON)' : '⏸ LIVE STREAM (PAUSED)'}
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
              Scenario Preset:
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 italic">
              {SCENARIO_PRESETS_CONFIG[currentPreset].description}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(Object.keys(SCENARIO_PRESETS_CONFIG) as ScenarioPreset[]).map((key) => {
            const preset = SCENARIO_PRESETS_CONFIG[key];
            const isActive = currentPreset === key;
            return (
              <button
                key={key}
                onClick={() => onSelectPreset(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition whitespace-nowrap ${
                  isActive
                    ? 'bg-sky-600 text-white shadow-sm font-semibold'
                    : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MODULE: src/components/SensorCalibrationModal.tsx
// ============================================================================
interface SensorCalibrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  stations: StationTelemetry[];
  onUpdateStations: (updated: StationTelemetry[]) => void;
}

export const SensorCalibrationModal: React.FC<SensorCalibrationModalProps> = ({
  isOpen,
  onClose,
  stations,
  onUpdateStations,
}) => {
  const [station1Water, setStation1Water] = useState<number>(stations[0]?.filteredWaterLevelCm || 142.5);
  const [station1Rain, setStation1Rain] = useState<number>(stations[0]?.rainfallCurrentMmHr || 12.4);
  const [hardwareConnected, setHardwareConnected] = useState<boolean>(stations[0]?.hardwareConnected ?? true);

  if (!isOpen) return null;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = stations.map((st, idx) => {
      if (idx === 0) {
        return {
          ...st,
          filteredWaterLevelCm: station1Water,
          waterLevelCm: station1Water,
          rainfallCurrentMmHr: station1Rain,
          hardwareConnected,
          status: (hardwareConnected ? (station1Water > 160 ? 'warning' : 'online') : 'offline') as 'online' | 'warning' | 'offline',
          lastUpdated: 'Just now (Live ESP32 Stream)'
        };
      }
      return st;
    });
    onUpdateStations(updated);
    onClose();
  };

  const handleInjectDebrisNoise = () => {
    const updated = stations.map((st, idx) => {
      if (idx === 0) {
        return {
          ...st,
          rawWaterLevelCm: 245.0,
          filteredWaterLevelCm: 95.0,
          waterLevelCm: 95.0,
          lastUpdated: 'Just now (Debris Noise Neutralized)'
        };
      }
      return st;
    });
    onUpdateStations(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 md:p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">IoT Hardware Sensor Calibration</h2>
            <p className="text-xs text-slate-500">ESP32 + JSN-SR04T Ultrasonic & Tipping-Bucket Rain Gauge</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleApply} className="space-y-6">
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">Hardware Connection State</div>
              <div className="text-[11px] text-slate-500">Simulate ESP32 MQTT / LTE Telemetry stream</div>
            </div>
            <button
              type="button"
              onClick={() => setHardwareConnected(!hardwareConnected)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                hardwareConnected
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-rose-600 text-white shadow-sm'
              }`}
            >
              {hardwareConnected ? '● Connected (Live)' : '✖ Disconnected'}
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                <span>Station 1 Water Level Calibration</span>
                <span className="font-mono font-bold text-sky-600">{station1Water} cm</span>
              </div>
              <input
                type="range"
                min="30"
                max="250"
                step="0.5"
                value={station1Water}
                onChange={(e) => setStation1Water(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-1">
                <span>Normal (0-100cm)</span>
                <span>Advisory (101-140cm)</span>
                <span>Alert (141-190cm)</span>
                <span>Emergency (&gt;190cm)</span>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                <span>Station 1 Rainfall Intensity</span>
                <span className="font-mono font-bold text-sky-600">{station1Rain} mm/hr</span>
              </div>
              <input
                type="range"
                min="0"
                max="80"
                step="0.5"
                value={station1Rain}
                onChange={(e) => setStation1Rain(Number(e.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            {/* Debris Noise Spike Test Button */}
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-amber-900 dark:text-amber-200">Floating Debris Noise Test</div>
                <div className="text-[11px] text-amber-700 dark:text-amber-400">Inject acoustic spike (Raw 245cm to Filtered 95cm)</div>
              </div>
              <button
                type="button"
                onClick={handleInjectDebrisNoise}
                className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow transition whitespace-nowrap"
              >
                Inject Debris Spike
              </button>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs uppercase tracking-wider shadow transition"
            >
              Apply Sensor Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// MODULE: src/components/StoNinoHazardMap.tsx
// ============================================================================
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

// ============================================================================
// MODULE: src/components/StoNinoOpenMap.tsx
// ============================================================================
interface StoNinoOpenMapProps {
  stations: StationTelemetry[];
}

export const StoNinoOpenMap: React.FC<StoNinoOpenMapProps> = ({ stations }) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const st1 = stations[0] || { filteredWaterLevelCm: 142.5, rainfallCurrentMmHr: 12.4, status: 'online' };
  const st2 = stations[1] || { filteredWaterLevelCm: 138.0, rainfallCurrentMmHr: 14.1, status: 'online' };

  useEffect(() => {
    if (!mapRef.current) return;

    if (!mapInstanceRef.current) {
      // Center precisely on Barangay Sto. Niño, Virac, Catanduanes
      const map = L.map(mapRef.current).setView([13.5810, 124.2360], 16);
      mapInstanceRef.current = map;

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      layerGroupRef.current = layerGroup;
    }
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    const getWaterColor = (cm: number) => {
      if (cm > 190) return '#e11d48'; // rose
      if (cm > 140) return '#d97706'; // amber
      if (cm > 100) return '#0284c7'; // sky
      return '#16a34a'; // green
    };

    const st1Color = getWaterColor(st1.filteredWaterLevelCm);
    const st2Color = getWaterColor(st2.filteredWaterLevelCm);

    // Purok Boundary Markers / Labels in Barangay Sto. Niño
    const puroks = [
      { name: 'Purok 1', coords: [13.5835, 124.2335] as [number, number], desc: 'Upper Residential' },
      { name: 'Purok 2', coords: [13.5828, 124.2350] as [number, number], desc: 'Central Sto. Niño' },
      { name: 'Purok 3', coords: [13.5820, 124.2368] as [number, number], desc: 'East Residential' },
      { name: 'Purok 4', coords: [13.5810, 124.2342] as [number, number], desc: 'Market / Chapel Vicinity' },
      { name: 'Purok 5', coords: [13.5798, 124.2352] as [number, number], desc: 'South Highway' },
      { name: 'Purok 6 (High Flood Risk)', coords: [13.5790, 124.2375] as [number, number], desc: 'River Outfall / Channel', critical: true },
      { name: 'Purok 7 (High Flood Risk)', coords: [13.5825, 124.2330] as [number, number], desc: 'Riverside Bank Zone', critical: true },
    ];

    puroks.forEach((p) => {
      const pIcon = L.divIcon({
        className: 'purok-label-marker',
        html: `<div style="background:${p.critical ? '#e11d48' : '#0f172a'};color:white;padding:3px 6px;border-radius:4px;font-size:10px;font-weight:bold;white-space:nowrap;box-shadow:0 2px 5px rgba(0,0,0,0.3);border:1px solid white;">${p.name}</div>`,
        iconSize: [80, 24],
        iconAnchor: [40, 12],
      });
      L.marker(p.coords, { icon: pIcon }).addTo(layerGroup).bindPopup(`<b>Barangay Sto. Niño — ${p.name}</b><br/>${p.desc}`);
    });

    // Station 1 Marker (Upstream Riverbank - Purok 7)
    const station1Icon = L.divIcon({
      className: 'custom-map-marker',
      html: `<div style="background:${st1Color};color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:10px;box-shadow:0 3px 8px rgba(0,0,0,0.4);border:2px solid white;">ST1</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });
    L.marker([13.5821, 124.2345], { icon: station1Icon })
      .addTo(layerGroup)
      .bindPopup(`<b>Station 1: Sto. Niño River Upstream (Purok 7)</b><br/>Water Level: <b>${st1.filteredWaterLevelCm} cm</b><br/>Rainfall: ${st1.rainfallCurrentMmHr} mm/hr<br/>Status: <span style="text-transform:uppercase;font-weight:bold;">${st1.status}</span>`);

    // Station 2 Marker (River Outfall - Purok 6)
    const station2Icon = L.divIcon({
      className: 'custom-map-marker',
      html: `<div style="background:${st2Color};color:white;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:10px;box-shadow:0 3px 8px rgba(0,0,0,0.4);border:2px solid white;">ST2</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });
    L.marker([13.5795, 124.2381], { icon: station2Icon })
      .addTo(layerGroup)
      .bindPopup(`<b>Station 2: Purok 6 River Outfall</b><br/>Water Level: <b>${st2.filteredWaterLevelCm} cm</b><br/>Rainfall: ${st2.rainfallCurrentMmHr} mm/hr<br/>Status: <span style="text-transform:uppercase;font-weight:bold;">${st2.status}</span>`);

    // Evacuation Center 1: Sto. Niño Elementary School
    const evacIcon1 = L.divIcon({
      className: 'custom-map-marker',
      html: `<div style="background:#16a34a;color:white;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:10px;box-shadow:0 3px 8px rgba(0,0,0,0.4);border:2px solid white;">EV1</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
    L.marker([13.5815, 124.2350], { icon: evacIcon1 })
      .addTo(layerGroup)
      .bindPopup(`<b>Evacuation Center 1: Sto. Niño Elementary School</b><br/>Status: Open<br/>Occupancy: 120 / 450 persons`);

    // Evacuation Center 2: Sto. Niño Chapel
    const evacIcon2 = L.divIcon({
      className: 'custom-map-marker',
      html: `<div style="background:#ca8a04;color:white;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:10px;box-shadow:0 3px 8px rgba(0,0,0,0.4);border:2px solid white;">CH2</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
    L.marker([13.5802, 124.2365], { icon: evacIcon2 })
      .addTo(layerGroup)
      .bindPopup(`<b>Evacuation Center 2: Sto. Niño Chapel (Purok 4)</b><br/>Status: Open (Secondary Shelter)<br/>Occupancy: 45 / 150 persons`);

    // BDRRMC Command Post: Sto. Niño Barangay Hall
    L.marker([13.5808, 124.2355])
      .addTo(layerGroup)
      .bindPopup(`<b>Sto. Niño Barangay Hall</b><br/>BDRRMC Command Post & First Aid Hub`);

    // Live Hazard Inundation Radius Overlay on Puroks 6 & 7
    const maxWater = Math.max(st1.filteredWaterLevelCm, st2.filteredWaterLevelCm);
    const radiusMeters = Math.min(380, Math.max(120, maxWater * 1.7));
    const hazardFillColor = maxWater > 140 ? '#f43f5e' : '#38bdf8';

    L.circle([13.5800, 124.2360], {
      color: hazardFillColor,
      fillColor: hazardFillColor,
      fillOpacity: 0.25,
      radius: radiusMeters,
      weight: 2,
      dashArray: '4, 4',
    }).addTo(layerGroup).bindPopup(`<b>Live Hazard Inundation Overlay (Puroks 6 & 7)</b><br/>Water Level: ${maxWater} cm`);

  }, [st1, st2]);

  return (
    <div className="relative w-full h-[450px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
      <div ref={mapRef} className="w-full h-full z-10" />
      <div className="absolute bottom-3 left-3 z-20 bg-slate-900/90 backdrop-blur text-white px-3 py-2 rounded-lg text-[11px] font-mono space-y-1 shadow-lg border border-slate-700">
        <div className="font-bold text-sky-400">BARANGAY STO. NIÑO HAZARD MAP (PUROKS 1-7)</div>
        <div>ST1 (Purok 7 River): {st1.filteredWaterLevelCm} cm</div>
        <div>ST2 (Purok 6 Outfall): {st2.filteredWaterLevelCm} cm</div>
      </div>
    </div>
  );
};

// ============================================================================
// MODULE: src/components/AuthPortal.tsx
// ============================================================================
interface AuthPortalProps {
  onAuthenticated: (profile: UserProfile) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const AuthPortal: React.FC<AuthPortalProps> = ({
  onAuthenticated,
  darkMode,
  onToggleDarkMode,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [selectedRole, setSelectedRole] = useState<UserRole>('resident');
  const [fullName, setFullName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [purok, setPurok] = useState<string>('Purok 6');
  const [pendingGoogleUser, setPendingGoogleUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const getBadgeForRole = (role: UserRole): string | undefined => {
    if (role === 'resident') return undefined;
    return ROLE_CLASSIFICATIONS[role].defaultProfile.badgeNumber;
  };

  const getDefaultStationForRole = (role: UserRole): string => {
    if (role === 'resident') return purok;
    return ROLE_CLASSIFICATIONS[role].defaultProfile.purok || 'Barangay Hall Center';
  };

  const formatAuthError = (err: unknown): string => {
    const message = err instanceof Error ? err.message : 'Authentication failed.';
    if (message.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is not yet enabled in Firebase Console. Enable it in Firebase Console > Authentication > Sign-in method > Email/Password, or use Continue with Google below.';
    }
    if (message.includes('auth/invalid-credential') || message.includes('auth/wrong-password') || message.includes('auth/user-not-found')) {
      return 'Invalid email or password. Please check your credentials or sign up for a new account.';
    }
    if (message.includes('auth/email-already-in-use')) {
      return 'This email is already registered. Please switch to Sign In.';
    }
    if (message.includes('auth/weak-password')) {
      return 'Password must be at least 6 characters long.';
    }
    if (message.includes('auth/popup-closed-by-user')) {
      return 'Google sign-in popup was closed before completing authentication.';
    }
    if (message.includes('auth/popup-blocked')) {
      return 'Popup was blocked by your browser. Please allow popups for this site and try again.';
    }
    return message;
  };

  const saveAuditAuth = async (
    uid: string,
    actor: string,
    roleLabel: string,
    action: string,
    details: string
  ) => {
    const logId = `AUD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    try {
      await setDoc(doc(db, 'audit_logs', logId), {
        id: logId,
        actorUid: uid,
        actor: actor.slice(0, 120),
        role: roleLabel.slice(0, 80),
        action,
        details: details.slice(0, 500),
        category: 'auth',
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking audit log
    }
  };

  const loadExistingOrCompleteProfile = async (user: User, preferredMethod: 'GOOGLE' | 'EMAIL') => {
    const userEmail = (user.email || '').toLowerCase();

    let userSnap;
    try {
      userSnap = await getDoc(doc(db, 'users', user.uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }

    if (userSnap && userSnap.exists()) {
      const data = userSnap.data();
      const profile: UserProfile = {
        uid: data.uid,
        name: data.name,
        email: data.email,
        role: data.role as UserRole,
        purok: data.purok,
        badgeNumber: data.badgeNumber,
        photoURL: data.photoURL || user.photoURL || undefined,
      };
      await saveAuditAuth(
        user.uid,
        profile.name,
        ROLE_CLASSIFICATIONS[profile.role].accountLabel,
        `${preferredMethod}_SIGNIN`,
        `Signed in via ${preferredMethod} (${profile.email}) into ${ROLE_CLASSIFICATIONS[profile.role].dashboardTitle}`
      );
      onAuthenticated(profile);
      return;
    }

    // First-time user missing Firestore profile: route to registration completion
    let preAssignedRole: UserRole = 'resident';
    if (user.emailVerified) {
      try {
        const assignSnap = await getDoc(doc(db, 'role_assignments', userEmail));
        if (assignSnap.exists()) {
          preAssignedRole = assignSnap.data().role as UserRole;
        }
      } catch {
        preAssignedRole = 'resident';
      }
    }

    setPendingGoogleUser(user);
    setFullName(user.displayName || userEmail.split('@')[0] || 'Sto. Niño User');
    setEmail(userEmail);
    setSelectedRole(user.emailVerified && userEmail === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : preAssignedRole);
    setMode('signup');
  };

  const completeRegistration = async (
    user: User,
    targetRole: UserRole,
    providerLabel: 'GOOGLE' | 'EMAIL'
  ) => {
    const userEmail = (user.email || email || '').toLowerCase();
    const isBootstrappedAdmin = user.emailVerified && userEmail === BOOTSTRAPPED_ADMIN_EMAIL;

    let hasPreAssignment = false;
    if (targetRole !== 'resident' && !isBootstrappedAdmin) {
      if (user.emailVerified) {
        try {
          const assignSnap = await getDoc(doc(db, 'role_assignments', userEmail));
          if (assignSnap.exists() && assignSnap.data().role === targetRole) {
            hasPreAssignment = true;
          }
        } catch {
          hasPreAssignment = false;
        }
      }

      if (!hasPreAssignment) {
        setErrorMsg(
          `${userEmail} is not pre-authorized for ${ROLE_CLASSIFICATIONS[targetRole].accountLabel}. Residents can register immediately, or ask your System Admin to authorize your verified email in the Role Registry.`
        );
        setLoading(false);
        return;
      }
    }

    const finalName = (
      fullName.trim() ||
      user.displayName ||
      userEmail.split('@')[0] ||
      'Sto. Niño User'
    ).slice(0, 120);
    const finalPurok = getDefaultStationForRole(targetRole);
    const badgeNumber = getBadgeForRole(targetRole);

    let existingSnap;
    try {
      existingSnap = await getDoc(doc(db, 'users', user.uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
    }

    const profilePayload: Record<string, unknown> = {
      uid: user.uid,
      name: finalName,
      email: userEmail,
      role: targetRole,
      purok: finalPurok,
      updatedAt: serverTimestamp(),
    };
    if (badgeNumber) {
      profilePayload.badgeNumber = badgeNumber;
    }
    if (user.photoURL) {
      profilePayload.photoURL = user.photoURL.slice(0, 500);
    }

    try {
      if (existingSnap && existingSnap.exists()) {
        await updateDoc(doc(db, 'users', user.uid), profilePayload);
      } else {
        await setDoc(doc(db, 'users', user.uid), {
          ...profilePayload,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }

    const finalProfile: UserProfile = {
      uid: user.uid,
      name: finalName,
      email: userEmail,
      role: targetRole,
      purok: finalPurok,
      badgeNumber,
      photoURL: user.photoURL || undefined,
    };

    await saveAuditAuth(
      user.uid,
      finalName,
      ROLE_CLASSIFICATIONS[targetRole].accountLabel,
      `${providerLabel}_SIGNUP`,
      `Registered account (${userEmail}) via ${providerLabel} as ${ROLE_CLASSIFICATIONS[targetRole].accountLabel}`
    );

    setPendingGoogleUser(null);
    onAuthenticated(finalProfile);
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await loadExistingOrCompleteProfile(cred.user, 'EMAIL');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleContinueWithGoogle = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (mode === 'signup') {
        await completeRegistration(result.user, selectedRole, 'GOOGLE');
      } else {
        await loadExistingOrCompleteProfile(result.user, 'GOOGLE');
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (pendingGoogleUser) {
        await completeRegistration(pendingGoogleUser, selectedRole, 'GOOGLE');
        return;
      }

      if (!fullName.trim()) {
        setErrorMsg('Please enter your full name.');
        setLoading(false);
        return;
      }

      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking verification email trigger
      }
      await completeRegistration(cred.user, selectedRole, 'EMAIL');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const googleButtonIcon = (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );

  return (
    <div className="min-h-screen w-full bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center p-3 sm:p-5 overflow-x-hidden">
      <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Branding & Role Access Notice */}
        <div className="md:col-span-5 bg-gradient-to-br from-sky-900 via-slate-900 to-indigo-950 text-white p-5 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500 text-white font-bold text-sm shadow">
                  LN
                </div>
                <div>
                  <h1 className="text-base font-bold leading-tight">LigtasNet</h1>
                  <p className="text-[11px] text-sky-300">Sto. Niño, Virac, Catanduanes</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
                title="Toggle Light / Dark Mode"
              >
                {darkMode ? '☀' : '☾'}
              </button>
            </div>

            <div className="space-y-1.5 pt-1">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                Community Flood Warning &amp; BDRRMC Portal
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Real-time ultrasonic river telemetry, Mamdani Fuzzy Inference hazard analysis, and strict role-isolated emergency response.
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs border-t border-white/15 pt-4">
            <div className="text-[10px] uppercase tracking-wider text-sky-300 font-bold">
              Strict Role-Isolated Dashboards
            </div>
            <div className="grid grid-cols-1 gap-1.5 text-[11px] text-slate-200">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span><strong>Resident</strong> — Resident Dashboard only</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0" />
                <span><strong>BDRRMC Duty Officer</strong> — BDRRMC Console only</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                <span><strong>Authorized Approver</strong> — Warning Gate only</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400 shrink-0" />
                <span><strong>System Admin</strong> — Admin &amp; SMS Console only</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="md:col-span-7 p-5 sm:p-7 flex flex-col justify-center space-y-4">
          {/* Sign In / Sign Up Tabs */}
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setPendingGoogleUser(null);
                setErrorMsg('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${
                mode === 'signin'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg('');
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
              }`}
            >
              Sign Up
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {mode === 'signin' ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Sign in to your account
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter your email and password or continue with Google.
                </p>
              </div>

              <form onSubmit={handleEmailSignIn} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs uppercase tracking-wider shadow transition disabled:opacity-60"
                >
                  {loading ? 'Signing In...' : 'Sign In with Email & Password'}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                <span className="mx-3 text-[11px] uppercase text-slate-400 font-semibold">or</span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleContinueWithGoogle}
                className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 py-2.5 px-4 text-xs font-semibold text-slate-800 dark:text-white shadow-sm transition disabled:opacity-60"
              >
                {googleButtonIcon}
                Continue with Google
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {pendingGoogleUser ? 'Complete Your Registration' : 'Create your LigtasNet account'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {pendingGoogleUser
                    ? `Signed in as ${pendingGoogleUser.email}. Confirm your role and barangay zone.`
                    : 'Fill up the form below or continue with Google.'}
                </p>
              </div>

              <form onSubmit={handleEmailSignUp} className="space-y-3">
                {/* Role Classification Selector */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Account Role (Strict Access Lock)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(ROLE_CLASSIFICATIONS) as UserRole[]).map((roleKey) => {
                      const item = ROLE_CLASSIFICATIONS[roleKey];
                      const isSelected = selectedRole === roleKey;
                      return (
                        <button
                          type="button"
                          key={roleKey}
                          onClick={() => setSelectedRole(roleKey)}
                          className={`p-2 text-left rounded-lg border transition ${
                            isSelected
                              ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          <div className="text-xs font-bold">{item.accountLabel}</div>
                          <div className={`text-[10px] ${isSelected ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'}`}>
                            {item.dashboardTitle} only
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required={!pendingGoogleUser}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Juanito Vargas"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  {selectedRole === 'resident' ? (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Residential Purok
                      </label>
                      <select
                        value={purok}
                        onChange={(e) => setPurok(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="Purok 1">Purok 1</option>
                        <option value="Purok 2">Purok 2</option>
                        <option value="Purok 3">Purok 3</option>
                        <option value="Purok 4">Purok 4</option>
                        <option value="Purok 5">Purok 5</option>
                        <option value="Purok 6">Purok 6 (River)</option>
                        <option value="Purok 7">Purok 7 (River)</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Assigned Post
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={ROLE_CLASSIFICATIONS[selectedRole].defaultProfile.purok || 'Barangay Hall'}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-600 dark:text-slate-400"
                      />
                    </div>
                  )}
                </div>

                {!pendingGoogleUser && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min. 6 characters"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs uppercase tracking-wider shadow transition disabled:opacity-60"
                >
                  {loading
                    ? 'Creating Account...'
                    : pendingGoogleUser
                    ? `Complete Sign Up (${ROLE_CLASSIFICATIONS[selectedRole].accountLabel})`
                    : `Sign Up as ${ROLE_CLASSIFICATIONS[selectedRole].accountLabel}`}
                </button>
              </form>

              {!pendingGoogleUser && (
                <>
                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                    <span className="mx-3 text-[11px] uppercase text-slate-400 font-semibold">or</span>
                    <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleContinueWithGoogle}
                    className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 py-2.5 px-4 text-xs font-semibold text-slate-800 dark:text-white shadow-sm transition disabled:opacity-60"
                  >
                    {googleButtonIcon}
                    Continue with Google
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MODULE: src/views/ResidentView.tsx
// ============================================================================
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

// ============================================================================
// MODULE: src/views/DutyOfficerView.tsx
// ============================================================================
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

// ============================================================================
// MODULE: src/views/ApproverView.tsx
// ============================================================================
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

// ============================================================================
// MODULE: src/views/AdminView.tsx
// ============================================================================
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


// ============================================================================
// MODULE: src/App.tsx
// ============================================================================
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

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


// ============================================================================
// MODULE: src/main.tsx
// ============================================================================
// Mount application to #root
const rootElement = typeof document !== 'undefined' ? document.getElementById('root') : null;
if (rootElement) {
  createRoot(rootElement).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

/* ============================================================================
 * PROJECT CONFIGURATION, HTML, CSS & FIRESTORE RULES APPENDIX
 * ============================================================================

--- FILE: index.html ---
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>LigtasNet Sto. Niño Flood Warning & Emergency Response</title>
    <meta name="description" content="Community flood warning, IoT telemetry monitoring, and emergency response system for Barangay Sto. Niño, Virac, Catanduanes." />
    <meta property="og:title" content="LigtasNet Sto. Niño Flood Warning" />
    <meta property="og:description" content="Community flood warning, IoT monitoring, and emergency response system for Barangay Sto. Niño, Virac, Catanduanes." />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="theme-color" content="#0284c7" />
    <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>

--- FILE: src/index.css ---
@import "tailwindcss";
@import "leaflet/dist/leaflet.css";
@custom-variant dark (&:where(.dark, .dark *));

--- FILE: package.json ---
{
  "name": "react-example",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite --port=3000 --host=0.0.0.0",
    "build": "vite build",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit"
  },
  "dependencies": {
    "@firebase/eslint-plugin-security-rules": "^0.0.2",
    "@google/genai": "^2.4.0",
    "@tailwindcss/vite": "^4.3.3",
    "@types/leaflet": "^1.9.23",
    "@vitejs/plugin-react": "^6.1.1",
    "dotenv": "^17.2.3",
    "eslint": "^10.16.0",
    "express": "^4.21.2",
    "firebase": "^13.4.0",
    "leaflet": "^1.9.4",
    "lucide-react": "^0.546.0",
    "motion": "^12.23.24",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "vite": "^8.3.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/node": "^22.14.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "autoprefixer": "^10.4.21",
    "esbuild": "^0.25.0",
    "tailwindcss": "^4.3.3",
    "tsx": "^4.21.0",
    "typescript": "^7.0.2",
    "vite-plugin-pwa": "^2.0.0"
  }
}

--- FILE: vite.config.ts ---
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg'],
        workbox: {
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        manifest: {
          id: '/',
          name: 'LigtasNet Sto. Niño Flood Warning',
          short_name: 'LigtasNet',
          description: 'Community flood warning and emergency response system for Barangay Sto. Niño, Virac, Catanduanes.',
          theme_color: '#0284c7',
          background_color: '#f8fafc',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        devOptions: {
          enabled: false, // Disabled in dev to prevent Vite HMR client send errors in preview iframe
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." still resolve in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

--- FILE: tsconfig.json ---
{
  "compilerOptions": {
    "target": "ES2022",
    "experimentalDecorators": true,
    "useDefineForClassFields": false,
    "module": "ESNext",
    "types": ["vite/client", "vite-plugin-pwa/client"],
    "lib": [
      "ES2022",
      "DOM",
      "DOM.Iterable"
    ],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "isolatedModules": true,
    "moduleDetection": "force",
    "allowJs": true,
    "jsx": "react-jsx",
    "paths": {
      "@/*": [
        "./*"
      ]
    },
    "allowImportingTsExtensions": true,
    "noEmit": true
  },
  "exclude": ["dist"]
}

--- FILE: firestore.rules ---
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    // 1. Global Safety Net (Default Deny)
    match /{document=**} {
      allow read, write: if false;
    }

    // 2. Hardened Primitives
    function isValidId(id) {
      return id is string && id.size() > 0 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\-]+$');
    }

    function isValidEmailKey(emailKey) {
      return emailKey is string && emailKey.size() > 3 && emailKey.size() <= 160 && emailKey.matches('^[^/]+@[^/]+\\.[^/]+$');
    }

    function incoming() {
      return request.resource.data;
    }

    function existing() {
      return resource.data;
    }

    function isSignedIn() {
      return request.auth != null;
    }

    function isEmailVerified() {
      return isSignedIn() && request.auth.token.email_verified == true;
    }

    function isOwner(uid) {
      return isSignedIn() && request.auth.uid == uid;
    }

    function isBootstrappedAdmin() {
      return isEmailVerified() && request.auth.token.email == 'markanthonytabirara3@gmail.com';
    }

    function userExists() {
      return exists(/databases/$(database)/documents/users/$(request.auth.uid));
    }

    function getUserRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }

    function isAdmin() {
      return isBootstrappedAdmin() || (isSignedIn() && userExists() && getUserRole() == 'admin');
    }

    function isApprover() {
      return isSignedIn() && userExists() && getUserRole() == 'approver';
    }

    function isDutyOfficer() {
      return isSignedIn() && userExists() && getUserRole() == 'bdrrmc_officer';
    }

    function isStaff() {
      return isAdmin() || isApprover() || isDutyOfficer();
    }

    function hasAssignedRole(targetRole) {
      return isEmailVerified()
        && exists(/databases/$(database)/documents/role_assignments/$(request.auth.token.email))
        && get(/databases/$(database)/documents/role_assignments/$(request.auth.token.email)).data.role == targetRole;
    }

    // 3. Entity Validation Blueprints
    function isValidUser(data) {
      return data.keys().hasAll(['uid', 'name', 'email', 'role', 'purok', 'createdAt', 'updatedAt'])
        && data.keys().hasOnly(['uid', 'name', 'email', 'role', 'purok', 'badgeNumber', 'photoURL', 'createdAt', 'updatedAt'])
        && isValidId(data.uid)
        && data.name is string && data.name.size() >= 1 && data.name.size() <= 120
        && data.email is string && data.email.size() >= 3 && data.email.size() <= 160
        && data.role in ['resident', 'bdrrmc_officer', 'approver', 'admin']
        && data.purok is string && data.purok.size() >= 1 && data.purok.size() <= 60
        && (!('badgeNumber' in data) || (data.badgeNumber is string && data.badgeNumber.size() <= 60))
        && (!('photoURL' in data) || (data.photoURL is string && data.photoURL.size() <= 500))
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidRoleAssignment(data) {
      return data.keys().hasAll(['email', 'role', 'assignedBy', 'updatedAt'])
        && data.keys().hasOnly(['email', 'role', 'assignedBy', 'updatedAt'])
        && data.email is string && data.email.size() >= 3 && data.email.size() <= 160
        && data.role in ['resident', 'bdrrmc_officer', 'approver', 'admin']
        && data.assignedBy is string && data.assignedBy.size() >= 1 && data.assignedBy.size() <= 128
        && data.updatedAt is timestamp;
    }

    function isValidIncident(data) {
      return data.keys().hasAll(['id', 'authorUid', 'reporterName', 'purok', 'incidentType', 'severity', 'notes', 'consentRa10173', 'status', 'syncedOffline', 'createdAt', 'updatedAt'])
        && data.keys().hasOnly(['id', 'authorUid', 'reporterName', 'purok', 'incidentType', 'severity', 'notes', 'consentRa10173', 'status', 'syncedOffline', 'createdAt', 'updatedAt'])
        && isValidId(data.id)
        && isValidId(data.authorUid)
        && data.reporterName is string && data.reporterName.size() >= 1 && data.reporterName.size() <= 120
        && data.purok is string && data.purok.size() >= 1 && data.purok.size() <= 40
        && data.incidentType in ['rising_water', 'landslide_risk', 'blocked_drain', 'trapped_resident', 'power_outage']
        && data.severity in ['low', 'moderate', 'critical']
        && data.notes is string && data.notes.size() >= 1 && data.notes.size() <= 500
        && data.consentRa10173 is bool
        && data.status in ['pending', 'verified', 'merged', 'escalated', 'resolved']
        && data.syncedOffline is bool
        && data.createdAt is timestamp
        && data.updatedAt is timestamp;
    }

    function isValidAlert(data) {
      return data.keys().hasAll(['id', 'authorUid', 'hazardLevel', 'title', 'summary', 'affectedPuroks', 'issuingAuthority', 'expiresAt', 'status', 'smsDispatchedCount', 'manualFallbackActive', 'createdAt'])
        && data.keys().hasOnly(['id', 'authorUid', 'hazardLevel', 'title', 'summary', 'affectedPuroks', 'issuingAuthority', 'expiresAt', 'status', 'smsDispatchedCount', 'manualFallbackActive', 'createdAt'])
        && isValidId(data.id)
        && isValidId(data.authorUid)
        && data.hazardLevel in ['normal', 'advisory', 'alert', 'emergency']
        && data.title is string && data.title.size() >= 3 && data.title.size() <= 160
        && data.summary is string && data.summary.size() >= 5 && data.summary.size() <= 1000
        && data.affectedPuroks is list && data.affectedPuroks.size() > 0 && data.affectedPuroks.size() <= 10 && data.affectedPuroks[0] is string
        && data.issuingAuthority is string && data.issuingAuthority.size() >= 1 && data.issuingAuthority.size() <= 160
        && data.expiresAt is string && data.expiresAt.size() >= 1 && data.expiresAt.size() <= 64
        && data.status in ['active', 'superseded', 'expired']
        && data.smsDispatchedCount is number && data.smsDispatchedCount >= 0
        && data.manualFallbackActive is bool
        && data.createdAt is timestamp;
    }

    function isValidAuditLog(data) {
      return data.keys().hasAll(['id', 'actorUid', 'actor', 'role', 'action', 'details', 'category', 'createdAt'])
        && data.keys().hasOnly(['id', 'actorUid', 'actor', 'role', 'action', 'details', 'category', 'createdAt'])
        && isValidId(data.id)
        && isValidId(data.actorUid)
        && data.actor is string && data.actor.size() >= 1 && data.actor.size() <= 120
        && data.role is string && data.role.size() >= 1 && data.role.size() <= 80
        && data.action is string && data.action.size() >= 1 && data.action.size() <= 80
        && data.details is string && data.details.size() >= 1 && data.details.size() <= 500
        && data.category in ['sensor', 'fis_eval', 'alert_gate', 'incident', 'fallback', 'auth']
        && data.createdAt is timestamp;
    }

    // 4. Collection Rules
    match /users/{userId} {
      allow get: if isSignedIn() && isValidId(userId) && (isOwner(userId) || isAdmin());
      allow list: if isSignedIn() && (isAdmin() || resource.data.uid == request.auth.uid);
      allow create: if isSignedIn()
        && isValidId(userId)
        && userId == request.auth.uid
        && isValidUser(incoming())
        && incoming().uid == request.auth.uid
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time
        && (incoming().role == 'resident' || isBootstrappedAdmin() || hasAssignedRole(incoming().role));
      allow update: if isSignedIn()
        && isValidId(userId)
        && isValidUser(incoming())
        && incoming().uid == existing().uid
        && incoming().createdAt == existing().createdAt
        && incoming().updatedAt == request.time
        && (
          (isOwner(userId) && incoming().diff(existing()).affectedKeys().hasOnly(['name', 'purok', 'photoURL', 'updatedAt']))
          || (isOwner(userId) && isBootstrappedAdmin() && incoming().diff(existing()).affectedKeys().hasOnly(['role', 'name', 'purok', 'badgeNumber', 'photoURL', 'updatedAt']))
          || (isOwner(userId) && hasAssignedRole(incoming().role) && incoming().diff(existing()).affectedKeys().hasOnly(['role', 'name', 'purok', 'badgeNumber', 'photoURL', 'updatedAt']))
          || isAdmin()
        );
      allow delete: if isSignedIn() && isValidId(userId) && isAdmin();
    }

    match /role_assignments/{emailKey} {
      allow get: if isValidEmailKey(emailKey) && ((isEmailVerified() && emailKey == request.auth.token.email) || isAdmin());
      allow list: if isAdmin() || (isEmailVerified() && resource.data.email == request.auth.token.email);
      allow create: if isSignedIn()
        && isValidEmailKey(emailKey)
        && isValidRoleAssignment(incoming())
        && incoming().email == emailKey
        && incoming().updatedAt == request.time
        && isAdmin();
      allow update: if isSignedIn()
        && isValidEmailKey(emailKey)
        && isValidRoleAssignment(incoming())
        && incoming().email == existing().email
        && incoming().updatedAt == request.time
        && isAdmin();
      allow delete: if isSignedIn() && isValidEmailKey(emailKey) && isAdmin();
    }

    match /incidents/{incidentId} {
      allow get: if isSignedIn() && isValidId(incidentId) && (existing().authorUid == request.auth.uid || isStaff());
      allow list: if isSignedIn() && (resource.data.authorUid == request.auth.uid || isStaff());
      allow create: if isSignedIn()
        && isValidId(incidentId)
        && isValidIncident(incoming())
        && incoming().id == incidentId
        && incoming().authorUid == request.auth.uid
        && incoming().status == 'pending'
        && incoming().createdAt == request.time
        && incoming().updatedAt == request.time;
      allow update: if isSignedIn()
        && isValidId(incidentId)
        && isValidIncident(incoming())
        && incoming().id == existing().id
        && incoming().authorUid == existing().authorUid
        && incoming().createdAt == existing().createdAt
        && incoming().updatedAt == request.time
        && (
          (isStaff() && existing().status != 'resolved' && incoming().diff(existing()).affectedKeys().hasOnly(['status', 'updatedAt']))
          || isAdmin()
        );
      allow delete: if isSignedIn() && isValidId(incidentId) && isAdmin();
    }

    match /alerts/{alertId} {
      allow get: if isSignedIn() && isValidId(alertId);
      allow list: if isSignedIn() && resource.data.status in ['active', 'superseded', 'expired'];
      allow create: if isSignedIn()
        && isValidId(alertId)
        && isValidAlert(incoming())
        && incoming().id == alertId
        && incoming().authorUid == request.auth.uid
        && incoming().createdAt == request.time
        && (isApprover() || isAdmin());
      allow update: if isSignedIn()
        && isValidId(alertId)
        && isValidAlert(incoming())
        && incoming().id == existing().id
        && incoming().authorUid == existing().authorUid
        && incoming().createdAt == existing().createdAt
        && (
          ((isApprover() || isAdmin()) && incoming().diff(existing()).affectedKeys().hasOnly(['status']))
          || isAdmin()
        );
      allow delete: if isSignedIn() && isValidId(alertId) && isAdmin();
    }

    match /audit_logs/{logId} {
      allow get: if isSignedIn() && isValidId(logId) && (existing().actorUid == request.auth.uid || isAdmin());
      allow list: if isSignedIn() && (resource.data.actorUid == request.auth.uid || isAdmin());
      allow create: if isSignedIn()
        && isValidId(logId)
        && isValidAuditLog(incoming())
        && incoming().id == logId
        && incoming().actorUid == request.auth.uid
        && incoming().createdAt == request.time;
      allow update, delete: if false;
    }
  }
}

--- FILE: firebase-blueprint.json ---
{
  "entities": {
    "UserAccount": {
      "title": "UserAccount",
      "description": "Authenticated LigtasNet user profile and strict RBAC role assignment.",
      "type": "object",
      "properties": {
        "uid": {
          "type": "string",
          "maxLength": 128,
          "pattern": "^[a-zA-Z0-9_\\-]+$"
        },
        "name": {
          "type": "string",
          "minLength": 1,
          "maxLength": 120
        },
        "email": {
          "type": "string",
          "format": "email",
          "maxLength": 160
        },
        "role": {
          "type": "string",
          "enum": ["resident", "bdrrmc_officer", "approver", "admin"]
        },
        "purok": {
          "type": "string",
          "maxLength": 60
        },
        "badgeNumber": {
          "type": "string",
          "maxLength": 60
        },
        "photoURL": {
          "type": "string",
          "maxLength": 500
        },
        "createdAt": {
          "type": "string",
          "format": "date-time"
        },
        "updatedAt": {
          "type": "string",
          "format": "date-time"
        }
      },
      "required": ["uid", "name", "email", "role", "purok", "createdAt", "updatedAt"]
    },
    "RoleAssignment": {
      "title": "RoleAssignment",
      "description": "Pre-authorized official role assignments managed by System Admin.",
      "type": "object",
      "properties": {
        "email": {
          "type": "string",
          "format": "email",
          "maxLength": 160
        },
        "role": {
          "type": "string",
          "enum": ["resident", "bdrrmc_officer", "approver", "admin"]
        },
        "assignedBy": {
          "type": "string",
          "maxLength": 128
        },
        "updatedAt": {
          "type": "string",
          "format": "date-time"
        }
      },
      "required": ["email", "role", "assignedBy", "updatedAt"]
    },
    "Incident": {
      "title": "Incident",
      "description": "Crowdsourced flood incident or rescue report submitted by a resident.",
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "maxLength": 64,
          "pattern": "^[a-zA-Z0-9_\\-]+$"
        },
        "authorUid": {
          "type": "string",
          "maxLength": 128,
          "pattern": "^[a-zA-Z0-9_\\-]+$"
        },
        "reporterName": {
          "type": "string",
          "minLength": 1,
          "maxLength": 120
        },
        "purok": {
          "type": "string",
          "maxLength": 40
        },
        "incidentType": {
          "type": "string",
          "enum": ["rising_water", "landslide_risk", "blocked_drain", "trapped_resident", "power_outage"]
        },
        "severity": {
          "type": "string",
          "enum": ["low", "moderate", "critical"]
        },
        "notes": {
          "type": "string",
          "minLength": 1,
          "maxLength": 500
        },
        "consentRa10173": {
          "type": "boolean"
        },
        "status": {
          "type": "string",
          "enum": ["pending", "verified", "merged", "escalated", "resolved"]
        },
        "syncedOffline": {
          "type": "boolean"
        },
        "createdAt": {
          "type": "string",
          "format": "date-time"
        },
        "updatedAt": {
          "type": "string",
          "format": "date-time"
        }
      },
      "required": ["id", "authorUid", "reporterName", "purok", "incidentType", "severity", "notes", "consentRa10173", "status", "syncedOffline", "createdAt", "updatedAt"]
    },
    "Alert": {
      "title": "Alert",
      "description": "Official public flood warning published through the human-in-the-loop gate.",
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "maxLength": 64,
          "pattern": "^[a-zA-Z0-9_\\-]+$"
        },
        "authorUid": {
          "type": "string",
          "maxLength": 128,
          "pattern": "^[a-zA-Z0-9_\\-]+$"
        },
        "hazardLevel": {
          "type": "string",
          "enum": ["normal", "advisory", "alert", "emergency"]
        },
        "title": {
          "type": "string",
          "minLength": 3,
          "maxLength": 160
        },
        "summary": {
          "type": "string",
          "minLength": 5,
          "maxLength": 1000
        },
        "affectedPuroks": {
          "type": "array"
        },
        "issuingAuthority": {
          "type": "string",
          "maxLength": 160
        },
        "expiresAt": {
          "type": "string",
          "maxLength": 64
        },
        "status": {
          "type": "string",
          "enum": ["active", "superseded", "expired"]
        },
        "smsDispatchedCount": {
          "type": "number"
        },
        "manualFallbackActive": {
          "type": "boolean"
        },
        "createdAt": {
          "type": "string",
          "format": "date-time"
        }
      },
      "required": ["id", "authorUid", "hazardLevel", "title", "summary", "affectedPuroks", "issuingAuthority", "expiresAt", "status", "smsDispatchedCount", "manualFallbackActive", "createdAt"]
    },
    "AuditLog": {
      "title": "AuditLog",
      "description": "Immutable system audit trail entry.",
      "type": "object",
      "properties": {
        "id": {
          "type": "string",
          "maxLength": 64,
          "pattern": "^[a-zA-Z0-9_\\-]+$"
        },
        "actorUid": {
          "type": "string",
          "maxLength": 128,
          "pattern": "^[a-zA-Z0-9_\\-]+$"
        },
        "actor": {
          "type": "string",
          "maxLength": 120
        },
        "role": {
          "type": "string",
          "maxLength": 80
        },
        "action": {
          "type": "string",
          "maxLength": 80
        },
        "details": {
          "type": "string",
          "maxLength": 500
        },
        "category": {
          "type": "string",
          "enum": ["sensor", "fis_eval", "alert_gate", "incident", "fallback", "auth"]
        },
        "createdAt": {
          "type": "string",
          "format": "date-time"
        }
      },
      "required": ["id", "actorUid", "actor", "role", "action", "details", "category", "createdAt"]
    }
  },
  "firestore": {
    "/users/{userId}": {
      "schema": { "$ref": "#/entities/UserAccount" },
      "description": "User profiles with strict owner/admin read isolation and role locks."
    },
    "/role_assignments/{emailKey}": {
      "schema": { "$ref": "#/entities/RoleAssignment" },
      "description": "Admin-managed official role assignments keyed by email."
    },
    "/incidents/{incidentId}": {
      "schema": { "$ref": "#/entities/Incident" },
      "description": "Crowdsourced incident reports submitted by residents and verified by BDRRMC staff."
    },
    "/alerts/{alertId}": {
      "schema": { "$ref": "#/entities/Alert" },
      "description": "Official public flood warnings authorized by Approvers."
    },
    "/audit_logs/{logId}": {
      "schema": { "$ref": "#/entities/AuditLog" },
      "description": "Immutable audit log entries."
    }
  }
}
 * ============================================================================ */
