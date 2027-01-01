import * as THREE from 'three';

/**
 * Scientifically Complete Polyhouse Hydraulic Pipe Network & Live Electrical Motor Control System:
 *
 * 1. HYDRAULIC CHAIN (exact micro-irrigation engineering sequence):
 *    Retention Pond Submersible Transfer Pump (M2, 0.35 kW) + Foot Strainer
 *      -> 50mm Intake Supply Pipe + Swing Check Valve -> Top of Rainwater Cistern (with internal Float Switch)
 *      -> Cistern Booster Pump (M1, 0.24 kW) -> Non-Return Valve & Isolation Ball Valve
 *      -> Dual Hydrocyclone / Disc Screen Filter Head Unit (with Inlet/Outlet Pressure Gauges)
 *      -> Pressurized 63mm Main Supply Pipe along right wall + Rear-Door Overhead Pipe Bridge
 *      -> High-Point Air-Release Valve (ARV) at bridge peak
 *      -> Inline Digital Flowmeter + Main Solenoid Zone Control Valve + Venturi Fertigation Bypass (Tank A/B)
 *      -> 6-Bed Sub-Main Header -> 6 Drip Laterals -> 6 Front End-Line Flush Valves
 *
 * 2. ELECTRICAL MOTOR CONTROL CENTER (MCC) & LIVE CURRENT CONDUITS:
 *    Solar PV Inverter + Utility Grid Backup Meter -> Weatherproof MCC Motor Starter Panel
 *    with live Canvas LCD (Active Source, 230V AC, Amps, Solar kW vs Load kW, live M1-M4 & L1 Contactor LEDs),
 *    physical 3D MCB toggle breakers, and armored conduits carrying animated glowing current pulses
 *    strictly along whichever motor circuits are switched ON!
 */

export interface HydraulicAndElectricalParams {
  polyW: number;
  polyD: number;
  polyH: number;
  bedXs: readonly number[];
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}

export interface HydraulicAndElectricalRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    ctx: {
      isPlaying: boolean;
      isOpenField: boolean;
      irrigationActive: boolean;
      transferPumpActive: boolean;
      boosterInterlockTripped: boolean;
      fansActive: boolean;
      foggerActive: boolean;
      growLightActive: boolean;
      cisternLevelPct: number;
      solarKw: number;
      powerDrawKw: number;
    },
  ) => void;
}

const _tmpV = new THREE.Vector3();

