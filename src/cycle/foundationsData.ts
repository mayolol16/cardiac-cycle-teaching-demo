import { ArrowDir } from './step1Physiology';

// =========================================================================
// STEP 1: CARDIAC ANATOMY & ONE-DROP-OF-BLOOD CIRCUIT PATHWAY
// =========================================================================

export interface BloodPathwayStop {
  id: string;
  order: number;
  shortLabel: string;
  name: string;
  oxygenation: 'deoxygenated' | 'oxygenated';
  typicalPressureMmHg: string;
  circuit: 'Systemic Return' | 'Right Heart' | 'Pulmonary Circuit' | 'Left Heart' | 'Systemic Outflow';
  roleSummary: string;
  x: number;
  y: number;
}

export const BLOOD_DROP_PATHWAY: BloodPathwayStop[] = [
  {
    id: 'svc_ivc',
    order: 1,
    shortLabel: 'SVC / IVC',
    name: 'Superior & Inferior Venae Cavae (Systemic Veins)',
    oxygenation: 'deoxygenated',
    typicalPressureMmHg: '2–5 mmHg',
    circuit: 'Systemic Return',
    roleSummary: 'Thin-walled, high-compliance veins collect O₂-poor blood returning from the upper and lower body (storing ~65–70% of blood volume).',
    x: 68,
    y: 44,
  },
  {
    id: 'ra',
    order: 2,
    shortLabel: 'Right Atrium',
    name: 'Right Atrium (RA)',
    oxygenation: 'deoxygenated',
    typicalPressureMmHg: '2–6 mmHg',
    circuit: 'Right Heart',
    roleSummary: 'Receiving reservoir holding the SA Node ("pacemaker" spark). Contracts lightly to top off the Right Ventricle before systole.',
    x: 92,
    y: 108,
  },
  {
    id: 'tricuspid',
    order: 3,
    shortLabel: 'Tricuspid Valve',
    name: 'Tricuspid Valve (Right AV Valve)',
    oxygenation: 'deoxygenated',
    typicalPressureMmHg: 'Opens when RA > RV',
    circuit: 'Right Heart',
    roleSummary: 'Passive 3-leaflet one-way door between RA and RV; snaps shut at the start of systole (part of S1 "Lub") so blood cannot leak backward.',
    x: 108,
    y: 138,
  },
  {
    id: 'rv',
    order: 4,
    shortLabel: 'Right Ventricle',
    name: 'Right Ventricle (RV)',
    oxygenation: 'deoxygenated',
    typicalPressureMmHg: '25 / 4 mmHg',
    circuit: 'Right Heart',
    roleSummary: 'Thin-walled crescent pump (~3–4 mm thick) because pushing blood through the low-resistance nearby lungs takes only ~25 mmHg.',
    x: 120,
    y: 184,
  },
  {
    id: 'pulmonic',
    order: 5,
    shortLabel: 'Pulmonic Valve',
    name: 'Pulmonic Semilunar Valve → Pulmonary Trunk',
    oxygenation: 'deoxygenated',
    typicalPressureMmHg: 'Opens at ~10–25 mmHg',
    circuit: 'Pulmonary Circuit',
    roleSummary: 'Opens during RV ejection into the Pulmonary Artery; snaps shut at end-systole (P2 component of S2 "Dub").',
    x: 152,
    y: 94,
  },
  {
    id: 'lungs',
    order: 6,
    shortLabel: 'Lungs (O₂)',
    name: 'Pulmonary Capillaries (Gas Exchange)',
    oxygenation: 'deoxygenated',
    typicalPressureMmHg: '25 / 10 mmHg (Low R)',
    circuit: 'Pulmonary Circuit',
    roleSummary: 'Ultra-thin alveolar capillaries unload CO₂ and load O₂ onto hemoglobin. High total cross-sectional area slows blood velocity for full diffusion.',
    x: 274,
    y: 66,
  },
  {
    id: 'pulm_veins',
    order: 7,
    shortLabel: 'Pulm. Veins',
    name: 'Pulmonary Veins (4 Vessels)',
    oxygenation: 'oxygenated',
    typicalPressureMmHg: '8–12 mmHg',
    circuit: 'Pulmonary Circuit',
    roleSummary: 'Now O₂-rich bright red blood returns from the lungs straight into the Left Atrium — the only veins carrying oxygenated blood after birth.',
    x: 256,
    y: 108,
  },
  {
    id: 'la',
    order: 8,
    shortLabel: 'Left Atrium',
    name: 'Left Atrium (LA)',
    oxygenation: 'oxygenated',
    typicalPressureMmHg: '6–12 mmHg',
    circuit: 'Left Heart',
    roleSummary: 'Receives oxygenated lung blood; during end-diastole its "atrial kick" pushes the final ~15–20% into the Left Ventricle.',
    x: 214,
    y: 106,
  },
  {
    id: 'mitral',
    order: 9,
    shortLabel: 'Mitral Valve',
    name: 'Mitral (Bicuspid) Valve',
    oxygenation: 'oxygenated',
    typicalPressureMmHg: 'Opens when LA > LV',
    circuit: 'Left Heart',
    roleSummary: 'Strong 2-leaflet parachute anchored by chordae tendineae & papillary muscles; closes at LV > LA (M1 component of S1 "Lub").',
    x: 208,
    y: 138,
  },
  {
    id: 'lv',
    order: 10,
    shortLabel: 'Left Ventricle',
    name: 'Left Ventricle (LV)',
    oxygenation: 'oxygenated',
    typicalPressureMmHg: '120 / 8 mmHg',
    circuit: 'Left Heart',
    roleSummary: 'Thick muscular cone (~10–12 mm wall, ~3× RV) needed to generate 120 mmHg and drive the same 5 L/min through the entire high-resistance body.',
    x: 204,
    y: 194,
  },
  {
    id: 'aortic',
    order: 11,
    shortLabel: 'Aortic Valve',
    name: 'Aortic Semilunar Valve',
    oxygenation: 'oxygenated',
    typicalPressureMmHg: 'Opens > ~80 mmHg',
    circuit: 'Systemic Outflow',
    roleSummary: 'Opens when LV pressure beats aortic DBP (~80 mmHg); slams shut when aortic pressure exceeds LV pressure (A2 of S2 "Dub", dicrotic notch).',
    x: 176,
    y: 116,
  },
  {
    id: 'aorta',
    order: 12,
    shortLabel: 'Aorta & Body',
    name: 'Systemic Aorta → Arteries → Arterioles → Capillaries',
    oxygenation: 'oxygenated',
    typicalPressureMmHg: '120 / 80 mmHg (MAP ~93)',
    circuit: 'Systemic Outflow',
    roleSummary: 'Elastic aorta stretches in systole and recoils in diastole ("Windkessel effect") to keep forward blood & left coronary perfusion flowing continuously.',
    x: 184,
    y: 40,
  },
];

