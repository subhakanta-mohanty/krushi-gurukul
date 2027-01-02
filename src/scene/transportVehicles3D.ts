import * as THREE from 'three';
import { FarmModelId } from '../types/classroom';
import { CROP_COLD_CHAIN_PROFILES, WarehouseState } from '../simulation/postHarvestPhysics';
import {
  FARM_ROAD_CONTROL_POINTS,
  ROAD_VALLEY_Y,
  WH_BAY1_WORLD_X,
  WH_BAY2_WORLD_X,
  WH_COLD_DOOR_WORLD_X,
  WH_COLD_DOOR_WORLD_Z,
  WH_FLOOR_WORLD_Y,
  WH_INTERNAL_DOOR_WORLD_X,
  WH_INTERNAL_DOOR_WORLD_Z,
  WH_RAMP_FOOT_WORLD_Z,
  WH_WORLD_X,
  WH_WORLD_Z,
} from './farmRoadPath';
import { createCropCrateVisual, CropCrateVisual } from './caretakerEnhancements3D';

export type TransportVehicleId = 'forklift' | 'farm-shuttle' | 'reefer';

export interface FleetTelemetrySnapshot {
  autoFleet: boolean;
  forkliftStatus: string;
  forkliftPalletsMoved: number;
  shuttleStatus: string;
  shuttleTrips: number;
  reeferStatus: string;
  reeferDispatches: number;
}

export interface TransportFleetRig {
  group: THREE.Group;
  update: (params: {
    delta: number;
    elapsed: number;
    isPlaying: boolean;
    isDay: boolean;
    modelId: FarmModelId;
    warehouseState: WarehouseState;
  }) => void;
  getActorPositions: () => THREE.Vector3[];
  getVehiclePosition: (id: TransportVehicleId, out: THREE.Vector3) => THREE.Vector3;
  getVehicleFacing: (id: TransportVehicleId) => number;
  dispatchFarmShuttle: () => void;
  dispatchReeferTruck: () => void;
  setAutoFleet: (enabled: boolean) => void;
  getAutoFleet: () => boolean;
  getTelemetry: () => FleetTelemetrySnapshot;
}

// Reusable scratch math objects (zero GC per frame)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _tan = new THREE.Vector3();

