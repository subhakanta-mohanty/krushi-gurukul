import * as THREE from 'three';

/**
 * 3D Atmosphere, Microclimate Airflow & IPM Sticky-Trap Visual System:
 *   - Upgrade 3: Layered 3D Volumetric Cumulus Cloud Deck + Crepuscular Sun God-Rays + Rainstorm Lightning Bolts
 *   - Upgrade 2: Polyhouse 3D Thermal Airflow Streamlines (Pad -> Exhaust, HAF Eddies, Roof Vent Plumes) + Volumetric Fogger Mist & CO2 Shimmer
 *   - Upgrade 5: 3D Yellow IPM Sticky-Trap Cards with live insect catch canvas & Predatory Mite biocontrol shimmer
 */

export interface AtmosphereAndAirflowRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    params: {
      isDay: boolean;
      solarWm2: number;
      cloudCoverPct: number;
      windMs: number;
      rainMmHr: number;
      sunDir: THREE.Vector3;
      showPolyhouse: boolean;
      fansActive: boolean;
      hafActive: boolean;
      ventOpen: boolean;
      foggerActive: boolean;
      co2DosingActive: boolean;
      showAirflowStreamlines: boolean;
      showStickyTraps: boolean;
      stickyTrapCatchCount: number;
      predatoryMitesActive: boolean;
      isPlaying: boolean;
    },
  ) => void;
}

const _dummy = new THREE.Object3D();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _col = new THREE.Color();
const _coolCol = new THREE.Color(0x38bdf8);
const _midCol = new THREE.Color(0x5eead4);
const _warmCol = new THREE.Color(0xfb923c);

function createSoftCloudTexture(
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const puffs: Array<[number, number, number, number]> = [
    [128, 134, 96, 0.72],
    [82, 138, 64, 0.66],
    [176, 136, 66, 0.66],
    [106, 98, 62, 0.7],
    [152, 102, 58, 0.68],
  ];
  for (const [px, py, r, alpha] of puffs) {
    const g = ctx.createRadialGradient(px, py - r * 0.14, r * 0.12, px, py, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.55, `rgba(232, 240, 248, ${alpha * 0.62})`);
    g.addColorStop(1, 'rgba(210, 224, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createGodRayTexture(
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const gradY = ctx.createLinearGradient(0, 0, 0, h);
  gradY.addColorStop(0, 'rgba(255, 244, 198, 0.0)');
  gradY.addColorStop(0.18, 'rgba(255, 238, 178, 0.42)');
  gradY.addColorStop(0.62, 'rgba(255, 232, 160, 0.18)');
  gradY.addColorStop(1, 'rgba(255, 226, 140, 0.0)');

  const gradX = ctx.createRadialGradient(w * 0.5, h * 0.35, 4, w * 0.5, h * 0.35, w * 0.5);
  gradX.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradX.addColorStop(0.6, 'rgba(255, 255, 255, 0.35)');
  gradX.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createStickyTrapCanvas(disposables: Array<{ dispose: () => void }>) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);

  const draw = (count: number) => {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 192);
    // Subtle 1 cm agronomic counting grid
    ctx.strokeStyle = 'rgba(120, 74, 12, 0.34)';
    ctx.lineWidth = 1;
    for (let x = 16; x < 128; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 192);
      ctx.stroke();
    }
    for (let y = 16; y < 192; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
    }
    // Border & hanger hole
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 188);
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(64, 14, 5, 0, Math.PI * 2);
    ctx.fill();

    // Deterministic caught insect speckles (whiteflies / thrips)
    const dots = Math.min(54, Math.max(0, Math.round(count)));
    let seed = 1337;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < dots; i++) {
      const dx = 12 + nextRand() * 104;
      const dy = 26 + nextRand() * 154;
      ctx.fillStyle = i % 3 === 0 ? '#1e1b18' : '#3b2f22';
      ctx.beginPath();
      ctx.ellipse(dx, dy, 2.2, 1.3, nextRand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    tex.needsUpdate = true;
  };

  draw(8);
  return { tex, draw };
}

