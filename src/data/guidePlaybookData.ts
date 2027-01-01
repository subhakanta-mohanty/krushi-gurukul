import { AdvancedAgronomyMetrics } from '../simulation/advancedAgronomy';
import { WarehouseState } from '../simulation/postHarvestPhysics';
import { CameraPreset, PhysicsSnapshot, SimulationState } from '../types/classroom';
import { CaretakerTaskId } from '../simulation/caretakerSystem';

export type GuideFixActionId =
  | 'enable-pulse'
  | 'start-flush'
  | 'optimize-climate'
  | 'refill-cistern'
  | 'optimize-warehouse'
  | 'dispatch-prune'
  | 'dispatch-flush'
  | 'focus-roots'
  | 'focus-macro'
  | 'focus-warehouse'
  | 'toggle-pipe-psi'
  | 'toggle-thermal'
  | 'apply-heatwave'
  | 'apply-leaching';

export interface GuideDiagnosticCard {
  id: string;
  severity: 'warn' | 'alert' | 'good';
  title: string;
  detail: string;
  fixLabel: string;
  actionId: GuideFixActionId;
}

export interface GuideMission {
  id: string;
  title: string;
  objective: string;
  metricText: string;
  progressPct: number;
  completed: boolean;
  launchLabel?: string;
  launchAction?: GuideFixActionId;
}

export interface GuideActionChip {
  label: string;
  actionId: GuideFixActionId;
}

export function computeLiveDiagnostics(
  simState: SimulationState,
  physics: PhysicsSnapshot,
  adv: AdvancedAgronomyMetrics,
  warehouse: WarehouseState,
): GuideDiagnosticCard[] {
  const cards: GuideDiagnosticCard[] = [];
  const clim = physics.climate;

  if (physics.ecDsM > 2.55) {
    cards.push({
      id: 'high-ec',
      severity: 'alert',
      title: `Root salinity high (${physics.ecDsM} dS/m)`,
      detail: 'Osmotic pressure limits water uptake and raises Blossom-End Rot risk.',
      fixLabel: 'Start Salt Flush',
      actionId: 'start-flush',
    });
  }

  if (clim.vpdKpa > 1.55) {
    cards.push({
      id: 'high-vpd',
      severity: 'alert',
      title: `High VPD (${clim.vpdKpa} kPa) — stomata closing`,
      detail: 'Hot, dry air drives excessive transpiration; cool and humidify canopy.',
      fixLabel: 'Auto-Stabilize Climate',
      actionId: 'optimize-climate',
    });
  } else if (adv.botrytisRiskPct >= 48) {
    cards.push({
      id: 'botrytis',
      severity: 'warn',
      title: `Botrytis risk elevated (${adv.botrytisRiskPct}%)`,
      detail: 'High humidity and dense lower leaves trap moisture around stems.',
      fixLabel: 'Send Ramesh to Prune',
      actionId: 'dispatch-prune',
    });
  }

  if (physics.drainageMmHr > 0.65 && !simState.pulseIrrigation) {
    cards.push({
      id: 'leaching',
      severity: 'warn',
      title: `Deep drainage leaching (${physics.drainageMmHr} mm/h)`,
      detail: 'Continuous flow is pushing water and nitrate past the active root zone.',
      fixLabel: 'Enable Pulse 10/20m',
      actionId: 'enable-pulse',
    });
  }

  if (physics.cisternLevelPct < 24) {
    cards.push({
      id: 'low-tank',
      severity: 'alert',
      title: `Cistern reserve low (${physics.cisternLevelPct}%)`,
      detail: 'Refill the reserve tank so drip irrigation pressure does not drop.',
      fixLabel: 'Refill Cistern',
      actionId: 'refill-cistern',
    });
  }

  if (warehouse.batches.length > 0 && (warehouse.targetTempC < 10 || warehouse.targetTempC > 16)) {
    cards.push({
      id: 'coldroom-temp',
      severity: 'warn',
      title:
        warehouse.targetTempC < 10
          ? `Cold-room chilling risk (${warehouse.targetTempC.toFixed(1)}°C)`
          : `Cold room warm (${warehouse.targetTempC.toFixed(1)}°C)`,
      detail:
        warehouse.targetTempC < 10
          ? 'Tomatoes below 10°C suffer chilling injury and lose export grade.'
          : 'Warm storage speeds up respiration and shortens shelf life.',
      fixLabel: 'Auto-Tune Cold Room',
      actionId: 'optimize-warehouse',
    });
  }

  return cards.slice(0, 3);
}

