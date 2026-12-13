import React, { useEffect, useMemo, useState } from 'react';
import { AnimatedHeartCycleModel } from '../components/AnimatedHeartCycleModel';
import { CardiacActionPotentialLab } from '../components/CardiacActionPotentialLab';
import { FrankStarlingChart } from '../components/FrankStarlingChart';
import { GuytonCurveChart } from '../components/GuytonCurveChart';
import { PvLoopChart } from '../components/PvLoopChart';
import { S2SplittingDiagram } from '../components/S2SplittingDiagram';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { PHASE_CATALOG } from '../cycle/catalog';
import { getParamsForCondition, simulateCardiacCycle } from '../cycle/physiology';
import { createPrng } from '../cycle/prng';
import {
  ApPerturbationId,
  BEDSIDE_MANEUVERS,
  BedsideManeuverId,
  computeCoronaryFlowCurve,
  computeLaplaceWallStress,
  GuytonScenarioId,
} from '../cycle/step1Physiology';
import { CyclePhaseId, HemodynamicParams, PHASE_ORDER } from '../cycle/types';

interface CycleOrientationModuleProps {
  theme: 'light' | 'dark';
  onGoToDrill: () => void;
}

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

const STEPS = [
  { id: 0, short: 'Action Potentials & E-C', subtitle: 'Phases 0–4, SA node & CICR' },
  { id: 1, short: 'Volumes, CO & Starling', subtitle: 'EDV, ESV, Fick, MAP & r⁴' },
  { id: 2, short: 'Guyton VR & CO Curves', subtitle: 'P_msf, P_RA & equilibrium' },
  { id: 3, short: 'PV Loop Blueprint', subtitle: '4 corners, ESPVR & EDPVR' },
  { id: 4, short: '7 Phases & Coronaries', subtitle: 'Wiggers & diastolic LCA flow' },
  { id: 5, short: 'Crossovers, S2 & JVP', subtitle: 'S1–S4 splitting & a-c-v' },
  { id: 6, short: 'Laplace & Maneuvers', subtitle: 'Wall stress, baroreceptors & squat' },
  { id: 7, short: 'Step 1 Readiness Quiz', subtitle: '18 NBME-style physiology Qs' },
] as const;

const QUICK_CHECKS: Record<
  number,
  { question: string; choices: string[]; correctIndex: number; explanation: string }
> = {
  0: {
    question:
      'Quick Check: Blocking which ion current selectively slows Phase 0 depolarization in SA/AV nodal cells without affecting ventricular myocyte Phase 0 upstroke?',
    choices: [
      'Fast voltage-gated Na⁺ channels (I_Na)',
      'L-type Ca²⁺ channels (I_CaL)',
      'Delayed rectifier K⁺ channels (I_Kr)',
      'Inward rectifier K⁺ channels (I_K1)',
    ],
    correctIndex: 1,
    explanation:
      'SA and AV nodal Phase 0 depends on slow L-type Ca²⁺ influx, whereas ventricular myocyte Phase 0 uses fast voltage-gated Na⁺ channels.',
  },
  1: {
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
      'SV = EDV − ESV = 145 − 55 = 90 mL, and EF = SV ÷ EDV = 90 ÷ 145 ≈ 62%. By Frank-Starling Law, greater EDV stretches sarcomeres for stronger contraction.',
  },
  2: {
    question:
      'Quick Check: On a Guyton plot, how does isolated positive inotropy (with unchanged blood volume and venous compliance) shift Cardiac Output and Right Atrial Pressure?',
    choices: [
      'Increases CO and increases P_RA',
      'Increases CO and decreases P_RA',
      'Decreases CO and increases P_msf',
      'Leaves both CO and P_RA unchanged',
    ],
    correctIndex: 1,
    explanation:
      'Steepening the Cardiac Function curve shifts the equilibrium up and LEFT along the fixed Venous Return curve — pumping out more blood (CO↑) and draining the right atrium lower (P_RA↓).',
  },
  3: {
    question:
      'Quick Check: On the Pressure-Volume (PV) loop, what does the horizontal width of the loop represent?',
    choices: ['Ejection Fraction', 'Stroke Volume', 'Mean Arterial Pressure', 'Heart Rate'],
    correctIndex: 1,
    explanation:
      'Horizontal width = EDV − ESV = Stroke Volume (mL ejected per beat); enclosed loop area equals Stroke Work.',
  },
  4: {
    question:
      'Quick Check: During which cardiac cycle period does the Left Anterior Descending (LAD) artery achieve peak coronary blood flow?',
    choices: [
      'Isovolumetric contraction',
      'Rapid ventricular ejection',
      'Early diastole (right after S2 / Aortic valve closure)',
      'Right before S1 during QRS',
    ],
    correctIndex: 2,
    explanation:
      'Intramyocardial systolic LV compression squeezes subendocardial branches of the LCA shut during systole; LCA flow surges in early diastole driven by CPP = Aortic DBP − LVEDP.',
  },
  5: {
    question:
      'Quick Check: On auscultation, A2 and P2 remain widely separated during BOTH inspiration and expiration without changing respiratory gap. What is the classic Step 1 cause?',
    choices: [
      'Right Bundle Branch Block',
      'Left Bundle Branch Block',
      'Atrial Septal Defect (ASD)',
      'Severe Aortic Stenosis',
    ],
    correctIndex: 2,
    explanation:
      'An ASD causes fixed S2 splitting because left-to-right atrial shunting equilibrates LA and RA filling across inspiration and expiration.',
  },
  6: {
    question:
      'Quick Check: Which bedside maneuver reduces venous return (↓ LVEDV) and therefore selectively INCREASES the systolic murmur of Hypertrophic Cardiomyopathy (HCM)?',
    choices: [
      'Sustained isometric handgrip',
      'Rapid squatting',
      'Valsalva strain phase (Phase II)',
      'Passive leg elevation',
    ],
    correctIndex: 2,
    explanation:
      'Valsalva strain raises intrathoracic pressure, lowering preload (EDV↓). Smaller LV chamber size pulls the hypertrophied septum closer to the anterior mitral leaflet, worsening HCM obstruction.',
  },
};

