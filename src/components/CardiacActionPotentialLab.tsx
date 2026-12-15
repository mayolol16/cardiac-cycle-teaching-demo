import React from 'react';
import {
  AP_PERTURBATIONS,
  ApPerturbationId,
  simulatePacemakerAp,
  simulateVentricularAp,
} from '../cycle/step1Physiology';

interface CardiacActionPotentialLabProps {
  perturbation: ApPerturbationId;
  onSelectPerturbation?: (id: ApPerturbationId) => void;
  readOnly?: boolean;
  hideAnnotations?: boolean;
  highlightPrinciple?: number | null;
}

const PERTURBATION_ORDER: ApPerturbationId[] = [
  'normal',
  'sympathetic',
  'parasympathetic',
  'class_i',
  'class_iii',
  'ccb_verapamil',
  'digoxin',
];

export const CardiacActionPotentialLab: React.FC<CardiacActionPotentialLabProps> = ({
  perturbation,
  onSelectPerturbation,
  readOnly = false,
  hideAnnotations = false,
  highlightPrinciple = null,
}) => {
  const vent = simulateVentricularAp(perturbation);
  const pace = simulatePacemakerAp(perturbation);
  const meta = AP_PERTURBATIONS[perturbation];

  const w = 315;
  const h = 238;
  const padL = 42;
  const padR = 14;
  const padT = 34;
  const padB = 34;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const ventX = (t: number) => padL + (t / 420) * pw;
  const ventY = (mv: number) => padT + ph - ((mv + 100) / 140) * ph; // -100 to +40 mV
  const tensY = (ten: number) => padT + ph - (ten / 155) * (ph * 0.72);

  const ventPath = (pts: Array<{ tMs: number; mv: number }>) =>
    pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${ventX(p.tMs).toFixed(1)} ${ventY(p.mv).toFixed(1)}`).join(' ');
  const tensionPath = (pts: Array<{ tMs: number; tension: number }>) =>
    pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${ventX(p.tMs).toFixed(1)} ${tensY(p.tension).toFixed(1)}`).join(' ');

  const paceX = (t: number) => padL + (t / 1800) * pw;
  const paceY = (mv: number) => padT + ph - ((mv + 80) / 105) * ph; // -80 to +25 mV
  const pacePath = (pts: Array<{ tMs: number; mv: number }>) =>
    pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${paceX(p.tMs).toFixed(1)} ${paceY(p.mv).toFixed(1)}`).join(' ');

  return (
    <div className="module-stack">
      {!readOnly && onSelectPerturbation && (
        <div className="pill-tabs compact">
          {PERTURBATION_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={`pill-tab ${perturbation === id ? 'active' : ''}`}
              onClick={() => onSelectPerturbation(id)}
            >
              {AP_PERTURBATIONS[id].shortLabel}
            </button>
          ))}
        </div>
      )}

      <div className="systematic-readout-grid">
        <div className="sys-cell">
          <span>Active State</span>
          <strong>{meta.shortLabel}</strong>
        </div>
        <div className="sys-cell">
          <span>SA Pacemaker Rate</span>
          <strong>{pace.hrBpm} bpm</strong>
        </div>
        <div className="sys-cell">
          <span>Phase 4 I_f Slope</span>
          <strong>{pace.phase4SlopeMvS} mV/s</strong>
        </div>
        <div className="sys-cell">
          <span>Vent. APD₉₀ / ERP</span>
          <strong>
            {vent.apd90Ms} / {vent.erpMs} ms
          </strong>
        </div>
        <div className="sys-cell">
          <span>CICR Tension Peak</span>
          <strong>{vent.peakTensionPct}%</strong>
        </div>
        <div className="sys-cell">
          <span>AV Conduction</span>
          <strong>{pace.avDelayLabel.split(' ')[0]}</strong>
        </div>
      </div>

      <div className="foundations-charts-grid">
        {/* Left SVG: Ventricular Myocyte AP + Contraction Tension (E-C Coupling) */}
        <div className="teaching-callout neutral" style={{ padding: 12 }}>
          <svg
            viewBox={`0 0 ${w} ${h}`}
            width={w}
            height={h}
            className="pv-loop-svg"
            role="img"
            aria-label="Ventricular myocyte action potential and excitation-contraction tension"
          >
            {[-90, -40, 0, 20].map((mv) => (
              <g key={`vmv-${mv}`}>
                <line
                  x1={padL}
                  y1={ventY(mv)}
                  x2={padL + pw}
                  y2={ventY(mv)}
                  stroke="var(--svg-ring, #CBD5E1)"
                  strokeDasharray="3 3"
                  strokeWidth="0.8"
                />
                <text
                  x={padL - 5}
                  y={ventY(mv) + 3}
                  fontSize="8.5"
                  fill="var(--text-muted, #64748B)"
                  textAnchor="end"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {mv}
                </text>
              </g>
            ))}

            {/* Principle Highlight Band (behind curves) */}
            {highlightPrinciple === 0 && (
              <rect
                x={ventX(45)}
                y={padT}
                width={ventX(245) - ventX(45)}
                height={ph}
                rx={4}
                fill="rgba(217, 119, 6, 0.14)"
                stroke="rgba(217, 119, 6, 0.35)"
                strokeDasharray="3 2"
              />
            )}
            {highlightPrinciple === 1 && (
              <rect
                x={ventX(14)}
                y={padT}
                width={Math.max(18, ventX(52) - ventX(14))}
                height={ph}
                rx={4}
                fill="rgba(37, 99, 235, 0.13)"
                stroke="rgba(37, 99, 235, 0.35)"
                strokeDasharray="3 2"
              />
            )}
            {highlightPrinciple === 2 && (
              <rect
                x={ventX(65)}
                y={padT}
                width={ventX(220) - ventX(65)}
                height={ph}
                rx={4}
                fill="rgba(13, 148, 136, 0.14)"
                stroke="rgba(13, 148, 136, 0.35)"
                strokeDasharray="3 2"
              />
            )}
            {highlightPrinciple === 3 && (
              <rect
                x={ventX(220)}
                y={padT}
                width={ventX(350) - ventX(220)}
                height={ph}
                rx={4}
                fill="rgba(124, 58, 237, 0.13)"
                stroke="rgba(124, 58, 237, 0.35)"
                strokeDasharray="3 2"
              />
            )}

            <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.3" />
            <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.3" />

            {/* Ghost Normal AP */}
            {perturbation !== 'normal' && (
              <path
                d={ventPath(vent.baselinePoints)}
                fill="none"
                stroke="rgba(148, 163, 184, 0.72)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}

            {/* E-C Coupling Mechanical Tension */}
            <path d={tensionPath(vent.points)} fill="none" stroke="#D97706" strokeWidth="2.0" strokeDasharray="5 2" />
            {/* Active Ventricular AP */}
            <path d={ventPath(vent.points)} fill="none" stroke="#2563EB" strokeWidth="2.6" />

            {/* Top Layer: Shaded ERP Band & Phase Badges (always drawn above curves with halo) */}
            <rect
              x={ventX(28)}
              y={17}
              width={Math.max(46, ventX(28 + vent.erpMs) - ventX(28))}
              height={13}
              rx={3}
              fill="rgba(13, 148, 136, 0.16)"
            />
            <text
              x={ventX(28 + vent.erpMs * 0.5)}
              y={26.5}
              fontSize="7.4"
              fontWeight="700"
              fill="#0D9488"
              textAnchor="middle"
              fontFamily="JetBrains Mono, monospace"
              className="svg-halo-text"
            >
              ERP ({vent.erpMs} ms)
            </text>

            <text x={ventX(22)} y={ventY(-35)} fontSize="7.8" fontWeight="800" fill="#2563EB" textAnchor="end" className="svg-halo-text">
              0 (Na⁺)
            </text>
            <text x={ventX(56)} y={ventY(24)} fontSize="7.5" fontWeight="700" fill="#2563EB" className="svg-halo-text">
              1 (I_to)
            </text>
            <text x={ventX(148)} y={ventY(21)} fontSize="7.8" fontWeight="800" fill="#2563EB" textAnchor="middle" className="svg-halo-text">
              2 (Ca²⁺ in / K⁺ out)
            </text>
            <text x={ventX(285)} y={ventY(-32)} fontSize="7.8" fontWeight="800" fill="#2563EB" className="svg-halo-text">
              3 (K⁺)
            </text>
            <text x={ventX(365)} y={ventY(-90) - 6} fontSize="7.6" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle" className="svg-halo-text">
              4 (Rest)
            </text>
            <text x={ventX(160)} y={tensY(vent.peakTensionPct) - 6} fontSize="7.6" fontWeight="800" fill="#D97706" textAnchor="middle" className="svg-halo-text">
              CICR Tension ({vent.peakTensionPct}%)
            </text>

            <text x={padL + pw / 2} y={12} fontSize="9.6" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
              Ventricular Myocyte AP &amp; E-C Coupling
            </text>
            <text x={padL + pw / 2} y={h - 7} fontSize="9.2" fontWeight="700" fill="var(--text, #0F172A)" textAnchor="middle">
              Time (0–420 ms) · APD₉₀ {vent.apd90Ms} ms
            </text>
          </svg>
        </div>

        {/* Right SVG: SA Node Pacemaker AP */}
        <div className="teaching-callout neutral" style={{ padding: 12 }}>
          <svg
            viewBox={`0 0 ${w} ${h}`}
            width={w}
            height={h}
            className="pv-loop-svg"
            role="img"
            aria-label="SA Node Pacemaker Action Potential showing Phase 4 funny current and Phase 0 Calcium upstroke"
          >
            {[-60, -40, 0].map((mv) => (
              <g key={`pmv-${mv}`}>
                <line
                  x1={padL}
                  y1={paceY(mv)}
                  x2={padL + pw}
                  y2={paceY(mv)}
                  stroke={mv === -40 ? '#DC2626' : 'var(--svg-ring, #CBD5E1)'}
                  strokeDasharray={mv === -40 ? '4 2' : '3 3'}
                  strokeWidth={mv === -40 ? '1.1' : '0.8'}
                  opacity={mv === -40 ? 0.65 : 1}
                />
                <text
                  x={padL - 5}
                  y={paceY(mv) + 3}
                  fontSize="8.5"
                  fill={mv === -40 ? '#DC2626' : 'var(--text-muted, #64748B)'}
                  textAnchor="end"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {mv}
                </text>
              </g>
            ))}

            {highlightPrinciple === 1 && (
              <rect
                x={paceX(120)}
                y={padT}
                width={paceX(620) - paceX(120)}
                height={ph}
                rx={4}
                fill="rgba(13, 148, 136, 0.14)"
                stroke="rgba(13, 148, 136, 0.35)"
                strokeDasharray="3 2"
              />
            )}
            {highlightPrinciple === 3 && (
              <rect
                x={paceX(680)}
                y={padT}
                width={paceX(960) - paceX(680)}
                height={ph}
                rx={4}
                fill="rgba(124, 58, 237, 0.13)"
                stroke="rgba(124, 58, 237, 0.35)"
                strokeDasharray="3 2"
              />
            )}

            <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.3" />
            <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.3" />

            {perturbation !== 'normal' && (
              <path
                d={pacePath(pace.baselinePoints)}
                fill="none"
                stroke="rgba(148, 163, 184, 0.72)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}

            <path d={pacePath(pace.points)} fill="none" stroke="#0D9488" strokeWidth="2.6" />

            <text x={padL + pw - 4} y={paceY(-40) - 5} fontSize="7.6" fontWeight="700" fill="#DC2626" textAnchor="end" className="svg-halo-text">
              Threshold (−40 mV)
            </text>
            <text x={paceX(260)} y={paceY(-52) + 14} fontSize="7.8" fontWeight="800" fill="#0D9488" className="svg-halo-text">
              4 (I_f Funny Na⁺)
            </text>
            <text x={paceX(560)} y={paceY(10)} fontSize="7.8" fontWeight="800" fill="#0D9488" className="svg-halo-text">
              0 (L-Ca²⁺) · 3 (K⁺)
            </text>

            <text x={padL + pw / 2} y={12} fontSize="9.6" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
              SA Node Pacemaker AP ({pace.hrBpm} bpm)
            </text>
            <text x={padL + pw / 2} y={h - 7} fontSize="9.2" fontWeight="700" fill="var(--text, #0F172A)" textAnchor="middle">
              Time (0–1800 ms) · Slope {pace.phase4SlopeMvS} mV/s
            </text>
          </svg>
        </div>
      </div>

      {!hideAnnotations && (
        <div className="atlas-columns">
          <div className="teaching-callout neutral">
            <strong>Target Ion Channels &amp; E-C Coupling</strong>
            <p>{meta.targetChannel}</p>
            <p style={{ marginTop: 4 }}>{meta.ecCouplingNote}</p>
          </div>
          <div className="teaching-callout">
            <strong>ECG &amp; Step 1 Pearl ({meta.shortLabel})</strong>
            <p>
              <strong>EKG Change:</strong> {meta.ecgEffect}
            </p>
            <p style={{ marginTop: 4 }}>{meta.step1Pearl}</p>
          </div>
        </div>
      )}
    </div>
  );
};