export function computeClassroomMissions(
  simState: SimulationState,
  physics: PhysicsSnapshot,
  warehouse: WarehouseState,
): GuideMission[] {
  const clim = physics.climate;

  // 1. Heatwave Shield
  const heatTempScore = Math.max(0, Math.min(1, (36 - clim.tempC) / 6));
  const heatVpdScore = Math.max(0, Math.min(1, (2.1 - clim.vpdKpa) / 0.75));
  const heatOk = clim.tempC <= 30.2 && clim.vpdKpa <= 1.38 && clim.vpdKpa >= 0.55;
  const heatPct = heatOk ? 100 : Math.round(((heatTempScore + heatVpdScore) / 2) * 85);

  // 2. Salt Flush Recovery
  const ecOk = physics.ecDsM <= 2.15 && physics.efficiencyPct >= 75;
  const ecProg = Math.round(
    Math.max(0, Math.min(100, ((3.1 - physics.ecDsM) / 1.0) * 60 + (physics.efficiencyPct / 85) * 40)),
  );

  // 3. Zero-Waste Drip Mastery
  const effOk = physics.efficiencyPct >= 88 && physics.rootOxygenPct >= 72;
  const effPct = effOk
    ? 100
    : Math.round(
        Math.max(0, Math.min(95, (physics.efficiencyPct / 88) * 65 + (physics.rootOxygenPct / 72) * 35)),
      );

  // 4. Export Cold-Chain Harvest
  const dispatchTargetKg = 40;
  const dispatchOk = warehouse.totalDispatchedKg >= dispatchTargetKg;
  const dispatchPct = Math.min(100, Math.round((warehouse.totalDispatchedKg / dispatchTargetKg) * 100));

  return [
    {
      id: 'heatwave-shield',
      title: 'Heatwave Canopy Shield',
      objective: 'Hold inside temperature ≤ 30°C and VPD ≤ 1.35 kPa under heat stress.',
      metricText: `${clim.tempC}°C · VPD ${clim.vpdKpa} kPa`,
      progressPct: heatPct,
      completed: heatOk,
      launchLabel: 'Test Heatwave',
      launchAction: 'apply-heatwave',
    },
    {
      id: 'salt-recovery',
      title: 'Root-Zone Salt Recovery',
      objective: 'Bring root EC ≤ 2.15 dS/m while keeping irrigation efficiency ≥ 75%.',
      metricText: `EC ${physics.ecDsM} dS/m · Eff ${physics.efficiencyPct}%`,
      progressPct: ecOk ? 100 : Math.min(95, ecProg),
      completed: ecOk,
      launchLabel: 'Load High-EC Test',
      launchAction: 'apply-leaching',
    },
    {
      id: 'zero-waste-drip',
      title: 'Zero-Waste Drip Mastery',
      objective: 'Reach ≥ 88% water efficiency with root oxygen ≥ 72%.',
      metricText: `Eff ${physics.efficiencyPct}% · O₂ ${physics.rootOxygenPct}%`,
      progressPct: effPct,
      completed: effOk,
      launchLabel: simState.pulseIrrigation ? 'Inspect Roots' : 'Enable Pulse',
      launchAction: simState.pulseIrrigation ? 'focus-roots' : 'enable-pulse',
    },
    {
      id: 'cold-chain-export',
      title: 'Export Cold-Chain Delivery',
      objective: 'Harvest from the polyhouse and dispatch at least 40 kg from cold storage.',
      metricText: `${warehouse.totalDispatchedKg} / ${dispatchTargetKg} kg dispatched`,
      progressPct: dispatchPct,
      completed: dispatchOk,
      launchLabel: 'View Cold Room',
      launchAction: 'focus-warehouse',
    },
  ];
}

export function getReplyActionChips(body: string): GuideActionChip[] {
  const lower = body.toLowerCase();
  const chips: GuideActionChip[] = [];

  if (lower.includes('pulse') || lower.includes('drain') || lower.includes('leach')) {
    chips.push({ label: 'Enable Pulse 10/20m', actionId: 'enable-pulse' });
  }
  if (lower.includes('flush') || lower.includes('salt') || lower.includes('ec')) {
    chips.push({ label: 'Run Salt Flush', actionId: 'start-flush' });
  }
  if (lower.includes('root') || lower.includes('soil') || lower.includes('moisture')) {
    chips.push({ label: 'Inspect Root Cutaway', actionId: 'focus-roots' });
  }
  if (lower.includes('vpd') || lower.includes('temp') || lower.includes('heat') || lower.includes('pad')) {
    chips.push({ label: 'Show Thermal Ribbon', actionId: 'toggle-thermal' });
  }
  if (lower.includes('pressure') || lower.includes('clog') || lower.includes('emitter')) {
    chips.push({ label: 'Show Pipe PSI', actionId: 'toggle-pipe-psi' });
  }
  if (lower.includes('fruit') || lower.includes('tomato') || lower.includes('brix') || lower.includes('blossom')) {
    chips.push({ label: 'Crop Macro View', actionId: 'focus-macro' });
  }
  if (lower.includes('cold') || lower.includes('storage') || lower.includes('harvest')) {
    chips.push({ label: 'Open Cold Room 3D', actionId: 'focus-warehouse' });
  }
  return chips.slice(0, 2);
}

export interface CustomControlRecipe {
  id: string;
  name: string;
  dripMode: SimulationState['dripMode'];
  pulseIrrigation: boolean;
  autoMadPct: number;
  flow: number;
  fertigationMode: SimulationState['fertigationMode'];
  targetEc: number;
  autoClimate: boolean;
  ventOverride: boolean;
  shadeOverride: boolean;
  fanOverride: boolean;
  foggerOverride: boolean;
  growLightOverride: boolean;
  hafOverride: boolean;
  co2Override: boolean;
}

export const BUILTIN_CONTROL_RECIPES: CustomControlRecipe[] = [
  {
    id: 'builtin-high-brix',
    name: 'High-Brix Generative',
    dripMode: 'auto',
    pulseIrrigation: true,
    autoMadPct: 45,
    flow: 1.9,
    fertigationMode: 'feed',
    targetEc: 2.4,
    autoClimate: true,
    ventOverride: false,
    shadeOverride: false,
    fanOverride: false,
    foggerOverride: false,
    growLightOverride: false,
    hafOverride: true,
    co2Override: true,
  },
  {
    id: 'builtin-monsoon-guard',
    name: 'Monsoon Botrytis Guard',
    dripMode: 'auto',
    pulseIrrigation: true,
    autoMadPct: 40,
    flow: 1.6,
    fertigationMode: 'auto',
    targetEc: 1.8,
    autoClimate: false,
    ventOverride: true,
    shadeOverride: false,
    fanOverride: true,
    foggerOverride: false,
    growLightOverride: true,
    hafOverride: true,
    co2Override: false,
  },
];

export type CameraFocusPreset = CameraPreset;
export type CaretakerFixTask = Exclude<CaretakerTaskId, 'idle'>;
