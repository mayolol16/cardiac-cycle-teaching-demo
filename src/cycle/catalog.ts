import { CycleConditionId, CyclePhaseId } from './types';

export interface PhaseMeta {
  id: CyclePhaseId;
  stepNumber: number;
  name: string;
  shortLabel: string;
  period: 'Diastole' | 'Systole';
  ecgCorrelation: string;
  mitralState: 'Open' | 'Closed';
  aorticState: 'Open' | 'Closed';
  heartSounds: string;
  jvpWave: string;
  pressureRule: string;
  keyTakeaway: string;
}

export const PHASE_CATALOG: Record<CyclePhaseId, PhaseMeta> = {
  atrial_systole: {
    id: 'atrial_systole',
    stepNumber: 1,
    name: 'Atrial Systole ("Atrial Kick")',
    shortLabel: 'Atrial Systole',
    period: 'Diastole',
    ecgCorrelation: 'Follows P wave (PR interval)',
    mitralState: 'Open',
    aorticState: 'Closed',
    heartSounds: 'S4 (audible if LV is stiff / hypertrophied)',
    jvpWave: 'a wave (atrial contraction)',
    pressureRule: 'LA pressure peaks slightly above LV EDP to push final ~15–20% into LV (reaching EDV).',
    keyTakeaway:
      'Active atrial contraction tops off End-Diastolic Volume (EDV). Lost in Atrial Fibrillation; exaggerated with S4 in stiff hearts.',
  },
  isovolumetric_contraction: {
    id: 'isovolumetric_contraction',
    stepNumber: 2,
    name: 'Isovolumetric Contraction',
    shortLabel: 'Isovol. Contraction',
    period: 'Systole',
    ecgCorrelation: 'Triggered by QRS complex',
    mitralState: 'Closed',
    aorticState: 'Closed',
    heartSounds: 'S1 ("LUB" — Mitral & Tricuspid closure)',
    jvpWave: 'c wave (RV contraction bulges tricuspid valve into RA)',
    pressureRule: 'LV pressure > LA pressure (closes Mitral) while still < Aortic DBP (Aortic closed).',
    keyTakeaway:
      'All four valves are closed, so LV pressure skyrockets vertically on the PV loop at constant EDV — until LV exceeds Aortic diastolic pressure.',
  },
  rapid_ejection: {
    id: 'rapid_ejection',
    stepNumber: 3,
    name: 'Rapid Ventricular Ejection',
    shortLabel: 'Rapid Ejection',
    period: 'Systole',
    ecgCorrelation: 'ST segment',
    mitralState: 'Closed',
    aorticState: 'Open',
    heartSounds: 'Silent normally (AS/MR systolic murmurs peak here)',
    jvpWave: 'x descent (atrial relaxation & downward AV ring pull)',
    pressureRule: 'LV pressure > Aortic pressure; aortic valve snaps open and blood surges into the aorta.',
    keyTakeaway:
      'Peak LV and Aortic systolic pressures are reached as ~70% of Stroke Volume is ejected rapidly. LA refills passively behind closed mitral valve.',
  },
  reduced_ejection: {
    id: 'reduced_ejection',
    stepNumber: 4,
    name: 'Reduced Ventricular Ejection',
    shortLabel: 'Reduced Ejection',
    period: 'Systole',
    ecgCorrelation: 'T wave (ventricular repolarization)',
    mitralState: 'Closed',
    aorticState: 'Open',
    heartSounds: 'Silent normally (flow slows as repolarization begins)',
    jvpWave: 'Early v wave rise (venous return fills RA/LA)',
    pressureRule: 'LV pressure begins dropping below Aortic pressure, though forward blood momentum keeps Aortic valve open briefly.',
    keyTakeaway:
      'Outflow slows as ventricular repolarization (T wave) occurs until forward momentum ceases and aortic pressure snaps the aortic valve shut.',
  },
  isovolumetric_relaxation: {
    id: 'isovolumetric_relaxation',
    stepNumber: 5,
    name: 'Isovolumetric Relaxation',
    shortLabel: 'Isovol. Relaxation',
    period: 'Diastole',
    ecgCorrelation: 'After T wave (isoelectric baseline)',
    mitralState: 'Closed',
    aorticState: 'Closed',
    heartSounds: 'S2 ("DUB" — Aortic & Pulmonic closure + Dicrotic Notch)',
    jvpWave: 'v wave peak (LA/RA pressure peaks right before AV valve opens)',
    pressureRule: 'Aortic valve slams shut (dicrotic notch); LV pressure plummets from ~100 mmHg toward <10 mmHg at constant ESV.',
    keyTakeaway:
      'All four valves are closed again while LV relaxes vertically down the left side of the PV loop at constant End-Systolic Volume (ESV).',
  },
  rapid_filling: {
    id: 'rapid_filling',
    stepNumber: 6,
    name: 'Rapid Passive Filling',
    shortLabel: 'Rapid Filling',
    period: 'Diastole',
    ecgCorrelation: 'TP segment (diastole)',
    mitralState: 'Open',
    aorticState: 'Closed',
    heartSounds: 'S3 (rapid blood deceleration into dilated/compliant LV)',
    jvpWave: 'y descent (rapid atrial emptying into ventricle)',
    pressureRule: 'LV pressure drops below LA pressure → Mitral valve opens → passive blood rushes into LV.',
    keyTakeaway:
      'Opening of the mitral valve drops LA pressure (y descent) and fills ~80% of the ventricle passively.',
  },
  reduced_filling: {
    id: 'reduced_filling',
    stepNumber: 7,
    name: 'Reduced Filling (Diastasis)',
    shortLabel: 'Diastasis',
    period: 'Diastole',
    ecgCorrelation: 'Late TP segment before next P wave',
    mitralState: 'Open',
    aorticState: 'Closed',
    heartSounds: 'Silent normally (diastolic rumble persists in Mitral Stenosis)',
    jvpWave: 'Gradual rise toward baseline',
    pressureRule: 'LA and LV pressures equalize near low diastolic baseline as passive filling slows.',
    keyTakeaway:
      'The longest phase at rest — and the first phase squeezed short when heart rate rises (tachycardia compromises diastolic filling time).',
  },
};

