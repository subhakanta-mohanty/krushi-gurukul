import * as THREE from 'three';

export interface StrawberryPlantEntry {
  id: string;
  bedIndex: number;
  slotIndex: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  phaseOffset: number;
  baseScale: number;
  foliageGroup: THREE.Group;
  leaves: Array<{ mesh: THREE.Mesh; baseRotX: number }>;
  flowersGroup: THREE.Group;
  fruitsGroup: THREE.Group;
  cropKind: 'strawberry';
}

export interface StrawberryTabletopRig {
  racksGroup: THREE.Group;
  plantsGroup: THREE.Group;
  rootsGroup: THREE.Group;
  plantEntries: StrawberryPlantEntry[];
  update: (
    growthProgress: number,
    irrigationActive: boolean,
    elapsed: number,
    showRoots?: boolean,
    rootOxygenPct?: number,
    healthState?: string,
  ) => void;
}

const _tmpColor = new THREE.Color();
const _rootDummy = new THREE.Object3D();

/**
 * Builds a compact, shallow, fibrous strawberry adventitious root system (Fragaria × ananassa)
 * confined strictly inside the 21.5cm × 10.2cm coco-peat grow slab (max radius 7.4cm X, 9.2cm Z, depth 7.6cm).
 */
function createFibrousStrawberryRootGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const addTaperedStrand = (
    pts: THREE.Vector3[],
    rStart: number,
    rEnd: number,
    radialSegs: number,
  ) => {
    const baseVertex = positions.length / 3;
    const rings = pts.length;
    const up = new THREE.Vector3(0, 1, 0);
    const alt = new THREE.Vector3(1, 0, 0);
    const tangent = new THREE.Vector3();
    const binorm = new THREE.Vector3();
    const norm = new THREE.Vector3();

    for (let i = 0; i < rings; i++) {
      const t = i / (rings - 1);
      const r = THREE.MathUtils.lerp(rStart, rEnd, t);
      if (i === 0) tangent.subVectors(pts[1], pts[0]).normalize();
      else if (i === rings - 1) tangent.subVectors(pts[i], pts[i - 1]).normalize();
      else tangent.subVectors(pts[i + 1], pts[i - 1]).normalize();

      const ref = Math.abs(tangent.dot(up)) > 0.92 ? alt : up;
      binorm.crossVectors(tangent, ref).normalize();
      norm.crossVectors(binorm, tangent).normalize();

      for (let s = 0; s < radialSegs; s++) {
        const a = (s / radialSegs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = norm.x * ca + binorm.x * sa;
        const ny = norm.y * ca + binorm.y * sa;
        const nz = norm.z * ca + binorm.z * sa;
        positions.push(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r);
        normals.push(nx, ny, nz);
      }
    }

    for (let i = 0; i < rings - 1; i++) {
      for (let s = 0; s < radialSegs; s++) {
        const next = (s + 1) % radialSegs;
        const a = baseVertex + i * radialSegs + s;
        const b = baseVertex + i * radialSegs + next;
        const c = baseVertex + (i + 1) * radialSegs + s;
        const d = baseVertex + (i + 1) * radialSegs + next;
        indices.push(a, c, b, b, c, d);
      }
    }
  };

  // 16 primary adventitious fibrous roots fanning shallowly & laterally from the basal crown
  const primaryCount = 16;
  for (let i = 0; i < primaryCount; i++) {
    const angle = (i / primaryCount) * Math.PI * 2 + (rand() - 0.5) * 0.28;
    const isOuter = i % 2 === 0;
    const spreadX = (isOuter ? 0.056 : 0.036) + rand() * 0.016; // max <= 0.072m (slab half-width = 0.107m)
    const spreadZ = (isOuter ? 0.072 : 0.044) + rand() * 0.018; // max <= 0.090m along bag length
    const depth = (isOuter ? 0.054 : 0.068) + rand() * 0.012; // max <= 0.080m (slab height = 0.102m)
    const cx = Math.cos(angle);
    const sz = Math.sin(angle);

    const p0 = new THREE.Vector3(cx * 0.008, 0.0, sz * 0.008);
    const p1 = new THREE.Vector3(
      cx * spreadX * 0.42 + (rand() - 0.5) * 0.006,
      -depth * 0.28,
      sz * spreadZ * 0.42 + (rand() - 0.5) * 0.006,
    );
    const p2 = new THREE.Vector3(
      cx * spreadX * 0.78 + (rand() - 0.5) * 0.008,
      -depth * 0.68,
      sz * spreadZ * 0.78 + (rand() - 0.5) * 0.008,
    );
    const p3 = new THREE.Vector3(cx * spreadX, -depth, sz * spreadZ);

    addTaperedStrand([p0, p1, p2, p3], 0.0026, 0.0006, 5);

    // 2 fine lateral feeder rootlets branching off each primary fibrous root
    for (let b = 0; b < 2; b++) {
      const origin = b === 0 ? p1 : p2;
      const bAngle = angle + (b === 0 ? 0.62 : -0.58) + (rand() - 0.5) * 0.35;
      const bLen = 0.018 + rand() * 0.016;
      const bx = Math.max(-0.076, Math.min(0.076, origin.x + Math.cos(bAngle) * bLen));
      const bz = Math.max(-0.094, Math.min(0.094, origin.z + Math.sin(bAngle) * bLen));
      const by = Math.max(-0.08, origin.y - (0.01 + rand() * 0.016));
      const mid = new THREE.Vector3(
        (origin.x + bx) * 0.5,
        (origin.y + by) * 0.5 - 0.003,
        (origin.z + bz) * 0.5,
      );
      addTaperedStrand([origin, mid, new THREE.Vector3(bx, by, bz)], 0.0013, 0.00035, 4);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function createStrawberrySkinTexture(
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Smooth vertical gradient (slightly lighter near shoulder, richer toward tip)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#f3f4f6');
  grad.addColorStop(0.22, '#ffffff');
  grad.addColorStop(0.85, '#e8e8e8');
  grad.addColorStop(1, '#d4d4d4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle recessed dimples + golden strawberry achenes (seeds) in staggered phyllotaxis rows
  const rows = 9;
  const cols = 10;
  for (let r = 1; r < rows; r++) {
    const y = (r / rows) * h;
    const xOffset = r % 2 === 0 ? 0 : (w / cols) * 0.5;
    for (let c = 0; c < cols; c++) {
      const x = ((c / cols) * w + xOffset) % w;
      // Soft darker dimple halo
      ctx.fillStyle = 'rgba(40, 10, 10, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x, y, 2.2, 3.0, 0, 0, Math.PI * 2);
      ctx.fill();
      // Golden achene seed
      ctx.fillStyle = '#e8c468';
      ctx.beginPath();
      ctx.ellipse(x, y + 0.4, 1.15, 1.75, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  disposables.push(tex);
  return tex;
}

function createCoirSubstrateTexture(
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4e331f';
  ctx.fillRect(0, 0, size, size);

  // Granular coco-peat pith + short golden-brown coir fibers
  let seed = 4132;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 2.4;
    const pick = rand();
    ctx.fillStyle = pick < 0.35 ? '#3b2414' : pick < 0.72 ? '#614027' : '#7b5435';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const a = rand() * Math.PI * 2;
    const len = 4 + rand() * 8;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(148, 104, 62, 0.55)' : 'rgba(48, 28, 14, 0.5)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  disposables.push(tex);
  return tex;
}

function createConicalBerryGeometry(): THREE.LatheGeometry {
  // Heart/conical strawberry silhouette (pointed tip at bottom y = -0.024, plump shoulder at y = +0.015)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.024),
    new THREE.Vector2(0.0055, -0.020),
    new THREE.Vector2(0.0125, -0.011),
    new THREE.Vector2(0.0175, 0.001),
    new THREE.Vector2(0.0195, 0.010),
    new THREE.Vector2(0.0165, 0.017),
    new THREE.Vector2(0.009, 0.020),
    new THREE.Vector2(0.0, 0.019),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

function createSerratedLeafletGeometry(width: number, length: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  // Left toothed edge (characteristic serrated strawberry leaflet)
  shape.lineTo(-width * 0.36, length * 0.22);
  shape.lineTo(-width * 0.26, length * 0.27);
  shape.lineTo(-width * 0.52, length * 0.48);
  shape.lineTo(-width * 0.40, length * 0.54);
  shape.lineTo(-width * 0.46, length * 0.74);
  shape.lineTo(-width * 0.28, length * 0.80);
  shape.lineTo(-width * 0.20, length * 0.94);
  shape.lineTo(0, length);
  // Right toothed edge
  shape.lineTo(width * 0.20, length * 0.94);
  shape.lineTo(width * 0.28, length * 0.80);
  shape.lineTo(width * 0.46, length * 0.74);
  shape.lineTo(width * 0.40, length * 0.54);
  shape.lineTo(width * 0.52, length * 0.48);
  shape.lineTo(width * 0.26, length * 0.27);
  shape.lineTo(width * 0.36, length * 0.22);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 1);
  // Lay flat along +Z and add subtle natural cup & arch curvature
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const zn = Math.max(0, Math.min(1, -z / Math.max(0.001, length)));
    const archY = Math.sin(zn * Math.PI) * 0.011 - zn * zn * 0.014;
    const cupY = Math.abs(x) * 0.14;
    pos.setY(i, archY + cupY);
  }
  geo.computeVertexNormals();
  return geo;
}

function createStarSepalGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const spikes = 5;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 0.0185 : 0.0065;
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function buildStrawberryTabletopSystem(params: {
  bedXs: readonly number[];
  plantZs: readonly number[];
  foliageMat: THREE.MeshPhysicalMaterial;
  crownMat: THREE.MeshPhysicalMaterial;
  plantHitGeo: THREE.BufferGeometry;
  plantHitMat: THREE.Material;
  disposables: Array<{ dispose: () => void }>;
}): StrawberryTabletopRig {
  const { bedXs, plantZs, foliageMat, crownMat, plantHitGeo, plantHitMat, disposables } = params;

  const racksGroup = new THREE.Group();
  const plantsGroup = new THREE.Group();
  const rootsGroup = new THREE.Group();
  const coirCoresGroup = new THREE.Group();
  rootsGroup.add(coirCoresGroup);
  const plantEntries: StrawberryPlantEntry[] = [];
  const rootPositions: Array<{ x: number; z: number; yaw: number }> = [];
  const leachateDrops: Array<{ mesh: THREE.Mesh; bx: number; phase: number }> = [];
  const leachateMenisci: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];

  // Shared materials
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xa6b2bd,
    roughness: 0.34,
    metalness: 0.82,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    roughness: 0.48,
    metalness: 0.65,
  });
  const whiteGutterMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });
  const polySlabWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.46,
    metalness: 0.04,
  });
  const polySlabBlackMat = new THREE.MeshStandardMaterial({
    color: 0x1e242a,
    roughness: 0.72,
    metalness: 0.05,
  });
  const coirTex = createCoirSubstrateTexture(disposables);
  const coirMat = new THREE.MeshStandardMaterial({
    map: coirTex,
    color: 0x8c6342,
    roughness: 0.94,
    metalness: 0.0,
  });
  const coirCoreMat = new THREE.MeshStandardMaterial({
    map: coirTex,
    color: 0x6b4428,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const fibrousRootMat = new THREE.MeshStandardMaterial({
    color: 0xf4ecd9,
    emissive: 0x2a2416,
    emissiveIntensity: 0.24,
    roughness: 0.68,
    metalness: 0.02,
  });
  const dripLineMat = new THREE.MeshStandardMaterial({
    color: 0x181c20,
    roughness: 0.44,
    metalness: 0.12,
  });
  const arrowStakeMat = new THREE.MeshStandardMaterial({
    color: 0x262c32,
    roughness: 0.5,
    metalness: 0.15,
  });
  const leachatePipeMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ec,
    roughness: 0.32,
    metalness: 0.08,
  });
  const leachateDropMat = new THREE.MeshPhysicalMaterial({
    color: 0x99d9ea,
    roughness: 0.08,
    metalness: 0.0,
    transmission: 0.72,
    transparent: true,
    opacity: 0.85,
  });
  const trussWireMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4ee,
    roughness: 0.22,
    metalness: 0.92,
  });
  const pcEmitterMat = new THREE.MeshStandardMaterial({
    color: 0x6b3a1e,
    roughness: 0.36,
    metalness: 0.12,
  });
  const sightCupGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f7ff,
    roughness: 0.08,
    metalness: 0.02,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const sightCupLiquidMat = new THREE.MeshPhysicalMaterial({
    color: 0xd97706,
    emissive: 0x92400e,
    emissiveIntensity: 0.18,
    roughness: 0.12,
    transparent: true,
    opacity: 0.72,
  });
  const wetCoirHaloMat = new THREE.MeshPhysicalMaterial({
    color: 0x241309,
    roughness: 0.18,
    metalness: 0.02,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
    transparent: true,
    opacity: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const crownWoodyMat = new THREE.MeshStandardMaterial({
    color: 0x5c3c24,
    roughness: 0.88,
    metalness: 0.02,
  });
  const petioleMat = new THREE.MeshStandardMaterial({
    color: 0x457d3b,
    roughness: 0.68,
    metalness: 0.02,
  });
  const runnerMat = new THREE.MeshStandardMaterial({
    color: 0x7b563c,
    roughness: 0.72,
    metalness: 0.02,
  });
  const sepalMat = new THREE.MeshStandardMaterial({
    color: 0x2c6e34,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const blossomPetalMat = new THREE.MeshStandardMaterial({
    color: 0xfdfefe,
    emissive: 0x1e293b,
    emissiveIntensity: 0.06,
    roughness: 0.4,
    side: THREE.DoubleSide,
  });
  const blossomCenterMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x713f12,
    emissiveIntensity: 0.12,
    roughness: 0.42,
  });

  const berrySkinTex = createStrawberrySkinTexture(disposables);
  const berryMats: [
    THREE.MeshPhysicalMaterial,
    THREE.MeshPhysicalMaterial,
    THREE.MeshPhysicalMaterial,
  ] = [
    new THREE.MeshPhysicalMaterial({
      color: 0xc81d25,
      map: berrySkinTex,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
    }),
    new THREE.MeshPhysicalMaterial({
      color: 0xe3554b,
      map: berrySkinTex,
      roughness: 0.22,
      metalness: 0.02,
      clearcoat: 0.78,
      clearcoatRoughness: 0.18,
    }),
    new THREE.MeshPhysicalMaterial({
      color: 0x97be6e,
      map: berrySkinTex,
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 0.52,
      clearcoatRoughness: 0.26,
    }),
  ];

  // Shared geometries for elevated tabletop racks (y = 0 grounded -> gutter at y = 0.85, slab top at y = 0.975)
  const GUTTER_Y = 0.855;
  const SLAB_TOP_Y = 0.975;
  const ROW_LEN = 6.96;

  const legGeo = new THREE.CylinderGeometry(0.015, 0.016, 0.88, 8);
  const footPlateGeo = new THREE.BoxGeometry(0.075, 0.014, 0.075);
  const crossTieGeo = new THREE.BoxGeometry(0.28, 0.02, 0.02);
  const topCradleGeo = new THREE.BoxGeometry(0.29, 0.024, 0.036);
  const gutterBottomGeo = new THREE.BoxGeometry(0.26, 0.018, ROW_LEN);
  const gutterSideGeo = new THREE.BoxGeometry(0.014, 0.068, ROW_LEN);
  const gutterCapGeo = new THREE.BoxGeometry(0.268, 0.072, 0.018);

  const slabWhiteGeo = new THREE.BoxGeometry(0.215, 0.102, 2.22);
  const slabBlackSeamGeo = new THREE.BoxGeometry(0.218, 0.018, 2.22);
  const coirCoreGeo = new THREE.BoxGeometry(0.194, 0.086, 2.16);
  const coirPocketGeo = new THREE.CylinderGeometry(0.048, 0.044, 0.014, 12);
  const fibrousRootGeo = createFibrousStrawberryRootGeometry();

  const lateralDripGeo = new THREE.CylinderGeometry(0.0085, 0.0085, ROW_LEN + 0.06, 8);
  lateralDripGeo.rotateX(Math.PI / 2);
  const riserPipeGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.92, 8);
  const stakePinGeo = new THREE.CylinderGeometry(0.0032, 0.0022, 0.085, 6);
  const spaghettiCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.076, 0.044, 0),
    new THREE.Vector3(0.068, 0.078, 0.01),
    new THREE.Vector3(0.045, 0.066, 0.016),
    new THREE.Vector3(0.034, 0.022, 0.012),
  ]);
  const spaghettiTubeGeo = new THREE.TubeGeometry(spaghettiCurve, 10, 0.0028, 5, false);

  const spoutGeo = new THREE.CylinderGeometry(0.013, 0.011, 0.15, 8);
  const dropGeo = new THREE.SphereGeometry(0.008, 6, 6);
  const leachateHeaderLen = Math.abs(bedXs[bedXs.length - 1] - bedXs[0]) + 0.7;
  const leachateHeaderGeo = new THREE.CylinderGeometry(0.024, 0.024, leachateHeaderLen, 10);
  leachateHeaderGeo.rotateZ(Math.PI / 2);

  // Micro-hardware geometries: stainless truss-support wires, gutter-edge clips, PC drip emitters, leachate sight-cups & wet coir halos
  const trussWireGeo = new THREE.CylinderGeometry(0.0022, 0.0022, ROW_LEN + 0.04, 6);
  trussWireGeo.rotateX(Math.PI / 2);
  const trussClipGeo = new THREE.BoxGeometry(0.042, 0.014, 0.016);
  const pcEmitterGeo = new THREE.CylinderGeometry(0.012, 0.011, 0.016, 10);
  pcEmitterGeo.rotateZ(Math.PI / 2);
  const sightCupGeo = new THREE.CylinderGeometry(0.036, 0.031, 0.105, 14, 1, true);
  const sightCupBottomGeo = new THREE.CircleGeometry(0.031, 14);
  sightCupBottomGeo.rotateX(-Math.PI / 2);
  const sightCupRingGeo = new THREE.TorusGeometry(0.035, 0.002, 5, 16);
  sightCupRingGeo.rotateX(Math.PI / 2);
  const sightCupLiquidGeo = new THREE.CylinderGeometry(0.031, 0.029, 0.078, 12);
  const wetCoirHaloGeo = new THREE.RingGeometry(0.008, 0.038, 14);
  wetCoirHaloGeo.rotateX(-Math.PI / 2);
  const stolonNodeGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 7);

  // Shared botanical geometries for Strawberry plants
  const crownGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.034, 8);
  const petioleGeo = new THREE.CylinderGeometry(0.0026, 0.0036, 0.125, 6);
  const leafletCenterGeo = createSerratedLeafletGeometry(0.068, 0.094);
  const leafletSideGeo = createSerratedLeafletGeometry(0.056, 0.076);
  const flowerStemGeo = new THREE.CylinderGeometry(0.002, 0.0025, 0.12, 5);
  const blossomPetalGeo = createSerratedLeafletGeometry(0.014, 0.021);
  const blossomCenterGeo = new THREE.SphereGeometry(0.0068, 8, 6);
  const berryGeo = createConicalBerryGeometry();
  const sepalGeo = createStarSepalGeometry();

  // Arching fruit truss peduncle that hangs over the white gutter edge
  const trussArchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.028, 0),
    new THREE.Vector3(0.062, 0.088, 0.012),
    new THREE.Vector3(0.128, 0.042, 0.022),
    new THREE.Vector3(0.158, -0.055, 0.025),
  ]);
  const trussPeduncleGeo = new THREE.TubeGeometry(trussArchCurve, 12, 0.0028, 5, false);

  const runnerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.022, 0),
    new THREE.Vector3(0.08, 0.045, 0.06),
    new THREE.Vector3(0.145, -0.045, 0.11),
    new THREE.Vector3(0.175, -0.14, 0.13),
  ]);
  const runnerGeo = new THREE.TubeGeometry(runnerCurve, 10, 0.0019, 5, false);
  const daughterBudGeo = new THREE.SphereGeometry(0.011, 6, 6);

  // Shared horizontal leachate return collector at front (+z) end of rows
  const leachateHeader = new THREE.Mesh(leachateHeaderGeo, leachatePipeMat);
  leachateHeader.position.set(0, 0.71, 3.55);
  leachateHeader.castShadow = true;
  racksGroup.add(leachateHeader);

  // Leachate downpipe back to floor drain on right side
  const headerDownpipeGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.71, 10);
  const headerDownpipe = new THREE.Mesh(headerDownpipeGeo, leachatePipeMat);
  headerDownpipe.position.set(bedXs[bedXs.length - 1] + 0.32, 0.355, 3.55);
  racksGroup.add(headerDownpipe);

  const supportZs = [-3.22, -1.08, 1.08, 3.22];
  const slabZs = [-2.28, 0.0, 2.28];

  bedXs.forEach((bx, bedIndex) => {
    const rowGroup = new THREE.Group();
    rowGroup.position.x = bx;

    // 4 Galvanized A-Frame legs per gutter row grounded flush at y = 0
    supportZs.forEach((sz) => {
      const leftLeg = new THREE.Mesh(legGeo, steelMat);
      leftLeg.position.set(-0.145, 0.43, sz);
      leftLeg.rotation.z = -0.12;
      leftLeg.castShadow = true;

      const rightLeg = new THREE.Mesh(legGeo, steelMat);
      rightLeg.position.set(0.145, 0.43, sz);
      rightLeg.rotation.z = 0.12;
      rightLeg.castShadow = true;

      const leftFoot = new THREE.Mesh(footPlateGeo, darkSteelMat);
      leftFoot.position.set(-0.195, 0.007, sz);
      const rightFoot = new THREE.Mesh(footPlateGeo, darkSteelMat);
      rightFoot.position.set(0.195, 0.007, sz);

      const crossTie = new THREE.Mesh(crossTieGeo, steelMat);
      crossTie.position.set(0, 0.34, sz);

      const cradle = new THREE.Mesh(topCradleGeo, darkSteelMat);
      cradle.position.set(0, GUTTER_Y - 0.015, sz);

      rowGroup.add(leftLeg, rightLeg, leftFoot, rightFoot, crossTie, cradle);
    });

    // White UV-reflective steel drainage trough (bottom + 2 lips + 2 end caps)
    const gutterBottom = new THREE.Mesh(gutterBottomGeo, whiteGutterMat);
    gutterBottom.position.set(0, GUTTER_Y, 0);
    gutterBottom.castShadow = true;
    gutterBottom.receiveShadow = true;

    const gutterLeft = new THREE.Mesh(gutterSideGeo, whiteGutterMat);
    gutterLeft.position.set(-0.126, GUTTER_Y + 0.032, 0);
    gutterLeft.castShadow = true;

    const gutterRight = new THREE.Mesh(gutterSideGeo, whiteGutterMat);
    gutterRight.position.set(0.126, GUTTER_Y + 0.032, 0);
    gutterRight.castShadow = true;

    const capBack = new THREE.Mesh(gutterCapGeo, whiteGutterMat);
    capBack.position.set(0, GUTTER_Y + 0.032, -ROW_LEN / 2);
    const capFront = new THREE.Mesh(gutterCapGeo, whiteGutterMat);
    capFront.position.set(0, GUTTER_Y + 0.032, ROW_LEN / 2);

    rowGroup.add(gutterBottom, gutterLeft, gutterRight, capBack, capFront);

    // Stainless steel truss-support wire cables along BOTH sides of every gutter + white plastic edge clips
    [-1, 1].forEach((wireSide) => {
      const wire = new THREE.Mesh(trussWireGeo, trussWireMat);
      wire.position.set(wireSide * 0.152, GUTTER_Y + 0.068, 0);
      rowGroup.add(wire);
      supportZs.forEach((sz) => {
        const clip = new THREE.Mesh(trussClipGeo, whiteGutterMat);
        clip.position.set(wireSide * 0.138, GUTTER_Y + 0.068, sz);
        rowGroup.add(clip);
      });
    });

    // 3 White-over-black poly coco-peat grow slabs seated inside the gutter
    slabZs.forEach((slz) => {
      const slabBlack = new THREE.Mesh(slabBlackSeamGeo, polySlabBlackMat);
      slabBlack.position.set(0, GUTTER_Y + 0.018, slz);

      const slabWhite = new THREE.Mesh(slabWhiteGeo, polySlabWhiteMat);
      slabWhite.position.set(0, GUTTER_Y + 0.072, slz);
      slabWhite.castShadow = true;
      slabWhite.receiveShadow = true;
      slabWhite.renderOrder = 2;

      const coirCore = new THREE.Mesh(coirCoreGeo, coirCoreMat);
      coirCore.position.set(bx, GUTTER_Y + 0.071, slz);
      coirCore.renderOrder = 1;
      coirCoresGroup.add(coirCore);

      rowGroup.add(slabBlack, slabWhite);
    });

    // Elevated 16mm lateral poly drip pipe + back riser connecting down to floor manifold
    const lateralDrip = new THREE.Mesh(lateralDripGeo, dripLineMat);
    lateralDrip.position.set(0.076, SLAB_TOP_Y + 0.044, 0);
    const riser = new THREE.Mesh(riserPipeGeo, dripLineMat);
    riser.position.set(0.076, 0.56, -ROW_LEN / 2 - 0.03);
    rowGroup.add(lateralDrip, riser);

    // Front leachate drainage spout + animated drip drop + translucent graduated EC/Drain % sight-cup
    const spout = new THREE.Mesh(spoutGeo, leachatePipeMat);
    spout.position.set(0, GUTTER_Y - 0.07, ROW_LEN / 2 + 0.06);
    spout.rotation.x = 0.22;
    rowGroup.add(spout);

    const cupZ = ROW_LEN / 2 + 0.075;
    const cupY = GUTTER_Y - 0.235;
    const cupWall = new THREE.Mesh(sightCupGeo, sightCupGlassMat);
    cupWall.position.set(0, cupY, cupZ);
    cupWall.renderOrder = 4;
    const cupBot = new THREE.Mesh(sightCupBottomGeo, leachatePipeMat);
    cupBot.position.set(0, cupY - 0.052, cupZ);
    const cupRim = new THREE.Mesh(sightCupRingGeo, darkSteelMat);
    cupRim.position.set(0, cupY + 0.05, cupZ);
    const cupTick = new THREE.Mesh(sightCupRingGeo, darkSteelMat);
    cupTick.position.set(0, cupY, cupZ);
    cupTick.scale.setScalar(0.97);
    const cupLiquid = new THREE.Mesh(sightCupLiquidGeo, sightCupLiquidMat);
    cupLiquid.position.set(0, cupY - 0.012, cupZ);
    cupLiquid.renderOrder = 3;
    rowGroup.add(cupWall, cupBot, cupRim, cupTick, cupLiquid);
    leachateMenisci.push({ mesh: cupLiquid, baseY: cupY - 0.05, phase: bedIndex * 0.6 });

    const dropMesh = new THREE.Mesh(dropGeo, leachateDropMat);
    dropMesh.position.set(bx, GUTTER_Y - 0.14, cupZ);
    racksGroup.add(dropMesh);
    leachateDrops.push({ mesh: dropMesh, bx, phase: bedIndex * 0.21 });

    // Planting pockets, pressure-compensating button emitters, spaghetti micro-tubes, arrow stakes, wet halos & plants
    plantZs.forEach((pz, slotIndex) => {
      const pocket = new THREE.Mesh(coirPocketGeo, coirMat);
      pocket.position.set(0, SLAB_TOP_Y + 0.004, pz);
      rowGroup.add(pocket);

      // Wet dark-coir moisture halo ring right around the drip stake insertion zone
      const wetHalo = new THREE.Mesh(wetCoirHaloGeo, wetCoirHaloMat);
      wetHalo.position.set(0.022, SLAB_TOP_Y + 0.012, pz + 0.008);
      rowGroup.add(wetHalo);

      // Pressure-compensating button drip emitter snapped into the 16mm overhead lateral
      const emitter = new THREE.Mesh(pcEmitterGeo, pcEmitterMat);
      emitter.position.set(0.076, SLAB_TOP_Y + 0.044, pz);
      rowGroup.add(emitter);

      const spaghetti = new THREE.Mesh(spaghettiTubeGeo, dripLineMat);
      spaghetti.position.set(0, SLAB_TOP_Y, pz);
      rowGroup.add(spaghetti);

      const stake = new THREE.Mesh(stakePinGeo, arrowStakeMat);
      stake.position.set(0.034, SLAB_TOP_Y + 0.015, pz + 0.012);
      stake.rotation.z = 0.18;
      rowGroup.add(stake);

      // Composite 3D Strawberry Plant seated in the coco-peat pocket
      const plantId = `P-${bedIndex + 1}-${slotIndex + 1}`;
      const plantGroup = new THREE.Group();
      plantGroup.position.set(bx, SLAB_TOP_Y + 0.006, pz);

      const hitMesh = new THREE.Mesh(plantHitGeo, plantHitMat);
      hitMesh.position.y = 0.12;
      hitMesh.scale.set(0.95, 0.72, 0.95);
      hitMesh.userData.plantId = plantId;
      plantGroup.add(hitMesh);

      const foliageGroup = new THREE.Group();
      const leaves: Array<{ mesh: THREE.Mesh; baseRotX: number }> = [];

      // Fibrous basal crown
      const crown = new THREE.Mesh(crownGeo, crownWoodyMat);
      crown.position.y = 0.012;
      foliageGroup.add(crown);

      // 7 Serrated Trifoliate Leaves radiating in a lush dome
      const leafCount = 7;
      for (let l = 0; l < leafCount; l++) {
        const angle = (l / leafCount) * Math.PI * 2 + bedIndex * 0.55 + slotIndex * 0.41;
        const isInner = l % 3 === 0;
        const leafHolder = new THREE.Group();
        leafHolder.rotation.y = angle;

        // Petiole stalk tilting outward
        const petiole = new THREE.Mesh(petioleGeo, petioleMat);
        const tilt = isInner ? 0.36 : 0.62;
        petiole.position.set(0, 0.062, -0.028 * (isInner ? 0.75 : 1.15));
        petiole.rotation.x = -tilt;
        leafHolder.add(petiole);

        // Trifoliate leaf blade cluster (1 terminal + 2 lateral serrated leaflets)
        const bladeGroup = new THREE.Group();
        const radius = isInner ? 0.052 : 0.088;
        const liftY = isInner ? 0.122 : 0.095;
        bladeGroup.position.set(0, liftY, -radius);
        const baseRotX = isInner ? -0.18 : 0.22;

        const mat = isInner ? crownMat : foliageMat;
        const centerLeaflet = new THREE.Mesh(leafletCenterGeo, mat);
        centerLeaflet.rotation.x = baseRotX;
        centerLeaflet.castShadow = true;

        const leftLeaflet = new THREE.Mesh(leafletSideGeo, mat);
        leftLeaflet.position.set(-0.022, -0.002, 0.012);
        leftLeaflet.rotation.y = 0.88;
        leftLeaflet.rotation.x = baseRotX + 0.06;
        leftLeaflet.castShadow = true;

        const rightLeaflet = new THREE.Mesh(leafletSideGeo, mat);
        rightLeaflet.position.set(0.022, -0.002, 0.012);
        rightLeaflet.rotation.y = -0.88;
        rightLeaflet.rotation.x = baseRotX + 0.06;
        rightLeaflet.castShadow = true;

        bladeGroup.add(centerLeaflet, leftLeaflet, rightLeaflet);
        leafHolder.add(bladeGroup);
        foliageGroup.add(leafHolder);

        leaves.push({ mesh: centerLeaflet, baseRotX });
      }

      // 3 Delicate 5-petal white strawberry blossoms with golden stamen disks
      const flowersGroup = new THREE.Group();
      for (let f = 0; f < 3; f++) {
        const fa = f * 2.1 + slotIndex * 0.7 + bedIndex * 0.4;
        const fHolder = new THREE.Group();
        fHolder.position.set(Math.cos(fa) * 0.072, 0.125 + (f % 2) * 0.028, Math.sin(fa) * 0.072);

        const fStem = new THREE.Mesh(flowerStemGeo, petioleMat);
        fStem.position.y = -0.056;
        fHolder.add(fStem);

        const blossomHead = new THREE.Group();
        blossomHead.rotation.x = 0.28;
        blossomHead.rotation.y = fa;
        for (let p = 0; p < 5; p++) {
          const petal = new THREE.Mesh(blossomPetalGeo, blossomPetalMat);
          petal.rotation.y = (p / 5) * Math.PI * 2;
          petal.rotation.x = -0.15;
          blossomHead.add(petal);
        }
        const center = new THREE.Mesh(blossomCenterGeo, blossomCenterMat);
        center.position.y = 0.005;
        blossomHead.add(center);

        fHolder.add(blossomHead);
        flowersGroup.add(fHolder);
      }
      foliageGroup.add(flowersGroup);

      // 4 Arching Fruit Trusses cascading over BOTH left (-x) and right (+x) edges of the white gutter
      const fruitsGroup = new THREE.Group();
      const trussConfigs: Array<{ side: -1 | 1; zOff: number; yawJitter: number }> = [
        { side: 1, zOff: -0.045, yawJitter: 0.18 },
        { side: 1, zOff: 0.052, yawJitter: -0.22 },
        { side: -1, zOff: -0.038, yawJitter: -0.16 },
        { side: -1, zOff: 0.048, yawJitter: 0.24 },
      ];
      trussConfigs.forEach((cfg, tIdx) => {
        const truss = new THREE.Group();
        truss.position.set(0, 0.012, cfg.zOff);
        // Flip onto left or right gutter overhang
        truss.rotation.y = (cfg.side === 1 ? 0 : Math.PI) + cfg.yawJitter;

        const peduncle = new THREE.Mesh(trussPeduncleGeo, petioleMat);
        truss.add(peduncle);

        // Primary hanging crimson berry at tip of arching truss
        const primaryMat = berryMats[tIdx % 2 === 0 ? 0 : 1];
        const primaryBerry = new THREE.Mesh(berryGeo, primaryMat);
        primaryBerry.position.set(0.158, -0.072, 0.025);
        primaryBerry.scale.setScalar(1.06 + (tIdx % 2) * 0.08);
        primaryBerry.castShadow = true;
        const primarySepal = new THREE.Mesh(sepalGeo, sepalMat);
        primarySepal.position.set(0.158, -0.051, 0.025);
        primarySepal.scale.setScalar(1.06);
        truss.add(primaryBerry, primarySepal);

        // Secondary berry slightly higher along the arching overhang
        const secMat = berryMats[(tIdx + 1) % 3];
        const secBerry = new THREE.Mesh(berryGeo, secMat);
        secBerry.position.set(0.132, -0.012, -0.008);
        secBerry.scale.setScalar(0.82);
        secBerry.rotation.z = -0.18;
        secBerry.castShadow = true;
        const secSepal = new THREE.Mesh(sepalGeo, sepalMat);
        secSepal.position.set(0.132, 0.004, -0.008);
        secSepal.scale.setScalar(0.82);
        truss.add(secBerry, secSepal);

        // Occasional 3rd small developing green/blush berry
        if (tIdx % 2 === 0) {
          const terBerry = new THREE.Mesh(berryGeo, berryMats[2]);
          terBerry.position.set(0.112, 0.022, 0.042);
          terBerry.scale.setScalar(0.64);
          const terSepal = new THREE.Mesh(sepalGeo, sepalMat);
          terSepal.position.set(0.112, 0.035, 0.042);
          terSepal.scale.setScalar(0.64);
          truss.add(terBerry, terSepal);
        }

        fruitsGroup.add(truss);
      });
      foliageGroup.add(fruitsGroup);

      // Subtle arching stolon runner with daughter plantlet bud on alternating plants
      if ((bedIndex + slotIndex) % 2 === 0) {
        const runnerSide = slotIndex % 2 === 0 ? 1 : -1;
        const runnerGroup = new THREE.Group();
        runnerGroup.rotation.y = runnerSide === 1 ? 0.32 : Math.PI - 0.32;
        const runnerStem = new THREE.Mesh(runnerGeo, runnerMat);
        const stolonNode = new THREE.Mesh(stolonNodeGeo, crownWoodyMat);
        stolonNode.position.set(0.115, 0.008, 0.085);
        stolonNode.rotation.z = 0.6;
        const daughterBud = new THREE.Mesh(daughterBudGeo, crownMat);
        daughterBud.position.set(0.175, -0.145, 0.13);
        runnerGroup.add(runnerStem, stolonNode, daughterBud);
        foliageGroup.add(runnerGroup);
      }

      plantGroup.add(foliageGroup);
      plantsGroup.add(plantGroup);

      rootPositions.push({
        x: bx,
        z: pz,
        yaw: bedIndex * 1.13 + slotIndex * 0.77,
      });

      plantEntries.push({
        id: plantId,
        bedIndex,
        slotIndex,
        group: plantGroup,
        hitMesh,
        phaseOffset: bedIndex * 0.85 + slotIndex * 0.55,
        baseScale: 0.94 + ((bedIndex * 7 + slotIndex * 3) % 5) * 0.032,
        foliageGroup,
        leaves,
        flowersGroup,
        fruitsGroup,
        cropKind: 'strawberry',
      });
    });

    racksGroup.add(rowGroup);
  });

  // Instanced shallow fibrous strawberry adventitious roots tucked strictly inside the coco-peat bags
  const fibrousRootsMesh = new THREE.InstancedMesh(
    fibrousRootGeo,
    fibrousRootMat,
    rootPositions.length,
  );
  fibrousRootsMesh.renderOrder = 1;
  fibrousRootsMesh.frustumCulled = false;
  for (let i = 0; i < rootPositions.length; i++) {
    const rp = rootPositions[i];
    _rootDummy.position.set(rp.x, SLAB_TOP_Y - 0.002, rp.z);
    _rootDummy.rotation.set(0, rp.yaw, 0);
    _rootDummy.scale.set(1, 1, 1);
    _rootDummy.updateMatrix();
    fibrousRootsMesh.setMatrixAt(i, _rootDummy.matrix);
  }
  fibrousRootsMesh.instanceMatrix.needsUpdate = true;
  rootsGroup.add(fibrousRootsMesh);

  disposables.push(
    steelMat,
    darkSteelMat,
    whiteGutterMat,
    polySlabWhiteMat,
    polySlabBlackMat,
    coirMat,
    coirCoreMat,
    fibrousRootMat,
    dripLineMat,
    arrowStakeMat,
    leachatePipeMat,
    leachateDropMat,
    crownWoodyMat,
    petioleMat,
    runnerMat,
    sepalMat,
    blossomPetalMat,
    blossomCenterMat,
    ...berryMats,
    legGeo,
    footPlateGeo,
    crossTieGeo,
    topCradleGeo,
    gutterBottomGeo,
    gutterSideGeo,
    gutterCapGeo,
    slabWhiteGeo,
    slabBlackSeamGeo,
    coirCoreGeo,
    coirPocketGeo,
    fibrousRootGeo,
    lateralDripGeo,
    riserPipeGeo,
    stakePinGeo,
    spaghettiTubeGeo,
    spoutGeo,
    dropGeo,
    leachateHeaderGeo,
    headerDownpipeGeo,
    crownGeo,
    petioleGeo,
    leafletCenterGeo,
    leafletSideGeo,
    flowerStemGeo,
    blossomPetalGeo,
    blossomCenterGeo,
    berryGeo,
    sepalGeo,
    trussPeduncleGeo,
    runnerGeo,
    daughterBudGeo,
    trussWireMat,
    pcEmitterMat,
    sightCupGlassMat,
    sightCupLiquidMat,
    wetCoirHaloMat,
    trussWireGeo,
    trussClipGeo,
    pcEmitterGeo,
    sightCupGeo,
    sightCupBottomGeo,
    sightCupRingGeo,
    sightCupLiquidGeo,
    wetCoirHaloGeo,
    stolonNodeGeo,
  );

  let lastXrayRoots = false;
  let lastRootGrowth = -1;

  // Ripening color keyframes: pale green -> creamy white-blush -> glossy crimson red
  const update = (
    growthProgress: number,
    irrigationActive: boolean,
    elapsed: number,
    showRoots = false,
    rootOxygenPct = 80,
    healthState = 'OPTIMAL',
  ) => {
    const ripenessOffsets = [0.0, -0.14, -0.28];
    for (let i = 0; i < 3; i++) {
      const r = THREE.MathUtils.clamp((growthProgress + ripenessOffsets[i] - 0.44) / 0.36, 0, 1);
      if (r < 0.42) {
        // Pale green -> creamy white-pink blush
        berryMats[i].color
          .setHex(0x88b559)
          .lerp(_tmpColor.setHex(0xf2d4c2), r / 0.42);
      } else {
        // Creamy blush -> glossy deep strawberry crimson
        berryMats[i].color
          .setHex(0xf2d4c2)
          .lerp(_tmpColor.setHex(0xc81828), (r - 0.42) / 0.58);
      }
    }

    // X-ray peek into white coco-peat grow slabs ONLY when showRoots is toggled ON
    if (showRoots !== lastXrayRoots) {
      lastXrayRoots = showRoots;
      polySlabWhiteMat.transparent = showRoots;
      polySlabWhiteMat.opacity = showRoots ? 0.22 : 1.0;
      polySlabWhiteMat.depthWrite = !showRoots;
      polySlabWhiteMat.needsUpdate = true;
    }

    if (showRoots) {
      if (Math.abs(growthProgress - lastRootGrowth) > 0.01) {
        lastRootGrowth = growthProgress;
        const scXZ = 0.55 + growthProgress * 0.45;
        const scY = 0.42 + growthProgress * 0.58;
        for (let i = 0; i < rootPositions.length; i++) {
          const rp = rootPositions[i];
          _rootDummy.position.set(rp.x, SLAB_TOP_Y - 0.002, rp.z);
          _rootDummy.rotation.set(0, rp.yaw, 0);
          _rootDummy.scale.set(scXZ, scY, scXZ);
          _rootDummy.updateMatrix();
          fibrousRootsMesh.setMatrixAt(i, _rootDummy.matrix);
        }
        fibrousRootsMesh.instanceMatrix.needsUpdate = true;
      }

      if (rootOxygenPct < 55) {
        fibrousRootMat.color.setHex(0x8c6244);
        fibrousRootMat.emissive.setHex(0x451a03);
        fibrousRootMat.emissiveIntensity = 0.26;
      } else if (healthState === 'DRY STRESS') {
        fibrousRootMat.color.setHex(0xc8b58a);
        fibrousRootMat.emissive.setHex(0x3f2e18);
        fibrousRootMat.emissiveIntensity = 0.14;
      } else {
        fibrousRootMat.color.setHex(0xf4ecd9);
        fibrousRootMat.emissive.setHex(0x2a2416);
        fibrousRootMat.emissiveIntensity = 0.24;
      }
    }

    // Animate leachate drops dripping out of the front gutter spouts into the collector pipe
    for (let i = 0; i < leachateDrops.length; i++) {
      const d = leachateDrops[i];
      d.mesh.visible = irrigationActive;
      if (!irrigationActive) continue;
      const t = (elapsed * 0.72 + d.phase) % 1;
      d.mesh.position.y = GUTTER_Y - 0.135 - t * 0.085;
      const sc = t < 0.25 ? 0.4 + (t / 0.25) * 0.7 : 1.0 - (t - 0.25) * 0.35;
      d.mesh.scale.setScalar(Math.max(0.25, sc));
    }

    // Animate translucent EC/Drain % sight-cup drainage meniscus + glossy wet coir halo sheen
    wetCoirHaloMat.opacity = irrigationActive ? 0.88 : 0.48;
    for (let i = 0; i < leachateMenisci.length; i++) {
      const m = leachateMenisci[i];
      const fillFrac = irrigationActive
        ? 0.58 + Math.sin(elapsed * 1.15 + m.phase) * 0.22
        : 0.26 + Math.sin(elapsed * 0.25 + m.phase) * 0.04;
      m.mesh.scale.y = fillFrac;
      m.mesh.position.y = m.baseY + (0.078 * fillFrac) * 0.5;
    }
  };

  return {
    racksGroup,
    plantsGroup,
    rootsGroup,
    plantEntries,
    update,
  };
}
