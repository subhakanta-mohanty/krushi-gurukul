import { PhysicsSnapshot, SimulationState } from '../types/classroom';
import { computeFvcbPhotosynthesis, computePsychrometrics } from './scientificPhysics';

export type DiurnalPhotosynthesisPhase =
  | 'nocturnal-respiration'
  | 'dawn-activation'
  | 'light-synthesis'
  | 'midday-vpd-throttle'
  | 'dusk-transition';

export interface ExternalPhotosynthesisSnapshot {
  solarHour: number;
  solarElevationDeg: number;
  isDay: boolean;
  phase: DiurnalPhotosynthesisPhase;
  phaseLabel: string;
  phaseSummary: string;
  outdoorParUmol: number; // Incident outdoor PPFD (µmol photons m-2 s-1)
  absorbedParUmol: number; // Chlorophyll-absorbed PAR (~84% canopy interception)
  grossPhotoUmol: number; // Gross CO2 fixation Ag (µmol m-2 s-1)
  netCo2UptakeUmol: number; // Net CO2 exchange An = Ag - Rd (negative at night = respiration release)
  darkRespirationUmol: number; // Mitochondrial Rd(T) (µmol CO2 m-2 s-1)
  o2ReleaseMmolHr: number; // Net O2 evolution (mmol O2 m-2 hr-1; 0 at night)
  o2UptakeNightMmolHr: number; // Nocturnal O2 consumed by cellular respiration (mmol O2 m-2 hr-1)
  glucoseGTreeHr: number; // Net hexose sugar produced per mature tree (g C6H12O6 tree-1 hr-1)
  electronTransportJ: number; // Thylakoid electron transport rate J (µmol e- m-2 s-1)
  atpNadphFlux: number; // Relative ATP/NADPH energy carrier flux (0..100%)
  stomatalAperturePct: number; // Guard cell stomatal pore opening (0..100%)
  xylemWaterPullLHr: number; // Upward root-to-canopy xylem water flow (L tree-1 hr-1)
  phloemSucroseExportPct: number; // Downward canopy-to-root sucrose translocation intensity (0..100%)
  starchReservePct: number; // Diurnal chloroplast starch accumulation cycle (15..95%)
  chlorophyllActivity: number; // Normalized 0..1 intensity for 3D shader & particle glow
  respirationGlow: number; // Normalized 0..1 intensity for nocturnal respiration visualization
  ambientTempC: number;
  ambientRhPct: number;
  ambientVpdKpa: number;
  ambientCo2Ppm: number;
  limitingFactor: string;
}

