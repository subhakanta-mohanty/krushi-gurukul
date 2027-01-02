import * as THREE from 'three';
import {
  CROP_COLD_CHAIN_PROFILES,
  WarehouseState,
} from '../simulation/postHarvestPhysics';
import type { FpoDoorId, FpoDoorMode, FpoDoorSnapshot } from '../types/classroom';
import {
  buildPavedFarmToFpoRoad,
  WH_BAY1_LOCAL_X,
  WH_BAY1_WORLD_X,
  WH_BAY2_LOCAL_X,
  WH_BAY2_WORLD_X,
  WH_COLD_DOOR_LOCAL_X,
  WH_COLD_DOOR_WORLD_X,
  WH_COLD_DOOR_WORLD_Z,
  WH_D,
  WH_FLOOR_Y,
  WH_H,
  WH_INTERNAL_DOOR_LOCAL_X,
  WH_INTERNAL_DOOR_LOCAL_Z,
  WH_INTERNAL_DOOR_WORLD_X,
  WH_INTERNAL_DOOR_WORLD_Z,
  WH_STAFF_DOOR_LOCAL_X,
  WH_STAFF_DOOR_WORLD_X,
  WH_W,
  WH_WORLD_X,
  WH_WORLD_Y,
  WH_WORLD_Z,
} from './farmRoadPath';
import { attachSolarSiliconShader } from './graphicsShaders3D';

/**
 * Mega Regional FPO (Farmer Producer Organization) Packhouse & Cold-Storage Complex
 * Dimensions: 26.0m (W) × 20.0m (D) × 6.2m (eave H) — ridge ~8.0m (650 MT Capacity)
 * Grounded on outer farm terrain at y = -1.24, centered at (-32.5, -1.24, 29.5)
 *
 * Features:
 *  - Zone A (West, 12.4m × 20m): 9× 4-Tier Selective Pallet Racks (108 crate slots),
 *    4× Ceiling Dual-Fan Evaporators, Forced-Air Pre-Cooler Tunnel, Electric Forklift.
 *  - Zone B (East, 13.6m × 20m): 7.6m Motorized Hydro-Wash & Optical Grading Conveyor,
 *    Drive-On Stainless Digital Weighbridge (1 Hz live), Giant SCADA Wall + Exterior Repeater (1 Hz live),
 *    4× Ethylene Scrubber Towers, 6× Dispatch Staging Pallets & Docked FPO Reefer Truck.
 *  - 5 Articulated Interactive Doors: Cold Blast Door (sliding), Staff Entry (hinged swing),
 *    Bay #1 & Bay #2 (motorized upward roller shutters), and Internal Cold-Chamber Pass-Through Door.
 */

export const WAREHOUSE_POS = new THREE.Vector3(WH_WORLD_X, WH_WORLD_Y, WH_WORLD_Z);

export interface PackhouseWarehouseRig {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  setDoorMode: (mode: FpoDoorMode) => void;
  toggleDoor: (doorId: FpoDoorId) => void;
  getDoorSnapshot: () => FpoDoorSnapshot;
  getDoorOpenFractions: () => Record<FpoDoorId, number>;
  tareScale: () => void;
  resetTare: () => void;
  getScaleTareKg: () => number;
  update: (
    delta: number,
    elapsed: number,
    state: WarehouseState,
    isDay: boolean,
    isPlaying: boolean,
    actorPos?: THREE.Vector3 | null,
    walkCamPos?: THREE.Vector3 | null,
  ) => void;
}

function formatWallClock(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function createRibbedPanelTexture(
  baseHex: string,
  ribHex: string,
  repeatX: number,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = ribHex;
    ctx.fillRect(x, 0, 4, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(x + 4, 0, 3, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, anisotropy);
  disposables.push(tex);
  return tex;
}

function createSolarRoofTexture(
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c1f3a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, anisotropy);
  disposables.push(tex);
  return tex;
}

function createColdRoomScadaDisplay(disposables: Array<{ dispose: () => void }>) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return { canvas, ctx, tex };
}

function createFactorySignTexture(
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1280;
  c.height = 176;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c2429';
  ctx.fillRect(0, 0, 1280, 176);
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 1268, 164);
  ctx.fillStyle = '#e2f9f5';
  ctx.font = 'bold 60px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('REGIONAL FPO PACKHOUSE & COLD STORAGE', 640, 82);
  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 27px monospace';
  ctx.fillText(
    '650 MT · 26m × 20m MULTI-CROP COLD CHAIN · PRE-COOLER · GRADING LINE · DUAL LOADING BAYS',
    640,
    138,
  );
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createTruckLiveryTexture(
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 192);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 118, 512, 74);
  ctx.fillStyle = '#0f292e';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FPO COLD-CHAIN', 256, 76);
  ctx.fillStyle = '#e2f9f5';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('FRESH PRODUCE REEFER · 12°C', 256, 162);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createZoneSignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0a1c22';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 504, 104);
  ctx.fillStyle = '#f1f5f9';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 54);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(subtitle, 256, 88);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

