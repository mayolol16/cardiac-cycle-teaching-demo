import React, { useMemo, useRef, useState } from 'react';
import {
  AuscultationSiteId,
  bucketManeuverEffect,
  EXTRA_HEART_SOUNDS,
  ManeuverBucket,
  ManeuverEffect,
  MASTER_MANEUVER_RULES,
  MURMUR_CATALOG,
  MURMUR_MANEUVER_ORDER,
  MURMUR_MANEUVERS,
  MURMUR_ORDER,
  MURMUR_QUIZ_BANK,
  MurmurId,
  MurmurManeuverId,
  MurmurMeta,
  PREDICTED_MANEUVER_IDS,
} from '../cycle/murmursData';
import { createPrng } from '../cycle/prng';

interface HeartSoundsMurmursModuleProps {
  theme: 'light' | 'dark';
  onGoToChallenge: () => void;
}

type MurmurTab = 'explorer' | 'sounds_rules' | 'quiz';

function shuffleChoices(choices: string[], correctIndex: number, seed: number) {
  const rng = createPrng(seed);
  const indexed = choices.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    choices: indexed.map((x) => x.text),
    correctIndex: indexed.findIndex((x) => x.isCorrect),
  };
}

function formatEffectBadge(effect: ManeuverEffect): { label: string; cls: string } {
  switch (effect) {
    case 'louder':
      return { label: '▲ LOUDER', cls: 'is-louder' };
    case 'softer':
      return { label: '▼ SOFTER', cls: 'is-softer' };
    case 'earlier_louder':
      return { label: '◄▲ EARLIER & LOUDER', cls: 'is-louder' };
    case 'later_softer':
      return { label: '►▼ LATER & SOFTER', cls: 'is-softer' };
    default:
      return { label: '↔ UNCHANGED', cls: 'is-same' };
  }
}

const CHEST_SITES: Array<{
  id: AuscultationSiteId;
  code: string;
  name: string;
  ribSpace: string;
  x: number;
  y: number;
  defaultMurmur: MurmurId;
}> = [
  { id: 'aortic', code: 'A', name: 'Aortic', ribSpace: '2nd RICS', x: 112, y: 74, defaultMurmur: 'aortic_stenosis' },
  { id: 'pulmonic', code: 'P', name: 'Pulmonic', ribSpace: '2nd LICS', x: 170, y: 74, defaultMurmur: 'pda' },
  { id: 'erbs', code: 'E', name: "Erb's", ribSpace: '3rd LICS', x: 170, y: 112, defaultMurmur: 'aortic_regurgitation' },
  { id: 'tricuspid', code: 'T', name: 'Tricuspid', ribSpace: '4th–5th LLSB', x: 168, y: 152, defaultMurmur: 'hcm' },
  { id: 'mitral', code: 'M', name: 'Mitral (Apex)', ribSpace: '5th MCL', x: 214, y: 174, defaultMurmur: 'mitral_regurgitation' },
];

