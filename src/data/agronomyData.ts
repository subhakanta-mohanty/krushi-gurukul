import {
  FarmModelPreset,
  PhysicsSnapshot,
  PlantTelemetry,
  QAMessage,
  SensorNodeTelemetry,
  SimulationState,
} from '../types/classroom';
import {
  classifyVpdStatus,
  CULTIVATION_PLANS,
  parseStageTargetEc,
} from '../simulation/cropCultivation';
import {
  computeMatricPotentialKpa,
  getEffectiveSubstrateProfile,
} from '../simulation/soilPhysics';

export const FARM_MODEL_PRESETS: FarmModelPreset[] = [
  {
    id: 'polyhouse-drip',
    unitCode: 'UNIT 03',
    shortName: 'Tomato Drip',
    title: 'Naturally Ventilated Polyhouse — Tomato',
    cropType: 'Indeterminate Polyhouse Tomato (Solanum lycopersicum)',
    cycleDays: 95,
    cropKc: 1.05,
    rootDepthCm: 45,
    emitterSpacing: '40 cm inline PC',
    emittersPerSqM: 3.6,
    defaultFlow: 2.4,
    defaultDepth: 30,
    defaultSoilType: 'silty-loam',
    defaultMode: 'polyhouse',
    defaultPulse: false,
    defaultClimateProfile: 'balanced',
    defaultSeason: 'spring',
    defaultWeather: 'clear',
    defaultSolarHour: 10.0,
    photoperiodLabel: '14h Light · 10:00 Spring',
    growingMediumLabel: 'Silty-Loam Raised Beds',
    climateSweetSpot: '22–26°C · 0.8–1.2 kPa VPD',
    fertigationSummary: 'Inline Drip · EC 1.6–2.5 dS/m · pH 6.0',
    coldChainSummary: '12.5°C · 90% RH · Chilling <10°C',
    mediaPrep: 'Solarized raised beds + 30% cocopeat/compost + basal Trichoderma',
    targetYieldKgSqM: 14.5,
    description:
      'Gothic-arch UV-polyhouse with 40-mesh insect net, retractable aluminet shade screen, cooling foggers, and trellised tomato rows.',
  },
  {
    id: 'strawberry-cocopeat',
    unitCode: 'UNIT 06',
    shortName: 'Strawberry Coir',
    title: 'Tabletop Coco-Peat Polyhouse — Strawberry',
    cropType: 'Tabletop Polyhouse Strawberry (Fragaria × ananassa)',
    cycleDays: 90,
    cropKc: 0.85,
    rootDepthCm: 18,
    emitterSpacing: '20 cm arrow-stake micro-drip',
    emittersPerSqM: 5.5,
    defaultFlow: 1.4,
    defaultDepth: 20,
    defaultSoilType: 'sandy-loam',
    defaultMode: 'polyhouse',
    defaultPulse: true,
    defaultClimateProfile: 'cool-dry',
    defaultSeason: 'winter',
    defaultWeather: 'clear',
    defaultSolarHour: 7.5,
    photoperiodLabel: '11.5h Short-Day · 07:30 Winter',
    growingMediumLabel: 'Elevated Buffered Coco-Peat Slabs',
    climateSweetSpot: '18–22°C Day / 12°C Night · 0.6–0.9 kPa',
    fertigationSummary: 'Pulse Arrow-Stakes · Low EC 1.0–1.5 dS/m · pH 5.7',
    coldChainSummary: '1.0°C · 92% RH · Forced-Air Punnets',
    mediaPrep:
      'Waist-high galvanized A-frame steel gutters holding washed, Ca-buffered coco-peat slabs (82% porosity) with 15–25% leachate drain return.',
    targetYieldKgSqM: 6.2,
    description:
      'Elevated tabletop steel gutters with white poly coco-peat grow-bags, arrow-stake pulse fertigation, bumblebee pollination, and hanging crimson berry trusses.',
  },
  {
    id: 'hydroponic-nft',
    unitCode: 'UNIT 04',
    shortName: 'NFT Lettuce',
    title: 'Climate-Controlled NFT Polyhouse — Lettuce',
    cropType: 'Butterhead Lettuce (Lactuca sativa)',
    cycleDays: 42,
    cropKc: 0.95,
    rootDepthCm: 14,
    emitterSpacing: 'Continuous 1:40 Slope Film',
    emittersPerSqM: 5.0,
    defaultFlow: 3.2,
    defaultDepth: 20,
    defaultSoilType: 'sandy-loam',
    defaultMode: 'polyhouse',
    defaultPulse: false,
    defaultClimateProfile: 'cool-dry',
    defaultSeason: 'spring',
    defaultWeather: 'cloudy',
    defaultSolarHour: 8.5,
    photoperiodLabel: '16h LED Cycle · 08:30 Spring',
    growingMediumLabel: 'Recirculating PVC NFT Gullies',
    climateSweetSpot: '18–24°C · 0.7–1.0 kPa VPD',
    fertigationSummary: 'Closed Nutrient Film · EC 1.2–1.8 dS/m · pH 5.8',
    coldChainSummary: '1.5°C · 95% RH · Hydro-Cool Totes',
    mediaPrep: 'Sanitized food-grade PVC gullies + UV-filtered nutrient sump (pH 5.8)',
    targetYieldKgSqM: 6.8,
    description:
      'Inside-polyhouse closed-loop NFT channels with evaporative VPD control to prevent leaf tipburn and maximize root oxygenation.',
  },
  {
    id: 'open-furrow',
    unitCode: 'UNIT 05',
    shortName: 'Mulched Pepper',
    title: 'Mulched Raised-Bed Cultivation — Bell Pepper',
    cropType: 'Sweet Bell Pepper (Capsicum annuum)',
    cycleDays: 105,
    cropKc: 0.85,
    rootDepthCm: 50,
    emitterSpacing: '30 cm subsurface drip tape',
    emittersPerSqM: 2.8,
    defaultFlow: 2.0,
    defaultDepth: 45,
    defaultSoilType: 'clay-loam',
    defaultMode: 'soil',
    defaultPulse: false,
    defaultClimateProfile: 'balanced',
    defaultSeason: 'summer',
    defaultWeather: 'clear',
    defaultSolarHour: 13.0,
    photoperiodLabel: '13.5h Sun · 13:00 Summer',
    growingMediumLabel: 'Silver-Black Mulched Clay-Loam',
    climateSweetSpot: '22–28°C · 0.8–1.2 kPa VPD',
    fertigationSummary: 'Subsurface Drip Tape · EC 1.6–2.3 dS/m · pH 6.2',
    coldChainSummary: '8.5°C · 92% RH · Chilling <7°C',
    mediaPrep: 'Silver-black 30-micron mulch over clay-loam ridges + basal NPK',
    targetYieldKgSqM: 11.2,
    description:
      'Silver-black mulched raised beds suppressing soil evaporation by 70% while dispersing moisture laterally in clay loam.',
  },
];

