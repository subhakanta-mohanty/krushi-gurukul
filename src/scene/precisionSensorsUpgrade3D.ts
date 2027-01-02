import * as THREE from 'three';
import { SensorNodeTelemetry } from '../types/classroom';

/**
 * Precision-Agriculture IoT Sensor Suite, High-DPI Backlit 3D Displays & Micro-Detailing Graphics:
 *
 * 1. Upgraded Aspirated Climate Hub (CLIM-01): PAR Quantum Cosine Dome, NDIR CO2 Optical Chamber,
 *    spinning micro-aspiration fan, backlit 512x256 Climate OLED + polycarbonate sun-hood.
 * 2. Upgraded Outdoor Weather Mast (WTHR-01): Brass-rimmed Tipping-Bucket Rain Gauge with animated
 *    internal rocker, Dual-Dome Pyranometer + silica desiccant vial, concrete footing + AO ring,
 *    and eye-level 512x256 Weather Console Display.
 * 3. NEW Canopy IR Thermometer & Gold-Plated Leaf-Wetness Sensor Node (CAN-01): Telescopic tripod,
 *    germanium-lens IR pyrometer barrel, interdigitated gold PCB leaf-wetness plate with live wet sheen,
 *    and backlit 512x256 CWSI/Dew OLED.
 * 4. NEW Fertigation Inline EC/pH/ORP Dual-Channel Analyzer (FERT-01): IP66 enclosure, BNC coaxial
 *    sensor leads into the fertigation manifold, and backlit 512x256 EC/pH/ORP display.
 * 5. NEW LoRaWAN IoT Edge Gateway (GW-01): Brushed aluminum IP66 box, dual SMA antennas, live scrolling
 *    RF packet log OLED, and subtle animated LoRa RF pulse rings.
 * 6. Analog Ceramic-Tip Vacuum Tensiometer beside S-02 with live moving 0-100 kPa vacuum needle.
 * 7. Micro-Detailing & Graphics: Procedural anisotropic brushed-metal bump/roughness maps, night-mode
 *    soft-glow LED status halos, contact-shadow grounding rings, and dynamic polyhouse inner-roof
 *    condensation micro-droplets gliding down the Gothic arch when RH > 78%.
 */

export interface PrecisionSensorsParams {
  polyW: number;
  polyD: number;
  polyH: number;
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}

export interface PrecisionSensorTarget {
  id: string;
  worldPos: THREE.Vector3;
  focusDist: number;
  focusYaw: number;
  focusPitch: number;
  hitMesh: THREE.Mesh;
}

export interface PrecisionSensorsRig {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  getSensorTarget: (id: string) => PrecisionSensorTarget | null;
  update: (
    delta: number,
    elapsed: number,
    ctx: {
      isPlaying: boolean;
      isDay: boolean;
      isOpenField: boolean;
      showSensors: boolean;
      isCutaway: boolean;
      isSoilless?: boolean;
      selectedSensorId: string | null;
      hoveredSensorId: string | null;
      humidityPct: number;
      rainMmHr: number;
      matricKpa: number;
      allReadings: SensorNodeTelemetry[];
    },
  ) => void;
}

const _dummy = new THREE.Object3D();

/** Generates anisotropic brushed stainless-steel bump/roughness texture for micro-detail reflections. */
function createBrushedMetalTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 112 + Math.floor((Math.sin(y * 1.9) * 0.5 + Math.cos(y * 5.3) * 0.5) * 24);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 420; i++) {
    const x = (i * 47) % 256;
    const y = (i * 83) % 256;
    const w = 18 + (i % 44);
    const bright = i % 2 === 0 ? 158 : 96;
    ctx.fillStyle = `rgba(${bright},${bright},${bright},0.35)`;
    ctx.fillRect(x, y, w, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

/** Generates soft dark radial contact-shadow AO ring for grounding sensor tripods, poles & collars. */
function createContactShadowTexture(
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
  grad.addColorStop(0, 'rgba(6, 10, 8, 0.56)');
  grad.addColorStop(0.55, 'rgba(6, 10, 8, 0.24)');
  grad.addColorStop(1, 'rgba(6, 10, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  disposables.push(tex);
  return tex;
}

/** Generates soft radial LED glow halo sprite texture for realistic night-mode electronics. */
function createLedHaloTexture(
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  disposables.push(tex);
  return tex;
}

/** Generates realistic gold-plated interdigitated dielectric leaf-wetness PCB sensor texture. */
function createLeafWetnessPcbTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  // Dark emerald solder-mask PCB substrate
  ctx.fillStyle = '#0f3d2e';
  ctx.fillRect(0, 0, 256, 384);
  // Perimeter copper-gold border
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 232, 360);
  // Interdigitated capacitive gold comb traces
  ctx.fillStyle = '#eab308';
  ctx.fillRect(24, 28, 12, 320);
  ctx.fillRect(220, 28, 12, 320);
  for (let i = 0; i < 18; i++) {
    const y = 34 + i * 17;
    if (i % 2 === 0) {
      ctx.fillRect(36, y, 168, 6);
    } else {
      ctx.fillRect(52, y, 168, 6);
    }
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DIELECTRIC LWS-2', 128, 362);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

/** Generates calibrated 0-100 kPa ceramic tensiometer vacuum gauge face. */
function createTensiometerDialTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Wet (blue), Optimal (green), Dry Stress (amber/red) bands
  const arcs: Array<[number, number, string]> = [
    [0.75, 1.0, '#38bdf8'],
    [1.0, 1.55, '#10b981'],
    [1.55, 1.9, '#f59e0b'],
    [1.9, 2.25, '#ef4444'],
  ];
  for (const [a0, a1, col] of arcs) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(64, 64, 46, Math.PI * a0, Math.PI * a1);
    ctx.stroke();
  }
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 38, 64 + Math.sin(a) * 38);
    ctx.lineTo(64 + Math.cos(a) * 53, 64 + Math.sin(a) * 53);
    ctx.stroke();
  }
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('kPa', 64, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

interface HighDpiScreenHandle {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  material: THREE.MeshStandardMaterial;
  lastKey: string;
}

/** Creates a 512x256 backlit industrial OLED/LCD display material with glass-sheen & emissive night glow. */
function createHighDpiScreen(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): HighDpiScreenHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.72,
    roughness: 0.14,
    metalness: 0.08,
  });
  disposables.push(texture, material);
  return { canvas, ctx, texture, material, lastKey: '' };
}

