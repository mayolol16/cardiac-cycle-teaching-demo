export type MurmurId =
  | 'aortic_stenosis'
  | 'mitral_regurgitation'
  | 'tricuspid_regurgitation'
  | 'mitral_valve_prolapse'
  | 'hcm'
  | 'vsd'
  | 'aortic_regurgitation'
  | 'mitral_stenosis'
  | 'pda';

export type MurmurManeuverId =
  | 'baseline'
  | 'squatting'
  | 'valsalva'
  | 'handgrip'
  | 'inspiration'
  | 'amyl_nitrite';

export type ManeuverEffect = 'louder' | 'softer' | 'same' | 'earlier_louder' | 'later_softer';

export type ManeuverBucket = 'louder' | 'same' | 'softer';

export const PREDICTED_MANEUVER_IDS: MurmurManeuverId[] = [
  'squatting',
  'valsalva',
  'handgrip',
  'inspiration',
];

/** Maps fine-grained maneuver effects (including MVP click timing shifts) into 3 POGIL prediction buckets. */
export function bucketManeuverEffect(effect: ManeuverEffect): ManeuverBucket {
  if (effect === 'louder' || effect === 'earlier_louder') return 'louder';
  if (effect === 'softer' || effect === 'later_softer') return 'softer';
  return 'same';
}

export type AuscultationSiteId = 'aortic' | 'pulmonic' | 'erbs' | 'tricuspid' | 'mitral';

export type MurmurShape =
  | 'crescendo_decrescendo'
  | 'holosystolic'
  | 'late_systolic_click'
  | 'early_diastolic_decrescendo'
  | 'opening_snap_rumble'
  | 'continuous';

export interface MurmurManeuverMeta {
  id: MurmurManeuverId;
  label: string;
  shortLabel: string;
  physiologyShift: string;
  memoryTip: string;
}

export const MURMUR_MANEUVER_ORDER: MurmurManeuverId[] = [
  'baseline',
  'squatting',
  'valsalva',
  'handgrip',
  'inspiration',
  'amyl_nitrite',
];

export const MURMUR_MANEUVERS: Record<MurmurManeuverId, MurmurManeuverMeta> = {
  baseline: {
    id: 'baseline',
    label: 'Baseline Rest',
    shortLabel: 'Baseline',
    physiologyShift: 'Normal venous return and systemic arterial resistance.',
    memoryTip: 'Anchor timing (Systolic S1→S2 vs Diastolic S2→S1) and chest location (APTM) before testing maneuvers.',
  },
  squatting: {
    id: 'squatting',
    label: 'Rapid Squatting / Leg Raise',
    shortLabel: 'Squatting',
    physiologyShift: '↑ Preload (venous return) + ↑ Afterload (compressed femoral arteries).',
    memoryTip: 'More blood enters the heart → ALL murmurs get LOUDER except the two Rebels (HCM & MVP get SOFTER/delayed)!',
  },
  valsalva: {
    id: 'valsalva',
    label: 'Valsalva Strain / Standing',
    shortLabel: 'Valsalva / Stand',
    physiologyShift: '↓ Preload (venous return trapped by high intrathoracic pressure or gravity).',
    memoryTip: 'Less blood inside the LV → almost ALL murmurs get SOFTER except the two Rebels (HCM gets LOUDER & MVP click moves EARLIER)!',
  },
  handgrip: {
    id: 'handgrip',
    label: 'Sustained Handgrip',
    shortLabel: 'Handgrip',
    physiologyShift: '↑ Systemic Afterload (TPR increases resistance out of aorta).',
    memoryTip: 'Harder forward aortic exit forces backward-leaking murmurs (MR, AR, VSD) to get LOUDER, while forward-obstruction AS/HCM get SOFTER.',
  },
  inspiration: {
    id: 'inspiration',
    label: 'Deep Inspiration (Carvallo)',
    shortLabel: 'Inspiration',
    physiologyShift: '↑ Right-sided Preload (negative chest pressure pulls venous blood into RA/RV).',
    memoryTip: 'RIght-sided heart sounds = INspiration (TR gets LOUDER; left-sided murmurs soften slightly).',
  },
  amyl_nitrite: {
    id: 'amyl_nitrite',
    label: 'Amyl Nitrite (Vasodilator)',
    shortLabel: 'Amyl Nitrite',
    physiologyShift: '↓ Afterload + reflex ↑ HR & ↓ LV cavity size.',
    memoryTip: 'Forward exit opens wide (MR/AR/VSD leak LESS = softer), while faster flow across AS/HCM/MVP becomes LOUDER/earlier.',
  },
};

export interface MurmurMeta {
  id: MurmurId;
  name: string;
  shortName: string;
  timing: 'Systolic' | 'Diastolic (Always Pathologic)' | 'Continuous';
  shape: MurmurShape;
  bestSite: AuscultationSiteId;
  locationLabel: string;
  radiationLabel: string;
  bestPosition: string;
  whatIsHappening: string;
  figureItOut: {
    question: string;
    choices: string[];
    correctIndex: number;
    explanation: string;
  };
  definedChanges: Array<{ label: string; value: string }>;
  maneuvers: Record<MurmurManeuverId, { effect: ManeuverEffect; why: string }>;
  memoryHook: {
    title: string;
    mnemonic: string;
    visualStory: string;
  };
}

export const MURMUR_ORDER: MurmurId[] = [
  'aortic_stenosis',
  'mitral_regurgitation',
  'tricuspid_regurgitation',
  'mitral_valve_prolapse',
  'hcm',
  'vsd',
  'aortic_regurgitation',
  'mitral_stenosis',
  'pda',
];

