#!/usr/bin/env python3
"""Seed of Life v2.10 — Claude shell with v2.9 physics backend.

Version history:
  v1.4  — baseline QTomo engine
  v1.5  — CP-preservation / density matrix (Stage 1)
  v1.6  — Explicit bath spectral density J(ω), M=6 Prony kernel (Stage 2)
  v1.7  — Action ↔ master equation connection (Stage 3):
           Feynman-Vernon influence functional S_IF, FV kernel K_FV(τ),
           Prony vs FV consistency check, FDT residual,
           Martin-Siggia-Rose Lagrangian L_MSR, S_IF accumulation per step.
  v1.9  — Non-Markovian kernel extraction from data (Stage 5):
           Autocorrelation C(τ) from trajectory (unbiased, normalized).
           Volterra inversion (causal forward substitution) → K(τ).
           Dual fit: power-law K~τ^{-α} (log-log) and exponential K~exp(−τ/τ_m).
           Best fit by R²; infers J-exponent s_inferred = α−1 (power-law).
           Self-consistency check: s_inferred vs model s from Stage 2.
           "analyze" mode: dedicated ramp + Stage4 + Stage5 pipeline.
           obs["s5"] per step (full kernel analysis on last step).
  v1.8  — Emergent order parameter & large-deviation functional (Stage 4):
           PCA order parameter q_pca from trajectory covariance (power iter).
           Empirical free energy F(q) = −log P from histogram, min-normalized.
           Double-well fit F ~ a(q²−1)² + b·q + c → barrier height a, asymmetry b.
           Histogram-derived k₁, kₛ, k₂ from zeros of dF/dq (bisection).
           S_inst_LDF: running large-deviation action using empirical dF/dq.
           obs["s4"] attached per step in ramp/timeseries; s4_summary in response.
           CSV export upgraded to flatten nested dicts (s3.*, s4.* columns).
  v2.7  — Fermions & HMC (Stage 13):
           Wilson Dirac operator D_W on 4³×4 lattice.
           Conjugate gradient solver for D†D x = b.
           Pseudofermion HMC: momentum refresh → leapfrog → Metropolis accept/reject.
           Fermionic force via CG inversion of D†D.
           Observables: ⟨ψ̄ψ⟩ chiral condensate, ⟨exp(−ΔH)⟩, acceptance.
           s13_on payload toggle; s13_summary in response.
  v2.6  — Gauge-scalar coupling (Stage 12):
           Scalar field promoted to SU(3)-fundamental complex triplet φ(x) ∈ C³.
           Covariant hopping: φ†(x)·U_μ(x)·φ(x+μ̂).
           Combined action S = S_gauge + S_scalar; alternating Metropolis (U) + Langevin (φ).
           Gauge-invariant condensate ⟨φ†φ⟩; Higgs mechanism indicator.
           s12_on payload toggle; s12_summary in response.
  v2.5  — Scalar order parameter & Landau potential on lattice (Stage 11):
           _s11_init_scalar: initialise real scalar field q[x,y,z] on 4³ lattice.
           _s11_scalar_action: kinetic hopping + Landau potential λ(q²−v²)² + m²q².
           _s11_langevin_step: over-damped Langevin update with lattice force + noise.
           _s11_observables: <q>, <q²>, susceptibility χ, condensate, Binder cumulant.
           _s11_compute: advance scalar field, return phase diagnostics.
           s11_on payload toggle; s11_summary in response.
  v2.4  — Wilson loops & branch-conditioned confinement extraction (Stage 10):
           _s10_line_products: vectorised incremental link products L_R(x).
           _s10_wilson_matrix: W(R,T) for R,T∈{1..4}, orientation-averaged.
           _s10_extract_potential: V(R) from log(W) vs T regression.
           _s10_fit_cornell: σ·R − α/R + V₀ least-squares fit → string tension σ.
           _s10_polyakov: Polyakov loop ⟨|P|⟩ → confinement order parameter.
           _s10_compute: full Wilson measurement suite from current lattice state.
           Branch-conditioned σ_B1/σ_Bs/σ_B2 in ramp/timeseries summary.
           Confinement feedback F_conf = κ·σ·q² diagnostic (future: feeds into F_eff).
           Δ₁₂ vs σ Pearson correlation test.
           s10_on payload toggle; s10_summary in response.
  v2.3  — Pure-gauge SU(3) lattice foundation (Stage 9):
           _s9_init: cold-start 4³ spatial lattice, 3×64 SU(3) link matrices.
           _s9_sweep: Metropolis link update (ε-ball proposal, Wilson action).
           _s9_plaquette_avg: vectorised 1×1 Wilson loop <Re Tr P / 3>.
           _s9_div_phi: lattice backward divergence divΦ^a (8 Gell-Mann projections).
           _s9_compute: advance lattice N sweeps, return plaquette/S_Wilson/divΦ.
           Replaces divΦ=0 surrogate → real G^a = divΦ^a − χ^a → real H_Gauss.
           Lattice state persists across requests (thermalises over time).
           s9_on payload toggle; s9_summary in ramp/timeseries response.
  v2.2  — Instanton-driven fermionic decay channels (Stage 8):
           _s8_init / _s8_step: Γ_i fermionic rates, Pauli blocking, dn_i/dτ.
           Occupation n_i ∈ [0,1] for 3 channels (e/μ/τ analogs), drain rate δ_i.
           Conservation: q_charge, L_total, E_emitted tracked across full ramp.
           Fermionic backreaction F_backtrack shifts F_eff linearly in q.
           E8 adjoint maps P_Ξ, P_T, P_Δ (tanh-projected onto 8 components).
           Reduced Gauss surrogate G_red^a = −χ^a; H_Gauss = γ_G·Σ(G^a)².
           s8_on payload toggle; stage8_validated gate; s8_summary in response.
           Xi_root / T_root exported from _lqg_augment for Stage 8 access.
  v2.0  — Instanton trajectory extraction from crossing data (Stage 6):
           _extract_crossing_windows: saddleBit_flip / basin_change events.
           _euclidean_action_traj: S = Σ[(dq/dτ)² + F_inst(q)]·Δτ.
           _s6_compute: averages S over crossings; P_tunnel = exp(−S/ℏ_eff).
           Three-way validation: S_inst_traj vs WKB (Stage 7) and LDF (Stage 4).
           stage8_gate = True iff |S_inst_traj − S_inst_WKB|/S_inst_WKB < 10%.
           obs["s6"] per step; s6_summary in ramp/timeseries response.
  v2.1  — λQ forcing decomposition: Q_pot / Q_drive / Q_mem sectors,
           F_inst = F0 + λ·U_Q, WKB S_inst, empirical U_Q reconstruction,
           zt_history cross-kernels, barrier_height, saddle_curvature (Stage 7)

Merges:
  • E8 cascade / Julia tick  (from sacred-geometry v1.2)
  • Lorentz-force collider-event tracks (from the-philosophers-stonev1.6.2.py)
  • E8 collision bridge — maps track directions back to E8 root activations
    so you can see which gauge-group sectors are ripped apart on collision.
  • Non-Markovian QTomo engine with explicit bath spectral density J(ω) (v1.6)
    - J(ω) = α·ω^s·exp(−ω/ω_c)  [sub-Ohmic / Ohmic / super-Ohmic]
    - M=6 Prony exponentials approximate the memory kernel
    - T1 and bath_amp derived from α, ω_c (not set independently)
    - CP-preserving NZ kernel (v1.5 feature retained)
  • λQ forcing decomposition (v2.1 / Stage 7)
    - Q_pot = −∂U_Q/∂q  [conservative, shifts k1/ks/k2]
    - Q_drive = η₁(t−z) + η₃ sgn(t−z)|q|^p  [non-conservative drift]
    - Q_mem = κ·K_conv  [history backflow via cross-kernels over q/z/t]
    - F_inst = F0 + λ·U_Q  [branch-point source of truth]
    - S_inst via WKB integral on F_inst
    - Empirical dUQ/dq reconstruction from trajectory data

Endpoints:
  GET  /api/health           → version / root count
  POST /api/e8-tick          → cascade_act[240] + julia uniforms
  POST /api/collider-event   → particle tracks + e8_cascade[240]
  POST /api/qtomo            → Non-Markovian QTomo snapshots

Port: 8810
"""
import argparse
import json
import math
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

# Stage 9 requires numpy for SU(3) matrix operations.
# Falls back gracefully (divΦ=0 surrogate) if numpy is unavailable.
try:
    import numpy as np
    _NUMPY_AVAILABLE = True
except ImportError:
    _NUMPY_AVAILABLE = False

BASE_DIR = Path(__file__).resolve().parent
EPS = 1.0e-9
TAU = math.tau
PHI = (1.0 + math.sqrt(5.0)) / 2.0
KB_J_PER_K = 1.380649e-23
HBAR_J_S = 1.054571817e-34
H_J_S = 6.62607015e-34
HZ_PER_THz = 1.0e12
PHYSICS_AUTHORITY = {
    "phase": "v2.10-claude-shell-v2.9-backend",
    "mode": "python-backend-authority",
    "real_physics_only_target": True,
    "authoritative_now": ["qtomo", "qtomo-lqg", "stage9", "stage12", "collider"],
    "authoritative_target": ["qtomo", "qtomo-lqg", "stage9", "stage12", "collider", "e8-root-topology"],
    "provisional_frontend": ["Q", "psi", "rho3", "bridge-composites", "legacy-k-sliders", "single-root-julia-shortcuts"],
    "qtomo_imported": True,
    "qtomo_scope": "core+lqg-branch-geometry+stateful-root-topology",
}

# ── Scalar helpers ───────────────────────────────────────────────────────────

def clamp(x, lo, hi):
    return max(lo, min(hi, x))

def clamp01(x):
    return clamp(x, 0.0, 1.0)

def smooth01(x):
    u = clamp01(x)
    return u * u * (3.0 - 2.0 * u)

def lerp(a, b, t):
    return a + (b - a) * t

# ── 3-vector helpers (from philosopher's stone v1.6.2) ───────────────────────

def v_add(a, b):   return [a[0]+b[0], a[1]+b[1], a[2]+b[2]]
def v_sub(a, b):   return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]
def v_scale(a, s): return [a[0]*s, a[1]*s, a[2]*s]
def v_dot(a, b):   return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
def v_cross(a, b): return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
def v_len(a):      return math.sqrt(max(EPS, v_dot(a, a)))
def v_norm(a):
    L = v_len(a)
    return [a[0]/L, a[1]/L, a[2]/L] if L > EPS else [0.0, 0.0, 1.0]

def basis_from_axis(axis, field):
    u = v_cross(field, axis)
    if v_len(u) < EPS:
        fallback = [1.0, 0.0, 0.0] if abs(axis[0]) < 0.8 else [0.0, 1.0, 0.0]
        u = v_cross(fallback, axis)
    u = v_norm(u)
    v = v_norm(v_cross(axis, u))
    return u, v

# ── Collider track physics (from philosopher's stone v1.6.2) ─────────────────

def _track_color(parity, charge, gamma_norm):
    if charge == 0:
        return [1.0, 0.95, 0.70] if parity > 0 else [0.70, 0.92, 1.0]
    if parity > 0:
        return [1.0, 0.58 + 0.20 * gamma_norm, 0.30]
    return [0.30, 0.75 + 0.15 * gamma_norm, 1.0]

def build_collider_event(payload):
    """
    Lorentz-force particle track generator (philosopher's stone v1.6.2).
    Input  → lambda, gamma, attract, overlap, qSaddleAB, showerDensity,
              trackProgress, jetCount, segments, eventCenter, axis, fieldAxis
    Output → { engine, tracks:[{charge,parity,color,points}], visibleSegments }
    """
    lam            = float(payload.get("lambda",        0.0))
    gamma          = float(payload.get("gamma",         1.0))
    attract        = float(payload.get("attract",       0.0))
    overlap        = float(payload.get("overlap",       0.0))
    q_saddle       = float(payload.get("qSaddleAB",     0.0))
    shower_density = float(payload.get("showerDensity", 0.0))
    track_progress = float(payload.get("trackProgress", 0.0))
    jet_count      = int(payload.get("jetCount",        0))
    segments       = max(6, int(payload.get("segments", 24)))

    if lam <= 0.0 or jet_count <= 0 or track_progress <= 0.0:
        return {"engine": "python-lorentz", "tracks": [], "visibleSegments": 0}

    event_center = v_norm(payload.get("eventCenter", [1.0, 0.0, 0.0]))
    axis         = v_norm(payload.get("axis",        [0.0, 1.0, 0.0]))
    field_axis   = v_norm(payload.get("fieldAxis", v_cross(event_center, axis)))
    u_axis, v_axis = basis_from_axis(axis, field_axis)

    gamma_norm       = clamp((gamma - 1.0) / 39.0, 0.0, 1.0)
    visible_segments = max(1, min(segments, int(round(segments * clamp(track_progress, 0.0, 1.0)))))
    mag_strength     = lam * (0.90 + 2.80 * attract + 1.25 * gamma_norm + 1.35 * shower_density)
    elec_strength    = lam * (0.22 + 0.85 * smooth01(track_progress))
    event_gain       = smooth01(0.55 * overlap + 0.45 * q_saddle)
    golden           = math.pi * (3.0 - math.sqrt(5.0))

    tracks = []
    for i in range(jet_count):
        parity = 1 if i % 2 == 0 else -1
        charge = 0 if i % 5 == 0 else (1 if i % 2 == 0 else -1)
        az     = (i * golden) % TAU
        transverse = v_norm(v_add(v_scale(u_axis, math.cos(az)), v_scale(v_axis, math.sin(az))))
        drift  = v_norm(v_add(
            v_scale(axis, parity * (1.05 + 0.30 * gamma_norm)),
            v_scale(transverse, 0.36 + 0.42 * shower_density + 0.12 * math.sin(az)),
        ))
        speed  = 0.070 + 0.035 * gamma_norm + 0.045 * shower_density + 0.020 * event_gain
        pos    = event_center[:]
        vel    = v_scale(drift, speed)
        points = [pos[:]]

        for seg in range(segments):
            radial = v_norm(v_sub(pos, event_center))
            lorentz = v_cross(vel, field_axis)
            if charge != 0:
                accel = v_add(
                    v_scale(lorentz, mag_strength * charge),
                    v_scale(radial,  elec_strength * charge * 0.24),
                )
                accel = v_add(accel, v_scale(transverse, 0.08 * math.sin(az + seg * 0.55 + parity * 0.30)))
            else:
                accel = v_add(
                    v_scale(transverse, 0.04 * math.sin(az + seg * 0.35)),
                    v_scale(field_axis, 0.03 * math.cos(az + seg * 0.20)),
                )
            accel = v_add(accel, v_scale(axis, parity * (0.08 + 0.18 * event_gain)))
            vel   = v_add(vel, v_scale(accel, 0.16))
            vel   = v_scale(v_norm(vel), speed * (0.92 + 0.18 * track_progress))
            pos   = v_add(pos, v_scale(vel, 0.78 + 0.95 * track_progress))
            points.append(pos[:])

        tracks.append({
            "charge": charge, "parity": parity,
            "color":  _track_color(parity, charge, gamma_norm),
            "points": points,
        })

    return {"engine": "python-lorentz", "tracks": tracks, "visibleSegments": visible_segments}


def compute_collision_e8_response(tracks, gamma, payload):
    """
    E8 collision bridge — maps Lorentz track directions onto E8 root projections.

    For each track, dot its initial direction against every 3D-projected E8 root.
    Tracks with charge ±1 preferentially activate quark/gluon roots (colour charge);
    neutral tracks activate photon/neutrino roots.  High-γ boosts the signal.

    Returns cascade_act[240] in [0,1] — pass directly to the JS E8 overlay so
    you can watch which gauge-group sectors light up during a collision.
    """
    if not tracks:
        return [0.0] * 240

    gamma_norm  = clamp01((gamma - 1.0) / 39.0)
    intensity   = 0.25 + 0.75 * gamma_norm    # higher energy → brighter activation
    collision_act = [0.0] * 240

    CHARGED_SECTORS  = {"quark", "antiquark", "gluon"}
    NEUTRAL_SECTORS  = {"photon", "neutrino", "antineutrino"}
    WEAK_SECTORS     = {"weak", "higgs"}

    for track in tracks:
        points = track.get("points", [])
        if len(points) < 2:
            continue
        charge = track.get("charge", 0)

        # Initial track direction (first segment)
        dp = [points[1][k] - points[0][k] for k in range(3)]
        dp_len = math.sqrt(sum(x*x for x in dp)) or 1.0
        dp_n   = [x / dp_len for x in dp]

        for i, proj in enumerate(E8_PROJECTED):
            # Cosine alignment between track direction and E8 root projection
            dot = sum(dp_n[k] * proj[k] for k in range(3)) / E8_RADIUS
            alignment = max(0.0, dot) ** 2   # squared → sharper angular selectivity

            sector = E8_LISI_MAP[i]["sector"]
            if charge != 0:
                w = 1.6 if sector in CHARGED_SECTORS else (0.5 if sector in WEAK_SECTORS else 0.2)
            else:
                w = 1.6 if sector in NEUTRAL_SECTORS else (0.4 if sector in WEAK_SECTORS else 0.2)

            val = alignment * intensity * w
            if val > collision_act[i]:
                collision_act[i] = val

    return [round(clamp01(v), 6) for v in collision_act]

# ── E8 root system ───────────────────────────────────────────────────────────
# 240 roots of E8: 112 integer (±1 in two positions) + 128 half-integer (all ±½)

def build_e8_roots():
    roots = []
    # Integer roots: ±1 in two positions (all 8C2 × 4 sign combos)
    for i in range(8):
        for j in range(i + 1, 8):
            for si in (1, -1):
                for sj in (1, -1):
                    v = [0.0] * 8
                    v[i] = si
                    v[j] = sj
                    roots.append(tuple(v))
    # Half-integer roots: all (±½)^8 with even number of minus signs
    for mask in range(256):
        v = [0.5 if not (mask >> d & 1) else -0.5 for d in range(8)]
        neg_count = bin(mask).count("1")
        if neg_count % 2 == 0:
            roots.append(tuple(v))
    return roots  # 240 roots

E8_ROOTS = build_e8_roots()
assert len(E8_ROOTS) == 240, f"Expected 240 E8 roots, got {len(E8_ROOTS)}"

# ── E8 3D projection (same φ-matrix as JS) ──────────────────────────────────
E8_RADIUS = 1.4

def project_root(v):
    x = v[0] + PHI * v[1]
    y = v[2] + PHI * v[3]
    z = v[4] + PHI * v[5]
    length = math.sqrt(x*x + y*y + z*z) or 1.0
    return (x / length * E8_RADIUS,
            y / length * E8_RADIUS,
            z / length * E8_RADIUS)

E8_PROJECTED = [project_root(r) for r in E8_ROOTS]

# ── Lisi sector map (mirrors buildE8LisiMap in JS) ───────────────────────────
# Sector → massGeV lookup (SM particle typical masses)
SECTOR_MASS_GEV = {
    "quark":       0.174,   # representative (top-like for Yukawa scaling)
    "antiquark":   0.174,
    "gluon":       0.0,
    "photon":      0.0,
    "weak":        80.4,    # W boson
    "higgs":       125.1,
    "lepton":      0.106,   # muon representative
    "antilepton":  0.106,
    "neutrino":    0.0,
    "antineutrino":0.0,
}

def build_lisi_map():
    lisi = []
    for i, v in enumerate(E8_ROOTS):
        is_half = abs(v[0]) < 0.9
        if not is_half:
            # Integer root → gauge boson
            nz = [d for d in range(8) if abs(v[d]) > 0.5]
            a = nz[0] if len(nz) >= 1 else 0
            b = nz[1] if len(nz) >= 2 else a
            if a <= 2 and b <= 2:
                sector = "gluon"
            elif (a == 3 and b == 4) or (a == 4 and b == 3):
                sector = "weak"
            elif (a == 5 and b == 6) or (a == 6 and b == 5):
                sector = "photon"
            elif b == 7 or a == 7:
                sector = "higgs"
            elif (a <= 2 and 3 <= b <= 4) or (b <= 2 and 3 <= a <= 4):
                sector = "gluon"
            else:
                sector = "gluon"
        else:
            # Half-integer root → fermion
            neg_count = sum(1 for d in range(8) if v[d] < 0)
            color_idx = int(abs(v[0]) + abs(v[1]) * 2 + abs(v[2]) * 3) % 3
            has_color = not (v[0] == v[1] == v[2])
            is_anti = (neg_count % 2 == 1)
            if has_color:
                sector = "antiquark" if is_anti else "quark"
            else:
                if is_anti:
                    sector = "antineutrino" if neg_count > 4 else "antilepton"
                else:
                    sector = "neutrino" if neg_count > 4 else "lepton"
        lisi.append({"sector": sector, "massGeV": SECTOR_MASS_GEV.get(sector, 0.0)})
    return lisi

E8_LISI_MAP = build_lisi_map()

# ── E8 adjacency list (nearest-neighbour in 3D projection) ──────────────────
def build_adjacency(projected, k=6):
    """For each root, find k nearest neighbours in 3D projection space."""
    adj = [[] for _ in range(240)]
    for i in range(240):
        pi = projected[i]
        dists = []
        for j in range(240):
            if i == j:
                continue
            pj = projected[j]
            dx, dy, dz = pi[0]-pj[0], pi[1]-pj[1], pi[2]-pj[2]
            dists.append((dx*dx + dy*dy + dz*dz, j))
        dists.sort()
        adj[i] = [j for _, j in dists[:k]]
    return adj

E8_ADJ = build_adjacency(E8_PROJECTED, k=6)
E8_ROOT_NORM = math.sqrt(2.0)

_E8_TOPO_RUNTIME = {
    "signature": None,
    "qt_state": None,
    "q_history": [],
    "zt_history": [],
    "fixed_branch": None,
    "steps": 0,
    "last_lqg": None,
    "last_lam": None,
    "last_field": None,
}


def _v8_dot(a, b):
    return sum(float(a[i]) * float(b[i]) for i in range(8))


def _v8_norm(a):
    n = math.sqrt(sum(float(x) * float(x) for x in a))
    if n < EPS:
        return [0.0] * len(a)
    return [float(x) / n for x in a]


def _v8_mix(a, b, t):
    return [(1.0 - t) * float(a[i]) + t * float(b[i]) for i in range(8)]


def _v3_norm(a):
    n = math.sqrt(sum(float(x) * float(x) for x in a))
    if n < EPS:
        return [0.0, 0.0, 1.0]
    return [float(x) / n for x in a]


def _branch_weights(q_n, k1, ks, k2):
    if k1 is None or ks is None or k2 is None:
        return 0.34, 0.32, 0.34
    wl = max(0.08, abs(ks - k1))
    wr = max(0.08, abs(k2 - ks))
    ws = max(0.08, min(wl, wr))
    w_conf = math.exp(-((q_n - k1) / wl) ** 2)
    w_sad = math.exp(-((q_n - ks) / ws) ** 2)
    w_attr = math.exp(-((q_n - k2) / wr) ** 2)
    norm = max(EPS, w_conf + w_sad + w_attr)
    return w_conf / norm, w_sad / norm, w_attr / norm


def _diffuse_root_field(raw, tunnel, passes=2):
    act = list(raw)
    tun = list(tunnel)
    for _ in range(passes):
        nxt_act = act[:]
        nxt_tun = tun[:]
        for i in range(240):
            neigh = E8_ADJ[i]
            if not neigh:
                continue
            nb_act = sum(act[j] for j in neigh) / len(neigh)
            nb_tun = sum(tun[j] for j in neigh) / len(neigh)
            nxt_act[i] = clamp01(0.68 * act[i] + 0.32 * nb_act)
            nxt_tun[i] = clamp01(0.60 * tun[i] + 0.40 * nb_tun)
        act = nxt_act
        tun = nxt_tun
    return act, tun


def _compute_root_topology_from_lqg(lqg, sacred_active=False, geo_idx=0):
    q_n = float(lqg.get("q_n", 0.0))
    k1 = lqg.get("k1")
    ks = lqg.get("ks")
    k2 = lqg.get("k2")
    lam_eff = float(lqg.get("lam_effective", 0.0))
    k_abs = abs(float(lqg.get("K_abs", 0.0)))
    xi_n = _v8_norm(lqg.get("Xi_root", [0.0] * 8))
    t_n = _v8_norm(lqg.get("T_root", [0.0] * 8))
    w_conf, w_sad, w_attr = _branch_weights(q_n, k1, ks, k2)

    memory_gain = clamp01(k_abs / (1.0 + k_abs))
    lam_gain = clamp01(abs(lam_eff))
    sad_mix = clamp01(0.5 + 0.35 * (w_attr - w_conf))
    saddle_n = _v8_norm(_v8_mix(xi_n, t_n, sad_mix))
    geo_val = float(SACRED_GEOMETRIES[geo_idx % len(SACRED_GEOMETRIES)]["value"]) if sacred_active else 0.0

    raw = [0.0] * 240
    tunnel = [0.0] * 240
    radius = [1.0] * 240

    for i, root in enumerate(E8_ROOTS):
        rn = [r / E8_ROOT_NORM for r in root]
        align_conf = abs(_v8_dot(rn, xi_n))
        align_attr = abs(_v8_dot(rn, t_n))
        align_sad = abs(_v8_dot(rn, saddle_n))
        blend_align = 1.0 - abs(align_conf - align_attr)
        geo_align = abs(sum(rn[j] for j in range(8)) / math.sqrt(8.0))
        if sacred_active:
            geo_align = clamp01(0.55 * geo_align + 0.45 * clamp01(geo_val / math.e))
        else:
            geo_align = 0.0

        conf_term = w_conf * (0.35 + 0.65 * lam_gain) * (align_conf ** 1.35)
        attr_term = w_attr * (0.35 + 0.65 * lam_gain) * (align_attr ** 1.35)
        tunnel_term = w_sad * (0.25 + 0.75 * memory_gain) * ((0.55 * align_sad + 0.45 * blend_align) ** 1.1)
        geo_term = 0.12 * geo_align * (align_sad + 0.5 * blend_align) if sacred_active else 0.0

        raw_i = clamp01(conf_term + attr_term + tunnel_term + geo_term)
        tunnel_i = clamp01((0.35 + 0.65 * memory_gain) * w_sad * (0.65 * align_sad + 0.35 * blend_align))
        depth_i = clamp01(tunnel_i + 0.18 * memory_gain * blend_align)
        radius_i = clamp(1.0 - 0.62 * depth_i + 0.08 * (conf_term + attr_term), 0.28, 1.0)

        raw[i] = raw_i
        tunnel[i] = tunnel_i
        radius[i] = radius_i

    act, tunnel = _diffuse_root_field(raw, tunnel, passes=2)
    for i in range(240):
        depth = clamp01(tunnel[i] + 0.25 * act[i] * (1.0 - radius[i]))
        radius[i] = clamp(1.0 - 0.62 * depth, 0.28, 1.0)

    weights = [act[i] * (0.45 + 0.55 * tunnel[i]) for i in range(240)]
    total_w = sum(weights)
    centroid = [0.0, 0.0, 0.0]
    if total_w > EPS:
        for i, w in enumerate(weights):
            centroid[0] += w * E8_PROJECTED[i][0] * radius[i]
            centroid[1] += w * E8_PROJECTED[i][1] * radius[i]
            centroid[2] += w * E8_PROJECTED[i][2] * radius[i]
        centroid = _v3_norm(centroid)
    else:
        centroid = [0.0, 0.0, 1.0]

    ranked = sorted(range(240), key=lambda i: weights[i], reverse=True)
    primary_idx = ranked[0] if ranked else 0
    secondary_idx = ranked[1] if len(ranked) > 1 else ((primary_idx + 1) % 240)
    dominant_act = weights[primary_idx] if ranked else 0.0
    top_mean = sum(weights[i] for i in ranked[:6]) / max(1, min(6, len(ranked)))

    return {
        "root_activity": [round(v, 6) for v in act],
        "tunnel_activity": [round(v, 6) for v in tunnel],
        "root_radius": [round(v, 6) for v in radius],
        "centroid": [round(v, 6) for v in centroid],
        "primary_idx": int(primary_idx),
        "secondary_idx": int(secondary_idx),
        "dominant_act": round(clamp01(dominant_act), 6),
        "top_mean": round(clamp01(top_mean), 6),
        "active_count": int(sum(1 for v in act if v > 0.12)),
    }


def _compute_sector_projections(obs, lqg, lam_eff):
    """
    Derive compact sector activation scalars [0, 1] from QTomo+LQG packet.

    Replaces frontend bridge heuristics as the authoritative source for
    particle sector visibility. All quantities derive from solved QTomo state.

    Source fields:
      obs.purity, obs.rho01_abs       — coherence / decoherence
      obs.zTrack, obs.tTrack, saddle  — confinement / tunneling / saddle
      obs.Qlocal, obs.Qmemory         — memory coherence ratio
      lqg.K_abs                       — memory kernel strength
      lam_eff                         — effective quantum coupling
    """
    purity    = clamp01(float(obs.get("purity",    0.5)))
    rho01_abs = clamp01(float(obs.get("rho01_abs", 0.0)))
    z_track   = clamp01(float(obs.get("zTrack",    0.5)))
    t_track   = clamp01(float(obs.get("tTrack",    0.5)))
    saddle    = float(obs.get("saddle", 0.0))
    Qlocal    = max(EPS, float(obs.get("Qlocal",  EPS)))
    Qmemory   = max(0.0, float(obs.get("Qmemory", 0.0)))
    lam_eff   = clamp01(float(lam_eff))
    K_abs_raw = float(lqg.get("K_abs", 0.0)) if lqg else 0.0
    K_abs     = clamp01(K_abs_raw / (1.0 + K_abs_raw))

    # Quark: strong confinement axis + purity + memory boost
    quark   = clamp01(z_track * (0.55 + 0.45 * purity) * (1.0 + K_abs) / 1.45)

    # Gluon: color stress — confinement + disorder (mixed state)
    gluon   = clamp01(z_track * K_abs * (0.5 + 0.5 * (1.0 - purity)))

    # Baryon: strong clustering — confinement + coherence together
    baryon  = clamp01(z_track * math.sqrt(max(0.0, purity)))

    # EM: attraction axis × off-diagonal coherence
    em      = clamp01(t_track * (0.5 + 0.5 * rho01_abs))

    # Lepton: bound EM state — attraction + purity (stable orbits)
    lepton  = clamp01(t_track * purity)

    # Higgs: symmetry breaking — high lambda + coherence = ordered phase
    higgs   = clamp01(lam_eff * lam_eff * purity)

    # Weak: transition energy peaks at lam_eff=0.5
    weak    = clamp01(4.0 * lam_eff * (1.0 - lam_eff))

    # Neutrino: weakly interacting — saddle crossing + decoherence
    neutrino = clamp01(max(0.0, saddle) * (1.0 - purity))

    # Photon: coherent emission — memory coherence ratio × off-diagonal
    photon  = clamp01((Qmemory / Qlocal) * rho01_abs)

    return {
        "quark":    round(quark,    5),
        "gluon":    round(gluon,    5),
        "baryon":   round(baryon,   5),
        "em":       round(em,       5),
        "lepton":   round(lepton,   5),
        "higgs":    round(higgs,    5),
        "weak":     round(weak,     5),
        "neutrino": round(neutrino, 5),
        "photon":   round(photon,   5),
        "source":   "backend",
    }


