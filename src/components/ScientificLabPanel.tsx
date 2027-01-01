import { FormEvent, useMemo, useState } from 'react';
import {
  computeAdvancedAgronomy,
  FAULT_OPTIONS,
  FaultMode,
  ScientificOverlayOptions,
  SoilOverlayMode,
} from '../simulation/advancedAgronomy';
import { LiveWeatherSnapshot, REAL_WORLD_STATIONS } from '../simulation/realWorldWeather';
import { computeExternalPhotosynthesis } from '../simulation/externalPhotosynthesis';
import { PhysicsSnapshot, SimulationState } from '../types/classroom';
import { ScientificInspectorModal } from './ScientificInspectorModal';

interface ScientificLabPanelProps {
  simState: SimulationState;
  physics: PhysicsSnapshot;
  overlays: ScientificOverlayOptions;
  maintenanceCompletedCount?: number;
  onChange: (next: ScientificOverlayOptions) => void;
  liveWeather?: LiveWeatherSnapshot | null;
  weatherSyncStatus?: 'idle' | 'loading' | 'live' | 'error';
  weatherError?: string | null;
  onSelectStation?: (stationId: string) => void;
  onToggleLiveWeather?: () => void;
  onRefreshLiveWeather?: () => void;
  onApplyCustomCoords?: (lat: number, lon: number, label: string) => void;
  onFocusPhotosynthesis3D?: () => void;
  onOpenPhotosynthesisTopic?: () => void;
  onOpenLabSuite?: (tab: 'systems' | 'experiments') => void;
}

