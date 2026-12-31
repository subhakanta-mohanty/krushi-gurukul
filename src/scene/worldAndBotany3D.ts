import * as THREE from 'three';

export interface SoilHeatmapUniforms {
  uWet: { value: number };
  uSpread: { value: number };
  uModeHeatmap: { value: number };
  uWaterTable: { value: number };
  uSalinity: { value: number };
  uTime: { value: number };
}

/**
 * Extends a soil horizon MeshStandardMaterial with a physical spatial moisture wetting-bulb
 * shader, wavy pedological horizon transition shading, high-EC salt efflorescence, and
 * scientific moisture heatmap isolines across the exposed 3D cutaway faces.
 */
export function attachSoilHeatmapShader(
  mat: THREE.MeshStandardMaterial,
  horizonKey: 'topsoil' | 'loam' | 'subsoil',
): SoilHeatmapUniforms {
  const uniforms: SoilHeatmapUniforms = {
    uWet: { value: 0.45 },
    uSpread: { value: 1.0 },
    uModeHeatmap: { value: 0.0 },
    uWaterTable: { value: 0.0 },
    uSalinity: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  mat.customProgramCacheKey = () => `soil-heatmap-pbr-${horizonKey}-v2`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader =
      `varying vec3 vSoilWorldPos;\nvarying float vSoilNormY;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vSoilNormY = clamp(position.y + 0.5, 0.0, 1.0);
         vSoilWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader =
      `varying vec3 vSoilWorldPos;
       varying float vSoilNormY;
       uniform float uWet;
       uniform float uSpread;
       uniform float uModeHeatmap;
       uniform float uWaterTable;
       uniform float uSalinity;
       uniform float uTime;
      ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Organic wavy pedological boundary perturbation across cutaway face
         float wave = sin(vSoilWorldPos.x * 2.8 + vSoilWorldPos.z * 2.1) * 0.08 +
                      cos(vSoilWorldPos.x * 5.7 - vSoilWorldPos.z * 4.3) * 0.04;
         float ny = clamp(vSoilNormY + wave, 0.0, 1.0);

         // Lateral distance to nearest drip row (x = +/-1.05, +/-2.25) & emitter (z spacing 0.74)
         float absX = abs(vSoilWorldPos.x);
         float distX = min(abs(absX - 1.05), abs(absX - 2.25));
         float zWrapped = abs(mod(vSoilWorldPos.z + 2.22, 0.74) - 0.37);
         float spreadNorm = max(0.55, uSpread);
         float radial = length(vec2(distX / spreadNorm, zWrapped / (0.85 + 0.25 * spreadNorm)));
         float bulb = exp(-radial * radial * 4.4);

         float horizonBias = ${
           horizonKey === 'topsoil'
             ? 'mix(0.76, 1.18, ny)'
             : horizonKey === 'loam'
               ? 'mix(0.84, 1.14, bulb)'
               : 'mix(0.72, 1.16, 1.0 - ny)'
         };
         float localWet = clamp(uWet * (0.58 + 0.62 * bulb) * horizonBias, 0.0, 1.0);

         ${
           horizonKey === 'subsoil'
             ? `float wtBand = smoothstep(uWaterTable + 0.14, max(0.0, uWaterTable - 0.04), ny) * step(0.05, uWaterTable);
                localWet = max(localWet, wtBand * 0.96);`
             : ''
         }

         if (uModeHeatmap < 0.5) {
           // Physical wet soil albedo darkening + natural horizon boundary humus gradient
           float wetDarken = mix(1.06, 0.52, localWet);
           float horizonBlend = smoothstep(0.0, 0.18, ny) * smoothstep(1.0, 0.82, ny);
           diffuseColor.rgb *= wetDarken * mix(0.88, 1.03, horizonBlend);

           // High-EC mineral salt crusting on dry upper rim
           ${
             horizonKey === 'topsoil'
               ? `float saltPattern = fract(sin(dot(floor(vSoilWorldPos.xz * 48.0), vec2(12.9898, 78.233))) * 43758.5453);
                  float saltMask = step(0.72, saltPattern) * uSalinity * (1.0 - bulb) * smoothstep(0.65, 0.98, ny);
                  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.82, 0.76), saltMask * 0.58);`
               : ''
           }
         } else {
           // Calibrated engineering finite-element moisture heatmap (amber dry -> teal moist -> cyan saturated)
           vec3 dryCol = vec3(0.72, 0.36, 0.12);
           vec3 optCol = vec3(0.07, 0.56, 0.50);
           vec3 satCol = vec3(0.20, 0.72, 0.92);
           vec3 heatCol = localWet < 0.52
             ? mix(dryCol, optCol, localWet / 0.52)
             : mix(optCol, satCol, (localWet - 0.52) / 0.48);

           float contourPhase = fract(localWet * 5.0 - uTime * 0.14);
           float isoline = smoothstep(0.06, 0.0, abs(contourPhase - 0.5));
           heatCol += vec3(0.28, 0.86, 0.82) * isoline * (0.24 + 0.30 * localWet);

           diffuseColor.rgb = mix(diffuseColor.rgb * 0.46, heatCol, 0.70);
         }
        `,
      );
  };

  return uniforms;
}

export interface FoliageSubsurfaceUniforms {
  uSunDir: { value: THREE.Vector3 };
  uSubsurfaceStrength: { value: number };
  uChlorosis: { value: number };
}

/**
 * Extends foliage MeshPhysicalMaterials with realistic backlit chlorophyll subsurface
 * forward-scattering and physiological chlorosis response under hypoxic or Ca-flow stress.
 */
export function attachFoliageSubsurfaceShader(
  mat: THREE.MeshPhysicalMaterial,
  variantKey: 'main' | 'crown' | 'lower',
): FoliageSubsurfaceUniforms {
  const uniforms: FoliageSubsurfaceUniforms = {
    uSunDir: { value: new THREE.Vector3(0.45, 0.8, 0.4) },
    uSubsurfaceStrength: { value: 0.75 },
    uChlorosis: { value: 0.0 },
  };

  mat.customProgramCacheKey = () => `foliage-sss-pbr-${variantKey}-v1`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader =
      `varying vec3 vLeafWorldNormal;\n` +
      shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
         vLeafWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    shader.fragmentShader =
      `varying vec3 vLeafWorldNormal;
       uniform vec3 uSunDir;
       uniform float uSubsurfaceStrength;
       uniform float uChlorosis;
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float chlorosisAmt = clamp(uChlorosis * ${variantKey === 'lower' ? '1.15' : variantKey === 'crown' ? '0.78' : '0.95'}, 0.0, 0.68);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.58, 0.24), chlorosisAmt);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `{
             float sunAlign = dot(normalize(vLeafWorldNormal), normalize(uSunDir));
             float backScatter = pow(clamp(-sunAlign * 0.65 + 0.35, 0.0, 1.0), 1.65);
             float rimWrap = pow(clamp(1.0 - abs(sunAlign), 0.0, 1.0), 1.8) * 0.35;
             vec3 sssGlow = diffuseColor.rgb * vec3(0.56, 0.88, 0.28) * (backScatter + rimWrap) * uSubsurfaceStrength;
             reflectedLight.directDiffuse += sssGlow;
           }
           #include <opaque_fragment>`,
        );
  };

  return uniforms;
}

export interface BedWetUniforms {
  uWet: { value: number };
  uIrrig: { value: number };
  uTime: { value: number };
}

export interface WindUniforms {
  uTime: { value: number };
  uWindFactor: { value: number };
}

