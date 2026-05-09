# Seed of Life v2.10.2 Roadmap

## Purpose

This file is the authoritative implementation roadmap for `v2.10.2`.

Its job is to prevent half-functional work, fake plumbing, visual-only "physics,"
and claims of completion that are not backed by the actual runtime state.

This version must be treated as a QTomo-first, backend-authoritative rebuild of
the atomic / flux / E8 / QTomo integration path.

Do not modify other versions unless explicitly directed by the user.

## Version Guard

- Target version only: `v2.10.2`
- Primary files:
  - `seed-of-lifev2.10.py`
  - `seed-of-lifev2.10.js`
  - `seed-of-lifev2.10.html`
- This roadmap overrides the stale generic `docs/ROADMAP.md` for work in `v2.10.2`.

## Current Status

As of 2026-05-06:

- Phase 1: Completed
- Phase 2: In progress
- Phase 3: In progress
- Phase 4: Not started
- Phase 5: In progress
- Phase 6: Partial
- Phase 7: Partial

Notes:

- The live loop now consumes a backend QTomo authority packet for live `q`, `psi`,
  memory, and branch state.
- The atomic renderer cutover is not complete yet; particle presentation still
  contains legacy / proxy behavior in places, so visual activation bugs there are
  still treated as Phase 5 work, not finished architecture.
- Thermal bath Steps 1–4 are complete. `_qt_step()` now derives T1, bath_amp,
  and the relaxation equilibrium target from the full finite-temperature Prony
  kernel. The Zeh protocols (Step 5) are the next gate.
- E8 render sliders no longer tick the backend QTomo state (`forceRenderRefresh`
  flag added; `shouldRequestPythonE8` no longer triggered by visual-only changes).

## Non-Negotiable Rules

1. QTomo is the source of truth for local state inside `psi`.
2. The frontend must not invent physics state that the backend does not own.
3. Any particle shown on screen must be either:
   - derived from backend state, or
   - explicitly labeled in code and diagnostics as a visual proxy.
4. Flux tubes must not be directly driven by `lambda` alone.
5. E8 is a projection / geometry view over solved state, not a separate physics engine.
6. UI sliders may tune couplings, initial conditions, view parameters, or solver toggles.
   They must not silently substitute for real physics.
7. No feature is "done" unless:
   - the backend state changes correctly,
   - the frontend consumes that state correctly,
   - the visible result changes correctly,
   - and the behavior is verified.
8. If a subsystem is still proxy-based, say so plainly in code comments or diagnostics.
9. Do not add duplicate control paths that fight each other.
10. Do not patch symptoms by adding more frontend heuristics if the backend is supposed
    to own the behavior.

## Current Architectural Problem

`v2.10.2` still contains a split-brain design:

- Backend QTomo/LQG/E8 stages already compute real evolving state.
- Frontend atomic visuals still create a second pseudo-physics layer from heuristics.

This is the main reason the app drifts into "looks alive but is not actually wired"
behavior.

## Current Source-Of-Truth Map

### Backend-authoritative now

- QTomo stepping
- LQG augmentation
- memory kernel extraction
- branch structure (`k1`, `ks`, `k2`)
- Xi/T root projections
- collider track generation
- staged lattice / gauge / scalar systems (Stages 9-13)

### Frontend-provisional now

- `Q` synthesis in `updateQState()`
- local `psi` benches used for visual gating
- bridge composite scalars
- atomic field registry counts
- quark / gluon / photon / weak / Higgs occupancy
- flux tube placement and tangent flow
- some E8 preview logic

## Key File Responsibilities

### `seed-of-lifev2.10.py`

Owns real physics state and should expand to own:

- QTomo local state packet
- projection from `psi` into sector observables
- field / link summaries
- confinement metrics
- Higgs / weak / EM excitation summaries
- authoritative diagnostics payloads

### `seed-of-lifev2.10.js`

Should only own:

- UI input
- request scheduling
- interpolation / smoothing for display
- rendering from solved backend state
- local fallback visuals only when explicitly marked as preview / degraded mode

### `seed-of-lifev2.10.html`

Should only own:

- panel structure
- control grouping
- diagnostics layout
- panel docking / resizing / playback shell behavior

## Target Architecture

The required pipeline is:

`QTomo local psi -> derive sector observables -> solve w_i / field -> feed field back into QTomo -> render particles and geometry from solved state`

That means:

