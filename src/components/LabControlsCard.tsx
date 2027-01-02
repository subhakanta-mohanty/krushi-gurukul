import { useEffect, useMemo, useState } from 'react';
import { computeProbeReadings, FARM_MODEL_PRESETS, getLiveActionAlert } from '../data/agronomyData';
import { BUILTIN_CONTROL_RECIPES, CustomControlRecipe } from '../data/guidePlaybookData';
import { CULTIVATION_PLANS, parseStageTargetEc } from '../simulation/cropCultivation';
import {
  buildSoilRetentionCurvePoints,
  getEffectiveSubstrateProfile,
} from '../simulation/soilPhysics';
import {
  AnalyticsChartTab,
  classifyVpdColor,
  computeVpdAt,
  ExpandedChartModal,
} from './ExpandedChartModal';
import {
  ComparisonBaseline,
  DripMode,
  FertigationMode,
  PhysicsSnapshot,
  SeasonId,
  SimulationState,
  SoilTypeId,
} from '../types/classroom';

const CUSTOM_RECIPES_KEY = 'krushi-gurukul-recipes-v1';

interface LabControlsCardProps {
  unitCode: string;
  simState: SimulationState;
  physics: PhysicsSnapshot;
  section?: 'controls' | 'charts' | 'all';
  baseline?: ComparisonBaseline | null;
  onToggleBaseline?: () => void;
  onDripModeChange: (mode: DripMode) => void;
  onTogglePulseIrrigation: () => void;
  onAutoMadChange: (madPct: number) => void;
  onFertigationModeChange: (mode: FertigationMode) => void;
  onTargetEcChange: (ec: number) => void;
  onRefillCistern: () => void;
  onSeasonChange: (seasonId: SeasonId) => void;
  onSoilChange: (soilType: SoilTypeId) => void;
  onFlowChange: (flow: number) => void;
  onDepthChange: (depth: number) => void;
  onToggleSensors: (checked: boolean) => void;
  onToggleRoots: (checked: boolean) => void;
  onApplyScenario: (scenario: 'heatwave' | 'storm' | 'leaching' | 'winter-night') => void;
  onResetLab: () => void;
  onToggleAutoClimate?: () => void;
  onToggleVent?: () => void;
  onToggleShade?: () => void;
  onToggleFan?: () => void;
  onToggleFogger?: () => void;
  onToggleGrowLight?: () => void;
  onToggleHaf?: () => void;
  onToggleCo2?: () => void;
  onApplyRecipe?: (recipe: CustomControlRecipe) => void;
  onOptimizeForStage?: () => void;
}

const DRIP_OPTIONS: Array<{ id: DripMode; label: string }> = [
  { id: 'on', label: 'On' },
  { id: 'auto', label: 'Auto' },
  { id: 'off', label: 'Off' },
];

const FERTIGATION_OPTIONS: Array<{ id: FertigationMode; label: string }> = [
  { id: 'auto', label: 'Stage Auto' },
  { id: 'feed', label: 'Feed EC' },
  { id: 'flush', label: 'Flush' },
];

const SEASON_OPTIONS: Array<{ id: SeasonId; label: string }> = [
  { id: 'spring', label: 'Spring' },
  { id: 'summer', label: 'Summer' },
  { id: 'winter', label: 'Winter' },
];

const SOIL_OPTIONS: Array<{ id: SoilTypeId; label: string }> = [
  { id: 'sandy-loam', label: 'Sandy' },
  { id: 'silty-loam', label: 'Silty' },
  { id: 'clay-loam', label: 'Clay' },
];

