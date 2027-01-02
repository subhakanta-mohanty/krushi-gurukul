import * as THREE from 'three';

/**
 * Shared Paved Farm-to-FPO Road Geometry, Elevation Profile & Farmer Waypoints.
 * Connects the Polyhouse Front Double-Door Apron (0, 0, 4.10) via a sloped concrete access ramp
 * down to valley level (-1.215), sweeping smoothly past the photosynthesis grove & across the
 * meadow around the FPO forecourt directly into the FPO Cold-Room Sliding Blast Door (-23.9, -0.96, 22.1).
 */

export const ROAD_VALLEY_Y = -1.215;

// Shared single source of truth for the Mega 26m × 20m × 6.2m Regional FPO Packhouse & Cold-Storage Complex
export const WH_WORLD_X = -32.5;
export const WH_WORLD_Y = -1.24;
export const WH_WORLD_Z = 29.5;
export const WH_W = 26.0; // Mega regional complex width (m): spans X in [-45.5 .. -19.5]
export const WH_D = 20.0; // Mega regional complex breadth/depth (m): spans Z in [19.5 .. 39.5]
export const WH_H = 6.2; // High-bay industrial eave height (m), ridge ~8.0m
export const WH_FLOOR_Y = 0.28;
export const WH_FLOOR_WORLD_Y = WH_WORLD_Y + WH_FLOOR_Y; // -0.96

// 5 Articulated Door Local Coordinates inside FPO Complex
export const WH_COLD_DOOR_LOCAL_X = -6.5; // Cold-Room Heavy Sliding Blast Door (2.8m wide)
export const WH_STAFF_DOOR_LOCAL_X = 0.8; // Biosecurity Personnel Glass Swing Door (1.2m wide)
export const WH_BAY1_LOCAL_X = 4.6; // Motorized Overhead Roller Shutter Bay #1 (2.8m wide)
export const WH_BAY2_LOCAL_X = 9.2; // Motorized Overhead Roller Shutter Bay #2 (2.8m wide)
export const WH_INTERNAL_DOOR_LOCAL_X = -0.6; // Internal PUF Partition Wall X
export const WH_INTERNAL_DOOR_LOCAL_Z = 2.0; // Internal Cold-Chamber Sliding Pass-Through Door Z (2.6m wide)

export const WH_COLD_DOOR_WORLD_X = WH_WORLD_X + WH_COLD_DOOR_LOCAL_X; // -39.0
export const WH_COLD_DOOR_WORLD_Z = WH_WORLD_Z + WH_D / 2; // 39.5
export const WH_STAFF_DOOR_WORLD_X = WH_WORLD_X + WH_STAFF_DOOR_LOCAL_X; // -31.7
export const WH_BAY1_WORLD_X = WH_WORLD_X + WH_BAY1_LOCAL_X; // -27.9
export const WH_BAY2_WORLD_X = WH_WORLD_X + WH_BAY2_LOCAL_X; // -23.3
export const WH_INTERNAL_DOOR_WORLD_X = WH_WORLD_X + WH_INTERNAL_DOOR_LOCAL_X; // -33.1
export const WH_INTERNAL_DOOR_WORLD_Z = WH_WORLD_Z + WH_INTERNAL_DOOR_LOCAL_Z; // 31.5

export const WH_STORAGE_DROP_X = WH_WORLD_X + WH_COLD_DOOR_LOCAL_X; // -39.0 (wide 3.8m central cold-room aisle)
export const WH_STORAGE_DROP_Z = WH_WORLD_Z - 1.5; // 28.0 (deep inside 20m cold chamber between pallet racks)

export const WH_SLAB_FRONT_WORLD_Z = WH_COLD_DOOR_WORLD_Z + 1.2; // 40.7 (raised dock apron edge)
export const WH_RAMP_FOOT_WORLD_Z = WH_SLAB_FRONT_WORLD_Z + 2.0; // 42.7 (meets paved forecourt plaza)

export const RAMP_START_Z = 4.95; // Top of concrete ramp at polyhouse front apron (y = 0.0)
export const RAMP_END_Z = 8.95; // Bottom of concrete ramp at valley level (y = -1.215)

