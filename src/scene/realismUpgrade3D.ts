import * as THREE from 'three';
import { createMultiBladeGrassGeometry } from './worldAndBotany3D';
import { attachPbrWaterShader } from './graphicsShaders3D';

/**
 * High-craft photorealism upgrade layer for Krushi Gurukul:
 * - Procedural weathered crushed-gravel & concrete curb PBR texture sets
 * - Dynamic rain wetness, sky-reflecting puddles, raindrop ripples & eave drip splashes
 * - Real plumbing/mechanical micro-hardware (flanged bulkheads, ball valves, pressure gauges,
 *   pump isolation plinth, electrical SCADA breaker box, flex conduit, gutter brackets,
 *   door hinges/threshold ramp, curtain hand-crank, mast guy-wires with turnbuckles)
 * - Lived-in working farm staging corner (wooden pallet, fertilizer sacks, harvest crates
 *   with ripe tomatoes, spare coiled drip-tape reel, galvanized watering can)
 * - Instanced wild grass/weed tufts & scattered gravel stones along curb seams
 * - Distant agricultural valley silhouettes (neighboring shade-net house & water tower)
 */

export interface RealismUpgradeContext {
  rainMmHr: number;
  irrigationActive: boolean;
  flowLph: number;
  windMs: number;
  sunDayFactor: number;
  isDay: boolean;
  fansActive: boolean;
  ventOpen: boolean;
  showPolyhouse: boolean;
  isOpenFurrow: boolean;
  isPlaying: boolean;
  sunDir?: THREE.Vector3;
  skyColor?: THREE.Color;
}

export interface RealismUpgradeRig {
  group: THREE.Group;
  gravelMaps: {
    map: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };
  curbMaps: {
    map: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };
  update: (delta: number, elapsed: number, ctx: RealismUpgradeContext) => void;
  getWetness: () => number;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGravelPbrMaps(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
) {
  const size = 256;
  const rand = seededRandom(4409);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightData = new Float32Array(size * size);

  cCtx.fillStyle = '#242c26';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#ebebeb';
  rCtx.fillRect(0, 0, size, size);

  // Fine compacted earth grit base
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const shade = Math.floor(30 + rand() * 34);
    const gBoost = Math.floor(rand() * 8);
    cCtx.fillStyle = `rgb(${shade}, ${shade + gBoost}, ${shade + 1})`;
    cCtx.fillRect(x, y, 2, 2);
  }

  // Individual angular crushed stones with wrapped tiling
  for (let i = 0; i < 980; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rx = 1.6 + rand() * 3.8;
    const ry = 1.3 + rand() * 3.1;
    const rot = rand() * Math.PI;
    const lum = Math.floor(54 + rand() * 58);
    const warm = Math.floor((rand() - 0.5) * 16);
    const col = `rgb(${Math.min(255, lum + warm)}, ${Math.min(255, lum + 3)}, ${Math.max(20, lum - warm * 0.5)})`;
    const rVal = Math.floor(175 + rand() * 72);

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = cx + ox;
        const py = cy + oy;
        if (px < -6 || px > size + 6 || py < -6 || py > size + 6) continue;
        cCtx.save();
        cCtx.translate(px, py);
        cCtx.rotate(rot);
        cCtx.fillStyle = 'rgba(8, 12, 10, 0.45)';
        cCtx.beginPath();
        cCtx.ellipse(0.9, 1.0, rx, ry, 0, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.fillStyle = col;
        cCtx.beginPath();
        cCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        cCtx.fill();
        cCtx.restore();

        rCtx.save();
        rCtx.translate(px, py);
        rCtx.rotate(rot);
        rCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
        rCtx.beginPath();
        rCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        rCtx.fill();
        rCtx.restore();
      }
    }

