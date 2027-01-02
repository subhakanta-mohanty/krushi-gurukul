import { FarmModelId, PhysicsSnapshot } from '../types/classroom';

export type RipenessStage =
  | 'Mature Green'
  | 'Breaker'
  | 'Turning'
  | 'Pink'
  | 'Red Ripe'
  | 'Green Fruit'
  | 'White Blush'
  | 'Half-Red'
  | 'Full Crimson'
  | 'Young Rosette'
  | 'Heart Forming'
  | 'Crisp Mature';

export type MarketGrade = 'Grade A Export' | 'Grade B Local' | 'Processing' | 'Spoiled';

export interface GradeSplit {
  gradeAPct: number;
  gradeBPct: number;
  processingPct: number;
}

export interface CropColdChainProfile {
  modelId: FarmModelId;
  cropLabel: string;
  shortLabel: string;
  packagingLabel: string;
  benchmarkLabel: string;
  idealTempC: number;
  idealTempMinC: number;
  idealTempMaxC: number;
  warmRiskTempC: number;
  idealRhPct: number;
  idealRhMinPct: number;
  idealRhMaxPct: number;
  /** Below this temperature (°C) chilling injury accumulates. <= 0 means non-chilling-sensitive. */
  chillThresholdC: number;
  ripeChillThresholdC: number;
  /** Reference respiration rate (mg CO2 / kg·h) at refTempC */
  baseRespAtRef: number;
  refTempC: number;
  q10: number;
  /** Climacteric ethylene generation multiplier (1.0 for tomato, 0.22 for non-climacteric strawberry) */
  ethyleneGenMult: number;
  /** Ethylene quality-decay sensitivity */
  ethyleneDecaySens: number;
  baseShelfDays: number;
  maxShelfDays: number;
  /** Reference °Brix for Grade A bonus calculation */
  brixRef: number;
  defectLabel: string;
  prices: {
    gradeA: number;
    gradeB: number;
    processing: number;
  };
  crateColorHex: number;
  produceColorHex: number;
  defaultBrix: number;
  starterRipenessA: RipenessStage;
  starterRipenessB: RipenessStage;
  starterDayA: number;
  starterDayB: number;
  starterMassA: number;
  starterMassB: number;
}

export const CROP_COLD_CHAIN_PROFILES: Record<FarmModelId, CropColdChainProfile> = {
  'polyhouse-drip': {
    modelId: 'polyhouse-drip',
    cropLabel: 'Polyhouse Tomato',
    shortLabel: 'TOMATO',
    packagingLabel: 'Vented Tomato Crates',
    benchmarkLabel: 'UC Davis 12.5°C',
    idealTempC: 12.5,
    idealTempMinC: 12.0,
    idealTempMaxC: 13.5,
    warmRiskTempC: 16.0,
    idealRhPct: 90,
    idealRhMinPct: 88,
    idealRhMaxPct: 92,
    chillThresholdC: 10.0,
    ripeChillThresholdC: 8.5,
    baseRespAtRef: 12.2,
    refTempC: 12.5,
    q10: 2.4,
    ethyleneGenMult: 1.0,
    ethyleneDecaySens: 0.22,
    baseShelfDays: 18,
    maxShelfDays: 22,
    brixRef: 4.2,
    defectLabel: 'BER',
    prices: { gradeA: 2.6, gradeB: 1.65, processing: 0.7 },
    crateColorHex: 0x3b6e8c,
    produceColorHex: 0xd93829,
    defaultBrix: 5.4,
    starterRipenessA: 'Red Ripe',
    starterRipenessB: 'Turning',
    starterDayA: 82,
    starterDayB: 86,
    starterMassA: 28,
    starterMassB: 20,
  },
  'strawberry-cocopeat': {
    modelId: 'strawberry-cocopeat',
    cropLabel: 'Tabletop Strawberry',
    shortLabel: 'STRAWBERRY',
    packagingLabel: 'Vented Punnet Trays',
    benchmarkLabel: 'UC Davis 1.0°C',
    idealTempC: 1.0,
    idealTempMinC: 0.5,
    idealTempMaxC: 2.0,
    warmRiskTempC: 5.0,
    idealRhPct: 92,
    idealRhMinPct: 90,
    idealRhMaxPct: 95,
    chillThresholdC: -0.5,
    ripeChillThresholdC: -0.5,
    baseRespAtRef: 16.5,
    refTempC: 1.0,
    q10: 2.8,
    ethyleneGenMult: 0.22,
    ethyleneDecaySens: 0.08,
    baseShelfDays: 8.5,
    maxShelfDays: 11,
    brixRef: 8.6,
    defectLabel: 'Tipburn/Mold',
    prices: { gradeA: 6.4, gradeB: 3.9, processing: 1.5 },
    crateColorHex: 0x8a6443,
    produceColorHex: 0xc91e32,
    defaultBrix: 9.8,
    starterRipenessA: 'Full Crimson',
    starterRipenessB: 'Half-Red',
    starterDayA: 56,
    starterDayB: 58,
    starterMassA: 14,
    starterMassB: 11,
  },
  'hydroponic-nft': {
    modelId: 'hydroponic-nft',
    cropLabel: 'NFT Butterhead Lettuce',
    shortLabel: 'LETTUCE',
    packagingLabel: 'Hydro-Cooled Totes',
    benchmarkLabel: 'UC Davis 1.5°C',
    idealTempC: 1.5,
    idealTempMinC: 1.0,
    idealTempMaxC: 2.0,
    warmRiskTempC: 6.0,
    idealRhPct: 95,
    idealRhMinPct: 93,
    idealRhMaxPct: 96,
    chillThresholdC: -0.3,
    ripeChillThresholdC: -0.3,
    baseRespAtRef: 11.5,
    refTempC: 1.5,
    q10: 2.5,
    ethyleneGenMult: 0.14,
    ethyleneDecaySens: 0.28,
    baseShelfDays: 13,
    maxShelfDays: 16,
    brixRef: 3.5,
    defectLabel: 'Tipburn',
    prices: { gradeA: 3.8, gradeB: 2.35, processing: 0.85 },
    crateColorHex: 0x2c6878,
    produceColorHex: 0x76b848,
    defaultBrix: 3.8,
    starterRipenessA: 'Crisp Mature',
    starterRipenessB: 'Heart Forming',
    starterDayA: 36,
    starterDayB: 39,
    starterMassA: 16,
    starterMassB: 14,
  },
  'open-furrow': {
    modelId: 'open-furrow',
    cropLabel: 'Mulched Bell Pepper',
    shortLabel: 'BELL PEPPER',
    packagingLabel: 'Vented Pepper Bins',
    benchmarkLabel: 'UC Davis 8.5°C',
    idealTempC: 8.5,
    idealTempMinC: 7.5,
    idealTempMaxC: 9.5,
    warmRiskTempC: 13.5,
    idealRhPct: 92,
    idealRhMinPct: 90,
    idealRhMaxPct: 95,
    chillThresholdC: 7.0,
    ripeChillThresholdC: 6.5,
    baseRespAtRef: 10.4,
    refTempC: 8.5,
    q10: 2.3,
    ethyleneGenMult: 0.35,
    ethyleneDecaySens: 0.12,
    baseShelfDays: 15,
    maxShelfDays: 19,
    brixRef: 5.5,
    defectLabel: 'BER',
    prices: { gradeA: 3.1, gradeB: 1.95, processing: 0.8 },
    crateColorHex: 0x3b6e8c,
    produceColorHex: 0xe3541e,
    defaultBrix: 6.2,
    starterRipenessA: 'Red Ripe',
    starterRipenessB: 'Turning',
    starterDayA: 72,
    starterDayB: 75,
    starterMassA: 24,
    starterMassB: 18,
  },
};

