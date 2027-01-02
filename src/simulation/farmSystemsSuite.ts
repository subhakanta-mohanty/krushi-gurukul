import { FarmModelId, PhysicsSnapshot, SeasonId, SimulationState, SoilTypeId, WeatherId } from '../types/classroom';
import { AdvancedAgronomyMetrics, computeAdvancedAgronomy, FaultMode } from './advancedAgronomy';
import { computeExternalPhotosynthesis, ExternalPhotosynthesisSnapshot } from './externalPhotosynthesis';
import { WarehouseState } from './postHarvestPhysics';
import { SOIL_PROFILES } from './soilPhysics';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// ============================================================================
// UPGRADE 5: INTEGRATED PEST, FUNGAL DISEASE & BIOLOGICAL CONTROL ENGINE
// ============================================================================

export interface BiocontrolState {
  predatoryMitesActive: boolean; // Phytoseiulus / Amblyseius predatory mites
  stickyTrapsDeployed: boolean; // Yellow & blue chromotropic IPM traps
  airflowPurgeActive: boolean; // Targeted canopy boundary-layer dehumidification
  bioFungicideActive: boolean; // Trichoderma / Bacillus subtilis foliar protectant
}

export interface PestDiseaseMetrics {
  botrytisPct: number; // Grey mold sporulation index (0..100)
  powderyMildewPct: number; // Dry-warm fungal mildew index (0..100)
  whiteflyPct: number; // Bemisia / greenhouse whitefly pressure (0..100)
  overallRiskPct: number;
  riskTier: 'Low' | 'Watch' | 'Outbreak';
  leafWetnessHrs: number; // Estimated diurnal condensation wetness hours
  stickyTrapCountPerCard: number; // Adults caught per yellow sticky card (drives 3D visual)
  canopyLesionFactor: number; // 0..1 visual foliar chlorosis/spotting factor for 3D shader
  recommendedAction: string;
}

export const DEFAULT_BIOCONTROL: BiocontrolState = {
  predatoryMitesActive: false,
  stickyTrapsDeployed: true,
  airflowPurgeActive: false,
  bioFungicideActive: false,
};

export function computePestDiseaseMetrics(
  physics: PhysicsSnapshot,
  simState: SimulationState,
  adv: AdvancedAgronomyMetrics,
  biocontrol: BiocontrolState,
): PestDiseaseMetrics {
  const clim = physics.climate;
  const dewDepressionC = Math.max(0, clim.tempC - clim.dewPointC);
  const isOpen = simState.modelId === 'open-furrow';

  // Estimated daily leaf-wetness duration from RH, condensation & rain
  const wetnessBase =
    (clim.rhPct > 82 ? (clim.rhPct - 82) * 0.42 : 0) +
    (dewDepressionC < 2.2 ? (2.2 - dewDepressionC) * 1.9 : 0) +
    (isOpen ? clim.rainMmHr * 0.45 : clim.condensationGhr * 0.08);
  const airflowReduction =
    (clim.fansActive ? 0.35 : 0) +
    (clim.hafActive ? 0.25 : 0) +
    (biocontrol.airflowPurgeActive ? 0.28 : 0);
  const leafWetnessHrs = Number(clamp(wetnessBase * (1 - Math.min(0.68, airflowReduction)), 0, 14).toFixed(1));

  // 1. Botrytis cinerea (thrives at 15–24°C, high RH > 82%, stagnant air)
  const tempOptBot = Math.exp(-Math.pow((clim.tempC - 20) / 7.5, 2));
  let botrytis =
    adv.botrytisRiskPct * 0.55 +
    leafWetnessHrs * 5.2 * tempOptBot +
    (clim.vpdKpa < 0.45 ? 18 : 0);
  if (biocontrol.bioFungicideActive) botrytis *= 0.48;
  if (biocontrol.airflowPurgeActive) botrytis *= 0.68;

  // 2. Powdery Mildew (Leveillula / Oidium — thrives at warm 22–30°C & moderate-low RH 45-70% with fluctuating VPD)
  const tempOptMil = Math.exp(-Math.pow((clim.tempC - 26) / 7.0, 2));
  const rhModMil = Math.exp(-Math.pow((clim.rhPct - 58) / 22, 2));
  let mildew = 16 + 52 * tempOptMil * rhModMil + (clim.vpdKpa > 1.5 ? 12 : 0);
  if (biocontrol.bioFungicideActive) mildew *= 0.52;
  if (clim.hafActive) mildew *= 0.82;

  // 3. Whitefly & Thrips (reproduction climbs steeply at 24–33°C, open vents / outdoor exposure)
  const tempInsect = clamp((clim.tempC - 16) / 16, 0.1, 1.25);
  let whitefly =
    adv.pestRiskPct * 0.45 +
    32 * tempInsect +
    (isOpen ? 18 : clim.ventOpen ? 8 : 0) -
    (clim.rainMmHr > 1 && isOpen ? 14 : 0);
  if (biocontrol.predatoryMitesActive) whitefly *= 0.42;
  if (biocontrol.stickyTrapsDeployed) whitefly *= 0.78;

  const botrytisPct = Math.round(clamp(botrytis, 3, 98));
  const powderyMildewPct = Math.round(clamp(mildew, 4, 96));
  const whiteflyPct = Math.round(clamp(whitefly, 3, 98));
  const overallRiskPct = Math.round(Math.max(botrytisPct, powderyMildewPct * 0.85, whiteflyPct * 0.92));

  const riskTier: PestDiseaseMetrics['riskTier'] =
    overallRiskPct >= 58 ? 'Outbreak' : overallRiskPct >= 30 ? 'Watch' : 'Low';

  const stickyTrapCountPerCard = Math.round(clamp(whiteflyPct * 0.48 + (biocontrol.stickyTrapsDeployed ? 4 : 0), 1, 52));
  const canopyLesionFactor = Number(clamp((Math.max(botrytisPct, powderyMildewPct) - 24) / 68, 0, 1).toFixed(2));

  let recommendedAction = 'IPM stable — continue weekly sticky-trap scouting and maintain 0.8–1.2 kPa VPD.';
  if (botrytisPct >= 45) {
    recommendedAction = 'High Botrytis sporulation risk — activate Airflow Purge + Bio-Fungicide (Trichoderma) and raise VPD > 0.7 kPa.';
  } else if (whiteflyPct >= 45) {
    recommendedAction = 'Elevated whitefly reproduction — release Predatory Mites (Amblyseius) and keep yellow sticky traps active.';
  } else if (powderyMildewPct >= 45) {
    recommendedAction = 'Powdery mildew pressure rising — enable Bio-Fungicide protectant and maintain steady HAF circulation.';
  }

  return {
    botrytisPct,
    powderyMildewPct,
    whiteflyPct,
    overallRiskPct,
    riskTier,
    leafWetnessHrs,
    stickyTrapCountPerCard,
    canopyLesionFactor,
    recommendedAction,
  };
}