export function buildAtmosphereAndAirflowSystem(params: {
  disposables: Array<{ dispose: () => void }>;
  polyW?: number;
  polyD?: number;
  polyH?: number;
  bedXs?: readonly number[];
}): AtmosphereAndAirflowRig {
  const {
    disposables,
    polyW = 5.15,
    polyD = 4.1,
    polyH = 2.02,
    bedXs = [-3.95, -2.55, -1.15, 1.15, 2.55, 3.95],
  } = params;
  const group = new THREE.Group();

  // =========================================================================
  // 1. LAYERED 3D VOLUMETRIC CUMULUS CLOUD DECK (UPGRADE 3)
  // =========================================================================
  const cloudTex = createSoftCloudTexture(disposables);
  const cloudGroup = new THREE.Group();
  const cloudGeo = new THREE.PlaneGeometry(7.2, 4.1);
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    color: 0xf4f8ff,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const CLOUD_COUNT = 22;
  const cloudMeshes: Array<{
    mesh: THREE.Mesh;
    baseX: number;
    baseY: number;
    baseZ: number;
    speedMul: number;
    scale: number;
  }> = [];
  for (let i = 0; i < CLOUD_COUNT; i++) {
    const angle = (i / CLOUD_COUNT) * Math.PI * 2 + (i % 3) * 0.19;
    const rad = 11 + (i % 4) * 6.8;
    const bx = Math.cos(angle) * rad;
    const bz = Math.sin(angle) * rad - 2.0;
    const by = 11.8 + (i % 5) * 1.45;
    const sc = 0.85 + (i % 4) * 0.34;
    const m = new THREE.Mesh(cloudGeo, cloudMat);
    m.position.set(bx, by, bz);
    m.scale.set(sc, sc * 0.72, 1);
    m.rotation.x = Math.PI * 0.44;
    m.rotation.z = (i % 5) * 0.45;
    m.renderOrder = 2;
    cloudGroup.add(m);
    cloudMeshes.push({
      mesh: m,
      baseX: bx,
      baseY: by,
      baseZ: bz,
      speedMul: 0.65 + (i % 4) * 0.25,
      scale: sc,
    });
  }
  group.add(cloudGroup);

  // =========================================================================
  // 2. CREPUSCULAR SUN GOD-RAYS (UPGRADE 3)
  // =========================================================================
  const rayTex = createGodRayTexture(disposables);
  const godRayGroup = new THREE.Group();
  const rayGeo = new THREE.PlaneGeometry(2.1, 11.5);
  const rayMat = new THREE.MeshBasicMaterial({
    map: rayTex,
    color: 0xffe8a3,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const rayAnchors: Array<[number, number, number]> = [
    [-polyW * 0.48, 4.4, -0.7],
    [0.0, 4.7, 0.3],
    [polyW * 0.48, 4.4, 0.9],
    [-polyW - 2.4, 3.6, polyD + 0.8],
    [polyW + 2.6, 3.8, -2.2],
  ];
  const rayMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < rayAnchors.length; i++) {
    const [rx, ry, rz] = rayAnchors[i];
    const m1 = new THREE.Mesh(rayGeo, rayMat);
    m1.position.set(rx, ry, rz);
    m1.renderOrder = 6;
    const m2 = new THREE.Mesh(rayGeo, rayMat);
    m2.rotation.y = Math.PI / 2;
    m1.add(m2);
    godRayGroup.add(m1);
    rayMeshes.push(m1);
  }
  group.add(godRayGroup);

  // =========================================================================
  // 3. RAINSTORM LIGHTNING BOLT & FLASH IMPULSE (UPGRADE 3)
  // =========================================================================
  const boltPoints: THREE.Vector3[] = [];
  let lx = -12;
  let lz = -16;
  for (let s = 0; s <= 10; s++) {
    const t = s / 10;
    const ly = 16.5 - t * 17.5;
    lx += (s % 2 === 0 ? 0.65 : -0.58) * (s > 0 && s < 10 ? 1 : 0);
    lz += (s % 3 === 0 ? 0.4 : -0.35) * (s > 0 && s < 10 ? 1 : 0);
    boltPoints.push(new THREE.Vector3(lx, ly, lz));
  }
  const boltCurve = new THREE.CatmullRomCurve3(boltPoints);
  const boltGeo = new THREE.TubeGeometry(boltCurve, 22, 0.085, 5, false);
  const boltMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lightningBolt = new THREE.Mesh(boltGeo, boltMat);
  lightningBolt.visible = false;
  const lightningLight = new THREE.PointLight(0xbae6fd, 0, 55, 1.2);
  lightningLight.position.set(-8, 12, -10);
  group.add(lightningBolt, lightningLight);

  // =========================================================================
  // 4. 3D POLYHOUSE AIRFLOW STREAMLINES & VOLUMETRIC FOGGER MIST (UPGRADE 2)
  // =========================================================================
  const airflowGroup = new THREE.Group();
  const arrowGeo = new THREE.ConeGeometry(0.042, 0.16, 6);
  arrowGeo.rotateX(Math.PI / 2); // Point along +Z by default
  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const STREAM_COUNT = 72;
  const airflowArrows = new THREE.InstancedMesh(arrowGeo, arrowMat, STREAM_COUNT);
  airflowArrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  airflowArrows.frustumCulled = false;
  airflowArrows.renderOrder = 7;
  airflowGroup.add(airflowArrows);

  // Subtle streamline guide trails along the polyhouse thermal corridor
  const trailLineGeos: THREE.BufferGeometry[] = [];
  const trailMat = new THREE.LineBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.24,
  });
  const corridorX = [-polyW * 0.72, -polyW * 0.28, polyW * 0.28, polyW * 0.72];
  const zSpanHalf = polyD - 0.32;
  for (let i = 0; i < corridorX.length; i++) {
    const cx = corridorX[i];
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 16; k++) {
      const f = k / 16;
      const z = zSpanHalf - f * zSpanHalf * 2;
      const y = 0.95 + Math.sin(f * Math.PI) * 0.56 + (i % 2) * 0.22;
      pts.push(new THREE.Vector3(cx, y, z));
    }
    const lg = new THREE.BufferGeometry().setFromPoints(pts);
    trailLineGeos.push(lg);
    airflowGroup.add(new THREE.Line(lg, trailMat));
  }
  group.add(airflowGroup);

  // Volumetric Swirling Fogger Mist Billows + CO2 Enrichment Shimmer
  const mistGroup = new THREE.Group();
  const mistGeo = new THREE.PlaneGeometry(2.1, 1.3);
  const mistMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    color: 0xdcfce7,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mistPuffs: Array<{ mesh: THREE.Mesh; bx: number; by: number; bz: number; phase: number }> = [];
  for (let i = 0; i < 20; i++) {
    const colIdx = i % 5;
    const rowIdx = Math.floor(i / 5);
    const bx = -polyW * 0.74 + colIdx * ((polyW * 1.48) / 4);
    const bz = -polyD * 0.68 + rowIdx * ((polyD * 1.36) / 3);
    const by = polyH * 0.62 + (i % 3) * 0.28;
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.position.set(bx, by, bz);
    m.rotation.x = Math.PI * 0.38;
    m.renderOrder = 6;
    mistGroup.add(m);
    mistPuffs.push({ mesh: m, bx, by, bz, phase: i * 0.72 });
  }
  mistGroup.visible = false;
  group.add(mistGroup);

  // =========================================================================
  // 5. 3D YELLOW IPM STICKY TRAPS + BIOCONTROL MITE SHIMMER (UPGRADE 5)
  // =========================================================================
  const trapsGroup = new THREE.Group();
  const stickyCanvas = createStickyTrapCanvas(disposables);
  const trapGeo = new THREE.BoxGeometry(0.11, 0.16, 0.008);
  const trapMat = new THREE.MeshStandardMaterial({
    map: stickyCanvas.tex,
    roughness: 0.42,
    metalness: 0.02,
    emissive: 0x422006,
    emissiveIntensity: 0.16,
  });
  const wireGeo = new THREE.CylinderGeometry(0.003, 0.003, 0.46, 5);
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 });
  const trapSpots: Array<[number, number, number]> = [
    [-polyW * 0.62, polyH - 0.34, -polyD * 0.56],
    [-polyW * 0.62, polyH - 0.34, polyD * 0.42],
    [0.0, polyH - 0.22, -polyD * 0.24],
    [0.0, polyH - 0.22, polyD * 0.56],
    [polyW * 0.62, polyH - 0.34, -polyD * 0.52],
    [polyW * 0.62, polyH - 0.34, polyD * 0.44],
  ];
  const trapMeshes: THREE.Group[] = [];
  for (let i = 0; i < trapSpots.length; i++) {
    const [tx, ty, tz] = trapSpots[i];
    const holder = new THREE.Group();
    holder.position.set(tx, ty, tz);
    const card = new THREE.Mesh(trapGeo, trapMat);
    card.castShadow = true;
    const wire = new THREE.Mesh(wireGeo, wireMat);
    wire.position.y = 0.28;
    holder.add(card, wire);
    trapsGroup.add(holder);
    trapMeshes.push(holder);
  }

  // Biocontrol Predatory Mite subtle emerald shimmer motes around canopy
  const bioGeo = new THREE.SphereGeometry(0.016, 6, 6);
  const bioMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bioInst = new THREE.InstancedMesh(bioGeo, bioMat, 28);
  bioInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bioInst.frustumCulled = false;
  bioInst.visible = false;
  trapsGroup.add(bioInst);
  group.add(trapsGroup);

  disposables.push(
    cloudGeo,
    cloudMat,
    rayGeo,
    rayMat,
    boltGeo,
    boltMat,
    arrowGeo,
    arrowMat,
    trailMat,
    ...trailLineGeos,
    mistGeo,
    mistMat,
    trapGeo,
    trapMat,
    wireGeo,
    wireMat,
    bioGeo,
    bioMat,
  );

  let simTime = 0;
  let lightningTimer = 3.2;
  let lightningFlash = 0;
  let lastTrapCount = 8;

  const update: AtmosphereAndAirflowRig['update'] = (delta, elapsed, p) => {
    if (p.isPlaying) {
      simTime += delta;
    }

    // 1. Update 3D Volumetric Cumulus Cloud Deck
    const cloudFrac = THREE.MathUtils.clamp(p.cloudCoverPct / 100, 0.05, 1.0);
    const isStorm = p.rainMmHr > 1.2;
    cloudMat.opacity = p.isDay
      ? THREE.MathUtils.clamp(0.14 + cloudFrac * 0.62, 0.14, 0.76)
      : THREE.MathUtils.clamp(0.06 + cloudFrac * 0.24, 0.06, 0.3);
    if (!p.isDay) {
      cloudMat.color.setHex(0x283548);
    } else if (isStorm) {
      cloudMat.color.setHex(0x5a687a);
    } else {
      cloudMat.color.setRGB(
        0.95 - cloudFrac * 0.22,
        0.97 - cloudFrac * 0.2,
        1.0 - cloudFrac * 0.14,
      );
    }
    const driftSpeed = 0.18 + Math.min(2.6, p.windMs * 0.14);
    for (let i = 0; i < cloudMeshes.length; i++) {
      const c = cloudMeshes[i];
      const rawSpan = c.baseX + simTime * driftSpeed * c.speedMul + 32;
      const wrappedX = (((rawSpan % 64) + 64) % 64) - 32;
      c.mesh.position.set(
        wrappedX,
        c.baseY + Math.sin(elapsed * 0.25 + i) * 0.18,
        c.baseZ,
      );
      const puffSc = c.scale * (0.72 + cloudFrac * 0.58);
      c.mesh.scale.set(puffSc, puffSc * 0.72, 1);
    }

    // 2. Crepuscular Sun God-Rays
    const showRays = p.isDay && p.solarWm2 > 180 && p.rainMmHr < 1.5;
    godRayGroup.visible = showRays;
    if (showRays) {
      const sunStrength = THREE.MathUtils.clamp((p.solarWm2 - 180) / 720, 0, 1);
      rayMat.opacity = (0.045 + sunStrength * 0.12) * (1 - cloudFrac * 0.45);
      _vA.copy(p.sunDir);
      if (_vA.lengthSq() < 1e-4) _vA.set(0.3, 0.9, 0.3);
      _vA.y = Math.max(0.18, _vA.y);
      _vA.normalize();
      for (let i = 0; i < rayMeshes.length; i++) {
        const rm = rayMeshes[i];
        rm.quaternion.setFromUnitVectors(_up, _vA);
        const pulse = 0.92 + Math.sin(elapsed * 0.65 + i * 1.3) * 0.08;
        rm.scale.set(pulse, 1, pulse);
      }
    }

    // 3. Rainstorm Lightning Flash
    if (p.rainMmHr > 2.2 && p.isPlaying) {
      lightningTimer -= delta;
      if (lightningTimer <= 0) {
        lightningFlash = 1.0;
        lightningTimer = 4.5 + ((Math.sin(elapsed * 19.7) * 0.5 + 0.5) * 6.5);
        lightningBolt.position.x = (Math.sin(elapsed * 7.3) * 14);
        lightningBolt.position.z = -12 + Math.cos(elapsed * 5.1) * 5;
      }
    }
    if (lightningFlash > 0.01) {
      lightningFlash = Math.max(0, lightningFlash - delta * 5.4);
      lightningBolt.visible = true;
      boltMat.opacity = lightningFlash;
      lightningLight.intensity = lightningFlash * 6.5;
    } else {
      lightningBolt.visible = false;
      lightningLight.intensity = 0;
    }

    // 4. 3D Microclimate Airflow Streamlines
    const showFlow = p.showPolyhouse && p.showAirflowStreamlines;
    airflowGroup.visible = showFlow;
    if (showFlow) {
      const speedMul = p.fansActive ? 1.45 : p.hafActive ? 0.95 : p.ventOpen ? 0.68 : 0.34;
      for (let i = 0; i < STREAM_COUNT; i++) {
        if (i < 44) {
          // Longitudinal cooling-pad (+Z) to rear exhaust fan (-Z) thermal corridor
          const lane = i % 4;
          const phase = ((simTime * 0.42 * speedMul + i / 44) % 1 + 1) % 1;
          const x = corridorX[lane] + Math.sin(phase * Math.PI * 3 + lane) * 0.18;
          const z = zSpanHalf - phase * zSpanHalf * 2;
          const y = 0.88 + Math.sin(phase * Math.PI) * 0.62 + (lane % 2) * 0.24;
          _dummy.position.set(x, y, z);
          _dummy.rotation.set(0, Math.PI, 0); // Pointing toward -Z exhaust fans
          const s = 0.78 + Math.sin(phase * Math.PI) * 0.52;
          _dummy.scale.set(s, s, s * (p.fansActive ? 1.42 : 1.0));
          _dummy.updateMatrix();
          airflowArrows.setMatrixAt(i, _dummy.matrix);
          // Cool cerulean near pad -> emerald mid-canopy -> warm amber near exhaust
          if (phase < 0.5) {
            _col.lerpColors(_coolCol, _midCol, phase * 2);
          } else {
            _col.lerpColors(_midCol, _warmCol, (phase - 0.5) * 2);
          }
          airflowArrows.setColorAt(i, _col);
        } else if (i < 60) {
          // Overhead HAF horizontal stirring vortex loops
          const idx = i - 44;
          const ang = simTime * (p.hafActive ? 2.1 : 0.55) + (idx / 16) * Math.PI * 2;
          const radX = polyW * 0.46;
          const radZ = polyD * 0.58;
          const x = Math.cos(ang) * radX;
          const z = Math.sin(ang) * radZ;
          const y = polyH + 0.16 + Math.sin(ang * 2) * 0.1;
          _dummy.position.set(x, y, z);
          _vB.set(-Math.sin(ang) * radX, 0, Math.cos(ang) * radZ).normalize();
          _dummy.rotation.set(0, Math.atan2(_vB.x, _vB.z), 0);
          const s = p.hafActive ? 1.02 : 0.38;
          _dummy.scale.setScalar(s);
          _dummy.updateMatrix();
          airflowArrows.setMatrixAt(i, _dummy.matrix);
          airflowArrows.setColorAt(i, _midCol);
        } else {
          // Buoyant hot air rising out of ridge roof vent
          const idx = i - 60;
          const phase = ((simTime * (p.ventOpen ? 0.72 : 0.18) + idx / 12) % 1 + 1) % 1;
          const x = Math.sin(idx * 2.1) * 0.72;
          const z = -polyD * 0.74 + (idx / 12) * polyD * 1.48;
          const y = polyH + 0.65 + phase * (p.ventOpen ? 1.35 : 0.25);
          _dummy.position.set(x, y, z);
          _dummy.rotation.set(-Math.PI / 2, 0, 0); // Pointing straight up
          const s = p.ventOpen ? 0.92 * Math.sin(phase * Math.PI) : 0.001;
          _dummy.scale.setScalar(Math.max(0.001, s));
          _dummy.updateMatrix();
          airflowArrows.setMatrixAt(i, _dummy.matrix);
          airflowArrows.setColorAt(i, _warmCol);
        }
      }
      airflowArrows.instanceMatrix.needsUpdate = true;
      if (airflowArrows.instanceColor) airflowArrows.instanceColor.needsUpdate = true;
    }

    // Volumetric Fogger Mist & CO2 Enrichment Shimmer
    const showMist = p.showPolyhouse && (p.foggerActive || p.co2DosingActive);
    mistGroup.visible = showMist;
    if (showMist) {
      if (p.foggerActive) {
        mistMat.color.setHex(0xe0f2fe);
        mistMat.opacity = 0.26;
      } else {
        mistMat.color.setHex(0xd8b4fe);
        mistMat.opacity = 0.13;
      }
      for (let i = 0; i < mistPuffs.length; i++) {
        const mp = mistPuffs[i];
        mp.mesh.position.set(
          mp.bx + Math.sin(elapsed * 0.55 + mp.phase) * 0.28,
          mp.by + Math.cos(elapsed * 0.42 + mp.phase) * 0.12,
          mp.bz + Math.sin(elapsed * 0.38 + mp.phase * 1.3) * 0.24,
        );
        const sc = 0.85 + Math.sin(elapsed * 0.7 + mp.phase) * 0.18;
        mp.mesh.scale.setScalar(sc);
      }
    }

    // 5. 3D Yellow IPM Sticky Traps & Biocontrol Mites
    trapsGroup.visible = p.showPolyhouse && p.showStickyTraps;
    if (trapsGroup.visible) {
      const catchRounded = Math.round(p.stickyTrapCatchCount);
      if (Math.abs(catchRounded - lastTrapCount) >= 2) {
        lastTrapCount = catchRounded;
        stickyCanvas.draw(catchRounded);
      }
      const swayAmp = p.fansActive ? 0.1 : p.hafActive ? 0.06 : 0.025;
      for (let i = 0; i < trapMeshes.length; i++) {
        trapMeshes[i].rotation.x = Math.sin(elapsed * 2.1 + i * 1.2) * swayAmp;
        trapMeshes[i].rotation.y = Math.cos(elapsed * 1.1 + i * 0.9) * 0.18;
      }

      bioInst.visible = p.predatoryMitesActive;
      if (p.predatoryMitesActive) {
        for (let i = 0; i < 28; i++) {
          const bx = bedXs[i % bedXs.length];
          const t = elapsed * 0.8 + i * 0.61;
          const x = bx + Math.sin(t * 1.4) * 0.24;
          const y = 0.52 + ((i % 5) * 0.14) + Math.sin(t * 2.2) * 0.06;
          const z = -polyD * 0.75 + ((i / 28) * polyD * 1.5) + Math.cos(t) * 0.16;
          _dummy.position.set(x, y, z);
          _dummy.scale.setScalar(0.8 + Math.sin(t * 3) * 0.3);
          _dummy.updateMatrix();
          bioInst.setMatrixAt(i, _dummy.matrix);
        }
        bioInst.instanceMatrix.needsUpdate = true;
      }
    }
  };

  return { group, update };
}