export const MURMUR_CATALOG: Record<MurmurId, MurmurMeta> = {
  aortic_stenosis: {
    id: 'aortic_stenosis',
    name: 'Aortic Stenosis (AS)',
    shortName: 'Aortic Stenosis',
    timing: 'Systolic',
    shape: 'crescendo_decrescendo',
    bestSite: 'aortic',
    locationLabel: 'Right Upper Sternal Border (RUSB · 2nd RICS)',
    radiationLabel: 'Radiates upward to Carotids (Neck)',
    bestPosition: 'Sitting up, leaning forward in expiration',
    whatIsHappening:
      'Stiff calcified aortic leaflets resist opening when the LV ejects. Flow velocity builds smoothly to mid-systole as LV pressure peaks, then tapers off before S2.',
    figureItOut: {
      question: 'Because blood accelerates to peak mid-systole through a narrowed aortic outlet and shoots upward into the aorta, what timing, shape, and radiation fit best?',
      choices: [
        'Systolic crescendo-decrescendo (diamond) murmur at RUSB radiating to the Carotids',
        'Holosystolic flat murmur at the Apex radiating to the Axilla',
        'Early diastolic decrescendo murmur along LLSB louder with Handgrip',
        'Continuous machine-like murmur heard beneath the left clavicle',
      ],
      correctIndex: 0,
      explanation: 'Ejection rises and falls across systole (diamond shape) starting just after S1 and radiating straight up the carotid arteries!',
    },
    definedChanges: [
      { label: 'Timing & Shape', value: 'Mid-systolic crescendo-decrescendo (diamond); softens A2' },
      { label: 'Location & Radiation', value: 'RUSB (2nd RICS) → Carotids (+ occasional Gallavardin apex)' },
      { label: 'Classic Causes', value: 'Senile calcification (>65 yr) or early Bicuspid Aortic Valve (<60 yr)' },
      { label: 'Step 1 Buzzwords', value: 'SAD triad (Syncope, Angina, Dyspnea), Pulsus parvus et tardus, S4' },
    ],
    maneuvers: {
      baseline: { effect: 'same', why: 'Diamond systolic ejection murmur peaking mid-systole.' },
      squatting: { effect: 'louder', why: '↑ Preload pushes MORE blood volume forward across the narrow aortic valve.' },
      valsalva: { effect: 'softer', why: '↓ Preload leaves less stroke volume to squeeze across the stenosis.' },
      handgrip: { effect: 'softer', why: '↑ Afterload shrinks the LV-to-aortic pressure gradient, slowing forward jet velocity.' },
      inspiration: { effect: 'softer', why: 'More blood stays in pulmonary lungs, trimming left-sided stroke volume slightly.' },
      amyl_nitrite: { effect: 'louder', why: '↓ Afterload widens the LV-to-aorta systolic gradient, increasing forward flow noise.' },
    },
    memoryHook: {
      title: 'SAD Car-Ride Up the Neck',
      mnemonic: 'AS = Diamond at Right Upper → Carotids + SAD (Syncope, Angina, Dyspnea)',
      visualStory: 'Picture a narrow diamond-shaped highway ramp shooting straight upward into the Carotid neck pipes — more volume (Squat) = louder traffic; high downstream resistance (Handgrip) = slower trickle (softer)!',
    },
  },
  mitral_regurgitation: {
    id: 'mitral_regurgitation',
    name: 'Mitral Regurgitation (MR)',
    shortName: 'Mitral Regurgitation',
    timing: 'Systolic',
    shape: 'holosystolic',
    bestSite: 'mitral',
    locationLabel: 'Apex (5th LICS, Midclavicular Line)',
    radiationLabel: 'Radiates laterally to Left Axilla',
    bestPosition: 'Left lateral decubitus, end-expiration',
    whatIsHappening:
      'Because LV pressure exceeds LA pressure from the very instant S1 closes until S2, blood leaks backward into the LA at steady high velocity throughout ALL of systole.',
    figureItOut: {
      question: 'What murmur shape results from steady LV → LA leakage across ALL of systole, and what does Sustained Handgrip (↑ Afterload) do to it?',
      choices: [
        'Holosystolic blowing murmur radiating to Axilla; Handgrip makes it LOUDER by blocking forward aortic exit',
        'Early diastolic decrescendo murmur louder with Valsalva',
        'Systolic crescendo-decrescendo radiating to neck; Handgrip makes it SOFTER',
        'Late systolic click louder on Deep Inspiration (Carvallo sign)',
      ],
      correctIndex: 0,
      explanation: 'Uniform LV>LA pressure keeps the leak constant from S1 to S2 (holosystolic). Squeezing the aorta shut with Handgrip pushes even more blood backward through the leaky mitral valve!',
    },
    definedChanges: [
      { label: 'Timing & Shape', value: 'Holosystolic (pansystolic, flat bar S1→S2), high-pitched blowing + S3' },
      { label: 'Location & Radiation', value: 'Apex (Mitral area) → Left Axilla' },
      { label: 'Classic Causes', value: 'Post-MI papillary muscle rupture, MVP degeneration, LV dilation, Rheumatic' },
      { label: 'Step 1 Buzzwords', value: 'Giant LA v-wave, "Holosystolic blowing to axilla", dilated volume-overloaded LV' },
    ],
    maneuvers: {
      baseline: { effect: 'same', why: 'Uniform plateau murmur stretching cleanly from S1 to S2.' },
      squatting: { effect: 'louder', why: '↑ Preload AND ↑ Afterload both push more backward regurgitant flow into LA.' },
      valsalva: { effect: 'softer', why: '↓ Preload shrinks ventricular blood volume available to regurgitate.' },
      handgrip: { effect: 'louder', why: '↑ Afterload opposes forward aortic ejection, diverting MORE blood backward into LA.' },
      inspiration: { effect: 'softer', why: 'Blood pools temporarily in lungs, reducing left-sided volume slightly.' },
      amyl_nitrite: { effect: 'softer', why: '↓ Afterload opens the easy forward aortic door so blood stops leaking backward!' },
    },
    memoryHook: {
      title: 'Apex to Armpit Back-Door Leak',
      mnemonic: 'M-R = Mitral Axilla + Backward Leak Gets LOUDER When You Grip Shut the Front Door',
      visualStory: 'Think of the Apex pointing at the left Armpit (Axilla). Handgrip clamps the aortic front exit, forcing extra blood backward through the open mitral back door (MR louder)!',
    },
  },
  tricuspid_regurgitation: {
    id: 'tricuspid_regurgitation',
    name: 'Tricuspid Regurgitation (TR)',
    shortName: 'Tricuspid Regurgitation',
    timing: 'Systolic',
    shape: 'holosystolic',
    bestSite: 'tricuspid',
    locationLabel: 'Left Lower Sternal Border (LLSB · 4th–5th LICS)',
    radiationLabel: 'Localized along lower sternal borders / epigastrium',
    bestPosition: 'Supine during Deep Inspiration',
    whatIsHappening:
      'RV systole pushes blood backward through an incompetent tricuspid valve directly into the Right Atrium and neck veins throughout all of systole.',
    figureItOut: {
      question: 'Which bedside maneuver selectively amplifies Tricuspid Regurgitation without needing changes in systemic TPR?',
      choices: [
        'Deep Inspiration (Carvallo sign) — pulls extra venous return directly into the Right Heart',
        'Sustained Handgrip — raises LV aortic afterload selectively',
        'Amyl Nitrite — relaxes systemic arterioles',
        'Left Lateral Decubitus expiration — brings LV apex closer to the chest wall',
      ],
      correctIndex: 0,
      explanation: 'Negative intrathoracic pressure during inspiration sucks extra venous blood into the RA and RV, selectively boosting right-sided TR murmur intensity!',
    },
    definedChanges: [
      { label: 'Timing & Shape', value: 'Holosystolic (pansystolic, S1 → S2)' },
      { label: 'Location & Radiation', value: 'LLSB (Tricuspid area · 4th–5th LICS)' },
      { label: 'Classic Causes', value: 'IV drug use (S. aureus infective endocarditis), Pulmonary HTN / Cor Pulmonale, Carcinoid' },
      { label: 'Step 1 Buzzwords', value: 'Carvallo sign (louder on inspiration), giant systolic c-v JVP waves, pulsatile liver' },
    ],
    maneuvers: {
      baseline: { effect: 'same', why: 'Holosystolic murmur along the Left Lower Sternal Border.' },
      squatting: { effect: 'louder', why: 'Squeezing leg veins boosts venous return into the RA/RV.' },
      valsalva: { effect: 'softer', why: 'Compressed venae cavae starve venous inflow into the right heart.' },
      handgrip: { effect: 'same', why: 'Increases LV systemic TPR without directly loading RV pulmonary pressure acutely.' },
      inspiration: { effect: 'louder', why: 'Carvallo Sign! Negative chest pressure surges venous blood into RV → louder TR.' },
      amyl_nitrite: { effect: 'louder', why: 'Systemic vasodilation causes reflex sympathetic venous return ↑ into right heart.' },
    },
    memoryHook: {
      title: 'TRIcuspid = TRI-Inhale + IV Endocarditis',
      mnemonic: 'RIght-Sided Murmurs = INspiration (Carvallo) · IV Drug User at LLSB',
      visualStory: 'Capitalize RI in "RIght" and "INspiration" — breathing IN fills the RIght heart! Pair with Staph aureus vegetations on the tricuspid valve and a giant neck JVP pulse.',
    },
  },
  mitral_valve_prolapse: {
    id: 'mitral_valve_prolapse',
    name: 'Mitral Valve Prolapse (MVP)',
    shortName: 'Mitral Valve Prolapse',
    timing: 'Systolic',
    shape: 'late_systolic_click',
    bestSite: 'mitral',
    locationLabel: 'Apex (Mitral Area)',
    radiationLabel: 'Localized at Apex (or Axilla if late regurg)',
    bestPosition: 'Sitting or Standing (smaller LV triggers click earlier!)',
    whatIsHappening:
      'Redundant, myxomatous mitral leaflets balloon backward into the LA mid-systole as the shrinking ventricle slackens its chordae tendineae — snapping audibly (Midsystolic Click) followed by late-systolic leakage.',
    figureItOut: {
      question: 'When Valsalva Strain or Standing REDUCES LV volume (↓ Preload), what happens to the slack chordae and Midsystolic Click?',
      choices: [
        'Small chamber slacks chordae SOONER → Click moves EARLIER toward S1 and the murmur lasts LONGER / louder',
        'Large chamber pulls chordae taut → Click moves LATER toward S2 and softens',
        'Click disappears permanently unless Handgrip is performed',
        'Opening snap moves into early diastole after S2',
      ],
      correctIndex: 0,
      explanation: 'MVP behaves like a Rebel: LESS blood in the LV = laxer chordae earlier in contraction → the leaflet prolapses SOONER (click shifts toward S1, longer late-systolic murmur)!',
    },
    definedChanges: [
      { label: 'Timing & Shape', value: 'Midsystolic Click (snap of taut prolapsed chordae) + Late-systolic murmur' },
      { label: 'Location', value: 'Cardiac Apex' },
      { label: 'Classic Causes', value: 'Myxomatous degeneration (MC), Marfan syndrome, Ehlers-Danlos syndrome' },
      { label: 'Step 1 Buzzwords', value: 'Midsystolic click, tall thin connective tissue phenotype, Rebel maneuver response' },
    ],
    maneuvers: {
      baseline: { effect: 'same', why: 'Crisp Midsystolic Click (~60% into systole) followed by brief late-systolic leak.' },
      squatting: { effect: 'later_softer', why: 'More blood stretches LV larger, keeping chordae taut LONGER → click delays & softens!' },
      valsalva: { effect: 'earlier_louder', why: 'Empty LV lets redundant leaflets prolapse RIGHT away → click moves EARLIER + longer murmur!' },
      handgrip: { effect: 'later_softer', why: '↑ Afterload keeps LV cavity fuller longer during systole → delays click!' },
      inspiration: { effect: 'earlier_louder', why: 'Decreased LV venous return makes LV slightly smaller → click edges slightly earlier.' },
      amyl_nitrite: { effect: 'earlier_louder', why: 'Smaller emptied LV + tachycardia pulls prolapse earlier in systole!' },
    },
    memoryHook: {
      title: 'Loose Shoelaces in a Tiny Room (Rebel #1)',
      mnemonic: 'MVP & HCM = THE REBELS! Small LV (Valsalva/Stand) → EARLIER Click & LONGER Murmur',
      visualStory: 'Picture floppy parachute strings (chordae) inside a room: shrink the room (Valsalva/Standing), and the floppy parachute snaps open IMMEDIATELY (earlier click, louder murmur). Fill the room (Squat), and everything stretches tight!',
    },
  },
  hcm: {
    id: 'hcm',
    name: 'Hypertrophic Cardiomyopathy (HCM)',
    shortName: 'Hypertrophic CM (HCM)',
    timing: 'Systolic',
    shape: 'crescendo_decrescendo',
    bestSite: 'tricuspid',
    locationLabel: 'Left Lower Sternal Border (LLSB)',
    radiationLabel: 'Usually DOES NOT radiate to the Carotids (unlike AS!)',
    bestPosition: 'Standing / Valsalva Strain (reduces LV blood volume)',
    whatIsHappening:
      'Autosomal dominant β-myosin heavy chain mutation thickens the interventricular septum asymmetrically. If LV volume shrinks, the anterior mitral leaflet is sucked against the septum (SAM), choking off aortic outflow!',
    figureItOut: {
      question: 'Why does Squatting (↑ Preload, ↑ Afterload) make an HCM murmur SOFTER, while Valsalva (↓ Preload) makes it MUCH LOUDER?',
      choices: [
        'More blood props the septum and anterior mitral leaflet APART (Squat ↓ obstruction); less blood lets them pinch together (Valsalva ↑ obstruction)',
        'Squatting shrinks the LV outflow tract further to raise turbulence',
        'HCM is a fixed calcific valve ring so more preload ALWAYS means louder turbulence',
        'Valsalva increases vagal tone, dilating the aortic outflow tract wider',
      ],
      correctIndex: 0,
      explanation: 'HCM is a DYNAMIC obstruction! Extra ventricular blood holds the swollen septum away from the mitral leaflet (Squatting/Handgrip ↓ murmur), while emptying the LV pulls them together (Valsalva/Standing ↑↑ murmur)!',
    },
    definedChanges: [
      { label: 'Timing & Shape', value: 'Harsh systolic crescendo-decrescendo + prominent S4 (stiff wall)' },
      { label: 'Location vs. AS', value: 'LLSB — spares Carotids (unlike RUSB AS radiating to neck)' },
      { label: 'Classic Genetics', value: 'Autosomal Dominant sarcomere mutation (β-myosin heavy chain); myofiber disarray' },
      { label: 'Step 1 Buzzwords', value: 'Sudden death in young athlete, asymmetric septum, bifid pulse, SAM, S4' },
    ],
    maneuvers: {
      baseline: { effect: 'same', why: 'Dynamic LVOT systolic ejection murmur along LLSB.' },
      squatting: { effect: 'softer', why: 'REBEL! ↑ Preload & ↑ Afterload balloon LV open, separating septum from mitral leaflet → SOFTER!' },
      valsalva: { effect: 'louder', why: 'REBEL! ↓ Preload collapses the LV cavity, slamming septum against mitral leaflet → LOUDER!' },
      handgrip: { effect: 'softer', why: '↑ Afterload retains blood inside LV during systole, stinting the outflow tract wider!' },
      inspiration: { effect: 'louder', why: 'Reduced LV return shrinks LV chamber slightly during inhalation.' },
      amyl_nitrite: { effect: 'louder', why: '↓ Afterload + reflex ↑inotropy accelerates outflow suction (SAM), worsening obstruction!' },
    },
    memoryHook: {
      title: 'Blood Cushion in a Crowded Hallway (Rebel #2)',
      mnemonic: 'Fill the LV (Squat / Handgrip) → Pushes Bully Septum Aside (SOFTER)! Empty LV (Valsalva / Stand) → Slams Door Shut (LOUDER)!',
      visualStory: 'Contrast AS vs HCM right side-by-side: Both are systolic diamond murmurs, but AS radiates to the neck and loves preload (Squat LOUDER); HCM stays at LLSB and hates an empty LV (Valsalva LOUDER)!',
    },
  },
  vsd: {
    id: 'vsd',
    name: 'Ventricular Septal Defect (VSD)',
    shortName: 'Ventricular Septal Defect',
    timing: 'Systolic',
    shape: 'holosystolic',
    bestSite: 'tricuspid',
    locationLabel: 'Left Lower Sternal Border (3rd–4th LICS · Tricuspid/LSB)',
    radiationLabel: 'Across precordium; smaller defects are often HARSHEST + palpable thrill',
    bestPosition: 'Supine (or Handgrip to unmask left-to-right gradient)',
    whatIsHappening:
      'An opening in the muscular or membranous interventricular septum lets high-pressure LV blood blast straight into the low-pressure RV continuously from S1 to S2.',
    figureItOut: {
      question: 'How does Sustained Handgrip (↑ systemic arterial TPR / LV Afterload) alter the systolic L→R murmur across a VSD?',
      choices: [
        'Makes VSD LOUDER — raising systemic arterial resistance pushes more LV blood across the septal defect into low-resistance RV',
        'Makes VSD SOFTER by clamping pulmonary artery resistance higher than aorta',
        'Converts the holosystolic murmur into an early diastolic decrescendo',
        'Has zero effect because RV pressure always equals LV pressure at birth',
      ],
      correctIndex: 0,
      explanation: 'Like MR and AR, VSD shunts blood away from the aorta! When Handgrip elevates LV systemic afterload, even MORE LV blood takes the easy L→R septal shortcut!',
    },
    definedChanges: [
      { label: 'Timing & Shape', value: 'Harsh holosystolic (pansystolic, S1 → S2), often with palpable thrill' },
      { label: 'Location', value: 'Left Sternal Border (3rd–4th LICS)' },
      { label: 'Hemodynamic Clue', value: '↑ O₂ saturation "step-up" inside Right Ventricle on catheterization' },
      { label: 'Step 1 Buzzwords', value: 'Most common congenital heart anomaly, Fetal Alcohol Syndrome, small defect = louder' },
    ],
    maneuvers: {
      baseline: { effect: 'same', why: 'Harsh holosystolic plateau across the interventricular septum.' },
      squatting: { effect: 'louder', why: '↑ Preload + ↑ Afterload amplify LV-to-RV pressure gradient and shunt volume.' },
      valsalva: { effect: 'softer', why: '↓ Preload trims overall stroke volume crossing the defect.' },
      handgrip: { effect: 'louder', why: 'Backward/shunt rule! Higher systemic TPR forces extra LV blood across the septum into RV.' },
      inspiration: { effect: 'same', why: 'Small reciprocal RV/LV volume shifts leave shunt gradient nearly unchanged.' },
      amyl_nitrite: { effect: 'softer', why: 'Lowers aortic resistance so LV ejects forward into the aorta instead of across VSD!' },
    },
    memoryHook: {
      title: 'Small Hole = Whistles Loudest',
      mnemonic: 'VSD = Harsh Holosystolic at LSB · Handgrip (Clamp Aorta) → Shunts MORE Across Septum (Louder)',
      visualStory: 'Just like blowing through a tiny pinhole whistles louder than a wide window, a small restrictive VSD makes a harsh high-velocity holosystolic shriek that amplifies with Handgrip!',
    },
  },
  aortic_regurgitation: {
    id: 'aortic_regurgitation',
    name: 'Aortic Regurgitation (AR)',
    shortName: 'Aortic Regurgitation',
    timing: 'Diastolic (Always Pathologic)',
    shape: 'early_diastolic_decrescendo',
    bestSite: 'erbs',
    locationLabel: 'Left Sternal Border (3rd LICS Erb’s Point) · & RUSB if aortic root dilation',
    radiationLabel: 'Down Left Sternal Border toward Apex',
    bestPosition: 'Sitting up, leaning FORWARD, breath held in full EXPIRATION',
    whatIsHappening:
      'Immediately as the aortic valve tries to shut at S2, aortic pressure (~80 mmHg) towers over relaxing LV pressure (~5 mmHg) — driving rapid backflow that steadily slows as aortic pressure drains down.',
    figureItOut: {
      question: 'Why is Aortic Regurgitation shaped as an EARLY DIASTOLIC DECRESCENDO right after S2, and what does it do to arterial Pulse Pressure?',
      choices: [
        'Gradient is highest right after S2 then falls as blood runs backward → Early Decrescendo + WIDE Pulse Pressure (high SBP, very low DBP)',
        'Crescendo systolic diamond + very NARROW pulse pressure',
        'Delayed mid-diastolic rumble after an opening snap + narrow pulse pressure',
        'Continuous machinery hum across systole and diastole',
      ],
      correctIndex: 0,
      explanation: 'At S2, Aortic−LV pressure difference is maximal (loudest blast!) and exponentially falls across diastole (decrescendo). Dual arterial runoff drops DBP sharply while huge SV spikes SBP → wide pulse pressure!',
    },
    definedChanges: [
      { label: 'Timing & Shape', value: 'High-pitched blowing early diastolic decrescendo right after S2' },
      { label: 'Location & Position', value: 'Left Sternal Border (Erb’s); lean FORWARD + full EXPIRATION' },
      { label: 'Classic Causes', value: 'Bicuspid valve, endocarditis, Marfan / Syphilitic aortic root dilation, HTN' },
      { label: 'Step 1 Buzzwords', value: 'Wide pulse pressure, Water-hammer bounding pulse (Corrigan), head bobbing (de Musset), Austin Flint rumble' },
    ],
    maneuvers: {
      baseline: { effect: 'same', why: 'Blowing decrescendo envelope dropping smoothly after S2.' },
      squatting: { effect: 'louder', why: '↑ Preload and ↑ systemic aortic pressure increase backward diastolic regurgitation.' },
      valsalva: { effect: 'softer', why: 'Reduced blood volume in circulation lowers aortic-to-LV regurgitant volume.' },
      handgrip: { effect: 'louder', why: 'Backward leak rule! High peripheral TPR prevents forward aortic drainage, forcing MORE diastolic backflow!' },
      inspiration: { effect: 'softer', why: 'Right heart pooling trims LV output briefly.' },
      amyl_nitrite: { effect: 'softer', why: 'Peripheral vasodilation lets aortic blood run forward instead of backward into LV!' },
    },
    memoryHook: {
      title: 'Lean Forward Water-Hammer',
      mnemonic: 'AR = After S2 Decrescendo · Wide Pulse Pressure · Handgrip SQUEEZES More Back into LV',
      visualStory: 'Have the patient lean FORWARD (bringing the aortic root close to the stethoscope) and listen for a dying waterfall ("shhhh...") right after Dub (S2) while carotid arteries hammer up and crash down!',
    },
  },
  mitral_stenosis: {
    id: 'mitral_stenosis',
    name: 'Mitral Stenosis (MS)',
    shortName: 'Mitral Stenosis',
    timing: 'Diastolic (Always Pathologic)',
    shape: 'opening_snap_rumble',
    bestSite: 'mitral',
    locationLabel: 'Apex (Mitral Area)',
    radiationLabel: 'Strictly localized at Apex (use stethoscope BELL)',
    bestPosition: 'Left Lateral Decubitus (brings LV apex right against chest wall)',
    whatIsHappening:
      'Fusion of mitral commissures narrows the valve orifice. Shortly after S2, high LA pressure snaps the stiff leaflets open (Opening Snap), followed by turbulent low-pitched rumbling as atrial blood forces through into the LV.',
    figureItOut: {
      question: 'Clinically, how does the gap between S2 and the Opening Snap (OS) change as Mitral Stenosis becomes MORE SEVERE?',
      choices: [
        'SHORTER S2–OS interval — higher LA pressure forces the stiff valve open sooner after S2',
        'LONGER S2–OS interval — higher LA pressure delays opening until right before S1',
        'Opening snap converts into a systolic click radiating to the carotids',
        'S2 merges with S1 into a continuous machine murmur',
      ],
      correctIndex: 0,
      explanation: 'High LA pressure meets falling LV pressure EARLIER during isovolumetric relaxation! So the more severe the MS (higher LA pressure), the shorter the S2 → OS gap!',
    },
    definedChanges: [
      { label: 'Timing & Shape', value: 'Opening Snap (OS) after S2 → low-pitched mid-to-late diastolic rumble' },
      { label: 'Location & Position', value: 'Apex (bell) · Left Lateral Decubitus position' },
      { label: 'Classic Causes', value: 'Rheumatic Fever ("fish-mouth" scarred valve, Aschoff bodies years earlier)' },
      { label: 'Step 1 Buzzwords', value: 'Malar flush, Afib / LA thrombus risk, orthopnea, dysphagia/hoarseness (Ortner LA compression), shortened S2–OS gap' },
    ],
    maneuvers: {
      baseline: { effect: 'same', why: 'Sharp Opening Snap after S2 followed by low diastolic rumble (presystolic accentuation if in sinus rhythm).' },
      squatting: { effect: 'louder', why: '↑ Venous return increases flow across the stenotic mitral funnel (plus exercise/tachycardia).' },
      valsalva: { effect: 'softer', why: '↓ Preload lowers pulmonary venous inflow pushing across the tight valve.' },
      handgrip: { effect: 'same', why: 'Minimal direct change across the inflow orifice unless tachycardia drops diastole.' },
      inspiration: { effect: 'softer', why: 'Blood pauses inside expanding pulmonary vasculature before reaching LA.' },
      amyl_nitrite: { effect: 'louder', why: 'Reflex ↑ HR shortens diastolic filling time → higher LA pressure drives faster turbulent flow!' },
    },
    memoryHook: {
      title: 'Snap → Rumble on the Left Side (Rheumatic)',
      mnemonic: 'MS = Opening Snap + Diastolic Rumble · Short S2–OS = Severe · Left Lateral + Bell',
      visualStory: 'Picture a rusty screen door slamming open ("SNAP!") right after S2, then wind rattling through ("rrrumble") when rolled onto the left side. Severe LA backup snaps the door open even earlier (short S2–OS)!',
    },
  },
  pda: {
    id: 'pda',
    name: 'Patent Ductus Arteriosus (PDA)',
    shortName: 'Patent Ductus (PDA)',
    timing: 'Continuous',
    shape: 'continuous',
    bestSite: 'pulmonic',
    locationLabel: 'Left Infraclavicular / Upper Left Sternal Border',
    radiationLabel: 'Beneath Left Clavicle → Back / Scapula',
    bestPosition: 'Sitting or Supine below Left Clavicle',
    whatIsHappening:
      'A persistent fetal ductus arteriosus connects the Aorta directly to the Pulmonary Artery. Since Aortic pressure (~120/80) exceeds Pulmonary Artery pressure (~25/10) during BOTH systole AND diastole, blood flows nonstop!',
    figureItOut: {
      question: 'Why is a PDA murmur CONTINUOUS through BOTH S1 and S2 ("machinery"), unlike isolated systolic or diastolic valve murmurs?',
      choices: [
        'Aortic pressure stays higher than Pulmonary Artery pressure across ALL of systole AND diastole, driving uninterrupted L→R flow',
        'Aortic and mitral valves are both torn simultaneously',
        'Pulmonary artery pressure exceeds aortic pressure during diastole only',
        'The tricuspid valve vibrates continuously throughout atrial kick only',
      ],
      correctIndex: 0,
      explanation: 'At every millisecond (120/80 vs 25/10 mmHg), Aorta > Pulmonary Artery! So shunting never pauses at S2 — enveloping S2 cleanly in a nonstop machine roar!',
    },
    definedChanges: [
      { label: 'Timing & Shape', value: 'Continuous crescendo-decrescendo peaking around S2 ("machine-like")' },
      { label: 'Location', value: 'Left Infraclavicular Region (above Pulmonic area)' },
      { label: 'Classic Associations', value: 'Congenital Rubella Syndrome, Prematurity' },
      { label: 'Step 1 Pharmacology', value: 'Keep OPEN with PGE1 (Alprostadil) · CLOSE with Indomethacin (NSAID blocks PGE2)' },
    ],
    maneuvers: {
      baseline: { effect: 'same', why: 'Continuous machine-like rumble running straight through S2.' },
      squatting: { effect: 'louder', why: 'Higher systemic arterial pressure amplifies continuous Aorta → PA shunting.' },
      valsalva: { effect: 'softer', why: 'Lower cardiac output reduces systemic-to-pulmonary flow velocity.' },
      handgrip: { effect: 'louder', why: 'Higher systemic aortic TPR pushes even MORE continuous flow across the ductus into PA!' },
      inspiration: { effect: 'same', why: 'Shunt runs continuously through breathing across systemic and pulmonary circuits.' },
      amyl_nitrite: { effect: 'softer', why: 'Lowering systemic TPR drops the Aorta-to-PA pressure gradient!' },
    },
    memoryHook: {
      title: 'Nonstop Factory Machine Under the Left Collarbone',
      mnemonic: 'PDA = Continuous "Machine-Like" Left Infraclavicular · Close with INdomethacin (IN = shut), Open with PGE1',
      visualStory: 'Imagine an industrial washing machine running nonstop ("whirrr-S2-whirrr") right under the left collarbone because aortic pressure ALWAYS beats pulmonary pressure — shut it IN-ward with INdomethacin!',
    },
  },
};

