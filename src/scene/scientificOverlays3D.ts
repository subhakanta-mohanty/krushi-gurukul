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

import { evalHorizonWave } from './soilProfile3D';

export interface ScientificOverlayUpdateCtx {
  cloudCoverPct: number;
  windMs: number;
  isDay: boolean;
  sunDayFactor: number;
  padSideTempC: number;
  fanSideTempC: number;
  topsoilVwc: number;
  loamVwc: number;
  subsoilVwc: number;
  matricKpa: number;
  ecDsM: number;
  darcyFluxTopLoamMmHr: number;
  darcyFluxLoamSubMmHr: number;
  lateralSpread: number;
  fertigationMode?: string;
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
  canvas.width = 512;
  canvas.height = 256;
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
  const cloudShadowGeo = new THREE.PlaneGeometry(68, 68);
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
  const sleeveGeo = new THREE.CylinderGeometry(0.032, 0.032, slabD - 0.45, 10, 1, true);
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

  const drawFluxArrow = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    fluxMmHr: number,
    color: string,
  ) => {
    const mag = Math.min(26, Math.max(8, Math.abs(fluxMmHr) * 9));
    const dir = fluxMmHr >= 0 ? 1 : -1; // +1 downward percolation, -1 upward capillary wicking
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - dir * mag * 0.5);
    ctx.lineTo(x, y + dir * mag * 0.5);
    ctx.stroke();

    const tipY = y + dir * mag * 0.5;
    ctx.beginPath();
    ctx.moveTo(x, tipY + dir * 4);
    ctx.lineTo(x - 4.5, tipY - dir * 3);
    ctx.lineTo(x + 4.5, tipY - dir * 3);
    ctx.closePath();
    ctx.fill();
  };

  const redrawSoilSlice = (ctxData: ScientificOverlayUpdateCtx) => {
    const mode = ctxData.options.soilOverlayMode ?? 'moisture';
    const soilSliceZ = ctxData.options.soilSliceZ;
    const tProf = ctxData.metrics.soilThermal;
    const key = [
      mode,
      Math.round(ctxData.topsoilVwc),
      Math.round(ctxData.loamVwc),
      Math.round(ctxData.subsoilVwc),
      Math.round(ctxData.matricKpa),
      ctxData.ecDsM.toFixed(1),
      ctxData.darcyFluxTopLoamMmHr.toFixed(1),
      ctxData.darcyFluxLoamSubMmHr.toFixed(1),
      ctxData.lateralSpread.toFixed(2),
      tProf.surface5cmC.toFixed(1),
      tProf.bedrock65cmC.toFixed(1),
      soilSliceZ.toFixed(2),
      ctxData.fertigationMode ?? '',
    ].join('|');
    if (key === lastSliceKey) return;
    lastSliceKey = key;

    const { ctx, canvas, tex } = sliceCanvas;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Base tomographic backdrop
    if (mode === 'thermal') {
      const tempToColor = (tc: number) => {
        const tNorm = THREE.MathUtils.clamp((tc - 12) / 24, 0, 1);
        const r = Math.round(THREE.MathUtils.lerp(28, 239, Math.pow(tNorm, 0.85)));
        const g = Math.round(THREE.MathUtils.lerp(120, 92, Math.abs(tNorm - 0.5) * 1.9));
        const b = Math.round(THREE.MathUtils.lerp(225, 42, tNorm));
        return `rgba(${r}, ${g}, ${b}, 0.72)`;
      };
      const tg = ctx.createLinearGradient(0, 28, 0, H);
      tg.addColorStop(0.0, tempToColor(tProf.surface5cmC));
      tg.addColorStop(0.38, tempToColor(tProf.loam25cmC));
      tg.addColorStop(0.74, tempToColor(tProf.subsoil48cmC));
      tg.addColorStop(1.0, tempToColor(tProf.bedrock65cmC));
      ctx.fillStyle = tg;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.fillStyle = mode === 'salinity' ? 'rgba(22, 16, 14, 0.56)' : 'rgba(10, 20, 26, 0.52)';
      ctx.fillRect(0, 0, W, H);
    }

    const zWorld = soilSliceZ * (slabD * 0.45);
    const wetStrength = THREE.MathUtils.clamp((ctxData.loamVwc - 14) / 34, 0.14, 1.0);
    const spread = THREE.MathUtils.clamp(ctxData.lateralSpread, 0.65, 1.45);
    const isFlush = ctxData.fertigationMode === 'flush';

    // Volumetric plumes + matric potential psi_m iso-contours beneath each bed emitter
    for (const bx of bedXs) {
      const px = ((bx + slabW / 2) / slabW) * W;
      const radX = (34 + wetStrength * 34) * spread;
      const radY = (64 + wetStrength * 92) / Math.sqrt(spread);

      if (mode === 'moisture') {
        ctx.save();
        ctx.translate(px, 34);
        ctx.scale(radX / 60, radY / 60);
        const g = ctx.createRadialGradient(0, 0, 5, 0, 12, 62);
        g.addColorStop(0.0, `rgba(14, 165, 233, ${0.46 + wetStrength * 0.42})`);
        g.addColorStop(0.5, `rgba(45, 212, 191, ${0.26 + wetStrength * 0.34})`);
        g.addColorStop(1.0, 'rgba(14, 165, 233, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 10, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Concentric dashed matric potential (psi_m kPa) iso-contour lines
        const contours = [
          { f: 0.42, label: `${Math.round(ctxData.matricKpa * 0.45)}kPa`, stroke: 'rgba(186, 230, 253, 0.85)' },
          { f: 0.72, label: `${Math.round(ctxData.matricKpa)}kPa`, stroke: 'rgba(94, 234, 212, 0.7)' },
          { f: 1.0, label: '', stroke: 'rgba(56, 189, 248, 0.42)' },
        ];
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.2;
        contours.forEach((c) => {
          ctx.strokeStyle = c.stroke;
          ctx.beginPath();
          ctx.ellipse(px, 38 + radY * c.f * 0.2, radX * c.f, radY * c.f * 0.72, 0, 0, Math.PI);
          ctx.stroke();
        });
        ctx.restore();
      } else if (mode === 'salinity') {
        const ecFrac = THREE.MathUtils.clamp((ctxData.ecDsM - 1.0) / 3.5, 0.12, 1.0);
        ctx.save();
        ctx.translate(px, isFlush ? 95 : 44);
        ctx.scale((radX * 1.05) / 60, (radY * 0.88) / 60);
        const g = ctx.createRadialGradient(0, 0, 6, 0, 8, 62);
        if (isFlush) {
          g.addColorStop(0.0, 'rgba(56, 189, 248, 0.72)');
          g.addColorStop(0.55, `rgba(251, 146, 60, ${0.35 + ecFrac * 0.4})`);
          g.addColorStop(1.0, 'rgba(239, 68, 68, 0.0)');
        } else {
          g.addColorStop(0.0, `rgba(249, 115, 22, ${0.42 + ecFrac * 0.46})`);
          g.addColorStop(0.55, `rgba(251, 191, 36, ${0.26 + ecFrac * 0.35})`);
          g.addColorStop(1.0, 'rgba(249, 115, 22, 0.0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 8, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Live Richards / Darcy-Buckingham directional flux arrows between horizons
      const q1 = ctxData.darcyFluxTopLoamMmHr;
      const q2 = ctxData.darcyFluxLoamSubMmHr;
      if (Math.abs(q1) > 0.04) {
        drawFluxArrow(ctx, px, 96, q1, q1 >= 0 ? '#7dd3fc' : '#6ee7b7');
      }
      if (Math.abs(q2) > 0.04) {
        drawFluxArrow(ctx, px, 178, q2, q2 >= 0 ? '#38bdf8' : '#34d399');
      }
    }

    // Undulating pedological horizon strata seams (O/Ap, B1, B2)
    const drawWavyStratum = (baseY: number, phase: number, color: string, label: string) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const xWorld = (u - 0.5) * slabW;
        const yOff = evalHorizonWave(xWorld, zWorld, phase) * 7.5;
        const sx = u * W;
        const sy = baseY + yOff;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(label, W - 8, baseY - 5);
    };
    drawWavyStratum(78, 1.2, 'rgba(94, 234, 212, 0.82)', 'Ap → B1');
    drawWavyStratum(158, 2.7, 'rgba(56, 189, 248, 0.78)', 'B1 → B2');
    drawWavyStratum(232, 4.1, 'rgba(251, 146, 60, 0.78)', 'B2 → C/R');

    // Thermal isotherm labels on left edge in thermal mode
    if (mode === 'thermal') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`-5cm  ${tProf.surface5cmC.toFixed(1)}°C`, 10, 56);
      ctx.fillText(`-25cm ${tProf.loam25cmC.toFixed(1)}°C`, 10, 122);
      ctx.fillText(`-48cm ${tProf.subsoil48cmC.toFixed(1)}°C`, 10, 198);
      ctx.fillText(`-65cm ${tProf.bedrock65cmC.toFixed(1)}°C`, 10, 246);
    }

    // Crisp dark top scientific HUD strip
    ctx.fillStyle = 'rgba(9, 15, 19, 0.86)';
    ctx.fillRect(0, 0, W, 28);
    ctx.fillStyle = '#5eead4';
    ctx.fillRect(0, 27, W, 1);

    ctx.fillStyle = 'rgba(224, 242, 254, 0.96)';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    const modeTag = mode === 'salinity' ? 'EC/NO3' : mode === 'thermal' ? 'THERM' : 'HYDRO';
    const qSign = ctxData.darcyFluxTopLoamMmHr >= 0 ? '↓' : '↑';
    ctx.fillText(
      `[${modeTag}] Z=${(soilSliceZ * 2.15).toFixed(2)}m · VWC ${Math.round(ctxData.loamVwc)}% · ψm ${Math.round(ctxData.matricKpa)}kPa · EC ${ctxData.ecDsM.toFixed(1)} · q ${qSign}${Math.abs(ctxData.darcyFluxTopLoamMmHr).toFixed(1)}mm/h`,
      10,
      18,
    );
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

    // 4. Sliding hydro-tomography cross-section slice plane
    sliceGroup.visible = ctx.options.showSoilSlice && !ctx.isNft;
    if (sliceGroup.visible) {
      const h = Math.max(0.45, ctx.soilDepthM);
      slicePlane.scale.y = h;
      sliceBorder.scale.y = h;
      sliceGroup.position.set(0, -h * 0.5, ctx.options.soilSliceZ * (slabD * 0.45));
      redrawSoilSlice(ctx);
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
