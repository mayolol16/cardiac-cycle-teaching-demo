import React, { useEffect, useMemo, useState } from 'react';
import { AnimatedHeartCycleModel } from '../components/AnimatedHeartCycleModel';
import { BloodFlowMechanismsLab } from '../components/BloodFlowMechanismsLab';
import { BloodFlowRegulationLab } from '../components/BloodFlowRegulationLab';
import { CardiacActionPotentialLab } from '../components/CardiacActionPotentialLab';
import { CardiacAnatomyExplorer } from '../components/CardiacAnatomyExplorer';
import { FrankStarlingChart } from '../components/FrankStarlingChart';
import { GuytonCurveChart } from '../components/GuytonCurveChart';
import { JvpWaveformExplorer } from '../components/JvpWaveformExplorer';
import { PogilCaseConfig, PogilLessonFlow, PogilStage } from '../components/PogilLessonFlow';
import { PvLoopChart } from '../components/PvLoopChart';
import { S2SplittingDiagram } from '../components/S2SplittingDiagram';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { PHASE_CATALOG } from '../cycle/catalog';
import { JvpPatternId } from '../cycle/foundationsData';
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
  { id: 0, short: 'Heart Anatomy & Circuits', subtitle: 'Start from 0: chambers, valves & flow' },
  { id: 1, short: 'Physiology & APs (E-C)', subtitle: 'Pressure rules, Phases 0–4 & CICR' },
  { id: 2, short: 'Blood Flow Mechanisms', subtitle: 'ΔP, Poiseuille r⁴, Area & Veins' },
  { id: 3, short: 'Flow Regulation', subtitle: 'Local beds, Baroreceptors & RAAS' },
  { id: 4, short: 'PV Loops Orientation', subtitle: 'Axes, 4 corners & C-A-P map' },
  { id: 5, short: 'Wiggers Orientation', subtitle: '4 stacked tracks & 7 cycle phases' },
  { id: 6, short: 'JVP & S2 Splitting', subtitle: 'Venous a-c-x-v-y & respiratory S2' },
  { id: 7, short: 'Starling, Guyton & Maneuvers', subtitle: 'Length-tension, A→B→C & Laplace' },
  { id: 8, short: 'Step 1 Readiness Quiz', subtitle: '22 NBME-style physiology Qs' },
] as const;

const HEARTBEAT_ZERO_PRIMER = [
  {
    step: '1. Fluid Rule',
    title: 'Blood Only Moves High → Low Pressure',
    detail: 'Just like squeezing toothpaste or opening a door, chambers generate pressure and passive valves snap open or shut based purely on which side has higher pressure.',
  },
  {
    step: '2. Electrical Spark',
    title: 'SA Node Automaticity Starts Every Beat',
    detail: 'Spontaneous I_f funny current inside the Right Atrium (SA node) reaches threshold → wave spreads across atria (P wave), pauses briefly at AV node (PR), then races down His-Purkinje (QRS).',
  },
  {
    step: '3. Calcium Squeeze',
    title: 'Phase 2 Ca²⁺ Triggers RyR2 Squeeze (E-C Coupling)',
    detail: 'Depolarization enters T-tubules and opens L-type Ca²⁺ channels → triggers massive SR Ca²⁺ release (CICR) → binds Troponin C → cross-bridges pull and eject blood.',
  },
  {
    step: '4. K⁺ Reset & SERCA',
    title: 'Repolarization & Active Ca²⁺ Pumping Reset Diastole',
    detail: 'Outward K⁺ repolarizes the membrane (T wave) while SERCA ATPase pumps Ca²⁺ back into the SR so the ventricle relaxes smoothly to refill.',
  },
];

// =========================================================================
// POGIL CASE CONFIGS FOR STEPS 1–8
// =========================================================================

const STEP1_ANATOMY_CASES: PogilCaseConfig[] = [
  {
    id: 'lv_vs_rv_wall_thickness',
    label: 'Why LV Wall Is ~3× Thicker Than RV',
    clinicalStem:
      'Trace the circuit above from RV (Stop 4) through Lungs (Stop 6) and LV (Stop 10) into the Aorta (Stop 12). Both the RV and LV pump the exact same ~5 L/min every beat!',
    explorePrompt: 'Compare the Pulmonary (~25/10 mmHg) vs. Systemic (~120/80 mmHg) pressures shown on the diagram.',
    exploreQuestion: 'Using the Blood Drop diagram above (Stops 4–6 vs Stops 10–12), which quantitative contrast jumps off the diagram?',
    exploreChoices: [
      'LV generates ~120/8 mmHg through a ~12 mm wall while RV generates ~25/4 mmHg through a ~4 mm wall',
      'RV generates higher systolic pressure (~120 mmHg) than LV (~25 mmHg)',
      'Blood leaves the lungs Deoxygenated and turns Oxygenated inside the Right Atrium',
      'Right Atrium has a thicker muscular wall than the Left Ventricle',
    ],
    exploreCorrectIndex: 0,
    exploreTakeaway: 'Correct: Blood gains O₂ at Stop 6 (Lungs) and enters a Left Ventricle whose wall (~12 mm) and systolic pressure (~120 mmHg) dwarf the Right Ventricle (~4 mm, ~25 mmHg).',
    effectQuestion: 'If both ventricles pump the exact same 5 L/min Cardiac Output, why does the Left Ventricle have a muscle wall ~3× thicker than the Right Ventricle?',
    effectChoices: [
      'The systemic body circuit has ~5–6× higher vascular resistance than the lungs, so generating ~120 mmHg requires much higher muscle force (Laplace σ = Pr/2h)',
      'The Left Ventricle holds 3× more blood per beat (EDV ~360 mL) than the Right Ventricle',
      'Oxygenated blood is ~3× more viscous than deoxygenated blood',
      'Right Ventricular filling skips diastole entirely',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Flow Pumped Per Minute (RV vs LV)', expected: 'same' },
      { variable: 'Resistance Faced by LV vs RV', expected: 'up' },
      { variable: 'Normal LV Wall Thickness vs RV', expected: 'up' },
    ],
    effectTitle: 'Series Flow Equality vs. Systemic Pressure Load',
    effectMechanism:
      'Because systemic capillaries span the entire body, systemic vascular resistance far exceeds pulmonary resistance. To push the SAME ~70 mL/beat forward, LV generates ~120 mmHg (vs RV ~25 mmHg), requiring ~12 mm of myocardium.',
    compPrompt:
      'Now suppose a patient develops severe untreated systemic hypertension (MAP rises chronically) or severe Pulmonic Valve Stenosis on the right side.',
    compQuestion: 'How does the overloaded ventricle adapt structurally over months to keep pumping the same 5 L/min without tearing from high wall stress?',
    compChoices: [
      'Adds sarcomeres in parallel (Concentric Hypertrophy, ↑wall thickness h) to bring wall stress σ = P·r/(2h) back toward normal',
      'Reverses direction so pulmonary arteries empty straight into the SVC',
      'Thins the ventricular wall by half to increase compliance',
      'Deletes the mitral valve so the atria and ventricles form one chamber',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Wall Thickness h (Pressure Overload)', expected: 'up' },
      { variable: 'Chamber Stiffness (Compliance↓)', expected: 'up' },
    ],
    compTitle: 'Pressure Overload Drives Concentric Hypertrophy',
    compMechanism:
      'Chronic pressure overload thickens whichever ventricle faces the bottleneck (LV in HTN/AS → concentric LVH; RV in pulmonary HTN/COPD → cor pulmonale / RVH) by depositing sarcomeres in parallel.',
    step1Rule:
      'Both circuits carry the EXACT same CO (~5 L/min) in series, but Systemic resistance is high (~120/80) while Pulmonary is low (~25/10).',
  },
  {
    id: 'valve_stenosis_vs_regurg',
    label: 'Stenosis (Won’t Open) vs Regurgitation (Won’t Seal)',
    clinicalStem:
      'Inspect the 4 passive one-way valves (T, P, M, A) along the anatomical diagram. Every valve disease falls into two mechanical problems: Stenosis (tight nozzle) or Regurgitation (leaky back door).',
    explorePrompt: 'Ask what happens to upstream chambers vs. ventricular volume when a door won’t open vs. won’t close.',
    effectQuestion: 'Immediately when an AV or Semilunar valve develops STENOSIS (fails to open fully), what primary hemodynamic strain hits the upstream chamber?',
    effectChoices: [
      'Pressure backs up upstream (pressure overload across tight nozzle), forcing stronger squeezing while downstream delivery drops',
      'Blood flows effortlessly backward into the upstream chamber during relaxation',
      'Upstream pressure drops to zero while downstream chamber stretches wildly',
      'All four valves open simultaneously during diastole',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Upstream Pressure Gradient Across Tight Valve', expected: 'up' },
      { variable: 'Downstream Passive Forward Flow', expected: 'down' },
    ],
    effectTitle: 'Stenosis = Tight Nozzle Pressure Overload',
    effectMechanism:
      'Whether Mitral Stenosis (↑LA pressure → lung backup) or Aortic Stenosis (↑LV systolic pressure), narrowing the exit creates high upstream pressure overload.',
    compPrompt:
      'Now contrast that with REGURGITATION (e.g., Aortic or Mitral Valve fails to seal shut when pressures cross).',
    compQuestion: 'How does chronic blood leakage back into a ventricle reshape its chamber geometry over time?',
    compChoices: [
      'Volume overload stretches sarcomeres IN SERIES → dilated larger chamber (Eccentric Remodeling, ↑EDV)',
      'Chamber shrinks smaller and smaller with thick concentric walls only',
      'Venous return halts completely so EDV drops to 40 mL',
      'Heart rate drops to 30 bpm to compensate',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Ventricular Volume Load (EDV)', expected: 'up' },
      { variable: 'Chamber Radius r (Eccentric Dilation)', expected: 'up' },
    ],
    compTitle: 'Regurgitation = Volume Overload & Eccentric Dilation',
    compMechanism:
      'Because regurgitant blood pours back in on top of normal venous return every beat, the chamber adds sarcomeres in series to dilate outward (higher EDV, S3 gallop).',
    step1Rule:
      'Stenosis ("can’t open") = Pressure overload (↑gradient / concentric hypertrophy); Regurgitation ("can’t close") = Volume overload (↑EDV / eccentric dilation).',
  },
];

