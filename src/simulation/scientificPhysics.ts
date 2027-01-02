import { FarmModelId, SoilHydraulicProfile, SoilTypeId } from '../types/classroom';

// Universal SI physical constants
export const PHYSICAL_CONSTANTS = {
  STEFAN_BOLTZMANN: 5.670374419e-8, // W m-2 K-4
  GAS_CONSTANT_R: 8.314462618, // J mol-1 K-1
  AIR_CP_J_KG_K: 1005.0, // J kg-1 K-1
  AIR_CP_MOLAR: 29.19, // J mol-1 K-1
  WATER_DENSITY: 998.2, // kg m-3 at 20°C
  WATER_KINEMATIC_VISC: 1.004e-6, // m2 s-1 at 20°C
  GRAVITY: 9.80665, // m s-2
  O2_CONC_MMOL_MOL: 210.0, // Atmospheric O2 partial pressure (mmol/mol)
  MOL_WEIGHT_AIR: 0.028965, // kg/mol
} as const;

export interface PsychrometricState {
  pressureKpa: number;
  esKpa: number; // Saturation vapor pressure
  eaKpa: number; // Actual vapor pressure
  vpdKpa: number; // Vapor pressure deficit
  deltaKpaPerC: number; // Slope of saturation vapor pressure curve (Δ)
  gammaKpaPerC: number; // Psychrometric constant (γ)
  dewPointC: number;
  wetBulbC: number; // Stull (2011) wet-bulb temperature
  humidityRatioGKg: number; // Mixing ratio W (g H2O / kg dry air)
  enthalpyKjKg: number; // Specific enthalpy h (kJ / kg dry air)
  airDensityKgM3: number; // Moist air density ρ_a (kg / m³)
  latentHeatMjKg: number; // Latent heat of vaporization λ(T) (MJ / kg)
}

export interface PenmanMonteithResult {
  et0MmHr: number;
  etcMmHr: number;
  rnMjSqMHr: number;
  rnWm2: number;
  rnsWm2: number;
  rnlWm2: number;
  soilHeatFluxWm2: number;
  etRadiationMmHr: number;
  etAeroMmHr: number;
  deltaKpaPerC: number;
  gammaKpaPerC: number;
}

export interface FvcbPhotosynthesisResult {
  canopyAnUmol: number; // Canopy net CO2 assimilation (µmol m-2 s-1)
  leafAnUmol: number; // Sunlit leaf net assimilation (µmol m-2 s-1)
  wcUmol: number; // Rubisco-limited rate
  wjUmol: number; // RuBP-regeneration-limited rate
  wpUmol: number; // Triose-phosphate-utilization limited rate
  rdUmol: number; // Mitochondrial dark respiration
  ciPpm: number; // Intercellular CO2 concentration (µmol/mol)
  gsMol: number; // Medlyn (2011) stomatal conductance (mol m-2 s-1)
  vcmaxUmol: number; // Temperature-scaled Vcmax
  jmaxUmol: number; // Temperature-scaled Jmax
  gammaStarPpm: number; // CO2 compensation point Γ*
  limitingProcess: 'Rubisco (Wc)' | 'Light / RuBP (Wj)' | 'TPU (Wp)' | 'Dark Respiration';
}

export interface LeafEnergyBalanceResult {
  leafTempC: number;
  leafAirDeltaC: number;
  rnLeafWm2: number;
  sensibleHeatWm2: number;
  latentHeatWm2: number;
  gbMol: number; // Leaf boundary layer conductance (mol m-2 s-1)
}

export interface PipeHydraulicsResult {
  velocityMs: number;
  reynoldsNumber: number;
  flowRegime: 'Laminar' | 'Transitional' | 'Turbulent';
  frictionFactor: number;
  inletBar: number;
  headLossBar: number;
  endCapBar: number;
  emissionUniformityPct: number;
}

export interface GreenhouseEnergyBudget {
  solarGainWm2: number;
  conductionWm2: number; // Positive = loss to exterior
  ventilationWm2: number; // Positive = heat removed by vent/fans
  evapCoolingWm2: number; // Positive = latent cooling from fogger + canopy ET
  thermalRadWm2: number; // Net longwave radiation to sky
  netBalanceWm2: number;
  uValueWm2K: number;
}

export interface SoilThermalProfile {
  surface5cmC: number; // O / Ap horizon (~5 cm)
  loam25cmC: number; // B1 root zone (~25 cm)
  subsoil48cmC: number; // B2 subsoil (~48 cm)
  bedrock65cmC: number; // C / R parent layer (~65 cm)
  dampingDepthCm: number; // e-folding thermal damping depth d = sqrt(2*Dh/w)
  diffusivityMm2S: number; // Effective soil thermal diffusivity (mm²/s)
  phaseLagLoamHr: number; // Diurnal thermal wave lag at 25 cm (hours)
}

export interface HorizonPhaseBreakdown {
  mineralPct: number;
  organicPct: number;
  waterPct: number;
  airPct: number;
  porosityPct: number;
  hypoxiaRisk: boolean; // True when air-filled porosity < 10%
}

