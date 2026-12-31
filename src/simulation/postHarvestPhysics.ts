import { PhysicsSnapshot } from '../types/classroom';

export type RipenessStage = 'Mature Green' | 'Breaker' | 'Turning' | 'Pink' | 'Red Ripe';
export type MarketGrade = 'Grade A Export' | 'Grade B Local' | 'Processing' | 'Spoiled';

export interface StoredBatch {
  id: string;
  label: string;
  cropName: string;
  harvestDay: number;
  weightKg: number;
  ripeness: RipenessStage;
  coreTempC: number;
  weightLossPct: number;
  chillingInjuryPct: number;
  qualityPct: number;
  shelfLifeDays: number;
  grade: MarketGrade;
}

export interface FarmerMaintenanceTask {
  id: string;
  label: string;
  benefit: string;
  completed: boolean;
}

export interface WarehouseState {
  targetTempC: number; // 6..22°C (ideal 12-13°C for ripe/turning tomato)
  targetRhPct: number; // 65..96% (ideal 88-92%)
  chamberTempC: number;
  chamberRhPct: number;
  ethyleneScrubberOn: boolean;
  hydroCoolerOn: boolean;
  ethylenePpm: number; // 0..12 ppm
  respirationMgCo2KgH: number;
  coolingLoadKw: number;
  dailyEnergyKwh: number;
  totalHarvestedKg: number;
  totalDispatchedKg: number;
  totalRevenueUsd: number;
  batches: StoredBatch[];
  maintenance: FarmerMaintenanceTask[];
  transferPulse: number; // 0..1 trolley animation progress after harvest
  autoSetupMode: boolean;
  lastAutoReason: string | null;
}

export const INITIAL_MAINTENANCE_TASKS: FarmerMaintenanceTask[] = [
  {
    id: 'prune',
    label: 'Prune suckers & lower leaves',
    benefit: 'Improves airflow & lowers Botrytis risk',
    completed: false,
  },
  {
    id: 'drip-flush',
    label: 'Flush drip lines & check emitters',
    benefit: 'Prevents biofilm clogging & maintains EU%',
    completed: false,
  },
  {
    id: 'pad-clean',
    label: 'Rinse cooling pad & intake screen',
    benefit: 'Keeps pad-to-fan ΔT cooling sharp',
    completed: false,
  },
  {
    id: 'calibrate',
    label: 'Calibrate EC / pH probes & harvest crates',
    benefit: 'Ensures accurate nutrient dosing & hygiene',
    completed: false,
  },
];

export function createInitialWarehouseState(): WarehouseState {
  return {
    targetTempC: 12.5,
    targetRhPct: 90,
    chamberTempC: 13.0,
    chamberRhPct: 89,
    ethyleneScrubberOn: true,
    hydroCoolerOn: true,
    ethylenePpm: 0.38,
    respirationMgCo2KgH: 14.2,
    coolingLoadKw: 0.92,
    dailyEnergyKwh: 14.8,
    totalHarvestedKg: 48,
    totalDispatchedKg: 0,
    totalRevenueUsd: 0,
    batches: [
      {
        id: 'B-101',
        label: 'Batch #101',
        cropName: 'Polyhouse Tomato',
        harvestDay: 82,
        weightKg: 28,
        ripeness: 'Red Ripe',
        coreTempC: 12.8,
        weightLossPct: 0.6,
        chillingInjuryPct: 0,
        qualityPct: 96,
        shelfLifeDays: 13.4,
        grade: 'Grade A Export',
      },
      {
        id: 'B-102',
        label: 'Batch #102',
        cropName: 'Polyhouse Tomato',
        harvestDay: 86,
        weightKg: 20,
        ripeness: 'Turning',
        coreTempC: 13.6,
        weightLossPct: 0.3,
        chillingInjuryPct: 0,
        qualityPct: 98,
        shelfLifeDays: 16.8,
        grade: 'Grade A Export',
      },
    ],
    maintenance: INITIAL_MAINTENANCE_TASKS.map((t) => ({ ...t })),
    transferPulse: 0,
    autoSetupMode: false,
    lastAutoReason: null,
  };
}

