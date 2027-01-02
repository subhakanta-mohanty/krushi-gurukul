import {
  ClimateProfileId,
  CropStageId,
  CultivationStagePlan,
  FarmModelId,
  PolyhouseClimateState,
  SeasonId,
  SimulationState,
  WeatherId,
} from '../types/classroom';
import {
  barometricPressureFromElevationKpa,
  computeSolarEphemeris,
  getDayOfYear,
  LiveWeatherSnapshot,
  REAL_WORLD_STATIONS,
  sampleLiveWeatherAtHour,
} from './realWorldWeather';
import { computeFvcbPhotosynthesis, computePsychrometrics } from './scientificPhysics';

export interface CropCultivationCalendar {
  modelId: FarmModelId;
  cycleDays: number;
  maxRootDepthCm: number;
  maxLai: number;
  targetYieldKgSqM: number;
  stages: CultivationStagePlan[];
}

export const CULTIVATION_PLANS: Record<FarmModelId, CropCultivationCalendar> = {
  'polyhouse-drip': {
    modelId: 'polyhouse-drip',
    cycleDays: 95,
    maxRootDepthCm: 45,
    maxLai: 3.8,
    targetYieldKgSqM: 14.5,
    stages: [
      {
        id: 'seedling',
        name: 'Establishment',
        startDat: 0,
        endDat: 18,
        kc: 0.48,
        targetEc: '1.2–1.5 dS/m',
        targetPh: '6.0–6.3',
        npkRatio: '19:19:19 + Humic Starter',
        targetVpd: '0.6–0.9 kPa',
        irrigationSchedule: 'Light frequent pulses (1.6–2.0 L/hr) keeping topsoil moist.',
        canopyManagement: 'Transplant 22-day coco-plug seedlings at 45×45 cm raised-bed spacing.',
        ipmProtocol: 'Yellow sticky traps (10/100m²), Trichoderma root drench at Day 3.',
      },
      {
        id: 'vegetative',
        name: 'Vegetative & Trellis',
        startDat: 18,
        endDat: 35,
        kc: 0.82,
        targetEc: '1.6–1.9 dS/m',
        targetPh: '5.8–6.2',
        npkRatio: '20:10:10 + MgSO4',
        targetVpd: '0.8–1.1 kPa',
        irrigationSchedule: 'Auto pulse at -25 kPa; root depth expands from 18 to 32 cm.',
        canopyManagement: 'Train main stem onto vertical polypropylene trellis twine; pinch side suckers weekly.',
        ipmProtocol: 'Neem oil 1500 ppm preventive spray; monitor whitefly & leaf miner.',
      },
      {
        id: 'flowering',
        name: 'Flowering & Set',
        startDat: 35,
        endDat: 55,
        kc: 1.08,
        targetEc: '1.9–2.2 dS/m',
        targetPh: '5.8–6.2',
        npkRatio: '13:0:45 + Ca(NO3)2 + Boron',
        targetVpd: '0.9–1.2 kPa',
        irrigationSchedule: 'Maintain -15 to -28 kPa; avoid moisture shock to prevent blossom drop.',
        canopyManagement: 'Morning air circulation / truss vibration for 95%+ flower pollination.',
        ipmProtocol: 'Install pheromone traps for Tuta absoluta; scout flower trusses twice weekly.',
      },
      {
        id: 'fruiting',
        name: 'Fruit Bulking',
        startDat: 55,
        endDat: 78,
        kc: 1.15,
        targetEc: '2.1–2.5 dS/m',
        targetPh: '5.8–6.2',
        npkRatio: '0:0:50 + Calcium Nitrate',
        targetVpd: '0.9–1.3 kPa',
        irrigationSchedule: 'Peak water demand; pulse up to Field Capacity without leaching.',
        canopyManagement: 'De-leaf lower senescent leaves below ripening truss for airflow & light.',
        ipmProtocol: 'Maintain 40-mesh insect screen closed; use Trichogramma bio-control cards.',
      },
      {
        id: 'harvest',
        name: 'Ripening & Harvest',
        startDat: 78,
        endDat: 95,
        kc: 0.88,
        targetEc: '2.3–2.6 dS/m',
        targetPh: '6.0–6.3',
        npkRatio: 'Potassium Sulfate Finish',
        targetVpd: '1.0–1.3 kPa',
        irrigationSchedule: 'Controlled moderate deficit (-25 to -32 kPa) boosts fruit Brix & firmness.',
        canopyManagement: 'Pick clusters at breaker-to-pink maturity every 3 days; top apical shoot.',
        ipmProtocol: 'Zero-residue biocontrol only (Bacillus subtilis) during harvest window.',
      },
    ],
  },
  'strawberry-cocopeat': {
    modelId: 'strawberry-cocopeat',
    cycleDays: 90,
    maxRootDepthCm: 18,
    maxLai: 2.6,
    targetYieldKgSqM: 6.2,
    stages: [
      {
        id: 'seedling',
        name: 'Crown Establishment',
        startDat: 0,
        endDat: 15,
        kc: 0.42,
        targetEc: '0.8–1.0 dS/m',
        targetPh: '5.5–5.9',
        npkRatio: '15:30:15 + Buffered Coir Ca-Mg',
        targetVpd: '0.5–0.8 kPa',
        irrigationSchedule: 'Short micro-drip arrow-stake pulses (6–8×/day) keeping coir at 55–60% VWC.',
        canopyManagement: 'Seat bare-root/plug crowns flush with coco-peat surface; never bury crown heart.',
        ipmProtocol: 'Pre-flush coir slabs to EC < 0.6 dS/m; apply Trichoderma & yellow sticky cards.',
      },
      {
        id: 'vegetative',
        name: 'Canopy & Runner Control',
        startDat: 15,
        endDat: 32,
        kc: 0.68,
        targetEc: '1.0–1.3 dS/m',
        targetPh: '5.5–5.9',
        npkRatio: '18:10:20 + Chelated Fe-DTPA',
        targetVpd: '0.6–0.9 kPa',
        irrigationSchedule: 'Pulse arrow-stakes aiming for 15–20% gutter leachate to prevent salt buildup.',
        canopyManagement: 'Prune vegetative stolon runners weekly so assimilates build 3–4 fruiting crowns.',
        ipmProtocol: 'Release Phytoseiulus persimilis predatory mites against two-spotted spider mites.',
      },
      {
        id: 'flowering',
        name: 'Truss Bloom & Pollination',
        startDat: 32,
        endDat: 50,
        kc: 0.85,
        targetEc: '1.1–1.4 dS/m',
        targetPh: '5.6–6.0',
        npkRatio: '12:12:36 + Ca(NO3)2 + Boron',
        targetVpd: '0.6–0.9 kPa',
        irrigationSchedule: 'Steady pulse moisture; avoid EC > 1.6 dS/m to protect delicate white blossoms.',
        canopyManagement: 'Guide flower trusses cleanly over trough lips; keep bumblebee hive active at 18–22°C.',
        ipmProtocol: 'Maintain HAF airflow to keep flower sepals dry and suppress Botrytis cinerea spores.',
      },
      {
        id: 'fruiting',
        name: 'Berry Sizing & Sugar Load',
        startDat: 50,
        endDat: 70,
        kc: 0.96,
        targetEc: '1.2–1.5 dS/m',
        targetPh: '5.6–6.0',
        npkRatio: '8:12:42 + Potassium Sulfate + Ca',
        targetVpd: '0.7–1.0 kPa',
        irrigationSchedule: 'Peak pulse frequency during sunny midday; target 20–25% slab drainage fraction.',
        canopyManagement: 'Thin shaded lower leaves below gutter edge so hanging berries color evenly in air.',
        ipmProtocol: 'Scout hanging berry clusters daily; remove any bruised or gray-mold fruit immediately.',
      },
      {
        id: 'harvest',
        name: 'Peak Berry Harvest',
        startDat: 70,
        endDat: 90,
        kc: 0.82,
        targetEc: '1.1–1.4 dS/m',
        targetPh: '5.6–6.0',
        npkRatio: 'High-K Sugar Finish + Silicate',
        targetVpd: '0.7–1.0 kPa',
        irrigationSchedule: 'Cool-night differential (10–13°C) + balanced 1.3 dS/m feed drives 9–11°Brix sweetness.',
        canopyManagement: 'Harvest fully crimson berries with green calyx intact early morning into vented punnets.',
        ipmProtocol: 'Zero-residue biocontrol only; move harvested punnets to 1°C forced-air cooler within 1 hour.',
      },
    ],
  },
  'hydroponic-nft': {
    modelId: 'hydroponic-nft',
    cycleDays: 42,
    maxRootDepthCm: 14,
    maxLai: 3.1,
    targetYieldKgSqM: 6.8,
    stages: [
      {
        id: 'seedling',
        name: 'Nursery Plug',
        startDat: 0,
        endDat: 10,
        kc: 0.55,
        targetEc: '0.9–1.2 dS/m',
        targetPh: '5.6–5.9',
        npkRatio: 'Half-Strength Hydro A+B',
        targetVpd: '0.6–0.8 kPa',
        irrigationSchedule: 'Gentle continuous film (1.5 L/min per gully) wetting rockwool/oasis cubes.',
        canopyManagement: 'Seat 14-day lettuce seedlings in net-cups with 20 cm staggered spacing.',
        ipmProtocol: 'Sanitize troughs with H2O2 prior to loading; maintain UV-filtered sump.',
      },
      {
        id: 'vegetative',
        name: 'Rosette Expansion',
        startDat: 10,
        endDat: 22,
        kc: 0.85,
        targetEc: '1.4–1.7 dS/m',
        targetPh: '5.6–6.0',
        npkRatio: 'Full Vegetative Hydro A+B (NO3-N rich)',
        targetVpd: '0.7–1.0 kPa',
        irrigationSchedule: 'Continuous 1:40 slope film ensuring dissolved oxygen > 6.5 mg/L.',
        canopyManagement: 'Monitor root mat color (bright white fibrous roots); avoid trough light leaks.',
        ipmProtocol: 'Deploy blue/yellow sticky cards near intake vents for thrips/aphids.',
      },
      {
        id: 'flowering',
        name: 'Heart Formation',
        startDat: 22,
        endDat: 31,
        kc: 0.98,
        targetEc: '1.6–1.9 dS/m',
        targetPh: '5.7–6.0',
        npkRatio: 'Balanced Ca-Mg + Chelated Fe',
        targetVpd: '0.8–1.0 kPa',
        irrigationSchedule: 'Activate cooling foggers & fans if midday temp exceeds 26°C to stop tipburn.',
        canopyManagement: 'Ensure boundary-layer airflow over inner heart leaves for Calcium transport.',
        ipmProtocol: 'Keep EC stable; dump & refresh sump solution every 14 days.',
      },
      {
        id: 'fruiting',
        name: 'Head Bulking',
        startDat: 31,
        endDat: 37,
        kc: 1.0,
        targetEc: '1.7–2.0 dS/m',
        targetPh: '5.7–6.0',
        npkRatio: 'Hydro Finish + Potassium Silicate',
        targetVpd: '0.8–1.1 kPa',
        irrigationSchedule: 'Keep sump temperature < 22°C; maintain continuous recirculation.',
        canopyManagement: 'Inspect outer wrapper leaves for crisp turgor and zero bolting.',
        ipmProtocol: 'Beneficial Beauveria bassiana mist if humidity stays high.',
      },
      {
        id: 'harvest',
        name: 'Crisp Harvest',
        startDat: 37,
        endDat: 42,
        kc: 0.92,
        targetEc: '1.2–1.4 dS/m',
        targetPh: '5.8–6.0',
        npkRatio: 'Low-Nitrate Flush (24–48h)',
        targetVpd: '0.8–1.0 kPa',
        irrigationSchedule: 'Lower EC 48h pre-harvest to reduce leaf nitrate and maximize sweetness.',
        canopyManagement: 'Harvest whole 240–280 g heads early morning with roots intact or trimmed.',
        ipmProtocol: 'Clean gullies immediately after harvest before next batch.',
      },
    ],
  },
  'open-furrow': {
    modelId: 'open-furrow',
    cycleDays: 105,
    maxRootDepthCm: 50,
    maxLai: 3.4,
    targetYieldKgSqM: 11.2,
    stages: [
      {
        id: 'seedling',
        name: 'Mulch Transplant',
        startDat: 0,
        endDat: 20,
        kc: 0.45,
        targetEc: '1.3–1.6 dS/m',
        targetPh: '6.0–6.5',
        npkRatio: '19:19:19 + Phosphorus Root Dip',
        targetVpd: '0.7–1.0 kPa',
        irrigationSchedule: 'Short pulses to form lateral capillary bulb under silver-black mulch.',
        canopyManagement: 'Transplant at 45×40 cm zig-zag spacing through 30-micron mulch holes.',
        ipmProtocol: 'Silver mulch surface repels thrips & aphids; drench base with Trichoderma.',
      },
      {
        id: 'vegetative',
        name: 'Branching & V-Frame',
        startDat: 20,
        endDat: 40,
        kc: 0.78,
        targetEc: '1.6–2.0 dS/m',
        targetPh: '6.0–6.4',
        npkRatio: '19:19:19 + Micronutrient Mix',
        targetVpd: '0.8–1.2 kPa',
        irrigationSchedule: 'Soil-moisture Auto pulsing keeps clay-loam aerated without waterlogging.',
        canopyManagement: 'Remove early crown buds ("king flowers") at primary fork to build strong frame.',
        ipmProtocol: 'Spray botanical neem + spinosad rotation if thrips curl young apical leaves.',
      },
      {
        id: 'flowering',
        name: 'Bloom & Pollination',
        startDat: 40,
        endDat: 62,
        kc: 1.0,
        targetEc: '1.9–2.2 dS/m',
        targetPh: '6.0–6.4',
        npkRatio: '12:61:0 + Ca(NO3)2 + Boron',
        targetVpd: '0.9–1.2 kPa',
        irrigationSchedule: 'Even clay-loam capillary moisture prevents blossom-end rot on setting pods.',
        canopyManagement: 'Train 2–3 main stems along horizontal support stakes.',
        ipmProtocol: 'Scout undersides of leaves for broad mites; release predatory mites if needed.',
      },
      {
        id: 'fruiting',
        name: 'Pod Expansion',
        startDat: 62,
        endDat: 86,
        kc: 1.05,
        targetEc: '2.0–2.4 dS/m',
        targetPh: '6.0–6.4',
        npkRatio: '13:0:45 + Mg + Ca',
        targetVpd: '0.9–1.3 kPa',
        irrigationSchedule: 'Mulch cuts evaporation by 70%; deeper 35–45 cm pulsing matches taproot.',
        canopyManagement: 'Support heavy fruit-laden branches; thin shaded interior shoots.',
        ipmProtocol: 'Spore traps / sticky cards for fruit borer moths.',
      },
      {
        id: 'harvest',
        name: 'Color Break & Pick',
        startDat: 86,
        endDat: 105,
        kc: 0.85,
        targetEc: '2.0–2.3 dS/m',
        targetPh: '6.0–6.4',
        npkRatio: '0:0:50 + Calcium Finish',
        targetVpd: '1.0–1.3 kPa',
        irrigationSchedule: 'Maintain steady Field Capacity to keep pepper walls glossy and crack-free.',
        canopyManagement: 'Harvest full-sized glossy green or red/amber bell peppers weekly.',
        ipmProtocol: 'Harvest clean pods promptly; remove overripe culls from ridges.',
      },
    ],
  },
};

