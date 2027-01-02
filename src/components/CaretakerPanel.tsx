import { useState } from 'react';
import {
  CaretakerCameraMode,
  CaretakerMode,
  CaretakerState,
  CaretakerTaskId,
  getCaretakerShiftPhase,
  getCaretakerTaskDef,
  getCaretakerTasksForCrop,
  PolyhouseDoorMode,
} from '../simulation/caretakerSystem';
import { FarmModelId, SeasonId, WeatherId } from '../types/classroom';

interface CaretakerPanelProps {
  caretaker: CaretakerState;
  modelId: FarmModelId;
  solarHour: number;
  seasonId: SeasonId;
  weatherId: WeatherId;
  onModeChange: (mode: CaretakerMode) => void;
  onDoorModeChange: (doorMode: PolyhouseDoorMode) => void;
  onCameraModeChange: (mode: CaretakerCameraMode) => void;
  onDispatchTask: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
  onQueueTask: (taskId: Exclude<CaretakerTaskId, 'idle'>) => void;
  onRemoveQueued: (index: number) => void;
  onClearQueue: () => void;
  onStopTask: () => void;
  onToggleClickDispatch: () => void;
  onToggleFpoCoworker: () => void;
}

export function CaretakerPanel({
  caretaker,
  modelId,
  solarHour,
  seasonId,
  weatherId,
  onModeChange,
  onDoorModeChange,
  onCameraModeChange,
  onDispatchTask,
  onQueueTask,
  onRemoveQueued,
  onClearQueue,
  onStopTask,
  onToggleClickDispatch,
  onToggleFpoCoworker,
}: CaretakerPanelProps) {
  const [expanded, setExpanded] = useState(true);
  const cropTasks = getCaretakerTasksForCrop(modelId);
  const activeDef =
    caretaker.activeTaskId !== 'idle'
      ? getCaretakerTaskDef(caretaker.activeTaskId, modelId)
      : undefined;
  const pct = Math.round(caretaker.taskProgress * 100);
  const shift = getCaretakerShiftPhase(solarHour);

  const isDuskOrNight = solarHour < 6.4 || solarHour > 18.2;
  const activeGear =
    weatherId === 'rain'
      ? 'Rain Poncho'
      : seasonId === 'winter'
        ? 'Thermal Vest'
        : isDuskOrNight
          ? 'Headlamp'
          : seasonId === 'summer' && weatherId === 'clear'
            ? 'Sun Hat'
            : 'Field Vest';

  const bioLabel = caretaker.sanitizingAtFootbath
    ? 'Sanitizing Boots'
    : caretaker.biosecuritySanitized
      ? 'Biosecurity OK'
      : 'Exterior Zone';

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
          {/* Auto / Manual + 3D Click-to-Dispatch */}
          <div className="ui-segment grid grid-cols-3 gap-1">
            <button
              type="button"
              aria-pressed={caretaker.mode === 'auto'}
              onClick={() => onModeChange('auto')}
              className={`ui-btn px-2 py-1 text-label-sm whitespace-nowrap ${
                caretaker.mode === 'auto' ? 'ui-btn-primary' : 'ui-btn-ghost'
              }`}
            >
              Auto Work
            </button>
            <button
              type="button"
              aria-pressed={caretaker.mode === 'manual'}
              onClick={() => onModeChange('manual')}
              className={`ui-btn px-2 py-1 text-label-sm whitespace-nowrap ${
                caretaker.mode === 'manual' ? 'ui-btn-sky' : 'ui-btn-ghost'
              }`}
            >
              Manual
            </button>
            <button
              type="button"
              aria-pressed={caretaker.clickDispatchMode}
              onClick={onToggleClickDispatch}
              title="Click any 3D bed, sensor board, or floor to send Ramesh there (or Shift+Click anytime)"
              className={`ui-btn px-2 py-1 text-label-sm whitespace-nowrap ${
                caretaker.clickDispatchMode ? 'ui-btn-amber' : 'ui-btn-ghost'
              }`}
            >
              3D Click
            </button>
          </div>

          {/* 3-Way Caretaker Camera Mode: Orbit / Follow (Over-Shoulder) / POV */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[11px] text-light-on-surface-variant shrink-0">
              Camera
            </span>
            <div className="ui-segment grid grid-cols-3 gap-1 flex-1">
              {(
                [
                  { id: 'orbit', label: 'Orbit' },
                  { id: 'shoulder', label: 'Follow' },
                  { id: 'pov', label: 'POV Eye' },
                ] as const
              ).map((opt) => {
                const active = caretaker.cameraMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onCameraModeChange(opt.id)}
                    className={`ui-btn px-1.5 py-0.5 text-[11px] whitespace-nowrap ${
                      active
                        ? opt.id === 'pov'
                          ? 'ui-btn-amber'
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
                    className={`ui-btn px-1.5 py-0.5 text-[11px] whitespace-nowrap ${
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

          {/* Shift Timeline, Gear, Biosecurity & Live Productivity Metrics (clean unboxed text) */}
          <div className="flex flex-col gap-1 pt-1 border-t border-light-outline-variant/60 text-[11px]">
            <div className="flex items-center justify-between gap-2 text-light-on-surface-variant">
              <span className="text-light-on-surface font-medium truncate">
                {shift.phase} · {activeGear}
              </span>
              <span
                className={`font-mono text-[10.5px] shrink-0 ${
                  caretaker.sanitizingAtFootbath
                    ? 'text-sky-400'
                    : caretaker.biosecuritySanitized
                      ? 'text-light-primary'
                      : 'text-amber-400'
                }`}
              >
                {bioLabel}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] text-light-on-surface-variant tabular-nums">
              <span>Crates: {caretaker.cratesDelivered}</span>
              <span aria-hidden="true">·</span>
              <span>Faults: {caretaker.faultsCleared}</span>
              <span aria-hidden="true">·</span>
              <span>Walked: {caretaker.distanceWalkedM} m</span>
            </div>
          </div>

          {/* Live Status Readout & Progress */}
          <div
            className={`p-2.5 rounded-md bg-[#141c17] border flex flex-col gap-1 ${
              caretaker.isEmergency
                ? 'border-amber-500/80'
                : 'border-light-outline-variant/80'
            }`}
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
              <span
                className={`truncate ${
                  caretaker.isEmergency ? 'text-amber-300 font-semibold' : 'text-light-on-surface'
                }`}
              >
                {caretaker.isEmergency && caretaker.emergencyReason
                  ? `ALERT: ${caretaker.emergencyReason}`
                  : caretaker.customTargetLabel
                    ? `Walking → ${caretaker.customTargetLabel}`
                    : activeDef
                      ? `${caretaker.phase === 'walking' ? 'Walking → ' : 'Working: '}${activeDef.shortLabel}`
                      : 'Idle · ready'}
              </span>
              {caretaker.phase === 'working' ? (
                <span className="text-light-primary shrink-0">{pct}%</span>
              ) : caretaker.activeTaskId !== 'idle' || caretaker.customTargetLabel ? (
                <button
                  type="button"
                  onClick={onStopTask}
                  className="ui-btn ui-btn-surface px-1.5 py-0.5 text-[10px] hover:text-accent shrink-0"
                >
                  Stop
                </button>
              ) : null}
            </div>
            {caretaker.phase === 'working' && (
              <div className="w-full h-1.5 rounded-full bg-light-surface-container overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    caretaker.isEmergency ? 'bg-amber-400' : 'bg-light-primary'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}
            <p className="font-body text-[11px] text-light-on-surface-variant leading-snug">
              {caretaker.clickDispatchMode
                ? 'Click any bed, sensor board, or FPO zone in 3D to send Ramesh.'
                : caretaker.mode === 'manual'
                  ? 'Use W/A/S/D or Arrows to walk, click a task, or press + to queue.'
                  : caretaker.lastAction}
            </p>
          </div>

          {/* Active Multi-Task Queue */}
          {caretaker.taskQueue.length > 0 && (
            <div className="flex flex-col gap-1 pt-1 border-t border-light-outline-variant/60">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-label text-light-on-surface-variant">
                  Up Next ({caretaker.taskQueue.length})
                </span>
                <button
                  type="button"
                  onClick={onClearQueue}
                  className="text-[10.5px] text-light-on-surface-variant hover:text-light-on-surface cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {caretaker.taskQueue.map((qid, idx) => {
                  const qDef = getCaretakerTaskDef(qid, modelId);
                  return (
                    <button
                      key={`${qid}-${idx}`}
                      type="button"
                      onClick={() => onRemoveQueued(idx)}
                      title="Click to remove from queue"
                      className="ui-btn ui-btn-surface px-1.5 py-0.5 text-[10.5px] text-light-on-surface-variant hover:text-rose-300"
                    >
                      <span className="font-mono">{idx + 1}.</span> {qDef.shortLabel} ×
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 12 Crop-Adaptive Polyhouse, PLC & FPO Dispatch Tasks (Click to run, + to queue) */}
          <div className="grid grid-cols-2 gap-1.5">
            {cropTasks.map((t) => {
              const active = caretaker.activeTaskId === t.id;
              return (
                <div key={t.id} className="flex items-stretch gap-0.5 min-w-0">
                  <button
                    type="button"
                    title={t.label}
                    aria-pressed={active}
                    onClick={() => onDispatchTask(t.id)}
                    className={`ui-btn flex-1 min-w-0 px-2 py-1 text-[11px] justify-start truncate ${
                      active
                        ? 'ui-btn-subtle'
                        : 'ui-btn-surface text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    <span className="truncate">{t.shortLabel}</span>
                  </button>
                  <button
                    type="button"
                    title={`Add "${t.shortLabel}" to task queue`}
                    aria-label={`Queue ${t.shortLabel}`}
                    onClick={() => onQueueTask(t.id)}
                    className="ui-btn ui-btn-surface px-1.5 py-1 text-[11px] text-light-on-surface-variant hover:text-light-primary shrink-0"
                  >
                    +
                  </button>
                </div>
              );
            })}
          </div>

          {/* FPO Packhouse Co-Worker ("Sunita") Live Status & Toggle */}
          <div className="pt-1.5 border-t border-light-outline-variant/60 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-[11px] text-light-on-surface">
                FPO Co-Worker · Sunita
              </span>
              <button
                type="button"
                aria-pressed={caretaker.fpoCoworkerEnabled}
                onClick={onToggleFpoCoworker}
                className={`ui-btn px-2 py-0.5 text-[10.5px] ${
                  caretaker.fpoCoworkerEnabled ? 'ui-btn-subtle' : 'ui-btn-surface'
                }`}
              >
                {caretaker.fpoCoworkerEnabled ? 'On Duty' : 'Off'}
              </button>
            </div>
            <p className="font-body text-[10.5px] text-light-on-surface-variant leading-snug">
              {caretaker.fpoCoworkerEnabled
                ? caretaker.fpoCoworkerStatus
                : 'FPO grading & cold-room assistant paused.'}
            </p>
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