// =========================================================================
// STEP 3: POISEUILLE BLOOD FLOW MECHANISMS & VASCULAR TREE PROFILES
// =========================================================================

export interface PoiseuilleResult {
  radiusRatio: number;
  deltaPMmHg: number;
  viscosityRatio: number;
  resistanceRatio: number;
  flowRatio: number;
  areaRatio: number;
  velocityRatio: number;
  flowMlMin: number;
  interpretation: string;
}

export function computePoiseuilleHemodynamics(
  radiusRatio: number,
  deltaPMmHg: number,
  viscosityRatio: number
): PoiseuilleResult {
  const safeR = Math.max(0.35, Math.min(2.5, radiusRatio));
  const safeV = Math.max(0.4, Math.min(2.5, viscosityRatio));
  const safeP = Math.max(20, Math.min(180, deltaPMmHg));

  const resistanceRatio = safeV / Math.pow(safeR, 4);
  const flowRatio = (safeP / 90) / resistanceRatio;
  const areaRatio = Math.pow(safeR, 2);
  const velocityRatio = flowRatio / areaRatio;
  const flowMlMin = Math.round(flowRatio * 5000);

  let interpretation = 'Normal resting arteriolar tone and viscosity (baseline flow = 5.0 L/min).';
  if (safeR <= 0.55) {
    interpretation = `Severe constriction (${safeR.toFixed(2)}× radius): Resistance jumps ${resistanceRatio.toFixed(1)}× by 1/r⁴, slashing flow!`;
  } else if (safeR >= 1.45) {
    interpretation = `Marked vasodilation (${safeR.toFixed(2)}× radius): Resistance plunges to ${resistanceRatio.toFixed(2)}×, surging downstream blood flow.`;
  } else if (safeV >= 1.45) {
    interpretation = `High hematocrit / viscosity (${safeV.toFixed(2)}× η): Resistance climbs linearly, raising cardiac afterload.`;
  } else if (safeP <= 60) {
    interpretation = `Low driving pressure gradient (ΔP ${safeP} mmHg): Flow falls proportionally unless arterioles dilate to cut R.`;
  }

  return {
    radiusRatio: Number(safeR.toFixed(2)),
    deltaPMmHg: safeP,
    viscosityRatio: Number(safeV.toFixed(2)),
    resistanceRatio: Number(resistanceRatio.toFixed(4)),
    flowRatio: Number(flowRatio.toFixed(4)),
    areaRatio: Number(areaRatio.toFixed(2)),
    velocityRatio: Number(velocityRatio.toFixed(4)),
    flowMlMin,
    interpretation,
  };
}

