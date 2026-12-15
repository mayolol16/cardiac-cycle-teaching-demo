import { describe, expect, it } from 'vitest';
import {
  BARORECEPTOR_STATES,
  BLOOD_DROP_PATHWAY,
  computePoiseuilleHemodynamics,
  JVP_PATTERNS,
  JvpPatternId,
  ORGAN_AUTOREGULATION_LIST,
  VASCULAR_BED_PROFILES,
} from '../foundationsData';

describe('Start-From-Zero Foundations Anatomy, Flow, Regulation & JVP Models', () => {
  it('traces one complete drop of blood chronologically from systemic veins to lungs to aorta', () => {
    expect(BLOOD_DROP_PATHWAY.length).toBeGreaterThanOrEqual(10);
    expect(BLOOD_DROP_PATHWAY[0].id).toBe('svc_ivc');
    expect(BLOOD_DROP_PATHWAY[0].oxygenation).toBe('deoxygenated');

    const lungsIdx = BLOOD_DROP_PATHWAY.findIndex((s) => s.id === 'lungs');
    const pulmVeinIdx = BLOOD_DROP_PATHWAY.findIndex((s) => s.id === 'pulm_veins');
    expect(lungsIdx).toBeGreaterThan(2);
    expect(pulmVeinIdx).toBe(lungsIdx + 1);

    for (let i = 0; i <= lungsIdx; i++) {
      expect(BLOOD_DROP_PATHWAY[i].oxygenation).toBe('deoxygenated');
    }
    for (let i = pulmVeinIdx; i < BLOOD_DROP_PATHWAY.length; i++) {
      expect(BLOOD_DROP_PATHWAY[i].oxygenation).toBe('oxygenated');
    }
  });

  it('computes exact Poiseuille r⁴ resistance and Ohm flow laws', () => {
    const base = computePoiseuilleHemodynamics(1.0, 90, 1.0);
    expect(base.resistanceRatio).toBe(1);
    expect(base.flowRatio).toBe(1);

    const halved = computePoiseuilleHemodynamics(0.5, 90, 1.0);
    expect(halved.resistanceRatio).toBe(16);
    expect(halved.flowRatio).toBeCloseTo(0.0625, 3);

    const doubled = computePoiseuilleHemodynamics(2.0, 90, 1.0);
    expect(doubled.resistanceRatio).toBeCloseTo(0.0625, 4);
    expect(doubled.flowRatio).toBe(16);

    const viscous = computePoiseuilleHemodynamics(1.0, 90, 2.0);
    expect(viscous.resistanceRatio).toBe(2);
    expect(viscous.flowRatio).toBe(0.5);
  });

  it('captures vascular tree area/velocity/compliance relationships and lung hypoxic vasoconstriction exception', () => {
    const cap = VASCULAR_BED_PROFILES.find((v) => v.id === 'capillaries');
    const veins = VASCULAR_BED_PROFILES.find((v) => v.id === 'veins');
    expect(cap).toBeDefined();
    expect(veins).toBeDefined();

    for (const seg of VASCULAR_BED_PROFILES) {
      expect(cap!.totalAreaCm2).toBeGreaterThanOrEqual(seg.totalAreaCm2);
      expect(cap!.velocityCmS).toBeLessThanOrEqual(seg.velocityCmS);
      expect(veins!.volumeSharePct).toBeGreaterThanOrEqual(seg.volumeSharePct);
    }

    const lungs = ORGAN_AUTOREGULATION_LIST.find((o) => o.id === 'lungs');
    const heart = ORGAN_AUTOREGULATION_LIST.find((o) => o.id === 'heart');
    const brain = ORGAN_AUTOREGULATION_LIST.find((o) => o.id === 'brain');
    expect(lungs?.hypoxiaResponse).toBe('vasoconstriction');
    expect(heart?.hypoxiaResponse).toBe('vasodilation');
    expect(brain?.hypoxiaResponse).toBe('vasodilation');

    expect(BARORECEPTOR_STATES.hypotension.sympatheticOut).toBe('up');
    expect(BARORECEPTOR_STATES.hypertension.vagusOut).toBe('up');
    expect(BARORECEPTOR_STATES.hypertension.hrDir).toBe('down');
  });

  it('generates finite JVP curves reflecting Afib (no a), Cannon a, Giant c-v, and Constriction (steep y)', () => {
    const patterns = Object.keys(JVP_PATTERNS) as JvpPatternId[];
    for (const pId of patterns) {
      const pts = JVP_PATTERNS[pId].points;
      expect(pts.length).toBeGreaterThan(100);
      for (const pt of pts) {
        expect(Number.isFinite(pt.mmHg)).toBe(true);
        expect(Number.isFinite(pt.ecgMv)).toBe(true);
      }
    }

    const normalAtA = JVP_PATTERNS.normal.points.find((p) => p.u >= 0.065)!.mmHg;
    const afibAtA = JVP_PATTERNS.afib.points.find((p) => p.u >= 0.065)!.mmHg;
    expect(normalAtA).toBeGreaterThan(afibAtA + 2.0);

    const maxCannon = Math.max(...JVP_PATTERNS.cannon_a.points.map((p) => p.mmHg));
    const maxNormal = Math.max(...JVP_PATTERNS.normal.points.map((p) => p.mmHg));
    expect(maxCannon).toBeGreaterThan(maxNormal + 4.0);

    const trSystolic = JVP_PATTERNS.tr_cv.points.find((p) => p.u >= 0.34)!.mmHg;
    const normalSystolic = JVP_PATTERNS.normal.points.find((p) => p.u >= 0.34)!.mmHg;
    expect(trSystolic).toBeGreaterThan(normalSystolic + 6.0);
  });
});