export const SENSOR_NODE_SPECS = [
  { id: 'S-01', label: 'Probe S-01', zone: 'Topsoil · 15 cm', depthCm: 15, pos: [-3.95, 0.09, 0.9] as const },
  { id: 'S-02', label: 'Probe S-02', zone: 'Root Zone · 30 cm', depthCm: 30, pos: [-1.15, 0.09, -1.8] as const },
  { id: 'S-03', label: 'Probe S-03', zone: 'Subsoil · 45 cm', depthCm: 45, pos: [2.55, 0.09, 0.9] as const },
];

export const STATION_SENSOR_SPECS = [
  { id: 'S-01', shortLabel: 'S-01', label: 'Probe S-01', category: 'soil' as const },
  { id: 'S-02', shortLabel: 'S-02', label: 'Probe S-02', category: 'soil' as const },
  { id: 'S-03', shortLabel: 'S-03', label: 'Probe S-03', category: 'soil' as const },
  { id: 'CLIM-01', shortLabel: 'CLIM', label: 'Climate Hub', category: 'climate' as const },
  { id: 'WTHR-01', shortLabel: 'WTHR', label: 'Weather Mast', category: 'weather' as const },
  { id: 'CAN-01', shortLabel: 'CAN', label: 'Canopy IR', category: 'canopy' as const },
  { id: 'FERT-01', shortLabel: 'FERT', label: 'EC/pH Panel', category: 'fertigation' as const },
  { id: 'GW-01', shortLabel: 'GW', label: 'IoT Gateway', category: 'gateway' as const },
];

export const INITIAL_QA_MESSAGES: QAMessage[] = [
  {
    id: 'msg-pinned-1',
    author: 'Agronomy Guide',
    timestamp: 'LIVE',
    body: 'Click any 3D plant or sensor probe for instant readings, or pick a live check below.',
    pinned: true,
    isAdvisor: true,
  },
];

export const QUICK_SCIENTIFIC_PROMPTS = [
  'Check selected plant',
  'Adjust shade & air?',
  'Check nutrient EC',
  'Why is water draining?',
];

function buildSparkline(
  baseVal: number,
  historyVals: number[],
  jitterAmp: number,
  seedOffset: number,
): number[] {
  if (historyVals.length >= 6) {
    return historyVals.slice(-20);
  }
  const out: number[] = [];
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const wave = Math.sin(t * Math.PI * 2.1 + seedOffset) * jitterAmp * (1 - t * 0.55);
    out.push(Number((baseVal - jitterAmp * 0.35 * (1 - t) + wave).toFixed(2)));
  }
  out[out.length - 1] = Number(baseVal.toFixed(2));
  return out;
}

export function computeProbeReadings(
  physics: PhysicsSnapshot,
  params: SimulationState,
): SensorNodeTelemetry[] {
  const profile = getEffectiveSubstrateProfile(params.soilType, params.modelId);
  const isNft = params.modelId === 'hydroponic-nft';
  const isStrawberry = params.modelId === 'strawberry-cocopeat';
  const ambientSurface = physics.climate.tempC;
  const hist = physics.history ?? [];
  const vwcScaleMax = isStrawberry ? 85 : 50;

  return SENSOR_NODE_SPECS.map((spec, idx) => {
    const vwc =
      spec.depthCm <= 15
        ? physics.topsoilVwc
        : spec.depthCm <= 35
          ? physics.loamVwc
          : physics.subsoilVwc;
    const matricKpa = isNft ? physics.matricKpa : computeMatricPotentialKpa(vwc, profile);
    const ecDsM =
      spec.depthCm <= 15
        ? (physics.topsoilEc ?? physics.ecDsM)
        : spec.depthCm <= 35
          ? (physics.loamEc ?? physics.ecDsM)
          : (physics.subsoilEc ?? physics.ecDsM);
    const tempC = isNft
      ? Number(
          (
            ambientSurface -
            2.4 -
            (vwc / 46) * 0.9 +
            (spec.depthCm === 15 ? 0.2 : spec.depthCm === 45 ? -0.2 : 0)
          ).toFixed(1),
        )
      : isStrawberry
        ? Number((ambientSurface - 1.6 - (vwc / profile.satPct) * 1.4).toFixed(1))
        : Number(
            (ambientSurface - spec.depthCm * 0.065 - (vwc / profile.satPct) * 1.1).toFixed(1),
          );

    const optMin = isNft
      ? 60
      : Math.round(((isStrawberry ? profile.pwpPct + 14 : profile.pwpPct) / vwcScaleMax) * 100);
    const optMax = isNft ? 94 : Math.round((profile.fcPct / vwcScaleMax) * 100);
    const gaugePct = Math.max(2, Math.min(100, (vwc / vwcScaleMax) * 100));
    const status: 'Optimal' | 'Watch' | 'Stress' = isNft
      ? physics.rootOxygenPct < 58
        ? 'Stress'
        : 'Optimal'
      : isStrawberry
        ? vwc < 36 || vwc > 70 || ecDsM > 1.85
          ? 'Stress'
          : vwc < 46 || vwc > 64 || ecDsM > 1.6
            ? 'Watch'
            : 'Optimal'
        : vwc < profile.pwpPct + 2.5 || vwc > profile.satPct - 2.5
          ? 'Stress'
          : vwc < profile.fcPct - 5.5 || vwc > profile.fcPct + 4.0
            ? 'Watch'
            : 'Optimal';

    const histSeries = hist.map((h) =>
      spec.depthCm <= 15 ? h.top : spec.depthCm <= 35 ? h.loam : h.sub,
    );
    const sparkline = buildSparkline(vwc, histSeries, 1.4, idx * 1.7);
    const deltaVal =
      sparkline.length >= 2 ? sparkline[sparkline.length - 1] - sparkline[0] : 0;
    const trendDelta =
      Math.abs(deltaVal) < 0.15
        ? 'Steady'
        : `${deltaVal > 0 ? '+' : ''}${deltaVal.toFixed(1)}%`;

    return {
      id: spec.id,
      label: spec.label,
      zone: isNft
        ? spec.depthCm === 15
          ? 'Supply Film'
          : spec.depthCm === 30
            ? 'Root Mat'
            : 'Return Sump'
        : isStrawberry
          ? spec.depthCm === 15
            ? 'Upper Coir · 5 cm'
            : spec.depthCm === 30
              ? 'Crown Slab · 12 cm'
              : 'Gutter Leachate'
          : spec.zone,
      depthCm: isStrawberry ? (spec.depthCm === 15 ? 5 : spec.depthCm === 30 ? 12 : 18) : spec.depthCm,
      moisturePct: vwc,
      matricKpa,
      ecDsM,
      tempC,
      category: 'soil',
      status,
      rssiDbm: -64 - idx * 3,
      batteryPct: Math.max(76, Math.min(100, Math.round(92 + (physics.climate.solarWm2 / 900) * 8 - idx * 2))),
      primaryLabel: isNft
        ? 'Film Hydration'
        : isStrawberry
          ? 'Coir Slab VWC'
          : 'Volumetric Water (VWC)',
      primaryValue: vwc.toFixed(1),
      primaryUnit: '%',
      gaugePct,
      optimalMinPct: Math.min(88, Math.max(12, optMin)),
      optimalMaxPct: Math.min(96, Math.max(30, optMax)),
      trendDelta,
      sparkline,
      metrics: [
        {
          label: 'Matric',
          value: `${matricKpa} kPa`,
          tone: Math.abs(matricKpa) > 55 ? 'alert' : Math.abs(matricKpa) > 35 ? 'warn' : 'nominal',
        },
        {
          label: isStrawberry ? 'Drain EC' : 'Pore EC',
          value: `${ecDsM.toFixed(2)} dS/m`,
          tone:
            ecDsM > (isStrawberry ? 1.85 : 3.2)
              ? 'alert'
              : ecDsM > (isStrawberry ? 1.55 : 2.6)
                ? 'warn'
                : 'nominal',
        },
        {
          label: 'Temp',
          value: `${tempC.toFixed(1)}°C`,
          tone: tempC > (isStrawberry ? 25 : 30) ? 'warn' : 'nominal',
        },
        {
          label: 'Root O₂',
          value: `${Math.round(physics.rootOxygenPct)}%`,
          tone: physics.rootOxygenPct < 55 ? 'alert' : physics.rootOxygenPct < 70 ? 'warn' : 'nominal',
        },
      ],
    };
  });
}