1. `psi` is the local state carrier.
2. QTomo owns local evolution.
3. quarks / photons / gluons / Higgs / weak activity are projections of solved state.
4. `w_i` and field/link weights are derived from solved state.
5. flux tubes emerge from field energy / link structure.
6. particle motion and field structure feed back into each other.

## Immediate Priority Override: Finite-Temperature Bath First

Before continuing the remaining projection / field / renderer cutover work, the
next implementation steps must establish a thermally honest QTomo bath.

This is required because the Zeh pipeline now exists at the UI level, but the
current bath still uses effective zero-temperature-style shortcuts for key
observables such as `T1`, `bath_amp`, and `t_dec`.

The bath must satisfy the following conceptual contract:

- `rho_B = exp(-beta H_B) / Z`
- `beta = 1 / (k_B T)`
- `E = hbar * omega`
- bath frequency in `GHz` must map to a real energy scale
- temperature must enter through the bath correlators / kernel
- decoherence and relaxation must derive from the thermalized bath response

That does **not** mean evolving a giant explicit bath Hilbert space in the app.
It **does** mean the reduced QTomo dynamics must behave as though the bath is in
a thermal density matrix.

### First Step 1: Add thermal bath parameters

Add explicit finite-temperature bath controls and packet fields:

- `T_K` or `beta`
- derived `omega_T = k_B T / hbar`
- derived `beta * hbar * omega_c`
- thermal regime label: `quantum`, `crossover`, or `classical`

Done means:

- bath temperature is a first-class QTomo input
- Zeh runs can report temperature and thermal regime explicitly

Status as of 2026-05-06:

- completed in `v3`
- UI exposes `T (K)` directly
- QTomo and live `e8-tick` packets carry `temp_k`
- thermal metadata is exported into QTomo snapshots, CSV-facing rows, and bath summaries

### First Step 2: Upgrade the kernel to finite temperature (`Completed`)

Replace the current effectively zero-temperature kernel authority with a
finite-temperature correlator model.

Must include:

- thermal occupation weighting
- thermal FDT consistency
- dissipation and noise derived from the same thermal bath

In practice, this should enter through the kernel/correlator layer rather than
through a giant explicit bath matrix object.

Done means:

- the bath kernel depends on both `omega_c` and `T`
- FDT checks reference the thermal bath, not only the zero-temperature limit

Completion note as of 2026-05-06:

- `_derive_bath_thermal(alpha, omega_c, s, temp_k)` added
- T1 derived from integrated thermalized Prony kernel: `Gamma_1 = sum(c_k_th / gamma_k)`
- bath_amp derived from FDT-consistent zero-lag noise correlator: `sqrt(sum(c_k_th))`
- Stage 3 diagnostics (`T1_s3`, `bath_amp_s3`, `D_eff_s3`) now use thermalized values
  when `temp_k` is set
- `thermal_bath_meta` model label updated to `thermal-kernel-active`

### First Step 3: Rewrite `_qt_step()` bath driving (`Completed`)

The current deterministic bath kick / phase shortcut must stop being the primary
physical bath model.

Replace it with thermalized reduced-dynamics driving derived from the upgraded
kernel:

- thermal memory channel response
- thermal noise / diffusion contribution
- relaxation and dephasing derived from the same bath

Done means:

- `GHz`, temperature, and decoherence interact through the same bath model
- `T1`, `T2`, and `t_dec` are no longer just effective shortcut readouts

Completion note as of 2026-05-06:

- `_qt_step()` now derives T1 and bath_amp from `_derive_bath_thermal()` when
  `temp_k` is set; falls back to `_derive_bath()` at zero temperature
- single-point `coth` shortcut removed as the primary T1/bath_amp authority
- relaxation target replaced: `(gs_Bx, gs_Bz)` → `(eq_Bx, eq_Bz)` where
  `eq = tanh(omega_eff / 2*omega_T) * gs`; this is the FDT-correct Boltzmann
  equilibrium state (T→0: pure ground state; T→∞: maximally mixed)
- bath aux mismatch target updated to `eq_Bx` for consistency with Lindblad terms
- all exported observables (`T1_thermal`, `T2_thermal`, `thermalRelaxRate`,
  `thermalDephaseRate`, `bath_amp_eff`, `thermalFactor`) now reflect the
  integrated kernel values

### First Step 4: Export explicit reduced-density-matrix observables

The bath upgrade must expose reduced-state coherence directly, not only through
derived purity proxies.

