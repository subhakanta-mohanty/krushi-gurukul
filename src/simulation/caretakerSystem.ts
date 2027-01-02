import { FarmModelId, PhysicsSnapshot, SimulationState } from '../types/classroom';
import { AdvancedAgronomyMetrics, FaultMode } from './advancedAgronomy';
import { CROP_COLD_CHAIN_PROFILES, getHarvestReadinessPct, WarehouseState } from './postHarvestPhysics';
import { WH_STORAGE_DROP_X, WH_STORAGE_DROP_Z } from '../scene/farmRoadPath';

export type CaretakerMode = 'auto' | 'manual';
export type PolyhouseDoorMode = 'auto' | 'open' | 'closed';
export type CaretakerCameraMode = 'orbit' | 'shoulder' | 'pov';
export type CaretakerShiftPhase =
  | 'Morning Scout'
  | 'Midday Ops'
  | 'Afternoon Harvest'
  | 'Dusk Lockup';

export type CaretakerTaskId =
  | 'idle'
  | 'footbath'
  | 'drip-flush'
  | 'calibrate'
  | 'prune'
  | 'ipm-scout'
  | 'pollination'
  | 'pad-clean'
  | 'plc-round'
  | 'harvest'
  | 'fpo-cold-check'
  | 'weather-pond'
  | 'cistern-refill';

export type CaretakerPosture = 'standing' | 'crouch' | 'reach-high';

export interface CaretakerTaskDef {
  id: Exclude<CaretakerTaskId, 'idle'>;
  label: string;
  shortLabel: string;
  area: 'inside' | 'outside' | 'fpo';
  x: number;
  z: number;
  faceAngle: number; // radians (0 = +Z)
  durationSec: number;
  tool: 'tablet' | 'shears' | 'sprayer' | 'wrench' | 'crate';
  posture: CaretakerPosture;
  effectSummary: string;
}