export function computeAllSensorReadings(
  physics: PhysicsSnapshot,
  params: SimulationState,
): SensorNodeTelemetry[] {
  const probes = computeProbeReadings(physics, params);
  const clim = physics.climate;
  const hist = physics.history ?? [];
  const climHist = physics.climateHistory ?? [];

  const dewPointC = Number(clim.dewPointC.toFixed(1));
  const vpd = clim.vpdKpa;
  const vpdStatus: 'Optimal' | 'Watch' | 'Stress' =
    vpd >= 0.7 && vpd <= 1.25 ? 'Optimal' : vpd >= 0.45 && vpd <= 1.6 ? 'Watch' : 'Stress';

  const climNode: SensorNodeTelemetry = {
    id: 'CLIM-01',
    label: 'Climate Hub CLIM-01',
    zone: 'Aspirated Canopy Air',
    depthCm: 0,
    moisturePct: Math.round(clim.rhPct),
    matricKpa: 0,
    ecDsM: physics.ecDsM,
    tempC: Number(clim.tempC.toFixed(1)),
    category: 'climate',
    status: vpdStatus,
    rssiDbm: -52,
    batteryPct: 100,
    primaryLabel: 'Vapor Pressure Deficit (VPD)',
    primaryValue: vpd.toFixed(2),
    primaryUnit: 'kPa',
    gaugePct: Math.min(100, Math.max(4, (vpd / 2.2) * 100)),
    optimalMinPct: 32,
    optimalMaxPct: 58,
    trendDelta: clim.fansActive ? 'Cooling ON' : clim.foggerActive ? 'Fogging ON' : 'Balanced',
    sparkline: buildSparkline(vpd, climHist.map((h) => h.vpdKpa), 0.14, 0.6),
    metrics: [
      { label: 'Air Temp', value: `${clim.tempC.toFixed(1)}°C`, tone: clim.tempC > 32 ? 'alert' : clim.tempC > 29 ? 'warn' : 'nominal' },
      { label: 'Humidity', value: `${Math.round(clim.rhPct)}% RH`, tone: clim.rhPct > 84 ? 'warn' : 'nominal' },
      { label: 'CO₂ NDIR', value: `${Math.round(clim.co2Ppm)} ppm`, tone: clim.co2Ppm < 360 ? 'warn' : 'nominal' },
      { label: 'PAR / Dew', value: `${Math.round(clim.parUmol)} · ${dewPointC}°C`, tone: 'nominal' },
    ],
  };

  const windKmh = Number(((clim.windMs ?? 2.2) * 3.6).toFixed(1));
  const baroHpa = Number(
    (
      (clim.pressureKpa ?? 101.32) * 10 -
      (clim.rainMmHr ?? 0) * 0.8 -
      (clim.cloudCoverPct ?? 0) * 0.02
    ).toFixed(1),
  );
  const uvIndex = Number(Math.max(0, (clim.solarWm2 / 950) * 9.5).toFixed(1));
  const outdoorTemp = Number(clim.outsideTempC.toFixed(1));

  const weatherNode: SensorNodeTelemetry = {
    id: 'WTHR-01',
    label: 'Weather Mast WTHR-01',
    zone: 'Exterior Ag-Met Station',
    depthCm: 0,
    moisturePct: Math.round(clim.outsideRhPct),
    matricKpa: 0,
    ecDsM: 0,
    tempC: outdoorTemp,
    category: 'weather',
    status: (clim.rainMmHr ?? 0) > 6 || windKmh > 28 ? 'Watch' : 'Optimal',
    rssiDbm: -61,
    batteryPct: Math.min(100, Math.round(94 + (clim.solarWm2 / 900) * 6)),
    primaryLabel: 'Global Solar Pyranometer',
    primaryValue: `${Math.round(clim.solarWm2)}`,
    primaryUnit: 'W/m²',
    gaugePct: Math.min(100, Math.max(2, (clim.solarWm2 / 1000) * 100)),
    optimalMinPct: 35,
    optimalMaxPct: 82,
    trendDelta: (clim.rainMmHr ?? 0) > 0.2 ? `Rain ${clim.rainMmHr.toFixed(1)}mm/h` : `UV ${uvIndex}`,
    sparkline: buildSparkline(clim.solarWm2, [], 65, 2.3),
    metrics: [
      { label: 'Outdoor', value: `${outdoorTemp}°C`, tone: outdoorTemp > 35 ? 'warn' : 'nominal' },
      { label: 'Wind SW', value: `${windKmh} km/h`, tone: windKmh > 25 ? 'warn' : 'nominal' },
      { label: 'Tipping Rain', value: `${(clim.rainMmHr ?? 0).toFixed(1)} mm/h`, tone: (clim.rainMmHr ?? 0) > 4 ? 'warn' : 'nominal' },
      { label: 'Barometer', value: `${baroHpa} hPa`, tone: 'nominal' },
    ],
  };

  // Canopy IR Thermometer & Leaf Wetness (CWSI & Dew Risk)
  const transpirationCool =
    physics.healthState === 'DRY STRESS'
      ? -0.4
      : physics.healthState === 'OVER-SATURATED'
        ? 0.5
        : 1.85;
  const leafTempC = Number((clim.tempC - transpirationCool + (clim.solarWm2 / 900) * 0.7).toFixed(1));
  const deltaT = Number((leafTempC - clim.tempC).toFixed(1));
  const cwsi = Number(Math.max(0.05, Math.min(0.95, (deltaT + 2.4) / 4.2)).toFixed(2));
  const leafWetnessPct = Math.round(
    Math.min(
      100,
      Math.max(
        4,
        (clim.rhPct > 76 ? (clim.rhPct - 74) * 3.2 : 6) +
          (clim.foggerActive ? 28 : 0) +
          (leafTempC <= dewPointC + 1.4 ? 32 : 0),
      ),
    ),
  );
  const canopyStatus: 'Optimal' | 'Watch' | 'Stress' =
    cwsi > 0.68 || leafWetnessPct > 78 ? 'Stress' : cwsi > 0.45 || leafWetnessPct > 55 ? 'Watch' : 'Optimal';

  const canopyNode: SensorNodeTelemetry = {
    id: 'CAN-01',
    label: 'Canopy IR & Wetness CAN-01',
    zone: 'Bed 2 Foliage Micro-Zone',
    depthCm: 0,
    moisturePct: leafWetnessPct,
    matricKpa: 0,
    ecDsM: physics.ecDsM,
    tempC: leafTempC,
    category: 'canopy',
    status: canopyStatus,
    rssiDbm: -57,
    batteryPct: 91,
    primaryLabel: 'Crop Water Stress Index (CWSI)',
    primaryValue: cwsi.toFixed(2),
    primaryUnit: 'idx',
    gaugePct: Math.min(100, Math.max(4, cwsi * 100)),
    optimalMinPct: 8,
    optimalMaxPct: 38,
    trendDelta: `ΔT ${deltaT > 0 ? '+' : ''}${deltaT}°C`,
    sparkline: buildSparkline(cwsi, [], 0.08, 3.1),
    metrics: [
      { label: 'IR Leaf Temp', value: `${leafTempC}°C`, tone: deltaT > 0.6 ? 'alert' : 'nominal' },
      { label: 'Leaf − Air', value: `${deltaT > 0 ? '+' : ''}${deltaT}°C`, tone: deltaT > 0.5 ? 'warn' : 'nominal' },
      { label: 'Leaf Wetness', value: `${leafWetnessPct}%`, tone: leafWetnessPct > 75 ? 'alert' : leafWetnessPct > 52 ? 'warn' : 'nominal' },
      { label: 'Dew Risk', value: leafWetnessPct > 72 ? 'Fungal Risk' : leafWetnessPct > 48 ? 'Moderate' : 'Dry Leaf', tone: leafWetnessPct > 72 ? 'alert' : leafWetnessPct > 48 ? 'warn' : 'nominal' },
    ],
  };

  // Fertigation Inline EC / pH / ORP Analyzer
  const targetEc = physics.activeTargetEc ?? params.targetEc ?? 2.0;
  const inlineEc = Number(physics.ecDsM.toFixed(2));
  const inlinePh = Number(physics.rootPh.toFixed(2));
  const orpMv = Math.round(315 + (physics.irrigationActive ? 28 : 0) - (inlinePh - 6.0) * 35);
  const dosingMlMin = physics.irrigationActive ? Math.round(params.flow * 11.5) : 0;
  const fertStatus: 'Optimal' | 'Watch' | 'Stress' =
    inlineEc > 3.1 || inlinePh < 5.4 || inlinePh > 6.8
      ? 'Stress'
      : Math.abs(inlineEc - targetEc) > 0.65
        ? 'Watch'
        : 'Optimal';

  const ecHistoryVals = hist
    .map((h) => h.ec)
    .filter((v): v is number => typeof v === 'number');

  const fertNode: SensorNodeTelemetry = {
    id: 'FERT-01',
    label: 'Fertigation Analyzer FERT-01',
    zone: 'Venturi Main Line Skid',
    depthCm: 0,
    moisturePct: Math.round(physics.cisternLevelPct),
    matricKpa: 0,
    ecDsM: inlineEc,
    tempC: Number((clim.tempC - 2.6).toFixed(1)),
    category: 'fertigation',
    status: fertStatus,
    rssiDbm: -49,
    batteryPct: 100,
    primaryLabel: 'Inline Nutrient EC',
    primaryValue: inlineEc.toFixed(2),
    primaryUnit: 'dS/m',
    gaugePct: Math.min(100, Math.max(4, (inlineEc / 4.0) * 100)),
    optimalMinPct: 38,
    optimalMaxPct: 62,
    trendDelta: physics.irrigationActive ? `Dosing ${dosingMlMin} mL/m` : 'Standby',
    sparkline: buildSparkline(inlineEc, ecHistoryVals, 0.12, 4.2),
    metrics: [
      { label: 'Inline pH', value: `${inlinePh.toFixed(2)} pH`, tone: inlinePh < 5.5 || inlinePh > 6.7 ? 'alert' : 'nominal' },
      { label: 'ORP Redox', value: `${orpMv} mV`, tone: 'nominal' },
      { label: 'Line Flow', value: physics.irrigationActive ? `${(params.flow * 3.6).toFixed(1)} L/h` : '0.0 L/h', tone: 'nominal' },
      { label: 'Cistern', value: `${Math.round(physics.cisternLevelPct)}%`, tone: physics.cisternLevelPct < 25 ? 'alert' : 'nominal' },
    ],
  };

  // LoRaWAN IoT Edge Gateway
  const activeNodes = 7;
  const avgRssi = -58;
  const gatewayNode: SensorNodeTelemetry = {
    id: 'GW-01',
    label: 'LoRaWAN Gateway GW-01',
    zone: 'Polyhouse East Post · 868/915 MHz',
    depthCm: 0,
    moisturePct: 100,
    matricKpa: 0,
    ecDsM: 0,
    tempC: Number((clim.tempC + 2.4).toFixed(1)),
    category: 'gateway',
    status: 'Optimal',
    rssiDbm: avgRssi,
    batteryPct: 100,
    primaryLabel: 'Mesh Nodes Online',
    primaryValue: `${activeNodes}/${activeNodes}`,
    primaryUnit: 'RX OK',
    gaugePct: 100,
    optimalMinPct: 80,
    optimalMaxPct: 100,
    trendDelta: '99.8% Uptime',
    sparkline: buildSparkline(99.6, [], 0.3, 5.4),
    metrics: [
      { label: 'Mean RSSI', value: `${avgRssi} dBm`, tone: 'nominal' },
      { label: 'Solar Bus', value: `${physics.solarKw.toFixed(2)} kW`, tone: 'nominal' },
      { label: 'Load Draw', value: `${physics.powerDrawKw.toFixed(2)} kW`, tone: 'nominal' },
      { label: 'Interlock', value: physics.boosterInterlockTripped ? 'Dry-Run Trip' : physics.transferPumpActive ? 'Refilling M2' : 'Nominal', tone: physics.boosterInterlockTripped ? 'alert' : 'nominal' },
    ],
  };

  return [...probes, climNode, weatherNode, canopyNode, fertNode, gatewayNode];
}