Add observables such as:

- `rho00`
- `rho11`
- `rho01_re`
- `rho01_im`
- `|rho01|`

Done means:

- decoherence can be measured from the reduced density matrix itself
- Zeh coherence claims do not rely only on `purity` or `Qmemory/Qlocal`

Status as of 2026-05-06:

- completed in `v3`
- QTomo now exports:
  - `rho00`
  - `rho11`
  - `rho01_re`
  - `rho01_im`
  - `rho01_abs`
- live `e8-tick` QTomo packets carry the same reduced-state observables
- the QTomo snapshot panel now exposes the reduced state directly

### First Step 5: Re-anchor the Zeh pipeline to the thermal bath

Once Steps 1-4 are done, upgrade the experiment harness so the existing Zeh
protocols become thermally honest.

Required outcomes:

- Protocol A can report fixed-temperature bath scaling honestly
- Protocol B can compare pointer selection across initial states at the same
  thermal bath settings
- Protocol C can report both `Qmemory/Qlocal` and reduced-state coherence

Done means:

- Zeh experiment outputs are tied to the true bath contract
- `GHz`, temperature, and decoherence claims share one mathematical basis

## Implementation Phases

### Phase 1: Backend authority packet (`Completed`)

Goal:
Create one authoritative runtime packet that the frontend can render directly.

Must include at minimum:

- `psi_prev`
- `psi_next`
- `psi_abs`
- `psi_phase`
- `Qlocal`
- `Qmemory`
- `lambdaQ`
- `zTrack`
- `tTrack`
- `q_n`
- `Xi_root`
- `T_root`
- `Q_pot`
- `Q_drive`
- `Q_mem`
- `H_eff`
- `k1`
- `ks`
- `k2`
- `barrier_height`
- `saddle_curvature`
- `S_inst`
- compact field / projection summaries required by the renderer

Done means:

- frontend no longer has to invent missing local state for core behavior
- diagnostics can print the authoritative packet directly

Completion note:

- Completed in `v2.10.2` on 2026-05-05.
- `/api/e8-tick` now returns a live QTomo authority packet, and the JS loop uses
  that packet as the live source for `q / psi / memory / branch` state when
  available.

### Phase 2: Projection layer

Goal:
Derive all visible sectors from QTomo state instead of from element-only heuristics.

Add backend projection outputs for:

- quark-sector occupancy or density
- color current / confinement drive
- gluon or link-energy activity
- baryon clustering score
- EM charge/current activity
- photon emission / visibility potential
- Higgs modulus / perturbation summaries
- weak excitation likelihood

Done means:

- particle sectors have a backend-defined activation basis
- frontend does not fabricate sector activity with ad hoc blends

### Phase 3: Field and `w_i` solver

Goal:
Make field/link weights respond to solved state, not direct lambda visuals.

Requirements:

- derive `w_i` from QTomo local state and projection outputs
- use Stage 9 / 10 / 12 data where available
- compute confinement pressure, screening, tube tension, and field stress
- expose compact field summaries to frontend

Done means:

- flux rendering depends on solved field state
- `lambda` acts as a control or coupling, not a fake visual actuator

### Phase 4: Feedback into QTomo

Goal:
Close the loop so field state modifies the next QTomo step.

Requirements:

- add field-response terms to QTomo update or LQG augmentation path
- preserve numerical stability and make fallback behavior explicit
- log the feedback contribution in diagnostics

Done means:

- state evolves because of prior field structure, not just external controls

### Phase 5: Atomic renderer cutover (`In Progress`)

Goal:
Stop treating the atomic view as a separate pseudo-physics engine.

Replace or demote:

- `deriveElementState()` as a source of dynamic particle truth
- `buildAtomicFieldRegistry()` as the source of live occupancy truth
- `smSectorActivation()` as a heuristic authority
- `updateHairFlux()` as a direct lambda field painter

Keep only as:

- initial conditions
- particle count caps for rendering budgets
- fallback preview mode if backend data is unavailable

Done means:

- atomic view is a renderer over backend state
- proxies are either gone or clearly labeled

### Phase 6: E8 / Julia integration cleanup

Goal:
Make E8 a geometry/projection layer over the same solved state.

Requirements:

- E8 sliders affect projection / appearance / thresholding, not separate fake state
- Julia uniforms should derive from the same packet used by QTomo and atomic rendering
- no separate E8-only "alive" path that contradicts QTomo

