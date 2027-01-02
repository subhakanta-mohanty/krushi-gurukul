import * as THREE from 'three';
import { FarmModelId } from '../types/classroom';
import {
  getFarmActorGroundY,
  WH_FLOOR_WORLD_Y,
  WH_INTERNAL_DOOR_WORLD_X,
  WH_INTERNAL_DOOR_WORLD_Z,
  WH_STORAGE_DROP_X,
  WH_STORAGE_DROP_Z,
  WH_WORLD_X,
  WH_WORLD_Z,
} from './farmRoadPath';

// Reusable scratch vectors (zero GC in render loop)
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();

// ============================================================================
// SHARED CROP-SPECIFIC PRODUCE CRATE HELPER
// ============================================================================
export interface CropCrateVisual {
  group: THREE.Group;
  setCropModel: (modelId: FarmModelId) => void;
  setLoaded: (loaded: boolean) => void;
}

export function createCropCrateVisual(
  disposables: Array<{ dispose: () => void }>,
  scale = 1.0,
): CropCrateVisual {
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x9a6f3c,
    roughness: 0.86,
    metalness: 0.04,
  });
  const produceMatA = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.34,
    metalness: 0.04,
  });
  const produceMatB = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.34,
    metalness: 0.04,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.72,
    metalness: 0.02,
  });

  const boxGeo = new THREE.BoxGeometry(0.42, 0.16, 0.28);
  const rimGeo = new THREE.BoxGeometry(0.44, 0.025, 0.3);
  const itemGeo = new THREE.SphereGeometry(0.044, 8, 7);
  const calyxGeo = new THREE.ConeGeometry(0.022, 0.022, 5);

  const box = new THREE.Mesh(boxGeo, crateMat);
  box.castShadow = true;
  const rim = new THREE.Mesh(rimGeo, crateMat);
  rim.position.y = 0.08;
  group.add(box, rim);

  const produceGroup = new THREE.Group();
  const produceMeshes: THREE.Mesh[] = [];
  const calyxMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const useAlt = i % 3 === 1;
    const m = new THREE.Mesh(itemGeo, useAlt ? produceMatB : produceMatA);
    m.position.set(((i % 4) - 1.5) * 0.088, 0.095, (Math.floor(i / 4) - 0.5) * 0.1);
    m.castShadow = true;
    produceGroup.add(m);
    produceMeshes.push(m);

    const cx = new THREE.Mesh(calyxGeo, leafMat);
    cx.position.set(m.position.x, m.position.y + 0.036, m.position.z);
    cx.rotation.x = Math.PI;
    produceGroup.add(cx);
    calyxMeshes.push(cx);
  }
  group.add(produceGroup);

  disposables.push(crateMat, produceMatA, produceMatB, leafMat, boxGeo, rimGeo, itemGeo, calyxGeo);

  let currentModel: FarmModelId | '' = '';

  const setCropModel = (modelId: FarmModelId) => {
    if (modelId === currentModel) return;
    currentModel = modelId;

    if (modelId === 'strawberry-cocopeat') {
      crateMat.color.setHex(0xe2e8f0); // Clean white ventilated berry tray
      produceMatA.color.setHex(0xc81428); // Deep crimson strawberry
      produceMatB.color.setHex(0xe11d48);
      box.scale.y = 0.62;
      box.position.y = -0.025;
      rim.position.y = 0.03;
      for (let i = 0; i < produceMeshes.length; i++) {
        produceMeshes[i].scale.set(0.76, 0.92, 0.76);
        produceMeshes[i].position.y = 0.048;
        calyxMeshes[i].visible = true;
        calyxMeshes[i].position.y = 0.088;
      }
    } else if (modelId === 'hydroponic-nft') {
      crateMat.color.setHex(0x1d4ed8); // Blue food-grade hydroponic tote
      produceMatA.color.setHex(0x65a30d); // Crisp butterhead green
      produceMatB.color.setHex(0x84cc16);
      box.scale.y = 0.95;
      box.position.y = 0;
      rim.position.y = 0.08;
      for (let i = 0; i < produceMeshes.length; i++) {
        produceMeshes[i].scale.set(1.22, 0.72, 1.18);
        produceMeshes[i].position.y = 0.095;
        calyxMeshes[i].visible = false;
      }
    } else if (modelId === 'open-furrow') {
      crateMat.color.setHex(0x334155); // Dark ventilated field crate
      produceMatA.color.setHex(0xdc2626); // Red bell pepper
      produceMatB.color.setHex(0xfacc15); // Golden yellow bell pepper
      box.scale.y = 1.0;
      box.position.y = 0;
      rim.position.y = 0.08;
      for (let i = 0; i < produceMeshes.length; i++) {
        produceMeshes[i].scale.set(1.05, 1.14, 1.02);
        produceMeshes[i].position.y = 0.1;
        calyxMeshes[i].visible = true;
        calyxMeshes[i].position.y = 0.148;
      }
    } else {
      // polyhouse-drip (Tomato)
      crateMat.color.setHex(0x9a6f3c); // Slatted harvest crate
      produceMatA.color.setHex(0xdc2626); // Ripe red tomato
      produceMatB.color.setHex(0xef4444);
      box.scale.y = 1.0;
      box.position.y = 0;
      rim.position.y = 0.08;
      for (let i = 0; i < produceMeshes.length; i++) {
        produceMeshes[i].scale.set(1.0, 0.92, 1.0);
        produceMeshes[i].position.y = 0.095;
        calyxMeshes[i].visible = true;
        calyxMeshes[i].position.y = 0.135;
      }
    }
  };

  setCropModel('polyhouse-drip');

  return {
    group,
    setCropModel,
    setLoaded: (loaded: boolean) => {
      produceGroup.visible = loaded;
    },
  };
}

