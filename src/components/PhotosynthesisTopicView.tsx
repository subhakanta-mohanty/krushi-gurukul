import { useMemo, useState } from 'react';
import {
  computeDiurnalPhotosynthesisCurve,
  computeExternalPhotosynthesis,
} from '../simulation/externalPhotosynthesis';
import { formatSolarClock, WEATHER_PARAMS } from '../simulation/cropCultivation';
import { PhysicsSnapshot, SimulationState, WeatherId } from '../types/classroom';

interface PhotosynthesisTopicViewProps {
  simState: SimulationState;
  physics: PhysicsSnapshot;
  showPhotosynthesis3D: boolean;
  onTogglePhotosynthesis3D: () => void;
  onScrubSolarHour: (hour: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: 1 | 5 | 20) => void;
  onWeatherChange: (weatherId: WeatherId) => void;
  onOpen3DPhotosynthesis: (targetHour?: number) => void;
  onOpenMicroscope?: () => void;
}

const TIME_PRESETS: Array<{ label: string; hour: number; subtitle: string }> = [
  { label: 'Dawn', hour: 6.5, subtitle: '06:30 · Stomata Open' },
  { label: 'Solar Noon', hour: 12.5, subtitle: '12:30 · Peak PAR' },
  { label: 'Afternoon', hour: 15.25, subtitle: '15:15 · VPD Control' },
  { label: 'Dusk', hour: 18.5, subtitle: '18:30 · Starch Export' },
  { label: 'Midnight', hour: 0.0, subtitle: '00:00 · Dark Respiration' },
];

const WEATHER_OPTIONS: WeatherId[] = ['clear', 'cloudy', 'rain', 'hot-wind'];
const SPEED_OPTIONS: Array<1 | 5 | 20> = [1, 5, 20];

const CURRICULUM_STAGES = [
  {
    id: 'light-reactions',
    step: '01',
    title: 'Light-Dependent Reactions (Thylakoid)',
    targetHour: 12.5,
    timeHint: '12:30 Solar Noon',
    equation: '2 H₂O + 2 NADP⁺ + 3 ADP + 3 Pᵢ + Photons → O₂↑ + 2 NADPH + 3 ATP',
    mechanism:
      'Chlorophyll a/b antenna complexes in Photosystems II & I absorb outdoor PAR (400–700 nm), splitting H₂O (photolysis) to evolve luminous O₂ gas while driving electron transport (J) to synthesize ATP and NADPH.',
    visualCue: 'Golden photon shafts strike sunlit leaves · Cyan-emerald O₂ plumes rise from crowns.',
  },
  {
    id: 'calvin-cycle',
    step: '02',
    title: 'Calvin-Benson Cycle (Chloroplast Stroma)',
    targetHour: 10.5,
    timeHint: '10:30 Morning Peak',
    equation: '6 CO₂ + 18 ATP + 12 NADPH → C₆H₁₂O₆ (Hexose) + 18 ADP + 12 NADP⁺',
    mechanism:
      'Atmospheric CO₂ (~422 ppm) diffuses through open stomata into mesophyll cells where RuBisCO fixes carbon into 3-PGA and reduces it into triose sugars—stored as daytime chloroplast starch and exported as sucrose.',
    visualCue: 'Violet CO₂ streams spiral inward into leaves · Foliage displays backlit emerald chlorophyll glow.',
  },
  {
    id: 'stomata-vascular',
    step: '03',
    title: 'Stomatal Guard Cells & Xylem–Phloem Flow',
    targetHour: 15.0,
    timeHint: '15:00 High VPD',
    equation: 'Transpiration Pull (ψ_leaf < ψ_soil) → Xylem H₂O↑ · Pressure-Flow → Phloem Sucrose↓',
    mechanism:
      'Medlyn stomatal conductance balances CO₂ entry against leaf water loss. High afternoon VPD partially closes guard cells to prevent cavitation, moderating upward cerulean Xylem water ascent while loading golden Phloem sieve tubes.',
    visualCue: 'Inspect the Hero Study Tree cutaway window: blue Xylem rings rise while gold Phloem droplets descend.',
  },
  {
    id: 'nocturnal-respiration',
    step: '04',
    title: 'Nocturnal Respiration & Starch Translocation',
    targetHour: 23.5,
    timeHint: '23:30 Night Cycle',
    equation: 'C₆H₁₂O₆ + 6 O₂ → 6 CO₂↑ + 6 H₂O + Metabolic ATP (Q₁₀ Temperature Law)',
    mechanism:
      'Once solar elevation drops below 0°, photolysis halts and stomata tighten to minimal dark conductance. Chloroplast starch is hydrolyzed into sucrose for downward Phloem export to roots, while mitochondria respire O₂ and emit warm CO₂.',
    visualCue: 'Photons & O₂ cease · Warm amber CO₂ respiration wisps drift upward · Heliotropic flowers droop.',
  },
] as const;

