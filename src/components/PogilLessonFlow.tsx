import React, { useMemo, useState } from 'react';
import { createPrng } from '../cycle/prng';
import { ArrowDir } from '../cycle/step1Physiology';

export type PogilStage = 'baseline' | 'effect' | 'compensated';

export interface PogilCaseConfig {
  id: string;
  label: string;
  clinicalStem: string;
  explorePrompt: string;
  exploreQuestion?: string;
  exploreChoices?: string[];
  exploreCorrectIndex?: number;
  exploreTakeaway?: string;
  effectQuestion: string;
  effectChoices: string[];
  effectCorrectIndex: number;
  effectArrows?: Array<{ variable: string; expected: ArrowDir }>;
  effectTitle: string;
  effectMechanism: string;
  compPrompt: string;
  compQuestion: string;
  compChoices: string[];
  compCorrectIndex: number;
  compArrows?: Array<{ variable: string; expected: ArrowDir }>;
  compTitle: string;
  compMechanism: string;
  step1Rule: string;
}

interface PogilLessonFlowProps {
  cases: PogilCaseConfig[];
  activeCaseId: string;
  onSelectCase: (caseId: string) => void;
  onStageChange: (caseId: string, stage: PogilStage) => void;
  onComplete: () => void;
}

interface CaseState {
  explorePick: number | null;
  exploreSubmitted: boolean;
  stage: PogilStage;
  inspectStage: PogilStage;
  effectPick: number | null;
  effectArrowPicks: Record<string, ArrowDir>;
  effectSubmitted: boolean;
  compPick: number | null;
  compArrowPicks: Record<string, ArrowDir>;
  compSubmitted: boolean;
}

const INITIAL_CASE_STATE: CaseState = {
  explorePick: null,
  exploreSubmitted: false,
  stage: 'baseline',
  inspectStage: 'baseline',
  effectPick: null,
  effectArrowPicks: {},
  effectSubmitted: false,
  compPick: null,
  compArrowPicks: {},
  compSubmitted: false,
};

const ARROW_OPTS: Array<{ dir: ArrowDir; symbol: string; text: string }> = [
  { dir: 'up', symbol: '↑', text: 'Increase' },
  { dir: 'same', symbol: '↔', text: 'Same' },
  { dir: 'down', symbol: '↓', text: 'Decrease' },
];

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleWithSeed(choices: string[], correctIndex: number, seed: number) {
  const rng = createPrng(seed);
  const indexed = choices.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    choices: indexed.map((x) => x.text),
    correctIndex: indexed.findIndex((x) => x.isCorrect),
  };
}