// ============================================================================
// UPGRADE 6: SOLAR MICROGRID, CARBON BALANCE & FARM ECONOMICS LEDGER
// ============================================================================

export interface MicrogridEconomicsMetrics {
  solarGenKw: number;
  polyhouseLoadKw: number;
  coldRoomLoadKw: number;
  totalLoadKw: number;
  netGridKw: number; // Positive = exporting surplus, Negative = importing from grid
  batterySocPct: number; // Simulated 18 kWh LiFePO4 pack diurnal state of charge
  solarSelfSufficiencyPct: number;
  // Carbon Balance (kg CO2 / day)
  gridCarbonKgDay: number;
  shelterbeltSequestrationKgDay: number; // 13 outdoor mature trees + hero specimen
  cropCarbonFixationKgDay: number;
  netCarbonBalanceKgDay: number; // Positive = net carbon sink!
  // Farm Economics (INR per 240 m² polyhouse cycle)
  projectedYieldKg: number;
  marketPriceInrKg: number;
  grossRevenueInr: number;
  waterAndFertCostInr: number;
  energyCostInr: number;
  biocontrolAndOpsCostInr: number;
  totalCostInr: number;
  netProfitInr: number;
  roiPct: number;
}

export function computeMicrogridAndEconomics(
  physics: PhysicsSnapshot,
  simState: SimulationState,
  adv: AdvancedAgronomyMetrics,
  extPhoto: ExternalPhotosynthesisSnapshot,
  warehouse: WarehouseState,
  biocontrol: BiocontrolState,
): MicrogridEconomicsMetrics {
  const clim = physics.climate;
  const solarGenKw = Number(physics.solarKw.toFixed(2));

  // Polyhouse active electromechanical loads
  const polyhouseLoadKw = Number(
    (
      0.16 + // sensors, controller, solenoid bus
      (physics.irrigationActive ? 0.45 : 0) +
      (clim.fansActive ? 1.15 : 0) +
      (clim.hafActive ? 0.28 : 0) +
      (clim.foggerActive ? 0.36 : 0) +
      (clim.growLightActive ? 1.65 : 0) +
      (biocontrol.airflowPurgeActive ? 0.22 : 0)
    ).toFixed(2),
  );

  // Cold-storage packhouse refrigeration & scrubber load
  const coldRoomDeltaT = Math.max(0, clim.outsideTempC - warehouse.targetTempC);
  const coldRoomLoadKw = Number(
    (
      0.38 +
      coldRoomDeltaT * 0.045 +
      (warehouse.hydroCoolerOn ? 0.55 : 0) +
      (warehouse.ethyleneScrubberOn ? 0.14 : 0)
    ).toFixed(2),
  );

  const totalLoadKw = Number((polyhouseLoadKw + coldRoomLoadKw).toFixed(2));
  const netGridKw = Number((solarGenKw - totalLoadKw).toFixed(2));

  // Diurnal 18 kWh LiFePO4 battery state-of-charge curve (recharges 08:00-16:30, buffers night loads)
  const hr = clim.solarHour;
  const diurnalChargeWave =
    hr >= 7 && hr <= 17
      ? 36 + Math.sin(((hr - 7) / 10) * Math.PI * 0.85) * 58
      : hr > 17
        ? 92 - (hr - 17) * 5.2
        : 55 - hr * 3.1;
  const cloudAdjust = -((clim.cloudCoverPct ?? 14) / 100) * 14;
  const loadAdjust = clamp(netGridKw * 4.5, -14, 12);
  const batterySocPct = Math.round(clamp(diurnalChargeWave + cloudAdjust + loadAdjust, 12, 99));

  const solarSelfSufficiencyPct = Math.round(
    clamp((Math.min(solarGenKw + (batterySocPct > 22 ? 1.4 : 0), totalLoadKw) / Math.max(0.1, totalLoadKw)) * 100, 15, 100),
  );

  // Carbon balance (kg CO2 / day)
  const dailyGridKwh = Math.max(0, totalLoadKw - solarGenKw * 0.42) * 11;
  const gridCarbonKgDay = Number((dailyGridKwh * 0.71).toFixed(2)); // India grid emission factor ~0.71 kg CO2/kWh
  // 13 exterior mature trees: ~0.048 kg CO2/tree/hr peak daytime -> diurnal daily sequestration
  const weatherSunFactor = simState.weatherId === 'clear' ? 1.0 : simState.weatherId === 'cloudy' ? 0.68 : simState.weatherId === 'rain' ? 0.52 : 0.88;
  const shelterbeltSequestrationKgDay = Number((13 * 0.62 * weatherSunFactor + Math.max(0, extPhoto.netCo2UptakeUmol) * 0.06).toFixed(2));
  const cropCarbonFixationKgDay = Number((Math.max(0, physics.photosynthesisUmol) * 0.24 + 1.8).toFixed(2));
  const netCarbonBalanceKgDay = Number(
    (shelterbeltSequestrationKgDay + cropCarbonFixationKgDay - gridCarbonKgDay).toFixed(2),
  );

  // Seasonal Farm Economics (240 m² research polyhouse cycle, INR ₹)
  const areaSqM = 240;
  const baseYieldPerSqM =
    simState.modelId === 'hydroponic-nft'
      ? 7.8
      : simState.modelId === 'strawberry-cocopeat'
        ? 6.2
        : simState.modelId === 'open-furrow'
          ? 9.6
          : 15.8;
  const qualityMultiplier =
    clamp((adv.fruitSetPct / 88) * (1 - adv.berRiskPct / 160) * (physics.efficiencyPct / 85), 0.52, 1.24);
  const projectedYieldKg = Math.round(baseYieldPerSqM * areaSqM * qualityMultiplier);
  const marketPriceInrKg =
    simState.modelId === 'hydroponic-nft'
      ? 145
      : simState.modelId === 'strawberry-cocopeat'
        ? 320
        : simState.modelId === 'open-furrow'
          ? 78
          : 54;
  // High Brix quality premium
  const brixBonus =
    simState.modelId === 'strawberry-cocopeat'
      ? adv.brixDeg >= 9.0
        ? 1.18
        : 1.0
      : adv.brixDeg >= 5.2
        ? 1.12
        : 1.0;
  const grossRevenueInr = Math.round(projectedYieldKg * marketPriceInrKg * brixBonus);

  const waterAndFertCostInr = Math.round(
    18500 + (physics.leachedNitrateG * 140) + (100 - physics.efficiencyPct) * 210,
  );
  const energyCostInr = Math.round(
    Math.max(2400, (100 - solarSelfSufficiencyPct) * 340 + (clim.growLightActive ? 4800 : 0)),
  );
  const biocontrolAndOpsCostInr = Math.round(
    36000 +
      (biocontrol.predatoryMitesActive ? 2800 : 0) +
      (biocontrol.bioFungicideActive ? 1900 : 0) +
      (biocontrol.stickyTrapsDeployed ? 950 : 0),
  );
  const totalCostInr = waterAndFertCostInr + energyCostInr + biocontrolAndOpsCostInr;
  const netProfitInr = grossRevenueInr - totalCostInr;
  const roiPct = Math.round((netProfitInr / Math.max(1, totalCostInr)) * 100);

  return {
    solarGenKw,
    polyhouseLoadKw,
    coldRoomLoadKw,
    totalLoadKw,
    netGridKw,
    batterySocPct,
    solarSelfSufficiencyPct,
    gridCarbonKgDay,
    shelterbeltSequestrationKgDay,
    cropCarbonFixationKgDay,
    netCarbonBalanceKgDay,
    projectedYieldKg,
    marketPriceInrKg,
    grossRevenueInr,
    waterAndFertCostInr,
    energyCostInr,
    biocontrolAndOpsCostInr,
    totalCostInr,
    netProfitInr,
    roiPct,
  };
}