/**
 * Extends the raised-bed cocopeat MeshStandardMaterial with real-time localized dark/glistening
 * wetting rings around every drip emitter (x = +/-1.05, +/-2.25; z pitch = 0.74m).
 */
export function attachBedWetRingShader(mat: THREE.MeshStandardMaterial): BedWetUniforms {
  const uniforms: BedWetUniforms = {
    uWet: { value: 0.45 },
    uIrrig: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  mat.customProgramCacheKey = () => 'raised-bed-wet-rings-v1';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader =
      `varying vec3 vBedWorldPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vBedWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader =
      `varying vec3 vBedWorldPos;
       uniform float uWet;
       uniform float uIrrig;
       uniform float uTime;
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           {
             float absX = abs(vBedWorldPos.x);
             float dx = min(abs(absX - 1.05), abs(absX - 2.25));
             float dz = abs(mod(vBedWorldPos.z + 2.22, 0.74) - 0.37);
             float wobble = sin(vBedWorldPos.x * 24.0 + vBedWorldPos.z * 19.0) * 0.014;
             float rad = length(vec2(dx, dz)) + wobble;
             float wetRadius = mix(0.08, 0.25, clamp(uWet, 0.0, 1.0)) + uIrrig * 0.04;
             float wetRing = 1.0 - smoothstep(wetRadius * 0.32, wetRadius, rad);
             float edgeBand = smoothstep(wetRadius * 0.68, wetRadius * 0.88, rad) *
                              (1.0 - smoothstep(wetRadius * 0.88, wetRadius * 1.1, rad));
             float topSurface = step(0.04, vBedWorldPos.y);
             float darkFactor = mix(1.04, 0.40, wetRing * topSurface * (0.42 + 0.58 * uWet));
             diffuseColor.rgb *= darkFactor;
             diffuseColor.rgb *= (1.0 - edgeBand * topSurface * 0.14 * uWet);
           }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           {
             float absX = abs(vBedWorldPos.x);
             float dx = min(abs(absX - 1.05), abs(absX - 2.25));
             float dz = abs(mod(vBedWorldPos.z + 2.22, 0.74) - 0.37);
             float wobble = sin(vBedWorldPos.x * 24.0 + vBedWorldPos.z * 19.0) * 0.014;
             float rad = length(vec2(dx, dz)) + wobble;
             float wetRadius = mix(0.08, 0.25, clamp(uWet, 0.0, 1.0)) + uIrrig * 0.04;
             float wetRing = 1.0 - smoothstep(wetRadius * 0.32, wetRadius, rad);
             float pulse = 1.0 + 0.08 * sin(uTime * 2.5 - rad * 18.0) * uIrrig;
             float wetGloss = clamp(wetRing * step(0.04, vBedWorldPos.y) * (0.32 * uWet + 0.52 * uIrrig) * pulse, 0.0, 0.88);
             roughnessFactor = mix(roughnessFactor, 0.16, wetGloss);
           }`,
        );
  };

  return uniforms;
}

/**
 * Generates tensioned UV polyfilm roof slope geometry with gentle natural inter-bay pillowing
 * between structural arch trusses while remaining flush across purlins & arch hoops.
 */
export function createPillowRoofSlopeGeometry(
  sideSign: -1 | 1,
  pw: number,
  ph: number,
  ridge: number,
  pd: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sideSign * pw, ph, 0),
    new THREE.Vector3(sideSign * pw * 0.64, ph + 0.56, 0),
    new THREE.Vector3(sideSign * 0.28, ridge - 0.08, 0),
  ]);
  const crossPts = curve.getPoints(14);
  const zSegs = 24;
  const cols = crossPts.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let zi = 0; zi <= zSegs; zi++) {
    const v = zi / zSegs;
    const z = -pd + v * pd * 2;
    // 3 roof bays span [-1, -0.33], [-0.33, 0.33], [0.33, 1] in normalized Z
    const normBay = ((v * 3) % 1 + 1) % 1;
    const zPillow = Math.sin(normBay * Math.PI);

    for (let xi = 0; xi < cols; xi++) {
      const u = xi / (cols - 1);
      const uArchEnv = Math.sin(u * Math.PI);
      const sag = zPillow * uArchEnv * 0.026;
      const pt = crossPts[xi];
      positions.push(pt.x, pt.y - sag, z);
      uvs.push(u, v);
    }
  }

  for (let zi = 0; zi < zSegs; zi++) {
    for (let xi = 0; xi < cols - 1; xi++) {
      const a = zi * cols + xi;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface ProbeOledHandle {
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
  material: THREE.MeshBasicMaterial;
  update: (
    id: string,
    depthCm: number,
    vwcPct: number,
    ecDsM: number,
    tempC: number,
    isSelected: boolean,
  ) => void;
  lastKey: string;
}

/**
 * Builds a crisp field OLED readout mounted on commercial SDI-12 soil probe housing.
 */
export function createProbeOledDisplay(
  geometry: THREE.PlaneGeometry,
  anisotropy: number,
): ProbeOledHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);

  const handle: ProbeOledHandle = {
    mesh,
    texture,
    material,
    lastKey: '',
    update(id, depthCm, vwcPct, ecDsM, tempC, isSelected) {
      const key = `${vwcPct.toFixed(1)}|${ecDsM.toFixed(1)}|${tempC.toFixed(0)}|${isSelected ? 1 : 0}`;
      if (key === handle.lastKey) return;
      handle.lastKey = key;

      ctx.fillStyle = isSelected ? '#0b2621' : '#0b1411';
      ctx.fillRect(0, 0, 256, 128);

      ctx.strokeStyle = isSelected ? '#5eead4' : '#2dd4bf';
      ctx.lineWidth = isSelected ? 6 : 4;
      ctx.strokeRect(3, 3, 250, 122);

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 23px "Source Code Pro", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${id} · ${depthCm}cm`, 16, 33);

      ctx.fillStyle = '#5eead4';
      ctx.font = 'bold 42px "Source Code Pro", monospace';
      ctx.fillText(`${vwcPct.toFixed(1)}%`, 16, 81);

      ctx.fillStyle = '#fb923c';
      ctx.font = 'bold 22px "Source Code Pro", monospace';
      ctx.fillText(`EC ${ecDsM.toFixed(1)}  ${tempC.toFixed(0)}°C`, 16, 114);

      texture.needsUpdate = true;
    },
  };

  return handle;
}

/**
 * Generates serrated Solanum lycopersicum (tomato) leaflet geometry with midrib arch and marginal teeth.
 */
export function createSerratedTomatoLeafGeometry(
  width: number,
  length: number,
  arch = 0.022,
  cup = 0.01,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  const steps = 10;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const envelope = Math.sin(t * Math.PI) * Math.pow(1 - t * 0.45, 0.55);
    const tooth = i < steps && i % 2 === 1 ? 1.18 : 0.88;
    shape.lineTo(width * 0.52 * envelope * tooth, length * t);
  }
  for (let i = steps - 1; i >= 1; i--) {
    const t = i / steps;
    const envelope = Math.sin(t * Math.PI) * Math.pow(1 - t * 0.45, 0.55);
    const tooth = i % 2 === 1 ? 1.18 : 0.88;
    shape.lineTo(-width * 0.52 * envelope * tooth, length * t);
  }
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 2);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const t = Math.min(1, Math.max(0, -z / Math.max(0.001, length)));
    const wNorm = Math.min(1, Math.abs(x) / Math.max(0.001, width * 0.5));
    const y = Math.sin(t * Math.PI) * arch - t * t * arch * 0.92 + wNorm * wNorm * cup;
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an organically curved indeterminate tomato main stem with gentle sinusoidal climb.
 */