// ============================================================================
// UPGRADE #5: ELECTRIC POLYHOUSE HARVEST TROLLEY / UTILITY CART
// ============================================================================
export interface ElectricHarvestCartRig {
  group: THREE.Group;
  update: (ctx: {
    delta: number;
    elapsed: number;
    caretakerPos: THREE.Vector3;
    caretakerFacing: number;
    haulingToFpo: boolean;
    returningFromFpo: boolean;
    storingAtFpo: boolean;
    modelId: FarmModelId;
    isDuskOrNight: boolean;
  }) => void;
}

export function buildElectricHarvestCart3D(params: {
  disposables: Array<{ dispose: () => void }>;
}): ElectricHarvestCartRig {
  const { disposables } = params;
  const group = new THREE.Group();

  // Park cleanly on the Polyhouse front staging apron (clear of front door & ramp)
  const PARK_X = 2.05;
  const PARK_Z = 4.62;
  const PARK_YAW = -0.35;
  group.position.set(PARK_X, getFarmActorGroundY(PARK_X, PARK_Z), PARK_Z);
  group.rotation.y = PARK_YAW;

  // Materials (varied roughness & metalness)
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.44,
    metalness: 0.78,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.62,
    metalness: 0.55,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.42,
    metalness: 0.25,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.9,
    metalness: 0.04,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.28,
    metalness: 0.86,
  });
  const batteryMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.48,
    metalness: 0.4,
  });
  const chargeLedMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });

  // Main flatbed chassis (pivoted bottom-center at y = 0)
  const deckGeo = new THREE.BoxGeometry(0.76, 0.06, 1.18);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.26;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // Yellow safety bumper rails
  const bumperGeo = new THREE.BoxGeometry(0.8, 0.055, 0.06);
  const frontBumper = new THREE.Mesh(bumperGeo, accentMat);
  frontBumper.position.set(0, 0.25, 0.61);
  const rearBumper = new THREE.Mesh(bumperGeo, accentMat);
  rearBumper.position.set(0, 0.25, -0.61);
  group.add(frontBumper, rearBumper);

  // Side containment rails
  const sideRailGeo = new THREE.BoxGeometry(0.028, 0.14, 1.14);
  const railL = new THREE.Mesh(sideRailGeo, frameMat);
  railL.position.set(-0.37, 0.35, 0);
  const railR = new THREE.Mesh(sideRailGeo, frameMat);
  railR.position.set(0.37, 0.35, 0);
  group.add(railL, railR);

  // Under-deck 48V LiFePO4 battery module + glowing charge bar
  const batGeo = new THREE.BoxGeometry(0.46, 0.14, 0.36);
  const battery = new THREE.Mesh(batGeo, batteryMat);
  battery.position.set(0, 0.16, -0.18);
  battery.castShadow = true;
  const ledGeo = new THREE.BoxGeometry(0.18, 0.026, 0.02);
  const chargeLed = new THREE.Mesh(ledGeo, chargeLedMat);
  chargeLed.position.set(0, 0.2, -0.365);
  group.add(battery, chargeLed);

  // Front LED worklamp + articulated towing/push handle
  const lampGeo = new THREE.BoxGeometry(0.2, 0.04, 0.03);
  const headlight = new THREE.Mesh(lampGeo, headlightMat);
  headlight.position.set(0, 0.26, 0.64);
  group.add(headlight);

  const stemGeo = new THREE.CylinderGeometry(0.018, 0.02, 0.72, 8);
  const stemL = new THREE.Mesh(stemGeo, frameMat);
  stemL.position.set(-0.24, 0.58, 0.54);
  stemL.rotation.x = 0.26;
  const stemR = new THREE.Mesh(stemGeo, frameMat);
  stemR.position.set(0.24, 0.58, 0.54);
  stemR.rotation.x = 0.26;
  const gripGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8);
  gripGeo.rotateZ(Math.PI / 2);
  const grip = new THREE.Mesh(gripGeo, accentMat);
  grip.position.set(0, 0.9, 0.63);
  group.add(stemL, stemR, grip);

  // 4 rotating pneumatic rubber wheels with metallic hubs
  const tireGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.085, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.092, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.098, 0.11, 0.018);

  const wheels: THREE.Group[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-0.38, 0.4],
    [0.38, 0.4],
    [-0.38, -0.4],
    [0.38, -0.4],
  ];
  for (const [wx, wz] of wheelCoords) {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, 0.135, wz);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    const spoke = new THREE.Mesh(spokeGeo, frameMat);
    wGrp.add(tire, rim, spoke);
    group.add(wGrp);
    wheels.push(wGrp);
  }

  // 4 Modular Crop-Specific Crates stacked 2×2 on the electric cart flatbed
  const cartCrates: CropCrateVisual[] = [];
  const crateOffsets: Array<[number, number, number]> = [
    [-0.17, 0.37, 0.24],
    [0.17, 0.37, 0.24],
    [-0.17, 0.37, -0.22],
    [0.17, 0.37, -0.22],
  ];
  for (const [cx, cy, cz] of crateOffsets) {
    const cv = createCropCrateVisual(disposables, 0.78);
    cv.group.position.set(cx, cy, cz);
    cv.group.rotation.y = Math.PI / 2;
    group.add(cv.group);
    cartCrates.push(cv);
  }

  disposables.push(
    frameMat,
    deckMat,
    accentMat,
    tireMat,
    rimMat,
    batteryMat,
    chargeLedMat,
    headlightMat,
    deckGeo,
    bumperGeo,
    sideRailGeo,
    batGeo,
    ledGeo,
    lampGeo,
    stemGeo,
    gripGeo,
    tireGeo,
    rimGeo,
    spokeGeo,
  );

  let cartYaw = PARK_YAW;
  let wheelAngle = 0;

  return {
    group,
    update: (ctx) => {
      const dt = Math.min(0.05, Math.max(0.001, ctx.delta));
      const activeHaul = ctx.haulingToFpo || ctx.returningFromFpo || ctx.storingAtFpo;

      // Keep crop crates synced to active crop & loaded state
      for (let i = 0; i < cartCrates.length; i++) {
        cartCrates[i].setCropModel(ctx.modelId);
        // Full crates while hauling to FPO or parked staging; empty crates on return leg
        cartCrates[i].setLoaded(ctx.haulingToFpo || (!ctx.returningFromFpo && !ctx.storingAtFpo && i < 2));
      }

      headlightMat.emissiveIntensity = ctx.isDuskOrNight ? 1.45 : 0.12;
      chargeLedMat.emissiveIntensity = activeHaul
        ? 0.9 + Math.sin(ctx.elapsed * 5.0) * 0.25
        : 0.75;

      const prevX = group.position.x;
      const prevZ = group.position.z;

      if (activeHaul) {
        // Hitch smoothly 1.15m behind Ramesh along his heading while hauling on ramp/road/FPO
        const trailDist = 1.15;
        const targetX = ctx.caretakerPos.x - Math.sin(ctx.caretakerFacing) * trailDist;
        const targetZ = ctx.caretakerPos.z - Math.cos(ctx.caretakerFacing) * trailDist;
        const followRate = ctx.storingAtFpo ? 2.5 : 5.5;
        group.position.x = THREE.MathUtils.damp(group.position.x, targetX, followRate, dt);
        group.position.z = THREE.MathUtils.damp(group.position.z, targetZ, followRate, dt);

        const dx = ctx.caretakerPos.x - group.position.x;
        const dz = ctx.caretakerPos.z - group.position.z;
        if (dx * dx + dz * dz > 0.04) {
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - cartYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          cartYaw += diff * Math.min(1, dt * 6.5);
        }
      } else {
        // Gently return to front apron charging bay when Ramesh isn't on a harvest road run
        group.position.x = THREE.MathUtils.damp(group.position.x, PARK_X, 2.2, dt);
        group.position.z = THREE.MathUtils.damp(group.position.z, PARK_Z, 2.2, dt);
        let diff = PARK_YAW - cartYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        cartYaw += diff * Math.min(1, dt * 3.2);
      }

      // Continuous ground height & ramp slope pitch matching
      const groundY = getFarmActorGroundY(group.position.x, group.position.z);
      const aheadY = getFarmActorGroundY(
        group.position.x + Math.sin(cartYaw) * 0.45,
        group.position.z + Math.cos(cartYaw) * 0.45,
      );
      const slopePitch = Math.atan2(groundY - aheadY, 0.45);
      group.position.y = groundY;
      group.rotation.y = cartYaw;
      group.rotation.x = THREE.MathUtils.damp(group.rotation.x, slopePitch, 8, dt);

      // Spin all 4 wheels proportionally to actual distance rolled
      const moved = Math.hypot(group.position.x - prevX, group.position.z - prevZ);
      if (moved > 0.0005) {
        wheelAngle += moved / 0.135;
        for (let i = 0; i < wheels.length; i++) {
          wheels[i].rotation.x = wheelAngle;
        }
      }
    },
  };
}

