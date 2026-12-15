import React, { useMemo, useState } from 'react';
import { PvLoopChart } from '../components/PvLoopChart';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { PHASE_CATALOG } from '../cycle/catalog';
import { simulateCardiacCycle } from '../cycle/physiology';
import { createPrng } from '../cycle/prng';
import { ArrowDir, generateStep1CalcProblem, STEP1_ARROW_SCENARIOS } from '../cycle/step1Physiology';
import { CyclePhaseId, PHASE_ORDER } from '../cycle/types';

interface HemodynamicsDrillModuleProps {
  theme: 'light' | 'dark';
  onGoToAtlas: () => void;
}

type DrillMode = 'mechanics' | 'arrows' | 'formulas';

export const HemodynamicsDrillModule: React.FC<HemodynamicsDrillModuleProps> = ({
  theme,
  onGoToAtlas,
}) => {
  const [drillMode, setDrillMode] = useState<DrillMode>('mechanics');
  const [seed, setSeed] = useState<number>(() => Date.now() & 0x7fffffff);

  // Mode 1: Wiggers & PV Mechanics state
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

  // Mode 2: Step 1 Arrow Matrix state
  const [arrowIntroDone, setArrowIntroDone] = useState(false);
  const [showArrowGuide, setShowArrowGuide] = useState(false);
  const [arrowMode, setArrowMode] = useState<'pogil' | 'blind'>('pogil');
  const [pogilRowIdx, setPogilRowIdx] = useState(0);
  const [pogilRowChecked, setPogilRowChecked] = useState<Record<number, boolean>>({});
  const [arrowPicks, setArrowPicks] = useState<Record<number, ArrowDir>>({});
  const [arrowChecked, setArrowChecked] = useState(false);

  // Mode 3: Quantitative Step 1 Formulas state
  const [calcInput, setCalcInput] = useState('');
  const [calcFeedback, setCalcFeedback] = useState<{ ok: boolean } | null>(null);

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
    const arrowScenario = rng.pick(STEP1_ARROW_SCENARIOS);
    const calcProblem = generateStep1CalcProblem(rng);
    return { sim, markerU, markerSample, phaseOptions, arrowScenario, calcProblem };
  }, [seed]);

  const nextDrill = () => {
    setSeed((s) => (s * 1664525 + 1013904223) >>> 0 || 24680);
    setSvInput('');
    setEfInput('');
    setPhasePick(null);
    setMitralPick(null);
    setAorticPick(null);
    setFeedback(null);
    setArrowPicks({});
    setArrowChecked(false);
    setPogilRowIdx(0);
    setPogilRowChecked({});
    setCalcInput('');
    setCalcFeedback(null);
  };

  const handleCheckMechanics = () => {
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

  const handleCheckArrows = () => {
    setArrowChecked(true);
    const allOk = drill.arrowScenario.rows.every((r, idx) => arrowPicks[idx] === r.expected);
    setSolved((n) => n + 1);
    setStreak((s) => (allOk ? s + 1 : 0));
  };

  const handleCheckPogilRow = () => {
    if (arrowPicks[pogilRowIdx] === undefined) return;
    const nextChecked = { ...pogilRowChecked, [pogilRowIdx]: true };
    setPogilRowChecked(nextChecked);
    const totalRows = drill.arrowScenario.rows.length;
    if (pogilRowIdx + 1 < totalRows) {
      setPogilRowIdx(pogilRowIdx + 1);
    } else {
      setArrowChecked(true);
      const allOk = drill.arrowScenario.rows.every((r, idx) => arrowPicks[idx] === r.expected);
      setSolved((n) => n + 1);
      setStreak((s) => (allOk ? s + 1 : 0));
    }
  };

  const handleCheckCalc = (e: React.FormEvent) => {
    e.preventDefault();
    if (calcInput.trim() === '' || calcFeedback !== null) return;
    const val = Number(calcInput.trim());
    const ok = !Number.isNaN(val) && Math.abs(val - drill.calcProblem.answer) <= drill.calcProblem.tolerance;
    setCalcFeedback({ ok });
    setSolved((n) => n + 1);
    setStreak((s) => (ok ? s + 1 : 0));
  };

  const m = drill.sim.metrics;
  const ms = drill.markerSample;
  const canSubmitMechanics = svInput.trim() !== '' && efInput.trim() !== '' && phasePick !== null && mitralPick !== null && aorticPick !== null;
  const canSubmitArrows = drill.arrowScenario.rows.every((_, idx) => arrowPicks[idx] !== undefined);

  return (
    <div className="module-stack">
      <section className="card">
        <div className="module-top-row">
          <div>
            <span className="badge badge-blue">Stage 2 · Endless USMLE Step 1 Physiology Drills</span>
            <h2>Master Hemodynamics, Step 1 Arrow Questions &amp; Quantitative Formulas</h2>
            <p className="muted-text">
              Practice Step 1 cardiac physiology blindly without formula hints or spoilers across Wiggers mechanics, classic ↑/↓/↔ NBME arrows, and Fick/MAP/TPR/Poiseuille calculations.
            </p>
          </div>
          <div className="stats-strip">
            <div className="stat-pill"><span>Streak</span><strong>{streak} 🔥</strong></div>
            <div className="stat-pill"><span>Solved</span><strong>{solved}</strong></div>
          </div>
        </div>

        <div className="pill-tabs" style={{ marginTop: 12 }}>
          <button type="button" className={`pill-tab ${drillMode === 'mechanics' ? 'active' : ''}`} onClick={() => setDrillMode('mechanics')}>
            1. Wiggers &amp; PV Mechanics
          </button>
          <button type="button" className={`pill-tab ${drillMode === 'arrows' ? 'active' : ''}`} onClick={() => setDrillMode('arrows')}>
            2. Step 1 Arrow Matrix (↑ / ↓ / ↔)
          </button>
          <button type="button" className={`pill-tab ${drillMode === 'formulas' ? 'active' : ''}`} onClick={() => setDrillMode('formulas')}>
            3. Quantitative Step 1 Formulas
          </button>
        </div>
      </section>

      {/* DRILL MODE 1: BLIND WIGGERS & PV MECHANICS */}
      {drillMode === 'mechanics' && (
        <>
          <section className="card">
            <div className="guided-prompt-box" style={{ marginBottom: 12 }}>
              <strong>Inspect Without Spoilers:</strong>
              <p>
                Hover, tap, or <strong>click-and-drag across any region</strong> of the Wiggers diagram or PV loop below to
                highlight it and read exact raw pressures &amp; volumes before computing SV and EF.
              </p>
            </div>
            <div className="cycle-visuals-grid">
              <WiggersDiagramCanvas
                key={`wig-${seed}`}
                simulation={drill.sim}
                highlightMarkerU={drill.markerU}
                hideHints={feedback === null}
                enableInspect
                beatsCount={1}
                theme={theme}
              />
              <div className="side-models-col">
                <PvLoopChart
                  key={`pv-${seed}`}
                  simulation={drill.sim}
                  hideHints={feedback === null}
                  enableInspect
                  size={270}
                />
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
                <button type="button" className="btn btn-primary btn-lg" disabled={!canSubmitMechanics} onClick={handleCheckMechanics}>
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
        </>
      )}

      {/* DRILL MODE 2: USMLE STEP 1 UP/DOWN ARROW MATRIX */}
      {drillMode === 'arrows' && !arrowIntroDone && (
        <section className="card arrow-intro-card">
          <div className="module-top-row">
            <div>
              <span className="badge badge-red">Orientation · How to Solve NBME Step 1 Arrow Questions</span>
              <h3 style={{ marginTop: 6 }}>Think in Causal Chains, Not Isolated Facts</h3>
              <p className="muted-text" style={{ marginTop: 4 }}>
                Every Step 1 arrow vignette tests whether you can separate the <strong>acute mechanical insult</strong> from
                the <strong>homeostatic reflex response</strong> across 3 quick links.
              </p>
            </div>
          </div>

          <div className="cascade-steps-grid">
            <div className="teaching-callout neutral">
              <strong>1. Pinpoint the Primary Insult</strong>
              <p>Ask what the drug, bleed, shunt, or bedside maneuver touches FIRST (e.g., vascular smooth muscle, blood volume, intrathoracic pressure, or ion channel).</p>
            </div>
            <div className="teaching-callout neutral">
              <strong>2. Trace Direct Mechanics</strong>
              <p>Connect the direct hydraulic equations: <code>MAP ≈ CO × TPR</code>, <code>SV = EDV − ESV</code>, and <code>P_msf → Venous Return</code>.</p>
            </div>
            <div className="teaching-callout neutral">
              <strong>3. Layer Baroreceptors &amp; Chamber Effects</strong>
              <p>If MAP shifts, baroreceptors (CN IX/X) fire an opposing autonomic reflex on HR &amp; TPR; if EDV shrinks, look for louder HCM/MVP murmurs.</p>
            </div>
          </div>

          <div className="teaching-callout" style={{ marginTop: 4 }}>
            <strong>Worked Example · Acute IV Nitroprusside (Arteriolar + Venous Dilator)</strong>
            <p>
              <strong>Step 1:</strong> Dilates arterioles &amp; veins → <strong>TPR ↓</strong> and <strong>P_msf ↓</strong>.
              {' '}<strong>Step 2:</strong> Lower TPR + lower preload drop <strong>MAP ↓</strong>.
              {' '}<strong>Step 3:</strong> Less carotid sinus stretch (<strong>CN IX ↓</strong>) triggers sympathetic compensation → <strong>Reflex Heart Rate ↑</strong>.
            </p>
          </div>

          <div className="drill-action-bar">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => setArrowIntroDone(true)}>
              Start Step 1 Arrow Challenge →
            </button>
          </div>
        </section>
      )}

      {drillMode === 'arrows' && arrowIntroDone && (
        <section className="card">
          <div className="module-top-row" style={{ marginBottom: 10 }}>
            <div className="pill-tabs compact">
              <button
                type="button"
                className={`pill-tab ${arrowMode === 'pogil' ? 'active' : ''}`}
                onClick={() => {
                  setArrowMode('pogil');
                  setArrowPicks({});
                  setArrowChecked(false);
                  setPogilRowIdx(0);
                  setPogilRowChecked({});
                }}
              >
                POGIL Step-by-Step Cascade
              </button>
              <button
                type="button"
                className={`pill-tab ${arrowMode === 'blind' ? 'active' : ''}`}
                onClick={() => {
                  setArrowMode('blind');
                  setArrowPicks({});
                  setArrowChecked(false);
                  setPogilRowIdx(0);
                  setPogilRowChecked({});
                }}
              >
                Blind Exam Mode
              </button>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setShowArrowGuide((g) => !g)}
            >
              {showArrowGuide ? 'Hide Reasoning Guide' : 'How to Solve Arrows (?)'}
            </button>
          </div>

          {showArrowGuide && (
            <div className="teaching-callout neutral" style={{ marginBottom: 10 }}>
              <strong>3-Step Arrow Checklist:</strong>
              <p>
                (1) Direct target insult → (2) Immediate mechanics (TPR, P_msf, EDV/ESV, MAP = CO × TPR) → (3) Baroreceptor
                reflex (CN IX/X) or valve geometry (HCM/MVP).
              </p>
            </div>
          )}

          <div className="guided-prompt-box">
            <strong>NBME Step 1 Arrow Challenge:</strong>
            <p>{drill.arrowScenario.vignette}</p>
          </div>

          <h4 style={{ marginTop: 12 }}>
            {arrowMode === 'pogil'
              ? `${drill.arrowScenario.prompt} (Link ${Math.min(pogilRowIdx + 1, drill.arrowScenario.rows.length)} of ${drill.arrowScenario.rows.length})`
              : drill.arrowScenario.prompt}
          </h4>
          <div className="arrow-matrix-list">
            {drill.arrowScenario.rows.map((row, idx) => {
              if (arrowMode === 'pogil' && idx > pogilRowIdx && !arrowChecked) return null;
              const picked = arrowPicks[idx];
              const isRowGraded = arrowMode === 'blind' ? arrowChecked : Boolean(pogilRowChecked[idx]) || arrowChecked;
              const isRight = isRowGraded && picked === row.expected;
              const isWrong = isRowGraded && picked !== row.expected;
              return (
                <div key={row.variable} className={`arrow-matrix-row ${isRight ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''}`}>
                  <div className="arrow-var-name">
                    <strong>
                      {arrowMode === 'pogil' ? `Link ${idx + 1}: ` : ''}
                      {row.variable}
                    </strong>
                    {isRowGraded && (
                      <span className="q-badge">
                        {isRight ? '✓' : `✗ Expected: ${row.expected === 'up' ? '↑ Increase' : row.expected === 'down' ? '↓ Decrease' : '↔ Unchanged'}`}
                      </span>
                    )}
                  </div>
                  <div className="arrow-btn-group">
                    {(
                      [
                        ['up', '↑ Increase'],
                        ['down', '↓ Decrease'],
                        ['same', '↔ Unchanged'],
                      ] as Array<[ArrowDir, string]>
                    ).map(([dir, label]) => (
                      <button
                        key={dir}
                        type="button"
                        disabled={isRowGraded}
                        className={`choice-btn ${picked === dir ? 'selected' : ''} ${isRowGraded && row.expected === dir ? 'is-true-dx' : ''}`}
                        onClick={() => setArrowPicks((p) => ({ ...p, [idx]: dir }))}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="drill-action-bar">
            {arrowMode === 'pogil' ? (
              !arrowChecked ? (
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  disabled={arrowPicks[pogilRowIdx] === undefined}
                  onClick={handleCheckPogilRow}
                >
                  {pogilRowIdx + 1 < drill.arrowScenario.rows.length
                    ? `Check Link ${pogilRowIdx + 1} & Reveal Next →`
                    : `Check Final Link ${pogilRowIdx + 1} & Complete Cascade`}
                </button>
              ) : (
                <button type="button" className="btn btn-primary btn-lg" onClick={nextDrill}>
                  Next Step 1 Arrow Vignette →
                </button>
              )
            ) : !arrowChecked ? (
              <button type="button" className="btn btn-primary btn-lg" disabled={!canSubmitArrows} onClick={handleCheckArrows}>
                Check Step 1 Arrows
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-lg" onClick={nextDrill}>
                Next Step 1 Arrow Vignette →
              </button>
            )}
            <button type="button" className="btn btn-outline" onClick={nextDrill}>
              Skip / New Vignette
            </button>
          </div>

          {arrowChecked && (
            <div className="teaching-callout neutral" style={{ marginTop: 12 }}>
              <strong>Integrated Step 1 Mechanism</strong>
              <p>{drill.arrowScenario.explanation}</p>
            </div>
          )}
        </section>
      )}

      {/* DRILL MODE 3: QUANTITATIVE STEP 1 FORMULAS (BLIND) */}
      {drillMode === 'formulas' && (
        <section className="card">
          <div className="module-top-row">
            <div>
              <span className="badge badge-teal">{drill.calcProblem.topic}</span>
              <h3 style={{ marginTop: 6 }}>Solve Without Formula Prompts</h3>
            </div>
          </div>

          <p className="quiz-prompt" style={{ marginTop: 10 }}>
            {drill.calcProblem.prompt}
          </p>

          <form onSubmit={handleCheckCalc} className="inline-input-row" style={{ marginTop: 12 }}>
            <input
              id="step1-calc-input"
              name="step1CalcInput"
              type="number"
              step="any"
              value={calcInput}
              disabled={calcFeedback !== null}
              onChange={(e) => setCalcInput(e.target.value)}
              placeholder={`Enter value (${drill.calcProblem.unit})`}
              className="text-input"
            />
            <span className="muted-text">{drill.calcProblem.unit}</span>
            {calcFeedback === null ? (
              <button type="submit" className="btn btn-primary" disabled={calcInput.trim() === ''}>
                Check Calculation
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={nextDrill}>
                Next Step 1 Problem →
              </button>
            )}
            <button type="button" className="btn btn-outline" onClick={nextDrill}>
              New Problem
            </button>
          </form>

          {calcFeedback && (
            <div className={`result-banner ${calcFeedback.ok ? 'pass' : 'fail'}`} style={{ marginTop: 14 }}>
              <strong>
                {calcFeedback.ok ? '✓ Exact!' : `✗ Expected ≈ ${drill.calcProblem.answer} ${drill.calcProblem.unit}`}
              </strong>
              <p style={{ marginTop: 4 }}>{drill.calcProblem.formulaBreakdown}</p>
            </div>
          )}
        </section>
      )}

      <div className="stage-cta-bar">
        <div>
          <strong>Physiology foundations locked in?</strong>
          <span className="muted-text"> Advance to Stage 3 to inspect valvular &amp; heart failure pathology against normal physiology.</span>
        </div>
        <button type="button" className="btn btn-teal btn-lg" onClick={onGoToAtlas}>
          Explore Pathology Atlas →
        </button>
      </div>
    </div>
  );
};
