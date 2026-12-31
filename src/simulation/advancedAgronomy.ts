import { PhysicsSnapshot, SimulationState } from '../types/classroom';

export type FaultMode =
  | 'none'
  | 'clogged-emitter'
  | 'low-pressure'
  | 'high-ec-spike'
  | 'fan-failure';

export interface ScientificOverlayOptions {
  showThermalRibbon: boolean;
  showPipePressure: boolean;
  showSoilSlice: boolean;
  soilSliceZ: number; // -1..1 normalized front-to-back across beds
  faultMode: FaultMode;
}

export interface AdvancedAgronomyMetrics {
  osmoticKpa: number;
  totalWaterPotentialKpa: number;
  leafTempC: number;
  leafAirDeltaC: number;
  stomatalConductance: number; // mol m-2 s-1 (approx 0.04..0.55)
  botrytisRiskPct: number; // 0..100
  botrytisStatus: 'Low' | 'Watch' | 'High';
  inletBar: number;
  endCapBar: number;
  headLossBar: number;
  emissionUniformityPct: number; // 0..100%
  wueGPerL: number; // g fresh yield per L applied
  nutrientUptakePct: number; // 0..100%
  brixDeg: number; // Sugar solids (°Bx)
  fruitSetPct: number; // Pollination fruit-set %
  berRiskPct: number; // Blossom-End Rot risk %
  difC: number; // Estimated day-night differential (°C)
  kCaRatio: number; // Root-zone K:Ca antagonism ratio
  pestRiskPct: number; // Tuta absoluta / thrips pressure %
  leachatePct: number; // Lysimeter drain fraction %
  limitingFactor: string;
  faultSummary: string | null;
}