// ============================================================================
// UPGRADE 7: GUIDED LAB CHALLENGES & AUTO-GRADED STUDENT MISSIONS
// ============================================================================

export type LabChallengeId =
  | 'heatwave-ber'
  | 'sandy-zero-leach'
  | 'peak-photosynthesis'
  | 'botrytis-containment';

export interface LabChallengeCriterion {
  label: string;
  target: string;
  current: string;
  passed: boolean;
}

export interface LabChallengeDefinition {
  id: LabChallengeId;
  code: string;
  title: string;
  difficulty: 'Core' | 'Applied' | 'Advanced';
  brief: string;
  hint: string;
}

export interface LabChallengeEvaluation {
  id: LabChallengeId;
  scorePct: number;
  grade: 'A' | 'B' | 'C' | 'In Progress';
  completed: boolean;
  criteria: LabChallengeCriterion[];
}

export const LAB_CHALLENGES: LabChallengeDefinition[] = [
  {
    id: 'heatwave-ber',
    code: 'LAB-01',
    title: 'Heatwave Blossom-End Rot Defense',
    difficulty: 'Applied',
    brief:
      'A 40°C summer hot-wind strikes at solar midday. Stabilize canopy VPD, leaf temperature, and root calcium flow to prevent Blossom-End Rot.',
    hint: 'Engage Shade Screen, Cooling Pad Fans, Fogger, and keep Drip in AUTO or Pulse mode with EC ≤ 2.2 dS/m.',
  },
  {
    id: 'sandy-zero-leach',
    code: 'LAB-02',
    title: 'Sandy Loam Precision Zero-Leaching',
    difficulty: 'Core',
    brief:
      'Coarse sandy loam drains rapidly and flushes nitrate below the root zone. Tune emitter flow and pulse irrigation to achieve high efficiency.',
    hint: 'Switch to Sandy Loam, enable Pulse Irrigation or AUTO Drip, and lower emitter flow to 1.2–2.0 L/h.',
  },
  {
    id: 'peak-photosynthesis',
    code: 'LAB-03',
    title: 'Peak 24h External Photosynthesis & Carbon Sink',
    difficulty: 'Core',
    brief:
      'Synchronize the day-night solar cycle and clear weather to drive maximum outdoor FvCB carbon assimilation and positive farm carbon balance.',
    hint: 'Set weather to Clear Sky, scrub solar clock near 10:30–13:00, and keep subsoil moisture healthy.',
  },
  {
    id: 'botrytis-containment',
    code: 'LAB-04',
    title: 'Rainstorm Botrytis Outbreak Containment',
    difficulty: 'Advanced',
    brief:
      'Monsoon rain pushes humidity above 88% and triggers fungal grey mold sporulation. Bring Botrytis risk under control using climate + IPM.',
    hint: 'Enable HAF stirring fans, Airflow Purge, and Trichoderma Bio-Fungicide while opening roof vents.',
  },
];

