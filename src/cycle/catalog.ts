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

export interface DefinedChangeItem {
  label: string;
  value: string;
  direction: 'up' | 'down' | 'same' | 'special';
}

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
  whatIsHappening: string;
  figureItOut: {
    question: string;
    choices: string[];
    correctIndex: number;
    explanation: string;
  };
  definedChanges: DefinedChangeItem[];
  memoryHook: {
    title: string;
    mnemonic: string;
    visualStory: string;
  };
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
    whatIsHappening:
      'All four valves open crisply and close completely along pressure crossovers. During Isovolumetric Contraction and Relaxation every valve is sealed shut, keeping volume vertical on the PV loop.',
    figureItOut: {
      question: 'Which pressure rule closes the Mitral Valve (producing S1) at End-Diastolic Volume?',
      choices: [
        'LV pressure rises above LA pressure as depolarization triggers systole',
        'Aortic pressure rises above LV pressure at the end of ejection',
        'LA pressure rises above LV pressure right after Ventricular Relaxation',
        'RA pressure exceeds Pulmonary Artery pressure during diastasis',
      ],
      correctIndex: 0,
      explanation: 'Valves are strictly passive one-way flaps driven by pressure gradients: when LV > LA, mitral leaflets snap shut (S1).',
    },
    definedChanges: [
      { label: 'Preload (EDV)', value: '~120 mL (Normal baseline filling)', direction: 'same' },
      { label: 'Afterload (LV Peak)', value: '~120/80 mmHg (≤5 mmHg Ao gradient)', direction: 'same' },
      { label: 'ESV & Stroke Volume', value: 'ESV ~50 mL · SV ~70 mL · EF ~58%', direction: 'same' },
      { label: 'PV Loop Geometry', value: 'Crisp box with vertical IVC (right) & IVR (left)', direction: 'same' },
      { label: 'LA / JVP Trace', value: 'Balanced a, c, v waves (<12 mmHg)', direction: 'same' },
      { label: 'Heart Sounds', value: 'S1 ("Lub" MVC) and S2 ("Dub" AVC)', direction: 'same' },
    ],
    memoryHook: {
      title: 'The Passive Doors Rule',
      mnemonic: 'Blood only moves High → Low; valves slam shut when flow tries to reverse!',
      visualStory: 'Picture two saloon doors (Mitral on the left-bottom, Aortic on the top) pinned flat whenever pressures cross, creating vertical walls on the PV rectangle.',
    },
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
    whatIsHappening:
      'Calcified or bicuspid aortic valve leaflets barely open, forcing the LV to generate massive systolic pressure (~170+ mmHg) to push blood through a pinhole orifice into a low-pressure aorta (~105 mmHg).',
    figureItOut: {
      question: 'Because the LV struggles against fixed outflow resistance across a tight aortic valve, how does its PV loop reshape?',
      choices: [
        'Loop shoots TALLER (high LV peak) and NARROWER (higher ESV, smaller SV) with a huge LV-to-Aorta pressure gap',
        'Loop becomes wide and short with loss of vertical isovolumetric relaxation',
        'Aortic pressure spikes above 180 mmHg while LV peak drops below 90 mmHg',
        'Left atrial pressure generates giant systolic v-waves above 45 mmHg',
      ],
      correctIndex: 0,
      explanation: 'Valvular outflow obstruction acts like extreme internal afterload: peak LV pressure skyrockets far above aortic pressure while systole stops early along ESPVR (↑ESV, ↓SV).',
    },
    definedChanges: [
      { label: 'LV Systolic Peak', value: 'Spikes markedly (165–185 mmHg vs Ao ~110)', direction: 'up' },
      { label: 'ESV & Stroke Volume', value: '↑ ESV · ↓ SV (narrower ejection width)', direction: 'down' },
      { label: 'Pulse Pressure', value: 'Narrowed · "Pulsus parvus et tardus" upstroke', direction: 'down' },
      { label: 'PV Loop Shape', value: 'Tall & skinny (sky-high roof, pinched width)', direction: 'special' },
      { label: 'Remodeling (Laplace)', value: 'Concentric LVH (thick wall h) → stiff LV', direction: 'up' },
      { label: 'Murmur & Extra Sound', value: 'Crescendo-decrescendo systolic murmur + S4', direction: 'special' },
    ],
    memoryHook: {
      title: 'Thumb Over the Garden Hose',
      mnemonic: 'Tight Aortic Nozzle → Sky-High LV Pressure, Narrow Trickle Out, Stiff Concentric S4',
      visualStory: 'Picture putting your thumb over a garden hose: pressure behind the thumb explodes upward (tall LV loop & Wiggers peak), while the stream coming out is weak and delayed (SAD symptoms + narrow loop).',
    },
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
    whatIsHappening:
      'The mitral valve fails to seal during systole. The instant the LV begins squeezing, blood escapes backward into the low-pressure left atrium instead of waiting for aortic valve opening!',
    figureItOut: {
      question: 'If blood immediately leaks out of the LV into the LA as soon as systole starts, what happens to vertical Isovolumetric Contraction (IVC) and LA pressure?',
      choices: [
        'True IVC vanishes (LV volume drops immediately as pressure rises), ESV shrinks low, and LA surges with a giant systolic v-wave',
        'IVC stretches vertically to 190 mmHg before any volume leaves the LV',
        'Aortic diastolic pressure plunges to 40 mmHg while LA pressure falls flat',
        'LV End-Diastolic Volume shrinks to 85 mL because no blood enters the atrium',
      ],
      correctIndex: 0,
      explanation: 'Because blood exits backward into the LA during contraction, LV volume cannot stay constant (IVC tilts inward!), total LV stroke volume empties down to a small ESV, and the LA gets blasted by a huge systolic v-wave.',
    },
    definedChanges: [
      { label: 'EDV (Preload)', value: '↑↑ Expanded (LA dumps extra blood back next diastole)', direction: 'up' },
      { label: 'End-Systolic Volume', value: '↓ Lower (LV easily empties into low-pressure LA)', direction: 'down' },
      { label: 'Isovolumetric Contraction', value: 'LOST — right vertical wall leans leftward immediately', direction: 'special' },
      { label: 'PV Loop Shape', value: 'Wide & tilted-right without vertical IVC corner', direction: 'special' },
      { label: 'Wiggers LA Trace', value: 'Giant systolic "v wave" surging during ejection', direction: 'up' },
      { label: 'Murmur & Extra Sound', value: 'Holosystolic blowing murmur (S1 → S2) + S3', direction: 'special' },
    ],
    memoryHook: {
      title: 'Two Exits at Systole = Leaky Back Door',
      mnemonic: 'No Vertical IVC + Giant LA v-Wave + Holosystolic Blowing = Mitral Regurg',
      visualStory: 'Imagine squeezing a water bottle whose back cap popped off: water squirts out immediately (zero IVC pressure build!) straight into the atrium (giant systolic v-wave) while overfilling the next cycle (EDV↑, S3).',
    },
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
    whatIsHappening:
      'The aortic valve cannot close cleanly after S2. The moment the LV tries to relax in diastole, high-pressure aortic blood pours backward into the LV from BOTH diastole and systole!',
    figureItOut: {
      question: 'When aortic blood leaks continuously backward into the LV right after S2, which two signature signs appear on the PV loop and Wiggers pressure curves?',
      choices: [
        'True Isovolumetric Relaxation disappears (LV volume climbs while relaxing) and Pulse Pressure becomes WIDE (high SBP, plunging DBP)',
        'True Isovolumetric Contraction disappears while Pulse Pressure becomes razor narrow',
        'LV EDV shrinks to 85 mL and aortic diastolic pressure stays pinned above 100 mmHg',
        'LA pressure towers above 30 mmHg throughout diastole with a tall peak a-wave',
      ],
      correctIndex: 0,
      explanation: 'Backflow from the aorta prevents constant-volume relaxation (tilted left IVR wall!), swells LV EDV enormously (ECCENTRIC hypertrophy), and drains aortic DBP down while huge SV boosts SBP → Bounding Water-Hammer pulses!',
    },
    definedChanges: [
      { label: 'EDV & Stroke Volume', value: '↑↑ Massive EDV & SV (eccentric volume overload)', direction: 'up' },
      { label: 'Aortic DBP & Pulse Press.', value: '↓↓ Diastolic runoff → HUGE Pulse Pressure (150/45)', direction: 'special' },
      { label: 'Isovolumetric Relaxation', value: 'LOST — left loop wall tilts rightward right after S2', direction: 'special' },
      { label: 'PV Loop Shape', value: 'Giant wide loop shifted far right (no vertical IVR)', direction: 'special' },
      { label: 'Dicrotic Notch', value: 'Blunted/absent (leaky valve fails to bounce blood)', direction: 'down' },
      { label: 'Murmur & Exam Clues', value: 'Early diastolic decrescendo + water-hammer bounding pulses', direction: 'special' },
    ],
    memoryHook: {
      title: 'Two-Way Drain in Diastole',
      mnemonic: 'AR Leaks Right After S2 → Lost Left Wall (IVR), Huge Right Shift, Wide Pulse Pressure',
      visualStory: 'Because the aorta drains forward AND backward simultaneously during diastole, aortic pressure plummets like a leaky bathtub (DBP↓), swelling the LV huge so the next beat booms like a water hammer (SBP↑).',
    },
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
    whatIsHappening:
      'Fibrotic or rheumatic fusion locks the mitral valve leaflets into a narrow funnel. Blood dams up upstream inside the Left Atrium and lungs while only a trickle reaches the LV during diastole.',
    figureItOut: {
      question: 'What paradoxical split occurs between Left Atrial Pressure and LV End-Diastolic Volume (EDV) in Mitral Stenosis?',
      choices: [
        'LA pressure climbs severely high (causing pulmonary congestion) while LV EDV is SMALL (shifted-left PV loop)',
        'LV EDV dilates past 160 mL while LA pressure stays flat at 4 mmHg',
        'Aortic peak pressure climbs to 190 mmHg while SV doubles',
        'True Isovolumetric Contraction disappears as blood leaks back into the RA',
      ],
      correctIndex: 0,
      explanation: 'Mitral obstruction traps blood BEHIND the valve (LA pressure↑↑ → dyspnea, Afib risk) and starves preload INTO the LV (EDV↓, small shifted-left PV loop)!',
    },
    definedChanges: [
      { label: 'LA Pressure (Upstream)', value: '↑↑ Markedly elevated (20–28 mmHg → lung edema)', direction: 'up' },
      { label: 'LV EDV (Downstream Preload)', value: '↓ Reduced (~85–92 mL) — underfilled ventricle', direction: 'down' },
      { label: 'Stroke Volume & ESV', value: '↓ Smaller SV (pinched loop width)', direction: 'down' },
      { label: 'PV Loop Shape', value: 'Shifted LEFT & shrunk (normal ESPVR & EDPVR)', direction: 'special' },
      { label: 'Wiggers Diastolic Gap', value: 'Persistent wide LA > LV diastolic gradient', direction: 'up' },
      { label: 'Murmur & Extra Sound', value: 'Opening Snap (OS) after S2 → diastolic rumble', direction: 'special' },
    ],
    memoryHook: {
      title: 'Traffic Jam Behind a Tollbooth',
      mnemonic: 'MS = Jammed LA Highway (↑↑LA) + Empty LV Parking Lot (↓EDV, Mini Left Loop)',
      visualStory: 'Cars back up miles behind a narrow tollbooth (high LA & pulmonary pressures → hemoptysis/Afib), yet the road past the booth (the LV) stays nearly empty (small shifted-left PV loop)!',
    },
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
    whatIsHappening:
      'Weakened myocardium (ischemia, dilated cardiomyopathy) loses actin-myosin contractile force, flattening the ESPVR ceiling so the ventricle fails to empty down to a normal End-Systolic Volume.',
    figureItOut: {
      question: 'Because weak contractility flattens ESPVR and prevents complete emptying, how does the ventricle settle chronically on the PV Loop?',
      choices: [
        'Huge ↑ESV and dilated ↑EDV (Eccentric shift RIGHT) with reduced SV width and Ejection Fraction (<45%)',
        'Steep upward shift of EDPVR keeping EDV tiny and Ejection Fraction > 65%',
        'Shifted leftward tiny loop with normal contractility and high LA opening snap',
        'Sky-high systolic LV pressure reaching 185 mmHg with tiny ESV (~25 mL)',
      ],
      correctIndex: 0,
      explanation: 'Weak contractility leaves much more blood behind (ESV↑↑). Chronic RAAS fluid retention adds preload on top, dilating EDV far rightward — producing low EF and an S3 gallop!',
    },
    definedChanges: [
      { label: 'ESPVR Slope (Contractility)', value: '↓↓ Flattened downward (weak pump)', direction: 'down' },
      { label: 'ESV & EDV', value: '↑↑ High ESV (~90 mL) + Dilated EDV (~150 mL)', direction: 'up' },
      { label: 'Ejection Fraction & SV', value: '↓↓ EF < 45% · Reduced SV & LV peak pressure', direction: 'down' },
      { label: 'PV Loop Position', value: 'Shifted far RIGHT and shorter ("lazy dilated bag")', direction: 'special' },
      { label: 'Wiggers Signature', value: 'High LVEDP & elevated LA pressures', direction: 'up' },
      { label: 'Gallop Sound', value: 'S3 ("Ken-tuck-Y") — sloshing into dilated chamber', direction: 'special' },
    ],
    memoryHook: {
      title: 'Floppy Wet Sponge',
      mnemonic: 'HFrEF = Flat ESPVR → Fat Right-Shifted Bag → EF Drops → S3 Slosh',
      visualStory: 'Picture a stretched-out, weak water balloon that cannot squeeze down tight (↑ESV, flat ESPVR). Extra fluid stretches it even farther right (↑EDV), and incoming blood sloshes loudly at S3!',
    },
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
    whatIsHappening:
      'Chronic pressure overload or fibrosis leaves the LV wall thick and stiff (noncompliant). Although the muscle squeezes vigorously in systole, it resists stretching open during diastolic filling.',
    figureItOut: {
      question: 'If the LV is super stiff in diastole (steep EDPVR) yet squeezes normally in systole, how does its PV Loop look?',
      choices: [
        'Bottom filling border climbs STEEPLY UPWARD (high LVEDP at normal/small EDV) while EF stays Preserved (≥55%)',
        'Entire loop slides far rightward to EDV 170 mL with EF dropping below 30%',
        'Bottom filling border stays completely flat near 2 mmHg pressure up to 160 mL',
        'Both vertical isovolumetric walls lean sideways due to valve regurgitation',
      ],
      correctIndex: 0,
      explanation: 'Stiff muscle makes EDPVR curve shoot steeply upward — so even modest filling spikes LV End-Diastolic Pressure (>18 mmHg) and forces a booming atrial kick (S4), while normal ESPVR preserves EF!',
    },
    definedChanges: [
      { label: 'EDPVR (Diastolic Stiffness)', value: '↑↑ Steep upward curve (poor compliance)', direction: 'up' },
      { label: 'LV End-Diastolic Pressure', value: '↑↑ High (>18 mmHg) despite normal/small EDV', direction: 'up' },
      { label: 'Ejection Fraction', value: '↔ Preserved (EF ≥ 55%) — normal ESPVR squeeze', direction: 'same' },
      { label: 'PV Loop Bottom', value: 'Lifted UPWARD on filling floor; narrower total EDV', direction: 'special' },
      { label: 'Wiggers LA Trace', value: 'Prominent LA "a wave" kicking against stiff LV', direction: 'up' },
      { label: 'Gallop Sound', value: 'S4 ("Ten-nes-SEE") right before S1 (Atrial Kick)', direction: 'special' },
    ],
    memoryHook: {
      title: 'Trying to Blow Up a Bicycle Tire',
      mnemonic: 'HFpEF = Thick Stiff Wall → Steep Upward EDPVR → High Pressure, Normal EF → S4 Slam',
      visualStory: 'Unlike a floppy balloon (HFrEF), blowing even a tiny puff of air into a stiff bicycle inner tube spikes pressure sky-high (steep upward EDPVR floor) — making the atrium slam into an audible S4 wall!',
    },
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
    whatIsHappening:
      'Extra venous blood fills the LV further along its normal passive compliance curve (EDPVR), stretching sarcomeres toward optimal actin-myosin overlap with zero change in contractility or TPR.',
    figureItOut: {
      question: 'When only Preload increases (with unchanged afterload and contractility), which corner of the PV loop moves and why?',
      choices: [
        'Bottom-Right EDV moves RIGHT along EDPVR while Top-Left ESV stays nearly fixed → wider loop (↑SV)',
        'Top-Left ESV moves sharply left while EDV stays constant',
        'Top-Left ESV shifts far up and right to 180 mmHg, shrinking SV',
        'The entire loop translates upward on a steeper EDPVR curve with smaller EDV',
      ],
      correctIndex: 0,
      explanation: 'Pure preload stretches diastolic EDV rightward; since afterload (aortic pressure) and ESPVR haven’t changed, ejection stops at the same ESV, directly widening Stroke Volume!',
    },
    definedChanges: [
      { label: 'EDV (Bottom-Right)', value: '↑ Shifted rightward (>140 mL along EDPVR)', direction: 'up' },
      { label: 'ESV (Top-Left)', value: '↔ Minimal change (same ESPVR & afterload)', direction: 'same' },
      { label: 'Stroke Volume & Work', value: '↑ Wider PV loop & larger Stroke Work (Starling)', direction: 'up' },
      { label: 'Afterload & ESPVR', value: '↔ Intrinsic curves unchanged', direction: 'same' },
      { label: 'LA Filling Waves', value: 'Mild ↑ LA & diastolic pressure along EDPVR', direction: 'up' },
      { label: 'Heart Sounds', value: 'Normal S1/S2 (possible flow S3 if marked load)', direction: 'same' },
    ],
    memoryHook: {
      title: 'C-A-P Rule: "P" = Preload → Right (→)',
      mnemonic: 'Letter "P" has a belly pointing RIGHT → ↑Preload shifts loop RIGHT (↑EDV, ↔ESV, ↑SV)',
      visualStory: 'Match C-A-P with Left-Up-Right: P (Preload) bulges the right wall further right along EDPVR like pulling a slingshot farther back!',
    },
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
    whatIsHappening:
      'Systemic arteriolar constriction raises aortic diastolic and systolic blood pressures. The LV has to spend more force climbing to open the aortic valve and terminates ejection earlier along its ESPVR boundary.',
    figureItOut: {
      question: 'When systemic TPR rises acutely (High Afterload), what is the immediate shift in PV Loop height vs. width?',
      choices: [
        'Loop grows TALLER (higher peak systolic pressure) and NARROWER (ejection ends earlier along ESPVR → ↑ESV, ↓SV)',
        'Loop grows SHORTER and WIDER rightward (↓ESV, ↑SV)',
        'Loop shrinks downward and leftward with diastolic mitral gradient',
        'True Isovolumetric Contraction disappears as aortic valve leaks',
      ],
      correctIndex: 0,
      explanation: 'Higher aortic pressure raises the vertical roof of ejection and intersects the fixed ESPVR line at a larger ESV, trading width (SV↓) for pressure height!',
    },
    definedChanges: [
      { label: 'Aortic & LV Pressures', value: '↑↑ SBP > 145, DBP > 92 mmHg (tall loop)', direction: 'up' },
      { label: 'End-Systolic Volume', value: '↑ Increased (ejection halts sooner on ESPVR)', direction: 'up' },
      { label: 'Stroke Volume (Width)', value: '↓ Decreased acutely (narrower loop)', direction: 'down' },
      { label: 'PV Loop Geometry', value: 'Taller & Skinny rectangle', direction: 'special' },
      { label: 'Myocardial O₂ Demand', value: '↑↑ High systolic wall stress consumes O₂', direction: 'up' },
      { label: 'Heart Sounds', value: 'Snappy, loud A2 closure component of S2', direction: 'special' },
    ],
    memoryHook: {
      title: 'C-A-P Rule: "A" = Afterload → Up & Narrow (↑)',
      mnemonic: 'Letter "A" points straight UP to a sharp narrow tip → ↑Afterload stretches loop TALL & NARROW (↑LV Peak, ↑ESV, ↓SV)',
      visualStory: 'Look at the capital letter A: pointy tall peak rising up, narrow top — just like the LV straining to push against high aortic pressure while squeezing out less volume!',
    },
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
    whatIsHappening:
      'Sympathetic β1 stimulation (or positive inotropes) surges SR Ca²⁺ release (CICR) and myosin cross-bridge force. The ESPVR ceiling swings upward/steeper, letting the LV squeeze far more blood out every beat.',
    figureItOut: {
      question: 'How does steepening the ESPVR slope (+Contractility) shift the left border of the PV Loop and Ejection Fraction?',
      choices: [
        'Top-Left ESV shifts markedly LEFT (↓ESV) → wider SV & much higher EF (>68%) + steeper dP/dt',
        'Bottom-Right EDV shifts right while ESV climbs past 85 mL',
        'Aortic diastolic pressure plunges to 40 mmHg with loss of IVR',
        'EDPVR shifts steeply upward, raising LVEDP above 25 mmHg',
      ],
      correctIndex: 0,
      explanation: 'A steeper ESPVR lets the ventricle contract past its normal resting endpoint to a much smaller ESV (~30–35 mL), boosting Stroke Volume, Pulse Pressure, and Ejection Fraction!',
    },
    definedChanges: [
      { label: 'ESPVR Slope', value: '↑↑ Steeper upward/leftward boundary', direction: 'up' },
      { label: 'End-Systolic Volume', value: '↓↓ Decreased sharply (<38 mL)', direction: 'down' },
      { label: 'SV & Ejection Fraction', value: '↑↑ Wider loop + EF > 68% + ↑Pulse Pressure', direction: 'up' },
      { label: 'PV Loop Left Edge', value: 'Pushed strongly LEFTWARD + slightly taller peak', direction: 'special' },
      { label: 'Lusitropy (Relaxation)', value: 'Faster SERCA Ca²⁺ reuptake keeps EDP low', direction: 'up' },
      { label: 'Heart Sounds', value: 'Crisp, loud S1 from rapid systolic dP/dt', direction: 'special' },
    ],
    memoryHook: {
      title: 'C-A-P Rule: "C" = Contractility → Left (←)',
      mnemonic: 'Letter "C" curves/opens to the LEFT → ↑Contractility pulls left wall LEFTWARD (↓↓ESV, ↑SV, ↑EF)',
      visualStory: 'Picture C-A-P = Left-Up-Right: Contractility pulls the End-Systolic border left (wringing the sponge dry down to tiny ESV) while climbing a steeper ESPVR!',
    },
  },
};