export function LabControlsCard({
  unitCode,
  simState,
  physics,
  section = 'all',
  baseline = null,
  onToggleBaseline,
  onDripModeChange,
  onTogglePulseIrrigation,
  onAutoMadChange,
  onFertigationModeChange,
  onTargetEcChange,
  onRefillCistern,
  onSeasonChange,
  onSoilChange,
  onFlowChange,
  onDepthChange,
  onToggleSensors,
  onToggleRoots,
  onApplyScenario,
  onResetLab,
  onToggleAutoClimate,
  onToggleVent,
  onToggleShade,
  onToggleFan,
  onToggleFogger,
  onToggleGrowLight,
  onToggleHaf,
  onToggleCo2,
  onApplyRecipe,
  onOptimizeForStage,
}: LabControlsCardProps) {
  const [chartTab, setChartTab] = useState<AnalyticsChartTab>('moisture');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [expandModalOpen, setExpandModalOpen] = useState(false);
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});
  const [openGroups, setOpenGroups] = useState({
    irrigation: true,
    climate: true,
    soilRecipes: false,
  });
  const [savedRecipes, setSavedRecipes] = useState<CustomControlRecipe[]>(() => {
    try {
      const raw = window.localStorage.getItem(CUSTOM_RECIPES_KEY);
      const parsed = raw ? (JSON.parse(raw) as CustomControlRecipe[]) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
    } catch {
      return [];
    }
  });
  const [recipeDraft, setRecipeDraft] = useState('');

  const toggleGroup = (k: keyof typeof openGroups) =>
    setOpenGroups((prev) => ({ ...prev, [k]: !prev[k] }));

  const toggleSeries = (k: string) =>
    setHiddenSeries((prev) => ({ ...prev, [k]: !prev[k] }));

  const handleSaveCurrentRecipe = () => {
    const label = recipeDraft.trim() || `Preset ${savedRecipes.length + 1}`;
    const rec: CustomControlRecipe = {
      id: `user-${Date.now().toString(36)}`,
      name: label.slice(0, 24),
      dripMode: simState.dripMode,
      pulseIrrigation: simState.pulseIrrigation,
      autoMadPct: simState.autoMadPct,
      flow: simState.flow,
      fertigationMode: simState.fertigationMode,
      targetEc: simState.targetEc,
      autoClimate: simState.autoClimate,
      ventOverride: simState.ventOverride,
      shadeOverride: simState.shadeOverride,
      fanOverride: simState.fanOverride,
      foggerOverride: simState.foggerOverride,
      growLightOverride: simState.growLightOverride,
      hafOverride: simState.hafOverride,
      co2Override: simState.co2Override,
    };
    const next = [rec, ...savedRecipes].slice(0, 4);
    setSavedRecipes(next);
    setRecipeDraft('');
    try {
      window.localStorage.setItem(CUSTOM_RECIPES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleDeleteRecipe = (id: string) => {
    const next = savedRecipes.filter((r) => r.id !== id);
    setSavedRecipes(next);
    try {
      window.localStorage.setItem(CUSTOM_RECIPES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    setHoverIdx(null);
  }, [simState.modelId, simState.soilType]);
  const profile = getEffectiveSubstrateProfile(simState.soilType, simState.modelId);
  const isNft = simState.modelId === 'hydroponic-nft';
  const isStrawberry = simState.modelId === 'strawberry-cocopeat';
  const isSoilless = isNft || isStrawberry;
  const isOpenField = simState.modelId === 'open-furrow';
  const preset =
    FARM_MODEL_PRESETS.find((p) => p.id === simState.modelId) ?? FARM_MODEL_PRESETS[0];
  const calendar = CULTIVATION_PLANS[simState.modelId];
  const activeStage =
    calendar.stages.find((s) => s.id === physics.cropStage) ?? calendar.stages[0];
  const stageEc = parseStageTargetEc(activeStage.targetEc);
  const ecInRange = physics.ecDsM >= stageEc.min - 0.1 && physics.ecDsM <= stageEc.max + 0.1;

  const retentionCurve = useMemo(
    () => buildSoilRetentionCurvePoints(simState.soilType, simState.modelId),
    [simState.soilType, simState.modelId],
  );

  const csvCell = (val: string | number) => {
    if (typeof val === 'number') return String(val);
    const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportCsv = () => {
    const probes = computeProbeReadings(physics, simState);
    const rows = [
      [
        'Unit',
        'DAT_Days',
        'GDD_accum',
        'CropStage',
        'SimHours',
        'SoilType',
        'ClimateMode',
        'Weather',
        'ClimateProfile',
        'SolarHour',
        'SolarElevation_deg',
        'CloudCover_Pct',
        'Wind_mS',
        'Rain_mmHr',
        'RainHarvest_L',
        'OutsideTemp_C',
        'Temp_C',
        'PadSideTemp_C',
        'FanSideTemp_C',
        'DewPoint_C',
        'RH_Pct',
        'VPD_kPa',
        'PAR_umol',
        'DLI_molSqM',
        'CO2_ppm',
        'CO2_Dosing',
        'HAF_Fans',
        'ThermalBlanket',
        'LED_GrowLight',
        'Kc',
        'LAI',
        'Biomass_kgSqM',
        'DripMode',
        'PulseMode',
        'PulsePhase',
        'AutoTrigger_VWC',
        'FertigationMode',
        'TargetEC_dSm',
        'ValveActive',
        'DripFlow_LH',
        'SliceDepth_CM',
        'TopsoilVWC_Pct',
        'LoamVWC_Pct',
        'SubsoilVWC_Pct',
        'MatricPotential_kPa',
        'RootEC_dSm',
        'Infiltration_mmHr',
        'ETc_mmHr',
        'Drainage_mmHr',
        'LeachedNitrate_g',
        'Efficiency_Pct',
        'RootO2_Pct',
        'Root_pH',
        'Photosynthesis_umol',
        'CalciumFlow',
        'Condensation_gHr',
        'ProbeID',
        'ProbeZone',
        'ProbeVWC_Pct',
        'ProbeMatric_kPa',
        'ProbeEC_dSm',
      ].join(','),
      ...probes.map((p) =>
        [
          unitCode,
          Math.round(physics.daysAfterTransplant),
          physics.gddAccum,
          physics.cropStageLabel,
          physics.simHours.toFixed(2),
          isNft ? 'Soilless NFT' : profile.name,
          simState.climateMode,
          simState.weatherId,
          simState.climateProfileId,
          physics.climate.solarHour,
          physics.climate.solarElevationDeg,
          physics.climate.cloudCoverPct,
          physics.climate.windMs,
          physics.climate.rainMmHr,
          physics.rainHarvestLiters,
          physics.climate.outsideTempC,
          physics.climate.tempC,
          physics.climate.padSideTempC,
          physics.climate.fanSideTempC,
          physics.climate.dewPointC,
          physics.climate.rhPct,
          physics.climate.vpdKpa,
          physics.climate.parUmol,
          physics.climate.dliMolSqM,
          physics.climate.co2Ppm,
          physics.climate.co2DosingActive ? 'ON' : 'OFF',
          physics.climate.hafActive ? 'ON' : 'OFF',
          physics.climate.thermalBlanketActive ? 'ON' : 'OFF',
          physics.climate.growLightActive ? 'ON' : 'OFF',
          physics.activeKc,
          physics.lai,
          physics.biomassKgSqM,
          simState.dripMode,
          simState.pulseIrrigation ? 'ON' : 'OFF',
          physics.pulsePhase,
          physics.autoTriggerVwc,
          simState.fertigationMode,
          physics.activeTargetEc,
          physics.irrigationActive ? 'ON' : 'OFF',
          simState.flow.toFixed(1),
          simState.depth,
          physics.topsoilVwc,
          physics.loamVwc,
          physics.subsoilVwc,
          physics.matricKpa,
          physics.ecDsM,
          physics.infiltrationMmHr,
          physics.etMmHr,
          physics.drainageMmHr,
          physics.leachedNitrateG,
          physics.efficiencyPct,
          physics.rootOxygenPct,
          physics.rootPh,
          physics.photosynthesisUmol,
          physics.calciumStatus,
          physics.climate.condensationGhr,
          p.id,
          p.zone,
          p.moisturePct,
          p.matricKpa,
          p.ecDsM,
        ]
          .map(csvCell)
          .join(','),
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `krushi-gurukul-${unitCode.toLowerCase().replace(/\s+/g, '-')}-data.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportHistoryCsv = () => {
    const header = [
      'SimHour',
      'TopsoilVWC_Pct',
      'RootZoneVWC_Pct',
      'SubsoilVWC_Pct',
      'Infiltration_mmHr',
      'ETc_mmHr',
      'Drainage_mmHr',
      'EC_dSm',
      'Photosynthesis_umol',
      'PAR_umol',
      'NitrateLost_g',
      'InsideTemp_C',
      'OutsideTemp_C',
      'RH_Pct',
      'VPD_kPa',
    ].join(',');
    const rows = physics.history.map((h, i) => {
      const c = physics.climateHistory[Math.min(i, Math.max(0, physics.climateHistory.length - 1))];
      return [
        h.t.toFixed(2),
        h.top,
        h.loam,
        h.sub,
        h.infil ?? 0,
        h.et ?? 0,
        h.drain ?? 0,
        h.ec ?? physics.ecDsM,
        h.photo ?? physics.photosynthesisUmol,
        h.par ?? c?.parUmol ?? physics.climate.parUmol,
        h.nitrateG ?? 0,
        c?.tempC ?? physics.climate.tempC,
        c?.outsideTempC ?? physics.climate.outsideTempC,
        c?.rhPct ?? physics.climate.rhPct,
        c?.vpdKpa ?? physics.climate.vpdKpa,
      ]
        .map(csvCell)
        .join(',');
    });
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `krushi-gurukul-${unitCode.toLowerCase().replace(/\s+/g, '-')}-history.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const horizonRows = isNft
    ? [
        { label: 'Supply Film', vwc: physics.topsoilVwc },
        { label: 'Root Mat', vwc: physics.loamVwc },
        { label: 'Return Sump', vwc: physics.subsoilVwc },
      ]
    : isStrawberry
      ? [
          { label: 'Upper Coir', vwc: physics.topsoilVwc },
          { label: 'Crown Slab', vwc: physics.loamVwc },
          { label: 'Drain Zone', vwc: physics.subsoilVwc },
        ]
      : [
          { label: 'Topsoil', vwc: physics.topsoilVwc },
          { label: 'Root Zone', vwc: physics.loamVwc },
          { label: 'Subsoil', vwc: physics.subsoilVwc },
        ];

  const liveActionAlert = getLiveActionAlert(physics, simState);

  const pts = physics.history;
  const maxY = isStrawberry ? 86 : 55;
  const minY = isStrawberry ? 15 : 5;
  const chartW = 280;
  const chartH = 78;
  const toY = (val: number) => {
    const clamped = Math.max(minY, Math.min(maxY, val));
    return chartH - ((clamped - minY) / (maxY - minY)) * chartH;
  };
  const buildSeriesPath = <T,>(arr: T[], pick: (p: T) => number) => {
    if (arr.length === 0) return '';
    if (arr.length === 1) {
      const y = pick(arr[0]).toFixed(1);
      return `M0,${y} L${chartW},${y}`;
    }
    return arr
      .map((p, idx) => {
        const x = (idx / (arr.length - 1)) * chartW;
        const y = pick(p);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };
  const buildTimeAlignedPath = <T extends { t: number }>(
    arr: T[],
    pick: (p: T) => number,
    domainSpan?: number,
  ) => {
    if (arr.length === 0) return '';
    if (arr.length === 1) {
      const y = pick(arr[0]).toFixed(1);
      return `M0,${y} L${chartW},${y}`;
    }
    const t0 = arr[0].t;
    const span = Math.max(0.01, domainSpan ?? arr[arr.length - 1].t - t0);
    return arr
      .map((p, idx) => {
        const x = Math.max(0, Math.min(chartW, ((p.t - t0) / span) * chartW));
        const y = pick(p);
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };
  const liveSpan = pts.length > 1 ? pts[pts.length - 1].t - pts[0].t : 0;
  const basePts = baseline?.historySnapshot ?? [];
  const baseSpan = basePts.length > 1 ? basePts[basePts.length - 1].t - basePts[0].t : 0;
  const sharedTimeSpan = baseline ? Math.max(0.12, liveSpan, baseSpan) : undefined;
  const fcY = toY(profile.fcPct);
  const pwpY = toY(profile.pwpPct);
  const startT = pts.length > 0 ? pts[0].t : 0;
  const endT = pts.length > 0 ? pts[pts.length - 1].t : 0;

  const cPts = physics.climateHistory ?? [];
  const toTempY = (val: number) => {
    const clamped = Math.max(10, Math.min(44, val));
    return chartH - ((clamped - 10) / 34) * chartH;
  };
  const toVpdY = (val: number) => {
    const clamped = Math.max(0, Math.min(2.4, val));
    return chartH - (clamped / 2.4) * chartH;
  };

  // Water Balance chart scale
  const maxFlux = Math.max(
    2.4,
    ...pts.map((p) => Math.max(p.infil ?? 0, p.et ?? 0, p.drain ?? 0)),
    ...(baseline?.historySnapshot ?? []).map((p) => p.drain ?? 0),
  );
  const toFluxY = (val: number) => {
    const clamped = Math.max(0, Math.min(maxFlux, val));
    return chartH - (clamped / maxFlux) * (chartH - 4);
  };

  // van Genuchten Retention Curve mapping (log10 suction 0.8..220 kPa -> x)
  const minLogKpa = Math.log10(0.8);
  const maxLogKpa = Math.log10(220);
  const toCurveX = (kpaAbs: number) => {
    const clamped = Math.max(0.8, Math.min(220, kpaAbs));
    return ((Math.log10(clamped) - minLogKpa) / (maxLogKpa - minLogKpa)) * chartW;
  };
  const retentionPath =
    retentionCurve.length === 0
      ? ''
      : retentionCurve
          .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${toCurveX(pt.kpaAbs).toFixed(1)},${toY(pt.vwcPct).toFixed(1)}`)
          .join(' ');
  const opKpaAbs = Math.max(0.8, Math.min(220, Math.abs(physics.matricKpa)));
  const opCurveX = toCurveX(opKpaAbs);
  const opCurveY = toY(physics.loamVwc);

  // Hover helpers
  const activeSeriesLen =
    chartTab === 'climate'
      ? cPts.length
      : chartTab === 'curve' && !isNft
        ? retentionCurve.length
        : pts.length;
  const clampedHover =
    hoverIdx !== null && activeSeriesLen > 0
      ? Math.max(0, Math.min(activeSeriesLen - 1, hoverIdx))
      : null;
  const hoverX =
    clampedHover !== null && activeSeriesLen > 1
      ? (clampedHover / (activeSeriesLen - 1)) * chartW
      : chartW / 2;

  const hoverHistoryPt = clampedHover !== null && pts[clampedHover] ? pts[clampedHover] : null;
  const hoverClimatePt = clampedHover !== null && cPts[clampedHover] ? cPts[clampedHover] : null;
  const hoverCurvePt =
    clampedHover !== null && retentionCurve[clampedHover] ? retentionCurve[clampedHover] : null;

  const handleSvgMouseMove = (len: number) => (e: React.MouseEvent<SVGSVGElement>) => {
    if (len <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverIdx(Math.round(frac * (len - 1)));
  };

  // NFT Photosynthesis & PAR scale (includes negative nighttime respiration)
  const minPhoto = -2.5;
  const maxPhoto = 32;
  const toPhotoY = (val: number) => {
    const clamped = Math.max(minPhoto, Math.min(maxPhoto, val));
    return chartH - ((clamped - minPhoto) / (maxPhoto - minPhoto)) * (chartH - 4) - 2;
  };
  const photoZeroY = toPhotoY(0);
  const toParY = (val: number) => chartH - (Math.max(0, Math.min(1150, val)) / 1150) * (chartH - 4);

  const netKw = Number((physics.solarKw - physics.powerDrawKw).toFixed(2));
  const effDelta = baseline ? physics.efficiencyPct - baseline.efficiencyPct : 0;
  const nitrateDelta = baseline
    ? Number((physics.leachedNitrateG - baseline.leachedNitrateG).toFixed(2))
    : 0;

  const showControls = section === 'controls' || section === 'all';
  const showCharts = section === 'charts' || section === 'all';

  const valveStatusText =
    physics.pulsePhase === 'pulse-on'
      ? 'Pulse On'
      : physics.pulsePhase === 'pulse-soak'
        ? 'Soaking'
        : physics.irrigationActive
          ? 'Running'
          : 'Paused';

  return (
    <div className="flex flex-col gap-3.5">
      {/* Live Actionable Directive */}
      <p
        className={`font-body text-body-md leading-relaxed tabular-nums ${
          liveActionAlert.tone === 'accent'
            ? 'text-accent'
            : liveActionAlert.tone === 'secondary'
              ? 'text-light-secondary'
              : 'text-light-on-surface-variant'
        }`}
      >
        {liveActionAlert.text}
      </p>

      {showControls && (
        <>
          {/* Accordion 1: Irrigation & Fertigation */}
          <section className="pt-2.5 border-t border-light-outline-variant flex flex-col gap-2">
            <button
              type="button"
              onClick={() => toggleGroup('irrigation')}
              className="flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div className="flex flex-col">
                <span className="font-label text-label-md text-light-on-surface">
                  Irrigation &amp; Fertigation
                </span>
                <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                  {valveStatusText} · {simState.flow.toFixed(1)} L/h · EC {physics.activeTargetEc}
                </span>
              </div>
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                {openGroups.irrigation ? 'expand_less' : 'expand_more'}
              </span>
            </button>

            {openGroups.irrigation && (
              <div className="flex flex-col gap-2.5 pt-1">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {isNft ? 'Nutrient Pump' : 'Watering Mode'}
                    </span>
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        physics.pulsePhase === 'pulse-soak'
                          ? 'text-light-secondary'
                          : 'text-light-primary'
                      }`}
                    >
                      {valveStatusText}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label="Watering mode"
                    className="ui-segment grid grid-cols-3 gap-1"
                  >
                    {DRIP_OPTIONS.map((opt) => {
                      const active = simState.dripMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onDripModeChange(opt.id)}
                          className={`ui-btn py-1.5 text-label-sm ${
                            active ? 'ui-btn-primary' : 'ui-btn-ghost'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      aria-pressed={simState.pulseIrrigation}
                      onClick={onTogglePulseIrrigation}
                      title="Cycles emitters 10m ON / 20m SOAK to cut deep drainage"
                      className={`ui-btn px-2.5 py-1 text-label-sm ${
                        simState.pulseIrrigation
                          ? 'ui-btn-subtle'
                          : 'ui-btn-surface text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      Pulse 10/20m: {simState.pulseIrrigation ? 'ON' : 'OFF'}
                    </button>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {simState.dripMode === 'auto'
                        ? `Trig ${physics.autoTriggerVwc}%`
                        : simState.pulseIrrigation
                          ? 'Low-drain cycle'
                          : 'Steady flow'}
                    </span>
                  </div>
                </div>

                {simState.dripMode === 'auto' && (
                  <label className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Auto Trigger (ideal 40–60%)
                      </span>
                      <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                        {simState.autoMadPct}% ({physics.autoTriggerVwc}% VWC)
                      </span>
                    </div>
                    <div className="relative flex items-center">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute h-1.5 rounded-full bg-light-primary/25"
                        style={{ left: '18%', width: '36%' }}
                      />
                      <input
                        type="range"
                        min={30}
                        max={85}
                        step={5}
                        value={simState.autoMadPct}
                        onChange={(e) => onAutoMadChange(Number(e.target.value))}
                        className="agri-slider w-full cursor-pointer relative z-10"
                      />
                    </div>
                  </label>
                )}

                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Flow Rate (ideal 1.6–2.8)
                    </span>
                    <span
                      id="flow-val"
                      className="font-mono text-mono-sm text-light-primary tabular-nums"
                    >
                      {simState.flow.toFixed(1)} L/hr
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute h-1.5 rounded-full bg-light-primary/25"
                      style={{ left: '24%', width: '27%' }}
                    />
                    <input
                      id="flow-slider"
                      type="range"
                      min={5}
                      max={50}
                      value={Math.round(simState.flow * 10)}
                      onChange={(e) => onFlowChange(Number(e.target.value) / 10)}
                      className="agri-slider w-full cursor-pointer relative z-10"
                    />
                  </div>
                </label>

                <div className="flex flex-col gap-1.5 pt-1.5 border-t border-light-outline-variant/60">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Fertigation &amp; EC
                    </span>
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        simState.fertigationMode === 'flush'
                          ? 'text-light-primary'
                          : ecInRange
                            ? 'text-light-on-surface'
                            : 'text-accent'
                      }`}
                    >
                      {simState.fertigationMode === 'flush'
                        ? '0.35 Flush'
                        : `Target ${physics.activeTargetEc} dS/m`}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label="Fertigation mode"
                    className="ui-segment grid grid-cols-3 gap-1"
                  >
                    {FERTIGATION_OPTIONS.map((opt) => {
                      const active = simState.fertigationMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onFertigationModeChange(opt.id)}
                          className={`ui-btn py-1 text-label-sm ${
                            active
                              ? opt.id === 'flush'
                                ? 'ui-btn-amber'
                                : 'ui-btn-primary'
                              : 'ui-btn-ghost'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {simState.fertigationMode !== 'flush' && (
                    <label className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Dose EC (stage {activeStage.targetEc})
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {simState.targetEc.toFixed(1)} dS/m
                        </span>
                      </div>
                      <div className="relative flex items-center">
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute h-1.5 rounded-full bg-light-primary/25"
                          style={{
                            left: `${Math.max(0, Math.min(92, ((stageEc.min - 0.8) / 2.4) * 100))}%`,
                            width: `${Math.max(6, Math.min(60, ((stageEc.max - stageEc.min) / 2.4) * 100))}%`,
                          }}
                        />
                        <input
                          type="range"
                          min={8}
                          max={32}
                          step={1}
                          value={Math.round(simState.targetEc * 10)}
                          onChange={(e) => onTargetEcChange(Number(e.target.value) / 10)}
                          className="agri-slider w-full cursor-pointer relative z-10"
                        />
                      </div>
                    </label>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Accordion 2: Direct Climate & Polyhouse Actuators */}
          <section className="pt-2.5 border-t border-light-outline-variant flex flex-col gap-2">
            <button
              type="button"
              onClick={() => toggleGroup('climate')}
              className="flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div className="flex flex-col">
                <span className="font-label text-label-md text-light-on-surface">
                  Climate &amp; Actuators
                </span>
                <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                  {simState.autoClimate ? 'Auto' : 'Manual'} · {physics.climate.tempC}°C · VPD{' '}
                  {physics.climate.vpdKpa}
                </span>
              </div>
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                {openGroups.climate ? 'expand_less' : 'expand_more'}
              </span>
            </button>

            {openGroups.climate && (
              <div className="flex flex-col gap-2 pt-1">
                {!isOpenField && onToggleAutoClimate && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        Climate Controller
                      </span>
                      <button
                        type="button"
                        aria-pressed={simState.autoClimate}
                        onClick={onToggleAutoClimate}
                        className={`ui-btn px-2.5 py-1 text-label-sm ${
                          simState.autoClimate ? 'ui-btn-primary' : 'ui-btn-amber'
                        }`}
                      >
                        {simState.autoClimate ? 'Auto Setpoint' : 'Manual Override'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { label: 'Roof Vent', active: physics.climate.ventOpen, onClick: onToggleVent },
                        { label: 'Shade Net', active: physics.climate.shadeActive, onClick: onToggleShade },
                        { label: 'Fans & Pad', active: physics.climate.fansActive, onClick: onToggleFan },
                        { label: 'Fogger Mist', active: physics.climate.foggerActive, onClick: onToggleFogger },
                        { label: 'Grow LEDs', active: physics.climate.growLightActive, onClick: onToggleGrowLight },
                        { label: 'HAF Stir', active: physics.climate.hafActive, onClick: onToggleHaf },
                        { label: 'CO₂ Dosing', active: physics.climate.co2DosingActive, onClick: onToggleCo2 },
                      ].map((act) => (
                        <button
                          key={act.label}
                          type="button"
                          aria-pressed={act.active}
                          onClick={act.onClick}
                          className={`ui-btn px-2 py-1.5 text-label-sm justify-between ${
                            act.active
                              ? 'ui-btn-subtle'
                              : 'ui-btn-surface text-light-on-surface-variant hover:text-light-on-surface'
                          }`}
                        >
                          <span className="truncate">{act.label}</span>
                          <span className="font-mono text-[10px]">
                            {act.active ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Season
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      Sun {physics.climate.solarElevationDeg}°
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label="Solar season"
                    className="ui-segment grid grid-cols-3 gap-1"
                  >
                    {SEASON_OPTIONS.map((opt) => {
                      const active = simState.seasonId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSeasonChange(opt.id)}
                          className={`ui-btn py-1.5 text-label-sm ${
                            active ? 'ui-btn-amber' : 'ui-btn-ghost'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Accordion 3: Soil, Recipes & Stress Scenarios */}
          <section className="pt-2.5 border-t border-light-outline-variant flex flex-col gap-2">
            <button
              type="button"
              onClick={() => toggleGroup('soilRecipes')}
              className="flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div className="flex flex-col">
                <span className="font-label text-label-md text-light-on-surface">
                  Soil, Recipes &amp; Scenarios
                </span>
                <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                  {isNft
                    ? 'Soilless NFT'
                    : isStrawberry
                      ? 'Buffered Coco-Peat · 18 cm slab'
                      : `${profile.name} · ${simState.depth} cm`}
                </span>
              </div>
              <span className="material-symbols-outlined text-[18px] text-light-on-surface-variant">
                {openGroups.soilRecipes ? 'expand_less' : 'expand_more'}
              </span>
            </button>

            {openGroups.soilRecipes && (
              <div className="flex flex-col gap-2.5 pt-1">
                {!isSoilless && (
                  <>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Soil Texture
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          FC {profile.fcPct}%
                        </span>
                      </div>
                      <div
                        role="group"
                        aria-label="Soil type"
                        className="ui-segment grid grid-cols-3 gap-1"
                      >
                        {SOIL_OPTIONS.map((opt) => {
                          const active = simState.soilType === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onSoilChange(opt.id)}
                              className={`ui-btn py-1.5 text-label-sm ${
                                active ? 'ui-btn-primary' : 'ui-btn-ghost'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          Cutaway Depth
                        </span>
                        <span
                          id="depth-val"
                          className="font-mono text-mono-sm text-light-primary tabular-nums"
                        >
                          {simState.depth} cm
                        </span>
                      </div>
                      <input
                        id="depth-slider"
                        type="range"
                        min={15}
                        max={60}
                        value={simState.depth}
                        onChange={(e) => onDepthChange(Number(e.target.value))}
                        className="agri-slider w-full cursor-pointer"
                      />
                    </label>
                  </>
                )}

                {/* 1-Click Stage Optimizer & Custom Recipes */}
                {onOptimizeForStage && (
                  <button
                    type="button"
                    onClick={onOptimizeForStage}
                    className="ui-btn ui-btn-primary w-full py-1.5 px-2.5 text-label-sm"
                  >
                    Optimize Settings for {physics.cropStageLabel}
                  </button>
                )}

                {onApplyRecipe && (
                  <div className="flex flex-col gap-1.5 pt-1 border-t border-light-outline-variant/60">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Agronomy Recipes
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {BUILTIN_CONTROL_RECIPES.map((rec) => (
                        <button
                          key={rec.id}
                          type="button"
                          onClick={() => onApplyRecipe(rec)}
                          className="ui-btn ui-btn-surface px-2 py-1 text-[11px] hover:text-light-primary"
                        >
                          {rec.name}
                        </button>
                      ))}
                      {savedRecipes.map((rec) => (
                        <div key={rec.id} className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onApplyRecipe(rec)}
                            className="ui-btn ui-btn-subtle px-2 py-1 text-[11px]"
                          >
                            {rec.name}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete recipe ${rec.name}`}
                            onClick={() => handleDeleteRecipe(rec.id)}
                            className="ui-btn ui-btn-ghost px-1 py-1 text-[11px] hover:text-accent"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={recipeDraft}
                        onChange={(e) => setRecipeDraft(e.target.value)}
                        placeholder="Save current setup as..."
                        maxLength={24}
                        className="flex-1 min-w-0 px-2.5 py-1 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-[12px] text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleSaveCurrentRecipe}
                        className="ui-btn ui-btn-surface px-2.5 py-1 text-label-sm"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-1.5 pt-1 border-t border-light-outline-variant/60">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Stress Scenarios
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onApplyScenario('heatwave')}
                      className="ui-btn ui-btn-surface px-2.5 py-1.5 text-label-sm text-light-on-surface-variant hover:text-light-secondary"
                    >
                      Heatwave
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyScenario('storm')}
                      className="ui-btn ui-btn-surface px-2.5 py-1.5 text-label-sm text-light-on-surface-variant hover:text-light-primary"
                    >
                      Rainy Storm
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyScenario('leaching')}
                      className="ui-btn ui-btn-surface px-2.5 py-1.5 text-label-sm text-light-on-surface-variant hover:text-light-secondary"
                    >
                      Over-Water
                    </button>
                    <button
                      type="button"
                      onClick={() => onApplyScenario('winter-night')}
                      className="ui-btn ui-btn-surface px-2.5 py-1.5 text-label-sm text-light-on-surface-variant hover:text-light-primary"
                    >
                      Cold Night
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Footer Quick Actions: Sensors, Roots, Tank Refill, CSV & Reset */}
          <div className="flex flex-col gap-2 pt-2.5 border-t border-light-outline-variant">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    id="toggle-sensors"
                    type="checkbox"
                    checked={simState.showSensors}
                    onChange={(e) => onToggleSensors(e.target.checked)}
                    className="rounded-sm border-light-outline-variant bg-light-surface-container-low text-light-primary accent-light-primary focus:ring-light-primary cursor-pointer"
                  />
                  <span className="font-label text-label-sm text-light-on-surface">Sensors</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    id="toggle-roots"
                    type="checkbox"
                    checked={simState.showRoots}
                    onChange={(e) => onToggleRoots(e.target.checked)}
                    className="rounded-sm border-light-outline-variant bg-light-surface-container-low text-light-primary accent-light-primary focus:ring-light-primary cursor-pointer"
                  />
                  <span className="font-label text-label-sm text-light-on-surface">Roots</span>
                </label>
              </div>
              <button
                type="button"
                onClick={onResetLab}
                className="ui-btn ui-btn-ghost px-2 py-0.5 text-label-sm hover:text-light-secondary"
              >
                Reset Lab
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onRefillCistern}
                title={`Exterior Rain Tank: ${physics.cisternLevelPct}% — click to refill`}
                className="ui-btn ui-btn-surface px-2.5 py-1.5 text-label-sm hover:text-light-primary tabular-nums"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  water_drop
                </span>
                <span>Tank {Math.round(physics.cisternLevelPct)}%</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                title="Download current probe & sensor snapshot as CSV"
                className="ui-btn ui-btn-surface px-2.5 py-1.5 text-label-sm hover:text-light-primary"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  download
                </span>
                <span>Snapshot CSV</span>
              </button>
            </div>
          </div>
        </>
      )}

      {showCharts && (
        <>
          {/* 6-Tab Analytics Switcher + Pin & Expand Modal */}
          <div className="flex flex-col gap-2 pt-3 border-t border-light-outline-variant">
            <div className="flex items-center justify-between gap-1.5">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Analytics View
              </span>
              <div className="flex items-center gap-1">
                {onToggleBaseline && (
                  <button
                    type="button"
                    onClick={onToggleBaseline}
                    title="Pin current run as dashed ghost overlay"
                    className={`ui-btn px-2 py-1 text-[11px] ${
                      baseline ? 'ui-btn-subtle' : 'ui-btn-surface text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {baseline ? 'Clear Pin' : 'Pin'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setExpandModalOpen(true)}
                  title="Open full-size interactive analytics chart"
                  className="ui-btn ui-btn-surface px-2 py-1 text-[11px] hover:text-light-primary"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    open_in_full
                  </span>
                  <span>Expand</span>
                </button>
              </div>
            </div>

            <div
              role="group"
              aria-label="Chart dataset"
              className="ui-segment grid grid-cols-3 gap-1"
            >
              {(
                [
                  { id: 'moisture', label: 'Moisture' },
                  { id: 'climate', label: 'Climate' },
                  { id: 'vpd', label: 'VPD Map' },
                  { id: 'balance', label: 'Flux' },
                  { id: 'light', label: 'Light / CO₂' },
                  { id: 'curve', label: isNft ? 'Photo' : 'pF Curve' },
                ] as const
              ).map((tab) => {
                const active = chartTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setChartTab(tab.id);
                      setHoverIdx(null);
                    }}
                    className={`ui-btn py-1 text-[11px] ${
                      active
                        ? tab.id === 'climate' || tab.id === 'vpd'
                          ? 'ui-btn-amber'
                          : 'ui-btn-primary'
                        : 'ui-btn-ghost'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {baseline && (
            <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1 tabular-nums">
              <div className="flex items-center justify-between gap-2 font-mono text-mono-sm">
                <span className="text-light-on-surface-variant truncate">vs {baseline.label}</span>
                <span className={effDelta >= 0 ? 'text-light-primary' : 'text-accent'}>
                  {effDelta >= 0 ? `+${effDelta}%` : `${effDelta}%`} eff.
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 font-mono text-mono-sm text-light-on-surface-variant">
                <span>
                  VWC: {baseline.loamVwc}% → {physics.loamVwc}%
                </span>
                <span className={nitrateDelta <= 0 ? 'text-light-primary' : 'text-accent'}>
                  {nitrateDelta <= 0 ? `${nitrateDelta}g` : `+${nitrateDelta}g`} N
                </span>
              </div>
            </div>
          )}

          {chartTab === 'moisture' && (
            <>
              {/* Moisture by Layer */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
                  <span className="font-label text-label-md text-light-on-surface">
                    {isNft ? 'Channel Moisture' : 'Moisture by Layer'}
                  </span>
                  <span className="text-light-primary">{physics.efficiencyPct}% efficient</span>
                </div>
                <div className="flex flex-col gap-2">
                  {horizonRows.map((row) => {
                    const denom = isNft ? 46 : profile.satPct;
                    const barPct = Math.max(0, Math.min(100, Math.round((row.vwc / denom) * 100)));
                    const fcLinePct = Math.round((profile.fcPct / denom) * 100);
                    return (
                      <div key={row.label} className="flex items-center gap-3">
                        <span className="w-24 font-body text-body-md text-light-on-surface-variant shrink-0">
                          {row.label}
                        </span>
                        <div className="relative flex-1 h-2 rounded-sm bg-light-surface-container-high overflow-hidden">
                          <div
                            className={`h-full transition-all duration-150 ${
                              !isNft && row.vwc > profile.fcPct + 3
                                ? 'bg-light-secondary'
                                : 'bg-light-primary'
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                          {!isNft && (
                            <div
                              title={`Ideal Moisture (${profile.fcPct}%)`}
                              className="absolute top-0 bottom-0 w-0.5 bg-light-on-surface opacity-70"
                              style={{ left: `${fcLinePct}%` }}
                            />
                          )}
                        </div>
                        <span className="w-12 text-right font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {row.vwc}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Live Moisture Trend Chart with Crosshair & Baseline Ghost */}
              <div className="flex flex-col gap-2 pt-3 border-t border-light-outline-variant">
                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="font-label text-label-md text-light-on-surface">
                    Moisture Over Time
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    {hoverHistoryPt
                      ? `${hoverHistoryPt.t.toFixed(1)}h · ${hoverHistoryPt.loam}%`
                      : `${startT.toFixed(1)}–${endT.toFixed(1)} hrs`}
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full h-20 overflow-visible cursor-crosshair"
                  role="img"
                  aria-label="Live soil moisture trend chart"
                  onMouseLeave={() => setHoverIdx(null)}
                  onMouseMove={handleSvgMouseMove(pts.length)}
                >
                  {!isNft && (
                    <>
                      <line
                        x1={0}
                        y1={fcY}
                        x2={chartW}
                        y2={fcY}
                        stroke="#5EEAD4"
                        strokeOpacity={0.35}
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                      <line
                        x1={0}
                        y1={pwpY}
                        x2={chartW}
                        y2={pwpY}
                        stroke="#FB923C"
                        strokeOpacity={0.35}
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                    </>
                  )}
                  {baseline && basePts.length > 0 && (
                    <path
                      d={buildTimeAlignedPath(basePts, (p) => toY(p.loam), sharedTimeSpan)}
                      fill="none"
                      stroke="#A7C4B5"
                      strokeOpacity={0.55}
                      strokeDasharray="4 3"
                      strokeWidth={1.3}
                    />
                  )}
                  {!hiddenSeries.sub && (
                    <path
                      d={buildTimeAlignedPath(pts, (p) => toY(p.sub), sharedTimeSpan)}
                      fill="none"
                      stroke="#6E8A7B"
                      strokeWidth={1.5}
                    />
                  )}
                  {!hiddenSeries.top && (
                    <path
                      d={buildTimeAlignedPath(pts, (p) => toY(p.top), sharedTimeSpan)}
                      fill="none"
                      stroke="#FB923C"
                      strokeWidth={1.5}
                    />
                  )}
                  {!hiddenSeries.loam && (
                    <path
                      d={buildTimeAlignedPath(pts, (p) => toY(p.loam), sharedTimeSpan)}
                      fill="none"
                      stroke="#5EEAD4"
                      strokeWidth={2}
                    />
                  )}
                  {hoverHistoryPt && (
                    <g>
                      <line
                        x1={hoverX}
                        y1={0}
                        x2={hoverX}
                        y2={chartH}
                        stroke="#ECFDF5"
                        strokeOpacity={0.35}
                        strokeWidth={1}
                      />
                      {!hiddenSeries.top && <circle cx={hoverX} cy={toY(hoverHistoryPt.top)} r={2.6} fill="#FB923C" />}
                      {!hiddenSeries.loam && <circle cx={hoverX} cy={toY(hoverHistoryPt.loam)} r={3.2} fill="#5EEAD4" />}
                    </g>
                  )}
                </svg>
                <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {hoverHistoryPt ? (
                    <span>
                      T {hoverHistoryPt.top}% · R {hoverHistoryPt.loam}% · S {hoverHistoryPt.sub}%
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSeries('loam')}
                        className={`cursor-pointer ${hiddenSeries.loam ? 'opacity-40 line-through' : 'text-[#5EEAD4]'}`}
                      >
                        — Root
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSeries('top')}
                        className={`cursor-pointer ${hiddenSeries.top ? 'opacity-40 line-through' : 'text-[#FB923C]'}`}
                      >
                        — {isNft ? 'Film' : 'Top'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSeries('sub')}
                        className={`cursor-pointer ${hiddenSeries.sub ? 'opacity-40 line-through' : 'text-[#6E8A7B]'}`}
                      >
                        — {isNft ? 'Sump' : 'Sub'}
                      </button>
                    </span>
                  )}
                  <span>
                    {baseline ? '-- Pin · ' : ''}
                    {isNft ? `EC ${physics.ecDsM}` : `FC ${profile.fcPct}%`}
                  </span>
                </div>
              </div>
            </>
          )}

          {chartTab === 'climate' && (
            <>
              {/* Live Temp & VPD Chart with Hover Crosshair */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="font-label text-label-md text-light-on-surface">
                    Temp &amp; VPD
                  </span>
                  <span className="font-mono text-mono-sm text-light-secondary">
                    {hoverClimatePt
                      ? `${hoverClimatePt.t.toFixed(1)}h · ${hoverClimatePt.tempC}°C · ${hoverClimatePt.vpdKpa} kPa`
                      : `${physics.climate.tempC}°C · ${physics.climate.vpdKpa} kPa`}
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full h-20 overflow-visible cursor-crosshair"
                  role="img"
                  aria-label="Live greenhouse temperature and VPD trend chart"
                  onMouseLeave={() => setHoverIdx(null)}
                  onMouseMove={handleSvgMouseMove(cPts.length)}
                >
                  <rect
                    x={0}
                    y={toVpdY(1.2)}
                    width={chartW}
                    height={Math.max(2, toVpdY(0.7) - toVpdY(1.2))}
                    fill="#5EEAD4"
                    fillOpacity={0.1}
                  />
                  <path
                    d={buildSeriesPath(cPts, (p) => toTempY(p.outsideTempC))}
                    fill="none"
                    stroke="#6E8A7B"
                    strokeDasharray="3 3"
                    strokeWidth={1.4}
                  />
                  <path
                    d={buildSeriesPath(cPts, (p) => toTempY(p.tempC))}
                    fill="none"
                    stroke="#FB923C"
                    strokeWidth={2}
                  />
                  <path
                    d={buildSeriesPath(cPts, (p) => toVpdY(p.vpdKpa))}
                    fill="none"
                    stroke="#5EEAD4"
                    strokeWidth={1.8}
                  />
                  {hoverClimatePt && (
                    <g>
                      <line
                        x1={hoverX}
                        y1={0}
                        x2={hoverX}
                        y2={chartH}
                        stroke="#ECFDF5"
                        strokeOpacity={0.35}
                        strokeWidth={1}
                      />
                      <circle cx={hoverX} cy={toTempY(hoverClimatePt.tempC)} r={3} fill="#FB923C" />
                      <circle cx={hoverX} cy={toVpdY(hoverClimatePt.vpdKpa)} r={3} fill="#5EEAD4" />
                    </g>
                  )}
                </svg>
                <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {hoverClimatePt ? (
                    <span>
                      Out {hoverClimatePt.outsideTempC}°C · RH {hoverClimatePt.rhPct}%
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-[#FB923C]">— In °C</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#6E8A7B]">-- Out</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#5EEAD4]">— VPD</span>
                    </span>
                  )}
                  <span>DLI {physics.climate.dliMolSqM} · PAR {hoverClimatePt ? hoverClimatePt.parUmol : physics.climate.parUmol}</span>
                </div>
              </div>

              {/* Off-Grid Solar PV, Rainwater Harvest, DLI/GDD & Axial Microclimate */}
              <div className="flex flex-col gap-2 pt-3 border-t border-light-outline-variant tabular-nums">
                <div className="flex items-center justify-between font-mono text-mono-sm">
                  <span className="text-light-on-surface-variant">Solar PV vs Load</span>
                  <span className={netKw >= 0 ? 'text-light-primary' : 'text-light-secondary'}>
                    {physics.solarKw} / {physics.powerDrawKw} kW
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono text-mono-sm">
                  <span className="text-light-on-surface-variant">
                    {isOpenField ? 'Supply Tank' : 'Rainwater Cistern'}
                  </span>
                  <span className="text-light-primary">
                    {isOpenField
                      ? `${physics.cisternLevelPct}%`
                      : `${physics.cisternLevelPct}% (+${physics.rainHarvestLiters} L)`}
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono text-mono-sm">
                  <span className="text-light-on-surface-variant">DLI · Thermal GDD</span>
                  <span className="text-light-on-surface">
                    {physics.climate.dliMolSqM} mol/m²d · {physics.gddAccum} °C·d
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono text-mono-sm">
                  <span className="text-light-on-surface-variant">
                    {isOpenField ? 'CO₂ · Wind' : 'CO₂ · Pad→Fan °C'}
                  </span>
                  <span className="text-light-on-surface">
                    {isOpenField
                      ? `${physics.climate.co2Ppm} ppm · ${physics.climate.windMs} m/s`
                      : `${physics.climate.co2Ppm} ppm · ${physics.climate.padSideTempC}–${physics.climate.fanSideTempC}°C`}
                  </span>
                </div>
              </div>
            </>
          )}

          {chartTab === 'vpd' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <span className="font-label text-label-md text-light-on-surface">
                  Psychrometric VPD Matrix
                </span>
                <span className="font-mono text-mono-sm text-light-primary">
                  {physics.climate.tempC}°C · {physics.climate.rhPct}% · {physics.climate.vpdKpa} kPa
                </span>
              </div>
              <svg
                viewBox="0 0 280 112"
                className="w-full h-28 rounded-sm bg-light-surface-container-low border border-light-outline-variant/60"
                role="img"
                aria-label="Psychrometric VPD heatmap of temperature vs relative humidity"
              >
                {Array.from({ length: 10 }).map((_, ix) =>
                  Array.from({ length: 6 }).map((__, iy) => {
                    const t = 12 + ix * 3;
                    const rh = 94 - iy * 10.5;
                    const v = computeVpdAt(t, rh);
                    const cw = 280 / 10;
                    const ch = 112 / 6;
                    return (
                      <rect
                        key={`${ix}-${iy}`}
                        x={ix * cw + 0.5}
                        y={iy * ch + 0.5}
                        width={cw - 1}
                        height={ch - 1}
                        fill={classifyVpdColor(v)}
                        fillOpacity={0.3}
                      />
                    );
                  }),
                )}
                {cPts.length > 1 && (
                  <path
                    d={cPts
                      .map((p, i) => {
                        const x = (Math.max(0, Math.min(30, p.tempC - 10)) / 30) * 280;
                        const y = (Math.max(0, Math.min(68, 98 - p.rhPct)) / 68) * 112;
                        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="#ECFDF5"
                    strokeOpacity={0.7}
                    strokeWidth={1.3}
                  />
                )}
                {(() => {
                  const lx = (Math.max(0, Math.min(30, physics.climate.tempC - 10)) / 30) * 280;
                  const ly = (Math.max(0, Math.min(68, 98 - physics.climate.rhPct)) / 68) * 112;
                  return (
                    <g>
                      <circle cx={lx} cy={ly} r={6.5} fill="#5EEAD4" fillOpacity={0.3} />
                      <circle cx={lx} cy={ly} r={3.4} fill="#5EEAD4" stroke="#0c1310" strokeWidth={1.3} />
                    </g>
                  );
                })()}
              </svg>
              <div className="flex items-center justify-between font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                <span>10°C → 40°C (X)</span>
                <span className="text-light-primary">Green 0.8–1.25 kPa</span>
                <span>98%→30% RH</span>
              </div>
            </div>
          )}

          {chartTab === 'light' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 tabular-nums">
                <span className="font-label text-label-md text-light-on-surface">
                  Photosynthesis &amp; PAR
                </span>
                <span className="font-mono text-mono-sm text-light-primary">
                  {physics.photosynthesisUmol} µmol · {physics.climate.parUmol} PAR
                </span>
              </div>
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-20 overflow-visible cursor-crosshair"
                role="img"
                aria-label="Canopy net photosynthesis and PAR irradiance"
                onMouseLeave={() => setHoverIdx(null)}
                onMouseMove={handleSvgMouseMove(pts.length)}
              >
                <line
                  x1={0}
                  y1={photoZeroY}
                  x2={chartW}
                  y2={photoZeroY}
                  stroke="#33443A"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <path
                  d={buildSeriesPath(pts, (p) => toParY(p.par ?? physics.climate.parUmol))}
                  fill="none"
                  stroke="#FB923C"
                  strokeWidth={1.5}
                />
                <path
                  d={buildSeriesPath(pts, (p) => toPhotoY(p.photo ?? physics.photosynthesisUmol))}
                  fill="none"
                  stroke="#86EFAC"
                  strokeWidth={2}
                />
              </svg>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                  <span className="text-light-on-surface-variant">Daily Light Integral (DLI)</span>
                  <span className="text-light-primary">
                    {physics.climate.dliMolSqM} / 18 mol/m²d
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.round((physics.climate.dliMolSqM / 18) * 100))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                  <span>CO₂: {physics.climate.co2Ppm} ppm</span>
                  <span>LAI: {physics.lai}</span>
                </div>
              </div>
            </div>
          )}

          {chartTab === 'balance' && (
            <>
              {/* Water & Nutrient Flux Balance Chart */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="font-label text-label-md text-light-on-surface">
                    Water Flux (mm/h)
                  </span>
                  <span className="font-mono text-mono-sm text-light-primary">
                    {hoverHistoryPt
                      ? `${hoverHistoryPt.t.toFixed(1)}h · In ${hoverHistoryPt.infil ?? 0}`
                      : `In ${physics.infiltrationMmHr} · Drain ${physics.drainageMmHr}`}
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  className="w-full h-20 overflow-visible cursor-crosshair"
                  role="img"
                  aria-label="Infiltration, crop evapotranspiration, and deep drainage flux chart"
                  onMouseLeave={() => setHoverIdx(null)}
                  onMouseMove={handleSvgMouseMove(pts.length)}
                >
                  <line
                    x1={0}
                    y1={toFluxY(0)}
                    x2={chartW}
                    y2={toFluxY(0)}
                    stroke="#33443A"
                    strokeWidth={1}
                  />
                  {baseline && basePts.length > 0 && (
                    <path
                      d={buildTimeAlignedPath(basePts, (p) => toFluxY(p.drain ?? 0), sharedTimeSpan)}
                      fill="none"
                      stroke="#A7C4B5"
                      strokeOpacity={0.55}
                      strokeDasharray="4 3"
                      strokeWidth={1.3}
                    />
                  )}
                  <path
                    d={buildTimeAlignedPath(pts, (p) => toFluxY(p.et ?? physics.etMmHr), sharedTimeSpan)}
                    fill="none"
                    stroke="#86EFAC"
                    strokeWidth={1.6}
                  />
                  <path
                    d={buildTimeAlignedPath(pts, (p) => toFluxY(p.drain ?? physics.drainageMmHr), sharedTimeSpan)}
                    fill="none"
                    stroke="#FB923C"
                    strokeWidth={1.8}
                  />
                  <path
                    d={buildTimeAlignedPath(pts, (p) => toFluxY(p.infil ?? physics.infiltrationMmHr), sharedTimeSpan)}
                    fill="none"
                    stroke="#5EEAD4"
                    strokeWidth={2}
                  />
                  {hoverHistoryPt && (
                    <g>
                      <line
                        x1={hoverX}
                        y1={0}
                        x2={hoverX}
                        y2={chartH}
                        stroke="#ECFDF5"
                        strokeOpacity={0.35}
                        strokeWidth={1}
                      />
                      <circle
                        cx={hoverX}
                        cy={toFluxY(hoverHistoryPt.infil ?? physics.infiltrationMmHr)}
                        r={3}
                        fill="#5EEAD4"
                      />
                      <circle
                        cx={hoverX}
                        cy={toFluxY(hoverHistoryPt.drain ?? physics.drainageMmHr)}
                        r={3}
                        fill="#FB923C"
                      />
                    </g>
                  )}
                </svg>
                <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {hoverHistoryPt ? (
                    <span>
                      ET {hoverHistoryPt.et ?? physics.etMmHr} · Drain {hoverHistoryPt.drain ?? physics.drainageMmHr}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-[#5EEAD4]">— Infil</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#86EFAC]">— ETc</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#FB923C]">— Drain</span>
                    </span>
                  )}
                  <span>
                    {hoverHistoryPt?.nitrateG !== undefined
                      ? `${hoverHistoryPt.nitrateG}g N`
                      : `${physics.efficiencyPct}% eff.`}
                  </span>
                </div>
              </div>

              {/* Proportional Water Partition Bar (ETc vs Retained vs Drained) */}
              {(() => {
                const applied = Math.max(0.1, physics.appliedLiters);
                const drainedPct = Math.min(100, Math.round((physics.leachedLiters / applied) * 100));
                const usedPct = Math.max(0, 100 - drainedPct);
                return (
                  <div className="flex flex-col gap-1 pt-2 border-t border-light-outline-variant/60">
                    <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                      <span className="text-light-primary">Crop / Root {usedPct}%</span>
                      <span className="text-light-secondary">Drained {drainedPct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden flex">
                      <div className="h-full bg-light-primary" style={{ width: `${usedPct}%` }} />
                      <div className="h-full bg-light-secondary" style={{ width: `${drainedPct}%` }} />
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-light-outline-variant tabular-nums">
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">
                    Applied
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface">
                    {physics.appliedLiters} L
                  </span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">
                    Drained
                  </span>
                  <span className="font-mono text-mono-md text-light-secondary">
                    {physics.leachedLiters} L
                  </span>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant block">
                    Nitrate Lost
                  </span>
                  <span className="font-mono text-mono-md text-light-secondary">
                    {physics.leachedNitrateG} g
                  </span>
                </div>
              </div>
            </>
          )}

          {chartTab === 'curve' && (
            <>
              {!isNft ? (
                <>
                  {/* van Genuchten Soil Water Retention (pF) Curve */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="font-label text-label-md text-light-on-surface">
                        {profile.name} Retention Curve
                      </span>
                      <span className="font-mono text-mono-sm text-light-primary">
                        {hoverCurvePt
                          ? `-${hoverCurvePt.kpaAbs} kPa · ${hoverCurvePt.vwcPct}%`
                          : `${physics.matricKpa} kPa · ${physics.loamVwc}%`}
                      </span>
                    </div>
                    <svg
                      viewBox={`0 0 ${chartW} ${chartH}`}
                      className="w-full h-20 overflow-visible cursor-crosshair"
                      role="img"
                      aria-label="van Genuchten soil water retention pF curve with live operating point"
                      onMouseLeave={() => setHoverIdx(null)}
                      onMouseMove={handleSvgMouseMove(retentionCurve.length)}
                    >
                      {/* Readily Available Water shaded band (PWP to FC) */}
                      <rect
                        x={0}
                        y={fcY}
                        width={chartW}
                        height={Math.max(2, pwpY - fcY)}
                        fill="#5EEAD4"
                        fillOpacity={0.08}
                      />
                      <line
                        x1={0}
                        y1={fcY}
                        x2={chartW}
                        y2={fcY}
                        stroke="#5EEAD4"
                        strokeOpacity={0.4}
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                      <line
                        x1={0}
                        y1={pwpY}
                        x2={chartW}
                        y2={pwpY}
                        stroke="#FB923C"
                        strokeOpacity={0.4}
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                      {/* Retention Curve */}
                      <path d={retentionPath} fill="none" stroke="#5EEAD4" strokeWidth={2} />
                      {/* Glowing Live Operating Point */}
                      <circle
                        cx={opCurveX}
                        cy={opCurveY}
                        r={6}
                        fill="#FB923C"
                        fillOpacity={0.28}
                      />
                      <circle
                        cx={opCurveX}
                        cy={opCurveY}
                        r={3.5}
                        fill="#FB923C"
                        stroke="#ECFDF5"
                        strokeWidth={1}
                      />
                      {hoverCurvePt && (
                        <g>
                          <line
                            x1={toCurveX(hoverCurvePt.kpaAbs)}
                            y1={0}
                            x2={toCurveX(hoverCurvePt.kpaAbs)}
                            y2={chartH}
                            stroke="#ECFDF5"
                            strokeOpacity={0.35}
                            strokeWidth={1}
                          />
                          <circle
                            cx={toCurveX(hoverCurvePt.kpaAbs)}
                            cy={toY(hoverCurvePt.vwcPct)}
                            r={2.8}
                            fill="#ECFDF5"
                          />
                        </g>
                      )}
                    </svg>
                    <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      <span>Wet -1 kPa</span>
                      <span>FC {profile.fcPct}% · PWP {profile.pwpPct}%</span>
                      <span>Dry -200 kPa</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-light-outline-variant tabular-nums">
                    <div>
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Top/Root/Sub EC
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface">
                        {physics.topsoilEc} / {physics.loamEc} / {physics.subsoilEc}
                      </span>
                    </div>
                    <div>
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Porosity Sat
                      </span>
                      <span className="font-mono text-mono-sm text-light-primary">
                        {profile.satPct}% VWC
                      </span>
                    </div>
                    <div>
                      <span className="font-label text-label-sm text-light-on-surface-variant block">
                        Auto Trigger
                      </span>
                      <span className="font-mono text-mono-sm text-light-secondary">
                        {physics.autoTriggerVwc}% VWC
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Hydroponic NFT Photosynthesis & Light Curve */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="font-label text-label-md text-light-on-surface">
                        Canopy Photosynthesis &amp; PAR
                      </span>
                      <span className="font-mono text-mono-sm text-light-primary">
                        {hoverHistoryPt
                          ? `${hoverHistoryPt.t.toFixed(1)}h · ${hoverHistoryPt.photo ?? physics.photosynthesisUmol} µmol`
                          : `${physics.photosynthesisUmol} µmol/m²s`}
                      </span>
                    </div>
                    <svg
                      viewBox={`0 0 ${chartW} ${chartH}`}
                      className="w-full h-20 overflow-visible cursor-crosshair"
                      role="img"
                      aria-label="NFT canopy photosynthesis and PAR irradiance history"
                      onMouseLeave={() => setHoverIdx(null)}
                      onMouseMove={handleSvgMouseMove(pts.length)}
                    >
                      <line
                        x1={0}
                        y1={photoZeroY}
                        x2={chartW}
                        y2={photoZeroY}
                        stroke="#33443A"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                      <path
                        d={buildSeriesPath(pts, (p) => toParY(p.par ?? physics.climate.parUmol))}
                        fill="none"
                        stroke="#FB923C"
                        strokeWidth={1.6}
                      />
                      <path
                        d={buildSeriesPath(pts, (p) => toPhotoY(p.photo ?? physics.photosynthesisUmol))}
                        fill="none"
                        stroke="#86EFAC"
                        strokeWidth={2}
                      />
                      {hoverHistoryPt && (
                        <g>
                          <line
                            x1={hoverX}
                            y1={0}
                            x2={hoverX}
                            y2={chartH}
                            stroke="#ECFDF5"
                            strokeOpacity={0.35}
                            strokeWidth={1}
                          />
                          <circle
                            cx={hoverX}
                            cy={toPhotoY(hoverHistoryPt.photo ?? physics.photosynthesisUmol)}
                            r={3}
                            fill="#86EFAC"
                          />
                          <circle
                            cx={hoverX}
                            cy={toParY(hoverHistoryPt.par ?? physics.climate.parUmol)}
                            r={2.8}
                            fill="#FB923C"
                          />
                        </g>
                      )}
                    </svg>
                    <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {hoverHistoryPt ? (
                        <span>PAR {hoverHistoryPt.par ?? physics.climate.parUmol} µmol</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="text-[#86EFAC]">— Photo µmol</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#FB923C]">— PAR</span>
                        </span>
                      )}
                      <span>DLI {physics.climate.dliMolSqM} · CO₂ {physics.climate.co2Ppm} ppm</span>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* Live Crop & Nutrient Metrics */}
          <dl className="grid grid-cols-2 gap-y-2.5 gap-x-4 pt-3 border-t border-light-outline-variant tabular-nums">
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">Yield</dt>
              <dd className="font-mono text-mono-md text-light-primary">
                {physics.biomassKgSqM} / {preset.targetYieldKgSqM} kg/m²
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Photo · Root O₂
              </dt>
              <dd className="font-mono text-mono-md text-light-on-surface">
                {physics.photosynthesisUmol} µmol · {physics.rootOxygenPct}%
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                ETc · Ca Flow
              </dt>
              <dd className="font-mono text-mono-md text-light-on-surface">
                {physics.etMmHr} mm/h · {physics.calciumStatus === 'Optimal' ? 'Ca OK' : physics.calciumStatus}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">
                Root EC · pH
              </dt>
              <dd className={`font-mono text-mono-md ${ecInRange ? 'text-light-primary' : 'text-accent'}`}>
                {physics.ecDsM} dS/m · {physics.rootPh}
              </dd>
            </div>
          </dl>
          {/* Full Time-Series Export Button */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-light-outline-variant">
            <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
              {pts.length} logged points
            </span>
            <button
              type="button"
              onClick={handleExportHistoryCsv}
              className="ui-btn ui-btn-surface px-2.5 py-1 text-[11px] hover:text-light-primary"
            >
              Export History CSV
            </button>
          </div>

          <ExpandedChartModal
            open={expandModalOpen}
            activeTab={chartTab}
            onChangeTab={setChartTab}
            onClose={() => setExpandModalOpen(false)}
            simState={simState}
            physics={physics}
            baseline={baseline}
            onExportHistoryCsv={handleExportHistoryCsv}
          />
        </>
      )}
    </div>
  );
}
