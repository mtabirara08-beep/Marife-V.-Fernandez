import React from 'react';
import { ScenarioPreset } from '../types';
import { SCENARIO_PRESETS_CONFIG } from '../data/mockData';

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