export function computeOptimalColdChain(batches: StoredBatch[]): {
  targetTempC: number;
  targetRhPct: number;
  ethyleneScrubberOn: boolean;
  hydroCoolerOn: boolean;
  reason: string;
} {
  if (batches.length === 0) {
    return {
      targetTempC: 12.5,
      targetRhPct: 90,
      ethyleneScrubberOn: true,
      hydroCoolerOn: false,
      reason: 'Standby balanced storage (12.5°C / 90% RH)',
    };
  }
  const hasGreen = batches.some((b) => b.ripeness === 'Mature Green');
  const hasRipe = batches.some((b) => b.ripeness === 'Red Ripe' || b.ripeness === 'Pink');
  const hasWarm = batches.some((b) => b.coreTempC > 16.5);

  if (hasRipe && !hasGreen) {
    return {
      targetTempC: 10.5,
      targetRhPct: 92,
      ethyleneScrubberOn: true,
      hydroCoolerOn: hasWarm,
      reason: 'Auto-tuned for Red Ripe / Pink: 10.5°C · 92% RH (max firmness, zero chilling injury)',
    };
  }
  if (hasGreen && !hasRipe) {
    return {
      targetTempC: 14.0,
      targetRhPct: 90,
      ethyleneScrubberOn: true,
      hydroCoolerOn: hasWarm,
      reason: 'Auto-tuned for Mature Green: 14.0°C · 90% RH (prevents chilling injury)',
    };
  }
  return {
    targetTempC: 12.5,
    targetRhPct: 90,
    ethyleneScrubberOn: true,
    hydroCoolerOn: hasWarm,
    reason: 'Auto-tuned for mixed ripeness: 12.5°C · 90% RH (UC Davis tomato sweet spot)',
  };
}

