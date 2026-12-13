# Cardiac Cycle Studio — Live Classroom & Take-Home Physiology Teaching

An interactive medical education web application for teaching the **cardiac cycle, Wiggers diagram, pressure-volume (PV) loops, valve dynamics, heart sounds/murmurs, and hemodynamic physiology** — built mobile-first with two integrated modes:

1. **Live Classroom Mode (`#/` & `#/instructor`)** — Instructor-led live teaching with real-time synced laser pointer, pinned labels on the Wiggers diagram, synchronized cycle phase/time scrubbing, live reasoning polls, dynamic teaching talking points, and student performance analytics.
2. **Take-Home Self-Study Studio (`#/take-home`)** — Independent 5-stage active-learning workflow separated onto `#/take-home`.

---

## Features

### 1. Live Classroom Mode (`#/` Student · `#/instructor` Console · `#/join/<CODE>`)
- **Zero-Config Local Multi-Tab Sync** (works immediately out of the box via `BroadcastChannel` + `localStorage`) plus **Optional Firebase Realtime Database** for multi-device / cross-room classrooms (configurable via `.env.local` or the runtime **Sync & Settings** modal — no credentials baked into the bundle).
- **Instructor Console (`#/instructor`, default passcode `CARDIAC101`)**:
  - Create or resume a 6-character room code and open the **QR Join Modal** for students to join on phones or laptops.
  - **Warm-Up Orientation Mode**: Walk students through live synced **Cardiac Action Potentials & E-C Coupling**, **Volumes & Frank-Starling Law (EDV, ESV, SV, CO)**, **Guyton Venous Return vs. CO Curves**, the **7 Wiggers Phases**, and a real-time **Preload / Afterload / Contractility Lab** before diving into pathology cases.
  - Select from curated physiology/pathology classroom cases (Aortic Stenosis, Mitral Regurgitation, Heart Failure / HFrEF, Cardiac Tamponade, Severe Exercise / Sympathetic Surge, Aortic Regurgitation, Mitral Stenosis, Normal Resting) or build a custom hemodynamic case.
  - **Point Live (`🎯`)** & **Pin Label (`🏷️`)**: Click or tap anywhere on the interactive Wiggers diagram (AoP, LVP, LAP, LVEDV/LVESV, JVP, ECG, Phonocardiogram) to stream a live red laser pointer or drop labeled anatomical/hemodynamic pins straight onto every student's screen.
  - **Live Poll Workflow (`Open Poll` → `Reveal & Debrief`)**: Launch a blind multiple-choice + reasoning prompt, review anonymized student responses in real time, **Spotlight Reasoning** on the main stage, and reveal the diagnosis alongside phase-by-phase hemodynamic talking points.
  - **Student Progress & Analytics**: Live roster, per-student accuracy and streak tracking, case breakdown, and CSV / JSON session export.

### 2. Take-Home Self-Study Studio (`#/take-home`)
- **01 Physiology Foundations**: Comprehensive 8-lesson USMLE Step 1 cardiac physiology progression covering **Ventricular & SA Nodal Action Potentials + E-C Coupling (CICR)**, **Volumes / Starling / Fick / MAP / Poiseuille**, **Guyton Venous Return & CO Curves**, **PV Loop Blueprint**, **7 Wiggers Phases & Diastolic Coronary Perfusion**, **Crossovers, JVP & Respiratory S2 Splitting**, **Law of Laplace, Baroreceptors & Bedside Maneuvers**, and an 18-question readiness quiz.
- **02 Step 1 Physiology Drills**: 3 endless blind drill modes — **Wiggers & PV Mechanics** (with shuffled phase choices and hidden pre-answer telemetry), **Step 1 Up/Down Arrow Matrix** (autonomic/drug/hemodynamic reflex prediction), and **Quantitative Step 1 Formulas** (Fick CO, MAP, TPR, Poiseuille r⁴, Coronary CPP).
- **03 Pathology Atlas**: Interactive side-by-side hemodynamic simulator covering Aortic Stenosis, Aortic Regurgitation, Mitral Stenosis, Mitral Regurgitation, HFrEF, Tamponade, and Exercise Surge with live Preload/Afterload/Contractility/HR sliders.
- **04 Spaced-Repetition MCQ**: SM-2 style mastery queue (`cardiac-cycle-srs-v1`) tracking due items and per-condition proficiency.
- **05 Speed Blitz & Leaderboard**: Purely for-fun timed diagnosis sprint (`cardiac-cycle-leaderboard-v1`), completely isolated from Spaced-Repetition mastery history.

### 3. Mobile-First & Theme Support
- Light and Dark clinical color themes persisted via `localStorage` (`cardiac-studio-theme`).
- Horizontally scrollable `.ecg-scroll-viewport` for the high-resolution Wiggers diagram on narrow viewports (`390px`), fluid SVGs for the PV Loop and Animated Heart Model, `44px+` touch targets, and zero horizontal page overflow.

---

## Development & Verification

```bash
npm install
npm test
npm run build
```

Run locally:

```bash
npm run dev
```

Navigate to:
- Student Classroom: `http://localhost:5173/#/`
- Instructor Console: `http://localhost:5173/#/instructor` (passcode: `CARDIAC101`)
- Take-Home Self-Study: `http://localhost:5173/#/take-home`

---

## Optional Multi-Device Firebase Setup

For cross-device classroom syncing over the internet:
1. Copy `.env.example` to `.env.local` and supply your Firebase project credentials, **or** open **Sync & Settings** inside the app and paste the config at runtime.
2. Deploy `database.rules.json` to Firebase Realtime Database.
