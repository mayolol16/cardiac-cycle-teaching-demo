import React, { useState } from 'react';
import {
  BARORECEPTOR_STATES,
  BaroStateId,
  ORGAN_AUTOREGULATION_LIST,
  OrganAutoregulationMeta,
} from '../cycle/foundationsData';
import { ArrowDir } from '../cycle/step1Physiology';

type RegTab = 'local' | 'baroreceptor' | 'hormonal';
type PredictKey = 'carotid' | 'sympathetic' | 'vagus' | 'hr' | 'tpr';

interface BloodFlowRegulationLabProps {
  pogilDiscovery?: boolean;
}

function arrowPill(dir: ArrowDir, label: string) {
  if (dir === 'up') return { text: `↑ ${label}`, cls: 'is-louder' };
  if (dir === 'down') return { text: `↓ ${label}`, cls: 'is-softer' };
  return { text: `↔ ${label}`, cls: 'is-same' };
}

const BARO_PREDICT_ROWS: Array<{ key: PredictKey; label: string }> = [
  { key: 'carotid', label: 'Carotid Sinus (CN IX) Firing' },
  { key: 'sympathetic', label: 'Sympathetic Outflow' },
  { key: 'vagus', label: 'Vagal (CN X) Outflow' },
  { key: 'hr', label: 'Heart Rate (SA Node)' },
  { key: 'tpr', label: 'Arteriolar TPR' },
];