export function evaluateCropGrowth(modelId: FarmModelId, daysAfterTransplant: number): {
  stage: CultivationStagePlan;
  growthProgress: number;
  activeKc: number;
  activeRootDepthCm: number;
  lai: number;
} {
  const calendar = CULTIVATION_PLANS[modelId];
  const dat = Math.max(0, Math.min(calendar.cycleDays, daysAfterTransplant));
  const stage =
    calendar.stages.find((s) => dat >= s.startDat && dat <= s.endDat) ??
    calendar.stages[calendar.stages.length - 1];

  const growthProgress = Math.max(0.05, Math.min(1, dat / calendar.cycleDays));
  // Smooth FAO-56 interpolation across current stage
  const stageSpan = Math.max(1, stage.endDat - stage.startDat);
  const stageFrac = Math.max(0, Math.min(1, (dat - stage.startDat) / stageSpan));
  const idx = calendar.stages.indexOf(stage);
  const nextStage = calendar.stages[Math.min(calendar.stages.length - 1, idx + 1)];
  const activeKc = Number((stage.kc + (nextStage.kc - stage.kc) * stageFrac * 0.6).toFixed(2));

  // Root depth expands rapidly during seedling->flowering, plateaus by fruiting
  const rootCurve = Math.min(1, Math.pow(dat / (calendar.cycleDays * 0.62), 0.72));
  const activeRootDepthCm = Number(
    (8 + (calendar.maxRootDepthCm - 8) * rootCurve).toFixed(1),
  );

  // Leaf Area Index rises sigmoidally with vegetative growth
  const laiCurve = Math.min(1, Math.pow(dat / (calendar.cycleDays * 0.68), 0.85));
  const lai = Number((0.25 + (calendar.maxLai - 0.25) * laiCurve).toFixed(2));

  return { stage, growthProgress, activeKc, activeRootDepthCm, lai };
}

