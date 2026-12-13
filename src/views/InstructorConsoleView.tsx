import React, { useEffect, useMemo, useState } from 'react';
import {
  buildCustomClassroomCase,
  CLASSROOM_CASES,
  ClassroomCase,
  getShuffledCaseChoices,
} from '../classroom/classroomCases';
import {
  generateRoomCode,
  OrientTab,
  roomSession,
  RoomSnapshot,
} from '../classroom/roomSession';
import {
  getInstructorPasscode,
  isDefaultPasscode,
  isInstructorAuthed,
  setInstructorAuthed,
} from '../classroom/syncConfig';
import { AnimatedHeartCycleModel } from '../components/AnimatedHeartCycleModel';
import { CardiacActionPotentialLab } from '../components/CardiacActionPotentialLab';
import { FrankStarlingChart } from '../components/FrankStarlingChart';
import { GuytonCurveChart } from '../components/GuytonCurveChart';
import { PvLoopChart } from '../components/PvLoopChart';
import { QrJoinModal } from '../components/QrJoinModal';
import { SyncSettingsModal } from '../components/SyncSettingsModal';
import { CanvasToolMode, WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { CYCLE_CONDITION_CATALOG, PHASE_CATALOG } from '../cycle/catalog';
import { getParamsForCondition, simulateCardiacCycle } from '../cycle/physiology';
import { CycleConditionId, CyclePhaseId, PHASE_ORDER } from '../cycle/types';
import { ClassroomAnalyticsView } from './ClassroomAnalyticsView';

interface InstructorConsoleViewProps {
  theme: 'light' | 'dark';
}

const ROOM_STORAGE_KEY = 'cardiac_last_instructor_room';

export const InstructorConsoleView: React.FC<InstructorConsoleViewProps> = ({ theme }) => {
  const [authed, setAuthed] = useState<boolean>(() => isInstructorAuthed());
  const [passInput, setPassInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [connError, setConnError] = useState('');

  const [tab, setTab] = useState<'classroom' | 'analytics'>('classroom');
  const [projectorMode, setProjectorMode] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [slideTool, setSlideTool] = useState<CanvasToolMode>('none');
  const [labelDraft, setLabelDraft] = useState('');
  const [snap, setSnap] = useState<RoomSnapshot>(() => roomSession.getSnapshot());

  useEffect(() => {
    const unsub = roomSession.subscribe(setSnap);
    return () => unsub();
  }, []);

  const connectInstructorRoom = async (forceNewCode = false) => {
    let code = '';
    if (!forceNewCode) {
      try {
        code = window.sessionStorage.getItem(ROOM_STORAGE_KEY) || '';
      } catch {
        // ignore
      }
    }
    if (!code) {
      code = generateRoomCode();
      try {
        window.sessionStorage.setItem(ROOM_STORAGE_KEY, code);
      } catch {
        // ignore
      }
    }
    try {
      setConnError('');
      await roomSession.connect(code, 'instructor', 'Instructor', true);
    } catch (err) {
      setConnError(err instanceof Error ? err.message : 'Could not connect classroom room.');
    }
  };

  useEffect(() => {
    if (!authed) return;
    if (roomSession.roomCode && roomSession.role === 'instructor') return;
    void connectInstructorRoom(false);
  }, [authed]);

  const rs = snap.state;

  const normalBaseline = useMemo(
    () => simulateCardiacCycle(getParamsForCondition('normal')),
    []
  );

  const activeCase: ClassroomCase = useMemo(() => {
    if (rs.customConditionId) return buildCustomClassroomCase(rs.customConditionId, 555);
    return CLASSROOM_CASES.find((c) => c.id === rs.caseId) ?? CLASSROOM_CASES[0];
  }, [rs.customConditionId, rs.caseId]);

  const shuffledChoices = useMemo(
    () => getShuffledCaseChoices(activeCase, snap.roomCode || activeCase.id),
    [activeCase, snap.roomCode]
  );

  const activeSim = useMemo(() => {
    if (rs.mode === 'orient') return simulateCardiacCycle(rs.orientParams);
    return simulateCardiacCycle(getParamsForCondition(activeCase.conditionId));
  }, [rs.mode, rs.orientParams, activeCase.conditionId]);

  const activeU = rs.mode === 'orient' ? rs.orientPhaseU : rs.casePhaseU;
  const activeSample = useMemo(() => {
    const uNorm = ((activeU % 1) + 1) % 1;
    const idx = Math.min(activeSim.samples.length - 1, Math.floor(uNorm * activeSim.samples.length));
    return activeSim.samples[idx];
  }, [activeSim, activeU]);

  const targetCanvasId = rs.mode === 'orient' ? `orient-${rs.orientTab}` : activeCase.id;
  const currentPointer =
    rs.livePointer && rs.livePointer.targetId === targetCanvasId ? rs.livePointer : null;
  const currentPins = rs.annotations?.[targetCanvasId] || [];

  const handleCanvasMark = (xPct: number, yPct: number) => {
    if (slideTool === 'point') {
      void roomSession.updateRoomState({
        livePointer: { xPct, yPct, targetId: targetCanvasId, ts: Date.now() },
      });
    } else if (slideTool === 'label') {
      const text = labelDraft.trim() || `Pin ${currentPins.length + 1}`;
      const nextPins = [...currentPins, { id: `pin-${Date.now()}`, xPct, yPct, text }];
      void roomSession.updateRoomState({
        annotations: { ...rs.annotations, [targetCanvasId]: nextPins },
      });
      setLabelDraft('');
    }
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (passInput.trim() === getInstructorPasscode()) {
      setInstructorAuthed(true);
      setAuthError('');
      setAuthed(true);
    } else {
      setAuthError('Incorrect passcode. Please try again.');
    }
  };

  if (!authed) {
    return (
      <section className="card auth-gate-card">
        <span className="badge badge-blue">Faculty Access</span>
        <h2>Instructor Teaching Console</h2>
        <p className="muted-text">
          Enter the instructor passcode to launch a synced classroom with live Wiggers pointer/pins, PV loops, class polling, and student analytics.
        </p>
        {isDefaultPasscode() && (
          <div className="teaching-callout neutral">
            <strong>Default Passcode: <code>CARDIAC101</code></strong>
            <p>Customize anytime inside Sync &amp; Settings once unlocked.</p>
          </div>
        )}
        <form onSubmit={handleUnlock} className="inline-input-row">
          <input
            id="inst-passcode-input"
            name="instructorPasscode"
            type="password"
            value={passInput}
            onChange={(e) => setPassInput(e.target.value)}
            placeholder="Enter passcode..."
            className="text-input"
            autoFocus
          />
          <button type="submit" className="btn btn-primary">
            Unlock Console →
          </button>
        </form>
        {authError && <p className="neg-text">{authError}</p>}
      </section>
    );
  }

  const code = snap.roomCode || '…';
  const joinUrl = `${window.location.origin}${window.location.pathname}#/join/${encodeURIComponent(code)}`;
  const voteSummary = roomSession.getVoteSummary(activeCase.id, shuffledChoices);
  const trueMeta = CYCLE_CONDITION_CATALOG[activeCase.conditionId];
  const m = activeSim.metrics;

  const activeTalkingPoints = Object.entries(activeCase.talkingPoints)
    .filter(([choice]) => (voteSummary.counts[choice] || 0) > 0)
    .map(([choice, note]) => ({
      choice: CYCLE_CONDITION_CATALOG[choice as CycleConditionId]?.shortName || choice,
      count: voteSummary.counts[choice] || 0,
      note: note!,
    }));

  const jumpPhase = (pid: CyclePhaseId) => {
    const [a, b] = activeSim.phaseBounds[pid];
    const mid = Number(((a + b) * 0.5).toFixed(3));
    if (rs.mode === 'orient') void roomSession.updateRoomState({ orientPhaseU: mid });
    else void roomSession.updateRoomState({ casePhaseU: mid });
  };

  return (
    <div className={`module-stack ${projectorMode ? 'projector-mode' : ''}`}>
      {/* Session Bar */}
      <section className="card session-bar">
        <div className="session-bar-left">
          <span className="room-pill">ROOM {code}</span>
          <span className={`sync-badge ${snap.transport === 'firebase' ? '' : 'warn'}`}>
            <span className="sync-dot" />
            {snap.transport === 'firebase' ? 'Firebase Live' : 'Local Multi-Tab Sync'}
          </span>
          <span className="mono-id">
            {snap.studentCount} student{snap.studentCount === 1 ? '' : 's'} connected
          </span>
        </div>

        <div className="toolbar-actions">
          <button type="button" className="btn btn-sm btn-teal" onClick={() => setShowQrModal(true)}>
            QR Code
          </button>
          <a href={joinUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline">
            Open Student Tab ↗
          </a>
          <button
            type="button"
            className="btn btn-sm btn-outline instructor-only"
            onClick={() => void connectInstructorRoom(true)}
          >
            New Room
          </button>
          <button
            type="button"
            className={`btn btn-sm ${projectorMode ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setProjectorMode((p) => !p)}
          >
            {projectorMode ? 'Exit Projector' : 'Projector Mode'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline instructor-only"
            onClick={() => setShowSettingsModal(true)}
          >
            Sync &amp; Settings
          </button>
        </div>
      </section>

      {connError && <div className="card fail-banner">{connError}</div>}

      {/* Console Sub-Tabs & Sync Toggle */}
      <div className="toolbar-row instructor-only">
        <div className="pill-tabs compact">
          <button
            type="button"
            className={`pill-tab ${tab === 'classroom' ? 'active' : ''}`}
            onClick={() => setTab('classroom')}
          >
            🫀 Live Classroom
          </button>
          <button
            type="button"
            className={`pill-tab ${tab === 'analytics' ? 'active' : ''}`}
            onClick={() => setTab('analytics')}
          >
            📊 Student Progress ({Object.keys(snap.analytics).length})
          </button>
        </div>

        {tab === 'classroom' && (
          <label className="sync-checkbox-label">
            <input
              id="inst-sync-students"
              name="syncStudents"
              type="checkbox"
              checked={rs.pacingMode === 'instructor'}
              onChange={(e) =>
                void roomSession.updateRoomState({
                  pacingMode: e.target.checked ? 'instructor' : 'free',
                })
              }
            />
            <span>Sync students to my screen</span>
          </label>
        )}
      </div>

      {tab === 'analytics' && <ClassroomAnalyticsView snapshot={snap} />}

      {tab === 'classroom' && (
        <>
          {/* Slide / Case Navigator */}
          <section className="card instructor-only">
            <div className="inst-nav-wrap">
              <div className="pill-tabs compact">
                <button
                  type="button"
                  className={`pill-tab ${rs.mode === 'orient' ? 'active' : ''}`}
                  onClick={() => void roomSession.updateRoomState({ mode: 'orient', livePointer: null })}
                >
                  🧭 Warm-Up Orientation
                </button>
                {CLASSROOM_CASES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`pill-tab ${rs.mode === 'case' && !rs.customConditionId && rs.caseId === c.id ? 'active' : ''}`}
                    onClick={() =>
                      void roomSession.updateRoomState({
                        mode: 'case',
                        caseId: c.id,
                        customConditionId: null,
                        caseStage: 0,
                        pollStatus: 'open',
                        showNormalGhost: false,
                        livePointer: null,
                        spotlightReasoningId: null,
                      })
                    }
                  >
                    {c.shortLabel}
                  </button>
                ))}
              </div>

              <div className="inline-input-row">
                <label htmlFor="inst-custom-cond" className="kv-label">
                  Custom:
                </label>
                <select
                  id="inst-custom-cond"
                  name="customCondition"
                  className="text-input select-compact"
                  value={rs.customConditionId || ''}
                  onChange={(e) => {
                    const val = e.target.value as CycleConditionId | '';
                    if (!val) return;
                    void roomSession.updateRoomState({
                      mode: 'case',
                      customConditionId: val,
                      caseStage: 0,
                      pollStatus: 'open',
                      showNormalGhost: false,
                      livePointer: null,
                      spotlightReasoningId: null,
                    });
                  }}
                >
                  <option value="">Push any of 10 states…</option>
                  {(Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[]).map((id) => (
                    <option key={id} value={id}>
                      {CYCLE_CONDITION_CATALOG[id].shortName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Live Slide Tools Bar */}
          <div className="inst-tools-bar instructor-only">
            <span className="tools-kicker">Slide Tools (Synced to Students):</span>
            <button
              type="button"
              className={`btn btn-sm ${slideTool === 'point' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setSlideTool((t) => (t === 'point' ? 'none' : 'point'))}
            >
              🎯 Point Live
            </button>
            <button
              type="button"
              className={`btn btn-sm ${slideTool === 'label' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setSlideTool((t) => (t === 'label' ? 'none' : 'label'))}
            >
              🏷️ Pin Label
            </button>
            {slideTool === 'label' && (
              <input
                id="inst-pin-label-text"
                name="pinLabelText"
                type="text"
                value={labelDraft}
                onChange={(e) => setLabelDraft(e.target.value)}
                placeholder="Label text (then click Wiggers)…"
                className="text-input input-sm"
              />
            )}
            {currentPointer && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => void roomSession.updateRoomState({ livePointer: null })}
              >
                Clear Pointer
              </button>
            )}
            {currentPins.length > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => void roomSession.clearAnnotations(targetCanvasId)}
              >
                Clear Pins ({currentPins.length})
              </button>
            )}
            <button
              type="button"
              className={`btn btn-sm ${rs.showNormalGhost ? 'btn-teal' : 'btn-outline'}`}
              onClick={() => void roomSession.updateRoomState({ showNormalGhost: !rs.showNormalGhost })}
            >
              {rs.showNormalGhost ? '✓ Normal Ghost On' : 'Compare Normal Ghost'}
            </button>
          </div>

          {/* ORIENTATION MODE */}
          {rs.mode === 'orient' && (
            <section className="card">
              <div className="module-top-row">
                <div>
                  <span className="badge badge-teal">Live Warm-Up Orientation (Synced)</span>
                  <h3>Teaching Step 1 Physiology: APs, Starling, Guyton &amp; Wiggers</h3>
                </div>
                <div className="pill-tabs compact">
                  {(
                    [
                      ['ap', '1. Action Potentials'],
                      ['starling', '2. Volumes & Starling'],
                      ['guyton', '3. Guyton VR/CO'],
                      ['phases', '4. 7 Phases & Wiggers'],
                      ['hemodynamics', '5. Preload / Afterload Lab'],
                    ] as Array<[OrientTab, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={`pill-tab ${rs.orientTab === id ? 'active' : ''}`}
                      onClick={() => void roomSession.updateRoomState({ orientTab: id, livePointer: null })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {rs.orientTab === 'ap' ? (
                <div style={{ marginTop: 12 }}>
                  <CardiacActionPotentialLab
                    perturbation={rs.orientApPerturbation}
                    onSelectPerturbation={(id) => void roomSession.updateRoomState({ orientApPerturbation: id })}
                  />
                </div>
              ) : rs.orientTab === 'guyton' ? (
                <div style={{ marginTop: 12 }}>
                  <GuytonCurveChart
                    scenario={rs.orientGuytonScenario}
                    onSelectScenario={(id) => void roomSession.updateRoomState({ orientGuytonScenario: id })}
                  />
                </div>
              ) : rs.orientTab === 'starling' ? (
                <div className="module-stack" style={{ marginTop: 12 }}>
                  <div className="hemo-sliders-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                    <div className="slider-box">
                      <label htmlFor="inst-starling-preload">
                        Venous Return (Preload): <strong>{rs.orientParams.preloadFactor.toFixed(2)}×</strong>
                      </label>
                      <input
                        id="inst-starling-preload"
                        type="range"
                        min={0.7}
                        max={1.4}
                        step={0.05}
                        value={rs.orientParams.preloadFactor}
                        onChange={(e) =>
                          void roomSession.updateRoomState({
                            orientParams: {
                              ...rs.orientParams,
                              conditionId: 'normal',
                              preloadFactor: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </div>
                    <div className="slider-box">
                      <label htmlFor="inst-starling-contractility">
                        Contractility: <strong>{rs.orientParams.contractilityFactor.toFixed(2)}×</strong>
                      </label>
                      <input
                        id="inst-starling-contractility"
                        type="range"
                        min={0.6}
                        max={1.4}
                        step={0.05}
                        value={rs.orientParams.contractilityFactor}
                        onChange={(e) =>
                          void roomSession.updateRoomState({
                            orientParams: {
                              ...rs.orientParams,
                              conditionId: 'normal',
                              contractilityFactor: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </div>
                    <div className="slider-box">
                      <label htmlFor="inst-starling-hr">
                        Heart Rate: <strong>{rs.orientParams.hrBpm} bpm</strong>
                      </label>
                      <input
                        id="inst-starling-hr"
                        type="range"
                        min={50}
                        max={140}
                        step={2}
                        value={rs.orientParams.hrBpm}
                        onChange={(e) =>
                          void roomSession.updateRoomState({
                            orientParams: { ...rs.orientParams, hrBpm: Number(e.target.value) },
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="toolbar-actions">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => void roomSession.updateRoomState({ orientParams: getParamsForCondition('normal') })}
                    >
                      Normal
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() =>
                        void roomSession.updateRoomState({ orientParams: getParamsForCondition('high_preload') })
                      }
                    >
                      ↑ Venous Return
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() =>
                        void roomSession.updateRoomState({ orientParams: getParamsForCondition('high_contractility') })
                      }
                    >
                      Exercise
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => void roomSession.updateRoomState({ orientParams: getParamsForCondition('hfref') })}
                    >
                      HFrEF
                    </button>
                  </div>

                  <div className="systematic-readout-grid">
                    <div className="sys-cell">
                      <span>EDV (Preload)</span>
                      <strong>{activeSim.metrics.edvMl} mL</strong>
                    </div>
                    <div className="sys-cell">
                      <span>ESV (Residual)</span>
                      <strong>{activeSim.metrics.esvMl} mL</strong>
                    </div>
                    <div className="sys-cell">
                      <span>SV (EDV − ESV)</span>
                      <strong>{activeSim.metrics.svMl} mL</strong>
                    </div>
                    <div className="sys-cell">
                      <span>Ejection Frac</span>
                      <strong>{activeSim.metrics.efPct}%</strong>
                    </div>
                    <div className="sys-cell">
                      <span>Cardiac Output</span>
                      <strong>{activeSim.metrics.coLMin} L/min</strong>
                    </div>
                    <div className="sys-cell">
                      <span>Heart Rate</span>
                      <strong>{activeSim.metrics.hrBpm} bpm</strong>
                    </div>
                  </div>

                  <div className="foundations-charts-grid">
                    <div className="teaching-callout neutral" style={{ padding: 12 }}>
                      <FrankStarlingChart simulation={activeSim} normalBaseline={normalBaseline} />
                    </div>
                    <div className="teaching-callout neutral" style={{ padding: 12 }}>
                      <PvLoopChart simulation={activeSim} normalBaseline={normalBaseline} showNormalGhost size={310} />
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="pill-tabs" style={{ marginTop: 10 }}>
                    {PHASE_ORDER.map((pid) => (
                      <button
                        key={pid}
                        type="button"
                        className={`pill-tab ${activeSample.phase === pid ? 'active' : ''}`}
                        onClick={() => jumpPhase(pid)}
                      >
                        {PHASE_CATALOG[pid].stepNumber}. {PHASE_CATALOG[pid].shortLabel}
                      </button>
                    ))}
                  </div>

                  {rs.orientTab === 'hemodynamics' && (
                    <div className="hemo-sliders-grid" style={{ marginTop: 10 }}>
                      <div className="slider-box">
                        <label htmlFor="inst-preload">Preload: <strong>{rs.orientParams.preloadFactor.toFixed(2)}×</strong></label>
                        <input
                          id="inst-preload"
                          type="range"
                          min={0.7}
                          max={1.4}
                          step={0.05}
                          value={rs.orientParams.preloadFactor}
                          onChange={(e) =>
                            void roomSession.updateRoomState({
                              orientParams: { ...rs.orientParams, preloadFactor: Number(e.target.value) },
                            })
                          }
                        />
                      </div>
                      <div className="slider-box">
                        <label htmlFor="inst-afterload">Afterload: <strong>{rs.orientParams.afterloadFactor.toFixed(2)}×</strong></label>
                        <input
                          id="inst-afterload"
                          type="range"
                          min={0.7}
                          max={1.4}
                          step={0.05}
                          value={rs.orientParams.afterloadFactor}
                          onChange={(e) =>
                            void roomSession.updateRoomState({
                              orientParams: { ...rs.orientParams, afterloadFactor: Number(e.target.value) },
                            })
                          }
                        />
                      </div>
                      <div className="slider-box">
                        <label htmlFor="inst-contractility">Contractility: <strong>{rs.orientParams.contractilityFactor.toFixed(2)}×</strong></label>
                        <input
                          id="inst-contractility"
                          type="range"
                          min={0.6}
                          max={1.4}
                          step={0.05}
                          value={rs.orientParams.contractilityFactor}
                          onChange={(e) =>
                            void roomSession.updateRoomState({
                              orientParams: { ...rs.orientParams, contractilityFactor: Number(e.target.value) },
                            })
                          }
                        />
                      </div>
                      <div className="slider-box">
                        <label htmlFor="inst-hr">Heart Rate: <strong>{rs.orientParams.hrBpm} bpm</strong></label>
                        <input
                          id="inst-hr"
                          type="range"
                          min={50}
                          max={140}
                          step={2}
                          value={rs.orientParams.hrBpm}
                          onChange={(e) =>
                            void roomSession.updateRoomState({
                              orientParams: { ...rs.orientParams, hrBpm: Number(e.target.value) },
                            })
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="cycle-visuals-grid" style={{ marginTop: 12 }}>
                    <WiggersDiagramCanvas
                      simulation={activeSim}
                      normalBaseline={normalBaseline}
                      showNormalGhost={rs.showNormalGhost}
                      phaseU={rs.orientPhaseU}
                      theme={theme}
                      interactiveTool={slideTool}
                      livePointer={currentPointer}
                      pinnedLabels={currentPins}
                      onScrubU={(u) => void roomSession.updateRoomState({ orientPhaseU: u })}
                      onCanvasMark={handleCanvasMark}
                    />
                    <div className="side-models-col">
                      <AnimatedHeartCycleModel sample={activeSample} conditionId={rs.orientParams.conditionId} compact />
                      <PvLoopChart
                        simulation={activeSim}
                        normalBaseline={normalBaseline}
                        showNormalGhost={rs.showNormalGhost}
                        phaseU={rs.orientPhaseU}
                        size={260}
                      />
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {/* CLASSROOM CASE MODE */}
          {rs.mode === 'case' && (
            <>
              <section className="card">
                <div className="module-top-row">
                  <div>
                    <span className="badge badge-red">{activeCase.shortLabel} · Live Synced Case</span>
                    <h2>{activeCase.title}</h2>
                    <p className="muted-text">{activeCase.vignette}</p>
                  </div>
                  <div className="vitals-pill">{activeCase.vitals}</div>
                </div>

                <div className="cycle-visuals-grid" style={{ marginTop: 14 }}>
                  <WiggersDiagramCanvas
                    simulation={activeSim}
                    normalBaseline={normalBaseline}
                    showNormalGhost={rs.showNormalGhost || rs.caseStage === 2}
                    phaseU={rs.casePhaseU}
                    theme={theme}
                    interactiveTool={slideTool}
                    livePointer={currentPointer}
                    pinnedLabels={currentPins}
                    onScrubU={(u) => void roomSession.updateRoomState({ casePhaseU: u })}
                    onCanvasMark={handleCanvasMark}
                  />
                  <div className="side-models-col">
                    <AnimatedHeartCycleModel sample={activeSample} conditionId={activeCase.conditionId} compact />
                    <PvLoopChart
                      simulation={activeSim}
                      normalBaseline={normalBaseline}
                      showNormalGhost={rs.showNormalGhost || rs.caseStage === 2}
                      phaseU={rs.casePhaseU}
                      size={260}
                    />
                  </div>
                </div>
              </section>

              {/* Live Poll Control & Talking Points */}
              <section className="card">
                <div className="module-top-row">
                  <div>
                    <span className="badge badge-blue">Classroom Pacing &amp; Live Poll</span>
                    <h3>
                      Stage:{' '}
                      {rs.caseStage === 0
                        ? '0 · Inspect Curves Together'
                        : rs.caseStage === 1
                          ? '1 · Student Poll Open'
                          : '2 · Answer Revealed & Debrief'}
                    </h3>
                  </div>
                  <div className="toolbar-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${rs.caseStage === 0 ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => void roomSession.updateRoomState({ caseStage: 0, pollStatus: 'closed' })}
                    >
                      0. Inspect
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${rs.caseStage === 1 && rs.pollStatus === 'open' ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => void roomSession.updateRoomState({ caseStage: 1, pollStatus: 'open' })}
                    >
                      1. Open Poll
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${rs.caseStage === 2 ? 'btn-teal' : 'btn-outline'}`}
                      onClick={() =>
                        void roomSession.updateRoomState({
                          caseStage: 2,
                          pollStatus: 'revealed',
                          showNormalGhost: true,
                        })
                      }
                    >
                      2. Reveal &amp; Debrief
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline instructor-only"
                      onClick={() =>
                        void roomSession.simulateVotes(
                          activeCase.id,
                          activeCase.demoDistribution,
                          activeCase.demoReasonings
                        )
                      }
                    >
                      Simulate Class Votes
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline instructor-only"
                      onClick={() => void roomSession.resetPoll(activeCase.id)}
                    >
                      Reset Poll
                    </button>
                  </div>
                </div>

                <div className="poll-bars-stack">
                  <div className="canvas-section-label">
                    <span>
                      Class Responses ({voteSummary.total} vote{voteSummary.total === 1 ? '' : 's'})
                    </span>
                  </div>
                  {shuffledChoices.map((choiceId, idx) => {
                    const count = voteSummary.counts[choiceId] || 0;
                    const pct = voteSummary.total > 0 ? Math.round((count / voteSummary.total) * 100) : 0;
                    const isTrue = choiceId === activeCase.conditionId;
                    return (
                      <div key={choiceId} className={`poll-bar-row ${rs.caseStage === 2 && isTrue ? 'is-true-bar' : ''}`}>
                        <div className="poll-bar-label">
                          <span className="mcq-letter">{String.fromCharCode(65 + idx)}</span>
                          <strong>{CYCLE_CONDITION_CATALOG[choiceId].shortName}</strong>
                          {rs.caseStage === 2 && isTrue && <span className="mcq-tag ok">Correct</span>}
                        </div>
                        <div className="poll-track">
                          <div className="poll-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="mono-cell">
                          {pct}% ({count})
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="atlas-columns instructor-only" style={{ marginTop: 16 }}>
                  <div className="atlas-col">
                    <h4>Dynamic Talking Points</h4>
                    {activeTalkingPoints.length === 0 ? (
                      <p className="muted-text">
                        Tailored talking points appear automatically when students vote for distractors.
                      </p>
                    ) : (
                      activeTalkingPoints.map((tp) => (
                        <div key={tp.choice} className="teaching-callout">
                          <strong>
                            Addressing {tp.choice} ({tp.count} votes):
                          </strong>
                          <p>{tp.note}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="atlas-col">
                    <h4>Student Reasoning Feed (Anonymized)</h4>
                    <div className="reasoning-feed">
                      {voteSummary.entries.filter((e) => e.reasoning).length === 0 ? (
                        <p className="muted-text">No written reasoning notes submitted yet.</p>
                      ) : (
                        voteSummary.entries
                          .filter((e) => e.reasoning)
                          .map((e) => {
                            const isSpotlit = rs.spotlightReasoningId === e.id;
                            return (
                              <div key={e.id} className={`reasoning-item ${isSpotlit ? 'spotlit' : ''}`}>
                                <div className="reasoning-meta">
                                  <strong>{CYCLE_CONDITION_CATALOG[e.choice as CycleConditionId]?.shortName || e.choice}</strong>
                                  <button
                                    type="button"
                                    className={`btn btn-sm ${isSpotlit ? 'btn-teal' : 'btn-outline'}`}
                                    onClick={() =>
                                      void roomSession.updateRoomState({
                                        spotlightReasoningId: isSpotlit ? null : e.id,
                                      })
                                    }
                                  >
                                    {isSpotlit ? '✓ Spotlit on Screens' : 'Spotlight on Student Screens'}
                                  </button>
                                </div>
                                <p>“{e.reasoning}”</p>
                              </div>
                            );
                          })
                      )}
                    </div>
                  </div>
                </div>

                {rs.caseStage === 2 && (
                  <div className="result-banner pass" style={{ marginTop: 16 }}>
                    <div className="result-headline">
                      <div>
                        <span className="badge badge-teal">{trueMeta.urgencyLabel}</span>
                        <h3>Diagnosis: {trueMeta.name}</h3>
                      </div>
                    </div>
                    <div className="systematic-readout-grid">
                      <div className="sys-cell"><span>EDV / ESV</span><strong>{m.edvMl} / {m.esvMl} mL</strong></div>
                      <div className="sys-cell"><span>SV / EF</span><strong>{m.svMl} mL ({m.efPct}%)</strong></div>
                      <div className="sys-cell"><span>BP (S/D)</span><strong>{m.sbpMmHg}/{m.dbpMmHg} mmHg</strong></div>
                      <div className="sys-cell"><span>LV Peak</span><strong>{m.lvPeakMmHg} mmHg</strong></div>
                      <div className="sys-cell"><span>LA v-Wave</span><strong>{m.laPeakVWaveMmHg} mmHg</strong></div>
                      <div className="sys-cell"><span>Sounds</span><strong>S1, S2{m.hasS3 ? ', S3' : ''}{m.hasS4 ? ', S4' : ''}</strong></div>
                    </div>
                    <div className="atlas-columns">
                      <ul className="criteria-list">
                        {trueMeta.keyFindings.map((k) => (
                          <li key={k}>{k}</li>
                        ))}
                      </ul>
                      <div className="teaching-callout neutral">
                        <strong>Teaching Pearl</strong>
                        <p>{trueMeta.clinicalPearl}</p>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}

      {showQrModal && <QrJoinModal roomCode={code} onClose={() => setShowQrModal(false)} />}
      {showSettingsModal && (
        <SyncSettingsModal onClose={() => setShowSettingsModal(false)} onReconnect={() => void connectInstructorRoom(false)} />
      )}
    </div>
  );
};
