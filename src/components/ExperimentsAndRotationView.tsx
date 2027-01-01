import { useMemo, useState } from 'react';
import { AdvancedAgronomyMetrics } from '../simulation/advancedAgronomy';
import { computeExternalPhotosynthesis } from '../simulation/externalPhotosynthesis';
import {
  AB_EXPERIMENT_PRESETS,
  AbPresetId,
  BiocontrolState,
  computeMicrogridAndEconomics,
  computePestDiseaseMetrics,
  evaluateLabChallenge,
  LAB_CHALLENGES,
  LabChallengeId,
  ROTATION_PLANS,
  RotationPlanId,
  runAbComparison,
  simulateAnnualRotation365,
} from '../simulation/farmSystemsSuite';
import { WarehouseState } from '../simulation/postHarvestPhysics';
import { PhysicsSnapshot, SimulationState } from '../types/classroom';

export type ExperimentsSubTab = 'challenges' | 'ab-lab' | 'rotation';

interface ExperimentsAndRotationViewProps {
  simState: SimulationState;
  physics: PhysicsSnapshot;
  adv: AdvancedAgronomyMetrics;
  warehouseState: WarehouseState;
  biocontrol: BiocontrolState;
  initialSubTab?: ExperimentsSubTab;
  onLaunchChallenge: (id: LabChallengeId) => void;
}

