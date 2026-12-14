import React, { useEffect, useMemo, useState } from 'react';
import { AnimatedHeartCycleModel } from '../components/AnimatedHeartCycleModel';
import { CardiacActionPotentialLab } from '../components/CardiacActionPotentialLab';
import { FrankStarlingChart } from '../components/FrankStarlingChart';
import { GuytonCurveChart } from '../components/GuytonCurveChart';
import { PogilCaseConfig, PogilLessonFlow, PogilStage } from '../components/PogilLessonFlow';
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
  S2SplitId,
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
  { id: 2, short: 'Guyton VR & CO Curves', subtitle: 'A → B → C 3-stage inquiry' },
  { id: 3, short: 'PV Loop Blueprint', subtitle: '4 corners, ESPVR & EDPVR' },
  { id: 4, short: '7 Phases & Coronaries', subtitle: 'Wiggers & diastolic LCA flow' },
  { id: 5, short: 'Crossovers, S2 & JVP', subtitle: 'S1–S4 splitting & a-c-v' },
  { id: 6, short: 'Laplace & Maneuvers', subtitle: 'Wall stress, baroreceptors & squat' },
  { id: 7, short: 'Step 1 Readiness Quiz', subtitle: '18 NBME-style physiology Qs' },
] as const;

// =========================================================================
// POGIL CASE CONFIGS FOR PHASE 1 STEPS 1, 2, 4, 5, 6, 7
// (Step 3 uses interactive 3-stage GuytonCurveChart pogilMode directly)
// =========================================================================

const STEP1_AP_CASES: PogilCaseConfig[] = [
  {
    id: 'ap_verapamil',
    label: 'L-Type Ca²⁺ Block (Verapamil)',
    clinicalStem:
      'Inspect the Baseline Resting Ventricular AP (blue), Mechanical CICR Tension (amber), and SA Node Pacemaker AP (teal). Suppose IV Verapamil (a non-dihydropyridine L-type Ca²⁺ channel blocker) is infused.',
    explorePrompt: 'Compare which ionic current drives Phase 0 in ventricular myocytes (I_Na) vs. SA/AV nodal cells (I_CaL).',
    effectQuestion: 'What is the direct PRIMARY electrophysiological and mechanical effect of blocking cardiac L-type Ca²⁺ channels?',
    effectChoices: [
      'Flattens Phase 0 of SA/AV nodes (↓HR, ↑PR) and lowers Ventricular Phase 2 Ca²⁺ plateau (negative inotropy)',
      'Slashes Ventricular Phase 0 fast Na⁺ upstroke (widening QRS) while raising SR Ca²⁺ stores',
      'Selectively blocks Phase 3 delayed rectifier K⁺ channels, delaying repolarization without touching nodal conduction',
      'Increases Phase 4 funny Na⁺ slope to accelerate SA firing while hyperpolarizing the ventricle',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'SA/AV Nodal Phase 0 Slope', expected: 'down' },
      { variable: 'Phase 2 CICR Contraction Tension', expected: 'down' },
      { variable: 'PR Interval on EKG', expected: 'up' },
    ],
    effectTitle: 'Direct L-Type Ca²⁺ Blockade Revealed',
    effectMechanism:
      'In nodal cells, Phase 0 relies on I_CaL — so SA rate slows (75 → 56 bpm) and AV delay lengthens (↑PR). In ventricular myocytes, lower Phase 2 Ca²⁺ trigger reduces RyR2 Ca²⁺-induced Ca²⁺ release (tension drops to 65%) while Phase 0 Na⁺ upstroke stays unchanged.',
    compPrompt:
      'Because systemic vasodilation + negative inotropy drop arterial BP, arterial baroreceptors try to compensate. Why must you still avoid Verapamil in decompensated HFrEF?',
    compQuestion: 'What happens when reflex sympathetic β1 tone attempts to compensate for acute Verapamil?',
    compChoices: [
      'Unloaded baroreceptors raise sympathetic β1/α1 drive toward SA/myocytes, yet blocked L-type channels blunt contractility rescue (risking pulmonary edema)',
      'M2 vagal firing surges further to protect the myocardium by dropping heart rate below 30 bpm',
      'Fast Na⁺ channels convert SA nodal cells into ventricular Purkinje pacemakers',
      'SERCA phospholamban shuts down permanently, preventing relaxation in diastole',
    ],
    compCorrectIndex: 0,
    compTitle: 'Baroreceptor Reflex vs. Weakened Pump Reserve',
    compMechanism:
      'Baroreceptor unloading drives norepinephrine release onto β1 and vascular α1 receptors; however, Verapamil blunts the cardiac Ca²⁺ influx needed to recruit inotropy and nodal rate, precipitating acute decompensation in systolic heart failure.',
    step1Rule:
      'Non-DHP CCBs (Verapamil/Diltiazem) depress SA/AV Phase 0 AND ventricular Phase 2 CICR — unlike vascular-selective dihydropyridines (amlodipine).',
  },
  {
    id: 'ap_sympathetic',
    label: 'Sympathetic β1 Surge',
    clinicalStem:
      'Observe Baseline Rest (75 bpm, 100% tension). A runner surges Norepinephrine/Epinephrine onto cardiac β1 Gs receptors (↑cAMP → PKA).',
    explorePrompt: 'Trace how PKA simultaneously phosphorylates HCN (I_f), L-type Ca²⁺, RyR2, and Phospholamban.',
    effectQuestion: 'What are the direct PRIMARY effects of β1-PKA phosphorylation on the two AP tracings above?',
    effectChoices: [
      'Steepens SA Phase 4 I_f slope (↑HR) and boosts Phase 2 Ca²⁺ + CICR tension while shortening Ventricular APD',
      'Hyperpolarizes SA diastolic potential via I_K,ACh while markedly prolonging Ventricular APD90',
      'Slows Ventricular Phase 0 Na⁺ upstroke and flattens Phase 2 tension by 35%',
      'Raises SA firing rate without altering Ventricular Ca²⁺ influx or relaxation speed',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'SA Phase 4 I_f Slope & HR', expected: 'up' },
      { variable: 'Phase 2 CICR Tension', expected: 'up' },
    ],
    effectTitle: 'β1 Chronotropy + Inotropy Revealed',
    effectMechanism:
      'PKA opens HCN channels (steeper Phase 4 slope → 125 bpm, faster AV conduction) and increases Phase 2 I_CaL + RyR2 SR release (CICR tension jumps to 142%).',
    compPrompt:
      'Wait — if heart rate jumps to 125–160 bpm, diastolic filling time gets squeezed! Which built-in PKA "compensation" prevents the ventricle from running out of diastole?',
    compQuestion: 'How does PKA guarantee adequate diastolic relaxation and filling during severe β1 tachycardia?',
    compChoices: [
      'Phosphorylation of Phospholamban disinhibits SERCA (↑lusitropy: faster Ca²⁺ reuptake) + I_Ks activation shortens APD',
      'Direct block of RyR2 keeps Ca²⁺ locked inside the SR for several beats',
      'Parasympathetic M2 co-activation slows relaxation so preload stays elevated',
      'Phase 0 Na⁺ channels inactivate during diastole to prolong systole',
    ],
    compCorrectIndex: 0,
    compTitle: '+Lusitropy & Shortened APD Preserves Filling',
    compMechanism:
      'PKA phosphorylates Phospholamban to accelerate SERCA Ca²⁺ uptake (+lusitropy) while boosting outward I_Ks K⁺ current to shorten APD90 (268 → 228 ms) — letting the ventricle relax and refill quickly despite fast HR!',
    step1Rule:
      'β1 triad: +Chronotropy (I_f), +Dromotropy (AV Ca²⁺), +Inotropy (I_CaL + SR), and +Lusitropy (Phospholamban → SERCA).',
  },
  {
    id: 'ap_digoxin',
    label: 'Digoxin (Na⁺/K⁺ Pump Block)',
    clinicalStem:
      'Baseline Resting membrane Na⁺/K⁺-ATPase maintains the steep inward Na⁺ gradient needed for NCX to pump Ca²⁺ out during diastole. Digoxin binds and inhibits Na⁺/K⁺-ATPase.',
    explorePrompt: 'Think carefully about the secondary ion exchanger (NCX) before predicting contractility.',
    effectQuestion: 'How does inhibiting myocyte Na⁺/K⁺-ATPase directly raise systolic CICR tension?',
    effectChoices: [
      'Higher intracellular [Na⁺] blunts Na⁺-driven Ca²⁺ extrusion via NCX, loading more Ca²⁺ into SR stores for release',
      'Direct binding to L-type Ca²⁺ channels doubles Phase 0 upstroke velocity',
      'Blocking SERCA forces cytosolic Ca²⁺ to remain bound to Troponin C permanently',
      'Opening K⁺_ATP channels hyperpolarizes resting potential to −110 mV',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Intracellular [Na⁺]', expected: 'up' },
      { variable: 'SR Ca²⁺ Stores & Tension', expected: 'up' },
    ],
    effectTitle: 'Indirect Positive Inotropy via NCX Coupling',
    effectMechanism:
      'Rising [Na⁺]_i shrinks the inward Na⁺ gradient powering the Na⁺/Ca²⁺ exchanger (NCX). Less Ca²⁺ leaves the cell; SERCA sequesters the extra Ca²⁺ into the SR, driving stronger CICR tension (+34%).',
    compPrompt:
      'Notice the SA Pacemaker graph: why did heart rate SLOW (75 → 60 bpm) despite stronger ventricular tension?',
    compQuestion: 'Which second central/autonomic effect of Digoxin counteracts tachycardia and slows AV conduction?',
    compChoices: [
      'Central vagal nucleus stimulation increases parasympathetic ACh at SA/AV nodes (↓HR, ↑PR interval)',
      'Direct β1 receptor agonism on the SA node accelerates Phase 4 funny current',
      'Fast Na⁺ channel blockade widens the QRS complex past 160 ms',
      'Phospholamban inhibition triples ventricular diastolic relaxation time',
    ],
    compCorrectIndex: 0,
    compTitle: 'Central Vagal Slowing + Potassium Competition Pearl',
    compMechanism:
      'Digoxin stimulates central vagal (M2) outflow to slow SA rate and lengthen AV nodal refractory period (controlling RVR in Afib). Remember: hypokalemia worsens Digoxin toxicity because K⁺ competes with Digoxin at Na⁺/K⁺-ATPase!',
    step1Rule:
      'Digoxin: Direct Na⁺/K⁺-ATPase block (+inotropy via ↓NCX) + Indirect Vagal tone (↓AV conduction) · ↑toxicity in ↓K⁺.',
  },
];

