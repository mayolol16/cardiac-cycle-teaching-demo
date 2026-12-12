import {
  CycleConditionId,
  CyclePhaseId,
  CycleSample,
  CycleSimulation,
  HemodynamicMetrics,
  HemodynamicParams,
} from './types';

function gauss(x: number, mu: number, sigmaL: number, sigmaR = sigmaL): number {
  const s = x < mu ? sigmaL : sigmaR;
  const z = (x - mu) / s;
  return Math.exp(-0.5 * z * z);
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  if (x <= edge0) return 0;
  if (x >= edge1) return 1;
  const t = (x - edge0) / (edge1 - edge0);
  return t * t * (3 - 2 * t);
}

export function getParamsForCondition(conditionId: CycleConditionId): HemodynamicParams {
  switch (conditionId) {
    case 'normal':
      return { conditionId, hrBpm: 75, preloadFactor: 1.0, afterloadFactor: 1.0, contractilityFactor: 1.0 };
    case 'aortic_stenosis':
      return { conditionId, hrBpm: 74, preloadFactor: 1.02, afterloadFactor: 1.32, contractilityFactor: 1.1 };
    case 'mitral_regurgitation':
      return { conditionId, hrBpm: 84, preloadFactor: 1.28, afterloadFactor: 0.9, contractilityFactor: 1.08 };
    case 'aortic_regurgitation':
      return { conditionId, hrBpm: 82, preloadFactor: 1.38, afterloadFactor: 0.78, contractilityFactor: 1.12 };
    case 'mitral_stenosis':
      return { conditionId, hrBpm: 86, preloadFactor: 0.74, afterloadFactor: 0.95, contractilityFactor: 1.0 };
    case 'hfref':
      return { conditionId, hrBpm: 92, preloadFactor: 1.28, afterloadFactor: 1.04, contractilityFactor: 0.62 };
    case 'hfpef':
      return { conditionId, hrBpm: 78, preloadFactor: 0.88, afterloadFactor: 1.16, contractilityFactor: 1.02 };
    case 'high_preload':
      return { conditionId, hrBpm: 76, preloadFactor: 1.30, afterloadFactor: 1.0, contractilityFactor: 1.02 };
    case 'high_afterload':
      return { conditionId, hrBpm: 72, preloadFactor: 1.0, afterloadFactor: 1.32, contractilityFactor: 1.0 };
    case 'high_contractility':
      return { conditionId, hrBpm: 96, preloadFactor: 1.02, afterloadFactor: 1.0, contractilityFactor: 1.35 };
  }
}

