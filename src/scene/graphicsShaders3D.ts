import * as THREE from 'three';

export interface PbrWaterUniforms {
  uTime: { value: number };
  uRain: { value: number };
  uWind: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSkyColor: { value: THREE.Color };
  uShallowColor: { value: THREE.Color };
  uDeepColor: { value: THREE.Color };
}

export interface PbrWaterShaderOptions {
  shallowColor?: number;
  deepColor?: number;
  rippleScale?: number;
  rainRingScale?: number;
  isPuddle?: boolean;
}

/**
 * Attaches a real-time PBR water surface shader with directional wind ripples,
 * expanding concentric raindrop impact rings, Fresnel sky reflection, sun specular glint,
 * and radial shallow-to-deep water absorption tint.
 */
export function attachPbrWaterShader(
  mat: THREE.MeshPhysicalMaterial,
  variantKey: 'pond' | 'pan' | 'puddle',
  opts: PbrWaterShaderOptions = {},
): PbrWaterUniforms {
  const uniforms: PbrWaterUniforms = {
    uTime: { value: 0 },
    uRain: { value: 0 },
    uWind: { value: 0.35 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.48).normalize() },
    uSkyColor: { value: new THREE.Color(0x6ea8c9) },
    uShallowColor: { value: new THREE.Color(opts.shallowColor ?? 0x2c8a96) },
    uDeepColor: { value: new THREE.Color(opts.deepColor ?? 0x0b3948) },
  };

  const rippleScale = (opts.rippleScale ?? (variantKey === 'pond' ? 4.2 : variantKey === 'pan' ? 14.0 : 7.5)).toFixed(2);
  const rainRingScale = (opts.rainRingScale ?? (variantKey === 'pond' ? 1.85 : variantKey === 'pan' ? 4.5 : 2.6)).toFixed(2);
  const isPuddleFlag = opts.isPuddle || variantKey === 'puddle' ? '1.0' : '0.0';

  mat.customProgramCacheKey = () => `pbr-water-surface-${variantKey}-v1`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader =
      `varying vec3 vWaterWorldPos;\nvarying vec2 vWaterLocalUv;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vWaterLocalUv = uv;
         vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader =
      `varying vec3 vWaterWorldPos;
       varying vec2 vWaterLocalUv;
       uniform float uTime;
       uniform float uRain;
       uniform float uWind;
       uniform vec3 uSunDir;
       uniform vec3 uSkyColor;
       uniform vec3 uShallowColor;
       uniform vec3 uDeepColor;

       float waterHash21(vec2 p) {
         p = fract(p * vec2(123.34, 456.21));
         p += dot(p, p + 45.32);
         return fract(p.x * p.y);
       }

       // Procedural expanding concentric raindrop impact rings across tiled world cells
       float rainImpactRings(vec2 xz, float t, float rainAmt) {
         if (rainAmt < 0.02) return 0.0;
         vec2 p = xz * ${rainRingScale};
         vec2 cell = floor(p);
         vec2 local = fract(p) - 0.5;
         float accum = 0.0;
         for (int j = -1; j <= 1; j++) {
           for (int i = -1; i <= 1; i++) {
             vec2 id = cell + vec2(float(i), float(j));
             float h = waterHash21(id);
             vec2 center = vec2(h - 0.5, fract(h * 19.37) - 0.5) * 0.62;
             float phase = fract(t * (0.95 + 0.55 * h) + h * 7.13);
             float dist = length(local - vec2(float(i), float(j)) - center);
             float radius = phase * 0.56;
             float ring = exp(-pow((dist - radius) * 26.0, 2.0)) * (1.0 - phase) * sin((dist - radius) * 42.0);
             accum += ring;
           }
         }
         return accum * rainAmt;
       }
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           {
             vec2 xz = vWaterWorldPos.xz;
             float radialDist = length((vWaterLocalUv - 0.5) * 2.0);
             float edgeDepth = clamp(1.0 - radialDist, 0.0, 1.0);

             // Layered wind Gerstner-like wave interference
             float wSpeed = 1.15 + uWind * 1.45;
             float w1 = sin(xz.x * ${rippleScale} + xz.y * (${rippleScale} * 0.55) + uTime * wSpeed);
             float w2 = cos(xz.x * (${rippleScale} * 1.48) - xz.y * (${rippleScale} * 1.18) - uTime * (wSpeed * 1.24));
             float w3 = sin((xz.x - xz.y) * (${rippleScale} * 2.35) + uTime * (wSpeed * 1.7));
             float waveH = (w1 * 0.45 + w2 * 0.35 + w3 * 0.2) * (0.35 + 0.65 * clamp(uWind, 0.0, 1.5));

             float rings = rainImpactRings(xz, uTime, clamp(uRain, 0.0, 1.0));
             float rippleVal = waveH * 0.08 + rings * 0.14;

             // Depth absorption (shallow turquoise rim -> deep teal center)
             vec3 waterBase = mix(uShallowColor, uDeepColor, smoothstep(0.06, 0.78, edgeDepth));

             // View-dependent Fresnel sky reflection + sun sparkle
             vec3 viewDirW = normalize(cameraPosition - vWaterWorldPos);
             vec3 perturbedN = normalize(vec3(
               (w2 * 0.055 + rings * 0.18) * (0.5 + 0.5 * uWind),
               1.0,
               (w1 * 0.055 - rings * 0.16) * (0.5 + 0.5 * uWind)
             ));
             float ndotv = clamp(dot(perturbedN, viewDirW), 0.0, 1.0);
             float fresnel = pow(1.0 - ndotv, 3.6);
             vec3 skyRefl = mix(uSkyColor * 0.78, uSkyColor * 1.25 + vec3(0.08), fresnel);

             vec3 halfVec = normalize(normalize(uSunDir) + viewDirW);
             float sunSpec = pow(max(dot(perturbedN, halfVec), 0.0), 84.0) * smoothstep(0.02, 0.25, uSunDir.y);

             // High-frequency wind capillary sun glitter sparkle path
             float cap1 = sin(xz.x * 26.0 + xz.y * 19.0 + uTime * (3.1 + uWind * 2.2));
             float cap2 = cos(xz.x * 31.0 - xz.y * 23.0 - uTime * (2.7 + uWind * 1.9));
             vec3 capN = normalize(vec3(cap1 * 0.14, 1.0, cap2 * 0.14));
             float glitter = pow(max(dot(capN, halfVec), 0.0), 180.0) * smoothstep(0.06, 0.35, uSunDir.y) * (1.0 - clamp(uRain, 0.0, 0.85));

             // Soft animated shoreline foam collar lapping the outer basin rocks
             float foamWave = sin(radialDist * 28.0 - uTime * 2.6 + sin(xz.x * 5.0 + xz.y * 4.5) * 1.8);
             float shoreFoam = smoothstep(0.82, 0.985, radialDist) * smoothstep(0.15, 0.85, foamWave * 0.5 + 0.5) * (1.0 - ${isPuddleFlag});

             vec3 colWater = mix(waterBase, skyRefl, clamp(0.24 + fresnel * 0.68, 0.0, 0.92));
             colWater += vec3(1.0, 0.96, 0.86) * (sunSpec * (0.58 + 0.35 * (1.0 - clamp(uRain, 0.0, 1.0))) + glitter * 1.15);
             colWater += vec3(0.76, 0.91, 0.98) * max(rings, 0.0) * 0.22;
             colWater += vec3(0.18, 0.34, 0.38) * clamp(rippleVal, -0.06, 0.10);
             colWater = mix(colWater, vec3(0.88, 0.96, 0.98), shoreFoam * 0.42);

             diffuseColor.rgb = mix(colWater, mix(diffuseColor.rgb, colWater, 0.85), ${isPuddleFlag});
             if (${isPuddleFlag} > 0.5) {
               // Feathered organic puddle shoreline
               float edgeNoise = sin(xz.x * 7.5 + xz.y * 6.3) * 0.08 + cos(xz.x * 13.0 - xz.y * 11.2) * 0.04;
               float shoreFade = 1.0 - smoothstep(0.68 + edgeNoise, 1.0, radialDist);
               diffuseColor.a *= shoreFade;
             }
           }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           {
             float rainRough = clamp(uRain, 0.0, 1.0) * 0.12 + clamp(uWind, 0.0, 1.2) * 0.05;
             roughnessFactor = clamp(roughnessFactor + rainRough, 0.02, 0.38);
           }`,
        );
  };

  return uniforms;
}

export interface PolyfilmCondensationUniforms {
  uCondensation: { value: number };
  uWindSpeed: { value: number };
  uNightGrowGlow: { value: number };
  uTime: { value: number };
}

/**
 * Extends the polyhouse UV polyethylene film with:
 *  - Live procedural condensation micro-droplet beading, gravity-sliding trickle streaks & Mie haze
 *  - Wind-driven sinusoidal film membrane flutter pinned along structural arch ribs
 *  - Subtle grazing-angle UV-stabilized thin-film Fresnel sheen / iridescence
 *  - Translucent nighttime horticultural grow-light glow visible through the roof from outside
 */
export function attachPolyfilmCondensationShader(
  mat: THREE.MeshPhysicalMaterial,
): PolyfilmCondensationUniforms {
  const uniforms: PolyfilmCondensationUniforms = {
    uCondensation: { value: 0.0 },
    uWindSpeed: { value: 2.0 },
    uNightGrowGlow: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  mat.customProgramCacheKey = () => 'polyfilm-condensation-wind-glow-pbr-v2';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader =
      `varying vec3 vFilmWorldPos;
       varying vec3 vFilmWorldNormal;
       uniform float uWindSpeed;
       uniform float uTime;
      ` +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vFilmWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           {
             vec4 rawWp = modelMatrix * vec4(transformed, 1.0);
             // Pin flutter cleanly near structural galvanized arch bays & eaves so film never detaches
             float bayPin = abs(sin(rawWp.z * 2.55)) * smoothstep(0.15, 0.95, rawWp.y);
             float windAmp = clamp((uWindSpeed - 0.6) / 7.5, 0.0, 1.0) * 0.016;
             float gust = sin(uTime * (2.6 + uWindSpeed * 0.45) + rawWp.z * 3.1 + rawWp.x * 2.4)
                        + 0.45 * sin(uTime * 5.2 - rawWp.z * 5.4);
             transformed += normalize(objectNormal + vec3(0.0, 0.001, 0.0)) * (gust * windAmp * bayPin);
             vFilmWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
           }`,
        );

    shader.fragmentShader =
      `varying vec3 vFilmWorldPos;
       varying vec3 vFilmWorldNormal;
       uniform float uCondensation;
       uniform float uWindSpeed;
       uniform float uNightGrowGlow;
       uniform float uTime;

       float filmHash(vec2 p) {
         return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
       }
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           {
             float cAmt = clamp(uCondensation, 0.0, 1.0);
             if (cAmt > 0.02) {
               // Dense fine micro-condensation mist droplets across polyfilm surface
               vec2 beadUv = vec2(vFilmWorldPos.x * 22.0 + vFilmWorldPos.z * 22.0, vFilmWorldPos.y * 26.0);
               vec2 cell = floor(beadUv);
               vec2 f = fract(beadUv) - 0.5;
               float h = filmHash(cell);
               vec2 jitter = (vec2(h, fract(h * 17.3)) - 0.5) * 0.55;
               float bead = 1.0 - smoothstep(0.11, 0.28, length(f - jitter));
               float beadVis = bead * step(0.32, h) * cAmt;

               // Gravity-sliding trickle tracks running down the sloped polyfilm arches
               float colId = floor((vFilmWorldPos.z + vFilmWorldPos.x * 0.35) * 6.5);
               float colHash = filmHash(vec2(colId, 3.7));
               float colLocal = fract((vFilmWorldPos.z + vFilmWorldPos.x * 0.35) * 6.5) - 0.5;
               float slidePos = fract(-vFilmWorldPos.y * 0.42 + uTime * (0.07 + colHash * 0.09) + colHash * 5.0);
               float head = exp(-pow(slidePos * 9.0, 2.0));
               float tail = smoothstep(0.58, 0.0, slidePos) * 0.48;
               float streakW = exp(-pow((colLocal - (colHash - 0.5) * 0.45) * 18.0, 2.0));
               float streak = streakW * (head + tail) * step(0.42, colHash) * smoothstep(0.22, 0.9, cAmt);

               // Frosted translucent condensation scatter + glistening droplet highlights
               vec3 fogTint = vec3(0.84, 0.93, 0.96);
               diffuseColor.rgb = mix(diffuseColor.rgb, fogTint, cAmt * 0.34 + beadVis * 0.28);
               diffuseColor.rgb += vec3(0.24, 0.30, 0.35) * (beadVis * 0.38 + streak * 0.72);
               diffuseColor.a = clamp(diffuseColor.a + cAmt * 0.14 + beadVis * 0.12 + streak * 0.16, 0.08, 0.62);
             }

             // Subtle grazing-angle UV-polyethylene thin-film Fresnel sheen & ripple shimmer
             vec3 viewW = normalize(cameraPosition - vFilmWorldPos);
             vec3 normW = normalize(vFilmWorldNormal);
             float fres = pow(1.0 - clamp(abs(dot(normW, viewW)), 0.0, 1.0), 3.0);
             float iridPhase = fres * 5.2 + vFilmWorldPos.y * 1.4 + sin(uTime * 1.6 + vFilmWorldPos.z * 2.4) * 0.22;
             vec3 uvSheen = vec3(
               0.55 + 0.45 * cos(iridPhase),
               0.75 + 0.25 * cos(iridPhase + 1.8),
               0.85 + 0.15 * cos(iridPhase + 3.4)
             );
             diffuseColor.rgb = mix(diffuseColor.rgb, uvSheen, fres * 0.22);

             // Nighttime translucent horticultural grow-light glow radiating through the roof
             float nGlow = clamp(uNightGrowGlow, 0.0, 1.0);
             if (nGlow > 0.02) {
               float roofBias = smoothstep(0.55, 2.25, vFilmWorldPos.y);
               vec3 ledWarmTint = vec3(0.95, 0.48, 0.78);
               diffuseColor.rgb = mix(diffuseColor.rgb, ledWarmTint, nGlow * (0.28 + 0.26 * roofBias));
               diffuseColor.a = clamp(diffuseColor.a + nGlow * 0.12 * roofBias, 0.08, 0.68);
             }
           }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           {
             float cAmt = clamp(uCondensation, 0.0, 1.0);
             // Micro-beads scatter light diffusely while wet trickle lanes stay glassy
             roughnessFactor = clamp(roughnessFactor + cAmt * 0.16, 0.06, 0.56);
           }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `{
             float nGlow = clamp(uNightGrowGlow, 0.0, 1.0);
             if (nGlow > 0.02) {
               float roofBias = smoothstep(0.4, 2.3, vFilmWorldPos.y);
               float bayPulse = 0.85 + 0.15 * cos(vFilmWorldPos.x * 1.45);
               vec3 glowEmit = vec3(0.72, 0.26, 0.58) * nGlow * (0.28 + 0.44 * roofBias) * bayPulse;
               reflectedLight.directDiffuse += glowEmit;
             }
           }
           #include <opaque_fragment>`,
        );
  };

  return uniforms;
}