export interface DispatchRecord {
  id: string;
  label: string;
  cropName: string;
  modelId?: FarmModelId;
  weightKg: number;
  grade: MarketGrade;
  pricePerKg: number;
  revenueUsd: number;
  day: number;
}

export interface StoredBatch {
  id: string;
  label: string;
  cropName: string;
  modelId?: FarmModelId;
  harvestDay: number;
  weightKg: number;
  ripeness: RipenessStage;
  coreTempC: number;
  weightLossPct: number;
  chillingInjuryPct: number;
  qualityPct: number;
  shelfLifeDays: number;
  grade: MarketGrade;
  brixDeg?: number;
  gradeSplit?: GradeSplit;
}

export interface FarmerMaintenanceTask {
  id: string;
  label: string;
  benefit: string;
  completed: boolean;
}

export interface WarehouseState {
  activeModelId: FarmModelId;
  targetTempC: number; // 0..22°C (crop-specific ideal: 1°C strawberry, 1.5°C lettuce, 8.5°C pepper, 12.5°C tomato)
  targetRhPct: number; // 65..96%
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
  totalEnergyCostUsd: number;
  totalSpoiledKg: number;
  dispatchLog: DispatchRecord[];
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
  {
    id: 'footbath',
    label: 'Refresh entry disinfectant footbath mat',
    benefit: 'Blocks soil-borne pathogens at vestibule',
    completed: false,
  },
  {
    id: 'ipm-scout',
    label: 'Service sticky cards & Tuta pheromone trap',
    benefit: 'Cuts whitefly, thrips & Tuta absoluta risk',
    completed: false,
  },
];

