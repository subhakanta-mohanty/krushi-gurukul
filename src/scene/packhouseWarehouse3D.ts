import * as THREE from 'three';
import { WarehouseState } from '../simulation/postHarvestPhysics';
import {
  buildPavedFarmToFpoRoad,
  WH_COLD_DOOR_WORLD_X,
  WH_COLD_DOOR_WORLD_Z,
} from './farmRoadPath';
import { attachSolarSiliconShader } from './graphicsShaders3D';

/**
 * Industrial FPO (Farmer Producer Organization) Packhouse & Cold-Storage Factory
 * Dimensions: 11.2m (W) × 7.2m (D) × 4.4m (eave H) — ridge ~5.65m
 * Grounded on outer farm terrain at y = -1.24, centered at (-21.5, -1.24, 18.5)
 *
 * Zones inside:
 *  - Zone A (Left): Twin-aisle Cold Storage Chambers with 4x 3-tier industrial pallet racks,
 *    36 live tomato crate slots, electric forklift carrying a pallet, 3 heavy dual-fan evaporators
 *    with laminar cold airflow streams, and PVC strip-curtain insulated doorway.
 *  - Zone B (Right-Rear): Motorized stainless sorting/grading conveyor line with animated tomato crates,
 *    hydro-cooler wash basin, and optical grading arch.
 *  - Zone C (Right-Front): Twin catalytic ethylene scrubber towers, giant live SCADA Cold-Chain board,
 *    staging pallets, and dual loading-dock bays.
 * Exterior:
 *  - Concrete industrial yard slab with yellow lane markings, wheel stops, dock ramp & safety bollards
 *  - Docked refrigerated FPO cold-chain produce truck at Bay #2
 *  - Roof-mounted solar PV array + twin exterior commercial condensing units with copper headers
 *  - Continuous paved Farm-to-FPO asphalt road & polyhouse entry ramp + animated Cold-Room Sliding Door
 */

export const WAREHOUSE_POS = new THREE.Vector3(-21.5, -1.24, 18.5);

export interface PackhouseWarehouseRig {
  group: THREE.Group;
  update: (
    delta: number,
    elapsed: number,
    state: WarehouseState,
    isDay: boolean,
    isPlaying: boolean,
    actorPos?: THREE.Vector3 | null,
  ) => void;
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
  canvas.width = 512;
  canvas.height = 256;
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
  c.width = 1024;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c2429';
  ctx.fillRect(0, 0, 1024, 160);
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 1012, 148);
  ctx.fillStyle = '#e2f9f5';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FPO PACKHOUSE & COLD STORAGE', 512, 78);
  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 28px monospace';
  ctx.fillText('CAPACITY 120 MT  ·  12.5°C / 90% RH  ·  C₂H₄ SCRUBBING  ·  GRADING LINE', 512, 128);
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

