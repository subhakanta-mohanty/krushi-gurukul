import * as THREE from 'three';

/**
 * Advanced Polyhouse, Biosecurity, Crop-Trellis & Soil-Cutaway Micro-Detail Rig (Upgrades #1–#8):
 *  #1: Biosecurity Footbath Ripples, Boot-Scrubbing Rail & Wall Sanitizer Dispenser
 *  #2: Overhead High-Pressure Fogger Misting Booms with Brass Nozzles & Cooling Plumes
 *  #3: Aspirated Microclimate Radiation Shield, Blinking Telemetry LED & PVC Conduit/E-Stop Box
 *  #4: Side-Vent 50-Mesh Insect Curtains, Anti-Billow Tension Straps & Roll-Up Hand-Crank Gears
 *  #5: Mulch-Film U-Staples, Stem Collar Slits & Live Subsurface Wetting-Front Plume Bulbs
 *  #6: Commercial Bumblebee Pollination Hive & Animated Daytime Foraging Bees
 *  #7: Overhead Trellis Twine Bobbin Reels (48x) & Bed-End Pruned-Leaf Waste Bins
 *  #8: Mycorrhizal Root-Hair Filaments & Perforated Subsurface Tile-Drain Pipe with Leachate Drops
 */

export interface PolyhouseAdvancedMicroParams {
  polyW: number;
  polyD: number;
  polyH: number;
  slabW: number;
  slabD: number;
  bedXs: readonly number[];
  plantZs: readonly number[];
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}

export interface PolyhouseAdvancedMicroRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    ctx: {
      isDay: boolean;
      tempC: number;
      vpdKpa: number;
      irrigating: boolean;
      drainageMmHr: number;
      foggerActive: boolean;
      fanPower: number;
      isPlaying: boolean;
      isOpenField: boolean;
      modelId?: 'polyhouse-drip' | 'strawberry-cocopeat' | 'hydroponic-nft' | 'open-furrow';
      actorPos?: THREE.Vector3 | null;
    },
  ) => void;
}

const _dummy = new THREE.Object3D();

function createInsectMeshTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(226, 238, 240, 0.16)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.58)';
  ctx.lineWidth = 1.25;
  for (let i = 0; i < 128; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 3);
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createHiveLabelTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 38);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('NATUPOL · BOMBUS', 22, 26);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('BIO-POLLINATION HIVE', 22, 72);
  ctx.fillStyle = '#475569';
  ctx.font = '14px sans-serif';
  ctx.fillText('Tomato Blossom Buzz-Set', 22, 98);
  // Flight hole graphic
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(128, 132, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

function createEStopTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 128, 160);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 152);
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('E-STOP', 64, 30);
  ctx.fillText('IRRIGATION', 64, 142);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

