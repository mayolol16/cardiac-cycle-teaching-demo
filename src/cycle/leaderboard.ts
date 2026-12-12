export type BlitzMode = 'sprint60' | 'speedrun10';

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  mode: BlitzMode;
  score: number;
  correct: number;
  total: number;
  accuracyPct: number;
  avgResponseSec: number;
  maxStreak: number;
  createdAt: string;
  isPar?: boolean;
}

const LEADERBOARD_KEY = 'cardiac-cycle-leaderboard-v1';

const DEFAULT_PAR_ENTRIES: LeaderboardEntry[] = [
  {
    id: 'par-sprint-cardio',
    playerName: 'Cardiologist Par',
    mode: 'sprint60',
    score: 2100,
    correct: 9,
    total: 9,
    accuracyPct: 100,
    avgResponseSec: 4.9,
    maxStreak: 9,
    createdAt: '2026-01-01T00:00:00.000Z',
    isPar: true,
  },
  {
    id: 'par-sprint-fellow',
    playerName: 'Fellow Par',
    mode: 'sprint60',
    score: 1450,
    correct: 7,
    total: 8,
    accuracyPct: 88,
    avgResponseSec: 6.2,
    maxStreak: 5,
    createdAt: '2026-01-01T00:00:00.000Z',
    isPar: true,
  },
  {
    id: 'par-sprint-ms2',
    playerName: 'MS2 Par',
    mode: 'sprint60',
    score: 880,
    correct: 5,
    total: 7,
    accuracyPct: 71,
    avgResponseSec: 7.9,
    maxStreak: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
    isPar: true,
  },
  {
    id: 'par-run-cardio',
    playerName: 'Cardiologist Par',
    mode: 'speedrun10',
    score: 2450,
    correct: 10,
    total: 10,
    accuracyPct: 100,
    avgResponseSec: 4.0,
    maxStreak: 10,
    createdAt: '2026-01-01T00:00:00.000Z',
    isPar: true,
  },
  {
    id: 'par-run-fellow',
    playerName: 'Fellow Par',
    mode: 'speedrun10',
    score: 1760,
    correct: 9,
    total: 10,
    accuracyPct: 90,
    avgResponseSec: 5.6,
    maxStreak: 6,
    createdAt: '2026-01-01T00:00:00.000Z',
    isPar: true,
  },
  {
    id: 'par-run-ms2',
    playerName: 'MS2 Par',
    mode: 'speedrun10',
    score: 1100,
    correct: 7,
    total: 10,
    accuracyPct: 70,
    avgResponseSec: 7.5,
    maxStreak: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
    isPar: true,
  },
];

export function calculateAnswerPoints(
  isCorrect: boolean,
  responseSec: number,
  nextStreak: number
): number {
  if (!isCorrect) return -25;
  const clamped = Math.max(0.2, responseSec);
  const speedBonus = Math.round(100 * Math.max(0, 1 - clamped / 15));
  const streakBonus = Math.min(Math.max(0, nextStreak - 1), 4) * 25;
  return 100 + speedBonus + streakBonus;
}

export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.accuracyPct !== a.accuracyPct) return b.accuracyPct - a.accuracyPct;
    return a.avgResponseSec - b.avgResponseSec;
  });
}

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return sortLeaderboard(DEFAULT_PAR_ENTRIES);
    }
    const raw = window.localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return sortLeaderboard(DEFAULT_PAR_ENTRIES);
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return sortLeaderboard(DEFAULT_PAR_ENTRIES);
    }
    return sortLeaderboard(parsed);
  } catch {
    return sortLeaderboard(DEFAULT_PAR_ENTRIES);
  }
}

export function saveLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(entries));
  } catch {
    // ignore
  }
}

export function addLeaderboardEntry(
  entries: LeaderboardEntry[],
  entry: LeaderboardEntry
): LeaderboardEntry[] {
  const combined = sortLeaderboard([...entries, entry]);
  const sprint = combined.filter((e) => e.mode === 'sprint60').slice(0, 25);
  const run10 = combined.filter((e) => e.mode === 'speedrun10').slice(0, 25);
  const next = sortLeaderboard([...sprint, ...run10]);
  saveLeaderboard(next);
  return next;
}

export function resetLeaderboardToPar(): LeaderboardEntry[] {
  const next = sortLeaderboard(DEFAULT_PAR_ENTRIES);
  saveLeaderboard(next);
  return next;
}
