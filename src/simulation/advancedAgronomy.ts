import { PhysicsSnapshot, SimulationState } from '../types/classroom';
import { getEffectiveSubstrateProfile } from './soilPhysics';
import {
  computeFao56PenmanMonteith,
  computeFeddesRootUptakeFactor,
  computeFvcbPhotosynthesis,
  computeGreenhouseEnergyBudget,
  computeLeafEnergyBalance,
  computePipeHydraulicsDarcyWeisbach,
  computePsychrometrics,
  computeSoilThermalAndPhaseProfile,
  FvcbPhotosynthesisResult,
  GreenhouseEnergyBudget,
  LeafEnergyBalanceResult,
  PenmanMonteithResult,
  PipeHydraulicsResult,
  PsychrometricState,
  SoilPhaseProfile,
  SoilThermalProfile,
} from './scientificPhysics';

export type FaultMode =
  | 'none'
  | 'clogged-emitter'
  | 'low-pressure'
  | 'high-ec-spike'
  | 'fan-failure';

export type SoilOverlayMode = 'moisture' | 'salinity' | 'thermal';

export interface ScientificOverlayOptions {
  showThermalRibbon: boolean;
  showPipePressure: boolean;
  showSoilSlice: boolean;
  soilSliceZ: number; // -1..1 normalized front-to-back across beds
  faultMode: FaultMode;
  soilOverlayMode?: SoilOverlayMode;
  showPhotosynthesisSystem?: boolean;
  showAirflowStreamlines?: boolean;
  showStickyTraps?: boolean;
}