export function parseStageTargetEc(targetEc: string): {
  min: number;
  max: number;
  mid: number;
} {
  const matches = targetEc.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return { min: 1.4, max: 2.0, mid: 1.7 };
  const min = Number(matches[0]);
  const max = matches.length > 1 ? Number(matches[1]) : min;
  return {
    min,
    max,
    mid: Number(((min + max) / 2).toFixed(2)),
  };
}

export interface CropClimateEnvelope {
  modelId: FarmModelId;
  cropShortLabel: string;
  defaultSeason: SeasonId;
  defaultWeather: WeatherId;
  defaultClimateProfile: ClimateProfileId;
  defaultSolarHour: number;
  seasonLabel: string;
  photoperiodHours: number;
  ledWindow: readonly [number, number];
  co2Window: readonly [number, number];
  dayTempRange: readonly [number, number];
  nightTempRange: readonly [number, number];
  rhRange: readonly [number, number];
  vpdRange: readonly [number, number];
  dliRange: readonly [number, number];
  ventTempC: number;
  ventRhPct: number;
  shadeWm2: number;
  fanTempC: number;
  fanWm2: number;
  fogTempC: number;
  fogRhPct: number;
  ledParMin: number;
  hafRhPct: number;
  nightBlanketBelowC: number;
  rationale: string;
}