export const BloodFlowRegulationLab: React.FC<BloodFlowRegulationLabProps> = ({
  pogilDiscovery = false,
}) => {
  const [tab, setTab] = useState<RegTab>('local');
  const [organId, setOrganId] = useState<OrganAutoregulationMeta['id']>('heart');
  const [baroId, setBaroId] = useState<BaroStateId>('normal');
  const [hormoneMode, setHormoneMode] = useState<'raas' | 'anp'>('raas');
  const [baroPicks, setBaroPicks] = useState<Partial<Record<BaroStateId, Partial<Record<PredictKey, ArrowDir>>>>>({});
  const [baroSubmitted, setBaroSubmitted] = useState<Partial<Record<BaroStateId, boolean>>>({});

  const organ = ORGAN_AUTOREGULATION_LIST.find((o) => o.id === organId) ?? ORGAN_AUTOREGULATION_LIST[0];
  const baro = BARORECEPTOR_STATES[baroId];

  const isBaroMasked = pogilDiscovery && baroId !== 'normal' && !baroSubmitted[baroId];
  const currentBaroPick = baroPicks[baroId] ?? {};
  const readyBaroPredict = BARO_PREDICT_ROWS.every((r) => currentBaroPick[r.key] !== undefined);

  const expectedBaroArrows: Record<PredictKey, ArrowDir> = {
    carotid: baro.carotidCnIx,
    sympathetic: baro.sympatheticOut,
    vagus: baro.vagusOut,
    hr: baro.hrDir,
    tpr: baro.tprDir,
  };

  const renderBaroArcSvg = () => {
    const toneColor =
      isBaroMasked
        ? '#64748B'
        : baroId === 'hypotension'
          ? '#DC2626'
          : baroId === 'hypertension'
            ? '#2563EB'
            : '#0D9488';

    const dirChar = (d: ArrowDir) => (isBaroMasked ? '?' : d === 'up' ? '↑' : d === 'down' ? '↓' : '↔');

    const nodes = [
      { label: `MAP ${baro.mapMmHg} mmHg`, x: 56, y: 42 },
      { label: `Carotid (CN IX) ${dirChar(baro.carotidCnIx)}`, x: 185, y: 42 },
      { label: `Brainstem NTS`, x: 312, y: 42 },
      { label: `Sympathetic ${dirChar(baro.sympatheticOut)}`, x: 248, y: 112 },
      { label: `Vagus CN X ${dirChar(baro.vagusOut)}`, x: 118, y: 112 },
    ];

    return (
      <svg
        viewBox="0 0 380 154"
        width="380"
        height="154"
        className="pv-loop-svg"
        role="img"
        aria-label={`Baroreceptor reflex arc showing ${baro.label}`}
      >
        <path
          d="M 102 42 L 132 42 M 238 42 L 266 42 M 312 60 Q 312 112 296 112 M 200 112 L 166 112 M 74 112 Q 56 112 56 60"
          fill="none"
          stroke={toneColor}
          strokeWidth="2"
          strokeDasharray="4 2"
        />

        {nodes.map((n) => (
          <g key={n.label}>
            <rect
              x={n.x - 48}
              y={n.y - 16}
              width="96"
              height="32"
              rx="8"
              fill="var(--surface, #FFFFFF)"
              stroke={toneColor}
              strokeWidth="1.6"
            />
            <text x={n.x} y={n.y + 3} fontSize="7.8" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
              {n.label}
            </text>
          </g>
        ))}

        <text x="190" y="144" fontSize="8" fontWeight="700" fill={toneColor} textAnchor="middle">
          {isBaroMasked
            ? 'Predict the 5 reflex outputs on the right before firing the arc!'
            : 'Fast Negative Feedback Loop (Acts Within Seconds to Stabilize MAP = CO × TPR)'}
        </text>
      </svg>
    );
  };

  return (
    <div className="module-stack">
      <div className="pill-tabs compact">
        <button type="button" className={`pill-tab ${tab === 'local' ? 'active' : ''}`} onClick={() => setTab('local')}>
          1. Local Organ Autoregulation (6 Beds)
        </button>
        <button type="button" className={`pill-tab ${tab === 'baroreceptor' ? 'active' : ''}`} onClick={() => setTab('baroreceptor')}>
          2. Baroreceptor Reflex Arc (Fast)
        </button>
        <button type="button" className={`pill-tab ${tab === 'hormonal' ? 'active' : ''}`} onClick={() => setTab('hormonal')}>
          3. Hormonal Control: RAAS vs. ANP (Long-Term)
        </button>
      </div>

      {/* TAB 1: LOCAL ORGAN AUTOREGULATION */}
      {tab === 'local' && (
        <div className="module-stack">
          <div className="organ-pills-grid">
            {ORGAN_AUTOREGULATION_LIST.map((o) => {
              const isException = o.hypoxiaResponse === 'vasoconstriction';
              return (
                <button
                  key={o.id}
                  type="button"
                  className={`pill-tab ${organId === o.id ? 'active' : ''}`}
                  onClick={() => setOrganId(o.id)}
                >
                  {o.name.split(' ')[0]} {!pogilDiscovery && isException ? '★' : ''}
                </button>
              );
            })}
          </div>

          <div className="atlas-columns">
            <div className="pogil-card">
              <div className="qc-header">
                <strong>{pogilDiscovery && organ.id === 'lungs' ? 'Lungs (Pulmonary Circulation)' : organ.name}</strong>
                <span
                  className={`organ-status-badge ${
                    organ.hypoxiaResponse === 'vasoconstriction' ? 'is-constrict' : 'is-dilate'
                  }`}
                >
                  {organ.hypoxiaResponse === 'vasoconstriction'
                    ? '↓O₂ → VASOCONSTRICTS!'
                    : '↓O₂ / ↑Demand → Vasodilates'}
                </span>
              </div>
              <p style={{ fontSize: '0.86rem' }}>
                <strong>Dominant Driver:</strong> {organ.dominantControl}
              </p>
              <p style={{ fontSize: '0.85rem' }}>
                <strong>Key Chemical Mediators:</strong> {organ.localMediators}
              </p>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>{organ.mechanism}</p>
            </div>

            {!pogilDiscovery ? (
              <div className="teaching-callout">
                <strong>Why Parallel Organ Tuning Works &amp; Step 1 Pearl</strong>
                <p>{organ.step1Pearl}</p>
                <p style={{ marginTop: 6 }} className="muted-text">
                  <strong>Notice the Contrast:</strong> Systemic tissues vasodilate in hypoxia to grab more O₂; the{' '}
                  <strong>Lungs</strong> vasoconstrict in hypoxia to redirect blood away from broken alveoli toward healthy O₂!
                </p>
              </div>
            ) : (
              <div className="teaching-callout neutral">
                <strong>Compare All 6 Vascular Beds</strong>
                <p>
                  Click through <strong>Heart, Brain, Muscle, Kidneys, Skin</strong> vs. <strong>Lungs</strong> on the left
                  and spot which organ flips direction when alveolar O₂ falls — then test your explanation in the POGIL
                  inquiry below to unlock the Step 1 clinical pearls.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BARORECEPTOR REFLEX ARC */}
      {tab === 'baroreceptor' && (
        <div className="module-stack">
          <div className="pill-tabs compact">
            {(['normal', 'hypotension', 'hypertension'] as BaroStateId[]).map((id) => (
              <button key={id} type="button" className={`pill-tab ${baroId === id ? 'active' : ''}`} onClick={() => setBaroId(id)}>
                {BARORECEPTOR_STATES[id].label}
              </button>
            ))}
          </div>

          <div className="foundations-charts-grid">
            <div className="teaching-callout neutral" style={{ padding: 12 }}>
              {renderBaroArcSvg()}
            </div>

            <div className="module-stack">
              {isBaroMasked ? (
                <div className="pogil-card">
                  <div className="qc-header">
                    <span className="badge badge-red">POGIL Reflex Prediction</span>
                    <strong>{baro.triggerExample}</strong>
                  </div>
                  <div className="pogil-arrow-grid">
                    {BARO_PREDICT_ROWS.map((r) => {
                      const picked = currentBaroPick[r.key];
                      return (
                        <div key={r.key} className="pogil-arrow-row">
                          <span>{r.label}</span>
                          <div className="pogil-arrow-btns">
                            {(['up', 'same', 'down'] as ArrowDir[]).map((d) => (
                              <button
                                key={d}
                                type="button"
                                className={`pogil-arrow-btn ${picked === d ? 'is-selected' : ''}`}
                                onClick={() =>
                                  setBaroPicks((prev) => ({
                                    ...prev,
                                    [baroId]: { ...(prev[baroId] ?? {}), [r.key]: d },
                                  }))
                                }
                              >
                                {d === 'up' ? '↑ Up' : d === 'down' ? '↓ Down' : '↔ Same'}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!readyBaroPredict}
                    onClick={() => setBaroSubmitted((prev) => ({ ...prev, [baroId]: true }))}
                  >
                    Check Reflex Prediction &amp; Fire Arc →
                  </button>
                </div>
              ) : (
                <>
                  <div className="teaching-callout neutral">
                    <strong>{baro.triggerExample}</strong>
                    <p>{baro.summary}</p>
                    {pogilDiscovery && baroSubmitted[baroId] && (
                      <p style={{ marginTop: 6 }} className="muted-text">
                        <strong>Your Prediction Score:</strong>{' '}
                        {BARO_PREDICT_ROWS.filter((r) => currentBaroPick[r.key] === expectedBaroArrows[r.key]).length}/
                        {BARO_PREDICT_ROWS.length} reflex arrows matched!
                      </p>
                    )}
                  </div>
                  <div className="baro-relay-grid">
                    {[
                      arrowPill(baro.hrDir, 'Heart Rate'),
                      arrowPill(baro.contractilityDir, 'Contractility'),
                      arrowPill(baro.tprDir, 'Arteriolar TPR'),
                      arrowPill(baro.venousToneDir, 'Venous Tone (P_msf)'),
                    ].map((pill) => (
                      <span
                        key={pill.text}
                        className={`maneuver-badge ${pill.cls}`}
                        style={{ justifyContent: 'center', padding: '7px 10px' }}
                      >
                        {pill.text}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RAAS VS ANP HORMONAL VOLUME CONTROL */}
      {tab === 'hormonal' && (
        <div className="module-stack">
          <div className="pill-tabs compact">
            <button type="button" className={`pill-tab ${hormoneMode === 'raas' ? 'active' : ''}`} onClick={() => setHormoneMode('raas')}>
              Low Renal Pressure / Volume → RAAS + ADH (Conserve)
            </button>
            <button type="button" className={`pill-tab ${hormoneMode === 'anp' ? 'active' : ''}`} onClick={() => setHormoneMode('anp')}>
              Atrial Volume Stretch → ANP / BNP (Unload)
            </button>
          </div>

          {hormoneMode === 'raas' ? (
            <div className="atlas-columns">
              <div className="teaching-callout neutral">
                <strong>1. Kidney Senses Low Perfusion → RAAS Cascade</strong>
                <p>
                  Decreased renal afferent pressure + β1 sympathetic nerves + ↓NaCl at macula densa stimulate JG cells to
                  secrete <strong>Renin</strong> → converts Angiotensinogen → Ang I → ACE (lungs) makes <strong>Angiotensin II</strong>.
                </p>
              </div>
              <div className="teaching-callout">
                <strong>2. Effectors Defend Pressure &amp; Volume Over Hours–Days</strong>
                <p>
                  <strong>Angiotensin II:</strong> constricts systemic &amp; efferent arterioles (↑TPR) + stimulates{' '}
                  <strong>Aldosterone</strong> (↑Na⁺/H₂O reabsorption) and <strong>ADH</strong> (aquaporin-2 free water
                  retention) → shifts Guyton VR curve RIGHT (↑P_msf)!
                </p>
              </div>
            </div>
          ) : (
            <div className="atlas-columns">
              <div className="teaching-callout neutral">
                <strong>1. Stretched Atria / Ventricles → ANP &amp; BNP Release</strong>
                <p>
                  High venous return and volume overload stretch atrial (ANP) and ventricular (BNP) myocytes, releasing
                  natriuretic peptides acting via <strong>cGMP</strong> vasodilation.
                </p>
              </div>
              <div className="teaching-callout">
                <strong>2. Effectors Unload Venous Pressure &amp; Salt</strong>
                <p>
                  Dilates afferent renal arteriole (constricts efferent → ↑GFR &amp; natriuresis), inhibits RAAS/aldosterone,
                  and relaxes systemic veins → shifts Guyton VR curve LEFT (↓P_msf, ↓P_RA)!
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
