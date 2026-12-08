import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { StationTelemetry } from '../types';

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
