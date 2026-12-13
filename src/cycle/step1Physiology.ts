import { Prng } from './prng';
import { CycleSimulation } from './types';

export type ApPerturbationId =
  | 'normal'
  | 'sympathetic'
  | 'parasympathetic'
  | 'class_i'
  | 'class_iii'
  | 'ccb_verapamil'
  | 'digoxin';

export interface ApPerturbationMeta {
  id: ApPerturbationId;
  shortLabel: string;
  label: string;
  targetChannel: string;
  ventricularEffect: string;
  pacemakerEffect: string;
  ecgEffect: string;
  ecCouplingNote: string;
  step1Pearl: string;
}

export const AP_PERTURBATIONS: Record<ApPerturbationId, ApPerturbationMeta> = {
  normal: {
    id: 'normal',
    shortLabel: 'Normal Rest',
    label: 'Baseline Cardiac Action Potentials',
    targetChannel: 'Fast Na⁺ (Ventricular Phase 0) · L-type Ca²⁺ (SA Phase 0 & Vent. Phase 2) · I_f HCN (SA Phase 4)',
    ventricularEffect: 'Rapid Na⁺ upstroke (-90 → +25 mV), plateau Ca²⁺ balance, APD ~275 ms.',
    pacemakerEffect: 'Spontaneous I_f diastolic depolarization hits -40 mV threshold at ~75 bpm.',
    ecgEffect: 'Normal PR (~160 ms), narrow QRS (<120 ms), QTc ~410 ms.',
    ecCouplingNote:
      'Phase 2 L-type Ca²⁺ entry triggers massive SR Ca²⁺ release via RyR2 (CICR) → Troponin C binding → cross-bridge cycling; SERCA ATPase re-sequesters Ca²⁺ for diastole.',
    step1Pearl:
      'Plateau (Phase 2) balances inward L-type Ca²⁺ with outward K⁺ (I_Ks / I_Kr), preventing tetany via a long Effective Refractory Period (ERP).',
  },
  sympathetic: {
    id: 'sympathetic',
    shortLabel: 'β1 Sympathetic',
    label: 'Sympathetic / Norepinephrine (β1-Gs → ↑cAMP → PKA)',
    targetChannel: 'PKA phosphorylates HCN (I_f), L-type Ca²⁺, RyR2 & Phospholamban (accelerates SERCA)',
    ventricularEffect: '↑ Phase 2 Ca²⁺ influx & CICR tension (+42% contractility); shorter APD for faster beat cycle.',
    pacemakerEffect: 'Steeper SA Phase 4 I_f slope (+chronotropy ~125 bpm) + faster AV node conduction (+dromotropy).',
    ecgEffect: 'Shorter R-R interval, slightly shorter PR interval (↑ AV conduction).',
    ecCouplingNote:
      'PKA phosphorylates phospholamban → disinhibits SERCA → faster relaxation (+lusitropy) + bigger SR Ca²⁺ stores → stronger contraction.',
    step1Pearl:
      'High-yield triad: β1 agonists simultaneously boost Chronotropy (I_f), Inotropy (I_CaL + SR), and Lusitropy (Phospholamban-SERCA).',
  },
  parasympathetic: {
    id: 'parasympathetic',
    shortLabel: 'M2 Vagal (ACh)',
    label: 'Parasympathetic / ACh (M2-Gi → ↓cAMP + ↑I_K,ACh)',
    targetChannel: 'Inhibits Adenylyl Cyclase (↓ I_f & ↓ I_CaL) + opens K⁺_ACh channels (hyperpolarizes SA/AV)',
    ventricularEffect: 'Minimal direct ventricular change (vagus barely innervates ventricular myocardium).',
    pacemakerEffect: 'Flatter SA Phase 4 slope + more negative MDP → HR slows (~52 bpm); marked AV nodal PR delay.',
    ecgEffect: 'Sinus bradycardia, prolonged PR interval, or high-degree AV nodal block.',
    ecCouplingNote:
      'Vagal tone acts selectively on SA and AV nodes (supraventricular). Ventricular inotropy depends primarily on sympathetic innervation + Starling stretch.',
    step1Pearl:
      'Adenosine mimics this nodal hyperpolarization via Gi + I_K(Ado) K⁺ efflux — acutely halting AVNRT.',
  },
  class_i: {
    id: 'class_i',
    shortLabel: 'Class I (Na⁺ Blocker)',
    label: 'Class I Antiarrhythmic (Use-Dependent Fast Na⁺ Channel Block)',
    targetChannel: 'Inhibits Phase 0 fast voltage-gated Na⁺ channels in non-nodal myocytes & His-Purkinje',
    ventricularEffect: 'Flatter Phase 0 upstroke slope (↓ dV/dt_max) & slower conduction velocity.',
    pacemakerEffect: 'No direct effect on SA/AV nodal Phase 0 (which depend on L-type Ca²⁺, not Na⁺).',
    ecgEffect: 'Prolonged QRS complex (slowed His-Purkinje & ventricular depolarization); IC > IA > IB.',
    ecCouplingNote:
      'Decreased Na⁺ influx rate slows electrical propagation without directly disabling CICR at therapeutic concentrations.',
    step1Pearl:
      'Use-dependence: faster heart rates keep Na⁺ channels cycling through open/inactivated states, amplifying Class IC blockade (QRS widening on stress).',
  },
  class_iii: {
    id: 'class_iii',
    shortLabel: 'Class III (K⁺ Blocker)',
    label: 'Class III Antiarrhythmic (Delayed Rectifier I_Kr K⁺ Block)',
    targetChannel: 'Blocks Phase 3 repolarizing K⁺ efflux (e.g., Sotalol, Dofetilide, Ibutilide, Amiodarone)',
    ventricularEffect: 'Markedly prolongs Phase 3 repolarization → increased APD90 and prolonged ERP; unchanged Phase 0.',
    pacemakerEffect: 'Minimal direct SA change (except Amiodarone multi-class nodal slowing).',
    ecgEffect: 'Prolonged QT / QTc interval (risk of Early Afterdepolarizations → Torsades de Pointes).',
    ecCouplingNote:
      'Longer plateau gives L-type Ca²⁺ channels a window to reactivate, triggering Early Afterdepolarizations (EADs) in Purkinje fibers.',
    step1Pearl:
      'Prolongs AP Duration & ERP without slowing Phase 0 upstroke (normal QRS). Treated Torsades with IV MgSO4.',
  },
  ccb_verapamil: {
    id: 'ccb_verapamil',
    shortLabel: 'Class IV (Verapamil)',
    label: 'Non-Dihydropyridine CCB (Verapamil / Diltiazem)',
    targetChannel: 'Blocks L-type voltage-gated Ca²⁺ channels (cardiac SA/AV nodes + Phase 2 plateau)',
    ventricularEffect: 'Flatter/lower Phase 2 plateau → reduced Ca²⁺ influx → negative inotropy (−35% tension).',
    pacemakerEffect: 'Slower SA/AV Phase 0 Ca²⁺ upstroke & raised threshold → prolonged AV nodal ERP (~56 bpm).',
    ecgEffect: 'Prolonged PR interval (AV nodal slowing); unchanged QRS.',
    ecCouplingNote:
      'Less trigger Ca²⁺ enters via DHPR (L-type) channels during Phase 2 → attenuated CICR from SR → weaker contraction.',
    step1Pearl:
      'Unlike dihydropyridines (amlodipine/nifedipine = vascular selective), Verapamil & Diltiazem depress nodal conduction AND contractility (avoid in HFrEF!).',
  },
  digoxin: {
    id: 'digoxin',
    shortLabel: 'Digoxin',
    label: 'Cardiac Glycoside (Na⁺/K⁺-ATPase Block + Vagal Tone)',
    targetChannel: 'Blocks myocyte Na⁺/K⁺-ATPase (indirect ↑Ca²⁺ via NCX) + stimulates central vagal nucleus',
    ventricularEffect: '↑ Intracellular [Na⁺] impairs forward Na⁺/Ca²⁺ exchanger → ↑ SR Ca²⁺ stores → strong +inotropy (+34%).',
    pacemakerEffect: 'Central vagal stimulation slows SA rate & AV conduction (↓ HR ~60 bpm, prolonged PR).',
    ecgEffect: 'Scooped downsloping ST depression ("hockey stick"), T flattening, PR prolongation, ↓ QTc.',
    ecCouplingNote:
      'Classic Step 1 coupling bridge: Na⁺/K⁺ pump block reduces the inward Na⁺ gradient needed for NCX to extrude Ca²⁺, overloading SR stores via SERCA.',
    step1Pearl:
      'Hypokalemia worsens Digoxin toxicity because K⁺ and Digoxin compete for the same extracellular binding site on Na⁺/K⁺-ATPase!',
  },
};

