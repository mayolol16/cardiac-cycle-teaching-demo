import React, { useState } from 'react';
import { S2_SPLITTING_PATTERNS, S2SplitId } from '../cycle/step1Physiology';

const SPLIT_ORDER: S2SplitId[] = ['normal', 'wide', 'fixed', 'paradoxical'];

interface S2SplittingDiagramProps {
  splitId?: S2SplitId;
  onSelectSplit?: (id: S2SplitId) => void;
  readOnly?: boolean;
  hideExplanation?: boolean;
  showInspiration?: boolean;
}

export const S2SplittingDiagram: React.FC<S2SplittingDiagramProps> = ({
  splitId: controlledSplitId,
  onSelectSplit,
  readOnly = false,
  hideExplanation = false,
  showInspiration = true,
}) => {
  const [internalSplitId, setInternalSplitId] = useState<S2SplitId>('normal');
  const splitId = controlledSplitId ?? internalSplitId;
  const setSplitId = onSelectSplit ?? setInternalSplitId;
  const pat = S2_SPLITTING_PATTERNS[splitId];

  const w = 360;
  const h = 152;
  const padL = 78;
  const padR = 16;
  const pw = w - padL - padR;

  const tToX = (ms: number) => padL + ((ms - 100) / 450) * pw;

  const drawBeatRow = (label: string, y: number, a2Ms: number, p2Ms: number, tone: string) => (
    <g>
      <text x={8} y={y + 5} fontSize="9.5" fontWeight="800" fill="var(--text, #0F172A)">
        {label}
      </text>
      <line x1={padL} y1={y} x2={padL + pw} y2={y} stroke="var(--svg-ring, #CBD5E1)" strokeWidth="1.5" />
      {/* S1 */}
      <rect x={tToX(120) - 5} y={y - 16} width="10" height="32" rx="3" fill="#0F172A" />
      <text x={tToX(120)} y={y + 27} fontSize="8" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle">
        S1
      </text>
      {/* A2 */}
      <rect x={tToX(a2Ms) - 4.5} y={y - 16} width="9" height="32" rx="3" fill="#2563EB" />
      <text x={tToX(a2Ms)} y={y - 20} fontSize="8" fontWeight="800" fill="#2563EB" textAnchor="middle">
        A2
      </text>
      {/* P2 */}
      <rect x={tToX(p2Ms) - 4.5} y={y - 13} width="9" height="26" rx="3" fill={tone} />
      <text x={tToX(p2Ms)} y={y + 27} fontSize="8" fontWeight="800" fill={tone} textAnchor="middle">
        P2
      </text>
    </g>
  );

  return (
    <div className="module-stack">
      {!readOnly && (
        <div className="pill-tabs compact">
          {SPLIT_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              className={`pill-tab ${splitId === id ? 'active' : ''}`}
              onClick={() => setSplitId(id)}
            >
              {S2_SPLITTING_PATTERNS[id].label}
            </button>
          ))}
        </div>
      )}

      <div className={hideExplanation ? 'module-stack' : 'foundations-charts-grid'}>
        <div className="teaching-callout neutral" style={{ padding: 12 }}>
          <svg
            viewBox={`0 0 ${w} ${h}`}
            width={w}
            height={h}
            className="pv-loop-svg"
            role="img"
            aria-label={`S2 splitting diagram for ${pat.label}`}
          >
            {drawBeatRow('Expiration', 44, pat.expA2Ms, pat.expP2Ms, '#0D9488')}
            {showInspiration ? (
              drawBeatRow('Inspiration', 108, pat.inspA2Ms, pat.inspP2Ms, '#DC2626')
            ) : (
              <g>
                <text x={8} y={113} fontSize="9.5" fontWeight="800" fill="var(--text-muted, #64748B)">
                  Inspiration
                </text>
                <rect
                  x={padL}
                  y={92}
                  width={pw}
                  height={32}
                  rx="6"
                  fill="rgba(148, 163, 184, 0.14)"
                  stroke="var(--svg-ring, #CBD5E1)"
                  strokeDasharray="4 3"
                />
                <text x={padL + pw / 2} y={112} fontSize="8.8" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle">
                  Predict A2 / P2 shift during inspiration first →
                </text>
              </g>
            )}
          </svg>
        </div>

        {!hideExplanation && (
          <div className="teaching-callout">
            <strong>
              {pat.label} — Classic Causes: {pat.classicCauses}
            </strong>
            <p>{pat.mechanism}</p>
          </div>
        )}
      </div>
    </div>
  );
};
