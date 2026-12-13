import React from 'react';
import { GUYTON_SCENARIOS, GuytonScenarioId, simulateGuytonEquilibrium } from '../cycle/step1Physiology';

interface GuytonCurveChartProps {
  scenario: GuytonScenarioId;
  onSelectScenario?: (id: GuytonScenarioId) => void;
  readOnly?: boolean;
  size?: number;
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

export const GuytonCurveChart: React.FC<GuytonCurveChartProps> = ({
  scenario,
  onSelectScenario,
  readOnly = false,
  size = 420,
}) => {
  const sim = simulateGuytonEquilibrium(scenario);
  const w = 420;
  const h = 265;
  const padL = 48;
  const padR = 18;
  const padT = 24;
  const padB = 40;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const praMin = -2;
  const praMax = 13;
  const flowMin = 0;
  const flowMax = 11.5;

  const xOf = (pra: number) => padL + ((pra - praMin) / (praMax - praMin)) * pw;
  const yOf = (flow: number) => padT + ph - ((flow - flowMin) / (flowMax - flowMin)) * ph;

  const toPath = (pts: Array<{ pra: number; flow: number }>) =>
    pts
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${xOf(p.pra).toFixed(1)} ${yOf(Math.min(flowMax, p.flow)).toFixed(1)}`
      )
      .join(' ');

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

            {/* Normal Baseline Ghost */}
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

            {/* Active CO & VR Curves */}
            <path d={toPath(sim.coPoints)} fill="none" stroke="#2563EB" strokeWidth="2.7" />
            <path d={toPath(sim.vrPoints)} fill="none" stroke="#0D9488" strokeWidth="2.7" />

            {/* P_msf X-Intercept Marker */}
            <circle cx={xOf(sim.scenario.pMsf)} cy={yOf(0)} r="4" fill="#0D9488" stroke="#FFFFFF" strokeWidth="1.4" />
            <text
              x={xOf(sim.scenario.pMsf)}
              y={yOf(0) - 8}
              fontSize="8.5"
              fontWeight="800"
              fill="#0D9488"
              textAnchor="middle"
              fontFamily="JetBrains Mono, monospace"
            >
              P_msf {sim.scenario.pMsf}
            </text>

            {/* Equilibrium Intersection Point & Drop-lines */}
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
            <text
              x={Math.min(padL + pw - 50, Math.max(padL + 50, xOf(sim.eqPraMmHg) + 12))}
              y={Math.max(padT + 14, yOf(sim.eqCoLMin) - 10)}
              fontSize="8.8"
              fontWeight="800"
              fill="#DC2626"
              fontFamily="JetBrains Mono, monospace"
            >
              CO {sim.eqCoLMin} · P_RA {sim.eqPraMmHg}
            </text>

            {/* Legend */}
            <text x={padL + pw - 6} y={yOf(sim.coPoints[sim.coPoints.length - 1].flow) - 6} fontSize="8.5" fontWeight="800" fill="#2563EB" textAnchor="end">
              Cardiac Output (CO)
            </text>
            <text x={xOf(-1.6)} y={yOf(Math.min(flowMax - 0.8, sim.vrPoints[0].flow)) - 6} fontSize="8.5" fontWeight="800" fill="#0D9488">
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
};
