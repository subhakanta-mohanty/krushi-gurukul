import * as THREE from 'three';
import { WH_COLD_DOOR_LOCAL_X, WH_D, WH_H } from './farmRoadPath';
import { WAREHOUSE_POS } from './packhouseWarehouse3D';

/**
 * Next-Generation Cinematic & Scientific 3D Graphics Suite:
 *  1. Dynamic Time-of-Day Sky IBL Reflections (live throttled procedural PMREM sky-dome)
 *  2. Natural Drifting Cloud Shadows over polyhouse, yard & valley floor
 *  3. Volumetric Sunbeams (God-Rays) through ridge vents, open front doors & fogger mist
 *  5. Dynamic Rain Ripple Puddles & Streaming Gutter-to-Cistern Runoff Splashes
 *  6. Real-Time Aluminet Shade-Net & Canopy Dappled Shadow Projection
 *  9. Nighttime Exterior Yard Floodlights, Caretaker Headlamp & Polyhouse Night Glow
 * 10. Procedural Optical Sun Lens Flare + Cinematic Filmic Color Grading & Vignette Shader
 */

export interface CinematicGradeUniforms {
  tDiffuse: { value: THREE.Texture | null };
  uWarmth: { value: number }; // +golden hour, -cool night
  uVignette: { value: number };
  uContrast: { value: number };
  uNightFactor: { value: number };
}

