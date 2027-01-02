import * as THREE from 'three';
import { PolyhouseDoorMode } from '../simulation/caretakerSystem';

/**
 * Commercial Polyhouse Dual-Door & Biosecurity Airlock System:
 *  1. Front Biosecurity Double-Door Entrance (z = +polyD, x = -0.66..+0.66):
 *     - Twin outward-swinging glazed aluminum door leaves with astragal weather seal,
 *       stainless push bars, exterior pull handles, hydraulic closer arms, threshold ramp,
 *       exterior canopy hood with BIOSECURITY ENTRY signage, proximity sensor LED beacon,
 *       and interior flexible anti-insect PVC strip curtain that parts as the caretaker walks through.
 *  2. Rear Utility & Maintenance Service Door (z = -polyD, x = -0.55..+0.55):
 *     - Positioned in the clear central bay between twin exhaust fans (x = ±1.65).
 *     - Outward-swinging glazed aluminum service door leaf with closer arm, push bar,
 *       threshold ramp, rain hood, and proximity sensor LED.
 *  3. Gable End-Wall Framing & Polycarbonate Transoms:
 *     - Solidly frames the front & rear walls around the doorways, cooling pads, and exhaust fans
 *       so the polyhouse reads as a sealed controlled-environment structure with real entry doors.
 */

export interface PolyhouseDoorsRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    caretakerPos: THREE.Vector3 | null,
    doorMode: PolyhouseDoorMode,
    isOpenFurrow: boolean,
    extraTriggerPos?: THREE.Vector3 | null,
  ) => { frontOpenFrac: number; rearOpenFrac: number };
}

