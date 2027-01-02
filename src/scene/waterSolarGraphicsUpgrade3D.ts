import * as THREE from 'three';
import { WH_BAY2_LOCAL_X, WH_D, WH_FLOOR_Y, WH_H, WH_W } from './farmRoadPath';
import { WAREHOUSE_POS } from './packhouseWarehouse3D';

/**
 * Water Tank, Pond Water, Solar PV & Atmospheric Graphics Micro-Upgrade Rig:
 *  - Water Tank (#1–#4): Calibrated 0-5000L sight-glass scale + floating red level ball,
 *    galvanized maintenance ladder, brass dome vent cap, first-flush diverter, screened overflow pipe,
 *    red diaphragm pressure vessel, brass inline valve + pressure dial, pump vibration & pipe collars
 *  - Pond Water (#6–#7): 46 submerged river pebbles, animated underwater caustic light web,
 *    6 animated darting koi/minnows, floating solar fountain aerator with parabolic droplet arcs & foam collar
 *  - Solar PV (#9, #11, #12): Motorized hydraulic sun-tracking actuator under ground PV rack,
 *    live MPPT inverter LCD readout (kW / V DC / kWh), red DC isolator, armored solar conduit with
 *    animated energy-flow pulses, FPO roof PV anodized rail clamps, junction boxes & noon heat shimmer
 *  - Graphics (#14, #16): Grounded contact AO shadows under exterior props, and sunlit golden
 *    dust/pollen motes drifting through polyhouse beams with micro-sparkle highlights
 */

export interface WaterSolarGraphicsRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    ctx: {
      isDay: boolean;
      isRaining: boolean;
      isPlaying: boolean;
      isOpenField: boolean;
      waterReservePct: number;
      irrigating: boolean;
      solarWm2: number;
      solarKw: number;
      solarHour: number;
      pvTiltRad: number;
      sunDir: THREE.Vector3;
    },
  ) => void;
}

const _dummy = new THREE.Object3D();
const GROUND_Y = -1.24;
const POND_POS = new THREE.Vector3(10.4, GROUND_Y, 7.2);

