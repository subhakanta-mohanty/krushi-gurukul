import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { computeExternalPhotosynthesis } from '../simulation/externalPhotosynthesis';
import { PhysicsSnapshot, SimulationState } from '../types/classroom';

export type MicroscopeSpecimenId = 'stomata' | 'chloroplast' | 'root-hair';

interface Microscope3DModalProps {
  open: boolean;
  initialSpecimen?: MicroscopeSpecimenId;
  simState: SimulationState;
  physics: PhysicsSnapshot;
  onClose: () => void;
}

const SPECIMENS: Array<{
  id: MicroscopeSpecimenId;
  label: string;
  magnification: string;
  subtitle: string;
}> = [
  {
    id: 'stomata',
    label: 'Leaf Stomata',
    magnification: '400× Optical',
    subtitle: 'Guard cell turgor, CO₂ entry, O₂ evolution & H₂O vapor',
  },
  {
    id: 'chloroplast',
    label: 'Chloroplast Thylakoid',
    magnification: '2,500× Ultrastructure',
    subtitle: 'Photon excitation, thylakoid grana stacks, ATP/NADPH & starch',
  },
  {
    id: 'root-hair',
    label: 'Root Hair & Soil Pore',
    magnification: '200× Rhizosphere',
    subtitle: 'Capillary water films, NO₃⁻ / Ca²⁺ ion uptake & pore O₂',
  },
];

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function Microscope3DModal({
  open,
  initialSpecimen = 'stomata',
  simState,
  physics,
  onClose,
}: Microscope3DModalProps) {
  const [specimen, setSpecimen] = useState<MicroscopeSpecimenId>(initialSpecimen);
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setSpecimen(initialSpecimen);
    }
  }, [open, initialSpecimen]);

  const extPhoto = useMemo(
    () => computeExternalPhotosynthesis(physics, simState),
    [physics, simState],
  );

  // Store live metrics in ref so the Three.js loop reads fresh physics without rebuilding WebGL
  const liveRef = useRef({
    specimen,
    isDay: extPhoto.isDay,
    stomataPct: extPhoto.stomatalAperturePct,
    photoActivity: extPhoto.chlorophyllActivity,
    starchPct: extPhoto.starchReservePct,
    parUmol: extPhoto.outdoorParUmol,
    loamVwc: physics.loamVwc,
    ecDsM: physics.ecDsM,
    rootO2Pct: physics.rootOxygenPct,
    etMmHr: physics.etMmHr,
  });

  liveRef.current = {
    specimen,
    isDay: extPhoto.isDay,
    stomataPct: extPhoto.stomatalAperturePct,
    photoActivity: extPhoto.chlorophyllActivity,
    starchPct: extPhoto.starchReservePct,
    parUmol: extPhoto.outdoorParUmol,
    loamVwc: physics.loamVwc,
    ecDsM: physics.ecDsM,
    rootO2Pct: physics.rootOxygenPct,
    etMmHr: physics.etMmHr,
  };

  useEffect(() => {
    if (!open || !mountRef.current) return;
    const container = mountRef.current;
    const isSoftwareGl = detectSoftwareWebGL();
    const disposables: Array<{ dispose: () => void }> = [];

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(Math.max(container.clientWidth, 320), Math.max(container.clientHeight, 260));
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x091210);
    scene.fog = new THREE.FogExp2(0x091210, 0.045);

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(container.clientWidth, 320) / Math.max(container.clientHeight, 260),
      0.1,
      60,
    );
    camera.position.set(0.4, 3.2, 5.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.2;
    controls.maxDistance = 10.5;
    controls.target.set(0, 0.1, 0);

    // Microscopy illumination rig (transmitted condenser under-light + oblique darkfield rim)
    const hemi = new THREE.HemisphereLight(0xd1fae5, 0x0f172a, 0.85);
    const keyLight = new THREE.DirectionalLight(0xfef9c3, 1.85);
    keyLight.position.set(4, 7, 4);
    const rimLight = new THREE.PointLight(0x38bdf8, 1.6, 16);
    rimLight.position.set(-4, 2.5, -3);
    const underLight = new THREE.PointLight(0x34d399, 1.1, 14);
    underLight.position.set(0, -3.5, 0);
    scene.add(hemi, keyLight, rimLight, underLight);

    const _dummy = new THREE.Object3D();

    // =========================================================================
    // SPECIMEN 1: 3D LEAF STOMATA & GUARD CELLS (400x)
    // =========================================================================
    const stomataGroup = new THREE.Group();
    // Epidermal pavement base disc
    const baseGeo = new THREE.CylinderGeometry(3.4, 3.5, 0.28, 32);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x163827,
      roughness: 0.72,
      metalness: 0.05,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.35;
    stomataGroup.add(baseMesh);

    // Surrounding translucent epidermal cells
    const epiGeo = new THREE.CylinderGeometry(0.68, 0.72, 0.34, 6);
    const epiMat = new THREE.MeshPhysicalMaterial({
      color: 0x1f593b,
      roughness: 0.38,
      clearcoat: 0.45,
      transparent: true,
      opacity: 0.85,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const cell = new THREE.Mesh(epiGeo, epiMat);
      cell.position.set(Math.cos(a) * 2.25, -0.05, Math.sin(a) * 2.15);
      cell.rotation.y = a;
      stomataGroup.add(cell);
    }

    // Two sculpted kidney-shaped Guard Cells (left & right arcs)
    const guardCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.12, -1.32),
      new THREE.Vector3(-0.72, 0.16, -0.68),
      new THREE.Vector3(-0.82, 0.18, 0),
      new THREE.Vector3(-0.72, 0.16, 0.68),
      new THREE.Vector3(0, 0.12, 1.32),
    ]);
    const guardCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.12, -1.32),
      new THREE.Vector3(0.72, 0.16, -0.68),
      new THREE.Vector3(0.82, 0.18, 0),
      new THREE.Vector3(0.72, 0.16, 0.68),
      new THREE.Vector3(0, 0.12, 1.32),
    ]);
    const guardGeoL = new THREE.TubeGeometry(guardCurveL, 28, 0.36, 14, false);
    const guardGeoR = new THREE.TubeGeometry(guardCurveR, 28, 0.36, 14, false);
    const guardMat = new THREE.MeshPhysicalMaterial({
      color: 0x34d399,
      emissive: 0x065f46,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      clearcoat: 0.65,
    });
    const guardL = new THREE.Mesh(guardGeoL, guardMat);
    const guardR = new THREE.Mesh(guardGeoR, guardMat);
    stomataGroup.add(guardL, guardR);

    // Chloroplast organelles embedded inside each guard cell
    const gcDotGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const gcDotMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.65,
      roughness: 0.32,
    });
    for (let k = 0; k < 5; k++) {
      const t = 0.2 + (k / 4) * 0.6;
      const ptL = guardCurveL.getPoint(t);
      const ptR = guardCurveR.getPoint(t);
      const dL = new THREE.Mesh(gcDotGeo, gcDotMat);
      dL.position.copy(ptL).add(new THREE.Vector3(0, 0.26, 0));
      const dR = new THREE.Mesh(gcDotGeo, gcDotMat);
      dR.position.copy(ptR).add(new THREE.Vector3(0, 0.26, 0));
      guardL.add(dL);
      guardR.add(dR);
    }

    // Stomatal Gas Particles (CO2 violet/amber, O2 cyan, H2O vapor blue)
    const molGeo = new THREE.SphereGeometry(0.085, 10, 10);
    const co2Mat = new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.9 });
    const o2Mat = new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.9 });
    const h2oMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
    const co2Inst = new THREE.InstancedMesh(molGeo, co2Mat, 22);
    const o2Inst = new THREE.InstancedMesh(molGeo, o2Mat, 22);
    const h2oInst = new THREE.InstancedMesh(molGeo, h2oMat, 18);
    co2Inst.frustumCulled = false;
    o2Inst.frustumCulled = false;
    h2oInst.frustumCulled = false;
    stomataGroup.add(co2Inst, o2Inst, h2oInst);
    scene.add(stomataGroup);

    // =========================================================================
    // SPECIMEN 2: 3D CHLOROPLAST THYLAKOID GRANA (2,500x)
    // =========================================================================
    const chloroGroup = new THREE.Group();
    const shellGeo = new THREE.SphereGeometry(2.35, 32, 24, 0, Math.PI * 2, Math.PI * 0.28, Math.PI * 0.72);
    shellGeo.scale(1.25, 0.68, 0.88);
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0x10b981,
      roughness: 0.2,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const chloroShell = new THREE.Mesh(shellGeo, shellMat);
    chloroGroup.add(chloroShell);

    // 5 Thylakoid Grana Stacks (stacked flat discs)
    const discGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.11, 18);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const granaCoords: Array<[number, number, number]> = [
      [-1.35, -0.35, -0.35],
      [-0.45, -0.42, 0.45],
      [0.45, -0.32, -0.4],
      [1.3, -0.38, 0.35],
      [0.0, -0.45, 0.05],
    ];
    for (let g = 0; g < granaCoords.length; g++) {
      const [gx, gy, gz] = granaCoords[g];
      for (let d = 0; d < 6; d++) {
        const disc = new THREE.Mesh(discGeo, discMat);
        disc.position.set(gx, gy + d * 0.15, gz);
        chloroGroup.add(disc);
      }
    }

    // Stroma Lamellae bridges linking grana
    const lamGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.75, 8);
    lamGeo.rotateZ(Math.PI / 2);
    const lamMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 });
    const lam1 = new THREE.Mesh(lamGeo, lamMat);
    lam1.position.set(0, -0.05, 0.02);
    const lam2 = new THREE.Mesh(lamGeo, lamMat);
    lam2.position.set(0, 0.25, -0.08);
    chloroGroup.add(lam1, lam2);

    // Chloroplast Starch Granules (scale dynamically with starchReservePct)
    const starchGeo = new THREE.SphereGeometry(0.32, 16, 16);
    starchGeo.scale(1.3, 0.85, 1.0);
    const starchMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xca8a04,
      emissiveIntensity: 0.32,
      roughness: 0.48,
    });
    const starch1 = new THREE.Mesh(starchGeo, starchMat);
    starch1.position.set(-0.95, 0.35, 0.65);
    const starch2 = new THREE.Mesh(starchGeo, starchMat);
    starch2.position.set(0.95, 0.3, -0.58);
    chloroGroup.add(starch1, starch2);

    // Photon quanta (gold) + ATP/NADPH energy spheres (bright cyan-lime)
    const photonMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const atpMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
    const photonInst = new THREE.InstancedMesh(molGeo, photonMat, 24);
    const atpInst = new THREE.InstancedMesh(molGeo, atpMat, 24);
    photonInst.frustumCulled = false;
    atpInst.frustumCulled = false;
    chloroGroup.add(photonInst, atpInst);
    chloroGroup.visible = false;
    scene.add(chloroGroup);

    // =========================================================================
    // SPECIMEN 3: 3D ROOT HAIR & SOIL PORE-SPACE (200x)
    // =========================================================================
    const rootGroup = new THREE.Group();
    // Main root epidermis cortex cylinder on left
    const rootBodyGeo = new THREE.CylinderGeometry(0.82, 0.86, 4.4, 22);
    const rootBodyMat = new THREE.MeshStandardMaterial({
      color: 0xd6b588,
      roughness: 0.68,
      metalness: 0.02,
    });
    const rootBody = new THREE.Mesh(rootBodyGeo, rootBodyMat);
    rootBody.position.set(-1.95, 0, 0);
    rootGroup.add(rootBody);

    // 5 Translucent tubular Root Hairs reaching into the rhizosphere soil pores
    const hairMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5e6c8,
      roughness: 0.25,
      clearcoat: 0.5,
      transparent: true,
      opacity: 0.82,
    });
    const hairGeos: THREE.BufferGeometry[] = [];
    for (let h = 0; h < 5; h++) {
      const hy = -1.35 + h * 0.68;
      const hz = (h % 2 === 0 ? 1 : -1) * 0.35;
      const c = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.25, hy, hz * 0.4),
        new THREE.Vector3(-0.1, hy + 0.14, hz),
        new THREE.Vector3(1.15, hy - 0.08, hz * 0.5),
        new THREE.Vector3(2.05, hy + 0.06, hz * 1.1),
      ]);
      const hg = new THREE.TubeGeometry(c, 18, 0.095, 10, false);
      hairGeos.push(hg);
      rootGroup.add(new THREE.Mesh(hg, hairMat));
    }

    // Mineral soil particles + translucent cerulean capillary water films
    const grainGeo = new THREE.DodecahedronGeometry(0.46, 1);
    const grainMat = new THREE.MeshStandardMaterial({
      color: 0x7c5838,
      roughness: 0.9,
      metalness: 0.04,
    });
    const filmGeo = new THREE.SphereGeometry(0.56, 16, 16);
    const filmMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.12,
      transmission: 0.2,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const filmMeshes: THREE.Mesh[] = [];
    const grainCoords: Array<[number, number, number, number]> = [
      [0.45, 1.1, -0.7, 0.95],
      [1.45, 0.5, 0.85, 1.1],
      [0.65, -0.6, 0.95, 0.88],
      [1.75, -1.05, -0.55, 1.02],
      [0.15, 0.25, -1.05, 0.78],
      [2.25, 1.15, 0.1, 0.92],
      [1.2, -0.1, -0.15, 0.82],
    ];
    for (const [gx, gy, gz, sc] of grainCoords) {
      const grain = new THREE.Mesh(grainGeo, grainMat);
      grain.position.set(gx, gy, gz);
      grain.scale.setScalar(sc);
      const film = new THREE.Mesh(filmGeo, filmMat);
      film.position.set(gx, gy, gz);
      film.scale.setScalar(sc);
      rootGroup.add(grain, film);
      filmMeshes.push(film);
    }

    // Absorbed H2O & NO3- ion spheres streaming into root hairs
    const ionWaterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ionNitrateMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const ionWaterInst = new THREE.InstancedMesh(molGeo, ionWaterMat, 26);
    const ionNitrateInst = new THREE.InstancedMesh(molGeo, ionNitrateMat, 18);
    ionWaterInst.frustumCulled = false;
    ionNitrateInst.frustumCulled = false;
    rootGroup.add(ionWaterInst, ionNitrateInst);
    rootGroup.visible = false;
    scene.add(rootGroup);

    disposables.push(
      baseGeo, baseMat, epiGeo, epiMat, guardGeoL, guardGeoR, guardMat, gcDotGeo, gcDotMat,
      molGeo, co2Mat, o2Mat, h2oMat, shellGeo, shellMat, discGeo, discMat, lamGeo, lamMat,
      starchGeo, starchMat, photonMat, atpMat, rootBodyGeo, rootBodyMat, hairMat, ...hairGeos,
      grainGeo, grainMat, filmGeo, filmMat, ionWaterMat, ionNitrateMat,
    );

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 320);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    let lastFramedSpecimen: MicroscopeSpecimenId | null = null;

    const animate = () => {
      const elapsed = clock.getElapsedTime();
      const s = liveRef.current;

      if (s.specimen !== lastFramedSpecimen) {
        lastFramedSpecimen = s.specimen;
        if (s.specimen === 'stomata') {
          camera.position.set(0.4, 3.2, 5.4);
          controls.target.set(0, 0.1, 0);
        } else if (s.specimen === 'chloroplast') {
          camera.position.set(0.5, 2.35, 5.6);
          controls.target.set(0, 0.05, 0);
        } else {
          camera.position.set(0.3, 1.45, 6.2);
          controls.target.set(0.15, 0.0, 0);
        }
        controls.update();
      }

      stomataGroup.visible = s.specimen === 'stomata';
      chloroGroup.visible = s.specimen === 'chloroplast';
      rootGroup.visible = s.specimen === 'root-hair';

      if (stomataGroup.visible) {
        const aperture = THREE.MathUtils.clamp(s.stomataPct / 100, 0.05, 1.0);
        // Physically bow guard cells apart as turgor increases
        guardL.position.x = -0.06 - aperture * 0.34;
        guardR.position.x = 0.06 + aperture * 0.34;
        guardMat.emissiveIntensity = s.isDay ? 0.35 + aperture * 0.55 : 0.14;
        co2Mat.color.setHex(s.isDay ? 0xc084fc : 0xf59e0b);

        for (let i = 0; i < 22; i++) {
          const phase = (elapsed * (s.isDay ? 0.45 : 0.28) + i / 22) % 1;
          const ang = i * 1.9 + elapsed * 1.2;
          const rad = (0.08 + aperture * 0.26) * (s.isDay ? 1 - phase * 0.65 : 0.35 + phase * 0.85);
          const y = s.isDay ? 2.1 - phase * 2.5 : -0.4 + phase * 2.4;
          _dummy.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad * 1.3);
          _dummy.scale.setScalar(0.75 + Math.sin(phase * Math.PI) * 0.4);
          _dummy.updateMatrix();
          co2Inst.setMatrixAt(i, _dummy.matrix);
        }
        co2Inst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 22; i++) {
          const phase = (elapsed * 0.52 + i / 22) % 1;
          const ang = i * 2.3 - elapsed;
          const rad = 0.06 + aperture * 0.35 * phase;
          _dummy.position.set(Math.cos(ang) * rad, -0.35 + phase * 2.55, Math.sin(ang) * rad * 1.4);
          _dummy.scale.setScalar(s.isDay ? 0.85 * Math.sin(phase * Math.PI) : 0.001);
          _dummy.updateMatrix();
          o2Inst.setMatrixAt(i, _dummy.matrix);
        }
        o2Inst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 18; i++) {
          const phase = (elapsed * (0.28 + s.etMmHr * 0.25) + i / 18) % 1;
          const x = Math.sin(i * 3.1 + elapsed) * (0.15 + phase * 0.55);
          const z = Math.cos(i * 2.7) * (0.35 + phase * 0.45);
          _dummy.position.set(x, -0.1 + phase * 2.3, z);
          _dummy.scale.setScalar(aperture * 0.9 * Math.sin(phase * Math.PI));
          _dummy.updateMatrix();
          h2oInst.setMatrixAt(i, _dummy.matrix);
        }
        h2oInst.instanceMatrix.needsUpdate = true;
      }

      if (chloroGroup.visible) {
        const act = THREE.MathUtils.clamp(s.photoActivity, 0.04, 1.0);
        discMat.emissiveIntensity = s.isDay ? 0.3 + act * 0.95 : 0.1;
        const starchScale = 0.45 + (s.starchPct / 100) * 0.85;
        starch1.scale.setScalar(starchScale);
        starch2.scale.setScalar(starchScale * 0.92);

        for (let i = 0; i < 24; i++) {
          const phase = (elapsed * 0.85 + i / 24) % 1;
          const g = granaCoords[i % granaCoords.length];
          _dummy.position.set(
            g[0] + (1 - phase) * 0.9,
            2.3 - phase * 2.45,
            g[2] + Math.sin(i * 1.7) * 0.25,
          );
          _dummy.scale.setScalar(s.isDay ? 0.85 * Math.sin(phase * Math.PI) : 0.001);
          _dummy.updateMatrix();
          photonInst.setMatrixAt(i, _dummy.matrix);
        }
        photonInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 24; i++) {
          const phase = (elapsed * (0.35 + act * 0.55) + i / 24) % 1;
          const ang = i * 1.4 + elapsed * 1.1;
          const r = 0.4 + phase * 1.55;
          _dummy.position.set(Math.cos(ang) * r, -0.15 + phase * 1.1, Math.sin(ang) * r * 0.65);
          _dummy.scale.setScalar(s.isDay ? 0.72 * Math.sin(phase * Math.PI) : 0.25);
          _dummy.updateMatrix();
          atpInst.setMatrixAt(i, _dummy.matrix);
        }
        atpInst.instanceMatrix.needsUpdate = true;
      }

      if (rootGroup.visible) {
        const wetFrac = THREE.MathUtils.clamp((s.loamVwc - 10) / 30, 0.12, 1.0);
        const osmoticThrottle = THREE.MathUtils.clamp(1.25 - s.ecDsM * 0.22, 0.25, 1.0);
        const uptakeSpeed = 0.22 + wetFrac * osmoticThrottle * 0.78;
        filmMat.opacity = 0.1 + wetFrac * 0.42;
        for (let i = 0; i < filmMeshes.length; i++) {
          const baseSc = grainCoords[i][3];
          filmMeshes[i].scale.setScalar(baseSc * (0.94 + wetFrac * 0.26));
        }

        for (let i = 0; i < 26; i++) {
          const phase = (elapsed * uptakeSpeed + i / 26) % 1;
          const hy = -1.35 + (i % 5) * 0.68;
          const x = 2.1 - phase * 3.35;
          const y = hy + Math.sin(phase * Math.PI * 2 + i) * 0.16;
          const z = Math.cos(i * 2.1) * 0.55 * (1 - phase * 0.7);
          _dummy.position.set(x, y, z);
          _dummy.scale.setScalar(0.75 * Math.sin(phase * Math.PI));
          _dummy.updateMatrix();
          ionWaterInst.setMatrixAt(i, _dummy.matrix);
        }
        ionWaterInst.instanceMatrix.needsUpdate = true;

        for (let i = 0; i < 18; i++) {
          const phase = (elapsed * uptakeSpeed * 0.78 + i / 18) % 1;
          const hy = -1.2 + (i % 5) * 0.62;
          const x = 2.0 - phase * 3.2;
          const y = hy + Math.cos(phase * Math.PI * 2 + i) * 0.2;
          const z = Math.sin(i * 2.4) * 0.62 * (1 - phase * 0.65);
          _dummy.position.set(x, y, z);
          _dummy.scale.setScalar(0.68 * Math.sin(phase * Math.PI));
          _dummy.updateMatrix();
          ionNitrateInst.setMatrixAt(i, _dummy.matrix);
        }
        ionNitrateInst.instanceMatrix.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeSpec = SPECIMENS.find((s) => s.id === specimen) ?? SPECIMENS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive 3D Cellular Microscope"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-light-primary" aria-hidden="true">
              biotech
            </span>
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                3D Cellular Microscope — {activeSpec.label} ({activeSpec.magnification})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {activeSpec.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn ui-btn-surface px-2.5 py-1 text-label-sm"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              close
            </span>
            <span>Close</span>
          </button>
        </header>

        {/* Specimen Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-light-outline-variant bg-light-surface-container-lowest">
          <div className="ui-segment inline-flex flex-wrap items-center gap-1" role="tablist" aria-label="Microscope specimen">
            {SPECIMENS.map((sp) => (
              <button
                key={sp.id}
                type="button"
                role="tab"
                aria-selected={specimen === sp.id}
                onClick={() => setSpecimen(sp.id)}
                className={`ui-btn px-3 py-1 text-label-sm ${
                  specimen === sp.id ? 'ui-btn-primary' : 'ui-btn-ghost'
                }`}
              >
                {sp.label} · {sp.magnification.split(' ')[0]}
              </button>
            ))}
          </div>
          <span className="font-mono text-[11px] text-light-on-surface-variant">
            Drag to orbit 3D cellular model · Scroll to zoom
          </span>
        </div>

        {/* 3D Viewport + Live Optical Telemetry Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-[380px] overflow-y-auto">
          <div ref={mountRef} className="lg:col-span-8 min-h-[340px] lg:min-h-[440px] bg-[#091210] relative" />

          <aside className="lg:col-span-4 p-4 border-t lg:border-t-0 lg:border-l border-light-outline-variant bg-light-surface-container-lowest flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-3">
              <div className="font-mono text-[10.5px] uppercase text-light-primary">
                Live Synced Cellular Telemetry
              </div>

              {specimen === 'stomata' && (
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Stomatal Pore</dt>
                    <dd className="text-light-primary text-[15px] font-semibold">
                      {Math.round(extPhoto.stomatalAperturePct)}% Open
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Net CO₂ Flux</dt>
                    <dd className={`text-[15px] font-semibold ${extPhoto.netCo2UptakeUmol >= 0 ? 'text-violet-300' : 'text-amber-300'}`}>
                      {extPhoto.netCo2UptakeUmol >= 0 ? '+' : ''}
                      {extPhoto.netCo2UptakeUmol.toFixed(1)} µmol
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">O₂ Evolution</dt>
                    <dd className="text-light-primary text-[14px] font-semibold">
                      {extPhoto.o2ReleaseMmolHr.toFixed(1)} mmol/h
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Ambient VPD</dt>
                    <dd className="text-sky-300 text-[14px] font-semibold">
                      {extPhoto.ambientVpdKpa.toFixed(2)} kPa
                    </dd>
                  </div>
                </dl>
              )}

              {specimen === 'chloroplast' && (
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Incident PAR</dt>
                    <dd className="text-amber-300 text-[15px] font-semibold">
                      {extPhoto.outdoorParUmol} µmol
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Electron Flow J</dt>
                    <dd className="text-light-primary text-[15px] font-semibold">
                      {extPhoto.electronTransportJ} µmol
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">ATP / NADPH</dt>
                    <dd className="text-sky-300 text-[14px] font-semibold">
                      {Math.round(extPhoto.atpNadphFlux)}% Flux
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Starch Granules</dt>
                    <dd className="text-yellow-300 text-[14px] font-semibold">
                      {Math.round(extPhoto.starchReservePct)}% Reserve
                    </dd>
                  </div>
                </dl>
              )}

              {specimen === 'root-hair' && (
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Capillary Moisture</dt>
                    <dd className="text-sky-300 text-[15px] font-semibold">
                      {physics.loamVwc}% VWC
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Matric Tension</dt>
                    <dd className="text-light-on-surface text-[15px] font-semibold">
                      {physics.matricKpa} kPa
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Solution EC</dt>
                    <dd className={physics.ecDsM > 3 ? 'text-accent text-[14px] font-semibold' : 'text-light-primary text-[14px] font-semibold'}>
                      {physics.ecDsM} dS/m
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80">
                    <dt className="text-light-on-surface-variant text-[10px]">Rhizosphere O₂</dt>
                    <dd className={physics.rootOxygenPct < 55 ? 'text-accent text-[14px] font-semibold' : 'text-light-primary text-[14px] font-semibold'}>
                      {physics.rootOxygenPct}%
                    </dd>
                  </div>
                </dl>
              )}

              {/* Live Color Legend */}
              <div className="p-2.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant/80 flex flex-col gap-1.5 font-mono text-[10.5px]">
                <span className="text-light-on-surface-variant uppercase text-[10px]">Particle Key</span>
                {specimen === 'stomata' && (
                  <>
                    <span className="text-violet-300">● Violet / Amber: CO₂ {extPhoto.isDay ? '(Inward Fixation)' : '(Night Respiration Out)'}</span>
                    <span className="text-light-primary">● Cyan-Emerald: O₂ Evolution (Day)</span>
                    <span className="text-sky-300">● Cerulean: H₂O Transpiration Vapor</span>
                  </>
                )}
                {specimen === 'chloroplast' && (
                  <>
                    <span className="text-yellow-300">● Gold: Incident PAR Photons (400–700 nm)</span>
                    <span className="text-light-primary">● Cyan-Emerald: ATP &amp; NADPH Energy Carriers</span>
                    <span className="text-amber-200">● Pale Gold Spheres: Chloroplast Starch Storage</span>
                  </>
                )}
                {specimen === 'root-hair' && (
                  <>
                    <span className="text-sky-300">● Blue Halos &amp; Dots: Capillary H₂O Film &amp; Uptake</span>
                    <span className="text-light-primary">● Emerald Ions: Dissolved NO₃⁻ &amp; Ca²⁺ Nutrients</span>
                    <span className="text-amber-300">● Tan Polyhedra: Mineral Soil Aggregates</span>
                  </>
                )}
              </div>
            </div>

            <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed border-t border-light-outline-variant pt-2.5">
              {specimen === 'stomata'
                ? extPhoto.isDay
                  ? 'Guard cells absorb K⁺ and water, bowing outward to widen the stomatal pore for daytime CO₂ diffusion into mesophyll chloroplasts.'
                  : 'In darkness, guard cells lose turgor and close the pore to conserve water while mitochondria continue dark respiration.'
                : specimen === 'chloroplast'
                  ? extPhoto.isDay
                    ? 'Stacked thylakoid grana capture sunlight to split water and export ATP/NADPH into the stroma, accumulating starch granules through the afternoon.'
                    : 'With PAR at zero, thylakoid electron flow pauses and stored starch granules hydrolyze into sucrose for nocturnal Phloem export.'
                  : 'Root hairs multiply absorptive surface area across soil pore capillary films. High EC salinity (> 3.0 dS/m) or dry matric tension slows osmotic water flow.'}
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