// ============================================================================
// UPGRADE #6: ZERO-GC CARETAKER MICRO-PARTICLE SYSTEM (MIST / WATER / SNIPS)
// ============================================================================
export type CaretakerParticleKind = 'none' | 'mist' | 'water' | 'leaf';

export interface CaretakerParticlesRig {
  group: THREE.Group;
  update: (ctx: {
    delta: number;
    origin: THREE.Vector3;
    facingAngle: number;
    kind: CaretakerParticleKind;
  }) => void;
}

interface ParticleSlot {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  life: number;
  active: boolean;
}

export function buildCaretakerParticles3D(params: {
  disposables: Array<{ dispose: () => void }>;
}): CaretakerParticlesRig {
  const { disposables } = params;
  const group = new THREE.Group();

  const geo = new THREE.SphereGeometry(0.024, 6, 5);
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const waterMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    roughness: 0.7,
    metalness: 0.0,
  });

  const POOL_SIZE = 24;
  const pool: ParticleSlot[] = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const m = new THREE.Mesh(geo, mistMat);
    m.visible = false;
    group.add(m);
    pool.push({
      mesh: m,
      vel: new THREE.Vector3(),
      age: 0,
      life: 0.6,
      active: false,
    });
  }

  disposables.push(geo, mistMat, waterMat, leafMat);

  let spawnAccum = 0;
  let cursor = 0;
  let seed = 1337;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  return {
    group,
    update: ({ delta, origin, facingAngle, kind }) => {
      const dt = Math.min(0.05, Math.max(0.001, delta));

      if (kind !== 'none') {
        const rate = kind === 'mist' ? 22 : kind === 'water' ? 18 : 9;
        spawnAccum += dt * rate;
        const fx = Math.sin(facingAngle);
        const fz = Math.cos(facingAngle);
        const rx = fz;
        const rz = -fx;

        while (spawnAccum >= 1) {
          spawnAccum -= 1;
          const slot = pool[cursor];
          cursor = (cursor + 1) % POOL_SIZE;
          slot.active = true;
          slot.age = 0;
          const spread = (rnd() - 0.5) * 0.28;

          if (kind === 'mist') {
            slot.mesh.material = mistMat;
            slot.life = 0.55 + rnd() * 0.25;
            slot.mesh.position.set(
              origin.x + fx * 0.58 + rx * 0.14,
              origin.y + 0.88,
              origin.z + fz * 0.58 + rz * 0.14,
            );
            slot.vel.set(
              fx * (0.95 + rnd() * 0.4) + rx * spread,
              -0.12 + (rnd() - 0.5) * 0.22,
              fz * (0.95 + rnd() * 0.4) + rz * spread,
            );
          } else if (kind === 'water') {
            slot.mesh.material = waterMat;
            slot.life = 0.5 + rnd() * 0.2;
            slot.mesh.position.set(
              origin.x + fx * 0.44 + rx * 0.1,
              origin.y + 0.52,
              origin.z + fz * 0.44 + rz * 0.1,
            );
            slot.vel.set(
              fx * (0.65 + rnd() * 0.5) + rx * spread * 1.4,
              0.45 + rnd() * 0.5,
              fz * (0.65 + rnd() * 0.5) + rz * spread * 1.4,
            );
          } else {
            // pruned leaf/runner snips
            slot.mesh.material = leafMat;
            slot.life = 0.85 + rnd() * 0.35;
            slot.mesh.position.set(
              origin.x + fx * 0.45 + (rnd() - 0.5) * 0.24,
              origin.y + 0.96 + (rnd() - 0.5) * 0.18,
              origin.z + fz * 0.45 + (rnd() - 0.5) * 0.24,
            );
            slot.vel.set(
              (rnd() - 0.5) * 0.45,
              0.22 + rnd() * 0.25,
              (rnd() - 0.5) * 0.45,
            );
          }
          slot.mesh.visible = true;
        }
      }

      for (let i = 0; i < POOL_SIZE; i++) {
        const s = pool[i];
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) {
          s.active = false;
          s.mesh.visible = false;
          continue;
        }
        const t = s.age / s.life;
        if (s.mesh.material === mistMat) {
          s.mesh.position.addScaledVector(s.vel, dt);
          const sc = 0.8 + t * 2.4;
          s.mesh.scale.set(sc, sc, sc);
        } else if (s.mesh.material === waterMat) {
          s.vel.y -= 3.2 * dt;
          s.mesh.position.addScaledVector(s.vel, dt);
          const sc = 0.75 * (1 - t * 0.45);
          s.mesh.scale.set(sc, sc, sc);
        } else {
          s.vel.y -= 1.8 * dt;
          s.mesh.position.addScaledVector(s.vel, dt);
          s.mesh.rotation.x += dt * 7;
          s.mesh.rotation.z += dt * 5;
          s.mesh.scale.set(1.15, 0.35, 0.75);
        }
      }
    },
  };
}

