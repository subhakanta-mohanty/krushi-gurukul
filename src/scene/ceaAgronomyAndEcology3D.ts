import * as THREE from 'three';
import { createMarigoldLeafTexture } from './worldAndBotany3D';
import { attachPbrWaterShader } from './graphicsShaders3D';

/**
 * Live, procedurally animated Controlled-Environment Agriculture (CEA) & Exterior Agro-Ecology Layer.
 *
 * Inside the Polyhouse (every device actively operates according to live simulation telemetry):
 *  - Yellow & blue IPM sticky cards with airflow sway & live pest-capture speck density
 *  - Delta pheromone trap for Tuta absoluta with lure vapor wisps, capture liner & attracted moths
 *  - Commercial bumblebee pollination hive with 8 fluttering bees foraging across tomato rows
 *  - Stainless drainage lysimeter + graduated clear cylinder with falling leachate drops,
 *    rising bubbles, dynamic water level, optimal-band markings & live digital readout screen
 *  - Entry disinfectant footbath mat with hazard border & gentle sanitizer surface ripples
 *  - Hanging PAR quantum sensor bar with live spectrum LED strip & PAR/DLI/DIF readout display
 *  - Overhead trellis roller hooks with rotating bobbins & swaying vertical drop twines
 *
 * Outside the Polyhouse:
 *  - Glass-dome solar pyranometer with irradiance-responsive photodiode ring & logger LED
 *  - Cutaway tipping-bucket rain gauge with visibly rocking see-saw bucket, rain drops & pulse LED
 *  - Class-A stainless evaporation pan with dynamic level, heat vapor wisps & rain ripples
 *  - Live weather telemetry board mounted on the mast (Solar, Rain, Evap, Pond %, IPM %)
 *  - Vegetated rainwater retention pond with inflow splash chute, ripples, staff gauge & swaying reeds
 *  - Swaying marigold / pollinator trap-crop border strips with fluttering hover-bees/butterflies
 */

export interface CeaEcologyContext {
  rainMmHr: number;
  drainageMmHr: number;
  infiltrationMmHr: number;
  leachatePct: number;
  ecDsM: number;
  parUmol: number;
  dliMolSqM: number;
  solarWm2: number;
  tempC: number;
  rhPct: number;
  vpdKpa: number;
  windMs: number;
  difC: number;
  fruitSetPct: number;
  pestRiskPct: number;
  growthProgress: number;
  irrigationActive: boolean;
  fansActive: boolean;
  hafActive: boolean;
  isOpenFurrow: boolean;
  isNft: boolean;
  isDay: boolean;
  isPlaying: boolean;
  showPolyhouse: boolean;
  sunDir?: THREE.Vector3;
  skyColor?: THREE.Color;
  delta: number;
  elapsed: number;
}

export interface CeaEcologyRig {
  group: THREE.Group;
  update: (ctx: CeaEcologyContext) => void;
}

// Pre-allocated scratch helpers (zero GC inside update loop)
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _vec3 = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

function createCanvasLabel(
  width: number,
  height: number,
  maxAniso: number,
  disposables: Array<{ dispose: () => void }>,
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  disposables.push(tex);
  return { canvas, ctx, tex };
}

function makeGraduatedCylinderTexture(
  maxAniso: number,
  disposables: Array<{ dispose: () => void }>,
) {
  const { canvas, ctx, tex } = createCanvasLabel(128, 256, maxAniso, disposables);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Optimal 20-30% leachate target band (subtle emerald band)
  ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
  ctx.fillRect(0, Math.round(256 * 0.56), 128, Math.round(256 * 0.16));
  ctx.fillStyle = 'rgba(52, 211, 153, 0.9)';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('TGT 20-30%', 32, Math.round(256 * 0.65));

  // Crisp graduation ticks
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  ctx.font = 'bold 10px monospace';
  for (let i = 1; i <= 9; i++) {
    const y = 256 - (i / 10) * 236 - 10;
    const major = i % 2 === 0;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(major ? 30 : 20, y);
    ctx.stroke();
    if (major) {
      ctx.fillText(`${i * 100}`, 34, y + 3);
    }
  }
  tex.needsUpdate = true;
  return tex;
}

function makeStaffGaugeTexture(
  maxAniso: number,
  disposables: Array<{ dispose: () => void }>,
) {
  const { canvas, ctx, tex } = createCanvasLabel(64, 256, maxAniso, disposables);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 64, 256);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 61, 253);

  ctx.fillStyle = '#0284c7';
  ctx.font = 'bold 12px monospace';
  for (let i = 0; i <= 5; i++) {
    const y = 236 - i * 42;
    ctx.fillStyle = i % 2 === 0 ? '#0369a1' : '#0f172a';
    ctx.fillRect(4, y - 3, 20, 6);
    ctx.fillText(`${i * 10}`, 28, y + 4);
  }
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('CM', 22, 16);
  tex.needsUpdate = true;
  return tex;
}

interface BeeActor {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  phase: number;
  speed: number;
  targetBed: number;
  laneZ: number;
  radiusX: number;
  radiusZ: number;
  heightBase: number;
}

interface ButterflyActor {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  phase: number;
  speed: number;
  centerX: number;
  centerZ: number;
  ampX: number;
  ampZ: number;
}

