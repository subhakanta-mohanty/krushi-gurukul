import { useMemo } from 'react';
import {
  CameraPreset,
  DripMode,
  FpoDoorId,
  FpoDoorMode,
  FpoDoorSnapshot,
  InteractiveBoardId,
  LiveTelemetrySample,
  PhysicsSnapshot,
  SimulationState,
} from '../types/classroom';
import { WarehouseState } from '../simulation/postHarvestPhysics';
import { computeAllSensorReadings } from '../data/agronomyData';
import {
  classifyCropClimateFit,
  CROP_CLIMATE_ENVELOPES,
} from '../simulation/cropCultivation';

interface LiveBoardControlPopupProps {
  boardId: InteractiveBoardId;
  onSelectBoard: (boardId: InteractiveBoardId) => void;
  onClose: () => void;
  onFocusBoard: (boardId: InteractiveBoardId) => void;
  simState: SimulationState;
  physics: PhysicsSnapshot;
  warehouseState?: WarehouseState;
  fpoDoorSnapshot: FpoDoorSnapshot | null;
  telemetryHistory: LiveTelemetrySample[];
  scaleTareKg: number;
  // Real working control handlers
  onDripModeChange?: (mode: DripMode) => void;
  onTogglePulseIrrigation?: () => void;
  onRefillCistern?: () => void;
  onToggleShowSensors?: () => void;
  onToggleAutoClimate: () => void;
  onToggleVent: () => void;
  onToggleShade: () => void;
  onToggleFan: () => void;
  onToggleFogger: () => void;
  onToggleGrowLight: () => void;
  onToggleHaf: () => void;
  onToggleCo2: () => void;
  onApplyCropOptimalClimate?: () => void;
  onWarehousePatch?: (partial: Partial<WarehouseState>) => void;
  onWarehouseAutoSetup?: () => void;
  onHarvestLot?: () => void;
  onDispatchOldestLot?: () => void;
  onSetFpoDoorMode: (mode: FpoDoorMode) => void;
  onToggleFpoDoor: (doorId: FpoDoorId) => void;
  onTareScale: () => void;
  onResetScaleTare: () => void;
  onInspectSensor: (sensorId: string) => void;
  onSelectCameraPreset: (preset: CameraPreset) => void;
}

const BOARD_TABS: Array<{ id: InteractiveBoardId; label: string; title: string; subtitle: string }> = [
  {
    id: 'mcc-panel',
    label: 'MCC Panel',
    title: 'MCC Electrical & Pump Panel',
    subtitle: '415V 3-Phase Solar Microgrid & Motor Starters',
  },
  {
    id: 'climate-plc',
    label: 'Climate PLC',
    title: 'Polyhouse Climate PLC',
    subtitle: 'Automated Microclimate & Fertigation Controller',
  },
  {
    id: 'fpo-scada',
    label: 'FPO SCADA',
    title: 'Mega FPO Cold-Chain SCADA',
    subtitle: '26m × 20m Regional Packhouse & 5-Door Access',
  },
  {
    id: 'fpo-scale',
    label: 'Weighbridge',
    title: 'FPO Digital Weighbridge',
    subtitle: 'Stainless Intake Load-Cell & Lot Dispatch',
  },
  {
    id: 'lorawan-gateway',
    label: 'LoRaWAN',
    title: 'LoRaWAN Edge Gateway (GW-01)',
    subtitle: '915 MHz Field Telemetry & SDI-12 Node Mesh',
  },
];

