import * as THREE from 'three';
import {
  CARETAKER_TASK_MAP,
  CaretakerMode,
  CaretakerTaskDef,
  CaretakerTaskId,
  PolyhouseDoorMode,
} from '../simulation/caretakerSystem';
import {
  FARM_TO_FPO_WAYPOINTS,
  getFarmActorGroundY,
  WH_BAY1_WORLD_X,
  WH_BAY2_WORLD_X,
  WH_COLD_DOOR_WORLD_X,
  WH_COLD_DOOR_WORLD_Z,
  WH_D,
  WH_INTERNAL_DOOR_WORLD_X,
  WH_INTERNAL_DOOR_WORLD_Z,
  WH_STAFF_DOOR_WORLD_X,
  WH_STORAGE_DROP_X,
  WH_STORAGE_DROP_Z,
  WH_W,
  WH_WORLD_X,
  WH_WORLD_Z,
} from './farmRoadPath';
import { FpoDoorId } from '../types/classroom';

/**
 * Articulated 3D Polyhouse Caretaker ("Ramesh") with:
 *  - Composite multi-part body (boots, legs, utility belt, hi-vis vest, arms, head, sun hat)
 *  - Dynamic tool props: digital tablet, pruning shears, mist sprayer wand, wrench, harvest crate
 *  - Wall-safe Dijkstra waypoint graph navigation routing strictly through the Front Biosecurity
 *    Double Door (x=0, z=+2.45), Rear Utility Service Door (x=0, z=-2.45), and Exterior Perimeter
 *  - Full solid collision resolution against all 4 polyhouse walls, closed/locked doors,
 *    raised crop beds, fertigation skid, rainwater cistern, and solar PV array
 *  - Direct WASD / Arrow manual walking support with smooth wall-sliding
 *  - Overhead live status sprite & target ground waypoint ring
 */

export interface CaretakerRigUpdateCtx {
  delta: number;
  elapsed: number;
  mode: CaretakerMode;
  doorMode: PolyhouseDoorMode;
  activeTaskId: CaretakerTaskId;
  commandSeq: number;
  manualMoveX: number; // -1..1 from WASD/Arrows
  manualMoveZ: number; // -1..1 from WASD/Arrows
  isOpenFurrow: boolean;
  isPlaying: boolean;
}

export interface CaretakerRigCallbacks {
  onPhaseChange: (phase: 'idle' | 'walking' | 'working', progress: number) => void;
  onTaskComplete: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
  onManualMove?: () => void;
}

export interface CaretakerRig {
  group: THREE.Group;
  getWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getFacingAngle: () => number;
  forceTask: (taskId: CaretakerTaskId) => void;
  update: (ctx: CaretakerRigUpdateCtx) => void;
}

// Physical layout constants matching AgriSceneManager.ts (POLY_W = 5.15, POLY_D = 4.10)
const POLY_W = 5.15;
const POLY_D = 4.10;
const ACTOR_RADIUS = 0.24;
const FRONT_DOOR_HALF_CLEAR = 0.48;
const REAR_DOOR_HALF_CLEAR = 0.38;

interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  onlyWhenPolyhouse?: boolean;
  onlyWhenDoorsClosed?: boolean;
}

interface ObstacleCircle {
  x: number;
  z: number;
  r: number;
}

// Solid wall, door-leaf, raised-bed & equipment colliders
const STATIC_BOXES: ObstacleBox[] = [
  // Polyhouse Left Wall (x = -POLY_W) & Right Wall (x = +POLY_W)
  { minX: -POLY_W - 0.1, maxX: -POLY_W + 0.1, minZ: -POLY_D - 0.08, maxZ: POLY_D + 0.08, onlyWhenPolyhouse: true },
  { minX: POLY_W - 0.1, maxX: POLY_W + 0.1, minZ: -POLY_D - 0.08, maxZ: POLY_D + 0.08, onlyWhenPolyhouse: true },

  // Polyhouse Front Wall left & right of Front Biosecurity Double Door (|x| >= 0.72)
  { minX: -POLY_W - 0.08, maxX: -0.72, minZ: POLY_D - 0.1, maxZ: POLY_D + 0.12, onlyWhenPolyhouse: true },
  { minX: 0.72, maxX: POLY_W + 0.08, minZ: POLY_D - 0.1, maxZ: POLY_D + 0.12, onlyWhenPolyhouse: true },

  // Polyhouse Rear Wall left & right of Rear Service Door (|x| >= 0.55)
  { minX: -POLY_W - 0.08, maxX: -0.55, minZ: -POLY_D - 0.12, maxZ: -POLY_D + 0.1, onlyWhenPolyhouse: true },
  { minX: 0.55, maxX: POLY_W + 0.08, minZ: -POLY_D - 0.12, maxZ: -POLY_D + 0.1, onlyWhenPolyhouse: true },

  // Solid locked door leaves when user locks polyhouse doors closed
  { minX: -0.72, maxX: 0.72, minZ: POLY_D - 0.08, maxZ: POLY_D + 0.08, onlyWhenPolyhouse: true, onlyWhenDoorsClosed: true },
  { minX: -0.55, maxX: 0.55, minZ: -POLY_D - 0.08, maxZ: -POLY_D + 0.08, onlyWhenPolyhouse: true, onlyWhenDoorsClosed: true },

  // 6 Interior Raised Tomato Beds (BED_XS = [-3.95, -2.55, -1.15, +1.15, +2.55, +3.95], half-width 0.32m)
  { minX: -4.27, maxX: -3.63, minZ: -3.55, maxZ: 3.55, onlyWhenPolyhouse: true },
  { minX: -2.87, maxX: -2.23, minZ: -3.55, maxZ: 3.55, onlyWhenPolyhouse: true },
  { minX: -1.47, maxX: -0.83, minZ: -3.55, maxZ: 3.55, onlyWhenPolyhouse: true },
  { minX: 0.83, maxX: 1.47, minZ: -3.55, maxZ: 3.55, onlyWhenPolyhouse: true },
  { minX: 2.23, maxX: 2.87, minZ: -3.55, maxZ: 3.55, onlyWhenPolyhouse: true },
  { minX: 3.63, maxX: 4.27, minZ: -3.55, maxZ: 3.55, onlyWhenPolyhouse: true },

  // Interior Fertigation Skid + CO2 cylinder (rear-left corner inside polyhouse)
  { minX: -5.06, maxX: -4.34, minZ: -3.95, maxZ: -2.45, onlyWhenPolyhouse: true },

  // Exterior Solar PV Array + Inverter Frame (right-rear exterior)
  { minX: POLY_W + 0.46, maxX: POLY_W + 1.54, minZ: -2.65, maxZ: -1.35 },
];

const STATIC_CIRCLES: ObstacleCircle[] = [
  // Exterior Rainwater Cistern & Booster Pump (x = POLY_W + 0.86, z = 1.05)
  { x: POLY_W + 0.86, z: 1.05, r: 0.54 },
  // Exterior Weather Station Mast (x = POLY_W + 0.58, z = POLY_D - 0.12)
  { x: POLY_W + 0.58, z: POLY_D - 0.12, r: 0.24 },
];

