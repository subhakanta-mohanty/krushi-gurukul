import { useEffect, useRef, useState } from 'react';
import { AgriSceneManager } from '../scene/AgriSceneManager';
import {
  CameraPreset,
  ClimateMode,
  ClimateProfileId,
  DripMode,
  FpoDoorId,
  FpoDoorMode,
  FpoDoorSnapshot,
  InteractiveBoardId,
  LiveTelemetrySample,
  PhysicsSnapshot,
  PlantTelemetry,
  SeasonId,
  SensorNodeTelemetry,
  SimulationState,
  ViewMode,
  WeatherId,
} from '../types/classroom';
import { LiveBoardControlPopup } from './LiveBoardControlPopup';
import { CaretakerState, CaretakerTaskId } from '../simulation/caretakerSystem';
import {
  getLiveActionAlert,
  STATION_SENSOR_SPECS,
} from '../data/agronomyData';
import {
  CLIMATE_PROFILES,
  classifyCropClimateFit,
  classifyVpdStatus,
  CROP_CLIMATE_ENVELOPES,
  CULTIVATION_PLANS,
  formatSolarClock,
  WEATHER_PARAMS,
} from '../simulation/cropCultivation';
import { ScientificOverlayOptions } from '../simulation/advancedAgronomy';
import { WarehouseState } from '../simulation/postHarvestPhysics';
import { BiocontrolState, CameraBookmark } from '../simulation/farmSystemsSuite';
import { MicroscopeSpecimenId } from './Microscope3DModal';
import {
  FleetTelemetrySnapshot,
  TransportVehicleId,
} from '../scene/transportVehicles3D';

export interface FleetActionRequest {
  type: 'dispatch-shuttle' | 'dispatch-reefer' | 'focus';
  vehicleId?: TransportVehicleId;
  seq: number;
}

interface ClassroomViewportProps {
  simState: SimulationState;
  physics: PhysicsSnapshot;
  isVisible: boolean;
  isExpanded: boolean;
  onToggleExpand: () => void;
  showExpandedDrawer?: boolean;
  onToggleExpandedDrawer?: () => void;
  onModeChange: (mode: ViewMode) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: 1 | 5 | 20) => void;
  onClimateModeChange: (mode: ClimateMode) => void;
  onSeasonChange?: (seasonId: SeasonId) => void;
  onWeatherChange: (weatherId: WeatherId) => void;
  onClimateProfileChange: (profileId: ClimateProfileId) => void;
  onApplyCropOptimalClimate?: () => void;
  onScrubSolarHour: (hour: number) => void;
  onAdvanceDays: (days: number) => void;
  onScrubCropDay: (targetDat: number) => void;
  onToggleAutoClimate: () => void;
  onToggleVent: () => void;
  onToggleShade: () => void;
  onToggleFan: () => void;
  onToggleFogger: () => void;
  onToggleGrowLight: () => void;
  onToggleHaf: () => void;
  onToggleCo2: () => void;
  onOpenPlan: () => void;
  selectionResetKey?: number;
  scientificOverlays?: ScientificOverlayOptions;
  warehouseState?: WarehouseState;
  onWarehousePatch?: (partial: Partial<WarehouseState>) => void;
  onWarehouseAutoSetup?: () => void;
  caretakerState?: CaretakerState;
  onCaretakerPhase?: (phase: 'idle' | 'walking' | 'working', progress: number) => void;
  onCaretakerTaskComplete?: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
  onCaretakerManualMove?: () => void;
  onCaretakerFollowToggle?: (next?: boolean) => void;
  onCaretakerDistanceDelta?: (meters: number) => void;
  onCaretakerBiosecurityChange?: (sanitized: boolean, atFootbath: boolean) => void;
  onCaretakerCustomWalkArrive?: (label: string) => void;
  onCaretakerClickDispatchTask?: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
  onCaretakerClickDispatchPoint?: (label: string) => void;
  onCaretakerCoworkerStatus?: (status: string) => void;
  onCaretakerToggleClickDispatch?: () => void;
  cameraFocusRequest?: { preset: CameraPreset; seq: number } | null;
  onSensorChange?: (sensor: SensorNodeTelemetry | null) => void;
  onPlantChange?: (plant: PlantTelemetry | null) => void;
  biocontrol?: BiocontrolState;
  projectorMode?: boolean;
  onToggleProjectorMode?: () => void;
  onOpenMicroscope?: (specimen?: MicroscopeSpecimenId) => void;
  onExportCsvReport?: () => void;
  cameraBookmarks?: CameraBookmark[];
  onSaveBookmark?: (bookmark: CameraBookmark) => void;
  onDeleteBookmark?: (id: string) => void;
  telemetryHistory?: LiveTelemetrySample[];
  onDripModeChange?: (mode: DripMode) => void;
  onTogglePulseIrrigation?: () => void;
  onRefillCistern?: () => void;
  onToggleShowSensors?: () => void;
  onHarvestLot?: () => void;
  onDispatchOldestLot?: () => void;
  fleetActionRequest?: FleetActionRequest | null;
  autoFleet?: boolean;
  onFleetTelemetry?: (telemetry: FleetTelemetrySnapshot) => void;
}

const MODE_OPTIONS: Array<{ id: ViewMode; label: string; keyHint: string }> = [
  { id: 'polyhouse', label: 'Full View', keyHint: '1' },
  { id: 'soil', label: 'Soil Layers', keyHint: '2' },
  { id: 'moisture', label: 'Moisture Map', keyHint: '3' },
];

const PRIMARY_CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'isometric', label: 'Farm' },
  { id: 'photosynthesis', label: 'Photosynthesis' },
  { id: 'panorama', label: 'Panorama' },
  { id: 'interior', label: 'Inside' },
  { id: 'walkthrough', label: 'Walk' },
  { id: 'sky-sun', label: 'Sky & Sun' },
  { id: 'warehouse', label: 'Warehouse' },
];

const EXTRA_CAMERA_PRESETS: Array<{ id: CameraPreset; label: string; hint: string }> = [
  { id: 'crop-macro', label: 'Crop Macro', hint: 'Close-up of canopy & fruit clusters' },
  { id: 'warehouse-inside', label: 'FPO Cold Chamber', hint: 'Inside 26×20m Zone A racks & pre-cooler' },
  { id: 'warehouse-grading', label: 'FPO Grading Hall', hint: 'Inside Zone B conveyor, SCADA & scale' },
  { id: 'warehouse-walk', label: 'Walk Into FPO', hint: 'First-person walk through 5 FPO doors' },
  { id: 'utility', label: 'Exhaust & Utility', hint: 'Rear exhaust fans, cistern & MCC panel' },
  { id: 'weather', label: 'Weather Station', hint: 'Outdoor anemometer & solar pyranometer' },
  { id: 'profile', label: 'Side Profile', hint: 'Level side view for soil cutaway' },
  { id: 'topdown', label: 'Top-Down', hint: 'Overhead plan layout of beds & aisles' },
];

const CLIMATE_OPTIONS: Array<{ id: ClimateMode; label: string }> = [
  { id: 'diurnal', label: 'Live 24h' },
  { id: 'midday', label: 'Midday' },
  { id: 'night', label: 'Night' },
];

const SEASON_OPTIONS: Array<{ id: SeasonId; label: string }> = [
  { id: 'spring', label: 'Spring' },
  { id: 'summer', label: 'Summer' },
  { id: 'winter', label: 'Winter' },
];
const WEATHER_OPTIONS: WeatherId[] = ['clear', 'cloudy', 'rain', 'hot-wind'];
const PROFILE_OPTIONS: ClimateProfileId[] = ['balanced', 'propagation', 'cool-dry'];

const SPEED_OPTIONS: Array<1 | 5 | 20> = [1, 5, 20];

