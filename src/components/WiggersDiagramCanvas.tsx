import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PHASE_CATALOG } from '../cycle/catalog';
import { CycleSimulation } from '../cycle/types';

export type CanvasToolMode = 'none' | 'point' | 'label';

export interface WiggersDiagramCanvasProps {
  simulation: CycleSimulation;
  normalBaseline?: CycleSimulation | null;
  showNormalGhost?: boolean;
  phaseU?: number | null;
  highlightMarkerU?: number | null;
  beatsCount?: 1 | 2;
  theme?: 'light' | 'dark';
  hideHints?: boolean;
  enableInspect?: boolean;
  interactiveTool?: CanvasToolMode;
  livePointer?: { xPct: number; yPct: number } | null;
  pinnedLabels?: Array<{ id: string; xPct: number; yPct: number; text: string }>;
  onScrubU?: (u: number) => void;
  onCanvasMark?: (xPct: number, yPct: number) => void;
}

export const WiggersDiagramCanvas: React.FC<WiggersDiagramCanvasProps> = ({
  simulation,
  normalBaseline = null,
  showNormalGhost = false,
  phaseU = null,
  highlightMarkerU = null,
  beatsCount = 2,
  theme = 'light',
  hideHints = false,
  enableInspect = false,
  interactiveTool = 'none',
  livePointer = null,
  pinnedLabels = [],
  onScrubU,
  onCanvasMark,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [containerWidth, setContainerWidth] = useState(840);
  const scrubbingRef = useRef(false);
  const inspectDragStartRef = useRef<number | null>(null);
  const [hoverRel, setHoverRel] = useState<number | null>(null);
  const [inspectRange, setInspectRange] = useState<[number, number] | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 120) setContainerWidth(el.clientWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const renderWidth = Math.max(containerWidth, beatsCount === 1 ? 580 : 760);
  const totalHeight = 420;
  const padL = 74;
  const padR = 16;
  const plotW = renderWidth - padL - padR;

  const activeSample = useMemo(() => {
    if (phaseU === null || simulation.samples.length === 0) return null;
    const uNorm = ((phaseU % 1) + 1) % 1;
    const idx = Math.min(simulation.samples.length - 1, Math.floor(uNorm * simulation.samples.length));
    return simulation.samples[idx];
  }, [phaseU, simulation.samples]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(renderWidth * dpr);
    canvas.height = Math.round(totalHeight * dpr);
    canvas.style.width = `${Math.round(renderWidth)}px`;
    canvas.style.height = `${totalHeight}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isDark = theme === 'dark';
    const colors = isDark
      ? {
          bg: '#0F172A',
          grid: 'rgba(148, 163, 184, 0.14)',
          bandBorder: '#334155',
          text: '#E2E8F0',
          muted: '#94A3B8',
          aorta: '#F87171',
          lv: '#60A5FA',
          la: '#2DD4BF',
          vol: '#A78BFA',
          ecg: '#34D399',
          phono: '#FBBF24',
          ghost: 'rgba(148, 163, 184, 0.35)',
          phaseTint: 'rgba(56, 189, 248, 0.14)',
          playhead: '#F43F5E',
          marker: '#F59E0B',
        }
      : {
          bg: '#FFFFFF',
          grid: 'rgba(148, 163, 184, 0.22)',
          bandBorder: '#CBD5E1',
          text: '#0F172A',
          muted: '#64748B',
          aorta: '#DC2626',
          lv: '#2563EB',
          la: '#0D9488',
          vol: '#7C3AED',
          ecg: '#059669',
          phono: '#D97706',
          ghost: 'rgba(100, 116, 139, 0.35)',
          phaseTint: 'rgba(2, 132, 199, 0.10)',
          playhead: '#DC2626',
          marker: '#D97706',
        };

    // Background
    ctx.fillStyle = colors.bg;
    ctx.fillRect(0, 0, renderWidth, totalHeight);

    // Panel layout
    const bands = {
      pressure: { y: 24, h: 162 },
      volume: { y: 198, h: 78 },
      ecg: { y: 288, h: 58 },
      phono: { y: 356, h: 52 },
    };

    const uToX = (beatIdx: number, u: number) =>
      padL + ((beatIdx + u) / beatsCount) * plotW;

    // Shaded active phase band (on beat 0)
    if (activeSample && !hideHints) {
      const bounds = simulation.phaseBounds[activeSample.phase];
      if (bounds) {
        const x1 = uToX(0, bounds[0]);
        const x2 = uToX(0, bounds[1]);
        ctx.fillStyle = colors.phaseTint;
        ctx.fillRect(x1, bands.pressure.y, x2 - x1, totalHeight - bands.pressure.y - 8);
      }
    }

    // Horizontal grid & band separators
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    for (const pVal of [0, 40, 80, 120, 160]) {
      const y = bands.pressure.y + bands.pressure.h - (pVal / 190) * bands.pressure.h;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();

      ctx.fillStyle = colors.muted;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${pVal}`, padL - 5, y + 3);
      ctx.textAlign = 'left';
    }

    for (const vVal of [50, 100, 150]) {
      const y = bands.volume.y + bands.volume.h - ((vVal - 20) / 170) * bands.volume.h;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillStyle = colors.muted;
      ctx.textAlign = 'right';
      ctx.fillText(`${vVal}`, padL - 5, y + 3);
      ctx.textAlign = 'left';
    }

    // Band divider lines & left vertical labels
    const drawBandLabel = (yTop: number, title: string, unit: string) => {
      ctx.strokeStyle = colors.bandBorder;
      ctx.beginPath();
      ctx.moveTo(padL, yTop);
      ctx.lineTo(padL + plotW, yTop);
      ctx.stroke();

      ctx.fillStyle = colors.text;
      ctx.font = '700 10px Inter, sans-serif';
      ctx.fillText(title, 6, yTop + 13);
      if (unit) {
        ctx.fillStyle = colors.muted;
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillText(unit, 6, yTop + 25);
      }
    };

    drawBandLabel(bands.pressure.y, 'Pressure', 'mmHg');
    drawBandLabel(bands.volume.y, 'LV Vol', 'mL');
    drawBandLabel(bands.ecg.y, 'ECG', 'Lead II');
    drawBandLabel(bands.phono.y, 'Sounds', 'S1–S4');

    // Vertical valve event dashed lines on Beat 0
    if (!hideHints) {
      const ve = simulation.valveEvents;
      const valveLines: Array<{ u: number; tag: string }> = [
        { u: ve.mvcU, tag: 'MVC' },
        { u: ve.avoU, tag: 'AVO' },
        { u: ve.avcU, tag: 'AVC' },
        { u: ve.mvoU, tag: 'MVO' },
      ];
      for (const vl of valveLines) {
        const vx = uToX(0, vl.u);
        ctx.save();
        ctx.strokeStyle = colors.grid;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(vx, bands.pressure.y);
        ctx.lineTo(vx, totalHeight - 8);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = colors.muted;
        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.fillText(vl.tag, vx - 9, 15);
      }
    }

    // Helper to plot a curve across beatsCount
    const plotSeries = (
      samples: CycleSimulation['samples'],
      yMapper: (s: CycleSimulation['samples'][0]) => number,
      stroke: string,
      lineWidth: number,
      dashed = false
    ) => {
      ctx.save();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      if (dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      let started = false;
      for (let b = 0; b < beatsCount; b++) {
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          const x = uToX(b, s.u);
          const y = yMapper(s);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    const pToY = (p: number) =>
      bands.pressure.y + bands.pressure.h - (Math.max(0, Math.min(190, p)) / 190) * bands.pressure.h;
    const vToY = (v: number) =>
      bands.volume.y + bands.volume.h - (Math.max(0, Math.min(170, v - 20)) / 170) * bands.volume.h;
    const ecgToY = (mv: number) =>
      bands.ecg.y + bands.ecg.h * 0.68 - mv * (bands.ecg.h * 0.48);
    const phonoToY = (amp: number) =>
      bands.phono.y + bands.phono.h * 0.5 - amp * (bands.phono.h * 0.44);

    // Optional Normal Ghost Curves (LV Pressure + Aortic Pressure + LV Volume)
    if (showNormalGhost && normalBaseline) {
      plotSeries(normalBaseline.samples, (s) => pToY(s.lvPressure), colors.ghost, 1.5, true);
      plotSeries(normalBaseline.samples, (s) => pToY(s.aorticPressure), colors.ghost, 1.5, true);
      plotSeries(normalBaseline.samples, (s) => vToY(s.lvVolume), colors.ghost, 1.5, true);
    }

    // Main Curves
    plotSeries(simulation.samples, (s) => pToY(s.laPressure), colors.la, 2.0);
    plotSeries(simulation.samples, (s) => pToY(s.aorticPressure), colors.aorta, 2.4);
    plotSeries(simulation.samples, (s) => pToY(s.lvPressure), colors.lv, 2.6);
    plotSeries(simulation.samples, (s) => vToY(s.lvVolume), colors.vol, 2.5);
    plotSeries(simulation.samples, (s) => ecgToY(s.ecgMv), colors.ecg, 2.0);
    plotSeries(simulation.samples, (s) => phonoToY(s.phonoAmp), colors.phono, 1.5);

    // Top-right Pressure Legend
    const legend = [
      { label: 'LV Pressure', color: colors.lv },
      { label: 'Aortic Pressure', color: colors.aorta },
      { label: 'LA / JVP', color: colors.la },
    ];
    ctx.font = '700 10px Inter, sans-serif';
    const totalLegendW = legend.reduce((acc, it) => acc + 26 + ctx.measureText(it.label).width, 0);
    let lx = Math.max(padL + 140, padL + plotW - totalLegendW);
    for (const item of legend) {
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, 7, 10, 4);
      ctx.fillStyle = colors.text;
      ctx.fillText(item.label, lx + 14, 13);
      lx += 26 + ctx.measureText(item.label).width;
    }

    // JVP a, c, v markers, valve tags, and S1-S4 labels rendered ON TOP of curves with crisp halo
    if (!hideHints) {
      const ve = simulation.valveEvents;
      const drawHaloText = (txt: string, tx: number, ty: number) => {
        ctx.save();
        ctx.strokeStyle = colors.bg;
        ctx.lineWidth = 3.2;
        ctx.lineJoin = 'round';
        ctx.strokeText(txt, tx, ty);
        ctx.fillText(txt, tx, ty);
        ctx.restore();
      };

      const jvpMarks = [
        { u: Math.max(0.03, ve.mvcU - 0.025), txt: 'a' },
        { u: (ve.mvcU + ve.avoU) * 0.5, txt: 'c' },
        { u: ve.avcU + 0.06, txt: 'v' },
      ];
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = colors.la;
      for (const jm of jvpMarks) {
        const idx = Math.min(simulation.samples.length - 1, Math.floor(jm.u * simulation.samples.length));
        const s = simulation.samples[idx];
        drawHaloText(jm.txt, uToX(0, jm.u) - 3, Math.max(bands.pressure.y + 12, pToY(s.laPressure) - 6));
      }

      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = colors.phono;
      drawHaloText('S1', uToX(0, ve.mvcU + 0.01) - 6, bands.phono.y + 12);
      drawHaloText('S2', uToX(0, ve.avcU + 0.01) - 6, bands.phono.y + 12);
      if (simulation.metrics.hasS3) drawHaloText('S3', uToX(0, ve.mvoU + 0.085) - 6, bands.phono.y + 12);
      if (simulation.metrics.hasS4) drawHaloText('S4', uToX(0, Math.max(0.035, ve.mvcU - 0.025)) - 6, bands.phono.y + 12);
    }

    // Highlight Marker (for Stage 2 Drill)
    if (highlightMarkerU !== null) {
      const mx = uToX(0, ((highlightMarkerU % 1) + 1) % 1);
      ctx.save();
      ctx.strokeStyle = colors.marker;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(mx, bands.pressure.y);
      ctx.lineTo(mx, totalHeight - 8);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = colors.marker;
      ctx.fillRect(mx - 22, bands.pressure.y + 2, 44, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.fillText('QUIZ', mx - 13, bands.pressure.y + 13);
    }

    // Highlighted Inspection Region & Cursor Crosshair (Stage 2 Mechanics Drill)
    if (enableInspect && inspectRange) {
      const r0 = Math.min(inspectRange[0], inspectRange[1]);
      const r1 = Math.max(inspectRange[0], inspectRange[1]);
      const x1 = padL + r0 * plotW;
      const x2 = padL + r1 * plotW;
      if (x2 - x1 >= 3) {
        ctx.save();
        ctx.fillStyle = isDark ? 'rgba(56, 189, 248, 0.18)' : 'rgba(2, 132, 199, 0.14)';
        ctx.fillRect(x1, bands.pressure.y, x2 - x1, totalHeight - bands.pressure.y - 8);
        ctx.strokeStyle = isDark ? '#38BDF8' : '#0284C7';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x1, bands.pressure.y, x2 - x1, totalHeight - bands.pressure.y - 8);
        ctx.restore();
      }
    }

    if (enableInspect && hoverRel !== null) {
      const hx = padL + hoverRel * plotW;
      ctx.save();
      ctx.strokeStyle = isDark ? '#38BDF8' : '#0284C7';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, bands.pressure.y);
      ctx.lineTo(hx, totalHeight - 8);
      ctx.stroke();
      ctx.restore();
    }

    // Playhead
    if (phaseU !== null) {
      const uNorm = ((phaseU % 1) + 1) % 1;
      const px = uToX(0, uNorm);
      ctx.strokeStyle = colors.playhead;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, bands.pressure.y);
      ctx.lineTo(px, totalHeight - 6);
      ctx.stroke();

      ctx.fillStyle = colors.playhead;
      ctx.beginPath();
      ctx.arc(px, bands.pressure.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [
    simulation,
    normalBaseline,
    showNormalGhost,
    phaseU,
    highlightMarkerU,
    beatsCount,
    theme,
    hideHints,
    enableInspect,
    hoverRel,
    inspectRange,
    renderWidth,
    plotW,
    activeSample,
  ]);

  const relFromClientX = (clientX: number): number | null => {
    if (!canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    return Math.max(0, Math.min(1, (x - padL) / plotW));
  };

  const updateScrubFromEvent = (clientX: number) => {
    if (!onScrubU) return;
    const rel = relFromClientX(clientX);
    if (rel === null) return;
    const u = (rel * beatsCount) % 1;
    onScrubU(Number(u.toFixed(3)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    if ((interactiveTool === 'point' || interactiveTool === 'label') && onCanvasMark) {
      const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      onCanvasMark(Number(xPct.toFixed(2)), Number(yPct.toFixed(2)));
      return;
    }

    if (enableInspect) {
      const rel = relFromClientX(e.clientX);
      if (rel !== null) {
        inspectDragStartRef.current = rel;
        setHoverRel(rel);
        setInspectRange([rel, rel]);
        canvas.setPointerCapture(e.pointerId);
      }
      return;
    }

    if (onScrubU) {
      scrubbingRef.current = true;
      canvas.setPointerCapture(e.pointerId);
      updateScrubFromEvent(e.clientX);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (enableInspect) {
      const rel = relFromClientX(e.clientX);
      if (rel !== null) {
        setHoverRel(rel);
        if (inspectDragStartRef.current !== null) {
          setInspectRange([inspectDragStartRef.current, rel]);
        }
      }
      return;
    }
    if (scrubbingRef.current) updateScrubFromEvent(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (inspectDragStartRef.current !== null) {
      const start = inspectDragStartRef.current;
      const rel = relFromClientX(e.clientX) ?? start;
      inspectDragStartRef.current = null;
      if (Math.abs(rel - start) < 0.008) {
        setInspectRange(null);
        setHoverRel(rel);
      } else {
        setInspectRange([Math.min(start, rel), Math.max(start, rel)]);
      }
      try {
        canvasRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }
    if (scrubbingRef.current) {
      scrubbingRef.current = false;
      canvasRef.current?.releasePointerCapture(e.pointerId);
    }
  };

  const inspectStats = useMemo(() => {
    if (!enableInspect || simulation.samples.length === 0) return null;
    const samples = simulation.samples;
    if (inspectRange) {
      const r0 = Math.min(inspectRange[0], inspectRange[1]);
      const r1 = Math.max(inspectRange[0], inspectRange[1]);
      if (r1 - r0 >= 0.008) {
        const subset: typeof samples = [];
        for (const s of samples) {
          for (let b = 0; b < beatsCount; b++) {
            const rel = (b + s.u) / beatsCount;
            if (rel >= r0 && rel <= r1) subset.push(s);
          }
        }
        const list = subset.length > 0 ? subset : [samples[Math.min(samples.length - 1, Math.floor(((r0 * beatsCount) % 1) * samples.length))]];
        const vols = list.map((s) => s.lvVolume);
        const lvs = list.map((s) => s.lvPressure);
        const aos = list.map((s) => s.aorticPressure);
        const las = list.map((s) => s.laPressure);
        const minV = Math.round(Math.min(...vols));
        const maxV = Math.round(Math.max(...vols));
        return {
          mode: 'range' as const,
          minV,
          maxV,
          deltaV: maxV - minV,
          minLv: Math.round(Math.min(...lvs)),
          maxLv: Math.round(Math.max(...lvs)),
          minAo: Math.round(Math.min(...aos)),
          maxAo: Math.round(Math.max(...aos)),
          minLa: Math.round(Math.min(...las)),
          maxLa: Math.round(Math.max(...las)),
        };
      }
    }
    if (hoverRel !== null) {
      const u = (hoverRel * beatsCount) % 1;
      const idx = Math.min(samples.length - 1, Math.floor(u * samples.length));
      const s = samples[idx];
      return {
        mode: 'cursor' as const,
        lv: Math.round(s.lvPressure),
        ao: Math.round(s.aorticPressure),
        la: Math.round(s.laPressure),
        vol: Math.round(s.lvVolume),
      };
    }
    return null;
  }, [enableInspect, simulation.samples, inspectRange, hoverRel, beatsCount]);

  return (
    <div ref={containerRef} className="ecg-canvas-wrapper">
      <div className="mobile-pan-hint">
        ← Swipe horizontally to pan full Wiggers diagram · {onScrubU ? 'Tap/scrub cycle' : 'Inspect curves'} →
      </div>
      {activeSample && !hideHints && (
        <div className="wiggers-status-strip">
          <span className="badge badge-blue">{PHASE_CATALOG[activeSample.phase].shortLabel}</span>
          <span className="mono-id">
            LV: <strong>{activeSample.lvPressure}</strong> · Ao: <strong>{activeSample.aorticPressure}</strong> · LA:{' '}
            <strong>{activeSample.laPressure}</strong> mmHg · Vol: <strong>{activeSample.lvVolume}</strong> mL
          </span>
        </div>
      )}
      <div className="ecg-scroll-viewport">
        <div className="ecg-canvas-stage" style={{ width: `${Math.round(renderWidth)}px` }}>
          <canvas
            ref={canvasRef}
            role={interactiveTool !== 'none' ? 'button' : 'img'}
            tabIndex={interactiveTool !== 'none' ? 0 : undefined}
            aria-label={
              interactiveTool === 'point'
                ? 'Wiggers Diagram — Click to place live laser pointer'
                : interactiveTool === 'label'
                  ? 'Wiggers Diagram — Click to pin label'
                  : 'Synchronized Wiggers Cardiac Cycle Diagram'
            }
            onKeyDown={(e) => {
              if (interactiveTool !== 'none' && onCanvasMark && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onCanvasMark(50, 40);
              }
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              if (enableInspect && inspectDragStartRef.current === null && !inspectRange) {
                setHoverRel(null);
              }
            }}
            className={`ecg-canvas ${
              interactiveTool !== 'none'
                ? 'tool-marking touch-lock'
                : enableInspect || onScrubU
                  ? 'scrub-cursor touch-lock'
                  : ''
            }`}
          />

          {pinnedLabels.map((pin, idx) => (
            <div
              key={pin.id}
              className="pinned-anno-pin"
              style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%` }}
              aria-hidden="true"
            >
              <span className="pin-dot">{idx + 1}</span>
              <span className="pin-tag">{pin.text}</span>
            </div>
          ))}

          {livePointer && (
            <div
              className="live-pointer-dot"
              style={{ left: `${livePointer.xPct}%`, top: `${livePointer.yPct}%` }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {enableInspect && (
        <div className="inspect-readout-bar">
          {!inspectStats && (
            <span className="muted-text">
              Hover, tap, or drag across any Wiggers region to highlight it and inspect exact pressure &amp; volume numbers.
            </span>
          )}
          {inspectStats?.mode === 'cursor' && (
            <span className="mono-id">
              Cursor → <strong>LV: {inspectStats.lv} mmHg</strong> · <strong>Ao: {inspectStats.ao} mmHg</strong> ·{' '}
              <strong>LA: {inspectStats.la} mmHg</strong> · <strong>LV Vol: {inspectStats.vol} mL</strong>
            </span>
          )}
          {inspectStats?.mode === 'range' && (
            <>
              <span className="mono-id">
                Highlighted Region → <strong>LV Vol: {inspectStats.minV}–{inspectStats.maxV} mL</strong> (Δ{' '}
                <strong>{inspectStats.deltaV} mL</strong>) · <strong>LV: {inspectStats.minLv}–{inspectStats.maxLv}</strong> ·{' '}
                <strong>Ao: {inspectStats.minAo}–{inspectStats.maxAo} mmHg</strong>
              </span>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => {
                  setInspectRange(null);
                  setHoverRel(null);
                }}
              >
                Clear
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