Done means:

- left E8 panel, QTomo diagnostics, and atomic visual all describe one evolving state

### Phase 7: UI and diagnostics hardening

Goal:
Make it obvious what is real, what is proxy, and what is disabled.

Requirements:

- diagnostics should show authoritative backend source, step count, and last update age
- degraded mode must be visible if backend is unavailable
- panel text must distinguish:
  - backend authoritative
  - local preview
  - visual proxy

Done means:

- user can tell whether a control is changing real physics, a derived projection, or only visuals

## Specific Refactor Targets

### Frontend functions that should stop being authorities

- `updateQState()`
- `computeBridgeScalars()`
- `flowTangentField()`
- `updateHairFlux()`
- `smSectorActivation()`
- `buildAtomicFieldRegistry()`

### Backend functions to expand or reuse

- `_qt_step()`
- `_lqg_augment()`
- `compute_qtomo()`
- `compute_e8_tick()`
- Stage 9 lattice helpers
- Stage 10 confinement helpers
- Stage 12 gauge-scalar helpers
- Stage 13 fermion helpers if needed

## Rules For Particle Systems

### Quarks

- Must become dynamic projections of QTomo state.
- Must not exist only because the periodic table says they should.
- Visible placement should follow solved confinement geometry.

### Gluons

- Must be tied to link energy, color stress, or mediator activity.
- If still shown as sample proxies, code must say so.

### Protons / baryons

- Must be derived from quark clustering / confinement structure.
- Proton markers are not enough if they imply real nucleon dynamics.

### Electrons

- Can remain a dedicated particle subsystem, but should be sourced by the same
  backend packet or a clearly defined U(1) branch of it.

### Photons

- Must come from EM-like activity or emission events, not just a count budget.

### Weak bosons / Higgs

- Must be event-driven or threshold-driven from solved state.
- Heavy particle gates must reflect actual energy/state availability.

## Proxy Policy

A visual proxy is allowed only if all of the following are true:

1. it is needed for readability or performance
2. it is derived from authoritative state
3. it is labeled in code or diagnostics as a proxy
4. it does not pretend to be a first-principles result

Forbidden:

- proxy counts presented as if they are real occupancies
- frontend-only state pretending to be backend state
- controls that look physical but only change shader cosmetics without saying so

## Verification Protocol

Every major change must be verified in three layers.

### Layer 1: backend truth

- endpoint returns expected fields
- step count advances
- state changes numerically when controls change
- toggles actually enter the payload and affect results

### Layer 2: frontend wiring

- response is consumed without stale overwrite
- wrong-origin fallback is not silently masking broken state
- diagnostics show the same values the backend returned

### Layer 3: visible behavior

- rendered particles / tubes / E8 / Julia visibly change in the expected way
- turning a system off visibly removes it
- dragging or docking a panel must not break the feature it contains

No feature should be reported as fixed if only one layer was checked.

## Response Rules For Future Work

When making changes in `v2.10.2`:

1. state the exact version being edited
2. name the functions or files being changed
3. say whether the behavior is authoritative, preview, or proxy
4. say what was actually verified
5. say what was not verified

Do not claim:

- "wired into backend" if the renderer still ignores it
- "fixed" if the control moves but does nothing visible
- "physics-based" if the behavior is still heuristic

## Minimum Acceptance Criteria For The Rebuild

The rebuild is not considered complete until all of the following are true:

1. QTomo packet is authoritative for local state.
2. atomic particle occupancies are derived from solved state.
3. flux tubes derive from solved field/link structure.
4. E8 and Julia render from the same solved packet.
5. field state feeds back into QTomo evolution.
6. diagnostics can prove the above at runtime.
7. remaining proxies are explicitly labeled.

## Recommended Working Order

1. finite-temperature bath parameter contract
2. finite-temperature kernel / correlator upgrade
3. `_qt_step()` thermal bath rewrite
4. reduced-density-matrix observables
5. Zeh pipeline re-anchored to the thermal bath
6. backend packet expansion follow-through
7. frontend consumption of authoritative packet
8. projection layer for sectors
9. field / `w_i` derivation
10. feedback loop
11. atomic renderer cutover
12. E8 / Julia cutover
13. UI cleanup and diagnostics polish

## Deferred UI / Visual Features

Priority order: fix broken controls first (A), then expand per-layer control (B), then camera
features (C), then large-scale overhauls (D).