function MiniWaveformChart({
  samples,
  getValue,
  secondaryGetValue,
  primaryColor,
  secondaryColor,
  primaryLabel,
  secondaryLabel,
  unit,
}: {
  samples: LiveTelemetrySample[];
  getValue: (s: LiveTelemetrySample) => number;
  secondaryGetValue?: (s: LiveTelemetrySample) => number;
  primaryColor: string;
  secondaryColor?: string;
  primaryLabel: string;
  secondaryLabel?: string;
  unit: string;
}) {
  const width = 304;
  const height = 58;
  const padX = 4;
  const padY = 6;

  const { path1, path2, minVal, maxVal, latest1, latest2 } = useMemo(() => {
    const data = samples.length > 0 ? samples : [];
    if (data.length < 2) {
      return { path1: '', path2: '', minVal: 0, maxVal: 1, latest1: 0, latest2: 0 };
    }
    const vals1 = data.map(getValue);
    const vals2 = secondaryGetValue ? data.map(secondaryGetValue) : [];
    const all = secondaryGetValue ? [...vals1, ...vals2] : vals1;
    const rawMin = Math.min(...all);
    const rawMax = Math.max(...all);
    const pad = Math.max(0.2, (rawMax - rawMin) * 0.18);
    const mn = rawMin - pad;
    const mx = rawMax + pad;
    const span = Math.max(0.1, mx - mn);

    const buildPath = (arr: number[]) =>
      arr
        .map((v, idx) => {
          const x = padX + (idx / Math.max(1, arr.length - 1)) * (width - padX * 2);
          const y = height - padY - ((v - mn) / span) * (height - padY * 2);
          return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    return {
      path1: buildPath(vals1),
      path2: vals2.length >= 2 ? buildPath(vals2) : '',
      minVal: rawMin,
      maxVal: rawMax,
      latest1: vals1[vals1.length - 1],
      latest2: vals2.length > 0 ? vals2[vals2.length - 1] : 0,
    };
  }, [samples, getValue, secondaryGetValue]);

  return (
    <div className="rounded bg-[#040a0e] border border-light-outline-variant/60 px-2.5 py-2 flex flex-col gap-1">
      <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
        <div className="flex items-center gap-2.5">
          <span style={{ color: primaryColor }}>
            {primaryLabel} {latest1.toFixed(1)}
            {unit}
          </span>
          {secondaryLabel && secondaryColor && (
            <span style={{ color: secondaryColor }}>
              {secondaryLabel} {latest2.toFixed(1)}
              {unit}
            </span>
          )}
        </div>
        <span className="text-light-on-surface-variant">
          24s · {minVal.toFixed(1)}–{maxVal.toFixed(1)}
          {unit}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[54px] overflow-visible"
        aria-hidden="true"
      >
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke="rgba(148,163,184,0.16)"
          strokeDasharray="3 3"
        />
        {path2 && secondaryColor && (
          <path d={path2} fill="none" stroke={secondaryColor} strokeWidth={1.75} />
        )}
        {path1 && <path d={path1} fill="none" stroke={primaryColor} strokeWidth={2.1} />}
      </svg>
    </div>
  );
}

export function LiveBoardControlPopup({
  boardId,
  onSelectBoard,
  onClose,
  onFocusBoard,
  simState,
  physics,
  warehouseState,
  fpoDoorSnapshot,
  telemetryHistory,
  scaleTareKg,
  onDripModeChange,
  onTogglePulseIrrigation,
  onRefillCistern,
  onToggleShowSensors,
  onToggleAutoClimate,
  onToggleVent,
  onToggleShade,
  onToggleFan,
  onToggleFogger,
  onToggleGrowLight,
  onToggleHaf,
  onToggleCo2,
  onApplyCropOptimalClimate,
  onWarehousePatch,
  onWarehouseAutoSetup,
  onHarvestLot,
  onDispatchOldestLot,
  onSetFpoDoorMode,
  onToggleFpoDoor,
  onTareScale,
  onResetScaleTare,
  onInspectSensor,
  onSelectCameraPreset,
}: LiveBoardControlPopupProps) {
  const activeMeta = BOARD_TABS.find((t) => t.id === boardId) ?? BOARD_TABS[0];
  const latestSample = telemetryHistory[telemetryHistory.length - 1];
  const liveClock = latestSample?.ts ?? '--:--:--';
  const liveSec = Number(liveClock.slice(-2)) || 0;
  const liveVoltage = 231.0 + Math.sin(liveSec * 0.8) * 1.4;
  const liveFreq = 50.0 + Math.cos(liveSec * 1.1) * 0.04;

  const totalStoredKg = useMemo(
    () => (warehouseState ? warehouseState.batches.reduce((sum, b) => sum + b.weightKg, 0) : 0),
    [warehouseState],
  );
  const netKg = Math.max(0, totalStoredKg - scaleTareKg);

  const allSensors = useMemo(
    () => (boardId === 'lorawan-gateway' ? computeAllSensorReadings(physics, simState) : []),
    [boardId, physics, simState],
  );

  return (
    <section
      aria-label={`${activeMeta.title} live control panel`}
      className="pointer-events-auto absolute top-3 right-3 z-30 w-[348px] max-w-[calc(100%-24px)] max-h-[calc(100%-24px)] overflow-y-auto agri-scroll rounded-md bg-[#071117]/95 border border-light-primary/50 shadow-2xl p-3 flex flex-col gap-2.5 text-light-on-surface tabular-nums"
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-light-outline-variant/60">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-title text-[13px] font-semibold text-light-on-surface truncate">
              {activeMeta.title}
            </h3>
            <span className="font-mono text-[10px] text-light-primary shrink-0">
              1Hz {liveClock}
            </span>
          </div>
          <p className="font-body text-[11px] text-light-on-surface-variant truncate">
            {activeMeta.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onFocusBoard(boardId)}
            title="Move 3D camera in front of this board"
            className="ui-btn ui-btn-surface px-2 py-1 text-[10px]"
          >
            Fly To
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close live board popup"
            className="ui-btn ui-btn-ghost w-6 h-6 text-[14px]"
          >
            ×
          </button>
        </div>
      </div>

      {/* Quick Board Switcher */}
      <div
        role="tablist"
        aria-label="Live telemetry boards"
        className="grid grid-cols-5 gap-1"
      >
        {BOARD_TABS.map((tab) => {
          const active = tab.id === boardId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectBoard(tab.id)}
              className={`ui-btn px-1 py-1 text-[10px] truncate ${
                active ? 'ui-btn-primary' : 'ui-btn-surface'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. MCC ELECTRICAL & PUMP PANEL */}
      {boardId === 'mcc-panel' && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
            <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2 py-1.5">
              <div className="text-[9px] text-light-on-surface-variant">BUS VOLTAGE</div>
              <div className="text-sky-300">{liveVoltage.toFixed(1)} V</div>
              <div className="text-[9px] text-light-on-surface-variant">{liveFreq.toFixed(2)} Hz</div>
            </div>
            <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2 py-1.5">
              <div className="text-[9px] text-light-on-surface-variant">PV / LOAD</div>
              <div className="text-amber-300">{physics.solarKw.toFixed(2)} kW</div>
              <div className="text-[9px] text-emerald-300">
                Draw {physics.powerDrawKw.toFixed(2)} kW
              </div>
            </div>
            <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2 py-1.5">
              <div className="text-[9px] text-light-on-surface-variant">CISTERN</div>
              <div className={physics.cisternLevelPct < 20 ? 'text-accent' : 'text-light-primary'}>
                {Math.round(physics.cisternLevelPct)}%
              </div>
              <div className="text-[9px] text-light-on-surface-variant">
                {physics.irrigationActive ? 'M1 RUN' : 'M1 IDLE'}
              </div>
            </div>
          </div>

          <MiniWaveformChart
            samples={telemetryHistory}
            getValue={(s) => s.solarKw}
            secondaryGetValue={(s) => s.loadKw}
            primaryColor="#fbbf24"
            secondaryColor="#38bdf8"
            primaryLabel="PV"
            secondaryLabel="Load"
            unit="kW"
          />

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-[10px] uppercase tracking-wide text-light-on-surface-variant">
              M1 Irrigation Pump Starter
            </span>
            <div className="grid grid-cols-3 gap-1">
              {(['on', 'auto', 'off'] as DripMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={simState.dripMode === mode}
                  onClick={() => onDripModeChange?.(mode)}
                  className={`ui-btn py-1 text-[11px] uppercase ${
                    simState.dripMode === mode ? 'ui-btn-primary' : 'ui-btn-surface'
                  }`}
                >
                  Drip {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-pressed={physics.climate.fansActive}
              onClick={onToggleFan}
              className={`ui-btn py-1.5 text-[11px] ${
                physics.climate.fansActive ? 'ui-btn-amber' : 'ui-btn-surface'
              }`}
            >
              M3 Exhaust Fans: {physics.climate.fansActive ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={physics.climate.foggerActive}
              onClick={onToggleFogger}
              className={`ui-btn py-1.5 text-[11px] ${
                physics.climate.foggerActive ? 'ui-btn-sky' : 'ui-btn-surface'
              }`}
            >
              M4 Fogger Pump: {physics.climate.foggerActive ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={physics.climate.growLightActive}
              onClick={onToggleGrowLight}
              className={`ui-btn py-1.5 text-[11px] ${
                physics.climate.growLightActive ? 'ui-btn-amber' : 'ui-btn-surface'
              }`}
            >
              L1 Grow LEDs: {physics.climate.growLightActive ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => onRefillCistern?.()}
              className="ui-btn ui-btn-subtle py-1.5 text-[11px]"
            >
              Refill Cistern (100%)
            </button>
          </div>
        </div>
      )}

      {/* 2. POLYHOUSE CLIMATE PLC */}
      {boardId === 'climate-plc' && (() => {
        const cropEnv = CROP_CLIMATE_ENVELOPES[simState.modelId];
        const cropFit = classifyCropClimateFit(physics.climate, simState.modelId);
        return (
          <div className="flex flex-col gap-2">
            <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2.5 py-1.5 flex items-center justify-between gap-2 font-mono text-[10px]">
              <div className="min-w-0">
                <div className="text-light-on-surface truncate">
                  {cropEnv.cropShortLabel} · {cropEnv.seasonLabel} · {cropEnv.photoperiodHours}h Light
                </div>
                <div
                  className={`truncate text-[9px] ${
                    cropFit.status === 'Stress'
                      ? 'text-accent'
                      : cropFit.status === 'Watch'
                        ? 'text-light-secondary'
                        : 'text-light-primary'
                  }`}
                >
                  {cropFit.summary}
                </div>
              </div>
              {onApplyCropOptimalClimate && (
                <button
                  type="button"
                  onClick={onApplyCropOptimalClimate}
                  className="ui-btn ui-btn-subtle px-2 py-0.5 text-[10px] shrink-0"
                >
                  Sync
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
              <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2 py-1.5">
                <div className="text-[9px] text-light-on-surface-variant">CANOPY AIR</div>
                <div className="text-light-primary">{physics.climate.tempC.toFixed(1)}°C</div>
                <div className="text-[9px] text-sky-300">{Math.round(physics.climate.rhPct)}% RH</div>
              </div>
              <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2 py-1.5">
                <div className="text-[9px] text-light-on-surface-variant">VPD / CO₂</div>
                <div className="text-sky-300">{physics.climate.vpdKpa.toFixed(2)} kPa</div>
                <div className="text-[9px] text-emerald-300">
                  {Math.round(physics.climate.co2Ppm)} ppm
                </div>
              </div>
              <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2 py-1.5">
                <div className="text-[9px] text-light-on-surface-variant">FERTIGATION</div>
                <div className="text-amber-300">EC {physics.ecDsM.toFixed(2)}</div>
                <div className="text-[9px] text-light-on-surface-variant">
                  pH {physics.rootPh.toFixed(2)}
                </div>
              </div>
            </div>

            <MiniWaveformChart
              samples={telemetryHistory}
              getValue={(s) => s.tempC}
              primaryColor="#34d399"
              primaryLabel="Polyhouse Temp"
              unit="°C"
            />

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={simState.autoClimate}
                onClick={onToggleAutoClimate}
                className={`ui-btn py-1.5 text-[11px] col-span-2 ${
                  simState.autoClimate ? 'ui-btn-primary' : 'ui-btn-surface'
                }`}
              >
                Auto Climate Loop: {simState.autoClimate ? 'ACTIVE' : 'MANUAL OVERRIDE'}
              </button>
              <button
                type="button"
                aria-pressed={physics.climate.ventOpen}
                onClick={onToggleVent}
                className={`ui-btn py-1 text-[11px] ${
                  physics.climate.ventOpen ? 'ui-btn-amber' : 'ui-btn-surface'
                }`}
              >
                Roof Vent: {physics.climate.ventOpen ? 'OPEN' : 'SHUT'}
              </button>
              <button
                type="button"
                aria-pressed={physics.climate.shadeActive}
                onClick={onToggleShade}
                className={`ui-btn py-1 text-[11px] ${
                  physics.climate.shadeActive ? 'ui-btn-amber' : 'ui-btn-surface'
                }`}
              >
                Shade Screen: {physics.climate.shadeActive ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                aria-pressed={physics.climate.fansActive}
                onClick={onToggleFan}
                className={`ui-btn py-1 text-[11px] ${
                  physics.climate.fansActive ? 'ui-btn-amber' : 'ui-btn-surface'
                }`}
              >
                Exhaust Fans: {physics.climate.fansActive ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                aria-pressed={physics.climate.foggerActive}
                onClick={onToggleFogger}
                className={`ui-btn py-1 text-[11px] ${
                  physics.climate.foggerActive ? 'ui-btn-sky' : 'ui-btn-surface'
                }`}
              >
                Mist Fogger: {physics.climate.foggerActive ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                aria-pressed={physics.climate.hafActive}
                onClick={onToggleHaf}
                className={`ui-btn py-1 text-[11px] ${
                  physics.climate.hafActive ? 'ui-btn-primary' : 'ui-btn-surface'
                }`}
              >
                HAF Fans: {physics.climate.hafActive ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                aria-pressed={physics.climate.co2DosingActive}
                onClick={onToggleCo2}
                className={`ui-btn py-1 text-[11px] ${
                  physics.climate.co2DosingActive ? 'ui-btn-primary' : 'ui-btn-surface'
                }`}
              >
                CO₂ Valve: {physics.climate.co2DosingActive ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                aria-pressed={simState.pulseIrrigation}
                onClick={() => onTogglePulseIrrigation?.()}
                className={`ui-btn py-1 text-[11px] col-span-2 ${
                  simState.pulseIrrigation ? 'ui-btn-subtle' : 'ui-btn-surface'
                }`}
              >
                Pulse Irrigation Mode: {simState.pulseIrrigation ? 'ON' : 'CONTINUOUS'}
              </button>
            </div>
          </div>
        );
      })()}

      {/* 3. MEGA FPO COLD-CHAIN SCADA & 5-DOOR CONTROL */}
      {boardId === 'fpo-scada' && warehouseState && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
            <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2 py-1.5">
              <div className="text-[9px] text-light-on-surface-variant">CHAMBER</div>
              <div className="text-sky-300">{warehouseState.chamberTempC.toFixed(1)}°C</div>
              <div className="text-[9px] text-light-on-surface-variant">
                Set {warehouseState.targetTempC.toFixed(1)}°C
              </div>
            </div>
            <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2 py-1.5">
              <div className="text-[9px] text-light-on-surface-variant">RH / C₂H₄</div>
              <div className="text-emerald-300">{Math.round(warehouseState.chamberRhPct)}%</div>
              <div className="text-[9px] text-amber-300">
                {warehouseState.ethylenePpm.toFixed(2)} ppm
              </div>
            </div>
            <div className="rounded bg-[#0b1820] border border-light-outline-variant/50 px-2 py-1.5">
              <div className="text-[9px] text-light-on-surface-variant">STOCK / KW</div>
              <div className="text-light-on-surface">{Math.round(totalStoredKg)} kg</div>
              <div className="text-[9px] text-sky-300">
                {warehouseState.coolingLoadKw.toFixed(1)} kW
              </div>
            </div>
          </div>

          <MiniWaveformChart
            samples={telemetryHistory}
            getValue={(s) => s.coldTempC}
            primaryColor="#38bdf8"
            primaryLabel="Cold Chamber"
            unit="°C"
          />

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-0.5">
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-light-on-surface-variant">Target °C</span>
                <span className="text-sky-300">{warehouseState.targetTempC.toFixed(1)}°C</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={20}
                step={0.5}
                value={warehouseState.targetTempC}
                onChange={(e) =>
                  onWarehousePatch?.({
                    targetTempC: Number(e.target.value),
                    autoSetupMode: false,
                  })
                }
                className="agri-slider w-full cursor-pointer"
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <div className="flex justify-between font-mono text-[10px]">
                <span className="text-light-on-surface-variant">Target RH</span>
                <span className="text-emerald-300">{warehouseState.targetRhPct}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={96}
                step={1}
                value={warehouseState.targetRhPct}
                onChange={(e) =>
                  onWarehousePatch?.({
                    targetRhPct: Number(e.target.value),
                    autoSetupMode: false,
                  })
                }
                className="agri-slider w-full cursor-pointer"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              aria-pressed={warehouseState.ethyleneScrubberOn}
              onClick={() =>
                onWarehousePatch?.({
                  ethyleneScrubberOn: !warehouseState.ethyleneScrubberOn,
                  autoSetupMode: false,
                })
              }
              className={`ui-btn py-1 text-[10px] ${
                warehouseState.ethyleneScrubberOn ? 'ui-btn-primary' : 'ui-btn-surface'
              }`}
            >
              Scrubber {warehouseState.ethyleneScrubberOn ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={warehouseState.hydroCoolerOn}
              onClick={() =>
                onWarehousePatch?.({
                  hydroCoolerOn: !warehouseState.hydroCoolerOn,
                  autoSetupMode: false,
                })
              }
              className={`ui-btn py-1 text-[10px] ${
                warehouseState.hydroCoolerOn ? 'ui-btn-sky' : 'ui-btn-surface'
              }`}
            >
              Pre-Cool {warehouseState.hydroCoolerOn ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => onWarehouseAutoSetup?.()}
              className={`ui-btn py-1 text-[10px] ${
                warehouseState.autoSetupMode ? 'ui-btn-subtle' : 'ui-btn-surface'
              }`}
            >
              Crop Auto
            </button>
          </div>

          {/* 5-Door Access Panel */}
          <div className="pt-1.5 border-t border-light-outline-variant/50 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-label text-[10px] uppercase tracking-wide text-light-on-surface-variant">
                5-Door FPO Access Control
              </span>
              <div className="inline-flex gap-1">
                {(['auto', 'open', 'closed'] as FpoDoorMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={fpoDoorSnapshot?.mode === m}
                    onClick={() => onSetFpoDoorMode(m)}
                    className={`ui-btn px-1.5 py-0.5 text-[10px] ${
                      fpoDoorSnapshot?.mode === m ? 'ui-btn-primary' : 'ui-btn-surface'
                    }`}
                  >
                    {m === 'auto' ? 'Auto' : m === 'open' ? 'Open All' : 'Close All'}
                  </button>
                ))}
              </div>
            </div>

            {fpoDoorSnapshot && (
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'cold-blast', label: 'Cold-Room Blast Door' },
                    { id: 'staff-entry', label: 'Staff Personnel Door' },
                    { id: 'bay-1', label: 'Dispatch Bay #1' },
                    { id: 'bay-2', label: 'Reefer Bay #2' },
                    { id: 'internal-partition', label: 'Internal Partition' },
                  ] as Array<{ id: FpoDoorId; label: string }>
                ).map((item) => {
                  const st = fpoDoorSnapshot.doors[item.id];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={st.open}
                      onClick={() => onToggleFpoDoor(item.id)}
                      className={`ui-btn justify-between px-2 py-1 text-[10px] ${
                        st.open ? 'ui-btn-subtle' : 'ui-btn-surface'
                      }`}
                    >
                      <span className="truncate">{item.label}</span>
                      <span className="font-mono text-[9px] ml-1">
                        {st.open ? 'OPEN' : 'SHUT'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1 pt-0.5">
              <button
                type="button"
                onClick={() => onSelectCameraPreset('warehouse-inside')}
                className="ui-btn ui-btn-surface py-1 text-[10px]"
              >
                Cold Bay
              </button>
              <button
                type="button"
                onClick={() => onSelectCameraPreset('warehouse-grading')}
                className="ui-btn ui-btn-surface py-1 text-[10px]"
              >
                Grading Hall
              </button>
              <button
                type="button"
                onClick={() => onSelectCameraPreset('warehouse-walk')}
                className="ui-btn ui-btn-primary py-1 text-[10px]"
              >
                Walk Inside
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. FPO DIGITAL WEIGHBRIDGE */}
      {boardId === 'fpo-scale' && warehouseState && (
        <div className="flex flex-col gap-2">
          <div className="rounded bg-[#040a0e] border border-emerald-500/40 px-3 py-2 flex items-baseline justify-between font-mono">
            <div>
              <div className="text-[9px] text-light-on-surface-variant">NET WEIGHT (3D LIVE)</div>
              <div className="text-[22px] font-bold text-emerald-300">{netKg.toFixed(1)} kg</div>
            </div>
            <div className="text-right text-[10px] text-light-on-surface-variant">
              <div>Gross {totalStoredKg.toFixed(1)} kg</div>
              <div className="text-amber-300">Tare {scaleTareKg.toFixed(1)} kg</div>
              <div>{warehouseState.batches.length} lots stored</div>
            </div>
          </div>

          <MiniWaveformChart
            samples={telemetryHistory}
            getValue={(s) => s.storedKg}
            primaryColor="#34d399"
            primaryLabel="FPO Stock"
            unit=" kg"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onTareScale()}
              className="ui-btn ui-btn-surface py-1.5 text-[11px]"
            >
              Add Crate Tare (+18 kg)
            </button>
            <button
              type="button"
              onClick={onResetScaleTare}
              className="ui-btn ui-btn-surface py-1.5 text-[11px]"
            >
              Zero Tare (0.0 kg)
            </button>
            <button
              type="button"
              onClick={() => onHarvestLot?.()}
              className="ui-btn ui-btn-primary py-1.5 text-[11px]"
            >
              + Harvest New Lot
            </button>
            <button
              type="button"
              disabled={warehouseState.batches.length === 0}
              onClick={() => onDispatchOldestLot?.()}
              className="ui-btn ui-btn-amber py-1.5 text-[11px] disabled:opacity-40"
            >
              Dispatch Oldest Lot
            </button>
          </div>
        </div>
      )}

      {/* 5. LORAWAN EDGE GATEWAY */}
      {boardId === 'lorawan-gateway' && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between font-mono text-[10px] px-2 py-1.5 rounded bg-[#0b1820] border border-light-outline-variant/50">
            <span className="text-sky-300">915 MHz · SF7 · CRC OK</span>
            <span className="text-emerald-300">{allSensors.length} Nodes Active</span>
            <button
              type="button"
              onClick={() => onToggleShowSensors?.()}
              className={`ui-btn px-2 py-0.5 text-[10px] ${
                simState.showSensors ? 'ui-btn-primary' : 'ui-btn-surface'
              }`}
            >
              3D Probes {simState.showSensors ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex flex-col gap-1 max-h-56 overflow-y-auto agri-scroll">
            {allSensors.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#0b161c] border border-light-outline-variant/40 font-mono text-[10px]"
              >
                <div className="min-w-0">
                  <div className="text-light-on-surface truncate">
                    {s.id} · {s.label}
                  </div>
                  <div className="text-[9px] text-light-on-surface-variant">
                    {s.primaryValue ?? s.moisturePct}
                    {s.primaryUnit ?? '%'} · {s.status ?? 'Optimal'} · Batt {s.batteryPct ?? 95}%
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectSensor(s.id)}
                  className="ui-btn ui-btn-surface px-2 py-0.5 text-[10px] shrink-0"
                >
                  Inspect
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
