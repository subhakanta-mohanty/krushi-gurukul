import * as THREE from 'three';
import {
  CARETAKER_TASK_MAP,
  CaretakerMode,
  CaretakerTaskDef,
  CaretakerTaskId,
} from '../simulation/caretakerSystem';

/**
 * Articulated 3D Polyhouse Caretaker ("Ramesh") with:
 *  - Composite multi-part body (boots, legs, utility belt, hi-vis vest, arms, head, sun hat)
 *  - Dynamic tool props: digital tablet, pruning shears, mist sprayer wand, wrench, harvest crate
 *  - Smooth doorway-aware navigation (routes cleanly through double-door at x=0, z=2.45)
 *  - Direct WASD / Arrow manual walking support
 *  - Overhead live status sprite & target ground waypoint ring
 */

export interface CaretakerRigUpdateCtx {
  delta: number;
  elapsed: number;
  mode: CaretakerMode;
  activeTaskId: CaretakerTaskId;
  manualMoveX: number; // -1..1 from WASD/Arrows
  manualMoveZ: number; // -1..1 from WASD/Arrows
  isOpenFurrow: boolean;
  isPlaying: boolean;
}

export interface CaretakerRigCallbacks {
  onPhaseChange: (phase: 'idle' | 'walking' | 'working', progress: number) => void;
  onTaskComplete: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
}

export interface CaretakerRig {
  group: THREE.Group;
  getWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  getFacingAngle: () => number;
  forceTask: (taskId: CaretakerTaskId) => void;
  update: (ctx: CaretakerRigUpdateCtx) => void;
}

const DOOR_INNER = new THREE.Vector2(0.0, 1.98);
const DOOR_OUTER = new THREE.Vector2(0.0, 3.05);

function isInsidePoly(x: number, z: number): boolean {
  return Math.abs(x) < 3.15 && z > -2.35 && z < 2.42;
}

