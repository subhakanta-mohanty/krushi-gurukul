import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ExternalPhotosynthesisSnapshot } from '../simulation/externalPhotosynthesis';
import { buildPhotosynthesisMicroSystems, RHIZO_TOP_Y } from './photosynthesisMicro3D';

/**
 * High-fidelity 3D External Plant Photosynthesis & Day-Night Cycle Simulation System.
 * Visualizes live biochemical, cellular, vascular, and rhizosphere processes across all
 * 12 external windbreak trees plus the Hero Botanical Study Grove grounded at y = -1.24:
 *   1. Grounded Botanical Rhizotron Cutaway + Hero Specimen with Xylem/Phloem window
 *   2. Magnified 3D Leaf Cross-Section with physically animated Stomata Guard Cells
 *   3. Magnified 3D Chloroplast Thylakoid Electron Chain & Rotating Calvin Cycle Engine
 *   4. True Backlit Subsurface Scattering (SSS), Glowing Leaf Venation Pulse & NPQ Heat Shimmer
 *   5. Real 3D Molecular Geometry (O=C=O, O=O, bent H-O-H), Fresnel-softened Volumetric
 *      God-Rays, and Stomatal H2O Transpiration Mist Plumes
 */

export interface ExternalPhotosynthesisRig {
  group: THREE.Group;
  heroPos: THREE.Vector3;
  update: (
    delta: number,
    elapsed: number,
    params: {
      snapshot: ExternalPhotosynthesisSnapshot;
      sunDir: THREE.Vector3;
      showSystem: boolean;
      isPlaying: boolean;
    },
  ) => void;
}

const GROUND_Y = -1.24;
export const HERO_SPECIMEN_POS = new THREE.Vector3(-7.8, GROUND_Y, 5.65);

// Reusable scratch math objects (zero per-frame GC)
const _dummy = new THREE.Object3D();
const _vA = new THREE.Vector3();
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

/**
 * Safely merges multiple positioned sub-geometries with uniform vertex colors into a single
 * InstancedMesh-ready BufferGeometry (1 draw call per molecular species).
 */
function buildColoredMoleculeGeo(
  parts: Array<{ geo: THREE.BufferGeometry; colorHex: number }>,
): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  const c = new THREE.Color();
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    c.setHex(part.colorHex);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    prepared.push(g);
    part.geo.dispose();
  }
  const merged = mergeGeometries(prepared, false);
  prepared.forEach((g) => g.dispose());
  if (!merged) {
    return new THREE.SphereGeometry(0.032, 8, 8);
  }
  return merged;
}

/** Linear triatomic CO2 (O=C=O): central dark-slate carbon + twin double bonds + 2 oxygen atoms */
function createCO2MoleculeGeometry(): THREE.BufferGeometry {
  const carbon = new THREE.SphereGeometry(0.024, 9, 8);
  const oxyL = new THREE.SphereGeometry(0.021, 9, 8);
  oxyL.translate(-0.056, 0, 0);
  const oxyR = new THREE.SphereGeometry(0.021, 9, 8);
  oxyR.translate(0.056, 0, 0);
  const bondTop = new THREE.CylinderGeometry(0.0055, 0.0055, 0.092, 6);
  bondTop.rotateZ(Math.PI / 2);
  bondTop.translate(0, 0.007, 0);
  const bondBot = new THREE.CylinderGeometry(0.0055, 0.0055, 0.092, 6);
  bondBot.rotateZ(Math.PI / 2);
  bondBot.translate(0, -0.007, 0);

  return buildColoredMoleculeGeo([
    { geo: carbon, colorHex: 0x475569 },
    { geo: oxyL, colorHex: 0xe9d5ff },
    { geo: oxyR, colorHex: 0xe9d5ff },
    { geo: bondTop, colorHex: 0xcbd5e1 },
    { geo: bondBot, colorHex: 0xcbd5e1 },
  ]);
}

/** Diatomic O2 (O=O): luminous cyan-emerald twin oxygen dumbbell + double bond */
function createO2MoleculeGeometry(): THREE.BufferGeometry {
  const oL = new THREE.SphereGeometry(0.023, 9, 8);
  oL.translate(-0.028, 0, 0);
  const oR = new THREE.SphereGeometry(0.023, 9, 8);
  oR.translate(0.028, 0, 0);
  const b1 = new THREE.CylinderGeometry(0.005, 0.005, 0.048, 6);
  b1.rotateZ(Math.PI / 2);
  b1.translate(0, 0.006, 0);
  const b2 = new THREE.CylinderGeometry(0.005, 0.005, 0.048, 6);
  b2.rotateZ(Math.PI / 2);
  b2.translate(0, -0.006, 0);

  return buildColoredMoleculeGeo([
    { geo: oL, colorHex: 0x5eead4 },
    { geo: oR, colorHex: 0x99f6e4 },
    { geo: b1, colorHex: 0xccfbf1 },
    { geo: b2, colorHex: 0xccfbf1 },
  ]);
}

/** Bent V-shaped H2O (104.5°): cerulean oxygen apex + 2 crisp white hydrogen atoms */
function createH2OMoleculeGeometry(): THREE.BufferGeometry {
  const oxy = new THREE.SphereGeometry(0.024, 9, 8);
  const halfAng = (104.5 * 0.5 * Math.PI) / 180;
  const bondLen = 0.042;
  const hx = Math.sin(halfAng) * bondLen;
  const hy = -Math.cos(halfAng) * bondLen;

  const hL = new THREE.SphereGeometry(0.015, 8, 7);
  hL.translate(-hx, hy, 0);
  const hR = new THREE.SphereGeometry(0.015, 8, 7);
  hR.translate(hx, hy, 0);

  const bL = new THREE.CylinderGeometry(0.0045, 0.0045, bondLen, 6);
  bL.rotateZ(-halfAng);
  bL.translate(-hx * 0.5, hy * 0.5, 0);
  const bR = new THREE.CylinderGeometry(0.0045, 0.0045, bondLen, 6);
  bR.rotateZ(halfAng);
  bR.translate(hx * 0.5, hy * 0.5, 0);

  return buildColoredMoleculeGeo([
    { geo: oxy, colorHex: 0x38bdf8 },
    { geo: hL, colorHex: 0xf8fafc },
    { geo: hR, colorHex: 0xf8fafc },
    { geo: bL, colorHex: 0xbae6fd },
    { geo: bR, colorHex: 0xbae6fd },
  ]);
}

