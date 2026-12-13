import React, { useEffect, useMemo, useState } from 'react';
import { AnimatedHeartCycleModel } from '../components/AnimatedHeartCycleModel';
import { FrankStarlingChart } from '../components/FrankStarlingChart';
import { PvLoopChart } from '../components/PvLoopChart';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { PHASE_CATALOG } from '../cycle/catalog';
import { getParamsForCondition, simulateCardiacCycle } from '../cycle/physiology';
import { createPrng } from '../cycle/prng';
import { CyclePhaseId, HemodynamicParams, PHASE_ORDER } from '../cycle/types';

function shuffleItemChoices<T extends { choices: string[]; correctIndex: number }>(item: T, seed: number): T {
  const rng = createPrng(seed);
  const indexed = item.choices.map((text, i) => ({ text, isCorrect: i === item.correctIndex }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    ...item,
    choices: indexed.map((x) => x.text),
    correctIndex: indexed.findIndex((x) => x.isCorrect),
  };
}

interface CycleOrientationModuleProps {
  theme: 'light' | 'dark';
  onGoToDrill: () => void;
}

const STEPS = [
  { id: 0, short: 'Volumes & Starling Law', subtitle: 'EDV, ESV, SV, CO & preload' },
  { id: 1, short: 'PV Loop Blueprint', subtitle: '4 sides, 4 corners & SV' },
  { id: 2, short: '7 Phases & Wiggers', subtitle: 'How valves open & close' },
  { id: 3, short: 'Crossovers & JVP', subtitle: 'S1/S2, Dicrotic Notch & a-c-v' },
  { id: 4, short: 'Hemodynamics Lab', subtitle: 'Preload, Afterload & Squeeze' },
  { id: 5, short: 'Readiness Quiz', subtitle: 'Test Steps 1–5 foundations' },
] as const;

const QUICK_CHECKS: Record<
  number,
  { question: string; choices: string[]; correctIndex: number; explanation: string }
> = {
  0: {
    question:
      'Quick Check: A ventricle fills to EDV = 145 mL and ejects down to ESV = 55 mL at HR = 75 bpm. What is its Stroke Volume (SV) and Ejection Fraction (EF)?',
    choices: [
      'SV = 200 mL · EF = 38%',
      'SV = 90 mL · EF = 62%',
      'SV = 55 mL · EF = 38%',
      'SV = 90 mL · EF = 38%',
    ],
    correctIndex: 1,
    explanation:
      'SV = EDV − ESV = 145 − 55 = 90 mL, and EF = SV ÷ EDV = 90 ÷ 145 ≈ 62%. By the Frank-Starling Law, greater preload stretches ventricular sarcomeres for a stronger contraction.',
  },
  1: {
    question:
      'Quick Check: On the Pressure-Volume (PV) loop, what does the horizontal width of the loop (from top-left/bottom-left to bottom-right/top-right) represent?',
    choices: ['Ejection Fraction', 'Stroke Volume', 'Mean Arterial Pressure', 'Heart Rate'],
    correctIndex: 1,
    explanation:
      'Horizontal width = EDV − ESV = Stroke Volume (mL ejected per beat). Moving clockwise? No — cardiac PV loops always run counter-clockwise, and enclosed loop area = Stroke Work.',
  },
  2: {
    question: 'Quick Check: During Isovolumetric Contraction (between S1 and Aortic Valve Opening), which valves are open?',
    choices: ['Mitral only', 'Aortic only', 'Neither — all 4 valves are closed', 'Both Mitral and Aortic'],
    correctIndex: 2,
    explanation:
      'Both AV and semilunar valves are closed during isovolumetric contraction and relaxation, keeping LV volume constant while pressure surges or falls vertically.',
  },
  3: {
    question: 'Quick Check: What causes the Dicrotic Notch on the Aortic pressure curve and the S2 ("DUB") heart sound?',
    choices: ['Mitral valve closure', 'Aortic valve closure at end of systole', 'Atrial kick', 'Rapid ventricular filling'],
    correctIndex: 1,
    explanation:
      'When LV pressure falls below aortic pressure, blood briefly rebounds against the closing aortic leaflets, creating the dicrotic notch and S2.',
  },
  4: {
    question: 'Quick Check: Increasing Afterload (arterial resistance) causes which immediate change on the PV loop?',
    choices: [
      'Lower ESV & higher SV',
      'Higher aortic closing pressure, higher ESV & narrower loop (SV↓)',
      'Lower LV peak pressure',
      'Eliminates S1',
    ],
    correctIndex: 1,
    explanation:
      'Higher afterload forces the LV to pump against greater pressure, leaving more blood behind (ESV↑) and reducing Stroke Volume (SV↓) unless contractility rises.',
  },
};

const ORIENT_QUIZ = [
  {
    prompt: 'If a patient has EDV = 120 mL, ESV = 50 mL, and Heart Rate = 80 bpm, what is their Cardiac Output (CO)?',
    choices: ['4.0 L/min', '5.6 L/min', '7.0 L/min', '9.6 L/min'],
    correctIndex: 1,
    explanation: 'First find Stroke Volume: SV = EDV − ESV = 120 − 50 = 70 mL. Then CO = HR × SV = 80 × 70 mL = 5,600 mL/min = 5.6 L/min.',
  },
  {
    prompt: 'According to the Frank-Starling Law of the heart, what directly triggers a larger Stroke Volume on the next beat?',
    choices: [
      'Lower aortic diastolic pressure alone',
      'Increased venous return raising EDV and stretching myocardial sarcomeres toward optimal overlap',
      'Shorter diastole during extreme tachycardia',
      'Stiffening the ventricular wall (lower compliance)',
    ],
    correctIndex: 1,
    explanation:
      'Greater venous return raises End-Diastolic Volume (preload), stretching sarcomeres toward optimal actin-myosin overlap and increasing contractile force.',
  },
  {
    prompt: 'Moving counter-clockwise around the PV loop, which corner marks Mitral Valve Closure (S1) at End-Diastolic Volume (EDV)?',
    choices: ['Top-Left corner', 'Bottom-Left corner', 'Bottom-Right corner', 'Top-Right corner'],
    correctIndex: 2,
    explanation:
      'Ventricular filling finishes at the Bottom-Right corner (maximum volume = EDV), where LV pressure crosses above LA pressure to close the Mitral valve (S1).',
  },
  {
    prompt: 'Which heart sound occurs when LV pressure exceeds LA pressure and snaps the Mitral & Tricuspid valves shut?',
    choices: ['S1 ("LUB")', 'S2 ("DUB")', 'S3 gallop', 'S4 gallop'],
    correctIndex: 0,
    explanation: 'S1 marks the start of ventricular systole (mitral & tricuspid valve closure right after the QRS complex).',
  },
  {
    prompt: 'On the JVP / LA pressure tracing, what produces the "a" wave?',
    choices: ['Passive ventricular filling', 'Atrial contraction ("atrial kick")', 'Tricuspid bulging into RA during IVC', 'Aortic valve closure'],
    correctIndex: 1,
    explanation: 'The "a" wave reflects atrial systole following the ECG P wave.',
  },
  {
    prompt: 'Why is the "c" wave seen on the LA/JVP curve during Isovolumetric Contraction?',
    choices: [
      'Mitral valve opening',
      'Isovolumetric ventricular contraction bulges the closed AV valve into the atrium',
      'Venous return during diastole',
      'Rapid ejection',
    ],
    correctIndex: 1,
    explanation: 'As ventricular pressure surges upward against the closed AV valve, the leaflets bulge briefly into the atrium ("c" wave).',
  },
  {
    prompt: 'Which phase is shortened FIRST when heart rate increases markedly (tachycardia)?',
    choices: ['Isovolumetric contraction', 'Rapid ejection', 'Diastasis / reduced ventricular filling', 'Atrial systole'],
    correctIndex: 2,
    explanation: 'Diastole (especially reduced filling / diastasis) compresses first as heart rate climbs, limiting coronary & ventricular filling time.',
  },
  {
    prompt: 'On a normal PV loop, which segment moves straight DOWN vertically at constant End-Systolic Volume (ESV)?',
    choices: ['Isovolumetric Contraction', 'Ventricular Ejection', 'Isovolumetric Relaxation', 'Ventricular Filling'],
    correctIndex: 2,
    explanation: 'After Aortic Valve Closure (AVC), all valves stay shut while LV pressure falls vertically at constant ESV until Mitral Valve Opening (MVO).',
  },
  {
    prompt: 'Which sound is heard in early diastole (rapid passive filling) when blood decelerates into a dilated, volume-overloaded LV?',
    choices: ['S1', 'S2', 'S3', 'S4'],
    correctIndex: 2,
    explanation: 'S3 occurs during rapid passive filling (classic for HFrEF and Mitral Regurgitation).',
  },
  {
    prompt: 'Which sound occurs during late diastole (atrial systole) as the atrium pushes blood into a stiff, noncompliant LV?',
    choices: ['S1', 'S2', 'S3', 'S4'],
    correctIndex: 3,
    explanation: 'S4 ("atrial gallop") occurs right before S1 during atrial systole in stiff ventricles (HFpEF, Aortic Stenosis).',
  },
  {
    prompt: 'How does increasing Contractility (positive inotrope) shift the ESPVR line and ESV?',
    choices: [
      'Flattens ESPVR and raises ESV',
      'Steepens ESPVR and lowers ESV (boosting SV & EF)',
      'Widens pulse pressure only via DBP drop',
      'Has no effect on ESV',
    ],
    correctIndex: 1,
    explanation: 'Higher contractility steepens ESPVR so the LV ejects more completely, decreasing ESV and increasing SV & EF.',
  },
];

export const CycleOrientationModule: React.FC<CycleOrientationModuleProps> = ({ theme, onGoToDrill }) => {
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [qcAnswers, setQcAnswers] = useState<Record<number, number>>({});

  const [phaseU, setPhaseU] = useState(0.14);
  const [playing, setPlaying] = useState(false);

  // Lesson 1 Foundations & Starling Law parameters
  const [starlingParams, setStarlingParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));

  // Lesson 5 Full Hemodynamics Lab parameters
  const [labParams, setLabParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));

  // Lesson 6 Readiness Quiz
  const [quizSessionSeed] = useState<number>(() => (Date.now() ^ 0x424242) & 0x7fffffff);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPick, setQuizPick] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizTotal, setQuizTotal] = useState(0);

  const shuffledQuickChecks = useMemo(() => {
    const out: Record<number, (typeof QUICK_CHECKS)[number]> = {};
    for (const [k, v] of Object.entries(QUICK_CHECKS)) {
      const idx = Number(k);
      out[idx] = shuffleItemChoices(v, quizSessionSeed + idx * 101);
    }
    return out;
  }, [quizSessionSeed]);

  const shuffledOrientQuiz = useMemo(
    () => ORIENT_QUIZ.map((q, idx) => shuffleItemChoices(q, quizSessionSeed + 1000 + idx * 97)),
    [quizSessionSeed]
  );

  const normalBaseline = useMemo(() => simulateCardiacCycle(getParamsForCondition('normal')), []);
  const starlingSim = useMemo(() => simulateCardiacCycle(starlingParams), [starlingParams]);
  const labSim = useMemo(() => simulateCardiacCycle(labParams), [labParams]);

  const activeSim = step === 0 ? starlingSim : step === 4 ? labSim : normalBaseline;

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setPhaseU((u) => Number(((u + 0.012) % 1).toFixed(3)));
    }, 55);
    return () => window.clearInterval(id);
  }, [playing]);

  const activeSample = useMemo(() => {
    const idx = Math.min(activeSim.samples.length - 1, Math.floor(phaseU * activeSim.samples.length));
    return activeSim.samples[idx];
  }, [activeSim, phaseU]);

  const jumpPhase = (pid: CyclePhaseId) => {
    setPlaying(false);
    const [a, b] = activeSim.phaseBounds[pid];
    setPhaseU(Number(((a + b) * 0.5).toFixed(3)));
  };

  const handleQc = (stepIdx: number, choiceIdx: number) => {
    if (qcAnswers[stepIdx] !== undefined) return;
    setQcAnswers((p) => ({ ...p, [stepIdx]: choiceIdx }));
    if (!completed.includes(stepIdx)) setCompleted((p) => [...p, stepIdx]);
  };

  const goStep = (next: number) => {
    setPlaying(false);
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderQuickCheck = (s: number) => {
    const qc = shuffledQuickChecks[s];
    if (!qc) return null;
    const picked = qcAnswers[s];
    const answered = picked !== undefined;
    const isRight = picked === qc.correctIndex;
    return (
      <div className={`quick-check-card ${answered ? (isRight ? 'qc-pass' : 'qc-fail') : ''}`}>
        <div className="qc-header">
          <span className="badge badge-teal">Step {s + 1} Checkpoint</span>
          {answered && <strong className={isRight ? 'pos-text' : 'neg-text'}>{isRight ? '✓ Correct!' : '✗ Review note'}</strong>}
        </div>
        <p className="qc-question">{qc.question}</p>
        <div className="choice-row">
          {qc.choices.map((c, idx) => (
            <button
              key={c}
              type="button"
              disabled={answered}
              className={`choice-btn ${answered && idx === qc.correctIndex ? 'is-true-dx' : ''} ${answered && picked === idx && idx !== qc.correctIndex ? 'is-wrong-dx' : ''}`}
              onClick={() => handleQc(s, idx)}
            >
              {c}
            </button>
          ))}
        </div>
        {answered && <p className="qc-explanation">{qc.explanation}</p>}
      </div>
    );
  };

  const currentQ = shuffledOrientQuiz[quizIdx % shuffledOrientQuiz.length];

  return (
    <div className="module-stack">
      {/* Guided Lesson Stepper */}
      <section className="card lesson-stepper-card">
        <div className="lesson-top-row">
          <div>
            <span className="badge badge-red">
              Stage 1 · Guided Foundations &amp; Cardiac Cycle — Lesson {step + 1} of {STEPS.length}
            </span>
            <h2>
              {STEPS[step].short}: {STEPS[step].subtitle}
            </h2>
          </div>
          <div className="lesson-progress-meta">
            <span>
              {completed.length}/{STEPS.length} checkpoints completed
            </span>
            <div className="lesson-progress-track">
              <div className="lesson-progress-fill" style={{ width: `${Math.round(((step + 1) / STEPS.length) * 100)}%` }} />
            </div>
          </div>
        </div>

        <div className="lesson-step-pills" role="tablist" aria-label="Cardiac foundations and cycle lessons">
          {STEPS.map((s) => {
            const done = completed.includes(s.id);
            const active = step === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`lesson-step-pill ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                onClick={() => goStep(s.id)}
              >
                <span className="lsp-num">{done ? '✓' : s.id + 1}</span>
                <span className="lsp-label">
                  <strong>{s.short}</strong>
                  <small>{s.subtitle}</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* LESSON 1: VOLUMES, CO & FRANK-STARLING LAW (PRE-CYCLE FOUNDATION) */}
      {step === 0 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 1 Goal · Start Here Before the 7 Phases:</strong>
            <p>
              Before timing all 7 Wiggers phases, master the core pump equation:{' '}
              <strong>EDV − ESV = Stroke Volume (SV)</strong> and <strong>CO = HR × SV</strong>. Drag{' '}
              <strong>Venous Return (Preload)</strong> or pick a preset below to watch the{' '}
              <strong>Frank-Starling curve</strong> boost sarcomere stretch and widen the Pressure-Volume loop!
            </p>
          </div>

          <div className="formula-cards-grid">
            <div className="formula-card">
              <span className="formula-kicker">End-Diastolic Volume (EDV)</span>
              <strong>{starlingSim.metrics.edvMl} mL</strong>
              <small>Max chamber blood at end of filling (= Preload)</small>
            </div>
            <div className="formula-card">
              <span className="formula-kicker">End-Systolic Volume (ESV)</span>
              <strong>{starlingSim.metrics.esvMl} mL</strong>
              <small>Residual blood still inside LV after ejection</small>
            </div>
            <div className="formula-card">
              <span className="formula-kicker">Stroke Volume · SV = EDV − ESV</span>
              <strong>
                {starlingSim.metrics.svMl} mL <small>({starlingSim.metrics.efPct}% EF)</small>
              </strong>
              <small>EF = SV ÷ EDV (normal 55–70%)</small>
            </div>
            <div className="formula-card">
              <span className="formula-kicker">Cardiac Output · CO = HR × SV</span>
              <strong>{starlingSim.metrics.coLMin} L/min</strong>
              <small>
                {starlingSim.metrics.hrBpm} bpm × {starlingSim.metrics.svMl} mL/beat
              </small>
            </div>
          </div>

          <div className="hemo-sliders-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
            <div className="slider-box">
              <label htmlFor="starling-preload">
                Venous Return (Preload / EDV): <strong>{starlingParams.preloadFactor.toFixed(2)}×</strong>
              </label>
              <input
                id="starling-preload"
                type="range"
                min={0.7}
                max={1.4}
                step={0.05}
                value={starlingParams.preloadFactor}
                onChange={(e) => setStarlingParams((p) => ({ ...p, preloadFactor: Number(e.target.value), conditionId: 'normal' }))}
              />
            </div>
            <div className="slider-box">
              <label htmlFor="starling-contractility">
                Contractility (Inotropy): <strong>{starlingParams.contractilityFactor.toFixed(2)}×</strong>
              </label>
              <input
                id="starling-contractility"
                type="range"
                min={0.6}
                max={1.4}
                step={0.05}
                value={starlingParams.contractilityFactor}
                onChange={(e) =>
                  setStarlingParams((p) => ({ ...p, contractilityFactor: Number(e.target.value), conditionId: 'normal' }))
                }
              />
            </div>
            <div className="slider-box">
              <label htmlFor="starling-hr">
                Heart Rate: <strong>{starlingParams.hrBpm} bpm</strong>
              </label>
              <input
                id="starling-hr"
                type="range"
                min={50}
                max={140}
                step={2}
                value={starlingParams.hrBpm}
                onChange={(e) => setStarlingParams((p) => ({ ...p, hrBpm: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="toolbar-actions">
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setStarlingParams(getParamsForCondition('normal'))}
            >
              Normal Rest
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setStarlingParams(getParamsForCondition('high_preload'))}
            >
              ↑ Venous Return (Starling)
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setStarlingParams(getParamsForCondition('high_contractility'))}
            >
              Sympathetic / Exercise
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setStarlingParams(getParamsForCondition('hfref'))}
            >
              Heart Failure (HFrEF)
            </button>
          </div>

          <div className="foundations-charts-grid">
            <div className="teaching-callout neutral" style={{ padding: 12 }}>
              <FrankStarlingChart simulation={starlingSim} normalBaseline={normalBaseline} />
            </div>
            <div className="teaching-callout neutral" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <PvLoopChart simulation={starlingSim} normalBaseline={normalBaseline} showNormalGhost size={310} />
              <p className="muted-text" style={{ fontSize: '0.84rem' }}>
                <strong>Starling → PV Loop link:</strong> Notice how higher venous return pushes the right edge (EDV) outward,
                stretching sarcomeres so the loop gets wider (more <strong>SV</strong>). Stronger inotropy shifts you UP to
                the dashed teal curve, pulling ESV leftward!
              </p>
            </div>
          </div>

          {renderQuickCheck(0)}

          <div className="lesson-nav-footer">
            <span className="muted-text">Step 1 of {STEPS.length}</span>
            <button type="button" className="btn btn-primary" onClick={() => goStep(1)}>
              Next Step: PV Loop Blueprint (4 Corners &amp; Valves) →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 2: PV LOOP 4-PHASE BLUEPRINT BEFORE FULL WIGGERS */}
      {step === 1 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 2 Goal · Read the Counter-Clockwise PV Loop First:</strong>
            <p>
              Every heartbeat walks the LV Pressure-Volume loop <strong>counter-clockwise</strong> through 4 big legs separated
              by 4 valve clicks. Click any leg below or press <strong>▶ Play Loop</strong> to watch the Mitral &amp; Aortic
              valves snap at each corner!
            </p>
          </div>

          <div className="cycle-controls-row">
            <div className="pill-tabs compact">
              <button
                type="button"
                className={`pill-tab ${activeSample.phase === 'rapid_filling' || activeSample.phase === 'reduced_filling' || activeSample.phase === 'atrial_systole' ? 'active' : ''}`}
                onClick={() => jumpPhase('rapid_filling')}
              >
                1. Ventricular Filling (MVO → EDV)
              </button>
              <button
                type="button"
                className={`pill-tab ${activeSample.phase === 'isovolumetric_contraction' ? 'active' : ''}`}
                onClick={() => jumpPhase('isovolumetric_contraction')}
              >
                2. Isovolumetric Contraction (S1)
              </button>
              <button
                type="button"
                className={`pill-tab ${activeSample.phase === 'rapid_ejection' || activeSample.phase === 'reduced_ejection' ? 'active' : ''}`}
                onClick={() => jumpPhase('rapid_ejection')}
              >
                3. Ventricular Ejection (AVO → ESV)
              </button>
              <button
                type="button"
                className={`pill-tab ${activeSample.phase === 'isovolumetric_relaxation' ? 'active' : ''}`}
                onClick={() => jumpPhase('isovolumetric_relaxation')}
              >
                4. Isovolumetric Relaxation (S2)
              </button>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${playing ? 'btn-primary' : 'btn-teal'}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? '⏸ Pause Loop' : '▶ Play Loop'}
            </button>
          </div>

          <div className="foundations-charts-grid">
            <div className="teaching-callout neutral" style={{ padding: 12 }}>
              <PvLoopChart simulation={normalBaseline} phaseU={phaseU} size={325} />
              <div className="direction-rules-grid" style={{ marginTop: 10 }}>
                <div className="dir-rule-card">
                  <strong>Bottom-Right (MVC · S1)</strong>
                  <span>EDV = {normalBaseline.metrics.edvMl} mL</span>
                </div>
                <div className="dir-rule-card">
                  <strong>Top-Left (AVC · S2)</strong>
                  <span>ESV = {normalBaseline.metrics.esvMl} mL</span>
                </div>
                <div className="dir-rule-card">
                  <strong>Width (SV)</strong>
                  <span>{normalBaseline.metrics.svMl} mL (EF {normalBaseline.metrics.efPct}%)</span>
                </div>
              </div>
            </div>
            <div className="side-models-col">
              <AnimatedHeartCycleModel sample={activeSample} conditionId="normal" />
              <div className="teaching-callout">
                <strong>
                  Now at: {PHASE_CATALOG[activeSample.phase].name} ({Math.round(activeSample.lvPressure)} mmHg ·{' '}
                  {Math.round(activeSample.lvVolume)} mL)
                </strong>
                <p>{PHASE_CATALOG[activeSample.phase].keyTakeaway}</p>
              </div>
            </div>
          </div>

          {renderQuickCheck(1)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(0)}>
              ← Previous: Volumes &amp; Starling Law
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(2)}>
              Next Step: Full 7-Phase Wiggers Diagram →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 3: 7 PHASES & WIGGERS */}
      {step === 2 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 3 Goal · Connect the 7 Phases on the Wiggers Diagram:</strong>
            <p>
              Now expand those 4 PV-loop legs into all <strong>7 cardiac cycle phases</strong>! Press{' '}
              <strong>▶ Play Cycle</strong> or click phases <strong>1 through 7</strong> to trace Aortic, LV &amp; LA
              pressures, LV Volume, ECG, and Heart Sounds simultaneously.
            </p>
          </div>

          <div className="cycle-controls-row">
            <div className="pill-tabs compact">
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
            <button
              type="button"
              className={`btn btn-sm ${playing ? 'btn-primary' : 'btn-teal'}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? '⏸ Pause Cycle' : '▶ Play Cycle'}
            </button>
          </div>

          <div className="cycle-visuals-grid">
            <WiggersDiagramCanvas
              simulation={normalBaseline}
              phaseU={phaseU}
              theme={theme}
              onScrubU={(u) => {
                setPlaying(false);
                setPhaseU(u);
              }}
            />
            <div className="side-models-col">
              <AnimatedHeartCycleModel sample={activeSample} conditionId="normal" />
              <div className="teaching-callout neutral">
                <strong>{PHASE_CATALOG[activeSample.phase].name}</strong>
                <p>{PHASE_CATALOG[activeSample.phase].keyTakeaway}</p>
              </div>
            </div>
          </div>

          {renderQuickCheck(2)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(1)}>
              ← Previous: PV Loop Blueprint
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(3)}>
              Next Step: Crossovers, S1–S4 &amp; JVP Waves →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 4: CROSSOVERS, SOUNDS & JVP */}
      {step === 3 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 4 Goal · Try This:</strong>
            <p>
              Valves only move when pressures cross! Click each milestone button below to jump straight to{' '}
              <strong>S1 (MVC)</strong>, <strong>AVO</strong>, <strong>S2 + Dicrotic Notch (AVC)</strong>,{' '}
              <strong>MVO</strong>, and the <strong>a / c / v JVP waves</strong>.
            </p>
          </div>

          <div className="pill-tabs compact">
            <button type="button" className="pill-tab" onClick={() => setPhaseU(0.055)}>
              JVP a-wave (Atrial Kick)
            </button>
            <button type="button" className="pill-tab" onClick={() => setPhaseU(normalBaseline.valveEvents.mvcU)}>
              S1 · Mitral Closes ({normalBaseline.valveEvents.mvcU.toFixed(2)})
            </button>
            <button
              type="button"
              className="pill-tab"
              onClick={() =>
                setPhaseU(
                  Number(((normalBaseline.valveEvents.mvcU + normalBaseline.valveEvents.avoU) * 0.5).toFixed(3))
                )
              }
            >
              JVP c-wave (IVC Bulge)
            </button>
            <button type="button" className="pill-tab" onClick={() => setPhaseU(normalBaseline.valveEvents.avoU)}>
              Aortic Opens ({normalBaseline.valveEvents.avoU.toFixed(2)})
            </button>
            <button type="button" className="pill-tab" onClick={() => setPhaseU(normalBaseline.valveEvents.avcU)}>
              S2 · Dicrotic Notch ({normalBaseline.valveEvents.avcU.toFixed(2)})
            </button>
            <button
              type="button"
              className="pill-tab"
              onClick={() => setPhaseU(Number((normalBaseline.valveEvents.avcU + 0.055).toFixed(3)))}
            >
              JVP v-wave Peak
            </button>
            <button type="button" className="pill-tab" onClick={() => setPhaseU(normalBaseline.valveEvents.mvoU)}>
              Mitral Opens ({normalBaseline.valveEvents.mvoU.toFixed(2)})
            </button>
          </div>

          <div className="cycle-visuals-grid">
            <WiggersDiagramCanvas
              simulation={normalBaseline}
              phaseU={phaseU}
              theme={theme}
              beatsCount={1}
              onScrubU={(u) => setPhaseU(u)}
            />
            <div className="side-models-col">
              <AnimatedHeartCycleModel sample={activeSample} conditionId="normal" compact />
              <div className="teaching-callout">
                <strong>Sounds &amp; JVP at this Moment</strong>
                <p>
                  <strong>Heart Sounds:</strong> {PHASE_CATALOG[activeSample.phase].heartSounds}
                  <br />
                  <strong>JVP / LA Wave:</strong> {PHASE_CATALOG[activeSample.phase].jvpWave}
                </p>
              </div>
            </div>
          </div>

          {renderQuickCheck(3)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(2)}>
              ← Previous: 7 Phases &amp; Wiggers
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(4)}>
              Next Step: Full Hemodynamics Lab →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 5: HEMODYNAMICS LAB */}
      {step === 4 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 5 Goal · Put It All Together:</strong>
            <p>
              Slide <strong>Preload</strong>, <strong>Afterload</strong>, <strong>Contractility</strong>, and{' '}
              <strong>Heart Rate</strong> below to see the Wiggers curves, blue <strong>PV Loop</strong>, and red{' '}
              <strong>Frank-Starling point</strong> shift together in real time against the dashed Normal baseline!
            </p>
          </div>

          <div className="hemo-sliders-grid">
            <div className="slider-box">
              <label htmlFor="lab-preload">
                Preload (Venous Return): <strong>{labParams.preloadFactor.toFixed(2)}×</strong>
              </label>
              <input
                id="lab-preload"
                type="range"
                min={0.7}
                max={1.4}
                step={0.05}
                value={labParams.preloadFactor}
                onChange={(e) => setLabParams((p) => ({ ...p, preloadFactor: Number(e.target.value) }))}
              />
            </div>
            <div className="slider-box">
              <label htmlFor="lab-afterload">
                Afterload (TPR / BP): <strong>{labParams.afterloadFactor.toFixed(2)}×</strong>
              </label>
              <input
                id="lab-afterload"
                type="range"
                min={0.7}
                max={1.4}
                step={0.05}
                value={labParams.afterloadFactor}
                onChange={(e) => setLabParams((p) => ({ ...p, afterloadFactor: Number(e.target.value) }))}
              />
            </div>
            <div className="slider-box">
              <label htmlFor="lab-contractility">
                Contractility (Inotropy): <strong>{labParams.contractilityFactor.toFixed(2)}×</strong>
              </label>
              <input
                id="lab-contractility"
                type="range"
                min={0.6}
                max={1.4}
                step={0.05}
                value={labParams.contractilityFactor}
                onChange={(e) => setLabParams((p) => ({ ...p, contractilityFactor: Number(e.target.value) }))}
              />
            </div>
            <div className="slider-box">
              <label htmlFor="lab-hr">
                Heart Rate: <strong>{labParams.hrBpm} bpm</strong>
              </label>
              <input
                id="lab-hr"
                type="range"
                min={50}
                max={145}
                step={2}
                value={labParams.hrBpm}
                onChange={(e) => setLabParams((p) => ({ ...p, hrBpm: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="toolbar-actions">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setLabParams(getParamsForCondition('normal'))}>
              Reset Normal
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setLabParams(getParamsForCondition('high_preload'))}>
              Preset: High Preload
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setLabParams(getParamsForCondition('high_afterload'))}>
              Preset: High Afterload
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setLabParams(getParamsForCondition('high_contractility'))}
            >
              Preset: High Contractility
            </button>
          </div>

          <div className="systematic-readout-grid">
            <div className="sys-cell">
              <span>EDV / ESV</span>
              <strong>
                {labSim.metrics.edvMl} / {labSim.metrics.esvMl} mL
              </strong>
            </div>
            <div className="sys-cell">
              <span>Stroke Vol</span>
              <strong>{labSim.metrics.svMl} mL</strong>
            </div>
            <div className="sys-cell">
              <span>Ejection Frac</span>
              <strong>{labSim.metrics.efPct}%</strong>
            </div>
            <div className="sys-cell">
              <span>Cardiac Output</span>
              <strong>{labSim.metrics.coLMin} L/min</strong>
            </div>
            <div className="sys-cell">
              <span>BP (S/D)</span>
              <strong>
                {labSim.metrics.sbpMmHg}/{labSim.metrics.dbpMmHg}
              </strong>
            </div>
            <div className="sys-cell">
              <span>Pulse Press.</span>
              <strong>{labSim.metrics.pulsePressureMmHg} mmHg</strong>
            </div>
          </div>

          <div className="cycle-visuals-grid">
            <WiggersDiagramCanvas
              simulation={labSim}
              normalBaseline={normalBaseline}
              showNormalGhost
              phaseU={phaseU}
              theme={theme}
              onScrubU={setPhaseU}
            />
            <div className="side-models-col">
              <PvLoopChart simulation={labSim} normalBaseline={normalBaseline} showNormalGhost phaseU={phaseU} size={285} />
              <FrankStarlingChart simulation={labSim} normalBaseline={normalBaseline} showVolumeBar={false} size={285} />
            </div>
          </div>

          {renderQuickCheck(4)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(3)}>
              ← Previous: Crossovers &amp; JVP
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(5)}>
              Final Step: Orientation Readiness Quiz →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 6: READINESS QUIZ */}
      {step === 5 && (
        <section className="card guided-lesson-card orientation-quiz-card">
          <div className="module-top-row">
            <div>
              <span className="badge badge-teal">Lesson 6 · Orientation Active-Recall Quiz</span>
              <h3>Check Your Cardiac Foundations &amp; Cycle Mastery</h3>
            </div>
            <div className="stats-strip">
              <div className="stat-pill">
                <span>Score</span>
                <strong>
                  {quizCorrect}/{quizTotal}
                </strong>
              </div>
              <div className="stat-pill">
                <span>Question</span>
                <strong>
                  {quizIdx + 1}/{ORIENT_QUIZ.length}
                </strong>
              </div>
            </div>
          </div>

          <h4 className="quiz-prompt">{currentQ.prompt}</h4>
          <div className="mcq-list">
            {currentQ.choices.map((c, idx) => {
              const answered = quizPick !== null;
              const isTrue = idx === currentQ.correctIndex;
              const isPicked = quizPick === idx;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={answered}
                  className={`mcq-option ${answered && isTrue ? 'mcq-correct' : ''} ${answered && isPicked && !isTrue ? 'mcq-wrong' : ''}`}
                  onClick={() => {
                    setQuizPick(idx);
                    setQuizTotal((n) => n + 1);
                    if (isTrue) setQuizCorrect((n) => n + 1);
                    if (!completed.includes(5)) setCompleted((p) => [...p, 5]);
                  }}
                >
                  <span className="mcq-letter">{String.fromCharCode(65 + idx)}</span>
                  <span className="mcq-text">{c}</span>
                </button>
              );
            })}
          </div>

          {quizPick !== null && (
            <div className={`quiz-feedback ${quizPick === currentQ.correctIndex ? 'pass' : 'fail'}`}>
              <strong>{quizPick === currentQ.correctIndex ? '✓ Correct!' : '✗ Review:'}</strong>
              <p>{currentQ.explanation}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setQuizPick(null);
                  setQuizIdx((i) => (i + 1) % ORIENT_QUIZ.length);
                }}
              >
                Next Orientation Question →
              </button>
            </div>
          )}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(4)}>
              ← Previous: Hemodynamics Lab
            </button>
            <button type="button" className="btn btn-teal btn-lg" onClick={onGoToDrill}>
              Start Stage 2: Endless Hemodynamics Drills →
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