export function getMaintenanceTasksForCrop(modelId: FarmModelId): FarmerMaintenanceTask[] {
  if (modelId === 'strawberry-cocopeat') {
    return [
      {
        id: 'prune',
        label: 'Trim stolon runners & old basal leaves',
        benefit: 'Redirects assimilates to hanging berry trusses & keeps crown airy',
        completed: false,
      },
      {
        id: 'drip-flush',
        label: 'Flush arrow-stake micro-tubes & check 20% leachate',
        benefit: 'Prevents coir slab salt accumulation above 1.8 dS/m',
        completed: false,
      },
      {
        id: 'pad-clean',
        label: 'Rinse cooling pad & verify HAF airflow across gutters',
        benefit: 'Keeps canopy cool (<22°C) and suppresses Botrytis gray mold',
        completed: false,
      },
      {
        id: 'calibrate',
        label: 'Calibrate coir drain EC (<1.5 dS/m) & pH (5.7)',
        benefit: 'Protects iron uptake & delicate strawberry feeder roots',
        completed: false,
      },
      {
        id: 'footbath',
        label: 'Sanitize punnet trays & entry biosecurity mat',
        benefit: 'Extends cold-room berry shelf life & prevents gray mold spores',
        completed: false,
      },
      {
        id: 'ipm-scout',
        label: 'Scout trusses for Botrytis, thrips & two-spotted mites',
        benefit: 'Protects flower pollination and Grade A fruit appearance',
        completed: false,
      },
    ];
  }
  if (modelId === 'hydroponic-nft') {
    return [
      {
        id: 'prune',
        label: 'Inspect rosette heads for marginal calcium tipburn',
        benefit: 'Ensures crisp Grade A leaves and strong HAF transpiration',
        completed: false,
      },
      {
        id: 'drip-flush',
        label: 'Check NFT gully flow rate (1.5 L/min) & air stones',
        benefit: 'Keeps root-zone dissolved oxygen > 6.5 mg/L',
        completed: false,
      },
      {
        id: 'pad-clean',
        label: 'Verify sump chiller & cooling pad delta-T',
        benefit: 'Keeps nutrient solution < 20°C to prevent Pythium root rot',
        completed: false,
      },
      {
        id: 'calibrate',
        label: 'Calibrate sump EC (1.4 dS/m) & pH (5.8) dosing probes',
        benefit: 'Prevents rapid closed-loop pH drift in NFT reservoir',
        completed: false,
      },
      {
        id: 'footbath',
        label: 'Sanitize harvest totes & vestibule disinfectant mat',
        benefit: 'Maintains food-grade leafy greens cold-chain hygiene',
        completed: false,
      },
      {
        id: 'ipm-scout',
        label: 'Check yellow sticky cards for aphids & fungus gnats',
        benefit: 'Protects tender butterhead foliage without sprays',
        completed: false,
      },
    ];
  }
  if (modelId === 'open-furrow') {
    return [
      {
        id: 'prune',
        label: 'Train twin-stem pepper shoots & clear basal canopy',
        benefit: 'Balances fruit load and improves spray/air penetration',
        completed: false,
      },
      {
        id: 'drip-flush',
        label: 'Check furrow gates & silver mulch film tension',
        benefit: 'Reduces soil evaporation and maintains uniform infiltration',
        completed: false,
      },
      {
        id: 'pad-clean',
        label: 'Inspect shade cloth & evaporative pad circulation',
        benefit: 'Prevents pepper sunscald and blossom drop above 31°C',
        completed: false,
      },
      {
        id: 'calibrate',
        label: 'Check soil EC, calcium supply & harvest bins',
        benefit: 'Prevents pepper blossom-end rot & skin bruising',
        completed: false,
      },
      {
        id: 'footbath',
        label: 'Refresh vestibule disinfectant footbath mat',
        benefit: 'Blocks Phytophthora and soil-borne wilt pathogens',
        completed: false,
      },
      {
        id: 'ipm-scout',
        label: 'Scout flower buds for thrips, mites & fruit borer',
        benefit: 'Preserves glossy blocky pepper export grade',
        completed: false,
      },
    ];
  }
  return INITIAL_MAINTENANCE_TASKS.map((t) => ({ ...t }));
}

function buildStarterBatches(modelId: FarmModelId): StoredBatch[] {
  const p = CROP_COLD_CHAIN_PROFILES[modelId];
  const shelfA = Number((p.baseShelfDays * 0.78).toFixed(1));
  const shelfB = Number((p.baseShelfDays * 0.94).toFixed(1));
  return [
    {
      id: `B-101-${modelId.slice(0, 3)}`,
      label: 'Batch #101',
      cropName: p.cropLabel,
      modelId,
      harvestDay: p.starterDayA,
      weightKg: p.starterMassA,
      ripeness: p.starterRipenessA,
      coreTempC: Number((p.idealTempC + 0.4).toFixed(1)),
      weightLossPct: 0.5,
      chillingInjuryPct: 0,
      qualityPct: 96,
      shelfLifeDays: shelfA,
      grade: 'Grade A Export',
      brixDeg: p.defaultBrix,
      gradeSplit: { gradeAPct: 84, gradeBPct: 12, processingPct: 4 },
    },
    {
      id: `B-102-${modelId.slice(0, 3)}`,
      label: 'Batch #102',
      cropName: p.cropLabel,
      modelId,
      harvestDay: p.starterDayB,
      weightKg: p.starterMassB,
      ripeness: p.starterRipenessB,
      coreTempC: Number((p.idealTempC + 1.1).toFixed(1)),
      weightLossPct: 0.3,
      chillingInjuryPct: 0,
      qualityPct: 98,
      shelfLifeDays: shelfB,
      grade: 'Grade A Export',
      brixDeg: Number((p.defaultBrix - 0.3).toFixed(1)),
      gradeSplit: { gradeAPct: 88, gradeBPct: 9, processingPct: 3 },
    },
  ];
}

