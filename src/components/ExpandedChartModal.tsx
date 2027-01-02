import { MouseEvent, useEffect, useState } from 'react';
import {
  buildSoilRetentionCurvePoints,
  getEffectiveSubstrateProfile,
} from '../simulation/soilPhysics';
import { ComparisonBaseline, PhysicsSnapshot, SimulationState } from '../types/classroom';

export type AnalyticsChartTab = 'moisture' | 'climate' | 'vpd' | 'balance' | 'light' | 'curve';

interface ExpandedChartModalProps {
  open: boolean;
  activeTab: AnalyticsChartTab;
  onChangeTab: (tab: AnalyticsChartTab) => void;
  onClose: () => void;
  simState: SimulationState;
  physics: PhysicsSnapshot;
  baseline: ComparisonBaseline | null;
  onExportHistoryCsv: () => void;
}

const MODAL_TABS: Array<{ id: AnalyticsChartTab; label: string }> = [
  { id: 'moisture', label: 'Moisture' },
  { id: 'climate', label: 'Temp & VPD' },
  { id: 'vpd', label: 'VPD Heatmap' },
  { id: 'balance', label: 'Water Flux' },
  { id: 'light', label: 'Light & CO₂' },
  { id: 'curve', label: 'Soil pF' },
];

export function computeVpdAt(tempC: number, rhPct: number): number {
  const es = 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
  return Math.max(0.05, Number((es * (1 - rhPct / 100)).toFixed(2)));
}

export function classifyVpdColor(vpd: number): string {
  if (vpd < 0.4) return '#38bdf8'; // Too humid / Botrytis danger
  if (vpd < 0.8) return '#2dd4bf'; // Propagation / early veg
  if (vpd <= 1.25) return '#34d399'; // Ideal sweet spot
  if (vpd <= 1.6) return '#fbbf24'; // Generative / warm
  return '#fb7185'; // Heat / drought stress
}