function mulberry32(seedInit: number) {
  let a = seedInit >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSightScaleTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 128, 512);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 508);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 10; i++) {
    const y = 480 - i * 44;
    const isMajor = i % 2 === 0;
    ctx.fillStyle = isMajor ? '#0f172a' : '#64748b';
    ctx.fillRect(8, y - 2, isMajor ? 34 : 20, isMajor ? 4 : 2);
    if (isMajor) {
      ctx.fillText(`${i * 500}L`, 118, y + 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createSoftAoTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  g.addColorStop(0, 'rgba(6, 12, 18, 0.56)');
  g.addColorStop(0.55, 'rgba(6, 12, 18, 0.24)');
  g.addColorStop(1, 'rgba(6, 12, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

export function buildWaterSolarGraphicsUpgrade(params: {
  polyW: number;
  polyD: number;
  polyH: number;
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): WaterSolarGraphicsRig {
  const { polyW, polyD, polyH, anisotropy, disposables } = params;
  const group = new THREE.Group();
  const rand = mulberry32(44921);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.86,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.68,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44d,
    roughness: 0.26,
    metalness: 0.9,
  });
  const redPaintMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.34,
    metalness: 0.22,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.42,
    metalness: 0.08,
  });
  const orangeCableMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.46,
    metalness: 0.1,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.06,
    metalness: 0.02,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  // =========================================================================
  // 1. WATER TANK UPGRADES (#1–#4) around (POLY_W + 0.86, 0, 1.05)
  // =========================================================================
  const cisternX = polyW + 0.86;
  const cisternZ = 1.05;
  const tankGroup = new THREE.Group();
  tankGroup.position.set(cisternX, 0, cisternZ);

  // #1. External Calibrated 0-5000L Stainless Level Scale + Glass Sight Column + Floating Red Ball
  const scaleTex = createSightScaleTexture(anisotropy, disposables);
  const scaleBoardGeo = new THREE.BoxGeometry(0.085, 0.72, 0.012);
  const scaleFaceMat = new THREE.MeshStandardMaterial({ map: scaleTex, roughness: 0.45 });
  const scaleBoard = new THREE.Mesh(scaleBoardGeo, [
    steelMat,
    steelMat,
    steelMat,
    steelMat,
    scaleFaceMat,
    steelMat,
  ]);
  scaleBoard.position.set(0.06, 0.54, 0.385);
  const glassTubeGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.72, 10);
  const glassTube = new THREE.Mesh(glassTubeGeo, glassMat);
  glassTube.position.set(-0.02, 0.54, 0.39);
  const levelBallGeo = new THREE.SphereGeometry(0.016, 10, 8);
  const levelBallMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const levelBall = new THREE.Mesh(levelBallGeo, levelBallMat);
  levelBall.position.set(-0.02, 0.54, 0.39);
  tankGroup.add(scaleBoard, glassTube, levelBall);

  // #2. Brass Dome Vent Cap, Galvanized Maintenance Ladder, First-Flush Diverter & Screened Overflow Pipe
  const ventCapGeo = new THREE.CylinderGeometry(0.032, 0.026, 0.07, 10);
  const ventCap = new THREE.Mesh(ventCapGeo, brassMat);
  ventCap.position.set(0.11, 1.05, -0.06);
  // Galvanized side ladder mounted cleanly on right flank (+X)
  const ladRailGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.94, 6);
  const ladRungGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.2, 6);
  ladRungGeo.rotateX(Math.PI / 2);
  const ladL = new THREE.Mesh(ladRailGeo, steelMat);
  ladL.position.set(0.4, 0.54, -0.1);
  const ladR = new THREE.Mesh(ladRailGeo, steelMat);
  ladR.position.set(0.4, 0.54, 0.1);
  tankGroup.add(ventCap, ladL, ladR);
  for (let r = 0; r < 5; r++) {
    const rung = new THREE.Mesh(ladRungGeo, steelMat);
    rung.position.set(0.4, 0.2 + r * 0.17, 0);
    tankGroup.add(rung);
  }
  // First-flush rainwater diverter cylinder + screened overflow elbow on back-right
  const diverterGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.42, 10);
  const diverter = new THREE.Mesh(diverterGeo, whiteMat);
  diverter.position.set(-0.26, 0.84, -0.22);
  const overflowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.9, -0.36),
    new THREE.Vector3(0.0, 0.88, -0.48),
    new THREE.Vector3(0.0, 0.14, -0.48),
  ]);
  const overflowGeo = new THREE.TubeGeometry(overflowCurve, 12, 0.018, 8, false);
  const overflowPipe = new THREE.Mesh(overflowGeo, darkMetalMat);
  tankGroup.add(diverter, overflowPipe);

  // #3. Red Diaphragm Pressure Vessel, Finned Pump Motor Shroud, Brass Valve + Dial & Status LED
  const pumpSkidGroup = new THREE.Group();
  pumpSkidGroup.position.set(-0.36, 0.14, 0.34);
  const pVesselGeo = new THREE.SphereGeometry(0.088, 14, 12);
  pVesselGeo.scale(1.0, 1.25, 1.0);
  const pVessel = new THREE.Mesh(pVesselGeo, redPaintMat);
  pVessel.position.set(0.11, 0.15, 0.0);
  pVessel.castShadow = true;
  // Brass inline ball valve + red handle + tiny dial gauge
  const valveBodyGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.075, 8);
  valveBodyGeo.rotateZ(Math.PI / 2);
  const valveBody = new THREE.Mesh(valveBodyGeo, brassMat);
  valveBody.position.set(-0.14, 0.0, 0.0);
  const valveLeverGeo = new THREE.BoxGeometry(0.075, 0.012, 0.014);
  const valveLever = new THREE.Mesh(valveLeverGeo, redPaintMat);
  valveLever.position.set(-0.14, 0.042, 0.018);
  const dialGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.016, 12);
  dialGeo.rotateX(Math.PI / 2);
  const dial = new THREE.Mesh(dialGeo, whiteMat);
  dial.position.set(0.0, 0.095, 0.02);
  const pumpLedGeo = new THREE.SphereGeometry(0.014, 8, 6);
  const pumpLedMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const pumpLed = new THREE.Mesh(pumpLedGeo, pumpLedMat);
  pumpLed.position.set(-0.04, 0.075, 0.068);
  pumpSkidGroup.add(pVessel, valveBody, valveLever, dial, pumpLed);
  tankGroup.add(pumpSkidGroup);

  // #4. Galvanized Pipe Clamps & Wet Concrete Apron Halo beneath Pump Union
  const clampGeo = new THREE.TorusGeometry(0.028, 0.006, 6, 10);
  for (const cx of [-0.48, -0.62]) {
    const cl = new THREE.Mesh(clampGeo, steelMat);
    cl.rotation.y = Math.PI / 2;
    cl.position.set(cx, 0.14, 0.34);
    tankGroup.add(cl);
  }
  const wetRingGeo = new THREE.CircleGeometry(0.28, 16);
  wetRingGeo.rotateX(-Math.PI / 2);
  const wetRingMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.14,
    metalness: 0.2,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const wetHalo = new THREE.Mesh(wetRingGeo, wetRingMat);
  wetHalo.position.set(-0.36, 0.008, 0.34);
  tankGroup.add(wetHalo);
  group.add(tankGroup);

  // =========================================================================
  // 2. POND WATER UPGRADES (#6–#7) at POND_POS (10.4, -1.24, 7.2)
  // =========================================================================
  const pondExtraGroup = new THREE.Group();
  pondExtraGroup.position.copy(POND_POS);

  // #6A. 46 Instanced Smooth Submerged River Pebbles lining the pond basin
  const pebbleGeo = new THREE.DodecahedronGeometry(0.095, 1);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.62,
    metalness: 0.08,
  });
  const pebbleCount = 46;
  const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  const pebbleColors = [0x475569, 0x6b7280, 0x78716c, 0x57534e, 0x3f6259];
  const _col = new THREE.Color();
  for (let i = 0; i < pebbleCount; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 0.25 + Math.sqrt(rand()) * 1.85;
    _dummy.position.set(Math.cos(ang) * rad, 0.032, Math.sin(ang) * rad);
    _dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    _dummy.scale.set(0.6 + rand() * 0.9, 0.35 + rand() * 0.25, 0.6 + rand() * 0.9);
    _dummy.updateMatrix();
    pebbleMesh.setMatrixAt(i, _dummy.matrix);
    _col.setHex(pebbleColors[i % pebbleColors.length]);
    pebbleMesh.setColorAt(i, _col);
  }
  pebbleMesh.instanceMatrix.needsUpdate = true;
  if (pebbleMesh.instanceColor) pebbleMesh.instanceColor.needsUpdate = true;
  pondExtraGroup.add(pebbleMesh);

  // #6B. Animated Underwater Sunlight Caustic Light-Web projected across the pond bed
  const causticUniforms = {
    uTime: { value: 0 },
    uSunIntensity: { value: 0.8 },
  };
  const causticGeo = new THREE.CircleGeometry(2.12, 28);
  causticGeo.rotateX(-Math.PI / 2);
  const causticMat = new THREE.ShaderMaterial({
    uniforms: causticUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uSunIntensity;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        vec2 q = p * 5.2;
        float w1 = sin(q.x + sin(q.y * 1.4 + uTime * 1.3) + uTime * 1.1);
        float w2 = cos(q.y - cos(q.x * 1.3 - uTime * 1.15) - uTime * 0.95);
        float web = pow(clamp(1.0 - abs(w1 + w2) * 0.55, 0.0, 1.0), 4.0);
        float fade = smoothstep(1.0, 0.18, r);
        gl_FragColor = vec4(vec3(0.45, 0.95, 0.92) * web * fade * uSunIntensity * 0.42, web * fade * uSunIntensity * 0.42);
      }
    `,
  });
  const causticDisc = new THREE.Mesh(causticGeo, causticMat);
  causticDisc.position.y = 0.052;
  pondExtraGroup.add(causticDisc);

  // #6C. 6 Animated Darting Koi & Golden Minnows swimming beneath the water surface
  const fishBodyGeo = new THREE.SphereGeometry(0.055, 8, 6);
  fishBodyGeo.scale(0.55, 0.65, 2.2);
  const fishTailGeo = new THREE.ConeGeometry(0.042, 0.09, 4);
  fishTailGeo.rotateX(Math.PI / 2);
  const koiMatOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
  const koiMatGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 });
  const koiMatWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const koiList: Array<{
    grp: THREE.Group;
    tail: THREE.Mesh;
    rad: number;
    speed: number;
    phase: number;
    dir: number;
  }> = [];
  for (let i = 0; i < 6; i++) {
    const fGrp = new THREE.Group();
    const mat = i % 3 === 0 ? koiMatOrange : i % 3 === 1 ? koiMatGold : koiMatWhite;
    const body = new THREE.Mesh(fishBodyGeo, mat);
    const tail = new THREE.Mesh(fishTailGeo, i % 2 === 0 ? koiMatOrange : koiMatGold);
    tail.position.z = -0.12;
    fGrp.add(body, tail);
    pondExtraGroup.add(fGrp);
    koiList.push({
      grp: fGrp,
      tail,
      rad: 0.55 + (i % 3) * 0.45,
      speed: 0.38 + (i % 4) * 0.14,
      phase: i * 1.12,
      dir: i % 2 === 0 ? 1 : -1,
    });
  }

  // #7. Floating Solar Fountain Aerator with Parabolic Droplet Arcs & Pulsing Foam Collar
  const fountainBaseGeo = new THREE.CylinderGeometry(0.2, 0.22, 0.045, 16);
  const fountainBase = new THREE.Mesh(fountainBaseGeo, darkMetalMat);
  fountainBase.position.set(0.0, 0.095, 0.0);
  const fountainNozGeo = new THREE.CylinderGeometry(0.025, 0.032, 0.075, 10);
  const fountainNoz = new THREE.Mesh(fountainNozGeo, brassMat);
  fountainNoz.position.set(0.0, 0.13, 0.0);
  const foamCollarGeo = new THREE.RingGeometry(0.24, 0.44, 22);
  foamCollarGeo.rotateX(-Math.PI / 2);
  const foamCollarMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const foamCollar = new THREE.Mesh(foamCollarGeo, foamCollarMat);
  foamCollar.position.set(0.0, 0.1, 0.0);
  pondExtraGroup.add(fountainBase, fountainNoz, foamCollar);

  const jetDropGeo = new THREE.SphereGeometry(0.02, 6, 5);
  const jetDropMat = new THREE.MeshBasicMaterial({
    color: 0xe0f7fa,
    transparent: true,
    opacity: 0.84,
  });
  const jetCount = 24;
  const jetMesh = new THREE.InstancedMesh(jetDropGeo, jetDropMat, jetCount);
  jetMesh.frustumCulled = false;
  pondExtraGroup.add(jetMesh);
  group.add(pondExtraGroup);

  // =========================================================================
  // 3. SOLAR PV UPGRADES (#9, #11, #12)
  // =========================================================================
  // #9 & #11: Ground Solar Array Actuator, Live MPPT Inverter LCD, DC Isolator & Armored Power Conduit
  const pvExtraGroup = new THREE.Group();
  pvExtraGroup.position.set(polyW + 1.0, 0, -2.0);

  // Hydraulic Single-Axis Sun-Tracking Actuator under the ground solar rack
  const actBodyGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.36, 10);
  const actRodGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8);
  const actPivot = new THREE.Group();
  actPivot.position.set(0.18, 0.46, 0.0);
  const actBody = new THREE.Mesh(actBodyGeo, darkMetalMat);
  actBody.position.y = 0.16;
  const actRod = new THREE.Mesh(actRodGeo, steelMat);
  actRod.position.y = 0.38;
  actPivot.add(actBody, actRod);
  pvExtraGroup.add(actPivot);

  // Upgraded Live MPPT Solar Inverter LCD Display + Red Rotary DC Isolator Switch
  const invCanvas = document.createElement('canvas');
  invCanvas.width = 256;
  invCanvas.height = 160;
  const invCtx = invCanvas.getContext('2d')!;
  const invTex = new THREE.CanvasTexture(invCanvas);
  invTex.colorSpace = THREE.SRGBColorSpace;
  invTex.anisotropy = anisotropy;
  let lastInvKey = '';
  const drawInverterLcd = (kw: number, wm2: number) => {
    const key = `${Math.round(kw * 10)}|${Math.round(wm2 / 25)}`;
    if (key === lastInvKey) return;
    lastInvKey = key;
    invCtx.fillStyle = '#07171c';
    invCtx.fillRect(0, 0, 256, 160);
    invCtx.strokeStyle = '#14b8a6';
    invCtx.lineWidth = 6;
    invCtx.strokeRect(4, 4, 248, 152);
    invCtx.fillStyle = '#5eead4';
    invCtx.font = 'bold 18px monospace';
    invCtx.fillText('MPPT SOLAR INVERTER', 16, 30);
    invCtx.fillStyle = kw > 0.05 ? '#34d399' : '#94a3b8';
    invCtx.font = 'bold 46px monospace';
    invCtx.fillText(`${kw.toFixed(2)} kW`, 16, 86);
    invCtx.fillStyle = '#bae6fd';
    invCtx.font = 'bold 18px monospace';
    const vDc = kw > 0.05 ? Math.round(310 + Math.min(85, wm2 * 0.09)) : 0;
    invCtx.fillText(`${vDc}V DC · ${Math.round(wm2)} W/m²`, 16, 132);
    invTex.needsUpdate = true;
  };
  drawInverterLcd(1.4, 650);

  const lcdGeo = new THREE.PlaneGeometry(0.18, 0.115);
  const lcdMat = new THREE.MeshBasicMaterial({ map: invTex });
  const invLcd = new THREE.Mesh(lcdGeo, lcdMat);
  invLcd.position.set(-0.08, 0.57, 0.064);
  const dcIsoGeo = new THREE.BoxGeometry(0.08, 0.08, 0.05);
  const dcIso = new THREE.Mesh(dcIsoGeo, whiteMat);
  dcIso.position.set(0.09, 0.55, 0.04);
  const dcKnobGeo = new THREE.BoxGeometry(0.045, 0.014, 0.022);
  const dcKnob = new THREE.Mesh(dcKnobGeo, redPaintMat);
  dcKnob.position.set(0.09, 0.55, 0.072);
  dcKnob.rotation.z = 0.75;
  pvExtraGroup.add(invLcd, dcIso, dcKnob);

  // Armored Orange Solar Power Conduit from Inverter into Polyhouse Electrical Bus + Animated Energy Pulses
  const pvCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.16, 0.45, 0.0),
    new THREE.Vector3(-0.52, 0.14, 0.0),
    new THREE.Vector3(-0.98, 0.12, 0.0),
  ]);
  const pvCableGeo = new THREE.TubeGeometry(pvCableCurve, 12, 0.016, 8, false);
  const pvCable = new THREE.Mesh(pvCableGeo, orangeCableMat);
  pvExtraGroup.add(pvCable);

  const pulseGeo = new THREE.SphereGeometry(0.026, 8, 6);
  const pulseMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });
  const powerPulses: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(pulseGeo, pulseMat);
    pvExtraGroup.add(p);
    powerPulses.push(p);
  }
  group.add(pvExtraGroup);

  // #12. FPO Rooftop Solar PV Anodized Rails, Clamps, Junction Boxes & Noon Heat-Convection Shimmer
  const fpoPvGroup = new THREE.Group();
  fpoPvGroup.position.copy(WAREHOUSE_POS);
  const fpoRoofPitch = 0.27;

  const roofRailGeo = new THREE.BoxGeometry(16.4, 0.04, 0.055);
  for (const slopeSign of [1, -1]) {
    for (const zOff of [2.0, 3.3]) {
      const rail = new THREE.Mesh(roofRailGeo, steelMat);
      rail.position.set(
        0.0,
        WH_FLOOR_Y + WH_H + 1.0 + (zOff - 2.65) * -fpoRoofPitch,
        slopeSign * zOff,
      );
      rail.rotation.x = slopeSign * fpoRoofPitch;
      fpoPvGroup.add(rail);
    }
  }
  // Anodized silver mid/end clamps pinning rooftop arrays across Mega 26m span
  const pvClampGeo = new THREE.BoxGeometry(0.07, 0.065, 0.08);
  const pvClampMesh = new THREE.InstancedMesh(pvClampGeo, steelMat, 18);
  let cIdx = 0;
  for (const slopeSign of [1, -1]) {
    for (let i = 0; i < 9; i++) {
      const cx = -11.2 + i * 2.8;
      _dummy.position.set(cx, WH_FLOOR_Y + WH_H + 1.18, slopeSign * 4.2);
      _dummy.rotation.set(slopeSign * fpoRoofPitch, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      pvClampMesh.setMatrixAt(cIdx++, _dummy.matrix);
    }
  }
  pvClampMesh.instanceMatrix.needsUpdate = true;
  // Weatherproof rooftop DC junction combiner box near eave
  const jBoxGeo = new THREE.BoxGeometry(0.36, 0.28, 0.14);
  const jBox = new THREE.Mesh(jBoxGeo, whiteMat);
  jBox.position.set(-WH_W / 2 + 0.85, WH_FLOOR_Y + WH_H - 0.18, WH_D / 2 + 0.06);
  fpoPvGroup.add(pvClampMesh, jBox);

  // Noon Thermal Convection Shimmer puffs gently rising over FPO rooftop PV at high irradiance
  const heatGeo = new THREE.PlaneGeometry(1.35, 0.72);
  const heatMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const heatShimmers: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }> = [];
  for (let i = 0; i < 8; i++) {
    const hm = new THREE.Mesh(heatGeo, heatMat);
    const bx = -9.0 + (i % 4) * 6.0;
    const bz = i < 4 ? 4.2 : -4.2;
    hm.position.set(bx, WH_FLOOR_Y + WH_H + 1.56, bz);
    fpoPvGroup.add(hm);
    heatShimmers.push({ mesh: hm, baseX: bx, baseZ: bz, phase: i * 0.29 });
  }
  group.add(fpoPvGroup);

  // =========================================================================
  // 4. GRAPHICS UPGRADES (#14 Contact AO Shadows & #16 Sunlit Dust/Pollen Motes)
  // =========================================================================
  // #14. Soft Grounded Contact AO Shadow Decals beneath Exterior Props
  const aoTex = createSoftAoTexture(anisotropy, disposables);
  const aoGeo = new THREE.PlaneGeometry(1, 1);
  aoGeo.rotateX(-Math.PI / 2);
  const aoMat = new THREE.MeshBasicMaterial({
    map: aoTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const aoPlacements: Array<[number, number, number, number, number]> = [
    // [x, y, z, scaleX, scaleZ]
    [6.95, GROUND_Y + 0.015, 3.65, 2.8, 1.5], // Farm Utility Rack
    [8.55, GROUND_Y + 0.015, 3.35, 1.4, 1.25], // Cocopeat/NPK Pallet
    [-3.55, GROUND_Y + 0.015, 10.25, 0.9, 0.9], // Directional Road Signpost
    [WAREHOUSE_POS.x + WH_BAY2_LOCAL_X, GROUND_Y + 0.02, WAREHOUSE_POS.z + WH_D / 2 + 2.65, 3.2, 6.4], // Docked Reefer Truck AO
    [WAREHOUSE_POS.x - WH_W / 2 - 0.85, GROUND_Y + 0.02, WAREHOUSE_POS.z, 2.0, 9.2], // FPO Triple Condensers AO
  ];
  for (const [ax, ay, az, sx, sz] of aoPlacements) {
    const m = new THREE.Mesh(aoGeo, aoMat);
    m.position.set(ax, ay, az);
    m.scale.set(sx, 1, sz);
    group.add(m);
  }

  // #16. Sunlit Golden Dust Motes / Pollen Drift inside Polyhouse Sunbeams
  const moteCount = 48;
  const moteGeo = new THREE.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  const moteSeeds = Array.from({ length: moteCount }, () => ({
    bx: (rand() - 0.5) * (polyW * 1.72),
    by: 0.45 + rand() * (polyH + 0.35),
    bz: (rand() - 0.5) * (polyD * 1.72),
    phase: rand() * Math.PI * 2,
    speed: 0.35 + rand() * 0.55,
  }));
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfef3c7,
    size: 0.048,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  group.add(motePoints);

  disposables.push(
    steelMat,
    darkMetalMat,
    brassMat,
    redPaintMat,
    whiteMat,
    orangeCableMat,
    glassMat,
    scaleBoardGeo,
    scaleFaceMat,
    glassTubeGeo,
    levelBallGeo,
    levelBallMat,
    ventCapGeo,
    ladRailGeo,
    ladRungGeo,
    diverterGeo,
    overflowGeo,
    pVesselGeo,
    valveBodyGeo,
    valveLeverGeo,
    dialGeo,
    pumpLedGeo,
    pumpLedMat,
    clampGeo,
    wetRingGeo,
    wetRingMat,
    pebbleGeo,
    pebbleMat,
    causticGeo,
    causticMat,
    fishBodyGeo,
    fishTailGeo,
    koiMatOrange,
    koiMatGold,
    koiMatWhite,
    fountainBaseGeo,
    fountainNozGeo,
    foamCollarGeo,
    foamCollarMat,
    jetDropGeo,
    jetDropMat,
    actBodyGeo,
    actRodGeo,
    invTex,
    lcdGeo,
    lcdMat,
    dcIsoGeo,
    dcKnobGeo,
    pvCableGeo,
    pulseGeo,
    pulseMat,
    roofRailGeo,
    pvClampGeo,
    jBoxGeo,
    heatGeo,
    heatMat,
    aoGeo,
    aoMat,
    moteGeo,
    moteMat,
  );

  let animClock = 0;

  const update: WaterSolarGraphicsRig['update'] = (delta, elapsed, ctx) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    if (ctx.isPlaying) animClock += dt;
    const t = animClock;

    // #1. Floating Red Level Indicator Ball synced live to waterReservePct
    const levelFrac = THREE.MathUtils.clamp(ctx.waterReservePct / 100, 0.03, 0.98);
    levelBall.position.y = 0.2 + levelFrac * 0.68;

    // #3. Booster Pump live run vibration & bright green status LED when irrigating
    if (ctx.irrigating && ctx.isPlaying) {
      pumpSkidGroup.position.x = -0.36 + Math.sin(elapsed * 55) * 0.0025;
      pumpSkidGroup.position.y = 0.14 + Math.cos(elapsed * 62) * 0.002;
      pumpLedMat.color.setHex(0x34d399);
    } else {
      pumpSkidGroup.position.set(-0.36, 0.14, 0.34);
      pumpLedMat.color.setHex(0x475569);
    }

    // #6B. Underwater Pond Caustics
    causticUniforms.uTime.value = t;
    causticUniforms.uSunIntensity.value = ctx.isDay && !ctx.isRaining ? THREE.MathUtils.clamp(ctx.solarWm2 / 650, 0.25, 1.0) : 0.05;

    // #6C. Animated Swimming Koi & Golden Minnows
    for (let i = 0; i < koiList.length; i++) {
      const k = koiList[i];
      const a = (t * k.speed + k.phase) * k.dir;
      const nextA = a + 0.08 * k.dir;
      const x = Math.cos(a) * k.rad + Math.sin(a * 2.0) * 0.22;
      const z = Math.sin(a) * k.rad * 0.85;
      const nx = Math.cos(nextA) * k.rad + Math.sin(nextA * 2.0) * 0.22;
      const nz = Math.sin(nextA) * k.rad * 0.85;
      k.grp.position.set(x, 0.068, z);
      k.grp.rotation.y = Math.atan2(nx - x, nz - z);
      k.tail.rotation.y = Math.sin(elapsed * 14 + i * 2) * 0.42;
    }

    // #7. Floating Solar Fountain Aerator Parabolic Water Arcs & Foam Collar
    const aeratorPower = ctx.isDay ? THREE.MathUtils.clamp(ctx.solarWm2 / 420, 0.3, 1.0) : ctx.isRaining ? 0.45 : 0.0;
    const showFountain = aeratorPower > 0.08;
    jetMesh.visible = showFountain;
    foamCollar.visible = showFountain;
    if (showFountain) {
      foamCollarMat.opacity = (0.3 + Math.sin(elapsed * 4.2) * 0.12) * aeratorPower;
      const fcScale = 0.85 + Math.sin(elapsed * 3.1) * 0.12;
      foamCollar.scale.set(fcScale, fcScale, 1);
      for (let i = 0; i < jetCount; i++) {
        const arcIdx = i % 8;
        const ang = (arcIdx / 8) * Math.PI * 2 + Math.sin(t * 0.5) * 0.15;
        const p = (t * 1.45 + Math.floor(i / 8) * 0.33 + arcIdx * 0.09) % 1;
        const rad = p * (0.36 + aeratorPower * 0.18);
        const yArc = 0.16 + Math.sin(p * Math.PI) * (0.28 + aeratorPower * 0.24);
        _dummy.position.set(Math.cos(ang) * rad, yArc, Math.sin(ang) * rad);
        _dummy.rotation.set(0, 0, 0);
        const sc = 0.75 + (1 - Math.abs(p - 0.5) * 2) * 0.45;
        _dummy.scale.setScalar(sc);
        _dummy.updateMatrix();
        jetMesh.setMatrixAt(i, _dummy.matrix);
      }
      jetMesh.instanceMatrix.needsUpdate = true;
    }

    // #9. Hydraulic Sun-Tracking Actuator follows panel tilt angle cleanly
    actPivot.rotation.z = ctx.pvTiltRad * 0.65;
    actRod.position.y = 0.34 - ctx.pvTiltRad * 0.16;

    // #11. Live MPPT Inverter LCD Readout & Animated Solar Energy Flow Pulses
    drawInverterLcd(ctx.solarKw, ctx.solarWm2);
    const hasPower = ctx.solarKw > 0.05;
    for (let i = 0; i < powerPulses.length; i++) {
      const pp = powerPulses[i];
      pp.visible = hasPower;
      if (!hasPower) continue;
      const u = (t * (0.45 + Math.min(1.2, ctx.solarKw * 0.25)) + i / powerPulses.length) % 1;
      pvCableCurve.getPoint(u, pp.position);
      pp.scale.setScalar(0.85 + Math.sin(elapsed * 8 + i) * 0.2);
    }

    // #12. Noon Heat-Convection Shimmer over FPO Roof Solar PV Arrays
    const heatAmt = ctx.isDay && !ctx.isRaining ? THREE.MathUtils.clamp((ctx.solarWm2 - 520) / 420, 0, 1) : 0;
    heatMat.opacity = heatAmt * 0.14;
    for (let i = 0; i < heatShimmers.length; i++) {
      const hs = heatShimmers[i];
      hs.mesh.visible = heatAmt > 0.04;
      if (!hs.mesh.visible) continue;
      const p = (t * 0.65 + hs.phase) % 1;
      hs.mesh.position.set(
        hs.baseX + Math.sin(t * 2.5 + i) * 0.16,
        WH_FLOOR_Y + WH_H + 1.05 + p * 0.65,
        hs.baseZ,
      );
      hs.mesh.rotation.y = Math.sin(t * 1.4 + i) * 0.3;
      hs.mesh.scale.set(0.8 + p * 0.45, 0.7 + Math.sin(p * Math.PI) * 0.5, 1);
    }

    // #16. Sunlit Golden Dust / Pollen Motes drifting gently through Polyhouse Sunbeams
    const showMotes = ctx.isDay && !ctx.isRaining && ctx.solarWm2 > 180 && !ctx.isOpenField;
    motePoints.visible = showMotes;
    if (showMotes) {
      moteMat.opacity = THREE.MathUtils.clamp((ctx.solarWm2 - 180) / 550, 0.15, 0.62);
      const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        attr.setXYZ(
          i,
          s.bx + Math.sin(t * s.speed + s.phase) * 0.28,
          s.by + Math.cos(t * s.speed * 0.7 + s.phase) * 0.18,
          s.bz + Math.sin(t * s.speed * 0.85 + s.phase * 1.3) * 0.26,
        );
      }
      attr.needsUpdate = true;
    }
  };

  return { group, update };
}
