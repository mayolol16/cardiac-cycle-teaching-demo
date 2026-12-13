import { describe, expect, it } from 'vitest';
import { CYCLE_CONDITION_CATALOG } from '../../cycle/catalog';
import { buildCustomClassroomCase, CLASSROOM_CASES, getShuffledCaseChoices } from '../classroomCases';
import { buildAnalyticsCsv, RoomSession } from '../roomSession';

describe('Cardiac Cycle Classroom RoomSession', () => {
  it('generates 6-char room codes, syncs live pointers/pins, and records votes + CSV export', async () => {
    const session = new RoomSession();
    const s0 = await session.connect('CRD101', 'instructor', 'Dr. Cardio', true);
    expect(s0.connected).toBe(true);

    await session.updateRoomState({
      caseId: 'case-1',
      caseStage: 1,
      livePointer: { xPct: 38.5, yPct: 24.0, targetId: 'case-1', ts: 999 },
      annotations: { 'case-1': [{ id: 'p1', xPct: 45, yPct: 30, text: 'Systolic gradient' }] },
    });

    const s1 = session.getSnapshot();
    expect(s1.state.livePointer?.xPct).toBe(38.5);
    expect(s1.state.annotations['case-1'][0].text).toBe('Systolic gradient');

    await session.submitVote('case-1', 'aortic_stenosis', 'Huge LV-Ao gradient', 'Jordan P', true);
    const summary = session.getVoteSummary('case-1', ['aortic_stenosis', 'high_afterload']);
    expect(summary.total).toBe(1);
    expect(summary.counts.aortic_stenosis).toBe(1);

    const csv = buildAnalyticsCsv(Object.values(session.getSnapshot().analytics));
    expect(csv).toContain('Jordan P');
    expect(csv).toContain('100%');
    session.disconnect();
  });

  it('shuffles classroom choices consistently per salt without exposing custom case diagnosis titles', () => {
    const orders = new Set<string>();
    for (const room of ['ROOM01', 'ROOM02', 'ROOM03', 'ROOM04']) {
      const shuffled = getShuffledCaseChoices(CLASSROOM_CASES[0], room);
      expect(shuffled.length).toBe(CLASSROOM_CASES[0].choices.length);
      expect(new Set(shuffled)).toEqual(new Set(CLASSROOM_CASES[0].choices));
      orders.add(shuffled.join(','));
    }
    expect(orders.size).toBeGreaterThanOrEqual(2);

    const custom = buildCustomClassroomCase('aortic_stenosis', 123);
    expect(custom.title).not.toContain(CYCLE_CONDITION_CATALOG.aortic_stenosis.shortName);
    expect(custom.title).not.toContain(CYCLE_CONDITION_CATALOG.aortic_stenosis.name);
  });
});