export const CROP_CLIMATE_ENVELOPES: Record<FarmModelId, CropClimateEnvelope> = {
  'polyhouse-drip': {
    modelId: 'polyhouse-drip',
    cropShortLabel: 'Tomato',
    defaultSeason: 'spring',
    defaultWeather: 'clear',
    defaultClimateProfile: 'balanced',
    defaultSolarHour: 10.0,
    seasonLabel: 'Spring · Mild Warm',
    photoperiodHours: 14,
    ledWindow: [6.0, 20.0],
    co2Window: [6.5, 17.5],
    dayTempRange: [22, 26],
    nightTempRange: [16, 18],
    rhRange: [60, 75],
    vpdRange: [0.8, 1.25],
    dliRange: [20, 26],
    ventTempC: 25.0,
    ventRhPct: 80,
    shadeWm2: 560,
    fanTempC: 27.5,
    fanWm2: 520,
    fogTempC: 28.5,
    fogRhPct: 62,
    ledParMin: 260,
    hafRhPct: 72,
    nightBlanketBelowC: 16.5,
    rationale: '10:00 Spring sun · 22–26°C day / 16–18°C night · 14h light · 20–26 DLI for truss set',
  },
  'strawberry-cocopeat': {
    modelId: 'strawberry-cocopeat',
    cropShortLabel: 'Strawberry',
    defaultSeason: 'winter',
    defaultWeather: 'clear',
    defaultClimateProfile: 'cool-dry',
    defaultSolarHour: 7.5,
    seasonLabel: 'Winter · Cool Rabi',
    photoperiodHours: 11.5,
    ledWindow: [6.5, 18.0],
    co2Window: [7.0, 16.5],
    dayTempRange: [18, 22],
    nightTempRange: [10, 13],
    rhRange: [60, 72],
    vpdRange: [0.6, 0.95],
    dliRange: [14, 18],
    ventTempC: 21.5,
    ventRhPct: 74,
    shadeWm2: 430,
    fanTempC: 23.5,
    fanWm2: 420,
    fogTempC: 25.5,
    fogRhPct: 55,
    ledParMin: 200,
    hafRhPct: 62,
    nightBlanketBelowC: 10.5,
    rationale: '07:30 Winter morning · 18–22°C day / 10–13°C cool night DIF · 11.5h short-day Brix window',
  },
  'hydroponic-nft': {
    modelId: 'hydroponic-nft',
    cropShortLabel: 'NFT Lettuce',
    defaultSeason: 'spring',
    defaultWeather: 'cloudy',
    defaultClimateProfile: 'cool-dry',
    defaultSolarHour: 8.5,
    seasonLabel: 'Spring · Diffused Cool',
    photoperiodHours: 16,
    ledWindow: [5.0, 21.0],
    co2Window: [6.0, 19.0],
    dayTempRange: [18, 22],
    nightTempRange: [14, 16],
    rhRange: [65, 78],
    vpdRange: [0.65, 1.0],
    dliRange: [14, 17],
    ventTempC: 22.0,
    ventRhPct: 78,
    shadeWm2: 390,
    fanTempC: 24.0,
    fanWm2: 380,
    fogTempC: 24.5,
    fogRhPct: 68,
    ledParMin: 230,
    hafRhPct: 65,
    nightBlanketBelowC: 13.5,
    rationale: '08:30 Diffused spring sky · 18–22°C anti-bolting cap · 16h LED photoperiod · tipburn misting',
  },
  'open-furrow': {
    modelId: 'open-furrow',
    cropShortLabel: 'Bell Pepper',
    defaultSeason: 'summer',
    defaultWeather: 'clear',
    defaultClimateProfile: 'balanced',
    defaultSolarHour: 13.0,
    seasonLabel: 'Summer · Warm Field',
    photoperiodHours: 13.5,
    ledWindow: [6.0, 19.5],
    co2Window: [6.5, 17.5],
    dayTempRange: [24, 28],
    nightTempRange: [18, 20],
    rhRange: [55, 75],
    vpdRange: [0.8, 1.3],
    dliRange: [22, 28],
    ventTempC: 27.0,
    ventRhPct: 82,
    shadeWm2: 620,
    fanTempC: 29.0,
    fanWm2: 580,
    fogTempC: 30.5,
    fogRhPct: 58,
    ledParMin: 250,
    hafRhPct: 72,
    nightBlanketBelowC: 18.0,
    rationale: '13:00 Summer sun · 24–28°C warm Capsicum envelope · 22–28 DLI · silver-mulch root cooling',
  },
};

export function classifyVpdStatus(
  vpdKpa: number,
  modelId?: FarmModelId,
): {
  label: 'Optimal' | 'High VPD' | 'Humid Risk';
  tone: 'optimal' | 'warn' | 'humid';
} {
  const env = modelId ? CROP_CLIMATE_ENVELOPES[modelId] : null;
  const maxVpd = env ? env.vpdRange[1] + 0.15 : 1.45;
  const minVpd = env ? Math.max(0.4, env.vpdRange[0] - 0.12) : 0.5;
  if (vpdKpa > maxVpd) return { label: 'High VPD', tone: 'warn' };
  if (vpdKpa < minVpd) return { label: 'Humid Risk', tone: 'humid' };
  return { label: 'Optimal', tone: 'optimal' };
}