function createFlowStripeTexture(
  hexColor: string,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x += 32) {
    const g = ctx.createLinearGradient(x, 0, x + 24, 0);
    g.addColorStop(0, 'rgba(56, 189, 248, 0.15)');
    g.addColorStop(0.5, hexColor);
    g.addColorStop(1, 'rgba(56, 189, 248, 0.15)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 24, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  disposables.push(tex);
  return tex;
}

export function buildHydraulicAndElectricalSystem(
  params: HydraulicAndElectricalParams,
): HydraulicAndElectricalRig {
  const { polyW, polyD, polyH, bedXs, anisotropy, disposables } = params;
  const group = new THREE.Group();
  const polyOnlyGroup = new THREE.Group();
  group.add(polyOnlyGroup);

  const cisternX = polyW + 0.86; // 6.01
  const cisternZ = 1.05;

  // Shared PBR Materials
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.86,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.48,
    metalness: 0.68,
  });
  const pvcPipeMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.44,
    metalness: 0.18,
  });
  const clearJacketMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.1,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44d,
    roughness: 0.26,
    metalness: 0.88,
  });
  const redValveMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.35,
    metalness: 0.22,
  });
  const tealFilterMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.42,
    metalness: 0.16,
  });
  const conduitGreyMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.56,
    metalness: 0.42,
  });
  const orangeCableMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.45,
    metalness: 0.12,
  });
  const panelCabinetMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.38,
    metalness: 0.35,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.4,
    metalness: 0.06,
  });

  // =========================================================================
  // 1. POND SUBMERSIBLE TRANSFER MOTOR (M2) + FLOAT SWITCH + INTAKE SUPPLY PIPE
  // =========================================================================
  const pondMotorGroup = new THREE.Group();
  pondMotorGroup.position.set(8.65, -1.16, 6.25);

  const subMotorBodyGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.34, 14);
  const subMotorBody = new THREE.Mesh(subMotorBodyGeo, tealFilterMat);
  subMotorBody.position.y = 0.17;
  const subStrainerGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12);
  const subStrainer = new THREE.Mesh(subStrainerGeo, steelMat);
  subStrainer.position.y = 0.05;
  const subLedGeo = new THREE.SphereGeometry(0.022, 8, 6);
  const subMotorLedMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
  const subLed = new THREE.Mesh(subLedGeo, subMotorLedMat);
  subLed.position.set(0, 0.36, 0);
  pondMotorGroup.add(subMotorBody, subStrainer, subLed);
  group.add(pondMotorGroup);

  // Continuous 50mm Intake Supply Pipe: Retention Pond Motor -> Polyhouse Plinth Edge -> Top of Cistern
  const intakeCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(8.65, -0.84, 6.25),
      new THREE.Vector3(7.45, -1.16, 5.45),
      new THREE.Vector3(5.65, -1.16, 4.92),
      new THREE.Vector3(5.32, 0.04, 4.42),
      new THREE.Vector3(5.32, 0.05, 1.65),
      new THREE.Vector3(cisternX, 0.06, 1.44),
      new THREE.Vector3(cisternX, 1.04, 1.38),
      new THREE.Vector3(cisternX, 1.04, cisternZ + 0.06),
    ],
    false,
    'catmullrom',
    0.12,
  );
  const intakeJacketGeo = new THREE.TubeGeometry(intakeCurve, 56, 0.026, 8, false);
  const intakeCoreGeo = new THREE.TubeGeometry(intakeCurve, 56, 0.017, 8, false);
  const intakeFlowTex = createFlowStripeTexture('#38bdf8', anisotropy, disposables);
  intakeFlowTex.repeat.set(14, 1);
  const intakeFlowMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    map: intakeFlowTex,
    emissive: 0x0284c7,
    emissiveIntensity: 0.12,
    roughness: 0.12,
    transparent: true,
    opacity: 0.28,
  });
  const intakeCore = new THREE.Mesh(intakeCoreGeo, intakeFlowMat);
  intakeCore.renderOrder = 3;
  const intakeJacket = new THREE.Mesh(intakeJacketGeo, clearJacketMat);
  intakeJacket.renderOrder = 4;
  group.add(intakeCore, intakeJacket);

  // Brass Swing Check Valve on vertical cistern intake riser
  const checkValveGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.09, 10);
  const intakeCheckValve = new THREE.Mesh(checkValveGeo, brassMat);
  intakeCheckValve.position.set(cisternX, 0.56, 1.41);
  group.add(intakeCheckValve);

  // Animated water-slug droplets shooting up the intake pipe into the cistern when M2 Transfer Pump is ON
  const slugGeo = new THREE.SphereGeometry(0.024, 7, 6);
  const intakeSlugMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const intakeSlugs: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(slugGeo, intakeSlugMat);
    s.visible = false;
    s.renderOrder = 4;
    group.add(s);
    intakeSlugs.push(s);
  }

  // Yellow Floating Level-Control Float Switch Ball riding inside the Rainwater Cistern
  const floatBallGeo = new THREE.SphereGeometry(0.042, 10, 8);
  const floatBallMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.35,
    metalness: 0.08,
  });
  const floatBall = new THREE.Mesh(floatBallGeo, floatBallMat);
  floatBall.position.set(cisternX + 0.14, 0.72, cisternZ + 0.08);
  floatBall.renderOrder = 4;
  group.add(floatBall);

  // =========================================================================
  // 2. SCIENTIFIC PRESSURIZED MAIN LINE: BOOSTER -> FILTER HEAD UNIT -> ARV BRIDGE -> VENTURI FERTIGATION -> SUB-MAIN
  // =========================================================================
  const mainPipeCurve = new THREE.CatmullRomCurve3(
    [
      // Starts directly at exterior booster discharge entry through right wall
      new THREE.Vector3(polyW - 0.04, 0.12, 1.39),
      new THREE.Vector3(polyW - 0.18, 0.14, 1.39),
      // Runs along right interior wall into Dual Disc/Hydrocyclone Filtration Unit
      new THREE.Vector3(polyW - 0.18, 0.14, -1.05),
      new THREE.Vector3(polyW - 0.18, 0.62, -1.25),
      new THREE.Vector3(polyW - 0.18, 0.16, -1.48),
      // Continues to rear-right corner & along rear wall
      new THREE.Vector3(polyW - 0.18, 0.16, -3.86),
      new THREE.Vector3(0.76, 0.16, -3.86),
      // Overhead hydraulic pipe bridge clearing Rear Utility Service Door completely (x in [-0.68..+0.68])
      new THREE.Vector3(0.68, 1.92, -3.86),
      new THREE.Vector3(0.0, 1.95, -3.86), // High-point Air-Release Valve (ARV) apex
      new THREE.Vector3(-0.68, 1.92, -3.86),
      new THREE.Vector3(-0.76, 0.16, -3.86),
      // Runs along rear-left wall directly into Flowmeter, Solenoid Valve & Fertigation Venturi Bypass
      new THREE.Vector3(-4.48, 0.17, -3.86),
      new THREE.Vector3(-4.48, 0.17, -3.68), // Joins 6-bed Sub-Main Manifold & Tank A/B Venturi Header!
    ],
    false,
    'catmullrom',
    0.06,
  );
  const mainJacketGeo = new THREE.TubeGeometry(mainPipeCurve, 96, 0.03, 10, false);
  const mainCoreGeo = new THREE.TubeGeometry(mainPipeCurve, 96, 0.02, 8, false);
  const mainFlowTex = createFlowStripeTexture('#5eead4', anisotropy, disposables);
  mainFlowTex.repeat.set(24, 1);
  const mainFlowMat = new THREE.MeshPhysicalMaterial({
    color: 0x2dd4bf,
    map: mainFlowTex,
    emissive: 0x0d9488,
    emissiveIntensity: 0.12,
    roughness: 0.12,
    transparent: true,
    opacity: 0.3,
  });
  const mainCore = new THREE.Mesh(mainCoreGeo, mainFlowMat);
  mainCore.renderOrder = 3;
  const mainJacket = new THREE.Mesh(mainJacketGeo, clearJacketMat);
  mainJacket.renderOrder = 4;
  polyOnlyGroup.add(mainCore, mainJacket);

  // Animated pressurized water flow slugs traveling Booster -> Filter -> ARV Bridge -> Fertigation Manifold
  const mainSlugMat = new THREE.MeshBasicMaterial({ color: 0x99f6e4 });
  const mainSlugs: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Mesh(slugGeo, mainSlugMat);
    s.visible = false;
    s.renderOrder = 4;
    polyOnlyGroup.add(s);
    mainSlugs.push(s);
  }

  // 2A. Non-Return Check Valve + Main Isolation Ball Valve at Booster Entry (4.97, 0.14, 1.39)
  const mainCheck = new THREE.Mesh(checkValveGeo, brassMat);
  mainCheck.rotation.z = Math.PI / 2;
  mainCheck.position.set(polyW - 0.12, 0.13, 1.39);
  const isoHandleGeo = new THREE.BoxGeometry(0.09, 0.014, 0.018);
  const isoHandle = new THREE.Mesh(isoHandleGeo, redValveMat);
  isoHandle.position.set(polyW - 0.18, 0.2, 1.15);
  polyOnlyGroup.add(mainCheck, isoHandle);

  // 2B. Dual Hydrocyclone & Disc Screen Filtration Head Unit at (4.97, 0.14..0.78, -1.25)
  const filterGroup = new THREE.Group();
  filterGroup.position.set(polyW - 0.2, 0.0, -1.25);
  const discCanGeo = new THREE.CylinderGeometry(0.095, 0.085, 0.44, 14);
  const discCapGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.06, 14);
  const discCan1 = new THREE.Mesh(discCanGeo, darkMetalMat);
  discCan1.position.set(0, 0.42, -0.14);
  const discCap1 = new THREE.Mesh(discCapGeo, redValveMat);
  discCap1.position.set(0, 0.65, -0.14);
  const discCan2 = new THREE.Mesh(discCanGeo, darkMetalMat);
  discCan2.position.set(0, 0.42, 0.14);
  const discCap2 = new THREE.Mesh(discCapGeo, redValveMat);
  discCap2.position.set(0, 0.65, 0.14);
  // Twin Inlet/Outlet Differential Pressure Gauges atop the filter head
  const gaugeDialGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12);
  gaugeDialGeo.rotateZ(Math.PI / 2);
  const gIn = new THREE.Mesh(gaugeDialGeo, whiteMat);
  gIn.position.set(-0.08, 0.72, 0.14);
  const gOut = new THREE.Mesh(gaugeDialGeo, whiteMat);
  gOut.position.set(-0.08, 0.72, -0.14);
  filterGroup.add(discCan1, discCap1, discCan2, discCap2, gIn, gOut);
  polyOnlyGroup.add(filterGroup);

  // 2C. High-Point Air-Release Valve (ARV) perched atop the Rear-Door Pipe Bridge (0, 2.02, -3.86)
  const arvGeo = new THREE.CylinderGeometry(0.036, 0.045, 0.13, 10);
  const arvCapGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.03, 10);
  const arvBody = new THREE.Mesh(arvGeo, darkMetalMat);
  arvBody.position.set(0.0, 2.02, -3.86);
  const arvCap = new THREE.Mesh(arvCapGeo, redValveMat);
  arvCap.position.set(0.0, 2.095, -3.86);
  polyOnlyGroup.add(arvBody, arvCap);

  // 2D. Digital Inline Flowmeter + Main Solenoid Zone Control Valve + Venturi Bypass at (-4.48, 0.17, -3.76)
  const flowMeterGeo = new THREE.BoxGeometry(0.12, 0.09, 0.12);
  const flowMeter = new THREE.Mesh(flowMeterGeo, tealFilterMat);
  flowMeter.position.set(-3.95, 0.2, -3.86);
  const solCoilGeo = new THREE.BoxGeometry(0.09, 0.11, 0.09);
  const solValve = new THREE.Mesh(solCoilGeo, darkMetalMat);
  solValve.position.set(-4.48, 0.24, -3.78);
  const solLedMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const solLed = new THREE.Mesh(subLedGeo, solLedMat);
  solLed.position.set(-4.48, 0.31, -3.78);
  polyOnlyGroup.add(flowMeter, solValve, solLed);

  // 2E. 6 Front End-Line Lateral Flush Valves (one at the front end of every raised-bed drip lateral)
  const flushBodyGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.07, 8);
  flushBodyGeo.rotateX(Math.PI / 2);
  const flushKnobGeo = new THREE.BoxGeometry(0.055, 0.014, 0.016);
  for (const bx of bedXs) {
    const fb = new THREE.Mesh(flushBodyGeo, pvcPipeMat);
    fb.position.set(bx, 0.19, 3.54);
    const fk = new THREE.Mesh(flushKnobGeo, tealFilterMat);
    fk.position.set(bx, 0.22, 3.56);
    polyOnlyGroup.add(fb, fk);
  }

  // =========================================================================
  // 3. WEATHERPROOF ELECTRICAL MOTOR CONTROL CENTER (MCC) & UTILITY GRID METER
  // =========================================================================
  const mccX = polyW + 0.52; // 5.67
  const mccZ = -0.45;
  const mccGroup = new THREE.Group();
  mccGroup.position.set(mccX, 0, mccZ);

  // Galvanized twin-leg weatherproof stanchion + NEMA-4X MCC Panel Cabinet
  const stanPostGeo = new THREE.CylinderGeometry(0.024, 0.028, 1.48, 8);
  const stanL = new THREE.Mesh(stanPostGeo, steelMat);
  stanL.position.set(0, 0.74, -0.22);
  stanL.castShadow = true;
  const stanR = new THREE.Mesh(stanPostGeo, steelMat);
  stanR.position.set(0, 0.74, 0.22);
  stanR.castShadow = true;
  const cabGeo = new THREE.BoxGeometry(0.28, 0.68, 0.56);
  const cabMesh = new THREE.Mesh(cabGeo, panelCabinetMat);
  cabMesh.position.set(0, 1.15, 0);
  cabMesh.castShadow = true;
  // Sloped rain hood over electrical cabinet
  const hoodGeo = new THREE.BoxGeometry(0.36, 0.035, 0.62);
  const hoodMesh = new THREE.Mesh(hoodGeo, darkMetalMat);
  hoodMesh.position.set(0.02, 1.51, 0);
  hoodMesh.rotation.z = -0.14;
  mccGroup.add(stanL, stanR, cabMesh, hoodMesh);

  // Live Dynamic MCC Telemetry & Contactor Pilot Canvas Screen facing +X (outward toward user)
  const mccCanvas = document.createElement('canvas');
  mccCanvas.width = 320;
  mccCanvas.height = 384;
  const mCtx = mccCanvas.getContext('2d')!;
  const mccTex = new THREE.CanvasTexture(mccCanvas);
  mccTex.colorSpace = THREE.SRGBColorSpace;
  mccTex.anisotropy = anisotropy;
  let lastMccKey = '';

  const drawMccScreen = (
    solarKw: number,
    loadKw: number,
    m1Booster: boolean,
    m2Transfer: boolean,
    m3Fans: boolean,
    m4Fog: boolean,
    l1Leds: boolean,
    interlock: boolean,
  ) => {
    const key = `${Math.round(solarKw * 10)}|${Math.round(loadKw * 10)}|${m1Booster ? 1 : 0}${m2Transfer ? 1 : 0}${m3Fans ? 1 : 0}${m4Fog ? 1 : 0}${l1Leds ? 1 : 0}${interlock ? 1 : 0}`;
    if (key === lastMccKey) return;
    lastMccKey = key;

    mCtx.fillStyle = '#07131a';
    mCtx.fillRect(0, 0, 320, 384);
    mCtx.strokeStyle = '#14b8a6';
    mCtx.lineWidth = 6;
    mCtx.strokeRect(4, 4, 312, 376);

    // Header
    mCtx.fillStyle = '#5eead4';
    mCtx.font = 'bold 20px monospace';
    mCtx.fillText('MCC MOTOR STARTER PANEL', 18, 34);

    // Active Power Source Pill (Solar PV Direct vs Solar+Grid Hybrid)
    const solarDirect = solarKw >= loadKw;
    mCtx.fillStyle = solarDirect ? '#065f46' : '#78350f';
    mCtx.fillRect(18, 48, 284, 34);
    mCtx.fillStyle = solarDirect ? '#6ee7b7' : '#fde68a';
    mCtx.font = 'bold 18px monospace';
    mCtx.fillText(solarDirect ? '⚡ POWER: SOLAR PV DIRECT' : '⚡ POWER: SOLAR + GRID BUS', 26, 71);

    // Live 230V AC Current & Power Metrics
    const amps = (loadKw * 1000) / 230;
    mCtx.fillStyle = '#f8fafc';
    mCtx.font = 'bold 28px monospace';
    mCtx.fillText(`230V · ${amps.toFixed(1)} A`, 18, 122);
    mCtx.fillStyle = '#94a3b8';
    mCtx.font = 'bold 17px monospace';
    mCtx.fillText(`PV ${solarKw.toFixed(2)}kW  |  LOAD ${loadKw.toFixed(2)}kW`, 18, 150);

    // Individual Motor Contactor Rows (ON/OFF)
    const rows: Array<[string, boolean, string]> = [
      ['M1 BOOSTER PUMP', m1Booster, interlock ? 'DRY CUT' : m1Booster ? 'RUN 1.0A' : 'STANDBY'],
      ['M2 POND REFILL', m2Transfer, m2Transfer ? 'FILL 1.5A' : 'FLOAT OK'],
      ['M3 EXHAUST FANS', m3Fans, m3Fans ? 'RUN 3.3A' : 'OFF'],
      ['M4 FOGGER MOTOR', m4Fog, m4Fog ? 'RUN 1.4A' : 'OFF'],
      ['L1 GROW LED BUS', l1Leds, l1Leds ? 'ON  4.8A' : 'OFF'],
    ];

    rows.forEach(([name, on, st], idx) => {
      const y = 186 + idx * 38;
      mCtx.fillStyle = on ? 'rgba(16, 185, 129, 0.18)' : 'rgba(30, 41, 59, 0.55)';
      mCtx.fillRect(16, y - 22, 288, 30);
      mCtx.fillStyle = on ? '#34d399' : '#475569';
      mCtx.beginPath();
      mCtx.arc(30, y - 7, 7, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.fillStyle = '#e2e8f0';
      mCtx.font = 'bold 15px monospace';
      mCtx.fillText(name, 46, y - 2);
      mCtx.fillStyle = on ? '#6ee7b7' : interlock && idx === 0 ? '#fb7185' : '#64748b';
      mCtx.textAlign = 'right';
      mCtx.fillText(st, 296, y - 2);
      mCtx.textAlign = 'left';
    });

    mccTex.needsUpdate = true;
  };
  drawMccScreen(1.4, 0.5, true, false, false, false, false, false);

  const mccScreenGeo = new THREE.PlaneGeometry(0.46, 0.56);
  const mccScreenMat = new THREE.MeshBasicMaterial({ map: mccTex });
  const mccScreen = new THREE.Mesh(mccScreenGeo, mccScreenMat);
  mccScreen.rotation.y = Math.PI / 2;
  mccScreen.position.set(0.145, 1.15, 0);
  mccGroup.add(mccScreen);

  // Exterior Utility Grid Backup Feeder Meter Post right beside MCC panel (ensures 24/7 motor power!)
  const gridPost = new THREE.Mesh(stanPostGeo, darkMetalMat);
  gridPost.position.set(0, 0.58, -0.52);
  gridPost.scale.y = 0.78;
  const gridMeterGeo = new THREE.BoxGeometry(0.18, 0.24, 0.16);
  const gridMeter = new THREE.Mesh(gridMeterGeo, whiteMat);
  gridMeter.position.set(0, 1.06, -0.52);
  mccGroup.add(gridPost, gridMeter);
  group.add(mccGroup);

  // =========================================================================
  // 4. ARMORED ELECTRICAL CONDUITS & LIVE CURRENT-FLOW PULSES TO EVERY MOTOR
  // =========================================================================
  const buildElectricCircuit = (
    points: THREE.Vector3[],
    cableMat: THREE.Material,
    pulseHex: number,
    pulseCount: number,
  ) => {
    const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.1);
    const geo = new THREE.TubeGeometry(curve, 36, 0.015, 7, false);
    const mesh = new THREE.Mesh(geo, cableMat);
    group.add(mesh);
    const pMat = new THREE.MeshBasicMaterial({ color: pulseHex });
    const pulses: THREE.Mesh[] = [];
    for (let i = 0; i < pulseCount; i++) {
      const pm = new THREE.Mesh(subLedGeo, pMat);
      pm.scale.setScalar(0.95);
      pm.visible = false;
      group.add(pm);
      pulses.push(pm);
    }
    disposables.push(geo, pMat);
    return { curve, pulses };
  };

  // Circuit A: Solar PV Inverter -> MCC Starter Panel (Orange Armored DC/AC Feed)
  const circuitSolar = buildElectricCircuit(
    [
      new THREE.Vector3(polyW + 0.92, 0.56, -2.0),
      new THREE.Vector3(mccX, 0.56, -1.65),
      new THREE.Vector3(mccX, 0.98, mccZ - 0.26),
    ],
    orangeCableMat,
    0xfbbf24,
    4,
  );

  // Circuit B: Grid Backup Meter -> MCC Starter Panel (Always live when Load > Solar)
  const circuitGrid = buildElectricCircuit(
    [
      new THREE.Vector3(mccX, 1.06, mccZ - 0.44),
      new THREE.Vector3(mccX, 1.06, mccZ - 0.26),
    ],
    conduitGreyMat,
    0xfb923c,
    2,
  );

  // Circuit C: MCC Panel -> M1 Cistern Booster Pump Motor (Energized ONLY when irrigationActive)
  const circuitBooster = buildElectricCircuit(
    [
      new THREE.Vector3(mccX, 0.82, mccZ + 0.18),
      new THREE.Vector3(mccX, 0.22, mccZ + 0.22),
      new THREE.Vector3(cisternX - 0.36, 0.22, cisternZ + 0.34),
    ],
    conduitGreyMat,
    0x34d399,
    5,
  );

  // Circuit D: MCC Panel -> M2 Pond Submersible Transfer Pump (Energized ONLY when transferPumpActive)
  const circuitTransfer = buildElectricCircuit(
    [
      new THREE.Vector3(mccX, 0.82, mccZ + 0.24),
      new THREE.Vector3(5.38, 0.08, 0.15),
      new THREE.Vector3(5.38, 0.08, 4.45),
      new THREE.Vector3(5.72, -1.14, 4.95),
      new THREE.Vector3(7.52, -1.14, 5.48),
      new THREE.Vector3(8.65, -0.88, 6.25),
    ],
    conduitGreyMat,
    0x38bdf8,
    7,
  );

  // Circuit E: MCC Panel -> M3 Exhaust Fans & M4 Fogger Motor (Overhead Polyhouse Eave Bus)
  const circuitClimate = buildElectricCircuit(
    [
      new THREE.Vector3(mccX - 0.08, 1.48, mccZ),
      new THREE.Vector3(polyW + 0.06, polyH - 0.02, mccZ),
      new THREE.Vector3(polyW + 0.06, polyH - 0.02, -3.98),
      new THREE.Vector3(2.85, polyH - 0.12, -3.98),
    ],
    conduitGreyMat,
    0x5eead4,
    6,
  );

  disposables.push(
    steelMat,
    darkMetalMat,
    pvcPipeMat,
    clearJacketMat,
    brassMat,
    redValveMat,
    tealFilterMat,
    conduitGreyMat,
    orangeCableMat,
    panelCabinetMat,
    whiteMat,
    subMotorBodyGeo,
    subStrainerGeo,
    subLedGeo,
    subMotorLedMat,
    intakeJacketGeo,
    intakeCoreGeo,
    intakeFlowMat,
    checkValveGeo,
    slugGeo,
    intakeSlugMat,
    floatBallGeo,
    floatBallMat,
    mainJacketGeo,
    mainCoreGeo,
    mainFlowMat,
    mainSlugMat,
    isoHandleGeo,
    discCanGeo,
    discCapGeo,
    gaugeDialGeo,
    arvGeo,
    arvCapGeo,
    flowMeterGeo,
    solCoilGeo,
    solLedMat,
    flushBodyGeo,
    flushKnobGeo,
    stanPostGeo,
    cabGeo,
    hoodGeo,
    mccTex,
    mccScreenGeo,
    mccScreenMat,
    gridMeterGeo,
  );

  let animClock = 0;

  const animatePulses = (
    circuit: { curve: THREE.CatmullRomCurve3; pulses: THREE.Mesh[] },
    active: boolean,
    speed: number,
  ) => {
    for (let i = 0; i < circuit.pulses.length; i++) {
      const p = circuit.pulses[i];
      p.visible = active;
      if (!active) continue;
      const u = (animClock * speed + i / circuit.pulses.length) % 1;
      circuit.curve.getPoint(u, _tmpV);
      p.position.copy(_tmpV);
    }
  };

  const update: HydraulicAndElectricalRig['update'] = (delta, elapsed, ctx) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    if (ctx.isPlaying) animClock += dt;

    polyOnlyGroup.visible = !ctx.isOpenField;

    // 1. Float-switch ball smoothly rides cistern water surface
    const levelFrac = THREE.MathUtils.clamp(ctx.cisternLevelPct / 100, 0.08, 1.0);
    floatBall.position.y = 0.08 + 0.88 * levelFrac + Math.sin(elapsed * 2.6) * 0.006;

    // 2. Pond Submersible Transfer Pump (M2) & Intake Supply Pipe Flow
    const m2On = ctx.transferPumpActive;
    subMotorLedMat.color.setHex(m2On ? 0x38bdf8 : 0x475569);
    if (m2On && ctx.isPlaying) {
      pondMotorGroup.position.x = 8.65 + Math.sin(elapsed * 52) * 0.003;
      intakeFlowTex.offset.x -= dt * 1.45;
      intakeFlowMat.opacity = 0.9;
      intakeFlowMat.emissiveIntensity = 0.55;
    } else {
      pondMotorGroup.position.x = 8.65;
      intakeFlowMat.opacity = 0.24;
      intakeFlowMat.emissiveIntensity = 0.06;
    }
    for (let i = 0; i < intakeSlugs.length; i++) {
      const s = intakeSlugs[i];
      s.visible = m2On;
      if (!m2On) continue;
      const u = (animClock * 0.36 + i / intakeSlugs.length) % 1;
      intakeCurve.getPoint(u, s.position);
    }

    // 3. Pressurized Main Supply Pipe (Booster -> Filter Head -> ARV Bridge -> Fertigation Skid -> 6 Beds)
    const m1On = ctx.irrigationActive && !ctx.boosterInterlockTripped;
    solLedMat.color.setHex(m1On ? 0x34d399 : ctx.boosterInterlockTripped ? 0xef4444 : 0x475569);
    if (m1On && ctx.isPlaying) {
      mainFlowTex.offset.x -= dt * 1.85;
      mainFlowMat.opacity = 0.92;
      mainFlowMat.emissiveIntensity = 0.5;
    } else {
      mainFlowMat.opacity = 0.26;
      mainFlowMat.emissiveIntensity = 0.06;
    }
    for (let i = 0; i < mainSlugs.length; i++) {
      const s = mainSlugs[i];
      s.visible = m1On && !ctx.isOpenField;
      if (!s.visible) continue;
      const u = (animClock * 0.28 + i / mainSlugs.length) % 1;
      mainPipeCurve.getPoint(u, s.position);
    }

    // 4. Live MCC Motor Starter LCD + Active Current Flow Pulses along each energized motor conduit!
    drawMccScreen(
      ctx.solarKw,
      ctx.powerDrawKw,
      m1On,
      m2On,
      ctx.fansActive,
      ctx.foggerActive,
      ctx.growLightActive,
      ctx.boosterInterlockTripped,
    );

    animatePulses(circuitSolar, ctx.solarKw > 0.05, 0.72);
    animatePulses(circuitGrid, ctx.powerDrawKw > ctx.solarKw, 0.85);
    animatePulses(circuitBooster, m1On, 0.9);
    animatePulses(circuitTransfer, m2On, 0.55);
    animatePulses(circuitClimate, ctx.fansActive || ctx.foggerActive, 0.75);
  };

  return { group, update };
}