export interface VascularBedSegment {
  id: 'aorta' | 'arteries' | 'arterioles' | 'capillaries' | 'venules' | 'veins';
  label: string;
  meanPressureMmHg: number;
  totalAreaCm2: number;
  velocityCmS: number;
  volumeSharePct: number;
  primaryRole: string;
}

export const VASCULAR_BED_PROFILES: VascularBedSegment[] = [
  {
    id: 'aorta',
    label: 'Aorta',
    meanPressureMmHg: 95,
    totalAreaCm2: 4.5,
    velocityCmS: 33,
    volumeSharePct: 3,
    primaryRole: 'Elastic Windkessel reservoir: expands in systole and recoils in diastole to smooth pulsatile ejection.',
  },
  {
    id: 'arteries',
    label: 'Arteries',
    meanPressureMmHg: 90,
    totalAreaCm2: 20,
    velocityCmS: 14,
    volumeSharePct: 8,
    primaryRole: 'Low-resistance thick-walled conduits delivering high pressure rapidly to organs.',
  },
  {
    id: 'arterioles',
    label: 'Arterioles',
    meanPressureMmHg: 52,
    totalAreaCm2: 40,
    velocityCmS: 4.5,
    volumeSharePct: 4,
    primaryRole: 'Main TPR Control Valves! Steepest pressure drop happens here because smooth muscle tunes radius (R ∝ 1/r⁴).',
  },
  {
    id: 'capillaries',
    label: 'Capillaries',
    meanPressureMmHg: 25,
    totalAreaCm2: 4500,
    velocityCmS: 0.05,
    volumeSharePct: 5,
    primaryRole: 'Highest total cross-sectional area → SLOWEST velocity (v = Q/A) so O₂, nutrients, & Starling fluid can exchange!',
  },
  {
    id: 'venules',
    label: 'Venules',
    meanPressureMmHg: 14,
    totalAreaCm2: 250,
    velocityCmS: 0.5,
    volumeSharePct: 12,
    primaryRole: 'Low-pressure post-capillary collectors where fluid re-absorption and leukocyte transmigration occur.',
  },
  {
    id: 'veins',
    label: 'Veins / Venae Cavae',
    meanPressureMmHg: 4,
    totalAreaCm2: 40,
    velocityCmS: 10,
    volumeSharePct: 68,
    primaryRole: 'High-compliance Capacitance Reservoir holding ~65–70% of blood volume; α1 venoconstriction mobilizes stressed volume (P_msf↑).',
  },
];

// =========================================================================
// STEP 4: REGULATION OF BLOOD FLOW (ORGANS, BARORECEPTORS, RAAS VS ANP)
// =========================================================================