export function buildPackhouseWarehouse(params: {
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): PackhouseWarehouseRig {
  const { anisotropy, disposables } = params;
  const group = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];

  const wh = new THREE.Group();
  wh.position.copy(WAREHOUSE_POS);
  group.add(wh);

  const W = WH_W; // 26.0
  const D = WH_D; // 20.0
  const H = WH_H; // 6.2
  const FLOOR_Y = WH_FLOOR_Y; // 0.28
  const frontZ = D / 2; // +10.0

  // Shared invisible hit-proxy material for interactive 3D boards & doors
  const hitProxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Architectural & Industrial PBR Materials
  const wallTex = createRibbedPanelTexture('#d0dad5', '#9aa7a2', 16, anisotropy, disposables);
  const roofTex = createRibbedPanelTexture('#33434d', '#1f2b32', 18, anisotropy, disposables);
  const pvTex = createSolarRoofTexture(anisotropy, disposables);
  const truckTex = createTruckLiveryTexture(disposables);

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.56,
    metalness: 0.22,
  });
  const frontGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfe9ea,
    roughness: 0.12,
    metalness: 0.12,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shutterTex = createRibbedPanelTexture('#cbd5e1', '#64748b', 1, anisotropy, disposables);
  shutterTex.rotation = Math.PI / 2;
  shutterTex.center.set(0.5, 0.5);
  shutterTex.repeat.set(8, 1);
  const shutterMat = new THREE.MeshStandardMaterial({
    map: shutterTex,
    roughness: 0.42,
    metalness: 0.58,
  });
  const coldDoorMat = new THREE.MeshStandardMaterial({
    color: 0xe2ece9,
    roughness: 0.34,
    metalness: 0.38,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex,
    roughness: 0.48,
    metalness: 0.54,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1d2b32,
    roughness: 0.5,
    metalness: 0.65,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9fb0bc,
    roughness: 0.34,
    metalness: 0.82,
  });
  const rackBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.44,
    metalness: 0.46,
  });
  const rackOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.46,
    metalness: 0.35,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x56605a,
    roughness: 0.9,
    metalness: 0.04,
  });
  const floorEpoxyMat = new THREE.MeshStandardMaterial({
    color: 0x3b4f56,
    roughness: 0.34,
    metalness: 0.2,
  });
  const safetyYellowMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.42,
    metalness: 0.18,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xc27a48,
    roughness: 0.3,
    metalness: 0.88,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8b6743,
    roughness: 0.9,
    metalness: 0.02,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x181c1f,
    roughness: 0.92,
    metalness: 0.04,
  });
  const whitePaintMat = new THREE.MeshStandardMaterial({
    color: 0xeef2f6,
    roughness: 0.36,
    metalness: 0.15,
  });
  const crateTealMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.56,
    metalness: 0.08,
  });
  const coldLedMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
  const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  disposables.push(
    hitProxyMat,
    wallMat,
    frontGlassMat,
    shutterMat,
    coldDoorMat,
    roofMat,
    trimMat,
    steelMat,
    rackBlueMat,
    rackOrangeMat,
    concreteMat,
    floorEpoxyMat,
    safetyYellowMat,
    copperMat,
    woodMat,
    rubberMat,
    whitePaintMat,
    crateTealMat,
    coldLedMat,
    warmLedMat,
  );

  // =====================================================================
  // 1. CONCRETE INDUSTRIAL APRON, LOADING DOCKS, RAMPS & LANE MARKINGS
  // =====================================================================
  const slabGeo = new THREE.BoxGeometry(W + 4.4, FLOOR_Y, D + 3.0);
  const slab = new THREE.Mesh(slabGeo, concreteMat);
  slab.position.set(0.2, FLOOR_Y / 2, 0.4);
  slab.receiveShadow = true;
  slab.castShadow = true;
  wh.add(slab);

  const innerFloorGeo = new THREE.PlaneGeometry(W - 0.18, D - 0.18);
  const innerFloor = new THREE.Mesh(innerFloorGeo, floorEpoxyMat);
  innerFloor.rotation.x = -Math.PI / 2;
  innerFloor.position.set(0, FLOOR_Y + 0.006, 0);
  innerFloor.receiveShadow = true;
  wh.add(innerFloor);

  // Yellow safety aisle walkways inside the Mega 26m × 20m complex
  const lineLongGeo = new THREE.PlaneGeometry(0.14, D - 0.8);
  const lineCrossGeo = new THREE.PlaneGeometry(W - 0.8, 0.14);
  const aisleLineMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.85,
  });
  for (const lx of [WH_COLD_DOOR_LOCAL_X - 1.65, WH_COLD_DOOR_LOCAL_X + 1.65, WH_STAFF_DOOR_LOCAL_X, WH_BAY1_LOCAL_X]) {
    const ln = new THREE.Mesh(lineLongGeo, aisleLineMat);
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(lx, FLOOR_Y + 0.01, 0);
    wh.add(ln);
  }
  for (const lz of [WH_INTERNAL_DOOR_LOCAL_Z, 7.6]) {
    const crossLn = new THREE.Mesh(lineCrossGeo, aisleLineMat);
    crossLn.rotation.x = -Math.PI / 2;
    crossLn.position.set(0, FLOOR_Y + 0.01, lz);
    wh.add(crossLn);
  }

  // Dual truck loading ramps + dock bollards flanking both loading bays
  const rampGeo = new THREE.BoxGeometry(3.1, 0.18, 2.0);
  for (const rx of [WH_BAY1_LOCAL_X, WH_BAY2_LOCAL_X]) {
    const ramp = new THREE.Mesh(rampGeo, concreteMat);
    ramp.position.set(rx, 0.12, frontZ + 1.75);
    ramp.rotation.x = 0.22;
    ramp.receiveShadow = true;
    wh.add(ramp);
  }

  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.96, 10);
  for (const bx of [-12.2, -8.35, -4.65, 2.65, 6.45, 7.35, 11.15, 12.25]) {
    const b = new THREE.Mesh(bollardGeo, safetyYellowMat);
    b.position.set(bx, FLOOR_Y + 0.48, frontZ + 0.5);
    b.castShadow = true;
    wh.add(b);
  }

  // =====================================================================
  // 2. STEEL PORTAL-FRAME BUILDING, PITCHED ROOF & SOLAR PV ARRAY
  // =====================================================================
  const backWallGeo = new THREE.BoxGeometry(W, H, 0.18);
  const backWall = new THREE.Mesh(backWallGeo, wallMat);
  backWall.position.set(0, FLOOR_Y + H / 2, -D / 2);
  backWall.receiveShadow = true;
  backWall.castShadow = true;
  wh.add(backWall);

  const sideWallGeo = new THREE.BoxGeometry(0.18, H, D);
  const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
  leftWall.position.set(-W / 2, FLOOR_Y + H / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
  rightWall.position.set(W / 2, FLOOR_Y + H / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  wh.add(leftWall, rightWall);

  // Triangular gable-end walls sealing the pitched roof peaks on left and right sides
  const roofPeakRise = 1.95;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-D / 2, 0);
  gableShape.lineTo(D / 2, 0);
  gableShape.lineTo(0, roofPeakRise);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.16, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  gableGeo.translate(-0.08, 0, 0);
  const leftGable = new THREE.Mesh(gableGeo, wallMat);
  leftGable.position.set(-W / 2, FLOOR_Y + H, 0);
  leftGable.castShadow = true;
  const rightGable = new THREE.Mesh(gableGeo, wallMat);
  rightGable.position.set(W / 2, FLOOR_Y + H, 0);
  rightGable.castShadow = true;
  wh.add(leftGable, rightGable);

  // =====================================================================
  // 2B. ENCLOSED INSULATED FRONT FACADE + 4 ARTICULATED EXTERIOR DOORS
  // =====================================================================
  const frontDisposables: Array<{ dispose: () => void }> = [];
  const addFrontWallSegment = (cx: number, cy: number, width: number, height: number) => {
    const geo = new THREE.BoxGeometry(width, height, 0.18);
    const mesh = new THREE.Mesh(geo, wallMat);
    mesh.position.set(cx, FLOOR_Y + cy, frontZ);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    wh.add(mesh);
    frontDisposables.push(geo);
  };

  // Facade X spans [-13.0 .. +13.0]:
  //   [-13.0 .. -7.9]  Left corner pier (5.1m)
  //   [-7.9  .. -5.1]  Cold Blast Door (2.8m wide, 3.3m high, center -6.5)
  //   [-5.1  .. +0.2]  Wide SCADA / insulated pier (5.3m)
  //   [+0.2  .. +1.4]  Staff Personnel Swing Door (1.2m wide, 2.45m high, center +0.8)
  //   [+1.4  .. +3.2]  Pier between Staff Door & Bay #1 (1.8m)
  //   [+3.2  .. +6.0]  Loading Bay #1 Roller Shutter (2.8m wide, 3.3m high, center +4.6)
  //   [+6.0  .. +7.8]  Pier between Bay #1 & Bay #2 (1.8m)
  //   [+7.8  .. +10.6] Loading Bay #2 Roller Shutter (2.8m wide, 3.3m high, center +9.2)
  //   [+10.6 .. +13.0] Right corner pier (2.4m)
  addFrontWallSegment(-10.45, H / 2, 5.1, H);
  addFrontWallSegment(WH_COLD_DOOR_LOCAL_X, 3.3 + (H - 3.3) / 2, 2.8, H - 3.3);
  addFrontWallSegment(-2.45, H / 2, 5.3, H);
  addFrontWallSegment(WH_STAFF_DOOR_LOCAL_X, 2.45 + (H - 2.45) / 2, 1.2, H - 2.45);
  addFrontWallSegment(2.3, H / 2, 1.8, H);
  addFrontWallSegment(WH_BAY1_LOCAL_X, 3.3 + (H - 3.3) / 2, 2.8, H - 3.3);
  addFrontWallSegment(6.9, H / 2, 1.8, H);
  addFrontWallSegment(WH_BAY2_LOCAL_X, 3.3 + (H - 3.3) / 2, 2.8, H - 3.3);
  addFrontWallSegment(11.8, H / 2, 2.4, H);

  // Door status LED indicator pill above each doorway (turns emerald when open, amber when closed)
  const doorLedGeo = new THREE.BoxGeometry(0.42, 0.08, 0.08);
  const doorLedMats: Record<FpoDoorId, THREE.MeshBasicMaterial> = {
    'cold-blast': new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    'staff-entry': new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    'bay-1': new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    'bay-2': new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    'internal-partition': new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
  };
  disposables.push(
    doorLedGeo,
    doorLedMats['cold-blast'],
    doorLedMats['staff-entry'],
    doorLedMats['bay-1'],
    doorLedMats['bay-2'],
    doorLedMats['internal-partition'],
  );

  // --- DOOR 1: Heavy Insulated Cold-Room Sliding Blast Door (x = -6.5 -> -9.45 open) ---
  const coldJambGeo = new THREE.BoxGeometry(0.14, 3.36, 0.22);
  const coldLintelGeo = new THREE.BoxGeometry(3.04, 0.14, 0.22);
  const coldJambL = new THREE.Mesh(coldJambGeo, trimMat);
  coldJambL.position.set(WH_COLD_DOOR_LOCAL_X - 1.44, FLOOR_Y + 1.68, frontZ);
  const coldJambR = new THREE.Mesh(coldJambGeo, trimMat);
  coldJambR.position.set(WH_COLD_DOOR_LOCAL_X + 1.44, FLOOR_Y + 1.68, frontZ);
  const coldLintel = new THREE.Mesh(coldLintelGeo, trimMat);
  coldLintel.position.set(WH_COLD_DOOR_LOCAL_X, FLOOR_Y + 3.35, frontZ);
  const coldRailGeo = new THREE.BoxGeometry(6.1, 0.11, 0.14);
  const coldRail = new THREE.Mesh(coldRailGeo, steelMat);
  coldRail.position.set(WH_COLD_DOOR_LOCAL_X - 1.5, FLOOR_Y + 3.44, frontZ + 0.16);
  const coldDoorLed = new THREE.Mesh(doorLedGeo, doorLedMats['cold-blast']);
  coldDoorLed.position.set(WH_COLD_DOOR_LOCAL_X, FLOOR_Y + 3.6, frontZ + 0.14);

  const coldDoorSlideGroup = new THREE.Group();
  coldDoorSlideGroup.position.set(WH_COLD_DOOR_LOCAL_X, 0, 0);

  const coldDoorGeo = new THREE.BoxGeometry(2.86, 3.32, 0.14);
  const coldDoor = new THREE.Mesh(coldDoorGeo, coldDoorMat);
  coldDoor.position.set(0, FLOOR_Y + 1.66, frontZ + 0.12);
  coldDoor.castShadow = true;
  coldDoor.receiveShadow = true;
  const coldHandleGeo = new THREE.BoxGeometry(0.08, 0.6, 0.08);
  const coldHandle = new THREE.Mesh(coldHandleGeo, trimMat);
  coldHandle.position.set(1.18, FLOOR_Y + 1.42, frontZ + 0.22);
  const coldWinFrameGeo = new THREE.BoxGeometry(0.92, 0.68, 0.18);
  const coldWinFrame = new THREE.Mesh(coldWinFrameGeo, trimMat);
  coldWinFrame.position.set(0, FLOOR_Y + 2.08, frontZ + 0.12);
  const coldWinGlassGeo = new THREE.PlaneGeometry(0.8, 0.56);
  const coldWinGlass = new THREE.Mesh(coldWinGlassGeo, frontGlassMat);
  coldWinGlass.position.set(0, FLOOR_Y + 2.08, frontZ + 0.215);
  const coldStripeGeo = new THREE.BoxGeometry(2.82, 0.18, 0.02);
  const coldStripe = new THREE.Mesh(coldStripeGeo, crateTealMat);
  coldStripe.position.set(0, FLOOR_Y + 0.98, frontZ + 0.195);
  coldDoorSlideGroup.add(coldDoor, coldHandle, coldWinFrame, coldWinGlass, coldStripe);
  wh.add(coldJambL, coldJambR, coldLintel, coldRail, coldDoorLed, coldDoorSlideGroup);

  // Invisible click hit proxy over Cold Blast Door opening (always clickable even when slid open!)
  const coldDoorHitGeo = new THREE.BoxGeometry(2.9, 3.36, 0.45);
  const coldDoorHit = new THREE.Mesh(coldDoorHitGeo, hitProxyMat);
  coldDoorHit.position.set(WH_COLD_DOOR_LOCAL_X, FLOOR_Y + 1.68, frontZ + 0.1);
  coldDoorHit.userData.fpoDoorId = 'cold-blast' as FpoDoorId;
  coldDoorHit.userData.fpoDoorLabel = 'Cold-Room Blast Door';
  wh.add(coldDoorHit);
  hitMeshes.push(coldDoorHit);

  // --- DOOR 2: Articulated Hinged Biosecurity Personnel Glass Swing Door (x = +0.8) ---
  const staffJambGeo = new THREE.BoxGeometry(0.1, 2.5, 0.22);
  const staffLintelGeo = new THREE.BoxGeometry(1.32, 0.1, 0.22);
  const staffJambL = new THREE.Mesh(staffJambGeo, trimMat);
  staffJambL.position.set(WH_STAFF_DOOR_LOCAL_X - 0.61, FLOOR_Y + 1.25, frontZ);
  const staffJambR = new THREE.Mesh(staffJambGeo, trimMat);
  staffJambR.position.set(WH_STAFF_DOOR_LOCAL_X + 0.61, FLOOR_Y + 1.25, frontZ);
  const staffLintel = new THREE.Mesh(staffLintelGeo, trimMat);
  staffLintel.position.set(WH_STAFF_DOOR_LOCAL_X, FLOOR_Y + 2.48, frontZ);
  const staffDoorLed = new THREE.Mesh(doorLedGeo, doorLedMats['staff-entry']);
  staffDoorLed.position.set(WH_STAFF_DOOR_LOCAL_X, FLOOR_Y + 2.66, frontZ + 0.14);

  // Pivot group anchored on the left jamb so the door swings cleanly open inward into the hall!
  const staffDoorPivot = new THREE.Group();
  staffDoorPivot.position.set(WH_STAFF_DOOR_LOCAL_X - 0.56, FLOOR_Y, frontZ);

  const staffLeafGeo = new THREE.BoxGeometry(1.12, 2.4, 0.09);
  const staffLeaf = new THREE.Mesh(staffLeafGeo, crateTealMat);
  staffLeaf.position.set(0.56, 1.2, 0.02);
  staffLeaf.castShadow = true;
  const staffWinGeo = new THREE.PlaneGeometry(0.54, 0.88);
  const staffWinFront = new THREE.Mesh(staffWinGeo, frontGlassMat);
  staffWinFront.position.set(0.56, 1.66, 0.07);
  const staffWinBack = new THREE.Mesh(staffWinGeo, frontGlassMat);
  staffWinBack.position.set(0.56, 1.66, -0.03);
  staffWinBack.rotation.y = Math.PI;
  const staffBarGeo = new THREE.BoxGeometry(0.76, 0.055, 0.06);
  const staffBar = new THREE.Mesh(staffBarGeo, steelMat);
  staffBar.position.set(0.56, 1.08, 0.085);
  staffDoorPivot.add(staffLeaf, staffWinFront, staffWinBack, staffBar);
  wh.add(staffJambL, staffJambR, staffLintel, staffDoorLed, staffDoorPivot);

  const staffDoorHitGeo = new THREE.BoxGeometry(1.3, 2.5, 0.45);
  const staffDoorHit = new THREE.Mesh(staffDoorHitGeo, hitProxyMat);
  staffDoorHit.position.set(WH_STAFF_DOOR_LOCAL_X, FLOOR_Y + 1.25, frontZ + 0.05);
  staffDoorHit.userData.fpoDoorId = 'staff-entry' as FpoDoorId;
  staffDoorHit.userData.fpoDoorLabel = 'Staff Entry Door';
  wh.add(staffDoorHit);
  hitMeshes.push(staffDoorHit);

  // --- DOORS 3 & 4: Motorized Overhead Sectional Roller Shutters (Bay #1 & Bay #2) ---
  const shutterFullH = 3.3;
  const shutterGeo = new THREE.BoxGeometry(2.8, shutterFullH, 0.1);
  const shutterBoxGeo = new THREE.BoxGeometry(3.08, 0.42, 0.36);
  const dockPadSideGeo = new THREE.BoxGeometry(0.24, 3.34, 0.28);
  const dockPadTopGeo = new THREE.BoxGeometry(3.26, 0.26, 0.28);
  const dockLiteGeo = new THREE.PlaneGeometry(0.46, 0.26);
  const dockBumperGeo = new THREE.BoxGeometry(0.32, 0.28, 0.18);
  const bayShutterHitGeo = new THREE.BoxGeometry(2.9, 3.38, 0.45);

  const bayShutterMeshes: Record<'bay-1' | 'bay-2', { curtain: THREE.Group; lites: THREE.Mesh[] }> = {
    'bay-1': { curtain: new THREE.Group(), lites: [] },
    'bay-2': { curtain: new THREE.Group(), lites: [] },
  };

  const bayConfigs: Array<{ id: 'bay-1' | 'bay-2'; x: number; label: string }> = [
    { id: 'bay-1', x: WH_BAY1_LOCAL_X, label: 'Loading Bay #1 Shutter' },
    { id: 'bay-2', x: WH_BAY2_LOCAL_X, label: 'Loading Bay #2 Shutter' },
  ];

  for (const cfg of bayConfigs) {
    // Curtain group anchored at top lintel (y = FLOOR_Y + shutterFullH) so scaling Y retracts upward into the drum!
    const curtainGroup = new THREE.Group();
    curtainGroup.position.set(cfg.x, FLOOR_Y + shutterFullH, frontZ - 0.02);

    const shutterMesh = new THREE.Mesh(shutterGeo, shutterMat);
    shutterMesh.position.set(0, -shutterFullH * 0.5, 0);
    shutterMesh.castShadow = true;
    shutterMesh.receiveShadow = true;
    curtainGroup.add(shutterMesh);

    const lites: THREE.Mesh[] = [];
    for (const lxOff of [-0.76, 0, 0.76]) {
      const lite = new THREE.Mesh(dockLiteGeo, frontGlassMat);
      lite.position.set(lxOff, -shutterFullH * 0.44, 0.056);
      curtainGroup.add(lite);
      lites.push(lite);
    }
    wh.add(curtainGroup);
    bayShutterMeshes[cfg.id] = { curtain: curtainGroup, lites };

    const shutterBox = new THREE.Mesh(shutterBoxGeo, trimMat);
    shutterBox.position.set(cfg.x, FLOOR_Y + shutterFullH + 0.16, frontZ + 0.16);
    const bayLed = new THREE.Mesh(doorLedGeo, doorLedMats[cfg.id]);
    bayLed.position.set(cfg.x, FLOOR_Y + shutterFullH + 0.45, frontZ + 0.16);
    const dockPadL = new THREE.Mesh(dockPadSideGeo, rubberMat);
    dockPadL.position.set(cfg.x - 1.44, FLOOR_Y + 1.67, frontZ + 0.16);
    const dockPadR = new THREE.Mesh(dockPadSideGeo, rubberMat);
    dockPadR.position.set(cfg.x + 1.44, FLOOR_Y + 1.67, frontZ + 0.16);
    const dockPadTop = new THREE.Mesh(dockPadTopGeo, rubberMat);
    dockPadTop.position.set(cfg.x, FLOOR_Y + 3.34, frontZ + 0.16);
    for (const bxOff of [-1.18, 1.18]) {
      const bump = new THREE.Mesh(dockBumperGeo, rubberMat);
      bump.position.set(cfg.x + bxOff, FLOOR_Y + 0.12, frontZ + 0.18);
      wh.add(bump);
    }
    wh.add(shutterBox, bayLed, dockPadL, dockPadR, dockPadTop);

    const bayHit = new THREE.Mesh(bayShutterHitGeo, hitProxyMat);
    bayHit.position.set(cfg.x, FLOOR_Y + shutterFullH * 0.5, frontZ + 0.08);
    bayHit.userData.fpoDoorId = cfg.id;
    bayHit.userData.fpoDoorLabel = cfg.label;
    wh.add(bayHit);
    hitMeshes.push(bayHit);
  }

  // 4) Upper Clerestory Observation Windows across expanded 26m facade
  const clereFrameGeo = new THREE.BoxGeometry(2.5, 0.88, 0.22);
  const clereGlassGeo = new THREE.PlaneGeometry(2.34, 0.72);
  for (const wx of [-10.4, -2.5, 4.6, 9.2]) {
    const cf = new THREE.Mesh(clereFrameGeo, trimMat);
    cf.position.set(wx, FLOOR_Y + 4.95, frontZ);
    const cg = new THREE.Mesh(clereGlassGeo, frontGlassMat);
    cg.position.set(wx, FLOOR_Y + 4.95, frontZ + 0.115);
    wh.add(cf, cg);
  }

  // Interior overhead zone banners (Cold Chamber vs Grading Hall)
  const coldBannerTex = createZoneSignTexture(
    'ZONE A · COLD-STORAGE CHAMBER',
    '108 PALLET SLOTS · MULTI-CROP THERMAL CONTROL',
    '#38bdf8',
    disposables,
  );
  const gradingBannerTex = createZoneSignTexture(
    'ZONE B · GRADING, WEIGHBRIDGE & DISPATCH',
    'HYDRO-WASH LINE · OPTICAL GRADER · DUAL LOADING DOCKS',
    '#34d399',
    disposables,
  );
  const zoneBannerGeo = new THREE.PlaneGeometry(4.6, 0.96);
  const coldBannerMat = new THREE.MeshBasicMaterial({ map: coldBannerTex });
  const gradingBannerMat = new THREE.MeshBasicMaterial({ map: gradingBannerTex });
  const coldBanner = new THREE.Mesh(zoneBannerGeo, coldBannerMat);
  coldBanner.position.set(WH_COLD_DOOR_LOCAL_X, FLOOR_Y + 4.85, -D / 2 + 0.22);
  const gradingBanner = new THREE.Mesh(zoneBannerGeo, gradingBannerMat);
  gradingBanner.position.set(6.4, FLOOR_Y + 5.15, -D / 2 + 0.22);
  wh.add(coldBanner, gradingBanner);

  frontDisposables.push(
    gableGeo,
    coldJambGeo,
    coldLintelGeo,
    coldDoorGeo,
    coldRailGeo,
    coldHandleGeo,
    coldWinFrameGeo,
    coldWinGlassGeo,
    coldStripeGeo,
    coldDoorHitGeo,
    staffJambGeo,
    staffLintelGeo,
    staffLeafGeo,
    staffWinGeo,
    staffBarGeo,
    staffDoorHitGeo,
    shutterGeo,
    shutterBoxGeo,
    dockPadSideGeo,
    dockPadTopGeo,
    dockLiteGeo,
    dockBumperGeo,
    bayShutterHitGeo,
    clereFrameGeo,
    clereGlassGeo,
    zoneBannerGeo,
    coldBannerMat,
    gradingBannerMat,
  );

  // Interior structural steel I-beam columns & pitched roof trusses (9 bays across 26m span)
  const colGeo = new THREE.BoxGeometry(0.26, H + 0.1, 0.26);
  const roofPitch = Math.atan2(roofPeakRise, D / 2); // ~0.193 rad
  const slopeHalfLen = Math.hypot(D / 2, roofPeakRise);
  const rafterGeo = new THREE.BoxGeometry(0.22, 0.26, slopeHalfLen + 0.55);
  const tieBeamGeo = new THREE.BoxGeometry(0.16, 0.2, D - 0.2);
  for (let i = 0; i <= 8; i++) {
    const px = -W / 2 + (i / 8) * W;
    for (const pz of [-D / 2, D / 2]) {
      const col = new THREE.Mesh(colGeo, trimMat);
      col.position.set(px, FLOOR_Y + H / 2, pz);
      wh.add(col);
    }
    const rF = new THREE.Mesh(rafterGeo, trimMat);
    rF.position.set(px, FLOOR_Y + H + roofPeakRise * 0.5, D / 4);
    rF.rotation.x = roofPitch;
    const rB = new THREE.Mesh(rafterGeo, trimMat);
    rB.position.set(px, FLOOR_Y + H + roofPeakRise * 0.5, -D / 4);
    rB.rotation.x = -roofPitch;
    const tie = new THREE.Mesh(tieBeamGeo, trimMat);
    tie.position.set(px, FLOOR_Y + H - 0.04, 0);
    wh.add(rF, rB, tie);
  }

  // =====================================================================
  // 2C. INTERNAL INSULATED PUF PARTITION WALL + DOOR 5 (PASS-THROUGH SLIDER)
  // =====================================================================
  // Partition wall runs along X = WH_INTERNAL_DOOR_LOCAL_X (-0.6), Z in [-10.0 .. +10.0]
  // Doorway opening: Z in [0.7 .. 3.3] (width 2.6m, center Z = 2.0, height 3.15m)
  const partX = WH_INTERNAL_DOOR_LOCAL_X;
  const partBackLen = 10.7; // z from -10.0 to +0.7
  const partFrontLen = 6.7; // z from +3.3 to +10.0
  const partBackGeo = new THREE.BoxGeometry(0.2, H, partBackLen);
  const partBack = new THREE.Mesh(partBackGeo, wallMat);
  partBack.position.set(partX, FLOOR_Y + H / 2, -10.0 + partBackLen / 2);
  partBack.castShadow = true;
  partBack.receiveShadow = true;

  const partFrontGeo = new THREE.BoxGeometry(0.2, H, partFrontLen);
  const partFront = new THREE.Mesh(partFrontGeo, wallMat);
  partFront.position.set(partX, FLOOR_Y + H / 2, 3.3 + partFrontLen / 2);
  partFront.castShadow = true;
  partFront.receiveShadow = true;

  const partHeaderGeo = new THREE.BoxGeometry(0.2, H - 3.15, 2.6);
  const partHeader = new THREE.Mesh(partHeaderGeo, wallMat);
  partHeader.position.set(partX, FLOOR_Y + 3.15 + (H - 3.15) / 2, WH_INTERNAL_DOOR_LOCAL_Z);
  wh.add(partBack, partFront, partHeader);

  // Door 5: Articulated Internal Cold-Chamber Insulated Sliding Pass-Through Door
  const intRailGeo = new THREE.BoxGeometry(0.14, 0.11, 5.6);
  const intRail = new THREE.Mesh(intRailGeo, steelMat);
  intRail.position.set(partX + 0.16, FLOOR_Y + 3.24, WH_INTERNAL_DOOR_LOCAL_Z + 1.35);
  const intDoorLed = new THREE.Mesh(doorLedGeo, doorLedMats['internal-partition']);
  intDoorLed.rotation.y = Math.PI / 2;
  intDoorLed.position.set(partX + 0.15, FLOOR_Y + 3.44, WH_INTERNAL_DOOR_LOCAL_Z);

  const internalDoorSlideGroup = new THREE.Group();
  internalDoorSlideGroup.position.set(0, 0, WH_INTERNAL_DOOR_LOCAL_Z);

  const intLeafGeo = new THREE.BoxGeometry(0.14, 3.12, 2.66);
  const intLeaf = new THREE.Mesh(intLeafGeo, coldDoorMat);
  intLeaf.position.set(partX + 0.14, FLOOR_Y + 1.56, 0);
  intLeaf.castShadow = true;
  const intStripeGeo = new THREE.BoxGeometry(0.16, 0.18, 2.62);
  const intStripe = new THREE.Mesh(intStripeGeo, crateTealMat);
  intStripe.position.set(partX + 0.14, FLOOR_Y + 1.0, 0);
  const intWinGeo = new THREE.BoxGeometry(0.17, 0.62, 0.88);
  const intWin = new THREE.Mesh(intWinGeo, frontGlassMat);
  intWin.position.set(partX + 0.14, FLOOR_Y + 2.02, 0);
  internalDoorSlideGroup.add(intLeaf, intStripe, intWin);
  wh.add(intRail, intDoorLed, internalDoorSlideGroup);

  const intDoorHitGeo = new THREE.BoxGeometry(0.55, 3.2, 2.75);
  const intDoorHit = new THREE.Mesh(intDoorHitGeo, hitProxyMat);
  intDoorHit.position.set(partX + 0.08, FLOOR_Y + 1.6, WH_INTERNAL_DOOR_LOCAL_Z);
  intDoorHit.userData.fpoDoorId = 'internal-partition' as FpoDoorId;
  intDoorHit.userData.fpoDoorLabel = 'Internal Cold-Chamber Door';
  wh.add(intDoorHit);
  hitMeshes.push(intDoorHit);

  // Subtle translucent PVC strips inside the internal pass-through threshold
  const stripGeo = new THREE.BoxGeometry(0.02, 3.06, 0.24);
  const stripMat = new THREE.MeshPhysicalMaterial({
    color: 0xa5f3fc,
    roughness: 0.16,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const strips: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Mesh(stripGeo, stripMat);
    s.position.set(partX - 0.12, FLOOR_Y + 1.53, WH_INTERNAL_DOOR_LOCAL_Z - 1.04 + i * 0.26);
    wh.add(s);
    strips.push(s);
  }

  // Pitched corrugated factory roof + ridge vents + 16 large solar PV rooftop arrays
  const roofSlopeGeo = new THREE.BoxGeometry(W + 1.2, 0.16, slopeHalfLen + 1.15);
  const roofFront = new THREE.Mesh(roofSlopeGeo, roofMat);
  roofFront.position.set(0, FLOOR_Y + H + roofPeakRise * 0.5 + 0.06, D / 4 + 0.16);
  roofFront.rotation.x = roofPitch;
  roofFront.castShadow = true;
  const roofBack = new THREE.Mesh(roofSlopeGeo, roofMat);
  roofBack.position.set(0, FLOOR_Y + H + roofPeakRise * 0.5 + 0.06, -D / 4 - 0.16);
  roofBack.rotation.x = -roofPitch;
  roofBack.castShadow = true;
  const ridgeGeo = new THREE.BoxGeometry(W + 1.3, 0.24, 0.46);
  const ridgeCap = new THREE.Mesh(ridgeGeo, trimMat);
  ridgeCap.position.set(0, FLOOR_Y + H + roofPeakRise + 0.08, 0);
  wh.add(roofFront, roofBack, ridgeCap);

  // Roof Solar PV array powering compressors (16 large tilted arrays across 26m × 20m pitched roof)
  const pvGeo = new THREE.BoxGeometry(2.55, 0.06, 2.8);
  const pvMat = new THREE.MeshStandardMaterial({
    map: pvTex,
    roughness: 0.14,
    metalness: 0.56,
  });
  const fpoPvUniforms = attachSolarSiliconShader(pvMat, 'fpo-roof-solar-silicon-v1');
  for (let row = 0; row < 8; row++) {
    const px = -9.8 + row * 2.8;
    const pF = new THREE.Mesh(pvGeo, pvMat);
    pF.position.set(px, FLOOR_Y + H + 1.22, 4.2);
    pF.rotation.x = roofPitch;
    const pB = new THREE.Mesh(pvGeo, pvMat);
    pB.position.set(px, FLOOR_Y + H + 1.22, -4.2);
    pB.rotation.x = -roofPitch;
    wh.add(pF, pB);
  }

  // 4 Whirlybird roof turbine vents on packhouse half
  const turbineGeo = new THREE.CylinderGeometry(0.3, 0.24, 0.44, 10);
  for (const tx of [1.6, 4.8, 8.0, 11.0]) {
    const t = new THREE.Mesh(turbineGeo, steelMat);
    t.position.set(tx, FLOOR_Y + H + roofPeakRise + 0.34, 0);
    wh.add(t);
  }

  // Monumental Regional FPO Factory Fascia Signboard
  const signTex = createFactorySignTexture(disposables);
  const signGeo = new THREE.PlaneGeometry(16.2, 1.72);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signMesh = new THREE.Mesh(signGeo, signMat);
  signMesh.position.set(0, FLOOR_Y + H + 0.65, frontZ + 0.64);
  wh.add(signMesh);

  // Overhead industrial LED high-bay fixtures across the entire 26m × 20m hall (bright interior exploration!)
  const ledGeo = new THREE.BoxGeometry(2.4, 0.09, 0.24);
  for (const lx of [-9.5, -6.5, -3.5, 2.8, 6.4, 10.0]) {
    for (const lz of [-6.4, 0.0, 6.4]) {
      const m = new THREE.Mesh(ledGeo, lx < partX ? coldLedMat : warmLedMat);
      m.position.set(lx, FLOOR_Y + H - 0.22, lz);
      wh.add(m);
    }
  }

  const coldLightRear = new THREE.PointLight(0xbbeeff, 3.6, 26, 1.45);
  coldLightRear.position.set(-6.5, FLOOR_Y + H - 0.6, -4.5);
  const coldLightFront = new THREE.PointLight(0xbbeeff, 3.2, 24, 1.45);
  coldLightFront.position.set(-6.5, FLOOR_Y + H - 0.6, 4.8);
  const packLightRear = new THREE.PointLight(0xffe9c2, 3.5, 26, 1.45);
  packLightRear.position.set(6.2, FLOOR_Y + H - 0.6, -4.0);
  const packLightFront = new THREE.PointLight(0xffe9c2, 3.1, 24, 1.45);
  packLightFront.position.set(5.6, FLOOR_Y + H - 0.6, 5.2);
  const yardFlood = new THREE.PointLight(0xffdfad, 0.0, 30, 1.5);
  yardFlood.position.set(5.5, FLOOR_Y + H + 0.15, frontZ + 2.4);
  const dockFloodLeft = new THREE.PointLight(0xffe0b2, 0.0, 26, 1.55);
  dockFloodLeft.position.set(-6.5, FLOOR_Y + H - 0.05, frontZ + 2.2);
  wh.add(coldLightRear, coldLightFront, packLightRear, packLightFront, yardFlood, dockFloodLeft);

  // Exterior eave-mounted LED dock floodlight housings, emissive lenses & warm ground light pools
  const dockHousingGeo = new THREE.BoxGeometry(0.56, 0.15, 0.24);
  const dockLensGeo = new THREE.PlaneGeometry(0.48, 0.13);
  const dockLensMat = new THREE.MeshBasicMaterial({ color: 0xffe9c2 });
  const dockPoolCanvas = document.createElement('canvas');
  dockPoolCanvas.width = 128;
  dockPoolCanvas.height = 128;
  const dpCtx = dockPoolCanvas.getContext('2d');
  if (dpCtx) {
    const g = dpCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(255, 224, 166, 0.52)');
    g.addColorStop(0.5, 'rgba(255, 206, 130, 0.18)');
    g.addColorStop(1, 'rgba(255, 200, 120, 0.0)');
    dpCtx.fillStyle = g;
    dpCtx.fillRect(0, 0, 128, 128);
  }
  const dockPoolTex = new THREE.CanvasTexture(dockPoolCanvas);
  dockPoolTex.colorSpace = THREE.SRGBColorSpace;
  const dockPoolGeo = new THREE.PlaneGeometry(6.8, 5.4);
  const dockPoolMat = new THREE.MeshBasicMaterial({
    map: dockPoolTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dockLightPools: THREE.Mesh[] = [];
  for (const fx of [-10.2, -6.5, -2.2, 0.8, 4.6, 9.2]) {
    const housing = new THREE.Mesh(dockHousingGeo, trimMat);
    housing.position.set(fx, FLOOR_Y + H + 0.06, frontZ + 0.72);
    housing.rotation.x = 0.45;
    const lens = new THREE.Mesh(dockLensGeo, dockLensMat);
    lens.position.set(fx, FLOOR_Y + H, frontZ + 0.79);
    lens.rotation.x = Math.PI / 2 - 0.45;
    wh.add(housing, lens);

    const pool = new THREE.Mesh(dockPoolGeo, dockPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(fx, FLOOR_Y - 0.06, frontZ + 2.55);
    wh.add(pool);
    dockLightPools.push(pool);
  }

  // =====================================================================
  // 3. ZONE A — 9× HEAVY 4-TIER SELECTIVE PALLET RACKS (108 CRATE SLOTS)
  // =====================================================================
  const rackPostGeo = new THREE.BoxGeometry(0.08, 4.75, 0.08);
  const rackBeamGeo = new THREE.BoxGeometry(2.95, 0.09, 0.06);
  const rackShelfGeo = new THREE.BoxGeometry(2.92, 0.04, 1.1);
  const crateGeo = new THREE.BoxGeometry(0.68, 0.34, 0.52);
  const tomGeo = new THREE.SphereGeometry(0.068, 7, 6);
  const palletGeo = new THREE.BoxGeometry(0.76, 0.09, 0.62);

  // Laser-printed white FPO barcode batch label texture shared across all 108 rack crate slots
  const barcodeCanvas = document.createElement('canvas');
  barcodeCanvas.width = 128;
  barcodeCanvas.height = 64;
  const bCtx = barcodeCanvas.getContext('2d')!;
  bCtx.fillStyle = '#f8fafc';
  bCtx.fillRect(0, 0, 128, 64);
  bCtx.fillStyle = '#0f172a';
  bCtx.font = 'bold 11px monospace';
  bCtx.fillText('FPO-LOT #065', 8, 15);
  for (let bx = 8; bx < 92; bx += 5) {
    const bw = (bx * 7) % 3 === 0 ? 3 : 1.5;
    bCtx.fillRect(bx, 20, bw, 30);
  }
  bCtx.strokeStyle = '#0f172a';
  bCtx.lineWidth = 2;
  bCtx.strokeRect(98, 22, 22, 22);
  bCtx.fillRect(102, 26, 6, 6);
  bCtx.fillRect(110, 34, 6, 6);
  const barcodeTex = new THREE.CanvasTexture(barcodeCanvas);
  barcodeTex.colorSpace = THREE.SRGBColorSpace;
  barcodeTex.anisotropy = anisotropy;
  const barcodeLabelGeo = new THREE.PlaneGeometry(0.22, 0.11);
  const barcodeLabelMat = new THREE.MeshBasicMaterial({ map: barcodeTex });

  // Two deep rows flanking the 3.8m central forklift aisle (x = -6.5):
  // Left row x = -10.5 (5 bays), Right row x = -2.6 (4 bays — leaves z = 2.0 clear for Internal Door!)
  const rackCenters: Array<[number, number]> = [
    [-10.5, -7.6],
    [-2.6, -7.6],
    [-10.5, -4.4],
    [-2.6, -4.4],
    [-10.5, -1.2],
    [-2.6, -1.2],
    [-10.5, 2.0],
    [-10.5, 5.2],
    [-2.6, 5.2],
  ];
  const shelfYs = [0.24, 1.32, 2.4, 3.48];
  const crateSlots: Array<{
    group: THREE.Group;
    boxMesh: THREE.Mesh;
    tomMat: THREE.MeshStandardMaterial;
    produceMeshes: THREE.Mesh[];
  }> = [];

  for (const [rcx, rcz] of rackCenters) {
    const rg = new THREE.Group();
    rg.position.set(rcx, FLOOR_Y, rcz);
    for (const [px, pz] of [[-1.45, -0.52], [1.45, -0.52], [-1.45, 0.52], [1.45, 0.52]]) {
      const p = new THREE.Mesh(rackPostGeo, rackBlueMat);
      p.position.set(px, 2.375, pz);
      rg.add(p);
    }
    for (const sy of shelfYs) {
      const sh = new THREE.Mesh(rackShelfGeo, steelMat);
      sh.position.set(0, sy, 0);
      const bF = new THREE.Mesh(rackBeamGeo, rackOrangeMat);
      bF.position.set(0, sy - 0.04, 0.52);
      const bB = new THREE.Mesh(rackBeamGeo, rackOrangeMat);
      bB.position.set(0, sy - 0.04, -0.52);
      rg.add(sh, bF, bB);
    }
    for (let row = 0; row < shelfYs.length; row++) {
      for (let col = 0; col < 3; col++) {
        const cg = new THREE.Group();
        cg.position.set(-0.92 + col * 0.92, shelfYs[row] + 0.06, 0);
        const pal = new THREE.Mesh(palletGeo, woodMat);
        pal.position.y = 0.04;
        const box = new THREE.Mesh(crateGeo, crateTealMat);
        box.position.y = 0.25;
        const barcodeMesh = new THREE.Mesh(barcodeLabelGeo, barcodeLabelMat);
        barcodeMesh.position.set(0.16, 0.24, 0.264);
        const tomMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 });
        disposables.push(tomMat);
        cg.add(pal, box, barcodeMesh);
        const produceMeshes: THREE.Mesh[] = [];
        for (let t = 0; t < 6; t++) {
          const tm = new THREE.Mesh(tomGeo, tomMat);
          tm.position.set(-0.2 + (t % 3) * 0.2, 0.44, -0.11 + Math.floor(t / 3) * 0.22);
          cg.add(tm);
          produceMeshes.push(tm);
        }
        rg.add(cg);
        crateSlots.push({ group: cg, boxMesh: box, tomMat, produceMeshes });
      }
    }
    wh.add(rg);
  }

  // Heavy-Duty Electric Forklift parked deep in the Central Cold-Room Aisle
  const forklift = new THREE.Group();
  forklift.position.set(WH_COLD_DOOR_LOCAL_X, FLOOR_Y, -4.6);
  forklift.rotation.y = Math.PI * 0.1;
  const fkBodyGeo = new THREE.BoxGeometry(1.05, 0.72, 1.55);
  const fkCabPostGeo = new THREE.BoxGeometry(0.06, 1.15, 0.06);
  const fkRoofGeo = new THREE.BoxGeometry(1.02, 0.06, 1.12);
  const fkWheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12);
  const fkMastGeo = new THREE.BoxGeometry(0.09, 2.35, 0.12);
  const fkForkGeo = new THREE.BoxGeometry(0.11, 0.05, 1.15);
  const fkBody = new THREE.Mesh(fkBodyGeo, safetyYellowMat);
  fkBody.position.set(0, 0.56, -0.12);
  fkBody.castShadow = true;
  forklift.add(fkBody);
  for (const [cx, cz] of [[-0.45, -0.62], [0.45, -0.62], [-0.45, 0.36], [0.45, 0.36]]) {
    const cp = new THREE.Mesh(fkCabPostGeo, trimMat);
    cp.position.set(cx, 1.48, cz);
    forklift.add(cp);
  }
  const fkRoof = new THREE.Mesh(fkRoofGeo, trimMat);
  fkRoof.position.set(0, 2.05, -0.13);
  forklift.add(fkRoof);
  for (const [wx, wz] of [[-0.56, -0.6], [0.56, -0.6], [-0.56, 0.44], [0.56, 0.44]]) {
    const w = new THREE.Mesh(fkWheelGeo, rubberMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.24, wz);
    forklift.add(w);
  }
  for (const mx of [-0.28, 0.28]) {
    const m = new THREE.Mesh(fkMastGeo, trimMat);
    m.position.set(mx, 1.25, 0.72);
    const f = new THREE.Mesh(fkForkGeo, steelMat);
    f.position.set(mx, 0.28, 1.26);
    forklift.add(m, f);
  }
  const fkPallet = new THREE.Mesh(palletGeo, woodMat);
  fkPallet.position.set(0, 0.34, 1.32);
  const fkCrate = new THREE.Mesh(crateGeo, crateTealMat);
  fkCrate.position.set(0, 0.55, 1.32);
  forklift.add(fkPallet, fkCrate);
  wh.add(forklift);

  // 4 Industrial Ceiling Dual-Fan Evaporator Units + Frosted Coil Fin Banks + Condensate Drip Pans & PVC Drains
  const evapBoxGeo = new THREE.BoxGeometry(2.45, 0.64, 0.58);
  const evapBladeGeo = new THREE.BoxGeometry(0.44, 0.068, 0.03);
  const evapRingGeo = new THREE.TorusGeometry(0.25, 0.025, 6, 18);
  const coilFinGeo = new THREE.BoxGeometry(2.32, 0.48, 0.06);
  const dripPanGeo = new THREE.BoxGeometry(2.54, 0.055, 0.7);
  const condensatePipeGeo = new THREE.CylinderGeometry(0.024, 0.024, H - 0.96, 8);
  const frostCoilMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.32,
    metalness: 0.55,
    clearcoat: 0.65,
  });
  const pvcDrainMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
  const evapBlades: THREE.Group[] = [];
  for (const ex of [-10.8, -7.8, -4.8, -2.0]) {
    const eg = new THREE.Group();
    eg.position.set(ex, FLOOR_Y + H - 0.7, -D / 2 + 0.58);
    const box = new THREE.Mesh(evapBoxGeo, whitePaintMat);
    const frostedCoil = new THREE.Mesh(coilFinGeo, frostCoilMat);
    frostedCoil.position.set(0, 0, -0.3);
    const dripPan = new THREE.Mesh(dripPanGeo, steelMat);
    dripPan.position.set(0, -0.36, 0.02);
    const drainPipe = new THREE.Mesh(condensatePipeGeo, pvcDrainMat);
    drainPipe.position.set(1.16, -(H - 0.96) * 0.5 - 0.36, -0.28);
    eg.add(box, frostedCoil, dripPan, drainPipe);
    for (const fx of [-0.64, 0.64]) {
      const r = new THREE.Mesh(evapRingGeo, trimMat);
      r.position.set(fx, 0, 0.3);
      eg.add(r);
      const hub = new THREE.Group();
      hub.position.set(fx, 0, 0.29);
      const b1 = new THREE.Mesh(evapBladeGeo, trimMat);
      const b2 = new THREE.Mesh(evapBladeGeo, trimMat);
      b2.rotation.z = Math.PI / 2;
      hub.add(b1, b2);
      eg.add(hub);
      evapBlades.push(hub);
    }
    wh.add(eg);
  }

  // Forced-Air Pre-Cooler Tunnel Plenum + Heavy Blue Vinyl Pull-Down Tarp + Animated Suction Airflow Streaks
  const preCoolerGroup = new THREE.Group();
  preCoolerGroup.position.set(-10.8, FLOOR_Y, 7.9);
  const plenumBoxGeo = new THREE.BoxGeometry(0.62, 1.62, 1.24);
  const plenumFanRingGeo = new THREE.TorusGeometry(0.29, 0.025, 6, 16);
  const tarpTopGeo = new THREE.BoxGeometry(1.22, 0.03, 1.18);
  const tarpDropGeo = new THREE.BoxGeometry(0.03, 1.1, 1.18);
  const tarpMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d4ed8,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.35,
  });
  const plenumBox = new THREE.Mesh(plenumBoxGeo, steelMat);
  plenumBox.position.set(-0.36, 0.81, 0);
  plenumBox.castShadow = true;
  const plenumRing = new THREE.Mesh(plenumFanRingGeo, trimMat);
  plenumRing.rotation.y = Math.PI / 2;
  plenumRing.position.set(-0.04, 1.16, 0);
  const preCoolerHub = new THREE.Group();
  preCoolerHub.position.set(-0.05, 1.16, 0);
  const pcB1 = new THREE.Mesh(evapBladeGeo, trimMat);
  pcB1.rotation.y = Math.PI / 2;
  const pcB2 = new THREE.Mesh(evapBladeGeo, trimMat);
  pcB2.rotation.y = Math.PI / 2;
  pcB2.rotation.x = Math.PI / 2;
  preCoolerHub.add(pcB1, pcB2);

  const pcPal = new THREE.Mesh(palletGeo, woodMat);
  pcPal.scale.set(1.4, 1, 1.6);
  pcPal.position.set(0.54, 0.05, 0);
  const pcCrateL = new THREE.Mesh(crateGeo, crateTealMat);
  pcCrateL.position.set(0.54, 0.27, -0.26);
  const pcCrateR = new THREE.Mesh(crateGeo, crateTealMat);
  pcCrateR.position.set(0.54, 0.27, 0.26);
  const pcCrateL2 = new THREE.Mesh(crateGeo, rackOrangeMat);
  pcCrateL2.position.set(0.54, 0.62, -0.26);
  const pcCrateR2 = new THREE.Mesh(crateGeo, rackOrangeMat);
  pcCrateR2.position.set(0.54, 0.62, 0.26);

  const tarpTop = new THREE.Mesh(tarpTopGeo, tarpMat);
  tarpTop.position.set(0.5, 1.12, 0);
  tarpTop.rotation.z = -0.14;
  const tarpFront = new THREE.Mesh(tarpDropGeo, tarpMat);
  tarpFront.position.set(1.08, 0.58, 0);
  preCoolerGroup.add(
    plenumBox,
    plenumRing,
    preCoolerHub,
    pcPal,
    pcCrateL,
    pcCrateR,
    pcCrateL2,
    pcCrateR2,
    tarpTop,
    tarpFront,
  );

  const suctionStreakGeo = new THREE.BoxGeometry(0.42, 0.045, 0.045);
  const suctionStreakMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const suctionStreaks: Array<{ mesh: THREE.Mesh; y: number; z: number; phase: number }> = [];
  for (let i = 0; i < 6; i++) {
    const sm = new THREE.Mesh(suctionStreakGeo, suctionStreakMat);
    const sy = 0.34 + (i % 3) * 0.28;
    const sz = i < 3 ? -0.28 : 0.28;
    sm.position.set(0.55, sy, sz);
    preCoolerGroup.add(sm);
    suctionStreaks.push({ mesh: sm, y: sy, z: sz, phase: i * 0.17 });
  }
  wh.add(preCoolerGroup);

  const coldAirGeo = new THREE.BoxGeometry(0.08, 0.08, 1.45);
  const coldAirMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const coldStreams: Array<{ mesh: THREE.Mesh; x: number; y: number; phase: number }> = [];
  for (let i = 0; i < 20; i++) {
    const m = new THREE.Mesh(coldAirGeo, coldAirMat);
    const x = -11.4 + (i % 10) * 1.06;
    const y = FLOOR_Y + H - 0.78 - Math.floor(i / 10) * 0.45;
    m.position.set(x, y, -4.0);
    wh.add(m);
    coldStreams.push({ mesh: m, x, y, phase: (i * 0.09) % 1 });
  }

  // =====================================================================
  // 4. ZONE B — EXTENDED 7.6m MOTORIZED SORTING / GRADING CONVEYOR & HYDRO-WASH
  // =====================================================================
  const convGroup = new THREE.Group();
  convGroup.position.set(6.3, FLOOR_Y, -3.4);
  const convBedGeo = new THREE.BoxGeometry(7.6, 0.12, 1.06);
  const convLegGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.96, 8);
  const convBed = new THREE.Mesh(convBedGeo, steelMat);
  convBed.position.y = 0.96;
  convGroup.add(convBed);
  for (const lx of [-3.4, -1.7, 0.0, 1.7, 3.4]) {
    for (const lz of [-0.45, 0.45]) {
      const leg = new THREE.Mesh(convLegGeo, trimMat);
      leg.position.set(lx, 0.48, lz);
      convGroup.add(leg);
    }
  }
  // Optical Grading Scanner Arch over center of conveyor
  const archPostGeo = new THREE.BoxGeometry(0.15, 0.92, 0.15);
  const archTopGeo = new THREE.BoxGeometry(0.32, 0.24, 1.28);
  const aL = new THREE.Mesh(archPostGeo, crateTealMat);
  aL.position.set(0.5, 1.44, -0.56);
  const aR = new THREE.Mesh(archPostGeo, crateTealMat);
  aR.position.set(0.5, 1.44, 0.56);
  const aTop = new THREE.Mesh(archTopGeo, trimMat);
  aTop.position.set(0.5, 1.94, 0);
  convGroup.add(aL, aR, aTop);

  // Hydro-Wash Basin beneath input end
  const washGeo = new THREE.BoxGeometry(1.55, 0.68, 1.16);
  const washWaterGeo = new THREE.PlaneGeometry(1.4, 1.02);
  const washWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    transparent: true,
    opacity: 0.74,
  });
  const washBasin = new THREE.Mesh(washGeo, steelMat);
  washBasin.position.set(-2.95, 0.34, 0);
  const washWater = new THREE.Mesh(washWaterGeo, washWaterMat);
  washWater.rotation.x = -Math.PI / 2;
  washWater.position.set(-2.95, 0.7, 0);
  convGroup.add(washBasin, washWater);

  // Moving produce crates riding along extended 7.6m conveyor line
  const convCrateGeo = new THREE.BoxGeometry(0.52, 0.26, 0.42);
  const convCrates: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  for (let i = 0; i < 6; i++) {
    const cm = new THREE.Mesh(convCrateGeo, crateTealMat);
    cm.position.set(-3.3 + i * 1.32, 1.15, 0);
    convGroup.add(cm);
    convCrates.push({ mesh: cm, phase: i / 6 });
  }
  wh.add(convGroup);

  // =====================================================================
  // 5. ZONE C — LIVE 1-SECOND GIANT SCADA CONTROL WALL + EXTERIOR REPEATER & SCRUBBERS
  // =====================================================================
  const scada = createColdRoomScadaDisplay(disposables);
  const scadaFrameGeo = new THREE.BoxGeometry(4.2, 2.38, 0.1);
  const scadaScreenGeo = new THREE.PlaneGeometry(3.96, 2.16);
  const scadaScreenMat = new THREE.MeshBasicMaterial({ map: scada.tex });
  const scadaFrame = new THREE.Mesh(scadaFrameGeo, trimMat);
  scadaFrame.position.set(6.4, FLOOR_Y + 3.2, -D / 2 + 0.18);
  const scadaScreen = new THREE.Mesh(scadaScreenGeo, scadaScreenMat);
  scadaScreen.position.set(6.4, FLOOR_Y + 3.2, -D / 2 + 0.24);
  wh.add(scadaFrame, scadaScreen);

  // Click hit proxy for interior SCADA wall
  const scadaHitGeo = new THREE.BoxGeometry(4.3, 2.5, 0.4);
  const scadaHit = new THREE.Mesh(scadaHitGeo, hitProxyMat);
  scadaHit.position.set(6.4, FLOOR_Y + 3.2, -D / 2 + 0.28);
  scadaHit.userData.boardId = 'fpo-scada';
  scadaHit.userData.boardLabel = 'FPO Cold-Chain SCADA Board';
  wh.add(scadaHit);
  hitMeshes.push(scadaHit);

  // Exterior Weatherproof Cold-Chain SCADA Repeater Display beside Cold Blast Door (clickable from outside!)
  const extScadaFrameGeo = new THREE.BoxGeometry(2.1, 1.24, 0.12);
  const extScadaScreenGeo = new THREE.PlaneGeometry(1.94, 1.08);
  const extScadaFrame = new THREE.Mesh(extScadaFrameGeo, trimMat);
  extScadaFrame.position.set(-2.5, FLOOR_Y + 2.15, frontZ + 0.14);
  const extScadaScreen = new THREE.Mesh(extScadaScreenGeo, scadaScreenMat);
  extScadaScreen.position.set(-2.5, FLOOR_Y + 2.15, frontZ + 0.21);
  wh.add(extScadaFrame, extScadaScreen);

  const extScadaHitGeo = new THREE.BoxGeometry(2.25, 1.38, 0.35);
  const extScadaHit = new THREE.Mesh(extScadaHitGeo, hitProxyMat);
  extScadaHit.position.set(-2.5, FLOOR_Y + 2.15, frontZ + 0.2);
  extScadaHit.userData.boardId = 'fpo-scada';
  extScadaHit.userData.boardLabel = 'FPO Cold-Chain SCADA Board';
  wh.add(extScadaHit);
  hitMeshes.push(extScadaHit);

  // 4 Ethylene Scrubber Towers along Rear Grading Wall
  const scrubGeo = new THREE.CylinderGeometry(0.34, 0.34, 2.2, 16);
  const scrubLedGeo = new THREE.SphereGeometry(0.07, 10, 8);
  const scrubLedMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
  for (const sx of [1.1, 2.0, 2.9, 3.8]) {
    const tower = new THREE.Mesh(scrubGeo, crateTealMat);
    tower.position.set(sx, FLOOR_Y + 1.1, -D / 2 + 0.85);
    const led = new THREE.Mesh(scrubLedGeo, scrubLedMat);
    led.position.set(sx, FLOOR_Y + 2.28, -D / 2 + 0.85);
    wh.add(tower, led);
  }

  // 6 Outbound Dispatch Staging Pallets aligned behind Loading Bays #1 & #2 (plenty of walk room!)
  for (let p = 0; p < 6; p++) {
    const sx = 4.6 + (p % 3) * 2.15;
    const sz = p < 3 ? 4.8 : 6.9;
    const pal = new THREE.Mesh(palletGeo, woodMat);
    pal.scale.set(1.45, 1, 1.45);
    pal.position.set(sx, FLOOR_Y + 0.05, sz);
    const cr = new THREE.Mesh(crateGeo, crateTealMat);
    cr.position.set(sx, FLOOR_Y + 0.26, sz);
    const cr2 = new THREE.Mesh(crateGeo, rackOrangeMat);
    cr2.position.set(sx, FLOOR_Y + 0.6, sz);
    wh.add(pal, cr, cr2);
  }

  // Digital Stainless Floor Pallet Weighbridge + Live 1-Second LED Weight Head in Grading Hall
  const scaleGroup = new THREE.Group();
  scaleGroup.position.set(2.3, FLOOR_Y, 4.6);
  const scalePlatformGeo = new THREE.BoxGeometry(1.35, 0.065, 1.35);
  const scaleRampGeo = new THREE.BoxGeometry(1.35, 0.03, 0.32);
  const scaleColGeo = new THREE.CylinderGeometry(0.032, 0.036, 1.38, 10);
  const scaleHeadGeo = new THREE.BoxGeometry(0.62, 0.36, 0.12);
  const scaleCanvas = document.createElement('canvas');
  scaleCanvas.width = 384;
  scaleCanvas.height = 224;
  const scaleCtx = scaleCanvas.getContext('2d')!;
  const scaleTex = new THREE.CanvasTexture(scaleCanvas);
  scaleTex.colorSpace = THREE.SRGBColorSpace;
  scaleTex.anisotropy = anisotropy;
  const scaleScreenGeo = new THREE.PlaneGeometry(0.54, 0.3);
  const scaleScreenMat = new THREE.MeshBasicMaterial({ map: scaleTex });

  const scalePlat = new THREE.Mesh(scalePlatformGeo, steelMat);
  scalePlat.position.y = 0.033;
  const scaleRamp = new THREE.Mesh(scaleRampGeo, trimMat);
  scaleRamp.position.set(0, 0.015, 0.82);
  scaleRamp.rotation.x = 0.11;
  const scaleCol = new THREE.Mesh(scaleColGeo, steelMat);
  scaleCol.position.set(-0.58, 0.69, -0.58);
  const scaleHead = new THREE.Mesh(scaleHeadGeo, trimMat);
  scaleHead.position.set(-0.58, 1.44, -0.55);
  scaleHead.rotation.x = -0.16;
  const scaleScreen = new THREE.Mesh(scaleScreenGeo, scaleScreenMat);
  scaleScreen.position.set(-0.58, 1.44, -0.488);
  scaleScreen.rotation.x = -0.16;
  scaleGroup.add(scalePlat, scaleRamp, scaleCol, scaleHead, scaleScreen);
  wh.add(scaleGroup);

  const scaleHitGeo = new THREE.BoxGeometry(1.5, 1.75, 1.5);
  const scaleHit = new THREE.Mesh(scaleHitGeo, hitProxyMat);
  scaleHit.position.set(2.3, FLOOR_Y + 0.88, 4.6);
  scaleHit.userData.boardId = 'fpo-scale';
  scaleHit.userData.boardLabel = 'FPO Digital Weighbridge';
  wh.add(scaleHit);
  hitMeshes.push(scaleHit);

  // =====================================================================
  // 6. EXTERIOR QUAD CONDENSING UNITS & PARKED FPO REEFER TRUCK
  // =====================================================================
  const condBoxGeo = new THREE.BoxGeometry(1.18, 1.6, 2.15);
  const condGrilleGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.06, 16);
  const condBladeGeo = new THREE.BoxGeometry(0.04, 0.94, 0.12);
  const condFans: THREE.Group[] = [];
  for (const cz of [-6.0, -2.0, 2.0, 6.0]) {
    const cg = new THREE.Group();
    cg.position.set(-W / 2 - 0.85, FLOOR_Y + 0.8, cz);
    const box = new THREE.Mesh(condBoxGeo, whitePaintMat);
    box.castShadow = true;
    const grille = new THREE.Mesh(condGrilleGeo, trimMat);
    grille.rotation.z = Math.PI / 2;
    grille.position.set(-0.6, 0.14, 0);
    const hub = new THREE.Group();
    hub.position.set(-0.63, 0.14, 0);
    const b1 = new THREE.Mesh(condBladeGeo, steelMat);
    const b2 = new THREE.Mesh(condBladeGeo, steelMat);
    b2.rotation.x = Math.PI / 2;
    hub.add(b1, b2);
    condFans.push(hub);
    cg.add(box, grille, hub);
    wh.add(cg);
  }

  const headerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-W / 2 - 0.45, FLOOR_Y + 1.6, -6.0),
    new THREE.Vector3(-W / 2 - 0.35, FLOOR_Y + 4.95, -7.8),
    new THREE.Vector3(-10.8, FLOOR_Y + 5.35, -9.2),
  ]);
  const copperHeaderGeo = new THREE.TubeGeometry(headerCurve, 20, 0.055, 8, false);
  const copperHeader = new THREE.Mesh(copperHeaderGeo, copperMat);
  wh.add(copperHeader);

  // Parked Refrigerated FPO Produce Truck backed cleanly against Loading Bay #2 dock bumpers
  const truck = new THREE.Group();
  truck.position.set(WH_BAY2_LOCAL_X, 0.0, frontZ + 2.65);
  const trBoxGeo = new THREE.BoxGeometry(2.15, 2.35, 4.2);
  const trSideMat = new THREE.MeshStandardMaterial({
    map: truckTex,
    roughness: 0.42,
    metalness: 0.12,
  });
  const trBox = new THREE.Mesh(trBoxGeo, [
    trSideMat,
    trSideMat,
    whitePaintMat,
    whitePaintMat,
    whitePaintMat,
    whitePaintMat,
  ]);
  trBox.position.set(0, 2.02, -0.4);
  trBox.castShadow = true;
  const trCabGeo = new THREE.BoxGeometry(2.0, 1.68, 1.68);
  const trCab = new THREE.Mesh(trCabGeo, whitePaintMat);
  trCab.position.set(0, 1.62, 2.6);
  trCab.castShadow = true;
  const trWindGeo = new THREE.BoxGeometry(1.78, 0.72, 0.08);
  const trWindMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.12,
    metalness: 0.6,
  });
  const trWind = new THREE.Mesh(trWindGeo, trWindMat);
  trWind.position.set(0, 1.94, 3.42);
  const trChassisGeo = new THREE.BoxGeometry(1.94, 0.28, 5.5);
  const trChassis = new THREE.Mesh(trChassisGeo, trimMat);
  trChassis.position.set(0, 0.74, 0.58);
  const trWheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.26, 14);
  for (const [wx, wz] of [[-1.04, -1.6], [1.04, -1.6], [-1.04, 2.45], [1.04, 2.45]]) {
    const w = new THREE.Mesh(trWheelGeo, rubberMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.46, wz);
    truck.add(w);
  }
  const reeferGeo = new THREE.BoxGeometry(1.12, 0.48, 0.65);
  const reefer = new THREE.Mesh(reeferGeo, trimMat);
  reefer.position.set(0, 3.22, 1.42);

  const reeferBeaconGeo = new THREE.SphereGeometry(0.068, 10, 8);
  const reeferBeaconMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const reeferBeacon = new THREE.Mesh(reeferBeaconGeo, reeferBeaconMat);
  reeferBeacon.position.set(0.44, 3.34, 1.76);
  const cabLampGeo = new THREE.BoxGeometry(0.24, 0.11, 0.06);
  const cabLampMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const leftLamp = new THREE.Mesh(cabLampGeo, cabLampMat);
  leftLamp.position.set(-0.7, 1.08, 3.44);
  const rightLamp = new THREE.Mesh(cabLampGeo, cabLampMat);
  rightLamp.position.set(0.7, 1.08, 3.44);

  truck.add(trBox, trCab, trWind, trChassis, reefer, reeferBeacon, leftLamp, rightLamp);
  wh.add(truck);

  // Continuous Paved Farm-to-FPO Access Road linking Polyhouse Front Door -> FPO Cold-Room Blast Door
  const pavedRoad = buildPavedFarmToFpoRoad({ anisotropy, disposables });
  group.add(pavedRoad.group);

  // Utility staging harvest trolley parked cleanly beside the expanded FPO cold-room forecourt
  const trolley = new THREE.Group();
  const trDeckGeo = new THREE.BoxGeometry(0.72, 0.06, 1.15);
  const trWheelSmallGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10);
  const trDeck = new THREE.Mesh(trDeckGeo, safetyYellowMat);
  trDeck.position.y = 0.18;
  for (const [wx, wz] of [[-0.3, -0.42], [0.3, -0.42], [-0.3, 0.42], [0.3, 0.42]]) {
    const w = new THREE.Mesh(trWheelSmallGeo, trimMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.11, wz);
    trolley.add(w);
  }
  const trCrate = new THREE.Mesh(crateGeo, crateTealMat);
  trCrate.position.y = 0.38;
  trolley.add(trDeck, trCrate);
  trolley.position.set(WAREHOUSE_POS.x - 11.4, -1.215, WAREHOUSE_POS.z + frontZ + 2.55);
  trolley.rotation.y = 0.32;
  group.add(trolley);

  disposables.push(
    slabGeo,
    innerFloorGeo,
    lineLongGeo,
    lineCrossGeo,
    aisleLineMat,
    rampGeo,
    bollardGeo,
    backWallGeo,
    sideWallGeo,
    ...frontDisposables,
    colGeo,
    rafterGeo,
    tieBeamGeo,
    partBackGeo,
    partFrontGeo,
    partHeaderGeo,
    intRailGeo,
    intLeafGeo,
    intStripeGeo,
    intWinGeo,
    intDoorHitGeo,
    stripGeo,
    stripMat,
    roofSlopeGeo,
    ridgeGeo,
    pvGeo,
    pvMat,
    turbineGeo,
    signGeo,
    signMat,
    ledGeo,
    rackPostGeo,
    rackBeamGeo,
    rackShelfGeo,
    crateGeo,
    tomGeo,
    palletGeo,
    fkBodyGeo,
    fkCabPostGeo,
    fkRoofGeo,
    fkWheelGeo,
    fkMastGeo,
    fkForkGeo,
    evapBoxGeo,
    evapBladeGeo,
    evapRingGeo,
    coldAirGeo,
    coldAirMat,
    convBedGeo,
    convLegGeo,
    archPostGeo,
    archTopGeo,
    washGeo,
    washWaterGeo,
    washWaterMat,
    convCrateGeo,
    scadaFrameGeo,
    scadaScreenGeo,
    scadaScreenMat,
    scadaHitGeo,
    extScadaFrameGeo,
    extScadaScreenGeo,
    extScadaHitGeo,
    scrubGeo,
    scrubLedGeo,
    scrubLedMat,
    condBoxGeo,
    condGrilleGeo,
    condBladeGeo,
    copperHeaderGeo,
    trBoxGeo,
    trSideMat,
    trCabGeo,
    trWindGeo,
    trWindMat,
    trChassisGeo,
    trWheelGeo,
    reeferGeo,
    dockHousingGeo,
    dockLensGeo,
    dockLensMat,
    dockPoolTex,
    dockPoolGeo,
    dockPoolMat,
    reeferBeaconGeo,
    reeferBeaconMat,
    cabLampGeo,
    cabLampMat,
    trDeckGeo,
    trWheelSmallGeo,
    barcodeTex,
    barcodeLabelGeo,
    barcodeLabelMat,
    coilFinGeo,
    dripPanGeo,
    condensatePipeGeo,
    frostCoilMat,
    pvcDrainMat,
    plenumBoxGeo,
    plenumFanRingGeo,
    tarpTopGeo,
    tarpDropGeo,
    tarpMat,
    suctionStreakGeo,
    suctionStreakMat,
    scalePlatformGeo,
    scaleRampGeo,
    scaleColGeo,
    scaleHeadGeo,
    scaleTex,
    scaleScreenGeo,
    scaleScreenMat,
    scaleHitGeo,
  );

  // =====================================================================
  // 7. 5-DOOR ARTICULATION STATE & LIVE 1-SECOND SCADA / SCALE RENDERERS
  // =====================================================================
  let doorMode: FpoDoorMode = 'auto';
  const doorManualOverrides: Record<FpoDoorId, boolean | null> = {
    'cold-blast': null,
    'staff-entry': null,
    'bay-1': null,
    'bay-2': null,
    'internal-partition': null,
  };
  const doorOpenFracs: Record<FpoDoorId, number> = {
    'cold-blast': 0,
    'staff-entry': 0,
    'bay-1': 0,
    'bay-2': 0,
    'internal-partition': 0,
  };
  const doorTargetOpen: Record<FpoDoorId, boolean> = {
    'cold-blast': false,
    'staff-entry': false,
    'bay-1': false,
    'bay-2': false,
    'internal-partition': false,
  };

  let scaleTareKg = 18.0;
  let lastWallSec = -1;
  let lastScadaSecond = -1;
  let lastScaleSecond = -1;
  let lastModelForScada = '';
  const scadaTempRing: number[] = [];
  const scadaLoadRing: number[] = [];

  const setDoorMode = (mode: FpoDoorMode) => {
    doorMode = mode;
    (Object.keys(doorManualOverrides) as FpoDoorId[]).forEach((id) => {
      doorManualOverrides[id] = null;
    });
  };

  const toggleDoor = (doorId: FpoDoorId) => {
    const currentlyOpen = doorOpenFracs[doorId] > 0.45;
    doorManualOverrides[doorId] = !currentlyOpen;
  };

  const getDoorSnapshot = (): FpoDoorSnapshot => ({
    mode: doorMode,
    doors: {
      'cold-blast': {
        open: doorOpenFracs['cold-blast'] > 0.45,
        openFrac: Number(doorOpenFracs['cold-blast'].toFixed(2)),
        manualOverride: doorManualOverrides['cold-blast'],
      },
      'staff-entry': {
        open: doorOpenFracs['staff-entry'] > 0.45,
        openFrac: Number(doorOpenFracs['staff-entry'].toFixed(2)),
        manualOverride: doorManualOverrides['staff-entry'],
      },
      'bay-1': {
        open: doorOpenFracs['bay-1'] > 0.45,
        openFrac: Number(doorOpenFracs['bay-1'].toFixed(2)),
        manualOverride: doorManualOverrides['bay-1'],
      },
      'bay-2': {
        open: doorOpenFracs['bay-2'] > 0.45,
        openFrac: Number(doorOpenFracs['bay-2'].toFixed(2)),
        manualOverride: doorManualOverrides['bay-2'],
      },
      'internal-partition': {
        open: doorOpenFracs['internal-partition'] > 0.45,
        openFrac: Number(doorOpenFracs['internal-partition'].toFixed(2)),
        manualOverride: doorManualOverrides['internal-partition'],
      },
    },
  });

  const getDoorOpenFractions = (): Record<FpoDoorId, number> => ({
    'cold-blast': doorOpenFracs['cold-blast'],
    'staff-entry': doorOpenFracs['staff-entry'],
    'bay-1': doorOpenFracs['bay-1'],
    'bay-2': doorOpenFracs['bay-2'],
    'internal-partition': doorOpenFracs['internal-partition'],
  });

  const redrawScale = (state: WarehouseState, secTick: number, clockStr: string, force: boolean) => {
    if (!force && secTick === lastScaleSecond) return;
    lastScaleSecond = secTick;
    const profile = CROP_COLD_CHAIN_PROFILES[state.activeModelId ?? 'polyhouse-drip'];
    let grossKg = 0;
    for (let i = 0; i < state.batches.length; i++) grossKg += state.batches[i].weightKg;
    const jitter = ((secTick % 3) - 1) * 0.04;
    const netKg = Math.max(0, grossKg - scaleTareKg + (grossKg > 0 ? jitter : 0));

    scaleCtx.fillStyle = '#07130d';
    scaleCtx.fillRect(0, 0, scaleCanvas.width, scaleCanvas.height);
    scaleCtx.strokeStyle = '#22c55e';
    scaleCtx.lineWidth = 5;
    scaleCtx.strokeRect(4, 4, scaleCanvas.width - 8, scaleCanvas.height - 8);

    // Header + 1-second live wall clock
    scaleCtx.fillStyle = '#0b2217';
    scaleCtx.fillRect(8, 8, scaleCanvas.width - 16, 38);
    scaleCtx.fillStyle = '#86efac';
    scaleCtx.font = 'bold 18px monospace';
    scaleCtx.textAlign = 'left';
    scaleCtx.fillText(`WEIGHBRIDGE · ${profile.shortLabel}`, 18, 33);
    scaleCtx.fillStyle = '#4ade80';
    scaleCtx.textAlign = 'right';
    scaleCtx.fillText(clockStr, scaleCanvas.width - 18, 33);

    // Primary net weight readout
    scaleCtx.textAlign = 'left';
    scaleCtx.fillStyle = '#4ade80';
    scaleCtx.font = 'bold 62px monospace';
    scaleCtx.fillText(`${netKg.toFixed(1)} kg`, 18, 122);

    // Sub-metrics
    scaleCtx.fillStyle = '#94a3b8';
    scaleCtx.font = 'bold 19px monospace';
    scaleCtx.fillText(`GROSS: ${grossKg.toFixed(1)} kg   TARE: ${scaleTareKg.toFixed(1)} kg`, 18, 166);
    scaleCtx.fillStyle = '#38bdf8';
    scaleCtx.font = 'bold 18px monospace';
    scaleCtx.fillText(`LOTS: ${state.batches.length}   STABLE · CLICK TO CONTROL`, 18, 200);
    scaleTex.needsUpdate = true;
  };

  const redrawScada = (state: WarehouseState, secTick: number, clockStr: string, force: boolean) => {
    const profile = CROP_COLD_CHAIN_PROFILES[state.activeModelId ?? 'polyhouse-drip'];
    if (!force && secTick === lastScadaSecond && profile.modelId === lastModelForScada) return;
    lastScadaSecond = secTick;
    lastModelForScada = profile.modelId;

    // 1 Hz realistic live sensor jitter + rolling 24s waveform history
    const tempJitter = Math.sin(secTick * 0.7) * 0.04;
    const loadJitter = Math.cos(secTick * 0.5) * 0.03;
    const liveTemp = state.chamberTempC + tempJitter;
    const liveLoad = Math.max(0.1, state.coolingLoadKw + loadJitter);

    scadaTempRing.push(liveTemp);
    scadaLoadRing.push(liveLoad);
    if (scadaTempRing.length > 24) scadaTempRing.shift();
    if (scadaLoadRing.length > 24) scadaLoadRing.shift();

    const { ctx, canvas, tex } = scada;
    ctx.fillStyle = '#07171c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

    // Header bar with live 1-second wall clock
    ctx.fillStyle = '#0d262e';
    ctx.fillRect(9, 9, canvas.width - 18, 48);
    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 23px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`FPO COLD-CHAIN SCADA · ${profile.shortLabel}`, 22, 41);
    ctx.fillStyle = '#e2f9f5';
    ctx.textAlign = 'right';
    ctx.fillText(`1Hz ${clockStr}`, canvas.width - 22, 41);

    // Primary Temperature & Humidity KPIs
    const tempAlert =
      (profile.chillThresholdC > 0 && liveTemp < profile.chillThresholdC - 0.5) ||
      liveTemp > profile.warmRiskTempC;
    ctx.textAlign = 'left';
    ctx.fillStyle = tempAlert ? '#fb7185' : '#e2f9f5';
    ctx.font = 'bold 64px monospace';
    ctx.fillText(`${liveTemp.toFixed(2)}°C`, 22, 130);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 52px monospace';
    ctx.fillText(`${Math.round(state.chamberRhPct)}% RH`, 356, 128);

    // Rolling 24-second live temperature sparkline strip
    const spX = 22;
    const spY = 152;
    const spW = 596;
    const spH = 74;
    ctx.fillStyle = '#0b1f27';
    ctx.fillRect(spX, spY, spW, spH);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(spX, spY, spW, spH);

    if (scadaTempRing.length >= 2) {
      const minT = Math.min(...scadaTempRing) - 0.3;
      const maxT = Math.max(...scadaTempRing) + 0.3;
      const span = Math.max(0.6, maxT - minT);
      ctx.beginPath();
      for (let i = 0; i < scadaTempRing.length; i++) {
        const px = spX + 12 + (i / Math.max(1, scadaTempRing.length - 1)) * (spW - 24);
        const py = spY + spH - 10 - ((scadaTempRing[i] - minT) / span) * (spH - 20);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = tempAlert ? '#fb7185' : '#5eead4';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(
      `24s THERMAL TRACE · TARGET ${state.targetTempC.toFixed(1)}°C / ${Math.round(state.targetRhPct)}% RH`,
      spX + 10,
      spY + 18,
    );

    // Bottom metrics & live door interlock row
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`C₂H₄: ${state.ethylenePpm.toFixed(2)} ppm`, 22, 268);
    ctx.fillText(`LOAD: ${liveLoad.toFixed(2)} kW`, 340, 268);
    ctx.fillText(`LOTS: ${state.batches.length} · ${state.dailyEnergyKwh} kWh/d`, 22, 304);

    const anyColdDoorOpen =
      doorOpenFracs['cold-blast'] > 0.2 || doorOpenFracs['internal-partition'] > 0.2;
    ctx.fillStyle = anyColdDoorOpen ? '#fbbf24' : '#34d399';
    ctx.fillText(anyColdDoorOpen ? 'DOOR: OPEN (SEAL)' : 'DOORS: SEALED OK', 340, 304);

    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(
      `HYDRO-COOLER: ${state.hydroCoolerOn ? 'ON' : 'OFF'}  ·  SCRUBBER: ${state.ethyleneScrubberOn ? 'ON' : 'OFF'}  ·  CLICK TO CONTROL`,
      22,
      338,
    );

    tex.needsUpdate = true;
  };

  // Seed initial canvas draws immediately
  const initSec = Math.floor(Date.now() / 1000);
  const initClock = formatWallClock();

  const distToAnyActor = (
    worldX: number,
    worldZ: number,
    actorPos?: THREE.Vector3 | null,
    walkCamPos?: THREE.Vector3 | null,
  ): number => {
    let best = 999;
    if (actorPos) {
      best = Math.min(best, Math.hypot(actorPos.x - worldX, actorPos.z - worldZ));
    }
    if (walkCamPos) {
      best = Math.min(best, Math.hypot(walkCamPos.x - worldX, walkCamPos.z - worldZ));
    }
    return best;
  };

  const update = (
    delta: number,
    elapsed: number,
    state: WarehouseState,
    isDay: boolean,
    isPlaying: boolean,
    actorPos?: THREE.Vector3 | null,
    walkCamPos?: THREE.Vector3 | null,
  ) => {
    const dt = Math.min(0.05, Math.max(0.001, delta));
    const activeModel = state.activeModelId ?? 'polyhouse-drip';
    const profile = CROP_COLD_CHAIN_PROFILES[activeModel];

    // 1 Hz live wall-clock heartbeat driving SCADA & Weighbridge boards
    const wallSec = Math.floor(Date.now() / 1000);
    const forceFirst = lastWallSec === -1;
    if (wallSec !== lastWallSec) {
      lastWallSec = wallSec;
      const clockStr = forceFirst ? initClock : formatWallClock();
      redrawScada(state, wallSec, clockStr, forceFirst);
      redrawScale(state, wallSec, clockStr, forceFirst);
    }

    crateTealMat.color.setHex(profile.crateColorHex);
    fpoPvUniforms.uIrradiance.value = isDay ? 0.88 : 0.05;
    yardFlood.intensity = isDay ? 0.0 : 4.2;
    dockFloodLeft.intensity = isDay ? 0.0 : 3.4;
    dockLensMat.color.setHex(isDay ? 0x64748b : 0xfff1cf);
    dockPoolMat.opacity = isDay ? 0.0 : 0.72;
    for (let i = 0; i < dockLightPools.length; i++) {
      dockLightPools[i].visible = !isDay;
    }

    // Resolve open/closed target for ALL 5 articulated FPO doors:
    // Priority: per-door manual override -> global HUD mode ('open'/'closed') -> auto proximity (Ramesh OR Walk Camera)
    const doorAnchors: Record<FpoDoorId, [number, number, number]> = {
      'cold-blast': [WH_COLD_DOOR_WORLD_X, WH_COLD_DOOR_WORLD_Z, 4.8],
      'staff-entry': [WH_STAFF_DOOR_WORLD_X, WH_COLD_DOOR_WORLD_Z, 3.6],
      'bay-1': [WH_BAY1_WORLD_X, WH_COLD_DOOR_WORLD_Z, 4.2],
      'bay-2': [WH_BAY2_WORLD_X, WH_COLD_DOOR_WORLD_Z, 4.2],
      'internal-partition': [WH_INTERNAL_DOOR_WORLD_X, WH_INTERNAL_DOOR_WORLD_Z, 4.2],
    };

    (Object.keys(doorAnchors) as FpoDoorId[]).forEach((id) => {
      const override = doorManualOverrides[id];
      let wantOpen = false;
      if (override !== null) {
        wantOpen = override;
      } else if (doorMode === 'open') {
        wantOpen = true;
      } else if (doorMode === 'closed') {
        wantOpen = false;
      } else {
        const [wx, wz, trigRadius] = doorAnchors[id];
        wantOpen = distToAnyActor(wx, wz, actorPos, walkCamPos) < trigRadius;
      }
      doorTargetOpen[id] = wantOpen;
      doorOpenFracs[id] = THREE.MathUtils.damp(doorOpenFracs[id], wantOpen ? 1 : 0, 5.8, dt);
      doorLedMats[id].color.setHex(doorOpenFracs[id] > 0.45 ? 0x34d399 : 0xf59e0b);
    });

    // 1) Cold Blast Door slides horizontally along X (-2.95m)
    coldDoorSlideGroup.position.x = WH_COLD_DOOR_LOCAL_X - doorOpenFracs['cold-blast'] * 2.95;

    // 2) Staff Personnel Door swings inward smoothly around left jamb pivot (-1.48 rad)
    staffDoorPivot.rotation.y = -doorOpenFracs['staff-entry'] * 1.48;

    // 3) & 4) Bay #1 & Bay #2 Motorized Overhead Roller Shutters retract upward into header drum!
    for (const bayId of ['bay-1', 'bay-2'] as const) {
      const frac = doorOpenFracs[bayId];
      const remScale = THREE.MathUtils.lerp(1.0, 0.05, frac);
      bayShutterMeshes[bayId].curtain.scale.y = remScale;
      for (const lite of bayShutterMeshes[bayId].lites) {
        lite.visible = frac < 0.72;
      }
    }

    // 5) Internal Cold-Chamber Sliding Pass-Through Door slides smoothly along Z (+2.75m)
    internalDoorSlideGroup.position.z =
      WH_INTERNAL_DOOR_LOCAL_Z + doorOpenFracs['internal-partition'] * 2.75;

    // Reefer refrigeration status beacon pulses emerald when on-target, amber on thermal alert
    const tempAlert =
      (profile.chillThresholdC > 0 && state.chamberTempC < profile.chillThresholdC - 0.5) ||
      state.chamberTempC > profile.warmRiskTempC;
    const beaconPulse = 0.65 + 0.35 * Math.sin(elapsed * (tempAlert ? 6.0 : 2.6));
    reeferBeaconMat.color
      .setHex(tempAlert ? 0xf59e0b : 0x34d399)
      .multiplyScalar(isDay ? 0.85 : 1.0 + beaconPulse * 0.4);
    cabLampMat.color.setHex(isDay ? 0x94a3b8 : 0xfef08a);

    if (isPlaying) {
      const spin = delta * (4.8 + state.coolingLoadKw * 5.0);
      for (const h of evapBlades) h.rotation.z += spin;
      for (const cf of condFans) cf.rotation.x += spin * 0.9;
      if (state.hydroCoolerOn) preCoolerHub.rotation.x += spin * 1.35;
    }

    // Animate forced-air pre-cooler suction streaks
    for (let i = 0; i < suctionStreaks.length; i++) {
      const ss = suctionStreaks[i];
      ss.mesh.visible = state.hydroCoolerOn;
      if (!state.hydroCoolerOn) continue;
      const t = (elapsed * 1.15 + ss.phase) % 1;
      ss.mesh.position.x = 0.98 - t * 0.94;
      ss.mesh.scale.x = 0.55 + Math.sin(t * Math.PI) * 0.65;
    }

    // Cold airflow curtains spanning full 20m depth of the Cold Chamber
    for (let i = 0; i < coldStreams.length; i++) {
      const st = coldStreams[i];
      const t = (elapsed * (0.42 + state.coolingLoadKw * 0.22) + st.phase) % 1;
      st.mesh.position.z = -8.6 + t * 16.6;
      st.mesh.scale.z = 0.65 + Math.sin(t * Math.PI) * 0.6;
    }

    const convTrayScaleY = activeModel === 'strawberry-cocopeat' ? 0.62 : 1.0;
    for (let i = 0; i < convCrates.length; i++) {
      const c = convCrates[i];
      const ct = (elapsed * (isPlaying ? 0.1 : 0) + c.phase) % 1;
      c.mesh.position.x = -3.3 + ct * 6.6;
      c.mesh.scale.y = convTrayScaleY;
    }

    scrubLedMat.color.setHex(state.ethyleneScrubberOn ? 0x5eead4 : 0x475569);

    for (let i = 0; i < strips.length; i++) {
      strips[i].rotation.z = Math.sin(elapsed * 1.4 + i * 0.6) * 0.035;
    }

    // Populate 108-slot Mega FPO pallet racks from live harvested batches
    const totalVisible = Math.min(crateSlots.length, Math.max(18, state.batches.length * 14));
    for (let i = 0; i < crateSlots.length; i++) {
      const slot = crateSlots[i];
      const active = state.batches.length > 0 && i < totalVisible;
      slot.group.visible = active;
      if (active) {
        const batch = state.batches[i % state.batches.length];
        const bModel = batch.modelId ?? activeModel;
        const isBerryTray = bModel === 'strawberry-cocopeat';
        const isLeafyTote = bModel === 'hydroponic-nft';

        slot.boxMesh.scale.y = isBerryTray ? 0.6 : 1.0;
        slot.boxMesh.position.y = isBerryTray ? 0.19 : 0.25;

        let col = CROP_COLD_CHAIN_PROFILES[bModel].produceColorHex;
        if (isBerryTray) {
          col =
            batch.ripeness === 'Green Fruit'
              ? 0x84b054
              : batch.ripeness === 'White Blush'
                ? 0xf0bfb4
                : batch.ripeness === 'Half-Red'
                  ? 0xe03c45
                  : 0xc21426;
        } else if (isLeafyTote) {
          col = batch.ripeness === 'Young Rosette' ? 0x86c959 : 0x62a840;
        } else {
          col =
            batch.ripeness === 'Mature Green'
              ? 0x4d7c0f
              : batch.ripeness === 'Breaker'
                ? 0xca8a04
                : batch.ripeness === 'Turning'
                  ? 0xea580c
                  : batch.ripeness === 'Pink'
                    ? 0xe11d48
                    : 0xdc2626;
        }
        slot.tomMat.color.setHex(col);

        const prodY = isBerryTray ? 0.31 : 0.44;
        const prodScaleX = isBerryTray ? 0.72 : isLeafyTote ? 1.18 : 1.0;
        const prodScaleY = isBerryTray ? 0.85 : isLeafyTote ? 0.74 : 1.0;
        for (let m = 0; m < slot.produceMeshes.length; m++) {
          const pm = slot.produceMeshes[m];
          pm.position.y = prodY;
          pm.scale.set(prodScaleX, prodScaleY, prodScaleX);
        }
      }
    }
  };

  // Avoid unused initSec warning
  void initSec;

  return {
    group,
    hitMeshes,
    setDoorMode,
    toggleDoor,
    getDoorSnapshot,
    getDoorOpenFractions,
    tareScale: () => {
      scaleTareKg = Number((scaleTareKg + 18.0).toFixed(1));
      lastScaleSecond = -1;
    },
    resetTare: () => {
      scaleTareKg = 0.0;
      lastScaleSecond = -1;
    },
    getScaleTareKg: () => scaleTareKg,
    update,
  };
}