    const ix = Math.floor(cx);
    const iy = Math.floor(cy);
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const dist = Math.hypot(dx / rx, dy / ry);
        if (dist <= 1) {
          const tx = (ix + dx + size) % size;
          const ty = (iy + dy + size) % size;
          heightData[ty * size + tx] = Math.max(heightData[ty * size + tx], 1 - dist * dist);
        }
      }
    }
  }

  // Convert height field to tangent-space normal map
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hL = heightData[y * size + ((x - 1 + size) % size)];
      const hR = heightData[y * size + ((x + 1) % size)];
      const hU = heightData[((y - 1 + size) % size) * size + x];
      const hD = heightData[((y + 1) % size) * size + x];
      const nx = (hL - hR) * strength;
      const ny = (hU - hD) * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.floor(((nx / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.floor(((ny / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.floor(((nz / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(4, anisotropy);

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(6, 5);
  normalMap.anisotropy = Math.min(4, anisotropy);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 5);
  roughnessMap.anisotropy = Math.min(4, anisotropy);

  disposables.push(map, normalMap, roughnessMap);
  return { map, normalMap, roughnessMap };
}

function createWeatheredConcreteCurbMaps(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
) {
  const w = 256;
  const h = 64;
  const rand = seededRandom(8813);

  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const cCtx = cCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;

  cCtx.fillStyle = '#535d56';
  cCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, w, h);

  // Subtle green-brown damp moss band along lower concrete edge
  const mossGrad = cCtx.createLinearGradient(0, 0, 0, h);
  mossGrad.addColorStop(0.0, 'rgba(130, 140, 132, 0.18)');
  mossGrad.addColorStop(0.55, 'rgba(55, 65, 58, 0.08)');
  mossGrad.addColorStop(1.0, 'rgba(34, 52, 32, 0.58)');
  cCtx.fillStyle = mossGrad;
  cCtx.fillRect(0, 0, w, h);

  // Aggregate pitting & hairline weathering
  for (let i = 0; i < 650; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rad = 0.7 + rand() * 1.9;
    const v = Math.floor(45 + rand() * 75);
    cCtx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 1}, 0.28)`;
    cCtx.fillRect(x, y, rad, rad);
    const rv = Math.floor(170 + rand() * 75);
    rCtx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.45)`;
    rCtx.fillRect(x, y, rad * 1.4, rad * 1.4);
  }

  // Faint vertical rain runoff streaks
  for (let i = 0; i < 18; i++) {
    const x = rand() * w;
    const sw = 2 + rand() * 4;
    cCtx.fillStyle = 'rgba(26, 36, 26, 0.18)';
    cCtx.fillRect(x, 0, sw, h);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = Math.min(4, anisotropy);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 1);
  roughnessMap.anisotropy = Math.min(4, anisotropy);

  disposables.push(map, roughnessMap);
  return { map, roughnessMap };
}

function createPressureGaugeTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, 60, 0, Math.PI * 2);
  ctx.fill();

  // Green normal band + red over-pressure zone
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(cx, cy, 46, Math.PI * 0.85, Math.PI * 1.75);
  ctx.stroke();

  ctx.strokeStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(cx, cy, 46, Math.PI * 1.75, Math.PI * 2.18);
  ctx.stroke();

  // Tick marks
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.78 + (i / 10) * Math.PI * 1.44;
    const inner = i % 2 === 0 ? 36 : 41;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = i % 2 === 0 ? 2.5 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * 51, cy + Math.sin(a) * 51);
    ctx.stroke();
  }

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BAR', cx, cy + 28);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, anisotropy);
  disposables.push(tex);
  return tex;
}

function createFertilizerSackTexture(
  label: string,
  accentColor: string,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#e7dfd0';
  ctx.fillRect(0, 0, 128, 160);

  // Woven poly fabric weave hints
  ctx.strokeStyle = 'rgba(120, 106, 86, 0.14)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 160; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }

  // Color stripe banner
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 44, 128, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 64, 72);

  ctx.fillStyle = '#475569';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('25 KG', 64, 114);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, anisotropy);
  disposables.push(tex);
  return tex;
}

function createSoftGrimeTexture(disposables: Array<{ dispose: () => void }>): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(12, 18, 14, 0.0)');
  grad.addColorStop(0.5, 'rgba(12, 18, 14, 0.55)');
  grad.addColorStop(1, 'rgba(12, 18, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  disposables.push(tex);
  return tex;
}

