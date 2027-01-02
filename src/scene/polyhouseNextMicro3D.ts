import * as THREE from 'three';
import type { FarmModelId } from '../types/classroom';

export interface PolyhouseNextMicroParams {
  polyW: number;
  polyD: number;
  polyH: number;
  polyRidge: number;
  bedXs: readonly number[];
  plantZs: readonly number[];
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}

export interface PolyhouseNextMicroState {
  modelId: FarmModelId;
  isOpenField: boolean;
  isDay: boolean;
  isPlaying: boolean;
  irrigationActive: boolean;
  flowRateLpm: number;
  tempC: number;
  rhPct: number;
  vpdKpa: number;
  ecDsM: number;
  rootPh: number;
  fansActive: boolean;
  foggerActive: boolean;
  ventOpen: boolean;
  growLightActive: boolean;
  co2DosingActive: boolean;
  curtainOpenFrac: number;
  growthProgress: number;
  batchCount: number;
  pestPressure: number;
}

export interface PolyhouseNextMicroRig {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  update: (delta: number, elapsed: number, state: PolyhouseNextMicroState) => void;
}

// Pre-allocated scratch helpers (zero GC in per-frame tick)
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _colorTmp = new THREE.Color();

function createPlcHmiCanvas(anisotropy: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return { canvas, ctx, texture };
}

function redrawPlcHmiCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: PolyhouseNextMicroState,
  secTick: number,
  tempHistory: number[],
) {
  const now = new Date();
  const clockStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const liveTemp = state.tempC + Math.sin(secTick * 0.75) * 0.05;
  const liveVpd = Math.max(0.1, state.vpdKpa + Math.cos(secTick * 0.65) * 0.01);

  // Deep industrial SCADA slate background
  ctx.fillStyle = '#08111c';
  ctx.fillRect(0, 0, w, h);

  // Header bar + live 1Hz clock
  ctx.fillStyle = '#0f2236';
  ctx.fillRect(0, 0, w, 54);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 52, w, 2);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('PRIVA-CORE CLIMATE PLC · 1Hz', 16, 34);

  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(clockStr, w - 16, 34);
  ctx.textAlign = 'left';

  // 6 Live telemetry tiles (2 rows × 3 cols)
  const tiles = [
    { label: 'AIR TEMP', val: `${liveTemp.toFixed(1)}°C`, accent: '#f97316' },
    { label: 'REL HUMID', val: `${Math.round(state.rhPct)} %`, accent: '#38bdf8' },
    { label: 'VPD', val: `${liveVpd.toFixed(2)} kPa`, accent: '#a78bfa' },
    { label: 'DRIP EC', val: `${state.ecDsM.toFixed(2)} dS`, accent: '#14b8a6' },
    { label: 'ROOT pH', val: `${state.rootPh.toFixed(2)}`, accent: '#facc15' },
  ];

  const tileW = 152;
  const tileH = 72;
  tiles.forEach((tile, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 18 + col * (tileW + 12);
    const y = 64 + row * (tileH + 10);
    ctx.fillStyle = '#102032';
    ctx.fillRect(x, y, tileW, tileH);
    ctx.fillStyle = tile.accent;
    ctx.fillRect(x, y, 5, tileH);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(tile.label, x + 13, y + 22);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(tile.val, x + 13, y + 54);
  });

  // 6th tile: Live Flow / Drip status
  {
    const x = 18 + 2 * (tileW + 12);
    const y = 64 + (tileH + 10);
    ctx.fillStyle = '#102032';
    ctx.fillRect(x, y, tileW, tileH);
    ctx.fillStyle = state.irrigationActive ? '#22c55e' : '#475569';
    ctx.fillRect(x, y, 5, tileH);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('DOSING FLOW', x + 13, y + 22);
    ctx.fillStyle = state.irrigationActive ? '#4ade80' : '#94a3b8';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(
      state.irrigationActive ? `${state.flowRateLpm.toFixed(1)} L/m` : 'STANDBY',
      x + 13,
      y + 54,
    );
  }

  // Rolling 20-second Live Canopy Temp Waveform Strip
  const spX = 18;
  const spY = 228;
  const spW = w - 36;
  const spH = 44;
  ctx.fillStyle = '#0b1826';
  ctx.fillRect(spX, spY, spW, spH);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(spX, spY, spW, spH);
  if (tempHistory.length >= 2) {
    const minT = Math.min(...tempHistory) - 0.4;
    const maxT = Math.max(...tempHistory) + 0.4;
    const span = Math.max(0.8, maxT - minT);
    ctx.beginPath();
    for (let i = 0; i < tempHistory.length; i++) {
      const px = spX + 8 + (i / Math.max(1, tempHistory.length - 1)) * (spW - 16);
      const py = spY + spH - 6 - ((tempHistory[i] - minT) / span) * (spH - 12);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('20s LIVE CLIMATE TRACE', spX + 8, spY + 14);

  // Bottom Actuator Relay Bank (6 LED buttons)
  ctx.fillStyle = '#0c1928';
  ctx.fillRect(18, 280, w - 36, 92);
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 280, w - 36, 92);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('ACTUATOR RELAY OUTPUTS · CLICK TO CONTROL', 30, 300);

  const relays = [
    { name: 'PUMP', on: state.irrigationActive, onCol: '#22c55e' },
    { name: 'FANS', on: state.fansActive, onCol: '#38bdf8' },
    { name: 'FOG', on: state.foggerActive, onCol: '#06b6d4' },
    { name: 'VENT', on: state.ventOpen, onCol: '#f59e0b' },
    { name: 'LED', on: state.growLightActive, onCol: '#e879f9' },
    { name: 'CO2', on: state.co2DosingActive, onCol: '#14b8a6' },
  ];

  relays.forEach((r, idx) => {
    const rx = 30 + idx * 76;
    const ry = 312;
    ctx.fillStyle = r.on ? r.onCol : '#1e293b';
    ctx.fillRect(rx, ry, 66, 46);
    ctx.fillStyle = r.on ? '#05101a' : '#64748b';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(r.name, rx + 10, ry + 29);
  });
}

function createGaugeDialTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Green / amber / red pressure arc
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(cx, cy, 46, Math.PI * 0.75, Math.PI * 1.65);
  ctx.stroke();
  ctx.strokeStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, 46, Math.PI * 1.65, Math.PI * 2.25);
  ctx.stroke();

  // Tick marks
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 35, cy + Math.sin(a) * 35);
    ctx.lineTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('BAR', cx, cy + 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createRotameterScaleTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 256);

  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px monospace';
  for (let i = 0; i <= 10; i++) {
    const y = 232 - i * 21;
    const major = i % 2 === 0;
    ctx.lineWidth = major ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(6, y);
    ctx.lineTo(major ? 28 : 18, y);
    ctx.stroke();
    if (major) {
      ctx.fillText(`${i * 10}`, 32, y + 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createHiveLabelTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 192);

  // Commercial Koppert-style yellow & charcoal pollination band
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 24, 256, 44);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 68, 256, 8);

  // Stylized hexagon cells on right
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const hx = 212 + (i % 2) * 16;
    const hy = 38 + i * 11;
    ctx.beginPath();
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const px = hx + Math.cos(a) * 8;
      const py = hy + Math.sin(a) * 8;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText('NATUPOL HIVE', 14, 54);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('BOMBUS TERRESTRIS', 14, 102);
  ctx.fillText('BIOPOLLINATION UNIT', 14, 122);

  // Ventilation slot graphics
  ctx.fillStyle = '#334155';
  for (let v = 0; v < 5; v++) {
    ctx.fillRect(18 + v * 16, 144, 9, 26);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createAntiThripsMeshTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.08)';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i + 0.5, 0);
    ctx.lineTo(i + 0.5, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i + 0.5);
    ctx.lineTo(size, i + 0.5);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 5);
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createHelicalTendrilGeometry(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const turns = 2.6;
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    const r = 0.008 + (1 - t) * 0.012;
    pts.push(new THREE.Vector3(Math.cos(angle) * r + t * 0.045, t * 0.032 - 0.01, Math.sin(angle) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 20, 0.0018, 5, false);
}

export function buildPolyhouseNextMicroDetails(
  params: PolyhouseNextMicroParams,
): PolyhouseNextMicroRig {
  const { polyW: pw, polyD: pd, polyH: ph, bedXs, plantZs, anisotropy, disposables } = params;

  const group = new THREE.Group();
  const indoorOnlyGroup = new THREE.Group();
  group.add(indoorOnlyGroup);

  // Shared PBR materials
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xd0d8e0,
    roughness: 0.24,
    metalness: 0.88,
  });
  const galvanizedMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b2,
    roughness: 0.38,
    metalness: 0.78,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x2c3540,
    roughness: 0.52,
    metalness: 0.65,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a34a,
    roughness: 0.28,
    metalness: 0.86,
  });
  const pvcDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.45,
    metalness: 0.14,
  });
  const pvcBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.36,
    metalness: 0.1,
  });
  const redSafetyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.32,
    metalness: 0.18,
  });
  const clearAcrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f6ff,
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const kraftMat = new THREE.MeshStandardMaterial({
    color: 0xc29b6b,
    roughness: 0.86,
    metalness: 0.02,
  });
  const whitePlasticMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.42,
    metalness: 0.06,
  });

  disposables.push(
    stainlessMat,
    galvanizedMat,
    darkIronMat,
    brassMat,
    pvcDarkMat,
    pvcBlueMat,
    redSafetyMat,
    clearAcrylicMat,
    kraftMat,
    whitePlasticMat,
  );

  // =========================================================================
  // UPGRADE #1: PRECISION FERTIGATION DOSING SKID (ROTAMETERS + VENTURI + DISC FILTER)
  // Positioned cleanly along left rear-mid wall (x = -4.76, z = -2.05) next to Tanks A/B & CO2
  // =========================================================================
  const dosingSkid = new THREE.Group();
  dosingSkid.position.set(-pw + 0.38, 0, -2.02);
  dosingSkid.rotation.y = Math.PI / 2;

  const skidFrameBaseGeo = new THREE.BoxGeometry(0.86, 0.04, 0.34);
  const skidPostGeo = new THREE.BoxGeometry(0.036, 1.18, 0.036);
  const skidCrossGeo = new THREE.BoxGeometry(0.84, 0.036, 0.036);
  const skidBase = new THREE.Mesh(skidFrameBaseGeo, darkIronMat);
  skidBase.position.y = 0.02;
  dosingSkid.add(skidBase);

  for (const px of [-0.39, 0.39]) {
    const post = new THREE.Mesh(skidPostGeo, stainlessMat);
    post.position.set(px, 0.61, -0.08);
    post.castShadow = true;
    dosingSkid.add(post);
  }
  for (const cy of [0.32, 0.72, 1.16]) {
    const bar = new THREE.Mesh(skidCrossGeo, stainlessMat);
    bar.position.set(0, cy, -0.08);
    dosingSkid.add(bar);
  }

  // 3 Vertical Acrylic Rotameter Flow Tubes (Stock A, Stock B, Acid pH-) with animated stainless bobbins
  const rotaTubeGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.36, 14);
  const rotaCapGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.028, 12);
  const rotaBobbinGeo = new THREE.ConeGeometry(0.015, 0.032, 10);
  rotaBobbinGeo.rotateX(Math.PI); // inverted conical float bobbin
  const rotaScaleTex = createRotameterScaleTexture(anisotropy, disposables);
  const rotaScaleGeo = new THREE.PlaneGeometry(0.042, 0.32);
  const rotaScaleMat = new THREE.MeshBasicMaterial({
    map: rotaScaleTex,
    transparent: true,
    depthWrite: false,
  });

  const dosingLiquidColors = [0x14b8a6, 0xf59e0b, 0x38bdf8];
  const rotaLiquidGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.34, 10);
  const rotaBobbins: Array<{ mesh: THREE.Mesh; baseY: number; bias: number }> = [];
  const venturiCones: THREE.Mesh[] = [];
  const venturiConeGeo = new THREE.CylinderGeometry(0.014, 0.026, 0.095, 12);
  const checkValveGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.055, 8);

  [-0.24, 0.0, 0.24].forEach((rx, idx) => {
    const liqMat = new THREE.MeshPhysicalMaterial({
      color: dosingLiquidColors[idx],
      emissive: dosingLiquidColors[idx],
      emissiveIntensity: 0.22,
      roughness: 0.14,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    disposables.push(liqMat);

    const liq = new THREE.Mesh(rotaLiquidGeo, liqMat);
    liq.position.set(rx, 0.94, 0.02);
    liq.renderOrder = 3;

    const glass = new THREE.Mesh(rotaTubeGeo, clearAcrylicMat);
    glass.position.set(rx, 0.94, 0.02);
    glass.renderOrder = 4;

    const topCap = new THREE.Mesh(rotaCapGeo, pvcDarkMat);
    topCap.position.set(rx, 1.13, 0.02);
    const botCap = new THREE.Mesh(rotaCapGeo, pvcDarkMat);
    botCap.position.set(rx, 0.75, 0.02);

    const scale = new THREE.Mesh(rotaScaleGeo, rotaScaleMat);
    scale.position.set(rx + 0.032, 0.94, 0.024);

    const bobbin = new THREE.Mesh(rotaBobbinGeo, stainlessMat);
    bobbin.position.set(rx, 0.80, 0.02);
    bobbin.renderOrder = 5;
    rotaBobbins.push({ mesh: bobbin, baseY: 0.80, bias: 0.78 + idx * 0.11 });

    // Brass Venturi Injector + Inline Check Valve below each rotameter
    const venturiTop = new THREE.Mesh(venturiConeGeo, brassMat);
    venturiTop.position.set(rx, 0.64, 0.02);
    const venturiBot = new THREE.Mesh(venturiConeGeo, brassMat);
    venturiBot.rotation.x = Math.PI;
    venturiBot.position.set(rx, 0.56, 0.02);
    const checkValve = new THREE.Mesh(checkValveGeo, pvcBlueMat);
    checkValve.position.set(rx, 0.46, 0.02);
    venturiCones.push(venturiTop);

    dosingSkid.add(liq, glass, topCap, botCap, scale, bobbin, venturiTop, venturiBot, checkValve);
  });

  // Mainline Horizontal Header + Inline Y-Screen/Disc Filter + Dual Analog Pressure-Drop Gauges
  const headerPipeGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.88, 12);
  headerPipeGeo.rotateZ(Math.PI / 2);
  const headerPipe = new THREE.Mesh(headerPipeGeo, pvcDarkMat);
  headerPipe.position.set(0, 0.36, 0.04);

  const discFilterBodyGeo = new THREE.CylinderGeometry(0.056, 0.052, 0.24, 14);
  const discFilter = new THREE.Mesh(discFilterBodyGeo, pvcDarkMat);
  discFilter.position.set(0.02, 0.24, 0.08);
  discFilter.rotation.x = 0.52;
  const discFilterRingGeo = new THREE.TorusGeometry(0.056, 0.008, 8, 18);
  const discFilterRing = new THREE.Mesh(discFilterRingGeo, redSafetyMat);
  discFilterRing.position.set(0.02, 0.31, 0.04);
  discFilterRing.rotation.x = Math.PI / 2 + 0.52;

  const gaugeDialTex = createGaugeDialTexture(anisotropy, disposables);
  const gaugeCaseGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.024, 18);
  gaugeCaseGeo.rotateX(Math.PI / 2);
  const gaugeFaceGeo = new THREE.CircleGeometry(0.039, 18);
  const gaugeFaceMat = new THREE.MeshBasicMaterial({ map: gaugeDialTex });
  const gaugeNeedleGeo = new THREE.BoxGeometry(0.004, 0.032, 0.003);
  gaugeNeedleGeo.translate(0, 0.012, 0);
  const gaugeNeedles: THREE.Mesh[] = [];

  [-0.22, 0.22].forEach((gx) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.07, 8), brassMat);
    stem.position.set(gx, 0.41, 0.04);
    const gCase = new THREE.Mesh(gaugeCaseGeo, stainlessMat);
    gCase.position.set(gx, 0.465, 0.04);
    const gFace = new THREE.Mesh(gaugeFaceGeo, gaugeFaceMat);
    gFace.position.set(gx, 0.465, 0.053);
    const needle = new THREE.Mesh(gaugeNeedleGeo, redSafetyMat);
    needle.position.set(gx, 0.465, 0.056);
    gaugeNeedles.push(needle);
    dosingSkid.add(stem, gCase, gFace, needle);
    disposables.push(stem.geometry);
  });

  dosingSkid.add(headerPipe, discFilter, discFilterRing);
  indoorOnlyGroup.add(dosingSkid);

  disposables.push(
    skidFrameBaseGeo,
    skidPostGeo,
    skidCrossGeo,
    rotaTubeGeo,
    rotaCapGeo,
    rotaBobbinGeo,
    rotaScaleGeo,
    rotaScaleMat,
    rotaLiquidGeo,
    venturiConeGeo,
    checkValveGeo,
    headerPipeGeo,
    discFilterBodyGeo,
    discFilterRingGeo,
    gaugeCaseGeo,
    gaugeFaceGeo,
    gaugeFaceMat,
    gaugeNeedleGeo,
  );

  // =========================================================================
  // UPGRADE #6: DIGITAL GREENHOUSE CLIMATE CONTROLLER CABINET (PLC HMI WALL PANEL)
  // Mounted near front-right polyhouse interior entry post (x = +4.86, z = +3.52)
  // =========================================================================
  const plcGroup = new THREE.Group();
  plcGroup.position.set(pw - 0.24, 0, pd - 0.56);
  plcGroup.rotation.y = -Math.PI * 0.62;

  const plcBodyGeo = new THREE.BoxGeometry(0.56, 0.72, 0.22);
  const plcDoorBezelGeo = new THREE.BoxGeometry(0.52, 0.68, 0.025);
  const plcRoofCapGeo = new THREE.BoxGeometry(0.60, 0.03, 0.28);
  const plcConduitGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.08, 10);
  const plcStanchionGeo = new THREE.BoxGeometry(0.055, 1.08, 0.055);
  const plcFootGeo = new THREE.BoxGeometry(0.16, 0.018, 0.16);

  const plcFoot = new THREE.Mesh(plcFootGeo, darkIronMat);
  plcFoot.position.set(0, 0.009, 0);
  const plcPost = new THREE.Mesh(plcStanchionGeo, galvanizedMat);
  plcPost.position.set(0, 0.54, -0.04);
  const plcBody = new THREE.Mesh(plcBodyGeo, stainlessMat);
  plcBody.position.set(0, 1.42, 0);
  plcBody.castShadow = true;
  const plcBezel = new THREE.Mesh(plcDoorBezelGeo, darkIronMat);
  plcBezel.position.set(0, 1.42, 0.11);
  const plcCap = new THREE.Mesh(plcRoofCapGeo, stainlessMat);
  plcCap.position.set(0, 1.795, 0.01);

  for (const cx of [-0.14, 0.14]) {
    const cond = new THREE.Mesh(plcConduitGeo, galvanizedMat);
    cond.position.set(cx, 0.54, 0.03);
    plcGroup.add(cond);
  }

  // Live HMI CanvasTexture touchscreen
  const hmi = createPlcHmiCanvas(anisotropy);
  const hmiScreenGeo = new THREE.PlaneGeometry(0.42, 0.315);
  const hmiScreenMat = new THREE.MeshBasicMaterial({ map: hmi.texture });
  const hmiScreen = new THREE.Mesh(hmiScreenGeo, hmiScreenMat);
  hmiScreen.position.set(0, 1.52, 0.125);

  // Red Emergency-Stop Mushroom Button + Yellow Shroud + 3 Physical Pilot Indicator LEDs
  const estopBaseGeo = new THREE.CylinderGeometry(0.036, 0.038, 0.018, 14);
  estopBaseGeo.rotateX(Math.PI / 2);
  const estopBtnGeo = new THREE.SphereGeometry(0.028, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6);
  estopBtnGeo.rotateX(Math.PI / 2);
  const estopBaseMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
  const estopBase = new THREE.Mesh(estopBaseGeo, estopBaseMat);
  estopBase.position.set(0.16, 1.22, 0.124);
  const estopBtn = new THREE.Mesh(estopBtnGeo, redSafetyMat);
  estopBtn.position.set(0.16, 1.22, 0.132);

  const pilotGeo = new THREE.SphereGeometry(0.014, 8, 8);
  const pilotGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const pilotAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const pilotCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const pilotLights = [
    { mat: pilotGreenMat, x: -0.17 },
    { mat: pilotCyanMat, x: -0.11 },
    { mat: pilotAmberMat, x: -0.05 },
  ];
  pilotLights.forEach((pl) => {
    const m = new THREE.Mesh(pilotGeo, pl.mat);
    m.position.set(pl.x, 1.22, 0.126);
    plcGroup.add(m);
  });

  const hitMeshes: THREE.Mesh[] = [];
  const plcHitGeo = new THREE.BoxGeometry(0.68, 0.88, 0.42);
  const plcHitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const plcHit = new THREE.Mesh(plcHitGeo, plcHitMat);
  plcHit.position.set(0, 1.44, 0.08);
  plcHit.userData.boardId = 'climate-plc';
  plcHit.userData.boardLabel = 'Climate PLC Control Panel';
  plcGroup.add(plcFoot, plcPost, plcBody, plcBezel, plcCap, hmiScreen, estopBase, estopBtn, plcHit);
  indoorOnlyGroup.add(plcGroup);
  hitMeshes.push(plcHit);
  disposables.push(plcHitGeo, plcHitMat);

  disposables.push(
    plcBodyGeo,
    plcDoorBezelGeo,
    plcRoofCapGeo,
    plcConduitGeo,
    plcStanchionGeo,
    plcFootGeo,
    hmi.texture,
    hmiScreenGeo,
    hmiScreenMat,
    estopBaseGeo,
    estopBtnGeo,
    estopBaseMat,
    pilotGeo,
    pilotGreenMat,
    pilotAmberMat,
    pilotCyanMat,
  );

  // =========================================================================
  // UPGRADE #7: MICRO-STRUCTURAL POLYHOUSE JOINERY & HARDWARE
  // - Aluminum wiggle-wire channels along both eaves
  // - Diagonal galvanized wind-bracing X-cables + steel turnbuckles in 4 corner bays
  // - Motorized roll-up side-curtain gearbox housings + rotating torque shafts
  // - Instanced bolted concrete anchor baseplates (4 hex bolts per arch post)
  // =========================================================================
  const eaveChannelGeo = new THREE.BoxGeometry(0.036, 0.042, pd * 2 + 0.08);
  const wiggleWireGeo = new THREE.CylinderGeometry(0.004, 0.004, pd * 2, 6);
  wiggleWireGeo.rotateX(Math.PI / 2);

  [-1, 1].forEach((side) => {
    const channel = new THREE.Mesh(eaveChannelGeo, stainlessMat);
    channel.position.set(side * (pw + 0.015), ph + 0.01, 0);
    const wire = new THREE.Mesh(wiggleWireGeo, galvanizedMat);
    wire.position.set(side * (pw + 0.034), ph + 0.01, 0);
    indoorOnlyGroup.add(channel, wire);
  });

  // Diagonal X-Wind-Bracing Cables + Center Turnbuckles in the 4 corner side bays
  const braceDiagLen = Math.hypot(2.05, ph - 0.28);
  const braceCableGeo = new THREE.CylinderGeometry(0.0055, 0.0055, braceDiagLen, 6);
  const turnbuckleGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8);
  const cornerBayZs = [-3.075, 3.075];
  [-1, 1].forEach((side) => {
    cornerBayZs.forEach((bz) => {
      const midY = 0.24 + (ph - 0.28) * 0.5;
      const angle = Math.atan2(2.05, ph - 0.28);
      for (const dir of [-1, 1]) {
        const cable = new THREE.Mesh(braceCableGeo, galvanizedMat);
        cable.position.set(side * (pw - 0.025), midY, bz);
        cable.rotation.x = dir * angle;
        const tb = new THREE.Mesh(turnbuckleGeo, stainlessMat);
        tb.position.set(side * (pw - 0.025), midY, bz);
        tb.rotation.x = dir * angle;
        indoorOnlyGroup.add(cable, tb);
      }
    });
  });

  // Motorized Roll-Up Side-Curtain Gearboxes & Rotating Torque Pipes (left + right walls)
  const torquePipeGeo = new THREE.CylinderGeometry(0.019, 0.019, pd * 2 + 0.12, 10);
  torquePipeGeo.rotateX(Math.PI / 2);
  const gearboxGeo = new THREE.BoxGeometry(0.11, 0.14, 0.18);
  const motorCylGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.16, 12);
  motorCylGeo.rotateX(Math.PI / 2);

  const curtainShafts: Array<{ group: THREE.Group; pipe: THREE.Mesh; side: number }> = [];
  [-1, 1].forEach((side) => {
    const shaftGroup = new THREE.Group();
    shaftGroup.position.set(side * (pw + 0.06), 0.34, 0);
    const pipe = new THREE.Mesh(torquePipeGeo, galvanizedMat);
    const gearbox = new THREE.Mesh(gearboxGeo, darkIronMat);
    gearbox.position.set(side * 0.02, 0, pd - 0.18);
    const motor = new THREE.Mesh(motorCylGeo, pvcBlueMat);
    motor.position.set(side * 0.02, 0.02, pd - 0.35);
    shaftGroup.add(pipe, gearbox, motor);
    indoorOnlyGroup.add(shaftGroup);
    curtainShafts.push({ group: shaftGroup, pipe, side });
  });

  // Instanced Bolted Concrete Anchor Baseplates + 4 Hex Bolts at every arch post base
  const archZs = [-pd, -pd * 0.5, 0, pd * 0.5, pd];
  const plateCount = archZs.length * 2;
  const anchorPlateGeo = new THREE.BoxGeometry(0.20, 0.018, 0.20);
  const hexBoltGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.028, 6);
  const plateInst = new THREE.InstancedMesh(anchorPlateGeo, darkIronMat, plateCount);
  const boltInst = new THREE.InstancedMesh(hexBoltGeo, stainlessMat, plateCount * 4);
  let pIdx = 0;
  let bIdx = 0;
  [-1, 1].forEach((side) => {
    archZs.forEach((az) => {
      const px = side * pw;
      _dummy.position.set(px, 0.009, az);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      plateInst.setMatrixAt(pIdx++, _dummy.matrix);

      for (const [bxOff, bzOff] of [[-0.068, -0.068], [0.068, -0.068], [-0.068, 0.068], [0.068, 0.068]]) {
        _dummy.position.set(px + bxOff, 0.024, az + bzOff);
        _dummy.updateMatrix();
        boltInst.setMatrixAt(bIdx++, _dummy.matrix);
      }
    });
  });
  plateInst.instanceMatrix.needsUpdate = true;
  boltInst.instanceMatrix.needsUpdate = true;
  plateInst.computeBoundingSphere();
  boltInst.computeBoundingSphere();
  indoorOnlyGroup.add(plateInst, boltInst);

  disposables.push(
    eaveChannelGeo,
    wiggleWireGeo,
    braceCableGeo,
    turnbuckleGeo,
    torquePipeGeo,
    gearboxGeo,
    motorCylGeo,
    anchorPlateGeo,
    hexBoltGeo,
  );

  // =========================================================================
  // UPGRADE #3: BUMBLEBEE KOPPERT-STYLE POLLINATION HIVE BOX + ANIMATED BEES
  // Placed cleanly on a shaded tripod stand in the rear central aisle (x = 0.78, z = -3.48)
  // =========================================================================
  const hiveGroup = new THREE.Group();
  hiveGroup.position.set(0.76, 0, -3.52);
  hiveGroup.rotation.y = -0.28;

  // Shaded galvanized tripod stand grounded at y = 0
  const tripodLegGeo = new THREE.CylinderGeometry(0.013, 0.015, 0.56, 8);
  const tripodPlateGeo = new THREE.BoxGeometry(0.36, 0.02, 0.30);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const leg = new THREE.Mesh(tripodLegGeo, galvanizedMat);
    leg.position.set(Math.cos(a) * 0.14, 0.27, Math.sin(a) * 0.14);
    leg.rotation.z = Math.cos(a) * 0.18;
    leg.rotation.x = -Math.sin(a) * 0.18;
    leg.castShadow = true;
    hiveGroup.add(leg);
  }
  const standTop = new THREE.Mesh(tripodPlateGeo, darkIronMat);
  standTop.position.y = 0.53;
  hiveGroup.add(standTop);

  // Commercial white/yellow Koppert hive box + dual flight-gate porch + sloped shade awning
  const hiveLabelTex = createHiveLabelTexture(anisotropy, disposables);
  const hiveFrontMat = new THREE.MeshStandardMaterial({ map: hiveLabelTex, roughness: 0.46 });
  const hiveBoxGeo = new THREE.BoxGeometry(0.32, 0.25, 0.26);
  const hiveBox = new THREE.Mesh(hiveBoxGeo, [
    whitePlasticMat,
    whitePlasticMat,
    whitePlasticMat,
    whitePlasticMat,
    hiveFrontMat,
    whitePlasticMat,
  ]);
  hiveBox.position.y = 0.665;
  hiveBox.castShadow = true;

  const hivePorchGeo = new THREE.BoxGeometry(0.11, 0.02, 0.06);
  const hivePorch = new THREE.Mesh(hivePorchGeo, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 }));
  hivePorch.position.set(0.05, 0.585, 0.155);
  const hiveHoleGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.02, 10);
  hiveHoleGeo.rotateX(Math.PI / 2);
  const hiveHole = new THREE.Mesh(hiveHoleGeo, pvcDarkMat);
  hiveHole.position.set(0.05, 0.605, 0.13);

  const awningGeo = new THREE.BoxGeometry(0.42, 0.014, 0.36);
  const awning = new THREE.Mesh(awningGeo, whitePlasticMat);
  awning.position.set(0, 0.84, 0.01);
  awning.rotation.x = 0.12;
  const awningPostGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.075, 6);
  for (const [ax, az] of [[-0.14, -0.11], [0.14, -0.11], [-0.14, 0.11], [0.14, 0.11]]) {
    const ap = new THREE.Mesh(awningPostGeo, galvanizedMat);
    ap.position.set(ax, 0.81, az);
    hiveGroup.add(ap);
  }
  hiveGroup.add(hiveBox, hivePorch, hiveHole, awning);

  // 5 Composite Animated Bumblebees (fuzzy yellow/black banded thorax + translucent fluttering wings)
  const beeBodyGeo = new THREE.SphereGeometry(0.012, 8, 6);
  beeBodyGeo.scale(0.85, 0.82, 1.45);
  const beeStripeGeo = new THREE.TorusGeometry(0.0095, 0.0032, 6, 12);
  const beeWingGeo = new THREE.PlaneGeometry(0.022, 0.011);
  const beeBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72 });
  const beeYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  const beeWingMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const bees: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    phase: number;
    targetX: number;
    targetZ: number;
  }> = [];

  for (let b = 0; b < 5; b++) {
    const bg = new THREE.Group();
    const body = new THREE.Mesh(beeBodyGeo, beeBlackMat);
    const stripe = new THREE.Mesh(beeStripeGeo, beeYellowMat);
    stripe.position.z = 0.002;
    const lw = new THREE.Mesh(beeWingGeo, beeWingMat);
    lw.position.set(-0.012, 0.008, 0);
    const rw = new THREE.Mesh(beeWingGeo, beeWingMat);
    rw.position.set(0.012, 0.008, 0);
    bg.add(body, stripe, lw, rw);
    indoorOnlyGroup.add(bg);
    bees.push({
      group: bg,
      leftWing: lw,
      rightWing: rw,
      phase: b * 1.25,
      targetX: bedXs[(b + 1) % bedXs.length],
      targetZ: plantZs[(b * 2) % plantZs.length],
    });
  }
  indoorOnlyGroup.add(hiveGroup);

  disposables.push(
    tripodLegGeo,
    tripodPlateGeo,
    hiveFrontMat,
    hiveBoxGeo,
    hivePorchGeo,
    hivePorch.material as THREE.Material,
    hiveHoleGeo,
    awningGeo,
    awningPostGeo,
    beeBodyGeo,
    beeStripeGeo,
    beeWingGeo,
    beeBlackMat,
    beeYellowMat,
    beeWingMat,
  );

  // =========================================================================
  // UPGRADE #5: WALKWAY RAIL-MOUNTED HARVEST TROLLEY & CROP-MATCHED CRATES
  // Twin galvanized heating/trolley pipe rails along central aisle (x = ±0.34)
  // =========================================================================
  const railLen = 6.75;
  const railPipeGeo = new THREE.CylinderGeometry(0.022, 0.022, railLen, 10);
  railPipeGeo.rotateX(Math.PI / 2);
  const railSupportGeo = new THREE.BoxGeometry(0.06, 0.055, 0.04);

  [-0.34, 0.34].forEach((rx) => {
    const rail = new THREE.Mesh(railPipeGeo, galvanizedMat);
    rail.position.set(rx, 0.055, 0.05);
    rail.castShadow = true;
    indoorOnlyGroup.add(rail);
    for (let sz = -3.1; sz <= 3.2; sz += 1.26) {
      const sup = new THREE.Mesh(railSupportGeo, darkIronMat);
      sup.position.set(rx, 0.027, sz);
      indoorOnlyGroup.add(sup);
    }
  });

  // Wheeled Stainless Rail-Guided Harvest Trolley
  const trolleyGroup = new THREE.Group();
  trolleyGroup.position.set(0, 0.075, 1.45);

  const deckGeo = new THREE.BoxGeometry(0.76, 0.032, 1.08);
  const upperDeckGeo = new THREE.BoxGeometry(0.74, 0.024, 0.98);
  const cornerPostGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.86, 8);
  const handleBarGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.72, 8);
  handleBarGeo.rotateZ(Math.PI / 2);
  const railWheelGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.034, 14);
  railWheelGeo.rotateZ(Math.PI / 2);
  const wheelFlangeGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.008, 14);
  wheelFlangeGeo.rotateZ(Math.PI / 2);

  const lowerDeck = new THREE.Mesh(deckGeo, stainlessMat);
  lowerDeck.position.y = 0.085;
  lowerDeck.castShadow = true;
  const upperDeck = new THREE.Mesh(upperDeckGeo, stainlessMat);
  upperDeck.position.y = 0.52;
  trolleyGroup.add(lowerDeck, upperDeck);

  for (const [cx, cz] of [[-0.35, -0.49], [0.35, -0.49], [-0.35, 0.49], [0.35, 0.49]]) {
    const p = new THREE.Mesh(cornerPostGeo, stainlessMat);
    p.position.set(cx, 0.49, cz);
    trolleyGroup.add(p);
  }
  const pushHandle = new THREE.Mesh(handleBarGeo, pvcDarkMat);
  pushHandle.position.set(0, 0.92, 0.49);
  trolleyGroup.add(pushHandle);

  const trolleyWheels: THREE.Group[] = [];
  for (const [wx, wz] of [[-0.34, -0.36], [0.34, -0.36], [-0.34, 0.36], [0.34, 0.36]]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.036, wz);
    const wheel = new THREE.Mesh(railWheelGeo, darkIronMat);
    const flL = new THREE.Mesh(wheelFlangeGeo, stainlessMat);
    flL.position.x = -0.02;
    const flR = new THREE.Mesh(wheelFlangeGeo, stainlessMat);
    flR.position.x = 0.02;
    wg.add(wheel, flL, flR);
    trolleyGroup.add(wg);
    trolleyWheels.push(wg);
  }

  // 4 Crop-Matched Picking Crates stacked on the trolley (material + produce color adapt to active crop!)
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48 });
  const crateProduceMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.26 });
  const pickCrateGeo = new THREE.BoxGeometry(0.56, 0.19, 0.40);
  const pickProduceGeo = new THREE.SphereGeometry(0.038, 7, 6);

  const trolleyCrates: THREE.Group[] = [];
  const cratePositions: Array<[number, number, number]> = [
    [0, 0.195, -0.24],
    [0, 0.195, 0.24],
    [0, 0.625, -0.22],
    [0, 0.625, 0.22],
  ];
  cratePositions.forEach(([cx, cy, cz]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    const box = new THREE.Mesh(pickCrateGeo, crateMat);
    box.castShadow = true;
    cg.add(box);
    for (let i = 0; i < 8; i++) {
      const pm = new THREE.Mesh(pickProduceGeo, crateProduceMat);
      pm.position.set(-0.18 + (i % 4) * 0.12, 0.095, i < 4 ? -0.08 : 0.08);
      cg.add(pm);
    }
    trolleyGroup.add(cg);
    trolleyCrates.push(cg);
  });

  indoorOnlyGroup.add(trolleyGroup);

  disposables.push(
    railPipeGeo,
    railSupportGeo,
    deckGeo,
    upperDeckGeo,
    cornerPostGeo,
    handleBarGeo,
    railWheelGeo,
    wheelFlangeGeo,
    crateMat,
    crateProduceMat,
    pickCrateGeo,
    pickProduceGeo,
  );

  // =========================================================================
  // UPGRADE #8: BIOLOGICAL PEST CONTROL (IPM) MICRO-STATIONS
  // - Instanced kraft slow-release predatory-mite sachets along all beds/gutters
  // - Fine 50-mesh anti-thrips framed intake vent netting on side walls
  // - Close-up sticky monitoring cards with live pest-stipple indicator
  // =========================================================================
  const sachetCount = bedXs.length * 4;
  const sachetGeo = new THREE.BoxGeometry(0.052, 0.082, 0.009);
  const sachetInst = new THREE.InstancedMesh(sachetGeo, kraftMat, sachetCount);
  const sachetHookGeo = new THREE.TorusGeometry(0.011, 0.0022, 5, 10, Math.PI);
  const sachetHookInst = new THREE.InstancedMesh(sachetHookGeo, whitePlasticMat, sachetCount);
  sachetInst.frustumCulled = false;
  sachetHookInst.frustumCulled = false;
  group.add(sachetInst, sachetHookInst);

  // Framed 50-mesh anti-thrips intake screen panels along lower side vents
  const thripsTex = createAntiThripsMeshTexture(anisotropy, disposables);
  const thripsMat = new THREE.MeshBasicMaterial({
    map: thripsTex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const thripsPanelGeo = new THREE.PlaneGeometry(pd * 1.92, 0.42);
  const thripsFrameGeo = new THREE.BoxGeometry(0.025, 0.44, pd * 1.94);
  const thripsFrameEdgesGeo = new THREE.EdgesGeometry(thripsFrameGeo);
  const thripsFrameMat = new THREE.LineBasicMaterial({ color: 0x94a3b8 });
  [-1, 1].forEach((side) => {
    const net = new THREE.Mesh(thripsPanelGeo, thripsMat);
    net.position.set(side * (pw - 0.032), 0.48, 0);
    net.rotation.y = Math.PI / 2;
    const frame = new THREE.LineSegments(thripsFrameEdgesGeo, thripsFrameMat);
    frame.position.set(side * (pw - 0.032), 0.48, 0);
    indoorOnlyGroup.add(net, frame);
  });

  // Close-up Yellow & Blue IPM Sticky Monitoring Cards on stainless stakes (6 stations)
  const ipmCardGeo = new THREE.BoxGeometry(0.095, 0.145, 0.004);
  const ipmStakeGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.62, 6);
  const ipmYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25 });
  const ipmBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.25 });
  const ipmSpotGeo = new THREE.CircleGeometry(0.006, 6);
  const ipmSpotMat = new THREE.MeshBasicMaterial({ color: 0x18181b, side: THREE.DoubleSide });
  const ipmStations: THREE.Group[] = [];
  const ipmSpotMeshes: THREE.Mesh[] = [];

  bedXs.forEach((bx, idx) => {
    const sg = new THREE.Group();
    const isBlue = idx % 2 === 1;
    sg.position.set(bx + (idx < 3 ? 0.22 : -0.22), 0, idx % 2 === 0 ? -1.8 : 1.8);
    const stake = new THREE.Mesh(ipmStakeGeo, stainlessMat);
    stake.position.y = 0.31;
    const card = new THREE.Mesh(ipmCardGeo, isBlue ? ipmBlueMat : ipmYellowMat);
    card.position.y = 0.64;
    sg.add(stake, card);
    for (let s = 0; s < 5; s++) {
      const spot = new THREE.Mesh(ipmSpotGeo, ipmSpotMat);
      spot.position.set(((s * 37) % 7 - 3) * 0.011, 0.59 + (s % 3) * 0.036, 0.003);
      sg.add(spot);
      ipmSpotMeshes.push(spot);
    }
    group.add(sg);
    ipmStations.push(sg);
  });

  disposables.push(
    sachetGeo,
    sachetHookGeo,
    thripsMat,
    thripsPanelGeo,
    thripsFrameGeo,
    thripsFrameEdgesGeo,
    thripsFrameMat,
    ipmCardGeo,
    ipmStakeGeo,
    ipmYellowMat,
    ipmBlueMat,
    ipmSpotGeo,
    ipmSpotMat,
  );

  // =========================================================================
  // UPGRADE #4: LIVE CANOPY DEW, GUTTATION & LEAF-WETNESS MICRO-BEADS
  // 192 instanced crystal water droplets scaling smoothly when RH >= 80% or foggerActive
  // =========================================================================
  const dewPerPlant = 4;
  const dewCount = bedXs.length * plantZs.length * dewPerPlant;
  const dewGeo = new THREE.SphereGeometry(0.0072, 7, 6);
  const dewMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f7ff,
    roughness: 0.04,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.86,
  });
  const dewInst = new THREE.InstancedMesh(dewGeo, dewMat, dewCount);
  dewInst.frustumCulled = false;
  dewInst.visible = false;
  group.add(dewInst);

  // Precompute deterministic per-bead offsets (zero runtime randoms)
  const dewOffsets: Array<{ bx: number; pz: number; ox: number; oyFrac: number; oz: number; rScale: number }> = [];
  for (let b = 0; b < bedXs.length; b++) {
    for (let s = 0; s < plantZs.length; s++) {
      for (let d = 0; d < dewPerPlant; d++) {
        const angle = (d / dewPerPlant) * Math.PI * 2 + b * 0.7 + s * 1.1;
        const rad = 0.075 + ((b + s + d) % 3) * 0.032;
        dewOffsets.push({
          bx: bedXs[b],
          pz: plantZs[s],
          ox: Math.cos(angle) * rad,
          oyFrac: (d % 4) * 0.28,
          oz: Math.sin(angle) * rad,
          rScale: 0.72 + ((b * 3 + d * 5) % 4) * 0.18,
        });
      }
    }
  }
  disposables.push(dewGeo, dewMat);

  // =========================================================================
  // UPGRADE #10 (PART A): MACRO BOTANICAL TOMATO TENDRILS & STEM TRICHOME SHEEN
  // Shown cleanly on hero tomato plants when modelId === 'polyhouse-drip'
  // =========================================================================
  const tomatoMacroGroup = new THREE.Group();
  const tendrilGeo = createHelicalTendrilGeometry();
  const tendrilMat = new THREE.MeshStandardMaterial({ color: 0x5ca43e, roughness: 0.52 });
  const trichomeGeo = new THREE.CylinderGeometry(0.015, 0.018, 0.48, 8, 1, true);
  const trichomeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9f99d,
    roughness: 0.65,
    sheen: 0.9,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const tendrilCount = bedXs.length * plantZs.length * 2;
  const tendrilInst = new THREE.InstancedMesh(tendrilGeo, tendrilMat, tendrilCount);
  const trichomeInst = new THREE.InstancedMesh(trichomeGeo, trichomeMat, bedXs.length * plantZs.length);
  let tIdx = 0;
  let trIdx = 0;
  for (let b = 0; b < bedXs.length; b++) {
    for (let s = 0; s < plantZs.length; s++) {
      const bx = bedXs[b];
      const pz = plantZs[s];
      _dummy.position.set(bx, 0.42, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      trichomeInst.setMatrixAt(trIdx++, _dummy.matrix);

      for (let k = 0; k < 2; k++) {
        _dummy.position.set(bx + (k === 0 ? 0.025 : -0.025), 0.36 + k * 0.24, pz + (k === 0 ? 0.02 : -0.02));
        _dummy.rotation.set(0.2, b * 0.9 + s * 1.3 + k * Math.PI, 0.12);
        _dummy.scale.setScalar(0.95 + (k % 2) * 0.22);
        _dummy.updateMatrix();
        tendrilInst.setMatrixAt(tIdx++, _dummy.matrix);
      }
    }
  }
  tendrilInst.instanceMatrix.needsUpdate = true;
  trichomeInst.instanceMatrix.needsUpdate = true;
  tendrilInst.computeBoundingSphere();
  trichomeInst.computeBoundingSphere();
  tomatoMacroGroup.add(tendrilInst, trichomeInst);
  group.add(tomatoMacroGroup);

  disposables.push(tendrilGeo, tendrilMat, trichomeGeo, trichomeMat);

  // Dynamic state trackers
  let lastHmiKey = '';
  let lastPlcSec = -1;
  const plcTempHistory: number[] = [];
  let lastCropLayoutKey = '';
  let dewBlend = 0;
  let trolleyZ = 1.45;
  let trolleyDir = -1;
  let smoothedFlow = 0;

  const update = (delta: number, elapsed: number, state: PolyhouseNextMicroState) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    const isIndoor = !state.isOpenField;
    indoorOnlyGroup.visible = isIndoor;

    // 1. Update PLC HMI CanvasTexture live every 1 second (1 Hz) + immediate redraw on state changes
    if (isIndoor) {
      const wallSec = Math.floor(Date.now() / 1000);
      if (wallSec !== lastPlcSec) {
        lastPlcSec = wallSec;
        plcTempHistory.push(state.tempC + Math.sin(wallSec * 0.75) * 0.05);
        if (plcTempHistory.length > 20) plcTempHistory.shift();
      }
      const hmiKey = [
        wallSec,
        state.modelId,
        Math.round(state.tempC * 2),
        Math.round(state.rhPct),
        Math.round(state.vpdKpa * 20),
        Math.round(state.ecDsM * 20),
        Math.round(state.rootPh * 20),
        state.irrigationActive ? 1 : 0,
        state.fansActive ? 1 : 0,
        state.foggerActive ? 1 : 0,
        state.ventOpen ? 1 : 0,
        state.growLightActive ? 1 : 0,
        state.co2DosingActive ? 1 : 0,
      ].join('|');
      if (hmiKey !== lastHmiKey) {
        lastHmiKey = hmiKey;
        redrawPlcHmiCanvas(hmi.ctx, hmi.canvas.width, hmi.canvas.height, state, wallSec, plcTempHistory);
        hmi.texture.needsUpdate = true;
      }
      pilotGreenMat.color.setHex(state.irrigationActive ? 0x22c55e : 0x164e31);
      pilotCyanMat.color.setHex(state.fansActive || state.foggerActive ? 0x38bdf8 : 0x1e3a5f);
      pilotAmberMat.color.setHex(state.vpdKpa > 1.55 || state.tempC > 32 ? 0xf59e0b : 0x451a03);
    }

    // 2. Update Fertigation Rotameter Bobbins & Pressure-Drop Gauge Needles
    const targetFlow = state.irrigationActive ? THREE.MathUtils.clamp(state.flowRateLpm / 12, 0.28, 1.0) : 0;
    smoothedFlow = THREE.MathUtils.damp(smoothedFlow, targetFlow, 4.5, dt);
    for (let i = 0; i < rotaBobbins.length; i++) {
      const b = rotaBobbins[i];
      const bobRipple = state.irrigationActive ? Math.sin(elapsed * 7.5 + i * 1.9) * 0.008 : 0;
      b.mesh.position.y = b.baseY + smoothedFlow * 0.25 * b.bias + bobRipple;
    }
    // Inlet gauge sits slightly higher pressure than outlet gauge across the inline disc filter
    const inletAngle = 2.15 - smoothedFlow * 2.45;
    const outletAngle = 2.15 - smoothedFlow * 2.15;
    if (gaugeNeedles[0]) gaugeNeedles[0].rotation.z = inletAngle;
    if (gaugeNeedles[1]) gaugeNeedles[1].rotation.z = outletAngle;

    // 3. Update Side-Curtain Roll-Up Torque Shafts
    if (isIndoor) {
      const shaftY = 0.28 + THREE.MathUtils.clamp(state.curtainOpenFrac, 0, 1) * (ph - 0.54);
      for (let i = 0; i < curtainShafts.length; i++) {
        const s = curtainShafts[i];
        s.group.position.y = THREE.MathUtils.damp(s.group.position.y, shaftY, 4.0, dt);
        s.pipe.rotation.z = s.group.position.y * 12.0 * s.side;
      }
    }

    // 4. Update Bumblebee Hive & Animated Bees (active during daytime flowering on non-lettuce crops)
    const showBees =
      isIndoor &&
      state.isDay &&
      state.modelId !== 'hydroponic-nft' &&
      state.growthProgress > 0.22;
    for (let i = 0; i < bees.length; i++) {
      const bee = bees[i];
      bee.group.visible = showBees;
      if (!showBees) continue;
      const cycle = (elapsed * 0.19 + bee.phase) % 1;
      const hiveX = 0.78;
      const hiveY = 0.63;
      const hiveZ = -3.38;
      const canopyY = state.modelId === 'strawberry-cocopeat' ? 1.14 : 0.78;

      if (cycle < 0.45) {
        // Outbound flight from hive porch to flowering canopy
        const u = cycle / 0.45;
        const arc = Math.sin(u * Math.PI) * 0.35;
        _vecA.set(
          THREE.MathUtils.lerp(hiveX, bee.targetX, u) + Math.sin(elapsed * 3.8 + i) * 0.08,
          THREE.MathUtils.lerp(hiveY, canopyY, u) + arc,
          THREE.MathUtils.lerp(hiveZ, bee.targetZ, u),
        );
      } else if (cycle < 0.68) {
        // Hover & pollinate blossoms
        const hoverT = (cycle - 0.45) / 0.23;
        _vecA.set(
          bee.targetX + Math.cos(hoverT * Math.PI * 4 + i) * 0.11,
          canopyY + Math.sin(hoverT * Math.PI * 6) * 0.04,
          bee.targetZ + Math.sin(hoverT * Math.PI * 4 + i) * 0.11,
        );
      } else {
        // Return home to Koppert hive porch
        const u = (cycle - 0.68) / 0.32;
        const arc = Math.sin(u * Math.PI) * 0.30;
        _vecA.set(
          THREE.MathUtils.lerp(bee.targetX, hiveX, u),
          THREE.MathUtils.lerp(canopyY, hiveY, u) + arc,
          THREE.MathUtils.lerp(bee.targetZ, hiveZ, u),
        );
      }
      bee.group.position.copy(_vecA);
      bee.group.rotation.y = Math.atan2(bee.targetX - hiveX, bee.targetZ - hiveZ) + (cycle > 0.68 ? Math.PI : 0);
      const flap = Math.sin(elapsed * 65 + i * 2.1) * 0.55;
      bee.leftWing.rotation.z = 0.25 + flap;
      bee.rightWing.rotation.z = -0.25 - flap;
    }

    // 5. Update Rail-Mounted Harvest Trolley & Crop-Matched Picking Crates
    if (isIndoor) {
      if (state.isPlaying) {
        trolleyZ += trolleyDir * dt * 0.22;
        if (trolleyZ < -2.1) {
          trolleyZ = -2.1;
          trolleyDir = 1;
        } else if (trolleyZ > 2.25) {
          trolleyZ = 2.25;
          trolleyDir = -1;
        }
        trolleyGroup.position.z = trolleyZ;
        const wheelSpin = trolleyZ / 0.048;
        for (let i = 0; i < trolleyWheels.length; i++) {
          trolleyWheels[i].rotation.x = wheelSpin;
        }
      }

      // Style picking crates & produce to match active crop + batchCount
      const crateHex =
        state.modelId === 'strawberry-cocopeat'
          ? 0xc89d6c // shallow kraft punnet tray
          : state.modelId === 'hydroponic-nft'
            ? 0x0284c7 // clean sky-blue leafy tote
            : state.modelId === 'open-furrow'
              ? 0xd97706 // amber pepper crate
              : 0x0f766e; // vented teal tomato crate
      const produceHex =
        state.modelId === 'strawberry-cocopeat'
          ? 0xc81828
          : state.modelId === 'hydroponic-nft'
            ? 0x4ade80
            : state.modelId === 'open-furrow'
              ? 0xf59e0b
              : 0xdc2626;
      crateMat.color.setHex(crateHex);
      crateProduceMat.color.setHex(produceHex);

      const visibleCrates = Math.max(2, Math.min(4, 2 + Math.floor(state.batchCount / 2)));
      for (let i = 0; i < trolleyCrates.length; i++) {
        trolleyCrates[i].visible = i < visibleCrates;
        trolleyCrates[i].scale.y = state.modelId === 'strawberry-cocopeat' ? 0.68 : 1.0;
      }
    }

    // 6. Update IPM Predatory-Mite Sachets & Sticky Trap Elevations when crop model changes
    const isTabletop = state.modelId === 'strawberry-cocopeat';
    const layoutKey = `${state.modelId}|${isIndoor ? 1 : 0}`;
    if (layoutKey !== lastCropLayoutKey) {
      lastCropLayoutKey = layoutKey;
      const sachetY = isTabletop ? 0.94 : state.modelId === 'hydroponic-nft' ? 0.34 : 0.48;
      const sachetXOff = isTabletop ? 0.145 : 0.18;
      let idx = 0;
      const zSlots = [-2.7, -0.9, 0.9, 2.7];
      for (let b = 0; b < bedXs.length; b++) {
        const bx = bedXs[b];
        const sideSign = b < 3 ? 1 : -1;
        for (let z = 0; z < zSlots.length; z++) {
          _dummy.position.set(bx + sideSign * sachetXOff, sachetY, zSlots[z]);
          _dummy.rotation.set(0, sideSign > 0 ? Math.PI / 2 : -Math.PI / 2, 0.08 * sideSign);
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          sachetInst.setMatrixAt(idx, _dummy.matrix);

          _dummy.position.set(bx + sideSign * sachetXOff, sachetY + 0.044, zSlots[z]);
          _dummy.updateMatrix();
          sachetHookInst.setMatrixAt(idx, _dummy.matrix);
          idx++;
        }
      }
      sachetInst.instanceMatrix.needsUpdate = true;
      sachetHookInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < ipmStations.length; i++) {
        ipmStations[i].position.y = isTabletop ? 0.56 : 0.0;
      }
    }

    // Show IPM pest stipple dots proportional to live pestPressure
    const activeSpots = Math.round(THREE.MathUtils.clamp(state.pestPressure, 0, 1) * 5);
    for (let i = 0; i < ipmSpotMeshes.length; i++) {
      ipmSpotMeshes[i].visible = (i % 5) < activeSpots;
    }

    // 7. Update Live Canopy Dew & Leaf-Wetness Micro-Beads
    const dewTarget =
      state.foggerActive
        ? 1.0
        : state.rhPct >= 78
          ? THREE.MathUtils.clamp((state.rhPct - 76) / 18, 0.25, 1.0)
          : 0.0;
    dewBlend = THREE.MathUtils.damp(dewBlend, dewTarget, 2.2, dt);
    if (dewBlend > 0.04 && state.growthProgress > 0.12) {
      dewInst.visible = true;
      const baseY =
        state.modelId === 'strawberry-cocopeat'
          ? 1.04
          : state.modelId === 'hydroponic-nft'
            ? 0.23
            : state.modelId === 'open-furrow'
              ? 0.34
              : 0.32;
      const spanY =
        state.modelId === 'strawberry-cocopeat'
          ? 0.12
          : state.modelId === 'hydroponic-nft'
            ? 0.11
            : 0.44 * THREE.MathUtils.clamp(state.growthProgress, 0.35, 1.0);
      const shimmer = 0.92 + Math.sin(elapsed * 2.6) * 0.08;
      for (let i = 0; i < dewOffsets.length; i++) {
        const d = dewOffsets[i];
        _dummy.position.set(d.bx + d.ox, baseY + d.oyFrac * spanY, d.pz + d.oz);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(d.rScale * dewBlend * shimmer);
        _dummy.updateMatrix();
        dewInst.setMatrixAt(i, _dummy.matrix);
      }
      dewInst.instanceMatrix.needsUpdate = true;
    } else {
      dewInst.visible = false;
    }

    // 8. Macro Botanical Tomato Tendrils & Trichome Sheen (only on tomato crop)
    tomatoMacroGroup.visible =
      state.modelId === 'polyhouse-drip' && state.growthProgress > 0.28;
    if (tomatoMacroGroup.visible) {
      const s = THREE.MathUtils.clamp((state.growthProgress - 0.22) / 0.55, 0.3, 1.0);
      tomatoMacroGroup.scale.set(1, s, 1);
      _colorTmp.setHex(0x65a30d);
      tendrilMat.color.copy(_colorTmp);
    }
  };

  return {
    group,
    hitMeshes,
    update,
  };
}
