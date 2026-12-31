import { useMemo, useState } from 'react';
import {
  computeAdvancedAgronomy,
  FAULT_OPTIONS,
  FaultMode,
  ScientificOverlayOptions,
} from '../simulation/advancedAgronomy';
import { PhysicsSnapshot, SimulationState } from '../types/classroom';

interface ScientificLabPanelProps {
  simState: SimulationState;
  physics: PhysicsSnapshot;
  overlays: ScientificOverlayOptions;
  maintenanceCompletedCount?: number;
  onChange: (next: ScientificOverlayOptions) => void;
}

export function ScientificLabPanel({
  simState,
  physics,
  overlays,
  maintenanceCompletedCount = 0,
  onChange,
}: ScientificLabPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const isNft = simState.modelId === 'hydroponic-nft';
  const isOpenFurrow = simState.modelId === 'open-furrow';

  const metrics = useMemo(
    () => computeAdvancedAgronomy(physics, simState, overlays.faultMode, maintenanceCompletedCount),
    [physics, simState, overlays.faultMode, maintenanceCompletedCount],
  );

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

  return (
    <section
      aria-label="Scientific diagnostics and fault lab"
      className="pt-3 border-t border-light-outline-variant flex flex-col gap-2.5"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center justify-between text-left cursor-pointer"
      >
        <span className="font-label text-label-md text-light-on-surface">
          Scientific Lab &amp; Faults
        </span>
        <span className="material-symbols-outlined text-body-md text-light-on-surface-variant">
          {expanded ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {expanded && (
        <div className="flex flex-col gap-3">
          {/* Live Plant-Water-Atmosphere & Hydraulic Metrics */}
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 tabular-nums">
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
                Leaf ΔT · gs
              </dt>
              <dd className="font-mono text-mono-sm text-light-on-surface">
                {metrics.leafTempC}°C ({metrics.leafAirDeltaC >= 0 ? '+' : ''}
                {metrics.leafAirDeltaC}) · {metrics.stomatalConductance}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Botrytis Risk
              </dt>
              <dd className={`font-mono text-mono-sm ${botrytisTone}`}>
                {metrics.botrytisRiskPct}% · {metrics.botrytisStatus}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Emitter EU%
              </dt>
              <dd className={`font-mono text-mono-sm ${euTone}`}>
                {metrics.emissionUniformityPct}% ({metrics.inletBar}→{metrics.endCapBar} bar)
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                WUE · Uptake
              </dt>
              <dd className="font-mono text-mono-sm text-light-on-surface">
                {metrics.wueGPerL} g/L · {metrics.nutrientUptakePct}%
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Limiting Factor
              </dt>
              <dd className="font-mono text-mono-sm text-light-primary truncate" title={metrics.limitingFactor}>
                {metrics.limitingFactor}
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
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                BER Risk · K:Ca
              </dt>
              <dd className={`font-mono text-mono-sm ${metrics.berRiskPct >= 40 ? 'text-accent' : 'text-light-primary'}`}>
                {metrics.berRiskPct}% · {metrics.kCaRatio}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                IPM Pest · DIF
              </dt>
              <dd className={`font-mono text-mono-sm ${metrics.pestRiskPct >= 45 ? 'text-accent' : 'text-light-on-surface'}`}>
                {metrics.pestRiskPct}% · {metrics.difC >= 0 ? '+' : ''}{metrics.difC}°C
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Lysimeter Drain
              </dt>
              <dd className="font-mono text-mono-sm text-sky-300">
                {metrics.leachatePct}% <span className="text-light-on-surface-variant">(tgt 20–30%)</span>
              </dd>
            </div>
          </dl>

          {/* 3D Diagnostic Overlay Toggles */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              3D Diagnostic Overlays
            </span>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                disabled={isOpenFurrow}
                aria-pressed={overlays.showThermalRibbon}
                onClick={() => patch({ showThermalRibbon: !overlays.showThermalRibbon })}
                className={`px-1.5 py-1 rounded-sm font-label text-label-sm border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  overlays.showThermalRibbon
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
                }`}
              >
                Thermal
              </button>
              <button
                type="button"
                disabled={isNft}
                aria-pressed={overlays.showPipePressure}
                onClick={() => patch({ showPipePressure: !overlays.showPipePressure })}
                className={`px-1.5 py-1 rounded-sm font-label text-label-sm border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  overlays.showPipePressure
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
                }`}
              >
                Pipe PSI
              </button>
              <button
                type="button"
                disabled={isNft}
                aria-pressed={overlays.showSoilSlice}
                onClick={() => patch({ showSoilSlice: !overlays.showSoilSlice })}
                className={`px-1.5 py-1 rounded-sm font-label text-label-sm border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  overlays.showSoilSlice
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
                }`}
              >
                Soil Slice
              </button>
            </div>

            {overlays.showSoilSlice && !isNft && (
              <label className="flex flex-col gap-1 pt-1">
                <div className="flex justify-between font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  <span>Slice Depth (Z)</span>
                  <span>{(overlays.soilSliceZ * 2.15).toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  min={-0.95}
                  max={0.95}
                  step={0.05}
                  value={overlays.soilSliceZ}
                  onChange={(e) => patch({ soilSliceZ: Number(e.target.value) })}
                  className="w-full accent-teal-400 cursor-pointer"
                />
              </label>
            )}
          </div>

          {/* Interactive Fault Injection */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Fault Injection Lab
            </span>
            <div className="flex flex-wrap gap-1">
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
                    className={`px-2 py-1 rounded-sm font-label text-label-sm border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? isFault
                          ? 'bg-accent text-light-surface border-accent'
                          : 'bg-light-primary text-light-on-primary border-light-primary'
                        : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
            {metrics.faultSummary && (
              <p className="font-body text-[11px] leading-snug text-accent bg-light-surface-container-low border border-accent/40 rounded-sm px-2 py-1.5">
                {metrics.faultSummary}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
