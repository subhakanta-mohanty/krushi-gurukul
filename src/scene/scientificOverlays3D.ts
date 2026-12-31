import * as THREE from 'three';
import {
  AdvancedAgronomyMetrics,
  ScientificOverlayOptions,
} from '../simulation/advancedAgronomy';

/**
 * Next-gen 3D scientific diagnostic & atmospheric graphics layer:
 * 1. Drifting procedural cloud shadows sweeping across the farm ground & polyhouse pad
 * 2. Toggleable 3D canopy microclimate thermal gradient ribbon (pad cool -> fan warm)
 * 3. Toggleable 3D hydraulic drip lateral pressure drop color-coded sleeves
 * 4. Interactive front-to-back sliding vertical soil wetting-bulb slice plane
 * 5. Pulsing 3D diagnostic beacon locating active fault injection hardware
 */

export interface ScientificOverlayUpdateCtx {
  cloudCoverPct: number;
  windMs: number;
  isDay: boolean;
  sunDayFactor: number;
  padSideTempC: number;
  fanSideTempC: number;
  loamVwc: number;
  ecDsM: number;
  irrigationActive: boolean;
  soilDepthM: number;
  isOpenFurrow: boolean;
  isNft: boolean;
  isPlaying: boolean;
  options: ScientificOverlayOptions;
  metrics: AdvancedAgronomyMetrics;
}

export interface ScientificOverlaysRig {
  group: THREE.Group;
  update: (delta: number, elapsed: number, ctx: ScientificOverlayUpdateCtx) => void;
}

