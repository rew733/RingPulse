---
name: "ringpulse-pro-boxing-coach"
description: >
  Domain-specific architectural, visual, 3D WebGL, video-sync, and Arabic RTL
  development skill for RingPulse Pro — an interactive boxing training app with
  Three.js 3D props, realistic Sparring AI, real fighter video playback, camera
  pose tracking, Web Audio/TTS coaching, and server-side Gemini coaching routes.
---

# RingPulse Pro — Development & Design Skill

Use this skill whenever extending, restyling, debugging, or adding drills to **RingPulse Pro**. It encodes the app's visual identity, 3D biomechanics contracts, active-round UX invariants, and exhaustive TypeScript checklists so every update remains consistent and production-ready.

---

## 1. Visual Design System (Editorial Studio Identity)

All primary tabs (`الرئيسية`, `التدريبات`, `الجدول`, `ملفي`, `المزيد`) share one unified modern athletic-editorial design system inspired by `HomeHubView.tsx`:

- **Brand Chrome**:
  - Top bar (`TopBar.tsx`) and mobile 5-tab bottom navigation (`App.tsx`) use jet-black (`bg-black`) with `RINGPULSE PRO` bold italic display typography and crimson (`#EF1F1F`) active indicators.
- **60-30-10 Color Discipline on All Tab Surfaces**:
  - **60% Canvas**: Pure white (`bg-white`) with deep jet-black ink (`text-[#0B0D11]`) and muted slate secondary text (`text-[#64748B]`).
  - **30% Surfaces**: Clean studio cards (`bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl`), segmented tracks (`bg-[#F1F5F9] border border-[#E2E8F0] rounded-xl`), and subtle hairline dividers (`border-[#E5E7EB]`).
  - **Editorial Dark Contrast Anchors**: Selective jet-black (`bg-[#0B0D11] text-white`) hero cards (e.g., Fight Night career banner, Form Score card, Breathing Pacer ring, Freestyle Round Timer) echo the high-contrast photographic cards on `HomeHubView`.
  - **10% Accent**: Boxing crimson (`#EF1F1F` / `#DC2626`) reserved strictly for primary CTAs, active workout mode pills/underlines, and fight-critical highlights.
- **WCAG AA Semantic Text on Light Surfaces**:
  - Success: `text-[#059669]` (never washed-out `#6EE7B7` on white).
  - Caution / Timing: `text-[#D97706]` (never pale `#FEF3C7` on white).
  - Defense / Info: `text-[#0284C7]` (never pale `#BAE6FD` on white).
  - Danger / Power: `text-[#DC2626]`.
- **Zero-Pill Metadata & Clean Typography**:
  - Display metrics, timers, BPM, and scores always use `font-mono-tabular`.
  - Keep metadata unboxed with `·` separators rather than pill badge clusters.
  - Keep the 3D/Video arena stage (`ArenaViewport.tsx`) dark so the 3D studio ring, bags, sticks, and video fighter pop with full contrast.

---

## 2. Distraction-Free Active Round Invariant

Whenever a round is running (`isImmersiveRound` in `src/App.tsx`):

1. Hide `TopBar`, the workout sub-tab underline bar, `ControlDock`, mobile bottom navigation, and floating canvas overlays that would obscure the boxer or 3D prop.
2. Render **only** the slim solid-black top strip above `ArenaViewport` with:
   - Stop (`توقف`) and Cancel (`إلغاء`) controls,
   - Tabular live counters (hits, dodges, breaks, judges score),
   - Round clock,
   - Single-line live callout / combo strip.
3. If an interactive drill requires touch buttons during an active round (e.g., `timingrope`), render a slim solid-black bar strictly **below** `ArenaViewport` with zero overlap on the 3D canvas.

---

## 3. Adding or Updating a 3D Training Mode

Whenever introducing or modifying a `TrainingMode` (such as `timingrope`, `sticks`, `heavybag`, `slipbag`, `speedbag`, `cobra`, `mitts`):

1. **Types (`src/types/boxing.ts`)**:
   - Add the mode ID to `TrainingMode` (and `InteractiveSubMode` if inside `التفاعل والأكياس`).
   - Define any mode-specific HUD state interface and settings fields in `TrainingSettings`.
2. **3D Prop (`src/three/TrainingProps.ts`)**:
   - Use procedural geometries/textures (`proceduralTextures.ts`) so there are zero external asset 404s.
   - Pre-allocate reusable `THREE.Vector3` / `Euler` objects; **never** allocate inside `update(dt)`.
   - Use frame-rate independent damping (`THREE.MathUtils.damp`) and clean up all geometries/materials in `dispose()`.
3. **Scene Orchestration (`src/three/BoxingSceneEngine.ts`)**:
   - Instantiate the prop, wire visibility inside `setMode()`, call `update(dt)` in the render loop, expose trigger methods, and dispose on teardown.
4. **Exhaustive Mode Maps**:
   - Update every `Record<TrainingMode, ...>` map in:
     - `src/App.tsx`
     - `src/components/WorkoutBuilderModal.tsx`
     - `src/components/PostWorkoutReportModal.tsx`
     - `src/services/aiCoachClient.ts`
5. **Controls & Active HUD**:
   - Add light-editorial controls in `src/components/ControlDock.tsx`.
   - Wire round-loop events, camera/touch/keyboard handlers, and active-round HUD counters in `src/App.tsx` and `src/components/ArenaViewport.tsx`.

---

## 4. 3D Biomechanics & Performance Rules

- **POV Camera**: `CAMERA_PRESETS.pov` sits at `[0, 1.52, 2.42]` looking at `[0, 1.44, 0.78]`. Never allow prop tips (`SparringSticks3D`, `TimingRope3D`, `CobraBag3D`) to clip past `z = 2.42`.
- **Sparring Sticks (`SparringSticks3D`)**:
  - Local stick axis extends along `+Z` (`TIP_LEN = 0.67`) with `rotation.order = 'YXZ'`.
  - Straight `jab` and `cross` attacks must travel along a diagonal vector from the coach's shoulder guard straight into the user's centerline face (`x = 0, y ≈ 1.51, z ≈ 2.24–2.26`).
- **Timing Rope (`TimingRope3D`)**:
  - Orbits around `HeavyBag3D` (`z ≈ 0.80`) with clear open vs. blocked front-lane detection, break/tangle rebound physics on mistimed punches, and simultaneous coach stick evasion + counter window bonuses.
- **No Blur Over WebGL**: Never put CSS `backdrop-blur` on overlays floating over the WebGL canvas.

---

## 5. Video Fighter, Audio & Arabic RTL Standards

- **Video Sync (`VideoFighterStage.tsx`)**: Automatically adapt `playbackRate` to match callout tempo and respect `mirrorView` identically to the 3D scene.
- **Audio (`audioEngine.ts`)**: All bells, impacts, clappers, rope snaps, and breathing cues run through Web Audio with user-gesture unlock and mobile vibration support.
- **Arabic-First Copy**: Maintain natural, idiomatic Arabic (`dir="rtl"`) alongside English (`lang === 'en'`) across every control, drill, alert, and modal.
- **Browser & Security Safety**: Keep Gemini API calls behind `server.ts` `/api/*` routes; never use `window.alert`, `window.confirm`, or `window.open`; never expose secrets in `VITE_*` variables.

---

## 6. Verification Gate

Before completing any task on RingPulse Pro, always verify:

```bash
npm run lint   # Zero TypeScript errors (tsc --noEmit)
npm run build  # Clean Vite production build
```
