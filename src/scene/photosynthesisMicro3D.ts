import * as THREE from 'three';
import { ExternalPhotosynthesisSnapshot } from '../simulation/externalPhotosynthesis';

/**
 * High-precision 3D Cellular & Rhizosphere Cutaway Sub-Assemblies for External Photosynthesis:
 *   1. Magnified 3D Leaf Cross-Section & Physically Animated Stomata Cutaway Stage
 *      (cuticle, upper epidermis, palisade chloroplasts, spongy air cavity, vascular bundle,
 *      twin turgid guard cells dynamically opening/closing with stomatalAperturePct).
 *   2. Magnified 3D Chloroplast Thylakoid Electron Chain (PSII -> Cyt -> PSI -> ATP Synthase)
 *      + Rotating 3D Calvin Cycle Ribbon assembling crystalline C6H12O6 glucose hexagons.
 *   3. Grounded Botanical Rhizotron Cutaway Plinth revealing stratified soil horizons,
 *      taproot/lateral roots & glowing root hairs, daytime xylem H2O soil uptake, and
 *      nocturnal phloem sucrose -> root starch storage nodules.
 */

export const RHIZO_TOP_Y = 0.68;

export interface PhotosynthesisMicroRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    params: {
      snapshot: ExternalPhotosynthesisSnapshot;
      showSystem: boolean;
      isPlaying: boolean;
    },
  ) => void;
}

const _dummy = new THREE.Object3D();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _col = new THREE.Color();

function createMicroHeaderPlate(
  width: number,
  height: number,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return { canvas, ctx, tex };
}

function createRhizoSoilTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // 3 Distinct Soil Horizons: O/A Organic Topsoil -> B Rich Loam -> C Mineral Subsoil
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#2a1d14');
  grad.addColorStop(0.28, '#3b281a');
  grad.addColorStop(0.32, '#5a3d27');
  grad.addColorStop(0.68, '#6e4c31');
  grad.addColorStop(0.74, '#8a6948');
  grad.addColorStop(1.0, '#6c5844');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Soil aggregates, humus flecks & mineral pebbles
  let s = 918273;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 650; i++) {
    const x = rnd() * 512;
    const y = rnd() * 256;
    const r = 1.2 + rnd() * (y > 180 ? 4.8 : 2.6);
    ctx.fillStyle =
      y < 80
        ? `rgba(24, 16, 10, ${0.25 + rnd() * 0.4})`
        : y > 185
          ? `rgba(175, 155, 128, ${0.28 + rnd() * 0.42})`
          : `rgba(74, 48, 28, ${0.22 + rnd() * 0.35})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Horizon dashed strata markers
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(0, 76);
  ctx.lineTo(512, 76);
  ctx.moveTo(0, 182);
  ctx.lineTo(512, 182);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

export function buildPhotosynthesisMicroSystems(params: {
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): PhotosynthesisMicroRig {
  const { anisotropy, disposables } = params;
  const group = new THREE.Group();

  // Shared metallic/glass laboratory hardware materials
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.32,
    metalness: 0.82,
  });
  const darkAnodizedMat = new THREE.MeshStandardMaterial({
    color: 0x16221e,
    roughness: 0.44,
    metalness: 0.56,
  });
  const opticalGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd1fae5,
    roughness: 0.12,
    metalness: 0.06,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tetherMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(brushedSteelMat, darkAnodizedMat, opticalGlassMat, tetherMat);

  // =========================================================================
  // UPGRADE 5: GROUNDED BOTANICAL RHIZOTRON CUTAWAY (ROOT-TO-CANOPY CONTINUUM)
  // =========================================================================
  const rhizoGroup = new THREE.Group();

  // Base steel collar sitting flush on ground (y = 0 local -> -1.24 world)
  const rhizoBaseGeo = new THREE.CylinderGeometry(1.02, 1.06, 0.08, 32);
  const rhizoBaseMesh = new THREE.Mesh(rhizoBaseGeo, darkAnodizedMat);
  rhizoBaseMesh.position.y = 0.04;
  rhizoBaseMesh.castShadow = true;
  rhizoBaseMesh.receiveShadow = true;
  rhizoGroup.add(rhizoBaseMesh);

  // Rear 220° insulated timber/steel retaining wall enclosing back of root chamber
  const backWallStart = Math.PI * 0.42;
  const backWallLen = Math.PI * 1.18;
  const rhizoBackGeo = new THREE.CylinderGeometry(0.96, 0.98, RHIZO_TOP_Y - 0.06, 26, 1, false, backWallStart, backWallLen);
  const rhizoTimberMat = new THREE.MeshStandardMaterial({
    color: 0x4f3b2b,
    roughness: 0.86,
    metalness: 0.08,
  });
  const rhizoBackMesh = new THREE.Mesh(rhizoBackGeo, rhizoTimberMat);
  rhizoBackMesh.position.y = 0.06 + (RHIZO_TOP_Y - 0.06) * 0.5;
  rhizoBackMesh.castShadow = true;
  rhizoBackMesh.receiveShadow = true;
  rhizoGroup.add(rhizoBackMesh);

  // Cutaway Stratified Soil Core (recessed slightly behind the front glass window so roots pop in 3D)
  const rhizoSoilTex = createRhizoSoilTexture(anisotropy, disposables);
  const rhizoSoilMat = new THREE.MeshStandardMaterial({
    map: rhizoSoilTex,
    roughness: 0.94,
    metalness: 0.02,
  });
  // Half-cylinder cutaway block showing soil horizons behind the root network
  const soilCoreGeo = new THREE.CylinderGeometry(0.84, 0.86, RHIZO_TOP_Y - 0.08, 24, 1, false, Math.PI * 0.5, Math.PI);
  const soilCoreMesh = new THREE.Mesh(soilCoreGeo, rhizoSoilMat);
  soilCoreMesh.position.set(0, 0.06 + (RHIZO_TOP_Y - 0.08) * 0.5, -0.04);
  soilCoreMesh.receiveShadow = true;
  rhizoGroup.add(soilCoreMesh);

  // Flat cross-section face capping the soil cutaway directly behind the roots
  const soilFaceGeo = new THREE.PlaneGeometry(1.66, RHIZO_TOP_Y - 0.1);
  const soilFaceMesh = new THREE.Mesh(soilFaceGeo, rhizoSoilMat);
  soilFaceMesh.position.set(0, 0.06 + (RHIZO_TOP_Y - 0.1) * 0.5, -0.04);
  soilFaceMesh.receiveShadow = true;
  rhizoGroup.add(soilFaceMesh);

  // Top soil mulch disc at y = RHIZO_TOP_Y where the hero trunk emerges
  const topSoilGeo = new THREE.CylinderGeometry(0.92, 0.94, 0.07, 28);
  const topSoilMat = new THREE.MeshStandardMaterial({
    color: 0x352418,
    roughness: 0.95,
    metalness: 0.02,
  });
  const topSoilMesh = new THREE.Mesh(topSoilGeo, topSoilMat);
  topSoilMesh.position.y = RHIZO_TOP_Y - 0.02;
  topSoilMesh.receiveShadow = true;
  rhizoGroup.add(topSoilMesh);

  // Top steel observation bezel ring
  const topRimGeo = new THREE.TorusGeometry(0.97, 0.042, 10, 32);
  topRimGeo.rotateX(Math.PI / 2);
  const topRimMesh = new THREE.Mesh(topRimGeo, brushedSteelMat);
  topRimMesh.position.y = RHIZO_TOP_Y + 0.01;
  topRimMesh.castShadow = true;
  rhizoGroup.add(topRimMesh);

  // Curved front optical glass observation window spanning 140° facing camera (+Z / +X)
  const frontGlassGeo = new THREE.CylinderGeometry(0.96, 0.97, RHIZO_TOP_Y - 0.08, 24, 1, true, -Math.PI * 0.38, Math.PI * 0.78);
  const frontGlassMesh = new THREE.Mesh(frontGlassGeo, opticalGlassMat);
  frontGlassMesh.position.y = 0.06 + (RHIZO_TOP_Y - 0.08) * 0.5;
  frontGlassMesh.renderOrder = 7;
  rhizoGroup.add(frontGlassMesh);

  // Vertical glass frame mullions flanking the observation window
  const mullionGeo = new THREE.CylinderGeometry(0.024, 0.024, RHIZO_TOP_Y, 8);
  [-Math.PI * 0.38, Math.PI * 0.4].forEach((ang) => {
    const m = new THREE.Mesh(mullionGeo, brushedSteelMat);
    m.position.set(Math.sin(ang) * 0.965, RHIZO_TOP_Y * 0.5, Math.cos(ang) * 0.965);
    m.castShadow = true;
    rhizoGroup.add(m);
  });

  // Etched miniature depth-scale ruler (0 - 60 cm) along right edge of Rhizotron observation glass
  const rhizoRulerCanvas = document.createElement('canvas');
  rhizoRulerCanvas.width = 96;
  rhizoRulerCanvas.height = 256;
  const rrCtx = rhizoRulerCanvas.getContext('2d')!;
  rrCtx.fillStyle = 'rgba(15, 23, 42, 0.56)';
  rrCtx.fillRect(0, 0, 96, 256);
  for (let i = 0; i <= 6; i++) {
    const y = 14 + (i / 6) * 228;
    rrCtx.strokeStyle = '#e2e8f0';
    rrCtx.lineWidth = i % 2 === 0 ? 3 : 1.5;
    rrCtx.beginPath();
    rrCtx.moveTo(4, y);
    rrCtx.lineTo(i % 2 === 0 ? 28 : 18, y);
    rrCtx.stroke();
    rrCtx.fillStyle = i % 2 === 0 ? '#5eead4' : '#cbd5e1';
    rrCtx.font = 'bold 16px monospace';
    rrCtx.textAlign = 'right';
    rrCtx.fillText(`${i * 10}cm`, 90, y + 5);
  }
  const rhizoRulerTex = new THREE.CanvasTexture(rhizoRulerCanvas);
  rhizoRulerTex.colorSpace = THREE.SRGBColorSpace;
  rhizoRulerTex.anisotropy = anisotropy;
  const rhizoRulerGeo = new THREE.PlaneGeometry(0.15, RHIZO_TOP_Y - 0.1);
  const rhizoRulerMat = new THREE.MeshBasicMaterial({
    map: rhizoRulerTex,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rhizoRulerMesh = new THREE.Mesh(rhizoRulerGeo, rhizoRulerMat);
  rhizoRulerMesh.position.set(0.76, RHIZO_TOP_Y * 0.5, 0.62);
  rhizoRulerMesh.rotation.y = 0.88;
  rhizoRulerMesh.renderOrder = 8;
  rhizoGroup.add(rhizoRulerMesh);
  disposables.push(rhizoRulerTex, rhizoRulerGeo, rhizoRulerMat);

  // 3D Subterranean Taproot + Lateral Root Network + Glowing Fine Root Hairs
  const rootBarkMat = new THREE.MeshStandardMaterial({
    color: 0x8b6b49,
    emissive: 0x2b1d0f,
    emissiveIntensity: 0.15,
    roughness: 0.84,
    metalness: 0.04,
  });
  const rootHairMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    transparent: true,
    opacity: 0.86,
  });

  const rootCurves: THREE.CatmullRomCurve3[] = [];
  const rootGeos: THREE.BufferGeometry[] = [];

  // Central taproot plunging from trunk collar down to C-horizon
  const tapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, RHIZO_TOP_Y - 0.02, 0.08),
    new THREE.Vector3(0.04, RHIZO_TOP_Y * 0.66, 0.22),
    new THREE.Vector3(-0.03, RHIZO_TOP_Y * 0.34, 0.26),
    new THREE.Vector3(0.02, 0.1, 0.2),
  ]);
  rootCurves.push(tapCurve);
  const tapGeo = new THREE.TubeGeometry(tapCurve, 14, 0.052, 8, false);
  rootGeos.push(tapGeo);
  rhizoGroup.add(new THREE.Mesh(tapGeo, rootBarkMat));

  // 6 branching lateral roots spreading across the visible glass cutaway window
  const lateralSpecs: Array<[number, number, number, number]> = [
    [-0.58, 0.52, 0.34, 0.026],
    [-0.68, 0.34, 0.44, 0.022],
    [-0.38, 0.18, 0.56, 0.02],
    [0.56, 0.5, 0.36, 0.026],
    [0.66, 0.32, 0.46, 0.022],
    [0.36, 0.16, 0.58, 0.02],
  ];
  const starchNodePositions: THREE.Vector3[] = [];

  lateralSpecs.forEach(([ex, ey, ez, rad], idx) => {
    const startY = RHIZO_TOP_Y - 0.08 - (idx % 3) * 0.12;
    const midX = ex * 0.52;
    const midY = (startY + ey) * 0.52 + 0.04;
    const midZ = Math.max(0.18, ez * 0.72);
    const lc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, startY, 0.18),
      new THREE.Vector3(midX, midY, midZ),
      new THREE.Vector3(ex, ey, ez),
    ]);
    rootCurves.push(lc);
    const lg = new THREE.TubeGeometry(lc, 12, rad, 7, false);
    rootGeos.push(lg);
    rhizoGroup.add(new THREE.Mesh(lg, rootBarkMat));

    // Store 2 starch-sink granule anchor points per lateral root
    starchNodePositions.push(lc.getPoint(0.55), lc.getPoint(0.86));

    // Fine glowing absorption root hairs branching off each lateral root
    for (let h = 0; h < 3; h++) {
      const basePt = lc.getPoint(0.45 + h * 0.24);
      const hairEnd = basePt.clone().add(
        new THREE.Vector3((ex > 0 ? 1 : -1) * (0.09 + h * 0.03), -0.06 - h * 0.02, 0.08 + (h % 2) * 0.04),
      );
      const hc = new THREE.CatmullRomCurve3([
        basePt,
        basePt.clone().lerp(hairEnd, 0.5).add(new THREE.Vector3(0, 0.02, 0.02)),
        hairEnd,
      ]);
      const hg = new THREE.TubeGeometry(hc, 6, 0.006, 5, false);
      rootGeos.push(hg);
      rhizoGroup.add(new THREE.Mesh(hg, rootHairMat));
    }
  });

  // Luminous Root Starch Storage Nodules (glow bright pearl-gold as nocturnal phloem fills root reserves)
  const starchNodGeo = new THREE.DodecahedronGeometry(0.034, 0);
  const starchNodMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });
  const starchNodMesh = new THREE.InstancedMesh(starchNodGeo, starchNodMat, starchNodePositions.length);
  starchNodMesh.frustumCulled = false;
  rhizoGroup.add(starchNodMesh);

  // Daytime Soil Water Uptake Droplets flowing from soil pores -> root hairs -> up taproot into Xylem
  const rhizoWaterGeo = new THREE.SphereGeometry(0.022, 8, 8);
  const rhizoWaterMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rhizoWaterCount = 28;
  const rhizoWaterMesh = new THREE.InstancedMesh(rhizoWaterGeo, rhizoWaterMat, rhizoWaterCount);
  rhizoWaterMesh.frustumCulled = false;
  rhizoWaterMesh.renderOrder = 6;
  rhizoGroup.add(rhizoWaterMesh);

  // Nocturnal Phloem Sucrose Export Droplets travelling DOWN taproot & out into lateral root starch sinks
  const rhizoSucroseGeo = new THREE.OctahedronGeometry(0.022, 0);
  const rhizoSucroseMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rhizoSucroseCount = 20;
  const rhizoSucroseMesh = new THREE.InstancedMesh(rhizoSucroseGeo, rhizoSucroseMat, rhizoSucroseCount);
  rhizoSucroseMesh.frustumCulled = false;
  rhizoSucroseMesh.renderOrder = 6;
  rhizoGroup.add(rhizoSucroseMesh);

  // Small crisp curved plaque at the front-bottom bezel of the rhizotron
  const rhizoPlate = createMicroHeaderPlate(384, 72, anisotropy, disposables);
  const rhizoPlateGeo = new THREE.PlaneGeometry(0.84, 0.16);
  const rhizoPlateMat = new THREE.MeshBasicMaterial({ map: rhizoPlate.tex, side: THREE.DoubleSide });
  const rhizoPlateMesh = new THREE.Mesh(rhizoPlateGeo, rhizoPlateMat);
  rhizoPlateMesh.position.set(0, 0.08, 1.035);
  rhizoPlateMesh.rotation.x = -0.22;
  rhizoGroup.add(rhizoPlateMesh);

  group.add(rhizoGroup);

  // =========================================================================
  // UPGRADE 1: 3D MAGNIFIED LEAF CROSS-SECTION & ANIMATED STOMATA CUTAWAY
  // =========================================================================
  const leafStageGroup = new THREE.Group();
  leafStageGroup.position.set(-1.55, 0.0, 0.72);
  leafStageGroup.rotation.y = 0.44;

  // Grounded laboratory pedestal stand (base flush at y = 0)
  const standBaseGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.07, 18);
  const standBase = new THREE.Mesh(standBaseGeo, darkAnodizedMat);
  standBase.position.y = 0.035;
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  const standPostGeo = new THREE.CylinderGeometry(0.032, 0.04, 1.28, 10);
  const standPost = new THREE.Mesh(standPostGeo, brushedSteelMat);
  standPost.position.y = 0.68;
  standPost.castShadow = true;
  leafStageGroup.add(standBase, standPost);

  // Magnified Tissue Stage Container centered at y = 1.62
  const tissuePivot = new THREE.Group();
  tissuePivot.position.set(0, 1.62, 0);
  leafStageGroup.add(tissuePivot);

  // Beveled dark frame rails around the 1.12 × 0.74 × 0.44 leaf cutaway block
  const frameBarHGeo = new THREE.BoxGeometry(1.18, 0.042, 0.48);
  const topBar = new THREE.Mesh(frameBarHGeo, darkAnodizedMat);
  topBar.position.y = 0.39;
  const botBar = new THREE.Mesh(frameBarHGeo, darkAnodizedMat);
  botBar.position.y = -0.39;
  const frameBarVGeo = new THREE.BoxGeometry(0.042, 0.82, 0.48);
  const leftBar = new THREE.Mesh(frameBarVGeo, brushedSteelMat);
  leftBar.position.x = -0.58;
  const rightBar = new THREE.Mesh(frameBarVGeo, brushedSteelMat);
  rightBar.position.x = 0.58;
  tissuePivot.add(topBar, botBar, leftBar, rightBar);

  // Front & back optical specimen cover glass
  const stageGlassGeo = new THREE.PlaneGeometry(1.12, 0.74);
  const stageGlassF = new THREE.Mesh(stageGlassGeo, opticalGlassMat);
  stageGlassF.position.z = 0.23;
  stageGlassF.renderOrder = 7;
  tissuePivot.add(stageGlassF);

  // 1A. Waxy Cuticle + Upper Epidermis (y = +0.27 -> +0.35)
  const cuticleGeo = new THREE.BoxGeometry(1.1, 0.036, 0.42);
  const cuticleMat = new THREE.MeshPhysicalMaterial({
    color: 0xa3e635,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });
  const cuticleMesh = new THREE.Mesh(cuticleGeo, cuticleMat);
  cuticleMesh.position.y = 0.34;
  tissuePivot.add(cuticleMesh);

  const upperEpiGeo = new THREE.BoxGeometry(0.145, 0.072, 0.39);
  const upperEpiMat = new THREE.MeshStandardMaterial({
    color: 0x65a30d,
    roughness: 0.42,
    transparent: true,
    opacity: 0.82,
  });
  for (let i = 0; i < 7; i++) {
    const cell = new THREE.Mesh(upperEpiGeo, upperEpiMat);
    cell.position.set(-0.46 + i * 0.153, 0.282, 0);
    tissuePivot.add(cell);
  }

  // 1B. Palisade Mesophyll Columnar Cells packed with glowing 3D Chloroplasts (y = +0.02 -> +0.24)
  const palisadeCellGeo = new THREE.CapsuleGeometry(0.056, 0.12, 6, 10);
  const palisadeCellMat = new THREE.MeshPhysicalMaterial({
    color: 0x22c55e,
    roughness: 0.25,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const chloroBeadGeo = new THREE.SphereGeometry(0.022, 8, 6);
  chloroBeadGeo.scale(1.35, 0.72, 0.95);
  const chloroBeadMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x34d399,
    emissiveIntensity: 0.8,
    roughness: 0.28,
  });

  const palisadeChloroAnchors: THREE.Vector3[] = [];
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row < 2; row++) {
      const cx = -0.45 + col * 0.15;
      const cz = row === 0 ? 0.08 : -0.09;
      const pCell = new THREE.Mesh(palisadeCellGeo, palisadeCellMat);
      pCell.position.set(cx, 0.135, cz);
      tissuePivot.add(pCell);

      // 3 chloroplasts packed along cell wall per palisade column
      for (let k = 0; k < 3; k++) {
        palisadeChloroAnchors.push(
          new THREE.Vector3(
            cx + (k % 2 === 0 ? -0.024 : 0.024),
            0.075 + k * 0.055,
            cz + (k === 1 ? 0.024 : -0.014),
          ),
        );
      }
    }
  }
  const palisadeChloroMesh = new THREE.InstancedMesh(
    chloroBeadGeo,
    chloroBeadMat,
    palisadeChloroAnchors.length,
  );
  palisadeChloroMesh.frustumCulled = false;
  tissuePivot.add(palisadeChloroMesh);

  // 1C. Spongy Mesophyll Parenchyma Cells surrounding open substomatal air cavity (y = -0.24 -> 0.0)
  const spongyCellGeo = new THREE.DodecahedronGeometry(0.068, 1);
  const spongyCellMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    roughness: 0.55,
    transparent: true,
    opacity: 0.62,
  });
  const spongyCoords: Array<[number, number, number]> = [
    [-0.44, -0.06, 0.06],
    [-0.31, -0.17, -0.06],
    [-0.22, -0.05, 0.1],
    [-0.42, -0.19, 0.04],
    [0.24, -0.05, 0.08],
    [0.34, -0.17, -0.05],
    [0.45, -0.07, 0.04],
    [0.42, -0.19, 0.09],
  ];
  spongyCoords.forEach(([sx, sy, sz]) => {
    const sc = new THREE.Mesh(spongyCellGeo, spongyCellMat);
    sc.position.set(sx, sy, sz);
    sc.scale.set(1.1, 0.88, 0.95);
    tissuePivot.add(sc);
  });

  // 1D. Central Leaf Vascular Bundle (Xylem blue top + Phloem gold bottom + Bundle Sheath)
  const bundleSheathGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.41, 14, 1, true);
  bundleSheathGeo.rotateX(Math.PI / 2);
  const bundleSheathMat = new THREE.MeshStandardMaterial({
    color: 0x86efac,
    roughness: 0.42,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
  });
  const bundleSheath = new THREE.Mesh(bundleSheathGeo, bundleSheathMat);
  bundleSheath.position.set(-0.02, -0.05, 0.0);
  tissuePivot.add(bundleSheath);

  const microXylemGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.43, 8);
  microXylemGeo.rotateX(Math.PI / 2);
  const microXylemMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.9,
    roughness: 0.22,
  });
  const microPhloemGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.43, 8);
  microPhloemGeo.rotateX(Math.PI / 2);
  const microPhloemMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.24,
  });
  [-0.036, 0.0, 0.036].forEach((dx) => {
    const mx = new THREE.Mesh(microXylemGeo, microXylemMat);
    mx.position.set(-0.02 + dx, -0.005, 0);
    const mp = new THREE.Mesh(microPhloemGeo, microPhloemMat);
    mp.position.set(-0.02 + dx, -0.095, 0);
    tissuePivot.add(mx, mp);
  });

  // 1E. Lower Epidermis flanking the animated Stomatal Pore at x = 0, y = -0.30
  const lowerEpiGeo = new THREE.BoxGeometry(0.36, 0.068, 0.39);
  const lowerEpiL = new THREE.Mesh(lowerEpiGeo, upperEpiMat);
  lowerEpiL.position.set(-0.36, -0.31, 0);
  const lowerEpiR = new THREE.Mesh(lowerEpiGeo, upperEpiMat);
  lowerEpiR.position.set(0.36, -0.31, 0);
  tissuePivot.add(lowerEpiL, lowerEpiR);

  // Twin Sculpted Kidney-Shaped Guard Cells (dynamically bow open/closed with stomatalAperturePct!)
  const guardCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, -0.14),
    new THREE.Vector3(-0.048, 0.0, -0.07),
    new THREE.Vector3(-0.062, 0.0, 0.0),
    new THREE.Vector3(-0.048, 0.0, 0.07),
    new THREE.Vector3(0.0, 0.0, 0.14),
  ]);
  const guardCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, -0.14),
    new THREE.Vector3(0.048, 0.0, -0.07),
    new THREE.Vector3(0.062, 0.0, 0.0),
    new THREE.Vector3(0.048, 0.0, 0.07),
    new THREE.Vector3(0.0, 0.0, 0.14),
  ]);
  const guardGeoL = new THREE.TubeGeometry(guardCurveL, 14, 0.036, 8, false);
  const guardGeoR = new THREE.TubeGeometry(guardCurveR, 14, 0.036, 8, false);
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.52,
    roughness: 0.3,
  });
  const guardCellL = new THREE.Mesh(guardGeoL, guardMat);
  guardCellL.position.set(-0.025, -0.31, 0);
  const guardCellR = new THREE.Mesh(guardGeoR, guardMat);
  guardCellR.position.set(0.025, -0.31, 0);
  tissuePivot.add(guardCellL, guardCellR);

  // Subtle glowing stomatal pore throat indicator
  const poreGlowGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.09, 12);
  const poreGlowMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const poreGlow = new THREE.Mesh(poreGlowGeo, poreGlowMat);
  poreGlow.position.set(0, -0.31, 0);
  tissuePivot.add(poreGlow);

  // Micro Gas Exchange Particles diffusing directly THROUGH the stomatal pore
  const microGasGeo = new THREE.SphereGeometry(0.017, 7, 7);
  const microCo2Mat = new THREE.MeshBasicMaterial({
    color: 0xc084fc,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const microO2Mat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const microH2oMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const microGasCount = 14;
  const microCo2Mesh = new THREE.InstancedMesh(microGasGeo, microCo2Mat, microGasCount);
  const microO2Mesh = new THREE.InstancedMesh(microGasGeo, microO2Mat, microGasCount);
  const microH2oMesh = new THREE.InstancedMesh(microGasGeo, microH2oMat, microGasCount);
  [microCo2Mesh, microO2Mesh, microH2oMesh].forEach((m) => {
    m.frustumCulled = false;
    m.renderOrder = 6;
    tissuePivot.add(m);
  });

  // Top Header Plaque on Leaf Cross-Section Stage
  const leafPlate = createMicroHeaderPlate(512, 84, anisotropy, disposables);
  const leafPlateGeo = new THREE.PlaneGeometry(1.12, 0.19);
  const leafPlateMat = new THREE.MeshBasicMaterial({ map: leafPlate.tex, side: THREE.DoubleSide });
  const leafPlateMesh = new THREE.Mesh(leafPlateGeo, leafPlateMat);
  leafPlateMesh.position.set(0, 0.51, 0.02);
  tissuePivot.add(leafPlateMesh);

  // Optical Callout Tether linking Leaf Cross-Section up to a sunlit hero canopy leaf
  const leafTetherCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.12, 1.98, 0.52),
    new THREE.Vector3(-0.78, 2.34, 0.36),
    new THREE.Vector3(-0.48, 2.62, 0.18),
  ]);
  const leafTetherGeo = new THREE.TubeGeometry(leafTetherCurve, 14, 0.008, 6, false);
  const leafTetherMesh = new THREE.Mesh(leafTetherGeo, tetherMat);
  group.add(leafTetherMesh);
  group.add(leafStageGroup);

  // =========================================================================
  // UPGRADE 2: MAGNIFIED 3D CHLOROPLAST ELECTRON CHAIN & CALVIN CYCLE ENGINE
  // =========================================================================
  const chloroStageGroup = new THREE.Group();
  chloroStageGroup.position.set(1.52, 0.0, 0.12);
  chloroStageGroup.rotation.y = -0.44;

  // Grounded slender stand supporting the Chloroplast Optical Pod at y = 2.02
  const cBaseMesh = new THREE.Mesh(standBaseGeo, darkAnodizedMat);
  cBaseMesh.position.y = 0.035;
  cBaseMesh.castShadow = true;
  const cPostGeo = new THREE.CylinderGeometry(0.028, 0.036, 1.62, 10);
  const cPostMesh = new THREE.Mesh(cPostGeo, brushedSteelMat);
  cPostMesh.position.y = 0.84;
  cPostMesh.castShadow = true;
  chloroStageGroup.add(cBaseMesh, cPostMesh);

  const chloroPod = new THREE.Group();
  chloroPod.position.set(0, 2.02, 0);
  chloroStageGroup.add(chloroPod);

  // Half-sectioned translucent double-membrane Chloroplast Envelope Shell
  const envelopeGeo = new THREE.SphereGeometry(0.56, 24, 16, Math.PI * 0.15, Math.PI * 1.7, 0.15, Math.PI - 0.3);
  envelopeGeo.scale(1.22, 0.78, 0.88);
  const envelopeMat = new THREE.MeshPhysicalMaterial({
    color: 0x10b981,
    emissive: 0x064e3b,
    emissiveIntensity: 0.28,
    roughness: 0.18,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const envelopeMesh = new THREE.Mesh(envelopeGeo, envelopeMat);
  envelopeMesh.rotation.y = Math.PI;
  envelopeMesh.renderOrder = 7;
  chloroPod.add(envelopeMesh);

  // Glowing equatorial rim ring framing the cutaway aperture
  const podRimGeo = new THREE.TorusGeometry(0.58, 0.018, 8, 36);
  podRimGeo.scale(1.18, 0.76, 1.0);
  const podRimMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.65,
    roughness: 0.28,
    metalness: 0.5,
  });
  const podRim = new THREE.Mesh(podRimGeo, podRimMat);
  podRim.position.z = 0.08;
  chloroPod.add(podRim);

  // 3 Stacked Thylakoid Grana Columns (left half of chloroplast: x = -0.34 -> -0.02)
  const thylakoidDiscGeo = new THREE.CylinderGeometry(0.086, 0.086, 0.028, 16);
  const thylakoidMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    emissive: 0x16a34a,
    emissiveIntensity: 0.42,
    roughness: 0.34,
  });
  const granaPositions: Array<[number, number, number, number]> = [
    [-0.38, -0.06, 0.02, 5],
    [-0.19, -0.03, -0.04, 6],
    [-0.02, -0.07, 0.03, 4],
  ];
  granaPositions.forEach(([gx, gy, gz, count]) => {
    for (let d = 0; d < count; d++) {
      const disc = new THREE.Mesh(thylakoidDiscGeo, thylakoidMat);
      disc.position.set(gx, gy - 0.07 + d * 0.038, gz);
      chloroPod.add(disc);
    }
  });

  // Stroma Lamellae Bridges linking the 3 Grana stacks
  const lamellaGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6);
  lamellaGeo.rotateZ(Math.PI / 2);
  const lam1 = new THREE.Mesh(lamellaGeo, thylakoidMat);
  lam1.position.set(-0.28, 0.0, -0.01);
  const lam2 = new THREE.Mesh(lamellaGeo, thylakoidMat);
  lam2.position.set(-0.1, -0.02, 0.0);
  chloroPod.add(lam1, lam2);

  // Reaction Center Nodes: PSII (cyan-emerald), Cyt b6f (teal), PSI (chartreuse), ATP Synthase (rotating gold rotor)
  const rcGeo = new THREE.OctahedronGeometry(0.046, 1);
  const ps2Mat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });
  const cytMat = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const ps1Mat = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: 0x84cc16,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });
  const ps2Node = new THREE.Mesh(rcGeo, ps2Mat);
  ps2Node.position.set(-0.38, 0.14, 0.05);
  const cytNode = new THREE.Mesh(rcGeo, cytMat);
  cytNode.position.set(-0.19, 0.18, 0.02);
  cytNode.scale.setScalar(0.84);
  const ps1Node = new THREE.Mesh(rcGeo, ps1Mat);
  ps1Node.position.set(-0.02, 0.11, 0.06);
  chloroPod.add(ps2Node, cytNode, ps1Node);

  // Rotating ATP Synthase Molecular Rotor sitting on the right grana stack
  const atpRotorGroup = new THREE.Group();
  atpRotorGroup.position.set(-0.02, 0.22, 0.04);
  const atpStemGeo = new THREE.CylinderGeometry(0.014, 0.018, 0.08, 8);
  const atpHeadGeo = new THREE.CylinderGeometry(0.046, 0.036, 0.048, 6);
  const atpMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
    roughness: 0.24,
    metalness: 0.35,
  });
  atpRotorGroup.add(new THREE.Mesh(atpStemGeo, atpMat));
  const atpHead = new THREE.Mesh(atpHeadGeo, atpMat);
  atpHead.position.y = 0.05;
  atpRotorGroup.add(atpHead);
  chloroPod.add(atpRotorGroup);

  // Z-Scheme Electron Transport Path (PSII -> Cyt b6f -> PSI -> NADP+ Reductase)
  const etcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.38, 0.14, 0.06),
    new THREE.Vector3(-0.29, 0.24, 0.07),
    new THREE.Vector3(-0.19, 0.18, 0.05),
    new THREE.Vector3(-0.1, 0.09, 0.07),
    new THREE.Vector3(-0.02, 0.11, 0.08),
    new THREE.Vector3(0.09, 0.19, 0.07),
  ]);
  const etcTrackGeo = new THREE.TubeGeometry(etcCurve, 24, 0.006, 6, false);
  const etcTrackMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  chloroPod.add(new THREE.Mesh(etcTrackGeo, etcTrackMat));

  const electronGeo = new THREE.SphereGeometry(0.018, 7, 7);
  const electronMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const electronCount = 10;
  const electronMesh = new THREE.InstancedMesh(electronGeo, electronMat, electronCount);
  electronMesh.frustumCulled = false;
  electronMesh.renderOrder = 6;
  chloroPod.add(electronMesh);

  // ATP / NADPH Energy Carrier Sparks bridging Light Reactions -> Calvin Cycle
  const atpSparkGeo = new THREE.OctahedronGeometry(0.02, 0);
  const atpSparkMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const atpSparkCount = 8;
  const atpSparkMesh = new THREE.InstancedMesh(atpSparkGeo, atpSparkMat, atpSparkCount);
  atpSparkMesh.frustumCulled = false;
  atpSparkMesh.renderOrder = 6;
  chloroPod.add(atpSparkMesh);

  // Rotating 3D Calvin Cycle Ring in the Stroma (right half: x = +0.29, y = 0.02)
  const calvinGroup = new THREE.Group();
  calvinGroup.position.set(0.29, 0.02, 0.04);
  const calvinRingGeo = new THREE.TorusGeometry(0.165, 0.016, 8, 32);
  const calvinRingMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0x9333ea,
    emissiveIntensity: 0.85,
    roughness: 0.22,
  });
  calvinGroup.add(new THREE.Mesh(calvinRingGeo, calvinRingMat));

  // 3 Directional Arrow Chevrons riding around the Calvin Cycle (Fixation -> Reduction -> Regeneration)
  const arrowGeo = new THREE.ConeGeometry(0.032, 0.072, 6);
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xe879f9,
    emissive: 0xa855f7,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  for (let a = 0; a < 3; a++) {
    const ang = (a / 3) * Math.PI * 2;
    const ar = new THREE.Mesh(arrowGeo, arrowMat);
    ar.position.set(Math.cos(ang) * 0.165, Math.sin(ang) * 0.165, 0);
    ar.rotation.z = ang;
    calvinGroup.add(ar);
  }
  chloroPod.add(calvinGroup);

  // Crystalline 3D Hexagonal Glucose (C6H12O6) Prisms exported from the Calvin Cycle!
  const hexShape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const hx = Math.cos(ang) * 0.032;
    const hy = Math.sin(ang) * 0.032;
    if (i === 0) hexShape.moveTo(hx, hy);
    else hexShape.lineTo(hx, hy);
  }
  hexShape.closePath();
  const glucoseHexGeo = new THREE.ExtrudeGeometry(hexShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  glucoseHexGeo.center();
  const glucoseHexMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xeab308,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.3,
  });
  const glucoseCount = 6;
  const glucoseMesh = new THREE.InstancedMesh(glucoseHexGeo, glucoseHexMat, glucoseCount);
  glucoseMesh.frustumCulled = false;
  glucoseMesh.renderOrder = 6;
  chloroPod.add(glucoseMesh);

  // Stroma Starch Reserve Granules nestled in lower stroma (swell by day, shrink as mobilized at night)
  const stromaStarchGeo = new THREE.IcosahedronGeometry(0.038, 1);
  const stromaStarchMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.38,
  });
  const stromaStarchCoords: Array<[number, number, number]> = [
    [0.14, -0.22, -0.02],
    [0.24, -0.24, 0.05],
    [0.34, -0.21, -0.03],
    [0.21, -0.26, -0.08],
  ];
  const stromaStarchMesh = new THREE.InstancedMesh(
    stromaStarchGeo,
    stromaStarchMat,
    stromaStarchCoords.length,
  );
  stromaStarchMesh.frustumCulled = false;
  chloroPod.add(stromaStarchMesh);

  // Header Plaque above Chloroplast Pod
  const chloroPlate = createMicroHeaderPlate(512, 84, anisotropy, disposables);
  const chloroPlateGeo = new THREE.PlaneGeometry(1.14, 0.19);
  const chloroPlateMat = new THREE.MeshBasicMaterial({ map: chloroPlate.tex, side: THREE.DoubleSide });
  const chloroPlateMesh = new THREE.Mesh(chloroPlateGeo, chloroPlateMat);
  chloroPlateMesh.position.set(0, 0.56, 0.04);
  chloroPod.add(chloroPlateMesh);

  // Optical Callout Tether linking Chloroplast Engine to hero crown
  const chloroTetherCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.95, 2.28, 0.08),
    new THREE.Vector3(0.62, 2.58, 0.06),
    new THREE.Vector3(0.32, 2.86, 0.04),
  ]);
  const chloroTetherGeo = new THREE.TubeGeometry(chloroTetherCurve, 14, 0.008, 6, false);
  group.add(new THREE.Mesh(chloroTetherGeo, tetherMat));
  group.add(chloroStageGroup);

  disposables.push(
    rhizoBaseGeo,
    rhizoBackGeo,
    rhizoTimberMat,
    rhizoSoilMat,
    soilCoreGeo,
    soilFaceGeo,
    topSoilGeo,
    topSoilMat,
    topRimGeo,
    frontGlassGeo,
    mullionGeo,
    rootBarkMat,
    rootHairMat,
    ...rootGeos,
    starchNodGeo,
    starchNodMat,
    rhizoWaterGeo,
    rhizoWaterMat,
    rhizoSucroseGeo,
    rhizoSucroseMat,
    rhizoPlateGeo,
    rhizoPlateMat,
    standBaseGeo,
    standPostGeo,
    frameBarHGeo,
    frameBarVGeo,
    stageGlassGeo,
    cuticleGeo,
    cuticleMat,
    upperEpiGeo,
    upperEpiMat,
    palisadeCellGeo,
    palisadeCellMat,
    chloroBeadGeo,
    chloroBeadMat,
    spongyCellGeo,
    spongyCellMat,
    bundleSheathGeo,
    bundleSheathMat,
    microXylemGeo,
    microXylemMat,
    microPhloemGeo,
    microPhloemMat,
    lowerEpiGeo,
    guardGeoL,
    guardGeoR,
    guardMat,
    poreGlowGeo,
    poreGlowMat,
    microGasGeo,
    microCo2Mat,
    microO2Mat,
    microH2oMat,
    leafPlateGeo,
    leafPlateMat,
    leafTetherGeo,
    cPostGeo,
    envelopeGeo,
    envelopeMat,
    podRimGeo,
    podRimMat,
    thylakoidDiscGeo,
    thylakoidMat,
    lamellaGeo,
    rcGeo,
    ps2Mat,
    cytMat,
    ps1Mat,
    atpStemGeo,
    atpHeadGeo,
    atpMat,
    etcTrackGeo,
    etcTrackMat,
    electronGeo,
    electronMat,
    atpSparkGeo,
    atpSparkMat,
    calvinRingGeo,
    calvinRingMat,
    arrowGeo,
    arrowMat,
    glucoseHexGeo,
    glucoseHexMat,
    stromaStarchGeo,
    stromaStarchMat,
    chloroPlateGeo,
    chloroPlateMat,
    chloroTetherGeo,
  );

  let animClock = 0;
  let lastPlateKey = '';

  const redrawPlates = (snap: ExternalPhotosynthesisSnapshot) => {
    const key = `${snap.isDay ? 1 : 0}|${snap.stomatalAperturePct}|${Math.round(snap.electronTransportJ)}|${snap.atpNadphFlux}|${snap.starchReservePct}|${snap.xylemWaterPullLHr}`;
    if (key === lastPlateKey) return;
    lastPlateKey = key;

    // 1. Leaf Cross-Section Plaque
    {
      const { ctx, canvas, tex } = leafPlate;
      ctx.fillStyle = '#0c1613';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const accent = snap.isDay ? '#34d399' : '#f59e0b';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
      ctx.fillStyle = accent;
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('LEAF CROSS-SECTION', 18, 34);
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'right';
      ctx.fillText(`STOMATA ${snap.stomatalAperturePct}%`, canvas.width - 18, 34);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 17px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        snap.isDay
          ? 'CO₂ ↑ IN  ·  O₂ & H₂O ↓ OUT  ·  PALISADE ACTIVE'
          : 'GUARD CELLS CLOSED  ·  DARK RESPIRATION',
        18,
        66,
      );
      tex.needsUpdate = true;
    }

    // 2. Chloroplast Engine Plaque
    {
      const { ctx, canvas, tex } = chloroPlate;
      ctx.fillStyle = '#0c1613';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const accent = snap.isDay ? '#22d3ee' : '#facc15';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
      ctx.fillStyle = accent;
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('CHLOROPLAST · CALVIN CYCLE', 18, 34);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      ctx.fillText(`ATP ${snap.atpNadphFlux}%`, canvas.width - 18, 34);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 17px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        snap.isDay
          ? `e⁻ J: ${snap.electronTransportJ} µmol · C₆H₁₂O₆: ${snap.glucoseGTreeHr} g/h`
          : `STARCH MOBILIZATION · RESERVE ${snap.starchReservePct}%`,
        18,
        66,
      );
      tex.needsUpdate = true;
    }

    // 3. Rhizotron Base Plaque
    {
      const { ctx, canvas, tex } = rhizoPlate;
      ctx.fillStyle = '#0d1512';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const accent = snap.isDay ? '#38bdf8' : '#facc15';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
      ctx.fillStyle = accent;
      ctx.font = 'bold 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        snap.isDay
          ? `RHIZOTRON · XYLEM H₂O ↑ ${snap.xylemWaterPullLHr} L/h`
          : `RHIZOTRON · PHLOEM STARCH SINK ${snap.starchReservePct}%`,
        canvas.width * 0.5,
        44,
      );
      tex.needsUpdate = true;
    }
  };

  const update: PhotosynthesisMicroRig['update'] = (delta, elapsed, ctx) => {
    const { snapshot, showSystem, isPlaying } = ctx;
    if (isPlaying) animClock += delta;
    const t = animClock;

    redrawPlates(snapshot);

    // Show/hide optical callout pods with showSystem toggle while keeping grounded rhizotron always present
    leafStageGroup.visible = showSystem;
    chloroStageGroup.visible = showSystem;
    leafTetherMesh.visible = showSystem;
    tetherMat.opacity = showSystem ? 0.34 + 0.14 * Math.sin(elapsed * 2.5) : 0;

    const photoAct = snapshot.chlorophyllActivity;
    const stomataFrac = THREE.MathUtils.clamp(snapshot.stomatalAperturePct / 100, 0.04, 1.0);
    const starchFrac = THREE.MathUtils.clamp(snapshot.starchReservePct / 100, 0.15, 1.0);
    const phloemFrac = THREE.MathUtils.clamp(snapshot.phloemSucroseExportPct / 100, 0.1, 1.0);

    // --- UPGRADE 5 ANIMATION: RHIZOTRON WATER UPTAKE & NOCTURNAL STARCH SINKS ---
    rootHairMat.emissiveIntensity = snapshot.isDay ? 0.3 + photoAct * 1.15 : 0.12;
    starchNodMat.emissiveIntensity = !snapshot.isDay
      ? 0.65 + starchFrac * 1.25
      : 0.22 + starchFrac * 0.45;
    for (let i = 0; i < starchNodePositions.length; i++) {
      const pos = starchNodePositions[i];
      const sc = (0.55 + starchFrac * 0.72) * (0.94 + 0.06 * Math.sin(t * 2.2 + i));
      _dummy.position.copy(pos);
      _dummy.rotation.set(t * 0.3 + i, t * 0.4, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      starchNodMesh.setMatrixAt(i, _dummy.matrix);
    }
    starchNodMesh.instanceMatrix.needsUpdate = true;

    // Daytime soil moisture -> root hairs -> up taproot into xylem
    const xylemSpeed = THREE.MathUtils.clamp(snapshot.xylemWaterPullLHr / 1.8, 0.15, 1.6);
    rhizoWaterMat.opacity = snapshot.isDay ? 0.38 + photoAct * 0.56 : 0.14;
    for (let i = 0; i < rhizoWaterCount; i++) {
      const curve = rootCurves[i % rootCurves.length];
      // Flows from root tip (u = 1) UPWARD toward stem collar (u = 0)
      const p = (t * 0.34 * xylemSpeed + (i / rhizoWaterCount)) % 1;
      const u = 1.0 - p;
      curve.getPoint(u, _vA);
      _dummy.position.set(
        _vA.x + Math.sin(t * 3 + i) * 0.014,
        _vA.y,
        _vA.z + 0.018,
      );
      const sc = Math.sin(p * Math.PI) * (snapshot.isDay ? 1.15 : 0.55);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(Math.max(0.01, sc));
      _dummy.updateMatrix();
      rhizoWaterMesh.setMatrixAt(i, _dummy.matrix);
    }
    rhizoWaterMesh.instanceMatrix.needsUpdate = true;

    // Nocturnal/evening Phloem Sucrose flowing DOWN taproot & out into lateral roots
    rhizoSucroseMat.opacity = !snapshot.isDay ? 0.5 + phloemFrac * 0.46 : 0.22 + phloemFrac * 0.28;
    for (let i = 0; i < rhizoSucroseCount; i++) {
      const curve = rootCurves[1 + (i % (rootCurves.length - 1))];
      // Flows DOWNWARD from collar (u = 0) out to root tips (u = 1)
      const p = (t * (0.24 + phloemFrac * 0.36) + (i / rhizoSucroseCount)) % 1;
      curve.getPoint(p, _vA);
      _dummy.position.set(_vA.x, _vA.y - 0.012, _vA.z + 0.022);
      const sc = Math.sin(p * Math.PI) * (!snapshot.isDay ? 1.25 : 0.72);
      _dummy.rotation.set(t * 2 + i, t * 1.5, 0);
      _dummy.scale.setScalar(Math.max(0.01, sc));
      _dummy.updateMatrix();
      rhizoSucroseMesh.setMatrixAt(i, _dummy.matrix);
    }
    rhizoSucroseMesh.instanceMatrix.needsUpdate = true;

    if (!showSystem) return;

    // --- UPGRADE 1 ANIMATION: LEAF CROSS-SECTION & STOMATAL GUARD CELLS ---
    // Physically swell and bow guard cells outward when open, pinch tight when closed
    const poreHalfGap = THREE.MathUtils.lerp(0.012, 0.072, stomataFrac);
    guardCellL.position.x = THREE.MathUtils.lerp(guardCellL.position.x, -poreHalfGap, 0.12);
    guardCellR.position.x = THREE.MathUtils.lerp(guardCellR.position.x, poreHalfGap, 0.12);
    const turgorScale = 0.78 + stomataFrac * 0.36;
    guardCellL.scale.set(turgorScale, 0.92 + stomataFrac * 0.2, 1.0);
    guardCellR.scale.set(turgorScale, 0.92 + stomataFrac * 0.2, 1.0);
    guardMat.emissiveIntensity = 0.22 + stomataFrac * 0.75;
    poreGlow.scale.set(0.35 + stomataFrac * 1.15, 1, 0.55 + stomataFrac * 0.85);
    poreGlowMat.opacity = snapshot.isDay ? 0.1 + stomataFrac * 0.38 : 0.04;

    // Palisade chloroplasts pulse and subtly re-orient with daylight PAR
    chloroBeadMat.emissiveIntensity = snapshot.isDay ? 0.35 + photoAct * 1.15 : 0.12;
    for (let i = 0; i < palisadeChloroAnchors.length; i++) {
      const a = palisadeChloroAnchors[i];
      _dummy.position.set(
        a.x,
        a.y + Math.sin(t * 2.2 + i * 0.7) * 0.008 * (0.3 + photoAct),
        a.z,
      );
      _dummy.rotation.set(0, t * (0.4 + photoAct * 1.1) + i, 0.25);
      _dummy.scale.setScalar(0.88 + photoAct * 0.24);
      _dummy.updateMatrix();
      palisadeChloroMesh.setMatrixAt(i, _dummy.matrix);
    }
    palisadeChloroMesh.instanceMatrix.needsUpdate = true;

    microXylemMat.emissiveIntensity = snapshot.isDay ? 0.45 + photoAct * 1.1 : 0.15;
    microPhloemMat.emissiveIntensity = !snapshot.isDay ? 0.65 + phloemFrac * 0.95 : 0.35 + phloemFrac * 0.45;

    // Gas diffusion streams moving directly through the animated stomatal pore
    microCo2Mat.color.setHex(snapshot.isDay ? 0xc084fc : 0xfb923c);
    for (let i = 0; i < microGasCount; i++) {
      const p = (t * (0.36 + photoAct * 0.55) + i / microGasCount) % 1;
      const spreadX = Math.sin(i * 2.3 + p * 3.1) * (0.025 + p * 0.24);
      const spreadZ = Math.cos(i * 1.7) * 0.09;
      if (snapshot.isDay) {
        // CO2 enters UP through stomatal pore (-0.48 -> +0.06) into spongy cavity
        _dummy.position.set(spreadX * Math.max(0.25, p), THREE.MathUtils.lerp(-0.46, 0.04, p), spreadZ);
      } else {
        // Nocturnal respiration: slow amber CO2 seeping OUT downward
        _dummy.position.set(spreadX * 0.4, THREE.MathUtils.lerp(-0.12, -0.48, p), spreadZ);
      }
      const sc = Math.sin(p * Math.PI) * (snapshot.isDay ? 0.65 + stomataFrac * 0.6 : 0.6);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(Math.max(0.01, sc));
      _dummy.updateMatrix();
      microCo2Mesh.setMatrixAt(i, _dummy.matrix);

      // O2 exits DOWN out of open stomatal pore during daylight
      microO2Mesh.visible = snapshot.isDay && photoAct > 0.05;
      if (microO2Mesh.visible) {
        const po = (t * (0.4 + photoAct * 0.65) + i / microGasCount + 0.33) % 1;
        _dummy.position.set(
          Math.cos(i * 2.1) * (0.04 + po * 0.16),
          THREE.MathUtils.lerp(0.02, -0.5, po),
          Math.sin(i * 1.9) * 0.09,
        );
        _dummy.scale.setScalar(Math.max(0.01, Math.sin(po * Math.PI) * (0.6 + photoAct * 0.65)));
        _dummy.updateMatrix();
        microO2Mesh.setMatrixAt(i, _dummy.matrix);
      }

      // H2O transpiration vapor exits DOWN out of open stomatal pore driven by stomata * VPD
      const transStrength = snapshot.isDay ? stomataFrac * THREE.MathUtils.clamp(snapshot.ambientVpdKpa / 1.8, 0.2, 1.2) : 0;
      microH2oMesh.visible = transStrength > 0.08;
      if (microH2oMesh.visible) {
        const pw = (t * (0.32 + transStrength * 0.5) + i / microGasCount + 0.66) % 1;
        _dummy.position.set(
          Math.sin(i * 3.1 + pw * 4) * (0.03 + pw * 0.18),
          THREE.MathUtils.lerp(-0.18, -0.56, pw),
          Math.cos(i * 2.5) * 0.08,
        );
        _dummy.scale.setScalar(Math.max(0.01, Math.sin(pw * Math.PI) * (0.7 + transStrength * 0.55)));
        _dummy.updateMatrix();
        microH2oMesh.setMatrixAt(i, _dummy.matrix);
      }
    }
    microCo2Mesh.instanceMatrix.needsUpdate = true;
    if (microO2Mesh.visible) microO2Mesh.instanceMatrix.needsUpdate = true;
    if (microH2oMesh.visible) microH2oMesh.instanceMatrix.needsUpdate = true;

    // --- UPGRADE 2 ANIMATION: CHLOROPLAST ELECTRON CHAIN & CALVIN CYCLE ---
    const jRate = THREE.MathUtils.clamp(snapshot.electronTransportJ / 160, 0, 1.25);
    const activeLight = snapshot.isDay && jRate > 0.04;

    ps2Mat.emissiveIntensity = activeLight ? 0.55 + jRate * 1.35 : 0.12;
    cytMat.emissiveIntensity = activeLight ? 0.45 + jRate * 1.05 : 0.1;
    ps1Mat.emissiveIntensity = activeLight ? 0.55 + jRate * 1.35 : 0.12;
    thylakoidMat.emissiveIntensity = activeLight ? 0.25 + jRate * 0.65 : 0.08;

    // ATP Synthase rotor spins proportionally to proton motive force / J
    if (activeLight && isPlaying) {
      atpRotorGroup.rotation.y += delta * (1.8 + jRate * 5.2);
      calvinGroup.rotation.z -= delta * (0.55 + photoAct * 2.1);
    }

    // Z-Scheme Electron Sparks along thylakoid chain
    electronMesh.visible = activeLight;
    etcTrackMat.opacity = activeLight ? 0.22 + jRate * 0.45 : 0.06;
    if (activeLight) {
      for (let i = 0; i < electronCount; i++) {
        const p = (t * (0.48 + jRate * 0.9) + i / electronCount) % 1;
        etcCurve.getPoint(p, _vA);
        _dummy.position.copy(_vA);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(0.65 + 0.55 * Math.sin(p * Math.PI));
        _dummy.updateMatrix();
        electronMesh.setMatrixAt(i, _dummy.matrix);
      }
      electronMesh.instanceMatrix.needsUpdate = true;
    }

    // ATP / NADPH carrier sparks jumping from thylakoid/ATP Synthase into Calvin Cycle ring
    atpSparkMesh.visible = activeLight;
    if (activeLight) {
      for (let i = 0; i < atpSparkCount; i++) {
        const p = (t * (0.42 + jRate * 0.65) + i / atpSparkCount) % 1;
        const arcY = Math.sin(p * Math.PI) * 0.11;
        _dummy.position.set(
          THREE.MathUtils.lerp(0.02, 0.25, p),
          THREE.MathUtils.lerp(0.22, 0.08, p) + arcY,
          0.05 + Math.sin(p * Math.PI * 2 + i) * 0.03,
        );
        _dummy.rotation.set(t * 3 + i, t * 2, 0);
        _dummy.scale.setScalar(Math.max(0.01, Math.sin(p * Math.PI) * 1.15));
        _dummy.updateMatrix();
        atpSparkMesh.setMatrixAt(i, _dummy.matrix);
      }
      atpSparkMesh.instanceMatrix.needsUpdate = true;
    }

    // Crystalline Hexagonal C6H12O6 Glucose Rings emerging from Calvin Cycle & exporting downward
    glucoseMesh.visible = activeLight || phloemFrac > 0.25;
    calvinRingMat.emissiveIntensity = activeLight ? 0.55 + photoAct * 1.1 : 0.16;
    for (let i = 0; i < glucoseCount; i++) {
      const p = (t * (0.24 + photoAct * 0.45) + i / glucoseCount) % 1;
      _vB.set(
        THREE.MathUtils.lerp(0.29, 0.54, p),
        THREE.MathUtils.lerp(-0.12, -0.34, p),
        0.06 + Math.sin(p * Math.PI) * 0.05,
      );
      _dummy.position.copy(_vB);
      _dummy.rotation.set(t * 1.2 + i, t * 1.6, p * Math.PI);
      const sc = Math.sin(p * Math.PI) * (activeLight ? 1.15 : 0.65);
      _dummy.scale.setScalar(Math.max(0.01, sc));
      _dummy.updateMatrix();
      glucoseMesh.setMatrixAt(i, _dummy.matrix);
    }
    glucoseMesh.instanceMatrix.needsUpdate = true;

    // Diurnal Stroma Starch Granules scale with starchReservePct
    stromaStarchMat.emissiveIntensity = !snapshot.isDay ? 0.55 + starchFrac * 0.7 : 0.2 + starchFrac * 0.35;
    for (let i = 0; i < stromaStarchCoords.length; i++) {
      const [sx, sy, sz] = stromaStarchCoords[i];
      _dummy.position.set(sx, sy, sz);
      _dummy.rotation.set(0.3 * i, t * 0.25, 0);
      _dummy.scale.setScalar(0.45 + starchFrac * 0.78);
      _dummy.updateMatrix();
      stromaStarchMesh.setMatrixAt(i, _dummy.matrix);
    }
    stromaStarchMesh.instanceMatrix.needsUpdate = true;
  };

  // Pre-seed colors for palisade chloroplasts so they have rich organic emerald variation
  for (let i = 0; i < palisadeChloroAnchors.length; i++) {
    _col.setHSL(0.36 + ((i % 5) - 2) * 0.015, 0.72, 0.45 + (i % 3) * 0.05);
    palisadeChloroMesh.setColorAt(i, _col);
  }
  if (palisadeChloroMesh.instanceColor) palisadeChloroMesh.instanceColor.needsUpdate = true;

  return { group, update };
}
