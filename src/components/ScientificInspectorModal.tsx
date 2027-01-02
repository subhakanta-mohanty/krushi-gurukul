import { useEffect, useState } from 'react';
import { AdvancedAgronomyMetrics } from '../simulation/advancedAgronomy';
import { LiveWeatherSnapshot, REAL_WORLD_STATIONS } from '../simulation/realWorldWeather';
import { getEffectiveSubstrateProfile } from '../simulation/soilPhysics';
import { PhysicsSnapshot, SimulationState } from '../types/classroom';

type InspectorTab = 'fvcb' | 'fao56' | 'soil' | 'energy';

interface ScientificInspectorModalProps {
  open: boolean;
  onClose: () => void;
  simState: SimulationState;
  physics: PhysicsSnapshot;
  metrics: AdvancedAgronomyMetrics;
  liveWeather: LiveWeatherSnapshot | null;
}

const TABS: Array<{ id: InspectorTab; label: string }> = [
  { id: 'fvcb', label: 'FvCB & Leaf Energy' },
  { id: 'fao56', label: 'FAO-56 & Psychrometrics' },
  { id: 'soil', label: 'Richards & Hydraulics' },
  { id: 'energy', label: 'Energy Budget & Solar' },
];

export function ScientificInspectorModal({
  open,
  onClose,
  simState,
  physics,
  metrics,
  liveWeather,
}: ScientificInspectorModalProps) {
  const [tab, setTab] = useState<InspectorTab>('fvcb');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const clim = physics.climate;
  const profile = getEffectiveSubstrateProfile(simState.soilType, simState.modelId);
  const activeStation =
    REAL_WORLD_STATIONS.find((s) => s.id === simState.stationId) ?? REAL_WORLD_STATIONS[0];
  const lat = simState.useLiveWeather && liveWeather ? liveWeather.latitude : (simState.latitude ?? activeStation.latitude);
  const lon = simState.useLiveWeather && liveWeather ? liveWeather.longitude : (simState.longitude ?? activeStation.longitude);
  const elev = simState.useLiveWeather && liveWeather ? liveWeather.elevationM : (simState.elevationM ?? activeStation.elevationM);

  const handleExportJson = () => {
    const payload = {
      exportedAtIso: new Date().toISOString(),
      location: {
        stationName: clim.stationName ?? activeStation.name,
        latitudeDeg: lat,
        longitudeDeg: lon,
        elevationM: elev,
        weatherSource: clim.isLiveWeather ? 'open-meteo-wmo-live' : 'noaa-spencer-clear-sky-lab',
        liveWeatherFetchedAt: liveWeather?.fetchedAtIso ?? null,
      },
      simulation: {
        modelId: simState.modelId,
        soilType: simState.soilType,
        daysAfterTransplant: physics.daysAfterTransplant,
        cropStage: physics.cropStageLabel,
        lai: physics.lai,
        activeKc: physics.activeKc,
      },
      atmosphere: {
        solarHour: clim.solarHour,
        solarElevationDeg: clim.solarElevationDeg,
        solarAzimuthDeg: clim.solarAzimuthDeg,
        airMass: clim.airMass,
        outsideTempC: clim.outsideTempC,
        outsideRhPct: clim.outsideRhPct,
        insideTempC: clim.tempC,
        insideRhPct: clim.rhPct,
        solarWm2: clim.solarWm2,
        parUmol: clim.parUmol,
        dliMolSqM: clim.dliMolSqM,
        co2Ppm: clim.co2Ppm,
        psychrometrics: metrics.psychrometrics,
      },
      evapotranspirationFao56: metrics.penmanMonteith,
      photosynthesisFvcbMedlyn: metrics.fvcb,
      leafEnergyBalance: metrics.leafEnergy,
      soilRichardsVanGenuchten: {
        profile: {
          thetaR: profile.thetaR,
          thetaS: profile.thetaS,
          vgAlphaCmInv: profile.vgAlphaCmInv,
          vgN: profile.vgN,
          kSatCmHr: profile.kSatCmHr,
        },
        topsoilVwcPct: physics.topsoilVwc,
        rootLoamVwcPct: physics.loamVwc,
        subsoilVwcPct: physics.subsoilVwc,
        matricPotentialKpa: physics.matricKpa,
        osmoticPotentialKpa: metrics.osmoticKpa,
        totalWaterPotentialKpa: metrics.totalWaterPotentialKpa,
        feddesKs: metrics.feddesKs,
        darcyFluxTopLoamMmHr: physics.darcyFluxTopLoamMmHr ?? 0,
        darcyFluxLoamSubMmHr: physics.darcyFluxLoamSubMmHr ?? 0,
        drainageMmHr: physics.drainageMmHr,
      },
      pipeHydraulicsDarcyWeisbach: metrics.hydraulics,
      greenhouseEnergyBudgetWm2: metrics.energyBudget,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krushi-gurukul-physics-day${Math.round(physics.daysAfterTransplant)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const budget = metrics.energyBudget;
  const maxFlux = Math.max(
    120,
    Math.abs(budget.solarGainWm2),
    Math.abs(budget.conductionWm2),
    Math.abs(budget.ventilationWm2),
    Math.abs(budget.evapCoolingWm2),
    Math.abs(budget.thermalRadWm2),
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="First-principles scientific physics inspector"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-2xl overflow-hidden">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low">
          <div>
            <h2 className="font-title text-title-md text-light-on-surface">
              First-Principles Biophysical &amp; Thermodynamic Inspector
            </h2>
            <p className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
              {clim.stationName ?? activeStation.name} · {lat.toFixed(4)}°N, {lon.toFixed(4)}°E · Elev {elev} m · P {metrics.psychrometrics.pressureKpa} kPa ·{' '}
              {clim.isLiveWeather ? 'Live Open-Meteo WMO' : 'NOAA/Spencer Clear-Sky Lab'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              className="ui-btn ui-btn-surface px-3 py-1.5 text-label-sm text-light-primary whitespace-nowrap"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ui-btn ui-btn-surface px-3 py-1.5 text-label-sm text-light-on-surface whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </header>

        {/* Sub-Navigation */}
        <div className="px-4 py-2 border-b border-light-outline-variant bg-light-surface-container-lowest">
          <div role="tablist" className="ui-segment grid grid-cols-2 sm:grid-cols-4 gap-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`ui-btn py-1.5 px-2 text-label-sm whitespace-nowrap ${
                  tab === t.id ? 'ui-btn-primary' : 'ui-btn-ghost'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto agri-scroll p-4 flex flex-col gap-4">
          {tab === 'fvcb' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* FvCB Biochemical Photosynthesis */}
              <section className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                <div>
                  <h3 className="font-label text-label-md text-light-on-surface">
                    Farquhar–von Caemmerer–Berry (1980) C₃ Model
                  </h3>
                  <p className="font-mono text-[11px] text-light-primary pt-0.5">
                    A_n = min(W_c, W_j, W_p) − R_d · Limiting: {metrics.fvcb.limitingProcess}
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <dt className="text-light-on-surface-variant">Canopy Net A_n</dt>
                    <dd className="text-light-primary">{metrics.fvcb.canopyAnUmol} µmol m⁻² s⁻¹</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Sunlit Leaf A_n</dt>
                    <dd className="text-light-on-surface">{metrics.fvcb.leafAnUmol} µmol m⁻² s⁻¹</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Rubisco Rate (W_c)</dt>
                    <dd className="text-light-on-surface">{metrics.fvcb.wcUmol} µmol m⁻² s⁻¹</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Electron Rate (W_j)</dt>
                    <dd className="text-light-on-surface">{metrics.fvcb.wjUmol} µmol m⁻² s⁻¹</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">TPU Limit (W_p)</dt>
                    <dd className="text-light-on-surface">{metrics.fvcb.wpUmol} µmol m⁻² s⁻¹</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Dark Resp (R_d)</dt>
                    <dd className="text-light-on-surface">{metrics.fvcb.rdUmol} µmol m⁻² s⁻¹</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">V_cmax(T_l) · J_max(T_l)</dt>
                    <dd className="text-light-on-surface">
                      {metrics.fvcb.vcmaxUmol} · {metrics.fvcb.jmaxUmol} µmol
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Comp. Point Γ*</dt>
                    <dd className="text-light-on-surface">{metrics.fvcb.gammaStarPpm} µmol/mol</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Intercellular C_i / C_a</dt>
                    <dd className="text-sky-300">
                      {metrics.fvcb.ciPpm} / {clim.co2Ppm} ppm
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Medlyn Stomatal g_s</dt>
                    <dd className="text-light-primary">{metrics.fvcb.gsMol} mol m⁻² s⁻¹</dd>
                  </div>
                </dl>
              </section>

              {/* Monteith-Unsworth Leaf Energy Balance */}
              <section className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                <div>
                  <h3 className="font-label text-label-md text-light-on-surface">
                    Monteith &amp; Unsworth Leaf Energy Balance
                  </h3>
                  <p className="font-mono text-[11px] text-light-on-surface-variant pt-0.5">
                    R_n,leaf = H + λE = c_p · 2g_b · (T_l − T_a) + λ · g_tot · VPD / P
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <dt className="text-light-on-surface-variant">Solved Leaf Temp (T_l)</dt>
                    <dd className="text-light-primary">{metrics.leafEnergy.leafTempC} °C</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Leaf−Air Offset (ΔT)</dt>
                    <dd className={metrics.leafEnergy.leafAirDeltaC > 2 ? 'text-accent' : 'text-sky-300'}>
                      {metrics.leafEnergy.leafAirDeltaC >= 0 ? '+' : ''}
                      {metrics.leafEnergy.leafAirDeltaC} °C
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Absorbed Net Rad (R_n,l)</dt>
                    <dd className="text-light-on-surface">{metrics.leafEnergy.rnLeafWm2} W/m²</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Sensible Flux (H)</dt>
                    <dd className="text-light-on-surface">{metrics.leafEnergy.sensibleHeatWm2} W/m²</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Transpiration Flux (λE)</dt>
                    <dd className="text-sky-300">{metrics.leafEnergy.latentHeatWm2} W/m²</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Boundary Cond. (g_b)</dt>
                    <dd className="text-light-on-surface">{metrics.leafEnergy.gbMol} mol m⁻² s⁻¹</dd>
                  </div>
                </dl>
                <p className="font-body text-[11px] text-light-on-surface-variant leading-relaxed pt-1 border-t border-light-outline-variant/60">
                  Solved iteratively with Bernacchi (2001) Arrhenius enzyme kinetics and Medlyn (2011) stomatal optimization: active transpiration cools foliage below ambient air (ΔT &lt; 0), whereas VPD or osmotic stress closes stomata and warms leaf tissue.
                </p>
              </section>
            </div>
          )}

          {tab === 'fao56' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* FAO-56 Penman-Monteith */}
              <section className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                <div>
                  <h3 className="font-label text-label-md text-light-on-surface">
                    FAO-56 Hourly Penman-Monteith (Allen et al., 1998)
                  </h3>
                  <p className="font-mono text-[10px] text-light-on-surface-variant pt-0.5">
                    ET₀ = [0.408Δ(R_n−G) + γ(37/(T+273))u₂(e_s−e_a)] / [Δ + γ(1 + 0.34u₂)]
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <dt className="text-light-on-surface-variant">Reference ET₀</dt>
                    <dd className="text-light-primary">{metrics.penmanMonteith.et0MmHr} mm/h</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Actual Crop ET_c</dt>
                    <dd className="text-sky-300">
                      {metrics.penmanMonteith.etcMmHr} mm/h (K_c {physics.activeKc} · K_s {metrics.feddesKs})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Radiation Term (ET_rad)</dt>
                    <dd className="text-light-on-surface">{metrics.penmanMonteith.etRadiationMmHr} mm/h</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Aerodynamic Term (ET_aero)</dt>
                    <dd className="text-light-on-surface">{metrics.penmanMonteith.etAeroMmHr} mm/h</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Net Shortwave (R_ns)</dt>
                    <dd className="text-light-on-surface">{metrics.penmanMonteith.rnsWm2} W/m²</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Net Longwave (R_nl)</dt>
                    <dd className="text-light-on-surface">{metrics.penmanMonteith.rnlWm2} W/m²</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Net Radiation (R_n)</dt>
                    <dd className="text-light-primary">
                      {metrics.penmanMonteith.rnWm2} W/m² ({metrics.penmanMonteith.rnMjSqMHr} MJ/m²h)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Soil Heat Flux (G)</dt>
                    <dd className="text-light-on-surface">{metrics.penmanMonteith.soilHeatFluxWm2} W/m²</dd>
                  </div>
                </dl>
              </section>

              {/* ASHRAE Psychrometric State */}
              <section className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                <div>
                  <h3 className="font-label text-label-md text-light-on-surface">
                    ASHRAE Moist-Air Psychrometrics
                  </h3>
                  <p className="font-mono text-[10px] text-light-on-surface-variant pt-0.5">
                    γ = 0.000665·P · W = 0.622·e_a/(P−e_a) · h = 1.006T + W(2501+1.86T)
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <dt className="text-light-on-surface-variant">Barometric P</dt>
                    <dd className="text-light-on-surface">{metrics.psychrometrics.pressureKpa} kPa</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Psychrometric γ</dt>
                    <dd className="text-light-on-surface">{metrics.psychrometrics.gammaKpaPerC} kPa/°C</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Sat. Slope Δ</dt>
                    <dd className="text-light-on-surface">{metrics.psychrometrics.deltaKpaPerC} kPa/°C</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">e_s / e_a / VPD</dt>
                    <dd className="text-light-primary">
                      {metrics.psychrometrics.esKpa} / {metrics.psychrometrics.eaKpa} / {metrics.psychrometrics.vpdKpa} kPa
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Wet-Bulb (T_w)</dt>
                    <dd className="text-sky-300">{metrics.psychrometrics.wetBulbC} °C</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Dew-Point (T_d)</dt>
                    <dd className="text-sky-300">{metrics.psychrometrics.dewPointC} °C</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Humidity Ratio (W)</dt>
                    <dd className="text-light-on-surface">{metrics.psychrometrics.humidityRatioGKg} g/kg</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Specific Enthalpy (h)</dt>
                    <dd className="text-light-on-surface">{metrics.psychrometrics.enthalpyKjKg} kJ/kg</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Moist Air Density ρ_a</dt>
                    <dd className="text-light-on-surface">{metrics.psychrometrics.airDensityKgM3} kg/m³</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Latent Heat λ(T)</dt>
                    <dd className="text-light-on-surface">{metrics.psychrometrics.latentHeatMjKg} MJ/kg</dd>
                  </div>
                </dl>
              </section>
            </div>
          )}

          {tab === 'soil' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Richards & van Genuchten-Mualem */}
              <section className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                <div>
                  <h3 className="font-label text-label-md text-light-on-surface">
                    1D Richards / Darcy-Buckingham &amp; Feddes (1978)
                  </h3>
                  <p className="font-mono text-[10px] text-light-on-surface-variant pt-0.5">
                    q = −K_eff(θ)·[(h_i+1 − h_i)/Δz − 1] · S(h) = α(h)·ET_c
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <dt className="text-light-on-surface-variant">Soil Texture</dt>
                    <dd className="text-light-on-surface">{profile.name}</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">van Genuchten α / n</dt>
                    <dd className="text-light-on-surface">
                      {profile.vgAlphaCmInv} cm⁻¹ / {profile.vgN}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">θ_r / θ_fc / θ_s</dt>
                    <dd className="text-light-on-surface">
                      {profile.thetaR} / {profile.fcPct} / {profile.thetaS}%
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">K_sat</dt>
                    <dd className="text-light-on-surface">{profile.kSatCmHr} cm/h</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Flux q (Top→Loam)</dt>
                    <dd className="text-sky-300">{physics.darcyFluxTopLoamMmHr ?? 0} mm/h</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Flux q (Loam→Sub)</dt>
                    <dd className="text-sky-300">{physics.darcyFluxLoamSubMmHr ?? 0} mm/h</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Feddes Uptake α(h)</dt>
                    <dd className="text-light-primary">{metrics.feddesKs.toFixed(2)}</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Total ψ_w (ψ_m + ψ_o)</dt>
                    <dd className="text-light-on-surface">
                      {metrics.totalWaterPotentialKpa} kPa ({physics.matricKpa} / {metrics.osmoticKpa})
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Darcy-Weisbach Drip Pipe Hydraulics */}
              <section className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                <div>
                  <h3 className="font-label text-label-md text-light-on-surface">
                    Darcy-Weisbach &amp; Keller-Karmeli Lateral Hydraulics
                  </h3>
                  <p className="font-mono text-[10px] text-light-on-surface-variant pt-0.5">
                    h_f = f·(L/D)·(v²/2g)·F_Christiansen · Re = vD/ν
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <dt className="text-light-on-surface-variant">Manifold Velocity (v)</dt>
                    <dd className="text-light-on-surface">{metrics.hydraulics.velocityMs} m/s</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Reynolds Number (Re)</dt>
                    <dd className="text-light-primary">
                      {metrics.hydraulics.reynoldsNumber} ({metrics.hydraulics.flowRegime})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Swamee-Jain Friction f</dt>
                    <dd className="text-light-on-surface">{metrics.hydraulics.frictionFactor}</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Friction Head Loss ΔP</dt>
                    <dd className="text-light-on-surface">{metrics.hydraulics.headLossBar} bar</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Inlet → End-Cap</dt>
                    <dd className="text-sky-300">
                      {metrics.hydraulics.inletBar} → {metrics.hydraulics.endCapBar} bar
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Emission Uniformity</dt>
                    <dd className={metrics.hydraulics.emissionUniformityPct < 80 ? 'text-accent' : 'text-light-primary'}>
                      {metrics.hydraulics.emissionUniformityPct}%
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          )}

          {tab === 'energy' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1st-Law Greenhouse Energy Budget */}
              <section className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-label text-label-md text-light-on-surface">
                    1st-Law Greenhouse Energy Budget (W/m²)
                  </h3>
                  <span className="font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                    U = {budget.uValueWm2K} W/m²K
                  </span>
                </div>

                <div className="flex flex-col gap-2 font-mono text-[11px] tabular-nums">
                  {[
                    { label: 'Solar Shortwave Gain (+)', val: budget.solarGainWm2, color: 'bg-amber-400' },
                    { label: 'Cladding Conduction (−)', val: -budget.conductionWm2, color: 'bg-sky-400' },
                    { label: 'Vent / Fan Sensible (−)', val: -budget.ventilationWm2, color: 'bg-teal-400' },
                    { label: 'Latent ET + Fogger (−)', val: -budget.evapCoolingWm2, color: 'bg-light-primary' },
                    { label: 'Longwave Sky Loss (−)', val: -budget.thermalRadWm2, color: 'bg-indigo-400' },
                  ].map((row) => (
                    <div key={row.label} className="flex flex-col gap-0.5">
                      <div className="flex justify-between">
                        <span className="text-light-on-surface-variant">{row.label}</span>
                        <span className="text-light-on-surface">
                          {row.val >= 0 ? `+${row.val}` : row.val} W/m²
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-light-surface-container overflow-hidden">
                        <div
                          className={`h-full ${row.color}`}
                          style={{ width: `${Math.min(100, (Math.abs(row.val) / maxFlux) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 border-t border-light-outline-variant">
                    <span className="text-light-on-surface">Net Envelope Flux (ΔQ)</span>
                    <span className={budget.netBalanceWm2 > 60 ? 'text-amber-300' : 'text-light-primary'}>
                      {budget.netBalanceWm2 >= 0 ? `+${budget.netBalanceWm2}` : budget.netBalanceWm2} W/m²
                    </span>
                  </div>
                </div>
              </section>

              {/* Astronomical Solar Ephemeris & Station Telemetry */}
              <section className="p-3 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2.5">
                <div>
                  <h3 className="font-label text-label-md text-light-on-surface">
                    NOAA / Spencer Astronomical Ephemeris
                  </h3>
                  <p className="font-mono text-[10px] text-light-on-surface-variant pt-0.5">
                    Station: {clim.stationName ?? activeStation.name} ({lat.toFixed(3)}°N, {lon.toFixed(3)}°E)
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <dt className="text-light-on-surface-variant">Solar Elevation α_s</dt>
                    <dd className="text-amber-300">{clim.solarElevationDeg}°</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Solar Azimuth γ_s</dt>
                    <dd className="text-light-on-surface">{clim.solarAzimuthDeg ?? 180}°</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Kasten-Young Air Mass</dt>
                    <dd className="text-light-on-surface">AM {clim.airMass ?? 1.2}</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Global Irradiance (GHI)</dt>
                    <dd className="text-amber-300">{clim.solarWm2} W/m²</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Canopy PAR · DLI</dt>
                    <dd className="text-light-primary">
                      {clim.parUmol} µmol · {clim.dliMolSqM} mol/m²d
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Ambient Wind · Rain</dt>
                    <dd className="text-sky-300">
                      {clim.windMs} m/s · {clim.rainMmHr} mm/h
                    </dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Water Balance Applied</dt>
                    <dd className="text-light-on-surface">{physics.appliedLiters} L</dd>
                  </div>
                  <div>
                    <dt className="text-light-on-surface-variant">Deep Leached · Eff.</dt>
                    <dd className="text-light-primary">
                      {physics.leachedLiters} L ({physics.efficiencyPct}%)
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
