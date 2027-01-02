import * as THREE from 'three';
import {
  FARM_ROAD_CONTROL_POINTS,
  ROAD_VALLEY_Y,
  WH_BAY2_LOCAL_X,
  WH_COLD_DOOR_LOCAL_X,
  WH_COLD_DOOR_WORLD_X,
  WH_COLD_DOOR_WORLD_Z,
  WH_D,
  WH_FLOOR_Y,
  WH_RAMP_FOOT_WORLD_Z,
} from './farmRoadPath';
import { WAREHOUSE_POS } from './packhouseWarehouse3D';

/**
 * Paved Road, Farm Utility Corner, Weather Realism & FPO Cold-Room Logistics Micro-Details (Upgrades #9–#15):
 *  #9:  Reflective Cat-Eye Road Studs, Ramp/Cold-Room Zebra Crosswalks & Directional Farm Signpost
 *  #10: Covered Farm Utility Corner (Stacked Harvest Crates, Coiled Drip Hose Reel, Watering Cans & Cocopeat/NPK Pallet)
 *  #11: Dynamic Rain Puddles, Gutter Downspout Splash Rings & Wet Asphalt Sheen Glaze
 *  #12: FPO Cold-Room Door Flashing Amber Safety Strobe & Rolling Cold-Vapor Threshold Spill
 *  #13: Parting Translucent Icy-Blue PVC Thermal Strip Curtains Inside the Cold-Room Doorway
 *  #14: Digital Floor Pallet Weighbridge Scale (Live LED Weight) & FPO Crate Barcode/Grading Desk
 *  #15: Docked Reefer Truck Marker LEDs, Inflatable Rubber Dock-Shelter Cushion & Cooling Exhaust Shimmer
 */

export interface RoadAndFpoMicroRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    ctx: {
      isDay: boolean;
      isRaining: boolean;
      isPlaying: boolean;
      storedKg: number;
      actorPos?: THREE.Vector3 | null;
      walkCamPos?: THREE.Vector3 | null;
      coldDoorOpenFrac?: number;
    },
  ) => void;
}

const _dummy = new THREE.Object3D();
const GROUND_Y = -1.24;

