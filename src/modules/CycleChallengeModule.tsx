import React, { useMemo, useState } from 'react';
import { PvLoopChart } from '../components/PvLoopChart';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { CYCLE_CONDITION_CATALOG } from '../cycle/catalog';
import { getParamsForCondition, simulateCardiacCycle } from '../cycle/physiology';
import { createPrng } from '../cycle/prng';
import {
  BOX_INTERVALS,
  createInitialSrsState,
  generateMcqOptions,
  loadSrsState,
  recordSrsAnswer,
  saveSrsState,
  SelectionReason,
  selectNextSrsCondition,
  SpacedRepetitionState,
} from '../cycle/spacedRepetition';
import { CycleConditionId } from '../cycle/types';

interface CycleChallengeModuleProps {
  theme: 'light' | 'dark';
}

const ALL_CONDITIONS = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];
const REASON_LABELS: Record<SelectionReason, { label: string; cls: string }> = {
  new: { label: '🆕 New State', cls: 'badge-blue' },
  review_missed: { label: '🔁 Spaced Review (Missed Earlier)', cls: 'badge-red' },
  spaced_check: { label: '📈 Mastery Check', cls: 'badge-teal' },
  missed_drill: { label: '🎯 Missed Focus Drill', cls: 'badge-red' },
};