const ORIENT_QUIZ: Array<{
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}> = [
  {
    prompt: 'Which phase of the ventricular myocyte action potential corresponds directly to Ca²⁺-induced Ca²⁺ release (CICR) via RyR2 and plateau maintenance?',
    choices: ['Phase 0', 'Phase 1', 'Phase 2', 'Phase 3'],
    correctIndex: 2,
    explanation: 'During Phase 2, slow inward L-type Ca²⁺ current triggers RyR2 SR Ca²⁺ release for contraction while balancing outward K⁺ efflux.',
  },
  {
    prompt: 'Parasympathetic vagal stimulation (ACh on M2 receptors) slows SA nodal firing rate primarily by decreasing which current during Phase 4?',
    choices: ['Fast Na⁺ current (I_Na)', 'Funny Na⁺ current (I_f) + ↑ I_K,ACh K⁺ efflux', 'SERCA Ca²⁺ uptake', 'Delayed rectifier I_Kr'],
    correctIndex: 1,
    explanation: 'M2 Gi activation lowers cAMP (reducing Phase 4 I_f & Ca²⁺ influx) and opens K⁺_ACh channels, hyperpolarizing the SA node.',
  },
  {
    prompt: 'How does Digoxin increase myocardial contractility (positive inotropy)?',
    choices: [
      'Directly activates β1 Gs receptors',
      'Inhibits Na⁺/K⁺-ATPase, reducing Ca²⁺ extrusion via Na⁺/Ca²⁺ exchanger (NCX)',
      'Opens L-type Ca²⁺ channels directly in Phase 0',
      'Blocks SERCA ATPase uptake into the SR',
    ],
    correctIndex: 1,
    explanation: 'Pump inhibition raises intracellular [Na⁺], slowing Na⁺-driven Ca²⁺ export via NCX so more Ca²⁺ is stored in the SR by SERCA.',
  },
  {
    prompt: 'Using the Fick principle, if VO₂ = 250 mL/min, arterial O₂ = 200 mL/L, and mixed venous O₂ = 150 mL/L, what is Cardiac Output?',
    choices: ['2.5 L/min', '4.0 L/min', '5.0 L/min', '6.25 L/min'],
    correctIndex: 2,
    explanation: 'Fick CO = VO₂ ÷ (CaO₂ − CvO₂) = 250 ÷ (200 − 150) = 250 ÷ 50 = 5.0 L/min.',
  },
  {
    prompt: 'According to Poiseuille’s Law, if an arteriole dilates to DOUBLE its radius (2r), vascular resistance changes by what factor?',
    choices: ['Drops to 1/2', 'Drops to 1/4', 'Drops to 1/8', 'Drops to 1/16'],
    correctIndex: 3,
    explanation: 'R ∝ 1/r⁴, so doubling radius lowers resistance by 2⁴ = 16-fold.',
  },
  {
    prompt: 'If a patient has EDV = 120 mL, ESV = 50 mL, and HR = 80 bpm, what is Cardiac Output?',
    choices: ['4.0 L/min', '5.6 L/min', '7.0 L/min', '9.6 L/min'],
    correctIndex: 1,
    explanation: 'SV = 120 − 50 = 70 mL; CO = 80 × 70 mL = 5,600 mL/min = 5.6 L/min.',
  },
  {
    prompt: 'On a Guyton venous return curve, acute hemorrhage shifts Mean Systemic Filling Pressure (P_msf) and Cardiac Output in which direction?',
    choices: [
      'P_msf↑ and CO↑',
      'P_msf↓ (curve shifts left) → VR↓ and CO↓',
      'P_msf unchanged, CO curve shifts up',
      'P_msf↓ and P_RA↑',
    ],
    correctIndex: 1,
    explanation: 'Lower stressed venous volume shifts the Venous Return curve parallel left (lower P_msf), lowering both P_RA and equilibrium CO.',
  },
  {
    prompt: 'With an arteriovenous (AV) fistula lowering systemic TPR sharply, how do the Guyton curves reach a new steady state?',
    choices: [
      'Both CO curve shifts UP and VR slope steepens clockwise around P_msf → high CO',
      'VR curve shifts left toward lower P_msf → low CO',
      'P_RA drops to −2 mmHg with zero flow change',
      'Aortic closure time halves without CO change',
    ],
    correctIndex: 0,
    explanation: 'Low TPR reduces LV afterload (CO curve up) and lowers resistance to venous return (steeper VR slope around constant P_msf), producing high-output CO.',
  },
  {
    prompt: 'According to the Law of Laplace (σ = P·r / 2h), why does chronic severe systemic hypertension cause Concentric LV Hypertrophy?',
    choices: [
      'Adding sarcomeres in series increases radius r',
      'Adding sarcomeres in parallel thickens wall h to normalize wall stress σ against high P',
      'Decreasing contractility reduces systolic wall tension',
      'Expanding chamber volume decreases afterload',
    ],
    correctIndex: 1,
    explanation: 'Higher intracavitary pressure P drives parallel sarcomere deposition, increasing wall thickness h to bring σ = P·r / (2h) back toward normal.',
  },
  {
    prompt: 'Why is the Left Ventricle most vulnerable to subendocardial ischemia during severe tachycardia?',
    choices: [
      'Coronary extraction O₂ saturates at 25%',
      'Diastolic duration (especially diastasis) shortens first, cutting left coronary filling time',
      'Systolic LV compression pushes more blood through subendocardial vessels',
      'Sympathetic β1 stimulation constricts epicardial coronaries via M2',
    ],
    correctIndex: 1,
    explanation: 'LCA perfusion depends on diastole; high HR compresses diastole disproportionately while increasing myocardial O₂ demand.',
  },
  {
    prompt: 'Which coronary artery perfusion occurs more evenly across BOTH systole and diastole at normal pulmonary pressures?',
    choices: ['Left Anterior Descending (LAD)', 'Left Circumflex (LCx)', 'Right Coronary Artery (RCA)', 'Left Main Stem'],
    correctIndex: 2,
    explanation: 'Because RV systolic pressure (~25 mmHg) stays well below aortic systolic pressure (~120 mmHg), RCA continues perfusing during systole.',
  },
  {
    prompt: 'Moving counter-clockwise around the PV loop, which corner marks Mitral Valve Closure (S1) at End-Diastolic Volume (EDV)?',
    choices: ['Top-Left corner', 'Bottom-Left corner', 'Bottom-Right corner', 'Top-Right corner'],
    correctIndex: 2,
    explanation: 'Filling finishes at the Bottom-Right corner (maximum volume = EDV) when LV pressure exceeds LA pressure to close the Mitral valve (S1).',
  },
  {
    prompt: 'On the JVP / LA pressure tracing, why does the "c" wave appear during Isovolumetric Contraction?',
    choices: [
      'Atrial kick right after the P wave',
      'Rising ventricular pressure bulges the closed tricuspid/mitral valve upward into the atrium',
      'Passive ventricular filling after MVO',
      'Dicrotic recoil of the aortic valve',
    ],
    correctIndex: 1,
    explanation: 'Sudden ventricular contraction pushes the closed AV leaflets slightly backward into the atria during IVC.',
  },
  {
    prompt: 'Which auscultation finding characterizes Paradoxical (Reversed) S2 splitting in Left Bundle Branch Block (LBBB)?',
    choices: [
      'A2 closes before P2 during inspiration only',
      'Delayed LV ejection places A2 AFTER P2 on expiration; splitting narrows/merges on inspiration',
      'Wide fixed gap unaffected by breathing',
      'Early opening snap after A2',
    ],
    correctIndex: 1,
    explanation: 'Delayed A2 sits past P2 at rest; during inspiration P2 delays into A2 so the two sounds merge into a single S2.',
  },
  {
    prompt: 'After a pure α1-agonist (Phenylephrine) bolus raises MAP acutely, how does the carotid sinus baroreceptor reflex alter heart rate?',
    choices: [
      '↓ CN IX firing → sympathetic tachycardia',
      '↑ CN IX firing → medulla activates vagal CN X → reflex bradycardia',
      '↑ renin secretion raising heart rate',
      'Bainbridge reflex overrides baroreceptors',
    ],
    correctIndex: 1,
    explanation: 'High MAP stretches the carotid sinus (CN IX) → NTS activates vagal output (CN X) to SA/AV nodes → reflex bradycardia.',
  },
  {
    prompt: 'Which bedside maneuver increases BOTH Preload (EDV) and Afterload (TPR), softening HCM murmurs while louder AS/MR/AR?',
    choices: ['Valsalva Strain', 'Standing', 'Rapid Squatting', 'Nitroglycerin'],
    correctIndex: 2,
    explanation: 'Squatting compresses leg veins (↑ venous return) and femoral arteries (↑ TPR).',
  },
  {
    prompt: 'Which sound is heard in early diastole (rapid passive filling) when blood decelerates into a dilated, volume-overloaded LV?',
    choices: ['S1', 'S2', 'S3', 'S4'],
    correctIndex: 2,
    explanation: 'S3 occurs during rapid passive filling (characteristic of HFrEF, Mitral Regurgitation, or high-flow states).',
  },
  {
    prompt: 'Which sound occurs during late diastole (atrial systole) against a stiff, noncompliant ventricle?',
    choices: ['S1', 'S2', 'S3', 'S4'],
    correctIndex: 3,
    explanation: 'S4 ("atrial gallop") occurs right before S1 during atrial systole in concentric hypertrophy / HFpEF / Aortic Stenosis.',
  },
];