export function ScientificLabPanel({
  simState,
  physics,
  overlays,
  maintenanceCompletedCount = 0,
  onChange,
  liveWeather = null,
  weatherSyncStatus = 'idle',
  weatherError = null,
  onSelectStation,
  onToggleLiveWeather,
  onRefreshLiveWeather,
  onApplyCustomCoords,
  onFocusPhotosynthesis3D,
  onOpenPhotosynthesisTopic,
  onOpenLabSuite,
}: ScientificLabPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [showCustomCoord, setShowCustomCoord] = useState(false);
  const [selectedHorizon, setSelectedHorizon] = useState<'topsoil' | 'loam' | 'subsoil'>('loam');
  const [customLat, setCustomLat] = useState(String(simState.latitude ?? 19.9975));
  const [customLon, setCustomLon] = useState(String(simState.longitude ?? 73.7898));

  const isNft = simState.modelId === 'hydroponic-nft';
  const isOpenFurrow = simState.modelId === 'open-furrow';

  const metrics = useMemo(
    () => computeAdvancedAgronomy(physics, simState, overlays.faultMode, maintenanceCompletedCount),
    [physics, simState, overlays.faultMode, maintenanceCompletedCount],
  );

  const extPhoto = useMemo(
    () => computeExternalPhotosynthesis(physics, simState),
    [physics, simState],
  );
  const photoSystemActive = overlays.showPhotosynthesisSystem !== false;

  const patch = (partial: Partial<ScientificOverlayOptions>) => {
    onChange({ ...overlays, ...partial });
  };

  const botrytisTone =
    metrics.botrytisStatus === 'High'
      ? 'text-accent'
      : metrics.botrytisStatus === 'Watch'
        ? 'text-amber-300'
        : 'text-light-primary';

  const euTone =
    metrics.emissionUniformityPct < 72
      ? 'text-accent'
      : metrics.emissionUniformityPct < 88
        ? 'text-amber-300'
        : 'text-light-primary';

  const activeStation =
    REAL_WORLD_STATIONS.find((s) => s.id === simState.stationId) ?? REAL_WORLD_STATIONS[0];

  const handleCoordSubmit = (e: FormEvent) => {
    e.preventDefault();
    const lat = Number(customLat);
    const lon = Number(customLon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -66 || lat > 66 || lon < -180 || lon > 180) {
      return;
    }
    onApplyCustomCoords?.(lat, lon, `Custom Site (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`);
    setShowCustomCoord(false);
  };

  return (
    <>
      <section
        aria-label="Scientific diagnostics and real-world weather lab"
        className="pt-3 border-t border-light-outline-variant flex flex-col gap-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1 text-left cursor-pointer"
          >
            <span className="font-label text-label-md text-light-on-surface">
              Scientific Physics Lab
            </span>
            <span className="material-symbols-outlined text-body-md text-light-on-surface-variant">
              {expanded ? 'expand_less' : 'expand_more'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            className="ui-btn ui-btn-surface px-2 py-0.5 text-[10px] text-light-primary whitespace-nowrap"
          >
            Equations &amp; Budget
          </button>
        </div>

        {expanded && (
          <div className="flex flex-col gap-3">
            {/* Real-World Geographic Station & Open-Meteo WMO Live Weather Sync */}
            {onSelectStation && onToggleLiveWeather && (
              <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                    Real-World Station &amp; WMO Sync
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCustomCoord((v) => !v)}
                    className="font-mono text-[10px] text-light-primary hover:underline cursor-pointer"
                  >
                    {showCustomCoord ? 'Stations' : 'Custom Lat/Lon'}
                  </button>
                </div>

                {!showCustomCoord ? (
                  <select
                    aria-label="Select real-world farm weather station"
                    value={simState.stationId ?? activeStation.id}
                    onChange={(e) => onSelectStation(e.target.value)}
                    className="w-full px-2 py-1 rounded-sm bg-light-surface-container border border-light-outline-variant font-body text-[11px] text-light-on-surface focus:outline-none focus:border-light-primary"
                  >
                    {REAL_WORLD_STATIONS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.latitude.toFixed(1)}°N, {s.elevationM}m)
                      </option>
                    ))}
                  </select>
                ) : (
                  <form onSubmit={handleCoordSubmit} className="grid grid-cols-[1fr_1fr_auto] gap-1">
                    <input
                      type="number"
                      step="0.01"
                      min={-65}
                      max={65}
                      value={customLat}
                      onChange={(e) => setCustomLat(e.target.value)}
                      placeholder="Lat"
                      aria-label="Latitude degrees"
                      className="min-w-0 px-1.5 py-1 rounded-sm bg-light-surface-container border border-light-outline-variant font-mono text-[11px] text-light-on-surface"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min={-180}
                      max={180}
                      value={customLon}
                      onChange={(e) => setCustomLon(e.target.value)}
                      placeholder="Lon"
                      aria-label="Longitude degrees"
                      className="min-w-0 px-1.5 py-1 rounded-sm bg-light-surface-container border border-light-outline-variant font-mono text-[11px] text-light-on-surface"
                    />
                    <button
                      type="submit"
                      className="ui-btn ui-btn-primary px-2 py-1 text-[10px] whitespace-nowrap"
                    >
                      Set
                    </button>
                  </form>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={Boolean(simState.useLiveWeather)}
                    onClick={onToggleLiveWeather}
                    className={`ui-btn flex-1 py-1 px-2 text-[11px] whitespace-nowrap ${
                      simState.useLiveWeather ? 'ui-btn-primary' : 'ui-btn-surface text-light-on-surface'
                    }`}
                  >
                    {weatherSyncStatus === 'loading'
                      ? 'Syncing WMO...'
                      : simState.useLiveWeather
                        ? 'Live Open-Meteo Active'
                        : 'Sync Live Weather'}
                  </button>
                  {simState.useLiveWeather && onRefreshLiveWeather && (
                    <button
                      type="button"
                      onClick={onRefreshLiveWeather}
                      className="ui-btn ui-btn-surface px-2 py-1 text-[10px] text-light-primary whitespace-nowrap"
                    >
                      Refresh
                    </button>
                  )}
                </div>

                <div className="font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                  {weatherError ? (
                    <span className="text-accent">{weatherError}</span>
                  ) : simState.useLiveWeather && liveWeather ? (
                    <span className="text-light-primary">
                      Live WMO · {liveWeather.tempC}°C · {liveWeather.rhPct}% RH · {liveWeather.solarWm2} W/m² · {liveWeather.pressureKpa} kPa
                    </span>
                  ) : (
                    <span>
                      NOAA Ephemeris · Az {physics.climate.solarAzimuthDeg ?? 180}° · AM {physics.climate.airMass ?? 1.2} · {metrics.psychrometrics.pressureKpa} kPa
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Live First-Principles Plant-Water-Atmosphere & Hydraulic Metrics */}
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 tabular-nums">
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  FAO-56 ET₀ · ET_c
                </dt>
                <dd className="font-mono text-mono-sm text-sky-300">
                  {metrics.penmanMonteith.et0MmHr} · {metrics.penmanMonteith.etcMmHr} mm/h
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  FvCB A_n · C_i
                </dt>
                <dd className="font-mono text-mono-sm text-light-primary">
                  {metrics.fvcb.canopyAnUmol} µmol · {metrics.fvcb.ciPpm}
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Total ψ (M+O)
                </dt>
                <dd className="font-mono text-mono-sm text-light-on-surface">
                  {metrics.totalWaterPotentialKpa} kPa{' '}
                  <span className="text-light-on-surface-variant">({metrics.osmoticKpa})</span>
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Leaf T · Medlyn g_s
                </dt>
                <dd className="font-mono text-mono-sm text-light-on-surface">
                  {metrics.leafTempC}°C ({metrics.leafAirDeltaC >= 0 ? '+' : ''}
                  {metrics.leafAirDeltaC}) · {metrics.stomatalConductance}
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Wet-Bulb · Enthalpy
                </dt>
                <dd className="font-mono text-mono-sm text-light-on-surface">
                  {metrics.psychrometrics.wetBulbC}°C · {metrics.psychrometrics.enthalpyKjKg} kJ/kg
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Richards q · Feddes
                </dt>
                <dd className="font-mono text-mono-sm text-sky-300">
                  {physics.darcyFluxTopLoamMmHr ?? 0} mm/h · K_s {metrics.feddesKs}
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Darcy EU% · Re
                </dt>
                <dd className={`font-mono text-mono-sm ${euTone}`}>
                  {metrics.emissionUniformityPct}% · Re {metrics.hydraulics.reynoldsNumber}
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Limiting Factor
                </dt>
                <dd
                  className="font-mono text-mono-sm text-light-primary truncate"
                  title={metrics.limitingFactor}
                >
                  {metrics.limitingFactor}
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Botrytis · BER
                </dt>
                <dd className={`font-mono text-mono-sm ${botrytisTone}`}>
                  {metrics.botrytisRiskPct}% · BER {metrics.berRiskPct}%
                </dd>
              </div>
              <div>
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  Brix · Fruit-Set
                </dt>
                <dd className="font-mono text-mono-sm text-light-on-surface">
                  {metrics.brixDeg}°Bx · {metrics.fruitSetPct}%
                </dd>
              </div>
            </dl>

            {/* Soil Pore-Space 3-Phase Micro-Inset & 1D Thermal Wave Diffusion Profile */}
            {!isNft && (() => {
              const phase = metrics.soilPhases[selectedHorizon];
              const solidPct = Number((phase.mineralPct + phase.organicPct).toFixed(1));
              const r = 22;
              const circ = 2 * Math.PI * r;
              const solidLen = (solidPct / 100) * circ;
              const waterLen = (phase.waterPct / 100) * circ;
              const airLen = (phase.airPct / 100) * circ;
              const th = metrics.soilThermal;
              return (
                <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                      Soil Pore-Space &amp; Thermal Wave
                    </span>
                    <div className="flex gap-1">
                      {(
                        [
                          { id: 'topsoil', label: 'O/Ap' },
                          { id: 'loam', label: 'B1' },
                          { id: 'subsoil', label: 'B2' },
                        ] as const
                      ).map((hz) => (
                        <button
                          key={hz.id}
                          type="button"
                          onClick={() => setSelectedHorizon(hz.id)}
                          className={`px-1.5 py-0.5 rounded-sm font-mono text-[10px] border cursor-pointer ${
                            selectedHorizon === hz.id
                              ? 'bg-light-primary/20 border-light-primary text-light-primary'
                              : 'bg-light-surface-container border-light-outline-variant text-light-on-surface-variant'
                          }`}
                        >
                          {hz.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <svg
                      width="56"
                      height="56"
                      viewBox="0 0 56 56"
                      aria-label="Soil 3-phase volumetric diagram"
                      className="shrink-0"
                    >
                      <circle cx="28" cy="28" r={r} fill="none" stroke="#1f2a27" strokeWidth="7" />
                      {/* Mineral + Organic Solids */}
                      <circle
                        cx="28"
                        cy="28"
                        r={r}
                        fill="none"
                        stroke="#a16207"
                        strokeWidth="7"
                        strokeDasharray={`${solidLen} ${circ - solidLen}`}
                        transform="rotate(-90 28 28)"
                      />
                      {/* Capillary Water Film */}
                      <circle
                        cx="28"
                        cy="28"
                        r={r}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="7"
                        strokeDasharray={`${waterLen} ${circ - waterLen}`}
                        strokeDashoffset={-solidLen}
                        transform="rotate(-90 28 28)"
                      />
                      {/* Air-Filled Porosity */}
                      <circle
                        cx="28"
                        cy="28"
                        r={r}
                        fill="none"
                        stroke={phase.hypoxiaRisk ? '#fb7185' : '#5eead4'}
                        strokeWidth="7"
                        strokeDasharray={`${airLen} ${circ - airLen}`}
                        strokeDashoffset={-(solidLen + waterLen)}
                        transform="rotate(-90 28 28)"
                      />
                      <text
                        x="28"
                        y="26"
                        textAnchor="middle"
                        fill="#e2e8f0"
                        fontSize="9.5"
                        fontFamily="monospace"
                        fontWeight="700"
                      >
                        {Math.round(phase.porosityPct)}%
                      </text>
                      <text
                        x="28"
                        y="35"
                        textAnchor="middle"
                        fill="#94a3b8"
                        fontSize="7"
                        fontFamily="monospace"
                      >
                        PORE
                      </text>
                    </svg>

                    <div className="flex-1 grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[10px] tabular-nums">
                      <div className="text-amber-400">
                        Solid {phase.mineralPct}%
                      </div>
                      <div className="text-amber-200/80">
                        Humus {phase.organicPct}%
                      </div>
                      <div className="text-sky-300">
                        Water {phase.waterPct}%
                      </div>
                      <div className={phase.hypoxiaRisk ? 'text-accent font-semibold' : 'text-light-primary'}>
                        Air {phase.airPct}%
                      </div>
                      {phase.hypoxiaRisk && (
                        <div className="col-span-2 text-[10px] text-accent">
                          Root hypoxia risk (&lt;10% air porosity)
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 1D Diurnal Soil Heat Conduction Depth Profile */}
                  <div className="pt-1.5 border-t border-light-outline-variant/60 flex flex-col gap-1">
                    <div className="grid grid-cols-4 gap-1 font-mono text-[10px] tabular-nums">
                      <div>
                        <span className="text-light-on-surface-variant block">-5cm</span>
                        <span className="text-amber-300">{th.surface5cmC}°C</span>
                      </div>
                      <div>
                        <span className="text-light-on-surface-variant block">-25cm</span>
                        <span className="text-light-on-surface">{th.loam25cmC}°C</span>
                      </div>
                      <div>
                        <span className="text-light-on-surface-variant block">-48cm</span>
                        <span className="text-sky-300">{th.subsoil48cmC}°C</span>
                      </div>
                      <div>
                        <span className="text-light-on-surface-variant block">-65cm</span>
                        <span className="text-sky-400">{th.bedrock65cmC}°C</span>
                      </div>
                    </div>
                    <div className="font-mono text-[9.5px] text-light-on-surface-variant tabular-nums">
                      D_h {th.diffusivityMm2S} mm²/s · Damping {th.dampingDepthCm} cm · Lag {th.phaseLagLoamHr}h
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* External Plants Photosynthesis & Day-Night Cycle 3D System */}
            <div className="p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                  External Plants · Photosynthesis
                </span>
                <button
                  type="button"
                  aria-pressed={photoSystemActive}
                  onClick={() => patch({ showPhotosynthesisSystem: !photoSystemActive })}
                  className={`px-2 py-0.5 rounded-sm font-mono text-[10px] border cursor-pointer ${
                    photoSystemActive
                      ? 'bg-light-primary/20 border-light-primary text-light-primary'
                      : 'bg-light-surface-container border-light-outline-variant text-light-on-surface-variant'
                  }`}
                >
                  {photoSystemActive ? '3D FX ON' : '3D FX OFF'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[10px] tabular-nums">
                <div className={extPhoto.isDay ? 'text-light-primary font-semibold' : 'text-amber-300 font-semibold'}>
                  {extPhoto.phaseLabel}
                </div>
                <div className="text-right text-amber-300">PAR {extPhoto.outdoorParUmol} µmol</div>
                <div className="text-light-on-surface">
                  CO₂ {extPhoto.netCo2UptakeUmol >= 0 ? '+' : ''}
                  {extPhoto.netCo2UptakeUmol.toFixed(1)} µmol
                </div>
                <div className="text-right text-sky-300">
                  {extPhoto.isDay
                    ? `O₂ +${extPhoto.o2ReleaseMmolHr.toFixed(1)} mmol/h`
                    : `Rd ${extPhoto.darkRespirationUmol.toFixed(2)} µmol`}
                </div>
                <div className="text-sky-300">Xylem ↑ {extPhoto.xylemWaterPullLHr.toFixed(1)} L/h</div>
                <div className="text-right text-yellow-300">
                  Phloem ↓ {Math.round(extPhoto.phloemSucroseExportPct)}%
                </div>
              </div>
              {(onFocusPhotosynthesis3D || onOpenPhotosynthesisTopic) && (
                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-light-outline-variant/60">
                  {onFocusPhotosynthesis3D && (
                    <button
                      type="button"
                      onClick={onFocusPhotosynthesis3D}
                      className="ui-btn ui-btn-primary py-1 px-2 text-[10.5px] whitespace-nowrap"
                    >
                      Focus External Tree
                    </button>
                  )}
                  {onOpenPhotosynthesisTopic && (
                    <button
                      type="button"
                      onClick={onOpenPhotosynthesisTopic}
                      className="ui-btn ui-btn-surface py-1 px-2 text-[10.5px] text-light-primary whitespace-nowrap"
                    >
                      Open Topic View
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 3D Diagnostic Overlay Toggles */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                3D Diagnostic Overlays
              </span>
              <div className="ui-segment grid grid-cols-3 gap-1">
                <button
                  type="button"
                  disabled={isOpenFurrow}
                  aria-pressed={overlays.showThermalRibbon}
                  onClick={() => patch({ showThermalRibbon: !overlays.showThermalRibbon })}
                  className={`ui-btn px-1.5 py-1 text-label-sm whitespace-nowrap ${
                    overlays.showThermalRibbon ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  Thermal
                </button>
                <button
                  type="button"
                  disabled={isNft}
                  aria-pressed={overlays.showPipePressure}
                  onClick={() => patch({ showPipePressure: !overlays.showPipePressure })}
                  className={`ui-btn px-1.5 py-1 text-label-sm whitespace-nowrap ${
                    overlays.showPipePressure ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  Pipe PSI
                </button>
                <button
                  type="button"
                  disabled={isNft}
                  aria-pressed={overlays.showSoilSlice}
                  onClick={() => patch({ showSoilSlice: !overlays.showSoilSlice })}
                  className={`ui-btn px-1.5 py-1 text-label-sm whitespace-nowrap ${
                    overlays.showSoilSlice ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  Soil Slice
                </button>
              </div>
              <div className="ui-segment grid grid-cols-2 gap-1">
                <button
                  type="button"
                  disabled={isOpenFurrow}
                  aria-pressed={overlays.showAirflowStreamlines !== false}
                  onClick={() =>
                    patch({ showAirflowStreamlines: overlays.showAirflowStreamlines === false })
                  }
                  className={`ui-btn px-1.5 py-1 text-label-sm whitespace-nowrap ${
                    overlays.showAirflowStreamlines !== false ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  3D Airflow
                </button>
                <button
                  type="button"
                  disabled={isOpenFurrow}
                  aria-pressed={overlays.showStickyTraps !== false}
                  onClick={() => patch({ showStickyTraps: overlays.showStickyTraps === false })}
                  className={`ui-btn px-1.5 py-1 text-label-sm whitespace-nowrap ${
                    overlays.showStickyTraps !== false ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  IPM Traps
                </button>
              </div>

              {onOpenLabSuite && (
                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenLabSuite('systems')}
                    className="ui-btn ui-btn-surface py-1 px-2 text-[10.5px] text-light-primary whitespace-nowrap"
                  >
                    IPM &amp; Microgrid
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLabSuite('experiments')}
                    className="ui-btn ui-btn-surface py-1 px-2 text-[10.5px] text-amber-300 whitespace-nowrap"
                  >
                    Challenges &amp; A/B
                  </button>
                </div>
              )}

              {!isNft && (
                <div className="flex flex-col gap-1 pt-0.5">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Soil Cutaway &amp; Slice Field
                  </span>
                  <div className="ui-segment grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'moisture', label: 'Moisture' },
                        { id: 'salinity', label: 'Salinity' },
                        { id: 'thermal', label: 'Soil Temp' },
                      ] as Array<{ id: SoilOverlayMode; label: string }>
                    ).map((m) => {
                      const active = (overlays.soilOverlayMode ?? 'moisture') === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => patch({ soilOverlayMode: m.id })}
                          className={`ui-btn px-1.5 py-1 text-label-sm whitespace-nowrap ${
                            active ? 'ui-btn-primary' : 'ui-btn-ghost'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {overlays.showSoilSlice && !isNft && (
                <label className="flex flex-col gap-1 pt-1">
                  <div className="flex justify-between font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    <span>Hydro-Tomography Z</span>
                    <span>{(overlays.soilSliceZ * 2.15).toFixed(2)} m</span>
                  </div>
                  <input
                    type="range"
                    min={-0.95}
                    max={0.95}
                    step={0.05}
                    value={overlays.soilSliceZ}
                    onChange={(e) => patch({ soilSliceZ: Number(e.target.value) })}
                    className="agri-slider w-full cursor-pointer"
                  />
                </label>
              )}
            </div>

            {/* Interactive Fault Injection */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Fault Injection Lab
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FAULT_OPTIONS.map((f) => {
                  const active = overlays.faultMode === f.id;
                  const isFault = f.id !== 'none';
                  return (
                    <button
                      key={f.id}
                      type="button"
                      title={f.hint}
                      aria-pressed={active}
                      onClick={() => patch({ faultMode: f.id as FaultMode })}
                      className={`ui-btn px-2 py-1 text-label-sm whitespace-nowrap ${
                        active
                          ? isFault
                            ? 'ui-btn-danger'
                            : 'ui-btn-primary'
                          : 'ui-btn-surface text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
              {metrics.faultSummary && (
                <p className="font-body text-[11px] leading-snug text-accent bg-[#1a1412] border border-accent/40 rounded-md px-2.5 py-1.5">
                  {metrics.faultSummary}
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      <ScientificInspectorModal
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        simState={simState}
        physics={physics}
        metrics={metrics}
        liveWeather={liveWeather}
      />
    </>
  );
}