export const HeartSoundsMurmursModule: React.FC<HeartSoundsMurmursModuleProps> = ({
  theme,
  onGoToChallenge,
}) => {
  const [tab, setTab] = useState<MurmurTab>('explorer');
  const [murmurId, setMurmurId] = useState<MurmurId>('aortic_stenosis');
  const [maneuverId, setManeuverId] = useState<MurmurManeuverId>('baseline');
  const [studyMode, setStudyMode] = useState<'pogil' | 'review'>('pogil');
  const [sessionSeed] = useState<number>(() => (Date.now() ^ 0x6d7572) & 0x7fffffff);
  const [pickedByMurmur, setPickedByMurmur] = useState<Partial<Record<MurmurId, number>>>({});
  const [maneuverPicksByMurmur, setManeuverPicksByMurmur] = useState<
    Partial<Record<MurmurId, Partial<Record<MurmurManeuverId, ManeuverBucket>>>>
  >({});
  const [maneuverSubmittedByMurmur, setManeuverSubmittedByMurmur] = useState<Partial<Record<MurmurId, boolean>>>({});
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPick, setQuizPick] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizTotal, setQuizTotal] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const selectMurmur = (id: MurmurId) => {
    setMurmurId(id);
    setManeuverId('baseline');
  };

  const pickedIdx = pickedByMurmur[murmurId];
  const answered = pickedIdx !== undefined;
  const currentManeuverPicks = maneuverPicksByMurmur[murmurId] ?? {};
  const maneuverSubmitted = Boolean(maneuverSubmittedByMurmur[murmurId]);
  const allFourManeuversPicked = PREDICTED_MANEUVER_IDS.every((mid) => currentManeuverPicks[mid] !== undefined);
  const liveManeuversUnlocked = studyMode === 'review' || (answered && maneuverSubmitted);
  const effectiveManeuverId: MurmurManeuverId = liveManeuversUnlocked ? maneuverId : 'baseline';
  const murmur: MurmurMeta = MURMUR_CATALOG[murmurId];
  const maneuverMeta = MURMUR_MANEUVERS[effectiveManeuverId];
  const currentEffect = murmur.maneuvers[effectiveManeuverId];
  const effectBadge = formatEffectBadge(currentEffect.effect);

  const shuffledByMurmur = useMemo(() => {
    const map = {} as Record<MurmurId, { choices: string[]; correctIndex: number }>;
    MURMUR_ORDER.forEach((id, idx) => {
      const f = MURMUR_CATALOG[id].figureItOut;
      map[id] = shuffleChoices(f.choices, f.correctIndex, sessionSeed + idx * 149 + 23);
    });
    return map;
  }, [sessionSeed]);

  const shuffledQuiz = useMemo(
    () =>
      MURMUR_QUIZ_BANK.map((q, idx) => ({
        ...q,
        ...shuffleChoices(q.choices, q.correctIndex, sessionSeed + 2000 + idx * 89),
      })),
    [sessionSeed]
  );

  const qShuffled = shuffledByMurmur[murmurId];

  // Lightweight Web Audio cadence synthesis for heart sounds & murmur shapes
  const playHeartbeatAudio = (kind: 'murmur' | 'S1' | 'S2' | 'S3' | 'S4') => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();

      const now = ctx.currentTime + 0.04;
      const playThump = (t: number, freq: number, gainPeak: number, dur = 0.065) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(32, freq * 0.55), t + dur);
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(gainPeak, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.01);
      };

      const playNoiseBurst = (tStart: number, dur: number, peakGain: number, contour: 'diamond' | 'flat' | 'decresc' | 'rumble') => {
        const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = contour === 'rumble' ? 115 : contour === 'decresc' ? 420 : 280;
        filter.Q.value = 1.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, tStart);
        if (contour === 'diamond') {
          g.gain.linearRampToValueAtTime(peakGain, tStart + dur * 0.5);
          g.gain.linearRampToValueAtTime(0.001, tStart + dur);
        } else if (contour === 'decresc') {
          g.gain.linearRampToValueAtTime(peakGain, tStart + 0.025);
          g.gain.exponentialRampToValueAtTime(0.002, tStart + dur);
        } else {
          g.gain.linearRampToValueAtTime(peakGain * 0.9, tStart + 0.03);
          g.gain.setValueAtTime(peakGain * 0.9, tStart + dur - 0.03);
          g.gain.linearRampToValueAtTime(0.001, tStart + dur);
        }
        src.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        src.start(tStart);
        src.stop(tStart + dur + 0.01);
      };

      const ampMult =
        currentEffect.effect === 'louder' || currentEffect.effect === 'earlier_louder'
          ? 0.24
          : currentEffect.effect === 'softer' || currentEffect.effect === 'later_softer'
            ? 0.08
            : 0.15;

      for (let beat = 0; beat < 2; beat++) {
        const t0 = now + beat * 0.85;
        if (kind === 'S4') playThump(t0 - 0.09, 55, 0.28, 0.055);
        playThump(t0, 68, 0.38, 0.065); // S1
        const tS2 = t0 + 0.30;
        playThump(tS2, 92, 0.34, 0.055); // S2
        if (kind === 'S3') playThump(tS2 + 0.12, 58, 0.28, 0.055);

        if (kind === 'murmur') {
          if (murmur.shape === 'crescendo_decrescendo') {
            playNoiseBurst(t0 + 0.04, 0.23, ampMult, 'diamond');
          } else if (murmur.shape === 'holosystolic') {
            playNoiseBurst(t0 + 0.02, 0.27, ampMult, 'flat');
          } else if (murmur.shape === 'late_systolic_click') {
            const clickOffset =
              currentEffect.effect === 'earlier_louder' ? 0.09 : currentEffect.effect === 'later_softer' ? 0.20 : 0.15;
            playThump(t0 + clickOffset, 520, 0.26, 0.02);
            playNoiseBurst(t0 + clickOffset + 0.015, Math.max(0.06, 0.28 - clickOffset), ampMult, 'flat');
          } else if (murmur.shape === 'early_diastolic_decrescendo') {
            playNoiseBurst(tS2 + 0.02, 0.36, ampMult, 'decresc');
          } else if (murmur.shape === 'opening_snap_rumble') {
            playThump(tS2 + 0.075, 480, 0.24, 0.022);
            playNoiseBurst(tS2 + 0.10, 0.32, ampMult, 'rumble');
          } else if (murmur.shape === 'continuous') {
            playNoiseBurst(t0 + 0.03, 0.72, ampMult, 'diamond');
          }
        }
      }
    } catch {
      // ignore Web Audio block or unsupported browsers silently
    }
  };

  // Render Chest Auscultation Map SVG
  const renderChestMap = () => {
    const isDark = theme === 'dark';
    return (
      <svg
        viewBox="0 0 300 245"
        width="300"
        height="245"
        className="pv-loop-svg"
        role="group"
        aria-label="Chest auscultation map showing Aortic, Pulmonic, Erb's Point, Tricuspid, and Mitral Apex hotspots"
      >
        {/* Subtle Torso & Neck Outline */}
        <path
          d="M 118 22 C 118 35, 92 48, 54 62 C 42 66, 36 82, 40 120 L 46 226 L 246 226 L 252 120 C 256 82, 250 66, 238 62 C 200 48, 174 35, 174 22"
          fill={isDark ? 'rgba(30, 41, 59, 0.65)' : '#F8FAFC'}
          stroke="var(--svg-ring, #CBD5E1)"
          strokeWidth="1.8"
        />
        {/* Sternum & Clavicles */}
        <path
          d="M 146 58 L 146 186 M 92 52 Q 120 44 146 58 Q 172 44 200 52"
          fill="none"
          stroke={isDark ? '#475569' : '#CBD5E1'}
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Radiation Pathways for specific murmurs */}
        {murmurId === 'aortic_stenosis' && (
          <path d="M 116 66 Q 124 44 132 22" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeDasharray="3 2" />
        )}
        {murmurId === 'mitral_regurgitation' && (
          <path d="M 220 170 Q 246 155 252 128" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeDasharray="3 2" />
        )}
        {murmurId === 'pda' && (
          <ellipse cx="182" cy="59" rx="18" ry="8" fill="rgba(220, 38, 38, 0.16)" stroke="#DC2626" strokeWidth="1.6" strokeDasharray="3 2" />
        )}

        {/* Top Layer Landmark & Radiation Text */}
        <text x="146" y="45" fontSize="8" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle" className="svg-halo-text">
          Sternum · APTM Landmarks
        </text>
        {murmurId === 'aortic_stenosis' && (
          <text x="160" y="25" fontSize="8" fontWeight="800" fill="#DC2626" className="svg-halo-text">
            → Carotids
          </text>
        )}
        {murmurId === 'mitral_regurgitation' && (
          <text x="234" y="120" fontSize="8" fontWeight="800" fill="#DC2626" textAnchor="middle" className="svg-halo-text">
            → Axilla
          </text>
        )}
        {murmurId === 'pda' && (
          <text x="206" y="62" fontSize="7.8" fontWeight="800" fill="#DC2626" className="svg-halo-text">
            Left Infraclavicular
          </text>
        )}

        {/* 5 Auscultation Hotspots */}
        {CHEST_SITES.map((site) => {
          const isActive = murmur.bestSite === site.id;
          return (
            <g
              key={site.id}
              role="button"
              tabIndex={0}
              aria-label={`Select ${site.name} auscultation area (${site.ribSpace})`}
              style={{ cursor: 'pointer' }}
              onClick={() => selectMurmur(site.defaultMurmur)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectMurmur(site.defaultMurmur);
                }
              }}
            >
              {isActive && <circle cx={site.x} cy={site.y} r="17" fill="rgba(220, 38, 38, 0.18)" />}
              <rect
                x={site.id === 'aortic' ? site.x - 58 : site.x - 14}
                y={site.y - 14}
                width="74"
                height="28"
                rx="6"
                fill="transparent"
              />
              <circle
                cx={site.x}
                cy={site.y}
                r={isActive ? 11.5 : 9}
                fill={isActive ? '#DC2626' : isDark ? '#1E293B' : '#FFFFFF'}
                stroke={isActive ? '#FFFFFF' : '#0284C7'}
                strokeWidth="2"
              />
              <text
                x={site.x}
                y={site.y + 3.5}
                fontSize="9.5"
                fontWeight="800"
                fill={isActive ? '#FFFFFF' : 'var(--text, #0F172A)'}
                textAnchor="middle"
              >
                {site.code}
              </text>
              <text
                x={site.id === 'aortic' ? site.x - 16 : site.x + 15}
                y={site.y + 3}
                fontSize="7.6"
                fontWeight={isActive ? '800' : '600'}
                fill={isActive ? '#DC2626' : 'var(--text-muted, #64748B)'}
                textAnchor={site.id === 'aortic' ? 'end' : 'start'}
              >
                {site.name}
              </text>
            </g>
          );
        })}

        <text x="150" y="238" fontSize="8" fontWeight="700" fill="var(--text-muted, #64748B)" textAnchor="middle">
          All (RUSB) · People (LUSB) · Time (LLSB) · Money (Apex)
        </text>
      </svg>
    );
  };

  // Render Live Phonocardiogram Envelope SVG across S1 -> Systole -> S2 -> Diastole -> S1
  const renderPhonocardiogram = () => {
    const w = 420;
    const h = 152;
    const s1x = 58;
    const s2x = 205;
    const s1bX = 365;
    const baseY = 92;

    const scale =
      currentEffect.effect === 'louder' || currentEffect.effect === 'earlier_louder'
        ? 1.38
        : currentEffect.effect === 'softer' || currentEffect.effect === 'later_softer'
          ? 0.56
          : 1.0;

    const clickOffsetFrac =
      currentEffect.effect === 'earlier_louder' ? 0.34 : currentEffect.effect === 'later_softer' ? 0.72 : 0.54;
    const clickX = s1x + (s2x - s1x) * clickOffsetFrac;
    const osX = s2x + 36;

    const renderEnvelope = () => {
      const maxH = 34 * scale;
      if (murmur.shape === 'crescendo_decrescendo') {
        const mid = (s1x + s2x) * 0.5;
        return (
          <polygon
            points={`${s1x + 10},${baseY} ${mid},${baseY - maxH} ${s2x - 8},${baseY} ${mid},${baseY + maxH}`}
            fill="rgba(220, 38, 38, 0.24)"
            stroke="#DC2626"
            strokeWidth="1.6"
          />
        );
      }
      if (murmur.shape === 'holosystolic') {
        const hBox = maxH * 0.76;
        return (
          <rect
            x={s1x + 5}
            y={baseY - hBox}
            width={s2x - s1x - 10}
            height={hBox * 2}
            rx={3}
            fill="rgba(2, 132, 199, 0.22)"
            stroke="#0284C7"
            strokeWidth="1.6"
          />
        );
      }
      if (murmur.shape === 'late_systolic_click') {
        const hBox = maxH * 0.72;
        return (
          <g>
            <line x1={clickX} y1={baseY - 36} x2={clickX} y2={baseY + 36} stroke="#D97706" strokeWidth="2.8" />
            <polygon
              points={`${clickX + 3},${baseY - hBox * 0.55} ${s2x - 5},${baseY - hBox} ${s2x - 5},${baseY + hBox} ${clickX + 3},${baseY + hBox * 0.55}`}
              fill="rgba(217, 119, 6, 0.25)"
              stroke="#D97706"
              strokeWidth="1.5"
            />
            <text x={clickX} y={baseY - 40} fontSize="8" fontWeight="800" fill="#D97706" textAnchor="middle" className="svg-halo-text">
              Click
            </text>
          </g>
        );
      }
      if (murmur.shape === 'early_diastolic_decrescendo') {
        return (
          <polygon
            points={`${s2x + 6},${baseY - maxH} ${s1bX - 18},${baseY} ${s2x + 6},${baseY + maxH}`}
            fill="rgba(13, 148, 136, 0.24)"
            stroke="#0D9488"
            strokeWidth="1.6"
          />
        );
      }
      if (murmur.shape === 'opening_snap_rumble') {
        const hBox = maxH * 0.65;
        return (
          <g>
            <line x1={osX} y1={baseY - 32} x2={osX} y2={baseY + 32} stroke="#7C3AED" strokeWidth="2.6" />
            <polygon
              points={`${osX + 4},${baseY - hBox} ${s1bX - 38},${baseY - hBox * 0.45} ${s1bX - 10},${baseY - hBox * 0.85} ${s1bX - 10},${baseY + hBox * 0.85} ${s1bX - 38},${baseY + hBox * 0.45} ${osX + 4},${baseY + hBox}`}
              fill="rgba(124, 58, 237, 0.22)"
              stroke="#7C3AED"
              strokeWidth="1.5"
            />
            <text x={osX} y={baseY - 36} fontSize="8" fontWeight="800" fill="#7C3AED" textAnchor="middle" className="svg-halo-text">
              OS
            </text>
          </g>
        );
      }
      // Continuous PDA peaking at S2
      const hBox = maxH * 0.85;
      return (
        <polygon
          points={`${s1x + 8},${baseY - hBox * 0.35} ${s2x},${baseY - hBox} ${s1bX - 10},${baseY - hBox * 0.35} ${s1bX - 10},${baseY + hBox * 0.35} ${s2x},${baseY + hBox} ${s1x + 8},${baseY + hBox * 0.35}`}
          fill="rgba(220, 38, 38, 0.22)"
          stroke="#DC2626"
          strokeWidth="1.6"
        />
      );
    };

    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width={w}
        height={h}
        className="pv-loop-svg"
        role="img"
        aria-label={`Phonocardiogram showing ${murmur.name} during ${maneuverMeta.label}`}
      >
        <text x={14} y={16} fontSize="9.2" fontWeight="800" fill="var(--text, #0F172A)">
          Phonocardiogram: {murmur.shortName} · {maneuverMeta.shortLabel}
        </text>
        <rect x={s1x} y={24} width={s2x - s1x} height={18} rx={4} fill="rgba(220, 38, 38, 0.1)" />
        <text x={(s1x + s2x) / 2} y={36} fontSize="8" fontWeight="800" fill="#DC2626" textAnchor="middle">
          SYSTOLE
        </text>
        <rect x={s2x} y={24} width={s1bX - s2x} height={18} rx={4} fill="rgba(13, 148, 136, 0.1)" />
        <text x={(s2x + s1bX) / 2} y={36} fontSize="8" fontWeight="800" fill="#0D9488" textAnchor="middle">
          DIASTOLE
        </text>

        <line x1={22} y1={baseY} x2={w - 18} y2={baseY} stroke="var(--svg-ring, #CBD5E1)" strokeWidth="1.5" />

        {renderEnvelope()}

        {/* S1, S2, S1 bars */}
        {[
          { x: s1x, label: 'S1', hBar: 40 },
          { x: s2x, label: 'S2', hBar: 36 },
          { x: s1bX, label: 'S1', hBar: 40 },
        ].map((s, idx) => (
          <g key={`${s.label}-${idx}`}>
            <rect x={s.x - 4} y={baseY - s.hBar} width={8} height={s.hBar * 2} rx={3} fill="var(--text, #0F172A)" />
            <text x={s.x} y={baseY + s.hBar + 14} fontSize="8.5" fontWeight="800" fill="var(--text, #0F172A)" textAnchor="middle">
              {s.label}
            </text>
          </g>
        ))}
      </svg>
    );
  };

  const currentQuiz = shuffledQuiz[quizIdx % shuffledQuiz.length];

  return (
    <div className="module-stack">
      {/* Header & Tabs */}
      <section className="card">
        <div className="module-top-row">
          <div>
            <span className="badge badge-red">Stage 4 · Heart Sounds, Murmurs &amp; Bedside Maneuvers</span>
            <h2>Locations, Maneuvers, Extra Sounds &amp; Memory Hooks</h2>
            <p className="muted-text">
              Understand the pressure mechanics behind every murmur, test how bedside maneuvers alter its sound, define
              every board clue, and lock it in with sticky mnemonics.
            </p>
          </div>
          <div className="pill-tabs compact">
            <button type="button" className={`pill-tab ${tab === 'explorer' ? 'active' : ''}`} onClick={() => setTab('explorer')}>
              1. Murmur Explorer (9 Lesions)
            </button>
            <button type="button" className={`pill-tab ${tab === 'sounds_rules' ? 'active' : ''}`} onClick={() => setTab('sounds_rules')}>
              2. Extra Sounds (S1–S4) &amp; Rules
            </button>
            <button type="button" className={`pill-tab ${tab === 'quiz' ? 'active' : ''}`} onClick={() => setTab('quiz')}>
              3. Murmur &amp; Maneuver Quiz
            </button>
          </div>
        </div>
      </section>

      {/* TAB 1: MURMUR EXPLORER */}
      {tab === 'explorer' && (
        <>
          <section className="card">
            <div className="module-top-row">
              <div className="pill-tabs">
                {MURMUR_ORDER.map((id) => {
                  const done = pickedByMurmur[id] !== undefined && Boolean(maneuverSubmittedByMurmur[id]);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`pill-tab ${murmurId === id ? 'active' : ''}`}
                      onClick={() => selectMurmur(id)}
                    >
                      {done ? '✓ ' : ''}
                      {MURMUR_CATALOG[id].shortName}
                    </button>
                  );
                })}
              </div>

              <div className="toolbar-actions">
                <button
                  type="button"
                  className={`btn btn-sm ${studyMode === 'pogil' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => {
                    setStudyMode('pogil');
                    setManeuverId('baseline');
                  }}
                >
                  POGIL Mode (3-Stage)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${studyMode === 'review' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setStudyMode('review')}
                >
                  Quick Review All
                </button>
              </div>
            </div>

            <div className="auscultation-grid" style={{ marginTop: 12 }}>
              <div className="teaching-callout neutral" style={{ padding: 12, alignItems: 'center' }}>
                {renderChestMap()}
              </div>

              <div className="module-stack">
                <div className="teaching-callout neutral" style={{ padding: 12 }}>
                  <div className="module-top-row" style={{ marginBottom: 6 }}>
                    <span className={`maneuver-badge ${effectBadge.cls}`}>{effectBadge.label}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => playHeartbeatAudio('murmur')}
                    >
                      🔊 Listen to Cadence
                    </button>
                  </div>
                  {renderPhonocardiogram()}
                </div>

                {/* Live Bedside Maneuver Buttons (Locked during POGIL Stages 1–2 so waveform never spoils predictions) */}
                <div className="pill-tabs compact">
                  {MURMUR_MANEUVER_ORDER.map((mid) => {
                    const locked = !liveManeuversUnlocked && mid !== 'baseline';
                    return (
                      <button
                        key={mid}
                        type="button"
                        disabled={locked}
                        title={
                          locked
                            ? 'Complete Stage 1 & Stage 2 Maneuver Predictions below (or switch to Quick Review All) to unlock.'
                            : MURMUR_MANEUVERS[mid].label
                        }
                        className={`pill-tab ${effectiveManeuverId === mid ? 'active' : ''}`}
                        onClick={() => setManeuverId(mid)}
                      >
                        {locked ? '🔒 ' : ''}
                        {MURMUR_MANEUVERS[mid].shortLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="teaching-callout">
                  <strong>
                    {maneuverMeta.label}: {maneuverMeta.physiologyShift}
                  </strong>
                  <p>
                    {liveManeuversUnlocked
                      ? currentEffect.why
                      : 'POGIL Discovery Lock: Baseline cadence is unlocked to explore timing and shape. Complete Stages 1 & 2 below (or switch to Quick Review All) to unlock live bedside maneuver shifts.'}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="card atlas-detail-card">
            <div className="atlas-head">
              <div>
                <span className="badge badge-blue">{murmur.timing}</span>
                <h3>{murmur.name}</h3>
              </div>
              {liveManeuversUnlocked && <span className="badge badge-teal">{murmur.bestPosition}</span>}
            </div>

            {studyMode === 'pogil' && (
              <div className="pogil-progress-strip" role="status" aria-label="POGIL stage progress">
                <span className={`pogil-stage-pill ${answered ? 'is-done' : 'is-active'}`}>
                  1 · Figure Out Mechanism &amp; Shape
                </span>
                <span
                  className={`pogil-stage-pill ${
                    maneuverSubmitted ? 'is-done' : answered ? 'is-active' : ''
                  }`}
                >
                  2 · Predict 4 Bedside Maneuvers
                </span>
                <span className={`pogil-stage-pill ${liveManeuversUnlocked ? 'is-done' : ''}`}>
                  3 · Live Simulator &amp; Memory Hook
                </span>
              </div>
            )}

            {/* 1. WHAT IS HAPPENING + FIGURE IT OUT */}
            <div className="atlas-columns">
              <div className="teaching-callout neutral">
                <strong>1. What Is Physically Happening?</strong>
                <p>{murmur.whatIsHappening}</p>
              </div>

              <div className="pogil-card">
                <div className="qc-header">
                  <span className="badge badge-red">Stage 1 · Figure It Out First</span>
                  {answered && (
                    <strong className={pickedIdx === qShuffled.correctIndex ? 'pos-text' : 'neg-text'}>
                      {pickedIdx === qShuffled.correctIndex ? '✓ Deduced cleanly!' : '✗ Check physiology'}
                    </strong>
                  )}
                </div>
                <p className="qc-question">{murmur.figureItOut.question}</p>
                <div className="choice-row">
                  {qShuffled.choices.map((c, idx) => (
                    <button
                      key={c}
                      type="button"
                      disabled={answered}
                      className={`choice-btn ${answered && idx === qShuffled.correctIndex ? 'is-true-dx' : ''} ${
                        answered && pickedIdx === idx && idx !== qShuffled.correctIndex ? 'is-wrong-dx' : ''
                      }`}
                      onClick={() => setPickedByMurmur((prev) => ({ ...prev, [murmurId]: idx }))}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                {answered && (
                  <p className="qc-explanation">
                    <strong>Why:</strong> {murmur.figureItOut.explanation}
                  </p>
                )}
              </div>
            </div>

            {/* STAGE 2: PREDICT 4 BEDSIDE MANEUVERS BEFORE UNLOCKING LIVE SIMULATOR */}
            {studyMode === 'pogil' && answered && (
              <div className="pogil-card">
                <div className="qc-header">
                  <span className="badge badge-blue">Stage 2 · Predict the 4 Bedside Maneuvers</span>
                  {maneuverSubmitted && (
                    <strong className="pos-text">
                      {
                        PREDICTED_MANEUVER_IDS.filter(
                          (mid) => currentManeuverPicks[mid] === bucketManeuverEffect(murmur.maneuvers[mid].effect)
                        ).length
                      }
                      /4 correct · Live Simulator Unlocked!
                    </strong>
                  )}
                </div>
                <p className="muted-text" style={{ margin: '0 0 8px' }}>
                  Use each maneuver’s preload/afterload shift below to deduce whether turbulent gradient or prolapse volume
                  makes this murmur louder, softer, or unchanged before unlocking the live simulator.
                </p>

                <div className="pogil-arrow-grid">
                  {PREDICTED_MANEUVER_IDS.map((mid) => {
                    const mMeta = MURMUR_MANEUVERS[mid];
                    const mEff = murmur.maneuvers[mid];
                    const trueBucket = bucketManeuverEffect(mEff.effect);
                    const userBucket = currentManeuverPicks[mid];
                    const isCorrect = maneuverSubmitted && userBucket === trueBucket;
                    const isWrong = maneuverSubmitted && userBucket !== trueBucket;
                    const badge = formatEffectBadge(mEff.effect);

                    return (
                      <div
                        key={mid}
                        className={`pogil-arrow-row ${isCorrect ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''}`}
                      >
                        <div style={{ flex: 1, minWidth: 200 }}>
                          <strong>{mMeta.label}</strong>
                          <p className="muted-text" style={{ margin: '2px 0 0', fontSize: '0.8rem' }}>
                            {mMeta.physiologyShift}
                          </p>
                          {maneuverSubmitted && (
                            <p style={{ margin: '4px 0 0', fontSize: '0.82rem' }}>
                              <span className={`maneuver-badge ${badge.cls}`} style={{ marginRight: 6 }}>
                                {badge.label}
                              </span>
                              {mEff.why}
                            </p>
                          )}
                        </div>
                        <div className="pogil-arrow-btns">
                          {(
                            [
                              { id: 'louder', label: '▲ Louder / Earlier' },
                              { id: 'same', label: '↔ Unchanged' },
                              { id: 'softer', label: '▼ Softer / Later' },
                            ] as Array<{ id: ManeuverBucket; label: string }>
                          ).map((opt) => {
                            const selected = userBucket === opt.id;
                            const showTrue = maneuverSubmitted && trueBucket === opt.id;
                            const showWrongPick = maneuverSubmitted && selected && trueBucket !== opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={maneuverSubmitted}
                                className={`pogil-arrow-btn ${selected && !maneuverSubmitted ? 'is-selected' : ''} ${
                                  showTrue ? 'is-correct' : ''
                                } ${showWrongPick ? 'is-wrong' : ''}`}
                                onClick={() =>
                                  setManeuverPicksByMurmur((prev) => ({
                                    ...prev,
                                    [murmurId]: { ...(prev[murmurId] ?? {}), [mid]: opt.id },
                                  }))
                                }
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!maneuverSubmitted && (
                  <div className="toolbar-actions" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={!allFourManeuversPicked}
                      onClick={() =>
                        setManeuverSubmittedByMurmur((prev) => ({
                          ...prev,
                          [murmurId]: true,
                        }))
                      }
                    >
                      Check Maneuver Predictions &amp; Unlock Live Simulator →
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* STAGE 3: DEFINED CHANGES & MEMORY HOOK */}
            {liveManeuversUnlocked ? (
              <div className="module-stack" style={{ marginTop: 6 }}>
                <div>
                  <h4 style={{ marginBottom: 8 }}>3. Define All Clinical &amp; Maneuver Changes</h4>
                  <div className="defined-changes-grid">
                    {murmur.definedChanges.map((item) => (
                      <div key={item.label} className="change-row">
                        <span className="change-dir-badge is-special">★</span>
                        <div>
                          <strong>{item.label}</strong>
                          <p>{item.value}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="defined-changes-grid">
                  {MURMUR_MANEUVER_ORDER.filter((m) => m !== 'baseline').map((mid) => {
                    const mEff = murmur.maneuvers[mid];
                    const badge = formatEffectBadge(mEff.effect);
                    return (
                      <div key={mid} className="change-row">
                        <span className={`maneuver-badge ${badge.cls}`}>{badge.label}</span>
                        <div>
                          <strong>{MURMUR_MANEUVERS[mid].label}</strong>
                          <p>{mEff.why}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="memory-hook-card">
                  <span className="badge badge-teal">3. Memorable Way to Memorize It</span>
                  <h4 style={{ marginTop: 6 }}>{murmur.memoryHook.title}</h4>
                  <p className="memory-mnemonic">{murmur.memoryHook.mnemonic}</p>
                  <p className="memory-story">{murmur.memoryHook.visualStory}</p>
                </div>
              </div>
            ) : (
              <div className="teaching-callout">
                <strong>
                  {answered
                    ? 'Stage 2 Required to Unlock Stage 3 & Live Maneuver Simulator:'
                    : 'Locked Until Reasoned Through:'}
                </strong>
                <p>
                  {answered
                    ? 'Predict the 4 bedside maneuvers above to unlock the full clinical table, memory hook, and live phonocardiogram maneuvers — or click Quick Review All.'
                    : 'Use the chest map hotspot, baseline timing cadence, and physical flow mechanism above to solve Stage 1 — or click Quick Review All.'}
                </p>
              </div>
            )}
          </section>
        </>
      )}

      {/* TAB 2: EXTRA HEART SOUNDS (S1-S4) & MASTER MANEUVER RULES */}
      {tab === 'sounds_rules' && (
        <div className="module-stack">
          <section className="card">
            <h3>Extra Heart Sounds (S1, S2, S3 &amp; S4) — Mechanism, Changes &amp; Memory Hooks</h3>
            <div className="atlas-columns" style={{ marginTop: 12 }}>
              {EXTRA_HEART_SOUNDS.map((sound) => (
                <div key={sound.id} className="pogil-card">
                  <div className="module-top-row">
                    <div>
                      <span className="badge badge-blue">{sound.cadence}</span>
                      <h4 style={{ marginTop: 4 }}>{sound.title}</h4>
                      <small className="muted-text">{sound.timing}</small>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => playHeartbeatAudio(sound.id)}
                    >
                      🔊 Listen
                    </button>
                  </div>

                  <p style={{ fontSize: '0.86rem' }}>
                    <strong>What’s Happening:</strong> {sound.whatIsHappening}
                  </p>
                  <ul className="criteria-list">
                    {sound.definedChanges.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                  <div className="memory-hook-card" style={{ padding: 10 }}>
                    <strong style={{ fontSize: '0.82rem' }}>Memory Hook:</strong> {sound.memoryHook.mnemonic}
                    <p className="memory-story" style={{ marginTop: 3 }}>
                      {sound.memoryHook.visualStory}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h3>5 Memorable Master Rules for All Locations &amp; Maneuvers</h3>
            <div className="defined-changes-grid" style={{ marginTop: 12 }}>
              {MASTER_MANEUVER_RULES.map((rule) => (
                <div key={rule.title} className="teaching-callout neutral">
                  <strong>{rule.title}</strong>
                  <p>{rule.rule}</p>
                  <p style={{ marginTop: 4 }} className="muted-text">
                    {rule.why}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h3>Master Bedside Maneuver Matrix (Side-by-Side Summary)</h3>
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <table className="murmur-matrix-table">
                <thead>
                  <tr>
                    <th>Lesion (Site)</th>
                    <th>Timing</th>
                    <th>Squatting (↑Pre/After)</th>
                    <th>Valsalva / Stand (↓Pre)</th>
                    <th>Handgrip (↑After)</th>
                    <th>Inspiration</th>
                  </tr>
                </thead>
                <tbody>
                  {MURMUR_ORDER.map((id) => {
                    const item = MURMUR_CATALOG[id];
                    const sq = formatEffectBadge(item.maneuvers.squatting.effect);
                    const val = formatEffectBadge(item.maneuvers.valsalva.effect);
                    const hg = formatEffectBadge(item.maneuvers.handgrip.effect);
                    const ins = formatEffectBadge(item.maneuvers.inspiration.effect);
                    return (
                      <tr key={id}>
                        <td>
                          <strong>{item.shortName}</strong>
                        </td>
                        <td>{item.timing === 'Diastolic (Always Pathologic)' ? 'Diastolic' : item.timing}</td>
                        <td>
                          <span className={`maneuver-badge ${sq.cls}`}>{sq.label}</span>
                        </td>
                        <td>
                          <span className={`maneuver-badge ${val.cls}`}>{val.label}</span>
                        </td>
                        <td>
                          <span className={`maneuver-badge ${hg.cls}`}>{hg.label}</span>
                        </td>
                        <td>
                          <span className={`maneuver-badge ${ins.cls}`}>{ins.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: MURMUR & MANEUVER QUIZ */}
      {tab === 'quiz' && (
        <section className="card orientation-quiz-card">
          <div className="module-top-row">
            <div>
              <span className="badge badge-teal">Step 1 Murmurs, Buzzwords &amp; Maneuvers Quiz</span>
              <h3>Diagnose from Location, Maneuver Shifts &amp; Cadence</h3>
            </div>
            <div className="stats-strip">
              <div className="stat-pill">
                <span>Score</span>
                <strong>
                  {quizCorrect}/{quizTotal}
                </strong>
              </div>
              <div className="stat-pill">
                <span>Question</span>
                <strong>
                  {quizIdx + 1}/{shuffledQuiz.length}
                </strong>
              </div>
            </div>
          </div>

          <h4 className="quiz-prompt">{currentQuiz.prompt}</h4>
          <div className="mcq-list">
            {currentQuiz.choices.map((c, idx) => {
              const answeredQ = quizPick !== null;
              const isTrue = idx === currentQuiz.correctIndex;
              const isPicked = quizPick === idx;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={answeredQ}
                  className={`mcq-option ${answeredQ && isTrue ? 'mcq-correct' : ''} ${
                    answeredQ && isPicked && !isTrue ? 'mcq-wrong' : ''
                  }`}
                  onClick={() => {
                    setQuizPick(idx);
                    setQuizTotal((n) => n + 1);
                    if (isTrue) setQuizCorrect((n) => n + 1);
                  }}
                >
                  <span className="mcq-letter">{String.fromCharCode(65 + idx)}</span>
                  <span className="mcq-text">{c}</span>
                </button>
              );
            })}
          </div>

          {quizPick !== null && (
            <div className={`quiz-feedback ${quizPick === currentQuiz.correctIndex ? 'pass' : 'fail'}`}>
              <strong>{quizPick === currentQuiz.correctIndex ? '✓ Exact!' : '✗ Review rule:'}</strong>
              <p>{currentQuiz.explanation}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setQuizPick(null);
                  setQuizIdx((i) => (i + 1) % shuffledQuiz.length);
                }}
              >
                Next Murmur Case →
              </button>
            </div>
          )}
        </section>
      )}

      <div className="stage-cta-bar">
        <div>
          <strong>Ready to test diagnosis blindly across Wiggers, PV loops &amp; murmurs?</strong>
          <span className="muted-text"> Advance to Stage 5 for Spaced-Repetition MCQ mastery.</span>
        </div>
        <button type="button" className="btn btn-teal btn-lg" onClick={onGoToChallenge}>
          Launch Spaced-Repetition MCQ →
        </button>
      </div>
    </div>
  );
};