export interface TomatoBerUniforms {
  uBerRisk: { value: number };
}

/**
 * Extends tomato fruit MeshPhysicalMaterial with scientifically located Blossom-End Rot (BER)
 * dark leathery sunken lesions at the distal blossom pole when Ca2+ transport / VPD stress is high,
 * plus subtle green shoulder pigmentation near the calyx pole.
 */
export function attachTomatoBerShader(
  mat: THREE.MeshPhysicalMaterial,
  variantKey: string,
): TomatoBerUniforms {
  const uniforms: TomatoBerUniforms = {
    uBerRisk: { value: 0.0 },
  };

  mat.customProgramCacheKey = () => `tomato-ber-pbr-${variantKey}-v1`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader =
      `varying vec3 vFruitLocalPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vFruitLocalPos = position;`,
      );

    shader.fragmentShader =
      `varying vec3 vFruitLocalPos;
       uniform float uBerRisk;
      ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           {
             vec3 nPos = normalize(vFruitLocalPos + vec3(1e-5));
             // Natural subtle green-yellow shoulder near top calyx
             float shoulder = smoothstep(0.55, 0.94, nPos.y);
             diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.52, 0.22), shoulder * 0.24);

             // Distal Blossom-End Rot (BER) necrotic dark-brown leathery patch at bottom pole (nPos.y < -0.5)
             float berSeverity = smoothstep(0.24, 0.95, clamp(uBerRisk, 0.0, 1.0));
             if (berSeverity > 0.01) {
               float wobble = sin(nPos.x * 16.0 + nPos.z * 14.0) * 0.07;
               float poleDist = smoothstep(-0.42 - (1.0 - berSeverity) * 0.38 + wobble, -0.78 + wobble, nPos.y);
               float haloBand = smoothstep(-0.30 - (1.0 - berSeverity) * 0.36, -0.52, nPos.y) * (1.0 - poleDist);
               vec3 berCore = vec3(0.11, 0.07, 0.05);
               vec3 berRim = vec3(0.34, 0.20, 0.09);
               diffuseColor.rgb = mix(diffuseColor.rgb, berRim, haloBand * berSeverity * 0.55);
               diffuseColor.rgb = mix(diffuseColor.rgb, berCore, poleDist * berSeverity * 0.92);
             }
           }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           {
             vec3 nPos = normalize(vFruitLocalPos + vec3(1e-5));
             float berSeverity = smoothstep(0.24, 0.95, clamp(uBerRisk, 0.0, 1.0));
             float poleDist = smoothstep(-0.45 - (1.0 - berSeverity) * 0.36, -0.76, nPos.y);
             // Necrotic BER tissue loses waxy cuticle sheen and turns matte leathery
             roughnessFactor = mix(roughnessFactor, 0.86, poleDist * berSeverity);
           }`,
        );
  };

  return uniforms;
}

