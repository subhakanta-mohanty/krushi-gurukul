import * as THREE from 'three';
import { SeasonId } from '../types/classroom';

/**
 * Visible Fog-Immune 3D Sun / Moon Rig & Toggleable Seasonal Solar Trajectory Arc.
 *
 * Uses the exact same subtropical latitude (22.5°N) and seasonal declination math
 * as cropCultivation.ts so the live sun rides directly along the 3D East-to-West arc.
 */

export interface CelestialSunArcUpdateCtx {
  sunDir: THREE.Vector3;
  solarHour: number;
  solarElevationDeg: number;
  seasonId: SeasonId;
  isDay: boolean;
  sunDayFactor: number;
  cloudCoverFrac: number;
  elapsed: number;
}

export interface CelestialSunArcRig {
  group: THREE.Group;
  setShowArc: (show: boolean) => void;
  getShowArc: () => boolean;
  update: (ctx: CelestialSunArcUpdateCtx) => void;
}

const SUN_ORBIT_RADIUS = 46.5;
const ARC_RADIUS = 44.2;
const LAT_RAD = (22.5 * Math.PI) / 180;
const SEASON_DECLINATION: Record<SeasonId, number> = {
  spring: 0,
  summer: 21.5,
  winter: -21.5,
};

function computeSolarDirForHour(hour: number, seasonId: SeasonId, out: THREE.Vector3): { dir: THREE.Vector3; elevDeg: number } {
  const decRad = (SEASON_DECLINATION[seasonId] * Math.PI) / 180;
  const ha = ((hour - 12) * 15 * Math.PI) / 180;
  const sinE = Math.max(
    -1,
    Math.min(1, Math.sin(LAT_RAD) * Math.sin(decRad) + Math.cos(LAT_RAD) * Math.cos(decRad) * Math.cos(ha)),
  );
  const elevRad = Math.asin(sinE);
  const elevDeg = (elevRad * 180) / Math.PI;
  const sunHourNorm = ((hour - 6) / 12) * Math.PI;
  const sunAzimuthX = -Math.cos(sunHourNorm);
  const sunY = Math.max(0.06, Math.sin(elevRad));
  out.set(sunAzimuthX, sunY, 0.42).normalize();
  return { dir: out, elevDeg };
}

function createRadialGlowTexture(
  mode: 'inner' | 'corona' | 'moon',
  disposables: Array<{ dispose: () => void }>,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    ctx.clearRect(0, 0, size, size);

    if (mode === 'inner') {
      const grad = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.49);
      grad.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
      grad.addColorStop(0.28, 'rgba(255, 242, 198, 0.92)');
      grad.addColorStop(0.58, 'rgba(255, 206, 120, 0.42)');
      grad.addColorStop(1.0, 'rgba(255, 170, 75, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    } else if (mode === 'corona') {
      const grad = ctx.createRadialGradient(cx, cy, size * 0.02, cx, cy, size * 0.5);
      grad.addColorStop(0.0, 'rgba(255, 246, 210, 0.72)');
      grad.addColorStop(0.24, 'rgba(255, 218, 140, 0.36)');
      grad.addColorStop(0.55, 'rgba(255, 184, 96, 0.12)');
      grad.addColorStop(1.0, 'rgba(255, 150, 60, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Subtle optical diffraction rays
      ctx.save();
      ctx.translate(cx, cy);
      for (let r = 0; r < 6; r++) {
        ctx.rotate(Math.PI / 6);
        const rayGrad = ctx.createLinearGradient(-size * 0.44, 0, size * 0.44, 0);
        rayGrad.addColorStop(0.0, 'rgba(255, 230, 170, 0.0)');
        rayGrad.addColorStop(0.42, 'rgba(255, 242, 205, 0.11)');
        rayGrad.addColorStop(0.5, 'rgba(255, 250, 228, 0.22)');
        rayGrad.addColorStop(0.58, 'rgba(255, 242, 205, 0.11)');
        rayGrad.addColorStop(1.0, 'rgba(255, 230, 170, 0.0)');
        ctx.fillStyle = rayGrad;
        ctx.fillRect(-size * 0.44, -2.5, size * 0.88, 5);
      }
      ctx.restore();
    } else {
      const grad = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.48);
      grad.addColorStop(0.0, 'rgba(235, 245, 255, 0.92)');
      grad.addColorStop(0.35, 'rgba(186, 220, 255, 0.42)');
      grad.addColorStop(0.7, 'rgba(147, 197, 253, 0.12)');
      grad.addColorStop(1.0, 'rgba(147, 197, 253, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(tex);
  return tex;
}

function createSkyMarkerSprite(
  label: string,
  anisotropy: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 72);
    ctx.fillStyle = 'rgba(11, 20, 18, 0.72)';
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 52, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 26px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 37);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  disposables.push(tex, mat);
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.6, 1.58, 1);
  return sprite;
}