/** Draws a crisp unified 512x256 industrial OLED telemetry layout from a SensorNodeTelemetry reading. */
function drawSensorOled(
  screen: HighDpiScreenHandle,
  title: string,
  accentColor: string,
  reading: SensorNodeTelemetry | undefined,
  isSelected: boolean,
  isDay: boolean,
  wallSec: number,
  extraFooter?: string,
) {
  screen.material.emissiveIntensity = isSelected ? (isDay ? 0.72 : 0.92) : isDay ? 0.42 : 0.68;
  if (!reading) return;
  const mKey = (reading.metrics ?? []).map((m) => m.value).join('|');
  const key = `${wallSec}|${reading.primaryValue}|${reading.status}|${mKey}|${extraFooter ?? ''}|${isSelected ? 1 : 0}`;
  if (key === screen.lastKey) return;
  screen.lastKey = key;

  const { ctx } = screen;
  ctx.fillStyle = isSelected ? '#07221d' : '#061016';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 512, 1);

  const statusColor =
    reading.status === 'Stress'
      ? '#f87171'
      : reading.status === 'Watch'
        ? '#fbbf24'
        : '#34d399';
  ctx.strokeStyle = isSelected ? '#5eead4' : accentColor;
  ctx.lineWidth = isSelected ? 8 : 5;
  ctx.strokeRect(4, 4, 504, 248);

  // Header
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(8, 8, 496, 44);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 23px "Source Code Pro", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(title, 18, 38);

  // Status badge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(366, 14, 128, 32);
  ctx.strokeStyle = statusColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(366, 14, 128, 32);
  ctx.fillStyle = statusColor;
  ctx.font = 'bold 19px "Source Code Pro", monospace';
  ctx.textAlign = 'center';
  ctx.fillText((reading.status ?? 'OPT').toUpperCase(), 430, 36);

  // Primary readout
  ctx.textAlign = 'left';
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 62px "Source Code Pro", monospace';
  ctx.fillText(`${reading.primaryValue ?? '--'}`, 18, 122);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 22px "Source Code Pro", monospace';
  ctx.fillText(reading.primaryUnit ?? '', 18 + Math.min(200, (reading.primaryValue?.length ?? 3) * 38), 120);
  ctx.font = 'bold 16px "Source Code Pro", monospace';
  ctx.fillText((reading.primaryLabel ?? '').toUpperCase().slice(0, 26), 20, 146);

  // Right-side mini sparkline box
  const spX = 296;
  const spY = 64;
  const spW = 196;
  const spH = 76;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(spX, spY, spW, spH);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(spX, spY, spW, spH);
  const pts = reading.sparkline && reading.sparkline.length >= 2 ? reading.sparkline : [1, 1.1, 1.05, 1.15];
  const minV = Math.min(...pts) - 0.1;
  const maxV = Math.max(...pts) + 0.1;
  const span = Math.max(0.2, maxV - minV);
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = spX + 8 + (i / (pts.length - 1)) * (spW - 16);
    const py = spY + spH - 8 - ((pts[i] - minV) / span) * (spH - 16);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Optimal band bar
  const barX = 18;
  const barY = 160;
  const barW = 476;
  const barH = 14;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(barX, barY, barW, barH);
  const optMin = reading.optimalMinPct ?? 30;
  const optMax = reading.optimalMaxPct ?? 70;
  ctx.fillStyle = 'rgba(52, 211, 153, 0.32)';
  ctx.fillRect(barX + (optMin / 100) * barW, barY, ((optMax - optMin) / 100) * barW, barH);
  const gFill = Math.max(6, Math.min(barW, ((reading.gaugePct ?? 50) / 100) * barW));
  ctx.fillStyle = statusColor;
  ctx.fillRect(barX, barY + 3, gFill, barH - 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(barX + gFill - 3, barY - 2, 6, barH + 4);

  // 2x2 metrics grid
  const metrics = reading.metrics ?? [];
  ctx.font = 'bold 18px "Source Code Pro", monospace';
  for (let i = 0; i < Math.min(4, metrics.length); i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const mx = 18 + col * 246;
    const my = 204 + row * 32;
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText(`${metrics[i].label}:`, mx, my);
    ctx.fillStyle =
      metrics[i].tone === 'alert'
        ? '#f87171'
        : metrics[i].tone === 'warn'
          ? '#fbbf24'
          : '#e2e8f0';
    ctx.textAlign = 'right';
    ctx.fillText(metrics[i].value, mx + 230, my);
  }
  const now = new Date();
  const clockStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 14px "Source Code Pro", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`1Hz ${clockStr}`, 492, 248);
  if (extraFooter) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px "Source Code Pro", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(extraFooter, 18, 248);
  }

  screen.texture.needsUpdate = true;
}

/** Builds a beveled weatherproof sensor display housing with angled anti-glare sun hood & glass glare overlay. */
function buildDisplayModule(
  width: number,
  height: number,
  screenMat: THREE.MeshStandardMaterial,
  housingMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshPhysicalMaterial,
  screwMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(width + 0.036, height + 0.036, 0.042);
  const body = new THREE.Mesh(bodyGeo, housingMat);
  g.add(body);

  const screenGeo = new THREE.PlaneGeometry(width, height);
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.z = 0.022;
  g.add(screenMesh);

  // Polycarbonate optical glare shield
  const glassMesh = new THREE.Mesh(screenGeo, glassMat);
  glassMesh.position.z = 0.0245;
  g.add(glassMesh);

  // Anti-glare angled sun hood (top + left/right cheeks)
  const hoodTopGeo = new THREE.BoxGeometry(width + 0.044, 0.008, 0.075);
  const hoodTop = new THREE.Mesh(hoodTopGeo, housingMat);
  hoodTop.position.set(0, height * 0.5 + 0.02, 0.035);
  hoodTop.rotation.x = 0.14;
  const hoodSideGeo = new THREE.BoxGeometry(0.008, height * 0.65, 0.055);
  const hoodL = new THREE.Mesh(hoodSideGeo, housingMat);
  hoodL.position.set(-width * 0.5 - 0.018, height * 0.16, 0.028);
  const hoodR = new THREE.Mesh(hoodSideGeo, housingMat);
  hoodR.position.set(width * 0.5 + 0.018, height * 0.16, 0.028);
  g.add(hoodTop, hoodL, hoodR);

  // 4 stainless corner hex screws
  const screwGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 6);
  screwGeo.rotateX(Math.PI / 2);
  const sx = width * 0.5 + 0.008;
  const sy = height * 0.5 + 0.008;
  for (const [cx, cy] of [
    [-sx, -sy],
    [sx, -sy],
    [-sx, sy],
    [sx, sy],
  ]) {
    const sc = new THREE.Mesh(screwGeo, screwMat);
    sc.position.set(cx, cy, 0.022);
    g.add(sc);
  }

  disposables.push(bodyGeo, screenGeo, hoodTopGeo, hoodSideGeo, screwGeo);
  return g;
}