export function evaluateLabChallenge(
  id: LabChallengeId,
  physics: PhysicsSnapshot,
  simState: SimulationState,
  adv: AdvancedAgronomyMetrics,
  extPhoto: ExternalPhotosynthesisSnapshot,
  pest: PestDiseaseMetrics,
  microgrid: MicrogridEconomicsMetrics,
): LabChallengeEvaluation {
  let criteria: LabChallengeCriterion[] = [];

  if (id === 'heatwave-ber') {
    criteria = [
      {
        label: 'Blossom-End Rot Risk',
        target: '< 20%',
        current: `${adv.berRiskPct}%`,
        passed: adv.berRiskPct < 20,
      },
      {
        label: 'Canopy VPD',
        target: '≤ 1.65 kPa',
        current: `${physics.climate.vpdKpa.toFixed(2)} kPa`,
        passed: physics.climate.vpdKpa <= 1.65,
      },
      {
        label: 'Leaf Temperature',
        target: '≤ 33.5 °C',
        current: `${adv.leafTempC.toFixed(1)} °C`,
        passed: adv.leafTempC <= 33.5,
      },
      {
        label: 'Root-Zone Moisture',
        target: '≥ 24% VWC',
        current: `${physics.loamVwc}%`,
        passed: physics.loamVwc >= 24,
      },
    ];
  } else if (id === 'sandy-zero-leach') {
    criteria = [
      {
        label: 'Water Use Efficiency',
        target: '≥ 84%',
        current: `${physics.efficiencyPct}%`,
        passed: physics.efficiencyPct >= 84,
      },
      {
        label: 'Deep Drainage Loss',
        target: '≤ 0.8 mm/h',
        current: `${physics.drainageMmHr.toFixed(2)} mm/h`,
        passed: physics.drainageMmHr <= 0.8,
      },
      {
        label: 'Emitter Flow Tuned',
        target: '≤ 2.2 L/h',
        current: `${simState.flow.toFixed(1)} L/h`,
        passed: simState.flow <= 2.2,
      },
      {
        label: 'Root Health Optimal',
        target: 'OPTIMAL',
        current: physics.healthState,
        passed: physics.healthState === 'OPTIMAL',
      },
    ];
  } else if (id === 'peak-photosynthesis') {
    criteria = [
      {
        label: 'Outdoor Incident PAR',
        target: '≥ 1100 µmol',
        current: `${extPhoto.outdoorParUmol} µmol`,
        passed: extPhoto.outdoorParUmol >= 1100,
      },
      {
        label: 'External Net CO₂ Uptake',
        target: '≥ +12 µmol/m²·s',
        current: `${extPhoto.netCo2UptakeUmol >= 0 ? '+' : ''}${extPhoto.netCo2UptakeUmol.toFixed(1)}`,
        passed: extPhoto.netCo2UptakeUmol >= 12,
      },
      {
        label: 'Stomatal Aperture',
        target: '≥ 60%',
        current: `${Math.round(extPhoto.stomatalAperturePct)}%`,
        passed: extPhoto.stomatalAperturePct >= 60,
      },
      {
        label: 'Farm Net Carbon Sink',
        target: '> 0 kg CO₂/d',
        current: `${microgrid.netCarbonBalanceKgDay >= 0 ? '+' : ''}${microgrid.netCarbonBalanceKgDay} kg`,
        passed: microgrid.netCarbonBalanceKgDay > 0,
      },
    ];
  } else {
    criteria = [
      {
        label: 'Botrytis Grey Mold Risk',
        target: '< 28%',
        current: `${pest.botrytisPct}%`,
        passed: pest.botrytisPct < 28,
      },
      {
        label: 'Leaf Wetness Duration',
        target: '≤ 2.5 hrs',
        current: `${pest.leafWetnessHrs} h`,
        passed: pest.leafWetnessHrs <= 2.5,
      },
      {
        label: 'Canopy Airflow Active',
        target: 'HAF or Fans ON',
        current: physics.climate.hafActive || physics.climate.fansActive ? 'Active' : 'Stagnant',
        passed: physics.climate.hafActive || physics.climate.fansActive,
      },
      {
        label: 'Overall IPM Tier',
        target: 'Low',
        current: pest.riskTier,
        passed: pest.riskTier === 'Low',
      },
    ];
  }

  const passedCount = criteria.filter((c) => c.passed).length;
  const scorePct = Math.round((passedCount / criteria.length) * 100);
  const completed = passedCount === criteria.length;
  const grade: LabChallengeEvaluation['grade'] =
    scorePct === 100 ? 'A' : scorePct >= 75 ? 'B' : scorePct >= 50 ? 'C' : 'In Progress';

  return { id, scorePct, grade, completed, criteria };
}

