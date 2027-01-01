# AGENTS.md — Vacuum (Procedural 3D Mobile Web Game)

## Stack & Commands
- Stack: TypeScript (strict), Vite, `@babylonjs/core` (ES modules only; never import monolithic `babylonjs`), `earcut` (must be passed explicitly to `ExtrudePolygon` / `PolygonMeshBuilder`, never assumed global). Zero external 3D/texture/audio assets or CDN calls.
- Commands: `npm install`, `npm run dev`, `npm run build`, `npx tsc --noEmit`.
- Gate: Every task must pass `npx tsc --noEmit && npm run build`. Do not install heavy test/browser binaries (e.g., Playwright/Chromium) unless explicitly requested.
- Deploy: Public GitHub repo (`Vacuum`) on GitHub Pages. Keep `base: './'` in `vite.config.ts`. No secrets, tokens, or API keys.

## Language & Architecture
- Code, identifiers, comments, commits: English. In-game UI labels: Turkish (`tr-TR`).
- Modules (create only for active phase; no empty future stubs):
  - `src/core/` (engine, scene, lighting, quality presets, texture/material cache)
  - `src/robot/` (body, wheels, brushes, sensors, dirt/mop state)
  - `src/arm/` (multi-joint arm, gripper, IK/pick-and-place)
  - `src/station/` (dock base, dustbin empty, mop wash)
  - `src/npc/` (articulated procedural humans, patrol + rescue AI)
  - `src/houses/` (rooms, furniture, obstacles, floor cleanliness maps)
  - `src/ui/` (mobile touch HUD, settings, Turkish labels)
- Asset-swap readiness: Isolate procedural geometry in factory functions (`createRobot`, `createArm`, `createNpc`, etc.) returning a root `TransformNode` + typed control handle so `.glb` models can replace them later without touching game logic.
- Simulation stability: Clamp per-frame delta time (`Math.min(dtSec, 0.05)`) to prevent physics/AI tunneling on mobile tab switches.

## Procedural 3D & PBR Standards
- Scale: `1 unit = 1 meter`, `Y-up`, Babylon left-handed coords. Robot diameter ~0.35m, ceiling ~2.6m, realistic furniture proportions.
- Geometry: Never ship bare boxes/spheres for visible hero objects. Build hierarchical multi-part `TransformNode` assemblies using `CreateLathe`, `ExtrudePolygon`, `CreateTube`, beveled profiles, and trim details.
- PBR textures: Generate procedural `albedo`, `bump/normal`, and packed `metallicRoughness` textures via `DynamicTexture`/canvas (wood parquet, marble, ceramic, fabric, brushed metal, rubber). Set `useRoughnessFromMetallicTextureGreen = true`, `useMetallnessFromMetallicTextureBlue = true`, `useRoughnessFromMetallicTextureAlpha = false` when using `metallicTexture`.
- GPU memory: Cache/reuse generated textures and materials in `src/core/`; never allocate textures inside frame loops. Dispose unused scene resources on house switches.
- Lighting & shadows: Zero external `.env` downloads. Use procedural IBL/hemispheric + directional warm key & cool fill lighting. Use `PCF` soft shadows on WebGL2 (avoid `ESM` artifacts on mobile GPUs).
- Audio: Web Audio API procedural synthesis only (unlocked on first user gesture, optional per phase).

## Mobile & Performance Rules
- Enforce `touch-action: none; user-select: none; overscroll-behavior: none;` on canvas/root and `viewport-fit=cover` in `index.html`.
- DPR clamping (Babylon inverse scale): `hardwareScalingLevel = 1 / Math.min(window.devicePixelRatio || 1, maxDpr)`.
- Runtime presets: `Düşük` (`maxDpr=1.0`, shadows off or 512), `Orta` (`maxDpr=1.5`, PCF 1024), `Yüksek` (`maxDpr=2.0`, PCF 2048).
- Controls: Support both touch (virtual joystick + action buttons) and desktop (WASD/Arrows + mouse/keys).
- Caching: Keep `manifest.webmanifest` / mobile fullscreen meta tags; do NOT add an aggressive offline Service Worker until explicitly requested (breaks live GitHub Pages testing).

## Scope & Quota Discipline
- Edit only files required by the current task; no speculative refactors or unrequested packages.
- End every task with a brief summary: changed files, key decisions, `tsc`/build result, and any runtime risk needing manual mobile testing.