const STEP2_STARLING_CASES: PogilCaseConfig[] = [
  {
    id: 'starling_blood_loss',
    label: 'Acute Preload Drop (Hemorrhage)',
    clinicalStem:
      'Inspect the Baseline Frank-Starling Curve and PV Loop (EDV 120 mL → ESV 50 mL → SV 70 mL, CO 5.25 L/min). A patient acutely loses venous return (0.74× preload).',
    explorePrompt: 'Notice whether losing preload changes the curve itself or moves along the same baseline curve first.',
    effectQuestion: 'Before sympathetic nerves fire, what is the immediate PRIMARY shift along the Frank-Starling diagram?',
    effectChoices: [
      'Slides downward and left ALONG the same normal Frank-Starling curve (↓EDV → ↓sarcomere stretch → ↓SV & ↓CO)',
      'Shifts the entire Frank-Starling curve upward-left onto a steeper inotropic line',
      'Pushes EDV rightward past 150 mL while lowering Ejection Fraction to 20%',
      'Leaves SV unchanged while increasing HR immediately without autonomic input',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'End-Diastolic Volume (EDV)', expected: 'down' },
      { variable: 'Stroke Volume (SV)', expected: 'down' },
      { variable: 'Cardiac Output (CO)', expected: 'down' },
    ],
    effectTitle: 'Intrinsic Frank-Starling Slide Downward',
    effectMechanism:
      'Less venous return reduces EDV (120 → ~89 mL). Decreased sarcomere overlap reduces active cross-bridge force development, cutting Stroke Volume and Cardiac Output directly along the normal blue curve.',
    compPrompt:
      'Now MAP drops, unloading carotid sinus baroreceptors. How do sympathetic β1 nerves shift the Frank-Starling operating point to defend Cardiac Output?',
    compQuestion: 'How does baroreceptor-driven sympathetic compensation restore CO from this low-preload state?',
    compChoices: [
      'Positive inotropy shifts the ENTIRE Frank-Starling curve upward-left (↓ESV) + ↑HR raises CO = HR × SV',
      'Parasympathetic vagal activation drops HR to 45 bpm to allow longer diastolic filling',
      'Decreased contractility pushes ESV higher until SV falls toward 20 mL',
      'ANP release dilates veins to reduce EDV even further',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Contractility & Heart Rate', expected: 'up' },
      { variable: 'Stroke Volume (vs acute drop)', expected: 'up' },
      { variable: 'Cardiac Output (CO)', expected: 'up' },
    ],
    compTitle: 'Upward Curve Shift + Tachycardia Compensate',
    compMechanism:
      'β1 catecholamines jump the operating point UP onto the dashed teal hyperdynamic curve (squeezing ESV lower for the same low EDV) and raise HR — rebounding Cardiac Output back toward baseline.',
    step1Rule:
      'Preload changes move ALONG a given Frank-Starling curve; Inotropy/Contractility changes shift the ENTIRE curve upward or downward.',
  },
  {
    id: 'starling_afterload',
    label: 'Sudden ↑ Afterload (TPR)',
    clinicalStem:
      'Start at Normal Rest (EDV 120 mL, SV 70 mL). Systemic arteriolar resistance suddenly jumps (1.38× afterload), raising aortic pressure.',
    explorePrompt: 'Track what happens to End-Systolic Volume (ESV) on Beat 1 against higher aortic impedance.',
    effectQuestion: 'On the very first beat against sharply higher Afterload, what is the PRIMARY change in ESV and Stroke Volume?',
    effectChoices: [
      'Aortic valve closes early against high pressure → ↑ESV remains inside LV → Stroke Volume shrinks',
      'LV empties faster, dropping ESV to 25 mL and widening Stroke Volume',
      'End-Diastolic Volume drops immediately on Beat 1 before venous return changes',
      'Heart rate doubles without any change in ESV or PV loop height',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'End-Systolic Volume (ESV)', expected: 'up' },
      { variable: 'Stroke Volume (SV)', expected: 'down' },
    ],
    effectTitle: 'Beat-1 Afterload Impairs Ejection',
    effectMechanism:
      'Higher aortic pressure forces more LV energy into generating pressure rather than shortening; ejection ends earlier along ESPVR, leaving more residual ESV inside the ventricle and narrowing SV.',
    compPrompt:
      'Look inside the ventricle at the end of Beat 1: more leftover blood (↑ESV) stays behind and mixes with the next venous return inflow! What happens over Beats 2–5?',
    compQuestion: 'How does the Anrep / Frank-Starling compensation restore Stroke Volume over subsequent beats?',
    compChoices: [
      'Residual ESV adds to incoming LA blood → ↑EDV stretches sarcomeres along the Starling curve (plus mild ↑inotropy), restoring SV',
      'Mitral valve permanently closes for 2 cycles until ESV falls back to zero',
      'Venous return halts completely so EDV shrinks below 70 mL',
      'Ejection Fraction surges to 95% despite rising aortic pressure',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'End-Diastolic Volume (EDV)', expected: 'up' },
      { variable: 'Stroke Volume (SV vs Beat 1)', expected: 'up' },
    ],
    compTitle: 'Starling Preload Recruitment Normalizes SV',
    compMechanism:
      'The leftover ESV combines with normal venous return on subsequent diastoles, expanding EDV rightward along EDPVR. Stronger Frank-Starling stretch (plus intrinsic Anrep ↑inotropy) restores SV at a higher operating volume and pressure!',
    step1Rule:
      'Acute ↑ Afterload raises ESV and initially cuts SV; retained volume increases subsequent EDV (Starling) to restore SV against high pressure.',
  },
  {
    id: 'poiseuille_fick_vasodilation',
    label: 'Arteriolar Dilation (Poiseuille r⁴ & Fick)',
    clinicalStem:
      'Suppose systemic arterioles suddenly dilate so average luminal radius increases ~1.3× (total arteriolar resistance falls sharply by 1 / r⁴) while blood viscosity and vessel length remain constant.',
    explorePrompt:
      'Use R = 8ηL / (πr⁴) and MAP ≈ CO × TPR to predict the immediate arterial pressure drop before baroreceptors fire.',
    effectQuestion:
      'Why does Poiseuille’s 4th-power radius law cause a steep immediate drop in TPR and Mean Arterial Pressure (MAP) upon arteriolar dilation?',
    effectChoices: [
      'Resistance varies inversely with radius⁴ (doubling radius cuts R to 1/16), so modest dilation slashes TPR and acutely drops MAP (even with mild ↓ESV)',
      'Resistance varies linearly with 1/r, so arteriolar radius barely affects MAP until veins constrict',
      'Wider arterioles increase blood viscosity fourfold, raising aortic pressure before CO changes',
      'Fick oxygen consumption drops to zero immediately as arterioles widen',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Total Peripheral Resistance (TPR)', expected: 'down' },
      { variable: 'Mean Arterial Pressure (MAP)', expected: 'down' },
    ],
    effectTitle: 'Poiseuille r⁴ Resistance Collapse',
    effectMechanism:
      'Because R ∝ 1 / r⁴, small increases in arteriolar radius drop TPR drastically (a 2× radius increase drops R to 1/16). Acute drop in afterload lowers MAP and speeds LV emptying slightly.',
    compPrompt:
      'How do the cardiovascular system and peripheral tissues compensate, and how would you measure the new Cardiac Output clinically using the Fick Principle (VO₂ = 250 mL/min)?',
    compQuestion:
      'Which baroreceptor reflex + Fick relationship stabilizes oxygen delivery after widespread arteriolar vasodilation?',
    compChoices: [
      'Baroreceptors boost sympathetic ↑HR & ↑contractility (lifting CO = HR × SV back up); by Fick, CO = VO₂ ÷ (CaO₂ − CvO₂)',
      'Vagal M2 output slows HR to 45 bpm while mixed venous O₂ drops to match arterial O₂ exactly',
      'Hypotension triggers ANP release to lower preload further until SV stabilizes',
      'Fick CO equals (CaO₂ − CvO₂) ÷ VO₂ regardless of heart rate compensation',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Sympathetic HR & Contractility', expected: 'up' },
      { variable: 'Compensatory Cardiac Output (CO)', expected: 'up' },
    ],
    compTitle: 'Sympathetic High-Output Rescue + Fick Balance',
    compMechanism:
      'Carotid unloading boosts β1 HR and contractility (pushing CO up along a steeper Starling curve) to restore MAP = CO × TPR. At steady state, Fick Principle states CO = VO₂ ÷ (CaO₂ − CvO₂), so higher CO narrows the arterial–venous O₂ extraction gap unless VO₂ rises.',
    step1Rule:
      'Poiseuille: R ∝ 1/r⁴ (½r → 16× R). MAP = CO × TPR. Fick Principle: CO = O₂ Consumption ÷ (CaO₂ − CvO₂).',
  },
];