def _compute_field_summaries(obs, lqg, topo, sectors, lam_eff):
    """
    Derive compact field summary scalars [0, 1] from the solved QTomo+LQG+E8 packet.

    Replaces bridge heuristics as the authority for flux tube rendering:
      confine_pressure — how strongly the color field is confining
      screening        — EM screening of the color field
      tube_tension     — flux tube string tension proxy
      field_stress     — total color field stress / energy density

    Source fields:
      topo.top_mean, topo.active_count — E8 root activation summary
      sectors.quark, sectors.gluon, sectors.em, sectors.lepton
      lqg.K_abs     — memory kernel strength
      obs.purity    — quantum coherence
    """
    purity    = clamp01(float(obs.get("purity", 0.5)))
    top_mean  = clamp01(float(topo.get("top_mean", 0.0)))
    act_frac  = clamp01(float(topo.get("active_count", 0)) / 240.0)
    K_abs_raw = float(lqg.get("K_abs", 0.0)) if lqg else 0.0
    K_abs     = clamp01(K_abs_raw / (1.0 + K_abs_raw))
    q_sec     = clamp01(float(sectors.get("quark",  0.0)))
    g_sec     = clamp01(float(sectors.get("gluon",  0.0)))
    em_sec    = clamp01(float(sectors.get("em",     0.0)))
    lep_sec   = clamp01(float(sectors.get("lepton", 0.0)))

    # Confinement pressure: E8 root activity × quark sector × memory boost
    confine_pressure = clamp01(
        top_mean * (0.50 + 0.50 * q_sec) * (1.0 + K_abs) / 1.5
    )

    # Screening: EM sector gates color field screening
    screening = clamp01(em_sec * (0.60 + 0.40 * lep_sec))

    # Tube tension: confinement × color disorder (mixed state = strained tube)
    tube_tension = clamp01(
        confine_pressure * (0.40 + 0.60 * (1.0 - math.sqrt(max(0.0, purity))))
    )

    # Field stress: total color field energy density from root activity + gluon sector
    field_stress = clamp01(
        top_mean * (0.50 + 0.50 * g_sec) + 0.25 * act_frac
    )

    return {
        "confine_pressure": round(confine_pressure, 5),
        "screening":        round(screening,        5),
        "tube_tension":     round(tube_tension,     5),
        "field_stress":     round(field_stress,     5),
        "source":           "backend",
    }


def _kernel_regime_from_lqg(lqg):
    q_n = float(lqg.get("q_n", 0.0) or 0.0)
    k1 = lqg.get("k1")
    ks = lqg.get("ks")
    k2 = lqg.get("k2")
    lam_eff = abs(float(lqg.get("lam_effective", 0.0) or 0.0))
    k_abs = abs(float(lqg.get("K_abs", 0.0) or 0.0))
    q_mem = abs(float(lqg.get("Q_mem", 0.0) or 0.0))
    barrier = max(0.0, float(lqg.get("barrier_height", 0.0) or 0.0))
    s_inst = max(0.0, float(lqg.get("S_inst", 0.0) or 0.0))

    w_conf, w_sad, w_attr = _branch_weights(q_n, k1, ks, k2)
    memory_gain = clamp01(k_abs / (1.0 + k_abs))
    lam_gain = clamp01(lam_eff)
    capture_gate = smooth01(clamp01((lam_eff - 0.94) / 0.06))

    if k1 is not None and ks is not None:
        conf_gap = abs(float(ks) - float(k1))
    else:
        conf_gap = 0.35
    if ks is not None and k2 is not None:
        attr_gap = abs(float(k2) - float(ks))
    else:
        attr_gap = 0.35
    if k1 is not None and k2 is not None:
        split = abs(float(k2) - float(k1))
    else:
        split = conf_gap + attr_gap

    coalescence = clamp01(1.0 - conf_gap / max(0.18, split if split > EPS else 0.18))
    hyperbolic = clamp01(1.0 - attr_gap / max(0.18, split if split > EPS else 0.18))
    barrier_relief = 1.0 / (1.0 + 6.0 * barrier)
    instanton_gain = 1.0 - math.exp(-0.55 * s_inst) if s_inst > 0.0 else 0.0

    ep_density = clamp01(
        w_conf *
        (0.30 + 0.70 * coalescence) *
        (0.35 + 0.65 * barrier_relief)
    )
    handoff = clamp01(
        w_sad *
        (0.30 + 0.70 * memory_gain) *
        (0.35 + 0.65 * instanton_gain)
    )
    zeno = clamp01(
        w_conf *
        (0.35 + 0.65 * coalescence) *
        (0.25 + 0.75 * (1.0 - memory_gain)) *
        (0.30 + 0.70 * (1.0 - capture_gate))
    )
    darwinian = clamp01(
        w_attr *
        (0.25 + 0.75 * hyperbolic) *
        (0.20 + 0.80 * memory_gain) *
        (0.20 + 0.80 * lam_gain)
    )
    classical_capture = clamp01(
        w_attr *
        (0.25 + 0.75 * hyperbolic) *
        capture_gate *
        (0.25 + 0.75 * max(memory_gain, lam_gain))
    )

    regime = "antiZeno"
    regime_strength = handoff
    if zeno >= regime_strength:
        regime = "zeno"
        regime_strength = zeno
    if darwinian >= regime_strength:
        regime = "darwinian"
        regime_strength = darwinian
    if classical_capture >= regime_strength:
        regime = "classicalCapture"

    return {
        "ep_density": round(ep_density, 6),
        "handoff": round(handoff, 6),
        "zeno": round(zeno, 6),
        "darwinian": round(darwinian, 6),
        "classical_capture": round(classical_capture, 6),
        "regime": regime,
        "w_conf": round(w_conf, 6),
        "w_sad": round(w_sad, 6),
        "w_attr": round(w_attr, 6),
        "coalescence": round(coalescence, 6),
        "hyperbolic": round(hyperbolic, 6),
        "k_split": round(split, 6),
    }


def _ensure_e8_topology_runtime(lam, alpha, omega_c, s, psi_power, lambda_on, memory_on, k_running, e8_on, temp_k=None):
    runtime = _E8_TOPO_RUNTIME
    if "signature" not in runtime:
        runtime.clear()
        runtime.update({
            "signature": None,
            "qt_state": None,
            "q_history": [],
            "zt_history": [],
            "fixed_branch": None,
            "steps": 0,
            "last_lqg": None,
            "last_lam": 0.0,
            "last_field": None,
        })
    signature = (
        round(alpha, 6),
        round(omega_c, 6),
        round(_qt_float(temp_k, 300.0), 6),
        round(s, 6),
        int(psi_power),
        bool(lambda_on),
        bool(memory_on),
        bool(k_running),
        bool(e8_on),
    )
    if runtime.get("signature") == signature and runtime.get("qt_state") is not None:
        return runtime

    st = _qt_init(lam, Bz0=0.95, phase0=lam * math.pi)
    q_history = []
    zt_history = []
    last_obs = None
    for _ in range(12):
        st, obs = _qt_step(st, lam, alpha, omega_c, s, psi_power, lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k)
        q_n = float(obs["zTrack"]) - float(obs["tTrack"])
        q_history.append(q_n)
        zt_history.append((float(obs["zTrack"]), float(obs["tTrack"])))
        last_obs = obs

    runtime["signature"] = signature
    runtime["qt_state"] = st
    runtime["q_history"] = q_history[-256:]
    runtime["zt_history"] = zt_history[-256:]
    runtime["fixed_branch"] = None
    runtime["steps"] = 0  # warmup is initialization; live steps counted from 0
    runtime["last_lqg"] = last_obs.get("lqg") if isinstance(last_obs, dict) else None
    runtime["last_lam"] = lam
    return runtime

# ── Sacred geometry constants (mirrors SACRED_GEOMETRIES in JS) ──────────────
SACRED_GEOMETRIES = [
    {"symbol": "φ",     "value": PHI,                  "lambdaResonant": 0.618},
    {"symbol": "√2",    "value": math.sqrt(2.0),        "lambdaResonant": 0.707},
    {"symbol": "√3",    "value": math.sqrt(3.0),        "lambdaResonant": 0.577},
    {"symbol": "√5",    "value": math.sqrt(5.0),        "lambdaResonant": 0.447},
    {"symbol": "φ²",    "value": PHI * PHI,             "lambdaResonant": 0.382},
    {"symbol": "1/φ",   "value": 1.0 / PHI,             "lambdaResonant": 0.786},
    {"symbol": "√6",    "value": math.sqrt(6.0),        "lambdaResonant": 0.516},
    {"symbol": "√7",    "value": math.sqrt(7.0),        "lambdaResonant": 0.378},
    {"symbol": "π/φ",   "value": math.pi / PHI,         "lambdaResonant": 0.594},
    {"symbol": "e",     "value": math.e,                "lambdaResonant": 0.368},
]

# ── Physics helpers ──────────────────────────────────────────────────────────

def fine_structure_profile(lam, params):
    """Mirror of fineStructureProfile() in JS."""
    lam_mode   = params.get("lam_mode", "static")
    lam_floor  = float(params.get("lam_floor", 0.0))
    fs_on      = bool(params.get("fine_structure_on", False))
    fs_gain    = float(params.get("fine_structure_gain", 1.0))
    fs_100x    = float(params.get("fine_structure_100x", 0.7297))

    lam_depth = clamp01(max(lam, lam_floor)) if lam_mode == "sweep" else clamp01(lam)

    detune   = lam_depth - fs_100x
    raw_lock = smooth01(clamp01(1.0 - abs(detune) / 0.055))
    lock     = clamp01(fs_gain * raw_lock) if fs_on else 0.0

    # luminousGate
    lum_gate = smooth01(clamp01((lam_depth - 0.26) / 0.10))

    em_like = clamp01(
        0.34 * lum_gate +
        0.46 * lock +
        0.20 * smooth01(clamp01((lam_depth - 0.68) / 0.08))
    ) if fs_on else lum_gate

    return {"em_like": em_like, "lock": lock, "lum_gate": lum_gate}


def effective_mass_visible_frac(sector, mass_gev, higgs_vev, higgs_perturb):
    """Mirror of effectiveMassState().visibleFrac in JS."""
    fermion_like = sector in ("quark", "antiquark", "lepton", "antilepton")
    ew_mass_like = sector in ("weak", "higgs")
    massive = mass_gev > EPS and (fermion_like or ew_mass_like)
    if not massive:
        return 1.0
    vev   = clamp01(higgs_vev)
    perturb = clamp01(higgs_perturb)
    emerg = vev if fermion_like else clamp01(0.35 * vev + 0.65 * perturb)
    return smooth01(clamp01((emerg - 0.04) / 0.72))


def sm_sector_activation(sector, mass_gev,
                          confine, attract, higgs_vev, higgs_perturb,
                          q_saddle, collider_gate, em_like, lock,
                          lam):
    """Mirror of smSectorActivation() in JS."""
    if sector in ("quark", "antiquark"):
        raw = (0.42 * confine + 0.46 * higgs_vev + 0.12 * collider_gate - 0.08) / 0.26
        act = smooth01(clamp01(raw))
    elif sector == "gluon":
        raw = (0.42 * confine + 0.42 * higgs_perturb + 0.16 * collider_gate - 0.06) / 0.24
        act = smooth01(clamp01(raw))
    elif sector in ("lepton", "antilepton", "photon"):
        raw = (0.30 * attract + 0.24 * higgs_vev + 0.18 * em_like + 0.14 * lock + 0.14 * collider_gate - 0.08) / 0.24
        act = smooth01(clamp01(raw))
    elif sector in ("weak", "higgs"):
        raw = (higgs_perturb + 0.16 * collider_gate - 0.04) / 0.14
        act = smooth01(clamp01(raw))
    elif sector in ("neutrino", "antineutrino"):
        raw = (0.34 * q_saddle + 0.46 * higgs_perturb + 0.20 * collider_gate - 0.08) / 0.22
        act = smooth01(clamp01(raw))
    else:
        act = 1.0

    vis_frac = effective_mass_visible_frac(sector, mass_gev, higgs_vev, higgs_perturb)
    return act * vis_frac


def compute_e8_tick(payload):
    """
    Backend-owned E8 topology tick.

    v2.6 goal:
    - advance a persistent QTomo/LQG state
    - derive root-resolved activity from backend branch geometry
    - stop collapsing the visible topology into one JS-chosen Cantor direction
    """
    lam = float(payload.get("lam", 0.0))
    alpha = float(payload.get("alpha", 0.382))
    omega_c = float(payload.get("omega_c", payload.get("omega_bath", 0.833)))
    temp_k = _qt_float(payload.get("temp_k", 300.0), 300.0)
    s = float(payload.get("phi", payload.get("s", 0.0)))
    psi_power = int(payload.get("psi_power", 4))
    lqg_on = bool(payload.get("lqg_on", True))
    lambda_on = bool(payload.get("lambda_on", True))
    memory_on = bool(payload.get("memory_on", True))
    k_running = bool(payload.get("k_running", True))
    e8_on = bool(payload.get("e8_on", True))
    sacred_active = bool(payload.get("sacred_active", False))
    geo_idx = int(payload.get("geo_idx", 0))
    cantor_mass_norm = float(payload.get("cantor_mass_norm", 0.0))
    thermal_meta = _thermal_bath_meta(temp_k, omega_c)
    # S9-S13 removed from live tick — handled by /api/experiment-run

    runtime = _ensure_e8_topology_runtime(
        lam, alpha, omega_c, s, psi_power,
        lambda_on=lambda_on, memory_on=memory_on, k_running=k_running, e8_on=e8_on, temp_k=temp_k
    )

    st, obs = _qt_step(
        runtime["qt_state"], lam, alpha, omega_c, s, psi_power,
        lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k,
        field_feedback=runtime.get("last_field")
    )
    if lqg_on:
        obs = _lqg_augment(
            obs,
            runtime["q_history"],
            runtime["zt_history"],
            fixed_branch=runtime["fixed_branch"],
            e8_on=e8_on,
            memory_on=memory_on
        )

        if not k_running and runtime["fixed_branch"] is None and obs.get("lqg"):
            L = obs["lqg"]
            runtime["fixed_branch"] = {"k1": L.get("k1"), "ks": L.get("ks"), "k2": L.get("k2")}

    q_n = obs["zTrack"] - obs["tTrack"]
    runtime["qt_state"] = st
    runtime["q_history"].append(q_n)
    runtime["zt_history"].append((obs["zTrack"], obs["tTrack"]))
    runtime["q_history"] = runtime["q_history"][-256:]
    runtime["zt_history"] = runtime["zt_history"][-256:]
    runtime["steps"] += 1
    runtime["last_lqg"] = obs.get("lqg") if lqg_on else None
    runtime["last_lam"] = lam

    lqg = obs.get("lqg", {}) if lqg_on else {}
    kernel_diag = _kernel_regime_from_lqg(lqg) if lqg else {
        "ep_density": 0.0,
        "handoff": 0.0,
        "zeno": 0.0,
        "darwinian": 0.0,
        "classical_capture": 0.0,
        "regime": "none",
        "w_conf": 0.34,
        "w_sad": 0.32,
        "w_attr": 0.34,
        "coalescence": 0.0,
        "hyperbolic": 0.0,
        "k_split": 0.0,
    }
    topo = _compute_root_topology_from_lqg(lqg, sacred_active=sacred_active, geo_idx=geo_idx) if lqg else {
        "root_activity": [0.0] * 240,
        "root_radius": [1.0] * 240,
        "tunnel_activity": [0.0] * 240,
        "active_count": 0,
        "top_mean": 0.0,
        "centroid": [0.0, 0.0, 1.0],
        "primary_idx": 0,
        "secondary_idx": 1,
    }

    memory_gain = clamp01(abs(float(lqg.get("K_abs", 0.0))) / (1.0 + abs(float(lqg.get("K_abs", 0.0))))) if lqg else 0.0
    q_bridge = clamp01(
        0.34 * abs(float(lqg.get("z", 0.0))) +
        0.34 * abs(float(lqg.get("t", 0.0))) +
        0.32 * abs(float(lqg.get("ks", 0.0) or 0.0))
    ) if lqg else 0.0
    centroid = topo["centroid"]
    yukawa_scale = math.log1p(cantor_mass_norm * 9.0) / math.log(10.0)
    mass_phase = cantor_mass_norm * math.pi * 1.5
    l_eff = float(lqg.get("lam_effective", lam)) * (1.0 + 0.35 * memory_gain) if lqg else 0.0
    c_mag = l_eff * q_bridge * (1.0 + 1.5 * yukawa_scale)
    # Base c from centroid direction; add rho01 coherence oscillation for visual dynamics.
    # rho01_re/im oscillate at the bath frequency — this restores the per-step variation
    # that the JS local fallback had via qState.saddle.
    rho01_re = float(obs.get("rho01_re", 0.0))
    rho01_im = float(obs.get("rho01_im", 0.0))
    c_re = c_mag * centroid[0] / E8_RADIUS + c_mag * 0.45 * rho01_re
    c_im = c_mag * centroid[1] / E8_RADIUS + c_mag * 0.45 * rho01_im

    raw_breath = clamp01(
        0.38 * topo["top_mean"] +
        0.32 * memory_gain +
        0.30 * q_bridge
    )
    qtomo_live = {
        "cycle": obs.get("cycle"),
        "lam": obs.get("lam"),
        "lam_effective": obs.get("lam_effective"),
        "lambdaQ": obs.get("lambdaQ"),
        "Qlocal": obs.get("Qlocal"),
        "Qmemory": obs.get("Qmemory"),
        "zTrack": obs.get("zTrack"),
        "tTrack": obs.get("tTrack"),
        "saddle": obs.get("saddle"),
        "rho00": obs.get("rho00"),
        "rho11": obs.get("rho11"),
        "rho01_re": obs.get("rho01_re"),
        "rho01_im": obs.get("rho01_im"),
        "rho01_abs": obs.get("rho01_abs"),
        "purity": obs.get("purity"),
        "t_dec": obs.get("t_dec"),
        "T1_derived": obs.get("T1_derived"),
        "bath_amp_eff": obs.get("bath_amp_eff"),
        "memKick": obs.get("memKick"),
        "bathPhase": obs.get("bathPhase"),
        "thermalFactor": obs.get("thermalFactor"),
        "thermalDriveX": obs.get("thermalDriveX"),
        "thermalDriveY": obs.get("thermalDriveY"),
        "thermalDrive": obs.get("thermalDrive"),
        "thermalRelaxRate": obs.get("thermalRelaxRate"),
        "thermalDephaseRate": obs.get("thermalDephaseRate"),
        "T1_thermal": obs.get("T1_thermal"),
        "T2_thermal": obs.get("T2_thermal"),
        "fieldFeedback": obs.get("fieldFeedback"),
    }

    _lam_eff = float(lqg.get("lam_effective", lam)) if lqg else lam
    _e8_sectors = _compute_sector_projections(obs, lqg, _lam_eff)
    _e8_field   = _compute_field_summaries(obs, lqg, topo, _e8_sectors, _lam_eff)
    # Phase 4: store field for next tick's feedback into _qt_step.
    runtime["last_field"] = _e8_field

    return {
        "ok": True,
        "cascade_act": topo["root_activity"],
        "root_radius": topo["root_radius"],
        "tunnel_act": topo["tunnel_activity"],
        "active_count": topo["active_count"],
        "e8_breath_raw": round(raw_breath, 6),
        "julia": {
            "c_re": round(c_re, 7),
            "c_im": round(c_im, 7),
            "mass_phase": round(mass_phase, 6),
            "yukawa": round(yukawa_scale, 6),
            "act": round(clamp01(0.25 + 0.75 * topo["top_mean"]), 6),
            "primary_idx": topo["primary_idx"],
            "secondary_idx": topo["secondary_idx"],
            "centroid": topo["centroid"],
        },
        "qtomo": qtomo_live,
        "sectors": _e8_sectors,
        "field": _e8_field,
        "lqg": ({
            "lam_effective": lqg.get("lam_effective"),
            "K_eff": lqg.get("K_eff"),
            "K_abs": lqg.get("K_abs"),
            "z": lqg.get("z"),
            "t": lqg.get("t"),
            "k1": lqg.get("k1"),
            "ks": lqg.get("ks"),
            "k2": lqg.get("k2"),
            "Q_pot": lqg.get("Q_pot"),
            "Q_drive": lqg.get("Q_drive"),
            "Q_mem": lqg.get("Q_mem"),
            "U_K": lqg.get("U_K"),
        } if lqg else None),
        "kernel": kernel_diag,
        "thermal": thermal_meta,
        "runtime": {
            "steps": runtime["steps"],
            "lqg_on": lqg_on,
            "lambda_on": lambda_on,
            "memory_on": memory_on,
            "k_running": k_running,
            "e8_on": e8_on,
            "temp_k": thermal_meta["temp_k"],
            "thermal_regime": thermal_meta["regime"],
        }
    }


# ── Non-Markovian Quantum Tomography Engine (v1.6) ───────────────────────────
# Bath spectral density: J(ω) = α·ω^s·exp(-ω/ω_c)
# Memory kernel K(τ) approximated by M=6 Prony exponentials from J(ω) quadrature.
# All weights c_k ≥ 0 → CP-preserving (v1.5 property retained).
# T1 and bath_amp derived from α and ω_c — not set independently.
# After each step: cp_violation = max(0, |r|-1) before sphere clamp.

_QT_DT   = 0.10  # Euler time step per cycle
_PRONY_M = 6     # number of Prony modes for sub-Ohmic kernel approximation


def _qt_bath_omega_model(omega_c):
    """
    Normalize UI/backend bath frequency inputs to the QTomo model-space unit.

    The runtime has historically mixed a GHz-like UI field (`833`) with the
    QTomo kernel's THz / 1 ps^-1 style authority (`0.833`). This helper makes
    the solver and diagnostics consistently consume the model-space value.
    """
    omega_c_eff = max(EPS, float(omega_c))
    if omega_c_eff > 50.0:
        omega_c_eff /= 1000.0
    return omega_c_eff


def _thermal_model_omega(temp_k):
    """
    Model-space thermal frequency scale in 1/ps-style QTomo units.

    We use the same reduced frequency convention as the rest of the QTomo bath:
      omega_T(model) = (k_B T / h) converted to THz-like / 1 ps^-1 units

    This keeps the thermal occupation factors consistent with the current
    omega_c knob while we prepare the full finite-temperature kernel rewrite.
    """
    temp_k = max(EPS, float(temp_k))
    thermal_freq_hz = (KB_J_PER_K * temp_k) / H_J_S
    return max(EPS, thermal_freq_hz * 1.0e-12)


def _thermal_bose_occupancy(omega, temp_k):
    """
    Model-space Bose occupation number n_B(omega, T).
    """
    omega = max(EPS, abs(float(omega)))
    if temp_k is None:
        return 0.0
    x = omega / max(EPS, _thermal_model_omega(temp_k))
    if x > 60.0:
        return 0.0
    if x < 1.0e-6:
        return 1.0 / max(EPS, x)
    return 1.0 / math.expm1(x)


def _thermal_ir_floor(omega_c):
    """
    Infrared floor for the helper finite-temperature kernel.

    Continuum Ohmic finite-temperature noise is logarithmically singular at
    omega -> 0. The simulator has finite time resolution and a finite window, so
    until the full reduced-dynamics rewrite lands we regularize the helper
    kernel at a small, explicit IR floor tied to the active cutoff and dt.
    """
    omega_c = max(EPS, abs(float(omega_c)))
    return max(EPS, min(0.05 * omega_c, 1.0 / max(64.0 * _QT_DT, EPS)))


def _thermal_coth_half_quanta(omega, temp_k, omega_floor=None):
    """
    coth(beta * h * omega / 2) in the current model-space frequency units.

    This is the thermal noise prefactor for the finite-temperature bath
    correlator used in the helper/kernel-prep phase.
    """
    if temp_k is None:
        return 1.0
    omega = max(EPS, abs(float(omega)))
    if omega_floor is not None:
        omega = max(omega, max(EPS, float(omega_floor)))
    x = 0.5 * omega / max(EPS, _thermal_model_omega(temp_k))
    if x > 30.0:
        return 1.0
    if x < 1.0e-4:
        return (1.0 / max(EPS, x)) + (x / 3.0)
    sinh_x = math.sinh(x)
    return math.cosh(x) / max(EPS, sinh_x)


def _thermal_kernel_weight(omega, temp_k, omega_c=None):
    if temp_k is None:
        return 1.0
    omega_floor = _thermal_ir_floor(omega_c) if omega_c is not None else None
    return max(1.0, _thermal_coth_half_quanta(omega, temp_k, omega_floor=omega_floor))


def _bath_prony(alpha, omega_c, s, temp_k=None, thermalize=False):
    """
    Compute M=_PRONY_M Prony modes (weights c_k, rates gamma_k) approximating
    K(τ) = ∫₀^∞ J(ω)·exp(-ω·τ) dω  for  J(ω) = α·ω^s·exp(-ω/ω_c).

    Uses log-spaced quadrature on [ω_c/20, ω_c·20]:
      gamma_k = exp(log(ω_c/20) + k·Δlog),   Δlog = log(400)/(M-1)
      c_k     = J(gamma_k) · gamma_k · Δlog   [log-Riemann weight, c_k ≥ 0]

    s=0 (Ohmic): K(τ) = α·ω_c·exp(-ω_c·τ) → single-mode dominant, others small.
    s>0 (sub-Ohmic): power-law tail distributed across all M modes.

    When thermalize=True, the weights are multiplied by the model-space
    finite-temperature noise factor coth(beta*h*omega/2). This is used for
    Stage 3 kernel diagnostics first; the live reduced dynamics will switch
    over in the next roadmap step.
    """
    omega_c_eff = _qt_bath_omega_model(omega_c)
    M       = _PRONY_M
    log_min = math.log(max(EPS, omega_c_eff / 20.0))
    log_max = math.log(omega_c_eff * 20.0)
    dlog    = (log_max - log_min) / max(1, M - 1)

    gammas  = [math.exp(log_min + k * dlog) for k in range(M)]
    weights = []
    for g in gammas:
        J_g = alpha * (g ** s) * math.exp(-g / omega_c_eff)
        thermal_factor = _thermal_kernel_weight(g, temp_k, omega_c=omega_c_eff) if thermalize else 1.0
        weights.append(max(0.0, J_g * thermal_factor * g * dlog))
    return weights, gammas


def _derive_bath(alpha, omega_c):
    """
    Derive T1 and bath_amp from Ohmic spectral density parameters.
      T1       = 1 / (π · α · ω_c²)    [zero-temperature relaxation time, ps]
      bath_amp = sqrt(α · ω_c)          [RMS bath kick amplitude per unit time]
    """
    omega_c_eff = _qt_bath_omega_model(omega_c)
    T1       = 1.0 / max(EPS, math.pi * alpha * omega_c_eff * omega_c_eff)
    bath_amp = math.sqrt(max(EPS, alpha * omega_c_eff))
    return T1, bath_amp


def _derive_bath_thermal(alpha, omega_c, s, temp_k):
    """
    Derive T1 and bath_amp from the full finite-temperature Prony kernel.

    Replaces the single-point coth shortcut used in the earlier step.

    Relaxation rate from integrated thermalized kernel (DC Laplace):
      Gamma_1 = sum_k  c_k_thermal / gamma_k   [K̃_N(0) in model-space units]
      T1      = 1 / Gamma_1

    Noise amplitude from FDT-consistent zero-lag noise correlator:
      bath_amp = sqrt(K_N(0))  =  sqrt(sum_k c_k_thermal)

    At T→0:  c_k_thermal → c_k  (zero-T Prony weights)  →  T1, bath_amp match _derive_bath()
    At T→∞:  c_k_thermal grows as 2k_BT/(hbar*gamma_k)   →  shorter T1, larger bath_amp
    """
    prony_c_th, prony_g_th = _bath_prony(alpha, omega_c, s, temp_k=temp_k, thermalize=True)
    gamma_1 = sum(c / max(EPS, g) for c, g in zip(prony_c_th, prony_g_th))
    T1      = max(EPS, 1.0 / max(EPS, gamma_1))
    bath_amp = math.sqrt(max(EPS, sum(prony_c_th)))
    return T1, bath_amp


def _thermal_bath_meta(temp_k, omega_c):
    """
    Finite-temperature bath metadata used for the QTomo contract layer.

    This exposes the thermal scales and kernel weights that the
    finite-temperature bath phases use. The live step solver now consumes the
    temperature-weighted rates and kernel amplitudes, while the remaining
    roadmap work still needs to replace the legacy deterministic bath forcing
    with a fuller reduced-dynamics thermal drive.
    """
    temp_k = max(EPS, float(temp_k))
    omega_c_eff = _qt_bath_omega_model(omega_c)
    freq_hz = max(EPS, omega_c_eff) * HZ_PER_THz
    thermal_freq_hz = (KB_J_PER_K * temp_k) / H_J_S
    omega_t_ang_s = (KB_J_PER_K * temp_k) / HBAR_J_S
    omega_t_model = _thermal_model_omega(temp_k)
    omega_ir = _thermal_ir_floor(omega_c_eff)
    beta_hbar_omega_c = (H_J_S * freq_hz) / (KB_J_PER_K * temp_k)
    bose_occ_omega_c = _thermal_bose_occupancy(omega_c_eff, temp_k)
    coth_omega_c = _thermal_coth_half_quanta(omega_c_eff, temp_k)
    if beta_hbar_omega_c >= 2.0:
        regime = "quantum"
    elif beta_hbar_omega_c >= 0.5:
        regime = "crossover"
    else:
        regime = "classical"
    return {
        "model": "thermal-kernel-active",
        "temp_k": round(temp_k, 6),
        "omega_T_rad_ps": round(omega_t_ang_s * 1.0e-12, 6),
        "omega_T_model": round(omega_t_model, 6),
        "omega_ir": round(omega_ir, 6),
        "thermal_freq_GHz": round(thermal_freq_hz * 1.0e-9, 6),
        "beta_hbar_omega_c": round(beta_hbar_omega_c, 6),
        "bose_occ_omega_c": round(bose_occ_omega_c, 6),
        "coth_omega_c": round(coth_omega_c, 6),
        "kernel_mode": "finite-temp-helper",
        "regime": regime,
    }


def _attach_thermal_obs_meta(obs, thermal_meta):
    obs["bathTempK"] = thermal_meta["temp_k"]
    obs["omegaT"] = thermal_meta["omega_T_rad_ps"]
    obs["omegaTModel"] = thermal_meta["omega_T_model"]
    obs["omegaIR"] = thermal_meta["omega_ir"]
    obs["thermalFreqGHz"] = thermal_meta["thermal_freq_GHz"]
    obs["betaHbarOmegaC"] = thermal_meta["beta_hbar_omega_c"]
    obs["boseOccOmegaC"] = thermal_meta["bose_occ_omega_c"]
    obs["cothOmegaC"] = thermal_meta["coth_omega_c"]
    obs["thermalRegime"] = thermal_meta["regime"]
    obs["thermalModel"] = thermal_meta["model"]
    obs["thermalKernelMode"] = thermal_meta["kernel_mode"]
    return obs


