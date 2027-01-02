import * as THREE from 'three';
import {
  FARM_ROAD_CONTROL_POINTS,
  WH_BAY1_LOCAL_X,
  WH_BAY2_LOCAL_X,
  WH_COLD_DOOR_LOCAL_X,
  WH_D,
  WH_FLOOR_Y,
  WH_STAFF_DOOR_LOCAL_X,
  WH_W,
} from './farmRoadPath';
import { WAREHOUSE_POS } from './packhouseWarehouse3D';
import { HERO_SPECIMEN_POS } from './externalPhotosynthesis3D';

/**
 * Exterior Farm Yard, FPO Packhouse, Haul Road, Retention Pond & Living Micro-Fauna Rig:
 *  - Upgrade #6: FPO Packhouse hazard-striped crash bollards, reefer truck rubber wheel chocks,
 *    sagging dock safety chains, frosted copper refrigerant lines with ice crystals & dusk bulkhead sconces
 *  - Upgrade #7: Gravel haul-road twin tire-track grooves, concrete edge kerbstones,
 *    cast-iron storm drainage grate & dusk-glowing solar pathway bollards
 *  - Upgrade #8: Floating pond water-lily pads with blossoms & ripples, swaying cattail reeds,
 *    skimming pond dragonflies, fluttering daytime butterflies & fallen shelterbelt leaves
 *  - Upgrade #10b: Tiny nocturnal moths orbiting the outdoor warm bulkhead & pathway lights after dusk
 */

export interface FarmYardMicroDetailsRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    params: {
      isDay: boolean;
      isRaining: boolean;
      windFactor: number;
      isPlaying: boolean;
    },
  ) => void;
}

const GROUND_Y = -1.24;
const POND_POS = new THREE.Vector3(10.4, GROUND_Y, 7.2);

const _dummy = new THREE.Object3D();
const _vA = new THREE.Vector3();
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

function createHazardStripeTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#18181b';
  for (let y = -128; y < 384; y += 44) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y + 64);
    ctx.lineTo(128, y + 86);
    ctx.lineTo(0, y + 22);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createDrainGrateTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  // Slotted iron storm drainage bars
  ctx.fillStyle = '#090d11';
  for (let x = 18; x < 238; x += 22) {
    ctx.fillRect(x, 16, 11, 42);
    ctx.fillRect(x, 70, 11, 42);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

export function buildFarmYardMicroDetails(params: {
  treeCoords: ReadonlyArray<readonly [number, number, number]>;
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): FarmYardMicroDetailsRig {
  const { treeCoords, anisotropy, disposables } = params;
  const group = new THREE.Group();
  const rand = mulberry32(80251);

  // =========================================================================
  // #6: FPO PACKHOUSE & COLD-STORAGE INDUSTRIAL MICRO-HARDWARE
  // =========================================================================
  const whMicro = new THREE.Group();
  whMicro.position.copy(WAREHOUSE_POS);
  const WH_FRONT_Z = WH_D / 2;

  const hazardTex = createHazardStripeTexture(anisotropy, disposables);
  const bollardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.42,
    metalness: 0.45,
  });
  const bollardCapMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.65,
  });
  const rubberChockMat = new THREE.MeshStandardMaterial({
    color: 0x171717,
    roughness: 0.88,
    metalness: 0.05,
  });
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.44,
    metalness: 0.55,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb87333,
    roughness: 0.28,
    metalness: 0.88,
  });
  const frostMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.28,
    roughness: 0.22,
    metalness: 0.06,
    clearcoat: 0.9,
  });

  // 6A. Hazard-striped crash bollards flanking Cold Room door & Dual Loading Bays #1 and #2
  const bollardGeo = new THREE.CylinderGeometry(0.085, 0.092, 0.92, 12);
  const bollardCapGeo = new THREE.SphereGeometry(0.086, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const leftCornerBollardX = -WH_W / 2 + 1.1;
  const bollardXs = [
    leftCornerBollardX,
    WH_COLD_DOOR_LOCAL_X - 1.7,
    WH_COLD_DOOR_LOCAL_X + 1.7,
    WH_BAY1_LOCAL_X - 1.65,
    WH_BAY1_LOCAL_X + 1.65,
    WH_BAY2_LOCAL_X - 1.65,
    WH_BAY2_LOCAL_X + 1.65,
  ];
  bollardXs.forEach((bx) => {
    const b = new THREE.Mesh(bollardGeo, bollardMat);
    b.position.set(bx, WH_FLOOR_Y + 0.46, WH_FRONT_Z + 0.56);
    b.castShadow = true;
    const cap = new THREE.Mesh(bollardCapGeo, bollardCapMat);
    cap.position.set(bx, WH_FLOOR_Y + 0.92, WH_FRONT_Z + 0.56);
    whMicro.add(b, cap);
  });

  // Sagging safety chain flanking the left corner bollard to the cold-room jamb (keeps doorway clear!)
  const chainEndX = WH_COLD_DOOR_LOCAL_X - 1.7;
  const chainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(leftCornerBollardX, WH_FLOOR_Y + 0.78, WH_FRONT_Z + 0.56),
    new THREE.Vector3((leftCornerBollardX + chainEndX) * 0.5, WH_FLOOR_Y + 0.52, WH_FRONT_Z + 0.58),
    new THREE.Vector3(chainEndX, WH_FLOOR_Y + 0.78, WH_FRONT_Z + 0.56),
  ]);
  const chainGeo = new THREE.TubeGeometry(chainCurve, 12, 0.015, 6, false);
  whMicro.add(new THREE.Mesh(chainGeo, chainMat));

  // 6B. Wedged Rubber Wheel Chocks behind the docked Reefer Truck's rear tires
  const chockShape = new THREE.Shape();
  chockShape.moveTo(0, 0);
  chockShape.lineTo(0.28, 0);
  chockShape.lineTo(0.06, 0.2);
  chockShape.lineTo(0, 0.2);
  chockShape.closePath();
  const chockGeo = new THREE.ExtrudeGeometry(chockShape, { depth: 0.24, bevelEnabled: false });
  chockGeo.center();
  const truckCenterX = WH_BAY2_LOCAL_X;
  const truckRearWheelZ = WH_FRONT_Z + 2.65 - 1.6;
  for (const side of [-1.02, 1.02]) {
    const chFront = new THREE.Mesh(chockGeo, rubberChockMat);
    chFront.position.set(truckCenterX + side, 0.1, truckRearWheelZ + 0.5);
    chFront.rotation.y = Math.PI / 2;
    const chRear = new THREE.Mesh(chockGeo, rubberChockMat);
    chRear.position.set(truckCenterX + side, 0.1, truckRearWheelZ - 0.5);
    chRear.rotation.y = -Math.PI / 2;
    whMicro.add(chFront, chRear);
  }

  // 6C. Insulated Copper Refrigerant Lines with Frost Ice Crystals from Condenser #3 into Cold Room Wall
  const suctionCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-WH_W / 2 - 0.55, WH_FLOOR_Y + 1.48, 3.3),
    new THREE.Vector3(-WH_W / 2 - 0.28, WH_FLOOR_Y + 2.05, 3.3),
    new THREE.Vector3(-WH_W / 2 - 0.08, WH_FLOOR_Y + 2.48, 3.22),
    new THREE.Vector3(-WH_W / 2 + 0.04, WH_FLOOR_Y + 2.48, 3.22),
  ]);
  const liquidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-WH_W / 2 - 0.55, WH_FLOOR_Y + 1.32, 3.44),
    new THREE.Vector3(-WH_W / 2 - 0.28, WH_FLOOR_Y + 1.88, 3.44),
    new THREE.Vector3(-WH_W / 2 - 0.08, WH_FLOOR_Y + 2.31, 3.36),
    new THREE.Vector3(-WH_W / 2 + 0.04, WH_FLOOR_Y + 2.31, 3.36),
  ]);
  const suctionGeo = new THREE.TubeGeometry(suctionCurve, 14, 0.042, 8, false);
  const liquidGeo = new THREE.TubeGeometry(liquidCurve, 14, 0.026, 7, false);
  whMicro.add(new THREE.Mesh(suctionGeo, copperMat), new THREE.Mesh(liquidGeo, copperMat));

  // Sparkling Frost / Ice Crystals encrusting the cold suction line elbow
  const frostCrystalGeo = new THREE.OctahedronGeometry(0.032, 0);
  const frostCount = 24;
  const frostMesh = new THREE.InstancedMesh(frostCrystalGeo, frostMat, frostCount);
  for (let i = 0; i < frostCount; i++) {
    suctionCurve.getPoint(0.22 + (i / frostCount) * 0.68, _vA);
    const ang = i * 1.9;
    _dummy.position.set(
      _vA.x + Math.cos(ang) * 0.042,
      _vA.y + Math.sin(ang) * 0.042,
      _vA.z + (rand() - 0.5) * 0.04,
    );
    _dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    _dummy.scale.setScalar(0.55 + rand() * 0.85);
    _dummy.updateMatrix();
    frostMesh.setMatrixAt(i, _dummy.matrix);
  }
  frostMesh.instanceMatrix.needsUpdate = true;
  frostMesh.computeBoundingSphere();
  whMicro.add(frostMesh);

  // 6D. Exterior Industrial LED Bulkhead Sconces above Doors & Dual Loading Bays with Dusk Glow Cones
  const sconceHousingGeo = new THREE.BoxGeometry(0.32, 0.14, 0.14);
  const sconceLensGeo = new THREE.BoxGeometry(0.26, 0.09, 0.04);
  const sconceConeGeo = new THREE.ConeGeometry(0.95, 2.25, 14, 1, true);
  const sconceLensMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  const sconceConeMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sconcePositions: Array<[number, number, number]> = [
    [WH_COLD_DOOR_LOCAL_X, WH_FLOOR_Y + 3.46, WH_FRONT_Z + 0.14],
    [WH_STAFF_DOOR_LOCAL_X, WH_FLOOR_Y + 2.55, WH_FRONT_Z + 0.12],
    [WH_BAY1_LOCAL_X, WH_FLOOR_Y + 3.55, WH_FRONT_Z + 0.14],
    [WH_BAY2_LOCAL_X, WH_FLOOR_Y + 3.55, WH_FRONT_Z + 0.14],
  ];
  const nightLightAnchors: THREE.Vector3[] = [];
  const sconceCones: THREE.Mesh[] = [];

  sconcePositions.forEach(([sx, sy, sz]) => {
    const housing = new THREE.Mesh(sconceHousingGeo, bollardCapMat);
    housing.position.set(sx, sy, sz);
    const lens = new THREE.Mesh(sconceLensGeo, sconceLensMat);
    lens.position.set(sx, sy - 0.015, sz + 0.065);
    const cone = new THREE.Mesh(sconceConeGeo, sconceConeMat);
    cone.position.set(sx, sy - 1.15, sz + 0.16);
    cone.renderOrder = 6;
    whMicro.add(housing, lens, cone);
    sconceCones.push(cone);
    nightLightAnchors.push(
      new THREE.Vector3(WAREHOUSE_POS.x + sx, WAREHOUSE_POS.y + sy - 0.25, WAREHOUSE_POS.z + sz + 0.22),
    );
  });

  group.add(whMicro);

  // =========================================================================
  // #7: PAVED ROAD MICRO-REALISM (DRAIN GRATE & SOLAR PATHWAY BOLLARDS)
  // =========================================================================
  // 7C. Recessed Slotted Cast-Iron Storm Drainage Grate near front-right apron toward pond
  const drainTex = createDrainGrateTexture(anisotropy, disposables);
  const drainGeo = new THREE.BoxGeometry(0.86, 0.045, 0.44);
  const drainMat = new THREE.MeshStandardMaterial({
    map: drainTex,
    roughness: 0.52,
    metalness: 0.72,
  });
  const drainGrate = new THREE.Mesh(drainGeo, drainMat);
  drainGrate.position.set(5.65, GROUND_Y + 0.015, 4.65);
  drainGrate.rotation.y = 0.28;
  group.add(drainGrate);

  // 7D. 12 Solar-Capped Pathway Marker Bollards lining the curved paved Farm-to-FPO road (glow warm gold at night!)
  const pathPostGeo = new THREE.CylinderGeometry(0.036, 0.042, 0.62, 8);
  const pathLensGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.11, 8);
  const pathCapGeo = new THREE.CylinderGeometry(0.056, 0.048, 0.04, 8);
  const pathPostMat = new THREE.MeshStandardMaterial({
    color: 0x292524,
    roughness: 0.58,
    metalness: 0.6,
  });
  const pathLensMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.15,
    roughness: 0.22,
  });
  const pathPoolGeo = new THREE.CircleGeometry(0.75, 16);
  pathPoolGeo.rotateX(-Math.PI / 2);
  const pathPoolMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Dynamically line both shoulders of the curved paved Farm-to-FPO haul road with 14 solar marker bollards
  const roadBollardCurve = new THREE.CatmullRomCurve3(
    FARM_ROAD_CONTROL_POINTS.map(([rx, rz]) => new THREE.Vector3(rx, GROUND_Y, rz)),
    false,
    'catmullrom',
    0.45,
  );
  const bollardCoords: Array<[number, number]> = [
    [-2.15, 9.4],
    [2.15, 9.4],
  ];
  const roadShoulderOffset = 2.25;
  for (let i = 0; i < 6; i++) {
    const u = 0.11 + (i / 5) * 0.74;
    const pt = roadBollardCurve.getPoint(u);
    const tan = roadBollardCurve.getTangent(u);
    const len = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / len;
    const nz = tan.x / len;
    bollardCoords.push([pt.x + nx * roadShoulderOffset, pt.z + nz * roadShoulderOffset]);
    bollardCoords.push([pt.x - nx * roadShoulderOffset, pt.z - nz * roadShoulderOffset]);
  }
  const pathPools: THREE.Mesh[] = [];
  bollardCoords.forEach(([bx, bz]) => {
    const post = new THREE.Mesh(pathPostGeo, pathPostMat);
    post.position.set(bx, GROUND_Y + 0.31, bz);
    post.castShadow = true;
    const lens = new THREE.Mesh(pathLensGeo, pathLensMat);
    lens.position.set(bx, GROUND_Y + 0.62, bz);
    const cap = new THREE.Mesh(pathCapGeo, pathPostMat);
    cap.position.set(bx, GROUND_Y + 0.69, bz);
    const pool = new THREE.Mesh(pathPoolGeo, pathPoolMat);
    pool.position.set(bx, GROUND_Y + 0.025, bz);
    group.add(post, lens, cap, pool);
    pathPools.push(pool);
    nightLightAnchors.push(new THREE.Vector3(bx, GROUND_Y + 0.68, bz));
  });

  // =========================================================================
  // #8: LIVING MICRO-FAUNA & RETENTION POND FLORA
  // =========================================================================
  // 8A. Floating Water-Lily Pads, Tiny Lotus Blossoms & Expanding Surface Ripples on Retention Pond
  const lilyShape = new THREE.Shape();
  lilyShape.moveTo(0, 0);
  lilyShape.absarc(0, 0, 0.24, 0.22, Math.PI * 2 - 0.22, false);
  lilyShape.lineTo(0, 0);
  const lilyGeo = new THREE.ShapeGeometry(lilyShape, 14);
  lilyGeo.rotateX(-Math.PI / 2);
  const lilyMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.48,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const lotusGeo = new THREE.ConeGeometry(0.055, 0.075, 6);
  lotusGeo.rotateX(Math.PI);
  const lotusMat = new THREE.MeshStandardMaterial({
    color: 0xfce7f3,
    emissive: 0xf472b6,
    emissiveIntensity: 0.16,
    roughness: 0.42,
  });

  const lilyPositions: Array<[number, number, number, boolean]> = [
    [-0.95, -0.55, 0.92, true],
    [-0.55, -0.82, 0.72, false],
    [0.85, 0.42, 1.05, true],
    [1.18, 0.15, 0.68, false],
    [-0.22, 0.78, 0.88, true],
    [0.35, -0.68, 0.78, false],
    [0.72, -0.42, 0.62, false],
    [-1.12, 0.24, 0.82, false],
  ];
  const lilyMeshes: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }> = [];
  lilyPositions.forEach(([ox, oz, sc, hasFlower], idx) => {
    const pad = new THREE.Mesh(lilyGeo, lilyMat);
    pad.position.set(POND_POS.x + ox, GROUND_Y + 0.045, POND_POS.z + oz);
    pad.rotation.y = idx * 1.1;
    pad.scale.setScalar(sc);
    group.add(pad);
    lilyMeshes.push({ mesh: pad, baseX: POND_POS.x + ox, baseZ: POND_POS.z + oz, phase: idx * 0.9 });

    if (hasFlower) {
      const fl = new THREE.Mesh(lotusGeo, lotusMat);
      fl.position.set(0.02, 0.04, 0.02);
      pad.add(fl);
    }
  });

  // Concentric Pond Water Ripples expanding gently around floating lilies
  const pondRippleGeo = new THREE.RingGeometry(0.18, 0.215, 22);
  pondRippleGeo.rotateX(-Math.PI / 2);
  const pondRippleMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const pondRippleCount = 4;
  const pondRippleMesh = new THREE.InstancedMesh(pondRippleGeo, pondRippleMat, pondRippleCount);
  pondRippleMesh.frustumCulled = false;
  group.add(pondRippleMesh);

  // 8B. Perimeter Pond Reeds & Cattails framing the retention pond bank
  const reedStemGeo = new THREE.CylinderGeometry(0.008, 0.014, 0.95, 5);
  reedStemGeo.translate(0, 0.475, 0);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.82 });
  const cattailGeo = new THREE.CapsuleGeometry(0.022, 0.12, 4, 6);
  const cattailMat = new THREE.MeshStandardMaterial({ color: 0x5c361c, roughness: 0.92 });
  const reedCount = 26;
  const reedMesh = new THREE.InstancedMesh(reedStemGeo, reedMat, reedCount);
  const cattailMesh = new THREE.InstancedMesh(cattailGeo, cattailMat, 12);
  const reedSeeds: Array<{ x: number; z: number; tilt: number; yaw: number; sc: number; hasCat: boolean }> = [];
  let catIdx = 0;
  for (let i = 0; i < reedCount; i++) {
    const ang = (i / reedCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const rad = 2.08 + rand() * 0.42;
    const rx = POND_POS.x + Math.cos(ang) * rad;
    const rz = POND_POS.z + Math.sin(ang) * rad * 0.82;
    const sc = 0.72 + rand() * 0.55;
    const hasCat = i % 2 === 0 && catIdx < 12;
    reedSeeds.push({ x: rx, z: rz, tilt: (rand() - 0.5) * 0.24, yaw: rand() * Math.PI * 2, sc, hasCat });
    _dummy.position.set(rx, GROUND_Y, rz);
    _dummy.rotation.set(reedSeeds[i].tilt, reedSeeds[i].yaw, 0);
    _dummy.scale.set(1, sc, 1);
    _dummy.updateMatrix();
    reedMesh.setMatrixAt(i, _dummy.matrix);
    if (hasCat) {
      _dummy.position.set(rx, GROUND_Y + 0.78 * sc, rz);
      _dummy.rotation.set(reedSeeds[i].tilt, reedSeeds[i].yaw, 0);
      _dummy.scale.setScalar(0.95);
      _dummy.updateMatrix();
      cattailMesh.setMatrixAt(catIdx++, _dummy.matrix);
    }
  }
  reedMesh.instanceMatrix.needsUpdate = true;
  cattailMesh.instanceMatrix.needsUpdate = true;
  reedMesh.computeBoundingSphere();
  cattailMesh.computeBoundingSphere();
  group.add(reedMesh, cattailMesh);

  // 8C. 5 Iridescent-Cyan Pond Dragonflies darting & hovering over the water in daytime
  const dfBodyGeo = new THREE.CylinderGeometry(0.008, 0.005, 0.14, 5);
  dfBodyGeo.rotateX(Math.PI / 2);
  const dfWingGeo = new THREE.PlaneGeometry(0.18, 0.026);
  dfWingGeo.rotateX(-Math.PI / 2);
  const dfBodyMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.7,
  });
  const dfWingMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });
  const dragonflies: Array<{
    grp: THREE.Group;
    w1: THREE.Mesh;
    w2: THREE.Mesh;
    phase: number;
    rad: number;
    speed: number;
  }> = [];
  for (let i = 0; i < 5; i++) {
    const df = new THREE.Group();
    const body = new THREE.Mesh(dfBodyGeo, dfBodyMat);
    const w1 = new THREE.Mesh(dfWingGeo, dfWingMat);
    w1.position.set(0, 0.008, 0.015);
    const w2 = new THREE.Mesh(dfWingGeo, dfWingMat);
    w2.position.set(0, 0.006, -0.015);
    df.add(body, w1, w2);
    group.add(df);
    dragonflies.push({
      grp: df,
      w1,
      w2,
      phase: i * 1.45,
      rad: 0.65 + (i % 3) * 0.48,
      speed: 0.65 + (i % 2) * 0.35,
    });
  }

  // 8D. 8 Fluttering Daytime Butterflies (Monarch Orange & Swallowtail Gold) around sunflowers & hero grove
  const bfWingGeo = new THREE.PlaneGeometry(0.068, 0.088);
  bfWingGeo.translate(0.034, 0, 0);
  const bfMatOrange = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xc2410c,
    emissiveIntensity: 0.22,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const bfMatGold = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.22,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const butterflies: Array<{
    grp: THREE.Group;
    wingL: THREE.Mesh;
    wingR: THREE.Mesh;
    anchorX: number;
    anchorZ: number;
    phase: number;
    speed: number;
  }> = [];
  const bfAnchors: Array<[number, number]> = [
    [HERO_SPECIMEN_POS.x, HERO_SPECIMEN_POS.z],
    [HERO_SPECIMEN_POS.x + 0.8, HERO_SPECIMEN_POS.z + 1.1],
    [HERO_SPECIMEN_POS.x - 1.0, HERO_SPECIMEN_POS.z - 0.6],
    [-4.8, 4.9],
    [4.6, 4.9],
    [5.8, -0.5],
    [-5.8, 1.8],
    [9.4, 6.2],
  ];
  bfAnchors.forEach(([ax, az], idx) => {
    const bf = new THREE.Group();
    const mat = idx % 2 === 0 ? bfMatOrange : bfMatGold;
    const wR = new THREE.Mesh(bfWingGeo, mat);
    const wL = new THREE.Mesh(bfWingGeo, mat);
    wL.scale.x = -1;
    bf.add(wL, wR);
    group.add(bf);
    butterflies.push({
      grp: bf,
      wingL: wL,
      wingR: wR,
      anchorX: ax,
      anchorZ: az,
      phase: idx * 1.12,
      speed: 0.72 + (idx % 3) * 0.26,
    });
  });

  // 8E. 56 Scattered Fallen Windbreak Leaves resting naturally beneath outer shelterbelt trees
  const fallenLeafGeo = new THREE.PlaneGeometry(0.14, 0.085);
  fallenLeafGeo.rotateX(-Math.PI / 2);
  const fallenLeafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const fallenCount = Math.max(24, treeCoords.length * 5);
  const fallenMesh = new THREE.InstancedMesh(fallenLeafGeo, fallenLeafMat, fallenCount);
  for (let i = 0; i < fallenCount; i++) {
    const [tx, tz] = treeCoords[i % treeCoords.length] ?? [HERO_SPECIMEN_POS.x, HERO_SPECIMEN_POS.z];
    const ang = rand() * Math.PI * 2;
    const rad = 0.45 + rand() * 1.95;
    _dummy.position.set(tx + Math.cos(ang) * rad, GROUND_Y + 0.018, tz + Math.sin(ang) * rad);
    _dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    _dummy.scale.setScalar(0.65 + rand() * 0.8);
    _dummy.updateMatrix();
    fallenMesh.setMatrixAt(i, _dummy.matrix);
    _col.setHSL(0.08 + rand() * 0.14, 0.48, 0.26 + rand() * 0.16);
    fallenMesh.setColorAt(i, _col);
  }
  fallenMesh.instanceMatrix.needsUpdate = true;
  if (fallenMesh.instanceColor) fallenMesh.instanceColor.needsUpdate = true;
  fallenMesh.computeBoundingSphere();
  group.add(fallenMesh);

  // =========================================================================
  // #10b: NIGHTTIME NOCTURNAL MOTHS ORBITING OUTDOOR WARM BULKHEAD & PATH LIGHTS
  // =========================================================================
  const mothGeo = new THREE.OctahedronGeometry(0.018, 0);
  const mothMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mothCount = nightLightAnchors.length * 3;
  const mothMesh = new THREE.InstancedMesh(mothGeo, mothMat, mothCount);
  mothMesh.frustumCulled = false;
  mothMesh.renderOrder = 7;
  const mothSeeds = Array.from({ length: mothCount }, (_, i) => ({
    anchorIdx: i % nightLightAnchors.length,
    phase: rand() * Math.PI * 2,
    rad: 0.14 + rand() * 0.26,
    speed: 2.2 + rand() * 2.4,
    yAmp: 0.08 + rand() * 0.12,
  }));
  group.add(mothMesh);

  disposables.push(
    bollardMat,
    bollardCapMat,
    rubberChockMat,
    chainMat,
    copperMat,
    frostMat,
    bollardGeo,
    bollardCapGeo,
    chainGeo,
    chockGeo,
    suctionGeo,
    liquidGeo,
    frostCrystalGeo,
    sconceHousingGeo,
    sconceLensGeo,
    sconceConeGeo,
    sconceLensMat,
    sconceConeMat,
    drainGeo,
    drainMat,
    pathPostGeo,
    pathLensGeo,
    pathCapGeo,
    pathPostMat,
    pathLensMat,
    pathPoolGeo,
    pathPoolMat,
    lilyGeo,
    lilyMat,
    lotusGeo,
    lotusMat,
    pondRippleGeo,
    pondRippleMat,
    reedStemGeo,
    reedMat,
    cattailGeo,
    cattailMat,
    dfBodyGeo,
    dfWingGeo,
    dfBodyMat,
    dfWingMat,
    bfWingGeo,
    bfMatOrange,
    bfMatGold,
    fallenLeafGeo,
    fallenLeafMat,
    mothGeo,
    mothMat,
  );

  let animClock = 0;

  const update: FarmYardMicroDetailsRig['update'] = (delta, elapsed, ctx) => {
    const { isDay, isRaining, windFactor, isPlaying } = ctx;
    if (isPlaying) animClock += delta;
    const t = animClock;

    // 1. Dusk/Night Outdoor Lighting (Bulkhead Sconces + Solar Pathway Bollards)
    const nightOn = !isDay;
    sconceLensMat.color.setHex(nightOn ? 0xfef3c7 : 0x94a3b8);
    sconceConeMat.opacity = nightOn ? 0.16 : 0.0;
    for (let i = 0; i < sconceCones.length; i++) sconceCones[i].visible = nightOn;

    pathLensMat.emissiveIntensity = nightOn ? 1.45 : 0.08;
    pathPoolMat.opacity = nightOn ? 0.34 : 0.0;
    for (let i = 0; i < pathPools.length; i++) pathPools[i].visible = nightOn;

    // 2. Pond Floating Lily Pads & Expanding Concentric Ripples
    for (let i = 0; i < lilyMeshes.length; i++) {
      const lm = lilyMeshes[i];
      lm.mesh.position.y = GROUND_Y + 0.045 + Math.sin(elapsed * 1.4 + lm.phase) * 0.008;
      lm.mesh.rotation.z = Math.sin(elapsed * 1.1 + lm.phase) * 0.03 * windFactor;
    }
    for (let i = 0; i < pondRippleCount; i++) {
      const lp = lilyMeshes[i % lilyMeshes.length];
      const p = (t * 0.38 + i / pondRippleCount) % 1;
      _dummy.position.set(lp.baseX, GROUND_Y + 0.042, lp.baseZ);
      _dummy.rotation.set(0, 0, 0);
      const sc = 0.8 + p * 2.3;
      _dummy.scale.set(sc, 1, sc);
      _dummy.updateMatrix();
      pondRippleMesh.setMatrixAt(i, _dummy.matrix);
    }
    pondRippleMesh.instanceMatrix.needsUpdate = true;

    // 3. Daytime Pond Dragonflies & Sun-Loving Butterflies (hide in rain or night)
    const insectsActive = isDay && !isRaining;
    for (let i = 0; i < dragonflies.length; i++) {
      const df = dragonflies[i];
      df.grp.visible = insectsActive;
      if (!insectsActive) continue;
      const a = t * df.speed + df.phase;
      const nextA = a + 0.08;
      const x = POND_POS.x + Math.cos(a) * df.rad + Math.sin(a * 2.3) * 0.25;
      const z = POND_POS.z + Math.sin(a) * df.rad * 0.82;
      const y = GROUND_Y + 0.28 + Math.sin(t * 2.8 + df.phase) * 0.14;
      const nx = POND_POS.x + Math.cos(nextA) * df.rad + Math.sin(nextA * 2.3) * 0.25;
      const nz = POND_POS.z + Math.sin(nextA) * df.rad * 0.82;
      df.grp.position.set(x, y, z);
      df.grp.rotation.y = Math.atan2(nx - x, nz - z);
      const buzz = Math.sin(elapsed * 42 + i) * 0.28;
      df.w1.rotation.z = buzz;
      df.w2.rotation.z = -buzz;
    }

    for (let i = 0; i < butterflies.length; i++) {
      const bf = butterflies[i];
      bf.grp.visible = insectsActive;
      if (!insectsActive) continue;
      const a = t * bf.speed + bf.phase;
      const x = bf.anchorX + Math.cos(a) * 0.72 + Math.sin(a * 2.1) * 0.22;
      const z = bf.anchorZ + Math.sin(a * 1.3) * 0.65;
      const y = GROUND_Y + 0.85 + Math.sin(t * 2.4 + bf.phase) * 0.34;
      bf.grp.position.set(x, y, z);
      bf.grp.rotation.y = a + Math.PI * 0.5;
      const flap = Math.sin(elapsed * 16 + bf.phase) * 0.92;
      bf.wingR.rotation.y = flap;
      bf.wingL.rotation.y = -flap;
    }

    // 4. Nocturnal Moths Orbiting Outdoor Bulkhead Sconces & Solar Pathway Bollards
    mothMesh.visible = nightOn && !isRaining;
    if (mothMesh.visible) {
      for (let i = 0; i < mothSeeds.length; i++) {
        const ms = mothSeeds[i];
        const anchor = nightLightAnchors[ms.anchorIdx];
        const a = t * ms.speed + ms.phase;
        _dummy.position.set(
          anchor.x + Math.cos(a) * ms.rad,
          anchor.y + Math.sin(a * 1.7) * ms.yAmp,
          anchor.z + Math.sin(a) * ms.rad,
        );
        _dummy.rotation.set(a, a * 1.3, 0);
        _dummy.scale.setScalar(0.7 + 0.4 * Math.sin(elapsed * 14 + i));
        _dummy.updateMatrix();
        mothMesh.setMatrixAt(i, _dummy.matrix);
      }
      mothMesh.instanceMatrix.needsUpdate = true;
    }
  };

  return { group, update };
}