export interface VentricularApResult {
  points: Array<{ tMs: number; mv: number; tension: number }>;
  baselinePoints: Array<{ tMs: number; mv: number; tension: number }>;
  apd90Ms: number;
  erpMs: number;
  upstrokeSlope: string;
  peakTensionPct: number;
}

function buildVentricularCurve(id: ApPerturbationId): {
  points: Array<{ tMs: number; mv: number; tension: number }>;
  apd90Ms: number;
  erpMs: number;
  upstrokeSlope: string;
  peakTensionPct: number;
} {
  const upstrokeMs = id === 'class_i' ? 14 : 4;
  const plateauEndMs =
    id === 'class_iii' ? 275 : id === 'sympathetic' ? 185 : id === 'digoxin' ? 200 : id === 'ccb_verapamil' ? 180 : 215;
  const repolSpanMs = id === 'class_iii' ? 95 : id === 'sympathetic' ? 50 : 62;
  const apd90Ms = plateauEndMs + Math.round(repolSpanMs * 0.85);
  const erpMs = Math.round(plateauEndMs + repolSpanMs * 0.55);
  const peakMv = id === 'class_i' ? 14 : id === 'ccb_verapamil' ? 22 : 27;
  const plateauMv =
    id === 'sympathetic' ? 14 : id === 'digoxin' ? 12 : id === 'ccb_verapamil' ? -4 : id === 'class_iii' ? 9 : 7;
  const peakTensionPct =
    id === 'sympathetic' ? 142 : id === 'digoxin' ? 134 : id === 'ccb_verapamil' ? 65 : id === 'class_i' ? 96 : 100;
  const lusitropy = id === 'sympathetic' ? 0.72 : 1.0;

  const points: Array<{ tMs: number; mv: number; tension: number }> = [];
  const tStart = 28;
  for (let i = 0; i <= 160; i++) {
    const tMs = (i / 160) * 420;
    let mv = -90;
    if (tMs >= tStart && tMs < tStart + upstrokeMs) {
      const f = (tMs - tStart) / upstrokeMs;
      mv = -90 + (peakMv + 90) * (1 - Math.pow(1 - f, 2.2));
    } else if (tMs >= tStart + upstrokeMs && tMs < tStart + upstrokeMs + 14) {
      const f = (tMs - (tStart + upstrokeMs)) / 14;
      mv = peakMv - (peakMv - plateauMv) * f;
    } else if (tMs >= tStart + upstrokeMs + 14 && tMs < tStart + plateauEndMs) {
      const f = (tMs - (tStart + upstrokeMs + 14)) / Math.max(20, plateauEndMs - upstrokeMs - 14);
      mv = plateauMv - 14 * Math.pow(f, 1.35);
    } else if (tMs >= tStart + plateauEndMs) {
      const f = Math.min(1, (tMs - (tStart + plateauEndMs)) / repolSpanMs);
      const startRepol = plateauMv - 14;
      mv = startRepol + (-90 - startRepol) * (f * f * (3 - 2 * f));
    }

    // Contraction tension lags depolarization (EC coupling) and rises with CICR
    let tension = 0;
    const tMech = tMs - (tStart + 18);
    if (tMech > 0) {
      const tPeak = (plateauEndMs * 0.72) * lusitropy;
      const u = tMech / Math.max(40, tPeak);
      tension = peakTensionPct * Math.pow(u * Math.exp(1 - u), 2.1);
    }
    points.push({ tMs: Number(tMs.toFixed(1)), mv: Number(mv.toFixed(1)), tension: Number(tension.toFixed(1)) });
  }

  return {
    points,
    apd90Ms,
    erpMs,
    upstrokeSlope: id === 'class_i' ? 'Reduced (Na⁺ Block)' : 'Rapid (I_Na)',
    peakTensionPct,
  };
}

export function simulateVentricularAp(perturbation: ApPerturbationId): VentricularApResult {
  const base = buildVentricularCurve('normal');
  const active = perturbation === 'normal' ? base : buildVentricularCurve(perturbation);
  return {
    points: active.points,
    baselinePoints: base.points,
    apd90Ms: active.apd90Ms,
    erpMs: active.erpMs,
    upstrokeSlope: active.upstrokeSlope,
    peakTensionPct: active.peakTensionPct,
  };
}

export interface PacemakerApResult {
  points: Array<{ tMs: number; mv: number }>;
  baselinePoints: Array<{ tMs: number; mv: number }>;
  hrBpm: number;
  phase4SlopeMvS: number;
  avDelayLabel: string;
}

function buildPacemakerCurve(id: ApPerturbationId): {
  points: Array<{ tMs: number; mv: number }>;
  hrBpm: number;
  phase4SlopeMvS: number;
  avDelayLabel: string;
} {
  const hrMap: Record<ApPerturbationId, number> = {
    normal: 75,
    sympathetic: 125,
    parasympathetic: 52,
    class_i: 76,
    class_iii: 72,
    ccb_verapamil: 56,
    digoxin: 60,
  };
  const hrBpm = hrMap[id];
  const cycleMs = 60000 / hrBpm;
  const mdpMv = id === 'parasympathetic' ? -67 : -60;
  const threshMv = id === 'ccb_verapamil' ? -35 : -40;
  const phase4Ms = cycleMs * 0.62;
  const phase0Ms = id === 'ccb_verapamil' || id === 'parasympathetic' ? cycleMs * 0.14 : cycleMs * 0.09;
  const phase3Ms = cycleMs - phase4Ms - phase0Ms;

  const evalSingle = (tMs: number): number => {
    const t = ((tMs % cycleMs) + cycleMs) % cycleMs;
    if (t < phase4Ms) {
      return mdpMv + (threshMv - mdpMv) * (t / phase4Ms);
    }
    if (t < phase4Ms + phase0Ms) {
      const f = (t - phase4Ms) / phase0Ms;
      return threshMv + (14 - threshMv) * Math.sin(f * Math.PI * 0.5);
    }
    const f = (t - phase4Ms - phase0Ms) / phase3Ms;
    return 14 + (mdpMv - 14) * (f * f * (3 - 2 * f));
  };

  const points: Array<{ tMs: number; mv: number }> = [];
  for (let i = 0; i <= 180; i++) {
    const tMs = (i / 180) * 1800;
    points.push({ tMs: Number(tMs.toFixed(1)), mv: Number(evalSingle(tMs).toFixed(1)) });
  }

  const phase4SlopeMvS = Number((((threshMv - mdpMv) / phase4Ms) * 1000).toFixed(1));
  const avDelayLabel =
    id === 'sympathetic'
      ? 'Accelerated AV Conduction'
      : id === 'parasympathetic' || id === 'ccb_verapamil' || id === 'digoxin'
        ? 'Marked AV Delay (↑ PR)'
        : 'Normal AV Delay (120–200 ms)';

  return { points, hrBpm, phase4SlopeMvS, avDelayLabel };
}

export function simulatePacemakerAp(perturbation: ApPerturbationId): PacemakerApResult {
  const base = buildPacemakerCurve('normal');
  const active = perturbation === 'normal' ? base : buildPacemakerCurve(perturbation);
  return {
    points: active.points,
    baselinePoints: base.points,
    hrBpm: active.hrBpm,
    phase4SlopeMvS: active.phase4SlopeMvS,
    avDelayLabel: active.avDelayLabel,
  };
}

// =========================================================================
// GUYTON VENOUS RETURN & CARDIAC FUNCTION CURVES
// =========================================================================

export type GuytonScenarioId =
  | 'normal'
  | 'volume_overload'
  | 'hemorrhage'
  | 'exercise_inotropy'
  | 'heart_failure'
  | 'high_tpr'
  | 'low_tpr_fistula';

