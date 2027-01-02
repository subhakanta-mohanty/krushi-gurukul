import * as THREE from 'three';

/**
 * Polyhouse Architectural, Botanical, Irrigation, Electrical & Optical Microdetailing Rig:
 *  - Upgrade #1: Structural saddle clamps, turnbuckle wind-brace barrels, wiggle-wire film channels & concrete footings
 *  - Upgrade #2: Morning guttation/dew droplets on leaf tips, vine trellis clips, fruit calyx crowns & bed mulch scatter
 *  - Upgrade #3: Curved black micro-spaghetti drip tubes, staked arrow drippers, live falling drips & wet capillary rings
 *  - Upgrade #4: Overhead galvanized EMT electrical conduits, IP65 junction boxes, E-Stop switch & sensor cables
 *  - Upgrade #5: Corrugated cellulose cooling-pad honeycomb relief, stainless return gutters, live wet film & fan louver linkage rods
 *  - Upgrade #9: Numbered aluminum row marker stakes (BED 01-06), valve flow-direction tags & etched 0-90cm soil depth rulers
 *  - Upgrade #10a: Translucent inner roof poly-film condensation beads & sunlit drifting polyhouse aisle dust/pollen motes
 */

export interface PolyhouseMicroDetailsRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    params: {
      isDay: boolean;
      rhPct: number;
      vpdKpa: number;
      irrigating: boolean;
      coolingActive: boolean;
      fanPower: number; // 0..1
      cropGrowthFrac: number; // 0.15..1.0
      isPlaying: boolean;
      isOpenField: boolean;
      modelId?: 'polyhouse-drip' | 'strawberry-cocopeat' | 'hydroponic-nft' | 'open-furrow';
    },
  ) => void;
}

const _dummy = new THREE.Object3D();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _col = new THREE.Color();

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

function createHoneycombNormalAndColorTex(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bctx = b.getContext('2d')!;

  ctx.fillStyle = '#6c4f33';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, w, h);

  // Corrugated diagonal cross-fluted cellulose honeycomb cells
  const step = 10;
  for (let y = -h; y < h * 2; y += step) {
    ctx.strokeStyle = 'rgba(42, 26, 12, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + w * 0.45);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(154, 114, 72, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y + 3);
    ctx.lineTo(w, y - w * 0.35);
    ctx.stroke();

    bctx.strokeStyle = '#e5e5e5';
    bctx.lineWidth = 3;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(w, y + w * 0.45);
    bctx.stroke();

    bctx.strokeStyle = '#181818';
    bctx.lineWidth = 2.5;
    bctx.beginPath();
    bctx.moveTo(0, y + 4);
    bctx.lineTo(w, y - w * 0.35);
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 2);
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 2);
  bumpMap.anisotropy = anisotropy;

  disposables.push(map, bumpMap);
  return { map, bumpMap };
}

function createRowMarkerTexture(
  bedNum: number,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 192, 96);
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 184, 88);

  ctx.fillStyle = '#10b981';
  ctx.fillRect(8, 8, 176, 26);
  ctx.fillStyle = '#052e16';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DRIP ZONE', 96, 27);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(`BED 0${bedNum}`, 96, 72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createDepthRulerTexture(
  maxCm: number,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 512);

  // Subtle etched dark translucent strip along glass edge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
  ctx.fillRect(0, 0, 128, 512);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 126, 510);

  const ticks = 9;
  for (let i = 0; i <= ticks; i++) {
    const y = 18 + (i / ticks) * (512 - 36);
    const cm = Math.round((i / ticks) * maxCm);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(4, y);
    ctx.lineTo(i % 3 === 0 ? 38 : 24, y);
    ctx.stroke();

    ctx.fillStyle = i % 3 === 0 ? '#5eead4' : '#cbd5e1';
    ctx.font = i % 3 === 0 ? 'bold 20px monospace' : '600 15px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${cm}cm`, 118, y + 6);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createFlowTagTexture(
  label: string,
  accentHex: string,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 192, 64);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 186, 58);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 96, 40);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

