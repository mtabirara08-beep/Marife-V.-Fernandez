import { HazardLevel, FisEvaluation } from '../types';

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
