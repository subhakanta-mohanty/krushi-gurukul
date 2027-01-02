export type ViewMode = 'polyhouse' | 'soil' | 'moisture';

export type NavSection = 'labs' | 'photosynthesis' | 'plan' | 'guide' | 'models';

export type FarmModelId =
  | 'polyhouse-drip'
  | 'strawberry-cocopeat'
  | 'hydroponic-nft'
  | 'open-furrow';

export type SoilTypeId = 'sandy-loam' | 'silty-loam' | 'clay-loam';

export type DripMode = 'on' | 'auto' | 'off';

export type FertigationMode = 'auto' | 'feed' | 'flush';

export type ClimateMode = 'diurnal' | 'night' | 'midday';

export type SeasonId = 'spring' | 'summer' | 'winter';

export type WeatherId = 'clear' | 'cloudy' | 'rain' | 'hot-wind';

export type ClimateProfileId = 'balanced' | 'propagation' | 'cool-dry';

export type CameraPreset =
  | 'isometric'
  | 'panorama'
  | 'interior'
  | 'walkthrough'
  | 'sky-sun'
  | 'crop-macro'
  | 'utility'
  | 'weather'
  | 'warehouse'
  | 'warehouse-inside'
  | 'warehouse-grading'
  | 'warehouse-walk'
  | 'photosynthesis'
  | 'profile'
  | 'topdown';

export type InteractiveBoardId =
  | 'mcc-panel'
  | 'climate-plc'
  | 'fpo-scada'
  | 'fpo-scale'
  | 'lorawan-gateway';

export type FpoDoorId =
  | 'cold-blast'
  | 'staff-entry'
  | 'bay-1'
  | 'bay-2'
  | 'internal-partition';

export type FpoDoorMode = 'auto' | 'open' | 'closed';

export interface FpoDoorSnapshot {
  mode: FpoDoorMode;
  doors: Record<FpoDoorId, { open: boolean; openFrac: number; manualOverride: boolean | null }>;
}

export interface LiveTelemetrySample {
  ts: string;
  tempC: number;
  rhPct: number;
  vpdKpa: number;
  solarKw: number;
  loadKw: number;
  coldTempC: number;
  coldLoadKw: number;
  storedKg: number;
  ecDsM: number;
}

export type HealthState = 'OPTIMAL' | 'OVER-SATURATED' | 'DRY STRESS';

export type CropStageId =
  | 'seedling'
  | 'vegetative'
  | 'flowering'
  | 'fruiting'
  | 'harvest';

export interface CultivationStagePlan {
  id: CropStageId;
  name: string;
  startDat: number;
  endDat: number;
  kc: number;
  targetEc: string;
  targetPh: string;
  npkRatio: string;
  targetVpd: string;
  irrigationSchedule: string;
  canopyManagement: string;
  ipmProtocol: string;
}

export interface PolyhouseClimateState {
  solarHour: number; // 0..24 local solar clock
  solarElevationDeg: number; // -90..89 degrees above horizon
  solarWm2: number; // outside global shortwave irradiance
  outsideTempC: number;
  outsideRhPct: number;
  dewPointC: number;
  tempC: number;
  rhPct: number;
  vpdKpa: number;
  parUmol: number;
  co2Ppm: number;
  ventOpen: boolean;
  shadeActive: boolean;
  fansActive: boolean;
  foggerActive: boolean;
  growLightActive: boolean;
  condensationGhr: number; // Film condensation mass flux (g m-2 hr-1)
  cloudCoverPct: number; // Sky cloud cover (0-100%)
  windMs: number; // Exterior wind speed (m/s)
  rainMmHr: number; // Exterior rainfall intensity (mm/hr)
  hafActive: boolean; // Overhead horizontal airflow stirring fans
  co2DosingActive: boolean; // Greenhouse CO2 enrichment dosing valve
  thermalBlanketActive: boolean; // Night closed-screen thermal retention mode
  dliMolSqM: number; // Cumulative Daily Light Integral (mol m-2 d-1)
  padSideTempC: number; // Front cooling pad microclimate temp (°C)
  fanSideTempC: number; // Rear exhaust fan microclimate temp (°C)
  pressureKpa?: number; // Local barometric pressure (kPa)
  wetBulbC?: number; // Stull wet-bulb temperature (°C)
  enthalpyKjKg?: number; // Moist air specific enthalpy (kJ/kg dry air)
  humidityRatioGKg?: number; // Mixing ratio W (g H2O / kg dry air)
  solarAzimuthDeg?: number; // Astronomical solar azimuth (deg clockwise from N)
  airMass?: number; // Kasten-Young optical air mass
  isLiveWeather?: boolean; // True when synced to live Open-Meteo WMO station
  stationName?: string; // Active real-world geographic station label
}

