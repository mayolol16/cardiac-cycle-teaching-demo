import React, { useEffect, useMemo, useState } from 'react';
import { AnimatedHeartCycleModel } from '../components/AnimatedHeartCycleModel';
import { PvLoopChart } from '../components/PvLoopChart';
import { WiggersDiagramCanvas } from '../components/WiggersDiagramCanvas';
import { CYCLE_CONDITION_CATALOG } from '../cycle/catalog';
import { getParamsForCondition, simulateCardiacCycle } from '../cycle/physiology';
import { CycleConditionId } from '../cycle/types';

interface PathologyAtlasModuleProps {
  theme: 'light' | 'dark';
  onGoToChallenge: () => void;
}

const ALL_CONDITIONS = Object.keys(CYCLE_CONDITION_CATALOG) as CycleConditionId[];

export const PathologyAtlasModule: React.FC<PathologyAtlasModuleProps> = ({
  theme,
  onGoToChallenge,
}) => {
  const [conditionId, setConditionId] = useState<CycleConditionId>('aortic_stenosis');
  const [showGhost, setShowGhost] = useState(true);
  const [phaseU, setPhaseU] = useState(0.28);
  const [playing, setPlaying] = useState(false);

  const normalBaseline = useMemo(() => simulateCardiacCycle(getParamsForCondition('normal')), []);
  const sim = useMemo(() => simulateCardiacCycle(getParamsForCondition(conditionId)), [conditionId]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setPhaseU((u) => Number(((u + 0.012) % 1).toFixed(3)));
    }, 55);
    return () => window.clearInterval(id);
  }, [playing]);

  const activeSample = useMemo(() => {
    const idx = Math.min(sim.samples.length - 1, Math.floor(phaseU * sim.samples.length));
    return sim.samples[idx];
  }, [sim, phaseU]);

  const meta = CYCLE_CONDITION_CATALOG[conditionId];
  const m = sim.metrics;

  return (
    <div className="module-stack">
      <section className="card">
        <div className="module-top-row">
          <div>
            <span className="badge badge-teal">Stage 3 · Pathology &amp; Hemodynamic Shifts Atlas</span>
            <h2>Representative Wiggers, PV Loop &amp; Valve Models</h2>
            <p className="muted-text">
              Compare every valvular lesion, heart failure phenotype, and loading shift directly against the dashed gray Normal Baseline.
            </p>
          </div>
          <div className="toolbar-actions">
            <button type="button" className={`btn btn-sm ${showGhost ? 'btn-teal' : 'btn-outline'}`} onClick={() => setShowGhost((g) => !g)}>
              {showGhost ? '✓ Normal Ghost On' : 'Show Normal Ghost'}
            </button>
            <button type="button" className={`btn btn-sm ${playing ? 'btn-primary' : 'btn-outline'}`} onClick={() => setPlaying((p) => !p)}>
              {playing ? '⏸ Pause' : '▶ Animate Cycle'}
            </button>
          </div>
        </div>

        <div className="pill-tabs">
          {ALL_CONDITIONS.map((id) => (
            <button
              key={id}
              type="button"
              className={`pill-tab ${conditionId === id ? 'active' : ''}`}
              onClick={() => setConditionId(id)}
            >
              {CYCLE_CONDITION_CATALOG[id].shortName}
            </button>
          ))}
        </div>

        <div className="cycle-visuals-grid">
          <WiggersDiagramCanvas
            simulation={sim}
            normalBaseline={normalBaseline}
            showNormalGhost={showGhost && conditionId !== 'normal'}
            phaseU={phaseU}
            theme={theme}
            onScrubU={(u) => {
              setPlaying(false);
              setPhaseU(u);
            }}
          />
          <div className="side-models-col">
            <AnimatedHeartCycleModel sample={activeSample} conditionId={conditionId} compact />
            <PvLoopChart
              simulation={sim}
              normalBaseline={normalBaseline}
              showNormalGhost={showGhost && conditionId !== 'normal'}
              phaseU={phaseU}
              size={260}
            />
          </div>
        </div>
      </section>

      <section className="card atlas-detail-card">
        <div className="atlas-head">
          <div>
            <span className="badge badge-blue">{meta.category} · {meta.urgencyLabel}</span>
            <h3>{meta.name}</h3>
          </div>
          <div className="telemetry-grid">
            <div className="tele-item"><span>EDV / ESV</span><strong>{m.edvMl}/{m.esvMl} mL</strong></div>
            <div className="tele-item"><span>SV / EF</span><strong>{m.svMl} mL ({m.efPct}%)</strong></div>
            <div className="tele-item"><span>BP</span><strong>{m.sbpMmHg}/{m.dbpMmHg}</strong></div>
            <div className="tele-item"><span>LV Peak</span><strong>{m.lvPeakMmHg} mmHg</strong></div>
            <div className="tele-item"><span>LA v-Wave</span><strong>{m.laPeakVWaveMmHg} mmHg</strong></div>
          </div>
        </div>

        <div className="atlas-columns">
          <div className="atlas-col">
            <h4>Key Hemodynamic Findings</h4>
            <ul className="criteria-list">
              {meta.keyFindings.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
          <div className="atlas-col">
            <div className="teaching-callout">
              <strong>Heart Sounds &amp; Murmur</strong>
              <p>{meta.murmurDescription}</p>
            </div>
            <div className="teaching-callout neutral">
              <strong>PV Loop &amp; Clinical Pearl</strong>
              <p>{meta.pvLoopEffect} {meta.clinicalPearl}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="stage-cta-bar">
        <div>
          <strong>Ready for spaced-repetition MCQ mastery?</strong>
          <span className="muted-text"> Diagnose unknown Wiggers &amp; PV Loop cases in Stage 4.</span>
        </div>
        <button type="button" className="btn btn-primary btn-lg" onClick={onGoToChallenge}>
          Launch Spaced-Repetition MCQ →
        </button>
      </div>
    </div>
  );
};