export interface OrganAutoregulationMeta {
  id: 'heart' | 'brain' | 'muscle' | 'kidney' | 'skin' | 'lungs';
  name: string;
  dominantControl: string;
  localMediators: string;
  hypoxiaResponse: 'vasodilation' | 'vasoconstriction';
  mechanism: string;
  step1Pearl: string;
}

export const ORGAN_AUTOREGULATION_LIST: OrganAutoregulationMeta[] = [
  {
    id: 'heart',
    name: 'Heart (Coronaries)',
    dominantControl: 'Local Metabolic Autoregulation',
    localMediators: 'Adenosine, NO, CO₂, ↑H⁺, ↓O₂',
    hypoxiaResponse: 'vasodilation',
    mechanism: 'Because resting LV extracts ~75% of delivered O₂, higher demand or hypoxia immediately triggers Adenosine + NO vasodilation (Poiseuille r⁴).',
    step1Pearl: 'Dipyridamole & Regadenoson block adenosine breakdown/stimulate A2A — causing coronary steal in fixed CAD!',
  },
  {
    id: 'brain',
    name: 'Brain (Cerebral)',
    dominantControl: 'Myogenic + CO₂ / pH Autoregulation',
    localMediators: 'PaCO₂ (↑CO₂ → pH↓ → dilation!), H⁺, Adenosine',
    hypoxiaResponse: 'vasodilation',
    mechanism: 'Maintains constant CBF across MAP ~60–150 mmHg. Hypercapnia potently dilates cerebral arterioles; hyperventilation drops PaCO₂ → constricts vessels.',
    step1Pearl: 'Therapeutic hyperventilation acutely lowers intracranial pressure by constricting cerebral arterioles (↓PaCO₂)!',
  },
  {
    id: 'muscle',
    name: 'Skeletal Muscle',
    dominantControl: 'Sympathetic α1 (Rest) → Local Metabolites (Exercise)',
    localMediators: 'Lactate, Adenosine, K⁺, CO₂, ↓O₂',
    hypoxiaResponse: 'vasodilation',
    mechanism: 'At rest sympathetic α1 dominates (sets TPR); during exercise local active hyperemia overrides α1 to dilate working muscle beds.',
    step1Pearl: 'Active hyperemia lowers total systemic TPR during dynamic running even as sympathetic nerves constrict inactive gut/kidneys!',
  },
  {
    id: 'kidney',
    name: 'Kidneys (Renal)',
    dominantControl: 'Myogenic + Tubuloglomerular Feedback (TGF)',
    localMediators: 'Prostaglandins (dilate afferent), Angiotensin II (constricts efferent)',
    hypoxiaResponse: 'vasodilation',
    mechanism: 'Autoregulates GFR across MAP ~80–180 mmHg so filtered load stays steady despite everyday BP swings.',
    step1Pearl: 'NSAIDs constrict the afferent arteriole (blocking PGE2) while ACEi dilates the efferent arteriole — crashing GFR when combined with dehydration!',
  },
  {
    id: 'skin',
    name: 'Skin (Thermoregulation)',
    dominantControl: 'Sympathetic Neural Control (Temperature > Metabolites)',
    localMediators: 'NE on α1 (cold constriction); ACh sweat glands / Bradykinin (heat dilation)',
    hypoxiaResponse: 'vasodilation',
    mechanism: 'Unlike heart and brain, skin blood flow is governed by hypothalamic body temperature regulation rather than local metabolic demand.',
    step1Pearl: 'In hemorrhagic shock, α1 skin constriction drops cutaneous perfusion sharply (cold, clammy skin) to defend brain & heart MAP.',
  },
  {
    id: 'lungs',
    name: 'Lungs (Pulmonary) — BOARD EXCEPTION',
    dominantControl: 'Hypoxic Pulmonary Vasoconstriction',
    localMediators: 'Low alveolar O₂ directly closes K⁺ channels / depolarizes smooth muscle',
    hypoxiaResponse: 'vasoconstriction',
    mechanism: 'OPPOSITE of every systemic bed! If an alveolus is poorly ventilated (hypoxic), local arterioles CONSTRICT to shunt blood toward well-oxygenated lung units (preserving V/Q matching).',
    step1Pearl: 'Chronic global alveolar hypoxia (COPD, high altitude, OSA) triggers diffuse pulmonary vasoconstriction → Pulmonary HTN → Cor Pulmonale!',
  },
];

