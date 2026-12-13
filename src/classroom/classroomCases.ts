import { CYCLE_CONDITION_CATALOG } from '../cycle/catalog';
import { createPrng } from '../cycle/prng';
import { generateMcqOptions } from '../cycle/spacedRepetition';
import { CycleConditionId } from '../cycle/types';

export interface ClassroomCase {
  id: string;
  shortLabel: string;
  title: string;
  vignette: string;
  vitals: string;
  conditionId: CycleConditionId;
  choices: CycleConditionId[];
  demoDistribution: Partial<Record<CycleConditionId, number>>;
  demoReasonings: Partial<Record<CycleConditionId, string>>;
  talkingPoints: Partial<Record<CycleConditionId, string>>;
}

function hashSalt(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 13579;
}

/**
 * Deterministically shuffles a case's MCQ choices using the room code + case id
 * so Instructor and all Students see identical randomized A/B/C/D options.
 */
export function getShuffledCaseChoices(c: ClassroomCase, salt: string): CycleConditionId[] {
  const rng = createPrng(hashSalt(`${salt}:${c.id}`));
  const arr = [...c.choices];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const CLASSROOM_CASES: ClassroomCase[] = [
  {
    id: 'case-1',
    shortLabel: 'Case 1',
    title: '73M Exertional Lightheadedness & Chest Tightness',
    vignette:
      'A 73-year-old man presents with exertional lightheadedness and chest tightness. Analyze the Wiggers curves, PV loop, and phonocardiogram.',
    vitals: 'Age 73 · M · HR 74',
    conditionId: 'aortic_stenosis',
    choices: ['high_afterload', 'mitral_regurgitation', 'aortic_stenosis', 'hfpef'],
    demoDistribution: {
      aortic_stenosis: 56,
      high_afterload: 24,
      mitral_regurgitation: 12,
      hfpef: 8,
    },
    demoReasonings: {
      aortic_stenosis: 'LV systolic pressure spikes far above Aortic pressure with a prominent systolic murmur.',
      high_afterload: 'Both LV pressure and PV loop height are very tall.',
      mitral_regurgitation: 'There is a systolic murmur between S1 and S2.',
    },
    talkingPoints: {
      high_afterload:
        'Point directly at the systolic gap between the blue LV curve and red Aortic curve: in pure systemic hypertension (High Afterload), Aortic pressure rises WITH LV pressure. A wide LV–Aorta gradient proves Aortic Stenosis.',
      mitral_regurgitation:
        'Look at the murmur envelope and LA pressure: MR is holosystolic with a tall LA v-wave and loss of vertical IVC; AS is crescendo-decrescendo with a huge LV–Aorta gradient.',
    },
  },
  {
    id: 'case-2',
    shortLabel: 'Case 2',
    title: '65F Acute Dyspnea Following Ischemic Event',
    vignette:
      'A 65-year-old woman develops sudden dyspnea several days after an acute coronary event. Analyze the pressures, PV loop, and phonocardiogram.',
    vitals: 'Age 65 · F · HR 84',
    conditionId: 'mitral_regurgitation',
    choices: ['aortic_stenosis', 'mitral_regurgitation', 'hfref', 'aortic_regurgitation'],
    demoDistribution: {
      mitral_regurgitation: 60,
      hfref: 18,
      aortic_stenosis: 14,
      aortic_regurgitation: 8,
    },
    demoReasonings: {
      mitral_regurgitation: 'Tilted right border during contraction (loss of true vertical IVC), prominent LA v-wave, and holosystolic murmur.',
      hfref: 'Elevated EDV and an extra diastolic filling sound.',
    },
    talkingPoints: {
      hfref:
        'Both have high EDV and S3! Look at the right side of the PV loop (IVC) and the teal LA curve: MR loses vertical isovolumetric contraction because blood leaks backward into the LA immediately, spiking a tall v-wave.',
      aortic_stenosis:
        'Notice LV peak matches Aorta here — there is no aortic gradient; the systolic leak goes backward into the LA.',
    },
  },
  {
    id: 'case-3',
    shortLabel: 'Case 3',
    title: '58M Exertional Fatigue & Neck Pulsations',
    vignette:
      'A 58-year-old man presents with progressive exertional fatigue and prominent neck pulsations. Inspect the Wiggers curves, PV loop, and phonocardiogram.',
    vitals: 'Age 58 · M · HR 82',
    conditionId: 'aortic_regurgitation',
    choices: ['mitral_stenosis', 'high_preload', 'aortic_regurgitation', 'mitral_regurgitation'],
    demoDistribution: {
      aortic_regurgitation: 58,
      high_preload: 18,
      mitral_stenosis: 14,
      mitral_regurgitation: 10,
    },
    demoReasonings: {
      aortic_regurgitation: 'Rapid aortic diastolic runoff with wide pulse pressure, loss of vertical IVR, and early diastolic murmur.',
      high_preload: 'Very large EDV and wide PV loop.',
    },
    talkingPoints: {
      high_preload:
        'Look at two clues that rule out simple high preload: (1) Aortic DBP drops sharply with a blunted dicrotic notch, and (2) LV volume increases right after S2 during relaxation because aortic blood leaks back into the LV.',
      mitral_stenosis:
        'Check LV volume and pressures: MS has a small LV EDV and elevated LA pressure; AR has a large dilated LV EDV and an early decrescendo diastolic murmur right after S2.',
    },
  },
  {
    id: 'case-4',
    shortLabel: 'Case 4',
    title: '42F Progressive Dyspnea & Reduced Exercise Tolerance',
    vignette:
      'A 42-year-old woman presents with progressive shortness of breath when lying flat and reduced exercise tolerance. Inspect the pressures, PV loop, and phonocardiogram.',
    vitals: 'Age 42 · F · HR 86',
    conditionId: 'mitral_stenosis',
    choices: ['hfpef', 'aortic_regurgitation', 'normal', 'mitral_stenosis'],
    demoDistribution: {
      mitral_stenosis: 62,
      hfpef: 20,
      aortic_regurgitation: 12,
      normal: 6,
    },
    demoReasonings: {
      mitral_stenosis: 'High LA pressure far above LV diastolic pressure, small LV EDV, and diastolic rumble.',
      hfpef: 'Elevated LA pressures and small LV cavity.',
    },
    talkingPoints: {
      hfpef:
        'Compare the LV diastolic pressure (blue) vs LA pressure (teal): in HFpEF, BOTH LA and LV EDP rise together. In Mitral Stenosis, LA pressure stays much higher than LV EDP across diastole — a true transmitral gradient.',
    },
  },
  {
    id: 'case-5',
    shortLabel: 'Case 5',
    title: '66M Dyspnea & Lower-Extremity Edema',
    vignette:
      'A 66-year-old man presents 1 year after a myocardial infarction with dyspnea and lower-extremity swelling. Analyze the Wiggers curves, PV loop, and phonocardiogram.',
    vitals: 'Age 66 · M · HR 92',
    conditionId: 'hfref',
    choices: ['high_afterload', 'hfref', 'mitral_regurgitation', 'hfpef'],
    demoDistribution: {
      hfref: 64,
      mitral_regurgitation: 18,
      hfpef: 12,
      high_afterload: 6,
    },
    demoReasonings: {
      hfref: 'High ESV and EDV, markedly reduced EF, flattened ESPVR slope, and extra filling sound.',
      mitral_regurgitation: 'High EDV and audible S3.',
    },
    talkingPoints: {
      mitral_regurgitation:
        'Point to the left border (ESV): in MR, ESV stays low because blood unloads backward into the LA. In HFrEF, weak contractility shifts ESV far rightward, markedly reducing ejection fraction.',
    },
  },
  {
    id: 'case-6',
    shortLabel: 'Case 6',
    title: '71F Exertional Dyspnea & Chronic Hypertension',
    vignette:
      'A 71-year-old woman with longstanding hypertension presents with exertional dyspnea. Inspect the Wiggers curves, PV loop, and phonocardiogram.',
    vitals: 'Age 71 · F · HR 78',
    conditionId: 'hfpef',
    choices: ['aortic_stenosis', 'high_afterload', 'hfref', 'hfpef'],
    demoDistribution: {
      hfpef: 58,
      high_afterload: 22,
      aortic_stenosis: 12,
      hfref: 8,
    },
    demoReasonings: {
      hfpef: 'Preserved EF with upward-shifted diastolic LV pressure (EDPVR), tall LA a-wave, and S4 sound.',
      high_afterload: 'Elevated systemic blood pressure and preserved systolic squeeze.',
    },
    talkingPoints: {
      high_afterload:
        'Look at the bottom diastolic curve (EDPVR) and the LA a-wave: in HFpEF, impaired relaxation & stiffness elevate LV EDP and produce a prominent S4 during atrial contraction.',
    },
  },
];

export function buildCustomClassroomCase(conditionId: CycleConditionId, seed: number): ClassroomCase {
  const meta = CYCLE_CONDITION_CATALOG[conditionId];
  const allIds = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];
  const rng = createPrng(seed);
  const choices = generateMcqOptions(conditionId, allIds, rng, 4);
  return {
    id: `custom-${conditionId}-${seed}`,
    shortLabel: 'Custom',
    title: 'Live Custom Classroom Case',
    vignette:
      'Analyze the Wiggers pressures, PV loop, ECG, and phonocardiogram live with your instructor to identify this hemodynamic state.',
    vitals: 'Live Classroom Simulation',
    conditionId,
    choices,
    demoDistribution: { [conditionId]: 65 },
    demoReasonings: { [conditionId]: meta.keyFindings[0] },
    talkingPoints: {},
  };
}