export function computePlantTelemetry(
  bedIndex: number,
  slotIndex: number,
  physics: PhysicsSnapshot,
  state: SimulationState,
): PlantTelemetry {
  const isNft = state.modelId === 'hydroponic-nft';
  const isStrawberry = state.modelId === 'strawberry-cocopeat';
  const isPepper = state.modelId === 'open-furrow';
  const cropName = isNft
    ? 'Butterhead Lettuce'
    : isStrawberry
      ? 'Tabletop Strawberry'
      : isPepper
        ? 'Sweet Bell Pepper'
        : 'Polyhouse Tomato';

  // Microclimate gradient along bed: slot 6 is near cooling pad (cooler/lower VPD), slot 1 near exhaust fans (slightly warmer/higher VPD)
  const slotNorm = (6 - slotIndex) / 5; // 0 at pad, 1 at fan
  const edgeFactor = bedIndex === 1 || bedIndex === 4 ? 1.06 : 0.96;
  const microVpdMultiplier = 0.92 + slotNorm * 0.16;

  // Ball-Berry stomatal conductance (mmol H2O m-2 s-1) governed by PAR, VPD, and root matric potential
  const lightOpen = 45 + Math.min(480, physics.climate.parUmol * 0.48);
  const vpdLimitation =
    physics.climate.vpdKpa > (isStrawberry ? 1.15 : 1.35)
      ? Math.max(0.45, 1 - (physics.climate.vpdKpa - (isStrawberry ? 1.15 : 1.35)) * 0.35)
      : 1.0;
  const waterStress =
    physics.healthState === 'DRY STRESS'
      ? 0.42
      : physics.healthState === 'OVER-SATURATED'
        ? 0.78
        : 1.0;
  const stomatalConductanceMmol = Math.round(
    lightOpen * vpdLimitation * waterStress * edgeFactor,
  );

  // Per-plant transpiration (g H2O / plant / hr) scaled by canopy area & micro-VPD
  const canopyAreaSqM = isNft ? 0.085 : isStrawberry ? 0.13 : 0.36;
  const leafTranspirationGhr = Number(
    (physics.etMmHr * 1000 * canopyAreaSqM * 0.42 * microVpdMultiplier * edgeFactor).toFixed(1),
  );

  const maxHeightCm = isNft ? 24 : isStrawberry ? 34 : isPepper ? 88 : 175;
  const heightCm = Math.round(10 + (maxHeightCm - 10) * Math.pow(physics.growthProgress, 0.85));

  const turgorStatus: PlantTelemetry['turgorStatus'] =
    physics.healthState === 'DRY STRESS'
      ? 'Mild Stress'
      : physics.healthState === 'OVER-SATURATED'
        ? 'Saturated'
        : 'Turgid';

  let qualityMetricLabel = 'Fruit Brix';
  let qualityMetricValue = '3.6 °Brix';
  if (isNft) {
    const headGrams = Math.round(28 + 235 * Math.pow(physics.growthProgress, 1.15));
    qualityMetricLabel = 'Head Mass';
    qualityMetricValue = `${headGrams} g`;
  } else if (isStrawberry) {
    const coolNightBonus = Math.max(0, (23 - physics.climate.tempC) * 0.2);
    const brix = Number(
      (
        6.4 +
        Math.max(0, physics.growthProgress - 0.35) * 4.8 +
        coolNightBonus -
        Math.max(0, physics.ecDsM - 1.8) * 0.65
      ).toFixed(1),
    );
    qualityMetricLabel = 'Berry Brix';
    qualityMetricValue = `${brix} °Brix`;
  } else {
    const ecBoost = Math.max(0, (physics.ecDsM - 1.8) * 0.45);
    const brix = Number(
      (
        3.2 +
        Math.max(0, physics.growthProgress - 0.35) * 4.8 +
        ecBoost * (isPepper ? 0.8 : 1.0)
      ).toFixed(1),
    );
    qualityMetricLabel = isPepper ? 'Pod Brix' : 'Fruit Brix';
    qualityMetricValue = `${brix} °Brix`;
  }

  return {
    id: `P-B${bedIndex}-S${slotIndex}`,
    bedIndex,
    slotIndex,
    cropName,
    stageLabel: physics.cropStageLabel,
    growthPct: Math.round(physics.growthProgress * 100),
    heightCm,
    leafTranspirationGhr,
    stomatalConductanceMmol,
    qualityMetricLabel,
    qualityMetricValue,
    turgorStatus,
  };
}

