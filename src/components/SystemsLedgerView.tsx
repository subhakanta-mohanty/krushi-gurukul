import { useMemo } from 'react';
import { AdvancedAgronomyMetrics } from '../simulation/advancedAgronomy';
import { computeExternalPhotosynthesis } from '../simulation/externalPhotosynthesis';
import {
  BiocontrolState,
  computeMicrogridAndEconomics,
  computePestDiseaseMetrics,
} from '../simulation/farmSystemsSuite';
import { WarehouseState } from '../simulation/postHarvestPhysics';
import { PhysicsSnapshot, SimulationState } from '../types/classroom';

interface SystemsLedgerViewProps {
  simState: SimulationState;
  physics: PhysicsSnapshot;
  adv: AdvancedAgronomyMetrics;
  warehouseState: WarehouseState;
  biocontrol: BiocontrolState;
  onToggleBiocontrol: (key: keyof BiocontrolState) => void;
  onInspectInterior3D: () => void;
  onOpenMicroscope: () => void;
}

const BIOCONTROL_CONTROLS: Array<{
  key: keyof BiocontrolState;
  label: string;
  agent: string;
  effect: string;
}> = [
  {
    key: 'stickyTrapsDeployed',
    label: 'Yellow Sticky Traps',
    agent: 'Chromotropic 3D Cards',
    effect: 'Monitors & reduces adult whitefly/thrips (-22%)',
  },
  {
    key: 'predatoryMitesActive',
    label: 'Predatory Mites',
    agent: 'Amblyseius swirskii',
    effect: 'Biological suppression of whitefly larvae (-58%)',
  },
  {
    key: 'airflowPurgeActive',
    label: 'Canopy Airflow Purge',
    agent: 'Boundary-Layer Drying',
    effect: 'Cuts leaf-wetness duration & Botrytis (-32%)',
  },
  {
    key: 'bioFungicideActive',
    label: 'Bio-Fungicide Spray',
    agent: 'Trichoderma / B. subtilis',
    effect: 'Suppresses Botrytis (-52%) & Powdery Mildew (-48%)',
  },
];

