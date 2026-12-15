import React, { useMemo, useRef, useState } from 'react';
import { evaluateEdpvrPressure, evaluateEspvrPressure } from '../cycle/physiology';
import { CycleSimulation } from '../cycle/types';

interface PvLoopChartProps {
  simulation: CycleSimulation;
  normalBaseline?: CycleSimulation | null;
  showNormalGhost?: boolean;
  hideHints?: boolean;
  enableInspect?: boolean;
  showCapOverlay?: boolean;
  phaseU?: number | null;
  size?: number;
}

export const PvLoopChart: React.FC<PvLoopChartProps> = ({
  simulation,
  normalBaseline = null,
  showNormalGhost = false,
  hideHints = false,
  enableInspect = false,
  showCapOverlay = false,
  phaseU = null,
  size = 280,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragStartRef = useRef<{ v: number; p: number } | null>(null);
  const [hoverSample, setHoverSample] = useState<{ vol: number; press: number } | null>(null);
  const [boxVP, setBoxVP] = useState<{ v1: number; v2: number; p1: number; p2: number } | null>(null);
  const hasCapBar = showCapOverlay && !hideHints;
  const w = 310;
  const h = hasCapBar ? 286 : 266;
  const padL = 46;
  const padR = 16;
  const padT = hasCapBar ? 40 : 20;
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

  const coordsFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const sx = ((clientX - rect.left) / rect.width) * w;
    const sy = ((clientY - rect.top) / rect.height) * h;
    const v = vMin + Math.max(0, Math.min(1, (sx - padL) / pw)) * (vMax - vMin);
    const p = pMin + Math.max(0, Math.min(1, (padT + ph - sy) / ph)) * (pMax - pMin);
    return { v, p };
  };

  const snapLoopPoint = (v: number, p: number) => {
    let best = simulation.samples[0];
    let bestDist = Infinity;
    const vSpan = vMax - vMin;
    const pSpan = pMax - pMin;
    for (const s of simulation.samples) {
      const dv = (s.lvVolume - v) / vSpan;
      const dp = (s.lvPressure - p) / pSpan;
      const d = dv * dv + dp * dp;
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!enableInspect) return;
    const pt = coordsFromPointer(e.clientX, e.clientY);
    if (!pt) return;
    dragStartRef.current = pt;
    setBoxVP({ v1: pt.v, v2: pt.v, p1: pt.p, p2: pt.p });
    const nearest = snapLoopPoint(pt.v, pt.p);
    setHoverSample({ vol: nearest.lvVolume, press: nearest.lvPressure });
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!enableInspect) return;
    const pt = coordsFromPointer(e.clientX, e.clientY);
    if (!pt) return;
    const nearest = snapLoopPoint(pt.v, pt.p);
    setHoverSample({ vol: nearest.lvVolume, press: nearest.lvPressure });
    if (dragStartRef.current) {
      setBoxVP({ v1: dragStartRef.current.v, v2: pt.v, p1: dragStartRef.current.p, p2: pt.p });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragStartRef.current) return;
    const start = dragStartRef.current;
    const pt = coordsFromPointer(e.clientX, e.clientY) ?? start;
    dragStartRef.current = null;
    if (Math.abs(pt.v - start.v) < 3 && Math.abs(pt.p - start.p) < 4) {
      setBoxVP(null);
    } else {
      setBoxVP({
        v1: Math.min(start.v, pt.v),
        v2: Math.max(start.v, pt.v),
        p1: Math.min(start.p, pt.p),
        p2: Math.max(start.p, pt.p),
      });
    }
    try {
      svgRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const inspectBoxStats = useMemo(() => {
    if (!enableInspect || !boxVP) return null;
    const loV = Math.min(boxVP.v1, boxVP.v2);
    const hiV = Math.max(boxVP.v1, boxVP.v2);
    const loP = Math.min(boxVP.p1, boxVP.p2);
    const hiP = Math.max(boxVP.p1, boxVP.p2);
    if (hiV - loV < 3 && hiP - loP < 4) return null;
    const inside = simulation.samples.filter(
      (s) => s.lvVolume >= loV && s.lvVolume <= hiV && s.lvPressure >= loP && s.lvPressure <= hiP
    );
    if (inside.length > 0) {
      const vols = inside.map((s) => s.lvVolume);
      const ps = inside.map((s) => s.lvPressure);
      const minV = Math.round(Math.min(...vols));
      const maxV = Math.round(Math.max(...vols));
      return {
        hasLoopPoints: true,
        minV,
        maxV,
        spanV: maxV - minV,
        minP: Math.round(Math.min(...ps)),
        maxP: Math.round(Math.max(...ps)),
      };
    }
    return {
      hasLoopPoints: false,
      minV: Math.round(loV),
      maxV: Math.round(hiV),
      spanV: Math.round(hiV - loV),
      minP: Math.round(loP),
      maxP: Math.round(hiP),
    };
  }, [enableInspect, boxVP, simulation.samples]);

  const svgNode = (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={Math.round(size * (h / w))}
      className={`pv-loop-svg ${enableInspect ? 'scrub-cursor touch-lock' : ''}`}
      role="img"
      aria-label="Left Ventricular Pressure-Volume Loop with analytical ESPVR and EDPVR"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => {
        if (enableInspect && !dragStartRef.current && !boxVP) setHoverSample(null);
      }}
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

      {/* Analytical EDPVR & ESPVR Curves (paths first, labels rendered on top layer below) */}
      {!hideHints && (
        <>
          <path d={buildEdpvrPath()} fill="none" stroke="#D97706" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.82" />
          <path d={buildEspvrPath()} fill="none" stroke="#0D9488" strokeWidth="1.4" strokeDasharray="5 3" opacity="0.8" />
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

      {/* 4 Valve Corner Dots */}
      {corners.map((c) => (
        <circle
          key={`dot-${c.label}`}
          cx={vToX(c.s.lvVolume)}
          cy={pToY(c.s.lvPressure)}
          r="3.4"
          fill="#0F172A"
          stroke="#FFFFFF"
          strokeWidth="1.1"
        />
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

      {/* Top Layer: Floating Curve & Corner Text Labels (never occluded by lines/loops) */}
      {!hideHints && (
        <>
          <text
            x={Math.min(padL + pw - 4, vToX(186))}
            y={clampY(pToY(evaluateEdpvrPressure(simulation.edpvr, 186)) - 6)}
            fontSize="8"
            fontWeight="700"
            fill="#D97706"
            textAnchor="end"
            className="svg-halo-text"
          >
            EDPVR
          </text>
          <text
            x={clampX(vToX(espvrLabelV), 'start')}
            y={clampY(pToY(espvrLabelP) - 5)}
            fontSize="8"
            fontWeight="800"
            fill="#0D9488"
            textAnchor="start"
            className="svg-halo-text"
          >
            ESPVR (Ees {simulation.espvr.ees.toFixed(1)})
          </text>
          {corners.map((c) => (
            <text
              key={`lbl-${c.label}`}
              x={c.x}
              y={c.y}
              fontSize="8.3"
              fontWeight="800"
              fill="var(--text, #0F172A)"
              textAnchor={c.anchor}
              fontFamily="JetBrains Mono, monospace"
              className="svg-halo-text"
            >
              {c.label}
            </text>
          ))}
        </>
      )}

      {/* C-A-P Directional Visual Frame Header Band (strictly above plot area) */}
      {hasCapBar && (
        <g aria-label="C-A-P shift overlay">
          <rect x={padL} y={19} width="76" height="16" rx="4" fill="rgba(13, 148, 136, 0.14)" stroke="#0D9488" strokeWidth="1" />
          <text x={padL + 38} y={30} fontSize="7.4" fontWeight="800" fill="#0D9488" textAnchor="middle">
            ← C (Inotropy)
          </text>

          <rect x={padL + 81} y={19} width="94" height="16" rx="4" fill="rgba(220, 38, 38, 0.12)" stroke="#DC2626" strokeWidth="1" />
          <text x={padL + 128} y={30} fontSize="7.4" fontWeight="800" fill="#DC2626" textAnchor="middle">
            ↑ A (Afterload ↑/Thin)
          </text>

          <rect x={padL + 180} y={19} width="68" height="16" rx="4" fill="rgba(37, 99, 235, 0.14)" stroke="#2563EB" strokeWidth="1" />
          <text x={padL + 214} y={30} fontSize="7.4" fontWeight="800" fill="#2563EB" textAnchor="middle">
            P (Preload) →
          </text>
        </g>
      )}

      {/* Drag Highlight Box & Hover Dot (Stage 2 Inspect) */}
      {enableInspect && inspectBoxStats && boxVP && (
        <rect
          x={vToX(Math.min(boxVP.v1, boxVP.v2))}
          y={pToY(Math.max(boxVP.p1, boxVP.p2))}
          width={Math.max(2, Math.abs(vToX(boxVP.v2) - vToX(boxVP.v1)))}
          height={Math.max(2, Math.abs(pToY(boxVP.p1) - pToY(boxVP.p2)))}
          fill="rgba(2, 132, 199, 0.16)"
          stroke="#0284C7"
          strokeWidth="1.5"
          strokeDasharray="4 2"
        />
      )}
      {enableInspect && hoverSample && !dragStartRef.current && (
        <circle
          cx={vToX(hoverSample.vol)}
          cy={pToY(hoverSample.press)}
          r="5"
          fill="#0D9488"
          stroke="#FFFFFF"
          strokeWidth="1.8"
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

  if (!enableInspect) return svgNode;

  return (
    <div className="module-stack" style={{ gap: 8 }}>
      {svgNode}
      <div className="inspect-readout-bar">
        {!inspectBoxStats && !hoverSample && (
          <span className="muted-text">Hover loop or drag a box to highlight &amp; read exact (Vol, Press)</span>
        )}
        {!inspectBoxStats && hoverSample && (
          <span className="mono-id">
            Point → <strong>Vol: {Math.round(hoverSample.vol)} mL</strong> ·{' '}
            <strong>Press: {Math.round(hoverSample.press)} mmHg</strong>
          </span>
        )}
        {inspectBoxStats && (
          <>
            <span className="mono-id">
              {inspectBoxStats.hasLoopPoints ? 'Highlighted Loop' : 'Box Range'} →{' '}
              <strong>
                Vol: {inspectBoxStats.minV}–{inspectBoxStats.maxV} mL
              </strong>{' '}
              (Span <strong>{inspectBoxStats.spanV} mL</strong>) ·{' '}
              <strong>
                Press: {inspectBoxStats.minP}–{inspectBoxStats.maxP} mmHg
              </strong>
            </span>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => {
                setBoxVP(null);
                setHoverSample(null);
              }}
            >
              Clear
            </button>
          </>
        )}
      </div>
    </div>
  );
};