// ============================================================================
// UPGRADE #10: FPO PACKHOUSE CO-WORKER ("SUNITA") 3D ARTICULATED RIG
// ============================================================================
export interface FpoCoworkerRig {
  group: THREE.Group;
  getWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getStatusText: () => string;
  update: (ctx: {
    delta: number;
    elapsed: number;
    enabled: boolean;
    isPlaying: boolean;
    modelId: FarmModelId;
    batchCount: number;
  }) => void;
}

interface CoworkerStop {
  label: string;
  shortStatus: string;
  x: number;
  z: number;
  faceAngle: number;
  durationSec: number;
  carryCrate: boolean;
  hasClipboard: boolean;
}

// 6-station collision-free interior workflow inside the Mega 26m × 20m FPO Complex
const SUNITA_STOPS: CoworkerStop[] = [
  {
    label: 'Grading & Wash Line',
    shortStatus: 'Grading & washing crates on FPO conveyor',
    x: WH_WORLD_X + 5.2,
    z: WH_WORLD_Z + 0.6,
    faceAngle: Math.PI,
    durationSec: 4.5,
    carryCrate: false,
    hasClipboard: true,
  },
  {
    label: 'Weighbridge Scale',
    shortStatus: 'Weighing & labeling graded FPO lots',
    x: WH_WORLD_X + 2.4,
    z: WH_WORLD_Z + 6.2,
    faceAngle: -0.4,
    durationSec: 3.6,
    carryCrate: true,
    hasClipboard: false,
  },
  {
    label: 'Cold Partition Entry',
    shortStatus: 'Moving chilled crates through cold-room door',
    x: WH_INTERNAL_DOOR_WORLD_X + 1.5,
    z: WH_INTERNAL_DOOR_WORLD_Z,
    faceAngle: -Math.PI / 2,
    durationSec: 0.7,
    carryCrate: true,
    hasClipboard: false,
  },
  {
    label: 'Cold-Room Pallet Rack',
    shortStatus: 'Stacking crates inside FPO cold chamber',
    x: WH_STORAGE_DROP_X + 1.35,
    z: WH_STORAGE_DROP_Z + 1.5,
    faceAngle: -Math.PI / 2,
    durationSec: 4.2,
    carryCrate: true,
    hasClipboard: false,
  },
  {
    label: 'Return to Packhouse',
    shortStatus: 'Exiting cold chamber back to grading bay',
    x: WH_INTERNAL_DOOR_WORLD_X + 1.8,
    z: WH_INTERNAL_DOOR_WORLD_Z,
    faceAngle: Math.PI / 2,
    durationSec: 0.5,
    carryCrate: false,
    hasClipboard: false,
  },
  {
    label: 'FPO SCADA Board',
    shortStatus: 'Logging 1Hz FPO SCADA cold-chain telemetry',
    x: WH_WORLD_X + 6.0,
    z: WH_WORLD_Z - 6.6,
    faceAngle: Math.PI,
    durationSec: 3.8,
    carryCrate: false,
    hasClipboard: true,
  },
];