export const CARETAKER_TASKS: CaretakerTaskDef[] = [
  {
    id: 'footbath',
    label: 'Sanitize Entry Footbath',
    shortLabel: 'Footbath',
    area: 'inside',
    x: 0.0,
    z: 3.45,
    faceAngle: 0,
    durationSec: 3.4,
    tool: 'sprayer',
    posture: 'crouch',
    effectSummary: 'Refreshed disinfectant mat & biosecurity seal',
  },
  {
    id: 'drip-flush',
    label: 'Flush Drip Lines & Check Valves',
    shortLabel: 'Drip Lines',
    area: 'outside',
    x: -5.72,
    z: 1.85,
    faceAngle: Math.PI / 2,
    durationSec: 4.5,
    tool: 'wrench',
    posture: 'crouch',
    effectSummary: 'Cleared drip biofilm, restored EU% & valve pressure',
  },
  {
    id: 'calibrate',
    label: 'Check Lysimeter & EC/pH Probes',
    shortLabel: 'EC/pH & Drain',
    area: 'inside',
    x: -0.48,
    z: 2.35,
    faceAngle: -Math.PI / 2,
    durationSec: 4.2,
    tool: 'tablet',
    posture: 'crouch',
    effectSummary: 'Verified runoff EC/pH & calibrated injector dosing',
  },
  {
    id: 'prune',
    label: 'Prune Suckers & Trellis Twines',
    shortLabel: 'Prune & Tie',
    area: 'inside',
    x: 0.52,
    z: -0.45,
    faceAngle: Math.PI / 2,
    durationSec: 4.8,
    tool: 'shears',
    posture: 'reach-high',
    effectSummary: 'Pruned lower suckers & tightened trellis hooks',
  },
  {
    id: 'ipm-scout',
    label: 'Scout Sticky Cards & Tuta Trap',
    shortLabel: 'IPM Traps',
    area: 'inside',
    x: -0.22,
    z: -1.35,
    faceAngle: 0.25,
    durationSec: 4.0,
    tool: 'tablet',
    posture: 'standing',
    effectSummary: 'Logged sticky-card catch & checked pheromone lure',
  },
  {
    id: 'pollination',
    label: 'Inspect Bumblebee Hive & PAR Bar',
    shortLabel: 'Bee Hive',
    area: 'inside',
    x: 0.12,
    z: 1.65,
    faceAngle: 0.95,
    durationSec: 3.6,
    tool: 'tablet',
    posture: 'standing',
    effectSummary: 'Confirmed bumblebee foraging & canopy PAR reading',
  },
  {
    id: 'pad-clean',
    label: 'Rinse Cooling Pad & Exhaust Fans',
    shortLabel: 'Pad & Fans',
    area: 'inside',
    x: 0.0,
    z: -3.25,
    faceAngle: Math.PI,
    durationSec: 4.4,
    tool: 'sprayer',
    posture: 'reach-high',
    effectSummary: 'Rinsed pad media & verified fan belts/airflow',
  },
  {
    id: 'plc-round',
    label: 'Inspect Climate PLC & Sensor Board',
    shortLabel: 'PLC Board',
    area: 'inside',
    x: 3.25,
    z: 3.72,
    faceAngle: Math.PI / 2 - 0.15,
    durationSec: 3.8,
    tool: 'tablet',
    posture: 'reach-high',
    effectSummary: 'Verified live 1Hz Climate PLC setpoints & cleared board warnings',
  },
  {
    id: 'harvest',
    label: 'Harvest Tomatoes → FPO Cold Room',
    shortLabel: 'Harvest Cart',
    area: 'inside',
    x: -0.48,
    z: 0.45,
    faceAngle: -Math.PI / 2,
    durationSec: 5.0,
    tool: 'crate',
    posture: 'standing',
    effectSummary: 'Picked ripe tomato crates & hauled by electric cart to FPO cold room',
  },
  {
    id: 'fpo-cold-check',
    label: 'Audit FPO Cold Room & SCADA Board',
    shortLabel: 'FPO SCADA',
    area: 'fpo',
    x: WH_STORAGE_DROP_X,
    z: WH_STORAGE_DROP_Z + 3.2,
    faceAngle: Math.PI / 2,
    durationSec: 4.0,
    tool: 'tablet',
    posture: 'reach-high',
    effectSummary: 'Verified FPO cold-chamber setpoint, blast-door seal & SCADA telemetry',
  },
  {
    id: 'weather-pond',
    label: 'Check Weather Station & Pond',
    shortLabel: 'Weather/Pond',
    area: 'outside',
    x: 5.45,
    z: 4.82,
    faceAngle: 0.85,
    durationSec: 4.0,
    tool: 'tablet',
    posture: 'standing',
    effectSummary: 'Logged solar, rain gauge, evap pan & pond level',
  },
  {
    id: 'cistern-refill',
    label: 'Inspect & Refill Rain Cistern',
    shortLabel: 'Cistern',
    area: 'outside',
    x: 5.75,
    z: 1.95,
    faceAngle: Math.PI - 0.35,
    durationSec: 4.2,
    tool: 'wrench',
    posture: 'crouch',
    effectSummary: 'Inspected cistern level & topped up clean water reserve',
  },
];

export const CARETAKER_TASK_MAP = new Map<string, CaretakerTaskDef>(
  CARETAKER_TASKS.map((t) => [t.id, t]),
);

type TaskOverride = Partial<
  Pick<CaretakerTaskDef, 'label' | 'shortLabel' | 'tool' | 'posture' | 'effectSummary'>
>;

const CROP_TASK_OVERRIDES: Record<
  FarmModelId,
  Partial<Record<Exclude<CaretakerTaskId, 'idle'>, TaskOverride>>
