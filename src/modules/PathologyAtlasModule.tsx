import React, { useEffect, useMemo, useState } from 'react';
import { AnimatedHeartCycleModel } from '../components/AnimatedHeartCycleModel';
import { PvLoopChart } from '../components/PvLoopChart';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { CYCLE_CONDITION_CATALOG, DefinedChangeItem } from '../cycle/catalog';
import { getParamsForCondition, simulateCardiacCycle } from '../cycle/physiology';
import { createPrng } from '../cycle/prng';
import { ArrowDir, classifyGuytonArrow } from '../cycle/step1Physiology';
import { CycleConditionId } from '../cycle/types';

interface PathologyAtlasModuleProps {
  theme: 'light' | 'dark';
  onGoToMurmurs: () => void;
}

type PathologyPogilStage = 'observe' | 'deduce' | 'complete';
type CurveMetricKey = 'edv' | 'esv' | 'lvPeak';

const ALL_CONDITIONS = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];

const CURVE_ARROW_LABELS: Array<{ key: CurveMetricKey; label: string }> = [
  { key: 'edv', label: 'End-Diastolic Volume (EDV vs Normal Ghost)' },
  { key: 'esv', label: 'End-Systolic Volume (ESV vs Normal Ghost)' },
  { key: 'lvPeak', label: 'Peak LV Systolic Pressure (vs Normal Ghost)' },
];