export function getScientificDiagnosis(
  question: string,
  physics: PhysicsSnapshot,
  params: SimulationState,
  selectedSensor?: SensorNodeTelemetry | null,
  selectedPlant?: PlantTelemetry | null,
): string {
  const q = question.toLowerCase();
  const isNft = params.modelId === 'hydroponic-nft';
  const profile = getEffectiveSubstrateProfile(params.soilType, params.modelId);
  const calendar = CULTIVATION_PLANS[params.modelId];
  const activeStage =
    calendar.stages.find((s) => s.id === physics.cropStage) ?? calendar.stages[0];
  const probeNote = selectedSensor
    ? ` [${selectedSensor.id}: ${selectedSensor.moisturePct}% VWC, ${selectedSensor.matricKpa} kPa, EC ${selectedSensor.ecDsM} dS/m]`
    : '';
  const plantNote = selectedPlant
    ? ` [${selectedPlant.cropName} Bed ${selectedPlant.bedIndex}-${selectedPlant.slotIndex}: gs ${selectedPlant.stomatalConductanceMmol} mmol/m²s, transp ${selectedPlant.leafTranspirationGhr} g/h, ${selectedPlant.qualityMetricValue}, ${selectedPlant.turgorStatus}]`
    : '';

  const vpdDiag = classifyVpdStatus(physics.climate.vpdKpa, params.modelId);
  const stageEc = parseStageTargetEc(activeStage.targetEc);
  const ecDriftNote =
    physics.ecDsM < stageEc.min - 0.1
      ? `Root EC (${physics.ecDsM} dS/m) is below stage target (${activeStage.targetEc}).`
      : physics.ecDsM > stageEc.max + 0.1
        ? `Root EC (${physics.ecDsM} dS/m) is above stage target (${activeStage.targetEc}).`
        : `Root EC (${physics.ecDsM} dS/m) is on target (${activeStage.targetEc}).`;

  if (
    q.includes('oxygen') ||
    q.includes('hypox') ||
    q.includes('o2') ||
    q.includes('aerat') ||
    q.includes('suffocat')
  ) {
    const o2Advice =
      physics.rootOxygenPct < 55
        ? 'Air-filled pore space is choked by excess water—pause irrigation until pore O₂ climbs above 60%.'
        : 'Soil aeration is healthy for active root respiration and nutrient uptake.';
    return `Root-zone oxygen is ${physics.rootOxygenPct}% (${isNft ? 'dissolved NFT oxygenation' : `${profile.name} air-filled porosity`}). ${o2Advice}${probeNote}`;
  }

  if (
    q.includes('ph') ||
    q.includes('acid') ||
    q.includes('alkal') ||
    q.includes('calcium') ||
    q.includes('ca ') ||
    q.includes('rot') ||
    q.includes('tipburn')
  ) {
    const caNote =
      physics.calciumStatus === 'Low Ca Flow'
        ? 'Transpiration stream is too weak for Ca mass flow—raise VPD/airflow slightly to prevent tipburn or blossom-end rot.'
        : physics.calciumStatus === 'High Salt'
          ? 'High EC salinity is blocking root Calcium uptake—flush gently with lower-EC water.'
          : 'Transpiration-driven Calcium mass flow to shoots and fruits is optimal.';
    return `Root-zone pH is ${physics.rootPh} (stage target ${activeStage.targetPh}), Calcium flow is ${physics.calciumStatus}, and salinity is ${physics.ecDsM} dS/m. ${caNote}${plantNote}${probeNote}`;
  }

  if (q.includes('photo') || q.includes('assimil') || q.includes('sugar') || q.includes('co2')) {
    return `Net canopy photosynthesis is ${physics.photosynthesisUmol} µmol CO₂/m²s under ${physics.climate.parUmol} µmol PAR light, ${physics.climate.co2Ppm} ppm CO₂, LAI ${physics.lai}, and root O₂ ${physics.rootOxygenPct}%. Accumulated harvest projection stands at ${physics.biomassKgSqM} kg/m²${plantNote}.`;
  }

  if (
    q.includes('plant') ||
    q.includes('stomata') ||
    q.includes('leaf') ||
    q.includes('brix') ||
    q.includes('diagnose') ||
    q.includes('check') ||
    q.includes('turgor')
  ) {
    if (selectedPlant) {
      const zonePos =
        selectedPlant.slotIndex >= 5
          ? 'near the evaporative cooling pad (cooler microclimate)'
          : selectedPlant.slotIndex <= 2
            ? 'near the rear exhaust fans (higher airflow & slightly higher VPD)'
            : 'in the central canopy bay';
      return `${selectedPlant.cropName} (Bed ${selectedPlant.bedIndex}, Slot ${selectedPlant.slotIndex} — ${zonePos}) is at ${selectedPlant.stageLabel} (${selectedPlant.growthPct}%, ${selectedPlant.heightCm} cm tall). Leaf pore opening is ${selectedPlant.stomatalConductanceMmol} mmol/m²s, photosynthesis ${physics.photosynthesisUmol} µmol/m²s, water uptake ${selectedPlant.leafTranspirationGhr} g/h, ${selectedPlant.qualityMetricLabel} ${selectedPlant.qualityMetricValue}, Ca flow ${physics.calciumStatus}, and ${selectedPlant.turgorStatus} leaves under ${physics.climate.vpdKpa} kPa VPD.${probeNote}`;
    }
    if (selectedSensor) {
      return `${selectedSensor.label} (${selectedSensor.zone}) reads ${selectedSensor.moisturePct}% moisture, ${selectedSensor.matricKpa} kPa suction, salinity ${selectedSensor.ecDsM} dS/m, pH ${physics.rootPh}, root O₂ ${physics.rootOxygenPct}%, and ${selectedSensor.tempC}°C. Click any plant in the 3D beds to check its leaf health and sweetness.`;
    }
    return `Canopy is at ${activeStage.name} (Day ${Math.round(physics.daysAfterTransplant)}, LAI ${physics.lai}, photosynthesis ${physics.photosynthesisUmol} µmol/m²s, root O₂ ${physics.rootOxygenPct}%, Ca ${physics.calciumStatus}). Click any plant or probe in the 3D farm for individual readings.`;
  }

  if (
    q.includes('dli') ||
    q.includes('light integral') ||
    q.includes('gdd') ||
    q.includes('degree')
  ) {
    return `Daily Light Integral is ${physics.climate.dliMolSqM} mol/m²/d (live PAR ${physics.climate.parUmol} µmol, LEDs ${physics.climate.growLightActive ? 'ON' : 'OFF'}) and accumulated thermal time stands at ${physics.gddAccum} GDD (°C·d), pacing crop maturity cleanly alongside LAI ${physics.lai}${plantNote}.`;
  }

  if (
    q.includes('blanket') ||
    q.includes('thermal') ||
    q.includes('curtain') ||
    q.includes('haf') ||
    q.includes('stir') ||
    q.includes('gradient') ||
    q.includes('pad')
  ) {
    return `Pad-to-fan axial microclimate spans ${physics.climate.padSideTempC}°C (cooling pad) to ${physics.climate.fanSideTempC}°C (exhaust end); HAF stirring fans are ${physics.climate.hafActive ? 'ON (homogenizing air)' : 'OFF'}. Night Aluminet thermal blanket is ${physics.climate.thermalBlanketActive ? 'CLOSED (trapping longwave warmth & lowering roof condensation)' : 'RETRACTED'}${plantNote}${probeNote}.`;
  }

  if (
    q.includes('vpd') ||
    q.includes('shade') ||
    q.includes('air') ||
    q.includes('climate') ||
    q.includes('fan') ||
    q.includes('fog') ||
    q.includes('vent') ||
    q.includes('sun') ||
    q.includes('light') ||
    q.includes('atmo') ||
    q.includes('weather') ||
    q.includes('wind') ||
    q.includes('cloud') ||
    q.includes('setpoint')
  ) {
    const co2Note = physics.climate.co2DosingActive
      ? physics.climate.ventOpen || physics.climate.fansActive
        ? `CO₂ dosing is active while vents/fans are open (${physics.climate.co2Ppm} ppm — gas purging).`
        : `CO₂ enrichment active (${physics.climate.co2Ppm} ppm sealed canopy).`
      : `CO₂ ${physics.climate.co2Ppm} ppm.`;
    return `Weather is ${params.weatherId} (${physics.climate.cloudCoverPct}% cloud, ${physics.climate.windMs} m/s wind${physics.climate.rainMmHr > 0 ? `, ${physics.climate.rainMmHr} mm/h rain` : ''}). Inside ${physics.climate.tempC}°C vs Outside ${physics.climate.outsideTempC}°C, ${physics.climate.rhPct}% RH, VPD ${physics.climate.vpdKpa} kPa (${vpdDiag.label}), DLI ${physics.climate.dliMolSqM} mol/m²d, condensation ${physics.climate.condensationGhr} g/h. ${co2Note}${plantNote}${probeNote}`;
  }

  if (q.includes('flush') || q.includes('salt') || q.includes('fertig') || q.includes('dosing')) {
    return `Fertigation is set to ${params.fertigationMode.toUpperCase()} (target ${physics.activeTargetEc} dS/m) while horizons read Top ${physics.topsoilEc} / Root ${physics.loamEc} / Sub ${physics.subsoilEc} dS/m. ${params.fertigationMode === 'flush' ? 'Pure-water flush (0.35 dS/m) is actively diluting excess topsoil and root-zone salts downward.' : `Switch to Flush to leach salts or raise Feed EC during ripening for higher Brix.`}${probeNote}`;
  }

  if (q.includes('curve') || q.includes('pf') || q.includes('retention') || q.includes('tension')) {
    return `${profile.name} holds water along its van Genuchten pF curve between ${profile.pwpPct}% wilting and ${profile.fcPct}% Field Capacity (saturation ${profile.satPct}%). Live root zone sits at ${physics.loamVwc}% VWC and ${physics.matricKpa} kPa suction; Auto triggers at ${physics.autoTriggerVwc}% VWC (${params.autoMadPct}% available water)${probeNote}.`;
  }

  if (
    q.includes('stage') ||
    q.includes('npk') ||
    q.includes('nutrient') ||
    q.includes('plan') ||
    q.includes('fert') ||
    q.includes('grow')
  ) {
    return `Day ${Math.round(physics.daysAfterTransplant)} (${activeStage.name}, ${physics.gddAccum} GDD): Kc ${physics.activeKc}, root depth ${physics.activeRootDepthCm} cm, fertigation ${params.fertigationMode.toUpperCase()} (${physics.activeTargetEc} dS/m), pH ${physics.rootPh} (target ${activeStage.targetPh}), Ca flow ${physics.calciumStatus}, root O₂ ${physics.rootOxygenPct}%. Feed ${activeStage.npkRatio} NPK targeting VPD ${activeStage.targetVpd}. ${ecDriftNote}${plantNote}${probeNote}`;
  }

  if (q.includes('auto') || q.includes('pulse') || q.includes('soak') || q.includes('trigger') || q.includes('mad')) {
    if (params.modelId === 'hydroponic-nft') {
      return `Auto cycles the NFT pump below ${physics.autoTriggerVwc}% root mat (${params.autoMadPct}% threshold) and pauses at 42.5%. Pulse 10/20m is ${params.pulseIrrigation ? `ON (${physics.pulsePhase})` : 'OFF'}; current pump is ${physics.irrigationActive ? 'ON' : 'WAITING'} at ${physics.efficiencyPct}% efficiency${probeNote}.`;
    }
    return `Auto triggers at ${physics.autoTriggerVwc}% VWC (${params.autoMadPct}% Readily Available Water) or -28 kPa suction and stops at Field Capacity (${profile.fcPct}%). Pulse 10/20m is ${params.pulseIrrigation ? `ON (${physics.pulsePhase} — pausing 20m between 10m runs so capillary spread replaces deep percolation)` : 'OFF'}. Valve is ${physics.irrigationActive ? 'ACTIVE' : 'RESTING'} (${physics.efficiencyPct}% efficiency)${probeNote}.`;
  }

  if (q.includes('leach') || q.includes('drain') || q.includes('loss') || q.includes('nitrate') || q.includes('ec')) {
    if (params.modelId === 'hydroponic-nft') {
      return `Unit 04 NFT recirculates nutrient solution in closed channels, keeping leaching at 0.0 L (efficiency ${physics.efficiencyPct}%). pH ${physics.rootPh}, Ca flow ${physics.calciumStatus}. ${ecDriftNote}${probeNote}`;
    }
    if (physics.drainageMmHr > 0.6) {
      return `Deep percolation is ${physics.drainageMmHr} mm/h (${physics.leachedLiters} L water, ${physics.leachedNitrateG} g nitrate flushed), dropping root O₂ to ${physics.rootOxygenPct}%. ${ecDriftNote} Enable Auto, toggle Pulse 10/20m, or lower flow below ${params.flow.toFixed(1)} L/hr${probeNote}.`;
    }
    return `Leaching is minimal (${physics.drainageMmHr} mm/h, ${physics.leachedNitrateG} g nitrate lost) with root moisture ${physics.loamVwc}% near Field Capacity (${profile.fcPct}%), pH ${physics.rootPh}, Ca ${physics.calciumStatus}. ${ecDriftNote}${probeNote}`;
  }

  if (q.includes('solar') || q.includes('pv') || q.includes('energy') || q.includes('power') || q.includes('cistern') || q.includes('tank') || q.includes('rain') || q.includes('storm')) {
    const netKw = Number((physics.solarKw - physics.powerDrawKw).toFixed(2));
    return `Solar PV array generates ${physics.solarKw} kW against ${physics.powerDrawKw} kW load (${netKw >= 0 ? `+${netKw} kW off-grid surplus` : `${Math.abs(netKw)} kW battery/grid draw`}). Exterior cistern is at ${physics.cisternLevelPct}% reserve (${physics.rainHarvestLiters} L roof rain harvested vs ${physics.appliedLiters} L irrigated)${probeNote}.`;
  }

  if (q.includes('dew') || q.includes('condens') || q.includes('humid') || q.includes('mold') || q.includes('night')) {
    const dewMargin = Number((physics.climate.tempC - physics.climate.dewPointC).toFixed(1));
    return `Polyhouse air (${physics.climate.tempC}°C, ${physics.climate.rhPct}% RH) is ${dewMargin}°C above dew point (${physics.climate.dewPointC}°C), yielding ${physics.climate.condensationGhr} g/h roof condensation (Thermal Blanket: ${physics.climate.thermalBlanketActive ? 'ON' : 'OFF'}, HAF: ${physics.climate.hafActive ? 'ON' : 'OFF'}). ${physics.climate.condensationGhr >= 5 || dewMargin < 2.2 || physics.climate.rhPct >= 84 ? 'Condensation risk on the UV polyfilm roof—open the ridge vent, run HAF stirring fans, or close night thermal curtain.' : 'Canopy surfaces stay dry with safe fungal margin.'}${plantNote}${probeNote}`;
  }

  if (q.includes('water table') || q.includes('perched') || q.includes('bedrock') || q.includes('horizon') || q.includes('layer')) {
    return `${profile.name} (${profile.sandPct}% sand / ${profile.siltPct}% silt / ${profile.clayPct}% clay, bulk density ${profile.bulkDensityGCm3} g/cm³) routes water across O/Ap (${physics.topsoilVwc}%), B1 Root Zone (${physics.loamVwc}%), and B2 Subsoil (${physics.subsoilVwc}%) down to the C/R bedrock French drains. Root O₂ is ${physics.rootOxygenPct}%. ${physics.subsoilVwc > profile.fcPct + 1 ? 'A perched saturation band is rising in B2—reduce flow or switch to Auto drip.' : 'Subsoil stays well-aerated above the drain tiles.'}${probeNote}`;
  }

  if (q.includes('depth') || q.includes('slice') || q.includes('shallow') || q.includes('root')) {
    return `Active root depth is ${physics.activeRootDepthCm} cm vs ${params.depth} cm soil profile slice (root O₂ ${physics.rootOxygenPct}%, pH ${physics.rootPh}, Ca ${physics.calciumStatus}). ${params.depth < physics.activeRootDepthCm ? 'Notice how shallow soil depth shrinks the available moisture buffer, triggering faster drainage when over-watered.' : 'The soil profile comfortably houses the full branching root zone.'}${plantNote}${probeNote}`;
  }

  if (q.includes('ksat') || q.includes('soil') || q.includes('clay') || q.includes('sandy') || q.includes('silty')) {
    if (params.modelId === 'hydroponic-nft') {
      return `Unit 04 NFT is soilless—plants grow in sloped PVC channels rather than soil. Switch to Tomato Polyhouse or Mulched Pepper to compare Sandy, Silty, and Clay Loam${probeNote}.`;
    }
    return `${profile.name} (${profile.sandPct}% sand, ${profile.siltPct}% silt, ${profile.clayPct}% clay) has Field Capacity ${profile.fcPct}%, Wilting Point ${profile.pwpPct}%, Saturation ${profile.satPct}%, and drainage rate ${profile.kSatCmHr} cm/h. ${profile.description}${probeNote}`;
  }

  const climateNote =
    params.climateMode === 'midday'
      ? 'Midday Sun'
      : params.climateMode === 'night'
        ? 'Night'
        : `Solar ${physics.climate.solarElevationDeg}°`;
  return `Day ${Math.round(physics.daysAfterTransplant)} (${activeStage.name} · ${climateNote}, ${params.weatherId}): DLI ${physics.climate.dliMolSqM} mol/m²d, ${physics.gddAccum} GDD, Photosynthesis ${physics.photosynthesisUmol} µmol/m²s, VPD ${physics.climate.vpdKpa} kPa (${vpdDiag.label}), Root O₂ ${physics.rootOxygenPct}%, Ca ${physics.calciumStatus}. ${ecDriftNote} Yield est. ${physics.biomassKgSqM} kg/m²${plantNote}${probeNote}.`;
}