function isPointBlocked(
  x: number,
  z: number,
  isOpenFurrow: boolean,
  doorsLocked: boolean,
  pad = ACTOR_RADIUS,
): boolean {
  for (let i = 0; i < STATIC_BOXES.length; i++) {
    const b = STATIC_BOXES[i];
    if (b.onlyWhenPolyhouse && isOpenFurrow) continue;
    if (b.onlyWhenDoorsClosed && !doorsLocked) continue;
    if (x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad) {
      return true;
    }
  }
  for (let i = 0; i < STATIC_CIRCLES.length; i++) {
    const c = STATIC_CIRCLES[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const minD = c.r + pad;
    if (dx * dx + dz * dz < minD * minD) return true;
  }
  return false;
}

/**
 * Checks whether a straight line segment (x0,z0)->(x1,z1) is completely clear of walls,
 * raised beds, and tanks by sampling at 0.14m intervals.
 */
function isSegmentClear(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  isOpenFurrow: boolean,
  doorsLocked: boolean,
): boolean {
  const dist = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(2, Math.ceil(dist / 0.14));
  for (let s = 1; s < steps; s++) {
    const t = s / steps;
    if (isPointBlocked(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, isOpenFurrow, doorsLocked, ACTOR_RADIUS * 0.88)) {
      return false;
    }
  }
  return true;
}

/**
 * Pushes (x, z) cleanly outside any solid wall, raised bed, locked door, or equipment collider
 * so manual WASD and automated walking slide smoothly along walls and never clip through.
 */
function resolveCollisions(
  x: number,
  z: number,
  isOpenFurrow: boolean,
  doorsLocked: boolean,
): { x: number; z: number } {
  let rx = THREE.MathUtils.clamp(x, -48.0, 14.5);
  let rz = THREE.MathUtils.clamp(z, -8.5, 48.0);

  // Two passes resolve corner junctions cleanly without jitter
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < STATIC_BOXES.length; i++) {
      const b = STATIC_BOXES[i];
      if (b.onlyWhenPolyhouse && isOpenFurrow) continue;
      if (b.onlyWhenDoorsClosed && !doorsLocked) continue;

      const minX = b.minX - ACTOR_RADIUS;
      const maxX = b.maxX + ACTOR_RADIUS;
      const minZ = b.minZ - ACTOR_RADIUS;
      const maxZ = b.maxZ + ACTOR_RADIUS;

      if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
        const pushLeft = rx - minX;
        const pushRight = maxX - rx;
        const pushBack = rz - minZ;
        const pushFront = maxZ - rz;
        const minPush = Math.min(pushLeft, pushRight, pushBack, pushFront);
        if (minPush === pushLeft) rx = minX;
        else if (minPush === pushRight) rx = maxX;
        else if (minPush === pushBack) rz = minZ;
        else rz = maxZ;
      }
    }

    for (let i = 0; i < STATIC_CIRCLES.length; i++) {
      const c = STATIC_CIRCLES[i];
      const dx = rx - c.x;
      const dz = rz - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.r + ACTOR_RADIUS;
      if (d < minD) {
        if (d < 1e-4) {
          rx = c.x + minD;
        } else {
          rx = c.x + (dx / d) * minD;
          rz = c.z + (dz / d) * minD;
        }
      }
    }
  }

  return { x: rx, z: rz };
}

/**
 * Shared collision & smooth wall-sliding resolver for First-Person Walk-Through camera.
 * Obeys all polyhouse walls, locked doors, raised beds, fertigation skid, solar PV, and cistern
 * while allowing free exploration out into the wider farm yard, pond, and warehouse apron.
 */
export function resolveWalkCollisions(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextZ: number,
  isOpenFurrow: boolean,
  doorsLocked: boolean,
  radius = 0.28,
  fpoDoorFracs?: Record<FpoDoorId, number>,
): { x: number; z: number } {
  let rx = THREE.MathUtils.clamp(nextX, -52.0, 24.0);
  let rz = THREE.MathUtils.clamp(nextZ, -20.0, 52.0);

  // Prevent single-step tunneling across solid polyhouse walls when walking quickly
  if (!isOpenFurrow) {
    const insideZ = Math.abs(prevZ) < POLY_D + radius && Math.abs(rz) < POLY_D + radius;
    if (insideZ) {
      if (prevX < -POLY_W && rx >= -POLY_W - radius) rx = -POLY_W - radius - 0.02;
      if (prevX > -POLY_W && rx <= -POLY_W + radius) rx = -POLY_W + radius + 0.02;
      if (prevX > POLY_W && rx <= POLY_W + radius) rx = POLY_W + radius + 0.02;
      if (prevX < POLY_W && rx >= POLY_W - radius) rx = POLY_W - radius - 0.02;
    }
    const insideX = Math.abs(rx) < POLY_W + radius;
    if (insideX) {
      const inFrontDoor = !doorsLocked && Math.abs(rx) < FRONT_DOOR_HALF_CLEAR;
      if (!inFrontDoor) {
        if (prevZ > POLY_D && rz <= POLY_D + radius) rz = POLY_D + radius + 0.02;
        if (prevZ < POLY_D && rz >= POLY_D - radius) rz = POLY_D - radius - 0.02;
      }
      const inRearDoor = !doorsLocked && Math.abs(rx) < REAR_DOOR_HALF_CLEAR;
      if (!inRearDoor) {
        if (prevZ < -POLY_D && rz >= -POLY_D - radius) rz = -POLY_D - radius - 0.02;
        if (prevZ > -POLY_D && rz <= -POLY_D + radius) rz = -POLY_D + radius + 0.02;
      }
    }
  }

  // Mega FPO Packhouse & Cold Storage (26m x 20m) perimeter walls + internal PUF partition + 5 door openings
  const fpoWest = WH_WORLD_X - WH_W / 2;
  const fpoEast = WH_WORLD_X + WH_W / 2;
  const fpoBack = WH_WORLD_Z - WH_D / 2;
  const fpoFront = WH_COLD_DOOR_WORLD_Z;
  const fpoPartX = WH_INTERNAL_DOOR_WORLD_X;

  const coldOpen = (fpoDoorFracs?.['cold-blast'] ?? 1) > 0.35;
  const staffOpen = (fpoDoorFracs?.['staff-entry'] ?? 0) > 0.35;
  const bay1Open = (fpoDoorFracs?.['bay-1'] ?? 0) > 0.35;
  const bay2Open = (fpoDoorFracs?.['bay-2'] ?? 0) > 0.35;
  const internalOpen = (fpoDoorFracs?.['internal-partition'] ?? 0) > 0.35;

  const inFpoZBand =
    (prevZ > fpoBack - radius && prevZ < fpoFront + radius) ||
    (rz > fpoBack - radius && rz < fpoFront + radius);
  const inFpoXBand =
    (prevX > fpoWest - radius && prevX < fpoEast + radius) ||
    (rx > fpoWest - radius && rx < fpoEast + radius);

  // Anti-tunneling across FPO exterior & partition walls
  if (inFpoZBand) {
    if (prevX < fpoWest && rx >= fpoWest - radius) rx = fpoWest - radius - 0.02;
    if (prevX > fpoWest && rx <= fpoWest + radius) rx = fpoWest + radius + 0.02;
    if (prevX > fpoEast && rx <= fpoEast + radius) rx = fpoEast + radius + 0.02;
    if (prevX < fpoEast && rx >= fpoEast - radius) rx = fpoEast - radius - 0.02;

    const inInternalDoor =
      internalOpen && Math.abs(rz - WH_INTERNAL_DOOR_WORLD_Z) < 1.02;
    if (!inInternalDoor && rz > fpoBack + 0.1 && rz < fpoFront - 0.1) {
      if (prevX < fpoPartX && rx >= fpoPartX - radius) rx = fpoPartX - radius - 0.02;
      if (prevX > fpoPartX && rx <= fpoPartX + radius) rx = fpoPartX + radius + 0.02;
    }
  }

  if (inFpoXBand) {
    // Rear solid wall
    if (prevZ < fpoBack && rz >= fpoBack - radius) rz = fpoBack - radius - 0.02;
    if (prevZ > fpoBack && rz <= fpoBack + radius) rz = fpoBack + radius + 0.02;

    // Front wall with 4 articulated doorways
    const inFrontFpoDoor =
      (coldOpen && Math.abs(rx - WH_COLD_DOOR_WORLD_X) < 1.12) ||
      (staffOpen && Math.abs(rx - WH_STAFF_DOOR_WORLD_X) < 0.44) ||
      (bay1Open && Math.abs(rx - WH_BAY1_WORLD_X) < 1.12) ||
      (bay2Open && Math.abs(rx - WH_BAY2_WORLD_X) < 1.12);
    if (!inFrontFpoDoor) {
      if (prevZ > fpoFront && rz <= fpoFront + radius) rz = fpoFront + radius + 0.02;
      if (prevZ < fpoFront && rz >= fpoFront - radius) rz = fpoFront - radius - 0.02;
    }
  }

  // Dynamic FPO wall slabs for smooth corner wall-sliding
  const fpoWallBoxes: Array<[number, number, number, number]> = [
    [fpoWest - 0.18, fpoWest + 0.18, fpoBack - 0.12, fpoFront + 0.12], // West wall
    [fpoEast - 0.18, fpoEast + 0.18, fpoBack - 0.12, fpoFront + 0.12], // East wall
    [fpoWest - 0.12, fpoEast + 0.12, fpoBack - 0.18, fpoBack + 0.18], // Rear wall
    // Front wall solid segments between the 4 doors
    [fpoWest - 0.12, WH_COLD_DOOR_WORLD_X - 1.25, fpoFront - 0.16, fpoFront + 0.16],
    [WH_COLD_DOOR_WORLD_X + 1.25, WH_STAFF_DOOR_WORLD_X - 0.52, fpoFront - 0.16, fpoFront + 0.16],
    [WH_STAFF_DOOR_WORLD_X + 0.52, WH_BAY1_WORLD_X - 1.25, fpoFront - 0.16, fpoFront + 0.16],
    [WH_BAY1_WORLD_X + 1.25, WH_BAY2_WORLD_X - 1.25, fpoFront - 0.16, fpoFront + 0.16],
    [WH_BAY2_WORLD_X + 1.25, fpoEast + 0.12, fpoFront - 0.16, fpoFront + 0.16],
    // Internal partition wall north & south of pass-through door
    [fpoPartX - 0.14, fpoPartX + 0.14, fpoBack + 0.05, WH_INTERNAL_DOOR_WORLD_Z - 1.15],
    [fpoPartX - 0.14, fpoPartX + 0.14, WH_INTERNAL_DOOR_WORLD_Z + 1.15, fpoFront - 0.05],
  ];
  if (!coldOpen) {
    fpoWallBoxes.push([WH_COLD_DOOR_WORLD_X - 1.25, WH_COLD_DOOR_WORLD_X + 1.25, fpoFront - 0.14, fpoFront + 0.14]);
  }
  if (!staffOpen) {
    fpoWallBoxes.push([WH_STAFF_DOOR_WORLD_X - 0.52, WH_STAFF_DOOR_WORLD_X + 0.52, fpoFront - 0.14, fpoFront + 0.14]);
  }
  if (!bay1Open) {
    fpoWallBoxes.push([WH_BAY1_WORLD_X - 1.25, WH_BAY1_WORLD_X + 1.25, fpoFront - 0.14, fpoFront + 0.14]);
  }
  if (!bay2Open) {
    fpoWallBoxes.push([WH_BAY2_WORLD_X - 1.25, WH_BAY2_WORLD_X + 1.25, fpoFront - 0.14, fpoFront + 0.14]);
  }
  if (!internalOpen) {
    fpoWallBoxes.push([fpoPartX - 0.14, fpoPartX + 0.14, WH_INTERNAL_DOOR_WORLD_Z - 1.15, WH_INTERNAL_DOOR_WORLD_Z + 1.15]);
  }

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < STATIC_BOXES.length; i++) {
      const b = STATIC_BOXES[i];
      if (b.onlyWhenPolyhouse && isOpenFurrow) continue;
      if (b.onlyWhenDoorsClosed && !doorsLocked) continue;

      const minX = b.minX - radius;
      const maxX = b.maxX + radius;
      const minZ = b.minZ - radius;
      const maxZ = b.maxZ + radius;

      if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
        const pushLeft = rx - minX;
        const pushRight = maxX - rx;
        const pushBack = rz - minZ;
        const pushFront = maxZ - rz;
        const minPush = Math.min(pushLeft, pushRight, pushBack, pushFront);
        if (minPush === pushLeft) rx = minX;
        else if (minPush === pushRight) rx = maxX;
        else if (minPush === pushBack) rz = minZ;
        else rz = maxZ;
      }
    }

    for (let i = 0; i < fpoWallBoxes.length; i++) {
      const wb = fpoWallBoxes[i];
      const minX = wb[0] - radius;
      const maxX = wb[1] + radius;
      const minZ = wb[2] - radius;
      const maxZ = wb[3] + radius;
      if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
        const pushLeft = rx - minX;
        const pushRight = maxX - rx;
        const pushBack = rz - minZ;
        const pushFront = maxZ - rz;
        const minPush = Math.min(pushLeft, pushRight, pushBack, pushFront);
        if (minPush === pushLeft) rx = minX;
        else if (minPush === pushRight) rx = maxX;
        else if (minPush === pushBack) rz = minZ;
        else rz = maxZ;
      }
    }

    for (let i = 0; i < STATIC_CIRCLES.length; i++) {
      const c = STATIC_CIRCLES[i];
      const dx = rx - c.x;
      const dz = rz - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.r + radius;
      if (d < minD) {
        if (d < 1e-4) {
          rx = c.x + minD;
        } else {
          rx = c.x + (dx / d) * minD;
          rz = c.z + (dz / d) * minD;
        }
      }
    }
  }

  return { x: rx, z: rz };
}