export function simulateCardiacCycle(inputParams: HemodynamicParams): CycleSimulation {
  const params: HemodynamicParams = {
    ...inputParams,
    hrBpm: Math.max(45, Math.min(150, Math.round(inputParams.hrBpm))),
    preloadFactor: Math.max(0.65, Math.min(1.45, inputParams.preloadFactor)),
    afterloadFactor: Math.max(0.65, Math.min(1.45, inputParams.afterloadFactor)),
    contractilityFactor: Math.max(0.55, Math.min(1.45, inputParams.contractilityFactor)),
  };

  const cid = params.conditionId;
  const cycleSec = 60 / params.hrBpm;

  // Canonical phase bounds
  const mvcU = 0.11;
  const avoU = 0.18;
  const redEjU = 0.32;
  const avcU = 0.45;
  const mvoU = 0.54;
  const redFillU = 0.74;

  const phaseBounds: Record<CyclePhaseId, [number, number]> = {
    atrial_systole: [0.0, mvcU],
    isovolumetric_contraction: [mvcU, avoU],
    rapid_ejection: [avoU, redEjU],
    reduced_ejection: [redEjU, avcU],
    isovolumetric_relaxation: [avcU, mvoU],
    rapid_filling: [mvoU, redFillU],
    reduced_filling: [redFillU, 1.0],
  };

  // Volume targets
  let baseEdv = 120 * params.preloadFactor;
  let baseEsv = 50 * Math.pow(params.afterloadFactor, 0.55) / Math.pow(params.contractilityFactor, 0.78);

  if (cid === 'aortic_stenosis') {
    baseEdv = 124 * (params.preloadFactor / 1.02);
    baseEsv = 58 * (params.afterloadFactor / 1.32);
  } else if (cid === 'mitral_regurgitation') {
    baseEdv = 156 * (params.preloadFactor / 1.28);
    baseEsv = 40;
  } else if (cid === 'aortic_regurgitation') {
    baseEdv = 172 * (params.preloadFactor / 1.38);
    baseEsv = 54;
  } else if (cid === 'mitral_stenosis') {
    baseEdv = 88 * (params.preloadFactor / 0.74);
    baseEsv = 36;
  } else if (cid === 'hfref') {
    baseEdv = 154 * (params.preloadFactor / 1.28);
    baseEsv = 88 * (0.62 / params.contractilityFactor);
  } else if (cid === 'hfpef') {
    baseEdv = 102 * (params.preloadFactor / 0.88);
    baseEsv = 42;
  }

  const edvMl = Math.round(Math.max(70, Math.min(200, baseEdv)));
  const esvMl = Math.round(Math.max(22, Math.min(edvMl - 16, baseEsv)));
  const svMl = edvMl - esvMl;
  const efPct = Math.round((svMl / edvMl) * 100);
  const coLMin = Number(((params.hrBpm * svMl) / 1000).toFixed(2));

  // Pressure targets
  let dbpMmHg = 80 * params.afterloadFactor;
  let sbpMmHg = dbpMmHg + 40 * params.contractilityFactor * Math.pow(svMl / 70, 0.45);
  let lvPeakMmHg = sbpMmHg + 3;
  let edpMmHg = 8 + (params.preloadFactor - 1) * 10;
  let laBaseMmHg = 6 + (params.preloadFactor - 1) * 6;
  let laAWaveExtra = 5;
  let laVWaveExtra = 6;

  if (cid === 'aortic_stenosis') {
    dbpMmHg = 74;
    sbpMmHg = 108;
    lvPeakMmHg = 174;
    edpMmHg = 14;
    laBaseMmHg = 10;
    laAWaveExtra = 8;
  } else if (cid === 'mitral_regurgitation') {
    dbpMmHg = 74;
    sbpMmHg = 114;
    lvPeakMmHg = 118;
    edpMmHg = 14;
    laBaseMmHg = 11;
    laVWaveExtra = 18; // Giant LA v-wave (~29 mmHg)
  } else if (cid === 'aortic_regurgitation') {
    dbpMmHg = 46;
    sbpMmHg = 152;
    lvPeakMmHg = 156;
    edpMmHg = 15;
    laBaseMmHg = 10;
  } else if (cid === 'mitral_stenosis') {
    dbpMmHg = 76;
    sbpMmHg = 110;
    lvPeakMmHg = 114;
    edpMmHg = 7;
    laBaseMmHg = 21; // High LA pressure throughout diastole
    laAWaveExtra = 6;
    laVWaveExtra = 6;
  } else if (cid === 'hfref') {
    dbpMmHg = 72;
    sbpMmHg = 102;
    lvPeakMmHg = 106;
    edpMmHg = 18;
    laBaseMmHg = 14;
    laVWaveExtra = 7;
  } else if (cid === 'hfpef') {
    dbpMmHg = 86;
    sbpMmHg = 138;
    lvPeakMmHg = 142;
    edpMmHg = 22;
    laBaseMmHg = 15;
    laAWaveExtra = 10;
  }

  dbpMmHg = Math.round(dbpMmHg);
  sbpMmHg = Math.round(sbpMmHg);
  lvPeakMmHg = Math.round(lvPeakMmHg);
  edpMmHg = Math.round(Math.max(4, edpMmHg));

  const hasS3 = cid === 'hfref' || cid === 'mitral_regurgitation';
  const hasS4 = cid === 'hfpef' || cid === 'aortic_stenosis';
  const murmurType: HemodynamicMetrics['murmurType'] =
    cid === 'aortic_stenosis'
      ? 'systolic_crescendo'
      : cid === 'mitral_regurgitation'
        ? 'holosystolic'
        : cid === 'aortic_regurgitation'
          ? 'diastolic_decrescendo'
          : cid === 'mitral_stenosis'
            ? 'diastolic_rumble'
            : 'none';

  const N = 240;
  const samples: CycleSample[] = [];
  const notchDrop = cid === 'aortic_regurgitation' ? 2 : 9;
  const kickFrac = cid === 'hfpef' ? 0.28 : 0.18;
  const kickVol = svMl * kickFrac;

  let maxLaVWave = 0;
  let laSum = 0;
  let maxSysGrad = 0;
  let maxDiasGrad = 0;

  for (let i = 0; i < N; i++) {
    const u = i / N;
    const timeSec = u * cycleSec;

    let phase: CyclePhaseId = 'reduced_filling';
    if (u < mvcU) phase = 'atrial_systole';
    else if (u < avoU) phase = 'isovolumetric_contraction';
    else if (u < redEjU) phase = 'rapid_ejection';
    else if (u < avcU) phase = 'reduced_ejection';
    else if (u < mvoU) phase = 'isovolumetric_relaxation';
    else if (u < redFillU) phase = 'rapid_filling';

    const mitralOpen =
      cid === 'mitral_regurgitation'
        ? u < mvcU || u >= mvoU || (u >= mvcU && u < avcU) // leaks during systole
        : u < mvcU || u >= mvoU;
    const aorticOpen =
      cid === 'aortic_regurgitation'
        ? (u >= avoU && u < avcU) || (u >= avcU && u < 0.86) // leaks in diastole
        : u >= avoU && u < avcU;

    // 1. LA / JVP Pressure (with a, c, v waves)
    const aWave = laAWaveExtra * gauss(u, 0.06, 0.032, 0.032);
    const cWave = 3.5 * gauss(u, mvcU + 0.035, 0.024, 0.028);
    const vWave = laVWaveExtra * gauss(u, avcU + 0.06, 0.08, 0.045);
    const xDescent = -3.2 * gauss(u, 0.24, 0.05, 0.05);
    const yDescent =
      cid === 'mitral_stenosis'
        ? -1.8 * gauss(u, 0.64, 0.06, 0.08)
        : -4.2 * gauss(u, 0.61, 0.04, 0.07);
    const laPressure = Math.max(2, laBaseMmHg + aWave + cWave + vWave + xDescent + yDescent);
    if (u >= 0.35 && u <= 0.62) maxLaVWave = Math.max(maxLaVWave, laPressure);
    laSum += laPressure;

    // 2. LV Pressure
    let lvPressure = edpMmHg * 0.65;
    if (u < mvcU) {
      lvPressure = edpMmHg * 0.65 + (edpMmHg * 0.35 + (cid === 'hfpef' ? 4 : 2)) * gauss(u, 0.075, 0.04, 0.035);
    } else if (u < avoU) {
      const t = smoothStep(mvcU, avoU, u);
      lvPressure = edpMmHg + (dbpMmHg - edpMmHg) * t;
    } else if (u < avcU) {
      // Smooth systolic dome peaking near u = 0.29
      const sysMid = 0.295;
      const dome = gauss(u, sysMid, 0.095, 0.115);
      const baseEdge = dbpMmHg + (sbpMmHg - notchDrop - dbpMmHg) * smoothStep(avoU, avcU, u) * 0.35;
      lvPressure = Math.max(dbpMmHg * 0.92, baseEdge + (lvPeakMmHg - baseEdge) * dome);
    } else if (u < mvoU) {
      const t = smoothStep(avcU, mvoU, u);
      const startP = sbpMmHg - notchDrop - 4;
      const targetP = cid === 'mitral_stenosis' ? 8 : Math.max(4, edpMmHg * 0.5);
      lvPressure = startP - (startP - targetP) * t;
    } else {
      const t = (u - mvoU) / (1 - mvoU);
      const minP = cid === 'mitral_stenosis' ? 7 : Math.max(4, edpMmHg * 0.5);
      lvPressure = minP + (edpMmHg * 0.65 - minP) * Math.pow(t, 0.8);
    }

    // 3. Aortic Pressure (with Dicrotic Notch at avcU)
    let aorticPressure: number;
    if (u < avoU) {
      const t = (u + (1 - avcU)) / (1 - avcU + avoU);
      const endSysP = sbpMmHg - notchDrop;
      aorticPressure = endSysP - (endSysP - dbpMmHg) * Math.pow(t, 0.72);
    } else if (u < avcU) {
      const dome = gauss(u, 0.295, 0.095, 0.115);
      const notchDip = -notchDrop * gauss(u, avcU, 0.016, 0.014);
      aorticPressure = dbpMmHg + (sbpMmHg - dbpMmHg) * dome + notchDip;
    } else {
      const t = (u - avcU) / (1 - avcU + avoU);
      const dicroticBounce = (cid === 'aortic_regurgitation' ? 1 : 5) * gauss(u, avcU + 0.025, 0.015, 0.03);
      const endSysP = sbpMmHg - notchDrop;
      aorticPressure = endSysP - (endSysP - dbpMmHg) * Math.pow(t, 0.72) + dicroticBounce;
    }

    if (u >= avoU && u <= avcU) {
      maxSysGrad = Math.max(maxSysGrad, lvPressure - aorticPressure);
    }
    if (u >= mvoU && u <= 0.95) {
      maxDiasGrad = Math.max(maxDiasGrad, laPressure - lvPressure);
    }

    // 4. LV Volume
    let lvVolume = edvMl;
    const preKickVol = edvMl - kickVol;
    if (u < mvcU) {
      lvVolume = preKickVol + kickVol * smoothStep(0.01, mvcU, u);
    } else if (u < avoU) {
      // MR leaks backward during IVC!
      lvVolume =
        cid === 'mitral_regurgitation'
          ? edvMl - svMl * 0.14 * smoothStep(mvcU, avoU, u)
          : edvMl;
    } else if (u < avcU) {
      const startV = cid === 'mitral_regurgitation' ? edvMl - svMl * 0.14 : edvMl;
      const ejectFrac = u < redEjU ? 0.72 * smoothStep(avoU, redEjU, u) : 0.72 + 0.28 * smoothStep(redEjU, avcU, u);
      lvVolume = startV - (startV - esvMl) * ejectFrac;
    } else if (u < mvoU) {
      // AR leaks backward during IVR!
      lvVolume =
        cid === 'aortic_regurgitation'
          ? esvMl + svMl * 0.16 * smoothStep(avcU, mvoU, u)
          : esvMl;
    } else if (u < redFillU) {
      const startV = cid === 'aortic_regurgitation' ? esvMl + svMl * 0.16 : esvMl;
      const rapidGain = (preKickVol - startV) * 0.82;
      lvVolume = startV + rapidGain * smoothStep(mvoU, redFillU, u);
    } else {
      const startV = cid === 'aortic_regurgitation' ? esvMl + svMl * 0.16 : esvMl;
      const afterRapid = startV + (preKickVol - startV) * 0.82;
      lvVolume = afterRapid + (preKickVol - afterRapid) * smoothStep(redFillU, 1.0, u);
    }

    // 5. Synchronized ECG (Lead II)
    const pWave = 0.14 * gauss(u, 0.04, 0.018, 0.02);
    const qWave = -0.10 * gauss(u, 0.095, 0.008, 0.008);
    const rWave = 1.05 * gauss(u, 0.112, 0.010, 0.010);
    const sWave = -0.22 * gauss(u, 0.130, 0.009, 0.010);
    const tWave = 0.26 * gauss(u, 0.365, 0.042, 0.028);
    const ecgMv = pWave + qWave + rWave + sWave + tWave;

    // 6. Phonocardiogram (S1, S2, S3, S4 + Murmurs)
    const s1Env = gauss(u, mvcU + 0.012, 0.012, 0.015);
    const s2Env = gauss(u, avcU + 0.010, 0.011, 0.013);
    const s3Env = hasS3 ? 0.55 * gauss(u, 0.625, 0.012, 0.014) : 0;
    const s4Env = hasS4 ? 0.52 * gauss(u, 0.075, 0.011, 0.013) : 0;

    let murmurAmp = 0;
    if (murmurType === 'systolic_crescendo' && u >= avoU && u <= avcU) {
      murmurAmp = 0.72 * gauss(u, (avoU + avcU) * 0.52, 0.065, 0.065);
    } else if (murmurType === 'holosystolic' && u >= mvcU + 0.02 && u <= avcU) {
      murmurAmp = 0.62 * smoothStep(mvcU + 0.02, avoU + 0.02, u) * (1 - 0.15 * smoothStep(redEjU, avcU, u));
    } else if (murmurType === 'diastolic_decrescendo' && u >= avcU + 0.02 && u <= 0.90) {
      murmurAmp = 0.68 * Math.exp(-5.2 * (u - (avcU + 0.02)));
    } else if (murmurType === 'diastolic_rumble' && u >= mvoU + 0.02 && u <= 0.96) {
      const os = 0.65 * gauss(u, mvoU + 0.015, 0.008, 0.008);
      const rumble = 0.42 * (0.4 + 0.6 * Math.exp(-2.8 * (u - mvoU)) + 0.35 * gauss(u, 0.06, 0.04, 0.03));
      murmurAmp = Math.max(os, rumble);
    }

    const carrier = Math.sin(u * Math.PI * 68);
    const phonoAmp = (s1Env * 0.95 + s2Env * 0.85 + s3Env + s4Env + murmurAmp * 0.55) * carrier;

    let soundEvent: CycleSample['soundEvent'] = null;
    if (Math.abs(u - (mvcU + 0.012)) < 0.018) soundEvent = 'S1';
    else if (Math.abs(u - (avcU + 0.010)) < 0.018) soundEvent = 'S2';
    else if (hasS3 && Math.abs(u - 0.625) < 0.018) soundEvent = 'S3';
    else if (hasS4 && Math.abs(u - 0.075) < 0.018) soundEvent = 'S4';

    samples.push({
      u,
      timeSec,
      phase,
      lvPressure: Number(lvPressure.toFixed(1)),
      aorticPressure: Number(aorticPressure.toFixed(1)),
      laPressure: Number(laPressure.toFixed(1)),
      lvVolume: Number(lvVolume.toFixed(1)),
      ecgMv: Number(ecgMv.toFixed(3)),
      phonoAmp: Number(phonoAmp.toFixed(3)),
      murmurAmp: Number(murmurAmp.toFixed(3)),
      mitralOpen,
      aorticOpen,
      soundEvent,
    });
  }

  const metrics: HemodynamicMetrics = {
    hrBpm: params.hrBpm,
    edvMl,
    esvMl,
    svMl,
    efPct,
    coLMin,
    sbpMmHg,
    dbpMmHg,
    lvPeakMmHg,
    pulsePressureMmHg: sbpMmHg - dbpMmHg,
    mapMmHg: Math.round(dbpMmHg + (sbpMmHg - dbpMmHg) / 3),
    edpMmHg,
    laPeakVWaveMmHg: Math.round(maxLaVWave),
    laMeanMmHg: Math.round(laSum / N),
    systolicGradientMmHg: Math.round(Math.max(0, maxSysGrad)),
    diastolicGradientMmHg: Math.round(Math.max(0, maxDiasGrad)),
    hasS3,
    hasS4,
    murmurType,
  };

  return {
    params,
    metrics,
    samples,
    phaseBounds,
    valveEvents: { mvcU, avoU, avcU, mvoU },
  };
}