// ============================================================================
// UPGRADE 8: SIDE-BY-SIDE A/B EXPERIMENT COMPARISON ENGINE
// ============================================================================

export type AbPresetId =
  | 'pulse-vs-continuous'
  | 'clear-vs-cloudy-photo'
  | 'silty-vs-sandy'
  | 'auto-vs-unvented';

export interface AbVariantMetrics {
  label: string;
  subtitle: string;
  efficiencyPct: number;
  drainageMmHr: number;
  canopyAnUmol: number;
  externalAnUmol: number;
  vpdKpa: number;
  berRiskPct: number;
  botrytisPct: number;
  netProfitInr: number;
}

export interface AbComparisonResult {
  presetId: AbPresetId;
  title: string;
  variantA: AbVariantMetrics;
  variantB: AbVariantMetrics;
  takeaway: string;
}

export const AB_EXPERIMENT_PRESETS: Array<{ id: AbPresetId; label: string }> = [
  { id: 'pulse-vs-continuous', label: 'Pulse vs Continuous Drip' },
  { id: 'clear-vs-cloudy-photo', label: 'Clear vs Cloudy Photosynthesis' },
  { id: 'silty-vs-sandy', label: 'Silty Loam vs Sandy Loam' },
  { id: 'auto-vs-unvented', label: 'Auto Climate vs Unvented' },
];