export interface GuytonScenarioMeta {
  id: GuytonScenarioId;
  shortLabel: string;
  label: string;
  clinicalExample: string;
  pMsf: number; // Mean Systemic Filling Pressure (mmHg)
  rVr: number; // Venous return resistance (mmHg*min/L)
  coMax: number; // Cardiac curve asymptote (L/min)
  coSlope: number;
  mechanism: string;
  step1Takeaway: string;
}

export const GUYTON_SCENARIOS: Record<GuytonScenarioId, GuytonScenarioMeta> = {
  normal: {
    id: 'normal',
    shortLabel: 'Normal',
    label: 'Normal Basal Equilibrium',
    clinicalExample: 'Healthy resting adult (CO = VR = ~5.2 L/min, P_RA ~ 2.0 mmHg, P_msf ~ 7.0 mmHg)',
    pMsf: 7.0,
    rVr: 0.96,
    coMax: 7.8,
    coSlope: 0.275,
    mechanism: 'Steady state occurs strictly where Cardiac Output equals Venous Return (intersection of both curves).',
    step1Takeaway: 'CO depends on BOTH pump strength AND stressed venous pressure driving blood back to the right atrium.',
  },
  volume_overload: {
    id: 'volume_overload',
    shortLabel: '↑ Blood Vol / Tone',
    label: 'Hypervolemia / Venoconstriction (↑ P_msf)',
    clinicalExample: 'IV saline infusion, fluid retention, or α-agonist venoconstriction',
    pMsf: 10.2,
    rVr: 0.96,
    coMax: 7.8,
    coSlope: 0.275,
    mechanism: 'Venous return curve shifts parallel RIGHT (higher P_msf) with unchanged slope → climbs along the normal CO curve.',
    step1Takeaway: '↑ P_msf raises BOTH Cardiac Output (Starling!) AND Right Atrial Pressure (P_RA).',
  },
  hemorrhage: {
    id: 'hemorrhage',
    shortLabel: 'Hemorrhage (↓ Vol)',
    label: 'Acute Hemorrhage / Venodilation (↓ P_msf)',
    clinicalExample: 'Acute blood loss or nitroglycerin-induced venodilation',
    pMsf: 4.3,
    rVr: 0.96,
    coMax: 7.8,
    coSlope: 0.275,
    mechanism: 'Reduced stressed venous volume drops P_msf → VR curve shifts parallel LEFT without changing contractility.',
    step1Takeaway: '↓ P_msf drops BOTH CO and P_RA (preload). Uncompensated shock operates here before baroreceptors fire.',
  },
  exercise_inotropy: {
    id: 'exercise_inotropy',
    shortLabel: '+ Inotropy (Exercise)',
    label: 'Positive Inotropy + ↓ TPR (Sympathetic Exercise)',
    clinicalExample: 'Dobutamine / Catecholamine surge / Dynamic aerobic exercise',
    pMsf: 7.8,
    rVr: 0.62,
    coMax: 11.4,
    coSlope: 0.34,
    mechanism: 'Cardiac curve shifts UP/STEEPER (+inotropy) + muscle vasodilation steepens VR slope (↓R_VR). CO surges while P_RA stays low.',
    step1Takeaway: 'Isolated positive inotropy pulls P_RA DOWN (empties the atrium more efficiently) while raising CO.',
  },
  heart_failure: {
    id: 'heart_failure',
    shortLabel: 'Heart Failure',
    label: 'Systolic Heart Failure (HFrEF + Fluid Retention)',
    clinicalExample: 'Decompensated HFrEF (flattened CO curve + compensatory RAAS fluid retention ↑ P_msf)',
    pMsf: 9.6,
    rVr: 1.05,
    coMax: 4.2,
    coSlope: 0.22,
    mechanism: 'Flattened CO curve lowers peak pump capacity, so P_RA backs up sharply; fluid retention lifts P_msf to preserve marginal CO.',
    step1Takeaway: '↓ CO + marked ↑ P_RA (elevated JVP & peripheral edema). Digoxin / inotropes lift the CO curve up!',
  },
  high_tpr: {
    id: 'high_tpr',
    shortLabel: '↑ TPR (Vasopressor)',
    label: 'Increased Arteriolar Resistance (Phenylephrine ↑ TPR)',
    clinicalExample: 'Pure α1 agonist vasoconstriction (or hypertension)',
    pMsf: 7.0,
    rVr: 1.48,
    coMax: 6.4,
    coSlope: 0.25,
    mechanism: 'Arteriolar constriction increases resistance to venous return (flatter VR slope at fixed P_msf) AND raises afterload (lower CO curve).',
    step1Takeaway: 'P_msf stays constant while BOTH curves pivot downward → Cardiac Output falls significantly.',
  },
  low_tpr_fistula: {
    id: 'low_tpr_fistula',
    shortLabel: 'AV Fistula (↓ TPR)',
    label: 'AV Fistula / Sepsis / Beriberi (↓ TPR)',
    clinicalExample: 'Dialysis AV shunt, thyrotoxicosis, or severe anemia (low afterload)',
    pMsf: 7.0,
    rVr: 0.56,
    coMax: 9.8,
    coSlope: 0.30,
    mechanism: 'Reduced arteriolar resistance lowers afterload (CO curve shifts UP) AND steepens venous return slope clockwise around P_msf.',
    step1Takeaway: 'CO rises dramatically (high-output state) while P_RA rises mildly.',
  },
};

export interface GuytonEquilibriumResult {
  scenario: GuytonScenarioMeta;
  coPoints: Array<{ pra: number; flow: number }>;
  vrPoints: Array<{ pra: number; flow: number }>;
  baselineCoPoints: Array<{ pra: number; flow: number }>;
  baselineVrPoints: Array<{ pra: number; flow: number }>;
  eqPraMmHg: number;
  eqCoLMin: number;
  baselineEqPraMmHg: number;
  baselineEqCoLMin: number;
}

function evalGuytonSingle(meta: GuytonScenarioMeta) {
  const coFn = (pra: number) => meta.coMax * (1 - Math.exp(-meta.coSlope * Math.max(0, pra + 2.0)));
  // Venous collapse at atmospheric sub-zero P_RA caps VR at P_msf / R_VR
  const vrFn = (pra: number) => Math.max(0, (meta.pMsf - Math.max(0, pra)) / meta.rVr);

  // Bisection on [-1.5, 14]
  let lo = -1.5;
  let hi = 14.0;
  for (let iter = 0; iter < 40; iter++) {
    const mid = 0.5 * (lo + hi);
    if (vrFn(mid) > coFn(mid)) lo = mid;
    else hi = mid;
  }
  const eqPra = 0.5 * (lo + hi);
  const eqCo = 0.5 * (coFn(eqPra) + vrFn(eqPra));

  const coPoints: Array<{ pra: number; flow: number }> = [];
  const vrPoints: Array<{ pra: number; flow: number }> = [];
  for (let p = -2.0; p <= 13.0 + 1e-6; p += 0.25) {
    const pra = Number(p.toFixed(2));
    coPoints.push({ pra, flow: Number(coFn(pra).toFixed(2)) });
    vrPoints.push({ pra, flow: Number(vrFn(pra).toFixed(2)) });
  }

  return {
    coPoints,
    vrPoints,
    eqPraMmHg: Number(eqPra.toFixed(2)),
    eqCoLMin: Number(eqCo.toFixed(2)),
  };
}

export function simulateGuytonEquilibrium(id: GuytonScenarioId): GuytonEquilibriumResult {
  const base = evalGuytonSingle(GUYTON_SCENARIOS.normal);
  const meta = GUYTON_SCENARIOS[id];
  const active = id === 'normal' ? base : evalGuytonSingle(meta);
  return {
    scenario: meta,
    coPoints: active.coPoints,
    vrPoints: active.vrPoints,
    baselineCoPoints: base.coPoints,
    baselineVrPoints: base.vrPoints,
    eqPraMmHg: active.eqPraMmHg,
    eqCoLMin: active.eqCoLMin,
    baselineEqPraMmHg: base.eqPraMmHg,
    baselineEqCoLMin: base.eqCoLMin,
  };
}

// =========================================================================
// S2 SPLITTING, LAPLACE, CORONARY FLOW & BEDSIDE MANEUVERS
// =========================================================================

export type S2SplitId = 'normal' | 'wide' | 'fixed' | 'paradoxical';