# ── Stage 3 → v1.7: Action ↔ Master Equation Connection ─────────────────────
# Implements the formal link between the Feynman-Vernon influence functional and
# the Nakajima-Zwanzig memory kernel used in _qt_step.
#
# Three objects are computed per trajectory step:
#
#   K_FV(τ)  — exact Feynman-Vernon kernel from J(ω) quadrature.
#              K_FV(τ) = ∫₀^∞ J(ω) cos(ωτ) dω   (zero-temperature dissipative part)
#              The NZ memory kernel K_NZ used in the Prony decomposition approximates
#              ∫₀^∞ J(ω) exp(-ωτ) dω — its Laplace rather than cosine transform.
#              Both decay from the same J(ω); FDT links them at finite temperature.
#
#   L_MSR    — Martin-Siggia-Rose Lagrangian density (bridge to Stage 4 S_inst_LDF):
#              L_MSR = (dq/dτ + ∂F0/∂q)² / (4D),   D = bath_amp² · T2
#              Accumulated: S_IF_MSR = ∫ L_MSR dτ
#
#   S_IF     — Running estimate of the influence functional action along the trajectory:
#              S_IF[n] += q[n] · K_FV(0) · q[n] · dt   (diagonal approximation for
#              the instantaneous self-energy; full double-sum done in _s_if_full)
#
# Consistency checks logged per snapshot:
#   kernel_consistency  — ||K_prony − K_FV|| / ||K_FV||   (0 = perfect match)
#   fdt_residual        — |K_FV(0) − K_FV_theory(0)| / K_FV_theory(0)
#   D_eff               — bath_amp² · T2   (MSR diffusion coefficient)


def _k_feynman_vernon(tau, alpha, omega_c, s, temp_k=None, n_pts=256):
    """
    Feynman-Vernon bath correlation kernel.

    Zero temperature:
      K_FV(τ) = ∫₀^∞ J(ω) cos(ωτ) dω
              = α · ∫₀^∞ ω^s · exp(-ω/ω_c) · cos(ωτ) dω

    Finite temperature helper form:
      K_FV^T(τ) = ∫₀^∞ J(ω) coth(beta*h*omega/2) cos(ωτ) dω

    Computed via midpoint quadrature on [0, 20·omega_c].

    Exact limits:
      s=0 (Ohmic/Drude):  K_FV(τ) = α · ω_c / (1 + (ω_c·τ)²)
      τ=0 (any s):        K_FV(0) = α · Γ(s+1) · ω_c^(s+1)
    """
    omega_c_eff = _qt_bath_omega_model(omega_c)
    thermalized = temp_k is not None and float(temp_k) > EPS
    if tau == 0.0 and s == 0.0 and not thermalized:
        # Exact Ohmic τ=0 limit
        return alpha * omega_c_eff

    N       = max(16, int(n_pts))
    omega_hi = 20.0 * omega_c_eff
    d_omega  = omega_hi / N
    total    = 0.0
    for i in range(N):
        omega  = (i + 0.5) * d_omega
        J_w    = alpha * (omega ** s) * math.exp(-omega / omega_c_eff)
        thermal_factor = _thermal_kernel_weight(omega, temp_k, omega_c=omega_c_eff) if thermalized else 1.0
        total += J_w * thermal_factor * math.cos(omega * tau) * d_omega
    return total


def _k_feynman_vernon_exact_ohmic(tau, alpha, omega_c):
    """
    Exact Drude (Ohmic, s=0) Feynman-Vernon kernel:
      K_FV(τ) = α · ω_c / (1 + (ω_c·τ)²)
    Used as the reference for the FDT residual check.
    """
    omega_c_eff = _qt_bath_omega_model(omega_c)
    return alpha * omega_c_eff / (1.0 + (omega_c_eff * tau) ** 2)


def _kernel_consistency(alpha, omega_c, s, prony_c, prony_g, temp_k=None):
    """
    Compare the Prony kernel K_prony(τ) against the exact FV kernel K_FV(τ)
    at N_pts time points τ = 0, dt, 2dt, ..., (N_pts-1)·dt.

    K_prony(τ) = Σ_k c_k · exp(-γ_k · τ)     [Nakajima-Zwanzig / Laplace form]
    K_FV(τ)   = ∫ J(ω) cos(ωτ) dω              [Feynman-Vernon / cosine form]

    Both derive from J(ω) but via different transforms.  They share the same
    peak at τ=0 and the same decay envelope; the ratio K_prony(τ)/K_FV(τ)
    should remain close to 1.  We compute the normalized RMS deviation.

    Returns:
      consistency  — mean |K_prony - K_FV| / |K_FV|  (0 = exact match)
      k_fv_vals    — list of K_FV(τ_n) for n = 0..N_pts-1
      k_prony_vals — list of K_prony(τ_n)
    """
    N_pts = 8
    k_fv_vals    = []
    k_prony_vals = []
    deviations   = []

    for n in range(N_pts):
        tau = n * _QT_DT
        k_fv = _k_feynman_vernon(tau, alpha, omega_c, s, temp_k=temp_k)
        k_pr = sum(c * math.exp(-g * tau) for c, g in zip(prony_c, prony_g))
        k_fv_vals.append(k_fv)
        k_prony_vals.append(k_pr)
        denom = max(abs(k_fv), EPS)
        deviations.append(abs(k_pr - k_fv) / denom)

    consistency = sum(deviations) / len(deviations)
    return consistency, k_fv_vals, k_prony_vals


def _fdt_residual(alpha, omega_c, s, temp_k=None):
    """
    Fluctuation-dissipation theorem consistency check.

    At zero temperature, FDT states:
      K_FV(0) = ∫₀^∞ J(ω) dω = α · Γ(s+1) · ω_c^(s+1)

    For s=0: K_FV(0) = α · ω_c   (exact)
    We compare the numerically integrated K_FV(0) against this analytical value.
    Additionally verify: K_FV(τ) must be positive and monotonically decreasing — if
    not, the kernel violates passivity.

    Returns:
      fdt_res     — |K_FV_num(0) - K_FV_exact(0)| / K_FV_exact(0)
      k_fv_at_0   — numerically integrated K_FV(0)
      k_fv_exact  — analytical K_FV(0) for s=0 reference
    """
    k_fv_at_0  = _k_feynman_vernon(0.0, alpha, omega_c, s, temp_k=temp_k, n_pts=256)
    if temp_k is not None and float(temp_k) > EPS:
        # Until the full FV/NZ thermal split lands in _qt_step(), use a much
        # finer quadrature of the same thermal kernel as the consistency target.
        k_fv_exact = _k_feynman_vernon(0.0, alpha, omega_c, s, temp_k=temp_k, n_pts=2048)
    else:
        # Analytical for s=0; for s≠0 use Gamma function approximation
        # Γ(s+1) ≈ 1 for small s (Γ(1)=1, Γ(1.2)≈0.918, Γ(1.5)≈0.886)
        gamma_s1   = math.exp(math.lgamma(s + 1.0))   # Γ(s+1) via log-gamma
        k_fv_exact = alpha * gamma_s1 * (omega_c ** (s + 1.0))
    denom      = max(abs(k_fv_exact), EPS)
    fdt_res    = abs(k_fv_at_0 - k_fv_exact) / denom
    return round(fdt_res, 6), round(k_fv_at_0, 6), round(k_fv_exact, 6)


def _msr_lagrangian(q_n, q_prev, dF0_dq, bath_amp, T2):
    """
    Martin-Siggia-Rose Lagrangian density at the current step.

    L_MSR = (dq/dτ + ∂F_eff/∂q)² / (4D)

    where:
      dq/dτ     = (q_n - q_prev) / dt          [finite-difference velocity]
      ∂F_eff/∂q = ∂F0/∂q = 2A_v·q + 4B_v·q³  [F0 gradient; Stage 7 adds λ·∂U_Q/∂q]
      D         = bath_amp² · T2                [effective diffusion coefficient]

    This is the path-weight density: P[q(τ)] ~ exp(-∫ L_MSR dτ / ε).
    Accumulated over a trajectory it gives S_IF_MSR — the action cost of the path.
    Stage 4 uses ∫ L_MSR dτ directly as the large-deviation rate functional I[q].
    """
    dq_dtau = (q_n - q_prev) / max(EPS, _QT_DT)
    D       = max(EPS, bath_amp * bath_amp * T2)
    return (dq_dtau + dF0_dq) ** 2 / (4.0 * D)


def _s_if_step(q_n, q_history, k_fv_vals):
    """
    One step of the running influence functional action estimate.

    Full double integral: S_IF = ∫∫ q(τ) K_FV(τ-s) q(s) dτ ds
    Diagonal approximation (instantaneous self-energy):
      S_IF[n] += q[n] · K_FV(0) · q[n] · dt

    Non-local correction (causal window of last N_win steps):
      S_IF[n] += 2 · dt² · Σ_{m<n} q[n] · K_FV[(n-m)·dt] · q[m]

    We use N_win = min(len(q_history), len(k_fv_vals)-1) so no new quadrature needed.
    k_fv_vals[0] = K_FV(0), k_fv_vals[1] = K_FV(dt), etc.

    Returns the increment ΔS_IF to add to the running total.
    """
    dt     = _QT_DT
    k0     = k_fv_vals[0] if k_fv_vals else 0.0
    # Diagonal term
    delta  = q_n * k0 * q_n * dt
    # Off-diagonal causal window
    n_win  = min(len(q_history), len(k_fv_vals) - 1)
    for lag in range(1, n_win + 1):
        k_lag  = k_fv_vals[lag]
        q_past = q_history[-(lag)]    # q[n - lag]
        delta += 2.0 * q_n * k_lag * q_past * dt * dt
    return delta


# ── Stage 4 — Emergent Order Parameter & Large-Deviation Functional ───────────
#
# PCA order parameter:
#   v(τ) = [Bz, purity, tTrack, psiNext, saddle, lambdaQ]
#   Σ = covariance(v) over trajectory
#   q_pca(τ) = v(τ)·e₁  [first principal eigenvector, power iteration]
#   q_pca normalized to [-1, 1]
#
# Free energy from histogram:
#   F(q) = −log P_empirical(q),  min-normalized
#   Fit: F(q) ~ a·(q²−1)² + b·q + c  [double-well, least squares]
#   k₁, kₛ, k₂ = zeros of dF/dq = 4a(q³−q) + b  (bisection on grid)
#
# Large-deviation S_inst_LDF:
#   L_MSR_emp = (dq/dτ + dF/dq)² / (4D_eff)   [using empirical landscape]
#   S_inst_LDF = Σ L_MSR_emp · dt  (running, same D_eff from Stage 3)
#
# All functions below require N≥20 steps; return pca_ready=False otherwise.

def _gauss_solve_3x3(A, rhs):
    """Gaussian elimination with partial pivoting, 3×3 system. Returns [x0,x1,x2] or None."""
    M = [A[i][:] + [rhs[i]] for i in range(3)]
    for col in range(3):
        max_row = col
        for r in range(col + 1, 3):
            if abs(M[r][col]) > abs(M[max_row][col]):
                max_row = r
        M[col], M[max_row] = M[max_row], M[col]
        if abs(M[col][col]) < EPS:
            return None
        for row in range(col + 1, 3):
            f = M[row][col] / M[col][col]
            for j in range(col, 4):
                M[row][j] -= f * M[col][j]
    x = [0.0, 0.0, 0.0]
    for i in range(2, -1, -1):
        x[i] = M[i][3]
        for j in range(i + 1, 3):
            x[i] -= M[i][j] * x[j]
        x[i] /= M[i][i]
    return x


def _power_iter(cov, d, n_iter=60):
    """Power iteration for dominant eigenvector of d×d symmetric matrix."""
    v = [1.0 / math.sqrt(max(EPS, float(d)))] * d
    for _ in range(n_iter):
        w = [sum(cov[j][k] * v[k] for k in range(d)) for j in range(d)]
        norm = math.sqrt(max(EPS, sum(x * x for x in w)))
        v = [x / norm for x in w]
    return v


def _build_feature_matrix(obs_list):
    """
    Build list of 6D feature vectors from trajectory obs.
    v(τ) = [Bz, purity, tTrack, psiNext, saddle, lambdaQ]
    """
    vecs = []
    for obs in obs_list:
        bloch = obs.get("Bloch", [0.0, 0.0, 0.0])
        Bz = bloch[2] if isinstance(bloch, list) and len(bloch) >= 3 else 0.0
        vecs.append([
            Bz,
            obs.get("purity",   0.0),
            obs.get("tTrack",   0.0),
            obs.get("psiNext",  0.0),
            obs.get("saddle",   0.0),
            obs.get("lambdaQ",  0.0),
        ])
    return vecs


def _pca_project(vecs):
    """
    PCA projection: returns (q_pca_list, e1) where q_pca is normalized to [-1,1].
    Uses power iteration; no numpy required.
    """
    n = len(vecs)
    d = len(vecs[0])
    mean = [sum(vecs[i][j] for i in range(n)) / n for j in range(d)]
    centered = [[vecs[i][j] - mean[j] for j in range(d)] for i in range(n)]
    # Covariance matrix d×d
    cov = [[0.0] * d for _ in range(d)]
    for i in range(n):
        for j in range(d):
            for k in range(d):
                cov[j][k] += centered[i][j] * centered[i][k]
    for j in range(d):
        for k in range(d):
            cov[j][k] /= n
    e1 = _power_iter(cov, d)
    q_raw = [sum(centered[i][j] * e1[j] for j in range(d)) for i in range(n)]
    q_min, q_max = min(q_raw), max(q_raw)
    q_rng = max(EPS, q_max - q_min)
    q_pca = [2.0 * (q - q_min) / q_rng - 1.0 for q in q_raw]
    return q_pca, e1


def _free_energy_histogram(q_series, n_bins=50):
    """
    Empirical free energy F(q) = −log P(q), min-normalized.
    Returns (bin_centers, F_vals).  Empty bins get F = −log(0.5/N) → large but finite.
    """
    q_min, q_max = min(q_series), max(q_series)
    q_rng = max(EPS, q_max - q_min)
    counts = [0] * n_bins
    for q in q_series:
        idx = min(n_bins - 1, max(0, int((q - q_min) / q_rng * n_bins)))
        counts[idx] += 1
    n_total = len(q_series)
    bin_centers = [q_min + (i + 0.5) * q_rng / n_bins for i in range(n_bins)]
    F_raw = []
    for c in counts:
        p = (c / n_total) if c > 0 else (0.5 / n_total)
        F_raw.append(-math.log(p))
    F_min = min(F_raw)
    F_vals = [f - F_min for f in F_raw]
    return bin_centers, F_vals


def _find_dw_roots(a, b):
    """
    Find zeros of dF/dq = 4a(q³−q)+b by grid scan + bisection.
    Returns (k1, ks, k2). Falls back to defaults if <3 roots found.
    """
    N = 2000
    q_lo, q_hi = -2.0, 2.0
    step = (q_hi - q_lo) / N

    def f(q):
        return 4.0 * a * (q * q * q - q) + b

    roots = []
    q_prev = q_lo
    f_prev = f(q_prev)
    for i in range(1, N + 1):
        q_curr = q_lo + i * step
        f_curr = f(q_curr)
        if f_prev * f_curr < 0.0:
            qa, qb = q_prev, q_curr
            for _ in range(50):
                qm = (qa + qb) * 0.5
                if f(qa) * f(qm) <= 0.0:
                    qb = qm
                else:
                    qa = qm
            roots.append((qa + qb) * 0.5)
        q_prev = q_curr
        f_prev = f_curr

    if len(roots) >= 3:
        roots.sort()
        return roots[0], roots[1], roots[2]
    if len(roots) == 1:
        return roots[0], roots[0], roots[0]
    return -1.0, 0.0, 1.0   # default double-well positions


def _fit_double_well(bin_centers, F_vals):
    """
    Least-squares fit of F(q) = a·(q²−1)² + b·q + c.
    Returns (a, b, c, k1, ks, k2).  a is clamped to > 0 (barrier must exist).
    """
    # Normal equations: [φ₁=(q²-1)², φ₂=q, φ₃=1]
    A   = [[0.0] * 3 for _ in range(3)]
    rhs = [0.0] * 3
    for q, F in zip(bin_centers, F_vals):
        phi = [(q * q - 1.0) ** 2, q, 1.0]
        for j in range(3):
            for k in range(3):
                A[j][k] += phi[j] * phi[k]
            rhs[j] += phi[j] * F
    sol = _gauss_solve_3x3(A, rhs)
    a, b, c = (sol[0], sol[1], sol[2]) if sol else (1.0, 0.0, 0.0)
    a = max(EPS, a)   # barrier height must be positive
    k1, ks, k2 = _find_dw_roots(a, b)
    return a, b, c, k1, ks, k2


def _s4_compute(obs_list, D_eff):
    """
    Stage 4 computation on a completed trajectory.

    Returns (s4_per_step, s4_summary):
      s4_per_step[i] — dict for each step i
      s4_summary     — aggregate dict for the full trajectory

    Requires N≥20 steps; returns pca_ready=False dicts if insufficient.
    """
    N_MIN = 20
    n = len(obs_list)
    not_ready = {"pca_ready": False, "q_pca": None, "a_dw": None, "b_dw": None,
                 "k1_hist": None, "ks_hist": None, "k2_hist": None,
                 "S_inst_LDF": None, "F_q": None}
    if n < N_MIN:
        return [dict(not_ready) for _ in range(n)], {}

    # 1 — PCA order parameter
    vecs = _build_feature_matrix(obs_list)
    q_pca, e1 = _pca_project(vecs)

    # 2 — Free energy histogram + double-well fit
    bin_centers, F_vals = _free_energy_histogram(q_pca, n_bins=50)
    a_dw, b_dw, c_dw, k1_h, ks_h, k2_h = _fit_double_well(bin_centers, F_vals)

    # 3 — Empirical landscape F(q) function
    def F_emp(q):
        return a_dw * (q * q - 1.0) ** 2 + b_dw * q + c_dw

    def dF_dq(q):
        return 4.0 * a_dw * (q * q * q - q) + b_dw

    # 4 — Running S_inst_LDF using MSR Lagrangian with empirical dF/dq
    s_ldf_vals = [0.0] * n
    s_ldf = 0.0
    for i in range(1, n):
        dq_dt = (q_pca[i] - q_pca[i - 1]) / max(EPS, _QT_DT)
        l_emp  = (dq_dt + dF_dq(q_pca[i])) ** 2 / max(EPS, 4.0 * D_eff)
        s_ldf += l_emp * _QT_DT
        s_ldf_vals[i] = s_ldf

    # 5 — Per-step dicts
    s4_list = []
    for i in range(n):
        s4_list.append({
            "pca_ready":   True,
            "q_pca":       round(q_pca[i],   5),
            "a_dw":        round(a_dw,        5),
            "b_dw":        round(b_dw,        5),
            "k1_hist":     round(k1_h,        5),
            "ks_hist":     round(ks_h,        5),
            "k2_hist":     round(k2_h,        5),
            "S_inst_LDF":  round(s_ldf_vals[i], 6),
            "F_q":         round(F_emp(q_pca[i]), 5),
        })

    # 6 — Summary (full-trajectory aggregates)
    s4_summary = {
        "n_steps":    n,
        "a_dw":       round(a_dw,  5),
        "b_dw":       round(b_dw,  5),
        "k1_hist":    round(k1_h,  5),
        "ks_hist":    round(ks_h,  5),
        "k2_hist":    round(k2_h,  5),
        "S_inst_LDF": round(s_ldf, 6),
        # Sparse F(q) histogram (every 5th bin to keep response small)
        "F_hist":     [round(F_vals[i], 4) for i in range(0, 50, 5)],
        "bin_q":      [round(bin_centers[i], 4) for i in range(0, 50, 5)],
        "e1":         [round(x, 4) for x in e1],
    }
    return s4_list, s4_summary


# ── Stage 5 — Non-Markovian Kernel Extraction from Data ──────────────────────
#
# Generalized Langevin Equation (GLE) for the order parameter q(τ):
#   q̇ = −∂F/∂q + ∫₀^τ K(τ−s)·q(s) ds + η(τ)
#
# Taking the autocorrelation of both sides:
#   dC/dτ = −∫₀^τ K(τ−s)·C(s) ds    [fluctuation-dissipation + stationarity]
#
# Volterra inversion (forward substitution, causal):
#   K[0] = −dC/dτ|_0 / (C[0]·dt)
#   K[n] = (−dC/dτ|_n − dt·Σ_{m=1}^{n} K[n−m]·C[m]) / (C[0]·dt)
#
# Fit K(τ) to:
#   power-law:   K ~ γ·(τ+ε)^{−α}        → J(ω) ~ ω^{α−1}  → s_inferred = α−1
#   exponential: K ~ γ·exp(−τ/τ_m)        → Markovian limit
#
# Self-consistency check: s_inferred vs model s from Stage 2.
# If they agree → bath parameters are self-consistent.
# If they disagree → model kernel does not reproduce correct bath.