export interface DiurnalCurvePoint {
  hour: number;
  parUmol: number;
  netCo2Umol: number;
  o2ReleaseMmolHr: number;
  respirationUmol: number;
  stomataPct: number;
  starchPct: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Evaluates external plant (shelterbelt trees + outdoor botanical plot) photosynthesis
 * and diurnal carbon/oxygen/vascular metabolism synchronized with the 24-hour day-night solar cycle.
 */
export function computeExternalPhotosynthesis(
  physics: PhysicsSnapshot,
  simState: SimulationState,
  overrideHour?: number,
): ExternalPhotosynthesisSnapshot {
  const clim = physics.climate;
  const solarHour = overrideHour !== undefined ? ((overrideHour % 24) + 24) % 24 : clim.solarHour;
  const cloudFrac = clamp((clim.cloudCoverPct ?? 14) / 100, 0, 1);

  // If evaluating at an override hour (for the 24h curve), reconstruct diurnal sun elevation & ambient T/RH smoothly
  let solarElevationDeg = clim.solarElevationDeg;
  let outdoorSolarWm2 = clim.solarWm2;
  let ambientTempC = clim.outsideTempC;
  let ambientRhPct = clim.outsideRhPct;

  if (overrideHour !== undefined) {
    const dayArc = Math.sin(((solarHour - 6) / 12) * Math.PI);
    const maxElev = simState.seasonId === 'summer' ? 76 : simState.seasonId === 'winter' ? 46 : 62;
    solarElevationDeg = dayArc > 0 ? dayArc * maxElev : dayArc * 28;
    const clearWm2 = solarElevationDeg > 0 ? Math.pow(Math.sin((solarElevationDeg * Math.PI) / 180), 1.12) * 960 : 0;
    const rainPenalty = (clim.rainMmHr ?? 0) > 0 ? 0.48 : 1.0;
    outdoorSolarWm2 = clearWm2 * (1 - cloudFrac * 0.65) * rainPenalty;

    // Diurnal outdoor temperature wave peaking at ~14:30
    const baseMeanT = simState.seasonId === 'summer' ? 28.5 : simState.seasonId === 'winter' ? 17.5 : 23.5;
    const tempAmp = simState.weatherId === 'hot-wind' ? 8.2 : simState.weatherId === 'rain' ? 3.4 : 6.4;
    ambientTempC = baseMeanT + Math.cos(((solarHour - 14.5) / 24) * Math.PI * 2) * tempAmp;
    ambientRhPct = clamp(
      62 - Math.cos(((solarHour - 14.5) / 24) * Math.PI * 2) * 22 + (simState.weatherId === 'rain' ? 24 : 0),
      22,
      96,
    );
  }

  const isDay = solarElevationDeg > 0.5 && outdoorSolarWm2 > 14;
  // Outdoor PAR PPFD (~2.08 µmol photons / J of global shortwave)
  const outdoorParUmol = Math.max(0, Math.round(outdoorSolarWm2 * 2.08));
  const absorbedParUmol = Math.round(outdoorParUmol * 0.84);

  const psych = computePsychrometrics(ambientTempC, ambientRhPct, clim.pressureKpa ?? 101.325);
  const ambientCo2Ppm = 422; // Current real-world atmospheric CO2 baseline (~422 ppm)

  // Soil water availability for exterior trees/plants (rain + subsoil moisture buffer)
  const soilWaterStress = clamp(
    0.55 + ((physics.subsoilVwc - 14) / 28) * 0.45 + ((clim.rainMmHr ?? 0) > 0 ? 0.15 : 0),
    0.45,
    1.0,
  );

  // Coupled Farquhar–von Caemmerer–Berry (1980) + Medlyn (2011) C3 canopy photosynthesis
  const fvcb = computeFvcbPhotosynthesis({
    modelId: 'open-furrow',
    parUmol: outdoorParUmol,
    co2Ppm: ambientCo2Ppm,
    leafTempC: ambientTempC + (isDay ? clamp(outdoorSolarWm2 / 380, 0, 2.8) : -0.8),
    vpdKpa: psych.vpdKpa,
    lai: 3.4, // Mature broad-leaf windbreak canopy LAI
    waterStressFactor: soilWaterStress,
  });

  // Q10 mitochondrial dark respiration (active 24h, dominates at night)
  const q10 = 2.0;
  const darkRespirationUmol = Number(
    clamp(1.15 * Math.pow(q10, (ambientTempC - 25) / 10), 0.42, 3.6).toFixed(2),
  );

  const grossPhotoUmol = isDay
    ? Number(Math.max(0, fvcb.leafAnUmol + fvcb.rdUmol).toFixed(2))
    : 0;
  const netCo2UptakeUmol = isDay
    ? Number((grossPhotoUmol - darkRespirationUmol).toFixed(2))
    : Number((-darkRespirationUmol).toFixed(2));

  // Thylakoid electron transport rate J (approx 4 electrons per CO2 fixed + photorespiratory demand)
  const electronTransportJ = isDay
    ? Number(clamp(grossPhotoUmol * 4.45 + (outdoorParUmol > 50 ? 8 : 0), 0, 215).toFixed(1))
    : 0;
  const atpNadphFlux = Math.round(clamp((electronTransportJ / 175) * 100, 0, 100));

  // Net O2 evolution (1 mol O2 per mol CO2 fixed => 1 µmol m-2 s-1 = 3.6 mmol m-2 hr-1)
  const o2ReleaseMmolHr =
    netCo2UptakeUmol > 0 ? Number((netCo2UptakeUmol * 3.6).toFixed(1)) : 0;
  const o2UptakeNightMmolHr =
    netCo2UptakeUmol <= 0 ? Number((Math.abs(netCo2UptakeUmol) * 3.6).toFixed(1)) : 0;

  // Glucose synthesis per mature tree (effective sunlit leaf area ~ 14 m²; 180.16 g/mol / 6 CO2)
  const treeLeafAreaM2 = 14.0;
  const glucoseGTreeHr =
    netCo2UptakeUmol > 0
      ? Number(((netCo2UptakeUmol * 1e-6 * 3600 * treeLeafAreaM2 * 180.16) / 6).toFixed(2))
      : 0;

  // Guard cell stomatal aperture (blue-light opening in day, VPD conservation throttle, closed at night)
  const vpdThrottle = clamp(1 - Math.max(0, psych.vpdKpa - 1.55) * 0.28, 0.35, 1.0);
  const stomatalAperturePct = isDay
    ? Math.round(clamp((fvcb.gsMol / 0.34) * 100 * vpdThrottle, 12, 98))
    : Math.round(clamp(5 + (ambientRhPct / 100) * 4, 4, 11));

  // Upward Xylem transpiration pull (L H2O / tree / hr)
  const xylemWaterPullLHr = isDay
    ? Number(clamp((stomatalAperturePct / 100) * psych.vpdKpa * 1.45 * soilWaterStress, 0.08, 3.8).toFixed(2))
    : Number(clamp(0.06 * psych.vpdKpa, 0.02, 0.14).toFixed(2));

  // Diurnal chloroplast starch reserve builds 06:00->18:00 and exports via phloem sucrose at night
  const starchWave =
    solarHour >= 6 && solarHour <= 18.5
      ? 22 + Math.pow((solarHour - 6) / 12.5, 0.9) * 72 * (1 - cloudFrac * 0.35)
      : 92 - (((solarHour - 18.5 + 24) % 24) / 11.5) * 70;
  const starchReservePct = Math.round(clamp(starchWave, 16, 95));

  // Phloem sucrose translocation: moderate during sunny afternoon, peaks during evening/night starch mobilization
  const phloemSucroseExportPct = isDay
    ? Math.round(clamp(22 + (starchReservePct / 100) * 34 + (netCo2UptakeUmol > 8 ? 14 : 0), 18, 72))
    : Math.round(clamp(48 + (starchReservePct / 100) * 46, 36, 94));

  const chlorophyllActivity = isDay
    ? Number(clamp(grossPhotoUmol / 20, 0.08, 1.0).toFixed(3))
    : 0;
  const respirationGlow = !isDay
    ? Number(clamp(darkRespirationUmol / 2.2, 0.35, 1.0).toFixed(3))
    : Number(clamp(0.06, 0, 0.15).toFixed(3));

  // Classify physiological phase
  let phase: DiurnalPhotosynthesisPhase = 'light-synthesis';
  let phaseLabel = 'Daylight Photosynthesis';
  let phaseSummary =
    'Chloroplasts harvest solar photons to split H₂O, release O₂, and fix CO₂ into glucose via the Calvin cycle.';

  if (!isDay || netCo2UptakeUmol <= 0) {
    phase = 'nocturnal-respiration';
    phaseLabel = 'Nocturnal Respiration & Phloem Export';
    phaseSummary =
      'Light reactions pause; stomata close while mitochondria respire stored starch and phloem exports sucrose to roots.';
  } else if (solarHour < 8.5 || (solarElevationDeg < 18 && solarHour < 12)) {
    phase = 'dawn-activation';
    phaseLabel = 'Dawn Stomatal Activation';
    phaseSummary =
      'Blue morning photons trigger guard-cell opening; net carbon fixation crosses the Light Compensation Point.';
  } else if (solarHour > 16.5 || (solarElevationDeg < 18 && solarHour >= 12)) {
    phase = 'dusk-transition';
    phaseLabel = 'Dusk Wind-Down';
    phaseSummary =
      'Declining PAR slows thylakoid electron transport as leaves shift from starch synthesis toward evening phloem loading.';
  } else if (psych.vpdKpa > 1.85) {
    phase = 'midday-vpd-throttle';
    phaseLabel = 'Midday VPD Stomatal Conservation';
    phaseSummary =
      'High afternoon VPD partially narrows guard cells to limit xylem water loss while sustaining active carbon fixation.';
  }

  return {
    solarHour,
    solarElevationDeg: Number(solarElevationDeg.toFixed(1)),
    isDay,
    phase,
    phaseLabel,
    phaseSummary,
    outdoorParUmol,
    absorbedParUmol,
    grossPhotoUmol,
    netCo2UptakeUmol,
    darkRespirationUmol,
    o2ReleaseMmolHr,
    o2UptakeNightMmolHr,
    glucoseGTreeHr,
    electronTransportJ,
    atpNadphFlux,
    stomatalAperturePct,
    xylemWaterPullLHr,
    phloemSucroseExportPct,
    starchReservePct,
    chlorophyllActivity,
    respirationGlow,
    ambientTempC: Number(ambientTempC.toFixed(1)),
    ambientRhPct: Math.round(ambientRhPct),
    ambientVpdKpa: Number(psych.vpdKpa.toFixed(2)),
    ambientCo2Ppm,
    limitingFactor: isDay ? fvcb.limitingProcess : 'Dark Phase (PAR = 0)',
  };
}

/**
 * Generates a 25-point (00:00 -> 24:00) diurnal photosynthesis & respiration curve
 * reflecting the current season, weather, and soil moisture.
 */
export function computeDiurnalPhotosynthesisCurve(
  physics: PhysicsSnapshot,
  simState: SimulationState,
): DiurnalCurvePoint[] {
  const pts: DiurnalCurvePoint[] = [];
  for (let h = 0; h <= 24; h++) {
    const snap = computeExternalPhotosynthesis(physics, simState, h);
    pts.push({
      hour: h,
      parUmol: snap.outdoorParUmol,
      netCo2Umol: snap.netCo2UptakeUmol,
      o2ReleaseMmolHr: snap.o2ReleaseMmolHr,
      respirationUmol: snap.darkRespirationUmol,
      stomataPct: snap.stomatalAperturePct,
      starchPct: snap.starchReservePct,
    });
  }
  return pts;
}