export interface S2SplitPattern {
  id: S2SplitId;
  label: string;
  inspA2Ms: number;
  inspP2Ms: number;
  expA2Ms: number;
  expP2Ms: number;
  classicCauses: string;
  mechanism: string;
}

export const S2_SPLITTING_PATTERNS: Record<S2SplitId, S2SplitPattern> = {
  normal: {
    id: 'normal',
    label: 'Normal Physiologic Split',
    inspA2Ms: 420,
    inspP2Ms: 470,
    expA2Ms: 430,
    expP2Ms: 440,
    classicCauses: 'Healthy individuals',
    mechanism:
      'Inspiration ↓ intrathoracic pressure → ↑ venous return to RV → delayed Pulmonic closure (P2) + ↓ pulmonary venous return to LA/LV → earlier A2.',
  },
  wide: {
    id: 'wide',
    label: 'Wide Splitting',
    inspA2Ms: 410,
    inspP2Ms: 500,
    expA2Ms: 420,
    expP2Ms: 465,
    classicCauses: 'RBBB, Pulmonic Stenosis',
    mechanism:
      'Delayed RV depolarization or prolonged RV emptying pushes P2 late on BOTH expiration & inspiration — still widens further on inspiration.',
  },
  fixed: {
    id: 'fixed',
    label: 'Fixed Splitting (Unchanging)',
    inspA2Ms: 415,
    inspP2Ms: 485,
    expA2Ms: 415,
    expP2Ms: 485,
    classicCauses: 'Atrial Septal Defect (ASD)',
    mechanism:
      'Left-to-right shunt equalizes LA and RA volume throughout respiration, keeping RV stroke volume & P2 delay fixed regardless of breathing.',
  },
  paradoxical: {
    id: 'paradoxical',
    label: 'Paradoxical (Reversed) Split',
    inspA2Ms: 475,
    inspP2Ms: 480,
    expA2Ms: 485,
    expP2Ms: 445,
    classicCauses: 'LBBB, Severe Aortic Stenosis',
    mechanism:
      'Markedly delayed LV systole forces A2 to close AFTER P2 during expiration; on inspiration P2 delays into A2, merging the split!',
  },
};

export type BedsideManeuverId = 'baseline' | 'inspiration' | 'squatting' | 'valsalva' | 'handgrip';

export interface BedsideManeuverMeta {
  id: BedsideManeuverId;
  label: string;
  preloadFactor: number;
  afterloadFactor: number;
  contractilityFactor: number;
  hrBpm: number;
  mechanism: string;
  murmurEffect: string;
}

export const BEDSIDE_MANEUVERS: Record<BedsideManeuverId, BedsideManeuverMeta> = {
  baseline: {
    id: 'baseline',
    label: 'Standing / Baseline Rest',
    preloadFactor: 1.0,
    afterloadFactor: 1.0,
    contractilityFactor: 1.0,
    hrBpm: 75,
    mechanism: 'Normal venous return and systemic arteriolar resistance.',
    murmurEffect: 'Reference baseline intensity.',
  },
  inspiration: {
    id: 'inspiration',
    label: 'Deep Inspiration (Carvallo)',
    preloadFactor: 1.06,
    afterloadFactor: 0.96,
    contractilityFactor: 1.0,
    hrBpm: 78,
    mechanism: 'Negative intrathoracic pressure pulls venous blood into the right heart (↑ RA/RV preload) and holds blood in pulmonary vessels (slight ↓ LV return).',
    murmurEffect: '↑ Right-sided murmurs (TR, TS, PR, PS) & widens S2 split.',
  },
  squatting: {
    id: 'squatting',
    label: 'Rapid Squatting / Leg Raise',
    preloadFactor: 1.28,
    afterloadFactor: 1.22,
    contractilityFactor: 1.02,
    hrBpm: 70,
    mechanism: 'Compresses femoral veins & arteries → surges venous return (↑ Preload) AND rises TPR (↑ Afterload).',
    murmurEffect: '↓ HCM & delays MVP click; ↑ AS, MR, AR, and VSD intensity.',
  },
  valsalva: {
    id: 'valsalva',
    label: 'Valsalva Strain (Phase II)',
    preloadFactor: 0.72,
    afterloadFactor: 0.95,
    contractilityFactor: 1.08,
    hrBpm: 96,
    mechanism: 'High intrathoracic pressure compresses the venae cavae → sharp ↓ Venous Return (↓ EDV) → reflex tachycardia.',
    murmurEffect: '↑ HCM (less LV volume = tighter outflow obstruction) & earlier MVP click; ↓ almost all other murmurs!',
  },
  handgrip: {
    id: 'handgrip',
    label: 'Sustained Handgrip',
    preloadFactor: 1.0,
    afterloadFactor: 1.32,
    contractilityFactor: 1.04,
    hrBpm: 82,
    mechanism: 'Isometric skeletal muscle contraction compresses peripheral arterioles → steep ↑ Systemic Afterload (TPR).',
    murmurEffect: '↑ Backward/regurgitant & shunt murmurs (MR, AR, VSD); ↓ AS (smaller gradient) and HCM (more LV distension).',
  },
};

export function computeLaplaceWallStress(pressureMmHg: number, radiusCm: number, thicknessCm: number) {
  const safeH = Math.max(0.4, thicknessCm);
  const wallStress = Number(((pressureMmHg * radiusCm) / (2 * safeH)).toFixed(1));
  const remodelingType =
    safeH >= 1.5
      ? 'Concentric Hypertrophy (Pressure overload — parallel sarcomeres ↓ wall stress σ)'
      : radiusCm >= 3.1
        ? 'Eccentric Dilation (Volume overload — series sarcomeres ↑ chamber radius r)'
        : 'Normal Balanced Myocardial Geometry';
  return { wallStress, remodelingType };
}

export function computeCoronaryFlowCurve(sim: CycleSimulation): Array<{ u: number; lcaRel: number; rcaRel: number }> {
  return sim.samples.map((s) => {
    const driveLca = s.aorticPressure - s.lvPressure;
    const driveRca = s.aorticPressure - s.lvPressure * 0.22; // RV systolic pressure is ~1/5th of LV
    const lcaRel = Number(Math.max(4, Math.min(100, (driveLca / 90) * 100)).toFixed(1));
    const rcaRel = Number(Math.max(18, Math.min(100, (driveRca / 95) * 100)).toFixed(1));
    return { u: s.u, lcaRel, rcaRel };
  });
}

// =========================================================================
// STEP 1 ARROW MATRIX & QUANTITATIVE FORMULA DRILLS
// =========================================================================

export type ArrowDir = 'up' | 'down' | 'same';

export interface Step1ArrowScenario {
  id: string;
  vignette: string;
  prompt: string;
  rows: Array<{
    variable: string;
    expected: ArrowDir;
  }>;
  explanation: string;
}