export interface CoolingPadPlumeRig {
  group: THREE.Group;
  contactShadowsGroup: THREE.Group;
  update: (elapsed: number, active: boolean, intensity: number) => void;
}

function createSoftPlumeTexture(disposables: Array<{ dispose: () => void }>): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 64);
    const g = ctx.createRadialGradient(64, 32, 4, 64, 32, 60);
    g.addColorStop(0, 'rgba(186, 236, 255, 0.55)');
    g.addColorStop(0.45, 'rgba(125, 211, 252, 0.24)');
    g.addColorStop(1, 'rgba(125, 211, 252, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createContactShadowTexture(disposables: Array<{ dispose: () => void }>): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    const g = ctx.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(4, 10, 8, 0.0)');
    g.addColorStop(0.2, 'rgba(4, 10, 8, 0.42)');
    g.addColorStop(0.5, 'rgba(4, 10, 8, 0.58)');
    g.addColorStop(0.8, 'rgba(4, 10, 8, 0.42)');
    g.addColorStop(1, 'rgba(4, 10, 8, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 8, 128, 112);
  }
  const tex = new THREE.CanvasTexture(canvas);
  disposables.push(tex);
  return tex;
}

/**
 * Builds:
 * 1) Directional evaporative cool-blue mist plume drifting from the front cellulose cooling pad
 *    (+Z end) across the crop canopy toward the rear exhaust fans (-Z end) when fans run.
 * 2) Soft contact-shadow grounding strips beneath the 4 raised-bed rails for crisper ambient occlusion.
 */