export const CycleChallengeModule: React.FC<CycleChallengeModuleProps> = ({ theme }) => {
  const [srsState, setSrsState] = useState<SpacedRepetitionState>(() => loadSrsState());
  const [caseSnapshot, setCaseSnapshot] = useState<SpacedRepetitionState>(() => loadSrsState());
  const [drillMissedOnly, setDrillMissedOnly] = useState(false);
  const [showTracker, setShowTracker] = useState(false);
  const [showNormalGhost, setShowNormalGhost] = useState(false);
  const [seed, setSeed] = useState<number>(() => (Date.now() ^ 0x13579) & 0x7fffffff);

  const normalBaseline = useMemo(() => simulateCardiacCycle(getParamsForCondition('normal')), []);

  const activeCase = useMemo(() => {
    const rng = createPrng(seed);
    const { conditionId, reason } = selectNextSrsCondition(caseSnapshot, ALL_CONDITIONS, rng, drillMissedOnly);
    const mcqOptions = generateMcqOptions(conditionId, ALL_CONDITIONS, rng, 5);
    const base = getParamsForCondition(conditionId);
    const sim = simulateCardiacCycle({
      ...base,
      hrBpm: Math.max(55, Math.min(125, base.hrBpm + rng.int(-6, 6))),
    });
    return { conditionId, reason, mcqOptions, sim };
  }, [seed, caseSnapshot, drillMissedOnly]);

  const [selectedChoice, setSelectedChoice] = useState<CycleConditionId | null>(null);
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; nextBox: number; intervalCases: number } | null>(null);

  const nextCase = (nextSnap: SpacedRepetitionState = srsState) => {
    setCaseSnapshot(nextSnap);
    setSeed((s) => (s * 1664525 + 1013904223) >>> 0 || 333333);
    setSelectedChoice(null);
    setFeedback(null);
  };

  const handleSelectMcq = (chosen: CycleConditionId) => {
    if (feedback !== null) return;
    setSelectedChoice(chosen);
    const isCorrect = chosen === activeCase.conditionId;
    const { nextState, nextBox, intervalCases } = recordSrsAnswer(srsState, activeCase.conditionId, isCorrect);
    setSrsState(nextState);
    saveSrsState(nextState);
    setFeedback({ isCorrect, nextBox, intervalCases });
  };

  const missedCount = ALL_CONDITIONS.filter(
    (id) => srsState.mastery[id].wrong > 0 && srsState.mastery[id].box <= 2
  ).length;
  const masteredCount = ALL_CONDITIONS.filter(
    (id) => srsState.mastery[id].attempts > 0 && srsState.mastery[id].box >= 4
  ).length;
  const accPct =
    srsState.totalAnswered === 0 ? '—' : `${Math.round((srsState.totalCorrect / srsState.totalAnswered) * 100)}%`;

  const trueMeta = CYCLE_CONDITION_CATALOG[activeCase.conditionId];
  const m = activeCase.sim.metrics;
  const reasonBadge = REASON_LABELS[activeCase.reason];

  return (
    <div className="module-stack">
      <section className="card">
        <div className="module-top-row">
          <div>
            <div className="badge-row">
              <span className="badge badge-red">Stage 4 · Spaced-Repetition MCQ Mastery</span>
              <span className={`badge ${reasonBadge.cls}`}>{reasonBadge.label}</span>
            </div>
            <h2>Identify the Cardiac Cycle Pathology or Hemodynamic Shift</h2>
            <p className="muted-text">
              Missed items drop to Box 1 and reappear in 2 cases; correct diagnoses advance through Leitner Boxes 1–5.
            </p>
          </div>
          <div className="stats-strip">
            <div className="stat-pill"><span>Streak</span><strong>{srsState.streak} 🔥</strong></div>
            <div className="stat-pill"><span>Answered</span><strong>{srsState.totalAnswered}</strong></div>
            <div className="stat-pill"><span>Accuracy</span><strong>{accPct}</strong></div>
            <div className="stat-pill"><span>Due/Missed</span><strong>{missedCount}</strong></div>
            <div className="stat-pill"><span>Mastered</span><strong>{masteredCount}/10</strong></div>
          </div>
        </div>

        <div className="toolbar-row">
          <div className="toolbar-actions">
            <button
              type="button"
              className={`btn btn-sm ${drillMissedOnly ? 'btn-primary' : 'btn-outline'}`}
              disabled={missedCount === 0 && !drillMissedOnly}
              onClick={() => {
                setDrillMissedOnly((v) => !v);
                nextCase();
              }}
            >
              {drillMissedOnly ? `✓ Drilling Missed (${missedCount})` : `Drill Missed (${missedCount})`}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${showNormalGhost ? 'btn-teal' : 'btn-outline'}`}
              onClick={() => setShowNormalGhost((g) => !g)}
            >
              {showNormalGhost ? '✓ Normal Ghost On' : 'Hint: Normal Ghost'}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${showTracker ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setShowTracker((v) => !v)}
            >
              {showTracker ? 'Hide Mastery Tracker' : '📊 Mastery Tracker'}
            </button>
          </div>
        </div>

        {showTracker && (
          <div className="srs-tracker-drawer">
            <div className="srs-drawer-head">
              <div>
                <strong>Spaced Repetition Mastery (Leitner Boxes 1–5)</strong>
                <p className="muted-text">
                  Intervals: Box 1 = {BOX_INTERVALS[1]} · Box 2 = {BOX_INTERVALS[2]} · Box 3 = {BOX_INTERVALS[3]} · Box 4 = {BOX_INTERVALS[4]} · Box 5 = {BOX_INTERVALS[5]} cases.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => {
                  const fresh = createInitialSrsState();
                  setSrsState(fresh);
                  saveSrsState(fresh);
                  nextCase(fresh);
                }}
              >
                Reset Progress
              </button>
            </div>
            <div className="srs-grid">
              {ALL_CONDITIONS.map((id) => {
                const st = srsState.mastery[id];
                const isDue = st.attempts > 0 && st.dueAtIndex <= srsState.caseIndex;
                return (
                  <div key={id} className={`srs-item ${st.lastResult === 'wrong' ? 'is-missed' : ''} ${st.box >= 4 && st.attempts > 0 ? 'is-mastered' : ''}`}>
                    <div className="srs-item-top">
                      <strong>{CYCLE_CONDITION_CATALOG[id].shortName}</strong>
                      <span className="srs-box-pill">Box {st.box}</span>
                    </div>
                    <div className="srs-item-stats">
                      <span className="pos-text">✓ {st.correct}</span>
                      <span className="neg-text">✗ {st.wrong}</span>
                      <span className="muted-text">{st.attempts === 0 ? 'Unseen' : isDue ? 'Due now' : `In ${st.dueAtIndex - srsState.caseIndex}`}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="cycle-visuals-grid">
          <WiggersDiagramCanvas
            simulation={activeCase.sim}
            normalBaseline={normalBaseline}
            showNormalGhost={showNormalGhost || feedback !== null}
            theme={theme}
          />
          <div className="side-models-col">
            <PvLoopChart
              simulation={activeCase.sim}
              normalBaseline={normalBaseline}
              showNormalGhost={showNormalGhost || feedback !== null}
              size={270}
            />
            <div className="tele-pill-row">
              <span className="step-chip">BP: {m.sbpMmHg}/{m.dbpMmHg}</span>
              <span className="step-chip">LV Peak: {m.lvPeakMmHg}</span>
              <span className="step-chip">EF: {m.efPct}%</span>
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="mcq-header-row">
          <div>
            <h4>Select the Best Diagnosis or Hemodynamic State</h4>
          </div>
          {feedback ? (
            <button type="button" className="btn btn-primary btn-lg" onClick={() => nextCase()}>
              Next Spaced-Repetition Case →
            </button>
          ) : (
            <button type="button" className="btn btn-outline" onClick={() => nextCase()}>
              Skip Case
            </button>
          )}
        </div>

        <div className="mcq-list challenge-mcq-grid">
          {activeCase.mcqOptions.map((optionId, idx) => {
            const answered = feedback !== null;
            const isTrue = optionId === activeCase.conditionId;
            const isSelected = selectedChoice === optionId;
            return (
              <button
                key={optionId}
                type="button"
                disabled={answered}
                className={`mcq-option ${answered && isTrue ? 'mcq-correct' : ''} ${answered && isSelected && !isTrue ? 'mcq-wrong' : ''}`}
                onClick={() => handleSelectMcq(optionId)}
              >
                <span className="mcq-letter">{String.fromCharCode(65 + idx)}</span>
                <span className="mcq-text"><strong>{CYCLE_CONDITION_CATALOG[optionId].name}</strong></span>
                {answered && isTrue && <span className="mcq-tag ok">Correct</span>}
                {answered && isSelected && !isTrue && <span className="mcq-tag bad">Your Pick</span>}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div className={`result-banner ${feedback.isCorrect ? 'pass' : 'fail'}`}>
            <div className="result-headline">
              <div>
                <span className="step-chip">
                  {feedback.isCorrect
                    ? `SRS: Promoted to Box ${feedback.nextBox} (review in ${feedback.intervalCases} cases)`
                    : `SRS: Dropped to Box 1 (re-queued in ${feedback.intervalCases} cases)`}
                </span>
                <h3>{feedback.isCorrect ? `✓ Correct: ${trueMeta.name}` : `✗ Correct Answer: ${trueMeta.name}`}</h3>
              </div>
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
        )}
      </section>
    </div>
  );
};
