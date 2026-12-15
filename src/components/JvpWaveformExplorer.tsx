import React, { useState } from 'react';
import { JVP_PATTERNS, JVP_WAVE_DEFS, JvpPatternId, JvpWaveKey } from '../cycle/foundationsData';

interface JvpWaveformExplorerProps {
  pattern?: JvpPatternId;
  onSelectPattern?: (p: JvpPatternId) => void;
  readOnly?: boolean;
  hidePathologyNotes?: boolean;
}

const PATTERN_ORDER: JvpPatternId[] = ['normal', 'afib', 'cannon_a', 'tr_cv', 'constrictive_y'];

export const JvpWaveformExplorer: React.FC<JvpWaveformExplorerProps> = ({
  pattern: controlledPattern,
  onSelectPattern,
  readOnly = false,
  hidePathologyNotes = false,
}) => {
  const [internalPattern, setInternalPattern] = useState<JvpPatternId>('normal');
  const [activeWave, setActiveWave] = useState<JvpWaveKey>('a');

  const patternId = controlledPattern ?? internalPattern;
  const setPatternId = onSelectPattern ?? setInternalPattern;
  const meta = JVP_PATTERNS[patternId];
  const waveMeta = JVP_WAVE_DEFS.find((w) => w.key === activeWave) ?? JVP_WAVE_DEFS[0];

  const w = 380;
  const h = 212;
  const padL = 42;
  const padR = 14;
  const padT = 22;
  const jvpH = 104;
  const ecgTop = 142;
  const ecgH = 44;
  const pw = w - padL - padR;

  const xOf = (u: number) => padL + u * pw;
  const yJvp = (mmHg: number) => padT + jvpH - (Math.max(0, Math.min(18, mmHg)) / 18) * jvpH;
  const yEcg = (mv: number) => ecgTop + ecgH * 0.72 - mv * (ecgH * 0.62);

  const jvpPath = meta.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.u).toFixed(1)} ${yJvp(p.mmHg).toFixed(1)}`)
    .join(' ');
  const ecgPath = meta.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.u).toFixed(1)} ${yEcg(p.ecgMv).toFixed(1)}`)
    .join(' ');

  // Nearest point on JVP curve to selected wave uCenter
  const nearestPoint = meta.points.reduce((best, p) =>
    Math.abs(p.u - waveMeta.uCenter) < Math.abs(best.u - waveMeta.uCenter) ? p : best
  );

  return (
    <div className="jvp-explorer-card module-stack">
      {!readOnly && (
        <div className="pill-tabs compact">
          {PATTERN_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={`pill-tab ${patternId === id ? 'active' : ''}`}
              onClick={() => setPatternId(id)}
            >
              {JVP_PATTERNS[id].shortLabel}
            </button>
          ))}
        </div>
      )}

      <div className="foundations-charts-grid">
        <div className="teaching-callout neutral" style={{ padding: 12 }}>
          <svg
            viewBox={`0 0 ${w} ${h}`}
            width={w}
            height={h}
            className="pv-loop-svg"
            role="img"
            aria-label={`Jugular Venous Pressure tracing showing ${meta.title}`}
          >
            <text x={w / 2} y={13} fontSize="9.2" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
              {meta.title}
            </text>

            {/* JVP mmHg grid lines */}
            {[0, 5, 10, 15].map((p) => (
              <g key={`jvp-${p}`}>
                <line x1={padL} y1={yJvp(p)} x2={padL + pw} y2={yJvp(p)} stroke="var(--svg-ring, #CBD5E1)" strokeDasharray="3 3" strokeWidth="0.9" />
                <text x={padL - 5} y={yJvp(p) + 3} fontSize="8" fill="var(--text-muted, #64748B)" textAnchor="end" fontFamily="JetBrains Mono, monospace">
                  {p}
                </text>
              </g>
            ))}
            <text x={6} y={padT + 14} fontSize="8" fontWeight="700" fill="#0D9488">
              JVP
            </text>
            <text x={6} y={padT + 25} fontSize="7" fontWeight="600" fill="var(--text-muted, #64748B)">
              mmHg
            </text>

            {/* Active Wave vertical guide */}
            {patternId === 'normal' && (
              <line
                x1={xOf(waveMeta.uCenter)}
                y1={padT}
                x2={xOf(waveMeta.uCenter)}
                y2={ecgTop + ecgH}
                stroke="rgba(220, 38, 38, 0.35)"
                strokeDasharray="3 2"
                strokeWidth="1.4"
              />
            )}

            {/* JVP Curve */}
            <path d={jvpPath} fill="none" stroke="#0D9488" strokeWidth="2.6" strokeLinejoin="round" />

            {patternId === 'normal' && (
              <circle
                cx={xOf(nearestPoint.u)}
                cy={yJvp(nearestPoint.mmHg)}
                r="4.5"
                fill="#DC2626"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            )}

            {/* Synchronized Lead II ECG Strip */}
            <line x1={padL} y1={ecgTop} x2={padL + pw} y2={ecgTop} stroke="var(--svg-ring, #CBD5E1)" strokeWidth="1" />
            <path d={ecgPath} fill="none" stroke="#059669" strokeWidth="1.9" strokeLinejoin="round" />

            {/* Top Layer Labels (drawn above JVP & ECG waveforms with halo) */}
            {patternId === 'normal' &&
              JVP_WAVE_DEFS.map((wd) => {
                const pt = meta.points.reduce((best, p) =>
                  Math.abs(p.u - wd.uCenter) < Math.abs(best.u - wd.uCenter) ? p : best
                );
                const isSelected = activeWave === wd.key;
                const isDescent = wd.key === 'x' || wd.key === 'y';
                const labelY = isDescent
                  ? Math.min(ecgTop - 5, yJvp(pt.mmHg) + 12)
                  : Math.max(padT + 10, yJvp(pt.mmHg) - 7);
                return (
                  <text
                    key={wd.key}
                    x={xOf(pt.u)}
                    y={labelY}
                    fontSize={isSelected ? '10' : '8.8'}
                    fontWeight="800"
                    fill={isSelected ? '#DC2626' : '#0D9488'}
                    textAnchor="middle"
                    className="svg-halo-text"
                  >
                    {wd.key}
                  </text>
                );
              })}

            {patternId === 'cannon_a' && (
              <text x={xOf(0.22)} y={Math.max(padT + 10, yJvp(15.2) - 4)} fontSize="8.2" fontWeight="800" fill="#DC2626" textAnchor="middle" className="svg-halo-text">
                Cannon a!
              </text>
            )}
            {patternId === 'tr_cv' && (
              <text x={xOf(0.34)} y={Math.max(padT + 10, yJvp(14.8) - 4)} fontSize="8.2" fontWeight="800" fill="#DC2626" textAnchor="middle" className="svg-halo-text">
                Giant c-v Wave
              </text>
            )}
            {patternId === 'constrictive_y' && (
              <text x={xOf(0.60)} y={Math.min(ecgTop - 5, yJvp(3.2) + 12)} fontSize="8.2" fontWeight="800" fill="#DC2626" textAnchor="middle" className="svg-halo-text">
                Steep y Descent
              </text>
            )}

            <text x={6} y={ecgTop + 20} fontSize="8" fontWeight="700" fill="#059669" className="svg-halo-text">
              ECG
            </text>
            <text x={xOf(0.03)} y={h - 6} fontSize="7.4" fontWeight="700" fill="#059669" textAnchor="middle">
              P
            </text>
            <text x={xOf(0.132)} y={h - 6} fontSize="7.4" fontWeight="700" fill="#059669" textAnchor="middle">
              QRS
            </text>
            <text x={xOf(0.37)} y={h - 6} fontSize="7.4" fontWeight="700" fill="#059669" textAnchor="middle">
              T
            </text>
            <text x={w - 14} y={h - 6} fontSize="7.4" fontWeight="600" fill="var(--text-muted, #64748B)" textAnchor="end">
              Internal Jugular Vein = Right Atrial Pressure Window
            </text>
          </svg>
        </div>

        {/* RIGHT: WAVE BREAKDOWN */}
        <div className="module-stack">
          <div className="pill-tabs compact">
            {JVP_WAVE_DEFS.map((wd) => (
              <button
                key={wd.key}
                type="button"
                className={`pill-tab ${activeWave === wd.key ? 'active' : ''}`}
                onClick={() => setActiveWave(wd.key)}
              >
                {wd.label}
              </button>
            ))}
          </div>

          <div className="pogil-card">
            <div className="qc-header">
              <strong>{waveMeta.label}</strong>
              <span className="badge badge-teal">{waveMeta.ecgCorrelation}</span>
            </div>
            <div className="tele-pill-row">
              <span className="step-chip">RA: {waveMeta.raState}</span>
              <span className="step-chip">Tricuspid Valve: {waveMeta.tricuspidState}</span>
            </div>
            <p style={{ fontSize: '0.86rem' }}>{waveMeta.plainExplanation}</p>
            {!hidePathologyNotes && (
              <p className="muted-text" style={{ fontSize: '0.82rem' }}>
                <strong>Clinical Link:</strong> {waveMeta.classicPathology}
              </p>
            )}
          </div>

          {!hidePathologyNotes && (
            <div className="teaching-callout neutral">
              <strong>{meta.title}</strong>
              <p>{meta.headlineRule}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