export function buildPolyhouseMicroDetails(params: {
  polyW: number;
  polyD: number;
  polyH: number;
  polyRidge: number;
  slabW: number;
  slabD: number;
  bedXs: ReadonlyArray<number>;
  plantZs: ReadonlyArray<number>;
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): PolyhouseMicroDetailsRig {
  const { polyW: pw, polyD: pd, polyH: ph, polyRidge: ridge, slabW, slabD, bedXs, plantZs, anisotropy, disposables } = params;
  const group = new THREE.Group();
  const polyOnlyGroup = new THREE.Group();
  group.add(polyOnlyGroup);
  const rand = mulberry32(41907);

  // Shared PBR Hardware Materials
  const galvMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.34,
    metalness: 0.85,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.72,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.9,
    metalness: 0.04,
  });
  const blackPolyMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.55,
    metalness: 0.12,
  });
  const greenClipMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.48,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a34a,
    roughness: 0.3,
    metalness: 0.86,
  });
  const safetyRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.3,
    roughness: 0.35,
    metalness: 0.2,
  });
  const safetyYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.42,
    metalness: 0.12,
  });
  const ip65GreyMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.48,
    metalness: 0.25,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.92,
  });
  disposables.push(
    galvMat,
    darkMetalMat,
    concreteMat,
    blackPolyMat,
    greenClipMat,
    brassMat,
    safetyRedMat,
    safetyYellowMat,
    ip65GreyMat,
    stainlessMat,
  );

  // =========================================================================
  // #1: POLYHOUSE STRUCTURAL HARDWARE, FOOTINGS, TURNBUCKLES & WIGGLE-WIRE
  // =========================================================================
  const zBays = [-pd, -pd * 0.6, -pd * 0.2, pd * 0.2, pd * 0.6, pd];
  const archMidH = ph + (ridge - ph) * 0.56;

  // Concrete footing plinths under all 12 side posts + galvanized gusset clamp plates at truss joints
  const footingGeo = new THREE.BoxGeometry(0.24, 0.055, 0.24);
  const clampGeo = new THREE.BoxGeometry(0.082, 0.064, 0.082);
  const footingMesh = new THREE.InstancedMesh(footingGeo, concreteMat, zBays.length * 2);
  const clampMesh = new THREE.InstancedMesh(clampGeo, darkMetalMat, zBays.length * 5);
  let fIdx = 0;
  let cIdx = 0;

  zBays.forEach((bz) => {
    [-pw, pw].forEach((bx) => {
      _dummy.position.set(bx, 0.008, bz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      footingMesh.setMatrixAt(fIdx++, _dummy.matrix);
    });

    // 5 structural saddle clamp joints per arch (left knee, left mid-arch, ridge apex, right mid-arch, right knee)
    const joints: Array<[number, number]> = [
      [-pw * 0.72, ph],
      [-pw * 0.56, archMidH + 0.015],
      [0, ridge - 0.01],
      [pw * 0.56, archMidH + 0.015],
      [pw * 0.72, ph],
    ];
    joints.forEach(([jx, jy]) => {
      _dummy.position.set(jx, jy, bz);
      _dummy.rotation.set(0, 0, jx === 0 ? 0 : jx < 0 ? -0.35 : 0.35);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      clampMesh.setMatrixAt(cIdx++, _dummy.matrix);
    });
  });
  footingMesh.instanceMatrix.needsUpdate = true;
  clampMesh.instanceMatrix.needsUpdate = true;
  footingMesh.computeBoundingSphere();
  clampMesh.computeBoundingSphere();
  polyOnlyGroup.add(footingMesh, clampMesh);

  // Steel Turnbuckle Tension Barrels mid-span on all 8 diagonal end-bay wind cross-braces
  const turnbuckleGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8);
  const turnbuckleMesh = new THREE.InstancedMesh(turnbuckleGeo, brassMat, 8);
  let tbIdx = 0;
  [-pw, pw].forEach((bx) => {
    const segs: Array<[THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(bx, 0.22, -pd), new THREE.Vector3(bx, ph, -pd * 0.6)],
      [new THREE.Vector3(bx, ph, -pd), new THREE.Vector3(bx, 0.22, -pd * 0.6)],
      [new THREE.Vector3(bx, 0.22, pd * 0.6), new THREE.Vector3(bx, ph, pd)],
      [new THREE.Vector3(bx, ph, pd * 0.6), new THREE.Vector3(bx, 0.22, pd)],
    ];
    segs.forEach(([a, b]) => {
      _vA.copy(a).lerp(b, 0.34);
      _vB.copy(b).sub(a).normalize();
      _dummy.position.copy(_vA);
      _dummy.quaternion.setFromUnitVectors(_up, _vB);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      turnbuckleMesh.setMatrixAt(tbIdx++, _dummy.matrix);
    });
  });
  turnbuckleMesh.instanceMatrix.needsUpdate = true;
  turnbuckleMesh.computeBoundingSphere();
  polyOnlyGroup.add(turnbuckleMesh);

  // Aluminum C-Profile Wiggle-Wire Film Lock Channels along left/right eaves & ridge rail
  const lockChannelGeo = new THREE.BoxGeometry(0.032, 0.024, pd * 2.01);
  [
    [-pw + 0.012, ph + 0.032],
    [pw - 0.012, ph + 0.032],
    [0, ridge + 0.026],
  ].forEach(([lx, ly]) => {
    const ch = new THREE.Mesh(lockChannelGeo, stainlessMat);
    ch.position.set(lx, ly, 0);
    polyOnlyGroup.add(ch);
  });

  // =========================================================================
  // #2: MICRO-BOTANICAL CROP DETAILS (TRELLIS CLIPS, DEW BEADS, MULCH, CALYX)
  // =========================================================================
  const totalPlants = bedXs.length * plantZs.length; // 48 plants

  // 2A. Miniature green vine trellis clips fastening stems to overhead twine (2 per plant = 96)
  const clipGeo = new THREE.TorusGeometry(0.016, 0.0048, 6, 12, Math.PI * 1.65);
  clipGeo.rotateX(Math.PI / 2);
  const trellisClipsMesh = new THREE.InstancedMesh(clipGeo, greenClipMat, totalPlants * 2);
  trellisClipsMesh.frustumCulled = false;
  group.add(trellisClipsMesh);

  // 2B. Glistening Morning Guttation / Dew Water Beads perched on crop leaf margins (3 per plant = 144)
  const dewGeo = new THREE.SphereGeometry(0.011, 7, 6);
  const dewMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.22,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });
  const dewCount = totalPlants * 3;
  const dewMesh = new THREE.InstancedMesh(dewGeo, dewMat, dewCount);
  dewMesh.frustumCulled = false;
  const dewSeeds = Array.from({ length: dewCount }, (_, i) => ({
    plantIdx: Math.floor(i / 3),
    angle: (i % 3) * 2.1 + rand() * 0.7,
    rad: 0.14 + rand() * 0.14,
    hFrac: 0.42 + (i % 3) * 0.22 + rand() * 0.08,
  }));
  group.add(dewMesh);

  // 2C. Fine Organic Straw / Cocopeat Mulch Fibers scattered atop all 6 raised beds
  const mulchFiberGeo = new THREE.BoxGeometry(0.048, 0.004, 0.009);
  const mulchFiberMat = new THREE.MeshStandardMaterial({
    color: 0x9a7448,
    roughness: 0.94,
    metalness: 0.02,
  });
  const mulchCount = bedXs.length * 36;
  const mulchMesh = new THREE.InstancedMesh(mulchFiberGeo, mulchFiberMat, mulchCount);
  let mIdx = 0;
  bedXs.forEach((bx) => {
    for (let k = 0; k < 36; k++) {
      _dummy.position.set(
        bx + (rand() - 0.5) * 0.56,
        0.146 + rand() * 0.006,
        (rand() - 0.5) * 6.9,
      );
      _dummy.rotation.set((rand() - 0.5) * 0.15, rand() * Math.PI, (rand() - 0.5) * 0.15);
      _dummy.scale.set(0.7 + rand() * 0.9, 1, 0.8 + rand() * 0.6);
      _dummy.updateMatrix();
      mulchMesh.setMatrixAt(mIdx, _dummy.matrix);
      _col.setHSL(0.09 + (rand() - 0.5) * 0.03, 0.36, 0.32 + rand() * 0.18);
      mulchMesh.setColorAt(mIdx, _col);
      mIdx++;
    }
  });
  mulchMesh.instanceMatrix.needsUpdate = true;
  if (mulchMesh.instanceColor) mulchMesh.instanceColor.needsUpdate = true;
  mulchMesh.computeBoundingSphere();
  group.add(mulchMesh);

  // =========================================================================
  // #3: PRECISION DRIP-EMITTER HARDWARE (SPAGHETTI TUBES, ARROW DRIPPERS, WET RINGS)
  // =========================================================================
  // Curved black micro-spaghetti feeder tube arching from lateral drip line (offset x+0.14) to plant root stake (x+0.055)
  const spagCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.145, 0.15, 0.0),
    new THREE.Vector3(0.12, 0.225, 0.015),
    new THREE.Vector3(0.068, 0.205, 0.025),
    new THREE.Vector3(0.055, 0.165, 0.025),
  ]);
  const spagGeo = new THREE.TubeGeometry(spagCurve, 10, 0.0038, 5, false);
  const spagMesh = new THREE.InstancedMesh(spagGeo, blackPolyMat, totalPlants);

  // Miniature Staked Arrow Dripper inserted into soil beside each plant
  const stakeGeo = new THREE.ConeGeometry(0.0075, 0.062, 5);
  stakeGeo.rotateX(Math.PI);
  const stakeMesh = new THREE.InstancedMesh(stakeGeo, darkMetalMat, totalPlants);

  // Glistening Wet Capillary Ring around each drip emitter (expands/brightens when irrigating)
  const wetRingGeo = new THREE.RingGeometry(0.015, 0.088, 14);
  wetRingGeo.rotateX(-Math.PI / 2);
  const wetRingMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const wetRingMesh = new THREE.InstancedMesh(wetRingGeo, wetRingMat, totalPlants);

  // Animated Live Micro-Droplets falling from every arrow dripper during active irrigation
  const dripDropGeo = new THREE.SphereGeometry(0.009, 6, 6);
  const dripDropMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dripDropsMesh = new THREE.InstancedMesh(dripDropGeo, dripDropMat, totalPlants);
  dripDropsMesh.frustumCulled = false;

  const plantPositions: Array<{ x: number; z: number; phase: number }> = [];
  let pIdx = 0;
  bedXs.forEach((bx) => {
    plantZs.forEach((pz) => {
      plantPositions.push({ x: bx, z: pz, phase: rand() });
      const flip = bx < 0 ? 1 : -1;
      _dummy.position.set(bx, 0, pz);
      _dummy.rotation.set(0, flip > 0 ? 0 : Math.PI, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      spagMesh.setMatrixAt(pIdx, _dummy.matrix);

      _dummy.position.set(bx + 0.055 * flip, 0.165, pz + 0.025 * flip);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      stakeMesh.setMatrixAt(pIdx, _dummy.matrix);

      _dummy.position.set(bx + 0.055 * flip, 0.149, pz + 0.025 * flip);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      wetRingMesh.setMatrixAt(pIdx, _dummy.matrix);
      pIdx++;
    });
  });
  spagMesh.instanceMatrix.needsUpdate = true;
  stakeMesh.instanceMatrix.needsUpdate = true;
  wetRingMesh.instanceMatrix.needsUpdate = true;
  spagMesh.computeBoundingSphere();
  stakeMesh.computeBoundingSphere();
  wetRingMesh.computeBoundingSphere();
  group.add(spagMesh, stakeMesh, wetRingMesh, dripDropsMesh);

  // =========================================================================
  // #4: ELECTRICAL CONDUITS, IP65 JUNCTION BOXES, E-STOP & SENSOR CABLING
  // =========================================================================
  // Overhead galvanized EMT electrical conduit running along left eave + cross-feed to ridge lights
  const emtLongGeo = new THREE.CylinderGeometry(0.011, 0.011, pd * 1.96, 8);
  emtLongGeo.rotateX(Math.PI / 2);
  const emtLeft = new THREE.Mesh(emtLongGeo, galvMat);
  emtLeft.position.set(-pw + 0.08, ph - 0.09, 0);
  const emtRight = new THREE.Mesh(emtLongGeo, galvMat);
  emtRight.position.set(pw - 0.08, ph - 0.09, 0);
  polyOnlyGroup.add(emtLeft, emtRight);

  // Waterproof IP65 Junction Boxes with live status LEDs at 3 bay intervals along left conduit
  const jboxGeo = new THREE.BoxGeometry(0.11, 0.13, 0.07);
  const ledDotGeo = new THREE.SphereGeometry(0.009, 6, 6);
  const ledGreenMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  [-pd * 0.6, 0, pd * 0.6].forEach((jz) => {
    const jb = new THREE.Mesh(jboxGeo, ip65GreyMat);
    jb.position.set(-pw + 0.09, ph - 0.11, jz);
    const led = new THREE.Mesh(ledDotGeo, ledGreenMat);
    led.position.set(-pw + 0.148, ph - 0.08, jz);
    polyOnlyGroup.add(jb, led);
  });

  // Emergency Stop Switch Box mounted beside front double-door vestibule (x = 0.88, y = 1.18, z = pd - 0.04)
  const eStopBoxGeo = new THREE.BoxGeometry(0.1, 0.12, 0.065);
  const eStopBtnGeo = new THREE.CylinderGeometry(0.024, 0.02, 0.026, 12);
  eStopBtnGeo.rotateX(Math.PI / 2);
  const eStopGroup = new THREE.Group();
  eStopGroup.position.set(0.88, 1.18, pd - 0.05);
  const eBox = new THREE.Mesh(eStopBoxGeo, safetyYellowMat);
  const eBtn = new THREE.Mesh(eStopBtnGeo, safetyRedMat);
  eBtn.position.z = -0.04;
  eStopGroup.add(eBox, eBtn);
  polyOnlyGroup.add(eStopGroup);

  // Vertical Conduit Drop from eave down to E-Stop box + black braided sensor cable routing to fertigation wall
  const dropPipeGeo = new THREE.CylinderGeometry(0.009, 0.009, ph - 1.24, 7);
  const eDrop = new THREE.Mesh(dropPipeGeo, galvMat);
  eDrop.position.set(0.88, 1.18 + (ph - 1.24) * 0.5, pd - 0.05);
  polyOnlyGroup.add(eDrop);

  const sensorCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-pw + 0.09, ph - 0.16, -pd * 0.6),
    new THREE.Vector3(-pw + 0.14, 1.15, -pd * 0.62),
    new THREE.Vector3(-pw + 0.25, 0.68, -pd + 0.72),
    new THREE.Vector3(-pw + 0.42, 0.46, -pd + 0.72),
  ]);
  const sensorCableGeo = new THREE.TubeGeometry(sensorCableCurve, 16, 0.007, 6, false);
  const sensorCableMesh = new THREE.Mesh(sensorCableGeo, blackPolyMat);
  polyOnlyGroup.add(sensorCableMesh);

  // =========================================================================
  // #5: COOLING PAD HONEYCOMB RELIEF, RETURN GUTTER, WET FILM & FAN LINKAGES
  // =========================================================================
  const { map: honeyMap, bumpMap: honeyBump } = createHoneycombNormalAndColorTex(anisotropy, disposables);
  const honeyReliefMat = new THREE.MeshStandardMaterial({
    map: honeyMap,
    bumpMap: honeyBump,
    bumpScale: 0.032,
    roughness: 0.68,
    metalness: 0.06,
  });
  const honeyPanelGeo = new THREE.PlaneGeometry(3.22, 0.94);

  // Wet glistening film overlay planes (brighten & slide down when evaporative cooling runs)
  const wetFilmMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.22,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const wetFilmGeo = new THREE.PlaneGeometry(3.2, 0.9);
  const gutterReturnGeo = new THREE.CylinderGeometry(0.034, 0.034, 3.34, 10, 1, false, 0, Math.PI);
  gutterReturnGeo.rotateZ(Math.PI / 2);
  const drainElbowGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.24, 8);

  const coolingWetFilms: THREE.Mesh[] = [];
  [-2.95, 2.95].forEach((px) => {
    const hOut = new THREE.Mesh(honeyPanelGeo, honeyReliefMat);
    hOut.position.set(px, 0.68, pd + 0.041);
    const hIn = new THREE.Mesh(honeyPanelGeo, honeyReliefMat);
    hIn.rotation.y = Math.PI;
    hIn.position.set(px, 0.68, pd - 0.041);

    const wf = new THREE.Mesh(wetFilmGeo, wetFilmMat);
    wf.position.set(px, 0.68, pd + 0.045);
    coolingWetFilms.push(wf);

    const gutter = new THREE.Mesh(gutterReturnGeo, stainlessMat);
    gutter.position.set(px, 0.145, pd + 0.032);
    gutter.rotation.x = Math.PI;

    const elbow = new THREE.Mesh(drainElbowGeo, stainlessMat);
    elbow.position.set(px + (px < 0 ? -1.62 : 1.62), 0.08, pd + 0.05);

    polyOnlyGroup.add(hOut, hIn, wf, gutter, elbow);
  });

  // Articulated vertical mechanical tie-rods & counterweights linking the 6 gravity louvers on each rear fan
  const linkageRodGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.72, 6);
  const counterWtGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.045, 8);
  const fanLinkageRods: THREE.Group[] = [];
  [-3.7, -1.85, 1.85, 3.7].forEach((fx) => {
    const linkGrp = new THREE.Group();
    linkGrp.position.set(fx + 0.34, 1.18, -pd - 0.095);
    const rod = new THREE.Mesh(linkageRodGeo, stainlessMat);
    const wt = new THREE.Mesh(counterWtGeo, brassMat);
    wt.position.y = -0.35;
    linkGrp.add(rod, wt);
    polyOnlyGroup.add(linkGrp);
    fanLinkageRods.push(linkGrp);
  });

  // =========================================================================
  // #9: ROW MARKER STAKES (BED 01-06), VALVE FLOW TAGS & ETCHED DEPTH RULERS
  // =========================================================================
  const markerStakeGeo = new THREE.CylinderGeometry(0.008, 0.006, 0.42, 6);
  const markerPlateGeo = new THREE.BoxGeometry(0.18, 0.092, 0.008);
  const markerMaterials: THREE.Material[] = [];

  bedXs.forEach((bx, idx) => {
    const tex = createRowMarkerTexture(idx + 1, anisotropy, disposables);
    const faceMat = new THREE.MeshBasicMaterial({ map: tex });
    markerMaterials.push(faceMat);

    const stake = new THREE.Mesh(markerStakeGeo, stainlessMat);
    stake.position.set(bx, 0.21, 3.56);
    const plate = new THREE.Mesh(markerPlateGeo, [
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      darkMetalMat,
      faceMat,
      faceMat,
    ]);
    plate.position.set(bx, 0.42, 3.56);
    plate.rotation.x = -0.22;
    group.add(stake, plate);
  });

  // Valve Flow-Direction & Pressure Badges on the Fertigation Skid Manifold (rear-left corner)
  const flowTagTex1 = createFlowTagTexture('FLOW → 2.0 BAR', '#38bdf8', anisotropy, disposables);
  const flowTagTex2 = createFlowTagTexture('EC/pH DOSING →', '#facc15', anisotropy, disposables);
  const flowTagGeo = new THREE.PlaneGeometry(0.24, 0.08);
  const flowTagMat1 = new THREE.MeshBasicMaterial({ map: flowTagTex1, side: THREE.DoubleSide });
  const flowTagMat2 = new THREE.MeshBasicMaterial({ map: flowTagTex2, side: THREE.DoubleSide });
  const ft1 = new THREE.Mesh(flowTagGeo, flowTagMat1);
  ft1.position.set(-pw + 0.56, 0.62, -pd + 0.48);
  ft1.rotation.y = Math.PI * 0.22;
  const ft2 = new THREE.Mesh(flowTagGeo, flowTagMat2);
  ft2.position.set(-pw + 0.56, 0.62, -pd + 0.94);
  ft2.rotation.y = Math.PI * 0.22;
  polyOnlyGroup.add(ft1, ft2);

  // Precision Etched Centimeter Depth-Scale Rulers along Soil Cutaway Front Glass Edges (0 -> 90 cm)
  const rulerTex = createDepthRulerTexture(90, anisotropy, disposables);
  const rulerGeo = new THREE.PlaneGeometry(0.26, 1.18);
  const rulerMat = new THREE.MeshBasicMaterial({
    map: rulerTex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rulerMeshes: THREE.Mesh[] = [];
  [-slabW * 0.5 + 0.16, slabW * 0.5 - 0.16].forEach((rx) => {
    const rm = new THREE.Mesh(rulerGeo, rulerMat);
    rm.position.set(rx, -0.61, slabD * 0.5 + 0.032);
    rm.renderOrder = 8;
    group.add(rm);
    rulerMeshes.push(rm);
  });

  // =========================================================================
  // #10a: INNER ROOF POLY-FILM CONDENSATION BEADS & AISLE SUNLIT DUST MOTES
  // =========================================================================
  const condBeadGeo = new THREE.SphereGeometry(0.015, 6, 5);
  condBeadGeo.scale(1.15, 0.55, 1.15);
  const condBeadMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const condBeadCount = 140;
  const condBeadMesh = new THREE.InstancedMesh(condBeadGeo, condBeadMat, condBeadCount);
  condBeadMesh.frustumCulled = false;
  condBeadMesh.renderOrder = 6;
  const condSeeds = Array.from({ length: condBeadCount }, () => {
    const t = (rand() - 0.5) * 2; // -1..1 across roof arch width
    const rx = t * (pw * 0.92);
    // Approximate gothic arch profile height y(x)
    const u = Math.abs(t);
    const ry = ridge - (ridge - ph) * Math.pow(u, 1.55) - 0.04;
    const rz = (rand() - 0.5) * (pd * 1.88);
    return { x: rx, y: ry, z: rz, sc: 0.65 + rand() * 0.9, phase: rand() * Math.PI * 2 };
  });
  polyOnlyGroup.add(condBeadMesh);

  // Sunlit Floating Pollen / Dust Motes drifting through central polyhouse aisle
  const moteGeo = new THREE.OctahedronGeometry(0.0085, 0);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const moteCount = 64;
  const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  moteMesh.frustumCulled = false;
  moteMesh.renderOrder = 6;
  const moteSeeds = Array.from({ length: moteCount }, () => ({
    x: (rand() - 0.5) * (pw * 1.6),
    y: 0.45 + rand() * (ph - 0.35),
    z: (rand() - 0.5) * (pd * 1.75),
    speed: 0.14 + rand() * 0.22,
    phase: rand() * Math.PI * 2,
  }));
  polyOnlyGroup.add(moteMesh);

  disposables.push(
    footingGeo,
    clampGeo,
    turnbuckleGeo,
    lockChannelGeo,
    clipGeo,
    dewGeo,
    dewMat,
    mulchFiberGeo,
    mulchFiberMat,
    spagGeo,
    stakeGeo,
    wetRingGeo,
    wetRingMat,
    dripDropGeo,
    dripDropMat,
    emtLongGeo,
    jboxGeo,
    ledDotGeo,
    ledGreenMat,
    eStopBoxGeo,
    eStopBtnGeo,
    dropPipeGeo,
    sensorCableGeo,
    honeyReliefMat,
    honeyPanelGeo,
    wetFilmMat,
    wetFilmGeo,
    gutterReturnGeo,
    drainElbowGeo,
    linkageRodGeo,
    counterWtGeo,
    markerStakeGeo,
    markerPlateGeo,
    ...markerMaterials,
    flowTagGeo,
    flowTagMat1,
    flowTagMat2,
    rulerGeo,
    rulerMat,
    condBeadGeo,
    condBeadMat,
    moteGeo,
    moteMat,
  );

  let animClock = 0;

  const update: PolyhouseMicroDetailsRig['update'] = (delta, elapsed, ctx) => {
    const { isDay, rhPct, vpdKpa, irrigating, coolingActive, fanPower, cropGrowthFrac, isPlaying, isOpenField } = ctx;
    if (isPlaying) animClock += delta;
    const t = animClock;

    const modelId = ctx.modelId ?? 'polyhouse-drip';
    const isStrawberry = modelId === 'strawberry-cocopeat';
    const isNft = modelId === 'hydroponic-nft';
    const isSoilless = isStrawberry || isNft;

    polyOnlyGroup.visible = !isOpenField;

    // Hide soil-bed mulch scatter, floor spaghetti dripper hardware, and subsurface depth rulers in soilless modes
    mulchMesh.visible = !isSoilless;
    spagMesh.visible = !isSoilless;
    stakeMesh.visible = !isSoilless;
    wetRingMesh.visible = !isSoilless;
    for (let i = 0; i < rulerMeshes.length; i++) {
      rulerMeshes[i].visible = !isSoilless;
    }

    // 1. Sync vine trellis clips (tomato-only) & morning guttation dew beads to live crop height & humidity
    const plantHeight = 0.26 + cropGrowthFrac * 1.08;
    trellisClipsMesh.visible = !isOpenField && modelId === 'polyhouse-drip';
    if (trellisClipsMesh.visible) {
      for (let i = 0; i < plantPositions.length; i++) {
        const pp = plantPositions[i];
        for (let c = 0; c < 2; c++) {
          const clipY = 0.16 + plantHeight * (c === 0 ? 0.36 : 0.72);
          _dummy.position.set(pp.x, clipY, pp.z);
          _dummy.rotation.set(0, c * 1.5 + i * 0.4, 0);
          _dummy.scale.setScalar(cropGrowthFrac > 0.22 ? 1.0 : 0.01);
          _dummy.updateMatrix();
          trellisClipsMesh.setMatrixAt(i * 2 + c, _dummy.matrix);
        }
      }
      trellisClipsMesh.instanceMatrix.needsUpdate = true;
    }

    // Morning/high-RH guttation dew visibility (strongest when RH > 66% or VPD < 0.85 kPa)
    const dewFactor = THREE.MathUtils.clamp((rhPct - 56) / 34 + (0.95 - vpdKpa) * 0.45, 0, 1);
    dewMesh.visible = dewFactor > 0.08 && cropGrowthFrac > 0.25;
    if (dewMesh.visible) {
      dewMat.opacity = 0.25 + dewFactor * 0.68;
      for (let i = 0; i < dewSeeds.length; i++) {
        const ds = dewSeeds[i];
        const pp = plantPositions[ds.plantIdx];
        const r =
          (isStrawberry ? ds.rad * 0.62 : isNft ? ds.rad * 0.55 : ds.rad) *
          (0.55 + cropGrowthFrac * 0.65);
        const y = isStrawberry
          ? 0.99 + ds.hFrac * 0.2
          : isNft
            ? 0.19 + ds.hFrac * 0.16
            : 0.15 + plantHeight * ds.hFrac;
        const bob = Math.sin(elapsed * 2.2 + i) * 0.005;
        _dummy.position.set(pp.x + Math.cos(ds.angle) * r, y + bob, pp.z + Math.sin(ds.angle) * r);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar((0.55 + dewFactor * 0.65) * (0.85 + 0.15 * Math.sin(elapsed * 3.1 + i)));
        _dummy.updateMatrix();
        dewMesh.setMatrixAt(i, _dummy.matrix);
      }
      dewMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Drip-emitter wet rings & falling droplets during active irrigation (floor beds only)
    wetRingMat.opacity = irrigating ? 0.62 : 0.22;
    dripDropsMesh.visible = !isSoilless && irrigating;
    if (dripDropsMesh.visible) {
      for (let i = 0; i < plantPositions.length; i++) {
        const pp = plantPositions[i];
        const flip = pp.x < 0 ? 1 : -1;
        const p = (t * 1.45 + pp.phase) % 1;
        _dummy.position.set(
          pp.x + 0.055 * flip,
          THREE.MathUtils.lerp(0.185, 0.145, p),
          pp.z + 0.025 * flip,
        );
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(Math.sin(p * Math.PI) * 1.25);
        _dummy.updateMatrix();
        dripDropsMesh.setMatrixAt(i, _dummy.matrix);
      }
      dripDropsMesh.instanceMatrix.needsUpdate = true;
    }

    if (isOpenField) return;

    // 3. Evaporative cooling pad wet sheen & rear fan louver mechanical tie-rod displacement
    wetFilmMat.opacity = coolingActive ? 0.22 + 0.08 * Math.sin(t * 5.2) : 0.0;
    for (let i = 0; i < coolingWetFilms.length; i++) {
      coolingWetFilms[i].visible = coolingActive;
    }
    const rodLift = fanPower * 0.065;
    for (let i = 0; i < fanLinkageRods.length; i++) {
      fanLinkageRods[i].position.y = THREE.MathUtils.lerp(
        fanLinkageRods[i].position.y,
        1.18 + rodLift,
        0.12,
      );
      fanLinkageRods[i].position.z = THREE.MathUtils.lerp(
        fanLinkageRods[i].position.z,
        -pd - 0.095 - fanPower * 0.045,
        0.12,
      );
    }

    // 4. Inner polyhouse roof condensation beads (condense at high RH / cool low-VPD morning, evaporate midday)
    const condFactor = THREE.MathUtils.clamp((rhPct - 62) / 30 - Math.max(0, vpdKpa - 1.1) * 0.45, 0, 1);
    condBeadMesh.visible = condFactor > 0.06;
    if (condBeadMesh.visible) {
      condBeadMat.opacity = 0.16 + condFactor * 0.56;
      for (let i = 0; i < condSeeds.length; i++) {
        const cs = condSeeds[i];
        _dummy.position.set(cs.x, cs.y, cs.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(cs.sc * (0.4 + condFactor * 0.75));
        _dummy.updateMatrix();
        condBeadMesh.setMatrixAt(i, _dummy.matrix);
      }
      condBeadMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Sunlit floating micro-pollen / dust motes inside polyhouse aisle
    moteMesh.visible = isDay;
    if (isDay) {
      moteMat.opacity = 0.24 + 0.18 * Math.sin(elapsed * 0.8);
      for (let i = 0; i < moteSeeds.length; i++) {
        const ms = moteSeeds[i];
        _dummy.position.set(
          ms.x + Math.sin(t * ms.speed + ms.phase) * 0.28,
          ms.y + Math.cos(t * ms.speed * 0.8 + ms.phase) * 0.16,
          ms.z + Math.sin(t * ms.speed * 0.6 + ms.phase * 1.3) * 0.34,
        );
        _dummy.rotation.set(t + i, t * 0.7, 0);
        _dummy.scale.setScalar(0.65 + 0.45 * Math.sin(t * 2.1 + ms.phase));
        _dummy.updateMatrix();
        moteMesh.setMatrixAt(i, _dummy.matrix);
      }
      moteMesh.instanceMatrix.needsUpdate = true;
    }
  };

  return { group, update };
}