export function createInitialWarehouseState(modelId: FarmModelId = 'polyhouse-drip'): WarehouseState {
  const profile = CROP_COLD_CHAIN_PROFILES[modelId];
  const starterBatches = buildStarterBatches(modelId);
  const starterMass = starterBatches.reduce((sum, b) => sum + b.weightKg, 0);
  return {
    activeModelId: modelId,
    targetTempC: profile.idealTempC,
    targetRhPct: profile.idealRhPct,
    chamberTempC: Number((profile.idealTempC + 0.5).toFixed(1)),
    chamberRhPct: Math.max(85, profile.idealRhPct - 1),
    ethyleneScrubberOn: true,
    hydroCoolerOn: true,
    ethylenePpm: Number((0.38 * Math.max(0.35, profile.ethyleneGenMult)).toFixed(2)),
    respirationMgCo2KgH: computeRespirationRate(
      profile.idealTempC + 0.5,
      profile.starterRipenessA,
      modelId,
    ),
    coolingLoadKw: profile.idealTempC <= 3 ? 1.38 : 0.92,
    dailyEnergyKwh: profile.idealTempC <= 3 ? 22.8 : 14.8,
    totalHarvestedKg: starterMass,
    totalDispatchedKg: 0,
    totalRevenueUsd: 0,
    totalEnergyCostUsd: 2.1,
    totalSpoiledKg: 0,
    dispatchLog: [],
    batches: starterBatches,
    maintenance: getMaintenanceTasksForCrop(modelId),
    transferPulse: 0,
    autoSetupMode: false,
    lastAutoReason: null,
  };
}

/**
 * Re-tunes the FPO cold-storage factory when the user switches the polyhouse crop preset,
 * preserving dispatch revenue history while syncing cold-chain setpoints, maintenance checklist,
 * and starter crates to the newly selected crop.
 */
export function syncWarehouseForCrop(prev: WarehouseState, modelId: FarmModelId): WarehouseState {
  if (prev.activeModelId === modelId) return prev;
  const profile = CROP_COLD_CHAIN_PROFILES[modelId];
  const nextTasks = getMaintenanceTasksForCrop(modelId).map((task) => {
    const existing = prev.maintenance.find((m) => m.id === task.id);
    return existing ? { ...task, completed: existing.completed } : task;
  });
  const hasMatchingBatch = prev.batches.some((b) => (b.modelId ?? prev.activeModelId) === modelId);
  const nextBatches = hasMatchingBatch ? prev.batches : buildStarterBatches(modelId);
  const nextResp = computeRespirationRate(
    profile.idealTempC + 0.4,
    nextBatches[0]?.ripeness ?? profile.starterRipenessA,
    modelId,
  );
  return {
    ...prev,
    activeModelId: modelId,
    targetTempC: profile.idealTempC,
    targetRhPct: profile.idealRhPct,
    chamberTempC: Number((profile.idealTempC + 0.4).toFixed(1)),
    chamberRhPct: Math.max(85, profile.idealRhPct - 1),
    ethylenePpm: Number((0.36 * Math.max(0.35, profile.ethyleneGenMult)).toFixed(2)),
    respirationMgCo2KgH: nextResp,
    batches: nextBatches,
    maintenance: nextTasks,
    lastAutoReason: prev.autoSetupMode
      ? `Synced for ${profile.cropLabel}: ${profile.idealTempC.toFixed(1)}°C · ${profile.idealRhPct}% RH`
      : null,
  };
}

export function computeOptimalColdChain(
  batches: StoredBatch[],
  modelId: FarmModelId = 'polyhouse-drip',
): {
  targetTempC: number;
  targetRhPct: number;
  ethyleneScrubberOn: boolean;
  hydroCoolerOn: boolean;
  reason: string;
} {
  const profile = CROP_COLD_CHAIN_PROFILES[modelId];
  const hasWarm = batches.some((b) => b.coreTempC > profile.idealTempC + 3.5);

  if (modelId === 'strawberry-cocopeat') {
    return {
      targetTempC: 1.0,
      targetRhPct: 92,
      ethyleneScrubberOn: true,
      hydroCoolerOn: hasWarm || batches.length > 0,
      reason: hasWarm
        ? 'Forced-air pre-cool active for Strawberry: 1.0°C · 92% RH (rapid field-heat removal, zero chill injury)'
        : 'Auto-tuned for Tabletop Strawberry: 1.0°C · 92% RH (cuts Q10 respiration & Botrytis growth)',
    };
  }

  if (modelId === 'hydroponic-nft') {
    return {
      targetTempC: 1.5,
      targetRhPct: 95,
      ethyleneScrubberOn: true,
      hydroCoolerOn: hasWarm,
      reason:
        'Auto-tuned for NFT Butterhead Lettuce: 1.5°C · 95% RH (max leaf turgor + C₂H₄ russet-spot protection)',
    };
  }

  if (modelId === 'open-furrow') {
    return {
      targetTempC: 8.5,
      targetRhPct: 92,
      ethyleneScrubberOn: true,
      hydroCoolerOn: hasWarm,
      reason:
        'Auto-tuned for Bell Pepper: 8.5°C · 92% RH (above 7°C chill injury line, prevents shriveling)',
    };
  }

  if (batches.length === 0) {
    return {
      targetTempC: 12.5,
      targetRhPct: 90,
      ethyleneScrubberOn: true,
      hydroCoolerOn: false,
      reason: 'Standby balanced tomato storage (12.5°C / 90% RH)',
    };
  }
  const hasGreen = batches.some((b) => b.ripeness === 'Mature Green');
  const hasRipe = batches.some((b) => b.ripeness === 'Red Ripe' || b.ripeness === 'Pink');

  if (hasRipe && !hasGreen) {
    return {
      targetTempC: 10.5,
      targetRhPct: 92,
      ethyleneScrubberOn: true,
      hydroCoolerOn: hasWarm,
      reason: 'Auto-tuned for Red Ripe / Pink Tomato: 10.5°C · 92% RH (max firmness, zero chilling injury)',
    };
  }
  if (hasGreen && !hasRipe) {
    return {
      targetTempC: 14.0,
      targetRhPct: 90,
      ethyleneScrubberOn: true,
      hydroCoolerOn: hasWarm,
      reason: 'Auto-tuned for Mature Green Tomato: 14.0°C · 90% RH (prevents chilling injury)',
    };
  }
  return {
    targetTempC: 12.5,
    targetRhPct: 90,
    ethyleneScrubberOn: true,
    hydroCoolerOn: hasWarm,
    reason: 'Auto-tuned for mixed ripeness Tomato: 12.5°C · 90% RH (UC Davis sweet spot)',
  };
}

