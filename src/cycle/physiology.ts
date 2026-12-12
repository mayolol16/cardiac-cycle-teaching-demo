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

/**
 * Suga-Sagawa normalized double-Hill time-varying LV elastance e(tau), tau in [0, 1].
 */
function rawDoubleHill(tau: number): number {
  const m1 = 1.9;
  const m2 = 21.9;
  const t1 = 0.24;
  const t2 = 0.37;
  const a = Math.pow(tau / t1, m1);
  const b = Math.pow(tau / t2, m2);
  return (a / (1 + a)) * (1 / (1 + b));
}

const DOUBLE_HILL_PEAK = (() => {
  let maxVal = 0;
  for (let i = 0; i < 1000; i++) {
    maxVal = Math.max(maxVal, rawDoubleHill(i / 1000));
  }
  return maxVal || 1;
})();

function lvActivation(u: number): number {
  const tau = ((u - 0.105) % 1 + 1) % 1;
  return rawDoubleHill(tau) / DOUBLE_HILL_PEAK;
}

/** Smooth raised-cosine atrial elastance centered in atrial systole (u = 0.068). */
function laActivation(u: number): number {
  let d = Math.abs(u - 0.068);
  if (d > 0.5) d = 1 - d;
  if (d >= 0.055) return 0;
  return 0.5 * (1 + Math.cos((Math.PI * d) / 0.055));
}

interface OdeCircuitConfig {
  pPv: number; // pulmonary venous source pressure (mmHg)
  rPv: number; // pulmonary venous inflow resistance (mmHg*s/mL)
  ees: number; // LV end-systolic elastance E_es (mmHg/mL)
  v0: number; // LV unstressed volume V_0 (mL)
  pb: number; // EDPVR baseline pressure offset (mmHg)
  aEd: number; // EDPVR passive exponential coefficient (mmHg)
  betaEd: number; // EDPVR diastolic stiffness exponent (1/mL)
  rSys: number; // systemic vascular resistance (mmHg*s/mL)
  cAo: number; // arterial compliance (mL/mmHg)
  zc: number; // characteristic aortic impedance (mmHg*s/mL)
  rMvFwd: number; // forward mitral resistance
  rMvReg: number; // backward mitral leak resistance (1e9 = competent)
  rAvFwd: number; // forward aortic resistance
  rAvReg: number; // backward aortic leak resistance (1e9 = competent)
  eLaMin: number; // passive LA elastance
  eLaMax: number; // peak active LA elastance
  vLa0: number; // LA unstressed volume
}

const BASE_CIRCUIT: OdeCircuitConfig = {
  pPv: 8.6,
  rPv: 0.015,
  ees: 2.55,
  v0: 10,
  pb: 1.5,
  aEd: 0.9,
  betaEd: 0.0195,
  rSys: 0.98,
  cAo: 1.75,
  zc: 0.042,
  rMvFwd: 0.008,
  rMvReg: 1e9,
  rAvFwd: 0.007,
  rAvReg: 1e9,
  eLaMin: 0.16,
  eLaMax: 0.34,
  vLa0: 10,
};

