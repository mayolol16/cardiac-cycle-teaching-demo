import React, { useEffect, useMemo, useState } from 'react';
import { AnimatedHeartCycleModel } from '../components/AnimatedHeartCycleModel';
import { PvLoopChart } from '../components/PvLoopChart';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { CYCLE_CONDITION_CATALOG, DefinedChangeItem } from '../cycle/catalog';
import { getParamsForCondition, simulateCardiacCycle } from '../cycle/physiology';
import { createPrng } from '../cycle/prng';
import { CycleConditionId } from '../cycle/types';

interface PathologyAtlasModuleProps {
  theme: 'light' | 'dark';
  onGoToMurmurs: () => void;
}

const ALL_CONDITIONS = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];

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
  const [studyMode, setStudyMode] = useState<'guided' | 'review'>('guided');
  const [sessionSeed] = useState<number>(() => (Date.now() ^ 0x706174) & 0x7fffffff);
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
  const pickedIdx = pickedByCond[conditionId];
  const answered = pickedIdx !== undefined;
  const isUnlocked = studyMode === 'review' || answered;

  return (
    <div className="module-stack">
      <section className="card">
        <div className="module-top-row">
          <div>
            <span className="badge badge-teal">Stage 3 · Pathology &amp; Hemodynamic Shifts Atlas</span>
            <h2>Reason First → Define Every Change → Memorize</h2>
            <p className="muted-text">
              Understand what is physically malfunctioning first, figure out the resulting hemodynamic shift against the
              Normal Baseline, then lock in the changes with a clinical memory hook.
            </p>
          </div>
          <div className="toolbar-actions">
            <button
              type="button"
              className={`btn btn-sm ${studyMode === 'guided' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setStudyMode('guided')}
            >
              Guided Reasoning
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
            const done = pickedByCond[id] !== undefined;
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

      {/* STEP 1: WHAT IS HAPPENING? + FIGURE IT OUT FIRST */}
      <section className="card atlas-detail-card">
        <div className="atlas-head">
          <div>
            <span className="badge badge-blue">
              {meta.category} · {meta.urgencyLabel}
            </span>
            <h3>{meta.name}</h3>
          </div>
          {isUnlocked && (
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

        {/* 1. What Is Happening + Figure It Out */}
        <div className="atlas-columns">
          <div className="teaching-callout neutral">
            <strong>1. What Is Physically Happening?</strong>
            <p>{meta.whatIsHappening}</p>
          </div>

          <div className="pogil-card">
            <div className="qc-header">
              <span className="badge badge-red">Figure It Out First</span>
              {answered && (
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
                  disabled={answered}
                  className={`choice-btn ${answered && idx === qShuffled.correctIndex ? 'is-true-dx' : ''} ${
                    answered && pickedIdx === idx && idx !== qShuffled.correctIndex ? 'is-wrong-dx' : ''
                  }`}
                  onClick={() => setPickedByCond((prev) => ({ ...prev, [conditionId]: idx }))}
                >
                  {c}
                </button>
              ))}
            </div>
            {answered && (
              <p className="qc-explanation">
                <strong>Why:</strong> {meta.figureItOut.explanation}
              </p>
            )}
          </div>
        </div>

        {/* 2. DEFINED CHANGES + 3. MEMORABLE MEMORY HOOK */}
        {isUnlocked ? (
          <div className="module-stack" style={{ marginTop: 6 }}>
            <div>
              <h4 style={{ marginBottom: 8 }}>2. Defined Hemodynamic &amp; Loop Changes</h4>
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
                <span className="badge badge-teal">3. Memorable Way to Memorize It</span>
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
            <strong>Locked Until You Figure It Out:</strong>
            <p>
              Use the Wiggers diagram, PV loop ghost, and "What Is Physically Happening" above to answer the reasoning prompt
              — then unlock the structured change summary and memory hook (or switch to <em>Quick Review All</em>).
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