export const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uWarmth: { value: 0.0 },
    uVignette: { value: 0.16 },
    uContrast: { value: 1.04 },
    uNightFactor: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uWarmth;
    uniform float uVignette;
    uniform float uContrast;
    uniform float uNightFactor;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Subtle atmospheric golden-hour warmth / crisp moonlit night grading
      vec3 warmMul = vec3(1.0 + uWarmth * 0.075, 1.0 + uWarmth * 0.025, 1.0 - uWarmth * 0.065);
      vec3 coolMul = vec3(0.94, 0.98, 1.05);
      col *= mix(warmMul, coolMul, clamp(uNightFactor * 0.55, 0.0, 0.55));

      // Gentle shadow-preserving S-curve micro-contrast
      vec3 mid = (col - 0.5) * uContrast + 0.5;
      col = mix(col, max(mid, vec3(0.0)), 0.45);

      // Optical lens edge vignette (subtle & clean, never muddy)
      vec2 centered = (vUv - 0.5) * vec2(1.15, 1.0);
      float r2 = dot(centered, centered);
      float vig = 1.0 - smoothstep(0.24, 0.88, r2) * uVignette;
      col *= vig;

      gl_FragColor = vec4(max(col, vec3(0.0)), texel.a);
    }
  `,
};

export interface DynamicSkyIblParams {
  zenithColor: THREE.Color;
  horizonColor: THREE.Color;
  sunDir: THREE.Vector3;
  sunDayFactor: number;
  cloudCoverFrac: number;
  isDay: boolean;
  growLightActive: boolean;
  isRaining: boolean;
}

/**
 * Upgrade #1: Dynamic Time-of-Day Procedural Sky-Dome IBL Environment Map.
 * Regenerates PMREM cube-reflection map cleanly whenever sky color / sun / grow-lights shift,
 * giving galvanized arches, solar panels, wet mulch, glass doors & tomatoes authentic reflections.
 */
export class DynamicSkyIblController {
  private pmrem: THREE.PMREMGenerator | null = null;
  private iblScene: THREE.Scene | null = null;
  private iblMat: THREE.ShaderMaterial | null = null;
  private iblGeo: THREE.SphereGeometry | null = null;
  private currentTarget: THREE.WebGLRenderTarget | null = null;
  private lastSignature = '';
  private lastUpdateMs = -1000;
  private enabled = false;

  constructor(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean) {
    const hasHalfFloatFbo =
      !isSoftwareGl &&
      (renderer.extensions.has('EXT_color_buffer_float') ||
        renderer.extensions.has('EXT_color_buffer_half_float'));
    if (!hasHalfFloatFbo) return;

    try {
      this.pmrem = new THREE.PMREMGenerator(renderer);
      this.pmrem.compileEquirectangularShader();

      this.iblScene = new THREE.Scene();
      this.iblGeo = new THREE.SphereGeometry(18, 24, 14);
      this.iblMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uZenith: { value: new THREE.Color(0x24557a) },
          uHorizon: { value: new THREE.Color(0x5b8279) },
          uGround: { value: new THREE.Color(0x232d22) },
          uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
          uSunIntensity: { value: 1.0 },
          uCloudCover: { value: 0.15 },
          uNightGrowBounce: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vDir;
          uniform vec3 uZenith;
          uniform vec3 uHorizon;
          uniform vec3 uGround;
          uniform vec3 uSunDir;
          uniform float uSunIntensity;
          uniform float uCloudCover;
          uniform float uNightGrowBounce;

          void main() {
            vec3 d = normalize(vDir);
            vec3 col;
            if (d.y >= 0.0) {
              float t = pow(clamp(d.y, 0.0, 1.0), 0.52);
              col = mix(uHorizon * 1.18, uZenith * 1.15, t);
              float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
              vec3 sunTint = mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.96, 0.86), clamp(uSunDir.y * 1.6, 0.0, 1.0));
              float clearBoost = 1.0 - uCloudCover * 0.72;
              col += sunTint * (pow(sunDot, 12.0) * 0.65 + pow(sunDot, 180.0) * 5.2) * uSunIntensity * clearBoost;
              // Soft overhead sky brightness fill for glossy clearcoat reflections
              col += uHorizon * 0.16 * (1.0 - t);
            } else {
              float g = clamp(-d.y * 2.2, 0.0, 1.0);
              col = mix(uHorizon * 0.52, uGround, g);
              // Subtle horticultural LED bounce upward from polyhouse interior at night
              col += vec3(0.75, 0.24, 0.58) * uNightGrowBounce * (0.28 + 0.45 * g);
            }
            gl_FragColor = vec4(max(col, vec3(0.01)), 1.0);
          }
        `,
      });
      const dome = new THREE.Mesh(this.iblGeo, this.iblMat);
      this.iblScene.add(dome);
      this.enabled = true;
    } catch {
      this.dispose();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public update(scene: THREE.Scene, params: DynamicSkyIblParams, force = false): void {
    if (!this.enabled || !this.pmrem || !this.iblScene || !this.iblMat) return;

    const now = performance.now();
    if (!force && now - this.lastUpdateMs < 320) return;

    // Quantize key sky state so PMREM only regenerates when lighting meaningfully changes
    const qElev = Math.round(params.sunDir.y * 16);
    const qAz = Math.round(Math.atan2(params.sunDir.z, params.sunDir.x) * 8);
    const qCloud = Math.round(params.cloudCoverFrac * 10);
    const qDay = params.isDay ? 1 : 0;
    const qGrow = params.growLightActive && !params.isDay ? 1 : 0;
    const qRain = params.isRaining ? 1 : 0;
    const sig = `${qElev}:${qAz}:${qCloud}:${qDay}:${qGrow}:${qRain}`;
    if (!force && sig === this.lastSignature) return;

    this.lastSignature = sig;
    this.lastUpdateMs = now;

    this.iblMat.uniforms.uZenith.value.copy(params.zenithColor);
    this.iblMat.uniforms.uHorizon.value.copy(params.horizonColor);
    this.iblMat.uniforms.uGround.value
      .setHex(params.isDay ? 0x263222 : 0x0c1112)
      .multiplyScalar(params.isRaining ? 0.65 : 1.0);
    this.iblMat.uniforms.uSunDir.value.copy(params.sunDir).normalize();
    this.iblMat.uniforms.uSunIntensity.value = params.isDay ? 0.35 + params.sunDayFactor * 1.15 : 0.08;
    this.iblMat.uniforms.uCloudCover.value = params.cloudCoverFrac;
    this.iblMat.uniforms.uNightGrowBounce.value = !params.isDay && params.growLightActive ? 0.62 : 0.0;

    try {
      const nextTarget = this.pmrem.fromScene(this.iblScene, 0.04);
      scene.environment = nextTarget.texture;
      if (this.currentTarget) {
        this.currentTarget.dispose();
      }
      this.currentTarget = nextTarget;
    } catch {
      // Preserve existing environment map if PMREM fails transiently
    }
  }

  public dispose(): void {
    this.enabled = false;
    this.currentTarget?.dispose();
    this.currentTarget = null;
    this.iblGeo?.dispose();
    this.iblGeo = null;
    this.iblMat?.dispose();
    this.iblMat = null;
    this.pmrem?.dispose();
    this.pmrem = null;
    this.iblScene = null;
  }
}

export interface CinematicGraphicsUpdateCtx {
  delta: number;
  elapsed: number;
  camera: THREE.PerspectiveCamera;
  sunDir: THREE.Vector3;
  skyColor: THREE.Color;
  solarHour: number;
  sunDayFactor: number;
  isDay: boolean;
  cloudCoverFrac: number;
  windMs: number;
  rainMmHr: number;
  rhPct: number;
  foggerActive: boolean;
  ventOpen: boolean;
  shadeActive: boolean;
  growLightActive: boolean;
  showPolyhouse: boolean;
  isOpenFurrow: boolean;
  isPlaying: boolean;
  caretakerPos: THREE.Vector3 | null;
  caretakerFacing: number;
}

export interface CinematicGraphicsRig {
  group: THREE.Group;
  update: (ctx: CinematicGraphicsUpdateCtx) => {
    nightGrowGlow: number;
    rainWetness: number;
    warmthGrade: number;
    nightGrade: number;
  };
  dispose: () => void;
}