/** Centerline control points of the extended curved paved farm road at valley level (y = ROAD_VALLEY_Y) */
export const FARM_ROAD_CONTROL_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0.0, RAMP_END_Z],
  [-1.5, 12.0],
  [-6.8, 15.6],
  [-11.8, 22.0],
  [-13.6, 32.0],
  [-15.4, 44.5],
  [-21.5, 48.2],
  [-30.5, 48.0],
  [WH_COLD_DOOR_WORLD_X, 45.8],
  [WH_COLD_DOOR_WORLD_X, WH_RAMP_FOOT_WORLD_Z - 0.05],
];

/** Ordered 2D walking waypoints from polyhouse front door -> Mega FPO cold-storage aisle */
export const FARM_TO_FPO_WAYPOINTS: ReadonlyArray<readonly [number, number]> = [
  [0.0, 4.75],
  [0.0, 6.95],
  [0.0, RAMP_END_Z],
  [-1.6, 12.0],
  [-6.8, 15.6],
  [-11.8, 22.0],
  [-13.6, 32.0],
  [-15.4, 44.5],
  [-21.5, 48.2],
  [-30.5, 48.0],
  [WH_COLD_DOOR_WORLD_X, 45.8],
  [WH_COLD_DOOR_WORLD_X, WH_RAMP_FOOT_WORLD_Z],
  [WH_COLD_DOOR_WORLD_X, WH_COLD_DOOR_WORLD_Z + 0.1], // Cold-Room Sliding Blast Door threshold
  [WH_COLD_DOOR_WORLD_X, WH_COLD_DOOR_WORLD_Z - 4.0],
  [WH_STORAGE_DROP_X, WH_STORAGE_DROP_Z],
];

/**
 * Returns the exact continuous walking elevation Y for any (x, z) across:
 *   - Polyhouse interior & elevated gravel apron (y = 0.0)
 *   - Sloped concrete polyhouse entry ramp (smooth 0.0 -> -1.215)
 *   - Curved paved Farm-to-FPO road & valley floor (y = -1.215)
 *   - FPO cold-room / staff / bay entry ramps (smooth -1.215 -> -0.96)
 *   - Mega FPO packhouse interior concrete slab (y = -0.96)
 */
export function getFarmActorGroundY(x: number, z: number): number {
  // 1. Inside polyhouse & elevated perimeter walkway pad
  if (Math.abs(x) <= 5.98 && Math.abs(z) <= 4.98) {
    return 0.0;
  }

  // 2. Polyhouse front concrete sloped access ramp (x in [-1.35, 1.35], z in [4.98, 8.95])
  if (Math.abs(x) <= 1.38 && z > 4.98 && z <= RAMP_END_Z + 0.1) {
    const t = THREE.MathUtils.clamp((z - RAMP_START_Z) / (RAMP_END_Z - RAMP_START_Z), 0, 1);
    return THREE.MathUtils.lerp(0.0, ROAD_VALLEY_Y, t);
  }

  // 3. Mega FPO Packhouse concrete interior slab & front dock ramps
  const slabMinX = WH_WORLD_X - WH_W / 2 - 1.4;
  const slabMaxX = WH_WORLD_X + WH_W / 2 + 1.4;
  const slabMinZ = WH_WORLD_Z - WH_D / 2 - 1.0;
  if (x >= slabMinX && x <= slabMaxX && z >= slabMinZ && z <= WH_SLAB_FRONT_WORLD_Z) {
    return WH_FLOOR_WORLD_Y;
  }
  if (
    x >= WH_COLD_DOOR_WORLD_X - 4.0 &&
    x <= WH_BAY2_WORLD_X + 2.4 &&
    z > WH_SLAB_FRONT_WORLD_Z &&
    z <= WH_RAMP_FOOT_WORLD_Z + 0.25
  ) {
    const t = THREE.MathUtils.clamp(
      (WH_RAMP_FOOT_WORLD_Z - z) / (WH_RAMP_FOOT_WORLD_Z - WH_SLAB_FRONT_WORLD_Z),
      0,
      1,
    );
    return THREE.MathUtils.lerp(ROAD_VALLEY_Y, WH_FLOOR_WORLD_Y, t);
  }

  // 4. Valley floor / paved farm-to-FPO road
  return ROAD_VALLEY_Y;
}

function createPavedAsphaltRoadTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Rich weathered farm asphalt / brushed concrete surface
  ctx.fillStyle = '#39403c';
  ctx.fillRect(0, 0, w, h);

  // Subtle aggregate grain + worn dual tire sheen
  let s = 54321;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 2200; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const lum = 46 + Math.floor(rnd() * 34);
    ctx.fillStyle = `rgb(${lum},${lum + 3},${lum + 1})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle darker compacted wheel paths
  for (const cx of [74, 182]) {
    const g = ctx.createLinearGradient(cx - 26, 0, cx + 26, 0);
    g.addColorStop(0, 'rgba(22, 26, 24, 0)');
    g.addColorStop(0.5, 'rgba(22, 26, 24, 0.28)');
    g.addColorStop(1, 'rgba(22, 26, 24, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 26, 0, 52, h);
  }

  // Crisp solid white shoulder edge stripes
  ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
  ctx.fillRect(14, 0, 7, h);
  ctx.fillRect(w - 21, 0, 7, h);

  // Dashed safety amber center lane markings
  ctx.fillStyle = 'rgba(250, 204, 21, 0.78)';
  for (let y = 16; y < h; y += 64) {
    ctx.fillRect(w / 2 - 3, y, 6, 32);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createRampConcreteTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9aa39e';
  ctx.fillRect(0, 0, 256, 256);

  // Anti-slip horizontal brushed safety grooves
  ctx.fillStyle = 'rgba(51, 65, 85, 0.22)';
  for (let y = 6; y < 256; y += 14) {
    ctx.fillRect(14, y, 228, 3);
  }
  // Yellow safety edge curbs
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 12, 256);
  ctx.fillRect(244, 0, 12, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

/**
 * Builds the continuous paved Farm-to-FPO Road:
 *   1. Polyhouse Front Concrete Landing & Sloped Access Ramp with Retaining Walls & Galvanized Handrails
 *   2. Smooth Ribbon-Extruded Paved Asphalt Farm Road with Painted Lane Markings & Raised Concrete Kerbs
 *   3. FPO Cold-Room & Staff Door Paved Forecourt Apron & Concrete Entry Ramp
 */
export function buildPavedFarmToFpoRoad(params: {
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): { group: THREE.Group; roadPathLamps: THREE.Vector3[] } {
  const { anisotropy, disposables } = params;
  const group = new THREE.Group();
  const roadPathLamps: THREE.Vector3[] = [];

  const roadTex = createPavedAsphaltRoadTexture(anisotropy, disposables);
  const rampTex = createRampConcreteTexture(anisotropy, disposables);

  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.86,
    metalness: 0.05,
  });
  const kerbMat = new THREE.MeshStandardMaterial({
    color: 0xb4bdb8,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rampMat = new THREE.MeshStandardMaterial({
    map: rampTex,
    roughness: 0.84,
    metalness: 0.06,
  });
  const concreteWallMat = new THREE.MeshStandardMaterial({
    color: 0x7a837e,
    roughness: 0.9,
    metalness: 0.04,
  });
  const railSteelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.34,
    metalness: 0.84,
  });

  // -------------------------------------------------------------------------
  // 1. POLYHOUSE FRONT CONCRETE LANDING & SLOPED ACCESS RAMP (y = 0 -> -1.215)
  // -------------------------------------------------------------------------
  const rampWidth = 2.35;
  const landingGeo = new THREE.BoxGeometry(rampWidth, 0.08, 1.05);
  const landingMesh = new THREE.Mesh(landingGeo, rampMat);
  landingMesh.position.set(0, -0.036, 4.58);
  landingMesh.receiveShadow = true;
  group.add(landingMesh);

  // Solid sloped concrete ramp prism extending cleanly from z = 4.95 (y=0) to z = 8.95 (y=-1.215)
  const rampLen = RAMP_END_Z - RAMP_START_Z; // 4.0m
  const rampDrop = Math.abs(ROAD_VALLEY_Y); // 1.215m
  const rampSideShape = new THREE.Shape();
  rampSideShape.moveTo(0, 0);
  rampSideShape.lineTo(rampLen, 0);
  rampSideShape.lineTo(0, rampDrop);
  rampSideShape.closePath();
  const rampSolidGeo = new THREE.ExtrudeGeometry(rampSideShape, {
    depth: rampWidth,
    bevelEnabled: false,
  });
  // Rotate so X->Z (length along +Z), Y stays up, extrusion spans X in [-rampWidth/2, +rampWidth/2]
  rampSolidGeo.rotateY(-Math.PI / 2);
  rampSolidGeo.translate(rampWidth * 0.5, ROAD_VALLEY_Y, RAMP_START_Z);
  const rampSolidMesh = new THREE.Mesh(rampSolidGeo, concreteWallMat);
  rampSolidMesh.castShadow = true;
  rampSolidMesh.receiveShadow = true;
  group.add(rampSolidMesh);

  // Textured brushed concrete top walking surface seated flush atop the sloped ramp
  const slopeHyp = Math.hypot(rampLen, rampDrop);
  const slopePitch = Math.atan2(rampDrop, rampLen);
  const rampDeckGeo = new THREE.PlaneGeometry(rampWidth - 0.06, slopeHyp + 0.08);
  const rampDeckMesh = new THREE.Mesh(rampDeckGeo, rampMat);
  rampDeckMesh.rotation.x = -Math.PI / 2 + slopePitch;
  rampDeckMesh.position.set(0, ROAD_VALLEY_Y * 0.5 + 0.008, (RAMP_START_Z + RAMP_END_Z) * 0.5);
  rampDeckMesh.receiveShadow = true;
  group.add(rampDeckMesh);

  // Galvanized steel safety handrails along both edges of the concrete entry ramp
  const railPostGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.92, 8);
  const railBarGeo = new THREE.CylinderGeometry(0.02, 0.02, slopeHyp + 0.12, 8);
  railBarGeo.rotateX(Math.PI / 2 + slopePitch);
  for (const side of [-1, 1]) {
    const rx = side * (rampWidth * 0.5 - 0.06);
    for (let s = 0; s <= 3; s++) {
      const f = s / 3;
      const pz = THREE.MathUtils.lerp(RAMP_START_Z + 0.08, RAMP_END_Z - 0.08, f);
      const py = THREE.MathUtils.lerp(0.0, ROAD_VALLEY_Y, f);
      const post = new THREE.Mesh(railPostGeo, railSteelMat);
      post.position.set(rx, py + 0.46, pz);
      post.castShadow = true;
      group.add(post);
    }
    const topRail = new THREE.Mesh(railBarGeo, railSteelMat);
    topRail.position.set(rx, ROAD_VALLEY_Y * 0.5 + 0.9, (RAMP_START_Z + RAMP_END_Z) * 0.5);
    const midRail = new THREE.Mesh(railBarGeo, railSteelMat);
    midRail.position.set(rx, ROAD_VALLEY_Y * 0.5 + 0.5, (RAMP_START_Z + RAMP_END_Z) * 0.5);
    group.add(topRail, midRail);
  }

  // -------------------------------------------------------------------------
  // 2. CURVED PAVED ASPHALT ROAD RIBBON + RAISED CONCRETE KERBS
  // -------------------------------------------------------------------------
  const curvePts = FARM_ROAD_CONTROL_POINTS.map(([x, z]) => new THREE.Vector3(x, ROAD_VALLEY_Y, z));
  const roadCurve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.45);
  const samples = 96;
  const roadHalfW = 1.75; // 3.5m wide commercial paved farm-to-FPO haul road
  const kerbW = 0.16;
  const kerbH = 0.085;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const kerbPtsL: THREE.Vector3[] = [];
  const kerbPtsR: THREE.Vector3[] = [];
  const sampledCenters: THREE.Vector3[] = [];

  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const p = roadCurve.getPoint(u);
    const tan = roadCurve.getTangent(u).normalize();
    // Right-hand perpendicular in XZ plane
    const rightX = -tan.z;
    const rightZ = tan.x;

    sampledCenters.push(p);
    kerbPtsL.push(new THREE.Vector3(p.x - rightX * (roadHalfW + kerbW * 0.45), ROAD_VALLEY_Y + kerbH * 0.45, p.z - rightZ * (roadHalfW + kerbW * 0.45)));
    kerbPtsR.push(new THREE.Vector3(p.x + rightX * (roadHalfW + kerbW * 0.45), ROAD_VALLEY_Y + kerbH * 0.45, p.z + rightZ * (roadHalfW + kerbW * 0.45)));

    // Left edge vertex
    positions.push(p.x - rightX * roadHalfW, ROAD_VALLEY_Y + 0.012, p.z - rightZ * roadHalfW);
    normals.push(0, 1, 0);
    uvs.push(0, u);
    // Right edge vertex
    positions.push(p.x + rightX * roadHalfW, ROAD_VALLEY_Y + 0.012, p.z + rightZ * roadHalfW);
    normals.push(0, 1, 0);
    uvs.push(1, u);

    if (i < samples) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }

    // Export evenly spaced solar bollard lamp anchors along both road edges
    if (i > 4 && i < samples - 4 && i % 10 === 0) {
      const side = (i / 10) % 2 === 0 ? 1 : -1;
      roadPathLamps.push(
        new THREE.Vector3(
          p.x + rightX * side * (roadHalfW + 0.42),
          -1.24,
          p.z + rightZ * side * (roadHalfW + 0.42),
        ),
      );
    }
  }

  const roadRibbonGeo = new THREE.BufferGeometry();
  roadRibbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadRibbonGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  roadRibbonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadRibbonGeo.setIndex(indices);
  const roadRibbonMesh = new THREE.Mesh(roadRibbonGeo, roadMat);
  roadRibbonMesh.receiveShadow = true;
  group.add(roadRibbonMesh);

  // Continuous raised concrete kerb rails flanking both road edges
  const kerbCurveL = new THREE.CatmullRomCurve3(kerbPtsL);
  const kerbCurveR = new THREE.CatmullRomCurve3(kerbPtsR);
  const kerbGeoL = new THREE.TubeGeometry(kerbCurveL, 84, kerbW * 0.48, 6, false);
  const kerbGeoR = new THREE.TubeGeometry(kerbCurveR, 84, kerbW * 0.48, 6, false);
  const kerbMeshL = new THREE.Mesh(kerbGeoL, kerbMat);
  const kerbMeshR = new THREE.Mesh(kerbGeoR, kerbMat);
  kerbMeshL.receiveShadow = true;
  kerbMeshR.receiveShadow = true;
  group.add(kerbMeshL, kerbMeshR);

  // -------------------------------------------------------------------------
  // 3. FPO FRONT PAVED FORECOURT APRON & COLD-ROOM / STAFF DOOR ACCESS RAMP
  // -------------------------------------------------------------------------
  // Wide commercial paved concrete plaza uniting road arrival with Cold-Room Door, Staff Door & Dual Loading Bays
  const fpoPlazaGeo = new THREE.BoxGeometry(29.5, 0.04, 8.4);
  const fpoPlaza = new THREE.Mesh(fpoPlazaGeo, concreteWallMat);
  fpoPlaza.position.set(WH_WORLD_X + 0.5, ROAD_VALLEY_Y - 0.005, WH_RAMP_FOOT_WORLD_Z + 3.8);
  fpoPlaza.receiveShadow = true;
  group.add(fpoPlaza);

  // Sloped concrete ramp climbing smoothly from valley plaza (z = WH_RAMP_FOOT_WORLD_Z) to FPO slab (z = WH_SLAB_FRONT_WORLD_Z)
  const fpoRampLen = WH_RAMP_FOOT_WORLD_Z - WH_SLAB_FRONT_WORLD_Z; // 2.0m
  const fpoRampRise = WH_FLOOR_WORLD_Y - ROAD_VALLEY_Y; // +0.255m
  const fpoRampW = 13.8; // Spans generously across both Cold-Room Door (-39.0) and Staff Entry Door (-31.7)
  const fpoRampHyp = Math.hypot(fpoRampLen, fpoRampRise);
  const fpoRampPitch = Math.atan2(fpoRampRise, fpoRampLen);
  const fpoRampGeo = new THREE.BoxGeometry(fpoRampW, 0.06, fpoRampHyp + 0.08);
  const fpoRampMesh = new THREE.Mesh(fpoRampGeo, rampMat);
  fpoRampMesh.rotation.x = fpoRampPitch;
  fpoRampMesh.position.set(
    (WH_COLD_DOOR_WORLD_X + WH_STAFF_DOOR_WORLD_X) * 0.5 - 0.4,
    (ROAD_VALLEY_Y + WH_FLOOR_WORLD_Y) * 0.5 - 0.02,
    (WH_SLAB_FRONT_WORLD_Z + WH_RAMP_FOOT_WORLD_Z) * 0.5,
  );
  fpoRampMesh.receiveShadow = true;
  group.add(fpoRampMesh);

  disposables.push(
    roadMat,
    kerbMat,
    rampMat,
    concreteWallMat,
    railSteelMat,
    landingGeo,
    rampSolidGeo,
    rampDeckGeo,
    railPostGeo,
    railBarGeo,
    roadRibbonGeo,
    kerbGeoL,
    kerbGeoR,
    fpoPlazaGeo,
    fpoRampGeo,
  );

  return { group, roadPathLamps };
}