export function ClassroomViewport({
  simState,
  physics,
  isVisible,
  isExpanded,
  onToggleExpand,
  showExpandedDrawer = false,
  onToggleExpandedDrawer,
  onModeChange,
  onTogglePlay,
  onSpeedChange,
  onClimateModeChange,
  onSeasonChange,
  onWeatherChange,
  onClimateProfileChange,
  onApplyCropOptimalClimate,
  onScrubSolarHour,
  onAdvanceDays,
  onScrubCropDay,
  onToggleAutoClimate,
  onToggleVent,
  onToggleShade,
  onToggleFan,
  onToggleFogger,
  onToggleGrowLight,
  onToggleHaf,
  onToggleCo2,
  onOpenPlan,
  selectionResetKey = 0,
  scientificOverlays,
  warehouseState,
  onWarehousePatch,
  onWarehouseAutoSetup,
  caretakerState,
  onCaretakerPhase,
  onCaretakerTaskComplete,
  onCaretakerManualMove,
  onCaretakerFollowToggle,
  onCaretakerDistanceDelta,
  onCaretakerBiosecurityChange,
  onCaretakerCustomWalkArrive,
  onCaretakerClickDispatchTask,
  onCaretakerClickDispatchPoint,
  onCaretakerCoworkerStatus,
  onCaretakerToggleClickDispatch,
  cameraFocusRequest,
  onSensorChange,
  onPlantChange,
  biocontrol,
  projectorMode = false,
  onToggleProjectorMode,
  onOpenMicroscope,
  onExportCsvReport,
  cameraBookmarks = [],
  onSaveBookmark,
  onDeleteBookmark,
  telemetryHistory = [],
  onDripModeChange,
  onTogglePulseIrrigation,
  onRefillCistern,
  onToggleShowSensors,
  onHarvestLot,
  onDispatchOldestLot,
  fleetActionRequest,
  autoFleet = true,
  onFleetTelemetry,
}: ClassroomViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<AgriSceneManager | null>(null);
  const onSensorChangeRef = useRef(onSensorChange);
  const onPlantChangeRef = useRef(onPlantChange);
  const onFleetTelemetryRef = useRef(onFleetTelemetry);
  onSensorChangeRef.current = onSensorChange;
  onPlantChangeRef.current = onPlantChange;
  onFleetTelemetryRef.current = onFleetTelemetry;

  const [selectedSensor, setSelectedSensor] = useState<SensorNodeTelemetry | null>(null);
  const [selectedPlant, setSelectedPlant] = useState<PlantTelemetry | null>(null);
  const [selectedBoardId, setSelectedBoardId] = useState<InteractiveBoardId | null>(null);
  const [fpoDoorSnapshot, setFpoDoorSnapshot] = useState<FpoDoorSnapshot | null>(null);
  const [hoverHint, setHoverHint] = useState<string | null>(null);
  const [scaleTareKg, setScaleTareKg] = useState(0);
  const [activeCamPreset, setActiveCamPreset] = useState<CameraPreset | null>('isometric');
  const [navMode, setNavMode] = useState<'orbit' | 'pan'>('orbit');
  const [moreViewsOpen, setMoreViewsOpen] = useState(false);
  const moreViewsRef = useRef<HTMLDivElement | null>(null);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const bookmarksRef = useRef<HTMLDivElement | null>(null);
  const [pinnedGaugeBar, setPinnedGaugeBar] = useState(true);
  const [showSolarArc, setShowSolarArc] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [showClimateDrawer, setShowClimateDrawer] = useState(false);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    if (!moreViewsOpen && !bookmarksOpen) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (moreViewsRef.current && !moreViewsRef.current.contains(e.target as Node)) {
        setMoreViewsOpen(false);
      }
      if (bookmarksRef.current && !bookmarksRef.current.contains(e.target as Node)) {
        setBookmarksOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutsideClick);
    return () => window.removeEventListener('mousedown', onOutsideClick);
  }, [moreViewsOpen, bookmarksOpen]);

  // Mount Three.js scene once and preserve across tab switches
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let manager: AgriSceneManager | null = null;
    try {
      manager = new AgriSceneManager(el, simState, physics, {
        onUserOrbitStart: () => {
          setActiveCamPreset(null);
        },
        onWalkthroughExit: () => {
          setActiveCamPreset((prev) =>
            prev === 'walkthrough' || prev === 'warehouse-walk' ? null : prev,
          );
        },
        onSensorSelect: (sensor) => {
          setSelectedSensor(sensor);
          onSensorChangeRef.current?.(sensor);
        },
        onPlantSelect: (plant) => {
          setSelectedPlant(plant);
          onPlantChangeRef.current?.(plant);
        },
        onBoardSelect: (boardId) => {
          setSelectedBoardId(boardId);
        },
        onFpoDoorChange: (snapshot) => {
          setFpoDoorSnapshot(snapshot);
        },
        onFleetTelemetry: (telemetry) => {
          onFleetTelemetryRef.current?.(telemetry);
        },
        onHoverHint: (hint) => {
          setHoverHint(hint);
        },
        onContextError: () => {
          setWebglError(true);
        },
      });
      sceneRef.current = manager;
      const initDoors = manager.getFpoDoorSnapshot();
      if (initDoors) setFpoDoorSnapshot(initDoors);
    } catch {
      setWebglError(true);
    }

    return () => {
      manager?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push live physics snapshot & state updates into Three.js without tearing down WebGL context
  useEffect(() => {
    sceneRef.current?.updatePhysics(physics, simState);
  }, [physics, simState]);

  useEffect(() => {
    if (scientificOverlays) {
      sceneRef.current?.setScientificOverlays(scientificOverlays);
    }
  }, [scientificOverlays]);

  useEffect(() => {
    if (warehouseState) {
      sceneRef.current?.setWarehouseState(warehouseState);
    }
  }, [warehouseState]);

  const onCaretakerPhaseRef = useRef(onCaretakerPhase);
  const onCaretakerTaskCompleteRef = useRef(onCaretakerTaskComplete);
  const onCaretakerManualMoveRef = useRef(onCaretakerManualMove);
  const onCaretakerDistanceDeltaRef = useRef(onCaretakerDistanceDelta);
  const onCaretakerBiosecurityChangeRef = useRef(onCaretakerBiosecurityChange);
  const onCaretakerCustomWalkArriveRef = useRef(onCaretakerCustomWalkArrive);
  const onCaretakerClickDispatchTaskRef = useRef(onCaretakerClickDispatchTask);
  const onCaretakerClickDispatchPointRef = useRef(onCaretakerClickDispatchPoint);
  const onCaretakerCoworkerStatusRef = useRef(onCaretakerCoworkerStatus);
  onCaretakerPhaseRef.current = onCaretakerPhase;
  onCaretakerTaskCompleteRef.current = onCaretakerTaskComplete;
  onCaretakerManualMoveRef.current = onCaretakerManualMove;
  onCaretakerDistanceDeltaRef.current = onCaretakerDistanceDelta;
  onCaretakerBiosecurityChangeRef.current = onCaretakerBiosecurityChange;
  onCaretakerCustomWalkArriveRef.current = onCaretakerCustomWalkArrive;
  onCaretakerClickDispatchTaskRef.current = onCaretakerClickDispatchTask;
  onCaretakerClickDispatchPointRef.current = onCaretakerClickDispatchPoint;
  onCaretakerCoworkerStatusRef.current = onCaretakerCoworkerStatus;

  useEffect(() => {
    sceneRef.current?.setCaretakerCallbacks({
      onPhaseChange: (phase, progress) => onCaretakerPhaseRef.current?.(phase, progress),
      onTaskComplete: (taskId) => onCaretakerTaskCompleteRef.current?.(taskId),
      onManualMove: () => onCaretakerManualMoveRef.current?.(),
      onDistanceDelta: (meters) => onCaretakerDistanceDeltaRef.current?.(meters),
      onBiosecurityChange: (sanitized, atFootbath) =>
        onCaretakerBiosecurityChangeRef.current?.(sanitized, atFootbath),
      onCustomWalkArrive: (label) => onCaretakerCustomWalkArriveRef.current?.(label),
      onClickDispatchTask: (taskId) => onCaretakerClickDispatchTaskRef.current?.(taskId),
      onClickDispatchPoint: (label) => onCaretakerClickDispatchPointRef.current?.(label),
      onCoworkerStatus: (status) => onCaretakerCoworkerStatusRef.current?.(status),
    });
  }, []);

  useEffect(() => {
    if (caretakerState) {
      sceneRef.current?.setCaretakerState(
        caretakerState.mode,
        caretakerState.activeTaskId,
        caretakerState.followCamera,
        caretakerState.manualCommandSeq,
        caretakerState.doorMode,
        caretakerState.cameraMode,
        caretakerState.clickDispatchMode,
        caretakerState.isEmergency,
        caretakerState.fpoCoworkerEnabled,
      );
    }
  }, [caretakerState]);

  useEffect(() => {
    if (biocontrol) {
      sceneRef.current?.setBiocontrolState(biocontrol);
    }
  }, [biocontrol]);

  useEffect(() => {
    if (cameraFocusRequest) {
      setActiveCamPreset(cameraFocusRequest.preset);
      sceneRef.current?.setCameraPreset(cameraFocusRequest.preset);
    }
  }, [cameraFocusRequest]);

  useEffect(() => {
    sceneRef.current?.setAutoFleet(autoFleet);
  }, [autoFleet]);

  useEffect(() => {
    if (!fleetActionRequest || !sceneRef.current) return;
    if (fleetActionRequest.type === 'dispatch-shuttle') {
      sceneRef.current.dispatchFarmShuttle();
    } else if (fleetActionRequest.type === 'dispatch-reefer') {
      sceneRef.current.dispatchReeferTruck();
    } else if (fleetActionRequest.type === 'focus' && fleetActionRequest.vehicleId) {
      setActiveCamPreset(null);
      sceneRef.current.focusVehicle(fleetActionRequest.vehicleId);
    }
  }, [fleetActionRequest]);

  // Refresh renderer size when returning to the 3D Lab tab or toggling Expanded / Projector layout
  useEffect(() => {
    if (isVisible) {
      window.requestAnimationFrame(() => {
        sceneRef.current?.refreshLayout();
      });
    }
  }, [isVisible, isExpanded, showExpandedDrawer, projectorMode]);

  // Clear stale 3D sensor/plant selections when switching farm setups or resetting the lab
  useEffect(() => {
    setSelectedSensor(null);
    setSelectedPlant(null);
    onSensorChangeRef.current?.(null);
    onPlantChangeRef.current?.(null);
    sceneRef.current?.clearSelectedSensor();
    sceneRef.current?.clearSelectedPlant();
  }, [simState.modelId, selectionResetKey]);

  // Keyboard shortcuts for modes (1, 2, 3), space (Play/Pause), reset (R), and HUD toggle (H)
  useEffect(() => {
    if (!isVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === '1') onModeChange('polyhouse');
      else if (e.key === '2') onModeChange('soil');
      else if (e.key === '3') onModeChange('moisture');
      else if (e.key === ' ') {
        e.preventDefault();
        onTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        setActiveCamPreset('isometric');
        sceneRef.current?.resetCamera();
      } else if (e.key === 'h' || e.key === 'H') {
        setHudVisible((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVisible, onModeChange, onTogglePlay]);

  const healthLabel =
    physics.healthState === 'OVER-SATURATED'
      ? 'Too Wet'
      : physics.healthState === 'DRY STRESS'
        ? 'Needs Water'
        : 'Healthy';

  const healthColorClass =
    physics.healthState === 'OVER-SATURATED'
      ? 'text-light-secondary'
      : physics.healthState === 'DRY STRESS'
        ? 'text-accent'
        : 'text-light-primary';

  const handlePresetClick = (preset: CameraPreset) => {
    if (caretakerState?.followCamera) onCaretakerFollowToggle?.(false);
    setActiveCamPreset(preset);
    setMoreViewsOpen(false);
    sceneRef.current?.setCameraPreset(preset);
  };

  const handleNavModeChange = (mode: 'orbit' | 'pan') => {
    if (activeCamPreset === 'walkthrough') {
      sceneRef.current?.exitWalkthrough(true);
    }
    setNavMode(mode);
    sceneRef.current?.setNavMode(mode);
  };

  const handleReset = () => {
    if (caretakerState?.followCamera) onCaretakerFollowToggle?.(false);
    setActiveCamPreset('isometric');
    setNavMode('orbit');
    sceneRef.current?.setNavMode('orbit');
    sceneRef.current?.resetCamera();
  };

  const handleFocusActive = () => {
    if (selectedPlant || selectedSensor) {
      setActiveCamPreset(null);
      sceneRef.current?.focusActiveSelection();
    } else {
      handleReset();
    }
  };

  const handleCloseSensor = () => {
    setSelectedSensor(null);
    onSensorChangeRef.current?.(null);
    sceneRef.current?.clearSelectedSensor();
  };

  const handleClosePlant = () => {
    setSelectedPlant(null);
    onPlantChangeRef.current?.(null);
    sceneRef.current?.clearSelectedPlant();
  };

  const handleToggleAudio = () => {
    const next = !audioEnabled;
    const active = sceneRef.current?.setAudioEnabled(next) ?? next;
    setAudioEnabled(active);
  };

  const handleToggleSolarArc = () => {
    const next = !showSolarArc;
    setShowSolarArc(next);
    sceneRef.current?.setShowSolarArc(next);
  };

  const isNft = simState.modelId === 'hydroponic-nft';
  const calendar = CULTIVATION_PLANS[simState.modelId];
  const cropClimateEnv = CROP_CLIMATE_ENVELOPES[simState.modelId];
  const cropClimateFit = classifyCropClimateFit(physics.climate, simState.modelId);
  const seasonLabelShort =
    simState.seasonId === 'winter'
      ? 'Winter'
      : simState.seasonId === 'spring'
        ? 'Spring'
        : 'Summer';
  const vpdStatus = classifyVpdStatus(physics.climate.vpdKpa, simState.modelId);
  const vpdColorClass =
    vpdStatus.tone === 'warn'
      ? 'text-accent'
      : vpdStatus.tone === 'humid'
        ? 'text-light-secondary'
        : 'text-light-primary';

  const renderInspectorBody = () => {
    if (selectedSensor) {
      const status = selectedSensor.status ?? 'Optimal';
      const statusCls =
        status === 'Stress'
          ? 'bg-red-500/20 text-red-300 border-red-400/40'
          : status === 'Watch'
            ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
            : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40';
      const gaugePct = selectedSensor.gaugePct ?? Math.max(4, Math.min(100, (selectedSensor.moisturePct / 50) * 100));
      const optMin = selectedSensor.optimalMinPct ?? 30;
      const optMax = selectedSensor.optimalMaxPct ?? 72;
      const pts = selectedSensor.sparkline && selectedSensor.sparkline.length >= 2
        ? selectedSensor.sparkline
        : [selectedSensor.moisturePct - 0.5, selectedSensor.moisturePct];
      const minV = Math.min(...pts) - 0.25;
      const maxV = Math.max(...pts) + 0.25;
      const spanV = Math.max(0.4, maxV - minV);
      const sparkPoints = pts
        .map((val, i) => {
          const x = (i / Math.max(1, pts.length - 1)) * 78 + 2;
          const y = 22 - ((val - minV) / spanV) * 18;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
      const metrics =
        selectedSensor.metrics ?? [
          { label: 'Matric', value: `${selectedSensor.matricKpa} kPa`, tone: 'nominal' as const },
          { label: 'EC', value: `${selectedSensor.ecDsM} dS/m`, tone: 'nominal' as const },
          { label: 'Temp', value: `${selectedSensor.tempC}°C`, tone: 'nominal' as const },
          { label: 'Root O₂', value: `${physics.rootOxygenPct}%`, tone: 'nominal' as const },
        ];
      const primaryFill =
        status === 'Stress' ? '#F87171' : status === 'Watch' ? '#FBBF24' : '#5EEAD4';

      return (
        <>
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-label text-label-md text-light-primary truncate">
                {selectedSensor.label}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-sm border font-mono text-[10px] leading-none uppercase shrink-0 ${statusCls}`}
              >
                {status}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleFocusActive}
                title="Focus camera on sensor"
                className="px-1.5 py-0.5 rounded-sm bg-light-surface-container-low hover:text-light-primary font-mono text-mono-sm text-light-on-surface cursor-pointer"
              >
                Focus
              </button>
              <button
                type="button"
                onClick={handleCloseSensor}
                aria-label="Close sensor details"
                className="text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md">close</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between font-mono text-[11px] text-light-on-surface-variant tabular-nums">
            <span className="truncate">{selectedSensor.zone}</span>
            <span className="shrink-0">
              {selectedSensor.rssiDbm ?? -62} dBm · {selectedSensor.batteryPct ?? 95}%
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-end justify-between gap-2 font-mono tabular-nums">
              <div className="flex flex-col min-w-0">
                <span className="text-[11px] text-light-on-surface-variant truncate">
                  {selectedSensor.primaryLabel ?? 'Soil Moisture'}
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="text-base font-bold text-light-primary leading-tight">
                    {selectedSensor.primaryValue ?? selectedSensor.moisturePct}
                    {selectedSensor.primaryUnit ?? '%'}
                  </span>
                  {selectedSensor.trendDelta && (
                    <span className="text-[10px] text-light-secondary">
                      {selectedSensor.trendDelta}
                    </span>
                  )}
                </div>
              </div>
              <svg viewBox="0 0 82 26" className="w-20 h-6 shrink-0" aria-hidden="true">
                <rect x="0" y="0" width="82" height="26" rx="2" fill="#131C17" />
                <polyline
                  fill="none"
                  stroke={primaryFill}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  points={sparkPoints}
                />
              </svg>
            </div>
            <svg viewBox="0 0 200 12" className="w-full h-3" aria-hidden="true">
              <rect x="0" y="3" width="200" height="6" rx="2" fill="#26322B" />
              <rect
                x={(optMin / 100) * 200}
                y="2"
                width={Math.max(12, ((optMax - optMin) / 100) * 200)}
                height="8"
                rx="1.5"
                fill="rgba(52, 211, 153, 0.28)"
              />
              <rect
                x="0"
                y="4"
                width={Math.max(4, Math.min(200, (gaugePct / 100) * 200))}
                height="4"
                rx="1.5"
                fill={primaryFill}
              />
              <rect
                x={Math.max(2, Math.min(196, (gaugePct / 100) * 200 - 1.5))}
                y="1"
                width="3"
                height="10"
                rx="1"
                fill="#FFFFFF"
              />
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[11px] tabular-nums">
            {metrics.slice(0, 4).map((m) => (
              <div
                key={m.label}
                className="flex items-center justify-between gap-1 px-1.5 py-0.5 rounded-sm bg-light-surface-container-low/70"
              >
                <span className="text-light-on-surface-variant truncate">{m.label}</span>
                <span
                  className={
                    m.tone === 'alert'
                      ? 'text-red-300 font-semibold'
                      : m.tone === 'warn'
                        ? 'text-amber-300 font-semibold'
                        : 'text-light-on-surface'
                  }
                >
                  {m.value}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1 pt-2 border-t border-light-outline-variant">
            <div className="grid grid-cols-4 gap-1">
              {STATION_SENSOR_SPECS.map((spec) => (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => sceneRef.current?.selectSensorById(spec.id)}
                  title={spec.label}
                  className={`py-1 rounded-sm font-mono text-[11px] transition-colors duration-150 cursor-pointer ${
                    selectedSensor.id === spec.id
                      ? 'bg-light-primary text-light-on-primary font-semibold'
                      : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {spec.shortLabel}
                </button>
              ))}
            </div>
            {onOpenMicroscope && (selectedSensor.category === 'soil' || !selectedSensor.category) && (
              <button
                type="button"
                onClick={() => onOpenMicroscope('root-hair')}
                title="Inspect root-hair & soil pore-space in 3D Microscope"
                className="w-full py-1 rounded-sm bg-light-primary/15 text-light-primary hover:bg-light-primary/25 font-mono text-mono-sm cursor-pointer"
              >
                200× Root-Hair Microscope
              </button>
            )}
          </div>
        </>
      );
    }

    if (selectedPlant) {
      return (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-secondary truncate">
              {selectedPlant.cropName} · Bed {selectedPlant.bedIndex}-{selectedPlant.slotIndex}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => sceneRef.current?.stepPlantSelection(-1)}
                aria-label="Previous plant"
                className="px-1.5 py-0.5 rounded-sm bg-light-surface-container-low hover:text-light-secondary font-mono text-mono-sm text-light-on-surface cursor-pointer"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => sceneRef.current?.stepPlantSelection(1)}
                aria-label="Next plant"
                className="px-1.5 py-0.5 rounded-sm bg-light-surface-container-low hover:text-light-secondary font-mono text-mono-sm text-light-on-surface cursor-pointer"
              >
                →
              </button>
              <button
                type="button"
                onClick={handleFocusActive}
                title="Focus camera on plant"
                className="px-1.5 py-0.5 rounded-sm bg-light-surface-container-low hover:text-light-secondary font-mono text-mono-sm text-light-on-surface cursor-pointer"
              >
                Focus
              </button>
              <button
                type="button"
                onClick={handleClosePlant}
                aria-label="Close plant details"
                className="text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md">close</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between font-mono text-mono-sm tabular-nums">
              <span className="text-light-on-surface-variant">Leaf Activity</span>
              <span className="text-light-secondary">
                {selectedPlant.stomatalConductanceMmol} mmol/m²s
              </span>
            </div>
            <svg viewBox="0 0 200 10" className="w-full h-2.5" aria-hidden="true">
              <rect x="0" y="2" width="200" height="6" rx="2" fill="#26322B" />
              <rect
                x="0"
                y="2"
                width={Math.max(
                  4,
                  Math.min(200, (selectedPlant.stomatalConductanceMmol / 450) * 200),
                )}
                height="6"
                rx="2"
                fill="#FB923C"
              />
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-mono-sm tabular-nums text-light-on-surface">
            <span>Uptake: {selectedPlant.leafTranspirationGhr} g/h</span>
            <span>Height: {selectedPlant.heightCm} cm</span>
            <span>
              {selectedPlant.qualityMetricLabel}: {selectedPlant.qualityMetricValue}
            </span>
            <span>Growth: {selectedPlant.growthPct}%</span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            <span>{selectedPlant.stageLabel}</span>
            <div className="flex items-center gap-2">
              {onOpenMicroscope && (
                <button
                  type="button"
                  onClick={() => onOpenMicroscope('stomata')}
                  className="text-light-primary hover:underline cursor-pointer"
                >
                  3D Microscope
                </button>
              )}
              <span className="text-light-primary">{selectedPlant.turgorStatus}</span>
            </div>
          </div>
        </>
      );
    }

    return null;
  };

  const hasSelection = Boolean(selectedSensor || selectedPlant);

  return (
    <article
      id="classroom-viewport"
      className="min-w-0 flex flex-col gap-2 p-2.5 sm:p-3 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant/90 shadow-lg"
    >
      {/* Top Viewport Action Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={simState.isPlaying ? 'Pause simulation' : 'Play simulation'}
            className={`ui-btn px-3 py-1.5 text-label-md ${
              simState.isPlaying ? 'ui-btn-subtle' : 'ui-btn-amber'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {simState.isPlaying ? 'pause' : 'play_arrow'}
            </span>
            <span>{simState.isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <div
            role="group"
            aria-label="Simulation speed"
            className="ui-segment inline-flex items-center gap-0.5"
          >
            {SPEED_OPTIONS.map((spd) => (
              <button
                key={spd}
                type="button"
                aria-pressed={simState.simSpeed === spd}
                onClick={() => onSpeedChange(spd)}
                className={`ui-btn px-2.5 py-1 font-mono text-mono-sm ${
                  simState.simSpeed === spd ? 'ui-btn-primary' : 'ui-btn-ghost'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-expanded={showClimateDrawer}
            onClick={() => setShowClimateDrawer((v) => !v)}
            className={`ui-btn px-3 py-1.5 text-label-md tabular-nums ${
              showClimateDrawer ? 'ui-btn-subtle-amber' : 'ui-btn-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              tune
            </span>
            <span>Time &amp; Climate</span>
            <span className="hidden sm:inline font-mono text-mono-sm opacity-85">
              · {seasonLabelShort} {formatSolarClock(physics.climate.solarHour)}
            </span>
          </button>
        </div>

        {/* Right Group: 3D Layer Switcher + Expand/Drawer Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="3D view layer"
            className="ui-segment inline-flex items-center gap-0.5"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = simState.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  title={`Switch to ${opt.label} (${opt.keyHint})`}
                  onClick={() => onModeChange(opt.id)}
                  className={`ui-btn px-3 py-1 text-label-md ${
                    active ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {isExpanded && onToggleExpandedDrawer && (
            <button
              type="button"
              onClick={onToggleExpandedDrawer}
              aria-expanded={showExpandedDrawer}
              className={`ui-btn px-2.5 py-1.5 text-label-sm ${
                showExpandedDrawer ? 'ui-btn-subtle' : 'ui-btn-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {showExpandedDrawer ? 'dock_to_right' : 'left_panel_open'}
              </span>
              <span>{showExpandedDrawer ? 'Hide Panel' : 'Show Panel'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={isExpanded ? 'Exit full width view' : 'Expand 3D view'}
            className={`ui-btn px-2.5 py-1.5 text-label-sm ${
              isExpanded ? 'ui-btn-subtle' : 'ui-btn-surface hover:text-light-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {isExpanded ? 'close_fullscreen' : 'open_in_full'}
            </span>
            <span>{isExpanded ? 'Compact' : 'Expand'}</span>
          </button>

          {onToggleProjectorMode && (
            <button
              type="button"
              aria-pressed={projectorMode}
              onClick={onToggleProjectorMode}
              title="Classroom Projector Mode: hides sidebars for full-screen lectures"
              className={`ui-btn px-2.5 py-1.5 text-label-sm ${
                projectorMode ? 'ui-btn-primary' : 'ui-btn-surface hover:text-light-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {projectorMode ? 'fullscreen_exit' : 'cast'}
              </span>
              <span className="hidden sm:inline">{projectorMode ? 'Exit Projector' : 'Projector'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Collapsible Climate & Growth Timeline Drawer */}
      {showClimateDrawer && (
        <div className="flex flex-col gap-2.5 pt-2.5 pb-2 border-t border-light-outline-variant/80 tabular-nums">
          {/* Active Crop Climate & Photoperiod Requirement Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-light-outline-variant/50 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono">
              <span className="font-label text-light-on-surface font-semibold">
                {cropClimateEnv.cropShortLabel} Target
              </span>
              <span aria-hidden="true" className="text-light-outline-variant">·</span>
              <span className="text-light-on-surface-variant">
                {cropClimateEnv.seasonLabel}
              </span>
              <span aria-hidden="true" className="text-light-outline-variant">·</span>
              <span className="text-light-on-surface-variant">
                Day {cropClimateEnv.dayTempRange[0]}–{cropClimateEnv.dayTempRange[1]}°C / Night{' '}
                {cropClimateEnv.nightTempRange[0]}–{cropClimateEnv.nightTempRange[1]}°C
              </span>
              <span aria-hidden="true" className="text-light-outline-variant">·</span>
              <span className="text-light-on-surface-variant">
                {cropClimateEnv.photoperiodHours}h Light ({cropClimateEnv.dliRange[0]}–{cropClimateEnv.dliRange[1]} DLI)
              </span>
              <span aria-hidden="true" className="text-light-outline-variant">·</span>
              <span
                className={
                  cropClimateFit.status === 'Stress'
                    ? 'text-accent'
                    : cropClimateFit.status === 'Watch'
                      ? 'text-light-secondary'
                      : 'text-light-primary'
                }
              >
                {cropClimateFit.summary}
              </span>
            </div>
            {onApplyCropOptimalClimate && (
              <button
                type="button"
                onClick={onApplyCropOptimalClimate}
                title={cropClimateEnv.rationale}
                className="ui-btn ui-btn-subtle px-2.5 py-1 text-[11px] whitespace-nowrap shrink-0"
              >
                Sync {cropClimateEnv.cropShortLabel} Climate
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {onSeasonChange && (
                <div
                  role="group"
                  aria-label="Growing season"
                  className="ui-segment inline-flex items-center gap-0.5"
                >
                  {SEASON_OPTIONS.map((opt) => {
                    const active = simState.seasonId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSeasonChange(opt.id)}
                        className={`ui-btn px-2.5 py-1 text-label-sm ${
                          active ? 'ui-btn-subtle' : 'ui-btn-ghost'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div
                role="group"
                aria-label="Daylight cycle"
                className="ui-segment inline-flex items-center gap-0.5"
              >
                {CLIMATE_OPTIONS.map((opt) => {
                  const active = simState.climateMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onClimateModeChange(opt.id)}
                      className={`ui-btn px-2.5 py-1 text-label-sm ${
                        active ? 'ui-btn-amber' : 'ui-btn-ghost'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div
                role="group"
                aria-label="Outdoor weather condition"
                className="ui-segment inline-flex items-center gap-0.5"
              >
                {WEATHER_OPTIONS.map((wId) => {
                  const active = simState.weatherId === wId;
                  return (
                    <button
                      key={wId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onWeatherChange(wId)}
                      className={`ui-btn px-2.5 py-1 text-label-sm ${
                        active ? 'ui-btn-primary' : 'ui-btn-ghost'
                      }`}
                    >
                      {WEATHER_PARAMS[wId].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {simState.modelId !== 'open-furrow' && (
                <div
                  role="group"
                  aria-label="Climate setpoint profile"
                  className="ui-segment inline-flex items-center gap-0.5"
                >
                  {PROFILE_OPTIONS.map((pId) => {
                    const active = simState.climateProfileId === pId;
                    return (
                      <button
                        key={pId}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onClimateProfileChange(pId)}
                        title={`Auto climate setpoint: ${CLIMATE_PROFILES[pId].label} (${CLIMATE_PROFILES[pId].ventTempC}°C vent, DLI ${CLIMATE_PROFILES[pId].targetDliRange[0]}–${CLIMATE_PROFILES[pId].targetDliRange[1]})`}
                        className={`ui-btn px-2.5 py-1 text-label-sm ${
                          active ? 'ui-btn-subtle' : 'ui-btn-ghost'
                        }`}
                      >
                        {CLIMATE_PROFILES[pId].label}
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => onAdvanceDays(1)}
                className="ui-btn ui-btn-surface px-2.5 py-1 font-mono text-mono-sm"
              >
                +1d
              </button>
              <button
                type="button"
                onClick={() => onAdvanceDays(5)}
                className="ui-btn ui-btn-surface px-2.5 py-1 font-mono text-mono-sm"
              >
                +5d
              </button>
              <button
                type="button"
                onClick={onOpenPlan}
                className="ui-btn ui-btn-ghost px-2.5 py-1 text-label-sm text-light-primary hover:text-light-primary"
              >
                Growth Plan →
              </button>
            </div>
          </div>

          {simState.modelId !== 'open-furrow' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Polyhouse equipment"
                className="ui-segment flex flex-wrap items-center gap-0.5"
              >
                <button
                  type="button"
                  aria-pressed={simState.autoClimate}
                  onClick={onToggleAutoClimate}
                  title="Automatically manage all climate equipment using selected setpoint profile"
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    simState.autoClimate ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  Auto
                </button>
                <button
                  type="button"
                  aria-pressed={physics.climate.ventOpen}
                  onClick={onToggleVent}
                  title="Roof ridge vent & roll-up side curtains"
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    physics.climate.ventOpen ? 'ui-btn-amber' : 'ui-btn-ghost'
                  }`}
                >
                  Vent
                </button>
                <button
                  type="button"
                  aria-pressed={physics.climate.shadeActive}
                  onClick={onToggleShade}
                  title="Overhead Aluminet screen (50% day shade / night thermal energy blanket)"
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    physics.climate.shadeActive ? 'ui-btn-amber' : 'ui-btn-ghost'
                  }`}
                >
                  {physics.climate.thermalBlanketActive ? 'Blanket' : 'Shade'}
                </button>
                <button
                  type="button"
                  aria-pressed={physics.climate.fansActive}
                  onClick={onToggleFan}
                  title="Exhaust cooling fans & cellulose pad wall"
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    physics.climate.fansActive ? 'ui-btn-amber' : 'ui-btn-ghost'
                  }`}
                >
                  Fans
                </button>
                <button
                  type="button"
                  aria-pressed={physics.climate.hafActive}
                  onClick={onToggleHaf}
                  title="Horizontal Airflow (HAF) overhead stirring fans equalizing temperature across beds"
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    physics.climate.hafActive ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  HAF
                </button>
                <button
                  type="button"
                  aria-pressed={physics.climate.foggerActive}
                  onClick={onToggleFogger}
                  title="High-pressure evaporative cooling mist foggers"
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    physics.climate.foggerActive ? 'ui-btn-sky' : 'ui-btn-ghost'
                  }`}
                >
                  Mist
                </button>
                <button
                  type="button"
                  aria-pressed={physics.climate.growLightActive}
                  onClick={onToggleGrowLight}
                  title="Full-spectrum horticultural LED bars"
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    physics.climate.growLightActive ? 'ui-btn-amber' : 'ui-btn-ghost'
                  }`}
                >
                  Lights
                </button>
                <button
                  type="button"
                  aria-pressed={physics.climate.co2DosingActive}
                  onClick={onToggleCo2}
                  title="CO2 canister enrichment toward 900 ppm when vents & fans are closed"
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    physics.climate.co2DosingActive
                      ? physics.climate.ventOpen || physics.climate.fansActive
                        ? 'ui-btn-amber'
                        : 'ui-btn-primary'
                      : 'ui-btn-ghost'
                  }`}
                >
                  CO₂
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 font-mono text-mono-sm text-light-on-surface-variant">
                <span>
                  DLI <strong className="text-light-primary font-normal">{physics.climate.dliMolSqM}</strong> mol/m²d
                </span>
                <span>
                  GDD <strong className="text-light-on-surface font-normal">{physics.gddAccum}</strong> °C·d
                </span>
                <span>
                  Wind <strong className="text-light-on-surface font-normal">{physics.climate.windMs}</strong> m/s
                  {physics.climate.rainMmHr > 0 ? ` · Rain ${physics.climate.rainMmHr} mm/h` : ''}
                </span>
                <span>
                  Pad→Fan <strong className="text-light-on-surface font-normal">{physics.climate.padSideTempC}–{physics.climate.fanSideTempC}°C</strong>
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center gap-3">
              <span className="font-label text-label-sm text-light-on-surface-variant shrink-0">
                Time of Day
              </span>
              <input
                type="range"
                aria-label="Time of day"
                min={0}
                max={24}
                step={0.25}
                value={physics.climate.solarHour}
                onChange={(e) => onScrubSolarHour(Number(e.target.value))}
                className="agri-slider agri-slider-amber flex-1 cursor-pointer"
              />
              <span className="font-mono text-mono-sm text-light-secondary shrink-0 w-16 text-right">
                {formatSolarClock(physics.climate.solarHour)}
              </span>
            </label>

            <label className="flex items-center gap-3">
              <span className="font-label text-label-sm text-light-on-surface-variant shrink-0">
                Crop Day
              </span>
              <input
                type="range"
                aria-label="Crop growth day timeline"
                min={0}
                max={calendar.cycleDays}
                value={Math.round(physics.daysAfterTransplant)}
                onChange={(e) => onScrubCropDay(Number(e.target.value))}
                className="agri-slider flex-1 cursor-pointer"
              />
              <span className="font-mono text-mono-sm text-light-primary shrink-0 w-16 text-right">
                Day {Math.round(physics.daysAfterTransplant)}
              </span>
            </label>
          </div>
        </div>
      )}

      {/* Unobstructed Interactive 3D Canvas + Docked Camera & Action Console */}
      <div className="flex flex-col rounded-md border border-light-outline-variant bg-light-surface-container-low shadow-inner">
        <div
          className={`relative w-full rounded-t-md overflow-hidden ${
            isExpanded
              ? 'h-[520px] sm:h-[640px] lg:h-[calc(100vh-175px)] min-h-[560px] max-h-[980px]'
              : 'h-[460px] sm:h-[580px] lg:h-[calc(100vh-225px)] min-h-[520px] max-h-[860px]'
          }`}
        >
          <div id="agri-3d-mount" ref={mountRef} className="w-full h-full" />

          {webglError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-light-surface-container-low p-6 text-center">
              <span className="material-symbols-outlined text-headline-md text-light-primary">
                view_in_ar
              </span>
              <p className="font-title text-title-md text-light-on-surface">
                3D view unavailable in this browser
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Live simulation data remains active. Root moisture is {physics.loamVwc}%.
              </p>
            </div>
          )}

          {/* Floating Lecture Telemetry Strip (Projector Mode) */}
          {projectorMode && pinnedGaugeBar && (
            <div
              aria-label="Pinned live classroom telemetry"
              className="pointer-events-auto hidden md:flex items-center gap-3 absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-md bg-[#0e1613]/95 border border-light-primary/45 font-mono text-[11px] tabular-nums shadow-xl"
            >
              <span className="text-amber-300">{formatSolarClock(physics.climate.solarHour)}</span>
              <span className="text-light-on-surface">{physics.climate.tempC}°C · {physics.climate.rhPct}%</span>
              <span className="text-sky-300">VPD {physics.climate.vpdKpa} kPa</span>
              <span className="text-light-primary">VWC {physics.loamVwc}%</span>
              <span className="text-yellow-300">PAR {physics.climate.parUmol}</span>
              <span className="text-emerald-300">PV {physics.solarKw.toFixed(1)} kW</span>
              <button
                type="button"
                onClick={() => setPinnedGaugeBar(false)}
                aria-label="Hide floating telemetry bar"
                className="text-light-on-surface-variant hover:text-light-on-surface cursor-pointer ml-1"
              >
                ×
              </button>
            </div>
          )}

          {/* Contextual Desktop Floating Inspector (only shown when a probe or plant is selected) */}
          {hudVisible && hasSelection && (
            <div
              className={`hidden sm:flex absolute top-3 left-3 w-72 p-3 rounded bg-[#111613]/94 border flex-col gap-2 ${
                selectedSensor ? 'border-light-primary' : 'border-light-secondary'
              }`}
            >
              {renderInspectorBody()}
            </div>
          )}

          {/* Floating In-Room Mega FPO Cold-Storage, Interior Views & 5-Door Access Card */}
          {warehouseState &&
            selectedBoardId !== 'fpo-scada' &&
            (activeCamPreset === 'warehouse' ||
              activeCamPreset === 'warehouse-inside' ||
              activeCamPreset === 'warehouse-grading' ||
              activeCamPreset === 'warehouse-walk') && (
              <div
                aria-label="FPO cold-room environment and door controls"
                className="hidden sm:flex flex-col gap-2 absolute bottom-3 left-3 w-[312px] p-3 rounded-md bg-[#071117]/95 border border-light-primary/45 shadow-xl z-20"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-sm text-light-primary">
                    Mega FPO Cold-Chain (26×20m)
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedBoardId('fpo-scada')}
                      className="ui-btn ui-btn-surface px-1.5 py-0.5 text-[10px]"
                    >
                      SCADA
                    </button>
                    <button
                      type="button"
                      aria-pressed={warehouseState.autoSetupMode}
                      onClick={() => onWarehouseAutoSetup?.()}
                      className={`ui-btn px-2 py-0.5 text-[10px] ${
                        warehouseState.autoSetupMode ? 'ui-btn-primary' : 'ui-btn-surface'
                      }`}
                    >
                      {warehouseState.autoSetupMode ? 'Auto ON' : 'Auto Setup'}
                    </button>
                  </div>
                </div>

                {/* Interior Explore Quick Switcher */}
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: 'warehouse', label: 'Exterior' },
                      { id: 'warehouse-inside', label: 'Cold Bay' },
                      { id: 'warehouse-grading', label: 'Grading' },
                      { id: 'warehouse-walk', label: 'Walk In' },
                    ] as Array<{ id: CameraPreset; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={activeCamPreset === item.id}
                      onClick={() => handlePresetClick(item.id)}
                      className={`ui-btn px-1 py-1 text-[10px] ${
                        activeCamPreset === item.id ? 'ui-btn-primary' : 'ui-btn-surface'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-1 font-mono text-[10px] tabular-nums text-light-on-surface-variant">
                  <span>{warehouseState.chamberTempC.toFixed(1)}°C live</span>
                  <span className="text-center text-sky-300">{Math.round(warehouseState.chamberRhPct)}% RH</span>
                  <span className="text-right">{warehouseState.ethylenePpm.toFixed(2)} ppm</span>
                </div>

                {/* 5-Door Master Switch + Individual Door Toggles */}
                <div className="flex flex-col gap-1 pt-1 border-t border-light-outline-variant/50">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-label text-[10px] text-light-on-surface-variant">
                      5 FPO Doors (Click 3D or Switch)
                    </span>
                    <div className="inline-flex gap-1">
                      {(['auto', 'open', 'closed'] as FpoDoorMode[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={fpoDoorSnapshot?.mode === m}
                          onClick={() => sceneRef.current?.setFpoDoorMode(m)}
                          className={`ui-btn px-1.5 py-0.5 text-[9px] ${
                            fpoDoorSnapshot?.mode === m ? 'ui-btn-primary' : 'ui-btn-surface'
                          }`}
                        >
                          {m === 'auto' ? 'Auto' : m === 'open' ? 'Open All' : 'Close'}
                        </button>
                      ))}
                    </div>
                  </div>
                  {fpoDoorSnapshot && (
                    <div className="grid grid-cols-5 gap-1">
                      {(
                        [
                          { id: 'cold-blast', shortName: 'Cold', label: 'Cold-Room Blast Door' },
                          { id: 'staff-entry', shortName: 'Staff', label: 'Staff Personnel Door' },
                          { id: 'bay-1', shortName: 'Bay 1', label: 'Dispatch Bay #1 Shutter' },
                          { id: 'bay-2', shortName: 'Bay 2', label: 'Reefer Bay #2 Shutter' },
                          { id: 'internal-partition', shortName: 'Zone', label: 'Internal Partition Door' },
                        ] as Array<{ id: FpoDoorId; shortName: string; label: string }>
                      ).map((item) => {
                        const state = fpoDoorSnapshot.doors[item.id];
                        return (
                          <button
                            key={item.id}
                            type="button"
                            title={`${item.label}: ${state.open ? 'Open' : 'Closed'} — click to toggle`}
                            aria-pressed={state.open}
                            onClick={() => sceneRef.current?.toggleFpoDoor(item.id)}
                            className={`ui-btn px-1 py-0.5 text-[9px] ${
                              state.open ? 'ui-btn-subtle' : 'ui-btn-surface'
                            }`}
                          >
                            {item.shortName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <label className="flex flex-col gap-0.5">
                  <div className="flex justify-between font-mono text-[10px] tabular-nums">
                    <span className="text-light-on-surface-variant">Target Temp</span>
                    <span className={warehouseState.targetTempC < 10 ? 'text-sky-300' : warehouseState.targetTempC > 16 ? 'text-accent' : 'text-light-primary'}>
                      {warehouseState.targetTempC.toFixed(1)}°C
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={22}
                    step={0.5}
                    value={warehouseState.targetTempC}
                    onChange={(e) =>
                      onWarehousePatch?.({ targetTempC: Number(e.target.value), autoSetupMode: false })
                    }
                    className="agri-slider w-full cursor-pointer"
                  />
                </label>

                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    aria-pressed={warehouseState.ethyleneScrubberOn}
                    onClick={() =>
                      onWarehousePatch?.({
                        ethyleneScrubberOn: !warehouseState.ethyleneScrubberOn,
                        autoSetupMode: false,
                      })
                    }
                    className={`ui-btn px-1.5 py-1 text-[10px] ${
                      warehouseState.ethyleneScrubberOn ? 'ui-btn-primary' : 'ui-btn-surface'
                    }`}
                  >
                    Scrubber {warehouseState.ethyleneScrubberOn ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={warehouseState.hydroCoolerOn}
                    onClick={() =>
                      onWarehousePatch?.({
                        hydroCoolerOn: !warehouseState.hydroCoolerOn,
                        autoSetupMode: false,
                      })
                    }
                    className={`ui-btn px-1.5 py-1 text-[10px] ${
                      warehouseState.hydroCoolerOn ? 'ui-btn-primary' : 'ui-btn-surface'
                    }`}
                  >
                    Pre-Cool {warehouseState.hydroCoolerOn ? 'On' : 'Off'}
                  </button>
                </div>
              </div>
            )}

          {/* Live 3D Board Control Popup (opened by clicking any 3D board or the Live Boards button) */}
          {selectedBoardId && (
            <LiveBoardControlPopup
              boardId={selectedBoardId}
              onSelectBoard={(id) => setSelectedBoardId(id)}
              onClose={() => setSelectedBoardId(null)}
              onFocusBoard={(id) => {
                setActiveCamPreset(null);
                sceneRef.current?.focusBoard(id);
              }}
              simState={simState}
              physics={physics}
              warehouseState={warehouseState}
              fpoDoorSnapshot={fpoDoorSnapshot}
              telemetryHistory={telemetryHistory}
              scaleTareKg={scaleTareKg}
              onDripModeChange={onDripModeChange}
              onTogglePulseIrrigation={onTogglePulseIrrigation}
              onRefillCistern={onRefillCistern}
              onToggleShowSensors={onToggleShowSensors}
              onToggleAutoClimate={onToggleAutoClimate}
              onToggleVent={onToggleVent}
              onToggleShade={onToggleShade}
              onToggleFan={onToggleFan}
              onToggleFogger={onToggleFogger}
              onToggleGrowLight={onToggleGrowLight}
              onToggleHaf={onToggleHaf}
              onToggleCo2={onToggleCo2}
              onApplyCropOptimalClimate={onApplyCropOptimalClimate}
              onWarehousePatch={onWarehousePatch}
              onWarehouseAutoSetup={onWarehouseAutoSetup}
              onHarvestLot={onHarvestLot}
              onDispatchOldestLot={onDispatchOldestLot}
              onSetFpoDoorMode={(mode) => sceneRef.current?.setFpoDoorMode(mode)}
              onToggleFpoDoor={(doorId) => sceneRef.current?.toggleFpoDoor(doorId)}
              onTareScale={() => {
                sceneRef.current?.tareFpoScale();
                setScaleTareKg(sceneRef.current?.getFpoScaleTareKg() ?? 0);
              }}
              onResetScaleTare={() => {
                sceneRef.current?.resetFpoScaleTare();
                setScaleTareKg(0);
              }}
              onInspectSensor={(sensorId) => {
                sceneRef.current?.selectSensorById(sensorId);
                sceneRef.current?.focusActiveSelection();
              }}
              onSelectCameraPreset={(preset) => handlePresetClick(preset)}
            />
          )}

          {/* Subtle Interactive 3D Hover Hint (Doors & Live Boards) */}
          {hoverHint && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded bg-[#071117]/95 border border-light-primary/50 font-mono text-[11px] text-light-primary shadow-lg whitespace-nowrap">
              {hoverHint}
            </div>
          )}

          {/* Contextual single-line Walk-Through guidance bar (visible only while walking) */}
          {(activeCamPreset === 'walkthrough' || activeCamPreset === 'warehouse-walk') && (
            <div className="pointer-events-none absolute bottom-3 inset-x-0 z-20 flex justify-center px-3">
              <div className="pointer-events-auto inline-flex items-center gap-2.5 px-3 py-1.5 rounded-md bg-[#0f1613]/92 border border-light-primary/45 shadow-xl">
                <span className="font-mono text-[11px] text-light-on-surface whitespace-nowrap">
                  {activeCamPreset === 'warehouse-walk'
                    ? 'FPO doors auto-open as you walk up (or click any door) · WASD/Scroll · Drag to look · Esc'
                    : 'Drag to look · Scroll or WASD to walk · Esc to exit'}
                </span>
                <button
                  type="button"
                  onClick={() => sceneRef.current?.exitWalkthrough(true)}
                  className="ui-btn ui-btn-subtle px-2 py-0.5 text-[10px]"
                >
                  Exit Walk
                </button>
              </div>
            </div>
          )}

          {/* Contextual Caretaker POV / 3D Click-Dispatch single-line helper bar */}
          {activeCamPreset !== 'walkthrough' &&
            activeCamPreset !== 'warehouse-walk' &&
            caretakerState &&
            (caretakerState.cameraMode === 'pov' || caretakerState.clickDispatchMode) && (
              <div className="pointer-events-none absolute bottom-3 inset-x-0 z-20 flex justify-center px-3">
                <div className="pointer-events-auto inline-flex items-center gap-2.5 px-3 py-1.5 rounded-md bg-[#0f1613]/92 border border-amber-400/50 shadow-xl">
                  <span className="font-mono text-[11px] text-light-on-surface whitespace-nowrap">
                    {caretakerState.cameraMode === 'pov'
                      ? 'Caretaker First-Person Eye POV · Use WASD in Manual mode or watch Auto rounds'
                      : '3D Click Dispatch active · Click any bed, sensor board, or floor to send Ramesh'}
                  </span>
                  {caretakerState.cameraMode === 'pov' && (
                    <button
                      type="button"
                      onClick={() => onCaretakerFollowToggle?.(false)}
                      className="ui-btn ui-btn-subtle px-2 py-0.5 text-[10px]"
                    >
                      Exit POV
                    </button>
                  )}
                  {caretakerState.clickDispatchMode && (
                    <button
                      type="button"
                      onClick={() => onCaretakerToggleClickDispatch?.()}
                      className="ui-btn ui-btn-subtle-amber px-2 py-0.5 text-[10px]"
                    >
                      Done
                    </button>
                  )}
                </div>
              </div>
            )}
        </div>

        {/* Mobile-Docked Active Inspector (keeps mobile 3D view clear) */}
        {hudVisible && hasSelection && (
          <div
            className={`sm:hidden p-3 bg-[#111613] border-t flex flex-col gap-2 ${
              selectedSensor ? 'border-light-primary' : 'border-light-secondary'
            }`}
          >
            {renderInspectorBody()}
          </div>
        )}

        {/* Organized Two-Band Camera Dock & Quick-Action Console */}
        <div
          role="toolbar"
          aria-label="Camera and inspection controls"
          className="flex flex-col gap-1.5 px-2.5 py-2 rounded-b-md bg-[#141b17] border-t border-light-outline-variant/90"
        >
          {/* Band 1: Core Camera Views + More Views Menu + Orbit/Pan Mode + Zoom */}
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <div
                role="group"
                aria-label="Primary camera views"
                className="ui-segment inline-flex flex-wrap items-center gap-0.5"
              >
                {PRIMARY_CAMERA_PRESETS.map((preset) => {
                  const active = activeCamPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handlePresetClick(preset.id)}
                      className={`ui-btn px-2.5 py-1 text-label-sm ${
                        active ? 'ui-btn-primary' : 'ui-btn-ghost'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {/* Compact More Views Popover for specialized close-ups & angles */}
              <div ref={moreViewsRef} className="relative">
                {(() => {
                  const activeExtra = EXTRA_CAMERA_PRESETS.find((p) => p.id === activeCamPreset);
                  return (
                    <button
                      type="button"
                      aria-expanded={moreViewsOpen}
                      aria-haspopup="menu"
                      onClick={() => setMoreViewsOpen((v) => !v)}
                      className={`ui-btn px-2.5 py-1.5 text-label-sm ${
                        activeExtra
                          ? 'ui-btn-primary'
                          : moreViewsOpen
                            ? 'ui-btn-subtle'
                            : 'ui-btn-surface hover:text-light-primary'
                      }`}
                    >
                      <span>{activeExtra ? activeExtra.label : 'More Views'}</span>
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        {moreViewsOpen ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>
                  );
                })()}

                {moreViewsOpen && (
                  <div
                    role="menu"
                    aria-label="Specialized camera angles"
                    className="absolute left-0 bottom-full mb-1.5 z-30 w-56 p-1.5 rounded-lg bg-[#121915] border border-light-outline-variant shadow-2xl flex flex-col gap-0.5"
                  >
                    {EXTRA_CAMERA_PRESETS.map((preset) => {
                      const active = activeCamPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          role="menuitem"
                          onClick={() => handlePresetClick(preset.id)}
                          className={`ui-btn w-full justify-between px-2.5 py-1.5 text-left text-label-sm ${
                            active ? 'ui-btn-subtle' : 'ui-btn-ghost'
                          }`}
                        >
                          <span className="flex flex-col items-start min-w-0">
                            <span className="text-label-sm">{preset.label}</span>
                            <span className="font-body text-[10px] text-light-on-surface-variant font-normal truncate max-w-[180px]">
                              {preset.hint}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Left-Drag Orbit / Pan Mode + Zoom & Reset */}
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <div
                role="group"
                aria-label="Mouse drag mode"
                className="ui-segment inline-flex items-center gap-0.5"
              >
                <button
                  type="button"
                  aria-pressed={navMode === 'orbit' && activeCamPreset !== 'walkthrough'}
                  onClick={() => handleNavModeChange('orbit')}
                  title="Left-drag orbits & tilts freely (Right-drag pans)"
                  className={`ui-btn px-2 py-1 text-label-sm ${
                    navMode === 'orbit' && activeCamPreset !== 'walkthrough'
                      ? 'ui-btn-subtle'
                      : 'ui-btn-ghost'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    360
                  </span>
                  <span>Orbit</span>
                </button>
                <button
                  type="button"
                  aria-pressed={navMode === 'pan' && activeCamPreset !== 'walkthrough'}
                  onClick={() => handleNavModeChange('pan')}
                  title="Left-drag pans smoothly across the farm (Right-drag orbits)"
                  className={`ui-btn px-2 py-1 text-label-sm ${
                    navMode === 'pan' && activeCamPreset !== 'walkthrough'
                      ? 'ui-btn-subtle'
                      : 'ui-btn-ghost'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    pan_tool
                  </span>
                  <span>Pan</span>
                </button>
              </div>

              <div className="ui-segment inline-flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  id="zoom-out-btn"
                  aria-label="Zoom out"
                  title="Zoom out"
                  onClick={() => sceneRef.current?.zoomOut()}
                  className="ui-btn ui-btn-ghost w-7 h-7"
                >
                  <span className="material-symbols-outlined text-[16px]">remove</span>
                </button>
                <button
                  type="button"
                  id="zoom-in-btn"
                  aria-label="Zoom in"
                  title="Zoom in"
                  onClick={() => sceneRef.current?.zoomIn()}
                  className="ui-btn ui-btn-ghost w-7 h-7"
                >
                  <span className="material-symbols-outlined text-[16px]">add</span>
                </button>
                <button
                  type="button"
                  id="reset-cam-btn"
                  aria-label="Reset camera"
                  title="Reset camera view (R)"
                  onClick={handleReset}
                  className="ui-btn ui-btn-ghost px-2.5 h-7 text-label-sm"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          {/* Band 2: Quick Inspectors, Follow Mode, Solar Arc & Viewport Utilities */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-pressed={selectedBoardId !== null}
                onClick={() =>
                  setSelectedBoardId((prev) =>
                    prev
                      ? null
                      : activeCamPreset === 'warehouse' ||
                          activeCamPreset === 'warehouse-inside' ||
                          activeCamPreset === 'warehouse-grading' ||
                          activeCamPreset === 'warehouse-walk'
                        ? 'fpo-scada'
                        : 'mcc-panel',
                  )
                }
                title="Open 1-second live telemetry & control popup for MCC, Climate PLC, FPO SCADA, Weighbridge & LoRaWAN"
                className={`ui-btn px-2.5 py-1 text-label-sm ${
                  selectedBoardId !== null
                    ? 'ui-btn-primary'
                    : 'ui-btn-surface hover:text-light-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  monitoring
                </span>
                <span>Live Boards</span>
              </button>
              {simState.showSensors && (
                <button
                  type="button"
                  onClick={() => sceneRef.current?.selectSensorById('S-02')}
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    selectedSensor ? 'ui-btn-subtle' : 'ui-btn-surface hover:text-light-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    sensors
                  </span>
                  <span>Inspect Sensor</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => sceneRef.current?.stepPlantSelection(1)}
                className={`ui-btn px-2.5 py-1 text-label-sm ${
                  selectedPlant ? 'ui-btn-subtle-amber' : 'ui-btn-surface hover:text-light-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  eco
                </span>
                <span>Inspect Plant</span>
              </button>
              <button
                type="button"
                onClick={handleFocusActive}
                title={selectedPlant || selectedSensor ? 'Focus camera on selected object' : 'Center farm camera'}
                className="ui-btn ui-btn-surface px-2.5 py-1 text-label-sm text-light-secondary hover:text-light-secondary"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  center_focus_strong
                </span>
                <span>Focus</span>
              </button>
              {onOpenMicroscope && (
                <button
                  type="button"
                  onClick={() => onOpenMicroscope(selectedSensor ? 'root-hair' : 'stomata')}
                  title="Open interactive 3D cellular microscope (Stomata, Chloroplast & Root Hairs)"
                  className="ui-btn ui-btn-surface px-2.5 py-1 text-label-sm text-light-primary hover:text-light-primary"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    biotech
                  </span>
                  <span>Microscope 3D</span>
                </button>
              )}

              {/* Custom Camera Bookmarks Popover (Upgrade 9) */}
              {onSaveBookmark && (
                <div ref={bookmarksRef} className="relative">
                  <button
                    type="button"
                    aria-expanded={bookmarksOpen}
                    onClick={() => setBookmarksOpen((v) => !v)}
                    title="Save and recall custom 3D camera angles"
                    className={`ui-btn px-2.5 py-1 text-label-sm ${
                      bookmarksOpen ? 'ui-btn-subtle' : 'ui-btn-surface hover:text-light-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      bookmark
                    </span>
                    <span>Views ({cameraBookmarks.length})</span>
                  </button>

                  {bookmarksOpen && (
                    <div className="absolute left-0 bottom-full mb-1.5 z-30 w-60 p-2 rounded-lg bg-[#121915] border border-light-outline-variant shadow-2xl flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const pose = sceneRef.current?.getCameraPose();
                          if (!pose) return;
                          onSaveBookmark({
                            id: `bm-${Date.now()}`,
                            name: `Saved View ${cameraBookmarks.length + 1} (${formatSolarClock(physics.climate.solarHour)})`,
                            pos: pose.pos,
                            target: pose.target,
                          });
                        }}
                        className="ui-btn ui-btn-primary w-full py-1 px-2 text-label-sm"
                      >
                        + Save Current Camera Angle
                      </button>
                      {cameraBookmarks.length === 0 ? (
                        <p className="font-body text-[11px] text-light-on-surface-variant px-1 py-1">
                          Orbit anywhere and save viewpoints for quick classroom demos.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-1 max-h-40 overflow-y-auto">
                          {cameraBookmarks.map((bm) => (
                            <div key={bm.id} className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveCamPreset(null);
                                  sceneRef.current?.setCameraPose(bm.pos, bm.target);
                                  setBookmarksOpen(false);
                                }}
                                className="ui-btn ui-btn-ghost flex-1 justify-start px-2 py-1 text-[11px] truncate"
                              >
                                {bm.name}
                              </button>
                              {onDeleteBookmark && (
                                <button
                                  type="button"
                                  aria-label={`Delete ${bm.name}`}
                                  onClick={() => onDeleteBookmark(bm.id)}
                                  className="px-1.5 py-0.5 text-[11px] text-light-on-surface-variant hover:text-accent cursor-pointer"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {caretakerState && (
                <button
                  type="button"
                  aria-pressed={caretakerState.followCamera}
                  onClick={() => onCaretakerFollowToggle?.()}
                  title="Cycle Caretaker Ramesh camera: Orbit → Over-Shoulder Follow → First-Person POV"
                  className={`ui-btn px-2.5 py-1 text-label-sm whitespace-nowrap ${
                    caretakerState.cameraMode === 'pov'
                      ? 'ui-btn-amber'
                      : caretakerState.followCamera
                        ? 'ui-btn-primary'
                        : 'ui-btn-surface hover:text-light-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    {caretakerState.cameraMode === 'pov' ? 'visibility' : 'person_pin_circle'}
                  </span>
                  <span>
                    {caretakerState.cameraMode === 'pov'
                      ? 'Ramesh POV'
                      : caretakerState.cameraMode === 'shoulder'
                        ? 'Following'
                        : 'Caretaker'}
                  </span>
                </button>
              )}
              <button
                type="button"
                aria-pressed={showSolarArc}
                onClick={handleToggleSolarArc}
                title="Toggle 3D East-to-West daily solar path overlay"
                className={`ui-btn px-2.5 py-1 text-label-sm ${
                  showSolarArc
                    ? 'ui-btn-amber'
                    : 'ui-btn-surface hover:text-light-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  wb_sunny
                </span>
                <span>Sun Arc</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const dataUrl = sceneRef.current?.captureSnapshotDataUrl();
                  if (!dataUrl) return;
                  const a = document.createElement('a');
                  a.href = dataUrl;
                  a.download = `krushi-gurukul-3d-day${Math.round(physics.daysAfterTransplant)}.png`;
                  a.click();
                }}
                title="Export high-resolution 3D PNG snapshot"
                className="ui-btn ui-btn-surface px-2 py-1 text-label-sm hover:text-light-primary"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  photo_camera
                </span>
                <span className="hidden lg:inline">PNG</span>
              </button>
              {onExportCsvReport && (
                <button
                  type="button"
                  onClick={onExportCsvReport}
                  title="Download complete scientific CSV lab report"
                  className="ui-btn ui-btn-surface px-2 py-1 text-label-sm hover:text-light-primary"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    download
                  </span>
                  <span className="hidden lg:inline">CSV</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleAudio}
                title="Toggle live farm soundscape (wind, rain, pump, fans)"
                aria-label={audioEnabled ? 'Mute farm audio' : 'Unmute farm audio'}
                aria-pressed={audioEnabled}
                className={`ui-btn px-2.5 py-1 text-label-sm ${
                  audioEnabled ? 'ui-btn-subtle' : 'ui-btn-surface hover:text-light-primary'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {audioEnabled ? 'volume_up' : 'volume_off'}
                </span>
                <span className="hidden md:inline">{audioEnabled ? 'Sound On' : 'Sound'}</span>
              </button>
              {projectorMode && !pinnedGaugeBar && (
                <button
                  type="button"
                  onClick={() => setPinnedGaugeBar(true)}
                  className="ui-btn ui-btn-surface px-2 py-1 text-label-sm text-light-primary"
                >
                  Show Telemetry
                </button>
              )}
              <button
                type="button"
                onClick={() => setHudVisible((prev) => !prev)}
                title="Show or hide 3D inspector overlay (H)"
                aria-label={hudVisible ? 'Hide inspector card' : 'Show inspector card'}
                className="hidden sm:inline-flex ui-btn ui-btn-surface px-2.5 py-1 text-label-sm hover:text-light-primary"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {hudVisible ? 'visibility_off' : 'visibility'}
                </span>
                <span>{hudVisible ? 'Hide Card' : 'Show Card'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Telemetry Summary Strip */}
      <footer className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-0 sm:divide-x sm:divide-light-outline-variant/60 pt-1 tabular-nums">
        <div className="flex flex-col gap-0.5 sm:pr-3">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {isNft ? 'Root Mat Moisture' : 'Root Moisture'}
          </span>
          <div className="flex items-baseline gap-2">
            <span id="moisture-readout" className="font-mono text-title-md text-light-primary">
              {physics.loamVwc}%
            </span>
            <span id="ai-status-readout" className={`font-label text-label-sm ${healthColorClass}`}>
              {healthLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-0.5 sm:px-3">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Climate &amp; Air
          </span>
          <div className="flex items-baseline gap-2 font-mono text-mono-md">
            <span className="text-light-on-surface">
              {physics.climate.tempC}°C · {physics.climate.rhPct}%
            </span>
            <span className={`font-label text-label-sm ${vpdColorClass}`}>
              {vpdStatus.label}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-0.5 sm:px-3">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Crop Stage
          </span>
          <div className="flex items-baseline gap-2 font-mono text-mono-md">
            <span className="text-light-on-surface">
              Day {Math.round(physics.daysAfterTransplant)}/{calendar.cycleDays}
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant truncate">
              {physics.cropStageLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-0.5 sm:pl-3">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            {isNft ? 'Water Efficiency' : 'Efficiency & Drainage'}
          </span>
          <div className="flex items-baseline gap-2 font-mono text-mono-md">
            <span className="text-light-primary">{physics.efficiencyPct}%</span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              {isNft ? 'Closed loop' : `${physics.drainageMmHr} mm/h`}
            </span>
          </div>
        </div>
      </footer>

      {/* Live Real-Time Action Instruction Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-light-outline-variant font-body text-label-sm tabular-nums">
        {(() => {
          const alert = getLiveActionAlert(physics, simState);
          if (alert.tone !== 'neutral') {
            return (
              <span className={alert.tone === 'accent' ? 'text-accent' : 'text-light-secondary'}>
                {alert.text}
              </span>
            );
          }
          if (selectedSensor) {
            return (
              <span className="text-light-primary">
                Inspecting {selectedSensor.label} ({selectedSensor.primaryValue ?? selectedSensor.moisturePct}{selectedSensor.primaryUnit ?? '%'} · {selectedSensor.status ?? 'Optimal'}) — click Focus or switch station nodes.
              </span>
            );
          }
          if (selectedPlant) {
            return (
              <span className="text-light-secondary">
                Inspecting Bed {selectedPlant.bedIndex}-{selectedPlant.slotIndex} ({selectedPlant.turgorStatus} · Ca {physics.calciumStatus}) — use ← → to step plants or Focus.
              </span>
            );
          }
          if (!isNft && (simState.mode === 'soil' || simState.mode === 'moisture')) {
            return (
              <span className="text-light-on-surface-variant">
                Cutaway 0–60 cm active (Cyan = wetting front · Amber = drainage · O₂ {physics.rootOxygenPct}%) — adjust Slice Depth or Soil.
              </span>
            );
          }
          return (
            <span className="text-light-on-surface-variant">
              {alert.text}
            </span>
          );
        })()}
        <span className="hidden sm:inline text-light-on-surface-variant tabular-nums">
          {formatSolarClock(physics.climate.solarHour)} · {physics.climate.solarWm2} W/m² · DLI {physics.climate.dliMolSqM}
        </span>
      </div>
    </article>
  );
}