> = {
  'polyhouse-drip': {},
  'strawberry-cocopeat': {
    'drip-flush': {
      label: 'Flush Coir Drippers & Check Drain EC',
      shortLabel: 'Coir Drippers',
      posture: 'crouch',
      effectSummary: 'Flushed coco-peat micro-stakes & balanced 20% drainage',
    },
    prune: {
      label: 'Trim Strawberry Runners & Old Leaves',
      shortLabel: 'Trim Runners',
      posture: 'crouch',
      effectSummary: 'Clipped runners & senescent foliage to boost crown airflow',
    },
    'ipm-scout': {
      label: 'Scout Botrytis, Spider Mites & Sticky Cards',
      shortLabel: 'Botrytis IPM',
      effectSummary: 'Checked fruit trusses for Botrytis & logged sticky traps',
    },
    pollination: {
      label: 'Check Bee Pollination & Truss Set',
      shortLabel: 'Truss Bees',
      effectSummary: 'Confirmed bumblebee visits on white strawberry blossoms',
    },
    harvest: {
      label: 'Pick Strawberry Punnets → 1°C Pre-Cooler',
      shortLabel: 'Pick Berries',
      posture: 'crouch',
      effectSummary: 'Picked crimson strawberry punnets & hauled to FPO 1°C pre-cooler',
    },
  },
  'hydroponic-nft': {
    'drip-flush': {
      label: 'Flush NFT Gullies & Sump Pump',
      shortLabel: 'NFT Gullies',
      posture: 'crouch',
      effectSummary: 'Flushed NFT film channels & cleared return filter mesh',
    },
    calibrate: {
      label: 'Check NFT Sump EC, pH & Dissolved O₂',
      shortLabel: 'Sump DO/EC',
      posture: 'crouch',
      effectSummary: 'Calibrated sump EC (1.4 dS/m), pH (5.8) & air-stone DO',
    },
    prune: {
      label: 'Inspect Lettuce Crowns & Tipburn Guard',
      shortLabel: 'Crown Check',
      tool: 'shears',
      posture: 'standing',
      effectSummary: 'Trimmed outer wrapper leaves & verified crisp tipburn-free heads',
    },
    pollination: {
      label: 'Inspect 16h Grow LEDs & Canopy PAR',
      shortLabel: '16h LEDs',
      effectSummary: 'Verified 16h LED photoperiod uniformity & DLI across NFT racks',
    },
    harvest: {
      label: 'Cut Hydroponic Lettuce → 2°C Hydro-Cooler',
      shortLabel: 'Cut Lettuce',
      posture: 'standing',
      effectSummary: 'Harvested butterhead lettuce totes & hauled to FPO 2°C cold room',
    },
  },
  'open-furrow': {
    'drip-flush': {
      label: 'Inspect Mulch Laterals & Valve Pressure',
      shortLabel: 'Mulch Drip',
      posture: 'crouch',
      effectSummary: 'Flushed sub-mulch drip lines & restored lateral uniformity',
    },
    prune: {
      label: 'Stake Bell Pepper Branches & Pinch Crown',
      shortLabel: 'Stake Pepper',
      posture: 'standing',
      effectSummary: 'Tied pepper support stakes & opened central canopy airflow',
    },
    pollination: {
      label: 'Check Open-Field Blossom Set & Sunscald',
      shortLabel: 'Blossom Set',
      effectSummary: 'Logged flower set & shade protection against midday sunscald',
    },
    harvest: {
      label: 'Pick Glossy Bell Peppers → 8°C FPO Room',
      shortLabel: 'Pick Peppers',
      posture: 'standing',
      effectSummary: 'Picked bell pepper crates & hauled by electric cart to FPO cold room',
    },
  },
};

export function getCaretakerTaskDef(
  taskId: Exclude<CaretakerTaskId, 'idle'>,
  modelId: FarmModelId = 'polyhouse-drip',
): CaretakerTaskDef {
  const base = CARETAKER_TASK_MAP.get(taskId) ?? CARETAKER_TASKS[0];
  const override = CROP_TASK_OVERRIDES[modelId]?.[taskId];
  return override ? { ...base, ...override } : base;
}

export function getCaretakerTasksForCrop(modelId: FarmModelId): CaretakerTaskDef[] {
  return CARETAKER_TASKS.map((t) => getCaretakerTaskDef(t.id, modelId));
}

