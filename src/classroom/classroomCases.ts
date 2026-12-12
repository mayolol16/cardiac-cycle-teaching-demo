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

export const CLASSROOM_CASES: ClassroomCase[] = [
  {
    id: 'case-1',
    shortLabel: 'Case 1',
    title: '73M Exertional Syncope & Narrow Pulse Pressure',
    vignette:
      'A 73-year-old man presents with exertional lightheadedness and angina. Cardiac catheterization & phonocardiogram reveal a loud crescendo-decrescendo systolic murmur.',
    vitals: 'HR 74 · BP 108/74 · EF 53%',
    conditionId: 'aortic_stenosis',
    choices: ['aortic_stenosis', 'high_afterload', 'mitral_regurgitation', 'hfpef'],
    demoDistribution: {
      aortic_stenosis: 56,
      high_afterload: 24,
      mitral_regurgitation: 12,
      hfpef: 8,
    },
    demoReasonings: {
      aortic_stenosis: 'LV systolic pressure spikes to ~174 mmHg while Aortic pressure stays ~108 mmHg — huge systolic gradient + diamond systolic murmur.',
      high_afterload: 'Both LV pressure and PV loop height are very tall.',
      mitral_regurgitation: 'There is a systolic murmur between S1 and S2.',
    },
    talkingPoints: {
      high_afterload:
        'Point directly at the systolic gap between the blue LV curve (174 mmHg) and red Aortic curve (108 mmHg): in pure systemic hypertension (High Afterload), Aortic pressure rises WITH LV pressure. A >50 mmHg gradient proves Aortic Stenosis!',
      mitral_regurgitation:
        'Look at the murmur envelope and LA pressure: MR is flat/holosystolic with a giant LA v-wave and loss of vertical IVC; AS is diamond-shaped with a huge LV–Aorta gradient.',
    },
  },
  {
    id: 'case-2',
    shortLabel: 'Case 2',
    title: '65F Acute Dyspnea & Giant LA v-Wave',
    vignette:
      'A 65-year-old woman develops sudden dyspnea and a loud blowing holosystolic murmur radiating to the axilla following papillary muscle ischemia.',
    vitals: 'HR 84 · BP 114/74 · Giant LA v-wave',
    conditionId: 'mitral_regurgitation',
    choices: ['mitral_regurgitation', 'aortic_stenosis', 'aortic_regurgitation', 'hfref'],
    demoDistribution: {
      mitral_regurgitation: 60,
      hfref: 18,
      aortic_stenosis: 14,
      aortic_regurgitation: 8,
    },
    demoReasonings: {
      mitral_regurgitation: 'No true vertical isovolumetric contraction on the PV loop, giant LA v-wave (~29 mmHg), and holosystolic murmur + S3.',
      hfref: 'Elevated EDV and an S3 gallop during rapid filling.',
    },
    talkingPoints: {
      hfref:
        'Both have high EDV and S3! Look at the right side of the PV loop (IVC) and the teal LA curve: MR loses vertical isovolumetric contraction because blood leaks backward into the LA immediately, spiking a giant v-wave.',
      aortic_stenosis:
        'Notice LV peak (118 mmHg) matches Aorta (114 mmHg) here — there is no aortic gradient; the leak is backward across the mitral valve.',
    },
  },
  {
    id: 'case-3',
    shortLabel: 'Case 3',
    title: '58M Bounding Pulses & Wide Pulse Pressure',
    vignette:
      'A 58-year-old man with bicuspid aortic root dilation has bounding carotid pulses ("water-hammer pulse") and an early diastolic blowing murmur.',
    vitals: 'HR 82 · BP 152/46 · Pulse Pressure 106 mmHg',
    conditionId: 'aortic_regurgitation',
    choices: ['aortic_regurgitation', 'mitral_stenosis', 'mitral_regurgitation', 'high_preload'],
    demoDistribution: {
      aortic_regurgitation: 58,
      high_preload: 18,
      mitral_stenosis: 14,
      mitral_regurgitation: 10,
    },
    demoReasonings: {
      aortic_regurgitation: 'Wide pulse pressure (152/46), rapid aortic diastolic runoff, loss of vertical isovolumetric relaxation, and early diastolic decrescendo murmur.',
      high_preload: 'Very large EDV (~172 mL) and wide PV loop.',
    },
    talkingPoints: {
      high_preload:
        'Look at two clues that rule out simple high preload: (1) Aortic DBP plunges to 46 mmHg with a diminished dicrotic notch, and (2) LV volume climbs immediately after S2 during IVR because aortic blood leaks back into the LV.',
      mitral_stenosis:
        'Check timing & pressures: MS has a small LV EDV and elevated LA pressure; AR has a huge dilated LV EDV and an early decrescendo diastolic murmur right after S2.',
    },
  },
  {
    id: 'case-4',
    shortLabel: 'Case 4',
    title: '42F Orthopnea, Opening Snap & Diastolic Rumble',
    vignette:
      'A 42-year-old woman with a history of childhood rheumatic fever develops progressive dyspnea on exertion and pulmonary congestion.',
    vitals: 'HR 86 · BP 110/76 · High LA Mean ~22 mmHg',
    conditionId: 'mitral_stenosis',
    choices: ['mitral_stenosis', 'aortic_regurgitation', 'hfpef', 'normal'],
    demoDistribution: {
      mitral_stenosis: 62,
      hfpef: 20,
      aortic_regurgitation: 12,
      normal: 6,
    },
    demoReasonings: {
      mitral_stenosis: 'High LA pressure (~22–27 mmHg) far above LV diastolic pressure (~7 mmHg), small LV EDV (~88 mL), and opening snap + diastolic rumble.',
      hfpef: 'Elevated LA pressures and small LV cavity.',
    },
    talkingPoints: {
      hfpef:
        'Compare the LV diastolic pressure (blue) vs LA pressure (teal): in HFpEF, BOTH LA and LV EDP are elevated together (~22 mmHg). In Mitral Stenosis, LV EDP is low (~7 mmHg) while LA pressure stays >20 mmHg — a true transmitral gradient!',
    },
  },
  {
    id: 'case-5',
    shortLabel: 'Case 5',
    title: '66M Post-MI Dilated Heart & S3 Gallop',
    vignette:
      'A 66-year-old man 1 year after a large anterior myocardial infarction presents with bilateral crackles, elevated JVP, and an S3 gallop.',
    vitals: 'HR 92 · BP 102/72 · EF 43%',
    conditionId: 'hfref',
    choices: ['hfref', 'hfpef', 'high_afterload', 'mitral_regurgitation'],
    demoDistribution: {
      hfref: 64,
      mitral_regurgitation: 18,
      hfpef: 12,
      high_afterload: 6,
    },
    demoReasonings: {
      hfref: 'High ESV (88 mL), high EDV (154 mL), low EF (43%), flattened ESPVR slope, and prominent S3 gallop.',
      mitral_regurgitation: 'High EDV and audible S3 gallop.',
    },
    talkingPoints: {
      mitral_regurgitation:
        'Point to the left border (ESV): in MR, ESV is low/normal (40 mL) because blood unloads backward into the LA. In HFrEF, weak contractility shifts ESV far rightward (88 mL), dropping EF to 43%!',
    },
  },
  {
    id: 'case-6',
    shortLabel: 'Case 6',
    title: '71F Longstanding Hypertension & S4 Gallop',
    vignette:
      'A 71-year-old woman with decades of poorly controlled hypertension develops exertional dyspnea and pulmonary edema despite a normal-looking LV squeeze.',
    vitals: 'HR 78 · BP 138/86 · EF 59% · LV EDP 22 mmHg',
    conditionId: 'hfpef',
    choices: ['hfpef', 'hfref', 'aortic_stenosis', 'high_afterload'],
    demoDistribution: {
      hfpef: 58,
      high_afterload: 22,
      aortic_stenosis: 12,
      hfref: 8,
    },
    demoReasonings: {
      hfpef: 'Preserved EF (59%) with steep upward-shifted EDPVR (LV EDP 22 mmHg), tall LA a-wave, and prominent S4 gallop.',
      high_afterload: 'Elevated systemic blood pressure and preserved systolic squeeze.',
    },
    talkingPoints: {
      high_afterload:
        'Look at the bottom diastolic curve (EDPVR) and the LA a-wave: in HFpEF, impaired relaxation & stiffness lift LV EDP to 22 mmHg and trigger a loud S4 during atrial kick.',
    },
  },
];

export function buildCustomClassroomCase(conditionId: CycleConditionId, seed: number): ClassroomCase {
  const meta = CYCLE_CONDITION_CATALOG[conditionId];
  const allIds = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];
  const rng = createPrng(seed);
  const choices = generateMcqOptions(conditionId, allIds, rng, 4);
  return {
    id: `custom-${conditionId}`,
    shortLabel: 'Custom',
    title: `Live Custom Scenario · ${meta.shortName}`,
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