export function classifyCropClimateFit(
  climate: PolyhouseClimateState,
  modelId: FarmModelId,
): {
  status: 'Optimal' | 'Watch' | 'Stress';
  summary: string;
  targetTempLabel: string;
} {
  const env = CROP_CLIMATE_ENVELOPES[modelId];
  const isDay = climate.solarElevationDeg > 2;
  const [tMin, tMax] = isDay ? env.dayTempRange : env.nightTempRange;
  const targetTempLabel = `${tMin}–${tMax}°C ${isDay ? 'day' : 'night'}`;
  const vpd = classifyVpdStatus(climate.vpdKpa, modelId);

  if (climate.tempC > tMax + 3.5) {
    return {
      status: 'Stress',
      summary: `Too warm for ${env.cropShortLabel} (${climate.tempC}°C > ${tMax}°C)`,
      targetTempLabel,
    };
  }
  if (climate.tempC < tMin - 3.5) {
    return {
      status: 'Stress',
      summary: `Too cold for ${env.cropShortLabel} (${climate.tempC}°C < ${tMin}°C)`,
      targetTempLabel,
    };
  }
  if (climate.tempC > tMax + 1.2 || climate.tempC < tMin - 1.2 || vpd.tone !== 'optimal') {
    return {
      status: 'Watch',
      summary:
        vpd.tone !== 'optimal'
          ? `${vpd.label} for ${env.cropShortLabel} (target ${env.vpdRange[0]}–${env.vpdRange[1]} kPa)`
          : `${climate.tempC > tMax ? 'Warm' : 'Cool'} drift vs ${targetTempLabel}`,
      targetTempLabel,
    };
  }
  return {
    status: 'Optimal',
    summary: `In ${env.cropShortLabel} sweet spot (${targetTempLabel})`,
    targetTempLabel,
  };
}