export function buildCaretaker3D(params: {
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
  callbacks: CaretakerRigCallbacks;
}): CaretakerRig {
  const { anisotropy, disposables, callbacks } = params;
  const root = new THREE.Group();

  // Character container pivoted at ground level (y = 0)
  const actor = new THREE.Group();
  actor.position.set(0.15, 0, 1.25);
  // Proportioned cleanly to the polyhouse diorama (~1.42 m tall so hat clears trusses & canopy)
  actor.scale.setScalar(0.84);
  root.add(actor);

  // Materials (varied PBR roughness & metalness)
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb97a52, roughness: 0.78, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.88, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.82, metalness: 0.02 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.68, metalness: 0.04 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0x94a3b8,
    emissiveIntensity: 0.14,
    roughness: 0.35,
    metalness: 0.3,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88, metalness: 0.02 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x27201a, roughness: 0.66, metalness: 0.06 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.72, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a44d, roughness: 0.3, metalness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.88 });
  const hatStrawMat = new THREE.MeshStandardMaterial({ color: 0xcbb076, roughness: 0.88, metalness: 0.0 });
  const hatBandMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.72, metalness: 0.05 });
  const tabletBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
  const tabletScreenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.85,
    roughness: 0.18,
  });
  const crateWoodMat = new THREE.MeshStandardMaterial({ color: 0x9a6f3c, roughness: 0.88, metalness: 0.0 });
  const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.04 });
  const sprayMistMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  // Soft ground contact shadow under boots
  const shadowGeo = new THREE.CircleGeometry(0.32, 18);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.008;
  actor.add(shadowDisc);

  // Legs (articulated hip pivots)
  const thighGeo = new THREE.CylinderGeometry(0.075, 0.062, 0.36, 10);
  const shinGeo = new THREE.CylinderGeometry(0.058, 0.048, 0.34, 10);
  const bootGeo = new THREE.BoxGeometry(0.11, 0.09, 0.22);

  const buildLeg = (sideX: number) => {
    const hip = new THREE.Group();
    hip.position.set(sideX, 0.78, 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    const knee = new THREE.Group();
    knee.position.y = -0.36;
    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.position.y = -0.17;
    shin.castShadow = true;
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.36, 0.05);
    boot.castShadow = true;
    knee.add(shin, boot);
    hip.add(thigh, knee);
    actor.add(hip);
    return { hip, knee };
  };
  const leftLeg = buildLeg(-0.11);
  const rightLeg = buildLeg(0.11);

  // Torso (waist → chest + hi-vis safety vest + utility belt + pouch)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.8;
  actor.add(torsoPivot);

  const pelvisGeo = new THREE.BoxGeometry(0.32, 0.14, 0.2);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.castShadow = true;
  const beltGeo = new THREE.BoxGeometry(0.345, 0.052, 0.22);
  const belt = new THREE.Mesh(beltGeo, beltMat);
  belt.position.y = 0.05;
  const buckleGeo = new THREE.BoxGeometry(0.06, 0.058, 0.02);
  const buckle = new THREE.Mesh(buckleGeo, brassMat);
  buckle.position.set(0, 0.05, 0.112);
  const pouchGeo = new THREE.BoxGeometry(0.08, 0.11, 0.06);
  const pouch = new THREE.Mesh(pouchGeo, beltMat);
  pouch.position.set(0.19, 0.02, 0.02);

  const chestGeo = new THREE.BoxGeometry(0.36, 0.44, 0.22);
  const chest = new THREE.Mesh(chestGeo, shirtMat);
  chest.position.y = 0.29;
  chest.castShadow = true;

  // High-vis agricultural safety vest overlay
  const vestGeo = new THREE.BoxGeometry(0.378, 0.34, 0.236);
  const vest = new THREE.Mesh(vestGeo, vestMat);
  vest.position.y = 0.27;
  const bandGeo = new THREE.BoxGeometry(0.388, 0.036, 0.246);
  const bandLow = new THREE.Mesh(bandGeo, stripeMat);
  bandLow.position.y = 0.17;
  const bandHigh = new THREE.Mesh(bandGeo, stripeMat);
  bandHigh.position.y = 0.32;

  torsoPivot.add(pelvis, belt, buckle, pouch, chest, vest, bandLow, bandHigh);

  // Head + Face + Wide-Brimmed Agri Sun Hat
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.56;
  torsoPivot.add(headPivot);

  const neckGeo = new THREE.CylinderGeometry(0.056, 0.064, 0.1, 8);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 0.02;
  const headGeo = new THREE.SphereGeometry(0.135, 16, 14);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.15;
  head.scale.set(0.92, 1.05, 0.96);
  head.castShadow = true;
  const eyeGeo = new THREE.SphereGeometry(0.015, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, hairMat);
  eyeL.position.set(-0.044, 0.16, 0.116);
  const eyeR = new THREE.Mesh(eyeGeo, hairMat);
  eyeR.position.set(0.044, 0.16, 0.116);
  const mustacheGeo = new THREE.BoxGeometry(0.088, 0.02, 0.025);
  const mustache = new THREE.Mesh(mustacheGeo, hairMat);
  mustache.position.set(0, 0.115, 0.12);
  // Wide-brimmed breathable farm sun hat
  const brimGeo = new THREE.CylinderGeometry(0.28, 0.3, 0.02, 22);
  const crownGeo = new THREE.CylinderGeometry(0.115, 0.145, 0.12, 18);
  const hatBandGeo = new THREE.CylinderGeometry(0.146, 0.148, 0.032, 18);
  const brim = new THREE.Mesh(brimGeo, hatStrawMat);
  brim.position.y = 0.245;
  brim.castShadow = true;
  const crown = new THREE.Mesh(crownGeo, hatStrawMat);
  crown.position.y = 0.31;
  crown.castShadow = true;
  const hatBand = new THREE.Mesh(hatBandGeo, hatBandMat);
  hatBand.position.y = 0.268;
  headPivot.add(neck, head, eyeL, eyeR, mustache, brim, crown, hatBand);

  // Arms (articulated shoulder → upper arm → elbow → forearm → hand)
  const upperArmGeo = new THREE.CylinderGeometry(0.056, 0.048, 0.28, 9);
  const foreArmGeo = new THREE.CylinderGeometry(0.044, 0.036, 0.26, 9);
  const handGeo = new THREE.SphereGeometry(0.04, 8, 8);

  const buildArm = (sideX: number) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sideX, 0.45, 0);
    const upper = new THREE.Mesh(upperArmGeo, shirtMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    const fore = new THREE.Mesh(foreArmGeo, skinMat);
    fore.position.y = -0.13;
    fore.castShadow = true;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.27;
    elbow.add(fore, hand);
    shoulder.add(upper, elbow);
    torsoPivot.add(shoulder);
    return { shoulder, elbow, hand };
  };
  const leftArm = buildArm(-0.23);
  const rightArm = buildArm(0.23);

  // --- Dynamic Tool Props ---
  // 1. Digital Telemetry Tablet (left hand)
  const tabletGroup = new THREE.Group();
  const tabBodyGeo = new THREE.BoxGeometry(0.18, 0.24, 0.02);
  const tabScrGeo = new THREE.PlaneGeometry(0.145, 0.2);
  const tabBody = new THREE.Mesh(tabBodyGeo, tabletBodyMat);
  const tabScr = new THREE.Mesh(tabScrGeo, tabletScreenMat);
  tabScr.position.z = 0.012;
  tabletGroup.add(tabBody, tabScr);
  tabletGroup.position.set(0.02, -0.02, 0.09);
  tabletGroup.rotation.x = -0.85;
  leftArm.hand.add(tabletGroup);

  // 2. Pruning Shears (right hand)
  const shearsGroup = new THREE.Group();
  const handleGeo = new THREE.BoxGeometry(0.02, 0.14, 0.02);
  const bladeGeo = new THREE.BoxGeometry(0.012, 0.11, 0.032);
  const shearPivotA = new THREE.Mesh(bladeGeo, steelMat);
  shearPivotA.position.set(0, 0.11, 0);
  const shearPivotB = new THREE.Mesh(bladeGeo, steelMat);
  shearPivotB.position.set(0, 0.11, 0.012);
  const handleA = new THREE.Mesh(handleGeo, tomatoMat);
  handleA.position.set(-0.015, -0.02, 0);
  const handleB = new THREE.Mesh(handleGeo, tomatoMat);
  handleB.position.set(0.015, -0.02, 0);
  shearsGroup.add(handleA, handleB, shearPivotA, shearPivotB);
  shearsGroup.rotation.x = Math.PI / 2;
  rightArm.hand.add(shearsGroup);

  // 3. Brass-Nozzle Sprayer Wand + Mist Puff (right hand)
  const sprayerGroup = new THREE.Group();
  const wandGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6);
  const wand = new THREE.Mesh(wandGeo, brassMat);
  wand.position.set(0, -0.18, 0.12);
  wand.rotation.x = Math.PI / 2 - 0.3;
  const mistGeo = new THREE.SphereGeometry(0.065, 7, 6);
  const sprayMists: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(mistGeo, sprayMistMat);
    m.position.set(0, -0.06, 0.36 + i * 0.14);
    sprayerGroup.add(m);
    sprayMists.push(m);
  }
  sprayerGroup.add(wand);
  rightArm.hand.add(sprayerGroup);

  // 4. Steel Wrench (right hand)
  const wrenchGroup = new THREE.Group();
  const wBarGeo = new THREE.BoxGeometry(0.024, 0.24, 0.016);
  const wHeadGeo = new THREE.TorusGeometry(0.036, 0.012, 6, 8, Math.PI * 1.45);
  const wBar = new THREE.Mesh(wBarGeo, steelMat);
  const wHead = new THREE.Mesh(wHeadGeo, steelMat);
  wHead.position.y = 0.13;
  wrenchGroup.add(wBar, wHead);
  wrenchGroup.rotation.x = Math.PI / 2;
  rightArm.hand.add(wrenchGroup);

  // 5. Harvest Crate with Ripe Tomatoes (held in front of torso)
  const crateGroup = new THREE.Group();
  crateGroup.position.set(0, 0.22, 0.32);
  const crateBoxGeo = new THREE.BoxGeometry(0.42, 0.16, 0.28);
  const crateBox = new THREE.Mesh(crateBoxGeo, crateWoodMat);
  crateGroup.add(crateBox);
  const tomGeo = new THREE.SphereGeometry(0.044, 8, 7);
  for (let i = 0; i < 8; i++) {
    const tm = new THREE.Mesh(tomGeo, tomatoMat);
    tm.position.set(((i % 4) - 1.5) * 0.088, 0.095, (Math.floor(i / 4) - 0.5) * 0.1);
    crateGroup.add(tm);
  }
  torsoPivot.add(crateGroup);

  // --- Floating World Status Sprite (shows caretaker name + live task) ---
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 288;
  badgeCanvas.height = 76;
  const bCtx = badgeCanvas.getContext('2d')!;
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  badgeTex.anisotropy = anisotropy;
  const badgeMat = new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false });
  const badgeSprite = new THREE.Sprite(badgeMat);
  badgeSprite.position.set(0, 1.98, 0);
  badgeSprite.scale.set(1.18, 0.31, 1);
  badgeSprite.renderOrder = 20;
  actor.add(badgeSprite);

  // --- Target Ground Waypoint Ring ---
  const wpGeo = new THREE.RingGeometry(0.18, 0.24, 24);
  const wpMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wpRing = new THREE.Mesh(wpGeo, wpMat);
  wpRing.rotation.x = -Math.PI / 2;
  wpRing.position.y = 0.025;
  wpRing.visible = false;
  root.add(wpRing);

  disposables.push(
    skinMat,
    hairMat,
    shirtMat,
    vestMat,
    stripeMat,
    pantsMat,
    bootMat,
    beltMat,
    brassMat,
    steelMat,
    hatStrawMat,
    hatBandMat,
    tabletBodyMat,
    tabletScreenMat,
    crateWoodMat,
    tomatoMat,
    sprayMistMat,
    shadowGeo,
    shadowMat,
    thighGeo,
    shinGeo,
    bootGeo,
    pelvisGeo,
    beltGeo,
    buckleGeo,
    pouchGeo,
    chestGeo,
    vestGeo,
    bandGeo,
    neckGeo,
    headGeo,
    eyeGeo,
    mustacheGeo,
    brimGeo,
    crownGeo,
    hatBandGeo,
    upperArmGeo,
    foreArmGeo,
    handGeo,
    tabBodyGeo,
    tabScrGeo,
    handleGeo,
    bladeGeo,
    wandGeo,
    mistGeo,
    wBarGeo,
    wHeadGeo,
    crateBoxGeo,
    tomGeo,
    badgeTex,
    badgeMat,
    wpGeo,
    wpMat,
  );

  // Navigation & task state
  let currentTaskId: CaretakerTaskId = 'idle';
  let phase: 'idle' | 'walking' | 'working' = 'idle';
  let workElapsed = 0;
  let lastBadgeKey = '';
  let lastReportedPhase: 'idle' | 'walking' | 'working' = 'idle';
  let lastReportedPct = -1;
  let facingAngle = 0;
  let walkCycle = 0;
  const waypoints: THREE.Vector2[] = [];

  const drawBadge = (task: CaretakerTaskDef | undefined, mode: CaretakerMode, pct: number, ph: string) => {
    const roundedPct = Math.round(pct * 20) * 5;
    const key = `${mode}|${task?.id ?? 'idle'}|${ph}|${roundedPct}`;
    if (key === lastBadgeKey) return;
    lastBadgeKey = key;

    bCtx.clearRect(0, 0, 288, 76);
    bCtx.fillStyle = 'rgba(11, 19, 36, 0.88)';
    bCtx.strokeStyle = mode === 'auto' ? '#34d399' : '#38bdf8';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.roundRect(4, 4, 280, 68, 12);
    bCtx.fill();
    bCtx.stroke();

    bCtx.font = 'bold 16px sans-serif';
    bCtx.fillStyle = mode === 'auto' ? '#34d399' : '#38bdf8';
    bCtx.fillText(`RAMESH · ${mode.toUpperCase()}`, 18, 28);

    bCtx.font = 'bold 17px monospace';
    bCtx.fillStyle = '#f8fafc';
    const statusTxt =
      ph === 'idle'
        ? 'READY (WASD / TASK)'
        : ph === 'walking'
          ? `→ ${task?.shortLabel.toUpperCase() ?? ''}`
          : `${task?.shortLabel.toUpperCase() ?? ''} ${roundedPct}%`;
    bCtx.fillText(statusTxt, 18, 52);

    if (ph === 'working') {
      bCtx.fillStyle = 'rgba(255,255,255,0.16)';
      bCtx.fillRect(18, 59, 252, 6);
      bCtx.fillStyle = '#34d399';
      bCtx.fillRect(18, 59, 252 * THREE.MathUtils.clamp(pct, 0, 1), 6);
    }
    badgeTex.needsUpdate = true;
  };

  const buildRouteTo = (targetX: number, targetZ: number, isOpenFurrow: boolean) => {
    waypoints.length = 0;
    const startInside = isInsidePoly(actor.position.x, actor.position.z);
    const endInside = isInsidePoly(targetX, targetZ);
    if (!isOpenFurrow && startInside !== endInside) {
      if (startInside) {
        waypoints.push(DOOR_INNER.clone(), DOOR_OUTER.clone());
      } else {
        waypoints.push(DOOR_OUTER.clone(), DOOR_INNER.clone());
      }
    }
    waypoints.push(new THREE.Vector2(targetX, targetZ));
  };

  const forceTask = (taskId: CaretakerTaskId) => {
    currentTaskId = taskId;
    workElapsed = 0;
    if (taskId === 'idle') {
      waypoints.length = 0;
      phase = 'idle';
      wpRing.visible = false;
      return;
    }
    const def = CARETAKER_TASK_MAP.get(taskId);
    if (!def) return;
    buildRouteTo(def.x, def.z, false);
    phase = 'walking';
    wpRing.position.set(def.x, 0.025, def.z);
    wpRing.visible = true;
  };

  const hideAllTools = () => {
    tabletGroup.visible = false;
    shearsGroup.visible = false;
    sprayerGroup.visible = false;
    wrenchGroup.visible = false;
    crateGroup.visible = false;
  };
  hideAllTools();

  const update = (ctx: CaretakerRigUpdateCtx) => {
    const dt = Math.min(0.05, Math.max(0.001, ctx.delta));

    // Sync task assignment changes from React / Auto scheduler
    if (ctx.activeTaskId !== currentTaskId) {
      currentTaskId = ctx.activeTaskId;
      workElapsed = 0;
      if (currentTaskId === 'idle') {
        waypoints.length = 0;
        phase = 'idle';
        wpRing.visible = false;
      } else {
        const def = CARETAKER_TASK_MAP.get(currentTaskId);
        if (def) {
          buildRouteTo(def.x, def.z, ctx.isOpenFurrow);
          phase = 'walking';
          wpRing.position.set(def.x, 0.025, def.z);
          wpRing.visible = true;
        }
      }
    }

    const activeDef = currentTaskId !== 'idle' ? CARETAKER_TASK_MAP.get(currentTaskId) : undefined;
    let isMoving = false;
    let workPct = 0;

    // 1. Direct manual WASD / Arrow movement overrides current walking
    const hasManualInput = Math.abs(ctx.manualMoveX) > 0.05 || Math.abs(ctx.manualMoveZ) > 0.05;
    if (hasManualInput && ctx.mode === 'manual') {
      const moveSpeed = 1.9;
      const len = Math.hypot(ctx.manualMoveX, ctx.manualMoveZ) || 1;
      const vx = (ctx.manualMoveX / len) * moveSpeed;
      const vz = (ctx.manualMoveZ / len) * moveSpeed;
      const nextX = THREE.MathUtils.clamp(actor.position.x + vx * dt, -5.2, 5.4);
      const nextZ = THREE.MathUtils.clamp(actor.position.z + vz * dt, -3.2, 4.9);

      // Gentle collision check so manual walk passes through the front doorway cleanly
      const crossingWallZ =
        !ctx.isOpenFurrow &&
        ((actor.position.z < 2.4 && nextZ >= 2.4) || (actor.position.z >= 2.4 && nextZ < 2.4)) &&
        Math.abs(nextX) > 0.65 &&
        Math.abs(nextX) < 3.25;
      actor.position.x = nextX;
      if (!crossingWallZ) actor.position.z = nextZ;

      facingAngle = Math.atan2(vx, vz);
      waypoints.length = 0;
      phase = 'idle';
      wpRing.visible = false;
      isMoving = true;
    } else if (phase === 'walking' && waypoints.length > 0) {
      const target = waypoints[0];
      const dx = target.x - actor.position.x;
      const dz = target.y - actor.position.z;
      const dist = Math.hypot(dx, dz);
      const walkSpeed = ctx.isPlaying ? 1.55 : 0.7;

      if (dist < 0.08) {
        waypoints.shift();
        if (waypoints.length === 0) {
          phase = 'working';
          workElapsed = 0;
          wpRing.visible = false;
        }
      } else {
        const step = Math.min(dist, walkSpeed * dt);
        actor.position.x += (dx / dist) * step;
        actor.position.z += (dz / dist) * step;
        const desiredAngle = Math.atan2(dx, dz);
        let diff = desiredAngle - facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facingAngle += diff * Math.min(1, dt * 8);
        isMoving = true;
      }
    } else if (phase === 'working' && activeDef) {
      let diff = activeDef.faceAngle - facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      facingAngle += diff * Math.min(1, dt * 6);

      if (ctx.isPlaying) {
        workElapsed += dt;
      }
      workPct = THREE.MathUtils.clamp(workElapsed / activeDef.durationSec, 0, 1);
      if (workPct >= 1) {
        const doneId = activeDef.id;
        phase = 'idle';
        workElapsed = 0;
        currentTaskId = 'idle';
        callbacks.onTaskComplete(doneId);
      }
    }

    actor.rotation.y = facingAngle;

    // 2. Waypoint gentle scale ring while walking
    if (wpRing.visible) {
      const pulse = 0.85 + Math.sin(ctx.elapsed * 4.2) * 0.16;
      wpRing.scale.set(pulse, pulse, 1);
    }

    // 3. Articulated body & tool animation kinematics
    hideAllTools();
    if (isMoving) {
      walkCycle += dt * 9.5;
      const swing = Math.sin(walkCycle) * 0.56;
      leftLeg.hip.rotation.x = swing;
      rightLeg.hip.rotation.x = -swing;
      leftLeg.knee.rotation.x = Math.max(0, -swing * 0.65);
      rightLeg.knee.rotation.x = Math.max(0, swing * 0.65);
      leftArm.shoulder.rotation.x = -swing * 0.65;
      rightArm.shoulder.rotation.x = swing * 0.65;
      leftArm.elbow.rotation.x = -0.25;
      rightArm.elbow.rotation.x = -0.25;
      torsoPivot.position.y = 0.8 + Math.abs(Math.sin(walkCycle)) * 0.032;
      torsoPivot.rotation.x = 0.06;
      headPivot.rotation.x = 0;
      headPivot.rotation.y = Math.sin(walkCycle * 0.5) * 0.06;
    } else if (phase === 'working' && activeDef) {
      // Relax legs & lean slightly toward task
      leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, 0, 8, dt);
      rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, 0, 8, dt);
      leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, 0, 8, dt);
      rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, 0, 8, dt);
      torsoPivot.position.y = 0.8 + Math.sin(ctx.elapsed * 2.5) * 0.012;
      torsoPivot.rotation.x = 0.12;
      headPivot.rotation.x = 0.18;
      headPivot.rotation.y = Math.sin(ctx.elapsed * 2.2) * 0.18;

      if (activeDef.tool === 'tablet') {
        tabletGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.82;
        leftArm.elbow.rotation.x = -0.68;
        rightArm.shoulder.rotation.x = -0.78 + Math.sin(ctx.elapsed * 4.5) * 0.09;
        rightArm.elbow.rotation.x = -0.65;
      } else if (activeDef.tool === 'shears') {
        shearsGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.75;
        leftArm.elbow.rotation.x = -0.35;
        rightArm.shoulder.rotation.x = -0.95 + Math.sin(ctx.elapsed * 3.8) * 0.18;
        rightArm.elbow.rotation.x = -0.4;
        const snip = Math.sin(ctx.elapsed * 12) * 0.28;
        shearPivotA.rotation.z = snip;
        shearPivotB.rotation.z = -snip;
      } else if (activeDef.tool === 'sprayer') {
        sprayerGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.5;
        leftArm.elbow.rotation.x = -0.55;
        rightArm.shoulder.rotation.x = -0.88 + Math.sin(ctx.elapsed * 2.8) * 0.22;
        rightArm.elbow.rotation.x = -0.3;
        for (let i = 0; i < sprayMists.length; i++) {
          const p = (ctx.elapsed * 2.4 + i * 0.33) % 1;
          sprayMists[i].position.set(0, -0.05 - p * 0.12, 0.32 + p * 0.42);
          const sc = 0.45 + p * 1.45;
          sprayMists[i].scale.set(sc, sc, sc);
        }
      } else if (activeDef.tool === 'wrench') {
        wrenchGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.4;
        leftArm.elbow.rotation.x = -0.45;
        rightArm.shoulder.rotation.x = -0.9 + Math.sin(ctx.elapsed * 5.2) * 0.25;
        rightArm.elbow.rotation.x = -0.38;
        wrenchGroup.rotation.z = Math.sin(ctx.elapsed * 6.5) * 0.45;
      } else if (activeDef.tool === 'crate') {
        crateGroup.visible = true;
        leftArm.shoulder.rotation.x = -0.92;
        leftArm.elbow.rotation.x = -0.42;
        rightArm.shoulder.rotation.x = -0.92;
        rightArm.elbow.rotation.x = -0.42;
        torsoPivot.position.y = 0.78 + Math.sin(ctx.elapsed * 3.0) * 0.025;
      }
    } else {
      // Calm idle breathing stance
      leftLeg.hip.rotation.x = THREE.MathUtils.damp(leftLeg.hip.rotation.x, 0, 8, dt);
      rightLeg.hip.rotation.x = THREE.MathUtils.damp(rightLeg.hip.rotation.x, 0, 8, dt);
      leftLeg.knee.rotation.x = THREE.MathUtils.damp(leftLeg.knee.rotation.x, 0, 8, dt);
      rightLeg.knee.rotation.x = THREE.MathUtils.damp(rightLeg.knee.rotation.x, 0, 8, dt);
      leftArm.shoulder.rotation.x = THREE.MathUtils.damp(leftArm.shoulder.rotation.x, 0.04, 6, dt);
      rightArm.shoulder.rotation.x = THREE.MathUtils.damp(rightArm.shoulder.rotation.x, -0.04, 6, dt);
      leftArm.elbow.rotation.x = -0.15;
      rightArm.elbow.rotation.x = -0.15;
      torsoPivot.rotation.x = THREE.MathUtils.damp(torsoPivot.rotation.x, 0, 6, dt);
      torsoPivot.position.y = 0.8 + Math.sin(ctx.elapsed * 1.9) * 0.014;
      headPivot.rotation.x = 0;
      headPivot.rotation.y = Math.sin(ctx.elapsed * 0.9) * 0.14;
    }

    drawBadge(activeDef, ctx.mode, workPct, phase);

    const roundedPct = Math.round(workPct * 20) / 20;
    if (phase !== lastReportedPhase || roundedPct !== lastReportedPct) {
      lastReportedPhase = phase;
      lastReportedPct = roundedPct;
      callbacks.onPhaseChange(phase, workPct);
    }
  };

  return {
    group: root,
    getWorldPosition: (out: THREE.Vector3) => out.copy(actor.position),
    getFacingAngle: () => facingAngle,
    forceTask,
    update,
  };
}