function createSignBladeTexture(
  text: string,
  subText: string,
  bgHex: string,
  fgHex: string,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fgHex;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, 58);
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#fde68a';
  ctx.fillText(subText, 256, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createSackLabelTexture(
  title: string,
  accentHex: string,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e7e0d0';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 20, 256, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 46);
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('25 KG · AGRI GRADE', 128, 92);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

export function buildRoadAndFpoMicroDetails(params: {
  polyW: number;
  polyD: number;
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): RoadAndFpoMicroRig {
  const { polyW, polyD, anisotropy, disposables } = params;
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.34,
    metalness: 0.84,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.65,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8b6238,
    roughness: 0.88,
    metalness: 0.02,
  });
  const tealCrateMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.52,
    metalness: 0.06,
  });
  const amberCrateMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.52,
    metalness: 0.06,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.9,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44d,
    roughness: 0.32,
    metalness: 0.85,
  });

  // =========================================================================
  // #9: REFLECTIVE CAT-EYE ROAD STUDS, ZEBRA CROSSWALKS & DIRECTIONAL SIGNPOST
  // =========================================================================
  const curvePts = FARM_ROAD_CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, ROAD_VALLEY_Y, z));
  const roadCurve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.45);

  // 9A. 24 Instanced Reflective Cat-Eye Studs embedded along paved road centerline
  const studBaseGeo = new THREE.BoxGeometry(0.14, 0.022, 0.14);
  const studLensGeo = new THREE.BoxGeometry(0.1, 0.016, 0.045);
  const studLensMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.2,
  });
  const studCount = 32;
  const studBaseMesh = new THREE.InstancedMesh(studBaseGeo, steelMat, studCount);
  const studLensMesh = new THREE.InstancedMesh(studLensGeo, studLensMat, studCount);
  for (let i = 0; i < studCount; i++) {
    const u = 0.03 + (i / (studCount - 1)) * 0.94;
    const pt = roadCurve.getPoint(u);
    const tan = roadCurve.getTangent(u);
    const yaw = Math.atan2(tan.x, tan.z);
    _dummy.position.set(pt.x, ROAD_VALLEY_Y + 0.018, pt.z);
    _dummy.rotation.set(0, yaw, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    studBaseMesh.setMatrixAt(i, _dummy.matrix);
    _dummy.position.set(pt.x, ROAD_VALLEY_Y + 0.026, pt.z);
    _dummy.updateMatrix();
    studLensMesh.setMatrixAt(i, _dummy.matrix);
  }
  studBaseMesh.instanceMatrix.needsUpdate = true;
  studLensMesh.instanceMatrix.needsUpdate = true;
  group.add(studBaseMesh, studLensMesh);

  // 9B. Painted Safety Zebra Crosswalk Stripes at Polyhouse Ramp Foot & FPO Cold-Room Threshold
  const zebraGeo = new THREE.PlaneGeometry(0.26, 0.92);
  zebraGeo.rotateX(-Math.PI / 2);
  const zebraMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const zebraCount = 12; // 5 at polyhouse ramp foot + 7 at FPO forecourt threshold
  const zebraMesh = new THREE.InstancedMesh(zebraGeo, zebraMat, zebraCount);
  let zIdx = 0;
  for (let i = 0; i < 5; i++) {
    _dummy.position.set(-0.92 + i * 0.46, ROAD_VALLEY_Y + 0.02, 9.15);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    zebraMesh.setMatrixAt(zIdx++, _dummy.matrix);
  }
  for (let i = 0; i < 7; i++) {
    _dummy.position.set(
      WH_COLD_DOOR_WORLD_X - 1.38 + i * 0.46,
      ROAD_VALLEY_Y + 0.022,
      WH_RAMP_FOOT_WORLD_Z + 0.45,
    );
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    zebraMesh.setMatrixAt(zIdx++, _dummy.matrix);
  }
  zebraMesh.instanceMatrix.needsUpdate = true;
  group.add(zebraMesh);

  // 9C. Directional Farm Signpost beside the first curved bend (-3.55, -1.24, 10.25)
  const signPostGroup = new THREE.Group();
  signPostGroup.position.set(-3.55, GROUND_Y, 10.25);
  const poleGeo = new THREE.CylinderGeometry(0.036, 0.042, 2.35, 10);
  const pole = new THREE.Mesh(poleGeo, steelMat);
  pole.position.y = 1.175;
  pole.castShadow = true;
  const fpoBladeTex = createSignBladeTexture(
    '← FPO COLD STORAGE',
    '68m · 650 MT COMPLEX',
    '#0f766e',
    '#f8fafc',
    anisotropy,
    disposables,
  );
  const polyBladeTex = createSignBladeTexture(
    'POLYHOUSE BLOCK A →',
    'BIOSECURITY DOUBLE DOOR',
    '#1e3a5f',
    '#f8fafc',
    anisotropy,
    disposables,
  );
  const bladeGeo = new THREE.BoxGeometry(1.18, 0.28, 0.035);
  const fpoBladeMat = new THREE.MeshStandardMaterial({ map: fpoBladeTex, roughness: 0.42 });
  const polyBladeMat = new THREE.MeshStandardMaterial({ map: polyBladeTex, roughness: 0.42 });
  const fpoBlade = new THREE.Mesh(bladeGeo, [
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    fpoBladeMat,
    fpoBladeMat,
  ]);
  fpoBlade.position.set(-0.34, 2.08, 0);
  fpoBlade.rotation.y = 0.28;
  fpoBlade.castShadow = true;
  const polyBlade = new THREE.Mesh(bladeGeo, [
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    polyBladeMat,
    polyBladeMat,
  ]);
  polyBlade.position.set(0.32, 1.74, 0);
  polyBlade.rotation.y = -0.35;
  polyBlade.castShadow = true;
  signPostGroup.add(pole, fpoBlade, polyBlade);
  group.add(signPostGroup);

  // =========================================================================
  // #10: FARM UTILITY CORNER (STACKED CRATES, HOSE REEL, CANS & FERTIGATION PALLET)
  // =========================================================================
  const utilGroup = new THREE.Group();
  utilGroup.position.set(6.95, GROUND_Y, 3.65);
  utilGroup.rotation.y = -0.22;

  // Timber & steel open farm supply rack
  const rackPostGeo = new THREE.BoxGeometry(0.06, 1.68, 0.06);
  const rackShelfGeo = new THREE.BoxGeometry(1.85, 0.045, 0.72);
  const rackRoofGeo = new THREE.BoxGeometry(2.05, 0.04, 0.96);
  for (const [rx, rz] of [
    [-0.88, -0.32],
    [0.88, -0.32],
    [-0.88, 0.32],
    [0.88, 0.32],
  ]) {
    const p = new THREE.Mesh(rackPostGeo, woodMat);
    p.position.set(rx, 0.84, rz);
    p.castShadow = true;
    utilGroup.add(p);
  }
  const shelfLow = new THREE.Mesh(rackShelfGeo, woodMat);
  shelfLow.position.set(0, 0.56, 0);
  const shelfHigh = new THREE.Mesh(rackShelfGeo, woodMat);
  shelfHigh.position.set(0, 1.12, 0);
  const rackRoof = new THREE.Mesh(rackRoofGeo, tealCrateMat);
  rackRoof.position.set(0, 1.72, 0);
  rackRoof.rotation.x = 0.14;
  rackRoof.castShadow = true;
  utilGroup.add(shelfLow, shelfHigh, rackRoof);

  // Stacked empty ventilated harvest crates (teal & amber)
  const crateGeo = new THREE.BoxGeometry(0.46, 0.24, 0.34);
  const cratePlacements: Array<[number, number, number, boolean]> = [
    [-0.55, 0.12, 0.0, true],
    [-0.55, 0.36, 0.02, false],
    [-0.04, 0.12, -0.02, false],
    [-0.55, 0.7, 0.0, true],
    [-0.06, 0.7, 0.0, true],
  ];
  for (const [cx, cy, cz, isTeal] of cratePlacements) {
    const c = new THREE.Mesh(crateGeo, isTeal ? tealCrateMat : amberCrateMat);
    c.position.set(cx, cy, cz);
    c.castShadow = true;
    utilGroup.add(c);
  }

  // Coiled spare drip-lateral hose reel mounted on right side of rack
  const reelDrumGeo = new THREE.TorusGeometry(0.22, 0.042, 8, 18);
  const hoseReel = new THREE.Mesh(reelDrumGeo, rubberMat);
  hoseReel.rotation.y = Math.PI / 2;
  hoseReel.position.set(0.95, 1.02, 0);
  const reelHubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.14, 10);
  reelHubGeo.rotateZ(Math.PI / 2);
  const reelHub = new THREE.Mesh(reelHubGeo, steelMat);
  reelHub.position.set(0.92, 1.02, 0);
  utilGroup.add(hoseReel, reelHub);

  // 2 Brass/Galvanized Watering Cans on upper shelf
  const canBodyGeo = new THREE.CylinderGeometry(0.095, 0.105, 0.22, 10);
  const canSpoutGeo = new THREE.CylinderGeometry(0.012, 0.022, 0.22, 7);
  for (let i = 0; i < 2; i++) {
    const cx = 0.32 + i * 0.34;
    const can = new THREE.Mesh(canBodyGeo, i === 0 ? brassMat : steelMat);
    can.position.set(cx, 1.25, 0);
    const spout = new THREE.Mesh(canSpoutGeo, i === 0 ? brassMat : steelMat);
    spout.position.set(cx + 0.12, 1.28, 0);
    spout.rotation.z = -0.82;
    utilGroup.add(can, spout);
  }

  // Wooden mini-pallet beside rack holding Cocopeat & NPK 19-19-19 sacks
  const palGeo = new THREE.BoxGeometry(0.96, 0.1, 0.78);
  const pal = new THREE.Mesh(palGeo, woodMat);
  pal.position.set(1.62, 0.05, 0.08);
  utilGroup.add(pal);
  const cocoTex = createSackLabelTexture('COCOPEAT', '#0f766e', anisotropy, disposables);
  const npkTex = createSackLabelTexture('NPK 19-19-19', '#b45309', anisotropy, disposables);
  const sackGeo = new THREE.BoxGeometry(0.42, 0.16, 0.64);
  const cocoMat = new THREE.MeshStandardMaterial({ map: cocoTex, roughness: 0.88 });
  const npkMat = new THREE.MeshStandardMaterial({ map: npkTex, roughness: 0.88 });
  for (let row = 0; row < 3; row++) {
    const sL = new THREE.Mesh(sackGeo, row % 2 === 0 ? cocoMat : npkMat);
    sL.position.set(1.39, 0.18 + row * 0.155, 0.08);
    sL.rotation.y = (row - 1) * 0.06;
    sL.castShadow = true;
    const sR = new THREE.Mesh(sackGeo, row % 2 === 0 ? npkMat : cocoMat);
    sR.position.set(1.85, 0.18 + row * 0.155, 0.08);
    sR.rotation.y = (1 - row) * 0.05;
    sR.castShadow = true;
    utilGroup.add(sL, sR);
  }
  group.add(utilGroup);

  // =========================================================================
  // #11: DYNAMIC RAIN PUDDLES, GUTTER DOWNSPOUT SPLASH RINGS & WET ASPHALT GLAZE
  // =========================================================================
  const puddleGeo = new THREE.CircleGeometry(0.62, 18);
  puddleGeo.rotateX(-Math.PI / 2);
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.04,
    metalness: 0.72,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const puddleCoords: Array<[number, number, number]> = [
    ...[0.06, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9].map((u, idx): [number, number, number] => {
      const pt = roadCurve.getPoint(u);
      return [pt.x + (idx % 2 === 0 ? 0.35 : -0.35), pt.z, 0.9 + (idx % 3) * 0.14];
    }),
    [4.4, 6.2, 1.2],
    [-5.8, 6.4, 0.95],
    [7.2, 6.8, 1.1],
  ];
  const puddleMeshes: THREE.Mesh[] = [];
  for (const [px, pz, sc] of puddleCoords) {
    const p = new THREE.Mesh(puddleGeo, puddleMat);
    p.position.set(px, ROAD_VALLEY_Y + 0.018, pz);
    p.scale.set(sc, 1, sc * 0.78);
    p.visible = false;
    group.add(p);
    puddleMeshes.push(p);
  }

  // Concentric rain splash-bead rings right under polyhouse gutter downspouts
  const splashGeo = new THREE.RingGeometry(0.08, 0.13, 16);
  splashGeo.rotateX(-Math.PI / 2);
  const splashMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const spoutAnchors: Array<[number, number]> = [
    [-polyW - 0.15, polyD + 0.15],
    [polyW + 0.15, polyD + 0.15],
    [-polyW - 0.15, -polyD - 0.15],
    [polyW + 0.15, -polyD - 0.15],
  ];
  const splashCount = spoutAnchors.length * 2;
  const splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  splashMesh.visible = false;
  group.add(splashMesh);

  // =========================================================================
  // #12–#15: FPO PACKHOUSE, COLD-ROOM DOOR, WEIGHBRIDGE & DOCKED REEFER TRUCK
  // =========================================================================
  const whGroup = new THREE.Group();
  whGroup.position.copy(WAREHOUSE_POS);
  const WH_FRONT_Z = WH_D / 2;

  // --- #12: Cold-Room Door Amber Flashing Safety Strobe & Rolling Cold Vapor Spill ---
  const strobeBaseGeo = new THREE.CylinderGeometry(0.07, 0.085, 0.06, 10);
  const strobeDomeGeo = new THREE.SphereGeometry(0.068, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const strobeDomeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });
  const strobeBase = new THREE.Mesh(strobeBaseGeo, darkMetalMat);
  strobeBase.position.set(WH_COLD_DOOR_LOCAL_X, WH_FLOOR_Y + 3.36, WH_FRONT_Z + 0.18);
  const strobeDome = new THREE.Mesh(strobeDomeGeo, strobeDomeMat);
  strobeDome.position.set(WH_COLD_DOOR_LOCAL_X, WH_FLOOR_Y + 3.41, WH_FRONT_Z + 0.18);
  const strobeHaloGeo = new THREE.SphereGeometry(0.24, 10, 8);
  const strobeHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const strobeHalo = new THREE.Mesh(strobeHaloGeo, strobeHaloMat);
  strobeHalo.position.set(WH_COLD_DOOR_LOCAL_X, WH_FLOOR_Y + 3.42, WH_FRONT_Z + 0.2);
  whGroup.add(strobeBase, strobeDome, strobeHalo);

  // Rolling cold condensation vapor puffs spilling out across the concrete threshold when door opens
  const vaporGeo = new THREE.SphereGeometry(0.22, 8, 6);
  const vaporMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const vaporCount = 12;
  const vaporMesh = new THREE.InstancedMesh(vaporGeo, vaporMat, vaporCount);
  vaporMesh.frustumCulled = false;
  whGroup.add(vaporMesh);

  // --- #13: Parting Translucent Icy-Blue PVC Thermal Strip Curtains inside Cold-Room Door ---
  const stripCount = 10;
  const stripW = 0.27;
  const stripH = 2.94;
  const stripGeo = new THREE.PlaneGeometry(stripW, stripH);
  stripGeo.translate(0, -stripH * 0.5, 0); // Pivot cleanly from top lintel header
  const stripMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.14,
    metalness: 0.04,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const stripHeaderGeo = new THREE.BoxGeometry(2.86, 0.07, 0.08);
  const stripHeader = new THREE.Mesh(stripHeaderGeo, steelMat);
  stripHeader.position.set(WH_COLD_DOOR_LOCAL_X, WH_FLOOR_Y + 3.24, WH_FRONT_Z - 0.14);
  whGroup.add(stripHeader);

  const pvcStrips: Array<{ mesh: THREE.Mesh; worldX: number; basePhase: number }> = [];
  for (let i = 0; i < stripCount; i++) {
    const localX = WH_COLD_DOOR_LOCAL_X - 1.28 + (i / (stripCount - 1)) * 2.56;
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(localX, WH_FLOOR_Y + 3.22, WH_FRONT_Z - 0.14);
    whGroup.add(strip);
    pvcStrips.push({
      mesh: strip,
      worldX: WAREHOUSE_POS.x + localX,
      basePhase: i * 0.65,
    });
  }

  // --- #14: Digital Intake Floor Weighbridge Scale & FPO Crate Grading Desk ---
  // Positioned neatly inside cold-room front-right intake zone — clear of racks and central aisle
  const scaleGroup = new THREE.Group();
  scaleGroup.position.set(-2.5, WH_FLOOR_Y, 7.8);
  const scalePlatGeo = new THREE.BoxGeometry(0.86, 0.065, 0.86);
  const scalePlat = new THREE.Mesh(scalePlatGeo, steelMat);
  scalePlat.position.y = 0.035;
  const scalePostGeo = new THREE.CylinderGeometry(0.022, 0.025, 1.15, 8);
  const scalePost = new THREE.Mesh(scalePostGeo, steelMat);
  scalePost.position.set(0.38, 0.58, -0.36);

  // Live glowing digital LED weight display readout
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 256;
  ledCanvas.height = 128;
  const ledCtx = ledCanvas.getContext('2d')!;
  const ledTex = new THREE.CanvasTexture(ledCanvas);
  ledTex.colorSpace = THREE.SRGBColorSpace;
  ledTex.anisotropy = anisotropy;
  let lastLedVal = -1;
  const drawScaleLed = (kgVal: number) => {
    const rounded = Math.round(kgVal * 10);
    if (rounded === lastLedVal) return;
    lastLedVal = rounded;
    ledCtx.fillStyle = '#090d11';
    ledCtx.fillRect(0, 0, 256, 128);
    ledCtx.strokeStyle = '#334155';
    ledCtx.lineWidth = 6;
    ledCtx.strokeRect(4, 4, 248, 120);
    ledCtx.fillStyle = '#94a3b8';
    ledCtx.font = 'bold 18px sans-serif';
    ledCtx.fillText('FPO INTAKE SCALE', 16, 30);
    ledCtx.fillStyle = '#ef4444';
    ledCtx.font = 'bold 52px monospace';
    ledCtx.fillText(`${(rounded / 10).toFixed(1)}kg`, 16, 94);
    ledTex.needsUpdate = true;
  };
  drawScaleLed(24.5);

  const scaleHeadGeo = new THREE.BoxGeometry(0.34, 0.18, 0.09);
  const scaleScreenMat = new THREE.MeshBasicMaterial({ map: ledTex });
  const scaleHead = new THREE.Mesh(scaleHeadGeo, [
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    scaleScreenMat,
    darkMetalMat,
  ]);
  scaleHead.position.set(0.38, 1.18, -0.34);
  scaleHead.rotation.y = -0.55;
  scaleGroup.add(scalePlat, scalePost, scaleHead);

  // Adjacent compact stainless FPO Grading & Barcode Desk with clipboard + sticker roll
  const deskTopGeo = new THREE.BoxGeometry(0.68, 0.04, 0.48);
  const deskLegGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.92, 6);
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-2.5, WH_FLOOR_Y, 6.45);
  const deskTop = new THREE.Mesh(deskTopGeo, steelMat);
  deskTop.position.y = 0.92;
  for (const [lx, lz] of [
    [-0.3, -0.2],
    [0.3, -0.2],
    [-0.3, 0.2],
    [0.3, 0.2],
  ]) {
    const leg = new THREE.Mesh(deskLegGeo, darkMetalMat);
    leg.position.set(lx, 0.46, lz);
    deskGroup.add(leg);
  }
  const clipBoardGeo = new THREE.BoxGeometry(0.22, 0.015, 0.3);
  const clipBoard = new THREE.Mesh(clipBoardGeo, woodMat);
  clipBoard.position.set(-0.14, 0.95, 0.02);
  clipBoard.rotation.y = 0.22;
  const stickerRollGeo = new THREE.TorusGeometry(0.048, 0.022, 7, 12);
  stickerRollGeo.rotateX(Math.PI / 2);
  const stickerRoll = new THREE.Mesh(stickerRollGeo, amberCrateMat);
  stickerRoll.position.set(0.18, 0.97, -0.04);
  deskGroup.add(deskTop, clipBoard, stickerRoll);
  whGroup.add(scaleGroup, deskGroup);

  // --- #15: Docked Reefer Truck Marker LEDs, Inflatable Dock Cushion & Cooling Exhaust Shimmer ---
  // 15A. Compressed Black Inflatable Rubber Dock-Shelter Cushion hugging Bay #2 <-> Reefer Truck Box
  const truckZ = WH_FRONT_Z + 2.65;
  const cushionSideGeo = new THREE.BoxGeometry(0.24, 2.38, 0.32);
  const cushionTopGeo = new THREE.BoxGeometry(2.58, 0.26, 0.32);
  const cushionL = new THREE.Mesh(cushionSideGeo, rubberMat);
  cushionL.position.set(WH_BAY2_LOCAL_X - 1.15, WH_FLOOR_Y + 1.65, WH_FRONT_Z + 0.22);
  const cushionR = new THREE.Mesh(cushionSideGeo, rubberMat);
  cushionR.position.set(WH_BAY2_LOCAL_X + 1.15, WH_FLOOR_Y + 1.65, WH_FRONT_Z + 0.22);
  const cushionTop = new THREE.Mesh(cushionTopGeo, rubberMat);
  cushionTop.position.set(WH_BAY2_LOCAL_X, WH_FLOOR_Y + 2.9, WH_FRONT_Z + 0.22);
  whGroup.add(cushionL, cushionR, cushionTop);

  // 15B. Glowing Amber Side & Roof Clearance Marker LEDs + Red Tail Bars on Docked Reefer Truck
  const markerGeo = new THREE.BoxGeometry(0.06, 0.05, 0.14);
  const amberLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const redLedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const truckMarkerCoords: Array<[number, number, number, boolean]> = [
    // Left & right upper box amber clearance LEDs
    [WH_BAY2_LOCAL_X - 1.06, 3.06, truckZ - 2.1, true],
    [WH_BAY2_LOCAL_X - 1.06, 3.06, truckZ - 0.4, true],
    [WH_BAY2_LOCAL_X - 1.06, 3.06, truckZ + 1.35, true],
    [WH_BAY2_LOCAL_X + 1.06, 3.06, truckZ - 2.1, true],
    [WH_BAY2_LOCAL_X + 1.06, 3.06, truckZ - 0.4, true],
    [WH_BAY2_LOCAL_X + 1.06, 3.06, truckZ + 1.35, true],
    // Cab roof triple amber clearance beacons
    [WH_BAY2_LOCAL_X - 0.52, 2.46, truckZ + 3.27, true],
    [WH_BAY2_LOCAL_X, 2.46, truckZ + 3.27, true],
    [WH_BAY2_LOCAL_X + 0.52, 2.46, truckZ + 3.27, true],
    // Lower rear corner red dock marker strips
    [WH_BAY2_LOCAL_X - 1.06, 0.96, truckZ - 2.15, false],
    [WH_BAY2_LOCAL_X + 1.06, 0.96, truckZ - 2.15, false],
  ];
  const truckMarkerMeshes: THREE.Mesh[] = [];
  for (const [mx, my, mz, isAmber] of truckMarkerCoords) {
    const m = new THREE.Mesh(markerGeo, isAmber ? amberLedMat : redLedMat);
    m.position.set(mx, my, mz);
    whGroup.add(m);
    truckMarkerMeshes.push(m);
  }

  // 15C. Rising Translucent Thermal Heat-Shimmer Plumes above Truck Thermo-King Reefer Unit
  const exhaustGeo = new THREE.SphereGeometry(0.11, 7, 6);
  const exhaustMat = new THREE.MeshBasicMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const exhaustCount = 6;
  const exhaustMesh = new THREE.InstancedMesh(exhaustGeo, exhaustMat, exhaustCount);
  exhaustMesh.frustumCulled = false;
  whGroup.add(exhaustMesh);

  group.add(whGroup);

  disposables.push(
    steelMat,
    darkMetalMat,
    woodMat,
    tealCrateMat,
    amberCrateMat,
    rubberMat,
    brassMat,
    studBaseGeo,
    studLensGeo,
    studLensMat,
    zebraGeo,
    zebraMat,
    poleGeo,
    bladeGeo,
    fpoBladeMat,
    polyBladeMat,
    rackPostGeo,
    rackShelfGeo,
    rackRoofGeo,
    crateGeo,
    reelDrumGeo,
    reelHubGeo,
    canBodyGeo,
    canSpoutGeo,
    palGeo,
    sackGeo,
    cocoMat,
    npkMat,
    puddleGeo,
    puddleMat,
    splashGeo,
    splashMat,
    strobeBaseGeo,
    strobeDomeGeo,
    strobeDomeMat,
    strobeHaloGeo,
    strobeHaloMat,
    vaporGeo,
    vaporMat,
    stripGeo,
    stripMat,
    stripHeaderGeo,
    scalePlatGeo,
    scalePostGeo,
    ledTex,
    scaleHeadGeo,
    scaleScreenMat,
    deskTopGeo,
    deskLegGeo,
    clipBoardGeo,
    stickerRollGeo,
    cushionSideGeo,
    cushionTopGeo,
    markerGeo,
    amberLedMat,
    redLedMat,
    exhaustGeo,
    exhaustMat,
  );

  let animClock = 0;
  let doorOpenLevel = 0;
  let rainPuddleOpacity = 0;

  const update: RoadAndFpoMicroRig['update'] = (delta, elapsed, ctx) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    if (ctx.isPlaying) animClock += dt;
    const t = animClock;
    const nightOn = !ctx.isDay;

    // #9. Cat-eye road studs glow brighter at dusk/night
    studLensMat.emissiveIntensity = nightOn ? 1.55 : 0.25;

    // #11. Dynamic Rain Puddles & Gutter Downspout Splash Rings
    const targetPuddle = ctx.isRaining ? 0.54 : 0.0;
    rainPuddleOpacity = THREE.MathUtils.damp(rainPuddleOpacity, targetPuddle, 1.4, dt);
    puddleMat.opacity = rainPuddleOpacity;
    const showPuddles = rainPuddleOpacity > 0.02;
    for (let i = 0; i < puddleMeshes.length; i++) {
      puddleMeshes[i].visible = showPuddles;
    }

    splashMesh.visible = ctx.isRaining;
    if (ctx.isRaining) {
      splashMat.opacity = 0.55;
      let sIdx = 0;
      for (let a = 0; a < spoutAnchors.length; a++) {
        const [sx, sz] = spoutAnchors[a];
        for (let k = 0; k < 2; k++) {
          const p = (t * 2.1 + a * 0.27 + k * 0.5) % 1;
          const sc = 0.55 + p * 2.4;
          _dummy.position.set(sx, GROUND_Y + 0.03, sz);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(sc, 1, sc);
          _dummy.updateMatrix();
          splashMesh.setMatrixAt(sIdx++, _dummy.matrix);
        }
      }
      splashMesh.instanceMatrix.needsUpdate = true;
    }

    // #12. Cold-Room Sliding Door proximity OR manual/HUD open -> Amber Flashing Safety Strobe + Rolling Vapor Spill
    let actorDistToDoor = 999;
    if (ctx.actorPos) {
      actorDistToDoor = Math.min(
        actorDistToDoor,
        Math.hypot(
          ctx.actorPos.x - WH_COLD_DOOR_WORLD_X,
          ctx.actorPos.z - WH_COLD_DOOR_WORLD_Z,
        ),
      );
    }
    if (ctx.walkCamPos) {
      actorDistToDoor = Math.min(
        actorDistToDoor,
        Math.hypot(
          ctx.walkCamPos.x - WH_COLD_DOOR_WORLD_X,
          ctx.walkCamPos.z - WH_COLD_DOOR_WORLD_Z,
        ),
      );
    }
    const doorTriggered =
      typeof ctx.coldDoorOpenFrac === 'number'
        ? ctx.coldDoorOpenFrac > 0.15
        : actorDistToDoor < 4.5;
    doorOpenLevel = THREE.MathUtils.damp(
      doorOpenLevel,
      typeof ctx.coldDoorOpenFrac === 'number'
        ? ctx.coldDoorOpenFrac
        : doorTriggered
          ? 1.0
          : 0.0,
      4.5,
      dt,
    );

    if (doorOpenLevel > 0.05) {
      const flash = 0.5 + 0.5 * Math.sin(elapsed * 14.0);
      strobeDomeMat.emissiveIntensity = 0.35 + flash * 2.2 * doorOpenLevel;
      strobeHaloMat.opacity = flash * 0.42 * doorOpenLevel;
      strobeHalo.visible = true;

      // Low-lying cold white vapor puffs drifting gently out of the opened doorway
      vaporMesh.visible = true;
      vaporMat.opacity = 0.24 * doorOpenLevel;
      for (let i = 0; i < vaporCount; i++) {
        const p = (t * 0.55 + i / vaporCount) % 1;
        const laneX = WH_COLD_DOOR_LOCAL_X - 1.05 + ((i * 0.44) % 2.1);
        _dummy.position.set(
          laneX + Math.sin(t * 1.4 + i) * 0.14,
          WH_FLOOR_Y + 0.12 + (1 - p) * 0.38,
          WH_FRONT_Z - 0.1 + p * 1.65,
        );
        _dummy.rotation.set(0, p * 2.1, 0);
        const sc = (0.5 + p * 1.45) * (1 - p * 0.35);
        _dummy.scale.set(sc * 1.35, sc * 0.48, sc);
        _dummy.updateMatrix();
        vaporMesh.setMatrixAt(i, _dummy.matrix);
      }
      vaporMesh.instanceMatrix.needsUpdate = true;
    } else {
      strobeDomeMat.emissiveIntensity = nightOn ? 0.35 : 0.15;
      strobeHalo.visible = false;
      vaporMesh.visible = false;
    }

    // #13. Parting Translucent PVC Thermal Strip Curtains as Ramesh or Walking User passes through doorway
    for (let i = 0; i < pvcStrips.length; i++) {
      const st = pvcStrips[i];
      let targetTiltX = Math.sin(elapsed * 1.8 + st.basePhase) * 0.045;
      let targetTiltZ = Math.cos(elapsed * 1.3 + st.basePhase) * 0.025;
      for (const pos of [ctx.actorPos, ctx.walkCamPos]) {
        if (!pos) continue;
        const dz = pos.z - (WH_COLD_DOOR_WORLD_Z - 0.14);
        const dx = pos.x - st.worldX;
        if (Math.abs(dz) < 1.05 && Math.abs(dx) < 0.85) {
          const proximity = (1 - Math.abs(dz) / 1.05) * (1 - Math.abs(dx) / 0.85);
          targetTiltX = (dz >= 0 ? -1 : 1) * proximity * 0.72;
          targetTiltZ = (dx >= 0 ? -1 : 1) * proximity * 0.52;
        }
      }
      st.mesh.rotation.x = THREE.MathUtils.damp(st.mesh.rotation.x, targetTiltX, 7.5, dt);
      st.mesh.rotation.z = THREE.MathUtils.damp(st.mesh.rotation.z, targetTiltZ, 7.5, dt);
    }

    // #14. Live Digital Floor Weighbridge LED Readout (shows latest crate weight or total intake)
    const displayKg = ctx.storedKg > 0 ? Math.min(999.9, ctx.storedKg) : 24.5;
    drawScaleLed(displayKg);

    // #15. Docked Reefer Truck Marker LEDs & Thermal Refrigeration Exhaust Shimmer
    amberLedMat.color.setHex(nightOn ? 0xfbbf24 : 0xb45309);
    redLedMat.color.setHex(nightOn ? 0xf87171 : 0x991b1b);
    for (let i = 0; i < truckMarkerMeshes.length; i++) {
      truckMarkerMeshes[i].scale.setScalar(nightOn ? 1.15 : 0.92);
    }

    for (let i = 0; i < exhaustCount; i++) {
      const p = (t * 0.95 + i / exhaustCount) % 1;
      _dummy.position.set(
        WH_BAY2_LOCAL_X + Math.sin(t * 2.4 + i * 1.5) * 0.08 * p,
        3.38 + p * 0.85,
        truckZ + 1.38 + p * 0.28,
      );
      _dummy.rotation.set(0, p * 2.0, 0);
      const sc = (0.45 + p * 1.35) * (1 - p * 0.45);
      _dummy.scale.set(sc, sc * 0.8, sc);
      _dummy.updateMatrix();
      exhaustMesh.setMatrixAt(i, _dummy.matrix);
    }
    exhaustMesh.instanceMatrix.needsUpdate = true;
  };

  return { group, update };
}