export const STEP1_ARROW_SCENARIOS: Step1ArrowScenario[] = [
  {
    id: 'phenylephrine',
    vignette: 'A healthy subject receives an IV bolus of Phenylephrine (pure α1-adrenergic agonist).',
    prompt: 'Predict the acute autonomic reflex response:',
    rows: [
      { variable: 'Total Peripheral Resistance (TPR)', expected: 'up' },
      { variable: 'Mean Arterial Pressure (MAP)', expected: 'up' },
      { variable: 'Vagal (Parasympathetic) Firing', expected: 'up' },
      { variable: 'Heart Rate (Reflex Response)', expected: 'down' },
    ],
    explanation:
      'α1 vasoconstriction raises TPR and MAP → stretches carotid sinus baroreceptors (CN IX) → medulla boosts vagal M2 output → reflex bradycardia (and lower CO).',
  },
  {
    id: 'hemorrhage',
    vignette: 'A trauma patient rapidly loses 900 mL of blood before IV fluids arrive.',
    prompt: 'Predict the physiological status & compensatory reflex:',
    rows: [
      { variable: 'Mean Systemic Filling Pressure (P_msf)', expected: 'down' },
      { variable: 'Venous Return / LVEDV', expected: 'down' },
      { variable: 'Baroreceptor Firing (CN IX / X)', expected: 'down' },
      { variable: 'Heart Rate & TPR (Sympathetic Compensation)', expected: 'up' },
    ],
    explanation:
      'Blood loss drops stressed venous volume (↓ P_msf & ↓ VR/EDV) → lower pulse pressure decreases baroreceptor stretch → ↑ sympathetic outflow raises HR and TPR.',
  },
  {
    id: 'valsalva_phase2',
    vignette: 'A patient performs a sustained forced expiration against a closed glottis (Valsalva Strain, Phase II).',
    prompt: 'Predict how high intrathoracic pressure shifts hemodynamics:',
    rows: [
      { variable: 'Venous Return & LV EDV', expected: 'down' },
      { variable: 'Stroke Volume (normal heart)', expected: 'down' },
      { variable: 'Heart Rate (Reflex)', expected: 'up' },
      { variable: 'HCM Outflow Obstruction Murmur', expected: 'up' },
    ],
    explanation:
      'Compressed venae cavae cut LV preload (EDV↓, SV↓), driving baroreceptor-mediated tachycardia. A smaller LV pulls the septum closer to the anterior mitral leaflet, worsening HCM murmurs.',
  },
  {
    id: 'squatting',
    vignette: 'A patient with an audible systolic murmur moves rapidly from standing to a deep squat.',
    prompt: 'Predict the acute changes upon squatting:',
    rows: [
      { variable: 'Venous Return (Preload / EDV)', expected: 'up' },
      { variable: 'Systemic Afterload (TPR)', expected: 'up' },
      { variable: 'LV Stroke Volume', expected: 'up' },
      { variable: 'HCM & MVP Murmur Intensity', expected: 'down' },
    ],
    explanation:
      'Squatting squeezes leg veins (↑ EDV) and kinks femoral arteries (↑ TPR), filling the LV wider — opening the outflow tract (↓ HCM) and delaying Mitral Valve Prolapse.',
  },
  {
    id: 'exercise_dynamic',
    vignette: 'A trained runner sprints on a treadmill (dynamic skeletal muscle exercise).',
    prompt: 'Predict the integrated cardiovascular response:',
    rows: [
      { variable: 'Skeletal Muscle Local Arteriolar TPR', expected: 'down' },
      { variable: 'Venous Return & End-Diastolic Volume', expected: 'up' },
      { variable: 'Contractility & Ejection Fraction', expected: 'up' },
      { variable: 'Cardiac Output & Pulse Pressure', expected: 'up' },
    ],
    explanation:
      'Local metabolites (adenosine, lactate, K⁺, NO) slash TPR while sympathetic β1 + muscle pump surge venous return, contractility, CO, and SBP − DBP pulse pressure (SV↑).',
  },
  {
    id: 'verapamil',
    vignette: 'An elderly patient is started on Verapamil (a non-dihydropyridine L-type Ca²⁺ channel blocker).',
    prompt: 'Predict the cellular & ECG consequences:',
    rows: [
      { variable: 'SA Node Phase 0 Upstroke Rate', expected: 'down' },
      { variable: 'AV Node Conduction Velocity', expected: 'down' },
      { variable: 'PR Interval on EKG', expected: 'up' },
      { variable: 'Myocardial Contractility (Phase 2 Ca²⁺)', expected: 'down' },
    ],
    explanation:
      'Verapamil blocks cardiac L-type Ca²⁺ channels → slows SA/AV Phase 0 (↑ PR interval, ↓ HR) and lowers Phase 2 CICR (negative inotropy).',
  },
  {
    id: 'digoxin_myocyte',
    vignette: 'A patient receives therapeutic Digoxin for systolic heart failure and rapid atrial fibrillation.',
    prompt: 'Predict the ionic & hemodynamic effects:',
    rows: [
      { variable: 'Intracellular [Na⁺]', expected: 'up' },
      { variable: 'SR Ca²⁺ Stores (via NCX slowdown)', expected: 'up' },
      { variable: 'Ventricular Contractility (Inotropy)', expected: 'up' },
      { variable: 'AV Nodal Conduction Velocity (Vagal)', expected: 'down' },
    ],
    explanation:
      'Inhibiting Na⁺/K⁺-ATPase raises intracellular [Na⁺], blunting Ca²⁺ extrusion via NCX → larger SR Ca²⁺ stores boost contractility, while vagal stimulation slows AV conduction.',
  },
  {
    id: 'guyton_hf',
    vignette: 'A patient develops acute severe LV myocardial infarction causing acute systolic heart failure.',
    prompt: 'Predict the Guyton equilibrium & coronary shifts:',
    rows: [
      { variable: 'Peak Cardiac Function Curve', expected: 'down' },
      { variable: 'Right Atrial Pressure (P_RA)', expected: 'up' },
      { variable: 'LV End-Diastolic Pressure (LVEDP)', expected: 'up' },
      { variable: 'Subendocardial Coronary Perfusion Pressure', expected: 'down' },
    ],
    explanation:
      'Weakened contractility depresses the CO curve → blood dams up into RA & LV (↑ P_RA, ↑ LVEDP), while high LVEDP compresses subendocardial vessels (CPP = DBP − LVEDP↓).',
  },
  {
    id: 'av_fistula',
    vignette: 'A patient has a large surgical arteriovenous (AV) fistula created for hemodialysis.',
    prompt: 'Predict the Guyton curve & hemodynamic changes:',
    rows: [
      { variable: 'Total Peripheral Resistance (TPR)', expected: 'down' },
      { variable: 'Venous Return Curve Slope', expected: 'up' },
      { variable: 'Right Atrial Pressure (P_RA)', expected: 'up' },
      { variable: 'Cardiac Output', expected: 'up' },
    ],
    explanation:
      'A direct artery-to-vein bypass slashes systemic resistance (↓ TPR), steepening venous return and shifting CO upward into a high-output state.',
  },
  {
    id: 'class_iii_drug',
    vignette: 'A patient is treated with Sotalol (Class III I_Kr K⁺ channel blocker).',
    prompt: 'Predict the ventricular action potential & ECG changes:',
    rows: [
      { variable: 'Phase 0 Upstroke Velocity (Na⁺)', expected: 'same' },
      { variable: 'QRS Duration', expected: 'same' },
      { variable: 'Ventricular Action Potential Duration (APD90)', expected: 'up' },
      { variable: 'QTc Interval on EKG', expected: 'up' },
    ],
    explanation:
      'Pure Class III I_Kr blockade delays Phase 3 repolarization (↑ APD90, ↑ ERP, ↑ QTc) without altering Phase 0 fast Na⁺ influx (unchanged QRS duration).',
  },
];

export interface Step1CalcProblem {
  id: string;
  topic: 'Fick CO' | 'MAP' | 'TPR' | 'Poiseuille r⁴' | 'Coronary CPP';
  prompt: string;
  unit: string;
  answer: number;
  tolerance: number;
  formulaBreakdown: string;
}