const STEP4_PV_CASES: PogilCaseConfig[] = [
  {
    id: 'pv_afterload_loop',
    label: 'Acute ↑ Afterload PV Shift',
    clinicalStem:
      'Inspect the Baseline Counter-Clockwise PV Loop bounded by ESPVR (contractility slope) and EDPVR (diastolic compliance). Now clamp/constrict systemic arterioles (1.38× afterload).',
    explorePrompt: 'Click the 4 loop legs above or Play Loop first to anchor Bottom-Right (EDV/MVC) and Top-Left (ESV/AVC).',
    effectQuestion: 'Which immediate geometry change defines pure ↑ Afterload on the PV Loop (before beat-to-beat Starling compensation)?',
    effectChoices: [
      'Loop grows TALLER (higher peak LV pressure) and NARROWER (AVC hits fixed ESPVR further right → ↑ESV, ↓SV)',
      'Loop grows SHORTER and WIDER rightward (↓ESV, ↑SV)',
      'Bottom-Right corner shifts sharply left while Top-Left shifts down to 60 mmHg',
      'ESPVR slope doubles vertically while EDPVR turns horizontal',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Peak LV Systolic Pressure', expected: 'up' },
      { variable: 'ESV (Top-Left Corner)', expected: 'up' },
      { variable: 'Loop Width (Stroke Volume)', expected: 'down' },
    ],
    effectTitle: 'Taller, Narrower Loop Along Fixed ESPVR',
    effectMechanism:
      'Against elevated aortic diastolic pressure, the LV must contract higher before AV opens, and systole terminates sooner along the same ESPVR line — raising ESV and reducing loop width (↓SV) and Stroke Work pressure-height.',
    compPrompt:
      'Just like on the Starling curve, retained blood (↑ESV) + sympathetic recruitment shift the loop over subsequent beats. How does the Bottom-Right corner move?',
    compQuestion: 'Which compensated PV-loop adjustment restores Stroke Volume width while ejecting against high afterload?',
    compChoices: [
      'Bottom-Right EDV shifts RIGHT along EDPVR (Starling preload boost) + mild ESPVR steepening widens the loop again',
      'Bottom-Right EDV shifts LEFT below 80 mL so the loop collapses to a thin vertical line',
      'Mitral valve opening pressure falls to −20 mmHg',
      'The loop reverses direction to run clockwise',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'EDV (Bottom-Right Corner)', expected: 'up' },
      { variable: 'Loop Width (SV recovery)', expected: 'up' },
    ],
    compTitle: 'Rightward EDV Shift Restores SV Width',
    compMechanism:
      'Compensatory preload expansion pushes Bottom-Right EDV rightward along the passive EDPVR curve (plus catecholamine ↑ESPVR slope), widening SV back toward baseline at higher systolic & end-diastolic pressures.',
    step1Rule:
      'Pure ↑ Afterload makes the PV loop TALLER & NARROWER (↑ESV, ↓SV along fixed ESPVR); ↑Preload widens Bottom-Right EDV rightward.',
  },
  {
    id: 'pv_contractility_loss',
    label: 'Acute ↓ Contractility (MI)',
    clinicalStem:
      'Starting from the Baseline PV Loop, an acute ischemic insult drops LV systolic contractility to 0.65× normal.',
    explorePrompt: 'Remember that ESPVR represents the maximum pressure the LV can generate at any given volume.',
    effectQuestion: 'How does isolated decreased contractility reshape the PV Loop acutely?',
    effectChoices: [
      'ESPVR slope FLATTENS downward → Top-Left ESV shifts markedly right → loop narrows and shrinks (↓↓SV & ↓EF)',
      'ESPVR slope steepens upward → ESV shifts left → SV widens above 100 mL',
      'EDPVR shifts straight downward while ESPVR stays identical',
      'Loop width triples while peak systolic pressure climbs to 190 mmHg',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'ESPVR Slope', expected: 'down' },
      { variable: 'ESV (Top-Left Corner)', expected: 'up' },
      { variable: 'Stroke Volume (Width)', expected: 'down' },
    ],
    effectTitle: 'Flattened ESPVR Cuts Ejection Fraction',
    effectMechanism:
      'With weaker actin-myosin cross-bridge cycling, the ESPVR boundary flattens downward. Systole ends at a much larger ESV (~65+ mL), shrinking SV width and peak generated pressure.',
    compPrompt:
      'Reduced kidney perfusion activates RAAS fluid retention + venoconstriction (and modest β1 drive on surviving myocardium). What happens to the loop at the Bottom-Right?',
    compQuestion: 'How does chronic preload compensation alter the failing PV loop?',
    compChoices: [
      'RAAS volume overload shifts EDV markedly RIGHT along the steep part of EDPVR, partially rescuing SV at the cost of high LVEDP (edema)',
      'EDV drops to 75 mL so LVEDP stays near 2 mmHg',
      'ESPVR swings vertically past normal athletic baselines',
      'Aortic valve remains closed throughout ejection',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'EDV & LVEDP (Bottom-Right)', expected: 'up' },
      { variable: 'Stroke Volume (vs uncompensated MI)', expected: 'up' },
    ],
    compTitle: 'Starling Rescue Along Steep EDPVR → Congestion',
    compMechanism:
      'Retained salt and water shift EDV rightward up the steep portion of EDPVR. While Frank-Starling stretch partially salvages SV width, LVEDP climbs sharply — backing pressure into LA and pulmonary capillaries!',
    step1Rule:
      'Systolic failure flattens ESPVR (↑ESV, ↓SV); chronic preload compensation shifts EDV right on EDPVR (↑↑LVEDP → pulmonary congestion).',
  },
  {
    id: 'pv_preload_shift',
    label: 'Acute ↑ Preload (IV Fluid Bolus)',
    clinicalStem:
      'Starting from the Baseline PV Loop, a healthy adult receives a rapid 1 L IV saline infusion raising venous return (1.28× preload) while contractility and TPR stay constant.',
    explorePrompt:
      'Track Bottom-Right EDV along EDPVR vs. Top-Left ESV along ESPVR when extra diastolic volume enters a normal ventricle.',
    effectQuestion:
      'On the PV loop, how does pure ↑ Preload shift the loop corners and Stroke Volume before reflex compensation?',
    effectChoices: [
      'Bottom-Right EDV shifts sharply RIGHT along EDPVR while Top-Left ESV stays nearly constant → wider loop (↑SV)',
      'Top-Left ESV shifts far left below 25 mL while EDV shrinks to 95 mL',
      'Loop grows taller and narrower with LV systolic pressure surging to 180 mmHg',
      'Isovolumetric relaxation tilts backward from aortic valve insufficiency',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'EDV (Bottom-Right Corner)', expected: 'up' },
      { variable: 'ESV (Top-Left Corner)', expected: 'same' },
      { variable: 'Stroke Volume (Width)', expected: 'up' },
    ],
    effectTitle: 'Rightward Expansion Along EDPVR ("P = Right")',
    effectMechanism:
      'Added venous volume pushes Bottom-Right EDV rightward along EDPVR; because afterload and ESPVR haven’t moved, ejection ends at essentially the same ESV — widening Stroke Volume!',
    compPrompt:
      'As atrial stretch and MAP rise over time, how do ANP/BNP release and baroreceptor sympathetic withdrawal bring the PV loop back toward baseline?',
    compQuestion:
      'Which compensatory response restores normal loop width after volume overload?',
    compChoices: [
      'ANP/BNP natriuresis & venodilation + baroreceptor withdrawal pull Bottom-Right EDV leftward toward baseline',
      'RAAS activation adds extra salt/water to shift EDV even farther right',
      'Marked arterial vasoconstriction drives systolic LV peak pressure to 190 mmHg',
      'ESPVR flattens downward until Ejection Fraction drops to 30%',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'EDV (Return Toward Baseline)', expected: 'down' },
      { variable: 'Stroke Volume (Return Toward Baseline)', expected: 'down' },
    ],
    compTitle: 'ANP + Baroreflex Unload Preload Toward Normal',
    compMechanism:
      'Atrial stretch releases ANP/BNP to excrete Na⁺/water and dilate capacitance veins while baroreceptors lower sympathetic tone — sliding EDV smoothly back leftward to baseline.',
    step1Rule:
      '↑ Preload shifts the loop RIGHT along EDPVR (↑EDV, ↔ESV, ↑SV); ANP and venodilation shift EDV back leftward.',
  },
];

const STEP5_CORONARY_CASES: PogilCaseConfig[] = [
  {
    id: 'coronary_tachycardia',
    label: 'Severe Tachycardia (75 → 138 bpm)',
    clinicalStem:
      'Inspect the Baseline 7-Phase Wiggers Diagram and the Coronary Perfusion graph below it (at HR 75 bpm). Notice how Left Coronary Artery (LAD/LCx, red) flow is crushed near zero during systole and peaks during diastole. Now accelerate HR to 138 bpm.',
    explorePrompt: 'Think about which part of the cardiac cycle (systole vs. diastasis/diastole) shrinks most as heart rate doubles.',
    effectQuestion: 'What is the PRIMARY threat of severe tachycardia (138 bpm) to LV subendocardial oxygen supply vs. demand?',
    effectChoices: [
      'Diastolic duration (diastasis) compresses disproportionately (slashing LCA perfusion time) just as higher HR doubles myocardial O₂ demand',
      'Systolic ejection duration expands to 90% of the cycle while myocardial O₂ demand falls',
      'Aortic valve closure reverses LAD pressure gradient so RCA perfusion turns negative',
      'Myocardial O₂ extraction jumps from 20% at rest to 70% to buffer the faster rate',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Diastolic Time Fraction', expected: 'down' },
      { variable: 'Myocardial O₂ Demand', expected: 'up' },
      { variable: 'Subendocardial Flow Reserve', expected: 'down' },
    ],
    effectTitle: 'Diastolic Window Compression Exposed',
    effectMechanism:
      'As R-R interval shortens at 138 bpm, systolic duration stays relatively fixed while diastasis vanishes — squeezing the diastolic LCA perfusion window right when O₂ demand surges!',
    compPrompt:
      'Unlike skeletal muscle (25% O₂ extraction at rest), the LV myocardium ALREADY extracts ~75% of coronary O₂ at baseline! How MUST a healthy heart compensate to boost O₂ delivery?',
    compQuestion: 'Since O₂ extraction cannot rise appreciably, which primary compensatory mechanism increases coronary blood flow?',
    compChoices: [
      'Local metabolic coronary arteriolar vasodilation via Adenosine, NO & CO₂ (Poiseuille r⁴ cuts resistance sharply)',
      'Increasing hemoglobin O₂ extraction from 75% to 99% without altering vessel radius',
      'α1 sympathetic vasoconstriction of epicardial LAD arteries to raise perfusion pressure',
      'Prolonging isovolumetric contraction time to pump more blood through subendocardial capillaries',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Local Adenosine / NO', expected: 'up' },
      { variable: 'Coronary Arteriolar Resistance', expected: 'down' },
    ],
    compTitle: 'Metabolic Vasodilation — And Why Fixed CAD Fails',
    compMechanism:
      'Working myocytes release Adenosine, NO, and CO₂, dilating coronary resistance arterioles (R ∝ 1/r⁴). Why does angina hit in coronary atherosclerosis? A fixed >70% stenosis ALREADY exhausts downstream metabolic dilation at rest, leaving zero vasodilatory reserve during tachycardia!',
    step1Rule:
      'LCA perfuses in diastole (CPP = DBP − LVEDP). Heart O₂ extraction is ~75% maximal at rest → ↑demand requires Adenosine/NO vasodilation.',
  },
  {
    id: 'afib_atrial_kick',
    label: 'Loss of Atrial Systole (Afib)',
    clinicalStem:
      'Inspect Phase 1 (Atrial Systole) right after the P wave on the Baseline Wiggers Diagram. Suppose a patient abruptly develops Atrial Fibrillation, eliminating coordinated atrial contraction.',
    explorePrompt:
      'Notice how ~80% of passive filling (Rapid Filling + Diastasis) finishes BEFORE Atrial Systole even starts.',
    effectQuestion:
      'Immediately upon losing organized Atrial Systole, which electrical, JVP, and LV volume changes occur?',
    effectChoices: [
      'P waves and the JVP "a" wave vanish; LV loses the final ~15–20% active preload kick (mild ↓EDV)',
      'S2 and the dicrotic notch vanish while all ~80% of passive diastolic filling stops completely',
      'QRS widens past 180 ms and the JVP "v" wave disappears',
      'Isovolumetric contraction lengthens to 500 ms with doubled Stroke Volume',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'End-Diastolic Volume (EDV)', expected: 'down' },
      { variable: 'JVP "a" Wave & P Wave', expected: 'down' },
    ],
    effectTitle: 'Atrial Kick Lost (~15–20% Preload Fraction)',
    effectMechanism:
      'Chaotic atrial depolarization abolishes coordinated atrial systole — erasing the P wave and JVP "a" wave. Normally passive early filling already supplied ~80% of LV volume, so EDV dips moderately.',
    compPrompt:
      'Compare a healthy 25-year-old vs. a 75-year-old with stiff concentric LV hypertrophy (AS or HTN) when both lose their atrial kick!',
    compQuestion:
      'Why does passive early filling preserve CO in a compliant young heart, whereas losing atrial systole triggers acute flash pulmonary edema in severe LVH/AS?',
    compChoices: [
      'Compliant hearts refill almost completely during passive early diastole; stiff hypertrophied LVs depend heavily on high-pressure late atrial kick to stretch sarcomeres (EDV↓ → ↓↓SV)',
      'Stiff ventricles have doubled passive compliance so they actually gain EDV during Afib',
      'Atrial fibrillation triggers immediate mitral valve calcification only in older patients',
      'Vagal M2 compensation restores the JVP "a" wave without SA node pacing',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Dependence on Atrial Kick (in Stiff LVH)', expected: 'up' },
      { variable: 'Passive Rapid Filling Share (Normal LV)', expected: 'up' },
    ],
    compTitle: 'Passive Reserve vs. Stiff-LV Preload Dependence',
    compMechanism:
      'In a normal compliant LV, early Rapid Passive Filling carries ~80% of preload, cushioning loss of atrial kick. In a stiff, hypertrophied LV (steep EDPVR, audible S4 at baseline), passive filling stalls — making the ~20–30% atrial kick essential for adequate EDV and cardiac output!',
    step1Rule:
      'Phase 1 Atrial Systole provides ~15–20% of EDV normally (makes a wave & S4); passive Rapid Filling supplies ~80%. Stiff LV (AS/HFpEF) decompensates acutely in Afib.',
  },
];

