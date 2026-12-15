import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CYCLE_CONDITION_CATALOG } from '../catalog';
import {
  bucketManeuverEffect,
  MURMUR_CATALOG,
  MURMUR_ORDER,
  MURMUR_QUIZ_BANK,
  PREDICTED_MANEUVER_IDS,
} from '../murmursData';
import { getParamsForCondition, simulateCardiacCycle } from '../physiology';
import { classifyGuytonArrow } from '../step1Physiology';
import { CycleConditionId } from '../types';

describe('Pathology Atlas Reason-Define-Memorize & Murmurs Data', () => {
  it('validates all 10 conditions in CYCLE_CONDITION_CATALOG have reasoning, definedChanges, and memoryHook', () => {
    const ids = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];
    expect(ids).toHaveLength(10);

    for (const id of ids) {
      const meta = CYCLE_CONDITION_CATALOG[id];
      expect(meta.whatIsHappening.length).toBeGreaterThan(20);
      expect(meta.definedChanges.length).toBeGreaterThanOrEqual(4);
      expect(meta.memoryHook.title.length).toBeGreaterThan(3);
      expect(meta.memoryHook.mnemonic.length).toBeGreaterThan(10);
      expect(meta.figureItOut.choices).toHaveLength(4);
      expect(new Set(meta.figureItOut.choices).size).toBe(4);
      expect(meta.figureItOut.correctIndex).toBeGreaterThanOrEqual(0);
      expect(meta.figureItOut.correctIndex).toBeLessThan(4);
    }

    // Verify C-A-P memory hooks are wired cleanly for Contractility, Afterload, Preload
    expect(CYCLE_CONDITION_CATALOG.high_contractility.memoryHook.title).toContain('C');
    expect(CYCLE_CONDITION_CATALOG.high_afterload.memoryHook.title).toContain('A');
    expect(CYCLE_CONDITION_CATALOG.high_preload.memoryHook.title).toContain('P');
  });

  it('validates all 9 murmurs follow strict USMLE Step 1 bedside maneuver directions', () => {
    expect(MURMUR_ORDER).toHaveLength(9);

    for (const id of MURMUR_ORDER) {
      const m = MURMUR_CATALOG[id];
      expect(m.whatIsHappening.length).toBeGreaterThan(20);
      expect(m.definedChanges.length).toBeGreaterThanOrEqual(4);
      expect(m.memoryHook.mnemonic.length).toBeGreaterThan(10);
      expect(m.figureItOut.choices).toHaveLength(4);
      expect(new Set(m.figureItOut.choices).size).toBe(4);
      expect(m.figureItOut.correctIndex).toBeGreaterThanOrEqual(0);
      expect(m.figureItOut.correctIndex).toBeLessThan(4);
    }

    // Rebels (HCM & MVP) vs standard murmurs on Valsalva / Squatting
    expect(MURMUR_CATALOG.hcm.maneuvers.valsalva.effect).toBe('louder');
    expect(MURMUR_CATALOG.mitral_valve_prolapse.maneuvers.valsalva.effect).toBe('earlier_louder');
    expect(MURMUR_CATALOG.aortic_stenosis.maneuvers.valsalva.effect).toBe('softer');
    expect(MURMUR_CATALOG.mitral_regurgitation.maneuvers.valsalva.effect).toBe('softer');

    expect(MURMUR_CATALOG.hcm.maneuvers.squatting.effect).toBe('softer');
    expect(MURMUR_CATALOG.mitral_valve_prolapse.maneuvers.squatting.effect).toBe('later_softer');
    expect(MURMUR_CATALOG.aortic_stenosis.maneuvers.squatting.effect).toBe('louder');
    expect(MURMUR_CATALOG.mitral_regurgitation.maneuvers.squatting.effect).toBe('louder');

    // Handgrip backward/shunt leaks louder, AS & HCM softer
    expect(MURMUR_CATALOG.mitral_regurgitation.maneuvers.handgrip.effect).toBe('louder');
    expect(MURMUR_CATALOG.aortic_regurgitation.maneuvers.handgrip.effect).toBe('louder');
    expect(MURMUR_CATALOG.vsd.maneuvers.handgrip.effect).toBe('louder');
    expect(MURMUR_CATALOG.aortic_stenosis.maneuvers.handgrip.effect).toBe('softer');
    expect(MURMUR_CATALOG.hcm.maneuvers.handgrip.effect).toBe('softer');

    // Inspiration Carvallo sign
    expect(MURMUR_CATALOG.tricuspid_regurgitation.maneuvers.inspiration.effect).toBe('louder');
  });

  it('validates MURMUR_QUIZ_BANK and enforces zero YouTube creator/channel strings in src/', () => {
    expect(MURMUR_QUIZ_BANK.length).toBeGreaterThanOrEqual(10);
    for (const q of MURMUR_QUIZ_BANK) {
      expect(q.choices).toHaveLength(4);
      expect(new Set(q.choices).size).toBe(4);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(4);
    }

    const srcRoot = path.resolve(__dirname, '../..');
    const walk = (dir: string): string[] => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files: string[] = [];
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) files.push(...walk(full));
        else if ((e.name.endsWith('.ts') || e.name.endsWith('.tsx')) && !e.name.endsWith('.test.ts')) files.push(full);
      }
      return files;
    };

    for (const file of walk(srcRoot)) {
      const content = fs.readFileSync(file, 'utf8').toLowerCase();
      expect(content).not.toContain('dirty medicine');
      expect(content).not.toContain('ninja nerd');
    }
  });

  it('computes deterministic Stage 3 POGIL curve directions against baseline and 3-bucket Stage 4 maneuver mappings', () => {
    const baseline = simulateCardiacCycle(getParamsForCondition('normal'));
    const getCurveArrows = (id: CycleConditionId) => {
      const sim = simulateCardiacCycle(getParamsForCondition(id));
      return {
        edv: classifyGuytonArrow(sim.metrics.edvMl, baseline.metrics.edvMl, 5),
        esv: classifyGuytonArrow(sim.metrics.esvMl, baseline.metrics.esvMl, 4),
        lvPeak: classifyGuytonArrow(sim.metrics.lvPeakMmHg, baseline.metrics.lvPeakMmHg, 8),
      };
    };

    const asArrows = getCurveArrows('aortic_stenosis');
    expect(asArrows.lvPeak).toBe('up');

    const hiAfterArrows = getCurveArrows('high_afterload');
    expect(hiAfterArrows.esv).toBe('up');
    expect(hiAfterArrows.lvPeak).toBe('up');

    const msArrows = getCurveArrows('mitral_stenosis');
    expect(msArrows.edv).toBe('down');

    const arArrows = getCurveArrows('aortic_regurgitation');
    expect(arArrows.edv).toBe('up');

    const hfArrows = getCurveArrows('hfref');
    expect(hfArrows.edv).toBe('up');
    expect(hfArrows.esv).toBe('up');

    expect(PREDICTED_MANEUVER_IDS).toEqual(['squatting', 'valsalva', 'handgrip', 'inspiration']);
    for (const id of MURMUR_ORDER) {
      for (const mid of PREDICTED_MANEUVER_IDS) {
        const bucket = bucketManeuverEffect(MURMUR_CATALOG[id].maneuvers[mid].effect);
        expect(['louder', 'same', 'softer']).toContain(bucket);
      }
    }
    expect(bucketManeuverEffect(MURMUR_CATALOG.mitral_valve_prolapse.maneuvers.valsalva.effect)).toBe('louder');
    expect(bucketManeuverEffect(MURMUR_CATALOG.mitral_valve_prolapse.maneuvers.squatting.effect)).toBe('softer');
  });
});
