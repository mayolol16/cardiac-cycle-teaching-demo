import React from 'react';
import { PHASE_CATALOG } from '../cycle/catalog';
import { CycleConditionId, CycleSample } from '../cycle/types';

interface AnimatedHeartCycleModelProps {
  sample: CycleSample;
  conditionId: CycleConditionId;
  compact?: boolean;
}

export const AnimatedHeartCycleModel: React.FC<AnimatedHeartCycleModelProps> = ({
  sample,
  conditionId,
  compact = false,
}) => {
  const phaseMeta = PHASE_CATALOG[sample.phase];
  const volNorm = Math.max(0, Math.min(1, (sample.lvVolume - 35) / 135));
  const lvExpandPx = volNorm * 14;

  const isMitralRegurg = conditionId === 'mitral_regurgitation';
  const isAorticRegurg = conditionId === 'aortic_regurgitation';
  const isAorticStenosis = conditionId === 'aortic_stenosis';
  const isMitralStenosis = conditionId === 'mitral_stenosis';

  // Normal forward filling or ejection
  const forwardFilling = sample.phase === 'atrial_systole' || sample.phase === 'rapid_filling' || sample.phase === 'reduced_filling';
  const forwardEjection = sample.phase === 'rapid_ejection' || sample.phase === 'reduced_ejection';
  const regurgBackIntoLa = isMitralRegurg && (sample.phase === 'isovolumetric_contraction' || forwardEjection);
  const regurgBackIntoLv = isAorticRegurg && (sample.phase === 'isovolumetric_relaxation' || sample.phase === 'rapid_filling' || sample.phase === 'reduced_filling');

  return (
    <div className={`heart-model-card ${compact ? 'compact' : ''}`}>
      <svg
        viewBox="0 0 290 250"
        width={compact ? 225 : 265}
        height={compact ? 194 : 228}
        className="conduction-svg"
        role="img"
        aria-label={`Animated heart model in ${phaseMeta.shortLabel}`}
      >
        {/* Aortic Arch */}
        <path
          d="M 150 96 C 146 52, 168 24, 206 32 C 228 38, 236 62, 232 90"
          fill="none"
          stroke={forwardEjection || regurgBackIntoLv ? '#EF4444' : '#F87171'}
          strokeWidth="22"
          strokeLinecap="round"
          opacity="0.32"
        />
        <text x="198" y="22" fontSize="9.5" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
          Aorta ({sample.aorticPressure})
        </text>

        {/* Left Atrium (LA) */}
        <ellipse
          cx="102"
          cy="72"
          rx={isMitralStenosis || isMitralRegurg ? 40 : 35}
          ry={isMitralStenosis || isMitralRegurg ? 28 : 25}
          fill={sample.phase === 'atrial_systole' || regurgBackIntoLa ? 'rgba(245, 158, 11, 0.28)' : 'rgba(13, 148, 136, 0.16)'}
          stroke="#0D9488"
          strokeWidth="2"
        />
        <text x="102" y="69" fontSize="9.5" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
          LA
        </text>
        <text x="102" y="81" fontSize="8.5" fontWeight="700" fill="#0D9488" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
          {sample.laPressure} mmHg
        </text>

        {/* Left Ventricle (LV) — dynamically expands/contracts with lvVolume */}
        <path
          d={`M 74 108 C ${62 - lvExpandPx * 0.7} 152, ${76 - lvExpandPx * 0.4} 214, 128 220 C ${186 + lvExpandPx * 0.7} 214, ${192 + lvExpandPx * 0.6} 148, 174 106 Z`}
          fill={
            sample.phase === 'isovolumetric_contraction' || forwardEjection
              ? 'rgba(37, 99, 235, 0.24)'
              : 'rgba(59, 130, 246, 0.12)'
          }
          stroke="#2563EB"
          strokeWidth={conditionId === 'aortic_stenosis' || conditionId === 'hfpef' ? 5.5 : 3}
        />
        <text x="128" y="168" fontSize="10.5" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
          LV ({sample.lvVolume} mL)
        </text>
        <text x="128" y="182" fontSize="9" fontWeight="700" fill="#2563EB" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
          {sample.lvPressure} mmHg
        </text>

        {/* Mitral Valve Leaflets (hinged at y = 104, x = 86..122) */}
        <g>
          <line
            x1="84"
            y1="104"
            x2={sample.mitralOpen ? '94' : '103'}
            y2={sample.mitralOpen ? '124' : '106'}
            stroke={isMitralStenosis ? '#D97706' : '#0F172A'}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <line
            x1="124"
            y1="104"
            x2={sample.mitralOpen ? '114' : '105'}
            y2={sample.mitralOpen ? '124' : '106'}
            stroke={isMitralStenosis ? '#D97706' : '#0F172A'}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <text x="58" y="110" fontSize="8" fontWeight="700" fill="var(--text-muted, #475569)" textAnchor="end">
            Mitral {sample.mitralOpen ? 'OPEN' : 'SHUT'}
          </text>
        </g>

        {/* Aortic Valve Leaflets (hinged at y = 98, x = 140..168) */}
        <g>
          <line
            x1="138"
            y1="98"
            x2={sample.aorticOpen ? '144' : '153'}
            y2={sample.aorticOpen ? '76' : '96'}
            stroke={isAorticStenosis ? '#D97706' : '#DC2626'}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <line
            x1="168"
            y1="98"
            x2={sample.aorticOpen ? '162' : '155'}
            y2={sample.aorticOpen ? '76' : '96'}
            stroke={isAorticStenosis ? '#D97706' : '#DC2626'}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <text x="176" y="106" fontSize="8" fontWeight="700" fill="var(--text-muted, #475569)">
            Aortic {sample.aorticOpen ? 'OPEN' : 'SHUT'}
          </text>
        </g>

        {/* Blood Flow Arrows */}
        {forwardFilling && (
          <g>
            <line x1="104" y1="88" x2="104" y2="140" stroke="#0D9488" strokeWidth="3.5" strokeLinecap="round" />
            <polygon points="98,136 110,136 104,146" fill="#0D9488" />
          </g>
        )}
        {forwardEjection && (
          <g>
            <line x1="153" y1="126" x2="153" y2="66" stroke="#DC2626" strokeWidth={isAorticStenosis ? '2.5' : '4'} strokeLinecap="round" />
            <polygon points="147,70 159,70 153,58" fill="#DC2626" />
          </g>
        )}
        {regurgBackIntoLa && (
          <g>
            <line x1="104" y1="138" x2="104" y2="86" stroke="#F59E0B" strokeWidth="3.5" strokeDasharray="4 2" />
            <polygon points="98,90 110,90 104,80" fill="#F59E0B" />
          </g>
        )}
        {regurgBackIntoLv && (
          <g>
            <line x1="153" y1="68" x2="153" y2="132" stroke="#F59E0B" strokeWidth="3.5" strokeDasharray="4 2" />
            <polygon points="147,128 159,128 153,140" fill="#F59E0B" />
          </g>
        )}

        {/* Heart Sound / Murmur Acoustic Badge */}
        {(sample.soundEvent || sample.murmurAmp > 0.2) && (
          <g>
            <rect x="190" y="160" width="90" height="30" rx="8" fill="#D97706" />
            <text x="235" y="179" fontSize="10.5" fontWeight="800" fill="#FFFFFF" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
              {sample.soundEvent ? `♪ ${sample.soundEvent}` : '♪ Murmur'}
            </text>
          </g>
        )}

        <text x="145" y="243" fontSize="9.5" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle">
          {phaseMeta.name} ({phaseMeta.period})
        </text>
      </svg>

      <div className="heart-model-caption">
        <strong>{phaseMeta.shortLabel} · {phaseMeta.ecgCorrelation}</strong>
        <p>{phaseMeta.pressureRule}</p>
      </div>
    </div>
  );
};