function createDoorSignTexture(
  text: string,
  subtext: string,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d1b1a';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#1f6f63';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(3, 3, 250, 58);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, 128, 28);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(subtext, 128, 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

export function buildPolyhouseDoors3D(params: {
  polyW: number;
  polyD: number;
  polyH: number;
  glazingMat: THREE.MeshPhysicalMaterial;
  frameMat: THREE.MeshStandardMaterial;
  ridgeMat: THREE.MeshStandardMaterial;
  housingMat: THREE.MeshStandardMaterial;
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): PolyhouseDoorsRig {
  const { polyW, polyD, polyH, glazingMat, frameMat, ridgeMat, housingMat, anisotropy, disposables } = params;
  const group = new THREE.Group();

  const sealMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.12 });
  const pushBarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.88 });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.62, metalness: 0.45 });
  const pvcStripMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9f5f0,
    roughness: 0.18,
    metalness: 0.02,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const frontSensorLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });
  const rearSensorLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });

  // =========================================================================
  // 1. FRONT BIOSECURITY DOUBLE-DOOR AIRLOCK ENTRANCE (z = +polyD, x = ±0.72)
  // =========================================================================
  const frontDoorH = 1.62;
  const frontHalfW = 0.72;
  const leafW = 0.705;

  // Heavy outer aluminum jambs, transom header & kick-plate threshold ramp
  const jambGeo = new THREE.BoxGeometry(0.048, frontDoorH + 0.04, 0.065);
  const headerGeo = new THREE.BoxGeometry(frontHalfW * 2 + 0.09, 0.065, 0.085);
  const rampGeo = new THREE.BoxGeometry(frontHalfW * 2 + 0.06, 0.022, 0.26);

  const frontJambL = new THREE.Mesh(jambGeo, frameMat);
  frontJambL.position.set(-frontHalfW, frontDoorH / 2, polyD);
  const frontJambR = new THREE.Mesh(jambGeo, frameMat);
  frontJambR.position.set(frontHalfW, frontDoorH / 2, polyD);
  const frontHeader = new THREE.Mesh(headerGeo, housingMat);
  frontHeader.position.set(0, frontDoorH + 0.025, polyD);
  const frontRamp = new THREE.Mesh(rampGeo, rampMat);
  frontRamp.position.set(0, 0.011, polyD + 0.04);
  group.add(frontJambL, frontJambR, frontHeader, frontRamp);

  // Exterior biosecurity weather canopy hood + signage + motion sensor housing
  const canopyGeo = new THREE.BoxGeometry(1.56, 0.04, 0.42);
  const canopy = new THREE.Mesh(canopyGeo, housingMat);
  canopy.position.set(0, frontDoorH + 0.14, polyD + 0.2);
  canopy.rotation.x = 0.12;
  const signTex = createDoorSignTexture('BIOSECURITY ENTRY', 'AUTO AIRLOCK · FOOTBATH', anisotropy, disposables);
  const signGeo = new THREE.PlaneGeometry(1.12, 0.22);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0x99f6e4),
    emissiveIntensity: 0.28,
    roughness: 0.52,
    metalness: 0.14,
  });
  const signMesh = new THREE.Mesh(signGeo, signMat);
  signMesh.position.set(0, frontDoorH + 0.24, polyD + 0.055);
  const sensorBoxGeo = new THREE.BoxGeometry(0.18, 0.055, 0.065);
  const sensorLedGeo = new THREE.SphereGeometry(0.018, 10, 8);
  const frontSensorBox = new THREE.Mesh(sensorBoxGeo, sealMat);
  frontSensorBox.position.set(0, frontDoorH + 0.08, polyD + 0.05);
  const frontSensorLed = new THREE.Mesh(sensorLedGeo, frontSensorLedMat);
  frontSensorLed.position.set(0, frontDoorH + 0.08, polyD + 0.085);
  group.add(canopy, signMesh, frontSensorBox, frontSensorLed);

  // Shared leaf geometries for Front Twin Leaves
  const fGlassGeo = new THREE.PlaneGeometry(leafW - 0.04, frontDoorH - 0.22);
  const fKickGeo = new THREE.BoxGeometry(leafW - 0.02, 0.18, 0.024);
  const fStileGeo = new THREE.BoxGeometry(0.032, frontDoorH - 0.02, 0.032);
  const fRailGeo = new THREE.BoxGeometry(leafW, 0.032, 0.032);
  const fPushGeo = new THREE.CylinderGeometry(0.011, 0.011, leafW * 0.68, 8);
  fPushGeo.rotateZ(Math.PI / 2);
  const fHandleGeo = new THREE.BoxGeometry(0.02, 0.14, 0.055);
  const closerArmGeo = new THREE.BoxGeometry(0.24, 0.016, 0.016);

  const buildFrontLeaf = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * frontHalfW, 0, polyD + 0.015);
    const dir = -side; // +1 for left leaf (extends toward +X), -1 for right leaf (extends toward -X)

    const glass = new THREE.Mesh(fGlassGeo, glazingMat);
    glass.position.set(dir * (leafW * 0.5), 0.72, 0);

    const kick = new THREE.Mesh(fKickGeo, ridgeMat);
    kick.position.set(dir * (leafW * 0.5), 0.105, 0);

    const hingeStile = new THREE.Mesh(fStileGeo, ridgeMat);
    hingeStile.position.set(dir * 0.016, frontDoorH * 0.5, 0);

    const meetStile = new THREE.Mesh(fStileGeo, ridgeMat);
    meetStile.position.set(dir * (leafW - 0.016), frontDoorH * 0.5, 0);

    // Rubber weather-seal astragal along center meeting seam
    const sealStrip = new THREE.Mesh(fStileGeo, sealMat);
    sealStrip.scale.set(0.38, 1.0, 1.15);
    sealStrip.position.set(dir * (leafW - 0.002), frontDoorH * 0.5, 0);

    const topRail = new THREE.Mesh(fRailGeo, ridgeMat);
    topRail.position.set(dir * (leafW * 0.5), frontDoorH - 0.02, 0);
    const midRail = new THREE.Mesh(fRailGeo, ridgeMat);
    midRail.position.set(dir * (leafW * 0.5), 0.58, 0);

    // Interior stainless push bar + exterior vertical pull handle
    const pushBar = new THREE.Mesh(fPushGeo, pushBarMat);
    pushBar.position.set(dir * (leafW * 0.5), 0.66, -0.036);
    const extHandle = new THREE.Mesh(fHandleGeo, housingMat);
    extHandle.position.set(dir * (leafW - 0.075), 0.66, 0.032);

    // Top hydraulic door-closer arm
    const closer = new THREE.Mesh(closerArmGeo, sealMat);
    closer.position.set(dir * 0.16, frontDoorH - 0.05, -0.025);
    closer.rotation.y = dir * 0.25;

    pivot.add(glass, kick, hingeStile, meetStile, sealStrip, topRail, midRail, pushBar, extHandle, closer);
    group.add(pivot);
    return pivot;
  };

  const frontLeftLeaf = buildFrontLeaf(-1);
  const frontRightLeaf = buildFrontLeaf(1);

  // Interior Anti-Insect Airlock PVC Strip Curtain (z = polyD - 0.16)
  const curtainBarGeo = new THREE.BoxGeometry(1.32, 0.04, 0.045);
  const curtainBar = new THREE.Mesh(curtainBarGeo, housingMat);
  curtainBar.position.set(0, frontDoorH - 0.02, polyD - 0.16);
  group.add(curtainBar);

  const pvcStripGeo = new THREE.PlaneGeometry(0.195, frontDoorH - 0.08);
  pvcStripGeo.translate(0, -(frontDoorH - 0.08) / 2, 0); // pivot at top bar
  const pvcStrips: Array<{ mesh: THREE.Mesh; baseX: number }> = [];
  const stripCount = 6;
  for (let i = 0; i < stripCount; i++) {
    const sx = -0.52 + (i / (stripCount - 1)) * 1.04;
    const strip = new THREE.Mesh(pvcStripGeo, pvcStripMat);
    strip.position.set(sx, frontDoorH - 0.04, polyD - 0.16);
    group.add(strip);
    pvcStrips.push({ mesh: strip, baseX: sx });
  }

  // Front Gable Glazed Wall Panels flanking the doorway & above cooling pads so front wall is visibly enclosed
  const frontSideGlassGeo = new THREE.PlaneGeometry(polyW - frontHalfW, polyH);
  const frontTopTransomGeo = new THREE.PlaneGeometry(frontHalfW * 2, Math.max(0.16, polyH - frontDoorH));
  const frontSideL = new THREE.Mesh(frontSideGlassGeo, glazingMat);
  frontSideL.position.set(-(frontHalfW + (polyW - frontHalfW) / 2), polyH / 2, polyD - 0.015);
  const frontSideR = new THREE.Mesh(frontSideGlassGeo, glazingMat);
  frontSideR.position.set(frontHalfW + (polyW - frontHalfW) / 2, polyH / 2, polyD - 0.015);
  const frontTransom = new THREE.Mesh(frontTopTransomGeo, glazingMat);
  frontTransom.position.set(0, frontDoorH + (polyH - frontDoorH) / 2, polyD - 0.015);
  group.add(frontSideL, frontSideR, frontTransom);

  // =========================================================================
  // 2. REAR UTILITY & MAINTENANCE SERVICE DOOR (z = -polyD, x = -0.55..+0.55)
  // =========================================================================
  const rearHalfW = 0.55;
  const rearLeafW = rearHalfW * 2 - 0.02;
  const rearHeaderGeo = new THREE.BoxGeometry(rearHalfW * 2 + 0.09, 0.065, 0.085);
  const rearRampGeo = new THREE.BoxGeometry(rearHalfW * 2 + 0.06, 0.022, 0.24);

  const rearJambL = new THREE.Mesh(jambGeo, frameMat);
  rearJambL.position.set(-rearHalfW, frontDoorH / 2, -polyD);
  const rearJambR = new THREE.Mesh(jambGeo, frameMat);
  rearJambR.position.set(rearHalfW, frontDoorH / 2, -polyD);
  const rearHeader = new THREE.Mesh(rearHeaderGeo, housingMat);
  rearHeader.position.set(0, frontDoorH + 0.025, -polyD);
  const rearRamp = new THREE.Mesh(rearRampGeo, rampMat);
  rearRamp.position.set(0, 0.011, -polyD - 0.04);

  const rearHoodGeo = new THREE.BoxGeometry(1.3, 0.036, 0.34);
  const rearHood = new THREE.Mesh(rearHoodGeo, housingMat);
  rearHood.position.set(0, frontDoorH + 0.12, -polyD - 0.16);
  rearHood.rotation.x = -0.12;
  const rearSignTex = createDoorSignTexture('SERVICE ACCESS', 'REAR UTILITY DOOR', anisotropy, disposables);
  const rearSignGeo = new THREE.PlaneGeometry(0.96, 0.2);
  const rearSignMat = new THREE.MeshBasicMaterial({ map: rearSignTex });
  const rearSign = new THREE.Mesh(rearSignGeo, rearSignMat);
  rearSign.rotation.y = Math.PI;
  rearSign.position.set(0, frontDoorH + 0.22, -polyD - 0.055);

  const rearSensorBox = new THREE.Mesh(sensorBoxGeo, sealMat);
  rearSensorBox.position.set(0, frontDoorH + 0.08, -polyD - 0.05);
  const rearSensorLed = new THREE.Mesh(sensorLedGeo, rearSensorLedMat);
  rearSensorLed.position.set(0, frontDoorH + 0.08, -polyD - 0.085);
  group.add(rearJambL, rearJambR, rearHeader, rearRamp, rearHood, rearSign, rearSensorBox, rearSensorLed);

  // Single outward-swinging glazed aluminum utility door hinged at x = -rearHalfW, z = -polyD
  const rearDoorPivot = new THREE.Group();
  rearDoorPivot.position.set(-rearHalfW, 0, -polyD - 0.015);
  const rGlassGeo = new THREE.PlaneGeometry(rearLeafW - 0.05, frontDoorH - 0.24);
  const rKickGeo = new THREE.BoxGeometry(rearLeafW - 0.02, 0.2, 0.024);
  const rRailGeo = new THREE.BoxGeometry(rearLeafW, 0.032, 0.032);
  const rPushGeo = new THREE.CylinderGeometry(0.011, 0.011, rearLeafW * 0.72, 8);
  rPushGeo.rotateZ(Math.PI / 2);

  const rGlass = new THREE.Mesh(rGlassGeo, glazingMat);
  rGlass.position.set(rearLeafW * 0.5, 0.73, 0);
  const rKick = new THREE.Mesh(rKickGeo, ridgeMat);
  rKick.position.set(rearLeafW * 0.5, 0.11, 0);
  const rStileL = new THREE.Mesh(fStileGeo, ridgeMat);
  rStileL.position.set(0.016, frontDoorH * 0.5, 0);
  const rStileR = new THREE.Mesh(fStileGeo, ridgeMat);
  rStileR.position.set(rearLeafW - 0.016, frontDoorH * 0.5, 0);
  const rTopRail = new THREE.Mesh(rRailGeo, ridgeMat);
  rTopRail.position.set(rearLeafW * 0.5, frontDoorH - 0.02, 0);
  const rMidRail = new THREE.Mesh(rRailGeo, ridgeMat);
  rMidRail.position.set(rearLeafW * 0.5, 0.58, 0);
  const rPushBar = new THREE.Mesh(rPushGeo, pushBarMat);
  rPushBar.position.set(rearLeafW * 0.5, 0.66, 0.036);
  const rHandle = new THREE.Mesh(fHandleGeo, housingMat);
  rHandle.position.set(rearLeafW - 0.09, 0.66, -0.032);
  const rCloser = new THREE.Mesh(closerArmGeo, sealMat);
  rCloser.position.set(0.18, frontDoorH - 0.05, 0.025);
  rCloser.rotation.y = -0.25;

  rearDoorPivot.add(rGlass, rKick, rStileL, rStileR, rTopRail, rMidRail, rPushBar, rHandle, rCloser);
  group.add(rearDoorPivot);

  // Rear Gable Glazed Wall Panels flanking the rear service door (around the exhaust fans)
  const rearSideGlassGeo = new THREE.PlaneGeometry(polyW - rearHalfW, polyH);
  const rearTransomGeo = new THREE.PlaneGeometry(rearHalfW * 2, Math.max(0.16, polyH - frontDoorH));
  const rearSideL = new THREE.Mesh(rearSideGlassGeo, glazingMat);
  rearSideL.position.set(-(rearHalfW + (polyW - rearHalfW) / 2), polyH / 2, -polyD + 0.015);
  const rearSideR = new THREE.Mesh(rearSideGlassGeo, glazingMat);
  rearSideR.position.set(rearHalfW + (polyW - rearHalfW) / 2, polyH / 2, -polyD + 0.015);
  const rearTransom = new THREE.Mesh(rearTransomGeo, glazingMat);
  rearTransom.position.set(0, frontDoorH + (polyH - frontDoorH) / 2, -polyD + 0.015);
  group.add(rearSideL, rearSideR, rearTransom);

  disposables.push(
    sealMat,
    pushBarMat,
    rampMat,
    pvcStripMat,
    frontSensorLedMat,
    rearSensorLedMat,
    jambGeo,
    headerGeo,
    rampGeo,
    canopyGeo,
    signGeo,
    signMat,
    sensorBoxGeo,
    sensorLedGeo,
    fGlassGeo,
    fKickGeo,
    fStileGeo,
    fRailGeo,
    fPushGeo,
    fHandleGeo,
    closerArmGeo,
    curtainBarGeo,
    pvcStripGeo,
    frontSideGlassGeo,
    frontTopTransomGeo,
    rearHeaderGeo,
    rearRampGeo,
    rearHoodGeo,
    rearSignGeo,
    rearSignMat,
    rGlassGeo,
    rKickGeo,
    rRailGeo,
    rPushGeo,
    rearSideGlassGeo,
    rearTransomGeo,
  );

  let frontOpenFrac = 0;
  let rearOpenFrac = 0;
  const maxSwingRad = 1.48; // ~85 deg outward swing

  const update = (
    delta: number,
    elapsed: number,
    caretakerPos: THREE.Vector3 | null,
    doorMode: PolyhouseDoorMode,
    isOpenFurrow: boolean,
    extraTriggerPos?: THREE.Vector3 | null,
  ) => {
    group.visible = !isOpenFurrow;
    if (isOpenFurrow) {
      return { frontOpenFrac: 1, rearOpenFrac: 1 };
    }

    const dt = Math.min(0.05, Math.max(0.001, delta));
    const frontDistA = caretakerPos ? Math.hypot(caretakerPos.x, caretakerPos.z - polyD) : 99;
    const frontDistB = extraTriggerPos ? Math.hypot(extraTriggerPos.x, extraTriggerPos.z - polyD) : 99;
    const frontDist = Math.min(frontDistA, frontDistB);

    const rearDistA = caretakerPos ? Math.hypot(caretakerPos.x, caretakerPos.z + polyD) : 99;
    const rearDistB = extraTriggerPos ? Math.hypot(extraTriggerPos.x, extraTriggerPos.z + polyD) : 99;
    const rearDist = Math.min(rearDistA, rearDistB);

    const frontTrigger =
      doorMode === 'open'
        ? 1
        : doorMode === 'closed'
          ? 0
          : frontDist < 1.38
            ? 1
            : 0;
    const rearTrigger =
      doorMode === 'open'
        ? 1
        : doorMode === 'closed'
          ? 0
          : rearDist < 1.32
            ? 1
            : 0;

    frontOpenFrac = THREE.MathUtils.damp(frontOpenFrac, frontTrigger, frontTrigger > frontOpenFrac ? 7.5 : 4.2, dt);
    rearOpenFrac = THREE.MathUtils.damp(rearOpenFrac, rearTrigger, rearTrigger > rearOpenFrac ? 7.5 : 4.2, dt);

    // Front double leaves swing outward (+Z direction)
    frontLeftLeaf.rotation.y = -frontOpenFrac * maxSwingRad;
    frontRightLeaf.rotation.y = frontOpenFrac * maxSwingRad;

    // Rear service door swings outward (-Z direction)
    rearDoorPivot.rotation.y = rearOpenFrac * maxSwingRad;

    // Interior anti-insect PVC strip curtain parts smoothly when caretaker OR walkthrough camera passes near z = polyD - 0.16
    const curtainActor =
      extraTriggerPos &&
      Math.abs(extraTriggerPos.z - (polyD - 0.16)) < 0.52 &&
      Math.abs(extraTriggerPos.x) < 0.72
        ? extraTriggerPos
        : caretakerPos &&
            Math.abs(caretakerPos.z - (polyD - 0.16)) < 0.48 &&
            Math.abs(caretakerPos.x) < 0.72
          ? caretakerPos
          : null;
    for (let i = 0; i < pvcStrips.length; i++) {
      const s = pvcStrips[i];
      let targetRotX = Math.sin(elapsed * 1.3 + i * 0.7) * 0.03;
      let targetRotZ = 0;
      if (curtainActor) {
        const dx = s.baseX - curtainActor.x;
        const prox = THREE.MathUtils.clamp(1 - Math.abs(dx) / 0.46, 0, 1);
        const dzSign = curtainActor.z > polyD - 0.16 ? -1 : 1;
        targetRotX = dzSign * prox * 0.58;
        targetRotZ = (dx >= 0 ? 1 : -1) * prox * 0.24;
      }
      s.mesh.rotation.x = THREE.MathUtils.damp(s.mesh.rotation.x, targetRotX, 9, dt);
      s.mesh.rotation.z = THREE.MathUtils.damp(s.mesh.rotation.z, targetRotZ, 9, dt);
    }

    // Sensor indicator LEDs: Emerald = open/passing, Cyan = auto-sealed, Amber = locked closed
    const setLed = (mat: THREE.MeshStandardMaterial, openFrac: number) => {
      if (doorMode === 'closed') {
        mat.color.setHex(0xf59e0b);
        mat.emissive.setHex(0xf59e0b);
        mat.emissiveIntensity = 0.75 + Math.sin(elapsed * 3.0) * 0.2;
      } else if (openFrac > 0.12) {
        mat.color.setHex(0x34d399);
        mat.emissive.setHex(0x34d399);
        mat.emissiveIntensity = 1.25;
      } else {
        mat.color.setHex(0x38bdf8);
        mat.emissive.setHex(0x38bdf8);
        mat.emissiveIntensity = 0.55;
      }
    };
    setLed(frontSensorLedMat, frontOpenFrac);
    setLed(rearSensorLedMat, rearOpenFrac);

    return { frontOpenFrac, rearOpenFrac };
  };

  return { group, update };
}