// Navigation Waypoint Graph (interior central aisle + front/rear doors + exterior perimeter walkway)
interface NavNode {
  id: string;
  x: number;
  z: number;
  edges: string[];
  doorEdge?: boolean;
}

const NAV_NODES: NavNode[] = [
  // Interior central aisle spine
  { id: 'in_front', x: 0.0, z: 3.55, edges: ['in_mid', 'door_f_mid', 'in_fl', 'in_fr'] },
  { id: 'in_mid', x: 0.0, z: 0.0, edges: ['in_front', 'in_rear'] },
  { id: 'in_rear', x: 0.0, z: -3.55, edges: ['in_mid', 'door_r_mid', 'in_bl', 'in_br'] },
  // Interior front/rear cross-aisles (between bed ends and gable walls)
  { id: 'in_fl', x: -1.85, z: 3.82, edges: ['in_front', 'in_al', 'in_fl2'] },
  { id: 'in_fr', x: 1.85, z: 3.82, edges: ['in_front', 'in_ar', 'in_fr2'] },
  { id: 'in_fl2', x: -3.25, z: 3.82, edges: ['in_fl', 'in_al2'] },
  { id: 'in_fr2', x: 3.25, z: 3.82, edges: ['in_fr', 'in_ar2'] },
  { id: 'in_bl', x: -1.85, z: -3.82, edges: ['in_rear', 'in_al', 'in_bl2'] },
  { id: 'in_br', x: 1.85, z: -3.82, edges: ['in_rear', 'in_ar', 'in_br2'] },
  { id: 'in_bl2', x: -3.25, z: -3.82, edges: ['in_bl', 'in_al2'] },
  { id: 'in_br2', x: 3.25, z: -3.82, edges: ['in_br', 'in_ar2'] },
  { id: 'in_al', x: -1.85, z: 0.0, edges: ['in_fl', 'in_bl'] },
  { id: 'in_ar', x: 1.85, z: 0.0, edges: ['in_fr', 'in_br'] },
  { id: 'in_al2', x: -3.25, z: 0.0, edges: ['in_fl2', 'in_bl2'] },
  { id: 'in_ar2', x: 3.25, z: 0.0, edges: ['in_fr2', 'in_br2'] },

  // Front Biosecurity Double Door & Rear Utility Service Door thresholds
  { id: 'door_f_mid', x: 0.0, z: POLY_D, edges: ['in_front', 'ext_f_mid'], doorEdge: true },
  { id: 'door_r_mid', x: 0.0, z: -POLY_D, edges: ['in_rear', 'ext_b_mid'], doorEdge: true },

  // Exterior Perimeter Walkway Ring (clears all 4 polyhouse walls, cistern & solar array)
  { id: 'ext_f_mid', x: 0.0, z: 4.86, edges: ['door_f_mid', 'ext_fl', 'ext_fr'] },
  { id: 'ext_fl', x: -5.78, z: 4.86, edges: ['ext_f_mid', 'ext_l_mid'] },
  { id: 'ext_fr', x: 5.45, z: 4.86, edges: ['ext_f_mid', 'ext_r_front'] },
  { id: 'ext_l_mid', x: -5.78, z: 0.35, edges: ['ext_fl', 'ext_bl'] },
  { id: 'ext_bl', x: -5.78, z: -4.82, edges: ['ext_l_mid', 'ext_b_mid'] },
  { id: 'ext_b_mid', x: 0.0, z: -4.82, edges: ['door_r_mid', 'ext_bl', 'ext_br'] },
  { id: 'ext_br', x: 5.45, z: -4.82, edges: ['ext_b_mid', 'ext_r_far'] },
  { id: 'ext_r_front', x: 5.8, z: 2.1, edges: ['ext_fr', 'ext_r_out'] },
  { id: 'ext_r_out', x: 7.05, z: 1.05, edges: ['ext_r_front', 'ext_r_far'] },
  { id: 'ext_r_far', x: 7.05, z: -3.25, edges: ['ext_r_out', 'ext_br'] },
];

const NAV_NODE_MAP = new Map<string, NavNode>(NAV_NODES.map((n) => [n.id, n]));

