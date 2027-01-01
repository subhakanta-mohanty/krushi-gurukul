import { FormEvent, RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { PhysicsSnapshot, QAMessage, SimulationState } from '../types/classroom';
import { INITIAL_QA_MESSAGES, QUICK_SCIENTIFIC_PROMPTS } from '../data/agronomyData';
import { AdvancedAgronomyMetrics } from '../simulation/advancedAgronomy';
import { WarehouseState } from '../simulation/postHarvestPhysics';
import {
  CLIMATE_PROFILES,
  CULTIVATION_PLANS,
  evaluateCropGrowth,
  parseStageTargetEc,
  parseStageTargetPh,
} from '../simulation/cropCultivation';
import {
  computeClassroomMissions,
  computeLiveDiagnostics,
  getReplyActionChips,
  GuideFixActionId,
} from '../data/guidePlaybookData';

type GuideSubTab = 'coach' | 'missions' | 'playbook';

interface ClassroomQACardProps {
  messages: QAMessage[];
  onSendQuestion: (text: string) => void;
  onClearMessages: () => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  embedded?: boolean;
  simState?: SimulationState;
  physics?: PhysicsSnapshot;
  advMetrics?: AdvancedAgronomyMetrics;
  warehouse?: WarehouseState;
  onRunAction?: (actionId: GuideFixActionId) => void;
}

function parseRangeString(rangeStr: string): { min: number; max: number } | null {
  const matches = rangeStr.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const min = Number(matches[0]);
  const max = matches.length > 1 ? Number(matches[1]) : min;
  return { min, max };
}

export function ClassroomQACard({
  messages,
  onSendQuestion,
  onClearMessages,
  inputRef,
  embedded = false,
  simState,
  physics,
  advMetrics,
  warehouse,
  onRunAction,
}: ClassroomQACardProps) {
  const [subTab, setSubTab] = useState<GuideSubTab>('coach');
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const hasLiveContext = Boolean(simState && physics && advMetrics && warehouse);

  const diagnostics = useMemo(() => {
    if (!simState || !physics || !advMetrics || !warehouse) return [];
    return computeLiveDiagnostics(simState, physics, advMetrics, warehouse);
  }, [simState, physics, advMetrics, warehouse]);

  const missions = useMemo(() => {
    if (!simState || !physics || !warehouse) return [];
    return computeClassroomMissions(simState, physics, warehouse);
  }, [simState, physics, warehouse]);

  const completedMissionsCount = missions.filter((m) => m.completed).length;

  const playbookContext = useMemo(() => {
    if (!simState || !physics) return null;
    const plan = CULTIVATION_PLANS[simState.modelId];
    const evalGrowth = evaluateCropGrowth(simState.modelId, physics.daysAfterTransplant);
    const stage = evalGrowth.stage;
    const ecRange = parseStageTargetEc(stage.targetEc);
    const phRange = parseStageTargetPh(stage.targetPh);
    const vpdRange = parseRangeString(stage.targetVpd) ?? { min: 0.8, max: 1.2 };
    const profile = CLIMATE_PROFILES[simState.climateProfileId ?? 'balanced'];
    const dliRange = { min: profile.targetDliRange[0], max: profile.targetDliRange[1] };
    return { plan, stage, ecRange, phRange, vpdRange, dliRange, activeKc: evalGrowth.activeKc };
  }, [simState, physics]);

  useEffect(() => {
    if (subTab === 'coach' && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, subTab]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendQuestion(trimmed);
    setDraft('');
  };

  const hasCustomMessages = messages.length > INITIAL_QA_MESSAGES.length;

  const content = (
    <div id="mentor-feed" className="flex-1 flex flex-col gap-3">
      {!embedded && (
        <header className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant">
          <h2 className="font-title text-title-md text-light-on-surface">
            Agronomy Guide
          </h2>
          {hasCustomMessages && subTab === 'coach' && (
            <button
              type="button"
              onClick={onClearMessages}
              className="font-label text-label-md text-light-on-surface-variant hover:text-light-primary transition-colors duration-150 ease-out cursor-pointer"
            >
              Clear
            </button>
          )}
        </header>
      )}

      {/* 3-Tab Sub-Navigation (Coach | Missions | Playbook) */}
      {hasLiveContext && (
        <div
          role="tablist"
          aria-label="Guide sub-sections"
          className="ui-segment grid grid-cols-3 gap-1 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'coach'}
            onClick={() => setSubTab('coach')}
            className={`ui-btn py-1 text-[11px] whitespace-nowrap ${
              subTab === 'coach' ? 'ui-btn-primary' : 'ui-btn-ghost'
            }`}
          >
            Coach{diagnostics.length > 0 ? ` (${diagnostics.length})` : ''}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'missions'}
            onClick={() => setSubTab('missions')}
            className={`ui-btn py-1 text-[11px] whitespace-nowrap ${
              subTab === 'missions' ? 'ui-btn-primary' : 'ui-btn-ghost'
            }`}
          >
            Missions {completedMissionsCount}/{missions.length}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'playbook'}
            onClick={() => setSubTab('playbook')}
            className={`ui-btn py-1 text-[11px] whitespace-nowrap ${
              subTab === 'playbook' ? 'ui-btn-primary' : 'ui-btn-ghost'
            }`}
          >
            Playbook
          </button>
        </div>
      )}

      {/* SUB-TAB 1: COACH */}
      {subTab === 'coach' && (
        <div className="flex flex-col gap-3 flex-1 justify-between">
          {/* Pinned Live Diagnostic Cards with 1-click Fix Now */}
          {diagnostics.length > 0 ? (
            <section className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wide text-light-on-surface-variant">
                Live Stress Alerts
              </span>
              {diagnostics.map((card) => (
                <div
                  key={card.id}
                  className={`p-2 rounded-sm bg-light-surface-container-low border flex flex-col gap-1.5 ${
                    card.severity === 'alert'
                      ? 'border-accent/55'
                      : 'border-amber-300/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`font-label text-[11px] leading-snug ${
                        card.severity === 'alert' ? 'text-accent' : 'text-amber-300'
                      }`}
                    >
                      {card.title}
                    </span>
                    {onRunAction && (
                      <button
                        type="button"
                        onClick={() => onRunAction(card.actionId)}
                        className="ui-btn ui-btn-surface px-2 py-0.5 text-[10px] text-light-primary whitespace-nowrap shrink-0"
                      >
                        {card.fixLabel}
                      </button>
                    )}
                  </div>
                  <p className="font-body text-[11px] leading-snug text-light-on-surface-variant">
                    {card.detail}
                  </p>
                </div>
              ))}
            </section>
          ) : (
            hasLiveContext && (
              <div className="px-2.5 py-1.5 rounded-sm bg-light-surface-container-low border border-light-primary/35 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-light-primary">
                  Canopy, root zone &amp; cold room nominal
                </span>
                <span className="font-mono text-[10px] text-light-on-surface-variant">
                  0 alerts
                </span>
              </div>
            )
          )}

          {embedded && hasCustomMessages && (
            <div className="flex justify-end -my-1">
              <button
                type="button"
                onClick={onClearMessages}
                className="font-label text-[11px] text-light-on-surface-variant hover:text-light-primary transition-colors duration-150 ease-out cursor-pointer"
              >
                Clear chat
              </button>
            </div>
          )}

          {/* Taller Message Feed with Clickable Action Chips */}
          <div
            ref={listRef}
            id="qa-messages"
            className="flex flex-col gap-3 max-h-[340px] overflow-y-auto agri-scroll pr-1 divide-y divide-light-outline-variant"
          >
            {messages.map((msg, idx) => {
              const isHighlighted = msg.pinned || msg.isAdvisor;
              const chips =
                isHighlighted && onRunAction ? getReplyActionChips(msg.body) : [];
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 ${idx > 0 ? 'pt-3' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-label text-label-md ${
                        isHighlighted ? 'text-light-primary' : 'text-light-on-surface'
                      }`}
                    >
                      {msg.author}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>
                  <p
                    className={`font-body text-body-md text-pretty leading-relaxed ${
                      isHighlighted
                        ? 'text-light-on-surface'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    {msg.body}
                  </p>
                  {chips.length > 0 && onRunAction && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {chips.map((chip) => (
                        <button
                          key={`${msg.id}-${chip.actionId}`}
                          type="button"
                          onClick={() => onRunAction(chip.actionId)}
                          className="ui-btn ui-btn-surface px-2 py-0.5 text-[10px] text-light-primary whitespace-nowrap"
                        >
                          → {chip.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5 pt-3 border-t border-light-outline-variant">
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_SCIENTIFIC_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendQuestion(prompt)}
                  className="px-2.5 py-1 rounded-sm bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface-variant hover:text-light-primary transition-colors duration-150 ease-out cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form
              id="qa-form"
              onSubmit={handleSubmit}
              className="flex items-center gap-2"
            >
              <input
                ref={inputRef}
                id="qa-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about water, soil, or plant health..."
                aria-label="Ask agronomy guide a question"
                className="flex-1 min-w-0 px-3 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-light-primary text-light-on-primary border border-light-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-150 ease-out whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ask
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: MISSIONS */}
      {subTab === 'missions' && hasLiveContext && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between font-mono text-[11px] text-light-on-surface-variant tabular-nums">
            <span>Hands-On Lab Challenges</span>
            <span className="text-light-primary">
              {completedMissionsCount} of {missions.length} complete
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {missions.map((m) => (
              <div
                key={m.id}
                className={`p-2.5 rounded-sm bg-light-surface-container-low border flex flex-col gap-1.5 ${
                  m.completed ? 'border-light-primary/50' : 'border-light-outline-variant'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-on-surface">
                    {m.title}
                  </span>
                  <span
                    className={`font-mono text-[10px] uppercase tabular-nums ${
                      m.completed ? 'text-light-primary' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {m.completed ? 'Complete' : `${m.progressPct}%`}
                  </span>
                </div>

                <p className="font-body text-[11px] leading-snug text-light-on-surface-variant">
                  {m.objective}
                </p>

                <div className="w-full h-1.5 rounded-full bg-light-surface-container overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      m.completed ? 'bg-light-primary' : 'bg-sky-300'
                    }`}
                    style={{ width: `${m.progressPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                    {m.metricText}
                  </span>
                  {m.launchAction && m.launchLabel && onRunAction && (
                    <button
                      type="button"
                      onClick={() => onRunAction(m.launchAction!)}
                      className="ui-btn ui-btn-surface px-2 py-0.5 text-[10px] text-light-primary whitespace-nowrap shrink-0"
                    >
                      {m.launchLabel}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PLAYBOOK */}
      {subTab === 'playbook' && playbookContext && physics && (
        <div className="flex flex-col gap-3">
          <div className="pb-2 border-b border-light-outline-variant flex items-baseline justify-between gap-2">
            <div>
              <h3 className="font-label text-label-md text-light-on-surface">
                {playbookContext.stage.name}
              </h3>
              <p className="font-mono text-[10px] text-light-on-surface-variant tabular-nums">
                Stage Window: Day {playbookContext.stage.startDat}–{playbookContext.stage.endDat} of{' '}
                {playbookContext.plan.cycleDays} · Live Day {Math.round(physics.daysAfterTransplant)}
              </p>
            </div>
            <span className="font-mono text-[11px] text-light-primary tabular-nums shrink-0">
              Kc {playbookContext.activeKc}
            </span>
          </div>

          {/* Target vs Live Comparison Table */}
          <div className="rounded-sm bg-light-surface-container-low border border-light-outline-variant divide-y divide-light-outline-variant/60">
            <div className="grid grid-cols-[1fr_auto_auto] gap-3 px-2.5 py-1.5 font-mono text-[10px] uppercase text-light-on-surface-variant">
              <span>Metric</span>
              <span className="text-right">Stage Target</span>
              <span className="text-right">Live</span>
            </div>

            {[
              {
                label: 'Root EC',
                target: playbookContext.stage.targetEc,
                live: `${physics.ecDsM} dS/m`,
                inRange:
                  physics.ecDsM >= playbookContext.ecRange.min - 0.15 &&
                  physics.ecDsM <= playbookContext.ecRange.max + 0.15,
              },
              {
                label: 'Root pH',
                target: playbookContext.stage.targetPh,
                live: `${physics.rootPh}`,
                inRange:
                  physics.rootPh >= playbookContext.phRange.min - 0.15 &&
                  physics.rootPh <= playbookContext.phRange.max + 0.15,
              },
              {
                label: 'Canopy VPD',
                target: playbookContext.stage.targetVpd,
                live: `${physics.climate.vpdKpa} kPa`,
                inRange:
                  physics.climate.vpdKpa >= playbookContext.vpdRange.min - 0.1 &&
                  physics.climate.vpdKpa <= playbookContext.vpdRange.max + 0.15,
              },
              {
                label: 'Daily Light (DLI)',
                target: `${playbookContext.dliRange.min}–${playbookContext.dliRange.max} mol`,
                live: `${physics.climate.dliMolSqM} mol`,
                inRange:
                  physics.climate.dliMolSqM >= playbookContext.dliRange.min * 0.7 &&
                  physics.climate.dliMolSqM <= playbookContext.dliRange.max + 3,
              },
              {
                label: 'Crop Coeff (Kc)',
                target: `${playbookContext.stage.kc}`,
                live: `${playbookContext.activeKc}`,
                inRange: true,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-[1fr_auto_auto] gap-3 px-2.5 py-1.5 font-mono text-[11px] tabular-nums"
              >
                <span className="text-light-on-surface">{row.label}</span>
                <span className="text-light-on-surface-variant text-right">{row.target}</span>
                <span
                  className={`text-right ${
                    row.inRange ? 'text-light-primary' : 'text-amber-300'
                  }`}
                >
                  {row.live}
                </span>
              </div>
            ))}
          </div>

          {/* NPK Formula & Stage Operations */}
          <div className="flex flex-col gap-2">
            <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
              <div className="font-mono text-[10px] uppercase text-light-primary">
                NPK Fertigation Blend
              </div>
              <p className="font-body text-[11px] text-light-on-surface pt-0.5">
                {playbookContext.stage.npkRatio}
              </p>
            </div>

            <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
              <div className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                Irrigation Schedule
              </div>
              <p className="font-body text-[11px] leading-snug text-light-on-surface pt-0.5">
                {playbookContext.stage.irrigationSchedule}
              </p>
            </div>

            <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
              <div className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                Canopy Management
              </div>
              <p className="font-body text-[11px] leading-snug text-light-on-surface pt-0.5">
                {playbookContext.stage.canopyManagement}
              </p>
            </div>

            <div className="p-2 rounded-sm bg-light-surface-container-low border border-light-outline-variant">
              <div className="font-mono text-[10px] uppercase text-light-on-surface-variant">
                IPM Protocol
              </div>
              <p className="font-body text-[11px] leading-snug text-light-on-surface pt-0.5">
                {playbookContext.stage.ipmProtocol}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <article className="flex flex-col p-gutter-md rounded bg-light-surface-container-lowest border border-light-outline-variant">
      {content}
    </article>
  );
}