export interface SoilHydraulicProfile {
  id: SoilTypeId;
  name: string;
  pwpPct: number; // Permanent Wilting Point (% VWC)
  fcPct: number; // Field Capacity (% VWC)
  satPct: number; // Saturation (% VWC)
  thetaR: number; // Residual water content (% VWC)
  thetaS: number; // Saturated water content (% VWC)
  vgAlphaCmInv: number; // van Genuchten alpha (cm^-1)
  vgN: number; // van Genuchten pore distribution n (> 1)
  kSatCmHr: number; // Saturated hydraulic conductivity (cm/hr)
  lateralSpread: number; // Ratio of horizontal to vertical wetting bulb spread
  sandPct: number;
  siltPct: number;
  clayPct: number;
  bulkDensityGCm3: number;
  horizonRatios: readonly [number, number, number]; // O/Ap, B1, B2 thickness shares
  description: string;
}

export interface SimulationState {
  mode: ViewMode;
  flow: number; // L/H per emitter (0.5 - 5.0)
  depth: number; // Visual cutaway slice depth in CM (15 - 60)
  soilType: SoilTypeId;
  dripMode: DripMode;
  pulseIrrigation: boolean; // Cycle emitters 10m ON / 20m SOAK to boost lateral spread
  autoMadPct: number; // Readily Available Water trigger threshold (30-85%)
  fertigationMode: FertigationMode; // Stage Auto, Custom Feed EC, or Pure-Water Salt Flush
  targetEc: number; // Custom nutrient dosing target EC (0.8 - 3.2 dS/m)
  climateMode: ClimateMode;
  seasonId: SeasonId;
  weatherId: WeatherId;
  climateProfileId: ClimateProfileId;
  solarHourOffset: number; // Starting clock hour (0..24) when in diurnal mode
  autoClimate: boolean;
  ventOverride: boolean;
  shadeOverride: boolean;
  fanOverride: boolean;
  foggerOverride: boolean;
  growLightOverride: boolean;
  hafOverride: boolean;
  co2Override: boolean;
  isPlaying: boolean;
  simSpeed: 1 | 5 | 20;
  showSensors: boolean;
  showRoots: boolean;
  modelId: FarmModelId;
  stationId?: string; // Active geographic weather station ID
  latitude?: number; // Farm site latitude (deg N)
  longitude?: number; // Farm site longitude (deg E)
  elevationM?: number; // Site altitude above sea level (m)
  useLiveWeather?: boolean; // Sync ambient weather to live Open-Meteo WMO telemetry
}

export interface HistoryPoint {
  t: number; // sim hours
  top: number;
  loam: number;
  sub: number;
  infil?: number;
  et?: number;
  drain?: number;
  ec?: number;
  photo?: number;
  par?: number;
  dli?: number;
  nitrateG?: number;
}

export interface ClimateHistoryPoint {
  t: number; // sim hours
  solarHour: number;
  tempC: number;
  outsideTempC: number;
  rhPct: number;
  vpdKpa: number;
  parUmol: number;
}