export interface ExtraSoundMeta {
  id: 'S1' | 'S2' | 'S3' | 'S4';
  title: string;
  cadence: string;
  timing: string;
  whatIsHappening: string;
  definedChanges: string[];
  memoryHook: {
    mnemonic: string;
    visualStory: string;
  };
}

export const EXTRA_HEART_SOUNDS: ExtraSoundMeta[] = [
  {
    id: 'S1',
    title: 'S1 — "LUB" (Mitral & Tricuspid Closure)',
    cadence: 'LUB ... dub',
    timing: 'Start of Ventricular Systole (Isovolumetric Contraction)',
    whatIsHappening: 'Rising LV and RV pressures snap the Mitral and Tricuspid leaflets shut as depolarization triggers contraction.',
    definedChanges: [
      'Louder S1: Hyperdynamic state, tachycardia, early Mitral Stenosis (wide open stiff leaflets slamming shut)',
      'Softer S1: Severe Mitral Regurgitation, 1st-degree AV block (long PR lets leaflets drift nearly closed)',
      'Best landmark for timing Systole vs Diastole alongside carotid pulse palpation',
    ],
    memoryHook: {
      mnemonic: 'S1 = M1 + T1 Closes → Marks SYSTOLE Beginning (Paired with Carotid Pulse)',
      visualStory: 'Feel the patient’s carotid pulse with your thumb: the sound hitting RIGHT WITH the pulse is always S1!',
    },
  },
  {
    id: 'S2',
    title: 'S2 — "DUB" (Aortic A2 & Pulmonic P2 Closure)',
    cadence: 'lub ... DUB',
    timing: 'End of Systole / Start of Isovolumetric Relaxation',
    whatIsHappening: 'When forward momentum ends, higher Aortic and Pulmonary pressures snap A2 and P2 shut. Inspiration pulls blood into RV (delays P2) and widens physiologic split.',
    definedChanges: [
      'Normal Split: Widens on Inspiration (A2 first, P2 later)',
      'Wide Split: Always wide, widens MORE on Inspiration (RBBB, Pulmonic Stenosis)',
      'Fixed Split: Unchanging wide gap in BOTH breathing phases (Atrial Septal Defect)',
      'Paradoxical Split: Delayed A2 swaps past P2 → narrows/merges on Inspiration (LBBB, Severe AS)',
    ],
    memoryHook: {
      mnemonic: 'Inspiration ALWAYS Delays P2 · ASD = Fixed · RBBB = Wide · LBBB/AS = Paradoxical',
      visualStory: 'Breathing IN fills the Right heart so Pulmonic P2 takes longer to close. Only when A2 is already late (LBBB/AS) does delayed P2 catch up and merge!',
    },
  },
  {
    id: 'S3',
    title: 'S3 — Ventricular Gallop ("Ken-tuck-Y")',
    cadence: 'LUB-dub-BY (Ken-tuck-Y)',
    timing: 'Early Diastole (Rapid Passive Ventricular Filling, right after S2)',
    whatIsHappening: 'Inrushing atrial blood decelerates abruptly against the walls of a dilated, compliant, volume-overloaded LV (best heard at Apex with Bell).',
    definedChanges: [
      'Normal physiologically in Children, Young Athletes, & Pregnancy (high volume state)',
      'Pathologic in adults >40 yr: Systolic HF (HFrEF), Severe MR/AR, High-output failure',
      'Heard right AFTER S2 ("S1 - S2 - S3") using light Bell pressure at Apex',
    ],
    memoryHook: {
      mnemonic: 'S3 = "Ken-tuck-Y" (S1=Ken, S2=tuck, S3=Y) = Volume Overload / Dilated Slosh',
      visualStory: 'Water pouring fast into an overstretched, floppy bucket right after S2 makes a dull early thud ("slosh-Y")!',
    },
  },
  {
    id: 'S4',
    title: 'S4 — Atrial Gallop ("Ten-nes-SEE")',
    cadence: 'ba-LUB-dub (Ten-nes-SEE)',
    timing: 'Late Diastole (Atrial Systole / Kick right BEFORE S1)',
    whatIsHappening: 'Left Atrium contracts forcefully trying to cram final filling into a stiff, hypertrophied, noncompliant LV wall — vibrating myocardial wall right before S1!',
    definedChanges: [
      'ALWAYS Pathologic (implies stiff ventricle / steep EDPVR): Concentric LVH, HTN, AS, HFpEF, HCM',
      'Disappears in Atrial Fibrillation (because coordinated atrial kick is gone!)',
      'Heard right BEFORE S1 ("S4 - S1 - S2") at Apex with Bell',
    ],
    memoryHook: {
      mnemonic: 'S4 = "Ten-nes-SEE" (S4=Ten, S1=nes, S2=SEE) = Stiff Brick Wall Kick (Always Pathologic)',
      visualStory: 'Picture the Atrium kicking a soccer ball into a thick concrete wall (HTN/AS/HFpEF) right BEFORE S1 ("THUD-Lub-Dub") — never present in Afib!',
    },
  },
];

