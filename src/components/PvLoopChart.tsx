import React from 'react';
import { evaluateEdpvrPressure, evaluateEspvrPressure } from '../cycle/physiology';
import { CycleSimulation } from '../cycle/types';

interface PvLoopChartProps {
  simulation: CycleSimulation;
  normalBaseline?: CycleSimulation | null;
  showNormalGhost?: boolean;
  hideHints?: boolean;
  phaseU?: number | null;
  size?: number;
}

export const PvLoopChart: React.FC<PvLoopChartProps> = ({
  simulation,
  normalBaseline = null,
  showNormalGhost = false,
  hideHints = false,
  phaseU = null,
  size = 280,
}) => {
  const w = 310;
  const h = 266;
  const padL = 46;
  const padR = 16;
  const padT = 20;
  const padB = 40;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const vMin = 20;
  const vMax = 200;
  const pMin = 0;
  const pMax = Math.max(195, Math.ceil((simulation.metrics.lvPeakMmHg + 22) / 20) * 20);

  const vToX = (v: number) => padL + ((v - vMin) / (vMax - vMin)) * pw;
  const pToY = (p: number) => padT + ph - ((p - pMin) / (pMax - pMin)) * ph;

  const buildLoopPath = (sim: CycleSimulation) =>
    sim.samples
      .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${vToX(s.lvVolume).toFixed(1)} ${pToY(s.lvPressure).toFixed(1)}`)
      .join(' ') + ' Z';

  // Exact analytical ESPVR curve: P = E_es*(V - V0) + P_EDPVR(V)
  const buildEspvrPath = () => {
    const pts: string[] = [];
    for (let v = simulation.espvr.v0; v <= 185; v += 3) {
      const p = evaluateEspvrPressure(simulation.espvr, simulation.edpvr, v);
      if (p > pMax * 1.05) {
        if (pts.length > 0) {
          const clampedY = pToY(pMax);
          pts.push(`L ${vToX(v).toFixed(1)} ${clampedY.toFixed(1)}`);
        }
        break;
      }
      pts.push(`${pts.length === 0 ? 'M' : 'L'} ${vToX(v).toFixed(1)} ${pToY(p).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  // Exact analytical exponential EDPVR curve: P = P_b + A*(exp(beta*(V - V0)) - 1)
  const buildEdpvrPath = () => {
    const pts: string[] = [];
    for (let v = 22; v <= 192; v += 4) {
      const p = Math.min(pMax * 0.9, evaluateEdpvrPressure(simulation.edpvr, v));
      pts.push(`${pts.length === 0 ? 'M' : 'L'} ${vToX(v).toFixed(1)} ${pToY(p).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const ve = simulation.valveEvents;
  const sampleAt = (u: number) => {
    const uNorm = ((u % 1) + 1) % 1;
    const idx = Math.min(simulation.samples.length - 1, Math.floor(uNorm * simulation.samples.length));
    return simulation.samples[idx];
  };

  const clampY = (y: number) => Math.max(padT + 10, Math.min(padT + ph - 6, y));
  const clampX = (x: number, anchor: 'start' | 'end') =>
    anchor === 'start' ? Math.min(padL + pw - 26, Math.max(padL + 4, x)) : Math.max(padL + 28, Math.min(padL + pw - 4, x));

  const mvcS = sampleAt(ve.mvcU);
  const avoS = sampleAt(ve.avoU);
  const avcS = sampleAt(ve.avcU);
  const mvoS = sampleAt(ve.mvoU);

  const corners: Array<{ label: string; s: typeof mvcS; x: number; y: number; anchor: 'start' | 'end' }> = [
    { label: 'MVC', s: mvcS, x: clampX(vToX(mvcS.lvVolume) + 6, 'start'), y: clampY(pToY(mvcS.lvPressure) - 6), anchor: 'start' },
    { label: 'AVO', s: avoS, x: clampX(vToX(avoS.lvVolume) + 6, 'start'), y: clampY(pToY(avoS.lvPressure) - 5), anchor: 'start' },
    { label: 'AVC', s: avcS, x: clampX(vToX(avcS.lvVolume) - 6, 'end'), y: clampY(pToY(avcS.lvPressure) - 7), anchor: 'end' },
    { label: 'MVO', s: mvoS, x: clampX(vToX(mvoS.lvVolume) - 6, 'end'), y: clampY(pToY(mvoS.lvPressure) - 6), anchor: 'end' },
  ];

  // Counter-clockwise flow direction chevrons at midpoints of Filling, IVC, Ejection, IVR
  const arrowMidpoints = [
    (ve.mvoU + 1.0) * 0.5,
    (ve.mvcU + ve.avoU) * 0.5,
    (ve.avoU + ve.avcU) * 0.5,
    (ve.avcU + ve.mvoU) * 0.5,
  ].map((uMid) => {
    const s0 = sampleAt(uMid - 0.012);
    const s1 = sampleAt(uMid + 0.012);
    const x0 = vToX(s0.lvVolume);
    const y0 = pToY(s0.lvPressure);
    const x1 = vToX(s1.lvVolume);
    const y1 = pToY(s1.lvPressure);
    const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
    return { x: (x0 + x1) * 0.5, y: (y0 + y1) * 0.5, angle };
  });

  const activeSample = phaseU !== null ? sampleAt(phaseU) : null;
  const espvrLabelV = Math.min(172, Math.max(58, simulation.metrics.esvMl + 22));
  const espvrLabelP = Math.min(pMax - 12, evaluateEspvrPressure(simulation.espvr, simulation.edpvr, espvrLabelV));

  const pTicks = pMax > 200 ? [40, 80, 120, 160, 200] : [40, 80, 120, 160];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={Math.round(size * (h / w))}
      className="pv-loop-svg"
      role="img"
      aria-label="Left Ventricular Pressure-Volume Loop with analytical ESPVR and EDPVR"
    >
      {/* Grid lines */}
      {[50, 100, 150].map((v) => (
        <g key={`v-${v}`}>
          <line x1={vToX(v)} y1={padT} x2={vToX(v)} y2={padT + ph} stroke="var(--svg-ring, #CBD5E1)" strokeDasharray="3 3" strokeWidth="0.9" />
          <text x={vToX(v)} y={padT + ph + 14} fontSize="9.5" fill="var(--text-muted, #64748B)" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
            {v}
          </text>
        </g>
      ))}
      {pTicks.map((p) => (
        <g key={`p-${p}`}>
          <line x1={padL} y1={pToY(p)} x2={padL + pw} y2={pToY(p)} stroke="var(--svg-ring, #CBD5E1)" strokeDasharray="3 3" strokeWidth="0.9" />
          <text x={padL - 6} y={pToY(p) + 3} fontSize="9.5" fill="var(--text-muted, #64748B)" textAnchor="end" fontFamily="JetBrains Mono, monospace">
            {p}
          </text>
        </g>
      ))}

      {/* Axes */}
      <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.4" />
      <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.4" />

      {/* Analytical EDPVR & ESPVR Curves */}
      {!hideHints && (
        <>
          <path d={buildEdpvrPath()} fill="none" stroke="#D97706" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.82" />
          <text x={vToX(186)} y={pToY(evaluateEdpvrPressure(simulation.edpvr, 186)) - 5} fontSize="8" fontWeight="700" fill="#D97706" textAnchor="end">
            EDPVR
          </text>

          <path d={buildEspvrPath()} fill="none" stroke="#0D9488" strokeWidth="1.4" strokeDasharray="5 3" opacity="0.8" />
          <text x={vToX(espvrLabelV)} y={Math.max(padT + 10, pToY(espvrLabelP) - 4)} fontSize="8" fontWeight="800" fill="#0D9488" textAnchor="start">
            ESPVR (Ees {simulation.espvr.ees.toFixed(1)})
          </text>
        </>
      )}

      {/* Normal Ghost PV Loop */}
      {showNormalGhost && normalBaseline && (
        <path
          d={buildLoopPath(normalBaseline)}
          fill="rgba(148, 163, 184, 0.08)"
          stroke="rgba(148, 163, 184, 0.72)"
          strokeWidth="1.6"
          strokeDasharray="5 3"
        />
      )}

      {/* Active ODE PV Loop */}
      <path
        d={buildLoopPath(simulation)}
        fill="rgba(37, 99, 235, 0.14)"
        stroke="#2563EB"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Counter-Clockwise Direction Arrowheads */}
      {arrowMidpoints.map((a, idx) => (
        <polygon
          key={`ccw-${idx}`}
          points="-4,-3.2 5,0 -4,3.2"
          fill="#1D4ED8"
          transform={`translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) rotate(${a.angle.toFixed(1)})`}
        />
      ))}

      {/* 4 Valve Corners */}
      {corners.map((c) => (
        <g key={c.label}>
          <circle cx={vToX(c.s.lvVolume)} cy={pToY(c.s.lvPressure)} r="3.4" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.1" />
          {!hideHints && (
            <text
              x={c.x}
              y={c.y}
              fontSize="8.3"
              fontWeight="800"
              fill="var(--text, #0F172A)"
              textAnchor={c.anchor}
              fontFamily="JetBrains Mono, monospace"
            >
              {c.label}
            </text>
          )}
        </g>
      ))}

      {/* Live Phase Dot */}
      {activeSample && (
        <circle
          cx={vToX(activeSample.lvVolume)}
          cy={pToY(activeSample.lvPressure)}
          r="6.2"
          fill="#DC2626"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
      )}

      {/* Top SW badge */}
      {!hideHints && (
        <text x={padL + 6} y={13} fontSize="8.5" fontWeight="700" fill="var(--text-muted, #64748B)" fontFamily="JetBrains Mono, monospace">
          Stroke Work: {(simulation.strokeWorkMmHgMl / 1000).toFixed(2)} L·mmHg
        </text>
      )}

      {/* Axis Labels */}
      <text x={padL + pw / 2} y={h - 7} fontSize="9.6" fontWeight="700" fill="var(--text, #0F172A)" textAnchor="middle">
        {hideHints
          ? 'LV Volume (mL)'
          : `LV Volume (mL) · EDV ${simulation.metrics.edvMl} / ESV ${simulation.metrics.esvMl}`}
      </text>
      <text
        x="12"
        y={padT + ph / 2}
        fontSize="9.6"
        fontWeight="700"
        fill="var(--text, #0F172A)"
        textAnchor="middle"
        transform={`rotate(-90 12 ${padT + ph / 2})`}
      >
        LV Pressure (mmHg)
      </text>
    </svg>
  );
};
