import { useState } from 'react';
import {
  CARETAKER_TASK_MAP,
  CARETAKER_TASKS,
  CaretakerMode,
  CaretakerState,
  CaretakerTaskId,
  PolyhouseDoorMode,
} from '../simulation/caretakerSystem';

interface CaretakerPanelProps {
  caretaker: CaretakerState;
  onModeChange: (mode: CaretakerMode) => void;
  onDoorModeChange: (doorMode: PolyhouseDoorMode) => void;
  onDispatchTask: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
  onStopTask: () => void;
  onToggleFollow: () => void;
}

export function CaretakerPanel({
  caretaker,
  onModeChange,
  onDoorModeChange,
  onDispatchTask,
  onStopTask,
  onToggleFollow,
}: CaretakerPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const activeDef =
    caretaker.activeTaskId !== 'idle'
      ? CARETAKER_TASK_MAP.get(caretaker.activeTaskId)
      : undefined;
  const pct = Math.round(caretaker.taskProgress * 100);

  return (
    <section
      aria-label="Polyhouse caretaker controls"
      className="pt-3 border-t border-light-outline-variant flex flex-col gap-2.5"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center justify-between text-left cursor-pointer group"
      >
        <span className="font-label text-label-md text-light-on-surface group-hover:text-light-primary transition-colors">
          Caretaker · Ramesh ({caretaker.completedCount} done)
        </span>
        <span className="material-symbols-outlined text-body-md text-light-on-surface-variant group-hover:text-light-on-surface transition-colors">
          {expanded ? 'expand_less' : 'expand_more'}
        </span>
      </button>

      {expanded && (
        <div className="flex flex-col gap-2.5">
          {/* Auto vs Manual + Follow Camera */}
          <div className="ui-segment grid grid-cols-3 gap-1">
            <button
              type="button"
              aria-pressed={caretaker.mode === 'auto'}
              onClick={() => onModeChange('auto')}
              className={`ui-btn px-2 py-1 text-label-sm ${
                caretaker.mode === 'auto' ? 'ui-btn-primary' : 'ui-btn-ghost'
              }`}
            >
              Auto Work
            </button>
            <button
              type="button"
              aria-pressed={caretaker.mode === 'manual'}
              onClick={() => onModeChange('manual')}
              className={`ui-btn px-2 py-1 text-label-sm ${
                caretaker.mode === 'manual' ? 'ui-btn-sky' : 'ui-btn-ghost'
              }`}
            >
              Manual
            </button>
            <button
              type="button"
              aria-pressed={caretaker.followCamera}
              onClick={onToggleFollow}
              className={`ui-btn px-2 py-1 text-label-sm ${
                caretaker.followCamera ? 'ui-btn-amber' : 'ui-btn-ghost'
              }`}
            >
              {caretaker.followCamera ? 'Following' : 'Follow'}
            </button>
          </div>

          {/* Polyhouse Front Biosecurity & Rear Service Door Controls */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[11px] text-light-on-surface-variant shrink-0">
              Doors
            </span>
            <div className="ui-segment grid grid-cols-3 gap-1 flex-1">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 'open', label: 'Open' },
                  { id: 'closed', label: 'Lock' },
                ] as const
              ).map((opt) => {
                const active = caretaker.doorMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onDoorModeChange(opt.id)}
                    className={`ui-btn px-1.5 py-0.5 text-[11px] ${
                      active
                        ? opt.id === 'closed'
                          ? 'ui-btn-subtle-amber'
                          : 'ui-btn-subtle'
                        : 'ui-btn-ghost'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Status Readout & Progress */}
          <div className="p-2.5 rounded-md bg-[#141c17] border border-light-outline-variant/80 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
              <span className="text-light-on-surface truncate">
                {activeDef
                  ? `${caretaker.phase === 'walking' ? 'Walking → ' : 'Working: '}${activeDef.shortLabel}`
                  : 'Idle · ready'}
              </span>
              {caretaker.phase === 'working' ? (
                <span className="text-light-primary shrink-0">{pct}%</span>
              ) : caretaker.activeTaskId !== 'idle' ? (
                <button
                  type="button"
                  onClick={onStopTask}
                  className="ui-btn ui-btn-surface px-1.5 py-0.5 text-[10px] hover:text-accent"
                >
                  Stop
                </button>
              ) : null}
            </div>
            {caretaker.phase === 'working' && (
              <div className="w-full h-1.5 rounded-full bg-light-surface-container overflow-hidden">
                <div
                  className="h-full bg-light-primary transition-all duration-150"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}
            <p className="font-body text-[11px] text-light-on-surface-variant leading-snug">
              {caretaker.mode === 'manual'
                ? 'Use W/A/S/D or Arrow keys to walk, or click any task below.'
                : caretaker.lastAction}
            </p>
          </div>

          {/* 10 Real Polyhouse & Exterior Dispatch Tasks */}
          <div className="grid grid-cols-2 gap-1.5">
            {CARETAKER_TASKS.map((t) => {
              const active = caretaker.activeTaskId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  aria-pressed={active}
                  onClick={() => onDispatchTask(t.id)}
                  className={`ui-btn px-2 py-1 text-[11px] justify-start truncate ${
                    active ? 'ui-btn-subtle' : 'ui-btn-surface text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  <span className="truncate">{t.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Recent Caretaker Activity Log */}
          {caretaker.logs.length > 0 && (
            <ul className="flex flex-col gap-1 pt-1 border-t border-light-outline-variant/60">
              {caretaker.logs.slice(0, 4).map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-start justify-between gap-2 font-body text-[10.5px] leading-snug text-light-on-surface-variant"
                >
                  <span className="truncate">
                    <span className="text-light-on-surface font-medium">{entry.taskLabel}:</span>{' '}
                    {entry.note}
                  </span>
                  <span className="font-mono text-[10px] shrink-0 tabular-nums opacity-75">
                    {entry.timeLabel}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