export function getCaretakerShiftPhase(solarHour: number): {
  phase: CaretakerShiftPhase;
  progressPct: number;
  summary: string;
} {
  const h = ((solarHour % 24) + 24) % 24;
  if (h >= 5.5 && h < 10.5) {
    return {
      phase: 'Morning Scout',
      progressPct: Math.round(((h - 5.5) / 5.0) * 100),
      summary: 'Biosecurity, IPM traps, EC/pH & morning moisture check',
    };
  }
  if (h >= 10.5 && h < 15.0) {
    return {
      phase: 'Midday Ops',
      progressPct: Math.round(((h - 10.5) / 4.5) * 100),
      summary: 'Climate PLC, cooling pad, fertigation & shade balance',
    };
  }
  if (h >= 15.0 && h < 18.5) {
    return {
      phase: 'Afternoon Harvest',
      progressPct: Math.round(((h - 15.0) / 3.5) * 100),
      summary: 'Harvest cart runs & FPO cold-chain intake verification',
    };
  }
  const duskHours = h >= 18.5 ? h - 18.5 : h + 5.5;
  return {
    phase: 'Dusk Lockup',
    progressPct: Math.min(100, Math.round((duskHours / 11.0) * 100)),
    summary: 'Headlamp patrol, thermal blanket & FPO cold-room seal',
  };
}

export interface CaretakerLogEntry {
  id: number;
  timeLabel: string;
  taskLabel: string;
  note: string;
}

export interface CaretakerState {
  mode: CaretakerMode;
  doorMode: PolyhouseDoorMode;
  activeTaskId: CaretakerTaskId;
  taskQueue: Array<Exclude<CaretakerTaskId, 'idle'>>;
  phase: 'idle' | 'walking' | 'working';
  taskProgress: number; // 0..1 while working
  cameraMode: CaretakerCameraMode;
  followCamera: boolean;
  clickDispatchMode: boolean;
  customTargetLabel: string | null;
  isEmergency: boolean;
  emergencyReason: string | null;
  biosecuritySanitized: boolean;
  sanitizingAtFootbath: boolean;
  completedCount: number;
  cratesDelivered: number;
  faultsCleared: number;
  distanceWalkedM: number;
  fpoCoworkerEnabled: boolean;
  fpoCoworkerStatus: string;
  lastAction: string;
  manualCommandSeq: number;
  logs: CaretakerLogEntry[];
}

export function createInitialCaretakerState(): CaretakerState {
  return {
    mode: 'auto',
    doorMode: 'auto',
    activeTaskId: 'prune',
    taskQueue: [],
    phase: 'walking',
    taskProgress: 0,
    cameraMode: 'orbit',
    followCamera: false,
    clickDispatchMode: false,
    customTargetLabel: null,
    isEmergency: false,
    emergencyReason: null,
    biosecuritySanitized: true,
    sanitizingAtFootbath: false,
    completedCount: 0,
    cratesDelivered: 0,
    faultsCleared: 0,
    distanceWalkedM: 0,
    fpoCoworkerEnabled: true,
    fpoCoworkerStatus: 'Sorting & grading crates at FPO line',
    lastAction: 'Starting autonomous inspection round',
    manualCommandSeq: 0,
    logs: [
      {
        id: 1,
        timeLabel: 'Start',
        taskLabel: 'On Duty',
        note: 'Ramesh & FPO operator Sunita active',
      },
    ],
  };
}

/**
 * Detects urgent agronomic or FPO cold-chain alarms that warrant immediate sprint response.
 */
