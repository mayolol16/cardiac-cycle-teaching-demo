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

  // Dynamic volume scaling driven by coupled ODE output (typical range 35-175 mL)
  const volNorm = Math.max(0, Math.min(1.15, (sample.lvVolume - 42) / 118));
  const lvSpread = (volNorm - 0.35) * 14; // -4.9 to +11.2 px radial chamber excursion

  const isMitralRegurg = conditionId === 'mitral_regurgitation';
  const isAorticRegurg = conditionId === 'aortic_regurgitation';
  const isAorticStenosis = conditionId === 'aortic_stenosis';
  const isMitralStenosis = conditionId === 'mitral_stenosis';
  const isHypertrophy = isAorticStenosis || conditionId === 'hfpef';
  const isDilated = conditionId === 'hfref' || isAorticRegurg || isMitralRegurg;

  const atrialSqueeze = sample.phase === 'atrial_systole' ? -3.5 : isMitralStenosis || isMitralRegurg ? 5 : 0;
  const ventContracting =
    sample.phase === 'isovolumetric_contraction' ||
    sample.phase === 'rapid_ejection' ||
    sample.phase === 'reduced_ejection';

  // Flow visibility driven by exact ODE flows
  const fwdMitralFlow = sample.mitralFlowMlS > 12;
  const mrLeakFlow = isMitralRegurg && sample.mitralFlowMlS < -12;
  const fwdAorticFlow = sample.aorticFlowMlS > 15;
  const arLeakFlow = isAorticRegurg && sample.aorticFlowMlS < -12;
  const fillingRHF = fwdMitralFlow;
  const ejectingRHF = fwdAorticFlow;

  const septumThick = isHypertrophy ? 6 : 0;
  const dilateExtra = isDilated ? 7 : 0;
  const latShift = lvSpread + dilateExtra;

  // Dynamic epicardial outer contour & LV endocardial lumen contour
  const outerHeartPath = `
    M 116 86
    C 82 90, 62 124, 68 168
    C 74 214, 128 258, 198 268
    C 238 273, 260 250, ${264 + latShift * 0.7} 214
    C ${268 + latShift * 0.85} 174, ${258 + latShift * 0.65} 124, 232 96
    C 214 78, 152 78, 116 86 Z
  `;

  const lvCavityPath = `
    M 176 142
    C ${168 + septumThick * 0.35} 168, ${172 + septumThick * 0.25} 216, 200 242
    C 216 254, ${234 + latShift * 0.6} 244, ${240 + latShift * 0.72} 210
    C ${246 + latShift * 0.78} 178, ${236 + latShift * 0.55} 142, 222 132
    C 208 124, 184 128, 176 142 Z
  `;

  const rvCavityPath = `
    M 102 142
    C 86 164, 88 206, 128 232
    C 148 244, ${162 - septumThick * 0.3} 238, ${160 - septumThick * 0.25} 206
    C ${158 - septumThick * 0.25} 176, ${152 - septumThick * 0.2} 146, 144 134
    C 132 124, 112 128, 102 142 Z
  `;

  const raCavityPath = `
    M 84 96
    C 72 106, 74 134, 96 140
    C 116 144, 128 134, 128 112
    C 128 96, 102 88, 84 96 Z
  `;

  const laCavityPath = `
    M 184 86
    C ${174 - atrialSqueeze * 0.3} 96, ${176 - atrialSqueeze * 0.3} 124, 196 130
    C ${218 + atrialSqueeze * 0.6} 134, ${238 + atrialSqueeze * 0.8} 122, ${236 + atrialSqueeze * 0.8} 102
    C ${234 + atrialSqueeze * 0.7} 82, 200 76, 184 86 Z
  `;

  const aorticValveOpenPos = sample.aorticOpen && !isAorticRegurg;
  const aorticLeafSep = isAorticStenosis ? 4 : aorticValveOpenPos ? 10 : sample.aorticOpen ? 8 : 0.5;
  const mitralOpenAngle = sample.mitralOpen ? (isMitralStenosis ? 6 : 15) : 0;

  return (
    <div className={`heart-model-card ${compact ? 'compact' : ''}`}>
      <svg
        viewBox="0 0 340 296"
        width={compact ? 255 : 295}
        height={compact ? 222 : 257}
        className="conduction-svg"
        role="img"
        aria-label={`Anatomical heart cross-section in ${phaseMeta.shortLabel}`}
      >
        <defs>
          <linearGradient id="cc-myocardium" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#B91C1C" />
            <stop offset="55%" stopColor="#991B1B" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </linearGradient>
          <linearGradient id="cc-myo-systole" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#DC2626" />
            <stop offset="60%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#991B1B" />
          </linearGradient>
          <linearGradient id="cc-aorta-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="100%" stopColor="#991B1B" />
          </linearGradient>
          <linearGradient id="cc-vein-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
          <radialGradient id="cc-lumen-oxy" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#FCA5A5" />
            <stop offset="65%" stopColor="#DC2626" />
            <stop offset="100%" stopColor="#7F1D1D" />
          </radialGradient>
          <radialGradient id="cc-lumen-deoxy" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="65%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </radialGradient>
          <filter id="cc-shadow" x="-10%" y="-10%" width="120%" height="125%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0F172A" floodOpacity="0.22" />
          </filter>
        </defs>

        {/* Background Inferior Vena Cava & Superior Vena Cava */}
        <path d="M 88 22 L 88 100 L 106 100 L 106 22 Z" fill="url(#cc-vein-grad)" opacity="0.92" />
        <path d="M 88 22 C 91 26, 103 26, 106 22" fill="none" stroke="#93C5FD" strokeWidth="1.2" opacity="0.7" />
        <line x1="67" y1="31" x2="87" y2="31" stroke="var(--text-muted, #64748B)" strokeWidth="0.9" opacity="0.7" />

        {/* Left & Right Pulmonary Veins entering LA */}
        <path d="M 244 82 L 268 74 M 244 98 L 270 96" stroke="#DC2626" strokeWidth="6.5" strokeLinecap="round" opacity="0.88" />

        {/* Ascending Aorta & Arch with 3 Supra-Aortic Branches (behind PA trunk) */}
        <g filter="url(#cc-shadow)">
          {/* Arch branches: Brachiocephalic, L Common Carotid, L Subclavian */}
          <path d="M 152 24 L 156 10 M 168 20 L 170 6 M 183 24 L 188 10" stroke="url(#cc-aorta-grad)" strokeWidth="7" strokeLinecap="round" />
          {/* Main Aortic Arch sweeping from LVOT upward & behind */}
          <path
            d="M 164 128 L 164 72 C 164 34, 198 28, 206 62 L 206 94"
            fill="none"
            stroke="url(#cc-aorta-grad)"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <path
            d="M 164 126 L 164 72 C 164 38, 196 34, 204 62"
            fill="none"
            stroke="rgba(254, 202, 202, 0.35)"
            strokeWidth="8"
            strokeLinecap="round"
          />
        </g>

        {/* Pulmonary Trunk rising anteriorly from RVOT and bifurcating */}
        <g>
          <path
            d="M 122 136 C 122 92, 134 62, 178 58 L 210 56"
            fill="none"
            stroke="url(#cc-vein-grad)"
            strokeWidth="15"
            strokeLinecap="round"
          />
          <path d="M 128 74 L 96 68" stroke="url(#cc-vein-grad)" strokeWidth="11" strokeLinecap="round" />
        </g>

        {/* Outer Muscular Myocardium Cutaway */}
        <path
          d={outerHeartPath}
          fill={ventContracting ? 'url(#cc-myo-systole)' : 'url(#cc-myocardium)'}
          stroke="#450A0A"
          strokeWidth="2"
          filter="url(#cc-shadow)"
        />

        {/* Subtle Coronary Surface Accent */}
        <path
          d="M 156 122 C 160 158, 170 202, 194 252"
          fill="none"
          stroke="rgba(254, 202, 202, 0.22)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* 4 Internal Chambers */}
        <path d={raCavityPath} fill="url(#cc-lumen-deoxy)" stroke="#1E3A8A" strokeWidth="1.2" opacity="0.94" />
        <path d={laCavityPath} fill="url(#cc-lumen-oxy)" stroke="#7F1D1D" strokeWidth="1.2" opacity="0.96" />
        <path d={rvCavityPath} fill="url(#cc-lumen-deoxy)" stroke="#1E3A8A" strokeWidth="1.2" opacity="0.94" />
        <path d={lvCavityPath} fill="url(#cc-lumen-oxy)" stroke="#7F1D1D" strokeWidth="1.4" opacity="0.98" />

        {/* LV Papillary Muscles & Chordae Tendineae */}
        <g opacity="0.92">
          <path d="M 186 226 L 194 198 L 200 232 Z" fill="#991B1B" stroke="#7F1D1D" strokeWidth="0.8" />
          <path d={`M ${228 + latShift * 0.55} 214 L ${216 + latShift * 0.45} 188 L ${222 + latShift * 0.5} 222 Z`} fill="#991B1B" stroke="#7F1D1D" strokeWidth="0.8" />
          {/* Chordae from papillary tips to Mitral cusps */}
          <line x1="194" y1="198" x2="196" y2={sample.mitralOpen ? 156 : 138} stroke="#FEF2F2" strokeWidth="1" opacity="0.78" />
          <line x1="194" y1="198" x2="203" y2={sample.mitralOpen ? 154 : 138} stroke="#FEF2F2" strokeWidth="0.9" opacity="0.65" />
          <line
            x1={216 + latShift * 0.45}
            y1="188"
            x2={212}
            y2={sample.mitralOpen ? 156 : 138}
            stroke="#FEF2F2"
            strokeWidth="1"
            opacity="0.78"
          />
        </g>

        {/* Tricuspid Valve Leaflets (hinged at RA/RV annulus ~132) */}
        <g>
          <path
            d={sample.mitralOpen ? 'M 94 134 Q 100 148, 102 156' : 'M 94 134 Q 104 137, 111 135'}
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d={sample.mitralOpen ? 'M 128 134 Q 122 148, 119 156' : 'M 128 134 Q 118 137, 111 135'}
            fill="none"
            stroke="#F8FAFC"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>

        {/* Mitral Valve Leaflets (curved bicuspid annulus between LA and LV, y = 132) */}
        <g>
          <path
            d={
              sample.mitralOpen
                ? `M 188 132 Q ${192 + mitralOpenAngle * 0.2} ${145 + mitralOpenAngle * 0.65}, ${196 + (isMitralStenosis ? 5 : 0)} ${152 + mitralOpenAngle * 0.5}`
                : 'M 188 132 Q 198 138, 206 134'
            }
            fill="none"
            stroke={isMitralStenosis ? '#FBBF24' : '#F8FAFC'}
            strokeWidth={isMitralStenosis ? 4.2 : 3.4}
            strokeLinecap="round"
          />
          <path
            d={
              sample.mitralOpen
                ? `M 224 132 Q ${220 - mitralOpenAngle * 0.2} ${145 + mitralOpenAngle * 0.65}, ${216 - (isMitralStenosis ? 5 : 0)} ${152 + mitralOpenAngle * 0.5}`
                : 'M 224 132 Q 214 138, 206 134'
            }
            fill="none"
            stroke={isMitralStenosis ? '#FBBF24' : '#F8FAFC'}
            strokeWidth={isMitralStenosis ? 4.2 : 3.4}
            strokeLinecap="round"
          />
        </g>

        {/* Aortic Valve Semilunar Cusps (in LVOT at y = 122, x = 154..174) */}
        <g>
          <path
            d={`M 155 124 Q 158 112, ${164 - aorticLeafSep} 104`}
            fill="none"
            stroke={isAorticStenosis ? '#FBBF24' : '#FFFFFF'}
            strokeWidth={isAorticStenosis ? 4 : 3}
            strokeLinecap="round"
          />
          <path
            d={`M 173 124 Q 170 112, ${164 + aorticLeafSep} 104`}
            fill="none"
            stroke={isAorticStenosis ? '#FBBF24' : '#FFFFFF'}
            strokeWidth={isAorticStenosis ? 4 : 3}
            strokeLinecap="round"
          />
        </g>

        {/* Pulmonic Valve Cusps (RVOT at y = 126, x = 116..134) */}
        <g>
          <path
            d={ejectingRHF ? 'M 116 126 Q 116 116, 118 110' : 'M 116 126 Q 121 122, 125 120'}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d={ejectingRHF ? 'M 134 126 Q 134 116, 132 110' : 'M 134 126 Q 129 122, 125 120'}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>

        {/* Physiological Curved Blood Flow Streamlines */}
        {fillingRHF && (
          <g>
            {/* RV passive/active inflow */}
            <path d="M 106 112 C 110 138, 112 162, 124 186" fill="none" stroke="#93C5FD" strokeWidth="2.8" strokeLinecap="round" />
            <polygon points="119,184 129,182 126,193" fill="#93C5FD" />
            {/* LV Mitral inflow */}
            <path
              d="M 206 102 C 206 132, 206 164, 212 194"
              fill="none"
              stroke={isMitralStenosis ? '#FBBF24' : '#FEF2F2'}
              strokeWidth={isMitralStenosis ? 3.5 : 3.2}
              strokeLinecap="round"
            />
            <polygon points="206,191 217,191 212,202" fill={isMitralStenosis ? '#FBBF24' : '#FEF2F2'} />
          </g>
        )}

        {ejectingRHF && (
          <g>
            {/* RV -> PA outflow */}
            <path d="M 122 172 C 122 138, 124 102, 144 74" fill="none" stroke="#93C5FD" strokeWidth="2.6" strokeLinecap="round" />
            <polygon points="139,74 148,79 149,67" fill="#93C5FD" />
            {/* LV -> Aortic outflow */}
            <path
              d="M 202 192 C 186 164, 166 134, 164 76"
              fill="none"
              stroke={isAorticStenosis ? '#FDE047' : '#FEF2F2'}
              strokeWidth={isAorticStenosis ? 3.8 : 3.4}
              strokeLinecap="round"
            />
            <polygon points="158,79 170,79 164,67" fill={isAorticStenosis ? '#FDE047' : '#FEF2F2'} />
          </g>
        )}

        {/* Turbulent Regurgitant Jets (MR into LA, AR into LV) */}
        {mrLeakFlow && (
          <g>
            <path d="M 206 158 C 205 138, 204 114, 204 98" fill="none" stroke="#FDE047" strokeWidth="3.2" strokeDasharray="4 2" />
            <polygon points="198,102 210,102 204,90" fill="#FDE047" />
          </g>
        )}
        {arLeakFlow && (
          <g>
            <path d="M 164 96 C 166 122, 180 148, 198 176" fill="none" stroke="#FDE047" strokeWidth="3.2" strokeDasharray="4 2" />
            <polygon points="191,175 201,170 202,183" fill="#FDE047" />
          </g>
        )}

        {/* Acoustic Shock Rings Right at Active Valve */}
        {(sample.soundEvent || sample.murmurAmp > 0.2) && (
          <g>
            <circle
              cx={sample.soundEvent === 'S2' || isAorticStenosis || isAorticRegurg ? 164 : 206}
              cy={sample.soundEvent === 'S2' || isAorticStenosis || isAorticRegurg ? 116 : 136}
              r="14"
              fill="none"
              stroke="#FBBF24"
              strokeWidth="2"
              opacity="0.9"
            />
            <circle
              cx={sample.soundEvent === 'S2' || isAorticStenosis || isAorticRegurg ? 164 : 206}
              cy={sample.soundEvent === 'S2' || isAorticStenosis || isAorticRegurg ? 116 : 136}
              r="21"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="1.4"
              strokeDasharray="3 3"
              opacity="0.7"
            />
          </g>
        )}

        {/* Top Layer Chamber Pressure & Volume Labels (always crisp above streamlines/chordae) */}
        <text x="195" y="58" fontSize="7.5" fontWeight="800" fill="#DBEAFE" className="svg-halo-text-dark">
          PA
        </text>
        <text x="100" y="121" fontSize="8" fontWeight="800" fill="#FFFFFF" textAnchor="middle" className="svg-halo-text-dark">
          RA
        </text>
        <text x="122" y="198" fontSize="8.5" fontWeight="800" fill="#FFFFFF" textAnchor="middle" className="svg-halo-text-dark">
          RV
        </text>
        <text x="206" y="102" fontSize="8.5" fontWeight="800" fill="#FFFFFF" textAnchor="middle" className="svg-halo-text-dark">
          LA
        </text>
        <text x="206" y="113" fontSize="7.8" fontWeight="700" fill="#FEE2E2" textAnchor="middle" fontFamily="JetBrains Mono, monospace" className="svg-halo-text-dark">
          {sample.laPressure}
        </text>
        <text x="210" y="180" fontSize="9.5" fontWeight="800" fill="#FFFFFF" textAnchor="middle" className="svg-halo-text-dark">
          LV {sample.lvVolume}mL
        </text>
        <text x="210" y="193" fontSize="8.8" fontWeight="800" fill="#FEF2F2" textAnchor="middle" fontFamily="JetBrains Mono, monospace" className="svg-halo-text-dark">
          {sample.lvPressure} mmHg
        </text>

        {/* Clean External Callout Labels */}
        <text x="64" y="34" fontSize="8" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="end" className="svg-halo-text">
          SVC
        </text>
        <text x="275" y="77" fontSize="7.5" fontWeight="700" fill="var(--text-muted, #64748B)" className="svg-halo-text">
          Pulm. Veins
        </text>
        <path d="M 218 32 L 194 42" stroke="var(--text-muted, #64748B)" strokeWidth="1" />
        <text x="220" y="34" fontSize="8.5" fontWeight="800" fill="var(--text, #0F172A)" className="svg-halo-text">
          Aorta ({sample.aorticPressure} mmHg)
        </text>

        {/* Mitral & Aortic Status Pills */}
        <rect x="256" y="124" width="78" height="20" rx="6" fill={sample.mitralOpen ? '#0D9488' : '#334155'} />
        <text x="295" y="137" fontSize="7.8" fontWeight="800" fill="#FFFFFF" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
          MV {sample.mitralOpen ? 'OPEN' : 'SHUT'}
        </text>

        <rect x="6" y="102" width="76" height="20" rx="6" fill={sample.aorticOpen ? '#DC2626' : '#334155'} />
        <text x="44" y="115" fontSize="7.8" fontWeight="800" fill="#FFFFFF" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
          AV {sample.aorticOpen ? 'OPEN' : 'SHUT'}
        </text>

        {/* Heart Sound / Murmur Acoustic Badge */}
        {(sample.soundEvent || sample.murmurAmp > 0.2) && (
          <g>
            <rect x="6" y="218" width="84" height="26" rx="8" fill="#D97706" />
            <text x="48" y="235" fontSize="10" fontWeight="800" fill="#FFFFFF" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
              {sample.soundEvent ? `♪ ${sample.soundEvent}` : '♪ Murmur'}
            </text>
          </g>
        )}

        {/* Footer Phase Title */}
        <text x="170" y="289" fontSize="9.2" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle">
          {phaseMeta.name} ({phaseMeta.period})
        </text>
      </svg>

      <div className="heart-model-caption">
        <strong>
          {phaseMeta.shortLabel} · {phaseMeta.ecgCorrelation}
        </strong>
        <p>{phaseMeta.pressureRule}</p>
      </div>
    </div>
  );
};
