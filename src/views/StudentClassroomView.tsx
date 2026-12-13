import React, { useEffect, useMemo, useState } from 'react';
import {
  buildCustomClassroomCase,
  CLASSROOM_CASES,
  ClassroomCase,
  getShuffledCaseChoices,
} from '../classroom/classroomCases';
import { roomSession, RoomSnapshot } from '../classroom/roomSession';
import { AnimatedHeartCycleModel } from '../components/AnimatedHeartCycleModel';
import { CardiacActionPotentialLab } from '../components/CardiacActionPotentialLab';
import { FrankStarlingChart } from '../components/FrankStarlingChart';
import { GuytonCurveChart } from '../components/GuytonCurveChart';
import { PvLoopChart } from '../components/PvLoopChart';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { CYCLE_CONDITION_CATALOG } from '../cycle/catalog';
import { getParamsForCondition, simulateCardiacCycle } from '../cycle/physiology';
import { CycleConditionId } from '../cycle/types';

interface StudentClassroomViewProps {
  theme: 'light' | 'dark';
  initialJoinCode?: string | null;
  onGoToTakeHome: () => void;
}

export const StudentClassroomView: React.FC<StudentClassroomViewProps> = ({
  theme,
  initialJoinCode = null,
  onGoToTakeHome,
}) => {
  const [snap, setSnap] = useState<RoomSnapshot>(() => roomSession.getSnapshot());
  const [nameInput, setNameInput] = useState(() => {
    try {
      return window.localStorage.getItem('cardiac_student_name') || '';
    } catch {
      return '';
    }
  });
  const [codeInput, setCodeInput] = useState(initialJoinCode || '');
  const [joinError, setJoinError] = useState('');

  const [pickedChoice, setPickedChoice] = useState<CycleConditionId | null>(null);
  const [reasoningInput, setReasoningInput] = useState('');
  const [voteSavedToast, setVoteSavedToast] = useState(false);
  const [freeCaseId, setFreeCaseId] = useState('case-1');

  useEffect(() => {
    const unsub = roomSession.subscribe(setSnap);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!initialJoinCode) return;
    const clean = initialJoinCode.trim().toUpperCase();
    setCodeInput(clean);
    const savedName = nameInput.trim() || 'Student';
    void roomSession.connect(clean, 'student', savedName, false).catch((err) => {
      setJoinError(err instanceof Error ? err.message : 'Unable to join room.');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialJoinCode]);

  const rs = snap.state;
  const followingInstructor = rs.pacingMode === 'instructor';

  const normalBaseline = useMemo(
    () => simulateCardiacCycle(getParamsForCondition('normal')),
    []
  );

  const activeCase: ClassroomCase = useMemo(() => {
    if (!followingInstructor) return CLASSROOM_CASES.find((c) => c.id === freeCaseId) ?? CLASSROOM_CASES[0];
    if (rs.customConditionId) return buildCustomClassroomCase(rs.customConditionId, 555);
    return CLASSROOM_CASES.find((c) => c.id === rs.caseId) ?? CLASSROOM_CASES[0];
  }, [followingInstructor, freeCaseId, rs.customConditionId, rs.caseId]);

  const shuffledChoices = useMemo(
    () => getShuffledCaseChoices(activeCase, snap.roomCode || activeCase.id),
    [activeCase, snap.roomCode]
  );

  const isCaseRevealed = !followingInstructor ? rs.pollStatus === 'revealed' : rs.caseStage === 2 || rs.pollStatus === 'revealed';

  const activeSim = useMemo(() => {
    if (followingInstructor && rs.mode === 'orient') return simulateCardiacCycle(rs.orientParams);
    return simulateCardiacCycle(getParamsForCondition(activeCase.conditionId));
  }, [followingInstructor, rs.mode, rs.orientParams, activeCase.conditionId]);

  const activeU = followingInstructor && rs.mode === 'orient' ? rs.orientPhaseU : rs.casePhaseU;
  const activeSample = useMemo(() => {
    const uNorm = ((activeU % 1) + 1) % 1;
    const idx = Math.min(activeSim.samples.length - 1, Math.floor(uNorm * activeSim.samples.length));
    return activeSim.samples[idx];
  }, [activeSim, activeU]);

  const voteSummary = roomSession.getVoteSummary(activeCase.id, shuffledChoices);

  useEffect(() => {
    if (voteSummary.myVote) {
      setPickedChoice(voteSummary.myVote.choice as CycleConditionId);
      setReasoningInput(voteSummary.myVote.reasoning || '');
    } else {
      setPickedChoice(null);
      setReasoningInput('');
    }
    setVoteSavedToast(false);
  }, [activeCase.id, voteSummary.myVote?.choice, voteSummary.myVote?.reasoning]);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = codeInput.trim().toUpperCase();
    if (!cleanCode) {
      setJoinError('Enter the 6-character room code shown on the instructor screen.');
      return;
    }
    const studentName = nameInput.trim() || 'Student';
    try {
      window.localStorage.setItem('cardiac_student_name', studentName);
    } catch {
      // ignore
    }
    try {
      setJoinError('');
      await roomSession.connect(cleanCode, 'student', studentName, false);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Could not join room.');
    }
  };

  const handleVoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickedChoice) return;
    await roomSession.submitVote(
      activeCase.id,
      pickedChoice,
      reasoningInput,
      roomSession.displayName,
      pickedChoice === activeCase.conditionId
    );
    setVoteSavedToast(true);
  };

  if (!snap.connected || roomSession.role !== 'student') {
    return (
      <div className="module-stack">
        <section className="card hero-card join-card">
          <span className="badge badge-teal">Live Classroom Student View</span>
          <h2>Join Your Instructor’s Cardiac Cycle Session</h2>
          <p className="muted-text">
            Enter your name and the 6-character room code to see your instructor’s live Wiggers pointer, pinned annotations, animated heart valves, PV loops, and live class polls.
          </p>

          <form onSubmit={handleJoinSubmit} className="join-form">
            <div className="join-fields">
              <div className="settings-field">
                <label htmlFor="stu-display-name" className="kv-label">Your Name</label>
                <input
                  id="stu-display-name"
                  name="studentName"
                  type="text"
                  maxLength={32}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Jordan P."
                  className="text-input"
                />
              </div>

              <div className="settings-field">
                <label htmlFor="stu-room-code" className="kv-label">Room Code</label>
                <input
                  id="stu-room-code"
                  name="roomCode"
                  type="text"
                  maxLength={8}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. CRD101"
                  className="text-input room-code-input"
                />
              </div>
            </div>

            {joinError && <p className="neg-text">{joinError}</p>}

            <div className="toolbar-actions">
              <button type="submit" className="btn btn-primary btn-lg">
                Join Live Classroom →
              </button>
              <button type="button" className="btn btn-outline" onClick={onGoToTakeHome}>
                Open Self-Paced Take-Home Studio
              </button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  const targetCanvasId = rs.mode === 'orient' ? `orient-${rs.orientTab}` : activeCase.id;
  const currentPointer =
    rs.livePointer && rs.livePointer.targetId === targetCanvasId ? rs.livePointer : null;
  const currentPins = rs.annotations?.[targetCanvasId] || [];
  const trueMeta = CYCLE_CONDITION_CATALOG[activeCase.conditionId];
  const m = activeSim.metrics;
  const spotlitEntry = rs.spotlightReasoningId
    ? voteSummary.entries.find((e) => e.id === rs.spotlightReasoningId)
    : null;

  return (
    <div className="module-stack">
      <section className="card session-bar">
        <div className="session-bar-left">
          <span className="room-pill">ROOM {snap.roomCode}</span>
          <span className="sync-badge">
            <span className="sync-dot" />
            {followingInstructor ? 'Synced to Instructor Screen' : 'Free Browse Mode'}
          </span>
          <span className="muted-text">
            Signed in as <strong>{roomSession.displayName}</strong>
          </span>
        </div>

        <button type="button" className="btn btn-sm btn-outline" onClick={() => roomSession.disconnect()}>
          Leave Room
        </button>
      </section>

      {!followingInstructor && (
        <div className="card">
          <div className="pill-tabs compact">
            {CLASSROOM_CASES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`pill-tab ${freeCaseId === c.id ? 'active' : ''}`}
                onClick={() => setFreeCaseId(c.id)}
              >
                {c.shortLabel}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SYNCED ORIENTATION */}
      {followingInstructor && rs.mode === 'orient' && (
        <section className="card">
          <div className="module-top-row">
            <div>
              <span className="badge badge-teal">Instructor-Led Orientation</span>
              <h3>
                {rs.orientTab === 'ap'
                  ? 'Cardiac Action Potentials & E-C Coupling'
                  : rs.orientTab === 'guyton'
                    ? 'Guyton Venous Return & Cardiac Function Curves'
                    : rs.orientTab === 'starling'
                      ? 'Volumes (EDV, ESV, SV, CO) & Frank-Starling Law'
                      : 'Synchronized Wiggers Diagram, Heart Valves & PV Loop'}
              </h3>
            </div>
          </div>

          {rs.orientTab === 'ap' ? (
            <div style={{ marginTop: 12 }}>
              <CardiacActionPotentialLab perturbation={rs.orientApPerturbation} readOnly />
            </div>
          ) : rs.orientTab === 'guyton' ? (
            <div style={{ marginTop: 12 }}>
              <GuytonCurveChart scenario={rs.orientGuytonScenario} readOnly />
            </div>
          ) : rs.orientTab === 'starling' ? (
            <div className="module-stack" style={{ marginTop: 12 }}>
              <div className="formula-cards-grid">
                <div className="formula-card">
                  <span className="formula-kicker">EDV (Preload)</span>
                  <strong>{activeSim.metrics.edvMl} mL</strong>
                  <small>Max filling volume</small>
                </div>
                <div className="formula-card">
                  <span className="formula-kicker">ESV (Residual)</span>
                  <strong>{activeSim.metrics.esvMl} mL</strong>
                  <small>Post-systole remainder</small>
                </div>
                <div className="formula-card">
                  <span className="formula-kicker">SV = EDV − ESV</span>
                  <strong>
                    {activeSim.metrics.svMl} mL <small>({activeSim.metrics.efPct}% EF)</small>
                  </strong>
                  <small>Volume pumped per beat</small>
                </div>
                <div className="formula-card">
                  <span className="formula-kicker">CO = HR × SV</span>
                  <strong>{activeSim.metrics.coLMin} L/min</strong>
                  <small>{activeSim.metrics.hrBpm} bpm</small>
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
            <div className="cycle-visuals-grid" style={{ marginTop: 12 }}>
              <WiggersDiagramCanvas
                simulation={activeSim}
                normalBaseline={normalBaseline}
                showNormalGhost={rs.showNormalGhost}
                phaseU={rs.orientPhaseU}
                theme={theme}
                livePointer={currentPointer}
                pinnedLabels={currentPins}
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
          )}
        </section>
      )}

      {/* SYNCED CASE */}
      {(!followingInstructor || rs.mode === 'case') && (
        <>
          <section className="card">
            <div className="module-top-row">
              <div>
                <span className="badge badge-red">{activeCase.shortLabel} · Live Class Case</span>
                <h2>{activeCase.title}</h2>
                <p className="muted-text">{activeCase.vignette}</p>
              </div>
              <div className="vitals-pill">{activeCase.vitals}</div>
            </div>

            <div className="cycle-visuals-grid" style={{ marginTop: 14 }}>
              <WiggersDiagramCanvas
                simulation={activeSim}
                normalBaseline={normalBaseline}
                showNormalGhost={isCaseRevealed ? true : rs.showNormalGhost}
                hideHints={!isCaseRevealed}
                phaseU={rs.casePhaseU}
                theme={theme}
                livePointer={currentPointer}
                pinnedLabels={currentPins}
              />
              <div className="side-models-col">
                {isCaseRevealed && (
                  <AnimatedHeartCycleModel sample={activeSample} conditionId={activeCase.conditionId} compact />
                )}
                <PvLoopChart
                  simulation={activeSim}
                  normalBaseline={normalBaseline}
                  showNormalGhost={isCaseRevealed ? true : rs.showNormalGhost}
                  hideHints={!isCaseRevealed}
                  phaseU={rs.casePhaseU}
                  size={260}
                />
              </div>
            </div>
          </section>

          {followingInstructor && rs.caseStage === 0 && (
            <section className="card">
              <div className="teaching-callout">
                <strong>Step 1: Inspect the Pressures, Volume, ECG &amp; Heart Sounds</strong>
                <p>Watch your instructor’s red pointer and numbered pins — the poll will open on your screen shortly.</p>
              </div>
            </section>
          )}

          {(!followingInstructor || rs.caseStage === 1) && rs.pollStatus !== 'revealed' && (
            <section className="card">
              <h4>Submit Your Diagnosis &amp; Reasoning</h4>
              {rs.pollStatus === 'closed' && followingInstructor ? (
                <p className="muted-text">Poll is currently closed — awaiting instructor reveal.</p>
              ) : (
                <form onSubmit={handleVoteSubmit} className="module-stack" style={{ marginTop: 10 }}>
                  <div className="mcq-list">
                    {shuffledChoices.map((choiceId, idx) => (
                      <button
                        key={choiceId}
                        type="button"
                        className={`mcq-option ${pickedChoice === choiceId ? 'mcq-selected-pending' : ''}`}
                        onClick={() => {
                          setPickedChoice(choiceId);
                          setVoteSavedToast(false);
                        }}
                      >
                        <span className="mcq-letter">{String.fromCharCode(65 + idx)}</span>
                        <span className="mcq-text">
                          <strong>{CYCLE_CONDITION_CATALOG[choiceId].name}</strong>
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="settings-field">
                    <label htmlFor="stu-reasoning-input" className="kv-label">
                      Why did you pick this? (Optional — anonymized if spotlighted)
                    </label>
                    <input
                      id="stu-reasoning-input"
                      name="studentReasoning"
                      type="text"
                      maxLength={200}
                      value={reasoningInput}
                      onChange={(e) => {
                        setReasoningInput(e.target.value);
                        setVoteSavedToast(false);
                      }}
                      placeholder="Explain what curves, pressures, volume, or sounds led to your answer…"
                      className="text-input full-width-input"
                    />
                  </div>

                  <div className="toolbar-actions">
                    <button type="submit" className="btn btn-primary btn-lg" disabled={!pickedChoice}>
                      {voteSummary.myVote ? 'Update Vote' : 'Submit Vote'}
                    </button>
                    {voteSavedToast && <span className="pos-text">✓ Vote recorded! Waiting for class reveal…</span>}
                  </div>
                </form>
              )}
            </section>
          )}

          {(rs.caseStage === 2 || rs.pollStatus === 'revealed') && (
            <section className="card">
              <div className={`result-banner ${voteSummary.myVote?.choice === activeCase.conditionId ? 'pass' : 'fail'}`}>
                <div className="result-headline">
                  <div>
                    <span className="badge badge-teal">{trueMeta.urgencyLabel}</span>
                    <h3>
                      {voteSummary.myVote
                        ? voteSummary.myVote.choice === activeCase.conditionId
                          ? `✓ Correct: ${trueMeta.name}`
                          : `✗ Answer: ${trueMeta.name}`
                        : `Answer Revealed: ${trueMeta.name}`}
                    </h3>
                  </div>
                </div>

                {spotlitEntry && (
                  <div className="spotlight-quote-card">
                    <span className="badge badge-teal">Instructor Spotlit Reasoning</span>
                    <p>“{spotlitEntry.reasoning}”</p>
                  </div>
                )}

                <div className="poll-bars-stack">
                  <div className="canvas-section-label">
                    <span>
                      Class Poll Results ({voteSummary.total} vote{voteSummary.total === 1 ? '' : 's'})
                    </span>
                  </div>
                  {activeCase.choices.map((choiceId, idx) => {
                    const count = voteSummary.counts[choiceId] || 0;
                    const pct = voteSummary.total > 0 ? Math.round((count / voteSummary.total) * 100) : 0;
                    const isTrue = choiceId === activeCase.conditionId;
                    return (
                      <div key={choiceId} className={`poll-bar-row ${isTrue ? 'is-true-bar' : ''}`}>
                        <div className="poll-bar-label">
                          <span className="mcq-letter">{String.fromCharCode(65 + idx)}</span>
                          <strong>{CYCLE_CONDITION_CATALOG[choiceId].shortName}</strong>
                          {isTrue && <span className="mcq-tag ok">Correct</span>}
                        </div>
                        <div className="poll-track">
                          <div className="poll-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="mono-cell">{pct}%</span>
                      </div>
                    );
                  })}
                </div>

                <div className="systematic-readout-grid">
                  <div className="sys-cell"><span>EDV / ESV</span><strong>{m.edvMl} / {m.esvMl} mL</strong></div>
                  <div className="sys-cell"><span>SV / EF</span><strong>{m.svMl} mL ({m.efPct}%)</strong></div>
                  <div className="sys-cell"><span>BP (S/D)</span><strong>{m.sbpMmHg}/{m.dbpMmHg} mmHg</strong></div>
                  <div className="sys-cell"><span>LV Peak</span><strong>{m.lvPeakMmHg} mmHg</strong></div>
                  <div className="sys-cell"><span>LA v-Wave</span><strong>{m.laPeakVWaveMmHg} mmHg</strong></div>
                  <div className="sys-cell"><span>Murmur</span><strong>{trueMeta.shortName}</strong></div>
                </div>

                <div className="atlas-columns">
                  <ul className="criteria-list">
                    {trueMeta.keyFindings.map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                  <div className="teaching-callout neutral">
                    <strong>Clinical Pearl</strong>
                    <p>{trueMeta.clinicalPearl}</p>
                  </div>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