function createSkirtDustTexture(disposables: Array<{ dispose: () => void }>): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(116, 102, 78, 0.0)');
  grad.addColorStop(0.62, 'rgba(116, 102, 78, 0.06)');
  grad.addColorStop(0.88, 'rgba(92, 76, 56, 0.24)');
  grad.addColorStop(1.0, 'rgba(66, 58, 42, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

export function buildRealismUpgrade(params: {
  polyW: number;
  polyD: number;
  polyH: number;
  anisotropy: number;
  isSoftwareGl: boolean;
  disposables: Array<{ dispose: () => void }>;
}): RealismUpgradeRig {
  const { polyW, polyD, polyH, anisotropy, isSoftwareGl, disposables } = params;
  const group = new THREE.Group();
  const rand = seededRandom(202607);

  const gravelMaps = createGravelPbrMaps(anisotropy, disposables);
  const curbMaps = createWeatheredConcreteCurbMaps(anisotropy, disposables);

  // Shared hardware materials
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29b48,
    roughness: 0.34,
    metalness: 0.86,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x263038,
    roughness: 0.52,
    metalness: 0.72,
  });
  const galvMat = new THREE.MeshStandardMaterial({
    color: 0xa2b0ba,
    roughness: 0.38,
    metalness: 0.78,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x161a1c,
    roughness: 0.92,
    metalness: 0.04,
  });
  const valveRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.15 });
  const valveBlueMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.42, metalness: 0.15 });
  const valveAmberMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.15 });
  const valveTealMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.42, metalness: 0.15 });
  const plinthConcreteMat = new THREE.MeshStandardMaterial({
    map: curbMaps.map,
    roughnessMap: curbMaps.roughnessMap,
    color: 0xb8c0b9,
    roughness: 0.9,
    metalness: 0.04,
  });
  const woodPalletMat = new THREE.MeshStandardMaterial({
    color: 0x7c5c3e,
    roughness: 0.91,
    metalness: 0.02,
  });
  disposables.push(
    brassMat,
    darkIronMat,
    galvMat,
    rubberMat,
    valveRedMat,
    valveBlueMat,
    valveAmberMat,
    valveTealMat,
    plinthConcreteMat,
    woodPalletMat,
  );

  // =====================================================================
  // 1. DYNAMIC RAIN PUDDLES, RIPPLES & EAVE DRIP SPLASH RINGS
  // =====================================================================
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x264152,
    roughness: 0.04,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const puddleWaterUniforms = attachPbrWaterShader(puddleMat, 'puddle', {
    shallowColor: 0x3b5869,
    deepColor: 0x162733,
    rippleScale: 7.4,
    rainRingScale: 2.8,
    isPuddle: true,
  });
  const puddleSpecs: Array<[number, number, number, number, number]> = [
    [polyW + 0.32, 0.25, 0.42, 0.95, 0.12],
    [polyW + 0.48, 1.85, 0.36, 0.62, -0.3],
    [-polyW - 0.35, -0.55, 0.45, 0.85, 0.2],
    [-polyW - 0.28, 1.45, 0.34, 0.58, -0.15],
    [-1.4, polyD + 0.42, 0.55, 0.28, 0.08],
    [1.8, polyD + 0.38, 0.48, 0.26, -0.05],
    [0.25, -polyD - 0.42, 0.65, 0.28, 0.04],
  ];
  const puddleBaseGeo = new THREE.CircleGeometry(1, 20);
  const puddleMeshes: THREE.Mesh[] = [];
  for (const [px, pz, sx, sz, rot] of puddleSpecs) {
    const m = new THREE.Mesh(puddleBaseGeo, puddleMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rot;
    m.scale.set(sx, sz, 1);
    m.position.set(px, -0.0085, pz);
    m.renderOrder = 1;
    group.add(m);
    puddleMeshes.push(m);
  }

  const rippleGeo = new THREE.RingGeometry(0.03, 0.044, 18);
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xcbeafe,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ripples: Array<{ mesh: THREE.Mesh; phase: number; maxScale: number }> = [];
  const rippleCount = isSoftwareGl ? 6 : 14;
  for (let i = 0; i < rippleCount; i++) {
    const p = puddleSpecs[i % puddleSpecs.length];
    const m = new THREE.Mesh(rippleGeo, rippleMat.clone());
    m.rotation.x = -Math.PI / 2;
    m.position.set(
      p[0] + (rand() - 0.5) * p[2] * 0.9,
      -0.0065,
      p[1] + (rand() - 0.5) * p[3] * 0.9,
    );
    m.renderOrder = 2;
    group.add(m);
    disposables.push(m.material as THREE.Material);
    ripples.push({ mesh: m, phase: rand(), maxScale: 1.8 + rand() * 2.1 });
  }
  disposables.push(puddleBaseGeo, puddleMat, rippleGeo, rippleMat);

  // Soft curb-seam grime / ambient occlusion strips
  const grimeTex = createSoftGrimeTexture(disposables);
  const grimeMat = new THREE.MeshBasicMaterial({
    map: grimeTex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const padHalfW = polyW + 0.8;
  const padHalfD = polyD + 0.8;
  const grimeLongGeo = new THREE.PlaneGeometry(padHalfW * 2, 0.28);
  const grimeSideGeo = new THREE.PlaneGeometry(padHalfD * 2, 0.28);
  for (const side of [-1, 1]) {
    const gL = new THREE.Mesh(grimeLongGeo, grimeMat);
    gL.rotation.x = -Math.PI / 2;
    gL.position.set(0, -0.009, side * (padHalfD - 0.08));
    group.add(gL);
    const gS = new THREE.Mesh(grimeSideGeo, grimeMat);
    gS.rotation.x = -Math.PI / 2;
    gS.rotation.z = Math.PI / 2;
    gS.position.set(side * (padHalfW - 0.08), -0.009, 0);
    group.add(gS);
  }
  disposables.push(grimeMat, grimeLongGeo, grimeSideGeo);

  // =====================================================================
  // 2. MECHANICAL & PLUMBING MICRO-HARDWARE
  // =====================================================================
  const hardwareGroup = new THREE.Group();
  const cisternX = polyW + 0.82;
  const cisternZ = 0.85;

  // Booster pump concrete equipment plinth + 4 rubber anti-vibration pads
  const pumpPadGeo = new THREE.BoxGeometry(0.32, 0.048, 0.22);
  const pumpPad = new THREE.Mesh(pumpPadGeo, plinthConcreteMat);
  pumpPad.position.set(cisternX - 0.36, 0.02, cisternZ + 0.34);
  pumpPad.castShadow = true;
  pumpPad.receiveShadow = true;
  hardwareGroup.add(pumpPad);

  const footGeo = new THREE.CylinderGeometry(0.016, 0.018, 0.032, 8);
  for (const fx of [-0.075, 0.075]) {
    for (const fz of [-0.045, 0.045]) {
      const foot = new THREE.Mesh(footGeo, rubberMat);
      foot.position.set(cisternX - 0.36 + fx, 0.06, cisternZ + 0.34 + fz);
      hardwareGroup.add(foot);
    }
  }

  // Flanged bulkhead collars on rainwater cistern (inlet + discharge + sight-glass bosses)
  const flangeGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.024, 12);
  const collarBoltGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.032, 6);
  const addFlange = (pos: [number, number, number], rot: [number, number, number]) => {
    const fg = new THREE.Group();
    fg.position.set(pos[0], pos[1], pos[2]);
    fg.rotation.set(rot[0], rot[1], rot[2]);
    const disc = new THREE.Mesh(flangeGeo, darkIronMat);
    fg.add(disc);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const b = new THREE.Mesh(collarBoltGeo, galvMat);
      b.position.set(Math.cos(a) * 0.031, 0.002, Math.sin(a) * 0.031);
      fg.add(b);
    }
    hardwareGroup.add(fg);
  };
  addFlange([cisternX - 0.08, 1.01, cisternZ], [0, 0, 0]);
  addFlange([cisternX - 0.3, 0.14, cisternZ + 0.24], [Math.PI / 2, 0, 0]);
  addFlange([cisternX - 0.36, 0.88, cisternZ], [0, 0, Math.PI / 2]);
  addFlange([cisternX - 0.36, 0.2, cisternZ], [0, 0, Math.PI / 2]);

  // Brass ball valves with color-coded lever handles
  const valveBodyGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.056, 10);
  const valveStemGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.038, 6);
  const valveHandleGeo = new THREE.BoxGeometry(0.082, 0.012, 0.016);
  const addBallValve = (
    pos: [number, number, number],
    handleMat: THREE.Material,
    rotY = 0,
    axis: 'x' | 'z' = 'x',
  ) => {
    const vg = new THREE.Group();
    vg.position.set(pos[0], pos[1], pos[2]);
    vg.rotation.y = rotY;
    const body = new THREE.Mesh(valveBodyGeo, brassMat);
    body.rotation.z = axis === 'x' ? Math.PI / 2 : 0;
    body.rotation.x = axis === 'z' ? Math.PI / 2 : 0;
    const stem = new THREE.Mesh(valveStemGeo, brassMat);
    stem.position.y = 0.034;
    const handle = new THREE.Mesh(valveHandleGeo, handleMat);
    handle.position.set(0.03, 0.052, 0);
    vg.add(body, stem, handle);
    hardwareGroup.add(vg);
  };
  addBallValve([cisternX - 0.56, 0.14, cisternZ + 0.34], valveBlueMat, 0, 'x');
  addBallValve([-2.54, 0.2, -2.18], valveRedMat, Math.PI / 2, 'x');
  addBallValve([-2.92, 0.44, -2.16], valveTealMat, 0, 'x');
  addBallValve([-2.92, 0.44, -1.74], valveAmberMat, 0, 'x');

  // Analog pressure gauges with procedural BAR dial & live vibrating needle
  const gaugeTex = createPressureGaugeTexture(anisotropy, disposables);
  const gaugeBodyGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.024, 16);
  const gaugeFaceGeo = new THREE.CircleGeometry(0.038, 16);
  const gaugeStemGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.055, 8);
  const gaugeNeedleGeo = new THREE.BoxGeometry(0.004, 0.028, 0.003);
  gaugeNeedleGeo.translate(0, 0.011, 0);
  const gaugeFaceMat = new THREE.MeshBasicMaterial({ map: gaugeTex });
  const gaugeNeedleMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

  const gaugeNeedles: THREE.Mesh[] = [];
  const addPressureGauge = (pos: [number, number, number], faceRotY: number) => {
    const gg = new THREE.Group();
    gg.position.set(pos[0], pos[1], pos[2]);
    gg.rotation.y = faceRotY;
    const stem = new THREE.Mesh(gaugeStemGeo, brassMat);
    stem.position.y = 0.026;
    const casing = new THREE.Mesh(gaugeBodyGeo, brassMat);
    casing.rotation.x = Math.PI / 2;
    casing.position.y = 0.08;
    const face = new THREE.Mesh(gaugeFaceGeo, gaugeFaceMat);
    face.position.set(0, 0.08, 0.013);
    const needle = new THREE.Mesh(gaugeNeedleGeo, gaugeNeedleMat);
    needle.position.set(0, 0.08, 0.016);
    gaugeNeedles.push(needle);
    gg.add(stem, casing, face, needle);
    hardwareGroup.add(gg);
  };
  addPressureGauge([cisternX - 0.56, 0.16, cisternZ + 0.34], Math.PI / 2);
  addPressureGauge([-2.65, 0.25, -2.18], 0);

  // Weatherproof electrical SCADA / breaker box on west polyhouse column + flex conduit
  const boxGroup = new THREE.Group();
  boxGroup.position.set(-polyW - 0.04, 0.86, -0.82);
  const boxBodyGeo = new THREE.BoxGeometry(0.14, 0.34, 0.26);
  const boxMat = new THREE.MeshStandardMaterial({
    color: 0x9aa5ad,
    roughness: 0.44,
    metalness: 0.48,
  });
  const boxDoorGeo = new THREE.BoxGeometry(0.018, 0.31, 0.23);
  const boxBody = new THREE.Mesh(boxBodyGeo, boxMat);
  boxBody.castShadow = true;
  const boxDoor = new THREE.Mesh(boxDoorGeo, galvMat);
  boxDoor.position.set(-0.072, 0, 0);
  const handleBarGeo = new THREE.BoxGeometry(0.022, 0.07, 0.014);
  const boxHandle = new THREE.Mesh(handleBarGeo, darkIronMat);
  boxHandle.position.set(-0.086, 0, 0.08);
  const ledGeo = new THREE.BoxGeometry(0.012, 0.02, 0.02);
  const ledGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const ledAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const ledRun = new THREE.Mesh(ledGeo, ledGreenMat);
  ledRun.position.set(-0.082, 0.09, -0.04);
  const ledWarn = new THREE.Mesh(ledGeo, ledAmberMat);
  ledWarn.position.set(-0.082, 0.09, 0.0);
  boxGroup.add(boxBody, boxDoor, boxHandle, ledRun, ledWarn);
  hardwareGroup.add(boxGroup);

  // Draped corrugated black flex conduit from SCADA box to fertigation solenoid
  const conduitCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-polyW - 0.04, 0.69, -0.82),
    new THREE.Vector3(-polyW - 0.08, 0.22, -1.25),
    new THREE.Vector3(-polyW - 0.06, 0.14, -1.78),
    new THREE.Vector3(-2.82, 0.2, -2.18),
  ]);
  const flexConduitGeo = new THREE.TubeGeometry(conduitCurve, 18, 0.013, 7, false);
  const flexConduit = new THREE.Mesh(flexConduitGeo, rubberMat);
  hardwareGroup.add(flexConduit);

  // Gutter mounting brackets & end caps along both eaves
  const bracketGeo = new THREE.BoxGeometry(0.09, 0.055, 0.022);
  const endCapGeo = new THREE.BoxGeometry(0.08, 0.075, 0.022);
  const bracketZs = [-2.2, -1.32, -0.44, 0.44, 1.32, 2.2];
  for (const side of [-1, 1]) {
    for (const bz of bracketZs) {
      const br = new THREE.Mesh(bracketGeo, darkIronMat);
      br.position.set(side * (polyW + 0.02), polyH - 0.04, bz);
      hardwareGroup.add(br);
    }
    for (const ez of [-polyD, polyD]) {
      const cap = new THREE.Mesh(endCapGeo, darkIronMat);
      cap.position.set(side * (polyW + 0.02), polyH - 0.01, ez);
      hardwareGroup.add(cap);
    }
  }

  // Front entry steel threshold ramp & door hinges (at door pivot x = -0.66, z = polyD)
  const rampGeo = new THREE.BoxGeometry(0.76, 0.028, 0.24);
  const ramp = new THREE.Mesh(rampGeo, galvMat);
  ramp.position.set(-0.34, 0.008, polyD + 0.12);
  ramp.rotation.x = 0.09;
  ramp.receiveShadow = true;
  hardwareGroup.add(ramp);

  const hingeGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.065, 8);
  for (const hy of [0.28, 0.98]) {
    const h = new THREE.Mesh(hingeGeo, darkIronMat);
    h.position.set(-0.66, hy, polyD + 0.015);
    hardwareGroup.add(h);
  }

  // Roll-up side curtain hand-crank gearboxes at front corners
  const crankGearGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.042, 10);
  const crankArmGeo = new THREE.BoxGeometry(0.014, 0.16, 0.014);
  const crankGripGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.075, 6);
  for (const side of [-1, 1]) {
    const cg = new THREE.Group();
    cg.position.set(side * (polyW + 0.05), 0.72, polyD - 0.08);
    const gear = new THREE.Mesh(crankGearGeo, galvMat);
    gear.rotation.x = Math.PI / 2;
    const arm = new THREE.Mesh(crankArmGeo, darkIronMat);
    arm.position.set(side * 0.03, -0.06, 0.035);
    const grip = new THREE.Mesh(crankGripGeo, rubberMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(side * 0.03, -0.135, 0.07);
    cg.add(gear, arm, grip);
    hardwareGroup.add(cg);
  }

  // Tensioned steel guy-wires with brass turnbuckles anchoring meteorological mast
  const mastX = polyW + 0.56;
  const mastZ = polyD - 0.12;
  const wireMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.72 });
  const turnbuckleGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.08, 6);
  const guyAnchors: Array<[number, number]> = [
    [mastX + 0.42, mastZ - 0.35],
    [mastX - 0.25, mastZ + 0.42],
  ];
  for (const [ax, az] of guyAnchors) {
    const pts = [new THREE.Vector3(mastX, 1.38, mastZ), new THREE.Vector3(ax, 0.02, az)];
    const wGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(wGeo, wireMat);
    hardwareGroup.add(line);
    const tb = new THREE.Mesh(turnbuckleGeo, brassMat);
    tb.position.lerpVectors(pts[1], pts[0], 0.14);
    tb.lookAt(pts[0]);
    tb.rotateX(Math.PI / 2);
    hardwareGroup.add(tb);
    disposables.push(wGeo);
  }

  // Subtle lower-skirt dust/soil-splash weathering strips along polyhouse sides
  const skirtDustTex = createSkirtDustTexture(disposables);
  const skirtDustMat = new THREE.MeshBasicMaterial({
    map: skirtDustTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const skirtSideGeo = new THREE.PlaneGeometry(polyD * 2, 0.42);
  for (const side of [-1, 1]) {
    const sm = new THREE.Mesh(skirtSideGeo, skirtDustMat);
    sm.rotation.y = Math.PI / 2;
    sm.position.set(side * (polyW + 0.025), 0.2, 0);
    sm.renderOrder = 2;
    hardwareGroup.add(sm);
  }

  group.add(hardwareGroup);
  disposables.push(
    pumpPadGeo,
    footGeo,
    flangeGeo,
    collarBoltGeo,
    valveBodyGeo,
    valveStemGeo,
    valveHandleGeo,
    gaugeBodyGeo,
    gaugeFaceGeo,
    gaugeStemGeo,
    gaugeNeedleGeo,
    gaugeFaceMat,
    gaugeNeedleMat,
    boxBodyGeo,
    boxMat,
    boxDoorGeo,
    handleBarGeo,
    ledGeo,
    ledGreenMat,
    ledAmberMat,
    flexConduitGeo,
    bracketGeo,
    endCapGeo,
    rampGeo,
    hingeGeo,
    crankGearGeo,
    crankArmGeo,
    crankGripGeo,
    wireMat,
    turnbuckleGeo,
    skirtDustMat,
    skirtSideGeo,
  );

  // =====================================================================
  // 3. LIVED-IN WORKING FARM STAGING CORNER (front-left gravel apron)
  // =====================================================================
  const propsGroup = new THREE.Group();
  propsGroup.position.set(-polyW - 0.36, -0.012, 1.55);

  // Wooden slatted pallet resting flush on gravel pad
  const palletDeckGeo = new THREE.BoxGeometry(0.56, 0.018, 0.72);
  const palletRunnerGeo = new THREE.BoxGeometry(0.055, 0.055, 0.7);
  for (const rx of [-0.22, 0, 0.22]) {
    const r = new THREE.Mesh(palletRunnerGeo, woodPalletMat);
    r.position.set(rx, 0.028, 0);
    r.castShadow = true;
    r.receiveShadow = true;
    propsGroup.add(r);
  }
  const deck = new THREE.Mesh(palletDeckGeo, woodPalletMat);
  deck.position.set(0, 0.064, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  propsGroup.add(deck);

  // Two stitched fertilizer sacks (N-P-K & Ca(NO3)2)
  const sackGeo = new THREE.BoxGeometry(0.28, 0.095, 0.36);
  const sackTexA = createFertilizerSackTexture('NPK', '#0f766e', anisotropy, disposables);
  const sackTexB = createFertilizerSackTexture('CaNO3', '#b45309', anisotropy, disposables);
  const sackMatA = new THREE.MeshStandardMaterial({ map: sackTexA, roughness: 0.88, metalness: 0.02 });
  const sackMatB = new THREE.MeshStandardMaterial({ map: sackTexB, roughness: 0.88, metalness: 0.02 });
  const sack1 = new THREE.Mesh(sackGeo, sackMatA);
  sack1.position.set(-0.08, 0.122, -0.1);
  sack1.rotation.y = 0.08;
  sack1.castShadow = true;
  const sack2 = new THREE.Mesh(sackGeo, sackMatB);
  sack2.position.set(-0.06, 0.214, -0.12);
  sack2.rotation.y = -0.12;
  sack2.castShadow = true;
  propsGroup.add(sack1, sack2);

  // Stacked ventilated plastic harvest crates with a handful of ripe tomatoes
  const crateGeo = new THREE.BoxGeometry(0.28, 0.16, 0.22);
  const crateRimGeo = new THREE.BoxGeometry(0.3, 0.022, 0.24);
  const crateTealMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.56, metalness: 0.08 });
  const crateOrangeMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.56, metalness: 0.08 });
  const c1 = new THREE.Mesh(crateGeo, crateTealMat);
  c1.position.set(0.11, 0.152, 0.2);
  c1.castShadow = true;
  const c1Rim = new THREE.Mesh(crateRimGeo, crateTealMat);
  c1Rim.position.set(0.11, 0.224, 0.2);
  const c2 = new THREE.Mesh(crateGeo, crateOrangeMat);
  c2.position.set(0.11, 0.312, 0.2);
  c2.rotation.y = 0.05;
  c2.castShadow = true;
  const c2Rim = new THREE.Mesh(crateRimGeo, crateOrangeMat);
  c2Rim.position.set(0.11, 0.384, 0.2);
  c2Rim.rotation.y = 0.05;
  propsGroup.add(c1, c1Rim, c2, c2Rim);

  // Ripe harvested tomatoes peeking inside top crate
  const tomGeo = new THREE.SphereGeometry(0.032, 8, 7);
  const tomMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.04 });
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(tomGeo, tomMat);
    t.position.set(0.04 + (i % 3) * 0.068, 0.398, 0.165 + Math.floor(i / 3) * 0.068);
    propsGroup.add(t);
  }

  // Coiled spare black drip-tape reel leaning near pallet
  const reelGeo = new THREE.TorusGeometry(0.145, 0.036, 8, 20);
  const reel = new THREE.Mesh(reelGeo, rubberMat);
  reel.position.set(-0.24, 0.145, 0.56);
  reel.rotation.y = 0.42;
  reel.castShadow = true;
  propsGroup.add(reel);

  // Galvanized watering can beside pallet
  const canBodyGeo = new THREE.CylinderGeometry(0.072, 0.082, 0.18, 12);
  const canSpoutGeo = new THREE.CylinderGeometry(0.01, 0.016, 0.17, 8);
  const canRoseGeo = new THREE.SphereGeometry(0.022, 8, 6);
  const canHandleGeo = new THREE.TorusGeometry(0.062, 0.008, 6, 12, Math.PI * 1.1);
  const canGroup = new THREE.Group();
  canGroup.position.set(0.16, 0.0, 0.62);
  canGroup.rotation.y = -0.6;
  const canBody = new THREE.Mesh(canBodyGeo, galvMat);
  canBody.position.y = 0.09;
  canBody.castShadow = true;
  const canSpout = new THREE.Mesh(canSpoutGeo, galvMat);
  canSpout.position.set(0.11, 0.11, 0);
  canSpout.rotation.z = -0.92;
  const canRose = new THREE.Mesh(canRoseGeo, brassMat);
  canRose.position.set(0.18, 0.162, 0);
  const canHandle = new THREE.Mesh(canHandleGeo, galvMat);
  canHandle.position.set(-0.04, 0.125, 0);
  canHandle.rotation.z = Math.PI * 0.48;
  canGroup.add(canBody, canSpout, canRose, canHandle);
  propsGroup.add(canGroup);

  group.add(propsGroup);
  disposables.push(
    palletDeckGeo,
    palletRunnerGeo,
    sackGeo,
    sackMatA,
    sackMatB,
    crateGeo,
    crateRimGeo,
    crateTealMat,
    crateOrangeMat,
    tomGeo,
    tomMat,
    reelGeo,
    canBodyGeo,
    canSpoutGeo,
    canRoseGeo,
    canHandleGeo,
  );

  // =====================================================================
  // 4. INSTANCED WILD GRASS / WEED TUFTS & SCATTERED GRAVEL PEBBLES
  // =====================================================================
  const grassBladeGeo = createMultiBladeGrassGeometry(0.022, 0.135);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const cloverGeo = new THREE.DodecahedronGeometry(0.014, 0);
  const cloverMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
  });
  const cloverCount = isSoftwareGl ? 18 : 42;
  const cloverInst = new THREE.InstancedMesh(cloverGeo, cloverMat, cloverCount);
  const grassCount = isSoftwareGl ? 60 : 190;
  const grassInst = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassCount);
  grassInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const grassMeta: Array<{ x: number; z: number; h: number; rY: number; phase: number }> = [];

  for (let i = 0; i < grassCount; i++) {
    // Cluster organically along the concrete curb seams, tank plinth, and solar posts
    let x = 0;
    let z = 0;
    const edgePick = i % 4;
    if (edgePick === 0) {
      x = -padHalfW + 0.08 + rand() * 0.18;
      z = (rand() - 0.5) * (padHalfD * 1.9);
    } else if (edgePick === 1) {
      x = padHalfW - 0.08 - rand() * 0.18;
      z = (rand() - 0.5) * (padHalfD * 1.9);
    } else if (edgePick === 2) {
      x = (rand() - 0.5) * (padHalfW * 1.9);
      z = -padHalfD + 0.08 + rand() * 0.18;
    } else {
      x = (rand() - 0.5) * (padHalfW * 1.85);
      z = padHalfD - 0.08 - rand() * 0.16;
      if (Math.abs(x + 0.34) < 0.55) x += x < -0.34 ? -0.65 : 0.65;
    }
    const h = 0.65 + rand() * 0.85;
    const rY = rand() * Math.PI * 2;
    grassMeta.push({ x, z, h, rY, phase: rand() * Math.PI * 2 });
    dummy.position.set(x, -0.01, z);
    dummy.rotation.set((rand() - 0.5) * 0.35, rY, (rand() - 0.5) * 0.35);
    dummy.scale.set(0.85 + rand() * 0.5, h, 0.85 + rand() * 0.5);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);

    const gHue = 0.21 + (rand() - 0.5) * 0.07;
    color.setHSL(gHue, 0.38 + rand() * 0.18, 0.24 + rand() * 0.14);
    grassInst.setColorAt(i, color);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  // Tiny wild white clover & golden dandelion blossoms peeking out of curb weeds
  for (let i = 0; i < cloverCount; i++) {
    const gm = grassMeta[i % grassMeta.length];
    dummy.position.set(gm.x + (rand() - 0.5) * 0.09, 0.065 * gm.h, gm.z + (rand() - 0.5) * 0.09);
    dummy.rotation.set(rand() * 2, rand() * 3, rand() * 2);
    const cs = 0.75 + rand() * 0.65;
    dummy.scale.set(cs, cs * 0.65, cs);
    dummy.updateMatrix();
    cloverInst.setMatrixAt(i, dummy.matrix);
    color.setHex(i % 3 === 0 ? 0xfacc15 : 0xf8fafc);
    cloverInst.setColorAt(i, color);
  }
  cloverInst.instanceMatrix.needsUpdate = true;
  if (cloverInst.instanceColor) cloverInst.instanceColor.needsUpdate = true;
  cloverInst.computeBoundingSphere();
  group.add(cloverInst);

  // Scattered crushed-gravel stones along both eave drainage swales & curbs
  const stoneGeo = new THREE.DodecahedronGeometry(0.024, 0);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.05,
  });
  const stoneCount = isSoftwareGl ? 70 : 180;
  const stoneInst = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
  for (let i = 0; i < stoneCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const sx = side * (polyW + 0.16 + (rand() - 0.5) * 0.72);
    const sz = (rand() - 0.5) * (polyD * 2 + 0.9);
    dummy.position.set(sx, 0.002, sz);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(0.65 + rand() * 1.15, 0.35 + rand() * 0.4, 0.65 + rand() * 1.15);
    dummy.updateMatrix();
    stoneInst.setMatrixAt(i, dummy.matrix);
    const lum = 0.28 + rand() * 0.24;
    color.setRGB(lum, lum + 0.015, lum + 0.008);
    stoneInst.setColorAt(i, color);
  }
  stoneInst.instanceMatrix.needsUpdate = true;
  if (stoneInst.instanceColor) stoneInst.instanceColor.needsUpdate = true;
  group.add(stoneInst);
  disposables.push(grassBladeGeo, grassMat, cloverGeo, cloverMat, stoneGeo, stoneMat);

  // =====================================================================
  // 5. DISTANT AGRICULTURAL VALLEY SILHOUETTES (grounded at y = -1.24)
  // =====================================================================
  const valleyGroup = new THREE.Group();
  const distantMat = new THREE.MeshStandardMaterial({
    color: 0x26322d,
    roughness: 0.92,
    metalness: 0.08,
  });
  const distantRoofMat = new THREE.MeshStandardMaterial({
    color: 0x5c6e69,
    roughness: 0.68,
    metalness: 0.12,
    transparent: true,
    opacity: 0.76,
  });

  // Distant neighboring shade-net house behind rear windbreak
  const nWallGeo = new THREE.BoxGeometry(6.8, 1.5, 3.6);
  const nRoofGeo = new THREE.CylinderGeometry(1.8, 1.8, 6.8, 12, 1, false, 0, Math.PI);
  const neighborWall = new THREE.Mesh(nWallGeo, distantMat);
  neighborWall.position.set(-10.5, -1.24 + 0.75, -15.5);
  const neighborRoof = new THREE.Mesh(nRoofGeo, distantRoofMat);
  neighborRoof.rotation.z = Math.PI / 2;
  neighborRoof.scale.set(0.55, 1, 1);
  neighborRoof.position.set(-10.5, -1.24 + 1.48, -15.5);
  valleyGroup.add(neighborWall, neighborRoof);

  // Distant elevated farm water tower silhouette
  const towerLegGeo = new THREE.CylinderGeometry(0.08, 0.12, 3.8, 6);
  const towerTankGeo = new THREE.CylinderGeometry(1.05, 0.95, 1.55, 12);
  const towerConeGeo = new THREE.ConeGeometry(1.12, 0.55, 12);
  const tx = 13.5;
  const tz = -16.8;
  for (const [lx, lz] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) {
    const leg = new THREE.Mesh(towerLegGeo, distantMat);
    leg.position.set(tx + lx, -1.24 + 1.9, tz + lz);
    valleyGroup.add(leg);
  }
  const tTank = new THREE.Mesh(towerTankGeo, distantRoofMat);
  tTank.position.set(tx, -1.24 + 4.4, tz);
  const tCone = new THREE.Mesh(towerConeGeo, distantMat);
  tCone.position.set(tx, -1.24 + 5.45, tz);
  valleyGroup.add(tTank, tCone);

  group.add(valleyGroup);
  disposables.push(distantMat, distantRoofMat, nWallGeo, nRoofGeo, towerLegGeo, towerTankGeo, towerConeGeo);

  // Live animation state
  let wetness = 0;

  const update = (delta: number, elapsed: number, ctx: RealismUpgradeContext) => {
    hardwareGroup.visible = !ctx.isOpenFurrow;

    // Smooth rain wetness accumulation & slow drying evaporation
    const targetWet = ctx.rainMmHr > 0.1 ? Math.min(1, 0.35 + ctx.rainMmHr / 10) : 0;
    const rate = targetWet > wetness ? 1.1 : 0.18;
    wetness = THREE.MathUtils.damp(wetness, targetWet, rate, delta);

    // Reflective rain puddles emerge & glint when wet
    puddleMat.opacity = wetness * (ctx.isDay ? 0.64 : 0.48);
    puddleMat.roughness = 0.04 + (1 - wetness) * 0.28;
    puddleWaterUniforms.uTime.value = elapsed;
    puddleWaterUniforms.uRain.value = THREE.MathUtils.clamp(ctx.rainMmHr / 6.0, 0, 1);
    puddleWaterUniforms.uWind.value = THREE.MathUtils.clamp(ctx.windMs / 4.0, 0.15, 1.4);
    if (ctx.sunDir) {
      puddleWaterUniforms.uSunDir.value.copy(ctx.sunDir);
    }
    if (ctx.skyColor) {
      puddleWaterUniforms.uSkyColor.value.copy(ctx.skyColor);
    } else {
      puddleWaterUniforms.uSkyColor.value.setHex(ctx.isDay ? 0x6ea8c9 : 0x15222c);
    }

    // Animated raindrop ripple rings & eave drip splashes
    const rainActive = ctx.rainMmHr > 0.2;
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      r.mesh.visible = rainActive && wetness > 0.15;
      if (!r.mesh.visible) continue;
      const rt = (elapsed * (0.9 + Math.min(1.1, ctx.rainMmHr * 0.08)) + r.phase) % 1;
      const sc = 0.35 + rt * r.maxScale;
      r.mesh.scale.set(sc, sc, 1);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - rt) * 0.52 * wetness;
    }

    // Live vibrating analog pressure gauge needles
    const pressureFrac = ctx.irrigationActive
      ? THREE.MathUtils.clamp(0.28 + (ctx.flowLph / 5) * 0.56, 0.2, 0.92)
      : 0.04;
    for (let i = 0; i < gaugeNeedles.length; i++) {
      const jitter = ctx.irrigationActive && ctx.isPlaying ? Math.sin(elapsed * 22 + i * 3.1) * 0.04 : 0;
      gaugeNeedles[i].rotation.z = 2.05 - pressureFrac * 3.9 + jitter;
    }

    // SCADA breaker box status LEDs
    ledRun.visible = ctx.irrigationActive || ctx.fansActive;
    ledWarn.visible = ctx.rainMmHr > 6 || (ctx.fansActive && ctx.ventOpen);

    // Gentle breeze sway on curb-edge wild grass tufts (skip expensive update on software GL)
    if (!isSoftwareGl && ctx.isPlaying) {
      const swayAmp = 0.08 + Math.min(0.22, ctx.windMs * 0.025);
      for (let i = 0; i < grassCount; i++) {
        const gm = grassMeta[i];
        const sw = Math.sin(elapsed * (1.8 + ctx.windMs * 0.3) + gm.phase) * swayAmp;
        dummy.position.set(gm.x, -0.01, gm.z);
        dummy.rotation.set(sw * 0.6, gm.rY, sw);
        dummy.scale.set(0.95, gm.h, 0.95);
        dummy.updateMatrix();
        grassInst.setMatrixAt(i, dummy.matrix);
      }
      grassInst.instanceMatrix.needsUpdate = true;
    }

    // Subtle rain sheen & darkening on concrete plinths and curb weeds
    plinthConcreteMat.roughness = 0.9 - wetness * 0.45;
    grassMat.roughness = 0.84 - wetness * 0.38;
    const wetTint = 1.0 - wetness * 0.22;
    grassMat.color.setRGB(wetTint, wetTint * 1.02, wetTint);
  };

  return {
    group,
    gravelMaps,
    curbMaps,
    update,
    getWetness: () => wetness,
  };
}
