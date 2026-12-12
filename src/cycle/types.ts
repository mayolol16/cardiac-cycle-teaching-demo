export type CyclePhaseId =
  | 'atrial_systole'
  | 'isovolumetric_contraction'
  | 'rapid_ejection'
  | 'reduced_ejection'
  | 'isovolumetric_relaxation'
  | 'rapid_filling'
  | 'reduced_filling';

export const PHASE_ORDER: CyclePhaseId[] = [
  'atrial_systole',
  'isovolumetric_contraction',
  'rapid_ejection',
  'reduced_ejection',
  'isovolumetric_relaxation',
  'rapid_filling',
  'reduced_filling',
];

export type CycleConditionId =
  | 'normal'
  | 'aortic_stenosis'
  | 'mitral_regurgitation'
  | 'aortic_regurgitation'
  | 'mitral_stenosis'
  | 'hfref'
  | 'hfpef'
  | 'high_preload'
  | 'high_afterload'
  | 'high_contractility';

export interface HemodynamicParams {
  conditionId: CycleConditionId;
  hrBpm: number;
  preloadFactor: number; // 0.70 - 1.40
  afterloadFactor: number; // 0.70 - 1.40
  contractilityFactor: number; // 0.60 - 1.40
}

export interface CycleSample {
  u: number; // 0..1 normalized cardiac cycle fraction
  timeSec: number;
  phase: CyclePhaseId;
  lvPressure: number; // mmHg
  aorticPressure: number; // mmHg
  laPressure: number; // mmHg
  lvVolume: number; // mL
  ecgMv: number; // mV
  phonoAmp: number; // arbitrary normalized sound wave
  murmurAmp: number; // murmur envelope intensity (0..1)
  mitralOpen: boolean;
  aorticOpen: boolean;
  mitralFlowMlS: number; // + forward LA -> LV, - MR leak
  aorticFlowMlS: number; // + forward LV -> Aorta, - AR leak
  soundEvent: 'S1' | 'S2' | 'S3' | 'S4' | null;
}

export interface HemodynamicMetrics {
  hrBpm: number;
  edvMl: number;
  esvMl: number;
  svMl: number;
  efPct: number;
  coLMin: number;
  sbpMmHg: number;
  dbpMmHg: number;
  lvPeakMmHg: number;
  pulsePressureMmHg: number;
  mapMmHg: number;
  edpMmHg: number;
  laPeakVWaveMmHg: number;
  laMeanMmHg: number;
  systolicGradientMmHg: number;
  diastolicGradientMmHg: number;
  hasS3: boolean;
  hasS4: boolean;
  murmurType: 'none' | 'systolic_crescendo' | 'holosystolic' | 'diastolic_decrescendo' | 'diastolic_rumble';
}

export interface CycleSimulation {
  params: HemodynamicParams;
  metrics: HemodynamicMetrics;
  samples: CycleSample[];
  phaseBounds: Record<CyclePhaseId, [number, number]>;
  valveEvents: {
    mvcU: number;
    avoU: number;
    avcU: number;
    mvoU: number;
  };
  espvr: { ees: number; v0: number };
  edpvr: { pb: number; a: number; beta: number; v0: number };
  strokeWorkMmHgMl: number;
}
