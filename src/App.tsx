import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { ClassroomViewport } from './components/ClassroomViewport';
import { LabControlsCard } from './components/LabControlsCard';
import { ClassroomQACard } from './components/ClassroomQACard';
import { ScientificLabPanel } from './components/ScientificLabPanel';
import { ScientificOverlayOptions } from './simulation/advancedAgronomy';
import { computeAdvancedAgronomy } from './simulation/advancedAgronomy';
import { CaretakerPanel } from './components/CaretakerPanel';
import { CustomControlRecipe, GuideFixActionId } from './data/guidePlaybookData';
import {
  fetchLiveStationWeather,
  LiveWeatherSnapshot,
  REAL_WORLD_STATIONS,
  RealWorldStation,
} from './simulation/realWorldWeather';
import {
  CaretakerCameraMode,
  CaretakerMode,
  CaretakerState,
  CaretakerTaskId,
  createInitialCaretakerState,
  getCaretakerTaskDef,
  getEmergencyTask,
  pickNextAutoTask,
  PolyhouseDoorMode,
} from './simulation/caretakerSystem';
import { WarehousePanel } from './components/WarehousePanel';
import {
  FleetTelemetrySnapshot,
  TransportVehicleId,
} from './scene/transportVehicles3D';
import type { FleetActionRequest } from './components/ClassroomViewport';
import {
  applyAutoSetup,
  CROP_COLD_CHAIN_PROFILES,
  createInitialWarehouseState,
  dispatchBatch,
  harvestTomatoBatch,
  sanitizeWarehouseState,
  stepWarehousePhysics,
  syncWarehouseForCrop,
  WarehouseState,
} from './simulation/postHarvestPhysics';
import {
  CultivationPlanView,
  DataAndSoilGuideView,
  FarmModelsView,
} from './components/SecondaryViews';
import { PhotosynthesisTopicView } from './components/PhotosynthesisTopicView';
import { Microscope3DModal, MicroscopeSpecimenId } from './components/Microscope3DModal';
import { SystemsLedgerView } from './components/SystemsLedgerView';
import { ExperimentsAndRotationView } from './components/ExperimentsAndRotationView';
import { computeExternalPhotosynthesis } from './simulation/externalPhotosynthesis';
import {
  BiocontrolState,
  buildLabReportCsv,
  CameraBookmark,
  computeMicrogridAndEconomics,
  computePestDiseaseMetrics,
  DEFAULT_BIOCONTROL,
  LabChallengeId,
} from './simulation/farmSystemsSuite';
import {
  FARM_MODEL_PRESETS,
  INITIAL_QA_MESSAGES,
  getScientificDiagnosis,
} from './data/agronomyData';
import {
  CROP_CLIMATE_ENVELOPES,
  CULTIVATION_PLANS,
  formatSolarClock,
} from './simulation/cropCultivation';
import {
  createInitialPhysics,
  rebasePhysicsForSoil,
  refillCistern,
  setCropDay,
  stepSoilPhysics,
  syncInstantFluxes,
} from './simulation/soilPhysics';
import {
  CameraPreset,
  ClimateMode,
  ClimateProfileId,
  ComparisonBaseline,
  DripMode,
  FarmModelId,
  FertigationMode,
  LiveTelemetrySample,
  NavSection,
  PhysicsSnapshot,
  PlantTelemetry,
  QAMessage,
  SeasonId,
  SensorNodeTelemetry,
  SimulationState,
  SoilTypeId,
  ViewMode,
  WeatherId,
} from './types/classroom';

const STORAGE_KEY = 'krushi-gurukul-polyhouse-v4';
const WAREHOUSE_STORAGE_KEY = 'krushi-gurukul-warehouse-v1';
const BOOKMARKS_STORAGE_KEY = 'krushi-gurukul-bookmarks-v1';

type CompanionTab = 'controls' | 'charts' | 'warehouse' | 'guide';

interface PersistedLabState {
  simState: SimulationState;
  messages: QAMessage[];
  physics?: PhysicsSnapshot;
  baseline?: ComparisonBaseline | null;
}

function isValidPhysicsSnapshot(raw: unknown): raw is PhysicsSnapshot {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Partial<PhysicsSnapshot>;
  return (
    typeof p.simHours === 'number' &&
    Number.isFinite(p.simHours) &&
    typeof p.daysAfterTransplant === 'number' &&
    Number.isFinite(p.daysAfterTransplant) &&
    typeof p.loamVwc === 'number' &&
    typeof p.topsoilVwc === 'number' &&
    typeof p.subsoilVwc === 'number' &&
    typeof p.ecDsM === 'number' &&
    typeof p.rootPh === 'number' &&
    typeof p.appliedLiters === 'number' &&
    typeof p.leachedLiters === 'number' &&
    Boolean(p.climate && typeof p.climate.tempC === 'number' && typeof p.climate.vpdKpa === 'number') &&
    Array.isArray(p.history) &&
    p.history.length > 0 &&
    Array.isArray(p.climateHistory) &&
    p.climateHistory.length > 0
  );
}

function isValidBaseline(raw: unknown): raw is ComparisonBaseline {
  if (!raw || typeof raw !== 'object') return false;
  const b = raw as Partial<ComparisonBaseline>;
  return (
    typeof b.label === 'string' &&
    typeof b.efficiencyPct === 'number' &&
    typeof b.loamVwc === 'number' &&
    Array.isArray(b.historySnapshot)
  );
}

const DEFAULT_SIM_STATE: SimulationState = {
  mode: 'polyhouse',
  flow: 2.4,
  depth: 30,
  soilType: 'silty-loam',
  dripMode: 'on',
  pulseIrrigation: false,
  autoMadPct: 50,
  fertigationMode: 'auto',
  targetEc: 1.8,
  climateMode: 'diurnal',
  seasonId: 'spring',
  weatherId: 'clear',
  climateProfileId: 'balanced',
  solarHourOffset: 10.0,
  autoClimate: true,
  ventOverride: false,
  shadeOverride: false,
  fanOverride: false,
  foggerOverride: false,
  growLightOverride: false,
  hafOverride: false,
  co2Override: false,
  isPlaying: true,
  simSpeed: 1,
  showSensors: true,
  showRoots: true,
  modelId: 'polyhouse-drip',
  stationId: REAL_WORLD_STATIONS[0].id,
  latitude: REAL_WORLD_STATIONS[0].latitude,
  longitude: REAL_WORLD_STATIONS[0].longitude,
  elevationM: REAL_WORLD_STATIONS[0].elevationM,
  useLiveWeather: false,
};

const COMPANION_TABS: Array<{ id: CompanionTab; label: string }> = [
  { id: 'controls', label: 'Controls' },
  { id: 'charts', label: 'Charts' },
  { id: 'warehouse', label: 'Storage' },
  { id: 'guide', label: 'Guide' },
];

function sanitizeSimState(raw?: Partial<SimulationState>): SimulationState {
  const validModes: ViewMode[] = ['polyhouse', 'soil', 'moisture'];
  const validSoils: SoilTypeId[] = ['sandy-loam', 'silty-loam', 'clay-loam'];
  const validModels: FarmModelId[] = [
    'polyhouse-drip',
    'strawberry-cocopeat',
    'hydroponic-nft',
    'open-furrow',
  ];
  const validSpeeds: Array<1 | 5 | 20> = [1, 5, 20];
  const validDripModes: DripMode[] = ['on', 'auto', 'off'];
  const validFertModes: FertigationMode[] = ['auto', 'feed', 'flush'];
  const validClimates: ClimateMode[] = ['diurnal', 'night', 'midday'];
  const validSeasons: SeasonId[] = ['spring', 'summer', 'winter'];
  const validWeathers: WeatherId[] = ['clear', 'cloudy', 'rain', 'hot-wind'];
  const validProfiles: ClimateProfileId[] = ['balanced', 'propagation', 'cool-dry'];

  return {
    mode: raw?.mode && validModes.includes(raw.mode) ? raw.mode : DEFAULT_SIM_STATE.mode,
    flow:
      typeof raw?.flow === 'number' && raw.flow >= 0.5 && raw.flow <= 5.0
        ? raw.flow
        : DEFAULT_SIM_STATE.flow,
    depth:
      typeof raw?.depth === 'number' && raw.depth >= 15 && raw.depth <= 60
        ? raw.depth
        : DEFAULT_SIM_STATE.depth,
    soilType:
      raw?.soilType && validSoils.includes(raw.soilType)
        ? raw.soilType
        : DEFAULT_SIM_STATE.soilType,
    dripMode:
      raw?.dripMode && validDripModes.includes(raw.dripMode)
        ? raw.dripMode
        : DEFAULT_SIM_STATE.dripMode,
    pulseIrrigation:
      typeof raw?.pulseIrrigation === 'boolean'
        ? raw.pulseIrrigation
        : DEFAULT_SIM_STATE.pulseIrrigation,
    autoMadPct:
      typeof raw?.autoMadPct === 'number' && raw.autoMadPct >= 30 && raw.autoMadPct <= 85
        ? raw.autoMadPct
        : DEFAULT_SIM_STATE.autoMadPct,
    fertigationMode:
      raw?.fertigationMode && validFertModes.includes(raw.fertigationMode)
        ? raw.fertigationMode
        : DEFAULT_SIM_STATE.fertigationMode,
    targetEc:
      typeof raw?.targetEc === 'number' && raw.targetEc >= 0.8 && raw.targetEc <= 3.2
        ? raw.targetEc
        : DEFAULT_SIM_STATE.targetEc,
    climateMode:
      raw?.climateMode && validClimates.includes(raw.climateMode)
        ? raw.climateMode
        : DEFAULT_SIM_STATE.climateMode,
    seasonId:
      raw?.seasonId && validSeasons.includes(raw.seasonId)
        ? raw.seasonId
        : DEFAULT_SIM_STATE.seasonId,
    weatherId:
      raw?.weatherId && validWeathers.includes(raw.weatherId)
        ? raw.weatherId
        : DEFAULT_SIM_STATE.weatherId,
    climateProfileId:
      raw?.climateProfileId && validProfiles.includes(raw.climateProfileId)
        ? raw.climateProfileId
        : DEFAULT_SIM_STATE.climateProfileId,
    solarHourOffset:
      typeof raw?.solarHourOffset === 'number' &&
      raw.solarHourOffset >= 0 &&
      raw.solarHourOffset <= 24
        ? raw.solarHourOffset
        : DEFAULT_SIM_STATE.solarHourOffset,
    autoClimate:
      typeof raw?.autoClimate === 'boolean' ? raw.autoClimate : DEFAULT_SIM_STATE.autoClimate,
    ventOverride:
      typeof raw?.ventOverride === 'boolean' ? raw.ventOverride : DEFAULT_SIM_STATE.ventOverride,
    shadeOverride:
      typeof raw?.shadeOverride === 'boolean' ? raw.shadeOverride : DEFAULT_SIM_STATE.shadeOverride,
    fanOverride:
      typeof raw?.fanOverride === 'boolean' ? raw.fanOverride : DEFAULT_SIM_STATE.fanOverride,
    foggerOverride:
      typeof raw?.foggerOverride === 'boolean'
        ? raw.foggerOverride
        : DEFAULT_SIM_STATE.foggerOverride,
    growLightOverride:
      typeof raw?.growLightOverride === 'boolean'
        ? raw.growLightOverride
        : DEFAULT_SIM_STATE.growLightOverride,
    hafOverride:
      typeof raw?.hafOverride === 'boolean' ? raw.hafOverride : DEFAULT_SIM_STATE.hafOverride,
    co2Override:
      typeof raw?.co2Override === 'boolean' ? raw.co2Override : DEFAULT_SIM_STATE.co2Override,
    isPlaying:
      typeof raw?.isPlaying === 'boolean' ? raw.isPlaying : DEFAULT_SIM_STATE.isPlaying,
    simSpeed:
      raw?.simSpeed && validSpeeds.includes(raw.simSpeed)
        ? raw.simSpeed
        : DEFAULT_SIM_STATE.simSpeed,
    showSensors:
      typeof raw?.showSensors === 'boolean'
        ? raw.showSensors
        : DEFAULT_SIM_STATE.showSensors,
    showRoots:
      typeof raw?.showRoots === 'boolean' ? raw.showRoots : DEFAULT_SIM_STATE.showRoots,
    modelId:
      raw?.modelId && validModels.includes(raw.modelId)
        ? raw.modelId
        : DEFAULT_SIM_STATE.modelId,
    stationId: typeof raw?.stationId === 'string' ? raw.stationId : DEFAULT_SIM_STATE.stationId,
    latitude:
      typeof raw?.latitude === 'number' && raw.latitude >= -66 && raw.latitude <= 66
        ? raw.latitude
        : DEFAULT_SIM_STATE.latitude,
    longitude:
      typeof raw?.longitude === 'number' && raw.longitude >= -180 && raw.longitude <= 180
        ? raw.longitude
        : DEFAULT_SIM_STATE.longitude,
    elevationM:
      typeof raw?.elevationM === 'number' && raw.elevationM >= -100 && raw.elevationM <= 4500
        ? raw.elevationM
        : DEFAULT_SIM_STATE.elevationM,
    useLiveWeather: false,
  };
}

