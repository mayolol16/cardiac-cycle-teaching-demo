import { CYCLE_CONDITION_CATALOG } from './catalog';
import { Prng } from './prng';
import { CycleConditionId } from './types';

export interface ConditionMastery {
  attempts: number;
  correct: number;
  wrong: number;
  box: number;
  dueAtIndex: number;
  lastResult: 'correct' | 'wrong' | null;
}

export interface SpacedRepetitionState {
  caseIndex: number;
  streak: number;
  totalAnswered: number;
  totalCorrect: number;
  lastConditionId: CycleConditionId | null;
  mastery: Record<CycleConditionId, ConditionMastery>;
}

const STORAGE_KEY = 'cardiac-cycle-srs-v1';
export const BOX_INTERVALS = [0, 2, 4, 7, 12, 20] as const;

export function createInitialSrsState(): SpacedRepetitionState {
  const mastery = {} as Record<CycleConditionId, ConditionMastery>;
  for (const id of Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[]) {
    mastery[id] = {
      attempts: 0,
      correct: 0,
      wrong: 0,
      box: 1,
      dueAtIndex: 0,
      lastResult: null,
    };
  }
  return {
    caseIndex: 0,
    streak: 0,
    totalAnswered: 0,
    totalCorrect: 0,
    lastConditionId: null,
    mastery,
  };
}

export function loadSrsState(): SpacedRepetitionState {
  const fresh = createInitialSrsState();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fresh;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw) as Partial<SpacedRepetitionState>;
    const merged = { ...fresh.mastery };
    if (parsed.mastery) {
      for (const id of Object.keys(fresh.mastery) as CycleConditionId[]) {
        if (parsed.mastery[id]) merged[id] = { ...fresh.mastery[id], ...parsed.mastery[id] };
      }
    }
    return {
      caseIndex: typeof parsed.caseIndex === 'number' ? parsed.caseIndex : 0,
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      totalAnswered: typeof parsed.totalAnswered === 'number' ? parsed.totalAnswered : 0,
      totalCorrect: typeof parsed.totalCorrect === 'number' ? parsed.totalCorrect : 0,
      lastConditionId: parsed.lastConditionId ?? null,
      mastery: merged,
    };
  } catch {
    return fresh;
  }
}

export function saveSrsState(state: SpacedRepetitionState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function recordSrsAnswer(
  state: SpacedRepetitionState,
  conditionId: CycleConditionId,
  isCorrect: boolean
): { nextState: SpacedRepetitionState; nextBox: number; intervalCases: number } {
  const prev = state.mastery[conditionId];
  const nextCaseIndex = state.caseIndex + 1;
  const nextBox = isCorrect ? Math.min(5, prev.box + 1) : 1;
  const intervalCases = BOX_INTERVALS[nextBox];

  const nextState: SpacedRepetitionState = {
    caseIndex: nextCaseIndex,
    streak: isCorrect ? state.streak + 1 : 0,
    totalAnswered: state.totalAnswered + 1,
    totalCorrect: state.totalCorrect + (isCorrect ? 1 : 0),
    lastConditionId: conditionId,
    mastery: {
      ...state.mastery,
      [conditionId]: {
        attempts: prev.attempts + 1,
        correct: prev.correct + (isCorrect ? 1 : 0),
        wrong: prev.wrong + (isCorrect ? 0 : 1),
        box: nextBox,
        dueAtIndex: nextCaseIndex + intervalCases,
        lastResult: isCorrect ? 'correct' : 'wrong',
      },
    },
  };

  return { nextState, nextBox, intervalCases };
}

export type SelectionReason = 'new' | 'review_missed' | 'spaced_check' | 'missed_drill';

export function selectNextSrsCondition(
  state: SpacedRepetitionState,
  pool: CycleConditionId[],
  rng: Prng,
  drillMissedOnly = false
): { conditionId: CycleConditionId; reason: SelectionReason } {
  const candidates = pool.length > 0 ? pool : (['normal'] as CycleConditionId[]);
  const avoidLast = (list: CycleConditionId[]) => {
    const filtered = list.filter((id) => id !== state.lastConditionId);
    return filtered.length > 0 ? filtered : list;
  };

  if (drillMissedOnly) {
    const missed = candidates.filter(
      (id) => state.mastery[id].wrong > 0 && (state.mastery[id].box <= 2 || state.mastery[id].lastResult === 'wrong')
    );
    if (missed.length > 0) {
      const sorted = [...avoidLast(missed)].sort(
        (a, b) => state.mastery[a].box - state.mastery[b].box || state.mastery[a].dueAtIndex - state.mastery[b].dueAtIndex
      );
      return { conditionId: sorted[0], reason: 'missed_drill' };
    }
  }

  const due = candidates.filter(
    (id) => state.mastery[id].attempts > 0 && state.mastery[id].dueAtIndex <= state.caseIndex
  );
  if (due.length > 0) {
    const list = avoidLast(due).sort((a, b) => state.mastery[a].box - state.mastery[b].box);
    const chosen = list[0];
    const reason: SelectionReason =
      state.mastery[chosen].lastResult === 'wrong' || state.mastery[chosen].box === 1
        ? 'review_missed'
        : 'spaced_check';
    return { conditionId: chosen, reason };
  }

  const unseen = candidates.filter((id) => state.mastery[id].attempts === 0);
  if (unseen.length > 0) {
    return { conditionId: rng.pick(avoidLast(unseen)), reason: 'new' };
  }

  const weighted: CycleConditionId[] = [];
  for (const id of avoidLast(candidates)) {
    const w = Math.max(1, 6 - state.mastery[id].box);
    for (let k = 0; k < w; k++) weighted.push(id);
  }
  const chosen = rng.pick(weighted);
  return {
    conditionId: chosen,
    reason: state.mastery[chosen].wrong > state.mastery[chosen].correct ? 'review_missed' : 'spaced_check',
  };
}

export function generateMcqOptions(
  trueConditionId: CycleConditionId,
  pool: CycleConditionId[],
  rng: Prng,
  numChoices = 5
): CycleConditionId[] {
  const all = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];
  const space = pool.length >= numChoices ? pool : all;
  const picked = new Set<CycleConditionId>([trueConditionId]);

  const sameCat = space.filter(
    (id) => !picked.has(id) && CYCLE_CONDITION_CATALOG[id].category === CYCLE_CONDITION_CATALOG[trueConditionId].category
  );
  while (picked.size < numChoices && sameCat.length > 0) {
    const idx = rng.int(0, sameCat.length - 1);
    picked.add(sameCat.splice(idx, 1)[0]);
  }

  const rest = space.filter((id) => !picked.has(id));
  while (picked.size < numChoices && rest.length > 0) {
    const idx = rng.int(0, rest.length - 1);
    picked.add(rest.splice(idx, 1)[0]);
  }

  const arr = Array.from(picked);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
