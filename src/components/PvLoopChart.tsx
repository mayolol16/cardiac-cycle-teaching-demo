import React from 'react';
import { CycleSimulation } from '../cycle/types';

interface PvLoopChartProps {
  simulation: CycleSimulation;
  normalBaseline?: CycleSimulation | null;
  showNormalGhost?: boolean;
  phaseU?: number | null;
  size?: number;
}

export const PvLoopChart: React.FC<PvLoopChartProps> = ({
  simulation,
  normalBaseline = null,
  showNormalGhost = false,
  phaseU = null,
  size = 280,
}) => {
  const w = 300;
  const h = 260;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 38;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const vMin = 20;
  const vMax = 195;
  const pMin = 0;
  const pMax = 195;

  const vToX = (v: number) => padL + ((v - vMin) / (vMax - vMin)) * pw;
  const pToY = (p: number) => padT + ph - ((p - pMin) / (pMax - pMin)) * ph;

  const buildPath = (sim: CycleSimulation) =>
    sim.samples
      .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${vToX(s.lvVolume).toFixed(1)} ${pToY(s.lvPressure).toFixed(1)}`)
      .join(' ') + ' Z';

  const ve = simulation.valveEvents;
  const sampleAt = (u: number) => {
    const idx = Math.min(simulation.samples.length - 1, Math.floor(u * simulation.samples.length));
    return simulation.samples[idx];
  };

  const corners = [
    { label: 'MVC', s: sampleAt(ve.mvcU), dx: 6, dy: 12 },
    { label: 'AVO', s: sampleAt(ve.avoU), dx: 6, dy: -4 },
    { label: 'AVC', s: sampleAt(ve.avcU), dx: -26, dy: -6 },
    { label: 'MVO', s: sampleAt(ve.mvoU), dx: -26, dy: 12 },
  ];

  const activeSample =
    phaseU !== null ? sampleAt(((phaseU % 1) + 1) % 1) : null;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={Math.round(size * (h / w))}
      className="pv-loop-svg"
      role="img"
      aria-label="Left Ventricular Pressure-Volume Loop"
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
      {[40, 80, 120, 160].map((p) => (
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

      {/* ESPVR & EDPVR reference slopes */}
      <line
        x1={vToX(24)}
        y1={pToY(12)}
        x2={vToX(simulation.metrics.esvMl + 20)}
        y2={pToY(Math.min(188, simulation.metrics.lvPeakMmHg + 24))}
        stroke="#0D9488"
        strokeWidth="1.2"
        strokeDasharray="4 3"
        opacity="0.65"
      />
      <text x={vToX(simulation.metrics.esvMl + 10)} y={pToY(Math.min(184, simulation.metrics.lvPeakMmHg + 18))} fontSize="8.5" fontWeight="700" fill="#0D9488">
        ESPVR
      </text>

      {/* Normal Ghost PV Loop */}
      {showNormalGhost && normalBaseline && (
        <path
          d={buildPath(normalBaseline)}
          fill="rgba(148, 163, 184, 0.08)"
          stroke="rgba(148, 163, 184, 0.7)"
          strokeWidth="1.6"
          strokeDasharray="5 3"
        />
      )}

      {/* Active PV Loop */}
      <path
        d={buildPath(simulation)}
        fill="rgba(37, 99, 235, 0.14)"
        stroke="#2563EB"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* 4 Valve Corners */}
      {corners.map((c) => (
        <g key={c.label}>
          <circle cx={vToX(c.s.lvVolume)} cy={pToY(c.s.lvPressure)} r="3.4" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1" />
          <text
            x={vToX(c.s.lvVolume) + c.dx}
            y={pToY(c.s.lvPressure) + c.dy}
            fontSize="8.5"
            fontWeight="800"
            fill="var(--text, #0F172A)"
            fontFamily="JetBrains Mono, monospace"
          >
            {c.label}
          </text>
        </g>
      ))}

      {/* Live Phase Dot */}
      {activeSample && (
        <g>
          <circle
            cx={vToX(activeSample.lvVolume)}
            cy={pToY(activeSample.lvPressure)}
            r="6.5"
            fill="#DC2626"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        </g>
      )}

      {/* Axis Labels */}
      <text x={padL + pw / 2} y={h - 6} fontSize="10" fontWeight="700" fill="var(--text, #0F172A)" textAnchor="middle">
        LV Volume (mL) · EDV {simulation.metrics.edvMl} / ESV {simulation.metrics.esvMl}
      </text>
      <text
        x="12"
        y={padT + ph / 2}
        fontSize="10"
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