const STEP6_S2_CASES: PogilCaseConfig[] = [
  {
    id: 's2_normal_then_lbbb',
    label: 'Inspiration S2 → Paradoxical LBBB',
    clinicalStem:
      'Look at the S2 timing bar on Expiration above: A2 (aortic closure) and P2 (pulmonic closure) occur almost together. The patient now takes a deep inspiration.',
    explorePrompt: 'Track how negative intrathoracic pressure changes blood return to BOTH ventricles simultaneously.',
    effectQuestion: 'During deep inspiration in a NORMAL heart, why do A2 and P2 separate (physiologic S2 splitting)?',
    effectChoices: [
      '↑ Venous return to RV delays P2 closure AND ↑ pulmonary venous capacitance lowers LV filling for earlier A2',
      '↑ Venous return to LV delays A2 closure past P2 while RV empties immediately',
      'Negative intrathoracic pressure speeds RV contraction so P2 precedes A2 by 60 ms',
      'Both A2 and P2 delay identically by 50 ms so the gap remains zero',
    ],
    effectCorrectIndex: 0,
    effectTitle: 'Physiologic S2 Split Unlocked (Inspiration)',
    effectMechanism:
      'Drop in intrathoracic pressure sucks systemic venous blood into RA/RV (larger RV stroke volume → delayed P2) while holding blood in dilated pulmonary vasculature (less return to LA/LV → earlier A2). Result: A2 precedes P2 widest on inspiration!',
    compPrompt:
      'Now apply that exact inspiration physics to Left Bundle Branch Block (LBBB) or Severe Aortic Stenosis: LV ejection is delayed so on EXPIRATION, A2 closes AFTER P2 (P2 → A2). What happens when the patient INHALES?',
    compQuestion: 'On deep inspiration in LBBB, how does the delayed P2 interact with the already-late A2?',
    compChoices: [
      'Inspiration delays P2 toward the fixed-late A2, causing P2 and A2 to MERGE (Paradoxical / Reversed splitting)',
      'Inspiration pushes A2 even later so the gap widens dramatically on inspiration',
      'Both valves close permanently fixed at 70 ms apart regardless of breathing',
      'P2 closes before S1 while A2 disappears on inspiration',
    ],
    compCorrectIndex: 0,
    compTitle: 'Paradoxical S2 Splitting Revealed',
    compMechanism:
      'Look at the LBBB diagram now: on Expiration, late LV activation forces A2 AFTER P2 (audible split). On Inspiration, ↑ RV return delays P2 into A2 — merging both sounds into a single S2!',
    step1Rule:
      'Inspiration ALWAYS delays P2 (and makes A2 slightly earlier). Wide/Fixed = P2 delayed (RBBB/ASD); Paradoxical = A2 delayed (LBBB/AS → narrows on inspiration).',
  },
  {
    id: 's2_asd_fixed',
    label: 'Atrial Septal Defect (ASD)',
    clinicalStem:
      'Consider a patient with a large ostium secundum Atrial Septal Defect (ASD) allowing free communication between LA and RA. First inspect Baseline Expiration (currently masked below).',
    explorePrompt: 'Remember that normal LA pressure exceeds RA pressure, creating continuous left-to-right flow across an ASD.',
    effectQuestion: 'How does baseline left-to-right atrial shunting affect RV volume and P2 timing on EXPIRATION?',
    effectChoices: [
      'Chronic RV volume overload prolongs RV ejection, pushing P2 noticeably LATER than A2 even during expiration',
      'Left-to-right shunt drains RV volume, making P2 close before A2 on expiration',
      'It selectively delays LV ejection so A2 trails P2',
      'It completely abolishes S1 and S2 intensity without changing timing',
    ],
    effectCorrectIndex: 0,
    effectTitle: 'Wide Baseline Split on Expiration',
    effectMechanism:
      'Extra shunted blood from LA keeps RV preload persistently elevated, prolonging RV systole so P2 closes ~70 ms after A2 even at end-expiration.',
    compPrompt:
      'Now ask what happens when this ASD patient INHALES: systemic venous return to RA rises, which temporarily lowers the LA → RA shunt flow!',
    compQuestion: 'Why does the S2 gap stay FIXED (wide and unchanging) during BOTH inspiration and expiration in an ASD?',
    compChoices: [
      'Inspiration ↑ systemic RA return but proportionately ↓ L→R shunt across the ASD, keeping total RV volume & P2 delay constant',
      'The tricuspid valve freezes open during inspiration so P2 occurs at a fixed clock time',
      'Inspiration reverses the shunt exclusively into the aorta without reaching the lungs',
      'LBBB always accompanies every ASD to merge S2 on inspiration',
    ],
    compCorrectIndex: 0,
    compTitle: 'Fixed S2 Splitting (Equalized Atrial Volumes)',
    compMechanism:
      'Because the atria communicate openly, ↑ systemic venous return during inspiration simply offsets the L→R atrial shunt. Total RA→RV inflow (and LV outflow) stays balanced across breathing — locking A2–P2 spacing fixed!',
    step1Rule:
      'ASD = Wide & FIXED S2 split across both inspiration and expiration due to balanced bi-atrial volume transmission.',
  },
  {
    id: 'jvp_waves_cannon_v',
    label: 'JVP Waves (a, c, v & Cannon a)',
    clinicalStem:
      'Use the JVP buttons above the Wiggers Diagram to locate the normal baseline a-wave (Atrial Kick), c-wave (Tricuspid upward bulge during IVC), and v-wave (passive venous filling against closed AV valves). Now suppose complete 3rd-degree AV Heart Block occurs.',
    explorePrompt:
      'Ask yourself what happens mechanically if the right atrium contracts independently at the EXACT moment the RV is contracting in systole!',
    effectQuestion:
      'In AV dissociation (complete heart block or VT), why do intermittent giant "Cannon a-waves" spike on the neck JVP?',
    effectChoices: [
      'The atrium intermittently contracts directly against a CLOSED Tricuspid Valve closed by simultaneous ventricular systole',
      'Rapid ventricular passive filling empties the atrium backward through an open pulmonary valve',
      'Loss of atrial depolarization abolishes all systolic pressures in the right atrium',
      'Inspired air forces pulmonary veins to eject blood backward across the aorta',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Right Atrial Systolic Peak (Cannon a)', expected: 'up' },
      { variable: 'RA-to-RV Forward Emptying (on blocked beat)', expected: 'down' },
    ],
    effectTitle: 'Cannon a-Waves: Atrial Contraction vs. Closed AV Valve',
    effectMechanism:
      'When P waves dissociate from QRS complexes, the atrium occasionally fires during ventricular systole while high RV pressure slams the tricuspid valve shut — spiking blood backward up the internal jugular vein (cannon a-wave).',
    compPrompt:
      'Now contrast that with severe Tricuspid Regurgitation (or MR on LA trace): instead of just bulging the closed valve (normal small c-wave), the valve leaflets FAIL to coapt during systole!',
    compQuestion:
      'How does a leaking Tricuspid Valve reshape the systolic JVP x-descent and v-wave?',
    compChoices: [
      'Systolic regurgitation obliterates the normal x-descent, fusing c and v into a giant regurgitant c-v systolic wave',
      'Severe regurgitation deepens the x-descent to negative 20 mmHg and erases the v wave',
      'Right ventricular pressure cannot transmit into the right atrium even when the valve is wide open',
      'Inspiration shrinks the regurgitant JVP wave completely to baseline',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Systolic JVP / v-Wave Amplitude', expected: 'up' },
      { variable: 'Normal Systolic x-Descent Depth', expected: 'down' },
    ],
    compTitle: 'Giant c-v Wave vs. Cannon a-Wave Distinction',
    compMechanism:
      'Normally, atrial relaxation + downward valve pull produces the x-descent between the c and v waves. In Tricuspid Regurgitation, systolic RV pressure shoots backward into the RA — erasing the x-descent into a tall fused c-v wave (especially louder on inspiration)!',
    step1Rule:
      'JVP map: a = atrial kick (absent in Afib; cannon a in AV dissociation); c = AV valve bulge during IVC; x = atrial relaxation; v = passive atrial filling (giant c-v in TR); y = passive ventricular emptying (rapid in constrictive pericarditis).',
  },
];