const _tmpDir = new THREE.Vector3();
const _origin = new THREE.Vector3(0, 0, 0);

export function buildCelestialSunArc3D(params: {
  anisotropy: number;
  disposables: Array<{ dispose: () => void }>;
}): CelestialSunArcRig {
  const { anisotropy, disposables } = params;
  const group = new THREE.Group();

  // -------------------------------------------------------------------------
  // 1. Layered Fog-Immune 3D Sun Core + Inner Photosphere + Outer Corona
  // -------------------------------------------------------------------------
  const coreGeo = new THREE.SphereGeometry(1.75, 28, 20);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8dc,
    fog: false,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.renderOrder = 2;
  group.add(coreMesh);

  const innerTex = createRadialGlowTexture('inner', disposables);
  const coronaTex = createRadialGlowTexture('corona', disposables);
  const moonTex = createRadialGlowTexture('moon', disposables);

  const innerGlowMat = new THREE.SpriteMaterial({
    map: innerTex,
    color: 0xffe4a0,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const innerGlowSprite = new THREE.Sprite(innerGlowMat);
  innerGlowSprite.scale.set(8.2, 8.2, 1);
  innerGlowSprite.renderOrder = 3;
  group.add(innerGlowSprite);

  const coronaMat = new THREE.SpriteMaterial({
    map: coronaTex,
    color: 0xffd07a,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const coronaSprite = new THREE.Sprite(coronaMat);
  coronaSprite.scale.set(20.5, 20.5, 1);
  coronaSprite.renderOrder = 3;
  group.add(coronaSprite);

  const moonHaloMat = new THREE.SpriteMaterial({
    map: moonTex,
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const moonHaloSprite = new THREE.Sprite(moonHaloMat);
  moonHaloSprite.scale.set(5.8, 5.8, 1);
  moonHaloSprite.visible = false;
  moonHaloSprite.renderOrder = 3;
  group.add(moonHaloSprite);

  disposables.push(coreGeo, coreMat, innerGlowMat, coronaMat, moonHaloMat);

  // -------------------------------------------------------------------------
  // 2. Toggleable 3D Seasonal Solar Trajectory Arc (East -> Noon -> West)
  // -------------------------------------------------------------------------
  const solarArcGroup = new THREE.Group();
  solarArcGroup.visible = false;
  group.add(solarArcGroup);

  const arcMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    fog: false,
  });
  const tickMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    fog: false,
  });
  const tickGeo = new THREE.SphereGeometry(0.32, 12, 10);
  const majorTickGeo = new THREE.SphereGeometry(0.48, 14, 10);
  disposables.push(arcMat, tickMat, tickGeo, majorTickGeo);

  const seasonArcGroups: Record<SeasonId, THREE.Group> = {
    spring: new THREE.Group(),
    summer: new THREE.Group(),
    winter: new THREE.Group(),
  };

  const seasons: SeasonId[] = ['spring', 'summer', 'winter'];
  const sampleHours = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

  for (const season of seasons) {
    const sg = seasonArcGroups[season];
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const hr = 6.0 + (i / 48) * 12.0;
      const { dir } = computeSolarDirForHour(hr, season, _tmpDir);
      pts.push(dir.clone().multiplyScalar(ARC_RADIUS));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.11, 8, false);
    disposables.push(tubeGeo);
    const tubeMesh = new THREE.Mesh(tubeGeo, arcMat);
    tubeMesh.renderOrder = 1;
    sg.add(tubeMesh);

    // Subtle hourly ticks + major sunrise / noon / sunset labels
    for (const hr of sampleHours) {
      const { dir, elevDeg } = computeSolarDirForHour(hr, season, _tmpDir);
      const isMajor = hr === 6 || hr === 12 || hr === 18;
      const pip = new THREE.Mesh(isMajor ? majorTickGeo : tickGeo, tickMat);
      pip.position.copy(dir).multiplyScalar(ARC_RADIUS);
      sg.add(pip);

      if (isMajor) {
        const label =
          hr === 6
            ? '06:00 EAST'
            : hr === 18
              ? '18:00 WEST'
              : `12:00 · ${Math.round(Math.max(10, elevDeg))}°`;
        const sprite = createSkyMarkerSprite(label, anisotropy, disposables);
        sprite.position.copy(dir).multiplyScalar(ARC_RADIUS - 1.5);
        sprite.position.y += hr === 12 ? 2.4 : 2.1;
        sg.add(sprite);
      }
    }

    sg.visible = season === 'summer';
    solarArcGroup.add(sg);
  }

  // Live solar marker ring tracking active sun position along the arc
  const liveRingGeo = new THREE.TorusGeometry(2.45, 0.12, 12, 32);
  const liveRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    fog: false,
  });
  const liveRingMesh = new THREE.Mesh(liveRingGeo, liveRingMat);
  liveRingMesh.renderOrder = 4;
  solarArcGroup.add(liveRingMesh);
  disposables.push(liveRingGeo, liveRingMat);

  let showArc = false;
  let activeSeason: SeasonId = 'summer';

  const setShowArc = (show: boolean) => {
    showArc = show;
    solarArcGroup.visible = show;
  };

  const getShowArc = () => showArc;

  const update = (ctx: CelestialSunArcUpdateCtx) => {
    const { sunDir, seasonId, isDay, sunDayFactor, cloudCoverFrac, elapsed } = ctx;

    // Position layered celestial orb just inside sky dome
    coreMesh.position.copy(sunDir).multiplyScalar(SUN_ORBIT_RADIUS);
    innerGlowSprite.position.copy(coreMesh.position);
    coronaSprite.position.copy(coreMesh.position);
    moonHaloSprite.position.copy(coreMesh.position);

    if (isDay) {
      const goldenFactor = Math.pow(1 - sunDayFactor, 1.8);
      const cloudAtten = 1.0 - THREE.MathUtils.smoothstep(cloudCoverFrac, 0.45, 0.96) * 0.65;

      coreMesh.scale.setScalar(1.0);
      coreMat.color.setRGB(
        1.0,
        0.98 - goldenFactor * 0.18,
        0.86 - goldenFactor * 0.42,
      );

      innerGlowSprite.visible = true;
      coronaSprite.visible = true;
      moonHaloSprite.visible = false;

      innerGlowMat.color.setRGB(1.0, 0.9 - goldenFactor * 0.28, 0.68 - goldenFactor * 0.45);
      innerGlowMat.opacity = (0.86 + sunDayFactor * 0.12) * (0.45 + 0.55 * cloudAtten);
      const pulse = 1.0 + Math.sin(elapsed * 1.4) * 0.03;
      innerGlowSprite.scale.setScalar((8.0 + goldenFactor * 1.8) * pulse);

      coronaMat.color.setRGB(1.0, 0.84 - goldenFactor * 0.34, 0.5 - goldenFactor * 0.35);
      coronaMat.opacity = (0.58 + goldenFactor * 0.2) * cloudAtten;
      coronaSprite.scale.setScalar((19.5 + goldenFactor * 4.5) * pulse);
    } else {
      coreMesh.scale.setScalar(0.62);
      coreMat.color.setHex(0xeaf2ff);
      innerGlowSprite.visible = false;
      coronaSprite.visible = false;
      moonHaloSprite.visible = true;
      moonHaloMat.opacity = 0.48 * (1 - cloudCoverFrac * 0.65);
    }

    // Update active seasonal arc & live tracking ring
    if (seasonId !== activeSeason) {
      seasonArcGroups[activeSeason].visible = false;
      seasonArcGroups[seasonId].visible = true;
      activeSeason = seasonId;
    }

    if (showArc) {
      arcMat.opacity = isDay ? 0.44 : 0.22;
      liveRingMesh.visible = isDay;
      if (isDay) {
        liveRingMesh.position.copy(sunDir).multiplyScalar(ARC_RADIUS);
        liveRingMesh.lookAt(_origin);
        const rPulse = 1.0 + Math.sin(elapsed * 2.8) * 0.06;
        liveRingMesh.scale.setScalar(rPulse);
      }
    }
  };

  return { group, setShowArc, getShowArc, update };
}