export const CycleOrientationModule: React.FC<CycleOrientationModuleProps> = ({ theme, onGoToDrill }) => {
  const [step, setStep] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [qcAnswers, setQcAnswers] = useState<Record<number, number>>({});

  // Interactive states across Step 1 lessons
  const [apPerturbation, setApPerturbation] = useState<ApPerturbationId>('normal');
  const [starlingParams, setStarlingParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));
  const [guytonScenario, setGuytonScenario] = useState<GuytonScenarioId>('normal');
  const [phaseU, setPhaseU] = useState(0.14);
  const [playing, setPlaying] = useState(false);

  // Lesson 7 Laplace + Maneuvers
  const [laplaceP, setLaplaceP] = useState(120);
  const [laplaceR, setLaplaceR] = useState(2.5);
  const [laplaceH, setLaplaceH] = useState(1.0);
  const [maneuverId, setManeuverId] = useState<BedsideManeuverId>('baseline');

  // Step 8 Readiness Quiz
  const [quizSessionSeed] = useState<number>(() => (Date.now() ^ 0x424242) & 0x7fffffff);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPick, setQuizPick] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizTotal, setQuizTotal] = useState(0);

  const normalBaseline = useMemo(() => simulateCardiacCycle(getParamsForCondition('normal')), []);
  const starlingSim = useMemo(() => simulateCardiacCycle(starlingParams), [starlingParams]);
  const maneuverMeta = BEDSIDE_MANEUVERS[maneuverId];
  const maneuverSim = useMemo(
    () =>
      simulateCardiacCycle({
        conditionId: 'normal',
        hrBpm: maneuverMeta.hrBpm,
        preloadFactor: maneuverMeta.preloadFactor,
        afterloadFactor: maneuverMeta.afterloadFactor,
        contractilityFactor: maneuverMeta.contractilityFactor,
      }),
    [maneuverMeta]
  );

  const coronaryFlow = useMemo(() => computeCoronaryFlowCurve(normalBaseline), [normalBaseline]);
  const laplaceOut = useMemo(() => computeLaplaceWallStress(laplaceP, laplaceR, laplaceH), [laplaceP, laplaceR, laplaceH]);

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

  const activeSim = step === 1 ? starlingSim : step === 6 ? maneuverSim : normalBaseline;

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

  // Coronary Perfusion SVG helper
  const renderCoronaryChart = () => {
    const w = 360;
    const h = 156;
    const padL = 42;
    const padR = 14;
    const padT = 22;
    const padB = 28;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const xOf = (u: number) => padL + u * pw;
    const yOf = (val: number) => padT + ph - (val / 105) * ph;
    const lcaPath = coronaryFlow
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.u).toFixed(1)} ${yOf(p.lcaRel).toFixed(1)}`)
      .join(' ');
    const rcaPath = coronaryFlow
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.u).toFixed(1)} ${yOf(p.rcaRel).toFixed(1)}`)
      .join(' ');
    const { avoU, avcU } = normalBaseline.valveEvents;

    return (
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="pv-loop-svg" role="img" aria-label="Left vs Right Coronary Blood Flow across Systole and Diastole">
        <rect x={xOf(avoU)} y={padT} width={xOf(avcU) - xOf(avoU)} height={ph} fill="rgba(220, 38, 38, 0.08)" />
        <text x={(xOf(avoU) + xOf(avcU)) * 0.5} y={padT + 12} fontSize="8" fontWeight="700" fill="#DC2626" textAnchor="middle">
          Systole (LV crushes LCA)
        </text>
        <text x={(xOf(avcU) + xOf(1)) * 0.5} y={padT + 12} fontSize="8" fontWeight="700" fill="#0D9488" textAnchor="middle">
          Diastole (Peak LCA Flow)
        </text>
        <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.2" />
        <path d={rcaPath} fill="none" stroke="#0D9488" strokeWidth="2" strokeDasharray="4 3" />
        <path d={lcaPath} fill="none" stroke="#DC2626" strokeWidth="2.5" />
        <text x={padL + pw - 6} y={yOf(coronaryFlow[coronaryFlow.length - 1].lcaRel) - 5} fontSize="8" fontWeight="800" fill="#DC2626" textAnchor="end">
          LCA (LAD/LCx)
        </text>
        <text x={padL + 6} y={yOf(coronaryFlow[0].rcaRel) - 6} fontSize="8" fontWeight="800" fill="#0D9488">
          RCA
        </text>
        <text x={padL + pw / 2} y={13} fontSize="9.4" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
          Coronary Perfusion Across Cardiac Cycle (CPP = DBP − LVEDP)
        </text>
        <text x={padL + pw / 2} y={h - 6} fontSize="8.8" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle">
          One Cardiac Cycle (0.0 → 1.0) · Normal CPP: 80 − 8 = 72 mmHg
        </text>
      </svg>
    );
  };

  return (
    <div className="module-stack">
      {/* Guided Lesson Stepper */}
      <section className="card lesson-stepper-card">
        <div className="lesson-top-row">
          <div>
            <span className="badge badge-red">
              Stage 1 · USMLE Step 1 Cardiac Physiology — Lesson {step + 1} of {STEPS.length}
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

        <div className="lesson-step-pills" role="tablist" aria-label="Step 1 cardiac physiology lessons">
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

      {/* LESSON 1: CARDIAC ACTION POTENTIALS, ION CHANNELS & E-C COUPLING */}
      {step === 0 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 1 Goal · Cellular &amp; Autonomic Foundations First:</strong>
            <p>
              Before looking at a single disease, understand how ionic currents trigger mechanical squeeze: click
              sympathetic <strong>β1</strong>, vagal <strong>M2</strong>, <strong>Class I/III/IV antiarrhythmics</strong>,
              or <strong>Digoxin</strong> to watch Ventricular Myocyte Phases <strong>0–4</strong>,{' '}
              <strong>SA Node automaticity</strong>, and <strong>CICR tension</strong> respond in lockstep!
            </p>
          </div>

          <CardiacActionPotentialLab perturbation={apPerturbation} onSelectPerturbation={setApPerturbation} />

          <div className="atlas-columns">
            <div className="teaching-callout neutral">
              <strong>Excitation-Contraction Coupling Cascade (Step 1 High-Yield)</strong>
              <p>
                Action potential enters <strong>T-tubules</strong> → opens voltage-gated <strong>L-type Ca²⁺</strong> channels
                (Phase 2) → Ca²⁺ triggers massive <strong>SR Ca²⁺ release via RyR2</strong> (CICR) → binds{' '}
                <strong>Troponin C</strong> → moves tropomyosin off actin → myosin cross-bridge power stroke →{' '}
                <strong>SERCA ATPase</strong> pumps Ca²⁺ back into SR (phospholamban-regulated lusitropy).
              </p>
            </div>
            <div className="teaching-callout">
              <strong>Sympathetic β1 vs. Parasympathetic M2 Receptors</strong>
              <p>
                <strong>β1 (Gs → ↑cAMP → PKA):</strong> ↑I_f slope (chronotropy), ↑AV velocity (dromotropy), ↑Ca²⁺ &amp;
                SERCA phospholamban (inotropy + lusitropy).{' '}
                <strong>M2 (Gi → ↓cAMP + ↑I_K,ACh):</strong> hyperpolarizes SA/AV nodes (↓HR, ↑PR) with minimal direct
                ventricular effect.
              </p>
            </div>
          </div>

          {renderQuickCheck(0)}

          <div className="lesson-nav-footer">
            <span className="muted-text">Step 1 of {STEPS.length}</span>
            <button type="button" className="btn btn-primary" onClick={() => goStep(1)}>
              Next Step: Volumes, CO, Starling &amp; Core Formulas →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 2: VOLUMES, CO, FRANK-STARLING LAW & CORE STEP 1 HEMODYNAMIC EQUATIONS */}
      {step === 1 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 2 Goal · Quantify Cardiac Pumping &amp; Fluid Dynamics:</strong>
            <p>
              Master <strong>SV = EDV − ESV</strong>, <strong>CO = HR × SV</strong>, and the{' '}
              <strong>Frank-Starling sarcomere length-tension curve</strong>, then review the three high-yield Step 1 equations
              (Fick Principle, MAP, and Poiseuille’s <code>r⁴</code> Law) right below.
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
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setStarlingParams(getParamsForCondition('normal'))}>
              Normal Rest
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setStarlingParams(getParamsForCondition('high_preload'))}>
              ↑ Venous Return (Starling)
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setStarlingParams(getParamsForCondition('high_contractility'))}>
              Sympathetic / Exercise
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setStarlingParams(getParamsForCondition('hfref'))}>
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
                Higher venous return pushes EDV rightward, stretching sarcomeres so the loop gets wider (more <strong>SV</strong>). Stronger inotropy shifts UP onto the dashed teal curve, pulling ESV leftward!
              </p>
            </div>
          </div>

          <div className="direction-rules-grid">
            <div className="dir-rule-card">
              <strong>Fick Principle (CO)</strong>
              <span><code>CO = O₂ Consumption ÷ (CaO₂ − CvO₂)</code></span>
            </div>
            <div className="dir-rule-card">
              <strong>MAP &amp; Ohm’s Law</strong>
              <span><code>MAP = DBP + ⅓(PP) = (CO × TPR) + P_RA</code></span>
            </div>
            <div className="dir-rule-card">
              <strong>Poiseuille’s Law (Arterioles)</strong>
              <span><code>R = 8ηL ÷ (πr⁴)</code> — ½ radius = 16× resistance!</span>
            </div>
          </div>

          {renderQuickCheck(1)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(0)}>
              ← Previous: Action Potentials &amp; E-C
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(2)}>
              Next Step: Guyton Venous Return &amp; CO Curves →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 3: GUYTON VENOUS RETURN & CARDIAC FUNCTION CURVES */}
      {step === 2 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 3 Goal · The Most Tested Graph on Step 1 (Guyton Curves):</strong>
            <p>
              Steady-state Cardiac Output is determined by the <strong>intersection</strong> of the{' '}
              <strong>Cardiac Function Curve (CO, blue)</strong> and the <strong>Venous Return Curve (VR, teal)</strong>.
              Test each scenario below to see what moves <strong>P_msf</strong> (blood volume/venous tone),{' '}
              <strong>VR slope</strong> (TPR), vs. <strong>CO curve</strong> (inotropy/afterload)!
            </p>
          </div>

          <GuytonCurveChart scenario={guytonScenario} onSelectScenario={setGuytonScenario} />

          {renderQuickCheck(2)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(1)}>
              ← Previous: Volumes, CO &amp; Starling
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(3)}>
              Next Step: PV Loop Blueprint →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 4: PV LOOP 4-PHASE BLUEPRINT BEFORE FULL WIGGERS */}
      {step === 3 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 4 Goal · Read the Counter-Clockwise PV Loop:</strong>
            <p>
              Every heartbeat walks the LV Pressure-Volume loop <strong>counter-clockwise</strong> through 4 big legs separated
              by 4 valve events bounded by <strong>ESPVR</strong> (contractility slope) and <strong>EDPVR</strong> (passive
              stiffness). Press <strong>▶ Play Loop</strong> to track valves live!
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

          {renderQuickCheck(3)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(2)}>
              ← Previous: Guyton VR &amp; CO Curves
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(4)}>
              Next Step: 7 Phases, Wiggers &amp; Coronary Flow →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 5: 7 PHASES, WIGGERS & CORONARY PERFUSION */}
      {step === 4 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 5 Goal · 7 Wiggers Phases &amp; Diastolic Coronary Perfusion:</strong>
            <p>
              Connect all <strong>7 phases</strong> across pressures, LV volume, ECG, and heart sounds — and note below why the
              Left Coronary Artery perfuses predominantly during <strong>diastole</strong> (<code>CPP = DBP − LVEDP</code>).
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

          <div className="foundations-charts-grid">
            <div className="teaching-callout neutral" style={{ padding: 12 }}>
              {renderCoronaryChart()}
            </div>
            <div className="teaching-callout">
              <strong>Why Diastolic Time &amp; Tachycardia Matter (Step 1)</strong>
              <p>
                Myocardial O₂ extraction is already maximal (~70–80% at rest!), so the heart can only boost O₂ delivery by{' '}
                <strong>coronary vasodilation</strong> (local Adenosine, NO, CO₂). In severe tachycardia,{' '}
                <strong>diastasis compresses first</strong> — starving subendocardial perfusion while raising O₂ demand!
              </p>
            </div>
          </div>

          {renderQuickCheck(4)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(3)}>
              ← Previous: PV Loop Blueprint
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(5)}>
              Next Step: Crossovers, S2 Splitting &amp; JVP Waves →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 6: CROSSOVERS, S2 SPLITTING & JVP */}
      {step === 5 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 6 Goal · Valve Crossovers, JVP Waves &amp; Respiratory S2 Splitting:</strong>
            <p>
              Jump directly to each pressure crossover (<strong>S1, AVO, S2, MVO</strong>) and JVP peak (<strong>a, c, v</strong>),
              then explore how intrathoracic pressure shifts <strong>A2 vs. P2</strong> across all 4 S2 splitting patterns.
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
                setPhaseU(Number(((normalBaseline.valveEvents.mvcU + normalBaseline.valveEvents.avoU) * 0.5).toFixed(3)))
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

          <h3 style={{ marginTop: 6 }}>S2 Splitting Across Respiration (A2 vs. P2)</h3>
          <S2SplittingDiagram />

          {renderQuickCheck(5)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(4)}>
              ← Previous: 7 Phases &amp; Coronaries
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(6)}>
              Next Step: Laplace, Baroreceptors &amp; Maneuvers →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 7: LAW OF LAPLACE, BARORECEPTOR REFLEX & BEDSIDE MANEUVERS */}
      {step === 6 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 7 Goal · Wall Remodeling, Autonomic Reflexes &amp; Bedside Maneuvers:</strong>
            <p>
              See why pressure overload thickens walls (<strong>Concentric Hypertrophy</strong>) while volume overload dilates
              chambers (<strong>Eccentric</strong>) via <strong>σ = P·r / 2h</strong>, and click <strong>Valsalva</strong>,{' '}
              <strong>Squatting</strong>, or <strong>Handgrip</strong> to test real hemodynamic PV-loop shifts!
            </p>
          </div>

          {/* Interactive Law of Laplace Calculator */}
          <div className="laplace-panel">
            <div className="module-top-row">
              <div>
                <h4>Law of Laplace Wall Stress: σ = (P × r) ÷ (2 × h)</h4>
                <p className="muted-text">{laplaceOut.remodelingType}</p>
              </div>
              <div className="stat-pill">
                <span>Wall Stress σ</span>
                <strong>{laplaceOut.wallStress} mmHg·cm/cm</strong>
              </div>
            </div>

            <div className="hemo-sliders-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
              <div className="slider-box">
                <label htmlFor="laplace-p">LV Systolic Pressure P: <strong>{laplaceP} mmHg</strong></label>
                <input id="laplace-p" type="range" min={90} max={200} step={5} value={laplaceP} onChange={(e) => setLaplaceP(Number(e.target.value))} />
              </div>
              <div className="slider-box">
                <label htmlFor="laplace-r">Chamber Radius r: <strong>{laplaceR.toFixed(1)} cm</strong></label>
                <input id="laplace-r" type="range" min={1.8} max={4.2} step={0.1} value={laplaceR} onChange={(e) => setLaplaceR(Number(e.target.value))} />
              </div>
              <div className="slider-box">
                <label htmlFor="laplace-h">Wall Thickness h: <strong>{laplaceH.toFixed(1)} cm</strong></label>
                <input id="laplace-h" type="range" min={0.6} max={2.2} step={0.1} value={laplaceH} onChange={(e) => setLaplaceH(Number(e.target.value))} />
              </div>
            </div>
            <div className="toolbar-actions">
              <button type="button" className="btn btn-sm btn-outline" onClick={() => { setLaplaceP(120); setLaplaceR(2.5); setLaplaceH(1.0); }}>Normal Geometry</button>
              <button type="button" className="btn btn-sm btn-outline" onClick={() => { setLaplaceP(180); setLaplaceR(2.3); setLaplaceH(1.6); }}>Pressure Overload → Concentric LVH</button>
              <button type="button" className="btn btn-sm btn-outline" onClick={() => { setLaplaceP(115); setLaplaceR(3.6); setLaplaceH(0.8); }}>Volume Overload → Eccentric Dilation</button>
            </div>
          </div>

          {/* Interactive Bedside Maneuvers */}
          <h4 style={{ marginTop: 6 }}>Bedside Hemodynamic Maneuvers (Live ODE Shift vs. Baseline)</h4>
          <div className="pill-tabs compact">
            {(Object.keys(BEDSIDE_MANEUVERS) as BedsideManeuverId[]).map((id) => (
              <button key={id} type="button" className={`pill-tab ${maneuverId === id ? 'active' : ''}`} onClick={() => setManeuverId(id)}>
                {BEDSIDE_MANEUVERS[id].label}
              </button>
            ))}
          </div>

          <div className="foundations-charts-grid">
            <div className="teaching-callout neutral" style={{ padding: 12 }}>
              <PvLoopChart simulation={maneuverSim} normalBaseline={normalBaseline} showNormalGhost size={310} />
            </div>
            <div className="module-stack">
              <div className="teaching-callout neutral">
                <strong>{maneuverMeta.label} Mechanism</strong>
                <p>{maneuverMeta.mechanism}</p>
                <p style={{ marginTop: 4 }}><strong>Auscultation Rule:</strong> {maneuverMeta.murmurEffect}</p>
              </div>
              <div className="teaching-callout">
                <strong>Carotid Sinus &amp; Aortic Arch Baroreceptor Reflex Loop</strong>
                <p>
                  <strong>Carotid Sinus (CN IX — Glossopharyngeal):</strong> senses both ↑ and ↓ BP.<br />
                  <strong>Aortic Arch (CN X — Vagus):</strong> senses primarily ↑ BP.<br />
                  <strong>↑ Stretch → ↑ CN IX/X to NTS → ↑ Parasympathetic Vagus (↓HR) + ↓ Sympathetic Tone (↓TPR, ↓SV)</strong>.
                  Opposite on acute blood loss or Valsalva strain!
                </p>
              </div>
            </div>
          </div>

          {renderQuickCheck(6)}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(5)}>
              ← Previous: Crossovers, S2 &amp; JVP
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(7)}>
              Final Step: Step 1 Readiness Quiz (18 Qs) →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 8: STEP 1 READINESS QUIZ (18 RANDOMIZED QUESTIONS) */}
      {step === 7 && (
        <section className="card guided-lesson-card orientation-quiz-card">
          <div className="module-top-row">
            <div>
              <span className="badge badge-teal">Lesson 8 · USMLE Step 1 Physiology Readiness Quiz</span>
              <h3>Test Your Pre-Pathology Cardiac Physiology</h3>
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
                  {quizIdx + 1}/{shuffledOrientQuiz.length}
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
                    if (!completed.includes(7)) setCompleted((p) => [...p, 7]);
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
                  setQuizIdx((i) => (i + 1) % shuffledOrientQuiz.length);
                }}
              >
                Next Step 1 Physiology Question →
              </button>
            </div>
          )}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(6)}>
              ← Previous: Laplace &amp; Maneuvers
            </button>
            <button type="button" className="btn btn-teal btn-lg" onClick={onGoToDrill}>
              Start Stage 2: Step 1 Physiology Drills →
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