function getCircuitForCondition(cid: CycleConditionId): OdeCircuitConfig {
  switch (cid) {
    case 'normal':
      return { ...BASE_CIRCUIT };
    case 'high_preload':
      return { ...BASE_CIRCUIT, pPv: 14.5, ees: 2.58, rSys: 0.9 };
    case 'high_afterload':
      return { ...BASE_CIRCUIT, rSys: 1.48, pPv: 9.2 };
    case 'high_contractility':
      return { ...BASE_CIRCUIT, ees: 3.55, pPv: 8.6, rSys: 0.78 };
    case 'aortic_stenosis':
      return {
        ...BASE_CIRCUIT,
        pPv: 12.2,
        ees: 2.85,
        rAvFwd: 0.148,
        rSys: 0.9,
        cAo: 1.85,
        betaEd: 0.0235,
      };
    case 'mitral_regurgitation':
      return {
        ...BASE_CIRCUIT,
        pPv: 16.8,
        ees: 2.52,
        rMvReg: 0.175,
        rSys: 1.18,
        cAo: 1.65,
        eLaMin: 0.27,
        eLaMax: 0.48,
      };
    case 'aortic_regurgitation':
      return {
        ...BASE_CIRCUIT,
        pPv: 12.2,
        ees: 2.75,
        rAvReg: 0.24,
        rSys: 1.04,
        cAo: 1.12,
      };
    case 'mitral_stenosis':
      return {
        ...BASE_CIRCUIT,
        pPv: 22.0,
        ees: 2.6,
        rMvFwd: 0.155,
        rSys: 1.16,
        cAo: 1.75,
        eLaMin: 0.24,
        eLaMax: 0.48,
      };
    case 'hfref':
      return {
        ...BASE_CIRCUIT,
        pPv: 13.8,
        ees: 1.08,
        rSys: 0.88,
        cAo: 1.75,
        betaEd: 0.0175,
      };
    case 'hfpef':
      return {
        ...BASE_CIRCUIT,
        pPv: 18.8,
        ees: 2.95,
        rSys: 1.24,
        cAo: 1.65,
        aEd: 1.18,
        betaEd: 0.0305,
      };
  }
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
      return { conditionId, hrBpm: 76, preloadFactor: 1.3, afterloadFactor: 1.0, contractilityFactor: 1.02 };
    case 'high_afterload':
      return { conditionId, hrBpm: 72, preloadFactor: 1.0, afterloadFactor: 1.32, contractilityFactor: 1.0 };
    case 'high_contractility':
      return { conditionId, hrBpm: 96, preloadFactor: 1.02, afterloadFactor: 1.0, contractilityFactor: 1.35 };
  }
}

/** Evaluates passive LV end-diastolic pressure-volume relation: P = P_b + A * (exp(beta * (V - V0)) - 1). */
export function evaluateEdpvrPressure(edpvr: { pb: number; a: number; beta: number; v0: number }, volumeMl: number): number {
  const excess = Math.max(0, Math.min(240, volumeMl - edpvr.v0));
  return edpvr.pb + edpvr.a * (Math.exp(edpvr.beta * excess) - 1);
}

/** Evaluates end-systolic LV elastance curve: P = E_es * (V - V0) + P_EDPVR(V). */
export function evaluateEspvrPressure(
  espvr: { ees: number; v0: number },
  edpvr: { pb: number; a: number; beta: number; v0: number },
  volumeMl: number
): number {
  return espvr.ees * Math.max(0, volumeMl - espvr.v0) + evaluateEdpvrPressure(edpvr, volumeMl);
}

/**
 * Coupled 3-state hemodynamic ODE engine (Suga-Sagawa LV elastance + active LA + 3-element Windkessel)
 * integrated via 4th-order Runge-Kutta (RK4) to steady state.
 */