/** Soft layered radial mist puff texture for stomatal water-vapor transpiration plumes */
function createVaporPlumeTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const puffs: Array<[number, number, number, number]> = [
    [64, 64, 52, 0.42],
    [48, 56, 34, 0.32],
    [80, 62, 32, 0.3],
    [62, 46, 28, 0.26],
  ];
  for (const [px, py, r, a] of puffs) {
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, `rgba(224, 242, 254, ${a})`);
    g.addColorStop(0.5, `rgba(186, 230, 253, ${a * 0.48})`);
    g.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

/**
 * Generates paired Broad-Leaf Albedo + dedicated Venation Pulse Mask textures
 * so the GLSL shader can animate sap/chlorophyll energy pulses directly through
 * the midrib and lateral leaf veins from petiole base (v=0) to tip (v=1).
 */
function createHeroLeafTextures(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): { albedoTex: THREE.CanvasTexture; veinMaskTex: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const vm = document.createElement('canvas');
  vm.width = size;
  vm.height = size;
  const vctx = vm.getContext('2d')!;
  vctx.fillStyle = '#000000';
  vctx.fillRect(0, 0, size, size);

  // Broad dicot leaf silhouette
  const g = ctx.createRadialGradient(size * 0.5, size * 0.45, 14, size * 0.5, size * 0.5, size * 0.48);
  g.addColorStop(0, '#59b55c');
  g.addColorStop(0.55, '#2e7d3c');
  g.addColorStop(1, '#1a4f25');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.94);
  ctx.bezierCurveTo(size * 0.12, size * 0.72, size * 0.1, size * 0.28, size * 0.5, size * 0.06);
  ctx.bezierCurveTo(size * 0.9, size * 0.28, size * 0.88, size * 0.72, size * 0.5, size * 0.94);
  ctx.closePath();
  ctx.fill();

  const drawVeins = (target: CanvasRenderingContext2D, midStyle: string, latStyle: string, blur: number) => {
    target.save();
    if (blur > 0) {
      target.shadowColor = midStyle;
      target.shadowBlur = blur;
    }
    target.strokeStyle = midStyle;
    target.lineWidth = blur > 0 ? 6 : 4;
    target.beginPath();
    target.moveTo(size * 0.5, size * 0.93);
    target.lineTo(size * 0.5, size * 0.11);
    target.stroke();

    target.strokeStyle = latStyle;
    target.lineWidth = blur > 0 ? 3.5 : 2;
    for (let i = 1; i <= 6; i++) {
      const y = size * (0.85 - i * 0.115);
      const span = size * (0.31 - Math.abs(i - 3.0) * 0.052);
      target.beginPath();
      target.moveTo(size * 0.5, y);
      target.quadraticCurveTo(size * 0.5 - span * 0.5, y - 10, size * 0.5 - span, y - 24);
      target.moveTo(size * 0.5, y);
      target.quadraticCurveTo(size * 0.5 + span * 0.5, y - 10, size * 0.5 + span, y - 24);
      target.stroke();
    }
    target.restore();
  };

  drawVeins(ctx, 'rgba(187, 247, 208, 0.74)', 'rgba(167, 243, 208, 0.62)', 0);
  // In vein mask: R = vein brightness, G = normalized distance along leaf from petiole (0) to margin (1)
  drawVeins(vctx, '#ffffff', '#d8d8d8', 5);

  const albedoTex = new THREE.CanvasTexture(c);
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  albedoTex.anisotropy = anisotropy;

  const veinMaskTex = new THREE.CanvasTexture(vm);
  veinMaskTex.anisotropy = anisotropy;

  disposables.push(albedoTex, veinMaskTex);
  return { albedoTex, veinMaskTex };
}

function createFieldSignboardCanvas(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return { canvas, ctx, tex };
}