---

### A1 — E8 node visibility fix (broken controls) ← IMPLEMENT NEXT
**Files:** `seed-of-lifev3.html`, `seed-of-lifev3.js`

Problems:
- `e8HaloGlow` slider `min="0.5"` — halos can never be zeroed
- Node opacity formula has `0.12` floor: `(0.12 + 0.88 * act) * breathNodeOp` — never fully transparent
- Node scale formula has `0.4` floor: `(0.4 + 2.6 * act) * nodeSz` — never shrinks to zero
- Halo scale formula has `0.8` floor: `(0.8 + 5.0 * rawAct * (1 + res))` — always 80% baseline
- Cascade bleed: `nbMax * 0.72` spreads activation to most of the 240 roots even when few are lit
- JS fallback: `e8RawAct[i] = 0.2` constant floor when backend unavailable
- No master E8 toggle — only disconnected per-parameter sliders

Fix plan:
- Change `e8HaloGlow` slider `min="0.5"` → `min="0"` in HTML
- Remove `0.12` opacity floor and `0.4`/`0.8` scale floors from node/halo render loop
- Add master E8 on/off toggle that sets `e8Group.visible = false`

---

### A2 — Particle emergence ordering fix (broken gating) ← IMPLEMENT NEXT
**Files:** `seed-of-lifev3.js`

Current problem: W/Z bosons and Higgs particle all share the same `higgsPerturb` activation formula
and appear simultaneously. Higgs sphere (VEV) should precede W/Z; Higgs particle should follow W/Z.
Gluons should be purely QCD-gated with no Higgs dependency.

Correct order by mass / causality:
1. Photon, Gluon (0 GeV) — massless, no Higgs gate, purely force-channel driven
2. Light quarks / leptons (MeV–GeV) — existing confine/attract gates, unchanged
3. Higgs sphere/halo — VEV indicator, appears when `higgsVev` forms (precursor to W/Z mass)
4. W± (80.4 GeV), Z (91.2 GeV) — activate only after `higgsVev > threshold`
5. Higgs particle (125.25 GeV) — highest mass, highest `higgsPerturb` threshold, appears last