export interface AdvancedAgronomyMetrics {
  osmoticKpa: number;
  totalWaterPotentialKpa: number;
  leafTempC: number;
  leafAirDeltaC: number;
  stomatalConductance: number; // Medlyn (2011) mol m-2 s-1
  botrytisRiskPct: number; // 0..100
  botrytisStatus: 'Low' | 'Watch' | 'High';
  inletBar: number;
  endCapBar: number;
  headLossBar: number;
  emissionUniformityPct: number; // Keller-Karmeli EU%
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
  // First-principles scientific engine bundles
  psychrometrics: PsychrometricState;
  penmanMonteith: PenmanMonteithResult;
  fvcb: FvcbPhotosynthesisResult;
  leafEnergy: LeafEnergyBalanceResult;
  hydraulics: PipeHydraulicsResult;
  energyBudget: GreenhouseEnergyBudget;
  feddesKs: number;
  soilThermal: SoilThermalProfile;
  soilPhases: SoilPhaseProfile;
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
 * Computes full first-principles plant-water-atmosphere, biochemical, thermodynamic,
 * and pipe-hydraulic diagnostics on top of the van Genuchten–Richards snapshot.
 * Pure function — zero mutation of physics state.
 */
export function computeAdvancedAgronomy(
  physics: PhysicsSnapshot,
  simState: SimulationState,
  faultMode: FaultMode,
  maintenanceCompletedCount = 0,
): AdvancedAgronomyMetrics {
  const clim = physics.climate;
  const pressureKpa = clim.pressureKpa ?? 101.325;
  const isOpenField = simState.modelId === 'open-furrow';
  const isNft = simState.modelId === 'hydroponic-nft';
  const isStrawberry = simState.modelId === 'strawberry-cocopeat';

  // Effective EC & climate under active fault injection
  const effectiveEc =
    faultMode === 'high-ec-spike' ? Math.min(6.4, physics.ecDsM + 2.8) : physics.ecDsM;
  const effectiveTempC = faultMode === 'fan-failure' ? clim.tempC + 4.8 : clim.tempC;
  const effectiveRhPct =
    faultMode === 'fan-failure' ? Math.min(98, clim.rhPct + 14) : clim.rhPct;

  // 1. ASHRAE Psychrometrics
  const psychrometrics = computePsychrometrics(effectiveTempC, effectiveRhPct, pressureKpa);

  // 2. Osmotic potential (USDA Salinity Lab / van't Hoff: Ψ_o = -36 * EC * (θ_fc / θ))
  const dryConcFactor = clamp(30 / Math.max(12, physics.loamVwc), 0.85, 1.8);
  const osmoticKpa = Math.round(-36 * effectiveEc * dryConcFactor);
  const totalWaterPotentialKpa = Math.round(physics.matricKpa + osmoticKpa);

  // 3. Feddes (1978) root-water uptake coefficient + combined water/osmotic stress factor
  const feddesKs = isNft ? 1.0 : Number(computeFeddesRootUptakeFactor(physics.matricKpa).toFixed(2));
  const osmoticFactor = clamp(1 - Math.max(0, Math.abs(osmoticKpa) - 90) / 360, 0.28, 1.0);
  const waterStressFactor = clamp(feddesKs * osmoticFactor, 0.18, 1.0);

  // 4. First-pass FvCB + Medlyn (2011) coupled leaf photosynthesis & stomatal conductance
  const airVelMs = isOpenField
    ? Math.max(0.5, clim.windMs * 0.78)
    : faultMode === 'fan-failure'
      ? 0.15
      : clim.fansActive
        ? 1.35
        : clim.hafActive
          ? 0.72
          : clim.ventOpen
            ? 0.48
            : 0.28;

  const fvcbPass1 = computeFvcbPhotosynthesis({
    modelId: simState.modelId,
    parUmol: clim.parUmol,
    co2Ppm: clim.co2Ppm,
    leafTempC: effectiveTempC,
    vpdKpa: psychrometrics.vpdKpa,
    lai: physics.lai,
    waterStressFactor,
  });

  // 5. Monteith & Unsworth Leaf Energy Balance solving T_leaf from R_n,leaf, g_s, and g_b
  const leafEnergy = computeLeafEnergyBalance({
    airTempC: effectiveTempC,
    rhPct: effectiveRhPct,
    pressureKpa,
    parUmol: clim.parUmol,
    gsMol: fvcbPass1.gsMol,
    airVelocityMs: airVelMs,
  });

  // 6. Second-pass FvCB evaluated at solved Leaf Temperature T_leaf (true coupled leaf state!)
  const fvcb = computeFvcbPhotosynthesis({
    modelId: simState.modelId,
    parUmol: clim.parUmol,
    co2Ppm: clim.co2Ppm,
    leafTempC: leafEnergy.leafTempC,
    vpdKpa: psychrometrics.vpdKpa,
    lai: physics.lai,
    waterStressFactor,
  });

  const stomatalConductance = Number(fvcb.gsMol.toFixed(2));
  const leafTempC = leafEnergy.leafTempC;
  const leafAirDeltaC = leafEnergy.leafAirDeltaC;

  // 7. FAO-56 Hourly Penman-Monteith ET0 & ETc
  const penmanMonteith = computeFao56PenmanMonteith({
    tempC: effectiveTempC,
    rhPct: effectiveRhPct,
    solarInsideWm2: Math.max(0, clim.parUmol / 2.04),
    windInsideMs: airVelMs,
    cloudCoverPct: clim.cloudCoverPct,
    pressureKpa,
    activeKc: physics.activeKc,
    feddesKs,
    albedo: isOpenField ? 0.28 : 0.23,
  });

  // 8. First-Law Greenhouse Energy Balance (W/m²)
  const energyBudget = computeGreenhouseEnergyBudget({
    solarWm2: clim.solarWm2,
    insideTempC: effectiveTempC,
    outsideTempC: clim.outsideTempC,
    insideRhPct: effectiveRhPct,
    outsideRhPct: clim.outsideRhPct,
    pressureKpa,
    ventOpen: clim.ventOpen,
    fansActive: faultMode === 'fan-failure' ? false : clim.fansActive,
    foggerActive: clim.foggerActive,
    shadeActive: clim.shadeActive,
    thermalBlanketActive: clim.thermalBlanketActive,
    etMmHr: penmanMonteith.etcMmHr,
    cloudCoverPct: clim.cloudCoverPct,
    isOpenField,
  });

  // 9. Botrytis / powdery mildew spore risk driven by dew-point spread, RH, condensation & airflow
  const dewSpreadC = Math.max(0, effectiveTempC - psychrometrics.dewPointC);
  const wetnessScore = clamp((effectiveRhPct - 62) * 1.9, 0, 56);
  const dewScore = clamp((3.2 - dewSpreadC) * 11.5, 0, 28);
  const condScore = clamp(clim.condensationGhr * 1.8, 0, 24);
  const airflowMitigation =
    faultMode === 'fan-failure'
      ? -18
      : (clim.hafActive ? 14 : 0) + (clim.fansActive ? 16 : 0) + (clim.ventOpen ? 10 : 0);
  const botrytisCropBias = isStrawberry ? 8 : 0;
  const botrytisRiskPct = Math.round(
    clamp(wetnessScore + dewScore + condScore + botrytisCropBias - airflowMitigation, 4, 98),
  );
  const botrytisStatus: 'Low' | 'Watch' | 'High' =
    botrytisRiskPct >= 62 ? 'High' : botrytisRiskPct >= 34 ? 'Watch' : 'Low';

  // 10. Darcy-Weisbach + Swamee-Jain + Christiansen Drip Lateral Hydraulics
  const hydraulics = computePipeHydraulicsDarcyWeisbach({
    emitterFlowLHr: simState.flow,
    irrigationActive: physics.irrigationActive,
    faultMode,
  });

  // 11. Water Use Efficiency (g fresh yield per L water applied; canopy ~ 8 m2)
  const totalYieldG = Math.max(0, physics.biomassKgSqM * 1000 * 8.0);
  const wueGPerL = Number(
    clamp(totalYieldG / Math.max(12, physics.appliedLiters), 0, 140).toFixed(1),
  );

  // 12. pH nutrient lockout & effective uptake efficiency (Strawberry prefers acidic 5.5..6.1; Tomato 5.8..6.4)
  const phMin = isStrawberry ? 5.5 : 5.7;
  const phMax = isStrawberry ? 6.1 : 6.5;
  const phDist =
    physics.rootPh < phMin
      ? phMin - physics.rootPh
      : physics.rootPh > phMax
        ? physics.rootPh - phMax
        : 0;
  const saltLimit = isStrawberry ? 1.8 : 2.8;
  const saltPenalty = effectiveEc > saltLimit ? (effectiveEc - saltLimit) * (isStrawberry ? 22 : 14) : 0;
  const oxygenPenalty = physics.rootOxygenPct < 58 ? (58 - physics.rootOxygenPct) * 0.9 : 0;
  const nutrientUptakePct = Math.round(clamp(98 - phDist * 28 - saltPenalty - oxygenPenalty, 22, 99));

  // 13. Fruit sweetness: Brix (°Bx sugar solids) — Strawberry reaches 8.0–11.8°Bx with cool nights & high DLI
  const brixDeg = isStrawberry
    ? Number(
        clamp(
          7.6 +
            (clim.dliMolSqM / 20) * 1.9 +
            clamp((23 - effectiveTempC) * 0.18, -1.2, 1.4) +
            clamp((effectiveEc - 1.0) * 0.85, -0.4, 0.9) -
            (effectiveEc > 1.9 ? (effectiveEc - 1.9) * 0.8 : 0),
          6.8,
          12.2,
        ).toFixed(1),
      )
    : Number(
        clamp(
          4.1 +
            (effectiveEc - 1.2) * 0.72 +
            (clim.dliMolSqM / 22) * 0.95 -
            (physics.loamVwc > 39 ? 0.35 : 0),
          3.6,
          8.2,
        ).toFixed(1),
      );

  // 14. Pollination / fruit-set % (optimal RH 50..70%, cooler heat threshold for strawberry pollen)
  const rhPollPenalty =
    effectiveRhPct < 42
      ? (42 - effectiveRhPct) * 1.4
      : effectiveRhPct > 78
        ? (effectiveRhPct - 78) * 1.5
        : 0;
  const heatPollThresh = isStrawberry ? 26.5 : 29;
  const heatPollPenalty =
    effectiveTempC > heatPollThresh ? (effectiveTempC - heatPollThresh) * 5.2 : 0;
  const airflowBonus = clim.hafActive && faultMode !== 'fan-failure' ? 6 : 0;
  const fruitSetPct = Math.round(clamp(93 + airflowBonus - rhPollPenalty - heatPollPenalty, 34, 98));

  // 15. Calcium disorder risk: BER (Tomato/Pepper) or Leaf Tipburn & Misshapen Berry Risk (Strawberry)
  const caBase = physics.calciumStatus === 'Optimal' ? 8 : physics.calciumStatus === 'Low Ca Flow' ? 36 : 54;
  const berVpd = Math.max(0, psychrometrics.vpdKpa - (isStrawberry ? 1.15 : 1.3)) * 18;
  const berEc = Math.max(0, effectiveEc - (isStrawberry ? 1.65 : 2.4)) * (isStrawberry ? 22 : 14);
  const berRiskPct = Math.round(clamp(caBase + berVpd + berEc, 4, 96));

  // 16. Estimated day-night differential (DIF) & K:Ca balance
  const difC = Number(clamp((effectiveTempC - clim.outsideTempC) * 0.8 + 4.8 - (clim.thermalBlanketActive ? 1.5 : 0), -2, 12).toFixed(1));
  const kCaRatio = Number(
    clamp(1.55 + Math.max(0, effectiveEc - 1.8) * 0.32 + (physics.calciumStatus !== 'Optimal' ? 0.55 : 0), 1.1, 3.6).toFixed(2),
  );

  // 17. IPM pest risk (Tuta absoluta / spider mites / thrips / whitefly)
  const warmPestBase = clamp((effectiveTempC - 16) * 2.4 + (effectiveRhPct > 75 ? 10 : 0), 8, 58);
  const maintenanceMitigation = Math.min(34, maintenanceCompletedCount * 9);
  const pestRiskPct = Math.round(clamp(warmPestBase + (faultMode === 'fan-failure' ? 14 : 0) - maintenanceMitigation, 5, 92));

  // 18. Lysimeter leachate fraction % (commercial drip target: 20-30%)
  const leachatePct =
    physics.infiltrationMmHr > 0.05
      ? Math.round(clamp((physics.drainageMmHr / Math.max(0.2, physics.infiltrationMmHr)) * 100, 0, 68))
      : 0;

  // Identify primary limiting agronomic factor
  let limitingFactor = 'Balanced';
  if (faultMode === 'high-ec-spike' || effectiveEc > (isStrawberry ? 2.0 : 3.2)) {
    limitingFactor = isStrawberry ? 'Coir Salt Stress (>1.8 dS/m)' : 'Osmotic Salt Stress';
  } else if (faultMode === 'fan-failure') {
    limitingFactor = 'Stagnant Heat / Humidity';
  } else if (faultMode === 'clogged-emitter') {
    limitingFactor = 'Lateral Clog (Low EU%)';
  } else if (faultMode === 'low-pressure') {
    limitingFactor = 'Low Manifold Head';
  } else if (botrytisStatus === 'High') {
    limitingFactor = isStrawberry ? 'Gray Mold / Botrytis Risk' : 'Leaf Wetness / Botrytis';
  } else if (phDist > 0.35) {
    limitingFactor = physics.rootPh < phMin ? 'Acidic pH Lockout' : 'Alkaline pH Lockout';
  } else if (physics.rootOxygenPct < 55) {
    limitingFactor = 'Root Hypoxia (Low O₂)';
  } else if (totalWaterPotentialKpa < -180) {
    limitingFactor = 'Water Potential Deficit';
  } else if (psychrometrics.vpdKpa > 1.8) {
    limitingFactor = 'High VPD Stomatal Closure';
  } else if (fvcb.limitingProcess !== 'Dark Respiration') {
    limitingFactor = fvcb.limitingProcess;
  }

  let faultSummary: string | null = null;
  if (faultMode === 'clogged-emitter') {
    faultSummary = 'Rear drip lateral restricted — Darcy-Weisbach head loss surged and Keller-Karmeli EU% dropped below safe range.';
  } else if (faultMode === 'low-pressure') {
    faultSummary = 'Booster discharge pressure degraded — inspect bypass valve, suction screen, and pump power.';
  } else if (faultMode === 'high-ec-spike') {
    faultSummary = 'A/B injector overdose spiked osmotic potential — flush beds with clean rainwater to protect roots.';
  } else if (faultMode === 'fan-failure') {
    faultSummary = 'Exhaust fans tripped offline — canopy temperature and Botrytis condensation risk are climbing rapidly.';
  }

  // 19. 1D Diurnal Soil Heat Conduction Wave & 3-Phase Volumetric Pore-Space Breakdown
  const soilProfile = getEffectiveSubstrateProfile(simState.soilType, simState.modelId);
  const { thermal: soilThermal, phases: soilPhases } = computeSoilThermalAndPhaseProfile({
    soilType: simState.soilType,
    airTempC: effectiveTempC,
    outsideTempC: clim.outsideTempC,
    solarHour: clim.solarHour,
    solarWm2: clim.solarWm2,
    topsoilVwc: physics.topsoilVwc,
    loamVwc: physics.loamVwc,
    subsoilVwc: physics.subsoilVwc,
    profile: soilProfile,
  });

  return {
    osmoticKpa,
    totalWaterPotentialKpa,
    leafTempC,
    leafAirDeltaC,
    stomatalConductance,
    botrytisRiskPct,
    botrytisStatus,
    inletBar: hydraulics.inletBar,
    endCapBar: hydraulics.endCapBar,
    headLossBar: hydraulics.headLossBar,
    emissionUniformityPct: hydraulics.emissionUniformityPct,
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
    psychrometrics,
    penmanMonteith,
    fvcb,
    leafEnergy,
    hydraulics,
    energyBudget,
    feddesKs,
    soilThermal,
    soilPhases,
  };
}