export type BaroStateId = 'normal' | 'hypotension' | 'hypertension';

export interface BaroreceptorStateMeta {
  id: BaroStateId;
  label: string;
  triggerExample: string;
  mapMmHg: number;
  carotidCnIx: ArrowDir;
  aorticCnX: ArrowDir;
  sympatheticOut: ArrowDir;
  vagusOut: ArrowDir;
  hrDir: ArrowDir;
  contractilityDir: ArrowDir;
  tprDir: ArrowDir;
  venousToneDir: ArrowDir;
  summary: string;
}

export const BARORECEPTOR_STATES: Record<BaroStateId, BaroreceptorStateMeta> = {
  normal: {
    id: 'normal',
    label: 'Basal Rest (MAP ~93 mmHg)',
    triggerExample: 'Supine quiet rest: balanced tonic firing.',
    mapMmHg: 93,
    carotidCnIx: 'same',
    aorticCnX: 'same',
    sympatheticOut: 'same',
    vagusOut: 'same',
    hrDir: 'same',
    contractilityDir: 'same',
    tprDir: 'same',
    venousToneDir: 'same',
    summary: 'At MAP ~93 mmHg, carotid sinus (CN IX — senses both ↑ and ↓ BP) and aortic arch (CN X — senses primarily ↑ BP) send tonic stretch signals to the medullary NTS.',
  },
  hypotension: {
    id: 'hypotension',
    label: 'Acute BP Drop (Standing / Hemorrhage)',
    triggerExample: 'Sudden standing or blood loss drops MAP → 65 mmHg.',
    mapMmHg: 65,
    carotidCnIx: 'down',
    aorticCnX: 'down',
    sympatheticOut: 'up',
    vagusOut: 'down',
    hrDir: 'up',
    contractilityDir: 'up',
    tprDir: 'up',
    venousToneDir: 'up',
    summary: 'Less arterial stretch ↓ CN IX firing → NTS disinhibits RVLM sympathetic output and cuts vagal CN X → ↑HR, ↑inotropy, ↑TPR, and ↑venoconstriction restore MAP!',
  },
  hypertension: {
    id: 'hypertension',
    label: 'Acute BP Spike (Phenylephrine / HTN)',
    triggerExample: 'α1 vasoconstrictor bolus spikes MAP → 130 mmHg.',
    mapMmHg: 130,
    carotidCnIx: 'up',
    aorticCnX: 'up',
    sympatheticOut: 'down',
    vagusOut: 'up',
    hrDir: 'down',
    contractilityDir: 'down',
    tprDir: 'down',
    venousToneDir: 'down',
    summary: 'High arterial stretch ↑ CN IX & CN X firing → NTS stimulates Nucleus Ambiguus vagal output (↓HR — reflex bradycardia!) and dampens sympathetic vascular tone.',
  },
};

// =========================================================================
// STEP 7: JVP (VENOUS PRESSURE) WAVES & PATHOLOGIC PATTERNS
// =========================================================================

export type JvpWaveKey = 'a' | 'c' | 'x' | 'v' | 'y';

export interface JvpWaveMeta {
  key: JvpWaveKey;
  label: string;
  uCenter: number;
  raState: string;
  tricuspidState: string;
  ecgCorrelation: string;
  plainExplanation: string;
  classicPathology: string;
}

