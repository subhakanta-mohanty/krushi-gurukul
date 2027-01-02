import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  CameraPreset,
  FpoDoorId,
  FpoDoorMode,
  FpoDoorSnapshot,
  InteractiveBoardId,
  PhysicsSnapshot,
  PlantTelemetry,
  SensorNodeTelemetry,
  SimulationState,
  SoilTypeId,
} from '../types/classroom';
import {
  computeAllSensorReadings,
  computePlantTelemetry,
  computeProbeReadings,
  SENSOR_NODE_SPECS,
} from '../data/agronomyData';
import { createInitialPhysics, SOIL_PROFILES } from '../simulation/soilPhysics';
import {
  buildBotanicalRootsInstanced,
  buildSoilClastsInstancedMesh,
  buildSoilEcologyRig,
  buildWavyHorizonGeometry,
  buildWavySeamGeometry,
  createSoilTexturesForType,
  SoilEcologyRig,
  SoilTextureSet,
} from './soilProfile3D';
import {
  AtmosphereParticleRig,
  attachBedWetRingShader,
  attachFoliageSubsurfaceShader,
  attachSoilHeatmapShader,
  BedWetUniforms,
  buildAtmosphereParticles,
  buildFarmLandscape,
  buildFluxArrowsRig,
  buildPollinatorBees,
  buildRealisticTreesInstanced,
  createLobedPepperGeometry,
  createOrganicStemGeometry,
  createPillowRoofSlopeGeometry,
  createProbeOledDisplay,
  createRibbedTomatoGeometry,
  createSerratedTomatoLeafGeometry,
  createStarCalyxGeometry,
  createTrussPeduncleGeometry,
  createWaterTableShaderMaterial,
  FluxArrowsRig,
  FoliageSubsurfaceUniforms,
  PollinatorBee,
  ProbeOledHandle,
  SoilHeatmapUniforms,
  TreePhotosynthesisUniforms,
  WindUniforms,
} from './worldAndBotany3D';
import {
  buildExternalPhotosynthesisSystem,
  ExternalPhotosynthesisRig,
  HERO_SPECIMEN_POS,
} from './externalPhotosynthesis3D';
import { computeExternalPhotosynthesis } from '../simulation/externalPhotosynthesis';
import {
  AtmosphereAndAirflowRig,
  buildAtmosphereAndAirflowSystem,
} from './atmosphereAndAirflow3D';
import {
  BiocontrolState,
  computePestDiseaseMetrics,
  DEFAULT_BIOCONTROL,
} from '../simulation/farmSystemsSuite';
import {
  createConcreteMaps,
  createContactShadowTexture,
  createDetailedTomatoLeafTexture,
  createGalvanizedSteelMaps,
  createOutdoorEnvironmentMap,
  createPolyfilmNormalMap,
  createRaisedBedSoilMaps,
  createSilverMulchMaps,
  createWovenWeedMatMaps,
} from './pbrMaterials';
import { buildRealismUpgrade, RealismUpgradeRig } from './realismUpgrade3D';
import { FarmAmbienceAudio } from './farmAmbienceAudio';
import { buildScientificOverlays, ScientificOverlaysRig } from './scientificOverlays3D';
import {
  computeAdvancedAgronomy,
  ScientificOverlayOptions,
} from '../simulation/advancedAgronomy';
import {
  buildPackhouseWarehouse,
  PackhouseWarehouseRig,
  WAREHOUSE_POS,
} from './packhouseWarehouse3D';
import { buildCaretaker3D, CaretakerRig, resolveWalkCollisions } from './caretaker3D';
import {
  buildCaretakerParticles3D,
  buildElectricHarvestCart3D,
  buildFpoCoworker3D,
  CaretakerParticlesRig,
  ElectricHarvestCartRig,
  FpoCoworkerRig,
} from './caretakerEnhancements3D';
import {
  buildTransportFleet3D,
  FleetTelemetrySnapshot,
  TransportFleetRig,
  TransportVehicleId,
} from './transportVehicles3D';
import {
  getFarmActorGroundY,
  WH_COLD_DOOR_WORLD_X,
  WH_COLD_DOOR_WORLD_Z,
  WH_D,
  WH_RAMP_FOOT_WORLD_Z,
  WH_W,
  WH_WORLD_X,
  WH_WORLD_Z,
} from './farmRoadPath';
import {
  CaretakerCameraMode,
  CaretakerMode,
  CaretakerTaskId,
  PolyhouseDoorMode,
} from '../simulation/caretakerSystem';
import { buildPolyhouseDoors3D, PolyhouseDoorsRig } from './polyhouseDoors3D';
import { buildCelestialSunArc3D, CelestialSunArcRig } from './celestialSunArc3D';
import {
  createInitialWarehouseState,
  WarehouseState,
} from '../simulation/postHarvestPhysics';
import {
  buildCeaAgronomyAndEcology,
  CeaEcologyRig,
} from './ceaAgronomyAndEcology3D';
import {
  attachPolyfilmCondensationShader,
  attachSolarSiliconShader,
  attachTomatoBerShader,
  buildCoolingPadPlumeRig,
  CisternMeniscusUniforms,
  CoolingPadPlumeRig,
  createCisternMeniscusMaterial,
  PolyfilmCondensationUniforms,
  SolarSiliconUniforms,
  TomatoBerUniforms,
} from './graphicsShaders3D';
import {
  buildCinematicGraphicsRig,
  CinematicGradeShader,
  CinematicGraphicsRig,
  DynamicSkyIblController,
} from './cinematicGraphics3D';
import {
  buildPolyhouseMicroDetails,
  PolyhouseMicroDetailsRig,
} from './polyhouseMicroDetails3D';
import {
  buildFarmYardMicroDetails,
  FarmYardMicroDetailsRig,
} from './farmYardMicroDetails3D';
import {
  buildPolyhouseAdvancedMicro,
  PolyhouseAdvancedMicroRig,
} from './polyhouseAdvancedMicro3D';
import {
  buildRoadAndFpoMicroDetails,
  RoadAndFpoMicroRig,
} from './roadAndFpoMicro3D';
import {
  buildWaterSolarGraphicsUpgrade,
  WaterSolarGraphicsRig,
} from './waterSolarGraphicsUpgrade3D';
import {
  buildHydraulicAndElectricalSystem,
  HydraulicAndElectricalRig,
} from './hydraulicAndElectrical3D';
import {
  buildPrecisionSensorsUpgrade,
  PrecisionSensorsRig,
} from './precisionSensorsUpgrade3D';
import {
  buildStrawberryTabletopSystem,
  StrawberryTabletopRig,
} from './strawberryTabletop3D';
import {
  buildPolyhouseNextMicroDetails,
  PolyhouseNextMicroRig,
} from './polyhouseNextMicro3D';

// Pre-allocated math helpers (zero GC in render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _sph = new THREE.Spherical();
const _colorTmp = new THREE.Color();
const _dummyObj = new THREE.Object3D();

// Default camera spherical angles matching ORBIT: 36° / 24°
const DEFAULT_YAW_RAD = 0.628; // ~36 deg
const DEFAULT_PITCH_RAD = 0.42; // ~24 deg
const DEFAULT_DISTANCE = 13.4;
const DEFAULT_TARGET = new THREE.Vector3(0, 0.55, 0);

// Commercial 6-bed × 8-plant (48-plant) large-span Gothic polyhouse dimensions (10.30m × 8.20m)
const BED_XS = [-3.95, -2.55, -1.15, 1.15, 2.55, 3.95] as const;
const PLANT_ZS = [-3.15, -2.25, -1.35, -0.45, 0.45, 1.35, 2.25, 3.15] as const;
const SLAB_W = 9.7;
const SLAB_D = 7.7;
const POLY_W = 5.15;
const POLY_D = 4.1;
const POLY_H = 2.02;
const POLY_RIDGE = 3.45;

function isSoftwareWebGLContext(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function createPipeFlowTexture(anisotropy: number, alongV: boolean): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0e7490';
  ctx.fillRect(0, 0, size, size);

  // Soft banded water base + directional bright streaks
  const grad = alongV
    ? ctx.createLinearGradient(0, 0, 0, size)
    : ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, '#0891b2');
  grad.addColorStop(0.25, '#22d3ee');
  grad.addColorStop(0.5, '#0e7490');
  grad.addColorStop(0.75, '#67e8f9');
  grad.addColorStop(1.0, '#0891b2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Laminar flow streaks
  ctx.fillStyle = 'rgba(207, 250, 254, 0.55)';
  const streaks = [
    [10, 14, 52],
    [34, 62, 44],
    [60, 28, 56],
    [88, 76, 40],
    [110, 6, 48],
    [22, 92, 36],
    [74, 96, 38],
  ];
  for (const [across, start, len] of streaks) {
    if (alongV) {
      ctx.fillRect(across, start, 4, len);
      if (start + len > size) ctx.fillRect(across, 0, 4, start + len - size);
    } else {
      ctx.fillRect(start, across, len, 4);
      if (start + len > size) ctx.fillRect(0, across, start + len - size, 4);
    }
  }

  // Entrained micro-bubbles
  const bubbles = [
    [18, 42, 4],
    [48, 86, 3],
    [70, 16, 4.5],
    [98, 52, 3.5],
    [116, 102, 3],
    [30, 114, 2.5],
    [84, 68, 2.8],
  ];
  for (const [a, b, r] of bubbles) {
    const bx = alongV ? a : b;
    const by = alongV ? b : a;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(236, 254, 255, 0.85)';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, anisotropy);
  return tex;
}

function createGridFloorTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#141b17';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#1f2b24';
  ctx.lineWidth = 1;
  const minor = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * minor;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  ctx.strokeStyle = '#2e3d34';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = anisotropy;
  return tex;
}

function createSoilTexture(
  baseHex: string,
  speckHexA: string,
  speckHexB: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.4;
    ctx.fillStyle = rand() > 0.5 ? speckHexA : speckHexB;
    ctx.globalAlpha = 0.18 + rand() * 0.25;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.anisotropy = anisotropy;
  return tex;
}

function createInsectNetTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
  ctx.lineWidth = 1.2;
  const step = 8;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 6);
  tex.anisotropy = anisotropy;
  return tex;
}

function createLeafTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2f5ea';
  ctx.fillRect(0, 0, size, size);

  // Midrib & lateral veins
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size);
  ctx.lineTo(size * 0.5, 0);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  for (let y = 16; y < size - 8; y += 18) {
    ctx.beginPath();
    ctx.moveTo(size * 0.5, y);
    ctx.lineTo(size * 0.12, y - 12);
    ctx.moveTo(size * 0.5, y);
    ctx.lineTo(size * 0.88, y - 12);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createCoolingPadTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3c2e24';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#5c4636';
  ctx.lineWidth = 2;
  for (let i = -size; i < size * 2; i += 10) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  tex.anisotropy = anisotropy;
  return tex;
}

function createBotanicalLeafGeometry(
  width: number,
  length: number,
  arch = 0.022,
  cup = 0.012,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.58, length * 0.18, width * 0.66, length * 0.62, 0, length);
  shape.bezierCurveTo(-width * 0.66, length * 0.62, -width * 0.58, length * 0.18, 0, 0);

  const geo = new THREE.ShapeGeometry(shape, 5);
  // Rotate so leaf grows outward along +Z in local space, lying mostly horizontal
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // z goes from 0 (base) to -length (tip) after rotateX(-PI/2)
    const t = Math.min(1, Math.max(0, -z / Math.max(0.001, length)));
    const wNorm = Math.min(1, Math.abs(x) / Math.max(0.001, width * 0.5));
    // Natural midrib arch + edge cupping
    const y = Math.sin(t * Math.PI) * arch - t * t * arch * 0.85 + wNorm * wNorm * cup;
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

interface DropletItem {
  mesh: THREE.Mesh;
  ripple: THREE.Mesh;
  rippleMat: THREE.MeshBasicMaterial;
  bx: number;
  pz: number;
  phaseOffset: number;
}

interface PlantItem {
  id: string;
  bedIndex: number;
  slotIndex: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  phaseOffset: number;
  baseScale: number;
  foliageGroup: THREE.Group;
  leaves: Array<{ mesh: THREE.Mesh; baseRotX: number }>;
  flowersGroup?: THREE.Group;
  fruitsGroup?: THREE.Group;
  trellisTwine?: THREE.Mesh;
  cropKind: 'tomato' | 'strawberry' | 'lettuce' | 'pepper';
}

interface SensorItem {
  id: string;
  label: string;
  zone: string;
  group: THREE.Group;
  beacon: THREE.Mesh;
  hitMesh: THREE.Mesh;
  basePos: readonly [number, number, number];
  subRod: THREE.Mesh;
  oled: ProbeOledHandle;
  depthCm: number;
}

export interface AgriSceneCallbacks {
  onOrbitChange?: (yawDeg: number, pitchDeg: number) => void;
  onUserOrbitStart?: () => void;
  onWalkthroughExit?: () => void;
  onSensorSelect?: (sensor: SensorNodeTelemetry | null) => void;
  onPlantSelect?: (plant: PlantTelemetry | null) => void;
  onBoardSelect?: (boardId: InteractiveBoardId | null) => void;
  onFpoDoorChange?: (snapshot: FpoDoorSnapshot) => void;
  onFleetTelemetry?: (telemetry: FleetTelemetrySnapshot) => void;
  onHoverHint?: (hint: string | null) => void;
  onContextError?: () => void;
}

export class AgriSceneManager {
  private container: HTMLElement;
  private callbacks: AgriSceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private gtaoPass: GTAOPass | null = null;
  private bokehPass: BokehPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private outputPass: OutputPass | null = null;
  private dynamicSkyIbl: DynamicSkyIblController | null = null;
  private cinematicRig: CinematicGraphicsRig | null = null;
  private activeCameraPreset: CameraPreset = 'isometric';
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock: THREE.Clock;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  private frameId = 0;
  private disposed = false;
  private simState: SimulationState;
  private physics: PhysicsSnapshot;
  private simAnimTime = 0;
  private currentSoilTotalDepth = 0.53;
  private prevModelId: string | null = null;

  // Camera transition, native ground-safe upward sky-tilt & First-Person Walk-Through state
  private camAnimating = false;
  private camTargetPos = new THREE.Vector3();
  private camTargetLook = new THREE.Vector3().copy(DEFAULT_TARGET);
  private navMode: 'orbit' | 'pan' = 'orbit';
  private isWalkthrough = false;
  private walkYaw = 0;
  private walkPitch = -0.04;
  private walkDragging = false;
  private walkLastPointer = { x: 0, y: 0 };
  private skyLiftOffset = 0;
  private skySunTrackActive = false;
  private lastCaretakerPos = new THREE.Vector3();
  private hasLastCaretakerPos = false;
  private lastCelestialDir = new THREE.Vector3(0.4, 0.7, 0.42).normalize();
  private lastCloudCoverFrac = 0.14;

  // Scene groups & meshes
  private rootGroup = new THREE.Group();
  private floorMesh!: THREE.Mesh;
  private soilGroup = new THREE.Group();
  private organicCapMesh!: THREE.Mesh;
  private organicCapMat!: THREE.MeshStandardMaterial;
  private topsoilMesh!: THREE.Mesh;
  private loamMesh!: THREE.Mesh;
  private subsoilMesh!: THREE.Mesh;
  private bedrockMesh!: THREE.Mesh;
  private soilTopCap!: THREE.Mesh;
  private soilEdgeLines!: THREE.LineSegments;
  private horizonSeamTop!: THREE.LineLoop;
  private horizonSeamMid!: THREE.LineLoop;
  private horizonSeamBot!: THREE.LineLoop;
  private seamTopMat!: THREE.LineBasicMaterial;
  private seamMidMat!: THREE.LineBasicMaterial;
  private seamBotMat!: THREE.LineBasicMaterial;
  private waterTableMesh!: THREE.Mesh;
  private waterTableMat!: THREE.ShaderMaterial;
  private depthMarkersGroup = new THREE.Group();
  private rulerPlate!: THREE.Mesh;
  private plaqueTop!: THREE.Mesh;
  private plaqueLoam!: THREE.Mesh;
  private plaqueSub!: THREE.Mesh;
  private plaqueBedrock!: THREE.Mesh;
  private soilClastsMesh!: THREE.InstancedMesh;
  private soilEcologyRig!: SoilEcologyRig;
  private soilClastsBase: Array<{
    x: number;
    normY: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    rot: number;
  }> = [];
  private drainPipesGroup = new THREE.Group();
  private drainWaterMat!: THREE.MeshPhysicalMaterial;
  private soilTextureCache: Partial<Record<SoilTypeId, SoilTextureSet>> = {};
  private activeSoilTextureType: SoilTypeId | null = null;
  private maxAniso = 1;
  private lastClastsDepth = -1;
  private cisternSightMesh!: THREE.Mesh;
  private cisternWaterMesh!: THREE.Mesh;
  private cisternWaterTop!: THREE.Mesh;
  private cisternWaterMat!: THREE.MeshPhysicalMaterial;
  private cisternBubbles: Array<{ mesh: THREE.Mesh; angle: number; radius: number; phase: number }> = [];
  private downspoutWaterMat!: THREE.MeshPhysicalMaterial;
  private downspoutFlowTex!: THREE.CanvasTexture;
  private downspoutCurve!: THREE.CatmullRomCurve3;
  private downspoutDrops: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  private boosterFlowTex!: THREE.CanvasTexture;
  private boosterFlowMat!: THREE.MeshPhysicalMaterial;
  private boosterCurve!: THREE.CatmullRomCurve3;
  private boosterPulses: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  private dripFlowTex!: THREE.CanvasTexture;
  private dripFlowMat!: THREE.MeshPhysicalMaterial;
  private manifoldFlowTex!: THREE.CanvasTexture;
  private manifoldFlowMat!: THREE.MeshPhysicalMaterial;
  private drainFlowTex!: THREE.CanvasTexture;
  private sumpWaterMesh!: THREE.Mesh;
  private sumpWaterMat!: THREE.MeshPhysicalMaterial;
  private sumpHeaderFlowMat!: THREE.MeshPhysicalMaterial;
  private sumpBubbles: Array<{ mesh: THREE.Mesh; bx: number; bz: number; phase: number }> = [];
  private pipeFlowPulses: Array<{ mesh: THREE.Mesh; bx: number; phase: number }> = [];
  private manifoldPulses: Array<{ mesh: THREE.Mesh; dir: 1 | -1; phase: number }> = [];
  private feedFlowTex!: THREE.CanvasTexture;
  private feedFlowMat!: THREE.MeshPhysicalMaterial;
  private doseFlowPulses: Array<{ mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; phase: number }> = [];
  private drainPulses: Array<{ mesh: THREE.Mesh; dx: number; phase: number }> = [];
  private tankALiquidMesh!: THREE.Mesh;
  private tankBLiquidMesh!: THREE.Mesh;
  private tankATopMesh!: THREE.Mesh;
  private tankBTopMesh!: THREE.Mesh;
  private pvLedMat!: THREE.MeshBasicMaterial;
  private realismRig: RealismUpgradeRig | null = null;
  private farmAmbience = new FarmAmbienceAudio();
  private gravelMatRef: THREE.MeshStandardMaterial | null = null;
  private swaleMatRef: THREE.MeshStandardMaterial | null = null;
  private curbMatRef: THREE.MeshStandardMaterial | null = null;
  private soilGroundMatRef: THREE.MeshStandardMaterial | null = null;
  private lastSunDayFactor = 0.7;
  private lastIsDay = true;
  private scientificRig: ScientificOverlaysRig | null = null;
  private treePhotoUniforms: TreePhotosynthesisUniforms | null = null;
  private externalPhotoRig: ExternalPhotosynthesisRig | null = null;
  private polyhouseMicroRig: PolyhouseMicroDetailsRig | null = null;
  private farmYardMicroRig: FarmYardMicroDetailsRig | null = null;
  private polyhouseAdvMicroRig: PolyhouseAdvancedMicroRig | null = null;
  private roadFpoMicroRig: RoadAndFpoMicroRig | null = null;
  private waterSolarGraphicsRig: WaterSolarGraphicsRig | null = null;
  private hydraulicElectricalRig: HydraulicAndElectricalRig | null = null;
  private precisionSensorsRig: PrecisionSensorsRig | null = null;
  private polyhouseNextMicroRig: PolyhouseNextMicroRig | null = null;
  private cisternMeniscusUniforms: CisternMeniscusUniforms | null = null;
  private groundPvUniforms: SolarSiliconUniforms | null = null;
  private pvRackGroup: THREE.Group | null = null;
  private pvCurrentTilt = -0.34;
  private atmosphereAirflowRig: AtmosphereAndAirflowRig | null = null;
  private biocontrolState: BiocontrolState = { ...DEFAULT_BIOCONTROL };
  private lastCanopyLesionFactor = 0;
  private lastBaseChlorosisStress = 0;
  private lastBaseTipBurnStress = 0;
  private scientificOverlays: ScientificOverlayOptions = {
    showThermalRibbon: false,
    showPipePressure: false,
    showSoilSlice: false,
    soilSliceZ: 0,
    faultMode: 'none',
    soilOverlayMode: 'moisture',
    showPhotosynthesisSystem: false,
    showAirflowStreamlines: false,
    showStickyTraps: true,
  };
  private warehouseRig: PackhouseWarehouseRig | null = null;
  private warehouseState: WarehouseState = createInitialWarehouseState();
  private hoveredHint: string | null = null;
  private lastFpoDoorSig = '';
  private lastSoilOledSec = -1;
  private ceaEcologyRig: CeaEcologyRig | null = null;
  private caretakerRig: CaretakerRig | null = null;
  private electricCartRig: ElectricHarvestCartRig | null = null;
  private caretakerParticlesRig: CaretakerParticlesRig | null = null;
  private fpoCoworkerRig: FpoCoworkerRig | null = null;
  private transportFleetRig: TransportFleetRig | null = null;
  private lastFleetSig = '';
  private followVehicleId: TransportVehicleId | null = null;
  private vehFocusScratch = new THREE.Vector3();
  private polyhouseDoorsRig: PolyhouseDoorsRig | null = null;
  private caretakerMode: CaretakerMode = 'auto';
  private caretakerDoorMode: PolyhouseDoorMode = 'auto';
  private caretakerTaskId: CaretakerTaskId = 'prune';
  private caretakerCommandSeq = 0;
  private caretakerCameraMode: CaretakerCameraMode = 'orbit';
  private caretakerFollow = false;
  private caretakerClickDispatch = false;
  private caretakerIsEmergency = false;
  private fpoCoworkerEnabled = true;
  private lastCoworkerStatus = '';
  private clickGroundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private clickHitPt = new THREE.Vector3();
  private coworkerPosScratch = new THREE.Vector3();
  private pressedKeys = new Set<string>();
  private caretakerCallbacks: {
    onPhaseChange?: (phase: 'idle' | 'walking' | 'working', progress: number) => void;
    onTaskComplete?: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
    onManualMove?: () => void;
    onDistanceDelta?: (meters: number) => void;
    onBiosecurityChange?: (sanitized: boolean, atFootbath: boolean) => void;
    onCustomWalkArrive?: (label: string) => void;
    onClickDispatchTask?: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
    onClickDispatchPoint?: (label: string) => void;
    onCoworkerStatus?: (status: string) => void;
  } = {};
  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if ((e.target as HTMLElement | null)?.isContentEditable) return;
    if (e.code === 'Escape' && this.isWalkthrough) {
      this.exitWalkthrough(true);
      return;
    }
    if (
      e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD' ||
      e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight'
    ) {
      if (this.isWalkthrough && (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        e.preventDefault();
      }
      this.pressedKeys.add(e.code);
    }
  };
  private handleKeyUp = (e: KeyboardEvent) => {
    this.pressedKeys.delete(e.code);
  };

  private moisturePlumesGroup = new THREE.Group();
  private moistureOuterPlumes: THREE.Mesh[] = [];
  private moisturePlumes: THREE.Mesh[] = [];
  private moistureCorePlumes: THREE.Mesh[] = [];
  private plumeOuterMat!: THREE.MeshPhysicalMaterial;
  private plumeCoreMat!: THREE.MeshPhysicalMaterial;
  private infiltrationGroup = new THREE.Group();
  private infiltrationDrops: Array<{ mesh: THREE.Mesh; phaseOffset: number; bx: number; pz: number }> = [];
  private infiltrationMat!: THREE.MeshBasicMaterial;
  private leachingGroup = new THREE.Group();
  private leachingDrops: Array<{ mesh: THREE.Mesh; phaseOffset: number; bx: number; pz: number }> = [];
  private leachingMat!: THREE.MeshBasicMaterial;

  // Atmospheric sky dome, layered celestial sun/moon & solar arc, volumetric beams, and lighting rig
  private skyMat!: THREE.ShaderMaterial;
  private celestialRig!: CelestialSunArcRig;
  private sunBeamsGroup = new THREE.Group();
  private sunBeamMat!: THREE.MeshBasicMaterial;
  private ledConesGroup = new THREE.Group();
  private ledConeMat!: THREE.ShaderMaterial;
  private padWetFilmMat: THREE.ShaderMaterial | null = null;
  private anemometerRotor!: THREE.Group;
  private windVaneRotor!: THREE.Group;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private rimLight!: THREE.PointLight;
  private growSpotLight!: THREE.PointLight;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private rainSeeds!: Float32Array;

  // Model-specific assemblies
  private raisedBedsGroup = new THREE.Group();
  private nftChannelsGroup = new THREE.Group();
  private nftWaterMat!: THREE.MeshPhysicalMaterial;
  private furrowBedsGroup = new THREE.Group();
  private dripPipesGroup = new THREE.Group();
  private droplets: DropletItem[] = [];

  private tomatoPlantsGroup = new THREE.Group();
  private strawberryRig: StrawberryTabletopRig | null = null;
  private lettucePlantsGroup = new THREE.Group();
  private pepperPlantsGroup = new THREE.Group();
  private animatedPlants: PlantItem[] = [];
  private foliageMat!: THREE.MeshPhysicalMaterial;
  private crownMat!: THREE.MeshPhysicalMaterial;
  private lowerLeafMat!: THREE.MeshPhysicalMaterial;
  private foliageSssUniforms: FoliageSubsurfaceUniforms | null = null;
  private crownSssUniforms: FoliageSubsurfaceUniforms | null = null;
  private lowerLeafSssUniforms: FoliageSubsurfaceUniforms | null = null;
  private envMaps: {
    day: THREE.Texture | null;
    golden: THREE.Texture | null;
    overcast: THREE.Texture | null;
    night: THREE.Texture | null;
  } = { day: null, golden: null, overcast: null, night: null };
  private activeEnvPhase: 'day' | 'golden' | 'overcast' | 'night' = 'day';
  private waterSkyColor = new THREE.Color(0x6ea8c9);
  private tomatoFruitMat!: THREE.MeshPhysicalMaterial;
  private tomatoTrussMats: THREE.MeshPhysicalMaterial[] = [];
  private tomatoBerUniforms: TomatoBerUniforms[] = [];
  private pepperFruitMat!: THREE.MeshPhysicalMaterial;
  private flowerMat!: THREE.MeshStandardMaterial;
  private bedWetUniforms!: BedWetUniforms;
  private grassWindUniform: WindUniforms | null = null;
  private treeWindUniform: WindUniforms | null = null;
  private pollinatorsGroup = new THREE.Group();
  private pollinatorBees: PollinatorBee[] = [];
  private nftBubblesGroup = new THREE.Group();
  private nftBubbles: Array<{ mesh: THREE.Mesh; bx: number; phase: number }> = [];

  private rootsGroup = new THREE.Group();
  private rootsMesh!: THREE.InstancedMesh;
  private rootsMat!: THREE.MeshStandardMaterial;
  private polyhouseGroup = new THREE.Group();
  private glazingMat!: THREE.MeshPhysicalMaterial;
  private glazingCondUniforms: PolyfilmCondensationUniforms | null = null;
  private coolingPlumeRig: CoolingPadPlumeRig | null = null;
  private atmosphereRig!: AtmosphereParticleRig;
  private padWaterGroup = new THREE.Group();
  private padWaterDrops: Array<{ mesh: THREE.Mesh; px: number; phase: number }> = [];
  private ridgeVentFlap!: THREE.Group;
  private shadeNetMesh!: THREE.Mesh;
  private fanBlades: THREE.Group[] = [];
  private hafFanBlades: THREE.Group[] = [];
  private fanLouvers: THREE.Mesh[] = [];
  private sideCurtains: THREE.Mesh[] = [];
  private sideCrankBars: THREE.Mesh[] = [];
  private foggerGroup = new THREE.Group();
  private foggerDrops: Array<{ mesh: THREE.Mesh; bx: number; pz: number; phase: number }> = [];
  private airflowGroup = new THREE.Group();
  private airflowStreams: Array<{ mesh: THREE.Mesh; bx: number; phase: number; y: number }> = [];
  private ventPlumesGroup = new THREE.Group();
  private ventPlumes: Array<{ mesh: THREE.Mesh; bz: number; phase: number }> = [];
  private growLightsGroup = new THREE.Group();
  private growStripMat!: THREE.MeshStandardMaterial;
  private trellisWiresGroup = new THREE.Group();
  private fertigationGroup = new THREE.Group();
  private co2StatusMat!: THREE.MeshStandardMaterial;

  private sensorsGroup = new THREE.Group();
  private sensors: SensorItem[] = [];
  private sensorSelectRing!: THREE.Mesh;
  private plantSelectRing!: THREE.Mesh;
  private hoverRing!: THREE.Mesh;
  private hoveredSensorId: string | null = null;
  private hoveredPlantId: string | null = null;
  private selectedSensorId: string | null = null;
  private selectedPlantId: string | null = null;
  private prevSoilTransparent: boolean | null = null;

  // Shared reactive materials & soil heatmap uniforms
  private topsoilMat!: THREE.MeshStandardMaterial;
  private loamMat!: THREE.MeshStandardMaterial;
  private subsoilMat!: THREE.MeshStandardMaterial;
  private topsoilShaderUniforms!: SoilHeatmapUniforms;
  private loamShaderUniforms!: SoilHeatmapUniforms;
  private subsoilShaderUniforms!: SoilHeatmapUniforms;
  private fluxRig!: FluxArrowsRig;
  private bedrockMat!: THREE.MeshStandardMaterial;
  private soilTopCapMat!: THREE.MeshStandardMaterial;
  private soilEdgeMat!: THREE.LineBasicMaterial;
  private plumeMat!: THREE.MeshPhysicalMaterial;
  private bedMat!: THREE.MeshStandardMaterial;
  private bedTrimMat!: THREE.LineBasicMaterial;

  private disposables: Array<{ dispose: () => void }> = [];
  private resizeObserver: ResizeObserver;
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;

  constructor(
    container: HTMLElement,
    initialState: SimulationState,
    initialPhysics?: PhysicsSnapshot,
    callbacks: AgriSceneCallbacks = {},
  ) {
    this.container = container;
    this.simState = { ...initialState };
    this.physics =
      initialPhysics ?? createInitialPhysics(initialState.soilType, initialState.modelId);
    this.callbacks = callbacks;
    this.clock = new THREE.Clock();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const gl = this.renderer.getContext();
    this.isSoftwareGl = isSoftwareWebGLContext(gl);

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x131a16);
    this.scene.fog = new THREE.FogExp2(0x131a16, 0.0068);

    // Outdoor sky & ground bounce IBL environment (only on hardware contexts supporting half-float render targets)
    const hasHalfFloatFbo =
      !this.isSoftwareGl &&
      (this.renderer.extensions.has('EXT_color_buffer_float') ||
        this.renderer.extensions.has('EXT_color_buffer_half_float'));

    if (hasHalfFloatFbo) {
      try {
        const dayEnv = createOutdoorEnvironmentMap(this.renderer, this.disposables, 'day');
        const goldenEnv = createOutdoorEnvironmentMap(this.renderer, this.disposables, 'golden');
        const overcastEnv = createOutdoorEnvironmentMap(this.renderer, this.disposables, 'overcast');
        const nightEnv = createOutdoorEnvironmentMap(this.renderer, this.disposables, 'night');
        if (dayEnv) {
          this.envMaps = {
            day: dayEnv,
            golden: goldenEnv ?? dayEnv,
            overcast: overcastEnv ?? dayEnv,
            night: nightEnv ?? dayEnv,
          };
          this.scene.environment = dayEnv;
          this.scene.environmentIntensity = 0.82;
        } else {
          const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
          const roomEnv = new RoomEnvironment();
          const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
          this.envMaps = { day: envTex, golden: envTex, overcast: envTex, night: envTex };
          this.scene.environment = envTex;
          this.scene.environmentIntensity = 0.72;
          this.disposables.push(envTex);
          roomEnv.dispose();
          pmremGenerator.dispose();
        }
      } catch {
        this.scene.environment = null;
      }
      this.dynamicSkyIbl = new DynamicSkyIblController(this.renderer, this.isSoftwareGl);
    }

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 260);
    this.setCameraFromAngles(DEFAULT_YAW_RAD, DEFAULT_PITCH_RAD, DEFAULT_DISTANCE);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(DEFAULT_TARGET);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.72;
    this.controls.panSpeed = 0.85;
    this.controls.zoomSpeed = 0.95;
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 76.0;
    this.controls.minPolarAngle = 0.08;
    // Allow smooth upward tilt up to ~75° toward the sun & sky; enforceCameraGroundSafety lifts
    // camera + target together so the camera never clips underground while preserving full Orbit/Zoom/Pan.
    this.controls.maxPolarAngle = Math.PI * 0.92;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.camAnimating = false;
      this.followVehicleId = null;
      if (this.skySunTrackActive) {
        this.skySunTrackActive = false;
        this.skyLiftOffset = Math.max(0, this.controls.target.y - 0.55);
      }
      this.callbacks.onUserOrbitStart?.();
    });
    this.controls.addEventListener('change', this.emitOrbitMetrics);

    this.setupLighting();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.maxAniso = maxAniso;
    this.scene.add(this.rootGroup);
    this.buildAtmosphereSky();
    this.buildFloor(maxAniso);
    this.buildSoilCutaway(maxAniso);
    this.buildMoisturePlumes();
    this.buildBedPresetsAndDrip(maxAniso);
    this.buildCropAssemblies(maxAniso);
    this.buildRootMesh();
    this.buildPolyhouseStructure(maxAniso);
    this.buildStationProps(maxAniso);
    this.realismRig = buildRealismUpgrade({
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      anisotropy: maxAniso,
      isSoftwareGl: this.isSoftwareGl,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.realismRig.group);
    this.polyhouseMicroRig = buildPolyhouseMicroDetails({
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      polyRidge: POLY_RIDGE,
      slabW: SLAB_W,
      slabD: SLAB_D,
      bedXs: BED_XS,
      plantZs: PLANT_ZS,
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.polyhouseMicroRig.group);
    this.polyhouseAdvMicroRig = buildPolyhouseAdvancedMicro({
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      slabW: SLAB_W,
      slabD: SLAB_D,
      bedXs: BED_XS,
      plantZs: PLANT_ZS,
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.polyhouseAdvMicroRig.group);
    this.roadFpoMicroRig = buildRoadAndFpoMicroDetails({
      polyW: POLY_W,
      polyD: POLY_D,
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.roadFpoMicroRig.group);
    this.waterSolarGraphicsRig = buildWaterSolarGraphicsUpgrade({
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.waterSolarGraphicsRig.group);
    this.hydraulicElectricalRig = buildHydraulicAndElectricalSystem({
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      bedXs: BED_XS,
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.hydraulicElectricalRig.group);
    this.precisionSensorsRig = buildPrecisionSensorsUpgrade({
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.precisionSensorsRig.group);
    this.polyhouseNextMicroRig = buildPolyhouseNextMicroDetails({
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      polyRidge: POLY_RIDGE,
      bedXs: BED_XS,
      plantZs: PLANT_ZS,
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.polyhouseNextMicroRig.group);
    this.coolingPlumeRig = buildCoolingPadPlumeRig({
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      bedXs: BED_XS,
      isSoftwareGl: this.isSoftwareGl,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.coolingPlumeRig.group);
    this.rootGroup.add(this.coolingPlumeRig.contactShadowsGroup);
    if (this.gravelMatRef) {
      this.gravelMatRef.color.setHex(0xc8cec8);
      this.gravelMatRef.map = this.realismRig.gravelMaps.map;
      this.gravelMatRef.normalMap = this.realismRig.gravelMaps.normalMap;
      this.gravelMatRef.normalScale.set(0.95, 0.95);
      this.gravelMatRef.roughnessMap = this.realismRig.gravelMaps.roughnessMap;
      this.gravelMatRef.needsUpdate = true;
    }
    if (this.swaleMatRef) {
      this.swaleMatRef.color.setHex(0x98a199);
      this.swaleMatRef.map = this.realismRig.gravelMaps.map;
      this.swaleMatRef.normalMap = this.realismRig.gravelMaps.normalMap;
      this.swaleMatRef.normalScale.set(1.25, 1.25);
      this.swaleMatRef.needsUpdate = true;
    }
    if (this.curbMatRef) {
      this.curbMatRef.color.setHex(0xaeb7b0);
      this.curbMatRef.map = this.realismRig.curbMaps.map;
      this.curbMatRef.roughnessMap = this.realismRig.curbMaps.roughnessMap;
      this.curbMatRef.needsUpdate = true;
    }
    this.buildSensorNodes(maxAniso);
    this.scientificRig = buildScientificOverlays({
      bedXs: BED_XS,
      slabW: SLAB_W,
      slabD: SLAB_D,
      polyD: POLY_D,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.scientificRig.group);
    this.atmosphereAirflowRig = buildAtmosphereAndAirflowSystem({
      disposables: this.disposables,
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      bedXs: BED_XS,
    });
    this.rootGroup.add(this.atmosphereAirflowRig.group);
    this.warehouseRig = buildPackhouseWarehouse({
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.warehouseRig.group);
    this.ceaEcologyRig = buildCeaAgronomyAndEcology({
      bedXs: BED_XS,
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.ceaEcologyRig.group);
    this.caretakerRig = buildCaretaker3D({
      anisotropy: maxAniso,
      disposables: this.disposables,
      callbacks: {
        onPhaseChange: (phase, progress) =>
          this.caretakerCallbacks.onPhaseChange?.(phase, progress),
        onTaskComplete: (taskId) =>
          this.caretakerCallbacks.onTaskComplete?.(taskId),
        onManualMove: () =>
          this.caretakerCallbacks.onManualMove?.(),
        onDistanceDelta: (meters) =>
          this.caretakerCallbacks.onDistanceDelta?.(meters),
        onBiosecurityChange: (sanitized, atFootbath) =>
          this.caretakerCallbacks.onBiosecurityChange?.(sanitized, atFootbath),
        onCustomWalkArrive: (label) =>
          this.caretakerCallbacks.onCustomWalkArrive?.(label),
      },
    });
    this.rootGroup.add(this.caretakerRig.group);
    this.electricCartRig = buildElectricHarvestCart3D({
      disposables: this.disposables,
    });
    this.rootGroup.add(this.electricCartRig.group);
    this.caretakerParticlesRig = buildCaretakerParticles3D({
      disposables: this.disposables,
    });
    this.rootGroup.add(this.caretakerParticlesRig.group);
    this.fpoCoworkerRig = buildFpoCoworker3D({
      anisotropy: maxAniso,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.fpoCoworkerRig.group);
    this.transportFleetRig = buildTransportFleet3D({
      anisotropy: maxAniso,
      disposables: this.disposables,
      isSoftwareGl: this.isSoftwareGl,
    });
    this.rootGroup.add(this.transportFleetRig.group);
    this.cinematicRig = buildCinematicGraphicsRig({
      polyW: POLY_W,
      polyD: POLY_D,
      polyH: POLY_H,
      polyRidge: POLY_RIDGE,
      isSoftwareGl: this.isSoftwareGl,
      disposables: this.disposables,
    });
    this.rootGroup.add(this.cinematicRig.group);

    this.applySimulationState(this.simState);
    this.emitOrbitMetrics();

    this.initVerifiedComposer(width, height);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerLeave);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.resizeObserver = new ResizeObserver(() => this.refreshLayout());
    this.resizeObserver.observe(container);

    this.tick();
  }

  private disableComposer() {
    this.gtaoPass?.dispose();
    this.bokehPass?.dispose();
    this.bloomPass?.dispose();
    this.gradePass?.dispose();
    this.outputPass?.dispose();
    this.composer?.dispose();
    this.gtaoPass = null;
    this.bokehPass = null;
    this.bloomPass = null;
    this.gradePass = null;
    this.outputPass = null;
    this.composer = null;
    this.renderer.setRenderTarget(null);
  }

  private initVerifiedComposer(width: number, height: number) {
    const canHalfFloatFbo =
      !this.isSoftwareGl &&
      this.renderer.capabilities.isWebGL2 &&
      (this.renderer.extensions.has('EXT_color_buffer_float') ||
        this.renderer.extensions.has('EXT_color_buffer_half_float'));

    if (!canHalfFloatFbo) return;

    try {
      const composer = new EffectComposer(this.renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      composer.setSize(width, height);
      composer.addPass(new RenderPass(this.scene, this.camera));

      // Upgrade #4: Ground-Truth Ambient Occlusion (GTAO) for crisp contact/crevice shadowing
      const gtaoPass = new GTAOPass(this.scene, this.camera, width, height);
      gtaoPass.output = GTAOPass.OUTPUT.Default;
      gtaoPass.blendIntensity = 0.52;
      gtaoPass.updateGtaoMaterial({
        radius: 0.42,
        distanceExponent: 1.75,
        thickness: 1.0,
        scale: 1.0,
        samples: 10,
      });
      gtaoPass.updatePdMaterial({
        lumaPhi: 10,
        depthPhi: 2,
        normalPhi: 3,
        radius: 4,
        samples: 8,
      });
      composer.addPass(gtaoPass);

      // Upgrade #10 (Macro DOF): Subtle optical Bokeh Depth-of-Field enabled ONLY in Crop Macro view
      const bokehPass = new BokehPass(this.scene, this.camera, {
        focus: 1.25,
        aspect: width / Math.max(1, height),
        aperture: 0.00026,
        maxblur: 0.0068,
      });
      bokehPass.enabled = false;
      composer.addPass(bokehPass);

      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        0.075,
        0.36,
        1.12,
      );
      composer.addPass(bloomPass);

      // Upgrade #10 (Filmic Grading): Subtle golden-hour warmth / moonlight cool grade & vignette
      const gradePass = new ShaderPass(CinematicGradeShader);
      composer.addPass(gradePass);

      const outputPass = new OutputPass();
      composer.addPass(outputPass);

      this.composer = composer;
      this.gtaoPass = gtaoPass;
      this.bokehPass = bokehPass;
      this.bloomPass = bloomPass;
      this.gradePass = gradePass;
      this.outputPass = outputPass;

      // Render one verification frame and check GL errors + non-black pixels
      const gl = this.renderer.getContext();
      while (gl.getError() !== gl.NO_ERROR) {
        // Clear any prior GL error flags
      }
      composer.render();
      const glErr = gl.getError();

      const drawW = this.renderer.domElement.width;
      const drawH = this.renderer.domElement.height;
      const centerPx = new Uint8Array(4);
      const skyPx = new Uint8Array(4);
      gl.readPixels(
        Math.max(0, Math.floor(drawW * 0.5)),
        Math.max(0, Math.floor(drawH * 0.5)),
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        centerPx,
      );
      gl.readPixels(
        Math.max(0, Math.min(drawW - 1, 8)),
        Math.max(0, drawH - 9),
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        skyPx,
      );

      const centerLuma = centerPx[0] + centerPx[1] + centerPx[2];
      const skyLuma = skyPx[0] + skyPx[1] + skyPx[2];
      if (glErr !== gl.NO_ERROR || (centerLuma === 0 && skyLuma === 0)) {
        this.disableComposer();
        this.renderer.render(this.scene, this.camera);
      }
    } catch {
      this.disableComposer();
      this.renderer.render(this.scene, this.camera);
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextError?.();
  };

  private setCameraFromAngles(yaw: number, pitch: number, distance: number) {
    const phi = Math.max(0.06, Math.PI / 2 - pitch);
    _sph.set(distance, phi, yaw);
    _vec3A.setFromSpherical(_sph).add(DEFAULT_TARGET);
    this.camera.position.copy(_vec3A);
    this.camera.lookAt(DEFAULT_TARGET);
  }

  private emitOrbitMetrics = () => {
    if (!this.callbacks.onOrbitChange) return;
    _vec3A.copy(this.camera.position).sub(this.controls.target);
    _sph.setFromVector3(_vec3A);
    const rawYaw = Math.round(THREE.MathUtils.radToDeg(_sph.theta));
    const yawDeg = ((rawYaw % 360) + 360) % 360;
    const pitchDeg = Math.round(THREE.MathUtils.radToDeg(Math.PI / 2 - _sph.phi));
    this.callbacks.onOrbitChange(yawDeg, pitchDeg);
  };

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xa8d8d0, 0x3b4f34, 0.72);
    this.scene.add(this.hemiLight);

    const key = new THREE.DirectionalLight(0xfff3de, 1.95);
    key.position.set(5.5, 8.2, 5.2);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.radius = 2.4;
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 132;
      key.shadow.camera.left = -54;
      key.shadow.camera.right = 24;
      key.shadow.camera.top = 48;
      key.shadow.camera.bottom = -36;
      key.shadow.bias = -0.00018;
      key.shadow.normalBias = 0.011;
    }
    this.keyLight = key;
    this.scene.add(key);

    this.fillLight = new THREE.DirectionalLight(0x82c4bd, 0.52);
    this.fillLight.position.set(-8.0, 5.2, -6.5);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.PointLight(0xffb56b, 1.15, 22, 1.4);
    this.rimLight.position.set(0, 4.2, -5.2);
    this.scene.add(this.rimLight);

    this.growSpotLight = new THREE.PointLight(0xf472b6, 0, 16, 1.3);
    this.growSpotLight.position.set(0, POLY_H - 0.12, 0);
    this.scene.add(this.growSpotLight);
  }

  private buildAtmosphereSky() {
    const skyGeo = new THREE.SphereGeometry(96, 36, 22);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenithColor: { value: new THREE.Color(0x0b171b) },
        uHorizonColor: { value: new THREE.Color(0x16241f) },
        uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() },
        uSunStrength: { value: 0.8 },
        uStarStrength: { value: 0.2 },
        uCloudCover: { value: 0.14 },
        uRainDim: { value: 0.0 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform float uSunStrength;
        uniform float uStarStrength;
        uniform float uCloudCover;
        uniform float uRainDim;
        uniform float uTime;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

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
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          vec3 sunDir = normalize(uSunDir);
          float h = clamp(dir.y, 0.0, 1.0);
          float sunElev = clamp(sunDir.y, -0.2, 1.0);

          // Physically inspired Rayleigh zenith-to-horizon optical depth gradient
          float airmass = 1.0 / (max(h, 0.015) + 0.14);
          float rayleighCurve = 1.0 - exp(-airmass * 0.28);
          vec3 col = mix(uZenithColor, uHorizonColor, clamp(rayleighCurve, 0.0, 1.0));

          // Golden-hour warm horizon scatter belt along solar azimuth
          float sunVis = (1.0 - smoothstep(0.45, 0.92, uCloudCover) * 0.85) * uSunStrength;
          float sunDot = max(dot(dir, sunDir), 0.0);
          float goldenFactor = smoothstep(0.42, 0.02, max(sunElev, 0.0)) * (1.0 - uCloudCover * 0.72) * uSunStrength;
          float horizonBand = exp(-h * 7.5);
          vec3 sunsetBelt = vec3(0.98, 0.48, 0.20) * horizonBand * (0.28 + 0.72 * pow(sunDot, 2.2)) * goldenFactor;
          col += sunsetBelt;

          // Henyey-Greenstein forward-scatter Mie solar aureole + crisp solar disc
          float gMie = 0.76;
          float miePhase = (1.0 - gMie * gMie) / pow(max(1.0 + gMie * gMie - 2.0 * gMie * sunDot, 0.02), 1.5);
          vec3 haloCol = mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.95, 0.82), clamp(sunElev * 1.5, 0.0, 1.0));
          col += haloCol * clamp(miePhase * 0.032, 0.0, 0.52) * sunVis;
          col += haloCol * pow(max(sunDot, 1e-4), 10.0) * 0.28 * sunVis;
          col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9965, 0.9994, sunDot) * 1.65 * sunVis;

          // Subtle aerial perspective atmospheric haze band right at the distant hills horizon
          float aerialHaze = exp(-abs(dir.y) * 15.0) * (0.16 + 0.22 * uCloudCover);
          col = mix(col, uHorizonColor * (1.05 + 0.12 * uSunStrength), clamp(aerialHaze, 0.0, 0.48));

          // Multi-layered drifting cirrus/cumulus/storm clouds with Mie silver-lining around sun
          if (dir.y > 0.015) {
            vec2 cloudUv = dir.xz / (dir.y + 0.15) * 1.15 + vec2(uTime * 0.016, uTime * 0.006);
            float cloudA = fbm(cloudUv);
            float cloudB = fbm(cloudUv * 2.15 - vec2(uTime * 0.01, -uTime * 0.004));
            float cloud = cloudA * 0.72 + cloudB * 0.28;
            float lowThreshold = mix(0.54, 0.17, clamp(uCloudCover, 0.0, 1.0));
            float highThreshold = mix(0.84, 0.54, clamp(uCloudCover, 0.0, 1.0));
            float cloudMask = smoothstep(lowThreshold, highThreshold, cloud) * smoothstep(0.015, 0.18, dir.y);
            float cloudEdge = smoothstep(lowThreshold, lowThreshold + 0.14, cloud) * (1.0 - smoothstep(lowThreshold + 0.14, highThreshold, cloud));

            vec3 brightCloud = mix(uHorizonColor * 1.22, haloCol * 0.92 + vec3(0.34), 0.35 + 0.65 * uSunStrength);
            vec3 stormCloud = mix(vec3(0.16, 0.21, 0.24), vec3(0.30, 0.36, 0.40), 0.4 + 0.6 * uSunStrength);
            vec3 cloudCol = mix(brightCloud, stormCloud, clamp(uRainDim * 0.85 + (uCloudCover - 0.5) * 0.5, 0.0, 1.0));
            // Sunlit silver-lining rim scattering on cloud edges facing sun
            cloudCol += haloCol * pow(max(sunDot, 1e-4), 5.0) * (0.28 + cloudEdge * 0.55) * uSunStrength * (1.0 - uRainDim * 0.65);

            float cloudAlpha = mix(0.28 + 0.24 * uSunStrength, 0.93, clamp((uCloudCover - 0.18) * 1.15, 0.0, 1.0));
            col = mix(col, cloudCol, cloudMask * cloudAlpha);
          }

          float clearSky = 1.0 - clamp(uCloudCover * 1.1, 0.0, 1.0);
          if (uStarStrength > 0.02 && clearSky > 0.05 && dir.y > 0.04) {
            float elevFade = smoothstep(0.04, 0.34, dir.y);
            // Soft lunar atmospheric Mie halo around nighttime moon position
            float moonDot = max(dot(dir, sunDir), 0.0);
            col += vec3(0.45, 0.62, 0.85) * (pow(moonDot, 14.0) * 0.16 + pow(moonDot, 90.0) * 0.32) * uStarStrength * clearSky;

            // Subtle diagonal Milky Way galactic dust band across the night dome
            float galPlane = abs(dot(dir, normalize(vec3(0.42, 0.52, -0.74))));
            float bandMask = exp(-galPlane * galPlane * 16.0) * elevFade;
            float mwDust = fbm(dir.xz * 4.5 + dir.y * 3.0);
            float mwFine = fbm(dir.xz * 11.0 - dir.y * 4.5);
            col += vec3(0.11, 0.15, 0.24) * bandMask * smoothstep(0.28, 0.82, mwDust) * (0.65 + 0.55 * mwFine) * uStarStrength * clearSky;

            // Two-tier multi-spectral twinkling starfield (bright warm/blue stars + crisp faint stars)
            float s1 = hash(floor(dir * 215.0));
            if (s1 > 0.9938) {
              float twinkle = 0.62 + 0.38 * sin(uTime * 1.9 + s1 * 55.0);
              vec3 starTint = mix(vec3(1.0, 0.88, 0.72), vec3(0.72, 0.88, 1.0), fract(s1 * 73.1));
              col += starTint * uStarStrength * clearSky * twinkle * elevFade * 1.15;
            }
            float s2 = hash(floor(dir * 380.0));
            if (s2 > 0.9962) {
              float tw2 = 0.70 + 0.30 * sin(uTime * 2.6 + s2 * 80.0);
              col += vec3(0.74, 0.84, 0.96) * uStarStrength * clearSky * tw2 * elevFade * 0.55;
            }
          }

          gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(skyDome);

    // 3D Valley Rainfall Streaks (toggled dynamically by live weather precipitation)
    const rainCount = 320;
    this.rainPositions = new Float32Array(rainCount * 6);
    this.rainSeeds = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.sin(i * 12.9898) * 0.5 + ((i * 37) % 100) / 100 - 0.5) * 20;
      const ry = (((i * 53) % 100) / 100) * 10.0 - 0.5;
      const rz = (Math.cos(i * 78.233) * 0.5 + ((i * 71) % 100) / 100 - 0.5) * 20;
      this.rainSeeds[i * 4] = rx;
      this.rainSeeds[i * 4 + 1] = ry;
      this.rainSeeds[i * 4 + 2] = rz;
      this.rainSeeds[i * 4 + 3] = 0.78 + ((i * 17) % 10) * 0.04;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.05;
      this.rainPositions[i * 6 + 4] = ry - 0.34;
      this.rainPositions[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
    this.disposables.push(skyGeo, this.skyMat, rainGeo, rainMat);

    // Distant low-poly agricultural valley horizon ridge
    const ridgeGeo = new THREE.CylinderGeometry(36, 40, 3.6, 72, 2, true);
    const ridgePos = ridgeGeo.attributes.position;
    for (let i = 0; i < ridgePos.count; i++) {
      const y = ridgePos.getY(i);
      if (y > 0) {
        const x = ridgePos.getX(i);
        const z = ridgePos.getZ(i);
        const ang = Math.atan2(z, x);
        const hMod = Math.sin(ang * 5) * 1.15 + Math.cos(ang * 11 + 0.7) * 0.65 + Math.sin(ang * 19) * 0.28;
        ridgePos.setY(i, y + hMod);
      }
    }
    ridgeGeo.computeVertexNormals();
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x16241d,
      roughness: 0.95,
      metalness: 0.02,
      side: THREE.BackSide,
    });
    const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridgeMesh.position.y = -0.35;
    this.scene.add(ridgeMesh);

    this.celestialRig = buildCelestialSunArc3D({
      anisotropy: this.maxAniso,
      disposables: this.disposables,
    });
    this.scene.add(this.celestialRig.group);

    // Volumetric solar light shafts streaming down into polyhouse bays
    this.sunBeamMat = new THREE.MeshBasicMaterial({
      color: 0xffe8b6,
      transparent: true,
      opacity: 0.055,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.ConeGeometry(1.15, 4.4, 16, 1, true);
    [-1.65, 1.65].forEach((bx) => {
      const beam = new THREE.Mesh(beamGeo, this.sunBeamMat);
      beam.position.set(bx, 1.45, 0);
      this.sunBeamsGroup.add(beam);
    });
    this.scene.add(this.sunBeamsGroup);

    this.disposables.push(
      skyGeo,
      this.skyMat,
      ridgeGeo,
      ridgeMat,
      beamGeo,
      this.sunBeamMat,
    );
  }

  private buildFloor(anisotropy: number) {
    const landscape = buildFarmLandscape(anisotropy, SLAB_W, SLAB_D, this.disposables);
    this.grassWindUniform = landscape.windUniform;
    this.soilGroundMatRef = landscape.soilGroundMat;
    this.rootGroup.add(landscape.group);

    // Exterior drainage gravel yard pad immediately around the polyhouse
    const gravelGeo = new THREE.PlaneGeometry(POLY_W * 2 + 1.6, POLY_D * 2 + 1.6);
    const gravelMat = new THREE.MeshStandardMaterial({
      color: 0x1b241e,
      roughness: 0.95,
      metalness: 0.04,
    });
    this.gravelMatRef = gravelMat;
    const gravelPad = new THREE.Mesh(gravelGeo, gravelMat);
    gravelPad.rotation.x = -Math.PI / 2;
    gravelPad.position.y = -0.012;
    gravelPad.receiveShadow = true;
    this.rootGroup.add(gravelPad);

    // Crushed stone perimeter drainage swale strips beneath both polyhouse rainwater gutters
    const swaleGeo = new THREE.BoxGeometry(0.32, 0.018, POLY_D * 2 + 0.36);
    const swaleMat = new THREE.MeshStandardMaterial({
      color: 0x2f3832,
      roughness: 0.96,
      metalness: 0.06,
    });
    this.swaleMatRef = swaleMat;
    [-POLY_W - 0.17, POLY_W + 0.17].forEach((sx) => {
      const swale = new THREE.Mesh(swaleGeo, swaleMat);
      swale.position.set(sx, -0.004, 0);
      swale.receiveShadow = true;
      this.rootGroup.add(swale);
    });

    // Soft ambient contact shadow anchoring the exterior meteorological mast base
    const mastShadowTex = createContactShadowTexture(anisotropy, this.disposables);
    const mastShadowGeo = new THREE.PlaneGeometry(0.42, 0.42);
    const mastShadowMat = new THREE.MeshBasicMaterial({
      map: mastShadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const mastShadow = new THREE.Mesh(mastShadowGeo, mastShadowMat);
    mastShadow.rotation.x = -Math.PI / 2;
    mastShadow.position.set(POLY_W + 0.56, 0.003, POLY_D - 0.12);
    this.rootGroup.add(mastShadow);

    this.disposables.push(gravelGeo, gravelMat, swaleGeo, swaleMat, mastShadowGeo, mastShadowMat);
  }

  private getSoilTextures(soilType: SoilTypeId): SoilTextureSet {
    let cached = this.soilTextureCache[soilType];
    if (!cached) {
      cached = createSoilTexturesForType(soilType, this.maxAniso);
      this.soilTextureCache[soilType] = cached;
      this.disposables.push(...cached.disposables);
    }
    return cached;
  }

  private buildSoilCutaway(anisotropy: number) {
    const w = SLAB_W;
    const d = SLAB_D;

    const texSet = this.getSoilTextures(this.simState.soilType);
    this.activeSoilTextureType = this.simState.soilType;

    this.topsoilMat = new THREE.MeshStandardMaterial({
      map: texSet.topsoilMap,
      normalMap: texSet.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: texSet.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    });
    this.loamMat = new THREE.MeshStandardMaterial({
      map: texSet.loamMap,
      normalMap: texSet.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: texSet.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    });
    this.subsoilMat = new THREE.MeshStandardMaterial({
      map: texSet.subsoilMap,
      normalMap: texSet.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: texSet.roughnessMap,
      roughness: 1.0,
      metalness: 0.03,
    });
    this.topsoilShaderUniforms = attachSoilHeatmapShader(this.topsoilMat, 'topsoil');
    this.loamShaderUniforms = attachSoilHeatmapShader(this.loamMat, 'loam');
    this.subsoilShaderUniforms = attachSoilHeatmapShader(this.subsoilMat, 'subsoil');
    this.bedrockMat = new THREE.MeshStandardMaterial({
      map: texSet.bedrockMap,
      normalMap: texSet.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: texSet.roughnessMap,
      roughness: 1.0,
      metalness: 0.05,
    });
    this.organicCapMat = new THREE.MeshStandardMaterial({
      map: texSet.organicCapMap,
      normalMap: texSet.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: texSet.roughnessMap,
      roughness: 0.96,
      metalness: 0.01,
    });
    this.soilTopCapMat = new THREE.MeshStandardMaterial({
      color: 0x26211c,
      roughness: 0.92,
      metalness: 0.02,
    });

    // Interlocking 5-horizon pedological stratigraphy (O -> Ap -> B1 -> B2 -> C/R) with coherent wavy seams
    const organicCapGeo = buildWavyHorizonGeometry(w, d, 0.0, 0.14, 0.0, 0.4);
    const topsoilGeo = buildWavyHorizonGeometry(w, d, 0.0, 0.11, 0.0, 1.2);
    const loamGeo = buildWavyHorizonGeometry(w, d, 0.085, 0.085, 1.2, 2.7);
    const subsoilGeo = buildWavyHorizonGeometry(w, d, 0.075, 0.065, 2.7, 4.1);
    const bedrockGeo = buildWavyHorizonGeometry(w + 0.06, d + 0.06, 0.14, 0.0, 4.1, 0.0);

    this.organicCapMesh = new THREE.Mesh(organicCapGeo, this.organicCapMat);
    this.subsoilMesh = new THREE.Mesh(subsoilGeo, this.subsoilMat);
    this.loamMesh = new THREE.Mesh(loamGeo, this.loamMat);
    this.topsoilMesh = new THREE.Mesh(topsoilGeo, this.topsoilMat);
    this.bedrockMesh = new THREE.Mesh(bedrockGeo, this.bedrockMat);

    // Clickable scientific horizons mapped to depth probes S-01 / S-02 / S-03
    this.organicCapMesh.userData.horizonSensorId = 'S-01';
    this.topsoilMesh.userData.horizonSensorId = 'S-01';
    this.loamMesh.userData.horizonSensorId = 'S-02';
    this.subsoilMesh.userData.horizonSensorId = 'S-03';

    this.organicCapMesh.receiveShadow = true;
    this.subsoilMesh.receiveShadow = true;
    this.loamMesh.receiveShadow = true;
    this.topsoilMesh.receiveShadow = true;
    this.bedrockMesh.receiveShadow = true;
    this.organicCapMesh.renderOrder = 3;
    this.topsoilMesh.renderOrder = 3;
    this.loamMesh.renderOrder = 3;
    this.subsoilMesh.renderOrder = 3;

    const capGeo = new THREE.PlaneGeometry(w, d);
    this.soilTopCap = new THREE.Mesh(capGeo, this.soilTopCapMat);
    this.soilTopCap.rotation.x = -Math.PI / 2;
    this.soilTopCap.position.y = 0.002;
    this.soilTopCap.receiveShadow = true;

    const frameGeo = new THREE.BoxGeometry(w + 0.014, 1, d + 0.014);
    const edgesGeo = new THREE.EdgesGeometry(frameGeo);
    this.soilEdgeMat = new THREE.LineBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.55,
    });
    this.soilEdgeLines = new THREE.LineSegments(edgesGeo, this.soilEdgeMat);

    // Undulating horizon boundary seam rings hugging the wavy geological strata
    const seamTopGeo = buildWavySeamGeometry(w, d, 0.018, 1.2);
    const seamMidGeo = buildWavySeamGeometry(w, d, 0.018, 2.7);
    const seamBotGeo = buildWavySeamGeometry(w, d, 0.014, 4.1);
    this.seamTopMat = new THREE.LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.72 });
    this.seamMidMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
    this.seamBotMat = new THREE.LineBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.65 });
    this.horizonSeamTop = new THREE.LineLoop(seamTopGeo, this.seamTopMat);
    this.horizonSeamMid = new THREE.LineLoop(seamMidGeo, this.seamMidMat);
    this.horizonSeamBot = new THREE.LineLoop(seamBotGeo, this.seamBotMat);

    // Animated GLSL perched water table / phreatic surface rising inside B2 Subsoil
    const waterTableGeo = new THREE.PlaneGeometry(w - 0.04, d - 0.04, 24, 20);
    this.waterTableMat = createWaterTableShaderMaterial();
    this.waterTableMesh = new THREE.Mesh(waterTableGeo, this.waterTableMat);
    this.waterTableMesh.rotation.x = -Math.PI / 2;
    this.waterTableMesh.renderOrder = 2;
    this.waterTableMesh.visible = false;

    // Perforated subsurface French drain tile pipes (translucent shell revealing moving drainage water)
    const drainPipeGeo = new THREE.CylinderGeometry(0.055, 0.055, d + 0.14, 16, 1, true);
    const drainPipeMat = new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      roughness: 0.22,
      metalness: 0.15,
      clearcoat: 0.7,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const drainWaterGeo = new THREE.CylinderGeometry(0.036, 0.036, d + 0.12, 12);
    this.drainFlowTex = createPipeFlowTexture(this.maxAniso, true);
    this.drainFlowTex.repeat.set(1, 5);
    this.drainWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      map: this.drainFlowTex,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      transparent: true,
      opacity: 0.78,
    });
    const drainPulseGeo = new THREE.SphereGeometry(0.022, 8, 6);
    const drainPulseMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.85,
    });
    const drainCollarGeo = new THREE.TorusGeometry(0.06, 0.012, 8, 16);
    [-1.65, 1.65].forEach((dx, dIdx) => {
      const pipe = new THREE.Mesh(drainPipeGeo, drainPipeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(dx, 0, 0);
      pipe.renderOrder = 3;
      const water = new THREE.Mesh(drainWaterGeo, this.drainWaterMat);
      water.rotation.x = Math.PI / 2;
      water.position.set(dx, -0.012, 0);
      water.renderOrder = 2;
      const collarF = new THREE.Mesh(drainCollarGeo, drainPipeMat);
      collarF.position.set(dx, 0, d / 2 + 0.06);
      this.drainPipesGroup.add(pipe, water, collarF);

      for (let p = 0; p < 4; p++) {
        const pulse = new THREE.Mesh(drainPulseGeo, drainPulseMat);
        pulse.scale.set(0.8, 0.8, 2.0);
        pulse.position.set(dx, -0.012, -d * 0.45 + p * (d * 0.3));
        pulse.renderOrder = 3;
        this.drainPipesGroup.add(pulse);
        this.drainPulses.push({
          mesh: pulse,
          dx,
          phase: (dIdx * 0.33 + p * 0.25) % 1,
        });
      }
    });
    this.disposables.push(this.drainFlowTex, drainPulseGeo, drainPulseMat);

    // 3D mineral pebbles, gravel clasts, macropore burrows, humus litter & surface salt efflorescence rings
    const clasts = buildSoilClastsInstancedMesh(w, d);
    this.soilClastsMesh = clasts.mesh;
    this.soilClastsBase = clasts.baseCoords;
    this.soilEcologyRig = buildSoilEcologyRig(w, d, BED_XS, PLANT_ZS);

    // Calibrated Depth Scale Plate + 3D Scientific Horizon Plaques (front-left cutaway edge)
    const rulerGeo = new THREE.PlaneGeometry(0.24, 1.0);
    const rulerMat = new THREE.MeshBasicMaterial({
      map: texSet.rulerLabelMap,
      side: THREE.DoubleSide,
    });
    this.rulerPlate = new THREE.Mesh(rulerGeo, rulerMat);
    this.rulerPlate.position.set(-w / 2 - 0.15, -0.5, d / 2 + 0.01);

    const plaqueGeo = new THREE.PlaneGeometry(0.56, 0.155);
    const makePlaque = (map: THREE.CanvasTexture) => {
      const mat = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
      this.disposables.push(mat);
      return new THREE.Mesh(plaqueGeo, mat);
    };
    this.plaqueTop = makePlaque(texSet.horizonPlaqueMaps.topsoil);
    this.plaqueLoam = makePlaque(texSet.horizonPlaqueMaps.loam);
    this.plaqueSub = makePlaque(texSet.horizonPlaqueMaps.subsoil);
    this.plaqueBedrock = makePlaque(texSet.horizonPlaqueMaps.bedrock);

    [this.plaqueTop, this.plaqueLoam, this.plaqueSub, this.plaqueBedrock].forEach((plaque) => {
      plaque.position.set(-w / 2 + 0.34, -0.1, d / 2 + 0.015);
      plaque.renderOrder = 5;
      this.depthMarkersGroup.add(plaque);
    });
    this.depthMarkersGroup.add(this.rulerPlate);

    this.soilGroup.add(
      this.bedrockMesh,
      this.subsoilMesh,
      this.loamMesh,
      this.topsoilMesh,
      this.organicCapMesh,
      this.soilTopCap,
      this.soilEdgeLines,
      this.horizonSeamTop,
      this.horizonSeamMid,
      this.horizonSeamBot,
      this.waterTableMesh,
      this.drainPipesGroup,
      this.soilClastsMesh,
      this.soilEcologyRig.group,
      this.depthMarkersGroup,
    );

    this.rootGroup.add(this.soilGroup);
    this.fluxRig = buildFluxArrowsRig(BED_XS, SLAB_W, SLAB_D, this.disposables);
    this.rootGroup.add(this.fluxRig.root);
    void anisotropy;
    this.disposables.push(
      waterTableGeo,
      this.waterTableMat,
      this.seamTopMat,
      this.seamMidMat,
      this.seamBotMat,
      this.organicCapMat,
      this.topsoilMat,
      this.loamMat,
      this.subsoilMat,
      this.bedrockMat,
      this.soilTopCapMat,
      organicCapGeo,
      topsoilGeo,
      loamGeo,
      subsoilGeo,
      bedrockGeo,
      capGeo,
      frameGeo,
      edgesGeo,
      this.soilEdgeMat,
      seamTopGeo,
      seamMidGeo,
      seamBotGeo,
      drainPipeGeo,
      drainPipeMat,
      drainWaterGeo,
      this.drainWaterMat,
      drainCollarGeo,
      clasts.geometry,
      clasts.material,
      ...this.soilEcologyRig.disposables,
      rulerGeo,
      rulerMat,
      plaqueGeo,
    );
  }

  private buildMoisturePlumes() {
    // 3-shell concentric volumetric iso-moisture ellipsoids beneath every active emitter
    this.plumeOuterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.24,
      transparent: true,
      opacity: 0.14,
      roughness: 0.34,
      metalness: 0.0,
      depthWrite: false,
    });
    // Mid capillary fringe wetting bulb
    this.plumeMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d9488,
      emissive: 0x115e59,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.3,
      roughness: 0.25,
      metalness: 0.0,
      depthWrite: false,
    });
    // Inner high-saturation drip core directly beneath emitter
    this.plumeCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0x5eead4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.48,
      roughness: 0.14,
      metalness: 0.0,
      depthWrite: false,
    });

    const outerGeo = new THREE.SphereGeometry(0.36, 18, 14);
    const plumeGeo = new THREE.SphereGeometry(0.25, 18, 14);
    const coreGeo = new THREE.SphereGeometry(0.135, 14, 12);
    BED_XS.forEach((bx) => {
      PLANT_ZS.forEach((pz) => {
        const outer = new THREE.Mesh(outerGeo, this.plumeOuterMat);
        outer.position.set(bx, -0.2, pz);
        outer.scale.set(1.05, 0.76, 1.05);
        outer.renderOrder = 2;
        this.moistureOuterPlumes.push(outer);
        this.moisturePlumesGroup.add(outer);

        const plume = new THREE.Mesh(plumeGeo, this.plumeMat);
        plume.position.set(bx, -0.16, pz);
        plume.scale.set(1.0, 0.72, 1.0);
        plume.renderOrder = 2;
        this.moisturePlumes.push(plume);
        this.moisturePlumesGroup.add(plume);

        const core = new THREE.Mesh(coreGeo, this.plumeCoreMat);
        core.position.set(bx, -0.11, pz);
        core.scale.set(0.9, 0.78, 0.9);
        core.renderOrder = 2;
        this.moistureCorePlumes.push(core);
        this.moisturePlumesGroup.add(core);
      });
    });

    this.rootGroup.add(this.moisturePlumesGroup);
    this.disposables.push(outerGeo, plumeGeo, coreGeo, this.plumeOuterMat, this.plumeMat, this.plumeCoreMat);

    // Animated subsurface capillary infiltration particles descending through topsoil & root zone
    this.infiltrationMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.78,
    });
    const infGeo = new THREE.SphereGeometry(0.015, 7, 7);
    BED_XS.forEach((bx, bIdx) => {
      PLANT_ZS.forEach((pz, idx) => {
        const drop = new THREE.Mesh(infGeo, this.infiltrationMat);
        drop.position.set(bx, -0.06, pz);
        this.infiltrationGroup.add(drop);
        this.infiltrationDrops.push({
          mesh: drop,
          phaseOffset: (idx * 0.19 + bIdx * 0.27) % 1,
          bx,
          pz,
        });
      });
    });
    this.rootGroup.add(this.infiltrationGroup);
    this.disposables.push(this.infiltrationMat, infGeo);

    // Subsurface deep percolation / nitrate leaching drops below soil horizon into French drain
    this.leachingMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.78,
    });
    const leachGeo = new THREE.SphereGeometry(0.02, 8, 8);
    BED_XS.forEach((bx, bIdx) => {
      PLANT_ZS.forEach((pz, idx) => {
        const drop = new THREE.Mesh(leachGeo, this.leachingMat);
        drop.position.set(bx, -0.65, pz);
        this.leachingGroup.add(drop);
        this.leachingDrops.push({
          mesh: drop,
          phaseOffset: (idx * 0.23 + bIdx * 0.31) % 1,
          bx,
          pz,
        });
      });
    });
    this.leachingGroup.visible = false;
    this.rootGroup.add(this.leachingGroup);
    this.disposables.push(this.leachingMat, leachGeo);
  }

  private buildBedPresetsAndDrip(anisotropy: number) {
    const bedPbr = createRaisedBedSoilMaps(anisotropy, this.disposables);
    const mulchPbr = createSilverMulchMaps(anisotropy, this.disposables);
    const shadowTex = createContactShadowTexture(anisotropy, this.disposables);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const bedShadowGeo = new THREE.PlaneGeometry(1.08, 7.45);

    // 1. Standard Raised Beds (Unit 03 — 7.12m commercial cocopeat-enriched greenhouse beds)
    const shape = new THREE.Shape();
    shape.moveTo(-0.36, 0);
    shape.lineTo(0.36, 0);
    shape.lineTo(0.28, 0.075);
    shape.lineTo(-0.28, 0.075);
    shape.closePath();

    const bedGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 7.12,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    bedGeo.center();

    this.bedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bedPbr.map,
      normalMap: bedPbr.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: bedPbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    });
    this.bedWetUniforms = attachBedWetRingShader(this.bedMat);
    this.bedTrimMat = new THREE.LineBasicMaterial({
      color: 0x4b5563,
      transparent: true,
      opacity: 0.42,
    });
    const trimGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.36, 0.012, -3.58),
      new THREE.Vector3(0.36, 0.012, -3.58),
      new THREE.Vector3(0.36, 0.012, 3.58),
      new THREE.Vector3(-0.36, 0.012, 3.58),
    ]);

    // 2. Hydroponic NFT Trough Geometry (Unit 04 — 6 gullies + sump reservoir)
    const nftChannelGeo = new THREE.BoxGeometry(0.36, 0.095, 7.18);
    const nftChannelMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.12,
    });
    const nftWaterGeo = new THREE.BoxGeometry(0.28, 0.025, 7.1);
    this.nftWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0x5eead4,
      emissive: 0x0d9488,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      transparent: true,
      opacity: 0.78,
    });
    const nftStandGeo = new THREE.BoxGeometry(0.05, 0.16, 0.05);
    const nftStandMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.38,
      metalness: 0.78,
    });
    const nftBenchGeo = new THREE.BoxGeometry(SLAB_W - 0.2, 0.04, SLAB_D - 0.12);
    const nftBenchMat = new THREE.MeshStandardMaterial({
      color: 0x262e29,
      roughness: 0.52,
      metalness: 0.58,
    });
    const nftBench = new THREE.Mesh(nftBenchGeo, nftBenchMat);
    nftBench.position.set(0, -0.02, 0);
    nftBench.receiveShadow = true;
    this.nftChannelsGroup.add(nftBench);

    // 3. Silver-Black Mulched Furrow Beds (Unit 05)
    const furrowShape = new THREE.Shape();
    furrowShape.moveTo(-0.43, 0);
    furrowShape.lineTo(0.43, 0);
    furrowShape.lineTo(0.31, 0.115);
    furrowShape.lineTo(-0.31, 0.115);
    furrowShape.closePath();
    const furrowGeo = new THREE.ExtrudeGeometry(furrowShape, {
      depth: 7.16,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    furrowGeo.center();
    const furrowMulchMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mulchPbr.map,
      normalMap: mulchPbr.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: mulchPbr.roughnessMap,
      roughness: 0.88,
      metalness: 0.62,
    });

    // Molded black LDPE planting collars around each crop crown
    const plantCollarGeo = new THREE.CylinderGeometry(0.056, 0.068, 0.018, 14, 1, true);
    const plantCollarMat = new THREE.MeshStandardMaterial({
      color: 0x161918,
      roughness: 0.58,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });

    // Shared Commercial Drip Irrigation Components (clear acrylic tubing revealing moving water cores)
    const pipeMat = new THREE.MeshPhysicalMaterial({
      color: 0xdffaf6,
      roughness: 0.12,
      metalness: 0.05,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.dripFlowTex = createPipeFlowTexture(this.maxAniso, true);
    this.dripFlowTex.repeat.set(1, 7);
    this.dripFlowMat = new THREE.MeshPhysicalMaterial({
      color: 0x5eead4,
      map: this.dripFlowTex,
      emissive: 0x0d9488,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      transparent: true,
      opacity: 0.88,
    });
    this.manifoldFlowTex = createPipeFlowTexture(this.maxAniso, true);
    this.manifoldFlowTex.repeat.set(1, 8);
    this.manifoldFlowMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      map: this.manifoldFlowTex,
      emissive: 0x0284c7,
      emissiveIntensity: 0.42,
      roughness: 0.14,
      transparent: true,
      opacity: 0.88,
    });
    const pulseBeadGeo = new THREE.SphereGeometry(0.0125, 8, 6);
    const pulseBeadMat = new THREE.MeshBasicMaterial({
      color: 0xccfbf1,
      transparent: true,
      opacity: 0.92,
    });
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0x181c1a,
      roughness: 0.48,
      metalness: 0.25,
    });
    const dropMat = new THREE.MeshPhysicalMaterial({
      color: 0x99f6e4,
      emissive: 0x0f766e,
      emissiveIntensity: 0.25,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
    });
    const rippleBaseMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const pipeGeo = new THREE.CylinderGeometry(0.0175, 0.0175, 7.22, 12);
    const pipeWaterGeo = new THREE.CylinderGeometry(0.0115, 0.0115, 7.18, 10);
    const collarGeo = new THREE.CylinderGeometry(0.023, 0.023, 0.036, 12);
    const stakeGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8);
    const dropGeo = new THREE.SphereGeometry(0.018, 10, 10);
    const rippleGeo = new THREE.RingGeometry(0.024, 0.038, 18);

    BED_XS.forEach((bx, bIdx) => {
      // Soft ambient contact shadow anchoring each bed above the woven weed-mat
      const bedShadow = new THREE.Mesh(bedShadowGeo, contactShadowMat);
      bedShadow.rotation.x = -Math.PI / 2;
      bedShadow.position.set(bx, 0.005, 0);
      this.raisedBedsGroup.add(bedShadow);

      // Polyhouse Raised Bed
      const bed = new THREE.Mesh(bedGeo, this.bedMat);
      bed.position.set(bx, 0.045, 0);
      bed.castShadow = true;
      bed.receiveShadow = true;
      this.raisedBedsGroup.add(bed);

      const trim = new THREE.LineLoop(trimGeo, this.bedTrimMat);
      trim.position.set(bx, 0, 0);
      this.raisedBedsGroup.add(trim);

      // NFT Channel & Nutrient Flow
      const trough = new THREE.Mesh(nftChannelGeo, nftChannelMat);
      trough.position.set(bx, 0.11, 0);
      trough.castShadow = true;
      trough.receiveShadow = true;
      this.nftChannelsGroup.add(trough);

      const water = new THREE.Mesh(nftWaterGeo, this.nftWaterMat);
      water.position.set(bx, 0.152, 0);
      this.nftChannelsGroup.add(water);

      [-2.9, 0, 2.9].forEach((sz) => {
        const leg = new THREE.Mesh(nftStandGeo, nftStandMat);
        leg.position.set(bx, 0.04, sz);
        this.nftChannelsGroup.add(leg);
      });

      // Silver-Black Mulched Furrow Bed
      const furrow = new THREE.Mesh(furrowGeo, furrowMulchMat);
      furrow.position.set(bx, 0.058, 0);
      furrow.castShadow = true;
      furrow.receiveShadow = true;
      this.furrowBedsGroup.add(furrow);

      // Transparent Lateral Drip Line + Moving Inner Water Core & Pulses
      const pipeWater = new THREE.Mesh(pipeWaterGeo, this.dripFlowMat);
      pipeWater.rotation.x = Math.PI / 2;
      pipeWater.position.set(bx, 0.17, 0);
      pipeWater.renderOrder = 3;
      this.dripPipesGroup.add(pipeWater);

      const pipe = new THREE.Mesh(pipeGeo, pipeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(bx, 0.17, 0);
      pipe.renderOrder = 4;
      this.dripPipesGroup.add(pipe);

      for (let pb = 0; pb < 6; pb++) {
        const bead = new THREE.Mesh(pulseBeadGeo, pulseBeadMat);
        bead.scale.set(0.75, 0.75, 2.8);
        bead.position.set(bx, 0.17, -3.4 + pb * 1.25);
        bead.renderOrder = 3;
        this.dripPipesGroup.add(bead);
        this.pipeFlowPulses.push({
          mesh: bead,
          bx,
          phase: (bIdx * 0.17 + pb * 0.16) % 1,
        });
      }

      [-3.56, 3.56].forEach((sz) => {
        const stake = new THREE.Mesh(stakeGeo, collarMat);
        stake.position.set(bx, 0.09, sz);
        this.dripPipesGroup.add(stake);
      });

      // Emitters & independent falling droplets + plant collars
      PLANT_ZS.forEach((pz, idx) => {
        const raisedCollar = new THREE.Mesh(plantCollarGeo, plantCollarMat);
        raisedCollar.position.set(bx, 0.088, pz);
        this.raisedBedsGroup.add(raisedCollar);

        const furrowCollar = new THREE.Mesh(plantCollarGeo, plantCollarMat);
        furrowCollar.position.set(bx, 0.118, pz);
        this.furrowBedsGroup.add(furrowCollar);

        const collar = new THREE.Mesh(collarGeo, collarMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.set(bx, 0.17, pz);
        this.dripPipesGroup.add(collar);

        const droplet = new THREE.Mesh(dropGeo, dropMat);
        droplet.position.set(bx, 0.15, pz);
        this.dripPipesGroup.add(droplet);

        const rippleMat = rippleBaseMat.clone();
        const ripple = new THREE.Mesh(rippleGeo, rippleMat);
        ripple.rotation.x = -Math.PI / 2;
        ripple.position.set(bx, 0.088, pz);
        this.dripPipesGroup.add(ripple);
        this.disposables.push(rippleMat);

        this.droplets.push({
          mesh: droplet,
          ripple,
          rippleMat,
          bx,
          pz,
          phaseOffset: (idx * 0.21 + bIdx * 0.19) % 1,
        });
      });
    });

    const manifoldGeo = new THREE.CylinderGeometry(0.028, 0.028, 8.4, 14);
    const manifoldWaterGeo = new THREE.CylinderGeometry(0.019, 0.019, 8.34, 12);
    const manifoldWater = new THREE.Mesh(manifoldWaterGeo, this.manifoldFlowMat);
    manifoldWater.rotation.z = Math.PI / 2;
    manifoldWater.position.set(0, 0.17, -3.68);
    manifoldWater.renderOrder = 3;
    const manifold = new THREE.Mesh(manifoldGeo, pipeMat);
    manifold.rotation.z = Math.PI / 2;
    manifold.position.set(0, 0.17, -3.68);
    manifold.renderOrder = 4;
    this.dripPipesGroup.add(manifoldWater, manifold);

    for (let mp = 0; mp < 8; mp++) {
      const mBead = new THREE.Mesh(pulseBeadGeo, pulseBeadMat);
      mBead.scale.set(3.2, 0.85, 0.85);
      mBead.position.set(-4.0 + mp * 1.1, 0.17, -3.68);
      mBead.renderOrder = 3;
      this.dripPipesGroup.add(mBead);
      this.manifoldPulses.push({
        mesh: mBead,
        dir: 1,
        phase: (mp / 8) % 1,
      });
    }
    this.disposables.push(
      contactShadowMat,
      bedShadowGeo,
      plantCollarGeo,
      plantCollarMat,
      this.dripFlowTex,
      this.dripFlowMat,
      this.manifoldFlowTex,
      this.manifoldFlowMat,
      pipeWaterGeo,
      manifoldWaterGeo,
      pulseBeadGeo,
      pulseBeadMat,
    );

    // NFT Closed-Loop Nutrient Sump Reservoir (transparent acrylic shell showing live water & return flow)
    const sumpZ = 3.92;
    const sumpBodyGeo = new THREE.BoxGeometry(1.12, 0.24, 0.42);
    const sumpBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xdffaf6,
      roughness: 0.12,
      metalness: 0.06,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const sumpBody = new THREE.Mesh(sumpBodyGeo, sumpBodyMat);
    sumpBody.position.set(0, 0.12, sumpZ);
    sumpBody.renderOrder = 4;

    const sumpWaterGeo = new THREE.BoxGeometry(1.06, 0.19, 0.36);
    this.sumpWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0x2dd4bf,
      emissive: 0x0f766e,
      emissiveIntensity: 0.32,
      roughness: 0.1,
      transparent: true,
      opacity: 0.72,
    });
    this.sumpWaterMesh = new THREE.Mesh(sumpWaterGeo, this.sumpWaterMat);
    this.sumpWaterMesh.position.set(0, 0.1, sumpZ);
    this.sumpWaterMesh.renderOrder = 2;

    const sumpLidGeo = new THREE.BoxGeometry(1.16, 0.028, 0.46);
    const sumpLidMat = new THREE.MeshPhysicalMaterial({
      color: 0x334155,
      roughness: 0.34,
      metalness: 0.55,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const sumpLid = new THREE.Mesh(sumpLidGeo, sumpLidMat);
    sumpLid.position.set(0, 0.25, sumpZ);
    sumpLid.renderOrder = 5;

    const sumpWindowGeo = new THREE.BoxGeometry(0.74, 0.015, 0.34);
    const sumpWindow = new THREE.Mesh(sumpWindowGeo, this.nftWaterMat);
    sumpWindow.position.set(0, 0.195, sumpZ);

    const sumpHeaderGeo = new THREE.CylinderGeometry(0.028, 0.028, 8.3, 12);
    const sumpHeaderWaterGeo = new THREE.CylinderGeometry(0.018, 0.018, 8.24, 10);
    this.sumpHeaderFlowMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      map: this.manifoldFlowTex,
      emissive: 0x0369a1,
      emissiveIntensity: 0.38,
      roughness: 0.14,
      transparent: true,
      opacity: 0.85,
    });
    const sumpHeaderWater = new THREE.Mesh(sumpHeaderWaterGeo, this.sumpHeaderFlowMat);
    sumpHeaderWater.rotation.z = Math.PI / 2;
    sumpHeaderWater.position.set(0, 0.075, sumpZ - 0.24);
    sumpHeaderWater.renderOrder = 3;
    const sumpHeader = new THREE.Mesh(sumpHeaderGeo, pipeMat);
    sumpHeader.rotation.z = Math.PI / 2;
    sumpHeader.position.set(0, 0.075, sumpZ - 0.24);
    sumpHeader.renderOrder = 4;

    const sumpDownspoutGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.24, 10);
    const sumpDownWaterGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.23, 8);
    const sumpDownWater = new THREE.Mesh(sumpDownWaterGeo, this.dripFlowMat);
    sumpDownWater.rotation.x = Math.PI / 2;
    sumpDownWater.position.set(0, 0.14, sumpZ - 0.16);
    sumpDownWater.renderOrder = 3;
    const sumpDownspout = new THREE.Mesh(sumpDownspoutGeo, pipeMat);
    sumpDownspout.rotation.x = Math.PI / 2;
    sumpDownspout.position.set(0, 0.14, sumpZ - 0.16);
    sumpDownspout.renderOrder = 4;

    const pumpHousingGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.18, 14);
    const pumpHousing = new THREE.Mesh(pumpHousingGeo, collarMat);
    pumpHousing.position.set(-0.42, 0.34, sumpZ);

    const sumpBubbleGeo = new THREE.SphereGeometry(0.011, 6, 6);
    const sumpBubbleMat = new THREE.MeshBasicMaterial({
      color: 0xccfbf1,
      transparent: true,
      opacity: 0.85,
    });
    for (let sb = 0; sb < 10; sb++) {
      const bm = new THREE.Mesh(sumpBubbleGeo, sumpBubbleMat);
      const bx = -0.44 + (sb / 9) * 0.88;
      const bz = sumpZ - 0.12 + ((sb * 37) % 10) * 0.024;
      bm.position.set(bx, 0.06, bz);
      bm.renderOrder = 3;
      this.nftChannelsGroup.add(bm);
      this.sumpBubbles.push({ mesh: bm, bx, bz, phase: (sb * 0.19) % 1 });
    }
    this.nftChannelsGroup.add(this.sumpWaterMesh, sumpHeaderWater, sumpDownWater);
    this.disposables.push(
      sumpWaterGeo,
      this.sumpWaterMat,
      sumpHeaderWaterGeo,
      this.sumpHeaderFlowMat,
      sumpDownWaterGeo,
      sumpBubbleGeo,
      sumpBubbleMat,
    );

    const nftBubbleGeo = new THREE.SphereGeometry(0.012, 6, 6);
    const nftBubbleMat = new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.78,
    });
    BED_XS.forEach((bx, bIdx) => {
      for (let nb = 0; nb < 5; nb++) {
        const bMesh = new THREE.Mesh(nftBubbleGeo, nftBubbleMat);
        bMesh.position.set(bx, 0.168, -3.1 + nb * 1.5);
        this.nftBubblesGroup.add(bMesh);
        this.nftBubbles.push({
          mesh: bMesh,
          bx,
          phase: (bIdx * 0.23 + nb * 0.2) % 1,
        });
      }
    });

    this.nftChannelsGroup.add(
      sumpBody,
      sumpLid,
      sumpWindow,
      sumpHeader,
      sumpDownspout,
      pumpHousing,
      this.nftBubblesGroup,
    );
    this.disposables.push(nftBubbleGeo, nftBubbleMat);

    this.rootGroup.add(
      this.raisedBedsGroup,
      this.nftChannelsGroup,
      this.furrowBedsGroup,
      this.dripPipesGroup,
    );
    this.disposables.push(
      bedGeo,
      this.bedMat,
      this.bedTrimMat,
      trimGeo,
      nftChannelGeo,
      nftChannelMat,
      nftWaterGeo,
      this.nftWaterMat,
      nftStandGeo,
      nftStandMat,
      nftBenchGeo,
      nftBenchMat,
      sumpBodyGeo,
      sumpBodyMat,
      sumpLidGeo,
      sumpLidMat,
      sumpWindowGeo,
      sumpHeaderGeo,
      sumpDownspoutGeo,
      pumpHousingGeo,
      furrowGeo,
      furrowMulchMat,
      pipeMat,
      collarMat,
      dropMat,
      rippleBaseMat,
      pipeGeo,
      collarGeo,
      stakeGeo,
      dropGeo,
      rippleGeo,
      manifoldGeo,
    );
  }

  private buildCropAssemblies(anisotropy: number) {
    const leafTex = createDetailedTomatoLeafTexture(anisotropy, this.disposables);
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x3a6f3f,
      roughness: 0.78,
      metalness: 0.02,
    });
    this.foliageMat = new THREE.MeshPhysicalMaterial({
      color: 0x2e854d,
      map: leafTex,
      roughness: 0.54,
      metalness: 0.02,
      sheen: 0.34,
      sheenRoughness: 0.56,
      sheenColor: new THREE.Color(0x98d48a),
      side: THREE.DoubleSide,
    });
    this.crownMat = new THREE.MeshPhysicalMaterial({
      color: 0x4ba86a,
      map: leafTex,
      roughness: 0.46,
      metalness: 0.02,
      sheen: 0.38,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color(0xb2e69c),
      side: THREE.DoubleSide,
    });
    this.lowerLeafMat = new THREE.MeshPhysicalMaterial({
      color: 0x6f7c3c,
      map: leafTex,
      roughness: 0.64,
      metalness: 0.02,
      sheen: 0.22,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xa6b368),
      side: THREE.DoubleSide,
    });
    this.foliageSssUniforms = attachFoliageSubsurfaceShader(this.foliageMat, 'main');
    this.crownSssUniforms = attachFoliageSubsurfaceShader(this.crownMat, 'crown');
    this.lowerLeafSssUniforms = attachFoliageSubsurfaceShader(this.lowerLeafMat, 'lower');
    const crownMat = this.crownMat;
    this.flowerMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x713f12,
      emissiveIntensity: 0.12,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const whiteFlowerMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x1e293b,
      emissiveIntensity: 0.08,
      roughness: 0.42,
      side: THREE.DoubleSide,
    });
    this.tomatoFruitMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    });
    this.tomatoBerUniforms = [attachTomatoBerShader(this.tomatoFruitMat, 'main')];
    this.tomatoTrussMats = [0, 1, 2, 3].map((idx) => {
      const m = new THREE.MeshPhysicalMaterial({
        color: 0x4d7c3f,
        roughness: 0.2,
        metalness: 0.02,
        clearcoat: 0.84,
        clearcoatRoughness: 0.16,
      });
      this.tomatoBerUniforms.push(attachTomatoBerShader(m, `truss-${idx}`));
      return m;
    });
    this.pepperFruitMat = new THREE.MeshPhysicalMaterial({
      color: 0xc22020,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    });
    const twineMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.88,
    });
    const clipMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.42,
      metalness: 0.08,
    });
    const hookMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.82,
    });
    const calyxMat = new THREE.MeshStandardMaterial({
      color: 0x1e5c2e,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    const stamenMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.48,
    });

    const organicStemGeos = [
      createOrganicStemGeometry(0.6, 1.0),
      createOrganicStemGeometry(0.64, -0.85),
      createOrganicStemGeometry(0.56, 0.72),
    ];
    const stemGeo = new THREE.CylinderGeometry(0.01, 0.017, 0.44, 8);
    const branchGeo = new THREE.CylinderGeometry(0.004, 0.007, 0.15, 6);
    const tomatoLeafGeo = createSerratedTomatoLeafGeometry(0.086, 0.142, 0.026, 0.011);
    const tomatoLeafletGeo = createSerratedTomatoLeafGeometry(0.052, 0.092, 0.016, 0.008);
    const peduncleGeo = createTrussPeduncleGeometry();
    const rosetteLeafGeo = createBotanicalLeafGeometry(0.11, 0.145, 0.02, 0.022);
    const pepperLeafGeo = createBotanicalLeafGeometry(0.082, 0.13, 0.02, 0.014);
    const petalGeo = createBotanicalLeafGeometry(0.016, 0.028, 0.004, 0.002);
    const stamenGeo = new THREE.SphereGeometry(0.007, 6, 6);
    const tomatoGeo = createRibbedTomatoGeometry();
    const calyxGeo = createStarCalyxGeometry();
    const pepperGeo = createLobedPepperGeometry();
    const twineGeo = new THREE.CylinderGeometry(0.0024, 0.0024, 2.38, 5);
    const stemClipGeo = new THREE.TorusGeometry(0.017, 0.0032, 6, 10);
    const tomahookGeo = new THREE.BoxGeometry(0.055, 0.018, 0.016);

    const plantHitGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.56, 8);
    const plantHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const plantRingGeo = new THREE.RingGeometry(0.115, 0.15, 24);
    const plantRingMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    this.plantSelectRing = new THREE.Mesh(plantRingGeo, plantRingMat);
    this.plantSelectRing.rotation.x = -Math.PI / 2;
    this.plantSelectRing.visible = false;
    this.rootGroup.add(this.plantSelectRing);

    const hoverRingGeo = new THREE.RingGeometry(0.14, 0.165, 24);
    const hoverRingMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    });
    this.hoverRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.visible = false;
    this.rootGroup.add(this.hoverRing);

    BED_XS.forEach((bx, rIdx) => {
      PLANT_ZS.forEach((pz, cIdx) => {
        const bedIndex = rIdx + 1;
        const slotIndex = cIdx + 1;
        const plantId = `P-B${bedIndex}-S${slotIndex}`;
        const phaseOffset = rIdx * 1.15 + cIdx * 0.75;
        const baseScale = 0.86 + ((rIdx * 5 + cIdx * 3) % 5) * 0.065;

        // 1. Indeterminate Greenhouse Tomato Plant (Unit 03)
        const tomato = new THREE.Group();
        tomato.position.set(bx, 0.08, pz);
        tomato.rotation.set(
          ((rIdx % 2) - 0.5) * 0.035,
          rIdx * 0.65 + cIdx * 1.15,
          ((cIdx % 2) - 0.5) * 0.03,
        );
        const tomatoHit = new THREE.Mesh(plantHitGeo, plantHitMat);
        tomatoHit.position.y = 0.28;
        tomatoHit.userData.plantId = plantId;
        tomato.add(tomatoHit);

        // Vertical trellising twine + overhead Tomahook high-wire spool + snap-on stem clips
        const trellisTwine = new THREE.Mesh(twineGeo, twineMat);
        trellisTwine.position.set(0, 1.19, 0);
        const hook = new THREE.Mesh(tomahookGeo, hookMat);
        hook.position.set(0, 2.36, 0);
        tomato.add(trellisTwine, hook);

        [0.16, 0.34, 0.5].forEach((cy) => {
          const clip = new THREE.Mesh(stemClipGeo, clipMat);
          clip.rotation.x = Math.PI / 2;
          clip.position.set(0, cy, 0);
          tomato.add(clip);
        });

        const tomatoFoliage = new THREE.Group();
        const tomatoLeaves: Array<{ mesh: THREE.Mesh; baseRotX: number }> = [];
        const stemVariant = organicStemGeos[(rIdx + cIdx) % organicStemGeos.length];
        const stem = new THREE.Mesh(stemVariant, stemMat);
        stem.castShadow = true;
        tomatoFoliage.add(stem);

        // Small lateral auxiliary sucker shoot emerging from lower leaf axil
        const suckerShoot = new THREE.Mesh(branchGeo, stemMat);
        const suckerAng = rIdx * 1.2 + cIdx * 0.7;
        suckerShoot.position.set(Math.cos(suckerAng) * 0.025, 0.22, Math.sin(suckerAng) * 0.025);
        suckerShoot.rotation.z = -Math.cos(suckerAng) * 0.45;
        suckerShoot.rotation.x = Math.sin(suckerAng) * 0.45;
        suckerShoot.scale.set(0.72, 0.65, 0.72);
        tomatoFoliage.add(suckerShoot);

        // Compound pinnate leaves arranged on golden-angle spiral (137.5° phyllotaxis; pruned lower stem below 0.15m)
        [0.155, 0.23, 0.31, 0.4, 0.48, 0.55].forEach((hy, tIdx) => {
          const angle = tIdx * 2.39996 + rIdx * 0.85 + cIdx * 0.55;
          const petiole = new THREE.Mesh(branchGeo, stemMat);
          petiole.position.set(
            Math.cos(angle) * 0.052,
            hy + 0.018,
            Math.sin(angle) * 0.052,
          );
          petiole.rotation.z = -Math.cos(angle) * 0.84;
          petiole.rotation.x = Math.sin(angle) * 0.84;
          tomatoFoliage.add(petiole);

          const leafMat =
            tIdx === 0 ? this.lowerLeafMat : tIdx >= 4 ? crownMat : this.foliageMat;
          const leafScale = tIdx >= 4 ? 0.78 : tIdx === 0 ? 0.9 : 1.05;

          const terminalLeaf = new THREE.Mesh(tomatoLeafGeo, leafMat);
          terminalLeaf.position.set(
            Math.cos(angle) * 0.105,
            hy + 0.04,
            Math.sin(angle) * 0.105,
          );
          terminalLeaf.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
          terminalLeaf.rotation.x = tIdx === 0 ? 0.24 : 0.18;
          terminalLeaf.scale.setScalar(leafScale);
          terminalLeaf.castShadow = true;
          tomatoFoliage.add(terminalLeaf);
          tomatoLeaves.push({ mesh: terminalLeaf, baseRotX: tIdx === 0 ? 0.24 : 0.18 });

          // Two pairs of serrated lateral leaflets along the rachis
          [0.068, 0.092].forEach((rDist, pairIdx) => {
            [-1, 1].forEach((side) => {
              const sideLeaf = new THREE.Mesh(tomatoLeafletGeo, leafMat);
              const perp = angle + side * (0.76 - pairIdx * 0.12);
              sideLeaf.position.set(
                Math.cos(angle) * rDist + Math.cos(perp) * 0.028,
                hy + 0.032 - pairIdx * 0.004,
                Math.sin(angle) * rDist + Math.sin(perp) * 0.028,
              );
              sideLeaf.rotation.y = Math.atan2(-Math.cos(perp), -Math.sin(perp));
              sideLeaf.rotation.x = 0.08;
              sideLeaf.scale.setScalar(leafScale * (pairIdx === 0 ? 0.94 : 0.76));
              sideLeaf.castShadow = true;
              tomatoFoliage.add(sideLeaf);
              tomatoLeaves.push({ mesh: sideLeaf, baseRotX: 0.08 });
            });
          });
        });

        const crownLeaf = new THREE.Mesh(tomatoLeafletGeo, crownMat);
        crownLeaf.position.set(0, 0.59, 0);
        crownLeaf.rotation.x = -0.35;
        tomatoFoliage.add(crownLeaf);
        tomatoLeaves.push({ mesh: crownLeaf, baseRotX: -0.35 });

        // Reflexed yellow tomato flower trusses with anther cones
        const tFlowers = new THREE.Group();
        [0.31, 0.44].forEach((fy, fIdx) => {
          const fa = fIdx * 2.3 + rIdx;
          const cluster = new THREE.Group();
          cluster.position.set(Math.cos(fa) * 0.065, fy, Math.sin(fa) * 0.065);
          for (let p = 0; p < 5; p++) {
            const petal = new THREE.Mesh(petalGeo, this.flowerMat);
            petal.rotation.y = (p / 5) * Math.PI * 2;
            petal.rotation.x = -0.28;
            cluster.add(petal);
          }
          const stamen = new THREE.Mesh(stamenGeo, stamenMat);
          stamen.position.y = 0.006;
          cluster.add(stamen);
          tFlowers.add(cluster);
        });
        tomatoFoliage.add(tFlowers);

        // Curved peduncle trusses carrying 4 sequentially ripening tomatoes (crimson base -> green tip)
        const tFruits = new THREE.Group();
        const trussGroup = new THREE.Group();
        trussGroup.position.set(0, 0.25, 0);
        trussGroup.rotation.y = cIdx * 0.95 + rIdx * 1.4;
        const peduncle = new THREE.Mesh(peduncleGeo, stemMat);
        trussGroup.add(peduncle);

        const trussStops: Array<[number, number, number, number]> = [
          [0.036, -0.015, 0.01, 1.12],
          [0.062, -0.028, 0.026, 0.96],
          [0.084, -0.045, 0.016, 0.82],
          [0.104, -0.062, 0.028, 0.68],
        ];
        trussStops.forEach(([fx, fy, fz, fScale], fStopIdx) => {
          const fruitMat = this.tomatoTrussMats[fStopIdx] ?? this.tomatoFruitMat;
          const fruit = new THREE.Mesh(tomatoGeo, fruitMat);
          fruit.position.set(fx, fy, fz);
          fruit.scale.setScalar(fScale);
          fruit.castShadow = true;
          const calyx = new THREE.Mesh(calyxGeo, calyxMat);
          calyx.position.set(fx, fy + 0.021 * fScale, fz);
          calyx.scale.setScalar(fScale);
          trussGroup.add(fruit, calyx);
        });
        tFruits.add(trussGroup);
        tomatoFoliage.add(tFruits);

        tomato.add(tomatoFoliage);

        this.tomatoPlantsGroup.add(tomato);
        this.animatedPlants.push({
          id: plantId,
          bedIndex,
          slotIndex,
          group: tomato,
          hitMesh: tomatoHit,
          phaseOffset,
          baseScale,
          foliageGroup: tomatoFoliage,
          leaves: tomatoLeaves,
          flowersGroup: tFlowers,
          fruitsGroup: tFruits,
          trellisTwine,
          cropKind: 'tomato',
        });

        // 2. Hydroponic Butterhead Lettuce Rosette (Unit 04)
        const lettuce = new THREE.Group();
        lettuce.position.set(bx, 0.16, pz);
        const lettuceHit = new THREE.Mesh(plantHitGeo, plantHitMat);
        lettuceHit.position.y = 0.14;
        lettuceHit.scale.set(0.9, 0.6, 0.9);
        lettuceHit.userData.plantId = plantId;
        lettuce.add(lettuceHit);
        const lettuceFoliage = new THREE.Group();
        const lettuceLeaves: Array<{ mesh: THREE.Mesh; baseRotX: number }> = [];

        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + rIdx * 0.3;
          const rLeaf = new THREE.Mesh(rosetteLeafGeo, this.foliageMat);
          const rx = -0.24 - (i % 2) * 0.15;
          rLeaf.position.set(Math.cos(a) * 0.028, 0.022 + (i % 2) * 0.015, Math.sin(a) * 0.028);
          rLeaf.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
          rLeaf.rotation.x = rx;
          rLeaf.castShadow = true;
          lettuceFoliage.add(rLeaf);
          lettuceLeaves.push({ mesh: rLeaf, baseRotX: rx });
        }
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          const innerLeaf = new THREE.Mesh(rosetteLeafGeo, crownMat);
          innerLeaf.position.set(Math.cos(a) * 0.014, 0.045, Math.sin(a) * 0.014);
          innerLeaf.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
          innerLeaf.rotation.x = -0.58;
          innerLeaf.scale.set(0.68, 0.85, 0.68);
          lettuceFoliage.add(innerLeaf);
          lettuceLeaves.push({ mesh: innerLeaf, baseRotX: -0.58 });
        }
        lettuce.add(lettuceFoliage);
        this.lettucePlantsGroup.add(lettuce);
        this.animatedPlants.push({
          id: plantId,
          bedIndex,
          slotIndex,
          group: lettuce,
          hitMesh: lettuceHit,
          phaseOffset,
          baseScale,
          foliageGroup: lettuceFoliage,
          leaves: lettuceLeaves,
          cropKind: 'lettuce',
        });

        // 3. Mulched Bell Pepper Plant (Unit 05)
        const pepper = new THREE.Group();
        pepper.position.set(bx, 0.11, pz);
        const pepperHit = new THREE.Mesh(plantHitGeo, plantHitMat);
        pepperHit.position.y = 0.2;
        pepperHit.userData.plantId = plantId;
        pepper.add(pepperHit);
        const pepperFoliage = new THREE.Group();
        const pepperLeaves: Array<{ mesh: THREE.Mesh; baseRotX: number }> = [];

        const pStem = new THREE.Mesh(stemGeo, stemMat);
        pStem.scale.set(1.12, 0.72, 1.12);
        pStem.position.y = 0.18;
        pStem.castShadow = true;
        pepperFoliage.add(pStem);

        [0.14, 0.22, 0.29, 0.34].forEach((hy, tIdx) => {
          const a = tIdx * 1.9 + cIdx * 0.6;
          const pLeaf = new THREE.Mesh(pepperLeafGeo, tIdx >= 2 ? crownMat : this.foliageMat);
          pLeaf.position.set(Math.cos(a) * 0.035, hy, Math.sin(a) * 0.035);
          pLeaf.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
          pLeaf.rotation.x = 0.12;
          pLeaf.castShadow = true;
          pepperFoliage.add(pLeaf);
          pepperLeaves.push({ mesh: pLeaf, baseRotX: 0.12 });
        });

        const pFlowers = new THREE.Group();
        const pfCluster = new THREE.Group();
        pfCluster.position.set(0.042, 0.26, 0.032);
        for (let p = 0; p < 5; p++) {
          const petal = new THREE.Mesh(petalGeo, whiteFlowerMat);
          petal.rotation.y = (p / 5) * Math.PI * 2;
          petal.rotation.x = -0.22;
          pfCluster.add(petal);
        }
        const pStamen = new THREE.Mesh(stamenGeo, stamenMat);
        pStamen.position.y = 0.005;
        pfCluster.add(pStamen);
        pFlowers.add(pfCluster);
        pepperFoliage.add(pFlowers);

        const pFruits = new THREE.Group();
        const podA = new THREE.Mesh(pepperGeo, this.pepperFruitMat);
        podA.position.set(-0.04, 0.18, 0.035);
        podA.castShadow = true;
        const calyxPA = new THREE.Mesh(calyxGeo, calyxMat);
        calyxPA.position.set(-0.04, 0.212, 0.035);
        const podB = new THREE.Mesh(pepperGeo, this.pepperFruitMat);
        podB.position.set(0.036, 0.16, -0.03);
        podB.scale.setScalar(0.85);
        podB.castShadow = true;
        const calyxPB = new THREE.Mesh(calyxGeo, calyxMat);
        calyxPB.position.set(0.036, 0.187, -0.03);
        calyxPB.scale.setScalar(0.85);
        pFruits.add(podA, calyxPA, podB, calyxPB);
        pepperFoliage.add(pFruits);

        pepper.add(pepperFoliage);

        this.pepperPlantsGroup.add(pepper);
        this.animatedPlants.push({
          id: plantId,
          bedIndex,
          slotIndex,
          group: pepper,
          hitMesh: pepperHit,
          phaseOffset,
          baseScale,
          foliageGroup: pepperFoliage,
          leaves: pepperLeaves,
          flowersGroup: pFlowers,
          fruitsGroup: pFruits,
          cropKind: 'pepper',
        });
      });
    });

    const beesBuilt = buildPollinatorBees(BED_XS, this.disposables);
    this.pollinatorsGroup = beesBuilt.group;
    this.pollinatorBees = beesBuilt.bees;
    this.rootGroup.add(this.pollinatorsGroup);

    // 4. Elevated Coco-Peat Tabletop Gutters & Strawberry Plants (Unit 06)
    this.strawberryRig = buildStrawberryTabletopSystem({
      bedXs: BED_XS,
      plantZs: PLANT_ZS,
      foliageMat: this.foliageMat,
      crownMat,
      plantHitGeo,
      plantHitMat,
      disposables: this.disposables,
    });
    this.strawberryRig.racksGroup.visible = false;
    this.strawberryRig.plantsGroup.visible = false;
    this.strawberryRig.rootsGroup.visible = false;
    for (const entry of this.strawberryRig.plantEntries) {
      this.animatedPlants.push(entry);
    }

    this.rootGroup.add(
      this.tomatoPlantsGroup,
      this.strawberryRig.racksGroup,
      this.strawberryRig.plantsGroup,
      this.strawberryRig.rootsGroup,
      this.lettucePlantsGroup,
      this.pepperPlantsGroup,
    );
    this.disposables.push(
      stemMat,
      this.foliageMat,
      crownMat,
      this.lowerLeafMat,
      this.flowerMat,
      whiteFlowerMat,
      calyxMat,
      stamenMat,
      this.tomatoFruitMat,
      ...this.tomatoTrussMats,
      this.pepperFruitMat,
      twineMat,
      clipMat,
      hookMat,
      ...organicStemGeos,
      stemGeo,
      branchGeo,
      tomatoLeafGeo,
      tomatoLeafletGeo,
      peduncleGeo,
      rosetteLeafGeo,
      pepperLeafGeo,
      petalGeo,
      stamenGeo,
      tomatoGeo,
      calyxGeo,
      pepperGeo,
      twineGeo,
      stemClipGeo,
      tomahookGeo,
      plantHitGeo,
      plantHitMat,
      plantRingGeo,
      plantRingMat,
      hoverRingGeo,
      hoverRingMat,
    );
  }

  private buildRootMesh() {
    const built = buildBotanicalRootsInstanced(BED_XS, PLANT_ZS);
    this.rootsMesh = built.mesh;
    this.rootsMat = built.material;
    this.rootsMesh.renderOrder = 2;
    this.rootsGroup.add(this.rootsMesh);
    this.rootGroup.add(this.rootsGroup);
    this.disposables.push(built.geometry, built.material);
  }

  private buildPolyhouseStructure(anisotropy: number) {
    const pw = POLY_W;
    const pd = POLY_D;
    const ph = POLY_H;
    const ridge = POLY_RIDGE;

    const galvMaps = createGalvanizedSteelMaps(anisotropy, this.disposables);
    const walkwayMaps = createConcreteMaps(anisotropy, 1, 6, this.disposables);
    const polyfilmNormal = createPolyfilmNormalMap(anisotropy, this.disposables);
    const shadowTex = createContactShadowTexture(anisotropy, this.disposables);

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xd0d8e0,
      map: galvMaps.map,
      normalMap: galvMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: galvMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.88,
    });
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x9aa6b2,
      map: galvMaps.map,
      normalMap: galvMaps.normalMap,
      roughnessMap: galvMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.85,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc29243,
      roughness: 0.34,
      metalness: 0.86,
    });
    const basePlateMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.48,
      metalness: 0.82,
    });
    const walkwayMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: walkwayMaps.map,
      normalMap: walkwayMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: walkwayMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
    });
    this.glazingMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8ebe8,
      normalMap: polyfilmNormal,
      normalScale: new THREE.Vector2(0.32, 0.32),
      transparent: true,
      opacity: 0.13,
      roughness: 0.16,
      metalness: 0.02,
      ior: 1.48,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.glazingCondUniforms = attachPolyfilmCondensationShader(this.glazingMat);
    const glazingMat = this.glazingMat;

    const netTex = createInsectNetTexture(anisotropy);
    const insectNetMat = new THREE.MeshBasicMaterial({
      map: netTex,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x26322b,
      roughness: 0.58,
      metalness: 0.55,
      side: THREE.DoubleSide,
    });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.35,
      metalness: 0.72,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wireMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.25,
      metalness: 0.9,
    });
    const tankMat = new THREE.MeshPhysicalMaterial({
      color: 0xdffaf6,
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    const tankBMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff3e0,
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    const housingMat = new THREE.MeshStandardMaterial({
      color: 0x2a352f,
      roughness: 0.42,
      metalness: 0.75,
    });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xd97736,
      roughness: 0.34,
      metalness: 0.72,
    });
    const fogMat = new THREE.MeshBasicMaterial({
      color: 0xd1fae5,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const airflowMat = new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const ventPlumeMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.growStripMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 0.0,
      roughness: 0.3,
    });
    const stickyTrapMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.42,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    const addBeam = (a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) => {
      const dist = a.distanceTo(b);
      const geo = new THREE.CylinderGeometry(radius, radius, dist, 8);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        b.clone().sub(a).normalize(),
      );
      mesh.castShadow = radius >= 0.015;
      this.polyhouseGroup.add(mesh);
      this.disposables.push(geo);
    };

    // Woven polypropylene commercial weed-mat groundcover inside polyhouse bays
    const weedMaps = createWovenWeedMatMaps(anisotropy, this.disposables);
    const weedMatMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: weedMaps.map,
      normalMap: weedMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: weedMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.05,
    });
    const weedMatGeo = new THREE.PlaneGeometry(pw * 1.98, pd * 1.98);
    const weedMatMesh = new THREE.Mesh(weedMatGeo, weedMatMaterial);
    weedMatMesh.rotation.x = -Math.PI / 2;
    weedMatMesh.position.set(0, 0.0035, 0);
    weedMatMesh.receiveShadow = true;
    this.polyhouseGroup.add(weedMatMesh);
    this.disposables.push(weedMatMaterial, weedMatGeo);

    // Central Brushed Concrete Walkway Aisle
    const aisleGeo = new THREE.BoxGeometry(1.16, 0.025, pd * 1.98);
    const aisleMesh = new THREE.Mesh(aisleGeo, walkwayMat);
    aisleMesh.position.set(0, 0.013, 0);
    aisleMesh.receiveShadow = true;
    this.polyhouseGroup.add(aisleMesh);

    // Perimeter Steel Foundation Curb Baseboard flanking polyhouse footprint
    const sideCurbGeo = new THREE.BoxGeometry(0.04, 0.09, pd * 2);
    const rearCurbGeo = new THREE.BoxGeometry(pw * 2, 0.09, 0.04);
    const frontWingCurbGeo = new THREE.BoxGeometry(pw - 0.72, 0.09, 0.04);
    [-pw, pw].forEach((cx) => {
      const sideCurb = new THREE.Mesh(sideCurbGeo, basePlateMat);
      sideCurb.position.set(cx, 0.045, 0);
      sideCurb.castShadow = true;
      sideCurb.receiveShadow = true;
      this.polyhouseGroup.add(sideCurb);
    });
    const rearCurb = new THREE.Mesh(rearCurbGeo, basePlateMat);
    rearCurb.position.set(0, 0.045, -pd);
    this.polyhouseGroup.add(rearCurb);
    [-1, 1].forEach((s) => {
      const wingCurb = new THREE.Mesh(frontWingCurbGeo, basePlateMat);
      wingCurb.position.set(s * (0.72 + (pw - 0.72) * 0.5), 0.045, pd);
      this.polyhouseGroup.add(wingCurb);
    });
    this.disposables.push(sideCurbGeo, rearCurbGeo, frontWingCurbGeo);

    // 1. 6-Bay Commercial Galvanized Gothic Arch Trusses + Anchor Bolted Baseplates + Gussets + Wind Cross-Bracing
    const plateGeo = new THREE.BoxGeometry(0.14, 0.028, 0.14);
    const postShadowGeo = new THREE.PlaneGeometry(0.32, 0.32);
    const postShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const boltGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.024, 6);
    const gussetGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.095, 10);
    const zBays = [-pd, -pd * 0.6, -pd * 0.2, pd * 0.2, pd * 0.6, pd];
    const archMidH = ph + (ridge - ph) * 0.56;

    zBays.forEach((bz) => {
      [-pw, pw].forEach((bx) => {
        const postShadow = new THREE.Mesh(postShadowGeo, postShadowMat);
        postShadow.rotation.x = -Math.PI / 2;
        postShadow.position.set(bx, 0.004, bz);
        this.polyhouseGroup.add(postShadow);

        const plate = new THREE.Mesh(plateGeo, basePlateMat);
        plate.position.set(bx, 0.014, bz);
        this.polyhouseGroup.add(plate);
        // 4 corner anchor bolts per baseplate
        [-0.045, 0.045].forEach((ox) => {
          [-0.045, 0.045].forEach((oz) => {
            const bolt = new THREE.Mesh(boltGeo, wireMat);
            bolt.position.set(bx + ox, 0.03, bz + oz);
            this.polyhouseGroup.add(bolt);
          });
        });

        addBeam(new THREE.Vector3(bx, 0, bz), new THREE.Vector3(bx, ph, bz), 0.034, frameMat);

        // Eave knee gusset sleeve collar
        const eaveCollar = new THREE.Mesh(gussetGeo, basePlateMat);
        eaveCollar.position.set(bx, ph, bz);
        this.polyhouseGroup.add(eaveCollar);
      });

      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-pw, ph, bz),
        new THREE.Vector3(-pw * 0.64, archMidH, bz),
        new THREE.Vector3(-0.32, ridge - 0.08, bz),
        new THREE.Vector3(0, ridge, bz),
        new THREE.Vector3(0.32, ridge - 0.08, bz),
        new THREE.Vector3(pw * 0.64, archMidH, bz),
        new THREE.Vector3(pw, ph, bz),
      ]);
      const archGeo = new THREE.TubeGeometry(archCurve, 32, 0.028, 8, false);
      const archMesh = new THREE.Mesh(archGeo, frameMat);
      archMesh.castShadow = true;
      this.polyhouseGroup.add(archMesh);
      this.disposables.push(archGeo);

      addBeam(new THREE.Vector3(-pw, ph, bz), new THREE.Vector3(pw, ph, bz), 0.018, frameMat);
      addBeam(new THREE.Vector3(0, ph, bz), new THREE.Vector3(0, ridge, bz), 0.015, frameMat);
      // Diagonal truss knee struts
      addBeam(new THREE.Vector3(-pw * 0.72, ph, bz), new THREE.Vector3(-pw * 0.56, archMidH + 0.02, bz), 0.013, frameMat);
      addBeam(new THREE.Vector3(pw * 0.72, ph, bz), new THREE.Vector3(pw * 0.56, archMidH + 0.02, bz), 0.013, frameMat);
    });

    // Diagonal wind cross-bracing tie rods on end bays + animated roll-up curtain crank tubes
    const crankTubeGeo = new THREE.CylinderGeometry(0.014, 0.014, pd * 2, 8);
    crankTubeGeo.rotateX(Math.PI / 2);
    [-pw, pw].forEach((bx) => {
      addBeam(new THREE.Vector3(bx, 0.22, -pd), new THREE.Vector3(bx, ph, -pd * 0.6), 0.009, wireMat);
      addBeam(new THREE.Vector3(bx, ph, -pd), new THREE.Vector3(bx, 0.22, -pd * 0.6), 0.009, wireMat);
      addBeam(new THREE.Vector3(bx, 0.22, pd * 0.6), new THREE.Vector3(bx, ph, pd), 0.009, wireMat);
      addBeam(new THREE.Vector3(bx, ph, pd * 0.6), new THREE.Vector3(bx, 0.22, pd), 0.009, wireMat);

      const crankBar = new THREE.Mesh(crankTubeGeo, wireMat);
      crankBar.position.set(bx + (bx > 0 ? 0.034 : -0.034), 0.26, 0);
      this.polyhouseGroup.add(crankBar);
      this.sideCrankBars.push(crankBar);
    });

    // Longitudinal gutters, purlins & ridge spine
    addBeam(new THREE.Vector3(-pw, ph, -pd), new THREE.Vector3(-pw, ph, pd), 0.028, frameMat);
    addBeam(new THREE.Vector3(pw, ph, -pd), new THREE.Vector3(pw, ph, pd), 0.028, frameMat);
    addBeam(new THREE.Vector3(-pw * 0.58, archMidH + 0.02, -pd), new THREE.Vector3(-pw * 0.58, archMidH + 0.02, pd), 0.018, frameMat);
    addBeam(new THREE.Vector3(pw * 0.58, archMidH + 0.02, -pd), new THREE.Vector3(pw * 0.58, archMidH + 0.02, pd), 0.018, frameMat);
    addBeam(new THREE.Vector3(0, ridge, -pd), new THREE.Vector3(0, ridge, pd), 0.032, ridgeMat);

    // 2. Pillowed Curved Double-Layer UV Polyfilm Roof Glazing (inter-bay droop + tension normal map)
    const buildRoofSlope = (sideSign: -1 | 1) => {
      const geo = createPillowRoofSlopeGeometry(sideSign, pw, ph, ridge, pd);
      const mesh = new THREE.Mesh(geo, glazingMat);
      this.polyhouseGroup.add(mesh);
      this.disposables.push(geo);
    };
    buildRoofSlope(-1);
    buildRoofSlope(1);

    // 3. Animated Top Ridge Vent Flap + Rack-and-Pinion Struts + Thermal Convection Plumes
    this.ridgeVentFlap = new THREE.Group();
    this.ridgeVentFlap.position.set(0, ridge, 0);
    const ventPanelGeo = new THREE.BoxGeometry(0.68, 0.016, pd * 1.97);
    const ventPanel = new THREE.Mesh(ventPanelGeo, glazingMat);
    ventPanel.position.set(0.32, 0.01, 0);
    const ventFrameGeo = new THREE.EdgesGeometry(ventPanelGeo);
    const ventEdges = new THREE.LineSegments(ventFrameGeo, ridgeMat);
    ventEdges.position.copy(ventPanel.position);
    const ventStrutGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.28, 6);
    [-3.1, -1.05, 1.05, 3.1].forEach((vz) => {
      const strut = new THREE.Mesh(ventStrutGeo, basePlateMat);
      strut.position.set(0.42, -0.11, vz);
      strut.rotation.z = 0.22;
      this.ridgeVentFlap.add(strut);
    });
    this.ridgeVentFlap.add(ventPanel, ventEdges);
    this.polyhouseGroup.add(this.ridgeVentFlap);

    const plumeGeo = new THREE.CylinderGeometry(0.016, 0.042, 0.32, 8);
    [-3.1, -1.55, 0.0, 1.55, 3.1].forEach((vz, idx) => {
      const vp = new THREE.Mesh(plumeGeo, ventPlumeMat);
      vp.position.set(0.22, ridge + 0.16, vz);
      this.ventPlumesGroup.add(vp);
      this.ventPlumes.push({ mesh: vp, bz: vz, phase: idx * 0.2 });
    });
    this.polyhouseGroup.add(this.ventPlumesGroup);

    // 4. 40-Mesh Anti-Insect Side Screens + Roll-Up Polyfilm Side Curtains + Galvanized Apron
    const sideNetGeo = new THREE.PlaneGeometry(pd * 2, ph - 0.22);
    const apronGeo = new THREE.PlaneGeometry(pd * 2, 0.22);
    const curtainSpan = ph - 0.26;
    const sideCurtainGeo = new THREE.PlaneGeometry(pd * 2, curtainSpan);
    // Shift geometry pivot to top eave so vertical scaling rolls cleanly upward from bottom
    sideCurtainGeo.translate(0, -curtainSpan / 2, 0);
    [-1, 1].forEach((sideSign) => {
      const net = new THREE.Mesh(sideNetGeo, insectNetMat);
      net.position.set(sideSign * pw, 0.22 + (ph - 0.22) / 2, 0);
      net.rotation.y = Math.PI / 2;
      this.polyhouseGroup.add(net);

      const curtain = new THREE.Mesh(sideCurtainGeo, glazingMat);
      curtain.position.set(sideSign * (pw + (sideSign > 0 ? 0.018 : -0.018)), ph - 0.02, 0);
      curtain.rotation.y = Math.PI / 2;
      this.polyhouseGroup.add(curtain);
      this.sideCurtains.push(curtain);

      const apron = new THREE.Mesh(apronGeo, apronMat);
      apron.position.set(sideSign * pw, 0.11, 0);
      apron.rotation.y = Math.PI / 2;
      this.polyhouseGroup.add(apron);
    });

    // 5. Animated Retractable Aluminet Shade Net
    const shadeGeo = new THREE.PlaneGeometry(pw * 1.94, pd * 1.94);
    shadeGeo.rotateX(-Math.PI / 2);
    shadeGeo.translate(0, 0, pd * 0.97);
    this.shadeNetMesh = new THREE.Mesh(shadeGeo, shadeMat);
    this.shadeNetMesh.position.set(0, ph + 0.03, -pd * 0.97);
    this.polyhouseGroup.add(this.shadeNetMesh);

    // 6. Quad Commercial Rear Exhaust Fans with Gravity Backdraft Louver Slats (z = -pd)
    const shroudGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.14, 20, 1, true);
    const fanFrameGeo = new THREE.BoxGeometry(0.84, 0.84, 0.09);
    const hubGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12);
    const bladeGeo = new THREE.BoxGeometry(0.064, 0.27, 0.012);
    const louverGeo = new THREE.BoxGeometry(0.74, 0.095, 0.01);
    louverGeo.translate(0, -0.048, 0); // hinge at top edge so louver swings outward when fan runs

    [-3.7, -1.85, 1.85, 3.7].forEach((fx) => {
      const fanGroup = new THREE.Group();
      fanGroup.position.set(fx, 1.18, -pd);
      const fanBox = new THREE.Mesh(fanFrameGeo, housingMat);
      fanBox.position.z = -0.02;
      const shroud = new THREE.Mesh(shroudGeo, housingMat);
      shroud.rotation.x = Math.PI / 2;
      fanGroup.add(fanBox, shroud);

      const impeller = new THREE.Group();
      const hub = new THREE.Mesh(hubGeo, housingMat);
      hub.rotation.x = Math.PI / 2;
      impeller.add(hub);

      for (let b = 0; b < 5; b++) {
        const blade = new THREE.Mesh(bladeGeo, bladeMat);
        const angle = (b / 5) * Math.PI * 2;
        blade.position.set(Math.cos(angle) * 0.17, Math.sin(angle) * 0.17, 0);
        blade.rotation.z = angle + Math.PI / 2;
        blade.rotation.y = 0.28;
        impeller.add(blade);
      }
      fanGroup.add(impeller);

      // 6 hinged exterior discharge louver slats
      for (let l = 0; l < 6; l++) {
        const louver = new THREE.Mesh(louverGeo, frameMat);
        louver.position.set(0, 0.31 - l * 0.122, -0.072);
        fanGroup.add(louver);
        this.fanLouvers.push(louver);
      }

      this.fanBlades.push(impeller);
      this.polyhouseGroup.add(fanGroup);
    });
    this.disposables.push(
      postShadowGeo,
      postShadowMat,
      crankTubeGeo,
      sideCurtainGeo,
      fanFrameGeo,
      louverGeo,
    );

    // 6b. Overhead Horizontal Airflow (HAF) Stirring Fans suspended beneath center aisle purlins
    const hafDrumGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.15, 16, 1, true);
    const hafBladeGeo = new THREE.BoxGeometry(0.036, 0.135, 0.008);
    const hafHubGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.055, 10);
    const hafMountGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.34, 6);
    [-2.35, 0.0, 2.35].forEach((hz, hIdx) => {
      const hafGroup = new THREE.Group();
      hafGroup.position.set(0, ph + 0.22, hz);
      hafGroup.rotation.x = 0.18;
      if (hIdx % 2 === 1) hafGroup.rotation.y = Math.PI;
      const mount = new THREE.Mesh(hafMountGeo, frameMat);
      mount.position.set(0, 0.2, 0);
      const drum = new THREE.Mesh(hafDrumGeo, housingMat);
      drum.rotation.x = Math.PI / 2;
      const hafRotor = new THREE.Group();
      const hub = new THREE.Mesh(hafHubGeo, housingMat);
      hub.rotation.x = Math.PI / 2;
      hafRotor.add(hub);
      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI * 2;
        const bl = new THREE.Mesh(hafBladeGeo, bladeMat);
        bl.position.set(Math.cos(ang) * 0.085, Math.sin(ang) * 0.085, 0);
        bl.rotation.z = ang + Math.PI / 2;
        bl.rotation.y = 0.34;
        hafRotor.add(bl);
      }
      hafGroup.add(mount, drum, hafRotor);
      this.hafFanBlades.push(hafRotor);
      this.polyhouseGroup.add(hafGroup);
    });
    this.disposables.push(hafDrumGeo, hafBladeGeo, hafHubGeo, hafMountGeo);

    // Pad-to-Fan Evaporative Airflow Streamlines
    const streamGeo = new THREE.BoxGeometry(0.018, 0.018, 0.56);
    BED_XS.forEach((bx, bIdx) => {
      [0, 1].forEach((lane) => {
        const sm = new THREE.Mesh(streamGeo, airflowMat);
        const y = 0.52 + lane * 0.42;
        sm.position.set(bx, y, 0);
        this.airflowGroup.add(sm);
        this.airflowStreams.push({
          mesh: sm,
          bx,
          phase: (bIdx * 0.23 + lane * 0.5) % 1,
          y,
        });
      });
    });
    this.polyhouseGroup.add(this.airflowGroup);

    // 7. Overhead Trellis Wires + Horticultural LED Grow Light Bars + PAR Cones + Yellow Sticky IPM Traps
    const wireGeo = new THREE.CylinderGeometry(0.0055, 0.0055, pd * 1.94, 6);
    const ledHousingGeo = new THREE.BoxGeometry(0.09, 0.032, pd * 1.65);
    const ledStripGeo = new THREE.BoxGeometry(0.055, 0.012, pd * 1.62);
    const ledConeGeo = new THREE.CylinderGeometry(0.08, 0.56, ph * 0.78, 10, 1, true);
    this.ledConeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 0.0 },
        uColor: { value: new THREE.Color(0xf9a8d4) },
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
        uniform float uOpacity;
        uniform vec3 uColor;
        void main() {
          float topFade = smoothstep(1.0, 0.84, vUv.y);
          float botFade = smoothstep(0.0, 0.65, vUv.y);
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnelSoft = pow(abs(dot(normalize(vNormalW), viewDir)), 1.5);
          float alpha = topFade * botFade * fresnelSoft * uOpacity;
          if (alpha < 0.002) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const trapGeo = new THREE.BoxGeometry(0.11, 0.16, 0.006);

    BED_XS.forEach((bx, idx) => {
      const wire = new THREE.Mesh(wireGeo, wireMat);
      wire.rotation.x = Math.PI / 2;
      wire.position.set(bx, ph + 0.42, 0);
      this.trellisWiresGroup.add(wire);

      const ledHousing = new THREE.Mesh(ledHousingGeo, housingMat);
      ledHousing.position.set(bx, ph - 0.02, 0);
      const ledStrip = new THREE.Mesh(ledStripGeo, this.growStripMat);
      ledStrip.position.set(bx, ph - 0.04, 0);
      this.growLightsGroup.add(ledHousing, ledStrip);

      const ledCone = new THREE.Mesh(ledConeGeo, this.ledConeMat);
      ledCone.position.set(bx, ph - 0.82, 0);
      ledCone.scale.set(1, 1, 3.6);
      this.ledConesGroup.add(ledCone);

      const trap = new THREE.Mesh(trapGeo, stickyTrapMat);
      trap.position.set(bx + (idx % 2 === 0 ? 0.18 : -0.18), 1.48, idx % 2 === 0 ? -1.45 : 1.45);
      trap.rotation.y = 0.4;
      this.polyhouseGroup.add(trap);
    });
    this.polyhouseGroup.add(this.trellisWiresGroup);
    this.polyhouseGroup.add(this.growLightsGroup);
    this.polyhouseGroup.add(this.ledConesGroup);

    // 8. High-Pressure Cooling Fogger Lines + Mist Particles
    const fogPipeGeo = new THREE.CylinderGeometry(0.009, 0.009, pd * 1.9, 8);
    const nozzleGeo = new THREE.CylinderGeometry(0.013, 0.008, 0.028, 8);
    const mistGeo = new THREE.SphereGeometry(0.016, 6, 6);
    [-3.25, -1.85, 1.85, 3.25].forEach((fx) => {
      const fPipe = new THREE.Mesh(fogPipeGeo, wireMat);
      fPipe.rotation.x = Math.PI / 2;
      fPipe.position.set(fx, ph - 0.05, 0);
      this.polyhouseGroup.add(fPipe);

      [-2.9, -0.95, 0.95, 2.9].forEach((fz, idx) => {
        const nozzle = new THREE.Mesh(nozzleGeo, brassMat);
        nozzle.position.set(fx, ph - 0.068, fz);
        this.polyhouseGroup.add(nozzle);

        for (let m = 0; m < 3; m++) {
          const drop = new THREE.Mesh(mistGeo, fogMat);
          const ox = fx + (m - 1) * 0.06;
          const oz = fz + ((m % 2) - 0.5) * 0.05;
          drop.position.set(ox, ph - 0.12, oz);
          this.foggerGroup.add(drop);
          this.foggerDrops.push({
            mesh: drop,
            bx: ox,
            pz: oz,
            phase: (idx * 0.27 + m * 0.34 + (fx > 0 ? 0.15 : 0)) % 1,
          });
        }
      });
    });
    this.polyhouseGroup.add(this.foggerGroup);

    // 9. Commercial Pressurized Fertigation Skid: A/B Tanks with Bolted Lids, Solenoid Valve, Disc Filter, Venturi & Pressure Gauge
    const skidTrayGeo = new THREE.BoxGeometry(0.56, 0.024, 0.92);
    const skidShadowGeo = new THREE.PlaneGeometry(0.84, 1.24);
    const skidShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const tankGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.48, 18);
    const tankCapGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.036, 12);
    const tankBandGeo = new THREE.TorusGeometry(0.182, 0.008, 6, 18);
    const filterGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.2, 12);
    const solenoidGeo = new THREE.BoxGeometry(0.062, 0.078, 0.062);
    const feedGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.85, 8);
    const venturiGeo = new THREE.CylinderGeometry(0.022, 0.042, 0.14, 12);
    const gaugeGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.022, 16);
    const gaugeFaceMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.22,
      metalness: 0.1,
    });
    const skidX = -pw + 0.43; // -4.72 inside rear-left corner
    const tankAZ = -pd + 0.5; // -3.60
    const tankBZ = -pd + 0.94; // -3.16
    const skidMidZ = (tankAZ + tankBZ) * 0.5;
    const manifoldZ = -3.68;
    const co2Z = -pd + 1.38; // -2.72
    const skidShadow = new THREE.Mesh(skidShadowGeo, skidShadowMat);
    skidShadow.rotation.x = -Math.PI / 2;
    skidShadow.position.set(skidX + 0.02, 0.004, skidMidZ);
    const skidTray = new THREE.Mesh(skidTrayGeo, basePlateMat);
    skidTray.position.set(skidX, 0.012, skidMidZ);
    skidTray.receiveShadow = true;

    const tankALiquidGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.38, 16);
    const tankALiquidMat = new THREE.MeshPhysicalMaterial({
      color: 0x14b8a6,
      emissive: 0x0f766e,
      emissiveIntensity: 0.36,
      roughness: 0.12,
      transparent: true,
      opacity: 0.78,
    });
    const tankBLiquidMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.32,
      roughness: 0.12,
      transparent: true,
      opacity: 0.78,
    });
    const tankTopGeo = new THREE.CircleGeometry(0.158, 18);
    const tankATopMat = new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.7,
    });
    const tankBTopMat = new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.7,
    });

    this.tankALiquidMesh = new THREE.Mesh(tankALiquidGeo, tankALiquidMat);
    this.tankALiquidMesh.position.set(skidX, 0.21, tankAZ);
    this.tankALiquidMesh.renderOrder = 2;
    this.tankATopMesh = new THREE.Mesh(tankTopGeo, tankATopMat);
    this.tankATopMesh.rotation.x = -Math.PI / 2;
    this.tankATopMesh.position.set(skidX, 0.4, tankAZ);
    this.tankATopMesh.renderOrder = 3;

    const tankA = new THREE.Mesh(tankGeo, tankMat);
    tankA.position.set(skidX, 0.26, tankAZ);
    tankA.renderOrder = 4;
    const capA = new THREE.Mesh(tankCapGeo, housingMat);
    capA.position.set(skidX, 0.515, tankAZ);

    this.tankBLiquidMesh = new THREE.Mesh(tankALiquidGeo, tankBLiquidMat);
    this.tankBLiquidMesh.position.set(skidX, 0.21, tankBZ);
    this.tankBLiquidMesh.renderOrder = 2;
    this.tankBTopMesh = new THREE.Mesh(tankTopGeo, tankBTopMat);
    this.tankBTopMesh.rotation.x = -Math.PI / 2;
    this.tankBTopMesh.position.set(skidX, 0.4, tankBZ);
    this.tankBTopMesh.renderOrder = 3;

    const tankB = new THREE.Mesh(tankGeo, tankBMat);
    tankB.position.set(skidX, 0.26, tankBZ);
    tankB.renderOrder = 4;
    const capB = new THREE.Mesh(tankCapGeo, housingMat);
    capB.position.set(skidX, 0.515, tankBZ);

    [0.16, 0.36].forEach((by) => {
      [tankAZ, tankBZ].forEach((bz) => {
        const band = new THREE.Mesh(tankBandGeo, housingMat);
        band.rotation.x = Math.PI / 2;
        band.position.set(skidX, by, bz);
        this.fertigationGroup.add(band);
      });
    });

    // Clear dosing draw lines connecting Tank A (teal) & Tank B (amber) into the manifold solenoid
    const clearFeedShellMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2f9f5,
      roughness: 0.12,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.feedFlowTex = createPipeFlowTexture(anisotropy, true);
    this.feedFlowTex.repeat.set(1, 3);
    this.feedFlowMat = new THREE.MeshPhysicalMaterial({
      color: 0x5eead4,
      map: this.feedFlowTex,
      emissive: 0x0d9488,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      transparent: true,
      opacity: 0.88,
    });

    const doseACurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(skidX, 0.46, tankAZ),
      new THREE.Vector3(skidX + 0.08, 0.42, manifoldZ + 0.02),
      new THREE.Vector3(skidX + 0.18, 0.22, manifoldZ),
    ]);
    const doseBCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(skidX, 0.46, tankBZ),
      new THREE.Vector3(skidX + 0.1, 0.38, skidMidZ - 0.04),
      new THREE.Vector3(skidX + 0.18, 0.22, manifoldZ),
    ]);
    const doseAGeo = new THREE.TubeGeometry(doseACurve, 12, 0.012, 8, false);
    const doseBGeo = new THREE.TubeGeometry(doseBCurve, 12, 0.012, 8, false);
    const doseATube = new THREE.Mesh(doseAGeo, clearFeedShellMat);
    doseATube.renderOrder = 4;
    const doseBTube = new THREE.Mesh(doseBGeo, clearFeedShellMat);
    doseBTube.renderOrder = 4;
    const doseBeadGeo = new THREE.SphereGeometry(0.01, 6, 6);
    const doseAMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
    const doseBMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (let i = 0; i < 4; i++) {
      const ba = new THREE.Mesh(doseBeadGeo, doseAMat);
      ba.renderOrder = 3;
      this.fertigationGroup.add(ba);
      this.doseFlowPulses.push({
        mesh: ba,
        curve: doseACurve,
        phase: i * 0.25,
      });
      const bb = new THREE.Mesh(doseBeadGeo, doseBMat);
      bb.renderOrder = 3;
      this.fertigationGroup.add(bb);
      this.doseFlowPulses.push({
        mesh: bb,
        curve: doseBCurve,
        phase: (i * 0.25 + 0.12) % 1,
      });
    }

    const filter = new THREE.Mesh(filterGeo, housingMat);
    filter.position.set(skidX + 0.33, 0.2, manifoldZ + 0.02);
    const solenoid = new THREE.Mesh(solenoidGeo, brassMat);
    solenoid.position.set(skidX + 0.18, 0.19, manifoldZ);
    const feedWaterGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.84, 8);
    const feedWater = new THREE.Mesh(feedWaterGeo, this.feedFlowMat);
    feedWater.rotation.z = Math.PI / 2;
    feedWater.position.set(skidX + 0.53, 0.17, manifoldZ);
    feedWater.renderOrder = 3;
    const feedPipe = new THREE.Mesh(feedGeo, clearFeedShellMat);
    feedPipe.rotation.z = Math.PI / 2;
    feedPipe.scale.set(1.25, 1.0, 1.25);
    feedPipe.position.set(skidX + 0.53, 0.17, manifoldZ);
    feedPipe.renderOrder = 4;
    const venturi = new THREE.Mesh(venturiGeo, brassMat);
    venturi.rotation.z = Math.PI / 2;
    venturi.position.set(skidX + 0.56, 0.17, manifoldZ);
    const gauge = new THREE.Mesh(gaugeGeo, gaugeFaceMat);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(skidX + 0.44, 0.27, manifoldZ);

    // CO2 Enrichment Pressurized Bottle + Regulator Solenoid + Canopy Dosing Status LED
    const co2TankGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.62, 14);
    const co2TankMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.34,
      metalness: 0.72,
    });
    const co2Tank = new THREE.Mesh(co2TankGeo, co2TankMat);
    co2Tank.position.set(skidX, 0.33, co2Z);
    co2Tank.castShadow = true;
    const co2Valve = new THREE.Mesh(solenoidGeo, brassMat);
    co2Valve.position.set(skidX, 0.68, co2Z);
    this.co2StatusMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x5eead4,
      emissiveIntensity: 0.1,
      roughness: 0.3,
    });
    const co2BeaconGeo = new THREE.SphereGeometry(0.024, 10, 8);
    const co2Beacon = new THREE.Mesh(co2BeaconGeo, this.co2StatusMat);
    co2Beacon.position.set(skidX + 0.06, 0.71, co2Z);

    this.fertigationGroup.add(
      skidShadow,
      skidTray,
      this.tankALiquidMesh,
      this.tankATopMesh,
      tankA,
      capA,
      this.tankBLiquidMesh,
      this.tankBTopMesh,
      tankB,
      capB,
      doseATube,
      doseBTube,
      filter,
      solenoid,
      feedWater,
      feedPipe,
      venturi,
      gauge,
      co2Tank,
      co2Valve,
      co2Beacon,
    );
    this.disposables.push(
      tankALiquidGeo,
      tankALiquidMat,
      tankBLiquidMat,
      tankTopGeo,
      tankATopMat,
      tankBTopMat,
      clearFeedShellMat,
      this.feedFlowTex,
      this.feedFlowMat,
      doseAGeo,
      doseBGeo,
      doseBeadGeo,
      doseAMat,
      doseBMat,
      feedWaterGeo,
    );
    this.polyhouseGroup.add(this.fertigationGroup);
    this.disposables.push(
      brassMat,
      boltGeo,
      gussetGeo,
      ventStrutGeo,
      skidTrayGeo,
      skidShadowGeo,
      skidShadowMat,
      tankCapGeo,
      tankBandGeo,
      solenoidGeo,
      venturiGeo,
      gaugeGeo,
      gaugeFaceMat,
      co2TankGeo,
      co2TankMat,
      co2BeaconGeo,
      this.co2StatusMat,
    );

    // 10. Front Gable Door Frame + Twin Evaporative Cellulose Cooling Pads (z = +pd)
    const padTex = createCoolingPadTexture(anisotropy);
    const padMat = new THREE.MeshStandardMaterial({
      map: padTex,
      roughness: 0.78,
      metalness: 0.08,
    });
    const padGeo = new THREE.BoxGeometry(3.25, 0.96, 0.075);
    const padHeaderGeo = new THREE.BoxGeometry(3.32, 0.05, 0.1);
    // Silky glistening wet-cellulose water-film shader hugging the front cooling pads (replaces rigid white ticks)
    const padWetSheetGeo = new THREE.PlaneGeometry(3.18, 0.9);
    const padWetFilmMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uActive: { value: 0 },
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
        uniform float uActive;
        void main() {
          float flute = sin(vUv.x * 115.0) * 0.5 + 0.5;
          float trickle = sin(vUv.y * 28.0 + uTime * 3.8 + sin(vUv.x * 38.0) * 2.2) * 0.5 + 0.5;
          float sheen = smoothstep(0.55, 0.96, trickle * 0.65 + flute * 0.35);
          float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x)
                         * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
          float alpha = (0.06 + sheen * 0.16) * edgeFade * uActive;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(0.68, 0.94, 0.92, alpha);
        }
      `,
    });
    this.padWetFilmMat = padWetFilmMat;
    [-2.95, 2.95].forEach((px) => {
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(px, 0.68, pd);
      const header = new THREE.Mesh(padHeaderGeo, housingMat);
      header.position.set(px, 1.18, pd);
      const trough = new THREE.Mesh(padHeaderGeo, housingMat);
      trough.position.set(px, 0.18, pd);
      const wetSheet = new THREE.Mesh(padWetSheetGeo, padWetFilmMat);
      wetSheet.position.set(px, 0.68, pd + 0.042);
      this.padWaterGroup.add(wetSheet);
      this.polyhouseGroup.add(pad, header, trough);
    });
    this.polyhouseGroup.add(this.padWaterGroup);
    this.disposables.push(padWetSheetGeo, padWetFilmMat);
    // Commercial Biosecurity Front Double-Door Airlock + Rear Utility Service Door System
    this.polyhouseDoorsRig = buildPolyhouseDoors3D({
      polyW: pw,
      polyD: pd,
      polyH: ph,
      glazingMat,
      frameMat,
      ridgeMat,
      housingMat,
      anisotropy,
      disposables: this.disposables,
    });
    this.polyhouseGroup.add(this.polyhouseDoorsRig.group);

    // 11. Commercial Meteorological Mast (Pyranometer + 5-Disc Louvered Stevenson Shield + Wind Vane + Rotating 3-Cup Anemometer)
    const mastGeo = new THREE.CylinderGeometry(0.022, 0.026, 2.05, 8);
    const mastMesh = new THREE.Mesh(mastGeo, frameMat);
    mastMesh.position.set(pw + 0.56, 1.02, pd - 0.12);
    mastMesh.castShadow = true;
    this.rootGroup.add(mastMesh);

    const shieldGeo = new THREE.CylinderGeometry(0.088, 0.102, 0.028, 14);
    const shieldMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 });
    for (let disc = 0; disc < 5; disc++) {
      const plate = new THREE.Mesh(shieldGeo, shieldMat);
      plate.position.set(pw + 0.56, 1.44 + disc * 0.036, pd - 0.12);
      this.rootGroup.add(plate);
    }

    const crossArmGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.44, 6);
    const crossArm = new THREE.Mesh(crossArmGeo, frameMat);
    crossArm.rotation.z = Math.PI / 2;
    crossArm.position.set(pw + 0.56, 1.98, pd - 0.12);
    this.rootGroup.add(crossArm);

    const pyranGeo = new THREE.SphereGeometry(0.032, 12, 8);
    const pyranMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.12, clearcoat: 1.0 });
    const pyranMesh = new THREE.Mesh(pyranGeo, pyranMat);
    pyranMesh.position.set(pw + 0.36, 2.02, pd - 0.12);
    this.rootGroup.add(pyranMesh);

    // Directional wind vane tail fin
    this.windVaneRotor = new THREE.Group();
    this.windVaneRotor.position.set(pw + 0.56, 2.05, pd - 0.12);
    const vaneRodGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.18, 5);
    const vaneFinGeo = new THREE.BoxGeometry(0.006, 0.052, 0.08);
    const vaneRod = new THREE.Mesh(vaneRodGeo, wireMat);
    vaneRod.rotation.x = Math.PI / 2;
    const vaneFin = new THREE.Mesh(vaneFinGeo, bladeMat);
    vaneFin.position.set(0, 0.015, -0.075);
    this.windVaneRotor.add(vaneRod, vaneFin);
    this.rootGroup.add(this.windVaneRotor);

    this.anemometerRotor = new THREE.Group();
    this.anemometerRotor.position.set(pw + 0.76, 2.04, pd - 0.12);
    const cupArmGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.12, 5);
    const cupGeo = new THREE.SphereGeometry(0.02, 8, 6);
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2;
      const arm = new THREE.Mesh(cupArmGeo, frameMat);
      arm.rotation.z = Math.PI / 2;
      arm.rotation.y = ca;
      arm.position.set(Math.cos(ca) * 0.055, 0, Math.sin(ca) * 0.055);
      const cup = new THREE.Mesh(cupGeo, brassMat);
      cup.position.set(Math.cos(ca) * 0.11, 0, Math.sin(ca) * 0.11);
      this.anemometerRotor.add(arm, cup);
    }
    this.rootGroup.add(this.anemometerRotor);

    // Rainwater eaves gutters along both polyhouse sides
    const gutterGeo = new THREE.CylinderGeometry(0.036, 0.036, pd * 2.02, 10, 1, true, 0, Math.PI);
    [-pw - 0.03, pw + 0.03].forEach((gx) => {
      const gutter = new THREE.Mesh(gutterGeo, housingMat);
      gutter.rotation.x = Math.PI / 2;
      gutter.rotation.z = Math.PI;
      gutter.position.set(gx, ph - 0.02, 0);
      this.polyhouseGroup.add(gutter);
    });

    this.atmosphereRig = buildAtmosphereParticles(pw, pd, ph, anisotropy, this.disposables);
    this.polyhouseGroup.add(this.atmosphereRig.dustPoints, this.atmosphereRig.mistHazeGroup);
    this.fertigationGroup.add(this.atmosphereRig.tankBubblesGroup);

    this.rootGroup.add(this.polyhouseGroup);

    this.disposables.push(
      frameMat,
      ridgeMat,
      basePlateMat,
      walkwayMat,
      aisleGeo,
      glazingMat,
      netTex,
      insectNetMat,
      apronMat,
      shadeMat,
      wireMat,
      tankMat,
      tankBMat,
      housingMat,
      bladeMat,
      fogMat,
      airflowMat,
      ventPlumeMat,
      this.growStripMat,
      this.ledConeMat,
      ledConeGeo,
      stickyTrapMat,
      padTex,
      padMat,
      plateGeo,
      sideNetGeo,
      apronGeo,
      shadeGeo,
      shroudGeo,
      hubGeo,
      bladeGeo,
      streamGeo,
      plumeGeo,
      wireGeo,
      ledHousingGeo,
      ledStripGeo,
      trapGeo,
      fogPipeGeo,
      nozzleGeo,
      mistGeo,
      tankGeo,
      filterGeo,
      feedGeo,
      padGeo,
      padHeaderGeo,
      ventPanelGeo,
      ventFrameGeo,
      mastGeo,
      shieldGeo,
      shieldMat,
      crossArmGeo,
      pyranGeo,
      pyranMat,
      vaneRodGeo,
      vaneFinGeo,
      cupArmGeo,
      cupGeo,
      gutterGeo,
    );
  }

  private buildStationProps(anisotropy: number) {
    const propsGroup = new THREE.Group();

    // 1. Exterior Concrete Yard Curbs bordering the gravel pad
    const padHalfW = POLY_W + 0.8;
    const padHalfD = POLY_D + 0.8;
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x303c35,
      roughness: 0.85,
      metalness: 0.08,
    });
    this.curbMatRef = curbMat;
    const curbLongGeo = new THREE.BoxGeometry(padHalfW * 2 + 0.12, 0.05, 0.1);
    const curbSideGeo = new THREE.BoxGeometry(0.1, 0.05, padHalfD * 2);
    [-padHalfD, padHalfD].forEach((cz) => {
      const curb = new THREE.Mesh(curbLongGeo, curbMat);
      curb.position.set(0, 0.012, cz);
      curb.receiveShadow = true;
      propsGroup.add(curb);
    });
    [-padHalfW, padHalfW].forEach((cx) => {
      const curb = new THREE.Mesh(curbSideGeo, curbMat);
      curb.position.set(cx, 0.012, 0);
      curb.receiveShadow = true;
      propsGroup.add(curb);
    });

    // 2. Commercial Ribbed HDPE Rainwater Cistern, Manhole Hatch, Booster Pump & Gutter Downspout
    const cisternX = POLY_W + 0.86;
    const cisternZ = 1.05;
    const shadowTexProp = createContactShadowTexture(anisotropy, this.disposables);
    const propShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexProp,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const cisternShadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
    const cisternShadow = new THREE.Mesh(cisternShadowGeo, propShadowMat);
    cisternShadow.rotation.x = -Math.PI / 2;
    cisternShadow.position.set(cisternX, 0.004, cisternZ);
    propsGroup.add(cisternShadow);

    const plinthGeo = new THREE.CylinderGeometry(0.42, 0.45, 0.08, 18);
    const cisternGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.92, 24);
    const cisternMat = new THREE.MeshPhysicalMaterial({
      color: 0xdffaf6,
      roughness: 0.1,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const cisternWaterGeo = new THREE.CylinderGeometry(0.335, 0.335, 0.88, 22);
    this.cisternWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.34,
      roughness: 0.1,
      transparent: true,
      opacity: 0.72,
    });
    const cisternTopGeo = new THREE.CircleGeometry(0.334, 28);
    const meniscus = createCisternMeniscusMaterial();
    const cisternTopMat = meniscus.material;
    this.cisternMeniscusUniforms = meniscus.uniforms;
    const cisternRibGeo = new THREE.TorusGeometry(0.365, 0.014, 8, 22);
    const hatchGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.04, 14);
    const boosterGeo = new THREE.CylinderGeometry(0.068, 0.072, 0.18, 12);
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.32,
      metalness: 0.84,
    });
    const clearPipeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2f9f5,
      roughness: 0.1,
      clearcoat: 0.95,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const sightGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.68, 8);
    const sightMat = new THREE.MeshPhysicalMaterial({
      color: 0x5eead4,
      emissive: 0x0d9488,
      emissiveIntensity: 0.28,
      roughness: 0.15,
    });

    const plinth = new THREE.Mesh(plinthGeo, curbMat);
    plinth.position.set(cisternX, 0.04, cisternZ);

    this.cisternWaterMesh = new THREE.Mesh(cisternWaterGeo, this.cisternWaterMat);
    this.cisternWaterMesh.position.set(cisternX, 0.52, cisternZ);
    this.cisternWaterMesh.renderOrder = 2;
    this.cisternWaterTop = new THREE.Mesh(cisternTopGeo, cisternTopMat);
    this.cisternWaterTop.rotation.x = -Math.PI / 2;
    this.cisternWaterTop.position.set(cisternX, 0.96, cisternZ);
    this.cisternWaterTop.renderOrder = 3;

    const cistern = new THREE.Mesh(cisternGeo, cisternMat);
    cistern.position.set(cisternX, 0.54, cisternZ);
    cistern.renderOrder = 4;
    const hatch = new THREE.Mesh(hatchGeo, curbMat);
    hatch.position.set(cisternX, 1.02, cisternZ);
    const boosterPump = new THREE.Mesh(boosterGeo, steelMat);
    boosterPump.rotation.z = Math.PI / 2;
    boosterPump.position.set(cisternX - 0.36, 0.14, cisternZ + 0.34);
    propsGroup.add(plinth, this.cisternWaterMesh, this.cisternWaterTop, cistern, hatch, boosterPump);

    // Rising bubbles inside transparent rainwater cistern
    const cBubbleGeo = new THREE.SphereGeometry(0.016, 6, 6);
    const cBubbleMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.78,
    });
    for (let cb = 0; cb < 10; cb++) {
      const bm = new THREE.Mesh(cBubbleGeo, cBubbleMat);
      const angle = (cb / 10) * Math.PI * 2;
      const radius = 0.08 + (cb % 3) * 0.08;
      bm.position.set(
        cisternX + Math.cos(angle) * radius,
        0.18,
        cisternZ + Math.sin(angle) * radius,
      );
      bm.renderOrder = 3;
      propsGroup.add(bm);
      this.cisternBubbles.push({
        mesh: bm,
        angle,
        radius,
        phase: (cb * 0.17) % 1,
      });
    }

    [0.28, 0.54, 0.8].forEach((ry) => {
      const rib = new THREE.Mesh(cisternRibGeo, curbMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(cisternX, ry, cisternZ);
      propsGroup.add(rib);
    });

    const sightTube = new THREE.Mesh(sightGeo, sightMat);
    sightTube.position.set(cisternX - 0.37, 0.54, cisternZ);
    this.cisternSightMesh = sightTube;
    propsGroup.add(sightTube);

    // Transparent roof gutter downspout with streaming rain core & droplets
    this.downspoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(POLY_W + 0.03, POLY_H - 0.04, cisternZ),
      new THREE.Vector3(POLY_W + 0.35, POLY_H - 0.18, cisternZ),
      new THREE.Vector3(cisternX - 0.08, 1.02, cisternZ),
    ]);
    const downspoutGeo = new THREE.TubeGeometry(this.downspoutCurve, 16, 0.026, 10, false);
    const downspoutWaterGeo = new THREE.TubeGeometry(this.downspoutCurve, 16, 0.017, 8, false);
    this.downspoutFlowTex = createPipeFlowTexture(anisotropy, false);
    this.downspoutFlowTex.repeat.set(4, 1);
    this.downspoutWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      map: this.downspoutFlowTex,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4,
      roughness: 0.1,
      transparent: true,
      opacity: 0.2,
    });
    const downspoutWater = new THREE.Mesh(downspoutWaterGeo, this.downspoutWaterMat);
    downspoutWater.renderOrder = 3;
    const downspout = new THREE.Mesh(downspoutGeo, clearPipeMat);
    downspout.renderOrder = 4;
    propsGroup.add(downspoutWater, downspout);

    const dsDropGeo = new THREE.SphereGeometry(0.016, 6, 6);
    const dsDropMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.9,
    });
    for (let i = 0; i < 6; i++) {
      const dm = new THREE.Mesh(dsDropGeo, dsDropMat);
      dm.renderOrder = 3;
      propsGroup.add(dm);
      this.downspoutDrops.push({ mesh: dm, phase: i / 6 });
    }

    // Transparent booster discharge line feeding irrigation water into polyhouse pad edge
    this.boosterCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cisternX - 0.44, 0.14, cisternZ + 0.34),
      new THREE.Vector3(POLY_W + 0.16, 0.14, cisternZ + 0.34),
      new THREE.Vector3(POLY_W - 0.05, 0.08, cisternZ + 0.34),
    ]);
    const boosterPipeGeo = new THREE.TubeGeometry(this.boosterCurve, 12, 0.022, 8, false);
    const boosterWaterGeo = new THREE.TubeGeometry(this.boosterCurve, 12, 0.014, 8, false);
    this.boosterFlowTex = createPipeFlowTexture(anisotropy, false);
    this.boosterFlowTex.repeat.set(3, 1);
    this.boosterFlowMat = new THREE.MeshPhysicalMaterial({
      color: 0x5eead4,
      map: this.boosterFlowTex,
      emissive: 0x0d9488,
      emissiveIntensity: 0.45,
      roughness: 0.1,
      transparent: true,
      opacity: 0.88,
    });
    const boosterPipe = new THREE.Mesh(boosterPipeGeo, clearPipeMat);
    boosterPipe.renderOrder = 4;
    const boosterWater = new THREE.Mesh(boosterWaterGeo, this.boosterFlowMat);
    boosterWater.renderOrder = 3;
    propsGroup.add(boosterWater, boosterPipe);

    for (let i = 0; i < 4; i++) {
      const bp = new THREE.Mesh(dsDropGeo, dsDropMat);
      bp.renderOrder = 3;
      propsGroup.add(bp);
      this.boosterPulses.push({ mesh: bp, phase: i / 4 });
    }

    this.disposables.push(
      cisternWaterGeo,
      this.cisternWaterMat,
      cisternTopGeo,
      cisternTopMat,
      clearPipeMat,
      cBubbleGeo,
      cBubbleMat,
      downspoutWaterGeo,
      this.downspoutFlowTex,
      this.downspoutWaterMat,
      dsDropGeo,
      dsDropMat,
      boosterPipeGeo,
      boosterWaterGeo,
      this.boosterFlowTex,
      this.boosterFlowMat,
    );

    // 3. Monocrystalline Solar PV Microgrid Array + DC Conduit & Finned NEMA-4X Inverter (exterior rear-right)
    const pvCanvas = document.createElement('canvas');
    pvCanvas.width = 256;
    pvCanvas.height = 128;
    const pCtx = pvCanvas.getContext('2d')!;
    pCtx.fillStyle = '#0c1f3a';
    pCtx.fillRect(0, 0, 256, 128);
    pCtx.strokeStyle = '#60a5fa';
    pCtx.lineWidth = 1.5;
    for (let x = 0; x <= 256; x += 32) {
      pCtx.beginPath();
      pCtx.moveTo(x, 0);
      pCtx.lineTo(x, 128);
      pCtx.stroke();
    }
    for (let y = 0; y <= 128; y += 32) {
      pCtx.beginPath();
      pCtx.moveTo(0, y);
      pCtx.lineTo(256, y);
      pCtx.stroke();
    }
    const pvTex = new THREE.CanvasTexture(pvCanvas);
    pvTex.colorSpace = THREE.SRGBColorSpace;
    pvTex.anisotropy = anisotropy;

    const pvGroup = new THREE.Group();
    pvGroup.position.set(POLY_W + 1.0, 0, -2.0);

    const pvShadow = new THREE.Mesh(cisternShadowGeo, propShadowMat);
    pvShadow.rotation.x = -Math.PI / 2;
    pvShadow.position.set(0, 0.004, 0);
    pvShadow.scale.set(1.1, 1.3, 1);
    pvGroup.add(pvShadow);

    const pvPostGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.92, 8);
    [-0.35, 0.35].forEach((pz) => {
      const post = new THREE.Mesh(pvPostGeo, steelMat);
      post.position.set(0, 0.46, pz);
      post.castShadow = true;
      pvGroup.add(post);
    });

    const pvRack = new THREE.Group();
    pvRack.position.set(0, 0.94, 0);
    pvRack.rotation.z = -0.34;
    this.pvRackGroup = pvRack;
    const pvPanelGeo = new THREE.BoxGeometry(0.92, 0.032, 1.24);
    const pvCellMat = new THREE.MeshStandardMaterial({
      map: pvTex,
      roughness: 0.14,
      metalness: 0.56,
    });
    this.groundPvUniforms = attachSolarSiliconShader(pvCellMat, 'ground-solar-silicon-v1');
    const pvBorderGeo = new THREE.BoxGeometry(0.96, 0.026, 1.28);
    const pvRailGeo = new THREE.BoxGeometry(0.03, 0.03, 1.22);
    const pvPanel = new THREE.Mesh(pvPanelGeo, pvCellMat);
    pvPanel.position.y = 0.008;
    pvPanel.castShadow = true;
    const pvBorder = new THREE.Mesh(pvBorderGeo, steelMat);
    [-0.25, 0.25].forEach((rx) => {
      const rail = new THREE.Mesh(pvRailGeo, steelMat);
      rail.position.set(rx, -0.024, 0);
      pvRack.add(rail);
    });
    pvRack.add(pvBorder, pvPanel);
    pvGroup.add(pvRack);

    const inverterGeo = new THREE.BoxGeometry(0.18, 0.26, 0.12);
    const inverterMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.52,
    });
    const inverter = new THREE.Mesh(inverterGeo, inverterMat);
    inverter.position.set(-0.08, 0.56, 0);
    const conduitGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8);
    const conduit = new THREE.Mesh(conduitGeo, curbMat);
    conduit.position.set(-0.04, 0.78, 0);
    const statusLedGeo = new THREE.BoxGeometry(0.04, 0.018, 0.02);
    const statusLedMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
    this.pvLedMat = statusLedMat;
    const statusLed = new THREE.Mesh(statusLedGeo, statusLedMat);
    statusLed.position.set(-0.17, 0.62, 0);
    pvGroup.add(inverter, conduit, statusLed);
    propsGroup.add(pvGroup);

    // 4. Multi-Branched Organic Shelterbelt Windbreak Trees (InstancedMesh outside enlarged polyhouse perimeter)
    const treeCoords: Array<[number, number, number]> = [
      [-8.2, -7.2, 1.08],
      [-5.4, -7.6, 1.2],
      [-2.2, -7.8, 0.98],
      [1.2, -7.8, 1.15],
      [4.5, -7.6, 1.04],
      [7.8, -7.1, 1.18],
      [-8.6, -4.0, 0.96],
      [-8.8, -0.4, 1.1],
      [-8.5, 3.0, 0.98],
      [8.6, -4.2, 1.05],
      [8.8, -0.5, 0.98],
      [8.5, 3.4, 1.12],
    ];
    const realisticTrees = buildRealisticTreesInstanced(
      treeCoords,
      this.disposables,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.treeWindUniform = realisticTrees.windUniform;
    this.treePhotoUniforms = realisticTrees.photoUniforms;
    propsGroup.add(realisticTrees.group);

    // 5. External Plant Photosynthesis System (Hero Botanical Study Tree, Sunflowers, Photons, CO2/O2 & Xylem/Phloem)
    this.externalPhotoRig = buildExternalPhotosynthesisSystem({
      treeCoords,
      anisotropy: this.renderer.capabilities.getMaxAnisotropy(),
      disposables: this.disposables,
    });
    propsGroup.add(this.externalPhotoRig.group);
    // 6. Exterior Farm Yard, FPO Packhouse, Haul Road, Retention Pond & Micro-Fauna Details
    this.farmYardMicroRig = buildFarmYardMicroDetails({
      treeCoords,
      anisotropy: this.renderer.capabilities.getMaxAnisotropy(),
      disposables: this.disposables,
    });
    propsGroup.add(this.farmYardMicroRig.group);
    this.rootGroup.add(propsGroup);

    this.disposables.push(
      propShadowMat,
      cisternShadowGeo,
      hatchGeo,
      boosterGeo,
      pvRailGeo,
      conduitGeo,
      curbMat,
      curbLongGeo,
      curbSideGeo,
      plinthGeo,
      cisternGeo,
      cisternMat,
      cisternRibGeo,
      steelMat,
      sightGeo,
      sightMat,
      downspoutGeo,
      pvTex,
      pvPostGeo,
      pvPanelGeo,
      pvCellMat,
      pvBorderGeo,
      inverterGeo,
      inverterMat,
      statusLedGeo,
      statusLedMat,
    );
  }

  private buildSensorNodes(anisotropy: number) {
    const rodGeo = new THREE.CylinderGeometry(0.012, 0.01, 0.44, 10);
    const subRodGeo = new THREE.CylinderGeometry(0.01, 0.006, 1, 10);
    const collarGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.035, 12);
    const headGeo = new THREE.BoxGeometry(0.11, 0.04, 0.09);
    const oledGeo = new THREE.PlaneGeometry(0.16, 0.08);
    const beaconGeo = new THREE.SphereGeometry(0.036, 12, 10);
    const hitGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.56, 8);
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.035, 0.44, 0),
      new THREE.Vector3(0.075, 0.34, 0.02),
      new THREE.Vector3(0.055, 0.16, -0.015),
      new THREE.Vector3(0.04, 0.02, 0),
    ]);
    const cableGeo = new THREE.TubeGeometry(cableCurve, 10, 0.0045, 5, false);

    const rodMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.25,
      metalness: 0.85,
    });
    const subRodMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x0d9488,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.8,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x18201b,
      roughness: 0.42,
      metalness: 0.6,
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const ringGeo = new THREE.RingGeometry(0.09, 0.13, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.sensorSelectRing = new THREE.Mesh(ringGeo, ringMat);
    this.sensorSelectRing.rotation.x = -Math.PI / 2;
    this.sensorSelectRing.visible = false;
    this.sensorsGroup.add(this.sensorSelectRing);

    const tdrProngGeo = new THREE.CylinderGeometry(0.0038, 0.0028, 1.0, 6);
    const solarCapGeo = new THREE.BoxGeometry(0.092, 0.01, 0.072);
    const solarCapMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f2547,
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 1.0,
    });
    const probeAntGeo = new THREE.CylinderGeometry(0.0032, 0.0045, 0.17, 6);
    const probeGlandGeo = new THREE.CylinderGeometry(0.011, 0.012, 0.022, 8);
    const probeBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a44d,
      roughness: 0.28,
      metalness: 0.88,
    });
    const probeHoodGeo = new THREE.BoxGeometry(0.24, 0.008, 0.044);
    const probeAoGeo = new THREE.CircleGeometry(0.11, 18);
    probeAoGeo.rotateX(-Math.PI / 2);
    const probeAoMat = new THREE.MeshBasicMaterial({
      color: 0x070c09,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });

    SENSOR_NODE_SPECS.forEach((s) => {
      const g = new THREE.Group();
      g.position.set(s.pos[0], s.pos[1], s.pos[2]);

      const aoDisc = new THREE.Mesh(probeAoGeo, probeAoMat);
      aoDisc.position.y = 0.006;
      g.add(aoDisc);

      const rod = new THREE.Mesh(rodGeo, rodMat);
      rod.position.y = 0.22;
      g.add(rod);

      const cable = new THREE.Mesh(cableGeo, headMat);
      g.add(cable);

      // 3-prong stainless TDR rods attached to subRod (visible in Soil Cutaway / Moisture Map)
      const subRod = new THREE.Mesh(subRodGeo, subRodMat);
      subRod.renderOrder = 1;
      const prongL = new THREE.Mesh(tdrProngGeo, rodMat);
      prongL.position.set(-0.024, 0, 0);
      const prongR = new THREE.Mesh(tdrProngGeo, rodMat);
      prongR.position.set(0.024, 0, 0);
      subRod.add(prongL, prongR);
      g.add(subRod);

      const collar = new THREE.Mesh(collarGeo, headMat);
      collar.position.y = 0.04;
      g.add(collar);

      // IP67 brass cable gland at collar
      const gland = new THREE.Mesh(probeGlandGeo, probeBrassMat);
      gland.position.set(0.028, 0.068, 0);
      g.add(gland);

      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 0.45;
      head.rotation.x = 0.22;
      g.add(head);

      // Mini angled monocrystalline solar trickle-charge cap atop probe head
      const solarCap = new THREE.Mesh(solarCapGeo, solarCapMat);
      solarCap.position.set(0, 0.502, -0.008);
      solarCap.rotation.x = 0.28;
      g.add(solarCap);

      // LoRaWAN SMA whip antenna on probe head
      const ant = new THREE.Mesh(probeAntGeo, headMat);
      ant.position.set(0.048, 0.57, -0.025);
      const antNut = new THREE.Mesh(probeGlandGeo, probeBrassMat);
      antNut.scale.setScalar(0.65);
      antNut.position.set(0.048, 0.49, -0.025);
      g.add(ant, antNut);

      const oled = createProbeOledDisplay(oledGeo, anisotropy);
      oled.mesh.position.set(0, 0.515, 0.045);
      oled.mesh.rotation.x = -0.34;
      g.add(oled.mesh);

      // Anti-glare OLED polycarbonate sun hood
      const oledHood = new THREE.Mesh(probeHoodGeo, headMat);
      oledHood.position.set(0, 0.568, 0.042);
      oledHood.rotation.x = -0.22;
      g.add(oledHood);

      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xfb923c,
        emissive: 0xfb923c,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.1,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(0, 0.49, -0.028);
      g.add(beacon);

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.y = 0.28;
      hitMesh.userData.sensorId = s.id;
      g.add(hitMesh);

      this.sensorsGroup.add(g);
      this.sensors.push({
        id: s.id,
        label: s.label,
        zone: s.zone,
        group: g,
        beacon,
        hitMesh,
        basePos: s.pos,
        subRod,
        oled,
        depthCm: s.depthCm,
      });
      this.disposables.push(beaconMat, oled.texture, oled.material);
    });

    this.rootGroup.add(this.sensorsGroup);
    this.disposables.push(
      rodGeo,
      subRodGeo,
      tdrProngGeo,
      solarCapGeo,
      solarCapMat,
      probeAntGeo,
      probeGlandGeo,
      probeBrassMat,
      probeHoodGeo,
      probeAoGeo,
      probeAoMat,
      collarGeo,
      headGeo,
      cableGeo,
      oledGeo,
      beaconGeo,
      hitGeo,
      rodMat,
      subRodMat,
      headMat,
      hitMat,
      ringGeo,
      ringMat,
    );
  }

  public updatePhysics(physics: PhysicsSnapshot, nextState: SimulationState) {
    this.physics = physics;
    this.simState = { ...nextState };
    this.applySimulationState(this.simState);
  }

  private applySimulationState(state: SimulationState) {
    const profile = SOIL_PROFILES[state.soilType];
    const sliceRatio = state.depth / 60;
    const totalDepth = 0.22 + sliceRatio * 0.62;
    this.currentSoilTotalDepth = totalDepth;
    const [rTop, rLoam, rSub] = profile.horizonRatios;
    const hSub = totalDepth * rSub;
    const hLoam = totalDepth * rLoam;
    const hTop = totalDepth * rTop;

    if (this.activeSoilTextureType !== state.soilType) {
      const texSet = this.getSoilTextures(state.soilType);
      this.organicCapMat.map = texSet.organicCapMap;
      this.organicCapMat.normalMap = texSet.normalMap;
      this.organicCapMat.roughnessMap = texSet.roughnessMap;
      this.topsoilMat.map = texSet.topsoilMap;
      this.topsoilMat.normalMap = texSet.normalMap;
      this.topsoilMat.roughnessMap = texSet.roughnessMap;
      this.loamMat.map = texSet.loamMap;
      this.loamMat.normalMap = texSet.normalMap;
      this.loamMat.roughnessMap = texSet.roughnessMap;
      this.subsoilMat.map = texSet.subsoilMap;
      this.subsoilMat.normalMap = texSet.normalMap;
      this.subsoilMat.roughnessMap = texSet.roughnessMap;
      this.bedrockMat.map = texSet.bedrockMap;
      this.bedrockMat.normalMap = texSet.normalMap;
      this.bedrockMat.roughnessMap = texSet.roughnessMap;
      this.organicCapMat.needsUpdate = true;
      this.topsoilMat.needsUpdate = true;
      this.loamMat.needsUpdate = true;
      this.subsoilMat.needsUpdate = true;
      this.bedrockMat.needsUpdate = true;

      (this.plaqueTop.material as THREE.MeshBasicMaterial).map = texSet.horizonPlaqueMaps.topsoil;
      (this.plaqueLoam.material as THREE.MeshBasicMaterial).map = texSet.horizonPlaqueMaps.loam;
      (this.plaqueSub.material as THREE.MeshBasicMaterial).map = texSet.horizonPlaqueMaps.subsoil;
      (this.plaqueBedrock.material as THREE.MeshBasicMaterial).map = texSet.horizonPlaqueMaps.bedrock;
      (this.plaqueTop.material as THREE.MeshBasicMaterial).needsUpdate = true;
      (this.plaqueLoam.material as THREE.MeshBasicMaterial).needsUpdate = true;
      (this.plaqueSub.material as THREE.MeshBasicMaterial).needsUpdate = true;
      (this.plaqueBedrock.material as THREE.MeshBasicMaterial).needsUpdate = true;
      this.activeSoilTextureType = state.soilType;
    }

    const isCutawayOrMoisture = state.mode === 'soil' || state.mode === 'moisture';
    const seamGap = isCutawayOrMoisture ? 0.005 : 0;
    const hOrganic = Math.min(0.026, hTop * 0.22);

    this.organicCapMesh.scale.y = hOrganic;
    this.organicCapMesh.position.y = -hOrganic * 0.5 + 0.001;

    this.topsoilMesh.scale.y = hTop - seamGap;
    this.topsoilMesh.position.y = -hTop / 2;

    this.loamMesh.scale.y = hLoam - seamGap;
    this.loamMesh.position.y = -hTop - hLoam / 2 - seamGap;

    this.subsoilMesh.scale.y = hSub - seamGap;
    this.subsoilMesh.position.y = -hTop - hLoam - hSub / 2 - seamGap * 2;

    const bedrockTopY = -totalDepth - seamGap * 2;
    this.bedrockMesh.scale.y = 0.095;
    this.bedrockMesh.position.y = bedrockTopY - 0.045;

    this.horizonSeamTop.position.y = -hTop - seamGap * 0.5;
    this.horizonSeamMid.position.y = -hTop - hLoam - seamGap * 1.5;
    this.horizonSeamBot.position.y = bedrockTopY;
    this.horizonSeamTop.visible = isCutawayOrMoisture;
    this.horizonSeamMid.visible = isCutawayOrMoisture;
    this.horizonSeamBot.visible = isCutawayOrMoisture;

    this.drainPipesGroup.position.y = -hTop - hLoam - hSub * 0.72 - seamGap * 2;

    this.soilEdgeLines.scale.y = totalDepth + seamGap * 2 + 0.09;
    this.soilEdgeLines.position.y = -(totalDepth + seamGap * 2 + 0.09) / 2;

    this.rulerPlate.scale.y = totalDepth;
    this.rulerPlate.position.y = -totalDepth / 2;

    this.plaqueTop.visible = isCutawayOrMoisture;
    this.plaqueLoam.visible = isCutawayOrMoisture;
    this.plaqueSub.visible = isCutawayOrMoisture;
    this.plaqueBedrock.visible = isCutawayOrMoisture;
    if (isCutawayOrMoisture) {
      this.plaqueTop.position.y = Math.max(-0.08, -hTop * 0.5);
      this.plaqueLoam.position.y = Math.min(this.plaqueTop.position.y - 0.14, -hTop - hLoam * 0.5);
      this.plaqueSub.position.y = Math.min(
        this.plaqueLoam.position.y - 0.14,
        -hTop - hLoam - hSub * 0.5,
      );
      this.plaqueBedrock.position.y = Math.min(
        this.plaqueSub.position.y - 0.14,
        bedrockTopY - 0.045,
      );
    }

    if (Math.abs(this.lastClastsDepth - totalDepth) > 0.0005) {
      this.lastClastsDepth = totalDepth;
      for (let i = 0; i < this.soilClastsBase.length; i++) {
        const c = this.soilClastsBase[i];
        _dummyObj.position.set(c.x, -c.normY * totalDepth, c.z);
        _dummyObj.rotation.set(c.rot, c.rot * 0.7, c.rot * 0.4);
        _dummyObj.scale.set(c.sx, c.sy, c.sz);
        _dummyObj.updateMatrix();
        this.soilClastsMesh.setMatrixAt(i, _dummyObj.matrix);
      }
      this.soilClastsMesh.instanceMatrix.needsUpdate = true;

      if (this.soilEcologyRig) {
        const mBase = this.soilEcologyRig.macroporeBase;
        for (let i = 0; i < mBase.length; i++) {
          const m = mBase[i];
          _dummyObj.position.set(m.x, -m.normY * totalDepth, m.z);
          _dummyObj.rotation.set(m.rotX, 0, m.rotZ);
          _dummyObj.scale.set(m.rad, m.len * (0.65 + totalDepth * 0.8), m.rad);
          _dummyObj.updateMatrix();
          this.soilEcologyRig.macroporesMesh.setMatrixAt(i, _dummyObj.matrix);
        }
        this.soilEcologyRig.macroporesMesh.instanceMatrix.needsUpdate = true;

        const lBase = this.soilEcologyRig.litterBase;
        for (let i = 0; i < lBase.length; i++) {
          const l = lBase[i];
          _dummyObj.position.set(l.x, -l.normY * totalDepth, l.z);
          _dummyObj.rotation.set(0, l.rotY, l.rotZ);
          _dummyObj.scale.set(l.sx, l.sy, l.sz);
          _dummyObj.updateMatrix();
          this.soilEcologyRig.litterMesh.setMatrixAt(i, _dummyObj.matrix);
        }
        this.soilEcologyRig.litterMesh.instanceMatrix.needsUpdate = true;
      }
    }

    const isNft = state.modelId === 'hydroponic-nft';
    const isStrawberry = state.modelId === 'strawberry-cocopeat';
    const isSoilless = isNft || isStrawberry;
    this.soilGroup.visible = !isSoilless;
    this.moisturePlumesGroup.visible = !isSoilless;
    this.drainPipesGroup.visible = !isSoilless;
    this.raisedBedsGroup.visible = state.modelId === 'polyhouse-drip';
    this.tomatoPlantsGroup.visible = state.modelId === 'polyhouse-drip';

    if (this.strawberryRig) {
      this.strawberryRig.racksGroup.visible = isStrawberry;
      this.strawberryRig.plantsGroup.visible = isStrawberry;
      this.strawberryRig.rootsGroup.visible = isStrawberry && state.showRoots;
    }

    this.nftChannelsGroup.visible = isNft;
    this.lettucePlantsGroup.visible = isNft;

    this.furrowBedsGroup.visible = state.modelId === 'open-furrow';
    this.pepperPlantsGroup.visible = state.modelId === 'open-furrow';
    this.dripPipesGroup.visible = !isStrawberry;
    if (isNft) {
      this.dripPipesGroup.position.set(0.105, 0.015, 0);
    } else if (state.modelId === 'open-furrow') {
      this.dripPipesGroup.position.set(0, 0.038, 0);
    } else {
      this.dripPipesGroup.position.set(0, 0, 0);
    }

    if (this.prevModelId !== state.modelId || !state.showSensors) {
      if (this.prevModelId !== state.modelId || this.hoveredSensorId) {
        this.hoveredSensorId = null;
        this.hoveredPlantId = null;
        this.hoverRing.visible = false;
        this.renderer.domElement.style.cursor = 'grab';
      }
      this.prevModelId = state.modelId;
    }

    const probeReadings = computeProbeReadings(this.physics, state);
    this.sensors.forEach((s, idx) => {
      if (isNft) {
        s.group.position.set(s.basePos[0] + 0.24, 0.08, s.basePos[2]);
        s.subRod.visible = false;
      } else if (isStrawberry) {
        // Seat substrate probes cleanly inside the elevated coco-peat grow slabs on the tabletop gutters
        s.group.position.set(s.basePos[0] + 0.04, 0.985, s.basePos[2]);
        s.subRod.visible = false;
      } else {
        const ridgeY = state.modelId === 'open-furrow' ? 0.1 : 0.09;
        s.group.position.set(s.basePos[0], ridgeY, s.basePos[2]);
        const rodDepth = (s.depthCm / 60) * totalDepth;
        s.subRod.visible = isCutawayOrMoisture;
        s.subRod.scale.y = rodDepth;
        s.subRod.position.y = -ridgeY - rodDepth / 2;
      }
      const reading = probeReadings[idx];
      if (reading && state.showSensors) {
        s.oled.update(
          s.id,
          s.depthCm,
          reading.moisturePct,
          reading.ecDsM,
          reading.tempC,
          this.selectedSensorId === s.id,
          {
            matricKpa: reading.matricKpa,
            rootOxygenPct: this.physics.rootOxygenPct,
            status: reading.status,
            optMinPct: reading.optimalMinPct,
            optMaxPct: reading.optimalMaxPct,
            sparkline: reading.sparkline,
            batteryPct: reading.batteryPct,
            isDay: this.lastIsDay,
          },
        );
      }
    });

    // Real-time continuous diurnal solar elevation, sky dome, and greenhouse microclimate lighting
    const climate = this.physics.climate;
    const sunElevRad = THREE.MathUtils.degToRad(climate.solarElevationDeg);
    const sunHourNorm = ((climate.solarHour - 6) / 12) * Math.PI; // 0 at sunrise, PI at sunset
    const sunDayFactor = THREE.MathUtils.clamp(Math.sin(Math.max(0, Math.min(Math.PI, sunHourNorm))), 0, 1);
    const isDay = climate.solarElevationDeg > -2;
    const sunAzimuthX = -Math.cos(sunHourNorm);
    const sunY = Math.sin(sunElevRad);
    const sunZ = 0.42;

    if (isDay) {
      _vec3A.set(sunAzimuthX, Math.max(0.08, sunY), sunZ).normalize();
      this.keyLight.position.copy(_vec3A).multiplyScalar(12);
      const goldenFactor = Math.pow(1 - sunDayFactor, 1.8);
      this.keyLight.color.setRGB(1.0, 0.96 - goldenFactor * 0.24, 0.9 - goldenFactor * 0.46);
    } else {
      // Cool nocturnal moon arc opposite sun
      _vec3A.set(-0.45, 0.62, -0.52).normalize();
      this.keyLight.position.set(4.5, 7.5, 4.2);
      this.keyLight.color.setHex(0xb8d4f4);
    }

    const cloudCoverFrac = THREE.MathUtils.clamp((climate.cloudCoverPct ?? 14) / 100, 0, 1);
    const isRaining = (climate.rainMmHr ?? 0) > 0;
    const weatherDim = 1 - cloudCoverFrac * (isRaining ? 0.56 : 0.36);
    const shadeFactor =
      climate.shadeActive && !climate.thermalBlanketActive ? 0.76 : 1.0;

    this.lastCelestialDir.copy(_vec3A);
    this.lastCloudCoverFrac = cloudCoverFrac;
    this.celestialRig.update({
      sunDir: _vec3A,
      solarHour: climate.solarHour,
      solarElevationDeg: climate.solarElevationDeg,
      seasonId: state.seasonId ?? 'summer',
      isDay,
      sunDayFactor,
      cloudCoverFrac,
      elapsed: this.simAnimTime,
    });

    this.skyMat.uniforms.uSunDir.value.copy(_vec3A);
    this.skyMat.uniforms.uSunStrength.value = isDay ? 0.35 + sunDayFactor * 0.85 : 0.0;
    this.skyMat.uniforms.uStarStrength.value = isDay ? 0.0 : 0.85;
    this.skyMat.uniforms.uCloudCover.value = cloudCoverFrac;
    this.skyMat.uniforms.uRainDim.value = isRaining ? 1.0 : 0.0;

    // Sky horizon & zenith colors smoothly transition night -> dawn/dusk -> daylight -> storm grey
    const zenithNight = 0x0b1215;
    const zenithDay = 0x24557a;
    const horizonNight = 0x131b17;
    const horizonGolden = 0x9c6442;
    const horizonDay = 0x4f756d;
    const overcastTone = 0x2a3538;
    const twilightMix = isDay ? Math.pow(1 - sunDayFactor, 2.2) * (1 - cloudCoverFrac * 0.75) : 0;

    this.skyMat.uniforms.uZenithColor.value
      .setHex(zenithNight)
      .lerp(_colorTmp.setHex(zenithDay), sunDayFactor)
      .lerp(_colorTmp.setHex(overcastTone), cloudCoverFrac * (isRaining ? 0.72 : 0.42));
    this.skyMat.uniforms.uHorizonColor.value
      .setHex(horizonNight)
      .lerp(_colorTmp.setHex(horizonDay), sunDayFactor)
      .lerp(_colorTmp.setHex(horizonGolden), twilightMix * 0.65)
      .lerp(_colorTmp.setHex(overcastTone), cloudCoverFrac * (isRaining ? 0.75 : 0.45));

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.skyMat.uniforms.uHorizonColor.value);
      // Upgrade #10 (Aerial Perspective): Atmospheric haze density breathes with humidity, fogger mist, rain & twilight
      const humHaze = THREE.MathUtils.clamp((climate.rhPct - 58) / 42, 0, 1) * 0.0055;
      const rainHaze = isRaining ? 0.0068 : 0.0;
      const mistHaze = climate.foggerActive ? 0.0022 : 0.0;
      const duskHaze = twilightMix * 0.0032;
      this.scene.fog.density = 0.0088 + humHaze + rainHaze + mistHaze + duskHaze;
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.skyMat.uniforms.uHorizonColor.value);
    }

    this.hemiLight.intensity = (0.54 + sunDayFactor * 0.66) * shadeFactor * (0.85 + 0.15 * weatherDim);
    this.hemiLight.groundColor
      .setHex(0x16221c)
      .lerp(_colorTmp.setHex(0x47613a), sunDayFactor)
      .lerp(_colorTmp.setHex(0x6e4f2f), twilightMix * 0.35);
    this.keyLight.intensity = (1.1 + sunDayFactor * 1.65) * shadeFactor * weatherDim;
    this.fillLight.intensity = (0.42 + sunDayFactor * 0.34) * (0.82 + 0.18 * weatherDim);
    this.rimLight.intensity = 1.05 - sunDayFactor * 0.45;

    if (this.rainLines) {
      this.rainLines.visible = isRaining;
    }
    if (this.co2StatusMat) {
      const dosingOn = Boolean(climate.co2DosingActive);
      const wasted = dosingOn && (climate.ventOpen || climate.fansActive);
      this.co2StatusMat.color.setHex(wasted ? 0xfb923c : 0x5eead4);
      this.co2StatusMat.emissive.setHex(wasted ? 0xfb923c : 0x5eead4);
      this.co2StatusMat.emissiveIntensity = dosingOn ? 1.85 : 0.08;
    }

    // Upgrade #1: Dynamic Time-of-Day Sky IBL Reflections (live PMREM sky-dome tracking sun/clouds/night grow-lights)
    if (this.dynamicSkyIbl?.isEnabled()) {
      this.dynamicSkyIbl.update(this.scene, {
        zenithColor: this.skyMat.uniforms.uZenithColor.value,
        horizonColor: this.skyMat.uniforms.uHorizonColor.value,
        sunDir: _vec3A,
        sunDayFactor,
        cloudCoverFrac,
        isDay,
        growLightActive: climate.growLightActive,
        isRaining,
      });
    } else {
      const nextEnvPhase: 'day' | 'golden' | 'overcast' | 'night' = !isDay
        ? 'night'
        : cloudCoverFrac > 0.62 || isRaining
          ? 'overcast'
          : sunDayFactor < 0.35
            ? 'golden'
            : 'day';
      if (nextEnvPhase !== this.activeEnvPhase && this.envMaps[nextEnvPhase]) {
        this.activeEnvPhase = nextEnvPhase;
        this.scene.environment = this.envMaps[nextEnvPhase];
      }
    }
    this.lastSunDayFactor = sunDayFactor;
    this.lastIsDay = isDay;
    this.waterSkyColor
      .copy(this.skyMat.uniforms.uZenithColor.value)
      .lerp(this.skyMat.uniforms.uHorizonColor.value, 0.45);
    if (this.scene.environment) {
      this.scene.environmentIntensity = (isDay ? 0.58 + sunDayFactor * 0.36 : 0.46) * shadeFactor * weatherDim;
    }

    // Physically motivated solar-elevation exposure modulation (crisp midday -> warm golden -> cinematic night)
    const targetExposure = !isDay
      ? climate.growLightActive
        ? 1.14
        : 1.09
      : THREE.MathUtils.lerp(1.07, 0.99, sunDayFactor) * (1.0 - cloudCoverFrac * 0.04);
    this.renderer.toneMappingExposure = targetExposure;

    this.growStripMat.emissiveIntensity = climate.growLightActive ? (isDay ? 1.55 : 2.25) : 0.0;
    this.growSpotLight.intensity = climate.growLightActive ? (isDay ? 1.5 : 2.85) : 0.0;
    this.ledConesGroup.visible = climate.growLightActive && state.mode === 'polyhouse' && state.modelId !== 'open-furrow';
    this.ledConeMat.uniforms.uOpacity.value = climate.growLightActive ? (isDay ? 0.042 : 0.078) : 0.0;

    // Duplicate cone sunbeams disabled (superseded by single soft Fresnel sun-shaft shader in cinematicGraphics3D)
    const showSunBeams =
      isDay &&
      sunDayFactor > 0.28 &&
      !climate.shadeActive &&
      cloudCoverFrac < 0.52 &&
      state.mode === 'polyhouse';
    this.sunBeamsGroup.visible = false;

    this.rootsGroup.visible = state.showRoots && !isStrawberry;
    if (isNft) {
      this.rootsGroup.position.y = 0.152;
      this.rootsGroup.scale.y = 0.14 + this.physics.growthProgress * 0.1;
    } else if (!isStrawberry) {
      const rootRatio = THREE.MathUtils.clamp(this.physics.activeRootDepthCm / 55, 0.25, 1.08);
      const maxFit = totalDepth * 1.45;
      this.rootsGroup.position.y = 0;
      this.rootsGroup.scale.y = Math.min(maxFit, (0.38 + sliceRatio * 0.78) * rootRatio);
    }

    this.sensorsGroup.visible = state.showSensors;

    const showPolyhouse =
      state.mode === 'polyhouse' && state.modelId !== 'open-furrow';
    this.polyhouseGroup.visible = showPolyhouse;
    this.trellisWiresGroup.visible = showPolyhouse && state.modelId === 'polyhouse-drip';
    // Raw fogger dots, box airflow bars, and sphere mist haze superseded by silky GLSL shader vapour
    this.foggerGroup.visible = false;
    this.airflowGroup.visible = false;
    this.padWaterGroup.visible = showPolyhouse && climate.fansActive;
    if (this.padWetFilmMat) {
      this.padWetFilmMat.uniforms.uActive.value = showPolyhouse && climate.fansActive ? 1.0 : 0.0;
    }
    this.ventPlumesGroup.visible = false;
    this.nftWaterMat.emissiveIntensity = this.physics.irrigationActive ? 0.44 : 0.16;
    this.nftBubblesGroup.visible = isNft && this.physics.irrigationActive;

    // Subtle sunlit dust motes (bright clear daylight only) & fertigation A/B micro-bubbles
    if (this.atmosphereRig) {
      this.atmosphereRig.dustPoints.visible = showSunBeams && showPolyhouse;
      this.atmosphereRig.mistHazeGroup.visible = false;
      this.atmosphereRig.tankBubblesGroup.visible = showPolyhouse && this.physics.irrigationActive;
    }

    // Polyfilm roof condensation micro-beading, gravity trickles & optical fogging driven by condensationGhr
    const condFrac = THREE.MathUtils.clamp((climate.condensationGhr ?? 0) / 14, 0, 1);
    this.glazingMat.opacity = 0.13 + condFrac * 0.14;
    this.glazingMat.roughness = 0.16 + condFrac * 0.22;
    this.glazingMat.clearcoatRoughness = 0.14 - condFrac * 0.06;
    if (this.glazingCondUniforms) {
      this.glazingCondUniforms.uCondensation.value = condFrac;
      this.glazingCondUniforms.uWindSpeed.value = climate.windMs ?? 2.2;
    }
    this.foliageMat.roughness =
      climate.foggerActive || climate.rhPct >= 82 || condFrac > 0.3 || (isRaining && state.modelId === 'open-furrow')
        ? 0.22
        : 0.56;

    // Exterior Rainwater Cistern internal water column, sight-gauge & Solar PV Inverter status LED
    const levelFrac = THREE.MathUtils.clamp(this.physics.cisternLevelPct / 100, 0.08, 1.0);
    if (this.cisternSightMesh) {
      this.cisternSightMesh.scale.y = levelFrac;
      this.cisternSightMesh.position.y = 0.2 + 0.34 * levelFrac;
    }
    if (this.cisternWaterMesh && this.cisternWaterTop) {
      const waterH = 0.88 * levelFrac;
      this.cisternWaterMesh.scale.y = levelFrac;
      this.cisternWaterMesh.position.y = 0.08 + waterH * 0.5;
      this.cisternWaterTop.position.y = 0.08 + waterH;
    }
    if (this.sumpWaterMesh) {
      const sumpFrac = THREE.MathUtils.clamp(this.physics.subsoilVwc / 45, 0.25, 0.96);
      this.sumpWaterMesh.scale.y = sumpFrac;
      this.sumpWaterMesh.position.y = 0.015 + 0.19 * sumpFrac * 0.5;
    }
    if (this.tankALiquidMesh && this.tankBLiquidMesh && this.tankATopMesh && this.tankBTopMesh) {
      const fertFrac = THREE.MathUtils.clamp(0.45 + levelFrac * 0.45, 0.35, 0.92);
      const colH = 0.38 * fertFrac;
      this.tankALiquidMesh.scale.y = fertFrac;
      this.tankBLiquidMesh.scale.y = fertFrac;
      this.tankALiquidMesh.position.y = 0.03 + colH * 0.5;
      this.tankBLiquidMesh.position.y = 0.03 + colH * 0.5;
      this.tankATopMesh.position.y = 0.03 + colH;
      this.tankBTopMesh.position.y = 0.03 + colH;
    }
    if (this.dripFlowMat) {
      this.dripFlowMat.opacity = this.physics.irrigationActive ? 0.9 : 0.32;
      this.dripFlowMat.emissiveIntensity = this.physics.irrigationActive ? 0.48 : 0.08;
    }
    if (this.manifoldFlowMat) {
      this.manifoldFlowMat.opacity = this.physics.irrigationActive ? 0.9 : 0.34;
      this.manifoldFlowMat.emissiveIntensity = this.physics.irrigationActive ? 0.45 : 0.08;
    }
    if (this.feedFlowMat) {
      this.feedFlowMat.opacity = this.physics.irrigationActive ? 0.9 : 0.3;
      this.feedFlowMat.emissiveIntensity = this.physics.irrigationActive ? 0.45 : 0.08;
    }
    if (this.boosterFlowMat) {
      this.boosterFlowMat.opacity = this.physics.irrigationActive ? 0.9 : 0.28;
      this.boosterFlowMat.emissiveIntensity = this.physics.irrigationActive ? 0.45 : 0.08;
    }
    if (this.sumpHeaderFlowMat) {
      this.sumpHeaderFlowMat.opacity = this.physics.irrigationActive ? 0.88 : 0.28;
    }
    if (this.downspoutWaterMat) {
      this.downspoutWaterMat.opacity = isRaining ? 0.86 : 0.14;
      this.downspoutWaterMat.emissiveIntensity = isRaining ? 0.45 : 0.04;
    }
    if (this.pvLedMat) {
      this.pvLedMat.color.setHex(
        this.physics.solarKw >= this.physics.powerDrawKw ? 0x5eead4 : 0xfb923c,
      );
    }

    const soilOpacity = state.mode === 'moisture' ? 0.3 : state.mode === 'soil' ? 0.42 : 1.0;
    const transparentChanged = this.prevSoilTransparent !== isCutawayOrMoisture;

    [this.organicCapMat, this.topsoilMat, this.loamMat, this.subsoilMat].forEach((mat) => {
      mat.opacity = soilOpacity;
      if (transparentChanged) {
        mat.transparent = isCutawayOrMoisture;
        mat.depthWrite = !isCutawayOrMoisture;
        mat.needsUpdate = true;
      }
    });

    this.soilTopCapMat.opacity = isCutawayOrMoisture ? 0.45 : 1.0;
    if (transparentChanged) {
      this.soilTopCapMat.transparent = isCutawayOrMoisture;
      this.soilTopCapMat.depthWrite = !isCutawayOrMoisture;
      this.soilTopCapMat.needsUpdate = true;
      this.prevSoilTransparent = isCutawayOrMoisture;
    }

    // Real simulated wetness per horizon (0 = PWP, 1 = Saturation)
    const topWet = THREE.MathUtils.clamp(
      (this.physics.topsoilVwc - profile.pwpPct) / (profile.satPct - profile.pwpPct),
      0,
      1,
    );
    const loamWet = THREE.MathUtils.clamp(
      (this.physics.loamVwc - profile.pwpPct) / (profile.satPct - profile.pwpPct),
      0,
      1,
    );
    const subWet = THREE.MathUtils.clamp(
      (this.physics.subsoilVwc - profile.pwpPct) / (profile.satPct - profile.pwpPct),
      0,
      1,
    );

    if (state.mode === 'moisture') {
      this.organicCapMat.color.setRGB(0.08, 0.24 + topWet * 0.22, 0.24 + topWet * 0.2);
      this.topsoilMat.color.setRGB(0.06, 0.25 + topWet * 0.3, 0.28 + topWet * 0.25);
      this.loamMat.color.setRGB(0.05, 0.2 + loamWet * 0.28, 0.24 + loamWet * 0.26);
      this.subsoilMat.color.setRGB(0.08, 0.14 + subWet * 0.2, 0.18 + subWet * 0.22);
      this.bedrockMat.color.setHex(0x64748b);
      this.soilTopCapMat.color.setHex(0x115e59);
      this.soilEdgeMat.color.setHex(0x5eead4);
      this.soilEdgeMat.opacity = 0.88;
      this.plumeOuterMat.opacity = 0.12 + loamWet * 0.22;
      this.plumeMat.opacity = 0.28 + loamWet * 0.44;
      this.plumeMat.emissiveIntensity = 0.45 + loamWet * 0.65;
      this.plumeCoreMat.opacity = 0.42 + topWet * 0.45;
      this.plumeCoreMat.emissiveIntensity = 0.68 + topWet * 0.55;
    } else {
      // Wet soil darkens naturally compared to dry soil
      this.organicCapMat.color.setScalar(1.02 - topWet * 0.36);
      this.topsoilMat.color.setScalar(1.05 - topWet * 0.38);
      this.loamMat.color.setScalar(1.05 - loamWet * 0.35);
      this.subsoilMat.color.setScalar(1.02 - subWet * 0.3);
      this.bedrockMat.color.setScalar(0.96 - subWet * 0.16);
      this.soilTopCapMat.color.setHex(0x23382d);
      this.soilEdgeMat.color.setHex(state.mode === 'soil' ? 0xa7c4b5 : 0x5eead4);
      this.soilEdgeMat.opacity = state.mode === 'soil' ? 0.65 : 0.42;
      this.plumeOuterMat.opacity = (state.mode === 'soil' ? 0.08 : 0.04) + loamWet * 0.14;
      this.plumeMat.opacity = (state.mode === 'soil' ? 0.18 : 0.1) + loamWet * 0.28;
      this.plumeMat.emissiveIntensity = 0.22 + loamWet * 0.25;
      this.plumeCoreMat.opacity = (state.mode === 'soil' ? 0.34 : 0.18) + topWet * 0.32;
      this.plumeCoreMat.emissiveIntensity = 0.42 + topWet * 0.35;
    }

    // 3-Shell Volumetric Wetting Bulbs: Sandy = deep/narrow carrot, Clay = wide/shallow onion
    const pulseBoost = this.physics.irrigationActive ? 1.07 : 1.0;
    const plumeScaleXZ = (0.45 + loamWet * 0.72) * profile.lateralSpread * pulseBoost;
    const plumeScaleY =
      ((0.32 + (loamWet * 0.55 + subWet * 0.35)) / Math.sqrt(profile.lateralSpread)) *
      (0.65 + sliceRatio * 0.55) *
      pulseBoost;
    this.moistureOuterPlumes.forEach((outer) => {
      outer.scale.set(plumeScaleXZ * 1.08, plumeScaleY * 1.06, plumeScaleXZ * 1.08);
      outer.position.y = -Math.min(totalDepth * 0.54, 0.09 + plumeScaleY * 0.25);
    });
    this.moisturePlumes.forEach((plume) => {
      plume.scale.set(plumeScaleXZ, plumeScaleY, plumeScaleXZ);
      plume.position.y = -Math.min(totalDepth * 0.48, 0.07 + plumeScaleY * 0.21);
    });
    this.moistureCorePlumes.forEach((core) => {
      core.scale.set(plumeScaleXZ * 0.86, plumeScaleY * 0.9, plumeScaleXZ * 0.86);
      core.position.y = -Math.min(totalDepth * 0.36, 0.05 + plumeScaleY * 0.13);
    });

    // Animated GLSL perched water table & upward-wicking capillary fringe inside B2 Subsoil
    const perchedFrac = THREE.MathUtils.clamp(
      (this.physics.subsoilVwc - profile.fcPct * 0.9) /
        Math.max(1, profile.satPct - profile.fcPct * 0.9),
      0,
      1,
    );
    this.waterTableMesh.visible = !isSoilless && isCutawayOrMoisture && perchedFrac > 0.06;
    if (this.waterTableMesh.visible) {
      this.waterTableMesh.position.y = bedrockTopY + 0.02 + perchedFrac * (hSub * 0.82);
      this.waterTableMat.uniforms.uOpacity.value = 0.28 + perchedFrac * 0.48;
      this.waterTableMat.uniforms.uLevel.value = perchedFrac;
    }

    // Update spatial moisture heatmap, dry clay Voronoi cracking, capillary fringe, salinity & thermal overlay uniforms
    const heatmapActive = state.mode === 'moisture' ? 1.0 : 0.0;
    const soilMode = this.scientificOverlays.soilOverlayMode ?? 'moisture';
    const overlayModeNum =
      soilMode === 'thermal'
        ? 3.0
        : soilMode === 'salinity'
          ? 2.0
          : heatmapActive;
    const ecSaltFrac =
      THREE.MathUtils.clamp((this.physics.topsoilEc - 2.0) / 1.6, 0, 1) * (1 - topWet * 0.85);
    const clayCrackVal =
      state.soilType === 'clay-loam'
        ? THREE.MathUtils.clamp(Math.pow(1 - topWet, 1.35), 0, 1)
        : 0.0;
    const capFringeVal = this.waterTableMesh.visible ? perchedFrac : 0.0;

    this.topsoilShaderUniforms.uWet.value = topWet;
    this.topsoilShaderUniforms.uSpread.value = profile.lateralSpread;
    this.topsoilShaderUniforms.uModeHeatmap.value = heatmapActive;
    this.topsoilShaderUniforms.uOverlayMode.value = overlayModeNum;
    this.topsoilShaderUniforms.uSalinity.value = ecSaltFrac;
    this.topsoilShaderUniforms.uClayCrack.value = clayCrackVal;

    this.loamShaderUniforms.uWet.value = loamWet;
    this.loamShaderUniforms.uSpread.value = profile.lateralSpread;
    this.loamShaderUniforms.uModeHeatmap.value = heatmapActive;
    this.loamShaderUniforms.uOverlayMode.value = overlayModeNum;
    this.loamShaderUniforms.uSalinity.value = THREE.MathUtils.clamp((this.physics.ecDsM - 1.5) / 2.2, 0, 1);
    this.loamShaderUniforms.uClayCrack.value = clayCrackVal * 0.55;
    this.loamShaderUniforms.uCapillaryFringe.value = capFringeVal;

    this.subsoilShaderUniforms.uWet.value = subWet;
    this.subsoilShaderUniforms.uSpread.value = profile.lateralSpread;
    this.subsoilShaderUniforms.uModeHeatmap.value = heatmapActive;
    this.subsoilShaderUniforms.uOverlayMode.value = overlayModeNum;
    this.subsoilShaderUniforms.uSalinity.value = THREE.MathUtils.clamp((this.physics.ecDsM - 1.8) / 2.5, 0, 1);
    this.subsoilShaderUniforms.uWaterTable.value = this.waterTableMesh.visible ? perchedFrac * 0.82 : 0.0;
    this.subsoilShaderUniforms.uCapillaryFringe.value = capFringeVal;

    // Update subsurface earthworm macropore preferential-flow glow & surface salt-efflorescence rings
    if (this.soilEcologyRig) {
      const prefFlow = THREE.MathUtils.clamp(
        (this.physics.infiltrationMmHr - 0.8) / 4.5 + this.physics.drainageMmHr * 0.35,
        0,
        1,
      );
      this.soilEcologyRig.macroporesMat.emissiveIntensity = 0.06 + prefFlow * 0.95;
      this.soilEcologyRig.macroporesMat.color.setHex(prefFlow > 0.25 ? 0x38bdf8 : 0x3b2c20);
      this.soilEcologyRig.macroporesMat.opacity = isCutawayOrMoisture ? 0.82 : 0.38;

      const showSaltRings = !isSoilless && ecSaltFrac > 0.14;
      this.soilEcologyRig.saltCrustMesh.visible = showSaltRings;
      if (showSaltRings) {
        this.soilEcologyRig.saltCrustMat.opacity = THREE.MathUtils.clamp(ecSaltFrac * 0.85, 0.12, 0.78);
      }
    }

    if (this.bedWetUniforms) {
      this.bedWetUniforms.uWet.value = topWet;
      this.bedWetUniforms.uIrrig.value = this.physics.irrigationActive ? 1.0 : 0.0;
      this.bedWetUniforms.uSalinity.value = ecSaltFrac;
    }
    if (this.coolingPlumeRig) {
      this.coolingPlumeRig.contactShadowsGroup.visible =
        !isSoilless && state.modelId !== 'open-furrow';
    }

    // 3D Hydrological Flux Arrows (Transpiration ET, Soil Infiltration, Drain Outflow shown in cutaway/moisture views)
    if (this.fluxRig) {
      this.fluxRig.transpirationGroup.visible =
        this.physics.etMmHr > 0.05 && (isCutawayOrMoisture || isSoilless);
      this.fluxRig.transpirationMat.opacity = THREE.MathUtils.clamp(
        0.24 + this.physics.etMmHr * 0.75,
        0.2,
        0.82,
      );
      this.fluxRig.infiltrationGroup.visible =
        !isSoilless && this.physics.irrigationActive && isCutawayOrMoisture;
      this.fluxRig.drainageGroup.visible =
        !isSoilless && this.physics.drainageMmHr > 0.2 && isCutawayOrMoisture;
      this.fluxRig.drainageMat.opacity = THREE.MathUtils.clamp(
        0.3 + this.physics.drainageMmHr * 0.42,
        0.25,
        0.92,
      );
    }

    // Subsurface capillary infiltration droplets & French drain discharge
    this.infiltrationGroup.visible =
      !isSoilless && this.physics.irrigationActive && (topWet > 0.08 || isCutawayOrMoisture);
    this.drainWaterMat.opacity =
      0.28 + THREE.MathUtils.clamp(this.physics.drainageMmHr / 2.2, 0, 0.62);
    this.drainWaterMat.emissiveIntensity =
      0.22 + THREE.MathUtils.clamp(this.physics.drainageMmHr / 1.8, 0, 0.82);

    // Botanical root tint responds to root hypoxia (rootOxygenPct < 55% -> hypoxic brown root-rot) & drought
    if (this.rootsMat) {
      if (this.physics.rootOxygenPct < 55) {
        this.rootsMat.color.setHex(0x8c6244);
        this.rootsMat.emissive.setHex(0x451a03);
        this.rootsMat.emissiveIntensity = 0.28;
      } else if (this.physics.healthState === 'DRY STRESS') {
        this.rootsMat.color.setHex(0xc8b58a);
        this.rootsMat.emissive.setHex(0x3f2e18);
        this.rootsMat.emissiveIntensity = 0.14;
      } else {
        this.rootsMat.color.setHex(0xe8f9f1);
        this.rootsMat.emissive.setHex(0x134e4a);
        this.rootsMat.emissiveIntensity = 0.22;
      }
    }

    // Subsurface deep percolation droplets appear when real drainage > 0.35 mm/hr
    this.leachingGroup.visible = !isSoilless && this.physics.drainageMmHr > 0.35;
    this.leachingMat.opacity = THREE.MathUtils.clamp(
      (this.physics.drainageMmHr - 0.25) / 2.2,
      0.25,
      0.88,
    );

    // Crop physiological foliage color response + phenological growth stage scaling
    if (this.physics.healthState === 'DRY STRESS') {
      _colorTmp.setHex(0x88925a);
      this.crownMat.color.setHex(0x9ea86a);
      this.lowerLeafMat.color.setHex(0x9c8b44);
    } else if (this.physics.healthState === 'OVER-SATURATED') {
      _colorTmp.setHex(0x28786d);
      this.crownMat.color.setHex(0x3a9486);
      this.lowerLeafMat.color.setHex(0x526b5c);
    } else {
      _colorTmp.setHex(0x2e854d);
      this.crownMat.color.setHex(0x4ba86a);
      this.lowerLeafMat.color.setHex(0x6f7c3c);
    }
    this.foliageMat.color.copy(_colorTmp);
    const crownGloss = climate.foggerActive || climate.rhPct >= 82 ? 0.22 : 0.46;
    this.crownMat.roughness = crownGloss;

    // Update leaf backlit subsurface scattering, physiological chlorosis, turgor wilt, tip burn & micro-dew
    const chlorosisStress = THREE.MathUtils.clamp(
      (this.physics.healthState === 'DRY STRESS' ? 0.32 : 0) +
        (this.physics.rootOxygenPct < 55 ? ((55 - this.physics.rootOxygenPct) / 55) * 0.48 : 0) +
        (this.physics.calciumStatus !== 'Optimal' ? 0.18 : 0),
      0,
      0.7,
    );
    const totalWaterPotAbs = Math.abs(this.physics.matricKpa) + this.physics.ecDsM * 36;
    const wiltStress = THREE.MathUtils.clamp(
      (totalWaterPotAbs - 115) / 140 + Math.max(0, (climate.vpdKpa - 1.65) / 1.4) * 0.45,
      0,
      1,
    );
    const tipBurnStress = THREE.MathUtils.clamp((this.physics.ecDsM - 2.6) / 1.5, 0, 1);
    const dewSpreadC = climate.tempC - climate.dewPointC;
    const dewAmt = THREE.MathUtils.clamp(
      (dewSpreadC < 2.6 ? (2.6 - dewSpreadC) / 2.6 : 0) +
        (climate.foggerActive ? 0.72 : 0) +
        (climate.rhPct > 84 ? (climate.rhPct - 84) / 18 : 0) +
        (isRaining && state.modelId === 'open-furrow' ? 0.85 : 0),
      0,
      1,
    );
    const sssStrength = (isDay ? 0.22 + sunDayFactor * 0.72 : 0.08) * shadeFactor;
    this.lastBaseChlorosisStress = chlorosisStress;
    this.lastBaseTipBurnStress = tipBurnStress;
    [this.foliageSssUniforms, this.crownSssUniforms, this.lowerLeafSssUniforms].forEach((u) => {
      if (!u) return;
      u.uSunDir.value.copy(_vec3A);
      u.uSubsurfaceStrength.value = sssStrength;
      u.uChlorosis.value = THREE.MathUtils.clamp(
        chlorosisStress + this.lastCanopyLesionFactor * 0.42,
        0,
        1,
      );
      u.uWilt.value = wiltStress;
      u.uTipBurn.value = THREE.MathUtils.clamp(
        tipBurnStress + this.lastCanopyLesionFactor * 0.35,
        0,
        1,
      );
      u.uDew.value = dewAmt;
    });

    const gp = this.physics.growthProgress;
    // Per-fruit sequential truss ripening: basal tomato turns crimson while middle is breaker amber and tip stays green
    this.tomatoTrussMats.forEach((tMat, stopIdx) => {
      const threshold = 0.50 + stopIdx * 0.075;
      const localRipen = THREE.MathUtils.clamp((gp - threshold) / 0.22, 0, 1);
      if (localRipen < 0.5) {
        tMat.color.setHex(0x4d7c3f).lerp(_colorTmp.setHex(0xf59e0b), localRipen * 2);
      } else {
        tMat.color.setHex(0xf59e0b).lerp(_colorTmp.setHex(0xdc2626), (localRipen - 0.5) * 2);
      }
    });
    const fruitRipen = THREE.MathUtils.clamp((gp - 0.62) / 0.32, 0, 1);
    if (fruitRipen < 0.5) {
      this.tomatoFruitMat.color.setHex(0x4d7c3f).lerp(_colorTmp.setHex(0xf59e0b), fruitRipen * 2);
      this.pepperFruitMat.color.setHex(0x3f7a44).lerp(_colorTmp.setHex(0xeab308), fruitRipen * 2);
    } else {
      this.tomatoFruitMat.color.setHex(0xf59e0b).lerp(_colorTmp.setHex(0xef4444), (fruitRipen - 0.5) * 2);
      this.pepperFruitMat.color.setHex(0xeab308).lerp(_colorTmp.setHex(0xdc2626), (fruitRipen - 0.5) * 2);
    }

    const flowerVis = gp >= 0.25 && gp <= 0.78;
    const flowerScale = flowerVis
      ? Math.sin(THREE.MathUtils.clamp((gp - 0.25) / 0.53, 0, 1) * Math.PI) * 1.15
      : 0;
    const strawberryFlowerVis = gp >= 0.22 && gp <= 0.96;
    const strawberryFlowerScale = strawberryFlowerVis
      ? 0.65 + Math.sin(THREE.MathUtils.clamp((gp - 0.22) / 0.74, 0, 1) * Math.PI) * 0.5
      : 0;
    const fruitVis = gp >= 0.42;
    const fruitScale = fruitVis ? THREE.MathUtils.clamp((gp - 0.42) / 0.45, 0.2, 1.1) : 0;

    if (this.pollinatorsGroup) {
      const hasBlooms = isStrawberry ? strawberryFlowerVis : flowerVis;
      this.pollinatorsGroup.visible = hasBlooms && isDay && state.modelId !== 'hydroponic-nft';
      this.pollinatorsGroup.position.y = isStrawberry ? 0.56 : 0;
    }

    // Dynamic 3D phenology morphing: non-uniform vertical stem elongation vs canopy spread
    const heightMorph = 0.24 + Math.pow(gp, 0.85) * 0.88;
    const widthMorph = 0.32 + Math.pow(gp, 0.72) * 0.78;
    for (let i = 0; i < this.animatedPlants.length; i++) {
      const p = this.animatedPlants[i];
      if (p.cropKind === 'strawberry') {
        const sbW = 0.46 + Math.pow(gp, 0.68) * 0.64;
        const sbH = 0.42 + Math.pow(gp, 0.76) * 0.66;
        p.foliageGroup.scale.set(sbW * p.baseScale, sbH * p.baseScale, sbW * p.baseScale);
      } else {
        p.foliageGroup.scale.set(
          widthMorph * p.baseScale,
          heightMorph * p.baseScale,
          widthMorph * p.baseScale,
        );
      }
      if (p.trellisTwine) {
        p.trellisTwine.visible = showPolyhouse && p.cropKind === 'tomato';
      }
      if (p.flowersGroup) {
        const fVis = p.cropKind === 'strawberry' ? strawberryFlowerVis : flowerVis;
        const fSc = p.cropKind === 'strawberry' ? strawberryFlowerScale : flowerScale;
        p.flowersGroup.visible = fVis;
        p.flowersGroup.scale.setScalar(Math.max(0.01, fSc));
      }
      if (p.fruitsGroup) {
        p.fruitsGroup.visible = fruitVis;
        p.fruitsGroup.scale.setScalar(Math.max(0.01, fruitScale));
      }
    }

    if (this.selectedSensorId) {
      const found = this.sensors.find((s) => s.id === this.selectedSensorId);
      const extTarget = this.precisionSensorsRig?.getSensorTarget(this.selectedSensorId) ?? null;
      if (found && state.showSensors) {
        this.sensorSelectRing.visible = true;
        this.sensorSelectRing.position.set(
          found.group.position.x,
          found.group.position.y + 0.04,
          found.group.position.z,
        );
        this.callbacks.onSensorSelect?.(this.computeSensorReadingById(found.id));
      } else if (extTarget && state.showSensors) {
        this.sensorSelectRing.visible = true;
        this.sensorSelectRing.position.set(
          extTarget.worldPos.x,
          Math.max(0.05, extTarget.worldPos.y - 0.12),
          extTarget.worldPos.z,
        );
        this.callbacks.onSensorSelect?.(this.computeSensorReadingById(extTarget.id));
      } else {
        this.selectedSensorId = null;
        this.sensorSelectRing.visible = false;
        this.callbacks.onSensorSelect?.(null);
      }
    } else {
      this.sensorSelectRing.visible = false;
    }

    if (this.selectedPlantId) {
      const activeKind = this.getActiveCropKind();
      const plant = this.animatedPlants.find(
        (p) => p.id === this.selectedPlantId && p.cropKind === activeKind,
      );
      if (plant) {
        this.plantSelectRing.visible = true;
        this.plantSelectRing.position.set(
          plant.group.position.x,
          plant.group.position.y + 0.025,
          plant.group.position.z,
        );
        this.callbacks.onPlantSelect?.(this.computePlantReading(plant));
      } else {
        this.selectedPlantId = null;
        this.plantSelectRing.visible = false;
        this.callbacks.onPlantSelect?.(null);
      }
    } else {
      this.plantSelectRing.visible = false;
    }
  }

  private getActiveCropKind(): 'tomato' | 'strawberry' | 'lettuce' | 'pepper' {
    if (this.simState.modelId === 'strawberry-cocopeat') return 'strawberry';
    if (this.simState.modelId === 'hydroponic-nft') return 'lettuce';
    if (this.simState.modelId === 'open-furrow') return 'pepper';
    return 'tomato';
  }

  private computeSensorReadingById(sensorId: string): SensorNodeTelemetry {
    const all = computeAllSensorReadings(this.physics, this.simState);
    return all.find((p) => p.id === sensorId) ?? all[0];
  }

  private computePlantReading(plant: PlantItem): PlantTelemetry {
    return computePlantTelemetry(
      plant.bedIndex,
      plant.slotIndex,
      this.physics,
      this.simState,
    );
  }

  /**
   * Computes terrain height at (x, z), matching buildFarmLandscape() (-1.24 valley + gentle outer hill lift)
   * and the raised polyhouse/apron pad (y = 0.0) with a smooth transition ramp for walking.
   */
  private getTerrainFloorY(x: number, z: number): number {
    // Follow exact continuous concrete ramp, paved road, and FPO warehouse floor elevation when on those zones
    const onPolyRamp = Math.abs(x) <= 1.38 && z > 4.95 && z <= 9.05;
    const onFpoZone =
      x >= WH_WORLD_X - WH_W / 2 - 1.5 &&
      x <= WH_WORLD_X + WH_W / 2 + 1.5 &&
      z >= WH_WORLD_Z - WH_D / 2 - 1.0 &&
      z <= WH_RAMP_FOOT_WORLD_Z + 0.4;
    if (onPolyRamp || onFpoZone) {
      return getFarmActorGroundY(x, z);
    }

    const r = Math.hypot(x, z);
    const outerLift =
      r > 54.0
        ? Math.min(3.2, Math.pow((r - 54.0) / 14.0, 1.35) * 2.15) +
          Math.sin(x * 0.28) * Math.cos(-z * 0.25) * 0.34
        : 0;
    const valleyY = -1.24 + outerLift;

    const dxPad = Math.max(0, Math.abs(x) - (POLY_W + 0.85));
    const dzPad = Math.max(0, Math.abs(z) - (POLY_D + 0.85));
    const padEdgeDist = Math.hypot(dxPad, dzPad);
    if (padEdgeDist <= 0.001) return 0.0;
    if (padEdgeDist >= 1.65) return valleyY;
    const t = THREE.MathUtils.smoothstep(padEdgeDist, 0, 1.65);
    return THREE.MathUtils.lerp(0.0, valleyY, t);
  }

  /**
   * Minimum safe camera elevation above ground for OrbitControls.
   * Prevents underground clipping in polyhouse/outdoor views while permitting controlled low-angle
   * soil-horizon inspection down to the bedrock ledge in Soil Cutaway & Moisture Map modes.
   */
  private getOrbitMinCameraY(x: number, z: number): number {
    const r = Math.hypot(x, z);
    const outerLift =
      r > 50.0
        ? Math.min(3.2, Math.pow((r - 50.0) / 14.0, 1.35) * 2.15) +
          Math.sin(x * 0.28) * Math.cos(-z * 0.25) * 0.34
        : 0;
    const valleyY = -1.24 + outerLift;

    const isCutawayOrMoisture =
      this.simState.mode === 'soil' || this.simState.mode === 'moisture';
    const overPolyPad = Math.abs(x) < POLY_W + 1.05 && Math.abs(z) < POLY_D + 1.05;

    if (isCutawayOrMoisture) {
      if (Math.abs(x) < POLY_W - 0.1 && Math.abs(z) < POLY_D - 0.1) {
        return 0.32;
      }
      return Math.max(valleyY + 0.34, -0.9);
    }

    if (overPolyPad) {
      return 0.52;
    }
    // Keep normal polyhouse orbit safely above the raised apron level near the polyhouse,
    // and safely above the valley meadow floor around the distant warehouse & pond.
    if (r < 9.5) {
      return 0.48;
    }
    return valleyY + 0.58;
  }

  /**
   * Native OrbitControls ground-elevator clamp:
   * When the user tilts downward-drag to look UP at the sun/sky (phi > PI/2),
   * OrbitControls tries to push camera.y below minY. Lifting BOTH camera.y and
   * controls.target.y by the exact same delta keeps camera safely above ground while
   * preserving OrbitControls' spherical offset (phi, theta, radius) so rotate, zoom,
   * pan, and damping continue working natively with zero fighting or snapping.
   * Tilting back down smoothly releases skyLiftOffset back to the exact ground target.
   */
  private enforceCameraGroundSafety() {
    if (this.isWalkthrough) return;

    // Keep horizontal pan target comfortably within the enlarged farm valley & distant warehouse bounds
    const maxPanRadius = 62.0;
    const tRad = Math.hypot(this.controls.target.x, this.controls.target.z);
    if (tRad > maxPanRadius) {
      const scale = maxPanRadius / tRad;
      const dx = this.controls.target.x * (scale - 1);
      const dz = this.controls.target.z * (scale - 1);
      this.controls.target.x += dx;
      this.controls.target.z += dz;
      this.camera.position.x += dx;
      this.camera.position.z += dz;
    }

    const minY = this.getOrbitMinCameraY(this.camera.position.x, this.camera.position.z);

    if (this.camera.position.y < minY) {
      const deficit = minY - this.camera.position.y;
      this.camera.position.y += deficit;
      this.controls.target.y += deficit;
      this.skyLiftOffset += deficit;
    } else if (this.skyLiftOffset > 0.0005 && this.camera.position.y > minY) {
      const reclaim = Math.min(this.skyLiftOffset, this.camera.position.y - minY);
      this.camera.position.y -= reclaim;
      this.controls.target.y -= reclaim;
      this.skyLiftOffset -= reclaim;
      if (this.skyLiftOffset < 0.0005) {
        this.skyLiftOffset = 0;
      }
    }

    // Clamp target Y safely above bedrock when not in upward sky-lift
    const minTargetY =
      this.simState.mode === 'soil' || this.simState.mode === 'moisture' ? -0.85 : -0.25;
    if (this.skyLiftOffset <= 0.0005 && this.controls.target.y < minTargetY) {
      const lift = minTargetY - this.controls.target.y;
      this.controls.target.y = minTargetY;
      this.camera.position.y += lift;
    }
  }

  public setNavMode(mode: 'orbit' | 'pan') {
    this.navMode = mode;
    if (mode === 'pan') {
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      };
      if (!this.isWalkthrough) {
        this.renderer.domElement.style.cursor = 'move';
      }
    } else {
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      };
      if (!this.isWalkthrough) {
        this.renderer.domElement.style.cursor = 'grab';
      }
    }
  }

  private exitSkyTilt() {
    this.skyLiftOffset = 0;
    this.skySunTrackActive = false;
    this.controls.enableRotate = true;
  }

  private syncWalkCameraOrientation() {
    const cosP = Math.cos(this.walkPitch);
    const lookX = this.camera.position.x - Math.sin(this.walkYaw) * cosP * 4.0;
    const lookY = this.camera.position.y + Math.sin(this.walkPitch) * 4.0;
    const lookZ = this.camera.position.z - Math.cos(this.walkYaw) * cosP * 4.0;
    this.camera.lookAt(lookX, lookY, lookZ);
    this.controls.target.set(lookX, lookY, lookZ);
  }

  public exitWalkthrough(notify = false) {
    if (!this.isWalkthrough) return;
    this.isWalkthrough = false;
    this.walkDragging = false;
    this.skyLiftOffset = 0;
    this.controls.enabled = true;
    this.controls.enableRotate = true;
    this.renderer.domElement.style.cursor = this.navMode === 'pan' ? 'move' : 'grab';
    // Place OrbitControls target naturally ahead so orbit resumes smoothly
    const cosP = Math.cos(Math.min(0.25, Math.max(-0.35, this.walkPitch)));
    this.controls.target.set(
      this.camera.position.x - Math.sin(this.walkYaw) * cosP * 3.2,
      Math.max(0.35, this.camera.position.y - 0.35),
      this.camera.position.z - Math.cos(this.walkYaw) * cosP * 3.2,
    );
    this.controls.update();
    if (notify) {
      this.callbacks.onWalkthroughExit?.();
    }
  }

  public setShowSolarArc(show: boolean) {
    this.celestialRig?.setShowArc(show);
  }

  public getShowSolarArc(): boolean {
    return this.celestialRig?.getShowArc() ?? false;
  }

  public setFpoDoorMode(mode: FpoDoorMode) {
    if (!this.warehouseRig) return;
    this.warehouseRig.setDoorMode(mode);
    this.emitFpoDoorSnapshot(true);
  }

  public toggleFpoDoor(doorId: FpoDoorId) {
    if (!this.warehouseRig) return;
    this.warehouseRig.toggleDoor(doorId);
    this.emitFpoDoorSnapshot(true);
  }

  public getFpoDoorSnapshot(): FpoDoorSnapshot | null {
    return this.warehouseRig ? this.warehouseRig.getDoorSnapshot() : null;
  }

  public tareFpoScale() {
    this.warehouseRig?.tareScale();
  }

  public resetFpoScaleTare() {
    this.warehouseRig?.resetTare();
  }

  public getFpoScaleTareKg(): number {
    return this.warehouseRig?.getScaleTareKg() ?? 0;
  }

  private emitFpoDoorSnapshot(force = false) {
    if (!this.warehouseRig || !this.callbacks.onFpoDoorChange) return;
    const snap = this.warehouseRig.getDoorSnapshot();
    const doorSig = (Object.keys(snap.doors) as FpoDoorId[])
      .map((id) => {
        const d = snap.doors[id];
        return `${id}:${d.open ? 1 : 0}:${d.manualOverride}`;
      })
      .join(',');
    const sig = `${snap.mode}|${doorSig}`;
    if (!force && sig === this.lastFpoDoorSig) return;
    this.lastFpoDoorSig = sig;
    this.callbacks.onFpoDoorChange(snap);
  }

  public dispatchFarmShuttle() {
    this.transportFleetRig?.dispatchFarmShuttle();
  }

  public dispatchReeferTruck() {
    this.transportFleetRig?.dispatchReeferTruck();
  }

  public setAutoFleet(enabled: boolean) {
    this.transportFleetRig?.setAutoFleet(enabled);
    if (this.transportFleetRig && this.callbacks.onFleetTelemetry) {
      this.lastFleetSig = '';
      this.callbacks.onFleetTelemetry(this.transportFleetRig.getTelemetry());
    }
  }

  public focusVehicle(id: TransportVehicleId | null) {
    this.followVehicleId = id;
    if (!id || !this.transportFleetRig) return;
    if (this.isWalkthrough) {
      this.exitWalkthrough(false);
    }
    this.exitSkyTilt();
    const pos = this.transportFleetRig.getVehiclePosition(id, this.vehFocusScratch);
    const face = this.transportFleetRig.getVehicleFacing(id);
    const fx = Math.sin(face);
    const fz = Math.cos(face);
    if (id === 'forklift') {
      // Crisp close interior angle following the active indoor FPO forklift
      this.camTargetLook.set(pos.x, pos.y + 1.05, pos.z);
      this.camTargetPos.set(pos.x - fx * 3.8 + fz * 2.2, pos.y + 2.45, pos.z - fz * 3.8 - fx * 2.2);
    } else if (id === 'farm-shuttle') {
      this.camTargetLook.set(pos.x, pos.y + 1.1, pos.z);
      this.camTargetPos.set(pos.x - fx * 6.2 + fz * 3.4, pos.y + 3.4, pos.z - fz * 6.2 - fx * 3.4);
    } else {
      this.camTargetLook.set(pos.x, pos.y + 1.65, pos.z);
      this.camTargetPos.set(pos.x - fx * 9.5 + fz * 5.2, pos.y + 4.8, pos.z - fz * 9.5 - fx * 5.2);
    }
    this.camAnimating = true;
  }

  public focusBoard(boardId: InteractiveBoardId) {
    if (this.isWalkthrough) {
      this.exitWalkthrough(false);
    }
    this.exitSkyTilt();
    if (boardId === 'mcc-panel') {
      this.camTargetLook.set(POLY_W + 0.52, 1.05, -0.45);
      this.camTargetPos.set(POLY_W + 2.55, 1.32, 0.35);
      this.camAnimating = true;
      return;
    }
    if (boardId === 'climate-plc') {
      this.camTargetLook.set(POLY_W - 0.24, 1.15, POLY_D - 0.56);
      this.camTargetPos.set(POLY_W - 1.95, 1.35, POLY_D - 1.35);
      this.camAnimating = true;
      return;
    }
    if (boardId === 'fpo-scada') {
      this.camTargetLook.set(
        WAREHOUSE_POS.x + 6.4,
        WAREHOUSE_POS.y + 3.45,
        WAREHOUSE_POS.z - WH_D / 2 + 0.24,
      );
      this.camTargetPos.set(
        WAREHOUSE_POS.x + 6.2,
        WAREHOUSE_POS.y + 3.05,
        WAREHOUSE_POS.z - WH_D / 2 + 6.0,
      );
      this.camAnimating = true;
      return;
    }
    if (boardId === 'fpo-scale') {
      this.camTargetLook.set(WAREHOUSE_POS.x + 2.3, WAREHOUSE_POS.y + 1.25, WAREHOUSE_POS.z + 4.6);
      this.camTargetPos.set(WAREHOUSE_POS.x + 4.9, WAREHOUSE_POS.y + 2.05, WAREHOUSE_POS.z + 7.4);
      this.camAnimating = true;
      return;
    }
    if (boardId === 'lorawan-gateway') {
      const gwTarget = this.precisionSensorsRig?.getSensorTarget('GW-01') ?? null;
      if (gwTarget) {
        this.camTargetLook.copy(gwTarget.worldPos);
        _sph.set(gwTarget.focusDist, Math.PI / 2 - gwTarget.focusPitch, gwTarget.focusYaw);
        this.camTargetPos.setFromSpherical(_sph).add(this.camTargetLook);
        this.camAnimating = true;
      }
    }
  }

  public zoomIn() {
    if (this.isWalkthrough) {
      const nextX = this.camera.position.x - Math.sin(this.walkYaw) * 0.85;
      const nextZ = this.camera.position.z - Math.cos(this.walkYaw) * 0.85;
      const res = resolveWalkCollisions(
        this.camera.position.x,
        this.camera.position.z,
        nextX,
        nextZ,
        this.simState.modelId === 'open-furrow',
        this.caretakerDoorMode === 'closed',
        0.28,
        this.warehouseRig?.getDoorOpenFractions(),
      );
      this.camera.position.x = res.x;
      this.camera.position.z = res.z;
      this.syncWalkCameraOrientation();
      return;
    }
    this.startDistanceZoom(0.82);
  }

  public zoomOut() {
    if (this.isWalkthrough) {
      const nextX = this.camera.position.x + Math.sin(this.walkYaw) * 0.85;
      const nextZ = this.camera.position.z + Math.cos(this.walkYaw) * 0.85;
      const res = resolveWalkCollisions(
        this.camera.position.x,
        this.camera.position.z,
        nextX,
        nextZ,
        this.simState.modelId === 'open-furrow',
        this.caretakerDoorMode === 'closed',
        0.28,
        this.warehouseRig?.getDoorOpenFractions(),
      );
      this.camera.position.x = res.x;
      this.camera.position.z = res.z;
      this.syncWalkCameraOrientation();
      return;
    }
    this.startDistanceZoom(1.22);
  }

  private startDistanceZoom(factor: number) {
    this.exitSkyTilt();
    _vec3A.copy(this.camera.position).sub(this.controls.target);
    const currentDist = _vec3A.length();
    const targetDist = THREE.MathUtils.clamp(
      currentDist * factor,
      this.controls.minDistance,
      this.controls.maxDistance,
    );
    _vec3A.normalize().multiplyScalar(targetDist).add(this.controls.target);
    _vec3A.y = Math.max(_vec3A.y, this.getOrbitMinCameraY(_vec3A.x, _vec3A.z));
    this.camTargetPos.copy(_vec3A);
    this.camTargetLook.copy(this.controls.target);
    this.camAnimating = true;
  }

  public setCameraPreset(preset: CameraPreset) {
    this.followVehicleId = null;
    this.activeCameraPreset = preset;
    if (preset === 'walkthrough') {
      this.exitSkyTilt();
      this.isWalkthrough = true;
      this.walkDragging = false;
      this.controls.enabled = false;
      // Start at eye level right outside the Front Biosecurity Double Door facing inside
      this.camTargetPos.set(0.0, 1.45, POLY_D + 1.2);
      this.walkYaw = 0.0;
      this.walkPitch = -0.04;
      this.camTargetLook.set(0.0, 1.29, -0.65);
      this.camAnimating = true;
      return;
    }
    if (preset === 'warehouse-walk') {
      this.exitSkyTilt();
      this.isWalkthrough = true;
      this.walkDragging = false;
      this.controls.enabled = false;
      // Start on the FPO ramp facing the Cold-Room Blast Door so auto-proximity opens it as you walk in
      const eyeY = WAREHOUSE_POS.y + 0.28 + 1.45;
      this.camTargetPos.set(WH_COLD_DOOR_WORLD_X, eyeY, WH_COLD_DOOR_WORLD_Z + 3.1);
      this.walkYaw = 0.0;
      this.walkPitch = -0.04;
      this.camTargetLook.set(WH_COLD_DOOR_WORLD_X, eyeY - 0.12, WH_COLD_DOOR_WORLD_Z - 4.0);
      this.camAnimating = true;
      return;
    }

    if (this.isWalkthrough) {
      this.exitWalkthrough(false);
    }
    this.exitSkyTilt();

    if (preset === 'isometric') {
      this.resetCamera();
      return;
    }
    if (preset === 'panorama') {
      this.camTargetLook.set(-10.5, 0.5, 9.8);
      this.camTargetPos.set(22.5, 16.8, 37.5);
      this.camAnimating = true;
      return;
    }
    if (preset === 'sky-sun') {
      // Stand at courtyard eye level and aim cleanly toward the live sun/moon disc above the polyhouse
      const posX = 0.35;
      const posY = 1.48;
      const posZ = POLY_D + 3.2;
      this.camTargetPos.set(posX, posY, posZ);
      _vec3B.copy(this.lastCelestialDir).normalize();
      // Gently bias low sun slightly above horizon so polyhouse roof + full glowing sun frame together
      const aimY = Math.max(0.24, _vec3B.y);
      _vec3B.set(_vec3B.x, aimY, _vec3B.z).normalize();
      this.camTargetLook.set(
        posX + _vec3B.x * 10.5,
        posY + _vec3B.y * 10.5,
        posZ + _vec3B.z * 10.5,
      );
      this.skySunTrackActive = true;
      this.camAnimating = true;
      return;
    }
    if (preset === 'photosynthesis') {
      // Frame the Hero Botanical Study Tree, Grounded Rhizotron Cutaway, Leaf Cross-Section & Stomata, Chloroplast Calvin Cycle Engine & Field Signboard
      this.camTargetLook.set(HERO_SPECIMEN_POS.x + 0.08, 0.34, HERO_SPECIMEN_POS.z + 0.18);
      this.camTargetPos.set(HERO_SPECIMEN_POS.x + 0.45, 0.92, HERO_SPECIMEN_POS.z + 5.25);
      this.camAnimating = true;
      return;
    }
    if (preset === 'crop-macro') {
      this.camTargetLook.set(1.15, 0.66, 0.45);
      this.camTargetPos.set(0.25, 0.88, 1.25);
      this.camAnimating = true;
      return;
    }
    if (preset === 'utility') {
      this.camTargetLook.set(2.8, 0.85, -1.6);
      this.camTargetPos.set(10.2, 3.2, -7.8);
      this.camAnimating = true;
      return;
    }
    if (preset === 'warehouse-inside') {
      // Zone A Cold Chamber interior view down the 20m forklift aisle & 4-tier pallet racks
      this.camTargetLook.set(WH_COLD_DOOR_WORLD_X, WAREHOUSE_POS.y + 1.95, WAREHOUSE_POS.z - 6.5);
      this.camTargetPos.set(WH_COLD_DOOR_WORLD_X, WAREHOUSE_POS.y + 2.45, WH_COLD_DOOR_WORLD_Z - 2.2);
      this.camAnimating = true;
      return;
    }
    if (preset === 'warehouse-grading') {
      // Zone B Grading & Dispatch Hall framing the 7.6m conveyor, giant live SCADA wall & weighbridge
      this.camTargetLook.set(WAREHOUSE_POS.x + 6.0, WAREHOUSE_POS.y + 2.25, WAREHOUSE_POS.z - 6.5);
      this.camTargetPos.set(WAREHOUSE_POS.x + 3.4, WAREHOUSE_POS.y + 2.55, WAREHOUSE_POS.z + 7.2);
      this.camAnimating = true;
      return;
    }
    if (preset === 'warehouse') {
      // Wide exterior showcase of the Mega 26m x 20m Regional FPO Cold-Chain Complex
      this.camTargetLook.set(WAREHOUSE_POS.x, WAREHOUSE_POS.y + 3.4, WAREHOUSE_POS.z + 1.0);
      this.camTargetPos.set(WAREHOUSE_POS.x + 10.5, WAREHOUSE_POS.y + 11.2, WAREHOUSE_POS.z + 32.0);
      this.camAnimating = true;
      return;
    }
    if (preset === 'weather') {
      this.camTargetLook.set(POLY_W + 2.2, 0.3, POLY_D + 1.2);
      this.camTargetPos.set(POLY_W + 5.2, 2.4, POLY_D + 5.4);
      this.camAnimating = true;
      return;
    }
    if (preset === 'interior') {
      this.camTargetLook.set(0, 1.05, -0.85);
      this.camTargetPos.set(0, 1.42, POLY_D - 0.35);
      this.camAnimating = true;
      return;
    }
    if (preset === 'profile') {
      const phi = Math.PI / 2 - 0.08;
      _sph.set(12.6, phi, 0.12);
      this.camTargetLook.set(0, 0.12, 0);
      this.camTargetPos.setFromSpherical(_sph).add(this.camTargetLook);
      this.camAnimating = true;
      return;
    }
    // topdown
    const phi = 0.12;
    _sph.set(14.2, phi, 0.0);
    this.camTargetLook.set(0, 0.05, 0);
    this.camTargetPos.setFromSpherical(_sph).add(this.camTargetLook);
    this.camAnimating = true;
  }

  public resetCamera() {
    if (this.isWalkthrough) {
      this.exitWalkthrough(true);
    }
    this.exitSkyTilt();
    const phi = Math.PI / 2 - DEFAULT_PITCH_RAD;
    _sph.set(DEFAULT_DISTANCE, phi, DEFAULT_YAW_RAD);
    this.camTargetLook.copy(DEFAULT_TARGET);
    this.camTargetPos.setFromSpherical(_sph).add(DEFAULT_TARGET);
    this.camAnimating = true;
  }

  public clearSelectedSensor() {
    this.selectedSensorId = null;
    this.sensorSelectRing.visible = false;
  }

  public clearSelectedPlant() {
    this.selectedPlantId = null;
    this.plantSelectRing.visible = false;
  }

  public selectSensorById(id: string) {
    if (!this.simState.showSensors) return;
    const sensor = this.sensors.find((s) => s.id === id);
    const extTarget = this.precisionSensorsRig?.getSensorTarget(id) ?? null;
    if (!sensor && !extTarget) return;
    this.clearSelectedPlant();
    this.callbacks.onPlantSelect?.(null);
    this.selectedSensorId = id;
    this.sensorSelectRing.visible = true;
    if (sensor) {
      this.sensorSelectRing.position.set(
        sensor.group.position.x,
        sensor.group.position.y + 0.04,
        sensor.group.position.z,
      );
    } else if (extTarget) {
      this.sensorSelectRing.position.set(
        extTarget.worldPos.x,
        Math.max(0.05, extTarget.worldPos.y - 0.12),
        extTarget.worldPos.z,
      );
    }
    this.callbacks.onSensorSelect?.(this.computeSensorReadingById(id));
  }

  public focusActiveSelection() {
    if (this.isWalkthrough) {
      this.exitWalkthrough(true);
    }
    this.exitSkyTilt();
    if (this.selectedSensorId) {
      const s = this.sensors.find((item) => item.id === this.selectedSensorId);
      if (s) {
        const yaw = s.group.position.x >= 0 ? -0.58 : 0.58;
        this.camTargetLook.set(s.group.position.x, s.group.position.y + 0.18, s.group.position.z);
        _sph.set(3.05, Math.PI / 2 - 0.45, yaw);
        this.camTargetPos.setFromSpherical(_sph).add(this.camTargetLook);
        this.camAnimating = true;
        return;
      }
      const extTarget = this.precisionSensorsRig?.getSensorTarget(this.selectedSensorId) ?? null;
      if (extTarget) {
        this.camTargetLook.copy(extTarget.worldPos);
        _sph.set(extTarget.focusDist, Math.PI / 2 - extTarget.focusPitch, extTarget.focusYaw);
        this.camTargetPos.setFromSpherical(_sph).add(this.camTargetLook);
        this.camAnimating = true;
        return;
      }
    }
    if (this.selectedPlantId) {
      const activeKind = this.getActiveCropKind();
      const p = this.animatedPlants.find(
        (item) => item.id === this.selectedPlantId && item.cropKind === activeKind,
      );
      if (p) {
        const lookY =
          activeKind === 'lettuce'
            ? 0.12
            : activeKind === 'strawberry'
              ? 0.08
              : activeKind === 'pepper'
                ? 0.24
                : 0.36;
        const focusDist = activeKind === 'lettuce' || activeKind === 'strawberry' ? 2.15 : 2.8;
        const yaw = p.group.position.x >= 0 ? -0.56 : 0.56;
        this.camTargetLook.set(p.group.position.x, p.group.position.y + lookY, p.group.position.z);
        _sph.set(focusDist, Math.PI / 2 - 0.4, yaw);
        this.camTargetPos.setFromSpherical(_sph).add(this.camTargetLook);
        this.camAnimating = true;
      }
    }
  }

  public stepPlantSelection(dir: -1 | 1) {
    const activeKind = this.getActiveCropKind();
    const pool = this.animatedPlants.filter((p) => p.cropKind === activeKind);
    if (pool.length === 0) return;
    const curIdx = this.selectedPlantId
      ? pool.findIndex((p) => p.id === this.selectedPlantId)
      : -1;
    const nextIdx =
      curIdx < 0 ? 0 : (curIdx + dir + pool.length) % pool.length;
    const nextPlant = pool[nextIdx];
    this.clearSelectedSensor();
    this.callbacks.onSensorSelect?.(null);
    this.selectedPlantId = nextPlant.id;
    this.plantSelectRing.visible = true;
    this.plantSelectRing.position.set(
      nextPlant.group.position.x,
      nextPlant.group.position.y + 0.025,
      nextPlant.group.position.z,
    );
    this.callbacks.onPlantSelect?.(this.computePlantReading(nextPlant));
  }

  private getActiveHitMeshes(): THREE.Mesh[] {
    const activeKind = this.getActiveCropKind();
    const hits: THREE.Mesh[] = [];
    // Always include Mega FPO interactive doors & live 3D telemetry boards
    if (this.warehouseRig) {
      for (let i = 0; i < this.warehouseRig.hitMeshes.length; i++) {
        hits.push(this.warehouseRig.hitMeshes[i]);
      }
    }
    if (this.hydraulicElectricalRig) {
      for (let i = 0; i < this.hydraulicElectricalRig.hitMeshes.length; i++) {
        hits.push(this.hydraulicElectricalRig.hitMeshes[i]);
      }
    }
    if (this.polyhouseNextMicroRig && this.polyhouseGroup.visible) {
      for (let i = 0; i < this.polyhouseNextMicroRig.hitMeshes.length; i++) {
        hits.push(this.polyhouseNextMicroRig.hitMeshes[i]);
      }
    }
    if (this.simState.showSensors) {
      for (let i = 0; i < this.sensors.length; i++) {
        hits.push(this.sensors[i].hitMesh);
      }
      if (this.precisionSensorsRig) {
        for (let i = 0; i < this.precisionSensorsRig.hitMeshes.length; i++) {
          const hm = this.precisionSensorsRig.hitMeshes[i];
          if (hm.parent?.visible !== false && hm.parent?.parent?.visible !== false) {
            hits.push(hm);
          }
        }
      }
    }
    for (let i = 0; i < this.animatedPlants.length; i++) {
      if (this.animatedPlants[i].cropKind === activeKind) {
        hits.push(this.animatedPlants[i].hitMesh);
      }
    }
    const isCutawayOrMoisture =
      this.simState.mode === 'soil' || this.simState.mode === 'moisture';
    if (
      this.simState.showSensors &&
      this.simState.modelId !== 'hydroponic-nft' &&
      this.simState.modelId !== 'strawberry-cocopeat' &&
      isCutawayOrMoisture
    ) {
      hits.push(this.topsoilMesh, this.loamMesh, this.subsoilMesh);
    }
    return hits;
  }

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handleWheel = (e: WheelEvent) => {
    if (!this.isWalkthrough) return;
    e.preventDefault();
    this.camAnimating = false;
    const step = THREE.MathUtils.clamp(-e.deltaY * 0.0042, -0.7, 0.7);
    if (Math.abs(step) < 0.001) return;
    const nextX = this.camera.position.x - Math.sin(this.walkYaw) * step;
    const nextZ = this.camera.position.z - Math.cos(this.walkYaw) * step;
    const res = resolveWalkCollisions(
      this.camera.position.x,
      this.camera.position.z,
      nextX,
      nextZ,
      this.simState.modelId === 'open-furrow',
      this.caretakerDoorMode === 'closed',
      0.28,
      this.warehouseRig?.getDoorOpenFractions(),
    );
    this.camera.position.x = res.x;
    this.camera.position.z = res.z;
    this.syncWalkCameraOrientation();
    this.emitOrbitMetrics();
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (this.isWalkthrough) {
      if (e.button === 0) {
        this.walkDragging = true;
        this.camAnimating = false;
        this.walkLastPointer = { x: e.clientX, y: e.clientY };
        this.renderer.domElement.style.cursor = 'grabbing';
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.isWalkthrough && this.walkDragging) {
      const dx = e.clientX - this.walkLastPointer.x;
      const dy = e.clientY - this.walkLastPointer.y;
      this.walkLastPointer = { x: e.clientX, y: e.clientY };
      // Consistent Street-View "grab and drag the scene" orientation for both axes
      this.walkYaw += dx * 0.0042;
      this.walkPitch = THREE.MathUtils.clamp(this.walkPitch + dy * 0.0042, -1.12, 1.43);
      this.syncWalkCameraOrientation();
      this.emitOrbitMetrics();
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverCheck < 50) return;
    this.lastHoverCheck = now;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getActiveHitMeshes(), false);

    const hitObj = hits.length > 0 ? hits[0].object : null;
    const hitDoorId = hitObj ? ((hitObj.userData.fpoDoorId as FpoDoorId | undefined) ?? null) : null;
    const hitBoardId = hitObj
      ? ((hitObj.userData.boardId as InteractiveBoardId | undefined) ?? null)
      : null;

    let nextHint: string | null = null;
    if (hitDoorId) {
      const doorLabel = (hitObj?.userData.fpoDoorLabel as string | undefined) ?? 'FPO Door';
      nextHint = `Click to toggle ${doorLabel}`;
    } else if (hitBoardId) {
      const boardLabel = (hitObj?.userData.boardLabel as string | undefined) ?? 'Live Board';
      nextHint = `Click to open ${boardLabel}`;
    }
    if (nextHint !== this.hoveredHint) {
      this.hoveredHint = nextHint;
      this.callbacks.onHoverHint?.(nextHint);
    }

    const nextSensor =
      hitObj && !hitDoorId && !hitBoardId
        ? ((hitObj.userData.sensorId as string) ??
            (hitObj.userData.horizonSensorId as string) ??
            null)
        : null;
    const nextPlant =
      hitObj && !hitDoorId && !hitBoardId && !nextSensor
        ? ((hitObj.userData.plantId as string) ?? null)
        : null;

    const defaultCursor = this.isWalkthrough ? 'grab' : this.navMode === 'pan' ? 'move' : 'grab';
    const isInteractiveHover = Boolean(hitDoorId || hitBoardId || nextSensor || nextPlant);
    this.renderer.domElement.style.cursor = isInteractiveHover ? 'pointer' : defaultCursor;

    if (nextSensor !== this.hoveredSensorId || nextPlant !== this.hoveredPlantId) {
      this.hoveredSensorId = nextSensor;
      this.hoveredPlantId = nextPlant;

      if (nextSensor) {
        const s = this.sensors.find((item) => item.id === nextSensor);
        const extTarget = this.precisionSensorsRig?.getSensorTarget(nextSensor) ?? null;
        if (s) {
          this.hoverRing.visible = true;
          this.hoverRing.position.set(s.group.position.x, s.group.position.y + 0.045, s.group.position.z);
        } else if (extTarget) {
          this.hoverRing.visible = true;
          this.hoverRing.position.set(
            extTarget.worldPos.x,
            Math.max(0.05, extTarget.worldPos.y - 0.12),
            extTarget.worldPos.z,
          );
        }
      } else if (nextPlant) {
        const activeKind = this.getActiveCropKind();
        const p = this.animatedPlants.find((item) => item.id === nextPlant && item.cropKind === activeKind);
        if (p) {
          this.hoverRing.visible = true;
          this.hoverRing.position.set(p.group.position.x, p.group.position.y + 0.03, p.group.position.z);
        }
      } else {
        this.hoverRing.visible = false;
      }
    }
  };

  private handlePointerLeave = () => {
    this.walkDragging = false;
    this.hoveredSensorId = null;
    this.hoveredPlantId = null;
    if (this.hoveredHint !== null) {
      this.hoveredHint = null;
      this.callbacks.onHoverHint?.(null);
    }
    this.hoverRing.visible = false;
    this.renderer.domElement.style.cursor = this.isWalkthrough
      ? 'grab'
      : this.navMode === 'pan'
        ? 'move'
        : 'grab';
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.walkDragging) {
      this.walkDragging = false;
      this.renderer.domElement.style.cursor = 'grab';
    }
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getActiveHitMeshes(), false);

    // 0. 3D Click-to-Dispatch mode (or Shift+Click anywhere) sends Caretaker Ramesh right to the clicked board/bed/location!
    if ((this.caretakerClickDispatch || e.shiftKey) && this.caretakerRig) {
      if (hits.length > 0) {
        const hitObj = hits[0].object;
        const boardId = hitObj.userData.boardId as InteractiveBoardId | undefined;
        if (boardId === 'climate-plc') {
          this.caretakerCallbacks.onClickDispatchTask?.('plc-round');
          return;
        }
        if (boardId === 'fpo-scada' || boardId === 'fpo-scale') {
          this.caretakerCallbacks.onClickDispatchTask?.('fpo-cold-check');
          return;
        }
        if (boardId === 'mcc-panel') {
          this.caretakerCallbacks.onClickDispatchTask?.('drip-flush');
          return;
        }
        if (boardId === 'lorawan-gateway') {
          this.caretakerCallbacks.onClickDispatchTask?.('weather-pond');
          return;
        }
        const pt = hits[0].point;
        const label = hitObj.userData.plantId
          ? 'Crop Bed Inspect'
          : hitObj.userData.sensorId || hitObj.userData.horizonSensorId
            ? 'Sensor Check'
            : hitObj.userData.fpoDoorId
              ? 'FPO Door Zone'
              : 'Selected Spot';
        this.caretakerRig.walkToPoint(
          pt.x,
          pt.z,
          label,
          this.simState.modelId === 'open-furrow',
          this.caretakerDoorMode === 'closed',
        );
        this.caretakerCallbacks.onClickDispatchPoint?.(label);
        return;
      }

      // Intersect ground plane (polyhouse y=0 or valley/FPO y=-1.05) for open click-to-walk anywhere!
      this.clickGroundPlane.constant = 0;
      const hitPoly = this.raycaster.ray.intersectPlane(this.clickGroundPlane, this.clickHitPt);
      if (hitPoly && Math.abs(this.clickHitPt.x) <= 7.5 && Math.abs(this.clickHitPt.z) <= 6.2) {
        const lbl =
          Math.abs(this.clickHitPt.x) < POLY_W && Math.abs(this.clickHitPt.z) < POLY_D
            ? 'Polyhouse Aisle'
            : 'Farm Perimeter';
        this.caretakerRig.walkToPoint(
          this.clickHitPt.x,
          this.clickHitPt.z,
          lbl,
          this.simState.modelId === 'open-furrow',
          this.caretakerDoorMode === 'closed',
        );
        this.caretakerCallbacks.onClickDispatchPoint?.(lbl);
        return;
      }
      this.clickGroundPlane.constant = 1.05;
      const hitValley = this.raycaster.ray.intersectPlane(this.clickGroundPlane, this.clickHitPt);
      if (hitValley && Math.abs(this.clickHitPt.x) < 55 && this.clickHitPt.z > -15 && this.clickHitPt.z < 60) {
        const inFpo =
          this.clickHitPt.x > WH_WORLD_X - WH_W / 2 - 2 &&
          this.clickHitPt.x < WH_WORLD_X + WH_W / 2 + 2 &&
          this.clickHitPt.z > WH_WORLD_Z - WH_D / 2 - 2 &&
          this.clickHitPt.z < WH_WORLD_Z + WH_D / 2 + 6;
        const lbl = inFpo ? 'FPO Complex' : 'Farm Road';
        this.caretakerRig.walkToPoint(
          this.clickHitPt.x,
          this.clickHitPt.z,
          lbl,
          this.simState.modelId === 'open-furrow',
          this.caretakerDoorMode === 'closed',
        );
        this.caretakerCallbacks.onClickDispatchPoint?.(lbl);
        return;
      }
    }

    if (hits.length > 0) {
      const hitObj = hits[0].object;

      // 1. Direct click on any of the 5 Mega FPO doors toggles it immediately
      const fpoDoorId = hitObj.userData.fpoDoorId as FpoDoorId | undefined;
      if (fpoDoorId) {
        this.toggleFpoDoor(fpoDoorId);
        return;
      }

      // 2. Direct click on any live 3D telemetry board opens the Live Board Control Popup
      const boardId = hitObj.userData.boardId as InteractiveBoardId | undefined;
      if (boardId) {
        this.callbacks.onBoardSelect?.(boardId);
        return;
      }

      const sensorId =
        (hitObj.userData.sensorId as string | undefined) ??
        (hitObj.userData.horizonSensorId as string | undefined);
      if (sensorId) {
        const sensor = this.sensors.find((s) => s.id === sensorId);
        const extTarget = this.precisionSensorsRig?.getSensorTarget(sensorId) ?? null;
        if (sensor || extTarget) {
          this.clearSelectedPlant();
          this.callbacks.onPlantSelect?.(null);
          this.selectedSensorId = this.selectedSensorId === sensorId ? null : sensorId;
          if (this.selectedSensorId) {
            this.sensorSelectRing.visible = true;
            if (sensor) {
              this.sensorSelectRing.position.set(
                sensor.group.position.x,
                sensor.group.position.y + 0.04,
                sensor.group.position.z,
              );
            } else if (extTarget) {
              this.sensorSelectRing.position.set(
                extTarget.worldPos.x,
                Math.max(0.05, extTarget.worldPos.y - 0.12),
                extTarget.worldPos.z,
              );
            }
            this.callbacks.onSensorSelect?.(this.computeSensorReadingById(sensorId));
          } else {
            this.sensorSelectRing.visible = false;
            this.callbacks.onSensorSelect?.(null);
          }
        }
        return;
      }

      const plantId = hitObj.userData.plantId as string | undefined;
      if (plantId) {
        const activeKind = this.getActiveCropKind();
        const plant = this.animatedPlants.find(
          (p) => p.id === plantId && p.cropKind === activeKind,
        );
        if (plant) {
          this.clearSelectedSensor();
          this.callbacks.onSensorSelect?.(null);
          this.selectedPlantId = this.selectedPlantId === plantId ? null : plantId;
          if (this.selectedPlantId) {
            this.plantSelectRing.visible = true;
            this.plantSelectRing.position.set(
              plant.group.position.x,
              plant.group.position.y + 0.025,
              plant.group.position.z,
            );
            this.callbacks.onPlantSelect?.(this.computePlantReading(plant));
          } else {
            this.plantSelectRing.visible = false;
            this.callbacks.onPlantSelect?.(null);
          }
        }
      }
    }
  };

  public refreshLayout() {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w < 10 || h < 10) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.gtaoPass) {
      this.gtaoPass.setSize(w, h);
    }
    if (this.bokehPass) {
      const bokehUniforms = this.bokehPass.uniforms as Record<string, { value: number }>;
      if (bokehUniforms.aspect) {
        bokehUniforms.aspect.value = w / Math.max(1, h);
      }
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || gl.isContextLost()) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const delta = Math.min(this.clock.getDelta(), 0.1);

    if (this.camAnimating) {
      const lambda = 7.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camTargetPos.x, lambda, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camTargetPos.y, lambda, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camTargetPos.z, lambda, delta);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camTargetLook.x, lambda, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camTargetLook.y, lambda, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camTargetLook.z, lambda, delta);

      if (this.camera.position.distanceToSquared(this.camTargetPos) < 0.0004) {
        this.camera.position.copy(this.camTargetPos);
        this.controls.target.copy(this.camTargetLook);
        this.camAnimating = false;
      }
      if (this.isWalkthrough) {
        this.camera.lookAt(this.controls.target);
      }
      this.emitOrbitMetrics();
    } else if (this.isWalkthrough) {
      // First-Person eye-level walking (WASD / Arrow keys) with polyhouse wall & door collisions
      const fwdInput =
        (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp') ? 1 : 0) -
        (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown') ? 1 : 0);
      const strafeInput =
        (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight') ? 1 : 0) -
        (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft') ? 1 : 0);

      if (fwdInput !== 0 || strafeInput !== 0) {
        const len = Math.hypot(fwdInput, strafeInput);
        const fNorm = fwdInput / len;
        const sNorm = strafeInput / len;
        const walkSpeed = 2.45 * delta;
        const sinY = Math.sin(this.walkYaw);
        const cosY = Math.cos(this.walkYaw);
        const dx = (-sinY * fNorm + cosY * sNorm) * walkSpeed;
        const dz = (-cosY * fNorm - sinY * sNorm) * walkSpeed;
        const resolved = resolveWalkCollisions(
          this.camera.position.x,
          this.camera.position.z,
          this.camera.position.x + dx,
          this.camera.position.z + dz,
          this.simState.modelId === 'open-furrow',
          this.caretakerDoorMode === 'closed',
          0.28,
          this.warehouseRig?.getDoorOpenFractions(),
        );
        this.camera.position.x = resolved.x;
        this.camera.position.z = resolved.z;
      }

      const targetEyeY = this.getTerrainFloorY(this.camera.position.x, this.camera.position.z) + 1.45;
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetEyeY, 10, delta);
      this.syncWalkCameraOrientation();
    } else if (this.skySunTrackActive) {
      // Gently keep the live sun/moon framed in Sky & Sun view as solar time advances
      _vec3B.copy(this.lastCelestialDir).normalize();
      const aimY = Math.max(0.24, _vec3B.y);
      _vec3B.set(_vec3B.x, aimY, _vec3B.z).normalize();
      const tx = this.camera.position.x + _vec3B.x * 8.5;
      const ty = this.camera.position.y + _vec3B.y * 8.5;
      const tz = this.camera.position.z + _vec3B.z * 8.5;
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, tx, 4.5, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, ty, 4.5, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, tz, 4.5, delta);
    }

    if (this.isWalkthrough) {
      this.camera.lookAt(this.controls.target);
    } else if (this.skySunTrackActive) {
      this.camera.lookAt(this.controls.target);
    } else {
      this.controls.update();
      this.enforceCameraGroundSafety();
    }

    if (this.simState.isPlaying) {
      this.simAnimTime += delta * (0.7 + this.simState.simSpeed * 0.12);
    }
    const elapsed = this.simAnimTime;
    this.skyMat.uniforms.uTime.value = elapsed;
    if (this.celestialRig) {
      this.celestialRig.update({
        sunDir: this.lastCelestialDir,
        solarHour: this.physics.climate.solarHour,
        solarElevationDeg: this.physics.climate.solarElevationDeg,
        seasonId: this.simState.seasonId ?? 'summer',
        isDay: this.lastIsDay,
        sunDayFactor: this.lastSunDayFactor,
        cloudCoverFrac: this.lastCloudCoverFrac,
        elapsed,
      });
    }
    this.topsoilShaderUniforms.uTime.value = elapsed;
    this.loamShaderUniforms.uTime.value = elapsed;
    this.subsoilShaderUniforms.uTime.value = elapsed;
    if (this.waterTableMat?.uniforms?.uTime) {
      this.waterTableMat.uniforms.uTime.value = elapsed;
    }
    if (this.bedWetUniforms) this.bedWetUniforms.uTime.value = elapsed;
    if (this.glazingCondUniforms) this.glazingCondUniforms.uTime.value = elapsed;
    if (this.foliageSssUniforms) this.foliageSssUniforms.uTime.value = elapsed;
    if (this.crownSssUniforms) this.crownSssUniforms.uTime.value = elapsed;
    if (this.lowerLeafSssUniforms) this.lowerLeafSssUniforms.uTime.value = elapsed;
    if (this.coolingPlumeRig) {
      const fanDeltaT = Math.max(0, this.physics.climate.fanSideTempC - this.physics.climate.padSideTempC);
      const plumeStrength = THREE.MathUtils.clamp(0.45 + fanDeltaT / 5.5, 0.35, 1.0);
      this.coolingPlumeRig.update(
        elapsed,
        this.polyhouseGroup.visible && this.physics.climate.fansActive,
        plumeStrength,
      );
    }
    const windMsNow = this.physics.climate.windMs ?? 2.2;
    const windFactor = THREE.MathUtils.clamp(windMsNow / 2.2, 0.5, 3.0);
    if (this.grassWindUniform) {
      this.grassWindUniform.uTime.value = elapsed;
      this.grassWindUniform.uWindFactor.value = windFactor;
    }
    if (this.treeWindUniform) {
      this.treeWindUniform.uTime.value = elapsed;
      this.treeWindUniform.uWindFactor.value = windFactor;
    }
    if (this.rainLines?.visible && this.simState.isPlaying) {
      const rp = this.rainPositions;
      const rs = this.rainSeeds;
      const count = rp.length / 6;
      const slantX = windMsNow * 0.022;
      for (let i = 0; i < count; i++) {
        const dropPhase = (elapsed * 1.45 * rs[i * 4 + 3] + (i * 0.037)) % 1;
        const y = 8.5 - dropPhase * 9.8;
        const x = rs[i * 4] - dropPhase * windMsNow * 0.36;
        const z = rs[i * 4 + 2];
        rp[i * 6] = x;
        rp[i * 6 + 1] = y;
        rp[i * 6 + 2] = z;
        rp[i * 6 + 3] = x - slantX;
        rp[i * 6 + 4] = y - 0.36;
        rp[i * 6 + 5] = z;
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Independent per-droplet animation & per-ripple opacity pulse (synced to live physics valve)
    const flowSpeed = 0.65 + (this.simState.flow / 2.4) * 0.9;
    const dropTargetY =
      this.simState.modelId === 'hydroponic-nft'
        ? 0.14
        : this.simState.modelId === 'open-furrow'
          ? 0.074
          : 0.082;
    const showDrops =
      this.physics.irrigationActive && this.simState.modelId !== 'strawberry-cocopeat';
    if (this.strawberryRig && this.simState.modelId === 'strawberry-cocopeat') {
      this.strawberryRig.update(
        this.physics.growthProgress,
        this.physics.irrigationActive,
        elapsed,
        this.simState.showRoots,
        this.physics.rootOxygenPct,
        this.physics.healthState,
      );
    }
    for (let i = 0; i < this.droplets.length; i++) {
      const item = this.droplets[i];
      item.mesh.visible = showDrops;
      item.ripple.visible = showDrops;
      if (!showDrops) continue;

      const t = (elapsed * flowSpeed + item.phaseOffset) % 1;
      item.mesh.position.y = 0.165 - t * (0.165 - dropTargetY);
      const dropScale = t < 0.18 ? 0.5 + (t / 0.18) * 0.6 : 1.0;
      item.mesh.scale.setScalar(dropScale);

      item.ripple.position.y = dropTargetY + 0.004;
      const rippleT = (t + 0.08) % 1;
      const rScale = 0.6 + rippleT * 2.1;
      item.ripple.scale.set(rScale, rScale, 1);
      item.rippleMat.opacity = Math.max(0, 0.58 * (1 - rippleT));
    }

    // Transparent pipe & tank animated water flow (scales with live flow rate, rain, and drainage)
    const pipePlaying = this.simState.isPlaying;
    const isIrrigatingNow = this.physics.irrigationActive;
    const pipeFlowVel = pipePlaying && isIrrigatingNow ? (0.65 + (this.simState.flow / 2.4) * 1.15) * delta : 0;
    if (this.dripFlowTex && pipeFlowVel > 0) {
      this.dripFlowTex.offset.y -= pipeFlowVel;
    }
    if (this.manifoldFlowTex && pipeFlowVel > 0) {
      this.manifoldFlowTex.offset.y -= pipeFlowVel * 0.85;
    }
    if (this.feedFlowTex && pipeFlowVel > 0) {
      this.feedFlowTex.offset.y += pipeFlowVel * 0.9;
    }
    if (this.boosterFlowTex && pipeFlowVel > 0) {
      this.boosterFlowTex.offset.x += pipeFlowVel * 0.95;
    }

    // Glowing water pulses moving inside lateral drip lines (-z manifold -> +z end)
    for (let i = 0; i < this.pipeFlowPulses.length; i++) {
      const pp = this.pipeFlowPulses[i];
      pp.mesh.visible = isIrrigatingNow;
      if (!isIrrigatingNow) continue;
      const pt = (elapsed * (0.45 + (this.simState.flow / 5) * 0.65) + pp.phase) % 1;
      pp.mesh.position.z = -3.56 + pt * 7.12;
    }

    // Glowing water pulses moving across rear header manifold (x = -4.15 -> +4.15)
    for (let i = 0; i < this.manifoldPulses.length; i++) {
      const mp = this.manifoldPulses[i];
      mp.mesh.visible = isIrrigatingNow;
      if (!isIrrigatingNow) continue;
      const mt = (elapsed * (0.38 + (this.simState.flow / 5) * 0.5) + mp.phase) % 1;
      mp.mesh.position.x = -4.15 + mt * 8.3;
    }

    // Fertigation A/B dosing pulses drawn from clear tanks into solenoid/manifold
    for (let i = 0; i < this.doseFlowPulses.length; i++) {
      const dp = this.doseFlowPulses[i];
      dp.mesh.visible = isIrrigatingNow && this.fertigationGroup.visible;
      if (!dp.mesh.visible) continue;
      const dt = (elapsed * (0.55 + (this.simState.flow / 5) * 0.6) + dp.phase) % 1;
      dp.curve.getPoint(dt, dp.mesh.position);
    }

    // Rainwater downspout streaming drops (visible whenever raining)
    const isRainingNow = this.physics.climate.rainMmHr > 0;
    if (this.downspoutFlowTex && pipePlaying && isRainingNow) {
      this.downspoutFlowTex.offset.x -= delta * 2.1;
    }
    if (this.downspoutCurve) {
      for (let i = 0; i < this.downspoutDrops.length; i++) {
        const dd = this.downspoutDrops[i];
        dd.mesh.visible = isRainingNow;
        if (!isRainingNow) continue;
        const dt = (elapsed * 1.1 + dd.phase) % 1;
        this.downspoutCurve.getPoint(dt, dd.mesh.position);
      }
    }

    // Exterior booster discharge pulses feeding water from cistern into polyhouse
    if (this.boosterCurve) {
      for (let i = 0; i < this.boosterPulses.length; i++) {
        const bp = this.boosterPulses[i];
        bp.mesh.visible = isIrrigatingNow;
        if (!isIrrigatingNow) continue;
        const bt = (elapsed * 0.9 + bp.phase) % 1;
        this.boosterCurve.getPoint(bt, bp.mesh.position);
      }
    }

    // Rising bubbles inside exterior transparent rainwater cistern
    const cisternLevelFrac = THREE.MathUtils.clamp(this.physics.cisternLevelPct / 100, 0.08, 1.0);
    const cisternWaterH = 0.88 * cisternLevelFrac;
    const cisternActive = isRainingNow || isIrrigatingNow;
    for (let i = 0; i < this.cisternBubbles.length; i++) {
      const cb = this.cisternBubbles[i];
      cb.mesh.visible = cisternActive;
      if (!cisternActive) continue;
      const bt = (elapsed * (isRainingNow ? 1.25 : 0.72) + cb.phase) % 1;
      cb.mesh.position.y = 0.11 + bt * Math.max(0.08, cisternWaterH - 0.05);
      cb.mesh.position.x = POLY_W + 0.86 + Math.cos(cb.angle + elapsed * 0.7) * cb.radius;
      cb.mesh.position.z = 1.05 + Math.sin(cb.angle + elapsed * 0.7) * cb.radius;
    }

    // Subtle shimmer on cistern water meniscus when active
    if (this.cisternWaterTop && cisternActive) {
      this.cisternWaterTop.position.y =
        0.08 + cisternWaterH + Math.sin(elapsed * 4.2) * (isRainingNow ? 0.008 : 0.003);
    }

    // NFT sump reservoir internal rising bubbles
    const sumpActive = this.simState.modelId === 'hydroponic-nft' && isIrrigatingNow;
    for (let i = 0; i < this.sumpBubbles.length; i++) {
      const sb = this.sumpBubbles[i];
      sb.mesh.visible = sumpActive;
      if (!sumpActive) continue;
      const st = (elapsed * 1.15 + sb.phase) % 1;
      sb.mesh.position.y = 0.04 + st * 0.14;
      sb.mesh.position.x = sb.bx + Math.sin(elapsed * 3.0 + i) * 0.015;
    }

    // Subsurface French drain tile moving water texture & outlet pulses
    const isDraining = this.physics.drainageMmHr > 0.05 && this.drainPipesGroup.visible;
    if (this.drainFlowTex && pipePlaying && isDraining) {
      this.drainFlowTex.offset.y -= delta * (0.4 + Math.min(2.2, this.physics.drainageMmHr * 1.1));
    }
    for (let i = 0; i < this.drainPulses.length; i++) {
      const dp = this.drainPulses[i];
      dp.mesh.visible = isDraining;
      if (!isDraining) continue;
      const dt = (elapsed * (0.35 + Math.min(1.5, this.physics.drainageMmHr * 0.6)) + dp.phase) % 1;
      dp.mesh.position.z = -SLAB_D * 0.48 + dt * (SLAB_D * 0.96);
    }

    // Subsurface capillary infiltration droplets descending through wetting bulb
    if (this.infiltrationGroup.visible) {
      const infSpeed = 0.42 + (this.simState.flow / 2.4) * 0.55;
      const infMaxDepth = Math.min(this.currentSoilTotalDepth * 0.72, 0.48);
      for (let i = 0; i < this.infiltrationDrops.length; i++) {
        const inf = this.infiltrationDrops[i];
        const it = (elapsed * infSpeed + inf.phaseOffset) % 1;
        inf.mesh.position.y = -0.04 - it * infMaxDepth;
        const spread = Math.sin(it * Math.PI) * 0.055;
        inf.mesh.position.x = inf.bx + Math.cos(inf.phaseOffset * 18) * spread;
        inf.mesh.position.z = inf.pz + Math.sin(inf.phaseOffset * 18) * spread;
        inf.mesh.scale.setScalar(1.05 - it * 0.5);
      }
    }

    // Subsurface deep percolation droplets beneath soil block when draining
    if (this.leachingGroup.visible) {
      const drainSpeed = 0.5 + this.physics.drainageMmHr * 0.35;
      const topY = -this.currentSoilTotalDepth;
      for (let i = 0; i < this.leachingDrops.length; i++) {
        const ld = this.leachingDrops[i];
        const lt = (elapsed * drainSpeed + ld.phaseOffset) % 1;
        ld.mesh.position.y = topY - lt * 0.24;
        ld.mesh.scale.setScalar(1 - lt * 0.45);
      }
    }

    // Polyhouse climate actuator animations (ridge vent, roll-up side curtains, shade net, exhaust fans & louvers)
    if (this.polyhouseGroup.visible) {
      const climate = this.physics.climate;
      const targetVentAngle = climate.ventOpen ? -0.44 : 0;
      this.ridgeVentFlap.rotation.z = THREE.MathUtils.damp(
        this.ridgeVentFlap.rotation.z,
        targetVentAngle,
        5,
        delta,
      );

      // Roll-up side polyfilm curtains + crank tubes lift cleanly when ridge/side vents open
      const targetCurtainScale = climate.ventOpen ? 0.28 : 0.94;
      const targetCrankY = POLY_H - 0.02 - targetCurtainScale * (POLY_H - 0.26);
      for (let i = 0; i < this.sideCurtains.length; i++) {
        this.sideCurtains[i].scale.y = THREE.MathUtils.damp(
          this.sideCurtains[i].scale.y,
          targetCurtainScale,
          4.5,
          delta,
        );
      }
      for (let i = 0; i < this.sideCrankBars.length; i++) {
        this.sideCrankBars[i].position.y = THREE.MathUtils.damp(
          this.sideCrankBars[i].position.y,
          targetCrankY,
          4.5,
          delta,
        );
      }

      const targetShadeScale = climate.shadeActive ? 1.0 : 0.06;
      this.shadeNetMesh.scale.z = THREE.MathUtils.damp(
        this.shadeNetMesh.scale.z,
        targetShadeScale,
        4.5,
        delta,
      );

      // Gravity backdraft louvers swing open under exhaust airflow when fans are active
      const targetLouverRot = climate.fansActive ? 1.05 : 0.0;
      for (let i = 0; i < this.fanLouvers.length; i++) {
        this.fanLouvers[i].rotation.x = THREE.MathUtils.damp(
          this.fanLouvers[i].rotation.x,
          targetLouverRot,
          7.5,
          delta,
        );
      }

      if (climate.fansActive && this.simState.isPlaying) {
        const fanSpin = delta * 12;
        for (let i = 0; i < this.fanBlades.length; i++) {
          this.fanBlades[i].rotation.z += fanSpin;
        }
      }
      if (climate.hafActive && this.simState.isPlaying) {
        const hafSpin = delta * 15;
        for (let i = 0; i < this.hafFanBlades.length; i++) {
          this.hafFanBlades[i].rotation.z += hafSpin;
        }
      }

      if (this.airflowGroup.visible) {
        for (let i = 0; i < this.airflowStreams.length; i++) {
          const st = this.airflowStreams[i];
          const at = (elapsed * 0.85 + st.phase) % 1;
          st.mesh.position.z = POLY_D * 0.9 - at * (POLY_D * 1.8);
          st.mesh.position.y = st.y + Math.sin(at * Math.PI) * 0.14;
          st.mesh.scale.z = 0.6 + Math.sin(at * Math.PI) * 0.65;
        }
      }

      if (this.ventPlumesGroup.visible) {
        for (let i = 0; i < this.ventPlumes.length; i++) {
          const vp = this.ventPlumes[i];
          const vt = (elapsed * 0.75 + vp.phase) % 1;
          vp.mesh.position.y = POLY_RIDGE + 0.04 + vt * 0.48;
          vp.mesh.position.x = 0.2 + vt * 0.16;
          vp.mesh.scale.setScalar(1 - vt * 0.55);
        }
      }

      if (this.padWaterGroup.visible && this.padWetFilmMat) {
        this.padWetFilmMat.uniforms.uTime.value = elapsed;
      }

      if (this.foggerGroup.visible) {
        for (let i = 0; i < this.foggerDrops.length; i++) {
          const fd = this.foggerDrops[i];
          const ft = (elapsed * 1.4 + fd.phase) % 1;
          fd.mesh.position.y = POLY_H - 0.08 - ft * 1.15;
          fd.mesh.position.x = fd.bx + Math.sin(ft * 6 + fd.phase * 10) * 0.025;
          fd.mesh.scale.setScalar(1 - ft * 0.45);
        }
      }
    }

    // Atmospheric dust motes, mist cloud puffs, fertigation & NFT nutrient micro-bubbles
    if (this.atmosphereRig) {
      if (this.atmosphereRig.dustPoints.visible) {
        const dp = this.atmosphereRig.dustPositions;
        const ds = this.atmosphereRig.dustSeeds;
        for (let i = 0; i < dp.length; i += 3) {
          dp[i] = ds[i] + Math.sin(elapsed * 0.45 + i * 0.37) * 0.16;
          dp[i + 1] = ds[i + 1] + Math.sin(elapsed * 0.6 + i * 0.53) * 0.12;
          dp[i + 2] = ds[i + 2] + Math.cos(elapsed * 0.4 + i * 0.29) * 0.16;
        }
        (this.atmosphereRig.dustPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
      if (this.atmosphereRig.mistHazeGroup.visible) {
        for (let i = 0; i < this.atmosphereRig.mistPuffs.length; i++) {
          const mp = this.atmosphereRig.mistPuffs[i];
          mp.mesh.position.x = mp.baseX + Math.sin(elapsed * 0.35 + mp.phase * 6) * 0.22;
          mp.mesh.position.y = mp.baseY + Math.cos(elapsed * 0.48 + mp.phase * 5) * 0.08;
        }
      }
      if (this.atmosphereRig.tankBubblesGroup.visible) {
        for (let i = 0; i < this.atmosphereRig.tankBubbles.length; i++) {
          const tb = this.atmosphereRig.tankBubbles[i];
          const bt = (elapsed * 0.95 + tb.phase) % 1;
          tb.mesh.position.y = tb.baseY + bt * tb.spanY;
          tb.mesh.scale.setScalar(0.65 + Math.sin(bt * Math.PI) * 0.55);
        }
      }
    }
    if (this.nftBubblesGroup.visible) {
      for (let i = 0; i < this.nftBubbles.length; i++) {
        const nb = this.nftBubbles[i];
        const nt = (elapsed * 0.32 + nb.phase) % 1;
        nb.mesh.position.z = -3.4 + nt * 6.8;
        nb.mesh.position.x = nb.bx + Math.sin(elapsed * 3.5 + i) * 0.04;
      }
    }

    // 3D Hydrological Flux Arrows (Transpiration, Infiltration, Drainage)
    if (this.fluxRig) {
      if (this.fluxRig.transpirationGroup.visible) {
        const etSpeed = 0.35 + Math.min(1.2, this.physics.etMmHr * 1.4);
        const canopyTop =
          this.simState.modelId === 'strawberry-cocopeat'
            ? 1.16
            : this.simState.modelId === 'hydroponic-nft'
              ? 0.46
              : 0.42 + this.physics.growthProgress * 0.38;
        for (let i = 0; i < this.fluxRig.transpirationArrows.length; i++) {
          const a = this.fluxRig.transpirationArrows[i];
          const at = (elapsed * etSpeed + a.phase) % 1;
          a.group.position.y = canopyTop + at * 0.36;
          a.group.scale.setScalar(0.75 + Math.sin(at * Math.PI) * 0.35);
        }
      }
      if (this.fluxRig.infiltrationGroup.visible) {
        const infS = 0.55 + (this.simState.flow / 2.4) * 0.45;
        for (let i = 0; i < this.fluxRig.infiltrationArrows.length; i++) {
          const a = this.fluxRig.infiltrationArrows[i];
          const at = (elapsed * infS + a.phase) % 1;
          a.group.position.y = -0.06 - at * Math.min(0.32, this.currentSoilTotalDepth * 0.55);
        }
      }
      if (this.fluxRig.drainageGroup.visible) {
        const dSpeed = 0.5 + this.physics.drainageMmHr * 0.35;
        const drainY = this.drainPipesGroup.position.y;
        for (let i = 0; i < this.fluxRig.drainageArrows.length; i++) {
          const a = this.fluxRig.drainageArrows[i];
          const at = (elapsed * dSpeed + a.phase) % 1;
          a.group.position.y = drainY;
          a.group.position.z = a.bz + at * 0.26;
        }
      }
    }

    // Pollinator Bumblebees hovering over flower trusses
    if (this.pollinatorsGroup?.visible) {
      for (let i = 0; i < this.pollinatorBees.length; i++) {
        const b = this.pollinatorBees[i];
        const t = elapsed * b.speed + b.phase;
        const nx = b.centerX + Math.cos(t) * b.radius;
        const nz = b.centerZ + Math.sin(t * 1.4) * b.radius * 0.85;
        const ny = b.baseY + Math.sin(t * 2.3) * 0.07;
        b.group.position.set(nx, ny, nz);
        b.group.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t * 1.4) * 1.4);
        const flap = Math.sin(elapsed * 42 + b.phase) * 0.65;
        b.wingL.rotation.z = flap;
        b.wingR.rotation.z = -flap;
      }
    }

    const isDryStress = this.physics.healthState === 'DRY STRESS';
    const isHeatCurl = this.physics.climate.tempC > 34.5;
    const leafDroop = (isDryStress ? 0.28 : 0) + (isHeatCurl ? 0.14 : 0);
    const seedlingUnfurl = THREE.MathUtils.clamp(1 - this.physics.growthProgress * 3.2, 0, 1) * -0.32;
    const wiltTilt = isDryStress ? 0.055 : 0;
    const fanFlutter = this.physics.climate.fansActive ? 1.85 : 1.0;
    for (let i = 0; i < this.animatedPlants.length; i++) {
      const p = this.animatedPlants[i];
      if (!p.group.parent?.visible) continue;
      p.foliageGroup.rotation.z = Math.sin(elapsed * 1.4 * fanFlutter + p.phaseOffset) * 0.02 + wiltTilt;
      p.foliageGroup.rotation.x = Math.cos(elapsed * 1.1 * fanFlutter + p.phaseOffset) * 0.015;
      for (let l = 0; l < p.leaves.length; l++) {
        const lf = p.leaves[l];
        lf.mesh.rotation.x =
          lf.baseRotX +
          seedlingUnfurl +
          leafDroop +
          Math.sin(elapsed * 2.2 * fanFlutter + p.phaseOffset + l * 0.7) * 0.04;
      }
    }

    // Highlight soil horizon seams dynamically when inspecting S-01 / S-02 / S-03
    const activeHorizonSensor = this.hoveredSensorId ?? this.selectedSensorId;
    this.seamTopMat.opacity = activeHorizonSensor === 'S-01' ? 1.0 : 0.62;
    this.seamMidMat.opacity = activeHorizonSensor === 'S-02' ? 1.0 : 0.58;
    this.seamBotMat.opacity = activeHorizonSensor === 'S-03' ? 1.0 : 0.58;

    for (let i = 0; i < this.sensors.length; i++) {
      const s = this.sensors[i];
      const mat = s.beacon.material as THREE.MeshStandardMaterial;
      const isSelected = s.id === this.selectedSensorId;
      const isHovered = s.id === this.hoveredSensorId;
      if (isSelected) {
        mat.color.setHex(0x5eead4);
        mat.emissive.setHex(0x5eead4);
        mat.emissiveIntensity = 1.6;
        s.beacon.scale.setScalar(1.32);
      } else if (isHovered) {
        mat.color.setHex(0xfb923c);
        mat.emissive.setHex(0xfb923c);
        mat.emissiveIntensity = 1.4;
        s.beacon.scale.setScalar(1.2);
      } else {
        mat.color.setHex(0xfb923c);
        mat.emissive.setHex(0xfb923c);
        mat.emissiveIntensity = 0.85;
        s.beacon.scale.setScalar(1.0);
      }
    }

    if (this.simState.isPlaying && this.anemometerRotor) {
      const windSpeed = this.physics.climate.windMs ?? 2.2;
      const windSpin = delta * (1.2 + windSpeed * 1.9);
      this.anemometerRotor.rotation.y += windSpin;
    }
    if (this.simState.isPlaying && this.windVaneRotor) {
      const gustFreq = 0.45 + (this.physics.climate.windMs ?? 2.2) * 0.14;
      this.windVaneRotor.rotation.y = Math.sin(elapsed * gustFreq) * 0.34 + 0.35;
    }

    // Photorealism upgrade: puddles, ripples, gauge needles, wild grass sway & live rain wetness
    if (this.realismRig) {
      const clim = this.physics.climate;
      this.realismRig.update(delta, elapsed, {
        rainMmHr: clim.rainMmHr,
        irrigationActive: this.physics.irrigationActive,
        flowLph: this.simState.flow,
        windMs: clim.windMs ?? 2.2,
        sunDayFactor: this.lastSunDayFactor,
        isDay: this.lastIsDay,
        fansActive: clim.fansActive,
        ventOpen: clim.ventOpen,
        showPolyhouse: this.polyhouseGroup.visible,
        isOpenFurrow: this.simState.modelId === 'open-furrow',
        isPlaying: this.simState.isPlaying,
        sunDir: this.skyMat.uniforms.uSunDir.value,
        skyColor: this.waterSkyColor,
      });
      const wet = this.realismRig.getWetness();
      if (this.gravelMatRef) {
        this.gravelMatRef.roughness = 0.94 - wet * 0.58;
        const gMul = 0.78 - wet * 0.24;
        this.gravelMatRef.color.setRGB(gMul, gMul + 0.02, gMul + 0.01);
      }
      if (this.swaleMatRef) {
        this.swaleMatRef.roughness = 0.95 - wet * 0.62;
        const sMul = 0.6 - wet * 0.22;
        this.swaleMatRef.color.setRGB(sMul, sMul + 0.02, sMul + 0.01);
      }
      if (this.curbMatRef) {
        this.curbMatRef.roughness = 0.88 - wet * 0.48;
        const cMul = 0.68 - wet * 0.2;
        this.curbMatRef.color.setRGB(cMul, cMul + 0.02, cMul + 0.01);
      }
      if (this.soilGroundMatRef) {
        this.soilGroundMatRef.roughness = 0.94 - wet * 0.34;
        const soilTint =
          this.simState.soilType === 'sandy-loam'
            ? [1.06, 1.0, 0.9]
            : this.simState.soilType === 'clay-loam'
              ? [1.04, 0.93, 0.89]
              : [1.0, 1.0, 0.98];
        const wDark = 1.0 - wet * 0.16;
        this.soilGroundMatRef.color.setRGB(
          soilTint[0] * wDark,
          soilTint[1] * wDark,
          soilTint[2] * wDark,
        );
      }
    }

    // Live procedural Web Audio ambience (no-op while muted)
    this.farmAmbience.update(
      {
        windMs: this.physics.climate.windMs ?? 2.2,
        rainMmHr: this.physics.climate.rainMmHr,
        irrigationActive: this.physics.irrigationActive,
        fansActive: this.physics.climate.fansActive,
        flowLph: this.simState.flow,
        isPlaying: this.simState.isPlaying,
      },
      elapsed,
    );

    // Shared mechanistic agronomy metrics (including farmer maintenance checklist effect)
    const maintDoneCount = this.warehouseState.maintenance.filter((t) => t.completed).length;
    const adv = computeAdvancedAgronomy(
      this.physics,
      this.simState,
      this.scientificOverlays.faultMode,
      maintDoneCount,
    );

    // Sync 1D soil thermal wave temperatures into cutaway shaders
    this.topsoilShaderUniforms.uTempTop.value = adv.soilThermal.surface5cmC;
    this.topsoilShaderUniforms.uTempBot.value = adv.soilThermal.loam25cmC;
    this.loamShaderUniforms.uTempTop.value = adv.soilThermal.loam25cmC;
    this.loamShaderUniforms.uTempBot.value = adv.soilThermal.subsoil48cmC;
    this.subsoilShaderUniforms.uTempTop.value = adv.soilThermal.subsoil48cmC;
    this.subsoilShaderUniforms.uTempBot.value = adv.soilThermal.bedrock65cmC;

    // Next-gen 3D scientific overlays: cloud shadows, thermal ribbon, pipe PSI, hydro-tomography slice & fault beacon
    if (this.scientificRig) {
      const soilProf = SOIL_PROFILES[this.simState.soilType];
      this.scientificRig.update(delta, elapsed, {
        cloudCoverPct: this.physics.climate.cloudCoverPct,
        windMs: this.physics.climate.windMs ?? 2.2,
        isDay: this.lastIsDay,
        sunDayFactor: this.lastSunDayFactor,
        padSideTempC: this.physics.climate.padSideTempC,
        fanSideTempC: this.physics.climate.fanSideTempC,
        topsoilVwc: this.physics.topsoilVwc,
        loamVwc: this.physics.loamVwc,
        subsoilVwc: this.physics.subsoilVwc,
        matricKpa: this.physics.matricKpa,
        ecDsM: this.physics.ecDsM,
        darcyFluxTopLoamMmHr: this.physics.darcyFluxTopLoamMmHr ?? 0,
        darcyFluxLoamSubMmHr: this.physics.darcyFluxLoamSubMmHr ?? 0,
        lateralSpread: soilProf.lateralSpread,
        fertigationMode: this.simState.fertigationMode,
        irrigationActive: this.physics.irrigationActive,
        soilDepthM: Math.max(0.55, this.currentSoilTotalDepth),
        isOpenFurrow: this.simState.modelId === 'open-furrow',
        isNft:
          this.simState.modelId === 'hydroponic-nft' ||
          this.simState.modelId === 'strawberry-cocopeat',
        isPlaying: this.simState.isPlaying,
        options: this.scientificOverlays,
        metrics: adv,
      });
    }

    // External Plant Photosynthesis & Day-Night Cycle 3D Visualization (Hero Study Tree + 12 Shelterbelt Trees)
    const extPhoto = computeExternalPhotosynthesis(this.physics, this.simState);
    const showPhotoSys = Boolean(this.scientificOverlays.showPhotosynthesisSystem);
    if (this.treePhotoUniforms) {
      this.treePhotoUniforms.uPhotoActivity.value = extPhoto.chlorophyllActivity;
      this.treePhotoUniforms.uRespirationGlow.value = extPhoto.respirationGlow;
      this.treePhotoUniforms.uShowPhotoOverlay.value = showPhotoSys ? 1.0 : 0.0;
      this.treePhotoUniforms.uNpqHeat.value = extPhoto.isDay
        ? THREE.MathUtils.clamp((extPhoto.outdoorParUmol - 1050) / 750, 0, 1)
        : 0;
      this.treePhotoUniforms.uSunDir.value.copy(this.lastCelestialDir).normalize();
    }
    if (this.externalPhotoRig) {
      this.externalPhotoRig.update(delta, elapsed, {
        snapshot: extPhoto,
        sunDir: this.lastCelestialDir,
        showSystem: showPhotoSys,
        isPlaying: this.simState.isPlaying,
      });
    }
    if (this.polyhouseMicroRig) {
      const clim = this.physics.climate;
      this.polyhouseMicroRig.update(delta, elapsed, {
        isDay: this.lastIsDay,
        rhPct: clim.rhPct,
        vpdKpa: clim.vpdKpa,
        irrigating: this.physics.irrigationActive,
        coolingActive: clim.fansActive || clim.foggerActive,
        fanPower: clim.fansActive ? 1.0 : 0.0,
        cropGrowthFrac: THREE.MathUtils.clamp(this.physics.growthProgress, 0.12, 1.0),
        isPlaying: this.simState.isPlaying,
        isOpenField: !this.polyhouseGroup.visible,
        modelId: this.simState.modelId,
      });
    }
    if (this.farmYardMicroRig) {
      const clim = this.physics.climate;
      this.farmYardMicroRig.update(delta, elapsed, {
        isDay: this.lastIsDay,
        isRaining: (clim.rainMmHr ?? 0) > 0.2,
        windFactor: THREE.MathUtils.clamp((clim.windMs ?? 2.2) / 3.0, 0.4, 2.2),
        isPlaying: this.simState.isPlaying,
      });
    }

    // 3D Volumetric Clouds, Sun God-Rays, Storm Lightning, Polyhouse Airflow Streamlines & IPM Sticky Traps
    const pestLive = computePestDiseaseMetrics(this.physics, this.simState, adv, this.biocontrolState);
    if (Math.abs(pestLive.canopyLesionFactor - this.lastCanopyLesionFactor) > 0.004) {
      this.lastCanopyLesionFactor = pestLive.canopyLesionFactor;
      const effChlorosis = THREE.MathUtils.clamp(
        this.lastBaseChlorosisStress + this.lastCanopyLesionFactor * 0.42,
        0,
        1,
      );
      const effTipBurn = THREE.MathUtils.clamp(
        this.lastBaseTipBurnStress + this.lastCanopyLesionFactor * 0.35,
        0,
        1,
      );
      [this.foliageSssUniforms, this.crownSssUniforms, this.lowerLeafSssUniforms].forEach((u) => {
        if (!u) return;
        u.uChlorosis.value = effChlorosis;
        u.uTipBurn.value = effTipBurn;
      });
    }
    if (this.atmosphereAirflowRig) {
      const clim = this.physics.climate;
      this.atmosphereAirflowRig.update(delta, elapsed, {
        isDay: this.lastIsDay,
        solarWm2: clim.solarWm2,
        cloudCoverPct: clim.cloudCoverPct,
        windMs: clim.windMs ?? 2.2,
        rainMmHr: clim.rainMmHr,
        sunDir: this.lastCelestialDir,
        showPolyhouse: this.polyhouseGroup.visible,
        fansActive: clim.fansActive,
        hafActive: clim.hafActive,
        ventOpen: clim.ventOpen,
        foggerActive: clim.foggerActive,
        co2DosingActive: clim.co2DosingActive,
        showAirflowStreamlines: this.scientificOverlays.showAirflowStreamlines !== false,
        showStickyTraps:
          this.scientificOverlays.showStickyTraps !== false &&
          this.biocontrolState.stickyTrapsDeployed,
        stickyTrapCatchCount: pestLive.stickyTrapCountPerCard,
        predatoryMitesActive: this.biocontrolState.predatoryMitesActive,
        isPlaying: this.simState.isPlaying,
      });
    }

    // Update live Blossom-End Rot (BER) fruit lesion shader uniforms from mechanistic agronomy model
    const berFrac = THREE.MathUtils.clamp(adv.berRiskPct / 100, 0, 1);
    for (let i = 0; i < this.tomatoBerUniforms.length; i++) {
      this.tomatoBerUniforms[i].uBerRisk.value = berFrac;
    }

    if (this.ceaEcologyRig) {
      this.ceaEcologyRig.update({
        rainMmHr: this.physics.climate.rainMmHr,
        drainageMmHr: this.physics.drainageMmHr,
        infiltrationMmHr: this.physics.infiltrationMmHr,
        leachatePct: adv.leachatePct,
        ecDsM: this.physics.ecDsM,
        parUmol: this.physics.climate.parUmol,
        dliMolSqM: this.physics.climate.dliMolSqM,
        solarWm2: this.physics.climate.solarWm2,
        tempC: this.physics.climate.tempC,
        rhPct: this.physics.climate.rhPct,
        vpdKpa: this.physics.climate.vpdKpa,
        windMs: this.physics.climate.windMs ?? 2.0,
        difC: adv.difC,
        fruitSetPct: adv.fruitSetPct,
        pestRiskPct: adv.pestRiskPct,
        growthProgress: this.physics.growthProgress,
        irrigationActive: this.physics.irrigationActive,
        fansActive: this.physics.climate.fansActive,
        hafActive: this.physics.climate.hafActive,
        isOpenFurrow: this.simState.modelId === 'open-furrow',
        isNft:
          this.simState.modelId === 'hydroponic-nft' ||
          this.simState.modelId === 'strawberry-cocopeat',
        isDay: this.lastIsDay,
        isPlaying: this.simState.isPlaying,
        showPolyhouse: this.polyhouseGroup.visible,
        sunDir: this.skyMat.uniforms.uSunDir.value,
        skyColor: this.waterSkyColor,
        delta,
        elapsed,
      });
    }

    // Update FPO Packhouse Co-Worker Sunita (#10)
    let coworkerPosArg: THREE.Vector3 | null = null;
    if (this.fpoCoworkerRig) {
      this.fpoCoworkerRig.update({
        delta,
        elapsed,
        enabled: this.fpoCoworkerEnabled,
        isPlaying: this.simState.isPlaying,
        modelId: this.simState.modelId,
        batchCount: this.warehouseState.batches.length,
      });
      if (this.fpoCoworkerEnabled) {
        this.fpoCoworkerRig.getWorldPosition(this.coworkerPosScratch);
        coworkerPosArg = this.coworkerPosScratch;
        const st = this.fpoCoworkerRig.getStatusText();
        if (st !== this.lastCoworkerStatus) {
          this.lastCoworkerStatus = st;
          this.caretakerCallbacks.onCoworkerStatus?.(st);
        }
      }
    }

    if (this.caretakerRig) {
      // In First-Person Walk-Through mode, WASD / Arrows move the user camera instead of Ramesh
      const mx = this.isWalkthrough
        ? 0
        : (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight') ? 1 : 0) -
          (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft') ? 1 : 0);
      const mz = this.isWalkthrough
        ? 0
        : (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown') ? 1 : 0) -
          (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp') ? 1 : 0);

      this.caretakerRig.update({
        delta,
        elapsed,
        mode: this.caretakerMode,
        doorMode: this.caretakerDoorMode,
        activeTaskId: this.caretakerTaskId,
        commandSeq: this.caretakerCommandSeq,
        manualMoveX: mx,
        manualMoveZ: mz,
        isOpenFurrow: this.simState.modelId === 'open-furrow',
        isPlaying: this.simState.isPlaying,
        modelId: this.simState.modelId,
        seasonId: this.simState.seasonId,
        weatherId: this.simState.weatherId,
        solarHour: this.physics.climate.solarHour,
        isEmergency: this.caretakerIsEmergency,
      });

      this.caretakerRig.getWorldPosition(_vec3A);
      const facing = this.caretakerRig.getFacingAngle();
      const hStage = this.caretakerRig.getHarvestStage();

      // Update Electric Polyhouse Harvest Cart (#5)
      if (this.electricCartRig) {
        this.electricCartRig.update({
          delta,
          elapsed,
          caretakerPos: _vec3A,
          caretakerFacing: facing,
          haulingToFpo: hStage === 'to-warehouse',
          returningFromFpo: hStage === 'returning',
          storingAtFpo: hStage === 'storing',
          modelId: this.simState.modelId,
          isDuskOrNight: !this.lastIsDay,
        });
      }

      // Update Zero-GC Caretaker Micro-Particles (#6)
      if (this.caretakerParticlesRig) {
        this.caretakerParticlesRig.update({
          delta,
          origin: _vec3A,
          facingAngle: facing,
          kind: this.caretakerRig.getActiveParticleKind(),
        });
      }

      if (this.polyhouseDoorsRig) {
        this.polyhouseDoorsRig.update(
          delta,
          elapsed,
          _vec3A,
          this.caretakerDoorMode,
          this.simState.modelId === 'open-furrow',
          this.isWalkthrough ? this.camera.position : null,
        );
      }

      // 3-Way Caretaker Camera Mode (#8): 'orbit' | 'shoulder' | 'pov'
      const inPov = this.caretakerCameraMode === 'pov' && !this.isWalkthrough;
      this.caretakerRig.setFirstPersonHideHead(inPov);

      if (inPov && !this.camAnimating) {
        const fx = Math.sin(facing);
        const fz = Math.cos(facing);
        const bob = Math.sin(elapsed * 8.0) * 0.014;
        const eyeX = _vec3A.x + fx * 0.08;
        const eyeY = _vec3A.y + 1.24 + bob;
        const eyeZ = _vec3A.z + fz * 0.08;
        const lerpF = 1 - Math.exp(-10.0 * delta);
        this.camera.position.x += (eyeX - this.camera.position.x) * lerpF;
        this.camera.position.y += (eyeY - this.camera.position.y) * lerpF;
        this.camera.position.z += (eyeZ - this.camera.position.z) * lerpF;
        const lookX = _vec3A.x + fx * 4.2;
        const lookY = _vec3A.y + 1.06;
        const lookZ = _vec3A.z + fz * 4.2;
        this.controls.target.x += (lookX - this.controls.target.x) * lerpF;
        this.controls.target.y += (lookY - this.controls.target.y) * lerpF;
        this.controls.target.z += (lookZ - this.controls.target.z) * lerpF;
        this.lastCaretakerPos.copy(_vec3A);
        this.hasLastCaretakerPos = true;
      } else if (this.caretakerCameraMode === 'shoulder' && !this.camAnimating && !this.isWalkthrough) {
        const fx = Math.sin(facing);
        const fz = Math.cos(facing);
        const rx = fz;
        const rz = -fx;
        const desiredPosX = _vec3A.x - fx * 2.15 + rx * 0.36;
        const desiredPosY = _vec3A.y + 1.62;
        const desiredPosZ = _vec3A.z - fz * 2.15 + rz * 0.36;
        const desiredLookX = _vec3A.x + fx * 1.15;
        const desiredLookY = _vec3A.y + 0.96;
        const desiredLookZ = _vec3A.z + fz * 1.15;
        const posLerp = 1 - Math.exp(-4.2 * delta);
        const lookLerp = 1 - Math.exp(-6.5 * delta);
        this.camera.position.x += (desiredPosX - this.camera.position.x) * posLerp;
        this.camera.position.y += (desiredPosY - this.camera.position.y) * posLerp;
        this.camera.position.z += (desiredPosZ - this.camera.position.z) * posLerp;
        this.controls.target.x += (desiredLookX - this.controls.target.x) * lookLerp;
        this.controls.target.y += (desiredLookY - this.controls.target.y) * lookLerp;
        this.controls.target.z += (desiredLookZ - this.controls.target.z) * lookLerp;
        this.lastCaretakerPos.copy(_vec3A);
        this.hasLastCaretakerPos = true;
      } else {
        this.hasLastCaretakerPos = false;
      }

      // Update High-Graphics Transport Fleet (Indoor FPO Forklift + Farm Shuttle + Cold-Chain Reefer)
      let fleetActors: THREE.Vector3[] | null = null;
      if (this.transportFleetRig) {
        this.transportFleetRig.update({
          delta,
          elapsed,
          isPlaying: this.simState.isPlaying,
          isDay: this.lastIsDay,
          modelId: this.simState.modelId,
          warehouseState: this.warehouseState,
        });
        fleetActors = this.transportFleetRig.getActorPositions();

        if (this.callbacks.onFleetTelemetry) {
          const ft = this.transportFleetRig.getTelemetry();
          const sig = `${ft.autoFleet ? 1 : 0}|${ft.forkliftStatus}|${ft.forkliftPalletsMoved}|${ft.shuttleStatus}|${ft.shuttleTrips}|${ft.reeferStatus}|${ft.reeferDispatches}`;
          if (sig !== this.lastFleetSig) {
            this.lastFleetSig = sig;
            this.callbacks.onFleetTelemetry(ft);
          }
        }

        // Smooth vehicle chase camera when user focuses Forklift / Farm Shuttle / Reefer
        if (this.followVehicleId && !this.camAnimating && !this.isWalkthrough) {
          const vp = this.transportFleetRig.getVehiclePosition(
            this.followVehicleId,
            this.vehFocusScratch,
          );
          const vf = this.transportFleetRig.getVehicleFacing(this.followVehicleId);
          const fx = Math.sin(vf);
          const fz = Math.cos(vf);
          const distBack =
            this.followVehicleId === 'forklift'
              ? 4.0
              : this.followVehicleId === 'farm-shuttle'
                ? 6.4
                : 9.8;
          const sideOff =
            this.followVehicleId === 'forklift'
              ? 2.2
              : this.followVehicleId === 'farm-shuttle'
                ? 3.4
                : 5.2;
          const camH =
            this.followVehicleId === 'forklift'
              ? 2.45
              : this.followVehicleId === 'farm-shuttle'
                ? 3.5
                : 4.85;
          const lookH = this.followVehicleId === 'reefer' ? 1.65 : 1.08;
          const lerpF = 1 - Math.exp(-3.6 * delta);
          this.camera.position.x += (vp.x - fx * distBack + fz * sideOff - this.camera.position.x) * lerpF;
          this.camera.position.y += (vp.y + camH - this.camera.position.y) * lerpF;
          this.camera.position.z += (vp.z - fz * distBack - fx * sideOff - this.camera.position.z) * lerpF;
          this.controls.target.x += (vp.x - this.controls.target.x) * lerpF;
          this.controls.target.y += (vp.y + lookH - this.controls.target.y) * lerpF;
          this.controls.target.z += (vp.z - this.controls.target.z) * lerpF;
        }
      }

      if (this.warehouseRig) {
        this.warehouseRig.update(
          delta,
          elapsed,
          this.warehouseState,
          this.lastIsDay,
          this.simState.isPlaying,
          _vec3A,
          this.isWalkthrough ? this.camera.position : null,
          coworkerPosArg,
          fleetActors,
        );
        this.emitFpoDoorSnapshot();
      }
    } else {
      let fleetActors: THREE.Vector3[] | null = null;
      if (this.transportFleetRig) {
        this.transportFleetRig.update({
          delta,
          elapsed,
          isPlaying: this.simState.isPlaying,
          isDay: this.lastIsDay,
          modelId: this.simState.modelId,
          warehouseState: this.warehouseState,
        });
        fleetActors = this.transportFleetRig.getActorPositions();
      }
      if (this.polyhouseDoorsRig) {
        this.polyhouseDoorsRig.update(
          delta,
          elapsed,
          null,
          this.caretakerDoorMode,
          this.simState.modelId === 'open-furrow',
          this.isWalkthrough ? this.camera.position : null,
        );
      }
      if (this.warehouseRig) {
        this.warehouseRig.update(
          delta,
          elapsed,
          this.warehouseState,
          this.lastIsDay,
          this.simState.isPlaying,
          null,
          this.isWalkthrough ? this.camera.position : null,
          coworkerPosArg,
          fleetActors,
        );
        this.emitFpoDoorSnapshot();
      }
    }

    // 1-Second live soil/substrate OLED clock refresh even between physics ticks
    if (this.simState.showSensors) {
      const wallSec = Math.floor(Date.now() / 1000);
      if (wallSec !== this.lastSoilOledSec) {
        this.lastSoilOledSec = wallSec;
        const probeReadings = computeProbeReadings(this.physics, this.simState);
        for (let idx = 0; idx < this.sensors.length; idx++) {
          const s = this.sensors[idx];
          const reading = probeReadings[idx];
          if (reading) {
            s.oled.update(
              s.id,
              s.depthCm,
              reading.moisturePct,
              reading.ecDsM,
              reading.tempC,
              this.selectedSensorId === s.id,
              {
                matricKpa: reading.matricKpa,
                rootOxygenPct: this.physics.rootOxygenPct,
                status: reading.status,
                optMinPct: reading.optimalMinPct,
                optMaxPct: reading.optimalMaxPct,
                sparkline: reading.sparkline,
                batteryPct: reading.batteryPct,
                isDay: this.lastIsDay,
              },
            );
          }
        }
      }
    }

    // Update Advanced Polyhouse, Soil Cutaway, Paved Road & FPO Logistics Micro-Details (Upgrades #1–#15)
    {
      const clim = this.physics.climate;
      let activeActorPos: THREE.Vector3 | null = null;
      if (this.caretakerRig) {
        this.caretakerRig.getWorldPosition(_vec3A);
        activeActorPos = _vec3A;
      } else if (this.isWalkthrough) {
        activeActorPos = this.camera.position;
      }

      if (this.polyhouseAdvMicroRig) {
        this.polyhouseAdvMicroRig.update(delta, elapsed, {
          isDay: this.lastIsDay,
          tempC: clim.tempC,
          vpdKpa: clim.vpdKpa,
          irrigating: this.physics.irrigationActive,
          drainageMmHr: this.physics.drainageMmHr,
          foggerActive: clim.foggerActive,
          fanPower: clim.fansActive ? 1.0 : 0.0,
          isPlaying: this.simState.isPlaying,
          isOpenField: !this.polyhouseGroup.visible,
          modelId: this.simState.modelId,
          actorPos: activeActorPos,
        });
      }

      if (this.roadFpoMicroRig) {
        let totalStoredKg = 0;
        for (let i = 0; i < this.warehouseState.batches.length; i++) {
          totalStoredKg += this.warehouseState.batches[i].weightKg;
        }
        const coldOpenFrac = this.warehouseRig?.getDoorOpenFractions()['cold-blast'] ?? 0;
        this.roadFpoMicroRig.update(delta, elapsed, {
          isDay: this.lastIsDay,
          isRaining: (clim.rainMmHr ?? 0) > 0.2,
          isPlaying: this.simState.isPlaying,
          storedKg: totalStoredKg,
          actorPos: activeActorPos,
          walkCamPos: this.isWalkthrough ? this.camera.position : null,
          coldDoorOpenFrac: coldOpenFrac,
        });
      }

      // Single-axis sun-tracking solar PV rack tilt + shimmering cistern meniscus & water/solar/graphics upgrades
      const sunTrackNorm = THREE.MathUtils.clamp((clim.solarHour - 12.0) / 6.0, -1, 1);
      const targetPvTilt = this.lastIsDay ? -sunTrackNorm * 0.44 : -0.18;
      this.pvCurrentTilt = THREE.MathUtils.damp(this.pvCurrentTilt, targetPvTilt, 2.2, delta);
      if (this.pvRackGroup) {
        this.pvRackGroup.rotation.z = this.pvCurrentTilt;
      }
      if (this.groundPvUniforms) {
        this.groundPvUniforms.uSunDir.value.copy(this.lastCelestialDir);
        this.groundPvUniforms.uIrradiance.value = THREE.MathUtils.clamp(clim.solarWm2 / 850, 0.05, 1.0);
      }
      if (this.cisternMeniscusUniforms) {
        this.cisternMeniscusUniforms.uTime.value = elapsed;
        this.cisternMeniscusUniforms.uAgitation.value =
          (this.physics.irrigationActive ? 0.85 : 0.2) +
          (this.physics.transferPumpActive ? 0.85 : 0.0) +
          ((clim.rainMmHr ?? 0) > 0.2 ? 0.65 : 0.0);
        this.cisternMeniscusUniforms.uSunDir.value.copy(this.lastCelestialDir);
      }
      if (this.waterSolarGraphicsRig) {
        this.waterSolarGraphicsRig.update(delta, elapsed, {
          isDay: this.lastIsDay,
          isRaining: (clim.rainMmHr ?? 0) > 0.2,
          isPlaying: this.simState.isPlaying,
          isOpenField: !this.polyhouseGroup.visible,
          waterReservePct: this.physics.cisternLevelPct,
          irrigating: this.physics.irrigationActive,
          solarWm2: clim.solarWm2,
          solarKw: this.physics.solarKw,
          solarHour: clim.solarHour,
          pvTiltRad: this.pvCurrentTilt,
          sunDir: this.lastCelestialDir,
        });
      }
      if (this.hydraulicElectricalRig) {
        this.hydraulicElectricalRig.update(delta, elapsed, {
          isPlaying: this.simState.isPlaying,
          isOpenField: !this.polyhouseGroup.visible,
          isStrawberry: this.simState.modelId === 'strawberry-cocopeat',
          irrigationActive: this.physics.irrigationActive,
          transferPumpActive: Boolean(this.physics.transferPumpActive),
          boosterInterlockTripped: Boolean(this.physics.boosterInterlockTripped),
          fansActive: clim.fansActive,
          foggerActive: clim.foggerActive,
          growLightActive: clim.growLightActive,
          cisternLevelPct: this.physics.cisternLevelPct,
          solarKw: this.physics.solarKw,
          powerDrawKw: this.physics.powerDrawKw,
        });
      }
      if (this.precisionSensorsRig) {
        this.precisionSensorsRig.update(delta, elapsed, {
          isPlaying: this.simState.isPlaying,
          isDay: this.lastIsDay,
          isOpenField: !this.polyhouseGroup.visible,
          showSensors: this.simState.showSensors,
          isCutaway: this.simState.mode === 'soil' || this.simState.mode === 'moisture',
          isSoilless:
            this.simState.modelId === 'strawberry-cocopeat' ||
            this.simState.modelId === 'hydroponic-nft',
          selectedSensorId: this.selectedSensorId,
          hoveredSensorId: this.hoveredSensorId,
          humidityPct: clim.rhPct,
          rainMmHr: clim.rainMmHr ?? 0,
          matricKpa: this.physics.matricKpa,
          allReadings: computeAllSensorReadings(this.physics, this.simState),
        });
      }
      if (this.polyhouseNextMicroRig) {
        const curtainOpenFrac = clim.ventOpen ? 0.72 : clim.fansActive ? 0.35 : 0.08;
        this.polyhouseNextMicroRig.update(delta, elapsed, {
          modelId: this.simState.modelId,
          isOpenField: !this.polyhouseGroup.visible,
          isDay: this.lastIsDay,
          isPlaying: this.simState.isPlaying,
          irrigationActive: this.physics.irrigationActive,
          flowRateLpm: this.simState.flow * 2.4,
          tempC: clim.tempC,
          rhPct: clim.rhPct,
          vpdKpa: clim.vpdKpa,
          ecDsM: this.physics.ecDsM,
          rootPh: this.physics.rootPh,
          fansActive: clim.fansActive,
          foggerActive: clim.foggerActive,
          ventOpen: clim.ventOpen,
          growLightActive: clim.growLightActive,
          co2DosingActive: clim.co2DosingActive,
          curtainOpenFrac,
          growthProgress: this.physics.growthProgress,
          batchCount: this.warehouseState.batches.length,
          pestPressure: THREE.MathUtils.clamp(pestLive.overallRiskPct / 100, 0, 1),
        });
      }
    }

    // Update Cinematic Graphics Rig (drifting cloud shadows, volumetric god-rays, rain ripple puddles,
    // gutter runoff, Aluminet dappled shadows, night yard floodlights, caretaker headlamp & sun lens flare)
    if (this.cinematicRig) {
      const clim = this.physics.climate;
      const hasCaretaker = Boolean(this.caretakerRig);
      if (this.caretakerRig) {
        this.caretakerRig.getWorldPosition(_vec3A);
      }
      const cinRes = this.cinematicRig.update({
        delta,
        elapsed,
        camera: this.camera,
        sunDir: this.skyMat.uniforms.uSunDir.value,
        skyColor: this.waterSkyColor,
        solarHour: clim.solarHour,
        sunDayFactor: this.lastSunDayFactor,
        isDay: this.lastIsDay,
        cloudCoverFrac: this.lastCloudCoverFrac,
        windMs: clim.windMs ?? 2.2,
        rainMmHr: clim.rainMmHr,
        rhPct: clim.rhPct,
        foggerActive: clim.foggerActive,
        ventOpen: clim.ventOpen,
        shadeActive: clim.shadeActive,
        growLightActive: clim.growLightActive,
        showPolyhouse: this.polyhouseGroup.visible,
        isOpenFurrow: this.simState.modelId === 'open-furrow',
        isPlaying: this.simState.isPlaying,
        caretakerPos: hasCaretaker ? _vec3A : null,
        caretakerFacing: this.caretakerRig ? this.caretakerRig.getFacingAngle() : 0,
      });

      if (this.glazingCondUniforms) {
        this.glazingCondUniforms.uNightGrowGlow.value = cinRes.nightGrowGlow;
      }
      if (this.gradePass && this.gradePass.uniforms) {
        this.gradePass.uniforms.uWarmth.value = cinRes.warmthGrade;
        this.gradePass.uniforms.uNightFactor.value = cinRes.nightGrade;
      }
    }

    // Macro Depth-of-Field engages automatically ONLY in Crop Macro view while camera stays close to target
    if (this.bokehPass) {
      const camDist = this.camera.position.distanceTo(this.controls.target);
      const enableMacroDof = this.activeCameraPreset === 'crop-macro' && camDist < 2.85 && !this.isWalkthrough;
      this.bokehPass.enabled = enableMacroDof;
      if (enableMacroDof) {
        const bokehUniforms = this.bokehPass.uniforms as Record<string, { value: number }>;
        if (bokehUniforms.focus) {
          bokehUniforms.focus.value = THREE.MathUtils.clamp(camDist, 0.55, 3.2);
        }
      }
    }

    if (this.container.clientWidth >= 10 && this.container.clientHeight >= 10) {
      if (this.composer && !this.isSoftwareGl) {
        try {
          this.composer.render();
        } catch {
          this.disableComposer();
          this.renderer.render(this.scene, this.camera);
        }
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public setAudioEnabled(enabled: boolean): boolean {
    return this.farmAmbience.setEnabled(enabled);
  }

  public setScientificOverlays(opts: ScientificOverlayOptions) {
    const prevMode = this.scientificOverlays.soilOverlayMode;
    this.scientificOverlays = opts;
    if (prevMode !== opts.soilOverlayMode) {
      this.applySimulationState(this.simState);
    }
  }

  public setWarehouseState(state: WarehouseState) {
    this.warehouseState = state;
  }

  public setBiocontrolState(bio: BiocontrolState) {
    this.biocontrolState = { ...bio };
  }

  public getCameraPose(): { pos: [number, number, number]; target: [number, number, number] } {
    return {
      pos: [
        Number(this.camera.position.x.toFixed(3)),
        Number(this.camera.position.y.toFixed(3)),
        Number(this.camera.position.z.toFixed(3)),
      ],
      target: [
        Number(this.controls.target.x.toFixed(3)),
        Number(this.controls.target.y.toFixed(3)),
        Number(this.controls.target.z.toFixed(3)),
      ],
    };
  }

  public setCameraPose(pos: [number, number, number], target: [number, number, number]) {
    if (this.isWalkthrough) {
      this.exitWalkthrough(true);
    }
    this.exitSkyTilt();
    this.skySunTrackActive = false;
    this.camTargetPos.set(pos[0], pos[1], pos[2]);
    this.camTargetLook.set(target[0], target[1], target[2]);
    this.camAnimating = true;
  }

  public captureSnapshotDataUrl(): string | null {
    try {
      if (this.renderer.domElement.width < 10 || this.renderer.domElement.height < 10) {
        return null;
      }
      if (this.composer && !this.isSoftwareGl) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public setCaretakerCallbacks(cbs: {
    onPhaseChange?: (phase: 'idle' | 'walking' | 'working', progress: number) => void;
    onTaskComplete?: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
    onManualMove?: () => void;
    onDistanceDelta?: (meters: number) => void;
    onBiosecurityChange?: (sanitized: boolean, atFootbath: boolean) => void;
    onCustomWalkArrive?: (label: string) => void;
    onClickDispatchTask?: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
    onClickDispatchPoint?: (label: string) => void;
    onCoworkerStatus?: (status: string) => void;
  }) {
    this.caretakerCallbacks = cbs;
  }

  public setCaretakerState(
    mode: CaretakerMode,
    taskId: CaretakerTaskId,
    follow: boolean,
    commandSeq = 0,
    doorMode: PolyhouseDoorMode = 'auto',
    cameraMode?: CaretakerCameraMode,
    clickDispatchMode = false,
    isEmergency = false,
    fpoCoworkerEnabled = true,
  ) {
    const resolvedCamMode: CaretakerCameraMode =
      cameraMode ?? (follow ? 'shoulder' : 'orbit');
    const modeChanged = resolvedCamMode !== this.caretakerCameraMode;
    if (resolvedCamMode !== 'orbit' && this.isWalkthrough) {
      this.exitWalkthrough(true);
    }
    this.caretakerMode = mode;
    this.caretakerTaskId = taskId;
    this.caretakerCameraMode = resolvedCamMode;
    this.caretakerFollow = resolvedCamMode !== 'orbit';
    this.caretakerCommandSeq = commandSeq;
    this.caretakerDoorMode = doorMode;
    this.caretakerClickDispatch = clickDispatchMode;
    this.caretakerIsEmergency = isEmergency;
    this.fpoCoworkerEnabled = fpoCoworkerEnabled;

    if (modeChanged && this.caretakerRig) {
      this.caretakerRig.setFirstPersonHideHead(resolvedCamMode === 'pov');
      if (resolvedCamMode === 'shoulder' || resolvedCamMode === 'pov') {
        this.exitSkyTilt();
        this.caretakerRig.getWorldPosition(_vec3A);
        const f = this.caretakerRig.getFacingAngle();
        this.lastCaretakerPos.copy(_vec3A);
        this.hasLastCaretakerPos = true;
        if (resolvedCamMode === 'pov') {
          this.camTargetPos.set(_vec3A.x + Math.sin(f) * 0.08, _vec3A.y + 1.24, _vec3A.z + Math.cos(f) * 0.08);
          this.camTargetLook.set(_vec3A.x + Math.sin(f) * 4.2, _vec3A.y + 1.06, _vec3A.z + Math.cos(f) * 4.2);
        } else {
          this.camTargetLook.set(_vec3A.x + Math.sin(f) * 1.15, _vec3A.y + 0.96, _vec3A.z + Math.cos(f) * 1.15);
          this.camTargetPos.set(_vec3A.x - Math.sin(f) * 2.15 + Math.cos(f) * 0.36, _vec3A.y + 1.62, _vec3A.z - Math.cos(f) * 2.15 - Math.sin(f) * 0.36);
        }
        this.camAnimating = true;
      } else {
        this.hasLastCaretakerPos = false;
      }
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.farmAmbience.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerLeave);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    this.controls.dispose();
    this.disableComposer();
    this.dynamicSkyIbl?.dispose();
    this.dynamicSkyIbl = null;
    this.cinematicRig?.dispose();
    this.cinematicRig = null;
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
