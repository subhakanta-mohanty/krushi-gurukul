import { useMemo, useState } from 'react';
import {
  computeShelfLifeProjection,
  CROP_COLD_CHAIN_PROFILES,
  estimateGradeSplit,
  getHarvestReadinessPct,
  getRipenessFromGrowth,
  pricePerKg,
  WarehouseState,
} from '../simulation/postHarvestPhysics';
import { FarmModelId, PhysicsSnapshot } from '../types/classroom';
import {
  FleetTelemetrySnapshot,
  TransportVehicleId,
} from '../scene/transportVehicles3D';

interface WarehousePanelProps {
  physics: PhysicsSnapshot;
  warehouse: WarehouseState;
  modelId: FarmModelId;
  cropName: string;
  brixDeg?: number;
  berRiskPct?: number;
  onHarvest: () => void;
  onDispatch: (batchId: string) => void;
  onToggleTask: (taskId: string) => void;
  onChangeTargetTemp: (tempC: number) => void;
  onChangeTargetRh: (rhPct: number) => void;
  onToggleScrubber: () => void;
  onToggleHydroCooler: () => void;
  onAutoSetup: () => void;
  onFocusWarehouse: () => void;
  onFocusLoadingBay?: () => void;
  fleetTelemetry?: FleetTelemetrySnapshot;
  onDispatchShuttle?: () => void;
  onDispatchReefer?: () => void;
  onToggleAutoFleet?: () => void;
  onFocusVehicle?: (vehicleId: TransportVehicleId) => void;
}

const MAX_RACK_SLOTS = 8;