export function applyAutoSetup(prev: WarehouseState): WarehouseState {
  const opt = computeOptimalColdChain(prev.batches);
  return {
    ...prev,
    targetTempC: opt.targetTempC,
    targetRhPct: opt.targetRhPct,
    ethyleneScrubberOn: opt.ethyleneScrubberOn,
    hydroCoolerOn: opt.hydroCoolerOn,
    autoSetupMode: true,
    lastAutoReason: opt.reason,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getRipenessFromGrowth(growthProgress: number): RipenessStage {
  if (growthProgress >= 0.92) return 'Red Ripe';
  if (growthProgress >= 0.8) return 'Pink';
  if (growthProgress >= 0.68) return 'Turning';
  if (growthProgress >= 0.52) return 'Breaker';
  return 'Mature Green';
}

export function getHarvestReadinessPct(physics: PhysicsSnapshot): number {
  return Math.round(clamp(physics.growthProgress * 100, 0, 100));
}

function gradeFromBatch(qualityPct: number, chillingPct: number): MarketGrade {
  if (qualityPct < 35) return 'Spoiled';
  if (qualityPct < 62 || chillingPct > 28) return 'Processing';
  if (qualityPct < 84 || chillingPct > 10) return 'Grade B Local';
  return 'Grade A Export';
}

function pricePerKg(grade: MarketGrade): number {
  switch (grade) {
    case 'Grade A Export':
      return 2.6;
    case 'Grade B Local':
      return 1.65;
    case 'Processing':
      return 0.7;
    default:
      return 0;
  }
}

/**
 * Computes Arrhenius-based tomato respiration rate (mg CO2 / kg·h).
 * Q10 ≈ 2.4 around reference 12.5°C (~13.5 mg/kg·h for ripe/turning tomato).
 */
export function computeRespirationRate(tempC: number, ripeness: RipenessStage): number {
  const stageMult =
    ripeness === 'Red Ripe'
      ? 1.15
      : ripeness === 'Pink'
        ? 1.28
        : ripeness === 'Turning'
          ? 1.2
          : ripeness === 'Breaker'
            ? 0.95
            : 0.72;
  const q10Factor = Math.pow(2.4, (tempC - 12.5) / 10);
  return Number(clamp(12.2 * stageMult * q10Factor, 4.5, 68).toFixed(1));
}

function saturationVaporPressureKpa(tempC: number): number {
  return 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
}

export function stepWarehousePhysics(
  prev: WarehouseState,
  dtHours: number,
  outsideTempC: number,
): WarehouseState {
  if (dtHours <= 0) return prev;

  let activeTargetTemp = prev.targetTempC;
  let activeTargetRh = prev.targetRhPct;
  let activeScrubber = prev.ethyleneScrubberOn;
  let activeHydro = prev.hydroCoolerOn;
  let activeReason = prev.lastAutoReason;
  if (prev.autoSetupMode) {
    const opt = computeOptimalColdChain(prev.batches);
    activeTargetTemp = opt.targetTempC;
    activeTargetRh = opt.targetRhPct;
    activeScrubber = opt.ethyleneScrubberOn;
    activeHydro = opt.hydroCoolerOn;
    activeReason = opt.reason;
  }

  const h = Math.min(dtHours, 0.5);
  // Cold-room envelope thermal response toward setpoint
  const tempPull = (activeTargetTemp - prev.chamberTempC) * 1.45 * h;
  const ambientLeak = (outsideTempC - prev.chamberTempC) * 0.045 * h;
  const chamberTempC = Number(clamp(prev.chamberTempC + tempPull + ambientLeak, 4, 28).toFixed(2));

  const rhPull = (activeTargetRh - prev.chamberRhPct) * 1.35 * h;
  const chamberRhPct = Number(clamp(prev.chamberRhPct + rhPull, 50, 97).toFixed(1));

  // Saturation VPD inside cold room drives transpiration moisture loss
  const es = saturationVaporPressureKpa(chamberTempC);
  const vpdKpa = Math.max(0.04, es * (1 - chamberRhPct / 100));

  const totalMassKg = prev.batches.reduce((acc, b) => acc + b.weightKg, 0);
  const meanResp =
    prev.batches.length > 0
      ? prev.batches.reduce((acc, b) => acc + computeRespirationRate(chamberTempC, b.ripeness), 0) /
        prev.batches.length
      : computeRespirationRate(chamberTempC, 'Red Ripe');

  // Ethylene accumulation from climacteric fruit; scrubber strips C2H4 exponentially
  const ethyleneGen = (totalMassKg / 100) * (meanResp / 12) * 0.24;
  const scrubRate = prev.ethyleneScrubberOn ? 0.65 : 0.06;
  const ethylenePpm = Number(
    clamp(prev.ethylenePpm + (ethyleneGen - prev.ethylenePpm * scrubRate) * h, 0.08, 12.0).toFixed(2),
  );

  // Cooling load (transmission + respiration heat + pull-down from field-warm fruit)
  const fieldHeatKw = prev.batches.reduce(
    (sum, b) => sum + Math.max(0, b.coreTempC - chamberTempC) * b.weightKg * 0.0022,
    0,
  );
  const envelopeKw = Math.max(0.18, (outsideTempC - chamberTempC) * 0.055);
  const respHeatKw = (totalMassKg * meanResp * 0.003) / 10;
  const scrubberKw = prev.ethyleneScrubberOn ? 0.11 : 0;
  const hydroKw = prev.hydroCoolerOn ? 0.28 : 0;
  const coolingLoadKw = Number(clamp(envelopeKw + respHeatKw + fieldHeatKw + scrubberKw + hydroKw, 0.18, 4.2).toFixed(2));
  const dailyEnergyKwh = Number((coolingLoadKw * 16.5).toFixed(1));

  // Evolve each stored batch
  const batches: StoredBatch[] = prev.batches.map((b) => {
    const coolRate = prev.hydroCoolerOn ? 1.9 : 0.52;
    const coreTempC = Number(
      clamp(b.coreTempC + (chamberTempC - b.coreTempC) * coolRate * h, 4, 34).toFixed(1),
    );

    // Chilling injury threshold: <10°C for green/breaker/turning, <8.5°C for red ripe
    const chillThreshold = b.ripeness === 'Red Ripe' ? 8.5 : 10.5;
    const chillDelta = coreTempC < chillThreshold ? (chillThreshold - coreTempC) * 0.55 * h : 0;
    const chillingInjuryPct = Number(clamp(b.chillingInjuryPct + chillDelta, 0, 100).toFixed(1));

    // Moisture transpiration loss driven by cold-room VPD
    const wlDelta = vpdKpa * 0.08 * h;
    const weightLossPct = Number(clamp(b.weightLossPct + wlDelta, 0, 35).toFixed(2));

    // Respiration & ethylene accelerate senescence / quality drop
    const resp = computeRespirationRate(coreTempC, b.ripeness);
    const ethMult = 1 + ethylenePpm * 0.22;
    const decayPerHr = (resp / 12) * 0.045 * ethMult + chillDelta * 0.65 + wlDelta * 0.9;
    const qualityPct = Number(clamp(b.qualityPct - decayPerHr * h, 0, 100).toFixed(1));

    // Remaining shelf life estimate in days at current chamber conditions
    const baseDays = Math.max(0, (qualityPct - 35) / 65) * 18;
    const tempShelfFactor = clamp(13.5 / Math.max(4.5, resp), 0.22, 1.45);
    const shelfLifeDays = Number(clamp(baseDays * tempShelfFactor * (1 / ethMult), 0, 22).toFixed(1));

    return {
      ...b,
      coreTempC,
      weightLossPct,
      chillingInjuryPct,
      qualityPct,
      shelfLifeDays,
      grade: gradeFromBatch(qualityPct, chillingInjuryPct),
    };
  });

  const transferPulse = prev.transferPulse > 0 ? Math.max(0, prev.transferPulse - h * 1.4) : 0;

  return {
    ...prev,
    targetTempC: activeTargetTemp,
    targetRhPct: activeTargetRh,
    ethyleneScrubberOn: activeScrubber,
    hydroCoolerOn: activeHydro,
    lastAutoReason: activeReason,
    chamberTempC,
    chamberRhPct,
    ethylenePpm,
    respirationMgCo2KgH: meanResp,
    coolingLoadKw,
    dailyEnergyKwh,
    batches,
    transferPulse,
  };
}

export function harvestTomatoBatch(
  prev: WarehouseState,
  physics: PhysicsSnapshot,
  cropLabel: string,
): WarehouseState {
  const ripeness = getRipenessFromGrowth(physics.growthProgress);
  const weightKg = Math.round(clamp(physics.biomassKgSqM * 5.2 + 8, 10, 65));
  const nextNum = 101 + prev.batches.length + Math.round(prev.totalDispatchedKg / 20);
  const fieldTemp = clamp(physics.climate.tempC + 2.2, 14, 34);
  const initialShelf = ripeness === 'Mature Green' ? 20.0 : ripeness === 'Breaker' ? 17.5 : 14.0;

  const newBatch: StoredBatch = {
    id: `B-${nextNum}-${Date.now().toString(36).slice(-3)}`,
    label: `Batch #${nextNum}`,
    cropName: cropLabel,
    harvestDay: Math.round(physics.daysAfterTransplant),
    weightKg,
    ripeness,
    coreTempC: Number(fieldTemp.toFixed(1)),
    weightLossPct: 0,
    chillingInjuryPct: 0,
    qualityPct: 99,
    shelfLifeDays: initialShelf,
    grade: 'Grade A Export',
  };

  return {
    ...prev,
    totalHarvestedKg: prev.totalHarvestedKg + weightKg,
    batches: [newBatch, ...prev.batches].slice(0, 8),
    transferPulse: 1.0,
  };
}

export function dispatchBatch(prev: WarehouseState, batchId: string): WarehouseState {
  const target = prev.batches.find((b) => b.id === batchId);
  if (!target) return prev;
  const sellableKg = target.weightKg * (1 - target.weightLossPct / 100);
  const revenue = Math.round(sellableKg * pricePerKg(target.grade));
  return {
    ...prev,
    totalDispatchedKg: Math.round(prev.totalDispatchedKg + target.weightKg),
    totalRevenueUsd: prev.totalRevenueUsd + revenue,
    batches: prev.batches.filter((b) => b.id !== batchId),
  };
}

export function sanitizeWarehouseState(raw?: Partial<WarehouseState>): WarehouseState {
  const base = createInitialWarehouseState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    targetTempC:
      typeof raw.targetTempC === 'number' && raw.targetTempC >= 6 && raw.targetTempC <= 22
        ? raw.targetTempC
        : base.targetTempC,
    targetRhPct:
      typeof raw.targetRhPct === 'number' && raw.targetRhPct >= 65 && raw.targetRhPct <= 96
        ? raw.targetRhPct
        : base.targetRhPct,
    chamberTempC:
      typeof raw.chamberTempC === 'number' ? clamp(raw.chamberTempC, 4, 28) : base.chamberTempC,
    chamberRhPct:
      typeof raw.chamberRhPct === 'number' ? clamp(raw.chamberRhPct, 50, 97) : base.chamberRhPct,
    ethyleneScrubberOn:
      typeof raw.ethyleneScrubberOn === 'boolean' ? raw.ethyleneScrubberOn : base.ethyleneScrubberOn,
    hydroCoolerOn:
      typeof raw.hydroCoolerOn === 'boolean' ? raw.hydroCoolerOn : base.hydroCoolerOn,
    ethylenePpm: typeof raw.ethylenePpm === 'number' ? clamp(raw.ethylenePpm, 0.05, 12) : base.ethylenePpm,
    respirationMgCo2KgH:
      typeof raw.respirationMgCo2KgH === 'number' ? raw.respirationMgCo2KgH : base.respirationMgCo2KgH,
    coolingLoadKw: typeof raw.coolingLoadKw === 'number' ? raw.coolingLoadKw : base.coolingLoadKw,
    dailyEnergyKwh: typeof raw.dailyEnergyKwh === 'number' ? raw.dailyEnergyKwh : base.dailyEnergyKwh,
    totalHarvestedKg:
      typeof raw.totalHarvestedKg === 'number' && raw.totalHarvestedKg >= 0
        ? raw.totalHarvestedKg
        : base.totalHarvestedKg,
    totalDispatchedKg:
      typeof raw.totalDispatchedKg === 'number' && raw.totalDispatchedKg >= 0
        ? raw.totalDispatchedKg
        : base.totalDispatchedKg,
    totalRevenueUsd:
      typeof raw.totalRevenueUsd === 'number' && raw.totalRevenueUsd >= 0
        ? raw.totalRevenueUsd
        : base.totalRevenueUsd,
    batches: Array.isArray(raw.batches) ? raw.batches.slice(0, 8) : base.batches,
    maintenance: Array.isArray(raw.maintenance) && raw.maintenance.length === INITIAL_MAINTENANCE_TASKS.length
      ? raw.maintenance
      : base.maintenance,
    transferPulse: 0,
    autoSetupMode: typeof raw.autoSetupMode === 'boolean' ? raw.autoSetupMode : false,
    lastAutoReason: typeof raw.lastAutoReason === 'string' ? raw.lastAutoReason : null,
  };
}
