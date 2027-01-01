import { PhysicsSnapshot, SimulationState } from '../types/classroom';
import { AdvancedAgronomyMetrics, FaultMode } from './advancedAgronomy';
import { getHarvestReadinessPct, WarehouseState } from './postHarvestPhysics';

export type CaretakerMode = 'auto' | 'manual';
export type PolyhouseDoorMode = 'auto' | 'open' | 'closed';

export type CaretakerTaskId =
  | 'idle'
  | 'footbath'
  | 'drip-flush'
  | 'calibrate'
  | 'prune'
  | 'ipm-scout'
  | 'pollination'
  | 'pad-clean'
  | 'harvest'
  | 'weather-pond'
  | 'cistern-refill';

export interface CaretakerTaskDef {
  id: Exclude<CaretakerTaskId, 'idle'>;
  label: string;
  shortLabel: string;
  area: 'inside' | 'outside';
  x: number;
  z: number;
  faceAngle: number; // radians (0 = +Z)
  durationSec: number;
  tool: 'tablet' | 'shears' | 'sprayer' | 'wrench' | 'crate';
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
    effectSummary: 'Rinsed pad media & verified fan belts/airflow',
  },
  {
    id: 'harvest',
    label: 'Harvest Tomatoes → Cold Storage',
    shortLabel: 'Harvest',
    area: 'inside',
    x: -0.48,
    z: 0.45,
    faceAngle: -Math.PI / 2,
    durationSec: 5.0,
    tool: 'crate',
    effectSummary: 'Picked ripe tomato crate & dispatched to FPO cold room',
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
    effectSummary: 'Inspected cistern level & topped up clean water reserve',
  },
];

export const CARETAKER_TASK_MAP = new Map<string, CaretakerTaskDef>(
  CARETAKER_TASKS.map((t) => [t.id, t]),
);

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
  phase: 'idle' | 'walking' | 'working';
  taskProgress: number; // 0..1 while working
  followCamera: boolean;
  completedCount: number;
  lastAction: string;
  manualCommandSeq: number;
  logs: CaretakerLogEntry[];
}

export function createInitialCaretakerState(): CaretakerState {
  return {
    mode: 'auto',
    doorMode: 'auto',
    activeTaskId: 'prune',
    phase: 'walking',
    taskProgress: 0,
    followCamera: false,
    completedCount: 0,
    lastAction: 'Starting autonomous inspection round',
    manualCommandSeq: 0,
    logs: [
      {
        id: 1,
        timeLabel: 'Start',
        taskLabel: 'On Duty',
        note: 'Caretaker patrol active (Auto mode)',
      },
    ],
  };
}

/**
 * Picks the highest-priority real agronomic task based on live faults,
 * cistern level, ripeness, pest risk, and pending farmer checklist tasks.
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
  if (faultMode === 'clogged-emitter' || faultMode === 'low-pressure') return 'drip-flush';
  if (faultMode === 'high-ec-spike') return 'calibrate';
  if (faultMode === 'fan-failure' && !isOpen) return 'pad-clean';

  // 2. Low rainwater cistern reserve
  if (physics.cisternLevelPct < 34) return 'cistern-refill';

  // 3. Fully mature tomato harvest ready
  if (readiness >= 88 && lastTaskId !== 'harvest') return 'harvest';

  // 4. Incomplete maintenance checklist items
  const incomplete = new Set(warehouse.maintenance.filter((t) => !t.completed).map((t) => t.id));
  if (incomplete.has('footbath') && !isOpen && lastTaskId !== 'footbath') return 'footbath';
  if (incomplete.has('drip-flush') && !isNft && lastTaskId !== 'drip-flush') return 'drip-flush';
  if (incomplete.has('calibrate') && lastTaskId !== 'calibrate') return 'calibrate';
  if (incomplete.has('prune') && !isOpen && lastTaskId !== 'prune') return 'prune';
  if (incomplete.has('pad-clean') && !isOpen && lastTaskId !== 'pad-clean') return 'pad-clean';

  // 5. High IPM pest risk or Botrytis watch
  if (adv.pestRiskPct >= 42 && !isOpen && lastTaskId !== 'ipm-scout') return 'ipm-scout';

  // 6. Routine balanced patrol rotation
  const rotation: Array<Exclude<CaretakerTaskId, 'idle'>> = isOpen
    ? ['drip-flush', 'calibrate', 'weather-pond', 'cistern-refill', 'harvest']
    : [
        'footbath',
        'pollination',
        'calibrate',
        'prune',
        'ipm-scout',
        'pad-clean',
        'weather-pond',
        'drip-flush',
        'cistern-refill',
      ];

  const idx = rotation.indexOf(lastTaskId as Exclude<CaretakerTaskId, 'idle'>);
  return rotation[(idx + 1) % rotation.length];
}