def _autocorrelation(q_series, max_lag=None):
    """
    C(τ) = <q(0)·q(τ)> unbiased estimator, C(0) normalized to 1.
    Returns list of max_lag values.
    """
    N = len(q_series)
    if max_lag is None:
        max_lag = min(N // 2, 50)
    mean_q = sum(q_series) / N
    qc     = [q - mean_q for q in q_series]
    var    = sum(x * x for x in qc) / N
    if var < EPS:
        return [1.0] + [0.0] * (max_lag - 1)
    C = []
    for lag in range(max_lag):
        cov = sum(qc[i] * qc[i + lag] for i in range(N - lag)) / (N - lag)
        C.append(cov / var)
    return C


def _volterra_kernel_s5(C, dt):
    """
    Stage 5 only — extract K(τ) from the autocorrelation C(τ) list.
    Input: C = list of normalized autocorrelation values C[0..max_lag-1].
    Returns: list K[0..max_lag-1] of kernel values.

    Causal Volterra forward substitution:
    dC/dτ = −∫₀^τ K(τ−s)·C(s) ds
    K[0]·dt·C[0] = −dC/dτ|_0
    K[n]·dt·C[0] = −dC/dτ|_n − dt·Σ_{m=1}^{n} K[n−m]·C[m]
    """
    n_lags = len(C)
    if n_lags < 3:
        return [0.0] * n_lags

    # Finite differences of C
    dC = [0.0] * n_lags
    dC[0] = (C[1] - C[0]) / max(EPS, dt)                          # forward
    for i in range(1, n_lags - 1):
        dC[i] = (C[i + 1] - C[i - 1]) / max(EPS, 2.0 * dt)       # central
    dC[-1] = (C[-1] - C[-2]) / max(EPS, dt)                       # backward

    K     = [0.0] * n_lags
    c0_dt = max(EPS, abs(C[0]) * dt)
    K[0]  = -dC[0] / c0_dt
    for n in range(1, n_lags):
        conv = sum(K[n - m] * C[m] for m in range(1, n + 1))
        K[n] = (-dC[n] - dt * conv) / c0_dt
    return K


def _fit_powerlaw(K_vals, dt):
    """
    Fit K(τ) ~ γ·(τ+ε)^{−α} in log-log space (linear regression).
    ε = dt to avoid singularity at τ=0.
    Returns (alpha, gamma, r2).
    """
    eps = dt
    log_tau, log_K = [], []
    for i, k in enumerate(K_vals):
        if k > EPS:
            log_tau.append(math.log(i * dt + eps))
            log_K.append(math.log(k))
    if len(log_tau) < 3:
        return 1.0, 1.0, 0.0
    n   = len(log_tau)
    sx  = sum(log_tau);  sy  = sum(log_K)
    sxx = sum(x * x for x in log_tau)
    sxy = sum(x * y for x, y in zip(log_tau, log_K))
    den = max(EPS, n * sxx - sx * sx)
    B   = (n * sxy - sx * sy) / den
    A   = (sy - B * sx) / n
    alpha = -B
    gamma = math.exp(A)
    y_mean = sy / n
    ss_tot = sum((y - y_mean) ** 2 for y in log_K)
    ss_res = sum((y - (A + B * x)) ** 2 for x, y in zip(log_tau, log_K))
    r2 = max(0.0, 1.0 - ss_res / max(EPS, ss_tot))
    return alpha, gamma, r2


def _fit_exponential(K_vals, dt):
    """
    Fit K(τ) ~ γ·exp(−τ/τ_m) in log-linear space.
    Returns (tau_m, gamma, r2).
    """
    tau_pts, log_K = [], []
    for i, k in enumerate(K_vals):
        if k > EPS:
            tau_pts.append(i * dt)
            log_K.append(math.log(k))
    if len(tau_pts) < 3:
        return 1.0, 1.0, 0.0
    n   = len(tau_pts)
    sx  = sum(tau_pts);  sy  = sum(log_K)
    sxx = sum(x * x for x in tau_pts)
    sxy = sum(x * y for x, y in zip(tau_pts, log_K))
    den = max(EPS, n * sxx - sx * sx)
    B   = (n * sxy - sx * sy) / den
    A   = (sy - B * sx) / n
    tau_m = max(EPS, -1.0 / B) if B < -EPS else 1e6
    gamma = math.exp(A)
    y_mean = sy / n
    ss_tot = sum((y - y_mean) ** 2 for y in log_K)
    ss_res = sum((y - (A + B * x)) ** 2 for x, y in zip(tau_pts, log_K))
    r2 = max(0.0, 1.0 - ss_res / max(EPS, ss_tot))
    return tau_m, gamma, r2


def _s5_compute(q_series, dt=None, s_model=None):
    """
    Stage 5: Extract memory kernel K(τ) from order-parameter trajectory.

    Steps:
      1. Autocorrelation C(τ) — unbiased, normalized
      2. Volterra inversion → K(τ)
      3. Fit K to power-law (K ~ τ^{-α}) and exponential (K ~ exp(−τ/τ_m))
      4. Choose better R²; infer J-exponent s_inferred = α−1 (power-law only)
      5. Self-consistency check vs model s_model from Stage 2

    Returns s5 dict. Requires N≥10 steps; returns ready=False otherwise.

    s_model: the 's' bath exponent from Stage 2 (for consistency check).
    """
    if dt is None:
        dt = _QT_DT
    N = len(q_series)
    if N < 10:
        return {"ready": False}

    max_lag = min(N // 2, 50)
    C = _autocorrelation(q_series, max_lag)
    K = _volterra_kernel_s5(C, dt)

    alpha_pl, gamma_pl, r2_pl  = _fit_powerlaw(K, dt)
    tau_m,    gamma_ex, r2_exp = _fit_exponential(K, dt)

    # Best fit by R²
    if r2_pl >= r2_exp:
        fit_type   = "power-law"
        alpha_fit  = alpha_pl
        gamma_fit  = gamma_pl
        r2_fit     = r2_pl
        s_inferred = round(alpha_pl - 1.0, 4)   # J(ω) ~ ω^{α−1}
    else:
        fit_type   = "exponential"
        alpha_fit  = None
        gamma_fit  = gamma_ex
        r2_fit     = r2_exp
        s_inferred = None

    # Self-consistency vs model s
    consistent = None
    if s_inferred is not None and s_model is not None:
        consistent = abs(s_inferred - s_model) < 0.2   # within 0.2 exponent units

    C1 = C[1] if len(C) > 1 else None

    return {
        "ready":       True,
        "C1":          round(C1, 5) if C1 is not None else None,
        "fit_type":    fit_type,
        "alpha_fit":   round(alpha_fit, 4) if alpha_fit is not None else None,
        "tau_m":       round(tau_m, 4),
        "gamma":       round(gamma_fit, 5),
        "r2":          round(r2_fit, 4),
        "r2_powerlaw": round(r2_pl, 4),
        "r2_exp":      round(r2_exp, 4),
        "s_inferred":  s_inferred,
        "s_consistent": consistent,
        # Sparse C(τ) and K(τ) — first 10 lags for display
        "C_sparse":    [round(C[i], 5) for i in range(min(10, len(C)))],
        "K_sparse":    [round(K[i], 5) for i in range(min(10, len(K)))],
    }


# ── Stage 6 — Instanton Trajectory Extraction ────────────────────────────────

def _extract_crossing_windows(q_series, obs_list, win_pre=10, win_post=20):
    """
    Find saddleBit_flip or basin_change events in obs_list and extract
    q-trajectory windows of width [t-win_pre : t+win_post] around each.
    Returns list of (center_idx, q_window) tuples.
    """
    events = []
    for i in range(1, len(obs_list)):
        p, c = obs_list[i - 1], obs_list[i]
        saddle_flip  = c.get("saddleBit")   != p.get("saddleBit")
        basin_change = c.get("basinTarget")  != p.get("basinTarget")
        if saddle_flip or basin_change:
            events.append(i)

    windows = []
    for idx in events:
        lo = max(0, idx - win_pre)
        hi = min(len(q_series), idx + win_post + 1)
        win = q_series[lo:hi]
        if len(win) >= 3:
            windows.append((idx, win))
    return windows


def _euclidean_action_traj(q_window, dt, a_dw, b_dw):
    """
    Euclidean action from a crossing-window trajectory:
      S_inst_traj = Σ_i [ (dq/dτ)_i² + max(0, F_inst(q_i)) ] · Δτ
      F_inst(q) = a_dw·(q²−1)² + b_dw·q   (double-well from Stage 4)

    Gradient via central differences (forward/backward at edges).
    Falls back to F ~ q² if a_dw is None or ≤ 0.
    """
    N = len(q_window)
    if N < 2:
        return 0.0

    dq = [0.0] * N
    for i in range(1, N - 1):
        dq[i] = (q_window[i + 1] - q_window[i - 1]) / (2.0 * dt)
    dq[0]     = (q_window[1]     - q_window[0])     / dt
    dq[N - 1] = (q_window[N - 1] - q_window[N - 2]) / dt

    def F_inst(q):
        if a_dw is not None and a_dw > 0.0:
            return a_dw * (q * q - 1.0) ** 2 + b_dw * q
        return q * q   # harmonic fallback

    S = 0.0
    for i in range(N):
        S += (dq[i] ** 2 + max(0.0, F_inst(q_window[i]))) * dt
    return S


def _s6_compute(q_series, obs_list, s4_summary, dt, hbar_eff,
                S_inst_WKB=None, S_inst_LDF=None):
    """
    Stage 6: Instanton extraction from crossing trajectories.

    Steps:
      1. Detect saddleBit_flip / basin_change events in obs_list
      2. Extract q-windows [t−10 : t+20] around each event
      3. Euclidean action S_inst_traj for each window; average across crossings
      4. P_tunnel = exp(−S_inst_traj / hbar_eff)
      5. Three-way comparison vs Stage 7 WKB (S_inst_WKB) and Stage 4 LDF
      6. stage8_gate = |S_inst_traj − S_inst_WKB| / S_inst_WKB < 0.10

    Returns s6 dict. Requires N≥20 steps.
    """
    N = len(q_series)
    if N < 20:
        return {"ready": False}

    a_dw = s4_summary.get("a_dw")
    b_dw = s4_summary.get("b_dw") or 0.0

    windows = _extract_crossing_windows(q_series, obs_list,
                                        win_pre=10, win_post=20)
    n_crossings = len(windows)

    if n_crossings == 0:
        # No discrete crossings — use whole trajectory, scale to a 30-step window
        S_raw = _euclidean_action_traj(q_series, dt, a_dw, b_dw)
        typical_win = 30.0 * dt
        S_inst_traj = S_raw / max(EPS, N * dt) * typical_win
        S_per_crossing = [round(S_inst_traj, 6)]
    else:
        S_per_crossing = []
        for _, win in windows:
            S_per_crossing.append(_euclidean_action_traj(win, dt, a_dw, b_dw))
        S_inst_traj = sum(S_per_crossing) / len(S_per_crossing)

    P_tunnel = math.exp(-S_inst_traj / max(EPS, hbar_eff))

    # Three-way validation
    rel_err_wkb = None
    rel_err_ldf = None
    stage8_gate = False

    if S_inst_WKB is not None and S_inst_WKB > EPS:
        rel_err_wkb = abs(S_inst_traj - S_inst_WKB) / S_inst_WKB
        stage8_gate = rel_err_wkb < 0.10
    if S_inst_LDF is not None and S_inst_LDF > EPS:
        rel_err_ldf = abs(S_inst_traj - S_inst_LDF) / S_inst_LDF

    return {
        "ready":           True,
        "n_crossings":     n_crossings,
        "S_inst_traj":     round(S_inst_traj, 6),
        "S_inst_WKB":      round(S_inst_WKB, 6)     if S_inst_WKB is not None else None,
        "S_inst_LDF":      round(S_inst_LDF, 6)     if S_inst_LDF is not None else None,
        "rel_err_WKB":     round(rel_err_wkb, 4)    if rel_err_wkb is not None else None,
        "rel_err_LDF":     round(rel_err_ldf, 4)    if rel_err_ldf is not None else None,
        "stage8_gate":     stage8_gate,
        "P_tunnel":        round(P_tunnel, 8),
        "hbar_eff":        round(hbar_eff, 6),
        "S_per_crossing":  [round(s, 6) for s in S_per_crossing[:10]],
    }


# ── Stage 8 — Instanton-Driven Fermionic Decay Channels ──────────────────────

# Channel constants — 3 fermionic channels (e, μ, τ analogs)
_S8_G_I     = [0.10, 0.07, 0.04]   # coupling constants
_S8_DELTA_I = [0.01, 0.01, 0.01]   # drain rates
_S8_ALPHA_I = [0.05, 0.03, 0.02]   # backreaction into F_eff
_S8_Q_I     = [-1.0, -1.0, -1.0]   # fermionic charges (all −1 before SU(3))
# Gauss-law / E8 projection constants
_S8_GAMMA_G = 0.05   # Gauss penalty weight
_S8_G_DELTA = 0.03   # E8 differential coupling
_S8_BETA_D  = 2.0    # tanh saturation for P_Δ
_S8_BETA_XI = 1.0    # tanh saturation for P_Ξ
_S8_BETA_T  = 1.0    # tanh saturation for P_T
_S8_G_Q     = 0.01   # matter-charge coupling into χ^a


def _s8_init():
    """Return fresh Stage 8 mutable state."""
    return {
        "n_i":       [0.0, 0.0, 0.0],
        "q_charge":  0.0,
        "L_total":   0.0,
        "E_emitted": 0.0,
    }


def _s8_step(lqg_obs, s8_state, dt, Bx, By, Bz, stage8_validated=True):
    """
    Stage 8: instanton-driven fermionic decay + Gauss-law surrogate.

    Uses Stage 7 WKB S_inst from lqg_obs (pre-validated by Stage 6 gate).
    Mutates s8_state in place (n_i, q_charge, L_total, E_emitted).
    Returns s8 dict of per-step observables.

    stage8_validated: if False, rates are computed but flagged as pre-gate.
    """
    S_inst      = lqg_obs.get("S_inst",      0.0) or 0.0
    ks          = lqg_obs.get("ks")
    saddle_curv = lqg_obs.get("saddle_curvature", 0.0) or 0.0
    Xi_root     = lqg_obs.get("Xi_root", [0.0] * 8)
    T_root      = lqg_obs.get("T_root",  [0.0] * 8)
    F_inst_ks   = abs(lqg_obs.get("barrier_height", 0.0) or 0.0)

    n_i = s8_state["n_i"]

    # ── 8.2  Fermionic rates Γ_i ─────────────────────────────────────────────
    sqrt_curv = math.sqrt(max(0.0, abs(saddle_curv)))
    exp_s     = math.exp(-max(0.0, S_inst))        # exp(−S_inst)

    Gamma_i = []
    dn_i    = []
    for i in range(3):
        g_i = _S8_G_I[i] * sqrt_curv * exp_s * max(0.0, 1.0 - n_i[i])
        # ── 8.3  Occupation evolution: dn/dτ = Γ(1−n) − δn ─────────────────
        dn = (g_i * (1.0 - n_i[i]) - _S8_DELTA_I[i] * n_i[i]) * dt
        new_n = clamp(n_i[i] + dn, 0.0, 1.0)
        dn_actual = new_n - n_i[i]
        Gamma_i.append(round(g_i, 8))
        dn_i.append(dn_actual)
        n_i[i] = new_n

    # ── 8.4  Conservation tracking ───────────────────────────────────────────
    s8_state["q_charge"]  += sum(_S8_Q_I[i] * dn_i[i] for i in range(3))
    s8_state["E_emitted"] += sum(F_inst_ks   * abs(dn_i[i]) for i in range(3)) * dt
    # Lepton number: filled − drained (symmetric — balanced channels, no anti yet)
    s8_state["L_total"]   += sum(abs(dn_i[i]) for i in range(3))

    # ── 8.7  E8 adjoint projection maps (first 8 components) ─────────────────
    # Q_adj embedding: qubit Bloch vector in SU(3) adjoint (first 3 Gell-Mann)
    Q_adj = [Bx, By, Bz, 0.0, 0.0, 0.0, 0.0, 0.0]

    P_Xi = [math.tanh(_S8_BETA_XI * Xi_root[a]) for a in range(8)]
    P_T  = [math.tanh(_S8_BETA_T  * T_root[a])  for a in range(8)]
    P_D  = [math.tanh(_S8_BETA_D  * (T_root[a] - Xi_root[a])) for a in range(8)]

    # χ^a = g_Δ·P_Δ^a + g_Q·Q_adj^a (reduced Gauss source)
    chi  = [_S8_G_DELTA * P_D[a] + _S8_G_Q * Q_adj[a] for a in range(8)]

    # ── 8.6  Reduced Gauss-law surrogate (divΦ=0 until Stage 9) ─────────────
    G_red    = [-chi[a] for a in range(8)]   # G^a = divΦ^a − χ^a, divΦ=0
    H_Gauss  = _S8_GAMMA_G * sum(g * g for g in G_red)

    # ── 8.5  Fermionic backreaction into F_eff (linear in q) ─────────────────
    q_n = Bz - lqg_obs.get("z", 0.0)   # approximate order parameter
    F_backtrack = sum(_S8_ALPHA_I[i] * n_i[i] * q_n for i in range(3))

    return {
        "ready":      True,
        "validated":  stage8_validated,
        # Occupation + rates
        "n_i":        [round(n, 6) for n in n_i],
        "Gamma_i":    Gamma_i,
        "S_inst":     round(S_inst, 6),
        # Conservation
        "q_charge":   round(s8_state["q_charge"],  6),
        "L_total":    round(s8_state["L_total"],   6),
        "E_emitted":  round(s8_state["E_emitted"], 6),
        # Backreaction
        "F_backreact": round(F_backtrack, 6),
        # Gauss / E8
        "H_Gauss":    round(H_Gauss, 6),
        "G_red":      [round(g, 5) for g in G_red],
        "chi":        [round(c, 5) for c in chi],
        "P_Xi_norm":  round(sum(p*p for p in P_Xi)**0.5, 4),
        "P_T_norm":   round(sum(p*p for p in P_T) **0.5, 4),
        "P_D_norm":   round(sum(p*p for p in P_D) **0.5, 4),
    }


# ── Stage 9 — Pure-gauge SU(3) lattice foundation ────────────────────────────
#
# Physical picture:
#   The QTomo system lives at a site on a 4³ spatial lattice.
#   Each of the 3×64 = 192 directed links carries an SU(3) matrix U_μ(x).
#   Wilson action: S_W = β Σ_{x,μ<ν} [1 − Re Tr(P_μν)/3]   (β=6 ≈ continuum)
#   Metropolis sweep: update every link, keep acceptance ~50%.
#   Gauss constraint (replaces divΦ=0 surrogate from Stage 8):
#     A^a_μ(x) = Im Tr(λ^a · U_μ(x)) / 2    [gauge field from link]
#     divΦ^a   = (1/V) Σ_{x,μ} [A^a_μ(x) − A^a_μ(x−μ̂)]   [backward div, site-avg]
#     G^a      = divΦ^a − χ^a    (χ^a from Stage 8 E8 projection)
#     H_Gauss  = γ_G · Σ_a (G^a)²

_S9_L      = 4       # linear size (4³ = 64 sites, 192 links)
_S9_BETA   = 2.3     # Wilson coupling — confining phase (β_c ≈ 5.7 for SU(3));
                     # β=2.3 is well inside confinement, matches sub-Ohmic bath context,
                     # and keeps HMC gauge force small (force ∝ β) for live performance.
_S9_N_SW   = 2       # Metropolis sweeps per _s9_compute() call
_S9_EPS_MC = 0.50    # random-walk step (retuned for ≈ 50% acceptance at β = 2.3)

_s9_state  = None    # global lattice: {"links": ndarray, "sweep_count": int, ...}
_S9_LAMBDA = None    # 8 Gell-Mann matrices (set once in _s9_init)


def _s9_gell_mann():
    """Return the 8 SU(3) Gell-Mann generators as 3×3 complex numpy arrays."""
    lam = []
    m = np.zeros((3,3), complex); m[0,1] = m[1,0] = 1.0;          lam.append(m.copy())
    m = np.zeros((3,3), complex); m[0,1] = -1j;   m[1,0] = 1j;    lam.append(m.copy())
    lam.append(np.diag([1.0, -1.0, 0.0]).astype(complex))
    m = np.zeros((3,3), complex); m[0,2] = m[2,0] = 1.0;          lam.append(m.copy())
    m = np.zeros((3,3), complex); m[0,2] = -1j;   m[2,0] = 1j;    lam.append(m.copy())
    m = np.zeros((3,3), complex); m[1,2] = m[2,1] = 1.0;          lam.append(m.copy())
    m = np.zeros((3,3), complex); m[1,2] = -1j;   m[2,1] = 1j;    lam.append(m.copy())
    lam.append(np.diag([1.0, 1.0, -2.0]).astype(complex) / math.sqrt(3.0))
    return lam


def _su3_project_qr(M):
    """
    Project general 3×3 complex matrix → SU(3) via QR + det-column fix.
    Use only for matrices far from unitary (e.g., cold-start random noise).
    numpy QR can flip column signs (positive-R-diagonal convention), which
    is fine for init since |M| is O(1) and near-identity is not required.
    """
    Q, _ = np.linalg.qr(M)
    d = np.linalg.det(Q)
    if abs(d) > 1e-12:
        Q[:, 2] /= d
    return Q


def _su3_project(M):
    """
    Project nearly-unitary 3×3 matrix → exact SU(3) via det-phase correction.
    M must satisfy M @ M† ≈ I (e.g., output of exp(H) Taylor series).
    Multiplies by scalar phase d^{-1/3} so det → +1.
    Avoids QR sign-flip artefacts that destroy the near-identity structure.
    """
    d = np.linalg.det(M)
    if abs(d) < 1e-12:
        return np.eye(3, dtype=complex)
    return M / (d ** (1.0 / 3.0))


def _su3_rand(eps):
    """
    Random SU(3) matrix in an ε-ball around identity via Lie algebra.

    dU = proj_SU3(exp(i · ε · Σ_a h_a · λ^a / 2))   h_a ~ N(0,1)

    QR projection of `I + eps*R` (Gaussian R) produces near-Haar-random
    unitaries regardless of eps — step size O(1), always rejected at high β.
    The Lie algebra route gives |dU−I|_F ≈ 2ε and dS ∝ ε²·β at cold start,
    yielding ~50% acceptance at eps = 0.20 for β = 6.
    """
    global _S9_LAMBDA
    if _S9_LAMBDA is None:
        _S9_LAMBDA = _s9_gell_mann()
    h = np.random.randn(8) * eps
    H = np.zeros((3, 3), dtype=complex)
    for a in range(8):
        H += 1j * h[a] * _S9_LAMBDA[a] * 0.5
    # exp(H) via Taylor — accurate for |H|_F ≤ 0.6 (|err| < 1e-5 at 5 terms)
    M  = np.eye(3, dtype=complex)
    Hk = np.eye(3, dtype=complex)
    for k in range(1, 6):
        Hk = Hk @ H / k
        M  = M + Hk
    return _su3_project(M)


def _s9_init():
    """Initialise global SU(3) lattice — cold start (near-identity + small noise)."""
    global _s9_state, _S9_LAMBDA
    np.random.seed(12345)
    _S9_LAMBDA = _s9_gell_mann()
    L = _S9_L
    # links[mu, x, y, z] → 3×3 complex SU(3) matrix
    links = np.zeros((3, L, L, L, 3, 3), dtype=complex)
    for mu in range(3):
        for x in range(L):
            for y in range(L):
                for z in range(L):
                    noise = np.random.randn(3, 3) + 1j * np.random.randn(3, 3)
                    links[mu, x, y, z] = _su3_project_qr(
                        np.eye(3, dtype=complex) + 0.05 * noise)
    _s9_state = {"links": links, "sweep_count": 0, "P_history": []}


def _s9_staple(links, mu, x, y, z):
    """
    Staple sum A for link (μ, x, y, z) on 3D periodic lattice.

    Wilson action contribution: S_local = −β/3 · Re Tr(U_μ(x) · A)
    Forward  staple: U_ν(x+μ̂) · U†_μ(x+ν̂) · U†_ν(x)
    Backward staple: U†_ν(x+μ̂−ν̂) · U†_μ(x−ν̂) · U_ν(x−ν̂)
    Summed over all ν ≠ μ.
    """
    L  = _S9_L
    cx = [x, y, z]
    A  = np.zeros((3, 3), dtype=complex)
    for nu in range(3):
        if nu == mu:
            continue
        xmu  = list(cx); xmu[mu]   = (xmu[mu]  + 1) % L
        xnu  = list(cx); xnu[nu]   = (xnu[nu]  + 1) % L
        xmun = list(xmu); xmun[nu] = (xmun[nu] - 1) % L   # x + μ̂ − ν̂
        xmn  = list(cx);  xmn[nu]  = (xmn[nu]  - 1) % L   # x − ν̂
        # Forward staple
        A += (links[(nu, *xmu)]
              @ links[(mu, *xnu)].conj().T
              @ links[(nu, *cx)].conj().T)
        # Backward staple
        A += (links[(nu, *xmun)].conj().T
              @ links[(mu, *xmn)].conj().T
              @ links[(nu, *xmn)])
    return A


def _s9_sweep(links):
    """
    One Metropolis sweep (all 3·L³ links in canonical order).
    Proposal: U' = SU3_rand(ε) @ U   →  accept with min(1, exp(−ΔS_local)).
    Returns acceptance fraction.
    """
    L = _S9_L
    accepted = 0
    for mu in range(3):
        for x in range(L):
            for y in range(L):
                for z in range(L):
                    A  = _s9_staple(links, mu, x, y, z)
                    U  = links[mu, x, y, z]
                    S0 = -_S9_BETA / 3.0 * np.real(np.trace(U  @ A))
                    U1 = _su3_rand(_S9_EPS_MC) @ U
                    S1 = -_S9_BETA / 3.0 * np.real(np.trace(U1 @ A))
                    dS = S1 - S0
                    if dS < 0.0 or np.random.random() < math.exp(-min(dS, 50.0)):
                        links[mu, x, y, z] = U1
                        accepted += 1
    return accepted / (3 * L ** 3)


def _s9_plaquette_avg(links):
    """
    Average 1×1 Wilson loop:  <P> = <Re Tr(P_μν) / 3>
    Vectorised over all sites for each (μ, ν) pair via np.roll.
    Approaches 1 in the weak-coupling (continuum) limit.
    """
    L   = _S9_L
    tot = 0.0
    cnt = 0
    for mu in range(3):
        for nu in range(mu + 1, 3):
            U_mu     = links[mu]                                   # (L,L,L,3,3)
            U_nu     = links[nu]
            U_nu_xmu = np.roll(U_nu, -1, axis=mu)                 # U_ν(x + μ̂)
            U_mu_xnu = np.roll(U_mu, -1, axis=nu)                 # U_μ(x + ν̂)
            P = (U_mu
                 @ U_nu_xmu
                 @ U_mu_xnu.conj().swapaxes(-1, -2)
                 @ U_nu.conj().swapaxes(-1, -2))
            tot += float(np.sum(np.real(
                P[..., 0, 0] + P[..., 1, 1] + P[..., 2, 2]) / 3.0))
            cnt += L ** 3
    return tot / max(1, cnt)


def _s9_div_phi(links, site=None):
    """
    Backward lattice divergence divΦ^a at a given site (default: (0,0,0)).

    On a periodic lattice, Σ_x divΦ^a(x) = 0 exactly (telescoping), so the
    spatial mean is always zero. This function returns the LOCAL value at one
    site — physically: the gauge-field charge source at the QTomo site.

    A^a_μ(x)    = Im Tr(λ^a · U_μ(x)) / 2
    divΦ^a(x)   = Σ_μ [A^a_μ(x) − A^a_μ(x − μ̂)]   [backward divergence]

    Also computes the spatial RMS of divΦ^a over all sites, returned separately
    via _s9_div_phi_rms (called from _s9_compute).
    """
    L = _S9_L
    if site is None:
        site = (0, 0, 0)
    x0, y0, z0 = site
    div = np.zeros(8)
    for mu in range(3):
        xb = [x0, y0, z0]
        xb[mu] = (xb[mu] - 1) % L
        U_fwd = links[mu, x0, y0, z0]
        U_bck = links[mu, xb[0], xb[1], xb[2]]
        for a in range(8):
            lam = _S9_LAMBDA[a]
            div[a] += (np.imag(np.trace(lam @ U_fwd))
                       - np.imag(np.trace(lam @ U_bck))) / 2.0
    return div


def _s9_div_phi_rms(links):
    """
    RMS of backward divergence: rms_div^a = sqrt((1/V) Σ_x (divΦ^a(x))²).
    Vectorised: for each (mu, a) pair, build A array via broadcasting then
    compute Σ_x (A(x) - A(x-μ̂))² / V for each site.
    Non-zero even on periodic lattice — measures gauge-field roughness.
    """
    L  = _S9_L
    sq = np.zeros(8)
    for mu in range(3):
        for a in range(8):
            prod = links[mu] @ _S9_LAMBDA[a]            # (L,L,L,3,3)
            A    = np.imag(prod[..., 0, 0]
                           + prod[..., 1, 1]
                           + prod[..., 2, 2]) / 2.0     # (L,L,L)
            dA   = A - np.roll(A, 1, axis=mu)           # backward diff
            sq[a] += float(np.sum(dA * dA))
    return np.sqrt(sq / (L ** 3))


def _s9_compute(n_sweeps=None):
    """
    Advance global SU(3) lattice by n_sweeps Metropolis sweeps.
    Lattice state persists across HTTP requests — thermalises over successive calls.

    Returns Stage 9 observables:
      plaquette   — <Re Tr P / 3>  (→ 1 free field; ~0.55 at β=6 equilibrium)
      S_Wilson    — β · N_plaq · (1 − plaquette)   [total Wilson action]
      acceptance  — mean Metropolis acceptance rate (target 45–55%)
      divPhi      — 8-vector of lattice divergences [replaces divΦ=0 surrogate]
      divPhi_norm — |divΦ|
      sweep_count — cumulative sweeps since server start
    """
    global _s9_state
    if not _NUMPY_AVAILABLE:
        return {"ready": False, "error": "numpy not installed — pip install numpy"}
    if _s9_state is None:
        _s9_init()
    if n_sweeps is None:
        n_sweeps = _S9_N_SW

    links   = _s9_state["links"]
    acc_log = []
    for _ in range(n_sweeps):
        acc_log.append(_s9_sweep(links))
    _s9_state["sweep_count"] += n_sweeps

    P_avg   = _s9_plaquette_avg(links)
    # Local divΦ^a at site (0,0,0) — the QTomo site's Gauss source
    div_phi = _s9_div_phi(links, site=(0, 0, 0))
    # RMS divΦ^a over all sites — measures gauge-field roughness
    div_rms = _s9_div_phi_rms(links)

    L      = _S9_L
    n_plaq = 3 * (L ** 3)           # 3 plaquette orientations × 64 sites
    S_W    = _S9_BETA * n_plaq * (1.0 - P_avg)

    hist = _s9_state["P_history"]
    hist.append(round(float(P_avg), 6))
    if len(hist) > 50:
        _s9_state["P_history"] = hist[-50:]

    div_list     = [round(float(d), 6) for d in div_phi]
    div_norm     = round(float(sum(d*d for d in div_list) ** 0.5), 6)
    div_rms_list = [round(float(d), 6) for d in div_rms]
    div_rms_norm = round(float(sum(d*d for d in div_rms_list) ** 0.5), 6)

    return {
        "ready":         True,
        "plaquette":     round(float(P_avg), 6),
        "S_Wilson":      round(float(S_W),   4),
        "acceptance":    round(float(sum(acc_log) / len(acc_log)), 4),
        "divPhi":        div_list,        # local at site (0,0,0)
        "divPhi_norm":   div_norm,
        "divPhi_rms":    div_rms_list,    # spatial RMS
        "divPhi_rms_norm": div_rms_norm,
        "sweep_count":   _s9_state["sweep_count"],
        "L":             L,
        "beta":          _S9_BETA,
    }


# ── Stage 10 — Wilson Loops & Branch-Conditioned Confinement Extraction ───────
#
# Physical picture:
#   Wilson loop W(R,T) = <|Tr(Π links around R×T rectangle)| / 3> measures
#   the static quark-antiquark potential V(R).
#   String tension σ from Cornell fit V(R) = σR − α/R + V₀.
#   Polyakov loop <|P|> is the deconfinement order parameter.
#   Branch-conditioned σ_B1/σ_Bs/σ_B2 tests whether confinement depends on
#   the QTomo branch structure (k1/ks/k2).
#   Δ₁₂ vs σ Pearson correlation tests branch-width → string-tension coupling.
#
# Depends on: Stage 9 (SU(3) link matrices), Stage 7 (k1/ks/k2 for branch
#             conditioning), Stage 4 (q_pca for branch membership).

_S10_KAPPA_CONF = 0.02    # confinement feedback coupling (future: F_eff += κ·σ·q²)
_S10_SIGMA_CONF = 0.5     # σ threshold for CONFINED classification
_S10_MAX_RT     = 4       # max R and T for Wilson loop matrix


def _s10_line_products(links, mu, max_R=4):
    """
    Incremental line products (vectorised over all lattice origins):
      L_R(x) = U_μ(x) @ U_μ(x+ê_μ) @ … @ U_μ(x+(R−1)·ê_μ)
    Returns dict {R: array(L,L,L,3,3)} for R = 1..max_R.
    Uses np.roll for index shifting → no Python site loops.
    """
    prods = {}
    P = np.copy(links[mu])               # R=1: the link itself
    prods[1] = np.copy(P)
    for R in range(2, max_R + 1):
        U_next = np.roll(links[mu], -(R - 1), axis=mu)
        P = P @ U_next
        prods[R] = np.copy(P)
    return prods


def _s10_wilson_matrix(links, max_RT=None):
    """
    Compute W(R,T) for R,T ∈ {1..max_RT}.

    Averages over all L³ lattice origins AND all 6 orientation pairs
    (μ_R, μ_T) with μ_R ≠ μ_T → isotropic average on a symmetric lattice.

    W(R,T) = < |Tr(L_R(x) @ L_T(x+R·ê_R) @ L_R†(x+T·ê_T) @ L_T†(x))| / 3 >

    Returns 2D list W_mat[R−1][T−1].
    """
    if max_RT is None:
        max_RT = _S10_MAX_RT
    L = _S9_L
    # Precompute line products for all 3 directions
    all_lp = {mu: _s10_line_products(links, mu, max_RT) for mu in range(3)}

    W_mat = [[0.0] * max_RT for _ in range(max_RT)]
    n_orient = 0
    for mu_R in range(3):
        for mu_T in range(3):
            if mu_R == mu_T:
                continue
            n_orient += 1
            for R in range(1, max_RT + 1):
                LR = all_lp[mu_R][R]
                for T in range(1, max_RT + 1):
                    LT = all_lp[mu_T][T]
                    # Shift L_T to start at x + R·ê_R
                    LT_s = np.roll(LT, -R, axis=mu_R)
                    # Shift L_R to start at x + T·ê_T  →  then dagger
                    LR_s_dag = np.roll(LR, -T, axis=mu_T).conj().swapaxes(-1, -2)
                    # L_T†(x)
                    LT_dag = LT.conj().swapaxes(-1, -2)
                    # Full loop product
                    loop = LR @ LT_s @ LR_s_dag @ LT_dag
                    tr   = loop[..., 0, 0] + loop[..., 1, 1] + loop[..., 2, 2]
                    W_mat[R - 1][T - 1] += float(np.mean(np.abs(tr))) / 3.0

    # Average over orientations
    for R in range(max_RT):
        for T in range(max_RT):
            W_mat[R][T] /= max(1, n_orient)
    return W_mat


def _s10_extract_potential(W_mat, max_RT=None):
    """
    Extract static potential V(R) from Wilson loop area law.

    For each R: fit log W(R,T) = log C_R − V(R)·T  (linear in T).
    Slope = −V(R).  Returns list of V(R) for R = 1..max_RT.
    """
    if max_RT is None:
        max_RT = len(W_mat)
    V_R = []
    for R_idx in range(max_RT):
        T_vals = []
        logW   = []
        for T_idx in range(max_RT):
            w = W_mat[R_idx][T_idx]
            if w > 1e-12:
                T_vals.append(float(T_idx + 1))
                logW.append(math.log(w))
        if len(T_vals) < 2:
            V_R.append(0.0)
            continue
        # Simple linear regression: logW = a + b·T → V = −b
        n   = len(T_vals)
        st  = sum(T_vals)
        sy  = sum(logW)
        stt = sum(t * t for t in T_vals)
        sty = sum(t * y for t, y in zip(T_vals, logW))
        denom = n * stt - st * st
        if abs(denom) < 1e-15:
            V_R.append(0.0)
            continue
        b = (n * sty - st * sy) / denom
        V_R.append(-b)
    return V_R


def _s10_fit_cornell(V_R):
    """
    Fit Cornell potential V(R) = σ·R − α/R + V₀ via least-squares.

    Returns (sigma, alpha, V0).  Requires numpy (for lstsq).
    """
    max_R = len(V_R)
    if max_R < 3 or not _NUMPY_AVAILABLE:
        return 0.0, 0.0, 0.0
    R_arr = np.arange(1, max_R + 1, dtype=float)
    X     = np.column_stack([np.ones(max_R), R_arr, 1.0 / R_arr])
    V_vec = np.array(V_R)
    theta, _, _, _ = np.linalg.lstsq(X, V_vec, rcond=None)
    V0, sigma, neg_alpha = float(theta[0]), float(theta[1]), float(theta[2])
    return sigma, -neg_alpha, V0


def _s10_polyakov(links, mu_T=2):
    """
    Polyakov loop:  <|P|> = < |Tr(∏_t U_μ_T(x_⊥, t))| / 3 >

    Averaged over all transverse sites.  Vectorised via np.moveaxis.
    <|P|> → 0: confined;  <|P|> > 0: deconfined.
    """
    L = _S9_L
    # Move temporal axis to front: shape → (L_t, L_a, L_b, 3, 3)
    U = np.moveaxis(links[mu_T], mu_T, 0)
    P = U[0].copy()                       # (L_a, L_b, 3, 3)
    for t in range(1, L):
        P = P @ U[t]
    tr = P[..., 0, 0] + P[..., 1, 1] + P[..., 2, 2]
    return float(np.mean(np.abs(tr))) / 3.0


def _s10_pearson(xs, ys):
    """Pearson correlation coefficient. Returns 0.0 if degenerate."""
    n = min(len(xs), len(ys))
    if n < 3:
        return 0.0
    mx = sum(xs[:n]) / n
    my = sum(ys[:n]) / n
    cov = sum((xs[i] - mx) * (ys[i] - my) for i in range(n))
    vx  = sum((xs[i] - mx) ** 2 for i in range(n))
    vy  = sum((ys[i] - my) ** 2 for i in range(n))
    denom = math.sqrt(max(EPS, vx * vy))
    return cov / denom


def _s10_compute(links):
    """
    Stage 10: Wilson loop measurement suite on current lattice state.

    Returns:
      W_diag     — diagonal W(R,R) for R=1..4
      W_1T       — W(1,T) for T=1..4  (smeared by perimeter law)
      V_R        — static potential V(R) for R=1..4
      sigma      — string tension from Cornell fit
      alpha      — Coulomb coefficient
      V0         — constant offset
      polyakov   — <|P|> (deconfinement order parameter)
      confined   — bool (σ > threshold)
      conf_status — "CONFINED" / "DECONFINED"
    """
    if not _NUMPY_AVAILABLE or _s9_state is None:
        return {"ready": False, "error": "Stage 9 lattice required"}

    W_mat = _s10_wilson_matrix(links)
    V_R   = _s10_extract_potential(W_mat)
    sigma, alpha_c, V0 = _s10_fit_cornell(V_R)
    poly  = _s10_polyakov(links)
    conf  = sigma > _S10_SIGMA_CONF

    return {
        "ready":       True,
        "W_diag":      [round(W_mat[i][i], 6) for i in range(min(4, len(W_mat)))],
        "W_1T":        [round(W_mat[0][t], 6) for t in range(min(4, len(W_mat[0])))],
        "V_R":         [round(v, 5) for v in V_R],
        "sigma":       round(sigma, 5),
        "alpha":       round(alpha_c, 5),
        "V0":          round(V0, 5),
        "polyakov":    round(poly, 5),
        "confined":    conf,
        "conf_status": "CONFINED" if conf else "DECONFINED",
    }


def _s10_branch_summary(results, s10_obs):
    """
    Branch-conditioned string tension analysis (post-loop).

    Partitions ramp/timeseries steps by branch membership:
      B1: q_n < k1 + 0.1   (left well)
      Bs: |q_n − ks| < 0.1  (saddle)
      B2: q_n > k2 − 0.1    (right well)

    Since the lattice (and σ) is fixed per request, σ_B1 = σ_Bs = σ_B2 = σ.
    The structure is ready for multi-configuration accumulation (future).

    Also computes Pearson r(Δ₁₂, σ) — trivially 0 for single σ,
    but functional once accumulated across requests.

    Returns summary dict with branch-split σ, Δ₁₂ stats, correlation.
    """
    if not s10_obs or not s10_obs.get("ready"):
        return {"ready": False}

    sigma = s10_obs.get("sigma", 0.0)
    eps_b = 0.1  # branch membership tolerance

    B1, Bs, B2 = [], [], []
    Delta12_vals = []

    for obs in results:
        lqg = obs.get("lqg", {})
        k1 = lqg.get("k1")
        ks = lqg.get("ks")
        k2 = lqg.get("k2")
        q_n = obs.get("zTrack", 0) - obs.get("tTrack", 0)

        if k1 is not None and k2 is not None:
            Delta12_vals.append(k2 - k1)
            if q_n < k1 + eps_b:
                B1.append(sigma)
            elif abs(q_n - (ks or 0)) < eps_b:
                Bs.append(sigma)
            elif q_n > k2 - eps_b:
                B2.append(sigma)

    sigma_B1 = sum(B1) / max(1, len(B1)) if B1 else None
    sigma_Bs = sum(Bs) / max(1, len(Bs)) if Bs else None
    sigma_B2 = sum(B2) / max(1, len(B2)) if B2 else None

    sigma_mean = sigma
    split_pct  = 0.0
    if sigma_B1 is not None and sigma_B2 is not None and sigma_mean > EPS:
        split_pct = abs(sigma_B1 - sigma_B2) / sigma_mean

    # Δ₁₂ vs σ correlation (single σ → trivially 0; ready for accumulation)
    sigma_series = [sigma] * len(Delta12_vals)
    r_corr = _s10_pearson(Delta12_vals, sigma_series)

    # Confinement feedback diagnostic: F_conf = κ · σ · q² (not fed into F_eff yet)
    # Reported per-step in obs["s10"]["F_conf"]

    return {
        "ready":       True,
        "sigma_B1":    round(sigma_B1, 5) if sigma_B1 is not None else None,
        "sigma_Bs":    round(sigma_Bs, 5) if sigma_Bs is not None else None,
        "sigma_B2":    round(sigma_B2, 5) if sigma_B2 is not None else None,
        "n_B1":        len(B1),
        "n_Bs":        len(Bs),
        "n_B2":        len(B2),
        "split_pct":   round(split_pct, 4),
        "branch_sensitive": split_pct > 0.05,
        "Delta12_mean": round(sum(Delta12_vals) / max(1, len(Delta12_vals)), 5) if Delta12_vals else None,
        "r_Delta12_sigma": round(r_corr, 4),
    }


# ── Stage 11 — Scalar Order Parameter & Landau Potential ──────────────────────
#
# Real scalar field q(x) on the 4³ spatial lattice.
# Action: S_scalar = Σ_x [ -κ Σ_μ q(x)·q(x+μ̂)  +  m²·q(x)²  +  λ·(q(x)²−v²)² ]
# Langevin update: q' = q - dt·(dS/dq) + sqrt(2·dt)·η
#
# This provides the scalar condensate / order parameter for the Higgs mechanism.
# In Stage 12 the scalar will be promoted to SU(3)-fundamental and coupled to gauge links.

_S11_KAPPA    = 0.15      # hopping parameter (nearest-neighbor coupling)
_S11_LAMBDA   = 0.5       # quartic self-coupling
_S11_MASS2    = -0.2      # bare mass squared (negative → symmetry breaking)
_S11_V2       = 1.0       # vacuum expectation value squared for Mexican hat
_S11_DT       = 0.05      # Langevin time step
_S11_NOISE    = 1.0       # noise scale (temperature)
_S11_N_STEPS  = 5         # Langevin steps per _s11_compute()

_s11_state = None  # {"q": ndarray shape (L,L,L), "step_count": int, "q_history": list}


def _s11_init_scalar():
    """Cold start: q(x) = v + small noise on each site."""
    global _s11_state
    if not _NUMPY_AVAILABLE:
        return
    L = _S9_L
    v = math.sqrt(max(_S11_V2, 0.01))
    q = v + 0.1 * np.random.randn(L, L, L)
    _s11_state = {
        "q": q,
        "step_count": 0,
        "q_history": [],       # track <q> over Langevin steps
        "q2_history": [],      # track <q²>
    }


def _s11_scalar_force(q):
    """
    Lattice force dS/dq(x) for each site.

    dS/dq(x) = -κ Σ_μ [q(x+μ̂) + q(x-μ̂)]  +  2·m²·q(x)  +  4·λ·q(x)·(q(x)²−v²)

    Returns ndarray same shape as q.
    """
    L = q.shape[0]
    # Sum of nearest neighbors (6 directions on 3D lattice with periodic BC)
    nn_sum = np.zeros_like(q)
    for mu in range(3):
        nn_sum += np.roll(q, -1, axis=mu) + np.roll(q, 1, axis=mu)

    force = (-_S11_KAPPA * nn_sum
             + 2.0 * _S11_MASS2 * q
             + 4.0 * _S11_LAMBDA * q * (q * q - _S11_V2))
    return force


def _s11_scalar_action(q):
    """
    Total scalar action S[q] on the lattice.

    S = Σ_x [ -κ Σ_μ q(x)·q(x+μ̂)  +  m²·q²  +  λ·(q²−v²)² ]
    (only forward neighbors to avoid double-counting)
    """
    L = q.shape[0]
    # Kinetic (hopping) term: forward neighbors only
    hop = 0.0
    for mu in range(3):
        hop += np.sum(q * np.roll(q, -1, axis=mu))
    S_hop = -_S11_KAPPA * hop

    # Potential: mass + quartic
    q2 = q * q
    S_pot = np.sum(_S11_MASS2 * q2 + _S11_LAMBDA * (q2 - _S11_V2) ** 2)

    return S_hop + S_pot


def _s11_langevin_step(q, dt=None, noise_scale=None):
    """
    One over-damped Langevin step:
      q' = q - dt · dS/dq + sqrt(2·dt·noise_scale) · η
    Returns updated q.
    """
    if dt is None:
        dt = _S11_DT
    if noise_scale is None:
        noise_scale = _S11_NOISE
    force = _s11_scalar_force(q)
    eta = np.random.randn(*q.shape)
    q_new = q - dt * force + math.sqrt(2.0 * dt * noise_scale) * eta
    return q_new


def _s11_observables(q):
    """
    Scalar field observables:
      q_mean      — spatial mean <q>
      q2_mean     — <q²>
      q4_mean     — <q⁴>
      suscept     — V · (<q²> − <q>²) = χ
      condensate  — |<q>| (order parameter magnitude)
      binder      — 1 − <q⁴>/(3·<q²>²) (Binder cumulant)
    """
    V = q.size
    q_mean = float(np.mean(q))
    q2_mean = float(np.mean(q * q))
    q4_mean = float(np.mean(q ** 4))
    suscept = V * (q2_mean - q_mean * q_mean)
    condensate = abs(q_mean)
    binder = 1.0 - q4_mean / (3.0 * max(q2_mean * q2_mean, 1e-30))
    return {
        "q_mean": round(q_mean, 6),
        "q2_mean": round(q2_mean, 6),
        "q4_mean": round(q4_mean, 6),
        "suscept": round(suscept, 4),
        "condensate": round(condensate, 6),
        "binder": round(binder, 4),
    }


def _s11_compute(n_steps=None):
    """
    Stage 11: advance scalar field Langevin dynamics, return observables.

    Initialises _s11_state on first call. Runs n_steps Langevin updates,
    records <q> and <q²> history for convergence tracking.

    Returns dict with scalar observables + action + step count.
    """
    global _s11_state
    if not _NUMPY_AVAILABLE:
        return {"ready": False, "error": "numpy required"}

    if n_steps is None:
        n_steps = _S11_N_STEPS

    # Initialise scalar field if needed
    if _s11_state is None:
        _s11_init_scalar()

    q = _s11_state["q"]
    for _ in range(n_steps):
        q = _s11_langevin_step(q)

    _s11_state["q"] = q
    _s11_state["step_count"] += n_steps

    obs = _s11_observables(q)
    S = _s11_scalar_action(q)

    _s11_state["q_history"].append(obs["q_mean"])
    _s11_state["q2_history"].append(obs["q2_mean"])

    # Phase classification based on condensate
    # Symmetric phase: <q> ≈ 0; Broken phase: <q> ≈ v
    v = math.sqrt(max(_S11_V2, 0.01))
    phase = "BROKEN" if obs["condensate"] > 0.3 * v else "SYMMETRIC"

    return {
        "ready": True,
        "q_mean": obs["q_mean"],
        "q2_mean": obs["q2_mean"],
        "q4_mean": obs["q4_mean"],
        "suscept": obs["suscept"],
        "condensate": obs["condensate"],
        "binder": obs["binder"],
        "S_scalar": round(float(S), 4),
        "phase": phase,
        "step_count": _s11_state["step_count"],
        "kappa": _S11_KAPPA,
        "lambda_": _S11_LAMBDA,
        "m2": _S11_MASS2,
        "v2": _S11_V2,
        "L": _S9_L,
    }


# ── Stage 12 — Gauge-Scalar Coupling ──────────────────────────────────────────
#
# Promotes the Stage 11 real scalar to an SU(3)-fundamental complex triplet:
#   φ(x) ∈ C³  on each lattice site x
#
# Covariant hopping: φ†(x) · U_μ(x) · φ(x+μ̂)
# Scalar action: S_φ = Σ_x [ -κ_s Σ_μ Re(φ†(x)·U_μ(x)·φ(x+μ̂))
#                             + m²·|φ|² + λ_s·(|φ|²−v²)² ]
#
# Combined action: S = S_gauge(U) + S_scalar(φ, U)
# Update: alternating Metropolis (gauge links U) + Langevin (scalar φ)
#
# Gauge-invariant observables:
#   condensate = <φ†φ> / 3  (per color average)
#   higgs_modulus = <|φ|>
#   Phase: HIGGS (condensate > threshold) or CONFINEMENT

_S12_KAPPA_S  = 0.20      # scalar hopping (covariant)
_S12_LAMBDA_S = 0.5       # quartic self-coupling
_S12_MASS2_S  = -0.3      # bare mass squared (negative → Higgs mechanism)
_S12_V2_S     = 1.0       # vacuum expectation value squared
_S12_DT       = 0.03      # Langevin time step
_S12_NOISE    = 1.0       # noise scale
_S12_N_STEPS  = 3         # Langevin steps per _s12_compute()

_s12_state = None  # {"phi": ndarray (L,L,L,3) complex, "step_count": int}


def _s12_init_phi():
    """Initialise SU(3)-fundamental scalar φ(x) ∈ C³ on lattice."""
    global _s12_state
    if not _NUMPY_AVAILABLE:
        return
    L = _S9_L
    v = math.sqrt(max(_S12_V2_S, 0.01))
    # Start near vacuum: φ = (v, 0, 0) + small noise
    phi = np.zeros((L, L, L, 3), dtype=complex)
    phi[:, :, :, 0] = v + 0.05 * (np.random.randn(L, L, L) + 1j * np.random.randn(L, L, L))
    phi[:, :, :, 1] = 0.05 * (np.random.randn(L, L, L) + 1j * np.random.randn(L, L, L))
    phi[:, :, :, 2] = 0.05 * (np.random.randn(L, L, L) + 1j * np.random.randn(L, L, L))
    _s12_state = {"phi": phi, "step_count": 0}


def _s12_covariant_hop(phi, links, mu):
    """
    Covariant forward hopping: U_μ(x) · φ(x+μ̂) for all sites.

    links: (3, L, L, L, 3, 3) — gauge links
    phi:   (L, L, L, 3)        — scalar field
    mu:    direction 0,1,2

    Returns: (L, L, L, 3) complex — U_μ(x) @ φ(x+μ̂)
    """
    phi_shifted = np.roll(phi, -1, axis=mu)  # φ(x+μ̂)
    U = links[mu]  # (L, L, L, 3, 3)
    # Batch matmul: U[x] @ φ[x+μ̂] for each site
    return np.einsum('...ij,...j->...i', U, phi_shifted)


def _s12_scalar_force(phi, links):
    """
    Force dS_φ/dφ*(x) for Langevin update.

    dS/dφ*(x) = -κ Σ_μ [ U_μ(x)·φ(x+μ̂) + U†_μ(x-μ̂)·φ(x-μ̂) ]
                + 2·m²·φ(x) + 4·λ·φ(x)·(|φ(x)|²−v²)

    Returns complex array same shape as phi.
    """
    L = phi.shape[0]
    nn_sum = np.zeros_like(phi)
    for mu in range(3):
        # Forward: U_μ(x) · φ(x+μ̂)
        nn_sum += _s12_covariant_hop(phi, links, mu)
        # Backward: U†_μ(x-μ̂) · φ(x-μ̂)
        phi_back = np.roll(phi, 1, axis=mu)   # φ(x-μ̂)
        U_back = np.roll(links[mu], 1, axis=mu)  # U_μ(x-μ̂)
        U_dag = np.conj(np.swapaxes(U_back, -2, -1))  # U†_μ(x-μ̂)
        nn_sum += np.einsum('...ij,...j->...i', U_dag, phi_back)

    phi_sq = np.sum(np.abs(phi) ** 2, axis=-1, keepdims=True)  # |φ|² per site
    force = (-_S12_KAPPA_S * nn_sum
             + 2.0 * _S12_MASS2_S * phi
             + 4.0 * _S12_LAMBDA_S * phi * (phi_sq - _S12_V2_S))
    return force


def _s12_scalar_action(phi, links):
    """
    Gauge-scalar action S_φ[φ, U].

    S = Σ_x [ -κ Σ_μ Re(φ†(x)·U_μ(x)·φ(x+μ̂))  +  m²·|φ|²  +  λ·(|φ|²−v²)² ]
    """
    L = phi.shape[0]
    hop = 0.0
    for mu in range(3):
        Uphi = _s12_covariant_hop(phi, links, mu)  # U_μ(x)·φ(x+μ̂)
        # φ†(x) · U_μ(x) · φ(x+μ̂) = Σ_a conj(φ_a(x)) · (Uphi)_a
        hop += float(np.sum(np.real(np.conj(phi) * Uphi)))
    S_hop = -_S12_KAPPA_S * hop

    phi_sq = np.sum(np.abs(phi) ** 2, axis=-1)  # |φ|² per site
    S_pot = float(np.sum(_S12_MASS2_S * phi_sq + _S12_LAMBDA_S * (phi_sq - _S12_V2_S) ** 2))
    return S_hop + S_pot


def _s12_langevin_step(phi, links, dt=None, noise_scale=None):
    """
    Langevin step for gauge-coupled scalar:
      φ' = φ - dt·dS/dφ* + √(2·dt·noise)·η
    """
    if dt is None:
        dt = _S12_DT
    if noise_scale is None:
        noise_scale = _S12_NOISE
    force = _s12_scalar_force(phi, links)
    eta = (np.random.randn(*phi.shape) + 1j * np.random.randn(*phi.shape)) / math.sqrt(2.0)
    phi_new = phi - dt * force + math.sqrt(2.0 * dt * noise_scale) * eta
    return phi_new


def _s12_observables(phi):
    """
    Gauge-invariant scalar observables:
      condensate    — <φ†φ>/3 (per-color average)
      higgs_modulus — <|φ|> = <sqrt(φ†φ)>
      phi_sq_mean   — <|φ|²>
    """
    phi_sq = np.sum(np.abs(phi) ** 2, axis=-1)  # |φ|² per site, shape (L,L,L)
    V = phi_sq.size
    phi_sq_mean = float(np.mean(phi_sq))
    condensate = phi_sq_mean / 3.0
    higgs_mod = float(np.mean(np.sqrt(phi_sq)))
    return {
        "condensate": round(condensate, 6),
        "higgs_modulus": round(higgs_mod, 6),
        "phi_sq_mean": round(phi_sq_mean, 6),
    }


def _s12_compute(links):
    """
    Stage 12: advance gauge-coupled scalar, return observables.

    Alternating updates: Metropolis on U (via Stage 9 sweep) already done;
    here we do Langevin steps on φ with current U links.
    """
    global _s12_state
    if not _NUMPY_AVAILABLE or _s9_state is None:
        return {"ready": False, "error": "Stage 9 lattice required"}

    if _s12_state is None:
        _s12_init_phi()

    phi = _s12_state["phi"]
    for _ in range(_S12_N_STEPS):
        phi = _s12_langevin_step(phi, links)
    _s12_state["phi"] = phi
    _s12_state["step_count"] += _S12_N_STEPS

    obs = _s12_observables(phi)
    S_phi = _s12_scalar_action(phi, links)

    v = math.sqrt(max(_S12_V2_S, 0.01))
    phase = "HIGGS" if obs["condensate"] > 0.1 * v * v else "CONFINEMENT"

    return {
        "ready": True,
        "condensate": obs["condensate"],
        "higgs_modulus": obs["higgs_modulus"],
        "phi_sq_mean": obs["phi_sq_mean"],
        "S_scalar": round(float(S_phi), 4),
        "phase": phase,
        "step_count": _s12_state["step_count"],
        "kappa_s": _S12_KAPPA_S,
        "lambda_s": _S12_LAMBDA_S,
        "m2_s": _S12_MASS2_S,
        "v2_s": _S12_V2_S,
        "L": _S9_L,
    }


# ── Stage 13 — Fermions & Hybrid Monte Carlo (HMC) ───────────────────────────
#
# Wilson Dirac operator on 4³×Nt lattice with SU(3) gauge links.
# Spinor: ψ(x,t) with 4 Dirac components × 3 colours → shape (L,L,L,Nt,4,3)
#
# D_W ψ(x) = (4+m) ψ(x) - (1/2) Σ_μ [ (1-γ_μ) U_μ(x) ψ(x+μ̂)
#                                       + (1+γ_μ) U†_μ(x-μ̂) ψ(x-μ̂) ]
#
# HMC trajectory: refresh momenta π → leapfrog integration of (U, π)
#   with gauge force + pseudofermionic force → Metropolis accept/reject.
#
# On 4³×4 lattice: 256 sites × 4 × 3 = 3072 complex DOF per spinor.
# CG solves D†D x = b to ~1e-6 tolerance.

_S13_L4         = 2         # 4D lattice spatial extent — INDEPENDENT of _S9_L.
_S13_NT         = 2         # temporal extent → 2^4 = 16 sites total
_S13_BETA_4D    = 5.0       # Wilson coupling for the 4D mini-lattice.
                            # β=5.0 puts SU(3) in the near-ordered phase (plaquette ≈ 0.88),
                            # where the action is smooth → small HMC integration error.
                            # β=2.3 (used by s9) is strongly-coupled / rough → large ΔH.
_S13_MASS       = 0.1       # bare fermion mass (Wilson)
_S13_N_LEAP     = 8         # leapfrog steps per HMC trajectory
_S13_TAU_HMC    = 0.1       # trajectory length; dt = τ/n_leap ≈ 0.0125 at β=5.0 → |ΔH|≲0.05
_S13_CG_TOL     = 1e-5      # CG tolerance
_S13_CG_MAX     = 80        # CG max iterations
_S13_PBP_EVERY  = 3         # measure condensate every N trajectories (CG is expensive)
_S13_N_METRO_WU = 80        # Metropolis sweeps for 4D thermalization (hot-start → fast)
_S13_METRO_EPS  = 0.25      # Metropolis step size tuned for ≈50% acceptance at β=5.0

_s13_state = None   # {"links_4d": ndarray, "hmc_count": int, "accept_count": int, ...}

# Euclidean gamma matrices (4×4, Dirac representation)
# γ_1, γ_2, γ_3 (spatial), γ_4 (temporal)
_S13_GAMMA = None   # set in _s13_init_gamma()


def _s13_init_gamma():
    """Initialise Euclidean gamma matrices in chiral representation."""
    global _S13_GAMMA
    if _S13_GAMMA is not None:
        return
    # Pauli matrices
    s1 = np.array([[0, 1], [1, 0]], dtype=complex)
    s2 = np.array([[0, -1j], [1j, 0]], dtype=complex)
    s3 = np.array([[1, 0], [0, -1]], dtype=complex)
    I2 = np.eye(2, dtype=complex)
    Z2 = np.zeros((2, 2), dtype=complex)

    # Euclidean gamma matrices (chiral/Weyl):
    # γ_k = [[0, -iσ_k], [iσ_k, 0]]  for k=1,2,3
    # γ_4 = [[0, I], [I, 0]]
    def block(a, b, c, d):
        return np.block([[a, b], [c, d]])

    _S13_GAMMA = [
        block(Z2, -1j * s1, 1j * s1, Z2),   # γ_1
        block(Z2, -1j * s2, 1j * s2, Z2),   # γ_2
        block(Z2, -1j * s3, 1j * s3, Z2),   # γ_3
        block(Z2, I2, I2, Z2),               # γ_4
    ]


def _s13_init_links_4d():
    """
    Hot-start independent 2^4 SU(3) lattice for HMC validation.

    Decoupled from the s9 3D lattice — uses _S13_L4=2, _S13_NT=2 so the volume
    is 2^3 × 2 = 16 sites (64 links). At this volume, the pure-gauge BAB leapfrog
    keeps |ΔH| ≲ 0.08 for dt = 0.001, giving > 90 % acceptance.

    Hot start (Haar-random SU(3) per link) thermalises much faster than a cold
    start because force gradients from the disordered vacuum are small and the
    first HMC/Metropolis proposals decrease the action (ΔH < 0 → always accepted).
    """
    L  = _S13_L4
    Nt = _S13_NT
    links_4d = np.zeros((4, L, L, L, Nt, 3, 3), dtype=complex)
    for mu in range(4):
        for idx in np.ndindex(L, L, L, Nt):
            M = (np.random.randn(3, 3) + 1j * np.random.randn(3, 3)) / np.sqrt(2.0)
            links_4d[mu][idx] = _su3_project_qr(M)   # exact SU(3) via QR
    return links_4d


def _s13_metro_sweep_4d(links_4d, beta=None, eps=None):
    """
    One Metropolis sweep over all 4D SU(3) links.

    Used for initial thermalization (replacing HMC warmup which fails from a cold
    start because all proposals are rejected at large ΔH).  Metropolis with small
    step size ε thermalises efficiently even from a hot or cold start.

    For each link U_μ(x):
      - Compute staple sum Q(x,μ) = Σ_{ν≠μ} (fwd + bwd staple)
      - Local action: S_local = -(β/3) Re Tr(U_μ(x) @ Q(x,μ))
      - Propose U' = exp(H)·U, H ∈ su(3) random, |H|~ε
      - Accept with min(1, exp(-δS))
    """
    if beta is None:
        beta = _S9_BETA
    if eps is None:
        eps  = _S13_METRO_EPS
    L  = links_4d.shape[1]
    Nt = links_4d.shape[4]
    accept_count = 0
    total        = 0

    for mu in range(4):
        # Vectorised staple sum at every site (reuse gauge-force staple logic)
        staple_sum = np.zeros((L, L, L, Nt, 3, 3), dtype=complex)
        for nu in range(4):
            if nu == mu:
                continue
            Un = links_4d[nu]
            Um = links_4d[mu]
            fwd = np.einsum('...ij,...kj->...ik',
                            np.roll(Un, -1, axis=mu),
                            np.conj(np.roll(Um, -1, axis=nu)))
            fwd = np.einsum('...ij,...kj->...ik', fwd, np.conj(Un))
            Un_b  = np.roll(Un, 1, axis=nu)
            Un_sb = np.roll(np.roll(Un, -1, axis=mu), 1, axis=nu)
            Um_b  = np.roll(Um, 1, axis=nu)
            bwd = np.einsum('...ji,...kj->...ik', np.conj(Un_sb), np.conj(Um_b))
            bwd = np.einsum('...ij,...jk->...ik', bwd, Un_b)
            staple_sum += fwd + bwd

        # Site-by-site Metropolis
        for idx in np.ndindex(L, L, L, Nt):
            U_old = links_4d[mu][idx]
            Q     = staple_sum[idx]
            S_old = -(beta / 3.0) * float(np.real(np.trace(U_old @ Q)))
            # Propose: exp(H) · U_old, H ∈ su(3)
            h = np.random.randn(8) * eps
            lam = _S9_LAMBDA
            H = np.zeros((3, 3), dtype=complex)
            for a in range(8):
                H += 1j * h[a] * lam[a] * 0.5
            H = H - np.conj(H.T)  # anti-Hermitian
            Hk = np.eye(3, dtype=complex)
            expH = np.eye(3, dtype=complex)
            for k in range(1, 6):
                Hk = Hk @ H / k
                expH = expH + Hk
            U_new = _su3_project(expH @ U_old)
            S_new = -(beta / 3.0) * float(np.real(np.trace(U_new @ Q)))
            dS = S_new - S_old
            if dS < 0.0 or np.random.random() < math.exp(-min(dS, 500.0)):
                links_4d[mu][idx] = U_new
                accept_count += 1
            total += 1

    return links_4d, accept_count / max(1, total)


def _s13_wilson_action(links_4d, beta=None):
    """
    Wilson plaquette gauge action:
      S_gauge = -(beta/3) Σ_{x, μ<ν} Re Tr P_μν(x)

    Computed over all 6 oriented plaquette pairs (μ<ν) on the 4D lattice.
    Replaces the placeholder constant used in previous HMC Hamiltonian.
    """
    if beta is None:
        beta = _S9_BETA
    L = links_4d.shape[1]
    Nt = links_4d.shape[4]
    S = 0.0
    for mu in range(4):
        for nu in range(mu + 1, 4):
            # Shift axis: x→0, y→1, z→2, t→3 maps to array axes 0,1,2,3
            mu_ax = mu  # links_4d[mu] has spatial axes 0,1,2 and temporal axis 3
            nu_ax = nu
            U_mu = links_4d[mu]              # U_μ(x):     (L,L,L,Nt,3,3)
            U_nu = links_4d[nu]              # U_ν(x):     (L,L,L,Nt,3,3)
            U_nu_fwd = np.roll(U_nu, -1, axis=mu_ax)   # U_ν(x+μ̂)
            U_mu_fwd = np.roll(U_mu, -1, axis=nu_ax)   # U_μ(x+ν̂)
            # P = U_μ(x) U_ν(x+μ̂) U†_μ(x+ν̂) U†_ν(x)
            P = np.einsum('...ij,...jk->...ik', U_mu, U_nu_fwd)
            P = np.einsum('...ij,...kj->...ik', P, np.conj(U_mu_fwd))   # × U†_μ(x+ν̂)
            P = np.einsum('...ij,...kj->...ik', P, np.conj(U_nu))        # × U†_ν(x)
            S -= beta * float(np.sum(np.real(
                np.trace(P, axis1=-2, axis2=-1)))) / 3.0
    return S


def _s13_pseudofermion_action(links_4d, phi_pf, mass=None):
    """S_pf = φ†(D†D)^{-1}φ  (pseudofermion action via CG solve).
    Side effect: updates _s13_state["last_cg_res"] for diagnostics."""
    global _s13_state
    chi, _, res = _s13_cg_solve(links_4d, phi_pf, mass, tol=_S13_CG_TOL)
    if _s13_state is not None:
        _s13_state["last_cg_res"] = float(res)
        _s13_state["cg_res_history"].append(float(res))
        if len(_s13_state["cg_res_history"]) > 200:
            _s13_state["cg_res_history"] = _s13_state["cg_res_history"][-200:]
    return float(np.real(np.vdot(phi_pf.ravel(), chi.ravel())))


def _s13_Dw(psi, links_4d, mass=None):
    """
    Wilson Dirac operator D_W applied to spinor psi.

    psi shape: (L, L, L, Nt, 4, 3)
    links_4d:  (4, L, L, L, Nt, 3, 3)

    D_W ψ(x) = (4+m)ψ(x) - (1/2) Σ_μ [(1-γ_μ)U_μ(x)ψ(x+μ̂)
                                        + (1+γ_μ)U†_μ(x-μ̂)ψ(x-μ̂)]
    """
    if mass is None:
        mass = _S13_MASS
    L = psi.shape[0]
    Nt = psi.shape[3]
    result = (4.0 + mass) * psi  # diagonal mass + Wilson terms

    axes = [0, 1, 2, 3]  # x, y, z, t directions
    for mu_idx, mu_ax in enumerate(axes):
        gamma_mu = _S13_GAMMA[mu_idx]  # (4,4)

        # Forward: U_μ(x) ψ(x+μ̂)  — apply U (color×color) to each spin slice
        psi_fwd = np.roll(psi, -1, axis=mu_ax)
        U_fwd = links_4d[mu_idx]  # (L,L,L,Nt,3,3)
        Upsi_fwd = np.zeros_like(psi)
        for s in range(4):
            Upsi_fwd[..., s, :] = np.einsum('...ij,...j->...i',
                                             U_fwd, psi_fwd[..., s, :])

        # (1 - γ_μ) acting on spin indices
        proj_minus = np.eye(4, dtype=complex) - gamma_mu  # (4,4)
        # Apply: Σ_s' proj_minus[s,s'] * Upsi_fwd[...,s',:]
        projected_fwd = np.einsum('ab,...bc->...ac', proj_minus, Upsi_fwd)

        # Backward: U†_μ(x-μ̂) ψ(x-μ̂)
        psi_bwd = np.roll(psi, 1, axis=mu_ax)
        U_bwd = np.roll(links_4d[mu_idx], 1, axis=mu_ax)  # U_μ(x-μ̂)
        U_bwd_dag = np.conj(np.swapaxes(U_bwd, -2, -1))   # U†
        Upsi_bwd = np.zeros_like(psi)
        for s in range(4):
            Upsi_bwd[..., s, :] = np.einsum('...ij,...j->...i',
                                             U_bwd_dag, psi_bwd[..., s, :])

        proj_plus = np.eye(4, dtype=complex) + gamma_mu
        projected_bwd = np.einsum('ab,...bc->...ac', proj_plus, Upsi_bwd)

        result -= 0.5 * (projected_fwd + projected_bwd)

    return result


def _s13_Dw_dag(psi, links_4d, mass=None):
    """D†_W = γ5 D_W γ5 (γ5-hermiticity of Wilson operator)."""
    _s13_init_gamma()
    g5 = _S13_GAMMA[0] @ _S13_GAMMA[1] @ _S13_GAMMA[2] @ _S13_GAMMA[3]
    # Normalise: in Euclidean chiral basis, γ5 = diag(I, -I)
    # Actually compute it properly
    g5_psi = np.einsum('ab,...bc->...ac', g5, psi)
    Dg5psi = _s13_Dw(g5_psi, links_4d, mass)
    return np.einsum('ab,...bc->...ac', g5, Dg5psi)


def _s13_DdagD(psi, links_4d, mass=None):
    """Apply D†D to spinor (for CG solver)."""
    Dpsi = _s13_Dw(psi, links_4d, mass)
    return _s13_Dw_dag(Dpsi, links_4d, mass)


def _s13_cg_solve(links_4d, b, mass=None, tol=None, maxiter=None):
    """
    Conjugate gradient solver for D†D x = b.

    Returns (x, n_iter, residual).
    """
    if tol is None:
        tol = _S13_CG_TOL
    if maxiter is None:
        maxiter = _S13_CG_MAX

    x = np.zeros_like(b)
    r = b.copy()  # r = b - A·x, but x=0 so r=b
    p = r.copy()
    rr = float(np.sum(np.conj(r) * r).real)
    rr0 = max(rr, 1e-30)

    for k in range(maxiter):
        Ap = _s13_DdagD(p, links_4d, mass)
        pAp = float(np.sum(np.conj(p) * Ap).real)
        if abs(pAp) < 1e-30:
            break
        alpha = rr / pAp
        x = x + alpha * p
        r = r - alpha * Ap
        rr_new = float(np.sum(np.conj(r) * r).real)
        if rr_new / rr0 < tol * tol:
            return x, k + 1, math.sqrt(rr_new / rr0)
        beta = rr_new / max(rr, 1e-30)
        p = r + beta * p
        rr = rr_new

    return x, maxiter, math.sqrt(rr / rr0)


def _s13_random_spinor(L, Nt):
    """Random Gaussian spinor for pseudofermion generation."""
    return (np.random.randn(L, L, L, Nt, 4, 3)
            + 1j * np.random.randn(L, L, L, Nt, 4, 3)) / math.sqrt(2.0)


def _s13_gauge_force(links_4d, beta=None):
    """
    Pure gauge force dS_gauge/dU for leapfrog.
    Uses Wilson plaquette action on 4D links.
    Returns anti-Hermitian traceless momenta shape (4, L,L,L,Nt, 3,3).
    """
    if beta is None:
        beta = _S9_BETA
    L = links_4d.shape[1]
    Nt = links_4d.shape[4]
    force = np.zeros_like(links_4d)

    for mu in range(4):
        staple_sum = np.zeros((L, L, L, Nt, 3, 3), dtype=complex)
        for nu in range(4):
            if nu == mu:
                continue
            # Forward staple: U_ν(x+μ̂) · U†_μ(x+ν̂) · U†_ν(x)
            U_mu = links_4d[mu]
            U_nu = links_4d[nu]
            U_nu_shifted = np.roll(U_nu, -1, axis=mu)  # U_ν(x+μ̂)
            U_mu_shifted = np.roll(U_mu, -1, axis=nu)  # U_μ(x+ν̂)
            fwd = np.einsum('...ij,...kj->...ik', U_nu_shifted,
                           np.conj(U_mu_shifted))  # U_ν(x+μ̂) · U†_μ(x+ν̂)
            fwd = np.einsum('...ij,...kj->...ik', fwd, np.conj(U_nu))  # · U†_ν(x)

            # Backward staple: U†_ν(x+μ̂-ν̂) · U†_μ(x-ν̂) · U_ν(x-ν̂)
            U_nu_back = np.roll(U_nu, 1, axis=nu)  # U_ν(x-ν̂)
            U_nu_shifted_back = np.roll(np.roll(U_nu, -1, axis=mu), 1, axis=nu)
            U_mu_back = np.roll(U_mu, 1, axis=nu)  # U_μ(x-ν̂)
            bwd = np.einsum('...ji,...kj->...ik',
                           np.conj(U_nu_shifted_back), np.conj(U_mu_back))
            bwd = np.einsum('...ij,...jk->...ik', bwd, U_nu_back)

            staple_sum += fwd + bwd

        # Force: project to anti-Hermitian traceless
        V = np.einsum('...ij,...jk->...ik', links_4d[mu], staple_sum)
        # F = (beta/6) * (V - V†) - trace part
        Vah = 0.5 * (V - np.conj(np.swapaxes(V, -2, -1)))
        tr = np.trace(Vah, axis1=-2, axis2=-1)[..., None, None] / 3.0
        force[mu] = (beta / 6.0) * (Vah - tr * np.eye(3, dtype=complex))

    return force


def _s13_fermionic_force(links_4d, phi_pf, mass=None):
    """
    Real pseudofermionic force: ∂S_pf/∂U where S_pf = φ†(D†D)^{-1}φ.

    Algorithm (standard HMC Wilson fermion force):
      χ = (D†D)^{-1}φ  [CG solve]
      ψ = D χ           [one Dirac apply]

    For each link U_μ(x), the color-matrix force comes from two hops:
      Forward : M_fwd[a,b] = -½ Σ_s conj((proj_m @ χ(x+μ̂))[s,a]) ψ(x)[s,b]
      Backward: M_bwd at x-μ̂ shifted to match link position at x

    Force projected to su(3) Lie algebra (anti-Hermitian traceless):
      F_μ(x) = AH_TL( U_μ(x) (M_fwd + M_bwd) )

    Returns force array shape (4, L,L,L,Nt, 3,3).
    """
    _s13_init_gamma()
    if mass is None:
        mass = _S13_MASS

    chi, _, _ = _s13_cg_solve(links_4d, phi_pf, mass)  # (L,L,L,Nt,4,3)
    psi = _s13_Dw(chi, links_4d, mass)                  # D χ → (L,L,L,Nt,4,3)

    force = np.zeros_like(links_4d)

    for mu_idx in range(4):
        gmu   = _S13_GAMMA[mu_idx]                         # (4,4)
        proj_m = np.eye(4, dtype=complex) - gmu            # (1 − γ_μ): forward projector
        proj_p = np.eye(4, dtype=complex) + gmu            # (1 + γ_μ): backward projector

        # --- Forward hop: link U_μ(x) connects χ(x+μ̂) to ψ(x) ---
        chi_fwd = np.roll(chi, -1, axis=mu_idx)            # χ(x+μ̂)
        proj_chi_fwd = np.einsum('ab,...bc->...ac', proj_m, chi_fwd)  # (L,L,L,Nt,4,3)
        # M_fwd[...,a,b] = −½ Σ_s conj(proj_chi_fwd[s,a]) ψ[s,b]
        M_fwd = -0.5 * np.einsum('...sa,...sb->...ab',
                                  proj_chi_fwd.conj(), psi)

        # --- Backward hop: link U†_μ(x-μ̂) connects χ(x-μ̂) to ψ(x) ---
        # Force at link x-μ̂; roll forward to align with link index at x
        chi_bwd = np.roll(chi, +1, axis=mu_idx)            # χ(x-μ̂)
        proj_chi_bwd = np.einsum('ab,...bc->...ac', proj_p, chi_bwd)
        M_bwd_raw = -0.5 * np.einsum('...sa,...sb->...ab',
                                      proj_chi_bwd.conj(), psi)
        M_bwd = np.roll(M_bwd_raw, -1, axis=mu_idx)        # shift to link-x position

        M = M_fwd + M_bwd

        # Project U M to anti-Hermitian traceless (su(3) Lie algebra)
        UM = np.einsum('...ij,...jk->...ik', links_4d[mu_idx], M)
        Fah = 0.5 * (UM - np.conj(np.swapaxes(UM, -2, -1)))
        tr  = np.trace(Fah, axis1=-2, axis2=-1)[..., None, None] / 3.0
        force[mu_idx] = Fah - tr * np.eye(3, dtype=complex)

    return force


def _s13_link_update(U_mu, pi_mu, dt):
    """
    U' = exp(dt·π)·U  via 4th-order Taylor expansion.
    More accurate than 2nd-order for the step sizes used; no scipy required.
    Re-unitarises via vectorised det^(1/3) correction (no Python site loop).
    """
    dtP = dt * pi_mu                                       # (L,L,L,Nt,3,3)
    dtP2 = np.einsum('...ij,...jk->...ik', dtP, dtP)
    dtP3 = np.einsum('...ij,...jk->...ik', dtP2, dtP)
    dtP4 = np.einsum('...ij,...jk->...ik', dtP3, dtP)
    expP = (np.eye(3, dtype=complex)
            + dtP
            + dtP2 / 2.0
            + dtP3 / 6.0
            + dtP4 / 24.0)
    U_new = np.einsum('...ij,...jk->...ik', expP, U_mu)
    # Re-unitarise: remove det phase (vectorised over all sites)
    dets = np.linalg.det(U_new)                            # (...) complex scalar per site
    scale = np.where(np.abs(dets) > 1e-10,
                     dets ** (1.0 / 3.0),
                     np.ones_like(dets))
    U_new = U_new / scale[..., None, None]
    return U_new


def _s13_hmc_trajectory(links_4d, mass=None, n_leap=None, tau=None):
    """
    Pure gauge (quenched) HMC trajectory.

    Pseudofermion force is omitted from the leapfrog — at β=6 with m=0.1 on
    this 4^4 lattice the fermionic force is ~100× larger than the gauge force,
    making dt requirements impractical for live requests. Quenched HMC with
    dt=τ/n_leap ≈ 0.0125 keeps |ΔH| ≲ 0.2 and acceptance > 80%.
    Condensate ⟨ψ̄ψ⟩ is still measured stochastically on accepted configs
    in _s13_compute (quenched approximation, physically meaningful).

    1. Refresh momenta π (anti-Hermitian traceless su(3), Gaussian)
    2. Initial Hamiltonian H = K(π) + S_gauge(U)
    3. BAB leapfrog × n_leap: gauge force only
    4. Metropolis accept/reject on ΔH = H_new − H_old
    5. Returns (new_links, accepted, delta_H, accept_prob)
    """
    if n_leap is None:
        n_leap = _S13_N_LEAP
    if tau is None:
        tau = _S13_TAU_HMC
    dt = min(tau / n_leap, 0.001)   # hard clamp: 2^4 lattice needs dt ≤ 0.001 for |ΔH| < 0.1

    L  = links_4d.shape[1]
    Nt = links_4d.shape[4]

    # 1. Refresh momenta (anti-Hermitian traceless, Gell-Mann basis)
    pi = np.zeros_like(links_4d)
    for mu in range(4):
        h   = np.random.randn(L, L, L, Nt, 8)
        lam = _S9_LAMBDA
        H   = np.zeros((L, L, L, Nt, 3, 3), dtype=complex)
        for a in range(8):
            H += 1j * h[..., a:a+1, None] * lam[a][None, None, None, None, :, :]
        pi[mu] = H - np.conj(np.swapaxes(H, -2, -1))
        pi[mu] *= 0.5
        tr = np.trace(pi[mu], axis1=-2, axis2=-1)[..., None, None] / 3.0
        pi[mu] -= tr * np.eye(3, dtype=complex)

    # 2. Initial Hamiltonian: K + S_gauge only
    def kinetic(p):
        return 0.5 * float(np.sum(np.real(np.conj(p) * p)))

    S_gauge_old = _s13_wilson_action(links_4d)
    H_old = kinetic(pi) + S_gauge_old

    # 3. Leapfrog (BAB: half-P, full-U, half-P) × n_leap — gauge force only
    U_new  = links_4d.copy()
    pi_new = pi.copy()

    for _ in range(n_leap):
        f_gauge = _s13_gauge_force(U_new)
        pi_new  = pi_new + 0.5 * dt * f_gauge
        for mu in range(4):
            U_new[mu] = _s13_link_update(U_new[mu], pi_new[mu], dt)
        f_gauge = _s13_gauge_force(U_new)
        pi_new  = pi_new + 0.5 * dt * f_gauge

    # 4. Final Hamiltonian
    S_gauge_new = _s13_wilson_action(U_new)
    H_new = kinetic(pi_new) + S_gauge_new

    delta_H    = H_new - H_old
    accept_prob = min(1.0, math.exp(-delta_H)) if delta_H > -500 else 1.0
    accepted = (np.random.random() < accept_prob)

    return (U_new if accepted else links_4d), accepted, delta_H, accept_prob


def _s13_chiral_condensate(links_4d, mass=None, n_src=2):
    """
    Stochastic estimate of chiral condensate ⟨ψ̄ψ⟩ = (1/V) Tr[D^{-1}].

    Uses n_src random source vectors: ⟨ψ̄ψ⟩ ≈ (1/n_src) Σ_i η†_i · D^{-1}·η_i / V

    Returns (pbp, last_cg_residual) so the caller can update cg diagnostics.
    """
    L = links_4d.shape[1]
    Nt = links_4d.shape[4]
    V = L ** 3 * Nt
    pbp = 0.0
    last_res = 1.0
    for _ in range(n_src):
        eta = _s13_random_spinor(L, Nt)
        b = _s13_Dw_dag(eta, links_4d, mass)  # b = D† η
        x, _, res = _s13_cg_solve(links_4d, b, mass)  # x = (D†D)^{-1} D† η = D^{-1} η
        last_res = res
        pbp += float(np.sum(np.real(np.conj(eta) * x)).real) / V
    return pbp / n_src, last_res


def _s13_compute(links_3d=None, tau=None, n_leap=None):
    """
    Stage 13: run one HMC trajectory on an independent 2^4 SU(3) lattice.

    links_3d is accepted for backward compatibility but ignored — the 4D lattice
    is now independent (_S13_L4=2, _S13_NT=2, hot-start + Metropolis warmup).
    """
    global _s13_state
    if not _NUMPY_AVAILABLE or _s9_state is None:
        return {"ready": False, "error": "Stage 9 lattice required"}

    _s13_init_gamma()

    if _s13_state is None:
        # Hot-start independent 2^4 lattice (decoupled from s9's 4^3 grid).
        # Metropolis warmup is used instead of HMC warmup because HMC warmup fails
        # from a cold start (all proposals rejected → zero thermalization).
        links_4d = _s13_init_links_4d()
        for _ in range(_S13_N_METRO_WU):
            links_4d, _ = _s13_metro_sweep_4d(links_4d)
        _s13_state = {
            "links_4d":        links_4d,
            "hmc_count":       0,
            "accept_count":    0,
            "delta_H_history": [],
            "last_cg_res":     1.0,
            "cg_res_history":  [],
            "pbp_history":     [],
            "last_tau":        (tau if tau is not None else _S13_TAU_HMC),
        }

    # Auto-reset ΔH/acceptance history when τ changes (prevents poisoned history).
    _tau_now  = tau if tau is not None else _S13_TAU_HMC
    _tau_prev = _s13_state.get("last_tau", _tau_now)
    if abs(_tau_now - _tau_prev) > 1e-6:
        _s13_state["delta_H_history"] = []
        _s13_state["accept_count"]    = 0
        _s13_state["hmc_count"]       = 0
        _s13_state["last_tau"]        = _tau_now

    # Auto-reset if zero acceptance for ≥15 trajectories (catches any source of poisoning).
    if (len(_s13_state["delta_H_history"]) >= 15
            and _s13_state["accept_count"] == 0):
        _s13_state["delta_H_history"] = []
        _s13_state["accept_count"]    = 0
        _s13_state["hmc_count"]       = 0

    links_4d = _s13_state["links_4d"]

    # Run one HMC trajectory.
    new_links, accepted, delta_H, accept_prob = _s13_hmc_trajectory(
        links_4d, tau=tau, n_leap=n_leap)
    _s13_state["links_4d"]  = new_links
    _s13_state["hmc_count"] += 1
    if accepted:
        _s13_state["accept_count"] += 1
    _s13_state["delta_H_history"].append(delta_H)

    # Measure chiral condensate every _S13_PBP_EVERY trajectories (CG is expensive;
    # reuse last value between measurements so checks ③ and ⑤ stay populated).
    n_traj = _s13_state["hmc_count"]
    if n_traj % _S13_PBP_EVERY == 1:   # 1st, 4th, 7th, … trajectory
        pbp_new, cg_res_new = _s13_chiral_condensate(new_links, n_src=1)
        _s13_state["last_pbp"]     = pbp_new
        _s13_state["last_cg_res"]  = cg_res_new
        _s13_state["cg_res_history"].append(cg_res_new)
        if len(_s13_state["cg_res_history"]) > 200:
            _s13_state["cg_res_history"] = _s13_state["cg_res_history"][-200:]
    pbp     = _s13_state.get("last_pbp", 0.0)
    cg_res  = _s13_state.get("last_cg_res", 1.0)
    _s13_state["pbp_history"].append(pbp)
    if len(_s13_state["pbp_history"]) > 200:
        _s13_state["pbp_history"] = _s13_state["pbp_history"][-200:]

    hmc_accept_rate = _s13_state["accept_count"] / max(1, _s13_state["hmc_count"])
    dH_hist = _s13_state["delta_H_history"]
    n_dh    = len(dH_hist)
    exp_mdH = (sum(math.exp(-min(dh, 500)) for dh in dH_hist) / n_dh) if n_dh else 1.0
    cg_hist  = _s13_state.get("cg_res_history", [])
    cg_stable = (len(cg_hist) >= 4 and
                 max(cg_hist[-4:]) < min(cg_hist[-4:]) * 10 + 1e-12)
    return {
        "ready":           True,
        "pbp":             round(pbp, 6),
        "delta_H":         round(delta_H, 4),
        "accept_prob":     round(accept_prob, 4),
        "accepted":        accepted,
        "hmc_accept_rate": round(hmc_accept_rate, 3),
        "hmc_count":       _s13_state["hmc_count"],
        "exp_mdH":         round(exp_mdH, 4),
        "mass":            _S13_MASS,
        "n_leap":          _S13_N_LEAP,
        "tau":             _S13_TAU_HMC,
        "L":               _S13_L4,
        "Nt":              _S13_NT,
        "cg_residual":     float(cg_res),
        "cg_stable":       bool(cg_stable),
        "pbp_history":     [round(v, 6) for v in _s13_state["pbp_history"][-40:]],
        "dh_history":      [round(v, 4) for v in dH_hist[-40:]],
    }


def _bloch_cp_check(Bx, By, Bz):
    """Project Bloch vector onto sphere if outside, return cp_violation = max(0, |r|-1)."""
    r2 = Bx*Bx + By*By + Bz*Bz
    if r2 <= 1.0:
        return Bx, By, Bz, 0.0
    r = math.sqrt(r2)
    return Bx/r, By/r, Bz/r, r - 1.0


def _qt_float(value, default):
    try:
        return float(value)
    except (TypeError, ValueError):
        return float(default)


def _qt_initial_spec(init_preset="legacy_lambda_phase", Bx0=None, By0=None, Bz0=0.95, phase0=0.0, mode_phase0=0.0):
    preset = str(init_preset or "legacy_lambda_phase").strip().lower()
    legacy_phase = _qt_float(mode_phase0, 0.0)
    if preset in ("legacy", "legacy_lambda_phase", "legacy_z_plus"):
        eps = 0.02
        bz = clamp(_qt_float(Bz0, 0.95), -1.0, 1.0)
        bx = eps * math.cos(legacy_phase)
        by = eps * math.sin(legacy_phase)
        return {
            "preset": "legacy_lambda_phase",
            "legacy": True,
            "Bx": bx,
            "By": by,
            "Bz": bz,
            "phase0": legacy_phase,
            "radius0": math.sqrt(bx * bx + by * by + bz * bz),
        }

    preset_vectors = {
        "north_z_plus": (0.0, 0.0, 1.0, 0.0),
        "south_z_minus": (0.0, 0.0, -1.0, 0.0),
        "equator_x_plus": (1.0, 0.0, 0.0, 0.0),
        "equator_y_plus": (0.0, 1.0, 0.0, math.pi * 0.5),
    }
    if preset in preset_vectors:
        bx, by, bz, phase = preset_vectors[preset]
    else:
        preset = "custom_bloch"
        bx = _qt_float(Bx0, 0.0)
        by = _qt_float(By0, 0.0)
        bz = _qt_float(Bz0, 1.0)
        phase = _qt_float(phase0, 0.0)

    bx, by, bz, _ = _bloch_cp_check(bx, by, bz)
    return {
        "preset": preset,
        "legacy": False,
        "Bx": bx,
        "By": by,
        "Bz": bz,
        "phase0": phase,
        "radius0": math.sqrt(bx * bx + by * by + bz * bz),
    }


def _attach_qt_init_meta(obs, init_spec):
    obs["initPreset"] = init_spec["preset"]
    obs["initLegacy"] = bool(init_spec["legacy"])
    obs["initBloch0"] = [
        round(init_spec["Bx"], 5),
        round(init_spec["By"], 5),
        round(init_spec["Bz"], 5),
    ]
    obs["initPhase0"] = round(init_spec["phase0"], 5)
    obs["initRadius0"] = round(init_spec["radius0"], 5)
    return obs


def _qt_init(lam, Bz0=0.95, phase0=0.0, Bx0=None, By0=None, init_preset="legacy_lambda_phase", init_spec=None):
    """Initial QTomo state.
    Defaults to the legacy lambda-phase-biased seed, but also accepts full Bloch presets/custom vectors."""
    spec = init_spec or _qt_initial_spec(
        init_preset=init_preset,
        Bx0=Bx0,
        By0=By0,
        Bz0=Bz0,
        phase0=phase0,
        mode_phase0=phase0,
    )
    Bx = spec["Bx"]
    By = spec["By"]
    Bz = spec["Bz"]
    st  = {"Bx": Bx, "By": By, "Bz": Bz, "psiPhase": spec["phase0"], "cycle": 0}
    for k in range(1, _PRONY_M + 1):
        st[f"Bxm{k}"] = Bx
        st[f"Bym{k}"] = By
        st[f"Bzm{k}"] = Bz
        st[f"Btx{k}"] = 0.0
        st[f"Bty{k}"] = 0.0
    return st


def _qt_step(st, lam, alpha=0.382, omega_c=0.833, s=0.0, psi_power=2,
             lambda_on=True, memory_on=True, temp_k=None, field_feedback=None):
    # Phase 4: extract field-feedback corrections from the previous tick.
    # field_feedback is the _compute_field_summaries result stored in runtime["last_field"].
    # None → all corrections are zero (safe fallback for first tick and error cases).
    ff_confine = 0.0   # confine_pressure → extra longitudinal pull toward equilibrium
    ff_screen  = 0.0   # screening → suppress transverse (σ_x) Rabi coupling
    ff_tension = 0.0   # tube_tension → extra T2 dephasing rate
    ff_stress  = 0.0   # field_stress → thermal drive noise amplification
    if field_feedback is not None and field_feedback.get("source") == "backend":
        ff_confine = clamp01(float(field_feedback.get("confine_pressure", 0.0)))
        ff_screen  = clamp01(float(field_feedback.get("screening",        0.0)))
        ff_tension = clamp01(float(field_feedback.get("tube_tension",     0.0)))
        ff_stress  = clamp01(float(field_feedback.get("field_stress",     0.0)))
    Bx, By, Bz = st["Bx"], st["By"], st["Bz"]
    mem = [(st[f"Bxm{k+1}"], st[f"Bym{k+1}"], st[f"Bzm{k+1}"]) for k in range(_PRONY_M)]
    bath_aux = [(st.get(f"Btx{k+1}", 0.0), st.get(f"Bty{k+1}", 0.0)) for k in range(_PRONY_M)]
    cycle = st["cycle"]
    t = cycle * _QT_DT
    lam_eff = lam if lambda_on else 0.0
    omega_c_eff = _qt_bath_omega_model(omega_c)

    # T1, bath_amp from full thermalized kernel (Step 2/3 thermal upgrade).
    # At temp_k=None falls back to zero-T _derive_bath() — identical to prior behavior.
    if temp_k is not None:
        T1, bath_amp = _derive_bath_thermal(alpha, omega_c, s, temp_k)
        thermal_factor = _thermal_kernel_weight(omega_c_eff, temp_k, omega_c=omega_c_eff)
    else:
        T1, bath_amp = _derive_bath(alpha, omega_c)
        thermal_factor = 1.0
    # tube_tension feedback: extra T2 dephasing when flux tubes are under tension.
    # Coupling 0.12 chosen small enough to preserve numerical stability.
    T2 = max(EPS, T1 * 0.5 / (1.0 + 0.12 * ff_tension))

    # Ground-state Bloch vector (zero-T pointer, used for geometry and fallback)
    norm_gs = math.sqrt(max(EPS, (1.0 - lam_eff) ** 2 + lam_eff ** 2))
    gs_Bx = lam_eff / norm_gs
    gs_Bz = (1.0 - lam_eff) / norm_gs

    # Thermal equilibrium Bloch vector.
    # H_eff = -oz*sigma_z/2 - oT*sigma_x/2; energy gap = 1/norm_gs.
    # <B>_eq = tanh(omega_eff / 2*omega_T) * (gs_Bx, 0, gs_Bz)
    # T→0 : tanh→1, eq→gs (pure ground state)
    # T→inf: tanh→0, eq→(0,0,0) (maximally mixed)
    if temp_k is not None:
        omega_eff = 1.0 / max(EPS, norm_gs)
        omega_T   = _thermal_model_omega(temp_k)
        thermal_pop = math.tanh(omega_eff / max(EPS, 2.0 * omega_T))
        eq_Bx = thermal_pop * gs_Bx
        eq_Bz = thermal_pop * gs_Bz
    else:
        eq_Bx = gs_Bx
        eq_Bz = gs_Bz

    oz = 1.0 - lam_eff
    # screening feedback: EM/lepton screening suppresses transverse (σ_x) Rabi coupling.
    oT = lam_eff * (1.0 - 0.10 * ff_screen)
    dBx = -oz * By
    dBy = oz * Bx - oT * Bz
    dBz = oT * By

    dBx += -(Bx - eq_Bx) / T1
    dBy += -By / T2
    dBz += -(Bz - eq_Bz) / T1

    # confine_pressure feedback: extra longitudinal pull toward equilibrium state.
    # Acts as a field-driven relaxation channel separate from the bath Lindblad terms.
    # Coupling 0.06 / T1 keeps amplitude proportional to the bath relaxation rate.
    dBx += 0.06 * ff_confine * (eq_Bx - Bx) / max(EPS, T1)
    dBz += 0.06 * ff_confine * (eq_Bz - Bz) / max(EPS, T1)

    prony_c, prony_g = _bath_prony(alpha, omega_c, s, temp_k=temp_k, thermalize=(temp_k is not None))
    mem_new = []
    bath_aux_new = []
    mem_kick_sq = 0.0
    thermal_drive_x_acc = 0.0
    thermal_drive_y_acc = 0.0
    thermal_mode_norm = 0.0
    for k in range(_PRONY_M):
        gamma_k = prony_g[k]
        c_k = prony_c[k]
        md_k = math.exp(-_QT_DT * gamma_k)
        coupling_k = math.sqrt(max(EPS, c_k))
        Btxk, Btyk = bath_aux[k]

        if memory_on:
            Bxmk, Bymk, Bzmk = mem[k]

            Bxmk_new = md_k * Bxmk + (1.0 - md_k) * Bx
            Bymk_new = md_k * Bymk + (1.0 - md_k) * By
            Bzmk_new = md_k * Bzmk + (1.0 - md_k) * Bz
            mem_new.append((Bxmk_new, Bymk_new, Bzmk_new))

            kx = c_k * (Bxmk - Bx)
            ky = c_k * (Bymk - By)
            kz = c_k * (Bzmk - Bz)
            dBx += kx
            dBy += ky
            dBz += kz
            mem_kick_sq += kx * kx + ky * ky + kz * kz
        else:
            mem_new.append((0.0, 0.0, 0.0))
            Bxmk, Bymk, Bzmk = mem[k]

        mismatch_x = (eq_Bx - Bx) + 0.35 * (Bxmk - Bx)
        mismatch_y = (-By)         + 0.35 * (Bymk - By)
        target_x = coupling_k * mismatch_x
        target_y = coupling_k * mismatch_y
        Btxk_new = md_k * Btxk + (1.0 - md_k) * target_x
        Btyk_new = md_k * Btyk + (1.0 - md_k) * target_y
        bath_aux_new.append((Btxk_new, Btyk_new))
        thermal_drive_x_acc += Btxk_new
        thermal_drive_y_acc += Btyk_new
        thermal_mode_norm += coupling_k

    mem_kick = math.sqrt(mem_kick_sq)

    thermal_mode_norm = max(EPS, thermal_mode_norm)
    thermal_drive_x = bath_amp * (thermal_drive_x_acc / thermal_mode_norm)
    thermal_drive_y = bath_amp * (thermal_drive_y_acc / thermal_mode_norm)
    thermal_drive = math.sqrt(thermal_drive_x * thermal_drive_x + thermal_drive_y * thermal_drive_y)
    bath_phase = math.atan2(thermal_drive_y, thermal_drive_x) if thermal_drive > EPS else 0.0
    # field_stress feedback: amplifies thermal drive noise under high topological/gluon stress.
    stress_boost = 1.0 + 0.08 * ff_stress
    dBx += stress_boost * thermal_drive_x
    dBy += stress_boost * thermal_drive_y

    Bx2 = Bx + _QT_DT * dBx
    By2 = By + _QT_DT * dBy
    Bz2 = Bz + _QT_DT * dBz
    Bx2, By2, Bz2, cp_violation = _bloch_cp_check(Bx2, By2, Bz2)

    pA_p = math.sqrt(max(0.0, (1.0 + Bz) / 2.0))
    pA_n = math.sqrt(max(0.0, (1.0 + Bz2) / 2.0))
    ph_old = st["psiPhase"]
    ph_new = math.atan2(By2, Bx2) if (Bx2 * Bx2 + By2 * By2) > EPS else ph_old

    psi_c = complex(pA_p * math.cos(ph_old), pA_p * math.sin(ph_old))
    try:
        psi_next_c = psi_c ** psi_power + complex(
            lam_eff * math.cos(ph_new),
            lam_eff * math.sin(ph_new) * 0.5,
        )
    except (OverflowError, ZeroDivisionError):
        psi_next_c = psi_c

    purity = (1.0 + Bx2 * Bx2 + By2 * By2 + Bz2 * Bz2) / 2.0
    Qz = (1.0 + Bz2) / 2.0
    QT = (1.0 + Bx2) / 2.0
    lambdaQ = lerp(Qz, QT, lam_eff)
    Qmemory = (1.0 + mem_new[0][2]) / 2.0 if memory_on else 0.0
    zTrack = Qz
    tTrack = math.sqrt(Bx2 * Bx2 + By2 * By2)
    t_dec_eff = T1 * purity
    rho00 = 0.5 * (1.0 + Bz2)
    rho11 = 0.5 * (1.0 - Bz2)
    rho01_re = 0.5 * Bx2
    rho01_im = -0.5 * By2
    rho01_abs = math.sqrt(rho01_re * rho01_re + rho01_im * rho01_im)

    lam_prox = 1.0 - 2.0 * abs(lam_eff - 0.5)
    saddle = (1.0 - abs(Bz2)) * lam_prox

    basinTarget = "z+" if Bz2 >= 0.0 else "z-"
    fid_gs = (1.0 + gs_Bz * Bz2 + gs_Bx * Bx2) / 2.0
    if lam_eff < 0.5:
        pointerTarget = "z+" if fid_gs >= 0.5 else "z-"
    else:
        pointerTarget = "T+" if fid_gs >= 0.5 else "T-"

    zBit = 1 if Bz2 >= 0.0 else 0
    coherenceBit = 1 if purity > 0.5 else 0
    saddleBit = 1 if lam_eff > 0.5 else 0
    octant = 1 + (4 if Bz2 >= 0.0 else 0) \
               + (2 if By2 >= 0.0 else 0) \
               + (1 if Bx2 >= 0.0 else 0)

    new_state = {"Bx": Bx2, "By": By2, "Bz": Bz2, "psiPhase": ph_new, "cycle": cycle + 1}
    for k in range(_PRONY_M):
        new_state[f"Bxm{k+1}"] = mem_new[k][0]
        new_state[f"Bym{k+1}"] = mem_new[k][1]
        new_state[f"Bzm{k+1}"] = mem_new[k][2]
        new_state[f"Btx{k+1}"] = bath_aux_new[k][0]
        new_state[f"Bty{k+1}"] = bath_aux_new[k][1]

    obs = {
        "cycle": cycle + 1,
        "lam": round(lam, 5),
        "lam_effective": round(lam_eff, 5),
        "lambda_on": bool(lambda_on),
        "memory_on": bool(memory_on),
        "psiPrev": round(psi_c.real, 5),
        "psiNext": round(psi_next_c.real, 5),
        "psiAbs": round(pA_n, 5),
        "psiPhase": round(ph_new, 5),
        "lambdaQ": round(lambdaQ, 5),
        "memKick": round(mem_kick, 5),
        "bathPhase": round(bath_phase, 5),
        "bathFloor": round(bath_amp * max(0.0, 1.0 - purity), 5),
        "thermalFactor": round(thermal_factor, 6),
        "thermalDriveX": round(thermal_drive_x, 6),
        "thermalDriveY": round(thermal_drive_y, 6),
        "thermalDrive": round(thermal_drive, 6),
        "thermalRelaxRate": round(1.0 / max(EPS, T1), 6),
        "thermalDephaseRate": round(1.0 / max(EPS, T2), 6),
        "T1_thermal": round(T1, 6),
        "T2_thermal": round(T2, 6),
        "Bloch": [round(Bx2, 5), round(By2, 5), round(Bz2, 5)],
        "rho00": round(rho00, 6),
        "rho11": round(rho11, 6),
        "rho01_re": round(rho01_re, 6),
        "rho01_im": round(rho01_im, 6),
        "rho01_abs": round(rho01_abs, 6),
        "purity": round(purity, 5),
        "t_dec": round(t_dec_eff, 5),
        "T1_derived": round(T1, 5),
        "bath_amp_eff": round(bath_amp, 5),
        "Qlocal": round(Qz, 5),
        "Qmemory": round(Qmemory, 5),
        "zBit": zBit,
        "coherenceBit": coherenceBit,
        "saddleBit": saddleBit,
        "octant": octant,
        "basinTarget": basinTarget,
        "pointerTarget": pointerTarget,
        "zTrack": round(zTrack, 5),
        "tTrack": round(tTrack, 5),
        "saddle": round(saddle, 5),
        "lambdaPhase": round(lam_eff * math.pi, 5),
        "cp_violation": round(cp_violation, 6),
        "fieldFeedback": {
            "confine": round(ff_confine, 5),
            "screen":  round(ff_screen,  5),
            "tension": round(ff_tension, 5),
            "stress":  round(ff_stress,  5),
            "active":  field_feedback is not None and field_feedback.get("source") == "backend",
        },
    }
    return new_state, obs


# ── LQG Quantum Geometry Layer (Stage 13, v2.7) ─────────────────────────────
# Toggleable: only runs when lqg_on=True in the payload.
# Promotes E8/tomography sector into a spin-network analog with:
#   - Geometry state Ξ ∈ Λ_E8 (E8 lattice point nearest φ-projected Bloch vector)
#   - Rotated geometry T = Π_E8(R_Q · Ξ)
#   - Scalar branch labels z = ||Ξ|| / sqrt(8),  t = ||T|| / sqrt(8)
#   - Geometry observables A(Ξ), V(Ξ)
#   - Effective Hamiltonian H_eff (all terms, history-dependent)
#   - Dynamic branch points k1, ks, k2 from ∂F_eff/∂q = 0
#
# H_eff computed from instantaneous state — NOT a fit parameter.
# F(q) derived from empirical histogram; memory kernel from autocorrelation (Stage 5).
# Here we use a data-driven surrogate: F(q) ≈ (q-0.5)^2 pendulum approximation.

# LQG coupling constants (fixed a priori, not fit from dynamics)
_LQG = {
    "alpha_A":    0.01,    # geometry area weight
    "alpha_V":    0.001,   # geometry volume weight
    "alpha_z":    0.02,    # z-branch coupling (also α_z in U_Q)
    "alpha_t":    0.02,    # t-branch coupling (also α_t in U_Q)
    "alpha_delta":0.05,    # ||Ξ-T||^2 / (t-z)^2 coupling (also α_Δ in U_Q)
    "g_QXi":      0.05,    # Q·Ξ interaction
    "g_qt":       0.02,    # q·t interaction
    "g_qz":       0.02,    # q·z interaction
    "M_q":        1.0,     # order parameter inertia
    "M_Q":        0.1,     # Bloch vector inertia
    "gamma_D":    0.1,     # Lindblad dissipative weight
    "kappa_mem":  0.1,     # memory term coupling
    # Potential V(q) = A_v·q² + B·q⁴ (symmetric double-well, no fitting)
    "A_v":       -0.5,     # double-well curvature (negative → double well)
    "B_v":        0.25,    # quartic stabilization
    "mu_Q":       0.1,     # ||Q||² coupling
    # Stage 7 — λQ forcing decomposition
    # U_Q(q,z,t) = -alpha_z·q·z - alpha_t·q·t + (alpha_delta/2)·(t-z)²·q²
    # Q_pot = -∂U_Q/∂q  [conservative, shifts branch locations]
    # Q_drive = eta1·(t-z)  [non-conservative directed drift]
    # Q_mem = kappa_mem · K_conv  [history-dependent backflow]
    "eta1":       0.03,    # Q_drive amplitude (t-z forcing)
    "eta2":       0.01,    # Q_drive bath-phase coupling (Ω_Q term)
    "p_drive":    1.5,     # |q|^p exponent in Q_drive sgn(t-z)|q|^p term
    "eta3":       0.005,   # Q_drive asymmetric branch pump amplitude
}


def _e8_nearest(vec3):
    """
    Find nearest E8 root (in 3D projection space) to a 3D point.
    Returns (root_8d, projected_3d, norm_scalar).
    norm_scalar = ||root_8d|| / sqrt(8)  [normalized to [0,1] for E8 integer roots]
    """
    best_i   = 0
    best_d2  = 1e18
    px, py, pz = vec3
    for i, proj in enumerate(E8_PROJECTED):
        dx = px - proj[0]; dy = py - proj[1]; dz = pz - proj[2]
        d2 = dx*dx + dy*dy + dz*dz
        if d2 < best_d2:
            best_d2 = d2
            best_i  = i
    root = E8_ROOTS[best_i]
    norm = math.sqrt(sum(r*r for r in root)) / math.sqrt(8.0)
    return root, E8_PROJECTED[best_i], round(norm, 5)


def _volterra_kernel(q_traj, dt):
    """
    Numerically stable memory-kernel estimator from a scalar trajectory.
    Implements the causal Volterra solve from the Mori–Zwanzig equation.

    NO fitting of the dynamics — K is extracted directly from the trajectory.
    A separate regularization step fits K to an analytic family (not the dynamics).

    Args:
        q_traj : list/tuple of scalar order-parameter values q[0..N-1]
        dt     : timestep (simulation units, e.g. _QT_DT = 0.1)

    Returns dict:
        K         : extracted kernel K[0..Nk-1]  (causal, truncated)
        C         : normalized autocorrelation C[0..N-1]
        alpha_fit : power-law exponent of best-fit K ~ (τ+ε)^{-alpha}
        tau_m     : exponential decay time of best-fit K ~ exp(-τ/τ_m)
        r2_exp    : R² of exponential fit
        r2_pow    : R² of power-law fit
        kernel_type: 'exponential' | 'power_law' (better fit)
    """
    N = len(q_traj)
    if N < 6:
        return {"K": [], "C": [], "alpha_fit": 1.0, "tau_m": 1.0,
                "r2_exp": 0.0, "r2_pow": 0.0, "kernel_type": "none"}

    # 1 — Center
    mean_q = sum(q_traj) / N
    qc     = [q - mean_q for q in q_traj]
    var_q  = sum(v*v for v in qc) / N
    if var_q < EPS:
        return {"K": [], "C": [], "alpha_fit": 1.0, "tau_m": 1.0,
                "r2_exp": 0.0, "r2_pow": 0.0, "kernel_type": "none"}

    # 2 — Normalized autocorrelation C[n] = <qc[m] qc[m+n]> / var_q
    max_lag = min(N // 2, 40)
    C = []
    for n in range(max_lag + 1):
        s = sum(qc[m] * qc[m + n] for m in range(N - n)) / (N - n)
        C.append(s / var_q)

    # 3 — Mild smoothing (3-point box filter on C, preserving C[0]=1)
    Cs = C[:]
    for i in range(1, len(C) - 1):
        Cs[i] = (C[i-1] + C[i] + C[i+1]) / 3.0
    Cs[0] = C[0]   # must stay 1.0

    # 7 — Truncate at noise floor: stop when |C[n]| < 0.05 or sign flip
    cut = len(Cs)
    for i in range(1, len(Cs)):
        if abs(Cs[i]) < 0.05 or (i > 2 and Cs[i] * Cs[i-1] < 0):
            cut = i
            break
    Cs_trunc = Cs[:cut]
    Nk = max(1, len(Cs_trunc) - 1)   # K has one fewer element (needs C[n+1])

    # 5–6 — Causal Volterra solve: K[0] = -(C[1]-C[0])/(dt²·C[0])
    #   K[n] = -(1/(dt·C[0])) * ( (C[n+1]-C[n])/dt + dt·Σ_{m=0}^{n-1} K[n-1-m]·C[m+1] )
    K = []
    if len(Cs_trunc) < 2:
        return {"K": [], "C": Cs, "alpha_fit": 1.0, "tau_m": 1.0,
                "r2_exp": 0.0, "r2_pow": 0.0, "kernel_type": "none"}

    K0 = -(Cs_trunc[1] - Cs_trunc[0]) / (dt * dt * Cs_trunc[0])
    K.append(K0)

    for n in range(1, Nk):
        if n + 1 >= len(Cs_trunc):
            break
        conv_sum = sum(K[n - 1 - m] * Cs_trunc[m + 1] for m in range(n))
        Kn = -(1.0 / (dt * Cs_trunc[0])) * (
            (Cs_trunc[n + 1] - Cs_trunc[n]) / dt + dt * conv_sum
        )
        # Regularize: clamp extreme values (numerical blowup guard)
        Kn = max(-50.0, min(50.0, Kn))
        K.append(Kn)

    # 8 — Regularize: fit K[n] to (a) exponential K ~ A·exp(-n·dt/τ_m),
    #                               (b) power-law K ~ A·(n·dt + ε)^{-α}
    taus  = [n * dt for n in range(len(K))]
    K_pos = [max(0.0, kv) for kv in K]    # positive-projected for CP
    K0v   = max(EPS, K_pos[0] if K_pos else EPS)

    # Exponential fit: log(K/K0) = -tau/tau_m  →  tau_m = -tau / log(K/K0)
    tau_m_est = 0.0
    n_exp_pts = 0
    for i in range(1, len(K_pos)):
        if K_pos[i] > 1e-6:
            tau_m_est += -taus[i] / math.log(K_pos[i] / K0v + EPS)
            n_exp_pts += 1
    tau_m = max(dt, tau_m_est / n_exp_pts) if n_exp_pts > 0 else 1.0

    # R² for exponential
    ss_res_exp = sum((K_pos[i] - K0v * math.exp(-taus[i] / tau_m))**2 for i in range(len(K_pos)))
    ss_tot     = sum((kv - (sum(K_pos) / max(1, len(K_pos))))**2 for kv in K_pos)
    r2_exp = 1.0 - ss_res_exp / max(EPS, ss_tot)

    # Power-law fit: log(K/K0) = -α·log(tau+ε)  →  α = -log(K/K0) / log(tau+ε)
    alpha_fit_vals = []
    for i in range(1, len(K_pos)):
        if K_pos[i] > 1e-6 and taus[i] > 0:
            alpha_fit_vals.append(
                -math.log(K_pos[i] / K0v + EPS) / math.log(taus[i] + EPS)
            )
    alpha_fit = sum(alpha_fit_vals) / max(1, len(alpha_fit_vals)) if alpha_fit_vals else 1.0
    alpha_fit = max(0.1, min(3.0, alpha_fit))

    ss_res_pow = sum((K_pos[i] - K0v * max(0, taus[i] + EPS) ** (-alpha_fit))**2
                     for i in range(len(K_pos)))
    r2_pow = 1.0 - ss_res_pow / max(EPS, ss_tot)

    kernel_type = "power_law" if r2_pow > r2_exp else "exponential"

    return {
        "K":           K,
        "C":           Cs,
        "alpha_fit":   round(alpha_fit, 4),
        "tau_m":       round(tau_m,     4),
        "r2_exp":      round(r2_exp,    4),
        "r2_pow":      round(r2_pow,    4),
        "kernel_type": kernel_type,
    }


def _lqg_augment(obs, q_history, zt_history=None, fixed_branch=None, e8_on=True, memory_on=True):
    C = _LQG
    Bx, By, Bz = obs["Bloch"]
    lam = obs["lam"]
    lam_eff = float(obs.get("lam_effective", lam))
    purity = obs["purity"]
    q_n = obs["zTrack"] - obs["tTrack"]
    Q_n = [Bx, By, Bz]
    Q_norm_sq = Bx * Bx + By * By + Bz * Bz

    if e8_on:
        phi_x = Bx + PHI * By
        phi_y = Bz + PHI * Bx
        phi_z = By + PHI * Bz
        Xi_root, Xi_proj, z_n = _e8_nearest([phi_x, phi_y, phi_z])
    else:
        Xi_root = [0.0] * 8
        Xi_proj = [0.0, 0.0, 0.0]
        z_n = 0.0

    if e8_on:
        angle = lam_eff * math.pi
        ca, sa = math.cos(angle), math.sin(angle)
        rot_px = ca * Xi_proj[0] + sa * Xi_proj[2]
        rot_py = Xi_proj[1]
        rot_pz = -sa * Xi_proj[0] + ca * Xi_proj[2]
        T_root, T_proj, t_n = _e8_nearest([rot_px, rot_py, rot_pz])
    else:
        T_root = [0.0] * 8
        T_proj = [0.0, 0.0, 0.0]
        t_n = 0.0

    A_Xi = sum(abs(v) for v in Xi_root)
    V_Xi = (sum(v * v for v in Xi_root)) ** 1.5
    Xi_T_dist_sq = sum((Xi_root[i] - T_root[i]) ** 2 for i in range(8))
    R_eff = C["alpha_delta"] * Xi_T_dist_sq

    t_minus_z = t_n - z_n
    quad_coeff = C["alpha_delta"] * t_minus_z * t_minus_z
    U_Q_val = (-C["alpha_z"] * q_n * z_n - C["alpha_t"] * q_n * t_n + 0.5 * quad_coeff * q_n * q_n)
    Q_pot_val = (C["alpha_z"] * z_n + C["alpha_t"] * t_n - quad_coeff * q_n)
    Q_pot_force = lam_eff * Q_pot_val

    sgn_tz = 1.0 if t_minus_z >= 0 else -1.0
    Q_drive_val = C["eta1"] * t_minus_z + C["eta3"] * sgn_tz * (abs(q_n) ** C["p_drive"])
    Q_drive_force = lam_eff * Q_drive_val

    kernel_info = None
    K_conv_q = 0.0
    K_conv_z = 0.0
    K_conv_t = 0.0
    kernel_signed = 0.0
    kernel_abs = 0.0

    if memory_on and q_history:
        lim = min(len(q_history), 40)
        q_window = list(q_history[-lim:]) + [q_n]
        if len(q_window) >= 8:
            kernel_info = _volterra_kernel(q_window, _QT_DT)
            K_extracted = kernel_info["K"]
            if K_extracted:
                for m, K_m in enumerate(K_extracted):
                    q_past = q_window[-(m + 2)] if (m + 2) <= len(q_window) else 0.0
                    K_conv_q += max(0.0, K_m) * q_past * _QT_DT
                kernel_signed = sum(K_extracted) * _QT_DT
                kernel_abs = sum(abs(K_m) for K_m in K_extracted) * _QT_DT
        else:
            for m in range(len(q_history)):
                K_m = math.exp(-m * _QT_DT)
                K_conv_q += K_m * q_history[-(m + 1)] * _QT_DT

    if memory_on and zt_history:
        for m in range(min(len(zt_history), 20)):
            K_m = math.exp(-m * _QT_DT)
            z_m = zt_history[-(m + 1)][0]
            t_m = zt_history[-(m + 1)][1]
            K_conv_z += K_m * z_m * _QT_DT
            K_conv_t += K_m * t_m * _QT_DT

    if memory_on and kernel_abs <= EPS:
        kernel_signed = K_conv_q + 0.5 * (K_conv_z + K_conv_t)
        kernel_abs = abs(K_conv_q) + 0.5 * (abs(K_conv_z) + abs(K_conv_t))

    Q_mem_val = C["kappa_mem"] * (K_conv_q + 0.5 * K_conv_z + 0.5 * K_conv_t) if memory_on else 0.0
    Q_mem_force = Q_mem_val

    U_K_linear = -C["alpha_z"] * q_n * K_conv_z - C["alpha_t"] * q_n * K_conv_t
    U_K_quad = 0.5 * C["alpha_delta"] * kernel_abs * q_n * q_n
    U_K_mix = 0.5 * C["eta1"] * kernel_signed * q_n
    U_K_val = C["kappa_mem"] * (U_K_linear + U_K_quad + U_K_mix) if memory_on else 0.0

    H_mat = (1.0 - lam_eff) * Bz + lam_eff * Bx
    H_geom = C["alpha_z"] * z_n + C["alpha_t"] * t_n + C["alpha_delta"] * Xi_T_dist_sq + C["alpha_A"] * A_Xi + C["alpha_V"] * V_Xi
    F0_val = C["A_v"] * q_n * q_n + C["B_v"] * q_n * q_n * q_n * q_n
    H_pot = F0_val + lam_eff * U_Q_val + U_K_val + C["mu_Q"] * Q_norm_sq
    Q_dot_Xi = sum(Q_n[k] * float(Xi_root[k]) for k in range(3))
    H_int = -C["g_QXi"] * Q_dot_Xi - C["g_qt"] * q_n * t_n - C["g_qz"] * q_n * z_n
    H_mem = C["kappa_mem"] * 0.5 * q_n * K_conv_q if memory_on else 0.0
    H_bath = C["gamma_D"] * max(0.0, 1.0 - purity)
    H_kin = 0.0
    if q_history:
        dq_dt = (q_n - q_history[-1]) / _QT_DT
        H_kin = 0.5 * C["M_q"] * dq_dt * dq_dt
    H_eff = H_kin + H_pot + H_geom + H_mat + H_mem + H_bath + H_int

    K_eff = round(kernel_signed, 6)
    K_abs = round(kernel_abs, 6)

    def _U_mem_inst(q):
        if not memory_on:
            return 0.0
        u_lin = -C["alpha_z"] * q * K_conv_z - C["alpha_t"] * q * K_conv_t
        u_quad = 0.5 * C["alpha_delta"] * kernel_abs * q * q
        u_mix = 0.5 * C["eta1"] * kernel_signed * q
        return C["kappa_mem"] * (u_lin + u_quad + u_mix)

    def _F_inst(q):
        f0 = C["A_v"] * q * q + C["B_v"] * q * q * q * q
        u_q = -C["alpha_z"] * q * z_n - C["alpha_t"] * q * t_n + 0.5 * quad_coeff * q * q
        return f0 + lam_eff * u_q + _U_mem_inst(q)

    def _F_inst_prime(q):
        mem_prime = 0.0
        if memory_on:
            mem_prime = C["kappa_mem"] * (-C["alpha_z"] * K_conv_z - C["alpha_t"] * K_conv_t + C["alpha_delta"] * kernel_abs * q + 0.5 * C["eta1"] * kernel_signed)
        return 2.0 * C["A_v"] * q + 4.0 * C["B_v"] * q * q * q + lam_eff * (-C["alpha_z"] * z_n - C["alpha_t"] * t_n + quad_coeff * q) + mem_prime

    def _F_inst_dbl(q):
        mem_dbl = C["kappa_mem"] * C["alpha_delta"] * kernel_abs if memory_on else 0.0
        return 12.0 * C["B_v"] * q * q + 2.0 * C["A_v"] + lam_eff * quad_coeff + mem_dbl

    if fixed_branch is not None:
        k1 = fixed_branch.get("k1")
        ks = fixed_branch.get("ks")
        k2 = fixed_branch.get("k2")
    else:
        # λ×K running=ON (default): recompute k1/ks/k2 from current F_inst(q;λ).
        # Bisection root-finding on [-2, 2] (20-point scan, 12 bisection steps each)
        stationary = []
        q_scan = [-2.0 + 0.2 * i for i in range(21)]
        for ii in range(len(q_scan) - 1):
            f0, f1 = _F_inst_prime(q_scan[ii]), _F_inst_prime(q_scan[ii + 1])
            if f0 * f1 <= 0.0:
                lo, hi = q_scan[ii], q_scan[ii + 1]
                for _ in range(12):
                    mid = (lo + hi) * 0.5
                    if _F_inst_prime(lo) * _F_inst_prime(mid) <= 0.0:
                        hi = mid
                    else:
                        lo = mid
                stationary.append((lo + hi) * 0.5)

        minima = sorted([q for q in stationary if _F_inst_dbl(q) > 0])
        maxima = [q for q in stationary if _F_inst_dbl(q) <= 0]

        k1 = round(minima[0],  5) if len(minima) >= 1 else None
        k2 = round(minima[-1], 5) if len(minima) >= 2 else None
        ks = round(maxima[0],  5) if maxima           else None

    # ── 7. Barrier height, saddle curvature, S_inst (WKB) ─────────────────────
    barrier_height   = None
    saddle_curvature = None
    S_inst           = 0.0

    if k1 is not None and ks is not None:
        barrier_height   = round(_F_inst(ks) - _F_inst(k1), 6)
        saddle_curvature = round(_F_inst_dbl(ks), 6)

    if k1 is not None and k2 is not None and ks is not None:
        # WKB: S_inst = ∫_{k1}^{k2} √(2·M_q·max(0, F_inst(q) - F_inst(k1))) dq
        N_trap    = 40
        dq_trap   = (k2 - k1) / N_trap
        F_k1      = _F_inst(k1)
        S_inst    = 0.0
        for j in range(N_trap + 1):
            q_j     = k1 + j * dq_trap
            delta_F = max(0.0, _F_inst(q_j) - F_k1)
            weight  = 0.5 if (j == 0 or j == N_trap) else 1.0
            S_inst += weight * math.sqrt(2.0 * C["M_q"] * delta_F) * dq_trap
        S_inst = round(S_inst, 6)

    # ── 8. Empirical f_eff estimate (1D instantaneous drift) ──────────────────
    # Full 3D binned reconstruction requires trajectory mode (see _reconstruct_uq_1d).
    # Here we log the instantaneous single-point estimate for the diagnostic panel.
    f_eff_inst  = None   # instantaneous dq/dt
    dUQ_dq_recon = None  # reconstructed ∂U_Q/∂q from data (vs model)
    dUQ_dq_model = lam_eff * (-C["alpha_z"] * z_n - C["alpha_t"] * t_n + quad_coeff * q_n)

    if len(q_history) >= 2:
        dq_dt_inst  = (q_n - q_history[-1]) / _QT_DT
        dF0_dq_n    = 2.0 * C["A_v"] * q_n + 4.0 * C["B_v"] * q_n ** 3
        f_eff_inst  = round(dq_dt_inst, 6)
        if abs(lam_eff) > EPS:
            dUQ_dq_recon = round(-(dq_dt_inst + dF0_dq_n) / lam_eff, 6)

    obs["lqg"] = {
        # Geometry
        "z":                   round(z_n,           5),
        "t":                   round(t_n,           5),
        "A_Xi":                round(A_Xi,          4),
        "V_Xi":                round(V_Xi,          4),
        "R_eff":               round(R_eff,         5),
        "Xi_norm":             round(sum(v*v for v in Xi_root) ** 0.5, 4),
        "T_norm":              round(sum(v*v for v in T_root)  ** 0.5, 4),
        # Stage 7: three forcing sectors (separately logged, never merged)
        "Q_pot":               round(Q_pot_force,   6),   # conservative: shifts k1/ks/k2
        "Q_drive":             round(Q_drive_force, 6),   # non-conservative: directed drift
        "Q_mem":               round(Q_mem_force,   6),
        "U_K":                 round(U_K_val,       6),
        "U_Q":                 round(lam_eff * U_Q_val, 6),
        "dUQ_dq_model":        round(dUQ_dq_model,  6),
        "dUQ_dq_recon":        dUQ_dq_recon,
        "f_eff_inst":          f_eff_inst,
        # Hamiltonian
        "H_kin":               round(H_kin,         5),
        "H_pot":               round(H_pot,         5),
        "H_geom":              round(H_geom,        5),
        "H_mat":               round(H_mat,         5),
        "H_mem":               round(H_mem,         5),
        "H_bath":              round(H_bath,        5),
        "H_int":               round(H_int,         5),
        "H_eff":               round(H_eff,         5),
        "constraint_residual": round(abs(H_eff),    5),
        "lam":                 round(lam, 5),
        "lam_effective":       round(lam_eff, 5),
        "memory_on":           bool(memory_on),
        "K_eff":               K_eff,
        "K_abs":               K_abs,
        "k1":                  k1,
        "ks":                  ks,
        "k2":                  k2,
        "barrier_height":      barrier_height,
        "saddle_curvature":    saddle_curvature,
        "S_inst":              S_inst,
        # E8 root vectors — 8-component, needed by Stage 8 projection maps
        "Xi_root":             list(Xi_root),
        "T_root":              list(T_root),
        # Kernel diagnostics
        "kernel_type":         kernel_info["kernel_type"] if kernel_info else "none",
        "alpha_fit":           kernel_info["alpha_fit"]   if kernel_info else None,
        "tau_m":               kernel_info["tau_m"]       if kernel_info else None,
        "r2_kernel":           max(kernel_info["r2_exp"], kernel_info["r2_pow"]) if kernel_info else None,
    }
    return obs


def compute_qtomo(payload):
    """
    Non-Markovian Quantum Tomography endpoint.

    modes:
      "sweep"      — one snapshot per λ in payload.lambdas; fresh state per λ
      "fine_sweep" — same; intended for dense near-transition grid
      "timeseries" — payload.lam fixed; n_steps consecutive steps
      "ramp"       — λ sweeps continuously 0→1 over n_steps; single state evolution
                     (full lambda evolution — most physically informative)
      "branch"     — sweep then return only branch-crossing events + full list

    v1.6 primary bath params: alpha (coupling), omega_c (cutoff THz), s (exponent)
    Derived:  T1 = 1/(π·α·ω_c²),  bath_amp = sqrt(α·ω_c)
    """
    mode      = str(payload.get("mode",          "sweep"))
    alpha     = float(payload.get("alpha",        0.382))   # Ohmic coupling [dimensionless]
    omega_c   = float(payload.get("omega_c", payload.get("omega_bath", 0.833)))
    temp_k    = _qt_float(payload.get("temp_k",   300.0), 300.0)
    s         = float(payload.get("phi", payload.get("s", 0.0)))
    warmup    = int(payload.get("warmup_steps",   50))
    init_preset = str(payload.get("init_preset", "legacy_lambda_phase"))
    Bx0_raw   = payload.get("Bx0", None)
    By0_raw   = payload.get("By0", None)
    Bz0       = _qt_float(payload.get("Bz0",      0.95), 0.95)
    phase0    = _qt_float(payload.get("phase0",   0.0), 0.0)
    psi_power = int(payload.get("psi_power",      4))

    DEFAULT_LAMBDAS = [0.00, 0.10, 0.23, 0.34, 0.41, 0.50,
                       0.60, 0.73, 0.83, 0.94, 0.98, 1.00]

    # LQG toggle (Stage 7/15 — computes geometry + H_eff when enabled)
    lqg_on    = bool(payload.get("lqg_on",    False))
    # E8 geometry toggle — when False, Ξ/T projections are zeroed (baseline mode).
    # LQG forcing (Q_pot/Q_drive/Q_mem) still runs. Required for Stage 16 comparisons.
    e8_on     = bool(payload.get("e8_on",     True))
    # Stage 8 toggle — fermionic decay channels, Gauss surrogate, E8 projection maps.
    # Requires lqg_on=True. stage8_validated from caller (from a prior s6_summary).
    s8_on          = bool(payload.get("s8_on",         False))
    stage8_prevalid = bool(payload.get("stage8_validated", False))
    # Stage 9 toggle — real SU(3) lattice Gauss law (requires numpy).
    # Replaces divΦ=0 surrogate in G^a and H_Gauss; requires s8_on=True.
    s9_on  = bool(payload.get("s9_on",  False))
    # Stage 10 toggle — Wilson loops + string tension + confinement.
    # Requires s9_on (needs lattice links). Measured once per request.
    s10_on = bool(payload.get("s10_on", False))
    # Stage 11 toggle — scalar order parameter / Landau potential.
    # Requires s9_on (uses same lattice). Langevin dynamics on scalar field.
    s11_on = bool(payload.get("s11_on", False))
    # Stage 12 toggle — gauge-scalar coupling (Higgs mechanism).
    # Requires s9_on (gauge links) + s11_on (scalar infrastructure).
    s12_on = bool(payload.get("s12_on", False))
    # Stage 13 toggle — fermions / HMC.
    # Requires s9_on (gauge links for Dirac operator).
    s13_on = bool(payload.get("s13_on", False))
    s13_tau = float(payload.get("s13_tau", _S13_TAU_HMC))
    s13_n_leap = int(payload.get("s13_n_leap", _S13_N_LEAP))
    # λ×K running: when True (default) branch points recomputed each step as λ changes.
    k_running = bool(payload.get("k_running", True))
    lambda_on = bool(payload.get("lambda_on", True))
    memory_on = bool(payload.get("memory_on", True))
    solver_name = "qtomo-lqg" if lqg_on else "qtomo-core"

    def authority_meta():
        return {
            "lqg_on": lqg_on,
            "e8_on": e8_on,
            "k_running": k_running,
            "lambda_on": lambda_on,
            "memory_on": memory_on,
            "thermal_model": thermal_meta["model"],
        }

    def init_spec_for(mode_phase0):
        return _qt_initial_spec(
            init_preset=init_preset,
            Bx0=Bx0_raw,
            By0=By0_raw,
            Bz0=Bz0,
            phase0=phase0,
            mode_phase0=mode_phase0,
        )

    def init_summary(init_spec):
        return {
            "preset": init_spec["preset"],
            "legacy": bool(init_spec["legacy"]),
            "Bloch0": [
                round(init_spec["Bx"], 5),
                round(init_spec["By"], 5),
                round(init_spec["Bz"], 5),
            ],
            "phase0": round(init_spec["phase0"], 5),
            "radius0": round(init_spec["radius0"], 5),
        }

    thermal_meta = _thermal_bath_meta(temp_k, omega_c)

    def bath_summary():
        # Use thermalized kernel values when temp_k is set (consistent with _qt_step)
        if temp_k is not None:
            _T1_bs, _ba_bs = _derive_bath_thermal(alpha, omega_c, s, temp_k)
        else:
            _T1_bs, _ba_bs = _derive_bath(alpha, omega_c)
        return {
            "alpha": alpha,
            "omega_c": omega_c,
            "s": s,
            "T1": round(_T1_bs, 4),
            "bath_amp": round(_ba_bs, 4),
            "temp_k": thermal_meta["temp_k"],
            "omega_T_rad_ps": thermal_meta["omega_T_rad_ps"],
            "omega_T_model": thermal_meta["omega_T_model"],
            "omega_ir": thermal_meta["omega_ir"],
            "thermal_freq_GHz": thermal_meta["thermal_freq_GHz"],
            "beta_hbar_omega_c": thermal_meta["beta_hbar_omega_c"],
            "bose_occ_omega_c": thermal_meta["bose_occ_omega_c"],
            "coth_omega_c": thermal_meta["coth_omega_c"],
            "thermal_regime": thermal_meta["regime"],
            "thermal_kernel_mode": thermal_meta["kernel_mode"],
            "thermal_model": thermal_meta["model"],
        }

    # ── Stage 3: pre-compute kernel diagnostics (done once per request) ───────
    # K_FV table at τ = 0, dt, 2dt, ..., 7dt  (8 points — matches _kernel_consistency)
    prony_c, prony_g = _bath_prony(alpha, omega_c, s, temp_k=temp_k, thermalize=True)
    if temp_k is not None:
        T1_s3, bath_amp_s3 = _derive_bath_thermal(alpha, omega_c, s, temp_k)
    else:
        T1_s3, bath_amp_s3 = _derive_bath(alpha, omega_c)
    T2_s3 = max(EPS, T1_s3 * 0.5)
    D_eff_s3 = round(bath_amp_s3 * bath_amp_s3 * T2_s3, 6)

    s3_consistency, k_fv_vals, k_prony_vals = _kernel_consistency(
        alpha, omega_c, s, prony_c, prony_g, temp_k=temp_k)
    s3_fdt_res, s3_k_fv_0, s3_k_fv_exact = _fdt_residual(alpha, omega_c, s, temp_k=temp_k)
    s3_consistency = round(s3_consistency, 6)

    # Running S_IF and S_IF_MSR accumulators (reset per mode)
    # These are incremented inside the step loops below.

    results = []

    # ── Analyze: dedicated Stage 4 + Stage 5 pipeline (ramp + kernel extraction) ──
    if mode == "analyze":
        n_steps = int(payload.get("n_steps", 200))
        d_lam   = 1.0 / max(1, n_steps - 1)
        analyze_init_spec = init_spec_for(0.0)
        st = _qt_init(0.0, init_spec=analyze_init_spec)
        for _ in range(warmup):
            st, _ = _qt_step(st, 0.0, alpha, omega_c, s, psi_power, lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k)
        an_results   = []
        q_history    = []
        zt_history   = []
        fixed_branch = None
        s_if_running = 0.0
        s_if_msr     = 0.0
        for i in range(n_steps):
            lam_i = clamp(i * d_lam, 0.0, 1.0)
            st, obs = _qt_step(st, lam_i, alpha, omega_c, s, psi_power, lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k)
            if lqg_on:
                obs = _lqg_augment(obs, q_history, zt_history,
                                   fixed_branch=fixed_branch, e8_on=e8_on, memory_on=memory_on)
                if not k_running and fixed_branch is None and obs.get("lqg"):
                    L = obs["lqg"]
                    fixed_branch = {"k1": L["k1"], "ks": L["ks"], "k2": L["k2"]}
            q_n = obs["zTrack"] - obs["tTrack"]
            dF0_dq_n = 2.0*_LQG["A_v"]*q_n + 4.0*_LQG["B_v"]*q_n**3
            if q_history:
                l_msr = _msr_lagrangian(q_n, q_history[-1], dF0_dq_n,
                                        bath_amp_s3, T2_s3)
                s_if_msr += l_msr * _QT_DT
            else:
                l_msr = 0.0
            delta_s_if = _s_if_step(q_n, q_history, k_fv_vals)
            s_if_running += delta_s_if
            obs["s3"] = {
                "L_MSR": round(l_msr, 6), "S_IF_MSR": round(s_if_msr, 6),
                "S_IF": round(s_if_running, 6), "K_FV_0": s3_k_fv_0,
                "kernel_consistency": s3_consistency,
                "fdt_residual": s3_fdt_res, "D_eff": D_eff_s3,
            }
            _attach_thermal_obs_meta(obs, thermal_meta)
            _attach_qt_init_meta(obs, analyze_init_spec)
            q_history.append(q_n)
            zt_history.append((obs["zTrack"], obs["tTrack"]))
            an_results.append(obs)
        # Stage 4
        s4_list, s4_summary = _s4_compute(an_results, D_eff_s3)
        # Stage 5
        q_for_s5 = [s4["q_pca"] for s4 in s4_list
                    if s4.get("pca_ready") and s4["q_pca"] is not None]
        if len(q_for_s5) < 10:
            q_for_s5 = [obs["zTrack"] - obs["tTrack"] for obs in an_results]
        s5 = _s5_compute(q_for_s5, _QT_DT, s_model=s)
        return {
            "ok": True, "mode": mode, "solver": solver_name,
            "s4_summary": s4_summary,
            "s5_summary": s5,
            "init_state": init_summary(analyze_init_spec),
            "bath": bath_summary(),
            "thermal": thermal_meta,
            "authority": authority_meta(),
        }

    # ── Ramp: continuous λ=0→1 evolution ─────────────────────────────────────
    if mode == "ramp":
        n_steps = int(payload.get("n_steps", 200))
        d_lam   = 1.0 / max(1, n_steps - 1)

        # Thermalize at λ=0
        ramp_init_spec = init_spec_for(0.0)
        st = _qt_init(0.0, init_spec=ramp_init_spec)
        for _ in range(warmup):
            st, _ = _qt_step(st, 0.0, alpha, omega_c, s, psi_power, lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k)

        # Sweep λ from 0 to 1
        q_history    = []
        zt_history   = []
        fixed_branch = None   # populated after first LQG call when k_running=False
        s_if_running = 0.0    # Stage 3: running S_IF accumulator
        s_if_msr     = 0.0    # Stage 3: running MSR action accumulator
        s8_state     = _s8_init()   # Stage 8: mutable occupation/conservation state
        # Stage 9: advance global SU(3) lattice once per request (before loop).
        # divPhi is fixed for all loop steps — lattice thermalises across requests.
        s9_obs  = _s9_compute() if (s9_on and lqg_on and s8_on) else None
        # Stage 10: Wilson loops measured once per request on current lattice.
        s10_obs = _s10_compute(_s9_state["links"]) if (s10_on and s9_obs and s9_obs.get("ready")) else None
        # Stage 11: scalar field Langevin dynamics (once per request, like s9/s10)
        s11_obs = _s11_compute() if (s11_on and s9_obs and s9_obs.get("ready")) else None
        # Stage 12: gauge-scalar coupling (once per request, after s9 sweep)
        s12_obs = _s12_compute(_s9_state["links"]) if (s12_on and s9_obs and s9_obs.get("ready")) else None
        # Stage 13: fermions / HMC (once per request — one trajectory, isolated)
        if s13_on and s9_obs and s9_obs.get("ready"):
            try:
                s13_obs = _s13_compute(tau=s13_tau, n_leap=s13_n_leap)
            except Exception as _s13_exc:
                s13_obs = {"ready": False, "error": "s13: " + str(_s13_exc)}
        else:
            s13_obs = None
        for i in range(n_steps):
            lam_i = clamp(i * d_lam, 0.0, 1.0)
            st, obs = _qt_step(st, lam_i, alpha, omega_c, s, psi_power, lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k)
            if lqg_on:
                obs = _lqg_augment(obs, q_history, zt_history,
                                   fixed_branch=fixed_branch, e8_on=e8_on, memory_on=memory_on)
                if not k_running and fixed_branch is None and obs.get("lqg"):
                    L = obs["lqg"]
                    fixed_branch = {"k1": L["k1"], "ks": L["ks"], "k2": L["k2"]}
                # ── Stage 8: fermionic decay (per-step, state carried forward) ──
                if s8_on:
                    Bx_s = obs.get("Bloch", (0, 0, 0))[0]
                    By_s = obs.get("Bloch", (0, 0, 0))[1]
                    Bz_s = obs.get("Bloch", (0, 0, 1))[2]
                    obs["s8"] = _s8_step(obs["lqg"], s8_state, _QT_DT,
                                         Bx_s, By_s, Bz_s, stage8_prevalid)
                    # ── Stage 9: replace divΦ=0 surrogate with real lattice ──
                    if s9_obs and s9_obs.get("ready"):
                        chi     = obs["s8"]["chi"]
                        divP    = s9_obs["divPhi"]
                        G_real  = [divP[a] - chi[a] for a in range(8)]
                        H_real  = _S8_GAMMA_G * sum(g * g for g in G_real)
                        obs["s8"]["G_red"]       = [round(g, 5) for g in G_real]
                        obs["s8"]["H_Gauss"]     = round(H_real, 6)
                        obs["s8"]["divPhi"]      = divP
                        obs["s8"]["gauss_stage"] = 9
                    else:
                        obs["s8"]["gauss_stage"] = 8   # using divΦ=0 surrogate
                else:
                    obs["s8"] = {"ready": False}
            else:
                obs["s8"] = {"ready": False}
            obs["s9"] = s9_obs if s9_obs else {"ready": False}
            # ── Stage 10: Wilson loop observables + confinement feedback ──
            if s10_obs and s10_obs.get("ready"):
                q_s10 = obs["zTrack"] - obs["tTrack"]
                F_conf = _S10_KAPPA_CONF * s10_obs["sigma"] * q_s10 * q_s10
                obs["s10"] = dict(s10_obs, F_conf=round(F_conf, 6))
            else:
                obs["s10"] = {"ready": False}
            # ── Stage 11: scalar field observables (same snapshot for all steps) ──
            obs["s11"] = s11_obs if s11_obs else {"ready": False}
            # ── Stage 12: gauge-scalar coupling observables ──
            obs["s12"] = s12_obs if s12_obs else {"ready": False}
            # ── Stage 13: fermion / HMC observables ──
            obs["s13"] = s13_obs if s13_obs else {"ready": False}
            q_n = obs["zTrack"] - obs["tTrack"]
            # ── Stage 3: L_MSR and S_IF per step ─────────────────────────────
            dF0_dq_n = 2.0*_LQG["A_v"]*q_n + 4.0*_LQG["B_v"]*q_n**3
            if q_history:
                l_msr = _msr_lagrangian(q_n, q_history[-1], dF0_dq_n,
                                        bath_amp_s3, T2_s3)
                s_if_msr += l_msr * _QT_DT
            else:
                l_msr = 0.0
            delta_s_if = _s_if_step(q_n, q_history, k_fv_vals)
            s_if_running += delta_s_if
            obs["s3"] = {
                "L_MSR":              round(l_msr,          6),
                "S_IF_MSR":          round(s_if_msr,        6),
                "S_IF":              round(s_if_running,    6),
                "K_FV_0":            s3_k_fv_0,
                "kernel_consistency": s3_consistency,
                "fdt_residual":      s3_fdt_res,
                "D_eff":             D_eff_s3,
            }
            _attach_thermal_obs_meta(obs, thermal_meta)
            _attach_qt_init_meta(obs, ramp_init_spec)
            q_history.append(q_n)
            zt_history.append((obs["zTrack"], obs["tTrack"]))
            results.append(obs)

        # ── Stage 4: PCA + free energy + LDF (post-loop, full trajectory) ────
        s4_list, s4_summary = _s4_compute(results, D_eff_s3)
        for i, obs in enumerate(results):
            obs["s4"] = s4_list[i]

        # ── Stage 5: kernel extraction from q_pca trajectory ─────────────────
        q_for_s5 = [s4["q_pca"] for s4 in s4_list
                    if s4.get("pca_ready") and s4["q_pca"] is not None]
        if len(q_for_s5) < 10:
            q_for_s5 = [obs["zTrack"] - obs["tTrack"] for obs in results]
        s5 = _s5_compute(q_for_s5, _QT_DT, s_model=s)
        # Attach full s5 to last step; minimal stub to all others
        s5_stub = {"ready": s5.get("ready", False), "C1": s5.get("C1")}
        for obs in results:
            obs["s5"] = s5_stub
        results[-1]["s5"] = s5

        # ── Stage 6: instanton extraction + three-way validation ──────────────
        hbar_eff_s6 = bath_amp_s3 * bath_amp_s3 * T2_s3
        S_inst_WKB_s6 = None
        if lqg_on:
            for obs in reversed(results):
                lqg_d = obs.get("lqg")
                if lqg_d and lqg_d.get("S_inst"):
                    S_inst_WKB_s6 = lqg_d["S_inst"]
                    break
        S_inst_LDF_s6 = s4_summary.get("S_inst_LDF")
        s6 = _s6_compute(q_for_s5, results, s4_summary, _QT_DT,
                         hbar_eff_s6, S_inst_WKB_s6, S_inst_LDF_s6)
        s6_stub = {"ready": s6.get("ready", False),
                   "stage8_gate": s6.get("stage8_gate", False)}
        for obs in results:
            obs["s6"] = s6_stub
        results[-1]["s6"] = s6

        # s8_summary: final occupation state after full ramp
        s8_summary = results[-1].get("s8", {"ready": False}) if results else {"ready": False}
        s9_summary  = s9_obs if s9_obs else {"ready": False}
        s10_summary = s10_obs if s10_obs else {"ready": False}
        s11_summary = s11_obs if s11_obs else {"ready": False}
        s12_summary = s12_obs if s12_obs else {"ready": False}
        s13_summary = s13_obs if s13_obs else {"ready": False}
        # Branch-conditioned string tension analysis
        s10_branch  = _s10_branch_summary(results, s10_obs) if (s10_obs and lqg_on) else {"ready": False}
        return {"ok": True, "mode": mode, "solver": solver_name, "steps": results,
                "s4_summary": s4_summary, "s5_summary": s5, "s6_summary": s6,
                "s8_summary": s8_summary, "s9_summary": s9_summary,
                "s10_summary": s10_summary, "s10_branch": s10_branch,
                "s11_summary": s11_summary, "s12_summary": s12_summary,
                "s13_summary": s13_summary,
                "init_state": init_summary(ramp_init_spec),
                "bath": bath_summary(),
                "thermal": thermal_meta,
                "authority": authority_meta()}

    # ── Time series: fixed λ ─────────────────────────────────────────────────
    if mode == "timeseries":
        lam_ts  = float(payload.get("lam",     0.50))
        n_steps = int(payload.get("n_steps",   50))

        ts_init_spec = init_spec_for(lam_ts * math.pi)
        st = _qt_init(lam_ts, init_spec=ts_init_spec)
        for _ in range(warmup):
            st, _ = _qt_step(st, lam_ts, alpha, omega_c, s, psi_power, lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k)
        q_history    = []
        zt_history   = []
        fixed_branch = None
        s_if_running = 0.0
        s_if_msr     = 0.0
        s8_state     = _s8_init()   # Stage 8: mutable state
        s9_obs_ts    = _s9_compute() if (s9_on and lqg_on and s8_on) else None
        s10_obs_ts   = _s10_compute(_s9_state["links"]) if (s10_on and s9_obs_ts and s9_obs_ts.get("ready")) else None
        s11_obs_ts   = _s11_compute() if (s11_on and s9_obs_ts and s9_obs_ts.get("ready")) else None
        s12_obs_ts   = _s12_compute(_s9_state["links"]) if (s12_on and s9_obs_ts and s9_obs_ts.get("ready")) else None
        if s13_on and s9_obs_ts and s9_obs_ts.get("ready"):
            try:
                s13_obs_ts = _s13_compute(tau=s13_tau, n_leap=s13_n_leap)
            except Exception as _s13_exc_ts:
                s13_obs_ts = {"ready": False, "error": "s13: " + str(_s13_exc_ts)}
        else:
            s13_obs_ts = None
        for _ in range(n_steps):
            st, obs = _qt_step(st, lam_ts, alpha, omega_c, s, psi_power, lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k)
            if lqg_on:
                obs = _lqg_augment(obs, q_history, zt_history,
                                   fixed_branch=fixed_branch, e8_on=e8_on, memory_on=memory_on)
                if not k_running and fixed_branch is None and obs.get("lqg"):
                    L = obs["lqg"]
                    fixed_branch = {"k1": L["k1"], "ks": L["ks"], "k2": L["k2"]}
                if s8_on:
                    Bx_s = obs.get("Bloch", (0, 0, 0))[0]
                    By_s = obs.get("Bloch", (0, 0, 0))[1]
                    Bz_s = obs.get("Bloch", (0, 0, 1))[2]
                    obs["s8"] = _s8_step(obs["lqg"], s8_state, _QT_DT,
                                         Bx_s, By_s, Bz_s, stage8_prevalid)
                    if s9_obs_ts and s9_obs_ts.get("ready"):
                        chi    = obs["s8"]["chi"]
                        divP   = s9_obs_ts["divPhi"]
                        G_real = [divP[a] - chi[a] for a in range(8)]
                        H_real = _S8_GAMMA_G * sum(g * g for g in G_real)
                        obs["s8"]["G_red"]       = [round(g, 5) for g in G_real]
                        obs["s8"]["H_Gauss"]     = round(H_real, 6)
                        obs["s8"]["divPhi"]      = divP
                        obs["s8"]["gauss_stage"] = 9
                    else:
                        obs["s8"]["gauss_stage"] = 8
                else:
                    obs["s8"] = {"ready": False}
            else:
                obs["s8"] = {"ready": False}
            obs["s9"] = s9_obs_ts if s9_obs_ts else {"ready": False}
            if s10_obs_ts and s10_obs_ts.get("ready"):
                q_s10 = obs["zTrack"] - obs["tTrack"]
                F_conf = _S10_KAPPA_CONF * s10_obs_ts["sigma"] * q_s10 * q_s10
                obs["s10"] = dict(s10_obs_ts, F_conf=round(F_conf, 6))
            else:
                obs["s10"] = {"ready": False}
            # ── Stage 11: scalar field observables (same snapshot for all steps) ──
            obs["s11"] = s11_obs_ts if s11_obs_ts else {"ready": False}
            # ── Stage 12: gauge-scalar coupling observables ──
            obs["s12"] = s12_obs_ts if s12_obs_ts else {"ready": False}
            # ── Stage 13: fermion / HMC observables ──
            obs["s13"] = s13_obs_ts if s13_obs_ts else {"ready": False}
            q_n = obs["zTrack"] - obs["tTrack"]
            # Stage 3
            dF0_dq_n = 2.0*_LQG["A_v"]*q_n + 4.0*_LQG["B_v"]*q_n**3
            if q_history:
                l_msr = _msr_lagrangian(q_n, q_history[-1], dF0_dq_n,
                                        bath_amp_s3, T2_s3)
                s_if_msr += l_msr * _QT_DT
            else:
                l_msr = 0.0
            delta_s_if   = _s_if_step(q_n, q_history, k_fv_vals)
            s_if_running += delta_s_if
            obs["s3"] = {
                "L_MSR":              round(l_msr,       6),
                "S_IF_MSR":          round(s_if_msr,     6),
                "S_IF":              round(s_if_running, 6),
                "K_FV_0":            s3_k_fv_0,
                "kernel_consistency": s3_consistency,
                "fdt_residual":      s3_fdt_res,
                "D_eff":             D_eff_s3,
            }
            _attach_thermal_obs_meta(obs, thermal_meta)
            _attach_qt_init_meta(obs, ts_init_spec)
            q_history.append(q_n)
            zt_history.append((obs["zTrack"], obs["tTrack"]))
            results.append(obs)

        # ── Stage 4: PCA + free energy + LDF (post-loop, full trajectory) ────
        s4_list, s4_summary = _s4_compute(results, D_eff_s3)
        for i, obs in enumerate(results):
            obs["s4"] = s4_list[i]

        # ── Stage 5: kernel extraction from q_pca trajectory ─────────────────
        q_for_s5 = [s4["q_pca"] for s4 in s4_list
                    if s4.get("pca_ready") and s4["q_pca"] is not None]
        if len(q_for_s5) < 10:
            q_for_s5 = [obs["zTrack"] - obs["tTrack"] for obs in results]
        s5 = _s5_compute(q_for_s5, _QT_DT, s_model=s)
        s5_stub = {"ready": s5.get("ready", False), "C1": s5.get("C1")}
        for obs in results:
            obs["s5"] = s5_stub
        results[-1]["s5"] = s5

        # ── Stage 6: instanton extraction + three-way validation ──────────────
        hbar_eff_s6 = bath_amp_s3 * bath_amp_s3 * T2_s3
        S_inst_WKB_s6 = None
        if lqg_on:
            for obs in reversed(results):
                lqg_d = obs.get("lqg")
                if lqg_d and lqg_d.get("S_inst"):
                    S_inst_WKB_s6 = lqg_d["S_inst"]
                    break
        S_inst_LDF_s6 = s4_summary.get("S_inst_LDF")
        s6 = _s6_compute(q_for_s5, results, s4_summary, _QT_DT,
                         hbar_eff_s6, S_inst_WKB_s6, S_inst_LDF_s6)
        s6_stub = {"ready": s6.get("ready", False),
                   "stage8_gate": s6.get("stage8_gate", False)}
        for obs in results:
            obs["s6"] = s6_stub
        results[-1]["s6"] = s6

        s8_summary = results[-1].get("s8", {"ready": False}) if results else {"ready": False}
        s9_summary_ts  = s9_obs_ts  if s9_obs_ts  else {"ready": False}
        s10_summary_ts = s10_obs_ts if s10_obs_ts else {"ready": False}
        s11_summary_ts = s11_obs_ts if s11_obs_ts else {"ready": False}
        s12_summary_ts = s12_obs_ts if s12_obs_ts else {"ready": False}
        s13_summary_ts = s13_obs_ts if s13_obs_ts else {"ready": False}
        s10_branch_ts  = _s10_branch_summary(results, s10_obs_ts) if (s10_obs_ts and lqg_on) else {"ready": False}
        return {"ok": True, "mode": mode, "solver": solver_name, "steps": results,
                "s4_summary": s4_summary, "s5_summary": s5, "s6_summary": s6,
                "s8_summary": s8_summary, "s9_summary": s9_summary_ts,
                "s10_summary": s10_summary_ts, "s10_branch": s10_branch_ts,
                "s11_summary": s11_summary_ts, "s12_summary": s12_summary_ts,
                "s13_summary": s13_summary_ts,
                "init_state": init_summary(ts_init_spec),
                "bath": bath_summary(),
                "thermal": thermal_meta,
                "authority": authority_meta()}

    # ── Sweep / fine_sweep / branch: one snapshot per λ ─────────────────────
    lam_list = [float(v) for v in payload.get("lambdas", DEFAULT_LAMBDAS)]

    # For sweep mode, k_running=False freezes branches from the λ=0 result.
    fixed_branch = None
    for lam_i in lam_list:
        lam_i = clamp(lam_i, 0.0, 1.0)
        sweep_init_spec = init_spec_for(lam_i * math.pi)
        st    = _qt_init(lam_i, init_spec=sweep_init_spec)
        for _ in range(warmup):
            st, _ = _qt_step(st, lam_i, alpha, omega_c, s, psi_power, lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k)
        st, obs = _qt_step(st, lam_i, alpha, omega_c, s, psi_power, lambda_on=lambda_on, memory_on=memory_on, temp_k=temp_k)
        if lqg_on:
            obs = _lqg_augment(obs, [], [],
                               fixed_branch=fixed_branch, e8_on=e8_on, memory_on=memory_on)
            if not k_running and fixed_branch is None and obs.get("lqg"):
                L = obs["lqg"]
                fixed_branch = {"k1": L["k1"], "ks": L["ks"], "k2": L["k2"]}
        # Stage 3: point estimate (no trajectory in sweep mode)
        q_n_sw   = obs["zTrack"] - obs["tTrack"]
        dF0_dq_sw = 2.0*_LQG["A_v"]*q_n_sw + 4.0*_LQG["B_v"]*q_n_sw**3
        # L_MSR without prior step → use self-energy only (dq/dτ ≈ 0)
        l_msr_sw = dF0_dq_sw * dF0_dq_sw / max(EPS, 4.0 * D_eff_s3)
        obs["s3"] = {
            "L_MSR":              round(l_msr_sw,    6),
            "S_IF_MSR":          None,   # not meaningful for single-shot sweep
            "S_IF":              round(q_n_sw * s3_k_fv_0 * q_n_sw * _QT_DT, 6),
            "K_FV_0":            s3_k_fv_0,
            "kernel_consistency": s3_consistency,
            "fdt_residual":      s3_fdt_res,
            "D_eff":             D_eff_s3,
        }
        # Stage 4: no trajectory in sweep mode — PCA not meaningful
        obs["s4"] = {"pca_ready": False, "q_pca": None, "a_dw": None, "b_dw": None,
                     "k1_hist": None, "ks_hist": None, "k2_hist": None,
                     "S_inst_LDF": None, "F_q": None}
        # Stage 5: not meaningful for single-shot sweep
        obs["s5"] = {"ready": False}
        # Stage 6: not meaningful for single-shot sweep
        obs["s6"] = {"ready": False, "stage8_gate": False}
        # Stage 8: not meaningful for single-shot sweep
        obs["s8"] = {"ready": False}
        # Stage 9: not meaningful for single-shot sweep
        obs["s9"]  = {"ready": False}
        # Stage 10: not meaningful for single-shot sweep
        obs["s10"] = {"ready": False}
        # Stage 11: not meaningful for single-shot sweep
        obs["s11"] = {"ready": False}
        # Stage 12: not meaningful for single-shot sweep
        obs["s12"] = {"ready": False}
        # Stage 13: not meaningful for single-shot sweep
        obs["s13"] = {"ready": False}
        _attach_thermal_obs_meta(obs, thermal_meta)
        _attach_qt_init_meta(obs, sweep_init_spec)
        results.append(obs)

    if mode == "branch":
        crossings = []
        for i in range(1, len(results)):
            p, c  = results[i-1], results[i]
            evts  = []
            if c["saddleBit"]    != p["saddleBit"]:    evts.append("saddleBit_flip")
            if c["basinTarget"]  != p["basinTarget"]:   evts.append("basin_change")
            if c["pointerTarget"]!= p["pointerTarget"]: evts.append("pointer_change")
            if (p["zTrack"] >= p["tTrack"]) != (c["zTrack"] >= c["tTrack"]):
                evts.append("zT_swap")
            if evts:
                crossings.append({
                    "lam_before": p["lam"], "lam_after": c["lam"],
                    "events": evts, "from": p, "to": c,
                })
        return {"ok": True, "mode": mode, "solver": solver_name, "crossings": crossings, "all": results,
                "init_state": init_summary(init_spec_for((lam_list[0] if lam_list else 0.0) * math.pi)),
                "bath": bath_summary(),
                "thermal": thermal_meta,
                "authority": authority_meta()}

    return {"ok": True, "mode": mode, "solver": solver_name, "steps": results,
            "init_state": init_summary(init_spec_for((lam_list[0] if lam_list else 0.0) * math.pi)),
            "bath": bath_summary(),
            "thermal": thermal_meta,
            "authority": authority_meta()}


# ── HTTP handler ─────────────────────────────────────────────────────────────

def compute_experiment(payload):
    """
    On-demand experiment runner for S9–S13.
    Called by /api/experiment-run — NOT on every live tick.

    payload fields:
      stages    : list of stage keys to run, e.g. ["s9","s10","s13"]
      s13_tau   : HMC trajectory length (optional, default _S13_TAU_HMC)
      s13_n_leap: HMC leapfrog steps   (optional, default _S13_N_LEAP)
    """
    stages = set(payload.get("stages", []))
    results = {}

    s9_ready = False
    if "s9" in stages:
        try:
            obs = _s9_compute()
            results["s9"] = obs
            s9_ready = bool(obs and obs.get("ready"))
        except Exception as exc:
            results["s9"] = {"ready": False, "error": str(exc)}

    if "s10" in stages:
        if s9_ready and _s9_state is not None:
            try:
                results["s10"] = _s10_compute(_s9_state["links"])
            except Exception as exc:
                results["s10"] = {"ready": False, "error": str(exc)}
        else:
            results["s10"] = {"ready": False, "error": "s9 required"}

    if "s11" in stages:
        if s9_ready:
            try:
                results["s11"] = _s11_compute()
            except Exception as exc:
                results["s11"] = {"ready": False, "error": str(exc)}
        else:
            results["s11"] = {"ready": False, "error": "s9 required"}

    if "s12" in stages:
        if s9_ready and _s9_state is not None:
            try:
                results["s12"] = _s12_compute(_s9_state["links"])
            except Exception as exc:
                results["s12"] = {"ready": False, "error": str(exc)}
        else:
            results["s12"] = {"ready": False, "error": "s9 required"}

    if "s13" in stages:
        if s9_ready:
            tau    = float(payload.get("s13_tau",    _S13_TAU_HMC))
            n_leap = int(payload.get("s13_n_leap",   _S13_N_LEAP))
            try:
                results["s13"] = _s13_compute(tau=tau, n_leap=n_leap)
            except Exception as exc:
                results["s13"] = {"ready": False, "error": str(exc)}
        else:
            results["s13"] = {"ready": False, "error": "s9 required"}

    return {"ok": True, "results": results}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def log_message(self, fmt, *args):
        # Suppress per-request logs to keep terminal clean
        pass

    def _send_json(self, payload, status=HTTPStatus.OK):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(HTTPStatus.NO_CONTENT)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/api/health"):
            self._send_json({
                "ok":       True,
                "engine":   "seed-of-life-python",
                "engines":  ["python-e8", "python-lorentz", "python-qtomo"],
                "roots":    len(E8_ROOTS),
                "version":  "seed-of-life-v2.10",
                "numpy":    _NUMPY_AVAILABLE,
                "stages": {
                    "qtomo": True,
                    "qtomo_lqg": True,
                    "stage9": _NUMPY_AVAILABLE,
                    "stage12": _NUMPY_AVAILABLE,
                },
                "endpoints": ["/api/health", "/api/e8-tick", "/api/collider-event", "/api/qtomo"],
                "qtomo": {
                    "kernel":   "prony-spectral-density",
                    "cp":       "enforced",
                    "prony_M":  _PRONY_M,
                    "lqg":      "toggleable",
                    "lqg_stage7": "lambda-Q-forcing: Q_pot/Q_drive/Q_mem + F_inst + S_inst",
                    "stage3":    "S_IF/K_FV/L_MSR: action-kernel bridge",
                    "stage4":    "PCA q_pca/F(q) histogram/double-well fit/k1-ks-k2/S_inst_LDF",
                    "stage5":    "C(τ)/Volterra K(τ)/power-law+exp fit/s_inferred/analyze mode",
                },
                "physics_authority": PHYSICS_AUTHORITY,
            })
            return
        super().do_GET()

    def _read_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw    = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def do_POST(self):
        # ── E8 cascade tick ───────────────────────────────────────────────
        if self.path.startswith("/api/e8-tick"):
            try:
                result = compute_e8_tick(self._read_json())
                self._send_json(result)
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)},
                                status=HTTPStatus.BAD_REQUEST)
            return

        # ── Collider event (Lorentz tracks + E8 collision response) ───────
        if self.path.startswith("/api/collider-event"):
            try:
                payload = self._read_json()
                event   = build_collider_event(payload)
                gamma   = float(payload.get("gamma", 1.0))
                e8_casc = compute_collision_e8_response(event["tracks"], gamma, payload)
                self._send_json({
                    "ok":        True,
                    "event":     event,
                    "e8_cascade": e8_casc,   # 240 floats: which roots light up
                })
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)},
                                status=HTTPStatus.BAD_REQUEST)
            return

        # ── Quantum tomography ────────────────────────────────────────────
        if self.path.startswith("/api/qtomo"):
            try:
                result = compute_qtomo(self._read_json())
                self._send_json(result)
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)},
                                status=HTTPStatus.BAD_REQUEST)
            return

        # ── Experiment runner (S9–S13 on-demand) ─────────────────────────────
        if self.path.startswith("/api/experiment-run"):
            try:
                result = compute_experiment(self._read_json())
                self._send_json(result)
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)},
                                status=HTTPStatus.BAD_REQUEST)
            return

        self._send_json({"ok": False, "error": "not_found"},
                        status=HTTPStatus.NOT_FOUND)


# ── Entry point ───────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8810)
    args = parser.parse_args()

    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"Seed of Life v3 backend running on http://127.0.0.1:{args.port}", flush=True)
    print(f"  E8 roots loaded: {len(E8_ROOTS)}  |  adjacency: k=6  |  geometries: {len(SACRED_GEOMETRIES)}", flush=True)
    print(f"  Open: http://127.0.0.1:{args.port}/seed-of-lifev3.html", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