export function buildCoolingPadPlumeRig(params: {
  polyW: number;
  polyD: number;
  polyH: number;
  bedXs: readonly number[];
  isSoftwareGl: boolean;
  disposables: Array<{ dispose: () => void }>;
}): CoolingPadPlumeRig {
  const { polyW, polyD, bedXs, isSoftwareGl, disposables } = params;
  const group = new THREE.Group();
  group.visible = false;

  const plumeTex = createSoftPlumeTexture(disposables);
  const plumeGeo = new THREE.PlaneGeometry(0.95, 0.62);
  const puffs: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    laneX: number;
    baseY: number;
    phase: number;
    speed: number;
  }> = [];

  const puffCount = isSoftwareGl ? 10 : 20;
  for (let i = 0; i < puffCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: plumeTex,
      color: 0xa5e4ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(plumeGeo, mat);
    const laneX = -polyW * 0.72 + ((i % 5) / 4) * (polyW * 1.44);
    const baseY = 0.55 + ((i * 37) % 100) / 100 * 1.05;
    mesh.position.set(laneX, baseY, polyD - 0.35);
    mesh.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.38;
    group.add(mesh);
    disposables.push(mat);
    puffs.push({
      mesh,
      mat,
      laneX,
      baseY,
      phase: (i / puffCount) + (((i * 19) % 13) / 13) * 0.14,
      speed: 0.24 + ((i * 7) % 5) * 0.035,
    });
  }
  disposables.push(plumeGeo);

  // Subtle ambient-occlusion contact shadow strips under raised bed edges
  const contactShadowsGroup = new THREE.Group();
  const csTex = createContactShadowTexture(disposables);
  const csGeo = new THREE.PlaneGeometry(0.96, polyD * 1.72);
  const csMat = new THREE.MeshBasicMaterial({
    map: csTex,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  for (const bx of bedXs) {
    const strip = new THREE.Mesh(csGeo, csMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(bx, 0.0025, 0);
    contactShadowsGroup.add(strip);
  }
  disposables.push(csGeo, csMat);

  const update = (elapsed: number, active: boolean, intensity: number) => {
    group.visible = active && intensity > 0.02;
    if (!group.visible) return;
    const clamped = THREE.MathUtils.clamp(intensity, 0.15, 1.0);
    const travelStartZ = polyD - 0.25;
    const travelSpan = polyD * 1.75;
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const t = (elapsed * p.speed + p.phase) % 1;
      const z = travelStartZ - t * travelSpan;
      const swayX = Math.sin(elapsed * 1.1 + i * 1.3) * 0.18 * t;
      const riseY = Math.sin(t * Math.PI) * 0.22 + t * 0.18;
      p.mesh.position.set(p.laneX + swayX, p.baseY + riseY, z);
      const sx = 0.75 + t * 1.25;
      const sy = 0.65 + t * 0.9;
      p.mesh.scale.set(sx, sy, 1);
      // Fade in quickly at wet cellulose pad, linger across crop rows, dissipate at rear fans
      const fade = Math.sin(Math.pow(t, 0.72) * Math.PI);
      p.mat.opacity = fade * 0.22 * clamped;
    }
  };

  return { group, contactShadowsGroup, update };
}

export interface CisternMeniscusUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: { value: number };
  uAgitation: { value: number };
  uSunDir: { value: THREE.Vector3 };
}