export const MASTER_MANEUVER_RULES = [
  {
    title: '1. Chest Wall Mnemonic: A-P-T-M',
    rule: 'All Valves — People — Time — Money (2nd RICS Aortic → 2nd LICS Pulmonic → 4th/5th LICS Tricuspid → 5th Midclavicular Mitral)',
    why: 'Notice Erb’s Point (3rd LICS) sits right between Pulmonic and Tricuspid — the classic window for early diastolic Aortic Regurgitation.',
  },
  {
    title: '2. Golden Blood Rule: More Blood = More Noise (Except 2 Rebels)',
    rule: 'Squatting / Leg Raise (↑ Preload) makes ALL murmurs LOUDER EXCEPT HCM & MVP!',
    why: 'Most murmurs are turbulence across a fixed hole or leak — more blood creates louder turbulence. Only HCM & MVP need a small empty ventricle to worsen!',
  },
  {
    title: '3. Less Blood = Less Noise (Valsalva / Standing Highlights the Rebels)',
    rule: 'Valsalva / Standing (↓ Preload) makes almost everything SOFTER EXCEPT HCM (louder) and MVP (earlier click)!',
    why: 'Less blood inside the LV drops the septum onto the mitral leaflet (HCM obstruction↑) and lets redundant MVP chordae slacken immediately!',
  },
  {
    title: '4. Handgrip (↑ Afterload) = Backward Leaks Get Louder',
    rule: 'Sustained Handgrip clamps forward aortic exit → MR, AR, VSD (and PDA) get LOUDER; forward AS & dynamic HCM get SOFTER!',
    why: 'Raising peripheral TPR pushes blood backward or sideways through regurgitant valves (MR, AR) and septal/ductal shunts (VSD, PDA).',
  },
  {
    title: '5. Deep Inspiration = RIght Heart Murmurs',
    rule: 'Carvallo Sign: Deep Inspiration pulls extra venous return into RA/RV → Tricuspid (TR/TS) & Pulmonic get LOUDER!',
    why: '"RIght = INspiration". Pulmonary blood pooling simultaneously trims LV preload slightly, softening most left-sided murmurs.',
  },
];