export function simulateCardiacCycle(inputParams: HemodynamicParams): CycleSimulation {
  const params: HemodynamicParams = {
    ...inputParams,
    hrBpm: Math.max(45, Math.min(150, Math.round(inputParams.hrBpm))),
    preloadFactor: Math.max(0.65, Math.min(1.45, inputParams.preloadFactor)),
    afterloadFactor: Math.max(0.65, Math.min(1.45, inputParams.afterloadFactor)),
    contractilityFactor: Math.max(0.55, Math.min(1.45, inputParams.contractilityFactor)),
  };

  const cid = params.conditionId;
  const def = getParamsForCondition(cid);
  const baseCfg = getCircuitForCondition(cid);

  // Smooth continuous scaling relative to each condition's nominal working point
  const preloadRatio = params.preloadFactor / def.preloadFactor;
  const afterloadRatio = params.afterloadFactor / def.afterloadFactor;
  const contractilityRatio = params.contractilityFactor / def.contractilityFactor;

  const cfg: OdeCircuitConfig = {
    ...baseCfg,
    pPv: Math.max(4.5, baseCfg.pPv * Math.pow(preloadRatio, 1.48)),
    rSys: Math.max(0.45, baseCfg.rSys * afterloadRatio),
    ees: Math.max(0.6, baseCfg.ees * contractilityRatio),
  };

  const cycleSec = 60 / params.hrBpm;
  const stepsPerBeat = 1200; // 5 substeps per 240 output frames
  const dt = cycleSec / stepsPerBeat;
  const pVen = 4.0;

  const pEdpvr = (v: number) => cfg.pb + cfg.aEd * (Math.exp(cfg.betaEd * Math.max(0, Math.min(240, v - cfg.v0))) - 1);
  const pLvFn = (u: number, v: number) => lvActivation(u) * cfg.ees * Math.max(0, v - cfg.v0) + pEdpvr(v);
  const pLaFn = (u: number, vLa: number) =>
    (cfg.eLaMin + (cfg.eLaMax - cfg.eLaMin) * laActivation(u)) * Math.max(2, vLa - cfg.vLa0);

  const computeFlows = (u: number, vLa: number, vLv: number, pWk: number) => {
    const pLa = pLaFn(u, vLa);
    const pLv = pLvFn(u, vLv);
    const qPv = (cfg.pPv - pLa) / cfg.rPv;

    let qMv = 0;
    if (pLa > pLv) {
      qMv = (pLa - pLv) / cfg.rMvFwd;
    } else if (cfg.rMvReg < 1e6) {
      qMv = (pLa - pLv) / cfg.rMvReg;
    }

    let qAv = 0;
    if (pLv > pWk) {
      qAv = (pLv - pWk) / (cfg.rAvFwd + cfg.zc);
    } else if (cfg.rAvReg < 1e6) {
      qAv = (pLv - pWk) / (cfg.rAvReg + cfg.zc);
    }

    const pAo = pWk + cfg.zc * qAv;
    const qSys = (pWk - pVen) / cfg.rSys;
    return { pLa, pLv, pAo, qPv, qMv, qAv, qSys };
  };

  const rk4Step = (state: [number, number, number], u0: number, uMid: number, u1: number) => {
    const deriv = (u: number, la: number, lv: number, wk: number): [number, number, number] => {
      const f = computeFlows(u, la, lv, wk);
      return [f.qPv - f.qMv, f.qMv - f.qAv, (f.qAv - f.qSys) / cfg.cAo];
    };
    const [la0, lv0, wk0] = state;
    const k1 = deriv(u0, la0, lv0, wk0);
    const k2 = deriv(uMid, la0 + 0.5 * dt * k1[0], lv0 + 0.5 * dt * k1[1], wk0 + 0.5 * dt * k1[2]);
    const k3 = deriv(uMid, la0 + 0.5 * dt * k2[0], lv0 + 0.5 * dt * k2[1], wk0 + 0.5 * dt * k2[2]);
    const k4 = deriv(u1, la0 + dt * k3[0], lv0 + dt * k3[1], wk0 + dt * k3[2]);
    state[0] = Math.max(12, la0 + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]));
    state[1] = Math.max(14, lv0 + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]));
    state[2] = Math.max(15, wk0 + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]));
  };

  // Run 14 cycles to reach periodic steady state
  const state: [number, number, number] = [56, 115, 78];
  for (let beat = 0; beat < 14; beat++) {
    for (let s = 0; s < stepsPerBeat; s++) {
      const u0 = s / stepsPerBeat;
      const uMid = (s + 0.5) / stepsPerBeat;
      const u1 = ((s + 1) % stepsPerBeat) / stepsPerBeat;
      rk4Step(state, u0, uMid, u1);
    }
  }

  // Record final 240-sample steady-state beat
  const N = 240;
  interface RawFrame {
    u: number;
    timeSec: number;
    lvPressure: number;
    aorticPressure: number;
    laPressure: number;
    lvVolume: number;
    qMv: number;
    qAv: number;
    mvFwd: boolean;
    avFwd: boolean;
  }
  const rawFrames: RawFrame[] = [];

  for (let i = 0; i < N; i++) {
    const u = i / N;
    const f = computeFlows(u, state[0], state[1], state[2]);
    rawFrames.push({
      u,
      timeSec: u * cycleSec,
      lvPressure: f.pLv,
      aorticPressure: f.pAo,
      laPressure: f.pLa,
      lvVolume: state[1],
      qMv: f.qMv,
      qAv: f.qAv,
      mvFwd: f.qMv > 2.5,
      avFwd: f.qAv > 5.0,
    });
    for (let j = 0; j < 5; j++) {
      const s = i * 5 + j;
      const u0 = s / stepsPerBeat;
      const uMid = (s + 0.5) / stepsPerBeat;
      const u1 = ((s + 1) % stepsPerBeat) / stepsPerBeat;
      rk4Step(state, u0, uMid, u1);
    }
  }

  // Detect exact ODE valve crossover timestamps
  let mvcU = 0.085;
  let avoU = 0.195;
  let avcU = 0.445;
  let mvoU = 0.535;
  let foundMvc = false;
  let foundAvo = false;
  let foundAvc = false;
  let foundMvo = false;

  for (let i = 0; i < N; i++) {
    const prev = rawFrames[(i - 1 + N) % N];
    const curr = rawFrames[i];
    if (!foundMvc && prev.mvFwd && !curr.mvFwd && curr.u >= 0.04 && curr.u <= 0.24) {
      mvcU = Number(curr.u.toFixed(3));
      foundMvc = true;
    }
    if (!foundAvo && !prev.avFwd && curr.avFwd && curr.u >= 0.09 && curr.u <= 0.34) {
      avoU = Number(curr.u.toFixed(3));
      foundAvo = true;
    }
    if (!foundAvc && prev.avFwd && !curr.avFwd && curr.u >= 0.28 && curr.u <= 0.62) {
      avcU = Number(curr.u.toFixed(3));
      foundAvc = true;
    }
    if (!foundMvo && !prev.mvFwd && curr.mvFwd && curr.u >= 0.38 && curr.u <= 0.78) {
      mvoU = Number(curr.u.toFixed(3));
      foundMvo = true;
    }
  }

  // Peak LV pressure divides rapid ejection vs reduced ejection smoothly
  let peakLvIdx = Math.round(((avoU + avcU) * 0.5) * N);
  let peakLvVal = -1;
  for (let i = 0; i < N; i++) {
    if (rawFrames[i].u >= avoU && rawFrames[i].u <= avcU && rawFrames[i].lvPressure > peakLvVal) {
      peakLvVal = rawFrames[i].lvPressure;
      peakLvIdx = i;
    }
  }
  const redEjU = Number(Math.max(avoU + 0.05, Math.min(avcU - 0.04, rawFrames[peakLvIdx].u)).toFixed(3));
  const redFillU = Number(Math.min(0.92, mvoU + 0.20).toFixed(3));

  const phaseBounds: Record<CyclePhaseId, [number, number]> = {
    atrial_systole: [0.0, mvcU],
    isovolumetric_contraction: [mvcU, avoU],
    rapid_ejection: [avoU, redEjU],
    reduced_ejection: [redEjU, avcU],
    isovolumetric_relaxation: [avcU, mvoU],
    rapid_filling: [mvoU, redFillU],
    reduced_filling: [redFillU, 1.0],
  };

  // Compute macroscopic metrics directly from ODE waveforms
  let edvRaw = 0;
  let esvRaw = 999;
  let sbpRaw = 0;
  let dbpRaw = 999;
  let lvPeakRaw = 0;
  let maxLaVWave = 0;
  let laSum = 0;
  let maxSysGrad = 0;
  let maxDiasGrad = 0;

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

  // Dicrotic wave reflection bounce (display polish strictly after AVC; muted in AR)
  const notchDrop = cid === 'aortic_regurgitation' ? 1.5 : 5.5;
  const mvcIdx = Math.min(N - 1, Math.round(mvcU * N));
  const edpMmHg = Math.round(Math.max(3, rawFrames[mvcIdx].lvPressure));

  const samples: CycleSample[] = rawFrames.map((rf, idx) => {
    const u = rf.u;
    let phase: CyclePhaseId = 'reduced_filling';
    if (u < mvcU) phase = 'atrial_systole';
    else if (u < avoU) phase = 'isovolumetric_contraction';
    else if (u < redEjU) phase = 'rapid_ejection';
    else if (u < avcU) phase = 'reduced_ejection';
    else if (u < mvoU) phase = 'isovolumetric_relaxation';
    else if (u < redFillU) phase = 'rapid_filling';

    const mitralOpen = rf.qMv > 2.5 || (cid === 'mitral_regurgitation' && rf.qMv < -6);
    const aorticOpen = rf.qAv > 5.0 || (cid === 'aortic_regurgitation' && rf.qAv < -6);

    // Subtle IVC AV-valve bulging c-wave added to displayed LA/JVP tracing
    const cWave = 2.8 * gauss(u, (mvcU + avoU) * 0.5, 0.022, 0.024);
    const laDisplay = Math.max(2, rf.laPressure + cWave);

    // Incisura / dicrotic wave bounce right at AVC on Aortic trace
    const dicroticDip = -notchDrop * gauss(u, avcU + 0.002, 0.011, 0.010);
    const dicroticBounce = (cid === 'aortic_regurgitation' ? 1 : 4.2) * gauss(u, avcU + 0.026, 0.013, 0.022);
    const aoDisplay = Math.max(15, rf.aorticPressure + dicroticDip + dicroticBounce);

    if (rf.lvVolume > edvRaw) edvRaw = rf.lvVolume;
    if (rf.lvVolume < esvRaw) esvRaw = rf.lvVolume;
    if (aoDisplay > sbpRaw) sbpRaw = aoDisplay;
    if (aoDisplay < dbpRaw) dbpRaw = aoDisplay;
    if (rf.lvPressure > lvPeakRaw) lvPeakRaw = rf.lvPressure;
    if (u >= 0.30 && u <= 0.62) maxLaVWave = Math.max(maxLaVWave, laDisplay);
    laSum += laDisplay;

    if (rf.qAv > 10) maxSysGrad = Math.max(maxSysGrad, rf.lvPressure - aoDisplay);
    if (rf.qMv > 10 && u >= mvoU) maxDiasGrad = Math.max(maxDiasGrad, laDisplay - rf.lvPressure);

    // ECG aligned to MVC (QRS triggers contraction) and AVC (end of T wave)
    const pCenter = Math.max(0.032, mvcU - 0.048);
    const qrsCenter = Math.max(0.065, mvcU);
    const tCenter = Math.max(avoU + 0.06, avcU - 0.075);
    const ecgMv =
      0.14 * gauss(u, pCenter, 0.016, 0.018) -
      0.10 * gauss(u, qrsCenter - 0.016, 0.007, 0.007) +
      1.05 * gauss(u, qrsCenter, 0.009, 0.009) -
      0.22 * gauss(u, qrsCenter + 0.017, 0.008, 0.009) +
      0.26 * gauss(u, tCenter, 0.040, 0.026);

    // Phonocardiogram locked to valve transitions and ODE stenotic/regurgitant flow intensity
    const s1Center = Math.min(0.98, mvcU + 0.010);
    const s2Center = Math.min(0.98, avcU + 0.009);
    const s3Center = Math.min(0.95, mvoU + 0.085);
    const s4Center = Math.max(0.035, mvcU - 0.025);

    const s1Env = gauss(u, s1Center, 0.012, 0.015);
    const s2Env = gauss(u, s2Center, 0.011, 0.013);
    const s3Env = hasS3 ? 0.55 * gauss(u, s3Center, 0.012, 0.014) : 0;
    const s4Env = hasS4 ? 0.52 * gauss(u, s4Center, 0.011, 0.013) : 0;

    let murmurAmp = 0;
    if (murmurType === 'systolic_crescendo' && rf.qAv > 20) {
      murmurAmp = Math.min(0.85, Math.abs(rf.qAv) / 480);
    } else if (murmurType === 'holosystolic' && rf.qMv < -10) {
      murmurAmp = Math.min(0.75, 0.25 + Math.abs(rf.qMv) / 420);
    } else if (murmurType === 'diastolic_decrescendo' && rf.qAv < -10) {
      murmurAmp = Math.min(0.75, Math.abs(rf.qAv) / 380);
    } else if (murmurType === 'diastolic_rumble' && rf.qMv > 15 && u >= mvoU) {
      const os = 0.65 * gauss(u, mvoU + 0.014, 0.008, 0.008);
      const flowMurmur = Math.min(0.58, rf.qMv / 280);
      murmurAmp = Math.max(os, flowMurmur);
    }

    const carrier = Math.sin(u * Math.PI * 68 + idx * 0.001);
    const phonoAmp = (s1Env * 0.95 + s2Env * 0.85 + s3Env + s4Env + murmurAmp * 0.55) * carrier;

    let soundEvent: CycleSample['soundEvent'] = null;
    if (Math.abs(u - s1Center) < 0.018) soundEvent = 'S1';
    else if (Math.abs(u - s2Center) < 0.018) soundEvent = 'S2';
    else if (hasS3 && Math.abs(u - s3Center) < 0.018) soundEvent = 'S3';
    else if (hasS4 && Math.abs(u - s4Center) < 0.018) soundEvent = 'S4';

    return {
      u,
      timeSec: rf.timeSec,
      phase,
      lvPressure: Number(rf.lvPressure.toFixed(1)),
      aorticPressure: Number(aoDisplay.toFixed(1)),
      laPressure: Number(laDisplay.toFixed(1)),
      lvVolume: Number(rf.lvVolume.toFixed(1)),
      ecgMv: Number(ecgMv.toFixed(3)),
      phonoAmp: Number(phonoAmp.toFixed(3)),
      murmurAmp: Number(smoothStep(0, 0.02, murmurAmp) > 0 ? murmurAmp.toFixed(3) : '0'),
      mitralOpen,
      aorticOpen,
      mitralFlowMlS: Number(rf.qMv.toFixed(1)),
      aorticFlowMlS: Number(rf.qAv.toFixed(1)),
      soundEvent,
    };
  });

  // Compute exact signed Stroke Work integral: -oint P_LV dV (positive for CCW loop)
  let signedArea = 0;
  for (let i = 0; i < N; i++) {
    const a = rawFrames[i];
    const b = rawFrames[(i + 1) % N];
    signedArea += 0.5 * (a.lvPressure + b.lvPressure) * (b.lvVolume - a.lvVolume);
  }
  const strokeWorkMmHgMl = Math.round(-signedArea);

  const edvMl = Math.round(edvRaw);
  const esvMl = Math.round(esvRaw);
  const svMl = Math.max(1, edvMl - esvMl);
  const efPct = Math.round((svMl / edvMl) * 100);
  const coLMin = Number(((params.hrBpm * svMl) / 1000).toFixed(2));
  const sbpMmHg = Math.round(sbpRaw);
  const dbpMmHg = Math.round(dbpRaw);
  const lvPeakMmHg = Math.round(lvPeakRaw);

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
    espvr: { ees: Number(cfg.ees.toFixed(3)), v0: cfg.v0 },
    edpvr: { pb: cfg.pb, a: cfg.aEd, beta: cfg.betaEd, v0: cfg.v0 },
    strokeWorkMmHgMl,
  };
}

/**
 * Generates an exact Frank-Starling preload-vs-SV curve by sweeping Preload (venous return)
 * through the coupled ODE engine at fixed contractility and afterload.
 */
export function computeFrankStarlingCurve(
  contractilityFactor: number,
  afterloadFactor = 1.0
): Array<{ edvMl: number; svMl: number }> {
  const preloads = [0.66, 0.75, 0.85, 0.94, 1.02, 1.12, 1.22, 1.32, 1.42];
  return preloads.map((preloadFactor) => {
    const sim = simulateCardiacCycle({
      conditionId: 'normal',
      hrBpm: 75,
      preloadFactor,
      afterloadFactor,
      contractilityFactor,
    });
    return {
      edvMl: sim.metrics.edvMl,
      svMl: sim.metrics.svMl,
    };
  });
}
