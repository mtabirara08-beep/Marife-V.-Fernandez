import React, { useState } from 'react';
import { StationTelemetry } from '../types';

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