export function buildPolyhouseAdvancedMicro(
  params: PolyhouseAdvancedMicroParams,
): PolyhouseAdvancedMicroRig {
  const { polyW, polyD, polyH, slabD, bedXs, plantZs, anisotropy, disposables } = params;
  const group = new THREE.Group();
  const enclosureOnly = new THREE.Group();
  group.add(enclosureOnly);

  // Shared PBR materials
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.32,
    metalness: 0.85,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    metalness: 0.65,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44d,
    roughness: 0.28,
    metalness: 0.88,
  });
  const whitePlasticMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.42,
    metalness: 0.04,
  });
  const tealPlasticMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    roughness: 0.48,
    metalness: 0.06,
  });
  const redButtonMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.25,
    roughness: 0.3,
    metalness: 0.1,
  });

  // =========================================================================
  // #1: BIOSECURITY FOOTBATH RIPPLES, BOOT-SCRUB RAIL & SANITIZER DISPENSER
  // =========================================================================
  const footbathGroup = new THREE.Group();
  const fbZ = polyD - 0.42;
  const trayOuterGeo = new THREE.BoxGeometry(1.16, 0.055, 0.56);
  const trayLiquidGeo = new THREE.PlaneGeometry(1.06, 0.46);
  trayLiquidGeo.rotateX(-Math.PI / 2);
  const trayLiquidMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.25,
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.45,
    transparent: true,
    opacity: 0.88,
  });
  const trayRimMesh = new THREE.Mesh(trayOuterGeo, darkMetalMat);
  trayRimMesh.position.set(0, 0.028, fbZ);
  trayRimMesh.receiveShadow = true;
  const trayLiqMesh = new THREE.Mesh(trayLiquidGeo, trayLiquidMat);
  trayLiqMesh.position.set(0, 0.058, fbZ);
  footbathGroup.add(trayRimMesh, trayLiqMesh);

  // Stainless boot-scrubbing brush rail beside the tray
  const brushRailGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.52, 8);
  const brushBlockGeo = new THREE.BoxGeometry(0.14, 0.055, 0.28);
  const brushBristleMat = new THREE.MeshStandardMaterial({
    color: 0x14b8a6,
    roughness: 0.92,
    metalness: 0.02,
  });
  const brushPost = new THREE.Mesh(brushRailGeo, steelMat);
  brushPost.position.set(-0.64, 0.28, fbZ);
  const brushBlock = new THREE.Mesh(brushBlockGeo, brushBristleMat);
  brushBlock.position.set(-0.56, 0.032, fbZ);
  footbathGroup.add(brushPost, brushBlock);

  // Wall-mounted hand sanitizer dispenser right inside front biosecurity door jamb
  const dispBodyGeo = new THREE.BoxGeometry(0.12, 0.24, 0.09);
  const dispNozzleGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.045, 7);
  const dispBody = new THREE.Mesh(dispBodyGeo, whitePlasticMat);
  dispBody.position.set(0.86, 1.18, polyD - 0.14);
  const dispNoz = new THREE.Mesh(dispNozzleGeo, tealPlasticMat);
  dispNoz.position.set(0.86, 1.04, polyD - 0.14);
  footbathGroup.add(dispBody, dispNoz);

  // Animated concentric splash ripple rings when actor steps into footbath
  const fbRippleGeo = new THREE.RingGeometry(0.04, 0.072, 20);
  fbRippleGeo.rotateX(-Math.PI / 2);
  const fbRippleMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fbRipples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(fbRippleGeo, fbRippleMat);
    r.position.set((i - 1) * 0.18, 0.062, fbZ);
    r.visible = false;
    footbathGroup.add(r);
    fbRipples.push(r);
  }
  enclosureOnly.add(footbathGroup);

  // =========================================================================
  // #2: OVERHEAD HIGH-PRESSURE FOGGER BOOMS & COOLING MIST PLUMES
  // =========================================================================
  const foggerY = polyH + 0.56;
  const foggerPipeGeo = new THREE.CylinderGeometry(0.015, 0.015, polyD * 1.82, 8);
  foggerPipeGeo.rotateX(Math.PI / 2);
  const nozzleGeo = new THREE.CylinderGeometry(0.01, 0.014, 0.055, 7);
  const foggerXs = [-2.55, 2.55];
  const foggerZs = [-2.7, -1.35, 0.0, 1.35, 2.7];

  for (const fx of foggerXs) {
    const pipe = new THREE.Mesh(foggerPipeGeo, steelMat);
    pipe.position.set(fx, foggerY, 0);
    enclosureOnly.add(pipe);
  }
  const nozzleCount = foggerXs.length * foggerZs.length;
  const nozzleMesh = new THREE.InstancedMesh(nozzleGeo, brassMat, nozzleCount);
  let nIdx = 0;
  const nozzleCoords: Array<[number, number]> = [];
  for (const fx of foggerXs) {
    for (const fz of foggerZs) {
      _dummy.position.set(fx, foggerY - 0.032, fz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      nozzleMesh.setMatrixAt(nIdx++, _dummy.matrix);
      nozzleCoords.push([fx, fz]);
    }
  }
  nozzleMesh.instanceMatrix.needsUpdate = true;
  enclosureOnly.add(nozzleMesh);

  // Silky GLSL Volumetric Vapour Cones drifting smoothly downward from active brass fogger nozzles
  const fogPuffGeo = new THREE.ConeGeometry(0.46, 1.38, 14, 1, true);
  fogPuffGeo.translate(0, -0.69, 0);
  const fogPuffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 },
      uColor: { value: new THREE.Color(0xdcf5f7) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;

      float vHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = vHash(i);
        float b = vHash(i + vec2(1.0, 0.0));
        float c = vHash(i + vec2(0.0, 1.0));
        float d = vHash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float vFbm(vec2 p) {
        float v = 0.0;
        v += 0.55 * vNoise(p);
        v += 0.30 * vNoise(p * 2.1 + vec2(1.7, -2.3));
        v += 0.15 * vNoise(p * 4.3 - vec2(3.1, 1.4));
        return v;
      }

      void main() {
        // vUv.y = 1 near brass nozzle apex, 0 at bottom dispersion skirt
        float topFade = smoothstep(1.0, 0.78, vUv.y);
        float botFade = smoothstep(0.0, 0.45, vUv.y);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float edgeSoft = pow(abs(dot(normalize(vNormalW), viewDir)), 1.35);

        vec2 flowUv = vec2(vUv.x * 4.0 + sin(vUv.y * 3.0 - uTime * 0.6) * 0.25, vUv.y * 3.2 + uTime * 0.75);
        float wisp = smoothstep(0.28, 0.86, vFbm(flowUv));
        float alpha = topFade * botFade * edgeSoft * (0.28 + wisp * 0.72) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const fogPuffCount = nozzleCoords.length;
  const fogPuffMesh = new THREE.InstancedMesh(fogPuffGeo, fogPuffMat, fogPuffCount);
  fogPuffMesh.frustumCulled = false;
  fogPuffMesh.renderOrder = 6;
  enclosureOnly.add(fogPuffMesh);

  // =========================================================================
  // #3: ASPIRATED MICROCLIMATE SENSOR SHIELD, CONDUITS & E-STOP BOX
  // =========================================================================
  const sensorGroup = new THREE.Group();
  const sensorX = 0.42;
  const sensorY = 1.56;
  const sensorZ = -0.35;
  // Suspension rod from overhead truss
  const suspRodGeo = new THREE.CylinderGeometry(0.008, 0.008, polyH + 0.5 - sensorY, 6);
  const suspRod = new THREE.Mesh(suspRodGeo, darkMetalMat);
  suspRod.position.set(sensorX, (polyH + 0.5 + sensorY) * 0.5, sensorZ);
  sensorGroup.add(suspRod);

  // Multi-plate white louvered radiation shield (Stevenson aspirated housing)
  const louverPlateGeo = new THREE.CylinderGeometry(0.088, 0.095, 0.016, 14);
  for (let p = 0; p < 6; p++) {
    const plate = new THREE.Mesh(louverPlateGeo, whitePlasticMat);
    plate.position.set(sensorX, sensorY - 0.09 + p * 0.032, sensorZ);
    sensorGroup.add(plate);
  }
  const sensorLedGeo = new THREE.SphereGeometry(0.013, 8, 6);
  const sensorLedMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const sensorLed = new THREE.Mesh(sensorLedGeo, sensorLedMat);
  sensorLed.position.set(sensorX, sensorY - 0.115, sensorZ + 0.04);
  sensorGroup.add(sensorLed);

  // Neat PVC wiring conduit along front gable jamb + Yellow/Red E-Stop panel
  const conduitVertGeo = new THREE.CylinderGeometry(0.013, 0.013, polyH - 0.18, 7);
  const conduitVert = new THREE.Mesh(conduitVertGeo, darkMetalMat);
  conduitVert.position.set(-0.92, (polyH - 0.18) * 0.5 + 0.12, polyD - 0.11);
  const eStopTex = createEStopTexture(anisotropy, disposables);
  const eStopBoxGeo = new THREE.BoxGeometry(0.18, 0.24, 0.08);
  const eStopFaceMat = new THREE.MeshStandardMaterial({ map: eStopTex, roughness: 0.45 });
  const eStopBox = new THREE.Mesh(eStopBoxGeo, [
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    darkMetalMat,
    eStopFaceMat,
    eStopFaceMat,
  ]);
  eStopBox.position.set(-0.92, 1.28, polyD - 0.14);
  const eStopBtnGeo = new THREE.CylinderGeometry(0.034, 0.03, 0.032, 12);
  eStopBtnGeo.rotateX(Math.PI / 2);
  const eStopBtn = new THREE.Mesh(eStopBtnGeo, redButtonMat);
  eStopBtn.position.set(-0.92, 1.29, polyD - 0.19);
  sensorGroup.add(conduitVert, eStopBox, eStopBtn);
  enclosureOnly.add(sensorGroup);

  // =========================================================================
  // #4: SIDE-VENT 50-MESH INSECT CURTAINS & ROLL-UP HAND-CRANK GEARS
  // =========================================================================
  const meshTex = createInsectMeshTexture(anisotropy, disposables);
  const curtainMat = new THREE.MeshStandardMaterial({
    map: meshTex,
    transparent: true,
    opacity: 0.72,
    roughness: 0.7,
    metalness: 0.04,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const curtainFullH = 1.22;
  const curtainTopY = 1.78;
  const curtainGeo = new THREE.PlaneGeometry(polyD * 1.92, curtainFullH);
  curtainGeo.translate(0, -curtainFullH * 0.5, 0); // Pivot cleanly at top edge so scale.y rolls bottom up/down!

  const rollTubeGeo = new THREE.CylinderGeometry(0.028, 0.028, polyD * 1.94, 10);
  rollTubeGeo.rotateX(Math.PI / 2);
  const strapGeo = new THREE.BoxGeometry(0.012, curtainFullH + 0.06, 0.028);
  const crankGearGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.055, 12);
  crankGearGeo.rotateX(Math.PI / 2);
  const crankArmGeo = new THREE.BoxGeometry(0.022, 0.24, 0.022);
  const crankHandleGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8);
  crankHandleGeo.rotateX(Math.PI / 2);

  const sideCurtains: Array<{
    curtain: THREE.Mesh;
    rollTube: THREE.Mesh;
    crankPivot: THREE.Group;
  }> = [];

  for (const side of [-1, 1]) {
    const sx = side * (polyW - 0.045);
    const curtain = new THREE.Mesh(curtainGeo, curtainMat);
    curtain.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    curtain.position.set(sx, curtainTopY, 0);

    const rollTube = new THREE.Mesh(rollTubeGeo, steelMat);
    rollTube.position.set(sx, curtainTopY - curtainFullH, 0);

    // Vertical anti-billow black tension straps every ~1.6m
    for (let z = -3.2; z <= 3.21; z += 1.6) {
      const strap = new THREE.Mesh(strapGeo, darkMetalMat);
      strap.position.set(sx - side * 0.015, curtainTopY - curtainFullH * 0.5, z);
      enclosureOnly.add(strap);
    }

    // Manual roll-up gearbox + crank handle at front end of the side wall
    const gear = new THREE.Mesh(crankGearGeo, brassMat);
    gear.position.set(sx + side * 0.05, curtainTopY - 0.85, polyD - 0.06);
    const crankPivot = new THREE.Group();
    crankPivot.position.set(sx + side * 0.05, curtainTopY - 0.85, polyD + 0.01);
    const arm = new THREE.Mesh(crankArmGeo, darkMetalMat);
    arm.position.y = -0.1;
    const handle = new THREE.Mesh(crankHandleGeo, redButtonMat);
    handle.position.set(0, -0.21, 0.05);
    crankPivot.add(arm, handle);

    enclosureOnly.add(curtain, rollTube, gear, crankPivot);
    sideCurtains.push({ curtain, rollTube, crankPivot });
  }

  // =========================================================================
  // #5: MULCH-FILM U-STAPLES, STEM COLLAR SLITS & UNDERGROUND WETTING FRONTS
  // =========================================================================
  // 5A. Galvanized U-Staples pinning mulch film along all 6 beds (6 beds × 12 staples = 72)
  const stapleGeo = new THREE.TorusGeometry(0.022, 0.004, 5, 8, Math.PI);
  const stapleCount = bedXs.length * 12;
  const stapleMesh = new THREE.InstancedMesh(stapleGeo, steelMat, stapleCount);
  let stIdx = 0;
  for (const bx of bedXs) {
    for (let i = 0; i < 6; i++) {
      const sz = -3.1 + i * 1.24;
      for (const edge of [-0.295, 0.295]) {
        _dummy.position.set(bx + edge, 0.168, sz);
        _dummy.rotation.set(0, Math.PI / 2, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        stapleMesh.setMatrixAt(stIdx++, _dummy.matrix);
      }
    }
  }
  stapleMesh.instanceMatrix.needsUpdate = true;
  group.add(stapleMesh);

  // 5B. Dark circular mulch planting collar slits around all 48 tomato stems
  const collarGeo = new THREE.RingGeometry(0.026, 0.068, 12);
  collarGeo.rotateX(-Math.PI / 2);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x1c140e,
    roughness: 0.96,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const collarCount = bedXs.length * plantZs.length;
  const collarMesh = new THREE.InstancedMesh(collarGeo, collarMat, collarCount);
  let colIdx = 0;
  for (const bx of bedXs) {
    for (const pz of plantZs) {
      _dummy.position.set(bx, 0.184, pz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      collarMesh.setMatrixAt(colIdx++, _dummy.matrix);
    }
  }
  collarMesh.instanceMatrix.needsUpdate = true;
  group.add(collarMesh);

  // 5C. Translucent Subsurface Wetting-Front Water Plume Bulbs on Front Soil Cutaway Face
  const wetBulbGeo = new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  const wetBulbMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const wetBulbs: THREE.Mesh[] = [];
  for (const bx of bedXs) {
    const bulb = new THREE.Mesh(wetBulbGeo, wetBulbMat);
    bulb.position.set(bx, -0.02, slabD * 0.5 + 0.012);
    bulb.scale.set(1.0, 1.35, 0.12);
    group.add(bulb);
    wetBulbs.push(bulb);
  }

  // =========================================================================
  // #6: COMMERCIAL BUMBLEBEE POLLINATION HIVE & ANIMATED FORAGING BEES
  // =========================================================================
  const hiveGroup = new THREE.Group();
  const hiveX = 0.55;
  const hiveZ = -3.48;
  const standLegGeo = new THREE.CylinderGeometry(0.014, 0.016, 0.68, 7);
  for (const [lx, lz] of [
    [-0.14, -0.11],
    [0.14, -0.11],
    [-0.14, 0.11],
    [0.14, 0.11],
  ]) {
    const leg = new THREE.Mesh(standLegGeo, steelMat);
    leg.position.set(hiveX + lx, 0.34, hiveZ + lz);
    hiveGroup.add(leg);
  }
  const hiveTex = createHiveLabelTexture(anisotropy, disposables);
  const hiveBoxGeo = new THREE.BoxGeometry(0.34, 0.24, 0.28);
  const hiveLabelMat = new THREE.MeshStandardMaterial({ map: hiveTex, roughness: 0.72 });
  const hiveBox = new THREE.Mesh(hiveBoxGeo, [
    whitePlasticMat,
    whitePlasticMat,
    whitePlasticMat,
    whitePlasticMat,
    hiveLabelMat,
    whitePlasticMat,
  ]);
  hiveBox.position.set(hiveX, 0.79, hiveZ);
  hiveBox.castShadow = true;
  // Shaded protective mini sun-cap over the bee box
  const hiveShadeGeo = new THREE.BoxGeometry(0.42, 0.025, 0.36);
  const hiveShade = new THREE.Mesh(hiveShadeGeo, tealPlasticMat);
  hiveShade.position.set(hiveX, 0.93, hiveZ);
  hiveGroup.add(hiveBox, hiveShade);
  group.add(hiveGroup);

  // 8 animated bumblebees with fluttering wings foraging across tomato flowers
  const beeBodyGeo = new THREE.SphereGeometry(0.016, 7, 6);
  beeBodyGeo.scale(0.85, 0.85, 1.45);
  const beeBodyMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.55,
    metalness: 0.05,
  });
  const beeStripeGeo = new THREE.CylinderGeometry(0.0145, 0.0145, 0.012, 7);
  beeStripeGeo.rotateX(Math.PI / 2);
  const beeStripeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
  const beeWingGeo = new THREE.PlaneGeometry(0.026, 0.013);
  const beeWingMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const bees: Array<{
    grp: THREE.Group;
    wL: THREE.Mesh;
    wR: THREE.Mesh;
    bedX: number;
    baseZ: number;
    phase: number;
    speed: number;
  }> = [];
  for (let i = 0; i < 8; i++) {
    const bGrp = new THREE.Group();
    const body = new THREE.Mesh(beeBodyGeo, beeBodyMat);
    const stripe = new THREE.Mesh(beeStripeGeo, beeStripeMat);
    const wL = new THREE.Mesh(beeWingGeo, beeWingMat);
    wL.position.set(-0.014, 0.011, 0);
    const wR = new THREE.Mesh(beeWingGeo, beeWingMat);
    wR.position.set(0.014, 0.011, 0);
    bGrp.add(body, stripe, wL, wR);
    group.add(bGrp);
    bees.push({
      grp: bGrp,
      wL,
      wR,
      bedX: bedXs[i % bedXs.length],
      baseZ: plantZs[(i * 2) % plantZs.length],
      phase: i * 1.15,
      speed: 1.35 + (i % 3) * 0.35,
    });
  }

  // =========================================================================
  // #7: OVERHEAD TRELLIS TWINE BOBBINS (48x) & BED-END PRUNED-LEAF BINS
  // =========================================================================
  const bobbinGeo = new THREE.BoxGeometry(0.048, 0.068, 0.022);
  const bobbinCount = bedXs.length * plantZs.length;
  const bobbinMesh = new THREE.InstancedMesh(bobbinGeo, whitePlasticMat, bobbinCount);
  let bobIdx = 0;
  for (const bx of bedXs) {
    for (const pz of plantZs) {
      _dummy.position.set(bx, polyH - 0.035, pz);
      _dummy.rotation.set(0, 0.25, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      bobbinMesh.setMatrixAt(bobIdx++, _dummy.matrix);
    }
  }
  bobbinMesh.instanceMatrix.needsUpdate = true;
  enclosureOnly.add(bobbinMesh);

  // 3 compact green pruning waste bins tucked neatly at front/rear bed ends with clipped leaves
  const binGeo = new THREE.BoxGeometry(0.32, 0.24, 0.22);
  const binMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72, metalness: 0.04 });
  const leafClipGeo = new THREE.DodecahedronGeometry(0.055, 0);
  const leafClipMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 });
  const binCoords: Array<[number, number]> = [
    [-2.55, 3.68],
    [2.55, 3.68],
    [-1.15, -3.68],
  ];
  for (const [bx, bz] of binCoords) {
    const bin = new THREE.Mesh(binGeo, binMat);
    bin.position.set(bx, 0.12, bz);
    bin.castShadow = true;
    group.add(bin);
    for (let k = 0; k < 4; k++) {
      const clip = new THREE.Mesh(leafClipGeo, leafClipMat);
      clip.position.set(bx + (k - 1.5) * 0.06, 0.245 + (k % 2) * 0.02, bz + ((k % 2) - 0.5) * 0.05);
      clip.scale.set(1.2, 0.45, 0.9);
      group.add(clip);
    }
  }

  // =========================================================================
  // #8: MYCORRHIZAL ROOT FILAMENTS & SUBSURFACE PERFORATED DRAIN PIPE
  // =========================================================================
  // 8A. Fine branching luminous ivory mycorrhizal fungal filaments along front cutaway root-zone
  const mycoGeo = new THREE.BufferGeometry();
  const mycoVerts: number[] = [];
  const frontCutZ = slabD * 0.5 + 0.014;
  let seed = 91827;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (const bx of bedXs) {
    for (let s = 0; s < 14; s++) {
      const x0 = bx + (rnd() - 0.5) * 0.55;
      const y0 = -0.18 - rnd() * 0.34;
      const ang = -Math.PI * 0.5 + (rnd() - 0.5) * 1.45;
      const len = 0.09 + rnd() * 0.16;
      const x1 = x0 + Math.cos(ang) * len;
      const y1 = y0 + Math.sin(ang) * len;
      mycoVerts.push(x0, y0, frontCutZ, x1, y1, frontCutZ);
      // Secondary fork filament
      const ang2 = ang + (rnd() > 0.5 ? 0.55 : -0.55);
      const len2 = len * 0.6;
      mycoVerts.push(x1, y1, frontCutZ, x1 + Math.cos(ang2) * len2, y1 + Math.sin(ang2) * len2, frontCutZ);
    }
  }
  mycoGeo.setAttribute('position', new THREE.Float32BufferAttribute(mycoVerts, 3));
  const mycoMat = new THREE.LineBasicMaterial({
    color: 0xfef9c3,
    transparent: true,
    opacity: 0.68,
  });
  const mycoLines = new THREE.LineSegments(mycoGeo, mycoMat);
  group.add(mycoLines);

  // 8B. Corrugated Black Perforated Tile-Drain Pipe embedded along lower gravel horizon + outfall leachate drops
  const drainPipeGeo = new THREE.CylinderGeometry(0.062, 0.062, polyW * 1.72, 12);
  drainPipeGeo.rotateZ(Math.PI / 2);
  const drainPipeMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.78,
    metalness: 0.12,
  });
  const drainPipe = new THREE.Mesh(drainPipeGeo, drainPipeMat);
  drainPipe.position.set(0, -1.04, frontCutZ + 0.015);
  group.add(drainPipe);

  // Corrugation ribs along tile drain pipe
  const ribGeo = new THREE.TorusGeometry(0.065, 0.008, 6, 12);
  ribGeo.rotateY(Math.PI / 2);
  const ribCount = 34;
  const ribMesh = new THREE.InstancedMesh(ribGeo, drainPipeMat, ribCount);
  for (let i = 0; i < ribCount; i++) {
    const rx = THREE.MathUtils.lerp(-polyW * 0.84, polyW * 0.84, i / (ribCount - 1));
    _dummy.position.set(rx, -1.04, frontCutZ + 0.015);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    ribMesh.setMatrixAt(i, _dummy.matrix);
  }
  ribMesh.instanceMatrix.needsUpdate = true;
  group.add(ribMesh);

  // Animated clear leachate drops trickling from right outfall end when drainage > 0
  const dropGeo = new THREE.SphereGeometry(0.018, 7, 6);
  const dropMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.8,
  });
  const leachateDrops: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const drop = new THREE.Mesh(dropGeo, dropMat);
    drop.visible = false;
    group.add(drop);
    leachateDrops.push(drop);
  }

  disposables.push(
    steelMat,
    darkMetalMat,
    brassMat,
    whitePlasticMat,
    tealPlasticMat,
    redButtonMat,
    trayOuterGeo,
    trayLiquidGeo,
    trayLiquidMat,
    brushRailGeo,
    brushBlockGeo,
    brushBristleMat,
    dispBodyGeo,
    dispNozzleGeo,
    fbRippleGeo,
    fbRippleMat,
    foggerPipeGeo,
    nozzleGeo,
    fogPuffGeo,
    fogPuffMat,
    suspRodGeo,
    louverPlateGeo,
    sensorLedGeo,
    sensorLedMat,
    conduitVertGeo,
    eStopBoxGeo,
    eStopFaceMat,
    eStopBtnGeo,
    curtainMat,
    curtainGeo,
    rollTubeGeo,
    strapGeo,
    crankGearGeo,
    crankArmGeo,
    crankHandleGeo,
    stapleGeo,
    collarGeo,
    collarMat,
    wetBulbGeo,
    wetBulbMat,
    standLegGeo,
    hiveBoxGeo,
    hiveLabelMat,
    hiveShadeGeo,
    beeBodyGeo,
    beeBodyMat,
    beeStripeGeo,
    beeStripeMat,
    beeWingGeo,
    beeWingMat,
    bobbinGeo,
    binGeo,
    binMat,
    leafClipGeo,
    leafClipMat,
    mycoGeo,
    mycoMat,
    drainPipeGeo,
    drainPipeMat,
    ribGeo,
    dropGeo,
    dropMat,
  );

  let animClock = 0;
  let footbathRippleTimer = 0;
  let curtainOpenFrac = 0.25;
  let wetPlumeScale = 0.55;

  const update: PolyhouseAdvancedMicroRig['update'] = (delta, elapsed, ctx) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    if (ctx.isPlaying) animClock += dt;
    const t = animClock;

    enclosureOnly.visible = !ctx.isOpenField;

    const modelId = ctx.modelId ?? 'polyhouse-drip';
    const isStrawberry = modelId === 'strawberry-cocopeat';
    const isNft = modelId === 'hydroponic-nft';
    const isSoilless = isStrawberry || isNft;

    // Hide all soil-bed & subsurface cutaway elements when growing soilless (Strawberry Coir / NFT Lettuce)
    stapleMesh.visible = !isSoilless;
    collarMesh.visible = !isSoilless;
    mycoLines.visible = !isSoilless;
    drainPipe.visible = !isSoilless;
    ribMesh.visible = !isSoilless;
    bobbinMesh.visible = !ctx.isOpenField && modelId === 'polyhouse-drip';
    hiveGroup.visible = !ctx.isOpenField && !isNft;

    // 1. Footbath splash ripples when Ramesh / user crosses biosecurity threshold
    if (ctx.actorPos && !ctx.isOpenField) {
      const dFb = Math.hypot(ctx.actorPos.x, ctx.actorPos.z - fbZ);
      if (dFb < 0.72) {
        footbathRippleTimer = Math.max(footbathRippleTimer, 1.35);
      }
    }
    if (footbathRippleTimer > 0) {
      footbathRippleTimer = Math.max(0, footbathRippleTimer - dt);
      const fade = Math.min(1, footbathRippleTimer / 1.35);
      fbRippleMat.opacity = fade * 0.72;
      for (let i = 0; i < fbRipples.length; i++) {
        const r = fbRipples[i];
        r.visible = true;
        const cyc = (elapsed * 1.9 + i * 0.33) % 1;
        const sc = 0.7 + cyc * 3.2;
        r.scale.set(sc, sc, 1);
      }
    } else {
      for (let i = 0; i < fbRipples.length; i++) fbRipples[i].visible = false;
    }

    // 2. Overhead High-Pressure Silky Shader Fogger Plumes (strictly when foggers are active)
    const showMist = !ctx.isOpenField && ctx.foggerActive;
    fogPuffMesh.visible = showMist;
    if (showMist) {
      fogPuffMat.uniforms.uTime.value = t;
      fogPuffMat.uniforms.uOpacity.value = 0.22;
      for (let n = 0; n < nozzleCoords.length; n++) {
        const [nx, nz] = nozzleCoords[n];
        const swayX = Math.sin(t * 0.75 + n * 1.1) * 0.05;
        const swayZ = Math.cos(t * 0.62 + n * 1.7) * 0.05;
        _dummy.position.set(nx, foggerY - 0.045, nz);
        _dummy.rotation.set(swayZ, t * 0.14 + n * 0.8, swayX);
        const pulse = 0.92 + Math.sin(t * 1.4 + n * 0.9) * 0.1;
        _dummy.scale.set(pulse, 1.0, pulse);
        _dummy.updateMatrix();
        fogPuffMesh.setMatrixAt(n, _dummy.matrix);
      }
      fogPuffMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Aspirated Microclimate Sensor Blinking Telemetry LED
    const ledBlink = Math.sin(elapsed * 4.5) > 0.3;
    sensorLedMat.color.setHex(ledBlink ? 0x34d399 : 0x065f46);

    // 4. Side-Vent Insect Curtain Roll-Up & Hand-Crank Rotation
    const targetOpen = THREE.MathUtils.clamp(
      ctx.fanPower * 0.62 + Math.max(0, (ctx.tempC - 24) / 14) * 0.32,
      0.12,
      0.82,
    );
    curtainOpenFrac = THREE.MathUtils.damp(curtainOpenFrac, targetOpen, 2.5, dt);
    const closedFrac = 1 - curtainOpenFrac;
    for (let i = 0; i < sideCurtains.length; i++) {
      const sc = sideCurtains[i];
      sc.curtain.scale.y = closedFrac;
      sc.rollTube.position.y = curtainTopY - curtainFullH * closedFrac;
      sc.crankPivot.rotation.z = curtainOpenFrac * Math.PI * 4.0;
    }

    // 5. Subsurface Wetting-Front Plume Expansion during Active Drip Irrigation (soil models only)
    const targetWet = ctx.irrigating ? 1.0 : 0.46;
    wetPlumeScale = THREE.MathUtils.damp(wetPlumeScale, targetWet, 1.8, dt);
    wetBulbMat.opacity = ctx.irrigating ? 0.24 + Math.sin(elapsed * 3.2) * 0.05 : 0.1;
    for (let i = 0; i < wetBulbs.length; i++) {
      wetBulbs[i].visible = !isSoilless;
      if (!isSoilless) {
        wetBulbs[i].scale.set(0.85 + wetPlumeScale * 0.45, 0.9 + wetPlumeScale * 0.72, 0.14);
      }
    }

    // 6. Daytime Foraging Bumblebees buzzing between flower clusters (Tomato & Strawberry blossoms only)
    const beesActive = ctx.isDay && !isNft;
    const beeBaseY = isStrawberry ? 1.14 : 0.88;
    for (let i = 0; i < bees.length; i++) {
      const b = bees[i];
      b.grp.visible = beesActive;
      if (!beesActive) continue;
      const a = t * b.speed + b.phase;
      const nextA = a + 0.08;
      const x = b.bedX + Math.sin(a * 1.4) * 0.38;
      const z = b.baseZ + Math.cos(a * 0.9) * 0.58;
      const y = beeBaseY + Math.sin(a * 2.6 + b.phase) * 0.16;
      const nx = b.bedX + Math.sin(nextA * 1.4) * 0.38;
      const nz = b.baseZ + Math.cos(nextA * 0.9) * 0.58;
      b.grp.position.set(x, y, z);
      b.grp.rotation.y = Math.atan2(nx - x, nz - z);
      const buzz = Math.sin(elapsed * 65 + i * 2) * 0.72;
      b.wL.rotation.z = buzz;
      b.wR.rotation.z = -buzz;
    }

    // 8. Subsurface Tile-Drain Outfall Leachate Drops (soil models only)
    const draining = !isSoilless && (ctx.drainageMmHr > 0.08 || ctx.irrigating);
    const outfallX = polyW * 0.86 + 0.06;
    for (let i = 0; i < leachateDrops.length; i++) {
      const d = leachateDrops[i];
      d.visible = draining;
      if (!draining) continue;
      const p = (t * 1.65 + i * 0.25) % 1;
      d.position.set(outfallX + p * 0.06, -1.06 - p * p * 0.22, frontCutZ + 0.015);
      const sc = 1.0 - p * 0.35;
      d.scale.setScalar(sc);
    }
  };

  return { group, update };
}
