import { describe, expect, it } from 'vitest';
import { createPrng } from '../prng';
import {
  classifyGuytonArrow,
  computeLaplaceWallStress,
  generateStep1CalcProblem,
  GUYTON_POGIL_ORDER,
  GUYTON_SCENARIOS,
  GuytonScenarioId,
  simulateGuytonEquilibrium,
  simulateGuytonThreeStage,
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

  it('matches every 3-stage Guyton POGIL scenario arrow strictly against mathematical equilibrium shifts', () => {
    for (const id of GUYTON_POGIL_ORDER) {
      const { scenario, baseline, effect, compensated } = simulateGuytonThreeStage(id);

      expect(Number.isFinite(baseline.eqCoLMin)).toBe(true);
      expect(Number.isFinite(effect.eqCoLMin)).toBe(true);
      expect(Number.isFinite(compensated.eqCoLMin)).toBe(true);

      // A -> B mathematical arrows match effectExpectedArrows
      expect(classifyGuytonArrow(effect.eqCoLMin, baseline.eqCoLMin)).toBe(scenario.effectExpectedArrows.co);
      expect(classifyGuytonArrow(effect.eqPraMmHg, baseline.eqPraMmHg)).toBe(scenario.effectExpectedArrows.pra);
      expect(classifyGuytonArrow(effect.params.pMsf, baseline.params.pMsf)).toBe(scenario.effectExpectedArrows.pMsf);

      // B -> C mathematical arrows match compExpectedArrows
      expect(classifyGuytonArrow(compensated.eqCoLMin, effect.eqCoLMin)).toBe(scenario.compExpectedArrows.co);
      expect(classifyGuytonArrow(compensated.eqPraMmHg, effect.eqPraMmHg)).toBe(scenario.compExpectedArrows.pra);
      expect(classifyGuytonArrow(compensated.params.pMsf, effect.params.pMsf)).toBe(scenario.compExpectedArrows.pMsf);

      // Well-formed 4-choice POGIL MCQs
      expect(scenario.effectCurveChoices).toHaveLength(4);
      expect(new Set(scenario.effectCurveChoices).size).toBe(4);
      expect(scenario.effectCurveCorrectIndex).toBeGreaterThanOrEqual(0);
      expect(scenario.effectCurveCorrectIndex).toBeLessThan(4);

      expect(scenario.compMechanismChoices).toHaveLength(4);
      expect(new Set(scenario.compMechanismChoices).size).toBe(4);
      expect(scenario.compMechanismCorrectIndex).toBeGreaterThanOrEqual(0);
      expect(scenario.compMechanismCorrectIndex).toBeLessThan(4);
    }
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