export function formatSolarClock(solarHour: number): string {
  const wrapped = ((solarHour % 24) + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.floor((wrapped - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function saturationVaporPressureKpa(tempC: number): number {
  return 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
}

const SEASON_PARAMS = {
  spring: { declinationDeg: 0, baseTempC: 23.8, ampTempC: 6.4, ambientDewC: 15.2, peakIrradiance: 760 },
  summer: { declinationDeg: 21.5, baseTempC: 27.5, ampTempC: 7.2, ambientDewC: 18.0, peakIrradiance: 850 },
  winter: { declinationDeg: -21.5, baseTempC: 18.6, ampTempC: 6.0, ambientDewC: 10.8, peakIrradiance: 620 },
} as const;

export const WEATHER_PARAMS: Record<
  WeatherId,
  {
    label: string;
    sunMult: number;
    outTempDelta: number;
    rhDelta: number;
    windMs: number;
    rainMmHr: number;
    cloudCoverPct: number;
  }
> = {
  clear: {
    label: 'Clear',
    sunMult: 1.0,
    outTempDelta: 0,
    rhDelta: 0,
    windMs: 2.2,
    rainMmHr: 0,
    cloudCoverPct: 14,
  },
  cloudy: {
    label: 'Cloudy',
    sunMult: 0.54,
    outTempDelta: -1.8,
    rhDelta: 12,
    windMs: 3.6,
    rainMmHr: 0,
    cloudCoverPct: 78,
  },
  rain: {
    label: 'Rain',
    sunMult: 0.28,
    outTempDelta: -4.0,
    rhDelta: 30,
    windMs: 5.8,
    rainMmHr: 18.5,
    cloudCoverPct: 96,
  },
  'hot-wind': {
    label: 'Hot Wind',
    sunMult: 1.06,
    outTempDelta: 4.6,
    rhDelta: -18,
    windMs: 7.8,
    rainMmHr: 0,
    cloudCoverPct: 10,
  },
};

export const CLIMATE_PROFILES: Record<
  ClimateProfileId,
  {
    label: string;
    ventTempC: number;
    ventRhPct: number;
    shadeWm2: number;
    fanTempC: number;
    fanWm2: number;
    fogTempC: number;
    fogRhPct: number;
    ledParMin: number;
    hafRhPct: number;
    nightBlanketBelowC: number;
    targetDliRange: readonly [number, number];
  }
> = {
  balanced: {
    label: 'Balanced',
    ventTempC: 24.5,
    ventRhPct: 84,
    shadeWm2: 500,
    fanTempC: 27.2,
    fanWm2: 460,
    fogTempC: 28.5,
    fogRhPct: 68,
    ledParMin: 240,
    hafRhPct: 70,
    nightBlanketBelowC: 17.5,
    targetDliRange: [18, 26],
  },
  propagation: {
    label: 'Propagate',
    ventTempC: 27.5,
    ventRhPct: 91,
    shadeWm2: 380,
    fanTempC: 29.2,
    fanWm2: 540,
    fogTempC: 25.0,
    fogRhPct: 78,
    ledParMin: 260,
    hafRhPct: 64,
    nightBlanketBelowC: 19.5,
    targetDliRange: [12, 18],
  },
  'cool-dry': {
    label: 'Cool-Dry',
    ventTempC: 22.8,
    ventRhPct: 75,
    shadeWm2: 600,
    fanTempC: 25.4,
    fanWm2: 410,
    fogTempC: 30.8,
    fogRhPct: 54,
    ledParMin: 210,
    hafRhPct: 60,
    nightBlanketBelowC: 15.5,
    targetDliRange: [20, 30],
  },
};

export function computePolyhouseClimate(
  state: SimulationState,
  lai: number,
  irrigationActive: boolean,
  simHours = 0,
  prevTempC?: number,
  dtHr?: number,
  liveWeather?: LiveWeatherSnapshot | null,
): PolyhouseClimateState {
  const isLive = Boolean(state.useLiveWeather && liveWeather);
  const rawHour =
    state.climateMode === 'midday'
      ? 13.0
      : state.climateMode === 'night'
        ? 22.5
        : state.solarHourOffset + simHours;
  const solarHour = Number((((rawHour % 24) + 24) % 24).toFixed(2));

  const season = SEASON_PARAMS[state.seasonId ?? 'summer'];
  const weather = WEATHER_PARAMS[state.weatherId ?? 'clear'];
  const cropEnv = CROP_CLIMATE_ENVELOPES[state.modelId] ?? CROP_CLIMATE_ENVELOPES['polyhouse-drip'];
  const profileId = state.climateProfileId ?? cropEnv.defaultClimateProfile;

  // Blend the selected crop's true physiological envelope with the chosen profile modifier
  const profileTempBias =
    profileId === 'propagation' ? 2.2 : profileId === 'cool-dry' ? -1.2 : 0;
  const profileRhBias =
    profileId === 'propagation' ? 8 : profileId === 'cool-dry' ? -5 : 0;
  const profileShadeMult =
    profileId === 'propagation' ? 0.8 : profileId === 'cool-dry' ? 1.05 : 1.0;

  const effVentTempC = cropEnv.ventTempC + profileTempBias;
  const effVentRhPct = Math.min(94, Math.max(66, cropEnv.ventRhPct + profileRhBias));
  const effShadeWm2 = Math.round(cropEnv.shadeWm2 * profileShadeMult);
  const effFanTempC = cropEnv.fanTempC + profileTempBias;
  const effFanWm2 = Math.round(cropEnv.fanWm2 * profileShadeMult);
  const effFogTempC = cropEnv.fogTempC + (profileId === 'propagation' ? -2.2 : profileId === 'cool-dry' ? 1.5 : 0);
  const effFogRhPct = Math.min(84, Math.max(48, cropEnv.fogRhPct + profileRhBias));
  const effLedParMin = cropEnv.ledParMin + (profileId === 'propagation' ? 25 : profileId === 'cool-dry' ? -15 : 0);
  const effHafRhPct = Math.min(80, Math.max(54, cropEnv.hafRhPct + (profileId === 'cool-dry' ? -4 : 0)));
  const effNightBlanketBelowC = cropEnv.nightBlanketBelowC + (profileId === 'propagation' ? 2.0 : profileId === 'cool-dry' ? -1.0 : 0);
  const [ledStartHr, ledEndHr] = cropEnv.ledWindow;
  const [co2StartHr, co2EndHr] = cropEnv.co2Window;

  const fallbackStation =
    REAL_WORLD_STATIONS.find((s) => s.id === state.stationId) ?? REAL_WORLD_STATIONS[0];
  const latDeg = isLive
    ? liveWeather!.latitude
    : (state.latitude ?? fallbackStation.latitude);
  const elevationM = isLive
    ? liveWeather!.elevationM
    : (state.elevationM ?? fallbackStation.elevationM);
  const pressureKpa = isLive
    ? liveWeather!.pressureKpa
    : barometricPressureFromElevationKpa(elevationM);
  const stationName = isLive ? liveWeather!.stationName : fallbackStation.name;

  // Astronomical Day-of-Year: exact today in Live mode, or seasonal solstice/equinox DOY in Lab mode
  const doy = isLive
    ? getDayOfYear()
    : state.seasonId === 'summer'
      ? 172
      : state.seasonId === 'winter'
        ? 355
        : 80;

  const ephemeris = computeSolarEphemeris(latDeg, doy, solarHour, elevationM);
  const solarElevationDeg = ephemeris.solarElevationDeg;

  const evalSolarAt = (hr: number) => {
    const ep = computeSolarEphemeris(latDeg, doy, hr, elevationM);
    return { elevDeg: ep.solarElevationDeg, baseWm2: ep.clearSkyGhiWm2 };
  };

  let solarWm2 = 0;
  let outsideTempC = 24;
  let outsideRhPct = 55;
  let windMs = 2.2;
  let rainMmHr = 0;
  let cloudCoverPct = 15;

  if (isLive && liveWeather) {
    const sampled = sampleLiveWeatherAtHour(liveWeather, solarHour);
    solarWm2 = sampled.solarWm2;
    outsideTempC = sampled.tempC;
    outsideRhPct = sampled.rhPct;
    windMs = sampled.windMs;
    rainMmHr = sampled.rainMmHr;
    cloudCoverPct = sampled.cloudCoverPct;
  } else {
    // Subtle passing cloud undulation when cloudy or rainy
    const cloudRipple =
      state.weatherId === 'cloudy'
        ? 0.88 + Math.sin(simHours * 2.1 + solarHour * 1.3) * 0.12
        : state.weatherId === 'rain'
          ? 0.92 + Math.cos(simHours * 2.7) * 0.08
          : 1.0;
    solarWm2 = Math.round(ephemeris.clearSkyGhiWm2 * weather.sunMult * cloudRipple);

    // Outdoor air temperature lags peak solar radiation (~14:30 peak, ~02:30 trough)
    // Latitude-aware baseline adjustment relative to subtropical 20°N reference
    const latTempAdj = -Math.max(0, Math.abs(latDeg) - 20) * 0.34;
    const elevTempAdj = -Math.max(0, elevationM - 300) * 0.0065; // Environmental lapse rate 6.5°C/km
    const thermalWave = Math.cos(((solarHour - 14.5) / 12) * Math.PI);
    outsideTempC = Number(
      (
        season.baseTempC +
        latTempAdj +
        elevTempAdj +
        weather.outTempDelta +
        season.ampTempC * thermalWave
      ).toFixed(1),
    );
    const esOut = saturationVaporPressureKpa(outsideTempC);
    const eaOutBase = saturationVaporPressureKpa(season.ambientDewC + latTempAdj * 0.65);
    const baseRhOut = (eaOutBase / esOut) * 100;
    outsideRhPct = Math.round(Math.max(18, Math.min(96, baseRhOut + weather.rhDelta)));

    windMs = Number(
      Math.max(0.4, weather.windMs + Math.sin(simHours * 3.4 + solarHour) * 0.55).toFixed(1),
    );
    rainMmHr = weather.rainMmHr;
    cloudCoverPct = Math.round(
      Math.max(5, Math.min(100, weather.cloudCoverPct + Math.sin(simHours * 1.7) * 5)),
    );
  }

  const outsidePar = Math.round(solarWm2 * 2.04); // 45% PAR fraction * 4.57 µmol/J ≈ 2.04 µmol/W
  const outPsych = computePsychrometrics(outsideTempC, outsideRhPct, pressureKpa);
  const eaOut = outPsych.eaKpa;

  const isOpenField = state.modelId === 'open-furrow';
  const isNightScreenWindow = solarElevationDeg <= 2.0;

  // Automatic setpoints driven by selected crop's physiological envelope + ClimateProfile modifier
  const shadeActive = isOpenField
    ? false
    : state.autoClimate
      ? solarWm2 > effShadeWm2 ||
        (isNightScreenWindow && outsideTempC < effNightBlanketBelowC)
      : Boolean(state.shadeOverride);

  // Shade screen closed during night cold acts as an Aluminet energy thermal curtain
  const thermalBlanketActive = !isOpenField && shadeActive && isNightScreenWindow;

  const ventOpen = isOpenField
    ? true
    : state.autoClimate
      ? rainMmHr > 0
        ? outsideTempC > effVentTempC + 2.5
        : outsideTempC > effVentTempC ||
          solarWm2 > effShadeWm2 * 0.64 ||
          outsideRhPct > effVentRhPct
      : Boolean(state.ventOverride);

  const fansActive = isOpenField
    ? false
    : state.autoClimate
      ? outsideTempC > effFanTempC || solarWm2 > effFanWm2
      : Boolean(state.fanOverride);

  const foggerActive = isOpenField
    ? false
    : state.autoClimate
      ? outsideTempC > effFogTempC && outsideRhPct < effFogRhPct && lai > 0.6
      : Boolean(state.foggerOverride);

  const growLightActive = isOpenField
    ? false
    : state.autoClimate
      ? outsidePar < effLedParMin && solarHour >= ledStartHr && solarHour <= ledEndHr
      : Boolean(state.growLightOverride);

  const hafActive = isOpenField
    ? false
    : state.autoClimate
      ? !fansActive && (outsideRhPct > effHafRhPct || solarWm2 > 140 || thermalBlanketActive)
      : Boolean(state.hafOverride);

  // Commercial CO2 enrichment runs during crop-specific photosynthetic window when vents/fans are shut
  const co2DosingActive = isOpenField
    ? false
    : state.autoClimate
      ? !ventOpen && !fansActive && solarHour >= co2StartHr && solarHour <= co2EndHr && lai > 0.5
      : Boolean(state.co2Override);

  // Canopy-level Photosynthetically Active Radiation (PAR)
  const glazingTrans = isOpenField ? 1.0 : 0.84;
  const shadeTrans = shadeActive && !thermalBlanketActive ? 0.5 : 1.0;
  const growLightPar = growLightActive ? 185 : 0;
  const parUmol = Math.round(outsidePar * glazingTrans * shadeTrans + growLightPar);

  // Integrate Daily Light Integral (mol m-2 d-1) from crop photoperiod start up to current solarHour
  let dliMolSqM = 0;
  const startHr = Math.min(5.0, ledStartHr);
  const endHr = Math.max(startHr, solarHour);
  const stepHr = 0.5;
  for (let h = startHr; h < endHr; h += stepHr) {
    const sampleSolar = evalSolarAt(Math.min(24, h + stepHr * 0.5));
    const sOutPar = sampleSolar.baseWm2 * weather.sunMult * 1.94;
    const sShade =
      !isOpenField &&
      (state.autoClimate ? sampleSolar.baseWm2 * weather.sunMult > effShadeWm2 : Boolean(state.shadeOverride))
        ? 0.5
        : 1.0;
    const sLed =
      !isOpenField &&
      (state.autoClimate
        ? sOutPar < effLedParMin && h >= ledStartHr && h <= ledEndHr
        : Boolean(state.growLightOverride))
        ? 185
        : 0;
    const stepPar = sOutPar * glazingTrans * sShade + sLed;
    dliMolSqM += stepPar * 0.0036 * stepHr;
  }
  dliMolSqM = Number(dliMolSqM.toFixed(1));

  // Equilibrium greenhouse thermal balance + first-order structural thermal inertia ODE (dT/dt)
  let eqTempC = outsideTempC;
  if (!isOpenField) {
    const solarHeatGain = (solarWm2 / 820) * (shadeActive && !thermalBlanketActive ? 2.4 : 6.4);
    const roofInsulationGain = thermalBlanketActive ? 2.95 : 1.05;
    const ledHeatGain = growLightActive ? 0.55 : 0;
    eqTempC += roofInsulationGain + solarHeatGain + ledHeatGain;

    if (ventOpen) eqTempC -= 1.35 + (solarWm2 / 820) * 1.15;
    if (fansActive) eqTempC -= 1.55 + (solarWm2 / 820) * 1.25;
    if (foggerActive) {
      const preFogEs = saturationVaporPressureKpa(eqTempC);
      const preFogRh = Math.min(95, (eaOut / preFogEs) * 100);
      const dryHeadroom = Math.max(0.12, (100 - preFogRh) / 62);
      eqTempC -= (1.1 + (solarWm2 / 820) * 2.6) * dryHeadroom;
    }

    // Wind convective cooling across the polyfilm cladding
    eqTempC -= Math.max(0, windMs - 2.2) * (ventOpen ? 0.24 : 0.12);

    // Wet-bulb lower bound using exact Stull psychrometric wet-bulb temperature
    eqTempC = Math.max(outPsych.wetBulbC + 0.9, eqTempC);
  }

  let tempC = eqTempC;
  if (typeof prevTempC === 'number' && typeof dtHr === 'number' && dtHr > 0) {
    const tauHr = isOpenField ? 0.25 : fansActive ? 0.42 : ventOpen ? 0.65 : 1.15;
    const relax = 1 - Math.exp(-dtHr / tauHr);
    tempC = prevTempC + (eqTempC - prevTempC) * relax;
  }

  // Pad-to-fan axial microclimate gradient: HAF fans homogenize the temperature pocket
  const padCoolingDelta = isOpenField
    ? 0
    : fansActive
      ? 1.5 + Math.max(0, (100 - outsideRhPct) * 0.025)
      : !ventOpen
        ? 0.5 + (solarWm2 / 850) * 0.9
        : 0.35;
  const hafMixingFactor = hafActive ? 0.42 : 1.0;
  const halfSpan = padCoolingDelta * 0.5 * hafMixingFactor;
  const padSideTempC = Number((tempC - halfSpan).toFixed(1));
  const fanSideTempC = Number((tempC + halfSpan).toFixed(1));

  // Indoor water vapor pressure balance (outside vapor + transpiration + irrigation + foggers + HAF/vent mix)
  let eaIn = eaOut + lai * 0.065;
  if (irrigationActive) eaIn += 0.055;
  if (!isOpenField && foggerActive) {
    eaIn += 0.34 + (solarWm2 / 820) * 0.18;
  }
  if (!isOpenField && fansActive && !foggerActive) {
    eaIn -= (eaIn - eaOut) * 0.45;
  }
  if (!isOpenField && ventOpen) {
    eaIn -= (eaIn - eaOut) * (0.28 + Math.min(0.25, windMs * 0.03));
  }
  if (!isOpenField && hafActive && !foggerActive) {
    eaIn -= (eaIn - eaOut) * 0.08;
  }

  const esIn = saturationVaporPressureKpa(tempC);
  const clampedEa = Math.min(esIn * 0.94, Math.max(esIn * 0.25, eaIn));
  const rhPct = Math.round((clampedEa / esIn) * 100);
  const inPsych = computePsychrometrics(tempC, rhPct, pressureKpa);
  const vpdKpa = inPsych.vpdKpa;
  const dewPointC = inPsych.dewPointC;

  // Indoor CO2 mass balance (photosynthetic drawdown vs night respiration + active CO2 enrichment dosing)
  const uptake = (parUmol / 1100) * lai * 24;
  const respiration = parUmol < 80 ? 55 + lai * 8 : 12;
  const airExchangeMix = isOpenField
    ? 1.0
    : fansActive && ventOpen
      ? 0.9
      : fansActive || ventOpen
        ? 0.7
        : 0.2;
  const baseAmbientCo2 = co2DosingActive
    ? ventOpen || fansActive
      ? 475 // Venting purges dosed CO2 quickly
      : 920
    : 420;
  const unmixedCo2 = baseAmbientCo2 - uptake + respiration;
  const co2Ppm = Math.round(420 + (unmixedCo2 - 420) * (1 - airExchangeMix * 0.82));

  // Glazing film temperature rises sharply under night thermal blanket, cutting condensation drip
  const blanketWarmBias = thermalBlanketActive ? 2.4 : 0;
  const glazingTempC = isOpenField
    ? outsideTempC + 4
    : outsideTempC + (tempC - outsideTempC) * 0.34 + blanketWarmBias;
  const dewDepression = dewPointC - glazingTempC;
  const condensationGhr = isOpenField
    ? 0
    : Number(
        Math.max(
          0,
          (dewDepression > -0.4 ? (dewDepression + 0.4) * 34 : 0) +
            (rhPct >= 86 ? (rhPct - 86) * 2.8 : 0) * (hafActive ? 0.72 : 1.0),
        ).toFixed(1),
      );

  return {
    solarHour,
    solarElevationDeg,
    solarWm2,
    outsideTempC,
    outsideRhPct,
    dewPointC,
    tempC: Number(tempC.toFixed(1)),
    rhPct,
    vpdKpa,
    parUmol,
    co2Ppm,
    ventOpen,
    shadeActive,
    fansActive,
    foggerActive,
    growLightActive,
    condensationGhr,
    cloudCoverPct,
    windMs,
    rainMmHr,
    hafActive,
    co2DosingActive,
    thermalBlanketActive,
    dliMolSqM,
    padSideTempC,
    fanSideTempC,
    pressureKpa: inPsych.pressureKpa,
    wetBulbC: inPsych.wetBulbC,
    enthalpyKjKg: inPsych.enthalpyKjKg,
    humidityRatioGKg: inPsych.humidityRatioGKg,
    solarAzimuthDeg: ephemeris.solarAzimuthDeg,
    airMass: ephemeris.airMass,
    isLiveWeather: isLive,
    stationName,
  };
}

export function parseStageTargetPh(targetPh: string): { min: number; max: number; mid: number } {
  const matches = targetPh.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return { min: 5.8, max: 6.2, mid: 6.0 };
  const min = Number(matches[0]);
  const max = matches.length > 1 ? Number(matches[1]) : min;
  return {
    min,
    max,
    mid: Number(((min + max) / 2).toFixed(2)),
  };
}

/**
 * Delegates directly to the mechanistic Farquhar–von Caemmerer–Berry (1980) + Medlyn (2011) C3 engine.
 */
export function computePhotosynthesisUmol(
  modelId: FarmModelId,
  parUmol: number,
  co2Ppm: number,
  tempC: number,
  vpdKpa: number,
  lai: number,
  stressFactor: number,
): number {
  const res = computeFvcbPhotosynthesis({
    modelId,
    parUmol,
    co2Ppm,
    leafTempC: tempC,
    vpdKpa,
    lai,
    waterStressFactor: stressFactor,
  });
  return res.canopyAnUmol;
}
