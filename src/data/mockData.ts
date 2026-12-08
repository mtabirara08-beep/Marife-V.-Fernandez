import { StationTelemetry, IncidentReport, PublicAlert, FisEvaluation, AuditLogEntry, ScenarioPreset, RoleClassification, UserRole } from '../types';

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