export interface SoilPhaseProfile {
  topsoil: HorizonPhaseBreakdown;
  loam: HorizonPhaseBreakdown;
  subsoil: HorizonPhaseBreakdown;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Full ASHRAE / FAO-56 Psychrometric Thermodynamic State.
 */
export function computePsychrometrics(
  tempC: number,
  rhPct: number,
  pressureKpa = 101.325,
): PsychrometricState {
  const T = clamp(tempC, -15, 58);
  const rh = clamp(rhPct, 5, 100);
  const P = clamp(pressureKpa, 60, 108);

  // Tetens-Magnus saturation vapor pressure (kPa)
  const esKpa = 0.6108 * Math.exp((17.27 * T) / (T + 237.3));
  const eaKpa = (esKpa * rh) / 100;
  const vpdKpa = Math.max(0.02, esKpa - eaKpa);

  // Slope of saturation vapor pressure curve Δ (kPa / °C)
  const deltaKpaPerC = (4098 * esKpa) / Math.pow(T + 237.3, 2);
  // Psychrometric constant γ (kPa / °C)
  const gammaKpaPerC = 0.000665 * P;

  // Dew point (°C)
  const safeEa = Math.max(0.12, eaKpa);
  const lnEa = Math.log(safeEa / 0.6108);
  const dewPointC = (237.3 * lnEa) / (17.27 - lnEa);

  // Stull (2011) empirical wet-bulb formula (valid 5-99% RH, -20..50°C, accuracy ±0.3°C)
  const wetBulbC =
    T * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(T + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035;

  // Mixing ratio W (kg H2O / kg dry air) and g/kg
  const wKgKg = (0.62198 * eaKpa) / Math.max(1, P - eaKpa);
  const humidityRatioGKg = wKgKg * 1000;

  // Specific enthalpy h (kJ / kg dry air)
  const enthalpyKjKg = 1.006 * T + wKgKg * (2501 + 1.86 * T);

  // Moist air density ρ_a (kg / m³) via ideal gas law with virtual temperature
  const tK = T + 273.15;
  const airDensityKgM3 = (P * 1000) / (287.058 * tK * (1 + 0.608 * wKgKg));

  // Latent heat of vaporization λ(T) (MJ / kg)
  const latentHeatMjKg = 2.501 - 0.002361 * T;

  return {
    pressureKpa: Number(P.toFixed(2)),
    esKpa: Number(esKpa.toFixed(3)),
    eaKpa: Number(eaKpa.toFixed(3)),
    vpdKpa: Number(vpdKpa.toFixed(2)),
    deltaKpaPerC: Number(deltaKpaPerC.toFixed(4)),
    gammaKpaPerC: Number(gammaKpaPerC.toFixed(4)),
    dewPointC: Number(dewPointC.toFixed(1)),
    wetBulbC: Number(clamp(wetBulbC, -15, T).toFixed(1)),
    humidityRatioGKg: Number(humidityRatioGKg.toFixed(2)),
    enthalpyKjKg: Number(enthalpyKjKg.toFixed(1)),
    airDensityKgM3: Number(airDensityKgM3.toFixed(3)),
    latentHeatMjKg: Number(latentHeatMjKg.toFixed(3)),
  };
}

/**
 * Full FAO-56 Hourly Penman-Monteith Evapotranspiration (Allen et al., 1998, Eq. 53).
 */
export function computeFao56PenmanMonteith(params: {
  tempC: number;
  rhPct: number;
  solarInsideWm2: number;
  windInsideMs: number;
  cloudCoverPct: number;
  pressureKpa: number;
  activeKc: number;
  feddesKs?: number;
  albedo?: number;
}): PenmanMonteithResult {
  const {
    tempC,
    rhPct,
    solarInsideWm2,
    windInsideMs,
    cloudCoverPct,
    pressureKpa,
    activeKc,
    feddesKs = 1.0,
    albedo = 0.23,
  } = params;

  const psych = computePsychrometrics(tempC, rhPct, pressureKpa);
  const u2 = clamp(windInsideMs, 0.25, 8.5);

  // Net shortwave radiation R_ns = (1 - α) * R_s
  const rnsWm2 = (1 - albedo) * Math.max(0, solarInsideWm2);

  // FAO-56 Net outgoing longwave radiation R_nl using Stefan-Boltzmann law
  const tK = tempC + 273.16;
  const clearFrac = clamp(1 - (cloudCoverPct / 100) * 0.72, 0.22, 1.0);
  const fCloud = 1.35 * clearFrac - 0.35;
  const emissivity = 0.34 - 0.14 * Math.sqrt(Math.max(0.1, psych.eaKpa));
  const rnlWm2 = Math.max(
    0,
    PHYSICAL_CONSTANTS.STEFAN_BOLTZMANN * Math.pow(tK, 4) * emissivity * Math.max(0.15, fCloud),
  );

  // Net radiation R_n (W/m² -> MJ m-2 hr-1; 1 W/m² = 0.0036 MJ m-2 hr-1)
  const rnWm2 = rnsWm2 - rnlWm2;
  const rnMjSqMHr = rnWm2 * 0.0036;

  // Hourly soil heat flux G (FAO-56: 0.1 * R_n daytime, 0.5 * R_n nighttime)
  const gFactor = solarInsideWm2 > 15 ? 0.1 : 0.5;
  const soilHeatFluxWm2 = rnWm2 * gFactor;
  const gMjSqMHr = soilHeatFluxWm2 * 0.0036;

  const denom = psych.deltaKpaPerC + psych.gammaKpaPerC * (1 + 0.34 * u2);
  const etRadiationMmHr = Math.max(
    0,
    (0.408 * psych.deltaKpaPerC * (rnMjSqMHr - gMjSqMHr)) / Math.max(1e-5, denom),
  );
  const etAeroMmHr = Math.max(
    0,
    (psych.gammaKpaPerC * (37 / (tempC + 273)) * u2 * psych.vpdKpa) / Math.max(1e-5, denom),
  );

  const et0MmHr = clamp(etRadiationMmHr + etAeroMmHr, 0.01, 1.65);
  const etcMmHr = clamp(et0MmHr * activeKc * clamp(feddesKs, 0.15, 1.0), 0.01, 1.85);

  return {
    et0MmHr: Number(et0MmHr.toFixed(3)),
    etcMmHr: Number(etcMmHr.toFixed(2)),
    rnMjSqMHr: Number(rnMjSqMHr.toFixed(3)),
    rnWm2: Math.round(rnWm2),
    rnsWm2: Math.round(rnsWm2),
    rnlWm2: Math.round(rnlWm2),
    soilHeatFluxWm2: Math.round(soilHeatFluxWm2),
    etRadiationMmHr: Number(etRadiationMmHr.toFixed(3)),
    etAeroMmHr: Number(etAeroMmHr.toFixed(3)),
    deltaKpaPerC: psych.deltaKpaPerC,
    gammaKpaPerC: psych.gammaKpaPerC,
  };
}

/**
 * Bernacchi et al. (2001) Arrhenius temperature response relative to 25°C.
 */
function arrhenius(val25: number, eaJmol: number, tempC: number): number {
  const tK = tempC + 273.15;
  return val25 * Math.exp((eaJmol * (tK - 298.15)) / (298.15 * PHYSICAL_CONSTANTS.GAS_CONSTANT_R * tK));
}

/**
 * Peaked Arrhenius (Medlyn et al., 2002) for enzyme deactivation at high leaf temperatures.
 */
function peakedArrhenius(
  val25: number,
  eaJmol: number,
  hdJmol: number,
  dsJmolK: number,
  tempC: number,
): number {
  const tK = tempC + 273.15;
  const R = PHYSICAL_CONSTANTS.GAS_CONSTANT_R;
  const base = arrhenius(val25, eaJmol, tempC);
  const num = 1 + Math.exp((298.15 * dsJmolK - hdJmol) / (298.15 * R));
  const den = 1 + Math.exp((tK * dsJmolK - hdJmol) / (tK * R));
  return base * (num / den);
}

/**
 * Farquhar–von Caemmerer–Berry (1980) C3 Biochemical Photosynthesis
 * coupled iteratively with Medlyn (2011) Optimal Stomatal Conductance.
 */
export function computeFvcbPhotosynthesis(params: {
  modelId: FarmModelId;
  parUmol: number;
  co2Ppm: number;
  leafTempC: number;
  vpdKpa: number;
  lai: number;
  waterStressFactor: number; // 0..1 combined Feddes + salinity factor
}): FvcbPhotosynthesisResult {
  const { modelId, parUmol, co2Ppm, leafTempC, vpdKpa, lai, waterStressFactor } = params;
  const stress = clamp(waterStressFactor, 0.15, 1.0);
  const ca = clamp(co2Ppm, 180, 1600);
  const D = Math.max(0.18, vpdKpa);
  const T = clamp(leafTempC, 4, 46);

  // Crop-calibrated 25°C biochemical capacities (Tomato/Pepper vs Cool-Adapted Strawberry vs Hydroponic Lettuce)
  const isStrawberry = modelId === 'strawberry-cocopeat';
  const vcmax25 = modelId === 'hydroponic-nft' ? 68 : isStrawberry ? 84 : 96; // µmol m-2 s-1
  const jmax25 = modelId === 'hydroponic-nft' ? 128 : isStrawberry ? 158 : 178; // µmol m-2 s-1
  const rd25 = modelId === 'hydroponic-nft' ? 1.1 : isStrawberry ? 1.25 : 1.45;
  const g1Medlyn = modelId === 'hydroponic-nft' ? 5.2 : isStrawberry ? 4.8 : 4.4; // kPa^0.5
  const g0 = 0.025; // residual cuticular/minimal conductance (mol m-2 s-1)

  // Bernacchi (2001) kinetic parameters at leaf temperature T
  const kc = arrhenius(404.9, 79430, T); // µmol/mol
  const ko = arrhenius(278.4, 36380, T); // mmol/mol
  const gammaStar = arrhenius(42.75, 37830, T); // µmol/mol
  // Strawberry exhibits a cooler enzymatic thermal optimum (~22°C vs 26°C for tomato)
  const dsOpt = isStrawberry ? 647 : 641;
  const vcmax = peakedArrhenius(vcmax25, 65330, 200000, dsOpt, T) * (0.35 + 0.65 * stress);
  const jmax = peakedArrhenius(jmax25, 43540, 200000, isStrawberry ? 646 : 640, T) * (0.4 + 0.6 * stress);
  const rd = arrhenius(rd25, 46390, T);
  const tpu = 0.118 * vcmax;

  const km = kc * (1 + PHYSICAL_CONSTANTS.O2_CONC_MMOL_MOL / ko);

  // Non-rectangular hyperbola for electron transport rate J(I)
  const alphaEff = 0.24; // Effective quantum yield of electron transport (0.85 absorptance * 0.5 * 0.56)
  const theta = 0.7;
  const iAbs = Math.max(0, parUmol) * alphaEff;
  const disc = Math.max(0, Math.pow(iAbs + jmax, 2) - 4 * theta * iAbs * jmax);
  const jRate = (iAbs + jmax - Math.sqrt(disc)) / (2 * theta);

  if (parUmol < 10) {
    const canopyRd = Number((-rd * (0.45 + 0.35 * Math.min(3.5, lai))).toFixed(1));
    return {
      canopyAnUmol: canopyRd,
      leafAnUmol: Number((-rd).toFixed(1)),
      wcUmol: 0,
      wjUmol: 0,
      wpUmol: Number((3 * tpu).toFixed(1)),
      rdUmol: Number(rd.toFixed(2)),
      ciPpm: Math.round(ca),
      gsMol: Number(g0.toFixed(3)),
      vcmaxUmol: Number(vcmax.toFixed(1)),
      jmaxUmol: Number(jmax.toFixed(1)),
      gammaStarPpm: Number(gammaStar.toFixed(1)),
      limitingProcess: 'Dark Respiration',
    };
  }

  // Coupled FvCB–Medlyn fixed-point iteration for (Ci, An, gs)
  let ci = ca * 0.72;
  let gs = 0.25;
  let wc = 0;
  let wj = 0;
  let wp = 3 * tpu;
  let leafAn = 0;

  for (let iter = 0; iter < 5; iter++) {
    wc = (vcmax * Math.max(0, ci - gammaStar)) / (ci + km);
    wj = (jRate * Math.max(0, ci - gammaStar)) / Math.max(1, 4 * ci + 8 * gammaStar);
    wp = 3 * tpu;
    const grossA = Math.min(wc, wj, wp);
    leafAn = grossA - rd;

    // Medlyn et al. (2011) unified stomatal optimization model
    const gsNext = clamp(
      g0 + 1.6 * (1 + (g1Medlyn * stress) / Math.sqrt(D)) * (Math.max(0, leafAn) / ca),
      g0,
      0.72,
    );
    gs = gs * 0.4 + gsNext * 0.6;
    const ciNext = clamp(ca - (1.6 * leafAn) / Math.max(0.025, gs), gammaStar + 4, ca * 0.96);
    ci = ci * 0.45 + ciNext * 0.55;
  }

  let limitingProcess: FvcbPhotosynthesisResult['limitingProcess'] = 'Light / RuBP (Wj)';
  if (wc <= wj && wc <= wp) limitingProcess = 'Rubisco (Wc)';
  else if (wp < wc && wp < wj) limitingProcess = 'TPU (Wp)';

  // Canopy integration via Beer-Lambert sunlit + shaded interception (k = 0.65)
  const kExt = 0.65;
  const fSunlit = (1 - Math.exp(-kExt * Math.max(0.25, lai))) / kExt;
  const canopyScale = clamp(fSunlit * 0.88 + 0.14 * Math.min(3.8, lai) * 0.28, 0.22, 1.48);
  const canopyAn = Math.max(-2.2, leafAn * canopyScale);

  return {
    canopyAnUmol: Number(canopyAn.toFixed(1)),
    leafAnUmol: Number(leafAn.toFixed(1)),
    wcUmol: Number(wc.toFixed(1)),
    wjUmol: Number(wj.toFixed(1)),
    wpUmol: Number(wp.toFixed(1)),
    rdUmol: Number(rd.toFixed(2)),
    ciPpm: Math.round(ci),
    gsMol: Number(gs.toFixed(3)),
    vcmaxUmol: Number(vcmax.toFixed(1)),
    jmaxUmol: Number(jmax.toFixed(1)),
    gammaStarPpm: Number(gammaStar.toFixed(1)),
    limitingProcess,
  };
}

/**
 * Monteith & Unsworth Steady-State Leaf Energy Balance:
 * R_n,leaf = H + λE  -> solves leaf-to-air temperature offset ΔT_leaf.
 */
export function computeLeafEnergyBalance(params: {
  airTempC: number;
  rhPct: number;
  pressureKpa: number;
  parUmol: number;
  gsMol: number;
  airVelocityMs: number;
  leafWidthM?: number;
}): LeafEnergyBalanceResult {
  const {
    airTempC,
    rhPct,
    pressureKpa,
    parUmol,
    gsMol,
    airVelocityMs,
    leafWidthM = 0.055,
  } = params;

  const psych = computePsychrometrics(airTempC, rhPct, pressureKpa);
  const u = clamp(airVelocityMs, 0.12, 5.0);

  // Forced-convection boundary layer conductance for heat & vapor (Campbell & Norman, Eq. 7.33)
  const gbHeatMol = 0.135 * Math.sqrt(u / leafWidthM);
  const gbVaporMol = 1.08 * gbHeatMol;
  const gTotalVapor = (gsMol * gbVaporMol) / Math.max(1e-4, gsMol + gbVaporMol);

  // Absorbed net radiation on sunlit leaf (PAR W/m² ≈ parUmol / 4.57; SW ≈ 2*PAR; absorptance 0.52)
  const swWm2 = (parUmol / 4.57) * 1.92;
  const rnLeafWm2 = swWm2 * 0.52 - 18; // Net shortwave absorbed minus net thermal radiation

  // Molar latent heat λ_mol (J/mol) = λ(MJ/kg) * 18.015e3
  const lambdaMol = psych.latentHeatMjKg * 18015;
  const sSlope = psych.deltaKpaPerC / psych.pressureKpa; // dimensionless slope de_s/dT / P
  const gammaStarEff = (PHYSICAL_CONSTANTS.AIR_CP_MOLAR / lambdaMol) * (gbHeatMol / Math.max(1e-4, gTotalVapor));

  // Penman-Monteith linearized leaf temperature departure ΔT = T_leaf - T_air
  const radTerm = (rnLeafWm2 / Math.max(1e-3, PHYSICAL_CONSTANTS.AIR_CP_MOLAR * (2 * gbHeatMol))) * (gammaStarEff / (sSlope + gammaStarEff));
  const vpdTerm = (psych.vpdKpa / psych.pressureKpa) / (sSlope + gammaStarEff);
  const leafAirDeltaC = clamp(radTerm - vpdTerm, -4.8, 5.5);
  const leafTempC = airTempC + leafAirDeltaC;

  const sensibleHeatWm2 = PHYSICAL_CONSTANTS.AIR_CP_MOLAR * (2 * gbHeatMol) * leafAirDeltaC;
  const latentHeatWm2 = Math.max(0, rnLeafWm2 - sensibleHeatWm2);

  return {
    leafTempC: Number(leafTempC.toFixed(1)),
    leafAirDeltaC: Number(leafAirDeltaC.toFixed(1)),
    rnLeafWm2: Math.round(rnLeafWm2),
    sensibleHeatWm2: Math.round(sensibleHeatWm2),
    latentHeatWm2: Math.round(latentHeatWm2),
    gbMol: Number(gbHeatMol.toFixed(2)),
  };
}

/**
 * Feddes (1978) Macroscopic Root-Water Uptake Reduction Function α(h) in [0, 1].
 * Pressure head h is negative (cm H2O):
 *   h > h1 (-10 cm): anaerobic saturation stress
 *   h1 >= h >= h2 (-25 cm): rising to full uptake
 *   h2 >= h >= h3 (-450 cm): optimal uptake α = 1.0
 *   h3 > h > h4 (-8000 cm): linear drought decline to wilting
 */
export function computeFeddesRootUptakeFactor(matricPotentialKpa: number): number {
  const hCm = matricPotentialKpa / 0.0980665; // negative cm H2O
  const h1 = -8;
  const h2 = -22;
  const h3 = -420;
  const h4 = -7500;

  if (hCm >= h1) return 0.42; // Hypoxic waterlogging reduction
  if (hCm > h2) {
    return 0.42 + ((h1 - hCm) / (h1 - h2)) * 0.58;
  }
  if (hCm >= h3) return 1.0;
  if (hCm > h4) {
    return Math.max(0.05, (hCm - h4) / (h3 - h4));
  }
  return 0.05;
}

/**
 * Exact 1D Finite-Difference Richards / Darcy-Buckingham Unsaturated Flux (mm/hr).
 * q = -K_eff * ( (h_lower - h_upper)/Δz - 1 )
 * Positive q = downward percolation; Negative q = upward capillary wicking.
 */
export function computeDarcyBuckinghamFluxMmHr(
  vwcUpper: number,
  vwcLower: number,
  deltaZCm: number,
  profile: SoilHydraulicProfile,
  hUpperCm: number,
  hLowerCm: number,
  kUpperMmHr: number,
  kLowerMmHr: number,
): number {
  // Geometric mean unsaturated hydraulic conductivity (standard HYDRUS-1D formulation)
  const kEffMmHr = Math.sqrt(Math.max(1e-4, kUpperMmHr) * Math.max(1e-4, kLowerMmHr));
  // Total hydraulic head gradient: dH/dz = (h_lower - h_upper)/dz - 1 (z downward positive)
  const matricGrad = (hUpperCm - hLowerCm) / Math.max(5, deltaZCm);
  const totalGrad = 1 + matricGrad; // Gravity (+1) + matric pull (+ when upper is wetter / less negative)
  // Excess gravitational macropore bypass when upper layer exceeds Field Capacity
  const macroBypass =
    vwcUpper > profile.fcPct
      ? Math.max(0, vwcUpper - profile.fcPct) * 0.14 * (profile.kSatCmHr / 1.6)
      : 0;
  const rawFlux = kEffMmHr * totalGrad + macroBypass;
  // CFL numerical stability bound for explicit 15-min sub-step integration
  const maxDown = Math.max(2.5, profile.kSatCmHr * 8);
  const maxUp = -Math.min(1.6, profile.kSatCmHr * 2.5);
  return clamp(rawFlux, maxUp, maxDown);
}

/**
 * True Darcy-Weisbach Pipe Hydraulics + Swamee-Jain Friction Factor + Christiansen Multiple-Outlet Factor.
 * Models a 16 mm ID LDPE drip lateral (L = 4.8 m, 6 emitters per lateral).
 */
export function computePipeHydraulicsDarcyWeisbach(params: {
  emitterFlowLHr: number;
  irrigationActive: boolean;
  faultMode: 'none' | 'clogged-emitter' | 'low-pressure' | 'high-ec-spike' | 'fan-failure';
  emittersPerLateral?: number;
  lateralLengthM?: number;
  innerDiameterMm?: number;
}): PipeHydraulicsResult {
  const {
    emitterFlowLHr,
    irrigationActive,
    faultMode,
    emittersPerLateral = 6,
    lateralLengthM = 4.8,
    innerDiameterMm = 13.6, // Standard 16mm OD / 1.2mm wall LDPE drip lateral
  } = params;

  const baseInletBar = irrigationActive ? 0.95 + (emitterFlowLHr / 5.0) * 0.85 : 0.12;
  const inletBar = clamp(faultMode === 'low-pressure' ? baseInletBar * 0.44 : baseInletBar, 0.08, 2.2);

  if (!irrigationActive) {
    return {
      velocityMs: 0,
      reynoldsNumber: 0,
      flowRegime: 'Laminar',
      frictionFactor: 0,
      inletBar: Number(inletBar.toFixed(2)),
      headLossBar: 0,
      endCapBar: Number(inletBar.toFixed(2)),
      emissionUniformityPct: 98,
    };
  }

  // Biofilm clog shrinks effective internal diameter
  const effDmm = faultMode === 'clogged-emitter' ? innerDiameterMm * 0.56 : innerDiameterMm;
  const D = effDmm / 1000;
  const area = (Math.PI * D * D) / 4;
  // Total lateral discharge Q (m³/s) — scaled for 24-emitter submain manifold feeding 4 laterals
  const qM3s = (emitterFlowLHr * emittersPerLateral * 4) / 3_600_000;
  const velocityMs = qM3s / area;
  const reynoldsNumber = (velocityMs * D) / PHYSICAL_CONSTANTS.WATER_KINEMATIC_VISC;

  const flowRegime: PipeHydraulicsResult['flowRegime'] =
    reynoldsNumber < 2300 ? 'Laminar' : reynoldsNumber < 4000 ? 'Transitional' : 'Turbulent';

  // Friction factor f: Hagen-Poiseuille (64/Re) for laminar, Swamee-Jain for turbulent
  const roughnessM = faultMode === 'clogged-emitter' ? 0.00045 : 0.000007; // Smooth LDPE vs biofilm
  let frictionFactor = 0.03;
  if (reynoldsNumber < 2300) {
    frictionFactor = 64 / Math.max(80, reynoldsNumber);
  } else {
    const term = roughnessM / (3.7 * D) + 5.74 / Math.pow(reynoldsNumber, 0.9);
    frictionFactor = 0.25 / Math.pow(Math.log10(term), 2);
  }

  // Christiansen reduction factor F for N=6 equally spaced outlets (m=2)
  const N = emittersPerLateral;
  const F = 1 / 3 + 1 / (2 * N) + 1 / (6 * N * N);

  // Darcy-Weisbach head loss h_f (m H2O) + minor fitting/barb losses (K_minor = 4.2)
  const hfMeters =
    (frictionFactor * (lateralLengthM / D) * F + 4.2) *
    ((velocityMs * velocityMs) / (2 * PHYSICAL_CONSTANTS.GRAVITY));
  let headLossBar = hfMeters * 0.0980665;
  if (faultMode === 'clogged-emitter') headLossBar += 0.36;
  if (faultMode === 'low-pressure') headLossBar += 0.14;
  headLossBar = clamp(headLossBar, 0.01, Math.max(0.02, inletBar - 0.06));

  const endCapBar = Math.max(0.06, inletBar - headLossBar);

  // Keller-Karmeli Emission Uniformity EU = 100 * (1 - 1.27*CV/sqrt(e)) * (q_min / q_avg)
  // Emitter pressure-discharge exponent x = 0.5 (turbulent non-PC)
  const qMinRatio = Math.pow(endCapBar / Math.max(0.08, inletBar), 0.5);
  const cv = faultMode === 'clogged-emitter' ? 0.18 : 0.03;
  const rawEu = 100 * (1 - 1.27 * cv) * (0.35 + 0.65 * qMinRatio);
  const emissionUniformityPct = Math.round(clamp(rawEu, 38, 98));

  return {
    velocityMs: Number(velocityMs.toFixed(2)),
    reynoldsNumber: Math.round(reynoldsNumber),
    flowRegime,
    frictionFactor: Number(frictionFactor.toFixed(4)),
    inletBar: Number(inletBar.toFixed(2)),
    headLossBar: Number(headLossBar.toFixed(2)),
    endCapBar: Number(endCapBar.toFixed(2)),
    emissionUniformityPct,
  };
}

/**
 * First-Law Greenhouse Sensible & Latent Energy Balance (W/m² floor area).
 */
export function computeGreenhouseEnergyBudget(params: {
  solarWm2: number;
  insideTempC: number;
  outsideTempC: number;
  insideRhPct: number;
  outsideRhPct: number;
  pressureKpa: number;
  ventOpen: boolean;
  fansActive: boolean;
  foggerActive: boolean;
  shadeActive: boolean;
  thermalBlanketActive: boolean;
  etMmHr: number;
  cloudCoverPct: number;
  isOpenField: boolean;
}): GreenhouseEnergyBudget {
  const {
    solarWm2,
    insideTempC,
    outsideTempC,
    insideRhPct,
    pressureKpa,
    ventOpen,
    fansActive,
    foggerActive,
    shadeActive,
    thermalBlanketActive,
    etMmHr,
    cloudCoverPct,
    isOpenField,
  } = params;

  const psych = computePsychrometrics(insideTempC, insideRhPct, pressureKpa);
  const glazingTrans = isOpenField ? 1.0 : 0.84;
  const shadeTrans = shadeActive && !thermalBlanketActive ? 0.5 : 1.0;
  const solarGainWm2 = Math.round(solarWm2 * glazingTrans * shadeTrans * 0.78);

  // Overall cladding heat-transfer coefficient U (W m-2 K-1): 5.4 UV-PE, 3.1 with Aluminet night screen
  const uValueWm2K = isOpenField ? 0 : thermalBlanketActive ? 3.1 : 5.4;
  const claddingToFloorRatio = 1.48;
  const conductionWm2 = Math.round(uValueWm2K * claddingToFloorRatio * (insideTempC - outsideTempC));

  // Sensible ventilation exchange Q_vent = ρ * c_p * ACH * H / 3600 * ΔT
  const ach = isOpenField ? 45 : fansActive ? 42 : ventOpen ? 16 : 1.4;
  const meanHeightM = 3.6;
  const ventCoeff = (psych.airDensityKgM3 * PHYSICAL_CONSTANTS.AIR_CP_J_KG_K * ach * meanHeightM) / 3600;
  const ventilationWm2 = Math.round(ventCoeff * (insideTempC - outsideTempC));

  // Latent cooling from crop transpiration (1 mm/hr = λ * 10^6 / 3600 W/m² ≈ 680 W/m²) + high-pressure fogger
  const cropLatentWm2 = (etMmHr * psych.latentHeatMjKg * 1e6) / 3600;
  const fogLatentWm2 = !isOpenField && foggerActive ? 145 : 0;
  const evapCoolingWm2 = Math.round(cropLatentWm2 + fogLatentWm2);

  // Net longwave thermal sky loss
  const tInK = insideTempC + 273.15;
  const skyDropC = 14 * (1 - (cloudCoverPct / 100) * 0.75);
  const tSkyK = outsideTempC - skyDropC + 273.15;
  const radTrans = isOpenField ? 0.85 : thermalBlanketActive ? 0.14 : 0.32;
  const thermalRadWm2 = Math.round(
    PHYSICAL_CONSTANTS.STEFAN_BOLTZMANN * radTrans * (Math.pow(tInK, 4) - Math.pow(tSkyK, 4)),
  );

  const netBalanceWm2 = solarGainWm2 - conductionWm2 - ventilationWm2 - evapCoolingWm2 - thermalRadWm2;

  return {
    solarGainWm2,
    conductionWm2,
    ventilationWm2,
    evapCoolingWm2,
    thermalRadWm2,
    netBalanceWm2,
    uValueWm2K,
  };
}

/**
 * 1D Diurnal Soil Heat Conduction (Fourier Thermal Wave Diffusion) + Volumetric 3-Phase Pore-Space Model.
 * Solves T(z, t) = T_mean + A_0 * exp(-z/d) * cos(w*(t - t_peak) - z/d)
 * where damping depth d = sqrt(2 * D_h / w) depends on texture & moisture-dependent thermal diffusivity D_h.
 */
export function computeSoilThermalAndPhaseProfile(params: {
  soilType: SoilTypeId;
  airTempC: number;
  outsideTempC: number;
  solarHour: number;
  solarWm2: number;
  topsoilVwc: number;
  loamVwc: number;
  subsoilVwc: number;
  profile: SoilHydraulicProfile;
}): { thermal: SoilThermalProfile; phases: SoilPhaseProfile } {
  const {
    soilType,
    airTempC,
    outsideTempC,
    solarHour,
    solarWm2,
    topsoilVwc,
    loamVwc,
    subsoilVwc,
    profile,
  } = params;

  // Moisture-dependent thermal diffusivity D_h (m²/s):
  // Quartz-rich Sandy Loam conducts fastest (~0.68 mm²/s moist), Clay Loam slowest (~0.38 mm²/s)
  const avgWetFrac = clamp(
    (loamVwc - profile.pwpPct) / Math.max(1, profile.satPct - profile.pwpPct),
    0,
    1,
  );
  const baseDiffMm2S =
    soilType === 'sandy-loam' ? 0.44 : soilType === 'clay-loam' ? 0.28 : 0.35;
  // Wetting fills air pores with water, raising diffusivity to a peak near ~65% saturation
  const wetGain = Math.sin(clamp(avgWetFrac * 1.15, 0, 1) * Math.PI * 0.72) * 0.26;
  const diffusivityMm2S = clamp(baseDiffMm2S + wetGain, 0.22, 0.78);
  const dhM2S = diffusivityMm2S * 1e-6;

  // Diurnal angular frequency w = 2*pi / 86400 rad/s
  const omega = (2 * Math.PI) / 86400;
  const dampingDepthM = Math.sqrt((2 * dhM2S) / omega);
  const dampingDepthCm = dampingDepthM * 100;

  // Mean deep-soil temperature and surface diurnal amplitude A_0
  const meanTempC = clamp(outsideTempC * 0.65 + airTempC * 0.35 - 1.2, 8, 34);
  const solarBoost = clamp(solarWm2 / 850, 0, 1) * 2.8;
  const ampSurfaceC = clamp(4.8 + solarBoost - avgWetFrac * 1.6, 2.6, 9.2);
  // Surface soil peaks around 14:15 solar time
  const phaseRad = ((solarHour - 14.25) / 24) * 2 * Math.PI;

  const evalTempAtCm = (zCm: number): number => {
    const ratio = zCm / Math.max(4, dampingDepthCm);
    const val = meanTempC + ampSurfaceC * Math.exp(-ratio) * Math.cos(phaseRad - ratio);
    return Number(val.toFixed(1));
  };

  const phaseLagLoamHr = Number(((25 / Math.max(4, dampingDepthCm)) * (24 / (2 * Math.PI))).toFixed(1));

  const thermal: SoilThermalProfile = {
    surface5cmC: evalTempAtCm(5),
    loam25cmC: evalTempAtCm(25),
    subsoil48cmC: evalTempAtCm(48),
    bedrock65cmC: evalTempAtCm(65),
    dampingDepthCm: Number(dampingDepthCm.toFixed(1)),
    diffusivityMm2S: Number(diffusivityMm2S.toFixed(2)),
    phaseLagLoamHr,
  };

  // 3-Phase volumetric pore-space breakdown per horizon (Mineral + Organic + Water + Air = 100%)
  const isCoirSlab = profile.satPct >= 70;
  const buildPhase = (vwc: number, organicFracPct: number, porosityBonus = 0): HorizonPhaseBreakdown => {
    const porosityPct = clamp(profile.satPct + porosityBonus, 34, isCoirSlab ? 85 : 62);
    const solidTotal = 100 - porosityPct;
    const organicPct = isCoirSlab
      ? Number((solidTotal * 0.88).toFixed(1))
      : Math.min(solidTotal * 0.35, organicFracPct);
    const mineralPct = Math.max(0, solidTotal - organicPct);
    const waterPct = clamp(vwc, 1, porosityPct);
    const airPct = Math.max(0, porosityPct - waterPct);
    return {
      mineralPct: Number(mineralPct.toFixed(1)),
      organicPct: Number(organicPct.toFixed(1)),
      waterPct: Number(waterPct.toFixed(1)),
      airPct: Number(airPct.toFixed(1)),
      porosityPct: Number(porosityPct.toFixed(1)),
      hypoxiaRisk: airPct < (isCoirSlab ? 14.0 : 10.0),
    };
  };

  const organicTop = soilType === 'silty-loam' ? 6.2 : soilType === 'clay-loam' ? 4.8 : 3.2;
  const phases: SoilPhaseProfile = {
    topsoil: buildPhase(topsoilVwc, organicTop, isCoirSlab ? 1.5 : 2.5),
    loam: buildPhase(loamVwc, organicTop * 0.55, 0),
    subsoil: buildPhase(subsoilVwc, organicTop * 0.2, isCoirSlab ? -1.5 : -3.5),
  };

  return { thermal, phases };
}