export const PogilLessonFlow: React.FC<PogilLessonFlowProps> = ({
  cases,
  activeCaseId,
  onSelectCase,
  onStageChange,
  onComplete,
}) => {
  const [sessionSeed] = useState<number>(() => (Date.now() ^ 0x504f47) & 0x7fffffff);
  const [stateByCase, setStateByCase] = useState<Record<string, CaseState>>({});
  const [completedCases, setCompletedCases] = useState<string[]>([]);

  const activeCase = cases.find((c) => c.id === activeCaseId) ?? cases[0];
  const st: CaseState = stateByCase[activeCase.id] ?? INITIAL_CASE_STATE;
  const hasExploreGate = Boolean(activeCase.exploreQuestion && activeCase.exploreChoices && activeCase.exploreChoices.length > 0);
  const exploreUnlocked = !hasExploreGate || st.exploreSubmitted;

  const shuffledByCase = useMemo(() => {
    const map: Record<
      string,
      {
        explore: { choices: string[]; correctIndex: number } | null;
        effect: { choices: string[]; correctIndex: number };
        comp: { choices: string[]; correctIndex: number };
      }
    > = {};
    cases.forEach((c) => {
      const h = hashId(c.id);
      map[c.id] = {
        explore:
          c.exploreChoices && c.exploreChoices.length > 0
            ? shuffleWithSeed(c.exploreChoices, c.exploreCorrectIndex ?? 0, (sessionSeed + h * 7 + 11) & 0x7fffffff)
            : null,
        effect: shuffleWithSeed(c.effectChoices, c.effectCorrectIndex, (sessionSeed + h) & 0x7fffffff),
        comp: shuffleWithSeed(c.compChoices, c.compCorrectIndex, (sessionSeed + h * 3 + 41) & 0x7fffffff),
      };
    });
    return map;
  }, [cases, sessionSeed]);

  const sh = shuffledByCase[activeCase.id];

  const updateCase = (updater: (curr: CaseState) => CaseState) => {
    setStateByCase((prev) => ({
      ...prev,
      [activeCase.id]: updater(prev[activeCase.id] ?? INITIAL_CASE_STATE),
    }));
  };

  const handleSelectCase = (id: string) => {
    const nextState = stateByCase[id] ?? INITIAL_CASE_STATE;
    onSelectCase(id);
    onStageChange(id, nextState.inspectStage);
  };

  const effectArrowsReady =
    !activeCase.effectArrows ||
    activeCase.effectArrows.every((row) => st.effectArrowPicks[row.variable] !== undefined);
  const readyEffect = st.effectPick !== null && effectArrowsReady;

  const compArrowsReady =
    !activeCase.compArrows ||
    activeCase.compArrows.every((row) => st.compArrowPicks[row.variable] !== undefined);
  const readyComp = st.compPick !== null && compArrowsReady;

  const submitExplore = () => {
    if (st.explorePick === null) return;
    updateCase((curr) => ({
      ...curr,
      exploreSubmitted: true,
    }));
  };

  const submitEffect = () => {
    if (!readyEffect) return;
    updateCase((curr) => ({
      ...curr,
      effectSubmitted: true,
      stage: 'effect',
      inspectStage: 'effect',
    }));
    onStageChange(activeCase.id, 'effect');
  };

  const submitComp = () => {
    if (!readyComp) return;
    updateCase((curr) => ({
      ...curr,
      compSubmitted: true,
      stage: 'compensated',
      inspectStage: 'compensated',
    }));
    if (!completedCases.includes(activeCase.id)) {
      setCompletedCases((prev) => [...prev, activeCase.id]);
    }
    onStageChange(activeCase.id, 'compensated');
    onComplete();
  };

  const setReplayStage = (target: PogilStage) => {
    updateCase((curr) => ({ ...curr, inspectStage: target }));
    onStageChange(activeCase.id, target);
  };

  const resetCase = () => {
    setStateByCase((prev) => ({ ...prev, [activeCase.id]: INITIAL_CASE_STATE }));
    onStageChange(activeCase.id, 'baseline');
  };

  return (
    <div className="module-stack">
      {cases.length > 1 && (
        <div className="lesson-top-row" style={{ alignItems: 'center' }}>
          <div className="pill-tabs compact">
            {cases.map((c) => {
              const done = completedCases.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`pill-tab ${activeCase.id === c.id ? 'active' : ''}`}
                  onClick={() => handleSelectCase(c.id)}
                >
                  {done ? '✓ ' : ''}
                  {c.label}
                </button>
              );
            })}
          </div>
          <span className="badge badge-teal">
            {completedCases.length}/{cases.length} POGIL cases reasoned
          </span>
        </div>
      )}

      {/* POGIL 3-Phase Progress Strip */}
      <div className="pogil-progress-strip">
        <div
          className={`pogil-stage-pill ${
            !exploreUnlocked ? 'is-active' : 'is-done'
          } ${!hasExploreGate && st.stage === 'baseline' ? 'is-active' : ''}`}
        >
          <span>1</span> {hasExploreGate ? 'Explore Raw Model' : 'Inspect Baseline & Predict'}
        </div>
        <div
          className={`pogil-stage-pill ${
            exploreUnlocked && st.stage === 'baseline'
              ? 'is-active'
              : st.stage !== 'baseline'
                ? 'is-done'
                : ''
          }`}
        >
          <span>2</span> {hasExploreGate ? 'Predict Primary Effect' : 'See Effect & Predict Compensation'}
        </div>
        <div
          className={`pogil-stage-pill ${
            st.stage === 'effect' ? 'is-active' : st.stage === 'compensated' ? 'is-done is-active' : ''
          }`}
        >
          <span>3</span> {hasExploreGate ? 'Compensation & Synthesis' : 'Compensated State & Synthesis'}
        </div>
      </div>

      {/* Stage Replay Switcher once Stage 2/3 unlocked */}
      {st.stage !== 'baseline' && (
        <div className="lesson-top-row" style={{ alignItems: 'center' }}>
          <div className="pill-tabs compact">
            <button
              type="button"
              className={`pill-tab ${st.inspectStage === 'baseline' ? 'active' : ''}`}
              onClick={() => setReplayStage('baseline')}
            >
              Inspect: Baseline
            </button>
            <button
              type="button"
              className={`pill-tab ${st.inspectStage === 'effect' ? 'active' : ''}`}
              onClick={() => setReplayStage('effect')}
            >
              Inspect: Primary Effect
            </button>
            {st.stage === 'compensated' && (
              <button
                type="button"
                className={`pill-tab ${st.inspectStage === 'compensated' ? 'active' : ''}`}
                onClick={() => setReplayStage('compensated')}
              >
                Inspect: Compensated
              </button>
            )}
          </div>
          {st.stage === 'compensated' && (
            <button type="button" className="btn btn-outline btn-sm" onClick={resetCase}>
              Reset Case
            </button>
          )}
        </div>
      )}

      {/* Clinical Scenario Stem */}
      <div className="pogil-stem-box">
        <span className="badge badge-red">POGIL Inquiry · {activeCase.label}</span>
        <p style={{ marginTop: 4 }}>{activeCase.clinicalStem}</p>
        <p className="muted-text" style={{ marginTop: 4, fontSize: '0.84rem' }}>
          {activeCase.explorePrompt}
        </p>
      </div>

      {/* STAGE 0 / MODEL EXPLORATION CHECK (WHEN PRESENT) */}
      {hasExploreGate && sh.explore && (
        <div className="pogil-card">
          <div className="qc-header">
            <span className="badge badge-blue">Part 1 · Explore &amp; Orient to the Model</span>
            {st.exploreSubmitted && (
              <strong className={st.explorePick === sh.explore.correctIndex ? 'pos-text' : 'neg-text'}>
                {st.explorePick === sh.explore.correctIndex ? '✓ Model reading verified' : '✗ Compare raw model'}
              </strong>
            )}
          </div>
          <p className="qc-question">{activeCase.exploreQuestion}</p>
          <div className="choice-row">
            {sh.explore.choices.map((c, idx) => {
              const picked = st.explorePick === idx;
              const isTrue = idx === (sh.explore?.correctIndex ?? -1);
              return (
                <button
                  key={c}
                  type="button"
                  disabled={st.exploreSubmitted}
                  className={`choice-btn ${!st.exploreSubmitted && picked ? 'is-selected' : ''} ${
                    st.exploreSubmitted && isTrue ? 'is-true-dx' : ''
                  } ${st.exploreSubmitted && picked && !isTrue ? 'is-wrong-dx' : ''}`}
                  onClick={() => updateCase((curr) => ({ ...curr, explorePick: idx }))}
                >
                  {c}
                </button>
              );
            })}
          </div>

          {!st.exploreSubmitted ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={st.explorePick === null}
              onClick={submitExplore}
            >
              Confirm Model Reading &amp; Unlock Prediction →
            </button>
          ) : (
            activeCase.exploreTakeaway && (
              <div className="teaching-callout neutral" style={{ marginTop: 4 }}>
                <strong>Model Observation Confirmed</strong>
                <p>{activeCase.exploreTakeaway}</p>
              </div>
            )
          )}
        </div>
      )}

      {exploreUnlocked && (
        <div className={st.stage !== 'baseline' ? 'atlas-columns' : 'module-stack'}>
          {/* STAGE 2: PREDICT PRIMARY EFFECT */}
          <div className="pogil-card">
            <div className="qc-header">
              <span className="badge badge-teal">
                {hasExploreGate ? 'Part 2 · Reason Through Primary Effect' : 'Step A · Reason Through Primary Effect'}
              </span>
              {st.effectSubmitted && (
                <strong className={st.effectPick === sh.effect.correctIndex ? 'pos-text' : 'neg-text'}>
                  {st.effectPick === sh.effect.correctIndex ? '✓ Reasoning matched' : '✗ Compare model shift'}
                </strong>
              )}
            </div>
            <p className="qc-question">{activeCase.effectQuestion}</p>

            <div className="choice-row">
              {sh.effect.choices.map((c, idx) => {
                const picked = st.effectPick === idx;
                const isTrue = idx === sh.effect.correctIndex;
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={st.effectSubmitted}
                    className={`choice-btn ${!st.effectSubmitted && picked ? 'is-selected' : ''} ${
                      st.effectSubmitted && isTrue ? 'is-true-dx' : ''
                    } ${st.effectSubmitted && picked && !isTrue ? 'is-wrong-dx' : ''}`}
                    onClick={() => updateCase((curr) => ({ ...curr, effectPick: idx }))}
                  >
                    {c}
                  </button>
                );
              })}
            </div>

            {activeCase.effectArrows && activeCase.effectArrows.length > 0 && (
              <div className="pogil-arrow-grid">
                {activeCase.effectArrows.map((row) => {
                  const pickedDir = st.effectArrowPicks[row.variable];
                  return (
                    <div
                      key={row.variable}
                      className={`pogil-arrow-row ${
                        st.effectSubmitted ? (pickedDir === row.expected ? 'is-correct' : 'is-wrong') : ''
                      }`}
                    >
                      <span>{row.variable}</span>
                      <div className="pogil-arrow-btns">
                        {ARROW_OPTS.map((opt) => {
                          const isSel = pickedDir === opt.dir;
                          const isExp = row.expected === opt.dir;
                          return (
                            <button
                              key={opt.dir}
                              type="button"
                              disabled={st.effectSubmitted}
                              className={`pogil-arrow-btn ${isSel ? 'is-selected' : ''} ${
                                st.effectSubmitted && isExp ? 'is-correct' : ''
                              } ${st.effectSubmitted && isSel && !isExp ? 'is-wrong' : ''}`}
                              onClick={() =>
                                updateCase((curr) => ({
                                  ...curr,
                                  effectArrowPicks: { ...curr.effectArrowPicks, [row.variable]: opt.dir },
                                }))
                              }
                            >
                              {opt.symbol} {opt.text}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {!st.effectSubmitted ? (
              <button type="button" className="btn btn-primary" disabled={!readyEffect} onClick={submitEffect}>
                Check Prediction &amp; Reveal Primary Effect →
              </button>
            ) : (
              <div className="teaching-callout neutral" style={{ marginTop: 4 }}>
                <strong>{activeCase.effectTitle}</strong>
                <p>{activeCase.effectMechanism}</p>
              </div>
            )}
          </div>

          {/* STAGE 3: PREDICT COMPENSATION (ONLY UNLOCKED AFTER PRIMARY EFFECT) */}
          {st.stage !== 'baseline' && (
            <div className="pogil-card">
              <div className="qc-header">
                <span className="badge badge-red">
                  {hasExploreGate ? 'Part 3 · Reason Through Compensation' : 'Step B · Reason Through Compensation'}
                </span>
                {st.compSubmitted && (
                  <strong className={st.compPick === sh.comp.correctIndex ? 'pos-text' : 'neg-text'}>
                    {st.compPick === sh.comp.correctIndex ? '✓ Compensation matched' : '✗ Review compensation'}
                  </strong>
                )}
              </div>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>{activeCase.compPrompt}</p>
              <p className="qc-question">{activeCase.compQuestion}</p>

              <div className="choice-row">
                {sh.comp.choices.map((c, idx) => {
                  const picked = st.compPick === idx;
                  const isTrue = idx === sh.comp.correctIndex;
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={st.compSubmitted}
                      className={`choice-btn ${!st.compSubmitted && picked ? 'is-selected' : ''} ${
                        st.compSubmitted && isTrue ? 'is-true-dx' : ''
                      } ${st.compSubmitted && picked && !isTrue ? 'is-wrong-dx' : ''}`}
                      onClick={() => updateCase((curr) => ({ ...curr, compPick: idx }))}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>

              {activeCase.compArrows && activeCase.compArrows.length > 0 && (
                <div className="pogil-arrow-grid">
                  {activeCase.compArrows.map((row) => {
                    const pickedDir = st.compArrowPicks[row.variable];
                    return (
                      <div
                        key={row.variable}
                        className={`pogil-arrow-row ${
                          st.compSubmitted ? (pickedDir === row.expected ? 'is-correct' : 'is-wrong') : ''
                        }`}
                      >
                        <span>{row.variable}</span>
                        <div className="pogil-arrow-btns">
                          {ARROW_OPTS.map((opt) => {
                            const isSel = pickedDir === opt.dir;
                            const isExp = row.expected === opt.dir;
                            return (
                              <button
                                key={opt.dir}
                                type="button"
                                disabled={st.compSubmitted}
                                className={`pogil-arrow-btn ${isSel ? 'is-selected' : ''} ${
                                  st.compSubmitted && isExp ? 'is-correct' : ''
                                } ${st.compSubmitted && isSel && !isExp ? 'is-wrong' : ''}`}
                                onClick={() =>
                                  updateCase((curr) => ({
                                    ...curr,
                                    compArrowPicks: { ...curr.compArrowPicks, [row.variable]: opt.dir },
                                  }))
                                }
                              >
                                {opt.symbol} {opt.text}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {!st.compSubmitted ? (
                <button type="button" className="btn btn-teal" disabled={!readyComp} onClick={submitComp}>
                  Check Reasoning &amp; Reveal Compensated State →
                </button>
              ) : (
                <div className="teaching-callout" style={{ marginTop: 4 }}>
                  <strong>{activeCase.compTitle}</strong>
                  <p>{activeCase.compMechanism}</p>
                  <p style={{ marginTop: 6 }}>
                    <strong>Step 1 Board Synthesis:</strong> {activeCase.step1Rule}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