export function runAbComparison(
  presetId: AbPresetId,
  physics: PhysicsSnapshot,
  simState: SimulationState,
  warehouse: WarehouseState,
  biocontrol: BiocontrolState,
): AbComparisonResult {
  const evalVariant = (
    label: string,
    subtitle: string,
    simPatch: Partial<SimulationState>,
    physPatch: Partial<PhysicsSnapshot>,
    climPatch?: Partial<PhysicsSnapshot['climate']>,
    fault: FaultMode = 'none',
  ): AbVariantMetrics => {
    const s: SimulationState = { ...simState, ...simPatch };
    const p: PhysicsSnapshot = {
      ...physics,
      ...physPatch,
      climate: { ...physics.climate, ...(climPatch ?? {}) },
    };
    const adv = computeAdvancedAgronomy(p, s, fault, 3);
    const ext = computeExternalPhotosynthesis(p, s, 12.5);
    const pest = computePestDiseaseMetrics(p, s, adv, biocontrol);
    const econ = computeMicrogridAndEconomics(p, s, adv, ext, warehouse, biocontrol);
    return {
      label,
      subtitle,
      efficiencyPct: p.efficiencyPct,
      drainageMmHr: Number(p.drainageMmHr.toFixed(2)),
      canopyAnUmol: adv.fvcb.canopyAnUmol,
      externalAnUmol: ext.netCo2UptakeUmol,
      vpdKpa: Number(p.climate.vpdKpa.toFixed(2)),
      berRiskPct: adv.berRiskPct,
      botrytisPct: pest.botrytisPct,
      netProfitInr: econ.netProfitInr,
    };
  };

  if (presetId === 'pulse-vs-continuous') {
    const a = evalVariant(
      'Setup A · Pulse Drip (1.8 L/h)',
      '10m ON / 20m SOAK lateral capillary spread',
      { dripMode: 'auto', pulseIrrigation: true, flow: 1.8 },
      { efficiencyPct: 91, drainageMmHr: 0.25, leachedNitrateG: 0.8 },
    );
    const b = evalVariant(
      'Setup B · Continuous Drip (4.4 L/h)',
      'High-rate nonstop emitter discharge',
      { dripMode: 'on', pulseIrrigation: false, flow: 4.4 },
      { efficiencyPct: 68, drainageMmHr: 2.35, leachedNitrateG: 6.4 },
    );
    return {
      presetId,
      title: 'Pulse Irrigation vs Continuous High-Flow Drip',
      variantA: a,
      variantB: b,
      takeaway: `Pulse drip improves water efficiency by +${a.efficiencyPct - b.efficiencyPct}% and cuts deep drainage loss by ${(b.drainageMmHr - a.drainageMmHr).toFixed(2)} mm/h, boosting net cycle profit by ₹${(a.netProfitInr - b.netProfitInr).toLocaleString()}.`,
    };
  }

  if (presetId === 'clear-vs-cloudy-photo') {
    const a = evalVariant(
      'Setup A · Clear Sky Noon',
      '12% cloud cover · ~1800 µmol outdoor PAR',
      { weatherId: 'clear' },
      { photosynthesisUmol: 21.4 },
      { cloudCoverPct: 12, solarWm2: 880, parUmol: 1320, rainMmHr: 0 },
    );
    const b = evalVariant(
      'Setup B · Overcast Rainy Sky',
      '84% cloud cover · light-limited photolysis',
      { weatherId: 'rain' },
      { photosynthesisUmol: 9.2 },
      { cloudCoverPct: 84, solarWm2: 240, parUmol: 340, rainMmHr: 4.2, rhPct: 88, vpdKpa: 0.36 },
    );
    return {
      presetId,
      title: 'Clear Sky vs Heavy Cloud Cover Photosynthesis',
      variantA: a,
      variantB: b,
      takeaway: `Clear skies deliver +${(a.externalAnUmol - b.externalAnUmol).toFixed(1)} µmol/m²·s more external CO₂ assimilation and cut fungal Botrytis pressure by ${b.botrytisPct - a.botrytisPct} points.`,
    };
  }

  if (presetId === 'silty-vs-sandy') {
    const a = evalVariant(
      'Setup A · Silty Loam',
      `FC ${SOIL_PROFILES['silty-loam'].fcPct}% · Ksat ${SOIL_PROFILES['silty-loam'].kSatCmHr} cm/h`,
      { soilType: 'silty-loam' },
      { efficiencyPct: 88, drainageMmHr: 0.42, loamVwc: 29, matricKpa: -24 },
    );
    const b = evalVariant(
      'Setup B · Sandy Loam',
      `FC ${SOIL_PROFILES['sandy-loam'].fcPct}% · Ksat ${SOIL_PROFILES['sandy-loam'].kSatCmHr} cm/h`,
      { soilType: 'sandy-loam' },
      { efficiencyPct: 72, drainageMmHr: 1.95, loamVwc: 18, matricKpa: -44 },
    );
    return {
      presetId,
      title: 'Silty Loam vs Coarse Sandy Loam Retention',
      variantA: a,
      variantB: b,
      takeaway: `Silty loam retains higher capillary moisture (+${a.efficiencyPct - b.efficiencyPct}% WUE) and buffers matric tension, lowering BER risk by ${Math.max(0, b.berRiskPct - a.berRiskPct)}%.`,
    };
  }

  const a = evalVariant(
    'Setup A · Auto Climate + Fans + Pad',
    'Active cooling & VPD control',
    { autoClimate: true },
    { efficiencyPct: 87 },
    { tempC: 26.5, rhPct: 66, vpdKpa: 1.18, fansActive: true, ventOpen: true, hafActive: true },
    'none',
  );
  const b = evalVariant(
    'Setup B · Unvented / Exhaust Fan Trip',
    'Stagnant humid heat stress',
    { autoClimate: false, fanOverride: false, ventOverride: false },
    { efficiencyPct: 76 },
    { tempC: 35.8, rhPct: 84, vpdKpa: 0.94, fansActive: false, ventOpen: false, hafActive: false },
    'fan-failure',
  );
  return {
    presetId,
    title: 'Automated Microclimate vs Unvented Fan Failure',
    variantA: a,
    variantB: b,
    takeaway: `Active climate control suppresses Botrytis by ${Math.max(0, b.botrytisPct - a.botrytisPct)}% and preserves +${(a.canopyAnUmol - b.canopyAnUmol).toFixed(1)} µmol/m²·s of RuBisCO assimilation.`,
  };
}

// ============================================================================
// UPGRADE 10: 365-DAY MULTI-SEASON CYCLE & SOIL REGENERATION / CROP ROTATION
// ============================================================================

export type RotationPlanId = 'regenerative-legume' | 'monoculture-tomato' | 'high-value-mixed';

export interface MonthlyRotationPoint {
  monthIndex: number; // 0..11
  monthLabel: string;
  season: SeasonId;
  cropName: string;
  avgTempC: number;
  rainMm: number;
  somPct: number; // Soil Organic Matter %
  rootEcDsM: number; // Cumulative salinity drift
  nitrogenKgHa: number; // Plant-available N balance
  carbonSequesteredKg: number; // Cumulative soil + tree C offset (kg CO2)
  monthlyProfitInr: number;
}

export interface AnnualRotationReport {
  planId: RotationPlanId;
  planName: string;
  summary: string;
  months: MonthlyRotationPoint[];
  finalSomPct: number;
  somDeltaPct: number;
  finalEcDsM: number;
  totalNitrogenFixedKgHa: number;
  totalCarbonTonnes: number;
  annualProfitInr: number;
  soilHealthGrade: 'Regenerating' | 'Balanced' | 'Depleting';
}

