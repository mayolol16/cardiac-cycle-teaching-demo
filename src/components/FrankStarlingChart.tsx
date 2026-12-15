import React, { useMemo } from 'react';
import { computeFrankStarlingCurve } from '../cycle/physiology';
import { CycleSimulation } from '../cycle/types';

interface FrankStarlingChartProps {
  simulation: CycleSimulation;
  normalBaseline?: CycleSimulation | null;
  size?: number;
  showVolumeBar?: boolean;
}

/**
 * Interactive Frank-Starling length-tension curve (LV Preload EDV vs. Stroke Volume)
 * computed directly from the coupled Suga-Sagawa ODE solver across preload sweeps.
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

  // Sweep real ODE curves at 3 inotropic states
  const curves = useMemo(
    () => ({
      sympathetic: computeFrankStarlingCurve(1.35),
      normal: computeFrankStarlingCurve(1.0),
      hfref: computeFrankStarlingCurve(0.46),
    }),
    []
  );

  const toPath = (pts: Array<{ edvMl: number; svMl: number }>) =>
    pts
      .map((p, idx) => {
        const cx = edvToX(Math.max(edvMin, Math.min(edvMax, p.edvMl)));
        const cy = svToY(Math.max(svMin, Math.min(svMax, p.svMl)));
        return `${idx === 0 ? 'M' : 'L'} ${cx.toFixed(1)} ${cy.toFixed(1)}`;
      })
      .join(' ');

  const { edvMl, esvMl, svMl, efPct, coLMin, hrBpm } = simulation.metrics;
  const clampedEdv = Math.max(edvMin, Math.min(edvMax, edvMl));
  const clampedSv = Math.max(svMin, Math.min(svMax, svMl));
  const dotX = edvToX(clampedEdv);
  const dotY = svToY(clampedSv);

  const svSharePct = edvMl > 0 ? Math.max(8, Math.min(92, (svMl / edvMl) * 100)) : 58;
  const esvSharePct = 100 - svSharePct;

  const symMid = curves.sympathetic[Math.floor(curves.sympathetic.length * 0.45)];
  const normEnd = curves.normal[curves.normal.length - 1];
  const hfEnd = curves.hfref[curves.hfref.length - 1];

  // Keep operating dot coordinate label clear of top edge or right border
  const tagX = Math.min(padL + pw - 38, Math.max(padL + 38, dotX));
  const tagY = dotY < padT + 30 ? dotY + 17 : dotY - 10;

  return (
    <div style={{ width: '100%' }}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width={size}
        height={Math.round(size * (h / w))}
        className="pv-loop-svg"
        role="img"
        aria-label="ODE-computed Frank-Starling Curve relating LV Preload EDV to Stroke Volume"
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

        {/* Three ODE-computed Frank-Starling Curves */}
        <path d={toPath(curves.sympathetic)} fill="none" stroke="#0D9488" strokeWidth="2.1" strokeDasharray="5 3" />
        <path d={toPath(curves.normal)} fill="none" stroke="#2563EB" strokeWidth="2.6" />
        <path d={toPath(curves.hfref)} fill="none" stroke="#D97706" strokeWidth="2.1" strokeDasharray="4 3" />

        {/* Normal Resting Dot */}
        {normalBaseline && (
          <circle
            cx={edvToX(normalBaseline.metrics.edvMl)}
            cy={svToY(normalBaseline.metrics.svMl)}
            r="4.2"
            fill="#64748B"
            stroke="#FFFFFF"
            strokeWidth="1.4"
          />
        )}

        {/* Active Operating Point Drop-lines & Marker */}
        <line x1={dotX} y1={dotY} x2={dotX} y2={padT + ph} stroke="#DC2626" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.65" />
        <line x1={padL} y1={dotY} x2={dotX} y2={dotY} stroke="#DC2626" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.65" />
        <circle cx={dotX} cy={dotY} r="6.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2" />

        {/* Top Layer: Floating Curve & Dot Labels (never hidden under curves/lines) */}
        <text
          x={edvToX(symMid.edvMl) - 6}
          y={svToY(symMid.svMl) - 8}
          fontSize="8.3"
          fontWeight="700"
          fill="#0D9488"
          textAnchor="end"
          className="svg-halo-text"
        >
          ↑ Inotropy
        </text>
        <text
          x={edvToX(Math.min(186, normEnd.edvMl))}
          y={svToY(normEnd.svMl) - 7}
          fontSize="8.3"
          fontWeight="700"
          fill="#2563EB"
          textAnchor="end"
          className="svg-halo-text"
        >
          Normal
        </text>
        <text
          x={edvToX(Math.min(186, hfEnd.edvMl))}
          y={svToY(hfEnd.svMl) + 12}
          fontSize="8.3"
          fontWeight="700"
          fill="#D97706"
          textAnchor="end"
          className="svg-halo-text"
        >
          Heart Failure
        </text>
        <text
          x={tagX}
          y={tagY}
          fontSize="8.5"
          fontWeight="800"
          fill="#DC2626"
          textAnchor="middle"
          fontFamily="JetBrains Mono, monospace"
          className="svg-halo-text"
        >
          ({edvMl}, {svMl})
        </text>

        {/* Title & Axis Captions */}
        <text x={padL + pw / 2} y={13} fontSize="10" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
          Frank-Starling Law (ODE Preload Sweep)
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