export const JVP_WAVE_DEFS: JvpWaveMeta[] = [
  {
    key: 'a',
    label: 'a Wave',
    uCenter: 0.06,
    raState: 'Atrial Contraction (Kick)',
    tricuspidState: 'Open',
    ecgCorrelation: 'Follows P wave (PR interval)',
    plainExplanation: 'Right Atrial contraction squeezes the final ~15–20% of blood into the RV, briefly raising venous pressure.',
    classicPathology: 'ABSENT in Atrial Fibrillation; Giant "Cannon a-wave" in Complete AV Block / VT (atrium contracts against a closed tricuspid valve).',
  },
  {
    key: 'c',
    label: 'c Wave',
    uCenter: 0.16,
    raState: 'Relaxing; Valve Bulges Up',
    tricuspidState: 'Just Closed (Isovol. Contraction)',
    ecgCorrelation: 'Right after QRS complex',
    plainExplanation: 'Sudden RV pressure surge at the start of systole bows the closed Tricuspid valve slightly backward into the Right Atrium.',
    classicPathology: 'Fuses into a giant "c-v" wave when the tricuspid valve leaks (Tricuspid Regurgitation).',
  },
  {
    key: 'x',
    label: 'x Descent',
    uCenter: 0.28,
    raState: 'Atrial Relaxation & Downward AV Ring Pull',
    tricuspidState: 'Closed',
    ecgCorrelation: 'ST segment',
    plainExplanation: 'Atrial pressure drops cleanly as the RA relaxes and RV ejection pulls the tricuspid ring downward.',
    classicPathology: 'Obliterated in Tricuspid Regurgitation; prominent steep x-descent in Cardiac Tamponade (impaired y descent!).',
  },
  {
    key: 'v',
    label: 'v Wave',
    uCenter: 0.49,
    raState: 'Passive Venous Filling',
    tricuspidState: 'Closed (about to open)',
    ecgCorrelation: 'Peaks just after T wave',
    plainExplanation: 'Venae cavae blood steadily fills the sealed Right Atrium while the Tricuspid valve stays closed through systole.',
    classicPathology: 'Giant systolic v wave (c-v wave) in Tricuspid Regurgitation (or LA v-wave in Mitral Regurgitation).',
  },
  {
    key: 'y',
    label: 'y Descent',
    uCenter: 0.63,
    raState: 'Rapid Passive Emptying Into RV',
    tricuspidState: 'Open',
    ecgCorrelation: 'Early TP segment (Diastole)',
    plainExplanation: 'Tricuspid valve snaps open as RV relaxes below RA pressure — draining RA blood swiftly into RV.',
    classicPathology: 'Rapid steep "y" descent in Constrictive Pericarditis; BLUNTED / absent "y" descent in Cardiac Tamponade or Tricuspid Stenosis.',
  },
];

export type JvpPatternId = 'normal' | 'afib' | 'cannon_a' | 'tr_cv' | 'constrictive_y';

export interface JvpPatternMeta {
  id: JvpPatternId;
  shortLabel: string;
  title: string;
  headlineRule: string;
  points: Array<{ u: number; mmHg: number; ecgMv: number }>;
}

function gaussian(u: number, center: number, sigma: number, amp: number): number {
  const d = u - center;
  return amp * Math.exp(-(d * d) / (2 * sigma * sigma));
}