export function generateStep1CalcProblem(rng: Prng): Step1CalcProblem {
  const kind = rng.int(0, 4);

  if (kind === 0) {
    // Fick Equation: CO (L/min) = VO2 (mL/min) / [ (CaO2 - CvO2) (mL O2 / L) ]
    const vo2 = rng.pick([220, 240, 250, 270, 280, 300, 320, 360]);
    const artO2MlPer100 = 20; // 200 mL/L
    const venO2MlPer100 = rng.pick([14, 15, 16]); // 140, 150, 160 mL/L
    const avDiffPerL = (artO2MlPer100 - venO2MlPer100) * 10; // mL/L
    const answer = Number((vo2 / avDiffPerL).toFixed(2));
    return {
      id: `fick-${vo2}-${venO2MlPer100}`,
      topic: 'Fick CO',
      prompt: `Whole-body O₂ consumption is ${vo2} mL/min. Arterial O₂ content is ${artO2MlPer100} mL O₂/dL (200 mL/L) and pulmonary artery mixed venous O₂ content is ${venO2MlPer100} mL O₂/dL (${venO2MlPer100 * 10} mL/L). Calculate Cardiac Output.`,
      unit: 'L/min',
      answer,
      tolerance: 0.25,
      formulaBreakdown: `Fick CO = VO₂ ÷ (CaO₂ − CvO₂) = ${vo2} mL/min ÷ (${artO2MlPer100 * 10} − ${venO2MlPer100 * 10}) mL/L = ${answer} L/min.`,
    };
  }

  if (kind === 1) {
    // MAP = (1/3)SBP + (2/3)DBP
    const dbp = rng.int(60, 96);
    const pulse = rng.int(3, 6) * 12; // divisible by 3 -> crisp integer MAP
    const sbp = dbp + pulse;
    const answer = Math.round(dbp + pulse / 3);
    return {
      id: `map-${sbp}-${dbp}`,
      topic: 'MAP',
      prompt: `Brachial cuff arterial blood pressure is ${sbp}/${dbp} mmHg at a resting heart rate of 70 bpm. Estimate Mean Arterial Pressure (MAP).`,
      unit: 'mmHg',
      answer,
      tolerance: 2,
      formulaBreakdown: `MAP ≈ DBP + ⅓(SBP − DBP) = ${dbp} + ⅓(${pulse}) = ${answer} mmHg.`,
    };
  }

  if (kind === 2) {
    // TPR = (MAP - P_RA) / CO
    const co = rng.pick([4.0, 5.0, 6.0]);
    const pra = rng.pick([2, 4, 6]);
    const tprTarget = rng.int(12, 22);
    const map = pra + Math.round(tprTarget * co);
    return {
      id: `tpr-${map}-${pra}-${co}`,
      topic: 'TPR',
      prompt: `A patient has MAP = ${map} mmHg, Right Atrial Pressure = ${pra} mmHg, and Cardiac Output = ${co.toFixed(1)} L/min. Calculate Total Peripheral Resistance.`,
      unit: 'mmHg·min/L',
      answer: tprTarget,
      tolerance: 1,
      formulaBreakdown: `TPR = (MAP − P_RA) ÷ CO = (${map} − ${pra}) ÷ ${co.toFixed(1)} = ${tprTarget} mmHg·min/L (Wood units).`,
    };
  }

  if (kind === 3) {
    // Poiseuille Resistance ratio R proportional to 1 / r^4
    const halveOrThird = rng.pick([2, 3]);
    const answer = Math.pow(halveOrThird, 4);
    const word = halveOrThird === 2 ? 'halved (×½)' : 'reduced to one-third (×⅓)';
    return {
      id: `poiseuille-${halveOrThird}`,
      topic: 'Poiseuille r⁴',
      prompt: `Local arteriolar constriction reduces vessel luminal radius so that it is ${word}, while blood viscosity and vessel length remain constant. By what factor does vascular resistance increase?`,
      unit: '× baseline R',
      answer,
      tolerance: 0.5,
      formulaBreakdown: `By Poiseuille's Law, R = 8ηL / (πr⁴) ∝ 1 / r⁴ → reducing r by ${halveOrThird}× raises Resistance by ${halveOrThird}⁴ = ${answer}×.`,
    };
  }

  // Coronary Perfusion Pressure: CPP = DBP - LVEDP
  const dbp = rng.int(58, 86);
  const lvedp = rng.int(8, 28);
  const answer = dbp - lvedp;
  return {
    id: `cpp-${dbp}-${lvedp}`,
    topic: 'Coronary CPP',
    prompt: `Cardiac catheterization reveals Aortic pressure = 128/${dbp} mmHg and LV End-Diastolic Pressure = ${lvedp} mmHg. Calculate left ventricular diastolic Coronary Perfusion Pressure (CPP).`,
    unit: 'mmHg',
    answer,
    tolerance: 2,
    formulaBreakdown: `LV coronary perfusion occurs in diastole against LV wall tension: CPP = Aortic DBP − LVEDP = ${dbp} − ${lvedp} = ${answer} mmHg.`,
  };
}

// =========================================================================
// 3-STAGE POGIL GUYTON SIMULATION (A: BASELINE -> B: EFFECT -> C: COMP)
// =========================================================================

export interface GuytonCurveParams {
  pMsf: number;
  rVr: number;
  coMax: number;
  coSlope: number;
}

export interface GuytonStagePoint {
  label: string;
  params: GuytonCurveParams;
  coPoints: Array<{ pra: number; flow: number }>;
  vrPoints: Array<{ pra: number; flow: number }>;
  eqPraMmHg: number;
  eqCoLMin: number;
}

export type GuytonPogilScenarioId = Exclude<GuytonScenarioId, 'normal'>;

export interface GuytonPogilScenario {
  id: GuytonPogilScenarioId;
  shortLabel: string;
  title: string;
  clinicalStem: string;
  effectParams: GuytonCurveParams;
  compParams: GuytonCurveParams;
  effectPrompt: string;
  effectCurveQuestion: string;
  effectCurveChoices: string[];
  effectCurveCorrectIndex: number;
  effectExpectedArrows: Record<'co' | 'pra' | 'pMsf', ArrowDir>;
  effectMechanism: string;
  compPrompt: string;
  compMechanismQuestion: string;
  compMechanismChoices: string[];
  compMechanismCorrectIndex: number;
  compExpectedArrows: Record<'co' | 'pra' | 'pMsf', ArrowDir>;
  compMechanism: string;
  step1Takeaway: string;
}

export const GUYTON_POGIL_ORDER: GuytonPogilScenarioId[] = [
  'hemorrhage',
  'heart_failure',
  'high_tpr',
  'low_tpr_fistula',
  'volume_overload',
  'exercise_inotropy',
];

const GUYTON_BASELINE_PARAMS: GuytonCurveParams = {
  pMsf: 7.0,
  rVr: 0.96,
  coMax: 7.8,
  coSlope: 0.275,
};

function evalGuytonCurveParams(params: GuytonCurveParams) {
  return evalGuytonSingle({
    id: 'normal',
    shortLabel: '',
    label: '',
    clinicalExample: '',
    mechanism: '',
    step1Takeaway: '',
    ...params,
  });
}

export function classifyGuytonArrow(next: number, prev: number, eps = 0.2): ArrowDir {
  const delta = next - prev;
  if (Math.abs(delta) < eps) return 'same';
  return delta > 0 ? 'up' : 'down';
}