export function buildFpoCoworker3D(params: {
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): FpoCoworkerRig {
  const { anisotropy, disposables } = params;
  const root = new THREE.Group();

  const actor = new THREE.Group();
  actor.position.set(SUNITA_STOPS[0].x, WH_FLOOR_WORLD_Y, SUNITA_STOPS[0].z);
  actor.scale.setScalar(0.84);
  root.add(actor);

  // Materials (distinct FPO cold-chain uniform: insulated cobalt jacket + thermal collar + white sanitary cap)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb97b56, roughness: 0.76, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85, metalness: 0.02 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62, metalness: 0.06 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x94a3b8,
    emissiveIntensity: 0.16,
    roughness: 0.3,
    metalness: 0.35,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.86, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.58, metalness: 0.08 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.74, metalness: 0.02 });
  const clipMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.35 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82, metalness: 0.0 });

  // Soft ground shadow
  const shadowGeo = new THREE.CircleGeometry(0.3, 16);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.01;
  actor.add(shadowDisc);

  // Articulated legs
  const thighGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.35, 9);
  const shinGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.33, 9);
  const bootGeo = new THREE.BoxGeometry(0.1, 0.085, 0.2);

  const makeLeg = (sx: number) => {
    const hip = new THREE.Group();
    hip.position.set(sx, 0.76, 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.175;
    thigh.castShadow = true;
    const knee = new THREE.Group();
    knee.position.y = -0.35;
    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.position.y = -0.165;
    shin.castShadow = true;
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.35, 0.045);
    boot.castShadow = true;
    knee.add(shin, boot);
    hip.add(thigh, knee);
    actor.add(hip);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-0.1);
  const rightLeg = makeLeg(0.1);

  // Insulated FPO cold-chain torso
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.78;
  actor.add(torsoPivot);

  const pelvisGeo = new THREE.BoxGeometry(0.3, 0.13, 0.19);
  const chestGeo = new THREE.BoxGeometry(0.35, 0.44, 0.23);
  const collarGeo = new THREE.CylinderGeometry(0.095, 0.11, 0.075, 12);
  const bandGeo = new THREE.BoxGeometry(0.365, 0.032, 0.242);

  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  const chest = new THREE.Mesh(chestGeo, jacketMat);
  chest.position.y = 0.28;
  chest.castShadow = true;
  const collar = new THREE.Mesh(collarGeo, jacketMat);
  collar.position.y = 0.51;
  const band1 = new THREE.Mesh(bandGeo, stripeMat);
  band1.position.y = 0.17;
  const band2 = new THREE.Mesh(bandGeo, stripeMat);
  band2.position.y = 0.31;
  torsoPivot.add(pelvis, chest, collar, band1, band2);

  // Head + sanitary FPO hairnet cap + hair bun
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.55;
  torsoPivot.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.128, 14, 12);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.145;
  head.scale.set(0.92, 1.04, 0.96);
  head.castShadow = true;
  const capGeo = new THREE.SphereGeometry(0.134, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = 0.16;
  const visorGeo = new THREE.BoxGeometry(0.18, 0.014, 0.09);
  const visor = new THREE.Mesh(visorGeo, jacketMat);
  visor.position.set(0, 0.21, 0.115);
  const bunGeo = new THREE.SphereGeometry(0.056, 10, 8);
  const bun = new THREE.Mesh(bunGeo, hairMat);
  bun.position.set(0, 0.14, -0.125);
  const eyeGeo = new THREE.SphereGeometry(0.014, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, hairMat);
  eyeL.position.set(-0.04, 0.155, 0.11);
  const eyeR = new THREE.Mesh(eyeGeo, hairMat);
  eyeR.position.set(0.04, 0.155, 0.11);
  headPivot.add(head, cap, visor, bun, eyeL, eyeR);

  // Articulated arms
  const upperGeo = new THREE.CylinderGeometry(0.054, 0.046, 0.26, 8);
  const foreGeo = new THREE.CylinderGeometry(0.042, 0.036, 0.24, 8);
  const handGeo = new THREE.SphereGeometry(0.036, 8, 8);

  const makeArm = (sx: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx, 0.44, 0);
    const upper = new THREE.Mesh(upperGeo, jacketMat);
    upper.position.y = -0.13;
    upper.castShadow = true;
    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    const fore = new THREE.Mesh(foreGeo, jacketMat);
    fore.position.y = -0.12;
    fore.castShadow = true;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.25;
    elbow.add(fore, hand);
    shoulder.add(upper, elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow, hand };
  };
  const leftArm = makeArm(-0.22);
  const rightArm = makeArm(0.22);

  // Clipboard prop (left hand)
  const clipGroup = new THREE.Group();
  const clipBoardGeo = new THREE.BoxGeometry(0.16, 0.22, 0.016);
  const clipPaperGeo = new THREE.PlaneGeometry(0.13, 0.18);
  const cbMesh = new THREE.Mesh(clipBoardGeo, clipMat);
  const cpMesh = new THREE.Mesh(clipPaperGeo, paperMat);
  cpMesh.position.z = 0.01;
  clipGroup.add(cbMesh, cpMesh);
  clipGroup.position.set(0.02, -0.02, 0.08);
  clipGroup.rotation.x = -0.85;
  leftArm.hand.add(clipGroup);

  // Carried Crop-Specific Crate (in front of torso)
  const carriedCrate = createCropCrateVisual(disposables, 0.94);
  carriedCrate.group.position.set(0, 0.21, 0.31);
  torsoPivot.add(carriedCrate.group);

  // Floating overhead badge
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 288;
  badgeCanvas.height = 72;
  const bCtx = badgeCanvas.getContext('2d')!;
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  badgeTex.anisotropy = anisotropy;
  const badgeMat = new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false });
  const badgeSprite = new THREE.Sprite(badgeMat);
  badgeSprite.position.set(0, 1.94, 0);
  badgeSprite.scale.set(1.16, 0.29, 1);
  badgeSprite.renderOrder = 19;
  actor.add(badgeSprite);

  disposables.push(
    skinMat,
    hairMat,
    jacketMat,
    stripeMat,
    pantsMat,
    bootMat,
    capMat,
    clipMat,
    paperMat,
    shadowGeo,
    shadowMat,
    thighGeo,
    shinGeo,
    bootGeo,
    pelvisGeo,
    chestGeo,
    collarGeo,
    bandGeo,
    headGeo,
    capGeo,
    visorGeo,
    bunGeo,
    eyeGeo,
    upperGeo,
    foreGeo,
    handGeo,
    clipBoardGeo,
    clipPaperGeo,
    badgeTex,
    badgeMat,
  );

  let stopIdx = 0;
  let state: 'walking' | 'working' = 'working';
  let workElapsed = 0;
  let facingAngle = SUNITA_STOPS[0].faceAngle;
  let walkCycle = 0;
  let lastBadgeKey = '';
  let currentStatusText = SUNITA_STOPS[0].shortStatus;

  const drawBadge = (label: string, pct: number, walking: boolean) => {
    const rp = Math.round(pct * 10) * 10;
    const key = `${label}|${walking ? 'W' : rp}`;
    if (key === lastBadgeKey) return;
    lastBadgeKey = key;

    bCtx.clearRect(0, 0, 288, 72);
    bCtx.fillStyle = 'rgba(12, 23, 42, 0.88)';
    bCtx.strokeStyle = '#38bdf8';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.roundRect(4, 4, 280, 64, 12);
    bCtx.fill();
    bCtx.stroke();

    bCtx.font = 'bold 15px sans-serif';
    bCtx.fillStyle = '#38bdf8';
    bCtx.fillText('SUNITA · FPO OPERATOR', 16, 26);

    bCtx.font = 'bold 16px monospace';
    bCtx.fillStyle = '#f8fafc';
    bCtx.fillText(walking ? `→ ${label.toUpperCase()}` : `${label.toUpperCase()} ${rp}%`, 16, 50);

    if (!walking) {
      bCtx.fillStyle = 'rgba(255,255,255,0.16)';
      bCtx.fillRect(16, 57, 256, 5);
      bCtx.fillStyle = '#38bdf8';
      bCtx.fillRect(16, 57, 256 * THREE.MathUtils.clamp(pct, 0, 1), 5);
    }
    badgeTex.needsUpdate = true;
  };

  return {
    group: root,
    getWorldPosition: (out: THREE.Vector3) => out.copy(actor.position),
    getStatusText: () => currentStatusText,
    update: (ctx) => {
      root.visible = ctx.enabled;
      if (!ctx.enabled) return;

      const dt = Math.min(0.05, Math.max(0.001, ctx.delta));
      carriedCrate.setCropModel(ctx.modelId);
      const stop = SUNITA_STOPS[stopIdx];
      currentStatusText = stop.shortStatus;

      let isMoving = false;
      let pct = 0;

      if (state === 'walking') {
        const dx = stop.x - actor.position.x;
        const dz = stop.z - actor.position.z;
        const dist = Math.hypot(dx, dz);
        const speed = ctx.isPlaying ? 1.75 : 0.75;
        if (dist < 0.16) {
          state = 'working';
          workElapsed = 0;
        } else {
          const step = Math.min(dist, speed * dt);
          actor.position.x += (dx / dist) * step;
          actor.position.z += (dz / dist) * step;
          const desired = Math.atan2(dx, dz);
          let diff = desired - facingAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          facingAngle += diff * Math.min(1, dt * 7);
          isMoving = true;
        }
      } else {
        let diff = stop.faceAngle - facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facingAngle += diff * Math.min(1, dt * 6);
        if (ctx.isPlaying) {
          workElapsed += dt;
        }
        pct = THREE.MathUtils.clamp(workElapsed / stop.durationSec, 0, 1);
        if (pct >= 1) {
          stopIdx = (stopIdx + 1) % SUNITA_STOPS.length;
          state = 'walking';
          workElapsed = 0;
        }
      }

      actor.position.y = WH_FLOOR_WORLD_Y;
      actor.rotation.y = facingAngle;

      // Tool / crate visibility
      const holdingCrate =
        (stop.carryCrate && (state === 'walking' || (stopIdx !== 3 || pct < 0.8))) ||
        (stopIdx === 2 && state === 'walking');
      carriedCrate.group.visible = holdingCrate;
      carriedCrate.setLoaded(ctx.batchCount > 0 || stopIdx <= 3);
      clipGroup.visible = !holdingCrate && stop.hasClipboard && state === 'working';

      if (isMoving) {
        walkCycle += dt * 9.8;
        const swing = Math.sin(walkCycle) * 0.52;
        leftLeg.hip.rotation.x = swing;
        rightLeg.hip.rotation.x = -swing;
        leftLeg.knee.rotation.x = Math.max(0, -swing * 0.62);
        rightLeg.knee.rotation.x = Math.max(0, swing * 0.62);
        torsoPivot.position.y = 0.78 + Math.abs(Math.sin(walkCycle)) * 0.028;
        torsoPivot.rotation.x = 0.06;
        headPivot.rotation.y = Math.sin(walkCycle * 0.5) * 0.06;

        if (holdingCrate) {
          leftArm.shoulder.rotation.x = -0.9;
          rightArm.shoulder.rotation.x = -0.9;
          leftArm.elbow.rotation.x = -0.45;
          rightArm.elbow.rotation.x = -0.45;
        } else {
          leftArm.shoulder.rotation.x = -swing * 0.6;
          rightArm.shoulder.rotation.x = swing * 0.6;
          leftArm.elbow.rotation.x = -0.22;
          rightArm.elbow.rotation.x = -0.22;
        }
      } else {
        leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, 0, 8, dt);
        rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, 0, 8, dt);
        leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, 0, 8, dt);
        rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, 0, 8, dt);
        torsoPivot.position.y = 0.78 + Math.sin(ctx.elapsed * 2.2) * 0.012;
        torsoPivot.rotation.x = 0.1;
        headPivot.rotation.y = Math.sin(ctx.elapsed * 1.9) * 0.16;

        if (holdingCrate) {
          leftArm.shoulder.rotation.x = -0.92;
          rightArm.shoulder.rotation.x = -0.92;
          leftArm.elbow.rotation.x = -0.4;
          rightArm.elbow.rotation.x = -0.4;
        } else if (clipGroup.visible) {
          leftArm.shoulder.rotation.x = -0.82;
          leftArm.elbow.rotation.x = -0.66;
          rightArm.shoulder.rotation.x = -0.76 + Math.sin(ctx.elapsed * 4.2) * 0.08;
          rightArm.elbow.rotation.x = -0.62;
        } else {
          leftArm.shoulder.rotation.x = -0.5 + Math.sin(ctx.elapsed * 3.0) * 0.12;
          rightArm.shoulder.rotation.x = -0.5 - Math.sin(ctx.elapsed * 3.0) * 0.12;
          leftArm.elbow.rotation.x = -0.35;
          rightArm.elbow.rotation.x = -0.35;
        }
      }

      drawBadge(stop.label, pct, state === 'walking');
    },
  };
}

// Keep scratch vectors referenced cleanly
void _tmpVecA;
void _tmpVecB;