export function SystemsLedgerView({
  simState,
  physics,
  adv,
  warehouseState,
  biocontrol,
  onToggleBiocontrol,
  onInspectInterior3D,
  onOpenMicroscope,
}: SystemsLedgerViewProps) {
  const extPhoto = useMemo(
    () => computeExternalPhotosynthesis(physics, simState),
    [physics, simState],
  );
  const pest = useMemo(
    () => computePestDiseaseMetrics(physics, simState, adv, biocontrol),
    [physics, simState, adv, biocontrol],
  );
  const econ = useMemo(
    () => computeMicrogridAndEconomics(physics, simState, adv, extPhoto, warehouseState, biocontrol),
    [physics, simState, adv, extPhoto, warehouseState, biocontrol],
  );

  const riskTone =
    pest.riskTier === 'Outbreak'
      ? 'text-accent border-accent/60'
      : pest.riskTier === 'Watch'
        ? 'text-amber-300 border-amber-400/50'
        : 'text-light-primary border-light-primary/50';

  const maxPowerScale = Math.max(4.5, econ.solarGenKw, econ.totalLoadKw);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
      {/* LEFT 6 COLS: UPGRADE 5 — INTEGRATED PEST, DISEASE & BIOCONTROL LAB */}
      <section className="xl:col-span-6 p-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Integrated Pest, Fungal Disease &amp; Biocontrol Lab
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Live pathogen pressure driven by dew-point wetness, VPD, and temperature — synced to 3D sticky traps &amp; canopy shader.
            </p>
          </div>
          <span className={`font-mono text-[11px] uppercase px-2 py-0.5 rounded-sm border ${riskTone}`}>
            IPM Status: {pest.riskTier} ({pest.overallRiskPct}%)
          </span>
        </div>

        {/* 3 Pathogen / Insect Pressure Meters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
          {[
            { label: 'Botrytis Grey Mold', val: pest.botrytisPct, note: `Wetness ${pest.leafWetnessHrs} h/d` },
            { label: 'Powdery Mildew', val: pest.powderyMildewPct, note: `RH ${physics.climate.rhPct}%` },
            { label: 'Whitefly & Thrips', val: pest.whiteflyPct, note: `${pest.stickyTrapCountPerCard} caught/card` },
          ].map((m) => {
            const barCol = m.val >= 55 ? 'bg-accent' : m.val >= 30 ? 'bg-amber-400' : 'bg-light-primary';
            const txtCol = m.val >= 55 ? 'text-accent' : m.val >= 30 ? 'text-amber-300' : 'text-light-primary';
            return (
              <div
                key={m.label}
                className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-light-on-surface-variant">{m.label}</span>
                  <span className={`font-semibold ${txtCol}`}>{m.val}%</span>
                </div>
                <div className="w-full h-2 rounded-sm bg-light-surface-container overflow-hidden">
                  <div className={`h-full ${barCol} transition-all duration-200`} style={{ width: `${m.val}%` }} />
                </div>
                <span className="font-mono text-[10px] text-light-on-surface-variant">{m.note}</span>
              </div>
            );
          })}
        </div>

        {/* 4 Interactive Biocontrol Deployments */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Biological &amp; Environmental Interventions (Live 3D Sync)
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {BIOCONTROL_CONTROLS.map((item) => {
              const active = biocontrol[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleBiocontrol(item.key)}
                  className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                    active
                      ? 'bg-light-primary/12 border-light-primary text-light-on-surface'
                      : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant hover:border-light-outline'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface">{item.label}</span>
                    <span className={`font-mono text-[10px] uppercase ${active ? 'text-light-primary font-semibold' : 'text-light-on-surface-variant'}`}>
                      {active ? 'ACTIVE' : 'OFF'}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-amber-200/90">{item.agent}</span>
                  <span className="font-body text-[11px] leading-snug text-light-on-surface-variant">
                    {item.effect}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recommendation + 3D Inspection Actions */}
        <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/80 flex flex-col gap-2.5">
          <p className="font-body text-body-sm text-light-on-surface leading-relaxed">
            <strong className="font-mono text-[11px] text-light-primary mr-1.5">ADVISORY:</strong>
            {pest.recommendedAction}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onInspectInterior3D}
              className="ui-btn ui-btn-primary px-3 py-1 text-label-sm"
            >
              Inspect 3D Sticky Traps &amp; Canopy
            </button>
            <button
              type="button"
              onClick={onOpenMicroscope}
              className="ui-btn ui-btn-surface px-3 py-1 text-label-sm text-light-primary"
            >
              Open 3D Cellular Microscope
            </button>
          </div>
        </div>
      </section>

      {/* RIGHT 6 COLS: UPGRADE 6 — SOLAR MICROGRID, CARBON BALANCE & FARM ECONOMICS */}
      <section className="xl:col-span-6 p-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Solar Microgrid, Carbon Sink &amp; Farm Economics Ledger
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Coupled exterior PV array, 18 kWh LiFePO₄ battery, cold-room power draw, tree CO₂ sequestration, and seasonal P&amp;L.
            </p>
          </div>
          <span
            className={`font-mono text-[11px] px-2 py-0.5 rounded-sm border tabular-nums ${
              econ.netCarbonBalanceKgDay >= 0
                ? 'border-light-primary/60 text-light-primary'
                : 'border-amber-400/60 text-amber-300'
            }`}
          >
            {econ.netCarbonBalanceKgDay >= 0 ? 'Net Carbon Sink' : 'Net Emitter'} ({econ.netCarbonBalanceKgDay >= 0 ? '+' : ''}
            {econ.netCarbonBalanceKgDay} kg CO₂/d)
          </span>
        </div>

        {/* Live Microgrid Power Bars */}
        <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/80 flex flex-col gap-2.5 tabular-nums">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
            <div>
              <span className="text-light-on-surface-variant block text-[10px]">Solar PV Output</span>
              <span className="text-amber-300 text-[15px] font-semibold">{econ.solarGenKw} kW</span>
            </div>
            <div>
              <span className="text-light-on-surface-variant block text-[10px]">Total Farm Load</span>
              <span className="text-sky-300 text-[15px] font-semibold">{econ.totalLoadKw} kW</span>
            </div>
            <div>
              <span className="text-light-on-surface-variant block text-[10px]">Battery SoC (18 kWh)</span>
              <span className="text-light-primary text-[15px] font-semibold">{econ.batterySocPct}%</span>
            </div>
            <div>
              <span className="text-light-on-surface-variant block text-[10px]">Net Grid Flow</span>
              <span className={econ.netGridKw >= 0 ? 'text-light-primary text-[15px] font-semibold' : 'text-amber-300 text-[15px] font-semibold'}>
                {econ.netGridKw >= 0 ? `+${econ.netGridKw}` : econ.netGridKw} kW
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 font-mono text-[10px]">
            <div className="flex items-center gap-2">
              <span className="w-24 text-light-on-surface-variant">PV Generation</span>
              <div className="flex-1 h-2 bg-light-surface-container rounded-sm overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.min(100, (econ.solarGenKw / maxPowerScale) * 100)}%` }}
                />
              </div>
              <span className="w-14 text-right text-amber-300">{econ.solarGenKw} kW</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-24 text-light-on-surface-variant">Polyhouse + Cold</span>
              <div className="flex-1 h-2 bg-light-surface-container rounded-sm overflow-hidden flex">
                <div
                  className="h-full bg-sky-400"
                  style={{ width: `${Math.min(100, (econ.polyhouseLoadKw / maxPowerScale) * 100)}%` }}
                />
                <div
                  className="h-full bg-violet-400"
                  style={{ width: `${Math.min(100, (econ.coldRoomLoadKw / maxPowerScale) * 100)}%` }}
                />
              </div>
              <span className="w-14 text-right text-sky-300">{econ.totalLoadKw} kW</span>
            </div>
            <div className="flex justify-between text-light-on-surface-variant pt-0.5">
              <span>Polyhouse {econ.polyhouseLoadKw} kW · Cold Room {econ.coldRoomLoadKw} kW</span>
              <span>Solar Self-Sufficiency: {econ.solarSelfSufficiencyPct}%</span>
            </div>
          </div>
        </div>

        {/* Carbon Ledger Row */}
        <dl className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
          <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
            <dt className="text-[10px] text-light-on-surface-variant">External Trees Sink</dt>
            <dd className="text-light-primary text-[14px] font-semibold mt-0.5">
              +{econ.shelterbeltSequestrationKgDay} kg/d
            </dd>
          </div>
          <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
            <dt className="text-[10px] text-light-on-surface-variant">Crop CO₂ Fixation</dt>
            <dd className="text-emerald-300 text-[14px] font-semibold mt-0.5">
              +{econ.cropCarbonFixationKgDay} kg/d
            </dd>
          </div>
          <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
            <dt className="text-[10px] text-light-on-surface-variant">Grid Power CO₂</dt>
            <dd className="text-amber-300 text-[14px] font-semibold mt-0.5">
              −{econ.gridCarbonKgDay} kg/d
            </dd>
          </div>
        </dl>

        {/* Seasonal Farm Economics P&L Table (240 m² Unit) */}
        <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/80 flex flex-col gap-2 tabular-nums">
          <div className="flex items-center justify-between font-mono text-[11px] border-b border-light-outline-variant/70 pb-1.5">
            <span className="text-light-on-surface-variant uppercase">Seasonal Economics (240 m² Cycle)</span>
            <span className="text-light-primary font-semibold">ROI {econ.roiPct}%</span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[11px]">
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Projected Yield</span>
              <span className="text-light-on-surface">{econ.projectedYieldKg.toLocaleString()} kg</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Gross Revenue</span>
              <span className="text-light-primary">₹{econ.grossRevenueInr.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Water &amp; Fertigation</span>
              <span className="text-light-on-surface">₹{econ.waterAndFertCostInr.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">Net Power Cost</span>
              <span className="text-light-on-surface">₹{econ.energyCostInr.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-light-on-surface-variant">IPM &amp; Operations</span>
              <span className="text-light-on-surface">₹{econ.biocontrolAndOpsCostInr.toLocaleString()}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span className="text-light-on-surface">Net Cycle Profit</span>
              <span className={econ.netProfitInr >= 0 ? 'text-light-primary' : 'text-accent'}>
                ₹{econ.netProfitInr.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