export function createOrganicStemGeometry(height: number, bendScale: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.011 * bendScale, height * 0.25, -0.007 * bendScale),
    new THREE.Vector3(-0.009 * bendScale, height * 0.54, 0.01 * bendScale),
    new THREE.Vector3(0.008 * bendScale, height * 0.8, -0.006 * bendScale),
    new THREE.Vector3(0, height, 0),
  ]);
  const geo = new THREE.TubeGeometry(curve, 14, 0.0125, 7, false);
  // Subtle natural stem taper from crown to apical tip
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.min(1, Math.max(0, y / Math.max(0.01, height)));
    const taper = 1.15 - t * 0.45;
    pos.setX(i, pos.getX(i) * taper);
    pos.setZ(i, pos.getZ(i) * taper);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a curved tomato fruit truss peduncle branch arcing naturally under fruit weight.
 */
export function createTrussPeduncleGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.035, 0.012, 0.01),
    new THREE.Vector3(0.072, -0.012, 0.022),
    new THREE.Vector3(0.105, -0.045, 0.028),
  ]);
  return new THREE.TubeGeometry(curve, 10, 0.0042, 6, false);
}

/**
 * Generates an heirloom-ribbed tomato fruit geometry (with subtle 5-lobe longitudinal ridges).
 */
export function createRibbedTomatoGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.026, 16, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const rFactor = 1.0 + 0.08 * Math.cos(ang * 5.0);
    pos.setXYZ(i, x * 1.08 * rFactor, y * 0.86, z * 1.08 * rFactor);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a 5-point green star calyx cap seated atop tomato fruits.
 */
export function createStarCalyxGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const ang = (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.016 : 0.0055;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Generates a 4-lobed bell pepper geometry tapering naturally toward the blossom end.
 */
export function createLobedPepperGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.023, 0.015, 0.062, 16, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const lobe = 1.0 + 0.14 * Math.cos(ang * 4.0);
    const taper = y > 0.022 ? 0.88 : y < -0.022 ? 0.82 : 1.06;
    pos.setXYZ(i, x * lobe * taper, y, z * lobe * taper);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface PollinatorBee {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  centerX: number;
  centerZ: number;
  baseY: number;
  radius: number;
  phase: number;
  speed: number;
}

export function buildPollinatorBees(
  bedXs: readonly number[],
  disposables: Array<{ dispose: () => void }>,
): { group: THREE.Group; bees: PollinatorBee[] } {
  const group = new THREE.Group();
  const bodyGeo = new THREE.SphereGeometry(0.012, 8, 8);
  bodyGeo.scale(0.85, 0.85, 1.45);
  const stripeGeo = new THREE.CylinderGeometry(0.0105, 0.0105, 0.009, 8);
  stripeGeo.rotateX(Math.PI / 2);
  const wingGeo = new THREE.PlaneGeometry(0.018, 0.01);
  wingGeo.translate(0.009, 0, 0);

  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.55,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.65,
  });
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const bees: PollinatorBee[] = [];
  const zAnchors = [-1.1, 0.0, 1.1];
  let idx = 0;
  bedXs.forEach((bx, bIdx) => {
    for (let k = 0; k < 2; k++) {
      const beeGroup = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, yellowMat);
      const stripe = new THREE.Mesh(stripeGeo, blackMat);
      const head = new THREE.Mesh(bodyGeo, blackMat);
      head.scale.setScalar(0.55);
      head.position.z = 0.015;

      const wingL = new THREE.Mesh(wingGeo, wingMat);
      wingL.position.set(0.004, 0.009, 0);
      const wingR = new THREE.Mesh(wingGeo, wingMat);
      wingR.position.set(-0.004, 0.009, 0);
      wingR.rotation.y = Math.PI;

      beeGroup.add(body, stripe, head, wingL, wingR);
      group.add(beeGroup);

      bees.push({
        group: beeGroup,
        wingL,
        wingR,
        centerX: bx,
        centerZ: zAnchors[(bIdx + k) % zAnchors.length],
        baseY: 0.45 + k * 0.16,
        radius: 0.22 + (idx % 3) * 0.06,
        phase: idx * 1.17,
        speed: 1.25 + (idx % 3) * 0.22,
      });
      idx++;
    }
  });

  disposables.push(bodyGeo, stripeGeo, wingGeo, yellowMat, blackMat, wingMat);
  return { group, bees };
}

export interface FluxArrowItem {
  group: THREE.Group;
  bx: number;
  bz: number;
  baseY: number;
  phase: number;
}

export interface FluxArrowsRig {
  root: THREE.Group;
  transpirationGroup: THREE.Group;
  transpirationArrows: FluxArrowItem[];
  transpirationMat: THREE.MeshBasicMaterial;
  infiltrationGroup: THREE.Group;
  infiltrationArrows: FluxArrowItem[];
  infiltrationMat: THREE.MeshBasicMaterial;
  drainageGroup: THREE.Group;
  drainageArrows: FluxArrowItem[];
  drainageMat: THREE.MeshBasicMaterial;
}

export function buildFluxArrowsRig(
  bedXs: readonly number[],
  slabW: number,
  slabD: number,
  disposables: Array<{ dispose: () => void }>,
): FluxArrowsRig {
  const root = new THREE.Group();
  const shaftGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.16, 8);
  const headGeo = new THREE.ConeGeometry(0.025, 0.06, 10);

  const makeArrow = (mat: THREE.Material) => {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(shaftGeo, mat);
    shaft.position.y = -0.02;
    const head = new THREE.Mesh(headGeo, mat);
    head.position.y = 0.09;
    g.add(shaft, head);
    return g;
  };

  // 1. Transpiration Up-Arrows (shown cleanly during moisture/soil diagnostics)
  const transpirationGroup = new THREE.Group();
  const transpirationMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const transpirationArrows: FluxArrowItem[] = [];
  bedXs.forEach((bx, bIdx) => {
    [-1.1, 0.0, 1.1].forEach((bz, zIdx) => {
      const g = makeArrow(transpirationMat);
      g.position.set(bx, 0.72, bz);
      transpirationGroup.add(g);
      transpirationArrows.push({
        group: g,
        bx,
        bz,
        baseY: 0.72,
        phase: (bIdx * 0.23 + zIdx * 0.34) % 1,
      });
    });
  });

  // 2. Soil Infiltration Down-Arrows along front cutaway perimeter
  const infiltrationGroup = new THREE.Group();
  const infiltrationMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const infiltrationArrows: FluxArrowItem[] = [];
  bedXs.forEach((bx, bIdx) => {
    const g = makeArrow(infiltrationMat);
    g.rotation.x = Math.PI;
    g.position.set(bx, -0.14, slabD * 0.5 + 0.08);
    infiltrationGroup.add(g);
    infiltrationArrows.push({
      group: g,
      bx,
      bz: slabD * 0.5 + 0.08,
      baseY: -0.12,
      phase: (bIdx * 0.27) % 1,
    });
  });

  // 3. Subsurface French Drain Outflow Arrows
  const drainageGroup = new THREE.Group();
  const drainageMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const drainageArrows: FluxArrowItem[] = [];
  [-1.65, 1.65].forEach((dx, dIdx) => {
    const g = makeArrow(drainageMat);
    g.rotation.x = Math.PI / 2;
    g.position.set(dx, -0.45, slabD * 0.5 + 0.24);
    drainageGroup.add(g);
    drainageArrows.push({
      group: g,
      bx: dx,
      bz: slabD * 0.5 + 0.18,
      baseY: 0,
      phase: dIdx * 0.5,
    });
  });

  void slabW;
  root.add(transpirationGroup, infiltrationGroup, drainageGroup);
  disposables.push(
    shaftGeo,
    headGeo,
    transpirationMat,
    infiltrationMat,
    drainageMat,
  );

  return {
    root,
    transpirationGroup,
    transpirationArrows,
    transpirationMat,
    infiltrationGroup,
    infiltrationArrows,
    infiltrationMat,
    drainageGroup,
    drainageArrows,
    drainageMat,
  };
}