function buildJvpPoints(id: JvpPatternId): Array<{ u: number; mmHg: number; ecgMv: number }> {
  const pts: Array<{ u: number; mmHg: number; ecgMv: number }> = [];
  for (let i = 0; i <= 140; i++) {
    const u = i / 140;

    // Stylized Lead II ECG synchronized so P precedes a (~0.025), QRS precedes c (~0.12), T precedes v (~0.40)
    let ecgMv = 0;
    if (id !== 'afib') {
      ecgMv += gaussian(u, 0.03, 0.016, 0.16); // P wave
    } else {
      ecgMv += 0.035 * Math.sin(u * Math.PI * 34); // fibrillatory baseline
    }
    ecgMv -= gaussian(u, 0.115, 0.008, 0.14); // Q
    ecgMv += gaussian(u, 0.132, 0.009, 0.92); // R
    ecgMv -= gaussian(u, 0.15, 0.009, 0.22); // S
    ecgMv += gaussian(u, 0.37, 0.032, 0.24); // T

    let mmHg = 5.2;
    if (id === 'normal') {
      mmHg =
        5.0 +
        gaussian(u, 0.065, 0.028, 3.8) + // a
        gaussian(u, 0.165, 0.024, 2.3) - // c
        gaussian(u, 0.29, 0.048, 2.6) + // x
        gaussian(u, 0.49, 0.042, 3.0) - // v
        gaussian(u, 0.64, 0.05, 2.3); // y
    } else if (id === 'afib') {
      // No organized a wave!
      mmHg =
        5.1 +
        gaussian(u, 0.165, 0.025, 2.2) - // c
        gaussian(u, 0.29, 0.048, 2.1) + // x
        gaussian(u, 0.49, 0.044, 3.1) - // v
        gaussian(u, 0.64, 0.05, 2.2); // y
    } else if (id === 'cannon_a') {
      // Atrial contraction fires into closed tricuspid valve during systole (near u=0.22) + intermittent tall a
      mmHg =
        5.4 +
        gaussian(u, 0.065, 0.026, 2.2) +
        gaussian(u, 0.22, 0.03, 9.6) + // Huge Cannon a wave!
        gaussian(u, 0.49, 0.042, 2.8) -
        gaussian(u, 0.64, 0.05, 2.1);
    } else if (id === 'tr_cv') {
      // Systolic backflow obliterates x descent, creating giant c-v wave peaking across systole
      mmHg =
        6.0 +
        gaussian(u, 0.065, 0.028, 3.1) +
        gaussian(u, 0.34, 0.115, 8.6) - // Giant c-v plateau!
        gaussian(u, 0.64, 0.055, 2.6);
    } else {
      // Constrictive pericarditis: high mean JVP + steep deep y descent ("Friedreich sign" / dip-and-plateau)
      mmHg =
        9.4 +
        gaussian(u, 0.065, 0.026, 2.8) +
        gaussian(u, 0.165, 0.022, 1.9) -
        gaussian(u, 0.28, 0.042, 2.7) +
        gaussian(u, 0.48, 0.036, 3.1) -
        gaussian(u, 0.60, 0.038, 6.2); // Steep sharp y descent!
    }

    pts.push({
      u: Number(u.toFixed(3)),
      mmHg: Number(mmHg.toFixed(2)),
      ecgMv: Number(ecgMv.toFixed(3)),
    });
  }
  return pts;
}

export const JVP_PATTERNS: Record<JvpPatternId, JvpPatternMeta> = {
  normal: {
    id: 'normal',
    shortLabel: 'Normal (a-c-x-v-y)',
    title: 'Normal Jugular Venous Pulse (3 Peaks, 2 Descents)',
    headlineRule: 'Peak "a" exceeds peak "v" slightly; clear x-descent during systolic atrial relaxation and y-descent during early diastolic filling.',
    points: buildJvpPoints('normal'),
  },
  afib: {
    id: 'afib',
    shortLabel: 'Atrial Fib (No a)',
    title: 'Atrial Fibrillation — Absent "a" Wave',
    headlineRule: 'Disorganized atrial fibrillation abolishes coordinated atrial contraction → NO P wave on ECG and NO "a" wave on JVP!',
    points: buildJvpPoints('afib'),
  },
  cannon_a: {
    id: 'cannon_a',
    shortLabel: '3° Block (Cannon a)',
    title: 'AV Dissociation / Complete Heart Block — Cannon "a" Waves',
    headlineRule: 'Atrium intermittently contracts against a CLOSED Tricuspid Valve during RV systole, blasting tall irregular cannon spikes up the neck.',
    points: buildJvpPoints('cannon_a'),
  },
  tr_cv: {
    id: 'tr_cv',
    shortLabel: 'Tricuspid Regurg (c-v)',
    title: 'Severe Tricuspid Regurgitation — Giant Systolic "c-v" Wave',
    headlineRule: 'Blood pours backward from RV into RA throughout systole — erasing the normal x-descent into one giant broad c-v mound.',
    points: buildJvpPoints('tr_cv'),
  },
  constrictive_y: {
    id: 'constrictive_y',
    shortLabel: 'Constriction (Steep y)',
    title: 'Constrictive Pericarditis — Elevated JVP + Steep "y" Descent',
    headlineRule: 'Rapid early diastolic rush ends abruptly against a rigid pericardial shell → sharp deep y descent (vs blunted y in Tamponade!).',
    points: buildJvpPoints('constrictive_y'),
  },
};