export function WarehousePanel({
  physics,
  warehouse,
  modelId,
  cropName,
  brixDeg = 5.2,
  berRiskPct = 6,
  onHarvest,
  onDispatch,
  onToggleTask,
  onChangeTargetTemp,
  onChangeTargetRh,
  onToggleScrubber,
  onToggleHydroCooler,
  onAutoSetup,
  onFocusWarehouse,
  onFocusLoadingBay,
  fleetTelemetry,
  onDispatchShuttle,
  onDispatchReefer,
  onToggleAutoFleet,
  onFocusVehicle,
}: WarehousePanelProps) {
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const profile = CROP_COLD_CHAIN_PROFILES[modelId];
  const readinessPct = getHarvestReadinessPct(physics);
  const liveRipeness = getRipenessFromGrowth(physics.growthProgress, modelId);
  const hasChillRiskProfile = profile.chillThresholdC > 0;
  const isChillRisk =
    hasChillRiskProfile &&
    (warehouse.targetTempC < profile.chillThresholdC ||
      warehouse.chamberTempC < profile.chillThresholdC);
  const isWarmRisk =
    warehouse.targetTempC > profile.warmRiskTempC ||
    warehouse.chamberTempC > profile.warmRiskTempC;
  const completedTasks = warehouse.maintenance.filter((t) => t.completed).length;

  const tempTone = isChillRisk
    ? 'text-sky-300'
    : isWarmRisk
      ? 'text-accent'
      : 'text-light-primary';

  const storedKg = warehouse.batches.reduce((sum, b) => sum + b.weightKg, 0);
  const rackFillPct = Math.min(100, Math.round((warehouse.batches.length / MAX_RACK_SLOTS) * 100));

  const fieldWarmBatches = warehouse.batches.filter(
    (b) => b.coreTempC > warehouse.chamberTempC + 2.0,
  );

  const avgQuality =
    warehouse.batches.length > 0
      ? warehouse.batches.reduce((sum, b) => sum + b.qualityPct, 0) / warehouse.batches.length
      : 96;

  const gradeSplit = useMemo(
    () => estimateGradeSplit(brixDeg, berRiskPct, modelId),
    [brixDeg, berRiskPct, modelId],
  );

  const shelfCurve = useMemo(
    () =>
      computeShelfLifeProjection(
        warehouse.chamberTempC,
        warehouse.ethylenePpm,
        Math.round(avgQuality),
        modelId,
      ),
    [warehouse.chamberTempC, warehouse.ethylenePpm, avgQuality, modelId],
  );

  const chillRiskPct =
    hasChillRiskProfile && warehouse.chamberTempC < profile.chillThresholdC
      ? Math.min(
          100,
          Math.round(((profile.chillThresholdC - warehouse.chamberTempC) / 4) * 100),
        )
      : 0;

  const energyCost = warehouse.totalEnergyCostUsd ?? 0;
  const netProfitUsd = Number((warehouse.totalRevenueUsd - energyCost).toFixed(2));
  const spoiledKg = warehouse.totalSpoiledKg ?? 0;
  const dispatchLog = warehouse.dispatchLog ?? [];

  // SVG coordinates for 14-day Arrhenius shelf-life curve
  const svgW = 280;
  const svgH = 88;
  const padL = 26;
  const padR = 8;
  const padT = 8;
  const padB = 18;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const xForDay = (d: number) => padL + (d / 14) * plotW;
  const yForQ = (q: number) => padT + (1 - Math.max(0, Math.min(100, q)) / 100) * plotH;

  const currentLine = shelfCurve
    .map((p) => `${xForDay(p.day).toFixed(1)},${yForQ(p.currentQuality).toFixed(1)}`)
    .join(' ');
  const idealLine = shelfCurve
    .map((p) => `${xForDay(p.day).toFixed(1)},${yForQ(p.idealQuality).toFixed(1)}`)
    .join(' ');
  const day14Delta =
    shelfCurve.length > 0
      ? shelfCurve[shelfCurve.length - 1].currentQuality -
        shelfCurve[shelfCurve.length - 1].idealQuality
      : 0;

  // Dynamic optimal band positions for sliders: Temp 0..22°C, RH 65..96%
  const tempOptLeft = ((profile.idealTempMinC - 0) / 22) * 100;
  const tempOptWidth = ((profile.idealTempMaxC - profile.idealTempMinC) / 22) * 100;
  const rhOptLeft = ((profile.idealRhMinPct - 65) / (96 - 65)) * 100;
  const rhOptWidth = ((profile.idealRhMaxPct - profile.idealRhMinPct) / (96 - 65)) * 100;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Header + Dual 3D Camera Buttons */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant">
        <div className="min-w-0">
          <h2 className="font-label text-label-md text-light-on-surface truncate">
            FPO Cold-Storage Factory
          </h2>
          <p className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
            {profile.packagingLabel} · {warehouse.batches.length}/{MAX_RACK_SLOTS} · {storedKg} kg
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onFocusWarehouse}
            className="ui-btn ui-btn-surface px-2 py-1 text-[11px] text-light-primary whitespace-nowrap"
          >
            Inside
          </button>
          {onFocusLoadingBay && (
            <button
              type="button"
              onClick={onFocusLoadingBay}
              className="ui-btn ui-btn-surface px-2 py-1 text-[11px] text-light-on-surface-variant hover:text-light-primary whitespace-nowrap"
            >
              Dock
            </button>
          )}
        </div>
      </div>

      {/* 1. Rack Slot Capacity + Pre-Cooler Queue */}
      <section className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
          <span className="text-light-on-surface-variant">Cold-Room Rack Capacity</span>
          <span className="text-light-on-surface">
            {rackFillPct}% ({warehouse.batches.length}/{MAX_RACK_SLOTS} slots)
          </span>
        </div>
        <div className="grid grid-cols-8 gap-1">
          {Array.from({ length: MAX_RACK_SLOTS }).map((_, idx) => {
            const batch = warehouse.batches[idx];
            const isWarm = batch && batch.coreTempC > warehouse.chamberTempC + 2.0;
            const slotClass = !batch
              ? 'bg-light-surface-container border-light-outline-variant/60'
              : batch.grade === 'Spoiled'
                ? 'bg-accent/70 border-accent'
                : isWarm
                  ? 'bg-amber-400/75 border-amber-300'
                  : 'bg-light-primary/75 border-light-primary';
            return (
              <div
                key={idx}
                title={
                  batch
                    ? `${batch.label}: ${batch.weightKg} kg (${batch.coreTempC}°C · ${batch.grade})`
                    : `Rack #${idx + 1} empty`
                }
                className={`h-2 rounded-[2px] border ${slotClass}`}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between font-mono text-[10px] text-light-on-surface-variant tabular-nums">
          <span>
            Pre-Cooler Queue:{' '}
            <strong className={fieldWarmBatches.length > 0 ? 'text-amber-300' : 'text-light-primary'}>
              {fieldWarmBatches.length > 0
                ? `${fieldWarmBatches.length} field-warm (${Math.max(...fieldWarmBatches.map((b) => b.coreTempC)).toFixed(1)}°C)`
                : 'All crates cooled'}
            </strong>
          </span>
          <span>{warehouse.hydroCoolerOn ? 'Hydro-Cool Active' : 'Passive Pull-Down'}</span>
        </div>
      </section>

      {/* 1B. Active Transport Fleet & Indoor FPO Forklift Controls */}
      {fleetTelemetry && (
        <section className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Transport Fleet &amp; FPO Forklift
            </span>
            {onToggleAutoFleet && (
              <button
                type="button"
                aria-pressed={fleetTelemetry.autoFleet}
                onClick={onToggleAutoFleet}
                className={`ui-btn px-2 py-0.5 text-[10px] whitespace-nowrap ${
                  fleetTelemetry.autoFleet
                    ? 'ui-btn-subtle'
                    : 'ui-btn-surface text-light-on-surface-variant'
                }`}
              >
                Auto Fleet {fleetTelemetry.autoFleet ? 'On' : 'Off'}
              </button>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            {/* Indoor FPO Electric Forklift */}
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
              <div className="min-w-0">
                <div className="font-label text-[11px] text-light-on-surface truncate">
                  FPO 2.5T EV Forklift · {fleetTelemetry.forkliftPalletsMoved} moved
                </div>
                <div className="font-mono text-[10px] text-light-primary truncate tabular-nums">
                  {fleetTelemetry.forkliftStatus}
                </div>
              </div>
              {onFocusVehicle && (
                <button
                  type="button"
                  onClick={() => onFocusVehicle('forklift')}
                  className="ui-btn ui-btn-surface px-2 py-0.5 text-[10px] text-light-primary shrink-0"
                >
                  Follow
                </button>
              )}
            </div>

            {/* Farm-to-FPO Electric Cargo Shuttle */}
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
              <div className="min-w-0">
                <div className="font-label text-[11px] text-light-on-surface truncate">
                  Farm EV Shuttle · {fleetTelemetry.shuttleTrips} trips
                </div>
                <div className="font-mono text-[10px] text-sky-300 truncate tabular-nums">
                  {fleetTelemetry.shuttleStatus}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {onDispatchShuttle && (
                  <button
                    type="button"
                    onClick={onDispatchShuttle}
                    className="ui-btn ui-btn-surface px-1.5 py-0.5 text-[10px] text-light-on-surface hover:text-light-primary"
                  >
                    Send
                  </button>
                )}
                {onFocusVehicle && (
                  <button
                    type="button"
                    onClick={() => onFocusVehicle('farm-shuttle')}
                    className="ui-btn ui-btn-surface px-1.5 py-0.5 text-[10px] text-light-primary"
                  >
                    Follow
                  </button>
                )}
              </div>
            </div>

            {/* Cold-Chain Refrigerated Reefer Truck */}
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
              <div className="min-w-0">
                <div className="font-label text-[11px] text-light-on-surface truncate">
                  Cold-Chain Reefer · {fleetTelemetry.reeferDispatches} runs
                </div>
                <div className="font-mono text-[10px] text-amber-300 truncate tabular-nums">
                  {fleetTelemetry.reeferStatus}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {onDispatchReefer && (
                  <button
                    type="button"
                    onClick={onDispatchReefer}
                    className="ui-btn ui-btn-surface px-1.5 py-0.5 text-[10px] text-light-on-surface hover:text-light-primary"
                  >
                    Dispatch
                  </button>
                )}
                {onFocusVehicle && (
                  <button
                    type="button"
                    onClick={() => onFocusVehicle('reefer')}
                    className="ui-btn ui-btn-surface px-1.5 py-0.5 text-[10px] text-light-primary"
                  >
                    Follow
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. Harvest Readiness, Multi-Grade Preview & Live Market Ticker */}
      <section className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
        <div className="flex items-center justify-between font-mono text-mono-sm tabular-nums">
          <span className="text-light-on-surface-variant">Maturity ({liveRipeness})</span>
          <span className="text-light-primary">{readinessPct}%</span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-light-surface-container overflow-hidden">
          <div
            className="h-full bg-light-primary transition-all duration-300"
            style={{ width: `${readinessPct}%` }}
          />
        </div>

        {/* Multi-Grade Harvest Preview Bar */}
        <div className="flex flex-col gap-1 p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
          <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
            <span className="text-light-on-surface-variant">
              Projected Grade · {brixDeg.toFixed(1)}°Bx · {profile.defectLabel} {berRiskPct}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full overflow-hidden flex bg-light-surface-container">
            <div
              className="h-full bg-light-primary"
              style={{ width: `${gradeSplit.gradeAPct}%` }}
            />
            <div
              className="h-full bg-amber-300"
              style={{ width: `${gradeSplit.gradeBPct}%` }}
            />
            <div
              className="h-full bg-accent"
              style={{ width: `${gradeSplit.processingPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
            <span className="text-light-primary">
              A {gradeSplit.gradeAPct}% · ${pricePerKg('Grade A Export', modelId).toFixed(2)}/kg
            </span>
            <span className="text-amber-300">
              B {gradeSplit.gradeBPct}% · ${pricePerKg('Grade B Local', modelId).toFixed(2)}/kg
            </span>
            <span className="text-accent">
              Proc {gradeSplit.processingPct}% · ${pricePerKg('Processing', modelId).toFixed(2)}/kg
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onHarvest}
          className="ui-btn ui-btn-primary w-full py-2 px-3 text-label-md"
        >
          Harvest {cropName} Batch → Cold Room
        </button>
      </section>

      {/* 3. Live 14-Day Arrhenius Shelf-Life Curve */}
      <section className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            14-Day Arrhenius Shelf-Life
          </span>
          <span
            className={`font-mono text-[10px] tabular-nums ${
              day14Delta >= -3 ? 'text-light-primary' : 'text-accent'
            }`}
          >
            Day 14: {shelfCurve[shelfCurve.length - 1]?.currentQuality ?? 0}% vs Ideal{' '}
            {shelfCurve[shelfCurve.length - 1]?.idealQuality ?? 0}%
          </span>
        </div>
        <div className="rounded-sm bg-light-surface-container-low border border-light-outline-variant p-1.5">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-[88px] block"
            role="img"
            aria-label="14-day Arrhenius tomato shelf life curve"
          >
            {/* Horizontal reference lines */}
            {[100, 62, 35].map((q) => {
              const y = yForQ(q);
              return (
                <g key={q}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke="rgba(167,184,173,0.16)"
                    strokeDasharray={q === 35 ? '2 2' : undefined}
                  />
                  <text
                    x={padL - 4}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="8"
                    fill="#8ea196"
                    fontFamily="monospace"
                  >
                    {q}%
                  </text>
                </g>
              );
            })}
            {/* Ideal 12.5°C benchmark */}
            <polyline
              fill="none"
              stroke="#8ea196"
              strokeWidth="1.25"
              strokeDasharray="3 3"
              points={idealLine}
            />
            {/* Current chamber curve */}
            <polyline
              fill="none"
              stroke={isChillRisk ? '#7dd3fc' : isWarmRisk ? '#f59e0b' : '#34d399'}
              strokeWidth="2"
              points={currentLine}
            />
            {/* X-axis day ticks */}
            {[0, 4, 8, 14].map((d) => (
              <text
                key={d}
                x={xForDay(d)}
                y={svgH - 4}
                textAnchor="middle"
                fontSize="8"
                fill="#8ea196"
                fontFamily="monospace"
              >
                D{d}
              </text>
            ))}
          </svg>
          <div className="flex items-center justify-between font-mono text-[10px] text-light-on-surface-variant px-1 pt-0.5 tabular-nums">
            <span>
              Solid: {warehouse.chamberTempC.toFixed(1)}°C · Dashed: {profile.benchmarkLabel}
            </span>
            <span>35% = Spoil</span>
          </div>
        </div>

        {/* Chilling Injury Risk Meter for chill-sensitive crops */}
        {chillRiskPct > 0 && (
          <div className="flex flex-col gap-1 p-2 rounded-sm bg-light-surface-container-low border border-sky-400/40">
            <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
              <span className="text-sky-300">
                Chilling Injury Risk (&lt;{profile.chillThresholdC.toFixed(0)}°C)
              </span>
              <span className="text-sky-300">{chillRiskPct}% severity</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-light-surface-container overflow-hidden">
              <div
                className="h-full bg-sky-300 transition-all duration-300"
                style={{ width: `${chillRiskPct}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* 4. Cold-Room Live Scientific Telemetry */}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 border-t border-light-outline-variant tabular-nums">
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Chamber Temp</dt>
          <dd className={`font-mono text-mono-sm ${tempTone}`}>
            {warehouse.chamberTempC.toFixed(1)}°C
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Humidity (RH)</dt>
          <dd className="font-mono text-mono-sm text-sky-300">
            {warehouse.chamberRhPct.toFixed(0)}%
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Respiration</dt>
          <dd className="font-mono text-mono-sm text-light-on-surface">
            {warehouse.respirationMgCo2KgH} mg/kg·h
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Ethylene (C₂H₄)</dt>
          <dd className={`font-mono text-mono-sm ${warehouse.ethylenePpm > 1.8 ? 'text-accent' : 'text-light-primary'}`}>
            {warehouse.ethylenePpm.toFixed(2)} ppm
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Cooling Load</dt>
          <dd className="font-mono text-mono-sm text-light-on-surface">
            {warehouse.coolingLoadKw.toFixed(2)} kW · {warehouse.dailyEnergyKwh} kWh/d
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Dispatched</dt>
          <dd className="font-mono text-mono-sm text-light-primary">
            {warehouse.totalDispatchedKg} kg · ${warehouse.totalRevenueUsd}
          </dd>
        </div>
      </dl>

      {/* 5. Cold-Chain Setpoints & Equipment */}
      <section className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
        <label className="flex flex-col gap-1">
          <div className="flex justify-between font-mono text-mono-sm tabular-nums">
            <span className="text-light-on-surface-variant">
              Target Temp (ideal {profile.idealTempMinC}–{profile.idealTempMaxC}°C)
            </span>
            <span className={tempTone}>{warehouse.targetTempC.toFixed(1)}°C</span>
          </div>
          <div className="relative flex items-center py-0.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-2 rounded-sm bg-light-primary/20 border border-light-primary/40"
              style={{ left: `${tempOptLeft}%`, width: `${tempOptWidth}%` }}
            />
            <input
              type="range"
              min={0}
              max={22}
              step={0.5}
              value={warehouse.targetTempC}
              onChange={(e) => onChangeTargetTemp(Number(e.target.value))}
              className="agri-slider relative z-10 w-full cursor-pointer"
            />
          </div>
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between font-mono text-mono-sm tabular-nums">
            <span className="text-light-on-surface-variant">
              Target RH (ideal {profile.idealRhMinPct}–{profile.idealRhMaxPct}%)
            </span>
            <span className="text-sky-300">{warehouse.targetRhPct}%</span>
          </div>
          <div className="relative flex items-center py-0.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-2 rounded-sm bg-sky-300/20 border border-sky-300/40"
              style={{ left: `${rhOptLeft}%`, width: `${rhOptWidth}%` }}
            />
            <input
              type="range"
              min={65}
              max={96}
              step={1}
              value={warehouse.targetRhPct}
              onChange={(e) => onChangeTargetRh(Number(e.target.value))}
              className="agri-slider relative z-10 w-full cursor-pointer"
            />
          </div>
        </label>

        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          <button
            type="button"
            aria-pressed={warehouse.ethyleneScrubberOn}
            onClick={onToggleScrubber}
            className={`ui-btn px-2 py-1.5 text-label-sm whitespace-nowrap ${
              warehouse.ethyleneScrubberOn
                ? 'ui-btn-primary'
                : 'ui-btn-surface text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            C₂H₄ Scrubber {warehouse.ethyleneScrubberOn ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            aria-pressed={warehouse.hydroCoolerOn}
            onClick={onToggleHydroCooler}
            className={`ui-btn px-2 py-1.5 text-label-sm whitespace-nowrap ${
              warehouse.hydroCoolerOn
                ? 'ui-btn-primary'
                : 'ui-btn-surface text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Pre-Cooler {warehouse.hydroCoolerOn ? 'On' : 'Off'}
          </button>
        </div>

        <button
          type="button"
          aria-pressed={warehouse.autoSetupMode}
          onClick={onAutoSetup}
          className={`ui-btn w-full py-1.5 px-2.5 text-label-sm ${
            warehouse.autoSetupMode ? 'ui-btn-subtle' : 'ui-btn-surface hover:text-light-primary'
          }`}
        >
          {warehouse.autoSetupMode
            ? `Auto Setup Active (${profile.cropLabel})`
            : `Auto Setup (${profile.idealTempC.toFixed(1)}°C / ${profile.idealRhPct}% RH)`}
        </button>
        {warehouse.autoSetupMode && warehouse.lastAutoReason && (
          <p className="font-body text-[11px] leading-snug text-light-primary bg-[#141c17] border border-light-primary/30 rounded-md px-2.5 py-1.5">
            {warehouse.lastAutoReason}
          </p>
        )}
      </section>

      {/* 6. Stored Batches with Sell Now Value & Hold Outlook */}
      <section className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant">
        <span className="font-label text-label-sm text-light-on-surface-variant">
          Stored Batches ({warehouse.batches.length})
        </span>
        {warehouse.batches.length === 0 ? (
          <p className="font-body text-[11px] text-light-on-surface-variant">
            Cold room is empty — harvest a batch above to stock the racks.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto agri-scroll pr-0.5">
            {warehouse.batches.map((b) => {
              const bModel = b.modelId ?? modelId;
              const sellableKg = b.weightKg * (1 - b.weightLossPct / 100);
              const sellNowUsd = Math.round(sellableKg * pricePerKg(b.grade, bModel));
              const holdAdvice =
                b.grade === 'Spoiled'
                  ? 'Discard'
                  : b.shelfLifeDays < 2.5 || b.qualityPct < 70
                    ? 'Sell Now'
                    : `Hold ${b.shelfLifeDays}d`;
              const isWarmCrate = b.coreTempC > warehouse.chamberTempC + 2.0;

              return (
                <div
                  key={b.id}
                  className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-light-on-surface">
                      {b.label} · {b.weightKg} kg
                      {b.brixDeg ? ` · ${b.brixDeg}°Bx` : ''}
                    </span>
                    <span
                      className={`font-mono text-[10px] ${
                        b.grade === 'Grade A Export'
                          ? 'text-light-primary'
                          : b.grade === 'Grade B Local'
                            ? 'text-amber-300'
                            : 'text-accent'
                      }`}
                    >
                      {b.grade}
                    </span>
                  </div>
                  <div className="flex items-center justify-between font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                    <span>
                      {b.ripeness} ·{' '}
                      <span className={isWarmCrate ? 'text-amber-300' : ''}>{b.coreTempC}°C</span> · Loss{' '}
                      {b.weightLossPct}%
                    </span>
                    <span>{holdAdvice}</span>
                  </div>
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                      Q {Math.round(b.qualityPct)}% · Chill {b.chillingInjuryPct}% ·{' '}
                      <strong className="text-light-primary">${sellNowUsd}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onDispatch(b.id)}
                      className="ui-btn ui-btn-surface px-2 py-0.5 text-[10px] text-light-primary whitespace-nowrap"
                    >
                      Sell ${sellNowUsd}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 7. Cold-Chain P&L & Collapsible Dispatch Ledger */}
      <section className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Cold-Chain P&amp;L ($0.14/kWh)
          </span>
          <button
            type="button"
            onClick={() => setLedgerOpen((prev) => !prev)}
            className="font-mono text-[10px] text-light-primary hover:underline cursor-pointer"
          >
            {ledgerOpen ? 'Hide' : 'Ledger'} ({dispatchLog.length})
          </button>
        </div>

        <dl className="grid grid-cols-4 gap-1.5 p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant tabular-nums">
          <div>
            <dt className="font-mono text-[9px] text-light-on-surface-variant uppercase">Rev</dt>
            <dd className="font-mono text-[11px] text-light-primary">${warehouse.totalRevenueUsd}</dd>
          </div>
          <div>
            <dt className="font-mono text-[9px] text-light-on-surface-variant uppercase">Power</dt>
            <dd className="font-mono text-[11px] text-light-on-surface">${energyCost.toFixed(2)}</dd>
          </div>
          <div>
            <dt className="font-mono text-[9px] text-light-on-surface-variant uppercase">Net</dt>
            <dd
              className={`font-mono text-[11px] ${
                netProfitUsd >= 0 ? 'text-light-primary' : 'text-accent'
              }`}
            >
              {netProfitUsd >= 0 ? `+$${netProfitUsd.toFixed(0)}` : `-$${Math.abs(netProfitUsd).toFixed(0)}`}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[9px] text-light-on-surface-variant uppercase">Spoil</dt>
            <dd className={`font-mono text-[11px] ${spoiledKg > 0 ? 'text-accent' : 'text-light-on-surface-variant'}`}>
              {spoiledKg} kg
            </dd>
          </div>
        </dl>

        {ledgerOpen && (
          <div className="flex flex-col gap-1 max-h-36 overflow-y-auto agri-scroll pr-0.5">
            {dispatchLog.length === 0 ? (
              <p className="font-body text-[11px] text-light-on-surface-variant">
                No dispatched lots yet — sell a stored batch to record revenue.
              </p>
            ) : (
              dispatchLog.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-[10px] tabular-nums"
                >
                  <span className="text-light-on-surface truncate">
                    D{rec.day} · {rec.label} ({rec.weightKg}kg)
                  </span>
                  <span className="text-light-primary shrink-0">
                    ${rec.revenueUsd} @ ${rec.pricePerKg.toFixed(2)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* 8. Farmer Polyhouse Maintenance Checklist */}
      <section className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Farmer Cultivation Checklist
          </span>
          <span className="font-mono text-[10px] text-light-primary tabular-nums">
            {completedTasks}/{warehouse.maintenance.length}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          {warehouse.maintenance.map((t) => (
            <label
              key={t.id}
              title={t.benefit}
              className="flex items-start gap-2 text-[11px] font-body text-light-on-surface cursor-pointer select-none"
            >
              <input
                type="checkbox"
                checked={t.completed}
                onChange={() => onToggleTask(t.id)}
                className="mt-0.5 accent-teal-400 cursor-pointer"
              />
              <span className={t.completed ? 'line-through text-light-on-surface-variant' : ''}>
                {t.label}
              </span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