export function buildCeaAgronomyAndEcology(params: {
  bedXs: readonly number[];
  polyW: number;
  polyD: number;
  polyH: number;
  anisotropy?: number;
  disposables: Array<{ dispose: () => void }>;
}): CeaEcologyRig {
  const { bedXs, polyW, polyD, polyH, anisotropy = 4, disposables } = params;
  const group = new THREE.Group();

  // Shared PBR materials
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xaab8c2, roughness: 0.3, metalness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.56, metalness: 0.55 });
  const hazardYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.1 });
  const yellowCardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.54, metalness: 0.04, side: THREE.DoubleSide });
  const blueCardMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.54, metalness: 0.04, side: THREE.DoubleSide });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.12 });
  const hiveWoodMat = new THREE.MeshStandardMaterial({ color: 0xc29b48, roughness: 0.78, metalness: 0.02 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a44d, roughness: 0.32, metalness: 0.82 });
  const twineMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9, metalness: 0.0 });
  const beeBodyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.62, metalness: 0.05 });
  const beeStripeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.68, metalness: 0.05 });
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false });
  const butterflyOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, emissiveIntensity: 0.18, roughness: 0.55, side: THREE.DoubleSide });
  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.18,
    roughness: 0.1,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.78,
  });
  const pondWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x127894,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.88,
  });
  const pondWaterUniforms = attachPbrWaterShader(pondWaterMat, 'pond', {
    shallowColor: 0x2f8f88,
    deepColor: 0x0a2e3d,
    rippleScale: 4.1,
    rainRingScale: 1.9,
  });
  const panWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a8fb0,
    roughness: 0.04,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.86,
  });
  const panWaterUniforms = attachPbrWaterShader(panWaterMat, 'pan', {
    shallowColor: 0x4ca9c4,
    deepColor: 0x114963,
    rippleScale: 13.5,
    rainRingScale: 4.6,
  });
  const footbathLiquidMat = new THREE.MeshPhysicalMaterial({
    color: 0x14b8a6,
    emissive: 0x0f766e,
    emissiveIntensity: 0.12,
    roughness: 0.12,
    transparent: true,
    opacity: 0.78,
  });
  const parLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x10b981,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const pyPhotoMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.4,
    roughness: 0.2,
    metalness: 0.4,
  });
  const hiveLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const tipLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });
  const lysRingMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  const wispMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    transparent: true,
    opacity: 0.88,
  });
  const pestSpecMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

  disposables.push(
    steelMat,
    darkMat,
    hazardYellowMat,
    yellowCardMat,
    blueCardMat,
    whiteMat,
    hiveWoodMat,
    brassMat,
    twineMat,
    beeBodyMat,
    beeStripeMat,
    wingMat,
    butterflyOrangeMat,
    clearGlassMat,
    waterMat,
    footbathLiquidMat,
    parLedMat,
    pyPhotoMat,
    hiveLedMat,
    tipLedMat,
    lysRingMat,
    wispMat,
    rippleMat,
    dropMat,
    pestSpecMat,
  );

  // =====================================================================
  // 1. INSIDE POLYHOUSE — IPM, BEE HIVE, LYSIMETER, FOOTBATH, PAR & HOOKS
  // =====================================================================
  const insideGroup = new THREE.Group();

  // --- 1A. Yellow & Blue IPM Sticky Cards with Live Trapped-Pest Specks ---
  const cardGeo = new THREE.PlaneGeometry(0.13, 0.21);
  const wireGeo = new THREE.CylinderGeometry(0.0025, 0.0025, 0.38, 4);
  const stickyCardPivots: THREE.Group[] = [];
  const stickyCardAnchors: Array<{ x: number; y: number; z: number; rotY: number }> = [];

  for (let i = 0; i < bedXs.length; i++) {
    for (const cz of [-2.35, 0.0, 2.25]) {
      const pivot = new THREE.Group();
      const x = bedXs[i] + 0.16;
      pivot.position.set(x, polyH - 0.14, cz);
      const rotY = i % 2 === 0 ? 0.22 : -0.25;
      pivot.rotation.y = rotY;

      const wire = new THREE.Mesh(wireGeo, steelMat);
      wire.position.y = -0.19;
      const isBlue = (i + (cz > 0 ? 1 : 0)) % 3 === 0;
      const card = new THREE.Mesh(cardGeo, isBlue ? blueCardMat : yellowCardMat);
      card.position.y = -0.44;
      pivot.add(wire, card);
      insideGroup.add(pivot);
      stickyCardPivots.push(pivot);
      stickyCardAnchors.push({ x, y: polyH - 0.58, z: cz, rotY });
    }
  }

  // Instanced trapped pest specks on sticky cards (scales visibly with pestRiskPct)
  const MAX_SPECKS_PER_CARD = 8;
  const totalCardSpecks = stickyCardAnchors.length * MAX_SPECKS_PER_CARD;
  const speckGeo = new THREE.SphereGeometry(0.0065, 4, 4);
  const cardSpecks = new THREE.InstancedMesh(speckGeo, pestSpecMat, totalCardSpecks);
  cardSpecks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const speckOffsets: Array<{ cardIdx: number; ox: number; oy: number; oz: number; threshold: number }> = [];
  for (let c = 0; c < stickyCardAnchors.length; c++) {
    for (let s = 0; s < MAX_SPECKS_PER_CARD; s++) {
      const seed = (c * 31 + s * 17 + 7) % 100;
      speckOffsets.push({
        cardIdx: c,
        ox: ((seed % 11) / 10 - 0.5) * 0.09,
        oy: (((seed * 3) % 13) / 12 - 0.5) * 0.16,
        oz: s % 2 === 0 ? 0.004 : -0.004,
        threshold: (s + 0.5) / MAX_SPECKS_PER_CARD,
      });
    }
  }
  insideGroup.add(cardSpecks);

  // Flying micro-pests orbiting sticky cards & drawn toward pheromone trap when pestRiskPct rises
  const pestSwarmCount = 12;
  const pestSwarm = new THREE.InstancedMesh(speckGeo, pestSpecMat, pestSwarmCount);
  pestSwarm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  insideGroup.add(pestSwarm);

  // --- 1B. Delta Pheromone Trap for Tuta absoluta with Lure Vapor Wisps ---
  const trapPivot = new THREE.Group();
  trapPivot.position.set(0.0, polyH + 0.36, -0.75);
  const trapWire = new THREE.Mesh(wireGeo, steelMat);
  trapWire.position.y = -0.19;
  const trapGeo = new THREE.CylinderGeometry(0.11, 0.125, 0.28, 3, 1, true);
  const trapMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, side: THREE.DoubleSide });
  const trapBody = new THREE.Mesh(trapGeo, trapMat);
  trapBody.rotation.z = Math.PI / 2;
  trapBody.position.y = -0.34;
  // Dark glue liner plate + pheromone rubber septum lure
  const linerGeo = new THREE.PlaneGeometry(0.24, 0.15);
  const linerMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, side: THREE.DoubleSide });
  const liner = new THREE.Mesh(linerGeo, linerMat);
  liner.rotation.x = -Math.PI / 2;
  liner.position.y = -0.395;
  const lureGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.028, 8);
  const lureMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.28, roughness: 0.5 });
  const lure = new THREE.Mesh(lureGeo, lureMat);
  lure.position.y = -0.378;
  trapPivot.add(trapWire, trapBody, liner, lure);

  // Pheromone vapor wisps drifting out both open ends of the delta trap
  const wispGeo = new THREE.SphereGeometry(0.028, 7, 6);
  const trapWisps: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(wispGeo, wispMat);
    w.position.set(i % 2 === 0 ? 0.14 : -0.14, -0.36, 0);
    trapPivot.add(w);
    trapWisps.push(w);
  }
  insideGroup.add(trapPivot);

  // --- 1C. Bumblebee Pollination Hive Box + 8 Animated Foraging Bumblebees ---
  const hiveGroup = new THREE.Group();
  hiveGroup.position.set(0.42, 0.0, 2.15);
  hiveGroup.rotation.y = -0.35;
  const hiveStandGeo = new THREE.BoxGeometry(0.34, 0.34, 0.28);
  const hiveBoxGeo = new THREE.BoxGeometry(0.38, 0.25, 0.3);
  const hiveBandGeo = new THREE.BoxGeometry(0.392, 0.06, 0.312);
  const hiveRoofGeo = new THREE.BoxGeometry(0.41, 0.032, 0.33);
  const portGeo = new THREE.BoxGeometry(0.08, 0.026, 0.02);
  const rampGeo = new THREE.BoxGeometry(0.11, 0.012, 0.07);
  const ledGeo = new THREE.SphereGeometry(0.014, 8, 8);

  const hiveStand = new THREE.Mesh(hiveStandGeo, steelMat);
  hiveStand.position.y = 0.17;
  const hiveBox = new THREE.Mesh(hiveBoxGeo, whiteMat);
  hiveBox.position.y = 0.465;
  hiveBox.castShadow = true;
  const hiveBand = new THREE.Mesh(hiveBandGeo, hiveWoodMat);
  hiveBand.position.y = 0.48;
  const hiveRoof = new THREE.Mesh(hiveRoofGeo, hazardYellowMat);
  hiveRoof.position.y = 0.6;
  const port = new THREE.Mesh(portGeo, darkMat);
  port.position.set(0, 0.39, -0.155);
  const ramp = new THREE.Mesh(rampGeo, hiveWoodMat);
  ramp.position.set(0, 0.37, -0.185);
  ramp.rotation.x = 0.28;
  const hiveLed = new THREE.Mesh(ledGeo, hiveLedMat);
  hiveLed.position.set(0.15, 0.56, 0.155);
  hiveGroup.add(hiveStand, hiveBox, hiveBand, hiveRoof, port, ramp, hiveLed);
  insideGroup.add(hiveGroup);

  // Composite Bumblebees flying between hive entrance and all 4 tomato rows
  const beeBodyGeo = new THREE.CapsuleGeometry(0.014, 0.018, 4, 8);
  const beeStripeGeo = new THREE.CylinderGeometry(0.0148, 0.0148, 0.011, 8);
  const beeWingGeo = new THREE.PlaneGeometry(0.028, 0.012);
  const bees: BeeActor[] = [];
  for (let i = 0; i < 8; i++) {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(beeBodyGeo, beeBodyMat);
    body.rotation.x = Math.PI / 2;
    const stripe = new THREE.Mesh(beeStripeGeo, beeStripeMat);
    stripe.rotation.x = Math.PI / 2;
    const leftWing = new THREE.Mesh(beeWingGeo, wingMat);
    leftWing.position.set(-0.014, 0.014, 0.0);
    leftWing.rotation.x = -Math.PI / 2;
    const rightWing = new THREE.Mesh(beeWingGeo, wingMat);
    rightWing.position.set(0.014, 0.014, 0.0);
    rightWing.rotation.x = -Math.PI / 2;
    bg.add(body, stripe, leftWing, rightWing);
    insideGroup.add(bg);
    bees.push({
      group: bg,
      leftWing,
      rightWing,
      phase: (i / 8) * Math.PI * 2,
      speed: 0.72 + (i % 3) * 0.18,
      targetBed: i % bedXs.length,
      laneZ: -2.4 + (i % 4) * 1.55,
      radiusX: 0.32 + (i % 3) * 0.16,
      radiusZ: 0.56 + (i % 2) * 0.32,
      heightBase: 0.78 + (i % 3) * 0.22,
    });
  }

  // --- 1D. Drainage Lysimeter Tray + Graduated Clear Cylinder + Live Runoff & Screen ---
  const lysGroup = new THREE.Group();
  lysGroup.position.set(bedXs[Math.min(2, bedXs.length - 1)] + 0.14, 0.0, 2.05);
  const trayGeo = new THREE.BoxGeometry(0.46, 0.07, 0.3);
  const spoutGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8);
  const cylShellGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.32, 18, 1, true);
  const cylCapGeo = new THREE.RingGeometry(0.044, 0.059, 18);
  const cylGradTex = makeGraduatedCylinderTexture(anisotropy, disposables);
  const cylGradMat = new THREE.MeshBasicMaterial({
    map: cylGradTex,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cylGradGeo = new THREE.CylinderGeometry(0.057, 0.057, 0.29, 18, 1, true);
  const lysWaterGeo = new THREE.CylinderGeometry(0.049, 0.049, 0.27, 14);
  const lysRingGeo = new THREE.TorusGeometry(0.058, 0.008, 8, 18);

  const tray = new THREE.Mesh(trayGeo, steelMat);
  tray.position.y = 0.035;
  const spout = new THREE.Mesh(spoutGeo, brassMat);
  spout.rotation.z = Math.PI / 2 - 0.18;
  spout.position.set(0.24, 0.29, 0);
  const cylShell = new THREE.Mesh(cylShellGeo, clearGlassMat);
  cylShell.position.set(0.32, 0.16, 0);
  cylShell.renderOrder = 4;
  const cylGrad = new THREE.Mesh(cylGradGeo, cylGradMat);
  cylGrad.position.set(0.32, 0.16, 0);
  cylGrad.renderOrder = 5;
  const cylRim = new THREE.Mesh(cylCapGeo, steelMat);
  cylRim.rotation.x = -Math.PI / 2;
  cylRim.position.set(0.32, 0.322, 0);
  const lysWater = new THREE.Mesh(lysWaterGeo, waterMat);
  lysWater.position.set(0.32, 0.14, 0);
  lysWater.renderOrder = 3;
  const lysRing = new THREE.Mesh(lysRingGeo, lysRingMat);
  lysRing.rotation.x = Math.PI / 2;
  lysRing.position.set(0.32, 0.015, 0);

  // Digital Lysimeter mini-screen on slim post
  const lysScreenPostGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.42, 6);
  const lysScreenHousingGeo = new THREE.BoxGeometry(0.26, 0.15, 0.024);
  const lysScreenPlaneGeo = new THREE.PlaneGeometry(0.23, 0.125);
  const lysScreenPost = new THREE.Mesh(lysScreenPostGeo, steelMat);
  lysScreenPost.position.set(0.32, 0.21, -0.15);
  const lysScreenHousing = new THREE.Mesh(lysScreenHousingGeo, darkMat);
  lysScreenHousing.position.set(0.32, 0.44, -0.15);
  const lysLabel = createCanvasLabel(256, 128, anisotropy, disposables);
  const lysScreenMat = new THREE.MeshBasicMaterial({ map: lysLabel.tex });
  const lysScreenPlane = new THREE.Mesh(lysScreenPlaneGeo, lysScreenMat);
  lysScreenPlane.position.set(0.32, 0.44, -0.136);
  // Rotate so readable from the Inside camera (+Z)
  lysScreenHousing.position.set(0.32, 0.44, -0.12);
  lysScreenPlane.position.set(0.32, 0.44, -0.106);

  // Falling leachate drops & rising bubbles inside cylinder
  const dropGeo = new THREE.SphereGeometry(0.009, 6, 6);
  const lysDrops: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Mesh(dropGeo, dropMat);
    d.position.set(0.32, 0.28, 0);
    lysGroup.add(d);
    lysDrops.push(d);
  }
  const bubbleGeo = new THREE.SphereGeometry(0.006, 5, 5);
  const lysBubbles: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(bubbleGeo, rippleMat);
    b.position.set(0.32 + Math.cos(i * 1.4) * 0.022, 0.06, Math.sin(i * 1.4) * 0.022);
    lysGroup.add(b);
    lysBubbles.push(b);
  }
  // Surface ripple ring inside cylinder
  const smallRippleGeo = new THREE.RingGeometry(0.012, 0.022, 16);
  const lysRipple = new THREE.Mesh(smallRippleGeo, rippleMat);
  lysRipple.rotation.x = -Math.PI / 2;
  lysRipple.position.set(0.32, 0.2, 0);

  lysGroup.add(
    tray,
    spout,
    cylShell,
    cylGrad,
    cylRim,
    lysWater,
    lysRing,
    lysScreenPost,
    lysScreenHousing,
    lysScreenPlane,
    lysRipple,
  );
  insideGroup.add(lysGroup);

  // --- 1E. Disinfectant Entry Footbath Mat with Safety Rim & Animated Ripples ---
  const bathGroup = new THREE.Group();
  bathGroup.position.set(0.0, 0.0, polyD - 0.36);
  const bathRimGeo = new THREE.BoxGeometry(0.84, 0.032, 0.46);
  const bathTrimGeo = new THREE.BoxGeometry(0.88, 0.016, 0.5);
  const bathLiqGeo = new THREE.PlaneGeometry(0.74, 0.36);
  const bathTrim = new THREE.Mesh(bathTrimGeo, hazardYellowMat);
  bathTrim.position.y = 0.008;
  const bathRim = new THREE.Mesh(bathRimGeo, darkMat);
  bathRim.position.y = 0.016;
  const bathLiq = new THREE.Mesh(bathLiqGeo, footbathLiquidMat);
  bathLiq.rotation.x = -Math.PI / 2;
  bathLiq.position.y = 0.033;
  const bathRippleGeo = new THREE.RingGeometry(0.05, 0.072, 20);
  const bathRippleA = new THREE.Mesh(bathRippleGeo, rippleMat);
  bathRippleA.rotation.x = -Math.PI / 2;
  bathRippleA.position.set(-0.16, 0.036, 0);
  const bathRippleB = new THREE.Mesh(bathRippleGeo, rippleMat);
  bathRippleB.rotation.x = -Math.PI / 2;
  bathRippleB.position.set(0.18, 0.036, 0.04);
  bathGroup.add(bathTrim, bathRim, bathLiq, bathRippleA, bathRippleB);
  insideGroup.add(bathGroup);

  // --- 1F. Hanging PAR Quantum Light Sensor Bar with Live LED Strip & Display ---
  const parGroup = new THREE.Group();
  parGroup.position.set(0, polyH - 0.14, 0.85);
  const parBarGeo = new THREE.BoxGeometry(0.96, 0.036, 0.046);
  const parLedGeo = new THREE.BoxGeometry(0.82, 0.012, 0.052);
  const parCellGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.026, 14);
  const parCableGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.56, 4);
  const parBar = new THREE.Mesh(parBarGeo, steelMat);
  const parLed = new THREE.Mesh(parLedGeo, parLedMat);
  parLed.position.y = -0.015;
  const parCell = new THREE.Mesh(parCellGeo, whiteMat);
  parCell.position.y = 0.024;
  const parCableL = new THREE.Mesh(parCableGeo, steelMat);
  parCableL.position.set(-0.36, 0.28, 0);
  const parCableR = new THREE.Mesh(parCableGeo, steelMat);
  parCableR.position.set(0.36, 0.28, 0);

  const parLabel = createCanvasLabel(256, 128, anisotropy, disposables);
  const parScreenMat = new THREE.MeshBasicMaterial({ map: parLabel.tex });
  const parScreenBackGeo = new THREE.BoxGeometry(0.28, 0.14, 0.022);
  const parScreenGeo = new THREE.PlaneGeometry(0.255, 0.12);
  const parScreenBack = new THREE.Mesh(parScreenBackGeo, darkMat);
  parScreenBack.position.set(0, -0.085, 0.01);
  const parScreen = new THREE.Mesh(parScreenGeo, parScreenMat);
  parScreen.position.set(0, -0.085, 0.023);
  parGroup.add(parBar, parLed, parCell, parCableL, parCableR, parScreenBack, parScreen);
  insideGroup.add(parGroup);

  // --- 1G. Overhead Trellis Roller Hooks with Spinning Bobbins & Swaying Crop Twines ---
  const hookGeo = new THREE.TorusGeometry(0.026, 0.005, 6, 12);
  const bobbinGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.016, 10);
  const twineGeo = new THREE.CylinderGeometry(0.0028, 0.0028, 1.58, 4);
  const trellisBobbins: THREE.Mesh[] = [];
  const trellisTwines: THREE.Mesh[] = [];
  for (const bx of bedXs) {
    for (const hz of [-2.85, -1.0, 0.95, 2.85]) {
      const h = new THREE.Mesh(hookGeo, whiteMat);
      h.position.set(bx, polyH + 0.08, hz);
      const bob = new THREE.Mesh(bobbinGeo, hazardYellowMat);
      bob.rotation.x = Math.PI / 2;
      bob.position.set(bx, polyH + 0.08, hz);
      const tw = new THREE.Mesh(twineGeo, twineMat);
      tw.position.set(bx, polyH - 0.72, hz);
      insideGroup.add(h, bob, tw);
      trellisBobbins.push(bob);
      trellisTwines.push(tw);
    }
  }

  group.add(insideGroup);

  // =====================================================================
  // 2. OUTSIDE — PYRANOMETER, CUTAWAY RAIN GAUGE, EVAP PAN, POND & MARIGOLDS
  // =====================================================================
  const metX = polyW + 0.56;
  const metZ = polyD - 0.12;

  // --- 2A. Glass-Dome Solar Pyranometer with Live Photodiode Glow ---
  const pyArmGeo = new THREE.BoxGeometry(0.32, 0.022, 0.022);
  const pyShieldGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.024, 16);
  const pyPhotoGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12);
  const pyDomeGeo = new THREE.SphereGeometry(0.038, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const pyArm = new THREE.Mesh(pyArmGeo, steelMat);
  pyArm.position.set(metX + 0.14, 1.12, metZ);
  const pyShield = new THREE.Mesh(pyShieldGeo, whiteMat);
  pyShield.position.set(metX + 0.28, 1.14, metZ);
  const pyPhoto = new THREE.Mesh(pyPhotoGeo, pyPhotoMat);
  pyPhoto.position.set(metX + 0.28, 1.152, metZ);
  const pyDome = new THREE.Mesh(pyDomeGeo, clearGlassMat);
  pyDome.position.set(metX + 0.28, 1.152, metZ);
  pyDome.renderOrder = 4;
  group.add(pyArm, pyShield, pyPhoto, pyDome);

  // --- 2B. Live Weather Telemetry Board mounted on the Weather Mast ---
  const metLabel = createCanvasLabel(256, 192, anisotropy, disposables);
  const metBoardMat = new THREE.MeshBasicMaterial({ map: metLabel.tex });
  const metBoardBackGeo = new THREE.BoxGeometry(0.56, 0.42, 0.03);
  const metBoardPlaneGeo = new THREE.PlaneGeometry(0.52, 0.38);
  const metBoardGroup = new THREE.Group();
  metBoardGroup.position.set(metX - 0.16, 0.88, metZ + 0.16);
  metBoardGroup.rotation.y = 0.45;
  const metBoardBack = new THREE.Mesh(metBoardBackGeo, darkMat);
  const metBoardPlane = new THREE.Mesh(metBoardPlaneGeo, metBoardMat);
  metBoardPlane.position.z = 0.017;
  metBoardGroup.add(metBoardBack, metBoardPlane);
  group.add(metBoardGroup);

  // --- 2C. Cutaway Tipping-Bucket Rain Gauge with Animated See-Saw Bucket & Drops ---
  const rgGroup = new THREE.Group();
  rgGroup.position.set(metX + 0.32, 0.0, metZ + 0.42);
  const rgPostGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.4, 8);
  const rgBaseGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.04, 16);
  const rgBodyGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.26, 16, 1, true);
  const rgFunnelGeo = new THREE.CylinderGeometry(0.102, 0.028, 0.08, 16, 1, true);
  const rgBucketPivot = new THREE.Group();
  rgBucketPivot.position.y = 0.49;
  const rgBucketGeo = new THREE.BoxGeometry(0.115, 0.024, 0.045);
  const rgDividerGeo = new THREE.BoxGeometry(0.008, 0.046, 0.045);
  const rgBucket = new THREE.Mesh(rgBucketGeo, brassMat);
  const rgDivider = new THREE.Mesh(rgDividerGeo, steelMat);
  rgDivider.position.y = 0.014;
  rgBucketPivot.add(rgBucket, rgDivider);

  const rgPost = new THREE.Mesh(rgPostGeo, steelMat);
  rgPost.position.y = 0.2;
  const rgBase = new THREE.Mesh(rgBaseGeo, darkMat);
  rgBase.position.y = 0.4;
  const rgBody = new THREE.Mesh(rgBodyGeo, clearGlassMat);
  rgBody.position.y = 0.53;
  rgBody.renderOrder = 4;
  const rgFunnel = new THREE.Mesh(rgFunnelGeo, whiteMat);
  rgFunnel.position.y = 0.67;
  const rgLed = new THREE.Mesh(ledGeo, tipLedMat);
  rgLed.position.set(0, 0.415, 0.092);

  // Rain drops falling into the funnel
  const rgDrops: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const rd = new THREE.Mesh(dropGeo, dropMat);
    rd.position.set((i - 1.5) * 0.025, 0.78, 0);
    rgGroup.add(rd);
    rgDrops.push(rd);
  }
  rgGroup.add(rgPost, rgBase, rgBody, rgFunnel, rgBucketPivot, rgLed);
  group.add(rgGroup);

  // --- 2D. Class-A Stainless Evaporation Pan with Vapor Wisps & Rain Ripples ---
  const panGroup = new THREE.Group();
  panGroup.position.set(metX - 0.22, 0.0, metZ + 0.56);
  const panRimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.13, 20);
  const panWaterGeo = new THREE.CircleGeometry(0.262, 20);
  const panRim = new THREE.Mesh(panRimGeo, steelMat);
  panRim.position.y = 0.065;
  const panWater = new THREE.Mesh(panWaterGeo, panWaterMat);
  panWater.rotation.x = -Math.PI / 2;
  panWater.position.y = 0.115;

  const panRippleGeo = new THREE.RingGeometry(0.03, 0.045, 18);
  const panRipples: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const pr = new THREE.Mesh(panRippleGeo, rippleMat);
    pr.rotation.x = -Math.PI / 2;
    pr.position.set(i === 0 ? -0.07 : 0.08, 0.122, i === 0 ? 0.05 : -0.04);
    panGroup.add(pr);
    panRipples.push(pr);
  }
  const panWisps: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const pw = new THREE.Mesh(wispGeo, wispMat);
    pw.position.set(Math.cos(i * 1.6) * 0.09, 0.18, Math.sin(i * 1.6) * 0.09);
    panGroup.add(pw);
    panWisps.push(pw);
  }
  panGroup.add(panRim, panWater);
  group.add(panGroup);

  // --- 2E. Rainwater Bioswale / Retention Pond with Inflow Chute, Ripples & Staff Gauge ---
  const pondGroup = new THREE.Group();
  pondGroup.position.set(10.4, -1.24, 7.2);
  const pondBedGeo = new THREE.CircleGeometry(2.45, 28);
  const pondBedMat = new THREE.MeshStandardMaterial({ color: 0x203025, roughness: 0.96 });
  const pondBed = new THREE.Mesh(pondBedGeo, pondBedMat);
  pondBed.rotation.x = -Math.PI / 2;
  pondBed.position.y = 0.02;
  const pondWaterGeo = new THREE.CircleGeometry(2.2, 28);
  const pondWater = new THREE.Mesh(pondWaterGeo, pondWaterMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.y = 0.09;
  pondGroup.add(pondBed, pondWater);

  // Stormwater inflow concrete/stone chute angled from polyhouse side into the pond
  const chuteGeo = new THREE.BoxGeometry(1.65, 0.08, 0.34);
  const chuteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86, metalness: 0.08 });
  const chute = new THREE.Mesh(chuteGeo, chuteMat);
  chute.position.set(-2.35, 0.3, -1.15);
  chute.rotation.y = -0.45;
  chute.rotation.z = -0.22;
  const inflowStreamGeo = new THREE.BoxGeometry(1.58, 0.035, 0.22);
  const inflowStream = new THREE.Mesh(inflowStreamGeo, dropMat);
  inflowStream.position.set(-2.35, 0.35, -1.15);
  inflowStream.rotation.y = -0.45;
  inflowStream.rotation.z = -0.22;
  pondGroup.add(chute, inflowStream);

  // Animated splash/rain ripples on the pond surface
  const pondRippleGeo = new THREE.RingGeometry(0.18, 0.24, 24);
  const pondRipples: THREE.Mesh[] = [];
  const pondRippleCenters: Array<[number, number]> = [
    [-1.45, -0.72], // inflow splash point
    [-0.1, 0.35],
    [0.85, -0.45],
    [0.25, 1.05],
  ];
  for (const [rx, rz] of pondRippleCenters) {
    const r = new THREE.Mesh(pondRippleGeo, rippleMat);
    r.rotation.x = -Math.PI / 2;
    r.position.set(rx, 0.14, rz);
    pondGroup.add(r);
    pondRipples.push(r);
  }

  // Graduated vertical water-level Staff Gauge standing inside the pond
  const gaugePostGeo = new THREE.BoxGeometry(0.12, 0.88, 0.03);
  const gaugeTex = makeStaffGaugeTexture(anisotropy, disposables);
  const gaugeMat = new THREE.MeshBasicMaterial({ map: gaugeTex, side: THREE.DoubleSide });
  const gaugePost = new THREE.Mesh(gaugePostGeo, gaugeMat);
  gaugePost.position.set(-0.55, 0.42, 0.85);
  gaugePost.rotation.y = 0.5;
  pondGroup.add(gaugePost);

  // Smooth boulders edging the retention pond
  const rockGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x616b63, roughness: 0.88, metalness: 0.05 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 2.15 + (i % 3) * 0.18;
    const rk = new THREE.Mesh(rockGeo, rockMat);
    rk.position.set(Math.cos(a) * r, 0.08, Math.sin(a) * r);
    rk.scale.set(1.2, 0.55 + (i % 2) * 0.25, 0.9);
    rk.rotation.y = a;
    pondGroup.add(rk);
  }
  // Composite Wetland Reeds & Cattail Clumps pivoted at waterline
  const reedBladeGeo = new THREE.PlaneGeometry(0.048, 0.92, 1, 4);
  reedBladeGeo.translate(0, 0.46, 0);
  const rbPos = reedBladeGeo.attributes.position;
  for (let i = 0; i < rbPos.count; i++) {
    const ry = rbPos.getY(i);
    const t = ry / 0.92;
    rbPos.setX(i, rbPos.getX(i) * (1.0 - t * 0.88));
    rbPos.setZ(i, Math.pow(t, 2) * 0.24);
  }
  reedBladeGeo.computeVertexNormals();
  const reedBladeMat = new THREE.MeshStandardMaterial({
    color: 0x4d7c0f,
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const reedStalkGeo = new THREE.CylinderGeometry(0.008, 0.013, 1.05, 6);
  reedStalkGeo.translate(0, 0.525, 0);
  const cattailHeadGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.16, 8);
  const cattailMat = new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.96, metalness: 0.0 });
  const cattailSpikeGeo = new THREE.CylinderGeometry(0.0025, 0.004, 0.11, 5);
  const plumeGeo = new THREE.ConeGeometry(0.042, 0.22, 6);
  const plumeMat = new THREE.MeshStandardMaterial({ color: 0xc2b280, roughness: 0.92, metalness: 0.0 });

  const reeds: THREE.Group[] = [];
  for (let i = 0; i < 16; i++) {
    const a = 0.22 + i * 0.19;
    const rg = new THREE.Group();
    const rad = 1.92 + (i % 3) * 0.14;
    rg.position.set(Math.cos(a) * rad, 0.02, Math.sin(a) * rad);
    rg.rotation.y = a + i * 0.4;
    const hScale = 0.78 + (i % 4) * 0.16;
    rg.scale.setScalar(hScale);

    // 4 arching slender wetland leaf blades radiating organically
    for (let b = 0; b < 4; b++) {
      const bl = new THREE.Mesh(reedBladeGeo, reedBladeMat);
      bl.rotation.y = (b / 4) * Math.PI * 2 + i * 0.3;
      bl.rotation.x = 0.14 + (b % 2) * 0.12;
      bl.scale.set(0.85 + (b % 2) * 0.25, 0.72 + (b % 3) * 0.18, 1);
      rg.add(bl);
    }

    // Tall central stalk topped with velvety cattail head OR feathery tan seed plume
    const stalk = new THREE.Mesh(reedStalkGeo, reedBladeMat);
    rg.add(stalk);
    if (i % 2 === 0) {
      const head = new THREE.Mesh(cattailHeadGeo, cattailMat);
      head.position.y = 0.88;
      const spike = new THREE.Mesh(cattailSpikeGeo, plumeMat);
      spike.position.y = 1.01;
      rg.add(head, spike);
    } else {
      const plume = new THREE.Mesh(plumeGeo, plumeMat);
      plume.position.y = 1.04;
      rg.add(plume);
    }
    pondGroup.add(rg);
    reeds.push(rg);
  }
  group.add(pondGroup);

  // --- 2F. Real Marigold (Tagetes) Trap-Crop Borders: Pinnate Leaves + Ruffled Multi-Tier Blooms ---
  const marigoldLeafTex = createMarigoldLeafTexture(disposables, anisotropy);
  const marigoldLeafGeo = new THREE.PlaneGeometry(0.24, 0.26, 1, 2);
  marigoldLeafGeo.translate(0, 0.12, 0);
  const mlPos = marigoldLeafGeo.attributes.position;
  for (let i = 0; i < mlPos.count; i++) {
    const my = mlPos.getY(i);
    mlPos.setZ(i, Math.pow(my / 0.26, 2) * 0.085);
  }
  marigoldLeafGeo.computeVertexNormals();
  const marigoldLeafMat = new THREE.MeshStandardMaterial({
    map: marigoldLeafTex,
    color: 0xffffff,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.76,
    metalness: 0.02,
  });

  const stemGeo = new THREE.CylinderGeometry(0.006, 0.011, 0.22, 6);
  stemGeo.translate(0, 0.11, 0);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.82 });
  const calyxGeo = new THREE.CylinderGeometry(0.024, 0.01, 0.024, 8);
  const budGeo = new THREE.SphereGeometry(0.018, 6, 5);
  // Multi-tiered ruffled marigold petal rings
  const outerPetalGeo = new THREE.CylinderGeometry(0.06, 0.036, 0.022, 10);
  const midPetalGeo = new THREE.CylinderGeometry(0.044, 0.032, 0.026, 9);
  const crownPetalGeo = new THREE.DodecahedronGeometry(0.026, 0);

  const marigoldOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.68, metalness: 0.02 });
  const marigoldTangerineMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65, metalness: 0.02 });
  const marigoldGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.64, metalness: 0.02 });
  const marigoldHeartMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72, metalness: 0.02 });

  const marigoldGroups: THREE.Group[] = [];
  const borderCoords: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    borderCoords.push([-polyW + 0.38 + i * 0.38, polyD + 0.68]);
    borderCoords.push([1.18 + i * 0.38, polyD + 0.68]);
  }
  borderCoords.forEach(([mx, mz], idx) => {
    const mg = new THREE.Group();
    mg.position.set(mx, 0.0, mz);
    mg.rotation.y = idx * 0.83;
    const pScale = 0.86 + (idx % 4) * 0.1;
    mg.scale.setScalar(pScale);

    // Central woody-green stem + 2 branching side flower shoots
    const mainStem = new THREE.Mesh(stemGeo, stemMat);
    const shootL = new THREE.Mesh(stemGeo, stemMat);
    shootL.scale.set(0.7, 0.72, 0.7);
    shootL.rotation.z = 0.42;
    shootL.position.y = 0.05;
    const shootR = new THREE.Mesh(stemGeo, stemMat);
    shootR.scale.set(0.68, 0.64, 0.68);
    shootR.rotation.z = -0.38;
    shootR.position.y = 0.06;
    mg.add(mainStem, shootL, shootR);

    // 5 radiating feathery pinnate leaf sprays around the stem base
    for (let l = 0; l < 5; l++) {
      const leaf = new THREE.Mesh(marigoldLeafGeo, marigoldLeafMat);
      leaf.position.y = 0.015 + (l % 2) * 0.032;
      leaf.rotation.y = (l / 5) * Math.PI * 2 + idx * 0.25;
      leaf.rotation.x = 0.58 + (l % 2) * 0.18;
      leaf.scale.setScalar(0.88 + (l % 3) * 0.14);
      mg.add(leaf);
    }

    // Helper for a realistic ruffled multi-tier marigold blossom head
    const addBlossom = (bx: number, by: number, bz: number, s: number, variant: number) => {
      const bg = new THREE.Group();
      bg.position.set(bx, by, bz);
      bg.scale.setScalar(s);
      bg.rotation.set((variant - 1) * 0.2, variant * 0.9, 0);
      const outerMat = variant === 0 ? marigoldOrangeMat : variant === 1 ? marigoldTangerineMat : marigoldGoldMat;
      const midMat = variant === 0 ? marigoldTangerineMat : marigoldGoldMat;
      const calyx = new THREE.Mesh(calyxGeo, stemMat);
      calyx.position.y = -0.012;
      const outer = new THREE.Mesh(outerPetalGeo, outerMat);
      outer.position.y = 0.004;
      const mid = new THREE.Mesh(midPetalGeo, midMat);
      mid.position.y = 0.02;
      mid.rotation.y = 0.35;
      const crown = new THREE.Mesh(crownPetalGeo, variant === 2 ? marigoldTangerineMat : marigoldHeartMat);
      crown.position.y = 0.036;
      crown.scale.set(1.15, 0.72, 1.15);
      bg.add(calyx, outer, mid, crown);
      mg.add(bg);
    };

    const mainVariant = idx % 3;
    addBlossom(0, 0.22, 0, 1.0, mainVariant);
    addBlossom(-0.068, 0.195, 0.015, 0.68, (mainVariant + 1) % 3);

    // Unopened green side bud on right shoot
    const bud = new THREE.Mesh(budGeo, stemMat);
    bud.position.set(0.056, 0.19, -0.012);
    bud.scale.set(0.95, 1.25, 0.95);
    mg.add(bud);

    group.add(mg);
    marigoldGroups.push(mg);
  });

  // Outdoor butterflies / pollinator insects visiting marigold trap crops
  const bfWingGeo = new THREE.PlaneGeometry(0.068, 0.052);
  const butterflies: ButterflyActor[] = [];
  for (let i = 0; i < 6; i++) {
    const bfg = new THREE.Group();
    const lw = new THREE.Mesh(bfWingGeo, i % 2 === 0 ? butterflyOrangeMat : beeBodyMat);
    lw.position.x = -0.032;
    lw.rotation.x = -Math.PI / 2;
    const rw = new THREE.Mesh(bfWingGeo, i % 2 === 0 ? butterflyOrangeMat : beeBodyMat);
    rw.position.x = 0.032;
    rw.rotation.x = -Math.PI / 2;
    bfg.add(lw, rw);
    group.add(bfg);
    butterflies.push({
      group: bfg,
      leftWing: lw,
      rightWing: rw,
      phase: i * 1.1,
      speed: 0.9 + (i % 3) * 0.25,
      centerX: i < 3 ? -3.45 + i * 0.95 : 2.3 + (i - 3) * 0.95,
      centerZ: polyD + 0.72,
      ampX: 0.78,
      ampZ: 0.28,
    });
  }

  disposables.push(
    cardGeo,
    wireGeo,
    speckGeo,
    trapGeo,
    trapMat,
    linerGeo,
    linerMat,
    lureGeo,
    lureMat,
    wispGeo,
    hiveStandGeo,
    hiveBoxGeo,
    hiveBandGeo,
    hiveRoofGeo,
    portGeo,
    rampGeo,
    ledGeo,
    beeBodyGeo,
    beeStripeGeo,
    beeWingGeo,
    trayGeo,
    spoutGeo,
    cylShellGeo,
    cylCapGeo,
    cylGradGeo,
    cylGradMat,
    lysWaterGeo,
    lysRingGeo,
    lysScreenPostGeo,
    lysScreenHousingGeo,
    lysScreenPlaneGeo,
    lysScreenMat,
    dropGeo,
    bubbleGeo,
    smallRippleGeo,
    bathRimGeo,
    bathTrimGeo,
    bathLiqGeo,
    bathRippleGeo,
    parBarGeo,
    parLedGeo,
    parCellGeo,
    parCableGeo,
    parScreenBackGeo,
    parScreenGeo,
    parScreenMat,
    hookGeo,
    bobbinGeo,
    twineGeo,
    pyArmGeo,
    pyShieldGeo,
    pyPhotoGeo,
    pyDomeGeo,
    metBoardBackGeo,
    metBoardPlaneGeo,
    metBoardMat,
    rgPostGeo,
    rgBaseGeo,
    rgBodyGeo,
    rgFunnelGeo,
    rgBucketGeo,
    rgDividerGeo,
    panRimGeo,
    panWaterGeo,
    panRippleGeo,
    pondBedGeo,
    pondBedMat,
    pondWaterGeo,
    pondWaterMat,
    panWaterMat,
    chuteGeo,
    chuteMat,
    inflowStreamGeo,
    pondRippleGeo,
    gaugePostGeo,
    gaugeMat,
    rockGeo,
    rockMat,
    reedBladeGeo,
    reedBladeMat,
    reedStalkGeo,
    cattailHeadGeo,
    cattailMat,
    cattailSpikeGeo,
    plumeGeo,
    plumeMat,
    marigoldLeafGeo,
    marigoldLeafMat,
    stemGeo,
    stemMat,
    calyxGeo,
    budGeo,
    outerPetalGeo,
    midPetalGeo,
    crownPetalGeo,
    marigoldOrangeMat,
    marigoldTangerineMat,
    marigoldGoldMat,
    marigoldHeartMat,
    bfWingGeo,
  );

  // Live animation state accumulators
  let animTime = 0;
  let bucketPhase = 0;
  let lastBucketSign = 1;
  let tipFlash = 0;
  let labelTimer = 0.5; // force immediate initial canvas draw
  let panEvapOffset = 0;
  let bobbinAngle = 0;

  const updateReadouts = (ctx: CeaEcologyContext) => {
    // 1. Lysimeter Digital Readout
    {
      const c = lysLabel.ctx;
      c.fillStyle = '#0f172a';
      c.fillRect(0, 0, 256, 128);
      const status =
        ctx.leachatePct < 16 ? 'LOW LEACH' : ctx.leachatePct > 34 ? 'OVER-FLUSH' : 'ON TARGET';
      const statusColor =
        ctx.leachatePct < 16 ? '#fbbf24' : ctx.leachatePct > 34 ? '#f87171' : '#34d399';
      c.strokeStyle = statusColor;
      c.lineWidth = 4;
      c.strokeRect(4, 4, 248, 120);

      c.fillStyle = '#94a3b8';
      c.font = 'bold 16px monospace';
      c.fillText('LYSIMETER RUNOFF', 16, 26);

      c.fillStyle = '#f8fafc';
      c.font = 'bold 38px monospace';
      c.fillText(`${ctx.leachatePct}%`, 16, 72);

      c.fillStyle = statusColor;
      c.font = 'bold 17px monospace';
      c.fillText(status, 118, 66);

      c.fillStyle = '#38bdf8';
      c.font = 'bold 16px monospace';
      c.fillText(`EC ${ctx.ecDsM.toFixed(1)} · ${ctx.drainageMmHr.toFixed(1)} mm/h`, 16, 108);
      lysLabel.tex.needsUpdate = true;
    }

    // 2. PAR Quantum Bar Readout
    {
      const c = parLabel.ctx;
      c.fillStyle = '#0f172a';
      c.fillRect(0, 0, 256, 128);
      c.strokeStyle = ctx.parUmol > 450 ? '#facc15' : ctx.parUmol > 120 ? '#34d399' : '#64748b';
      c.lineWidth = 4;
      c.strokeRect(4, 4, 248, 120);

      c.fillStyle = '#94a3b8';
      c.font = 'bold 16px monospace';
      c.fillText('CANOPY PAR SENSOR', 16, 28);

      c.fillStyle = '#fef08a';
      c.font = 'bold 36px monospace';
      c.fillText(`${Math.round(ctx.parUmol)} µmol`, 16, 74);

      c.fillStyle = '#cbd5e1';
      c.font = 'bold 16px monospace';
      c.fillText(`DLI ${ctx.dliMolSqM.toFixed(1)} · DIF ${ctx.difC >= 0 ? '+' : ''}${ctx.difC}°`, 16, 108);
      parLabel.tex.needsUpdate = true;
    }

    // 3. Outdoor Weather Station Telemetry Board
    {
      const c = metLabel.ctx;
      const evapMmHr = THREE.MathUtils.clamp(
        (ctx.solarWm2 / 900) * 0.65 + Math.max(0, ctx.tempC - 18) * 0.03 + ctx.windMs * 0.04,
        0.04,
        1.25,
      );
      const pondPct = Math.round(THREE.MathUtils.clamp(38 + ctx.rainMmHr * 3.8, 35, 99));
      c.fillStyle = '#0b1324';
      c.fillRect(0, 0, 256, 192);
      c.strokeStyle = ctx.rainMmHr > 0.2 ? '#38bdf8' : '#22c55e';
      c.lineWidth = 4;
      c.strokeRect(4, 4, 248, 184);

      c.fillStyle = '#e2e8f0';
      c.font = 'bold 18px monospace';
      c.fillText('AGRO-MET STATION', 16, 28);
      c.fillStyle = '#334155';
      c.fillRect(16, 36, 224, 2);

      c.font = 'bold 18px monospace';
      c.fillStyle = '#fde047';
      c.fillText(`SOLAR: ${Math.round(ctx.solarWm2)} W/m²`, 16, 66);
      c.fillStyle = ctx.rainMmHr > 0.2 ? '#38bdf8' : '#94a3b8';
      c.fillText(`RAIN : ${ctx.rainMmHr.toFixed(1)} mm/h`, 16, 98);
      c.fillStyle = '#a5f3fc';
      c.fillText(`EVAP : ${evapMmHr.toFixed(2)} mm/h`, 16, 130);
      c.fillStyle = '#34d399';
      c.fillText(`POND : ${pondPct}% FULL`, 16, 162);
      metLabel.tex.needsUpdate = true;
    }
  };

  const update = (ctx: CeaEcologyContext) => {
    const dt = Math.min(0.05, Math.max(0.001, ctx.delta));
    const speedFactor = ctx.isPlaying ? 1.0 : 0.22;
    animTime += dt * speedFactor;

    insideGroup.visible = ctx.showPolyhouse && !ctx.isOpenFurrow;
    lysGroup.visible = !ctx.isNft;

    // Throttled live canvas texture updates (~4 Hz)
    labelTimer += dt;
    if (labelTimer >= 0.25) {
      labelTimer = 0;
      updateReadouts(ctx);
    }

    const airFlow =
      (ctx.fansActive ? 1.4 : 0) + (ctx.hafActive ? 0.9 : 0) + Math.min(2.0, ctx.windMs * 0.25);

    // -----------------------------------------------------------------
    // A. Sticky Cards sway + Live Trapped Pest Specks + Flying Swarm
    // -----------------------------------------------------------------
    const pestRatio = THREE.MathUtils.clamp((ctx.pestRiskPct - 8) / 72, 0.05, 1.0);
    for (let i = 0; i < stickyCardPivots.length; i++) {
      const swayAmp = 0.035 + airFlow * 0.032;
      stickyCardPivots[i].rotation.z = Math.sin(animTime * (1.5 + airFlow * 0.6) + i * 0.9) * swayAmp;
    }

    for (let i = 0; i < speckOffsets.length; i++) {
      const sp = speckOffsets[i];
      const anchor = stickyCardAnchors[sp.cardIdx];
      const pivotZ = stickyCardPivots[sp.cardIdx].rotation.z;
      const visible = sp.threshold <= pestRatio;
      if (visible) {
        _vec3.set(
          anchor.x + Math.sin(pivotZ) * 0.44 + sp.ox * Math.cos(anchor.rotY),
          anchor.y + sp.oy,
          anchor.z + sp.oz - sp.ox * Math.sin(anchor.rotY),
        );
        _scale.set(1, 1, 1);
      } else {
        _vec3.set(0, -10, 0);
        _scale.set(0.001, 0.001, 0.001);
      }
      _quat.identity();
      _mat4.compose(_vec3, _quat, _scale);
      cardSpecks.setMatrixAt(i, _mat4);
    }
    cardSpecks.instanceMatrix.needsUpdate = true;

    // Animated micro-pests orbiting sticky cards & pheromone trap
    const activeSwarm = Math.round(pestRatio * pestSwarmCount);
    for (let i = 0; i < pestSwarmCount; i++) {
      if (i < activeSwarm) {
        if (i < 4) {
          // Drawn around Tuta absoluta pheromone trap
          const a = animTime * (2.2 + i * 0.3) + i * 1.6;
          _vec3.set(
            Math.cos(a) * (0.24 + (i % 2) * 0.1),
            1.54 + Math.sin(a * 1.7) * 0.09,
            -0.55 + Math.sin(a) * 0.22,
          );
        } else {
          const anchor = stickyCardAnchors[(i - 4) % stickyCardAnchors.length];
          const a = animTime * (2.5 + (i % 3) * 0.4) + i;
          _vec3.set(
            anchor.x + Math.cos(a) * 0.16,
            anchor.y + Math.sin(a * 1.5) * 0.13,
            anchor.z + Math.sin(a) * 0.14,
          );
        }
        _scale.set(1.15, 1.15, 1.15);
      } else {
        _vec3.set(0, -10, 0);
        _scale.set(0.001, 0.001, 0.001);
      }
      _quat.identity();
      _mat4.compose(_vec3, _quat, _scale);
      pestSwarm.setMatrixAt(i, _mat4);
    }
    pestSwarm.instanceMatrix.needsUpdate = true;

    // Delta trap sway + pulsing pheromone vapor wisps
    trapPivot.rotation.z = Math.sin(animTime * (1.2 + airFlow * 0.4)) * (0.04 + airFlow * 0.025);
    for (let i = 0; i < trapWisps.length; i++) {
      const p = ((animTime * 0.55 + i * 0.25) % 1);
      const dir = i % 2 === 0 ? 1 : -1;
      trapWisps[i].position.set(dir * (0.14 + p * 0.24), -0.35 + p * 0.12, Math.sin(p * 6 + i) * 0.04);
      const sc = 0.45 + p * 1.4;
      trapWisps[i].scale.set(sc, sc, sc);
      trapWisps[i].visible = ctx.tempC > 14;
    }

    // -----------------------------------------------------------------
    // B. Bumblebees Foraging From Hive Across All 4 Tomato Rows
    // -----------------------------------------------------------------
    const beeActive = ctx.isDay && ctx.tempC > 12 && ctx.tempC < 34;
    hiveLedMat.color.setHex(!ctx.isDay ? 0x334155 : ctx.fruitSetPct >= 75 ? 0x22c55e : 0xf59e0b);
    hiveLedMat.emissive.setHex(!ctx.isDay ? 0x0f172a : ctx.fruitSetPct >= 75 ? 0x22c55e : 0xf59e0b);
    hiveLedMat.emissiveIntensity = ctx.isDay ? 0.65 + Math.sin(animTime * 4) * 0.25 : 0.1;

    for (let i = 0; i < bees.length; i++) {
      const b = bees[i];
      b.group.visible = beeActive || i < 2;
      const t = animTime * b.speed + b.phase;
      const bx = bedXs[b.targetBed];
      // Cruise smoothly between the hive entrance and tomato flowers
      const forageCycle = (Math.sin(t * 0.42) + 1) * 0.5; // 0 = near hive, 1 = pollinating row
      const x = THREE.MathUtils.lerp(
        0.36,
        bx + Math.cos(t * 1.6) * b.radiusX,
        beeActive ? forageCycle : 0.08,
      );
      const z = THREE.MathUtils.lerp(
        1.25,
        b.laneZ + Math.sin(t * 1.3) * b.radiusZ,
        beeActive ? forageCycle : 0.08,
      );
      const y = THREE.MathUtils.lerp(
        0.44,
        b.heightBase + Math.sin(t * 3.1) * 0.14,
        beeActive ? forageCycle : 0.12,
      );
      const dx = x - b.group.position.x;
      const dz = z - b.group.position.z;
      b.group.position.set(x, y, z);
      if (dx * dx + dz * dz > 1e-6) {
        b.group.rotation.y = Math.atan2(dx, dz);
      }
      const flap = Math.sin(animTime * 52 + i * 2.1) * 0.72;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // -----------------------------------------------------------------
    // C. Lysimeter Runoff Level, Falling Drops, Bubbles & Status Ring
    // -----------------------------------------------------------------
    const drainFrac = THREE.MathUtils.clamp(0.18 + ctx.leachatePct / 72, 0.16, 0.92);
    lysWater.scale.y = drainFrac;
    const waterTopY = 0.02 + drainFrac * 0.27;
    lysWater.position.y = 0.02 + drainFrac * 0.135;

    const ringHex = ctx.leachatePct < 16 ? 0xfbbf24 : ctx.leachatePct > 34 ? 0xf87171 : 0x10b981;
    lysRingMat.color.setHex(ringHex);
    lysRingMat.emissive.setHex(ringHex);
    lysRingMat.emissiveIntensity = ctx.irrigationActive || ctx.drainageMmHr > 0.05 ? 0.95 : 0.3;

    const isDraining = ctx.drainageMmHr > 0.02 || ctx.irrigationActive;
    const dropRate = isDraining ? 1.4 + ctx.drainageMmHr * 0.85 : 0;
    for (let i = 0; i < lysDrops.length; i++) {
      lysDrops[i].visible = isDraining;
      if (isDraining) {
        const p = (animTime * dropRate + i * 0.25) % 1;
        lysDrops[i].position.set(0.32, THREE.MathUtils.lerp(0.295, waterTopY, p * p), 0);
      }
    }
    for (let i = 0; i < lysBubbles.length; i++) {
      lysBubbles[i].visible = isDraining;
      if (isDraining) {
        const p = (animTime * (0.9 + i * 0.14) + i * 0.2) % 1;
        lysBubbles[i].position.y = THREE.MathUtils.lerp(0.03, waterTopY - 0.01, p);
      }
    }
    lysRipple.visible = isDraining;
    if (isDraining) {
      const rp = (animTime * 2.2) % 1;
      lysRipple.position.y = waterTopY + 0.004;
      const rs = 0.6 + rp * 1.4;
      lysRipple.scale.set(rs, rs, rs);
    }

    // -----------------------------------------------------------------
    // D. Entry Disinfectant Footbath Ripples & PAR Sensor LED Strip
    // -----------------------------------------------------------------
    const rA = (animTime * 0.8) % 1;
    const rB = (animTime * 0.8 + 0.5) % 1;
    bathRippleA.scale.set(0.6 + rA * 1.8, 0.6 + rA * 1.8, 1);
    bathRippleB.scale.set(0.6 + rB * 1.8, 0.6 + rB * 1.8, 1);

    const parNorm = THREE.MathUtils.clamp(ctx.parUmol / 950, 0, 1);
    _color.setHSL(THREE.MathUtils.lerp(0.58, 0.13, parNorm), 0.9, 0.55);
    parLedMat.color.copy(_color);
    parLedMat.emissive.copy(_color);
    parLedMat.emissiveIntensity = 0.25 + parNorm * 1.15;

    // -----------------------------------------------------------------
    // E. Overhead Trellis Roller Bobbins & Swaying Vertical Crop Twines
    // -----------------------------------------------------------------
    if (ctx.isPlaying) {
      bobbinAngle += dt * (0.12 + ctx.growthProgress * 0.25);
    }
    for (let i = 0; i < trellisBobbins.length; i++) {
      trellisBobbins[i].rotation.y = bobbinAngle + i * 0.4;
      trellisTwines[i].rotation.z = Math.sin(animTime * (1.2 + airFlow * 0.5) + i * 0.7) * (0.015 + airFlow * 0.018);
    }

    // -----------------------------------------------------------------
    // F. Exterior Pyranometer Photodiode Glow
    // -----------------------------------------------------------------
    const solNorm = THREE.MathUtils.clamp(ctx.solarWm2 / 1000, 0, 1);
    pyPhotoMat.emissiveIntensity = ctx.isDay ? 0.25 + solNorm * 1.25 : 0.05;

    // -----------------------------------------------------------------
    // G. Cutaway Tipping-Bucket Rain Gauge (Visible See-Saw + Pulse LED)
    // -----------------------------------------------------------------
    const isRaining = ctx.rainMmHr > 0.15;
    if (isRaining) {
      bucketPhase += dt * (0.8 + ctx.rainMmHr * 0.16) * speedFactor;
      const s = Math.sin(bucketPhase);
      rgBucketPivot.rotation.z = THREE.MathUtils.clamp(s * 1.8, -0.38, 0.38);
      const sign = s >= 0 ? 1 : -1;
      if (sign !== lastBucketSign) {
        lastBucketSign = sign;
        tipFlash = 1.0;
      }
    } else {
      // Gentle idle rest tilt
      rgBucketPivot.rotation.z = THREE.MathUtils.damp(rgBucketPivot.rotation.z, 0.24, 4, dt);
    }
    tipFlash = Math.max(0, tipFlash - dt * 3.2);
    tipLedMat.emissiveIntensity = 0.15 + tipFlash * 1.65;

    for (let i = 0; i < rgDrops.length; i++) {
      rgDrops[i].visible = isRaining;
      if (isRaining) {
        const p = (animTime * 2.8 + i * 0.25) % 1;
        rgDrops[i].position.y = THREE.MathUtils.lerp(0.95, 0.65, p);
      }
    }

    // -----------------------------------------------------------------
    // H. Class-A Evaporation Pan (Dynamic Level, Vapor Wisps & Ripples)
    // -----------------------------------------------------------------
    const evapDrive = ctx.isDay && !isRaining ? THREE.MathUtils.clamp((ctx.solarWm2 - 150) / 700, 0, 1) : 0;
    const targetEvapOffset = isRaining ? 0.015 : -evapDrive * 0.025;
    panEvapOffset = THREE.MathUtils.damp(panEvapOffset, targetEvapOffset, 1.5, dt);
    panWater.position.y = 0.105 + panEvapOffset;

    for (let i = 0; i < panRipples.length; i++) {
      panRipples[i].visible = isRaining;
      if (isRaining) {
        const p = (animTime * (1.8 + i * 0.5) + i * 0.5) % 1;
        panRipples[i].position.y = panWater.position.y + 0.005;
        const sc = 0.6 + p * 2.5;
        panRipples[i].scale.set(sc, sc, 1);
      }
    }
    for (let i = 0; i < panWisps.length; i++) {
      panWisps[i].visible = evapDrive > 0.08;
      if (evapDrive > 0.08) {
        const p = (animTime * 0.55 + i * 0.25) % 1;
        panWisps[i].position.set(
          Math.cos(i * 1.6 + animTime * 0.5) * 0.09,
          0.13 + p * 0.28,
          Math.sin(i * 1.6 + animTime * 0.5) * 0.09,
        );
        const sc = (0.4 + p * 1.5) * (0.6 + evapDrive * 0.6);
        panWisps[i].scale.set(sc, sc, sc);
      }
    }

    // -----------------------------------------------------------------
    // I. Rainwater Retention Pond (Lift, Inflow Stream, Ripples & Reeds)
    // -----------------------------------------------------------------
    const rainLift = THREE.MathUtils.clamp(ctx.rainMmHr * 0.011, 0, 0.18);
    const pondY = 0.09 + rainLift + Math.sin(animTime * 1.6) * 0.006;
    pondWater.position.y = pondY;
    inflowStream.visible = isRaining;

    // Live PBR water shader uniforms for pond & Class-A evaporation pan
    const rainNorm = THREE.MathUtils.clamp(ctx.rainMmHr / 6.5, 0, 1);
    const windNorm = THREE.MathUtils.clamp(ctx.windMs / 4.0, 0.15, 1.5);
    pondWaterUniforms.uTime.value = animTime;
    pondWaterUniforms.uRain.value = rainNorm;
    pondWaterUniforms.uWind.value = windNorm;
    panWaterUniforms.uTime.value = animTime;
    panWaterUniforms.uRain.value = rainNorm;
    panWaterUniforms.uWind.value = windNorm * 0.65;
    if (ctx.sunDir) {
      pondWaterUniforms.uSunDir.value.copy(ctx.sunDir);
      panWaterUniforms.uSunDir.value.copy(ctx.sunDir);
    }
    if (ctx.skyColor) {
      pondWaterUniforms.uSkyColor.value.copy(ctx.skyColor);
      panWaterUniforms.uSkyColor.value.copy(ctx.skyColor);
    } else {
      _color.setHex(ctx.isDay ? 0x6ea8c9 : 0x13222c);
      pondWaterUniforms.uSkyColor.value.copy(_color);
      panWaterUniforms.uSkyColor.value.copy(_color);
    }

    for (let i = 0; i < pondRipples.length; i++) {
      const showRipple = i === 0 ? true : isRaining;
      pondRipples[i].visible = showRipple;
      if (showRipple) {
        const rate = i === 0 ? (isRaining ? 1.8 : 0.45) : 1.5 + i * 0.22;
        const p = (animTime * rate + i * 0.31) % 1;
        pondRipples[i].position.y = pondY + 0.01;
        const sc = 0.45 + p * (isRaining ? 2.4 : 1.5);
        pondRipples[i].scale.set(sc, sc, 1);
      }
    }
    const wetFactor = THREE.MathUtils.clamp(ctx.rainMmHr / 6, 0, 1);
    reedBladeMat.roughness = 0.72 - wetFactor * 0.32;
    marigoldLeafMat.roughness = 0.76 - wetFactor * 0.34;
    const windSway = 0.045 + Math.min(0.18, ctx.windMs * 0.025);
    for (let i = 0; i < reeds.length; i++) {
      reeds[i].rotation.z = (i % 2 === 0 ? 1 : -1) * 0.04 + Math.sin(animTime * (1.8 + ctx.windMs * 0.25) + i) * windSway;
    }

    // -----------------------------------------------------------------
    // J. Swaying Marigold Trap Crops & Outdoor Hover-Butterflies
    // -----------------------------------------------------------------
    for (let i = 0; i < marigoldGroups.length; i++) {
      marigoldGroups[i].rotation.z = Math.sin(animTime * (2.0 + ctx.windMs * 0.2) + i * 0.65) * (windSway * 0.7);
    }

    for (let i = 0; i < butterflies.length; i++) {
      const bf = butterflies[i];
      bf.group.visible = ctx.isDay && !isRaining;
      if (bf.group.visible) {
        const t = animTime * bf.speed + bf.phase;
        const nx = bf.centerX + Math.sin(t * 0.85) * bf.ampX;
        const nz = bf.centerZ + Math.cos(t * 1.15) * bf.ampZ;
        const ny = 0.34 + Math.sin(t * 2.4) * 0.12;
        const dx = nx - bf.group.position.x;
        const dz = nz - bf.group.position.z;
        bf.group.position.set(nx, ny, nz);
        if (dx * dx + dz * dz > 1e-6) {
          bf.group.rotation.y = Math.atan2(dx, dz);
        }
        const fl = Math.sin(animTime * 16 + i * 1.7) * 0.85;
        bf.leftWing.rotation.z = fl;
        bf.rightWing.rotation.z = -fl;
      }
    }
  };

  return { group, update };
}