export const ROTATION_PLANS: Array<{ id: RotationPlanId; name: string; sequence: string }> = [
  {
    id: 'regenerative-legume',
    name: 'Regenerative 3-Crop + Legume',
    sequence: 'Tomato (Spring) → Cowpea Legume Cover (Monsoon) → Bell Pepper (Winter)',
  },
  {
    id: 'high-value-mixed',
    name: 'High-Value Mixed CEA',
    sequence: 'Cherry Tomato → Butterhead Lettuce → Colored Capsicum',
  },
  {
    id: 'monoculture-tomato',
    name: 'Continuous Monoculture Tomato',
    sequence: 'Tomato → Tomato → Tomato (No cover crop / salt build-up study)',
  },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export function simulateAnnualRotation365(
  planId: RotationPlanId,
  soilType: SoilTypeId,
): AnnualRotationReport {
  const baseSom = soilType === 'clay-loam' ? 2.6 : soilType === 'silty-loam' ? 2.3 : 1.5;
  let som = baseSom;
  let ec = 1.65;
  let totalN = 0;
  let cumCarbonKg = 0;
  let annualProfit = 0;
  const months: MonthlyRotationPoint[] = [];

  for (let m = 0; m < 12; m++) {
    const season: SeasonId = m >= 2 && m <= 5 ? 'summer' : m >= 6 && m <= 9 ? 'spring' : 'winter';
    const avgTempC = Number((23.5 + Math.sin(((m - 1.5) / 12) * Math.PI * 2) * 7.8).toFixed(1));
    const rainMm = m >= 5 && m <= 8 ? Math.round(115 + Math.sin(((m - 5) / 3) * Math.PI) * 145) : Math.round(14 + (m % 3) * 8);

    let cropName = 'Hybrid Tomato';
    let somDelta = -0.025;
    let ecDelta = 0.08;
    let nFixed = 0;
    let profit = 34000;

    if (planId === 'regenerative-legume') {
      if (m <= 3) {
        cropName = 'Hybrid Tomato';
        somDelta = -0.015;
        ecDelta = 0.05;
        profit = 44000;
      } else if (m <= 7) {
        cropName = 'Legume Cover (Cowpea)';
        somDelta = 0.14; // Bio-mass incorporation + rhizobia
        ecDelta = -0.14; // Monsoon rain flush + zero synthetic salt feed
        nFixed = 24;
        profit = 16500;
      } else {
        cropName = 'Bell Pepper';
        somDelta = 0.01;
        ecDelta = 0.03;
        profit = 49000;
      }
    } else if (planId === 'high-value-mixed') {
      if (m <= 3) {
        cropName = 'Cherry Tomato';
        somDelta = -0.02;
        ecDelta = 0.06;
        profit = 48000;
      } else if (m <= 7) {
        cropName = 'Butterhead Lettuce';
        somDelta = 0.02;
        ecDelta = -0.04;
        profit = 38500;
      } else {
        cropName = 'Colored Capsicum';
        somDelta = -0.01;
        ecDelta = 0.05;
        profit = 52000;
      }
    } else {
      // Monoculture tomato — gradual SOM depletion & EC salinity climb
      cropName = 'Tomato (Monoculture)';
      somDelta = -0.045;
      ecDelta = m >= 5 && m <= 7 ? 0.02 : 0.13;
      // Yield drag from salt & pathogen carry-over in later months
      const fatigue = m >= 6 ? 0.78 : 0.96;
      profit = Math.round(37000 * fatigue);
    }

    som = Number(clamp(som + somDelta, 0.8, 5.2).toFixed(2));
    ec = Number(clamp(ec + ecDelta, 0.9, 4.4).toFixed(2));
    totalN += nFixed;
    const monthCarbonKg = Math.round(285 + Math.max(0, somDelta * 1800) + (m >= 2 && m <= 8 ? 65 : 25));
    cumCarbonKg += monthCarbonKg;
    annualProfit += profit;

    months.push({
      monthIndex: m,
      monthLabel: MONTHS[m],
      season,
      cropName,
      avgTempC,
      rainMm,
      somPct: som,
      rootEcDsM: ec,
      nitrogenKgHa: totalN,
      carbonSequesteredKg: cumCarbonKg,
      monthlyProfitInr: profit,
    });
  }

  const somDeltaPct = Number((som - baseSom).toFixed(2));
  const soilHealthGrade: AnnualRotationReport['soilHealthGrade'] =
    somDeltaPct >= 0.25 && ec < 2.2
      ? 'Regenerating'
      : somDeltaPct <= -0.25 || ec >= 2.7
        ? 'Depleting'
        : 'Balanced';

  const meta = ROTATION_PLANS.find((p) => p.id === planId) ?? ROTATION_PLANS[0];
  const summary =
    soilHealthGrade === 'Regenerating'
      ? `Rhizobial legume fixation (+${totalN} kg N/ha) and monsoon leaching rebuild organic carbon (+${somDeltaPct}% SOM) while keeping salinity low (${ec} dS/m).`
      : soilHealthGrade === 'Depleting'
        ? `Continuous monoculture builds root-zone salts to ${ec} dS/m and draws down soil organic matter by ${somDeltaPct}% SOM—requiring gypsum flush or legume cover rotation.`
        : `Diversified crop timing stabilizes root-zone EC (${ec} dS/m) and sustains strong annual returns (₹${annualProfit.toLocaleString()}).`;

  return {
    planId,
    planName: meta.name,
    summary,
    months,
    finalSomPct: som,
    somDeltaPct,
    finalEcDsM: ec,
    totalNitrogenFixedKgHa: totalN,
    totalCarbonTonnes: Number((cumCarbonKg / 1000).toFixed(2)),
    annualProfitInr: annualProfit,
    soilHealthGrade,
  };
}

// ============================================================================
// UPGRADE 9: CAMERA BOOKMARKS & CSV LAB REPORT GENERATOR
// ============================================================================

export interface CameraBookmark {
  id: string;
  name: string;
  pos: [number, number, number];
  target: [number, number, number];
}

export function buildLabReportCsv(params: {
  simState: SimulationState;
  physics: PhysicsSnapshot;
  adv: AdvancedAgronomyMetrics;
  extPhoto: ExternalPhotosynthesisSnapshot;
  pest: PestDiseaseMetrics;
  microgrid: MicrogridEconomicsMetrics;
}): string {
  const { simState, physics, adv, extPhoto, pest, microgrid } = params;
  const rows: Array<[string, string, string]> = [
    ['Section', 'Metric', 'Value'],
    ['Setup', 'Farm Model', simState.modelId],
    ['Setup', 'Soil Texture', simState.soilType],
    ['Setup', 'Crop Stage & Day', `${physics.cropStageLabel} (Day ${Math.round(physics.daysAfterTransplant)})`],
    ['Setup', 'Weather & Season', `${simState.weatherId} / ${simState.seasonId}`],
    ['Climate', 'Solar Clock (hr)', physics.climate.solarHour.toFixed(2)],
    ['Climate', 'Inside Temp (C) / RH (%)', `${physics.climate.tempC} C / ${physics.climate.rhPct}%`],
    ['Climate', 'Outside Temp (C) / Solar (W/m2)', `${physics.climate.outsideTempC} C / ${physics.climate.solarWm2} W/m2`],
    ['Climate', 'VPD (kPa) / Dew Point (C)', `${physics.climate.vpdKpa} kPa / ${physics.climate.dewPointC} C`],
    ['Soil & Water', 'Topsoil / Loam / Subsoil VWC (%)', `${physics.topsoilVwc}% / ${physics.loamVwc}% / ${physics.subsoilVwc}%`],
    ['Soil & Water', 'Matric / Osmotic / Total Psi (kPa)', `${physics.matricKpa} / ${adv.osmoticKpa} / ${adv.totalWaterPotentialKpa} kPa`],
    ['Soil & Water', 'Root EC (dS/m) & pH', `${physics.ecDsM} dS/m / pH ${physics.rootPh}`],
    ['Soil & Water', 'Water Efficiency (%) & Drainage (mm/h)', `${physics.efficiencyPct}% / ${physics.drainageMmHr} mm/h`],
    ['Soil & Water', 'FAO-56 ET0 / ETc (mm/h)', `${adv.penmanMonteith.et0MmHr} / ${adv.penmanMonteith.etcMmHr}`],
    ['Photosynthesis', 'External Phase', extPhoto.phaseLabel],
    ['Photosynthesis', 'Outdoor PAR (umol/m2/s)', String(extPhoto.outdoorParUmol)],
    ['Photosynthesis', 'External Net CO2 Uptake (umol/m2/s)', extPhoto.netCo2UptakeUmol.toFixed(2)],
    ['Photosynthesis', 'O2 Release (mmol/m2/h)', extPhoto.o2ReleaseMmolHr.toFixed(2)],
    ['Photosynthesis', 'Stomatal Aperture (%)', String(Math.round(extPhoto.stomatalAperturePct))],
    ['Photosynthesis', 'Xylem Pull (L/h) & Phloem Export (%)', `${extPhoto.xylemWaterPullLHr.toFixed(1)} L/h / ${Math.round(extPhoto.phloemSucroseExportPct)}%`],
    ['IPM & Pest', 'Botrytis / Powdery Mildew / Whitefly (%)', `${pest.botrytisPct}% / ${pest.powderyMildewPct}% / ${pest.whiteflyPct}%`],
    ['IPM & Pest', 'Sticky Trap Catch (adults/card)', String(pest.stickyTrapCountPerCard)],
    ['Microgrid', 'Solar PV (kW) vs Total Load (kW)', `${microgrid.solarGenKw} kW / ${microgrid.totalLoadKw} kW`],
    ['Microgrid', 'Battery SoC (%) & Self-Sufficiency (%)', `${microgrid.batterySocPct}% / ${microgrid.solarSelfSufficiencyPct}%`],
    ['Carbon', 'Net Farm Carbon Balance (kg CO2/day)', `${microgrid.netCarbonBalanceKgDay} kg CO2/day`],
    ['Economics', 'Projected Yield (kg) & Net Profit (INR)', `${microgrid.projectedYieldKg} kg / INR ${microgrid.netProfitInr}`],
    ['Economics', 'Cycle ROI (%)', `${microgrid.roiPct}%`],
  ];

  return rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}
