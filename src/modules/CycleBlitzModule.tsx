import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PvLoopChart } from '../components/PvLoopChart';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { CYCLE_CONDITION_CATALOG } from '../cycle/catalog';
import {
  addLeaderboardEntry,
  BlitzMode,
  calculateAnswerPoints,
  LeaderboardEntry,
  loadLeaderboard,
  resetLeaderboardToPar,
} from '../cycle/leaderboard';
import { getParamsForCondition, simulateCardiacCycle } from '../cycle/physiology';
import { createPrng } from '../cycle/prng';
import { generateMcqOptions } from '../cycle/spacedRepetition';
import { CycleConditionId } from '../cycle/types';

interface CycleBlitzModuleProps {
  theme: 'light' | 'dark';
}

interface BlitzCaseLog {
  conditionId: CycleConditionId;
  chosenId: CycleConditionId;
  correct: boolean;
  responseSec: number;
}

const ALL_CONDITIONS = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];

export const CycleBlitzModule: React.FC<CycleBlitzModuleProps> = ({ theme }) => {
  const [phase, setPhase] = useState<'lobby' | 'playing' | 'summary'>('lobby');
  const [mode, setMode] = useState<BlitzMode>('sprint60');
  const [boardTab, setBoardTab] = useState<BlitzMode>('sprint60');
  const [playerName, setPlayerName] = useState('Student 1');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());

  const [seed, setSeed] = useState<number>(() => (Date.now() ^ 0x55555) & 0x7fffffff);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [logs, setLogs] = useState<BlitzCaseLog[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; chosenId: CycleConditionId; pointsDelta: number; responseSec: number } | null>(null);
  const [lastEntryId, setLastEntryId] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<LeaderboardEntry | null>(null);

  const runStartMsRef = useRef(0);
  const caseStartMsRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const metricsRef = useRef({ score: 0, maxStreak: 0, logs: [] as BlitzCaseLog[], playerName: 'Student 1', mode: 'sprint60' as BlitzMode });

  useEffect(() => {
    metricsRef.current = { score, maxStreak, logs, playerName, mode };
  }, [score, maxStreak, logs, playerName, mode]);

  const normalBaseline = useMemo(() => simulateCardiacCycle(getParamsForCondition('normal')), []);

  const activeCase = useMemo(() => {
    const rng = createPrng(seed);
    const conditionId = rng.pick(ALL_CONDITIONS);
    const options = generateMcqOptions(conditionId, ALL_CONDITIONS, rng, 4);
    const sim = simulateCardiacCycle(getParamsForCondition(conditionId));
    return { conditionId, options, sim };
  }, [seed]);

  const finishRun = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const m = metricsRef.current;
    const total = m.logs.length;
    if (total === 0) {
      setPhase('lobby');
      return;
    }
    const correctCount = m.logs.filter((l) => l.correct).length;
    const entry: LeaderboardEntry = {
      id: `run-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      playerName: m.playerName.trim() || 'Student',
      mode: m.mode,
      score: Math.max(0, m.score),
      correct: correctCount,
      total,
      accuracyPct: Math.round((correctCount / total) * 100),
      avgResponseSec: Number((m.logs.reduce((acc, l) => acc + l.responseSec, 0) / total).toFixed(1)),
      maxStreak: m.maxStreak,
      createdAt: new Date().toISOString(),
    };
    setLeaderboard((prev) => addLeaderboardEntry(prev, entry));
    setLastEntryId(entry.id);
    setLastSummary(entry);
    setBoardTab(m.mode);
    setPhase('summary');
  }, []);

  const startRun = (selectedMode: BlitzMode = mode) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    finishedRef.current = false;
    setMode(selectedMode);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setLogs([]);
    setElapsedMs(0);
    setFeedback(null);
    setLastEntryId(null);
    setLastSummary(null);
    setSeed((s) => (s * 1664525 + 1013904223) >>> 0 || 77777);
    const now = Date.now();
    runStartMsRef.current = now;
    caseStartMsRef.current = now;
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      const elapsed = Date.now() - runStartMsRef.current;
      setElapsedMs(elapsed);
      if (mode === 'sprint60' && elapsed >= 60000) finishRun();
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, mode, finishRun]);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const advanceCase = useCallback(
    (nextTotal: number) => {
      if (finishedRef.current) return;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (mode === 'speedrun10' && nextTotal >= 10) {
        finishRun();
        return;
      }
      setFeedback(null);
      setSeed((s) => (s * 1664525 + 1013904223) >>> 0 || 22222);
      caseStartMsRef.current = Date.now();
    },
    [mode, finishRun]
  );

  const handleAnswer = useCallback(
    (chosenId: CycleConditionId) => {
      if (phase !== 'playing' || feedback !== null || finishedRef.current) return;
      const responseSec = Math.max(0.2, (Date.now() - caseStartMsRef.current) / 1000);
      const isCorrect = chosenId === activeCase.conditionId;
      const nextStreak = isCorrect ? streak + 1 : 0;
      const pointsDelta = calculateAnswerPoints(isCorrect, responseSec, nextStreak);
      const nextScore = Math.max(0, score + pointsDelta);
      const nextLogs = [...logs, { conditionId: activeCase.conditionId, chosenId, correct: isCorrect, responseSec }];

      setScore(nextScore);
      setStreak(nextStreak);
      setMaxStreak((ms) => Math.max(ms, nextStreak));
      setLogs(nextLogs);
      setFeedback({ correct: isCorrect, chosenId, pointsDelta, responseSec });
      metricsRef.current = { ...metricsRef.current, score: nextScore, maxStreak: Math.max(metricsRef.current.maxStreak, nextStreak), logs: nextLogs };

      timerRef.current = window.setTimeout(() => advanceCase(nextLogs.length), 850);
    },
    [phase, feedback, activeCase.conditionId, streak, score, logs, advanceCase]
  );

  useEffect(() => {
    if (phase !== 'playing' || feedback !== null) return;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const map: Record<string, number> = { '1': 0, a: 0, '2': 1, b: 1, '3': 2, c: 2, '4': 3, d: 3 };
      if (k in map) {
        const opt = activeCase.options[map[k]];
        if (opt) handleAnswer(opt);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, feedback, activeCase.options, handleAnswer]);

  const filteredBoard = useMemo(() => leaderboard.filter((e) => e.mode === boardTab), [leaderboard, boardTab]);
  const remainingSec = Math.max(0, 60 - elapsedMs / 1000);
  const elapsedSec = elapsedMs / 1000;
  const correctCount = logs.filter((l) => l.correct).length;

  const renderBoard = () => (
    <div className="card">
      <div className="module-top-row">
        <div>
          <h3>🏆 Speed Blitz Leaderboard</h3>
          <p className="muted-text">Accuracy first (+100 base + streak), speed bonus (+0 to +100), −25 per miss.</p>
        </div>
        <div className="toolbar-actions">
          <div className="pill-tabs compact">
            <button type="button" className={`pill-tab ${boardTab === 'sprint60' ? 'active' : ''}`} onClick={() => setBoardTab('sprint60')}>⚡ 60s Sprint</button>
            <button type="button" className={`pill-tab ${boardTab === 'speedrun10' ? 'active' : ''}`} onClick={() => setBoardTab('speedrun10')}>🏁 10-Case Speedrun</button>
          </div>
          <button type="button" className="btn btn-sm btn-outline" onClick={() => { setLeaderboard(resetLeaderboardToPar()); setLastEntryId(null); }}>
            Reset to Par
          </button>
        </div>
      </div>

      <div className="wave-table-wrap">
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th>Rank</th><th>Player</th><th>Points</th><th>Correct</th><th>Accuracy</th><th>Avg Speed</th><th>Best Streak</th>
            </tr>
          </thead>
          <tbody>
            {filteredBoard.map((entry, idx) => {
              const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
              const isNew = entry.id === lastEntryId;
              return (
                <tr key={entry.id} className={isNew ? 'new-entry-row' : ''}>
                  <td className="rank-cell">{medal}</td>
                  <td>
                    <div className="lb-player-cell">
                      <strong>{entry.playerName}</strong>
                      {entry.isPar && <span className="par-pill">PAR</span>}
                      {isNew && <span className="new-pill">YOU · NEW</span>}
                    </div>
                  </td>
                  <td className="mono-cell"><strong>{entry.score.toLocaleString()}</strong></td>
                  <td className="mono-cell">{entry.correct}/{entry.total}</td>
                  <td className="mono-cell">{entry.accuracyPct}%</td>
                  <td className="mono-cell">{entry.avgResponseSec.toFixed(1)}s</td>
                  <td className="mono-cell">{entry.maxStreak} 🔥</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="module-stack">
      {phase === 'lobby' && (
        <>
          <section className="card hero-card">
            <span className="badge badge-teal">Stage 5 · For Fun Mode — Separate from Spaced Repetition</span>
            <h2>Cardiac Cycle Speed Blitz &amp; Leaderboard</h2>
            <p className="muted-text">
              Identify Wiggers diagrams and PV loops against the clock! Scores here are purely for fun and never alter your Stage 4 Spaced Repetition boxes.
            </p>
            <div className="blitz-setup-box">
              <label htmlFor="blitz-player-name" className="kv-label">Display Name</label>
              <input
                id="blitz-player-name"
                name="playerName"
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="text-input"
              />
              <div className="blitz-mode-cards">
                <button type="button" className={`blitz-mode-card ${mode === 'sprint60' ? 'active' : ''}`} onClick={() => setMode('sprint60')}>
                  <strong>⚡ 60-Second Sprint</strong>
                  <small>Solve as many randomized cycles as you can in 60 seconds.</small>
                </button>
                <button type="button" className={`blitz-mode-card ${mode === 'speedrun10' ? 'active' : ''}`} onClick={() => setMode('speedrun10')}>
                  <strong>🏁 10-Case Speedrun</strong>
                  <small>Fixed 10-case set — maximize accuracy and speed.</small>
                </button>
              </div>
              <button type="button" className="btn btn-primary btn-lg" onClick={() => startRun(mode)}>
                Start {mode === 'sprint60' ? '60-Second Sprint' : '10-Case Speedrun'} ⚡
              </button>
            </div>
          </section>
          {renderBoard()}
        </>
      )}

      {phase === 'playing' && (
        <section className="card">
          <div className="blitz-hud">
            <div className="blitz-hud-left">
              <span className="badge badge-teal">{mode === 'sprint60' ? '⚡ 60s Sprint' : `🏁 Case ${Math.min(10, logs.length + 1)}/10`}</span>
              <strong>{playerName.trim() || 'Student'}</strong>
            </div>
            <div className="stats-strip">
              <div className={`stat-pill ${mode === 'sprint60' && remainingSec <= 10 ? 'timer-urgent' : ''}`}>
                <span>{mode === 'sprint60' ? 'Time Left' : 'Elapsed'}</span>
                <strong>{mode === 'sprint60' ? `${remainingSec.toFixed(1)}s` : `${elapsedSec.toFixed(1)}s`}</strong>
              </div>
              <div className="stat-pill"><span>Points</span><strong>{score.toLocaleString()}</strong></div>
              <div className="stat-pill"><span>Streak</span><strong>{streak} 🔥</strong></div>
              <div className="stat-pill"><span>Correct</span><strong>{correctCount}/{logs.length}</strong></div>
            </div>
            <button type="button" className="btn btn-sm btn-outline" onClick={finishRun}>End Run</button>
          </div>

          <div className="cycle-visuals-grid">
            <WiggersDiagramCanvas
              simulation={activeCase.sim}
              normalBaseline={normalBaseline}
              showNormalGhost={feedback !== null}
              hideHints={feedback === null}
              theme={theme}
              beatsCount={1}
            />
            <div className="side-models-col">
              <PvLoopChart
                simulation={activeCase.sim}
                normalBaseline={normalBaseline}
                showNormalGhost={feedback !== null}
                hideHints={feedback === null}
                size={255}
              />
            </div>
          </div>

          <div className="blitz-answer-area">
            <div className="blitz-q-bar">
              <span>Select the diagnosis (A–D or 1–4):</span>
              {feedback && (
                <div className={`blitz-feedback-toast ${feedback.correct ? 'pass' : 'fail'}`}>
                  <strong>
                    {feedback.correct
                      ? `✓ +${feedback.pointsDelta} pts (${feedback.responseSec.toFixed(1)}s)`
                      : `✗ Was ${CYCLE_CONDITION_CATALOG[activeCase.conditionId].shortName} (${feedback.pointsDelta} pts)`}
                  </strong>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => advanceCase(logs.length)}>Next →</button>
                </div>
              )}
            </div>

            <div className="blitz-mcq-grid">
              {activeCase.options.map((optId, idx) => {
                const answered = feedback !== null;
                const isTrue = optId === activeCase.conditionId;
                const isPicked = feedback?.chosenId === optId;
                return (
                  <button
                    key={optId}
                    type="button"
                    disabled={answered}
                    className={`mcq-option ${answered && isTrue ? 'mcq-correct' : ''} ${answered && isPicked && !isTrue ? 'mcq-wrong' : ''}`}
                    onClick={() => handleAnswer(optId)}
                  >
                    <span className="mcq-letter">{String.fromCharCode(65 + idx)}</span>
                    <span className="mcq-text"><strong>{CYCLE_CONDITION_CATALOG[optId].shortName}</strong></span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {phase === 'summary' && lastSummary && (
        <>
          <section className="card hero-card">
            <div className="module-top-row">
              <div>
                <span className="badge badge-teal">Run Complete · Posted to Leaderboard</span>
                <h2>{lastSummary.playerName} scored {lastSummary.score.toLocaleString()} pts!</h2>
              </div>
              <div className="toolbar-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => startRun(lastSummary.mode)}>Play Again ⚡</button>
                <button type="button" className="btn btn-outline" onClick={() => setPhase('lobby')}>Change Mode / Name</button>
              </div>
            </div>
            <div className="blitz-summary-grid">
              <div className="stat-pill"><span>Points</span><strong>{lastSummary.score.toLocaleString()}</strong></div>
              <div className="stat-pill"><span>Correct</span><strong>{lastSummary.correct}/{lastSummary.total}</strong></div>
              <div className="stat-pill"><span>Accuracy</span><strong>{lastSummary.accuracyPct}%</strong></div>
              <div className="stat-pill"><span>Avg Speed</span><strong>{lastSummary.avgResponseSec.toFixed(1)}s</strong></div>
              <div className="stat-pill"><span>Best Streak</span><strong>{lastSummary.maxStreak} 🔥</strong></div>
            </div>
          </section>
          {renderBoard()}
        </>
      )}
    </div>
  );
};
