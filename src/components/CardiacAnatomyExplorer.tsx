import React, { useEffect, useState } from 'react';
import { BLOOD_DROP_PATHWAY } from '../cycle/foundationsData';

interface CardiacAnatomyExplorerProps {
  showThicknessComparison?: boolean;
  pogilDiscovery?: boolean;
}

export const CardiacAnatomyExplorer: React.FC<CardiacAnatomyExplorerProps> = ({
  showThicknessComparison = true,
  pogilDiscovery = false,
}) => {
  const [stopIdx, setStopIdx] = useState(0);
  const [autoWalk, setAutoWalk] = useState(false);

  useEffect(() => {
    if (!autoWalk) return;
    const id = window.setInterval(() => {
      setStopIdx((i) => (i + 1) % BLOOD_DROP_PATHWAY.length);
    }, 1500);
    return () => window.clearInterval(id);
  }, [autoWalk]);

  const stop = BLOOD_DROP_PATHWAY[stopIdx];
  const isOxy = stop.oxygenation === 'oxygenated';

  return (
    <div className="module-stack">
      <div className="module-top-row" style={{ alignItems: 'center' }}>
        <div className="pill-tabs compact" role="tablist" aria-label="Trace one drop of blood pathway stops">
          {BLOOD_DROP_PATHWAY.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={idx === stopIdx}
              className={`pill-tab ${idx === stopIdx ? 'active' : ''}`}
              onClick={() => {
                setAutoWalk(false);
                setStopIdx(idx);
              }}
            >
              {item.order}. {item.shortLabel}
            </button>
          ))}
        </div>

        <div className="toolbar-actions">
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => {
              setAutoWalk(false);
              setStopIdx((i) => (i - 1 + BLOOD_DROP_PATHWAY.length) % BLOOD_DROP_PATHWAY.length);
            }}
          >
            ← Prev Stop
          </button>
          <button
            type="button"
            className={`btn btn-sm ${autoWalk ? 'btn-primary' : 'btn-teal'}`}
            onClick={() => setAutoWalk((v) => !v)}
          >
            {autoWalk ? '⏸ Pause Walk' : '▶ Trace Blood Drop'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => {
              setAutoWalk(false);
              setStopIdx((i) => (i + 1) % BLOOD_DROP_PATHWAY.length);
            }}
          >
            Next Stop →
          </button>
        </div>
      </div>

      <div className="anatomy-grid">
        {/* LEFT: ANATOMICAL 2-CIRCUIT / 4-CHAMBER / 4-VALVE SVG */}
        <div className="teaching-callout neutral" style={{ padding: 12, alignItems: 'center' }}>
          <svg
            viewBox="0 0 330 264"
            width="330"
            height="264"
            className="pv-loop-svg"
            role="group"
            aria-label="Interactive heart anatomy diagram showing two circuits, four chambers, four valves, and blood drop position"
          >
            <defs>
              <marker id="anat-arrow-blue" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                <path d="M 0 0 L 6 3 L 0 6 z" fill="#2563EB" />
              </marker>
              <marker id="anat-arrow-red" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
                <path d="M 0 0 L 6 3 L 0 6 z" fill="#DC2626" />
              </marker>
            </defs>

            {/* Circuit Header Labels */}
            <text x="86" y="16" fontSize="8.3" fontWeight="800" fill="#2563EB" textAnchor="middle">
              RIGHT HEART · Low Press (~25/10)
            </text>
            <text x="242" y="16" fontSize="8.3" fontWeight="800" fill="#DC2626" textAnchor="middle">
              LEFT HEART · High Press (~120/80)
            </text>

            {/* Aortic Arch (Top center-right) */}
            <path
              d="M 176 116 C 172 68, 162 40, 188 38 C 216 36, 224 62, 224 84"
              fill="none"
              stroke="#DC2626"
              strokeWidth="12"
              strokeLinecap="round"
              opacity="0.82"
            />

            {/* SVC / IVC Return (Top-left) */}
            <path d="M 68 38 L 76 92" fill="none" stroke="#2563EB" strokeWidth="11" strokeLinecap="round" opacity="0.82" />

            {/* Pulmonary Artery to Lungs */}
            <path
              d="M 138 128 C 142 98, 154 76, 198 68 L 246 66"
              fill="none"
              stroke="#2563EB"
              strokeWidth="9"
              strokeLinecap="round"
              opacity="0.72"
            />
            {/* Lungs Capillaries Node */}
            <rect
              x="244"
              y="46"
              width="66"
              height="40"
              rx="14"
              fill="rgba(13, 148, 136, 0.14)"
              stroke="#0D9488"
              strokeWidth="1.8"
            />

            {/* Pulmonary Veins from Lungs to LA */}
            <path d="M 264 86 Q 256 108 232 108" fill="none" stroke="#DC2626" strokeWidth="7" strokeLinecap="round" opacity="0.8" />

            {/* Outer Myocardial Silhouette */}
            <path
              d="M 90 88 C 68 96, 62 132, 74 176 C 88 220, 128 242, 164 246 C 216 250, 248 226, 250 176 C 252 130, 238 92, 214 84 C 186 76, 118 78, 90 88 Z"
              fill="rgba(185, 28, 28, 0.14)"
              stroke="#991B1B"
              strokeWidth="2.2"
            />

            {/* Right Atrium */}
            <ellipse cx="96" cy="110" rx="24" ry="20" fill="rgba(37, 99, 235, 0.24)" stroke="#2563EB" strokeWidth="1.8" />

            {/* Right Ventricle (thinner free wall!) */}
            <path
              d="M 84 146 C 78 176, 94 214, 146 226 C 154 202, 152 162, 142 142 Z"
              fill="rgba(37, 99, 235, 0.22)"
              stroke="#2563EB"
              strokeWidth="1.8"
            />

            {/* Left Atrium */}
            <ellipse cx="212" cy="108" rx="24" ry="19" fill="rgba(220, 38, 38, 0.22)" stroke="#DC2626" strokeWidth="1.8" />

            {/* Left Ventricle (thick muscular wall!) */}
            <path
              d="M 178 142 C 174 176, 178 214, 198 228 C 220 226, 232 192, 228 144 Z"
              fill="rgba(220, 38, 38, 0.22)"
              stroke="#DC2626"
              strokeWidth="2.8"
            />

            {/* Septum + Conduction Bundle Highlight */}
            <path d="M 156 126 L 164 232" stroke="#D97706" strokeWidth="3.2" strokeDasharray="3 2" opacity="0.85" />
            <circle cx="152" cy="128" r="4.5" fill="#D97706" stroke="#FFFFFF" strokeWidth="1" />

            {/* All Labels Rendered on Top Layer (after all vessel/chamber/septum strokes) */}
            <text x="196" y="29" fontSize="7.8" fontWeight="800" fill="#DC2626" textAnchor="middle" className="svg-halo-text">
              Aorta → Systemic Body
            </text>
            <text x="58" y="29" fontSize="7.8" fontWeight="800" fill="#2563EB" textAnchor="middle" className="svg-halo-text">
              SVC / IVC
            </text>
            <text x="277" y="64" fontSize="8.4" fontWeight="800" fill="#0D9488" textAnchor="middle" className="svg-halo-text">
              LUNGS
            </text>
            <text x="277" y="76" fontSize="7.2" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle" className="svg-halo-text">
              Gas Exchange
            </text>
            <text x="96" y="109" fontSize="9" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle" className="svg-halo-text">
              RA
            </text>
            <text x="96" y="120" fontSize="7" fontWeight="700" fill="#2563EB" textAnchor="middle" className="svg-halo-text">
              SA Node
            </text>
            <text x="118" y="186" fontSize="9.5" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle" className="svg-halo-text">
              RV
            </text>
            <text x="118" y="198" fontSize="7" fontWeight="700" fill="#2563EB" textAnchor="middle" className="svg-halo-text">
              {pogilDiscovery ? '~4 mm wall' : 'Thin (~4mm)'}
            </text>
            <text x="212" y="111" fontSize="9" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle" className="svg-halo-text">
              LA
            </text>
            <text x="204" y="186" fontSize="9.5" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle" className="svg-halo-text">
              LV
            </text>
            <text x="204" y="198" fontSize="7" fontWeight="700" fill="#DC2626" textAnchor="middle" className="svg-halo-text">
              {pogilDiscovery ? '~12 mm wall' : 'Thick (~12mm)'}
            </text>
            <text x="160" y="256" fontSize="7.4" fontWeight="700" fill="#D97706" textAnchor="middle" className="svg-halo-text">
              Interventricular Septum (SA → AV → His-Purkinje)
            </text>

            {/* 4 Valves Markers */}
            {[
              { x: 108, y: 138, label: 'T' },
              { x: 150, y: 95, label: 'P' },
              { x: 206, y: 138, label: 'M' },
              { x: 176, y: 118, label: 'A' },
            ].map((v) => (
              <g key={v.label}>
                <circle cx={v.x} cy={v.y} r="7" fill="var(--surface, #FFFFFF)" stroke="#0F172A" strokeWidth="1.4" />
                <text x={v.x} y={v.y + 3} fontSize="7.5" fontWeight="800" fill="#0F172A" textAnchor="middle">
                  {v.label}
                </text>
              </g>
            ))}

            {/* Clickable Stops along Pathway */}
            {BLOOD_DROP_PATHWAY.map((item, idx) => {
              const active = idx === stopIdx;
              return (
                <g
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Jump to step ${item.order}: ${item.name}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setAutoWalk(false);
                    setStopIdx(idx);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setAutoWalk(false);
                      setStopIdx(idx);
                    }
                  }}
                >
                  <circle cx={item.x} cy={item.y} r="10" fill="transparent" />
                  {active && (
                    <>
                      <circle
                        cx={item.x}
                        cy={item.y}
                        r="13"
                        fill={isOxy ? 'rgba(220, 38, 38, 0.26)' : 'rgba(37, 99, 235, 0.26)'}
                      />
                      <circle
                        cx={item.x}
                        cy={item.y}
                        r="7.5"
                        fill={isOxy ? '#DC2626' : '#2563EB'}
                        stroke="#FFFFFF"
                        strokeWidth="2.2"
                      />
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* RIGHT: ACTIVE BLOOD DROP INSPECTOR + FOUNDATIONAL MAPS */}
        <div className="module-stack">
          <div className="pogil-card">
            <div className="qc-header">
              <span className={`badge ${isOxy ? 'badge-red' : 'badge-blue'}`}>
                Stop {stop.order} of {BLOOD_DROP_PATHWAY.length} ·{' '}
                {isOxy ? 'Oxygenated (O₂ Rich)' : 'Deoxygenated (O₂ Poor)'}
              </span>
              <span className="badge badge-teal">{stop.typicalPressureMmHg}</span>
            </div>
            <h3>{stop.name}</h3>
            <p style={{ fontSize: '0.88rem' }}>
              {pogilDiscovery && (stop.id === 'rv' || stop.id === 'lv')
                ? `Chamber receives blood from the ${stop.id === 'rv' ? 'Right Atrium via Tricuspid Valve' : 'Left Atrium via Mitral Valve'} and generates ${stop.typicalPressureMmHg} during one cardiac cycle.`
                : stop.roleSummary}
            </p>
            <div className="tele-pill-row" style={{ marginTop: 4 }}>
              <span className="step-chip">Circuit: {stop.circuit}</span>
              <span className="step-chip">Press: {stop.typicalPressureMmHg}</span>
            </div>
          </div>

          {showThicknessComparison && !pogilDiscovery ? (
            <div className="atlas-columns">
              <div className="teaching-callout neutral">
                <strong>2 Circuits in Series (Same 5 L/min Flow!)</strong>
                <p>
                  <strong>Right Heart (Pulmonary):</strong> Pumps the SAME 5 L/min cardiac output only a short distance to
                  the lungs (low resistance → ~25/10 mmHg, thin ~4 mm RV wall).
                  <br />
                  <strong>Left Heart (Systemic):</strong> Pumps 5 L/min head-to-toe against huge arteriolar resistance (~120/80
                  mmHg → thick ~12 mm LV wall!).
                </p>
              </div>
              <div className="teaching-callout">
                <strong>4 Passive One-Way Valves (Why Sounds Happen)</strong>
                <p>
                  <strong>AV Valves (Tricuspid &amp; Mitral):</strong> Anchor via chordae tendineae + papillary muscles;
                  close at start of systole = <strong>S1 (“Lub”)</strong>.
                  <br />
                  <strong>Semilunar Valves (Pulmonic &amp; Aortic):</strong> Cup-shaped cusps; snap shut at end of
                  ejection = <strong>S2 (“Dub”)</strong>.
                </p>
              </div>
            </div>
          ) : pogilDiscovery ? (
            <div className="teaching-callout neutral">
              <strong>POGIL Model Discovery Active</strong>
              <p>
                Walk stops 1 → 12 on the diagram and compare chamber pressures &amp; wall measurements directly from the
                model, then answer the inquiry below to unlock the summary synthesis cards.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