export function ExperimentsAndRotationView({
  simState,
  physics,
  adv,
  warehouseState,
  biocontrol,
  initialSubTab = 'challenges',
  onLaunchChallenge,
}: ExperimentsAndRotationViewProps) {
  const [subTab, setSubTab] = useState<ExperimentsSubTab>(initialSubTab);
  const [abPreset, setAbPreset] = useState<AbPresetId>('pulse-vs-continuous');
  const [rotationPlan, setRotationPlan] = useState<RotationPlanId>('regenerative-legume');

  const extPhoto = useMemo(
    () => computeExternalPhotosynthesis(physics, simState),
    [physics, simState],
  );
  const pest = useMemo(
    () => computePestDiseaseMetrics(physics, simState, adv, biocontrol),
    [physics, simState, adv, biocontrol],
  );
  const microgrid = useMemo(
    () => computeMicrogridAndEconomics(physics, simState, adv, extPhoto, warehouseState, biocontrol),
    [physics, simState, adv, extPhoto, warehouseState, biocontrol],
  );

  const challengeResults = useMemo(
    () =>
      LAB_CHALLENGES.map((def) => ({
        def,
        evalResult: evaluateLabChallenge(def.id, physics, simState, adv, extPhoto, pest, microgrid),
      })),
    [physics, simState, adv, extPhoto, pest, microgrid],
  );

  const abResult = useMemo(
    () => runAbComparison(abPreset, physics, simState, warehouseState, biocontrol),
    [abPreset, physics, simState, warehouseState, biocontrol],
  );

  const rotationReport = useMemo(
    () => simulateAnnualRotation365(rotationPlan, simState.soilType),
    [rotationPlan, simState.soilType],
  );

  // 365-Day SVG chart helper coordinates (viewBox 760 x 210)
  const cw = 760;
  const ch = 210;
  const pl = 44;
  const pr = 44;
  const pt = 18;
  const pb = 32;
  const iw = cw - pl - pr;
  const ih = ch - pt - pb;
  const xM = (idx: number) => pl + (idx / 11) * iw;
  const ySom = (som: number) => pt + ((4.2 - Math.min(4.2, Math.max(0.8, som))) / 3.4) * ih;
  const yEc = (ec: number) => pt + ((4.2 - Math.min(4.2, Math.max(0.8, ec))) / 3.4) * ih;

  const somPath = rotationReport.months
    .map((m, i) => `${i === 0 ? 'M' : 'L'}${xM(i).toFixed(1)},${ySom(m.somPct).toFixed(1)}`)
    .join(' ');
  const ecPath = rotationReport.months
    .map((m, i) => `${i === 0 ? 'M' : 'L'}${xM(i).toFixed(1)},${yEc(m.rootEcDsM).toFixed(1)}`)
    .join(' ');

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-light-outline-variant">
        <div className="ui-segment inline-flex flex-wrap items-center gap-1" role="tablist" aria-label="Classroom experiments">
          {(
            [
              { id: 'challenges', label: 'Guided Lab Challenges' },
              { id: 'ab-lab', label: 'A/B Experiment Mode' },
              { id: 'rotation', label: '365-Day Crop Rotation' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={subTab === t.id}
              onClick={() => setSubTab(t.id)}
              className={`ui-btn px-3 py-1.5 text-label-md ${
                subTab === t.id ? 'ui-btn-primary' : 'ui-btn-ghost'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
          Completed Missions: {challengeResults.filter((c) => c.evalResult.completed).length} / {LAB_CHALLENGES.length}
        </span>
      </div>

      {/* TAB 1: UPGRADE 7 — GUIDED LAB CHALLENGES & AUTO-GRADED RUBRICS */}
      {subTab === 'challenges' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {challengeResults.map(({ def, evalResult }) => {
            const gradeTone =
              evalResult.grade === 'A'
                ? 'border-light-primary text-light-primary bg-light-primary/10'
                : evalResult.grade === 'B'
                  ? 'border-sky-400 text-sky-300 bg-sky-500/10'
                  : 'border-amber-400/60 text-amber-300 bg-amber-500/10';
            return (
              <article
                key={def.id}
                className="p-4 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-light-primary font-semibold">
                      {def.code} · {def.difficulty}
                    </span>
                    <span className={`font-mono text-[11px] px-2 py-0.5 rounded-sm border tabular-nums ${gradeTone}`}>
                      Score {evalResult.scorePct}% · Grade {evalResult.grade}
                    </span>
                  </div>
                  <h3 className="font-headline text-title-sm text-light-on-surface">{def.title}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
                    {def.brief}
                  </p>

                  {/* Live Rubric Criteria */}
                  <ul className="flex flex-col gap-1.5 pt-1">
                    {evalResult.criteria.map((c) => (
                      <li
                        key={c.label}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant/70 font-mono text-[11px] tabular-nums"
                      >
                        <span className="flex items-center gap-1.5 text-light-on-surface">
                          <span
                            className={`material-symbols-outlined text-[15px] ${
                              c.passed ? 'text-light-primary' : 'text-light-on-surface-variant'
                            }`}
                            aria-hidden="true"
                          >
                            {c.passed ? 'check_circle' : 'radio_button_unchecked'}
                          </span>
                          <span>{c.label}</span>
                        </span>
                        <span className="text-right">
                          <strong className={c.passed ? 'text-light-primary' : 'text-amber-300'}>
                            {c.current}
                          </strong>{' '}
                          <span className="text-light-on-surface-variant">/ {c.target}</span>
                        </span>
                      </li>
                    ))}
                  </ul>

                  <p className="font-mono text-[10.5px] text-light-on-surface-variant">
                    Hint: {def.hint}
                  </p>
                </div>

                <div className="pt-2 border-t border-light-outline-variant/70 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] text-light-on-surface-variant">
                    {evalResult.completed ? 'Rubric Passed — Ready for Next Lab' : 'Adjust controls in 3D Lab to pass'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onLaunchChallenge(def.id)}
                    className="ui-btn ui-btn-primary px-3 py-1 text-label-sm whitespace-nowrap"
                  >
                    Launch Scenario in 3D
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* TAB 2: UPGRADE 8 — SIDE-BY-SIDE A/B EXPERIMENT MODE */}
      {subTab === 'ab-lab' && (
        <section className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">{abResult.title}</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Parallel mechanistic evaluation using the exact same FvCB, van Genuchten, IPM, and farm economics solvers.
              </p>
            </div>
            <div className="ui-segment inline-flex flex-wrap items-center gap-1">
              {AB_EXPERIMENT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={abPreset === p.id}
                  onClick={() => setAbPreset(p.id)}
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    abPreset === p.id ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 tabular-nums">
            {[
              { v: abResult.variantA, tone: 'border-light-primary/60', accent: 'text-light-primary' },
              { v: abResult.variantB, tone: 'border-amber-400/50', accent: 'text-amber-300' },
            ].map(({ v, tone, accent }) => (
              <div
                key={v.label}
                className={`p-4 rounded-lg bg-light-surface-container-lowest border ${tone} flex flex-col gap-3`}
              >
                <div>
                  <h3 className={`font-headline text-title-sm ${accent}`}>{v.label}</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">{v.subtitle}</p>
                </div>
                <dl className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/70">
                    <dt className="text-[10px] text-light-on-surface-variant">Water Efficiency</dt>
                    <dd className="text-[15px] font-semibold text-light-on-surface">{v.efficiencyPct}%</dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/70">
                    <dt className="text-[10px] text-light-on-surface-variant">Deep Drainage Loss</dt>
                    <dd className="text-[15px] font-semibold text-sky-300">{v.drainageMmHr} mm/h</dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/70">
                    <dt className="text-[10px] text-light-on-surface-variant">Crop Net CO₂ (A_n)</dt>
                    <dd className="text-[15px] font-semibold text-light-primary">{v.canopyAnUmol} µmol</dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/70">
                    <dt className="text-[10px] text-light-on-surface-variant">External Tree A_n</dt>
                    <dd className="text-[15px] font-semibold text-emerald-300">+{v.externalAnUmol} µmol</dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/70">
                    <dt className="text-[10px] text-light-on-surface-variant">BER · Botrytis Risk</dt>
                    <dd className="text-[14px] font-semibold text-amber-300">
                      {v.berRiskPct}% · {v.botrytisPct}%
                    </dd>
                  </div>
                  <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant/70">
                    <dt className="text-[10px] text-light-on-surface-variant">Projected Net Profit</dt>
                    <dd className="text-[15px] font-semibold text-light-primary">
                      ₹{v.netProfitInr.toLocaleString()}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-primary/40 font-body text-body-md text-light-on-surface">
            <strong className="font-mono text-[11px] uppercase text-light-primary mr-2">Delta Finding:</strong>
            {abResult.takeaway}
          </div>
        </section>
      )}

      {/* TAB 3: UPGRADE 10 — 365-DAY MULTI-SEASON CYCLE & SOIL REGENERATION */}
      {subTab === 'rotation' && (
        <section className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                365-Day Multi-Season Crop Rotation &amp; Soil Regeneration ({simState.soilType})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {rotationReport.summary}
              </p>
            </div>
            <div className="ui-segment inline-flex flex-wrap items-center gap-1">
              {ROTATION_PLANS.map((rp) => (
                <button
                  key={rp.id}
                  type="button"
                  aria-pressed={rotationPlan === rp.id}
                  onClick={() => setRotationPlan(rp.id)}
                  className={`ui-btn px-2.5 py-1 text-label-sm ${
                    rotationPlan === rp.id ? 'ui-btn-primary' : 'ui-btn-ghost'
                  }`}
                >
                  {rp.name}
                </button>
              ))}
            </div>
          </div>

          {/* Annual KPI Strip */}
          <dl className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono text-[11px] tabular-nums">
            <div className="p-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
              <dt className="text-[10px] text-light-on-surface-variant">Soil Trajectory</dt>
              <dd
                className={`text-[15px] font-semibold mt-0.5 ${
                  rotationReport.soilHealthGrade === 'Regenerating'
                    ? 'text-light-primary'
                    : rotationReport.soilHealthGrade === 'Depleting'
                      ? 'text-accent'
                      : 'text-sky-300'
                }`}
              >
                {rotationReport.soilHealthGrade}
              </dd>
            </div>
            <div className="p-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
              <dt className="text-[10px] text-light-on-surface-variant">Year-End SOM %</dt>
              <dd className="text-[15px] font-semibold text-light-primary mt-0.5">
                {rotationReport.finalSomPct}% ({rotationReport.somDeltaPct >= 0 ? '+' : ''}
                {rotationReport.somDeltaPct}%)
              </dd>
            </div>
            <div className="p-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
              <dt className="text-[10px] text-light-on-surface-variant">Year-End Root EC</dt>
              <dd className={rotationReport.finalEcDsM > 2.6 ? 'text-[15px] font-semibold text-accent mt-0.5' : 'text-[15px] font-semibold text-amber-300 mt-0.5'}>
                {rotationReport.finalEcDsM} dS/m
              </dd>
            </div>
            <div className="p-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
              <dt className="text-[10px] text-light-on-surface-variant">Bio-Fixed N &amp; C Sink</dt>
              <dd className="text-[15px] font-semibold text-emerald-300 mt-0.5">
                {rotationReport.totalNitrogenFixedKgHa} kg N · {rotationReport.totalCarbonTonnes} t C
              </dd>
            </div>
            <div className="p-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant">
              <dt className="text-[10px] text-light-on-surface-variant">Annual Net Profit</dt>
              <dd className="text-[15px] font-semibold text-light-primary mt-0.5">
                ₹{rotationReport.annualProfitInr.toLocaleString()}
              </dd>
            </div>
          </dl>

          {/* 12-Month SOM % vs EC dS/m Trajectory SVG Chart */}
          <div className="p-3.5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              <span className="text-light-on-surface-variant">
                12-Month Organic Matter vs Root-Zone Salinity Curve
              </span>
              <div className="flex items-center gap-3">
                <span className="text-light-primary">― Soil Organic Matter (SOM %)</span>
                <span className="text-amber-300">― Root Salinity (EC dS/m)</span>
              </div>
            </div>
            <div className="w-full overflow-x-auto">
              <svg viewBox={`0 0 ${cw} ${ch}`} className="w-full min-w-[540px] h-auto block">
                {/* Seasonal background bands: Winter, Summer, Monsoon, Winter */}
                <rect x={pl} y={pt} width={iw * (2 / 11)} height={ih} fill="#0e1928" opacity="0.55" />
                <rect x={pl + iw * (2 / 11)} y={pt} width={iw * (4 / 11)} height={ih} fill="#261c0f" opacity="0.45" />
                <rect x={pl + iw * (6 / 11)} y={pt} width={iw * (4 / 11)} height={ih} fill="#0e2420" opacity="0.5" />
                <rect x={pl + iw * (10 / 11)} y={pt} width={iw * (1 / 11)} height={ih} fill="#0e1928" opacity="0.55" />

                {[1.0, 2.0, 3.0, 4.0].map((v) => {
                  const y = ySom(v);
                  return (
                    <g key={v}>
                      <line x1={pl} y1={y} x2={cw - pr} y2={y} stroke="#263330" strokeDasharray="3 4" />
                      <text x={pl - 8} y={y + 3.5} textAnchor="end" fill="#7f968e" fontSize="9.5" fontFamily="monospace">
                        {v.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                <path d={somPath} fill="none" stroke="#5eead4" strokeWidth="2.5" />
                <path d={ecPath} fill="none" stroke="#f59e0b" strokeWidth="2.2" />

                {rotationReport.months.map((m, i) => {
                  const x = xM(i);
                  return (
                    <g key={m.monthLabel}>
                      <circle cx={x} cy={ySom(m.somPct)} r="3.4" fill="#5eead4" />
                      <circle cx={x} cy={yEc(m.rootEcDsM)} r="3.2" fill="#f59e0b" />
                      <text x={x} y={ch - 12} textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
                        {m.monthLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* 3-Block Seasonal Crop Schedule Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 font-mono text-[11px] tabular-nums">
            {[
              { span: 'Jan – Apr (Spring / Early Summer)', m: rotationReport.months[2] },
              { span: 'May – Aug (Peak Summer / Monsoon)', m: rotationReport.months[6] },
              { span: 'Sep – Dec (Post-Monsoon / Winter)', m: rotationReport.months[10] },
            ].map((block) => (
              <div
                key={block.span}
                className="p-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-1"
              >
                <span className="text-[10px] text-light-on-surface-variant">{block.span}</span>
                <span className="font-headline text-title-sm text-light-on-surface">{block.m.cropName}</span>
                <span className="text-light-on-surface-variant">
                  Avg {block.m.avgTempC}°C · Rain {block.m.rainMm} mm/mo · SOM {block.m.somPct}% · EC {block.m.rootEcDsM} dS/m
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