function createSoftGlowSpriteTexture(
  type: 'sunHalo' | 'hexGhost' | 'anamorphic' | 'ringGhost',
): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  if (type === 'sunHalo') {
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0.0, 'rgba(255, 252, 238, 0.95)');
    g.addColorStop(0.18, 'rgba(255, 224, 160, 0.55)');
    g.addColorStop(0.5, 'rgba(255, 178, 92, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 160, 70, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else if (type === 'hexGhost') {
    ctx.save();
    ctx.translate(half, half);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const r = half * 0.72;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, half * 0.76);
    g.addColorStop(0.0, 'rgba(175, 232, 255, 0.24)');
    g.addColorStop(0.7, 'rgba(255, 212, 145, 0.18)');
    g.addColorStop(1.0, 'rgba(255, 180, 120, 0.0)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  } else if (type === 'anamorphic') {
    const g = ctx.createRadialGradient(half, half, 0, half, half, half);
    g.addColorStop(0.0, 'rgba(255, 244, 210, 0.75)');
    g.addColorStop(0.35, 'rgba(255, 204, 130, 0.26)');
    g.addColorStop(1.0, 'rgba(255, 180, 90, 0.0)');
    ctx.save();
    ctx.translate(half, half);
    ctx.scale(1.0, 0.14);
    ctx.translate(-half, -half);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  } else {
    ctx.strokeStyle = 'rgba(255, 218, 165, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.76, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Pre-allocated scratch helpers (zero GC in tick loop)
const _camFwd = new THREE.Vector3();
const _sunProj = new THREE.Vector3();
const _ndcPos = new THREE.Vector3();
const _worldPos = new THREE.Vector3();

export function buildCinematicGraphicsRig(opts: {
  polyW: number;
  polyD: number;
  polyH: number;
  polyRidge: number;
  isSoftwareGl: boolean;
  disposables: Array<{ dispose: () => void }>;
}): CinematicGraphicsRig {
  const { polyW, polyD, polyH, polyRidge, disposables } = opts;
  const group = new THREE.Group();
  const localDisposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    localDisposables.push(item);
    return item;
  };

  // ---------------------------------------------------------------------------
  // UPGRADE #2 (Ground Layer): Natural Drifting Cloud Shadow Plane
  // ---------------------------------------------------------------------------
  const cloudShadowGeo = track(new THREE.PlaneGeometry(46, 46, 1, 1));
  const cloudShadowMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      uniforms: {
        uTime: { value: 0 },
        uCloudCover: { value: 0.14 },
        uSunFactor: { value: 0.7 },
        uWindOffset: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uCloudCover;
        uniform float uSunFactor;
        uniform vec2 uWindOffset;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 3; i++) {
            v += a * noise2(p);
            p *= 2.03;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 p = vWorldPos.xz * 0.095 + uWindOffset;
          float n = fbm(p) * 0.72 + fbm(p * 1.9 - uWindOffset * 0.4) * 0.28;
          float lo = mix(0.62, 0.26, clamp(uCloudCover, 0.0, 1.0));
          float hi = mix(0.86, 0.58, clamp(uCloudCover, 0.0, 1.0));
          float cloudMask = smoothstep(lo, hi, n);

          // Radial soft fade so edges blend seamlessly into distant hills
          float edgeFade = 1.0 - smoothstep(0.32, 0.5, length(vUv - 0.5));
          float alpha = cloudMask * edgeFade * clamp(uSunFactor, 0.0, 1.0) * smoothstep(0.14, 0.72, uCloudCover) * 0.26;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(0.05, 0.09, 0.12, alpha);
        }
      `,
    }),
  );
  const cloudShadowMesh = new THREE.Mesh(cloudShadowGeo, cloudShadowMat);
  cloudShadowMesh.rotation.x = -Math.PI / 2;
  cloudShadowMesh.position.y = 0.017;
  cloudShadowMesh.renderOrder = 2;
  group.add(cloudShadowMesh);

  // ---------------------------------------------------------------------------
  // UPGRADE #3: Volumetric Sunbeams (God-Rays) Through Vents, Doors & Mist
  // ---------------------------------------------------------------------------
  const godRaysGroup = new THREE.Group();
  const godRayMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.0 },
        uColor: { value: new THREE.Color(0xfff1cc) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColor;

        void main() {
          // Ultra-soft Gaussian-style axial & lateral beam falloff (zero hard card edges or stripes)
          float topFade = smoothstep(1.0, 0.76, vUv.y);
          float botFade = smoothstep(0.0, 0.52, vUv.y);
          float sideFade = pow(sin(vUv.x * 3.14159265), 2.5);

          // Strong grazing-angle fade so crossed planes smoothly vanish edge-on
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float faceSoft = pow(abs(dot(normalize(vNormalW), viewDir)), 1.2);

          // Gentle slow atmospheric shimmer (no harsh high-frequency banding)
          float shimmer = 0.86 + 0.14 * sin(vUv.y * 3.2 - uTime * 0.35 + vUv.x * 4.0);

          float alpha = topFade * botFade * sideFade * faceSoft * shimmer * uIntensity;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    }),
  );

  // 5 crossed volumetric shafts streaming down from the ridge vent + 1 front doorway shaft
  const shaftGeo = track(new THREE.PlaneGeometry(1.15, 2.55, 1, 1));
  const ventZs = [-1.55, -0.75, 0.05, 0.85, 1.65];
  ventZs.forEach((vz, idx) => {
    const pair = new THREE.Group();
    pair.position.set((idx % 2 === 0 ? -0.18 : 0.18), polyRidge * 0.5 + 0.14, vz);
    const p1 = new THREE.Mesh(shaftGeo, godRayMat);
    const p2 = new THREE.Mesh(shaftGeo, godRayMat);
    p2.rotation.y = Math.PI * 0.42;
    pair.add(p1, p2);
    godRaysGroup.add(pair);
  });

  // Front double-door diagonal sun-shaft entering the center aisle
  const doorShaftGeo = track(new THREE.PlaneGeometry(0.95, 1.95, 1, 1));
  const doorShaft = new THREE.Mesh(doorShaftGeo, godRayMat);
  doorShaft.position.set(0.0, 1.05, polyD - 0.55);
  doorShaft.rotation.x = 0.42;
  godRaysGroup.add(doorShaft);
  group.add(godRaysGroup);

  // ---------------------------------------------------------------------------
  // UPGRADE #5: Dynamic Rain Ripple Puddles & Gutter-to-Cistern Runoff Streams
  // ---------------------------------------------------------------------------
  const rainPuddlesGroup = new THREE.Group();
  const puddleMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        uTime: { value: 0 },
        uWetness: { value: 0 },
        uRainRate: { value: 0 },
        uSkyColor: { value: new THREE.Color(0x6ea8c9) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform float uWetness;
        uniform float uRainRate;
        uniform vec3 uSkyColor;

        float pHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          vec2 d = (vUv - 0.5) * 2.0;
          // Organic irregular puddle edge silhouette
          float ang = atan(d.y, d.x);
          float wobble = 0.84 + 0.11 * sin(ang * 3.0 + vWorldPos.x) + 0.07 * cos(ang * 5.0 - vWorldPos.z);
          float dist = length(d) / wobble;
          float mask = 1.0 - smoothstep(0.68, 1.0, dist);
          if (mask < 0.01) discard;

          // Concentric expanding raindrop ripple rings when raining
          float rippleSum = 0.0;
          if (uRainRate > 0.02) {
            vec2 cellUv = vWorldPos.xz * 2.6;
            vec2 cellId = floor(cellUv);
            vec2 cellF = fract(cellUv) - 0.5;
            float h = pHash(cellId);
            float tCycle = fract(uTime * (1.1 + h * 0.65) + h * 7.0);
            vec2 center = (vec2(h, fract(h * 19.3)) - 0.5) * 0.42;
            float r = length(cellF - center);
            float ringR = tCycle * 0.46;
            float ring = exp(-pow((r - ringR) * 28.0, 2.0)) * (1.0 - tCycle) * smoothstep(0.0, 0.08, tCycle);
            rippleSum = ring * clamp(uRainRate, 0.0, 1.0);
          }

          // Grazing Fresnel reflection of live sky color
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fres = pow(1.0 - clamp(viewDir.y, 0.0, 1.0), 2.4);
          vec3 baseDark = vec3(0.05, 0.07, 0.08);
          vec3 reflCol = mix(baseDark, uSkyColor * 1.15 + vec3(0.08), 0.34 + fres * 0.58);
          reflCol += vec3(0.75, 0.90, 0.98) * rippleSum * 0.65;

          float alpha = mask * smoothstep(0.08, 0.85, uWetness) * (0.48 + fres * 0.36);
          gl_FragColor = vec4(reflCol, alpha);
        }
      `,
    }),
  );

  const puddleGeo = track(new THREE.CircleGeometry(1, 24));
  const puddleSpecs: Array<[number, number, number, number, number]> = [
    [0.0, polyD + 1.15, 0.95, 0.58, 0.2],
    [-2.45, polyD + 1.65, 1.05, 0.62, -0.35],
    [2.75, polyD + 0.95, 0.82, 0.52, 0.45],
    [polyW + 1.25, 0.4, 0.78, 1.15, 0.12],
    [-polyW - 1.35, -0.5, 0.88, 1.05, -0.2],
    [WAREHOUSE_POS.x + 1.2, WAREHOUSE_POS.z + WH_D / 2 + 2.4, 1.55, 0.85, 0.18],
    [WAREHOUSE_POS.x + WH_COLD_DOOR_LOCAL_X - 0.4, WAREHOUSE_POS.z + WH_D / 2 + 1.9, 1.25, 0.72, -0.35],
  ];
  puddleSpecs.forEach(([px, pz, sx, sz, rot]) => {
    const m = new THREE.Mesh(puddleGeo, puddleMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rot;
    m.position.set(px, 0.013, pz);
    m.scale.set(sx, sz, 1);
    rainPuddlesGroup.add(m);
  });
  group.add(rainPuddlesGroup);

  // Gutter-to-cistern animated roof runoff sheets + downspout splash mist
  const gutterRunoffGroup = new THREE.Group();
  const runoffMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uIntensity;
        void main() {
          float stream = 0.5 + 0.5 * sin(vUv.x * 46.0) * sin(vUv.y * 18.0 + uTime * 11.5);
          float streak = smoothstep(0.35, 0.92, stream);
          float fade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
          float alpha = (0.14 + streak * 0.42) * fade * uIntensity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(0.76, 0.93, 0.99, alpha);
        }
      `,
    }),
  );

  // Eave waterfall sheets along both polyhouse gutters (+X & -X)
  const eaveSheetGeo = track(new THREE.PlaneGeometry(polyD * 1.92, polyH * 0.92, 1, 1));
  [-1, 1].forEach((side) => {
    const sheet = new THREE.Mesh(eaveSheetGeo, runoffMat);
    sheet.position.set(side * (polyW + 0.08), polyH * 0.46, 0);
    sheet.rotation.y = Math.PI / 2;
    gutterRunoffGroup.add(sheet);
  });

  // Downspout splash droplets around cistern inlet & eaves
  const splashCount = 36;
  const splashGeo = track(new THREE.SphereGeometry(0.022, 6, 5));
  const splashMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xcffafe,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  const splashDrops: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }> = [];
  for (let i = 0; i < splashCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const baseX = side * (polyW + 0.1 + ((i * 7) % 5) * 0.03);
    const baseZ = ((i / splashCount) - 0.5) * polyD * 1.85;
    const drop = new THREE.Mesh(splashGeo, splashMat);
    drop.position.set(baseX, 0.06, baseZ);
    gutterRunoffGroup.add(drop);
    splashDrops.push({ mesh: drop, baseX, baseZ, phase: (i * 0.37) % 1.0 });
  }
  gutterRunoffGroup.visible = false;
  group.add(gutterRunoffGroup);

  // ---------------------------------------------------------------------------
  // UPGRADE #6: Real-Time Aluminet Shade-Net & Canopy Dappled Shadow Projection
  // ---------------------------------------------------------------------------
  const shadeProjGeo = track(new THREE.PlaneGeometry(polyW * 1.94, polyD * 1.92, 1, 1));
  const shadeProjMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      uniforms: {
        uTime: { value: 0 },
        uShadeOn: { value: 0 },
        uSunFactor: { value: 0.7 },
        uSunOffset: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform float uShadeOn;
        uniform float uSunFactor;
        uniform vec2 uSunOffset;

        void main() {
          vec2 p = vWorldPos.xz + uSunOffset;
          // Crisp Aluminet woven shade-screen grid shadow when shade net is deployed
          float gx = smoothstep(0.55, 0.88, abs(sin(p.x * 26.0)));
          float gz = smoothstep(0.55, 0.88, abs(sin(p.y * 26.0)));
          float netPattern = max(gx, gz) * 0.65 + 0.35;

          // Subtle organic shifting foliage dapple during sunny daytime
          float dap = 0.5 + 0.5 * sin(p.x * 5.2 + sin(p.y * 3.8 + uTime * 0.7)) * cos(p.y * 5.8 - uTime * 0.55);
          float dappleMask = smoothstep(0.45, 0.85, dap);

          float shadeAlpha = uShadeOn * netPattern * 0.24;
          float dappleAlpha = (1.0 - uShadeOn) * dappleMask * 0.085;
          float totalAlpha = (shadeAlpha + dappleAlpha) * clamp(uSunFactor, 0.0, 1.0);
          if (totalAlpha < 0.004) discard;
          gl_FragColor = vec4(0.03, 0.06, 0.05, totalAlpha);
        }
      `,
    }),
  );
  const shadeProjMesh = new THREE.Mesh(shadeProjGeo, shadeProjMat);
  shadeProjMesh.rotation.x = -Math.PI / 2;
  shadeProjMesh.position.y = 0.028;
  group.add(shadeProjMesh);

  // ---------------------------------------------------------------------------
  // UPGRADE #9: Nighttime Yard Floodlights & Caretaker Ramesh Headlamp Rig
  // ---------------------------------------------------------------------------
  const nightLightingGroup = new THREE.Group();
  const fixtureHousingMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 }),
  );
  const floodLensMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff3d1,
      emissive: 0xffd580,
      emissiveIntensity: 0.0,
      roughness: 0.2,
    }),
  );
  const floodConeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffdfa0,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );

  // 2 Architectural Floodlight Fixtures: Polyhouse Front Gable & Packhouse Loading Bay
  const housingGeo = track(new THREE.BoxGeometry(0.24, 0.12, 0.14));
  const lensGeo = track(new THREE.PlaneGeometry(0.19, 0.085));
  const floodConeGeo = track(new THREE.ConeGeometry(1.55, 3.2, 20, 1, true));
  floodConeGeo.translate(0, -1.6, 0);

  const floodPlacements: Array<{ pos: [number, number, number]; tiltX: number; rotY: number }> = [
    { pos: [0.0, polyH + 0.52, polyD + 0.12], tiltX: -0.45, rotY: 0 },
    { pos: [WAREHOUSE_POS.x + 1.8, WAREHOUSE_POS.y + WH_H - 0.65, WAREHOUSE_POS.z + WH_D / 2 + 0.18], tiltX: -0.42, rotY: 0 },
  ];

  const floodCones: THREE.Mesh[] = [];
  floodPlacements.forEach((fp) => {
    const holder = new THREE.Group();
    holder.position.set(fp.pos[0], fp.pos[1], fp.pos[2]);
    holder.rotation.y = fp.rotY;
    const housing = new THREE.Mesh(housingGeo, fixtureHousingMat);
    const lens = new THREE.Mesh(lensGeo, floodLensMat);
    lens.position.set(0, -0.02, 0.072);
    lens.rotation.x = 0.35;
    const cone = new THREE.Mesh(floodConeGeo, floodConeMat);
    cone.position.set(0, -0.03, 0.06);
    cone.rotation.x = fp.tiltX;
    holder.add(housing, lens, cone);
    nightLightingGroup.add(holder);
    floodCones.push(cone);
  });

  // Shared low-cost warm exterior yard PointLight (castShadow = false to respect <= 3 shadow casters)
  const yardFloodLight = new THREE.PointLight(0xffd28a, 0, 13.5, 1.5);
  yardFloodLight.position.set(0.0, 2.3, polyD + 1.5);
  nightLightingGroup.add(yardFloodLight);

  // Caretaker Ramesh head-mounted LED work-lamp beam + subtle local PointLight
  const headlampGroup = new THREE.Group();
  const headlampBeadGeo = track(new THREE.SphereGeometry(0.028, 10, 8));
  const headlampBeadMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfff8e1 }),
  );
  const headlampBead = new THREE.Mesh(headlampBeadGeo, headlampBeadMat);
  const headlampConeGeo = track(new THREE.ConeGeometry(0.55, 2.35, 16, 1, true));
  headlampConeGeo.translate(0, -1.175, 0);
  headlampConeGeo.rotateX(-Math.PI / 2);
  const headlampConeMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  const headlampCone = new THREE.Mesh(headlampConeGeo, headlampConeMat);
  headlampCone.rotation.x = 0.16; // Slightly angled down toward crops / path
  const headlampLight = new THREE.PointLight(0xfef08a, 0, 4.8, 1.8);
  headlampLight.position.set(0, -0.1, 0.65);
  headlampGroup.add(headlampBead, headlampCone, headlampLight);
  headlampGroup.visible = false;
  nightLightingGroup.add(headlampGroup);

  group.add(nightLightingGroup);

  // ---------------------------------------------------------------------------
  // UPGRADE #10 (Optical): Procedural Sun Lens Flare Sprites
  // ---------------------------------------------------------------------------
  const flareGroup = new THREE.Group();
  const haloTex = track(createSoftGlowSpriteTexture('sunHalo'));
  const hexTex = track(createSoftGlowSpriteTexture('hexGhost'));
  const anamTex = track(createSoftGlowSpriteTexture('anamorphic'));
  const ringTex = track(createSoftGlowSpriteTexture('ringGhost'));

  interface FlareElem {
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    axisPos: number; // +1 at sun, 0 at screen center, negative opposite
    baseScaleX: number;
    baseScaleY: number;
    baseOpacity: number;
  }

  const flareSpecs: Array<{
    tex: THREE.CanvasTexture;
    axisPos: number;
    sx: number;
    sy: number;
    opacity: number;
    color: number;
  }> = [
    { tex: haloTex, axisPos: 1.0, sx: 1.05, sy: 1.05, opacity: 0.42, color: 0xffe8b5 },
    { tex: anamTex, axisPos: 1.0, sx: 2.15, sy: 0.42, opacity: 0.28, color: 0xffd799 },
    { tex: hexTex, axisPos: 0.46, sx: 0.34, sy: 0.34, opacity: 0.22, color: 0xfff0cc },
    { tex: ringTex, axisPos: -0.18, sx: 0.46, sy: 0.46, opacity: 0.18, color: 0xbfe8ff },
    { tex: hexTex, axisPos: -0.58, sx: 0.24, sy: 0.24, opacity: 0.2, color: 0xffcf99 },
  ];

  const flareElems: FlareElem[] = flareSpecs.map((spec) => {
    const mat = track(
      new THREE.SpriteMaterial({
        map: spec.tex,
        color: spec.color,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 999;
    sprite.frustumCulled = false;
    flareGroup.add(sprite);
    return {
      sprite,
      mat,
      axisPos: spec.axisPos,
      baseScaleX: spec.sx,
      baseScaleY: spec.sy,
      baseOpacity: spec.opacity,
    };
  });
  flareGroup.visible = false;
  group.add(flareGroup);

  // Persistent smooth accumulators (zero allocations in update)
  let rainWetness = 0.0;
  let windDriftX = 0.0;
  let windDriftZ = 0.0;

  return {
    group,
    update(ctx: CinematicGraphicsUpdateCtx) {
      const {
        delta,
        elapsed,
        camera,
        sunDir,
        skyColor,
        solarHour,
        sunDayFactor,
        isDay,
        cloudCoverFrac,
        windMs,
        rainMmHr,
        rhPct,
        foggerActive,
        ventOpen,
        shadeActive,
        growLightActive,
        showPolyhouse,
        isOpenFurrow,
        isPlaying,
        caretakerPos,
        caretakerFacing,
      } = ctx;

      const isRaining = rainMmHr > 0.25;
      const rainRate = THREE.MathUtils.clamp(rainMmHr / 8.0, 0, 1);

      // Smooth physical rain wetness buildup & evaporation drying
      const targetWet = isRaining ? Math.min(1, 0.35 + rainRate * 0.65) : 0.0;
      const wetSpeed = isRaining ? 0.55 : 0.08;
      rainWetness = THREE.MathUtils.damp(rainWetness, targetWet, wetSpeed, delta);

      // 1. Drifting Cloud Shadows
      if (isPlaying) {
        const driftStep = delta * (0.045 + windMs * 0.022);
        windDriftX += driftStep;
        windDriftZ += driftStep * 0.42;
      }
      cloudShadowMat.uniforms.uTime.value = elapsed;
      cloudShadowMat.uniforms.uCloudCover.value = cloudCoverFrac;
      cloudShadowMat.uniforms.uSunFactor.value = isDay ? sunDayFactor : 0;
      cloudShadowMat.uniforms.uWindOffset.value.set(windDriftX, windDriftZ);
      cloudShadowMesh.visible = isDay && sunDayFactor > 0.08 && cloudCoverFrac > 0.14;

      // 2. Single Unified Soft Volumetric Sunbeams (clear bright daylight only, zero overcast/dusk streaks)
      const mistBoost =
        (foggerActive ? 0.38 : 0) +
        THREE.MathUtils.clamp((rhPct - 72) / 30, 0, 0.22);
      const clearSun = THREE.MathUtils.smoothstep(sunDayFactor, 0.22, 0.65) * THREE.MathUtils.clamp(1 - cloudCoverFrac * 1.35, 0, 1);
      const beamStrength =
        showPolyhouse && !isOpenFurrow && isDay && !isRaining && !shadeActive
          ? clearSun * (0.016 + mistBoost * 0.024)
          : 0;
      godRaysGroup.visible = beamStrength > 0.003;
      if (godRaysGroup.visible) {
        godRayMat.uniforms.uTime.value = elapsed;
        godRayMat.uniforms.uIntensity.value = beamStrength;
        // Shift sunbeam tilt smoothly opposite solar azimuth & warm color near golden hour
        const tiltZ = THREE.MathUtils.clamp(-sunDir.x * 0.44, -0.45, 0.45);
        godRaysGroup.rotation.z = tiltZ;
        const golden = THREE.MathUtils.clamp(1.0 - sunDayFactor * 1.4, 0, 1);
        godRayMat.uniforms.uColor.value.setRGB(
          1.0,
          THREE.MathUtils.lerp(0.95, 0.74, golden),
          THREE.MathUtils.lerp(0.82, 0.45, golden),
        );
      }

      // 3. Rain Ripple Puddles & Gutter Runoff
      rainPuddlesGroup.visible = rainWetness > 0.06;
      if (rainPuddlesGroup.visible) {
        puddleMat.uniforms.uTime.value = elapsed;
        puddleMat.uniforms.uWetness.value = rainWetness;
        puddleMat.uniforms.uRainRate.value = rainRate;
        puddleMat.uniforms.uSkyColor.value.copy(skyColor);
      }

      const showRunoff = isRaining && showPolyhouse && !isOpenFurrow;
      gutterRunoffGroup.visible = showRunoff;
      if (showRunoff) {
        runoffMat.uniforms.uTime.value = elapsed;
        runoffMat.uniforms.uIntensity.value = 0.35 + rainRate * 0.65;
        splashMat.opacity = 0.25 + rainRate * 0.45;
        for (let i = 0; i < splashDrops.length; i++) {
          const d = splashDrops[i];
          const p = (elapsed * 2.2 + d.phase) % 1.0;
          const arcY = 0.03 + Math.sin(p * Math.PI) * 0.16;
          const spread = (p - 0.5) * 0.14;
          d.mesh.position.set(d.baseX + spread * (d.baseX > 0 ? 1 : -1), arcY, d.baseZ);
          const sc = (1 - p) * 0.9 + 0.25;
          d.mesh.scale.setScalar(sc);
        }
      }

      // 4. Aluminet Shade-Net & Canopy Dappled Shadow Projection
      const showShadeProj = showPolyhouse && !isOpenFurrow && isDay && sunDayFactor > 0.12 && cloudCoverFrac < 0.78;
      shadeProjMesh.visible = showShadeProj;
      if (showShadeProj) {
        shadeProjMat.uniforms.uTime.value = elapsed;
        shadeProjMat.uniforms.uShadeOn.value = shadeActive ? 1.0 : 0.0;
        shadeProjMat.uniforms.uSunFactor.value = sunDayFactor * (1 - cloudCoverFrac * 0.65);
        shadeProjMat.uniforms.uSunOffset.value.set(-sunDir.x * 0.55, -sunDir.z * 0.55);
      }

      // 5. Nighttime Yard Floodlights, Caretaker Headlamp & Polyhouse Translucent Grow-Light Glow
      const isDuskOrNight = !isDay || solarHour < 6.1 || solarHour > 18.2;
      const nightAmt = !isDay
        ? 1.0
        : solarHour < 6.1
          ? THREE.MathUtils.clamp((6.1 - solarHour) / 0.7, 0, 1)
          : solarHour > 18.2
            ? THREE.MathUtils.clamp((solarHour - 18.2) / 0.7, 0, 1)
            : 0.0;

      floodLensMat.emissiveIntensity = nightAmt * 2.8;
      floodConeMat.opacity = nightAmt * 0.085;
      floodCones.forEach((c) => {
        c.visible = nightAmt > 0.04;
      });
      yardFloodLight.intensity = nightAmt * 2.2;

      if (caretakerPos && isDuskOrNight && nightAmt > 0.08) {
        headlampGroup.visible = true;
        headlampGroup.position.set(caretakerPos.x, caretakerPos.y + 1.44, caretakerPos.z);
        headlampGroup.rotation.y = caretakerFacing;
        headlampConeMat.opacity = nightAmt * 0.12;
        headlampLight.intensity = nightAmt * 1.65;
      } else {
        headlampGroup.visible = false;
        headlampLight.intensity = 0;
      }

      const nightGrowGlow =
        showPolyhouse && !isOpenFurrow && growLightActive
          ? THREE.MathUtils.clamp(nightAmt * 0.92 + (isDay ? 0.12 : 0.0), 0, 1)
          : 0.0;

      // 6. Optical Sun Lens Flare (visible only when looking generally toward a clear daytime sun)
      let flareStrength = 0;
      if (isDay && sunDir.y > 0.04 && cloudCoverFrac < 0.72) {
        camera.getWorldDirection(_camFwd);
        const align = _camFwd.dot(sunDir);
        if (align > 0.42) {
          // Project sun position at far distance into camera NDC space
          _sunProj.copy(sunDir).multiplyScalar(45).add(camera.position);
          _sunProj.project(camera);
          const inFrame = Math.max(Math.abs(_sunProj.x), Math.abs(_sunProj.y));
          const edgeAtten = 1.0 - THREE.MathUtils.smoothstep(inFrame, 0.72, 1.28);
          const elevAtten = THREE.MathUtils.smoothstep(sunDir.y, 0.04, 0.24);
          flareStrength =
            edgeAtten * elevAtten * (1 - cloudCoverFrac * 0.82) * Math.pow(align, 2.2);
        }
      }

      flareGroup.visible = flareStrength > 0.015;
      if (flareGroup.visible) {
        const distFromCam = 3.2;
        for (let i = 0; i < flareElems.length; i++) {
          const el = flareElems[i];
          _ndcPos.set(_sunProj.x * el.axisPos, _sunProj.y * el.axisPos, 0.5);
          _ndcPos.unproject(camera);
          _worldPos.copy(_ndcPos).sub(camera.position).normalize().multiplyScalar(distFromCam).add(camera.position);
          el.sprite.position.copy(_worldPos);
          el.sprite.scale.set(el.baseScaleX, el.baseScaleY, 1);
          el.mat.opacity = el.baseOpacity * flareStrength;
        }
      }

      // Compute subtle color-grading warmth (+golden hour, 0 neutral noon) & night cooling
      const warmthGrade = isDay
        ? THREE.MathUtils.clamp((1.0 - sunDayFactor * 1.45) * (1 - cloudCoverFrac * 0.65), 0, 1)
        : 0;

      return {
        nightGrowGlow,
        rainWetness,
        warmthGrade,
        nightGrade: nightAmt,
      };
    },
    dispose() {
      localDisposables.forEach((d) => d.dispose());
      localDisposables.length = 0;
    },
  };
}