export const MURMUR_QUIZ_BANK: Array<{
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}> = [
  {
    prompt: 'A 72-year-old man presents after syncope while climbing stairs. Exam shows a crescendo-decrescendo systolic murmur at the Right Upper Sternal Border radiating to his carotids, with a weak delayed carotid upstroke. Which maneuver makes this murmur SOFTER?',
    choices: ['Valsalva Strain / Standing', 'Rapid Squatting', 'Passive Leg Elevation', 'Amyl Nitrite inhalation'],
    correctIndex: 0,
    explanation: 'Aortic Stenosis (SAD triad, RUSB → carotids, diamond shape) gets SOFTER when preload drops during Valsalva/Standing (and also softens on Handgrip).',
  },
  {
    prompt: 'A tall 24-year-old woman with long fingers has a midsystolic click followed by a late systolic murmur at the apex. When she moves from supine to standing, what happens?',
    choices: [
      'Click occurs EARLIER (closer to S1) and murmur becomes LONGER',
      'Click disappears completely and murmur softens',
      'Click shifts LATER toward S2 and murmur fades',
      'Opening snap replaces the systolic click during diastole',
    ],
    correctIndex: 0,
    explanation: 'Mitral Valve Prolapse (Marfan/tall thin association) is a Rebel: Standing reduces LV preload → smaller LV causes earlier leaflet prolapse (closer to S1) and longer murmur.',
  },
  {
    prompt: 'A 19-year-old collegiate basketball player collapses at practice. On exam he has a harsh systolic murmur at the Left Lower Sternal Border that does NOT radiate to the neck. Which bedside maneuver makes his murmur LOUDER?',
    choices: ['Sustained Isometric Handgrip', 'Rapid Squatting', 'Valsalva Strain (Phase II)', 'Passive Leg Raise'],
    correctIndex: 2,
    explanation: 'Hypertrophic Cardiomyopathy (HCM) obstructs LVOT dynamically when the LV is small — Valsalva/Standing reduce preload and make HCM LOUDER (whereas Squatting and Handgrip soften it!).',
  },
  {
    prompt: 'A patient presents with dyspnea 5 days after an inferior myocardial infarction. Exam reveals a new holosystolic blowing murmur at the apex radiating to the left axilla and an audible S3. What happens during Sustained Handgrip?',
    choices: [
      'Murmur gets LOUDER as higher afterload pushes more blood backward into the LA',
      'Murmur gets SOFTER because less blood reaches the aorta',
      'Murmur converts to an early diastolic decrescendo',
      'Click shifts closer to S1',
    ],
    correctIndex: 0,
    explanation: 'Acute papillary muscle rupture causes severe Mitral Regurgitation (holosystolic apex → axilla). Handgrip raises aortic afterload, forcing MORE backward regurgitation!',
  },
  {
    prompt: 'A 31-year-old with fever and track marks on both forearms has a holosystolic murmur at the Left Lower Sternal Border with prominent pulsatile neck veins. Which finding confirms the valve involved?',
    choices: [
      'Murmur becomes LOUDER during Deep Inspiration (Carvallo sign)',
      'Murmur radiates loudly to the right carotid artery',
      'Murmur is heard best in Left Lateral Decubitus with expiration',
      'Opening snap followed by a diastolic rumble',
    ],
    correctIndex: 0,
    explanation: 'Tricuspid Regurgitation (classic in IV drug use Staph aureus endocarditis) gets LOUDER on Inspiration because negative intrathoracic pressure pulls venous return into the right heart.',
  },
  {
    prompt: 'A 45-year-old man with Marfan syndrome has a bounding "water-hammer" pulse and BP 162/48 mmHg. Where and in what position is his murmur heard best?',
    choices: [
      'Left Sternal Border (3rd LICS), sitting up, leaning FORWARD in full expiration',
      'Cardiac Apex, lying in Left Lateral Decubitus using the Bell',
      'Right Upper Sternal Border radiating to the carotids',
      'Left Infraclavicular region as a continuous machinery murmur',
    ],
    correctIndex: 0,
    explanation: 'Aortic Regurgitation causes wide pulse pressure and an early diastolic decrescendo murmur best heard along Erb’s/LSB while sitting up and leaning forward at end-expiration.',
  },
  {
    prompt: 'A 38-year-old woman who immigrated recently develops hemoptysis, hoarseness, and atrial fibrillation. Cardiac exam in Left Lateral Decubitus reveals a sharp sound right after S2 followed by a low-pitched diastolic rumble. What predicts worsening severity?',
    choices: [
      'A SHORTER time interval between S2 and the Opening Snap (high LA pressure opens valve sooner)',
      'A LONGER time interval between S2 and the Opening Snap',
      'Loss of diastolic rumble after Handgrip',
      'A holosystolic murmur radiating to the axilla',
    ],
    correctIndex: 0,
    explanation: 'Mitral Stenosis from Rheumatic Heart Disease causes high LA pressure — the higher the LA pressure (more severe stenosis), the SOONER after S2 the mitral valve snaps open!',
  },
  {
    prompt: 'A newborn whose mother lacked prenatal rubella immunity has a continuous "machine-like" murmur under the left clavicle and bounding pulses. Which medication promotes closure of this lesion?',
    choices: ['Indomethacin (NSAID inhibiting PGE synthesis)', 'Alprostadil (PGE1)', 'Nitroprusside', 'Phenylephrine'],
    correctIndex: 0,
    explanation: 'Patent Ductus Arteriosus (associated with congenital rubella) requires prostaglandins to stay patent; Indomethacin blocks prostaglandin synthesis to close the ductus.',
  },
  {
    prompt: 'On cardiac exam, an extra low-pitched sound is heard at the Apex just BEFORE S1 ("Ten-nes-SEE") in a patient with long-standing hypertension. Which statement accurately describes this sound?',
    choices: [
      'Atrial kick slamming blood into a stiff, hypertrophied LV (S4 — absent in Atrial Fibrillation)',
      'Rapid passive filling deceleration into a dilated LV (S3 — normal in athletes)',
      'Delayed Pulmonic valve closure during inspiration',
      'Early diastolic opening snap of a fibrotic mitral valve',
    ],
    correctIndex: 0,
    explanation: 'S4 occurs during late diastolic atrial systole right before S1 against a noncompliant LV wall (concentric LVH) and disappears if the patient enters Atrial Fibrillation.',
  },
  {
    prompt: 'A patient has a harsh holosystolic murmur along the Left Lower Sternal Border (3rd–4th LICS) that amplifies with Handgrip but does NOT get louder on Inspiration. Which defect fits best?',
    choices: [
      'Ventricular Septal Defect (VSD)',
      'Tricuspid Regurgitation (TR)',
      'Aortic Stenosis (AS)',
      'Mitral Stenosis (MS)',
    ],
    correctIndex: 0,
    explanation: 'VSD produces a harsh holosystolic murmur at LLSB that gets louder on Handgrip (higher LV systemic afterload pushes more blood L→R) without Carvallo inspiratory amplification.',
  },
  {
    prompt: 'Which set of murmurs ALL get LOUDER during Sustained Isometric Handgrip (↑ Afterload)?',
    choices: [
      'Mitral Regurgitation, Aortic Regurgitation, and VSD (backward/shunt leaks)',
      'Aortic Stenosis, Hypertrophic Cardiomyopathy, and MVP',
      'Tricuspid Regurgitation, Mitral Stenosis, and AS',
      'Only Right-Sided Murmurs (TR and Pulmonic Stenosis)',
    ],
    correctIndex: 0,
    explanation: 'Raising aortic exit resistance forces backward-leaking lesions (MR, AR) and systemic-to-pulmonary shunts (VSD, PDA) to push MORE volume across the abnormal path!',
  },
  {
    prompt: 'During a physical exam, Amyl Nitrite (a potent arterial vasodilator) is administered. Which murmur gets SOFTER because forward outflow out the aorta becomes easier?',
    choices: [
      'Mitral Regurgitation (MR)',
      'Aortic Stenosis (AS)',
      'Hypertrophic Cardiomyopathy (HCM)',
      'Mitral Valve Prolapse (MVP)',
    ],
    correctIndex: 0,
    explanation: 'Amyl Nitrite drops systemic afterload, encouraging blood to exit forward into the aorta rather than leaking backward into the LA (so MR, AR, VSD soften while AS & HCM worsen).',
  },
];
