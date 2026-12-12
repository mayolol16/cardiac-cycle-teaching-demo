import React from 'react';
import { CycleSimulation } from '../cycle/types';

interface FrankStarlingChartProps {
  simulation: CycleSimulation;
  normalBaseline?: CycleSimulation | null;
  size?: number;
  showVolumeBar?: boolean;
}

/**
 * Interactive Frank-Starling length-tension curve (LV Preload EDV vs. Stroke Volume)
 * with optional live LV Volume Split Bar (EDV = SV + ESV, EF%, CO).
 */
export const FrankStarlingChart: React.FC<FrankStarlingChartProps> = ({
  simulation,
  normalBaseline = null,
  size = 320,
  showVolumeBar = true,
}) => {
  const w = 320;
  const h = 250;
  const padL = 44;
  const padR = 16;
  const padT = 22;
  const padB = 38;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const edvMin = 60;
  const edvMax = 195;
  const svMin = 0;
  const svMax = 135;

  const edvToX = (v: number) => padL + ((v - edvMin) / (edvMax - edvMin)) * pw;
  const svToY = (s: number) => padT + ph - ((s - svMin) / (svMax - svMin)) * ph;

  // Saturating sarcomere length-tension family anchored near rest (120 mL, 70 mL)
  const curveSv = (edv: number, mode: 'sympathetic' | 'normal' | 'hfref'): number => {
    const x = Math.max(0, (edv - 45) / 75); // x = 1.0 at EDV 120 mL
    if (mode === 'sympathetic') {
      const sv = 128 * (1 - Math.exp(-1.12 * x));
      return Math.min(130, sv);
    }
    if (mode === 'normal') {
      const sv = 104 * (1 - Math.exp(-1.12 * x));
      return Math.min(115, sv);
    }
    // HFrEF: flattened slope that plateaus and gently droops on excessive stretch
    const plateau = 78 * (1 - Math.exp(-0.92 * x));
    const overstretch = Math.max(0, edv - 165) * 0.16;
    return Math.max(20, plateau - overstretch);
  };

  const buildCurvePath = (mode: 'sympathetic' | 'normal' | 'hfref') => {
    const pts: string[] = [];
    for (let edv = 65; edv <= 190; edv += 5) {
      const sv = curveSv(edv, mode);
      pts.push(`${pts.length === 0 ? 'M' : 'L'} ${edvToX(edv).toFixed(1)} ${svToY(sv).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const { edvMl, esvMl, svMl, efPct, coLMin, hrBpm } = simulation.metrics;
  const clampedEdv = Math.max(edvMin, Math.min(edvMax, edvMl));
  const clampedSv = Math.max(svMin, Math.min(svMax, svMl));
  const dotX = edvToX(clampedEdv);
  const dotY = svToY(clampedSv);

  const svSharePct = edvMl > 0 ? Math.max(8, Math.min(92, (svMl / edvMl) * 100)) : 58;
  const esvSharePct = 100 - svSharePct;

  return (
    <div style={{ width: '100%' }}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width={size}
        height={Math.round(size * (h / w))}
        className="pv-loop-svg"
        role="img"
        aria-label="Frank-Starling Curve relating Left Ventricular EDV Preload to Stroke Volume"
      >
        {/* Grid lines */}
        {[80, 120, 160].map((v) => (
          <g key={`edv-${v}`}>
            <line
              x1={edvToX(v)}
              y1={padT}
              x2={edvToX(v)}
              y2={padT + ph}
              stroke="var(--svg-ring, #CBD5E1)"
              strokeDasharray="3 3"
              strokeWidth="0.9"
            />
            <text
              x={edvToX(v)}
              y={padT + ph + 13}
              fontSize="9.5"
              fill="var(--text-muted, #64748B)"
              textAnchor="middle"
              fontFamily="JetBrains Mono, monospace"
            >
              {v}
            </text>
          </g>
        ))}
        {[30, 60, 90, 120].map((s) => (
          <g key={`sv-${s}`}>
            <line
              x1={padL}
              y1={svToY(s)}
              x2={padL + pw}
              y2={svToY(s)}
              stroke="var(--svg-ring, #CBD5E1)"
              strokeDasharray="3 3"
              strokeWidth="0.9"
            />
            <text
              x={padL - 6}
              y={svToY(s) + 3}
              fontSize="9.5"
              fill="var(--text-muted, #64748B)"
              textAnchor="end"
              fontFamily="JetBrains Mono, monospace"
            >
              {s}
            </text>
          </g>
        ))}

        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.4" />
        <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.4" />

        {/* Three Contractility / Starling Curves */}
        <path d={buildCurvePath('sympathetic')} fill="none" stroke="#0D9488" strokeWidth="2.1" strokeDasharray="5 3" />
        <path d={buildCurvePath('normal')} fill="none" stroke="#2563EB" strokeWidth="2.6" />
        <path d={buildCurvePath('hfref')} fill="none" stroke="#D97706" strokeWidth="2.1" strokeDasharray="4 3" />

        {/* Curve Labels */}
        <text x={edvToX(158)} y={svToY(curveSv(158, 'sympathetic')) - 6} fontSize="8.5" fontWeight="700" fill="#0D9488" textAnchor="middle">
          ↑ Inotropy
        </text>
        <text x={edvToX(166)} y={svToY(curveSv(166, 'normal')) - 6} fontSize="8.5" fontWeight="700" fill="#2563EB" textAnchor="middle">
          Normal
        </text>
        <text x={edvToX(168)} y={svToY(curveSv(168, 'hfref')) + 12} fontSize="8.5" fontWeight="700" fill="#D97706" textAnchor="middle">
          Heart Failure
        </text>

        {/* Normal Resting Dot */}
        {normalBaseline && (
          <g>
            <circle
              cx={edvToX(normalBaseline.metrics.edvMl)}
              cy={svToY(normalBaseline.metrics.svMl)}
              r="4.2"
              fill="#64748B"
              stroke="#FFFFFF"
              strokeWidth="1.4"
            />
          </g>
        )}

        {/* Active Operating Point Drop-lines & Marker */}
        <line x1={dotX} y1={dotY} x2={dotX} y2={padT + ph} stroke="#DC2626" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.65" />
        <line x1={padL} y1={dotY} x2={dotX} y2={dotY} stroke="#DC2626" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.65" />
        <circle cx={dotX} cy={dotY} r="6.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2" />
        <text
          x={Math.min(padL + pw - 36, Math.max(padL + 36, dotX))}
          y={Math.max(padT + 12, dotY - 10)}
          fontSize="8.5"
          fontWeight="800"
          fill="#DC2626"
          textAnchor="middle"
          fontFamily="JetBrains Mono, monospace"
        >
          ({edvMl}, {svMl})
        </text>

        {/* Title & Axis Captions */}
        <text x={padL + pw / 2} y={13} fontSize="10" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
          Frank-Starling Law (Preload vs. Stroke Volume)
        </text>
        <text x={padL + pw / 2} y={h - 6} fontSize="9.8" fontWeight="700" fill="var(--text, #0F172A)" textAnchor="middle">
          Preload / LV EDV (mL)
        </text>
        <text
          x="13"
          y={padT + ph / 2}
          fontSize="9.8"
          fontWeight="700"
          fill="var(--text, #0F172A)"
          textAnchor="middle"
          transform={`rotate(-90 13 ${padT + ph / 2})`}
        >
          Stroke Volume (mL)
        </text>
      </svg>

      {showVolumeBar && (
        <div className="vol-bar-wrap">
          <div className="vol-bar-header">
            <span>LV End-Diastolic Split (EDV = {edvMl} mL)</span>
            <strong>EF = {efPct}% · CO = {coLMin} L/min</strong>
          </div>
          <div className="vol-bar-track" aria-label={`Stroke volume ${svMl} mL ejected plus ${esvMl} mL residual ESV`}>
            <div className="vol-bar-sv" style={{ width: `${svSharePct.toFixed(1)}%` }}>
              SV {svMl} mL
            </div>
            <div className="vol-bar-esv" style={{ width: `${esvSharePct.toFixed(1)}%` }}>
              ESV {esvMl} mL
            </div>
          </div>
          <div className="vol-bar-legend">
            <span><code>SV = EDV − ESV</code> ({edvMl} − {esvMl} = {svMl} mL)</span>
            <span><code>CO = HR × SV</code> ({hrBpm} × {svMl} = {coLMin} L/min)</span>
          </div>
        </div>
      )}
    </div>
  );
};