function shortestAngleDiff(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ============================================================================
// PROCEDURAL PBR LIVERY & GRAPHICS TEXTURES
// ============================================================================

function createShuttleLiveryTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#0f3d2e');
  grad.addColorStop(0.55, '#13533d');
  grad.addColorStop(1, '#0b2d22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  // Diagonal metallic accent ribbons
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.moveTo(0, 146);
  ctx.lineTo(512, 118);
  ctx.lineTo(512, 134);
  ctx.lineTo(0, 162);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 174, 512, 10);

  // EV badge emblem
  ctx.fillStyle = '#ecfdf5';
  ctx.beginPath();
  ctx.arc(54, 72, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#059669';
  ctx.beginPath();
  ctx.moveTo(58, 48);
  ctx.lineTo(42, 74);
  ctx.lineTo(54, 74);
  ctx.lineTo(48, 96);
  ctx.lineTo(68, 68);
  ctx.lineTo(55, 68);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('KRUSHI GURUKUL', 102, 68);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('ELECTRIC FARM-TO-FPO SHUTTLE', 102, 98);
  ctx.fillStyle = '#d1fae5';
  ctx.font = '13px monospace';
  ctx.fillText('ZERO-EMISSION HARVEST LOGISTICS · 1.5T EV', 102, 124);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createReeferSideTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Gloss insulated pearl-white thermo panel
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#f8fafc');
  bg.addColorStop(0.7, '#eef2f6');
  bg.addColorStop(1, '#dce3ea');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle vertical aluminum insulated panel seams
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.18)';
  ctx.lineWidth = 2;
  for (let x = 128; x < 1024; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Sweeping deep teal-emerald cold-chain swoop
  ctx.fillStyle = '#0f4c3a';
  ctx.beginPath();
  ctx.moveTo(0, 340);
  ctx.bezierCurveTo(280, 265, 620, 405, 1024, 310);
  ctx.lineTo(1024, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  // Crisp cyan cold-chain stripe
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 336);
  ctx.bezierCurveTo(280, 260, 620, 400, 1024, 304);
  ctx.stroke();

  // Snowflake + leaf cold-chain emblem
  ctx.save();
  ctx.translate(128, 175);
  ctx.fillStyle = '#0f4c3a';
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 5;
  for (let a = 0; a < 6; a++) {
    const rad = (a * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(rad) * 44, Math.sin(rad) * 44);
    ctx.stroke();
  }
  ctx.restore();

  // Typography
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('KRUSHI FPO COLD-CHAIN', 230, 162);

  ctx.fillStyle = '#0369a1';
  ctx.font = 'bold 30px monospace';
  ctx.fillText('REFRIGERATED PRODUCE EXPRESS · 1°C – 12°C', 234, 214);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('ISO 22000 · TELEMETRY MONITORED · FARM TO MANDI', 234, 256);

  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('DIRECT FARMER PRODUCER ORGANIZATION FLEET', 48, 444);

  // DOT reflective side strip along lower edge
  for (let x = 24; x < 1000; x += 64) {
    ctx.fillStyle = (x / 64) % 2 === 0 ? '#ef4444' : '#f8fafc';
    ctx.fillRect(x, 480, 52, 16);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createForkliftSideTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 128);

  // Charcoal lower band + hazard chevrons
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 82, 256, 46);
  ctx.fillStyle = '#facc15';
  for (let x = -20; x < 276; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.lineTo(x + 14, 128);
    ctx.lineTo(x + 28, 96);
    ctx.lineTo(x + 14, 96);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('KRUSHI 2.5T', 18, 42);
  ctx.fillStyle = '#064e3b';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('ELECTRIC COLD-LIFT EV', 18, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createLicensePlateTexture(
  plateText: string,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  // Green Indian EV commercial plate with yellow/white lettering
  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 128, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createLightConeTexture(
  colorRgb: string,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 256, 0, 0);
  grad.addColorStop(0.0, `rgba(${colorRgb}, 0.52)`);
  grad.addColorStop(0.45, `rgba(${colorRgb}, 0.18)`);
  grad.addColorStop(1.0, `rgba(${colorRgb}, 0.0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(46, 256);
  ctx.lineTo(82, 256);
  ctx.lineTo(126, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createBlueSpotTexture(disposables: Array<{ dispose: () => void }>): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  g.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
  g.addColorStop(0.5, 'rgba(14, 165, 233, 0.32)');
  g.addColorStop(1, 'rgba(14, 165, 233, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

// ============================================================================
// SHARED HIGH-GRAPHICS SUB-ASSEMBLY BUILDERS
// ============================================================================

interface DetailedWheelResources {
  tireMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  hubMat: THREE.MeshStandardMaterial;
  lugMat: THREE.MeshStandardMaterial;
}

function buildDetailedWheel(
  radius: number,
  width: number,
  res: DetailedWheelResources,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const wheel = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, res.tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  // Sculpted tire tread ribs (10 radial lugs so wheel spin is unmistakably visible)
  const treadGeo = new THREE.BoxGeometry(width * 0.86, 0.024, radius * 0.14);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const lug = new THREE.Mesh(treadGeo, res.tireMat);
    lug.position.set(0, Math.cos(a) * (radius - 0.002), Math.sin(a) * (radius - 0.002));
    lug.rotation.x = -a;
    wheel.add(lug);
  }

  // Deep-dish alloy rim
  const rimGeo = new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, width + 0.014, 14);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, res.rimMat);
  wheel.add(rim);

  // 5-spoke center star + hub cap
  const spokeGeo = new THREE.BoxGeometry(width + 0.026, radius * 0.92, radius * 0.12);
  for (let s = 0; s < 3; s++) {
    const sp = new THREE.Mesh(spokeGeo, res.lugMat);
    sp.rotation.x = (s * Math.PI) / 3;
    wheel.add(sp);
  }

  const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.04, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, res.hubMat);
  wheel.add(hub);

  disposables.push(tireGeo, treadGeo, rimGeo, spokeGeo, hubGeo);
  return wheel;
}

function buildSeatedDriver(
  shirtHex: number,
  helmetHex: number | null,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const driver = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68652, roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.76 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });

  const torsoGeo = new THREE.BoxGeometry(0.32, 0.38, 0.2);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.set(0, 0.32, 0);

  const vestGeo = new THREE.BoxGeometry(0.34, 0.26, 0.22);
  const vest = new THREE.Mesh(vestGeo, vestMat);
  vest.position.set(0, 0.3, 0);

  const headGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 0.62, 0.02);

  const thighGeo = new THREE.BoxGeometry(0.13, 0.12, 0.28);
  const legL = new THREE.Mesh(thighGeo, pantsMat);
  legL.position.set(-0.09, 0.1, 0.12);
  const legR = new THREE.Mesh(thighGeo, pantsMat);
  legR.position.set(0.09, 0.1, 0.12);

  const armGeo = new THREE.CylinderGeometry(0.042, 0.038, 0.3, 8);
  armGeo.rotateX(Math.PI * 0.36);
  const armL = new THREE.Mesh(armGeo, shirtMat);
  armL.position.set(-0.18, 0.35, 0.16);
  const armR = new THREE.Mesh(armGeo, shirtMat);
  armR.position.set(0.18, 0.35, 0.16);

  driver.add(torso, vest, head, legL, legR, armL, armR);

  if (helmetHex !== null) {
    const helmMat = new THREE.MeshPhysicalMaterial({
      color: helmetHex,
      roughness: 0.26,
      clearcoat: 0.85,
    });
    const helmGeo = new THREE.SphereGeometry(0.125, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const helm = new THREE.Mesh(helmGeo, helmMat);
    helm.position.set(0, 0.64, 0.02);
    const brimGeo = new THREE.BoxGeometry(0.24, 0.02, 0.12);
    const brim = new THREE.Mesh(brimGeo, helmMat);
    brim.position.set(0, 0.66, 0.11);
    driver.add(helm, brim);
    disposables.push(helmMat, helmGeo, brimGeo);
  } else {
    const hairGeo = new THREE.SphereGeometry(0.114, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.set(0, 0.64, 0.01);
    driver.add(hair);
    disposables.push(hairGeo);
  }

  disposables.push(skinMat, shirtMat, vestMat, pantsMat, hairMat, torsoGeo, vestGeo, headGeo, thighGeo, armGeo);
  return driver;
}

// ============================================================================
// MAIN HIGH-GRAPHICS FLEET BUILDER
// ============================================================================

export function buildTransportFleet3D(params: {
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
  isSoftwareGl?: boolean;
}): TransportFleetRig {
  const { anisotropy, disposables, isSoftwareGl = false } = params;
  const group = new THREE.Group();
  group.name = 'KrushiTransportFleet';

  // Shared high-graphics PBR materials
  const wheelRes: DetailedWheelResources = {
    tireMat: new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.88, metalness: 0.06 }),
    rimMat: new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.22, metalness: 0.88 }),
    hubMat: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.72 }),
    lugMat: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 }),
  };

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.44,
    metalness: 0.68,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x262f3b,
    roughness: 0.62,
    metalness: 0.52,
  });
  const brushedAluMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.32,
    metalness: 0.78,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f2537,
    roughness: 0.08,
    metalness: 0.22,
    transparent: true,
    opacity: 0.68,
    clearcoat: isSoftwareGl ? 0 : 1.0,
    clearcoatRoughness: 0.06,
  });
  const woodPalletMat = new THREE.MeshStandardMaterial({
    color: 0xa67c52,
    roughness: 0.86,
    metalness: 0.04,
  });

  // Procedural livery & glow textures
  const shuttleLiveryTex = createShuttleLiveryTexture(anisotropy, disposables);
  const reeferSideTex = createReeferSideTexture(anisotropy, disposables);
  const forkliftSideTex = createForkliftSideTexture(anisotropy, disposables);
  const shuttlePlateTex = createLicensePlateTexture('MH-12 KG 4020', anisotropy, disposables);
  const reeferPlateTex = createLicensePlateTexture('MH-12 FPO 9088', anisotropy, disposables);
  const headConeTex = createLightConeTexture('255, 244, 205', disposables);
  const blueSpotTex = createBlueSpotTexture(disposables);

  disposables.push(
    wheelRes.tireMat,
    wheelRes.rimMat,
    wheelRes.hubMat,
    wheelRes.lugMat,
    chromeMat,
    darkSteelMat,
    chassisMat,
    brushedAluMat,
    glassMat,
    woodPalletMat,
  );

  // ==========================================================================
  // 0. PAVED SOUTHERN FPO MANDI DISPATCH LOOP APRON (FOR REEFER TRUCK)
  // ==========================================================================
  const reeferLoopPts: THREE.Vector3[] = [
    new THREE.Vector3(WH_BAY2_WORLD_X, ROAD_VALLEY_Y, 50.2),
    new THREE.Vector3(-19.2, ROAD_VALLEY_Y, 54.4),
    new THREE.Vector3(-27.5, ROAD_VALLEY_Y, 59.2),
    new THREE.Vector3(-43.0, ROAD_VALLEY_Y, 60.2),
    new THREE.Vector3(-54.8, ROAD_VALLEY_Y, 56.4),
    new THREE.Vector3(-57.6, ROAD_VALLEY_Y, 48.6),
    new THREE.Vector3(-51.8, ROAD_VALLEY_Y, 44.4),
    new THREE.Vector3(-42.0, ROAD_VALLEY_Y, 48.8),
    new THREE.Vector3(-30.5, ROAD_VALLEY_Y, 50.4),
    new THREE.Vector3(WH_BAY2_WORLD_X, ROAD_VALLEY_Y, 50.2),
  ];
  const reeferLoopCurve = new THREE.CatmullRomCurve3(reeferLoopPts, true, 'catmullrom', 0.45);
  {
    const segs = 72;
    const hw = 2.05;
    const pos: number[] = [];
    const nrm: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const p = reeferLoopCurve.getPoint(u);
      const t = reeferLoopCurve.getTangent(u).normalize();
      const rx = -t.z;
      const rz = t.x;
      pos.push(p.x - rx * hw, ROAD_VALLEY_Y + 0.008, p.z - rz * hw);
      nrm.push(0, 1, 0);
      pos.push(p.x + rx * hw, ROAD_VALLEY_Y + 0.008, p.z + rz * hw);
      nrm.push(0, 1, 0);
      if (i < segs) {
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const loopGeo = new THREE.BufferGeometry();
    loopGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    loopGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    loopGeo.setIndex(idx);
    const loopMat = new THREE.MeshStandardMaterial({
      color: 0x3b423f,
      roughness: 0.88,
      metalness: 0.05,
    });
    const loopMesh = new THREE.Mesh(loopGeo, loopMat);
    loopMesh.receiveShadow = true;
    group.add(loopMesh);
    disposables.push(loopGeo, loopMat);
  }

  // ==========================================================================
  // VEHICLE 1: HIGH-GRAPHICS ACTIVE INDOOR FPO ELECTRIC COUNTERBALANCE FORKLIFT
  // ==========================================================================
  const fkGroup = new THREE.Group();
  fkGroup.name = 'FpoIndoorElectricForklift';
  const fkPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    roughness: 0.24,
    metalness: 0.28,
    clearcoat: isSoftwareGl ? 0 : 0.9,
    clearcoatRoughness: 0.1,
  });
  const fkSidePanelMat = new THREE.MeshStandardMaterial({
    map: forkliftSideTex,
    roughness: 0.34,
    metalness: 0.2,
  });
  const fkHeadMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const fkTailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const fkBeaconMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const fkBlueSpotMat = new THREE.MeshBasicMaterial({
    map: blueSpotTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const fkDashMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Lower counterweight chassis + sculpted battery body
  const fkLowerGeo = new THREE.BoxGeometry(1.12, 0.42, 1.66);
  const fkLower = new THREE.Mesh(fkLowerGeo, chassisMat);
  fkLower.position.set(0, 0.4, -0.14);
  fkLower.castShadow = true;

  const fkBodyGeo = new THREE.BoxGeometry(1.1, 0.46, 1.44);
  const fkBody = new THREE.Mesh(fkBodyGeo, [
    fkSidePanelMat,
    fkSidePanelMat,
    fkPaintMat,
    fkPaintMat,
    fkPaintMat,
    fkPaintMat,
  ]);
  fkBody.position.set(0, 0.76, -0.18);
  fkBody.castShadow = true;

  // Rounded rear cast-iron counterweight bumper
  const fkCounterGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.68, 16, 1, false, Math.PI * 0.5, Math.PI);
  const fkCounter = new THREE.Mesh(fkCounterGeo, darkSteelMat);
  fkCounter.position.set(0, 0.66, -0.84);
  fkCounter.castShadow = true;

  // Operator seat & backrest
  const fkSeatGeo = new THREE.BoxGeometry(0.46, 0.1, 0.44);
  const fkSeat = new THREE.Mesh(fkSeatGeo, darkSteelMat);
  fkSeat.position.set(0, 1.05, -0.26);
  const fkBackGeo = new THREE.BoxGeometry(0.44, 0.42, 0.08);
  const fkBack = new THREE.Mesh(fkBackGeo, darkSteelMat);
  fkBack.position.set(0, 1.28, -0.46);

  // Steering column + wheel + LED dash screen
  const fkColGeo = new THREE.CylinderGeometry(0.038, 0.048, 0.52, 8);
  const fkCol = new THREE.Mesh(fkColGeo, darkSteelMat);
  fkCol.position.set(0, 1.18, 0.28);
  fkCol.rotation.x = -0.35;
  const fkSteerGeo = new THREE.TorusGeometry(0.14, 0.02, 8, 14);
  const fkSteer = new THREE.Mesh(fkSteerGeo, darkSteelMat);
  fkSteer.position.set(0, 1.4, 0.18);
  fkSteer.rotation.x = 1.1;
  const fkDashGeo = new THREE.PlaneGeometry(0.24, 0.1);
  const fkDash = new THREE.Mesh(fkDashGeo, fkDashMat);
  fkDash.position.set(0, 1.26, 0.23);
  fkDash.rotation.x = -0.45;

  // Seated FPO Forklift Operator
  const fkDriver = buildSeatedDriver(0x0f766e, 0xfacc15, disposables);
  fkDriver.position.set(0, 1.02, -0.24);

  // 4-Post Tubular ROPS Overhead Safety Cage + Roof Grate
  const fkPostGeo = new THREE.CylinderGeometry(0.032, 0.036, 1.24, 8);
  for (const [px, pz, tilt] of [
    [-0.49, -0.76, 0.08],
    [0.49, -0.76, 0.08],
    [-0.49, 0.36, -0.14],
    [0.49, 0.36, -0.14],
  ] as const) {
    const post = new THREE.Mesh(fkPostGeo, darkSteelMat);
    post.position.set(px, 1.54, pz);
    post.rotation.x = tilt;
    post.castShadow = true;
    fkGroup.add(post);
  }
  const fkRoofFrameGeo = new THREE.BoxGeometry(1.06, 0.06, 1.18);
  const fkRoofFrame = new THREE.Mesh(fkRoofFrameGeo, darkSteelMat);
  fkRoofFrame.position.set(0, 2.15, -0.2);
  fkRoofFrame.castShadow = true;

  // Roof amber strobe beacon + housing
  const fkBeaconBaseGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.05, 10);
  const fkBeaconBase = new THREE.Mesh(fkBeaconBaseGeo, darkSteelMat);
  fkBeaconBase.position.set(0, 2.2, -0.62);
  const fkBeaconGeo = new THREE.CylinderGeometry(0.055, 0.06, 0.11, 10);
  const fkBeacon = new THREE.Mesh(fkBeaconGeo, fkBeaconMat);
  fkBeacon.position.set(0, 2.27, -0.62);

  // Twin front LED work lamps + rear ruby tail lamps + floor blue safety spot
  const fkLampGeo = new THREE.BoxGeometry(0.14, 0.09, 0.06);
  const fkLampL = new THREE.Mesh(fkLampGeo, fkHeadMat);
  fkLampL.position.set(-0.48, 1.78, 0.41);
  const fkLampR = new THREE.Mesh(fkLampGeo, fkHeadMat);
  fkLampR.position.set(0.48, 1.78, 0.41);
  const fkTailL = new THREE.Mesh(fkLampGeo, fkTailMat);
  fkTailL.position.set(-0.38, 0.94, -0.95);
  const fkTailR = new THREE.Mesh(fkLampGeo, fkTailMat);
  fkTailR.position.set(0.38, 0.94, -0.95);

  const fkBlueSpotGeo = new THREE.PlaneGeometry(1.15, 1.15);
  const fkBlueSpot = new THREE.Mesh(fkBlueSpotGeo, fkBlueSpotMat);
  fkBlueSpot.rotation.x = -Math.PI / 2;
  fkBlueSpot.position.set(0, 0.015, 2.55);

  // 4 Articulated Forklift Wheels (Front larger drive wheels, Rear steerable wheels!)
  const fkFrontL = buildDetailedWheel(0.3, 0.22, wheelRes, disposables);
  fkFrontL.position.set(-0.62, 0.3, 0.42);
  const fkFrontR = buildDetailedWheel(0.3, 0.22, wheelRes, disposables);
  fkFrontR.position.set(0.62, 0.3, 0.42);

  const fkRearPivotL = new THREE.Group();
  fkRearPivotL.position.set(-0.56, 0.24, -0.68);
  const fkRearL = buildDetailedWheel(0.24, 0.18, wheelRes, disposables);
  fkRearPivotL.add(fkRearL);

  const fkRearPivotR = new THREE.Group();
  fkRearPivotR.position.set(0.56, 0.24, -0.68);
  const fkRearR = buildDetailedWheel(0.24, 0.18, wheelRes, disposables);
  fkRearPivotR.add(fkRearR);

  // Dual-Stage Hydraulic Lift Mast (outer rails + inner telescoping carriage + chrome piston)
  const fkOuterMastGeo = new THREE.BoxGeometry(0.11, 2.35, 0.14);
  const fkOuterMastL = new THREE.Mesh(fkOuterMastGeo, darkSteelMat);
  fkOuterMastL.position.set(-0.34, 1.24, 0.72);
  const fkOuterMastR = new THREE.Mesh(fkOuterMastGeo, darkSteelMat);
  fkOuterMastR.position.set(0.34, 1.24, 0.72);
  const fkCrossBarGeo = new THREE.BoxGeometry(0.76, 0.09, 0.1);
  const fkCrossTop = new THREE.Mesh(fkCrossBarGeo, darkSteelMat);
  fkCrossTop.position.set(0, 2.36, 0.72);
  const fkCylOuterGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.85, 10);
  const fkCylOuter = new THREE.Mesh(fkCylOuterGeo, darkSteelMat);
  fkCylOuter.position.set(0, 1.05, 0.68);

  const fkPistonGeo = new THREE.CylinderGeometry(0.036, 0.036, 1.8, 10);
  const fkPiston = new THREE.Mesh(fkPistonGeo, chromeMat);
  fkPiston.position.set(0, 1.25, 0.68);

  // Animated Hydraulic Lift Carriage (Forks + Backrest + Pallet + 4 Crop-Specific Crates)
  const fkCarriage = new THREE.Group();
  fkCarriage.position.set(0, 0.18, 0.8);

  const fkBackrestGeo = new THREE.BoxGeometry(0.92, 0.64, 0.06);
  const fkBackrest = new THREE.Mesh(fkBackrestGeo, darkSteelMat);
  fkBackrest.position.set(0, 0.34, 0);

  const fkForkBladeGeo = new THREE.BoxGeometry(0.12, 0.048, 1.18);
  const fkForkBackGeo = new THREE.BoxGeometry(0.12, 0.42, 0.05);
  for (const fx of [-0.28, 0.28]) {
    const blade = new THREE.Mesh(fkForkBladeGeo, brushedAluMat);
    blade.position.set(fx, 0.024, 0.59);
    blade.castShadow = true;
    const upright = new THREE.Mesh(fkForkBackGeo, brushedAluMat);
    upright.position.set(fx, 0.21, 0.02);
    fkCarriage.add(blade, upright);
  }

  // Carried Wooden Euro-Pallet + 4 Crop-Specific Produce Crates
  const fkPalletGroup = new THREE.Group();
  fkPalletGroup.position.set(0, 0.05, 0.66);
  const fkPalletDeckGeo = new THREE.BoxGeometry(1.06, 0.1, 1.02);
  const fkPalletDeck = new THREE.Mesh(fkPalletDeckGeo, woodPalletMat);
  fkPalletDeck.position.y = 0.05;
  fkPalletDeck.castShadow = true;
  fkPalletGroup.add(fkPalletDeck);

  const fkCrates: CropCrateVisual[] = [];
  for (const [cx, cy, cz] of [
    [-0.25, 0.19, -0.22],
    [0.25, 0.19, -0.22],
    [-0.25, 0.19, 0.22],
    [0.25, 0.19, 0.22],
  ] as const) {
    const cv = createCropCrateVisual(disposables, 1.05);
    cv.group.position.set(cx, cy, cz);
    fkPalletGroup.add(cv.group);
    fkCrates.push(cv);
  }
  fkCarriage.add(fkBackrest, fkPalletGroup);

  fkGroup.add(
    fkLower,
    fkBody,
    fkCounter,
    fkSeat,
    fkBack,
    fkCol,
    fkSteer,
    fkDash,
    fkDriver,
    fkRoofFrame,
    fkBeaconBase,
    fkBeacon,
    fkLampL,
    fkLampR,
    fkTailL,
    fkTailR,
    fkBlueSpot,
    fkFrontL,
    fkFrontR,
    fkRearPivotL,
    fkRearPivotR,
    fkOuterMastL,
    fkOuterMastR,
    fkCrossTop,
    fkCylOuter,
    fkPiston,
    fkCarriage,
  );
  fkGroup.position.set(WH_WORLD_X + 4.6, WH_FLOOR_WORLD_Y, WH_WORLD_Z + 1.8);
  group.add(fkGroup);

  disposables.push(
    fkPaintMat,
    fkSidePanelMat,
    fkHeadMat,
    fkTailMat,
    fkBeaconMat,
    fkBlueSpotMat,
    fkDashMat,
    fkLowerGeo,
    fkBodyGeo,
    fkCounterGeo,
    fkSeatGeo,
    fkBackGeo,
    fkColGeo,
    fkSteerGeo,
    fkDashGeo,
    fkPostGeo,
    fkRoofFrameGeo,
    fkBeaconBaseGeo,
    fkBeaconGeo,
    fkLampGeo,
    fkBlueSpotGeo,
    fkOuterMastGeo,
    fkCrossBarGeo,
    fkCylOuterGeo,
    fkPistonGeo,
    fkBackrestGeo,
    fkForkBladeGeo,
    fkForkBackGeo,
    fkPalletDeckGeo,
  );

  // ==========================================================================
  // VEHICLE 2: HIGH-GRAPHICS ELECTRIC FARM-TO-FPO CARGO SHUTTLE TRUCK
  // ==========================================================================
  const shuttleGroup = new THREE.Group();
  shuttleGroup.name = 'ElectricFarmToFpoShuttle';

  const shPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f5132,
    roughness: 0.2,
    metalness: 0.36,
    clearcoat: isSoftwareGl ? 0 : 0.94,
    clearcoatRoughness: 0.08,
  });
  const shLiveryMat = new THREE.MeshStandardMaterial({
    map: shuttleLiveryTex,
    roughness: 0.32,
    metalness: 0.18,
  });
  const shPlateMat = new THREE.MeshBasicMaterial({ map: shuttlePlateTex });
  const shHeadMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
  const shTailMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
  const shBeaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const shConeMat = new THREE.MeshBasicMaterial({
    map: headConeTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Heavy steel ladder frame + underbody EV battery pack
  const shFrameGeo = new THREE.BoxGeometry(1.46, 0.22, 3.76);
  const shFrame = new THREE.Mesh(shFrameGeo, chassisMat);
  shFrame.position.set(0, 0.48, 0.02);
  shFrame.castShadow = true;

  const shBattGeo = new THREE.BoxGeometry(1.18, 0.24, 1.38);
  const shBatt = new THREE.Mesh(shBattGeo, darkSteelMat);
  shBatt.position.set(0, 0.36, -0.05);

  // Sculpted Cab Lower Nose + Hood + Upper Greenhouse
  const shCabLowGeo = new THREE.BoxGeometry(1.62, 0.68, 1.34);
  const shCabLow = new THREE.Mesh(shCabLowGeo, shPaintMat);
  shCabLow.position.set(0, 0.92, 1.2);
  shCabLow.castShadow = true;

  const shHoodGeo = new THREE.BoxGeometry(1.56, 0.22, 0.56);
  const shHood = new THREE.Mesh(shHoodGeo, shPaintMat);
  shHood.position.set(0, 1.22, 1.56);
  shHood.rotation.x = 0.24;

  // Cab roof + corner pillars around transparent tinted glass
  const shCabRoofGeo = new THREE.BoxGeometry(1.56, 0.09, 1.06);
  const shCabRoof = new THREE.Mesh(shCabRoofGeo, shPaintMat);
  shCabRoof.position.set(0, 1.88, 0.98);
  shCabRoof.castShadow = true;

  const shCabBackGeo = new THREE.BoxGeometry(1.56, 0.68, 0.1);
  const shCabBack = new THREE.Mesh(shCabBackGeo, shPaintMat);
  shCabBack.position.set(0, 1.54, 0.54);

  const shPillarGeo = new THREE.BoxGeometry(0.08, 0.68, 0.08);
  for (const [px, pz, rx] of [
    [-0.73, 1.38, -0.26],
    [0.73, 1.38, -0.26],
    [-0.73, 0.56, 0],
    [0.73, 0.56, 0],
  ] as const) {
    const pil = new THREE.Mesh(shPillarGeo, shPaintMat);
    pil.position.set(px, 1.54, pz);
    pil.rotation.x = rx;
    shuttleGroup.add(pil);
  }

  // Raked tinted windshield + side door glass
  const shWindGeo = new THREE.BoxGeometry(1.42, 0.62, 0.04);
  const shWind = new THREE.Mesh(shWindGeo, glassMat);
  shWind.position.set(0, 1.56, 1.44);
  shWind.rotation.x = -0.28;

  const shSideGlassGeo = new THREE.BoxGeometry(0.04, 0.52, 0.72);
  const shGlassL = new THREE.Mesh(shSideGlassGeo, glassMat);
  shGlassL.position.set(-0.77, 1.55, 0.96);
  const shGlassR = new THREE.Mesh(shSideGlassGeo, glassMat);
  shGlassR.position.set(0.77, 1.55, 0.96);

  // Seated driver inside Shuttle cab
  const shDriver = buildSeatedDriver(0x1d4ed8, null, disposables);
  shDriver.position.set(-0.32, 0.96, 0.92);

  // Front chrome grille + rugged bumper + LED headlights + side mirrors + roof amber bar
  const shGrilleGeo = new THREE.BoxGeometry(1.12, 0.28, 0.06);
  const shGrille = new THREE.Mesh(shGrilleGeo, chromeMat);
  shGrille.position.set(0, 0.96, 1.87);

  const shBumpGeo = new THREE.BoxGeometry(1.72, 0.22, 0.16);
  const shBumpF = new THREE.Mesh(shBumpGeo, darkSteelMat);
  shBumpF.position.set(0, 0.62, 1.9);
  const shBumpR = new THREE.Mesh(shBumpGeo, darkSteelMat);
  shBumpR.position.set(0, 0.56, -1.9);

  const shLampGeo = new THREE.BoxGeometry(0.24, 0.12, 0.06);
  const shHeadL = new THREE.Mesh(shLampGeo, shHeadMat);
  shHeadL.position.set(-0.62, 0.96, 1.88);
  const shHeadR = new THREE.Mesh(shLampGeo, shHeadMat);
  shHeadR.position.set(0.62, 0.96, 1.88);
  const shTailL = new THREE.Mesh(shLampGeo, shTailMat);
  shTailL.position.set(-0.62, 0.72, -1.89);
  const shTailR = new THREE.Mesh(shLampGeo, shTailMat);
  shTailR.position.set(0.62, 0.72, -1.89);

  const shPlateGeo = new THREE.PlaneGeometry(0.42, 0.11);
  const shPlateF = new THREE.Mesh(shPlateGeo, shPlateMat);
  shPlateF.position.set(0, 0.63, 1.99);
  const shPlateR = new THREE.Mesh(shPlateGeo, shPlateMat);
  shPlateR.rotation.y = Math.PI;
  shPlateR.position.set(0, 0.57, -1.99);

  const shMirrorGeo = new THREE.BoxGeometry(0.14, 0.16, 0.06);
  const shMirL = new THREE.Mesh(shMirrorGeo, darkSteelMat);
  shMirL.position.set(-0.9, 1.4, 1.32);
  const shMirR = new THREE.Mesh(shMirrorGeo, darkSteelMat);
  shMirR.position.set(0.9, 1.4, 1.32);

  const shLightBarGeo = new THREE.BoxGeometry(0.58, 0.08, 0.16);
  const shLightBar = new THREE.Mesh(shLightBarGeo, shBeaconMat);
  shLightBar.position.set(0, 1.96, 1.08);

  // Volumetric headlight ground cones (dusk/night)
  const shConeGeo = new THREE.PlaneGeometry(1.4, 4.4);
  const shConeL = new THREE.Mesh(shConeGeo, shConeMat);
  shConeL.rotation.x = -Math.PI / 2;
  shConeL.position.set(-0.55, 0.03, 4.05);
  const shConeR = new THREE.Mesh(shConeGeo, shConeMat);
  shConeR.rotation.x = -Math.PI / 2;
  shConeR.position.set(0.55, 0.03, 4.05);

  // Rear Branded Cargo Bed + Canopy Frame + 6 Crop-Specific Harvest Crates
  const shBedFloorGeo = new THREE.BoxGeometry(1.66, 0.1, 2.28);
  const shBedFloor = new THREE.Mesh(shBedFloorGeo, brushedAluMat);
  shBedFloor.position.set(0, 0.68, -0.72);
  shBedFloor.castShadow = true;

  const shSideWallGeo = new THREE.BoxGeometry(0.06, 0.64, 2.26);
  const shWallL = new THREE.Mesh(shSideWallGeo, shLiveryMat);
  shWallL.position.set(-0.81, 1.02, -0.72);
  shWallL.castShadow = true;
  const shWallR = new THREE.Mesh(shSideWallGeo, shLiveryMat);
  shWallR.position.set(0.81, 1.02, -0.72);
  shWallR.castShadow = true;

  const shTailgateGeo = new THREE.BoxGeometry(1.64, 0.56, 0.06);
  const shTailgate = new THREE.Mesh(shTailgateGeo, shPaintMat);
  shTailgate.position.set(0, 0.98, -1.84);

  // Tubular aluminum canopy bows over cargo bed
  const shBowPostGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.62, 6);
  const shBowTopGeo = new THREE.BoxGeometry(1.62, 0.035, 0.035);
  for (const bz of [-1.72, -0.72, 0.28]) {
    const pL = new THREE.Mesh(shBowPostGeo, brushedAluMat);
    pL.position.set(-0.79, 1.62, bz);
    const pR = new THREE.Mesh(shBowPostGeo, brushedAluMat);
    pR.position.set(0.79, 1.62, bz);
    const top = new THREE.Mesh(shBowTopGeo, brushedAluMat);
    top.position.set(0, 1.93, bz);
    shuttleGroup.add(pL, pR, top);
  }
  const shCanopyTopGeo = new THREE.BoxGeometry(1.66, 0.04, 2.15);
  const shCanopyTopMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.56,
    metalness: 0.1,
  });
  const shCanopyTop = new THREE.Mesh(shCanopyTopGeo, shCanopyTopMat);
  shCanopyTop.position.set(0, 1.96, -0.72);
  shCanopyTop.castShadow = true;

  // 6 Crop-Specific Harvest Crates inside Shuttle Bed
  const shCargoGroup = new THREE.Group();
  const shCrates: CropCrateVisual[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const cv = createCropCrateVisual(disposables, 1.22);
      cv.group.position.set(col === 0 ? -0.38 : 0.38, 0.86, -1.42 + row * 0.68);
      shCargoGroup.add(cv.group);
      shCrates.push(cv);
    }
  }

  // 4 Detailed Alloy Wheels
  const shWheels: THREE.Group[] = [];
  for (const [wx, wz] of [
    [-0.84, 1.22],
    [0.84, 1.22],
    [-0.84, -1.16],
    [0.84, -1.16],
  ] as const) {
    const w = buildDetailedWheel(0.36, 0.22, wheelRes, disposables);
    w.position.set(wx, 0.36, wz);
    shuttleGroup.add(w);
    shWheels.push(w);
  }

  shuttleGroup.add(
    shFrame,
    shBatt,
    shCabLow,
    shHood,
    shCabRoof,
    shCabBack,
    shWind,
    shGlassL,
    shGlassR,
    shDriver,
    shGrille,
    shBumpF,
    shBumpR,
    shHeadL,
    shHeadR,
    shTailL,
    shTailR,
    shPlateF,
    shPlateR,
    shMirL,
    shMirR,
    shLightBar,
    shConeL,
    shConeR,
    shBedFloor,
    shWallL,
    shWallR,
    shTailgate,
    shCanopyTop,
    shCargoGroup,
  );
  group.add(shuttleGroup);

  disposables.push(
    shPaintMat,
    shLiveryMat,
    shPlateMat,
    shHeadMat,
    shTailMat,
    shBeaconMat,
    shConeMat,
    shCanopyTopMat,
    shFrameGeo,
    shBattGeo,
    shCabLowGeo,
    shHoodGeo,
    shCabRoofGeo,
    shCabBackGeo,
    shPillarGeo,
    shWindGeo,
    shSideGlassGeo,
    shGrilleGeo,
    shBumpGeo,
    shLampGeo,
    shPlateGeo,
    shMirrorGeo,
    shLightBarGeo,
    shConeGeo,
    shBedFloorGeo,
    shSideWallGeo,
    shTailgateGeo,
    shBowPostGeo,
    shBowTopGeo,
    shCanopyTopGeo,
  );

  // ==========================================================================
  // VEHICLE 3: HIGH-GRAPHICS FPO REFRIGERATED COLD-CHAIN REEFER TRUCK
  // ==========================================================================
  const rfGroup = new THREE.Group();
  rfGroup.name = 'FpoColdChainReeferTruck';

  const rfCabPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.18,
    metalness: 0.24,
    clearcoat: isSoftwareGl ? 0 : 0.96,
    clearcoatRoughness: 0.06,
  });
  const rfAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f5c46,
    roughness: 0.24,
    metalness: 0.34,
    clearcoat: isSoftwareGl ? 0 : 0.88,
    clearcoatRoughness: 0.1,
  });
  const rfBoxSideMat = new THREE.MeshStandardMaterial({
    map: reeferSideTex,
    roughness: 0.34,
    metalness: 0.14,
  });
  const rfBoxRoofMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.44,
    metalness: 0.26,
  });
  const rfInteriorMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.5,
    metalness: 0.15,
  });
  const rfPlateMat = new THREE.MeshBasicMaterial({ map: reeferPlateTex });
  const rfHeadMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
  const rfTailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const rfReverseMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const rfBeaconMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const rfMarkerMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const rfConeMat = new THREE.MeshBasicMaterial({
    map: headConeTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Heavy commercial steel chassis + dual side chrome fuel/battery tanks + mudflaps
  const rfChassisGeo = new THREE.BoxGeometry(1.98, 0.3, 6.25);
  const rfChassis = new THREE.Mesh(rfChassisGeo, chassisMat);
  rfChassis.position.set(0, 0.78, 0.42);
  rfChassis.castShadow = true;

  const rfTankGeo = new THREE.CylinderGeometry(0.24, 0.24, 1.15, 12);
  rfTankGeo.rotateX(Math.PI / 2);
  const rfTankL = new THREE.Mesh(rfTankGeo, brushedAluMat);
  rfTankL.position.set(-1.02, 0.68, 0.85);
  const rfTankR = new THREE.Mesh(rfTankGeo, brushedAluMat);
  rfTankR.position.set(1.02, 0.68, 0.85);

  // Insulated Cold-Chain Cargo Box (hollow rear opening so open swing doors reveal chilled crates!)
  const boxW = 2.26;
  const boxH = 2.38;
  const boxD = 4.46;
  const boxCenterZ = -0.68;
  const boxBaseY = 0.94;

  const rfWallSideGeo = new THREE.BoxGeometry(0.1, boxH, boxD);
  const rfBoxL = new THREE.Mesh(rfWallSideGeo, rfBoxSideMat);
  rfBoxL.position.set(-boxW / 2 + 0.05, boxBaseY + boxH / 2, boxCenterZ);
  rfBoxL.castShadow = true;
  rfBoxL.receiveShadow = true;
  const rfBoxR = new THREE.Mesh(rfWallSideGeo, rfBoxSideMat);
  rfBoxR.position.set(boxW / 2 - 0.05, boxBaseY + boxH / 2, boxCenterZ);
  rfBoxR.castShadow = true;
  rfBoxR.receiveShadow = true;

  const rfBoxFloorGeo = new THREE.BoxGeometry(boxW, 0.12, boxD);
  const rfBoxFloor = new THREE.Mesh(rfBoxFloorGeo, rfInteriorMat);
  rfBoxFloor.position.set(0, boxBaseY + 0.06, boxCenterZ);

  const rfBoxRoofGeo = new THREE.BoxGeometry(boxW + 0.04, 0.12, boxD + 0.04);
  const rfBoxRoof = new THREE.Mesh(rfBoxRoofGeo, rfBoxRoofMat);
  rfBoxRoof.position.set(0, boxBaseY + boxH - 0.04, boxCenterZ);
  rfBoxRoof.castShadow = true;

  const rfBoxFrontGeo = new THREE.BoxGeometry(boxW, boxH, 0.12);
  const rfBoxFront = new THREE.Mesh(rfBoxFrontGeo, rfCabPaintMat);
  rfBoxFront.position.set(0, boxBaseY + boxH / 2, boxCenterZ + boxD / 2 - 0.06);

  // Articulated Left & Right Rear Swing Doors (pivot at outer rear corners!)
  const rfDoorGeo = new THREE.BoxGeometry(boxW * 0.49, boxH - 0.16, 0.09);
  const rfDoorPivotL = new THREE.Group();
  rfDoorPivotL.position.set(-boxW / 2 + 0.04, boxBaseY + boxH / 2, boxCenterZ - boxD / 2);
  const rfDoorMeshL = new THREE.Mesh(rfDoorGeo, rfCabPaintMat);
  rfDoorMeshL.position.set(boxW * 0.245, 0, 0);
  const rfLockBarGeo = new THREE.CylinderGeometry(0.018, 0.018, boxH - 0.3, 6);
  const rfLockL = new THREE.Mesh(rfLockBarGeo, chromeMat);
  rfLockL.position.set(boxW * 0.38, 0, -0.06);
  rfDoorPivotL.add(rfDoorMeshL, rfLockL);

  const rfDoorPivotR = new THREE.Group();
  rfDoorPivotR.position.set(boxW / 2 - 0.04, boxBaseY + boxH / 2, boxCenterZ - boxD / 2);
  const rfDoorMeshR = new THREE.Mesh(rfDoorGeo, rfCabPaintMat);
  rfDoorMeshR.position.set(-boxW * 0.245, 0, 0);
  const rfLockR = new THREE.Mesh(rfLockBarGeo, chromeMat);
  rfLockR.position.set(-boxW * 0.38, 0, -0.06);
  rfDoorPivotR.add(rfDoorMeshR, rfLockR);

  // Chilled Crop-Specific Pallets Visible Inside Rear Reefer Cargo Bay!
  const rfCargoPallets = new THREE.Group();
  const rfCrates: CropCrateVisual[] = [];
  const rfPalGeo = new THREE.BoxGeometry(0.88, 0.09, 0.88);
  for (const [px, pz] of [
    [-0.48, boxCenterZ - 1.45],
    [0.48, boxCenterZ - 1.45],
    [-0.48, boxCenterZ - 0.35],
    [0.48, boxCenterZ - 0.35],
  ] as const) {
    const pal = new THREE.Mesh(rfPalGeo, woodPalletMat);
    pal.position.set(px, boxBaseY + 0.16, pz);
    rfCargoPallets.add(pal);
    const cv = createCropCrateVisual(disposables, 1.35);
    cv.group.position.set(px, boxBaseY + 0.34, pz);
    rfCargoPallets.add(cv.group);
    rfCrates.push(cv);
  }

  // Roof-Mounted Thermo-King Refrigeration Condenser Unit + Spinning Fan + Thermal Beacon
  const rfUnitGeo = new THREE.BoxGeometry(1.38, 0.52, 0.72);
  const rfUnit = new THREE.Mesh(rfUnitGeo, rfCabPaintMat);
  rfUnit.position.set(0, boxBaseY + boxH + 0.22, boxCenterZ + boxD / 2 - 0.12);
  rfUnit.castShadow = true;

  const rfUnitGrilleGeo = new THREE.BoxGeometry(0.82, 0.34, 0.05);
  const rfUnitGrille = new THREE.Mesh(rfUnitGrilleGeo, darkSteelMat);
  rfUnitGrille.position.set(0, boxBaseY + boxH + 0.22, boxCenterZ + boxD / 2 + 0.25);

  const rfCondFanHub = new THREE.Group();
  rfCondFanHub.position.set(0, boxBaseY + boxH + 0.22, boxCenterZ + boxD / 2 + 0.27);
  const rfFanBladeGeo = new THREE.BoxGeometry(0.32, 0.055, 0.015);
  for (let b = 0; b < 3; b++) {
    const bl = new THREE.Mesh(rfFanBladeGeo, brushedAluMat);
    bl.rotation.z = (b * Math.PI) / 3;
    rfCondFanHub.add(bl);
  }

  const rfBeaconGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const rfBeacon = new THREE.Mesh(rfBeaconGeo, rfBeaconMat);
  rfBeacon.position.set(0.56, boxBaseY + boxH + 0.42, boxCenterZ + boxD / 2 + 0.22);

  // Sculpted Aerodynamic Forward-Control Cab
  const rfCabLowerGeo = new THREE.BoxGeometry(2.14, 0.96, 1.88);
  const rfCabLower = new THREE.Mesh(rfCabLowerGeo, rfCabPaintMat);
  rfCabLower.position.set(0, 1.4, 2.66);
  rfCabLower.castShadow = true;

  const rfCabStripeGeo = new THREE.BoxGeometry(2.16, 0.24, 1.9);
  const rfCabStripe = new THREE.Mesh(rfCabStripeGeo, rfAccentMat);
  rfCabStripe.position.set(0, 1.18, 2.66);

  const rfCabRoofGeo = new THREE.BoxGeometry(2.08, 0.14, 1.72);
  const rfCabRoof = new THREE.Mesh(rfCabRoofGeo, rfCabPaintMat);
  rfCabRoof.position.set(0, 2.68, 2.58);
  rfCabRoof.castShadow = true;

  // Aerodynamic roof wind deflector fairing
  const rfFairingGeo = new THREE.BoxGeometry(1.96, 0.56, 0.72);
  const rfFairing = new THREE.Mesh(rfFairingGeo, rfAccentMat);
  rfFairing.position.set(0, 2.94, 2.08);
  rfFairing.rotation.x = 0.52;

  const rfCabBackGeo = new THREE.BoxGeometry(2.08, 0.84, 0.14);
  const rfCabBack = new THREE.Mesh(rfCabBackGeo, rfCabPaintMat);
  rfCabBack.position.set(0, 2.26, 1.78);

  const rfCabPillarGeo = new THREE.BoxGeometry(0.11, 0.82, 0.11);
  for (const [px, pz] of [
    [-0.98, 3.46],
    [0.98, 3.46],
    [-0.98, 1.82],
    [0.98, 1.82],
  ] as const) {
    const p = new THREE.Mesh(rfCabPillarGeo, rfCabPaintMat);
    p.position.set(px, 2.26, pz);
    rfGroup.add(p);
  }

  // Panoramic curved-feel tinted windshield + side cab windows
  const rfWindGeo = new THREE.BoxGeometry(1.92, 0.78, 0.06);
  const rfWind = new THREE.Mesh(rfWindGeo, glassMat);
  rfWind.position.set(0, 2.26, 3.55);
  rfWind.rotation.x = -0.14;

  const rfSideWinGeo = new THREE.BoxGeometry(0.05, 0.68, 1.24);
  const rfSideWinL = new THREE.Mesh(rfSideWinGeo, glassMat);
  rfSideWinL.position.set(-1.04, 2.25, 2.66);
  const rfSideWinR = new THREE.Mesh(rfSideWinGeo, glassMat);
  rfSideWinR.position.set(1.04, 2.25, 2.66);

  // Seated Reefer Truck Driver
  const rfDriver = buildSeatedDriver(0x0f766e, null, disposables);
  rfDriver.position.set(-0.46, 1.62, 2.62);

  // Chrome front multi-slat grille, bumper, exhaust stacks, side mirrors, LEDs
  const rfGrilleGeo = new THREE.BoxGeometry(1.48, 0.44, 0.07);
  const rfGrille = new THREE.Mesh(rfGrilleGeo, chromeMat);
  rfGrille.position.set(0, 1.54, 3.6);

  const rfFrontBumpGeo = new THREE.BoxGeometry(2.24, 0.3, 0.24);
  const rfFrontBump = new THREE.Mesh(rfFrontBumpGeo, darkSteelMat);
  rfFrontBump.position.set(0, 0.88, 3.66);

  const rfRearBumpGeo = new THREE.BoxGeometry(2.24, 0.18, 0.16);
  const rfRearBump = new THREE.Mesh(rfRearBumpGeo, darkSteelMat);
  rfRearBump.position.set(0, 0.72, boxCenterZ - boxD / 2 - 0.06);

  const rfExhaustGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.25, 10);
  const rfExhL = new THREE.Mesh(rfExhaustGeo, chromeMat);
  rfExhL.position.set(-1.12, 2.15, 1.66);
  const rfExhR = new THREE.Mesh(rfExhaustGeo, chromeMat);
  rfExhR.position.set(1.12, 2.15, 1.66);

  const rfMirrorGeo = new THREE.BoxGeometry(0.14, 0.44, 0.08);
  const rfMirL = new THREE.Mesh(rfMirrorGeo, darkSteelMat);
  rfMirL.position.set(-1.24, 2.2, 3.32);
  const rfMirR = new THREE.Mesh(rfMirrorGeo, darkSteelMat);
  rfMirR.position.set(1.24, 2.2, 3.32);

  const rfLampGeo = new THREE.BoxGeometry(0.32, 0.14, 0.06);
  const rfHeadL = new THREE.Mesh(rfLampGeo, rfHeadMat);
  rfHeadL.position.set(-0.78, 1.12, 3.64);
  const rfHeadR = new THREE.Mesh(rfLampGeo, rfHeadMat);
  rfHeadR.position.set(0.78, 1.12, 3.64);
  const rfTailL = new THREE.Mesh(rfLampGeo, rfTailMat);
  rfTailL.position.set(-0.84, 0.88, boxCenterZ - boxD / 2 - 0.05);
  const rfTailR = new THREE.Mesh(rfLampGeo, rfTailMat);
  rfTailR.position.set(0.84, 0.88, boxCenterZ - boxD / 2 - 0.05);

  const rfRevLampGeo = new THREE.BoxGeometry(0.16, 0.12, 0.06);
  const rfRevL = new THREE.Mesh(rfRevLampGeo, rfReverseMat);
  rfRevL.position.set(-0.56, 0.88, boxCenterZ - boxD / 2 - 0.05);
  const rfRevR = new THREE.Mesh(rfRevLampGeo, rfReverseMat);
  rfRevR.position.set(0.56, 0.88, boxCenterZ - boxD / 2 - 0.05);

  const rfMarkerGeo = new THREE.BoxGeometry(0.12, 0.06, 0.06);
  for (const mx of [-0.72, 0, 0.72]) {
    const mk = new THREE.Mesh(rfMarkerGeo, rfMarkerMat);
    mk.position.set(mx, 2.74, 3.45);
    rfGroup.add(mk);
  }

  const rfPlateGeo = new THREE.PlaneGeometry(0.54, 0.14);
  const rfPlateF = new THREE.Mesh(rfPlateGeo, rfPlateMat);
  rfPlateF.position.set(0, 0.88, 3.79);
  const rfPlateR = new THREE.Mesh(rfPlateGeo, rfPlateMat);
  rfPlateR.rotation.y = Math.PI;
  rfPlateR.position.set(0, 0.72, boxCenterZ - boxD / 2 - 0.15);

  // Volumetric night headlight cones
  const rfConeGeo = new THREE.PlaneGeometry(1.9, 6.2);
  const rfConeL = new THREE.Mesh(rfConeGeo, rfConeMat);
  rfConeL.rotation.x = -Math.PI / 2;
  rfConeL.position.set(-0.74, 0.04, 6.75);
  const rfConeR = new THREE.Mesh(rfConeGeo, rfConeMat);
  rfConeR.rotation.x = -Math.PI / 2;
  rfConeR.position.set(0.74, 0.04, 6.75);

  // 6 Heavy-Duty Treaded Wheels (Front Axle + Tandem Rear Drive Axles)
  const rfWheels: THREE.Group[] = [];
  for (const [wx, wz] of [
    [-1.08, 2.52],
    [1.08, 2.52],
    [-1.08, -0.78],
    [1.08, -0.78],
    [-1.08, -1.96],
    [1.08, -1.96],
  ] as const) {
    const w = buildDetailedWheel(0.48, 0.28, wheelRes, disposables);
    w.position.set(wx, 0.48, wz);
    rfGroup.add(w);
    rfWheels.push(w);
  }

  rfGroup.add(
    rfChassis,
    rfTankL,
    rfTankR,
    rfBoxL,
    rfBoxR,
    rfBoxFloor,
    rfBoxRoof,
    rfBoxFront,
    rfDoorPivotL,
    rfDoorPivotR,
    rfCargoPallets,
    rfUnit,
    rfUnitGrille,
    rfCondFanHub,
    rfBeacon,
    rfCabLower,
    rfCabStripe,
    rfCabRoof,
    rfFairing,
    rfCabBack,
    rfWind,
    rfSideWinL,
    rfSideWinR,
    rfDriver,
    rfGrille,
    rfFrontBump,
    rfRearBump,
    rfExhL,
    rfExhR,
    rfMirL,
    rfMirR,
    rfHeadL,
    rfHeadR,
    rfTailL,
    rfTailR,
    rfRevL,
    rfRevR,
    rfPlateF,
    rfPlateR,
    rfConeL,
    rfConeR,
  );
  // Initial parked position backed cleanly up to FPO Loading Bay #2
  const REEFER_DOCK_X = WH_BAY2_WORLD_X;
  const REEFER_DOCK_Z = WH_COLD_DOOR_WORLD_Z + 4.05;
  rfGroup.position.set(REEFER_DOCK_X, ROAD_VALLEY_Y, REEFER_DOCK_Z);
  group.add(rfGroup);

  disposables.push(
    rfCabPaintMat,
    rfAccentMat,
    rfBoxSideMat,
    rfBoxRoofMat,
    rfInteriorMat,
    rfPlateMat,
    rfHeadMat,
    rfTailMat,
    rfReverseMat,
    rfBeaconMat,
    rfMarkerMat,
    rfConeMat,
    rfChassisGeo,
    rfTankGeo,
    rfWallSideGeo,
    rfBoxFloorGeo,
    rfBoxRoofGeo,
    rfBoxFrontGeo,
    rfDoorGeo,
    rfLockBarGeo,
    rfPalGeo,
    rfUnitGeo,
    rfUnitGrilleGeo,
    rfFanBladeGeo,
    rfBeaconGeo,
    rfCabLowerGeo,
    rfCabStripeGeo,
    rfCabRoofGeo,
    rfFairingGeo,
    rfCabBackGeo,
    rfCabPillarGeo,
    rfWindGeo,
    rfSideWinGeo,
    rfGrilleGeo,
    rfFrontBumpGeo,
    rfRearBumpGeo,
    rfExhaustGeo,
    rfMirrorGeo,
    rfLampGeo,
    rfRevLampGeo,
    rfMarkerGeo,
    rfPlateGeo,
    rfConeGeo,
  );

  // ==========================================================================
  // LIVE STATE MACHINES FOR ALL 3 ACTIVE VEHICLES
  // ==========================================================================
  let autoFleet = true;
  let lastModelId: FarmModelId | '' = '';

  // --------------------------------------------------------------------------
  // 1. INDOOR FPO FORKLIFT ROUTE STATE MACHINE
  // --------------------------------------------------------------------------
  // Waypoints inside the 26m × 20m FPO Complex (y = WH_FLOOR_WORLD_Y = -0.96)
  interface ForkliftStep {
    x: number;
    z: number;
    facing?: number; // optional fixed facing while working
    forkY: number;
    loaded: boolean;
    dwell: number;
    status: string;
    reverse?: boolean;
    countMove?: boolean;
  }

  const fkSteps: ForkliftStep[] = [
    // 0: Pick up freshly graded harvest pallet at Bay #1 / Grading Outfeed
    {
      x: WH_BAY1_WORLD_X,
      z: WH_WORLD_Z + 1.8,
      facing: 0,
      forkY: 0.14,
      loaded: true,
      dwell: 1.8,
      status: 'Picking graded pallet at Bay #1',
    },
    // 1: Drive through Internal Cold-Chamber Sliding Pass-Through Door
    {
      x: WH_INTERNAL_DOOR_WORLD_X,
      z: WH_INTERNAL_DOOR_WORLD_Z,
      forkY: 0.28,
      loaded: true,
      dwell: 0.0,
      status: 'Entering Cold Chamber pass-through',
    },
    // 2: Enter Central Cold-Room Forklift Aisle
    {
      x: WH_COLD_DOOR_WORLD_X,
      z: WH_INTERNAL_DOOR_WORLD_Z,
      forkY: 0.28,
      loaded: true,
      dwell: 0.0,
      status: 'Driving down Cold-Room Aisle',
    },
    // 3: Align opposite West 4-Tier Pallet Rack Bay
    {
      x: WH_COLD_DOOR_WORLD_X,
      z: WH_WORLD_Z - 2.8,
      forkY: 0.34,
      loaded: true,
      dwell: 0.2,
      status: 'Aligning with Cold Rack Tier 2',
    },
    // 4: Pull in facing West Rack & raise hydraulic mast to Tier 2 (1.38m)
    {
      x: WH_COLD_DOOR_WORLD_X - 1.25,
      z: WH_WORLD_Z - 2.8,
      facing: -Math.PI / 2,
      forkY: 1.38,
      loaded: true,
      dwell: 2.1,
      status: 'Lifting pallet onto Cold Rack Tier 2',
    },
    // 5: Deposit pallet & reverse smoothly back into aisle
    {
      x: WH_COLD_DOOR_WORLD_X,
      z: WH_WORLD_Z - 2.8,
      facing: -Math.PI / 2,
      forkY: 0.26,
      loaded: false,
      dwell: 0.5,
      reverse: true,
      countMove: true,
      status: 'Backing out of Cold Rack',
    },
    // 6: Move slightly North to retrieve pre-chilled export pallet
    {
      x: WH_COLD_DOOR_WORLD_X,
      z: WH_WORLD_Z - 4.4,
      forkY: 0.24,
      loaded: false,
      dwell: 0.2,
      status: 'Retrieving chilled export lot',
    },
    // 7: Pick chilled export pallet from lower West Rack
    {
      x: WH_COLD_DOOR_WORLD_X - 1.25,
      z: WH_WORLD_Z - 4.4,
      facing: -Math.PI / 2,
      forkY: 0.26,
      loaded: true,
      dwell: 1.8,
      status: 'Picking chilled export pallet',
    },
    // 8: Reverse back into central cold aisle
    {
      x: WH_COLD_DOOR_WORLD_X,
      z: WH_WORLD_Z - 4.4,
      facing: -Math.PI / 2,
      forkY: 0.3,
      loaded: true,
      dwell: 0.2,
      reverse: true,
      status: 'Hauling chilled lot to Dispatch',
    },
    // 9: Drive South to Internal Pass-Through intersection
    {
      x: WH_COLD_DOOR_WORLD_X,
      z: WH_INTERNAL_DOOR_WORLD_Z,
      forkY: 0.3,
      loaded: true,
      dwell: 0.0,
      status: 'Exiting Cold Chamber',
    },
    // 10: Pass East through Internal Sliding Door into Packhouse
    {
      x: WH_INTERNAL_DOOR_WORLD_X + 1.5,
      z: WH_INTERNAL_DOOR_WORLD_Z,
      forkY: 0.3,
      loaded: true,
      dwell: 0.0,
      status: 'Crossing to Loading Bay #2',
    },
    // 11: Align with Bay #2 Dispatch Lane (clear of conveyor & pallets)
    {
      x: WH_BAY2_WORLD_X,
      z: WH_INTERNAL_DOOR_WORLD_Z,
      forkY: 0.34,
      loaded: true,
      dwell: 0.1,
      status: 'Approaching Reefer Bay #2',
    },
    // 12: Drive up to Bay #2 Dock Shutter & raise forks to Reefer deck height (0.78m)
    {
      x: WH_BAY2_WORLD_X,
      z: WH_COLD_DOOR_WORLD_Z - 2.1,
      facing: 0,
      forkY: 0.78,
      loaded: true,
      dwell: 2.2,
      status: 'Loading chilled pallet into Reefer',
    },
    // 13: Unload into Reefer & reverse back into Packhouse cross-aisle
    {
      x: WH_BAY2_WORLD_X,
      z: WH_INTERNAL_DOOR_WORLD_Z,
      facing: 0,
      forkY: 0.22,
      loaded: false,
      dwell: 0.4,
      reverse: true,
      countMove: true,
      status: 'Returning to Bay #1 intake',
    },
  ];

  let fkStepIdx = 0;
  let fkDwellTimer = 1.2;
  let fkFacing = 0;
  let fkForkY = 0.22;
  let fkPalletsMoved = 0;
  let fkStatus = fkSteps[0].status;
  let fkRearSteerAngle = 0;

  // --------------------------------------------------------------------------
  // 2. FARM-TO-FPO ELECTRIC CARGO SHUTTLE STATE MACHINE
  // --------------------------------------------------------------------------
  // Build continuous road curve from Polyhouse Ramp Foot -> FPO Forecourt Bay #1
  const shuttleRoadPts: THREE.Vector3[] = FARM_ROAD_CONTROL_POINTS.slice(0, -2).map(
    ([x, z]) => new THREE.Vector3(x, ROAD_VALLEY_Y, z),
  );
  // Smooth swing onto FPO forecourt ending cleanly at Loading Bay #1
  shuttleRoadPts.push(
    new THREE.Vector3(-25.8, ROAD_VALLEY_Y, 47.6),
    new THREE.Vector3(WH_BAY1_WORLD_X, ROAD_VALLEY_Y, 46.2),
    new THREE.Vector3(WH_BAY1_WORLD_X, ROAD_VALLEY_Y, WH_RAMP_FOOT_WORLD_Z + 1.05),
  );
  const shuttleCurve = new THREE.CatmullRomCurve3(shuttleRoadPts, false, 'catmullrom', 0.45);
  const shuttleCurveLen = shuttleCurve.getLength();

  type ShuttlePhase = 'stage-farm' | 'drive-to-fpo' | 'unload-fpo' | 'return-to-farm';
  let shuttlePhase: ShuttlePhase = 'stage-farm';
  let shuttleTimer = 2.0; // short initial staging so user immediately sees it depart!
  let shuttleU = 0.03;
  let shuttleFacing = 0;
  let shuttleTrips = 0;
  let shuttleStatus = 'Staging at Polyhouse Ramp';
  let shuttleManualQueued = false;

  // Place shuttle initially at Polyhouse Staging Apron
  shuttleCurve.getPointAt(shuttleU, _vA);
  shuttleCurve.getTangentAt(shuttleU, _tan);
  shuttleFacing = Math.atan2(_tan.x, _tan.z);
  shuttleGroup.position.copy(_vA);
  shuttleGroup.rotation.y = shuttleFacing;

  // --------------------------------------------------------------------------
  // 3. FPO REFRIGERATED COLD-CHAIN REEFER TRUCK STATE MACHINE
  // --------------------------------------------------------------------------
  type ReeferPhase = 'docked' | 'pull-out' | 'highway-loop' | 'reverse-dock';
  let reeferPhase: ReeferPhase = 'docked';
  let reeferTimer = 18.0; // auto dispatch cycle timer when autoFleet is on
  let reeferProgress = 0;
  let reeferFacing = 0; // +Z facing outward away from Bay #2 dock
  let reeferDoorOpenFrac = 1.0; // rear doors open while docked at Bay #2
  let reeferDispatches = 0;
  let reeferStatus = 'Docked at Bay #2 · Loading Chilled Lots';
  let reeferManualQueued = false;
  const reeferLoopLen = reeferLoopCurve.getLength();

  // Pre-allocated actor array returned for FPO automatic door proximity triggers
  const actorPositions: THREE.Vector3[] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];

  const syncCrateModels = (modelId: FarmModelId) => {
    if (modelId === lastModelId) return;
    lastModelId = modelId;
    for (let i = 0; i < fkCrates.length; i++) fkCrates[i].setCropModel(modelId);
    for (let i = 0; i < shCrates.length; i++) shCrates[i].setCropModel(modelId);
    for (let i = 0; i < rfCrates.length; i++) rfCrates[i].setCropModel(modelId);
  };

  const dispatchFarmShuttle = () => {
    if (shuttlePhase === 'stage-farm') {
      shuttlePhase = 'drive-to-fpo';
      shuttleTimer = 0;
      shuttleStatus = 'Hauling fresh harvest to FPO Bay #1';
    } else {
      shuttleManualQueued = true;
    }
  };

  const dispatchReeferTruck = () => {
    if (reeferPhase === 'docked') {
      reeferPhase = 'pull-out';
      reeferProgress = 0;
      reeferTimer = 0;
      reeferStatus = 'Departing Bay #2 for Regional Mandi';
    } else {
      reeferManualQueued = true;
    }
  };

  const update = (uParams: {
    delta: number;
    elapsed: number;
    isPlaying: boolean;
    isDay: boolean;
    modelId: FarmModelId;
    warehouseState: WarehouseState;
  }) => {
    const { delta, elapsed, isPlaying, isDay, modelId, warehouseState } = uParams;
    const dt = Math.min(0.05, Math.max(0.001, delta));
    syncCrateModels(modelId);

    const activeDt = isPlaying ? dt : 0;

    // ------------------------------------------------------------------------
    // A. UPDATE ACTIVE INDOOR FPO FORKLIFT
    // ------------------------------------------------------------------------
    const step = fkSteps[fkStepIdx];
    const fkPos = fkGroup.position;
    const dx = step.x - fkPos.x;
    const dz = step.z - fkPos.z;
    const dist = Math.hypot(dx, dz);

    let fkSpeedActual = 0;
    if (dist > 0.09) {
      const moveSpeed = step.reverse ? 1.55 : 2.35;
      const desiredHeading = step.reverse
        ? Math.atan2(-dx, -dz)
        : Math.atan2(dx, dz);
      const angDiff = shortestAngleDiff(fkFacing, desiredHeading);
      if (activeDt > 0) {
        fkFacing += THREE.MathUtils.clamp(angDiff, -3.4 * activeDt, 3.4 * activeDt);
        fkRearSteerAngle = THREE.MathUtils.damp(
          fkRearSteerAngle,
          THREE.MathUtils.clamp(-angDiff * 0.75, -0.58, 0.58),
          8.0,
          activeDt,
        );
        const alignment = Math.max(0.25, Math.cos(angDiff));
        const travel = Math.min(dist, moveSpeed * alignment * activeDt);
        fkPos.x += (dx / dist) * travel;
        fkPos.z += (dz / dist) * travel;
        fkSpeedActual = (step.reverse ? -1 : 1) * (travel / activeDt);
      }
      fkStatus = step.status;
    } else {
      fkPos.x = step.x;
      fkPos.z = step.z;
      fkRearSteerAngle = THREE.MathUtils.damp(fkRearSteerAngle, 0, 8.0, dt);
      if (step.facing !== undefined && activeDt > 0) {
        const diff = shortestAngleDiff(fkFacing, step.facing);
        fkFacing += THREE.MathUtils.clamp(diff, -3.0 * activeDt, 3.0 * activeDt);
      }
      if (activeDt > 0) {
        fkDwellTimer -= activeDt;
        if (fkDwellTimer <= 0 && (autoFleet || fkStepIdx !== 0)) {
          if (step.countMove) fkPalletsMoved += 1;
          fkStepIdx = (fkStepIdx + 1) % fkSteps.length;
          fkDwellTimer = fkSteps[fkStepIdx].dwell;
          fkStatus = fkSteps[fkStepIdx].status;
        }
      }
    }

    fkPos.y = WH_FLOOR_WORLD_Y;
    fkGroup.rotation.y = fkFacing;
    fkRearPivotL.rotation.y = fkRearSteerAngle;
    fkRearPivotR.rotation.y = fkRearSteerAngle;

    // Spin forklift wheels proportional to ground travel
    if (Math.abs(fkSpeedActual) > 0.01 && activeDt > 0) {
      const fSpin = (fkSpeedActual * activeDt) / 0.3;
      const rSpin = (fkSpeedActual * activeDt) / 0.24;
      fkFrontL.rotation.x += fSpin;
      fkFrontR.rotation.x += fSpin;
      fkRearL.rotation.x += rSpin;
      fkRearR.rotation.x += rSpin;
    }

    // Smooth hydraulic mast & fork carriage elevation + chrome piston extension
    fkForkY = THREE.MathUtils.damp(fkForkY, step.forkY, 3.8, dt);
    fkCarriage.position.y = fkForkY;
    fkPiston.position.y = 1.05 + fkForkY * 0.55;
    fkPalletGroup.visible = step.loaded;

    // Rotating/pulsing amber roof strobe + bright reverse warning taillights
    const fkPulse = 0.55 + 0.45 * Math.sin(elapsed * 9.0);
    fkBeaconMat.color.setHex(0xfbbf24).multiplyScalar(0.75 + fkPulse * 0.6);
    fkTailMat.color.setHex(step.reverse ? 0xfef08a : 0xef4444);
    fkBlueSpotMat.opacity = isPlaying ? 0.58 + 0.22 * Math.sin(elapsed * 4.5) : 0.35;

    // ------------------------------------------------------------------------
    // B. UPDATE ELECTRIC FARM-TO-FPO CARGO SHUTTLE TRUCK
    // ------------------------------------------------------------------------
    const shuttleSpeedMps = 4.6;
    let shWheelSpin = 0;

    if (activeDt > 0) {
      if (shuttlePhase === 'stage-farm') {
        shuttleStatus = 'Loading harvest at Polyhouse Apron';
        shCargoGroup.visible = true;
        shuttleTimer -= activeDt;
        if (shuttleManualQueued || (autoFleet && shuttleTimer <= 0)) {
          shuttleManualQueued = false;
          shuttlePhase = 'drive-to-fpo';
          shuttleStatus = 'Transporting harvest → FPO Bay #1';
        }
      } else if (shuttlePhase === 'drive-to-fpo') {
        shCargoGroup.visible = true;
        const du = (shuttleSpeedMps * activeDt) / shuttleCurveLen;
        shuttleU = Math.min(1.0, shuttleU + du);
        shWheelSpin = (shuttleSpeedMps * activeDt) / 0.36;
        shuttleStatus = 'Transporting harvest → FPO Bay #1';
        if (shuttleU >= 0.999) {
          shuttleU = 1.0;
          shuttlePhase = 'unload-fpo';
          shuttleTimer = 3.2;
          shuttleTrips += 1;
          shuttleStatus = 'Unloading crates at FPO Bay #1';
        }
      } else if (shuttlePhase === 'unload-fpo') {
        shuttleTimer -= activeDt;
        // Visually unload crates halfway through bay stop
        shCargoGroup.visible = shuttleTimer > 1.5;
        shuttleStatus = 'Unloading crates at FPO Bay #1';
        if (shuttleTimer <= 0) {
          shuttlePhase = 'return-to-farm';
          shuttleStatus = 'Returning to Polyhouse Staging Bay';
        }
      } else if (shuttlePhase === 'return-to-farm') {
        shCargoGroup.visible = false;
        const du = (shuttleSpeedMps * 1.08 * activeDt) / shuttleCurveLen;
        shuttleU = Math.max(0.03, shuttleU - du);
        shWheelSpin = (shuttleSpeedMps * 1.08 * activeDt) / 0.36;
        shuttleStatus = 'Returning to Polyhouse Staging Bay';
        if (shuttleU <= 0.031) {
          shuttleU = 0.03;
          shuttlePhase = 'stage-farm';
          shuttleTimer = 6.5;
          shuttleStatus = 'Staging at Polyhouse Ramp';
        }
      }
    }

    shuttleCurve.getPointAt(shuttleU, _vA);
    shuttleCurve.getTangentAt(shuttleU, _tan);
    const desiredShFacing =
      shuttlePhase === 'return-to-farm'
        ? Math.atan2(-_tan.x, -_tan.z)
        : Math.atan2(_tan.x, _tan.z);
    shuttleFacing += shortestAngleDiff(shuttleFacing, desiredShFacing) * Math.min(1, dt * 8.5);
    shuttleGroup.position.set(_vA.x, ROAD_VALLEY_Y, _vA.z);
    shuttleGroup.rotation.y = shuttleFacing;

    // Subtle suspension bounce when rolling along farm road
    if (shWheelSpin > 0) {
      shuttleGroup.position.y = ROAD_VALLEY_Y + Math.sin(elapsed * 18.0) * 0.008;
      for (let i = 0; i < shWheels.length; i++) {
        shWheels[i].rotation.x += shWheelSpin;
      }
    }
    shConeMat.opacity = isDay ? 0.0 : 0.68;
    shConeL.visible = !isDay;
    shConeR.visible = !isDay;
    shHeadMat.color.setHex(isDay ? 0xe2e8f0 : 0xfef9c3);
    shBeaconMat.color
      .setHex(0xf59e0b)
      .multiplyScalar(shuttlePhase === 'stage-farm' ? 0.55 : 0.8 + 0.45 * Math.sin(elapsed * 8.0));

    // ------------------------------------------------------------------------
    // C. UPDATE HIGH-GRAPHICS FPO REFRIGERATED COLD-CHAIN REEFER TRUCK
    // ------------------------------------------------------------------------
    const profile = CROP_COLD_CHAIN_PROFILES[warehouseState.activeModelId ?? modelId];
    const tempAlert =
      (profile.chillThresholdC > 0 && warehouseState.chamberTempC < profile.chillThresholdC - 0.5) ||
      warehouseState.chamberTempC > profile.warmRiskTempC;
    const rfBeaconPulse = 0.65 + 0.35 * Math.sin(elapsed * (tempAlert ? 6.5 : 2.8));
    rfBeaconMat.color
      .setHex(tempAlert ? 0xf59e0b : 0x34d399)
      .multiplyScalar(isDay ? 0.9 : 1.0 + rfBeaconPulse * 0.45);

    if (activeDt > 0) {
      rfCondFanHub.rotation.z += activeDt * (8.0 + warehouseState.coolingLoadKw * 4.0);
    }

    let rfWheelSpin = 0;
    let rfWantDoorsOpen = false;
    let rfReversing = false;

    if (reeferPhase === 'docked') {
      rfGroup.position.set(REEFER_DOCK_X, ROAD_VALLEY_Y, REEFER_DOCK_Z);
      reeferFacing += shortestAngleDiff(reeferFacing, 0) * Math.min(1, dt * 6.0);
      rfGroup.rotation.y = reeferFacing;
      rfWantDoorsOpen = true;
      rfCargoPallets.visible = true;
      reeferStatus = 'Docked at Bay #2 · Chilled Loading';

      if (activeDt > 0) {
        reeferTimer -= activeDt;
        if (reeferManualQueued || (autoFleet && reeferTimer <= 0)) {
          reeferManualQueued = false;
          reeferPhase = 'pull-out';
          reeferProgress = 0;
          reeferStatus = 'Departing Bay #2 → Regional Mandi';
        }
      }
    } else if (reeferPhase === 'pull-out') {
      rfWantDoorsOpen = false;
      reeferStatus = 'Closing doors & departing Bay #2';
      // Wait briefly for rear doors to swing shut before rolling out
      if (reeferDoorOpenFrac < 0.14 && activeDt > 0) {
        const pullDist = 50.2 - REEFER_DOCK_Z;
        const speed = 3.2;
        reeferProgress = Math.min(1, reeferProgress + (speed * activeDt) / pullDist);
        rfGroup.position.set(
          REEFER_DOCK_X,
          ROAD_VALLEY_Y,
          THREE.MathUtils.lerp(REEFER_DOCK_Z, 50.2, reeferProgress),
        );
        rfGroup.rotation.y = 0;
        rfWheelSpin = (speed * activeDt) / 0.48;
        if (reeferProgress >= 0.999) {
          reeferPhase = 'highway-loop';
          reeferProgress = 0;
          reeferStatus = 'Cold-Chain Transit → Regional Mandi';
        }
      }
    } else if (reeferPhase === 'highway-loop') {
      rfWantDoorsOpen = false;
      const speed = 5.4;
      if (activeDt > 0) {
        reeferProgress = Math.min(1, reeferProgress + (speed * activeDt) / reeferLoopLen);
        rfWheelSpin = (speed * activeDt) / 0.48;
      }
      reeferLoopCurve.getPointAt(reeferProgress % 1, _vB);
      reeferLoopCurve.getTangentAt(reeferProgress % 1, _tan);
      const desiredRfFace = Math.atan2(_tan.x, _tan.z);
      reeferFacing += shortestAngleDiff(reeferFacing, desiredRfFace) * Math.min(1, dt * 6.5);
      rfGroup.position.set(_vB.x, ROAD_VALLEY_Y + Math.sin(elapsed * 14.0) * 0.008, _vB.z);
      rfGroup.rotation.y = reeferFacing;
      reeferStatus =
        reeferProgress < 0.55
          ? 'Cold-Chain Transit → Regional Mandi'
          : 'Returning to FPO Loading Bay #2';

      if (reeferProgress >= 0.995) {
        reeferPhase = 'reverse-dock';
        reeferProgress = 0;
        reeferDispatches += 1;
        reeferStatus = 'Reversing into Loading Bay #2';
      }
    } else if (reeferPhase === 'reverse-dock') {
      rfWantDoorsOpen = false;
      rfReversing = true;
      reeferStatus = 'Reversing into Loading Bay #2';
      const revDist = 50.2 - REEFER_DOCK_Z;
      const revSpeed = 2.1;
      if (activeDt > 0) {
        reeferProgress = Math.min(1, reeferProgress + (revSpeed * activeDt) / revDist);
        rfWheelSpin = -(revSpeed * activeDt) / 0.48;
      }
      // Smoothly align straight along X = REEFER_DOCK_X facing +Z as truck backs onto dock bumpers
      const curX = THREE.MathUtils.lerp(rfGroup.position.x, REEFER_DOCK_X, Math.min(1, dt * 5.0));
      const curZ = THREE.MathUtils.lerp(50.2, REEFER_DOCK_Z, reeferProgress);
      reeferFacing += shortestAngleDiff(reeferFacing, 0) * Math.min(1, dt * 5.5);
      rfGroup.position.set(curX, ROAD_VALLEY_Y, curZ);
      rfGroup.rotation.y = reeferFacing;

      if (reeferProgress >= 0.999) {
        reeferPhase = 'docked';
        reeferTimer = 24.0;
        reeferStatus = 'Docked at Bay #2 · Loading Chilled Lots';
      }
    }

    // Spin 6 heavy reefer tires
    if (Math.abs(rfWheelSpin) > 0.0001) {
      for (let i = 0; i < rfWheels.length; i++) {
        rfWheels[i].rotation.x += rfWheelSpin;
      }
    }

    // Articulated rear swing cargo doors (open cleanly when docked at Bay #2)
    reeferDoorOpenFrac = THREE.MathUtils.damp(reeferDoorOpenFrac, rfWantDoorsOpen ? 1 : 0, 4.5, dt);
    rfDoorPivotL.rotation.y = -reeferDoorOpenFrac * 2.15;
    rfDoorPivotR.rotation.y = reeferDoorOpenFrac * 2.15;

    // Headlight ground cones + reverse flashing warning lights
    const rfHeadOn = !isDay || reeferPhase === 'highway-loop';
    rfConeMat.opacity = isDay ? 0.0 : 0.72;
    rfConeL.visible = !isDay;
    rfConeR.visible = !isDay;
    rfHeadMat.color.setHex(rfHeadOn ? 0xfefce8 : 0x94a3b8);
    rfRevL.visible = rfReversing && Math.sin(elapsed * 12.0) > 0;
    rfRevR.visible = rfRevL.visible;

    // Sync world actor positions for FPO automated proximity doors
    actorPositions[0].copy(fkGroup.position);
    actorPositions[1].copy(shuttleGroup.position);
    actorPositions[2].copy(rfGroup.position);
  };

  return {
    group,
    update,
    getActorPositions: () => actorPositions,
    getVehiclePosition: (id, out) => {
      if (id === 'forklift') return out.copy(fkGroup.position);
      if (id === 'farm-shuttle') return out.copy(shuttleGroup.position);
      return out.copy(rfGroup.position);
    },
    getVehicleFacing: (id) => {
      if (id === 'forklift') return fkFacing;
      if (id === 'farm-shuttle') return shuttleFacing;
      return reeferFacing;
    },
    dispatchFarmShuttle,
    dispatchReeferTruck,
    setAutoFleet: (enabled: boolean) => {
      autoFleet = enabled;
    },
    getAutoFleet: () => autoFleet,
    getTelemetry: () => ({
      autoFleet,
      forkliftStatus: fkStatus,
      forkliftPalletsMoved: fkPalletsMoved,
      shuttleStatus,
      shuttleTrips,
      reeferStatus,
      reeferDispatches,
    }),
  };
}
