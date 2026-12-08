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
