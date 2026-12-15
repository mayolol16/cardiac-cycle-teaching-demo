import React, { useMemo, useState } from 'react';
import { computePoiseuilleHemodynamics, VASCULAR_BED_PROFILES } from '../cycle/foundationsData';

type TreeMetricTab = 'pressure' | 'area_velocity' | 'volume';

interface BloodFlowMechanismsLabProps {
  pogilDiscovery?: boolean;
}

export const BloodFlowMechanismsLab: React.FC<BloodFlowMechanismsLabProps> = ({
  pogilDiscovery = false,
}) => {
  const [radiusRatio, setRadiusRatio] = useState(1.0);
  const [deltaPMmHg, setDeltaPMmHg] = useState(90);
  const [viscosityRatio, setViscosityRatio] = useState(1.0);
  const [treeTab, setTreeTab] = useState<TreeMetricTab>('pressure');

  const po = useMemo(
    () => computePoiseuilleHemodynamics(radiusRatio, deltaPMmHg, viscosityRatio),
    [radiusRatio, deltaPMmHg, viscosityRatio]
  );

  // Vessel Cross-Section SVG
  const renderVesselSvg = () => {
    const w = 340;
    const h = 172;
    const centerY = 94;
    const halfWall = Math.max(8, Math.min(44, 22 * po.radiusRatio));
    const clampedFlowArrow = Math.max(12, Math.min(92, po.flowRatio * 48));

    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width={w}
        height={h}
        className="pv-loop-svg"
        role="img"
        aria-label="Live Poiseuille laminar blood vessel lumen simulator"
      >
        {/* Smooth Muscle / Vessel Outer Wall */}
        <rect x={24} y={centerY - halfWall - 9} width={292} height={(halfWall + 9) * 2} rx={8} fill="rgba(148, 163, 184, 0.25)" stroke="var(--text-muted, #64748B)" strokeWidth="1.5" />
        {/* Inner Perfused Blood Lumen */}
        <rect
          x={24}
          y={centerY - halfWall}
          width={292}
          height={halfWall * 2}
          fill={po.viscosityRatio >= 1.4 ? 'rgba(153, 27, 27, 0.34)' : 'rgba(220, 38, 38, 0.22)'}
          stroke="#DC2626"
          strokeWidth="1.5"
        />

        {/* Parabolic Laminar Flow Streamlines */}
        {[-0.45, 0, 0.45].map((frac, idx) => {
          const y = centerY + frac * halfWall;
          const speedScale = frac === 0 ? 1.0 : 0.65;
          const len = Math.max(10, Math.min(180, clampedFlowArrow * speedScale * 1.4));
          const xStart = 76;
          return (
            <g key={idx}>
              <line x1={xStart} y1={y} x2={xStart + len} y2={y} stroke="#DC2626" strokeWidth={frac === 0 ? '2.6' : '1.8'} strokeLinecap="round" />
              <polygon
                points={`${xStart + len},${y - 3.5} ${xStart + len + 7},${y} ${xStart + len},${y + 3.5}`}
                fill="#DC2626"
              />
            </g>
          );
        })}

        {/* Top Layer Text Readouts (fixed clear band above max radius outer wall) */}
        <text x={w / 2} y={14} fontSize="9.2" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
          Poiseuille Vessel Simulator: Q = ΔP · π · r⁴ / (8 · η · L)
        </text>
        <text x={28} y={31} fontSize="8" fontWeight="700" fill="var(--text-muted, #64748B)" className="svg-halo-text">
          Radius r = {po.radiusRatio.toFixed(2)}× (r⁴ = {Math.pow(po.radiusRatio, 4).toFixed(2)}×)
        </text>
        <text x={312} y={31} fontSize="8" fontWeight="800" fill="#0D9488" textAnchor="end" className="svg-halo-text">
          Resistance R = {po.resistanceRatio >= 10 ? po.resistanceRatio.toFixed(1) : po.resistanceRatio.toFixed(2)}×
        </text>
        <text x={w / 2} y={h - 6} fontSize="8.3" fontWeight="700" fill="var(--text, #0F172A)" textAnchor="middle">
          ΔP = {po.deltaPMmHg} mmHg → Flow Q = {po.flowRatio.toFixed(2)}× ({(po.flowMlMin / 1000).toFixed(2)} L/min)
        </text>
      </svg>
    );
  };

  // Vascular Tree Profile SVG (Aorta -> Arterioles -> Capillaries -> Veins)
  const renderVascularTreeChart = () => {
    const w = 360;
    const h = 176;
    const padL = 42;
    const padR = 16;
    const padT = 26;
    const padB = 34;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const xStep = pw / (VASCULAR_BED_PROFILES.length - 1);

    const getY = (seg: (typeof VASCULAR_BED_PROFILES)[0]): number => {
      if (treeTab === 'pressure') {
        return padT + ph - (seg.meanPressureMmHg / 105) * ph;
      }
      if (treeTab === 'area_velocity') {
        // Plot Velocity % vs Area % qualitatively cleanly
        return padT + ph - (seg.velocityCmS / 36) * ph;
      }
      return padT + ph - (seg.volumeSharePct / 75) * ph;
    };

    const getSecondaryY = (seg: (typeof VASCULAR_BED_PROFILES)[0]): number => {
      const logA = Math.log10(Math.max(1, seg.totalAreaCm2)) / Math.log10(4500);
      return padT + ph - logA * ph * 0.92;
    };

    const linePath = VASCULAR_BED_PROFILES.map((seg, i) => `${i === 0 ? 'M' : 'L'} ${(padL + i * xStep).toFixed(1)} ${getY(seg).toFixed(1)}`).join(' ');
    const areaPath = VASCULAR_BED_PROFILES.map((seg, i) => `${i === 0 ? 'M' : 'L'} ${(padL + i * xStep).toFixed(1)} ${getSecondaryY(seg).toFixed(1)}`).join(' ');

    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width={w}
        height={h}
        className="pv-loop-svg"
        role="img"
        aria-label="Hemodynamic profile across systemic vascular segments"
      >
        <text x={w / 2} y={14} fontSize="9.2" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
          {treeTab === 'pressure' && 'Mean Pressure Drop Across Circulation (Steepest at Arterioles!)'}
          {treeTab === 'area_velocity' && 'Velocity (v = Q/A) Plunges Where Total Area Peaks (Capillaries)'}
          {treeTab === 'volume' && 'Blood Volume Reservoir (Veins Hold ~68% via High Compliance)'}
        </text>

        <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.2" />
        <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="var(--text-muted, #64748B)" strokeWidth="1.2" />

        {treeTab === 'area_velocity' && (
          <path d={areaPath} fill="none" stroke="#0D9488" strokeWidth="2.2" strokeDasharray="4 3" />
        )}

        <path
          d={linePath}
          fill="none"
          stroke={treeTab === 'pressure' ? '#DC2626' : treeTab === 'area_velocity' ? '#2563EB' : '#7C3AED'}
          strokeWidth="2.6"
        />

        {VASCULAR_BED_PROFILES.map((seg, i) => {
          const x = padL + i * xStep;
          const y = getY(seg);
          const color = treeTab === 'pressure' ? '#DC2626' : treeTab === 'area_velocity' ? '#2563EB' : '#7C3AED';
          return <circle key={`pt-${seg.id}`} cx={x} cy={y} r="4" fill={color} stroke="#FFFFFF" strokeWidth="1.2" />;
        })}

        {/* Top Layer Labels */}
        {VASCULAR_BED_PROFILES.map((seg, i) => {
          const x = padL + i * xStep;
          const y = getY(seg);
          const color = treeTab === 'pressure' ? '#DC2626' : treeTab === 'area_velocity' ? '#2563EB' : '#7C3AED';
          const valLabel =
            treeTab === 'pressure'
              ? `${seg.meanPressureMmHg}`
              : treeTab === 'area_velocity'
                ? `${seg.velocityCmS}`
                : `${seg.volumeSharePct}%`;
          return (
            <g key={`lbl-${seg.id}`}>
              <text x={x} y={Math.max(padT + 10, y - 6)} fontSize="7.6" fontWeight="800" fill={color} textAnchor="middle" className="svg-halo-text">
                {valLabel}
              </text>
              <text x={x} y={padT + ph + 13} fontSize="7.5" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle">
                {seg.label.split(' ')[0]}
              </text>
            </g>
          );
        })}

        {treeTab === 'area_velocity' && (
          <text x={padL + pw - 4} y={padT + 10} fontSize="7.4" fontWeight="700" fill="#0D9488" textAnchor="end" className="svg-halo-text">
            --- Total Area Peaks at Capillaries (4,500 cm²)
          </text>
        )}
        <text x={w / 2} y={h - 5} fontSize="7.5" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle">
          {treeTab === 'pressure' && 'Arterioles dissipate most pressure (90 → 25 mmHg) to protect delicate capillaries.'}
          {treeTab === 'area_velocity' && 'Solid Blue: Velocity (cm/s) · Dashed Teal: Total Cross-Sectional Area.'}
          {treeTab === 'volume' && 'Compliance C = ΔV / ΔP is ~20× higher in Veins than in Arteries.'}
        </text>
      </svg>
    );
  };

  return (
    <div className="module-stack">
      <div className="vessel-lab-grid">
        {/* LEFT: POISEUILLE INTERACTIVE CONTROLS + LIVE VESSEL SVG */}
        <div className="module-stack">
          <div className="teaching-callout neutral" style={{ padding: 12 }}>
            {renderVesselSvg()}
          </div>

          <div className="hemo-sliders-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))' }}>
            <div className="slider-box">
              <label htmlFor="flow-radius">
                Radius (r): <strong>{radiusRatio.toFixed(2)}×</strong>
              </label>
              <input
                id="flow-radius"
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={radiusRatio}
                onChange={(e) => setRadiusRatio(Number(e.target.value))}
              />
            </div>
            <div className="slider-box">
              <label htmlFor="flow-dp">
                Driving Pressure ΔP: <strong>{deltaPMmHg} mmHg</strong>
              </label>
              <input
                id="flow-dp"
                type="range"
                min={40}
                max={140}
                step={5}
                value={deltaPMmHg}
                onChange={(e) => setDeltaPMmHg(Number(e.target.value))}
              />
            </div>
            <div className="slider-box">
              <label htmlFor="flow-visc">
                Viscosity (η): <strong>{viscosityRatio.toFixed(2)}×</strong>
              </label>
              <input
                id="flow-visc"
                type="range"
                min={0.6}
                max={2.0}
                step={0.1}
                value={viscosityRatio}
                onChange={(e) => setViscosityRatio(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="toolbar-actions">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => { setRadiusRatio(1.0); setDeltaPMmHg(90); setViscosityRatio(1.0); }}>
              Normal (1.0×)
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => { setRadiusRatio(0.5); setDeltaPMmHg(90); setViscosityRatio(1.0); }}>
              {pogilDiscovery ? 'Test r = 0.5×' : '½ Radius → 16× R!'}
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => { setRadiusRatio(2.0); setDeltaPMmHg(90); setViscosityRatio(1.0); }}>
              {pogilDiscovery ? 'Test r = 2.0×' : '2× Radius → 1/16 R'}
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => { setRadiusRatio(1.0); setDeltaPMmHg(90); setViscosityRatio(1.8); }}>
              {pogilDiscovery ? 'Test η = 1.8×' : 'Polycythemia (↑η)'}
            </button>
          </div>

          <div className="formula-cards-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
            <div className="formula-card">
              <span className="formula-kicker">Resistance (R ∝ η/r⁴)</span>
              <strong>{po.resistanceRatio >= 10 ? po.resistanceRatio.toFixed(1) : po.resistanceRatio.toFixed(2)}×</strong>
            </div>
            <div className="formula-card">
              <span className="formula-kicker">Flow (Q = ΔP/R)</span>
              <strong>{po.flowRatio.toFixed(2)}×</strong>
            </div>
            <div className="formula-card">
              <span className="formula-kicker">Velocity (v = Q/A)</span>
              <strong>{po.velocityRatio.toFixed(2)}×</strong>
            </div>
            <div className="formula-card">
              <span className="formula-kicker">MAP = CO × TPR</span>
              <strong>{deltaPMmHg} mmHg</strong>
            </div>
          </div>
          <p className="muted-text" style={{ fontSize: '0.84rem' }}>{po.interpretation}</p>
        </div>

        {/* RIGHT: VASCULAR TREE PROFILES + CORE MECHANISM RULES */}
        <div className="module-stack">
          <div className="pill-tabs compact">
            <button type="button" className={`pill-tab ${treeTab === 'pressure' ? 'active' : ''}`} onClick={() => setTreeTab('pressure')}>
              1. Pressure Profile
            </button>
            <button type="button" className={`pill-tab ${treeTab === 'area_velocity' ? 'active' : ''}`} onClick={() => setTreeTab('area_velocity')}>
              2. Area vs Velocity
            </button>
            <button type="button" className={`pill-tab ${treeTab === 'volume' ? 'active' : ''}`} onClick={() => setTreeTab('volume')}>
              3. Volume &amp; Compliance
            </button>
          </div>

          <div className="teaching-callout neutral" style={{ padding: 12 }}>
            {renderVascularTreeChart()}
          </div>

          {!pogilDiscovery ? (
            <div className="defined-changes-grid">
              <div className="teaching-callout neutral">
                <strong>Parallel vs. Series Circuits</strong>
                <p>
                  Body organs are wired in <strong>PARALLEL</strong>: Total Resistance drops when you add parallel beds
                  (1/R_total = 1/R₁ + 1/R₂...), and dilating one organ boosts its own flow without starving others!
                </p>
              </div>
              <div className="teaching-callout">
                <strong>Fick &amp; Ohm’s Laws Together</strong>
                <p>
                  <strong>Ohm’s Law:</strong> <code>Q = ΔP ÷ R</code> (or <code>MAP − P_RA = CO × TPR</code>).
                  <br />
                  <strong>Fick Principle:</strong> <code>CO = VO₂ ÷ (CaO₂ − CvO₂)</code> (how organs extract O₂).
                </p>
              </div>
            </div>
          ) : (
            <div className="teaching-callout neutral">
              <strong>POGIL Experiment Mode</strong>
              <p>
                Vary <strong>Radius (r)</strong>, <strong>ΔP</strong>, and <strong>Viscosity (η)</strong> on the left and
                compare the 3 Vascular Tree curves above to formulate the laws below yourself before unlocking summary formulas.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