function loadPersistedState(): PersistedLabState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        simState: DEFAULT_SIM_STATE,
        messages: INITIAL_QA_MESSAGES,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedLabState>;
    const validMessages = Array.isArray(parsed.messages)
      ? parsed.messages.filter(
          (m): m is QAMessage =>
            Boolean(m) &&
            typeof m === 'object' &&
            typeof m.id === 'string' &&
            typeof m.author === 'string' &&
            typeof m.timestamp === 'string' &&
            typeof m.body === 'string' &&
            m.body.length <= 4000,
        )
      : [];
    return {
      simState: sanitizeSimState(parsed.simState),
      messages: validMessages.length > 0 ? validMessages.slice(-60) : INITIAL_QA_MESSAGES,
      physics: isValidPhysicsSnapshot(parsed.physics) ? parsed.physics : undefined,
      baseline: isValidBaseline(parsed.baseline) ? parsed.baseline : null,
    };
  } catch {
    return {
      simState: DEFAULT_SIM_STATE,
      messages: INITIAL_QA_MESSAGES,
    };
  }
}

export default function App() {
  const [initial] = useState<PersistedLabState>(() => loadPersistedState());
  const [activeNav, setActiveNav] = useState<NavSection>('labs');
  const [companionTab, setCompanionTab] = useState<CompanionTab>('controls');
  const [isExpandedView, setIsExpandedView] = useState(false);
  const [showExpandedDrawer, setShowExpandedDrawer] = useState(true);
  const [messages, setMessages] = useState<QAMessage[]>(initial.messages);
  const [simState, setSimState] = useState<SimulationState>(initial.simState);
  const [physics, setPhysics] = useState<PhysicsSnapshot>(
    () =>
      initial.physics ??
      createInitialPhysics(
        initial.simState.soilType,
        initial.simState.modelId,
        initial.simState.dripMode,
        undefined,
        initial.simState,
      ),
  );
  const [selectedSensor, setSelectedSensor] = useState<SensorNodeTelemetry | null>(null);
  const [selectedPlant, setSelectedPlant] = useState<PlantTelemetry | null>(null);
  const [baseline, setBaseline] = useState<ComparisonBaseline | null>(initial.baseline ?? null);
  const [selectionResetKey, setSelectionResetKey] = useState(0);
  const [scientificOverlays, setScientificOverlays] = useState<ScientificOverlayOptions>({
    showThermalRibbon: false,
    showPipePressure: false,
    showSoilSlice: false,
    soilSliceZ: 0,
    faultMode: 'none',
    soilOverlayMode: 'moisture',
    showPhotosynthesisSystem: false,
    showAirflowStreamlines: false,
    showStickyTraps: true,
  });
  const [biocontrol, setBiocontrol] = useState<BiocontrolState>(() => ({ ...DEFAULT_BIOCONTROL }));
  const [projectorMode, setProjectorMode] = useState(false);
  const [microscopeModal, setMicroscopeModal] = useState<{
    open: boolean;
    specimen: MicroscopeSpecimenId;
  }>({ open: false, specimen: 'stomata' });
  const [labSuiteTab, setLabSuiteTab] = useState<'systems' | 'experiments' | 'soil'>('systems');
  const [cameraBookmarks, setCameraBookmarks] = useState<CameraBookmark[]>(() => {
    try {
      const raw = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (b): b is CameraBookmark =>
            Boolean(b) &&
            typeof b === 'object' &&
            typeof b.id === 'string' &&
            typeof b.name === 'string' &&
            Array.isArray(b.pos) &&
            b.pos.length === 3 &&
            b.pos.every((n: unknown) => typeof n === 'number' && Number.isFinite(n)) &&
            Array.isArray(b.target) &&
            b.target.length === 3 &&
            b.target.every((n: unknown) => typeof n === 'number' && Number.isFinite(n)),
        )
        .slice(0, 12);
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (activeNav !== 'labs' && projectorMode) {
      setProjectorMode(false);
    }
  }, [activeNav, projectorMode]);

  useEffect(() => {
    if (!projectorMode || microscopeModal.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProjectorMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [projectorMode, microscopeModal.open]);
  const [warehouseState, setWarehouseState] = useState<WarehouseState>(() => {
    try {
      const raw = window.localStorage.getItem(WAREHOUSE_STORAGE_KEY);
      if (!raw) return createInitialWarehouseState();
      return sanitizeWarehouseState(JSON.parse(raw) as Partial<WarehouseState>);
    } catch {
      return createInitialWarehouseState();
    }
  });
  const [caretakerState, setCaretakerState] = useState<CaretakerState>(() =>
    createInitialCaretakerState(),
  );
  const [cameraFocusRequest, setCameraFocusRequest] = useState<{
    preset: CameraPreset;
    seq: number;
  } | null>(null);
  const [autoFleet, setAutoFleet] = useState(true);
  const [fleetActionRequest, setFleetActionRequest] = useState<FleetActionRequest | null>(null);
  const [fleetTelemetry, setFleetTelemetry] = useState<FleetTelemetrySnapshot>({
    autoFleet: true,
    forkliftStatus: 'Picking graded pallet at Bay #1',
    forkliftPalletsMoved: 0,
    shuttleStatus: 'Staging at Polyhouse Ramp',
    shuttleTrips: 0,
    reeferStatus: 'Docked at Bay #2 · Chilled Loading',
    reeferDispatches: 0,
  });
  const [liveWeather, setLiveWeather] = useState<LiveWeatherSnapshot | null>(null);
  const [weatherSyncStatus, setWeatherSyncStatus] = useState<'idle' | 'loading' | 'live' | 'error'>('idle');
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const activePreset =
    FARM_MODEL_PRESETS.find((p) => p.id === simState.modelId) ?? FARM_MODEL_PRESETS[0];
  const calendar = CULTIVATION_PLANS[simState.modelId];

  const simStateRef = useRef(simState);
  const activePresetRef = useRef(activePreset);
  const physicsRef = useRef(physics);
  const warehouseStateRef = useRef(warehouseState);
  const scientificOverlaysRef = useRef(scientificOverlays);
  const caretakerStateRef = useRef(caretakerState);
  const liveWeatherRef = useRef(liveWeather);
  const caretakerLogSeqRef = useRef(2);
  warehouseStateRef.current = warehouseState;
  scientificOverlaysRef.current = scientificOverlays;
  caretakerStateRef.current = caretakerState;
  liveWeatherRef.current = liveWeather;
  const selectedSensorRef = useRef(selectedSensor);
  const selectedPlantRef = useRef(selectedPlant);

  simStateRef.current = simState;
  activePresetRef.current = activePreset;
  physicsRef.current = physics;
  selectedSensorRef.current = selectedSensor;
  selectedPlantRef.current = selectedPlant;

  // Real-time 1D Richards soil-water balance + FAO-56 Penman-Monteith + FvCB physics loop
  useEffect(() => {
    let lastMs = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dtSec = Math.min(0.5, (now - lastMs) / 1000);
      lastMs = now;

      const currentSim = simStateRef.current;
      if (!currentSim.isPlaying) return;

      const preset = activePresetRef.current;
      setPhysics((prev) =>
        stepSoilPhysics(prev, currentSim, dtSec, preset.emittersPerSqM, liveWeatherRef.current),
      );
      const dtSimHours = (dtSec * currentSim.simSpeed) / 18;
      setWarehouseState((prev) =>
        stepWarehousePhysics(prev, dtSimHours, physicsRef.current.climate.outsideTempC),
      );
    }, 150);

    return () => window.clearInterval(timer);
  }, []);

  // True 1-second (1Hz) live telemetry ring buffer feeding Live Board Control Popup waveforms & clock
  const [telemetryHistory, setTelemetryHistory] = useState<LiveTelemetrySample[]>(() => {
    const now = new Date();
    const clk = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const storedKg = warehouseState.batches.reduce((sum, b) => sum + b.weightKg, 0);
    return [
      {
        ts: clk,
        tempC: physics.climate.tempC,
        rhPct: physics.climate.rhPct,
        vpdKpa: physics.climate.vpdKpa,
        solarKw: physics.solarKw,
        loadKw: physics.powerDrawKw,
        coldTempC: warehouseState.chamberTempC,
        coldLoadKw: warehouseState.coolingLoadKw,
        storedKg,
        ecDsM: physics.ecDsM,
      },
    ];
  });

  useEffect(() => {
    const sampler = window.setInterval(() => {
      const p = physicsRef.current;
      const w = warehouseStateRef.current;
      const now = new Date();
      const sec = now.getSeconds();
      const wallClock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
      const storedKg = w.batches.reduce((sum, b) => sum + b.weightKg, 0);
      const sample: LiveTelemetrySample = {
        ts: wallClock,
        tempC: p.climate.tempC + Math.sin(sec * 0.5) * 0.08,
        rhPct: p.climate.rhPct + Math.cos(sec * 0.6) * 0.15,
        vpdKpa: p.climate.vpdKpa,
        solarKw: Math.max(0, p.solarKw + Math.sin(sec * 0.7) * 0.04),
        loadKw: Math.max(0, p.powerDrawKw + Math.cos(sec * 0.9) * 0.03),
        coldTempC: w.chamberTempC + Math.sin(sec * 0.45) * 0.06,
        coldLoadKw: Math.max(0, w.coolingLoadKw + Math.cos(sec * 0.6) * 0.04),
        storedKg,
        ecDsM: p.ecDsM,
      };
      setTelemetryHistory((prev) => {
        const next = prev.length >= 24 ? prev.slice(prev.length - 23) : prev.slice();
        next.push(sample);
        return next;
      });
    }, 1000);
    return () => window.clearInterval(sampler);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(WAREHOUSE_STORAGE_KEY, JSON.stringify(warehouseState));
    } catch {
      // Ignore quota errors
    }
  }, [warehouseState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(cameraBookmarks));
    } catch {
      // Ignore quota errors
    }
  }, [cameraBookmarks]);

  const messagesRef = useRef(messages);
  const baselineRef = useRef(baseline);
  messagesRef.current = messages;
  baselineRef.current = baseline;

  const persistSnapshot = useCallback(() => {
    try {
      const payload: PersistedLabState = {
        simState: simStateRef.current,
        messages: messagesRef.current,
        physics: physicsRef.current,
        baseline: baselineRef.current,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  // Persist user simulation settings, guide thread, and baseline immediately on change
  useEffect(() => {
    persistSnapshot();
  }, [simState, messages, baseline, persistSnapshot]);

  // Periodically save live physics snapshot (crop day, history, cistern, totals) and on tab unload
  useEffect(() => {
    const saveTimer = window.setInterval(persistSnapshot, 1200);
    window.addEventListener('beforeunload', persistSnapshot);
    return () => {
      window.clearInterval(saveTimer);
      window.removeEventListener('beforeunload', persistSnapshot);
    };
  }, [persistSnapshot]);

  const handleModeChange = useCallback((mode: ViewMode) => {
    setSimState((prev) => ({ ...prev, mode }));
  }, []);

  const handleTogglePlay = useCallback(() => {
    setSimState((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
  }, []);

  const handleSpeedChange = useCallback((simSpeed: 1 | 5 | 20) => {
    setSimState((prev) => ({ ...prev, simSpeed }));
  }, []);

  const handleDripModeChange = useCallback((dripMode: DripMode) => {
    const nextState = { ...simStateRef.current, dripMode };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleTogglePulseIrrigation = useCallback(() => {
    const nextState = {
      ...simStateRef.current,
      pulseIrrigation: !simStateRef.current.pulseIrrigation,
    };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleAutoMadChange = useCallback((autoMadPct: number) => {
    const nextState = { ...simStateRef.current, autoMadPct };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleFertigationModeChange = useCallback((fertigationMode: FertigationMode) => {
    const nextState = { ...simStateRef.current, fertigationMode };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleTargetEcChange = useCallback((targetEc: number) => {
    const nextState = { ...simStateRef.current, targetEc, fertigationMode: 'feed' as FertigationMode };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleRefillCistern = useCallback(() => {
    setPhysics((prev) => refillCistern(prev));
  }, []);

  const handleClimateModeChange = useCallback((nextClimate: ClimateMode) => {
    const nextState = { ...simStateRef.current, climateMode: nextClimate };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleSeasonChange = useCallback((seasonId: SeasonId) => {
    const nextState = { ...simStateRef.current, seasonId, useLiveWeather: false };
    setSimState(nextState);
    setWeatherSyncStatus('idle');
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, null),
    );
  }, []);

  const handleWeatherChange = useCallback((weatherId: WeatherId) => {
    const nextState = { ...simStateRef.current, weatherId, useLiveWeather: false };
    setSimState(nextState);
    setWeatherSyncStatus('idle');
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, null),
    );
  }, []);

  const handleClimateProfileChange = useCallback((climateProfileId: ClimateProfileId) => {
    const nextState = { ...simStateRef.current, climateProfileId, autoClimate: true };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleScrubSolarHour = useCallback((targetHour: number) => {
    const curSimHours = physicsRef.current.simHours;
    const offset = (((targetHour - curSimHours) % 24) + 24) % 24;
    const nextState: SimulationState = {
      ...simStateRef.current,
      climateMode: 'diurnal',
      solarHourOffset: Number(offset.toFixed(2)),
    };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleOpen3DPhotosynthesis = useCallback(
    (targetHour?: number) => {
      setScientificOverlays((prev) => ({ ...prev, showPhotosynthesisSystem: true }));
      if (targetHour !== undefined) {
        handleScrubSolarHour(targetHour);
      }
      setSimState((prev) => (prev.mode === 'polyhouse' ? prev : { ...prev, mode: 'polyhouse' }));
      setActiveNav('labs');
      setCameraFocusRequest((prev) => ({
        preset: 'photosynthesis',
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [handleScrubSolarHour],
  );

  const handleToggleBiocontrol = useCallback((key: keyof BiocontrolState) => {
    setBiocontrol((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleSaveBookmark = useCallback((bm: CameraBookmark) => {
    setCameraBookmarks((prev) => [...prev.slice(-11), bm]);
  }, []);

  const handleDeleteBookmark = useCallback((id: string) => {
    setCameraBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const handleExportCsvReport = useCallback(() => {
    const curPhys = physicsRef.current;
    const curSim = simStateRef.current;
    const curWh = warehouseStateRef.current;
    const maintDone = curWh.maintenance.filter((t) => t.completed).length;
    const advNow = computeAdvancedAgronomy(
      curPhys,
      curSim,
      scientificOverlaysRef.current.faultMode,
      maintDone,
    );
    const extNow = computeExternalPhotosynthesis(curPhys, curSim);
    const pestNow = computePestDiseaseMetrics(curPhys, curSim, advNow, biocontrol);
    const microNow = computeMicrogridAndEconomics(curPhys, curSim, advNow, extNow, curWh, biocontrol);
    const csv = buildLabReportCsv({
      simState: curSim,
      physics: curPhys,
      adv: advNow,
      extPhoto: extNow,
      pest: pestNow,
      microgrid: microNow,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krushi-gurukul-lab-report-day${Math.round(curPhys.daysAfterTransplant)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [biocontrol]);

  const handleToggleAutoClimate = useCallback(() => {
    const nextState = {
      ...simStateRef.current,
      autoClimate: !simStateRef.current.autoClimate,
    };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const toggleManualActuator = useCallback(
    (
      field:
        | 'ventOverride'
        | 'shadeOverride'
        | 'fanOverride'
        | 'foggerOverride'
        | 'growLightOverride'
        | 'hafOverride'
        | 'co2Override',
    ) => {
      const curClimate = physicsRef.current.climate;
      const curSim = simStateRef.current;
      const baseOverrides = curSim.autoClimate
        ? {
            ventOverride: curClimate.ventOpen,
            shadeOverride: curClimate.shadeActive,
            fanOverride: curClimate.fansActive,
            foggerOverride: curClimate.foggerActive,
            growLightOverride: curClimate.growLightActive,
            hafOverride: curClimate.hafActive,
            co2Override: curClimate.co2DosingActive,
          }
        : {
            ventOverride: curSim.ventOverride,
            shadeOverride: curSim.shadeOverride,
            fanOverride: curSim.fanOverride,
            foggerOverride: curSim.foggerOverride,
            growLightOverride: curSim.growLightOverride,
            hafOverride: curSim.hafOverride,
            co2Override: curSim.co2Override,
          };

      const nextState: SimulationState = {
        ...curSim,
        ...baseOverrides,
        autoClimate: false,
        [field]: !baseOverrides[field],
      };
      setSimState(nextState);
      setPhysics((prev) =>
        syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
      );
    },
    [],
  );

  const handleToggleVent = useCallback(() => toggleManualActuator('ventOverride'), [toggleManualActuator]);
  const handleToggleShade = useCallback(() => toggleManualActuator('shadeOverride'), [toggleManualActuator]);
  const handleToggleFan = useCallback(() => toggleManualActuator('fanOverride'), [toggleManualActuator]);
  const handleToggleFogger = useCallback(() => toggleManualActuator('foggerOverride'), [toggleManualActuator]);
  const handleToggleGrowLight = useCallback(() => toggleManualActuator('growLightOverride'), [toggleManualActuator]);
  const handleToggleHaf = useCallback(() => toggleManualActuator('hafOverride'), [toggleManualActuator]);
  const handleToggleCo2 = useCallback(() => toggleManualActuator('co2Override'), [toggleManualActuator]);

  const handleAdvanceDays = useCallback((days: number) => {
    setPhysics((prev) =>
      setCropDay(
        prev,
        simStateRef.current,
        prev.daysAfterTransplant + days,
        activePresetRef.current.emittersPerSqM,
      ),
    );
  }, []);

  const handleScrubCropDay = useCallback((targetDat: number) => {
    setPhysics((prev) =>
      setCropDay(
        prev,
        simStateRef.current,
        targetDat,
        activePresetRef.current.emittersPerSqM,
      ),
    );
  }, []);

  const handleSetCropDay = useCallback((targetDat: number) => {
    setPhysics((prev) =>
      setCropDay(
        prev,
        simStateRef.current,
        targetDat,
        activePresetRef.current.emittersPerSqM,
      ),
    );
    setActiveNav('labs');
  }, []);

  const handleFlowChange = useCallback((flow: number) => {
    const nextState = { ...simStateRef.current, flow };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleSoilChange = useCallback((soilType: SoilTypeId) => {
    setSimState((prev) => ({ ...prev, soilType }));
    setPhysics((prev) =>
      rebasePhysicsForSoil(prev, soilType, simStateRef.current.modelId, simStateRef.current.autoMadPct),
    );
  }, []);

  const handleSelectModel = (modelId: FarmModelId) => {
    if (simStateRef.current.modelId === modelId) {
      setActiveNav('labs');
      return;
    }
    const preset = FARM_MODEL_PRESETS.find((p) => p.id === modelId) ?? FARM_MODEL_PRESETS[0];
    const cropEnv = CROP_CLIMATE_ENVELOPES[preset.id];
    const isStrawberry = preset.id === 'strawberry-cocopeat';
    const nextState: SimulationState = {
      ...simStateRef.current,
      modelId: preset.id,
      flow: preset.defaultFlow,
      depth: preset.defaultDepth,
      soilType: preset.defaultSoilType,
      mode: preset.defaultMode,
      dripMode: isStrawberry ? 'auto' : 'on',
      pulseIrrigation: Boolean(preset.defaultPulse),
      fertigationMode: 'auto',
      targetEc: isStrawberry ? 1.4 : preset.id === 'hydroponic-nft' ? 1.4 : 1.8,
      climateMode: 'diurnal',
      seasonId: cropEnv.defaultSeason,
      weatherId: cropEnv.defaultWeather,
      climateProfileId: cropEnv.defaultClimateProfile,
      solarHourOffset: cropEnv.defaultSolarHour,
      useLiveWeather: false,
      autoClimate: true,
      ventOverride: false,
      shadeOverride: false,
      fanOverride: false,
      foggerOverride: false,
      growLightOverride: false,
      hafOverride: false,
      co2Override: false,
      isPlaying: true,
    };
    setSimState(nextState);
    setWeatherSyncStatus('idle');
    setBaseline(null);
    setSelectedSensor(null);
    setSelectedPlant(null);
    setSelectionResetKey((k) => k + 1);
    setPhysics(
      createInitialPhysics(
        preset.defaultSoilType,
        preset.id,
        nextState.dripMode,
        undefined,
        nextState,
      ),
    );
    setWarehouseState((prev) => syncWarehouseForCrop(prev, preset.id));
    setActiveNav('labs');
  };

  const handleApplyCropOptimalClimate = useCallback(() => {
    const cur = simStateRef.current;
    const cropEnv = CROP_CLIMATE_ENVELOPES[cur.modelId];
    const curSimHours = physicsRef.current.simHours;
    const targetOffset = (((cropEnv.defaultSolarHour - curSimHours) % 24) + 24) % 24;
    const nextState: SimulationState = {
      ...cur,
      climateMode: 'diurnal',
      seasonId: cropEnv.defaultSeason,
      weatherId: cropEnv.defaultWeather,
      climateProfileId: cropEnv.defaultClimateProfile,
      solarHourOffset: Number(targetOffset.toFixed(2)),
      useLiveWeather: false,
      autoClimate: true,
      ventOverride: false,
      shadeOverride: false,
      fanOverride: false,
      foggerOverride: false,
      growLightOverride: false,
      hafOverride: false,
      co2Override: false,
    };
    setSimState(nextState);
    setWeatherSyncStatus('idle');
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, null),
    );
  }, []);

  const handleResetLab = () => {
    const cropEnv = CROP_CLIMATE_ENVELOPES[activePreset.id];
    const isStrawberry = activePreset.id === 'strawberry-cocopeat';
    const nextState: SimulationState = {
      ...simStateRef.current,
      flow: activePreset.defaultFlow,
      depth: activePreset.defaultDepth,
      soilType: activePreset.defaultSoilType,
      mode: activePreset.defaultMode,
      dripMode: isStrawberry ? 'auto' : 'on',
      pulseIrrigation: Boolean(activePreset.defaultPulse),
      autoMadPct: 50,
      fertigationMode: 'auto',
      targetEc: isStrawberry ? 1.4 : activePreset.id === 'hydroponic-nft' ? 1.4 : 1.8,
      climateMode: 'diurnal',
      seasonId: cropEnv.defaultSeason,
      weatherId: cropEnv.defaultWeather,
      climateProfileId: cropEnv.defaultClimateProfile,
      solarHourOffset: cropEnv.defaultSolarHour,
      useLiveWeather: false,
      autoClimate: true,
      ventOverride: false,
      shadeOverride: false,
      fanOverride: false,
      foggerOverride: false,
      growLightOverride: false,
      hafOverride: false,
      co2Override: false,
      isPlaying: true,
      simSpeed: 1,
      showSensors: true,
      showRoots: true,
    };
    setSimState(nextState);
    setWeatherSyncStatus('idle');
    setBaseline(null);
    setSelectedSensor(null);
    setSelectedPlant(null);
    setBiocontrol({ ...DEFAULT_BIOCONTROL });
    setScientificOverlays((prev) => ({ ...prev, faultMode: 'none' }));
    setSelectionResetKey((k) => k + 1);
    setPhysics(
      createInitialPhysics(
        activePreset.defaultSoilType,
        activePreset.id,
        nextState.dripMode,
        undefined,
        nextState,
      ),
    );
    setWarehouseState((prev) => syncWarehouseForCrop(prev, activePreset.id));
  };

  const handleApplyScenario = useCallback(
    (scenario: 'heatwave' | 'storm' | 'leaching' | 'winter-night') => {
      const cur = simStateRef.current;
      if (scenario === 'heatwave') {
        const nextState: SimulationState = {
          ...cur,
          useLiveWeather: false,
          seasonId: 'summer',
          weatherId: 'hot-wind',
          climateMode: 'midday',
          autoClimate: true,
          dripMode: 'auto',
          mode: 'polyhouse',
          isPlaying: true,
        };
        setSimState(nextState);
        setWeatherSyncStatus('idle');
        setPhysics((prev) =>
          syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, null),
        );
      } else if (scenario === 'storm') {
        const curSimHours = physicsRef.current.simHours;
        const offset = (((14.5 - curSimHours) % 24) + 24) % 24;
        const nextState: SimulationState = {
          ...cur,
          useLiveWeather: false,
          weatherId: 'rain',
          climateMode: 'diurnal',
          solarHourOffset: Number(offset.toFixed(2)),
          autoClimate: true,
          dripMode: 'auto',
          mode: 'polyhouse',
          isPlaying: true,
        };
        setSimState(nextState);
        setWeatherSyncStatus('idle');
        setPhysics((prev) =>
          syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, null),
        );
      } else if (scenario === 'leaching') {
        const nextSoil: SoilTypeId = 'sandy-loam';
        const nextState: SimulationState = {
          ...cur,
          soilType:
            cur.modelId === 'hydroponic-nft' || cur.modelId === 'strawberry-cocopeat'
              ? cur.soilType
              : nextSoil,
          dripMode: 'on',
          pulseIrrigation: false,
          flow: 4.6,
          mode: 'moisture',
          isPlaying: true,
        };
        setSimState(nextState);
        setPhysics((prev) =>
          syncInstantFluxes(
            rebasePhysicsForSoil(prev, nextState.soilType, nextState.modelId, nextState.autoMadPct),
            nextState,
            activePresetRef.current.emittersPerSqM,
            liveWeatherRef.current,
          ),
        );
      } else {
        const nextState: SimulationState = {
          ...cur,
          useLiveWeather: false,
          seasonId: 'winter',
          weatherId: 'clear',
          climateMode: 'night',
          autoClimate: true,
          dripMode: 'auto',
          mode: 'polyhouse',
          isPlaying: true,
        };
        setSimState(nextState);
        setWeatherSyncStatus('idle');
        setPhysics((prev) =>
          syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, null),
        );
      }
    },
    [],
  );

  const handleLaunchChallenge = useCallback(
    (id: LabChallengeId) => {
      if (id === 'heatwave-ber') {
        handleApplyScenario('heatwave');
        setActiveNav('labs');
      } else if (id === 'sandy-zero-leach') {
        handleApplyScenario('leaching');
        setActiveNav('labs');
      } else if (id === 'peak-photosynthesis') {
        handleWeatherChange('clear');
        handleOpen3DPhotosynthesis(12.25);
      } else {
        handleApplyScenario('storm');
        setActiveNav('labs');
        setCameraFocusRequest((prev) => ({ preset: 'interior', seq: (prev?.seq ?? 0) + 1 }));
      }
    },
    [handleApplyScenario, handleWeatherChange, handleOpen3DPhotosynthesis],
  );

  const handleSendQuestion = (text: string) => {
    const userMsg: QAMessage = {
      id: `user-${Date.now()}`,
      author: 'You',
      timestamp: formatSolarClock(physicsRef.current.climate.solarHour),
      body: text,
      isUser: true,
    };
    const advisorReply: QAMessage = {
      id: `advisor-${Date.now() + 1}`,
      author: 'Agronomy Guide',
      timestamp: 'ANSWER',
      body: getScientificDiagnosis(
        text,
        physicsRef.current,
        simStateRef.current,
        selectedSensorRef.current,
        selectedPlantRef.current,
      ),
      isAdvisor: true,
    };
    setMessages((prev) => [...prev, userMsg, advisorReply]);
  };

  const handleClearMessages = () => {
    setMessages(INITIAL_QA_MESSAGES);
  };

  const handleToggleBaseline = useCallback(() => {
    setBaseline((prev) => {
      if (prev) return null;
      const curSim = simStateRef.current;
      const curPhys = physicsRef.current;
      const soilLabel =
        curSim.modelId === 'hydroponic-nft'
          ? 'Soilless NFT'
          : curSim.modelId === 'strawberry-cocopeat'
            ? 'Coco-Peat Slab'
            : curSim.soilType === 'sandy-loam'
              ? 'Sandy'
              : curSim.soilType === 'clay-loam'
                ? 'Clay'
                : 'Silty';
      return {
        label: `${soilLabel} · ${curSim.dripMode.toUpperCase()}${curSim.pulseIrrigation ? ' Pulse' : ''}`,
        soilName: soilLabel,
        dripMode: curSim.dripMode,
        efficiencyPct: curPhys.efficiencyPct,
        drainageMmHr: curPhys.drainageMmHr,
        leachedNitrateG: curPhys.leachedNitrateG,
        biomassKgSqM: curPhys.biomassKgSqM,
        loamVwc: curPhys.loamVwc,
        historySnapshot: [...curPhys.history],
      };
    });
  }, []);

  const handleCaretakerPhase = useCallback(
    (phase: 'idle' | 'walking' | 'working', progress: number) => {
      setCaretakerState((prev) => {
        if (prev.phase === phase && Math.abs(prev.taskProgress - progress) < 0.04) {
          return prev;
        }
        return { ...prev, phase, taskProgress: progress };
      });
    },
    [],
  );

  const handleCaretakerModeChange = useCallback((mode: CaretakerMode) => {
    setCaretakerState((prev) => {
      if (mode === 'auto' && prev.activeTaskId === 'idle') {
        const curPhys = physicsRef.current;
        const curSim = simStateRef.current;
        const curWh = warehouseStateRef.current;
        const curFault = scientificOverlaysRef.current.faultMode;
        const maintDone = curWh.maintenance.filter((t) => t.completed).length;
        const adv = computeAdvancedAgronomy(curPhys, curSim, curFault, maintDone);
        const queuedNext = prev.taskQueue[0];
        const restQueue = queuedNext ? prev.taskQueue.slice(1) : prev.taskQueue;
        const nextTask =
          queuedNext ?? pickNextAutoTask(curPhys, curSim, curWh, adv, curFault, 'idle');
        const nextDef = getCaretakerTaskDef(nextTask, curSim.modelId);
        return {
          ...prev,
          mode,
          activeTaskId: nextTask,
          taskQueue: restQueue,
          phase: 'walking',
          taskProgress: 0,
          customTargetLabel: null,
          lastAction: `Auto duty resumed → ${nextDef.label}`,
        };
      }
      return {
        ...prev,
        mode,
        isEmergency: mode === 'manual' ? false : prev.isEmergency,
        emergencyReason: mode === 'manual' ? null : prev.emergencyReason,
        lastAction:
          mode === 'manual'
            ? 'Manual control enabled (WASD/Arrows or click task)'
            : 'Autonomous inspection active',
      };
    });
  }, []);

  const handleCaretakerDispatch = useCallback(
    (taskId: Exclude<CaretakerTaskId, 'idle'>) => {
      const def = getCaretakerTaskDef(taskId, simStateRef.current.modelId);
      setCaretakerState((prev) => ({
        ...prev,
        activeTaskId: taskId,
        phase: 'walking',
        taskProgress: 0,
        customTargetLabel: null,
        isEmergency: false,
        emergencyReason: null,
        manualCommandSeq: prev.manualCommandSeq + 1,
        lastAction: `Assigned: ${def.label}`,
      }));
    },
    [],
  );

  const handleCaretakerQueueTask = useCallback(
    (taskId: Exclude<CaretakerTaskId, 'idle'>) => {
      const def = getCaretakerTaskDef(taskId, simStateRef.current.modelId);
      setCaretakerState((prev) => {
        if (prev.activeTaskId === 'idle' && prev.phase === 'idle') {
          return {
            ...prev,
            activeTaskId: taskId,
            phase: 'walking',
            taskProgress: 0,
            customTargetLabel: null,
            manualCommandSeq: prev.manualCommandSeq + 1,
            lastAction: `Started queued task: ${def.label}`,
          };
        }
        if (prev.taskQueue.length >= 6) return prev;
        return {
          ...prev,
          taskQueue: [...prev.taskQueue, taskId],
          lastAction: `Queued (${prev.taskQueue.length + 1}): ${def.shortLabel}`,
        };
      });
    },
    [],
  );

  const handleCaretakerRemoveQueued = useCallback((index: number) => {
    setCaretakerState((prev) => ({
      ...prev,
      taskQueue: prev.taskQueue.filter((_, i) => i !== index),
    }));
  }, []);

  const handleCaretakerClearQueue = useCallback(() => {
    setCaretakerState((prev) => ({
      ...prev,
      taskQueue: [],
      lastAction: 'Cleared pending task queue',
    }));
  }, []);

  const handleCaretakerStop = useCallback(() => {
    setCaretakerState((prev) => ({
      ...prev,
      mode: 'manual',
      activeTaskId: 'idle',
      phase: 'idle',
      taskProgress: 0,
      customTargetLabel: null,
      isEmergency: false,
      emergencyReason: null,
      lastAction: 'Paused — waiting for command or WASD walk',
    }));
  }, []);

  const handleCaretakerCameraModeChange = useCallback((cameraMode: CaretakerCameraMode) => {
    setCaretakerState((prev) => ({
      ...prev,
      cameraMode,
      followCamera: cameraMode !== 'orbit',
    }));
  }, []);

  const handleCaretakerFollowToggle = useCallback((forced?: boolean) => {
    setCaretakerState((prev) => {
      let nextMode: CaretakerCameraMode;
      if (typeof forced === 'boolean') {
        nextMode = forced ? 'shoulder' : 'orbit';
      } else {
        // Cycle cleanly: orbit -> shoulder -> pov -> orbit
        nextMode =
          prev.cameraMode === 'orbit'
            ? 'shoulder'
            : prev.cameraMode === 'shoulder'
              ? 'pov'
              : 'orbit';
      }
      return {
        ...prev,
        cameraMode: nextMode,
        followCamera: nextMode !== 'orbit',
      };
    });
  }, []);

  const handleCaretakerToggleClickDispatch = useCallback(() => {
    setCaretakerState((prev) => ({
      ...prev,
      clickDispatchMode: !prev.clickDispatchMode,
      lastAction: !prev.clickDispatchMode
        ? '3D Click Dispatch ON — click any bed, board, or floor to send Ramesh'
        : '3D Click Dispatch OFF',
    }));
  }, []);

  const handleCaretakerToggleCoworker = useCallback(() => {
    setCaretakerState((prev) => ({
      ...prev,
      fpoCoworkerEnabled: !prev.fpoCoworkerEnabled,
      fpoCoworkerStatus: !prev.fpoCoworkerEnabled
        ? 'Sorting & grading crates at FPO line'
        : 'Off duty',
    }));
  }, []);

  const handleCaretakerDistanceDelta = useCallback((meters: number) => {
    setCaretakerState((prev) => ({
      ...prev,
      distanceWalkedM: prev.distanceWalkedM + meters,
    }));
  }, []);

  const handleCaretakerBiosecurityChange = useCallback((sanitized: boolean, atFootbath: boolean) => {
    setCaretakerState((prev) => ({
      ...prev,
      biosecuritySanitized: sanitized,
      sanitizingAtFootbath: atFootbath,
      lastAction: atFootbath
        ? 'Biosecurity check: sanitizing boots at polyhouse entry footbath'
        : sanitized && prev.sanitizingAtFootbath
          ? 'Biosecurity footbath complete — clear for crop zone'
          : prev.lastAction,
    }));
  }, []);

  const handleCaretakerClickDispatchPoint = useCallback((label: string) => {
    setCaretakerState((prev) => ({
      ...prev,
      mode: 'manual',
      activeTaskId: 'idle',
      phase: 'walking',
      taskProgress: 0,
      customTargetLabel: label,
      isEmergency: false,
      emergencyReason: null,
      lastAction: `Click-dispatched → ${label}`,
    }));
  }, []);

  const handleCaretakerCustomWalkArrive = useCallback((label: string) => {
    setCaretakerState((prev) => ({
      ...prev,
      phase: 'idle',
      customTargetLabel: null,
      lastAction: `Arrived at ${label}`,
    }));
  }, []);

  const handleCaretakerCoworkerStatus = useCallback((status: string) => {
    setCaretakerState((prev) =>
      prev.fpoCoworkerStatus === status ? prev : { ...prev, fpoCoworkerStatus: status },
    );
  }, []);

  const handleCaretakerManualMove = useCallback(() => {
    setCaretakerState((prev) => ({
      ...prev,
      activeTaskId: 'idle',
      phase: 'idle',
      taskProgress: 0,
      customTargetLabel: null,
      isEmergency: false,
      emergencyReason: null,
      lastAction: 'Walking manually (WASD / Arrow keys)',
    }));
  }, []);

  // Automatic Emergency Priority Interrupt (#7): sprint immediately when a critical fault hits
  useEffect(() => {
    if (caretakerStateRef.current.mode !== 'auto') return;
    const emerg = getEmergencyTask(
      scientificOverlays.faultMode,
      physicsRef.current,
      simStateRef.current,
      warehouseStateRef.current,
    );
    if (!emerg) return;
    setCaretakerState((prev) => {
      if (prev.mode !== 'auto') return prev;
      if (prev.activeTaskId === emerg.taskId && prev.isEmergency) return prev;
      return {
        ...prev,
        activeTaskId: emerg.taskId,
        phase: 'walking',
        taskProgress: 0,
        isEmergency: true,
        emergencyReason: emerg.reason,
        manualCommandSeq: prev.manualCommandSeq + 1,
        lastAction: `EMERGENCY SPRINT → ${emerg.reason}`,
      };
    });
  }, [scientificOverlays.faultMode]);

  const handleCaretakerTaskComplete = useCallback(
    (taskId: Exclude<CaretakerTaskId, 'idle'>) => {
      const curPhys = physicsRef.current;
      const curSim = simStateRef.current;
      const curWh = warehouseStateRef.current;
      const curFault = scientificOverlaysRef.current.faultMode;
      const def = getCaretakerTaskDef(taskId, curSim.modelId);
      let note = def.effectSummary;
      let clearedFault = false;

      // Execute REAL system effects on every polyhouse, fertigation, IPM, climate & FPO subsystem
      if (taskId === 'footbath') {
        setWarehouseState((prev) => ({
          ...prev,
          maintenance: prev.maintenance.map((t) =>
            t.id === 'footbath' ? { ...t, completed: true } : t,
          ),
        }));
      } else if (taskId === 'ipm-scout') {
        setWarehouseState((prev) => ({
          ...prev,
          maintenance: prev.maintenance.map((t) =>
            t.id === 'ipm-scout' ? { ...t, completed: true } : t,
          ),
        }));
      } else if (taskId === 'drip-flush') {
        setWarehouseState((prev) => ({
          ...prev,
          maintenance: prev.maintenance.map((t) =>
            t.id === 'drip-flush' ? { ...t, completed: true } : t,
          ),
        }));
        if (curFault === 'clogged-emitter' || curFault === 'low-pressure') {
          setScientificOverlays((prev) => ({ ...prev, faultMode: 'none' }));
          note = 'Cleared line clog & restored manifold pressure';
          clearedFault = true;
        } else if (curSim.dripMode === 'off' && curPhys.healthState === 'DRY STRESS') {
          handleDripModeChange('auto');
          note = 'Detected dry root-zone — switched drip back to AUTO';
          clearedFault = true;
        }
      } else if (taskId === 'calibrate') {
        setWarehouseState((prev) => ({
          ...prev,
          maintenance: prev.maintenance.map((t) =>
            t.id === 'calibrate' ? { ...t, completed: true } : t,
          ),
        }));
        if (curFault === 'high-ec-spike') {
          setScientificOverlays((prev) => ({ ...prev, faultMode: 'none' }));
          note = 'Corrected injector salt spike to target EC';
          clearedFault = true;
        } else if (curPhys.ecDsM > 3.0) {
          handleFertigationModeChange('flush');
          note = `High EC (${curPhys.ecDsM.toFixed(1)}) — triggered pure-water salt flush`;
          clearedFault = true;
        } else if (curSim.fertigationMode === 'flush' && curPhys.ecDsM <= 2.1) {
          handleFertigationModeChange('auto');
          note = 'EC normalized — restored stage-auto fertigation';
        }
      } else if (taskId === 'prune') {
        setWarehouseState((prev) => ({
          ...prev,
          maintenance: prev.maintenance.map((t) =>
            t.id === 'prune' ? { ...t, completed: true } : t,
          ),
        }));
      } else if (taskId === 'pad-clean') {
        setWarehouseState((prev) => ({
          ...prev,
          maintenance: prev.maintenance.map((t) =>
            t.id === 'pad-clean' ? { ...t, completed: true } : t,
          ),
        }));
        if (curFault === 'fan-failure') {
          setScientificOverlays((prev) => ({ ...prev, faultMode: 'none' }));
          note = 'Reset exhaust fan breaker & rinsed cooling pad';
          clearedFault = true;
        } else if (!curSim.autoClimate && curPhys.climate.tempC > 31) {
          handleToggleAutoClimate();
          note = `Hot canopy (${curPhys.climate.tempC.toFixed(1)}°C) — engaged Auto Climate`;
          clearedFault = true;
        }
      } else if (taskId === 'plc-round') {
        if (!curSim.autoClimate) {
          handleToggleAutoClimate();
          note = 'Audited Climate PLC board — re-engaged Auto Climate setpoints';
          clearedFault = true;
        } else {
          note = `Climate PLC OK · ${curPhys.climate.tempC.toFixed(1)}°C / VPD ${curPhys.climate.vpdKpa.toFixed(2)} kPa`;
        }
      } else if (taskId === 'fpo-cold-check') {
        const cropCold = CROP_COLD_CHAIN_PROFILES[curSim.modelId];
        const outOfBand =
          (cropCold.chillThresholdC > 0 && curWh.targetTempC < cropCold.chillThresholdC) ||
          curWh.targetTempC > cropCold.warmRiskTempC;
        if (outOfBand) {
          setWarehouseState((prev) => applyAutoSetup(prev));
          note = `Tuned FPO Cold-Room SCADA to ${cropCold.idealTempC}°C / ${cropCold.idealRhPct}% RH`;
          clearedFault = true;
        } else {
          note = `FPO SCADA verified · ${curWh.chamberTempC.toFixed(1)}°C · ${curWh.batches.length} lots sealed`;
        }
      } else if (taskId === 'harvest') {
        const cropName = activePresetRef.current.cropType.split('(')[0].trim();
        const maintDone = curWh.maintenance.filter((t) => t.completed).length;
        const advNow = computeAdvancedAgronomy(curPhys, curSim, curFault, maintDone);
        setWarehouseState((prev) => {
          const harvested = harvestTomatoBatch(
            prev,
            curPhys,
            cropName,
            advNow.brixDeg,
            advNow.berRiskPct,
            curSim.modelId,
          );
          const cropCold = CROP_COLD_CHAIN_PROFILES[curSim.modelId];
          const outOfBand =
            (cropCold.chillThresholdC > 0 && harvested.targetTempC < cropCold.chillThresholdC) ||
            harvested.targetTempC > cropCold.warmRiskTempC;
          if (outOfBand) {
            return applyAutoSetup(harvested);
          }
          return harvested;
        });
        note = `Hauled ${cropName} cart → FPO Cold Storage`;
      } else if (taskId === 'cistern-refill') {
        handleRefillCistern();
        note = 'Topped up rainwater cistern reserve';
        if (curPhys.cisternLevelPct < 24) clearedFault = true;
      } else if (taskId === 'pollination') {
        if (!curSim.autoClimate && curPhys.climate.rhPct > 78 && !curSim.hafOverride) {
          handleToggleHaf();
          note = `High RH (${Math.round(curPhys.climate.rhPct)}%) — started HAF fans`;
        } else if (!curSim.autoClimate && curPhys.climate.parUmol < 140 && !curSim.growLightOverride) {
          handleToggleGrowLight();
          note = `Low PAR (${Math.round(curPhys.climate.parUmol)} µmol) — switched on grow LEDs`;
        } else {
          note = `PAR ${Math.round(curPhys.climate.parUmol)} µmol · ${def.shortLabel} verified`;
        }
      } else if (taskId === 'weather-pond') {
        note = `Solar ${Math.round(curPhys.climate.solarWm2)} W/m² · rain ${curPhys.climate.rainMmHr.toFixed(1)} mm/h`;
      }

      const simHr = Math.floor(curPhys.climate.solarHour);
      const simMin = Math.floor((curPhys.climate.solarHour % 1) * 60);
      const timeLabel = `${String(simHr).padStart(2, '0')}:${String(simMin).padStart(2, '0')}`;

      setCaretakerState((prev) => {
        const nextLogId = caretakerLogSeqRef.current++;
        const nextLogs = [
          {
            id: nextLogId,
            timeLabel,
            taskLabel: def.shortLabel,
            note,
          },
          ...prev.logs,
        ].slice(0, 6);

        const nextCrates = prev.cratesDelivered + (taskId === 'harvest' ? 4 : 0);
        const nextFaults = prev.faultsCleared + (clearedFault || prev.isEmergency ? 1 : 0);

        // Execute user-queued tasks first (in both Auto and Manual mode!)
        if (prev.taskQueue.length > 0) {
          const [queuedNext, ...restQueue] = prev.taskQueue;
          return {
            ...prev,
            activeTaskId: queuedNext,
            taskQueue: restQueue,
            phase: 'walking',
            taskProgress: 0,
            isEmergency: false,
            emergencyReason: null,
            completedCount: prev.completedCount + 1,
            cratesDelivered: nextCrates,
            faultsCleared: nextFaults,
            lastAction: note,
            logs: nextLogs,
          };
        }

        if (prev.mode === 'auto') {
          const updatedMaint = curWh.maintenance.map((t) =>
            t.id === taskId ? { ...t, completed: true } : t,
          );
          const maintDone = updatedMaint.filter((t) => t.completed).length;
          const nextFault = clearedFault ? 'none' : curFault;
          const adv = computeAdvancedAgronomy(curPhys, curSim, nextFault, maintDone);
          const nextTask = pickNextAutoTask(
            curPhys,
            curSim,
            { ...curWh, maintenance: updatedMaint },
            adv,
            nextFault,
            taskId,
          );
          return {
            ...prev,
            activeTaskId: nextTask,
            phase: 'walking',
            taskProgress: 0,
            isEmergency: false,
            emergencyReason: null,
            completedCount: prev.completedCount + 1,
            cratesDelivered: nextCrates,
            faultsCleared: nextFaults,
            lastAction: note,
            logs: nextLogs,
          };
        }
        return {
          ...prev,
          activeTaskId: 'idle',
          phase: 'idle',
          taskProgress: 0,
          isEmergency: false,
          emergencyReason: null,
          completedCount: prev.completedCount + 1,
          cratesDelivered: nextCrates,
          faultsCleared: nextFaults,
          lastAction: note,
          logs: nextLogs,
        };
      });
    },
    [
      handleDripModeChange,
      handleFertigationModeChange,
      handleRefillCistern,
      handleToggleAutoClimate,
      handleToggleGrowLight,
      handleToggleHaf,
    ],
  );

  const handleCaretakerDoorModeChange = useCallback((doorMode: PolyhouseDoorMode) => {
    setCaretakerState((prev) => ({
      ...prev,
      doorMode,
      lastAction:
        doorMode === 'auto'
          ? 'Polyhouse doors set to Auto proximity airlock'
          : doorMode === 'open'
            ? 'Front double doors & rear service door held open'
            : 'Polyhouse doors locked closed for biosecurity seal',
    }));
  }, []);

  const syncStationLiveWeather = useCallback(async (station: RealWorldStation) => {
    setWeatherSyncStatus('loading');
    setWeatherError(null);
    try {
      const fetched = await fetchLiveStationWeather(station);
      setLiveWeather(fetched);
      liveWeatherRef.current = fetched;
      setWeatherSyncStatus('live');

      const curSimHours = physicsRef.current.simHours;
      const offset = (((fetched.localSolarHour - curSimHours) % 24) + 24) % 24;
      const nextState: SimulationState = {
        ...simStateRef.current,
        stationId: station.id,
        latitude: fetched.latitude,
        longitude: fetched.longitude,
        elevationM: fetched.elevationM,
        useLiveWeather: true,
        climateMode: 'diurnal',
        solarHourOffset: Number(offset.toFixed(2)),
      };
      setSimState(nextState);
      setPhysics((prev) =>
        syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, fetched),
      );
    } catch (err) {
      setWeatherSyncStatus('error');
      setWeatherError(
        err instanceof Error ? `WMO sync failed: ${err.message}` : 'WMO live weather unreachable',
      );
    }
  }, []);

  const handleSelectStation = useCallback(
    (stationId: string) => {
      const station =
        REAL_WORLD_STATIONS.find((s) => s.id === stationId) ?? REAL_WORLD_STATIONS[0];
      if (simStateRef.current.useLiveWeather) {
        void syncStationLiveWeather(station);
        return;
      }
      const nextState: SimulationState = {
        ...simStateRef.current,
        stationId: station.id,
        latitude: station.latitude,
        longitude: station.longitude,
        elevationM: station.elevationM,
        useLiveWeather: false,
      };
      setSimState(nextState);
      setPhysics((prev) =>
        syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, null),
      );
    },
    [syncStationLiveWeather],
  );

  const handleToggleLiveWeather = useCallback(() => {
    const cur = simStateRef.current;
    if (cur.useLiveWeather) {
      const nextState: SimulationState = { ...cur, useLiveWeather: false };
      setSimState(nextState);
      setWeatherSyncStatus('idle');
      setWeatherError(null);
      setPhysics((prev) =>
        syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, null),
      );
      return;
    }
    const presetStation = REAL_WORLD_STATIONS.find((s) => s.id === cur.stationId);
    const targetStation: RealWorldStation = presetStation ?? {
      id: cur.stationId ?? 'custom',
      name: `Custom Site (${(cur.latitude ?? 20).toFixed(2)}°, ${(cur.longitude ?? 73.8).toFixed(2)}°)`,
      region: 'Custom Coordinates',
      latitude: cur.latitude ?? 19.9975,
      longitude: cur.longitude ?? 73.7898,
      elevationM: cur.elevationM ?? 300,
      climateNote: 'Custom geographic coordinates',
    };
    void syncStationLiveWeather(targetStation);
  }, [syncStationLiveWeather]);

  const handleRefreshLiveWeather = useCallback(() => {
    const cur = simStateRef.current;
    const presetStation = REAL_WORLD_STATIONS.find((s) => s.id === cur.stationId);
    const targetStation: RealWorldStation = presetStation ?? {
      id: cur.stationId ?? 'custom',
      name: liveWeatherRef.current?.stationName ?? 'Custom Site',
      region: 'Custom Coordinates',
      latitude: cur.latitude ?? 19.9975,
      longitude: cur.longitude ?? 73.7898,
      elevationM: cur.elevationM ?? 300,
      climateNote: 'Custom geographic coordinates',
    };
    void syncStationLiveWeather(targetStation);
  }, [syncStationLiveWeather]);

  const handleApplyCustomCoords = useCallback(
    (lat: number, lon: number, label: string) => {
      const customStation: RealWorldStation = {
        id: 'custom',
        name: label,
        region: 'Custom Coordinates',
        latitude: lat,
        longitude: lon,
        elevationM: 250,
        climateNote: 'User-entered geographic site',
      };
      void syncStationLiveWeather(customStation);
    },
    [syncStationLiveWeather],
  );

  const liveAdvMetrics = useMemo(() => {
    const maintDone = warehouseState.maintenance.filter((t) => t.completed).length;
    return computeAdvancedAgronomy(physics, simState, scientificOverlays.faultMode, maintDone);
  }, [physics, simState, scientificOverlays.faultMode, warehouseState.maintenance]);

  const handleApplyRecipe = useCallback((recipe: CustomControlRecipe) => {
    const nextState: SimulationState = {
      ...simStateRef.current,
      dripMode: recipe.dripMode,
      pulseIrrigation: recipe.pulseIrrigation,
      autoMadPct: recipe.autoMadPct,
      flow: recipe.flow,
      fertigationMode: recipe.fertigationMode,
      targetEc: recipe.targetEc,
      autoClimate: recipe.autoClimate,
      ventOverride: recipe.ventOverride,
      shadeOverride: recipe.shadeOverride,
      fanOverride: recipe.fanOverride,
      foggerOverride: recipe.foggerOverride,
      growLightOverride: recipe.growLightOverride,
      hafOverride: recipe.hafOverride,
      co2Override: recipe.co2Override,
    };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleOptimizeForStage = useCallback(() => {
    const cur = simStateRef.current;
    const isHydro = cur.modelId === 'hydroponic-nft';
    const nextState: SimulationState = {
      ...cur,
      dripMode: isHydro ? 'on' : 'auto',
      pulseIrrigation: !isHydro,
      autoMadPct: cur.modelId === 'strawberry-cocopeat' ? 40 : 45,
      flow: activePresetRef.current.defaultFlow,
      fertigationMode: 'auto',
      autoClimate: true,
      climateProfileId: activePresetRef.current.defaultClimateProfile ?? 'balanced',
      ventOverride: false,
      shadeOverride: false,
      fanOverride: false,
      foggerOverride: false,
      growLightOverride: false,
      hafOverride: false,
      co2Override: false,
    };
    setSimState(nextState);
    setPhysics((prev) =>
      syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
    );
  }, []);

  const handleGuideAction = useCallback(
    (actionId: GuideFixActionId) => {
      switch (actionId) {
        case 'enable-pulse': {
          const nextState: SimulationState = {
            ...simStateRef.current,
            dripMode: 'auto',
            pulseIrrigation: true,
          };
          setSimState(nextState);
          setPhysics((prev) =>
            syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
          );
          break;
        }
        case 'start-flush':
          handleFertigationModeChange('flush');
          break;
        case 'optimize-climate': {
          const nextState: SimulationState = {
            ...simStateRef.current,
            autoClimate: true,
            climateProfileId: 'balanced',
          };
          setSimState(nextState);
          setPhysics((prev) =>
            syncInstantFluxes(prev, nextState, activePresetRef.current.emittersPerSqM, liveWeatherRef.current),
          );
          break;
        }
        case 'refill-cistern':
          handleRefillCistern();
          break;
        case 'optimize-warehouse':
          setWarehouseState((prev) => applyAutoSetup(prev));
          break;
        case 'dispatch-prune':
          handleCaretakerDispatch('prune');
          break;
        case 'dispatch-flush':
          handleCaretakerDispatch('drip-flush');
          break;
        case 'focus-roots':
          setSimState((prev) => ({ ...prev, mode: 'soil', showRoots: true }));
          setCameraFocusRequest((prev) => ({ preset: 'profile', seq: (prev?.seq ?? 0) + 1 }));
          break;
        case 'focus-macro':
          setSimState((prev) => ({ ...prev, mode: 'polyhouse' }));
          setCameraFocusRequest((prev) => ({ preset: 'crop-macro', seq: (prev?.seq ?? 0) + 1 }));
          break;
        case 'focus-warehouse':
          setCameraFocusRequest((prev) => ({
            preset: 'warehouse-inside',
            seq: (prev?.seq ?? 0) + 1,
          }));
          setCompanionTab('warehouse');
          break;
        case 'toggle-pipe-psi':
          setScientificOverlays((prev) => ({ ...prev, showPipePressure: !prev.showPipePressure }));
          break;
        case 'toggle-thermal':
          setScientificOverlays((prev) => ({
            ...prev,
            showThermalRibbon: !prev.showThermalRibbon,
          }));
          break;
        case 'apply-heatwave':
          handleApplyScenario('heatwave');
          break;
        case 'apply-leaching':
          handleApplyScenario('leaching');
          break;
      }
    },
    [
      handleApplyScenario,
      handleCaretakerDispatch,
      handleFertigationModeChange,
      handleRefillCistern,
    ],
  );

  const renderCompanionBody = () => (
    <>
      <div
        role="tablist"
        aria-label="Lab companion panels"
        className="ui-segment grid grid-cols-4 gap-1 shrink-0"
      >
        {COMPANION_TABS.map((tab) => {
          const active = companionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCompanionTab(tab.id)}
              className={`ui-btn py-1.5 text-label-md ${
                active ? 'ui-btn-primary' : 'ui-btn-ghost'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {companionTab === 'guide' ? (
        <ClassroomQACard
          embedded
          messages={messages}
          onSendQuestion={handleSendQuestion}
          onClearMessages={handleClearMessages}
          simState={simState}
          physics={physics}
          advMetrics={liveAdvMetrics}
          warehouse={warehouseState}
          onRunAction={handleGuideAction}
        />
      ) : companionTab === 'warehouse' ? (
        <WarehousePanel
          physics={physics}
          warehouse={warehouseState}
          modelId={simState.modelId}
          cropName={activePreset.cropType.split('(')[0].trim()}
          brixDeg={liveAdvMetrics.brixDeg}
          berRiskPct={liveAdvMetrics.berRiskPct}
          onHarvest={() => {
            setWarehouseState((prev) =>
              harvestTomatoBatch(
                prev,
                physics,
                activePreset.cropType.split('(')[0].trim(),
                liveAdvMetrics.brixDeg,
                liveAdvMetrics.berRiskPct,
                simState.modelId,
              ),
            );
            setFleetActionRequest((prev) => ({
              type: 'dispatch-shuttle',
              seq: (prev?.seq ?? 0) + 1,
            }));
          }}
          onDispatch={(batchId) => {
            setWarehouseState((prev) =>
              dispatchBatch(prev, batchId, Math.round(physics.daysAfterTransplant)),
            );
            setFleetActionRequest((prev) => ({
              type: 'dispatch-reefer',
              seq: (prev?.seq ?? 0) + 1,
            }));
          }}
          onToggleTask={(taskId) =>
            setWarehouseState((prev) => ({
              ...prev,
              maintenance: prev.maintenance.map((t) =>
                t.id === taskId ? { ...t, completed: !t.completed } : t,
              ),
            }))
          }
          onChangeTargetTemp={(targetTempC) =>
            setWarehouseState((prev) => ({ ...prev, targetTempC, autoSetupMode: false }))
          }
          onChangeTargetRh={(targetRhPct) =>
            setWarehouseState((prev) => ({ ...prev, targetRhPct, autoSetupMode: false }))
          }
          onToggleScrubber={() =>
            setWarehouseState((prev) => ({
              ...prev,
              ethyleneScrubberOn: !prev.ethyleneScrubberOn,
              autoSetupMode: false,
            }))
          }
          onToggleHydroCooler={() =>
            setWarehouseState((prev) => ({
              ...prev,
              hydroCoolerOn: !prev.hydroCoolerOn,
              autoSetupMode: false,
            }))
          }
          onAutoSetup={() => setWarehouseState((prev) => applyAutoSetup(prev))}
          onFocusWarehouse={() =>
            setCameraFocusRequest((prev) => ({
              preset: 'warehouse-inside',
              seq: (prev?.seq ?? 0) + 1,
            }))
          }
          onFocusLoadingBay={() =>
            setCameraFocusRequest((prev) => ({
              preset: 'warehouse',
              seq: (prev?.seq ?? 0) + 1,
            }))
          }
          fleetTelemetry={{ ...fleetTelemetry, autoFleet }}
          onDispatchShuttle={() =>
            setFleetActionRequest((prev) => ({
              type: 'dispatch-shuttle',
              seq: (prev?.seq ?? 0) + 1,
            }))
          }
          onDispatchReefer={() =>
            setFleetActionRequest((prev) => ({
              type: 'dispatch-reefer',
              seq: (prev?.seq ?? 0) + 1,
            }))
          }
          onToggleAutoFleet={() => setAutoFleet((v) => !v)}
          onFocusVehicle={(vehicleId: TransportVehicleId) =>
            setFleetActionRequest((prev) => ({
              type: 'focus',
              vehicleId,
              seq: (prev?.seq ?? 0) + 1,
            }))
          }
        />
      ) : (
        <LabControlsCard
          unitCode={activePreset.unitCode}
          simState={simState}
          physics={physics}
          section={companionTab}
          baseline={baseline}
          onToggleBaseline={handleToggleBaseline}
          onDripModeChange={handleDripModeChange}
          onTogglePulseIrrigation={handleTogglePulseIrrigation}
          onAutoMadChange={handleAutoMadChange}
          onFertigationModeChange={handleFertigationModeChange}
          onTargetEcChange={handleTargetEcChange}
          onRefillCistern={handleRefillCistern}
          onSeasonChange={handleSeasonChange}
          onSoilChange={handleSoilChange}
          onFlowChange={handleFlowChange}
          onDepthChange={(depth) => setSimState((prev) => ({ ...prev, depth }))}
          onToggleSensors={(showSensors) =>
            setSimState((prev) => ({ ...prev, showSensors }))
          }
          onToggleRoots={(showRoots) =>
            setSimState((prev) => ({ ...prev, showRoots }))
          }
          onApplyScenario={handleApplyScenario}
          onResetLab={handleResetLab}
          onToggleAutoClimate={handleToggleAutoClimate}
          onToggleVent={handleToggleVent}
          onToggleShade={handleToggleShade}
          onToggleFan={handleToggleFan}
          onToggleFogger={handleToggleFogger}
          onToggleGrowLight={handleToggleGrowLight}
          onToggleHaf={handleToggleHaf}
          onToggleCo2={handleToggleCo2}
          onApplyRecipe={handleApplyRecipe}
          onOptimizeForStage={handleOptimizeForStage}
        />
      )}
      {companionTab !== 'guide' && companionTab !== 'warehouse' && (
        <ScientificLabPanel
          simState={simState}
          physics={physics}
          overlays={scientificOverlays}
          maintenanceCompletedCount={warehouseState.maintenance.filter((t) => t.completed).length}
          onChange={setScientificOverlays}
          liveWeather={liveWeather}
          weatherSyncStatus={weatherSyncStatus}
          weatherError={weatherError}
          onSelectStation={handleSelectStation}
          onToggleLiveWeather={handleToggleLiveWeather}
          onRefreshLiveWeather={handleRefreshLiveWeather}
          onApplyCustomCoords={handleApplyCustomCoords}
          onFocusPhotosynthesis3D={() => handleOpen3DPhotosynthesis()}
          onOpenPhotosynthesisTopic={() => setActiveNav('photosynthesis')}
          onOpenLabSuite={(tab) => {
            setLabSuiteTab(tab);
            setActiveNav('guide');
          }}
        />
      )}
      {companionTab !== 'guide' && (
        <CaretakerPanel
          caretaker={caretakerState}
          modelId={simState.modelId}
          solarHour={physics.climate.solarHour}
          seasonId={simState.seasonId}
          weatherId={simState.weatherId}
          onModeChange={handleCaretakerModeChange}
          onDoorModeChange={handleCaretakerDoorModeChange}
          onCameraModeChange={handleCaretakerCameraModeChange}
          onDispatchTask={handleCaretakerDispatch}
          onQueueTask={handleCaretakerQueueTask}
          onRemoveQueued={handleCaretakerRemoveQueued}
          onClearQueue={handleCaretakerClearQueue}
          onStopTask={handleCaretakerStop}
          onToggleClickDispatch={handleCaretakerToggleClickDispatch}
          onToggleFpoCoworker={handleCaretakerToggleCoworker}
        />
      )}
    </>
  );

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {!projectorMode && (
        <Header
          activeNav={activeNav}
          onSelectNav={setActiveNav}
          onResetLab={handleResetLab}
        />
      )}

      <main
        className={
          projectorMode
            ? 'flex-1 w-full px-2 py-2 flex flex-col gap-2'
            : 'flex-1 max-w-[1840px] w-full mx-auto px-3 sm:px-5 py-2.5 flex flex-col gap-2.5'
        }
      >
        {/* Keep 3D Lab mounted across tab switches so WebGL context and camera state persist */}
        <div className={activeNav === 'labs' ? 'flex flex-col gap-2.5' : 'hidden'}>
          {/* Compact Single-Row Workspace Header + Farm Setup Switcher (hidden in Projector Mode) */}
          {!projectorMode && (
            <section className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-light-outline-variant/80">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
                <h1 className="font-headline text-title-lg sm:text-[22px] sm:leading-tight text-light-on-surface text-balance">
                  {activePreset.title}
                </h1>
                <div className="flex flex-wrap items-center gap-1.5 font-body text-body-md text-light-on-surface-variant tabular-nums">
                  <span>{activePreset.cropType.split('(')[0].trim()}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Day {Math.round(physics.daysAfterTransplant)} of {calendar.cycleDays}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-light-primary">{physics.cropStageLabel}</span>
                  {physics.climate.stationName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={physics.climate.isLiveWeather ? 'text-light-primary font-mono text-[11px]' : 'font-mono text-[11px]'}>
                        {physics.climate.stationName}
                        {physics.climate.isLiveWeather ? ' (Live WMO)' : ''}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div
                role="group"
                aria-label="Choose crop and cultivation system"
                className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full xl:w-auto"
              >
                {FARM_MODEL_PRESETS.map((preset) => {
                  const active = simState.modelId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectModel(preset.id)}
                      title={`${preset.title} — ${preset.growingMediumLabel} · ${preset.climateSweetSpot} · ${preset.coldChainSummary}`}
                      className={`text-left px-2.5 py-1.5 rounded-md border transition-colors duration-150 cursor-pointer flex flex-col gap-0.5 min-w-0 ${
                        active
                          ? 'bg-light-surface-variant border-light-primary text-light-on-surface'
                          : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface-variant hover:border-light-primary/60 hover:text-light-on-surface'
                      }`}
                    >
                      <span
                        className={`font-label text-[12px] leading-tight truncate ${
                          active ? 'text-light-primary' : 'text-light-on-surface'
                        }`}
                      >
                        {preset.shortName}
                      </span>
                      <span className="font-mono text-[10px] leading-tight text-light-on-surface-variant truncate tabular-nums">
                        {preset.growingMediumLabel} · {preset.cycleDays}d
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Spacious Two-Zone Lab: Single Persistent 3D Viewport (never remounts WebGL on Expand/Projector toggle) */}
          <section
            className={
              isExpandedView || projectorMode
                ? 'relative flex flex-col gap-3'
                : 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_316px] xl:grid-cols-[minmax(0,1fr)_336px] gap-3 items-start'
            }
          >
            <ClassroomViewport
              simState={simState}
              physics={physics}
              isVisible={activeNav === 'labs'}
              isExpanded={isExpandedView || projectorMode}
              onToggleExpand={() => {
                if (projectorMode) {
                  setProjectorMode(false);
                  return;
                }
                setIsExpandedView((v) => !v);
              }}
              showExpandedDrawer={projectorMode ? false : showExpandedDrawer}
              onToggleExpandedDrawer={
                projectorMode ? undefined : () => setShowExpandedDrawer((v) => !v)
              }
              onModeChange={handleModeChange}
              onTogglePlay={handleTogglePlay}
              onSpeedChange={handleSpeedChange}
              onClimateModeChange={handleClimateModeChange}
              onSeasonChange={handleSeasonChange}
              onWeatherChange={handleWeatherChange}
              onClimateProfileChange={handleClimateProfileChange}
              onApplyCropOptimalClimate={handleApplyCropOptimalClimate}
              onScrubSolarHour={handleScrubSolarHour}
              onAdvanceDays={handleAdvanceDays}
              onScrubCropDay={handleScrubCropDay}
              onToggleAutoClimate={handleToggleAutoClimate}
              onToggleVent={handleToggleVent}
              onToggleShade={handleToggleShade}
              onToggleFan={handleToggleFan}
              onToggleFogger={handleToggleFogger}
              onToggleGrowLight={handleToggleGrowLight}
              onToggleHaf={handleToggleHaf}
              onToggleCo2={handleToggleCo2}
              onOpenPlan={() => setActiveNav('plan')}
              selectionResetKey={selectionResetKey}
              scientificOverlays={scientificOverlays}
              warehouseState={warehouseState}
              onWarehousePatch={(partial) =>
                setWarehouseState((prev) => ({ ...prev, ...partial }))
              }
              onWarehouseAutoSetup={() => setWarehouseState((prev) => applyAutoSetup(prev))}
              caretakerState={caretakerState}
              onCaretakerPhase={handleCaretakerPhase}
              onCaretakerTaskComplete={handleCaretakerTaskComplete}
              onCaretakerManualMove={handleCaretakerManualMove}
              onCaretakerFollowToggle={handleCaretakerFollowToggle}
              onCaretakerDistanceDelta={handleCaretakerDistanceDelta}
              onCaretakerBiosecurityChange={handleCaretakerBiosecurityChange}
              onCaretakerCustomWalkArrive={handleCaretakerCustomWalkArrive}
              onCaretakerClickDispatchTask={handleCaretakerDispatch}
              onCaretakerClickDispatchPoint={handleCaretakerClickDispatchPoint}
              onCaretakerCoworkerStatus={handleCaretakerCoworkerStatus}
              onCaretakerToggleClickDispatch={handleCaretakerToggleClickDispatch}
              cameraFocusRequest={cameraFocusRequest}
              onSensorChange={setSelectedSensor}
              onPlantChange={setSelectedPlant}
              biocontrol={biocontrol}
              projectorMode={projectorMode}
              onToggleProjectorMode={() => setProjectorMode((v) => !v)}
              onOpenMicroscope={(specimen = 'stomata') =>
                setMicroscopeModal({ open: true, specimen })
              }
              onExportCsvReport={handleExportCsvReport}
              cameraBookmarks={cameraBookmarks}
              onSaveBookmark={handleSaveBookmark}
              onDeleteBookmark={handleDeleteBookmark}
              telemetryHistory={telemetryHistory}
              onDripModeChange={handleDripModeChange}
              onTogglePulseIrrigation={handleTogglePulseIrrigation}
              onRefillCistern={handleRefillCistern}
              onToggleShowSensors={() =>
                setSimState((prev) => ({ ...prev, showSensors: !prev.showSensors }))
              }
              onHarvestLot={() => {
                setWarehouseState((prev) =>
                  harvestTomatoBatch(
                    prev,
                    physics,
                    activePreset.cropType.split('(')[0].trim(),
                    liveAdvMetrics.brixDeg,
                    liveAdvMetrics.berRiskPct,
                    simState.modelId,
                  ),
                );
                setFleetActionRequest((prev) => ({
                  type: 'dispatch-shuttle',
                  seq: (prev?.seq ?? 0) + 1,
                }));
              }}
              onDispatchOldestLot={() => {
                setWarehouseState((prev) => {
                  const oldest = prev.batches[0];
                  if (!oldest) return prev;
                  return dispatchBatch(prev, oldest.id, Math.round(physics.daysAfterTransplant));
                });
                setFleetActionRequest((prev) => ({
                  type: 'dispatch-reefer',
                  seq: (prev?.seq ?? 0) + 1,
                }));
              }}
              fleetActionRequest={fleetActionRequest}
              autoFleet={autoFleet}
              onFleetTelemetry={setFleetTelemetry}
            />

            {isExpandedView || projectorMode ? (
              !projectorMode && showExpandedDrawer && (
                <aside
                  aria-label="Live control drawer"
                  className="lg:absolute lg:top-14 lg:right-4 lg:bottom-20 lg:w-[340px] lg:z-20 p-3.5 rounded-lg bg-light-surface-container-lowest/95 lg:backdrop-blur-md border border-light-outline-variant shadow-2xl flex flex-col gap-3 lg:overflow-y-auto agri-scroll"
                >
                  {renderCompanionBody()}
                  <button
                    type="button"
                    onClick={() => setShowExpandedDrawer(false)}
                    className="ui-btn ui-btn-surface self-end px-2.5 py-1 text-label-sm"
                  >
                    Hide Panel
                  </button>
                </aside>
              )
            ) : (
              <aside className="lg:sticky lg:top-2.5 lg:max-h-[calc(100vh-106px)] lg:overflow-y-auto agri-scroll p-3.5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant/90 shadow-lg flex flex-col gap-3">
                {renderCompanionBody()}
              </aside>
            )}
          </section>
        </div>

        {activeNav === 'photosynthesis' && (
          <PhotosynthesisTopicView
            simState={simState}
            physics={physics}
            showPhotosynthesis3D={Boolean(scientificOverlays.showPhotosynthesisSystem)}
            onTogglePhotosynthesis3D={() =>
              setScientificOverlays((prev) => ({
                ...prev,
                showPhotosynthesisSystem: !prev.showPhotosynthesisSystem,
              }))
            }
            onScrubSolarHour={handleScrubSolarHour}
            onTogglePlay={handleTogglePlay}
            onSpeedChange={handleSpeedChange}
            onWeatherChange={handleWeatherChange}
            onOpen3DPhotosynthesis={handleOpen3DPhotosynthesis}
            onOpenMicroscope={() => setMicroscopeModal({ open: true, specimen: 'chloroplast' })}
          />
        )}

        {activeNav === 'plan' && (
          <CultivationPlanView
            simState={simState}
            physics={physics}
            activePreset={activePreset}
            onSetCropDay={handleSetCropDay}
            onOpenLab={() => setActiveNav('labs')}
          />
        )}

        {activeNav === 'guide' && (
          <div className="flex flex-col gap-4 pb-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-light-outline-variant">
              <div className="ui-segment inline-flex flex-wrap items-center gap-1" role="tablist" aria-label="Lab Suite modules">
                {(
                  [
                    { id: 'systems', label: 'IPM, Microgrid & ROI' },
                    { id: 'experiments', label: 'Challenges, A/B & 365-Day' },
                    { id: 'soil', label: 'Soil & Data Reference' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={labSuiteTab === t.id}
                    onClick={() => setLabSuiteTab(t.id)}
                    className={`ui-btn px-3 py-1.5 text-label-md ${
                      labSuiteTab === t.id ? 'ui-btn-primary' : 'ui-btn-ghost'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMicroscopeModal({ open: true, specimen: 'root-hair' })}
                  className="ui-btn ui-btn-surface px-3 py-1 text-label-sm text-light-primary"
                >
                  3D Microscope
                </button>
                <button
                  type="button"
                  onClick={handleExportCsvReport}
                  className="ui-btn ui-btn-surface px-3 py-1 text-label-sm"
                >
                  Export CSV Report
                </button>
              </div>
            </div>

            {labSuiteTab === 'systems' && (
              <SystemsLedgerView
                simState={simState}
                physics={physics}
                adv={liveAdvMetrics}
                warehouseState={warehouseState}
                biocontrol={biocontrol}
                onToggleBiocontrol={handleToggleBiocontrol}
                onInspectInterior3D={() => {
                  setActiveNav('labs');
                  setCameraFocusRequest((prev) => ({
                    preset: 'interior',
                    seq: (prev?.seq ?? 0) + 1,
                  }));
                }}
                onOpenMicroscope={() => setMicroscopeModal({ open: true, specimen: 'stomata' })}
              />
            )}

            {labSuiteTab === 'experiments' && (
              <ExperimentsAndRotationView
                simState={simState}
                physics={physics}
                adv={liveAdvMetrics}
                warehouseState={warehouseState}
                biocontrol={biocontrol}
                onLaunchChallenge={handleLaunchChallenge}
              />
            )}

            {labSuiteTab === 'soil' && (
              <DataAndSoilGuideView
                simState={simState}
                physics={physics}
                activePreset={activePreset}
                onSoilChange={handleSoilChange}
                onOpenLab={() => setActiveNav('labs')}
              />
            )}
          </div>
        )}

        {activeNav === 'models' && (
          <FarmModelsView
            activeModelId={simState.modelId}
            onSelectModel={handleSelectModel}
          />
        )}
      </main>

      <Microscope3DModal
        open={microscopeModal.open}
        initialSpecimen={microscopeModal.specimen}
        simState={simState}
        physics={physics}
        onClose={() => setMicroscopeModal((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