export const GUYTON_POGIL_SCENARIOS: Record<GuytonPogilScenarioId, GuytonPogilScenario> = {
  hemorrhage: {
    id: 'hemorrhage',
    shortLabel: 'Hemorrhage (↓ Vol)',
    title: 'Acute Hemorrhage: Primary Insult → Baroreceptor Compensation',
    clinicalStem:
      'A 28-year-old trauma patient rapidly loses 850 mL of venous blood over 10 minutes before IV fluids or reflexes stabilize.',
    effectParams: { pMsf: 4.3, rVr: 0.96, coMax: 7.8, coSlope: 0.275 },
    compParams: { pMsf: 6.1, rVr: 1.18, coMax: 9.2, coSlope: 0.30 },
    effectPrompt:
      'Before reflexes or kidneys respond, what is the immediate mechanical effect of losing vascular blood volume on Baseline A?',
    effectCurveQuestion: 'Which immediate curve shift moves the equilibrium from Baseline A to Acute Point B?',
    effectCurveChoices: [
      'The Venous Return curve shifts parallel left as Mean Systemic Filling Pressure falls',
      'The Venous Return slope pivots steeper clockwise around a fixed P_msf',
      'The Cardiac Output curve shifts upward and steeper around a fixed Venous Return curve',
      'The Venous Return curve shifts parallel right while the Cardiac Output curve flattens',
    ],
    effectCurveCorrectIndex: 0,
    effectExpectedArrows: { co: 'down', pra: 'down', pMsf: 'down' },
    effectMechanism:
      'Acute volume loss reduces stressed venous volume, dropping P_msf (7.0 → 4.3 mmHg) without altering intrinsic contractility. The VR curve shifts parallel left along the fixed CO curve, dropping both P_RA and CO to Point B.',
    compPrompt:
      'The patient is now hypotensive at Point B (low CO and low pulse pressure). Predict how arterial baroreceptors and sympathetic outflow shift the system from B to C.',
    compMechanismQuestion:
      'Which combination of autonomic effector responses moves the intersection from Acute Point B to Compensated Point C?',
    compMechanismChoices: [
      'Vagal activation to SA/AV nodes paired with systemic arteriolar dilation',
      'Venoconstriction raising P_msf, β1 inotropy lifting the CO curve, and arteriolar constriction flattening VR slope',
      'ANP-mediated natriuresis lowering P_msf paired with selective venodilation',
      'Isolated decrease in venous resistance steepening VR clockwise with no change in CO curve',
    ],
    compMechanismCorrectIndex: 1,
    compExpectedArrows: { co: 'up', pra: 'same', pMsf: 'up' },
    compMechanism:
      'Unloaded baroreceptors trigger α1 venoconstriction (shifting VR back right, ↑P_msf), β1 sympathetic stimulation (lifting CO curve up-steep), and α1 arteriolar constriction (raising TPR, flattening VR slope). opposing preload and pump pulls leave P_RA nearly unchanged relative to B while CO recovers toward normal.',
    step1Takeaway:
      'Acute hypovolemia shifts VR parallel left (↓P_msf); sympathetic venoconstriction + β1 inotropy defend CO by raising P_msf and steepening the CO curve.',
  },
  heart_failure: {
    id: 'heart_failure',
    shortLabel: 'Heart Failure',
    title: 'Acute Systolic Failure (MI) → RAAS Fluid Retention',
    clinicalStem:
      'A 64-year-old suffers an acute anterior STEMI, acutely impairing left ventricular systolic contractility before any fluid retention occurs.',
    effectParams: { pMsf: 7.0, rVr: 0.96, coMax: 4.0, coSlope: 0.21 },
    compParams: { pMsf: 9.8, rVr: 1.05, coMax: 4.5, coSlope: 0.22 },
    effectPrompt:
      'Immediately after ischemic pump weakening (with blood volume unchanged), how does the Guyton plot shift from Baseline A to Acute Point B?',
    effectCurveQuestion: 'Which primary shift places the heart at Acute Point B?',
    effectCurveChoices: [
      'The Cardiac Output curve shifts downward and flattens along an unchanged Venous Return curve',
      'The Venous Return curve shifts parallel left while Cardiac Output curve steepens',
      'The Venous Return slope pivots steeper clockwise around an unchanged P_msf',
      'Both curves shift upward simultaneously to keep Cardiac Output unchanged',
    ],
    effectCurveCorrectIndex: 0,
    effectExpectedArrows: { co: 'down', pra: 'up', pMsf: 'same' },
    effectMechanism:
      'Impaired systolic contractility flattens the Cardiac Function curve while stressed blood volume (P_msf = 7.0 mmHg) is initially unchanged. Blood backs up upstream of the failing pump: P_RA rises sharply while CO falls to Point B.',
    compPrompt:
      'Low renal perfusion from Point B activates RAAS (renin → angiotensin II → aldosterone + ADH) over hours to days. How does volume expansion shift Point B to Chronic Point C?',
    compMechanismQuestion:
      'How does RAAS-driven salt/water retention + venoconstriction move the equilibrium from Point B to Point C?',
    compMechanismChoices: [
      'VR shifts parallel left, lowering P_msf and P_RA simultaneously',
      'VR shifts parallel right (↑P_msf), sacrificing higher P_RA congestion to recover partial CO',
      'The CO curve returns above baseline while P_RA falls below 1 mmHg',
      'Arteriolar resistance drops toward zero while P_msf falls',
    ],
    compMechanismCorrectIndex: 1,
    compExpectedArrows: { co: 'up', pra: 'up', pMsf: 'up' },
    compMechanism:
      'Aldosterone/ADH expansion and angiotensin II venoconstriction raise P_msf (shifting VR parallel right). Moving rightward along the flattened CO curve recovers part of CO, but pushes P_RA much higher — producing JVP elevation, pulmonary crackles, and peripheral edema.',
    step1Takeaway:
      'Systolic failure lowers CO and backs up P_RA; RAAS volume retention (↑P_msf) rescues partial CO at the expense of severe venous congestion (P_RA↑↑).',
  },
  high_tpr: {
    id: 'high_tpr',
    shortLabel: '↑ TPR (Vasopressor)',
    title: 'Pure α1 Vasoconstriction → Carotid Baroreceptor Vagal Reflex',
    clinicalStem:
      'A healthy volunteer receives an IV bolus of Phenylephrine (pure α1-adrenergic agonist with negligible direct β1 cardiac effect).',
    effectParams: { pMsf: 7.0, rVr: 1.48, coMax: 5.65, coSlope: 0.235 },
    compParams: { pMsf: 7.0, rVr: 1.48, coMax: 4.4, coSlope: 0.19 },
    effectPrompt:
      'First consider the direct mechanical effect of high arteriolar TPR (before the vagal reflex fires). How do VR resistance and LV afterload change from Baseline A to Point B?',
    effectCurveQuestion: 'Why does pure arteriolar vasoconstriction shift the equilibrium from Baseline A to Point B?',
    effectCurveChoices: [
      'High TPR increases resistance to venous return (flatter VR around fixed P_msf) AND raises afterload (lower CO curve)',
      'Arteriolar constriction eliminates all venous return without altering LV afterload',
      'High TPR shifts VR parallel right to higher P_msf and shifts the CO curve upward',
      'Arteriolar constriction steepens the VR slope clockwise while increasing COMax',
    ],
    effectCurveCorrectIndex: 0,
    effectExpectedArrows: { co: 'down', pra: 'same', pMsf: 'same' },
    effectMechanism:
      'High arteriolar resistance impedes arterial-to-venous flow (pivoting VR flatter counter-clockwise around fixed P_msf = 7.0) and increases LV afterload (depressing the CO curve). CO drops sharply while P_RA stays nearly flat.',
    compPrompt:
      'Despite lower CO, the high TPR elevates MAP (MAP = CO × TPR), stretching carotid sinus baroreceptors. Predict how the reflex alters the heart from Point B to Point C.',
    compMechanismQuestion:
      'Which autonomic reflex responds to elevated MAP, shifting the Guyton curves from Point B to Point C?',
    compMechanismChoices: [
      'Sympathetic β1 surge lifting the CO curve upward to drive reflex tachycardia',
      'Carotid sinus CN IX → vagal CN X reflex bradycardia further depressing the CO curve',
      'Immediate ANP loss dropping P_msf while VR slope pivots steeper clockwise',
      'Venodilation raising both CO and heart rate simultaneously',
    ],
    compMechanismCorrectIndex: 1,
    compExpectedArrows: { co: 'down', pra: 'up', pMsf: 'same' },
    compMechanism:
      'High MAP stretches carotid sinus baroreceptors (CN IX), stimulating medullary vagal output (CN X) to the SA/AV nodes. Reflex bradycardia depresses the CO curve further (B → C): CO drops even more while slower pumping lets P_RA rise slightly.',
    step1Takeaway:
      'Increased TPR pivots VR flatter around fixed P_msf and lowers the CO curve via higher afterload; baroreceptor reflex bradycardia pushes CO lower and P_RA higher.',
  },
  low_tpr_fistula: {
    id: 'low_tpr_fistula',
    shortLabel: 'AV Fistula (↓ TPR)',
    title: 'Arteriovenous Fistula (↓ TPR) → Sympathetic & Renal Compensation',
    clinicalStem:
      'A dialysis patient has a large surgical arteriovenous (AV) fistula opened, bypassing high-resistance arterioles directly from artery to vein.',
    effectParams: { pMsf: 7.0, rVr: 0.56, coMax: 9.6, coSlope: 0.30 },
    compParams: { pMsf: 8.4, rVr: 0.56, coMax: 10.9, coSlope: 0.33 },
    effectPrompt:
      'Immediately after opening a low-resistance arterial-to-venous shunt (with blood volume unchanged), predict how the curves pivot from Baseline A to Acute Point B.',
    effectCurveQuestion: 'Which direct shift creates the initial high-flow shift from A to Acute Point B?',
    effectCurveChoices: [
      'Lower TPR steepens the VR curve clockwise around fixed P_msf AND lowers LV afterload (CO curve up)',
      'Lower TPR pivots the VR curve flatter counter-clockwise and depresses the CO curve',
      'VR shifts parallel left to lower P_msf while CO curve remains depressed',
      'CO curve drops while VR pivots upward around P_msf = 2 mmHg',
    ],
    effectCurveCorrectIndex: 0,
    effectExpectedArrows: { co: 'up', pra: 'up', pMsf: 'same' },
    effectMechanism:
      'Bypassing systemic arterioles slashes resistance to venous return (VR pivots steeper clockwise around fixed P_msf = 7.0) and drops LV afterload (CO curve shifts up). Venous inflow surges so both CO and P_RA rise immediately to Point B.',
    compPrompt:
      'Diastolic runoff through the shunt drops diastolic BP and activates sympathetic β1 + RAAS volume expansion. How does chronic compensation move Point B to Point C?',
    compMechanismQuestion:
      'How do sympathetic drive and mild renal fluid retention shift the system from Acute Point B to Chronic Point C?',
    compMechanismChoices: [
      'They shift VR parallel left (↓P_msf) and trigger reflex bradycardia',
      'They lift P_msf rightward and boost β1 inotropy/HR, driving an even higher chronic high-output CO',
      'They clamp CO back down below 3 L/min while normalizing P_RA',
      'They abolish VR slope changes by doubling arteriolar resistance above normal',
    ],
    compMechanismCorrectIndex: 1,
    compExpectedArrows: { co: 'up', pra: 'up', pMsf: 'up' },
    compMechanism:
      'Compensatory β1 inotropy/tachycardia raises the CO curve further while RAAS fluid retention + venoconstriction raise P_msf rightward (7.0 → 8.4 mmHg). Equilibrium climbs to Chronic Point C — classic high-output state (can eventually precipitate high-output heart failure).',
    step1Takeaway:
      'Low TPR (AV fistula, sepsis, beriberi, anemia) steepens VR clockwise around fixed P_msf and raises the CO curve; sympathetic/RAAS recruitment pushes chronic CO higher still.',
  },
  volume_overload: {
    id: 'volume_overload',
    shortLabel: '↑ Blood Vol / Tone',
    title: 'Rapid IV Saline Infusion → Baroreceptor & ANP Compensation',
    clinicalStem:
      'A healthy adult receives a rapid 1.5 L intravenous normal saline bolus over 15 minutes.',
    effectParams: { pMsf: 10.2, rVr: 0.96, coMax: 7.8, coSlope: 0.275 },
    compParams: { pMsf: 8.2, rVr: 0.88, coMax: 7.2, coSlope: 0.26 },
    effectPrompt:
      'Right after rapid vascular expansion (before atrial natriuretic peptides and autonomic withdrawal kick in), how does Baseline A move to Point B?',
    effectCurveQuestion: 'Which shift represents the immediate uncompensated response to rapid IV fluid loading?',
    effectCurveChoices: [
      'VR shifts parallel right (↑P_msf) with unchanged slope, moving up along the normal CO curve',
      'VR shifts parallel left (↓P_msf) while the CO curve shifts upward',
      'CO curve shifts downward while P_msf drops to 4 mmHg',
      'VR pivots steeper clockwise while P_msf stays pinned at 7.0 mmHg',
    ],
    effectCurveCorrectIndex: 0,
    effectExpectedArrows: { co: 'up', pra: 'up', pMsf: 'up' },
    effectMechanism:
      'Added blood volume expands stressed venous pressure (P_msf 7.0 → 10.2 mmHg), shifting the VR curve parallel right. Higher venous pressure pushes right atrial preload (P_RA↑), climbing the normal Frank-Starling CO curve to ↑CO at Point B.',
    compPrompt:
      'At Point B, atrial wall stretch and higher MAP trigger compensatory reflexes over time. Predict how ANP/BNP release and vagal withdrawal shift Point B toward Point C.',
    compMechanismQuestion:
      'Which compensatory adjustments shift the equilibrium back toward normal from Point B to Point C?',
    compMechanismChoices: [
      'RAAS activation further elevates P_msf while β1 tone steepens the CO curve',
      'ANP/BNP natriuresis + venodilation lower P_msf leftward and baroreceptor vagal/sympathetic withdrawal lowers CO toward baseline',
      'Intense α1 arteriolar constriction pushes P_RA above 10 mmHg',
      'Isolated positive inotropy increases CO further above 8 L/min',
    ],
    compMechanismCorrectIndex: 1,
    compExpectedArrows: { co: 'down', pra: 'down', pMsf: 'down' },
    compMechanism:
      'Stretched atrial myocytes secrete ANP (causing afferent arteriolar vasodilation, natriuresis, and venous relaxation) while baroreceptors dampen sympathetic tone — pulling P_msf leftward (10.2 → 8.2 mmHg), easing the CO curve, and restoring lower P_RA and CO at Point C.',
    step1Takeaway:
      'Acute hypervolemia shifts VR parallel right (↑P_msf → ↑P_RA, ↑CO); ANP/BNP + baroreceptor withdrawal unload P_msf back toward normal.',
  },
  exercise_inotropy: {
    id: 'exercise_inotropy',
    shortLabel: '+ Inotropy (Exercise)',
    title: 'Dynamic Aerobic Exercise: Inotropy + ↓TPR → Muscle Pump Recruitment',
    clinicalStem:
      'A runner begins sprinting: sympathetic β1 drives cardiac contractility and rate upward while local skeletal muscle metabolites dilate exercising arterioles.',
    effectParams: { pMsf: 7.0, rVr: 0.68, coMax: 11.2, coSlope: 0.36 },
    compParams: { pMsf: 8.8, rVr: 0.60, coMax: 11.8, coSlope: 0.36 },
    effectPrompt:
      'Consider first the combination of β1 positive inotropy + local muscle arteriolar vasodilation BEFORE unstressed venous blood is mobilized. How does Baseline A shift to Point B?',
    effectCurveQuestion: 'What happens to the two curves at the onset of exercise (A → B)?',
    effectCurveChoices: [
      'CO curve shifts steeply UP (+inotropy/HR) and VR pivots clockwise around fixed P_msf (↓ muscle TPR), pumping RA down',
      'CO curve flattens downward while VR shifts parallel left to P_msf = 4 mmHg',
      'VR pivots counter-clockwise around P_msf = 7.0 while CO curve drops',
      'Only P_msf increases without any change in CO slope or VR resistance',
    ],
    effectCurveCorrectIndex: 0,
    effectExpectedArrows: { co: 'up', pra: 'down', pMsf: 'same' },
    effectMechanism:
      'Steeper β1 contractility/chronotropy shifts the Cardiac Function curve steeply UP while local muscle vasodilators lower VR resistance around constant P_msf. Because the stronger pump drains the right atrium faster than resting venous pressure refills it, CO surges while P_RA dips to Point B.',
    compPrompt:
      'Notice at Point B that P_RA dropped toward venous collapse! Predict how rhythmic skeletal muscle contraction and splanchnic α1 venoconstriction complete the exercise response (B → C).',
    compMechanismQuestion:
      'How do the skeletal muscle pump and splanchnic venoconstriction push Point B to sustained Peak Exercise Point C?',
    compMechanismChoices: [
      'Mobilizing unstressed splanchnic blood raises P_msf rightward and lowers venous return resistance further, boosting CO and P_RA',
      'Renal fluid loss drops P_msf leftward to prevent venous return from rising',
      'Vagal stimulation flattens the CO curve back toward 4 L/min',
      'Systemic arteriolar constriction raises TPR above resting baseline',
    ],
    compMechanismCorrectIndex: 0,
    compExpectedArrows: { co: 'up', pra: 'up', pMsf: 'up' },
    compMechanism:
      'Sympathetic splanchnic venoconstriction + rhythmic leg muscle pumping squeeze pooled blood into central veins (↑P_msf 7.0 → 8.8 mmHg, ↓rVr). Lifting VR rightward prevents atrial collapse and pushes peak CO toward ~10 L/min with restored P_RA filling pressure (Point C).',
    step1Takeaway:
      'Pure positive inotropy pulls P_RA DOWN while raising CO; during exercise, venoconstriction + muscle pump raise P_msf rightward so CO can double without emptying the RA.',
  },
};

export function simulateGuytonThreeStage(id: GuytonPogilScenarioId): {
  scenario: GuytonPogilScenario;
  baseline: GuytonStagePoint;
  effect: GuytonStagePoint;
  compensated: GuytonStagePoint;
} {
  const scenario = GUYTON_POGIL_SCENARIOS[id];
  const baseEval = evalGuytonCurveParams(GUYTON_BASELINE_PARAMS);
  const effEval = evalGuytonCurveParams(scenario.effectParams);
  const compEval = evalGuytonCurveParams(scenario.compParams);

  return {
    scenario,
    baseline: {
      label: 'A · Baseline',
      params: GUYTON_BASELINE_PARAMS,
      ...baseEval,
    },
    effect: {
      label: 'B · Primary Effect',
      params: scenario.effectParams,
      ...effEval,
    },
    compensated: {
      label: 'C · Compensated',
      params: scenario.compParams,
      ...compEval,
    },
  };
}