export const FAULT_OPTIONS: Array<{ id: FaultMode; label: string; hint: string }> = [
  { id: 'none', label: 'Normal', hint: 'All systems nominal' },
  { id: 'clogged-emitter', label: 'Clogged Line', hint: 'Biofilm blockage in rear lateral' },
  { id: 'low-pressure', label: 'Low PSI', hint: 'Pump bypass / inlet head drop' },
  { id: 'high-ec-spike', label: 'Salt Spike', hint: 'Fertilizer injector overdose (osmotic shock)' },
  { id: 'fan-failure', label: 'Fan Trip', hint: 'Exhaust fans offline (heat + Botrytis risk)' },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Computes mechanistic plant-water-atmosphere & hydraulic diagnostics
 * on top of the core van Genuchten soil physics snapshot.
 * Pure function — zero mutation of physics state.
 */
export function computeAdvancedAgronomy(
  physics: PhysicsSnapshot,
  simState: SimulationState,
  faultMode: FaultMode,
  maintenanceCompletedCount = 0,
): AdvancedAgronomyMetrics {
  const clim = physics.climate;

  // Effective EC & fault perturbations (without mutating persisted history)
  const effectiveEc =
    faultMode === 'high-ec-spike' ? Math.min(6.4, physics.ecDsM + 2.8) : physics.ecDsM;

  // 1. Osmotic potential (van't Hoff soil-solution approximation: ~ -36 kPa per dS/m)
  // Slightly concentrated as root-zone VWC dries below 30%
  const dryConcFactor = clamp(30 / Math.max(12, physics.loamVwc), 0.85, 1.8);
  const osmoticKpa = Math.round(-36 * effectiveEc * dryConcFactor);
  const totalWaterPotentialKpa = Math.round(physics.matricKpa + osmoticKpa);

  // 2. Stomatal conductance (Jarvis-Stewart simplified response to PAR, VPD, CO2, and psi_total)
  const parResp = clim.parUmol / (clim.parUmol + 260);
  const vpdResp = clamp(1.0 - Math.max(0, clim.vpdKpa - 1.15) * 0.34, 0.22, 1.0);
  const psiResp = clamp(1.0 - Math.max(0, Math.abs(totalWaterPotentialKpa) - 95) / 380, 0.2, 1.0);
  const co2Resp = clamp(1.0 - Math.max(0, clim.co2Ppm - 450) * 0.00018, 0.78, 1.05);
  const stomatalConductance = Number(
    clamp(0.04 + 0.5 * parResp * vpdResp * psiResp * co2Resp, 0.04, 0.56).toFixed(2),
  );

  // 3. Leaf energy balance: T_leaf vs T_air (radiation heating minus transpiration cooling)
  const effectiveTempC =
    faultMode === 'fan-failure' ? clim.tempC + 4.8 : clim.tempC;
  const effectiveRhPct =
    faultMode === 'fan-failure' ? Math.min(98, clim.rhPct + 14) : clim.rhPct;
  const radHeatC = (clim.parUmol / 1100) * 3.8;
  const evapCoolC = stomatalConductance * Math.max(0.25, clim.vpdKpa) * 9.2;
  const boundaryFactor = clim.hafActive && faultMode !== 'fan-failure' ? 0.82 : 1.08;
  const leafAirDeltaC = Number(clamp((radHeatC - evapCoolC) * boundaryFactor, -4.6, 5.4).toFixed(1));
  const leafTempC = Number((effectiveTempC + leafAirDeltaC).toFixed(1));

  // 4. Botrytis / powdery mildew spore risk driven by dew-point spread, RH, condensation & airflow
  const dewSpreadC = Math.max(0, effectiveTempC - clim.dewPointC);
  const wetnessScore = clamp((effectiveRhPct - 62) * 1.9, 0, 56);
  const dewScore = clamp((3.2 - dewSpreadC) * 11.5, 0, 28);
  const condScore = clamp(clim.condensationGhr * 1.8, 0, 24);
  const airflowMitigation =
    faultMode === 'fan-failure'
      ? -18
      : (clim.hafActive ? 14 : 0) + (clim.fansActive ? 16 : 0) + (clim.ventOpen ? 10 : 0);
  const botrytisRiskPct = Math.round(clamp(wetnessScore + dewScore + condScore - airflowMitigation, 4, 98));
  const botrytisStatus: 'Low' | 'Watch' | 'High' =
    botrytisRiskPct >= 62 ? 'High' : botrytisRiskPct >= 34 ? 'Watch' : 'Low';

  // 5. Drip lateral hydraulics (Hazen-Williams friction head loss along ~4.5m lateral)
  const baseInletBar = physics.irrigationActive
    ? 0.95 + (simState.flow / 5.0) * 0.85
    : 0.12;
  const inletBar = Number(
    clamp(faultMode === 'low-pressure' ? baseInletBar * 0.44 : baseInletBar, 0.08, 2.2).toFixed(2),
  );
  const rawHeadLoss = physics.irrigationActive
    ? Math.pow(simState.flow / 2.4, 1.85) * 0.16
    : 0.0;
  const headLossBar = Number(
    clamp(
      faultMode === 'clogged-emitter'
        ? rawHeadLoss * 2.6 + 0.38
        : faultMode === 'low-pressure'
          ? rawHeadLoss * 1.55 + 0.18
          : rawHeadLoss,
      0.0,
      Math.max(0.0, inletBar - 0.06),
    ).toFixed(2),
  );
  const endCapBar = Number(Math.max(0.06, inletBar - headLossBar).toFixed(2));
  const baseEu = 97.5 - headLossBar * 18;
  const emissionUniformityPct = Math.round(
    clamp(
      faultMode === 'clogged-emitter'
        ? baseEu - 32
        : faultMode === 'low-pressure'
          ? baseEu - 14
          : baseEu,
      38,
      98,
    ),
  );

  // 6. Water Use Efficiency (g fresh yield per L water applied; canopy ~ 8 m2)
  const totalYieldG = Math.max(0, physics.biomassKgSqM * 1000 * 8.0);
  const wueGPerL = Number(
    clamp(totalYieldG / Math.max(12, physics.appliedLiters), 0, 140).toFixed(1),
  );

  // 7. pH nutrient lockout & effective uptake efficiency (ideal band ~ 5.8..6.4)
  const phDist =
    physics.rootPh < 5.7
      ? 5.7 - physics.rootPh
      : physics.rootPh > 6.5
        ? physics.rootPh - 6.5
        : 0;
  const saltPenalty = effectiveEc > 2.8 ? (effectiveEc - 2.8) * 14 : 0;
  const oxygenPenalty = physics.rootOxygenPct < 58 ? (58 - physics.rootOxygenPct) * 0.9 : 0;
  const nutrientUptakePct = Math.round(clamp(98 - phDist * 28 - saltPenalty - oxygenPenalty, 22, 99));

  // 8. Tomato fruit quality: Brix (°Bx sugar solids) responds positively to moderate EC & high DLI
  const brixDeg = Number(
    clamp(4.1 + (effectiveEc - 1.2) * 0.72 + (clim.dliMolSqM / 22) * 0.95 - (physics.loamVwc > 39 ? 0.35 : 0), 3.6, 8.2).toFixed(1),
  );

  // 9. Pollination / fruit-set % (optimal RH 50..70%, mild temp, active airflow/bees)
  const rhPollPenalty =
    effectiveRhPct < 42
      ? (42 - effectiveRhPct) * 1.4
      : effectiveRhPct > 78
        ? (effectiveRhPct - 78) * 1.5
        : 0;
  const heatPollPenalty = effectiveTempC > 29 ? (effectiveTempC - 29) * 5.2 : 0;
  const airflowBonus = clim.hafActive && faultMode !== 'fan-failure' ? 6 : 0;
  const fruitSetPct = Math.round(clamp(93 + airflowBonus - rhPollPenalty - heatPollPenalty, 34, 98));

  // 10. Blossom-End Rot (BER) risk driven by low Ca flow, high EC, & VPD spikes
  const caBase = physics.calciumStatus === 'Optimal' ? 8 : physics.calciumStatus === 'Low Ca Flow' ? 36 : 54;
  const berVpd = Math.max(0, clim.vpdKpa - 1.3) * 18;
  const berEc = Math.max(0, effectiveEc - 2.4) * 14;
  const berRiskPct = Math.round(clamp(caBase + berVpd + berEc, 4, 96));

  // 11. Estimated day-night differential (DIF) & K:Ca balance
  const difC = Number(clamp((effectiveTempC - clim.outsideTempC) * 0.8 + 4.8 - (clim.thermalBlanketActive ? 1.5 : 0), -2, 12).toFixed(1));
  const kCaRatio = Number(
    clamp(1.55 + Math.max(0, effectiveEc - 1.8) * 0.32 + (physics.calciumStatus !== 'Optimal' ? 0.55 : 0), 1.1, 3.6).toFixed(2),
  );

  // 12. IPM pest risk (Tuta absoluta / thrips / whitefly) reduced by farmer scouting & pruning tasks
  const warmPestBase = clamp((effectiveTempC - 16) * 2.4 + (effectiveRhPct > 75 ? 10 : 0), 8, 58);
  const maintenanceMitigation = Math.min(34, maintenanceCompletedCount * 9);
  const pestRiskPct = Math.round(clamp(warmPestBase + (faultMode === 'fan-failure' ? 14 : 0) - maintenanceMitigation, 5, 92));

  // 13. Lysimeter leachate fraction % (commercial drip target: 20-30%)
  const leachatePct = physics.infiltrationMmHr > 0.05
    ? Math.round(clamp((physics.drainageMmHr / Math.max(0.2, physics.infiltrationMmHr)) * 100, 0, 68))
    : 0;

  // Identify primary limiting agronomic factor
  let limitingFactor = 'Balanced';
  if (faultMode === 'high-ec-spike' || effectiveEc > 3.2) {
    limitingFactor = 'Osmotic Salt Stress';
  } else if (faultMode === 'fan-failure') {
    limitingFactor = 'Stagnant Heat / Humidity';
  } else if (faultMode === 'clogged-emitter') {
    limitingFactor = 'Lateral Clog (Low EU%)';
  } else if (faultMode === 'low-pressure') {
    limitingFactor = 'Low Manifold Head';
  } else if (botrytisStatus === 'High') {
    limitingFactor = 'Leaf Wetness / Botrytis';
  } else if (phDist > 0.35) {
    limitingFactor = physics.rootPh < 5.7 ? 'Acidic pH Lockout' : 'Alkaline pH Lockout';
  } else if (physics.rootOxygenPct < 55) {
    limitingFactor = 'Root Hypoxia (Low O₂)';
  } else if (totalWaterPotentialKpa < -180) {
    limitingFactor = 'Water Potential Deficit';
  } else if (clim.vpdKpa > 1.8) {
    limitingFactor = 'High VPD Stomatal Closure';
  }

  let faultSummary: string | null = null;
  if (faultMode === 'clogged-emitter') {
    faultSummary = 'Rear drip lateral restricted — end-cap pressure dropped sharply and EU% fell below safe range.';
  } else if (faultMode === 'low-pressure') {
    faultSummary = 'Booster discharge pressure degraded — inspect bypass valve, suction screen, and pump power.';
  } else if (faultMode === 'high-ec-spike') {
    faultSummary = 'A/B injector overdose spiked osmotic potential — flush beds with clean rainwater to protect roots.';
  } else if (faultMode === 'fan-failure') {
    faultSummary = 'Exhaust fans tripped offline — canopy temperature and Botrytis condensation risk are climbing rapidly.';
  }

  return {
    osmoticKpa,
    totalWaterPotentialKpa,
    leafTempC,
    leafAirDeltaC,
    stomatalConductance,
    botrytisRiskPct,
    botrytisStatus,
    inletBar,
    endCapBar,
    headLossBar,
    emissionUniformityPct,
    wueGPerL,
    nutrientUptakePct,
    brixDeg,
    fruitSetPct,
    berRiskPct,
    difC,
    kCaRatio,
    pestRiskPct,
    leachatePct,
    limitingFactor,
    faultSummary,
  };
}
