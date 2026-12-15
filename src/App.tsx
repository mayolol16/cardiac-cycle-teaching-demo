import React, { useEffect, useState } from 'react';
import { StudentClassroomView } from './views/StudentClassroomView';
import { InstructorConsoleView } from './views/InstructorConsoleView';
import { CycleOrientationModule } from './modules/CycleOrientationModule';
import { HemodynamicsDrillModule } from './modules/HemodynamicsDrillModule';
import { PathologyAtlasModule } from './modules/PathologyAtlasModule';
import { HeartSoundsMurmursModule } from './modules/HeartSoundsMurmursModule';
import { CycleChallengeModule } from './modules/CycleChallengeModule';
import { CycleBlitzModule } from './modules/CycleBlitzModule';

type AppRoute =
  | { kind: 'student'; joinCode: string | null }
  | { kind: 'instructor' }
  | { kind: 'take-home' };

type TakeHomeStage = 'orientation' | 'drill' | 'atlas' | 'murmurs' | 'challenge' | 'blitz';

interface StageDef {
  id: TakeHomeStage;
  num: string;
  label: string;
  desc: string;
}

const STAGES: StageDef[] = [
  { id: 'orientation', num: '01', label: 'Physiology Foundations', desc: 'Anatomy, Flow, PV, Wiggers, JVP & Starling' },
  { id: 'drill', num: '02', label: 'Step 1 Physiology Drills', desc: 'Inspect, Arrows & Formulas' },
  { id: 'atlas', num: '03', label: 'Pathology Atlas', desc: 'Reason, Define Changes & Memory Hooks' },
  { id: 'murmurs', num: '04', label: 'Heart Sounds & Murmurs', desc: 'Locations, Maneuvers & Hooks' },
  { id: 'challenge', num: '05', label: 'Spaced-Repetition MCQ', desc: 'Mastery & Due Queue' },
  { id: 'blitz', num: '06', label: 'Speed Blitz & Leaderboard', desc: 'For-Fun Timed Diagnosis' },
];

const THEME_STORAGE_KEY = 'cardiac-studio-theme';

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'light';
}

function parseHashRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) return { kind: 'student', joinCode: null };
  if (cleaned === 'instructor' || cleaned.startsWith('instructor/')) {
    return { kind: 'instructor' };
  }
  if (cleaned === 'take-home' || cleaned.startsWith('take-home/')) {
    return { kind: 'take-home' };
  }
  if (cleaned.startsWith('join/')) {
    const code = cleaned.slice('join/'.length).split(/[/?#]/)[0]?.toUpperCase() || null;
    return { kind: 'student', joinCode: code };
  }
  return { kind: 'student', joinCode: null };
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute(window.location.hash));
  const [stage, setStage] = useState<TakeHomeStage>('orientation');
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);

  useEffect(() => {
    const handleHashChange = () => setRoute(parseHashRoute(window.location.hash));
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const navigateHash = (hash: string) => {
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setRoute(parseHashRoute(hash));
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-block">
            <div className="brand-pulse" aria-hidden="true">
              <svg viewBox="0 0 36 22" width="28" height="18">
                <path
                  d="M 1 16 L 8 16 C 12 4, 21 3, 25 14 L 27 12 L 30 16 L 35 16"
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <h1>Cardiac Cycle Studio</h1>
              <div className="brand-sub">
                {route.kind === 'student' && 'Live Classroom Session — Student View'}
                {route.kind === 'instructor' && 'Live Classroom Teaching — Instructor Console'}
                {route.kind === 'take-home' && 'Take-Home Self-Study Studio — Independent Practice'}
              </div>
            </div>
          </div>

          <div className="header-controls">
            <nav className="mode-route-group" aria-label="Primary application mode">
              <button
                type="button"
                className={`btn btn-sm ${route.kind === 'student' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => navigateHash('#/')}
              >
                Classroom
              </button>
              <button
                type="button"
                className={`btn btn-sm ${route.kind === 'instructor' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => navigateHash('#/instructor')}
              >
                Instructor
              </button>
              <button
                type="button"
                className={`btn btn-sm ${route.kind === 'take-home' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => navigateHash('#/take-home')}
              >
                Take-Home Study
              </button>
            </nav>

            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? '☾ Dark' : '☀ Light'}
            </button>
          </div>
        </div>

        {route.kind === 'take-home' && (
          <nav className="stage-nav" aria-label="Take-Home Learning Stages">
            <div className="stage-nav-inner" role="tablist">
              {STAGES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={stage === s.id}
                  className={`stage-btn ${stage === s.id ? 'active' : ''}`}
                  onClick={() => setStage(s.id)}
                  title={s.desc}
                >
                  <span className="stage-num">{s.num}</span>
                  <span className="stage-text">
                    <strong>{s.label}</strong>
                    <small>{s.desc}</small>
                  </span>
                </button>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="main-content">
        {route.kind === 'student' && (
          <StudentClassroomView
            theme={theme}
            initialJoinCode={route.joinCode}
            onGoToTakeHome={() => navigateHash('#/take-home')}
          />
        )}

        {route.kind === 'instructor' && <InstructorConsoleView theme={theme} />}

        {route.kind === 'take-home' && (
          <>
            {stage === 'orientation' && (
              <CycleOrientationModule theme={theme} onGoToDrill={() => setStage('drill')} />
            )}
            {stage === 'drill' && (
              <HemodynamicsDrillModule theme={theme} onGoToAtlas={() => setStage('atlas')} />
            )}
            {stage === 'atlas' && (
              <PathologyAtlasModule theme={theme} onGoToMurmurs={() => setStage('murmurs')} />
            )}
            {stage === 'murmurs' && (
              <HeartSoundsMurmursModule theme={theme} onGoToChallenge={() => setStage('challenge')} />
            )}
            {stage === 'challenge' && <CycleChallengeModule theme={theme} />}
            {stage === 'blitz' && <CycleBlitzModule theme={theme} />}
          </>
        )}
      </main>
    </div>
  );
};
