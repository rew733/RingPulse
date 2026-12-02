# AGENTS.md — RingPulse Pro

Operational guide and architectural constitution for AI coding agents working on **RingPulse Pro** (an Arabic-first, RTL interactive boxing coach combining Three.js 3D training props, video fighter playback, realistic Sparring AI, camera motion tracking, Web Audio/TTS coaching, and a server-side Gemini coaching API).

---

## 1. Tech Stack & Commands

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@import "tailwindcss";` in `src/index.css`), Three.js, Motion, Lucide icons, MediaPipe Tasks Vision (`@mediapipe/tasks-vision`).
- **Backend**: Express (`server.ts`) running on **port `3000`** with `vite.middlewares` mounted in development and server-side `@google/genai` endpoints under `/api/*`.
- **Persistence**: Client-side `localStorage` and IndexedDB (`src/utils/fighterVideoDb.ts`) for custom fighter video clips, schedules, career progress, and workout logs.

### Essential Commands
```bash
npm run dev     # Start full-stack dev server (tsx server.ts on port 3000)
npm run lint    # Strict TypeScript check (tsc --noEmit)
npm run build   # Production Vite bundle
npm run start   # Production server (node server.ts)
```

> **Verification rule**: After any code change, always run **both** `npm run lint` and `npm run build` and ensure zero errors before finishing.

---

## 2. Repository Map

- `server.ts` — Express server, `/api/health`, and server-side Gemini AI coach routes (`/api/ai/*`).
- `src/App.tsx` — Root application shell, navigation tabs, workout round lifecycle, full-screen active-round layout, and coordination across 3D, video, audio, camera, and sparring state.
- `src/types/boxing.ts` — Shared TypeScript types (`TrainingMode`, punches, defensive actions, sparring archetypes, drills, profiles).
- `src/three/` — Real-time 3D WebGL arena and props:
  - `BoxingSceneEngine.ts` — Renderer, studio lighting, `CAMERA_PRESETS` (`pov` camera at `[0, 1.52, 2.42]` targeting `[0, 1.44, 0.78]`), mode visibility, and render loop.
  - `BoxerRig.ts` — Procedural 3D boxer skeleton, punches, guard, slips, rolls, and footwork animations.
  - `TrainingProps.ts` — `FocusMitts3D`, `HeavyBag3D`, `SparringSticks3D`, `CobraBag3D`, `SpeedBag3D`, `SlipBag3D`.
  - `proceduralTextures.ts` — Procedural canvas/data textures (zero external asset 404s).
- `src/engine/sparringAI.ts` — Realistic sparring opponent behavior engine (offense, defense, slips, guard, retreats, pivots, feints, stamina/cadence).
- `src/components/` — Modular UI views:
  - `HomeHubView.tsx` — Clean white studio-card Home Hub landing page.
  - `TopBar.tsx` — Jet-black `RINGPULSE PRO` italic header and quick actions.
  - `ArenaViewport.tsx` — Unified 3D/video training stage container.
  - `VideoFighterStage.tsx` — Real fighter video player with auto-synced playback rate and mirror support.
  - `ControlDock.tsx` — Mode-specific training controls, speed/pace selectors, and defense/punch inputs.
  - `DrillsHubPanel.tsx`, `ExtrasHubPanel.tsx`, `FighterStudioPanel.tsx`, `ProfileSetupPanel.tsx`, `ProgressAnalytics.tsx`, `FootworkCompass.tsx`, and workout/career modals (`WorkoutBuilderModal.tsx`, `PostWorkoutReportModal.tsx`, `ProgramsModal.tsx`, `CampsModal.tsx`, `ChallengesModal.tsx`, `FighterCardModal.tsx`, `ReplayModal.tsx`, `GuideModal.tsx`).
- `src/hooks/` — `useCameraTracker.ts` (MediaPipe pose/guard/dodge tracking), `useBagAccelerometer.ts` (device motion hit detection).
- `src/utils/` — `audioEngine.ts` (Web Audio bell/impacts/breathing/TTS), `fighterProfile.ts`, `fighterVideoDb.ts` (IndexedDB video clip store & splitter persistence).
- `src/data/` — `boxingData.ts`, `newDrillsData.ts`, `trainingPrograms.ts`, `extrasData.ts`.
- `src/services/aiCoachClient.ts` — Typed client for `/api/ai/*` with safe offline fallbacks.

---

## 3. Non-Negotiable Product & UX Invariants

Preserve these behaviors across every future feature or refactor:

1. **Distraction-Free Full-Screen Active Round Mode**
   - While a training round is running (`isRunning`), hide `TopBar`, mode tabs, `ControlDock`, bottom navigation, and all floating overlays that could cover the fighter or 3D viewport.
   - Keep **only** the slim solid-black strip above the viewport showing round timer, hit/defense counters, current callout/instruction, and Stop/Cancel controls so the fighter is 100% unobstructed.

2. **3D Sparring Sticks (`SparringSticks3D`) Biomechanics**
   - In `src/three/TrainingProps.ts`, sticks extend along local `+Z` (`TIP_LEN = 0.67`) and use `rotation.order = 'YXZ'`.
   - Straight punches (`jab`, `cross`) **must** launch from the coach's shoulder guard and drive along a true diagonal vector straight toward the user's centerline face (`x = 0, y ≈ 1.51, z ≈ 2.24–2.26`), with non-punching hand tightening in guard.
   - Never let straight sticks move parallel along side lanes, and never let any stick tip (`jab`, `cross`, `lead_hook`, `rear_hook`, `uppercut`) pass behind the POV camera (`z = 2.42`).

3. **Realistic Sparring AI Behavior**
   - In `src/engine/sparringAI.ts`, the opponent must fight like a real boxer — mixing guard blocks, slips, rolls, retreats, pivots/footwork, feints, and realistic punch tempo based on archetype and pace — never spamming non-stop punches at unrealistic speed.

4. **Auto-Synced Video Fighter & Speech Tempo**
   - `VideoFighterStage.tsx` must automatically adapt video `playbackRate` to stay synchronized with speech/callout tempo regardless of how fast the user sets training speed.
   - Mirror mode (`عكس` / `mirrorView`) must remain consistent across both the 3D canvas and the video fighter stage.

5. **Visual Identity & Arabic RTL Standards**
   - Keep the app Arabic-first (`dir="rtl"`) with clear, natural Arabic copy across buttons, labels, drills, and notifications.
   - Preserve the visual shell: crisp white `HomeHubView`, jet-black `RINGPULSE PRO` header (`TopBar`), and the 5-tab mobile bottom navigation (`الرئيسية`, `التدريبات`, `الجدول`, `ملفي`, `المزيد`).
   - Do not add debug logs, telemetry banners, API key inputs, or unrequested AI chat widgets into the UI.

---

## 4. Coding, 3D Performance & Security Conventions

- **Styling**: Tailwind CSS utility classes only (no inline `style` hacks unless dynamically computed values like transforms/percentages; no extra CSS files).
- **WebGL & Three.js**:
  - Never apply CSS `backdrop-filter` / `backdrop-blur` on overlays positioned over the WebGL canvas.
  - Avoid allocating `THREE.Vector3` / `Matrix4` / `Quaternion` objects inside per-frame `update()` loops; use frame-rate independent damping (`THREE.MathUtils.damp(..., dt)`).
  - Always dispose created geometries, materials, and textures in `dispose()`.
  - Keep all textures and audio 100% procedural or backed by verified local `/public/assets/*` files.
- **Type Safety on Mode Changes**:
  - Whenever adding or renaming a `TrainingMode` in `src/types/boxing.ts`, update every exhaustive `Record<TrainingMode, ...>` map across `src/App.tsx`, `src/components/WorkoutBuilderModal.tsx`, `src/services/aiCoachClient.ts`, and `src/three/BoxingSceneEngine.ts`.
- **Environment & Browser Safety**:
  - Never expose `GEMINI_API_KEY` or secrets to client code (`VITE_*` is public only); keep AI requests behind `server.ts` `/api/*` routes with sanitized/clamped inputs.
  - Never use `window.alert`, `window.confirm`, or `window.open` (the app runs inside an iframe and mobile webview).
  - Do not rename `metadata.json`'s `name` (`RingPulse`) or remove its permissions/capabilities.
