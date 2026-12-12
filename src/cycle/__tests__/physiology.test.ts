import { describe, expect, it } from 'vitest';
import { CYCLE_CONDITION_CATALOG } from '../catalog';
import { getParamsForCondition, simulateCardiacCycle } from '../physiology';
import { CycleConditionId } from '../types';

describe('Cardiac Cycle Mathematical Physiology Engine', () => {
  it('computes finite 240-sample simulations and exact SV/EF/CO equations for all 10 conditions', () => {
    for (const id of Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[]) {
      const sim = simulateCardiacCycle(getParamsForCondition(id));
      expect(sim.samples.length).toBe(240);
      expect(sim.metrics.svMl).toBe(sim.metrics.edvMl - sim.metrics.esvMl);
      expect(sim.metrics.efPct).toBe(Math.round((sim.metrics.svMl / sim.metrics.edvMl) * 100));
      const expectedCo = Number(((sim.metrics.hrBpm * sim.metrics.svMl) / 1000).toFixed(2));
      expect(sim.metrics.coLMin).toBe(expectedCo);
      for (const s of sim.samples) {
        expect(Number.isFinite(s.lvPressure)).toBe(true);
        expect(Number.isFinite(s.aorticPressure)).toBe(true);
        expect(Number.isFinite(s.laPressure)).toBe(true);
        expect(Number.isFinite(s.lvVolume)).toBe(true);
      }
    }
  });

  it('captures hallmark hemodynamic signatures across valvular and heart-failure pathologies', () => {
    const as = simulateCardiacCycle(getParamsForCondition('aortic_stenosis'));
    expect(as.metrics.systolicGradientMmHg).toBeGreaterThanOrEqual(40);
    expect(as.metrics.hasS4).toBe(true);
    expect(as.metrics.murmurType).toBe('systolic_crescendo');

    const mr = simulateCardiacCycle(getParamsForCondition('mitral_regurgitation'));
    expect(mr.metrics.laPeakVWaveMmHg).toBeGreaterThanOrEqual(22);
    expect(mr.metrics.hasS3).toBe(true);
    expect(mr.metrics.murmurType).toBe('holosystolic');

    const ar = simulateCardiacCycle(getParamsForCondition('aortic_regurgitation'));
    expect(ar.metrics.pulsePressureMmHg).toBeGreaterThanOrEqual(75);
    expect(ar.metrics.murmurType).toBe('diastolic_decrescendo');

    const ms = simulateCardiacCycle(getParamsForCondition('mitral_stenosis'));
    expect(ms.metrics.diastolicGradientMmHg).toBeGreaterThanOrEqual(10);
    expect(ms.metrics.murmurType).toBe('diastolic_rumble');

    const hfref = simulateCardiacCycle(getParamsForCondition('hfref'));
    expect(hfref.metrics.efPct).toBeLessThanOrEqual(46);
    expect(hfref.metrics.hasS3).toBe(true);

    const hfpef = simulateCardiacCycle(getParamsForCondition('hfpef'));
    expect(hfpef.metrics.efPct).toBeGreaterThanOrEqual(54);
    expect(hfpef.metrics.edpMmHg).toBeGreaterThanOrEqual(18);
    expect(hfpef.metrics.hasS4).toBe(true);
  });

  it('responds accurately to Preload, Afterload, and Contractility shifts', () => {
    const base = simulateCardiacCycle(getParamsForCondition('normal'));
    const hiPre = simulateCardiacCycle({ ...base.params, preloadFactor: 1.3 });
    expect(hiPre.metrics.edvMl).toBeGreaterThan(base.metrics.edvMl);
    expect(hiPre.metrics.svMl).toBeGreaterThan(base.metrics.svMl);

    const hiAfter = simulateCardiacCycle({ ...base.params, afterloadFactor: 1.3 });
    expect(hiAfter.metrics.sbpMmHg).toBeGreaterThan(base.metrics.sbpMmHg);
    expect(hiAfter.metrics.esvMl).toBeGreaterThan(base.metrics.esvMl);

    const hiCon = simulateCardiacCycle({ ...base.params, contractilityFactor: 1.35 });
    expect(hiCon.metrics.esvMl).toBeLessThan(base.metrics.esvMl);
    expect(hiCon.metrics.efPct).toBeGreaterThan(base.metrics.efPct);
  });
});