export function ExpandedChartModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
  simState,
  physics,
  baseline,
  onExportHistoryCsv,
}: ExpandedChartModalProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    setHoverIdx(null);
  }, [activeTab]);

  if (!open) return null;

  const profile = getEffectiveSubstrateProfile(simState.soilType, simState.modelId);
  const isNft = simState.modelId === 'hydroponic-nft';
  const pts = physics.history;
  const cPts = physics.climateHistory;
  const retention = buildSoilRetentionCurvePoints(simState.soilType, simState.modelId);

  const toggleSeries = (key: string) =>
    setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));

  const W = 720;
  const H = 260;
  const padL = 44;
  const padR = 18;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxVwc = isNft ? 46 : Math.max(52, profile.satPct + 4);
  const toVwcY = (v: number) => padT + plotH - (Math.max(0, Math.min(maxVwc, v)) / maxVwc) * plotH;
  const toTempY = (t: number) => padT + plotH - (Math.max(0, Math.min(44, t - 4)) / 44) * plotH;
  const toVpdY = (v: number) => padT + plotH - (Math.max(0, Math.min(2.6, v)) / 2.6) * plotH;
  const maxFlux = Math.max(
    1.8,
    ...pts.map((p) => Math.max(p.infil ?? 0, p.et ?? 0, p.drain ?? 0)),
  );
  const toFluxY = (f: number) => padT + plotH - (Math.max(0, Math.min(maxFlux, f)) / maxFlux) * plotH;
  const toPhotoY = (ph: number) => padT + plotH - (Math.max(0, Math.min(34, ph + 3)) / 34) * plotH;
  const toParY = (par: number) => padT + plotH - (Math.max(0, Math.min(1300, par)) / 1300) * plotH;
  const toCurveX = (kpaAbs: number) => {
    const l = Math.log10(Math.max(1, Math.min(200, kpaAbs)));
    return padL + (l / Math.log10(200)) * plotW;
  };

  const toSeriesX = (i: number, len: number) =>
    padL + (len <= 1 ? 0 : (i / (len - 1)) * plotW);

  const buildPath = <T,>(arr: T[], getY: (item: T) => number) =>
    arr
      .map((item, i) => `${i === 0 ? 'M' : 'L'} ${toSeriesX(i, arr.length).toFixed(1)} ${getY(item).toFixed(1)}`)
      .join(' ');

  const handleMove = (len: number) => (e: MouseEvent<SVGSVGElement>) => {
    if (len < 2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, ((e.clientX - rect.left) / rect.width * W - padL) / plotW));
    setHoverIdx(Math.round(frac * (len - 1)));
  };

  const curHist = hoverIdx !== null && pts[hoverIdx] ? pts[hoverIdx] : pts[pts.length - 1];
  const curClim = hoverIdx !== null && cPts[hoverIdx] ? cPts[hoverIdx] : cPts[cPts.length - 1];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Expanded telemetry analytics"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-2xl p-5 flex flex-col gap-4 max-h-[90vh] overflow-y-auto agri-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
          <div>
            <h2 className="font-headline text-title-md text-light-on-surface">
              Precision Telemetry Analytics
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Day {Math.round(physics.daysAfterTransplant)} · {physics.cropStageLabel} ·{' '}
              {isNft ? 'Hydroponic NFT' : profile.name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportHistoryCsv}
              className="ui-btn ui-btn-surface px-3 py-1.5 text-label-sm"
            >
              Export History CSV
            </button>
            <button
              type="button"
              onClick={onClose}
              className="ui-btn ui-btn-surface px-3 py-1.5 text-label-sm"
            >
              Close
            </button>
          </div>
        </div>

        {/* Chart Switcher */}
        <div className="ui-segment flex flex-wrap items-center gap-1">
          {MODAL_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`ui-btn px-3 py-1.5 text-label-sm ${
                activeTab === t.id ? 'ui-btn-primary' : 'ui-btn-ghost'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Active Expanded Chart */}
        {activeTab === 'moisture' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
              <div className="flex items-center gap-2">
                {[
                  { key: 'loam', label: 'Root Zone', color: '#5EEAD4', val: `${curHist?.loam ?? physics.loamVwc}%` },
                  { key: 'top', label: isNft ? 'Film' : 'Topsoil', color: '#FB923C', val: `${curHist?.top ?? physics.topsoilVwc}%` },
                  { key: 'sub', label: isNft ? 'Sump' : 'Subsoil', color: '#94A3B8', val: `${curHist?.sub ?? physics.subsoilVwc}%` },
                ].map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => toggleSeries(s.key)}
                    className={`ui-btn px-2 py-1 text-[11px] ${
                      hiddenSeries[s.key] ? 'ui-btn-ghost opacity-45 line-through' : 'ui-btn-surface'
                    }`}
                  >
                    <span style={{ color: s.color }}>—</span> {s.label}: {s.val}
                  </button>
                ))}
              </div>
              <span className="text-light-on-surface-variant">
                t = {(curHist?.t ?? physics.simHours).toFixed(1)} hrs · FC {profile.fcPct}% · PWP {profile.pwpPct}%
              </span>
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-64 cursor-crosshair bg-light-surface-container-low rounded-md border border-light-outline-variant/60"
              onMouseLeave={() => setHoverIdx(null)}
              onMouseMove={handleMove(pts.length)}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const v = Math.round(maxVwc * f);
                const y = toVwcY(v);
                return (
                  <g key={f}>
                    <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#26332c" strokeWidth={1} />
                    <text x={padL - 8} y={y + 3} textAnchor="end" fill="#8fa899" fontSize="10" fontFamily="monospace">
                      {v}%
                    </text>
                  </g>
                );
              })}
              {!isNft && (
                <>
                  <rect
                    x={padL}
                    y={toVwcY(profile.fcPct)}
                    width={plotW}
                    height={Math.max(2, toVwcY(profile.pwpPct) - toVwcY(profile.fcPct))}
                    fill="#5EEAD4"
                    fillOpacity={0.07}
                  />
                  <line x1={padL} y1={toVwcY(profile.fcPct)} x2={W - padR} y2={toVwcY(profile.fcPct)} stroke="#5EEAD4" strokeDasharray="4 4" strokeOpacity={0.5} />
                  <line x1={padL} y1={toVwcY(profile.pwpPct)} x2={W - padR} y2={toVwcY(profile.pwpPct)} stroke="#FB923C" strokeDasharray="4 4" strokeOpacity={0.5} />
                </>
              )}
              {baseline && baseline.historySnapshot.length > 1 && (
                <path
                  d={buildPath(baseline.historySnapshot, (p) => toVwcY(p.loam))}
                  fill="none"
                  stroke="#A7C4B5"
                  strokeDasharray="5 4"
                  strokeWidth={1.6}
                />
              )}
              {!hiddenSeries.sub && (
                <path d={buildPath(pts, (p) => toVwcY(p.sub))} fill="none" stroke="#94A3B8" strokeWidth={1.8} />
              )}
              {!hiddenSeries.top && (
                <path d={buildPath(pts, (p) => toVwcY(p.top))} fill="none" stroke="#FB923C" strokeWidth={2} />
              )}
              {!hiddenSeries.loam && (
                <path d={buildPath(pts, (p) => toVwcY(p.loam))} fill="none" stroke="#5EEAD4" strokeWidth={2.6} />
              )}
              {hoverIdx !== null && pts[hoverIdx] && (
                <g>
                  <line
                    x1={toSeriesX(hoverIdx, pts.length)}
                    y1={padT}
                    x2={toSeriesX(hoverIdx, pts.length)}
                    y2={H - padB}
                    stroke="#ECFDF5"
                    strokeOpacity={0.4}
                  />
                  {!hiddenSeries.loam && <circle cx={toSeriesX(hoverIdx, pts.length)} cy={toVwcY(pts[hoverIdx].loam)} r={4.5} fill="#5EEAD4" />}
                  {!hiddenSeries.top && <circle cx={toSeriesX(hoverIdx, pts.length)} cy={toVwcY(pts[hoverIdx].top)} r={3.8} fill="#FB923C" />}
                </g>
              )}
            </svg>
          </div>
        )}

        {activeTab === 'climate' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
              <div className="flex items-center gap-2">
                {[
                  { key: 'inTemp', label: 'Inside °C', color: '#FB923C', val: `${curClim?.tempC ?? physics.climate.tempC}°C` },
                  { key: 'outTemp', label: 'Outside °C', color: '#94A3B8', val: `${curClim?.outsideTempC ?? physics.climate.outsideTempC}°C` },
                  { key: 'vpd', label: 'VPD kPa', color: '#5EEAD4', val: `${curClim?.vpdKpa ?? physics.climate.vpdKpa} kPa` },
                ].map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => toggleSeries(s.key)}
                    className={`ui-btn px-2 py-1 text-[11px] ${
                      hiddenSeries[s.key] ? 'ui-btn-ghost opacity-45 line-through' : 'ui-btn-surface'
                    }`}
                  >
                    <span style={{ color: s.color }}>—</span> {s.label}: {s.val}
                  </button>
                ))}
              </div>
              <span className="text-light-on-surface-variant">
                RH {curClim?.rhPct ?? physics.climate.rhPct}% · Ideal VPD 0.7–1.2 kPa
              </span>
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-64 cursor-crosshair bg-light-surface-container-low rounded-md border border-light-outline-variant/60"
              onMouseLeave={() => setHoverIdx(null)}
              onMouseMove={handleMove(cPts.length)}
            >
              {[10, 20, 30, 40].map((t) => (
                <g key={t}>
                  <line x1={padL} y1={toTempY(t)} x2={W - padR} y2={toTempY(t)} stroke="#26332c" />
                  <text x={padL - 8} y={toTempY(t) + 3} textAnchor="end" fill="#8fa899" fontSize="10" fontFamily="monospace">
                    {t}°
                  </text>
                </g>
              ))}
              <rect
                x={padL}
                y={toVpdY(1.25)}
                width={plotW}
                height={Math.max(4, toVpdY(0.7) - toVpdY(1.25))}
                fill="#5EEAD4"
                fillOpacity={0.1}
              />
              {!hiddenSeries.outTemp && (
                <path d={buildPath(cPts, (p) => toTempY(p.outsideTempC))} fill="none" stroke="#94A3B8" strokeDasharray="4 4" strokeWidth={1.7} />
              )}
              {!hiddenSeries.inTemp && (
                <path d={buildPath(cPts, (p) => toTempY(p.tempC))} fill="none" stroke="#FB923C" strokeWidth={2.4} />
              )}
              {!hiddenSeries.vpd && (
                <path d={buildPath(cPts, (p) => toVpdY(p.vpdKpa))} fill="none" stroke="#5EEAD4" strokeWidth={2.4} />
              )}
              {hoverIdx !== null && cPts[hoverIdx] && (
                <g>
                  <line
                    x1={toSeriesX(hoverIdx, cPts.length)}
                    y1={padT}
                    x2={toSeriesX(hoverIdx, cPts.length)}
                    y2={H - padB}
                    stroke="#ECFDF5"
                    strokeOpacity={0.4}
                  />
                  <circle cx={toSeriesX(hoverIdx, cPts.length)} cy={toTempY(cPts[hoverIdx].tempC)} r={4.2} fill="#FB923C" />
                  <circle cx={toSeriesX(hoverIdx, cPts.length)} cy={toVpdY(cPts[hoverIdx].vpdKpa)} r={4.2} fill="#5EEAD4" />
                </g>
              )}
            </svg>
          </div>
        )}

        {activeTab === 'vpd' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
              <span className="text-light-on-surface">
                Live Point: {physics.climate.tempC}°C · {physics.climate.rhPct}% RH →{' '}
                <strong className="text-light-primary">{physics.climate.vpdKpa} kPa</strong>
              </span>
              <span className="text-light-on-surface-variant">
                Blue &lt;0.4 (Botrytis) · Green 0.8–1.25 (Ideal) · Rose &gt;1.6 (Stress)
              </span>
            </div>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-64 bg-light-surface-container-low rounded-md border border-light-outline-variant/60"
            >
              {/* 12 x 8 Psychrometric Grid: Temp 10..40°C (X) vs RH 30..98% (Y) */}
              {Array.from({ length: 12 }).map((_, ix) =>
                Array.from({ length: 8 }).map((__, iy) => {
                  const temp = 11.25 + ix * 2.5;
                  const rh = 94 - iy * 8.5;
                  const vpd = computeVpdAt(temp, rh);
                  const cellW = plotW / 12;
                  const cellH = plotH / 8;
                  return (
                    <g key={`${ix}-${iy}`}>
                      <rect
                        x={padL + ix * cellW + 0.5}
                        y={padT + iy * cellH + 0.5}
                        width={cellW - 1}
                        height={cellH - 1}
                        fill={classifyVpdColor(vpd)}
                        fillOpacity={0.28}
                        rx={2}
                      />
                      <text
                        x={padL + ix * cellW + cellW * 0.5}
                        y={padT + iy * cellH + cellH * 0.5 + 3}
                        textAnchor="middle"
                        fill="#e2e8f0"
                        fillOpacity={0.78}
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {vpd.toFixed(1)}
                      </text>
                    </g>
                  );
                }),
              )}
              {/* Axes labels */}
              {[10, 15, 20, 25, 30, 35, 40].map((t) => {
                const x = padL + ((t - 10) / 30) * plotW;
                return (
                  <text key={t} x={x} y={H - 8} textAnchor="middle" fill="#8fa899" fontSize="10" fontFamily="monospace">
                    {t}°C
                  </text>
                );
              })}
              {[95, 75, 55, 35].map((rh) => {
                const y = padT + ((98 - rh) / 68) * plotH;
                return (
                  <text key={rh} x={padL - 8} y={y + 3} textAnchor="end" fill="#8fa899" fontSize="10" fontFamily="monospace">
                    {rh}%
                  </text>
                );
              })}
              {/* Historical 24h trajectory path */}
              {cPts.length > 1 && (
                <path
                  d={cPts
                    .map((p, i) => {
                      const x = padL + (Math.max(0, Math.min(30, p.tempC - 10)) / 30) * plotW;
                      const y = padT + (Math.max(0, Math.min(68, 98 - p.rhPct)) / 68) * plotH;
                      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
                    })
                    .join(' ')}
                  fill="none"
                  stroke="#ECFDF5"
                  strokeWidth={1.6}
                  strokeOpacity={0.75}
                />
              )}
              {/* Live Operating Point */}
              {(() => {
                const lx = padL + (Math.max(0, Math.min(30, physics.climate.tempC - 10)) / 30) * plotW;
                const ly = padT + (Math.max(0, Math.min(68, 98 - physics.climate.rhPct)) / 68) * plotH;
                return (
                  <g>
                    <circle cx={lx} cy={ly} r={10} fill="#5EEAD4" fillOpacity={0.28} />
                    <circle cx={lx} cy={ly} r={5} fill="#5EEAD4" stroke="#0c1310" strokeWidth={1.8} />
                  </g>
                );
              })()}
            </svg>
          </div>
        )}

        {activeTab === 'balance' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
              <span className="text-light-on-surface">
                Infiltration {curHist?.infil ?? physics.infiltrationMmHr} · ETc {curHist?.et ?? physics.etMmHr} · Drain{' '}
                {curHist?.drain ?? physics.drainageMmHr} mm/h
              </span>
              <span className="text-light-primary">
                Efficiency {physics.efficiencyPct}% · Nitrate Lost {physics.leachedNitrateG} g
              </span>
            </div>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-64 cursor-crosshair bg-light-surface-container-low rounded-md border border-light-outline-variant/60"
              onMouseLeave={() => setHoverIdx(null)}
              onMouseMove={handleMove(pts.length)}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const v = maxFlux * f;
                const y = toFluxY(v);
                return (
                  <g key={f}>
                    <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#26332c" />
                    <text x={padL - 8} y={y + 3} textAnchor="end" fill="#8fa899" fontSize="10" fontFamily="monospace">
                      {v.toFixed(1)}
                    </text>
                  </g>
                );
              })}
              <path d={buildPath(pts, (p) => toFluxY(p.et ?? physics.etMmHr))} fill="none" stroke="#86EFAC" strokeWidth={2.2} />
              <path d={buildPath(pts, (p) => toFluxY(p.drain ?? physics.drainageMmHr))} fill="none" stroke="#FB923C" strokeWidth={2.2} />
              <path d={buildPath(pts, (p) => toFluxY(p.infil ?? physics.infiltrationMmHr))} fill="none" stroke="#5EEAD4" strokeWidth={2.6} />
            </svg>
          </div>
        )}

        {activeTab === 'light' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
              <span className="text-light-on-surface">
                Photosynthesis {curHist?.photo ?? physics.photosynthesisUmol} µmol/m²s · PAR{' '}
                {curHist?.par ?? physics.climate.parUmol} µmol · CO₂ {physics.climate.co2Ppm} ppm
              </span>
              <span className="text-light-primary">
                DLI {physics.climate.dliMolSqM} / 18 mol/m²d
              </span>
            </div>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-64 cursor-crosshair bg-light-surface-container-low rounded-md border border-light-outline-variant/60"
              onMouseLeave={() => setHoverIdx(null)}
              onMouseMove={handleMove(pts.length)}
            >
              {[0, 10, 20, 30].map((v) => (
                <g key={v}>
                  <line x1={padL} y1={toPhotoY(v)} x2={W - padR} y2={toPhotoY(v)} stroke="#26332c" />
                  <text x={padL - 8} y={toPhotoY(v) + 3} textAnchor="end" fill="#8fa899" fontSize="10" fontFamily="monospace">
                    {v}
                  </text>
                </g>
              ))}
              <path d={buildPath(pts, (p) => toParY(p.par ?? physics.climate.parUmol))} fill="none" stroke="#FB923C" strokeWidth={2} />
              <path d={buildPath(pts, (p) => toPhotoY(p.photo ?? physics.photosynthesisUmol))} fill="none" stroke="#86EFAC" strokeWidth={2.6} />
            </svg>
          </div>
        )}

        {activeTab === 'curve' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
              <span className="text-light-on-surface">
                {profile.name} van Genuchten pF Retention Curve
              </span>
              <span className="text-light-primary">
                Operating: {physics.matricKpa} kPa · {physics.loamVwc}% VWC
              </span>
            </div>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-64 bg-light-surface-container-low rounded-md border border-light-outline-variant/60"
            >
              {[10, 20, 30, 40, 50].map((v) => (
                <g key={v}>
                  <line x1={padL} y1={toVwcY(v)} x2={W - padR} y2={toVwcY(v)} stroke="#26332c" />
                  <text x={padL - 8} y={toVwcY(v) + 3} textAnchor="end" fill="#8fa899" fontSize="10" fontFamily="monospace">
                    {v}%
                  </text>
                </g>
              ))}
              <rect
                x={padL}
                y={toVwcY(profile.fcPct)}
                width={plotW}
                height={Math.max(4, toVwcY(profile.pwpPct) - toVwcY(profile.fcPct))}
                fill="#5EEAD4"
                fillOpacity={0.09}
              />
              <path
                d={retention
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toCurveX(p.kpaAbs).toFixed(1)} ${toVwcY(p.vwcPct).toFixed(1)}`)
                  .join(' ')}
                fill="none"
                stroke="#5EEAD4"
                strokeWidth={2.6}
              />
              <circle
                cx={toCurveX(Math.abs(physics.matricKpa))}
                cy={toVwcY(physics.loamVwc)}
                r={6}
                fill="#FB923C"
                stroke="#ECFDF5"
                strokeWidth={1.8}
              />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
}