export function buildPackhouseWarehouse(params: {
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): PackhouseWarehouseRig {
  const { anisotropy, disposables } = params;
  const group = new THREE.Group();

  const wh = new THREE.Group();
  wh.position.copy(WAREHOUSE_POS);
  group.add(wh);

  const W = 11.2;
  const D = 7.2;
  const H = 4.4;
  const FLOOR_Y = 0.28;

  // Materials
  const wallTex = createRibbedPanelTexture('#d0dad5', '#9aa7a2', 8, anisotropy, disposables);
  const roofTex = createRibbedPanelTexture('#33434d', '#1f2b32', 10, anisotropy, disposables);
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
  shutterTex.repeat.set(6, 1);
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
  // 1. CONCRETE INDUSTRIAL APRON, LOADING DOCK, RAMPS & LANE MARKINGS
  // =====================================================================
  const slabGeo = new THREE.BoxGeometry(W + 3.4, FLOOR_Y, D + 3.8);
  const slab = new THREE.Mesh(slabGeo, concreteMat);
  slab.position.set(0.2, FLOOR_Y / 2, 0.95);
  slab.receiveShadow = true;
  slab.castShadow = true;
  wh.add(slab);

  const innerFloorGeo = new THREE.PlaneGeometry(W - 0.18, D - 0.18);
  const innerFloor = new THREE.Mesh(innerFloorGeo, floorEpoxyMat);
  innerFloor.rotation.x = -Math.PI / 2;
  innerFloor.position.set(0, FLOOR_Y + 0.006, 0);
  innerFloor.receiveShadow = true;
  wh.add(innerFloor);

  // Yellow safety aisle walkways inside the factory floor
  const lineLongGeo = new THREE.PlaneGeometry(0.11, D - 0.5);
  const lineCrossGeo = new THREE.PlaneGeometry(W - 0.5, 0.11);
  const aisleLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 });
  for (const lx of [-2.4, 0.8, 1.5]) {
    const ln = new THREE.Mesh(lineLongGeo, aisleLineMat);
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(lx, FLOOR_Y + 0.01, 0);
    wh.add(ln);
  }
  const crossLn = new THREE.Mesh(lineCrossGeo, aisleLineMat);
  crossLn.rotation.x = -Math.PI / 2;
  crossLn.position.set(0, FLOOR_Y + 0.01, 2.35);
  wh.add(crossLn);

  // Wide truck loading ramp + dock bollards flanking both loading bays
  const rampGeo = new THREE.BoxGeometry(3.2, 0.18, 1.8);
  const ramp = new THREE.Mesh(rampGeo, concreteMat);
  ramp.position.set(3.2, 0.12, D / 2 + 1.65);
  ramp.rotation.x = 0.22;
  ramp.receiveShadow = true;
  wh.add(ramp);

  const bollardGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.92, 10);
  for (const bx of [1.25, 4.95, -5.4, 5.4]) {
    const b = new THREE.Mesh(bollardGeo, safetyYellowMat);
    b.position.set(bx, FLOOR_Y + 0.45, D / 2 + 0.42);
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
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-D / 2, 0);
  gableShape.lineTo(D / 2, 0);
  gableShape.lineTo(0, 1.18);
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
  // 2B. ENCLOSED INSULATED FRONT FACADE (COLD-ROOM SLIDING DOOR, STAFF ENTRY & LOADING BAY SHUTTER)
  // =====================================================================
  const frontZ = D / 2;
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

  // Left Cold-Storage Zone front insulated PUF walls:
  // Cold-room sliding blast door opening spans x in [-3.5, -1.3], y in [0, 2.9]
  addFrontWallSegment(-4.55, H / 2, 2.1, H); // Left corner wall [-5.6..-3.5]
  addFrontWallSegment(-2.4, 2.9 + (H - 2.9) / 2, 2.2, H - 2.9); // Cold-door upper lintel
  addFrontWallSegment(-0.35, H / 2, 1.9, H); // Pier between cold door & staff entry [-1.3..+0.6]

  // Staff personnel biosecurity entry opening spans x in [0.6, 1.6], y in [0, 2.25]
  addFrontWallSegment(1.1, 2.25 + (H - 2.25) / 2, 1.0, H - 2.25); // Upper wall over staff door
  addFrontWallSegment(1.825, H / 2, 0.45, H); // Pier between staff door & loading bay [1.6..2.05]

  // Right Packhouse Loading Bay #2 opening spans x in [2.05, 4.45], y in [0, 3.05] (aligned with reefer truck x = 3.25)
  addFrontWallSegment(3.25, 3.05 + (H - 3.05) / 2, 2.4, H - 3.05); // Loading dock header wall
  addFrontWallSegment(5.025, H / 2, 1.15, H); // Right corner wall [4.45..5.6]

  // 1) Animated Insulated Cold-Room Heavy Sliding Blast Door (x = -2.4 closed -> -4.55 open)
  // Hollow 3-sided perimeter thermal door frame so sliding open reveals the real cold-storage interior
  const coldJambGeo = new THREE.BoxGeometry(0.14, 2.96, 0.22);
  const coldLintelGeo = new THREE.BoxGeometry(2.44, 0.14, 0.22);
  const coldJambL = new THREE.Mesh(coldJambGeo, trimMat);
  coldJambL.position.set(-3.54, FLOOR_Y + 1.48, frontZ);
  const coldJambR = new THREE.Mesh(coldJambGeo, trimMat);
  coldJambR.position.set(-1.26, FLOOR_Y + 1.48, frontZ);
  const coldLintel = new THREE.Mesh(coldLintelGeo, trimMat);
  coldLintel.position.set(-2.4, FLOOR_Y + 2.95, frontZ);
  const coldRailGeo = new THREE.BoxGeometry(4.65, 0.1, 0.14);
  const coldRail = new THREE.Mesh(coldRailGeo, steelMat);
  coldRail.position.set(-3.45, FLOOR_Y + 3.04, frontZ + 0.16);

  const coldDoorSlideGroup = new THREE.Group();
  coldDoorSlideGroup.position.set(-2.4, 0, 0);

  const coldDoorGeo = new THREE.BoxGeometry(2.26, 2.92, 0.14);
  const coldDoor = new THREE.Mesh(coldDoorGeo, coldDoorMat);
  coldDoor.position.set(0, FLOOR_Y + 1.46, frontZ + 0.12);
  coldDoor.castShadow = true;
  coldDoor.receiveShadow = true;
  const coldHandleGeo = new THREE.BoxGeometry(0.08, 0.56, 0.08);
  const coldHandle = new THREE.Mesh(coldHandleGeo, trimMat);
  coldHandle.position.set(0.94, FLOOR_Y + 1.32, frontZ + 0.22);
  // Frost-proof insulated triple-pane inspection porthole window on cold door
  const coldWinFrameGeo = new THREE.BoxGeometry(0.76, 0.56, 0.18);
  const coldWinFrame = new THREE.Mesh(coldWinFrameGeo, trimMat);
  coldWinFrame.position.set(0, FLOOR_Y + 1.88, frontZ + 0.12);
  const coldWinGlassGeo = new THREE.PlaneGeometry(0.64, 0.44);
  const coldWinGlass = new THREE.Mesh(coldWinGlassGeo, frontGlassMat);
  coldWinGlass.position.set(0, FLOOR_Y + 1.88, frontZ + 0.215);
  // Cyan-and-yellow cold-room thermal threshold stripe
  const coldStripeGeo = new THREE.BoxGeometry(2.22, 0.14, 0.02);
  const coldStripe = new THREE.Mesh(coldStripeGeo, crateTealMat);
  coldStripe.position.set(0, FLOOR_Y + 0.92, frontZ + 0.195);
  coldDoorSlideGroup.add(coldDoor, coldHandle, coldWinFrame, coldWinGlass, coldStripe);
  wh.add(coldJambL, coldJambR, coldLintel, coldRail, coldDoorSlideGroup);

  // 2) Insulated Biosecurity Staff Access Door (x = 1.1, fully closed)
  const staffFrameGeo = new THREE.BoxGeometry(1.08, 2.3, 0.22);
  const staffFrame = new THREE.Mesh(staffFrameGeo, trimMat);
  staffFrame.position.set(1.1, FLOOR_Y + 1.15, frontZ);
  const staffLeafGeo = new THREE.BoxGeometry(0.94, 2.18, 0.12);
  const staffLeaf = new THREE.Mesh(staffLeafGeo, crateTealMat);
  staffLeaf.position.set(1.1, FLOOR_Y + 1.1, frontZ + 0.04);
  staffLeaf.castShadow = true;
  const staffWinGeo = new THREE.PlaneGeometry(0.42, 0.68);
  const staffWin = new THREE.Mesh(staffWinGeo, frontGlassMat);
  staffWin.position.set(1.1, FLOOR_Y + 1.54, frontZ + 0.105);
  const staffBarGeo = new THREE.BoxGeometry(0.66, 0.055, 0.06);
  const staffBar = new THREE.Mesh(staffBarGeo, steelMat);
  staffBar.position.set(1.1, FLOOR_Y + 1.02, frontZ + 0.12);
  wh.add(staffFrame, staffLeaf, staffWin, staffBar);

  // 3) Commercial Overhead Sectional Roll-Up Shutter & Dock Shelter Cushions at Loading Bay #2 (x = 3.25)
  const shutterGeo = new THREE.BoxGeometry(2.42, 3.04, 0.1);
  const shutterMesh = new THREE.Mesh(shutterGeo, shutterMat);
  shutterMesh.position.set(3.25, FLOOR_Y + 1.52, frontZ - 0.02);
  shutterMesh.castShadow = true;
  shutterMesh.receiveShadow = true;
  const shutterBoxGeo = new THREE.BoxGeometry(2.68, 0.34, 0.32);
  const shutterBox = new THREE.Mesh(shutterBoxGeo, trimMat);
  shutterBox.position.set(3.25, FLOOR_Y + 3.16, frontZ + 0.14);
  // Black weatherproof dock-seal bumper pads framing the loading bay
  const dockPadSideGeo = new THREE.BoxGeometry(0.24, 3.08, 0.28);
  const dockPadTopGeo = new THREE.BoxGeometry(2.86, 0.26, 0.28);
  const dockPadL = new THREE.Mesh(dockPadSideGeo, rubberMat);
  dockPadL.position.set(2.02, FLOOR_Y + 1.54, frontZ + 0.16);
  const dockPadR = new THREE.Mesh(dockPadSideGeo, rubberMat);
  dockPadR.position.set(4.48, FLOOR_Y + 1.54, frontZ + 0.16);
  const dockPadTop = new THREE.Mesh(dockPadTopGeo, rubberMat);
  dockPadTop.position.set(3.25, FLOOR_Y + 3.05, frontZ + 0.16);
  // Vision lite windows across sectional dock shutter
  const dockLiteGeo = new THREE.PlaneGeometry(0.42, 0.24);
  for (const lx of [2.58, 3.25, 3.92]) {
    const lite = new THREE.Mesh(dockLiteGeo, frontGlassMat);
    lite.position.set(lx, FLOOR_Y + 1.78, frontZ + 0.036);
    wh.add(lite);
  }
  // Yellow/black safety hazard base kickplate & dock bumper blocks
  const dockBumperGeo = new THREE.BoxGeometry(0.32, 0.28, 0.18);
  for (const bx of [2.25, 4.25]) {
    const bump = new THREE.Mesh(dockBumperGeo, rubberMat);
    bump.position.set(bx, FLOOR_Y + 0.12, frontZ + 0.18);
    wh.add(bump);
  }
  wh.add(shutterMesh, shutterBox, dockPadL, dockPadR, dockPadTop);

  // 4) Upper Clerestory Observation Windows (sealed double-glazed panes with dark steel mullions)
  const clereFrameGeo = new THREE.BoxGeometry(1.5, 0.62, 0.22);
  const clereGlassGeo = new THREE.PlaneGeometry(1.36, 0.48);
  for (const wx of [-4.55, -0.35]) {
    const cf = new THREE.Mesh(clereFrameGeo, trimMat);
    cf.position.set(wx, FLOOR_Y + 3.48, frontZ);
    const cg = new THREE.Mesh(clereGlassGeo, frontGlassMat);
    cg.position.set(wx, FLOOR_Y + 3.48, frontZ + 0.115);
    wh.add(cf, cg);
  }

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
    staffFrameGeo,
    staffLeafGeo,
    staffWinGeo,
    staffBarGeo,
    shutterGeo,
    shutterBoxGeo,
    dockPadSideGeo,
    dockPadTopGeo,
    dockLiteGeo,
    dockBumperGeo,
    clereFrameGeo,
    clereGlassGeo,
  );

  // Interior structural steel I-beam columns & pitched roof trusses (5 bays)
  const colGeo = new THREE.BoxGeometry(0.2, H + 0.1, 0.2);
  const rafterGeo = new THREE.BoxGeometry(0.18, 0.22, D / 2 + 0.45);
  const tieBeamGeo = new THREE.BoxGeometry(0.12, 0.16, D - 0.2);
  for (let i = 0; i <= 4; i++) {
    const px = -W / 2 + (i / 4) * W;
    for (const pz of [-D / 2, D / 2]) {
      const col = new THREE.Mesh(colGeo, trimMat);
      col.position.set(px, FLOOR_Y + H / 2, pz);
      wh.add(col);
    }
    const rF = new THREE.Mesh(rafterGeo, trimMat);
    rF.position.set(px, FLOOR_Y + H + 0.56, D / 4);
    rF.rotation.x = 0.29;
    const rB = new THREE.Mesh(rafterGeo, trimMat);
    rB.position.set(px, FLOOR_Y + H + 0.56, -D / 4);
    rB.rotation.x = -0.29;
    const tie = new THREE.Mesh(tieBeamGeo, trimMat);
    tie.position.set(px, FLOOR_Y + H - 0.04, 0);
    wh.add(rF, rB, tie);
  }

  // Insulated Cold-Room Partition Wall separating Zone A (Left 5.8m) from Packhouse (Right 5.4m)
  const partX = 0.55;
  const partBackGeo = new THREE.BoxGeometry(0.16, H, 3.6);
  const partBack = new THREE.Mesh(partBackGeo, wallMat);
  partBack.position.set(partX, FLOOR_Y + H / 2, -1.8);
  const partHeaderGeo = new THREE.BoxGeometry(0.16, 1.35, 3.6);
  const partHeader = new THREE.Mesh(partHeaderGeo, wallMat);
  partHeader.position.set(partX, FLOOR_Y + H - 0.675, 1.8);
  wh.add(partBack, partHeader);

  // Heavy PVC strip-curtain wide forklift doorway
  const stripGeo = new THREE.BoxGeometry(0.02, 2.95, 0.22);
  const stripMat = new THREE.MeshPhysicalMaterial({
    color: 0xa5f3fc,
    roughness: 0.16,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const strips: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Mesh(stripGeo, stripMat);
    s.position.set(partX, FLOOR_Y + 1.48, 0.2 + i * 0.25);
    wh.add(s);
    strips.push(s);
  }

  // Pitched corrugated factory roof + ridge vents + solar PV rooftop panels
  const roofSlopeGeo = new THREE.BoxGeometry(W + 0.9, 0.14, D / 2 + 0.85);
  const roofFront = new THREE.Mesh(roofSlopeGeo, roofMat);
  roofFront.position.set(0, FLOOR_Y + H + 0.65, D / 4 + 0.12);
  roofFront.rotation.x = 0.29;
  roofFront.castShadow = true;
  const roofBack = new THREE.Mesh(roofSlopeGeo, roofMat);
  roofBack.position.set(0, FLOOR_Y + H + 0.65, -D / 4 - 0.12);
  roofBack.rotation.x = -0.29;
  roofBack.castShadow = true;
  const ridgeGeo = new THREE.BoxGeometry(W + 1.0, 0.18, 0.36);
  const ridgeCap = new THREE.Mesh(ridgeGeo, trimMat);
  ridgeCap.position.set(0, FLOOR_Y + H + 1.24, 0);
  wh.add(roofFront, roofBack, ridgeCap);

  // Roof Solar PV array powering compressors (8 tilted panel arrays with monocrystalline silicon shader)
  const pvGeo = new THREE.BoxGeometry(2.15, 0.05, 1.35);
  const pvMat = new THREE.MeshStandardMaterial({
    map: pvTex,
    roughness: 0.14,
    metalness: 0.56,
  });
  const fpoPvUniforms = attachSolarSiliconShader(pvMat, 'fpo-roof-solar-silicon-v1');
  for (let row = 0; row < 4; row++) {
    const px = -3.7 + row * 2.46;
    const pF = new THREE.Mesh(pvGeo, pvMat);
    pF.position.set(px, FLOOR_Y + H + 0.88, 1.85);
    pF.rotation.x = 0.29;
    const pB = new THREE.Mesh(pvGeo, pvMat);
    pB.position.set(px, FLOOR_Y + H + 0.88, -1.85);
    pB.rotation.x = -0.29;
    wh.add(pF, pB);
  }

  // Whirlybird roof turbine vents on packhouse half
  const turbineGeo = new THREE.CylinderGeometry(0.24, 0.2, 0.34, 10);
  for (const tx of [2.1, 3.8]) {
    const t = new THREE.Mesh(turbineGeo, steelMat);
    t.position.set(tx, FLOOR_Y + H + 1.44, 0);
    wh.add(t);
  }

  // Big FPO Factory Fascia Signboard
  const signTex = createFactorySignTexture(disposables);
  const signGeo = new THREE.PlaneGeometry(7.2, 1.12);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signMesh = new THREE.Mesh(signGeo, signMat);
  signMesh.position.set(0, FLOOR_Y + H + 0.44, D / 2 + 0.56);
  wh.add(signMesh);

  // Overhead industrial LED high-bay fixtures
  const ledGeo = new THREE.BoxGeometry(1.65, 0.08, 0.18);
  for (const lx of [-3.6, -1.2, 2.1, 4.1]) {
    for (const lz of [-1.7, 1.5]) {
      const m = new THREE.Mesh(ledGeo, lx < 0.5 ? coldLedMat : warmLedMat);
      m.position.set(lx, FLOOR_Y + H - 0.18, lz);
      wh.add(m);
    }
  }

  const coldLight = new THREE.PointLight(0xaeeaff, 2.2, 14, 1.7);
  coldLight.position.set(-2.6, FLOOR_Y + H - 0.5, 0);
  const packLight = new THREE.PointLight(0xffe7bd, 1.8, 12, 1.7);
  packLight.position.set(3.1, FLOOR_Y + H - 0.5, 0.5);
  const yardFlood = new THREE.PointLight(0xffdfad, 0.0, 20, 1.65);
  yardFlood.position.set(1.5, FLOOR_Y + H + 0.1, D / 2 + 1.6);
  const dockFloodLeft = new THREE.PointLight(0xffe0b2, 0.0, 16, 1.7);
  dockFloodLeft.position.set(-3.2, FLOOR_Y + H - 0.05, D / 2 + 1.35);
  wh.add(coldLight, packLight, yardFlood, dockFloodLeft);

  // Exterior eave-mounted LED dock floodlight housings, emissive lenses & warm ground light pools
  const dockHousingGeo = new THREE.BoxGeometry(0.46, 0.14, 0.22);
  const dockLensGeo = new THREE.PlaneGeometry(0.38, 0.12);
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
  const dockPoolGeo = new THREE.PlaneGeometry(5.2, 4.4);
  const dockPoolMat = new THREE.MeshBasicMaterial({
    map: dockPoolTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dockLightPools: THREE.Mesh[] = [];
  for (const fx of [-3.2, 1.5, 4.0]) {
    const housing = new THREE.Mesh(dockHousingGeo, trimMat);
    housing.position.set(fx, FLOOR_Y + H + 0.05, D / 2 + 0.68);
    housing.rotation.x = 0.45;
    const lens = new THREE.Mesh(dockLensGeo, dockLensMat);
    lens.position.set(fx, FLOOR_Y + H - 0.01, D / 2 + 0.75);
    lens.rotation.x = Math.PI / 2 - 0.45;
    wh.add(housing, lens);

    const pool = new THREE.Mesh(dockPoolGeo, dockPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(fx, FLOOR_Y - 0.06, D / 2 + 2.15);
    wh.add(pool);
    dockLightPools.push(pool);
  }

  // =====================================================================
  // 3. ZONE A — 4× HEAVY 3-TIER SELECTIVE PALLET RACKS (36 CRATE SLOTS)
  // =====================================================================
  const rackPostGeo = new THREE.BoxGeometry(0.08, 3.35, 0.08);
  const rackBeamGeo = new THREE.BoxGeometry(2.85, 0.09, 0.06);
  const rackShelfGeo = new THREE.BoxGeometry(2.82, 0.04, 1.05);
  const crateGeo = new THREE.BoxGeometry(0.68, 0.34, 0.52);
  const tomGeo = new THREE.SphereGeometry(0.068, 7, 6);
  const palletGeo = new THREE.BoxGeometry(0.76, 0.09, 0.62);

  const rackCenters: Array<[number, number]> = [
    [-3.7, -2.15],
    [-0.95, -2.15],
    [-3.7, 0.75],
    [-0.95, 0.75],
  ];
  const shelfYs = [0.24, 1.28, 2.32];
  const crateSlots: Array<{ group: THREE.Group; tomMat: THREE.MeshStandardMaterial }> = [];

  for (const [rcx, rcz] of rackCenters) {
    const rg = new THREE.Group();
    rg.position.set(rcx, FLOOR_Y, rcz);
    for (const [px, pz] of [[-1.4, -0.5], [1.4, -0.5], [-1.4, 0.5], [1.4, 0.5]]) {
      const p = new THREE.Mesh(rackPostGeo, rackBlueMat);
      p.position.set(px, 1.675, pz);
      rg.add(p);
    }
    for (const sy of shelfYs) {
      const sh = new THREE.Mesh(rackShelfGeo, steelMat);
      sh.position.set(0, sy, 0);
      const bF = new THREE.Mesh(rackBeamGeo, rackOrangeMat);
      bF.position.set(0, sy - 0.04, 0.5);
      const bB = new THREE.Mesh(rackBeamGeo, rackOrangeMat);
      bB.position.set(0, sy - 0.04, -0.5);
      rg.add(sh, bF, bB);
    }
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const cg = new THREE.Group();
        cg.position.set(-0.88 + col * 0.88, shelfYs[row] + 0.06, 0);
        const pal = new THREE.Mesh(palletGeo, woodMat);
        pal.position.y = 0.04;
        const box = new THREE.Mesh(crateGeo, crateTealMat);
        box.position.y = 0.25;
        const tomMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 });
        disposables.push(tomMat);
        cg.add(pal, box);
        for (let t = 0; t < 6; t++) {
          const tm = new THREE.Mesh(tomGeo, tomMat);
          tm.position.set(-0.2 + (t % 3) * 0.2, 0.44, -0.11 + Math.floor(t / 3) * 0.22);
          cg.add(tm);
        }
        rg.add(cg);
        crateSlots.push({ group: cg, tomMat });
      }
    }
    wh.add(rg);
  }

  // Heavy-Duty Electric Forklift in Central Cold-Room Aisle
  const forklift = new THREE.Group();
  forklift.position.set(-2.35, FLOOR_Y, -0.68);
  forklift.rotation.y = Math.PI * 0.14;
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

  // 3 Industrial Ceiling Dual-Fan Evaporator Units + Cold Airflow Streams
  const evapBoxGeo = new THREE.BoxGeometry(2.35, 0.62, 0.56);
  const evapBladeGeo = new THREE.BoxGeometry(0.42, 0.065, 0.03);
  const evapRingGeo = new THREE.TorusGeometry(0.24, 0.025, 6, 18);
  const evapBlades: THREE.Group[] = [];
  for (const ex of [-3.65, -1.0]) {
    const eg = new THREE.Group();
    eg.position.set(ex, FLOOR_Y + H - 0.68, -D / 2 + 0.55);
    const box = new THREE.Mesh(evapBoxGeo, whitePaintMat);
    eg.add(box);
    for (const fx of [-0.62, 0.62]) {
      const r = new THREE.Mesh(evapRingGeo, trimMat);
      r.position.set(fx, 0, 0.29);
      eg.add(r);
      const hub = new THREE.Group();
      hub.position.set(fx, 0, 0.28);
      const b1 = new THREE.Mesh(evapBladeGeo, trimMat);
      const b2 = new THREE.Mesh(evapBladeGeo, trimMat);
      b2.rotation.z = Math.PI / 2;
      hub.add(b1, b2);
      eg.add(hub);
      evapBlades.push(hub);
    }
    wh.add(eg);
  }

  const coldAirGeo = new THREE.BoxGeometry(0.08, 0.08, 0.9);
  const coldAirMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const coldStreams: Array<{ mesh: THREE.Mesh; x: number; y: number; phase: number }> = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(coldAirGeo, coldAirMat);
    const x = -4.2 + (i % 6) * 0.72;
    const y = FLOOR_Y + H - 0.74 - Math.floor(i / 6) * 0.36;
    m.position.set(x, y, -2.0);
    wh.add(m);
    coldStreams.push({ mesh: m, x, y, phase: (i * 0.14) % 1 });
  }

  // =====================================================================
  // 4. ZONE B — MOTORIZED SORTING / GRADING CONVEYOR & HYDRO-WASH BASIN
  // =====================================================================
  const convGroup = new THREE.Group();
  convGroup.position.set(3.05, FLOOR_Y, -1.65);
  const convBedGeo = new THREE.BoxGeometry(3.85, 0.12, 0.86);
  const convLegGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8);
  const convBed = new THREE.Mesh(convBedGeo, steelMat);
  convBed.position.y = 0.96;
  convGroup.add(convBed);
  for (const lx of [-1.65, 0, 1.65]) {
    for (const lz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(convLegGeo, trimMat);
      leg.position.set(lx, 0.48, lz);
      convGroup.add(leg);
    }
  }
  // Optical Grading Scanner Arch over center of conveyor
  const archPostGeo = new THREE.BoxGeometry(0.14, 0.85, 0.14);
  const archTopGeo = new THREE.BoxGeometry(0.28, 0.22, 1.05);
  const aL = new THREE.Mesh(archPostGeo, crateTealMat);
  aL.position.set(0.2, 1.4, -0.46);
  const aR = new THREE.Mesh(archPostGeo, crateTealMat);
  aR.position.set(0.2, 1.4, 0.46);
  const aTop = new THREE.Mesh(archTopGeo, trimMat);
  aTop.position.set(0.2, 1.88, 0);
  convGroup.add(aL, aR, aTop);

  // Hydro-Wash Basin beneath input end
  const washGeo = new THREE.BoxGeometry(1.15, 0.65, 0.96);
  const washWaterGeo = new THREE.PlaneGeometry(1.02, 0.84);
  const washWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    transparent: true,
    opacity: 0.72,
  });
  const washBasin = new THREE.Mesh(washGeo, steelMat);
  washBasin.position.set(-1.35, 0.32, 0);
  const washWater = new THREE.Mesh(washWaterGeo, washWaterMat);
  washWater.rotation.x = -Math.PI / 2;
  washWater.position.set(-1.35, 0.67, 0);
  convGroup.add(washBasin, washWater);

  // Moving tomato crates riding along conveyor line
  const convCrateGeo = new THREE.BoxGeometry(0.46, 0.24, 0.38);
  const convCrates: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  for (let i = 0; i < 4; i++) {
    const cm = new THREE.Mesh(convCrateGeo, crateTealMat);
    cm.position.set(-1.6 + i * 1.05, 1.14, 0);
    convGroup.add(cm);
    convCrates.push({ mesh: cm, phase: i / 4 });
  }
  wh.add(convGroup);

  // =====================================================================
  // 5. ZONE C — GIANT SCADA CONTROL WALL & TWIN ETHYLENE SCRUBBER TOWERS
  // =====================================================================
  const scada = createColdRoomScadaDisplay(disposables);
  const scadaFrameGeo = new THREE.BoxGeometry(2.45, 1.28, 0.08);
  const scadaScreenGeo = new THREE.PlaneGeometry(2.28, 1.14);
  const scadaScreenMat = new THREE.MeshBasicMaterial({ map: scada.tex });
  const scadaFrame = new THREE.Mesh(scadaFrameGeo, trimMat);
  scadaFrame.position.set(3.2, FLOOR_Y + 2.65, -D / 2 + 0.16);
  const scadaScreen = new THREE.Mesh(scadaScreenGeo, scadaScreenMat);
  scadaScreen.position.set(3.2, FLOOR_Y + 2.65, -D / 2 + 0.21);
  wh.add(scadaFrame, scadaScreen);

  const scrubGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.85, 16);
  const scrubLedGeo = new THREE.SphereGeometry(0.065, 10, 8);
  const scrubLedMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
  for (const sx of [1.15, 1.95]) {
    const tower = new THREE.Mesh(scrubGeo, crateTealMat);
    tower.position.set(sx, FLOOR_Y + 0.925, -D / 2 + 0.65);
    const led = new THREE.Mesh(scrubLedGeo, scrubLedMat);
    led.position.set(sx, FLOOR_Y + 1.92, -D / 2 + 0.65);
    wh.add(tower, led);
  }

  // Outbound Dispatch Staging Pallets inside right-front vestibule
  for (let p = 0; p < 2; p++) {
    const sx = 2.4 + p * 1.45;
    const pal = new THREE.Mesh(palletGeo, woodMat);
    pal.scale.set(1.4, 1, 1.4);
    pal.position.set(sx, FLOOR_Y + 0.05, 1.55);
    const cr = new THREE.Mesh(crateGeo, crateTealMat);
    cr.position.set(sx, FLOOR_Y + 0.26, 1.55);
    const cr2 = new THREE.Mesh(crateGeo, rackOrangeMat);
    cr2.position.set(sx, FLOOR_Y + 0.6, 1.55);
    wh.add(pal, cr, cr2);
  }

  // =====================================================================
  // 6. EXTERIOR TWIN CONDENSING UNITS & PARKED FPO REEFER TRUCK
  // =====================================================================
  const condBoxGeo = new THREE.BoxGeometry(1.1, 1.42, 1.85);
  const condGrilleGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16);
  const condBladeGeo = new THREE.BoxGeometry(0.04, 0.85, 0.12);
  const condFans: THREE.Group[] = [];
  for (const cz of [-1.6, 1.2]) {
    const cg = new THREE.Group();
    cg.position.set(-W / 2 - 0.85, FLOOR_Y + 0.72, cz);
    const box = new THREE.Mesh(condBoxGeo, whitePaintMat);
    box.castShadow = true;
    const grille = new THREE.Mesh(condGrilleGeo, trimMat);
    grille.rotation.z = Math.PI / 2;
    grille.position.set(-0.56, 0.12, 0);
    const hub = new THREE.Group();
    hub.position.set(-0.59, 0.12, 0);
    const b1 = new THREE.Mesh(condBladeGeo, steelMat);
    const b2 = new THREE.Mesh(condBladeGeo, steelMat);
    b2.rotation.x = Math.PI / 2;
    hub.add(b1, b2);
    condFans.push(hub);
    cg.add(box, grille, hub);
    wh.add(cg);
  }

  const headerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-W / 2 - 0.45, FLOOR_Y + 1.45, -1.6),
    new THREE.Vector3(-W / 2 - 0.35, FLOOR_Y + 3.55, -2.1),
    new THREE.Vector3(-3.65, FLOOR_Y + 3.85, -2.65),
  ]);
  const copperHeaderGeo = new THREE.TubeGeometry(headerCurve, 18, 0.048, 8, false);
  const copperHeader = new THREE.Mesh(copperHeaderGeo, copperMat);
  wh.add(copperHeader);

  // Parked Refrigerated FPO Produce Truck backed cleanly against Loading Bay #2 dock bumpers
  const truck = new THREE.Group();
  truck.position.set(3.25, 0.0, D / 2 + 2.65);
  const trBoxGeo = new THREE.BoxGeometry(2.1, 2.25, 4.1);
  const trSideMat = new THREE.MeshStandardMaterial({ map: truckTex, roughness: 0.42, metalness: 0.12 });
  const trBox = new THREE.Mesh(trBoxGeo, [trSideMat, trSideMat, whitePaintMat, whitePaintMat, whitePaintMat, whitePaintMat]);
  trBox.position.set(0, 1.98, -0.4);
  trBox.castShadow = true;
  const trCabGeo = new THREE.BoxGeometry(1.96, 1.65, 1.65);
  const trCab = new THREE.Mesh(trCabGeo, whitePaintMat);
  trCab.position.set(0, 1.6, 2.55);
  trCab.castShadow = true;
  const trWindGeo = new THREE.BoxGeometry(1.75, 0.72, 0.08);
  const trWindMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.6 });
  const trWind = new THREE.Mesh(trWindGeo, trWindMat);
  trWind.position.set(0, 1.92, 3.36);
  const trChassisGeo = new THREE.BoxGeometry(1.9, 0.28, 5.4);
  const trChassis = new THREE.Mesh(trChassisGeo, trimMat);
  trChassis.position.set(0, 0.74, 0.55);
  const trWheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.26, 14);
  for (const [wx, wz] of [[-1.02, -1.6], [1.02, -1.6], [-1.02, 2.45], [1.02, 2.45]]) {
    const w = new THREE.Mesh(trWheelGeo, rubberMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.46, wz);
    truck.add(w);
  }
  const reeferGeo = new THREE.BoxGeometry(1.1, 0.48, 0.65);
  const reefer = new THREE.Mesh(reeferGeo, trimMat);
  reefer.position.set(0, 3.12, 1.38);

  // Glowing reefer cold-chain status beacon + amber cab clearance & headlamp accents
  const reeferBeaconGeo = new THREE.SphereGeometry(0.065, 10, 8);
  const reeferBeaconMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
  const reeferBeacon = new THREE.Mesh(reeferBeaconGeo, reeferBeaconMat);
  reeferBeacon.position.set(0.42, 3.24, 1.72);
  const cabLampGeo = new THREE.BoxGeometry(0.24, 0.11, 0.06);
  const cabLampMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const leftLamp = new THREE.Mesh(cabLampGeo, cabLampMat);
  leftLamp.position.set(-0.68, 1.08, 3.38);
  const rightLamp = new THREE.Mesh(cabLampGeo, cabLampMat);
  rightLamp.position.set(0.68, 1.08, 3.38);

  truck.add(trBox, trCab, trWind, trChassis, reefer, reeferBeacon, leftLamp, rightLamp);
  wh.add(truck);

  // Continuous Paved Farm-to-FPO Access Road linking Polyhouse Front Door -> FPO Cold-Room Sliding Door
  const pavedRoad = buildPavedFarmToFpoRoad({ anisotropy, disposables });
  group.add(pavedRoad.group);

  // Utility staging harvest trolley parked cleanly beside the FPO cold-room forecourt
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
  trolley.position.set(WAREHOUSE_POS.x - 4.75, -1.215, WAREHOUSE_POS.z + 5.65);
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
    partHeaderGeo,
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
  );

  let lastScadaKey = '';
  const redrawScada = (state: WarehouseState) => {
    const key = `${state.chamberTempC.toFixed(1)}-${Math.round(state.chamberRhPct)}-${state.ethylenePpm.toFixed(2)}-${state.coolingLoadKw.toFixed(2)}-${state.batches.length}-${state.dailyEnergyKwh}`;
    if (key === lastScadaKey) return;
    lastScadaKey = key;
    const { ctx, canvas, tex } = scada;

    ctx.fillStyle = '#07171c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('FPO COLD-CHAIN SCADA  ·  120 MT FACILITY', 24, 46);

    const tempAlert = state.chamberTempC < 9.5 || state.chamberTempC > 16;
    ctx.fillStyle = tempAlert ? '#fb7185' : '#e2f9f5';
    ctx.font = 'bold 58px monospace';
    ctx.fillText(`${state.chamberTempC.toFixed(1)}°C`, 24, 126);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 50px monospace';
    ctx.fillText(`${Math.round(state.chamberRhPct)}% RH`, 278, 126);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`C₂H₄: ${state.ethylenePpm.toFixed(2)} ppm`, 24, 182);
    ctx.fillText(`LOAD: ${state.coolingLoadKw.toFixed(2)} kW`, 278, 182);
    ctx.fillText(`STORED: ${state.batches.length} BATCHES`, 24, 224);
    ctx.fillText(`ENERGY: ${state.dailyEnergyKwh} kWh/d`, 278, 224);

    tex.needsUpdate = true;
  };

  const update = (
    delta: number,
    elapsed: number,
    state: WarehouseState,
    isDay: boolean,
    isPlaying: boolean,
    actorPos?: THREE.Vector3 | null,
  ) => {
    redrawScada(state);
    fpoPvUniforms.uIrradiance.value = isDay ? 0.88 : 0.05;
    yardFlood.intensity = isDay ? 0.0 : 3.6;
    dockFloodLeft.intensity = isDay ? 0.0 : 2.8;
    dockLensMat.color.setHex(isDay ? 0x64748b : 0xfff1cf);
    dockPoolMat.opacity = isDay ? 0.0 : 0.72;
    for (let i = 0; i < dockLightPools.length; i++) {
      dockLightPools[i].visible = !isDay;
    }

    // Automatically slide Cold-Room Blast Door open when the farmer approaches with harvest or enters/exits
    let coldDoorOpen = false;
    if (actorPos) {
      const distToDoor = Math.hypot(
        actorPos.x - WH_COLD_DOOR_WORLD_X,
        actorPos.z - WH_COLD_DOOR_WORLD_Z,
      );
      if (distToDoor < 3.65) coldDoorOpen = true;
    }
    const targetDoorX = coldDoorOpen ? -4.52 : -2.4;
    coldDoorSlideGroup.position.x = THREE.MathUtils.damp(
      coldDoorSlideGroup.position.x,
      targetDoorX,
      6.5,
      delta,
    );

    // Reefer refrigeration status beacon pulses emerald when on-target, amber on thermal alert
    const tempAlert = state.chamberTempC < 9.5 || state.chamberTempC > 16;
    const beaconPulse = 0.65 + 0.35 * Math.sin(elapsed * (tempAlert ? 6.0 : 2.6));
    reeferBeaconMat.color.setHex(tempAlert ? 0xf59e0b : 0x34d399).multiplyScalar(isDay ? 0.85 : 1.0 + beaconPulse * 0.4);
    cabLampMat.color.setHex(isDay ? 0x94a3b8 : 0xfef08a);

    if (isPlaying) {
      const spin = delta * (4.8 + state.coolingLoadKw * 5.0);
      for (const h of evapBlades) h.rotation.z += spin;
      for (const cf of condFans) cf.rotation.x += spin * 0.9;
    }

    for (let i = 0; i < coldStreams.length; i++) {
      const st = coldStreams[i];
      const t = (elapsed * (0.48 + state.coolingLoadKw * 0.25) + st.phase) % 1;
      st.mesh.position.z = -2.8 + t * 5.1;
      st.mesh.scale.z = 0.65 + Math.sin(t * Math.PI) * 0.6;
    }

    for (let i = 0; i < convCrates.length; i++) {
      const c = convCrates[i];
      const ct = (elapsed * (isPlaying ? 0.14 : 0) + c.phase) % 1;
      c.mesh.position.x = -1.65 + ct * 3.3;
    }

    scrubLedMat.color.setHex(state.ethyleneScrubberOn ? 0x5eead4 : 0x475569);

    for (let i = 0; i < strips.length; i++) {
      strips[i].rotation.z = Math.sin(elapsed * 1.4 + i * 0.6) * 0.035;
    }

    // Populate massive 36-slot factory pallet racks from live harvested batches
    const totalVisible = Math.min(crateSlots.length, Math.max(6, state.batches.length * 6));
    for (let i = 0; i < crateSlots.length; i++) {
      const slot = crateSlots[i];
      const active = state.batches.length > 0 && i < totalVisible;
      slot.group.visible = active;
      if (active) {
        const batch = state.batches[i % state.batches.length];
        const col =
          batch.ripeness === 'Mature Green'
            ? 0x4d7c0f
            : batch.ripeness === 'Breaker'
              ? 0xca8a04
              : batch.ripeness === 'Turning'
                ? 0xea580c
                : batch.ripeness === 'Pink'
                  ? 0xe11d48
                  : 0xdc2626;
        slot.tomMat.color.setHex(col);
      }
    }
  };

  return { group, update };
}