const STEP2_AP_CASES: PogilCaseConfig[] = [
  {
    id: 'ap_verapamil',
    label: 'L-Type Ca²⁺ Block (Verapamil)',
    clinicalStem:
      'Inspect the Baseline Resting Ventricular AP (blue), Mechanical CICR Tension (amber), and SA Node Pacemaker AP (teal). Suppose IV Verapamil (a non-dihydropyridine L-type Ca²⁺ channel blocker) is infused.',
    explorePrompt: 'Compare which ionic current drives Phase 0 in ventricular myocytes (I_Na) vs. SA/AV nodal cells (I_CaL).',
    exploreQuestion: 'Inspecting both resting Action Potential graphs above, how does the pacemaker SA Node differ from the Ventricular Myocyte?',
    exploreChoices: [
      'SA Node lacks a flat resting Phase 4 (spontaneous I_f drift up to −40 mV threshold) and uses slow L-type Ca²⁺ for Phase 0',
      'SA Node starts at −90 mV and fires via fast voltage-gated Na⁺ channels',
      'Ventricular myocyte Phase 2 contraction tension begins BEFORE Phase 0 depolarization starts',
      'Ventricular ERP lasts only 20 ms, allowing sustained tetany',
    ],
    exploreCorrectIndex: 0,
    exploreTakeaway: 'Exactly: SA nodal cells have unstable Phase 4 I_f drift + L-type Ca²⁺ Phase 0, whereas Ventricular myocytes rely on fast I_Na Phase 0 and Phase 2 Ca²⁺ plateau (long ERP prevents tetany).',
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

const STEP3_FLOW_CASES: PogilCaseConfig[] = [
  {
    id: 'poiseuille_fick_vasodilation',
    label: 'Arteriolar Dilation (Poiseuille r⁴ & Fick)',
    clinicalStem:
      'Test the Radius slider above from 1.0× toward 2.0× (or click ½ Radius → 16× R). Suppose systemic arterioles dilate so average luminal radius doubles (2r) while viscosity and length stay constant.',
    explorePrompt:
      'Look at Resistance R and Flow Q in the live Poiseuille cards above before answering.',
    exploreQuestion:
      'Try setting Radius r = 0.5× (keep ΔP = 90 and Viscosity = 1.0×). What does the live Resistance readout show?',
    exploreChoices: [
      'Resistance R jumps 16-fold (16.0×) and Flow Q plunges to 0.0625× — and Capillaries show the slowest velocity (0.05 cm/s) on the Vascular Tree',
      'Resistance R only doubles (2.0×) and Flow Q drops linearly to 0.50×',
      'Resistance drops to 0.06× while Capillaries have the fastest velocity in the body',
      'Veins hold less than 5% of total circulating blood volume',
    ],
    exploreCorrectIndex: 0,
    exploreTakeaway: 'Nice observation: Halving radius multiplies Resistance by 16× (1/0.5⁴) and cuts flow 16-fold! Meanwhile Capillaries spread blood across 4,500 cm², slowing velocity for gas exchange.',
    effectQuestion:
      'Why does Poiseuille’s 4th-power radius law make arteriolar smooth muscle the master control valve of blood pressure and organ flow?',
    effectChoices: [
      'Resistance varies with 1/r⁴ (doubling radius drops R to 1/16 and increases flow 16× at fixed ΔP), so small radius shifts tune TPR and MAP dramatically',
      'Resistance varies linearly with 1/r, so doubling radius only halves vascular resistance',
      'Wider arterioles increase blood viscosity sixteenfold, raising aortic pressure before CO changes',
      'Arterioles hold ~70% of total blood volume via venous compliance',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Total Peripheral Resistance (when r ↑)', expected: 'down' },
      { variable: 'Mean Arterial Pressure (before reflex)', expected: 'down' },
    ],
    effectTitle: 'Poiseuille r⁴ Hydraulic Lever',
    effectMechanism:
      'Because R = 8ηL / (πr⁴), halving an arteriole radius increases resistance 16-fold (and cuts flow 16× at fixed ΔP)! That is why arterioles produce the steepest pressure drop on the vascular tree profile.',
    compPrompt:
      'Suppose widespread arteriolar vasodilation drops MAP abruptly. How do the cardiovascular system and peripheral tissues compensate, and how does the Fick Principle measure CO?',
    compQuestion:
      'Which baroreceptor reflex + Fick relationship stabilizes oxygen delivery after widespread arteriolar vasodilation?',
    compChoices: [
      'Baroreceptors boost sympathetic ↑HR & ↑contractility (lifting CO = HR × SV); by Fick, CO = VO₂ ÷ (CaO₂ − CvO₂)',
      'Vagal M2 output slows HR to 45 bpm while mixed venous O₂ drops to match arterial O₂ exactly',
      'Hypotension triggers ANP release to drop blood volume further',
      'Capillaries speed up blood velocity above aortic levels so O₂ diffusion drops to zero',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Sympathetic HR & Contractility', expected: 'up' },
      { variable: 'Compensatory Cardiac Output (CO)', expected: 'up' },
    ],
    compTitle: 'Sympathetic High-Output Rescue + Capillary Diffusion Time',
    compMechanism:
      'Carotid unloading boosts β1 CO to restore MAP = CO × TPR. Meanwhile notice Tab 2 ("Area vs Velocity"): enormous capillary total cross-sectional area (4,500 cm²) slows velocity (v = Q/A) to ~0.05 cm/s so red cells have time for O₂ exchange!',
    step1Rule:
      'Poiseuille: R ∝ η/r⁴. Capillary Velocity (v = Q/A) is slowest because Total Area is huge. Veins hold ~68% blood volume.',
  },
  {
    id: 'polycythemia_viscosity',
    label: 'High Viscosity (Polycythemia vs Anemia)',
    clinicalStem:
      'Click "Polycythemia (↑η)" in the vessel simulator above (hematocrit climbs markedly, raising blood viscosity η to 1.8× normal).',
    explorePrompt: 'Compare linear Viscosity (η¹) vs. Radius (r⁴) in the Poiseuille equation.',
    effectQuestion: 'Immediately when blood viscosity η rises to 1.8× at unchanged vessel radius, what happens to Vascular Resistance and LV Afterload?',
    effectChoices: [
      'Resistance increases linearly (1.8×), lowering organ flow Q and raising LV afterload / blood pressure',
      'Resistance drops by 1/16 because viscous blood glides smoother',
      'Blood velocity in the aorta rises 16-fold immediately',
      'Venous capacitance triples so P_msf drops to 2 mmHg',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Vascular Resistance R (↑η)', expected: 'up' },
      { variable: 'Baseline Blood Flow Q (at fixed r, ΔP)', expected: 'down' },
    ],
    effectTitle: 'Viscosity Scales Resistance Directly (R ∝ η)',
    effectMechanism:
      'Unlike radius (4th power), viscosity η enters the numerator linearly: doubling hematocrit/viscosity doubles resistance and strains the LV! (Conversely, severe anemia lowers viscosity η, decreasing TPR and causing a high-output flow murmur!).',
    compPrompt:
      'Over time, how do peripheral tissue beds and myocardium compensate for chronic sluggish hyperviscous blood flow?',
    compQuestion: 'Which compensatory vascular adjustment tries to offset sluggish flow in polycythemia?',
    compChoices: [
      'Metabolic accumulation triggers local arteriolar dilation (↑r) to overcome ↑η, while chronic elevated TPR/volume promotes concentric/mixed hypertension strain',
      'All systemic arterioles constrict to 0.5× radius to speed velocity',
      'Hypoxia stimulates immediate pulmonary vasodilation exclusively',
      'ANP completely shuts down kidney sodium reabsorption until hematocrit doubles again',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Local Compensatory Arteriolar Radius', expected: 'up' },
      { variable: 'Myocardial Workload / Afterload', expected: 'up' },
    ],
    compTitle: 'Metabolic Dilation Offset & Viscosity Clinical Spectrum',
    compMechanism:
      'High O₂ demand / metabolites dilate arterioles slightly (since r⁴ easily offsets η), yet total circulating resistance and pressure burden remain elevated — contrasting directly with low-viscosity high-output anemia!',
    step1Rule:
      '↑Viscosity (Polycythemia Vera, multiple myeloma) → ↑TPR & ↑BP; ↓Viscosity (Severe Anemia) → ↓TPR & High-Output State.',
  },
];

const STEP4_REGULATION_CASES: PogilCaseConfig[] = [
  {
    id: 'baroreceptor_orthostasis',
    label: 'Acute BP Drop (Baroreceptor Reflex)',
    clinicalStem:
      'Inspect Tab 2 (Baroreceptor Reflex Arc) starting at Basal Rest (MAP ~93 mmHg). A patient stands up rapidly, pooling ~500 mL in leg veins and dropping MAP to 65 mmHg.',
    explorePrompt: 'Check which cranial nerve (CN IX Carotid Sinus) tracks low BP most sensitively before predicting reflex outputs.',
    exploreQuestion: 'Explore Tab 1 (6 Organs) above: which vascular bed does the EXACT OPPOSITE of Heart, Brain, and Muscle during hypoxia?',
    exploreChoices: [
      'Lungs (Pulmonary circulation) — hypoxic alveoli trigger VASOCONSTRICTION instead of vasodilation',
      'Kidneys — hypoxia triggers sudden arteriolar dilation to double urine flow',
      'Brain — hypoxia triggers intense vasoconstriction via CO₂ retention',
      'Coronaries — hypoxia clamps LAD arteries completely shut',
    ],
    exploreCorrectIndex: 0,
    exploreTakeaway: 'Model discovery confirmed: Every systemic organ tested vasodilates in hypoxia, whereas Lungs vasoconstrict locally (and test Tab 2 Baroreceptor Predictions too!).',
    effectQuestion: 'What is the immediate uncompensated mechanical effect of pooling blood in the lower extremity veins upon standing?',
    effectChoices: [
      'Decreased venous return lowers EDV → ↓Stroke Volume → ↓Cardiac Output → abrupt ↓MAP',
      'Pulmonary arteries constrict immediately, pushing MAP to 140 mmHg',
      'Parasympathetic vagal nerves surge to spike Heart Rate to 140 bpm',
      'Renin drops to zero within 2 seconds to excrete Na⁺',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Venous Return & EDV', expected: 'down' },
      { variable: 'Stroke Volume & MAP (Beat 1)', expected: 'down' },
    ],
    effectTitle: 'Orthostatic Preload & MAP Drop Revealed',
    effectMechanism:
      'Gravity pools blood in compliant leg veins, cutting venous return (↓EDV → ↓SV → ↓MAP). Lower arterial stretch immediately drops carotid sinus CN IX firing!',
    compPrompt:
      'Now watch the Brainstem NTS respond within 1–2 heartbeats (switch Tab 2 above to "Acute BP Drop" once answered to confirm!).',
    compQuestion: 'How does the Carotid Sinus Baroreceptor Reflex restore MAP within seconds?',
    compChoices: [
      '↓ CN IX firing disinhibits medullary sympathetic outflow & cuts vagal CN X → ↑HR, ↑Inotropy, ↑Arteriolar TPR & ↑α1 Venoconstriction',
      '↑ CN IX firing stimulates vagal CN X → bradycardia and systemic vasodilation',
      'ANP is released immediately from atria to drop venous pressure further',
      'Local muscle metabolites dilate leg arterioles to lower TPR',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Carotid Sinus CN IX Firing', expected: 'down' },
      { variable: 'Sympathetic HR, TPR & Venoconstriction', expected: 'up' },
    ],
    compTitle: 'Fast Negative Feedback Restores MAP = CO × TPR',
    compMechanism:
      'Because Carotid Sinus (CN IX) sees ↓ stretch, NTS raises Sympathetic (↑HR, ↑β1 contractility, ↑α1 TPR, ↑venoconstriction) and withdraws Vagus (↓CN X), stabilizing MAP within seconds!',
    step1Rule:
      'Baroreceptor reflex: ↓BP → ↓CN IX → ↑Symp / ↓Vagal → ↑HR, ↑SV, ↑TPR, ↑P_msf. Carotid massage mimics ↑BP → ↑Vagal bradycardia.',
  },
  {
    id: 'lung_hypoxic_vasoconstriction',
    label: 'Lung Exception vs. Systemic Autoregulation',
    clinicalStem:
      'Compare Heart/Brain vs. Lungs in Tab 1 above. Suppose an aspirated peanut blocks the right mainstem bronchus, starving the entire right lung of alveolar O₂.',
    explorePrompt: 'Remember how systemic organs (heart, brain, muscle) respond to ↓O₂ vs. what the lungs MUST do for V/Q matching.',
    effectQuestion: 'How do local pulmonary arterioles in that unventilated hypoxic right lung respond FIRST — directly opposite of the coronary/cerebral circulation?',
    effectChoices: [
      'Pulmonary arterioles in hypoxic alveoli VASOCONSTRICT (Hypoxic Pulmonary Vasoconstriction) to divert blood away from dead-end airspaces',
      'Pulmonary arterioles maximally VASODILATE via Adenosine to trap more deoxygenated blood in the broken lung',
      'Only the Left Ventricle stops contracting until the peanut is coughed out',
      'Pulmonary capillaries drop velocity to zero via ANP',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Right Lung Local Arteriolar Resistance', expected: 'up' },
      { variable: 'Blood Shunted Toward Healthy Left Lung', expected: 'up' },
    ],
    effectTitle: 'Hypoxic Pulmonary Vasoconstriction Explained',
    effectMechanism:
      'In Heart or Muscle, ↓O₂ means "send more blood!" (vasodilation via Adenosine/NO). In Lungs, ↓O₂ inside an alveolus means "this alveolus has no oxygen — close this side street (vasoconstriction) and reroute blood to ventilated alveoli!"',
    compPrompt:
      'Now generalize from one blocked bronchus to GLOBAL chronic alveolar hypoxia (severe COPD, obstructive sleep apnea, or living at 14,000 ft altitude).',
    compQuestion: 'What pathologic cascade results when hypoxic pulmonary vasoconstriction fires diffusely across BOTH lungs chronically?',
    compChoices: [
      'Diffuse ↑Pulmonary Vascular Resistance → Pulmonary Arterial Hypertension → RV Concentric Hypertrophy & Right Heart Failure (Cor Pulmonale)',
      'Systemic arterial pressure drops to 50/30 mmHg with Left Ventricular failure first',
      'All bronchial veins dilate infinitely, raising Left Atrial pressure to 40 mmHg',
      'Systolic arterial PaCO₂ drops to zero permanently',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Pulmonary Artery Pressure (P_PA)', expected: 'up' },
      { variable: 'RV Afterload & RV Wall Hypertrophy', expected: 'up' },
    ],
    compTitle: 'Global Lung Hypoxia → Cor Pulmonale',
    compMechanism:
      'Unlike systemic beds where local dilation lowers TPR, global alveolar hypoxia constricts the ENTIRE pulmonary vascular tree — raising RV afterload (Pulmonary HTN) and eventually failing the thin RV (Cor Pulmonale → JVD, hepatomegaly, peripheral edema)!',
    step1Rule:
      'Systemic hypoxia → VASODILATION (Adenosine, NO, ↓O₂). Alveolar hypoxia → PULMONARY VASOCONSTRICTION (protects V/Q locally; causes Cor Pulmonale globally).',
  },
  {
    id: 'coronary_tachycardia',
    label: 'Coronary Perfusion & Severe Tachycardia',
    clinicalStem:
      'Inspect the Coronary Perfusion graph below Tab 3 (at HR 75 bpm): note how Left Coronary Artery (LAD/LCx, red) flow is squeezed nearly shut during Systole and peaks in Diastole. Now double HR to 138 bpm.',
    explorePrompt: 'Check which part of the cardiac cycle (systole vs diastole/diastasis) compresses most at high HR.',
    effectQuestion: 'What is the PRIMARY threat of severe tachycardia (138 bpm) to LV subendocardial O₂ supply vs. demand?',
    effectChoices: [
      'Diastolic duration (diastasis) compresses disproportionately (slashing LCA perfusion window) just as higher HR surges myocardial O₂ demand',
      'Systolic ejection duration expands to 90% of the cycle while myocardial O₂ demand falls',
      'Aortic valve closure reverses LAD gradient so RCA flow turns negative',
      'Myocardial O₂ extraction jumps from 20% at rest to 70%',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Diastolic LCA Fill Time', expected: 'down' },
      { variable: 'Myocardial O₂ Demand', expected: 'up' },
    ],
    effectTitle: 'Diastolic Window Compression Exposed',
    effectMechanism:
      'Systole stays fairly fixed per beat while diastole shrinks markedly at 138 bpm — pinching left coronary diastolic filling (CPP = DBP − LVEDP) right as demand spikes.',
    compPrompt:
      'Because LV myocardium ALREADY extracts ~75% of coronary O₂ at baseline, how MUST a healthy heart compensate?',
    compQuestion: 'Which local metabolic response increases coronary O₂ delivery (and why does >70% atherosclerosis break it)?',
    compChoices: [
      'Local Adenosine, NO & CO₂ dilate coronary resistance arterioles (Poiseuille r⁴); fixed atherosclerotic stenosis ALREADY exhausted dilation at rest',
      'Extracts O₂ from 75% up to 100% with zero change in arteriole radius',
      'Sympathetic α1 constricts epicardial coronaries to push pressure higher',
      'Switches left coronary perfusion exclusively to systole',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Local Adenosine / NO', expected: 'up' },
      { variable: 'Coronary Resistance (Healthy Heart)', expected: 'down' },
    ],
    compTitle: 'Metabolic Reserve vs. Exhausted CAD',
    compMechanism:
      'Adenosine + NO dilate healthy coronary arterioles dramatically via r⁴. In severe CAD, downstream resistance arterioles are already maximally dilated at rest — so exercise/tachycardia triggers demand ischemia (ST depression)!',
    step1Rule:
      'LCA perfuses in diastole (CPP = DBP − LVEDP). Heart O₂ extraction is ~75% at rest → ↑demand depends on Adenosine/NO vasodilation.',
  },
];

const STEP5_PV_CASES: PogilCaseConfig[] = [
  {
    id: 'pv_afterload_loop',
    label: 'Acute ↑ Afterload PV Shift',
    clinicalStem:
      'Inspect the Baseline Counter-Clockwise PV Loop bounded by ESPVR (contractility slope) and EDPVR (diastolic compliance). Now clamp/constrict systemic arterioles (1.38× afterload).',
    explorePrompt: 'Click the 4 loop legs above or Play Loop first to anchor Bottom-Right (EDV/MVC) and Top-Left (ESV/AVC).',
    exploreQuestion: 'Read the raw Baseline PV Loop corners above: what is the Left Ventricle’s Stroke Volume (loop width = EDV − ESV) and Ejection Fraction?',
    exploreChoices: [
      'EDV ~123 mL − ESV ~52 mL = Stroke Volume ~71 mL (~58% Ejection Fraction)',
      'EDV ~52 mL − ESV ~123 mL = Stroke Volume 175 mL (~90% Ejection Fraction)',
      'Loop travels clockwise so ESV exceeds EDV during ventricular filling',
      'Both vertical walls represent open mitral and aortic valves',
    ],
    exploreCorrectIndex: 0,
    exploreTakeaway: 'Clean reading: The counter-clockwise loop fills rightward to EDV (~123 mL at MVC), squeezes up, ejects leftward to ESV (~52 mL at AVC), yielding ~71 mL SV.',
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
      'Retained blood (↑ESV) + sympathetic recruitment shift the loop over subsequent beats. How does the Bottom-Right corner move?',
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
      'Compensatory preload expansion pushes Bottom-Right EDV rightward along EDPVR (plus catecholamine ↑ESPVR slope), widening SV back toward baseline at higher systolic & end-diastolic pressures.',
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

const STEP6_WIGGERS_CASES: PogilCaseConfig[] = [
  {
    id: 'afib_atrial_kick',
    label: 'Loss of Atrial Systole (Afib on Wiggers)',
    clinicalStem:
      'Locate Phase 1 (Atrial Systole) right after the green P wave on the 4-track Wiggers Diagram above. Suppose a patient abruptly develops Atrial Fibrillation, eliminating coordinated atrial kick.',
    explorePrompt:
      'Look at the LV Volume trace during Passive Filling (Phases 6–7) BEFORE Phase 1 starts: ~80% of filling is already done!',
    exploreQuestion:
      'Play or click Phases 1 → 2 → 3 on the Baseline Wiggers diagram: when does LV Volume actually begin dropping?',
    exploreChoices: [
      'Only AFTER LV Pressure exceeds Aortic DBP (~80 mmHg) to open the Aortic Valve (Phase 3 Rapid Ejection) — volume stays flat during Phase 2 IVC!',
      'Immediately during QRS inside Phase 2 Isovolumetric Contraction',
      'During Phase 1 Atrial Systole right after the P wave',
      'During Phase 5 Isovolumetric Relaxation right after S2',
    ],
    exploreCorrectIndex: 0,
    exploreTakeaway: 'Model check verified: LV Volume stays flat during both Isovolumetric Contraction and Relaxation (sealed valves!) and drops only after LV Pressure crosses Aortic DBP at AVO.',
    effectQuestion:
      'Immediately upon losing organized Atrial Systole, which electrical, LA pressure, and LV volume track changes appear on Wiggers?',
    effectChoices: [
      'P waves and the LA/JVP "a" wave vanish; LV loses the final ~15–20% active preload kick (mild ↓EDV)',
      'S2 and the dicrotic notch vanish while all ~80% of passive diastolic filling stops completely',
      'QRS widens past 180 ms and the LA "v" wave disappears',
      'Isovolumetric contraction lengthens to 500 ms with doubled Stroke Volume',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'End-Diastolic Volume (LV Volume Track)', expected: 'down' },
      { variable: 'LA/JVP "a" Wave & ECG P Wave', expected: 'down' },
    ],
    effectTitle: 'Atrial Kick Lost (~15–20% Preload Fraction)',
    effectMechanism:
      'Chaotic atrial depolarization abolishes coordinated atrial systole — erasing the P wave and LA "a" wave. In a compliant heart passive filling already supplied ~80% of LV volume, so EDV dips moderately.',
    compPrompt:
      'Compare a healthy 25-year-old vs. a 75-year-old with stiff concentric LV hypertrophy (AS or HFpEF) when both lose their atrial kick!',
    compQuestion:
      'Why does passive early filling preserve CO in a compliant young heart, whereas losing atrial systole triggers acute flash pulmonary edema in severe LVH/AS?',
    compChoices: [
      'Compliant hearts refill ~80% passively; stiff hypertrophied LVs depend heavily on high-pressure late atrial kick to stretch sarcomeres (EDV↓ → ↓↓SV)',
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
      'In a normal compliant LV, early Rapid Passive Filling supplies ~80% of preload. In a stiff, hypertrophied LV (audible S4 at baseline), passive filling stalls — making the ~20–30% atrial kick essential for CO!',
    step1Rule:
      'Phase 1 Atrial Systole supplies ~15–20% of normal EDV (creates P-to-a-wave & S4); stiff ventricles (AS/HFpEF) decompensate acutely in Afib.',
  },
  {
    id: 'wiggers_high_dbp_ivc',
    label: 'High Aortic DBP → Longer IVC Crossover',
    clinicalStem:
      'Watch the Blue (LV) and Red (Aortic) pressure crossover labeled AVO (end of Phase 2 Isovolumetric Contraction) at ~80 mmHg on the Baseline Wiggers diagram. Suppose systemic Aortic DBP spikes to ~105 mmHg.',
    explorePrompt: 'Remember that the Aortic valve cannot open until LV pressure rises ABOVE Aortic pressure!',
    effectQuestion: 'Immediately when Aortic Diastolic Pressure jumps from 80 → 105 mmHg, what happens to Phase 2 Isovolumetric Contraction (IVC) and Aortic Valve Opening (AVO)?',
    effectChoices: [
      'IVC must climb higher and longer before reaching 105 mmHg (delayed AVO), leaving less time/force to eject (higher ESV, smaller SV drop on Volume track)',
      'Aortic valve snaps open immediately at 40 mmHg, shortening IVC to near zero',
      'Mitral valve stays open throughout IVC until LV reaches 105 mmHg',
      'Dicrotic notch disappears because S2 occurs before S1',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'Isovolumetric Contraction (IVC) Duration', expected: 'up' },
      { variable: 'LV Volume Ejected (Beat-1 Drop)', expected: 'down' },
    ],
    effectTitle: 'Higher Aortic Threshold Delays AVO & Raises ESV',
    effectMechanism:
      'Because valves follow pressure crossovers strictly, raising aortic DBP forces the LV to spend extra milliseconds generating ~105 mmHg isovolumetrically — cutting ejection span and leaving higher residual ESV.',
    compPrompt:
      'Over the next several beats, that retained ESV mixes with incoming LA blood during diastole!',
    compQuestion: 'How do Starling preload expansion and sympathetic baroreceptors adapt on subsequent Wiggers cycles?',
    compChoices: [
      'Retained ESV + venous return raise EDV slightly (Starling stretch) while steeper dP/dt velocity lifts peak systolic pressure to preserve Stroke Volume',
      'Mitral valve seals shut permanently so EDV drops to 30 mL',
      'Aortic valve opens during atrial systole to assist emptying',
      'QRS disappears while T wave precedes P wave',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Subsequent LV EDV (Volume Peak)', expected: 'up' },
      { variable: 'Stroke Volume Recovery (vs Beat 1)', expected: 'up' },
    ],
    compTitle: 'Crossover Adaptation Preserves Ejection Against High DBP',
    compMechanism:
      'Higher EDV (Starling) + faster systolic pressure rise restore SV despite elevated aortic opening threshold — illustrating why chronic hypertension raises LV systolic peaks (and drives Concentric LVH).',
    step1Rule:
      'All 4 Wiggers landmarks (S1/MVC, AVO, S2/AVC, MVO) occur strictly when adjacent chamber pressure curves cross!',
  },
];

const STEP7_JVP_S2_CASES: PogilCaseConfig[] = [
  {
    id: 'jvp_waves_cannon_v',
    label: 'JVP Waves: Cannon a vs. Giant c-v',
    clinicalStem:
      'Inspect the Baseline Normal JVP Tracing (a, c, x, v, y) synced above the ECG. Suppose a patient develops Complete 3rd-Degree AV Heart Block (atria and ventricles beat independently).',
    explorePrompt:
      'Trace what happens if the Right Atrium fires at the exact moment Right Ventricular systole has slammed the Tricuspid valve shut!',
    exploreQuestion:
      'Click the a, c, x, v, y buttons above on Baseline Normal JVP: which two landmarks happen while the Tricuspid Valve is CLOSED during systole?',
    exploreChoices: [
      'The c wave (valve bulge) → x descent (atrial relaxation) → rising v wave (passive venous fill)',
      'The y descent and a wave occur while aortic valve stays open',
      'Only the a wave happens during systole after S2',
      'None — the Tricuspid valve stays wide open throughout ventricular ejection',
    ],
    exploreCorrectIndex: 0,
    exploreTakeaway: 'Observed cleanly: During systole (QRS through T), Tricuspid stays closed so RA pressure shows c (bulge), x (relaxation drop), and rising v (venous inflow waiting to open!).',
    effectQuestion:
      'In AV dissociation (Complete Heart Block or VT), why do intermittent giant "Cannon a-waves" spike on the neck JVP?',
    effectChoices: [
      'The atrium intermittently contracts directly against a CLOSED Tricuspid Valve closed by simultaneous ventricular systole',
      'Rapid passive filling empties the atrium backward through an open pulmonary valve',
      'Loss of atrial depolarization abolishes all systolic pressures in the right atrium',
      'Inspired air forces pulmonary veins to eject blood backward across the aorta',
    ],
    effectCorrectIndex: 0,
    effectArrows: [
      { variable: 'RA Systolic Peak (Cannon a-Wave)', expected: 'up' },
      { variable: 'RA-to-RV Forward Flow (on blocked beat)', expected: 'down' },
    ],
    effectTitle: 'Cannon a-Waves Revealed (Atrial Contraction vs Closed Valve)',
    effectMechanism:
      'When P waves dissociate from QRS complexes, the RA periodically squeezes into a closed Tricuspid valve — firing blood straight upward into the internal jugular vein as giant irregular cannon a-waves.',
    compPrompt:
      'Now contrast that with Severe Tricuspid Regurgitation: instead of contracting against a closed valve, the tricuspid valve FAILS to close during RV systole!',
    compQuestion:
      'How does a leaking Tricuspid Valve reshape the systolic JVP x-descent and v-wave?',
    compChoices: [
      'Systolic regurgitation obliterates the normal x-descent, fusing c and v into a giant regurgitant c-v systolic wave',
      'Severe regurgitation deepens the x-descent to −20 mmHg and erases the v wave',
      'Right ventricular pressure cannot transmit into the right atrium even when the valve leaks',
      'Inspiration shrinks the regurgitant JVP wave completely to flat baseline',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Systolic JVP / v-Wave Amplitude', expected: 'up' },
      { variable: 'Normal Systolic x-Descent Depth', expected: 'down' },
    ],
    compTitle: 'Giant Systolic c-v Wave vs. Cannon a-Wave Distinction',
    compMechanism:
      'In Tricuspid Regurgitation, RV systolic pressure blasts backward into the RA throughout systole — erasing the downward x-descent into a tall broad c-v mound (amplified on Inspiration!).',
    step1Rule:
      'JVP map: a = atrial kick (0 in Afib; cannon in 3° block); c = valve bulge; x = atrial relax (↓ in TR); v = passive fill (giant c-v in TR); y = passive drain (steep in Constriction, blunted in Tamponade).',
  },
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
      'Drop in intrathoracic pressure pulls systemic venous blood into RA/RV (larger RV stroke volume → delayed P2) while holding blood in dilated pulmonary vessels (less return to LA/LV → earlier A2).',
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
      'On Expiration, late LV depolarization forces A2 AFTER P2 (split!). On Inspiration, ↑ RV return delays P2 into A2 — merging both sounds into one single S2!',
    step1Rule:
      'Inspiration ALWAYS delays P2. Wide/Fixed = P2 delayed (RBBB/ASD); Paradoxical = A2 delayed (LBBB/AS → narrows/merges on inspiration).',
  },
  {
    id: 's2_asd_fixed',
    label: 'Atrial Septal Defect (Fixed S2)',
    clinicalStem:
      'Consider a large ostium secundum Atrial Septal Defect (ASD) allowing free communication between LA and RA.',
    explorePrompt: 'Remember that normal LA pressure exceeds RA pressure, driving continuous L→R shunting.',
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
      'Extra shunted blood from LA keeps RV preload persistently high, prolonging RV systole so P2 closes later than A2 even at end-expiration.',
    compPrompt:
      'Now ask what happens when this ASD patient INHALES: systemic venous return to RA rises, proportionately decreasing L → R shunt flow!',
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
      'Open bi-atrial communication lets ↑ systemic RA return offset L→R shunting so total RV volume stays identical across inspiration and expiration — locking the wide A2–P2 gap!',
    step1Rule:
      'ASD = Wide & FIXED S2 split across both inspiration and expiration due to balanced bi-atrial shunting.',
  },
];

const STEP8_STARLING_CASES: PogilCaseConfig[] = [
  {
    id: 'starling_blood_loss',
    label: 'Acute Preload Drop (Hemorrhage)',
    clinicalStem:
      'Inspect the Baseline Frank-Starling Curve and PV Loop (EDV ~120 mL → ESV ~50 mL → SV ~70 mL, CO ~5.25 L/min). A patient acutely loses venous return (0.74× preload).',
    explorePrompt: 'Notice whether losing preload changes the curve itself or moves along the same baseline curve first.',
    exploreQuestion: 'Read the 4 Baseline telemetry cards and Frank-Starling curve above: at Rest (EDV ~123 mL), what happens if preload increases from 100 mL to 140 mL along the blue curve?',
    exploreChoices: [
      'Stroke Volume rises smoothly along the SAME blue Starling curve (stretch → stronger squeeze) without shifting onto a new curve',
      'Stroke Volume drops toward 20 mL as sarcomeres tear apart immediately',
      'The blue curve automatically jumps upward onto the dashed teal hyperdynamic curve',
      'Ejection Fraction drops to 10% while Heart Rate doubles reflexively',
    ],
    exploreCorrectIndex: 0,
    exploreTakeaway: 'Exact curve reading: Preload changes slide ALONG a single Frank-Starling curve; positive inotropes/sympathetic drive are required to jump UP onto the dashed teal curve!',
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
      'Less venous return reduces EDV. Decreased sarcomere stretch weakens active cross-bridge force, cutting Stroke Volume and Cardiac Output directly along the normal blue curve.',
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
      'Start at Normal Rest (EDV ~120 mL, SV ~70 mL). Systemic arteriolar resistance suddenly jumps (1.38× afterload), raising aortic pressure.',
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
      'Higher aortic pressure forces more LV energy into pressure rather than shortening; ejection stops earlier along ESPVR, leaving higher residual ESV and narrowing SV.',
    compPrompt:
      'Leftover blood (↑ESV) stays behind and mixes with incoming venous return! What happens over Beats 2–5?',
    compQuestion: 'How does Frank-Starling / Anrep compensation restore Stroke Volume over subsequent beats?',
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
      'Leftover ESV combines with venous return on subsequent diastoles, expanding EDV rightward. Stronger Starling stretch restores SV at a higher operating volume and pressure!',
    step1Rule:
      'Acute ↑ Afterload raises ESV and initially cuts SV; retained volume increases subsequent EDV (Starling) to restore SV against high pressure.',
  },
];

const STEP8_LAPLACE_MANEUVER_CASES: PogilCaseConfig[] = [
  {
    id: 'laplace_htn',
    label: 'Pressure Overload (Law of Laplace)',
    clinicalStem:
      'Baseline Normal LV Geometry: P = 120 mmHg, chamber radius r = 2.5 cm, wall thickness h = 1.0 cm → Wall Stress σ = (P·r)/(2h) = 150. Now suppose chronic untreated hypertension spikes LV systolic pressure to P = 180 mmHg.',
    explorePrompt: 'First calculate the acute spike in myocardial wall stress σ BEFORE structural remodeling occurs.',
    exploreQuestion: 'At the Baseline Laplace values above (P = 120 mmHg, r = 2.5 cm, h = 1.0 cm), verify σ = (P × r) ÷ (2 × h):',
    exploreChoices: [
      'σ = (120 × 2.5) ÷ (2 × 1.0) = 150 — increasing Pressure P or Radius r raises stress, while thickening Wall h lowers stress!',
      'σ = 600 — thickening wall h makes myocardial wall stress go UP',
      'σ = 24 — radius r sits in the denominator and reduces stress',
      'Wall stress depends solely on heart rate and aortic valve area',
    ],
    exploreCorrectIndex: 0,
    exploreTakeaway: 'Verified: Because h sits in the denominator of σ = (P·r)/(2h), thickening the wall h is the heart’s main tool to shield individual sarcomeres from high systolic pressure P!',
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
      'Parallel sarcomere deposition thickens h (1.0 → 1.6 cm), dropping wall stress back to ~129.4! Tradeoff: thick, stiff muscle reduces compliance (↑LVEDP, audible S4).',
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
      '↓CN IX/X firing triggers ↑sympathetic HR (96 bpm) + ↑inotropy; a smaller LV pulls septum closer to the mitral leaflet (↑HCM obstruction)',
      '↑CN IX/X firing causes vagal bradycardia (52 bpm) and widens the LV outflow tract (↓HCM murmur)',
      'ANP release expands EDV back to 140 mL, making aortic stenosis murmurs louder',
      'Lower preload silences all heart murmurs uniformly including HCM',
    ],
    compCorrectIndex: 0,
    compArrows: [
      { variable: 'Heart Rate (Baroreflex)', expected: 'up' },
      { variable: 'HCM Outflow Murmur', expected: 'up' },
    ],
    compTitle: 'Baroreflex Tachycardia + Worsened HCM Obstruction',
    compMechanism:
      'Less carotid stretch lowers CN IX firing → NTS cuts vagal output and boosts sympathetic HR (75 → 96 bpm) + contractility. Smaller LV cavity + stronger squeeze narrows the LVOT, making ONLY HCM (and earlier MVP click) LOUDER!',
    step1Rule:
      '↓Preload (Valsalva / Standing) ↓ almost all murmurs EXCEPT HCM (↑) and MVP (earlier click); Squatting does the opposite!',
  },
];

// =========================================================================
// STEP 9: 22-QUESTION STEP 1 READINESS QUIZ (START-FROM-0 TO INTEGRATED)
// =========================================================================

const ORIENT_QUIZ: Array<{
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}> = [
  {
    prompt: 'Why is the normal Left Ventricle myocardial wall ~3× thicker than the Right Ventricle even though both ventricles pump the same ~5 L/min Cardiac Output?',
    choices: [
      'The systemic body circuit has far higher vascular resistance (~120/80 mmHg) than the low-resistance pulmonary circuit (~25/10 mmHg)',
      'The Left Ventricle pumps 3× larger Stroke Volume per beat than the Right Ventricle',
      'Pulmonary veins carry blood faster than the aorta due to 1/r⁴ narrowing',
      'Only the Left Ventricle receives coronary perfusion during systole',
    ],
    correctIndex: 0,
    explanation: 'Series circuits push identical Cardiac Output (~5 L/min) through both pumps; thick LV myocardium generates high systemic pressure against body arteriolar TPR.',
  },
  {
    prompt: 'Across which vascular segment is blood flow VELOCITY (v = Q / A) slowest to permit complete gas and nutrient exchange?',
    choices: [
      'Aorta',
      'Systemic Arterioles',
      'Systemic Capillaries (highest total cross-sectional area ~4,500 cm²)',
      'Inferior Vena Cava',
    ],
    correctIndex: 2,
    explanation: 'Because Q = v × A and total capillary cross-sectional area (~4,500 cm²) dwarfs all other segments, velocity slows to ~0.05 cm/s inside capillaries!',
  },
  {
    prompt: 'Unlike systemic beds (heart, brain, skeletal muscle) which vasodilate during hypoxia, how do pulmonary arterioles respond to local alveolar hypoxia?',
    choices: [
      'Vasodilate further via nitric oxide surge',
      'Vasoconstrict (Hypoxic Pulmonary Vasoconstriction) to shunt blood away toward well-ventilated alveoli',
      'Shut down venous return to the Left Atrium entirely',
      'Increase left ventricular wall thickness within seconds',
    ],
    correctIndex: 1,
    explanation: 'Pulmonary arterioles constrict in response to low alveolar O₂ to preserve V/Q matching locally — and cause Pulmonary HTN / Cor Pulmonale when hypoxia is global (COPD/OSA).',
  },
  {
    prompt: 'A patient with 3rd-degree AV block (atria and ventricles beating asynchronously) exhibits intermittent towering spikes on neck JVP inspection. What causes these "Cannon a-waves"?',
    choices: [
      'Right atrium contracts directly against a closed Tricuspid valve during simultaneous ventricular systole',
      'Mitral valve opens earlier than S2 in mitral stenosis',
      'Loss of atrial kick abolishes all venous waves completely',
      'Severe inspiration collapses the internal jugular vein',
    ],
    correctIndex: 0,
    explanation: 'During AV dissociation, occasional atrial contractions occur while RV systole holds the Tricuspid valve shut — blasting pressure up the internal jugular vein.',
  },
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
  const [pogilDiscoveryMode, setPogilDiscoveryMode] = useState(true);

  const markStepDone = (idx: number) => {
    setCompleted((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  // Step 1: Heart Anatomy
  const [step1CaseId, setStep1CaseId] = useState<string>(STEP1_ANATOMY_CASES[0].id);

  // Step 2: AP & E-C Coupling
  const [primerStep, setPrimerStep] = useState(0);
  const [step2CaseId, setStep2CaseId] = useState<string>(STEP2_AP_CASES[0].id);
  const [step2Stage, setStep2Stage] = useState<PogilStage>('baseline');
  const [step2SandboxOpen, setStep2SandboxOpen] = useState(false);
  const [apPerturbation, setApPerturbation] = useState<ApPerturbationId>('normal');

  // Step 3: Blood Flow Mechanisms
  const [step3CaseId, setStep3CaseId] = useState<string>(STEP3_FLOW_CASES[0].id);

  // Step 4: Regulation of Blood Flow
  const [step4CaseId, setStep4CaseId] = useState<string>(STEP4_REGULATION_CASES[0].id);
  const [step4Stage, setStep4Stage] = useState<PogilStage>('baseline');
  const [coronaryParams, setCoronaryParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));

  // Step 5: PV Loop Orientation + C-A-P
  const [step5CaseId, setStep5CaseId] = useState<string>(STEP5_PV_CASES[0].id);
  const [step5Stage, setStep5Stage] = useState<PogilStage>('baseline');
  const [pvParams, setPvParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));
  const [capDemoMode, setCapDemoMode] = useState<'normal' | 'c_inotropy' | 'a_afterload' | 'p_preload'>('c_inotropy');

  // Step 6: Wiggers Orientation
  const [step6CaseId, setStep6CaseId] = useState<string>(STEP6_WIGGERS_CASES[0].id);
  const [step6Stage, setStep6Stage] = useState<PogilStage>('baseline');
  const [wiggersParams, setWiggersParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));

  // Step 7: JVP & S2 Splitting
  const [step7CaseId, setStep7CaseId] = useState<string>(STEP7_JVP_S2_CASES[0].id);
  const [step7Stage, setStep7Stage] = useState<PogilStage>('baseline');
  const [step7SandboxOpen, setStep7SandboxOpen] = useState(false);
  const [jvpPattern, setJvpPattern] = useState<JvpPatternId>('normal');
  const [s2SplitId, setS2SplitId] = useState<S2SplitId>('normal');

  // Step 8: Starling, Guyton A->B->C, Laplace & Maneuvers (3 interactive sub-tabs)
  const [step8Tab, setStep8Tab] = useState<'starling' | 'guyton' | 'laplace'>('starling');
  const [starlingCaseId, setStarlingCaseId] = useState<string>(STEP8_STARLING_CASES[0].id);
  const [starlingStage, setStarlingStage] = useState<PogilStage>('baseline');
  const [starlingSandboxOpen, setStarlingSandboxOpen] = useState(false);
  const [starlingParams, setStarlingParams] = useState<HemodynamicParams>(() => getParamsForCondition('normal'));
  const [guytonScenario, setGuytonScenario] = useState<GuytonScenarioId>('hemorrhage');
  const [laplaceCaseId, setLaplaceCaseId] = useState<string>(STEP8_LAPLACE_MANEUVER_CASES[0].id);
  const [laplaceStage, setLaplaceStage] = useState<PogilStage>('baseline');
  const [laplaceSandboxOpen, setLaplaceSandboxOpen] = useState(false);
  const [laplaceP, setLaplaceP] = useState(120);
  const [laplaceR, setLaplaceR] = useState(2.5);
  const [laplaceH, setLaplaceH] = useState(1.0);
  const [maneuverId, setManeuverId] = useState<BedsideManeuverId>('baseline');
  const [step8CustomParams, setStep8CustomParams] = useState<HemodynamicParams | null>(null);

  // Shared phase playback cursor
  const [phaseU, setPhaseU] = useState(0.14);
  const [playing, setPlaying] = useState(false);

  // Step 9 Readiness Quiz
  const [quizSessionSeed] = useState<number>(() => (Date.now() ^ 0x424242) & 0x7fffffff);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPick, setQuizPick] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizTotal, setQuizTotal] = useState(0);

  const normalBaseline = useMemo(() => simulateCardiacCycle(getParamsForCondition('normal')), []);
  const coronarySim = useMemo(() => simulateCardiacCycle(coronaryParams), [coronaryParams]);
  const pvSim = useMemo(() => simulateCardiacCycle(pvParams), [pvParams]);
  const wiggersSim = useMemo(() => simulateCardiacCycle(wiggersParams), [wiggersParams]);
  const starlingSim = useMemo(() => simulateCardiacCycle(starlingParams), [starlingParams]);

  const maneuverMeta = BEDSIDE_MANEUVERS[maneuverId];
  const maneuverSim = useMemo(
    () =>
      simulateCardiacCycle(
        step8CustomParams ?? {
          conditionId: 'normal',
          hrBpm: maneuverMeta.hrBpm,
          preloadFactor: maneuverMeta.preloadFactor,
          afterloadFactor: maneuverMeta.afterloadFactor,
          contractilityFactor: maneuverMeta.contractilityFactor,
        }
      ),
    [maneuverMeta, step8CustomParams]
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
    step === 3
      ? coronarySim
      : step === 4
        ? pvSim
        : step === 5
          ? wiggersSim
          : step === 7 && step8Tab === 'starling'
            ? starlingSim
            : step === 7 && step8Tab === 'laplace'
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

  // Stage handlers for POGIL cases across Steps 2, 4, 5, 6, 7, 8
  const handleStep2StageChange = (caseId: string, stage: PogilStage) => {
    setStep2CaseId(caseId);
    setStep2Stage(stage);
    setStep2SandboxOpen(false);
    if (stage === 'baseline') setApPerturbation('normal');
    else if (caseId === 'ap_verapamil') setApPerturbation('ccb_verapamil');
    else if (caseId === 'ap_sympathetic') setApPerturbation('sympathetic');
    else setApPerturbation('digoxin');
  };

  const handleStep4StageChange = (caseId: string, stage: PogilStage) => {
    setStep4CaseId(caseId);
    setStep4Stage(stage);
    const norm = getParamsForCondition('normal');
    if (stage === 'baseline') {
      setCoronaryParams(norm);
    } else if (caseId === 'coronary_tachycardia') {
      setCoronaryParams({ ...norm, hrBpm: 138, preloadFactor: 0.88, contractilityFactor: 1.18 });
    } else if (caseId === 'baroreceptor_orthostasis') {
      setCoronaryParams(
        stage === 'effect'
          ? { ...norm, preloadFactor: 0.76, hrBpm: 75 }
          : { ...norm, preloadFactor: 0.88, contractilityFactor: 1.25, afterloadFactor: 1.16, hrBpm: 102 }
      );
    } else {
      setCoronaryParams(norm);
    }
  };

  const handleStep5StageChange = (caseId: string, stage: PogilStage) => {
    setStep5CaseId(caseId);
    setStep5Stage(stage);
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

  const handleStep6StageChange = (caseId: string, stage: PogilStage) => {
    setStep6CaseId(caseId);
    setStep6Stage(stage);
    const norm = getParamsForCondition('normal');
    if (stage === 'baseline') {
      setWiggersParams(norm);
    } else if (caseId === 'afib_atrial_kick') {
      setWiggersParams(
        stage === 'effect'
          ? { ...norm, preloadFactor: 0.85, hrBpm: 112 }
          : { ...norm, preloadFactor: 0.92, contractilityFactor: 1.15, hrBpm: 96 }
      );
    } else {
      setWiggersParams(
        stage === 'effect'
          ? { ...norm, afterloadFactor: 1.32 }
          : { ...norm, afterloadFactor: 1.30, preloadFactor: 1.16, contractilityFactor: 1.10 }
      );
    }
  };

  const handleStep7StageChange = (caseId: string, stage: PogilStage) => {
    setStep7CaseId(caseId);
    setStep7Stage(stage);
    setStep7SandboxOpen(false);
    if (caseId === 'jvp_waves_cannon_v') {
      setS2SplitId('normal');
      if (stage === 'baseline') setJvpPattern('normal');
      else if (stage === 'effect') setJvpPattern('cannon_a');
      else setJvpPattern('tr_cv');
    } else if (caseId === 's2_normal_then_lbbb') {
      setJvpPattern('normal');
      setS2SplitId(stage === 'compensated' ? 'paradoxical' : 'normal');
    } else {
      setJvpPattern('normal');
      setS2SplitId(stage === 'baseline' ? 'normal' : 'fixed');
    }
  };

  const handleStep8StarlingChange = (caseId: string, stage: PogilStage) => {
    setStarlingCaseId(caseId);
    setStarlingStage(stage);
    setStarlingSandboxOpen(false);
    const norm = getParamsForCondition('normal');
    if (stage === 'baseline') {
      setStarlingParams(norm);
    } else if (caseId === 'starling_blood_loss') {
      setStarlingParams(
        stage === 'effect'
          ? { ...norm, preloadFactor: 0.74 }
          : { ...norm, preloadFactor: 0.86, contractilityFactor: 1.32, hrBpm: 108 }
      );
    } else {
      setStarlingParams(
        stage === 'effect'
          ? { ...norm, afterloadFactor: 1.38 }
          : { ...norm, preloadFactor: 1.18, afterloadFactor: 1.35, contractilityFactor: 1.12 }
      );
    }
  };

  const handleStep8LaplaceChange = (caseId: string, stage: PogilStage) => {
    setLaplaceCaseId(caseId);
    setLaplaceStage(stage);
    setLaplaceSandboxOpen(false);
    const norm = getParamsForCondition('normal');
    if (caseId === 'laplace_htn') {
      setManeuverId('baseline');
      if (stage === 'baseline') {
        setLaplaceP(120);
        setLaplaceR(2.5);
        setLaplaceH(1.0);
        setStep8CustomParams(null);
      } else if (stage === 'effect') {
        setLaplaceP(180);
        setLaplaceR(2.5);
        setLaplaceH(1.0);
        setStep8CustomParams({ ...norm, afterloadFactor: 1.35 });
      } else {
        setLaplaceP(180);
        setLaplaceR(2.3);
        setLaplaceH(1.6);
        setStep8CustomParams({ ...norm, afterloadFactor: 1.32, preloadFactor: 1.08 });
      }
    } else {
      setLaplaceP(120);
      setLaplaceR(2.5);
      setLaplaceH(1.0);
      if (stage === 'baseline') {
        setManeuverId('baseline');
        setStep8CustomParams(null);
      } else if (stage === 'effect') {
        setManeuverId('valsalva');
        setStep8CustomParams({ ...norm, preloadFactor: 0.72, afterloadFactor: 0.95, contractilityFactor: 1.0, hrBpm: 75 });
      } else {
        setManeuverId('valsalva');
        setStep8CustomParams(null);
      }
    }
  };

  const currentQ = shuffledOrientQuiz[quizIdx % shuffledOrientQuiz.length];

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
              Stage 1 · From-Zero Cardiac Physiology Orientation — Step {step + 1} of {STEPS.length}
            </span>
            <h2>
              {STEPS[step].short}: {STEPS[step].subtitle}
            </h2>
          </div>
          <div className="lesson-progress-meta">
            <div className="pill-tabs compact" style={{ marginBottom: 4 }}>
              <button
                type="button"
                className={`pill-tab ${pogilDiscoveryMode ? 'active' : ''}`}
                onClick={() => setPogilDiscoveryMode(true)}
              >
                POGIL Discovery Mode
              </button>
              <button
                type="button"
                className={`pill-tab ${!pogilDiscoveryMode ? 'active' : ''}`}
                onClick={() => setPogilDiscoveryMode(false)}
              >
                Reference / Review Mode
              </button>
            </div>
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

      {/* =================================================================== */}
      {/* STEP 1: START FROM 0 — HEART ANATOMY & ONE-DROP-OF-BLOOD PATHWAY    */}
      {/* =================================================================== */}
      {step === 0 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Step 1 · Starting From Zero (Anatomy, Valves &amp; Dual Circuits):</strong>
            <p>
              Before memorizing any equation or curve, trace <strong>one drop of blood</strong> step-by-step from the body
              veins through the 4 chambers, 4 one-way valves, and lungs back out the aorta. Notice how the{' '}
              <strong>Right Heart</strong> runs at low pressure (~25/10 mmHg) while the <strong>Left Heart</strong> builds
              high pressure (~120/80 mmHg).
            </p>
          </div>

          <CardiacAnatomyExplorer pogilDiscovery={pogilDiscoveryMode && !completed.includes(0)} />

          <PogilLessonFlow
            cases={STEP1_ANATOMY_CASES}
            activeCaseId={step1CaseId}
            onSelectCase={setStep1CaseId}
            onStageChange={() => {}}
            onComplete={() => markStepDone(0)}
          />

          <div className="lesson-nav-footer">
            <span className="muted-text">Step 1 of {STEPS.length}</span>
            <button type="button" className="btn btn-primary" onClick={() => goStep(1)}>
              Next Step: Core Physiology Principles &amp; APs →
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STEP 2: PHYSIOLOGY PRINCIPLES, APs & EXCITATION-CONTRACTION         */}
      {/* =================================================================== */}
      {step === 1 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Step 2 · Core Physiology Principles (From Spark to Contraction):</strong>
            <p>
              Click through the 4 plain-English building blocks below to see how an electrical wave triggers calcium release
              and mechanical squeeze — then reason through how drugs &amp; nerves alter the resting action potentials!
            </p>
          </div>

          {(!pogilDiscoveryMode || completed.includes(1)) && (
            <div className="zero-primer-grid">
              {HEARTBEAT_ZERO_PRIMER.map((item, idx) => (
                <button
                  key={item.step}
                  type="button"
                  className={`dir-rule-card primer-btn ${primerStep === idx ? 'is-focused' : ''}`}
                  onClick={() => setPrimerStep(idx)}
                >
                  <span className="badge badge-blue" style={{ alignSelf: 'flex-start' }}>
                    {item.step}
                  </span>
                  <strong style={{ marginTop: 4 }}>{item.title}</strong>
                  <span>{item.detail}</span>
                </button>
              ))}
            </div>
          )}

          <CardiacActionPotentialLab
            perturbation={apPerturbation}
            onSelectPerturbation={setApPerturbation}
            readOnly={pogilDiscoveryMode ? !step2SandboxOpen : false}
            hideAnnotations={pogilDiscoveryMode && step2Stage === 'baseline' && !step2SandboxOpen}
          />

          <PogilLessonFlow
            cases={STEP2_AP_CASES}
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
                  {step2SandboxOpen ? '✓ Free-Explore Sandbox Active (All 7 Agents)' : 'Unlock Free-Explore Toolbar (All 7 Agents)'}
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
            <button type="button" className="btn btn-outline" onClick={() => goStep(0)}>
              ← Previous: Heart Anatomy &amp; Circuits
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(2)}>
              Next Step: Blood Flow Mechanisms (r⁴, Area, Compliance) →
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STEP 3: BLOOD FLOW MECHANISMS (POISEUILLE, OHM, VELOCITY, COMPLIANCE)*/}
      {/* =================================================================== */}
      {step === 2 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Step 3 · Blood Flow Mechanisms (What Actually Moves Blood Through Pipes):</strong>
            <p>
              Adjust <strong>Vessel Radius (r)</strong>, <strong>Driving Pressure (ΔP)</strong>, and{' '}
              <strong>Viscosity (η)</strong> to watch Poiseuille’s <code>1/r⁴</code> lever in action, then switch across the
              vascular tree profiles (Arterioles = resistance valves; Capillaries = slowest velocity; Veins = volume reservoir).
            </p>
          </div>

          <BloodFlowMechanismsLab pogilDiscovery={pogilDiscoveryMode && !completed.includes(2)} />

          <PogilLessonFlow
            cases={STEP3_FLOW_CASES}
            activeCaseId={step3CaseId}
            onSelectCase={setStep3CaseId}
            onStageChange={() => {}}
            onComplete={() => markStepDone(2)}
          />

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(1)}>
              ← Previous: Physiology &amp; APs
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(3)}>
              Next Step: Regulation of Blood Flow →
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STEP 4: REGULATION OF BLOOD FLOW (AUTOREG, BARORECEPTORS, CORONARY) */}
      {/* =================================================================== */}
      {step === 3 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Step 4 · How the Body Regulates Blood Flow (Local Beds, Reflexes &amp; Hormones):</strong>
            <p>
              Explore how individual organs tune their own resistance locally (notice the <strong>Lung hypoxia exception</strong>!),
              watch the second-by-second <strong>Baroreceptor Reflex Arc</strong>, compare <strong>RAAS vs. ANP</strong>, and
              inspect diastolic <strong>Left Coronary Artery perfusion</strong> below.
            </p>
          </div>

          <BloodFlowRegulationLab pogilDiscovery={pogilDiscoveryMode && !completed.includes(3)} />

          <div className="teaching-callout neutral" style={{ padding: 12 }}>
            {renderCoronaryChart(step4Stage !== 'baseline')}
          </div>

          <PogilLessonFlow
            cases={STEP4_REGULATION_CASES}
            activeCaseId={step4CaseId}
            onSelectCase={setStep4CaseId}
            onStageChange={handleStep4StageChange}
            onComplete={() => markStepDone(3)}
          />

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(2)}>
              ← Previous: Blood Flow Mechanisms
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(4)}>
              Next Step: Orient to PV Loops (+ C-A-P) →
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STEP 5: PV LOOPS ORIENTATION (FROM 0) + C-A-P VISUAL MEMORY MAP     */}
      {/* =================================================================== */}
      {step === 4 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Step 5 · Orienting to the Pressure-Volume (PV) Loop From 0:</strong>
            <p>
              Now connect anatomy and pressure into one loop: the PV loop simply plots <strong>LV Volume (X-axis)</strong>{' '}
              against <strong>LV Pressure (Y-axis)</strong> across every millisecond of a single beat, moving{' '}
              <strong>counter-clockwise</strong>.
            </p>
          </div>

          <div className="zero-primer-grid">
            <div className="dir-rule-card">
              <strong>1. X = Volume · Y = Pressure</strong>
              <span>Rightward = fuller chamber (EDV); Upward = stronger squeeze pressure (mmHg).</span>
            </div>
            <div className="dir-rule-card">
              <strong>2. Two Vertical Walls = Sealed Valves</strong>
              <span>Right wall = Isovolumetric Contraction (S1); Left wall = Isovolumetric Relaxation (S2).</span>
            </div>
            <div className="dir-rule-card">
              <strong>3. Width = Stroke Volume</strong>
              <span>Loop width (<code>EDV − ESV</code>) = blood pumped per beat; Loop area = Stroke Work.</span>
            </div>
            <div className="dir-rule-card">
              <strong>4. Two Ceilings/Floors</strong>
              <span>Green dashed <strong>ESPVR</strong> = contractility limit; Amber dashed <strong>EDPVR</strong> = passive stiffness.</span>
            </div>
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
              <PvLoopChart simulation={pvSim} normalBaseline={normalBaseline} showNormalGhost={step5Stage !== 'baseline'} phaseU={phaseU} size={325} />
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
                  {step5Stage === 'baseline'
                    ? `Valves: Mitral ${activeSample.mitralOpen ? 'Open' : 'Closed'} · Aortic ${activeSample.aorticOpen ? 'Open' : 'Closed'}. Reason through Step A below to unlock loop mechanics.`
                    : PHASE_CATALOG[activeSample.phase].keyTakeaway}
                </p>
              </div>
            </div>
          </div>

          <PogilLessonFlow
            cases={STEP5_PV_CASES}
            activeCaseId={step5CaseId}
            onSelectCase={setStep5CaseId}
            onStageChange={handleStep5StageChange}
            onComplete={() => markStepDone(4)}
          />

          {/* END-OF-LESSON FRAMING: THE C-A-P VISUAL MEMORY MAP */}
          {(!pogilDiscoveryMode || completed.includes(4)) ? (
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
          ) : (
            <div className="teaching-callout neutral" style={{ marginTop: 8 }}>
              <strong>End-of-Lesson C – A – P Visual Summary (Locked Until Derived):</strong>
              <p>
                Complete at least one Step 5 PV Loop POGIL inquiry above to unlock the interactive <strong>C – A – P</strong>{' '}
                memory map (or toggle <em>Reference / Review Mode</em> at top).
              </p>
            </div>
          )}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(3)}>
              ← Previous: Flow Regulation
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(5)}>
              Next Step: Orient to Wiggers Diagram →
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STEP 6: WIGGERS DIAGRAM ORIENTATION (4 TRACKS & 7 PHASES FROM 0)   */}
      {/* =================================================================== */}
      {step === 5 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Step 6 · Orienting to the Wiggers Diagram From 0 (Time-Aligned Stacks):</strong>
            <p>
              Unlike the PV Loop (which hides time), the <strong>Wiggers Diagram</strong> unrolls time left-to-right across{' '}
              <strong>4 stacked tracks</strong> so you can read electrical spark → pressure crossovers → valve clicks → chamber
              filling in one vertical glance!
            </p>
          </div>

          <div className="zero-primer-grid">
            <div className="dir-rule-card">
              <strong>Track 1 · Pressures (Ao, LV, LA)</strong>
              <span>Crossovers control every valve: LV&gt;LA closes Mitral (S1); LV&gt;Ao opens Aorta; Ao&gt;LV closes Aorta (S2).</span>
            </div>
            <div className="dir-rule-card">
              <strong>Track 2 · LV Volume (mL)</strong>
              <span>Flat plateaus = Isovolumetric phases (valves sealed!). Steep drop = ejection; steep rise = rapid filling.</span>
            </div>
            <div className="dir-rule-card">
              <strong>Track 3 · Lead II ECG</strong>
              <span>Electricity ALWAYS precedes mechanics by milliseconds: P wave → atrial kick; QRS → LV systole; T → relaxation.</span>
            </div>
            <div className="dir-rule-card">
              <strong>Track 4 · Heart Sounds (S1–S4)</strong>
              <span>Valve snaps line up straight underneath pressure crossovers (S1 at MVC, S2 at dicrotic notch AVC).</span>
            </div>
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
              simulation={wiggersSim}
              normalBaseline={normalBaseline}
              showNormalGhost={step6Stage !== 'baseline'}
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
                  {step6Stage === 'baseline'
                    ? `Mitral ${activeSample.mitralOpen ? 'Open' : 'Closed'} · Aortic ${activeSample.aorticOpen ? 'Open' : 'Closed'}. Scrub or click phases above, then reason through Step A below.`
                    : PHASE_CATALOG[activeSample.phase].keyTakeaway}
                </p>
              </div>
            </div>
          </div>

          <PogilLessonFlow
            cases={STEP6_WIGGERS_CASES}
            activeCaseId={step6CaseId}
            onSelectCase={setStep6CaseId}
            onStageChange={handleStep6StageChange}
            onComplete={() => markStepDone(5)}
          />

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(4)}>
              ← Previous: PV Loops Orientation
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(6)}>
              Next Step: Venous Pressure (JVP) &amp; S2 Splitting →
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STEP 7: VENOUS PRESSURE TRACINGS (JVP a-c-x-v-y) & S2 SPLITTING      */}
      {/* =================================================================== */}
      {step === 6 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Step 7 · Orienting to Venous Pressure Tracings (JVP a-c-x-v-y) &amp; S2 Splitting:</strong>
            <p>
              Because there is no valve between the Right Atrium and the Internal Jugular Vein, neck vein pulsations (
              <strong>JVP</strong>) mirror <strong>Right Atrial Pressure</strong> directly! Click each wave button (
              <strong>a, c, x, v, y</strong>) to trace it against the ECG, then reason through JVP &amp; respiratory S2 shifts below.
            </p>
          </div>

          <JvpWaveformExplorer
            pattern={jvpPattern}
            onSelectPattern={setJvpPattern}
            readOnly={!step7SandboxOpen}
            hidePathologyNotes={step7Stage === 'baseline' && !step7SandboxOpen}
          />

          <h3 style={{ marginTop: 6 }}>S2 Splitting Across Respiration (A2 vs. P2)</h3>
          <S2SplittingDiagram
            splitId={s2SplitId}
            onSelectSplit={setS2SplitId}
            readOnly={!step7SandboxOpen}
            hideExplanation={step7Stage === 'baseline' && !step7SandboxOpen}
            showInspiration={step7Stage !== 'baseline' || step7SandboxOpen}
          />

          <PogilLessonFlow
            cases={STEP7_JVP_S2_CASES}
            activeCaseId={step7CaseId}
            onSelectCase={setStep7CaseId}
            onStageChange={handleStep7StageChange}
            onComplete={() => markStepDone(6)}
          />

          {completed.includes(6) && (
            <div className="toolbar-actions">
              <button
                type="button"
                className={`btn btn-sm ${step7SandboxOpen ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setStep7SandboxOpen((v) => !v)}
              >
                {step7SandboxOpen
                  ? '✓ Exploring All 5 JVP Patterns & 4 S2 Splits'
                  : 'Unlock All 5 JVP Waveforms & All 4 S2 Splitting Patterns'}
              </button>
            </div>
          )}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(5)}>
              ← Previous: Wiggers Orientation
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(7)}>
              Next Step: Starling, Guyton &amp; Maneuvers →
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STEP 8: STARLING CURVE, GUYTON (A->B->C) & LAPLACE / MANEUVERS       */}
      {/* =================================================================== */}
      {step === 7 && (
        <section className="card guided-lesson-card">
          <div className="guided-prompt-box">
            <strong>Step 8 · Starling Curve, Guyton VR/CO Equilibrium &amp; Laplace Remodeling:</strong>
            <p>
              Tie the entire pump-plus-circulation system together across three interactive labs: first see how filling
              volume sets stroke strength (<strong>Frank-Starling</strong>), then solve where Venous Return meets Cardiac
              Output (<strong>Guyton A → B → C</strong>), and finish with wall stress &amp; bedside maneuvers.
            </p>
          </div>

          <div className="pill-tabs compact" role="tablist" aria-label="Step 8 cardiac coupling sub-labs">
            <button
              type="button"
              role="tab"
              aria-selected={step8Tab === 'starling'}
              className={`pill-tab ${step8Tab === 'starling' ? 'active' : ''}`}
              onClick={() => setStep8Tab('starling')}
            >
              1. Frank-Starling Curve (From 0)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={step8Tab === 'guyton'}
              className={`pill-tab ${step8Tab === 'guyton' ? 'active' : ''}`}
              onClick={() => setStep8Tab('guyton')}
            >
              2. Guyton CO &amp; VR Curves (A → B → C)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={step8Tab === 'laplace'}
              className={`pill-tab ${step8Tab === 'laplace' ? 'active' : ''}`}
              onClick={() => setStep8Tab('laplace')}
            >
              3. Law of Laplace &amp; Maneuvers
            </button>
          </div>

          {/* SUB-TAB 1: FRANK-STARLING */}
          {step8Tab === 'starling' && (
            <div className="module-stack">
              <div className="zero-primer-grid">
                <div className="dir-rule-card">
                  <strong>More Stretch = Stronger Snap</strong>
                  <span>More venous blood entering (↑EDV) stretches actin-myosin overlap for higher Ca²⁺ sensitivity &amp; stronger SV.</span>
                </div>
                <div className="dir-rule-card">
                  <strong>Move ALONG vs. SHIFT OFF Curve</strong>
                  <span>Preload moves ALONG one curve; Catecholamines / HF shift the ENTIRE curve up or down!</span>
                </div>
                <div className="dir-rule-card">
                  <strong>EDV · ESV · SV · EF</strong>
                  <span><code>SV = EDV − ESV</code> · <code>EF = SV ÷ EDV</code> · <code>CO = HR × SV</code>.</span>
                </div>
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
                  <PvLoopChart
                    simulation={starlingSim}
                    normalBaseline={normalBaseline}
                    showNormalGhost={starlingStage !== 'baseline' || starlingSandboxOpen}
                    size={310}
                  />
                </div>
              </div>

              <PogilLessonFlow
                cases={STEP8_STARLING_CASES}
                activeCaseId={starlingCaseId}
                onSelectCase={setStarlingCaseId}
                onStageChange={handleStep8StarlingChange}
                onComplete={() => markStepDone(7)}
              />

              {starlingStage === 'compensated' && (
                <div className="module-stack">
                  <div className="toolbar-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${starlingSandboxOpen ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => setStarlingSandboxOpen((v) => !v)}
                    >
                      {starlingSandboxOpen ? '✓ Sandbox Sliders Open' : 'Unlock Manual Preload / Inotropy / HR Sliders'}
                    </button>
                  </div>

                  {starlingSandboxOpen && (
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
                </div>
              )}
            </div>
          )}

          {/* SUB-TAB 2: GUYTON 3-STAGE POGIL */}
          {step8Tab === 'guyton' && (
            <div className="module-stack">
              <div className="zero-primer-grid">
                <div className="dir-rule-card">
                  <strong>Two Curves One Heartbeat</strong>
                  <span><strong>Blue (CO):</strong> What the heart pumps out at a given RA pressure (P_RA). <strong>Teal (VR):</strong> What returns to RA!</span>
                </div>
                <div className="dir-rule-card">
                  <strong>P_msf (X-Intercept)</strong>
                  <span>Pressure if the heart stopped; set by <strong>Blood Volume &amp; Venous Tone</strong> (shifts VR curve parallel Left/Right).</span>
                </div>
                <div className="dir-rule-card">
                  <strong>TPR Pivots VR Slope</strong>
                  <span>Higher TPR flattens VR slope around fixed P_msf; lower TPR (AV fistula) steepens VR clockwise!</span>
                </div>
              </div>

              <GuytonCurveChart
                scenario={guytonScenario}
                onSelectScenario={setGuytonScenario}
                pogilMode
                onPogilScenarioComplete={() => markStepDone(7)}
              />
            </div>
          )}

          {/* SUB-TAB 3: LAPLACE & BEDSIDE MANEUVERS */}
          {step8Tab === 'laplace' && (
            <div className="module-stack">
              <div className="foundations-charts-grid">
                <div className="laplace-panel">
                  <div className="module-top-row">
                    <div>
                      <h4>Law of Laplace: σ = (P × r) ÷ (2 × h)</h4>
                      <p className="muted-text">
                        {laplaceStage === 'baseline' && !laplaceSandboxOpen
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
                    showNormalGhost={laplaceStage !== 'baseline' || laplaceSandboxOpen}
                    size={310}
                  />
                </div>
              </div>

              <PogilLessonFlow
                cases={STEP8_LAPLACE_MANEUVER_CASES}
                activeCaseId={laplaceCaseId}
                onSelectCase={setLaplaceCaseId}
                onStageChange={handleStep8LaplaceChange}
                onComplete={() => markStepDone(7)}
              />

              {laplaceStage === 'compensated' && (
                <div className="module-stack">
                  <div className="toolbar-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${laplaceSandboxOpen ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => {
                        setStep8CustomParams(null);
                        setLaplaceSandboxOpen((v) => !v);
                      }}
                    >
                      {laplaceSandboxOpen ? '✓ Laplace Sliders & Maneuvers Sandbox Open' : 'Unlock Laplace Sliders & All 5 Bedside Maneuvers'}
                    </button>
                  </div>

                  {laplaceSandboxOpen && (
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
                              setStep8CustomParams(null);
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
            </div>
          )}

          <div className="lesson-nav-footer">
            <button type="button" className="btn btn-outline" onClick={() => goStep(6)}>
              ← Previous: JVP &amp; S2 Splitting
            </button>
            <button type="button" className="btn btn-primary" onClick={() => goStep(8)}>
              Final Step: Step 1 Readiness Quiz (22 Qs) →
            </button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* STEP 9: STEP 1 READINESS QUIZ (22 RANDOMIZED QUESTIONS)              */}
      {/* =================================================================== */}
      {step === 8 && (
        <section className="card guided-lesson-card orientation-quiz-card">
          <div className="module-top-row">
            <div>
              <span className="badge badge-teal">Step 9 · USMLE Step 1 Physiology Readiness Quiz</span>
              <h3>Test Your Ground-Up Cardiac Physiology Mastery</h3>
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
                    markStepDone(8);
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
            <button type="button" className="btn btn-outline" onClick={() => goStep(7)}>
              ← Previous: Starling, Guyton &amp; Maneuvers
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