/**
 * Generates a high-detail transparent leaf-spray CanvasTexture (twig + veined leaflets)
 * for realistic alphaTest tree canopies, shrubs, and herbaceous cover crops.
 */
export function createLeafSprayTexture(
  disposables: Array<{ dispose: () => void }>,
  anisotropy = 4,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Subtle woody central twig & sub-stems
  ctx.strokeStyle = '#3f2e1f';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.96);
  ctx.quadraticCurveTo(size * 0.48, size * 0.55, size * 0.51, size * 0.14);
  ctx.stroke();

  const drawLeaflet = (
    cx: number,
    cy: number,
    angle: number,
    len: number,
    wid: number,
    hueShift: number,
    lightPct: number,
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Leaf body silhouette (pointed ovate shape)
    const grad = ctx.createLinearGradient(0, 0, 0, -len);
    const h = 92 + hueShift;
    grad.addColorStop(0, `hsl(${h - 6}, 38%, ${Math.max(16, lightPct - 10)}%)`);
    grad.addColorStop(0.55, `hsl(${h}, 42%, ${lightPct}%)`);
    grad.addColorStop(1, `hsl(${h + 10}, 48%, ${Math.min(62, lightPct + 11)}%)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-wid, -len * 0.25, -wid * 0.92, -len * 0.72, 0, -len);
    ctx.bezierCurveTo(wid * 0.92, -len * 0.72, wid, -len * 0.25, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle dark serrated contour edge
    ctx.strokeStyle = `hsla(${h - 8}, 32%, ${Math.max(12, lightPct - 16)}%, 0.55)`;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Midrib + fine lateral veins
    ctx.strokeStyle = `hsla(${h + 12}, 42%, ${Math.min(72, lightPct + 20)}%, 0.58)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(0, -len * 0.9);
    ctx.stroke();

    ctx.lineWidth = 0.8;
    for (let v = 1; v <= 4; v++) {
      const vy = -len * (0.18 + v * 0.16);
      const vw = wid * (0.62 - v * 0.08);
      ctx.beginPath();
      ctx.moveTo(0, vy);
      ctx.lineTo(-vw, vy - len * 0.08);
      ctx.moveTo(0, vy);
      ctx.lineTo(vw, vy - len * 0.08);
      ctx.stroke();
    }
    ctx.restore();
  };

  // Seeded organic cluster of 22 overlapping leaflets
  let seed = 7331;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const nodes: Array<[number, number, number, number, number]> = [
    [0.5, 0.82, -1.05, 62, 24],
    [0.5, 0.82, 1.02, 60, 23],
    [0.5, 0.72, -0.78, 72, 27],
    [0.5, 0.72, 0.8, 70, 26],
    [0.49, 0.62, -1.25, 58, 22],
    [0.51, 0.62, 1.2, 56, 22],
    [0.49, 0.54, -0.62, 74, 28],
    [0.51, 0.54, 0.64, 72, 27],
    [0.5, 0.44, -0.92, 68, 26],
    [0.5, 0.44, 0.88, 66, 25],
    [0.5, 0.36, -0.45, 66, 24],
    [0.5, 0.36, 0.46, 65, 24],
    [0.5, 0.28, -0.72, 54, 21],
    [0.5, 0.28, 0.74, 54, 21],
    [0.51, 0.22, -0.22, 52, 20],
    [0.51, 0.22, 0.22, 50, 20],
    [0.51, 0.16, 0.02, 54, 21],
  ];
  // Outer back-layer darker leaves
  for (const [nx, ny, ang, len, wid] of nodes) {
    const jx = (rnd() - 0.5) * 18;
    const jy = (rnd() - 0.5) * 14;
    drawLeaflet(
      size * nx + jx,
      size * ny + jy,
      ang + (rnd() - 0.5) * 0.22,
      len * (0.85 + rnd() * 0.25),
      wid * (0.85 + rnd() * 0.2),
      (rnd() - 0.5) * 14,
      30 + rnd() * 11,
    );
  }
  // Inner foreground sunlit leaflets for layered depth
  for (let i = 0; i < 6; i++) {
    drawLeaflet(
      size * (0.4 + rnd() * 0.2),
      size * (0.3 + rnd() * 0.42),
      (rnd() - 0.5) * 1.4,
      44 + rnd() * 20,
      17 + rnd() * 8,
      4 + rnd() * 10,
      40 + rnd() * 12,
    );
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

/**
 * Generates a delicate feathery pinnate marigold leaf CanvasTexture (alpha-cutout).
 */
export function createMarigoldLeafTexture(
  disposables: Array<{ dispose: () => void }>,
  anisotropy = 4,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Central rachis stem
  ctx.strokeStyle = '#365314';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.98);
  ctx.lineTo(size * 0.5, size * 0.08);
  ctx.stroke();

  // Opposite paired serrated lance-shaped leaflets (authentic Tagetes foliage)
  const pairs = 6;
  for (let p = 0; p < pairs; p++) {
    const t = p / (pairs - 1);
    const y = size * (0.86 - t * 0.7);
    const span = (1 - Math.abs(t - 0.42) * 0.95) * 68 + 20;
    const wid = (1 - t * 0.35) * 16 + 6;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(size * 0.5, y);
      ctx.rotate(dir * (0.95 - t * 0.32));
      const grad = ctx.createLinearGradient(0, 0, 0, -span);
      grad.addColorStop(0, '#2d4a13');
      grad.addColorStop(0.6, '#3f6e1b');
      grad.addColorStop(1, '#588c24');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-wid, -span * 0.35, -wid * 0.45, -span * 0.75);
      ctx.lineTo(0, -span);
      ctx.lineTo(wid * 0.45, -span * 0.75);
      ctx.quadraticCurveTo(wid, -span * 0.35, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(132, 204, 22, 0.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(0, -span * 0.88);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Terminal leaflet
  ctx.fillStyle = '#4d7c0f';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.19);
  ctx.quadraticCurveTo(size * 0.43, size * 0.1, size * 0.5, size * 0.02);
  ctx.quadraticCurveTo(size * 0.57, size * 0.1, size * 0.5, size * 0.19);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

/**
 * Generates vertical fibrous bark bump texture for realistic tree trunks & limbs.
 */
export function createBarkBumpTexture(
  disposables: Array<{ dispose: () => void }>,
  anisotropy = 4,
): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, size, size);
  let seed = 1973;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 95; i++) {
    const x = rnd() * size;
    const w = 1 + rnd() * 4;
    const shade = Math.round(45 + rnd() * 140);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, 0, w, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

/**
 * Builds a gracefully curved 3-blade grass clump BufferGeometry pivoted at bottom center.
 */
export function createMultiBladeGrassGeometry(
  bladeWidth = 0.055,
  bladeHeight = 0.27,
): THREE.BufferGeometry {
  const segsY = 3;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const bladeConfigs = [
    { yaw: 0.0, lean: 0.09, hScale: 1.0, wScale: 1.0, ox: -0.016, oz: 0.0 },
    { yaw: 2.15, lean: 0.11, hScale: 0.84, wScale: 0.9, ox: 0.018, oz: -0.012 },
    { yaw: 4.25, lean: 0.08, hScale: 0.72, wScale: 0.85, ox: 0.0, oz: 0.02 },
  ];

  let vOffset = 0;
  for (const b of bladeConfigs) {
    const cosY = Math.cos(b.yaw);
    const sinY = Math.sin(b.yaw);
    for (let j = 0; j <= segsY; j++) {
      const t = j / segsY;
      const w = bladeWidth * b.wScale * (1.0 - t * 0.88) * 0.5;
      const y = bladeHeight * b.hScale * t;
      const bend = b.lean * t * t;
      for (const s of [-1, 1]) {
        const lx = s * w;
        const lz = bend;
        const rx = lx * cosY - lz * sinY + b.ox;
        const rz = lx * sinY + lz * cosY + b.oz;
        positions.push(rx, y, rz);
        uvs.push(s > 0 ? 1 : 0, t);
      }
    }
    for (let j = 0; j < segsY; j++) {
      const a = vOffset + j * 2;
      const bIdx = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, bIdx, c, bIdx, d, c);
    }
    vOffset += (segsY + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates realistic multi-branched irregular shelterbelt windbreak trees
 * with textured fibrous bark trunks/limbs and layered alpha-cutout leaf-spray canopies.
 */
export function buildRealisticTreesInstanced(
  treeCoords: ReadonlyArray<readonly [number, number, number]>,
  disposables: Array<{ dispose: () => void }>,
  anisotropy = 4,
): { group: THREE.Group; windUniform: WindUniforms } {
  const group = new THREE.Group();
  const windUniform: WindUniforms = { uTime: { value: 0 }, uWindFactor: { value: 1.0 } };

  // Tapered bark limb segment pivoted at bottom (0 -> 1)
  const limbGeo = new THREE.CylinderGeometry(0.036, 0.088, 1.0, 8);
  limbGeo.translate(0, 0.5, 0);
  const barkBump = createBarkBumpTexture(disposables, anisotropy);
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x523c2c,
    roughness: 0.94,
    metalness: 0.02,
    bumpMap: barkBump,
    bumpScale: 0.025,
  });

  // Curved alpha-cutout leaf-spray card (2x2 gently bowed patch catching sunlight naturally)
  const sprayTex = createLeafSprayTexture(disposables, anisotropy);
  const sprayGeo = new THREE.PlaneGeometry(0.95, 0.95, 2, 2);
  const sPos = sprayGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const sx = sPos.getX(i);
    const sy = sPos.getY(i);
    // Gentle organic arch so sprays read volumetrically from every orbit angle
    sPos.setZ(i, -(sx * sx + sy * sy) * 0.28);
  }
  sprayGeo.computeVertexNormals();

  const foliageMat = new THREE.MeshStandardMaterial({
    map: sprayTex,
    color: 0xffffff,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.02,
  });
  foliageMat.customProgramCacheKey = () => 'tree-leaf-spray-wind-v3';
  foliageMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, windUniform);
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWindFactor;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 tInstWp = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           tInstWp = instanceMatrix * tInstWp;
         #endif
         float tipFlex = clamp(uv.y, 0.0, 1.0);
         float windSpeed = 1.0 + (uWindFactor - 1.0) * 0.65;
         float tPhase = uTime * 1.6 * windSpeed + tInstWp.x * 0.7 + tInstWp.z * 0.55;
         transformed.x += sin(tPhase) * 0.068 * uWindFactor * tipFlex;
         transformed.z += cos(tPhase * 0.87) * 0.052 * uWindFactor * tipFlex;`,
      );
  };

  // Per tree: 1 trunk + 3 main limbs + 3 secondary forks = 7 limbs; 20 angled leaf-spray cards
  const limbsPerTree = 7;
  const spraysPerTree = 20;
  const limbsMesh = new THREE.InstancedMesh(limbGeo, barkMat, treeCoords.length * limbsPerTree);
  const canopyMesh = new THREE.InstancedMesh(sprayGeo, foliageMat, treeCoords.length * spraysPerTree);
  limbsMesh.castShadow = true;
  limbsMesh.receiveShadow = true;
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  let lIdx = 0;
  let cIdx = 0;

  treeCoords.forEach(([tx, tz, sc], idx) => {
    const yaw = idx * 1.37;
    // Main trunk
    dummy.position.set(tx, -1.24, tz);
    dummy.rotation.set((idx % 2 === 0 ? 1 : -1) * 0.04, yaw, 0.03);
    dummy.scale.set(sc * 1.28, sc * 1.32, sc * 1.28);
    dummy.updateMatrix();
    limbsMesh.setMatrixAt(lIdx++, dummy.matrix);

    // 3 primary angled limbs + 3 higher fork twigs
    for (let b = 0; b < 3; b++) {
      const ba = yaw + (b / 3) * Math.PI * 2;
      dummy.position.set(tx, -1.24 + sc * 0.8, tz);
      dummy.rotation.set(Math.sin(ba) * 0.58, ba, -Math.cos(ba) * 0.58);
      dummy.scale.set(sc * 0.62, sc * 0.88, sc * 0.62);
      dummy.updateMatrix();
      limbsMesh.setMatrixAt(lIdx++, dummy.matrix);

      const fa = ba + 0.52;
      dummy.position.set(
        tx + Math.cos(ba) * sc * 0.34,
        -1.24 + sc * 1.32,
        tz + Math.sin(ba) * sc * 0.34,
      );
      dummy.rotation.set(Math.sin(fa) * 0.72, fa, -Math.cos(fa) * 0.72);
      dummy.scale.set(sc * 0.35, sc * 0.52, sc * 0.35);
      dummy.updateMatrix();
      limbsMesh.setMatrixAt(lIdx++, dummy.matrix);
    }

    // 20 fanned curved leaf-spray cards arranged in an airy layered natural crown
    for (let s = 0; s < spraysPerTree; s++) {
      const layer = s < 8 ? 0 : s < 16 ? 1 : 2;
      const layerCount = layer === 2 ? 4 : 8;
      const slot = s < 8 ? s : s < 16 ? s - 8 : s - 16;
      const az = yaw + (slot / layerCount) * Math.PI * 2 + layer * 0.44 + ((idx + s) % 3) * 0.14;
      const rad = layer === 0 ? 0.56 : layer === 1 ? 0.38 : 0.14;
      const cy = layer === 0 ? 1.46 : layer === 1 ? 1.78 : 2.08;
      const jitterY = ((idx * 7 + s * 13) % 10) / 10 * 0.16 - 0.08;

      dummy.position.set(
        tx + Math.cos(az) * rad * sc,
        -1.24 + (cy + jitterY) * sc,
        tz + Math.sin(az) * rad * sc,
      );
      // Tilt sprays outward like natural sunlit boughs
      const tilt = layer === 0 ? 0.92 : layer === 1 ? 0.62 : 0.34;
      dummy.rotation.set(tilt + ((s % 2) * 0.22 - 0.11), -az + Math.PI / 2, ((s % 3) - 1) * 0.28);
      const spSc = sc * (layer === 2 ? 0.85 : 0.95 + (s % 3) * 0.14);
      dummy.scale.set(spSc, spSc * (0.9 + (s % 2) * 0.18), spSc);
      dummy.updateMatrix();
      canopyMesh.setMatrixAt(cIdx, dummy.matrix);

      // Shade inner/lower sprays deeper emerald, sunlit crown tips warmer olive-lime
      col.setHSL(
        0.24 + ((idx + s) % 4) * 0.022,
        0.18 + layer * 0.05,
        0.72 + layer * 0.1 + ((s % 3) * 0.06),
      );
      canopyMesh.setColorAt(cIdx, col);
      cIdx++;
    }
  });

  limbsMesh.instanceMatrix.needsUpdate = true;
  canopyMesh.instanceMatrix.needsUpdate = true;
  if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
  limbsMesh.computeBoundingSphere();
  canopyMesh.computeBoundingSphere();

  group.add(limbsMesh, canopyMesh);
  disposables.push(limbGeo, barkMat, sprayGeo, foliageMat);
  return { group, windUniform };
}

function createResearchFarmGroundMaps(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;

  // Rich organic meadow & agricultural loam base
  ctx.fillStyle = '#253122';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 9182;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Multi-scale organic soil, turf, damp hollow & dry grass mottling
  const palette = ['#2d3b27', '#1c271b', '#333b25', '#2a3320', '#242e1f', '#3a3925'];
  for (let i = 0; i < 1200; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 6 + rand() * 38;
    ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
    ctx.globalAlpha = 0.22 + rand() * 0.28;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(96 + rand() * 68);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.globalAlpha = 0.22;
    bCtx.beginPath();
    bCtx.arc(px, py, rad * 0.7, 0, Math.PI * 2);
    bCtx.fill();
  }
  ctx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  // Fine mineral grain / grass stipple
  for (let i = 0; i < 6500; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const lum = rand();
    ctx.fillStyle = lum > 0.65 ? '#485435' : lum > 0.3 ? '#1e281a' : '#3d3324';
    ctx.globalAlpha = 0.25;
    ctx.fillRect(px, py, 2, 2);
    bCtx.fillStyle = lum > 0.5 ? '#a8a8a8' : '#585858';
    bCtx.globalAlpha = 0.32;
    bCtx.fillRect(px, py, 2, 2);
  }
  ctx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  // Scientific topographic elevation contour lines matching terrain lift (r > 11m)
  ctx.strokeStyle = 'rgba(130, 198, 178, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  for (const [rPx, label] of [
    [255, '+0.0m'],
    [340, '+0.5m'],
    [420, '+1.0m'],
    [488, '+1.5m'],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(512, 512, rPx, rPx * 0.96, 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 210, 194, 0.35)';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(label, 512 + rPx * 0.72, 512 - rPx * 0.62);
  }
  ctx.setLineDash([]);

  // Subtle 10m geospatial survey grid crosshairs
  ctx.strokeStyle = 'rgba(148, 194, 176, 0.1)';
  ctx.lineWidth = 1;
  for (let gx = 128; gx < size; gx += 192) {
    for (let gy = 128; gy < size; gy += 192) {
      ctx.beginPath();
      ctx.moveTo(gx - 10, gy);
      ctx.lineTo(gx + 10, gy);
      ctx.moveTo(gx, gy - 10);
      ctx.lineTo(gx, gy + 10);
      ctx.stroke();
    }
  }

  // Scientific furrowed soil-mapping trial plots (real ridge & trough shading + labels)
  const drawTrialPlot = (
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    baseColor: string,
    ridgeColor: string,
  ) => {
    ctx.fillStyle = '#1b1611';
    ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    ctx.fillStyle = baseColor;
    ctx.fillRect(x, y, w, h);

    for (let fy = y + 10; fy < y + h - 8; fy += 16) {
      // Furrow shadow trough
      ctx.fillStyle = 'rgba(14, 10, 7, 0.55)';
      ctx.fillRect(x + 8, fy + 6, w - 16, 6);
      // Raised soil bed ridge
      ctx.fillStyle = ridgeColor;
      ctx.fillRect(x + 8, fy, w - 16, 6);
      // Matching bump relief ridge
      bCtx.fillStyle = '#c8c8c8';
      bCtx.fillRect(x + 8, fy, w - 16, 6);
      bCtx.fillStyle = '#383838';
      bCtx.fillRect(x + 8, fy + 6, w - 16, 6);
    }

    ctx.strokeStyle = 'rgba(148, 210, 194, 0.34)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = 'rgba(209, 250, 229, 0.58)';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(label, x + 8, y - 10);
  };

  drawTrialPlot(86, 118, 228, 248, 'PLOT A1 · SANDY LOAM', '#463423', '#604933');
  drawTrialPlot(710, 118, 228, 248, 'PLOT A2 · SILTY LOAM', '#37281b', '#4d3927');
  drawTrialPlot(710, 622, 228, 240, 'PLOT B2 · CLAY LOAM', '#3a2219', '#523225');

  // Crushed limestone haul road linking FPO factory (bottom-left) & main farm gate
  ctx.fillStyle = '#3f443e';
  ctx.fillRect(0, 755, size, 96);
  ctx.fillStyle = '#3a3f3a';
  ctx.fillRect(466, 560, 92, 210);

  // Dual compacted tractor/reefer wheel-track ruts
  ctx.fillStyle = 'rgba(28, 30, 28, 0.48)';
  ctx.fillRect(0, 774, size, 14);
  ctx.fillRect(0, 818, size, 14);
  bCtx.fillStyle = '#484848';
  bCtx.fillRect(0, 774, size, 14);
  bCtx.fillRect(0, 818, size, 14);

  // Gravel scatter along farm road
  for (let i = 0; i < 4200; i++) {
    const px = rand() * size;
    const py = 755 + rand() * 96;
    ctx.fillStyle = rand() > 0.5 ? '#6d7369' : '#2d312c';
    ctx.globalAlpha = 0.46;
    ctx.fillRect(px, py, 2 + rand() * 2.5, 2 + rand() * 2.5);
    bCtx.fillStyle = rand() > 0.5 ? '#b4b4b4' : '#5a5a5a';
    bCtx.globalAlpha = 0.4;
    bCtx.fillRect(px, py, 2, 2);
  }
  ctx.globalAlpha = 1;
  bCtx.globalAlpha = 1;

  // Concrete research trench apron centered beneath cutaway slab
  ctx.fillStyle = '#3a423d';
  ctx.fillRect(388, 408, 248, 208);
  ctx.strokeStyle = '#607067';
  ctx.lineWidth = 4;
  ctx.strokeRect(388, 408, 248, 208);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = Math.min(4, anisotropy);

  disposables.push(map, bumpMap);
  return { map, bumpMap };
}

/**
 * Builds the grounded exterior agricultural research station environment at y = -1.24
 * (below the cutaway trench base so it never occludes the soil horizon profile from low angles).
 */
export function buildFarmLandscape(
  anisotropy: number,
  slabW: number,
  slabD: number,
  disposables: Array<{ dispose: () => void }>,
): { group: THREE.Group; soilGroundMat: THREE.MeshStandardMaterial; windUniform: WindUniforms } {
  const group = new THREE.Group();
  const groundMaps = createResearchFarmGroundMaps(anisotropy, disposables);
  const windUniform: WindUniforms = { uTime: { value: 0 }, uWindFactor: { value: 1.0 } };

  const terrainGeo = new THREE.PlaneGeometry(54, 54, 34, 34);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const vx = tPos.getX(i);
    const vy = tPos.getY(i);
    const r = Math.hypot(vx, vy);
    if (r > 11.5) {
      const lift = Math.min(2.1, Math.pow((r - 11.5) / 14.0, 1.35) * 1.85);
      const undulation = Math.sin(vx * 0.35) * Math.cos(vy * 0.32) * 0.28;
      tPos.setZ(i, lift + undulation);
    }
  }
  terrainGeo.computeVertexNormals();

  const soilGroundMat = new THREE.MeshStandardMaterial({
    map: groundMaps.map,
    bumpMap: groundMaps.bumpMap,
    bumpScale: 0.085,
    roughness: 0.94,
    metalness: 0.03,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, soilGroundMat);
  terrainMesh.rotation.x = -Math.PI / 2;
  terrainMesh.position.y = -1.24;
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Crushed gravel drainage apron bordering the cutaway pedestal at y = -1.232
  const gravelApronGeo = new THREE.BoxGeometry(slabW + 1.3, 0.025, slabD + 1.3);
  const gravelApronMat = new THREE.MeshStandardMaterial({
    color: 0x3b403c,
    roughness: 0.96,
    metalness: 0.04,
  });
  const gravelApron = new THREE.Mesh(gravelApronGeo, gravelApronMat);
  gravelApron.position.set(0, -1.23, 0);
  gravelApron.receiveShadow = true;
  group.add(gravelApron);

  // Concrete pedestal plinth directly beneath the cutaway soil block
  const padGeo = new THREE.BoxGeometry(slabW + 0.56, 0.08, slabD + 0.56);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x3b423d,
    roughness: 0.88,
    metalness: 0.05,
  });
  const padMesh = new THREE.Mesh(padGeo, padMat);
  padMesh.position.set(0, -1.2, 0);
  padMesh.receiveShadow = true;
  group.add(padMesh);

  // Exterior weathered timber post-and-rail station fence (radius ~9.8m)
  const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.78, 6);
  postGeo.translate(0, 0.39, 0);
  const railGeo = new THREE.BoxGeometry(2.4, 0.05, 0.04);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b513b,
    roughness: 0.92,
    metalness: 0.02,
  });

  const fencePositions: Array<[number, number, number]> = [];
  const fenceR = 9.8;
  const postsPerSide = 8;
  for (let i = 0; i < postsPerSide; i++) {
    const t = -fenceR + (i / (postsPerSide - 1)) * fenceR * 2;
    fencePositions.push([t, -fenceR, 0]);
    if (Math.abs(t) > 1.5) fencePositions.push([t, fenceR, 0]);
    fencePositions.push([-fenceR, t, Math.PI / 2]);
    fencePositions.push([fenceR, t, Math.PI / 2]);
  }
  const fencePosts = new THREE.InstancedMesh(postGeo, woodMat, fencePositions.length);
  fencePosts.castShadow = true;
  fencePosts.receiveShadow = true;
  const dummy = new THREE.Object3D();
  fencePositions.forEach(([fx, fz], idx) => {
    dummy.position.set(fx, -1.24, fz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    fencePosts.setMatrixAt(idx, dummy.matrix);
  });
  fencePosts.instanceMatrix.needsUpdate = true;
  fencePosts.computeBoundingSphere();
  group.add(fencePosts);

  const railCoords: Array<[number, number, number]> = [];
  for (let i = -3; i <= 3; i++) {
    const pos = i * 2.55;
    railCoords.push([pos, -fenceR, 0]);
    if (Math.abs(pos) > 2.0) railCoords.push([pos, fenceR, 0]);
    railCoords.push([-fenceR, pos, Math.PI / 2]);
    railCoords.push([fenceR, pos, Math.PI / 2]);
  }
  const fenceRails = new THREE.InstancedMesh(railGeo, woodMat, railCoords.length * 2);
  let rIdx = 0;
  railCoords.forEach(([rx, rz, rotY]) => {
    [0.36, 0.64].forEach((ry) => {
      dummy.position.set(rx, -1.24 + ry, rz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      fenceRails.setMatrixAt(rIdx++, dummy.matrix);
    });
  });
  fenceRails.instanceMatrix.needsUpdate = true;
  fenceRails.computeBoundingSphere();
  group.add(fenceRails);

  // Exterior trial field real leafy crop rosettes (alpha-cutout fanned leaf sprays + blossoms)
  const cropLeafTex = createLeafSprayTexture(disposables, anisotropy);
  const cropLeafGeo = new THREE.PlaneGeometry(0.42, 0.44, 1, 2);
  cropLeafGeo.translate(0, 0.2, 0);
  const cPos = cropLeafGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const cy = cPos.getY(i);
    cPos.setZ(i, Math.pow(cy / 0.44, 2) * 0.14);
  }
  cropLeafGeo.computeVertexNormals();
  const cropLeafMat = new THREE.MeshStandardMaterial({
    map: cropLeafTex,
    color: 0xffffff,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.02,
  });
  const cropBlossomGeo = new THREE.DodecahedronGeometry(0.032, 0);
  const cropBlossomMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.65 });

  const plotCenters: Array<[number, number]> = [
    [-7.6, -7.2],
    [7.6, -7.2],
    [-7.6, 5.2],
    [7.6, 5.2],
  ];
  const validCropCoords: Array<{ x: number; z: number; r: number; c: number }> = [];
  plotCenters.forEach(([cx, cz]) => {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const px = cx + (c - 1.5) * 0.9;
        const pz = cz + (r - 1.5) * 0.95;
        // Keep pond basin & FPO warehouse concrete apron free of stray trial crops
        if (Math.hypot(px - 7.4, pz - 5.4) < 2.65) continue;
        if (px > -16.2 && px < -4.1 && pz > 5.4 && pz < 13.8) continue;
        validCropCoords.push({ x: px, z: pz, r, c });
      }
    }
  });

  const leavesPerPlant = 4;
  const tufts = new THREE.InstancedMesh(
    cropLeafGeo,
    cropLeafMat,
    Math.max(1, validCropCoords.length * leavesPerPlant),
  );
  const cropBlossoms = new THREE.InstancedMesh(
    cropBlossomGeo,
    cropBlossomMat,
    Math.max(1, validCropCoords.length),
  );
  const col = new THREE.Color();
  let tIdx = 0;
  let bIdx = 0;
  validCropCoords.forEach(({ x, z, r, c }, idx) => {
    const baseYaw = (r + c) * 0.8 + idx * 0.37;
    const s = 0.82 + ((r * 3 + c) % 4) * 0.14;
    for (let l = 0; l < leavesPerPlant; l++) {
      const a = baseYaw + (l / leavesPerPlant) * Math.PI * 2;
      dummy.position.set(x, -1.24, z);
      dummy.rotation.set(0.55 + (l % 2) * 0.16, a, 0);
      dummy.scale.set(s, s * (0.9 + (l % 2) * 0.18), s);
      dummy.updateMatrix();
      tufts.setMatrixAt(tIdx, dummy.matrix);
      col.setHSL(0.25 + ((r + c + l) % 3) * 0.025, 0.22, 0.78 + (l % 2) * 0.14);
      tufts.setColorAt(tIdx, col);
      tIdx++;
    }
    dummy.position.set(x, -1.24 + 0.24 * s, z);
    dummy.rotation.set(0, baseYaw, 0);
    const showBlossom = (r + c) % 2 === 0 ? 1.0 : 0.001;
    dummy.scale.setScalar(s * showBlossom);
    dummy.updateMatrix();
    cropBlossoms.setMatrixAt(bIdx++, dummy.matrix);
  });
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  tufts.computeBoundingSphere();
  cropBlossoms.instanceMatrix.needsUpdate = true;
  cropBlossoms.computeBoundingSphere();
  group.add(tufts, cropBlossoms);

  // GPU Wind-Swaying Instanced Curved 3-Blade Grass Clumps around fence line & perimeter
  const grassBladeGeo = createMultiBladeGrassGeometry(0.056, 0.29);

  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  grassMat.customProgramCacheKey = () => 'grass-wind-sway-v2';
  grassMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, windUniform);
    shader.vertexShader =
      `uniform float uTime;\nuniform float uWindFactor;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 gInstWp = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           gInstWp = instanceMatrix * gInstWp;
         #endif
         float tipFlex = clamp(position.y / 0.26, 0.0, 1.0);
         tipFlex *= tipFlex;
         float gWindSpeed = 1.0 + (uWindFactor - 1.0) * 0.72;
         float gPhase = uTime * 2.1 * gWindSpeed + gInstWp.x * 1.15 + gInstWp.z * 0.9;
         transformed.x += sin(gPhase) * 0.075 * uWindFactor * tipFlex;
         transformed.z += cos(gPhase * 0.78) * 0.045 * uWindFactor * tipFlex;`,
      );
  };

  let gSeed = 4099;
  const gRand = () => {
    gSeed = (gSeed * 16807) % 2147483647;
    return (gSeed - 1) / 2147483646;
  };
  const grassBladeCount = 640;
  const grassMesh = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassBladeCount);
  grassMesh.receiveShadow = true;

  for (let i = 0; i < grassBladeCount; i++) {
    let gx = 0;
    let gz = 0;
    if (i < 220) {
      // Cluster tightly around timber fence perimeter
      const side = i % 4;
      const along = -fenceR + gRand() * fenceR * 2;
      const j = (gRand() - 0.5) * 0.85;
      if (side === 0) {
        gx = along;
        gz = -fenceR + j;
      } else if (side === 1) {
        gx = along;
        gz = fenceR + j;
      } else if (side === 2) {
        gx = -fenceR + j;
        gz = along;
      } else {
        gx = fenceR + j;
        gz = along;
      }
    } else if (i < 420) {
      // Rim around concrete cutaway plinth & gravel apron
      const angle = gRand() * Math.PI * 2;
      const rx = slabW * 0.5 + 0.72 + gRand() * 1.1;
      const rz = slabD * 0.5 + 0.72 + gRand() * 1.1;
      gx = Math.cos(angle) * rx;
      gz = Math.sin(angle) * rz;
    } else {
      // Scattered meadows & plot edges
      gx = (gRand() - 0.5) * 21;
      gz = (gRand() - 0.5) * 21;
      if (Math.abs(gx) < slabW * 0.55 && Math.abs(gz) < slabD * 0.55) {
        gx += gx >= 0 ? 4.4 : -4.4;
      }
      // Keep grass clear of retention pond water & FPO concrete apron
      if (Math.hypot(gx - 7.4, gz - 5.4) < 2.25) {
        gx += 2.6;
      }
      if (gx > -16.2 && gx < -4.1 && gz > 5.4 && gz < 13.8) {
        gz = 4.6 - gRand() * 1.1;
      }
    }
    dummy.position.set(gx, -1.24, gz);
    dummy.rotation.set((gRand() - 0.5) * 0.22, gRand() * Math.PI * 2, (gRand() - 0.5) * 0.16);
    const sc = 0.75 + gRand() * 0.75;
    dummy.scale.set(sc, sc * (0.85 + gRand() * 0.5), sc);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.25 + gRand() * 0.08, 0.38 + gRand() * 0.18, 0.2 + gRand() * 0.12);
    grassMesh.setColorAt(i, col);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  group.add(grassMesh);

  disposables.push(
    terrainGeo,
    soilGroundMat,
    gravelApronGeo,
    gravelApronMat,
    padGeo,
    padMat,
    postGeo,
    railGeo,
    woodMat,
    cropLeafGeo,
    cropLeafMat,
    cropBlossomGeo,
    cropBlossomMat,
    grassBladeGeo,
    grassMat,
  );
  return { group, soilGroundMat, windUniform };
}

function createSoftGlowSpriteTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export interface AtmosphereParticleRig {
  dustPoints: THREE.Points;
  dustPositions: Float32Array;
  dustSeeds: Float32Array;
  dustMat: THREE.PointsMaterial;
  mistHazeGroup: THREE.Group;
  mistPuffs: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }>;
  mistMat: THREE.MeshBasicMaterial;
  tankBubblesGroup: THREE.Group;
  tankBubbles: Array<{ mesh: THREE.Mesh; x: number; z: number; baseY: number; phase: number; spanY: number }>;
  bubbleMat: THREE.MeshBasicMaterial;
}

export function buildAtmosphereParticles(
  polyW: number,
  polyD: number,
  polyH: number,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): AtmosphereParticleRig {
  const spriteTex = createSoftGlowSpriteTexture(anisotropy);

  // 1. Subtle floating dust motes catching sunlight shafts inside greenhouse
  const dustCount = 72;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const x = (((i * 37) % 100) / 100) * (polyW * 1.6) - polyW * 0.8;
    const y = 0.28 + (((i * 53) % 100) / 100) * (polyH + 0.3);
    const z = (((i * 71) % 100) / 100) * (polyD * 1.7) - polyD * 0.85;
    dustPositions[i * 3] = x;
    dustPositions[i * 3 + 1] = y;
    dustPositions[i * 3 + 2] = z;
    dustSeeds[i * 3] = x;
    dustSeeds[i * 3 + 1] = y;
    dustSeeds[i * 3 + 2] = z;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xfef3c7,
    map: spriteTex,
    size: 0.036,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;

  // 2. Interior Volumetric Fogger Mist Cloud Puffs
  const mistHazeGroup = new THREE.Group();
  const mistGeo = new THREE.SphereGeometry(0.48, 10, 8);
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xe2f3ed,
    transparent: true,
    opacity: 0.075,
    depthWrite: false,
  });
  const mistPuffs: AtmosphereParticleRig['mistPuffs'] = [];
  [-1.7, 0, 1.7].forEach((mx, i) => {
    [-1.1, 1.1].forEach((mz, j) => {
      const puff = new THREE.Mesh(mistGeo, mistMat);
      const baseY = 0.86 + ((i + j) % 2) * 0.22;
      puff.position.set(mx, baseY, mz);
      puff.scale.set(1.8, 0.55, 1.4);
      mistHazeGroup.add(puff);
      mistPuffs.push({
        mesh: puff,
        baseX: mx,
        baseY,
        baseZ: mz,
        phase: (i * 0.31 + j * 0.47) % 1,
      });
    });
  });

  // 3. Effervescent Nutrient Micro-Bubbles in A/B Tanks
  const tankBubblesGroup = new THREE.Group();
  const bubbleGeo = new THREE.SphereGeometry(0.012, 6, 6);
  const bubbleMat = new THREE.MeshBasicMaterial({
    color: 0x99f6e4,
    transparent: true,
    opacity: 0.65,
  });
  const tankBubbles: AtmosphereParticleRig['tankBubbles'] = [];
  [
    { x: -2.98, z: -2.12 },
    { x: -2.98, z: -1.68 },
  ].forEach((tPos, tIdx) => {
    for (let b = 0; b < 5; b++) {
      const m = new THREE.Mesh(bubbleGeo, bubbleMat);
      const ox = tPos.x + Math.cos(b * 1.4) * 0.08;
      const oz = tPos.z + Math.sin(b * 1.4) * 0.08;
      m.position.set(ox, 0.08, oz);
      tankBubblesGroup.add(m);
      tankBubbles.push({
        mesh: m,
        x: ox,
        z: oz,
        baseY: 0.06,
        spanY: 0.38,
        phase: (b * 0.2 + tIdx * 0.35) % 1,
      });
    }
  });

  disposables.push(
    spriteTex,
    dustGeo,
    dustMat,
    mistGeo,
    mistMat,
    bubbleGeo,
    bubbleMat,
  );

  return {
    dustPoints,
    dustPositions,
    dustSeeds,
    dustMat,
    mistHazeGroup,
    mistPuffs,
    mistMat,
    tankBubblesGroup,
    tankBubbles,
    bubbleMat,
  };
}
