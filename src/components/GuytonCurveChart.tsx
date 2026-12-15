import React, { useMemo, useState } from 'react';
import { createPrng } from '../cycle/prng';
import {
  ArrowDir,
  classifyGuytonArrow,
  GUYTON_POGIL_ORDER,
  GUYTON_POGIL_SCENARIOS,
  GUYTON_SCENARIOS,
  GuytonPogilScenarioId,
  GuytonScenarioId,
  simulateGuytonEquilibrium,
  simulateGuytonThreeStage,
} from '../cycle/step1Physiology';

interface GuytonCurveChartProps {
  scenario: GuytonScenarioId;
  onSelectScenario?: (id: GuytonScenarioId) => void;
  readOnly?: boolean;
  size?: number;
  pogilMode?: boolean;
  onPogilScenarioComplete?: (id: GuytonPogilScenarioId) => void;
}

const SCENARIO_ORDER: GuytonScenarioId[] = [
  'normal',
  'volume_overload',
  'hemorrhage',
  'exercise_inotropy',
  'heart_failure',
  'high_tpr',
  'low_tpr_fistula',
];

type PogilStage = 'predict_effect' | 'predict_comp' | 'complete';
type ArrowKey = 'co' | 'pra' | 'pMsf';
type CurveViewFilter = 'all' | 'a' | 'b' | 'c';

interface ScenarioProgressState {
  stage: PogilStage;
  effectMcqPick: number | null;
  effectArrows: Partial<Record<ArrowKey, ArrowDir>>;
  effectSubmitted: boolean;
  compMcqPick: number | null;
  compArrows: Partial<Record<ArrowKey, ArrowDir>>;
  compSubmitted: boolean;
}

const EMPTY_PROGRESS: ScenarioProgressState = {
  stage: 'predict_effect',
  effectMcqPick: null,
  effectArrows: {},
  effectSubmitted: false,
  compMcqPick: null,
  compArrows: {},
  compSubmitted: false,
};

const ARROW_LABELS: Array<{ key: ArrowKey; label: string }> = [
  { key: 'co', label: 'Cardiac Output (CO)' },
  { key: 'pra', label: 'Right Atrial Pressure (P_RA)' },
  { key: 'pMsf', label: 'Mean Systemic Filling Pressure (P_msf)' },
];

const ARROW_OPTIONS: Array<{ dir: ArrowDir; symbol: string; text: string }> = [
  { dir: 'up', symbol: '↑', text: 'Increase' },
  { dir: 'same', symbol: '↔', text: 'Same' },
  { dir: 'down', symbol: '↓', text: 'Decrease' },
];

function shuffleChoices(choices: string[], correctIndex: number, seed: number) {
  const rng = createPrng(seed);
  const indexed = choices.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    choices: indexed.map((x) => x.text),
    correctIndex: indexed.findIndex((x) => x.isCorrect),
  };
}

function arrowToken(dir: ArrowDir): string {
  if (dir === 'up') return '↑';
  if (dir === 'down') return '↓';
  return '↔';
}

