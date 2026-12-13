import { describe, expect, it } from 'vitest';
import { createPrng } from '../prng';
import {
  computeLaplaceWallStress,
  generateStep1CalcProblem,
  GUYTON_SCENARIOS,
  GuytonScenarioId,
  simulateGuytonEquilibrium,
  simulatePacemakerAp,
  simulateVentricularAp,
} from '../step1Physiology';

describe('USMLE Step 1 Cardiac Physiology Models', () => {
  it('models ventricular AP, ERP, CICR tension, and SA node automaticity accurately', () => {
    const normV = simulateVentricularAp('normal');
    const c3V = simulateVentricularAp('class_iii');
    const symV = simulateVentricularAp('sympathetic');
    const digV = simulateVentricularAp('digoxin');
    const ccbV = simulateVentricularAp('ccb_verapamil');

    expect(c3V.apd90Ms).toBeGreaterThan(normV.apd90Ms + 40);
    expect(c3V.erpMs).toBeGreaterThan(normV.erpMs + 30);
    expect(symV.peakTensionPct).toBeGreaterThan(normV.peakTensionPct);
    expect(digV.peakTensionPct).toBeGreaterThan(normV.peakTensionPct);
    expect(ccbV.peakTensionPct).toBeLessThan(normV.peakTensionPct);

    const normP = simulatePacemakerAp('normal');
    const symP = simulatePacemakerAp('sympathetic');
    const wagP = simulatePacemakerAp('parasympathetic');
    expect(symP.hrBpm).toBeGreaterThan(normP.hrBpm);
    expect(symP.phase4SlopeMvS).toBeGreaterThan(normP.phase4SlopeMvS);
    expect(wagP.hrBpm).toBeLessThan(normP.hrBpm);
  });

  it('converges Guyton CO = VR equilibrium cleanly and follows Step 1 directional shifts', () => {
    const base = simulateGuytonEquilibrium('normal');
    for (const id of Object.keys(GUYTON_SCENARIOS) as GuytonScenarioId[]) {
      const sim = simulateGuytonEquilibrium(id);
      expect(Number.isFinite(sim.eqCoLMin)).toBe(true);
      expect(Number.isFinite(sim.eqPraMmHg)).toBe(true);
      expect(sim.eqCoLMin).toBeGreaterThan(1.5);
    }

    const vol = simulateGuytonEquilibrium('volume_overload');
    expect(vol.eqCoLMin).toBeGreaterThan(base.eqCoLMin);
    expect(vol.eqPraMmHg).toBeGreaterThan(base.eqPraMmHg);

    const hem = simulateGuytonEquilibrium('hemorrhage');
    expect(hem.eqCoLMin).toBeLessThan(base.eqCoLMin);
    expect(hem.eqPraMmHg).toBeLessThan(base.eqPraMmHg);

    const ex = simulateGuytonEquilibrium('exercise_inotropy');
    expect(ex.eqCoLMin).toBeGreaterThan(base.eqCoLMin + 1.5);

    const hf = simulateGuytonEquilibrium('heart_failure');
    expect(hf.eqCoLMin).toBeLessThan(base.eqCoLMin);
    expect(hf.eqPraMmHg).toBeGreaterThan(base.eqPraMmHg);

    const tpr = simulateGuytonEquilibrium('high_tpr');
    expect(tpr.eqCoLMin).toBeLessThan(base.eqCoLMin);
  });

  it('computes Laplace wall stress and generates finite quantitative Step 1 formula drills', () => {
    const normL = computeLaplaceWallStress(120, 2.5, 1.0);
    const lvhL = computeLaplaceWallStress(180, 2.3, 1.6);
    expect(normL.wallStress).toBe(150);
    expect(lvhL.wallStress).toBeCloseTo(129.4, 1);

    const rng = createPrng(9999);
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const q = generateStep1CalcProblem(rng);
      expect(Number.isFinite(q.answer)).toBe(true);
      expect(q.answer).toBeGreaterThan(0);
      seen.add(q.topic);
    }
    expect(seen.size).toBe(5);
  });
});