export function applyAutoSetup(prev: WarehouseState): WarehouseState {
  const opt = computeOptimalColdChain(prev.batches, prev.activeModelId ?? 'polyhouse-drip');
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

export function getRipenessFromGrowth(
  growthProgress: number,
  modelId: FarmModelId = 'polyhouse-drip',
): RipenessStage {
  if (modelId === 'strawberry-cocopeat') {
    if (growthProgress >= 0.85) return 'Full Crimson';
    if (growthProgress >= 0.68) return 'Half-Red';
    if (growthProgress >= 0.52) return 'White Blush';
    return 'Green Fruit';
  }
  if (modelId === 'hydroponic-nft') {
    if (growthProgress >= 0.82) return 'Crisp Mature';
    if (growthProgress >= 0.52) return 'Heart Forming';
    return 'Young Rosette';
  }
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

export function pricePerKg(
  grade: MarketGrade,
  modelId: FarmModelId = 'polyhouse-drip',
): number {
  const prices = CROP_COLD_CHAIN_PROFILES[modelId].prices;
  switch (grade) {
    case 'Grade A Export':
      return prices.gradeA;
    case 'Grade B Local':
      return prices.gradeB;
    case 'Processing':
      return prices.processing;
    default:
      return 0;
  }
}

export function estimateGradeSplit(
  brixDeg: number,
  defectRiskPct: number,
  modelId: FarmModelId = 'polyhouse-drip',
): GradeSplit {
  const profile = CROP_COLD_CHAIN_PROFILES[modelId];
  const defectPenalty = clamp(defectRiskPct * 0.65, 0, 52);
  const brixBonus = clamp((brixDeg - profile.brixRef) * 6.5, -12, 14);
  const gradeAPct = Math.round(clamp(78 + brixBonus - defectPenalty, 15, 93));
  const processingPct = Math.round(clamp(4 + defectPenalty * 0.45, 2, 48));
  const gradeBPct = Math.max(0, 100 - gradeAPct - processingPct);
  return { gradeAPct, gradeBPct, processingPct };
}

export interface ShelfLifeCurvePoint {
  day: number;
  currentQuality: number;
  idealQuality: number;
}

/**
 * Projects 14-day Arrhenius quality retention curve comparing current chamber temp & C2H4
 * against the selected crop's UC Davis ideal cold-chain benchmark.
 */
export function computeShelfLifeProjection(
  chamberTempC: number,
  ethylenePpm: number,
  startQualityPct = 96,
  modelId: FarmModelId = 'polyhouse-drip',
): ShelfLifeCurvePoint[] {
  const p = CROP_COLD_CHAIN_PROFILES[modelId];
  const refStage = p.starterRipenessA;
  const curResp = computeRespirationRate(chamberTempC, refStage, modelId);
  const idealResp = computeRespirationRate(p.idealTempC, refStage, modelId);
  const chillPenalty =
    p.chillThresholdC > 0 && chamberTempC < p.chillThresholdC
      ? (p.chillThresholdC - chamberTempC) * 4.2
      : 0;

  // Scale daily decay so ideal storage hits 35% spoil line around p.baseShelfDays
  const idealDailyBase = (61 / Math.max(6, p.baseShelfDays));
  const respRatio = curResp / Math.max(4, idealResp);
  const curDecayDay =
    idealDailyBase * respRatio * (1 + ethylenePpm * p.ethyleneDecaySens) + chillPenalty;
  const idealDecayDay = idealDailyBase * (1 + 0.35 * p.ethyleneDecaySens);

  const pts: ShelfLifeCurvePoint[] = [];
  for (let d = 0; d <= 14; d += 2) {
    pts.push({
      day: d,
      currentQuality: Math.round(clamp(startQualityPct - curDecayDay * d, 0, 100)),
      idealQuality: Math.round(clamp(startQualityPct - idealDecayDay * d, 0, 100)),
    });
  }
  return pts;
}

/**
 * Computes Arrhenius / Q10 respiration rate (mg CO2 / kg·h) calibrated per crop.
 * Strawberries at 1°C respire ~16.5 mg/kg·h, rising sharply with Q10 = 2.8 at room temp (>140 mg/kg·h).
 */
export function computeRespirationRate(
  tempC: number,
  ripeness: RipenessStage,
  modelId: FarmModelId = 'polyhouse-drip',
): number {
  const p = CROP_COLD_CHAIN_PROFILES[modelId];
  const stageMult =
    ripeness === 'Full Crimson' || ripeness === 'Red Ripe'
      ? 1.12
      : ripeness === 'Pink' || ripeness === 'Half-Red'
        ? 1.24
        : ripeness === 'Turning' || ripeness === 'White Blush' || ripeness === 'Crisp Mature'
          ? 1.15
          : ripeness === 'Breaker' || ripeness === 'Heart Forming'
            ? 0.96
            : 0.78;
  const q10Factor = Math.pow(p.q10, (tempC - p.refTempC) / 10);
  const maxCap = modelId === 'strawberry-cocopeat' ? 165 : 75;
  return Number(clamp(p.baseRespAtRef * stageMult * q10Factor, 4.5, maxCap).toFixed(1));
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
  const modelId: FarmModelId = prev.activeModelId ?? 'polyhouse-drip';
  const activeProfile = CROP_COLD_CHAIN_PROFILES[modelId];

  let activeTargetTemp = prev.targetTempC;
  let activeTargetRh = prev.targetRhPct;
  let activeScrubber = prev.ethyleneScrubberOn;
  let activeHydro = prev.hydroCoolerOn;
  let activeReason = prev.lastAutoReason;
  if (prev.autoSetupMode) {
    const opt = computeOptimalColdChain(prev.batches, modelId);
    activeTargetTemp = opt.targetTempC;
    activeTargetRh = opt.targetRhPct;
    activeScrubber = opt.ethyleneScrubberOn;
    activeHydro = opt.hydroCoolerOn;
    activeReason = opt.reason;
  }

  const h = Math.min(dtHours, 0.5);
  // Cold-room envelope thermal response toward setpoint (supports down to 0°C for berries & greens)
  const tempPull = (activeTargetTemp - prev.chamberTempC) * 1.45 * h;
  const ambientLeak = (outsideTempC - prev.chamberTempC) * 0.045 * h;
  const chamberTempC = Number(clamp(prev.chamberTempC + tempPull + ambientLeak, 0, 28).toFixed(2));

  const rhPull = (activeTargetRh - prev.chamberRhPct) * 1.35 * h;
  const chamberRhPct = Number(clamp(prev.chamberRhPct + rhPull, 50, 97).toFixed(1));

  // Saturation VPD inside cold room drives transpiration moisture loss
  const es = saturationVaporPressureKpa(chamberTempC);
  const vpdKpa = Math.max(0.03, es * (1 - chamberRhPct / 100));

  const totalMassKg = prev.batches.reduce((acc, b) => acc + b.weightKg, 0);
  const meanResp =
    prev.batches.length > 0
      ? Number(
          (
            prev.batches.reduce(
              (acc, b) =>
                acc + computeRespirationRate(chamberTempC, b.ripeness, b.modelId ?? modelId),
              0,
            ) / prev.batches.length
          ).toFixed(1),
        )
      : computeRespirationRate(chamberTempC, activeProfile.starterRipenessA, modelId);

  // Ethylene accumulation weighted by crop climacteric rate; scrubber strips C2H4 exponentially
  const ethyleneGen = (totalMassKg / 100) * (meanResp / 12) * 0.24 * activeProfile.ethyleneGenMult;
  const scrubRate = activeScrubber ? 0.65 : 0.06;
  const ethylenePpm = Number(
    clamp(prev.ethylenePpm + (ethyleneGen - prev.ethylenePpm * scrubRate) * h, 0.05, 12.0).toFixed(2),
  );

  // Cooling load (transmission + respiration heat + pull-down from field-warm fruit)
  const fieldHeatKw = prev.batches.reduce(
    (sum, b) => sum + Math.max(0, b.coreTempC - chamberTempC) * b.weightKg * 0.0024,
    0,
  );
  const envelopeKw = Math.max(0.22, (outsideTempC - chamberTempC) * 0.058);
  const respHeatKw = (totalMassKg * meanResp * 0.0032) / 10;
  const scrubberKw = activeScrubber ? 0.11 : 0;
  const hydroKw = activeHydro ? 0.28 : 0;
  const coolingLoadKw = Number(
    clamp(envelopeKw + respHeatKw + fieldHeatKw + scrubberKw + hydroKw, 0.2, 4.8).toFixed(2),
  );
  const dailyEnergyKwh = Number((coolingLoadKw * 16.5).toFixed(1));

  // Accumulate commercial farm cold-chain power tariff ($0.14 / kWh)
  const energyDeltaUsd = coolingLoadKw * h * 0.14;
  const totalEnergyCostUsd = Number(((prev.totalEnergyCostUsd ?? 0) + energyDeltaUsd).toFixed(2));

  let newlySpoiledKg = 0;

  // Evolve each stored batch using its own crop profile
  const batches: StoredBatch[] = prev.batches.map((b) => {
    const bModel: FarmModelId = b.modelId ?? modelId;
    const bp = CROP_COLD_CHAIN_PROFILES[bModel];
    const coolRate = activeHydro ? 2.1 : 0.54;
    const coreTempC = Number(
      clamp(b.coreTempC + (chamberTempC - b.coreTempC) * coolRate * h, 0, 34).toFixed(1),
    );

    // Crop-specific chilling injury threshold (Strawberry & Lettuce have <0°C -> zero chill injury above freezing)
    const chillThreshold =
      b.ripeness === 'Red Ripe' ? bp.ripeChillThresholdC : bp.chillThresholdC;
    const chillDelta =
      chillThreshold > 0 && coreTempC < chillThreshold
        ? (chillThreshold - coreTempC) * 0.55 * h
        : 0;
    const chillingInjuryPct = Number(clamp(b.chillingInjuryPct + chillDelta, 0, 100).toFixed(1));

    // Moisture transpiration loss driven by cold-room VPD (soft berries & leafy greens lose moisture faster)
    const cropTranspMult =
      bModel === 'strawberry-cocopeat' ? 1.45 : bModel === 'hydroponic-nft' ? 1.6 : 1.0;
    const wlDelta = vpdKpa * 0.08 * cropTranspMult * h;
    const weightLossPct = Number(clamp(b.weightLossPct + wlDelta, 0, 35).toFixed(2));

    // Respiration & ethylene accelerate senescence / quality drop
    const resp = computeRespirationRate(coreTempC, b.ripeness, bModel);
    const idealResp = computeRespirationRate(bp.idealTempC, b.ripeness, bModel);
    const ethMult = 1 + ethylenePpm * bp.ethyleneDecaySens;
    const baseHourlyDecay = 61 / (Math.max(6, bp.baseShelfDays) * 24);
    const decayPerHr =
      baseHourlyDecay * (resp / Math.max(4, idealResp)) * ethMult +
      chillDelta * 0.65 +
      wlDelta * 0.9;
    const qualityPct = Number(clamp(b.qualityPct - decayPerHr * h, 0, 100).toFixed(1));

    // Remaining shelf life estimate in days at current chamber conditions
    const baseDays = Math.max(0, (qualityPct - 35) / 65) * bp.baseShelfDays;
    const tempShelfFactor = clamp(idealResp / Math.max(4.5, resp), 0.16, 1.35);
    const shelfLifeDays = Number(
      clamp(baseDays * tempShelfFactor * (1 / ethMult), 0, bp.maxShelfDays).toFixed(1),
    );

    const nextGrade = gradeFromBatch(qualityPct, chillingInjuryPct);
    if (b.grade !== 'Spoiled' && nextGrade === 'Spoiled') {
      newlySpoiledKg += b.weightKg;
    }

    return {
      ...b,
      coreTempC,
      weightLossPct,
      chillingInjuryPct,
      qualityPct,
      shelfLifeDays,
      grade: nextGrade,
    };
  });

  const transferPulse = prev.transferPulse > 0 ? Math.max(0, prev.transferPulse - h * 1.4) : 0;

  return {
    ...prev,
    activeModelId: modelId,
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
    totalEnergyCostUsd,
    totalSpoiledKg: Math.round((prev.totalSpoiledKg ?? 0) + newlySpoiledKg),
    batches,
    transferPulse,
  };
}

export function harvestTomatoBatch(
  prev: WarehouseState,
  physics: PhysicsSnapshot,
  cropLabel: string,
  brixDeg = 5.2,
  berRiskPct = 6,
  modelIdOverride?: FarmModelId,
): WarehouseState {
  const modelId: FarmModelId = modelIdOverride ?? prev.activeModelId ?? 'polyhouse-drip';
  const profile = CROP_COLD_CHAIN_PROFILES[modelId];
  const ripeness = getRipenessFromGrowth(physics.growthProgress, modelId);
  const weightScale =
    modelId === 'strawberry-cocopeat' ? 3.4 : modelId === 'hydroponic-nft' ? 4.2 : 5.2;
  const weightKg = Math.round(clamp(physics.biomassKgSqM * weightScale + 6, 8, 65));
  const nextNum = 101 + prev.batches.length + (prev.dispatchLog?.length ?? 0);
  const fieldTemp = clamp(physics.climate.tempC + 1.8, 12, 34);
  const initialShelf = Number(
    (
      profile.baseShelfDays *
      (ripeness === 'Mature Green' || ripeness === 'Green Fruit'
        ? 1.1
        : ripeness === 'Breaker' || ripeness === 'White Blush'
          ? 0.96
          : 0.85)
    ).toFixed(1),
  );
  const gradeSplit = estimateGradeSplit(brixDeg, berRiskPct, modelId);
  const initialQuality = Math.round(clamp(99 - berRiskPct * 0.25, 74, 99));

  const newBatch: StoredBatch = {
    id: `B-${nextNum}-${Date.now().toString(36).slice(-3)}`,
    label: `Batch #${nextNum}`,
    cropName: cropLabel || profile.cropLabel,
    modelId,
    harvestDay: Math.round(physics.daysAfterTransplant),
    weightKg,
    ripeness,
    coreTempC: Number(fieldTemp.toFixed(1)),
    weightLossPct: 0,
    chillingInjuryPct: 0,
    qualityPct: initialQuality,
    shelfLifeDays: initialShelf,
    grade: gradeFromBatch(initialQuality, 0),
    brixDeg: Number(brixDeg.toFixed(1)),
    gradeSplit,
  };

  return {
    ...prev,
    activeModelId: modelId,
    totalHarvestedKg: prev.totalHarvestedKg + weightKg,
    batches: [newBatch, ...prev.batches].slice(0, 8),
    transferPulse: 1.0,
  };
}

export const harvestCropBatch = harvestTomatoBatch;

export function dispatchBatch(
  prev: WarehouseState,
  batchId: string,
  currentDay = 0,
): WarehouseState {
  const target = prev.batches.find((b) => b.id === batchId);
  if (!target) return prev;
  const bModel: FarmModelId = target.modelId ?? prev.activeModelId ?? 'polyhouse-drip';
  const sellableKg = target.weightKg * (1 - target.weightLossPct / 100);
  const unitPrice = pricePerKg(target.grade, bModel);
  const revenue = Math.round(sellableKg * unitPrice);
  const record: DispatchRecord = {
    id: `D-${Date.now().toString(36)}`,
    label: target.label,
    cropName: target.cropName,
    modelId: bModel,
    weightKg: target.weightKg,
    grade: target.grade,
    pricePerKg: unitPrice,
    revenueUsd: revenue,
    day: currentDay || target.harvestDay,
  };
  return {
    ...prev,
    totalDispatchedKg: Math.round(prev.totalDispatchedKg + target.weightKg),
    totalRevenueUsd: prev.totalRevenueUsd + revenue,
    dispatchLog: [record, ...(prev.dispatchLog ?? [])].slice(0, 12),
    batches: prev.batches.filter((b) => b.id !== batchId),
  };
}

export function sanitizeWarehouseState(raw?: Partial<WarehouseState>): WarehouseState {
  const validModels: FarmModelId[] = [
    'polyhouse-drip',
    'strawberry-cocopeat',
    'hydroponic-nft',
    'open-furrow',
  ];
  const activeModelId: FarmModelId =
    raw && validModels.includes(raw.activeModelId as FarmModelId)
      ? (raw.activeModelId as FarmModelId)
      : 'polyhouse-drip';
  const base = createInitialWarehouseState(activeModelId);
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    activeModelId,
    targetTempC:
      typeof raw.targetTempC === 'number' && raw.targetTempC >= 0 && raw.targetTempC <= 22
        ? raw.targetTempC
        : base.targetTempC,
    targetRhPct:
      typeof raw.targetRhPct === 'number' && raw.targetRhPct >= 65 && raw.targetRhPct <= 96
        ? raw.targetRhPct
        : base.targetRhPct,
    chamberTempC:
      typeof raw.chamberTempC === 'number' ? clamp(raw.chamberTempC, 0, 28) : base.chamberTempC,
    chamberRhPct:
      typeof raw.chamberRhPct === 'number' ? clamp(raw.chamberRhPct, 50, 97) : base.chamberRhPct,
    ethyleneScrubberOn:
      typeof raw.ethyleneScrubberOn === 'boolean' ? raw.ethyleneScrubberOn : base.ethyleneScrubberOn,
    hydroCoolerOn:
      typeof raw.hydroCoolerOn === 'boolean' ? raw.hydroCoolerOn : base.hydroCoolerOn,
    ethylenePpm:
      typeof raw.ethylenePpm === 'number' ? clamp(raw.ethylenePpm, 0.05, 12) : base.ethylenePpm,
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
    totalEnergyCostUsd:
      typeof raw.totalEnergyCostUsd === 'number' && raw.totalEnergyCostUsd >= 0
        ? raw.totalEnergyCostUsd
        : base.totalEnergyCostUsd,
    totalSpoiledKg:
      typeof raw.totalSpoiledKg === 'number' && raw.totalSpoiledKg >= 0
        ? raw.totalSpoiledKg
        : base.totalSpoiledKg,
    dispatchLog: Array.isArray(raw.dispatchLog) ? raw.dispatchLog.slice(0, 12) : base.dispatchLog,
    batches: Array.isArray(raw.batches) ? raw.batches.slice(0, 8) : base.batches,
    maintenance: Array.isArray(raw.maintenance)
      ? base.maintenance.map((task) => {
          const saved = raw.maintenance?.find((m) => m && m.id === task.id);
          return saved ? { ...task, completed: Boolean(saved.completed) } : task;
        })
      : base.maintenance,
    transferPulse: 0,
    autoSetupMode: typeof raw.autoSetupMode === 'boolean' ? raw.autoSetupMode : false,
    lastAutoReason: typeof raw.lastAutoReason === 'string' ? raw.lastAutoReason : null,
  };
}