export function PhotosynthesisTopicView({
  simState,
  physics,
  showPhotosynthesis3D,
  onTogglePhotosynthesis3D,
  onScrubSolarHour,
  onTogglePlay,
  onSpeedChange,
  onWeatherChange,
  onOpen3DPhotosynthesis,
  onOpenMicroscope,
}: PhotosynthesisTopicViewProps) {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const live = useMemo(
    () => computeExternalPhotosynthesis(physics, simState),
    [physics, simState],
  );

  const curve = useMemo(
    () => computeDiurnalPhotosynthesisCurve(physics, simState),
    [
      physics.climate.cloudCoverPct,
      physics.climate.rainMmHr,
      physics.climate.pressureKpa,
      physics.subsoilVwc,
      simState.seasonId,
      simState.weatherId,
    ],
  );

  // Chart geometry constants (SVG viewBox 760 x 232)
  const chartW = 760;
  const chartH = 232;
  const padL = 48;
  const padR = 46;
  const padT = 18;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const anMax = 26;
  const anMin = -4.5;
  const parMax = 2100;

  const xForHour = (h: number) => padL + (h / 24) * innerW;
  const yForAn = (an: number) => padT + ((anMax - an) / (anMax - anMin)) * innerH;
  const yForPar = (par: number) => padT + (1 - Math.min(1, par / parMax)) * innerH;
  const yForStomata = (pct: number) => padT + (1 - Math.min(1, pct / 100)) * innerH;
  const zeroY = yForAn(0);

  const { anLinePath, anPosAreaPath, anNegAreaPath, parPath, stomataPath } = useMemo(() => {
    const anPts = curve.map((pt) => ({
      x: xForHour(pt.hour),
      y: yForAn(pt.netCo2Umol),
      yPos: yForAn(Math.max(0, pt.netCo2Umol)),
      yNeg: yForAn(Math.min(0, pt.netCo2Umol)),
    }));
    const line = anPts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
    const posArea =
      `M${anPts[0].x.toFixed(1)},${zeroY.toFixed(1)} ` +
      anPts.map((p) => `L${p.x.toFixed(1)},${p.yPos.toFixed(1)}`).join(' ') +
      ` L${anPts[anPts.length - 1].x.toFixed(1)},${zeroY.toFixed(1)} Z`;
    const negArea =
      `M${anPts[0].x.toFixed(1)},${zeroY.toFixed(1)} ` +
      anPts.map((p) => `L${p.x.toFixed(1)},${p.yNeg.toFixed(1)}`).join(' ') +
      ` L${anPts[anPts.length - 1].x.toFixed(1)},${zeroY.toFixed(1)} Z`;

    const parLine = curve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xForHour(pt.hour).toFixed(1)},${yForPar(pt.parUmol).toFixed(1)}`)
      .join(' ');
    const stomLine = curve
      .map(
        (pt, i) =>
          `${i === 0 ? 'M' : 'L'}${xForHour(pt.hour).toFixed(1)},${yForStomata(pt.stomataPct).toFixed(1)}`,
      )
      .join(' ');

    return {
      anLinePath: line,
      anPosAreaPath: posArea,
      anNegAreaPath: negArea,
      parPath: parLine,
      stomataPath: stomLine,
    };
  }, [curve, zeroY]);

  const inspectedPoint = useMemo(() => {
    if (hoveredHour === null) return null;
    let best = curve[0];
    let bestDist = Infinity;
    for (let i = 0; i < curve.length; i++) {
      const d = Math.abs(curve[i].hour - hoveredHour);
      if (d < bestDist) {
        bestDist = d;
        best = curve[i];
      }
    }
    return best;
  }, [curve, hoveredHour]);

  const liveX = xForHour(live.solarHour);
  const liveY = yForAn(live.netCo2UptakeUmol);

  // Leaf cross-section visual dynamics driven by live physics
  const stomataGapPx = 3 + (live.stomatalAperturePct / 100) * 19;
  const sunArcX = 80 + ((Math.max(5, Math.min(19, live.solarHour)) - 5) / 14) * 380;
  const sunArcY = 58 - Math.max(0, Math.sin(((live.solarHour - 6) / 12) * Math.PI)) * 34;
  const photoOpacity = Math.max(0.08, live.chlorophyllActivity);
  const respOpacity = Math.max(0.12, live.respirationGlow);
  const xylemSpeedSec = Math.max(0.8, 3.4 - live.xylemWaterPullLHr * 0.24);
  const phloemSpeedSec = Math.max(1.1, 4.2 - (live.phloemSucroseExportPct / 100) * 2.4);

  return (
    <div className="flex flex-col gap-4 pb-6">
      {/* Top Educational Banner + Live Stoichiometric Equation */}
      <section className="p-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-light-on-surface-variant">
              <span className={live.isDay ? 'text-light-primary' : 'text-amber-300'}>
                {live.isDay ? 'Daylight Photosynthesis Active' : 'Nocturnal Cellular Respiration'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Solar {formatSolarClock(live.solarHour)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Sun Elev {live.solarElevationDeg >= 0 ? '+' : ''}
                {live.solarElevationDeg.toFixed(1)}°
              </span>
            </div>
            <h1 className="font-headline text-title-lg sm:text-[24px] text-light-on-surface text-balance">
              External Plant Photosynthesis &amp; Day–Night Carbon Cycle
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-3xl">
              {live.phaseSummary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              aria-pressed={showPhotosynthesis3D}
              onClick={onTogglePhotosynthesis3D}
              className={`ui-btn px-3 py-1.5 text-label-md whitespace-nowrap ${
                showPhotosynthesis3D ? 'ui-btn-surface text-light-primary' : 'ui-btn-surface text-light-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                {showPhotosynthesis3D ? 'visibility' : 'visibility_off'}
              </span>
              <span>3D Overlay: {showPhotosynthesis3D ? 'ON' : 'OFF'}</span>
            </button>
            {onOpenMicroscope && (
              <button
                type="button"
                onClick={onOpenMicroscope}
                className="ui-btn ui-btn-surface px-3 py-1.5 text-label-md text-light-primary whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  biotech
                </span>
                <span>3D Microscope</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpen3DPhotosynthesis()}
              className="ui-btn ui-btn-primary px-3.5 py-1.5 text-label-md whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                park
              </span>
              <span>Inspect External Plants in 3D</span>
            </button>
          </div>
        </div>

        {/* Dynamic Balanced Equation Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-2 items-center px-3 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[13px] sm:text-[14px] tabular-nums">
            <span className="text-violet-300 font-semibold">6 CO₂</span>
            <span className="text-light-on-surface-variant">+</span>
            <span className="text-sky-300 font-semibold">6 H₂O</span>
            <span className="text-light-on-surface-variant">+</span>
            <span className={live.isDay ? 'text-amber-300 font-semibold' : 'text-light-on-surface-variant line-through'}>
              Light ({live.outdoorParUmol} µmol)
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-sm border text-[11px] font-semibold ${
                live.isDay
                  ? 'border-light-primary/60 text-light-primary bg-light-primary/10'
                  : 'border-amber-400/60 text-amber-300 bg-amber-500/10'
              }`}
            >
              {live.isDay ? '→ Forward Synthesis' : '← Night Respiration'}
            </span>
            <span className="text-yellow-300 font-semibold">C₆H₁₂O₆</span>
            <span className="text-light-on-surface-variant">+</span>
            <span className="text-light-primary font-semibold">6 O₂</span>
          </div>
          <div className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
            Phase: <span className="text-light-on-surface font-semibold">{live.phaseLabel}</span>
          </div>
        </div>
      </section>

      {/* Interactive 24-Hour Day-Night Cycle Controller */}
      <section
        aria-label="24-hour day-night solar cycle controls"
        className="p-3.5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              className={`ui-btn px-3 py-1 text-label-md whitespace-nowrap ${
                simState.isPlaying ? 'ui-btn-primary' : 'ui-btn-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {simState.isPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span>{simState.isPlaying ? 'Running 24h Cycle' : 'Paused'}</span>
            </button>

            <div className="ui-segment inline-flex items-center gap-0.5" role="group" aria-label="Simulation speed">
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={simState.simSpeed === sp}
                  onClick={() => onSpeedChange(sp)}
                  className={`ui-btn px-2 py-1 font-mono text-[11px] ${
                    simState.simSpeed === sp ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            <div className="ui-segment inline-flex flex-wrap items-center gap-0.5" role="group" aria-label="Outdoor weather condition">
              {WEATHER_OPTIONS.map((wId) => (
                <button
                  key={wId}
                  type="button"
                  aria-pressed={simState.weatherId === wId}
                  onClick={() => onWeatherChange(wId)}
                  className={`ui-btn px-2.5 py-1 text-label-sm whitespace-nowrap ${
                    simState.weatherId === wId ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  {WEATHER_PARAMS[wId].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TIME_PRESETS.map((tp) => {
              const isNear = Math.abs(live.solarHour - tp.hour) < 0.75;
              return (
                <button
                  key={tp.label}
                  type="button"
                  title={tp.subtitle}
                  onClick={() => onScrubSolarHour(tp.hour)}
                  className={`ui-btn px-2.5 py-1 text-label-sm whitespace-nowrap ${
                    isNear ? 'ui-btn-primary' : 'ui-btn-surface text-light-on-surface-variant'
                  }`}
                >
                  {tp.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Continuous 24h Solar Clock Scrubber */}
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between font-mono text-[11px] text-light-on-surface-variant tabular-nums">
            <span>Scrub Day–Night Cycle (Synced Live with 3D Sky &amp; External Plants)</span>
            <span className="text-light-on-surface font-semibold">
              {formatSolarClock(live.solarHour)} · {live.ambientTempC.toFixed(1)}°C · {Math.round(live.ambientRhPct)}% RH · VPD {live.ambientVpdKpa.toFixed(2)} kPa
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={23.75}
            step={0.25}
            value={Number(live.solarHour.toFixed(2))}
            onChange={(e) => onScrubSolarHour(Number(e.target.value))}
            aria-label="Solar clock hour"
            className="agri-slider w-full cursor-pointer"
          />
          <div className="flex justify-between font-mono text-[10px] text-light-on-surface-variant tabular-nums">
            <span>00:00 Night</span>
            <span>06:00 Sunrise</span>
            <span>12:00 Solar Noon</span>
            <span>18:00 Sunset</span>
            <span>24:00 Night</span>
          </div>
        </label>
      </section>

      {/* Main Two-Zone Interactive Stage: Animated Leaf Cross-Section + Live Biochemical Telemetry */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left 7 cols: Live Animated Leaf / Chloroplast / Stomata / Vascular Cross-Section SVG */}
        <div className="xl:col-span-7 p-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                Live Leaf Mesophyll, Chloroplast &amp; Vascular Cross-Section
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Real-time schematic synchronized with outdoor PAR, stomatal guard cells, Xylem H₂O &amp; Phloem sucrose flow.
              </p>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-light-on-surface-variant border border-light-outline-variant px-2 py-0.5 rounded-sm">
              CO₂ {live.ambientCo2Ppm} ppm
            </span>
          </div>

          <div className="w-full rounded-md overflow-hidden border border-light-outline-variant bg-[#0d1512]">
            <svg
              viewBox="0 0 540 326"
              className="w-full h-auto block"
              role="img"
              aria-label="Animated cross-section of a plant leaf showing sunlight photons, palisade chloroplasts, xylem and phloem vascular bundles, and stomatal gas exchange"
            >
              <defs>
                <linearGradient id="skyBand" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={live.isDay ? '#123142' : '#080e1a'} />
                  <stop offset="100%" stopColor={live.isDay ? '#1b4752' : '#101829'} />
                </linearGradient>
                <linearGradient id="epidermisGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2c5e3b" />
                  <stop offset="100%" stopColor="#1e442b" />
                </linearGradient>
                <linearGradient id="palisadeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={live.isDay ? '#1c4d32' : '#13281d'} />
                  <stop offset="100%" stopColor={live.isDay ? '#143925' : '#0f2018'} />
                </linearGradient>
                <linearGradient id="photonBeam" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fde047" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#fde047" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Sky / Atmosphere Layer */}
              <rect x="0" y="0" width="540" height="84" fill="url(#skyBand)" />

              {/* Sun (Day) or Moon & Stars (Night) */}
              {live.isDay ? (
                <g>
                  <circle cx={sunArcX} cy={sunArcY} r="18" fill="#fde047" opacity="0.22" />
                  <circle cx={sunArcX} cy={sunArcY} r="10.5" fill="#facc15" />
                  <text
                    x={sunArcX}
                    y={sunArcY + 25}
                    textAnchor="middle"
                    fill="#fef08a"
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    PAR {live.outdoorParUmol} µmol
                  </text>
                  {/* Incident Photon Shafts */}
                  {[120, 200, 280, 355].map((tx, idx) => (
                    <g key={tx} opacity={Math.min(0.95, 0.25 + photoOpacity * 0.75)}>
                      <line
                        x1={sunArcX}
                        y1={sunArcY + 8}
                        x2={tx}
                        y2={132}
                        stroke="url(#photonBeam)"
                        strokeWidth={2.4 + photoOpacity * 2.2}
                        strokeDasharray="6 6"
                      >
                        <animate
                          attributeName="stroke-dashoffset"
                          from="24"
                          to="0"
                          dur={`${1.1 + idx * 0.12}s`}
                          repeatCount="indefinite"
                        />
                      </line>
                    </g>
                  ))}
                </g>
              ) : (
                <g>
                  <circle cx="430" cy="30" r="10" fill="#cbd5e1" opacity="0.88" />
                  <circle cx="434" cy="28" r="8.5" fill="#0b1322" />
                  {[62, 134, 210, 298, 368, 490].map((sx, i) => (
                    <circle key={sx} cx={sx} cy={18 + (i % 3) * 14} r="1.2" fill="#e2e8f0" opacity="0.65" />
                  ))}
                  <text x="430" y="54" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                    NOCTURNAL · PAR 0
                  </text>
                </g>
              )}

              {/* Upper Cuticle & Epidermis */}
              <rect x="26" y="84" width="488" height="22" rx="4" fill="url(#epidermisGrad)" stroke="#3f7c51" strokeWidth="1" />
              <text x="38" y="98" fill="#bbf7d0" fontSize="9.5" fontFamily="monospace">
                UPPER EPIDERMIS &amp; WAXY CUTICLE
              </text>

              {/* Palisade Mesophyll Layer (Chloroplasts & Mitochondria) */}
              <rect x="26" y="108" width="336" height="84" rx="3" fill="url(#palisadeGrad)" stroke="#2c5e40" strokeWidth="1" />
              <text x="38" y="121" fill="#86efac" fontSize="9" fontFamily="monospace">
                PALISADE MESOPHYLL · CHLOROPLASTS (THYLAKOID + CALVIN STROMA)
              </text>

              {/* 5 Palisade Cells with Glowing Chloroplasts (Day) or Mitochondria (Night) */}
              {[44, 108, 172, 236, 300].map((cx, idx) => (
                <g key={cx}>
                  <rect
                    x={cx}
                    y="128"
                    width="52"
                    height="58"
                    rx="6"
                    fill="#10291c"
                    stroke={live.isDay ? '#34d399' : '#475569'}
                    strokeOpacity={live.isDay ? 0.55 : 0.45}
                    strokeWidth="1"
                  />
                  {/* Thylakoid Grana Chloroplasts */}
                  <ellipse
                    cx={cx + 18}
                    cy="146"
                    rx="11"
                    ry="6"
                    fill={live.isDay ? '#22c55e' : '#1e3a2b'}
                    opacity={live.isDay ? 0.45 + photoOpacity * 0.55 : 0.45}
                  />
                  <ellipse
                    cx={cx + 35}
                    cy="167"
                    rx="11"
                    ry="6"
                    fill={live.isDay ? '#10b981' : '#1e3a2b'}
                    opacity={live.isDay ? 0.45 + photoOpacity * 0.55 : 0.45}
                  />
                  {/* Starch Granule indicator */}
                  <circle
                    cx={cx + 18}
                    cy="146"
                    r={1.5 + (live.starchReservePct / 100) * 2.8}
                    fill="#fde68a"
                    opacity="0.85"
                  />
                  {/* Mitochondria (glows warm amber during nocturnal respiration) */}
                  <ellipse
                    cx={cx + 34}
                    cy="145"
                    rx="6.5"
                    ry="3.5"
                    fill="#f59e0b"
                    opacity={live.isDay ? 0.25 : 0.35 + respOpacity * 0.65}
                  />
                  {live.isDay && idx % 2 === 0 && (
                    <text
                      x={cx + 26}
                      y="181"
                      textAnchor="middle"
                      fill="#5eead4"
                      fontSize="7.5"
                      fontFamily="monospace"
                    >
                      ATP·NADPH
                    </text>
                  )}
                  {!live.isDay && idx % 2 === 1 && (
                    <text
                      x={cx + 26}
                      y="181"
                      textAnchor="middle"
                      fill="#fbbf24"
                      fontSize="7.5"
                      fontFamily="monospace"
                    >
                      Rd CO₂↑
                    </text>
                  )}
                </g>
              ))}

              {/* Vascular Bundle (Xylem H2O Upward + Phloem Sucrose Downward) */}
              <rect
                x="370"
                y="108"
                width="144"
                height="156"
                rx="6"
                fill="#111d24"
                stroke="#334155"
                strokeWidth="1"
              />
              <text x="442" y="123" textAnchor="middle" fill="#cbd5e1" fontSize="9" fontFamily="monospace" fontWeight="600">
                VASCULAR BUNDLE
              </text>

              {/* Xylem Conduit (Blue Upward Water Pull) */}
              <rect x="384" y="132" width="52" height="122" rx="5" fill="#0c2638" stroke="#38bdf8" strokeOpacity="0.6" />
              <text x="410" y="146" textAnchor="middle" fill="#7dd3fc" fontSize="8.5" fontFamily="monospace" fontWeight="700">
                XYLEM ↑
              </text>
              <text x="410" y="157" textAnchor="middle" fill="#bae6fd" fontSize="8" fontFamily="monospace">
                H₂O {live.xylemWaterPullLHr.toFixed(1)}L/h
              </text>
              {[0, 1, 2].map((k) => (
                <circle
                  key={`x-${k}`}
                  cx={410}
                  cy={240}
                  r="4"
                  fill="#38bdf8"
                  opacity={live.isDay ? 0.92 : 0.32}
                >
                  <animate
                    attributeName="cy"
                    from="244"
                    to="166"
                    dur={`${xylemSpeedSec.toFixed(2)}s`}
                    begin={`${(k * xylemSpeedSec) / 3}s`}
                    repeatCount="indefinite"
                  />
                </circle>
              ))}

              {/* Phloem Conduit (Gold Downward Sucrose Export) */}
              <rect x="446" y="132" width="56" height="122" rx="5" fill="#29210c" stroke="#facc15" strokeOpacity="0.6" />
              <text x="474" y="146" textAnchor="middle" fill="#fde047" fontSize="8.5" fontFamily="monospace" fontWeight="700">
                PHLOEM ↓
              </text>
              <text x="474" y="157" textAnchor="middle" fill="#fef08a" fontSize="8" fontFamily="monospace">
                Sucrose {Math.round(live.phloemSucroseExportPct)}%
              </text>
              {[0, 1, 2].map((k) => (
                <circle
                  key={`p-${k}`}
                  cx={474}
                  cy={168}
                  r="3.8"
                  fill="#facc15"
                  opacity={Math.max(0.35, live.phloemSucroseExportPct / 100)}
                >
                  <animate
                    attributeName="cy"
                    from="166"
                    to="244"
                    dur={`${phloemSpeedSec.toFixed(2)}s`}
                    begin={`${(k * phloemSpeedSec) / 3}s`}
                    repeatCount="indefinite"
                  />
                </circle>
              ))}

              {/* Spongy Mesophyll & Intercellular Air Space */}
              <rect x="26" y="196" width="336" height="68" rx="3" fill="#0f231b" stroke="#234536" strokeWidth="1" />
              <text x="38" y="210" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
                SPONGY MESOPHYLL · INTERCELLULAR GAS DIFFUSION CHAMBER
              </text>
              {[68, 134, 256, 320].map((sx, i) => (
                <circle key={sx} cx={sx} cy={236 + (i % 2) * 8} r="15" fill="#183828" stroke="#2d6347" strokeWidth="1" />
              ))}

              {/* Lower Epidermis + Animated Guard Cells & Stomatal Pore */}
              <rect x="26" y="268" width={166 - stomataGapPx / 2} height="18" rx="3" fill="url(#epidermisGrad)" stroke="#3f7c51" />
              <rect
                x={196 + stomataGapPx / 2}
                y="268"
                width={318 - stomataGapPx / 2}
                height="18"
                rx="3"
                fill="url(#epidermisGrad)"
                stroke="#3f7c51"
              />
              {/* Guard Cell Pair */}
              <ellipse
                cx={192 - stomataGapPx / 2 - 5}
                cy="277"
                rx="9"
                ry="8.5"
                fill={live.stomatalAperturePct > 30 ? '#34d399' : '#64748b'}
                stroke="#064e3b"
                strokeWidth="1.2"
              />
              <ellipse
                cx={196 + stomataGapPx / 2 + 5}
                cy="277"
                rx="9"
                ry="8.5"
                fill={live.stomatalAperturePct > 30 ? '#34d399' : '#64748b'}
                stroke="#064e3b"
                strokeWidth="1.2"
              />

              {/* Stomatal Gas Exchange Arrows (Flips Day vs Night) */}
              {live.isDay ? (
                <g>
                  {/* CO2 Entering Pore */}
                  <line x1="184" y1="316" x2="184" y2="238" stroke="#c084fc" strokeWidth="2.4" strokeDasharray="4 4">
                    <animate attributeName="stroke-dashoffset" from="16" to="0" dur="1.1s" repeatCount="indefinite" />
                  </line>
                  <polygon points="184,232 179,241 189,241" fill="#c084fc" />
                  <text x="148" y="314" textAnchor="end" fill="#d8b4fe" fontSize="9.5" fontFamily="monospace" fontWeight="700">
                    CO₂ IN ({live.netCo2UptakeUmol.toFixed(1)} µmol)
                  </text>

                  {/* O2 Exiting Pore */}
                  <line x1="204" y1="238" x2="204" y2="312" stroke="#5eead4" strokeWidth="2.4" strokeDasharray="4 4">
                    <animate attributeName="stroke-dashoffset" from="0" to="16" dur="1.0s" repeatCount="indefinite" />
                  </line>
                  <polygon points="204,318 199,309 209,309" fill="#5eead4" />
                  <text x="220" y="314" fill="#5eead4" fontSize="9.5" fontFamily="monospace" fontWeight="700">
                    O₂ OUT ({live.o2ReleaseMmolHr.toFixed(1)} mmol/h) · STOMATA {Math.round(live.stomatalAperturePct)}%
                  </text>
                </g>
              ) : (
                <g>
                  {/* Nocturnal O2 Uptake */}
                  <line x1="186" y1="314" x2="186" y2="242" stroke="#94a3b8" strokeWidth="2" strokeDasharray="4 4">
                    <animate attributeName="stroke-dashoffset" from="16" to="0" dur="1.8s" repeatCount="indefinite" />
                  </line>
                  <polygon points="186,236 182,244 190,244" fill="#94a3b8" />
                  <text x="150" y="314" textAnchor="end" fill="#cbd5e1" fontSize="9.5" fontFamily="monospace">
                    O₂ IN ({live.o2UptakeNightMmolHr.toFixed(1)} mmol/h)
                  </text>

                  {/* Nocturnal CO2 Respiration Release */}
                  <line x1="202" y1="242" x2="202" y2="312" stroke="#f59e0b" strokeWidth="2.2" strokeDasharray="4 4">
                    <animate attributeName="stroke-dashoffset" from="0" to="16" dur="1.6s" repeatCount="indefinite" />
                  </line>
                  <polygon points="202,318 197,309 207,309" fill="#f59e0b" />
                  <text x="218" y="314" fill="#fbbf24" fontSize="9.5" fontFamily="monospace" fontWeight="700">
                    CO₂ OUT ({live.darkRespirationUmol.toFixed(2)} µmol) · STOMATA {Math.round(live.stomatalAperturePct)}%
                  </text>
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* Right 5 cols: Live First-Principles Biochemical Telemetry */}
        <div className="xl:col-span-5 p-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-3">
          <div className="flex flex-col gap-3">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                Live External Canopy Biochemistry
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                FvCB photosynthesis + Medlyn stomata + Q₁₀ dark respiration evaluated for outdoor shelterbelt trees.
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-2.5 tabular-nums">
              <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
                <dt className="font-label text-label-sm text-light-on-surface-variant">Incident Outdoor PAR</dt>
                <dd className="font-mono text-[16px] font-semibold text-amber-300 mt-0.5">
                  {live.outdoorParUmol} <span className="text-[11px] font-normal">µmol/m²·s</span>
                </dd>
                <span className="font-mono text-[10px] text-light-on-surface-variant">
                  Absorbed: {live.absorbedParUmol} µmol (84%)
                </span>
              </div>

              <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
                <dt className="font-label text-label-sm text-light-on-surface-variant">Net CO₂ Flux (A_n)</dt>
                <dd
                  className={`font-mono text-[16px] font-semibold mt-0.5 ${
                    live.netCo2UptakeUmol >= 0 ? 'text-light-primary' : 'text-amber-300'
                  }`}
                >
                  {live.netCo2UptakeUmol >= 0 ? '+' : ''}
                  {live.netCo2UptakeUmol.toFixed(1)} <span className="text-[11px] font-normal">µmol/m²·s</span>
                </dd>
                <span className="font-mono text-[10px] text-light-on-surface-variant">
                  Gross A_g {live.grossPhotoUmol.toFixed(1)} · R_d {live.darkRespirationUmol.toFixed(2)}
                </span>
              </div>

              <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
                <dt className="font-label text-label-sm text-light-on-surface-variant">
                  {live.isDay ? 'O₂ Evolution Rate' : 'Nocturnal O₂ Uptake'}
                </dt>
                <dd className={`font-mono text-[16px] font-semibold mt-0.5 ${live.isDay ? 'text-light-primary' : 'text-slate-300'}`}>
                  {live.isDay ? live.o2ReleaseMmolHr.toFixed(1) : live.o2UptakeNightMmolHr.toFixed(1)}{' '}
                  <span className="text-[11px] font-normal">mmol/m²·h</span>
                </dd>
                <span className="font-mono text-[10px] text-light-on-surface-variant">
                  {live.isDay ? 'Photosystem II photolysis' : 'Mitochondrial respiration'}
                </span>
              </div>

              <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
                <dt className="font-label text-label-sm text-light-on-surface-variant">Glucose Synthesis / Tree</dt>
                <dd className="font-mono text-[16px] font-semibold text-yellow-300 mt-0.5">
                  {live.glucoseGTreeHr.toFixed(1)} <span className="text-[11px] font-normal">g/hr</span>
                </dd>
                <span className="font-mono text-[10px] text-light-on-surface-variant">
                  e⁻ Transport J: {live.electronTransportJ} µmol
                </span>
              </div>

              <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
                <dt className="font-label text-label-sm text-light-on-surface-variant">Stomatal Aperture</dt>
                <dd className="font-mono text-[16px] font-semibold text-light-on-surface mt-0.5">
                  {Math.round(live.stomatalAperturePct)}%
                </dd>
                <span className="font-mono text-[10px] text-light-on-surface-variant">
                  ATP/NADPH Flux: {Math.round(live.atpNadphFlux)}%
                </span>
              </div>

              <div className="p-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/80">
                <dt className="font-label text-label-sm text-light-on-surface-variant">Xylem ↑ · Phloem ↓</dt>
                <dd className="font-mono text-[15px] font-semibold text-sky-300 mt-0.5">
                  {live.xylemWaterPullLHr.toFixed(1)} L/h{' '}
                  <span className="text-yellow-300">· {Math.round(live.phloemSucroseExportPct)}%</span>
                </dd>
                <span className="font-mono text-[10px] text-light-on-surface-variant">
                  Water pull vs sucrose export
                </span>
              </div>
            </dl>
          </div>

          {/* Diurnal Chloroplast Starch Reserve Bar + Active Limiting Factor */}
          <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/80 flex flex-col gap-2">
            <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
              <span className="text-light-on-surface-variant">Chloroplast Starch Reserve (24h Buffer)</span>
              <span className="text-yellow-300 font-semibold">{Math.round(live.starchReservePct)}%</span>
            </div>
            <div className="w-full h-2 rounded-sm bg-light-surface-container overflow-hidden border border-light-outline-variant/60">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-yellow-400 to-amber-300 transition-all duration-200"
                style={{ width: `${Math.min(100, Math.max(5, live.starchReservePct))}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] pt-1 border-t border-light-outline-variant/60">
              <span className="text-light-on-surface-variant">Rate-Limiting Factor</span>
              <span className="text-light-primary font-semibold text-right">{live.limitingFactor}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 24-Hour Diurnal Photosynthesis & Respiration Chart */}
      <section className="p-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              24-Hour Diurnal Carbon Assimilation, PAR &amp; Stomatal Cycle
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Click anywhere on the curve to scrub the 3D day–night sky and watch external trees transition between light synthesis and nocturnal respiration.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
            <span className="text-light-primary">― Net CO₂ Uptake (+A_n)</span>
            <span className="text-amber-300">― Dark Respiration (−R_d)</span>
            <span className="text-yellow-300">┄ Outdoor PAR</span>
            <span className="text-sky-300">― Stomata %</span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full min-w-[540px] h-auto block cursor-crosshair select-none"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = ((e.clientX - rect.left) / rect.width) * chartW;
              const hr = Math.max(0, Math.min(24, ((relX - padL) / innerW) * 24));
              setHoveredHour(hr);
            }}
            onMouseLeave={() => setHoveredHour(null)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = ((e.clientX - rect.left) / rect.width) * chartW;
              const hr = Math.max(0, Math.min(23.75, ((relX - padL) / innerW) * 24));
              onScrubSolarHour(Math.round(hr * 4) / 4);
            }}
          >
            {/* Night Shading Bands (00-06 and 18-24) */}
            <rect x={padL} y={padT} width={innerW * 0.25} height={innerH} fill="#0c1322" opacity="0.7" />
            <rect x={padL + innerW * 0.75} y={padT} width={innerW * 0.25} height={innerH} fill="#0c1322" opacity="0.7" />
            <rect x={padL + innerW * 0.25} y={padT} width={innerW * 0.5} height={innerH} fill="#10211c" opacity="0.45" />

            {/* Horizontal Grid Lines */}
            {[20, 10, 0, -3].map((val) => {
              const y = yForAn(val);
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={chartW - padR}
                    y2={y}
                    stroke={val === 0 ? '#64748b' : '#263330'}
                    strokeWidth={val === 0 ? 1.3 : 1}
                    strokeDasharray={val === 0 ? undefined : '3 4'}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill={val === 0 ? '#cbd5e1' : '#7f968e'}
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {val > 0 ? `+${val}` : val}
                  </text>
                </g>
              );
            })}

            {/* Right Y-Axis Labels (PAR) */}
            {[2000, 1000, 0].map((pv) => {
              const y = yForPar(pv);
              return (
                <text
                  key={pv}
                  x={chartW - padR + 6}
                  y={y + 3.5}
                  fill="#fde047"
                  opacity="0.75"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {pv}
                </text>
              );
            })}

            {/* Compensation Point Label */}
            <text x={padL + 6} y={zeroY - 4} fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
              Light Compensation Baseline (A_n = 0 µmol)
            </text>

            {/* Filled Positive Photosynthesis & Negative Respiration Areas */}
            <path d={anPosAreaPath} fill="#34d399" opacity="0.22" />
            <path d={anNegAreaPath} fill="#f59e0b" opacity="0.28" />

            {/* Curves */}
            <path d={parPath} fill="none" stroke="#facc15" strokeWidth="1.6" strokeDasharray="4 4" opacity="0.85" />
            <path d={stomataPath} fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.75" />
            <path d={anLinePath} fill="none" stroke="#5eead4" strokeWidth="2.4" />

            {/* X-Axis Hour Labels */}
            {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((hr) => {
              const x = xForHour(hr);
              return (
                <g key={hr}>
                  <line x1={x} y1={padT + innerH} x2={x} y2={padT + innerH + 4} stroke="#475569" />
                  <text
                    x={x}
                    y={chartH - 12}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {String(hr).padStart(2, '0')}:00
                  </text>
                </g>
              );
            })}

            {/* Hover Inspection Line */}
            {inspectedPoint && (
              <line
                x1={xForHour(inspectedPoint.hour)}
                y1={padT}
                x2={xForHour(inspectedPoint.hour)}
                y2={padT + innerH}
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeDasharray="2 3"
                opacity="0.65"
              />
            )}

            {/* Live Current Solar Hour Marker */}
            <line
              x1={liveX}
              y1={padT}
              x2={liveX}
              y2={padT + innerH}
              stroke={live.isDay ? '#5eead4' : '#f59e0b'}
              strokeWidth="1.8"
            />
            <circle
              cx={liveX}
              cy={liveY}
              r="5"
              fill={live.isDay ? '#5eead4' : '#f59e0b'}
              stroke="#0a1210"
              strokeWidth="1.8"
            />
          </svg>
        </div>

        {/* Hover or Live Readout Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant/70 font-mono text-[11px] tabular-nums">
          {inspectedPoint ? (
            <>
              <span className="text-light-on-surface font-semibold">
                Inspecting {formatSolarClock(inspectedPoint.hour)} (Click chart to jump)
              </span>
              <span className="text-light-on-surface-variant">
                PAR {inspectedPoint.parUmol} µmol · Net CO₂{' '}
                <strong className={inspectedPoint.netCo2Umol >= 0 ? 'text-light-primary' : 'text-amber-300'}>
                  {inspectedPoint.netCo2Umol >= 0 ? '+' : ''}
                  {inspectedPoint.netCo2Umol} µmol
                </strong>{' '}
                · O₂ Out {inspectedPoint.o2ReleaseMmolHr} mmol/h · Stomata {inspectedPoint.stomataPct}% · Starch {inspectedPoint.starchPct}%
              </span>
            </>
          ) : (
            <>
              <span className="text-light-on-surface-variant">
                Live Clock Marker: <strong className="text-light-on-surface">{formatSolarClock(live.solarHour)}</strong>
              </span>
              <span className="text-light-on-surface-variant">
                Hover over any hour to inspect diurnal values, or click to jump the 3D scene directly.
              </span>
            </>
          )}
        </div>
      </section>

      {/* 4-Stage Interactive Photosynthesis Curriculum Grid */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-headline text-title-md text-light-on-surface">
            Photosynthesis Curriculum — Simulate Each Stage on the 3D External Plants
          </h2>
          <span className="font-mono text-[11px] text-light-on-surface-variant">
            Synced to Hero Study Tree &amp; 12 Perimeter Shelterbelt Trees
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CURRICULUM_STAGES.map((stage) => (
            <article
              key={stage.id}
              className="p-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-light-primary font-semibold">
                    STAGE {stage.step} · {stage.timeHint}
                  </span>
                </div>
                <h3 className="font-headline text-title-sm text-light-on-surface">
                  {stage.title}
                </h3>
                <div className="px-2.5 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant/70 font-mono text-[11px] text-amber-200/95">
                  {stage.equation}
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
                  {stage.mechanism}
                </p>
                <p className="font-mono text-[10.5px] text-light-primary/90">
                  3D Visual: {stage.visualCue}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant/70">
                <button
                  type="button"
                  onClick={() => onScrubSolarHour(stage.targetHour)}
                  className="ui-btn ui-btn-surface px-2.5 py-1 text-label-sm whitespace-nowrap"
                >
                  Preview Time Here
                </button>
                <button
                  type="button"
                  onClick={() => onOpen3DPhotosynthesis(stage.targetHour)}
                  className="ui-btn ui-btn-primary px-3 py-1 text-label-sm whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    view_in_ar
                  </span>
                  <span>Simulate in 3D</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