/**
 * Creates a physically shimmering animated water meniscus & caustic light-web material
 * for the top water surface inside the rainwater cistern.
 */
export function createCisternMeniscusMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: CisternMeniscusUniforms;
} {
  const uniforms: CisternMeniscusUniforms = {
    uTime: { value: 0 },
    uAgitation: { value: 0.35 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.48).normalize() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uAgitation;
      uniform vec3 uSunDir;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float speed = 1.8 + uAgitation * 3.4;
        // Concentric refill/pump meniscus rings + swirling caustic lattice
        float ring = sin(r * 22.0 - uTime * speed) * 0.5 + 0.5;
        float c1 = sin(p.x * 13.0 + sin(p.y * 9.0 + uTime * 1.4) + uTime * 1.9);
        float c2 = cos(p.y * 14.0 - cos(p.x * 10.0 - uTime * 1.6) - uTime * 1.5);
        float caustic = pow(clamp((c1 * c2) * 0.5 + 0.5, 0.0, 1.0), 3.0);

        vec3 deepCol = vec3(0.05, 0.52, 0.72);
        vec3 rimCol = vec3(0.55, 0.94, 0.96);
        vec3 col = mix(deepCol, rimCol, smoothstep(0.45, 0.98, r) * 0.65 + ring * 0.25);
        col += vec3(0.72, 0.96, 1.0) * caustic * (0.45 + uAgitation * 0.35);

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 norm = normalize(vec3(c1 * 0.12, 1.0, c2 * 0.12));
        vec3 halfV = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(norm, halfV), 0.0), 48.0) * smoothstep(0.0, 0.25, uSunDir.y);
        col += vec3(1.0, 0.98, 0.92) * spec * 0.85;

        float meniscusGlow = smoothstep(0.82, 0.99, r) * 0.35;
        gl_FragColor = vec4(col + vec3(0.4, 0.9, 0.95) * meniscusGlow, 0.88);
      }
    `,
  });
  return { material, uniforms };
}

export interface SolarSiliconUniforms {
  uSunDir: { value: THREE.Vector3 };
  uIrradiance: { value: number };
}

/**
 * Enhances Solar PV panel materials with realistic monocrystalline silicon chamfered wafers,
 * silver busbars/micro-fingers, blue-violet anti-reflective Fresnel iridescence, and sun glint.
 */
export function attachSolarSiliconShader(
  mat: THREE.MeshStandardMaterial,
  cacheKey = 'solar-mono-silicon-v1',
): SolarSiliconUniforms {
  const uniforms: SolarSiliconUniforms = {
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.48).normalize() },
    uIrradiance: { value: 0.75 },
  };
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `varying vec3 vPvWorldPos;\nvarying vec3 vPvWorldNormal;\nvarying vec2 vPvUv;\n` +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vPvWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vPvUv = uv;
           vPvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

    shader.fragmentShader =
      `varying vec3 vPvWorldPos;
       varying vec3 vPvWorldNormal;
       varying vec2 vPvUv;
       uniform vec3 uSunDir;
       uniform float uIrradiance;
      ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         {
           vec2 cellUv = fract(vPvUv * vec2(6.0, 10.0));
           vec2 dEdge = min(cellUv, 1.0 - cellUv);
           // White EVA backsheet seam grid + chamfered monocrystalline diamond corners
           float gridLine = 1.0 - smoothstep(0.025, 0.055, min(dEdge.x, dEdge.y));
           float cornerCut = 1.0 - smoothstep(0.11, 0.15, dEdge.x + dEdge.y);
           // Fine horizontal silver collector fingers + twin vertical silver busbars
           float busbar = exp(-pow((abs(cellUv.x - 0.30)) * 52.0, 2.0))
                        + exp(-pow((abs(cellUv.x - 0.70)) * 52.0, 2.0));
           float finger = smoothstep(0.86, 0.98, abs(sin(cellUv.y * 3.14159 * 10.0))) * 0.22;

           vec3 viewDir = normalize(cameraPosition - vPvWorldPos);
           vec3 N = normalize(vPvWorldNormal);
           float ndotv = clamp(dot(N, viewDir), 0.0, 1.0);
           float fresnel = pow(1.0 - ndotv, 3.2);

           // Deep cobalt silicon wafer base with subtle iridescent blue-violet AR coating shift
           vec3 waferCol = mix(vec3(0.04, 0.10, 0.24), vec3(0.09, 0.22, 0.48), fresnel);
           waferCol += vec3(0.12, 0.06, 0.24) * fresnel * 0.65;
           // Silver busbars & collector lines
           waferCol = mix(waferCol, vec3(0.76, 0.84, 0.92), clamp(busbar * 0.65 + finger, 0.0, 0.85));
           // Bright white EVA cell gaps & chamfered monocrystalline corner diamonds
           waferCol = mix(waferCol, vec3(0.88, 0.92, 0.96), clamp(gridLine + cornerCut, 0.0, 0.92));

           // Crisp tempered-glass solar reflection glint
           vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
           float glint = pow(max(dot(N, halfVec), 0.0), 96.0) * smoothstep(0.05, 0.3, uSunDir.y) * (0.45 + uIrradiance * 0.65);
           waferCol += vec3(0.95, 0.97, 1.0) * glint * 0.95;

           diffuseColor.rgb = waferCol;
         }`,
      );
  };
  return uniforms;
}