export const GuytonCurveChart: React.FC<GuytonCurveChartProps> = ({
  scenario,
  onSelectScenario,
  readOnly = false,
  size = 420,
  pogilMode = false,
  onPogilScenarioComplete,
}) => {
  const [sessionSeed] = useState<number>(() => (Date.now() ^ 0x677579) & 0x7fffffff);
  const [progressById, setProgressById] = useState<Partial<Record<GuytonPogilScenarioId, ScenarioProgressState>>>({});
  const [completedIds, setCompletedIds] = useState<GuytonPogilScenarioId[]>([]);
  const [viewFilter, setViewFilter] = useState<CurveViewFilter>('all');

  const w = 420;
  const h = 270;
  const padL = 48;
  const padR = 18;
  const padT = 26;
  const padB = 40;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const praMin = -2;
  const praMax = 13;
  const flowMin = 0;
  const flowMax = 12.0;

  const xOf = (pra: number) => padL + ((pra - praMin) / (praMax - praMin)) * pw;
  const yOf = (flow: number) => padT + ph - ((flow - flowMin) / (flowMax - flowMin)) * ph;

  const toPath = (pts: Array<{ pra: number; flow: number }>) =>
    pts
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${xOf(p.pra).toFixed(1)} ${yOf(Math.min(flowMax, p.flow)).toFixed(1)}`
      )
      .join(' ');

  const activePogilId: GuytonPogilScenarioId =
    scenario === 'normal' ? 'hemorrhage' : (scenario as GuytonPogilScenarioId);

  const threeStage = useMemo(() => simulateGuytonThreeStage(activePogilId), [activePogilId]);

  const shuffledChoicesByScenario = useMemo(() => {
    const out = {} as Record<
      GuytonPogilScenarioId,
      {
        effect: { choices: string[]; correctIndex: number };
        comp: { choices: string[]; correctIndex: number };
      }
    >;
    GUYTON_POGIL_ORDER.forEach((id, idx) => {
      const meta = GUYTON_POGIL_SCENARIOS[id];
      out[id] = {
        effect: shuffleChoices(meta.effectCurveChoices, meta.effectCurveCorrectIndex, sessionSeed + idx * 131 + 17),
        comp: shuffleChoices(meta.compMechanismChoices, meta.compMechanismCorrectIndex, sessionSeed + idx * 131 + 73),
      };
    });
    return out;
  }, [sessionSeed]);

  // =========================================================================
  // CLASSIC NON-POGIL CLASSROOM / SANDBOX RENDERING
  // =========================================================================
  if (!pogilMode) {
    const sim = simulateGuytonEquilibrium(scenario);
    const dCo = Number((sim.eqCoLMin - sim.baselineEqCoLMin).toFixed(2));
    const dPra = Number((sim.eqPraMmHg - sim.baselineEqPraMmHg).toFixed(2));
    const dPmsf = Number((sim.scenario.pMsf - GUYTON_SCENARIOS.normal.pMsf).toFixed(1));

    return (
      <div className="module-stack">
        {!readOnly && onSelectScenario && (
          <div className="pill-tabs compact">
            {SCENARIO_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className={`pill-tab ${scenario === id ? 'active' : ''}`}
                onClick={() => onSelectScenario(id)}
              >
                {GUYTON_SCENARIOS[id].shortLabel}
              </button>
            ))}
          </div>
        )}

        <div className="foundations-charts-grid">
          <div className="teaching-callout neutral" style={{ padding: 12 }}>
            <svg
              viewBox={`0 0 ${w} ${h}`}
              width={size}
              height={Math.round(size * (h / w))}
              className="pv-loop-svg"
              role="img"
              aria-label="Guyton Cardiac Function and Venous Return Equilibrium Plot"
            >
              {[-2, 0, 2, 4, 6, 8, 10, 12].map((p) => (
                <g key={`gp-${p}`}>
                  <line
                    x1={xOf(p)}
                    y1={padT}
                    x2={xOf(p)}
                    y2={padT + ph}
                    stroke={p === 0 ? 'var(--text-muted, #64748B)' : 'var(--svg-ring, #CBD5E1)'}
                    strokeDasharray={p === 0 ? '2 2' : '3 3'}
                    strokeWidth="0.9"
                  />
                  <text
                    x={xOf(p)}
                    y={padT + ph + 14}
                    fontSize="9"
                    fill="var(--text-muted, #64748B)"
                    textAnchor="middle"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {p}
                  </text>
                </g>
              ))}
              {[2, 4, 6, 8, 10].map((f) => (
                <g key={`gf-${f}`}>
                  <line
                    x1={padL}
                    y1={yOf(f)}
                    x2={padL + pw}
                    y2={yOf(f)}
                    stroke="var(--svg-ring, #CBD5E1)"
                    strokeDasharray="3 3"
                    strokeWidth="0.9"
                  />
                  <text
                    x={padL - 6}
                    y={yOf(f) + 3}
                    fontSize="9"
                    fill="var(--text-muted, #64748B)"
                    textAnchor="end"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {f}
                  </text>
                </g>
              ))}

              <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.4" />
              <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.4" />

              {scenario !== 'normal' && (
                <>
                  <path d={toPath(sim.baselineCoPoints)} fill="none" stroke="rgba(148,163,184,0.6)" strokeWidth="1.6" strokeDasharray="4 3" />
                  <path d={toPath(sim.baselineVrPoints)} fill="none" stroke="rgba(148,163,184,0.6)" strokeWidth="1.6" strokeDasharray="4 3" />
                  <circle
                    cx={xOf(sim.baselineEqPraMmHg)}
                    cy={yOf(sim.baselineEqCoLMin)}
                    r="4.2"
                    fill="#64748B"
                    stroke="#FFFFFF"
                    strokeWidth="1.3"
                  />
                </>
              )}

              <path d={toPath(sim.coPoints)} fill="none" stroke="#2563EB" strokeWidth="2.7" />
              <path d={toPath(sim.vrPoints)} fill="none" stroke="#0D9488" strokeWidth="2.7" />

              <circle cx={xOf(sim.scenario.pMsf)} cy={yOf(0)} r="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.4" />

              <line
                x1={xOf(sim.eqPraMmHg)}
                y1={yOf(sim.eqCoLMin)}
                x2={xOf(sim.eqPraMmHg)}
                y2={padT + ph}
                stroke="#DC2626"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.7"
              />
              <line
                x1={padL}
                y1={yOf(sim.eqCoLMin)}
                x2={xOf(sim.eqPraMmHg)}
                y2={yOf(sim.eqCoLMin)}
                stroke="#DC2626"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.7"
              />
              <circle cx={xOf(sim.eqPraMmHg)} cy={yOf(sim.eqCoLMin)} r="6.8" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2" />

              {/* Top Layer: Floating Curve & Equilibrium Labels */}
              <text
                x={xOf(sim.scenario.pMsf)}
                y={yOf(0) - 8}
                fontSize="8.5"
                fontWeight="800"
                fill="#0D9488"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
                className="svg-halo-text"
              >
                P_msf {sim.scenario.pMsf}
              </text>
              <text
                x={Math.min(padL + pw - 50, Math.max(padL + 50, xOf(sim.eqPraMmHg) + 12))}
                y={Math.max(padT + 14, yOf(sim.eqCoLMin) - 10)}
                fontSize="8.8"
                fontWeight="800"
                fill="#DC2626"
                fontFamily="JetBrains Mono, monospace"
                className="svg-halo-text"
              >
                CO {sim.eqCoLMin} · P_RA {sim.eqPraMmHg}
              </text>
              <text
                x={padL + pw - 6}
                y={Math.max(padT + 12, yOf(sim.coPoints[sim.coPoints.length - 1].flow) - 6)}
                fontSize="8.5"
                fontWeight="800"
                fill="#2563EB"
                textAnchor="end"
                className="svg-halo-text"
              >
                Cardiac Output (CO)
              </text>
              <text
                x={xOf(-1.6)}
                y={Math.max(padT + 12, yOf(Math.min(flowMax - 0.8, sim.vrPoints[0].flow)) - 6)}
                fontSize="8.5"
                fontWeight="800"
                fill="#0D9488"
                className="svg-halo-text"
              >
                Venous Return (VR)
              </text>

              <text x={padL + pw / 2} y={14} fontSize="10" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
                Guyton Equilibrium: {sim.scenario.shortLabel}
              </text>
              <text x={padL + pw / 2} y={h - 7} fontSize="9.5" fontWeight="700" fill="var(--text, #0F172A)" textAnchor="middle">
                Right Atrial Pressure P_RA (mmHg)
              </text>
              <text
                x="13"
                y={padT + ph / 2}
                fontSize="9.5"
                fontWeight="700"
                fill="var(--text, #0F172A)"
                textAnchor="middle"
                transform={`rotate(-90 13 ${padT + ph / 2})`}
              >
                CO / Venous Return (L/min)
              </text>
            </svg>
          </div>

          <div className="module-stack">
            <div className="formula-cards-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <div className="formula-card">
                <span className="formula-kicker">Equilibrium CO</span>
                <strong>{sim.eqCoLMin} L/min</strong>
                <small>{dCo === 0 ? 'Baseline' : `${dCo > 0 ? '+' : ''}${dCo} vs rest`}</small>
              </div>
              <div className="formula-card">
                <span className="formula-kicker">P_RA (Preload)</span>
                <strong>{sim.eqPraMmHg} mmHg</strong>
                <small>{dPra === 0 ? 'Baseline' : `${dPra > 0 ? '+' : ''}${dPra} mmHg`}</small>
              </div>
              <div className="formula-card">
                <span className="formula-kicker">P_msf (Venous)</span>
                <strong>{sim.scenario.pMsf} mmHg</strong>
                <small>{dPmsf === 0 ? 'Normal' : `${dPmsf > 0 ? '+' : ''}${dPmsf} mmHg`}</small>
              </div>
            </div>

            <div className="teaching-callout neutral">
              <strong>{sim.scenario.label}</strong>
              <p>
                <strong>Clinical Example:</strong> {sim.scenario.clinicalExample}
              </p>
              <p style={{ marginTop: 4 }}>{sim.scenario.mechanism}</p>
            </div>

            <div className="teaching-callout">
              <strong>Step 1 Board Rule</strong>
              <p>{sim.scenario.step1Takeaway}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3-STAGE POGIL GUYTON INQUIRY MODE (A -> B -> C)
  // =========================================================================
  const prog: ScenarioProgressState = progressById[activePogilId] ?? EMPTY_PROGRESS;
  const meta = threeStage.scenario;
  const { baseline, effect, compensated } = threeStage;
  const shuffled = shuffledChoicesByScenario[activePogilId];

  const updateProg = (updater: (curr: ScenarioProgressState) => ScenarioProgressState) => {
    setProgressById((prev) => ({
      ...prev,
      [activePogilId]: updater(prev[activePogilId] ?? EMPTY_PROGRESS),
    }));
  };

  const selectScenario = (id: GuytonPogilScenarioId) => {
    setViewFilter('all');
    onSelectScenario?.(id);
  };

  const resetCurrentScenario = () => {
    setViewFilter('all');
    setProgressById((prev) => ({
      ...prev,
      [activePogilId]: EMPTY_PROGRESS,
    }));
  };

  const readyEffectSubmit =
    prog.effectMcqPick !== null &&
    prog.effectArrows.co !== undefined &&
    prog.effectArrows.pra !== undefined &&
    prog.effectArrows.pMsf !== undefined;

  const readyCompSubmit =
    prog.compMcqPick !== null &&
    prog.compArrows.co !== undefined &&
    prog.compArrows.pra !== undefined &&
    prog.compArrows.pMsf !== undefined;

  const handleSubmitEffect = () => {
    if (!readyEffectSubmit) return;
    setViewFilter('all');
    updateProg((curr) => ({
      ...curr,
      effectSubmitted: true,
      stage: 'predict_comp',
    }));
  };

  const handleSubmitComp = () => {
    if (!readyCompSubmit) return;
    setViewFilter('all');
    updateProg((curr) => ({
      ...curr,
      compSubmitted: true,
      stage: 'complete',
    }));
    if (!completedIds.includes(activePogilId)) {
      setCompletedIds((prev) => [...prev, activePogilId]);
    }
    onPogilScenarioComplete?.(activePogilId);
  };

  const showA =
    prog.stage === 'predict_effect' ||
    (prog.stage === 'predict_comp' && (viewFilter === 'all' || viewFilter === 'a')) ||
    (prog.stage === 'complete' && (viewFilter === 'all' || viewFilter === 'a'));

  const showB =
    (prog.stage === 'predict_comp' && (viewFilter === 'all' || viewFilter === 'b')) ||
    (prog.stage === 'complete' && (viewFilter === 'all' || viewFilter === 'b'));

  const showC = prog.stage === 'complete' && (viewFilter === 'all' || viewFilter === 'c');

  const computedEffectArrows: Record<ArrowKey, ArrowDir> = {
    co: classifyGuytonArrow(effect.eqCoLMin, baseline.eqCoLMin),
    pra: classifyGuytonArrow(effect.eqPraMmHg, baseline.eqPraMmHg),
    pMsf: classifyGuytonArrow(effect.params.pMsf, baseline.params.pMsf),
  };

  const computedCompArrows: Record<ArrowKey, ArrowDir> = {
    co: classifyGuytonArrow(compensated.eqCoLMin, effect.eqCoLMin),
    pra: classifyGuytonArrow(compensated.eqPraMmHg, effect.eqPraMmHg),
    pMsf: classifyGuytonArrow(compensated.params.pMsf, effect.params.pMsf),
  };

  const effectArrowScore = ARROW_LABELS.filter(
    (item) => prog.effectArrows[item.key] === meta.effectExpectedArrows[item.key]
  ).length;
  const compArrowScore = ARROW_LABELS.filter(
    (item) => prog.compArrows[item.key] === meta.compExpectedArrows[item.key]
  ).length;

  const axA = xOf(baseline.eqPraMmHg);
  const ayA = yOf(baseline.eqCoLMin);
  const axB = xOf(effect.eqPraMmHg);
  const ayB = yOf(effect.eqCoLMin);
  const axC = xOf(compensated.eqPraMmHg);
  const ayC = yOf(compensated.eqCoLMin);

  const nextScenarioIdx = (GUYTON_POGIL_ORDER.indexOf(activePogilId) + 1) % GUYTON_POGIL_ORDER.length;
  const nextScenarioId = GUYTON_POGIL_ORDER[nextScenarioIdx];

  return (
    <div className="module-stack">
      {/* Scenario Pills with POGIL completion checkmarks */}
      <div className="lesson-top-row" style={{ alignItems: 'center' }}>
        <div className="pill-tabs compact">
          {GUYTON_POGIL_ORDER.map((id) => {
            const done = completedIds.includes(id);
            return (
              <button
                key={id}
                type="button"
                className={`pill-tab ${activePogilId === id ? 'active' : ''}`}
                onClick={() => selectScenario(id)}
              >
                {done ? '✓ ' : ''}
                {GUYTON_POGIL_SCENARIOS[id].shortLabel}
              </button>
            );
          })}
        </div>
        <span className="badge badge-teal">
          {completedIds.length}/{GUYTON_POGIL_ORDER.length} Guyton cases reasoned
        </span>
      </div>

      {/* 3-Step POGIL Stage Tracker */}
      <div className="pogil-progress-strip">
        <div className={`pogil-stage-pill ${prog.stage === 'predict_effect' ? 'is-active' : 'is-done'}`}>
          <span>1</span> Inspect Baseline (A) &amp; Predict Primary Effect
        </div>
        <div
          className={`pogil-stage-pill ${
            prog.stage === 'predict_comp' ? 'is-active' : prog.stage === 'complete' ? 'is-done' : ''
          }`}
        >
          <span>2</span> See Effect (A → B) &amp; Predict Compensation
        </div>
        <div className={`pogil-stage-pill ${prog.stage === 'complete' ? 'is-done is-active' : ''}`}>
          <span>3</span> Compensated Steady State (B → C)
        </div>
      </div>

      {/* Clinical Vignette */}
      <div className="pogil-stem-box">
        <span className="badge badge-red">Clinical Perturbation · {meta.shortLabel}</span>
        <strong style={{ display: 'block', marginTop: 4 }}>{meta.title}</strong>
        <p style={{ marginTop: 4 }}>{meta.clinicalStem}</p>
      </div>

      <div className="foundations-charts-grid">
        {/* LEFT COLUMN: PROGRESSIVE GUYTON PLOT + REVEALED READOUTS */}
        <div className="module-stack">
          <div className="teaching-callout neutral" style={{ padding: 12 }}>
            <svg
              viewBox={`0 0 ${w} ${h}`}
              width={size}
              height={Math.round(size * (h / w))}
              className="pv-loop-svg"
              role="img"
              aria-label={`Guyton POGIL plot for ${meta.shortLabel}`}
            >
              <defs>
                <marker id="guyton-arrow-ab" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
                  <path d="M 0 0 L 7 3.5 L 0 7 z" fill="#D97706" />
                </marker>
                <marker id="guyton-arrow-bc" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
                  <path d="M 0 0 L 7 3.5 L 0 7 z" fill="#DC2626" />
                </marker>
              </defs>

              {[-2, 0, 2, 4, 6, 8, 10, 12].map((p) => (
                <g key={`gp-${p}`}>
                  <line
                    x1={xOf(p)}
                    y1={padT}
                    x2={xOf(p)}
                    y2={padT + ph}
                    stroke={p === 0 ? 'var(--text-muted, #64748B)' : 'var(--svg-ring, #CBD5E1)'}
                    strokeDasharray={p === 0 ? '2 2' : '3 3'}
                    strokeWidth="0.9"
                  />
                  <text
                    x={xOf(p)}
                    y={padT + ph + 14}
                    fontSize="9"
                    fill="var(--text-muted, #64748B)"
                    textAnchor="middle"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {p}
                  </text>
                </g>
              ))}

              {[2, 4, 6, 8, 10].map((f) => (
                <g key={`gf-${f}`}>
                  <line
                    x1={padL}
                    y1={yOf(f)}
                    x2={padL + pw}
                    y2={yOf(f)}
                    stroke="var(--svg-ring, #CBD5E1)"
                    strokeDasharray="3 3"
                    strokeWidth="0.9"
                  />
                  <text
                    x={padL - 6}
                    y={yOf(f) + 3}
                    fontSize="9"
                    fill="var(--text-muted, #64748B)"
                    textAnchor="end"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {f}
                  </text>
                </g>
              ))}

              <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.4" />
              <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.4" />

              {/* STAGE A: BASELINE CURVES */}
              {showA && (
                <>
                  <path
                    d={toPath(baseline.coPoints)}
                    fill="none"
                    stroke={prog.stage === 'predict_effect' ? '#2563EB' : 'rgba(100, 116, 139, 0.58)'}
                    strokeWidth={prog.stage === 'predict_effect' ? '2.7' : '1.6'}
                    strokeDasharray={prog.stage === 'predict_effect' ? undefined : '4 3'}
                  />
                  <path
                    d={toPath(baseline.vrPoints)}
                    fill="none"
                    stroke={prog.stage === 'predict_effect' ? '#0D9488' : 'rgba(100, 116, 139, 0.58)'}
                    strokeWidth={prog.stage === 'predict_effect' ? '2.7' : '1.6'}
                    strokeDasharray={prog.stage === 'predict_effect' ? undefined : '4 3'}
                  />
                  {prog.stage === 'predict_effect' && (
                    <circle cx={xOf(baseline.params.pMsf)} cy={yOf(0)} r="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.4" />
                  )}
                </>
              )}

              {/* STAGE B: PRIMARY EFFECT CURVES */}
              {showB && (
                <>
                  <path
                    d={toPath(effect.coPoints)}
                    fill="none"
                    stroke={prog.stage === 'predict_comp' || viewFilter === 'b' ? '#2563EB' : 'rgba(217, 119, 6, 0.65)'}
                    strokeWidth={prog.stage === 'predict_comp' || viewFilter === 'b' ? '2.6' : '1.8'}
                    strokeDasharray={prog.stage === 'complete' && viewFilter === 'all' ? '5 3' : undefined}
                  />
                  <path
                    d={toPath(effect.vrPoints)}
                    fill="none"
                    stroke={prog.stage === 'predict_comp' || viewFilter === 'b' ? '#D97706' : 'rgba(234, 88, 12, 0.65)'}
                    strokeWidth={prog.stage === 'predict_comp' || viewFilter === 'b' ? '2.6' : '1.8'}
                    strokeDasharray={prog.stage === 'complete' && viewFilter === 'all' ? '5 3' : undefined}
                  />
                  {prog.stage === 'predict_comp' && (
                    <circle cx={xOf(effect.params.pMsf)} cy={yOf(0)} r="4" fill="#D97706" stroke="#FFFFFF" strokeWidth="1.4" />
                  )}
                </>
              )}

              {/* STAGE C: COMPENSATED STEADY STATE CURVES */}
              {showC && (
                <>
                  <path d={toPath(compensated.coPoints)} fill="none" stroke="#2563EB" strokeWidth="2.8" />
                  <path d={toPath(compensated.vrPoints)} fill="none" stroke="#0D9488" strokeWidth="2.8" />
                  <circle cx={xOf(compensated.params.pMsf)} cy={yOf(0)} r="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.4" />
                </>
              )}

              {/* TRANSITION VECTORS A -> B and B -> C */}
              {prog.stage !== 'predict_effect' && viewFilter === 'all' && Math.hypot(axB - axA, ayB - ayA) > 10 && (
                <line
                  x1={axA}
                  y1={ayA}
                  x2={axB}
                  y2={ayB}
                  stroke="#D97706"
                  strokeWidth="2"
                  markerEnd="url(#guyton-arrow-ab)"
                />
              )}
              {prog.stage === 'complete' && viewFilter === 'all' && Math.hypot(axC - axB, ayC - ayB) > 10 && (
                <line
                  x1={axB}
                  y1={ayB}
                  x2={axC}
                  y2={ayC}
                  stroke="#DC2626"
                  strokeWidth="2.1"
                  markerEnd="url(#guyton-arrow-bc)"
                />
              )}

              {/* EQUILIBRIUM BADGE DOTS (A, B, C) */}
              {showA && (
                <g>
                  <circle cx={axA} cy={ayA} r="8.5" fill="#475569" stroke="#FFFFFF" strokeWidth="2" />
                  <text x={axA} y={ayA + 3.2} fontSize="9.5" fontWeight="800" fill="#FFFFFF" textAnchor="middle">
                    A
                  </text>
                </g>
              )}
              {showB && (
                <g>
                  <circle cx={axB} cy={ayB} r="8.5" fill="#D97706" stroke="#FFFFFF" strokeWidth="2" />
                  <text x={axB} y={ayB + 3.2} fontSize="9.5" fontWeight="800" fill="#FFFFFF" textAnchor="middle">
                    B
                  </text>
                </g>
              )}
              {showC && (
                <g>
                  <circle cx={axC} cy={ayC} r="9" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2" />
                  <text x={axC} y={ayC + 3.2} fontSize="9.5" fontWeight="800" fill="#FFFFFF" textAnchor="middle">
                    C
                  </text>
                </g>
              )}

              {/* Top Layer: Curve & P_msf Labels (never occluded by lines/vectors/dots) */}
              {showA && prog.stage === 'predict_effect' && (
                <>
                  <text
                    x={xOf(baseline.params.pMsf)}
                    y={yOf(0) - 8}
                    fontSize="8.5"
                    fontWeight="800"
                    fill="#0D9488"
                    textAnchor="middle"
                    fontFamily="JetBrains Mono, monospace"
                    className="svg-halo-text"
                  >
                    P_msf 7.0
                  </text>
                  <text
                    x={padL + pw - 6}
                    y={Math.max(padT + 12, yOf(baseline.coPoints[baseline.coPoints.length - 1].flow) - 6)}
                    fontSize="8.3"
                    fontWeight="800"
                    fill="#2563EB"
                    textAnchor="end"
                    className="svg-halo-text"
                  >
                    CO Curve (A)
                  </text>
                  <text
                    x={xOf(-1.6)}
                    y={Math.max(padT + 12, yOf(Math.min(flowMax - 0.8, baseline.vrPoints[0].flow)) - 6)}
                    fontSize="8.3"
                    fontWeight="800"
                    fill="#0D9488"
                    className="svg-halo-text"
                  >
                    VR Curve (A)
                  </text>
                </>
              )}
              {showB && prog.stage === 'predict_comp' && (
                <>
                  <text
                    x={xOf(effect.params.pMsf)}
                    y={yOf(0) - 8}
                    fontSize="8.3"
                    fontWeight="800"
                    fill="#D97706"
                    textAnchor="middle"
                    fontFamily="JetBrains Mono, monospace"
                    className="svg-halo-text"
                  >
                    P_msf {effect.params.pMsf}
                  </text>
                  <text
                    x={padL + pw - 6}
                    y={Math.max(padT + 12, yOf(effect.coPoints[effect.coPoints.length - 1].flow) - 6)}
                    fontSize="8.3"
                    fontWeight="800"
                    fill="#2563EB"
                    textAnchor="end"
                    className="svg-halo-text"
                  >
                    CO (B)
                  </text>
                  <text
                    x={xOf(-1.6)}
                    y={Math.max(padT + 12, yOf(Math.min(flowMax - 0.8, effect.vrPoints[0].flow)) - 6)}
                    fontSize="8.3"
                    fontWeight="800"
                    fill="#D97706"
                    className="svg-halo-text"
                  >
                    VR (B)
                  </text>
                </>
              )}
              {showC && (
                <>
                  <text
                    x={xOf(compensated.params.pMsf)}
                    y={yOf(0) - 8}
                    fontSize="8.3"
                    fontWeight="800"
                    fill="#0D9488"
                    textAnchor="middle"
                    fontFamily="JetBrains Mono, monospace"
                    className="svg-halo-text"
                  >
                    P_msf {compensated.params.pMsf}
                  </text>
                  <text
                    x={padL + pw - 6}
                    y={Math.max(padT + 12, yOf(compensated.coPoints[compensated.coPoints.length - 1].flow) - 6)}
                    fontSize="8.3"
                    fontWeight="800"
                    fill="#2563EB"
                    textAnchor="end"
                    className="svg-halo-text"
                  >
                    CO (C)
                  </text>
                  <text
                    x={xOf(-1.6)}
                    y={Math.max(padT + 12, yOf(Math.min(flowMax - 0.8, compensated.vrPoints[0].flow)) - 6)}
                    fontSize="8.3"
                    fontWeight="800"
                    fill="#0D9488"
                    className="svg-halo-text"
                  >
                    VR (C)
                  </text>
                </>
              )}

              <text x={padL + pw / 2} y={14} fontSize="9.8" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
                {prog.stage === 'predict_effect' && 'Baseline Equilibrium A (Predict Shift B First)'}
                {prog.stage === 'predict_comp' && `Acute Shift A → B: ${meta.shortLabel}`}
                {prog.stage === 'complete' && `Full Trajectory A → B → C: ${meta.shortLabel}`}
              </text>
              <text x={padL + pw / 2} y={h - 7} fontSize="9.5" fontWeight="700" fill="var(--text, #0F172A)" textAnchor="middle">
                Right Atrial Pressure P_RA (mmHg)
              </text>
              <text
                x="13"
                y={padT + ph / 2}
                fontSize="9.5"
                fontWeight="700"
                fill="var(--text, #0F172A)"
                textAnchor="middle"
                transform={`rotate(-90 13 ${padT + ph / 2})`}
              >
                CO / Venous Return (L/min)
              </text>
            </svg>

            {/* Stage inspection toggles once Stage B or C is unlocked */}
            {prog.stage !== 'predict_effect' && (
              <div className="pill-tabs compact" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className={`pill-tab ${viewFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setViewFilter('all')}
                >
                  {prog.stage === 'complete' ? 'All A → B → C' : 'Compare A → B'}
                </button>
                <button type="button" className={`pill-tab ${viewFilter === 'a' ? 'active' : ''}`} onClick={() => setViewFilter('a')}>
                  A: Baseline
                </button>
                <button type="button" className={`pill-tab ${viewFilter === 'b' ? 'active' : ''}`} onClick={() => setViewFilter('b')}>
                  B: Primary Effect
                </button>
                {prog.stage === 'complete' && (
                  <button type="button" className={`pill-tab ${viewFilter === 'c' ? 'active' : ''}`} onClick={() => setViewFilter('c')}>
                    C: Compensated
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Progressive Numerical Comparison Cards (never reveals hidden stages) */}
          <div className="guyton-abc-grid">
            <div className="guyton-stage-card is-a">
              <span className="formula-kicker">A · Baseline</span>
              <strong>CO: {baseline.eqCoLMin} L/min</strong>
              <small>
                P_RA: {baseline.eqPraMmHg} · P_msf: {baseline.params.pMsf}
              </small>
            </div>
            <div className={`guyton-stage-card is-b ${prog.stage === 'predict_effect' ? 'is-locked' : ''}`}>
              <span className="formula-kicker">B · Primary Effect</span>
              {prog.stage === 'predict_effect' ? (
                <>
                  <strong>? L/min</strong>
                  <small>Submit Step 1 prediction to unlock</small>
                </>
              ) : (
                <>
                  <strong>
                    CO: {effect.eqCoLMin} L/min ({arrowToken(computedEffectArrows.co)})
                  </strong>
                  <small>
                    P_RA: {effect.eqPraMmHg} ({arrowToken(computedEffectArrows.pra)}) · P_msf: {effect.params.pMsf} (
                    {arrowToken(computedEffectArrows.pMsf)})
                  </small>
                </>
              )}
            </div>
            <div className={`guyton-stage-card is-c ${prog.stage !== 'complete' ? 'is-locked' : ''}`}>
              <span className="formula-kicker">C · Compensated</span>
              {prog.stage !== 'complete' ? (
                <>
                  <strong>? L/min</strong>
                  <small>Predict compensation to unlock</small>
                </>
              ) : (
                <>
                  <strong>
                    CO: {compensated.eqCoLMin} L/min ({arrowToken(computedCompArrows.co)} vs B)
                  </strong>
                  <small>
                    P_RA: {compensated.eqPraMmHg} ({arrowToken(computedCompArrows.pra)}) · P_msf: {compensated.params.pMsf} (
                    {arrowToken(computedCompArrows.pMsf)})
                  </small>
                </>
              )}
            </div>
          </div>

          {/* Unlocked Mechanisms */}
          {prog.stage !== 'predict_effect' && (
            <div className="teaching-callout neutral">
              <strong>Unlocked Primary Effect (A → B)</strong>
              <p>{meta.effectMechanism}</p>
            </div>
          )}

          {prog.stage === 'complete' && (
            <div className="teaching-callout">
              <strong>Compensated Steady State (B → C) &amp; Step 1 Rule</strong>
              <p>{meta.compMechanism}</p>
              <p style={{ marginTop: 6 }}>
                <strong>Board Takeaway:</strong> {meta.step1Takeaway}
              </p>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: POGIL REASONING PROMPTS */}
        <div className="module-stack">
          {/* STAGE 1 CARD */}
          <div className="pogil-card">
            <div className="qc-header">
              <span className="badge badge-teal">Part 1 · Predict Acute Primary Effect (A → B)</span>
              {prog.effectSubmitted && (
                <span className="muted-text" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                  MCQ {prog.effectMcqPick === shuffled.effect.correctIndex ? '✓' : '✗'} · Arrows {effectArrowScore}/3
                </span>
              )}
            </div>
            <p className="qc-question">{meta.effectPrompt}</p>
            <p style={{ fontWeight: 700, fontSize: '0.88rem', marginTop: 4 }}>{meta.effectCurveQuestion}</p>

            <div className="choice-row">
              {shuffled.effect.choices.map((c, idx) => {
                const picked = prog.effectMcqPick === idx;
                const isTrue = idx === shuffled.effect.correctIndex;
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={prog.effectSubmitted}
                    className={`choice-btn ${!prog.effectSubmitted && picked ? 'is-selected' : ''} ${
                      prog.effectSubmitted && isTrue ? 'is-true-dx' : ''
                    } ${prog.effectSubmitted && picked && !isTrue ? 'is-wrong-dx' : ''}`}
                    onClick={() => updateProg((curr) => ({ ...curr, effectMcqPick: idx }))}
                  >
                    {c}
                  </button>
                );
              })}
            </div>

            <div className="pogil-arrow-grid">
              {ARROW_LABELS.map((item) => {
                const pickedDir = prog.effectArrows[item.key];
                const expectedDir = meta.effectExpectedArrows[item.key];
                return (
                  <div
                    key={item.key}
                    className={`pogil-arrow-row ${
                      prog.effectSubmitted ? (pickedDir === expectedDir ? 'is-correct' : 'is-wrong') : ''
                    }`}
                  >
                    <span>{item.label}</span>
                    <div className="pogil-arrow-btns">
                      {ARROW_OPTIONS.map((opt) => {
                        const isSel = pickedDir === opt.dir;
                        const isExpected = expectedDir === opt.dir;
                        return (
                          <button
                            key={opt.dir}
                            type="button"
                            disabled={prog.effectSubmitted}
                            className={`pogil-arrow-btn ${isSel ? 'is-selected' : ''} ${
                              prog.effectSubmitted && isExpected ? 'is-correct' : ''
                            } ${prog.effectSubmitted && isSel && !isExpected ? 'is-wrong' : ''}`}
                            onClick={() =>
                              updateProg((curr) => ({
                                ...curr,
                                effectArrows: { ...curr.effectArrows, [item.key]: opt.dir },
                              }))
                            }
                          >
                            {opt.symbol} {opt.text}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {!prog.effectSubmitted && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!readyEffectSubmit}
                onClick={handleSubmitEffect}
              >
                Check Reasoning &amp; Reveal Primary Effect (A → B)
              </button>
            )}
          </div>

          {/* STAGE 2 CARD (ONLY SHOWN ONCE STAGE 1 IS SUBMITTED) */}
          {prog.stage !== 'predict_effect' && (
            <div className="pogil-card">
              <div className="qc-header">
                <span className="badge badge-red">Part 2 · Predict Compensation (B → C)</span>
                {prog.compSubmitted && (
                  <span className="muted-text" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                    MCQ {prog.compMcqPick === shuffled.comp.correctIndex ? '✓' : '✗'} · Arrows {compArrowScore}/3
                  </span>
                )}
              </div>
              <p className="qc-question">{meta.compPrompt}</p>
              <p style={{ fontWeight: 700, fontSize: '0.88rem', marginTop: 4 }}>{meta.compMechanismQuestion}</p>

              <div className="choice-row">
                {shuffled.comp.choices.map((c, idx) => {
                  const picked = prog.compMcqPick === idx;
                  const isTrue = idx === shuffled.comp.correctIndex;
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={prog.compSubmitted}
                      className={`choice-btn ${!prog.compSubmitted && picked ? 'is-selected' : ''} ${
                        prog.compSubmitted && isTrue ? 'is-true-dx' : ''
                      } ${prog.compSubmitted && picked && !isTrue ? 'is-wrong-dx' : ''}`}
                      onClick={() => updateProg((curr) => ({ ...curr, compMcqPick: idx }))}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>

              <div className="pogil-arrow-grid">
                {ARROW_LABELS.map((item) => {
                  const pickedDir = prog.compArrows[item.key];
                  const expectedDir = meta.compExpectedArrows[item.key];
                  return (
                    <div
                      key={item.key}
                      className={`pogil-arrow-row ${
                        prog.compSubmitted ? (pickedDir === expectedDir ? 'is-correct' : 'is-wrong') : ''
                      }`}
                    >
                      <span>{item.label} (C vs B)</span>
                      <div className="pogil-arrow-btns">
                        {ARROW_OPTIONS.map((opt) => {
                          const isSel = pickedDir === opt.dir;
                          const isExpected = expectedDir === opt.dir;
                          return (
                            <button
                              key={opt.dir}
                              type="button"
                              disabled={prog.compSubmitted}
                              className={`pogil-arrow-btn ${isSel ? 'is-selected' : ''} ${
                                prog.compSubmitted && isExpected ? 'is-correct' : ''
                              } ${prog.compSubmitted && isSel && !isExpected ? 'is-wrong' : ''}`}
                              onClick={() =>
                                updateProg((curr) => ({
                                  ...curr,
                                  compArrows: { ...curr.compArrows, [item.key]: opt.dir },
                                }))
                              }
                            >
                              {opt.symbol} {opt.text}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {!prog.compSubmitted ? (
                <button
                  type="button"
                  className="btn btn-teal"
                  disabled={!readyCompSubmit}
                  onClick={handleSubmitComp}
                >
                  Check Compensation &amp; Reveal Point C
                </button>
              ) : (
                <div className="toolbar-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => selectScenario(nextScenarioId)}
                  >
                    Next Guyton Scenario ({GUYTON_POGIL_SCENARIOS[nextScenarioId].shortLabel}) →
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={resetCurrentScenario}>
                    Reset Scenario
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