export function buildPrecisionSensorsUpgrade(
  params: PrecisionSensorsParams,
): PrecisionSensorsRig {
  const { polyW, polyD, polyH, anisotropy, disposables } = params;
  const group = new THREE.Group();
  const sensorsRoot = new THREE.Group();
  const polyOnlySensors = new THREE.Group();
  const condensationGroup = new THREE.Group();
  group.add(sensorsRoot, condensationGroup);
  sensorsRoot.add(polyOnlySensors);

  // Shared micro-detail PBR materials with procedural brushed metal bump/roughness
  const brushedTex = createBrushedMetalTexture(anisotropy, disposables);
  const shadowTex = createContactShadowTexture(disposables);
  const haloTex = createLedHaloTexture(disposables);

  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0xd8e2ec,
    roughness: 0.28,
    metalness: 0.88,
    bumpMap: brushedTex,
    bumpScale: 0.006,
    roughnessMap: brushedTex,
  });
  const darkAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.72,
    bumpMap: brushedTex,
    bumpScale: 0.004,
  });
  const industrialBoxMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.48,
    bumpMap: brushedTex,
    bumpScale: 0.004,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44d,
    roughness: 0.25,
    metalness: 0.9,
    bumpMap: brushedTex,
    bumpScale: 0.003,
  });
  const whitePtfeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.48,
    metalness: 0.04,
  });
  const opticalGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    metalness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const acrylicClearMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const silicaBlueMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.38,
    metalness: 0.1,
  });
  const redNeedleMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.35,
  });
  const concreteFootMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.88,
    metalness: 0.05,
  });
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  disposables.push(
    brushedSteelMat,
    darkAnodizedMat,
    industrialBoxMat,
    brassMat,
    whitePtfeMat,
    opticalGlassMat,
    acrylicClearMat,
    silicaBlueMat,
    redNeedleMat,
    concreteFootMat,
    contactShadowMat,
    hitMat,
  );

  const targets = new Map<string, PrecisionSensorTarget>();
  const hitMeshes: THREE.Mesh[] = [];
  const nightHalos: THREE.Sprite[] = [];

  const addLedHalo = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    colorHex: number,
    scale = 0.09,
  ) => {
    const smat = new THREE.SpriteMaterial({
      map: haloTex,
      color: colorHex,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(smat);
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    parent.add(sp);
    nightHalos.push(sp);
    disposables.push(smat);
    return sp;
  };

  const addContactShadow = (parent: THREE.Object3D, x: number, y: number, z: number, radius: number) => {
    const g = new THREE.PlaneGeometry(radius * 2, radius * 2);
    const m = new THREE.Mesh(g, contactShadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
    disposables.push(g);
    return m;
  };

  // ============================================================================
  // 1. UPGRADED SUSPENDED ASPIRATED CLIMATE HUB (CLIM-01) at (0.42, 1.56, -0.35)
  // ============================================================================
  const climX = 0.42;
  const climY = 1.56;
  const climZ = -0.35;
  const climGroup = new THREE.Group();
  climGroup.position.set(climX, climY, climZ);

  // Top PAR Quantum Cosine Sensor Dome
  const parBaseGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.032, 16);
  const parBase = new THREE.Mesh(parBaseGeo, brushedSteelMat);
  parBase.position.set(0, 0.145, 0);
  const parDiffGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.012, 16);
  const parDiff = new THREE.Mesh(parDiffGeo, whitePtfeMat);
  parDiff.position.set(0, 0.165, 0);
  const parRingGeo = new THREE.TorusGeometry(0.026, 0.004, 8, 18);
  parRingGeo.rotateX(Math.PI / 2);
  const parRing = new THREE.Mesh(parRingGeo, brassMat);
  parRing.position.set(0, 0.162, 0);
  climGroup.add(parBase, parDiff, parRing);

  // Side NDIR CO2 Optical Chamber with PTFE membrane window
  const co2ArmGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.14, 8);
  co2ArmGeo.rotateZ(Math.PI / 2);
  const co2Arm = new THREE.Mesh(co2ArmGeo, brushedSteelMat);
  co2Arm.position.set(0.085, 0.02, 0);
  const co2BodyGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.09, 14);
  const co2Body = new THREE.Mesh(co2BodyGeo, darkAnodizedMat);
  co2Body.position.set(0.155, 0.01, 0);
  const co2MemGeo = new THREE.CylinderGeometry(0.027, 0.027, 0.026, 14);
  const co2Mem = new THREE.Mesh(co2MemGeo, whitePtfeMat);
  co2Mem.position.set(0.155, -0.015, 0);
  const co2LedGeo = new THREE.SphereGeometry(0.009, 8, 6);
  const co2LedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const co2Led = new THREE.Mesh(co2LedGeo, co2LedMat);
  co2Led.position.set(0.155, 0.058, 0.018);
  climGroup.add(co2Arm, co2Body, co2Mem, co2Led);
  addLedHalo(climGroup, 0.155, 0.058, 0.018, 0x38bdf8, 0.075);

  // Spinning micro-aspiration fan beneath radiation shield
  const aspFanGroup = new THREE.Group();
  aspFanGroup.position.set(0, -0.105, 0);
  const aspBladeGeo = new THREE.BoxGeometry(0.072, 0.004, 0.014);
  for (let b = 0; b < 3; b++) {
    const bl = new THREE.Mesh(aspBladeGeo, darkAnodizedMat);
    bl.rotation.y = (b / 3) * Math.PI * 2;
    bl.rotation.x = 0.25;
    aspFanGroup.add(bl);
  }
  climGroup.add(aspFanGroup);

  // Hung Backlit 512x256 Climate OLED Screen
  const climScreen = createHighDpiScreen(anisotropy, disposables);
  const climDisplay = buildDisplayModule(
    0.34,
    0.17,
    climScreen.material,
    darkAnodizedMat,
    opticalGlassMat,
    brushedSteelMat,
    disposables,
  );
  climDisplay.position.set(0, -0.23, 0.02);
  climDisplay.rotation.x = -0.12;
  climGroup.add(climDisplay);

  const climHitGeo = new THREE.BoxGeometry(0.46, 0.56, 0.34);
  const climHit = new THREE.Mesh(climHitGeo, hitMat);
  climHit.position.set(0.03, -0.08, 0);
  climHit.userData.sensorId = 'CLIM-01';
  climGroup.add(climHit);
  polyOnlySensors.add(climGroup);
  hitMeshes.push(climHit);
  targets.set('CLIM-01', {
    id: 'CLIM-01',
    worldPos: new THREE.Vector3(climX, climY - 0.14, climZ),
    focusDist: 1.85,
    focusYaw: 0.38,
    focusPitch: 0.22,
    hitMesh: climHit,
  });

  // ============================================================================
  // 2. UPGRADED OUTDOOR WEATHER STATION MAST (WTHR-01) at (polyW + 0.56, 0, polyD - 0.12)
  // ============================================================================
  const wthrX = polyW + 0.56;
  const wthrZ = polyD - 0.12;
  const wthrGroup = new THREE.Group();
  wthrGroup.position.set(wthrX, 0, wthrZ);

  // Concrete mast footing + grounding AO ring
  const wFootGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.07, 14);
  const wFoot = new THREE.Mesh(wFootGeo, concreteFootMat);
  wFoot.position.y = 0.035;
  wthrGroup.add(wFoot);
  addContactShadow(wthrGroup, 0, 0.006, 0, 0.34);

  // Tipping-Bucket Rain Gauge on side bracket (y = 1.66, x = -0.24)
  const rainBracketGeo = new THREE.BoxGeometry(0.24, 0.018, 0.024);
  const rainBracket = new THREE.Mesh(rainBracketGeo, brushedSteelMat);
  rainBracket.position.set(-0.12, 1.62, 0);
  const rainCanGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.19, 16);
  const rainCan = new THREE.Mesh(rainCanGeo, brushedSteelMat);
  rainCan.position.set(-0.24, 1.72, 0);
  const rainRimGeo = new THREE.TorusGeometry(0.072, 0.008, 8, 20);
  rainRimGeo.rotateX(Math.PI / 2);
  const rainRim = new THREE.Mesh(rainRimGeo, brassMat);
  rainRim.position.set(-0.24, 1.815, 0);
  // Inspection window & animated tipping rocker inside bucket
  const rainWinGeo = new THREE.BoxGeometry(0.048, 0.055, 0.012);
  const rainWin = new THREE.Mesh(rainWinGeo, acrylicClearMat);
  rainWin.position.set(-0.24, 1.69, 0.068);
  const rockerPivot = new THREE.Group();
  rockerPivot.position.set(-0.24, 1.685, 0.055);
  const rockerGeo = new THREE.BoxGeometry(0.062, 0.012, 0.014);
  const rockerMesh = new THREE.Mesh(rockerGeo, brassMat);
  rockerPivot.add(rockerMesh);
  wthrGroup.add(rainBracket, rainCan, rainRim, rainWin, rockerPivot);

  // Pyranometer optical collar + blue silica desiccant cartridge beneath cross-arm
  const pyranCollarGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.022, 16);
  const pyranCollar = new THREE.Mesh(pyranCollarGeo, brushedSteelMat);
  pyranCollar.position.set(-0.2, 2.0, 0);
  const silicaVialGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.042, 10);
  const silicaVial = new THREE.Mesh(silicaVialGeo, silicaBlueMat);
  silicaVial.position.set(-0.2, 1.955, 0.026);
  wthrGroup.add(pyranCollar, silicaVial);

  // Mast-mounted Eye-Level Live 512x256 Weather Console Display
  const wthrScreen = createHighDpiScreen(anisotropy, disposables);
  const wthrDisplay = buildDisplayModule(
    0.42,
    0.21,
    wthrScreen.material,
    industrialBoxMat,
    opticalGlassMat,
    brushedSteelMat,
    disposables,
  );
  wthrDisplay.position.set(0.05, 1.12, 0.09);
  wthrDisplay.rotation.y = 0.42;
  wthrGroup.add(wthrDisplay);
  addLedHalo(wthrGroup, 0.22, 1.24, 0.04, 0x38bdf8, 0.085);

  const wthrHitGeo = new THREE.BoxGeometry(0.68, 1.35, 0.56);
  const wthrHit = new THREE.Mesh(wthrHitGeo, hitMat);
  wthrHit.position.set(0, 1.32, 0.05);
  wthrHit.userData.sensorId = 'WTHR-01';
  wthrGroup.add(wthrHit);
  sensorsRoot.add(wthrGroup);
  hitMeshes.push(wthrHit);
  targets.set('WTHR-01', {
    id: 'WTHR-01',
    worldPos: new THREE.Vector3(wthrX, 1.28, wthrZ),
    focusDist: 2.25,
    focusYaw: 0.62,
    focusPitch: 0.24,
    hitMesh: wthrHit,
  });

  // ============================================================================
  // 3. NEW CANOPY IR THERMOMETER & LEAF-WETNESS NODE (CAN-01) at (-2.55, 0.09, -0.45)
  // ============================================================================
  const canX = -2.55;
  const canY = 0.09;
  const canZ = -0.45;
  const canGroup = new THREE.Group();
  canGroup.position.set(canX, canY, canZ);
  addContactShadow(canGroup, 0, 0.005, 0, 0.22);

  // Telescopic stainless tripod legs + vertical mast
  const tripodLegGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.26, 6);
  for (let l = 0; l < 3; l++) {
    const a = (l / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(tripodLegGeo, brushedSteelMat);
    leg.position.set(Math.cos(a) * 0.06, 0.11, Math.sin(a) * 0.06);
    leg.rotation.z = -Math.cos(a) * 0.42;
    leg.rotation.x = Math.sin(a) * 0.42;
    canGroup.add(leg);
  }
  const canMastGeo = new THREE.CylinderGeometry(0.011, 0.013, 0.86, 10);
  const canMast = new THREE.Mesh(canMastGeo, brushedSteelMat);
  canMast.position.y = 0.45;
  canGroup.add(canMast);

  // IR Canopy Thermometer Barrel with optical germanium lens aimed at adjacent Bed 2 crop leaves
  const irBarrelGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.11, 12);
  irBarrelGeo.rotateZ(Math.PI / 2);
  const irBarrel = new THREE.Mesh(irBarrelGeo, darkAnodizedMat);
  irBarrel.position.set(0.055, 0.82, 0);
  irBarrel.rotation.z = -0.28;
  const irLensGeo = new THREE.CircleGeometry(0.014, 14);
  const irLensMat = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    emissive: 0x4f46e5,
    emissiveIntensity: 0.4,
    roughness: 0.12,
    metalness: 0.85,
  });
  const irLens = new THREE.Mesh(irLensGeo, irLensMat);
  irLens.position.set(0.108, 0.805, 0);
  irLens.rotation.y = Math.PI / 2;
  canGroup.add(irBarrel, irLens);

  // Gold-plated Dielectric Leaf-Wetness Circuit Grid (tilted at 35 deg like a real leaf)
  const lwsTex = createLeafWetnessPcbTexture(anisotropy, disposables);
  const lwsMat = new THREE.MeshPhysicalMaterial({
    map: lwsTex,
    roughness: 0.48,
    metalness: 0.32,
    clearcoat: 0.15,
    clearcoatRoughness: 0.4,
  });
  const lwsGeo = new THREE.BoxGeometry(0.085, 0.008, 0.125);
  const lwsPlate = new THREE.Mesh(lwsGeo, lwsMat);
  lwsPlate.position.set(-0.075, 0.72, 0.03);
  lwsPlate.rotation.set(0.58, 0.18, 0.22);
  const lwsArmGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.09, 6);
  lwsArmGeo.rotateZ(Math.PI / 2);
  const lwsArm = new THREE.Mesh(lwsArmGeo, brushedSteelMat);
  lwsArm.position.set(-0.04, 0.72, 0.01);
  canGroup.add(lwsPlate, lwsArm);

  // Live 512x256 Canopy IR & Leaf-Wetness OLED
  const canScreen = createHighDpiScreen(anisotropy, disposables);
  const canDisplay = buildDisplayModule(
    0.29,
    0.145,
    canScreen.material,
    darkAnodizedMat,
    opticalGlassMat,
    brushedSteelMat,
    disposables,
  );
  canDisplay.position.set(0, 0.56, 0.042);
  canDisplay.rotation.x = -0.22;
  canGroup.add(canDisplay);
  addLedHalo(canGroup, 0.08, 0.86, 0.01, 0x34d399, 0.07);

  const canHitGeo = new THREE.BoxGeometry(0.38, 0.92, 0.36);
  const canHit = new THREE.Mesh(canHitGeo, hitMat);
  canHit.position.y = 0.46;
  canHit.userData.sensorId = 'CAN-01';
  canGroup.add(canHit);
  sensorsRoot.add(canGroup);
  hitMeshes.push(canHit);
  targets.set('CAN-01', {
    id: 'CAN-01',
    worldPos: new THREE.Vector3(canX, canY + 0.58, canZ),
    focusDist: 1.9,
    focusYaw: 0.45,
    focusPitch: 0.28,
    hitMesh: canHit,
  });

  // ============================================================================
  // 4. NEW FERTIGATION INLINE EC / pH / ORP ANALYZER (FERT-01) at (-4.48, 0, -3.55)
  // ============================================================================
  const fertX = -4.48;
  const fertZ = -3.55;
  const fertGroup = new THREE.Group();
  fertGroup.position.set(fertX, 0, fertZ);
  addContactShadow(fertGroup, 0, 0.006, 0, 0.2);

  // Stainless riser stanchion
  const fertPostGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.92, 10);
  const fertPost = new THREE.Mesh(fertPostGeo, brushedSteelMat);
  fertPost.position.y = 0.46;
  fertGroup.add(fertPost);

  // Dual BNC coaxial probe leads dipping down into the fertigation sub-main tee
  const bncCurveA = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.06, 0.78, 0.02),
    new THREE.Vector3(-0.08, 0.52, -0.05),
    new THREE.Vector3(-0.03, 0.24, -0.14),
  ]);
  const bncCurveB = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 0.78, 0.02),
    new THREE.Vector3(0.09, 0.52, -0.05),
    new THREE.Vector3(0.05, 0.24, -0.14),
  ]);
  const bncGeoA = new THREE.TubeGeometry(bncCurveA, 12, 0.0055, 6, false);
  const bncGeoB = new THREE.TubeGeometry(bncCurveB, 12, 0.0055, 6, false);
  const bncMatA = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
  const bncMatB = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
  fertGroup.add(new THREE.Mesh(bncGeoA, bncMatA), new THREE.Mesh(bncGeoB, bncMatB));

  // Inline EC/pH Sensor Gland Caps atop the manifold
  const glandGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.055, 8);
  const glandA = new THREE.Mesh(glandGeo, brassMat);
  glandA.position.set(-0.03, 0.23, -0.14);
  const glandB = new THREE.Mesh(glandGeo, brassMat);
  glandB.position.set(0.05, 0.23, -0.14);
  fertGroup.add(glandA, glandB);

  // Live 512x256 Dual-Channel EC / pH / ORP Analyzer Display
  const fertScreen = createHighDpiScreen(anisotropy, disposables);
  const fertDisplay = buildDisplayModule(
    0.38,
    0.19,
    fertScreen.material,
    industrialBoxMat,
    opticalGlassMat,
    brushedSteelMat,
    disposables,
  );
  fertDisplay.position.set(0, 0.92, 0.035);
  fertDisplay.rotation.y = 0.36;
  fertGroup.add(fertDisplay);
  addLedHalo(fertGroup, 0.16, 1.02, 0.05, 0xfacc15, 0.08);

  const fertHitGeo = new THREE.BoxGeometry(0.48, 0.44, 0.34);
  const fertHit = new THREE.Mesh(fertHitGeo, hitMat);
  fertHit.position.set(0, 0.92, 0.04);
  fertHit.userData.sensorId = 'FERT-01';
  fertGroup.add(fertHit);
  polyOnlySensors.add(fertGroup);
  hitMeshes.push(fertHit);
  targets.set('FERT-01', {
    id: 'FERT-01',
    worldPos: new THREE.Vector3(fertX, 0.92, fertZ),
    focusDist: 2.0,
    focusYaw: 0.48,
    focusPitch: 0.24,
    hitMesh: fertHit,
  });

  // ============================================================================
  // 5. NEW WALL-MOUNTED LoRaWAN IoT EDGE GATEWAY (GW-01) at (polyW - 0.14, 1.38, 0.25)
  // ============================================================================
  const gwX = polyW - 0.14;
  const gwY = 1.38;
  const gwZ = 0.25;
  const gwGroup = new THREE.Group();
  gwGroup.position.set(gwX, gwY, gwZ);
  gwGroup.rotation.y = -Math.PI / 2; // faces inward toward polyhouse center

  // Dual SMA LoRaWAN Whip Antennas
  const antGeo = new THREE.CylinderGeometry(0.0055, 0.0075, 0.28, 8);
  const antL = new THREE.Mesh(antGeo, darkAnodizedMat);
  antL.position.set(-0.12, 0.25, 0);
  const antR = new THREE.Mesh(antGeo, darkAnodizedMat);
  antR.position.set(0.12, 0.25, 0);
  const antNutGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.018, 6);
  const antNutL = new THREE.Mesh(antNutGeo, brassMat);
  antNutL.position.set(-0.12, 0.115, 0);
  const antNutR = new THREE.Mesh(antNutGeo, brassMat);
  antNutR.position.set(0.12, 0.115, 0);
  gwGroup.add(antL, antR, antNutL, antNutR);

  // Live 512x256 Scrolling RF Packet-Log OLED
  const gwScreen = createHighDpiScreen(anisotropy, disposables);
  const gwDisplay = buildDisplayModule(
    0.38,
    0.19,
    gwScreen.material,
    brushedSteelMat,
    opticalGlassMat,
    darkAnodizedMat,
    disposables,
  );
  gwGroup.add(gwDisplay);
  const gwRfHalo = addLedHalo(gwGroup, -0.12, 0.38, 0, 0x5eead4, 0.12);
  addLedHalo(gwGroup, 0.12, 0.38, 0, 0x38bdf8, 0.09);

  const gwHitGeo = new THREE.BoxGeometry(0.46, 0.52, 0.28);
  const gwHit = new THREE.Mesh(gwHitGeo, hitMat);
  gwHit.position.set(0, 0.08, 0);
  gwHit.userData.sensorId = 'GW-01';
  gwHit.userData.boardId = 'lorawan-gateway';
  gwHit.userData.boardLabel = 'LoRaWAN Edge Gateway';
  gwGroup.add(gwHit);
  polyOnlySensors.add(gwGroup);
  hitMeshes.push(gwHit);
  targets.set('GW-01', {
    id: 'GW-01',
    worldPos: new THREE.Vector3(gwX, gwY, gwZ),
    focusDist: 2.0,
    focusYaw: -0.78,
    focusPitch: 0.2,
    hitMesh: gwHit,
  });

  // Animated LoRaWAN RF transmission pulse rings radiating from active field nodes + gateway
  const rfRingGeo = new THREE.RingGeometry(0.04, 0.058, 24);
  rfRingGeo.rotateX(-Math.PI / 2);
  const rfSources: Array<{ pos: THREE.Vector3; phase: number; ring: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  const rfLocations: Array<[number, number, number]> = [
    [-3.95, 0.68, 0.9], // S-01
    [-1.15, 0.68, -1.8], // S-02
    [2.55, 0.68, 0.9], // S-03
    [canX, canY + 0.92, canZ], // CAN-01
    [gwX, gwY + 0.36, gwZ], // GW-01
  ];
  rfLocations.forEach((loc, i) => {
    const rmat = new THREE.MeshBasicMaterial({
      color: i === 4 ? 0x38bdf8 : 0x5eead4,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(rfRingGeo, rmat);
    ring.position.set(loc[0], loc[1], loc[2]);
    sensorsRoot.add(ring);
    rfSources.push({ pos: new THREE.Vector3(...loc), phase: i * 0.22, ring, mat: rmat });
    disposables.push(rmat);
  });

  // ============================================================================
  // 6. ANALOG CERAMIC-TIP VACUUM TENSIOMETER BESIDE S-02 (-0.96, 0.09, -1.78)
  // ============================================================================
  const tensGroup = new THREE.Group();
  tensGroup.position.set(-0.96, 0.09, -1.78);
  addContactShadow(tensGroup, 0, 0.005, 0, 0.12);

  // Transparent acrylic water-filled tube + blue dye meniscus
  const tensTubeGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.38, 12);
  const tensTube = new THREE.Mesh(tensTubeGeo, acrylicClearMat);
  tensTube.position.y = 0.19;
  const tensWaterGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.31, 10);
  const tensWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.18,
    transparent: true,
    opacity: 0.72,
  });
  const tensWater = new THREE.Mesh(tensWaterGeo, tensWaterMat);
  tensWater.position.y = 0.16;
  const tensCapGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.036, 12);
  const tensCap = new THREE.Mesh(tensCapGeo, darkAnodizedMat);
  tensCap.position.y = 0.39;
  // Sub-surface porous white ceramic cup tip (visible during Soil Cutaway)
  const ceramicCupGeo = new THREE.CylinderGeometry(0.014, 0.011, 0.34, 12);
  const ceramicCup = new THREE.Mesh(ceramicCupGeo, whitePtfeMat);
  ceramicCup.position.y = -0.17;
  // Side-mounted 0-100 kPa Vacuum Dial Gauge with live sweeping needle
  const tensDialTex = createTensiometerDialTexture(anisotropy, disposables);
  const tensDialCaseGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.024, 16);
  tensDialCaseGeo.rotateX(Math.PI / 2);
  const tensDialCase = new THREE.Mesh(tensDialCaseGeo, brassMat);
  tensDialCase.position.set(0.052, 0.31, 0);
  const tensFaceGeo = new THREE.CircleGeometry(0.04, 18);
  const tensFaceMat = new THREE.MeshStandardMaterial({ map: tensDialTex, roughness: 0.24 });
  const tensFace = new THREE.Mesh(tensFaceGeo, tensFaceMat);
  tensFace.position.set(0.052, 0.31, 0.013);
  const tensNeedlePivot = new THREE.Group();
  tensNeedlePivot.position.set(0.052, 0.31, 0.016);
  const tensNeedleGeo = new THREE.BoxGeometry(0.004, 0.031, 0.003);
  tensNeedleGeo.translate(0, 0.012, 0);
  tensNeedlePivot.add(new THREE.Mesh(tensNeedleGeo, redNeedleMat));
  tensGroup.add(tensTube, tensWater, tensCap, ceramicCup, tensDialCase, tensFace, tensNeedlePivot);
  sensorsRoot.add(tensGroup);

  // ============================================================================
  // 7. DYNAMIC INNER-ROOF CONDENSATION MICRO-DROPLETS (when RH > 78%)
  // ============================================================================
  const DROP_COUNT = 180;
  const dropGeo = new THREE.SphereGeometry(0.013, 6, 5);
  dropGeo.scale(0.85, 0.55, 1.4);
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    metalness: 0.02,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const dropInst = new THREE.InstancedMesh(dropGeo, dropMat, DROP_COUNT);
  dropInst.frustumCulled = false;
  const dropData: Array<{ z: number; s: number; speed: number; side: 1 | -1; scale: number }> = [];
  for (let i = 0; i < DROP_COUNT; i++) {
    const z = ((i * 1.732) % 1) * (polyD * 1.92) - polyD * 0.96;
    const s = (i * 0.6180339) % 1;
    const side: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const speed = 0.015 + ((i * 29) % 17) * 0.0022;
    const scale = 0.72 + ((i * 13) % 10) * 0.065;
    dropData.push({ z, s, speed, side, scale });
  }
  condensationGroup.add(dropInst);

  disposables.push(
    parBaseGeo,
    parDiffGeo,
    parRingGeo,
    co2ArmGeo,
    co2BodyGeo,
    co2MemGeo,
    co2LedGeo,
    co2LedMat,
    aspBladeGeo,
    climHitGeo,
    wFootGeo,
    rainBracketGeo,
    rainCanGeo,
    rainRimGeo,
    rainWinGeo,
    rockerGeo,
    pyranCollarGeo,
    silicaVialGeo,
    wthrHitGeo,
    tripodLegGeo,
    canMastGeo,
    irBarrelGeo,
    irLensGeo,
    irLensMat,
    lwsMat,
    lwsGeo,
    lwsArmGeo,
    canHitGeo,
    fertPostGeo,
    bncGeoA,
    bncGeoB,
    bncMatA,
    bncMatB,
    glandGeo,
    fertHitGeo,
    antGeo,
    antNutGeo,
    gwHitGeo,
    rfRingGeo,
    tensTubeGeo,
    tensWaterGeo,
    tensWaterMat,
    tensCapGeo,
    ceramicCupGeo,
    tensDialCaseGeo,
    tensFaceGeo,
    tensFaceMat,
    tensNeedleGeo,
    dropGeo,
    dropMat,
  );

  // Live 1-second packet-log canvas helper for GW-01
  let lastGwTick = -1;
  let gwPacketCount = 1402;
  const drawGatewayOled = (
    reading: SensorNodeTelemetry | undefined,
    wallSec: number,
    isSelected: boolean,
    isDay: boolean,
  ) => {
    gwScreen.material.emissiveIntensity = isSelected ? (isDay ? 1.05 : 1.45) : isDay ? 0.72 : 1.22;
    if (wallSec === lastGwTick && gwScreen.lastKey === `${isSelected ? 1 : 0}`) return;
    if (wallSec !== lastGwTick) {
      lastGwTick = wallSec;
      gwPacketCount += 1;
    }
    gwScreen.lastKey = `${isSelected ? 1 : 0}`;

    const now = new Date();
    const clockStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const { ctx } = gwScreen;
    ctx.fillStyle = isSelected ? '#07221d' : '#050d14';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = isSelected ? '#5eead4' : '#38bdf8';
    ctx.lineWidth = isSelected ? 8 : 5;
    ctx.strokeRect(4, 4, 504, 248);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(8, 8, 496, 44);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px "Source Code Pro", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('GW-01 · LoRaWAN 915MHz', 18, 37);
    ctx.fillStyle = '#5eead4';
    ctx.textAlign = 'right';
    ctx.fillText(`${clockStr} #${gwPacketCount}`, 494, 37);
    ctx.textAlign = 'left';

    const logRows = [
      'RX S-01   SDI-12  -64dBm  CRC OK',
      'RX S-02   SDI-12  -67dBm  CRC OK',
      'RX S-03   SDI-12  -70dBm  CRC OK',
      'RX CLIM01 VPD/CO2 -52dBm  CRC OK',
      'RX WTHR01 AG-MET  -61dBm  CRC OK',
      'RX CAN-01 IR/LWS  -57dBm  CRC OK',
      'RX FERT01 EC/pH   -49dBm  CRC OK',
    ];
    ctx.font = 'bold 19px "Source Code Pro", monospace';
    for (let r = 0; r < 5; r++) {
      const idx = (wallSec + r) % logRows.length;
      ctx.fillStyle = r === 4 ? '#5eead4' : '#94a3b8';
      ctx.fillText(logRows[idx], 18, 86 + r * 30);
    }

    const solarTxt = reading?.metrics?.[1]?.value ?? '1.40 kW';
    const loadTxt = reading?.metrics?.[2]?.value ?? '0.58 kW';
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 17px "Source Code Pro", monospace';
    ctx.fillText(`MESH 7/7 LIVE · PV ${solarTxt} · LOAD ${loadTxt}`, 18, 240);
    gwScreen.texture.needsUpdate = true;
  };

  let rainRockPhase = 0;
  let condClock = 0;

  const update: PrecisionSensorsRig['update'] = (delta, elapsed, ctx) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    sensorsRoot.visible = ctx.showSensors;
    polyOnlySensors.visible = !ctx.isOpenField;
    tensGroup.visible = !ctx.isSoilless;
    ceramicCup.visible = ctx.isCutaway && !ctx.isSoilless;

    // Spin climate micro-aspiration fan & pulse CO2 NDIR IR LED
    if (ctx.isPlaying) {
      aspFanGroup.rotation.y += dt * 16.0;
      condClock += dt;
    }
    co2LedMat.color.setHex(Math.sin(elapsed * 4.5) > 0.2 ? 0x38bdf8 : 0x0c4a6e);

    // Tipping-bucket rain gauge rocker tips proportionally to rain rate
    if (ctx.rainMmHr > 0.2 && ctx.isPlaying) {
      rainRockPhase += dt * (1.2 + Math.min(6, ctx.rainMmHr * 0.45));
      rockerPivot.rotation.z = Math.sin(rainRockPhase) > 0 ? 0.34 : -0.34;
    } else {
      rockerPivot.rotation.z = THREE.MathUtils.damp(rockerPivot.rotation.z, 0.24, 4, dt);
    }

    // Sweep Ceramic Tensiometer Vacuum Needle (0 kPa = +2.15 rad, 85 kPa = -1.7 rad)
    const kpaNorm = THREE.MathUtils.clamp(ctx.matricKpa / 90, 0, 1);
    const targetTensAngle = 2.15 - kpaNorm * 4.2;
    tensNeedlePivot.rotation.z = THREE.MathUtils.damp(
      tensNeedlePivot.rotation.z,
      targetTensAngle,
      4.5,
      dt,
    );

    // Lookup live telemetry readings
    const byId = new Map<string, SensorNodeTelemetry>();
    for (let i = 0; i < ctx.allReadings.length; i++) {
      byId.set(ctx.allReadings[i].id, ctx.allReadings[i]);
    }

    const climRead = byId.get('CLIM-01');
    const wthrRead = byId.get('WTHR-01');
    const canRead = byId.get('CAN-01');
    const fertRead = byId.get('FERT-01');
    const gwRead = byId.get('GW-01');

    if (ctx.showSensors) {
      const wallSec = Math.floor(Date.now() / 1000);
      drawSensorOled(
        climScreen,
        'CLIM-01 · ASPIRATED POD',
        '#38bdf8',
        climRead,
        ctx.selectedSensorId === 'CLIM-01',
        ctx.isDay,
        wallSec,
      );
      drawSensorOled(
        wthrScreen,
        'WTHR-01 · AG-MET MAST',
        '#fbbf24',
        wthrRead,
        ctx.selectedSensorId === 'WTHR-01',
        ctx.isDay,
        wallSec,
      );
      drawSensorOled(
        canScreen,
        'CAN-01 · IR & LEAF WET',
        '#34d399',
        canRead,
        ctx.selectedSensorId === 'CAN-01',
        ctx.isDay,
        wallSec,
      );
      drawSensorOled(
        fertScreen,
        'FERT-01 · INLINE EC/pH',
        '#facc15',
        fertRead,
        ctx.selectedSensorId === 'FERT-01',
        ctx.isDay,
        wallSec,
      );
      drawGatewayOled(
        gwRead,
        wallSec,
        ctx.selectedSensorId === 'GW-01',
        ctx.isDay,
      );
    }

    // Dynamic glossy wet-film sheen on the Gold-Plated Leaf-Wetness PCB when wetness > 50%
    const wetness = (canRead?.moisturePct ?? 12) / 100;
    lwsMat.clearcoat = THREE.MathUtils.lerp(0.12, 1.0, wetness);
    lwsMat.roughness = THREE.MathUtils.lerp(0.48, 0.08, wetness);

    // Night-mode LED soft glow halos (subtle pinpoint optical glow, zero glaring blobs)
    const haloBaseOp = ctx.isDay ? 0.12 : 0.36;
    for (let i = 0; i < nightHalos.length; i++) {
      const sp = nightHalos[i];
      (sp.material as THREE.SpriteMaterial).opacity =
        haloBaseOp * (0.8 + 0.2 * Math.sin(elapsed * 3.4 + i * 1.4));
    }
    (gwRfHalo.material as THREE.SpriteMaterial).opacity =
      (ctx.isDay ? 0.16 : 0.44) * (0.55 + 0.45 * Math.sin(elapsed * 5.2));

    // Animate subtle LoRaWAN RF pulse rings only when a sensor is selected/hovered (keeps overview uncluttered)
    const showRfRings = ctx.showSensors && Boolean(ctx.selectedSensorId || ctx.hoveredSensorId);
    for (let i = 0; i < rfSources.length; i++) {
      const src = rfSources[i];
      const u = (elapsed * 0.42 + src.phase) % 1;
      const pulseWindow = u < 0.45 ? u / 0.45 : -1;
      src.ring.visible = showRfRings && pulseWindow >= 0 && (!ctx.isOpenField || i < 4);
      if (src.ring.visible) {
        const sc = 0.65 + pulseWindow * 2.4;
        src.ring.scale.setScalar(sc);
        src.ring.position.y = src.pos.y + pulseWindow * 0.12;
        src.mat.opacity = (1 - pulseWindow) * (ctx.isDay ? 0.28 : 0.48);
      }
    }

    // Dynamic inner-roof condensation micro-droplets gliding gently when RH > 82% (subtle glassy droplets)
    const condFactor = THREE.MathUtils.clamp((ctx.humidityPct - 82) / 14, 0, 1);
    condensationGroup.visible = !ctx.isOpenField && condFactor > 0.06;
    if (condensationGroup.visible) {
      dropMat.opacity = condFactor * 0.22;
      for (let i = 0; i < DROP_COUNT; i++) {
        const d = dropData[i];
        const frac = (d.s + condClock * d.speed * (0.35 + condFactor)) % 1;
        const archX = d.side * frac * (polyW - 0.12);
        const archY = polyH + 0.02 + Math.cos(frac * Math.PI * 0.5) * 1.12 - 0.03;
        _dummy.position.set(archX, archY, d.z);
        _dummy.rotation.set(0, 0, -d.side * frac * 0.55);
        _dummy.scale.setScalar(d.scale * 0.62 * (0.75 + condFactor * 0.3));
        _dummy.updateMatrix();
        dropInst.setMatrixAt(i, _dummy.matrix);
      }
      dropInst.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    group,
    hitMeshes,
    getSensorTarget: (id: string) => targets.get(id) ?? null,
    update,
  };
}
