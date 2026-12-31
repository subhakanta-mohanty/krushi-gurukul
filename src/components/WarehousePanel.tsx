import {
  getHarvestReadinessPct,
  getRipenessFromGrowth,
  WarehouseState,
} from '../simulation/postHarvestPhysics';
import { PhysicsSnapshot } from '../types/classroom';

interface WarehousePanelProps {
  physics: PhysicsSnapshot;
  warehouse: WarehouseState;
  cropName: string;
  onHarvest: () => void;
  onDispatch: (batchId: string) => void;
  onToggleTask: (taskId: string) => void;
  onChangeTargetTemp: (tempC: number) => void;
  onChangeTargetRh: (rhPct: number) => void;
  onToggleScrubber: () => void;
  onToggleHydroCooler: () => void;
  onAutoSetup: () => void;
  onFocusWarehouse: () => void;
}

export function WarehousePanel({
  physics,
  warehouse,
  cropName,
  onHarvest,
  onDispatch,
  onToggleTask,
  onChangeTargetTemp,
  onChangeTargetRh,
  onToggleScrubber,
  onToggleHydroCooler,
  onAutoSetup,
  onFocusWarehouse,
}: WarehousePanelProps) {
  const readinessPct = getHarvestReadinessPct(physics);
  const liveRipeness = getRipenessFromGrowth(physics.growthProgress);
  const isChillRisk = warehouse.targetTempC < 10;
  const isWarmRisk = warehouse.targetTempC > 16;
  const completedTasks = warehouse.maintenance.filter((t) => t.completed).length;

  const tempTone = isChillRisk
    ? 'text-sky-300'
    : isWarmRisk
      ? 'text-accent'
      : 'text-light-primary';

  return (
    <div className="flex flex-col gap-3.5">
      {/* Header + 3D Warehouse Fly-To */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant">
        <div>
          <h2 className="font-label text-label-md text-light-on-surface">
            FPO Cold-Storage Factory
          </h2>
          <p className="font-body text-[11px] text-light-on-surface-variant">
            120 MT packhouse · {warehouse.batches.length} active batches
          </p>
        </div>
        <button
          type="button"
          onClick={onFocusWarehouse}
          className="px-2.5 py-1 rounded-sm font-label text-label-sm bg-light-surface-container border border-light-outline-variant text-light-primary hover:bg-light-surface-container-high transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          View 3D
        </button>
      </div>

      {/* 1. Harvest Readiness & Trigger */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between font-mono text-mono-sm tabular-nums">
          <span className="text-light-on-surface-variant">Crop Maturity ({liveRipeness})</span>
          <span className="text-light-primary">{readinessPct}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
          <div
            className="h-full bg-light-primary transition-all duration-300"
            style={{ width: `${readinessPct}%` }}
          />
        </div>
        <button
          type="button"
          onClick={onHarvest}
          className="w-full py-1.5 px-3 rounded-sm font-label text-label-md bg-light-primary text-light-on-primary hover:opacity-90 transition-opacity cursor-pointer"
        >
          Harvest {cropName} Batch → Cold Room
        </button>
      </section>

      {/* 2. Cold-Room Live Scientific Telemetry */}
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
            {warehouse.coolingLoadKw.toFixed(2)} kW ({warehouse.dailyEnergyKwh} kWh/d)
          </dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Dispatched Sales</dt>
          <dd className="font-mono text-mono-sm text-light-primary">
            ${warehouse.totalRevenueUsd} ({warehouse.totalDispatchedKg} kg)
          </dd>
        </div>
      </dl>

      {/* 3. Cold-Chain Setpoints & Equipment */}
      <section className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
        <label className="flex flex-col gap-1">
          <div className="flex justify-between font-mono text-mono-sm tabular-nums">
            <span className="text-light-on-surface-variant">Target Temp (ideal 12–13°C)</span>
            <span className={tempTone}>{warehouse.targetTempC.toFixed(1)}°C</span>
          </div>
          <input
            type="range"
            min={6}
            max={22}
            step={0.5}
            value={warehouse.targetTempC}
            onChange={(e) => onChangeTargetTemp(Number(e.target.value))}
            className="w-full accent-teal-400 cursor-pointer"
          />
          {isChillRisk && (
            <span className="font-body text-[11px] text-sky-300">
              Below 10°C causes tomato chilling injury &amp; uneven ripening.
            </span>
          )}
          {isWarmRisk && (
            <span className="font-body text-[11px] text-accent">
              High temp accelerates Arrhenius respiration &amp; cuts shelf life.
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1">
          <div className="flex justify-between font-mono text-mono-sm tabular-nums">
            <span className="text-light-on-surface-variant">Target RH (ideal 88–92%)</span>
            <span className="text-sky-300">{warehouse.targetRhPct}%</span>
          </div>
          <input
            type="range"
            min={65}
            max={96}
            step={1}
            value={warehouse.targetRhPct}
            onChange={(e) => onChangeTargetRh(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </label>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            aria-pressed={warehouse.ethyleneScrubberOn}
            onClick={onToggleScrubber}
            className={`px-2 py-1 rounded-sm font-label text-label-sm border transition-colors cursor-pointer ${
              warehouse.ethyleneScrubberOn
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
            }`}
          >
            C₂H₄ Scrubber {warehouse.ethyleneScrubberOn ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            aria-pressed={warehouse.hydroCoolerOn}
            onClick={onToggleHydroCooler}
            className={`px-2 py-1 rounded-sm font-label text-label-sm border transition-colors cursor-pointer ${
              warehouse.hydroCoolerOn
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
            }`}
          >
            Pre-Cooler {warehouse.hydroCoolerOn ? 'On' : 'Off'}
          </button>
        </div>

        <button
          type="button"
          aria-pressed={warehouse.autoSetupMode}
          onClick={onAutoSetup}
          className={`w-full py-1.5 px-2.5 rounded-sm font-label text-label-sm border transition-colors cursor-pointer ${
            warehouse.autoSetupMode
              ? 'bg-teal-500/20 text-light-primary border-light-primary'
              : 'bg-light-surface-container text-light-on-surface border-light-outline-variant hover:border-light-primary'
          }`}
        >
          {warehouse.autoSetupMode ? 'Auto Setup Active (USDA Tomato)' : 'Auto Setup Optimal Environment'}
        </button>
        {warehouse.autoSetupMode && warehouse.lastAutoReason && (
          <p className="font-body text-[11px] leading-snug text-light-primary bg-light-surface-container-low border border-light-primary/30 rounded-sm px-2 py-1">
            {warehouse.lastAutoReason}
          </p>
        )}
      </section>

      {/* 4. Stored Cold-Room Batches */}
      <section className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant">
        <span className="font-label text-label-sm text-light-on-surface-variant">
          Stored Tomato Batches ({warehouse.batches.length})
        </span>
        {warehouse.batches.length === 0 ? (
          <p className="font-body text-[11px] text-light-on-surface-variant">
            Cold room is empty — harvest a batch above to stock the racks.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto agri-scroll pr-0.5">
            {warehouse.batches.map((b) => (
              <div
                key={b.id}
                className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm text-light-on-surface">
                    {b.label} · {b.weightKg} kg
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
                    {b.ripeness} · {b.coreTempC}°C · Loss {b.weightLossPct}%
                  </span>
                  <span>{b.shelfLifeDays}d left</span>
                </div>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="font-mono text-[10px] text-light-on-surface-variant">
                    Q {Math.round(b.qualityPct)}% · Chill {b.chillingInjuryPct}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onDispatch(b.id)}
                    className="px-2 py-0.5 rounded-sm font-label text-[10px] border border-light-outline-variant text-light-primary hover:bg-light-surface-container cursor-pointer"
                  >
                    Dispatch / Sell
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. Farmer Polyhouse Maintenance Checklist */}
      <section className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant">
        <div className="flex items-center justify-between">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Farmer Cultivation Checklist
          </span>
          <span className="font-mono text-[10px] text-light-primary">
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