export interface CycleConditionMeta {
  id: CycleConditionId;
  name: string;
  shortName: string;
  category: 'Normal' | 'Valvular' | 'Heart Failure' | 'Hemodynamic Shift';
  urgencyLabel: string;
  murmurDescription: string;
  pvLoopEffect: string;
  keyFindings: string[];
  clinicalPearl: string;
}

export const CYCLE_CONDITION_CATALOG: Record<CycleConditionId, CycleConditionMeta> = {
  normal: {
    id: 'normal',
    name: 'Normal Cardiac Cycle',
    shortName: 'Normal Cycle',
    category: 'Normal',
    urgencyLabel: 'Physiologic Baseline',
    murmurDescription: 'Crisp S1 ("LUB") and S2 ("DUB") with quiet systolic and diastolic intervals.',
    pvLoopEffect: 'Balanced loop: EDV ~120 mL, ESV ~50 mL, SV ~70 mL, EF ~58%, BP ~120/80 mmHg.',
    keyFindings: [
      'Vertical isovolumetric contraction & relaxation segments (true constant EDV and ESV)',
      'Minimal LV-to-Aortic systolic gradient (<5 mmHg); Aortic dicrotic notch at S2',
      'LA a, c, and v waves stay under ~12 mmHg',
    ],
    clinicalPearl:
      'Always anchor on valve crossovers: Mitral closes when LV > LA (S1), Aortic opens when LV > Aorta, Aortic closes at dicrotic notch (S2), Mitral opens when LV < LA.',
  },
  aortic_stenosis: {
    id: 'aortic_stenosis',
    name: 'Aortic Stenosis (Severe)',
    shortName: 'Aortic Stenosis',
    category: 'Valvular',
    urgencyLabel: 'High Afterload Obstruction',
    murmurDescription: 'Harsh systolic crescendo-decrescendo (diamond-shaped) murmur + S4 gallop.',
    pvLoopEffect: 'Tall, narrow PV loop: LV systolic pressure spikes (165–185 mmHg) far above Aortic systolic pressure (~105–115 mmHg), raising ESV and reducing SV.',
    keyFindings: [
      'Large systolic pressure gradient (LV peak >> Aortic peak, ≥45 mmHg)',
      'Crescendo-decrescendo systolic ejection murmur peaking mid-systole',
      'Stiff hypertrophied LV creates a prominent S4 during atrial systole',
    ],
    clinicalPearl:
      'Notice on the Wiggers diagram how LV pressure towers above Aortic pressure throughout ejection — the narrowed aortic orifice acts like severe internal afterload.',
  },
  mitral_regurgitation: {
    id: 'mitral_regurgitation',
    name: 'Mitral Regurgitation',
    shortName: 'Mitral Regurgitation',
    category: 'Valvular',
    urgencyLabel: 'Volume Overload',
    murmurDescription: 'Holosystolic (pansystolic) blowing murmur from S1 to S2 + S3 gallop.',
    pvLoopEffect: 'Wide loop with NO true vertical isovolumetric contraction (blood leaks backward into LA immediately); lower ESV and elevated EDV.',
    keyFindings: [
      'Loss of vertical isovolumetric contraction — LV volume drops immediately as LV contracts',
      'Giant LA "v wave" during systole as blood regurgitates backward into the left atrium',
      'Holosystolic murmur spanning evenly from S1 through S2 + S3 during rapid filling',
    ],
    clinicalPearl:
      'Look straight at the LA pressure trace (teal) and the PV loop right corner: the giant systolic v wave and leaning left-upward IVC corner are classic MR.',
  },
  aortic_regurgitation: {
    id: 'aortic_regurgitation',
    name: 'Aortic Regurgitation',
    shortName: 'Aortic Regurgitation',
    category: 'Valvular',
    urgencyLabel: 'Wide Pulse Pressure',
    murmurDescription: 'Early diastolic decrescendo blowing murmur right after S2.',
    pvLoopEffect: 'Wide, shifted-right PV loop with NO true vertical isovolumetric relaxation (blood leaks back from Aorta into LV immediately after S2); huge EDV and SV.',
    keyFindings: [
      'Wide pulse pressure (high SBP ~150+ and very low DBP ~45–50 mmHg, steep aortic runoff)',
      'Loss of vertical isovolumetric relaxation — LV volume starts climbing immediately after S2',
      'Early diastolic decrescendo murmur mirroring the falling Aortic-to-LV pressure gradient',
    ],
    clinicalPearl:
      'Why does Aortic diastolic pressure plunge so fast? Because blood drains both forward into arteries AND backward through the leaky aortic valve!',
  },
  mitral_stenosis: {
    id: 'mitral_stenosis',
    name: 'Mitral Stenosis',
    shortName: 'Mitral Stenosis',
    category: 'Valvular',
    urgencyLabel: 'LA Pressure Overload',
    murmurDescription: 'Opening snap (OS) right after S2 followed by a low-pitched diastolic rumble.',
    pvLoopEffect: 'Shifted left and smaller (reduced EDV ~85–92 mL and smaller SV) because blood struggles to cross the narrowed mitral orifice.',
    keyFindings: [
      'Persistently elevated LA pressure (20–28 mmHg) creating a wide diastolic LA > LV pressure gradient',
      'Normal or small LV EDV (underfilled LV despite high LA pressure)',
      'Opening snap after S2 followed by a diastolic decrescendo-crescendo rumble',
    ],
    clinicalPearl:
      'Mitral Stenosis is the classic exception where preload INTO the LV is low (small EDV) even though LA pressure and pulmonary venous pressures are dangerously high!',
  },
  hfref: {
    id: 'hfref',
    name: 'Systolic Heart Failure (HFrEF)',
    shortName: 'Systolic HF (HFrEF)',
    category: 'Heart Failure',
    urgencyLabel: 'Reduced Contractility',
    murmurDescription: 'Prominent S3 gallop ("Kentucky") during rapid passive filling.',
    pvLoopEffect: 'Flattened ESPVR slope, shifted far right: markedly elevated ESV (~85–95 mL), dilated EDV (~150+ mL), reduced SV and low EF (<45%).',
    keyFindings: [
      'Low Ejection Fraction (EF < 45%) with high End-Systolic Volume (ESV)',
      'Dilated LV (high EDV) and depressed LV systolic peak pressure',
      'Prominent S3 sound in rapid filling as blood hits a dilated, volume-overloaded ventricle',
    ],
    clinicalPearl:
      'Decreased contractility flattens the ESPVR line — the heart cannot squeeze down to normal ESV, leaving extra blood behind every beat.',
  },
  hfpef: {
    id: 'hfpef',
    name: 'Diastolic Heart Failure (HFpEF)',
    shortName: 'Diastolic HF (HFpEF)',
    category: 'Heart Failure',
    urgencyLabel: 'Stiff Ventricle',
    murmurDescription: 'Prominent S4 gallop ("Tennessee") during late atrial systole.',
    pvLoopEffect: 'Steep upward-shifted EDPVR curve: small/normal EDV (~95–105 mL) with markedly elevated LV End-Diastolic Pressure (>18 mmHg) and preserved EF (>55%).',
    keyFindings: [
      'Preserved Ejection Fraction (EF ≥ 55%) despite symptomatic high filling pressures',
      'Steep diastolic EDPVR curve — small volume increases drive huge LV EDP & LA a-wave spikes',
      'Prominent S4 gallop as the atrium slams blood against a stiff, noncompliant ventricle',
    ],
    clinicalPearl:
      'Compare HFrEF vs HFpEF on the PV loop: HFrEF shifts right with a flat ESPVR (low EF + S3); HFpEF shifts upward on a steep EDPVR (preserved EF + high EDP + S4).',
  },
  high_preload: {
    id: 'high_preload',
    name: 'Increased Preload (Frank-Starling)',
    shortName: 'High Preload',
    category: 'Hemodynamic Shift',
    urgencyLabel: 'Physiologic Adaptation',
    murmurDescription: 'Normal S1 & S2 (possible flow S3 if severe volume load).',
    pvLoopEffect: 'Loop widens rightward along the EDPVR: EDV increases substantially while ESV stays nearly unchanged, boosting Stroke Volume (Frank-Starling mechanism).',
    keyFindings: [
      'Increased End-Diastolic Volume (EDV > 140 mL) and higher Stroke Volume',
      'Minimal change in End-Systolic Volume (ESV) because contractility & afterload are unchanged',
      'Wider PV loop (higher Stroke Work)',
    ],
    clinicalPearl:
      'Think "EDV goes up, ESV stays put": increased venous return stretches sarcomeres and increases Stroke Volume on the very next beat.',
  },
  high_afterload: {
    id: 'high_afterload',
    name: 'Increased Afterload (Hypertension)',
    shortName: 'High Afterload',
    category: 'Hemodynamic Shift',
    urgencyLabel: 'Pressure Overload',
    murmurDescription: 'Loud A2 component of S2 due to high aortic closing pressure.',
    pvLoopEffect: 'Loop becomes taller and narrower: aortic valve opens & closes at higher pressures (~155/100 mmHg), leaving a higher ESV and lower SV.',
    keyFindings: [
      'Elevated Aortic & LV systolic and diastolic pressures (SBP > 145 mmHg, DBP > 92 mmHg)',
      'Higher End-Systolic Volume (ESV) and reduced Stroke Volume (narrower PV loop)',
      'Isovolumetric contraction extends higher before aortic valve can open',
    ],
    clinicalPearl:
      'Higher arterial resistance forces the LV to generate more pressure before opening the aortic valve, leaving more volume behind (ESV↑, SV↓).',
  },
  high_contractility: {
    id: 'high_contractility',
    name: 'Increased Contractility (Sympathetic / Inotrope)',
    shortName: 'High Contractility',
    category: 'Hemodynamic Shift',
    urgencyLabel: 'Hyperdynamic',
    murmurDescription: 'Crisp, loud S1 with rapid systolic ejection.',
    pvLoopEffect: 'Steeper ESPVR slope shifts the left border leftward: ESV drops sharply (~30–36 mL), boosting Stroke Volume and Ejection Fraction (>68%).',
    keyFindings: [
      'Markedly decreased End-Systolic Volume (ESV < 38 mL) and high Ejection Fraction (>68%)',
      'Faster pressure rise (steep dP/dt) and higher Stroke Volume',
      'Increased Pulse Pressure from vigorous ejection',
    ],
    clinicalPearl:
      'Positive inotropes (norepinephrine, dobutamine, exercise) steepen ESPVR so the LV squeezes down to a much smaller ESV.',
  },
};