function createCloudShadowTexture(disposables: Array<{ dispose: () => void }>): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const puffs: Array<[number, number, number, number]> = [
    [60, 70, 52, 0.34],
    [118, 92, 64, 0.38],
    [188, 66, 48, 0.3],
    [88, 178, 58, 0.36],
    [164, 186, 62, 0.32],
    [224, 148, 44, 0.28],
    [24, 144, 46, 0.28],
  ];
  for (const [px, py, r, a] of puffs) {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x = px + ox;
        const y = py + oy;
        if (x < -r || x > size + r || y < -r || y > size + r) continue;
        const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
        g.addColorStop(0, `rgba(6, 12, 16, ${a})`);
        g.addColorStop(0.6, `rgba(6, 12, 16, ${a * 0.45})`);
        g.addColorStop(1, 'rgba(6, 12, 16, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 2.2);
  disposables.push(tex);
  return tex;
}

function createPressureGradientTexture(
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#14b8a6'); // High head at rear manifold
  grad.addColorStop(0.45, '#22c55e');
  grad.addColorStop(0.78, '#f59e0b');
  grad.addColorStop(1.0, '#ef4444'); // Lower head at far end-cap
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createThermalRibbonTexture(
  disposables: Array<{ dispose: () => void }>,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return { canvas, ctx, tex };
}

function createSoilSliceTexture(
  disposables: Array<{ dispose: () => void }>,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return { canvas, ctx, tex };
}

export function buildScientificOverlays(params: {
  bedXs: readonly number[];
  slabW: number;
  slabD: number;
  polyD: number;
  disposables: Array<{ dispose: () => void }>;
}): ScientificOverlaysRig {
  const { bedXs, slabW, slabD, polyD, disposables } = params;
  const group = new THREE.Group();

  // 1. Drifting Cloud Shadow Layer sweeping smoothly across ground & apron
  const cloudTex = createCloudShadowTexture(disposables);
  const cloudShadowGeo = new THREE.PlaneGeometry(34, 34);
  const cloudShadowMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const cloudShadowPlane = new THREE.Mesh(cloudShadowGeo, cloudShadowMat);
  cloudShadowPlane.rotation.x = -Math.PI / 2;
  cloudShadowPlane.position.y = 0.014;
  cloudShadowPlane.renderOrder = 1;
  group.add(cloudShadowPlane);
  disposables.push(cloudShadowGeo, cloudShadowMat);

  // 2. 3D Canopy Microclimate Thermal Gradient Ribbon (front pad cool -> rear fan warm)
  const thermalCanvas = createThermalRibbonTexture(disposables);
  const thermalGeo = new THREE.PlaneGeometry(polyD * 1.9, 1.35);
  const thermalMat = new THREE.MeshBasicMaterial({
    map: thermalCanvas.tex,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const thermalRibbon = new THREE.Mesh(thermalGeo, thermalMat);
  thermalRibbon.rotation.x = -Math.PI / 2;
  thermalRibbon.rotation.z = Math.PI / 2;
  thermalRibbon.position.set(0, 1.24, 0);
  thermalRibbon.visible = false;
  thermalRibbon.renderOrder = 6;
  group.add(thermalRibbon);
  disposables.push(thermalGeo, thermalMat);

  // 3. 3D Hydraulic Drip Lateral Pressure Drop Sleeves (4 beds)
  const pressureTex = createPressureGradientTexture(disposables);
  const pressureSleevesGroup = new THREE.Group();
  pressureSleevesGroup.visible = false;
  const sleeveGeo = new THREE.CylinderGeometry(0.032, 0.032, 4.35, 10, 1, true);
  const sleeveMatNormal = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sleeveMatGrad = new THREE.MeshBasicMaterial({
    map: pressureTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sleeveMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < bedXs.length; i++) {
    const sm = new THREE.Mesh(sleeveGeo, i === 0 ? sleeveMatNormal : sleeveMatGrad);
    sm.rotation.x = Math.PI / 2;
    sm.position.set(bedXs[i], 0.145, -0.02);
    sm.renderOrder = 7;
    pressureSleevesGroup.add(sm);
    sleeveMeshes.push(sm);
  }
  group.add(pressureSleevesGroup);
  disposables.push(sleeveGeo, sleeveMatNormal, sleeveMatGrad);

  // 4. Interactive Sliding Soil Wetting-Bulb Cross-Section Slice Plane
  const sliceCanvas = createSoilSliceTexture(disposables);
  const sliceGroup = new THREE.Group();
  sliceGroup.visible = false;
  const slicePlaneGeo = new THREE.PlaneGeometry(slabW * 0.99, 1);
  const slicePlaneMat = new THREE.MeshBasicMaterial({
    map: sliceCanvas.tex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const slicePlane = new THREE.Mesh(slicePlaneGeo, slicePlaneMat);
  slicePlane.renderOrder = 8;
  const sliceBorderGeo = new THREE.EdgesGeometry(slicePlaneGeo);
  const sliceBorderMat = new THREE.LineBasicMaterial({ color: 0x5eead4 });
  const sliceBorder = new THREE.LineSegments(sliceBorderGeo, sliceBorderMat);
  sliceGroup.add(slicePlane, sliceBorder);
  group.add(sliceGroup);
  disposables.push(slicePlaneGeo, slicePlaneMat, sliceBorderGeo, sliceBorderMat);

  // 5. Pulsing Fault Diagnostic Ring Marker
  const faultGroup = new THREE.Group();
  faultGroup.visible = false;
  const faultRingGeo = new THREE.RingGeometry(0.18, 0.25, 24);
  const faultRingMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const faultRing = new THREE.Mesh(faultRingGeo, faultRingMat);
  faultRing.rotation.x = -Math.PI / 2;
  const faultBeaconGeo = new THREE.SphereGeometry(0.065, 12, 10);
  const faultBeaconMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
  const faultBeacon = new THREE.Mesh(faultBeaconGeo, faultBeaconMat);
  faultBeacon.position.y = 0.24;
  faultGroup.add(faultRing, faultBeacon);
  group.add(faultGroup);
  disposables.push(faultRingGeo, faultRingMat, faultBeaconGeo, faultBeaconMat);

  let lastThermalKey = '';
  let lastSliceKey = '';

  const redrawThermalRibbon = (padC: number, fanC: number) => {
    const key = `${padC.toFixed(1)}-${fanC.toFixed(1)}`;
    if (key === lastThermalKey) return;
    lastThermalKey = key;
    const { ctx, canvas, tex } = thermalCanvas;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const g = ctx.createLinearGradient(0, 0, canvas.width, 0);
    g.addColorStop(0.0, 'rgba(56, 189, 248, 0.78)'); // cool pad intake
    g.addColorStop(0.45, 'rgba(45, 212, 191, 0.56)');
    g.addColorStop(0.75, 'rgba(251, 191, 36, 0.65)');
    g.addColorStop(1.0, 'rgba(239, 68, 68, 0.82)'); // warm exhaust fan side
    ctx.fillStyle = g;
    ctx.fillRect(0, 10, canvas.width, canvas.height - 20);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`PAD ${padC.toFixed(1)}°C`, 12, 38);
    ctx.textAlign = 'right';
    ctx.fillText(`FAN ${fanC.toFixed(1)}°C`, canvas.width - 12, 38);
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('→  →  →', canvas.width / 2, 37);
    tex.needsUpdate = true;
  };

  const redrawSoilSlice = (loamVwc: number, ecDsM: number, soilSliceZ: number) => {
    const key = `${Math.round(loamVwc)}-${ecDsM.toFixed(1)}-${soilSliceZ.toFixed(2)}`;
    if (key === lastSliceKey) return;
    lastSliceKey = key;
    const { ctx, canvas, tex } = sliceCanvas;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(10, 20, 26, 0.42)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw 4 overlapping radial wetting bulbs beneath bedXs
    const wetStrength = THREE.MathUtils.clamp((loamVwc - 14) / 34, 0.12, 1.0);
    const bulbHue = ecDsM > 2.8 ? '251, 146, 60' : '56, 189, 248';
    for (const bx of bedXs) {
      const px = ((bx + slabW / 2) / slabW) * canvas.width;
      const radX = 24 + wetStrength * 22;
      const radY = 36 + wetStrength * 64;
      const g = ctx.createRadialGradient(px, 8, 4, px, 22, Math.max(radX, radY));
      g.addColorStop(0.0, `rgba(14, 165, 233, ${0.42 + wetStrength * 0.45})`);
      g.addColorStop(0.55, `rgba(${bulbHue}, ${0.22 + wetStrength * 0.34})`);
      g.addColorStop(1.0, 'rgba(14, 165, 233, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.fillStyle = 'rgba(224, 242, 254, 0.94)';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Z=${(soilSliceZ * 2.15).toFixed(2)}m   VWC ${Math.round(loamVwc)}%   EC ${ecDsM.toFixed(1)}`, 10, 20);
    tex.needsUpdate = true;
  };

  const update = (delta: number, elapsed: number, ctx: ScientificOverlayUpdateCtx) => {
    // 1. Drifting cloud shadows across exterior farm & apron
    const cloudFrac = THREE.MathUtils.clamp((ctx.cloudCoverPct - 14) / 86, 0, 1);
    const showClouds = ctx.isDay && ctx.sunDayFactor > 0.12 && cloudFrac > 0.02;
    cloudShadowPlane.visible = showClouds;
    if (showClouds) {
      cloudShadowMat.opacity = cloudFrac * ctx.sunDayFactor * 0.42;
      if (ctx.isPlaying) {
        const drift = delta * (0.012 + ctx.windMs * 0.008);
        cloudTex.offset.x += drift;
        cloudTex.offset.y += drift * 0.45;
      }
    }

    // 2. 3D Canopy thermal gradient ribbon
    thermalRibbon.visible = ctx.options.showThermalRibbon && !ctx.isOpenFurrow;
    if (thermalRibbon.visible) {
      const fanTemp =
        ctx.options.faultMode === 'fan-failure' ? ctx.fanSideTempC + 5.2 : ctx.fanSideTempC;
      redrawThermalRibbon(ctx.padSideTempC, fanTemp);
    }

    // 3. 3D Hydraulic drip lateral pressure sleeves
    pressureSleevesGroup.visible = ctx.options.showPipePressure && !ctx.isNft;
    if (pressureSleevesGroup.visible) {
      const isFaulty =
        ctx.options.faultMode === 'clogged-emitter' || ctx.options.faultMode === 'low-pressure';
      sleeveMatNormal.color.setHex(
        ctx.options.faultMode === 'low-pressure'
          ? 0xf59e0b
          : ctx.irrigationActive
            ? 0x14b8a6
            : 0x64748b,
      );
      for (let i = 0; i < sleeveMeshes.length; i++) {
        sleeveMeshes[i].material = ctx.irrigationActive ? sleeveMatGrad : sleeveMatNormal;
      }
      sleeveMatGrad.opacity = isFaulty ? 0.88 : 0.68;
    }

    // 4. Sliding soil wetting-bulb slice plane
    sliceGroup.visible = ctx.options.showSoilSlice && !ctx.isNft;
    if (sliceGroup.visible) {
      const h = Math.max(0.45, ctx.soilDepthM);
      slicePlane.scale.y = h;
      sliceBorder.scale.y = h;
      sliceGroup.position.set(0, -h * 0.5, ctx.options.soilSliceZ * (slabD * 0.45));
      redrawSoilSlice(ctx.loamVwc, ctx.ecDsM, ctx.options.soilSliceZ);
    }

    // 5. Pulsing fault beacon locating active fault hardware
    const fault = ctx.options.faultMode;
    faultGroup.visible = fault !== 'none';
    if (faultGroup.visible) {
      const pulse = 0.85 + Math.sin(elapsed * 6.0) * 0.28;
      faultRing.scale.setScalar(pulse);
      faultRingMat.opacity = 0.55 + Math.sin(elapsed * 6.0) * 0.3;
      faultBeacon.position.y = 0.26 + Math.sin(elapsed * 4.5) * 0.05;
      if (fault === 'clogged-emitter') {
        faultGroup.position.set(bedXs[2], 0.22, -1.65);
      } else if (fault === 'low-pressure') {
        faultGroup.position.set(3.78, 0.24, 1.19); // booster pump
      } else if (fault === 'high-ec-spike') {
        faultGroup.position.set(-2.98, 0.62, -1.9); // fertigation Tanks A/B
      } else if (fault === 'fan-failure') {
        faultGroup.position.set(0.0, 0.95, -polyD + 0.08); // exhaust fans
      }
    }
  };

  return { group, update };
}