export interface PhysicsSnapshot {
  simHours: number;
  daysAfterTransplant: number;
  gddAccum: number; // Cumulative Growing Degree Days (°C·day above crop base temp)
  rainHarvestLiters: number; // Cumulative roof rainwater harvested into exterior tank
  cisternRefillLiters?: number; // Manual reserve water added via Refill Tank action
  cropStage: CropStageId;
  cropStageLabel: string;
  growthProgress: number; // 0..1 across full crop cycle
  activeKc: number;
  activeRootDepthCm: number;
  lai: number; // Leaf Area Index
  biomassKgSqM: number; // Accumulated fresh yield / biomass estimate
  climate: PolyhouseClimateState;
  irrigationActive: boolean;
  pulsePhase: 'steady' | 'pulse-on' | 'pulse-soak';
  activeTargetEc: number;
  autoTriggerVwc: number;
  topsoilVwc: number; // % VWC (0-15 cm)
  loamVwc: number; // % VWC (15-36 cm)
  subsoilVwc: number; // % VWC (36-60 cm)
  matricKpa: number; // Tensiometer matric potential (negative kPa)
  ecDsM: number; // Root-zone bulk EC (dS/m)
  topsoilEc: number; // Surface EC (0-15 cm, dS/m)
  loamEc: number; // Root-zone EC (15-36 cm, dS/m)
  subsoilEc: number; // Deep horizon EC (36-60 cm, dS/m)
  infiltrationMmHr: number;
  etMmHr: number;
  drainageMmHr: number;
  appliedLiters: number;
  leachedLiters: number;
  leachedNitrateG: number;
  efficiencyPct: number;
  solarKw: number;
  powerDrawKw: number;
  cisternLevelPct: number;
  transferPumpActive?: boolean; // Automatic pond-to-cistern submersible refill motor (float-switch controlled)
  boosterInterlockTripped?: boolean; // Low-water dry-run cutout protecting booster pump
  rootOxygenPct: number; // Root-zone O2 pore saturation (25-100%)
  rootPh: number; // Active root-zone pH
  photosynthesisUmol: number; // Canopy net CO2 assimilation (umol m-2 s-1)
  calciumStatus: 'Optimal' | 'Low Ca Flow' | 'High Salt';
  healthState: HealthState;
  et0MmHr?: number; // FAO-56 Penman-Monteith reference ET0 (mm/hr)
  netRadWm2?: number; // Canopy net radiation Rn (W/m²)
  feddesKs?: number; // Feddes (1978) root-water uptake stress coefficient (0..1)
  darcyFluxTopLoamMmHr?: number; // 1D Richards flux topsoil -> loam (mm/hr)
  darcyFluxLoamSubMmHr?: number; // 1D Richards flux loam -> subsoil (mm/hr)
  history: HistoryPoint[];
  climateHistory: ClimateHistoryPoint[];
}

export interface ComparisonBaseline {
  label: string;
  soilName: string;
  dripMode: DripMode;
  efficiencyPct: number;
  drainageMmHr: number;
  leachedNitrateG: number;
  biomassKgSqM: number;
  loamVwc: number;
  historySnapshot: HistoryPoint[];
}

export type SensorCategory =
  | 'soil'
  | 'climate'
  | 'weather'
  | 'canopy'
  | 'fertigation'
  | 'gateway';

export interface SensorMetricItem {
  label: string;
  value: string;
  tone?: 'nominal' | 'warn' | 'alert';
}

export interface SensorNodeTelemetry {
  id: string;
  label: string;
  zone: string;
  depthCm: number;
  moisturePct: number;
  matricKpa: number;
  ecDsM: number;
  tempC: number;
  category?: SensorCategory;
  status?: 'Optimal' | 'Watch' | 'Stress';
  rssiDbm?: number;
  batteryPct?: number;
  primaryLabel?: string;
  primaryValue?: string;
  primaryUnit?: string;
  gaugePct?: number;
  optimalMinPct?: number;
  optimalMaxPct?: number;
  trendDelta?: string;
  sparkline?: number[];
  metrics?: SensorMetricItem[];
}

export interface PlantTelemetry {
  id: string;
  bedIndex: number; // 1..4
  slotIndex: number; // 1..6 (1 = exhaust fan side, 6 = cooling pad side)
  cropName: string;
  stageLabel: string;
  growthPct: number;
  heightCm: number;
  leafTranspirationGhr: number;
  stomatalConductanceMmol: number;
  qualityMetricLabel: string;
  qualityMetricValue: string;
  turgorStatus: 'Turgid' | 'Mild Stress' | 'Saturated';
}

export interface QAMessage {
  id: string;
  author: string;
  timestamp: string;
  body: string;
  pinned?: boolean;
  isUser?: boolean;
  isAdvisor?: boolean;
}

export interface FarmModelPreset {
  id: FarmModelId;
  unitCode: string;
  shortName: string;
  title: string;
  cropType: string;
  cycleDays: number;
  cropKc: number;
  rootDepthCm: number;
  emitterSpacing: string;
  emittersPerSqM: number;
  defaultFlow: number;
  defaultDepth: number;
  defaultSoilType: SoilTypeId;
  defaultMode: ViewMode;
  defaultPulse?: boolean;
  defaultClimateProfile?: ClimateProfileId;
  defaultSeason?: SeasonId;
  defaultWeather?: WeatherId;
  defaultSolarHour?: number;
  photoperiodLabel?: string;
  growingMediumLabel: string;
  climateSweetSpot: string;
  fertigationSummary: string;
  coldChainSummary: string;
  mediaPrep: string;
  targetYieldKgSqM: number;
  description: string;
}