function shuffleChoices(choices: string[], correctIndex: number, seed: number) {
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

function directionBadge(dir: DefinedChangeItem['direction']) {
  if (dir === 'up') return { symbol: '↑', cls: 'is-up' };
  if (dir === 'down') return { symbol: '↓', cls: 'is-down' };
  if (dir === 'same') return { symbol: '↔', cls: 'is-same' };
  return { symbol: '★', cls: 'is-special' };
}

export const PathologyAtlasModule: React.FC<PathologyAtlasModuleProps> = ({
  theme,
  onGoToMurmurs,
}) => {
  const [conditionId, setConditionId] = useState<CycleConditionId>('aortic_stenosis');
  const [showGhost, setShowGhost] = useState(true);
  const [showCapGuide, setShowCapGuide] = useState(false);
  const [phaseU, setPhaseU] = useState(0.28);
  const [playing, setPlaying] = useState(false);
  const [studyMode, setStudyMode] = useState<'pogil' | 'review'>('pogil');
  const [sessionSeed] = useState<number>(() => (Date.now() ^ 0x706174) & 0x7fffffff);

  const [observeArrowsByCond, setObserveArrowsByCond] = useState<
    Partial<Record<CycleConditionId, Partial<Record<CurveMetricKey, ArrowDir>>>>
  >({});
  const [observeSubmittedByCond, setObserveSubmittedByCond] = useState<Partial<Record<CycleConditionId, boolean>>>({});
  const [pickedByCond, setPickedByCond] = useState<Partial<Record<CycleConditionId, number>>>({});

  const normalBaseline = useMemo(() => simulateCardiacCycle(getParamsForCondition('normal')), []);
  const sim = useMemo(() => simulateCardiacCycle(getParamsForCondition(conditionId)), [conditionId]);

  const shuffledByCond = useMemo(() => {
    const map = {} as Record<CycleConditionId, { choices: string[]; correctIndex: number }>;
    ALL_CONDITIONS.forEach((id, idx) => {
      const f = CYCLE_CONDITION_CATALOG[id].figureItOut;
      map[id] = shuffleChoices(f.choices, f.correctIndex, sessionSeed + idx * 113 + 7);
    });
    return map;
  }, [sessionSeed]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setPhaseU((u) => Number(((u + 0.012) % 1).toFixed(3)));
    }, 55);
    return () => window.clearInterval(id);
  }, [playing]);

  const activeSample = useMemo(() => {
    const idx = Math.min(sim.samples.length - 1, Math.floor(phaseU * sim.samples.length));
    return sim.samples[idx];
  }, [sim, phaseU]);

  const meta = CYCLE_CONDITION_CATALOG[conditionId];
  const m = sim.metrics;
  const qShuffled = shuffledByCond[conditionId];

  const expectedObserve: Record<CurveMetricKey, ArrowDir> = {
    edv: classifyGuytonArrow(sim.metrics.edvMl, normalBaseline.metrics.edvMl, 5),
    esv: classifyGuytonArrow(sim.metrics.esvMl, normalBaseline.metrics.esvMl, 4),
    lvPeak: classifyGuytonArrow(sim.metrics.lvPeakMmHg, normalBaseline.metrics.lvPeakMmHg, 8),
  };

  const observeDone = Boolean(observeSubmittedByCond[conditionId]);
  const currentObservePicks = observeArrowsByCond[conditionId] ?? {};
  const readyObserve = CURVE_ARROW_LABELS.every((row) => currentObservePicks[row.key] !== undefined);
  const pickedIdx = pickedByCond[conditionId];
  const answeredDeduce = pickedIdx !== undefined;

  const pogilStage: PathologyPogilStage = !observeDone
    ? 'observe'
    : !answeredDeduce
      ? 'deduce'
      : 'complete';

  const telemetryUnlocked = studyMode === 'review' || observeDone;
  const deduceUnlocked = studyMode === 'review' || observeDone;
  const synthesisUnlocked = studyMode === 'review' || (observeDone && answeredDeduce);

  return (
    <div className="module-stack">
      <section className="card">
        <div className="module-top-row">
          <div>
            <span className="badge badge-teal">Stage 3 · Pathology &amp; Hemodynamic Shifts Atlas</span>
            <h2>Observe Curves → Deduce Mechanism → Define &amp; Memorize</h2>
            <p className="muted-text">
              Read the shifted Wiggers &amp; PV loop curves first against Normal Baseline, figure out what physically
              causes the shift, then lock in the defined changes with a memory hook.
            </p>
          </div>
          <div className="toolbar-actions">
            <button
              type="button"
              className={`btn btn-sm ${studyMode === 'pogil' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setStudyMode('pogil')}
            >
              POGIL Mode (3-Stage)
            </button>
            <button
              type="button"
              className={`btn btn-sm ${studyMode === 'review' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setStudyMode('review')}
            >
              Quick Review All
            </button>
            <button
              type="button"
              className={`btn btn-sm ${showGhost ? 'btn-teal' : 'btn-outline'}`}
              onClick={() => setShowGhost((g) => !g)}
            >
              {showGhost ? '✓ Normal Ghost On' : 'Show Normal Ghost'}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${showCapGuide ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setShowCapGuide((v) => !v)}
            >
              {showCapGuide ? '✓ C-A-P Frame On' : 'C-A-P Shift Frame'}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${playing ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? '⏸ Pause' : '▶ Animate Cycle'}
            </button>
          </div>
        </div>

        <div className="pill-tabs">
          {ALL_CONDITIONS.map((id) => {
            const done = Boolean(observeSubmittedByCond[id]) && pickedByCond[id] !== undefined;
            return (
              <button
                key={id}
                type="button"
                className={`pill-tab ${conditionId === id ? 'active' : ''}`}
                onClick={() => setConditionId(id)}
              >
                {done ? '✓ ' : ''}
                {CYCLE_CONDITION_CATALOG[id].shortName}
              </button>
            );
          })}
        </div>

        <div className="cycle-visuals-grid">
          <WiggersDiagramCanvas
            simulation={sim}
            normalBaseline={normalBaseline}
            showNormalGhost={showGhost && conditionId !== 'normal'}
            phaseU={phaseU}
            theme={theme}
            onScrubU={(u) => {
              setPlaying(false);
              setPhaseU(u);
            }}
          />
          <div className="side-models-col">
            <AnimatedHeartCycleModel sample={activeSample} conditionId={conditionId} compact />
            <PvLoopChart
              simulation={sim}
              normalBaseline={normalBaseline}
              showNormalGhost={showGhost && conditionId !== 'normal'}
              showCapOverlay={showCapGuide}
              phaseU={phaseU}
              size={260}
            />
          </div>
        </div>
      </section>

      <section className="card atlas-detail-card">
        <div className="atlas-head">
          <div>
            <span className="badge badge-blue">
              {meta.category} · {meta.urgencyLabel}
            </span>
            <h3>{meta.name}</h3>
          </div>
          {telemetryUnlocked && (
            <div className="telemetry-grid">
              <div className="tele-item">
                <span>EDV / ESV</span>
                <strong>
                  {m.edvMl}/{m.esvMl} mL
                </strong>
              </div>
              <div className="tele-item">
                <span>SV / EF</span>
                <strong>
                  {m.svMl} mL ({m.efPct}%)
                </strong>
              </div>
              <div className="tele-item">
                <span>BP</span>
                <strong>
                  {m.sbpMmHg}/{m.dbpMmHg}
                </strong>
              </div>
              <div className="tele-item">
                <span>LV Peak</span>
                <strong>{m.lvPeakMmHg} mmHg</strong>
              </div>
              <div className="tele-item">
                <span>LA v-Wave</span>
                <strong>{m.laPeakVWaveMmHg} mmHg</strong>
              </div>
            </div>
          )}
        </div>

        {studyMode === 'pogil' && (
          <div className="pogil-progress-strip">
            <div className={`pogil-stage-pill ${pogilStage === 'observe' ? 'is-active' : 'is-done'}`}>
              <span>1</span> Observe Shifted Curves (vs Ghost)
            </div>
            <div
              className={`pogil-stage-pill ${
                pogilStage === 'deduce' ? 'is-active' : pogilStage === 'complete' ? 'is-done' : ''
              }`}
            >
              <span>2</span> Deduce Physical Mechanism
            </div>
            <div className={`pogil-stage-pill ${pogilStage === 'complete' ? 'is-done is-active' : ''}`}>
              <span>3</span> Define Changes &amp; Memory Hook
            </div>
          </div>
        )}

        {/* STAGE 1: WHAT IS HAPPENING + OBSERVE CURVE ARROWS */}
        <div className={deduceUnlocked ? 'atlas-columns' : 'module-stack'}>
          <div className="module-stack">
            <div className="teaching-callout neutral">
              <strong>What Is Physically Happening?</strong>
              <p>{meta.whatIsHappening}</p>
            </div>

            {studyMode === 'pogil' && (
              <div className="pogil-card">
                <div className="qc-header">
                  <span className="badge badge-blue">POGIL Stage 1 · Read the Curves First</span>
                  {observeDone && (
                    <span className="muted-text" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                      {CURVE_ARROW_LABELS.filter((r) => currentObservePicks[r.key] === expectedObserve[r.key]).length}/3 matched
                    </span>
                  )}
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Compare the blue active PV loop &amp; Wiggers tracings against the dashed gray baseline above:
                </p>
                <div className="pogil-arrow-grid">
                  {CURVE_ARROW_LABELS.map((item) => {
                    const picked = currentObservePicks[item.key];
                    const exp = expectedObserve[item.key];
                    return (
                      <div
                        key={item.key}
                        className={`pogil-arrow-row ${observeDone ? (picked === exp ? 'is-correct' : 'is-wrong') : ''}`}
                      >
                        <span>{item.label}</span>
                        <div className="pogil-arrow-btns">
                          {(['up', 'same', 'down'] as ArrowDir[]).map((dir) => (
                            <button
                              key={dir}
                              type="button"
                              disabled={observeDone}
                              className={`pogil-arrow-btn ${picked === dir ? 'is-selected' : ''} ${
                                observeDone && exp === dir ? 'is-correct' : ''
                              } ${observeDone && picked === dir && exp !== dir ? 'is-wrong' : ''}`}
                              onClick={() =>
                                setObserveArrowsByCond((prev) => ({
                                  ...prev,
                                  [conditionId]: { ...(prev[conditionId] ?? {}), [item.key]: dir },
                                }))
                              }
                            >
                              {dir === 'up' ? '↑ Higher' : dir === 'down' ? '↓ Lower' : '↔ Same'}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {!observeDone && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!readyObserve}
                    onClick={() => setObserveSubmittedByCond((prev) => ({ ...prev, [conditionId]: true }))}
                  >
                    Check Curve Observation &amp; Reveal Telemetry →
                  </button>
                )}
              </div>
            )}
          </div>

          {/* STAGE 2: FIGURE IT OUT FIRST (MECHANISM DEDUCTION) */}
          {deduceUnlocked && (
            <div className="pogil-card">
              <div className="qc-header">
                <span className="badge badge-red">POGIL Stage 2 · Deduce the Mechanism</span>
                {answeredDeduce && (
                  <strong className={pickedIdx === qShuffled.correctIndex ? 'pos-text' : 'neg-text'}>
                    {pickedIdx === qShuffled.correctIndex ? '✓ Deduced cleanly!' : '✗ Check mechanical cascade'}
                  </strong>
                )}
              </div>
              <p className="qc-question">{meta.figureItOut.question}</p>
              <div className="choice-row">
                {qShuffled.choices.map((c, idx) => (
                  <button
                    key={c}
                    type="button"
                    disabled={answeredDeduce}
                    className={`choice-btn ${answeredDeduce && idx === qShuffled.correctIndex ? 'is-true-dx' : ''} ${
                      answeredDeduce && pickedIdx === idx && idx !== qShuffled.correctIndex ? 'is-wrong-dx' : ''
                    }`}
                    onClick={() => setPickedByCond((prev) => ({ ...prev, [conditionId]: idx }))}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {answeredDeduce && (
                <p className="qc-explanation">
                  <strong>Why:</strong> {meta.figureItOut.explanation}
                </p>
              )}
            </div>
          )}
        </div>

        {/* STAGE 3: DEFINED CHANGES + MEMORABLE MEMORY HOOK */}
        {synthesisUnlocked ? (
          <div className="module-stack" style={{ marginTop: 6 }}>
            <div>
              <h4 style={{ marginBottom: 8 }}>Defined Hemodynamic &amp; Loop Changes</h4>
              <div className="defined-changes-grid">
                {meta.definedChanges.map((item) => {
                  const badge = directionBadge(item.direction);
                  return (
                    <div key={item.label} className="change-row">
                      <span className={`change-dir-badge ${badge.cls}`}>{badge.symbol}</span>
                      <div>
                        <strong>{item.label}</strong>
                        <p>{item.value}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="atlas-columns">
              <div className="memory-hook-card">
                <span className="badge badge-teal">Memorable Way to Memorize It</span>
                <h4 style={{ marginTop: 6 }}>{meta.memoryHook.title}</h4>
                <p className="memory-mnemonic">{meta.memoryHook.mnemonic}</p>
                <p className="memory-story">{meta.memoryHook.visualStory}</p>
              </div>

              <div className="atlas-col">
                <div className="teaching-callout neutral">
                  <strong>Murmur &amp; Key Synthesis</strong>
                  <p>
                    <strong>Sound:</strong> {meta.murmurDescription}
                  </p>
                  <p style={{ marginTop: 4 }}>{meta.clinicalPearl}</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="teaching-callout" style={{ marginTop: 4 }}>
            <strong>POGIL Progression:</strong>
            <p>
              {pogilStage === 'observe'
                ? 'Step 1: Inspect the active blue curves vs. dashed gray baseline above and verify EDV, ESV, and Peak Pressure arrows.'
                : 'Step 2: Deduce why the physical lesion produces these shifts to unlock the defined summary and memory hook (or choose Quick Review All).'}
            </p>
          </div>
        )}
      </section>

      <div className="stage-cta-bar">
        <div>
          <strong>Pathology curves &amp; PV shifts mastered?</strong>
          <span className="muted-text">
            {' '}
            Advance to Stage 4 to master Heart Sounds, Murmur Locations, Bedside Maneuvers &amp; Memory Hooks.
          </span>
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={onGoToMurmurs}>
          Launch Heart Sounds &amp; Murmurs →
        </button>
      </div>
    </div>
  );
};