function computeSafePath(
  startX: number,
  startZ: number,
  targetX: number,
  targetZ: number,
  isOpenFurrow: boolean,
  doorsLocked: boolean,
): THREE.Vector2[] {
  // Direct line if completely unobstructed
  if (isSegmentClear(startX, startZ, targetX, targetZ, isOpenFurrow, doorsLocked)) {
    return [new THREE.Vector2(targetX, targetZ)];
  }

  // Dijkstra over NAV_NODES connecting start & target via unobstructed visibility edges
  const startId = '__start__';
  const endId = '__end__';
  const allIds = [startId, endId, ...NAV_NODES.map((n) => n.id)];
  const coords = new Map<string, { x: number; z: number }>();
  coords.set(startId, { x: startX, z: startZ });
  coords.set(endId, { x: targetX, z: targetZ });
  for (const n of NAV_NODES) coords.set(n.id, { x: n.x, z: n.z });

  const adj = new Map<string, Array<{ to: string; cost: number }>>();
  for (const id of allIds) adj.set(id, []);

  // Graph internal edges
  for (const n of NAV_NODES) {
    if (n.doorEdge && doorsLocked && !isOpenFurrow) continue;
    for (const nbId of n.edges) {
      const nb = NAV_NODE_MAP.get(nbId);
      if (!nb) continue;
      if (nb.doorEdge && doorsLocked && !isOpenFurrow) continue;
      adj.get(n.id)!.push({ to: nbId, cost: Math.hypot(nb.x - n.x, nb.z - n.z) });
    }
  }

  // Connect start & end to all visible graph nodes (fallback to closest unblocked node if cramped)
  let startLinked = false;
  let endLinked = false;
  for (const n of NAV_NODES) {
    if (n.doorEdge && doorsLocked && !isOpenFurrow) continue;
    if (isSegmentClear(startX, startZ, n.x, n.z, isOpenFurrow, doorsLocked)) {
      const d = Math.hypot(n.x - startX, n.z - startZ);
      adj.get(startId)!.push({ to: n.id, cost: d });
      startLinked = true;
    }
    if (isSegmentClear(n.x, n.z, targetX, targetZ, isOpenFurrow, doorsLocked)) {
      const d = Math.hypot(targetX - n.x, targetZ - n.z);
      adj.get(n.id)!.push({ to: endId, cost: d });
      endLinked = true;
    }
  }
  if (!startLinked) {
    let best: NavNode | null = null;
    let bestD = Infinity;
    for (const n of NAV_NODES) {
      if (n.doorEdge) continue;
      const d = Math.hypot(n.x - startX, n.z - startZ);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    if (best) adj.get(startId)!.push({ to: best.id, cost: bestD });
  }
  if (!endLinked) {
    let best: NavNode | null = null;
    let bestD = Infinity;
    for (const n of NAV_NODES) {
      if (n.doorEdge) continue;
      const d = Math.hypot(targetX - n.x, targetZ - n.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    if (best) adj.get(best.id)!.push({ to: endId, cost: bestD });
  }

  const distMap = new Map<string, number>();
  const prevMap = new Map<string, string>();
  const unvisited = new Set<string>(allIds);
  for (const id of allIds) distMap.set(id, Infinity);
  distMap.set(startId, 0);

  while (unvisited.size > 0) {
    let u: string | null = null;
    let bestDist = Infinity;
    for (const id of unvisited) {
      const d = distMap.get(id)!;
      if (d < bestDist) {
        bestDist = d;
        u = id;
      }
    }
    if (!u || bestDist === Infinity || u === endId) break;
    unvisited.delete(u);

    const neighbors = adj.get(u)!;
    for (let i = 0; i < neighbors.length; i++) {
      const edge = neighbors[i];
      if (!unvisited.has(edge.to)) continue;
      const alt = bestDist + edge.cost;
      if (alt < distMap.get(edge.to)!) {
        distMap.set(edge.to, alt);
        prevMap.set(edge.to, u);
      }
    }
  }

  if (!prevMap.has(endId)) {
    // No unobstructed path (e.g. doors locked between inside & outside)
    return [];
  }

  const chain: THREE.Vector2[] = [];
  let cur: string | undefined = endId;
  while (cur && cur !== startId) {
    const c = coords.get(cur)!;
    chain.push(new THREE.Vector2(c.x, c.z));
    cur = prevMap.get(cur);
  }
  chain.reverse();
  return chain;
}

export function buildCaretaker3D(params: {
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
  callbacks: CaretakerRigCallbacks;
}): CaretakerRig {
  const { anisotropy, disposables, callbacks } = params;
  const root = new THREE.Group();

  // Character container pivoted at ground level (y = 0)
  const actor = new THREE.Group();
  actor.position.set(0.15, 0, 1.25);
  // Proportioned cleanly to the polyhouse diorama (~1.42 m tall so hat clears trusses & canopy)
  actor.scale.setScalar(0.84);
  root.add(actor);

  // Materials (varied PBR roughness & metalness)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb97a52, roughness: 0.78, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.88, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.82, metalness: 0.02 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.68, metalness: 0.04 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0x94a3b8,
    emissiveIntensity: 0.14,
    roughness: 0.35,
    metalness: 0.3,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x27201a, roughness: 0.66, metalness: 0.06 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.72, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a44d, roughness: 0.3, metalness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.88 });
  const hatStrawMat = new THREE.MeshStandardMaterial({ color: 0xcbb076, roughness: 0.88, metalness: 0.0 });
  const hatBandMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.72, metalness: 0.05 });
  const tabletBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
  const tabletScreenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.85,
    roughness: 0.18,
  });
  const crateWoodMat = new THREE.MeshStandardMaterial({ color: 0x9a6f3c, roughness: 0.88, metalness: 0.0 });
  const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.04 });
  const sprayMistMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  // Soft ground contact shadow under boots
  const shadowGeo = new THREE.CircleGeometry(0.32, 18);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.008;
  actor.add(shadowDisc);

  // Legs (articulated hip pivots)
  const thighGeo = new THREE.CylinderGeometry(0.075, 0.062, 0.36, 10);
  const shinGeo = new THREE.CylinderGeometry(0.058, 0.048, 0.34, 10);
  const bootGeo = new THREE.BoxGeometry(0.11, 0.09, 0.22);

  const buildLeg = (sideX: number) => {
    const hip = new THREE.Group();
    hip.position.set(sideX, 0.78, 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    const knee = new THREE.Group();
    knee.position.y = -0.36;
    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.position.y = -0.17;
    shin.castShadow = true;
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.36, 0.05);
    boot.castShadow = true;
    knee.add(shin, boot);
    hip.add(thigh, knee);
    actor.add(hip);
    return { hip, knee };
  };
  const leftLeg = buildLeg(-0.11);
  const rightLeg = buildLeg(0.11);

  // Torso (waist → chest + hi-vis safety vest + utility belt + pouch)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.8;
  actor.add(torsoPivot);

  const pelvisGeo = new THREE.BoxGeometry(0.32, 0.14, 0.2);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.castShadow = true;
  const beltGeo = new THREE.BoxGeometry(0.345, 0.052, 0.22);
  const belt = new THREE.Mesh(beltGeo, beltMat);
  belt.position.y = 0.05;
  const buckleGeo = new THREE.BoxGeometry(0.06, 0.058, 0.02);
  const buckle = new THREE.Mesh(buckleGeo, brassMat);
  buckle.position.set(0, 0.05, 0.112);
  const pouchGeo = new THREE.BoxGeometry(0.08, 0.11, 0.06);
  const pouch = new THREE.Mesh(pouchGeo, beltMat);
  pouch.position.set(0.19, 0.02, 0.02);

  const chestGeo = new THREE.BoxGeometry(0.36, 0.44, 0.22);
  const chest = new THREE.Mesh(chestGeo, shirtMat);
  chest.position.y = 0.29;
  chest.castShadow = true;

  // High-vis agricultural safety vest overlay
  const vestGeo = new THREE.BoxGeometry(0.378, 0.34, 0.236);
  const vest = new THREE.Mesh(vestGeo, vestMat);
  vest.position.y = 0.27;
  const bandGeo = new THREE.BoxGeometry(0.388, 0.036, 0.246);
  const bandLow = new THREE.Mesh(bandGeo, stripeMat);
  bandLow.position.y = 0.17;
  const bandHigh = new THREE.Mesh(bandGeo, stripeMat);
  bandHigh.position.y = 0.32;

  torsoPivot.add(pelvis, belt, buckle, pouch, chest, vest, bandLow, bandHigh);

  // Head + Face + Wide-Brimmed Agri Sun Hat
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.56;
  torsoPivot.add(headPivot);

  const neckGeo = new THREE.CylinderGeometry(0.056, 0.064, 0.1, 8);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 0.02;
  const headGeo = new THREE.SphereGeometry(0.135, 16, 14);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.15;
  head.scale.set(0.92, 1.05, 0.96);
  head.castShadow = true;
  const eyeGeo = new THREE.SphereGeometry(0.015, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, hairMat);
  eyeL.position.set(-0.044, 0.16, 0.116);
  const eyeR = new THREE.Mesh(eyeGeo, hairMat);
  eyeR.position.set(0.044, 0.16, 0.116);
  const mustacheGeo = new THREE.BoxGeometry(0.088, 0.02, 0.025);
  const mustache = new THREE.Mesh(mustacheGeo, hairMat);
  mustache.position.set(0, 0.115, 0.12);
  // Wide-brimmed breathable farm sun hat
  const brimGeo = new THREE.CylinderGeometry(0.28, 0.3, 0.02, 22);
  const crownGeo = new THREE.CylinderGeometry(0.115, 0.145, 0.12, 18);
  const hatBandGeo = new THREE.CylinderGeometry(0.146, 0.148, 0.032, 18);
  const brim = new THREE.Mesh(brimGeo, hatStrawMat);
  brim.position.y = 0.245;
  brim.castShadow = true;
  const crown = new THREE.Mesh(crownGeo, hatStrawMat);
  crown.position.y = 0.31;
  crown.castShadow = true;
  const hatBand = new THREE.Mesh(hatBandGeo, hatBandMat);
  hatBand.position.y = 0.268;
  headPivot.add(neck, head, eyeL, eyeR, mustache, brim, crown, hatBand);

  // Arms (articulated shoulder → upper arm → elbow → forearm → hand)
  const upperArmGeo = new THREE.CylinderGeometry(0.056, 0.048, 0.28, 9);
  const foreArmGeo = new THREE.CylinderGeometry(0.044, 0.036, 0.26, 9);
  const handGeo = new THREE.SphereGeometry(0.04, 8, 8);

  const buildArm = (sideX: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideX, 0.45, 0);
    const upper = new THREE.Mesh(upperArmGeo, shirtMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    const fore = new THREE.Mesh(foreArmGeo, skinMat);
    fore.position.y = -0.13;
    fore.castShadow = true;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.27;
    elbow.add(fore, hand);
    shoulder.add(upper, elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow, hand };
  };
  const leftArm = buildArm(-0.23);
  const rightArm = buildArm(0.23);

  // --- Dynamic Tool Props ---
  // 1. Digital Telemetry Tablet (left hand)
  const tabletGroup = new THREE.Group();
  const tabBodyGeo = new THREE.BoxGeometry(0.18, 0.24, 0.02);
  const tabScrGeo = new THREE.PlaneGeometry(0.145, 0.2);
  const tabBody = new THREE.Mesh(tabBodyGeo, tabletBodyMat);
  const tabScr = new THREE.Mesh(tabScrGeo, tabletScreenMat);
  tabScr.position.z = 0.012;
  tabletGroup.add(tabBody, tabScr);
  tabletGroup.position.set(0.02, -0.02, 0.09);
  tabletGroup.rotation.x = -0.85;
  leftArm.hand.add(tabletGroup);

  // 2. Pruning Shears (right hand)
  const shearsGroup = new THREE.Group();
  const handleGeo = new THREE.BoxGeometry(0.02, 0.14, 0.02);
  const bladeGeo = new THREE.BoxGeometry(0.012, 0.11, 0.032);
  const shearPivotA = new THREE.Mesh(bladeGeo, steelMat);
  shearPivotA.position.set(0, 0.11, 0);
  const shearPivotB = new THREE.Mesh(bladeGeo, steelMat);
  shearPivotB.position.set(0, 0.11, 0.012);
  const handleA = new THREE.Mesh(handleGeo, tomatoMat);
  handleA.position.set(-0.015, -0.02, 0);
  const handleB = new THREE.Mesh(handleGeo, tomatoMat);
  handleB.position.set(0.015, -0.02, 0);
  shearsGroup.add(handleA, handleB, shearPivotA, shearPivotB);
  shearsGroup.rotation.x = Math.PI / 2;
  rightArm.hand.add(shearsGroup);

  // 3. Brass-Nozzle Sprayer Wand + Mist Puff (right hand)
  const sprayerGroup = new THREE.Group();
  const wandGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6);
  const wand = new THREE.Mesh(wandGeo, brassMat);
  wand.position.set(0, -0.18, 0.12);
  wand.rotation.x = Math.PI / 2 - 0.3;
  const mistGeo = new THREE.SphereGeometry(0.065, 7, 6);
  const sprayMists: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(mistGeo, sprayMistMat);
    m.position.set(0, -0.06, 0.36 + i * 0.14);
    sprayerGroup.add(m);
    sprayMists.push(m);
  }
  sprayerGroup.add(wand);
  rightArm.hand.add(sprayerGroup);

  // 4. Steel Wrench (right hand)
  const wrenchGroup = new THREE.Group();
  const wBarGeo = new THREE.BoxGeometry(0.024, 0.24, 0.016);
  const wHeadGeo = new THREE.TorusGeometry(0.036, 0.012, 6, 8, Math.PI * 1.45);
  const wBar = new THREE.Mesh(wBarGeo, steelMat);
  const wHead = new THREE.Mesh(wHeadGeo, steelMat);
  wHead.position.y = 0.13;
  wrenchGroup.add(wBar, wHead);
  wrenchGroup.rotation.x = Math.PI / 2;
  rightArm.hand.add(wrenchGroup);

  // 5. Harvest Crate with Ripe Tomatoes (held in front of torso)
  const crateGroup = new THREE.Group();
  crateGroup.position.set(0, 0.22, 0.32);
  const crateBoxGeo = new THREE.BoxGeometry(0.42, 0.16, 0.28);
  const crateBox = new THREE.Mesh(crateBoxGeo, crateWoodMat);
  crateGroup.add(crateBox);
  const tomGeo = new THREE.SphereGeometry(0.044, 8, 7);
  for (let i = 0; i < 8; i++) {
    const tm = new THREE.Mesh(tomGeo, tomatoMat);
    tm.position.set(((i % 4) - 1.5) * 0.088, 0.095, (Math.floor(i / 4) - 0.5) * 0.1);
    crateGroup.add(tm);
  }
  torsoPivot.add(crateGroup);

  // --- Floating World Status Sprite (shows caretaker name + live task) ---
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 288;
  badgeCanvas.height = 76;
  const bCtx = badgeCanvas.getContext('2d')!;
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  badgeTex.anisotropy = anisotropy;
  const badgeMat = new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false });
  const badgeSprite = new THREE.Sprite(badgeMat);
  badgeSprite.position.set(0, 1.98, 0);
  badgeSprite.scale.set(1.18, 0.31, 1);
  badgeSprite.renderOrder = 20;
  actor.add(badgeSprite);

  // --- Target Ground Waypoint Ring ---
  const wpGeo = new THREE.RingGeometry(0.18, 0.24, 24);
  const wpMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wpRing = new THREE.Mesh(wpGeo, wpMat);
  wpRing.rotation.x = -Math.PI / 2;
  wpRing.position.y = 0.025;
  wpRing.visible = false;
  root.add(wpRing);

  disposables.push(
    skinMat,
    hairMat,
    shirtMat,
    vestMat,
    stripeMat,
    pantsMat,
    bootMat,
    beltMat,
    brassMat,
    steelMat,
    hatStrawMat,
    hatBandMat,
    tabletBodyMat,
    tabletScreenMat,
    crateWoodMat,
    tomatoMat,
    sprayMistMat,
    shadowGeo,
    shadowMat,
    thighGeo,
    shinGeo,
    bootGeo,
    pelvisGeo,
    beltGeo,
    buckleGeo,
    pouchGeo,
    chestGeo,
    vestGeo,
    bandGeo,
    neckGeo,
    headGeo,
    eyeGeo,
    mustacheGeo,
    brimGeo,
    crownGeo,
    hatBandGeo,
    upperArmGeo,
    foreArmGeo,
    handGeo,
    tabBodyGeo,
    tabScrGeo,
    handleGeo,
    bladeGeo,
    wandGeo,
    mistGeo,
    wBarGeo,
    wHeadGeo,
    crateBoxGeo,
    tomGeo,
    badgeTex,
    badgeMat,
    wpGeo,
    wpMat,
  );

  // Navigation & task state
  type HarvestStage = 'none' | 'to-bed' | 'picking' | 'to-warehouse' | 'storing' | 'returning';
  let currentTaskId: CaretakerTaskId = 'idle';
  let lastCommandSeq = -1;
  let phase: 'idle' | 'walking' | 'working' = 'idle';
  let harvestStage: HarvestStage = 'none';
  let justCompletedHarvest = false;
  let workElapsed = 0;
  let lastBadgeKey = '';
  let lastReportedPhase: 'idle' | 'walking' | 'working' = 'idle';
  let lastReportedPct = -1;
  let facingAngle = 0;
  let walkCycle = 0;
  const waypoints: THREE.Vector2[] = [];

  const PICK_DURATION = 3.2;
  const STORE_DURATION = 2.4;

  let lastDoorMode: PolyhouseDoorMode = 'auto';
  let blockedByLockedDoor = false;

  const isInFpoOrRoadZone = (x: number, z: number) => z > 5.8 || x < -6.8;

  const buildRoadReturnPrefix = (fromX: number, fromZ: number): THREE.Vector2[] => {
    let bestIdx = FARM_TO_FPO_WAYPOINTS.length - 1;
    let bestDist = Infinity;
    for (let i = 0; i < FARM_TO_FPO_WAYPOINTS.length; i++) {
      const [wx, wz] = FARM_TO_FPO_WAYPOINTS[i];
      const d = Math.hypot(wx - fromX, wz - fromZ);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const out: THREE.Vector2[] = [];
    for (let i = bestIdx; i >= 0; i--) {
      out.push(new THREE.Vector2(FARM_TO_FPO_WAYPOINTS[i][0], FARM_TO_FPO_WAYPOINTS[i][1]));
    }
    return out;
  };

  const buildWarehouseDeliveryRoute = (isOpenFurrow: boolean, doorsLocked: boolean) => {
    waypoints.length = 0;
    const rampTopX = FARM_TO_FPO_WAYPOINTS[0][0];
    const rampTopZ = FARM_TO_FPO_WAYPOINTS[0][1];
    const exitPath = computeSafePath(
      actor.position.x,
      actor.position.z,
      rampTopX,
      rampTopZ,
      isOpenFurrow,
      doorsLocked,
    );
    if (exitPath.length === 0) {
      blockedByLockedDoor = true;
      return;
    }
    blockedByLockedDoor = false;
    for (let i = 0; i < exitPath.length; i++) {
      waypoints.push(exitPath[i]);
    }
    for (let i = 1; i < FARM_TO_FPO_WAYPOINTS.length; i++) {
      waypoints.push(new THREE.Vector2(FARM_TO_FPO_WAYPOINTS[i][0], FARM_TO_FPO_WAYPOINTS[i][1]));
    }
  };

  const drawBadge = (
    task: CaretakerTaskDef | undefined,
    mode: CaretakerMode,
    pct: number,
    ph: string,
    lockedWait: boolean,
    hStage: HarvestStage,
  ) => {
    const roundedPct = Math.round(pct * 20) * 5;
    const key = `${mode}|${task?.id ?? 'idle'}|${ph}|${hStage}|${roundedPct}|${lockedWait ? 1 : 0}`;
    if (key === lastBadgeKey) return;
    lastBadgeKey = key;

    bCtx.clearRect(0, 0, 288, 76);
    bCtx.fillStyle = 'rgba(11, 19, 36, 0.88)';
    bCtx.strokeStyle = lockedWait
      ? '#f59e0b'
      : hStage === 'to-warehouse' || hStage === 'storing'
        ? '#38bdf8'
        : mode === 'auto'
          ? '#34d399'
          : '#38bdf8';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.roundRect(4, 4, 280, 68, 12);
    bCtx.fill();
    bCtx.stroke();

    bCtx.font = 'bold 16px sans-serif';
    bCtx.fillStyle = lockedWait ? '#f59e0b' : mode === 'auto' ? '#34d399' : '#38bdf8';
    bCtx.fillText(`RAMESH · ${mode.toUpperCase()}`, 18, 28);

    bCtx.font = 'bold 17px monospace';
    bCtx.fillStyle = '#f8fafc';
    let statusTxt: string;
    if (lockedWait) {
      statusTxt = 'DOORS LOCKED · WAIT';
    } else if (hStage === 'picking') {
      statusTxt = `PICKING CROP ${roundedPct}%`;
    } else if (hStage === 'to-warehouse') {
      statusTxt = '→ FPO COLD ROOM';
    } else if (hStage === 'storing') {
      statusTxt = `STORING CRATE ${roundedPct}%`;
    } else if (hStage === 'returning') {
      statusTxt = '← BACK TO FARM';
    } else if (ph === 'idle') {
      statusTxt = 'READY (WASD / TASK)';
    } else if (ph === 'walking') {
      statusTxt = `→ ${task?.shortLabel.toUpperCase() ?? ''}`;
    } else {
      statusTxt = `${task?.shortLabel.toUpperCase() ?? ''} ${roundedPct}%`;
    }
    bCtx.fillText(statusTxt, 18, 52);

    if (ph === 'working') {
      bCtx.fillStyle = 'rgba(255,255,255,0.16)';
      bCtx.fillRect(18, 59, 252, 6);
      bCtx.fillStyle = hStage === 'storing' ? '#38bdf8' : '#34d399';
      bCtx.fillRect(18, 59, 252 * THREE.MathUtils.clamp(pct, 0, 1), 6);
    }
    badgeTex.needsUpdate = true;
  };

  const buildRouteTo = (
    targetX: number,
    targetZ: number,
    isOpenFurrow: boolean,
    doorsLocked: boolean,
  ) => {
    waypoints.length = 0;
    // If Ramesh is currently in the FPO warehouse or on the valley road, walk back along the paved road & ramp first
    if (isInFpoOrRoadZone(actor.position.x, actor.position.z)) {
      const returnPrefix = buildRoadReturnPrefix(actor.position.x, actor.position.z);
      const rampTopX = FARM_TO_FPO_WAYPOINTS[0][0];
      const rampTopZ = FARM_TO_FPO_WAYPOINTS[0][1];
      const polyPath = computeSafePath(
        rampTopX,
        rampTopZ,
        targetX,
        targetZ,
        isOpenFurrow,
        doorsLocked,
      );
      if (polyPath.length === 0) {
        blockedByLockedDoor = true;
        return;
      }
      blockedByLockedDoor = false;
      for (let i = 0; i < returnPrefix.length; i++) waypoints.push(returnPrefix[i]);
      for (let i = 0; i < polyPath.length; i++) waypoints.push(polyPath[i]);
      return;
    }

    const path = computeSafePath(
      actor.position.x,
      actor.position.z,
      targetX,
      targetZ,
      isOpenFurrow,
      doorsLocked,
    );
    blockedByLockedDoor = path.length === 0;
    for (let i = 0; i < path.length; i++) {
      waypoints.push(path[i]);
    }
  };

  const forceTask = (taskId: CaretakerTaskId) => {
    currentTaskId = taskId;
    workElapsed = 0;
    blockedByLockedDoor = false;
    justCompletedHarvest = false;
    if (taskId === 'idle') {
      waypoints.length = 0;
      harvestStage = 'none';
      phase = 'idle';
      wpRing.visible = false;
      return;
    }
    const def = CARETAKER_TASK_MAP.get(taskId);
    if (!def) return;
    harvestStage = taskId === 'harvest' ? 'to-bed' : 'none';
    buildRouteTo(def.x, def.z, false, lastDoorMode === 'closed');
    phase = 'walking';
    wpRing.position.set(def.x, getFarmActorGroundY(def.x, def.z) + 0.025, def.z);
    wpRing.visible = true;
  };

  const hideAllTools = () => {
    tabletGroup.visible = false;
    shearsGroup.visible = false;
    sprayerGroup.visible = false;
    wrenchGroup.visible = false;
    crateGroup.visible = false;
  };
  hideAllTools();

  const update = (ctx: CaretakerRigUpdateCtx) => {
    const dt = Math.min(0.05, Math.max(0.001, ctx.delta));
    const doorsLocked = !ctx.isOpenFurrow && ctx.doorMode === 'closed';
    const doorModeChanged = ctx.doorMode !== lastDoorMode;
    lastDoorMode = ctx.doorMode;

    // Sync task assignment changes, door unlock changes, or explicit re-dispatch
    const taskChanged = ctx.activeTaskId !== currentTaskId || ctx.commandSeq !== lastCommandSeq;
    if (taskChanged) {
      // Right after depositing a harvest crate in manual mode, App sets activeTaskId='idle':
      // allow Ramesh to finish walking empty-handed back up the paved road to the polyhouse apron!
      if (justCompletedHarvest && ctx.activeTaskId === 'idle' && harvestStage === 'returning') {
        currentTaskId = 'idle';
        lastCommandSeq = ctx.commandSeq;
        justCompletedHarvest = false;
      } else {
        currentTaskId = ctx.activeTaskId;
        lastCommandSeq = ctx.commandSeq;
        workElapsed = 0;
        blockedByLockedDoor = false;
        justCompletedHarvest = false;
        if (currentTaskId === 'idle') {
          waypoints.length = 0;
          harvestStage = 'none';
          phase = 'idle';
          wpRing.visible = false;
        } else {
          const def = CARETAKER_TASK_MAP.get(currentTaskId);
          if (def) {
            harvestStage = currentTaskId === 'harvest' ? 'to-bed' : 'none';
            buildRouteTo(def.x, def.z, ctx.isOpenFurrow, doorsLocked);
            phase = 'walking';
            wpRing.position.set(def.x, getFarmActorGroundY(def.x, def.z) + 0.025, def.z);
            wpRing.visible = true;
          }
        }
      }
    } else if (doorModeChanged && phase === 'walking') {
      if (harvestStage === 'to-warehouse') {
        buildWarehouseDeliveryRoute(ctx.isOpenFurrow, doorsLocked);
      } else if (harvestStage !== 'returning' && currentTaskId !== 'idle') {
        const def = CARETAKER_TASK_MAP.get(currentTaskId);
        if (def) {
          buildRouteTo(def.x, def.z, ctx.isOpenFurrow, doorsLocked);
        }
      }
    }

    const activeDef = currentTaskId !== 'idle' ? CARETAKER_TASK_MAP.get(currentTaskId) : undefined;
    let isMoving = false;
    let workPct = 0;

    // 1. Direct manual WASD / Arrow movement with full solid wall, bed, tank & locked-door collision
    const hasManualInput = Math.abs(ctx.manualMoveX) > 0.05 || Math.abs(ctx.manualMoveZ) > 0.05;
    if (hasManualInput && ctx.mode === 'manual') {
      const moveSpeed = 2.1;
      const len = Math.hypot(ctx.manualMoveX, ctx.manualMoveZ) || 1;
      const vx = (ctx.manualMoveX / len) * moveSpeed;
      const vz = (ctx.manualMoveZ / len) * moveSpeed;
      const rawX = actor.position.x + vx * dt;
      const rawZ = actor.position.z + vz * dt;

      // Prevent tunneling across front/rear wall in a single step outside clear doorway widths
      let tryX = rawX;
      let tryZ = rawZ;
      if (!ctx.isOpenFurrow) {
        const crossFront =
          (actor.position.z < POLY_D && tryZ >= POLY_D) || (actor.position.z >= POLY_D && tryZ < POLY_D);
        if (crossFront && (doorsLocked || Math.abs(tryX) > FRONT_DOOR_HALF_CLEAR)) {
          tryZ = actor.position.z;
        }
        const crossRear =
          (actor.position.z > -POLY_D && tryZ <= -POLY_D) || (actor.position.z <= -POLY_D && tryZ > -POLY_D);
        if (crossRear && (doorsLocked || Math.abs(tryX) > REAR_DOOR_HALF_CLEAR)) {
          tryZ = actor.position.z;
        }
        const crossLeft =
          (actor.position.x > -POLY_W && tryX <= -POLY_W) || (actor.position.x <= -POLY_W && tryX > -POLY_W);
        const crossRight =
          (actor.position.x < POLY_W && tryX >= POLY_W) || (actor.position.x >= POLY_W && tryX < POLY_W);
        if ((crossLeft || crossRight) && Math.abs(tryZ) < POLY_D + 0.12) {
          tryX = actor.position.x;
        }
      }

      const resolved = resolveCollisions(tryX, tryZ, ctx.isOpenFurrow, doorsLocked);
      const movedDist = Math.hypot(resolved.x - actor.position.x, resolved.z - actor.position.z);
      actor.position.x = resolved.x;
      actor.position.z = resolved.z;

      facingAngle = Math.atan2(vx, vz);
      if (currentTaskId !== 'idle' || harvestStage !== 'none') {
        currentTaskId = 'idle';
        harvestStage = 'none';
        justCompletedHarvest = false;
        callbacks.onManualMove?.();
      }
      waypoints.length = 0;
      blockedByLockedDoor = false;
      phase = 'idle';
      wpRing.visible = false;
      isMoving = movedDist > 0.002;
    } else if (phase === 'walking' && waypoints.length > 0) {
      const target = waypoints[0];
      const dx = target.x - actor.position.x;
      const dz = target.y - actor.position.z;
      const dist = Math.hypot(dx, dz);
      const onOutdoorRoad =
        harvestStage === 'to-warehouse' ||
        harvestStage === 'returning' ||
        isInFpoOrRoadZone(actor.position.x, actor.position.z);
      const walkSpeed = onOutdoorRoad
        ? ctx.isPlaying
          ? 2.65
          : 0.9
        : ctx.isPlaying
          ? 1.55
          : 0.7;

      if (dist < 0.14) {
        waypoints.shift();
        if (waypoints.length === 0) {
          if (harvestStage === 'to-bed') {
            harvestStage = 'picking';
            phase = 'working';
            workElapsed = 0;
            wpRing.visible = false;
          } else if (harvestStage === 'to-warehouse') {
            harvestStage = 'storing';
            phase = 'working';
            workElapsed = 0;
            wpRing.visible = false;
          } else if (harvestStage === 'returning') {
            harvestStage = 'none';
            phase = 'idle';
            workElapsed = 0;
            wpRing.visible = false;
          } else {
            phase = 'working';
            workElapsed = 0;
            wpRing.visible = false;
          }
        }
      } else {
        const step = Math.min(dist, walkSpeed * dt);
        const nextX = actor.position.x + (dx / dist) * step;
        const nextZ = actor.position.z + (dz / dist) * step;
        const resolved = resolveCollisions(nextX, nextZ, ctx.isOpenFurrow, doorsLocked);
        actor.position.x = resolved.x;
        actor.position.z = resolved.z;
        const desiredAngle = Math.atan2(dx, dz);
        let diff = desiredAngle - facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facingAngle += diff * Math.min(1, dt * 8);
        isMoving = true;
      }
    } else if (phase === 'working' && harvestStage === 'picking' && activeDef) {
      let diff = activeDef.faceAngle - facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      facingAngle += diff * Math.min(1, dt * 6);

      if (ctx.isPlaying) {
        workElapsed += dt;
      }
      workPct = THREE.MathUtils.clamp(workElapsed / PICK_DURATION, 0, 1);
      if (workPct >= 1) {
        // Loaded full harvest crate! Now walk out through the front door, down the ramp,
        // along the curved paved road, and directly into the FPO Cold-Storage Room.
        harvestStage = 'to-warehouse';
        phase = 'walking';
        workElapsed = 0;
        buildWarehouseDeliveryRoute(ctx.isOpenFurrow, doorsLocked);
        wpRing.position.set(
          WH_STORAGE_DROP_X,
          getFarmActorGroundY(WH_STORAGE_DROP_X, WH_STORAGE_DROP_Z) + 0.025,
          WH_STORAGE_DROP_Z,
        );
        wpRing.visible = true;
      }
    } else if (phase === 'working' && harvestStage === 'storing') {
      // Face left cold-room pallet rack inside the FPO Cold Storage while placing crate
      const rackFace = -Math.PI / 2;
      let diff = rackFace - facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      facingAngle += diff * Math.min(1, dt * 6);

      if (ctx.isPlaying) {
        workElapsed += dt;
      }
      workPct = THREE.MathUtils.clamp(workElapsed / STORE_DURATION, 0, 1);
      if (workPct >= 1) {
        // Deposit harvest crate into live FPO Cold Storage inventory & SCADA now!
        workElapsed = 0;
        harvestStage = 'returning';
        phase = 'walking';
        justCompletedHarvest = true;
        waypoints.length = 0;
        const backPath = buildRoadReturnPrefix(actor.position.x, actor.position.z);
        for (let i = 0; i < backPath.length; i++) waypoints.push(backPath[i]);
        const apronX = FARM_TO_FPO_WAYPOINTS[0][0];
        const apronZ = FARM_TO_FPO_WAYPOINTS[0][1];
        wpRing.position.set(apronX, getFarmActorGroundY(apronX, apronZ) + 0.025, apronZ);
        wpRing.visible = true;
        callbacks.onTaskComplete('harvest');
      }
    } else if (phase === 'working' && activeDef) {
      let diff = activeDef.faceAngle - facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      facingAngle += diff * Math.min(1, dt * 6);

      if (ctx.isPlaying) {
        workElapsed += dt;
      }
      workPct = THREE.MathUtils.clamp(workElapsed / activeDef.durationSec, 0, 1);
      if (workPct >= 1) {
        const doneId = activeDef.id;
        phase = 'idle';
        workElapsed = 0;
        currentTaskId = 'idle';
        callbacks.onTaskComplete(doneId);
      }
    }

    // Continuous smooth elevation tracking across polyhouse pad, sloped concrete ramp, paved road, and FPO slab
    actor.position.y = getFarmActorGroundY(actor.position.x, actor.position.z);
    actor.rotation.y = facingAngle;

    // 2. Waypoint gentle scale ring while walking
    if (wpRing.visible) {
      const pulse = 0.85 + Math.sin(ctx.elapsed * 4.2) * 0.16;
      wpRing.scale.set(pulse, pulse, 1);
    }

    // 3. Articulated body & tool animation kinematics
    hideAllTools();
    crateGroup.position.set(0, 0.22, 0.32);

    const carryingHarvestCrate = harvestStage === 'to-warehouse';
    if (isMoving) {
      const strideRate = carryingHarvestCrate || harvestStage === 'returning' ? 11.2 : 9.5;
      walkCycle += dt * strideRate;
      const swing = Math.sin(walkCycle) * 0.56;
      leftLeg.hip.rotation.x = swing;
      rightLeg.hip.rotation.x = -swing;
      leftLeg.knee.rotation.x = Math.max(0, -swing * 0.65);
      rightLeg.knee.rotation.x = Math.max(0, swing * 0.65);

      if (carryingHarvestCrate) {
        // Carry full ripe tomato crate securely in front of chest with both hands along the paved road!
        crateGroup.visible = true;
        crateGroup.position.set(0, 0.23 + Math.abs(Math.sin(walkCycle)) * 0.018, 0.33);
        leftArm.shoulder.rotation.x = -0.92;
        rightArm.shoulder.rotation.x = -0.92;
        leftArm.elbow.rotation.x = -0.45;
        rightArm.elbow.rotation.x = -0.45;
        torsoPivot.rotation.x = 0.08;
      } else {
        leftArm.shoulder.rotation.x = -swing * 0.65;
        rightArm.shoulder.rotation.x = swing * 0.65;
        leftArm.elbow.rotation.x = -0.25;
        rightArm.elbow.rotation.x = -0.25;
        torsoPivot.rotation.x = 0.06;
      }

      torsoPivot.position.y = 0.8 + Math.abs(Math.sin(walkCycle)) * 0.032;
      headPivot.rotation.x = 0;
      headPivot.rotation.y = Math.sin(walkCycle * 0.5) * 0.06;
    } else if (phase === 'working' && harvestStage === 'storing') {
      // Lean forward inside FPO Cold Room and smoothly set the tomato crate onto the storage pallet rack
      leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, 0, 8, dt);
      rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, 0, 8, dt);
      leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, 0, 8, dt);
      rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, 0, 8, dt);
      crateGroup.visible = workPct < 0.88;
      const reach = Math.sin(Math.min(1, workPct * 1.25) * Math.PI * 0.5);
      crateGroup.position.set(0, 0.24 - reach * 0.06, 0.32 + reach * 0.14);
      leftArm.shoulder.rotation.x = -0.92 - reach * 0.28;
      rightArm.shoulder.rotation.x = -0.92 - reach * 0.28;
      leftArm.elbow.rotation.x = -0.4 + reach * 0.22;
      rightArm.elbow.rotation.x = -0.4 + reach * 0.22;
      torsoPivot.position.y = 0.78 - reach * 0.04;
      torsoPivot.rotation.x = 0.14 + reach * 0.16;
      headPivot.rotation.x = 0.2;
      headPivot.rotation.y = 0;
    } else if (phase === 'working' && activeDef) {
      // Relax legs & lean slightly toward task
      leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, 0, 8, dt);
      rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, 0, 8, dt);
      leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, 0, 8, dt);
      rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, 0, 8, dt);
      torsoPivot.position.y = 0.8 + Math.sin(ctx.elapsed * 2.5) * 0.012;
      torsoPivot.rotation.x = 0.12;
      headPivot.rotation.x = 0.18;
      headPivot.rotation.y = Math.sin(ctx.elapsed * 2.2) * 0.18;

      if (activeDef.tool === 'tablet') {
        tabletGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.82;
        leftArm.elbow.rotation.x = -0.68;
        rightArm.shoulder.rotation.x = -0.78 + Math.sin(ctx.elapsed * 4.5) * 0.09;
        rightArm.elbow.rotation.x = -0.65;
      } else if (activeDef.tool === 'shears') {
        shearsGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.75;
        leftArm.elbow.rotation.x = -0.35;
        rightArm.shoulder.rotation.x = -0.95 + Math.sin(ctx.elapsed * 3.8) * 0.18;
        rightArm.elbow.rotation.x = -0.4;
        const snip = Math.sin(ctx.elapsed * 12) * 0.28;
        shearPivotA.rotation.z = snip;
        shearPivotB.rotation.z = -snip;
      } else if (activeDef.tool === 'sprayer') {
        sprayerGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.5;
        leftArm.elbow.rotation.x = -0.55;
        rightArm.shoulder.rotation.x = -0.88 + Math.sin(ctx.elapsed * 2.8) * 0.22;
        rightArm.elbow.rotation.x = -0.3;
        for (let i = 0; i < sprayMists.length; i++) {
          const p = (ctx.elapsed * 2.4 + i * 0.33) % 1;
          sprayMists[i].position.set(0, -0.05 - p * 0.12, 0.32 + p * 0.42);
          const sc = 0.45 + p * 1.45;
          sprayMists[i].scale.set(sc, sc, sc);
        }
      } else if (activeDef.tool === 'wrench') {
        wrenchGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.4;
        leftArm.elbow.rotation.x = -0.45;
        rightArm.shoulder.rotation.x = -0.9 + Math.sin(ctx.elapsed * 5.2) * 0.25;
        rightArm.elbow.rotation.x = -0.38;
        wrenchGroup.rotation.z = Math.sin(ctx.elapsed * 6.5) * 0.45;
      } else if (activeDef.tool === 'crate') {
        crateGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.92;
        leftArm.elbow.rotation.x = -0.42;
        rightArm.shoulder.rotation.x = -0.92;
        rightArm.elbow.rotation.x = -0.42;
        torsoPivot.position.y = 0.78 + Math.sin(ctx.elapsed * 3.0) * 0.025;
      }
    } else {
      // Calm idle breathing stance
      leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, 0, 8, dt);
      rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, 0, 8, dt);
      leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, 0, 8, dt);
      rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, 0, 8, dt);
      leftArm.shoulder.rotation.x = THREE.MathUtils.damp(leftArm.shoulder.rotation.x, 0.04, 6, dt);
      rightArm.shoulder.rotation.x = THREE.MathUtils.damp(rightArm.shoulder.rotation.x, -0.04, 6, dt);
      leftArm.elbow.rotation.x = -0.15;
      rightArm.elbow.rotation.x = -0.15;
      torsoPivot.rotation.x = THREE.MathUtils.damp(torsoPivot.rotation.x, 0, 6, dt);
      torsoPivot.position.y = 0.8 + Math.sin(ctx.elapsed * 1.9) * 0.014;
      headPivot.rotation.x = 0;
      headPivot.rotation.y = Math.sin(ctx.elapsed * 0.9) * 0.14;
    }

    drawBadge(activeDef, ctx.mode, workPct, phase, blockedByLockedDoor, harvestStage);

    const roundedPct = Math.round(workPct * 20) / 20;
    if (phase !== lastReportedPhase || roundedPct !== lastReportedPct) {
      lastReportedPhase = phase;
      lastReportedPct = roundedPct;
      callbacks.onPhaseChange(phase, workPct);
    }
  };

  return {
    group: root,
    getWorldPosition: (out: THREE.Vector3) => out.copy(actor.position),
    getFacingAngle: () => facingAngle,
    forceTask,
    update,
  };
}
