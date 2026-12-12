import { describe, expect, it } from 'vitest';
import { CYCLE_CONDITION_CATALOG } from '../catalog';
import { calculateAnswerPoints, LeaderboardEntry, sortLeaderboard } from '../leaderboard';
import { createPrng } from '../prng';
import {
  BOX_INTERVALS,
  createInitialSrsState,
  generateMcqOptions,
  recordSrsAnswer,
  selectNextSrsCondition,
} from '../spacedRepetition';
import { CycleConditionId } from '../types';

describe('Cardiac Cycle Spaced Repetition & Speed Blitz', () => {
  it('tracks Leitner promotion, demotion on miss, and resurfaces missed items', () => {
    let state = createInitialSrsState();
    const r1 = recordSrsAnswer(state, 'aortic_stenosis', true);
    state = r1.nextState;
    expect(r1.nextBox).toBe(2);
    expect(r1.intervalCases).toBe(BOX_INTERVALS[2]);

    const r2 = recordSrsAnswer(state, 'aortic_stenosis', false);
    state = r2.nextState;
    expect(r2.nextBox).toBe(1);
    expect(r2.intervalCases).toBe(BOX_INTERVALS[1]);
    expect(state.mastery.aortic_stenosis.wrong).toBe(1);

    state = recordSrsAnswer(state, 'mitral_regurgitation', true).nextState;
    state = recordSrsAnswer(state, 'hfref', true).nextState;

    const pool = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];
    const nextPick = selectNextSrsCondition(state, pool, createPrng(77));
    expect(nextPick.conditionId).toBe('aortic_stenosis');
    expect(nextPick.reason).toBe('review_missed');
  });

  it('generates 5 unique MCQ choices containing the target condition', () => {
    const pool = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];
    const rng = createPrng(123);
    for (const id of pool) {
      const opts = generateMcqOptions(id, pool, rng, 5);
      expect(opts.length).toBe(5);
      expect(new Set(opts).size).toBe(5);
      expect(opts).toContain(id);
    }
  });

  it('scores Speed Blitz fast answers higher and sorts leaderboard cleanly', () => {
    expect(calculateAnswerPoints(true, 1.5, 1)).toBeGreaterThan(calculateAnswerPoints(true, 10, 1));
    expect(calculateAnswerPoints(false, 1.0, 0)).toBe(-25);

    const entries: LeaderboardEntry[] = [
      { id: 'a', playerName: 'A', mode: 'sprint60', score: 1000, correct: 5, total: 6, accuracyPct: 83, avgResponseSec: 6.0, maxStreak: 3, createdAt: '' },
      { id: 'b', playerName: 'B', mode: 'sprint60', score: 1500, correct: 7, total: 7, accuracyPct: 100, avgResponseSec: 5.0, maxStreak: 7, createdAt: '' },
    ];
    expect(sortLeaderboard(entries).map((e) => e.id)).toEqual(['b', 'a']);
  });
});