const STEP7_LAPLACE_MANEUVER_CASES: PogilCaseConfig[] = [
  {
    id: 'laplace_htn',
    label: 'Pressure Overload (Law of Laplace)',
    clinicalStem:
      'Baseline Normal LV Geometry: P = 120 mmHg, chamber radius r = 2.5 cm, wall thickness h = 1.0 cm → Wall Stress σ = (P·r)/(2h) = 150. Now suppose chronic untreated hypertension spikes LV systolic pressure to P = 180 mmHg.',
    explorePrompt: 'First calculate the acute spike in myocardial wall stress σ BEFORE structural remodeling occurs.',
    effectQuestion: 'Immediately when LV systolic pressure rises from 120 → 180 mmHg (with radius and thickness still unchanged), what happens to Wall Stress σ and myocardial O₂ demand?',
    effectChoices: [
      'Wall stress σ surges 50% (150 → 225), acutely stressing sarcomeres and raising myocardial O₂ consumption',
      'Wall stress σ automatically drops by half because higher pressure compresses the wall thicker',
      'Wall stress stays at 150 unless chamber radius doubles simultaneously',
      'LV chamber dilates immediately to r = 4.0 cm on beat 1 to cut wall stress',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Wall Stress σ = (P·r)/(2h)', expected: 'up' },
      { variable: 'Myocardial O₂ Demand', expected: 'up' },
    ],
    effectTitle: 'Acute Wall Stress Surge (σ = 225)',
    effectMechanism:
      'At P = 180 mmHg with baseline h = 1.0 cm, Laplace wall stress jumps to (180 × 2.5)/(2 × 1.0) = 225 — forcing severe mechanical tension and metabolic demand.',
    compPrompt:
      'How does the left ventricle structurally remodel over months to bring wall stress σ back down toward normal (129.4) despite persistent P = 180 mmHg?',
    compQuestion: 'Which sarcomere remodeling pattern normalizes σ = (P·r)/(2h) under chronic pressure overload (HTN or Aortic Stenosis)?',
    compChoices: [
      'Adding sarcomeres IN PARALLEL thickens wall h (Concentric Hypertrophy), normalizing σ at the cost of stiffer diastolic compliance (S4)',
      'Adding sarcomeres IN SERIES dilates chamber radius r (Eccentric), raising wall stress even further',
      'Thinning wall h to 0.5 cm lowers systolic tension',
      'Replacing cardiomyocytes with adipocytes doubles chamber compliance',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'LV Wall Thickness h', expected: 'up' },
      { variable: 'Wall Stress σ (after remodeling)', expected: 'down' },
    ],
    compTitle: 'Concentric LVH (Parallel Sarcomeres) Revealed',
    compMechanism:
      'Parallel sarcomere deposition thickens h (1.0 → 1.6 cm), dropping wall stress back to ~129.4! Tradeoff: thick, stiff muscle reduces compliance (steep EDPVR, ↑LVEDP, audible S4, subendocardial ischemia risk). (Contrast Volume Overload MR/AR: series sarcomeres ↑r = Eccentric dilation).',
    step1Rule:
      'Pressure overload → parallel sarcomeres (↑h, Concentric LVH, normalizes σ); Volume overload → series sarcomeres (↑r, Eccentric dilation).',
  },
  {
    id: 'valsalva_baroreflex',
    label: 'Valsalva Strain (Baroreceptors & HCM)',
    clinicalStem:
      'Starting from Standing / Baseline Rest (LV EDV 120 mL, HR 75 bpm), a patient forcefully exhales against a closed glottis (Valsalva Phase II strain).',
    explorePrompt: 'Think first about how high intrathoracic pressure affects the thin-walled venae cavae returning blood to the heart.',
    effectQuestion: 'What is the immediate PRIMARY hemodynamic effect of high intrathoracic pressure during Valsalva Phase II?',
    effectChoices: [
      'Compresses venae cavae → sharp ↓ Venous Return (↓EDV, narrow PV loop, ↓SV & ↓MAP)',
      'Squeezes legs to surge venous return rightward above 150 mL EDV',
      'Raises systemic TPR directly by 50% without touching preload',
      'Stops LV diastole selectively on the right ventricle only',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Venous Return & LV EDV', expected: 'down' },
      { variable: 'Stroke Volume (normal heart)', expected: 'down' },
    ],
    effectTitle: 'Acute Preload Drop Shrinks LV Cavity',
    effectMechanism:
      'High intrathoracic pressure collapses thoracic venous inflow, shifting EDV sharply left (0.72× preload) and shrinking Stroke Volume.',
    compPrompt:
      'Dropping Stroke Volume and pulse pressure unloads carotid sinus (CN IX) & aortic arch (CN X) baroreceptors! Predict BOTH the autonomic reflex AND what happens to an HCM murmur.',
    compQuestion: 'How do baroreceptors compensate, and why does a Valsalva maneuver selectively LOUDEN Hypertrophic Cardiomyopathy (HCM) systolic murmurs?',
    compChoices: [
      '↓CN IX/X firing triggers ↑sympathetic HR (96 bpm) + ↑inotropy; a smaller, vigorously contracting LV pulls septum closer to the mitral leaflet (↑HCM obstruction)',
      '↑CN IX/X firing causes vagal bradycardia (52 bpm) and widens the LV outflow tract (↓HCM murmur)',
      'ANP release expands EDV back to 140 mL, louder aortic stenosis murmurs',
      'Lower preload reduces regurgitant flow across the LVOT, silencing HCM murmurs',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Heart Rate (Baroreflex)', expected: 'up' },
      { variable: 'HCM Outflow Murmur', expected: 'up' },
    ],
    compTitle: 'Baroreflex Tachycardia + Worsened HCM Obstruction',
    compMechanism:
      'Less carotid stretch lowers CN IX firing → NTS cuts vagal output and boosts sympathetic HR (75 → 96 bpm) + contractility. Smaller LV cavity + stronger squeeze narrows the LVOT, making ONLY HCM (and earlier MVP click) LOUDER while AS/MR/VSD get softer!',
    step1Rule:
      '↓Preload (Valsalva / Standing) ↓ almost all murmurs EXCEPT HCM (↑) and MVP (earlier click); Squatting (↑Preload + ↑Afterload) does the opposite!',
  },
];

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

  const markStepDone = (idx: number) => {
    setCompleted((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  // Step 1 POGIL & Sandbox State (AP & E-C Coupling)
  const [step1CaseId, setStep1CaseId] = useState<string>(STEP1_AP_CASES[0].id);
  const [step1Stage, setStep1Stage] = useState<PogilStage>('baseline');
  const [step1SandboxOpen, setStep1SandboxOpen] = useState(false);
  const [apPerturbation, setApPerturbation] = useState<ApPerturbationId>('normal');

  // Step 2 POGIL & Sandbox State (Volumes, CO & Starling)
  const [step2CaseId, setStep2CaseId] = useState<string>(STEP2_STARLING_CASES[0].id);
  const [step2Stage, setStep2Stage] = useState<PogilStage>('baseline');
  const [step2SandboxOpen, setStep2SandboxOpen] = useState(false);
  const [starlingParams, setStarlingParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));

  // Step 3 State (Guyton 3-Stage POGIL)
  const [guytonScenario, setGuytonScenario] = useState<GuytonScenarioId>('hemorrhage');

  // Step 4 POGIL State (PV Loop Blueprint)
  const [step4CaseId, setStep4CaseId] = useState<string>(STEP4_PV_CASES[0].id);
  const [step4Stage, setStep4Stage] = useState<PogilStage>('baseline');
  const [pvParams, setPvParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));
  const [capDemoMode, setCapDemoMode] = useState<'normal' | 'c_inotropy' | 'a_afterload' | 'p_preload'>('c_inotropy');

  // Step 5 POGIL State (7 Phases & Coronary Perfusion)
  const [step5CaseId, setStep5CaseId] = useState<string>(STEP5_CORONARY_CASES[0].id);
  const [step5Stage, setStep5Stage] = useState<PogilStage>('baseline');
  const [coronaryParams, setCoronaryParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));

  // Step 6 POGIL State (Crossovers, S2 & JVP)
  const [step6CaseId, setStep6CaseId] = useState<string>(STEP6_S2_CASES[0].id);
  const [step6Stage, setStep6Stage] = useState<PogilStage>('baseline');
  const [step6SandboxOpen, setStep6SandboxOpen] = useState(false);
  const [s2SplitId, setS2SplitId] = useState<S2SplitId>('normal');

  // Step 7 POGIL & Sandbox State (Laplace & Bedside Maneuvers)
  const [step7CaseId, setStep7CaseId] = useState<string>(STEP7_LAPLACE_MANEUVER_CASES[0].id);
  const [step7Stage, setStep7Stage] = useState<PogilStage>('baseline');
  const [step7SandboxOpen, setStep7SandboxOpen] = useState(false);
  const [laplaceP, setLaplaceP] = useState(120);
  const [laplaceR, setLaplaceR] = useState(2.5);
  const [laplaceH, setLaplaceH] = useState(1.0);
  const [maneuverId, setManeuverId] = useState<BedsideManeuverId>('baseline');
  const [step7CustomParams, setStep7CustomParams] = useState<HemodynamicParams | null>(null);

  // Shared phase playback cursor
  const [phaseU, setPhaseU] = useState(0.14);
  const [playing, setPlaying] = useState(false);

  // Step 8 Readiness Quiz
  const [quizSessionSeed] = useState<number>(() => (Date.now() ^ 0x424242) & 0x7fffffff);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPick, setQuizPick] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizTotal, setQuizTotal] = useState(0);

  const normalBaseline = useMemo(() => simulateCardiacCycle(getParamsForCondition('normal')), []);
  const starlingSim = useMemo(() => simulateCardiacCycle(starlingParams), [starlingParams]);
  const pvSim = useMemo(() => simulateCardiacCycle(pvParams), [pvParams]);
  const coronarySim = useMemo(() => simulateCardiacCycle(coronaryParams), [coronaryParams]);

  const maneuverMeta = BEDSIDE_MANEUVERS[maneuverId];
  const maneuverSim = useMemo(
    () =>
      simulateCardiacCycle(
        step7CustomParams ?? {
          conditionId: 'normal',
          hrBpm: maneuverMeta.hrBpm,
          preloadFactor: maneuverMeta.preloadFactor,
          afterloadFactor: maneuverMeta.afterloadFactor,
          contractilityFactor: maneuverMeta.contractilityFactor,
        }
      ),
    [maneuverMeta, step7CustomParams]
  );

  const baselineCoronaryFlow = useMemo(() => computeCoronaryFlowCurve(normalBaseline), [normalBaseline]);
  const activeCoronaryFlow = useMemo(() => computeCoronaryFlowCurve(coronarySim), [coronarySim]);
  const capDemoSim = useMemo(() => {
    if (capDemoMode === 'c_inotropy') return simulateCardiacCycle(getParamsForCondition('high_contractility'));
    if (capDemoMode === 'a_afterload') return simulateCardiacCycle(getParamsForCondition('high_afterload'));
    if (capDemoMode === 'p_preload') return simulateCardiacCycle(getParamsForCondition('high_preload'));
    return normalBaseline;
  }, [capDemoMode, normalBaseline]);
  const laplaceOut = useMemo(() => computeLaplaceWallStress(laplaceP, laplaceR, laplaceH), [laplaceP, laplaceR, laplaceH]);

  const shuffledOrientQuiz = useMemo(
    () => ORIENT_QUIZ.map((q, idx) => shuffleItemChoices(q, quizSessionSeed + 1000 + idx * 97)),
    [quizSessionSeed]
  );

  const activeSim =
    step === 1
      ? starlingSim
      : step === 3
        ? pvSim
        : step === 4
          ? coronarySim
          : step === 6
            ? maneuverSim
            : normalBaseline;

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

  const goStep = (next: number) => {
    setPlaying(false);
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Sync POGIL state changes directly into each step's live physiology models
  const handleStep1StageChange = (caseId: string, stage: PogilStage) => {
    setStep1CaseId(caseId);
    setStep1Stage(stage);
    setStep1SandboxOpen(false);
    if (stage === 'baseline') {
      setApPerturbation('normal');
    } else if (caseId === 'ap_verapamil') {
      setApPerturbation('ccb_verapamil');
    } else if (caseId === 'ap_sympathetic') {
      setApPerturbation('sympathetic');
    } else {
      setApPerturbation('digoxin');
    }
  };

  const handleStep2StageChange = (caseId: string, stage: PogilStage) => {
    setStep2CaseId(caseId);
    setStep2Stage(stage);
    setStep2SandboxOpen(false);
    const norm = getParamsForCondition('normal');
    if (stage === 'baseline') {
      setStarlingParams(norm);
    } else if (caseId === 'starling_blood_loss') {
      setStarlingParams(
        stage === 'effect'
          ? { ...norm, preloadFactor: 0.74 }
          : { ...norm, preloadFactor: 0.86, contractilityFactor: 1.32, hrBpm: 108 }
      );
    } else if (caseId === 'starling_afterload') {
      setStarlingParams(
        stage === 'effect'
          ? { ...norm, afterloadFactor: 1.38 }
          : { ...norm, preloadFactor: 1.18, afterloadFactor: 1.35, contractilityFactor: 1.12 }
      );
    } else {
      setStarlingParams(
        stage === 'effect'
          ? { ...norm, afterloadFactor: 0.72 }
          : { ...norm, afterloadFactor: 0.78, contractilityFactor: 1.25, hrBpm: 105 }
      );
    }
  };

  const handleStep4StageChange = (caseId: string, stage: PogilStage) => {
    setStep4CaseId(caseId);
    setStep4Stage(stage);
    const norm = getParamsForCondition('normal');
    if (stage === 'baseline') {
      setPvParams(norm);
    } else if (caseId === 'pv_afterload_loop') {
      setPvParams(
        stage === 'effect'
          ? { ...norm, afterloadFactor: 1.38 }
          : { ...norm, preloadFactor: 1.18, afterloadFactor: 1.36, contractilityFactor: 1.12 }
      );
    } else if (caseId === 'pv_contractility_loss') {
      setPvParams(
        stage === 'effect'
          ? { ...norm, contractilityFactor: 0.65 }
          : { ...norm, preloadFactor: 1.25, contractilityFactor: 0.72, hrBpm: 94 }
      );
    } else {
      setPvParams(
        stage === 'effect'
          ? { ...norm, preloadFactor: 1.28 }
          : { ...norm, preloadFactor: 1.10, contractilityFactor: 0.94 }
      );
    }
  };

  const handleStep5StageChange = (caseId: string, stage: PogilStage) => {
    setStep5CaseId(caseId);
    setStep5Stage(stage);
    const norm = getParamsForCondition('normal');
    if (stage === 'baseline') {
      setCoronaryParams(norm);
    } else if (caseId === 'coronary_tachycardia') {
      setCoronaryParams({ ...norm, hrBpm: 138, preloadFactor: 0.88, contractilityFactor: 1.18 });
    } else {
      setCoronaryParams(
        stage === 'effect'
          ? { ...norm, preloadFactor: 0.85, hrBpm: 112 }
          : { ...norm, preloadFactor: 0.92, contractilityFactor: 1.15, hrBpm: 96 }
      );
    }
  };

  const handleStep6StageChange = (caseId: string, stage: PogilStage) => {
    setStep6CaseId(caseId);
    setStep6Stage(stage);
    setStep6SandboxOpen(false);
    if (caseId === 's2_normal_then_lbbb') {
      setS2SplitId(stage === 'compensated' ? 'paradoxical' : 'normal');
    } else if (caseId === 's2_asd_fixed') {
      setS2SplitId(stage === 'baseline' ? 'normal' : 'fixed');
    } else {
      setS2SplitId('normal');
    }
  };

  const handleStep7StageChange = (caseId: string, stage: PogilStage) => {
    setStep7CaseId(caseId);
    setStep7Stage(stage);
    setStep7SandboxOpen(false);
    const norm = getParamsForCondition('normal');
    if (caseId === 'laplace_htn') {
      setManeuverId('baseline');
      if (stage === 'baseline') {
        setLaplaceP(120);
        setLaplaceR(2.5);
        setLaplaceH(1.0);
        setStep7CustomParams(null);
      } else if (stage === 'effect') {
        setLaplaceP(180);
        setLaplaceR(2.5);
        setLaplaceH(1.0);
        setStep7CustomParams({ ...norm, afterloadFactor: 1.35 });
      } else {
        setLaplaceP(180);
        setLaplaceR(2.3);
        setLaplaceH(1.6);
        setStep7CustomParams({ ...norm, afterloadFactor: 1.32, preloadFactor: 1.08 });
      }
    } else {
      setLaplaceP(120);
      setLaplaceR(2.5);
      setLaplaceH(1.0);
      if (stage === 'baseline') {
        setManeuverId('baseline');
        setStep7CustomParams(null);
      } else if (stage === 'effect') {
        setManeuverId('valsalva');
        setStep7CustomParams({ ...norm, preloadFactor: 0.72, afterloadFactor: 0.95, contractilityFactor: 1.0, hrBpm: 75 });
      } else {
        setManeuverId('valsalva');
        setStep7CustomParams(null);
      }
    }
  };

  const currentQ = shuffledOrientQuiz[quizIdx % shuffledOrientQuiz.length];

  // Dynamic Coronary Perfusion SVG helper
  const renderCoronaryChart = (showGhost: boolean) => {
    const w = 360;
    const h = 158;
    const padL = 42;
    const padR = 14;
    const padT = 22;
    const padB = 28;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const xOf = (u: number) => padL + u * pw;
    const yOf = (val: number) => padT + ph - (val / 105) * ph;
    const lcaPath = activeCoronaryFlow
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.u).toFixed(1)} ${yOf(p.lcaRel).toFixed(1)}`)
      .join(' ');
    const baseLcaPath = baselineCoronaryFlow
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.u).toFixed(1)} ${yOf(p.lcaRel).toFixed(1)}`)
      .join(' ');
    const rcaPath = activeCoronaryFlow
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.u).toFixed(1)} ${yOf(p.rcaRel).toFixed(1)}`)
      .join(' ');
    const { avoU, avcU } = coronarySim.valveEvents;

    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width={w}
        height={h}
        className="pv-loop-svg"
        role="img"
        aria-label="Left vs Right Coronary Blood Flow across Systole and Diastole"
      >
        <rect x={xOf(avoU)} y={padT} width={xOf(avcU) - xOf(avoU)} height={ph} fill="rgba(220, 38, 38, 0.08)" />
        <text x={(xOf(avoU) + xOf(avcU)) * 0.5} y={padT + 12} fontSize="8" fontWeight="700" fill="#DC2626" textAnchor="middle">
          Systole ({Math.round((avcU - avoU) * 100)}%)
        </text>
        <text x={(xOf(avcU) + xOf(1)) * 0.5} y={padT + 12} fontSize="8" fontWeight="700" fill="#0D9488" textAnchor="middle">
          Diastole ({Math.round((1 - avcU) * 100)}%)
        </text>
        <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.2" />
        {showGhost && (
          <path d={baseLcaPath} fill="none" stroke="rgba(148, 163, 184, 0.72)" strokeWidth="1.6" strokeDasharray="3 3" />
        )}
        <path d={rcaPath} fill="none" stroke="#0D9488" strokeWidth="2" strokeDasharray="4 3" />
        <path d={lcaPath} fill="none" stroke="#DC2626" strokeWidth="2.5" />
        <text
          x={padL + pw - 6}
          y={yOf(activeCoronaryFlow[activeCoronaryFlow.length - 1].lcaRel) - 5}
          fontSize="8"
          fontWeight="800"
          fill="#DC2626"
          textAnchor="end"
        >
          LCA (HR {coronarySim.metrics.hrBpm})
        </text>
        <text x={padL + 6} y={yOf(activeCoronaryFlow[0].rcaRel) - 6} fontSize="8" fontWeight="800" fill="#0D9488">
          RCA
        </text>
        <text x={padL + pw / 2} y={13} fontSize="9.2" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
          Coronary Perfusion Across Cycle (CPP = DBP − LVEDP)
        </text>
        <text x={padL + pw / 2} y={h - 6} fontSize="8.6" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle">
          Cycle Time Fraction (0.0 → 1.0) · Diastolic Window: {Math.round((1 - avcU) * (60000 / coronarySim.metrics.hrBpm))} ms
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
              Stage 1 · POGIL USMLE Step 1 Cardiac Physiology — Step {step + 1} of {STEPS.length}
            </span>
            <h2>
              {STEPS[step].short}: {STEPS[step].subtitle}
            </h2>
          </div>
          <div className="lesson-progress-meta">
            <span>
              {completed.length}/{STEPS.length} inquiry steps completed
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

      {/* LESSON 1: POGIL ACTION POTENTIALS, ION CHANNELS & E-C COUPLING */}
      {step === 0 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 1 · POGIL Inquiry (Baseline → Primary Effect → Compensation):</strong>
            <p>
              Inspect the <strong>Normal Rest</strong> Ventricular and SA Node Action Potentials below. Reason through what a
              drug or autonomic surge does first before unlocking the live curve shift and compensatory physiology.
            </p>
          </div>

          <CardiacActionPotentialLab
            perturbation={apPerturbation}
            onSelectPerturbation={setApPerturbation}
            readOnly={!step1SandboxOpen}
            hideAnnotations={step1Stage === 'baseline' && !step1SandboxOpen}
          />

          <PogilLessonFlow
            cases={STEP1_AP_CASES}
            activeCaseId={step1CaseId}
            onSelectCase={setStep1CaseId}
            onStageChange={handleStep1StageChange}
            onComplete={() => markStepDone(0)}
          />

          {completed.includes(0) && (
            <div className="module-stack">
              <div className="toolbar-actions">
                <button
                  type="button"
                  className={`btn btn-sm ${step1SandboxOpen ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setStep1SandboxOpen((v) => !v)}
                >
                  {step1SandboxOpen ? '✓ Free-Explore Sandbox Active (All 7 Agents)' : 'Unlock Free-Explore Toolbar (All 7 Agents)'}
                </button>
              </div>
              <div className="atlas-columns">
                <div className="teaching-callout neutral">
                  <strong>Excitation-Contraction Coupling Cascade (Unlocked Synthesis)</strong>
                  <p>
                    Action potential enters <strong>T-tubules</strong> → opens voltage-gated <strong>L-type Ca²⁺</strong>{' '}
                    (Phase 2) → <strong>SR Ca²⁺ release via RyR2</strong> (CICR) → <strong>Troponin C</strong> → myosin cross-bridge
                    stroke → <strong>SERCA ATPase</strong> re-sequesters Ca²⁺ (phospholamban-regulated lusitropy).
                  </p>
                </div>
                <div className="teaching-callout">
                  <strong>Sympathetic β1 vs. Parasympathetic M2 Receptors</strong>
                  <p>
                    <strong>β1 (Gs → ↑cAMP → PKA):</strong> ↑I_f (chronotropy), ↑AV velocity (dromotropy), ↑Ca²⁺ &amp; SERCA
                    (+inotropy &amp; +lusitropy). <strong>M2 (Gi → ↓cAMP + ↑I_K,ACh):</strong> hyperpolarizes SA/AV nodes (↓HR, ↑PR).
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="lesson-nav-footer">
            <span className="muted-text">Step 1 of {STEPS.length}</span>
            <button type="button" className="btn btn-primary" onClick={() => goStep(1)}>
              Next Step: Volumes, CO &amp; Starling (POGIL) →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 2: POGIL VOLUMES, CO & FRANK-STARLING LAW */}
      {step === 1 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 2 · POGIL Inquiry (Baseline → Primary Effect → Compensation):</strong>
            <p>
              Watch live <strong>EDV</strong>, <strong>ESV</strong>, <strong>SV = EDV − ESV</strong>, and{' '}
              <strong>CO = HR × SV</strong> on the Baseline curves below. Predict how changing preload or afterload first moves
              along or off the Starling curve, then reason through homeostatic compensation.
            </p>
          </div>

          <div className="formula-cards-grid">
            <div className="formula-card">
              <span className="formula-kicker">End-Diastolic Volume (EDV)</span>
              <strong>{starlingSim.metrics.edvMl} mL</strong>
              <small>Preload chamber volume at MVC</small>
            </div>
            <div className="formula-card">
              <span className="formula-kicker">End-Systolic Volume (ESV)</span>
              <strong>{starlingSim.metrics.esvMl} mL</strong>
              <small>Residual LV blood after ejection</small>
            </div>
            <div className="formula-card">
              <span className="formula-kicker">Stroke Volume · SV = EDV − ESV</span>
              <strong>
                {starlingSim.metrics.svMl} mL <small>({starlingSim.metrics.efPct}% EF)</small>
              </strong>
              <small>EF = SV ÷ EDV</small>
            </div>
            <div className="formula-card">
              <span className="formula-kicker">Cardiac Output · CO = HR × SV</span>
              <strong>{starlingSim.metrics.coLMin} L/min</strong>
              <small>
                {starlingSim.metrics.hrBpm} bpm × {starlingSim.metrics.svMl} mL/beat
              </small>
            </div>
          </div>

          <div className="foundations-charts-grid">
            <div className="teaching-callout neutral" style={{ padding: 12 }}>
              <FrankStarlingChart simulation={starlingSim} normalBaseline={normalBaseline} />
            </div>
            <div className="teaching-callout neutral" style={{ padding: 12 }}>
              <PvLoopChart simulation={starlingSim} normalBaseline={normalBaseline} showNormalGhost={step2Stage !== 'baseline' || step2SandboxOpen} size={310} />
            </div>
          </div>

          <PogilLessonFlow
            cases={STEP2_STARLING_CASES}
            activeCaseId={step2CaseId}
            onSelectCase={setStep2CaseId}
            onStageChange={handleStep2StageChange}
            onComplete={() => markStepDone(1)}
          />

          {completed.includes(1) && (
            <div className="module-stack">
              <div className="toolbar-actions">
                <button
                  type="button"
                  className={`btn btn-sm ${step2SandboxOpen ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setStep2SandboxOpen((v) => !v)}
                >
                  {step2SandboxOpen ? '✓ Sandbox Sliders Open' : 'Unlock Manual Preload / Inotropy / HR Sliders'}
                </button>
              </div>

              {step2SandboxOpen && (
                <>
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
                </>
              )}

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
            </div>
          )}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(0)}>
              ← Previous: Action Potentials &amp; E-C
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(2)}>
              Next Step: Guyton VR &amp; CO Curves (A → B → C) →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 3: 3-STAGE POGIL GUYTON VENOUS RETURN & CARDIAC FUNCTION CURVES */}
      {step === 2 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 3 · 3-Stage Guyton POGIL Lab (Baseline A → Primary Effect B → Compensation C):</strong>
            <p>
              Instead of jumping straight to the answer, reason through the Guyton diagram step by step: inspect{' '}
              <strong>Baseline Equilibrium A</strong>, predict which curve shifts first to create{' '}
              <strong>Acute Point B</strong> (plus CO / P_RA / P_msf arrows), and then predict how physiologic
              compensation drives the system to <strong>Steady State C</strong>.
            </p>
          </div>

          <GuytonCurveChart
            scenario={guytonScenario}
            onSelectScenario={setGuytonScenario}
            pogilMode
            onPogilScenarioComplete={() => markStepDone(2)}
          />

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(1)}>
              ← Previous: Volumes, CO &amp; Starling
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(3)}>
              Next Step: PV Loop Blueprint (POGIL) →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 4: POGIL PV LOOP 4-PHASE BLUEPRINT */}
      {step === 3 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 4 · POGIL PV Loop Inquiry (Corners, ESPVR &amp; EDPVR):</strong>
            <p>
              Walk the Baseline LV loop <strong>counter-clockwise</strong> (Filling → IVC/S1 → Ejection → IVR/S2) using the
              buttons below, then predict how acute ↑Afterload or ↓Contractility reshapes the loop before Beat-to-Beat Starling
              compensation kicks in.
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
              <PvLoopChart simulation={pvSim} normalBaseline={normalBaseline} showNormalGhost={step4Stage !== 'baseline'} phaseU={phaseU} size={325} />
              <div className="direction-rules-grid" style={{ marginTop: 10 }}>
                <div className="dir-rule-card">
                  <strong>Bottom-Right (MVC · S1)</strong>
                  <span>EDV = {pvSim.metrics.edvMl} mL</span>
                </div>
                <div className="dir-rule-card">
                  <strong>Top-Left (AVC · S2)</strong>
                  <span>ESV = {pvSim.metrics.esvMl} mL</span>
                </div>
                <div className="dir-rule-card">
                  <strong>Width (SV)</strong>
                  <span>{pvSim.metrics.svMl} mL (EF {pvSim.metrics.efPct}%)</span>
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
                <p>
                  {step4Stage === 'baseline'
                    ? `Valves: Mitral ${activeSample.mitralOpen ? 'Open' : 'Closed'} · Aortic ${activeSample.aorticOpen ? 'Open' : 'Closed'}. Reason through Step A below to unlock loop mechanics.`
                    : PHASE_CATALOG[activeSample.phase].keyTakeaway}
                </p>
              </div>
            </div>
          </div>

          <PogilLessonFlow
            cases={STEP4_PV_CASES}
            activeCaseId={step4CaseId}
            onSelectCase={setStep4CaseId}
            onStageChange={handleStep4StageChange}
            onComplete={() => markStepDone(3)}
          />

          {/* END-OF-LESSON FRAMING: THE C-A-P VISUAL MEMORY MAP */}
          <div className="memory-hook-card" style={{ marginTop: 8 }}>
            <div className="module-top-row">
              <div>
                <span className="badge badge-teal">End-of-Lesson Visual Framing · Instant PV Shift Recall</span>
                <h3 style={{ marginTop: 6 }}>How to Remember Every Shift Instantly: C – A – P (Left · Up · Right)</h3>
                <p className="muted-text" style={{ marginTop: 4 }}>
                  Read the three letters <strong>C – A – P</strong> across <strong>Left → Up → Right</strong> to lock in
                  how <strong>↑ Contractility</strong>, <strong>↑ Afterload</strong>, and <strong>↑ Preload</strong> move
                  any Pressure-Volume loop (decreasing any one reverses that arrow).
                </p>
              </div>
              <div className="pill-tabs compact">
                <button
                  type="button"
                  className={`pill-tab ${capDemoMode === 'c_inotropy' ? 'active' : ''}`}
                  onClick={() => setCapDemoMode('c_inotropy')}
                >
                  C · ↑ Contractility (←)
                </button>
                <button
                  type="button"
                  className={`pill-tab ${capDemoMode === 'a_afterload' ? 'active' : ''}`}
                  onClick={() => setCapDemoMode('a_afterload')}
                >
                  A · ↑ Afterload (↑)
                </button>
                <button
                  type="button"
                  className={`pill-tab ${capDemoMode === 'p_preload' ? 'active' : ''}`}
                  onClick={() => setCapDemoMode('p_preload')}
                >
                  P · ↑ Preload (→)
                </button>
                <button
                  type="button"
                  className={`pill-tab ${capDemoMode === 'normal' ? 'active' : ''}`}
                  onClick={() => setCapDemoMode('normal')}
                >
                  Baseline
                </button>
              </div>
            </div>

            <div className="foundations-charts-grid" style={{ marginTop: 10 }}>
              <div className="teaching-callout neutral" style={{ padding: 12 }}>
                <PvLoopChart
                  simulation={capDemoSim}
                  normalBaseline={normalBaseline}
                  showNormalGhost={capDemoMode !== 'normal'}
                  showCapOverlay
                  size={310}
                />
              </div>

              <div className="cap-cards-grid">
                <div
                  className={`cap-card ${capDemoMode === 'c_inotropy' ? 'is-focused' : ''}`}
                  onClick={() => setCapDemoMode('c_inotropy')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setCapDemoMode('c_inotropy');
                  }}
                >
                  <span className="cap-letter-badge is-c">C</span>
                  <div>
                    <strong>C = ↑ Contractility → Shifts LEFT (←)</strong>
                    <p>
                      Letter <strong>“C”</strong> curves toward the left: steeper ESPVR pulls the left edge farther left (
                      <strong>↓↓ESV</strong>, wider <strong>↑SV</strong>, <strong>↑EF</strong>).
                    </p>
                  </div>
                </div>

                <div
                  className={`cap-card ${capDemoMode === 'a_afterload' ? 'is-focused' : ''}`}
                  onClick={() => setCapDemoMode('a_afterload')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setCapDemoMode('a_afterload');
                  }}
                >
                  <span className="cap-letter-badge is-a">A</span>
                  <div>
                    <strong>A = ↑ Afterload → Points UP &amp; Narrows (↑)</strong>
                    <p>
                      Letter <strong>“A”</strong> forms a tall narrow peak: higher systolic roof, earlier stop along ESPVR (
                      <strong>↑LV Peak</strong>, <strong>↑ESV</strong>, narrower <strong>↓SV</strong>).
                    </p>
                  </div>
                </div>

                <div
                  className={`cap-card ${capDemoMode === 'p_preload' ? 'is-focused' : ''}`}
                  onClick={() => setCapDemoMode('p_preload')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setCapDemoMode('p_preload');
                  }}
                >
                  <span className="cap-letter-badge is-p">P</span>
                  <div>
                    <strong>P = ↑ Preload → Bulges RIGHT (→)</strong>
                    <p>
                      Letter <strong>“P”</strong> bulges out to the right: extra venous stretch moves Bottom-Right EDV farther right (
                      <strong>↑EDV</strong>, <strong>↔ESV</strong>, wider <strong>↑SV</strong>).
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(2)}>
              ← Previous: Guyton VR &amp; CO Curves
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(4)}>
              Next Step: 7 Phases &amp; Coronaries (POGIL) →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 5: POGIL 7 PHASES, WIGGERS & CORONARY PERFUSION */}
      {step === 4 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 5 · POGIL Inquiry (7 Wiggers Phases &amp; Coronary Supply/Demand):</strong>
            <p>
              Inspect the <strong>Baseline (75 bpm)</strong> Wiggers Diagram and Coronary Perfusion curves below, then reason
              through what severe tachycardia breaks first and how healthy coronary arterioles compensate.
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
              simulation={coronarySim}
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
                <strong>
                  {PHASE_CATALOG[activeSample.phase].name} ({Math.round(activeSample.lvPressure)} mmHg ·{' '}
                  {Math.round(activeSample.lvVolume)} mL)
                </strong>
                <p>
                  {step5Stage === 'baseline'
                    ? `Mitral ${activeSample.mitralOpen ? 'Open' : 'Closed'} · Aortic ${activeSample.aorticOpen ? 'Open' : 'Closed'}. Inspect the baseline curves and answer Step A below to unlock the mechanism.`
                    : PHASE_CATALOG[activeSample.phase].keyTakeaway}
                </p>
              </div>
            </div>
          </div>

          <div className="teaching-callout neutral" style={{ padding: 12 }}>
            {renderCoronaryChart(step5Stage !== 'baseline')}
          </div>

          <PogilLessonFlow
            cases={STEP5_CORONARY_CASES}
            activeCaseId={step5CaseId}
            onSelectCase={setStep5CaseId}
            onStageChange={handleStep5StageChange}
            onComplete={() => markStepDone(4)}
          />

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(3)}>
              ← Previous: PV Loop Blueprint
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(5)}>
              Next Step: Crossovers, S2 &amp; JVP (POGIL) →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 6: POGIL CROSSOVERS, S2 SPLITTING & JVP */}
      {step === 5 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 6 · POGIL Inquiry (Valve Crossovers, JVP &amp; Respiratory S2 Splitting):</strong>
            <p>
              Jump along the Baseline Wiggers &amp; JVP peaks (<strong>a, S1, c, AVO, S2, v, MVO</strong>), then reason
              through how respiration separates <strong>A2</strong> vs. <strong>P2</strong> on Inspiration and in conduction blocks.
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
                <strong>Sounds &amp; JVP at {PHASE_CATALOG[activeSample.phase].shortLabel}</strong>
                <p>
                  {step6Stage === 'baseline' && !step6SandboxOpen ? (
                    <>
                      Right now LA/JVP reads <strong>{Math.round(activeSample.laPressure)} mmHg</strong> and Mitral is{' '}
                      <strong>{activeSample.mitralOpen ? 'Open' : 'Closed'}</strong>. Reason through Step A below before unlocking wave rules!
                    </>
                  ) : (
                    <>
                      <strong>Heart Sounds:</strong> {PHASE_CATALOG[activeSample.phase].heartSounds}
                      <br />
                      <strong>JVP / LA Wave:</strong> {PHASE_CATALOG[activeSample.phase].jvpWave}
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>

          <h3 style={{ marginTop: 6 }}>S2 Splitting Across Respiration (A2 vs. P2)</h3>
          <S2SplittingDiagram
            splitId={s2SplitId}
            onSelectSplit={setS2SplitId}
            readOnly={!step6SandboxOpen}
            hideExplanation={step6Stage === 'baseline' && !step6SandboxOpen}
            showInspiration={step6Stage !== 'baseline' || step6SandboxOpen}
          />

          <PogilLessonFlow
            cases={STEP6_S2_CASES}
            activeCaseId={step6CaseId}
            onSelectCase={setStep6CaseId}
            onStageChange={handleStep6StageChange}
            onComplete={() => markStepDone(5)}
          />

          {completed.includes(5) && (
            <div className="toolbar-actions">
              <button
                type="button"
                className={`btn btn-sm ${step6SandboxOpen ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setStep6SandboxOpen((v) => !v)}
              >
                {step6SandboxOpen ? '✓ Exploring All 4 S2 Patterns' : 'Unlock All 4 S2 Splitting Patterns (Normal / Wide / Fixed / Paradoxical)'}
              </button>
            </div>
          )}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(4)}>
              ← Previous: 7 Phases &amp; Coronaries
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(6)}>
              Next Step: Laplace &amp; Maneuvers (POGIL) →
            </button>
          </div>
        </section>
      )}

      {/* LESSON 7: POGIL LAW OF LAPLACE, BARORECEPTOR REFLEX & BEDSIDE MANEUVERS */}
      {step === 6 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Lesson 7 · POGIL Inquiry (Wall Remodeling, Baroreceptors &amp; Maneuvers):</strong>
            <p>
              Inspect the Baseline Laplace Geometry (<code>σ = P·r / 2h</code>) and Baseline PV Loop below. Predict the
              immediate physical stress or preload drop first, then reason through structural hypertrophy or baroreceptor compensation.
            </p>
          </div>

          <div className="foundations-charts-grid">
            <div className="laplace-panel">
              <div className="module-top-row">
                <div>
                  <h4>Law of Laplace: σ = (P × r) ÷ (2 × h)</h4>
                  <p className="muted-text">
                    {step7Stage === 'baseline' && !step7SandboxOpen
                      ? 'Baseline LV geometry — predict wall stress & structural remodeling below'
                      : laplaceOut.remodelingType}
                  </p>
                </div>
                <div className="stat-pill">
                  <span>Wall Stress σ</span>
                  <strong>{laplaceOut.wallStress}</strong>
                </div>
              </div>
              <div className="formula-cards-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                <div className="formula-card">
                  <span className="formula-kicker">Pressure P</span>
                  <strong>{laplaceP} mmHg</strong>
                </div>
                <div className="formula-card">
                  <span className="formula-kicker">Radius r</span>
                  <strong>{laplaceR.toFixed(1)} cm</strong>
                </div>
                <div className="formula-card">
                  <span className="formula-kicker">Thickness h</span>
                  <strong>{laplaceH.toFixed(1)} cm</strong>
                </div>
              </div>
            </div>

            <div className="teaching-callout neutral" style={{ padding: 12 }}>
              <PvLoopChart
                simulation={maneuverSim}
                normalBaseline={normalBaseline}
                showNormalGhost={step7Stage !== 'baseline' || step7SandboxOpen}
                size={310}
              />
            </div>
          </div>

          <PogilLessonFlow
            cases={STEP7_LAPLACE_MANEUVER_CASES}
            activeCaseId={step7CaseId}
            onSelectCase={setStep7CaseId}
            onStageChange={handleStep7StageChange}
            onComplete={() => markStepDone(6)}
          />

          {completed.includes(6) && (
            <div className="module-stack">
              <div className="toolbar-actions">
                <button
                  type="button"
                  className={`btn btn-sm ${step7SandboxOpen ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setStep7CustomParams(null);
                    setStep7SandboxOpen((v) => !v);
                  }}
                >
                  {step7SandboxOpen ? '✓ Laplace Sliders & Maneuvers Sandbox Open' : 'Unlock Laplace Sliders & All 5 Bedside Maneuvers'}
                </button>
              </div>

              {step7SandboxOpen && (
                <div className="module-stack">
                  <div className="laplace-panel">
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

                  <h4>Bedside Hemodynamic Maneuvers (Live ODE Shift vs. Baseline)</h4>
                  <div className="pill-tabs compact">
                    {(Object.keys(BEDSIDE_MANEUVERS) as BedsideManeuverId[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        className={`pill-tab ${maneuverId === id ? 'active' : ''}`}
                        onClick={() => {
                          setStep7CustomParams(null);
                          setManeuverId(id);
                        }}
                      >
                        {BEDSIDE_MANEUVERS[id].label}
                      </button>
                    ))}
                  </div>
                  <div className="atlas-columns">
                    <div className="teaching-callout neutral">
                      <strong>{maneuverMeta.label} Mechanism</strong>
                      <p>{maneuverMeta.mechanism}</p>
                      <p style={{ marginTop: 4 }}><strong>Auscultation Rule:</strong> {maneuverMeta.murmurEffect}</p>
                    </div>
                    <div className="teaching-callout">
                      <strong>Carotid Sinus &amp; Aortic Arch Baroreceptor Reflex Loop</strong>
                      <p>
                        <strong>Carotid Sinus (CN IX):</strong> senses ↑ &amp; ↓ BP. <strong>Aortic Arch (CN X):</strong> senses ↑ BP.
                        <br />
                        <strong>↑ Stretch → ↑ CN IX/X to NTS → ↑ Vagal (↓HR) + ↓ Sympathetic (↓TPR, ↓SV)</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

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
                    markStepDone(7);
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