export function getEmergencyTask(
  faultMode: FaultMode,
  physics: PhysicsSnapshot,
  simState: SimulationState,
  warehouse: WarehouseState,
): { taskId: Exclude<CaretakerTaskId, 'idle'>; reason: string } | null {
  const isOpen = simState.modelId === 'open-furrow';
  if (faultMode === 'clogged-emitter' || faultMode === 'low-pressure') {
    return {
      taskId: 'drip-flush',
      reason: faultMode === 'clogged-emitter' ? 'Clogged drip emitter fault' : 'Low manifold pressure',
    };
  }
  if (faultMode === 'high-ec-spike') {
    return { taskId: 'calibrate', reason: 'High EC salt spike alarm' };
  }
  if (faultMode === 'fan-failure' && !isOpen) {
    return { taskId: 'pad-clean', reason: 'Exhaust fan trip alarm' };
  }
  if (physics.cisternLevelPct < 24) {
    return { taskId: 'cistern-refill', reason: 'Critical rainwater reserve (<24%)' };
  }
  const coldProfile = CROP_COLD_CHAIN_PROFILES[simState.modelId];
  const coldOutOfBand =
    warehouse.batches.length > 0 &&
    ((coldProfile.chillThresholdC > 0 && warehouse.chamberTempC < coldProfile.chillThresholdC - 0.8) ||
      warehouse.chamberTempC > coldProfile.warmRiskTempC + 1.2);
  if (coldOutOfBand) {
    return {
      taskId: 'fpo-cold-check',
      reason: `FPO cold room ${warehouse.chamberTempC.toFixed(1)}°C off target`,
    };
  }
  return null;
}

/**
 * Picks the highest-priority real agronomic task based on live faults,
 * cistern level, ripeness, pest risk, shift phase, and pending checklist tasks.
 */
export function pickNextAutoTask(
  physics: PhysicsSnapshot,
  simState: SimulationState,
  warehouse: WarehouseState,
  adv: AdvancedAgronomyMetrics,
  faultMode: FaultMode,
  lastTaskId: CaretakerTaskId,
): Exclude<CaretakerTaskId, 'idle'> {
  const isNft = simState.modelId === 'hydroponic-nft';
  const isOpen = simState.modelId === 'open-furrow';
  const readiness = getHarvestReadinessPct(physics);

  // 1. Urgent fault recovery
  const emergency = getEmergencyTask(faultMode, physics, simState, warehouse);
  if (emergency && emergency.taskId !== lastTaskId) {
    return emergency.taskId;
  }

  // 2. Low rainwater cistern reserve
  if (physics.cisternLevelPct < 34) return 'cistern-refill';

  // 3. Fully mature crop harvest ready (cart run to FPO cold room)
  if (readiness >= 86 && lastTaskId !== 'harvest') return 'harvest';

  // 4. Incomplete maintenance checklist items
  const incomplete = new Set(warehouse.maintenance.filter((t) => !t.completed).map((t) => t.id));
  if (incomplete.has('footbath') && !isOpen && lastTaskId !== 'footbath') return 'footbath';
  if (incomplete.has('drip-flush') && !isNft && lastTaskId !== 'drip-flush') return 'drip-flush';
  if (incomplete.has('calibrate') && lastTaskId !== 'calibrate') return 'calibrate';
  if (incomplete.has('prune') && !isOpen && lastTaskId !== 'prune') return 'prune';
  if (incomplete.has('pad-clean') && !isOpen && lastTaskId !== 'pad-clean') return 'pad-clean';

  // 5. High IPM pest risk or Botrytis watch
  if (adv.pestRiskPct >= 42 && !isOpen && lastTaskId !== 'ipm-scout') return 'ipm-scout';

  // 6. Routine balanced patrol rotation (now includes PLC Board & FPO Cold-Room SCADA audit!)
  const rotation: Array<Exclude<CaretakerTaskId, 'idle'>> = isOpen
    ? ['drip-flush', 'calibrate', 'prune', 'weather-pond', 'cistern-refill', 'harvest', 'fpo-cold-check']
    : [
        'footbath',
        'plc-round',
        'pollination',
        'calibrate',
        'prune',
        'ipm-scout',
        'pad-clean',
        'fpo-cold-check',
        'weather-pond',
        'drip-flush',
        'cistern-refill',
      ];

  const idx = rotation.indexOf(lastTaskId as Exclude<CaretakerTaskId, 'idle'>);
  return rotation[(idx + 1) % rotation.length];
}
