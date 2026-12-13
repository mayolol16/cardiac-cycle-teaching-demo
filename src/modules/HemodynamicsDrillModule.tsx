import React, { useMemo, useState } from 'react';
import { PvLoopChart } from '../components/PvLoopChart';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { PHASE_CATALOG } from '../cycle/catalog';
import { simulateCardiacCycle } from '../cycle/physiology';
import { createPrng } from '../cycle/prng';
import { CyclePhaseId, PHASE_ORDER } from '../cycle/types';

interface HemodynamicsDrillModuleProps {
  theme: 'light' | 'dark';
  onGoToAtlas: () => void;
}

export const HemodynamicsDrillModule: React.FC<HemodynamicsDrillModuleProps> = ({
  theme,
  onGoToAtlas,
}) => {
  const [seed, setSeed] = useState<number>(() => Date.now() & 0x7fffffff);
  const [svInput, setSvInput] = useState('');
  const [efInput, setEfInput] = useState('');
  const [phasePick, setPhasePick] = useState<CyclePhaseId | null>(null);
  const [mitralPick, setMitralPick] = useState<'open' | 'closed' | null>(null);
  const [aorticPick, setAorticPick] = useState<'open' | 'closed' | null>(null);
  const [feedback, setFeedback] = useState<{
    svOk: boolean;
    efOk: boolean;
    phaseOk: boolean;
    valvesOk: boolean;
  } | null>(null);
  const [streak, setStreak] = useState(0);
  const [solved, setSolved] = useState(0);

  const drill = useMemo(() => {
    const rng = createPrng(seed);
    const hrBpm = rng.int(58, 118);
    const preloadFactor = Number(rng.range(0.75, 1.35).toFixed(2));
    const afterloadFactor = Number(rng.range(0.75, 1.32).toFixed(2));
    const contractilityFactor = Number(rng.range(0.68, 1.32).toFixed(2));
    const sim = simulateCardiacCycle({
      conditionId: 'normal',
      hrBpm,
      preloadFactor,
      afterloadFactor,
      contractilityFactor,
    });
    const targetPhase = rng.pick(PHASE_ORDER);
    const [a, b] = sim.phaseBounds[targetPhase];
    const markerU = Number(((a + b) * 0.5).toFixed(3));
    const idx = Math.min(sim.samples.length - 1, Math.floor(markerU * sim.samples.length));
    const markerSample = sim.samples[idx];
    const phaseOptions = [...PHASE_ORDER];
    for (let i = phaseOptions.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [phaseOptions[i], phaseOptions[j]] = [phaseOptions[j], phaseOptions[i]];
    }
    return { sim, markerU, markerSample, phaseOptions };
  }, [seed]);

  const nextDrill = () => {
    setSeed((s) => (s * 1664525 + 1013904223) >>> 0 || 24680);
    setSvInput('');
    setEfInput('');
    setPhasePick(null);
    setMitralPick(null);
    setAorticPick(null);
    setFeedback(null);
  };

  const handleCheck = () => {
    const m = drill.sim.metrics;
    const ms = drill.markerSample;
    const svVal = Number(svInput.trim());
    const efVal = Number(efInput.trim());
    const svOk = svInput.trim() !== '' && !Number.isNaN(svVal) && Math.abs(svVal - m.svMl) <= 3;
    const efOk = efInput.trim() !== '' && !Number.isNaN(efVal) && Math.abs(efVal - m.efPct) <= 4;
    const phaseOk = phasePick === ms.phase;
    const valvesOk =
      mitralPick === (ms.mitralOpen ? 'open' : 'closed') &&
      aorticPick === (ms.aorticOpen ? 'open' : 'closed');

    const allOk = svOk && efOk && phaseOk && valvesOk;
    setFeedback({ svOk, efOk, phaseOk, valvesOk });
    setSolved((n) => n + 1);
    setStreak((s) => (allOk ? s + 1 : 0));
  };

  const m = drill.sim.metrics;
  const ms = drill.markerSample;
  const canSubmit = svInput.trim() !== '' && efInput.trim() !== '' && phasePick !== null && mitralPick !== null && aorticPick !== null;

  return (
    <div className="module-stack">
      <section className="card">
        <div className="module-top-row">
          <div>
            <span className="badge badge-blue">Stage 2 · Endless Mathematical Hemodynamics Drills</span>
            <h2>Calculate SV &amp; EF, and Read Valve States at the QUIZ Marker</h2>
            <p className="muted-text">
              Every case generates a fresh mathematical PV loop and Wiggers diagram. Read EDV/ESV from the loop, compute Stroke Volume &amp; Ejection Fraction, and identify the exact phase &amp; valve states at the orange <strong>QUIZ</strong> line.
            </p>
          </div>
          <div className="stats-strip">
            <div className="stat-pill"><span>Streak</span><strong>{streak} 🔥</strong></div>
            <div className="stat-pill"><span>Solved</span><strong>{solved}</strong></div>
          </div>
        </div>

        <div className="cycle-visuals-grid" style={{ marginTop: 12 }}>
          <WiggersDiagramCanvas
            simulation={drill.sim}
            highlightMarkerU={drill.markerU}
            hideHints={feedback === null}
            beatsCount={1}
            theme={theme}
          />
          <div className="side-models-col">
            <PvLoopChart simulation={drill.sim} hideHints={feedback === null} size={270} />
            <div className="tele-pill-row">
              <span className="step-chip">HR: {m.hrBpm} bpm</span>
              {feedback !== null && (
                <>
                  <span className="step-chip">EDV: {m.edvMl} mL</span>
                  <span className="step-chip">ESV: {m.esvMl} mL</span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="drill-form-grid">
          <div className={`question-box ${feedback ? (feedback.svOk ? 'is-correct' : 'is-wrong') : ''}`}>
            <div className="q-head">
              <h4>1. Stroke Volume (mL)</h4>
              {feedback && <span className="q-badge">{feedback.svOk ? '✓ Correct' : `✗ ${m.svMl} mL`}</span>}
            </div>
            <div className="inline-input-row">
              <input
                id="drill-sv-input"
                name="svInput"
                type="number"
                value={svInput}
                disabled={feedback !== null}
                onChange={(e) => setSvInput(e.target.value)}
                placeholder="Enter SV (mL)"
                className="text-input"
              />
              <span className="muted-text">mL</span>
            </div>
          </div>

          <div className={`question-box ${feedback ? (feedback.efOk ? 'is-correct' : 'is-wrong') : ''}`}>
            <div className="q-head">
              <h4>2. Ejection Fraction (%)</h4>
              {feedback && <span className="q-badge">{feedback.efOk ? '✓ Correct' : `✗ ${m.efPct}%`}</span>}
            </div>
            <div className="inline-input-row">
              <input
                id="drill-ef-input"
                name="efInput"
                type="number"
                value={efInput}
                disabled={feedback !== null}
                onChange={(e) => setEfInput(e.target.value)}
                placeholder="Enter EF (%)"
                className="text-input"
              />
              <span className="muted-text">%</span>
            </div>
          </div>

          <div className={`question-box ${feedback ? (feedback.phaseOk ? 'is-correct' : 'is-wrong') : ''}`}>
            <div className="q-head">
              <h4>3. Phase at the Orange QUIZ Line</h4>
              {feedback && <span className="q-badge">{feedback.phaseOk ? '✓ Correct' : `✗ ${PHASE_CATALOG[ms.phase].shortLabel}`}</span>}
            </div>
            <div className="choice-row">
              {drill.phaseOptions.map((pid) => (
                <button
                  key={pid}
                  type="button"
                  disabled={feedback !== null}
                  className={`choice-btn ${phasePick === pid ? 'selected' : ''}`}
                  onClick={() => setPhasePick(pid)}
                >
                  {PHASE_CATALOG[pid].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className={`question-box ${feedback ? (feedback.valvesOk ? 'is-correct' : 'is-wrong') : ''}`}>
            <div className="q-head">
              <h4>4. Valve States at the QUIZ Line</h4>
              {feedback && (
                <span className="q-badge">
                  {feedback.valvesOk
                    ? '✓ Correct'
                    : `✗ Mitral ${ms.mitralOpen ? 'Open' : 'Closed'} · Aortic ${ms.aorticOpen ? 'Open' : 'Closed'}`}
                </span>
              )}
            </div>
            <div className="choice-row">
              <span className="kv-label" style={{ alignSelf: 'center', marginRight: 6 }}>Mitral:</span>
              <button type="button" disabled={feedback !== null} className={`choice-btn ${mitralPick === 'open' ? 'selected' : ''}`} onClick={() => setMitralPick('open')}>Open</button>
              <button type="button" disabled={feedback !== null} className={`choice-btn ${mitralPick === 'closed' ? 'selected' : ''}`} onClick={() => setMitralPick('closed')}>Closed</button>
            </div>
            <div className="choice-row">
              <span className="kv-label" style={{ alignSelf: 'center', marginRight: 6 }}>Aortic:</span>
              <button type="button" disabled={feedback !== null} className={`choice-btn ${aorticPick === 'open' ? 'selected' : ''}`} onClick={() => setAorticPick('open')}>Open</button>
              <button type="button" disabled={feedback !== null} className={`choice-btn ${aorticPick === 'closed' ? 'selected' : ''}`} onClick={() => setAorticPick('closed')}>Closed</button>
            </div>
          </div>
        </div>

        <div className="drill-action-bar">
          {feedback === null ? (
            <button type="button" className="btn btn-primary btn-lg" disabled={!canSubmit} onClick={handleCheck}>
              Check Answers
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-lg" onClick={nextDrill}>
              Next Endless Hemodynamic Case →
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={nextDrill}>
            Skip / New Case
          </button>
        </div>

        {feedback && (
          <div className="explanation-panel">
            <div className="explanation-text">
              <h4>Step-by-Step Math &amp; Valve Breakdown</h4>
              <ul className="math-list">
                <li><strong>SV:</strong> {m.edvMl} − {m.esvMl} = <strong>{m.svMl} mL</strong></li>
                <li><strong>EF:</strong> ({m.svMl} ÷ {m.edvMl}) × 100 = <strong>{m.efPct}%</strong> · Cardiac Output = <strong>{m.coLMin} L/min</strong></li>
                <li><strong>QUIZ Phase ({PHASE_CATALOG[ms.phase].name}):</strong> {PHASE_CATALOG[ms.phase].pressureRule}</li>
              </ul>
            </div>
          </div>
        )}
      </section>

      <div className="stage-cta-bar">
        <div>
          <strong>Ready to study valvular &amp; heart failure pathologies?</strong>
          <span className="muted-text"> Inspect all 10 representative Wiggers &amp; PV Loop models in Stage 3.</span>
        </div>
        <button type="button" className="btn btn-teal btn-lg" onClick={onGoToAtlas}>
          Explore Pathology Atlas →
        </button>
      </div>
    </div>
  );
};