Fix plan:
- Gluon activation: remove `higgsPerturb` term; gate purely on `bridge.confine`
- W/Z activation: require `higgsVev > 0.08` as a prerequisite gate before the `higgsPerturb` formula
- Higgs particle activation: raise `higgsPerturb` threshold relative to W/Z (it's heavier)
- Higgs sphere (visual VEV indicator): renders as soon as `higgsVev > 0` — no `higgsPerturb` required

---

### B1 — Independent E8 layer controls: nodes, halo, lattice
**Files:** `seed-of-lifev3.html`, `seed-of-lifev3.js`

Current problem: node, halo, and lattice (arc) controls are not independent. Changing one affects
the render gate that governs all three. The user wants to control each layer separately.

Each layer needs its own slider cluster:
- **Nodes**: opacity (0–1), size (0–4), glow (0–3)
- **Halo**: opacity (0–1), size (0–4), glow (0–3)
- **Lattice (arcs)**: opacity (0–1), glow (0–5)

The `e8ControlPreview` / `e8RenderGate` computation must be refactored so each layer reads
only its own parameters, not the max of all parameters. This is currently the main coupling.

---

### B2 — Julia render defaults, ranges, and size slider
**Files:** `seed-of-lifev3.html`, `seed-of-lifev3.js`

Current defaults are too dim to discern at startup. Known working values from testing:
- Julia opacity: default `0.1` (current default is too low)
- Julia drive: should go higher than current max of 500 — expand to 1000+
- Julia glow: wide range desired, expand max significantly
- Ridge drive: slider should go all the way to max (currently hits a ceiling too early)
- Julia size: no size slider exists yet — add one (scales the Julia sphere radius / quad size)

Default value updates and range expansions only. No physics changes.

---

### B3 — Per-layer scale sliders for every visual layer
**Files:** `seed-of-lifev3.html`, `seed-of-lifev3.js`

Every rendered layer needs an independent size/scale slider so the user can construct any
desired perspective (camera zoom, layer isolation, compositional framing). Layers:
- Flux hair / field lines (scale of HAIR_N point offsets or hairGain range)
- Julia sphere (overall size)
- E8 node cluster (shell scale, already partial via `e8ShellScale`)
- E8 halo (independent from nodes — see B1)
- E8 lattice/arcs (independent)
- SM particle cloud (overall radius multiplier)
- Bloch sphere (scale of the sphere geometry)
- Pointer / confinement axis markers

---

### C1 — Full 360° camera freedom
**Files:** `seed-of-lifev3.js`

Remove OrbitControls restrictions:
- `controls.maxDistance` → very large or `Infinity`
- `controls.minDistance` → very small (e.g. `0.1`)
- `controls.maxPolarAngle` → `Math.PI` (full vertical range, through poles)
- `controls.minPolarAngle` → `0`
- No azimuth limits (already unlimited in most configs, verify)
- Result: full spherical orbit at any zoom level

---

### C2 — Free-look / first-person camera mode
**Files:** `seed-of-lifev3.js`

Separate from orbit freedom (C1). The user wants to click a toggle and pan the camera's view
direction from its current position — look left/right/up/down — without moving the camera origin
or orbiting around the sphere center.

This is distinct from OrbitControls (which always orbits around a target). Options:
- **PointerLockControls** (Three.js built-in): locks mouse pointer, FPS-style look-around
  from current camera position. Click to activate, Escape to exit.
- **Custom right-click drag**: hold right-click to rotate camera in place (pan view direction
  without moving target or camera position)
- Toggle button in camera UI: switches between "Orbit mode" (current) and "Free look mode"
  (camera pivots around itself, target moves with view direction)

Implementation: add `PointerLockControls` alongside existing `OrbitControls`. Toggle disables
orbit, enables free-look, saves and restores camera position on mode switch.

---

### C3 — Camera snap views (E8 control panel)
**Files:** `seed-of-lifev3.js`, `seed-of-lifev3.html`

Named snap buttons derived from live backend topology data. Each saves prior camera state,
tweens to the snap, and restores on toggle-off.

**Axes recomputed each frame:**
```
basinAxis  = normalize(weightedCentroid(root_activity))    // active confinement basin
saddleAxis = normalize(weightedCentroid(tunnel_activity))  // active tunneling region
sideAxis   = normalize(cross(basinAxis, saddleAxis))       // lateral
upAxis     = normalize(cross(sideAxis, basinAxis))         // completes orthonormal frame
```

**Snap presets:**
- **Basin** — from `basinAxis × dist`, up = `upAxis`
- **Saddle** — from `saddleAxis × dist`, up = `upAxis`
- **Side** — from `sideAxis × dist`, up = `basinAxis`
- **Top** — from `upAxis × dist`, up = `sideAxis`
- **Primary root** — from outside sphere toward `e8Projected[primary_idx]`
- **Secondary root** — from outside sphere toward `e8Projected[secondary_idx]`

One active at a time. Snap is one-shot (no auto-track). Orbit remains active after snap.
Tween: 200–300 ms. Save/restore: `controls.target`, `camera.position`, `camera.up`.

---

### C4 — Coordinate crosshair diagnostic overlay
**Files:** `seed-of-lifev3.js`, `seed-of-lifev3.html`

Draggable crosshair overlay that projects from screen → Bloch sphere → E8 root → Julia c-value.

**Projection chain:**
1. Screen (px) → NDC → raycast → Bloch sphere intersection `(x,y,z)`
2. `θ = acos(z)`, `φ = atan2(y,x)` → Bloch vector `(Bx, By, Bz)`
3. Nearest of 240 `e8Projected[i]` → root index, sector, activity, tunnel activity, root radius
4. Julia `c = c_re + i·c_im` at that root (backend or local fallback)

Crosshair defaults to viewport center. Dragging updates readout live. SVG/Canvas overlay,
not a 3D scene object. Toggle button in E8 control panel.

---

### D1 — E8 control panel overhaul (large, deferred)
**Files:** `seed-of-lifev3.html`, `seed-of-lifev3.js`

Full redesign of the E8 panel after B1/B2/B3 are done. Replace raw slider soup with
mode-level controls (confinement view, topology view, Julia view). Gate visual layers on
backend availability. Surface `top_mean`, `active_count`, `primary_idx`, `secondary_idx`
as read-only diagnostics. No timeline yet.

---

## If A Future Pass Gets Tempted To Shortcut

Do not add another overlay.
Do not add another heuristic gate.
Do not patch over missing backend state with frontend blends.
Do not call a panel functional just because the sliders move.

If the backend does not own the state yet, say so, then implement the backend path first.