function formatClock(hour: number): string {
  const h = Math.floor(((hour % 24) + 24) % 24);
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(Math.max(0, Math.min(59, m))).padStart(2, '0')}`;
}

export function buildExternalPhotosynthesisSystem(params: {
  treeCoords: ReadonlyArray<readonly [number, number, number]>;
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): ExternalPhotosynthesisRig {
  const { treeCoords, anisotropy, disposables } = params;
  const group = new THREE.Group();
  const rand = mulberry32(6042);

  // Combine hero foreground study tree + all 12 perimeter windbreak trees as active biological nodes
  const allPlantNodes: Array<{ x: number; z: number; scale: number; baseY: number; isHero: boolean }> = [
    { x: HERO_SPECIMEN_POS.x, z: HERO_SPECIMEN_POS.z, scale: 1.24, baseY: GROUND_Y + RHIZO_TOP_Y, isHero: true },
    { x: 4.85, z: 3.45, scale: 0.92, baseY: GROUND_Y, isHero: false },
    ...treeCoords.map(([tx, tz, sc]) => ({ x: tx, z: tz, scale: sc, baseY: GROUND_Y, isHero: false })),
  ];

  // =========================================================================
  // 1. HERO EXTERIOR BOTANICAL STUDY TREE + RHIZOTRON + CELLULAR MICRO PODS
  // =========================================================================
  const heroGroup = new THREE.Group();
  heroGroup.position.copy(HERO_SPECIMEN_POS);

  // Attach Upgrades 1 (Leaf Cross-Section + Animated Stomata), 2 (Chloroplast Electron Chain
  // + Calvin Cycle), and 5 (Grounded Botanical Rhizotron Cutaway)
  const microRig = buildPhotosynthesisMicroSystems({ anisotropy, disposables });
  heroGroup.add(microRig.group);

  // Elevated specimen sub-group seated cleanly atop the Rhizotron soil horizon (y = RHIZO_TOP_Y)
  const specimenTopGroup = new THREE.Group();
  specimenTopGroup.position.y = RHIZO_TOP_Y;
  heroGroup.add(specimenTopGroup);

  // Multi-part sculpted trunk + buttress root flares + spreading primary branches
  const heroBarkMat = new THREE.MeshStandardMaterial({
    color: 0x4e392a,
    roughness: 0.92,
    metalness: 0.03,
  });
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0.04, 0.62, -0.02),
    new THREE.Vector3(-0.02, 1.3, 0.03),
    new THREE.Vector3(0.01, 1.85, 0),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 14, 0.125, 10, false);
  const trunkMesh = new THREE.Mesh(trunkGeo, heroBarkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  specimenTopGroup.add(trunkMesh);

  // 4 Buttress surface root flares anchoring trunk into the rhizotron topsoil
  const flareGeos: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + 0.4;
    const rc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.08, 0.38, Math.sin(a) * 0.08),
      new THREE.Vector3(Math.cos(a) * 0.28, 0.14, Math.sin(a) * 0.28),
      new THREE.Vector3(Math.cos(a) * 0.54, 0.01, Math.sin(a) * 0.54),
    ]);
    const rGeo = new THREE.TubeGeometry(rc, 8, 0.048, 7, false);
    flareGeos.push(rGeo);
    const rMesh = new THREE.Mesh(rGeo, heroBarkMat);
    rMesh.castShadow = true;
    specimenTopGroup.add(rMesh);
  }

  // 5 Spreading organic limbs reaching into broad crown
  const branchGeos: THREE.BufferGeometry[] = [];
  const branchTips: THREE.Vector3[] = [];
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + 0.25;
    const reach = 0.72 + (b % 2) * 0.24;
    const tipY = 2.15 + (b % 3) * 0.24;
    const bc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.38 + (b % 2) * 0.16, 0),
      new THREE.Vector3(Math.cos(a) * reach * 0.55, 1.82 + (b % 2) * 0.12, Math.sin(a) * reach * 0.55),
      new THREE.Vector3(Math.cos(a) * reach, tipY, Math.sin(a) * reach),
    ]);
    const bGeo = new THREE.TubeGeometry(bc, 10, 0.046, 7, false);
    branchGeos.push(bGeo);
    branchTips.push(new THREE.Vector3(Math.cos(a) * reach, tipY, Math.sin(a) * reach));
    const bMesh = new THREE.Mesh(bGeo, heroBarkMat);
    bMesh.castShadow = true;
    specimenTopGroup.add(bMesh);
  }

  // Translucent Vascular Cutaway Collar on hero trunk revealing Xylem (blue) + Phloem (gold) vessels
  const collarGeo = new THREE.CylinderGeometry(0.145, 0.148, 0.78, 16, 1, true);
  const collarMat = new THREE.MeshPhysicalMaterial({
    color: 0xa7f3d0,
    roughness: 0.16,
    metalness: 0.08,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const vascularCollar = new THREE.Mesh(collarGeo, collarMat);
  vascularCollar.position.set(0.015, 0.88, 0.0);
  vascularCollar.renderOrder = 5;
  specimenTopGroup.add(vascularCollar);

  // Inner Xylem (cerulean blue) & Phloem (golden marigold) vertical conduits inside hero trunk window
  const xylemTubeGeo = new THREE.CylinderGeometry(0.022, 0.022, 1.52, 8);
  const xylemTubeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.24,
    transparent: true,
    opacity: 0.78,
  });
  const phloemTubeGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.52, 8);
  const phloemTubeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.26,
    transparent: true,
    opacity: 0.75,
  });
  const heroVascularGroup = new THREE.Group();
  for (let v = 0; v < 3; v++) {
    const a = (v / 3) * Math.PI * 2 + 0.4;
    const xMesh = new THREE.Mesh(xylemTubeGeo, xylemTubeMat);
    xMesh.position.set(Math.cos(a) * 0.055, 0.88, Math.sin(a) * 0.055);
    const pMesh = new THREE.Mesh(phloemTubeGeo, phloemTubeMat);
    pMesh.position.set(Math.cos(a + 0.52) * 0.112, 0.88, Math.sin(a + 0.52) * 0.112);
    heroVascularGroup.add(xMesh, pMesh);
  }
  specimenTopGroup.add(heroVascularGroup);

  // =========================================================================
  // UPGRADE 3: BACKLIT SUBSURFACE SCATTERING + GLOWING VENATION + NPQ SHIMMER
  // =========================================================================
  const { albedoTex: heroLeafTex, veinMaskTex: heroVeinTex } = createHeroLeafTextures(anisotropy, disposables);
  const heroLeafGeo = new THREE.PlaneGeometry(0.46, 0.46, 2, 2);
  const hlPos = heroLeafGeo.attributes.position;
  for (let i = 0; i < hlPos.count; i++) {
    const lx = hlPos.getX(i);
    const ly = hlPos.getY(i);
    hlPos.setZ(i, -(lx * lx + ly * ly) * 0.36);
  }
  heroLeafGeo.computeVertexNormals();

  const heroLeafUniforms = {
    uTime: { value: 0 },
    uPhotoActivity: { value: 0.75 },
    uRespirationGlow: { value: 0.0 },
    uShowOverlay: { value: 1.0 },
    uNpqHeat: { value: 0.0 },
    uVeinMap: { value: heroVeinTex },
    uSunDir: { value: new THREE.Vector3(0.4, 0.85, 0.35) },
  };
  const heroLeafMat = new THREE.MeshStandardMaterial({
    map: heroLeafTex,
    color: 0xffffff,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.48,
    metalness: 0.02,
  });
  heroLeafMat.customProgramCacheKey = () => 'hero-photo-sss-venation-npq-v2';
  heroLeafMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, heroLeafUniforms);
    shader.vertexShader =
      `uniform float uTime;
       varying vec3 vLeafWorldPos;
       varying vec3 vLeafWorldNorm;
       varying vec2 vLeafUv;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vLeafUv = uv;
         vec4 instP = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           instP = instanceMatrix * instP;
         #endif
         float flutter = sin(uTime * 2.1 + instP.x * 3.4 + instP.z * 2.8) * 0.022 * uv.y;
         transformed.z += flutter;
         vec4 wp = modelMatrix * instP;
         vLeafWorldPos = wp.xyz;
         vec3 instNorm = normal;
         #ifdef USE_INSTANCING
           instNorm = mat3(instanceMatrix) * instNorm;
         #endif
         vLeafWorldNorm = normalize(mat3(modelMatrix) * instNorm);`,
      );
    shader.fragmentShader =
      `uniform float uTime;
       uniform float uPhotoActivity;
       uniform float uRespirationGlow;
       uniform float uShowOverlay;
       uniform float uNpqHeat;
       uniform sampler2D uVeinMap;
       uniform vec3 uSunDir;
       varying vec3 vLeafWorldPos;
       varying vec3 vLeafWorldNorm;
       varying vec2 vLeafUv;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         vec3 nrm = normalize(vLeafWorldNorm);
         vec3 lDir = normalize(uSunDir);
         vec3 vDir = normalize(cameraPosition - vLeafWorldPos);

         // 1. View-dependent Backlit Subsurface Translucency (warm emerald-gold glow looking toward sun)
         float backScatter = pow(clamp(dot(vDir, -normalize(lDir + nrm * 0.35)), 0.0, 1.0), 2.8);
         float sunCatch = clamp(dot(nrm, lDir) * 0.5 + 0.5, 0.0, 1.0);
         vec3 sssTranslucency = vec3(0.46, 0.96, 0.24) * backScatter * (0.28 + uPhotoActivity * 0.85);

         // 2. Animated Luminous Sap Venation Pulse propagating petiole (v=0) -> tip (v=1) along veins
         float veinMask = texture2D(uVeinMap, vLeafUv).r;
         float sapWave = pow(0.5 + 0.5 * sin(vLeafUv.y * 11.0 - uTime * 4.4 + vLeafWorldPos.x * 1.9), 3.0);
         vec3 veinGlow = mix(vec3(0.22, 0.94, 0.58), vec3(0.95, 0.98, 0.42), sapWave)
           * veinMask * uPhotoActivity * (0.35 + sapWave * 0.95);

         // 3. Midday NPQ (Non-Photochemical Quenching) photoprotective thermal dissipation rim shimmer
         float rim = pow(1.0 - abs(dot(vDir, nrm)), 2.2);
         float shimmer = 0.65 + 0.35 * sin(uTime * 11.5 + vLeafWorldPos.x * 9.0 + vLeafWorldPos.y * 13.0);
         vec3 npqAura = vec3(1.0, 0.46, 0.14) * uNpqHeat * (0.18 + rim * 0.65) * shimmer * sunCatch;

         // 4. Nocturnal cellular respiration warm amber aura
         vec3 respAura = vec3(0.58, 0.26, 0.14) * uRespirationGlow * 0.32 * (0.7 + 0.3 * sin(uTime * 1.6 + vLeafWorldPos.z * 3.0));

         vec3 baseGlow = sssTranslucency * 0.65 + veinGlow * 0.35 + npqAura * 0.35;
         vec3 fullGlow = sssTranslucency + veinGlow + npqAura + respAura;
         totalEmissiveRadiance += mix(baseGlow, fullGlow, uShowOverlay);`,
      );
  };

  const heroLeafCount = 110;
  const heroLeavesMesh = new THREE.InstancedMesh(heroLeafGeo, heroLeafMat, heroLeafCount);
  heroLeavesMesh.castShadow = true;
  heroLeavesMesh.receiveShadow = true;
  for (let i = 0; i < heroLeafCount; i++) {
    const anchor = i < 90 ? branchTips[i % branchTips.length] : _vA.set(0, 2.38, 0);
    const phi = rand() * Math.PI * 2;
    const rad = 0.12 + rand() * 0.54;
    const dy = (rand() - 0.35) * 0.56;
    _dummy.position.set(
      anchor.x + Math.cos(phi) * rad,
      anchor.y + dy,
      anchor.z + Math.sin(phi) * rad,
    );
    _dummy.rotation.set((rand() - 0.5) * 1.1, phi + Math.PI * 0.5, (rand() - 0.5) * 0.8);
    const sc = 0.72 + rand() * 0.58;
    _dummy.scale.set(sc, sc * (0.9 + rand() * 0.22), sc);
    _dummy.updateMatrix();
    heroLeavesMesh.setMatrixAt(i, _dummy.matrix);
    _col.setHSL(0.27 + (rand() - 0.5) * 0.05, 0.45, 0.58 + (dy + 0.3) * 0.25);
    heroLeavesMesh.setColorAt(i, _col);
  }
  heroLeavesMesh.instanceMatrix.needsUpdate = true;
  if (heroLeavesMesh.instanceColor) heroLeavesMesh.instanceColor.needsUpdate = true;
  heroLeavesMesh.computeBoundingSphere();
  specimenTopGroup.add(heroLeavesMesh);

  // Companion Heliotropic Sunflowers flanking the rhizotron base (tilt toward sun in day, bow at night)
  const helioFlowers: THREE.Group[] = [];
  const flowerOffsets: Array<[number, number]> = [
    [-1.12, -0.58],
    [-0.86, 1.18],
    [0.98, 1.14],
    [0.92, -0.84],
  ];
  const fStemGeo = new THREE.CylinderGeometry(0.016, 0.022, 0.82, 6);
  fStemGeo.translate(0, 0.41, 0);
  const fStemMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.72 });
  const fHeadGeo = new THREE.CylinderGeometry(0.11, 0.08, 0.04, 12);
  fHeadGeo.rotateX(Math.PI / 2);
  const fDiscMat = new THREE.MeshStandardMaterial({ color: 0x452612, roughness: 0.88 });
  const fPetalGeo = new THREE.RingGeometry(0.095, 0.18, 12);
  const fPetalMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.18,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });

  flowerOffsets.forEach(([ox, oz]) => {
    const fg = new THREE.Group();
    fg.position.set(ox, 0.0, oz);
    const stem = new THREE.Mesh(fStemGeo, fStemMat);
    stem.castShadow = true;
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.82, 0);
    const disc = new THREE.Mesh(fHeadGeo, fDiscMat);
    const petals = new THREE.Mesh(fPetalGeo, fPetalMat);
    petals.position.z = 0.012;
    headPivot.add(disc, petals);
    fg.add(stem, headPivot);
    heroGroup.add(fg);
    helioFlowers.push(headPivot);
  });

  // Grounded 3D Outdoor Botanical Field Spectroscopy Signboard beside Hero Specimen
  const signPostGeo = new THREE.CylinderGeometry(0.024, 0.028, 1.05, 8);
  const signPostMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.4,
    metalness: 0.72,
  });
  const signFrameGeo = new THREE.BoxGeometry(1.18, 0.62, 0.04);
  const signFrameMat = new THREE.MeshStandardMaterial({
    color: 0x13201b,
    roughness: 0.5,
    metalness: 0.4,
  });
  const signBoard = createFieldSignboardCanvas(anisotropy, disposables);
  const signFaceGeo = new THREE.PlaneGeometry(1.12, 0.56);
  const signFaceMat = new THREE.MeshBasicMaterial({ map: signBoard.tex, side: THREE.DoubleSide });

  const signGroup = new THREE.Group();
  signGroup.position.set(1.52, 0.0, 1.15);
  signGroup.rotation.y = -0.36;
  const postL = new THREE.Mesh(signPostGeo, signPostMat);
  postL.position.set(-0.42, 0.52, 0);
  const postR = new THREE.Mesh(signPostGeo, signPostMat);
  postR.position.set(0.42, 0.52, 0);
  const frameMesh = new THREE.Mesh(signFrameGeo, signFrameMat);
  frameMesh.position.set(0, 1.06, 0);
  frameMesh.rotation.x = -0.16;
  const faceMesh = new THREE.Mesh(signFaceGeo, signFaceMat);
  faceMesh.position.set(0, 1.06, 0.023);
  faceMesh.rotation.x = -0.16;
  signGroup.add(postL, postR, frameMesh, faceMesh);
  heroGroup.add(signGroup);

  group.add(heroGroup);

  // =========================================================================
  // UPGRADE 4A: FRESNEL-SOFTENED VOLUMETRIC GOD-RAYS + FALLING PHOTON MOTES
  // =========================================================================
  const overlayGroup = new THREE.Group();

  const beamGeo = new THREE.CylinderGeometry(0.16, 0.88, 5.2, 20, 1, true);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0.65 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uStrength;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        // Soft Fresnel edge rolloff eliminates harsh cylinder silhouettes from any orbit angle
        float fresnelSoft = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.75);
        float verticalFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
        // Subtle animated ray striations + descending light shimmer waves
        float rayStreaks = 0.62 + 0.38 * sin(vUv.x * 37.699 + sin(vUv.y * 4.0 + uTime * 0.6));
        float quantaWave = 0.74 + 0.26 * sin(vUv.y * 18.0 + uTime * 4.6);
        vec3 col = mix(vec3(1.0, 0.86, 0.38), vec3(0.95, 1.0, 0.72), vUv.y);
        float alpha = fresnelSoft * verticalFade * rayStreaks * quantaWave * uStrength * 0.28;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Volumetric sun shafts targeting hero specimen + 5 prominent exterior trees
  const beamTargets = allPlantNodes.slice(0, 6);
  const photonBeams: Array<{
    mesh: THREE.Mesh;
    target: { x: number; z: number; scale: number; baseY: number };
  }> = [];
  beamTargets.forEach((node) => {
    const bm = new THREE.Mesh(beamGeo, beamMat);
    bm.renderOrder = 6;
    overlayGroup.add(bm);
    photonBeams.push({ mesh: bm, target: node });
  });

  // Instanced falling golden solar photon quanta streaming along sunDir onto all external plants
  const photonGeo = new THREE.OctahedronGeometry(0.036, 0);
  const photonMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const photonCount = allPlantNodes.length * 8;
  const photonsMesh = new THREE.InstancedMesh(photonGeo, photonMat, photonCount);
  photonsMesh.frustumCulled = false;
  photonsMesh.renderOrder = 6;
  const photonSeeds = Array.from({ length: photonCount }, (_, i) => ({
    nodeIdx: i % allPlantNodes.length,
    phase: rand(),
    offX: (rand() - 0.5) * 0.95,
    offZ: (rand() - 0.5) * 0.95,
    speed: 0.42 + rand() * 0.34,
  }));
  overlayGroup.add(photonsMesh);

  // =========================================================================
  // UPGRADE 4B: REAL 3D MOLECULAR GEOMETRY (O=C=O, O=O, BENT H-O-H)
  // =========================================================================
  const co2Geo = createCO2MoleculeGeometry();
  const co2Mat = new THREE.MeshBasicMaterial({
    color: 0xd8b4fe,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const co2Count = allPlantNodes.length * 9;
  const co2Mesh = new THREE.InstancedMesh(co2Geo, co2Mat, co2Count);
  co2Mesh.frustumCulled = false;
  co2Mesh.renderOrder = 6;
  const co2Seeds = Array.from({ length: co2Count }, (_, i) => ({
    nodeIdx: i % allPlantNodes.length,
    phase: rand(),
    angle: rand() * Math.PI * 2,
    heightOff: (rand() - 0.5) * 0.72,
    speed: 0.24 + rand() * 0.22,
  }));
  overlayGroup.add(co2Mesh);

  // Diatomic O2 (O=O) dumbbells rising from sunlit canopies
  const o2Geo = createO2MoleculeGeometry();
  const o2Mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const o2Count = allPlantNodes.length * 10;
  const o2Mesh = new THREE.InstancedMesh(o2Geo, o2Mat, o2Count);
  o2Mesh.frustumCulled = false;
  o2Mesh.renderOrder = 6;
  const o2Seeds = Array.from({ length: o2Count }, (_, i) => ({
    nodeIdx: i % allPlantNodes.length,
    phase: rand(),
    angle: rand() * Math.PI * 2,
    rad: 0.14 + rand() * 0.65,
    speed: 0.26 + rand() * 0.24,
  }));
  overlayGroup.add(o2Mesh);

  // Bent V-shaped H2O molecules ascending xylem trunks (day) + phloem sucrose drops descending (night)
  const h2oGeo = createH2OMoleculeGeometry();
  const h2oMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const h2oCount = allPlantNodes.length * 5;
  const h2oXylemMesh = new THREE.InstancedMesh(h2oGeo, h2oMat, h2oCount);
  h2oXylemMesh.frustumCulled = false;
  h2oXylemMesh.renderOrder = 6;

  const phloemDropGeo = new THREE.OctahedronGeometry(0.032, 0);
  const phloemDropMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const phloemCount = allPlantNodes.length * 4;
  const phloemDropsMesh = new THREE.InstancedMesh(phloemDropGeo, phloemDropMat, phloemCount);
  phloemDropsMesh.frustumCulled = false;
  phloemDropsMesh.renderOrder = 5;
  overlayGroup.add(h2oXylemMesh, phloemDropsMesh);

  // =========================================================================
  // UPGRADE 4C: WISPY STOMATAL H2O TRANSPIRATION VAPOR PLUMES
  // =========================================================================
  const vaporTex = createVaporPlumeTexture(anisotropy, disposables);
  const vaporGeo = new THREE.PlaneGeometry(0.76, 0.76);
  const vaporMat = new THREE.MeshBasicMaterial({
    map: vaporTex,
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const vaporCount = allPlantNodes.length * 4;
  const vaporMesh = new THREE.InstancedMesh(vaporGeo, vaporMat, vaporCount);
  vaporMesh.frustumCulled = false;
  vaporMesh.renderOrder = 6;
  const vaporSeeds = Array.from({ length: vaporCount }, (_, i) => ({
    nodeIdx: i % allPlantNodes.length,
    phase: rand(),
    angle: rand() * Math.PI * 2,
    rad: 0.12 + rand() * 0.56,
    speed: 0.16 + rand() * 0.14,
  }));
  overlayGroup.add(vaporMesh);

  // Soft additive Chlorophyll Energy Halos nestled in exterior crowns
  const auraGeo = new THREE.SphereGeometry(0.84, 14, 12);
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraMesh = new THREE.InstancedMesh(auraGeo, auraMat, allPlantNodes.length);
  auraMesh.frustumCulled = false;
  auraMesh.renderOrder = 5;
  overlayGroup.add(auraMesh);

  group.add(overlayGroup);

  disposables.push(
    heroBarkMat,
    trunkGeo,
    ...flareGeos,
    ...branchGeos,
    collarGeo,
    collarMat,
    xylemTubeGeo,
    xylemTubeMat,
    phloemTubeGeo,
    phloemTubeMat,
    heroLeafGeo,
    heroLeafMat,
    fStemGeo,
    fStemMat,
    fHeadGeo,
    fDiscMat,
    fPetalGeo,
    fPetalMat,
    signPostGeo,
    signPostMat,
    signFrameGeo,
    signFrameMat,
    signFaceGeo,
    signFaceMat,
    beamGeo,
    beamMat,
    photonGeo,
    photonMat,
    co2Geo,
    co2Mat,
    o2Geo,
    o2Mat,
    h2oGeo,
    h2oMat,
    phloemDropGeo,
    phloemDropMat,
    vaporGeo,
    vaporMat,
    auraGeo,
    auraMat,
  );

  let lastSignKey = '';
  let animClock = 0;

  const redrawSignboard = (snap: ExternalPhotosynthesisSnapshot) => {
    const key = `${Math.round(snap.solarHour * 4)}|${snap.phase}|${Math.round(snap.outdoorParUmol / 10)}|${snap.netCo2UptakeUmol.toFixed(1)}|${snap.stomatalAperturePct}`;
    if (key === lastSignKey) return;
    lastSignKey = key;

    const { ctx, canvas, tex } = signBoard;
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#0d1512';
    ctx.fillRect(0, 0, W, H);

    const accent = snap.isDay ? '#5eead4' : '#f59e0b';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    // Header band
    ctx.fillStyle = snap.isDay ? 'rgba(20, 184, 166, 0.16)' : 'rgba(245, 158, 11, 0.16)';
    ctx.fillRect(6, 6, W - 12, 48);

    ctx.fillStyle = accent;
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      snap.isDay ? 'DAYLIGHT PHOTOSYNTHESIS' : 'NOCTURNAL RESPIRATION',
      20,
      36,
    );

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'right';
    ctx.fillText(`${formatClock(snap.solarHour)} · ${snap.solarElevationDeg}°`, W - 20, 36);

    // 4 Live Scientific Metrics
    const rows: Array<[string, string, string]> = [
      ['PAR / PHOTONS', `${snap.outdoorParUmol} µmol/m²s`, '#fde047'],
      [
        snap.isDay ? 'NET CO₂ INTAKE' : 'CO₂ RESPIRATION',
        `${snap.netCo2UptakeUmol >= 0 ? '+' : ''}${snap.netCo2UptakeUmol} µmol/m²s`,
        snap.isDay ? '#c084fc' : '#fb923c',
      ],
      [
        snap.isDay ? 'O₂ RELEASED' : 'O₂ CONSUMED',
        snap.isDay ? `${snap.o2ReleaseMmolHr} mmol/m²h` : `${snap.o2UptakeNightMmolHr} mmol/m²h`,
        '#5eead4',
      ],
      [
        'STOMATA · VASCULAR',
        `${snap.stomatalAperturePct}% · ${snap.isDay ? `Xylem ↑ ${snap.xylemWaterPullLHr}L/h` : `Phloem ↓ ${snap.phloemSucroseExportPct}%`}`,
        snap.isDay ? '#38bdf8' : '#facc15',
      ],
    ];

    rows.forEach(([label, val, color], idx) => {
      const y = 88 + idx * 38;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 16px monospace';
      ctx.fillText(label, 20, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = color;
      ctx.font = 'bold 19px monospace';
      ctx.fillText(val, W - 20, y);
    });

    // Chemical equation footer
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 15px monospace';
    ctx.fillText(
      snap.isDay
        ? '6CO₂ + 6H₂O + Light  →  C₆H₁₂O₆ + 6O₂'
        : 'C₆H₁₂O₆ + 6O₂  →  6CO₂ + 6H₂O + ATP',
      W * 0.5,
      H - 16,
    );

    tex.needsUpdate = true;
  };

  const update: ExternalPhotosynthesisRig['update'] = (delta, elapsed, ctx) => {
    const { snapshot, sunDir, showSystem, isPlaying } = ctx;
    if (isPlaying) animClock += delta;
    const t = animClock;

    // Update cellular leaf cutaway, chloroplast engine, and rhizotron root continuum
    microRig.update(delta, elapsed, { snapshot, showSystem, isPlaying });

    // Update hero specimen SSS + Venation Pulse + NPQ Heat Shimmer shader
    const npqHeat = snapshot.isDay
      ? THREE.MathUtils.clamp((snapshot.outdoorParUmol - 1050) / 750, 0, 1)
      : 0;
    heroLeafUniforms.uTime.value = elapsed;
    heroLeafUniforms.uPhotoActivity.value = snapshot.chlorophyllActivity;
    heroLeafUniforms.uRespirationGlow.value = snapshot.respirationGlow;
    heroLeafUniforms.uShowOverlay.value = showSystem ? 1.0 : 0.25;
    heroLeafUniforms.uNpqHeat.value = npqHeat;
    heroLeafUniforms.uSunDir.value.copy(sunDir);

    // Heliotropic sunflowers track the 3D sun during daylight and droop slightly at night
    const targetTilt = snapshot.isDay ? -0.32 - (1 - Math.min(1, snapshot.solarElevationDeg / 65)) * 0.45 : 0.38;
    const sunYaw = Math.atan2(sunDir.x, sunDir.z);
    for (let i = 0; i < helioFlowers.length; i++) {
      helioFlowers[i].rotation.y = THREE.MathUtils.lerp(helioFlowers[i].rotation.y, sunYaw, 0.08);
      helioFlowers[i].rotation.x = THREE.MathUtils.lerp(helioFlowers[i].rotation.x, targetTilt, 0.08);
    }

    // Hero vascular window glow responds to day (Xylem bright) vs night (Phloem bright)
    xylemTubeMat.emissiveIntensity = snapshot.isDay
      ? 0.4 + snapshot.chlorophyllActivity * 1.15
      : 0.1;
    phloemTubeMat.emissiveIntensity = !snapshot.isDay
      ? 0.55 + (snapshot.phloemSucroseExportPct / 100) * 1.05
      : 0.18 + (snapshot.phloemSucroseExportPct / 100) * 0.4;
    collarMat.opacity = showSystem ? 0.3 : 0.12;

    redrawSignboard(snapshot);

    // Toggle full 3D molecular & vascular simulation streams
    overlayGroup.visible = showSystem;
    if (!showSystem) return;

    const photoAct = snapshot.chlorophyllActivity;
    const respAct = snapshot.respirationGlow;
    const stomataFrac = THREE.MathUtils.clamp(snapshot.stomatalAperturePct / 100, 0.04, 1.0);

    // 1. Fresnel-softened Sun-aligned volumetric photon shafts (Day only)
    const showPhotons = snapshot.isDay && photoAct > 0.05;
    beamMat.uniforms.uTime.value = t;
    beamMat.uniforms.uStrength.value = photoAct;
    _vA.copy(sunDir).normalize();
    if (_vA.y < 0.16) _vA.y = 0.16;
    _vA.normalize();

    for (let i = 0; i < photonBeams.length; i++) {
      const pb = photonBeams[i];
      pb.mesh.visible = showPhotons;
      if (!showPhotons) continue;
      const crownY = pb.target.baseY + 1.85 * pb.target.scale;
      pb.mesh.position.set(
        pb.target.x + _vA.x * 2.35,
        crownY + _vA.y * 2.35,
        pb.target.z + _vA.z * 2.35,
      );
      pb.mesh.quaternion.setFromUnitVectors(_up, _vA);
    }

    // 2. Descending solar photon quanta motes
    photonsMesh.visible = showPhotons;
    if (showPhotons) {
      photonMat.opacity = 0.28 + photoAct * 0.65;
      for (let i = 0; i < photonSeeds.length; i++) {
        const s = photonSeeds[i];
        const node = allPlantNodes[s.nodeIdx];
        const p = (t * s.speed * (0.65 + photoAct * 0.85) + s.phase) % 1;
        const dist = (1 - p) * 3.8;
        const crownY = node.baseY + 1.8 * node.scale;
        _dummy.position.set(
          node.x + s.offX * node.scale + _vA.x * dist,
          crownY + _vA.y * dist,
          node.z + s.offZ * node.scale + _vA.z * dist,
        );
        const sc = (0.45 + Math.sin(p * Math.PI) * 0.95) * (node.isHero ? 1.35 : 0.95);
        _dummy.rotation.set(t * 2 + i, t * 1.5, 0);
        _dummy.scale.setScalar(sc);
        _dummy.updateMatrix();
        photonsMesh.setMatrixAt(i, _dummy.matrix);
      }
      photonsMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. 3D O=C=O CO2 Molecular Gas Exchange (inward spiral in Day <-> outward amber respiration at Night)
    co2Mat.color.setHex(snapshot.isDay ? 0xd8b4fe : 0xfb923c);
    co2Mat.opacity = snapshot.isDay ? 0.35 + photoAct * 0.62 : 0.36 + respAct * 0.58;
    for (let i = 0; i < co2Seeds.length; i++) {
      const s = co2Seeds[i];
      const node = allPlantNodes[s.nodeIdx];
      const rate = snapshot.isDay ? 0.55 + photoAct * 1.15 : 0.35 + respAct * 0.65;
      const p = (t * s.speed * rate + s.phase) % 1;
      const crownY = node.baseY + 1.85 * node.scale;
      const rad = snapshot.isDay
        ? THREE.MathUtils.lerp(1.55, 0.22, p) * node.scale
        : THREE.MathUtils.lerp(0.25, 1.45, p) * node.scale;
      const ang = s.angle + p * (snapshot.isDay ? 2.6 : -1.4);
      const yLift = snapshot.isDay ? (1 - p) * 0.25 : p * 0.95;
      _dummy.position.set(
        node.x + Math.cos(ang) * rad,
        crownY + s.heightOff * node.scale + yLift,
        node.z + Math.sin(ang) * rad,
      );
      const sc = Math.sin(p * Math.PI) * (node.isHero ? 1.55 : 1.05);
      _dummy.rotation.set(t * 1.1 + i, ang + t * 0.8, Math.sin(t + i) * 0.6);
      _dummy.scale.setScalar(Math.max(0.01, sc));
      _dummy.updateMatrix();
      co2Mesh.setMatrixAt(i, _dummy.matrix);
    }
    co2Mesh.instanceMatrix.needsUpdate = true;

    // 4. 3D Diatomic O=O Oxygen Dumbbells rising from sunlit canopies (Day only)
    o2Mesh.visible = showPhotons;
    if (showPhotons) {
      o2Mat.opacity = 0.34 + photoAct * 0.64;
      for (let i = 0; i < o2Seeds.length; i++) {
        const s = o2Seeds[i];
        const node = allPlantNodes[s.nodeIdx];
        const p = (t * s.speed * (0.55 + photoAct * 1.1) + s.phase) % 1;
        const crownY = node.baseY + 1.75 * node.scale;
        const sway = Math.sin(t * 2.2 + s.angle) * 0.14;
        _dummy.position.set(
          node.x + Math.cos(s.angle) * s.rad * node.scale + sway,
          crownY + p * 2.35 * node.scale,
          node.z + Math.sin(s.angle) * s.rad * node.scale + sway * 0.7,
        );
        const sc = Math.sin(p * Math.PI) * (node.isHero ? 1.6 : 1.12);
        _dummy.rotation.set(t * 1.3 + i, t * 1.7, s.angle);
        _dummy.scale.setScalar(Math.max(0.01, sc));
        _dummy.updateMatrix();
        o2Mesh.setMatrixAt(i, _dummy.matrix);
      }
      o2Mesh.instanceMatrix.needsUpdate = true;
    }

    // 5. Bent 3D H-O-H Xylem Water Molecules ascending trunks & Golden Phloem Sucrose descending
    const xylemRate = THREE.MathUtils.clamp(snapshot.xylemWaterPullLHr / 2.2, 0.12, 1.45);
    h2oMat.opacity = snapshot.isDay ? 0.36 + photoAct * 0.62 : 0.16;
    let xIdx = 0;
    for (let n = 0; n < allPlantNodes.length; n++) {
      const node = allPlantNodes[n];
      for (let r = 0; r < 5; r++) {
        const p = (t * 0.36 * xylemRate + r / 5 + n * 0.11) % 1;
        const ang = r * ((Math.PI * 2) / 5) + p * 3.1;
        const rad = 0.145 * node.scale;
        _dummy.position.set(
          node.x + Math.cos(ang) * rad,
          node.baseY + 0.08 + p * 1.5 * node.scale,
          node.z + Math.sin(ang) * rad,
        );
        _dummy.rotation.set(0.25, -ang + t * 1.4, 0.15);
        const sc = Math.sin(p * Math.PI) * (node.isHero ? 1.55 : 1.05);
        _dummy.scale.setScalar(Math.max(0.01, sc));
        _dummy.updateMatrix();
        h2oXylemMesh.setMatrixAt(xIdx++, _dummy.matrix);
      }
    }
    h2oXylemMesh.instanceMatrix.needsUpdate = true;

    const phloemFrac = snapshot.phloemSucroseExportPct / 100;
    phloemDropMat.opacity = !snapshot.isDay ? 0.44 + phloemFrac * 0.52 : 0.2 + phloemFrac * 0.34;
    let pIdx = 0;
    for (let n = 0; n < allPlantNodes.length; n++) {
      const node = allPlantNodes[n];
      for (let k = 0; k < 4; k++) {
        const p = (t * (0.28 + phloemFrac * 0.42) + k * 0.25 + n * 0.17) % 1;
        const ang = k * (Math.PI * 0.5) + p * 2.2;
        const rad = 0.13 * node.scale;
        _dummy.position.set(
          node.x + Math.cos(ang) * rad,
          node.baseY + (1.58 - p * 1.48) * node.scale,
          node.z + Math.sin(ang) * rad,
        );
        _dummy.rotation.set(t * 2 + k, t * 1.4, 0);
        const sc = Math.sin(p * Math.PI) * (node.isHero ? 1.35 : 0.92);
        _dummy.scale.setScalar(Math.max(0.01, sc));
        _dummy.updateMatrix();
        phloemDropsMesh.setMatrixAt(pIdx++, _dummy.matrix);
      }
    }
    phloemDropsMesh.instanceMatrix.needsUpdate = true;

    // 6. Wispy Stomatal H2O Transpiration Vapor Plumes driven by Stomata Aperture × Ambient VPD
    const transpDrive = snapshot.isDay
      ? THREE.MathUtils.clamp(stomataFrac * (snapshot.ambientVpdKpa / 1.65), 0.04, 1.0)
      : 0;
    vaporMesh.visible = transpDrive > 0.07;
    if (vaporMesh.visible) {
      vaporMat.opacity = 0.045 + transpDrive * 0.14;
      for (let i = 0; i < vaporSeeds.length; i++) {
        const s = vaporSeeds[i];
        const node = allPlantNodes[s.nodeIdx];
        const p = (t * s.speed * (0.65 + transpDrive * 0.85) + s.phase) % 1;
        const crownY = node.baseY + 1.9 * node.scale;
        const driftX = Math.sin(t * 1.1 + s.angle) * 0.24 * p;
        const driftZ = Math.cos(t * 0.95 + s.angle) * 0.18 * p;
        _dummy.position.set(
          node.x + Math.cos(s.angle) * s.rad * node.scale + driftX,
          crownY + p * 1.85 * node.scale,
          node.z + Math.sin(s.angle) * s.rad * node.scale + driftZ,
        );
        _dummy.rotation.set(0, s.angle + t * 0.25, p * 0.8);
        const sc = (0.45 + p * 1.05) * Math.sin(p * Math.PI) * (node.isHero ? 1.15 : 0.72);
        _dummy.scale.setScalar(Math.max(0.01, sc));
        _dummy.updateMatrix();
        vaporMesh.setMatrixAt(i, _dummy.matrix);
      }
      vaporMesh.instanceMatrix.needsUpdate = true;
    }

    // 7. Subtle soft canopy glow on Hero Specimen only (no giant glass bubbles on yard shelterbelt trees)
    auraMat.color.setHex(snapshot.isDay ? 0x34d399 : 0x7c3aed);
    auraMat.opacity = snapshot.isDay ? 0.02 + photoAct * 0.055 : 0.02 + respAct * 0.045;
    const auraPulse = 1 + Math.sin(t * 2.1) * 0.04;
    for (let n = 0; n < allPlantNodes.length; n++) {
      const node = allPlantNodes[n];
      _dummy.position.set(node.x, node.baseY + 1.85 * node.scale, node.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(node.isHero ? node.scale * 1.02 * auraPulse : 0.0001);
      _dummy.updateMatrix();
      auraMesh.setMatrixAt(n, _dummy.matrix);
    }
    auraMesh.instanceMatrix.needsUpdate = true;
  };

  return { group, heroPos: HERO_SPECIMEN_POS.clone(), update };
}