export interface LiveActionAlert {
  text: string;
  tone: 'accent' | 'secondary' | 'neutral';
}

export function getLiveActionAlert(
  physics: PhysicsSnapshot,
  simState: SimulationState,
): LiveActionAlert {
  const isNft = simState.modelId === 'hydroponic-nft';
  const isOpenField = simState.modelId === 'open-furrow';
  const profile = getEffectiveSubstrateProfile(simState.soilType, simState.modelId);

  if (simState.fertigationMode === 'flush') {
    return {
      text: isNft
        ? `Salt flush active (0.35 dS/m) — lowering channel EC (${physics.ecDsM} dS/m).`
        : `Salt flush active (0.35 dS/m) — leaching excess salts (${physics.topsoilEc}→${physics.loamEc} dS/m).`,
      tone: 'neutral',
    };
  }
  if (physics.healthState === 'DRY STRESS') {
    return {
      text: isNft
        ? `Action: Root mat moisture low (${physics.loamVwc}%) — set Nutrient Pump to On or Auto.`
        : `Action: Moisture low (${physics.loamVwc}% vs ${profile.pwpPct}% min) — set Watering to On or Auto now.`,
      tone: 'accent',
    };
  }
  if (physics.rootOxygenPct < 55) {
    return {
      text: `Action: Low root O₂ (${physics.rootOxygenPct}%) — pause watering so pore air recovers.`,
      tone: 'accent',
    };
  }
  if (physics.calciumStatus === 'High Salt') {
    return {
      text: `Action: High root EC (${physics.ecDsM} dS/m) — switch Fertigation to Flush to protect roots.`,
      tone: 'accent',
    };
  }
  if (!isNft && (physics.healthState === 'OVER-SATURATED' || physics.drainageMmHr > 0.6)) {
    return {
      text: `Action: Draining ${physics.drainageMmHr} mm/h (${physics.leachedNitrateG}g N lost) — enable Auto or Pulse 10/20m.`,
      tone: 'secondary',
    };
  }
  if (physics.calciumStatus === 'Low Ca Flow') {
    return {
      text: `Action: Low Ca uptake (VPD ${physics.climate.vpdKpa} kPa) — boost airflow to prevent tipburn or rot.`,
      tone: 'secondary',
    };
  }
  if (
    !isOpenField &&
    physics.climate.co2DosingActive &&
    (physics.climate.ventOpen || physics.climate.fansActive)
  ) {
    return {
      text: `Action: CO₂ dosing with vents/fans open (${physics.climate.co2Ppm} ppm) — close vents or switch to Auto.`,
      tone: 'secondary',
    };
  }
  if (physics.climate.vpdKpa > 1.5) {
    return {
      text: isOpenField
        ? `Action: Air dry (${physics.climate.vpdKpa} kPa VPD) — ensure steady drip moisture.`
        : `Action: Air too dry (${physics.climate.vpdKpa} kPa VPD) — open Shade, Fans, or Mist under Time & Climate.`,
      tone: 'secondary',
    };
  }
  if (
    !isOpenField &&
    (physics.climate.condensationGhr >= 6 ||
      physics.climate.rhPct >= 86 ||
      physics.climate.vpdKpa < 0.45)
  ) {
    return {
      text: `Action: Glazing condensation (${physics.climate.condensationGhr} g/h · ${physics.climate.rhPct}% RH) — open Vent, Fans, or HAF.`,
      tone: 'secondary',
    };
  }
  if (physics.pulsePhase === 'pulse-soak') {
    return {
      text: isNft
        ? `Pulse soak rest (${physics.loamVwc}%) — resuming next 10m cycle.`
        : `Pulse soak (${physics.loamVwc}%) — capillary spread active before next 10m pulse.`,
      tone: 'neutral',
    };
  }
  if (simState.dripMode === 'auto') {
    return {
      text: physics.irrigationActive
        ? `Auto ${isNft ? 'pumping' : 'irrigating'} (${physics.loamVwc}%) toward ${isNft ? '42.5' : profile.fcPct}% ideal.`
        : `Auto standby at ${physics.loamVwc}% (trigger ${physics.autoTriggerVwc}%) — O₂ ${physics.rootOxygenPct}%.`,
      tone: 'neutral',
    };
  }
  return {
    text: `Nominal (${physics.loamVwc}% VWC · Photo ${physics.photosynthesisUmol} µmol/m²s · CO₂ ${physics.climate.co2Ppm} ppm) — click any plant or sensor.`,
    tone: 'neutral',
  };
}

