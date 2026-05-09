// E8 Render — v2.0 (E8 lattice + Julia hologram + Lisi particle map + lambda gate)
// Sacred Geometry branch: /claude/sacred geometry/
(() => {
  const errBox = document.getElementById("err");
  function showErr(msg) {
    errBox.style.display = "block";
    errBox.textContent = String(msg);
    console.error(msg);
  }

  if (typeof THREE === "undefined") {
    showErr("THREE.js failed to load.");
    return;
  }

  const testCanvas = document.createElement("canvas");
  const gl = testCanvas.getContext("webgl") || testCanvas.getContext("experimental-webgl");
  if (!gl) {
    showErr("WebGL is not available in this browser.");
    return;
  }

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const clamp01 = x => clamp(x, 0, 1);
  const lerp = (a, b, t) => a + (b - a) * t;
  const uiSizeMultiplier = (pct, minPct = 1, maxPct = 100, minScale = 1, maxScale = 5) => {
    const lo = Math.min(minPct, maxPct);
    const hi = Math.max(minPct, maxPct);
    const raw = Number.isFinite(pct) ? pct : lo;
    const value = clamp(raw, lo, hi);
    const t = hi === lo ? 0 : (value - lo) / (hi - lo);
    return minScale + (maxScale - minScale) * t;
  };
  const uiGlowMultiplier = pct => clamp(Number.isFinite(pct) ? pct : 0, 0, 400) / 100;
  const uiOpacityMultiplier = pct => clamp(pct, 0, 100) / 100;
  const finiteOr = (x, fallback = 0) => (Number.isFinite(x) ? x : fallback);
  const formatUiNumeric = (value, digits = 2) => {
    const n = finiteOr(value, 0);
    return Number.isInteger(n) ? String(n) : n.toFixed(digits).replace(/\.?0+$/, "");
  };
  const sigmoid = x => 1 / (1 + Math.exp(-x));
  const smooth01 = x => {
    const u = clamp01(x);
    return u * u * (3 - 2 * u);
  };
  const safeAcos = x => Math.acos(clamp(x, -1, 1));
  const TAU = Math.PI * 2;
  const EPS = 1e-9;
  const MAX_Q_TRACE_POINTS = 8192;
  const DEFAULT_UI_SETTINGS = Object.freeze({
    bloomGain: 11,
    bloomRadius: 400,
    bloomOpacity: 40,
    bloomFeather: 50,
    sceneBrightness: 1.15,
    flashBoost: 5.0,
    uiElectronSize: 1,
    uiElectronGlow: 200,
    uiElectronOpacity: 100,
    uiFieldSize: 10,
    uiFieldGlow: 200,
    uiFieldOpacity: 50,
    uiProtonSize: 0.25,
    uiProtonGlow: 400,
    uiProtonOpacity: 33,
    uiHiggsSize: 25,
    uiHiggsGlow: 173,
    uiHiggsOpacity: 4,
    uiHiggsHaloSize: 25,
    uiHiggsHaloGlow: 200,
    uiHiggsHaloOpacity: 50,
    uiHiggsCoreSize: 50,
    uiHiggsCoreGlow: 100,
    uiHiggsCoreOpacity: 10,
    uiHiggsBosonSize: 5,
    uiHiggsBosonGlow: 200,
    uiHiggsBosonOpacity: 75,
    uiHairOpacity: 0,
    uiHairLength: 100,
    uiHairGlow: 100,
    uiHairLambdaDrive: 70,
    hairConfineGain: 1.0,
    hairScreenGain: 1.0,
    hairVividGain: 1.0
  });
  const PARTICLE_REST_GEV = Object.freeze({
    proton: 0.9382720813,
    neutron: 0.9395654133,
    electron: 0.00051099895
  });
  const ATOMIC_MASS_UNIT_GEV = 0.93149410242;
  const HIGGS_VEV_SCALE_GEV = 246.22;
  const PLOT_SERIES_COLORS = [
    "rgba(255,196,92,0.95)",
    "rgba(196,238,255,0.92)",
    "rgba(255,120,120,0.90)",
    "rgba(170,255,182,0.90)"
  ];
  const PREVIEW_BANDS = Object.freeze({
    "0.20-0.40": Object.freeze({ label: "0.20-0.40", lo: 0.20, hi: 0.40 }),
    "0.60-0.80": Object.freeze({ label: "0.60-0.80", lo: 0.60, hi: 0.80 }),
    "0.70-0.80": Object.freeze({ label: "0.70-0.80", lo: 0.70, hi: 0.80 }),
    "0.90-1.00": Object.freeze({ label: "0.90-1.00", lo: 0.90, hi: 1.00 })
  });

  function bloomFactor() {
    return env.bloomOn ? uiGlowMultiplier(env.bloomGain) : 0;
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function renderPlotTitle(el, items) {
    if (!el) return;
    el.innerHTML = items.map((item, index) => {
      const color = item.color || PLOT_SERIES_COLORS[index % PLOT_SERIES_COLORS.length];
      return `<span class="plotKey" style="color:${color};"><span class="plotKeySwatch" style="background:${color};"></span>${escapeHtml(item.label)}</span>`;
    }).join("");
  }

  function computeMassEnergyBudget(derived, gamma = 1, eventGate = 0) {
    const neutralAtomicMassGeV = Math.max(0, finiteOr(state.element?.mass, derived.massNumber) * ATOMIC_MASS_UNIT_GEV);
    const boundAtomicMassGeV = Math.max(0, neutralAtomicMassGeV + (derived.electronCount - derived.protonCount) * PARTICLE_REST_GEV.electron);
    const protonRestGeV = Math.max(0, derived.protonCount) * PARTICLE_REST_GEV.proton;
    const neutronRestGeV = Math.max(0, derived.neutronCount) * PARTICLE_REST_GEV.neutron;
    const electronRestGeV = Math.max(0, derived.electronCount) * PARTICLE_REST_GEV.electron;
    const baryonRestGeV = protonRestGeV + neutronRestGeV;
    const totalRestGeV = baryonRestGeV + electronRestGeV;
    const bindingEnergyGeV = Math.max(0, totalRestGeV - boundAtomicMassGeV);
    const gammaClamped = Math.max(1, finiteOr(gamma, 1));
    const beamRestGeV = Math.max(boundAtomicMassGeV, EPS);
    const beamTotalGeV = gammaClamped * beamRestGeV;
    const beamKineticGeV = Math.max(0, beamTotalGeV - beamRestGeV);
    const collisionGate = smooth01(clamp01(eventGate));
    const availableCollisionGeV = Math.max(0, 2 * beamKineticGeV * collisionGate);
    const energyNorm = clamp01(Math.log10(1 + availableCollisionGeV) / 4);
    return {
      protonSingleGeV: PARTICLE_REST_GEV.proton,
      neutronSingleGeV: PARTICLE_REST_GEV.neutron,
      electronSingleGeV: PARTICLE_REST_GEV.electron,
      protonRestGeV,
      neutronRestGeV,
      electronRestGeV,
      baryonRestGeV,
      totalRestGeV,
      neutralAtomicMassGeV,
      boundAtomicMassGeV,
      bindingEnergyGeV,
      beamRestGeV,
      beamTotalGeV,
      beamKineticGeV,
      availableCollisionGeV,
      collisionGate,
      energyNorm
    };
  }

  function computeToyInvariantMassFromSpray(collider, backendEvent) {
    const tracks = backendEvent && Array.isArray(backendEvent.tracks) ? backendEvent.tracks : [];
    const visibleSegments = backendEvent ? Math.max(0, backendEvent.visibleSegments || 0) : 0;
    const availableGeV = Math.max(0, collider.availableCollisionGeV || 0);
    if (!tracks.length || visibleSegments <= 0 || availableGeV <= EPS) {
      return { invariantMassGeV: 0, energyNorm: 0, opening: 0 };
    }

    const weighted = [];
    let totalWeight = 0;
    tracks.forEach(track => {
      const points = Array.isArray(track.points) ? track.points : [];
      const lastIndex = Math.min(points.length - 1, visibleSegments);
      if (lastIndex < 1) return;
      const p0 = points[Math.max(0, lastIndex - 1)];
      const p1 = points[lastIndex];
      const dir = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
      const mag = dir.length();
      if (mag < EPS) return;
      dir.multiplyScalar(1 / mag);
      const weight = mag * (track.charge === 0 ? 0.85 : 1.0);
      totalWeight += weight;
      weighted.push({ dir, weight });
    });

    if (!weighted.length || totalWeight <= EPS) {
      return { invariantMassGeV: 0, energyNorm: 0, opening: 0 };
    }

    let totalE = 0;
    const totalP = new THREE.Vector3();
    let opening = 0;
    weighted.forEach(({ dir, weight }) => {
      const e = availableGeV * (weight / totalWeight);
      totalE += e;
      totalP.addScaledVector(dir, e);
      opening += 1 - clamp01(0.5 + 0.5 * dir.dot(collider.axis.clone().normalize()));
    });
    opening /= weighted.length;

    const mass2 = Math.max(0, totalE * totalE - totalP.lengthSq());
    const invariantMassGeV = Math.sqrt(mass2);
    return {
      invariantMassGeV,
      energyNorm: clamp01(Math.log10(1 + invariantMassGeV) / 4),
      opening: clamp01(opening)
    };
  }

  function wrapPi(a) {
    a = (a + Math.PI) % (Math.PI * 2);
    if (a <= 0) a += Math.PI * 2;
    return a - Math.PI;
  }

  function periodPsFromGHz(fGHz) {
    if (fGHz <= 0) return Infinity;
    return 1000 / fGHz;
  }

  function ghzFromPeriodPs(periodPs) {
    if (periodPs <= 0) return 0;
    return 1000 / periodPs;
  }

  function fermionYukawaFromMassGeV(massGeV) {
    const m = Math.max(0, finiteOr(massGeV, 0));
    if (m <= EPS) return 0;
    return Math.SQRT2 * m / HIGGS_VEV_SCALE_GEV;
  }

  function heavyParticleEnergyGate(entry) {
    const sector = entry?.sector || "";
    const isHeavyQuark = (sector === "quark" || sector === "antiquark") && (entry?.generation || 1) >= 2;
    if (sector !== "weak" && sector !== "higgs" && !isHeavyQuark) return 1;
    // Heavy quarks: pair-production threshold is 2 × mass (top pair ≈ 346 GeV)
    const pairFactor = isHeavyQuark ? 2.0 : 1.0;
    const thresholdGeV = Math.max(EPS, finiteOr(entry?.massGeV, 0) * pairFactor);
    if (thresholdGeV <= EPS) return 1;
    // Collider path: on-shell production at sufficient CM energy
    const availableGeV = Math.max(0, finiteOr(state.collider?.availableCollisionGeV, 0));
    const thresholdRatio = availableGeV / thresholdGeV;
    const colliderGate = smooth01(clamp01((thresholdRatio - 0.96) / 0.24));
    // VEV path: virtual / off-shell production at high Higgs VEV.
    // W (80 GeV), Z (91 GeV) → vevFrac ~0.32–0.37; Higgs (125 GeV) → ~0.51.
    // Threshold fraction = mass / (1.5 × Higgs VEV scale) to give natural headroom.
    const vevFracThreshold = clamp01(thresholdGeV / (HIGGS_VEV_SCALE_GEV * 1.5));
    const thermalGate = smooth01(clamp01((state.higgsVev - vevFracThreshold) / 0.20));
    // VEV path caps at 0.70 — full visibility requires collider
    return Math.max(colliderGate, thermalGate * 0.70);
  }

  function effectiveMassState(entry, lam = state.lambdaNow) {
    const sector = entry?.sector || "";
    const baseMassGeV = Math.max(0, finiteOr(entry?.massGeV, 0));
    const fermionLike =
      sector === "quark" ||
      sector === "antiquark" ||
      sector === "lepton" ||
      sector === "antilepton";
    const ewMassLike = sector === "weak" || sector === "higgs";
    const massive = baseMassGeV > EPS && (fermionLike || ewMassLike);
    const vevFrac = clamp01(state.higgsVev);
    const perturbFrac = clamp01(state.higgsPerturb);
    const energyGate = heavyParticleEnergyGate(entry);
    // Fermion emergence: VEV threshold scales logarithmically with particle mass.
    // Reference: u quark (2.2 MeV) ~ 0 threshold; top quark (172.76 GeV) ~ 0.74 threshold.
    // This means light quarks/electrons appear at low VEV; heavy quarks need high VEV.
    let emergenceFrac;
    if (!massive) {
      emergenceFrac = 1;
    } else if (fermionLike) {
      const baseMassMeV = baseMassGeV * 1000;
      const logRef = Math.log1p(2.2);    // u quark anchor (2.2 MeV) → threshold = 0
      const logTop = Math.log1p(172760); // top quark ceiling (172.76 GeV) → threshold = 0.74
      const logM = Math.log1p(Math.max(baseMassMeV, 0.001));
      const massNorm = Math.max(0, (logM - logRef) / (logTop - logRef));
      const vevThreshold = 0.04 + 0.70 * clamp01(massNorm);
      emergenceFrac = smooth01(clamp01((vevFrac - vevThreshold) / 0.20));
    } else {
      emergenceFrac = clamp01(0.35 * vevFrac + 0.65 * perturbFrac);
    }
    const visibleFrac = !massive
      ? 1
      : smooth01(clamp01((emergenceFrac - 0.04) / 0.72)) * energyGate;
    const yukawa = fermionLike ? fermionYukawaFromMassGeV(baseMassGeV) : 0;
    const effectiveMassGeV = massive ? baseMassGeV * emergenceFrac * energyGate : baseMassGeV;
    return {
      sector,
      baseMassGeV,
      massive,
      yukawa,
      emergenceFrac,
      visibleFrac,
      effectiveMassGeV,
      energyGate
    };
  }

  function omegaScaleRadPerS(env) {
    const fGHz = Math.max(1e-6, env.bathGHz);
    return TAU * fGHz * 1e9 * env.omegaGain;
  }

  function capOmegaForRender(omegaWorld, dtS, maxAngle = 0.35) {
    const w = omegaWorld.length();
    const angle = w * dtS;
    if (angle > maxAngle && angle > EPS) {
      omegaWorld.multiplyScalar(maxAngle / angle);
    }
    return omegaWorld;
  }

  function fibonacciSphere(n) {
    const pts = [];
    const phi = (1 + Math.sqrt(5)) / 2;
    for (let i = 0; i < n; i += 1) {
      const t = i / Math.max(1, n - 1);
      const z = 1 - 2 * t;
      const r = Math.sqrt(Math.max(0, 1 - z * z));
      const th = TAU * i / phi;
      pts.push(new THREE.Vector3(r * Math.cos(th), r * Math.sin(th), z));
    }
    return pts;
  }

  const AX_P = new THREE.Vector3(1, 0, 0);
  const AX_M = new THREE.Vector3(-1, 0, 0);
  const AX_I = new THREE.Vector3(0, 1, 0);
  const AX_MI = new THREE.Vector3(0, -1, 0);
  const AX_0 = new THREE.Vector3(0, 0, 1);
  const AX_1 = new THREE.Vector3(0, 0, -1);
  const HYPER_BASINS = [AX_P, AX_I, AX_M, AX_MI];
  const BASIN_POLES = [
    { axis: AX_0, name: "z+" },
    { axis: AX_1, name: "z-" },
    { axis: AX_P, name: "x+" },
    { axis: AX_M, name: "x-" },
    { axis: AX_I, name: "y+" },
    { axis: AX_MI, name: "y-" }
  ];
  const SEED_POINTER_LOCAL = new THREE.Vector3(0.22, 0.16, 0.96).normalize();
  const SHOW_POLE_MARKERS = false;
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const FINE_STRUCTURE_ALPHA = 1 / 137.035999084;
  const FINE_STRUCTURE_100X = 100 * FINE_STRUCTURE_ALPHA;

  function tangentToward(p, c) {
    const d = new THREE.Vector3().subVectors(c, p);
    d.addScaledVector(p, -d.dot(p));
    const L = d.length();
    if (L < 1e-10) return new THREE.Vector3(1, 0, 0);
    return d.multiplyScalar(1 / L);
  }

  function tangentSwirl(p, c) {
    const t = tangentToward(p, c);
    const v = new THREE.Vector3().crossVectors(p, t);
    const L = v.length();
    if (L < 1e-10) return new THREE.Vector3(0, 1, 0);
    return v.multiplyScalar(1 / L);
  }

  function invPowWeight(p, c, pow) {
    const d = new THREE.Vector3().subVectors(c, p).length();
    const softD = Math.max(d, 0.18);
    return 1 / Math.pow(softD, pow);
  }

  function thetaPhiFromVec(p) {
    const theta = Math.acos(clamp(p.z, -1, 1));
    const phi = Math.atan2(p.y, p.x);
    return { theta, phi };
  }

  function eTheta(theta, phi) {
    return new THREE.Vector3(
      Math.cos(theta) * Math.cos(phi),
      Math.cos(theta) * Math.sin(phi),
      -Math.sin(theta)
    );
  }

  function ePhi(phi) {
    return new THREE.Vector3(-Math.sin(phi), Math.cos(phi), 0);
  }

  function berryDPhase(theta, dPhi, gCharge) {
    const cosT = Math.cos(theta);
    const north = cosT >= 0;
    const aPhi = north ? 0.5 * gCharge * (1 - cosT) : -0.5 * gCharge * (1 + cosT);
    return aPhi * dPhi;
  }

  function hairyTangentField(pLocal, u1Phase) {
    const { theta, phi } = thetaPhiFromVec(pLocal);
    const sinT = Math.sin(theta);
    const et = eTheta(theta, phi);
    const ep = ePhi(phi);
    const c = Math.cos(u1Phase);
    const s = Math.sin(u1Phase);
    return ep.multiplyScalar(c).add(et.multiplyScalar(s)).multiplyScalar(sinT);
  }

  function polarityTangent(pLocal, strength) {
    const zHat = new THREE.Vector3(0, 0, 1);
    const desired = zHat.clone().multiplyScalar(pLocal.z >= 0 ? 1 : -1);
    const d = desired.clone().addScaledVector(pLocal, -desired.dot(pLocal));
    const L = d.length();
    if (L < 1e-10) return new THREE.Vector3(0, 0, 0);
    return d.multiplyScalar(strength / L);
  }

  function omegaFromTangent(p, fTangent) {
    return new THREE.Vector3().crossVectors(p, fTangent);
  }

  function orbitalBasis(normal) {
    const helper = Math.abs(normal.z) < 0.85 ? AX_0 : AX_P;
    const u = new THREE.Vector3().crossVectors(helper, normal);
    if (u.lengthSq() < EPS) u.set(1, 0, 0);
    u.normalize();
    const v = new THREE.Vector3().crossVectors(normal, u).normalize();
    return { u, v };
  }

  function quatFromOmega(omegaWorld, dtS) {
    const w = omegaWorld.length();
    if (w < 1e-12) return new THREE.Quaternion(0, 0, 0, 1);
    const angle = w * dtS;
    const axis = omegaWorld.clone().multiplyScalar(1 / w);
    return new THREE.Quaternion().setFromAxisAngle(axis, angle);
  }

  function C(re, im) {
    return { re, im };
  }

  function cloneComplex(a) {
    return a ? C(a.re, a.im) : C(0, 0);
  }

  function cAdd(a, b) {
    return C(a.re + b.re, a.im + b.im);
  }

  function cSub(a, b) {
    return C(a.re - b.re, a.im - b.im);
  }

  function cMul(a, b) {
    return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  }

  function cConj(a) {
    return C(a.re, -a.im);
  }

  function cScale(a, s) {
    return C(a.re * s, a.im * s);
  }

  function cAbs2(a) {
    return a.re * a.re + a.im * a.im;
  }

  function cAbs(a) {
    return Math.sqrt(cAbs2(a));
  }

  function cArg(a) {
    return Math.atan2(a.im, a.re);
  }

  function cPowInt(a, n) {
    let out = C(1, 0);
    for (let i = 0; i < n; i += 1) {
      out = cMul(out, a);
    }
    return out;
  }

  function cFromPhase(phi) {
    return C(Math.cos(phi), Math.sin(phi));
  }

  function normalizeComplexVector(vec) {
    const norm = Math.sqrt(Math.max(EPS, vec.reduce((sum, amp) => sum + cAbs2(amp), 0)));
    return vec.map(amp => cScale(amp, 1 / norm));
  }

  function cloneComplexVector(vec) {
    return Array.isArray(vec) ? vec.map(cloneComplex) : [];
  }

  function cFormat(a, digits = 4) {
    const re = a.re.toFixed(digits);
    const im = Math.abs(a.im).toFixed(digits);
    const sign = a.im >= 0 ? "+" : "-";
    return `${re} ${sign} ${im}i`;
  }

  function mZero() {
    return [
      [C(0, 0), C(0, 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(0, 0)]
    ];
  }

  function mCopy(A) {
    const M = mZero();
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        M[i][j] = C(A[i][j].re, A[i][j].im);
      }
    }
    return M;
  }

  function mMul(A, B) {
    const M = mZero();
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        let s = C(0, 0);
        for (let k = 0; k < 3; k += 1) {
          s = cAdd(s, cMul(A[i][k], B[k][j]));
        }
        M[i][j] = s;
      }
    }
    return M;
  }

  function mDag(A) {
    const M = mZero();
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        M[i][j] = cConj(A[j][i]);
      }
    }
    return M;
  }

  function mTrace(A) {
    return cAdd(cAdd(A[0][0], A[1][1]), A[2][2]).re;
  }

  function mScale(A, s) {
    const M = mZero();
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        M[i][j] = cScale(A[i][j], s);
      }
    }
    return M;
  }

  function mAdd(A, B) {
    const M = mZero();
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        M[i][j] = cAdd(A[i][j], B[i][j]);
      }
    }
    return M;
  }

  function mPurity(A) {
    return mTrace(mMul(A, A));
  }

  function mRenormTrace1(A) {
    const tr = mTrace(A);
    if (Math.abs(tr) < 1e-12) return A;
    return mScale(A, 1 / tr);
  }

  function applyDephasing(rho, gamma, dt) {
    if (gamma <= 0) return rho;
    const f = Math.exp(-gamma * dt);
    const out = mCopy(rho);
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        if (i !== j) out[i][j] = cScale(out[i][j], f);
      }
    }
    return out;
  }

  const GM = {
    lam1: [
      [C(0, 0), C(1, 0), C(0, 0)],
      [C(1, 0), C(0, 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(0, 0)]
    ],
    lam2: [
      [C(0, 0), C(0, -1), C(0, 0)],
      [C(0, 1), C(0, 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(0, 0)]
    ],
    lam3: [
      [C(1, 0), C(0, 0), C(0, 0)],
      [C(0, 0), C(-1, 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(0, 0)]
    ],
    lam4: [
      [C(0, 0), C(0, 0), C(1, 0)],
      [C(0, 0), C(0, 0), C(0, 0)],
      [C(1, 0), C(0, 0), C(0, 0)]
    ],
    lam5: [
      [C(0, 0), C(0, 0), C(0, -1)],
      [C(0, 0), C(0, 0), C(0, 0)],
      [C(0, 1), C(0, 0), C(0, 0)]
    ],
    lam6: [
      [C(0, 0), C(0, 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(1, 0)],
      [C(0, 0), C(1, 0), C(0, 0)]
    ],
    lam7: [
      [C(0, 0), C(0, 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(0, -1)],
      [C(0, 0), C(0, 1), C(0, 0)]
    ],
    lam8: [
      [C(1 / Math.sqrt(3), 0), C(0, 0), C(0, 0)],
      [C(0, 0), C(1 / Math.sqrt(3), 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(-2 / Math.sqrt(3), 0)]
    ]
  };

  const GM_LAM8_SQ = mMul(GM.lam8, GM.lam8);

  function trRhoLam(rho, lam) {
    return mTrace(mMul(rho, lam));
  }

  function applyUnitaryKick(rho, genName, theta) {
    const lam = GM[genName];
    const I = [
      [C(1, 0), C(0, 0), C(0, 0)],
      [C(0, 0), C(1, 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(1, 0)]
    ];
    const s = theta / 2;
    const iS = C(0, -s);
    const U = mZero();
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        U[i][j] = cAdd(I[i][j], cMul(iS, lam[i][j]));
      }
    }
    return mRenormTrace1(mMul(mMul(U, rho), mDag(U)));
  }

  function rho2FromBloch(r) {
    const { x, y, z } = r;
    return [
      [C((1 + z) / 2, 0), C(x / 2, -y / 2)],
      [C(x / 2, y / 2), C((1 - z) / 2, 0)]
    ];
  }

  function spinorFromBloch(r, phaseOffset = 0) {
    const dir = r.clone().normalize();
    const theta = safeAcos(dir.z);
    const phi = Math.atan2(dir.y, dir.x) + phaseOffset;
    return [
      C(Math.cos(theta / 2), 0),
      C(Math.sin(theta / 2) * Math.cos(phi), Math.sin(theta / 2) * Math.sin(phi))
    ];
  }

  function embedToRho3(r2, P2) {
    const p = clamp01(P2);
    const s = 1 - p;
    const rho = mZero();
    rho[0][0] = cScale(r2[0][0], s);
    rho[0][1] = cScale(r2[0][1], s);
    rho[1][0] = cScale(r2[1][0], s);
    rho[1][1] = cScale(r2[1][1], s);
    rho[2][2] = C(p, 0);
    return mRenormTrace1(rho);
  }

  function rSquared(x, y) {
    const fallback = (xNow, yNow) => {
      if (!Number.isFinite(xNow) || !Number.isFinite(yNow)) return 0;
      return clamp01(1 - 0.5 * Math.abs(clamp(xNow, -1, 1) - clamp(yNow, -1, 1)));
    };
    const n = Math.min(x.length, y.length);
    if (n < 8) return fallback(x[n - 1], y[n - 1]);
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let sxy = 0;
    let count = 0;
    for (let i = 0; i < n; i += 1) {
      const xi = x[i];
      const yi = y[i];
      if (!Number.isFinite(xi) || !Number.isFinite(yi)) continue;
      sx += xi;
      sy += yi;
      sxx += xi * xi;
      sxy += xi * yi;
      count += 1;
    }
    if (count < 8) return fallback(x[n - 1], y[n - 1]);
    const mx = sx / count;
    const my = sy / count;
    const denom = sxx - count * mx * mx;
    let b = 0;
    if (Math.abs(denom) > 1e-12) {
      b = (sxy - count * mx * my) / denom;
    }
    const a = my - b * mx;
    let ssRes = 0;
    let ssTot = 0;
    for (let i = 0; i < n; i += 1) {
      const xi = x[i];
      const yi = y[i];
      if (!Number.isFinite(xi) || !Number.isFinite(yi)) continue;
      const fi = a + b * xi;
      ssRes += (yi - fi) * (yi - fi);
      ssTot += (yi - my) * (yi - my);
    }
    if (ssTot < 1e-12) return fallback(x[n - 1], y[n - 1]);
    return finiteOr(clamp01(1 - ssRes / ssTot), fallback(x[n - 1], y[n - 1]));
  }

  function seriesOrPoint(series, value) {
    if (series && series.length) return series;
    return [finiteOr(value, 0)];
  }

  function seriesWithPreview(series, value, appendPreview = false) {
    const safeValue = finiteOr(value, 0);
    if (!series || !series.length) return [safeValue];
    return appendPreview ? series.concat(safeValue) : series;
  }

  function diffSeries(values) {
    const out = [];
    for (let i = 1; i < values.length; i += 1) {
      const prev = values[i - 1];
      const next = values[i];
      if (!Number.isFinite(prev) || !Number.isFinite(next)) continue;
      out.push(next - prev);
    }
    return out;
  }

  function activeBenchMode() {
    return env.mode === "B" ? "B" : "A";
  }

  const ELEMENTS = [
    { id: "oqe", symbol: "Ψ", name: "Open Quantum Environment", z: 0, mass: 0, isOQE: true },
    { id: "h1", symbol: "H", name: "Hydrogen-1", z: 1, mass: 1.00782503223 },
    { id: "he4", symbol: "He", name: "Helium-4", z: 2, mass: 4.00260325413 },
    { id: "c12", symbol: "C", name: "Carbon-12", z: 6, mass: 12.0 },
    { id: "n14", symbol: "N", name: "Nitrogen-14", z: 7, mass: 14.00307400443 },
    { id: "o16", symbol: "O", name: "Oxygen-16", z: 8, mass: 15.99491461957 },
    { id: "na23", symbol: "Na", name: "Sodium-23", z: 11, mass: 22.989769282 },
    { id: "mg24", symbol: "Mg", name: "Magnesium-24", z: 12, mass: 23.985041697 },
    { id: "si28", symbol: "Si", name: "Silicon-28", z: 14, mass: 27.97692653465 },
    { id: "cl35", symbol: "Cl", name: "Chlorine-35", z: 17, mass: 34.968852682 },
    { id: "fe56", symbol: "Fe", name: "Iron-56", z: 26, mass: 55.93493633 },
    { id: "cu63", symbol: "Cu", name: "Copper-63", z: 29, mass: 62.92959772 },
    { id: "ag107", symbol: "Ag", name: "Silver-107", z: 47, mass: 106.9050916 },
    { id: "cs133", symbol: "Cs", name: "Cesium-133", z: 55, mass: 132.90545196 },
    { id: "au197", symbol: "Au", name: "Gold-197", z: 79, mass: 196.96656879 },
    { id: "pb208", symbol: "Pb", name: "Lead-208", z: 82, mass: 207.9766525 },
    { id: "u238", symbol: "U", name: "Uranium-238", z: 92, mass: 238.05078826 }
  ];

  const ATOMIC_CLOCK_PRESETS = {
    cs133: {
      key: "cs133",
      label: "Cesium-133 hyperfine clock",
      elementSymbol: "Cs",
      elementName: "Cesium-133",
      z: 55,
      mass: 132.90545196,
      ionCharge: 0,
      referenceGHz: 9.192631770
    },
    he4: {
      key: "he4",
      label: "Helium-4 Rydberg clock",
      elementSymbol: "He",
      elementName: "Helium-4",
      z: 2,
      mass: 4.00260325413,
      ionCharge: 0,
      referenceGHz: 1000 / 1.7,
      timeScalePs: 1.7
    }
  };

  function buildStandardModelRegistry() {
    const registry = [];
    const colors = [
      { key: "r", label: "red" },
      { key: "g", label: "green" },
      { key: "b", label: "blue" }
    ];
    const quarks = [
      { symbol: "u", charge: 2 / 3, t3: 0.5, massGeV: 0.0022, generation: 1 },
      { symbol: "d", charge: -1 / 3, t3: -0.5, massGeV: 0.0047, generation: 1 },
      { symbol: "c", charge: 2 / 3, t3: 0.5, massGeV: 1.27, generation: 2 },
      { symbol: "s", charge: -1 / 3, t3: -0.5, massGeV: 0.096, generation: 2 },
      { symbol: "t", charge: 2 / 3, t3: 0.5, massGeV: 172.76, generation: 3 },
      { symbol: "b", charge: -1 / 3, t3: -0.5, massGeV: 4.18, generation: 3 }
    ];
    const leptons = [
      { symbol: "nu_e", charge: 0, t3: 0.5, massGeV: 0.0, generation: 1, sector: "neutrino" },
      { symbol: "e", charge: -1, t3: -0.5, massGeV: 0.000511, generation: 1, sector: "lepton" },
      { symbol: "nu_mu", charge: 0, t3: 0.5, massGeV: 0.0, generation: 2, sector: "neutrino" },
      { symbol: "mu", charge: -1, t3: -0.5, massGeV: 0.10566, generation: 2, sector: "lepton" },
      { symbol: "nu_tau", charge: 0, t3: 0.5, massGeV: 0.0, generation: 3, sector: "neutrino" },
      { symbol: "tau", charge: -1, t3: -0.5, massGeV: 1.77686, generation: 3, sector: "lepton" }
    ];
    const bosons = [
      { symbol: "gamma", sector: "photon", charge: 0, massGeV: 0.0, colorRep: "1", weakRep: "U(1)", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "W+", sector: "weak", charge: 1, massGeV: 80.379, colorRep: "1", weakRep: "adj", t3: 1, hypercharge: 0, spin: 1 },
      { symbol: "W-", sector: "weak", charge: -1, massGeV: 80.379, colorRep: "1", weakRep: "adj", t3: -1, hypercharge: 0, spin: 1 },
      { symbol: "Z0", sector: "weak", charge: 0, massGeV: 91.1876, colorRep: "1", weakRep: "adj", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "g1", sector: "gluon", charge: 0, massGeV: 0.0, colorRep: "8", weakRep: "1", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "g2", sector: "gluon", charge: 0, massGeV: 0.0, colorRep: "8", weakRep: "1", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "g3", sector: "gluon", charge: 0, massGeV: 0.0, colorRep: "8", weakRep: "1", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "g4", sector: "gluon", charge: 0, massGeV: 0.0, colorRep: "8", weakRep: "1", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "g5", sector: "gluon", charge: 0, massGeV: 0.0, colorRep: "8", weakRep: "1", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "g6", sector: "gluon", charge: 0, massGeV: 0.0, colorRep: "8", weakRep: "1", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "g7", sector: "gluon", charge: 0, massGeV: 0.0, colorRep: "8", weakRep: "1", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "g8", sector: "gluon", charge: 0, massGeV: 0.0, colorRep: "8", weakRep: "1", t3: 0, hypercharge: 0, spin: 1 },
      { symbol: "H", sector: "higgs", charge: 0, massGeV: 125.25, colorRep: "1", weakRep: "2", t3: 0.5, hypercharge: 0.5, spin: 0 }
    ];

    quarks.forEach(q => {
      colors.forEach(color => {
        registry.push({
          label: `${q.symbol}_${color.key}`,
          family: "quark",
          sector: "quark",
          generation: q.generation,
          color: color.label,
          colorKey: color.key,
          charge: q.charge,
          t3: q.t3,
          hypercharge: q.charge - q.t3,
          colorRep: "3",
          weakRep: "2",
          massGeV: q.massGeV,
          yukawa: fermionYukawaFromMassGeV(q.massGeV),
          spin: 0.5
        });
        registry.push({
          label: `${q.symbol}bar_${color.key}`,
          family: "fermion",
          sector: "antiquark",
          generation: q.generation,
          color: `anti-${color.label}`,
          colorKey: color.key,
          charge: -q.charge,
          t3: -q.t3,
          hypercharge: -(q.charge - q.t3),
          colorRep: "3*",
          weakRep: "2*",
          massGeV: q.massGeV,
          yukawa: fermionYukawaFromMassGeV(q.massGeV),
          spin: 0.5
        });
      });
    });

    leptons.forEach(l => {
      registry.push({
        label: l.symbol,
        family: "fermion",
        sector: l.sector,
        generation: l.generation,
        color: "singlet",
        colorKey: "n",
        charge: l.charge,
        t3: l.t3,
        hypercharge: l.charge - l.t3,
        colorRep: "1",
        weakRep: "2",
        massGeV: l.massGeV,
        yukawa: fermionYukawaFromMassGeV(l.massGeV),
        spin: 0.5
      });
      registry.push({
        label: `${l.symbol}_bar`,
        family: "fermion",
        sector: l.sector === "neutrino" ? "antineutrino" : "antilepton",
        generation: l.generation,
        color: "singlet",
        colorKey: "n",
        charge: -l.charge,
        t3: -l.t3,
        hypercharge: -(l.charge - l.t3),
        colorRep: "1",
        weakRep: "2*",
        massGeV: l.massGeV,
        yukawa: fermionYukawaFromMassGeV(l.massGeV),
        spin: 0.5
      });
    });

    bosons.forEach(b => {
      registry.push({
        label: b.symbol,
        family: b.spin === 0 ? "scalar" : "boson",
        sector: b.sector,
        generation: 0,
        color: b.colorRep === "8" ? "octet" : "singlet",
        colorKey: b.colorRep === "8" ? "g" : "n",
        charge: b.charge,
        t3: b.t3,
        hypercharge: b.hypercharge,
        colorRep: b.colorRep,
        weakRep: b.weakRep,
        massGeV: b.massGeV,
        yukawa: 0,
        spin: b.spin
      });
    });

    return registry.map((entry, index) => ({
      ...entry,
      index,
      orbitSeed: 0.37 + index * 0.61803398875,
      orbitPhase: TAU * ((index * 0.1732050807) % 1),
      shellBand:
        // A3: spread bosons by mass so they don't form a flat ring
        entry.sector === "quark" || entry.sector === "antiquark" ? 0 :
        entry.sector === "neutrino" || entry.sector === "antineutrino" ? 1 :
        entry.sector === "lepton" || entry.sector === "antilepton" ? 2 :
        entry.sector === "photon" ? 0 :          // massless — innermost EM
        entry.sector === "weak" ? (
          entry.charge > 0 ? 2 :                  // W+: 80.4 GeV
          entry.charge < 0 ? 3 :                  // W-: 80.4 GeV
          4                                        // Z0: 91.2 GeV
        ) :
        entry.sector === "gluon" ? 4 :
        entry.sector === "higgs" ? 5 : 5          // Higgs: 125.25 GeV — outermost
    }));
  }

  const STANDARD_MODEL_REGISTRY = buildStandardModelRegistry();
  const MAX_FIELD_PARTICLES = 4096;
  const QUARK_COLOR_PALETTE = {
    r: new THREE.Color(1.0, 0.26, 0.18),
    g: new THREE.Color(0.12, 0.94, 0.34),
    b: new THREE.Color(0.26, 0.44, 1.0)
  };
  const ANTIQUARK_COLOR_PALETTE = {
    r: new THREE.Color(0.12, 0.90, 1.0),
    g: new THREE.Color(1.0, 0.18, 0.80),
    b: new THREE.Color(1.0, 0.82, 0.12)
  };
  const GLUON_COLOR_PALETTE = [
    new THREE.Color(1.0, 0.16, 0.72),
    new THREE.Color(0.14, 0.88, 1.0),
    new THREE.Color(0.12, 0.54, 1.0),
    new THREE.Color(1.0, 0.56, 0.12),
    new THREE.Color(0.58, 1.0, 0.16),
    new THREE.Color(0.50, 0.24, 1.0),
    new THREE.Color(0.18, 1.0, 0.78),
    new THREE.Color(1.0, 0.34, 0.54)
  ];

  // ── Garrett Lisi E8 particle assignment ──────────────────────────────────
  // Each of the 240 roots is mapped to a Standard Model sector based on its
  // 8D coordinate structure (integer roots → gauge bosons; half-integer → fermions).
  // This is called once after e8Roots[] is built, re-coloring node/halo meshes.
  function buildE8LisiMap(roots) {
    // Color constants per sector
    const COL = {
      gluon:        new THREE.Color(1.0,  0.16, 0.72),
      gluon2:       new THREE.Color(0.14, 0.88, 1.0),
      photon:       new THREE.Color(1.0,  1.0,  0.70),
      wplus:        new THREE.Color(1.0,  0.45, 0.10),
      wminus:       new THREE.Color(0.40, 0.72, 1.0),
      higgs:        new THREE.Color(0.88, 0.88, 0.12),
      graviton:     new THREE.Color(0.70, 0.70, 0.70),
      quark_r:      new THREE.Color(1.0,  0.26, 0.18),
      quark_g:      new THREE.Color(0.12, 0.94, 0.34),
      quark_b:      new THREE.Color(0.26, 0.44, 1.0),
      antiquark_r:  new THREE.Color(0.12, 0.90, 1.0),
      antiquark_g:  new THREE.Color(1.0,  0.18, 0.80),
      antiquark_b:  new THREE.Color(1.0,  0.82, 0.12),
      lepton:       new THREE.Color(0.58, 1.0,  0.16),
      antilepton:   new THREE.Color(1.0,  0.56, 0.12),
      neutrino:     new THREE.Color(0.50, 0.24, 1.0),
      antineutrino: new THREE.Color(0.18, 1.0,  0.78)
    };

    const map = [];
    for (let i = 0; i < roots.length; i++) {
      const v = roots[i]; // 8D root vector
      // Determine integer vs half-integer
      const isHalf = Math.abs(v[0]) < 0.9; // half-integer roots have |v[i]| = 0.5

      if (!isHalf) {
        // Integer roots: gauge bosons
        // Find nonzero component positions
        const nz = [];
        for (let d = 0; d < 8; d++) if (Math.abs(v[d]) > 0.5) nz.push(d);
        const [a, b] = nz.length >= 2 ? [nz[0], nz[1]] : [nz[0], nz[0]];
        let sector, color;
        if (a <= 2 && b <= 2) {
          // Components 0–2: SU(3) color gluons (8 gluons)
          sector = "gluon";
          color = GLUON_COLOR_PALETTE[i % 8];
        } else if ((a === 3 && b === 4) || (a === 4 && b === 3)) {
          // Components 3–4: SU(2) weak → W±
          sector = v[3] * v[4] > 0 ? "weak" : "weak";
          color = v[3] > 0 ? COL.wplus : COL.wminus;
        } else if ((a === 5 && b === 6) || (a === 6 && b === 5)) {
          // Components 5–6: U(1) photon
          sector = "photon";
          color = COL.photon;
        } else if (b === 7 || a === 7) {
          // Component 7: Higgs / gravitational
          sector = "higgs";
          color = COL.higgs;
        } else if ((a <= 2 && b >= 3 && b <= 4) || (b <= 2 && a >= 3 && a <= 4)) {
          // Mixed color × weak: quarks (gauge sector)
          sector = "gluon";
          color = GLUON_COLOR_PALETTE[(a + b) % 8];
        } else {
          sector = "gluon";
          color = GLUON_COLOR_PALETTE[i % 8];
        }
        map.push({ sector, color, isHalf: false, generation: 0 });
      } else {
        // Half-integer roots: fermions
        // Count negative signs to determine generation and chirality
        let negCount = 0;
        for (let d = 0; d < 8; d++) if (v[d] < 0) negCount++;
        // even negCount → particle; odd → antiparticle (within half-integer set)
        const gen = negCount % 3; // approximate generation from minus-sign count
        // Determine color charge: first 3 components indicate color
        const colorIdx = Math.round(Math.abs(v[0]) + Math.abs(v[1]) * 2 + Math.abs(v[2]) * 3) % 3;
        const hasColor = (v[0] !== v[1] || v[1] !== v[2]); // colored if first 3 components differ
        let sector, color;
        const isAnti = (negCount % 2 === 1);
        if (hasColor) {
          if (isAnti) {
            sector = "antiquark";
            color = colorIdx === 0 ? COL.antiquark_r : colorIdx === 1 ? COL.antiquark_g : COL.antiquark_b;
          } else {
            sector = "quark";
            color = colorIdx === 0 ? COL.quark_r : colorIdx === 1 ? COL.quark_g : COL.quark_b;
          }
        } else {
          if (isAnti) {
            sector = negCount > 4 ? "antineutrino" : "antilepton";
            color = negCount > 4 ? COL.antineutrino : COL.antilepton;
          } else {
            sector = negCount > 4 ? "neutrino" : "lepton";
            color = negCount > 4 ? COL.neutrino : COL.lepton;
          }
        }
        map.push({ sector, color, isHalf: true, generation: gen });
      }
    }
    return map;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // SACRED GEOMETRY SYSTEM
  // Each entry defines a quadratic irrational Q that locks the Julia attractor
  // to a specific E8 subgroup.  λ_resonant is the lambda value where c = λ×Q
  // crosses the Julia bifurcation threshold (|c| ≈ 0.25 for ψ^4+c, at the
  // Cantor unit vector projection of ~0.707 for an average E8 root).
  //   λ_resonant = 0.25 / (Q × 0.707)
  // subgroup: the E8 sub-lattice that is maximally resonant with this geometry.
  // vecE8: 8-component reference direction in root space (normalized at runtime).
  // ═══════════════════════════════════════════════════════════════════════════
  const φ = (1 + Math.sqrt(5)) / 2;          // 1.6180…
  const SACRED_GEOMETRIES = [
    // _tintR/G/B: hue of arc filaments when geometry is active
    // breathPhase: phase offset for E8 breath cosine envelope (radians)
    //   — keeps each geometry's visual pulse staggered but harmonious.
    //   Euler Full E8 anchors at 0; mandala-like modes lead slightly.
    { id:'phi',    symbol:'φ',    name:'Golden Ratio',      form:'Flower of Life / Icosahedron',  subgroup:'A4×A4', value: φ,
      vecE8:[φ,1,φ,1,φ,1,φ,1],             lisiExpect:{quark:24,gluon:8,lepton:12,higgs:1}, _tintR:1.0, _tintG:0.84,_tintB:0.0,  breathPhase: Math.PI/6           },
    { id:'sqrt2',  symbol:'√2',   name:'Square Root 2',     form:'Square / Octahedron',           subgroup:'D4×D4', value: Math.sqrt(2),
      vecE8:[1,1,0,0,1,1,0,0],             lisiExpect:{quark:16,gluon:8,lepton:8,higgs:1},  _tintR:0.4, _tintG:0.7, _tintB:1.0,  breathPhase: 5*Math.PI/6         },
    { id:'sqrt3',  symbol:'√3',   name:'Square Root 3',     form:"Hexagon / Metatron's Cube",     subgroup:'E6×A2', value: Math.sqrt(3),
      vecE8:[1,1,1,0,1,1,1,0],             lisiExpect:{quark:18,gluon:8,lepton:6,higgs:1},  _tintR:0.0, _tintG:1.0, _tintB:0.5,  breathPhase: Math.PI/3           },
    { id:'sqrt5',  symbol:'√5',   name:'Square Root 5',     form:'Pentagon / Dodecahedron',       subgroup:'H4',    value: Math.sqrt(5),
      vecE8:[φ,1,0,0,φ,1,0,0],             lisiExpect:{quark:20,gluon:8,lepton:10,higgs:1}, _tintR:1.0, _tintG:0.3, _tintB:0.8,  breathPhase: 7*Math.PI/6         },
    { id:'phi2',   symbol:'φ²',   name:'Phi Squared',       form:'Double Golden / Dodecahedron',  subgroup:'H4↑',   value: φ*φ,
      vecE8:[φ,φ,1,1,φ,φ,1,1],             lisiExpect:{quark:24,gluon:8,lepton:12,higgs:2}, _tintR:1.0, _tintG:0.6, _tintB:0.1,  breathPhase: 11*Math.PI/6        },
    { id:'invphi', symbol:'1/φ',  name:'Inverse Phi',       form:'Vesica Piscis / Seed of Life',  subgroup:'G2',    value: 1/φ,
      vecE8:[1,φ,1,φ,1,φ,1,φ],             lisiExpect:{quark:12,gluon:8,lepton:6,higgs:1},  _tintR:0.6, _tintG:0.0, _tintB:1.0,  breathPhase: Math.PI/2           },
    { id:'sqrt6',  symbol:'√6',   name:'Square Root 6',     form:'Icosidodecahedron',             subgroup:'F4',    value: Math.sqrt(6),
      vecE8:[1,1,1,1,1,1,0,0],             lisiExpect:{quark:18,gluon:8,lepton:6,higgs:0},  _tintR:0.0, _tintG:0.9, _tintB:1.0,  breathPhase: 3*Math.PI/2         },
    { id:'sqrt7',  symbol:'√7',   name:'Square Root 7',     form:'Heptagonal Star',               subgroup:'A7',    value: Math.sqrt(7),
      vecE8:[1,1,1,1,1,1,1,0],             lisiExpect:{quark:21,gluon:7,lepton:7,higgs:0},  _tintR:0.8, _tintG:0.0, _tintB:0.9,  breathPhase: 4*Math.PI/3         },
    { id:'piphi',  symbol:'π/φ',  name:'Pi over Phi',       form:'Phi–Pi Bridge / Torus',         subgroup:'E7',    value: Math.PI/φ,
      vecE8:[Math.PI,φ,1,0,Math.PI,φ,1,0], lisiExpect:{quark:18,gluon:8,lepton:12,higgs:1}, _tintR:1.0, _tintG:0.5, _tintB:0.2,  breathPhase: 2*Math.PI/3         },
    { id:'euler',  symbol:'e',    name:"Euler's Number",    form:'Natural Spiral / Full E8',      subgroup:'E8',    value: Math.E,
      vecE8:[Math.E,1,Math.E,1,1,Math.E,1,1], lisiExpect:{quark:24,gluon:8,lepton:12,higgs:1}, _tintR:0.9, _tintG:1.0, _tintB:0.9, breathPhase: 0                  },
  ];

  // Precompute λ_resonant for each geometry (Julia bifurcation threshold)
  // c_bifurcation ≈ 0.25 for ψ^4+c; projection factor 0.707 = 1/√2 (avg E8 root)
  SACRED_GEOMETRIES.forEach(g => {
    g.lambdaResonant = 0.25 / (g.value * 0.707);
  });

  // Normalise each 8D reference vector
  SACRED_GEOMETRIES.forEach(g => {
    const mag = Math.sqrt(g.vecE8.reduce((s,v) => s + v*v, 0));
    g.vecE8 = g.vecE8.map(v => v / mag);
  });

  // ── State: which geometry is active ────────────────────────────────────────
  const sacredState = {
    geoIdx: 0,          // index into SACRED_GEOMETRIES
    resonance: new Float32Array(240),   // per-root resonance for active geometry
    geoOverlap: new Float32Array(SACRED_GEOMETRIES.length), // per-geo atom overlap
    lisiCounts: {},     // particle counts at current geometry resonance
    lambdaTarget: SACRED_GEOMETRIES[0].lambdaResonant,
    lambdaCurrent: 0,
  };

  // ── Precompute 240×10 resonance table ──────────────────────────────────────
  // resonanceTable[i*N + g] = normalised |dot(root_i, vec_g)|, the geometric
  // affinity of root i for geometry g.
  const SG_N = SACRED_GEOMETRIES.length;
  const resonanceTable = new Float32Array(240 * SG_N);

  function buildResonanceTable(roots) {
    // Find max per geometry for normalisation
    const maxPerGeo = new Float32Array(SG_N);
    for (let i = 0; i < roots.length; i++) {
      const r = roots[i];
      for (let g = 0; g < SG_N; g++) {
        const v = SACRED_GEOMETRIES[g].vecE8;
        let dot = 0;
        for (let d = 0; d < 8; d++) dot += r[d] * v[d];
        const val = Math.abs(dot);
        resonanceTable[i * SG_N + g] = val;
        if (val > maxPerGeo[g]) maxPerGeo[g] = val;
      }
    }
    // Normalise each geometry column to [0,1]
    for (let i = 0; i < roots.length; i++) {
      for (let g = 0; g < SG_N; g++) {
        if (maxPerGeo[g] > 0)
          resonanceTable[i * SG_N + g] /= maxPerGeo[g];
      }
    }
  }

  // ── Update active-geometry resonance array ─────────────────────────────────
  function updateSacredResonance(geoIdx) {
    for (let i = 0; i < 240; i++)
      sacredState.resonance[i] = resonanceTable[i * SG_N + geoIdx];
  }

  // ── Compute Lisi particle counts for roots above threshold ─────────────────
  function computeLisiCounts(lisiMap, threshold) {
    const counts = {};
    for (let i = 0; i < 240; i++) {
      if (sacredState.resonance[i] >= threshold) {
        const s = lisiMap[i].sector;
        counts[s] = (counts[s] || 0) + 1;
      }
    }
    return counts;
  }

  // ── Compute per-geometry overlap with current element's active roots ────────
  function computeAtomGeoOverlap(cascadeAct, threshold) {
    for (let g = 0; g < SG_N; g++) {
      let sum = 0, n = 0;
      for (let i = 0; i < 240; i++) {
        if (cascadeAct[i] > threshold) {
          sum += resonanceTable[i * SG_N + g];
          n++;
        }
      }
      sacredState.geoOverlap[g] = n > 0 ? sum / n : 0;
    }
  }

  // ── Lambda-follows-Q: smoothly steer lambdaNow toward geometry's λ_resonant ─
  function steerLambdaToGeometry(dt) {
    const geo = SACRED_GEOMETRIES[sacredState.geoIdx];
    sacredState.lambdaTarget = geo.lambdaResonant;
    // Exponential approach: τ ≈ 0.8 s
    const alpha = 1 - Math.exp(-dt / 0.8);
    sacredState.lambdaCurrent += (sacredState.lambdaTarget - sacredState.lambdaCurrent) * alpha;
    state.lambdaNow = sacredState.lambdaCurrent;
    // Mirror to UI slider if present
    if (ui.lambdaSlider) {
      ui.lambdaSlider.value = sacredState.lambdaCurrent.toFixed(4);
      if (ui.lambdaSliderN) ui.lambdaSliderN.value = sacredState.lambdaCurrent.toFixed(4);
    }
  }

  // ── Q value for current geometry → overrides qState.saddle in Julia c calc ─
  function sacredQValue() {
    return SACRED_GEOMETRIES[sacredState.geoIdx].value;
  }

  // Maps entry.sector strings to backend _compute_sector_projections keys.
  function smSectorActivation(entry, bridge, qState, lam = state.lambdaNow) {
    // Atomic particle activation is GeV-scale and Higgs VEV gated (atomically correct).
    // Backend QTomo sector projections belong in the field layer (hair flux, confinement)
    // and the QTomo feedback loop — not here. Lambda perturbs the field; it does not gate
    // particle appearance. Activation is: SU(2) base → leakage at threshold → lock at
    // symmetry breaking and purity exchange.
    const colliderGate = env.colliderOn ? clamp01(state.collider.qSaddleAB + 0.5 * clamp01(state.collider.lambdaBoost / 1.8)) : 0;
    const alphaProfile = fineStructureProfile(lam);
    const symmetryBreakGate = smooth01(clamp01((state.higgsVev - 0.05) / 0.16));
    // Higgs VEV gate: W/Z require VEV to be established before acquiring mass.
    // Threshold 0.08 — below this the EW sector hasn't broken symmetry yet.
    const vevGate = smooth01(clamp01((state.higgsVev - 0.08) / 0.12));
    let activation = 1;
    if (entry.sector === "quark" || entry.sector === "antiquark") {
      // Generation-1 quarks (u, d) are confined inside nucleons — floor ramps up with lambda
      // so they appear as the field builds. Heavy quarks (gen 2+3) require collider energy.
      const isGen1 = (entry.generation || 1) === 1;
      const lamFloor = smooth01(clamp01((lam - 0.12) / 0.18));
      const quarkFloor = isGen1 && (state.elementDerived?.protonCount || 0) > 0 ? 0.28 * lamFloor : 0;
      const quarkDynamic =
        smooth01(clamp01((0.42 * bridge.confine + 0.46 * state.higgsVev + 0.12 * colliderGate - 0.08) / 0.26)) *
        symmetryBreakGate * lamFloor;  // gate on lambda — higgsVev alone must not keep quarks visible at lam=0
      activation = Math.max(quarkFloor, quarkDynamic);
    } else if (entry.sector === "gluon") {
      // Gluons: purely QCD. Use backend confine_pressure when available — the field
      // feed is the live QCD tracker. Fall back to heuristic bridge.confine.
      // Floor of 0.30 because gluons are permanently present inside any nucleon.
      const _beField = state.pythonE8?.field;
      const effConfineQCD = (_beField?.source === 'backend')
        ? clamp01(0.60 * _beField.confine_pressure + 0.40 * bridge.confine)
        : bridge.confine;
      const lamFloorG = smooth01(clamp01((lam - 0.12) / 0.18));
      const qcdFloor = (state.elementDerived?.protonCount || 0) > 0 ? 0.30 * lamFloorG : 0;
      activation = Math.max(qcdFloor, smooth01(clamp01((effConfineQCD - 0.02) / 0.18)));
    } else if (entry.sector === "photon") {
      // Photons: EM floor gates on lambda — EM coupling builds as the field energises.
      const lamFloorGamma = smooth01(clamp01((lam - 0.08) / 0.15));
      const electronFloor = (state.elementDerived?.electronCount || 0) > 0 ? 0.22 * lamFloorGamma : 0;
      const emDynamic = smooth01(clamp01(
        (0.30 * bridge.attract + 0.24 * state.higgsVev + 0.14 * alphaProfile.emLike +
         0.10 * alphaProfile.lock + 0.14 * colliderGate - 0.06) / 0.22
      ));
      activation = Math.max(electronFloor, emDynamic, 0.5 * clamp01(state.lightChannelLatch || 0));
    } else if (entry.sector === "lepton" || entry.sector === "antilepton") {
      // Leptons: gate on lambda — fermions don't appear without field energy.
      const lamFloorL = smooth01(clamp01((lam - 0.10) / 0.18));
      activation = lamFloorL * smooth01(clamp01(
        (0.30 * bridge.attract + 0.24 * state.higgsVev + 0.18 * alphaProfile.emLike + 0.14 * alphaProfile.lock + 0.14 * colliderGate - 0.08) / 0.24
      ));
    } else if (entry.sector === "weak") {
      // W± and Z0 (80–91 GeV): require VEV to be established, then gate on higgsPerturb.
      // vevGate ensures Higgs sphere precedes boson emergence.
      activation = vevGate * smooth01(clamp01((state.higgsPerturb + 0.16 * colliderGate - 0.04) / 0.14));
    } else if (entry.sector === "higgs") {
      // Higgs particle (125 GeV): heaviest standard boson — higher threshold than W/Z.
      // Requires both VEV and stronger perturbation before the resonance is visible.
      activation = vevGate * smooth01(clamp01((state.higgsPerturb + 0.16 * colliderGate - 0.10) / 0.14));
    } else if (entry.sector === "neutrino" || entry.sector === "antineutrino") {
      // Neutrinos: gate on lambda — they emerge only after field energy builds.
      const lamFloorN = smooth01(clamp01((lam - 0.15) / 0.18));
      activation = lamFloorN * smooth01(clamp01((0.34 * qState.saddle + 0.46 * state.higgsPerturb + 0.20 * colliderGate - 0.08) / 0.22));
    }
    const massState = effectiveMassState(entry, lam);
    return activation * (massState.massive ? massState.visibleFrac : 1);
  }

  const ui = {
    elementPreset: document.getElementById("elementPreset"),
    elementSymbol: document.getElementById("elementSymbol"),
    atomicNumber: document.getElementById("atomicNumber"),
    atomicMass: document.getElementById("atomicMass"),
    ionCharge: document.getElementById("ionCharge"),
    applyElement: document.getElementById("applyElement"),
    mode: document.getElementById("mode"),
    lamMode: document.getElementById("lamMode"),
    lamStatic: document.getElementById("lamStatic"),
    lamStaticN: document.getElementById("lamStaticN"),
    lamMax: document.getElementById("lamMax"),
    lamMaxN: document.getElementById("lamMaxN"),
    lamMin: document.getElementById("lamMin"),
    lamMinN: document.getElementById("lamMinN"),
    lamFloor: document.getElementById("lamFloor"),
    lamFloorN: document.getElementById("lamFloorN"),
    tSweep: document.getElementById("tSweep"),
    tSweepN: document.getElementById("tSweepN"),
    bandPreview: document.getElementById("bandPreview"),
    fineStructureOn: document.getElementById("fineStructureOn"),
    fineStructureGain: document.getElementById("fineStructureGain"),
    fineStructureGainN: document.getElementById("fineStructureGainN"),
    clockOn: document.getElementById("clockOn"),
    clockSpecies: document.getElementById("clockSpecies"),
    clockVisualMode: document.getElementById("clockVisualMode"),
    clockReferenceGHz: document.getElementById("clockReferenceGHz"),
    clockReferenceGHzN: document.getElementById("clockReferenceGHzN"),
    clockReferencePs: document.getElementById("clockReferencePs"),
    clockReferencePsN: document.getElementById("clockReferencePsN"),
    clockLambdaStepSec: document.getElementById("clockLambdaStepSec"),
    clockLambdaStepSecN: document.getElementById("clockLambdaStepSecN"),
    clockEntangledOn: document.getElementById("clockEntangledOn"),
    clockEntGain: document.getElementById("clockEntGain"),
    clockEntGainN: document.getElementById("clockEntGainN"),
    clockGain: document.getElementById("clockGain"),
    clockGainN: document.getElementById("clockGainN"),
    applyClockPreset: document.getElementById("applyClockPreset"),
    lockClockPeriod: document.getElementById("lockClockPeriod"),
    erasureOn: document.getElementById("erasureOn"),
    erasureGain: document.getElementById("erasureGain"),
    erasureGainN: document.getElementById("erasureGainN"),
    simRate: document.getElementById("simRate"),
    simRateN: document.getElementById("simRateN"),
    bathGHz: document.getElementById("bathGHz"),
    bathGHzN: document.getElementById("bathGHzN"),
    tScale: document.getElementById("tScale"),
    tScaleN: document.getElementById("tScaleN"),
    qtomoLambdaOn: document.getElementById("qtomoLambdaOn"),
    qtomoMemoryOn: document.getElementById("qtomoMemoryOn"),
    qtomoKRunning: document.getElementById("lqg-k-running"),
    diagQtomo: document.getElementById("diagQtomo"),
    omegaGain: document.getElementById("omegaGain"),
    omegaGainN: document.getElementById("omegaGainN"),
    gLam: document.getElementById("gLam"),
    gLamN: document.getElementById("gLamN"),
    eps: document.getElementById("eps"),
    epsN: document.getElementById("epsN"),
    k1: document.getElementById("k1"),
    k1N: document.getElementById("k1N"),
    k2: document.getElementById("k2"),
    k2N: document.getElementById("k2N"),
    saddle: document.getElementById("saddle"),
    saddleN: document.getElementById("saddleN"),
    kappa: document.getElementById("kappa"),
    kappaN: document.getElementById("kappaN"),
    noether: document.getElementById("noether"),
    noetherN: document.getElementById("noetherN"),
    gen: document.getElementById("gen"),
    u1On: document.getElementById("u1On"),
    u1g: document.getElementById("u1g"),
    u1gN: document.getElementById("u1gN"),
    eN: document.getElementById("eN"),
    eNN: document.getElementById("eNN"),
    eAttract: document.getElementById("eAttract"),
    eAttractN: document.getElementById("eAttractN"),
    eRepel: document.getElementById("eRepel"),
    eRepelN: document.getElementById("eRepelN"),
    orbitMix: document.getElementById("orbitMix"),
    orbitMixN: document.getElementById("orbitMixN"),
    cloudNoise: document.getElementById("cloudNoise"),
    cloudNoiseN: document.getElementById("cloudNoiseN"),
    hairOn: document.getElementById("hairOn"),
    hairGain: document.getElementById("hairGain"),
    hairGainN: document.getElementById("hairGainN"),
    polGain: document.getElementById("polGain"),
    polGainN: document.getElementById("polGainN"),
    cancelGain: document.getElementById("cancelGain"),
    cancelGainN: document.getElementById("cancelGainN"),
    whiteRad: document.getElementById("whiteRad"),
    whiteRadN: document.getElementById("whiteRadN"),
    bloomBtn: document.getElementById("bloomBtn"),
    bloomOn: document.getElementById("bloomOn"),
    bloomGain: document.getElementById("bloomGain"),
    bloomGainN: document.getElementById("bloomGainN"),
    bloomRadius: document.getElementById("bloomRadius"),
    bloomRadiusN: document.getElementById("bloomRadiusN"),
    bloomOpacity: document.getElementById("bloomOpacity"),
    bloomOpacityN: document.getElementById("bloomOpacityN"),
    bloomFeather: document.getElementById("bloomFeather"),
    bloomFeatherN: document.getElementById("bloomFeatherN"),
    sceneBrightness: document.getElementById("sceneBrightness"),
    sceneBrightnessN: document.getElementById("sceneBrightnessN"),
    flashBoost: document.getElementById("flashBoost"),
    flashBoostN: document.getElementById("flashBoostN"),
    blochSize: document.getElementById("blochSize"),
    blochSizeN: document.getElementById("blochSizeN"),
    atomicScaleOffset: document.getElementById("atomicScaleOffset"),
    atomicScaleOffsetN: document.getElementById("atomicScaleOffsetN"),
    pointerSize: document.getElementById("pointerSize"),
    pointerSizeN: document.getElementById("pointerSizeN"),
    uiElectronSize: document.getElementById("uiElectronSize"),
    uiElectronSizeN: document.getElementById("uiElectronSizeN"),
    uiElectronGlow: document.getElementById("uiElectronGlow"),
    uiElectronGlowN: document.getElementById("uiElectronGlowN"),
    uiElectronOpacity: document.getElementById("uiElectronOpacity"),
    uiElectronOpacityN: document.getElementById("uiElectronOpacityN"),
    uiFieldSize: document.getElementById("uiFieldSize"),
    uiFieldSizeN: document.getElementById("uiFieldSizeN"),
    uiFieldGlow: document.getElementById("uiFieldGlow"),
    uiFieldGlowN: document.getElementById("uiFieldGlowN"),
    uiFieldOpacity: document.getElementById("uiFieldOpacity"),
    uiFieldOpacityN: document.getElementById("uiFieldOpacityN"),
    valenceCoreFocus: document.getElementById("valenceCoreFocus"),
    uiProtonSize: document.getElementById("uiProtonSize"),
    uiProtonSizeN: document.getElementById("uiProtonSizeN"),
    uiProtonGlow: document.getElementById("uiProtonGlow"),
    uiProtonGlowN: document.getElementById("uiProtonGlowN"),
    uiProtonOpacity: document.getElementById("uiProtonOpacity"),
    uiProtonOpacityN: document.getElementById("uiProtonOpacityN"),
    uiHiggsSize: document.getElementById("uiHiggsSize"),
    uiHiggsSizeN: document.getElementById("uiHiggsSizeN"),
    uiHiggsGlow: document.getElementById("uiHiggsGlow"),
    uiHiggsGlowN: document.getElementById("uiHiggsGlowN"),
    uiHiggsOpacity: document.getElementById("uiHiggsOpacity"),
    uiHiggsOpacityN: document.getElementById("uiHiggsOpacityN"),
    uiHiggsHaloSize: document.getElementById("uiHiggsHaloSize"),
    uiHiggsHaloSizeN: document.getElementById("uiHiggsHaloSizeN"),
    uiHiggsHaloGlow: document.getElementById("uiHiggsHaloGlow"),
    uiHiggsHaloGlowN: document.getElementById("uiHiggsHaloGlowN"),
    uiHiggsHaloOpacity: document.getElementById("uiHiggsHaloOpacity"),
    uiHiggsHaloOpacityN: document.getElementById("uiHiggsHaloOpacityN"),
    uiHiggsCoreSize: document.getElementById("uiHiggsCoreSize"),
    uiHiggsCoreSizeN: document.getElementById("uiHiggsCoreSizeN"),
    uiHiggsCoreGlow: document.getElementById("uiHiggsCoreGlow"),
    uiHiggsCoreGlowN: document.getElementById("uiHiggsCoreGlowN"),
    uiHiggsCoreOpacity: document.getElementById("uiHiggsCoreOpacity"),
    uiHiggsCoreOpacityN: document.getElementById("uiHiggsCoreOpacityN"),
    uiHiggsBosonSize: document.getElementById("uiHiggsBosonSize"),
    uiHiggsBosonSizeN: document.getElementById("uiHiggsBosonSizeN"),
    uiHiggsBosonGlow: document.getElementById("uiHiggsBosonGlow"),
    uiHiggsBosonGlowN: document.getElementById("uiHiggsBosonGlowN"),
    uiHiggsBosonOpacity: document.getElementById("uiHiggsBosonOpacity"),
    uiHiggsBosonOpacityN: document.getElementById("uiHiggsBosonOpacityN"),
    uiHairOpacity: document.getElementById("uiHairOpacity"),
    uiHairOpacityN: document.getElementById("uiHairOpacityN"),
    uiHairLength: document.getElementById("uiHairLength"),
    uiHairLengthN: document.getElementById("uiHairLengthN"),
    uiHairGlow: document.getElementById("uiHairGlow"),
    uiHairGlowN: document.getElementById("uiHairGlowN"),
    uiHairLambdaDrive: document.getElementById("uiHairLambdaDrive"),
    uiHairLambdaDriveN: document.getElementById("uiHairLambdaDriveN"),
    hairConfineGain: document.getElementById("hairConfineGain"),
    hairConfineGainN: document.getElementById("hairConfineGainN"),
    hairScreenGain: document.getElementById("hairScreenGain"),
    hairScreenGainN: document.getElementById("hairScreenGainN"),
    hairVividGain: document.getElementById("hairVividGain"),
    hairVividGainN: document.getElementById("hairVividGainN"),
    experimentBtn: document.getElementById("experimentBtn"),
    colliderBtn: document.getElementById("colliderBtn"),
    colliderControls: document.getElementById("colliderControls"),
    colliderHudGroup: document.getElementById("colliderHudGroup"),
    colliderOn: document.getElementById("colliderOn"),
    colliderGaugeOn: document.getElementById("colliderGaugeOn"),
    colliderStyle: document.getElementById("colliderStyle"),
    colliderGamma: document.getElementById("colliderGamma"),
    colliderGammaN: document.getElementById("colliderGammaN"),
    colliderSeparation: document.getElementById("colliderSeparation"),
    colliderSeparationN: document.getElementById("colliderSeparationN"),
    colliderOverlap: document.getElementById("colliderOverlap"),
    colliderOverlapN: document.getElementById("colliderOverlapN"),
    colliderShower: document.getElementById("colliderShower"),
    colliderShowerN: document.getElementById("colliderShowerN"),
    runBtn: document.getElementById("runBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    stepBtn: document.getElementById("stepBtn"),
    resetStable: document.getElementById("resetStable"),
    resetZero: document.getElementById("resetZero"),
    diag: document.getElementById("diag"),
    diagField: document.getElementById("diagField"),
    diagDark: document.getElementById("diagDark"),
    diagEnergy: document.getElementById("diagEnergy"),
    diagClock: document.getElementById("diagClock"),
    diagBloom: document.getElementById("diagBloom"),
    diagKernel: document.getElementById("diagKernel"),
    diagErasure: document.getElementById("diagErasure"),
    diagBench: document.getElementById("diagBench"),
    diagSu2: document.getElementById("diagSu2"),
    su2Trace: document.getElementById("su2Trace"),
    su2Binary: document.getElementById("su2Binary"),
    diagCollider: document.getElementById("diagCollider"),
    diagColliderEnergy: document.getElementById("diagColliderEnergy"),
    colliderPlot: document.getElementById("colliderPlot"),
    colliderEnergyPlot: document.getElementById("colliderEnergyPlot"),
    clockPlot: document.getElementById("clockPlot"),
    kernelPlot: document.getElementById("kernelPlot"),
    erasurePlot: document.getElementById("erasurePlot"),
    diagU1: document.getElementById("diagU1"),
    diagSu3: document.getElementById("diagSu3"),
    diagSM: document.getElementById("diagSM"),
    legendDisclaimer: document.getElementById("legendDisclaimer"),
    t1: document.getElementById("t1"),
    t2: document.getElementById("t2"),
    t3: document.getElementById("t3"),
    t4: document.getElementById("t4"),
    t5: document.getElementById("t5"),
    t6: document.getElementById("t6"),
    tKernel: document.getElementById("tKernel"),
    tErasure: document.getElementById("tErasure"),
    tCollider: document.getElementById("tCollider"),
    tColliderEnergy: document.getElementById("tColliderEnergy"),
    tClock: document.getElementById("tClock"),
    tTrace: document.getElementById("tTrace"),
    plot1: document.getElementById("plot1"),
    plot2: document.getElementById("plot2"),
    plot3: document.getElementById("plot3"),
    plot4: document.getElementById("plot4"),
    plot5: document.getElementById("plot5"),
    plot6: document.getElementById("plot6"),
    renderPreview: document.getElementById("renderPreview"),
    renderStatus: document.getElementById("renderStatus"),
    renderFrame: document.getElementById("renderFrame"),
    renderMetrics: document.getElementById("renderMetrics"),
    erasureDebug: document.getElementById("erasureDebug"),
    captureRender: document.getElementById("captureRender"),
    playRender: document.getElementById("playRender"),
    replayRender: document.getElementById("replayRender"),
    stopRender: document.getElementById("stopRender"),
    prevRender: document.getElementById("prevRender"),
    nextRender: document.getElementById("nextRender"),
    playbackRate: document.getElementById("playbackRate"),
    playbackRateN: document.getElementById("playbackRateN"),
    diagE8: document.getElementById("diagE8"),
    diagSacred: document.getElementById("diagSacred"),
    sacredGeoActive: document.getElementById("sacredGeoActive"),
    sacredGeoSelect: document.getElementById("sacredGeoSelect"),
    sacredGeoInfo: document.getElementById("sacredGeoInfo"),
    e8GeoBoost: document.getElementById("e8GeoBoost"),
    e8GeoBoostN: document.getElementById("e8GeoBoostN"),
    e8Visible: document.getElementById("e8Visible"),
    e8OverlayOnly: document.getElementById("e8OverlayOnly"),
    e8ShellScale: document.getElementById("e8ShellScale"),
    e8ShellScaleN: document.getElementById("e8ShellScaleN"),
    e8NodeSize: document.getElementById("e8NodeSize"),
    e8NodeSizeN: document.getElementById("e8NodeSizeN"),
    e8NodeOpacity: document.getElementById("e8NodeOpacity"),
    e8NodeOpacityN: document.getElementById("e8NodeOpacityN"),
    e8HaloSize: document.getElementById("e8HaloSize"),
    e8HaloSizeN: document.getElementById("e8HaloSizeN"),
    e8HaloGlow: document.getElementById("e8HaloGlow"),
    e8HaloGlowN: document.getElementById("e8HaloGlowN"),
    e8ArcOpacity: document.getElementById("e8ArcOpacity"),
    e8ArcOpacityN: document.getElementById("e8ArcOpacityN"),
    e8ArcGlow: document.getElementById("e8ArcGlow"),
    e8ArcGlowN: document.getElementById("e8ArcGlowN"),
    e8ArcContrast: document.getElementById("e8ArcContrast"),
    e8ArcContrastN: document.getElementById("e8ArcContrastN"),
    e8JuliaAct: document.getElementById("e8JuliaAct"),
    e8JuliaActN: document.getElementById("e8JuliaActN"),
    e8JuliaOpacity: document.getElementById("e8JuliaOpacity"),
    e8JuliaOpacityN: document.getElementById("e8JuliaOpacityN"),
    e8JuliaSize: document.getElementById("e8JuliaSize"),
    e8JuliaSizeN: document.getElementById("e8JuliaSizeN"),
    e8JuliaGlow: document.getElementById("e8JuliaGlow"),
    e8JuliaGlowN: document.getElementById("e8JuliaGlowN"),
    e8JuliaContrast: document.getElementById("e8JuliaContrast"),
    e8JuliaContrastN: document.getElementById("e8JuliaContrastN"),
    e8RidgeBias:  document.getElementById("e8RidgeBias"),
    e8RidgeBiasN: document.getElementById("e8RidgeBiasN"),
    e8JuliaSat:  document.getElementById("e8JuliaSat"),
    e8JuliaSatN: document.getElementById("e8JuliaSatN"),
    poleLabels: document.getElementById("poleLabels"),
    cameraFrontOnly: document.getElementById("cameraFrontOnly"),
    cameraZoom: document.getElementById("cameraZoom"),
    cameraZoomN: document.getElementById("cameraZoomN"),
    cameraYaw: document.getElementById("cameraYaw"),
    cameraYawN: document.getElementById("cameraYawN"),
    cameraPitch: document.getElementById("cameraPitch"),
    cameraPitchN: document.getElementById("cameraPitchN"),
    cameraComplexityLock: document.getElementById("cameraComplexityLock"),
    cameraFocusNode: document.getElementById("cameraFocusNode"),
    cameraFocusNodeOn: document.getElementById("cameraFocusNodeOn"),
    cameraJuliaLock: document.getElementById("cameraJuliaLock"),
    cameraPointerFaceViewer: document.getElementById("cameraPointerFaceViewer"),
    cameraPointerCardinal: document.getElementById("cameraPointerCardinal"),
    flashBoost: document.getElementById("flashBoost"),
    flashBoostN: document.getElementById("flashBoostN"),
    bathSpriteSize: document.getElementById("bathSpriteSize"),
    bathSpriteSizeN: document.getElementById("bathSpriteSizeN"),
    bathSpriteOpacity: document.getElementById("bathSpriteOpacity"),
    bathSpriteOpacityN: document.getElementById("bathSpriteOpacityN"),
    bathSpriteGlow: document.getElementById("bathSpriteGlow"),
    bathSpriteGlowN: document.getElementById("bathSpriteGlowN"),
    bathSpriteIntensity: document.getElementById("bathSpriteIntensity"),
    bathSpriteIntensityN: document.getElementById("bathSpriteIntensityN")
  };

  const env = {
    mode: "A",
    lamMode: "static",
    lamStatic: 0.0,
    lamMax: 1.0,
    lamMin: 0.0,
    lamFloor: 0.23,
    tSweep: 300,
    previewBand: "0.70-0.80",
    fineStructureOn: true,
    fineStructureGain: 1.0,
    clockOn: false,
    clockSpecies: "cs133",
    clockVisualMode: "off",
    clockReferenceGHz: 9.192631770,
    clockLambdaStepSec: 1.0,
    clockEntangledOn: true,
    clockEntGain: 1.0,
    clockGain: 1.0,
    erasureOn: true,
    erasureGain: 1.0,
    simRate: 1.2,
    bathGHz: 833,
    tScale: 1.0,
    qtomoLambdaOn: true,
    qtomoMemoryOn: true,
    qtomoKRunning: true,
    valenceCoreFocus: true,
    omegaGain: 1.0,
    gLam: 2.6,
    eps: 0.28,
    k1: 0.33,
    k2: 0.77,
    saddle: 0.335,
    kappa: 0.337,
    noether: 1.219,
    hairOn: true,
    hairGain: 0.52,
    polGain: 0.58,
    cancelGain: 0.85,
    whiteRad: 0.065,
    bloomOn: true,
    blochSize: 1.0,          // B3: Bloch sphere / atomic scene scale
    atomicScaleOffset: 0.0,  // Visual-only delta on top of blochSize. 0=no change, ±=grow/shrink
    pointerSize: 1.0,        // B3: pointer arrow scale
    ...DEFAULT_UI_SETTINGS,
    u1On: true,
    u1g: 1.0,
    eN: 6,
    eAttract: 1.45,
    eRepel: 1.35,
    orbitMix: 1.2,
    cloudNoise: 0.42,
    gen: "lam6",
    uiMode: "experiment",
    colliderOn: false,
    colliderGaugeOn: false,
    colliderStyle: "pedagogy",
    colliderGamma: 7.0,
    colliderSeparation: 1.12,
    colliderOverlap: 0.55,
    colliderShower: 1.20,
    // E8 overlay controls
    e8ShellScale: 1.0,
    e8NodeSize: 1.0,
    e8NodeOpacity: 0.9,
    e8HaloSize: 0.05,
    e8HaloGlow: 0.5,
    e8ArcOpacity: 0.5,
    e8ArcGlow: 1.0,
    e8ArcContrast: 1.0,
    e8JuliaAct: 1000.0,
    e8JuliaOpacity: 1.44,
    e8JuliaSize: 1.0,
    e8JuliaGlow: 2.0,
    e8JuliaContrast: 0.03,
    e8RidgeBias: 3.0,
    e8JuliaSat: 100,  // default: strong ridge bias — geometry filaments visible
    e8Visible: true,
    e8OverlayOnly: false,
    sacredGeoActive: false,
    sacredGeoIdx: 0,
    e8GeoBoost: 2.5,
    // Camera panel
    poleLabels: false,
    cameraFrontOnly: false,
    cameraZoom: 0.489,
    cameraYaw: 0,
    cameraPitch: 0,
    cameraComplexityLock: false,
    cameraFocusNode: 0,
    cameraFocusNodeOn: false,
    cameraJuliaLock: false,
    cameraPointerFaceViewer: false,
    cameraPointerCardinal: "",
    bathSpriteSize: 100,
    bathSpriteOpacity: 40,
    bathSpriteGlow: 100,
    bathSpriteIntensity: 100
  };

  const state = {
    running: false,
    tPhysS: 0,
    lambdaClockS: 0,
    shotN: 0,
    lambdaCycleN: 0,
    cycleShot: 0,
    erasureSweepNorm: 0,
    erasureDirection: 1,
    erasureForwardPhase: 0,
    erasureReturnPhase: 0,
    erasureCollision: 0,
    erasureBackflow: 0,
    erasureTunnel: 0,
    erasureRetrace: 0,
    erasurePath: [],
    erasurePathMax: 960,
    prevErasureDirection: 1,
    erasureReplayIndex: -1,
    erasureReplayHoldFrames: 0,
    erasureReplayBenchHits: 0,
    prevCycleN: 0,
    autoKickArmed: true,
    pointerLocked: false,
    pointerLocalLocked: SEED_POINTER_LOCAL.clone(),
    basinTargetLocal: new THREE.Vector3(1, 0, 0),
    basinTransfer: 0,
    pointerManualLocal: SEED_POINTER_LOCAL.clone(),
    qLocal: SEED_POINTER_LOCAL.clone(),
    qMemoryLocal: SEED_POINTER_LOCAL.clone(),
    qScalar: 0.5,
    qMemoryScalar: 0.5,
    qComplex: C(0.5, 0),
    qBath: 0,
    qZTrack: 1,
    qTTrack: 0.5,
    qSaddle: 0.5,
    alphaProfile: {
      alpha0: FINE_STRUCTURE_ALPHA,
      alpha100: FINE_STRUCTURE_100X,
      detune: -FINE_STRUCTURE_100X,
      lock: 0,
      visible: 0,
      latent: 0,
      emLike: 0,
      regulation: 1
    },
    clockBeatPhase: 0,
    clockCycles: 0,
    clockAtomicSeconds: 0,
    clockDriftSeconds: 0,
    clockLastLambdaSeconds: 0,
    clockLastTickIndex: -1,
    clockPulseLife: 0,
    clockPulseStart: new THREE.Vector3(0, 0, 0),
    clockPulseMid: new THREE.Vector3(0, 0, 0),
    clockPulseEnd: new THREE.Vector3(0, 0, 0),
    clockLastRelativeLocal: SEED_POINTER_LOCAL.clone(),
    clockEntangledState: normalizeComplexVector([C(0, 0), C(Math.SQRT1_2, 0), C(-Math.SQRT1_2, 0), C(0, 0)]),
    clockConcurrence: 1,
    clockSingletWeight: 1,
    clockBellPhase: Math.PI,
    lambdaNow: 0,
    bathPhase: 0,
    qKickSource: 0.5,
    psi: C(0.25, 0),
    psiPrev: C(0.25, 0),
    psiQuartic: C(0.00390625, 0),
    psiDrive: C(0, 0),
    psiPhase: 0,
    psiAbs: 0.25,
    memoryKick: 0,
    kernelK: 1,
    k1Effective: 0.33,
    k2Effective: 0.77,
    higgsVev: 0,
    higgsPerturb: 0,
    lightChannelLatch: 0,
    sceneBrightnessLatch: 1.15,
    e8Breath: 0,        // low-passed breath scalar [0,1] — visual-only, never fed to physics
    cantorMean: 0,
    cantorSpread: 0,
    cantorDiag: [],
    dataMatrix: [],
    decoherence: 0,
    lockProgress: 0,
    prevTheta: null,
    prevPhi: null,
    u1Phase: 0,
    u1PhaseUnwrapped: 0,
    rho3: embedToRho3(rho2FromBloch(new THREE.Vector3(0, 0, 1)), 0),
    lastBenchA: null,
    lastLattice: null,
    previewBenchA: null,
    previewLattice: null,
    confinementDirLocal: new THREE.Vector3(0, 0, 1),
    element: { symbol: "C", z: 6, mass: 12.0, ionCharge: 0 },
    elementDerived: null,
    fieldRegistry: [],
    bufMax: 240,
    rx: [],
    ry: [],
    rz: [],
    a1: [],
    a2: [],
    a3: [],
    a8: [],
    r2a1: [],
    r2a2: [],
    r2a3: [],
    P2: [],
    S: [],
    colorOrder: [],
    qZHist: [],
    qTHist: [],
    qSaddleHist: [],
    memoryKickHist: [],
    k1EffHist: [],
    k2EffHist: [],
    kernelHist: [],
    epHist: [],
    handoffHist: [],
    zenoHist: [],
    darwinianHist: [],
    erasureLamHist: [],
    erasureReturnHist: [],
    erasureBackflowHist: [],
    erasureTunnelHist: [],
    psiAbsHist: [],
    psiPhaseHist: [],
    conf: [],
    attract: [],
    cancel: [],
    leak: [],
    decoh: [],
    spread: [],
    orbitFlux: [],
    captureRisk: [],
    rgbR: [],
    rgbG: [],
    rgbB: [],
    W1: [],
    W2: [],
    plaq: [],
    beta: [],
    colliderSaddleHist: [],
    colliderJetsHist: [],
    colliderBoostHist: [],
    colliderEnergyHist: [],
    colliderKineticHist: [],
    colliderAvailHist: [],
    colliderInvariantHist: [],
    clockLockHist: [],
    clockBeatHist: [],
    clockDriftHist: [],
    clockEntHist: [],
    liveMetrics: {
      conf: 0,
      attract: 0,
      cancel: 0,
      spread: 0,
      orbitFlux: 0,
      decoherence: 0,
      q: 0.5,
      qZ: 1,
      qT: 0.5,
      lambdaQ: 0,
      k1Eff: 0.62,
      k2Eff: 0.46,
      p3: 0,
      psiAbs: 0.25,
      psiPhase: 0,
      a3: 0,
      a8: 0,
      colorOrder: 0,
      qLocal: { x: 0, y: 0, z: 1 },
      rgb: { r: 0, g: 0, b: 0 },
      hairDefect: 0,
      smActivity: 0,
      higgsVev: 0,
      effectiveMassMeanGeV: 0,
      massGenerationFraction: 0,
      yukawaMean: 0,
      photonActivation: 0,
      leptonActivation: 0,
      latentLeptonPotential: 0,
      visibleLeptonCoupling: 0,
      photonRelease: 0,
      photonTunnel: 0,
      higgsPhotonLepton: 0,
      lightChannel: 0,
      lightLuminance: 0,
      lightPropagation: 0,
      valenceMotion: 0,
      collisionRadiance: 0,
      alphaLock: 0,
      alphaDetune: 0,
      alphaVisible: 0,
      alphaEmLike: 0,
      coherenceMatch: 0,
      resonance73: 0,
      diffusion73: 0,
      reemerge74: 0,
      quasi73: 0,
      kernelK: 1,
      epDensity: 0,
      antiZenoHandoff: 0,
      zenoDomain: 0,
      darwinianDomain: 0,
      classicalCapture: 0,
      erasureDirection: 1,
      erasureCollision: 0,
      erasureBackflow: 0,
      erasureTunnel: 0,
      restEnergyGeV: 0,
      beamTotalGeV: 0,
      beamKineticGeV: 0,
      availableCollisionGeV: 0,
      colliderEnergyNorm: 0,
      invariantMassGeV: 0,
      invariantMassNorm: 0,
      darkFraction: 0,
      luminousFraction: 1,
      gravSilentFraction: 0,
      colliderSaddle: 0,
      colliderJets: 0,
      colliderBoost: 0
    },
    liveViewFps: 60,
    visualTimeS: 0,
    pointerWorldCached: new THREE.Vector3(0, 0, 1),
    lastHol: { theta: 0, phi: 0, dPhi: 0, dPhase: 0 },
    lastBridge: null,
    pythonE8: {
      available: null,
      pending: false,
      cascadeAct: null,
      rootRadius: null,
      tunnelAct: null,
      kernel: null,
      juliaOverride: null,
      qtomo: null,
      lqg: null,
      thermal: null,
      runtime: null,
      breathRaw: null,
      backendOrigin: null,
      requestSeq: 0
    },
    experiment: {
      pending: false,
      recording: false,
      status: "idle",   // idle | running | done | error | recording
      results: {},
      lastRun: null,
      error: null,
      session: [],      // [{timestamp, results}] accumulated during Play→Stop
      sessionStart: null
    },
    lastHairStats: null,
    lastElectronStats: null,
    lastSmStats: null,
    lastProtonStats: null,
    s13History: { dh: [], pbp: [], cgRes: [], count: 0, baseTau: 0.5 },
    forceVisualRefresh: true,
    forceRenderRefresh: false,
    forceBenchPreview: true,
    lastDiagUpdateMs: 0,
    qTrace: [],
    qBinary: {
      zBit: "0",
      coherenceBit: "0",
      saddleBit: "0",
      xyzBits: "000",
      p0: 1,
      p1: 0,
      traceLocal: { x: 0, y: 0, z: 1 },
      qLocal: { x: 0, y: 0, z: 1 }
    },
    diagCache: {
      main: "",
      field: "",
      dark: "",
      energy: "",
      clock: "",
      bloom: "",
      qtomo: "",
      kernel: "",
      erasure: "",
      bench: "",
      su2: "",
      collider: "",
      colliderEnergy: "",
      u1: "",
      su3: "",
      sm: ""
    },
    collider: {
      qSaddleAB: 0,
      overlap: 0,
      lambdaBoost: 0,
      sharedKick: 0,
      jetMultiplicity: 0,
      showerDensity: 0,
      rapidity: 0,
      trackProgress: 0,
      hasEvent: false,
      beamEnergy: env.colliderGamma,
      energyNorm: 0,
      beamRestGeV: 0,
      beamTotalGeV: 0,
      beamKineticGeV: 0,
      availableCollisionGeV: 0,
      orbitPhase: 0,
      axis: new THREE.Vector3(1, 0, 0),
      eventCenter: new THREE.Vector3(0, 0, 0),
      beamA: {
        qLocal: new THREE.Vector3(-1, 0, 0),
        qScalar: 0.5,
        k1: env.k1,
        k2: env.k2
      },
      beamB: {
        qLocal: new THREE.Vector3(1, 0, 0),
        qScalar: 0.5,
        k1: env.k1,
        k2: env.k2
      }
    },
    colliderBackend: {
      pending: false,
      available: false,
      error: "",
      engine: "pending",
      event: null,
      lastSignature: "",
      lastRequestMs: 0
    },
    capture: {
      active: false,
      duration: 1,
      sampleRate: 1200,
      elapsed: 0,
      nextSampleAt: 0,
      frames: [],
      previewIndex: 0
    },
    playback: {
      active: false,
      fps: 60,
      accumulator: 0
    }
  };

  function pushBuf(arr, v) {
    arr.push(v);
    if (arr.length > state.bufMax) arr.shift();
  }

  function initPanelCollapse() {
    const collapseAllPanelGroups = () => {
      document.querySelectorAll(".panel .group").forEach(group => {
        group.open = false;
      });
    };
    collapseAllPanelGroups();
    document.querySelectorAll(".panel > details").forEach(details => {
      const panel = details.parentElement;
      const sync = () => {
        panel.classList.toggle("collapsed", !details.open);
        if (details.open) collapseAllPanelGroups();
      };
      details.addEventListener("toggle", sync);
      sync();
    });
  }

  function deriveElementState(element) {
    if (!element || element.isOQE || finiteOr(element.z, 0) <= 0 || finiteOr(element.mass, 0) <= 0) {
      return {
        protonCount: 0,
        neutronCount: 0,
        massNumber: 0,
        electronCount: 0,
        neutronExcess: 0,
        neutronRatio: 0,
        upValenceCount: 0,
        downValenceCount: 0,
        valenceQuarkCount: 0,
        massScale: 1,
        shellCount: 0,
        shellSpacing: 0.045,
        cloudRadius: 1.08,
        binding: 0,
        confinementBias: 0,
        chargeDensity: 0,
        cloudBreath: 0
      };
    }
    const z = clamp(Math.round(element.z), 1, 118);
    const mass = Math.max(z, element.mass);
    const massNumber = Math.max(z, Math.round(mass));
    const ionCharge = Math.round(element.ionCharge || 0);
    const electronCount = clamp(z - ionCharge, 0, 128);
    const neutronCount = Math.max(0, massNumber - z);
    const neutronExcess = Math.max(0, mass - z);
    const neutronRatio = neutronCount / Math.max(1, massNumber);
    const massScale = Math.sqrt(mass / 1.008);
    const shellCount = clamp(1 + Math.floor(2 * Math.cbrt(z)), 1, 8);
    const shellSpacing = 0.045 + 0.008 * Math.cbrt(z);
    const cloudRadius = 1.08 + 0.03 * Math.cbrt(z) + 0.02 * neutronRatio;
    const binding = clamp(0.25 + 0.55 * Math.sqrt(z / 92) + 0.18 * neutronRatio, 0.12, 1.3);
    const confinementBias = clamp(0.35 + 0.45 * neutronRatio + 0.20 * Math.sqrt(z / 92), 0.2, 1.25);
    const chargeDensity = clamp(electronCount / Math.max(1, mass), 0.02, 1.25);
    const cloudBreath = 0.012 + 0.008 * Math.sqrt(z / 92);
    const protonCount = z;
    const upValenceCount = 2 * protonCount + neutronCount;
    const downValenceCount = protonCount + 2 * neutronCount;
    const valenceQuarkCount = upValenceCount + downValenceCount;
    return {
      protonCount,
      neutronCount,
      massNumber,
      electronCount,
      neutronExcess,
      neutronRatio,
      upValenceCount,
      downValenceCount,
      valenceQuarkCount,
      massScale,
      shellCount,
      shellSpacing,
      cloudRadius,
      binding,
      confinementBias,
      chargeDensity,
      cloudBreath
    };
  }

  function buildAtomicFieldRegistry(element, derived) {
    const registry = [];
    const colors = ["r", "g", "b"];
    const maxVisible = MAX_FIELD_PARTICLES;
    const massScale = Math.max(1, Math.cbrt(Math.max(1, derived.massNumber)));
    const actualCounts = {
      protons: derived.protonCount,
      neutrons: derived.neutronCount,
      electrons: derived.electronCount,
      up: derived.upValenceCount,
      down: derived.downValenceCount,
      valenceQuarks: derived.valenceQuarkCount,
      gluons: Math.max(8, Math.round(derived.massNumber * 0.65)),
      photons: derived.electronCount > 0 ? Math.max(1, Math.round(Math.sqrt(derived.electronCount) * 2.2)) : 0,
      weak: 3,
      higgs: 1
    };

    const visibleBudget = {
      quarks: Math.min(Math.round(actualCounts.valenceQuarks * 0.75), maxVisible),
      gluons: Math.min(actualCounts.gluons, Math.round((8 + 6 * massScale) * 0.75)),
      photons: Math.min(actualCounts.photons, Math.round((2 + 2 * massScale) * 0.75)),
      weak: actualCounts.weak,
      higgs: actualCounts.higgs
    };

    function pushCopies(makeEntry, actualCount, visibleCount) {
      for (let i = 0; i < visibleCount; i += 1) {
        registry.push({
          ...makeEntry(i),
          index: registry.length,
          actualCount,
          visibleCount,
          sampleWeight: actualCount / Math.max(1, visibleCount),
          orbitSeed: 0.37 + registry.length * 0.61803398875,
          orbitPhase: TAU * ((registry.length * 0.1732050807) % 1)
        });
      }
    }

    const upVisible = Math.min(actualCounts.up, Math.max(1, Math.round(visibleBudget.quarks * (actualCounts.up / Math.max(1, actualCounts.valenceQuarks)))));
    const downVisible = Math.min(actualCounts.down, Math.max(1, visibleBudget.quarks - upVisible));

    pushCopies(i => ({
      label: `u_${colors[i % 3]}_${i}`,
      family: "quark",
      sector: "quark",
      flavor: "u",
      generation: 1,
      color: colors[i % 3],
      colorKey: colors[i % 3],
      charge: 2 / 3,
      t3: 0.5,
      hypercharge: 1 / 6,
      colorRep: "3",
      weakRep: "2",
      massGeV: 0.0022,
      yukawa: fermionYukawaFromMassGeV(0.0022),
      spin: 0.5,
      shellBand: 0
    }), actualCounts.up, upVisible);

    pushCopies(i => ({
      label: `d_${colors[(i + 1) % 3]}_${i}`,
      family: "quark",
      sector: "quark",
      flavor: "d",
      generation: 1,
      color: colors[(i + 1) % 3],
      colorKey: colors[(i + 1) % 3],
      charge: -1 / 3,
      t3: -0.5,
      hypercharge: 1 / 6,
      colorRep: "3",
      weakRep: "2",
      massGeV: 0.0047,
      yukawa: fermionYukawaFromMassGeV(0.0047),
      spin: 0.5,
      shellBand: 0
    }), actualCounts.down, downVisible);

    // Heavy quarks + antiquarks: always in registry but energy-gated by heavyParticleEnergyGate.
    // Collider provides availableCollisionGeV; pair-production thresholds:
    //   s/s̄ ~0.19 GeV, c/c̄ ~2.54 GeV, b/b̄ ~8.36 GeV, t/t̄ ~346 GeV
    const heavyQuarkDefs = [
      { flavor: "s", generation: 2, charge: -1/3, t3: -0.5, massGeV: 0.096,   colorIdx: 0 },
      { flavor: "c", generation: 2, charge:  2/3, t3:  0.5, massGeV: 1.27,    colorIdx: 1 },
      { flavor: "b", generation: 3, charge: -1/3, t3: -0.5, massGeV: 4.18,    colorIdx: 2 },
      { flavor: "t", generation: 3, charge:  2/3, t3:  0.5, massGeV: 172.76,  colorIdx: 0 }
    ];
    for (const hq of heavyQuarkDefs) {
      const col = colors[hq.colorIdx];
      pushCopies(() => ({
        label: `${hq.flavor}_${col}`,
        family: "quark",
        sector: "quark",
        flavor: hq.flavor,
        generation: hq.generation,
        color: col,
        colorKey: col,
        charge: hq.charge,
        t3: hq.t3,
        hypercharge: 1 / 6,
        colorRep: "3",
        weakRep: "2",
        massGeV: hq.massGeV,
        yukawa: fermionYukawaFromMassGeV(hq.massGeV),
        spin: 0.5,
        shellBand: hq.generation
      }), 1, 1);
      pushCopies(() => ({
        label: `${hq.flavor}bar_${col}`,
        family: "antiquark",
        sector: "antiquark",
        flavor: hq.flavor,
        generation: hq.generation,
        color: col,
        colorKey: col,
        charge: -hq.charge,
        t3: -hq.t3,
        hypercharge: -1 / 6,
        colorRep: "3bar",
        weakRep: "2",
        massGeV: hq.massGeV,
        yukawa: fermionYukawaFromMassGeV(hq.massGeV),
        spin: 0.5,
        shellBand: hq.generation
      }), 1, 1);
    }

    pushCopies(i => ({
      label: `g${(i % 8) + 1}_${i}`,
      family: "boson",
      sector: "gluon",
      generation: 0,
      color: "octet",
      colorKey: "g",
      charge: 0,
      t3: 0,
      hypercharge: 0,
      colorRep: "8",
      weakRep: "1",
      massGeV: 0,
      yukawa: 0,
      spin: 1,
      shellBand: 4
    }), actualCounts.gluons, visibleBudget.gluons);

    // Leptons: electrons are gen-1 leptons — always in atoms with Z > 0.
    // Shown as distinct SM field cloud particles (separate from the electron orbital cloud).
    const electronVisible = Math.min(derived.electronCount, Math.max(1, Math.round(Math.sqrt(derived.electronCount) * 1.8)));
    if (derived.electronCount > 0) {
      pushCopies(i => ({
        label: `e_${i}`,
        family: "fermion",
        sector: "lepton",
        generation: 1,
        color: "singlet",
        colorKey: "n",
        charge: -1,
        t3: -0.5,
        hypercharge: -0.5,
        colorRep: "1",
        weakRep: "2",
        massGeV: 0.000511,
        yukawa: fermionYukawaFromMassGeV(0.000511),
        spin: 0.5,
        shellBand: 0
      }), derived.electronCount, electronVisible);
    }

    pushCopies(i => ({
      label: `gamma_${i}`,
      family: "boson",
      sector: "photon",
      generation: 0,
      color: "singlet",
      colorKey: "n",
      charge: 0,
      t3: 0,
      hypercharge: 0,
      colorRep: "1",
      weakRep: "U(1)",
      massGeV: 0,
      yukawa: 0,
      spin: 1,
      shellBand: 0
    }), actualCounts.photons, visibleBudget.photons);

    ["W+", "W-", "Z0"].forEach((label, i) => {
      pushCopies(() => ({
        label,
        family: "boson",
        sector: "weak",
        generation: 0,
        color: "singlet",
        colorKey: "n",
        charge: label === "W+" ? 1 : label === "W-" ? -1 : 0,
        t3: label === "W+" ? 1 : label === "W-" ? -1 : 0,
        hypercharge: 0,
        colorRep: "1",
        weakRep: "adj",
        massGeV: label === "Z0" ? 91.1876 : 80.379,
        yukawa: 0,
        spin: 1,
        shellBand: label === "W+" ? 2 : label === "W-" ? 3 : 4
      }), 1, 1);
    });

    pushCopies(() => ({
      label: "H",
      family: "scalar",
      sector: "higgs",
      generation: 0,
      color: "singlet",
      colorKey: "n",
      charge: 0,
      t3: 0.5,
      hypercharge: 0.5,
      colorRep: "1",
      weakRep: "2",
      massGeV: 125.25,
      yukawa: 0,
      spin: 0,
      shellBand: 5
    }), actualCounts.higgs, visibleBudget.higgs);

    if (registry.length > maxVisible) registry.length = maxVisible;
    registry.meta = {
      ...actualCounts,
      visibleEntries: registry.length,
      visibleQuarks: upVisible + downVisible,
      visibleGluons: visibleBudget.gluons,
      visiblePhotons: visibleBudget.photons
    };
    return registry;
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x071018);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.02, 80);
  camera.position.set(0, 0, 4);
  camera.lookAt(0, 0, 0);

  const key = new THREE.DirectionalLight(0xffffff, 1.05);
  key.position.set(2.2, 2.8, 3);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.52);
  fill.position.set(-3, -1.2, 2);
  scene.add(fill);
  scene.add(new THREE.AmbientLight(0xffffff, 0.20));

  function OrbitRig(dom, cam) {
    const st = { yaw: 0, pitch: 0, radius: 4, drag: false, lx: 0, ly: 0 };
    function apply() {
      const cp = Math.cos(st.pitch);
      const sp = Math.sin(st.pitch);
      const cy = Math.cos(st.yaw);
      const sy = Math.sin(st.yaw);
      cam.position.set(st.radius * cp * sy, st.radius * sp, st.radius * cp * cy);
      cam.lookAt(0, 0, 0);
    }
    function down(e) {
      if (freeLook.active) return;
      st.drag = true;
      st.lx = e.clientX;
      st.ly = e.clientY;
    }
    function up() {
      st.drag = false;
    }
    function move(e) {
      if (!st.drag || freeLook.active) return;
      const dx = e.clientX - st.lx;
      const dy = e.clientY - st.ly;
      st.lx = e.clientX;
      st.ly = e.clientY;
      st.yaw -= dx * 0.006;
      st.pitch -= dy * 0.006;
      apply();
    }
    function wheel(e) {
      if (freeLook.active) return;
      e.preventDefault();
      // C1: no distance cap — full zoom freedom from 0.1 to 2000
      st.radius = clamp(st.radius * Math.exp(e.deltaY * 0.0016), 0.1, 2000);
      apply();
    }
    function reset() {
      st.yaw = 0;
      st.pitch = 0;
      st.radius = 4;
      apply();
    }
    // C3: Snap to a camera position (yaw/pitch/radius in orbit coords)
    function snapTo(yaw, pitch, radius) {
      st.yaw = yaw;
      st.pitch = pitch;
      st.radius = radius;
      apply();
    }
    dom.addEventListener("mousedown", down);
    window.addEventListener("mouseup", up);
    window.addEventListener("mousemove", move);
    dom.addEventListener("wheel", wheel, { passive: false });
    dom.addEventListener("dblclick", reset);
    apply();
    return { reset, apply, snapTo, st };
  }

  // C2: Free-look (FPS-style PointerLock) camera system
  // Decoupled from OrbitRig — when active, OrbitRig pauses and pointer lock
  // drives a free-flying camera (WASD + mouse look).
  const freeLook = {
    active: false,
    // Internal euler angles for free-look view
    yaw:   0,
    pitch: 0,
    // Movement keys held
    keys: { w: false, a: false, s: false, d: false, q: false, e: false },
    speed: 0.03
  };

  function freeLookEnable() {
    if (freeLook.active) return;
    // Sync free-look angles from current camera position so view doesn't jump
    const dir = camera.position.clone().negate().normalize();
    freeLook.pitch = Math.asin(clamp(dir.y, -1, 1));
    freeLook.yaw   = Math.atan2(-dir.x, -dir.z);
    renderer.domElement.requestPointerLock();
  }

  function freeLookDisable() {
    if (!freeLook.active) return;
    document.exitPointerLock();
    freeLook.active = false;
    freeLook.keys = { w: false, a: false, s: false, d: false, q: false, e: false };
    const btn = document.getElementById("freeLookBtn");
    if (btn) btn.classList.remove("activeMode");
    const hint = document.getElementById("freeLookHint");
    if (hint) hint.style.display = "none";
  }

  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === renderer.domElement;
    freeLook.active = locked;
    const btn = document.getElementById("freeLookBtn");
    if (btn) btn.classList.toggle("activeMode", locked);
    const hint = document.getElementById("freeLookHint");
    if (hint) hint.style.display = locked ? "block" : "none";
  });

  document.addEventListener("mousemove", e => {
    if (!freeLook.active) return;
    freeLook.yaw   -= e.movementX * 0.002;
    freeLook.pitch  = clamp(freeLook.pitch - e.movementY * 0.002, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
    // Apply to camera: look in the yaw/pitch direction
    const sinY = Math.sin(freeLook.yaw);
    const cosY = Math.cos(freeLook.yaw);
    const sinP = Math.sin(freeLook.pitch);
    const cosP = Math.cos(freeLook.pitch);
    const lookDir = new THREE.Vector3(cosP * sinY, sinP, cosP * cosY).negate();
    camera.lookAt(camera.position.clone().add(lookDir));
  });

  document.addEventListener("keydown", e => {
    const k = e.key.toLowerCase();
    if (k === "w") freeLook.keys.w = true;
    if (k === "a") freeLook.keys.a = true;
    if (k === "s") freeLook.keys.s = true;
    if (k === "d") freeLook.keys.d = true;
    if (k === "q") freeLook.keys.q = true;
    if (k === "e") freeLook.keys.e = true;
    if (k === "escape" && freeLook.active) freeLookDisable();
  });

  document.addEventListener("keyup", e => {
    const k = e.key.toLowerCase();
    if (k === "w") freeLook.keys.w = false;
    if (k === "a") freeLook.keys.a = false;
    if (k === "s") freeLook.keys.s = false;
    if (k === "d") freeLook.keys.d = false;
    if (k === "q") freeLook.keys.q = false;
    if (k === "e") freeLook.keys.e = false;
  });

  // Click canvas to enter free-look when active mode is set
  renderer.domElement.addEventListener("click", () => {
    if (!freeLook.active && document.getElementById("freeLookBtn")?.classList.contains("activeMode")) {
      renderer.domElement.requestPointerLock();
    }
  });

  const rig = OrbitRig(renderer.domElement, camera);

  // ── Zoom helpers: logarithmic slider (0–1) ↔ camera radius (0.3–60) ──────
  const ZOOM_R_MIN = 0.3, ZOOM_R_MAX = 60;
  function zoomToRadius(z) { return ZOOM_R_MIN * Math.pow(ZOOM_R_MAX / ZOOM_R_MIN, clamp01(z)); }
  function radiusToZoom(r) { return clamp01(Math.log(clamp(r, ZOOM_R_MIN, ZOOM_R_MAX) / ZOOM_R_MIN) / Math.log(ZOOM_R_MAX / ZOOM_R_MIN)); }

  // ── Pole label overlay divs ───────────────────────────────────────────────
  // Positions are in sphereGroup local space (radius 1.0 sphere surface × 1.15).
  // |0⟩/|1⟩ = north/south (three.js +y/-y), ±x, |i⟩/|−i⟩ = ±z equatorial.
  const poleLabelEls = [];
  {
    const poleDefs = [
      { localPos: new THREE.Vector3(0,  1.15, 0),  text: '|0\u27E9 +z' },
      { localPos: new THREE.Vector3(0, -1.15, 0),  text: '|1\u27E9 \u2212z' },
      { localPos: new THREE.Vector3( 1.15, 0, 0),  text: '+x' },
      { localPos: new THREE.Vector3(-1.15, 0, 0),  text: '\u2212x' },
      { localPos: new THREE.Vector3(0, 0,  1.15),  text: '|i\u27E9 +y' },
      { localPos: new THREE.Vector3(0, 0, -1.15),  text: '|\u2212i\u27E9 \u2212y' },
    ];
    const poleCtr = document.createElement('div');
    poleCtr.id = 'poleLabelContainer';
    poleCtr.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none;z-index:10;';
    document.body.appendChild(poleCtr);
    for (const def of poleDefs) {
      const el = document.createElement('div');
      el.style.cssText = 'position:absolute;transform:translate(-50%,-50%);font-size:10px;color:rgba(200,220,255,0.85);font-family:monospace;text-shadow:0 0 4px #000,0 0 8px #000;white-space:nowrap;display:none;padding:1px 3px;';
      el.textContent = def.text;
      poleCtr.appendChild(el);
      poleLabelEls.push({ el, localPos: def.localPos });
    }
  }

  const sphereGroup = new THREE.Group();
  scene.add(sphereGroup);

  // bathGlowSprite added after glowTex is created (see below)

  // ─── E8 Entanglement Cascade System ─────────────────────────────────────
  const e8Group = new THREE.Group();
  scene.add(e8Group);

  // Step 1: 240 E8 root vectors in 8D
  const e8Roots = [];
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++) {
      for (const si of [1, -1]) {
        for (const sj of [1, -1]) {
          const v = [0, 0, 0, 0, 0, 0, 0, 0];
          v[i] = si; v[j] = sj;
          e8Roots.push(v);
        }
      }
    }
  }
  for (let mask = 0; mask < 256; mask++) {
    let mc = 0;
    for (let bit = 0; bit < 8; bit++) if ((mask >> bit) & 1) mc++;
    if (mc % 2 === 0) {
      const v = [];
      for (let bit = 0; bit < 8; bit++) v.push((mask >> bit) & 1 ? -0.5 : 0.5);
      e8Roots.push(v);
    }
  }

  // Step 2: Project to 3D via φ-matrix, normalize to radius 1.4
  const E8_PHI = (1 + Math.sqrt(5)) / 2;
  const E8_RADIUS = 1.4;
  const e8Projected = e8Roots.map(v => {
    const x = v[0] + E8_PHI * v[1];
    const y = v[2] + E8_PHI * v[3];
    const z = v[4] + E8_PHI * v[5];
    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    return new THREE.Vector3(x / len * E8_RADIUS, y / len * E8_RADIUS, z / len * E8_RADIUS);
  });

  // Step 3: Color palette + fast per-root r,g,b lookup arrays
  const e8ColorPalette = [
    ...Object.values(QUARK_COLOR_PALETTE),
    ...Object.values(ANTIQUARK_COLOR_PALETTE),
    ...GLUON_COLOR_PALETTE
  ];
  const e8BaseR = e8Roots.map((_, i) => e8ColorPalette[i % e8ColorPalette.length].r);
  const e8BaseG = e8Roots.map((_, i) => e8ColorPalette[i % e8ColorPalette.length].g);
  const e8BaseB = e8Roots.map((_, i) => e8ColorPalette[i % e8ColorPalette.length].b);

  // ── InstancedMesh for nodes + halos — 480 draw calls → 2 ─────────────────
  // Opacity is baked into instanceColor (pre-multiplied against black bg),
  // so a single material drives all 240 instances per mesh type.
  const _e8Col   = new THREE.Color();         // scratch, reused every frame
  const _e8Dummy = new THREE.Object3D();      // scratch for matrix construction

  const e8NodeGeo = new THREE.SphereGeometry(0.012, 8, 6);
  const e8NodeMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const e8NodeIM  = new THREE.InstancedMesh(e8NodeGeo, e8NodeMat, 240);
  e8NodeIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  e8Group.add(e8NodeIM);

  const e8HaloGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const e8HaloMat = new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const e8HaloIM  = new THREE.InstancedMesh(e8HaloGeo, e8HaloMat, 240);
  e8HaloIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  e8Group.add(e8HaloIM);

  // Seed initial positions + palette colors so frame-0 isn't blank
  for (let i = 0; i < 240; i++) {
    _e8Dummy.position.copy(e8Projected[i]);
    _e8Dummy.scale.setScalar(1);
    _e8Dummy.updateMatrix();
    e8NodeIM.setMatrixAt(i, _e8Dummy.matrix);
    e8HaloIM.setMatrixAt(i, _e8Dummy.matrix);
    _e8Col.set(e8ColorPalette[i % e8ColorPalette.length]);
    e8NodeIM.setColorAt(i, _e8Col);
    e8HaloIM.setColorAt(i, _e8Col);
  }
  e8NodeIM.instanceMatrix.needsUpdate = true;
  e8HaloIM.instanceMatrix.needsUpdate = true;
  e8NodeIM.instanceColor.needsUpdate  = true;
  e8HaloIM.instanceColor.needsUpdate  = true;

  // Apply Lisi particle assignment — store Lisi colors into base arrays
  const e8LisiMap = buildE8LisiMap(e8Roots);

  // Build the 240×10 geometry resonance table now that we have all 240 roots
  buildResonanceTable(e8Roots);
  // Seed the active-geometry resonance array with the default (φ)
  updateSacredResonance(sacredState.geoIdx);
  // Seed lambdaCurrent so steerLambdaToGeometry has a starting point
  sacredState.lambdaCurrent = SACRED_GEOMETRIES[sacredState.geoIdx].lambdaResonant;

  for (let i = 0; i < 240; i++) {
    const lc = e8LisiMap[i].color;
    // Overwrite base color arrays with Lisi assignment
    e8BaseR[i] = lc.r;
    e8BaseG[i] = lc.g;
    e8BaseB[i] = lc.b;
    // Update initial instanceColor to Lisi palette
    e8NodeIM.setColorAt(i, lc);
    e8HaloIM.setColorAt(i, lc);
  }
  e8NodeIM.instanceColor.needsUpdate = true;
  e8HaloIM.instanceColor.needsUpdate = true;

  // Build adjacency list + edge pairs from 8D distance = √2
  const e8AdjList = Array.from({ length: 240 }, () => []);
  const e8EdgePairs = [];
  for (let a = 0; a < e8Roots.length; a++) {
    for (let b = a + 1; b < e8Roots.length; b++) {
      let d2 = 0;
      for (let k = 0; k < 8; k++) { const d = e8Roots[a][k] - e8Roots[b][k]; d2 += d * d; }
      if (Math.abs(d2 - 2) < 1e-6) {
        e8AdjList[a].push(b);
        e8AdjList[b].push(a);
        e8EdgePairs.push(a, b);
      }
    }
  }
  const e8EdgeCount = e8EdgePairs.length / 2; // 6720

  // Great-circle arc geometry — SLERP sampling, 8 segments per edge
  // Each edge contributes 8 line-segment pairs = 16 vertices
  const E8_SEGS = 8;
  const E8_VERTS = e8EdgeCount * E8_SEGS * 2;
  const e8ArcPos = new Float32Array(E8_VERTS * 3);
  const e8ArcRA  = new Uint16Array(E8_VERTS);      // root-A index per vertex
  const e8ArcRB  = new Uint16Array(E8_VERTS);      // root-B index per vertex
  const e8ArcT   = new Float32Array(E8_VERTS);     // t [0..1] along arc per vertex

  // Precompute arc positions via spherical linear interpolation
  let vi = 0;
  for (let ei = 0; ei < e8EdgeCount; ei++) {
    const a = e8EdgePairs[ei * 2], b = e8EdgePairs[ei * 2 + 1];
    const pA = e8Projected[a].clone().normalize();
    const pB = e8Projected[b].clone().normalize();
    const cosA = clamp(pA.dot(pB), -1, 1);
    const angle = Math.acos(cosA);
    const sinA = Math.sin(angle);
    // Sample E8_SEGS+1 points
    const pts = [];
    for (let s = 0; s <= E8_SEGS; s++) {
      const t = s / E8_SEGS;
      let p;
      if (sinA < 1e-6) {
        p = pA.clone().lerp(pB, t);
      } else {
        p = pA.clone().multiplyScalar(Math.sin((1 - t) * angle) / sinA)
               .addScaledVector(pB, Math.sin(t * angle) / sinA);
      }
      pts.push(p.multiplyScalar(E8_RADIUS));
    }
    // Pack as LineSegments pairs [0,1],[1,2],...,[N-1,N]
    for (let s = 0; s < E8_SEGS; s++) {
      const t0 = s / E8_SEGS, t1 = (s + 1) / E8_SEGS;
      e8ArcPos[vi*3]   = pts[s].x;   e8ArcPos[vi*3+1] = pts[s].y;   e8ArcPos[vi*3+2] = pts[s].z;
      e8ArcRA[vi] = a; e8ArcRB[vi] = b; e8ArcT[vi] = t0; vi++;
      e8ArcPos[vi*3]   = pts[s+1].x; e8ArcPos[vi*3+1] = pts[s+1].y; e8ArcPos[vi*3+2] = pts[s+1].z;
      e8ArcRA[vi] = a; e8ArcRB[vi] = b; e8ArcT[vi] = t1; vi++;
    }
  }

  const e8ArcGeo = new THREE.BufferGeometry();
  e8ArcGeo.setAttribute('position', new THREE.BufferAttribute(e8ArcPos, 3));

  // Convert Uint16 root-index arrays to Float32 for GLSL vertex attributes
  const e8ArcRAf = new Float32Array(E8_VERTS);
  const e8ArcRBf = new Float32Array(E8_VERTS);
  for (let v = 0; v < E8_VERTS; v++) { e8ArcRAf[v] = e8ArcRA[v]; e8ArcRBf[v] = e8ArcRB[v]; }
  e8ArcGeo.setAttribute('a_rA', new THREE.BufferAttribute(e8ArcRAf, 1));
  e8ArcGeo.setAttribute('a_rB', new THREE.BufferAttribute(e8ArcRBf, 1));
  e8ArcGeo.setAttribute('a_t',  new THREE.BufferAttribute(e8ArcT,   1));

  // ── GPU DataTextures (256×1 float) ───────────────────────────────────────
  // cascadeTex: e8CascadeAct[240] — updated every frame (~1 KB vs 1.3 MB)
  // geoResTex : sacredState.resonance[240] — updated on geometry change
  // baseColTex: Lisi RGB per root — updated once at init
  const cascadeTexData = new Float32Array(256);
  const geoResTexData  = new Float32Array(256);
  const baseColTexData = new Float32Array(256 * 4); // RGBA32F

  function _makeTex1D(data, fmt) {
    const t = new THREE.DataTexture(data, 256, 1, fmt, THREE.FloatType);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  }
  const cascadeTex = _makeTex1D(cascadeTexData, THREE.RedFormat);
  const geoResTex  = _makeTex1D(geoResTexData,  THREE.RedFormat);
  const baseColTex = _makeTex1D(baseColTexData,  THREE.RGBAFormat);

  // Fill base-color texture with Lisi palette — e8BaseR/G/B already set above
  for (let i = 0; i < 240; i++) {
    baseColTexData[i * 4]     = e8BaseR[i];
    baseColTexData[i * 4 + 1] = e8BaseG[i];
    baseColTexData[i * 4 + 2] = e8BaseB[i];
    baseColTexData[i * 4 + 3] = 1.0;
  }
  baseColTex.needsUpdate = true;

  // Seed geoRes texture with the default geometry resonance
  geoResTexData.set(sacredState.resonance);
  geoResTex.needsUpdate = true;

  const arcUniforms = {
    uCascadeTex: { value: cascadeTex },
    uGeoResTex:  { value: geoResTex  },
    uBaseColTex: { value: baseColTex },
    uArcGl:      { value: 1.0 },
    uArcCon:     { value: 1.0 },
    uOpacity:    { value: 1.0 },
    uGeoActive:  { value: 0.0 },
    uGeoTint:    { value: new THREE.Vector3(1, 1, 1) },
  };

  const e8ArcMat = new THREE.ShaderMaterial({
    uniforms:    arcUniforms,
    glslVersion: THREE.GLSL3,
    transparent: true,
    blending:    THREE.AdditiveBlending,
    depthWrite:  false,

    vertexShader: /* glsl */`
      precision highp sampler2D;
      in float a_rA;
      in float a_rB;
      in float a_t;
      uniform sampler2D uCascadeTex;
      uniform sampler2D uGeoResTex;
      uniform sampler2D uBaseColTex;
      uniform float uArcGl;
      uniform float uArcCon;
      uniform float uGeoActive;
      uniform vec3  uGeoTint;
      out vec3 vColor;

      float s1(sampler2D tex, float idx) {
        return texture(tex, vec2((idx + 0.5) / 256.0, 0.5)).r;
      }

      void main() {
        float actA = s1(uCascadeTex, a_rA);
        float actB = s1(uCascadeTex, a_rB);
        float resA = s1(uGeoResTex,  a_rA);
        float resB = s1(uGeoResTex,  a_rB);
        vec3  colA = texture(uBaseColTex, vec2((a_rA + 0.5) / 256.0, 0.5)).rgb;
        vec3  colB = texture(uBaseColTex, vec2((a_rB + 0.5) / 256.0, 0.5)).rgb;

        float edgeRes = mix(1.0, 0.1 + 0.9 * resA * resB, uGeoActive);
        float rawAct  = actA * (1.0 - a_t) + actB * a_t;
        float edgeAct = pow(max(rawAct, 0.0), uArcCon) * uArcGl * edgeRes;
        float rMix    = uGeoActive * (resA * (1.0 - a_t) + resB * a_t) * 0.6;
        vec3  col     = (colA * (1.0 - a_t) + colB * a_t) * (1.0 - rMix) + uGeoTint * rMix;
        vColor = col * edgeAct;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,

    fragmentShader: /* glsl */`
      in vec3 vColor;
      uniform float uOpacity;
      out vec4 fragColor;
      void main() {
        fragColor = vec4(vColor * uOpacity, 1.0);
      }
    `,
  });

  e8Group.add(new THREE.LineSegments(e8ArcGeo, e8ArcMat));

  // Cascade activation state — one float per root, smoothed each frame
  const e8CascadeAct = new Float32Array(240).fill(0);
  const e8RawActBuf  = new Float32Array(240).fill(0); // reused each frame, no GC

  // ─── Interior Julia Set Volume — ψ^4 + λQ(z,t) GPU ray-march ─────────────
  // Complex ψ iteration on three orthogonal planes (XY, XZ, YZ) inside the E8 shell.
  // c = λ_eff × Q(cantorRoot), parameterized by the third axis of each plane via k1/k2.
  // Noether gain and memory kernel already folded into λ_eff each frame.

  const E8_JULIA_VERT = `
    varying vec3 vWorldPos;
    void main() {
      vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const E8_JULIA_FRAG = `
    precision highp float;
    varying vec3 vWorldPos;
    uniform vec3  uCameraPos;
    uniform vec2  uC;          // complex c = λ_eff * Q (real, imag)
    uniform float uK1;         // k_1: c offset along Z (Hamiltonian/unitary term)
    uniform float uK2;         // k_2: c offset along Y/X (dissipator term)
    uniform vec2  uPsi;        // qState.complex {re, im} — iteration phase hint
    uniform vec3  uColor0;     // Cantor root color (primary)
    uniform vec3  uColor1;     // neighbor root color (secondary blend)
    uniform float uAct;        // cascade activation at Cantor root [0,1]
    uniform float uTime;       // visual time (seconds)
    uniform float uMassPhase;    // Yukawa mass → rotation of k1/k2 Lindblad basis
    uniform float uYukawa;       // log-scaled mass coupling [0,1]: changes |c| effective scale
    uniform float uJuliaOpacity; // overall opacity of Julia volume
    uniform float uJuliaGlow;    // brightness / emission boost
    uniform float uJuliaContrast;// power-curve contrast on iteration density
    uniform float uRidgeBias;    // 0=full interior fill  1=boundary ridges only
    uniform float uZoom;         // 1/juliaSize: controls zoom into fractal domain
    uniform float uSaturation;   // 0=grayscale  1=full iridescent color

    // ---- Complex arithmetic ----
    vec2 cmul(vec2 a, vec2 b) {
      return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x);
    }
    // ψ^4 = (ψ²)²
    vec2 cpow4(vec2 z) {
      vec2 z2 = cmul(z, z);
      return cmul(z2, z2);
    }

    // Distance estimator for ψ^4 + c in the complex plane
    // Returns positive DE value (distance to Julia set) or -1 if inside
    float juliaDE(vec2 z0, vec2 c) {
      const int   MAX_IT  = 20;
      const float BAILOUT = 4.0;
      vec2  z  = z0;
      float dr = 1.0;
      for (int i = 0; i < MAX_IT; i++) {
        float r = length(z);
        if (r > BAILOUT) {
          return 0.5 * log(r) * r / max(dr, 1e-7);
        }
        // Accumulate derivative magnitude: |d(z^4)/dz| = 4|z|^3
        dr *= 4.0 * r * r * r;
        z  = cpow4(z) + c;
      }
      return -1.0; // inside Julia set
    }

    // Sphere ray intersection — returns (t_near, t_far) or (-1,-1) if miss
    vec2 sphereHit(vec3 ro, vec3 rd, float R) {
      float b = dot(ro, rd);
      float c = dot(ro, ro) - R * R;
      float d = b * b - c;
      if (d < 0.0) return vec2(-1.0);
      float sq = sqrt(d);
      return vec2(-b - sq, -b + sq);
    }

    void main() {
      vec3 ro = uCameraPos;
      vec3 rd = normalize(vWorldPos - uCameraPos);

      const float R = 1.25;
      vec2 hit = sphereHit(ro, rd, R);
      if (hit.y <= 0.0 || hit.x >= hit.y) discard;

      float tN = max(hit.x, 0.001);
      float tF = hit.y;

      // --- Hoist uniform-only computations out of the loop ---
      // These depend only on uniforms (not on ray position p), so computing them
      // once instead of 72 times per fragment saves ~720 ops/pixel.
      float cosM = cos(uMassPhase), sinM = sin(uMassPhase);
      float kA = cosM * uK1 - sinM * uK2;
      float kB = sinM * uK1 + cosM * uK2;
      vec2 cScaled = uC * (1.0 + 1.5 * uYukawa);

      // --- Ray march ---
      vec3  color = vec3(0.0);
      float alpha = 0.0;
      float t     = tN;

      for (int step = 0; step < 72; step++) {
        if (t >= tF || alpha > 0.95) break;
        vec3 p = ro + t * rd;

        // Zoom: scale sample point into Julia domain (uZoom = 1/juliaSize)
        vec3 pz = p * uZoom;
        vec2 cXY = cScaled + vec2( kA * pz.z, -kB * pz.z);
        vec2 cXZ = cScaled + vec2( kA * pz.y,  kB * pz.y);
        vec2 cYZ = cScaled + vec2(-kB * pz.x,  kA * pz.x);

        // DE in zoomed space, normalized back to world space for step sizing
        float de_xy = juliaDE(pz.xy, cXY); de_xy = de_xy < 0.0 ? -1.0 : de_xy / uZoom;
        float de_xz = juliaDE(pz.xz, cXZ); de_xz = de_xz < 0.0 ? -1.0 : de_xz / uZoom;
        float de_yz = juliaDE(pz.yz, cYZ); de_yz = de_yz < 0.0 ? -1.0 : de_yz / uZoom;

        // Minimum DE across all three planes — closest Julia surface
        float de = min(min(de_xy, de_xz), de_yz);

        if (de < 0.0) {
          // Inside all three Julia sets — deep interior fill, suppressed by ridge bias
          // uRidgeBias=0: full fill (0.06);  uRidgeBias=1: nearly invisible (0.004)
          float fillAlpha = mix(0.06, 0.004, uRidgeBias);
          float a = fillAlpha * (1.0 - alpha);
          float ph = atan(uPsi.y, uPsi.x) + uTime * 0.4;
          vec3  col = mix(uColor0, uColor1, 0.5 + 0.5 * sin(ph));
          color += col * a;
          alpha += a;
          t     += 0.008;
        } else if (de < 0.025) {
          // Near Julia set surface — sharp edge glow, boosted by ridge bias
          // uRidgeBias=0: standard (0.35);  uRidgeBias=1: bright ridges (0.80)
          float edgeBoost = mix(0.35, 0.80, uRidgeBias);
          float g   = 1.0 - de / 0.025;
          float a   = g * g * edgeBoost * (1.0 - alpha);
          float ph  = atan(uPsi.y, uPsi.x) + uTime * 0.4 + de * 12.0;
          // Iridescent color: sweep R/G/B across the phase
          vec3  col = uColor0 * (0.55 + 0.45 * cos(vec3(ph, ph + 2.094, ph + 4.189)));
          col = mix(col, uColor1, g * 0.4);
          color += col * a;
          alpha += a;
          t     += max(de * 0.4, 0.004);
        } else {
          t += max(de * 0.5, 0.006);
        }
      }

      if (alpha < 0.005) discard;
      // Saturation: mix between luminance (grayscale) and full color
      float lum = dot(color, vec3(0.299, 0.587, 0.114));
      color = mix(vec3(lum), color, uSaturation);
      // Glow boosts brightness; contrast applies power curve to alpha density
      float contrastAlpha = pow(clamp(alpha, 0.0, 1.0), max(1.0 / uJuliaContrast, 0.1));
      gl_FragColor = vec4(color * uJuliaGlow * uAct, contrastAlpha * uAct * 0.9 * uJuliaOpacity);
    }
  `;

  const e8JuliaUniforms = {
    uCameraPos:  { value: new THREE.Vector3() },
    uC:          { value: new THREE.Vector2(0, 0) },
    uK1:         { value: 0.33 },
    uK2:         { value: 0.77 },
    uPsi:        { value: new THREE.Vector2(1, 0) },
    uColor0:     { value: new THREE.Color(0x00ffff) },
    uColor1:     { value: new THREE.Color(0xff44ff) },
    uAct:        { value: 0.5 },
    uTime:       { value: 0 },
    uMassPhase:    { value: 0.0 },  // Yukawa: mass-rotated k1/k2 basis angle
    uYukawa:       { value: 0.0 },  // log-scaled mass coupling [0,1]
    uJuliaOpacity: { value: 1.0 },  // overall opacity of Julia volume
    uJuliaGlow:    { value: 3.0 },  // brightness / emission boost
    uJuliaContrast:{ value: 4.0 },
    uRidgeBias:    { value: 0.65 },
    uZoom:         { value: 1.0 },  // 1/juliaSize — controls fractal zoom, not mesh scale
    uSaturation:   { value: 1.0 }   // 1=full color  0=grayscale
  };

  const e8JuliaMat = new THREE.ShaderMaterial({
    uniforms:       e8JuliaUniforms,
    vertexShader:   E8_JULIA_VERT,
    fragmentShader: E8_JULIA_FRAG,
    transparent:    true,
    depthWrite:     false,
    blending:       THREE.AdditiveBlending,
    side:           THREE.FrontSide   // switched dynamically to BackSide when camera is inside sphere
  });

  const e8JuliaMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 32, 32),  // match hardcoded R in shader
    e8JuliaMat
  );
  e8JuliaMesh.renderOrder = -1; // render before E8 surface nodes
  scene.add(e8JuliaMesh); // added to scene, not e8Group — stays fixed with E8
  // ─────────────────────────────────────────────────────────────────────────

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 64),
    new THREE.MeshStandardMaterial({
      color: 0x101a24,
      roughness: 0.36,
      metalness: 0.08,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    })
  );
  sphereGroup.add(sphere);

  const sphereWire = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.SphereGeometry(1.001, 28, 18)),
    new THREE.LineBasicMaterial({ color: 0x3a4a5a, transparent: true, opacity: 0.0, depthWrite: false })
  );
  sphereWire.visible = false;
  sphereGroup.add(sphereWire);

  const pointerArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, 0, 0),
    1.12,
    0x9cc2ff,
    0.12,
    0.07
  );
  scene.add(pointerArrow);

  const u1ShellGroup = new THREE.Group();
  scene.add(u1ShellGroup);
  const u1Shell = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 48, 36),
    new THREE.MeshStandardMaterial({
      color: 0x0c1620,
      emissive: 0x507cac,
      emissiveIntensity: 0.7,
      roughness: 0.85,
      metalness: 0.0,
      transparent: true,
      opacity: 0.08,
      depthWrite: false
    })
  );
  u1ShellGroup.add(u1Shell);
  const u1ShellWire = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.SphereGeometry(1.185, 24, 18)),
    new THREE.LineBasicMaterial({ color: 0x6e90b2, transparent: true, opacity: 0.10 })
  );
  u1ShellGroup.add(u1ShellWire);
  const higgsGroup = new THREE.Group();
  sphereGroup.add(higgsGroup);
  const higgsCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 24, 18),
    new THREE.MeshBasicMaterial({
      color: 0x8bffd8,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  const higgsCoreGrid = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.SphereGeometry(0.181, 16, 12)),
    new THREE.LineBasicMaterial({
      color: 0x080c10,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    })
  );
  const higgsRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.018, 18, 96),
    new THREE.MeshBasicMaterial({
      color: 0x88ffcc,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  const higgsLattice = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.SphereGeometry(0.72, 18, 14)),
    new THREE.LineBasicMaterial({
      color: 0xb8fff1,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    })
  );
  higgsCoreGrid.renderOrder = 9;
  higgsLattice.renderOrder = 8;
  higgsRing.rotation.x = Math.PI * 0.5;
  higgsGroup.add(higgsCore, higgsCoreGrid, higgsRing, higgsLattice);
  higgsGroup.visible = false;
  const HIGGS_BOSON_N = 18;
  const higgsBosonGroup = new THREE.Group();
  sphereGroup.add(higgsBosonGroup);
  const higgsBosonState = [];
  const higgsBosonCoreMeshes = [];
  const higgsBosonHaloMeshes = [];
  const higgsBosonCoreGeom = new THREE.SphereGeometry(0.028, 16, 12);
  const higgsBosonHaloGeom = new THREE.SphereGeometry(0.056, 14, 10);
  for (let i = 0; i < HIGGS_BOSON_N; i += 1) {
    const core = new THREE.Mesh(
      higgsBosonCoreGeom,
      new THREE.MeshBasicMaterial({
        color: 0xe8ff9b,
        transparent: false,
        opacity: 1,
        depthWrite: false,
        depthTest: false,
        toneMapped: false
      })
    );
    const halo = new THREE.Mesh(
      higgsBosonHaloGeom,
      new THREE.MeshBasicMaterial({
        color: 0x9bffcf,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    );
    const u = Math.random() * 2 - 1;
    const th = Math.random() * TAU;
    const r = Math.sqrt(Math.max(0, 1 - u * u));
    higgsBosonState.push({
      axis: new THREE.Vector3(r * Math.cos(th), r * Math.sin(th), u).normalize(),
      orbitPhase: Math.random() * TAU,
      orbitRate: 0.08 + 0.12 * Math.random(),
      radialSeed: Math.random() * TAU
    });
    core.visible = false;
    halo.visible = false;
    higgsBosonGroup.add(halo);
    higgsBosonGroup.add(core);
    higgsBosonHaloMeshes.push(halo);
    higgsBosonCoreMeshes.push(core);
  }
  higgsBosonGroup.visible = false;

  const clockVisualGroup = new THREE.Group();
  clockVisualGroup.renderOrder = 14;
  sphereGroup.add(clockVisualGroup);
  const clockOuterOrbit = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.009, 12, 72),
    new THREE.MeshBasicMaterial({
      color: 0xb9ecff,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  const clockInnerOrbit = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.010, 12, 64),
    new THREE.MeshBasicMaterial({
      color: 0xc2ffc4,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  const clockElectronOuter = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 18, 14),
    new THREE.MeshBasicMaterial({
      color: 0xeaf6ff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    })
  );
  const clockElectronInner = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xf8fff2,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    })
  );
  const clockPulseCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    })
  );
  const clockPulseHalo = new THREE.Mesh(
    new THREE.SphereGeometry(0.064, 14, 10),
    new THREE.MeshBasicMaterial({
      color: 0xf7f4c7,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  const clockMirrorA = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xbfd7ea,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    })
  );
  const clockMirrorB = clockMirrorA.clone();
  const clockTransitionLine = new THREE.Line(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)),
    new THREE.LineBasicMaterial({
      color: 0xfff2a8,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    })
  );
  const clockLightBeam = new THREE.Line(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)),
    new THREE.LineBasicMaterial({
      color: 0xb6efff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      depthTest: false,
      toneMapped: false
    })
  );
  clockOuterOrbit.rotation.x = Math.PI * 0.5;
  clockInnerOrbit.rotation.x = Math.PI * 0.5;
  clockVisualGroup.add(
    clockOuterOrbit,
    clockInnerOrbit,
    clockElectronOuter,
    clockElectronInner,
    clockPulseHalo,
    clockPulseCore,
    clockMirrorA,
    clockMirrorB,
    clockTransitionLine,
    clockLightBeam
  );
  clockVisualGroup.visible = false;

  function setClockLineEndpoints(line, a, b) {
    const arr = line.geometry.attributes.position.array;
    arr[0] = a.x;
    arr[1] = a.y;
    arr[2] = a.z;
    arr[3] = b.x;
    arr[4] = b.y;
    arr[5] = b.z;
    line.geometry.attributes.position.needsUpdate = true;
    line.geometry.computeBoundingSphere();
  }

  function makeGlowTexture() {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.30, "rgba(255,255,255,0.92)");
    grad.addColorStop(0.62, "rgba(255,255,255,0.24)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  const glowTex = makeGlowTexture();

  // Bath glow: dedicated 512px canvas texture, feather-adjustable gradient
  const _bgCanvas = document.createElement("canvas");
  _bgCanvas.width = _bgCanvas.height = 512;
  const _bgCtx = _bgCanvas.getContext("2d");
  const bathGlowTex = new THREE.CanvasTexture(_bgCanvas);
  bathGlowTex.minFilter = THREE.LinearFilter;
  bathGlowTex.magFilter = THREE.LinearFilter;
  bathGlowTex.generateMipmaps = false;
  function redrawBathGlowTex(feather) {
    // feather 0-100: 0 = tight/sharp center, 100 = wide gradual spread
    const f = clamp(feather, 0, 100) / 100;
    const s = 512, h = s / 2;
    _bgCtx.clearRect(0, 0, s, s);
    const g = _bgCtx.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0.00, `rgba(255,255,255,1.00)`);
    g.addColorStop(Math.max(0.01, 0.04 + 0.20 * f), `rgba(255,255,255,0.80)`);
    g.addColorStop(0.10 + 0.30 * f, `rgba(255,255,255,0.40)`);
    g.addColorStop(0.25 + 0.40 * f, `rgba(255,255,255,0.12)`);
    g.addColorStop(0.55 + 0.35 * f, `rgba(255,255,255,0.02)`);
    g.addColorStop(1.00, `rgba(255,255,255,0.00)`);
    _bgCtx.fillStyle = g;
    _bgCtx.fillRect(0, 0, s, s);
    bathGlowTex.needsUpdate = true;
  }
  redrawBathGlowTex(50); // default feather
  const bathGlowSpriteMat = new THREE.SpriteMaterial({
    map: bathGlowTex,
    color: new THREE.Color(1.0, 1.0, 1.0),
    transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: false,
    toneMapped: false
  });
  const bathGlowSprite = new THREE.Sprite(bathGlowSpriteMat);
  bathGlowSprite.renderOrder = 15;
  scene.add(bathGlowSprite);
  let _bgBaseSmooth = 0; // exponential moving average of quiet-state signal
  let _juliaCReSmooth = 0, _juliaCImSmooth = 0; // smoothed Julia c-parameter
  const _cantorRootSmooth = new THREE.Vector3(0, 0, 1); // persistent smoothed root — lerps in 3D so any index jump is gradual
  let _prevShotN = 0, _kickFlashLatch = 0; // pulse latch: fires exactly once per kick event (shotN increment), decays in ~5 frames
  const _juliaCantorDir = new THREE.Vector3(0, 0, 1); // last-known Julia cantor root direction
  const _CARDINAL_DIRS = { N: new THREE.Vector3(0,1,0), S: new THREE.Vector3(0,-1,0), E: new THREE.Vector3(1,0,0), W: new THREE.Vector3(-1,0,0) };
  const _cardinalTmp   = new THREE.Vector3(); // reusable temp for cardinal→local transform
  const _invQTmp       = new THREE.Quaternion(); // reusable inverted quaternion (no clone per frame)
  const _viewerDirTmp  = new THREE.Vector3(); // reusable viewer world dir
  const _flFwd         = new THREE.Vector3(); // free-look forward
  const _flRight       = new THREE.Vector3(); // free-look right
  const _flLookDir     = new THREE.Vector3(); // free-look look direction
  const _flLookTarget  = new THREE.Vector3(); // free-look lookAt target point
  const _poleProjV     = new THREE.Vector3(); // pole label projection temp
  const _e8DirTmp      = new THREE.Vector3(); // E8 confinement dir temp

  function makeGlowBall(color, radius, glowScale) {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 24, 18),
      new THREE.MeshStandardMaterial({
        color: color.clone().multiplyScalar(0.72),
        emissive: color.clone(),
        emissiveIntensity: 1.2,
        roughness: 0.12,
        metalness: 0.04,
        transparent: true,
        opacity: 0.92
      })
    );
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    sprite.scale.set(glowScale, glowScale, 1);
    core.add(sprite);
    core.userData.baseColor = color.clone();
    core.userData.glowSprite = sprite;
    return core;
  }

  function makeTextSprite(lines, color = "#e4edf7") {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(6,10,16,0.82)";
    ctx.strokeStyle = "rgba(228,237,247,0.22)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(12, 12, canvas.width - 24, canvas.height - 24, 26);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = "700 30px Avenir Next, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    const linesArr = Array.isArray(lines) ? lines : [lines];
    linesArr.forEach((line, index) => {
      ctx.fillText(line, canvas.width / 2, 62 + index * 38);
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false
    }));
    sprite.scale.set(0.72, 0.23, 1);
    return sprite;
  }

  const poleN = makeGlowBall(new THREE.Color(1.0, 0.90, 0.22), 0.08, 0.42);
  const poleS = makeGlowBall(new THREE.Color(0.78, 0.30, 1.0), 0.08, 0.42);
  const poleYp = makeGlowBall(new THREE.Color(0.22, 0.48, 1.0), 0.055, 0.28);
  const poleYm = makeGlowBall(new THREE.Color(0.12, 0.32, 0.82), 0.055, 0.28);
  const attP = makeGlowBall(new THREE.Color(0.18, 0.76, 1.0), 0.06, 0.32);
  const attM = makeGlowBall(new THREE.Color(1.0, 0.28, 0.66), 0.06, 0.32);
  poleN.position.copy(AX_0.clone().multiplyScalar(1.03));
  poleS.position.copy(AX_1.clone().multiplyScalar(1.03));
  poleYp.position.copy(AX_I.clone().multiplyScalar(1.03));
  poleYm.position.copy(AX_MI.clone().multiplyScalar(1.03));
  attP.position.copy(AX_P.clone().multiplyScalar(1.03));
  attM.position.copy(AX_M.clone().multiplyScalar(1.03));
  sphereGroup.add(poleN, poleS, poleYp, poleYm, attP, attM);
  [poleN, poleS, poleYp, poleYm, attP, attM].forEach(pole => {
    pole.visible = SHOW_POLE_MARKERS;
  });

  const bald = new THREE.Mesh(
    new THREE.SphereGeometry(0.03, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0xffcc66, emissive: 0x553300, emissiveIntensity: 0.8 })
  );
  sphereGroup.add(bald);
  bald.visible = SHOW_POLE_MARKERS;

  const HAIR_N = 960;
  const hairPts = fibonacciSphere(HAIR_N);
  const hairLinePositions = new Float32Array(HAIR_N * 2 * 3);
  const hairLineColors = new Float32Array(HAIR_N * 2 * 3);
  const hairLineGeom = new THREE.BufferGeometry();
  hairLineGeom.setAttribute("position", new THREE.BufferAttribute(hairLinePositions, 3));
  hairLineGeom.setAttribute("color", new THREE.BufferAttribute(hairLineColors, 3));
  hairLineGeom.attributes.position.setUsage(THREE.DynamicDrawUsage);
  hairLineGeom.attributes.color.setUsage(THREE.DynamicDrawUsage);
  const hairLineMat = new THREE.LineBasicMaterial({
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexColors: true
  });
  const hairLines = new THREE.LineSegments(hairLineGeom, hairLineMat);
  hairLines.frustumCulled = false;
  hairLines.renderOrder = 9;
  sphereGroup.add(hairLines);
  const hairGeom = new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8, 1, true);
  const hairMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexColors: true
  });
  const hairMesh = new THREE.InstancedMesh(hairGeom, hairMat, HAIR_N);
  hairMesh.frustumCulled = false;
  hairMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(HAIR_N * 3), 3);
  hairMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  hairMesh.renderOrder = 8;
  sphereGroup.add(hairMesh);
  hairMesh.visible = false;

  let electrons = null;
  let electronClouds = null;
  const electronState = [];
  const electronCoreMeshes = [];
  const electronHaloMeshes = [];
  const electronMeshGroup = new THREE.Group();
  const electronHaloGroup = new THREE.Group();
  electronHaloGroup.renderOrder = 5;
  electronMeshGroup.renderOrder = 6;
  sphereGroup.add(electronHaloGroup);
  sphereGroup.add(electronMeshGroup);
  const eGeom = new THREE.SphereGeometry(0.024, 18, 14);
  const eMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: false,
    opacity: 1.0,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexColors: true
  });
  const eCloudGeom = new THREE.SphereGeometry(0.060, 16, 12);
  const eCloudMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexColors: true
  });

  const tmpMat = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const tmpPos = new THREE.Vector3();
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const tmpColor = new THREE.Color();
  const tmpPos2 = new THREE.Vector3();

  const smFieldGroup = new THREE.Group();
  sphereGroup.add(smFieldGroup);
  const smHaloGroup = new THREE.Group();
  const smCoreGroup = new THREE.Group();
  smHaloGroup.renderOrder = 3;
  smCoreGroup.renderOrder = 4;
  smFieldGroup.add(smHaloGroup);
  smFieldGroup.add(smCoreGroup);
  const smCoreMeshes = [];
  const smHaloMeshes = [];
  const smCoreGeom = new THREE.SphereGeometry(0.042, 18, 14);
  const smHaloGeom = new THREE.SphereGeometry(0.072, 16, 12);
  const smCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    depthTest: false,
    blending: THREE.NormalBlending,
    toneMapped: false,
    vertexColors: true
  });
  const smHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.20,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexColors: true
  });
  const smCoreMesh = new THREE.InstancedMesh(smCoreGeom, smCoreMat, MAX_FIELD_PARTICLES);
  const smHaloMesh = new THREE.InstancedMesh(smHaloGeom, smHaloMat, MAX_FIELD_PARTICLES);
  smCoreMesh.frustumCulled = false;
  smHaloMesh.frustumCulled = false;
  smCoreMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_FIELD_PARTICLES * 3), 3);
  smHaloMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_FIELD_PARTICLES * 3), 3);
  smCoreMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  smHaloMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  smHaloMesh.renderOrder = 3;
  smCoreMesh.renderOrder = 4;
  higgsCore.renderOrder = 3;
  higgsRing.renderOrder = 3;
  smFieldGroup.add(smHaloMesh);
  smFieldGroup.add(smCoreMesh);
  smCoreMesh.visible = false;
  smHaloMesh.visible = false;

  for (let i = 0; i < HAIR_N; i += 1) {
    hairMesh.setColorAt(i, new THREE.Color(0.9, 0.9, 0.9));
  }
  hairMesh.instanceColor.needsUpdate = true;
  for (let i = 0; i < MAX_FIELD_PARTICLES; i += 1) {
    smCoreMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    smHaloMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    const halo = new THREE.Mesh(
      smHaloGeom,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false
      })
    );
    const core = new THREE.Mesh(
      smCoreGeom,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        depthTest: false,
        toneMapped: false
      })
    );
    halo.visible = false;
    core.visible = false;
    smHaloGroup.add(halo);
    smCoreGroup.add(core);
    smHaloMeshes.push(halo);
    smCoreMeshes.push(core);
  }
  smCoreMesh.instanceColor.needsUpdate = true;
  smHaloMesh.instanceColor.needsUpdate = true;

  const COLLIDER_JET_N = 48;
  const COLLIDER_TRACK_SEGMENTS = 16;
  const PROTON_MARKER_N = 24;
  const colliderGroup = new THREE.Group();
  colliderGroup.renderOrder = 10;
  sphereGroup.add(colliderGroup);
  const colliderRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.010, 12, 128),
    new THREE.MeshBasicMaterial({
      color: 0x9fc7ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  colliderRing.rotation.y = Math.PI * 0.5;
  colliderRing.visible = false;
  colliderGroup.add(colliderRing);
  const colliderBeamA = makeGlowBall(new THREE.Color(1.0, 0.62, 0.34), 0.050, 0.30);
  const colliderBeamB = makeGlowBall(new THREE.Color(0.34, 0.82, 1.0), 0.050, 0.30);
  const colliderImpactCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 18, 14),
    new THREE.MeshBasicMaterial({
      color: 0xfff4cf,
      transparent: true,
      opacity: 0.20,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false
    })
  );
  colliderImpactCore.visible = false;
  colliderGroup.add(colliderBeamA, colliderBeamB, colliderImpactCore);

  const colliderJetPositions = new Float32Array(COLLIDER_JET_N * COLLIDER_TRACK_SEGMENTS * 2 * 3);
  const colliderJetColors = new Float32Array(COLLIDER_JET_N * COLLIDER_TRACK_SEGMENTS * 2 * 3);
  const colliderJetGeom = new THREE.BufferGeometry();
  colliderJetGeom.setAttribute("position", new THREE.BufferAttribute(colliderJetPositions, 3));
  colliderJetGeom.setAttribute("color", new THREE.BufferAttribute(colliderJetColors, 3));
  colliderJetGeom.attributes.position.setUsage(THREE.DynamicDrawUsage);
  colliderJetGeom.attributes.color.setUsage(THREE.DynamicDrawUsage);
  const colliderJetMat = new THREE.LineBasicMaterial({
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexColors: true
  });
  const colliderJets = new THREE.LineSegments(colliderJetGeom, colliderJetMat);
  colliderJets.visible = false;
  colliderJets.frustumCulled = false;
  colliderJets.renderOrder = 11;
  colliderGroup.add(colliderJets);

  const colliderSprayGroup = new THREE.Group();
  colliderSprayGroup.renderOrder = 12;
  colliderGroup.add(colliderSprayGroup);
  const colliderSprayState = [];
  const colliderSprayMeshes = [];
  const colliderSprayGeom = new THREE.SphereGeometry(0.020, 14, 10);
  for (let i = 0; i < COLLIDER_JET_N; i += 1) {
    const mesh = new THREE.Mesh(
      colliderSprayGeom,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        depthTest: false,
        toneMapped: false
      })
    );
    mesh.visible = false;
    colliderSprayGroup.add(mesh);
    colliderSprayMeshes.push(mesh);
    colliderSprayState.push({
      az: Math.random() * TAU,
      el: Math.acos(clamp(Math.random() * 2 - 1, -1, 1)),
      seed: Math.random(),
      parity: i % 2 === 0 ? 1 : -1
    });
  }
  colliderGroup.visible = false;

  function clearColliderTrackGeometry() {
    colliderJetPositions.fill(0);
    colliderJetColors.fill(0);
    colliderJetGeom.attributes.position.needsUpdate = true;
    colliderJetGeom.attributes.color.needsUpdate = true;
  }

  const protonMarkerGroup = new THREE.Group();
  protonMarkerGroup.renderOrder = 13;
  sphereGroup.add(protonMarkerGroup);
  const protonMarkers = [];
  for (let i = 0; i < PROTON_MARKER_N; i += 1) {
    const marker = makeGlowBall(new THREE.Color(1.0, 0.72, 0.18), 0.040, 0.34);
    marker.renderOrder = 13;
    marker.material.depthWrite = false;
    marker.material.depthTest = false;
    marker.userData.glowSprite.material.depthTest = false;
    marker.visible = false;
    protonMarkerGroup.add(marker);
    protonMarkers.push({
      mesh: marker,
      seed: Math.random(),
      phase: Math.random() * TAU,
      parity: i % 2 === 0 ? 1 : -1
    });
  }

  function getViewerWorldDir() {
    camera.getWorldDirection(_viewerDirTmp);
    return _viewerDirTmp.multiplyScalar(-1).normalize();
  }

  function getViewerLocalDir() {
    getViewerWorldDir(); // result in _viewerDirTmp
    _invQTmp.copy(sphereGroup.quaternion).invert();
    return _viewerDirTmp.applyQuaternion(_invQTmp).normalize();
  }

  function getPointerWorldDir() {
    if (state.pointerLocked) {
      return state.pointerLocalLocked.clone().applyQuaternion(sphereGroup.quaternion).normalize();
    }
    return state.pointerManualLocal.clone().applyQuaternion(sphereGroup.quaternion).normalize();
  }

  function getPointerLocalDir() {
    if (state.pointerLocked) return state.pointerLocalLocked.clone();
    return state.pointerManualLocal.clone();
  }

  function erasureVisualActive() {
    return env.erasureOn && env.lamMode === "sweep" && state.running && state.qLocal.lengthSq() > EPS;
  }

  function getVisualPointerLocalDir() {
    return erasureVisualActive() ? state.qLocal.clone() : getPointerLocalDir();
  }

  function getVisualPointerWorldDir() {
    return getVisualPointerLocalDir().applyQuaternion(sphereGroup.quaternion).normalize();
  }

  function reanchorToCurrentView(resetTrace = false) {
    const viewerLocal = getViewerLocalDir();
    if (viewerLocal.lengthSq() < EPS) return;
    viewerLocal.normalize();
    state.pointerLocked = false;
    state.lockProgress = 0;
    state.pointerLocalLocked.copy(viewerLocal);
    state.pointerManualLocal.copy(viewerLocal);
    state.qLocal.copy(viewerLocal);
    state.qMemoryLocal.copy(viewerLocal);
    state.basinTargetLocal.copy(viewerLocal);
    state.pointerWorldCached.copy(getViewerWorldDir());
    const { theta, phi } = thetaPhiFromVec(viewerLocal);
    state.prevTheta = theta;
    state.prevPhi = phi;
    if (resetTrace) {
      state.qTrace = [viewerLocal.clone()];
    } else {
      state.qTrace.push(viewerLocal.clone());
      if (state.qTrace.length > MAX_Q_TRACE_POINTS) state.qTrace.shift();
    }
  }

  function tDecPs() {
    if (env.bathGHz <= 0) return Infinity;
    return Math.max(1e-6, env.tScale * (1000 / env.bathGHz));
  }

  function QFromEnv() {
    const tps = tDecPs();
    if (!isFinite(tps)) return 0;
    return 1 / Math.max(1e-6, tps);
  }

  function updateQState(lam, qBathRaw, dtRealS = 1 / 60) {
    const lambda73 = lambda73ResonanceProfile(lam);
    const pointerLocal = getPointerLocalDir();
    const qBath = clamp01(Math.log10(1 + Math.max(0, qBathRaw)) / 3);
    let qZ = clamp01(0.5 + 0.5 * pointerLocal.z);
    let qT = env.lamMode === "sweep"
      ? qBath
      : clamp01(0.60 * qBath + 0.40 * state.qMemoryScalar);
    // Framerate-independent blend: same wall-clock response time at 20fps or 60fps.
    // 1 - exp(-dt * rate) matches 0.18/frame at 60fps when rate ≈ 11.8.
    const _blendRate = env.lamMode === "sweep" ? 11.8 : (17.0 + 20.0 * AOfLam(lam));
    const localBlend = clamp01(1 - Math.exp(-dtRealS * _blendRate));
    const qLocal = state.qMemoryLocal.clone().lerp(pointerLocal, localBlend);
    if (lambda73.resonance73 > EPS) {
      const basis = orbitalBasis(pointerLocal);
      const qpAmp = 0.035 * lambda73.resonance73 * (0.45 + 0.55 * lambda73.quasi);
      qLocal.addScaledVector(
        basis.u,
        qpAmp * Math.sin(state.visualTimeS * 6.854 + state.psiPhase + 0.8 * state.bathPhase)
      );
      qLocal.addScaledVector(
        basis.v,
        0.85 * qpAmp * Math.sin(state.visualTimeS * 11.09 + TAU * qT + 0.5 * state.psiPhase)
      );
    }
    if (lambda73.reemerge74 > EPS && state.basinTargetLocal.lengthSq() > EPS) {
      qLocal.lerp(state.basinTargetLocal, 0.05 * lambda73.reemerge74 * (0.25 + 0.75 * lambda73.basinBias));
    }
    if (qLocal.lengthSq() < EPS) qLocal.copy(pointerLocal);
    qLocal.normalize();
    let qSaddleBase = clamp01(lerp(qT, qZ, env.saddle));
    const erasureTarget = sampleQuantumErasureTarget() || currentQuantumErasureTarget();
    if (erasureTarget) {
      const reverseGate = smooth01(clamp01(state.erasureReturnPhase));
      const retrace = clamp01(0.5 + 0.5 * qLocal.dot(erasureTarget.local));
      const backflow = clamp01(
        env.erasureGain *
        reverseGate *
        (0.22 + 0.78 * retrace) *
        (0.22 + 0.78 * state.erasureCollision) *
        (0.28 + 0.72 * qSaddleBase)
      );
      const retraceMix = clamp(0.58 + 0.34 * backflow, 0, 0.96);
      qLocal.lerp(erasureTarget.local, retraceMix).normalize();
      qZ = lerp(qZ, erasureTarget.zTrack, 0.54 + 0.30 * backflow);
      qT = lerp(qT, erasureTarget.tTrack, 0.54 + 0.30 * backflow);
      qSaddleBase = clamp01(lerp(qT, qZ, env.saddle));
      state.erasureBackflow = backflow;
      state.erasureRetrace = retrace;
    } else {
      state.erasureBackflow = 0;
      state.erasureRetrace = 0;
    }
    const qSaddle = clamp01(
      qSaddleBase * (1 - 0.10 * lambda73.diffusion73) +
      0.12 * lambda73.reemerge74 * (0.35 + 0.65 * lambda73.quasi)
    );
    state.erasureTunnel = clamp01(
      (0.24 + 0.76 * qSaddle) *
      (0.20 + 0.80 * state.erasureBackflow) *
      (0.24 + 0.76 * state.erasureCollision)
    );
    const qScalar = clamp01(0.42 * qBath + 0.38 * qSaddle + 0.20 * state.qMemoryScalar);
    const zC = 2 * qZ - 1;
    const tC = 2 * qT - 1;
    const sC = 2 * qSaddle - 1;
    const qComplex = C(
      (1 - env.saddle) * zC + env.saddle * sC + 0.18 * lambda73.resonance73 * (2 * lambda73.quasi - 1),
      tC - 0.45 * zC + 0.12 * lambda73.reemerge74 * (2 * lambda73.quasi - 1)
    );

    state.qLocal.copy(qLocal);
    state.qBath = qBath;
    state.qZTrack = qZ;
    state.qTTrack = qT;
    state.qSaddle = qSaddle;
    state.qScalar = qScalar;
    state.qComplex = qComplex;

    // Backend-authoritative override: replace scalar tracks with solved QTomo values.
    // Visual direction (qLocal), erasure, and resonance logic above run unchanged;
    // only the scalar outputs are replaced so bridge and diagnostics get real state.
    const _bqt = state.pythonE8?.qtomo;
    if (_bqt) {
      state.qZTrack = finiteOr(_bqt.zTrack, state.qZTrack);
      state.qTTrack = finiteOr(_bqt.tTrack, state.qTTrack);
      state.qSaddle = finiteOr(_bqt.saddle, state.qSaddle);
      state.qScalar = finiteOr(_bqt.lambdaQ, state.qScalar);
    }

    return {
      local: qLocal.clone(),
      bath: qBath,
      zTrack: state.qZTrack,
      tTrack: state.qTTrack,
      saddle: state.qSaddle,
      scalar: state.qScalar,
      memory: state.qMemoryScalar,
      complex: qComplex
    };
  }

  function currentLambdaWindow() {
    const lo = clamp01(Math.min(env.lamMin, env.lamMax));
    const hi = clamp01(Math.max(env.lamMin, env.lamMax));
    return {
      lo,
      hi,
      mid: 0.5 * (lo + hi),
      span: Math.max(EPS, hi - lo)
    };
  }

  function lambdaOfTime() {
    if (env.lamMode === "static") {
      state.erasureSweepNorm = 0;
      state.erasureDirection = 1;
      state.erasureForwardPhase = 0;
      state.erasureReturnPhase = 0;
      state.erasureCollision = 0;
      state.cycleShot = 0;
      return env.lamStatic;
    }
    const cycleS = Math.max(1e-6, env.tSweep);
    const rawPhase = (state.lambdaClockS % cycleS) / cycleS;
    const cycleN = Math.floor(state.lambdaClockS / cycleS);
    const { lo, hi, span } = currentLambdaWindow();
    if (!env.erasureOn) {
      state.lambdaCycleN = cycleN;
      state.erasureDirection = 1;
      state.erasureSweepNorm = rawPhase;
      state.erasureForwardPhase = rawPhase;
      state.erasureReturnPhase = 0;
      state.erasureCollision = smooth01(clamp01(1 - Math.abs(rawPhase - 0.5) / 0.5));
      state.cycleShot = rawPhase;
      return clamp01(lerp(lo, hi, rawPhase));
    }
    const lamNorm = clamp01(state.erasureSweepNorm);
    const forward = state.erasureDirection >= 0;
    state.erasureForwardPhase = forward ? lamNorm : 1;
    state.erasureReturnPhase = forward ? 0 : (1 - lamNorm);
    state.cycleShot = forward ? lamNorm : 1 - lamNorm;
    const lam = lerp(lo, hi, lamNorm);
    const collision = 1 - Math.abs(lam - (lo + 0.5 * span)) / Math.max(EPS, 0.5 * span);
    state.erasureCollision = smooth01(clamp01(collision));
    return clamp01(lam);
  }

  function lambdaMemoryDepth(lam) {
    if (env.lamMode !== "sweep") return clamp01(lam);
    return clamp01(Math.max(lam, env.lamFloor));
  }

  function luminousGateFromLambda(lam) {
    return smooth01(clamp01((lambdaMemoryDepth(lam) - 0.26) / 0.10));
  }

  function fineStructureProfile(lam) {
    const lamDepth = lambdaMemoryDepth(lam);
    const detune = lamDepth - FINE_STRUCTURE_100X;
    const rawLock = smooth01(clamp01(1 - Math.abs(detune) / 0.055));
    const lock = env.fineStructureOn ? clamp01(env.fineStructureGain * rawLock) : 0;
    const luminousGate = luminousGateFromLambda(lam);
    const visible = env.fineStructureOn
      ? clamp01(luminousGate * (0.52 + 0.48 * lock))
      : luminousGate;
    const latent = env.fineStructureOn
      ? clamp01((0.12 + 0.88 * smooth01(clamp01((lamDepth - 0.10) / 0.24))) * (0.72 + 0.28 * lock))
      : visible;
    const emLike = env.fineStructureOn
      ? clamp01(0.34 * luminousGate + 0.46 * lock + 0.20 * smooth01(clamp01((lamDepth - 0.68) / 0.08)))
      : luminousGate;
    const regulation = env.fineStructureOn ? clamp01(0.35 + 0.65 * lock) : 1;
    const profile = {
      alpha0: FINE_STRUCTURE_ALPHA,
      alpha100: FINE_STRUCTURE_100X,
      detune,
      lock,
      visible,
      latent,
      emLike,
      regulation
    };
    state.alphaProfile = profile;
    return profile;
  }

  function photonReleaseState(lam, qState, bridge, alphaProfile = fineStructureProfile(lam)) {
    const lamDepth = lambdaMemoryDepth(lam);
    const luminousGate = luminousGateFromLambda(lam);
    const antiZenoGate = smooth01(clamp01((lamDepth - 0.26) / 0.12));
    const latent = clamp01(
      (1 - luminousGate) *
      (0.22 + 0.78 * (1 - bridge.attract)) *
      (0.25 + 0.75 * (1 - qState.tTrack + qState.saddle * 0.35))
    );
    const collapse = clamp01(
      antiZenoGate *
      (0.16 + 0.84 * bridge.attract) *
      (0.12 + 0.88 * qState.tTrack) *
      (0.12 + 0.88 * state.higgsPerturb)
    );
    const tunnel = clamp01(
      antiZenoGate *
      (0.22 + 0.78 * qState.saddle) *
      (0.20 + 0.80 * bridge.screen) *
      (0.18 + 0.82 * alphaProfile.emLike)
    );
    const release = clamp01(
      (0.25 + 0.75 * collapse) *
      (0.18 + 0.82 * tunnel) *
      (0.18 + 0.82 * luminousGate)
    );
    const channelOpen = clamp01(
      antiZenoGate *
      smooth01(clamp01((state.higgsVev + 0.65 * state.higgsPerturb - 0.08) / 0.20)) *
      (0.24 + 0.32 * clamp01(qState.tTrack) + 0.26 * clamp01(bridge.attract) + 0.18 * clamp01(bridge.confine))
    );
    const latchedChannel = clamp01(state.lightChannelLatch || 0);
    const visible = clamp01(Math.max(
      release * (0.26 + 0.74 * alphaProfile.visible),
      Math.max(channelOpen, latchedChannel) * (0.82 + 0.18 * alphaProfile.visible)
    ));
    return { latent, collapse, tunnel, release, visible, channelOpen };
  }

  function atomicLightResponse(lam, qState, bridge, hairStats, alphaProfile = fineStructureProfile(lam), photonState = photonReleaseState(lam, qState, bridge, alphaProfile), collider = state.collider) {
    const lambdaBase = luminousGateFromLambda(lam);
    const valenceMotion = clamp01(
      0.34 * clamp01(qState.tTrack) +
      0.24 * clamp01(qState.saddle) +
      0.18 * clamp01(bridge.confine) +
      0.12 * clamp01(bridge.attract) +
      0.12 * clamp01(hairStats.conf || 0)
    );
    const collisionRadiance = env.colliderOn
      ? clamp01(
        0.42 * clamp01(collider.overlap || 0) +
        0.30 * clamp01(collider.energyNorm || 0) +
        0.28 * clamp01((collider.lambdaBoost || 0) / 1.8)
      )
      : 0;
    const photonDrive = clamp01(
      0.28 * photonState.visible +
      0.26 * photonState.release +
      0.18 * photonState.tunnel +
      0.14 * alphaProfile.visible +
      0.14 * alphaProfile.emLike
    );
    const openChannelRaw = clamp01(
      0.52 * clamp01(photonState.channelOpen || 0) +
      0.20 * smooth01(clamp01((state.higgsVev - 0.03) / 0.12)) +
      0.16 * smooth01(clamp01((state.higgsPerturb - 0.08) / 0.14)) +
      0.12 * clamp01(qState.tTrack) +
      0.10 * clamp01(bridge.attract)
    );
    if (lambdaMemoryDepth(lam) <= 1e-6 || (state.higgsVev <= 0.002 && state.higgsPerturb <= 0.002)) {
      state.lightChannelLatch = 0;
    } else {
      const holdGate = smooth01(clamp01((lambdaMemoryDepth(lam) - 0.30) / 0.08));
      const releaseGate = smooth01(clamp01((state.higgsVev + 0.65 * state.higgsPerturb + 0.20 * bridge.attract - 0.10) / 0.16));
      const targetChannel = clamp01(Math.max(openChannelRaw, holdGate * releaseGate));
      if (targetChannel >= state.lightChannelLatch) {
        state.lightChannelLatch = targetChannel;
      } else {
        const decay = holdGate * releaseGate > 0.12 ? 0.9992 : 0.97;
        state.lightChannelLatch = Math.max(targetChannel, state.lightChannelLatch * decay);
      }
    }
    const openChannel = clamp01(Math.max(openChannelRaw, state.lightChannelLatch || 0));
    const propagation = clamp01(
      0.18 * photonState.tunnel +
      0.18 * clamp01(bridge.screen) +
      0.10 * alphaProfile.visible +
      0.14 * valenceMotion +
      0.10 * collisionRadiance +
      0.30 * openChannel
    );
    const transientLuminance = clamp01(
      0.08 * lambdaBase +
      0.34 * photonDrive +
      0.28 * valenceMotion +
      0.18 * collisionRadiance
    );
    const sustainedLuminance = clamp01(
      0.68 * openChannel +
      0.12 * valenceMotion +
      0.10 * collisionRadiance +
      0.10 * clamp01(bridge.attract)
    );
    const luminance = clamp01(Math.max(transientLuminance, sustainedLuminance));
    const bloom = clamp01(0.55 * luminance + 0.45 * propagation);
    return { lambdaBase, photonDrive, openChannel, valenceMotion, collisionRadiance, propagation, luminance, bloom };
  }

  function currentAtomicClockPreset() {
    return ATOMIC_CLOCK_PRESETS[env.clockSpecies] || ATOMIC_CLOCK_PRESETS.cs133;
  }

  function resetAtomicClockState() {
    state.clockBeatPhase = 0;
    state.clockCycles = 0;
    state.clockAtomicSeconds = 0;
    state.clockDriftSeconds = 0;
    state.clockLastLambdaSeconds = 0;
    state.clockLastTickIndex = -1;
    state.clockPulseLife = 0;
    state.clockPulseStart.set(0, 0, 0);
    state.clockPulseMid.set(0, 0, 0);
    state.clockPulseEnd.set(0, 0, 0);
    state.clockLastRelativeLocal.copy(state.qLocal || SEED_POINTER_LOCAL).normalize();
    state.clockLockHist = [];
    state.clockBeatHist = [];
    state.clockDriftHist = [];
    state.clockEntHist = [];
    state.clockEntangledState = normalizeComplexVector([C(0, 0), C(Math.SQRT1_2, 0), C(-Math.SQRT1_2, 0), C(0, 0)]);
    state.clockConcurrence = 1;
    state.clockSingletWeight = 1;
    state.clockBellPhase = Math.PI;
  }

  function loadAtomicClockPreset(key = env.clockSpecies) {
    const preset = ATOMIC_CLOCK_PRESETS[key] || ATOMIC_CLOCK_PRESETS.cs133;
    env.clockSpecies = preset.key;
    env.clockReferenceGHz = preset.referenceGHz;
    env.bathGHz = preset.referenceGHz;
    if (Number.isFinite(preset.timeScalePs)) env.tScale = preset.timeScalePs;
    resetAtomicClockState();
    applyElement(preset.elementSymbol, preset.z, preset.mass, preset.ionCharge);
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
    syncUI();
  }

  function lockAtomicClockPeriod(key = env.clockSpecies) {
    const preset = ATOMIC_CLOCK_PRESETS[key] || ATOMIC_CLOCK_PRESETS.cs133;
    env.clockSpecies = preset.key;
    env.clockReferenceGHz = preset.referenceGHz;
    resetAtomicClockState();
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
    syncUI();
  }

  function computeAtomicClockState(lam, qState, bridge, kernel, dtPhysS, isEvolving) {
    const preset = currentAtomicClockPreset();
    const refGHz = Math.max(EPS, finiteOr(env.clockReferenceGHz, preset.referenceGHz));
    const referencePeriodPs = periodPsFromGHz(refGHz);
    const driveGHz = Math.max(0, finiteOr(env.bathGHz, 0));
    const detuneGHz = driveGHz - refGHz;
    const detuneMHz = detuneGHz * 1000;
    const detuneNorm = clamp01(Math.abs(detuneGHz) / Math.max(EPS, refGHz * 0.015));
    const speciesMatch = state.element.symbol.toLowerCase() === preset.elementSymbol.toLowerCase();
    const massCloseness = clamp01(1 - Math.abs(state.element.mass - preset.mass) / 2);
    const isotopeGate = speciesMatch ? (0.65 + 0.35 * massCloseness) : 0.18 * massCloseness;
    const coherenceGate = clamp01(0.25 + 0.75 * bridge.coherenceMatch);
    const emGate = clamp01(0.20 + 0.80 * state.alphaProfile.visible);
    const regulationGate = clamp01(0.25 + 0.75 * state.alphaProfile.regulation);
    const decohereSuppression = clamp01(1 - 0.72 * bridge.decohere);
    const detuneGate = smooth01(clamp01(1 - detuneNorm));
    const quasiSuppression = clamp01(1 - 0.65 * bridge.quasi73);
    const kernelSupport = clamp01(0.22 + 0.78 * kernel.K);
    const lock = env.clockOn
      ? clamp01(
        env.clockGain *
        isotopeGate *
        coherenceGate *
        emGate *
        regulationGate *
        decohereSuppression *
        detuneGate *
        quasiSuppression *
        kernelSupport
      )
      : 0;
    const lambdaSeconds = Math.max(0, (lam / 0.1) * env.clockLambdaStepSec);
    const lambdaDeltaSeconds = Math.max(0, Math.abs(lambdaSeconds - finiteOr(state.clockLastLambdaSeconds, 0)));
    const phaseDriftPerSecond =
      (detuneGHz / refGHz) * (0.10 + 0.90 * (1 - lock)) +
      0.0045 * (bridge.decohere - 0.85 * bridge.coherenceMatch) * (0.20 + 0.80 * (1 - lock)) +
      0.0025 * bridge.quasi73 * (0.25 + 0.75 * kernel.handoff);
    const atomicSeconds = env.clockOn ? lambdaSeconds * (1 + phaseDriftPerSecond) : 0;
    const driftSeconds = env.clockOn ? atomicSeconds - lambdaSeconds : 0;
    const phaseRateHz =
      Math.abs(detuneGHz) * 1e6 * (0.20 + 0.80 * (1 - lock)) +
      refGHz * 1e6 * 0.0015 * (0.15 + 0.85 * bridge.quasi73) * (0.20 + 0.80 * (1 - lock));
    let beatPhase = state.clockBeatPhase;
    if (env.clockOn && isEvolving && state.running) {
      beatPhase = ((beatPhase + TAU * phaseRateHz * Math.max(dtPhysS, lambdaDeltaSeconds)) % TAU + TAU) % TAU;
      state.clockBeatPhase = beatPhase;
      state.clockCycles = atomicSeconds * refGHz * 1e9;
      state.clockAtomicSeconds = atomicSeconds;
      state.clockDriftSeconds = driftSeconds;
      state.clockLastLambdaSeconds = lambdaSeconds;
    } else if (!env.clockOn) {
      state.clockBeatPhase = 0;
      state.clockCycles = 0;
      state.clockAtomicSeconds = 0;
      state.clockDriftSeconds = 0;
      state.clockLastLambdaSeconds = lambdaSeconds;
      beatPhase = 0;
    }
    const visiblePhase =
      beatPhase +
      TAU * lambdaSeconds * (0.16 + 0.84 * (0.25 + 0.75 * lock)) +
      0.45 * TAU * bridge.quasi73 +
      0.25 * finiteOr(state.clockBellPhase, Math.PI);
    const phaseResidual = 0.5 + 0.5 * Math.cos(visiblePhase);
    const tickPhase = ((atomicSeconds % 1) + 1) % 1;
    const tickSignal = env.clockOn ? Math.pow(0.5 + 0.5 * Math.cos(TAU * tickPhase), 1.6) : 0;
    const beatNorm = tickSignal;
    const driftNorm = clamp01(0.5 + 0.5 * Math.tanh(driftSeconds * 8));
    const tickVisibility = clamp01(lock * (0.35 + 0.65 * luminousGateFromLambda(lam)));
    return {
      preset,
      refGHz,
      referencePeriodPs,
      driveGHz,
      detuneGHz,
      detuneMHz,
      detuneNorm,
      speciesMatch,
      isotopeGate,
      coherenceGate,
      emGate,
      regulationGate,
      quasiSuppression,
      kernelSupport,
      lock,
      beatNorm,
      phaseResidual,
      tickPhase,
      tickSignal,
      driftNorm,
      tickVisibility,
      lambdaSeconds,
      cycles: env.clockOn ? atomicSeconds * refGHz * 1e9 : 0,
      atomicSeconds,
      driftSeconds
    };
  }

  function computeEntangledCesiumClockState(lam, qState, bridge, kernel, clockStats, dtPhysS, isEvolving) {
    let stateVec = cloneComplexVector(state.clockEntangledState);
    if (!stateVec.length) {
      stateVec = normalizeComplexVector([C(0, 0), C(Math.SQRT1_2, 0), C(-Math.SQRT1_2, 0), C(0, 0)]);
    }
    if (env.clockOn && env.clockEntangledOn && isEvolving && state.running) {
      const detuneOmega = TAU * clockStats.detuneGHz * 1e9;
      const exchangeOmega =
        TAU *
        clockStats.refGHz *
        1e9 *
        0.0025 *
        env.clockEntGain *
        (0.20 + 0.80 * clockStats.lock) *
        (0.25 + 0.75 * qState.saddle) *
        (0.25 + 0.75 * kernel.handoff);
      const pairOmega =
        TAU *
        clockStats.refGHz *
        1e9 *
        0.0008 *
        env.clockEntGain *
        (0.25 + 0.75 * luminousGateFromLambda(lam)) *
        (0.30 + 0.70 * state.alphaProfile.visible);
      const memoryOmega =
        TAU *
        clockStats.refGHz *
        1e9 *
        0.0012 *
        env.clockEntGain *
        (0.20 + 0.80 * kernel.K) *
        (0.20 + 0.80 * state.erasureBackflow);

      const a = cloneComplex(stateVec[0]);
      const b = cloneComplex(stateVec[1]);
      const c = cloneComplex(stateVec[2]);
      const d = cloneComplex(stateVec[3]);
      const i = C(0, 1);
      const hA = cAdd(cScale(b, 0.5 * detuneOmega), cScale(c, exchangeOmega + memoryOmega));
      const hB = cAdd(cScale(c, -0.5 * detuneOmega), cScale(b, exchangeOmega + memoryOmega));
      const h00 = cScale(d, pairOmega);
      const h11 = cScale(a, pairOmega);
      let next = [
        cSub(a, cScale(cMul(i, h00), dtPhysS)),
        cSub(b, cScale(cMul(i, hA), dtPhysS)),
        cSub(c, cScale(cMul(i, hB), dtPhysS)),
        cSub(d, cScale(cMul(i, h11), dtPhysS))
      ];
      const dephase = clamp01(
        bridge.decohere *
        (0.20 + 0.80 * (1 - clockStats.lock)) *
        (0.22 + 0.78 * bridge.quasi73)
      );
      next[0] = cScale(next[0], 1 - 0.28 * dephase);
      next[3] = cScale(next[3], 1 - 0.28 * dephase);
      next[1] = cScale(next[1], 1 - 0.10 * dephase);
      next[2] = cScale(next[2], 1 - 0.10 * dephase);
      stateVec = normalizeComplexVector(next);
      state.clockEntangledState = cloneComplexVector(stateVec);
    }

    const [a, b, c, d] = stateVec;
    const concurrence = clamp01(2 * cAbs(cSub(cMul(a, d), cMul(b, c))));
    const singletAmp = cScale(cSub(b, c), Math.SQRT1_2);
    const singletWeight = clamp01(cAbs2(singletAmp));
    const bellPhase = cArg(cMul(b, cConj(c)));
    state.clockConcurrence = concurrence;
    state.clockSingletWeight = singletWeight;
    state.clockBellPhase = bellPhase;
    return {
      amplitudes: stateVec,
      concurrence,
      singletWeight,
      bellPhase,
      active: env.clockOn && env.clockEntangledOn
    };
  }

  function currentPreviewBandConfig() {
    return PREVIEW_BANDS[env.previewBand] || PREVIEW_BANDS["0.70-0.80"];
  }

  function previewBandState(lam) {
    const band = currentPreviewBandConfig();
    const width = Math.max(EPS, band.hi - band.lo);
    const center = 0.5 * (band.lo + band.hi);
    const half = 0.5 * width;
    const gate = smooth01(clamp01(1 - Math.abs(lam - center) / Math.max(EPS, half)));
    return {
      ...band,
      gate,
      phase: clamp01((lam - band.lo) / width),
      inside: lam >= band.lo && lam <= band.hi
    };
  }

  function currentQuantumErasureTarget() {
    if (!(env.erasureOn && env.lamMode === "sweep" && state.erasureDirection < 0)) return null;
    if (state.erasurePath.length < 4) return null;
    const idx = clamp(
      Math.round((1 - clamp01(state.erasureReturnPhase)) * (state.erasurePath.length - 1)),
      0,
      state.erasurePath.length - 1
    );
    return state.erasurePath[idx] || null;
  }

  function currentQuantumErasureTargetIndex() {
    if (!(env.erasureOn && env.lamMode === "sweep" && state.erasureDirection < 0)) return -1;
    if (state.erasurePath.length < 4) return -1;
    return clamp(
      Math.round((1 - clamp01(state.erasureReturnPhase)) * (state.erasurePath.length - 1)),
      0,
      state.erasurePath.length - 1
    );
  }

  function lerpQuantumErasureSample(a, b, t) {
    const blend = clamp01(t);
    return {
      local: a.local.clone().lerp(b.local, blend).normalize(),
      scalar: lerp(a.scalar, b.scalar, blend),
      bath: lerp(finiteOr(a.bath, 0), finiteOr(b.bath, 0), blend),
      zTrack: lerp(a.zTrack, b.zTrack, blend),
      tTrack: lerp(a.tTrack, b.tTrack, blend),
      saddle: lerp(a.saddle, b.saddle, blend),
      complex: C(
        lerp(a.complex?.re ?? 0, b.complex?.re ?? 0, blend),
        lerp(a.complex?.im ?? 0, b.complex?.im ?? 0, blend)
      ),
      k1: lerp(a.k1 ?? 0, b.k1 ?? 0, blend),
      k2: lerp(a.k2 ?? 0, b.k2 ?? 0, blend),
      kernelK: lerp(a.kernelK ?? 0, b.kernelK ?? 0, blend),
      epDensity: lerp(a.epDensity ?? 0, b.epDensity ?? 0, blend),
      handoff: lerp(a.handoff ?? 0, b.handoff ?? 0, blend),
      memoryKick: lerp(a.memoryKick ?? 0, b.memoryKick ?? 0, blend),
      qKickSource: lerp(a.qKickSource ?? 0, b.qKickSource ?? 0, blend),
      memoryScalar: lerp(a.memoryScalar ?? a.scalar, b.memoryScalar ?? b.scalar, blend),
      memoryLocal: a.memoryLocal.clone().lerp(b.memoryLocal, blend).normalize()
    };
  }

  function sampleQuantumErasureTarget() {
    if (!(env.erasureOn && env.lamMode === "sweep" && state.erasureDirection < 0)) return null;
    if (state.erasurePath.length < 4) return null;
    const f = (1 - clamp01(state.erasureReturnPhase)) * (state.erasurePath.length - 1);
    const i0 = clamp(Math.floor(f), 0, state.erasurePath.length - 1);
    const i1 = clamp(i0 + 1, 0, state.erasurePath.length - 1);
    if (i0 === i1) return state.erasurePath[i0] || null;
    return lerpQuantumErasureSample(state.erasurePath[i0], state.erasurePath[i1], f - i0);
  }

  function updateQuantumErasureDebugReadout() {
    if (!ui.erasureDebug) return;
    const idx = currentQuantumErasureTargetIndex();
    if (state.erasureDirection < 0 && idx >= 0) {
      if (idx === state.erasureReplayIndex) state.erasureReplayHoldFrames += 1;
      else state.erasureReplayHoldFrames = 0;
      state.erasureReplayIndex = idx;
    } else {
      state.erasureReplayIndex = idx;
      state.erasureReplayHoldFrames = 0;
      if (state.erasureDirection >= 0) state.erasureReplayBenchHits = 0;
    }

    const discrete = idx >= 0 ? state.erasurePath[idx] : null;
    const sampled = sampleQuantumErasureTarget();
    const replayPayload = sampleQuantumErasureReplayPayload();
    const payloadReady = !!replayPayload;
    const samplePhase = sampled && Number.isFinite(sampled.phase) ? sampled.phase.toFixed(4) : "---";
    const discretePhase = discrete && Number.isFinite(discrete.phase) ? discrete.phase.toFixed(4) : "---";
    ui.erasureDebug.textContent =
      `dir=${state.erasureDirection < 0 ? "return" : "forward"}  lam=${state.lambdaNow.toFixed(4)}  path=${state.erasurePath.length}/${state.erasurePathMax}\n` +
      `fwd=${state.erasureForwardPhase.toFixed(4)}  ret=${state.erasureReturnPhase.toFixed(4)}  collision=${state.erasureCollision.toFixed(4)}  backflow=${state.erasureBackflow.toFixed(4)}\n` +
      `idx=${idx}  hold=${state.erasureReplayHoldFrames}  samplePhase=${samplePhase}  discretePhase=${discretePhase}\n` +
      `payload=${payloadReady ? "bench+lattice+psi" : "missing"}  benchReplayHits=${state.erasureReplayBenchHits}  qTarget=${discrete ? poleNameForAxis(discrete.local) : "none"}`;
  }

  function cloneBenchASnapshot(benchA) {
    if (!benchA) return null;
    return {
      ...benchA,
      r: benchA.r ? benchA.r.clone() : new THREE.Vector3(0, 0, 1),
      rho: benchA.rho ? mCopy(benchA.rho) : null,
      gmAll: Array.isArray(benchA.gmAll) ? benchA.gmAll.slice() : []
    };
  }

  function cloneLatticeSnapshot(lattice) {
    if (!lattice) return null;
    return {
      ...lattice,
      sample2x2: lattice.sample2x2 ? { ...lattice.sample2x2 } : null
    };
  }

  function clonePsiStepSnapshot(psiStep) {
    if (!psiStep) return null;
    return {
      psiPrev: cloneComplex(psiStep.psiPrev),
      psiQuartic: cloneComplex(psiStep.psiQuartic),
      psiDrive: cloneComplex(psiStep.psiDrive),
      memKick: cloneComplex(psiStep.memKick),
      psiNext: cloneComplex(psiStep.psiNext),
      psiAbs: finiteOr(psiStep.psiAbs, 0),
      psiPhase: finiteOr(psiStep.psiPhase, 0)
    };
  }

  function lerpComplexValue(a, b, blend) {
    return C(
      lerp(a?.re ?? 0, b?.re ?? 0, blend),
      lerp(a?.im ?? 0, b?.im ?? 0, blend)
    );
  }

  function lerpRhoSnapshot(a, b, blend) {
    if (!(a || b)) return null;
    if (!a) return mCopy(b);
    if (!b) return mCopy(a);
    return a.map((row, i) => row.map((z, j) => lerpComplexValue(z, b[i]?.[j], blend)));
  }

  function lerpBenchASnapshot(a, b, blend) {
    if (!(a || b)) return null;
    if (!a) return cloneBenchASnapshot(b);
    if (!b) return cloneBenchASnapshot(a);
    const r = a.r.clone().lerp(b.r, blend);
    if (r.lengthSq() < EPS) r.set(0, 0, 1);
    else r.normalize();
    const out = {
      ...a,
      r,
      rho: lerpRhoSnapshot(a.rho, b.rho, blend),
      a1: lerp(finiteOr(a.a1, 0), finiteOr(b.a1, 0), blend),
      a2: lerp(finiteOr(a.a2, 0), finiteOr(b.a2, 0), blend),
      a3: lerp(finiteOr(a.a3, 0), finiteOr(b.a3, 0), blend),
      a4: lerp(finiteOr(a.a4, 0), finiteOr(b.a4, 0), blend),
      a5: lerp(finiteOr(a.a5, 0), finiteOr(b.a5, 0), blend),
      a6: lerp(finiteOr(a.a6, 0), finiteOr(b.a6, 0), blend),
      a7: lerp(finiteOr(a.a7, 0), finiteOr(b.a7, 0), blend),
      a8: lerp(finiteOr(a.a8, 0), finiteOr(b.a8, 0), blend),
      c2Proxy: lerp(finiteOr(a.c2Proxy, 0), finiteOr(b.c2Proxy, 0), blend),
      colorOrder: lerp(finiteOr(a.colorOrder, 0), finiteOr(b.colorOrder, 0), blend),
      R2_1: lerp(finiteOr(a.R2_1, 0), finiteOr(b.R2_1, 0), blend),
      R2_2: lerp(finiteOr(a.R2_2, 0), finiteOr(b.R2_2, 0), blend),
      R2_3: lerp(finiteOr(a.R2_3, 0), finiteOr(b.R2_3, 0), blend),
      P2_now: lerp(finiteOr(a.P2_now, 0), finiteOr(b.P2_now, 0), blend),
      Sproxy: lerp(finiteOr(a.Sproxy, 0), finiteOr(b.Sproxy, 0), blend)
    };
    const gmLen = Math.max(a.gmAll?.length || 0, b.gmAll?.length || 0);
    out.gmAll = Array.from({ length: gmLen }, (_, i) =>
      lerp(finiteOr(a.gmAll?.[i], 0), finiteOr(b.gmAll?.[i], 0), blend)
    );
    return out;
  }

  function lerpLatticeSnapshot(a, b, blend) {
    if (!(a || b)) return null;
    if (!a) return cloneLatticeSnapshot(b);
    if (!b) return cloneLatticeSnapshot(a);
    return {
      ...a,
      beta: lerp(finiteOr(a.beta, 0), finiteOr(b.beta, 0), blend),
      plaq: lerp(finiteOr(a.plaq, 0), finiteOr(b.plaq, 0), blend),
      W1: lerp(finiteOr(a.W1, 0), finiteOr(b.W1, 0), blend),
      W2: lerp(finiteOr(a.W2, 0), finiteOr(b.W2, 0), blend),
      sample2x2: blend < 0.5
        ? (a.sample2x2 ? { ...a.sample2x2 } : null)
        : (b.sample2x2 ? { ...b.sample2x2 } : null)
    };
  }

  function lerpPsiStepSnapshot(a, b, blend) {
    if (!(a || b)) return null;
    if (!a) return clonePsiStepSnapshot(b);
    if (!b) return clonePsiStepSnapshot(a);
    return {
      psiPrev: lerpComplexValue(a.psiPrev, b.psiPrev, blend),
      psiQuartic: lerpComplexValue(a.psiQuartic, b.psiQuartic, blend),
      psiDrive: lerpComplexValue(a.psiDrive, b.psiDrive, blend),
      memKick: lerpComplexValue(a.memKick, b.memKick, blend),
      psiNext: lerpComplexValue(a.psiNext, b.psiNext, blend),
      psiAbs: lerp(finiteOr(a.psiAbs, 0), finiteOr(b.psiAbs, 0), blend),
      psiPhase: lerp(finiteOr(a.psiPhase, 0), finiteOr(b.psiPhase, 0), blend)
    };
  }

  function sampleQuantumErasureReplayPayload() {
    if (!(env.erasureOn && env.lamMode === "sweep" && state.erasureDirection < 0)) return null;
    if (state.erasurePath.length < 4) return null;
    const f = (1 - clamp01(state.erasureReturnPhase)) * (state.erasurePath.length - 1);
    const i0 = clamp(Math.floor(f), 0, state.erasurePath.length - 1);
    const i1 = clamp(i0 + 1, 0, state.erasurePath.length - 1);
    const blend = clamp01(f - i0);
    const s0 = state.erasurePath[i0] || null;
    const s1 = state.erasurePath[i1] || null;
    const benchA = lerpBenchASnapshot(s0?.benchA, s1?.benchA, blend);
    const lattice = lerpLatticeSnapshot(s0?.lattice, s1?.lattice, blend);
    const psiStep = lerpPsiStepSnapshot(s0?.psiStep, s1?.psiStep, blend);
    if (!(benchA && lattice && psiStep)) return null;
    return { benchA, lattice, psiStep };
  }

  function updateQuantumErasurePath(isEvolving, qState, kernel) {
    if (!(env.erasureOn && env.lamMode === "sweep")) {
      state.erasureBackflow = 0;
      state.erasureTunnel = 0;
      state.erasureRetrace = 0;
      return;
    }
    if (!isEvolving) return;
    if (state.erasureDirection > 0) {
      if (state.prevErasureDirection < 0 || state.erasureForwardPhase < 0.03) {
        state.erasurePath = [];
      }
      const phase = clamp01(state.erasureForwardPhase);
      const sample = {
        phase,
        local: qState.local.clone(),
        scalar: qState.scalar,
        bath: qState.bath,
        zTrack: qState.zTrack,
        tTrack: qState.tTrack,
        saddle: qState.saddle,
        complex: C(qState.complex.re, qState.complex.im),
        k1: state.k1Effective,
        k2: state.k2Effective,
        kernelK: clamp01(finiteOr(kernel?.K, state.kernelK)),
        epDensity: kernel.epDensity,
        handoff: kernel.handoff,
        memoryKick: state.memoryKick,
        qKickSource: state.qKickSource,
        memoryScalar: state.qMemoryScalar,
        memoryLocal: state.qMemoryLocal.clone()
      };
      const minPhaseStep = 1 / Math.max(16, state.erasurePathMax - 1);
      const last = state.erasurePath[state.erasurePath.length - 1];
      if (!last || phase - finiteOr(last.phase, -1) >= minPhaseStep || phase >= 0.999) {
        state.erasurePath.push(sample);
        if (state.erasurePath.length > state.erasurePathMax) state.erasurePath.shift();
      } else {
        state.erasurePath[state.erasurePath.length - 1] = sample;
      }
    } else if (state.erasureDirection < 0 && state.erasureReturnPhase > 0.96) {
        state.basinTargetLocal.copy(chooseTunnelBasin(qState));
        state.basinTransfer = clamp01(0.38 + 0.62 * qState.saddle);
    }
    state.prevErasureDirection = state.erasureDirection;
  }

  function enrichQuantumErasureReplayFrame(benchA, lattice, psiStep) {
    if (!(env.erasureOn && env.lamMode === "sweep" && state.erasureDirection > 0)) return;
    if (!state.erasurePath.length) return;
    const sample = state.erasurePath[state.erasurePath.length - 1];
    sample.benchA = cloneBenchASnapshot(benchA);
    sample.lattice = cloneLatticeSnapshot(lattice);
    sample.psiStep = clonePsiStepSnapshot(psiStep);
  }

  function applyQuantumErasureReplay(qState, kernel) {
    const target = sampleQuantumErasureTarget();
    if (!target) return { qState, kernel };
    const reverseGate = smooth01(clamp01(state.erasureReturnPhase));
    state.qLocal.copy(target.local);
    state.qBath = finiteOr(target.bath, state.qBath);
    state.qZTrack = target.zTrack;
    state.qTTrack = target.tTrack;
    state.qSaddle = target.saddle;
    state.qScalar = target.scalar;
    state.qComplex = target.complex ? C(target.complex.re, target.complex.im) : state.qComplex;
    state.qMemoryScalar = finiteOr(target.memoryScalar, target.scalar);
    if (target.memoryLocal) state.qMemoryLocal.copy(target.memoryLocal);
    state.memoryKick = clamp(finiteOr(target.memoryKick, state.memoryKick), -1, 1);
    state.qKickSource = clamp01(finiteOr(target.qKickSource, state.qKickSource));
    state.kernelK = clamp01(finiteOr(target.kernelK, state.kernelK));
    state.k1Effective = clamp01(finiteOr(target.k1, state.k1Effective));
    state.k2Effective = clamp01(finiteOr(target.k2, state.k2Effective));
    state.erasureBackflow = clamp01(reverseGate);
    state.erasureRetrace = 1;
    state.erasureTunnel = clamp01((0.30 + 0.70 * target.saddle) * (0.25 + 0.75 * state.erasureCollision));
    return {
      qState: {
        local: target.local.clone(),
        bath: finiteOr(target.bath, qState.bath),
        zTrack: target.zTrack,
        tTrack: target.tTrack,
        saddle: target.saddle,
        scalar: target.scalar,
        memory: state.qMemoryScalar,
        complex: target.complex ? C(target.complex.re, target.complex.im) : qState.complex
      },
      kernel: {
        K: clamp01(finiteOr(target.kernelK, kernel.K)),
        k1: clamp01(finiteOr(target.k1, kernel.k1)),
        k2: clamp01(finiteOr(target.k2, kernel.k2)),
        ep: kernel.ep,
        epDensity: clamp01(finiteOr(target.epDensity, kernel.epDensity)),
        handoff: clamp01(finiteOr(target.handoff, kernel.handoff))
      }
    };
  }

  function gateG(lam) {
    return sigmoid((lam - 0.73) / Math.max(1e-3, env.saddle));
  }

  function AOfLam(lam) {
    const g = gateG(lam);
    return 4 * g * (1 - g);
  }

  function lambda73ResonanceProfile(lam) {
    const res73 = clamp01(Math.exp(-Math.pow((lam - 0.73) / 0.018, 2)));
    const re74 = clamp01(Math.exp(-Math.pow((lam - 0.742) / 0.012, 2)));
    const q1 = Math.sin(state.visualTimeS * 6.854 + 1.7 * state.psiPhase + 0.8 * state.bathPhase);
    const q2 = Math.sin(state.visualTimeS * 11.09 + TAU * state.qTTrack + 0.45 * state.psiPhase);
    const quasi = clamp01(0.5 + 0.28 * q1 + 0.22 * q2);
    const diffusion73 = clamp01(res73 * (0.72 + 0.28 * (1 - quasi)) * (1 - 0.45 * re74));
    const basinBias = smooth01(clamp01((lam - 0.738) / 0.014));
    return {
      resonance73: res73,
      diffusion73,
      reemerge74: re74,
      quasi,
      basinBias
    };
  }

  function updateCantorDiagonal(metricsRow) {
    if (metricsRow) {
      state.dataMatrix.push(metricsRow);
      if (state.dataMatrix.length > 16) state.dataMatrix.shift();
    }
    if (state.dataMatrix.length === 0) {
      state.cantorDiag = [];
      state.cantorMean = 0;
      state.cantorSpread = 0;
      return { samples: [], mean: 0, spread: 0 };
    }
    const samples = [];
    for (let i = 0; i < state.dataMatrix.length; i += 1) {
      const row = state.dataMatrix[i];
      samples.push(row[i % row.length]);
    }
    const mean = samples.reduce((s, v) => s + v, 0) / samples.length;
    const spread = Math.sqrt(samples.reduce((s, v) => s + (v - mean) * (v - mean), 0) / samples.length);
    state.cantorDiag = samples;
    state.cantorMean = mean;
    state.cantorSpread = spread;
    return { samples, mean, spread };
  }

  function poleNameForAxis(axis) {
    let best = BASIN_POLES[0];
    let bestDot = -Infinity;
    BASIN_POLES.forEach(pole => {
      const dot = pole.axis.dot(axis);
      if (dot > bestDot) {
        best = pole;
        bestDot = dot;
      }
    });
    return best.name;
  }

  function memoryKickForShot(lam, qState) {
    const asym = qState.tTrack - qState.zTrack;
    const diagonalBias = 0.55 + 0.45 * clamp01(0.5 + 0.5 * state.cantorMean);
    const lambdaDrive = env.lamMode === "sweep" ? lam : env.lamStatic;
    const baseKick = env.kappa *
      (env.k2 - env.k1) *
      (0.35 + 0.65 * qState.saddle) *
      (1 + 0.4 * asym) *
      diagonalBias *
      (0.25 + 0.75 * lambdaDrive);
    const reverseGate = env.erasureOn && env.lamMode === "sweep" && state.erasureDirection < 0
      ? smooth01(clamp01(state.erasureReturnPhase))
      : 0;
    const backflowKick = env.kappa *
      env.erasureGain *
      reverseGate *
      (0.20 + 0.80 * state.erasureBackflow) *
      (0.20 + 0.80 * state.erasureTunnel) *
      (state.qKickSource - state.k1Effective);
    return clamp(baseKick + backflowKick, -1, 1);
  }

  function chooseTunnelBasin(qState) {
    const phase = wrapPi(state.bathPhase + state.psiPhase + TAU * ((state.shotN + state.lambdaCycleN) / BASIN_POLES.length));
    let idx = Math.floor(((phase + Math.PI) / TAU) * BASIN_POLES.length) % BASIN_POLES.length;
    if (idx < 0) idx += BASIN_POLES.length;
    let best = BASIN_POLES[idx].axis;
    let bestScore = -Infinity;
    BASIN_POLES.forEach(({ axis }, axisIndex) => {
      const opposition = 1 - clamp(axis.dot(qState.local), -1, 1);
      const memoryOpposition = 1 - clamp(axis.dot(state.qMemoryLocal), -1, 1);
      const phaseBias = 0.5 + 0.5 * Math.cos(phase - axisIndex * (TAU / BASIN_POLES.length));
      const branchBias = Math.abs(axis.z) > 0.5
        ? (0.25 + 0.75 * qState.zTrack)
        : (0.25 + 0.75 * qState.tTrack);
      const lockPenalty = state.pointerLocked && axis.dot(state.pointerLocalLocked) > 0.90 ? 0.32 : 0;
      const score =
        0.36 * opposition +
        0.26 * memoryOpposition +
        0.22 * phaseBias +
        0.16 * branchBias -
        lockPenalty;
      if (score > bestScore) {
        best = axis;
        bestScore = score;
      }
    });
    return best.clone().normalize();
  }

  function updatePsiRecursion(lam, qState) {
    const psiPrev = C(state.psi.re, state.psi.im);
    const psiQuartic = cPowInt(psiPrev, 4);
    const psiDrive = cScale(qState.complex, effectivePsiLambda(lam));
    const memKick = C(state.memoryKick, 0.35 * state.memoryKick * (env.lamMode === "sweep" ? 1 : -1));
    let psiNext = cAdd(psiQuartic, cAdd(psiDrive, memKick));
    const amp = cAbs(psiNext);
    if (amp > 1) {
      psiNext = cScale(psiNext, 1 / (1 + 0.35 * (amp - 1)));
    }
    state.psiPrev = psiPrev;
    state.psiQuartic = psiQuartic;
    state.psiDrive = psiDrive;
    state.psi = psiNext;
    state.psiAbs = cAbs(psiNext);
    state.psiPhase = cArg(psiNext);
    pushBuf(state.psiAbsHist, state.psiAbs);
    pushBuf(state.psiPhaseHist, 0.5 + 0.5 * Math.sin(state.psiPhase));
    return {
      psiPrev,
      psiQuartic,
      psiDrive,
      memKick,
      psiNext,
      psiAbs: state.psiAbs,
      psiPhase: state.psiPhase
    };
  }

  function previewPsiRecursion(lam, qState) {
    const psiPrev = C(state.psi.re, state.psi.im);
    const psiQuartic = cPowInt(psiPrev, 4);
    const psiDrive = cScale(qState.complex, effectivePsiLambda(lam));
    const memKick = C(state.memoryKick, 0.35 * state.memoryKick * (env.lamMode === "sweep" ? 1 : -1));
    let psiNext = cAdd(psiQuartic, cAdd(psiDrive, memKick));
    const amp = cAbs(psiNext);
    if (amp > 1) {
      psiNext = cScale(psiNext, 1 / (1 + 0.35 * (amp - 1)));
    }
    return {
      psiPrev,
      psiQuartic,
      psiDrive,
      memKick,
      psiNext,
      psiAbs: cAbs(psiNext),
      psiPhase: cArg(psiNext)
    };
  }

  function effectiveBenchDtPhysS(dtPhysS, preview = false) {
    let baseDt = Math.max(dtPhysS * 1e12, 1e-6);
    if (preview) {
      const liveFps = Math.max(30, state.liveViewFps || 60);
      const previewFloor = env.simRate * (1 / liveFps);
      baseDt = Math.max(baseDt, Math.max(1e-4, previewFloor));
    }
    return Math.max(baseDt, 1e-6);
  }

  function applyQuantumErasureBenchReplaySample() {
    const payload = sampleQuantumErasureReplayPayload();
    if (!payload) return null;
    state.erasureReplayBenchHits += 1;

    const benchA = cloneBenchASnapshot(payload.benchA);
    const lattice = cloneLatticeSnapshot(payload.lattice);
    const psiStep = clonePsiStepSnapshot(payload.psiStep);

    if (benchA.rho) state.rho3 = mCopy(benchA.rho);
    state.lastBenchA = benchA;
    state.previewBenchA = null;
    state.lastLattice = lattice;
    state.previewLattice = null;

    state.psiPrev = cloneComplex(psiStep.psiPrev);
    state.psiQuartic = cloneComplex(psiStep.psiQuartic);
    state.psiDrive = cloneComplex(psiStep.psiDrive);
    state.psi = cloneComplex(psiStep.psiNext);
    state.psiAbs = finiteOr(psiStep.psiAbs, state.psiAbs);
    state.psiPhase = finiteOr(psiStep.psiPhase, state.psiPhase);

    pushBuf(state.rx, benchA.r.x);
    pushBuf(state.ry, benchA.r.y);
    pushBuf(state.rz, benchA.r.z);
    pushBuf(state.a1, benchA.a1);
    pushBuf(state.a2, benchA.a2);
    pushBuf(state.a3, benchA.a3);
    pushBuf(state.a8, benchA.a8);
    pushBuf(state.r2a1, benchA.R2_1);
    pushBuf(state.r2a2, benchA.R2_2);
    pushBuf(state.r2a3, benchA.R2_3);
    pushBuf(state.P2, benchA.P2_now);
    pushBuf(state.S, benchA.Sproxy);
    pushBuf(state.colorOrder, benchA.colorOrder);
    pushBuf(state.beta, lattice.beta);
    pushBuf(state.plaq, lattice.plaq);
    pushBuf(state.W1, lattice.W1);
    pushBuf(state.W2, lattice.W2);
    pushBuf(state.psiAbsHist, state.psiAbs);
    pushBuf(state.psiPhaseHist, 0.5 + 0.5 * Math.sin(state.psiPhase));

    return { psiStep, benchA, lattice };
  }

  function stepPsiStandardModelBench(lam, qState, dtPhysS, isEvolving) {
    if (isEvolving && env.erasureOn && env.lamMode === "sweep" && state.erasureDirection < 0) {
      const replayed = applyQuantumErasureBenchReplaySample();
      if (replayed) return replayed;
    }
    const psiStep = previewPsiRecursion(lam, qState);
    let benchA = state.lastBenchA || state.previewBenchA;
    let lattice = state.lastLattice || state.previewLattice;
    if (isEvolving) {
      benchA = updateOptionA(lam, qState.scalar, effectiveBenchDtPhysS(dtPhysS), qState.local);
      state.lastBenchA = benchA;
      state.previewBenchA = null;
      lattice = updateLatticeObservables(lam);
      state.lastLattice = lattice;
      state.previewLattice = null;
      updatePsiRecursion(lam, qState);
    } else if (state.forceBenchPreview || !benchA || !lattice) {
      const previewDtPhysS = effectiveBenchDtPhysS(dtPhysS, true);
      benchA = previewOptionA(lam, qState.scalar, previewDtPhysS, qState.local);
      lattice = previewLatticeObservables(lam);
      state.previewBenchA = benchA;
      state.previewLattice = lattice;
      state.forceBenchPreview = false;
    }
    return { psiStep, benchA, lattice };
  }

  function updateDynamicKernel(lam) {
    const lamDepth = lambdaMemoryDepth(lam);
    const lambda73 = lambda73ResonanceProfile(lam);
    state.kernelK = clamp01(1 - lamDepth);
    const ep = smooth01(clamp01(lam / 0.33));
    const epFade = 1 - smooth01(clamp01((lam - 0.40) / 0.12));
    const epDensity = clamp01(
      ep * epFade * (1 - 0.55 * lambda73.diffusion73) +
      0.30 * lambda73.resonance73 * (0.35 + 0.65 * lambda73.quasi)
    );
    const handoffBase = smooth01(clamp01((lam - env.saddle) / Math.max(1e-6, 0.77 - env.saddle)));
    const handoff = clamp01(
      lerp(handoffBase, handoffBase * (0.72 + 0.28 * lambda73.quasi), lambda73.resonance73) +
      0.30 * lambda73.reemerge74
    );
    if (env.lamMode !== "sweep") {
      state.k1Effective = clamp01(env.k1 + state.memoryKick);
      state.k2Effective = env.k2;
      return {
        K: state.kernelK,
        k1: state.k1Effective,
        k2: state.k2Effective,
        ep,
        epDensity,
        handoff
      };
    }
    const k1Sweep = clamp01(1 - ep);
    const k2Sweep = clamp01(handoff);
    const k1Res = clamp01(
      k1Sweep * (1 - 0.18 * lambda73.reemerge74) +
      0.08 * lambda73.resonance73 * (1 - lambda73.quasi)
    );
    const k2Res = clamp01(
      k2Sweep +
      0.12 * lambda73.reemerge74 * (0.50 + 0.50 * lambda73.quasi)
    );
    state.k1Effective = clamp01(lerp(clamp01(env.k1 + state.memoryKick), k1Res, 0.78));
    state.k2Effective = clamp01(lerp(env.k2, k2Res, 0.88));
    return { K: state.kernelK, k1: state.k1Effective, k2: state.k2Effective, ep, epDensity, handoff };
  }

  function effectivePsiLambda(lam) {
    return clamp(lam + (env.colliderOn ? state.collider.lambdaBoost : 0), 0, 2.4);
  }

  function colliderCoupledKUpdate(A, B, qSaddleAB, energyBudget) {
    const gammaNorm = clamp01((env.colliderGamma - 1) / 39);
    const pedagogyBoost = env.colliderStyle === "pedagogy" ? 1.20 : 0.92;
    const energyNorm = energyBudget ? energyBudget.energyNorm : gammaNorm;
    const sharedMix = smooth01(clamp01(qSaddleAB)) * (0.20 + 0.60 * gammaNorm + 0.20 * energyNorm) * pedagogyBoost;
    const eventDrive = smooth01(clamp01((sharedMix - 0.02) / 0.30));
    const meanK1 = 0.5 * (A.k1 + B.k1);
    const meanK2 = 0.5 * (A.k2 + B.k2);
    const exchange = env.kappa * sharedMix * (meanK1 - meanK2);
    const asym = 0.18 * (A.qScalar - B.qScalar);
    const nextK1 = clamp01(meanK1 - exchange + asym);
    const nextK2 = clamp01(meanK2 + exchange - asym + 0.10 * sharedMix);
    const lambdaBoost = clamp(
      env.colliderShower * sharedMix * eventDrive * (0.18 + 0.52 * gammaNorm + 0.72 * energyNorm),
      0,
      1.8
    );
    const showerDensity = clamp01(sharedMix * eventDrive * (0.20 + 0.40 * gammaNorm + 0.65 * energyNorm));
    const rapidity = lerp(1.0, 5.6, gammaNorm) * (0.20 + 0.80 * smooth01(clamp01(qSaddleAB)));
    const jetMultiplicity = eventDrive < 0.02
      ? 0
      : Math.max(
          1,
          Math.round((2 + env.colliderShower * (env.colliderStyle === "pedagogy" ? 8 : 5) + gammaNorm * 6 + energyNorm * 12 + qSaddleAB * 8) * eventDrive)
        );
    return {
      A: { ...A, k1: nextK1, k2: nextK2 },
      B: { ...B, k1: nextK1, k2: nextK2 },
      sharedK1: nextK1,
      sharedK2: nextK2,
      sharedKick: exchange,
      lambdaBoost,
      showerDensity,
      rapidity,
      jetMultiplicity,
      energyNorm
    };
  }

  function buildColliderBackendSignature(lam, bridge) {
    return [
      lam.toFixed(3),
      state.collider.qSaddleAB.toFixed(3),
      state.collider.overlap.toFixed(3),
      state.collider.trackProgress.toFixed(3),
      state.collider.jetMultiplicity,
      state.collider.energyNorm.toFixed(3),
      env.colliderGamma.toFixed(2),
      bridge.attract.toFixed(3),
      state.collider.eventCenter.x.toFixed(3),
      state.collider.eventCenter.y.toFixed(3),
      state.collider.eventCenter.z.toFixed(3),
      state.collider.axis.x.toFixed(3),
      state.collider.axis.y.toFixed(3),
      state.collider.axis.z.toFixed(3)
    ].join("|");
  }

  function maybeRequestColliderBackend(lam, bridge) {
    if (!env.colliderOn || env.uiMode !== "collider" || !state.running) return;
    if (!state.collider.hasEvent || state.collider.trackProgress <= 0.015 || state.collider.jetMultiplicity <= 0) return;
    if (typeof fetch !== "function") return;

    const signature = buildColliderBackendSignature(lam, bridge);
    const nowMs = performance.now();
    if (state.colliderBackend.pending) return;
    if (signature === state.colliderBackend.lastSignature && nowMs - state.colliderBackend.lastRequestMs < 120) return;

    const ringNormal = new THREE.Vector3().crossVectors(state.collider.eventCenter, state.collider.axis);
    if (ringNormal.lengthSq() < EPS) ringNormal.set(0, 0, 1);
    ringNormal.normalize();
    const payload = {
      lambda: lam,
      gamma: env.colliderGamma,
      attract: bridge.attract,
      overlap: state.collider.overlap,
      qSaddleAB: state.collider.qSaddleAB,
      showerDensity: state.collider.showerDensity,
      energyNorm: state.collider.energyNorm,
      availableCollisionGeV: state.collider.availableCollisionGeV,
      trackProgress: state.collider.trackProgress,
      jetCount: Math.min(COLLIDER_JET_N, Math.max(2, state.collider.jetMultiplicity * (env.colliderStyle === "pedagogy" ? 3 : 2))),
      segments: COLLIDER_TRACK_SEGMENTS,
      eventCenter: state.collider.eventCenter.toArray(),
      axis: state.collider.axis.toArray(),
      fieldAxis: ringNormal.toArray()
    };

    state.colliderBackend.pending = true;
    state.colliderBackend.lastSignature = signature;
    state.colliderBackend.lastRequestMs = nowMs;

    fetch("/api/collider-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(data => {
        state.colliderBackend.pending = false;
        if (!data || !data.ok || !data.event) {
          state.colliderBackend.available = false;
          state.colliderBackend.error = data && data.error ? String(data.error) : "backend_error";
          return;
        }
        state.colliderBackend.available = true;
        state.colliderBackend.error = "";
        state.colliderBackend.engine = data.event.engine || "python-lorentz";
        state.colliderBackend.event = data.event;
        state.forceVisualRefresh = true;
      })
      .catch(err => {
        state.colliderBackend.pending = false;
        state.colliderBackend.available = false;
        state.colliderBackend.error = err && err.message ? String(err.message) : "fetch_failed";
      });
  }

  function updateColliderState(lam, qState, dtRealS) {
    if (!env.colliderOn) {
      state.collider.qSaddleAB = 0;
      state.collider.overlap = 0;
      state.collider.lambdaBoost = 0;
      state.collider.sharedKick = 0;
      state.collider.jetMultiplicity = 0;
      state.collider.showerDensity = 0;
      state.collider.rapidity = 0;
      state.collider.trackProgress = 0;
      state.collider.hasEvent = false;
      state.collider.beamEnergy = env.colliderGamma;
      state.collider.energyNorm = 0;
      state.collider.beamRestGeV = 0;
      state.collider.beamTotalGeV = 0;
      state.collider.beamKineticGeV = 0;
      state.collider.availableCollisionGeV = 0;
      state.collider.axis.set(1, 0, 0);
      state.collider.eventCenter.set(0, 0, 0);
      state.collider.orbitPhase = 0;
      state.collider.beamA.qLocal.set(-1, 0, 0);
      state.collider.beamB.qLocal.set(1, 0, 0);
      state.collider.beamA.qScalar = qState.scalar;
      state.collider.beamB.qScalar = qState.scalar;
      state.collider.beamA.k1 = state.k1Effective;
      state.collider.beamA.k2 = state.k2Effective;
      state.collider.beamB.k1 = state.k1Effective;
      state.collider.beamB.k2 = state.k2Effective;
      return state.collider;
    }

    if (!state.running && state.tPhysS > EPS) {
      return state.collider;
    }

    const lamDepth = lambdaMemoryDepth(lam);
    const lamSpan = Math.max(0.08, Math.abs(env.lamMax - env.lamFloor));
    const lamNorm = env.lamMode === "sweep"
      ? clamp01((lamDepth - env.lamFloor) / lamSpan)
      : clamp01(lamDepth);
    const gammaNorm = clamp01((env.colliderGamma - 1) / 39);
    const timeGate = env.lamMode === "sweep" ? state.k1Effective : state.k2Effective;
    const ringRadius = 1.02;
    const ringNormal = qState.local.clone().lerp(state.confinementDirLocal, 0.30 + 0.20 * gammaNorm);
    if (ringNormal.lengthSq() < EPS) ringNormal.set(0, 0, 1);
    ringNormal.normalize();
    const ringBasis = orbitalBasis(ringNormal);
    const interactionAngle = wrapPi(0.24 * state.psiPhase + 0.18 * state.bathPhase + 0.35 * qState.saddle);
    if (!state.running && state.tPhysS <= EPS) {
      const parkedCenter = ringBasis.u.clone().multiplyScalar(Math.cos(interactionAngle))
        .addScaledVector(ringBasis.v, Math.sin(interactionAngle))
        .normalize()
        .multiplyScalar(ringRadius);
      const parkedTangent = ringBasis.u.clone().multiplyScalar(-Math.sin(interactionAngle))
        .addScaledVector(ringBasis.v, Math.cos(interactionAngle))
        .normalize();
      const parkedA = parkedCenter.clone();
      const parkedB = parkedCenter.clone().negate();
      state.collider.qSaddleAB = 0;
      state.collider.overlap = 0;
      state.collider.lambdaBoost = 0;
      state.collider.sharedKick = 0;
      state.collider.jetMultiplicity = 0;
      state.collider.showerDensity = 0;
      state.collider.rapidity = 0;
      state.collider.trackProgress = 0;
      state.collider.hasEvent = false;
      state.collider.beamEnergy = env.colliderGamma;
      state.collider.energyNorm = 0;
      state.collider.beamRestGeV = 0;
      state.collider.beamTotalGeV = 0;
      state.collider.beamKineticGeV = 0;
      state.collider.availableCollisionGeV = 0;
      state.collider.axis.copy(parkedTangent);
      state.collider.eventCenter.copy(parkedCenter);
      state.collider.beamA.qLocal.copy(parkedA.normalize());
      state.collider.beamB.qLocal.copy(parkedB.normalize());
      state.collider.beamA.qScalar = qState.scalar;
      state.collider.beamB.qScalar = qState.scalar;
      state.collider.beamA.k1 = state.k1Effective;
      state.collider.beamA.k2 = state.k2Effective;
      state.collider.beamB.k1 = state.k1Effective;
      state.collider.beamB.k2 = state.k2Effective;
      return state.collider;
    }
    const beamSpeed = lerp(0.60, 2.75, gammaNorm) * (0.55 + 0.45 * lamNorm);
    if (state.running && dtRealS > 0) {
      state.collider.orbitPhase = (state.collider.orbitPhase + dtRealS * beamSpeed) % TAU;
    }
    const maxPhaseSeparation = lerp(Math.PI * 0.28, Math.PI, clamp01(env.colliderSeparation));
    const phaseSeparation = maxPhaseSeparation * Math.abs(Math.cos(state.collider.orbitPhase));
    const collisionSigma = lerp(0.52, 0.12, gammaNorm);
    const collisionWindow = Math.exp(-(phaseSeparation * phaseSeparation) / Math.max(EPS, collisionSigma * collisionSigma));
    const beamAngleA = interactionAngle - 0.5 * phaseSeparation;
    const beamAngleB = interactionAngle + 0.5 * phaseSeparation;
    const beamPosA = ringBasis.u.clone().multiplyScalar(Math.cos(beamAngleA))
      .addScaledVector(ringBasis.v, Math.sin(beamAngleA))
      .normalize()
      .multiplyScalar(ringRadius);
    const beamPosB = ringBasis.u.clone().multiplyScalar(Math.cos(beamAngleB))
      .addScaledVector(ringBasis.v, Math.sin(beamAngleB))
      .normalize()
      .multiplyScalar(ringRadius);
    const eventCenter = ringBasis.u.clone().multiplyScalar(Math.cos(interactionAngle))
      .addScaledVector(ringBasis.v, Math.sin(interactionAngle))
      .normalize()
      .multiplyScalar(ringRadius);
    const tangent = ringBasis.u.clone().multiplyScalar(-Math.sin(interactionAngle))
      .addScaledVector(ringBasis.v, Math.cos(interactionAngle))
      .normalize();
    const driveGate = env.lamMode === "sweep"
      ? smooth01(clamp01(lamNorm / 0.22))
      : smooth01(clamp01(lamNorm));
    const overlapDrive = smooth01(clamp01(
      collisionWindow * (0.25 + 0.75 * env.colliderOverlap) * driveGate +
      0.14 * lamNorm +
      0.10 * timeGate * driveGate
    ));
    const overlap = clamp01((0.58 * collisionWindow + 0.22 * qState.saddle + 0.20 * overlapDrive) * driveGate);
    const A = {
      qLocal: beamPosA.clone().normalize(),
      qScalar: clamp01(qState.scalar * (0.90 + 0.08 * Math.sin(state.visualTimeS * 0.9)) + 0.15 * collisionWindow * driveGate),
      k1: state.k1Effective,
      k2: state.k2Effective
    };
    const B = {
      qLocal: beamPosB.clone().normalize(),
      qScalar: clamp01(qState.scalar * (0.90 + 0.08 * Math.cos(state.visualTimeS * 1.1)) + 0.15 * collisionWindow * driveGate),
      k1: clamp01(state.k1Effective * (0.96 + 0.04 * env.colliderOverlap)),
      k2: clamp01(state.k2Effective * (0.96 + 0.04 * gammaNorm))
    };
    const qSaddleAB = clamp01(
      0.46 * qState.saddle +
      0.30 * collisionWindow * driveGate +
      0.12 * qState.zTrack +
      0.12 * qState.tTrack
    ) * driveGate;
    const eventTrigger = clamp01(
      0.54 * overlap +
      0.24 * qSaddleAB +
      0.22 * driveGate * lamNorm
    );
    const energyBudget = computeMassEnergyBudget(state.elementDerived, env.colliderGamma, eventTrigger);
    const coupled = colliderCoupledKUpdate(A, B, qSaddleAB, energyBudget);
    const mix = clamp01((0.16 + 0.34 * overlap + 0.22 * energyBudget.energyNorm) * (0.25 + 0.75 * gammaNorm));
    const targetTrackProgress = smooth01(clamp01((eventTrigger - 0.04) / 0.50));

    state.k1Effective = clamp01(lerp(state.k1Effective, coupled.sharedK1, mix));
    state.k2Effective = clamp01(lerp(state.k2Effective, coupled.sharedK2, mix));
    state.memoryKick = clamp(state.memoryKick + 0.18 * coupled.sharedKick * (0.5 + 0.5 * dtRealS * 60), -1, 1);

    if (state.running && dtRealS > 0) {
      const growRate = 0.45 + 1.75 * env.colliderShower + 0.85 * gammaNorm;
      const decayRate = 0.08 + 0.12 * (1 - driveGate);
      if (targetTrackProgress > state.collider.trackProgress) {
        state.collider.trackProgress = clamp01(state.collider.trackProgress + dtRealS * growRate * targetTrackProgress);
      } else {
        state.collider.trackProgress = Math.max(
          targetTrackProgress,
          state.collider.trackProgress - dtRealS * decayRate
        );
      }
    }

    state.collider.qSaddleAB = qSaddleAB;
    state.collider.overlap = overlap;
    state.collider.lambdaBoost = coupled.lambdaBoost;
    state.collider.sharedKick = coupled.sharedKick;
    state.collider.jetMultiplicity = coupled.jetMultiplicity;
    state.collider.showerDensity = coupled.showerDensity;
    state.collider.rapidity = coupled.rapidity;
    state.collider.trackProgress = Math.max(state.collider.trackProgress, targetTrackProgress * 0.25);
    state.collider.hasEvent = state.collider.trackProgress > 0.015 && coupled.jetMultiplicity > 0;
    state.collider.beamEnergy = env.colliderGamma;
    state.collider.energyNorm = energyBudget.energyNorm;
    state.collider.beamRestGeV = energyBudget.beamRestGeV;
    state.collider.beamTotalGeV = energyBudget.beamTotalGeV;
    state.collider.beamKineticGeV = energyBudget.beamKineticGeV;
    state.collider.availableCollisionGeV = energyBudget.availableCollisionGeV;
    state.collider.axis.copy(tangent);
    state.collider.eventCenter.copy(eventCenter);
    state.collider.beamA = coupled.A;
    state.collider.beamB = coupled.B;
    return state.collider;
  }

  function applyKickNToN1(lam, qState) {
    const k2n = clamp01(0.5 * state.k2Effective + 0.5 * qState.tTrack);
    const tunnelTarget = chooseTunnelBasin(qState);
    state.qMemoryScalar = qState.scalar;
    state.qMemoryLocal.copy(qState.local);
    state.qKickSource = k2n;
    state.memoryKick = memoryKickForShot(lam, qState);
    state.k1Effective = clamp01(state.k1Effective + state.memoryKick);
    state.k2Effective = clamp01(0.65 * state.k2Effective + 0.35 * k2n);
    state.basinTargetLocal.copy(tunnelTarget);
    state.basinTransfer = clamp01(0.72 + 0.28 * qState.saddle);
    state.qMemoryLocal.lerp(state.basinTargetLocal, 0.40 + 0.24 * qState.saddle).normalize();
    updatePsiRecursion(lam, qState);
    state.shotN += 1;
  }

  function maybeAutoKick(lam, qState) {
    if (env.lamMode !== "sweep") return;
    if (lam < 0.90) state.autoKickArmed = true;
    if (state.autoKickArmed && lam >= 0.94) {
      applyKickNToN1(lam, qState);
      state.autoKickArmed = false;
    }
  }

  function updateQuantumMemory(qState, kernel, isEvolving) {
    if (!isEvolving) return;
    if (env.erasureOn && env.lamMode === "sweep" && state.erasureDirection < 0) return;
    const memoryTargetLocal = qState.local.clone().lerp(
      state.basinTargetLocal,
      clamp(0.18 + 0.42 * kernel.handoff + 0.18 * qState.saddle, 0, 0.82)
    );
    if (memoryTargetLocal.lengthSq() < EPS) memoryTargetLocal.copy(qState.local);
    else memoryTargetLocal.normalize();
    const memoryTargetScalar = clamp01(
      0.52 * qState.scalar +
      0.28 * state.qKickSource +
      0.20 * qState.tTrack
    );
    const angularLift = clamp01(0.5 + 0.5 * (1 - clamp(state.qMemoryLocal.dot(memoryTargetLocal), -1, 1)));
    const memoryBlend = clamp(
      0.08 +
      0.22 * clamp01(kernel.K) +
      0.18 * clamp01(kernel.handoff) +
      0.14 * clamp01(qState.saddle) +
      0.12 * angularLift,
      0.06,
      0.58
    );
    state.qMemoryScalar = lerp(state.qMemoryScalar, memoryTargetScalar, memoryBlend);
    state.qMemoryLocal.lerp(memoryTargetLocal, memoryBlend);
    if (state.qMemoryLocal.lengthSq() < EPS) state.qMemoryLocal.copy(memoryTargetLocal);
    else state.qMemoryLocal.normalize();
  }

  function updatePointerLock(dtRealS, lam, Q, benchA, qState) {
    const entropy = benchA ? benchA.Sproxy : clamp01(1 - clamp(mPurity(state.rho3), 0, 1));
    const leakage = benchA ? benchA.P2_now : clamp01(state.rho3[2][2].re);
    const gammaNorm = clamp01((env.gLam * lam * Q) / (1 + env.gLam * lam * Q));
    const lambdaGate = env.lamMode === "sweep"
      ? smooth01(clamp01((lam - 0.88) / 0.12))
      : smooth01(clamp01((lam - 0.90) / 0.10));
    const shotGate = env.lamMode === "sweep" ? 1 : clamp01((state.shotN - 1) / 5);
    const instDecoh = env.lamMode === "sweep"
      ? clamp01(lambdaGate * (0.48 * gammaNorm + 0.22 * entropy + 0.18 * leakage))
      : clamp01(shotGate * lambdaGate * (0.38 * gammaNorm + 0.26 * entropy + 0.26 * leakage));
    state.decoherence = lerp(state.decoherence, instDecoh, 0.035);

    if (env.lamMode === "static" && state.shotN === 0) {
      state.pointerLocked = false;
      state.lockProgress = 0;
      return state.decoherence;
    }

    const sustainDrive = env.lamMode === "sweep"
      ? clamp01((state.decoherence - 0.965) / 0.035)
      : clamp01((state.decoherence - 0.97) / 0.03);
    state.lockProgress = clamp(state.lockProgress + (sustainDrive > 0 ? dtRealS : -dtRealS * 1.5), 0, 1.5);

    if (!state.pointerLocked && state.lockProgress >= 0.85) {
      const lockTarget = qState.local.clone().lerp(
        state.qMemoryLocal,
        0.12 + 0.18 * qState.saddle
      );
      if (lockTarget.lengthSq() > EPS) lockTarget.normalize();
      state.pointerLocalLocked.copy(lockTarget);
      state.pointerLocked = true;
    } else if (state.pointerLocked && (state.decoherence <= 0.55 || lam <= 0.58 || state.cycleShot <= 0.06)) {
      state.pointerLocked = false;
      state.lockProgress = 0;
    }
    return state.decoherence;
  }

  // ── Python E8 backend (local Seed of Life backend) ────────────────────────
  // Fires async on every physics tick; JS never waits on this — it uses the
  // previous result, falling back to the JS-computed cascade if Python is down.
  const DEFAULT_BACKEND_ORIGIN = "http://127.0.0.1:8812";

  function backendOrigins(preferredOrigin) {
    const origins = [];
    const pushOrigin = value => {
      if (typeof value !== "string") return;
      const trimmed = value.trim();
      if (!/^https?:\/\//i.test(trimmed)) return;
      if (!origins.includes(trimmed)) origins.push(trimmed);
    };
    pushOrigin(preferredOrigin);
    pushOrigin(window.__seedBackendOrigin);
    pushOrigin(window.location.origin);
    pushOrigin(DEFAULT_BACKEND_ORIGIN);
    return origins;
  }

  function fetchBackendJson(path, payload, preferredOrigin) {
    const origins = backendOrigins(preferredOrigin);
    const body = JSON.stringify(payload);

    const attempt = index => {
      if (index >= origins.length) {
        return Promise.reject(new Error("backend unavailable"));
      }
      const origin = origins[index];
      return fetch(origin + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body
      })
        .then(response => response.json().then(data => ({ response, data })))
        .then(({ response, data }) => {
          if (!response.ok || !data || data.ok === false) {
            throw new Error((data && data.error) || response.statusText || "backend error");
          }
          window.__seedBackendOrigin = origin;
          return { data, origin };
        })
        .catch(() => attempt(index + 1));
    };

    return attempt(0);
  }

  function firePythonE8Tick(bridge, qState, lam, kernel) {
    if (state.pythonE8.pending) return; // one in-flight at a time
    const isOQE = state.element && state.element.isOQE;
    const massNorm = isOQE ? 0 : (state.element ? state.element.mass / 238.053 : 0.0042);
    const qtAlphaEl = document.getElementById("qt-alpha");
    const qtOmegaEl = document.getElementById("qt-omegac");
    const qtTempEl = document.getElementById("qt-tempk");
    const qtPhiEl = document.getElementById("qt-s");
    const qtPowerEl = document.getElementById("qt-power");
    const qtLqgEl = document.getElementById("qt-lqg");
    const qtE8El = document.getElementById("qt-e8");
    const wantsE8 = qtE8El ? !!qtE8El.checked : true;
    const payload = {
      lam:              lam,
      alpha:            Math.max(0.001, finiteOr(parseFloat(qtAlphaEl?.value), 0.382)),
      omega_c:          Math.max(0.001, finiteOr(parseFloat(qtOmegaEl?.value), env.bathGHz || 833)),
      omega_bath:       Math.max(0.001, finiteOr(parseFloat(qtOmegaEl?.value), env.bathGHz || 833)),
      temp_k:           Math.max(0.001, finiteOr(parseFloat(qtTempEl?.value), 300)),
      phi:              clamp(finiteOr(parseFloat(qtPhiEl?.value), 0), 0, 2),
      psi_power:        Math.max(1, Math.round(finiteOr(parseFloat(qtPowerEl?.value), 4))),
      lqg_on:           qtLqgEl ? !!qtLqgEl.checked : true,
      e8_on:            qtE8El ? !!qtE8El.checked : true,
      // S8-S12 removed from live tick — handled by /api/experiment-run
      lambda_on:        env.qtomoLambdaOn !== false,
      memory_on:        env.qtomoMemoryOn !== false,
      k_running:        env.qtomoKRunning !== false,
      confine:          bridge.confine,
      attract:          bridge.attract,
      decohere:         bridge.decohere,
      higgs_vev:        state.higgsVev    || 0,
      higgs_perturb:    state.higgsPerturb || 0,
      q_saddle:         qState ? (qState.saddle || 0) : 0,
      collider_gate:    env.colliderOn
                          ? clamp01((state.collider.qSaddleAB || 0) + 0.5 * clamp01((state.collider.lambdaBoost || 0) / 1.8))
                          : 0,
      is_oqe:           !!isOQE,
      bath_tau:         env.bathGHz > 0 ? 1000.0 / env.bathGHz : 1.2,
      k1:               state.k1Effective || 0.33,
      k2:               state.k2Effective || 0.77,
      kernel_k:         state.kernelK || 1.0,
      resonance73:      bridge.resonance73 || 0,
      e8_breath:        state.e8Breath   || 0,
      cantor_decoh:     bridge.decohere  || 0,
      cantor_quasi:     bridge.quasi73   || 0,
      cantor_mass_norm: massNorm,
      q_complex_re:     qState && qState.complex ? (qState.complex.re || 1) : 1,
      q_complex_im:     qState && qState.complex ? (qState.complex.im || 0) : 0,
      q_saddle_val:     qState ? (qState.saddle || 0) : 0,
      lam_now:          state.lambdaNow || 0,
      noether:          env.noether || 1.219,
      geo_idx:          sacredState.geoIdx || 0,
      sacred_active:    !!env.sacredGeoActive,
      fine_structure_params: {
        lam_mode:            env.lamMode || "static",
        lam_floor:           env.lamFloor || 0,
        fine_structure_on:   !!env.fineStructureOn,
        fine_structure_gain: env.fineStructureGain || 1.0,
        fine_structure_100x: 0.7297
      },
      // S13 removed from live tick — handled by /api/experiment-run
    };
    const requestSeq = state.pythonE8.requestSeq || 0;
    state.pythonE8.pending = true;
    fetchBackendJson("/api/e8-tick", payload, state.pythonE8.backendOrigin || null)
      .then(({ data, origin }) => {
        state.pythonE8.pending = false;
        if (requestSeq !== (state.pythonE8.requestSeq || 0)) return;
        state.pythonE8.backendOrigin = origin;
        const activeCount = Math.max(0, finiteOr(data.active_count, 0));
        const runtimeSteps = Math.max(0, finiteOr(data.runtime?.steps, 0));
        const juliaAct = Math.max(0, finiteOr(data.julia?.act, 0));
        const cascadeHot = Array.isArray(data.cascade_act) && data.cascade_act.some(v => finiteOr(v, 0) > 1e-6);
        const tunnelHot = Array.isArray(data.tunnel_act) && data.tunnel_act.some(v => finiteOr(v, 0) > 1e-6);
        const rootScaled = Array.isArray(data.root_radius) && data.root_radius.some(v => Math.abs(finiteOr(v, 1) - 1) > 1e-6);
        const backendRenderable = activeCount > 0 || cascadeHot || tunnelHot || rootScaled || (!!data.lqg && juliaAct > 1e-6);
        if (wantsE8 && !backendRenderable) {
          state.pythonE8.available = false;
          state.pythonE8.cascadeAct = null;
          state.pythonE8.rootRadius = null;
          state.pythonE8.tunnelAct = null;
          state.pythonE8.kernel = null;
          state.pythonE8.juliaOverride = null;
          state.pythonE8.qtomo = data.qtomo || null;
          state.pythonE8.lqg = data.lqg || null;
          state.pythonE8.thermal = data.thermal || null;
          state.pythonE8.runtime = data.runtime || null;
          state.pythonE8.breathRaw = null;
          state.pythonE8.sectors = data.sectors || null;
          state.pythonE8.field = data.field || null;
          state.forceVisualRefresh = true;
          return;
        }
        state.pythonE8.available = true;
        state.pythonE8.cascadeAct = data.cascade_act;
        state.pythonE8.rootRadius = data.root_radius || null;
        state.pythonE8.tunnelAct = data.tunnel_act || null;
        state.pythonE8.kernel = data.kernel || null;
        state.pythonE8.juliaOverride = data.julia;
        state.pythonE8.qtomo = data.qtomo || null;
        state.pythonE8.lqg = data.lqg || null;
        state.pythonE8.thermal = data.thermal || null;
        state.pythonE8.runtime = data.runtime || null;
        state.pythonE8.breathRaw = data.e8_breath_raw;
        state.pythonE8.sectors = data.sectors || null;
        state.pythonE8.field = data.field || null;
        state.forceVisualRefresh = true;
      })
      .catch(err => {
        state.pythonE8.pending = false;
        if (requestSeq !== (state.pythonE8.requestSeq || 0)) return;
        state.pythonE8.available = false;
        state.pythonE8.backendOrigin = null;
        state.pythonE8.rootRadius = null;
        state.pythonE8.tunnelAct = null;
        state.pythonE8.kernel = null;
        state.pythonE8.qtomo = null;
        state.pythonE8.lqg = null;
        state.pythonE8.thermal = null;
        state.pythonE8.runtime = null;
        state.pythonE8.sectors = null;
        state.pythonE8.field = null;
        state.pythonE8.lastError = (err && err.message) || "backend unreachable";
      });
  }

  // ── Experiment CSV builder ───────────────────────────────────────────────
  function buildExperimentCSV(exp) {
    const session = exp?.session || [];
    if (!session.length && !exp?.lastRun) return null;
    const rows = [];
    const q = v => (v === null || v === undefined) ? "" : String(v).includes(",") ? '"' + v + '"' : String(v);

    const sessionStart = exp.sessionStart ? new Date(exp.sessionStart).toISOString() : "unknown";
    const sessionEnd   = exp.lastRun      ? new Date(exp.lastRun).toISOString()      : "unknown";

    rows.push("# Seed of Life v3.2 — Experiment Session");
    rows.push("# session_start," + sessionStart);
    rows.push("# session_end,"   + sessionEnd);
    rows.push("# run_count,"     + session.length);
    rows.push("");

    // ── Per-run summary table ──────────────────────────────────────────────
    rows.push("## RUN SUMMARY");
    rows.push("run,timestamp,s9_plaq,s9_accept,s10_sigma,s10_polyakov,s11_condensate,s11_chi,s12_phi2,s13_hmc_accept,s13_exp_mdH,s13_pbp");
    session.forEach((entry, idx) => {
      const r   = entry.results || {};
      const s9  = r.s9  || {};
      const s10 = r.s10 || {};
      const s11 = r.s11 || {};
      const s12 = r.s12 || {};
      const s13 = r.s13 || {};
      rows.push([
        idx + 1,
        q(new Date(entry.timestamp).toISOString()),
        q(s9.plaq_avg),
        q(s9.acceptance),
        q(s10.sigma),
        q(s10.polyakov),
        q(s11.condensate),
        q(s11.chi),
        q(s12.phi2),
        q(s13.hmc_accept_rate),
        q(s13.exp_mdH),
        q(s13.pbp)
      ].join(","));
    });

    // ── S13 ΔH history (last run) ──────────────────────────────────────────
    const lastS13 = (session.length ? session[session.length - 1].results?.s13 : exp.results?.s13);
    if (lastS13?.dh_history?.length) {
      rows.push("");
      rows.push("## S13 delta_H HISTORY (last run)");
      rows.push("trajectory,delta_H");
      lastS13.dh_history.forEach((v, i) => rows.push([i + 1, q(v)].join(",")));
    }

    // ── S13 ⟨ψ̄ψ⟩ history (last run) ──────────────────────────────────────
    if (lastS13?.pbp_history?.length) {
      rows.push("");
      rows.push("## S13 pbp (chiral condensate) HISTORY (last run)");
      rows.push("measurement,pbp");
      lastS13.pbp_history.forEach((v, i) => rows.push([i + 1, q(v)].join(",")));
    }

    return rows.join("\r\n");
  }

  // ── Experiment runner ────────────────────────────────────────────────────
  function fireExperimentRun(stages) {
    if (state.experiment.pending) return;
    const tau    = parseFloat(document.getElementById("s13Tau")?.value   || "0.1");
    const n_leap = parseInt(document.getElementById("s13NLeap")?.value   || "8", 10);
    const payload = { stages, s13_tau: tau, s13_n_leap: n_leap };
    state.experiment.pending = true;
    state.experiment.status  = state.experiment.recording ? "recording" : "running";
    updateExperimentPanel();
    fetchBackendJson("/api/experiment-run", payload, state.pythonE8.backendOrigin || null)
      .then(({ data }) => {
        state.experiment.pending = false;
        const results = data.results || {};
        state.experiment.results = results;
        state.experiment.lastRun = Date.now();
        // accumulate into session if recording
        if (state.experiment.recording) {
          state.experiment.session.push({ timestamp: state.experiment.lastRun, results });
          state.experiment.status = "recording";
          updateExperimentPanel();
          // fire next run immediately
          fireExperimentRun(stages);
        } else {
          state.experiment.status = data.ok ? "done" : "error";
          updateExperimentPanel();
        }
      })
      .catch(err => {
        state.experiment.pending = false;
        if (state.experiment.recording) {
          // keep recording alive through errors
          state.experiment.status = "recording";
          updateExperimentPanel();
          fireExperimentRun(stages);
        } else {
          state.experiment.status = "error";
          state.experiment.error  = (err && err.message) || "request failed";
          updateExperimentPanel();
        }
      });
  }

  function startRecording() {
    if (state.experiment.recording) return;
    state.experiment.recording    = true;
    state.experiment.session      = [];
    state.experiment.sessionStart = Date.now();
    state.experiment.status       = "recording";
    updateExperimentPanel();
    fireExperimentRun(["s9", "s10", "s11", "s12", "s13"]);
  }

  function stopRecording() {
    state.experiment.recording = false;
    if (!state.experiment.pending) {
      state.experiment.status = state.experiment.session.length ? "done" : "idle";
    }
    updateExperimentPanel();
  }
  // ───────────────────────────────────────────────────────────────────────────

  // ── Phase 13 HMC Validation panel ────────────────────────────────────────
  function s13Badge(el, text, color) {
    if (!el) return;
    el.textContent = text;
    el.style.background = color;
  }

  function drawS13MiniPlot(canvasEl, series, refLine, lineColor, refColor, labelFn) {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext("2d");
    const W = canvasEl.offsetWidth || canvasEl.width;
    const H = canvasEl.height;
    canvasEl.width = W;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(6,9,14,0.82)";
    ctx.fillRect(0, 0, W, H);
    if (!series || series.length < 2) {
      ctx.fillStyle = "rgba(220,231,247,0.25)";
      ctx.font = "10px monospace";
      ctx.textAlign = "center";
      ctx.fillText("waiting for data…", W / 2, H / 2 + 4);
      return;
    }
    const n = series.length;
    const minV = Math.min(...series);
    const maxV = Math.max(...series);
    const range = maxV - minV || 1e-6;
    const pad = 4;
    function toY(v) { return pad + (H - 2 * pad) * (1 - (v - minV) / range); }
    // reference line
    if (refLine !== null && refLine !== undefined) {
      const ry = toY(refLine);
      ctx.strokeStyle = refColor || "rgba(255,255,255,0.22)";
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(W, ry); ctx.stroke();
      ctx.setLineDash([]);
    }
    // series line
    ctx.strokeStyle = lineColor || "#6ec6ff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * W;
      const y = toY(series[i]);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    // latest value label
    if (labelFn) {
      const last = series[series.length - 1];
      ctx.fillStyle = "rgba(220,231,247,0.70)";
      ctx.font = "9px monospace";
      ctx.textAlign = "right";
      ctx.fillText(labelFn(last), W - 4, H - 4);
    }
  }

  function updateExperimentPanel() {
    const exp = state.experiment;
    const r   = exp.results || {};

    // Play / Stop buttons
    const playBtn = document.getElementById("expPlay");
    const stopBtn = document.getElementById("expStop");
    if (playBtn) playBtn.disabled = exp.recording || exp.pending;
    if (stopBtn) stopBtn.disabled = !exp.recording;

    const statusEl = document.getElementById("expStatus");
    if (statusEl) {
      const runCount = exp.session.length;
      const ago = exp.lastRun ? Math.round((Date.now() - exp.lastRun) / 1000) + "s ago" : "never";
      statusEl.textContent = exp.status === "recording" ? "● recording  runs: " + runCount
        : exp.status === "running" ? "running…"
        : exp.status === "done"    ? "done  (" + ago + ")  runs: " + runCount
        : exp.status === "error"   ? "⚠ " + (exp.error || "error")
        : "idle";
    }

    // S9
    const s9 = r.s9;
    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    if (s9?.ready) {
      setEl("s9Plaq",   typeof s9.plaq_avg === "number"  ? s9.plaq_avg.toFixed(5)  : "—");
      setEl("s9Wilson", typeof s9.S_wilson  === "number"  ? s9.S_wilson.toFixed(3)  : "—");
      setEl("s9Acc",    typeof s9.acceptance === "number" ? (s9.acceptance * 100).toFixed(1) + "%" : "—");
    }

    // S10
    const s10 = r.s10;
    if (s10?.ready) {
      setEl("s10Sigma", typeof s10.sigma === "number" ? s10.sigma.toFixed(5) : "—");
      setEl("s10Poly",  typeof s10.polyakov === "number" ? s10.polyakov.toFixed(5) : "—");
    }

    // S11
    const s11 = r.s11;
    if (s11?.ready) {
      setEl("s11Cond", typeof s11.condensate === "number" ? s11.condensate.toFixed(5) : "—");
      setEl("s11Chi",  typeof s11.chi        === "number" ? s11.chi.toFixed(5)        : "—");
    }

    // S12
    const s12 = r.s12;
    if (s12?.ready) {
      setEl("s12Higgs", typeof s12.phi2 === "number" ? s12.phi2.toFixed(5) : "—");
    }

    updateS13Panel();
  }

  function updateS13Panel() {
    const GREEN  = "rgba(55,200,110,0.82)";
    const YELLOW = "rgba(230,175,40,0.82)";
    const RED    = "rgba(220,65,65,0.82)";
    const GREY   = "rgba(80,90,105,0.80)";

    const s13 = state.experiment?.results?.s13;
    const hist = state.s13History;
    const panel = document.getElementById("masterPanel");
    if (!panel) return;

    // Backend error display
    const errLine = document.getElementById("s13ErrLine");
    if (errLine) {
      const lastErr = state.pythonE8?.lastError || (s13?.error) || null;
      if (lastErr) {
        errLine.textContent = "⚠ " + lastErr;
        errLine.style.display = "";
      } else {
        errLine.style.display = "none";
      }
    }

    // Feed history buffers from latest s13 data
    if (s13?.ready) {
      if (typeof s13.delta_H === "number")  { hist.dh.push(s13.delta_H);   if (hist.dh.length   > 80) hist.dh.shift(); }
      if (typeof s13.pbp     === "number")  { hist.pbp.push(s13.pbp);      if (hist.pbp.length  > 80) hist.pbp.shift(); }
      if (typeof s13.cg_residual === "number") { hist.cgRes.push(s13.cg_residual); if (hist.cgRes.length > 80) hist.cgRes.shift(); }
      hist.count = s13.hmc_count || 0;
    }

    // ① ⟨exp(−ΔH)⟩
    const expDHEl = document.getElementById("s13ExpDH");
    const expDHVal = s13?.exp_mdH;
    if (!s13?.ready) {
      s13Badge(expDHEl, "offline", GREY);
    } else if (typeof expDHVal === "number") {
      const pass = Math.abs(expDHVal - 1.0) < 0.10;
      const ok   = Math.abs(expDHVal - 1.0) < 0.25;
      s13Badge(expDHEl, expDHVal.toFixed(4), pass ? GREEN : (ok ? YELLOW : RED));
    }

    // ① mini plot — dh history (abs value)
    const dhSeries = hist.dh.map(v => Math.abs(v));
    drawS13MiniPlot(
      document.getElementById("s13DeltaHPlot"),
      dhSeries, null, "#6ec6ff", null,
      v => "|ΔH| " + v.toFixed(3)
    );

    // ② Acceptance rate
    const accEl = document.getElementById("s13AccRate");
    const accRate = s13?.hmc_accept_rate;
    if (!s13?.ready) {
      s13Badge(accEl, "offline", GREY);
    } else if (typeof accRate === "number") {
      const pct = (accRate * 100).toFixed(1) + "%  (" + (hist.count) + " traj)";
      const color = accRate >= 0.85 ? GREEN : (accRate >= 0.60 ? YELLOW : RED);
      s13Badge(accEl, pct, color);
    }

    // ③ CG residual stability
    const cgEl = document.getElementById("s13CgRes");
    const cgRes = s13?.cg_residual;
    if (!s13?.ready) {
      s13Badge(cgEl, "offline", GREY);
    } else if (typeof cgRes === "number") {
      const stable = s13?.cg_stable !== false && cgRes < 1e-4;
      const label = cgRes.toExponential(2) + (stable ? "  stable" : "  drifting");
      s13Badge(cgEl, label, stable ? GREEN : (cgRes < 1e-2 ? YELLOW : RED));
    }

    // ④ Step size / ΔH readout
    const dhBadgeEl = document.getElementById("s13DeltaHBadge");
    const tauEl = document.getElementById("s13Tau");
    const dh = s13?.delta_H;
    if (!s13?.ready) {
      s13Badge(dhBadgeEl, "offline", GREY);
    } else if (typeof dh === "number") {
      const small = Math.abs(dh) < 0.10;
      const ok    = Math.abs(dh) < 0.50;
      const tau   = parseFloat(tauEl?.value || hist.baseTau);
      // Check: halving tau should halve ΔH roughly — just show current value coded
      s13Badge(dhBadgeEl, "ΔH " + dh.toFixed(4), small ? GREEN : (ok ? YELLOW : RED));
    }

    // ⑤ Chiral condensate stability — gradient bar
    const chiralEl   = document.getElementById("s13ChiralStab");
    const chiralBarEl = document.getElementById("s13ChiralBar");
    if (!s13?.ready || hist.pbp.length < 4) {
      s13Badge(chiralEl, "waiting…", GREY);
    } else {
      const recent = hist.pbp.slice(-20);
      const mean  = recent.reduce((a, b) => a + b, 0) / recent.length;
      const std   = Math.sqrt(recent.map(v => (v - mean) ** 2).reduce((a, b) => a + b, 0) / recent.length);
      const cv    = mean !== 0 ? Math.abs(std / mean) : 1;
      const stable = cv < 0.05;
      const losing = cv < 0.20;
      const label  = (mean >= 0 ? "+" : "") + mean.toFixed(5) + "  σ=" + std.toFixed(5);
      s13Badge(chiralEl, label, stable ? GREEN : (losing ? YELLOW : RED));
      // gradient bar
      if (chiralBarEl) {
        const frac = Math.min(1, cv / 0.25);  // 0=stable(green), 1=unstable(red)
        const r = Math.round(55  + 165 * frac);
        const g = Math.round(200 - 135 * frac);
        const b = Math.round(110 -  45 * frac);
        const barFill = Math.min(1, Math.max(0.04, 1 - cv / 0.25));
        chiralBarEl.style.background =
          `linear-gradient(to right, rgba(${r},${g},${b},0.85) ${(barFill*100).toFixed(0)}%, rgba(30,38,52,0.60) ${(barFill*100).toFixed(0)}%)`;
      }
    }
    // ⑤ mini plot — chiral condensate
    drawS13MiniPlot(
      document.getElementById("s13ChiralPlot"),
      hist.pbp, 0, "#a8e6b4", "rgba(255,255,255,0.18)",
      v => "⟨ψ̄ψ⟩ " + v.toFixed(5)
    );

    // Trajectory counter
    const ctrEl = document.getElementById("s13TrajCount");
    if (ctrEl) ctrEl.textContent = "trajectories: " + (hist.count || 0);
  }

  function computeBridgeScalars(lam, Q, benchA, lattice) {
    const A = AOfLam(lam);
    const lambda73 = lambda73ResonanceProfile(lam);
    const lambdaDrive = smooth01(lam);
    const confineGate = smooth01(clamp01((lam - 0.24) / 0.18));
    const decohereGate = smooth01(clamp01((lam - 0.30) / 0.28));
    const shotDrive = env.lamMode === "sweep" ? 1 : clamp01(state.shotN / 8);
    const P2 = benchA ? benchA.P2_now : clamp01(state.rho3[2][2].re);
    const entropy = benchA ? benchA.Sproxy : clamp01(1 - clamp(mPurity(state.rho3), 0, 1));
    const coherenceBase = clamp01(1 - P2);
    const coherenceMatch = clamp01(1 - Math.abs(coherenceBase - entropy));
    // Backend-authoritative: use solved purity (= Tr(ρ²)) when available;
    // fallback to proxy blend of P2/entropy when backend is not present.
    const _bqtPurity = finiteOr(state.pythonE8?.qtomo?.purity, null);
    const coherence = _bqtPurity !== null
      ? clamp01(_bqtPurity)
      : clamp01(lerp(coherenceBase, coherenceMatch, 0.42 * lambda73.resonance73));
    const gammaNorm = clamp01((env.gLam * lam * Q) / (1 + env.gLam * lam * Q));
    const betaNorm = lattice ? clamp01(lattice.beta / 5) : 0;
    const plaqTension = lattice ? clamp01(lattice.plaq) : 0;
    const wilsonTension = lattice
      ? clamp01(
        0.5 * clamp01(1 - 0.5 * (lattice.W1 + 1)) +
        0.5 * clamp01(1 - 0.5 * (lattice.W2 + 1))
      )
      : 0;
    const electronFill = env.u1On
      ? clamp01(env.eN / Math.max(1, state.elementDerived.electronCount || env.eN || 1))
      : 0;
    const attractDrive = env.u1On
      ? clamp01(
        (env.u1g * env.eAttract * (0.35 + 0.65 * electronFill)) /
        (1 + env.eAttract + env.eRepel)
      )
      : 0;
    const repelDrive = env.u1On
      ? clamp01(env.eRepel / (1 + env.eAttract + env.eRepel))
      : 0;
    const colliderSaddle = env.colliderOn ? state.collider.qSaddleAB : 0;
    const colliderBoost = env.colliderOn ? clamp01(state.collider.lambdaBoost / 1.8) : 0;

    const confineBase = clamp01(
      0.22 * smooth01(state.k1Effective) * (0.30 + 0.70 * state.qZTrack) +
      0.18 * smooth01(env.eps) * (0.25 + 0.75 * A) +
      0.16 * coherence +
      0.12 * wilsonTension +
      0.10 * plaqTension +
      0.08 * betaNorm +
      0.10 * gammaNorm +
      0.04 * lambda73.resonance73 * (0.40 + 0.60 * lambda73.quasi) +
      0.04 * colliderSaddle
    );
    const attractBase = clamp01(
      0.24 * smooth01(state.k2Effective) * (0.30 + 0.70 * state.qTTrack) +
      0.22 * attractDrive +
      0.14 * state.elementDerived.chargeDensity +
      0.12 * (state.elementDerived.binding / 1.3) +
      0.12 * coherence +
      0.08 * (1 - repelDrive) +
      0.05 * env.u1On +
      0.08 * lambda73.reemerge74 * (0.40 + 0.60 * lambda73.quasi) +
      0.03 * colliderBoost
    );
    const confine = clamp01(
      confineBase * (
        env.lamMode === "sweep"
          ? (0.03 + 0.97 * confineGate)
          : (0.08 + 0.92 * shotDrive) * (0.03 + 0.97 * confineGate)
      ) * (1 - 0.12 * lambda73.diffusion73)
    );
    const attract = clamp01(
      attractBase * (0.35 + 0.65 * state.qSaddle) +
      0.10 * lambda73.reemerge74 * (0.50 + 0.50 * lambda73.quasi)
    );
    const decohere = clamp01(
      (env.lamMode === "sweep" ? (0.12 + 0.88 * decohereGate) : (0.08 + 0.92 * shotDrive * decohereGate)) *
      (0.52 * state.decoherence + 0.18 * gammaNorm + 0.14 * entropy + 0.10 * state.qTTrack + 0.06 * colliderBoost) *
      (1 - 0.18 * lambda73.resonance73) +
      0.14 * lambda73.diffusion73
    );
    const screen = clamp01(attract * (0.35 + 0.65 * decohere));

    return {
      confine,
      attract,
      decohere,
      coherence,
      entropy,
      gammaNorm,
      betaNorm,
      plaqTension,
      wilsonTension,
      screen,
      coherenceMatch,
      resonance73: lambda73.resonance73,
      diffusion73: lambda73.diffusion73,
      reemerge74: lambda73.reemerge74,
      quasi73: lambda73.quasi
    };
  }

  function kernelDomainProfile(lam, bridge, kernel) {
    const zenoWindow = 1 - smooth01(clamp01((lam - 0.68) / 0.16));
    const periodicGate = clamp01(0.38 + 0.62 * (1 - bridge.quasi73));
    const zeno = clamp01(
      zenoWindow *
      (0.34 + 0.66 * bridge.coherenceMatch) *
      periodicGate *
      (0.28 + 0.72 * kernel.epDensity) *
      (0.22 + 0.78 * (1 - kernel.handoff))
    );
    const darwinianWindow =
      smooth01(clamp01((lam - 0.70) / 0.04)) *
      (1 - smooth01(clamp01((lam - 0.94) / 0.05)));
    const darwinian = clamp01(
      darwinianWindow *
      (0.26 + 0.74 * bridge.quasi73) *
      (0.22 + 0.78 * bridge.decohere) *
      (0.20 + 0.80 * kernel.handoff)
    );
    const classicalCapture = clamp01(
      smooth01(clamp01((lam - 0.94) / 0.05)) *
      (0.30 + 0.70 * bridge.decohere)
    );
    let regime = "Anti-Zeno";
    let regimeStrength = kernel.handoff;
    if (zeno >= regimeStrength) {
      regime = "Zeno domain";
      regimeStrength = zeno;
    }
    if (darwinian >= regimeStrength) {
      regime = "Darwinian domain";
      regimeStrength = darwinian;
    }
    if (classicalCapture >= regimeStrength) {
      regime = "Classical capture";
    }
    return { zeno, darwinian, classicalCapture, regime };
  }

  function formatKernelPhaseState(label) {
    const raw = String(label || "").trim();
    if (!raw) return "Pending";
    const normalized = raw.toLowerCase().replace(/[\s_-]+/g, "");
    if (normalized === "handoff" || normalized === "antizeno" || normalized === "antizenocrossover") return "Anti-Zeno";
    if (normalized === "zeno" || normalized === "zenodomain") return "Zeno";
    if (normalized === "darwinian" || normalized === "darwiniandomain") return "Darwinian";
    if (normalized === "classicalcapture") return "Classical capture";
    return raw;
  }

  function formatThermalBathClass(label) {
    const raw = String(label || "").trim();
    if (!raw) return "pending";
    const normalized = raw.toLowerCase();
    if (normalized === "quantum" || normalized === "crossover" || normalized === "classical") return normalized;
    return raw;
  }

  function resolveMeasurementPhaseState({ lam, qState, higgs, kernelPanel }) {
    const antiZeno = clamp01(finiteOr(kernelPanel?.handoff, 0));
    const darwinian = clamp01(finiteOr(kernelPanel?.darwinian, 0));
    const higgsVev = clamp01(finiteOr(higgs?.vev, 0));
    const lamDepth = lambdaMemoryDepth(lam);
    const lamSpan = Math.max(0.08, Math.abs(env.lamMax - env.lamFloor));
    const lamNorm = env.lamMode === "sweep"
      ? clamp01((lamDepth - env.lamFloor) / lamSpan)
      : clamp01(lamDepth);
    const antiZenoTransition = smooth01(clamp01((lamNorm - 0.26) / 0.18));
    const transitionOpen = antiZenoTransition >= 0.12 && higgsVev >= 0.02;
    const boundedTrajectory = clamp01(
      0.42 * clamp01(finiteOr(qState?.tTrack, 0)) +
      0.36 * clamp01(finiteOr(qState?.saddle, 0)) +
      0.22 * clamp01(1 - Math.abs(finiteOr(qState?.zTrack, 0) - finiteOr(qState?.tTrack, 0)))
    );
    const darwinianGate = Math.max(
      smooth01(clamp01((lamNorm - 0.94) / 0.04)),
      transitionOpen ? clamp01(0.55 * boundedTrajectory + 0.45 * darwinian) : 0
    );

    if (lamDepth <= 1e-6) {
      return "Prepared state";
    }

    if (darwinianGate >= 0.60 || lamNorm >= 0.985) {
      return "Darwinian";
    }

    if (transitionOpen || antiZeno >= 0.18) {
      return "Anti-Zeno";
    }

    return "Zeno";
  }

  function estimateScreeningLength(bridge) {
    return state.elementDerived.cloudRadius / Math.max(0.08, 0.25 + 1.75 * bridge.screen);
  }

  function activeStandardModelSectors(bridge, qState) {
    const active = new Set();
    state.fieldRegistry.forEach(entry => {
      if (smSectorActivation(entry, bridge, qState) > 0.08) active.add(entry.sector);
    });
    return Array.from(active).sort();
  }

  function sampleAccuracyText(label, visible, actual, exactText) {
    if (!isFinite(visible) || !isFinite(actual) || (visible <= 0 && actual <= 0)) {
      return `${label} n/a`;
    }
    if (visible === actual) {
      return `${label} ${visible}/${actual} (${exactText})`;
    }
    const ratio = visible > actual
      ? visible / Math.max(1, actual)
      : actual / Math.max(1, visible);
    const direction = visible > actual ? "oversampled" : "undersampled";
    const digits = ratio >= 10 ? 1 : 2;
    return `${label} ${visible}/${actual} (${direction} ${ratio.toFixed(digits)}x)`;
  }

  function updateLegendDisclaimer() {
    if (!ui.legendDisclaimer) return;
    const meta = state.fieldRegistry.meta || {};
    const electronActual = state.elementDerived?.electronCount ?? env.eN;
    const electronVisible = env.eN;
    const quarkActual = meta.valenceQuarks ?? state.elementDerived?.valenceQuarkCount ?? 0;
    const quarkVisible = meta.visibleQuarks ?? state.fieldRegistry.filter(entry => entry.sector === "quark").length;
    const gluonVisible = meta.visibleGluons ?? state.fieldRegistry.filter(entry => entry.sector === "gluon").length;
    const gluonActual = meta.gluons ?? 0;
    const photonVisible = meta.visiblePhotons ?? state.fieldRegistry.filter(entry => entry.sector === "photon").length;
    const photonActual = meta.photons ?? 0;

    ui.legendDisclaimer.textContent =
      `Legend note: ${sampleAccuracyText("electrons", electronVisible, electronActual, electronVisible === electronActual ? "atomically accurate" : "user-adjusted")}. ` +
      `${sampleAccuracyText("valence quarks", quarkVisible, quarkActual, "atomically accurate")}. ` +
      `${sampleAccuracyText("gluons", gluonVisible, gluonActual, "proxy exact")} and ${sampleAccuracyText("photons", photonVisible, photonActual, "proxy exact")} are visual mediator proxies, not literal atom-by-atom carrier counts.`;
  }

  // ─── Legend: collapse + drag ────────────────────────────────────────────────
  (function initLegend() {
    const legend  = document.getElementById("legend");
    const body    = document.getElementById("legendBody");
    const toggle  = document.getElementById("legendToggle");
    const header  = document.getElementById("legendHeader");
    if (!legend || !body || !toggle || !header) return;

    // Collapse / expand
    toggle.addEventListener("click", () => {
      const collapsed = body.classList.toggle("collapsed");
      toggle.textContent = collapsed ? "▸" : "▾";
      // Remove bottom-border on header when open, re-add when closed for clean look
      header.style.borderRadius = collapsed ? "14px" : "14px 14px 0 0";
    });

    // Drag — store position in absolute coords, remove transform when drag starts
    let dragging = false, ox = 0, oy = 0;
    header.addEventListener("mousedown", e => {
      if (e.target === toggle) return; // don't drag when clicking toggle
      dragging = true;
      // Convert current center-bottom position to absolute left/bottom
      const r = legend.getBoundingClientRect();
      legend.style.transform = "none";
      legend.style.left = r.left + "px";
      legend.style.bottom = (window.innerHeight - r.bottom) + "px";
      legend.style.top = "auto";
      ox = e.clientX - r.left;
      oy = e.clientY - r.top;
      e.preventDefault();
    });
    document.addEventListener("mousemove", e => {
      if (!dragging) return;
      const nx = e.clientX - ox;
      const ny = window.innerHeight - (e.clientY - oy + legend.offsetHeight);
      legend.style.left   = Math.max(0, Math.min(window.innerWidth  - legend.offsetWidth,  nx)) + "px";
      legend.style.bottom = Math.max(0, Math.min(window.innerHeight - legend.offsetHeight, ny)) + "px";
    });
    document.addEventListener("mouseup", () => { dragging = false; });
  })();

  function updateBundleHolonomyFromPointer() {
    const pLocal = getVisualPointerLocalDir();
    const { theta, phi } = thetaPhiFromVec(pLocal);
    if (state.prevTheta === null || state.prevPhi === null) {
      state.prevTheta = theta;
      state.prevPhi = phi;
      return { theta, phi, dPhi: 0, dPhase: 0 };
    }
    const dPhi = wrapPi(phi - state.prevPhi);
    const dPhase = env.hairOn ? berryDPhase(theta, dPhi, env.u1g) : 0;
    state.u1PhaseUnwrapped += dPhase;
    state.u1Phase = wrapPi(state.u1PhaseUnwrapped);
    state.prevTheta = theta;
    state.prevPhi = phi;
    return { theta, phi, dPhi, dPhase };
  }

  function totalOmegaLocalDimless(pLocal, lam, Q) {
    const zStrength = Math.abs(pLocal.z);
    const k1Eff = state.k1Effective * zStrength;
    const k2Eff = state.k2Effective;
    const lambdaDrive = smooth01(lam);
    const confineGate = smooth01(clamp01((lam - 0.24) / 0.18));
    const poleGain = env.noether * confineGate * (0.20 + 0.80 * lambdaDrive);
    const wN = invPowWeight(pLocal, AX_0, 2.4);
    const wS = invPowWeight(pLocal, AX_1, 2.4);
    const g = gateG(lam);
    const coherenceAxis = new THREE.Vector3(
      Math.cos(state.bathPhase + state.u1Phase + state.psiPhase),
      Math.sin(state.bathPhase + state.u1Phase + state.psiPhase),
      0.20 * Math.sin(0.5 * state.bathPhase + 0.5 * state.psiPhase)
    ).normalize();
    const fCoherence = tangentToward(pLocal, coherenceAxis);
    const fTunnel = tangentToward(pLocal, state.basinTargetLocal);
    const fPole = new THREE.Vector3()
      .addScaledVector(tangentToward(pLocal, AX_0), (1 - g) * wN)
      .addScaledVector(tangentToward(pLocal, AX_1), g * wS);
    const fX = tangentToward(pLocal, AX_M).multiplyScalar(k2Eff)
      .add(tangentToward(pLocal, AX_P).multiplyScalar(-k1Eff));
    const fY = tangentToward(pLocal, AX_I).multiplyScalar(k2Eff)
      .add(tangentToward(pLocal, AX_MI).multiplyScalar(-k1Eff));
    const windAmp = env.gLam * lam * Q;
    const windNorm = windAmp / (windAmp + 1);
    const kMix = lerp(k2Eff, k1Eff, env.saddle * AOfLam(lam));
    const lateralGain = 0.04 + 0.14 * windNorm + 0.28 * confineGate;
    const tunnelGain = state.basinTransfer * (0.18 + 0.82 * confineGate) * (0.30 + 0.70 * state.qSaddle);
    const coherenceGain =
      (0.62 + 0.38 * clamp01(Q)) *
      (1 - 0.82 * confineGate) *
      (0.72 + 0.28 * (1 - state.decoherence)) *
      (0.82 + 0.18 * clamp01(state.psiAbs));
    const tangent = new THREE.Vector3()
      .addScaledVector(fPole, poleGain)
      .addScaledVector(fCoherence, coherenceGain)
      .addScaledVector(fTunnel, tunnelGain)
      .addScaledVector(fX, lateralGain)
      .addScaledVector(fY, lateralGain)
      .multiplyScalar(0.75 + 1.25 * kMix);

    if (env.hairOn) {
      const Ah = 0.25 + 0.75 * AOfLam(lam);
      tangent.add(hairyTangentField(pLocal, state.u1Phase).multiplyScalar(env.hairGain * Ah));
      tangent.add(polarityTangent(pLocal, env.polGain * (0.35 + 0.65 * Ah)));
    }

    return omegaFromTangent(pLocal, tangent);
  }

  function totalOmegaLocalPhys(pLocal, lam, Q) {
    return totalOmegaLocalDimless(pLocal, lam, Q).multiplyScalar(omegaScaleRadPerS(env));
  }

  function basinTangentField(pLocal, lam, Q) {
    const zStrength = Math.abs(pLocal.z);
    const k1Eff = state.k1Effective * zStrength;
    const k2Eff = state.k2Effective;
    const lambdaDrive = smooth01(lam);
    const confineGate = smooth01(clamp01((lam - 0.24) / 0.18));
    const poleGain = env.noether * confineGate * (0.20 + 0.80 * lambdaDrive);
    const wN = invPowWeight(pLocal, AX_0, 2.4);
    const wS = invPowWeight(pLocal, AX_1, 2.4);
    const g = gateG(lam);
    const coherenceAxis = new THREE.Vector3(
      Math.cos(state.bathPhase + state.u1Phase + state.psiPhase),
      Math.sin(state.bathPhase + state.u1Phase + state.psiPhase),
      0.20 * Math.sin(0.5 * state.bathPhase + 0.5 * state.psiPhase)
    ).normalize();
    const fCoherence = tangentToward(pLocal, coherenceAxis);
    const fTunnel = tangentToward(pLocal, state.basinTargetLocal);
    const fPole = new THREE.Vector3()
      .addScaledVector(tangentToward(pLocal, AX_0), (1 - g) * wN)
      .addScaledVector(tangentToward(pLocal, AX_1), g * wS);
    const fX = tangentToward(pLocal, AX_M).multiplyScalar(k2Eff)
      .add(tangentToward(pLocal, AX_P).multiplyScalar(-k1Eff));
    const fY = tangentToward(pLocal, AX_I).multiplyScalar(k2Eff)
      .add(tangentToward(pLocal, AX_MI).multiplyScalar(-k1Eff));
    const windAmp = env.gLam * lam * Q;
    const windNorm = windAmp / (windAmp + 1);
    const kMix = lerp(k2Eff, k1Eff, env.saddle * AOfLam(lam));
    const lateralGain = 0.04 + 0.14 * windNorm + 0.28 * confineGate;
    const tunnelGain = state.basinTransfer * (0.18 + 0.82 * confineGate) * (0.30 + 0.70 * state.qSaddle);
    const coherenceGain =
      (0.56 + 0.34 * clamp01(Q)) *
      (1 - 0.82 * confineGate) *
      (0.72 + 0.28 * (1 - state.decoherence)) *
      (0.82 + 0.18 * clamp01(state.psiAbs));
    const f = new THREE.Vector3()
      .addScaledVector(fPole, poleGain)
      .addScaledVector(fCoherence, coherenceGain)
      .addScaledVector(fTunnel, tunnelGain)
      .addScaledVector(fX, lateralGain)
      .addScaledVector(fY, lateralGain)
      .multiplyScalar(0.75 + 1.25 * kMix);
    const fXY = new THREE.Vector3().addVectors(fX, fY);
    const poleMag = fPole.length();
    const xyMag = fXY.length();
    return {
      f,
      fPole,
      fXY,
      hyperRatio: xyMag / (poleMag + xyMag + EPS),
      windNorm
    };
  }

  function flowTangentField(pLocal, lam, Q) {
    const Ah = 0.25 + 0.75 * AOfLam(lam);
    const vHair = env.hairOn
      ? hairyTangentField(pLocal, state.u1Phase).multiplyScalar(env.hairGain * Ah)
      : new THREE.Vector3(0, 0, 0);
    const vPol = env.hairOn
      ? polarityTangent(pLocal, env.polGain * (0.35 + 0.65 * Ah))
      : new THREE.Vector3(0, 0, 0);
    const basin = basinTangentField(pLocal, lam, Q);
    const basinWeight = (0.25 + 0.75 * env.eps) * (0.55 + 0.45 * Ah);
    const v = new THREE.Vector3()
      .add(vHair)
      .add(vPol)
      .addScaledVector(basin.f, basinWeight);
    v.addScaledVector(pLocal, -v.dot(pLocal));
    return { v, vHair, vPol, basin, Ah };
  }

  function qcdColorFromState(pLocal, benchA, lam = null) {
    const lamNow = lam === null ? lambdaOfTime() : lam;
    const lamDepth = lambdaMemoryDepth(lamNow);
    const confDrive = clamp01((1 - lamDepth) * (0.25 + 0.75 * smooth01(state.k1Effective)));
    const emDrive = clamp01(lamDepth * (0.25 + 0.75 * smooth01(state.k2Effective)));
    let x = pLocal.x;
    let y = pLocal.y;
    let z = pLocal.z;
    if (benchA) {
      const octet = Math.tanh(benchA.a8);
      const triadGain = 0.85 + 2.10 * (0.65 * confDrive + 0.35 * emDrive);
      x = triadGain * Math.tanh(benchA.a1 + 0.38 * benchA.a4 - 0.22 * benchA.a6);
      y = triadGain * Math.tanh(benchA.a2 + 0.32 * benchA.a5 + 0.18 * benchA.a7);
      z = triadGain * Math.tanh(benchA.a3 + 0.42 * octet);
    }
    const confBias = 0.24 + 0.76 * confDrive;
    const emBias = 0.24 + 0.76 * emDrive;
    const r = clamp01(0.12 + confBias * (0.58 + 0.42 * x) + 0.10 * (1 - lamDepth) * z);
    const g = clamp01(0.12 + confBias * (0.56 + 0.44 * y) - 0.08 * x + 0.06 * emBias);
    const b = clamp01(0.12 + emBias * (0.54 + 0.46 * z) - 0.06 * y + 0.10 * lamDepth);
    const mean = (r + g + b) / 3;
    const imbalance = clamp01((Math.abs(r - g) + Math.abs(g - b) + Math.abs(b - r)) / 2);
    const cancellation = clamp01(1 - imbalance);
    const chroma = clamp01((Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(1e-6, mean + 0.1));
    return { r, g, b, mean, imbalance, cancellation, chroma };
  }

  function colorWeightsFromBasin(pLocal, minP, basin, Ah) {
    const confNear = 1 - clamp01(safeAcos(clamp(pLocal.dot(minP), -1, 1)) / 0.65);
    const P2 = clamp01(state.rho3[2][2].re);
    const coherence = clamp01(1 - P2);
    const k1Pull = smooth01(state.k1Effective) * smooth01(Ah) * (0.30 + 0.70 * confNear) * (0.25 + 0.75 * coherence);
    const k2Pull = smooth01(state.k2Effective) * basin.hyperRatio;
    const sum = k1Pull + k2Pull + EPS;
    return {
      wQCD: k1Pull / sum,
      wQED: k2Pull / sum,
      confNear,
      coherence
    };
  }

  function computeOptionA(lam, Q, dtPhysS, rho3Base, record = false, pLocalSource = null) {
    const pLocal = (pLocalSource ? pLocalSource.clone() : getPointerLocalDir()).normalize();
    const r = pLocal.clone().normalize();
    const r2 = rho2FromBloch(r);
    const A = AOfLam(lam);
    const epsEff = env.eps * (0.25 + 0.75 * A);
    const k1Bench = smooth01(state.k1Effective);
    const k2Bench = smooth01(state.k2Effective);
    const saddleBench = smooth01(state.qSaddle);
    const transferBench = smooth01(
      clamp01(0.5 + 0.5 * (state.k2Effective - state.k1Effective)) *
      (0.25 + 0.75 * saddleBench)
    );
    const P2Prev = clamp01(finiteOr(rho3Base?.[2]?.[2]?.re, 0));
    const sourceGain =
      (0.20 + 0.80 * k2Bench) *
      (0.20 + 0.80 * saddleBench) *
      (0.30 + 0.70 * transferBench);
    const drain = 0.14 * env.gLam * lam * Q * (0.25 + 0.75 * k1Bench);
    const transferPulse = env.kappa * (0.10 + 0.90 * saddleBench) * Math.abs(state.k2Effective - state.k1Effective);
    let P2 = P2Prev + dtPhysS * (
      0.55 * epsEff * sourceGain * (1 - P2Prev) +
      transferPulse * (1 - P2Prev) -
      drain * P2Prev
    );
    P2 = clamp01(P2);
    let rho = embedToRho3(r2, P2);
    const windAmp = env.gLam * lam * Q * (0.30 + 0.40 * k1Bench + 0.30 * transferBench);
    const theta = dtPhysS * (0.12 + 0.88 * windAmp) * epsEff * (0.25 + 0.75 * (0.5 * (k1Bench + k2Bench)));
    rho = applyUnitaryKick(rho, env.gen, theta);
    rho = applyDephasing(rho, env.gLam * lam * Q * (0.25 + 0.75 * (0.5 * k2Bench + 0.5 * saddleBench)), dtPhysS);
    rho = mRenormTrace1(rho);
    const a1 = trRhoLam(rho, GM.lam1);
    const a2 = trRhoLam(rho, GM.lam2);
    const a3 = trRhoLam(rho, GM.lam3);
    const a4 = trRhoLam(rho, GM.lam4);
    const a5 = trRhoLam(rho, GM.lam5);
    const a6 = trRhoLam(rho, GM.lam6);
    const a7 = trRhoLam(rho, GM.lam7);
    const a8 = trRhoLam(rho, GM.lam8);
    const gmAll = [a1, a2, a3, a4, a5, a6, a7, a8];
    const c2Proxy = 0.25 * gmAll.reduce((s, v) => s + v * v, 0);
    const colorOrder = clamp01(mTrace(mMul(rho, GM_LAM8_SQ)));
    const fitWindow = 64;
    const histRx = state.rx.slice(-fitWindow).concat(r.x);
    const histRy = state.ry.slice(-fitWindow).concat(r.y);
    const histRz = state.rz.slice(-fitWindow).concat(r.z);
    const histA1 = state.a1.slice(-fitWindow).concat(a1);
    const histA2 = state.a2.slice(-fitWindow).concat(a2);
    const histA3 = state.a3.slice(-fitWindow).concat(a3);
    const R2_1 = rSquared(diffSeries(histRx), diffSeries(histA1));
    const R2_2 = rSquared(diffSeries(histRy), diffSeries(histA2));
    const R2_3 = rSquared(diffSeries(histRz), diffSeries(histA3));
    const P2_now = clamp01(rho[2][2].re);
    const Sproxy = clamp01(1 - clamp(mPurity(rho), 0, 1));
    if (record) {
      state.rho3 = rho;
      pushBuf(state.rx, r.x);
      pushBuf(state.ry, r.y);
      pushBuf(state.rz, r.z);
      pushBuf(state.a1, a1);
      pushBuf(state.a2, a2);
      pushBuf(state.a3, a3);
      pushBuf(state.a8, a8);
      pushBuf(state.r2a1, R2_1);
      pushBuf(state.r2a2, R2_2);
      pushBuf(state.r2a3, R2_3);
      pushBuf(state.P2, P2_now);
      pushBuf(state.S, Sproxy);
      pushBuf(state.colorOrder, colorOrder);
    }
    return {
      r,
      rho,
      a1,
      a2,
      a3,
      a4,
      a5,
      a6,
      a7,
      a8,
      gmAll,
      c2Proxy,
      colorOrder,
      R2_1,
      R2_2,
      R2_3,
      P2_now,
      Sproxy
    };
  }

  function updateOptionA(lam, Q, dtPhysS, pLocalSource = null) {
    return computeOptionA(lam, Q, dtPhysS, state.rho3, true, pLocalSource);
  }

  function previewOptionA(lam, Q, dtPhysS, pLocalSource = null) {
    return computeOptionA(lam, Q, dtPhysS, state.rho3, false, pLocalSource);
  }

  const LAT_L = 6;
  let latInit = false;
  let Ux = [];
  let Uy = [];

  function I3() {
    return [
      [C(1, 0), C(0, 0), C(0, 0)],
      [C(0, 0), C(1, 0), C(0, 0)],
      [C(0, 0), C(0, 0), C(1, 0)]
    ];
  }

  function randn() {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }

  function projectToSU3(U) {
    function dotc(colA, colB) {
      let s = C(0, 0);
      for (let i = 0; i < 3; i += 1) {
        s = cAdd(s, cMul(cConj(colA[i]), colB[i]));
      }
      return s;
    }
    function colNorm(col) {
      return Math.sqrt(Math.max(1e-12, dotc(col, col).re));
    }
    function scaleCol(col, s) {
      return col.map(z => cScale(z, s));
    }
    function subCol(col, other, coeff) {
      return col.map((z, i) => cSub(z, cMul(coeff, other[i])));
    }
    function getCol(M, j) {
      return [M[0][j], M[1][j], M[2][j]];
    }
    function setCol(M, j, col) {
      M[0][j] = col[0];
      M[1][j] = col[1];
      M[2][j] = col[2];
    }
    const V = mCopy(U);
    let c0 = getCol(V, 0);
    c0 = scaleCol(c0, 1 / colNorm(c0));
    setCol(V, 0, c0);
    let c1 = getCol(V, 1);
    c1 = subCol(c1, c0, dotc(c0, c1));
    c1 = scaleCol(c1, 1 / colNorm(c1));
    setCol(V, 1, c1);
    const c2 = [
      cSub(cMul(c0[1], c1[2]), cMul(c0[2], c1[1])),
      cSub(cMul(c0[2], c1[0]), cMul(c0[0], c1[2])),
      cSub(cMul(c0[0], c1[1]), cMul(c0[1], c1[0]))
    ];
    setCol(V, 2, scaleCol(c2, 1 / colNorm(c2)));
    const det = cAdd(
      cSub(
        cMul(V[0][0], cSub(cMul(V[1][1], V[2][2]), cMul(V[1][2], V[2][1]))),
        cMul(V[0][1], cSub(cMul(V[1][0], V[2][2]), cMul(V[1][2], V[2][0])))
      ),
      cMul(V[0][2], cSub(cMul(V[1][0], V[2][1]), cMul(V[1][1], V[2][0])))
    );
    const phaseFix = -Math.atan2(det.im, det.re) / 3;
    const ph = C(Math.cos(phaseFix), Math.sin(phaseFix));
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        V[r][c] = cMul(ph, V[r][c]);
      }
    }
    return V;
  }

  function su3KickMatrix(scale) {
    const coeffs = {
      lam1: randn(),
      lam2: randn(),
      lam3: randn(),
      lam4: randn(),
      lam5: randn(),
      lam6: randn(),
      lam7: randn(),
      lam8: randn()
    };
    const H = mZero();
    Object.entries(coeffs).forEach(([key, coeff]) => {
      const lam = GM[key];
      for (let i = 0; i < 3; i += 1) {
        for (let j = 0; j < 3; j += 1) {
          H[i][j] = cAdd(H[i][j], cScale(lam[i][j], coeff * scale));
        }
      }
    });
    const iH = mZero();
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        const z = H[i][j];
        iH[i][j] = C(-z.im, z.re);
      }
    }
    const H2 = mMul(H, H);
    const U = I3();
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        U[i][j] = cAdd(U[i][j], iH[i][j]);
        U[i][j] = cAdd(U[i][j], cScale(H2[i][j], -0.5));
      }
    }
    return projectToSU3(U);
  }

  function latIdx(x, y) {
    return y * LAT_L + x;
  }

  function latMod(a, m) {
    return ((a % m) + m) % m;
  }

  function initLattice() {
    Ux = new Array(LAT_L * LAT_L);
    Uy = new Array(LAT_L * LAT_L);
    for (let y = 0; y < LAT_L; y += 1) {
      for (let x = 0; x < LAT_L; x += 1) {
        Ux[latIdx(x, y)] = I3();
        Uy[latIdx(x, y)] = I3();
      }
    }
    latInit = true;
  }

  function link(dir, x, y) {
    return dir === 0 ? Ux[latIdx(x, y)] : Uy[latIdx(x, y)];
  }

  function setLink(dir, x, y, U) {
    if (dir === 0) Ux[latIdx(x, y)] = U;
    else Uy[latIdx(x, y)] = U;
  }

  function plaquetteAt(x, y) {
    const U1 = link(0, x, y);
    const U2 = link(1, latMod(x + 1, LAT_L), y);
    const U3 = mDag(link(0, x, latMod(y + 1, LAT_L)));
    const U4 = mDag(link(1, x, y));
    return mMul(mMul(mMul(U1, U2), U3), U4);
  }

  function avgPlaquette() {
    let s = 0;
    for (let y = 0; y < LAT_L; y += 1) {
      for (let x = 0; x < LAT_L; x += 1) {
        s += 1 - mTrace(plaquetteAt(x, y)) / 3;
      }
    }
    return s / (LAT_L * LAT_L);
  }

  function wilsonLoopRect(w, h) {
    let x = 0;
    let y = 0;
    let U = I3();
    for (let i = 0; i < w; i += 1) U = mMul(U, link(0, latMod(x + i, LAT_L), y));
    x = latMod(x + w, LAT_L);
    for (let j = 0; j < h; j += 1) U = mMul(U, link(1, x, latMod(y + j, LAT_L)));
    y = latMod(y + h, LAT_L);
    for (let i = 0; i < w; i += 1) U = mMul(U, mDag(link(0, latMod(x - 1 - i, LAT_L), y)));
    x = latMod(x - w, LAT_L);
    for (let j = 0; j < h; j += 1) U = mMul(U, mDag(link(1, x, latMod(y - 1 - j, LAT_L))));
    return mTrace(U) / 3;
  }

  function miniLatticeSample2x2() {
    return {
      p00: clamp01(finiteOr(1 - mTrace(plaquetteAt(0, 0)) / 3, 0)),
      p10: clamp01(finiteOr(1 - mTrace(plaquetteAt(1, 0)) / 3, 0)),
      p01: clamp01(finiteOr(1 - mTrace(plaquetteAt(0, 1)) / 3, 0)),
      p11: clamp01(finiteOr(1 - mTrace(plaquetteAt(1, 1)) / 3, 0)),
      W2x2: clamp(finiteOr(wilsonLoopRect(2, 2), 0), -1, 1)
    };
  }

  function sampleCurrentLatticeObservables(lam) {
    const lamDepth = lambdaMemoryDepth(lam);
    const lambda73 = lambda73ResonanceProfile(lam);
    const confDrive = clamp01((1 - lamDepth) * (0.25 + 0.75 * smooth01(state.k1Effective)));
    const releaseDrive = clamp01(lamDepth * (0.25 + 0.75 * smooth01(state.k2Effective)));
    const saddleDrive = smooth01(state.qSaddle);
    const beta = 0.15 + 8.0 * confDrive;
    const rawPlaq = clamp01(finiteOr(avgPlaquette(), 0));
    const plaq = clamp01(
      (0.55 * rawPlaq + 0.30 * releaseDrive + 0.15 * saddleDrive) * (1 - 0.18 * lambda73.diffusion73) +
      0.12 * lambda73.reemerge74 * (0.35 + 0.65 * lambda73.quasi)
    );
    const W1 = clamp(
      finiteOr(wilsonLoopRect(1, 1), 0) * (1 - 0.28 * lambda73.diffusion73) +
      0.18 * lambda73.reemerge74 * (2 * lambda73.quasi - 1),
      -1,
      1
    );
    const W2 = clamp(
      finiteOr(wilsonLoopRect(2, 2), 0) * (1 - 0.22 * lambda73.diffusion73) +
      0.16 * lambda73.reemerge74 * Math.cos(state.visualTimeS * 2.7 + state.psiPhase),
      -1,
      1
    );
    const sample2x2 = miniLatticeSample2x2();
    return { beta, plaq, W1, W2, size: LAT_L, sample2x2 };
  }

  function updateLatticeObservables(lam) {
    if (!latInit) initLattice();
    const lamDepth = lambdaMemoryDepth(lam);
    const lambda73 = lambda73ResonanceProfile(lam);
    const confDrive = clamp01((1 - lamDepth) * (0.25 + 0.75 * smooth01(state.k1Effective)));
    const releaseDrive = clamp01(lamDepth * (0.25 + 0.75 * smooth01(state.k2Effective)));
    const saddleDrive = smooth01(state.qSaddle);
    const beta = 0.15 + 8.0 * confDrive;
    const stepScale = 0.008 + 0.26 * releaseDrive + 0.10 * saddleDrive + 0.06 * env.eps + 0.08 * lambda73.resonance73 * (0.35 + 0.65 * lambda73.quasi);
    const sweeps = Math.round((20 + 92 * (0.18 + 0.82 * releaseDrive)) * (1 + 0.35 * lambda73.reemerge74));
    for (let n = 0; n < sweeps; n += 1) {
      const x = (Math.random() * LAT_L) | 0;
      const y = (Math.random() * LAT_L) | 0;
      const dir = Math.random() < 0.5 ? 0 : 1;
      const Uold = link(dir, x, y);
      const Unew = mMul(su3KickMatrix(stepScale), Uold);
      const save = Uold;
      const localTrace = withNew => {
        if (withNew) setLink(dir, x, y, Unew);
        let sum = 0;
        if (dir === 0) {
          sum += mTrace(plaquetteAt(x, y));
          sum += mTrace(plaquetteAt(x, latMod(y - 1, LAT_L)));
        } else {
          sum += mTrace(plaquetteAt(x, y));
          sum += mTrace(plaquetteAt(latMod(x - 1, LAT_L), y));
        }
        if (withNew) setLink(dir, x, y, save);
        return sum;
      };
      const dS = -(beta / 3) * (localTrace(true) - localTrace(false));
      if (dS <= 0 || Math.random() < Math.exp(-dS)) {
        setLink(dir, x, y, projectToSU3(Unew));
      }
    }

    const { plaq, W1, W2, sample2x2 } = sampleCurrentLatticeObservables(lam);
    pushBuf(state.beta, beta);
    pushBuf(state.plaq, plaq);
    pushBuf(state.W1, W1);
    pushBuf(state.W2, W2);
    state.lastLattice = { beta, plaq, W1, W2, size: LAT_L, sample2x2 };
    return state.lastLattice;
  }

  function previewLatticeObservables(lam) {
    if (!latInit) initLattice();
    const savedUx = Ux;
    const savedUy = Uy;
    Ux = savedUx.map(mCopy);
    Uy = savedUy.map(mCopy);
    const lamDepth = lambdaMemoryDepth(lam);
    const lambda73 = lambda73ResonanceProfile(lam);
    const confDrive = clamp01((1 - lamDepth) * (0.25 + 0.75 * smooth01(state.k1Effective)));
    const releaseDrive = clamp01(lamDepth * (0.25 + 0.75 * smooth01(state.k2Effective)));
    const saddleDrive = smooth01(state.qSaddle);
    const beta = 0.15 + 8.0 * confDrive;
    const stepScale = 0.008 + 0.26 * releaseDrive + 0.10 * saddleDrive + 0.06 * env.eps + 0.08 * lambda73.resonance73 * (0.35 + 0.65 * lambda73.quasi);
    const sweeps = Math.round((12 + 36 * (0.18 + 0.82 * releaseDrive)) * (1 + 0.28 * lambda73.reemerge74));
    for (let n = 0; n < sweeps; n += 1) {
      const x = (Math.random() * LAT_L) | 0;
      const y = (Math.random() * LAT_L) | 0;
      const dir = Math.random() < 0.5 ? 0 : 1;
      const Uold = link(dir, x, y);
      const Unew = mMul(su3KickMatrix(stepScale), Uold);
      const save = Uold;
      const localTrace = withNew => {
        if (withNew) setLink(dir, x, y, Unew);
        let sum = 0;
        if (dir === 0) {
          sum += mTrace(plaquetteAt(x, y));
          sum += mTrace(plaquetteAt(x, latMod(y - 1, LAT_L)));
        } else {
          sum += mTrace(plaquetteAt(x, y));
          sum += mTrace(plaquetteAt(latMod(x - 1, LAT_L), y));
        }
        if (withNew) setLink(dir, x, y, save);
        return sum;
      };
      const dS = -(beta / 3) * (localTrace(true) - localTrace(false));
      if (dS <= 0 || Math.random() < Math.exp(-dS)) {
        setLink(dir, x, y, projectToSU3(Unew));
      }
    }
    const result = sampleCurrentLatticeObservables(lam);
    Ux = savedUx;
    Uy = savedUy;
    return result;
  }

  function rebuildElectrons(count) {
    if (electrons) sphereGroup.remove(electrons);
    if (electronClouds) sphereGroup.remove(electronClouds);
    electronState.length = 0;
    electronCoreMeshes.forEach(mesh => electronMeshGroup.remove(mesh));
    electronHaloMeshes.forEach(mesh => electronHaloGroup.remove(mesh));
    electronCoreMeshes.length = 0;
    electronHaloMeshes.length = 0;
    const N = Math.max(1, count | 0);
    electrons = new THREE.InstancedMesh(eGeom, eMat, N);
    electronClouds = new THREE.InstancedMesh(eCloudGeom, eCloudMat, N);
    electrons.frustumCulled = false;
    electronClouds.frustumCulled = false;
    electrons.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    electronClouds.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    electrons.instanceColor.setUsage(THREE.DynamicDrawUsage);
    electronClouds.instanceColor.setUsage(THREE.DynamicDrawUsage);
    electronClouds.renderOrder = 5;
    electrons.renderOrder = 6;
    sphereGroup.add(electronClouds);
    sphereGroup.add(electrons);
    electrons.visible = false;
    electronClouds.visible = false;
    const shells = Math.max(1, state.elementDerived.shellCount);
    for (let i = 0; i < count; i += 1) {
      const u = Math.random() * 2 - 1;
      const th = Math.random() * TAU;
      const r = Math.sqrt(Math.max(0, 1 - u * u));
      const shell = i % shells;
      const baseRadius = state.elementDerived.cloudRadius + shell * state.elementDerived.shellSpacing;
      const normal = new THREE.Vector3(r * Math.cos(th), r * Math.sin(th), u).normalize();
      electronState.push({
        normal,
        dir: normal.clone(),
        lastDir: normal.clone(),
        shell,
        baseRadius,
        phase1: Math.random() * TAU,
        phase2: Math.random() * TAU,
        freq1: 0.55 + 0.10 * shell + 0.18 * Math.random(),
        freq2: 0.31 + 0.08 * shell + 0.12 * Math.random(),
        precession: 0.18 + 0.05 * shell + 0.08 * Math.random(),
        noiseSeed: Math.random() * 1000
      });
      electrons.setColorAt(i, new THREE.Color(0.40, 0.66, 1.0));
      electronClouds.setColorAt(i, new THREE.Color(0.40, 0.66, 1.0));
      const halo = new THREE.Mesh(
        eCloudGeom,
        new THREE.MeshBasicMaterial({
          color: 0x9fd4ff,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          depthTest: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false
        })
      );
      const core = new THREE.Mesh(
        eGeom,
        new THREE.MeshBasicMaterial({
          color: 0xbfe2ff,
          transparent: false,
          opacity: 1,
          depthWrite: false,
          depthTest: false,
          toneMapped: false
        })
      );
      halo.visible = false;
      core.visible = false;
      electronHaloGroup.add(halo);
      electronMeshGroup.add(core);
      electronHaloMeshes.push(halo);
      electronCoreMeshes.push(core);
      tmpMat.makeTranslation(0, 0, 0);
      electrons.setMatrixAt(i, tmpMat);
      electronClouds.setMatrixAt(i, tmpMat);
    }
    electrons.instanceMatrix.needsUpdate = true;
    electronClouds.instanceMatrix.needsUpdate = true;
  }

  function updateHiggsSector(tVisS, lam, qState, bridge) {
    if (state.element && state.element.isOQE) {
      state.higgsVev = 0;
      state.higgsPerturb = 0;
      higgsGroup.visible = false;
      higgsCoreGrid.visible = false;
      higgsRing.visible = false;
      higgsLattice.visible = false;
      return { vev: 0, perturb: 0, photonRelease: 0 };
    }
    const measurementView = state.running ? 0 : 1;
    const luminousGate = luminousGateFromLambda(lam);
    const alphaProfile = fineStructureProfile(lam);
    const photonState = photonReleaseState(lam, qState, bridge, alphaProfile);
    const higgsFieldSizeScale = uiSizeMultiplier(env.uiHiggsSize);
    const higgsFieldGlowScale = uiGlowMultiplier(env.uiHiggsGlow) * clamp01((0.18 + 0.82 * photonState.visible) * luminousGate * (0.85 + 0.15 * alphaProfile.lock));
    const higgsFieldOpacityScale = uiOpacityMultiplier(env.uiHiggsOpacity);
    const higgsHaloSizeScale = uiSizeMultiplier(env.uiHiggsHaloSize);
    const higgsHaloGlowScale = uiGlowMultiplier(env.uiHiggsHaloGlow) * clamp01((0.20 + 0.80 * photonState.release) * luminousGate * (0.85 + 0.15 * alphaProfile.lock));
    const higgsHaloOpacityScale = uiOpacityMultiplier(env.uiHiggsHaloOpacity);
    const higgsCoreSizeScale = uiSizeMultiplier(env.uiHiggsCoreSize);
    const higgsCoreGlowScale = uiGlowMultiplier(env.uiHiggsCoreGlow) * clamp01((0.20 + 0.80 * photonState.tunnel) * luminousGate * (0.90 + 0.10 * alphaProfile.lock));
    const higgsCoreOpacityScale = uiOpacityMultiplier(env.uiHiggsCoreOpacity);
    const lamDepth = lambdaMemoryDepth(lam);
    const lamSpan = Math.max(0.08, Math.abs(env.lamMax - env.lamFloor));
    const lamNorm = env.lamMode === "sweep"
      ? clamp01((lamDepth - env.lamFloor) / lamSpan)
      : clamp01(lamDepth);
    const antiZenoGate = smooth01(clamp01((lamNorm - 0.26) / 0.18));
    const vev = clamp01(
      antiZenoGate *
      (0.24 + 0.76 * state.k2Effective) *
      (0.24 + 0.60 * qState.tTrack + 0.16 * (env.colliderOn ? state.collider.qSaddleAB : 0))
    );
    const perturb = clamp01(
      0.58 * vev +
      0.24 * bridge.attract +
      0.10 * bridge.decohere +
      0.08 * (env.colliderOn ? clamp01(state.collider.lambdaBoost / 1.8) : 0)
    );
    state.higgsVev = vev;
    state.higgsPerturb = perturb;

    // Physics gate: Higgs layers only emerge once VEV is established (λ drives antiZenoGate).
    // bridge.attract leaks a floor into perturb even at λ=0 — gate on vev instead.
    const higgsEmerged = state.lambdaNow > 0.01 && vev > 0.01;
    const coreVisible = higgsEmerged && (higgsCoreOpacityScale > EPS || higgsCoreGlowScale > EPS);
    const haloVisible = higgsEmerged && (higgsHaloOpacityScale > EPS || higgsHaloGlowScale > EPS);
    const fieldVisible = higgsEmerged && (higgsFieldOpacityScale > EPS || higgsFieldGlowScale > EPS);
    higgsGroup.visible = coreVisible || haloVisible || fieldVisible;

    higgsCore.material.opacity = coreVisible ? higgsCoreOpacityScale : 0;
    higgsCore.material.color.setRGB(
      lerp(0.48, 0.84 + 0.10 * clamp01(higgsCoreGlowScale), perturb),
      lerp(0.92, 1.0, vev),
      lerp(0.74, 0.86 + 0.06 * clamp01(higgsCoreGlowScale), perturb)
    );
    higgsCore.scale.setScalar((0.85 + 0.55 * vev) * higgsCoreSizeScale);
    higgsCoreGrid.visible = coreVisible && higgsCoreOpacityScale > EPS;
    higgsCoreGrid.material.opacity = coreVisible
      ? clamp(0.12 + 0.48 * higgsCoreOpacityScale + 0.18 * clamp01(higgsCoreGlowScale), 0, 1)
      : 0;
    higgsCoreGrid.scale.copy(higgsCore.scale).multiplyScalar(1.0015);
    higgsCoreGrid.rotation.x = 0.14 * Math.sin(tVisS * (0.18 + 0.10 * vev));
    higgsCoreGrid.rotation.y = wrapPi(tVisS * (0.12 + 0.18 * perturb));
    higgsRing.visible = haloVisible;
    higgsRing.material.opacity = haloVisible
      ? higgsHaloOpacityScale * higgsHaloGlowScale * lerp(0.30 + 0.48 * perturb, 0.18 + 0.24 * perturb, measurementView)
      : 0;
    higgsRing.material.color.setRGB(
      lerp(0.36, 0.72 + 0.08 * clamp01(higgsHaloGlowScale), perturb),
      lerp(0.95, 1.0, vev),
      lerp(0.56, 0.78 + 0.08 * clamp01(higgsHaloGlowScale), perturb)
    );
    higgsRing.scale.setScalar((1 + 0.10 * Math.sin(tVisS * (0.9 + 0.2 * state.k2Effective)) * perturb + 0.18 * vev) * higgsHaloSizeScale);
    higgsRing.rotation.z = 0.25 * Math.sin(tVisS * (0.45 + 0.25 * qState.tTrack));
    higgsRing.rotation.y = wrapPi(tVisS * (0.30 + 0.95 * perturb + 0.12 * qState.tTrack));
    higgsLattice.visible = fieldVisible;
    higgsLattice.material.opacity = fieldVisible
      ? higgsFieldOpacityScale * lerp(0.24 + 0.34 * perturb + 0.22 * vev, 0.28 + 0.18 * vev, measurementView)
      : 0;
    higgsLattice.material.color.setRGB(
      lerp(0.56, 0.78 + 0.12 * clamp01(higgsFieldGlowScale), perturb),
      lerp(0.92, 1.0, vev),
      lerp(0.78, 0.96 + 0.04 * clamp01(higgsFieldGlowScale), perturb)
    );
    higgsLattice.scale.setScalar((1.0 + 0.06 * vev + 0.03 * Math.sin(tVisS * 0.65 + qState.tTrack * TAU)) * higgsFieldSizeScale);
    higgsLattice.rotation.x = 0.22 * Math.sin(tVisS * (0.22 + 0.15 * perturb));
    higgsLattice.rotation.y = wrapPi(-tVisS * (0.18 + 0.60 * vev));

    return { vev, perturb, photonRelease: photonState.release };
  }

  function updateHiggsBosonCloud(tVisS, lam, qState, bridge) {
    if (state.element && state.element.isOQE) {
      higgsBosonGroup.visible = false;
      for (let i = 0; i < HIGGS_BOSON_N; i += 1) {
        higgsBosonCoreMeshes[i].visible = false;
        higgsBosonHaloMeshes[i].visible = false;
      }
      return { activation: 0, count: 0 };
    }
    const measurementView = state.running ? 0 : 1;
    const higgsMassState = effectiveMassState({ sector: "higgs", massGeV: 125.25 }, lam);
    const higgsSizeScale = uiSizeMultiplier(env.uiHiggsBosonSize);
    const higgsGlowScale = uiGlowMultiplier(env.uiHiggsBosonGlow) * luminousGateFromLambda(lam) * higgsMassState.energyGate;
    const higgsOpacityScale = uiOpacityMultiplier(env.uiHiggsBosonOpacity);
    const lamDepth = lambdaMemoryDepth(lam);
    const symmetryBreakGate = smooth01(clamp01((lamDepth - 0.26) / 0.12));
    const activation = clamp01(
      symmetryBreakGate *
      (
        0.60 * state.higgsPerturb +
        0.30 * state.higgsVev +
        0.10 * bridge.attract
      ) *
      higgsMassState.energyGate
    );
    const visible = activation > 0.06 && (higgsOpacityScale > EPS || higgsGlowScale > EPS);
    higgsBosonGroup.visible = visible;
    const axis = qState.local.clone().normalize();
    const basis = orbitalBasis(axis);
    for (let i = 0; i < HIGGS_BOSON_N; i += 1) {
      const core = higgsBosonCoreMeshes[i];
      const halo = higgsBosonHaloMeshes[i];
      if (!visible) {
        core.visible = false;
        halo.visible = false;
        continue;
      }
      const seed = higgsBosonState[i];
      const theta = seed.orbitPhase + TAU * seed.orbitRate * tVisS;
      const radius = 0.14 + 0.40 * activation + 0.08 * Math.sin(tVisS * 0.7 + seed.radialSeed);
      const axial = 0.10 * Math.cos(tVisS * (0.35 + seed.orbitRate) + seed.radialSeed);
      tmpPos2.copy(axis).multiplyScalar(axial);
      tmpPos2.addScaledVector(basis.u, radius * Math.cos(theta));
      tmpPos2.addScaledVector(basis.v, radius * Math.sin(theta));
      tmpPos2.addScaledVector(seed.axis, 0.08 * activation);
      core.visible = true;
      halo.visible = higgsGlowScale > EPS;
      core.position.copy(tmpPos2);
      halo.position.copy(tmpPos2);
      const warm = 0.35 + 0.65 * activation;
      core.material.color.setRGB(
        lerp(0.86, 1.0, warm),
        lerp(0.96, 1.0, activation),
        lerp(0.42, 0.74, activation)
      );
      halo.material.color.setRGB(
        lerp(0.56, 0.78, activation),
        lerp(0.90, 1.0, activation),
        lerp(0.48, 0.72, activation)
      );
      core.material.opacity = visible ? higgsOpacityScale : 0;
      core.scale.setScalar(lerp(0.24 + 0.46 * activation, 0.18 + 0.24 * activation, measurementView) * higgsSizeScale);
      halo.scale.setScalar(lerp(0.46 + 0.82 * activation, 0.22 + 0.30 * activation, measurementView) * higgsSizeScale);
      halo.material.opacity = visible
        ? higgsOpacityScale * higgsGlowScale * lerp(0.32 + 0.48 * activation, 0.18 + 0.22 * activation, measurementView)
        : 0;
    }
    return {
      activation,
      count: visible ? HIGGS_BOSON_N : 0
    };
  }

  function updateProtonMarkers(tVisS, lam, bridge, qState) {
    if (state.element && state.element.isOQE) {
      for (let i = 0; i < PROTON_MARKER_N; i += 1) {
        const mesh = protonMarkers[i].mesh;
        mesh.visible = false;
        mesh.userData.glowSprite.visible = false;
      }
      return { activation: 0, visibleCount: 0, actualCount: 0 };
    }
    const derived = state.elementDerived;
    const colliderMode = env.uiMode === "collider";
    const coreFocus = !colliderMode && !!env.valenceCoreFocus;
    // Proton mass: ~99% QCD, ~1% Higgs Yukawa. Scale visually so protons grow as VEV establishes.
    // At vev=0: 55% of slider size; at vev=1 (full symmetry break): 75% (25% reduction from old default).
    const higgsVevGate = smooth01(clamp01((state.higgsVev || 0) / 0.35));
    const protonSizeScale = uiSizeMultiplier(env.uiProtonSize) * lerp(0.55, 0.75, higgsVevGate);
    // Proton glow is nuclear — independent of photon bloom toggle.
    const protonGlowScale = bloomFactor() * uiGlowMultiplier(env.uiProtonGlow);
    const protonOpacityScale = uiOpacityMultiplier(env.uiProtonOpacity);
    const protonPalette = [
      new THREE.Color(1.00, 0.18, 0.18), // red
      new THREE.Color(0.24, 0.44, 1.00), // blue
      new THREE.Color(1.00, 0.16, 0.82), // magenta
      new THREE.Color(1.00, 0.86, 0.14), // yellow
      new THREE.Color(0.18, 0.90, 1.00), // cyan
      new THREE.Color(0.14, 0.98, 0.34)  // green
    ];
    const quarkActivation = smSectorActivation({ sector: "quark", massGeV: PARTICLE_REST_GEV.up }, bridge, qState, lam);
    const gluonActivation = smSectorActivation({ sector: "gluon", massGeV: 0 }, bridge, qState, lam);
    // Proton floor ramps up with lambda — visible as the field builds, invisible at lambda=0.
    const lamFloorP = smooth01(clamp01((lam - 0.12) / 0.18));
    const nuclearFloor = (derived.protonCount || 0) > 0 ? 0.35 * lamFloorP : 0;
    const sharedNuclearActivation = Math.max(nuclearFloor, smooth01(clamp01(Math.sqrt(Math.max(0, quarkActivation * gluonActivation)))));
    const activation = colliderMode
      ? clamp01(0.60 + 0.40 * state.collider.overlap)
      : sharedNuclearActivation;
    const visibleCount = colliderMode
      ? Math.min(
          PROTON_MARKER_N,
          Math.max(activation > 0.03 ? 1 : 0, Math.round(Math.sqrt(Math.max(1, derived.protonCount)) * 1.8))
        )
      : Math.min(
          PROTON_MARKER_N,
          activation > 0.05 ? Math.max(1, Math.min(derived.protonCount, PROTON_MARKER_N)) : 0
        );
    const confAxis = colliderMode
      ? state.collider.axis.clone().normalize()
      : state.confinementDirLocal.clone().normalize();
    const basis = orbitalBasis(confAxis);
    for (let i = 0; i < PROTON_MARKER_N; i += 1) {
      const marker = protonMarkers[i];
      const mesh = marker.mesh;
      if (i >= visibleCount || activation <= 0.05 || (protonOpacityScale <= EPS && protonGlowScale <= EPS)) {
        mesh.visible = false;
        continue;
      }
      if (colliderMode) {
        const bunchIndex = i % 2;
        const localIndex = Math.floor(i / 2);
        const center = bunchIndex === 0 ? state.collider.beamA.qLocal : state.collider.beamB.qLocal;
        const bunchBasis = orbitalBasis(center);
        const shell = Math.floor(localIndex / 4);
        const shellRadius = 0.03 + 0.025 * shell;
        const theta = marker.phase + tVisS * (0.20 + 0.20 * marker.seed);
        tmpPos2.copy(center).multiplyScalar(1.02);
        tmpPos2.addScaledVector(bunchBasis.u, shellRadius * Math.cos(theta));
        tmpPos2.addScaledVector(bunchBasis.v, shellRadius * Math.sin(theta));
      } else {
        const shell = Math.floor(i / 6);
        const shellRadius = coreFocus
          ? 0.080 + 0.045 * shell + 0.006 * Math.sin(tVisS * (0.7 + marker.seed))
          : 0.150 + 0.080 * shell + 0.012 * Math.sin(tVisS * (0.7 + marker.seed));
        const theta = marker.phase + tVisS * (0.35 + 0.25 * marker.seed);
        const wobble = (coreFocus ? 0.012 : 0.030) * (0.35 + 0.65 * activation) * marker.parity;
        tmpPos2.copy(confAxis).multiplyScalar(wobble * Math.sin(theta * 1.7));
        tmpPos2.addScaledVector(basis.u, shellRadius * Math.cos(theta));
        tmpPos2.addScaledVector(basis.v, shellRadius * Math.sin(theta));
        tmpPos2.addScaledVector(qState.local, (coreFocus ? 0.010 : 0.020) * activation * Math.cos(theta * 0.6));
      }
      mesh.visible = true;
      mesh.position.copy(tmpPos2);
      mesh.scale.setScalar((colliderMode ? (0.94 + 0.64 * activation) : (coreFocus ? (1.85 + 1.10 * activation) : (1.18 + 0.84 * activation))) * protonSizeScale);
      const cycle = (tVisS * (1.8 + 1.2 * activation) + i * 0.42 + marker.seed * TAU) % protonPalette.length;
      const c0 = protonPalette[Math.floor(cycle) % protonPalette.length];
      const c1 = protonPalette[(Math.floor(cycle) + 1) % protonPalette.length];
      const protonColor = (!colliderMode && !state.running)
        ? protonPalette[i % protonPalette.length].clone()
        : c0.clone().lerp(c1, cycle - Math.floor(cycle));
      mesh.material.color.copy(protonColor);
      mesh.material.emissive.copy(protonColor);
      mesh.material.emissiveIntensity = colliderMode ? (0.60 + 0.40 * activation) : (0.80 + 0.50 * activation);
      mesh.material.opacity = coreFocus ? clamp(protonOpacityScale * 1.8, 0, 1) : protonOpacityScale;
      mesh.userData.glowSprite.material.color.copy(protonColor);
      mesh.userData.glowSprite.visible = protonGlowScale > EPS;
      mesh.userData.glowSprite.material.opacity = (coreFocus ? clamp(protonOpacityScale * 1.8, 0, 1) : protonOpacityScale) * protonGlowScale * (colliderMode ? (0.28 + 0.42 * activation) : (coreFocus ? (1.20 + 1.10 * activation) : (0.95 + 0.85 * activation)));
      mesh.userData.glowSprite.scale.setScalar((colliderMode ? (0.06 + 0.04 * activation) : (coreFocus ? (0.08 + 0.05 * activation) : (0.11 + 0.07 * activation))) * protonSizeScale);
    }
    return { activation, visibleCount, actualCount: derived.protonCount };
  }

  function updateColliderVisuals(tVisS, lam, qState, bridge) {
    if (!env.colliderOn) {
      colliderGroup.visible = false;
      colliderJets.visible = false;
      colliderImpactCore.visible = false;
      colliderRing.visible = false;
      colliderSprayMeshes.forEach(mesh => { mesh.visible = false; });
      return {
        qSaddleAB: 0,
        overlap: 0,
        lambdaBoost: 0,
        jetMultiplicity: 0,
        showerDensity: 0,
        rapidity: 0
      };
    }

    colliderGroup.visible = true;
    const collider = state.collider;
    const bloom = bloomFactor();
    const gammaNorm = clamp01((env.colliderGamma - 1) / 39);
    const pedagogyBoost = env.colliderStyle === "pedagogy" ? 1.0 : 0.72;
    colliderRing.visible = true;
    colliderRing.material.opacity = 0.14 + 0.16 * (1 - collider.overlap) + 0.06 * gammaNorm;
    colliderRing.material.emissiveIntensity = 0.20 + 0.75 * collider.overlap;
    colliderRing.scale.setScalar(1 + 0.02 * Math.sin(tVisS * (0.5 + 0.6 * gammaNorm)));
    const basis = orbitalBasis(collider.axis);
    const beamOffsetA = collider.beamA.qLocal.clone().multiplyScalar(1.02);
    const beamOffsetB = collider.beamB.qLocal.clone().multiplyScalar(1.02);
    colliderBeamA.visible = true;
    colliderBeamB.visible = true;
    colliderBeamA.position.copy(beamOffsetA);
    colliderBeamB.position.copy(beamOffsetB);
    colliderBeamA.scale.setScalar(0.78 + 0.42 * gammaNorm);
    colliderBeamB.scale.setScalar(0.78 + 0.42 * gammaNorm);
    colliderBeamA.material.emissiveIntensity = 0.9 + 1.3 * collider.overlap;
    colliderBeamB.material.emissiveIntensity = 0.9 + 1.3 * collider.overlap;
    colliderBeamA.userData.glowSprite.material.opacity = bloom * (0.22 + 0.30 * collider.overlap);
    colliderBeamB.userData.glowSprite.material.opacity = bloom * (0.22 + 0.30 * collider.overlap);

    colliderImpactCore.visible = collider.overlap > 0.06;
    colliderImpactCore.position.copy(collider.eventCenter);
    colliderImpactCore.material.opacity = bloom * (0.08 + 0.42 * collider.overlap);
    colliderImpactCore.scale.setScalar(0.55 + 2.10 * collider.showerDensity);

    const lamDepth = lambdaMemoryDepth(lam);
    const lamSpan = Math.max(0.08, Math.abs(env.lamMax - env.lamFloor));
    const lamNorm = env.lamMode === "sweep"
      ? clamp01((lamDepth - env.lamFloor) / lamSpan)
      : clamp01(lamDepth);
    const development = clamp01(Math.max(
      collider.trackProgress,
      smooth01(clamp01((0.52 * collider.overlap + 0.48 * lamNorm - 0.08) / 0.78))
    ));
    const targetJets = collider.jetMultiplicity > 0
      ? Math.min(COLLIDER_JET_N, Math.max(2, collider.jetMultiplicity * (env.colliderStyle === "pedagogy" ? 3 : 2)))
      : 0;
    const backendEvent = state.colliderBackend.available ? state.colliderBackend.event : null;
    const backendTracks = backendEvent && Array.isArray(backendEvent.tracks) ? backendEvent.tracks : [];
    const activeJets = collider.hasEvent
      ? Math.min(COLLIDER_JET_N, Math.min(targetJets, backendTracks.length))
      : 0;
    const activeSegments = backendEvent
      ? Math.max(0, Math.min(COLLIDER_TRACK_SEGMENTS, backendEvent.visibleSegments || 0))
      : 0;
    colliderJets.visible = activeJets > 0 && activeSegments > 0;
    for (let i = 0; i < COLLIDER_JET_N; i += 1) {
      const i0 = i * COLLIDER_TRACK_SEGMENTS * 2 * 3;
      const mesh = colliderSprayMeshes[i];
      if (i >= activeJets) {
        for (let seg = 0; seg < COLLIDER_TRACK_SEGMENTS; seg += 1) {
          const base = i0 + seg * 6;
          colliderJetPositions[base + 0] = collider.eventCenter.x;
          colliderJetPositions[base + 1] = collider.eventCenter.y;
          colliderJetPositions[base + 2] = collider.eventCenter.z;
          colliderJetPositions[base + 3] = collider.eventCenter.x;
          colliderJetPositions[base + 4] = collider.eventCenter.y;
          colliderJetPositions[base + 5] = collider.eventCenter.z;
          colliderJetColors.fill(0, base, base + 6);
        }
        mesh.visible = false;
        continue;
      }

      const track = backendTracks[i];
      const points = track && Array.isArray(track.points) ? track.points : [];
      const visibleSegs = Math.min(activeSegments, Math.max(0, points.length - 1));
      let end = collider.eventCenter.clone();
      for (let seg = 0; seg < COLLIDER_TRACK_SEGMENTS; seg += 1) {
        const base = i0 + seg * 6;
        if (!track || seg >= visibleSegs) {
          colliderJetPositions[base + 0] = end.x;
          colliderJetPositions[base + 1] = end.y;
          colliderJetPositions[base + 2] = end.z;
          colliderJetPositions[base + 3] = end.x;
          colliderJetPositions[base + 4] = end.y;
          colliderJetPositions[base + 5] = end.z;
          colliderJetColors.fill(0, base, base + 6);
          continue;
        }
        const p0 = points[seg];
        const p1 = points[seg + 1];
        colliderJetPositions[base + 0] = p0[0];
        colliderJetPositions[base + 1] = p0[1];
        colliderJetPositions[base + 2] = p0[2];
        colliderJetPositions[base + 3] = p1[0];
        colliderJetPositions[base + 4] = p1[1];
        colliderJetPositions[base + 5] = p1[2];
        end.set(p1[0], p1[1], p1[2]);
      }

      const colorTriplet = track && Array.isArray(track.color) ? track.color : [1, 1, 1];
      const lineColor = new THREE.Color(colorTriplet[0], colorTriplet[1], colorTriplet[2]);
      for (let seg = 0; seg < COLLIDER_TRACK_SEGMENTS; seg += 1) {
        const base = i0 + seg * 6;
        colliderJetColors[base + 0] = lineColor.r;
        colliderJetColors[base + 1] = lineColor.g;
        colliderJetColors[base + 2] = lineColor.b;
        colliderJetColors[base + 3] = lineColor.r;
        colliderJetColors[base + 4] = lineColor.g;
        colliderJetColors[base + 5] = lineColor.b;
      }

      mesh.visible = true;
      mesh.position.copy(end);
      mesh.scale.setScalar((env.colliderStyle === "pedagogy" ? 0.86 : 0.66) * (0.40 + 0.95 * collider.showerDensity * pedagogyBoost));
      mesh.material.color.copy(lineColor);
      mesh.material.opacity = (0.70 + 0.22 * collider.overlap) * development;
    }

    colliderJetGeom.attributes.position.needsUpdate = true;
    colliderJetGeom.attributes.color.needsUpdate = true;
    colliderJetMat.opacity = 0.48 + 0.42 * collider.showerDensity;

    return {
      qSaddleAB: collider.qSaddleAB,
      overlap: collider.overlap,
      lambdaBoost: collider.lambdaBoost,
      jetMultiplicity: collider.jetMultiplicity,
      showerDensity: collider.showerDensity,
      rapidity: collider.rapidity
    };
  }

  function updateQTrace(qState, bridge) {
    const qLocal = qState.local.clone().normalize();
    const traceLocal = qLocal.clone();
    const prev = state.qTrace[state.qTrace.length - 1];
    const shouldPush = !prev || prev.distanceToSquared(traceLocal) > 5e-5;
    if (shouldPush) {
      state.qTrace.push(traceLocal);
      if (state.qTrace.length > MAX_Q_TRACE_POINTS) state.qTrace.shift();
    }
    const p0 = clamp01((1 + qLocal.z) * 0.5);
    const p1 = clamp01(1 - p0);
    const coherenceBit = bridge && bridge.decohere >= 0.5 ? "1" : "0";
    const saddleBit = qState.tTrack > qState.zTrack ? "1" : "0";
    state.qBinary = {
      zBit: p1 > p0 ? "1" : "0",
      coherenceBit,
      saddleBit,
      xyzBits: `${qLocal.x >= 0 ? 1 : 0}${qLocal.y >= 0 ? 1 : 0}${qLocal.z >= 0 ? 0 : 1}`,
      p0,
      p1,
      traceLocal: { x: traceLocal.x, y: traceLocal.y, z: traceLocal.z },
      qLocal: { x: qLocal.x, y: qLocal.y, z: qLocal.z }
    };
  }

  function projectTracePoint(v, radius, cx, cy) {
    const yaw = -0.58;
    const pitch = 0.46;
    const cyaw = Math.cos(yaw);
    const syaw = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    let x = v.x * cyaw - v.z * syaw;
    let z = v.x * syaw + v.z * cyaw;
    let y = v.y;
    const y2 = y * cp - z * sp;
    const z2 = y * sp + z * cp;
    const scale = 0.84 + 0.12 * (z2 + 1) * 0.5;
    return {
      x: cx + radius * x * scale,
      y: cy - radius * y2 * scale,
      z: z2
    };
  }

  function drawSu2TracePanel(qState) {
    if (!ui.su2Trace) return;
    const ctx = ui.su2Trace.getContext("2d");
    const W = ui.su2Trace.width;
    const H = ui.su2Trace.height;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const radius = Math.min(W, H) * 0.30;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(6,9,14,0.72)";
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(180,205,228,0.18)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius, radius * 0.36, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.stroke();

    if (state.qTrace.length > 1) {
      ctx.strokeStyle = "rgba(255,215,92,0.96)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      state.qTrace.forEach((p, index) => {
        const proj = projectTracePoint(p, radius, cx, cy);
        if (index === 0) ctx.moveTo(proj.x, proj.y);
        else ctx.lineTo(proj.x, proj.y);
      });
      ctx.stroke();
    }

    const tracePoint = new THREE.Vector3(
      state.qBinary.traceLocal.x,
      state.qBinary.traceLocal.y,
      state.qBinary.traceLocal.z
    );
    const qPoint = new THREE.Vector3(
      state.qBinary.qLocal.x,
      state.qBinary.qLocal.y,
      state.qBinary.qLocal.z
    );
    const traceProj = projectTracePoint(tracePoint, radius, cx, cy);
    const qProj = projectTracePoint(qPoint, radius, cx, cy);
    ctx.fillStyle = "#ffd75c";
    ctx.beginPath();
    ctx.arc(traceProj.x, traceProj.y, 5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#bfe6ff";
    ctx.beginPath();
    ctx.arc(qProj.x, qProj.y, 3.2, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "rgba(228,237,247,0.88)";
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("+z", cx - 8, cy - radius - 10);
    ctx.fillText("-z", cx - 8, cy + radius + 18);
    ctx.fillText("+x", cx + radius + 10, cy + 4);
    ctx.fillText("-x", cx - radius - 24, cy + 4);

    if (ui.su2Binary) {
      ui.su2Binary.textContent =
        `zBit=${state.qBinary.zBit}  coherenceBit=${state.qBinary.coherenceBit}  saddleBit=${state.qBinary.saddleBit}\n` +
        `octant=${state.qBinary.xyzBits}  p(|0>)=${state.qBinary.p0.toFixed(4)}  p(|1>)=${state.qBinary.p1.toFixed(4)}\n` +
        `trace=(${tracePoint.x.toFixed(3)}, ${tracePoint.y.toFixed(3)}, ${tracePoint.z.toFixed(3)})  Q=(${qPoint.x.toFixed(3)}, ${qPoint.y.toFixed(3)}, ${qPoint.z.toFixed(3)})`;
    }
  }

  function updateU1Shell(hairStats, electronStats, tVisS, bridge) {
    if (state.element && state.element.isOQE) {
      u1ShellGroup.visible = false;
      return;
    }
    if (!colliderGaugeVisible()) {
      u1ShellGroup.visible = false;
      return;
    }
    const density = env.u1On
      ? clamp01(
        0.12 +
        0.38 * state.elementDerived.chargeDensity +
        0.24 * electronStats.spread +
        0.26 * bridge.attract
      )
      : 0;
    const breath = state.elementDerived.cloudBreath * (1 - 0.55 * bridge.decohere);
    const scale = Math.max(
      0.92,
      state.elementDerived.cloudRadius + 0.06 - 0.12 * bridge.attract + breath * Math.sin(0.7 * tVisS)
    );
    u1ShellGroup.visible = env.u1On && !env.e8OverlayOnly;
    u1ShellGroup.scale.setScalar(scale);
    u1Shell.visible = u1ShellGroup.visible;
    u1ShellWire.visible = u1ShellGroup.visible;
    const neutralMix = clamp01(0.22 + 0.42 * hairStats.cancel + 0.30 * bridge.attract);
    const screenWhite = clamp01(0.20 + 0.45 * bridge.screen);
    const r = lerp(hairStats.rgb.r, 1, neutralMix);
    const g = lerp(hairStats.rgb.g, 1, neutralMix);
    const b = lerp(hairStats.rgb.b, 1, neutralMix);
    u1Shell.material.color.setRGB(
      lerp(0.05 * r, 0.16, screenWhite),
      lerp(0.07 * g, 0.18, screenWhite),
      lerp(0.11 * b, 0.22, screenWhite)
    );
    u1Shell.material.emissive.setRGB(
      lerp(0.24 * r, 0.60, bridge.attract + 0.20 * state.higgsPerturb),
      lerp(0.24 * g, 0.62, bridge.attract + 0.20 * state.higgsPerturb),
      lerp(0.32 * b, 0.70, bridge.attract + 0.20 * state.higgsPerturb)
    );
    u1Shell.material.opacity = clamp(0.04 + 0.12 * density + 0.08 * bridge.screen, 0.04, 0.28);
    u1Shell.material.emissiveIntensity = clamp(0.10 + 0.70 * bridge.attract + 0.30 * state.higgsPerturb, 0.10, 1.40);
    u1ShellWire.material.opacity = clamp(0.05 + 0.20 * density + 0.08 * bridge.screen, 0.05, 0.30);
  }

  function updateElectrons(dtVisS, lam, Q, tVisS, benchA, bridge) {
    if (state.element && state.element.isOQE) {
      if (electrons) electrons.visible = false;
      if (electronClouds) electronClouds.visible = false;
      electronCoreMeshes.forEach(mesh => { mesh.visible = false; });
      electronHaloMeshes.forEach(mesh => { mesh.visible = false; });
      return {
        spread: 0,
        orbitFlux: 0,
        cluster: 0,
        effectiveMassGeV: 0,
        massFraction: 0,
        yukawa: 0,
        leptonActivation: 0,
        latentLeptonPotential: 0,
        visibleLeptonCoupling: 0
      };
    }
    const measurementView = state.running ? 0 : 1;
    const alphaProfile = fineStructureProfile(lam);
    const electronMassState = effectiveMassState({ sector: "lepton", massGeV: PARTICLE_REST_GEV.electron }, lam);
    const electronMassScale = 0.24 + 0.76 * electronMassState.emergenceFrac;
    const electronSizeScale = uiSizeMultiplier(env.uiElectronSize);
    const electronVisibleGate = alphaProfile.visible * electronMassState.visibleFrac;
    const electronGlowScale = bloomFactor() * uiGlowMultiplier(env.uiElectronGlow) * alphaProfile.emLike * (0.18 + 0.82 * electronMassState.visibleFrac);
    const electronOpacityScale = uiOpacityMultiplier(env.uiElectronOpacity);
    if (env.uiMode === "collider") {
      if (electrons) electrons.visible = false;
      if (electronClouds) electronClouds.visible = false;
      electronCoreMeshes.forEach(mesh => { mesh.visible = false; });
      electronHaloMeshes.forEach(mesh => { mesh.visible = false; });
      return {
        spread: 0,
        orbitFlux: 0,
        cluster: 0,
        effectiveMassGeV: 0,
        massFraction: 0,
        yukawa: electronMassState.yukawa,
        leptonActivation: 0,
        latentLeptonPotential: 0,
        visibleLeptonCoupling: 0
      };
    }
    if (!electrons || !env.u1On || env.eN <= 0) {
      if (electrons) electrons.visible = false;
      if (electronClouds) electronClouds.visible = false;
      electronCoreMeshes.forEach(mesh => { mesh.visible = false; });
      electronHaloMeshes.forEach(mesh => { mesh.visible = false; });
      return {
        spread: 0,
        orbitFlux: 0,
        cluster: 0,
        effectiveMassGeV: 0,
        massFraction: 0,
        yukawa: electronMassState.yukawa,
        leptonActivation: 0,
        latentLeptonPotential: 0,
        visibleLeptonCoupling: 0
      };
    }

    electrons.visible = false;
    electronClouds.visible = false;

    const confAxis = state.confinementDirLocal.clone().normalize();
    const pointerLocal = getPointerLocalDir();
    const orbitAxis = confAxis.clone().lerp(pointerLocal, 0.18 + 0.18 * (1 - bridge.decohere)).normalize();
    const N = env.eN;
    const normals = electronState.map(e => e.normal.clone());
    let sumDir = new THREE.Vector3();
    let orbitFlux = 0;

    for (let i = 0; i < N; i += 1) {
      const e = electronState[i];
      const n = e.normal.clone();
      const shellFactor = 1 + 0.16 * e.shell;
      const noiseTheta = tVisS * (0.55 + 0.16 * e.shell) + e.noiseSeed;
      const noise = new THREE.Vector3(
        Math.sin(noiseTheta * 1.07),
        Math.cos(noiseTheta * 0.91),
        Math.sin(noiseTheta * 0.73)
      );
      noise.addScaledVector(n, -noise.dot(n));
      if (noise.lengthSq() > EPS) noise.normalize();
      noise.multiplyScalar(env.cloudNoise * (0.08 + 0.22 * (1 - bridge.decohere)) * (1.06 - 0.32 * alphaProfile.regulation));

      const rep = new THREE.Vector3(0, 0, 0);
      for (let j = 0; j < N; j += 1) {
        if (j === i) continue;
        const nj = normals[j];
        const angle = safeAcos(clamp(n.dot(nj), -1, 1));
        if (angle > 0.95) continue;
        const away = tangentToward(n, nj).multiplyScalar(-1);
        rep.addScaledVector(away, env.eRepel / (0.12 + angle * angle * 8));
      }

      const qcdPrecession = tangentSwirl(n, confAxis).multiplyScalar(
        (0.12 + 0.18 * env.orbitMix) * (0.35 + 0.65 * bridge.confine) * shellFactor
      );
      const qedPrecession = tangentSwirl(n, orbitAxis).multiplyScalar(
        (0.06 + 0.18 * bridge.attract) * (0.35 + 0.65 * env.orbitMix)
      );
      const shellShear = tangentToward(n, orbitAxis).multiplyScalar(
        0.018 * bridge.attract * (1 - 0.55 * bridge.decohere)
      );
      const poleDot = Math.abs(clamp(n.dot(confAxis), -1, 1));
      const poleAvoid = tangentSwirl(n, confAxis).multiplyScalar(
        0.04 * smooth01((poleDot - 0.66) / 0.34) * (0.35 + 0.65 * bridge.attract)
      );
      const antiPole = tangentToward(n, confAxis).multiplyScalar(
        -0.06 * smooth01((poleDot - 0.72) / 0.28) * (0.45 + 0.55 * bridge.confine)
      );
      const tether = tangentToward(n, orbitAxis).multiplyScalar(0.014 * bridge.confine * (0.20 + 0.80 * lam));
      const fineStructureTether = tangentToward(n, orbitAxis).multiplyScalar(0.022 * alphaProfile.lock * (0.30 + 0.70 * bridge.attract));
      const dn = new THREE.Vector3()
        .add(qcdPrecession)
        .add(qedPrecession)
        .add(shellShear)
        .add(poleAvoid)
        .add(antiPole)
        .add(rep.multiplyScalar(0.035))
        .add(tether)
        .add(fineStructureTether)
        .add(noise);
      dn.addScaledVector(n, -dn.dot(n));
      const dnMag = dn.length();
      if (dnMag > EPS) {
        n.addScaledVector(
          dn.multiplyScalar(1 / dnMag),
          dtVisS * (0.12 + 0.08 * e.precession) / state.elementDerived.massScale
        ).normalize();
      }
      e.normal.copy(n);

      e.phase1 += dtVisS * TAU * e.freq1 * (0.35 + 0.65 * env.orbitMix) * (0.70 + 0.30 * lam) * (0.82 + 0.18 * alphaProfile.regulation);
      e.phase2 += dtVisS * TAU * (e.freq2 * (0.30 + 0.70 * bridge.decohere) + 0.02 * env.eRepel) * (0.86 + 0.14 * alphaProfile.regulation);

      const basis = orbitalBasis(n);
      const ampN = 0.22 + 0.10 * Math.sin(e.phase2);
      const modeMix = 0.18 + 0.14 * Math.cos(1.7 * e.phase2);
      const p = basis.u.clone().multiplyScalar(Math.cos(e.phase1))
        .addScaledVector(basis.v, Math.sin(e.phase1))
        .addScaledVector(n, ampN * Math.sin(e.phase2))
        .addScaledVector(basis.u, modeMix * Math.sin(1.618 * e.phase1 + 0.7 * e.phase2))
        .addScaledVector(basis.v, 0.16 * Math.cos(1.414 * e.phase1 - 0.6 * e.phase2))
        .normalize();

      const vel = p.clone().sub(e.lastDir);
      if (vel.lengthSq() > EPS) {
        orbitFlux += clamp01(0.5 + 0.5 * tangentSwirl(p, n).dot(vel.normalize()));
      } else {
        orbitFlux += 0.5;
      }
      e.lastDir.copy(p);
      e.dir.copy(p);

      const breathing = state.elementDerived.cloudBreath * Math.sin(tVisS * (0.7 + 0.07 * e.shell) + e.phase1);
      const wobble = 0.016 * Math.cos(tVisS * 1.2 + e.phase2);
      const shellContract = 1 - 0.10 * bridge.attract + 0.03 * clamp01(env.eRepel / (1 + env.eAttract + env.eRepel));
      const drawRadius = Math.max(0.92, e.baseRadius * shellContract + breathing * (1 - 0.40 * bridge.decohere) + wobble * (1 - 0.35 * bridge.attract));
      tmpPos.copy(p).multiplyScalar(drawRadius);
      tmpMat.makeTranslation(tmpPos.x, tmpPos.y, tmpPos.z);
      electrons.setMatrixAt(i, tmpMat);
      electronClouds.setMatrixAt(i, tmpMat);
      if (electronCoreMeshes[i]) {
        electronCoreMeshes[i].visible = true;
        electronCoreMeshes[i].position.copy(tmpPos);
      }
      if (electronHaloMeshes[i]) {
        electronHaloMeshes[i].visible = true;
        electronHaloMeshes[i].position.copy(tmpPos);
      }

      const flow = flowTangentField(p, lam, Q);
      const qcd = qcdColorFromState(p, benchA, lam);
      const w = colorWeightsFromBasin(p, confAxis, flow.basin, flow.Ah);
      const white = clamp01(
        0.10 * env.cancelGain * qcd.cancellation * (0.20 + 0.80 * w.wQCD) +
        0.16 * bridge.attract * (0.25 + 0.75 * w.wQED)
      ) * lerp(1.0, 0.16, measurementView);
      const ewHalo = new THREE.Color(0.82, 0.92, 1.0).lerp(
        new THREE.Color(qcd.r, qcd.g, qcd.b),
        0.04 + 0.12 * w.wQCD * (1 - 0.75 * bridge.attract)
      );
      const rCol = lerp(ewHalo.r, 1, white);
      const gCol = lerp(ewHalo.g, 1, white);
      const bCol = lerp(ewHalo.b, 1, white);
      const cloudColor = new THREE.Color(rCol, gCol, bCol);
      electronClouds.setColorAt(i, cloudColor);
      const coreColor = new THREE.Color(
        clamp01(0.92 * rCol + 0.08),
        clamp01(0.95 * gCol + 0.05),
        clamp01(0.98 * bCol + 0.02)
      );
      electrons.setColorAt(i, coreColor);
      if (electronHaloMeshes[i]) {
        electronHaloMeshes[i].visible = electronGlowScale > EPS && electronVisibleGate > EPS;
        electronHaloMeshes[i].material.color.copy(cloudColor);
        electronHaloMeshes[i].material.opacity = electronOpacityScale * electronVisibleGate * electronGlowScale * lerp(0.18 + 0.24 * bridge.attract, 0.12 + 0.12 * bridge.attract, measurementView);
        electronHaloMeshes[i].scale.setScalar(lerp(
          0.24 + 0.28 * (0.35 + 0.65 * bridge.attract) * (0.55 + 0.45 * electronGlowScale + 0.20 * alphaProfile.lock),
          0.14 + 0.08 * bridge.attract * (0.55 + 0.45 * electronGlowScale),
          measurementView
        ) * electronSizeScale * electronMassScale);
      }
      if (electronCoreMeshes[i]) {
        electronCoreMeshes[i].visible = electronOpacityScale > EPS && electronVisibleGate > 0.02;
        electronCoreMeshes[i].material.color.copy(coreColor);
        electronCoreMeshes[i].material.opacity = electronOpacityScale * (0.10 + 0.90 * electronVisibleGate);
        electronCoreMeshes[i].scale.setScalar(lerp(
          0.28 + 0.14 * (0.30 + 0.70 * bridge.attract + 0.20 * alphaProfile.lock),
          0.22 + 0.08 * bridge.attract,
          measurementView
        ) * electronSizeScale * electronMassScale);
      }

      sumDir.add(p);
    }

    for (let i = N; i < electronCoreMeshes.length; i += 1) {
      electronCoreMeshes[i].visible = false;
      electronHaloMeshes[i].visible = false;
    }

    electrons.instanceMatrix.needsUpdate = true;
    electronClouds.instanceMatrix.needsUpdate = true;
    electrons.instanceColor.needsUpdate = true;
    electronClouds.instanceColor.needsUpdate = true;

    const centroid = sumDir.multiplyScalar(1 / Math.max(1, N));
    const spread = clamp01(1 - centroid.length());
    const centroidAxis = centroid.lengthSq() > EPS ? centroid.clone().normalize() : confAxis;
    const pointerAlign = clamp01(0.5 + 0.5 * centroidAxis.dot(pointerLocal));
    const lambdaGate = smooth01(clamp01((lambdaMemoryDepth(lam) - 0.001) / 0.035));
    const emergenceGate = smooth01(clamp01((electronMassState.emergenceFrac - 0.01) / 0.10));
    const leptonGate = clamp01(Math.max(lambdaGate * emergenceGate, electronVisibleGate));
    const latentLeptonPotential = clamp01(
      leptonGate *
      (0.20 + 0.80 * electronMassState.visibleFrac) *
      (0.24 + 0.76 * alphaProfile.emLike) *
      (0.22 + 0.78 * (1 - bridge.decohere))
    );
    const visibleLeptonCoupling = clamp01(
      leptonGate *
      electronVisibleGate *
      (0.26 + 0.74 * alphaProfile.lock) *
      (0.24 + 0.76 * pointerAlign)
    );
    const leptonActivation = clamp01(
      leptonGate *
      (
        0.52 * visibleLeptonCoupling +
        0.28 * clamp01(orbitFlux / Math.max(1, N)) +
        0.20 * clamp01(1 - spread)
      )
    );
    return {
      spread,
      orbitFlux: clamp01(orbitFlux / Math.max(1, N)),
      cluster: clamp01(0.74 * centroid.length() + 0.26 * pointerAlign * bridge.decohere),
      effectiveMassGeV: electronMassState.effectiveMassGeV,
      massFraction: electronMassState.emergenceFrac,
      yukawa: electronMassState.yukawa,
      leptonActivation,
      latentLeptonPotential,
      visibleLeptonCoupling
    };
  }

  function updateClockVisuals(dtVisS, tVisS, lam, qState, bridge, clockStats, entClock) {
    const mode = env.clockVisualMode || "off";
    const active = env.clockOn && mode !== "off" && env.uiMode !== "collider";
    clockVisualGroup.visible = active;
    if (!active) {
      clockOuterOrbit.visible = false;
      clockInnerOrbit.visible = false;
      clockElectronOuter.visible = false;
      clockElectronInner.visible = false;
      clockPulseCore.visible = false;
      clockPulseHalo.visible = false;
      clockMirrorA.visible = false;
      clockMirrorB.visible = false;
      clockTransitionLine.visible = false;
      clockLightBeam.visible = false;
      return { mode, excitation: 0, collapse: 0, photonRelease: 0, tick: 0 };
    }

    const lambdaGate = luminousGateFromLambda(lam);
    const excitationBase = clamp01(
      (1 - lambdaGate) * (0.28 + 0.72 * (1 - bridge.attract)) +
      0.22 * (1 - clockStats.lock)
    );
    const collapse = clamp01(
      (0.20 + 0.80 * lambdaGate) *
      (0.22 + 0.78 * bridge.attract) *
      (0.18 + 0.82 * clockStats.lock)
    );
    const excitation = clamp01(mode === "light" ? 0.20 + 0.25 * (1 - clockStats.lock) : excitationBase * (mode === "rydberg" ? 1.18 : 1.0));
    const orbitAxis = state.confinementDirLocal.clone().lerp(qState.local, 0.35 + 0.25 * bridge.attract).normalize();
    const attractAxis = qState.local.clone().lerp(getPointerLocalDir(), 0.20 + 0.55 * qState.tTrack).normalize();
    const relativeAngle = qState.local.angleTo(state.clockLastRelativeLocal);
    const relativeMotion = state.running && dtVisS > EPS
      ? clamp01(relativeAngle / Math.max(0.02, dtVisS * 1.4))
      : 0;
    const lightAxis = Y_AXIS.clone().lerp(attractAxis, clamp01(relativeMotion * 0.75)).normalize();
    const basis = orbitalBasis(orbitAxis);
    const phase = TAU * (
      clockStats.atomicSeconds * (mode === "rydberg" ? 0.45 : 1.0) +
      0.03 * tVisS +
      0.5 * entClock.singletWeight
    );
    const outerRadius = mode === "rydberg" ? lerp(0.88, 1.22, excitation) : lerp(0.58, 0.84, excitation);
    const innerRadius = mode === "rydberg" ? lerp(0.18, 0.30, collapse) : lerp(0.20, 0.36, collapse);
    const outerPos = basis.u.clone().multiplyScalar(Math.cos(phase) * outerRadius)
      .addScaledVector(basis.v, Math.sin(phase) * outerRadius)
      .addScaledVector(orbitAxis, 0.06 * Math.sin(0.5 * phase) * excitation);
    const innerPos = basis.u.clone().multiplyScalar(Math.cos(phase + Math.PI * 0.38) * innerRadius)
      .addScaledVector(basis.v, Math.sin(phase + Math.PI * 0.38) * innerRadius)
      .addScaledVector(attractAxis, 0.05 * Math.sin(phase + entClock.bellPhase) * collapse);
    const centerPos = qState.local.clone().multiplyScalar(0.16 + 0.14 * qState.saddle);
    const k2Target = attractAxis.clone().multiplyScalar(mode === "light" ? 0.74 : 1.08);
    const tickIndex = Math.floor(clockStats.atomicSeconds + 1e-6);
    const releaseGate = clamp01(clockStats.tickVisibility * (0.35 + 0.65 * collapse) * (0.25 + 0.75 * entClock.concurrence));
    const shouldEmit =
      state.running &&
      mode !== "light" &&
      tickIndex !== state.clockLastTickIndex &&
      releaseGate > 0.12;

    if (shouldEmit) {
      state.clockLastTickIndex = tickIndex;
      state.clockPulseLife = 1;
      state.clockPulseStart.copy(outerPos);
      state.clockPulseMid.copy(centerPos);
      state.clockPulseEnd.copy(k2Target);
    }
    if (!state.running) {
      state.clockLastTickIndex = tickIndex;
    }
    if (mode !== "light") {
      state.clockPulseLife = Math.max(0, state.clockPulseLife - dtVisS * (mode === "rydberg" ? 0.85 : 1.15));
    }

    const orbitQuat = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, orbitAxis);
    clockOuterOrbit.quaternion.copy(orbitQuat).multiply(new THREE.Quaternion().setFromAxisAngle(orbitAxis, phase * 0.08));
    clockInnerOrbit.quaternion.copy(orbitQuat).multiply(new THREE.Quaternion().setFromAxisAngle(orbitAxis, -phase * 0.11));
    clockOuterOrbit.scale.setScalar(mode === "light" ? 0.001 : outerRadius / 0.82);
    clockInnerOrbit.scale.setScalar(mode === "light" ? 0.001 : innerRadius / 0.34);
    clockOuterOrbit.material.color.set(mode === "rydberg" ? 0xc7b4ff : 0xb9ecff);
    clockInnerOrbit.material.color.set(mode === "rydberg" ? 0xffd97f : 0xc2ffc4);
    clockOuterOrbit.material.opacity = mode === "light" ? 0 : 0.10 + 0.30 * excitation;
    clockInnerOrbit.material.opacity = mode === "light" ? 0 : 0.08 + 0.28 * collapse;
    clockOuterOrbit.visible = mode !== "light";
    clockInnerOrbit.visible = mode !== "light";

    clockElectronOuter.position.copy(outerPos);
    clockElectronInner.position.copy(innerPos);
    clockElectronOuter.scale.setScalar(mode === "rydberg" ? 1.22 : 1.0);
    clockElectronInner.scale.setScalar(0.85 + 0.25 * collapse);
    clockElectronOuter.material.color.set(mode === "rydberg" ? 0xe3ddff : 0xeaf6ff);
    clockElectronInner.material.color.set(mode === "rydberg" ? 0xfff6c8 : 0xf8fff2);
    clockElectronOuter.material.opacity = mode === "light" ? 0 : 0.12 + 0.88 * excitation;
    clockElectronInner.material.opacity = mode === "light" ? 0 : 0.06 + 0.90 * collapse;
    clockElectronOuter.visible = mode !== "light";
    clockElectronInner.visible = mode !== "light";

    const lightCenter = qState.local.clone().multiplyScalar(0.28 * clamp01(relativeMotion));
    const mirrorA = lightCenter.clone().addScaledVector(lightAxis, -0.72);
    const mirrorB = lightCenter.clone().addScaledVector(lightAxis, 0.72);
    clockMirrorA.position.copy(mirrorA);
    clockMirrorB.position.copy(mirrorB);
    clockMirrorA.visible = false;
    clockMirrorB.visible = false;
    setClockLineEndpoints(clockLightBeam, mirrorA, mirrorB);
    clockLightBeam.visible = mode === "light";
    clockLightBeam.material.opacity = mode === "light" ? 0.14 + 0.34 * clockStats.tickVisibility : 0;

    let pulsePos = centerPos;
    let photonRelease = state.clockPulseLife;
    if (mode === "light") {
      const bounce = 1 - Math.abs(2 * clockStats.tickPhase - 1);
      pulsePos = mirrorA.clone().lerp(mirrorB, bounce);
      photonRelease = clockStats.tickSignal;
      clockTransitionLine.visible = false;
      clockTransitionLine.material.opacity = 0;
    } else {
      const progress = clamp01(1 - state.clockPulseLife);
      if (progress <= 0.5) {
        pulsePos = state.clockPulseStart.clone().lerp(state.clockPulseMid, progress * 2);
      } else {
        pulsePos = state.clockPulseMid.clone().lerp(state.clockPulseEnd, (progress - 0.5) * 2);
      }
      clockTransitionLine.visible = state.clockPulseLife > 0.001;
      clockTransitionLine.material.opacity = 0.08 + 0.42 * state.clockPulseLife;
      setClockLineEndpoints(clockTransitionLine, state.clockPulseStart, pulsePos);
    }

    clockPulseCore.position.copy(pulsePos);
    clockPulseHalo.position.copy(pulsePos);
    clockPulseCore.visible = mode === "light" || state.clockPulseLife > 0.001;
    clockPulseHalo.visible = mode === "light" || state.clockPulseLife > 0.001;
    clockPulseCore.material.color.set(mode === "light" ? 0xb7efff : 0xffffff);
    clockPulseHalo.material.color.set(mode === "light" ? 0x9eeaff : 0xf7f4c7);
    clockPulseCore.material.opacity = clamp01(0.20 + 0.80 * photonRelease);
    clockPulseHalo.material.opacity = clamp01(0.08 + 0.44 * photonRelease);
    clockPulseCore.scale.setScalar(mode === "light" ? 0.95 + 0.35 * clockStats.tickSignal : 0.90 + 0.45 * photonRelease);
    clockPulseHalo.scale.setScalar(mode === "light" ? 1.00 + 0.55 * clockStats.tickSignal : 1.00 + 0.80 * photonRelease);
    if (state.running) {
      state.clockLastRelativeLocal.copy(qState.local).normalize();
    }

    return {
      mode,
      excitation,
      collapse,
      photonRelease,
      tick: clockStats.tickSignal,
      relativeMotion
    };
  }

  function standardModelColor(entry, bridge, hairStats, benchA) {
    if (entry.sector === "quark" || entry.sector === "antiquark" || entry.sector === "gluon") {
      return entry.sector === "quark"
        ? QUARK_COLOR_PALETTE[entry.colorKey]?.clone() || new THREE.Color(1, 1, 1)
        : entry.sector === "antiquark"
          ? ANTIQUARK_COLOR_PALETTE[entry.colorKey]?.clone() || new THREE.Color(1, 1, 1)
          : GLUON_COLOR_PALETTE[parseInt(entry.label.slice(1), 10) - 1]?.clone() || new THREE.Color(1, 1, 1);
    }
    if (entry.sector === "neutrino" || entry.sector === "antineutrino") {
      return new THREE.Color(
        0.88 + 0.10 * state.higgsPerturb,
        0.94 + 0.05 * bridge.attract,
        1.0
      );
    }
    if (entry.sector === "lepton" || entry.sector === "antilepton") {
      return entry.charge < 0
        ? new THREE.Color(0.96, 0.98, 1.0)
        : new THREE.Color(1.0, 0.97, 0.99);
    }
    if (entry.sector === "photon") return new THREE.Color(1.0, 1.0, 1.0);
    if (entry.sector === "weak") {
      if (entry.label === "W-") return new THREE.Color(0.30, 0.95, 1.0);
      if (entry.label === "W+") return new THREE.Color(1.0, 0.38, 0.88);
      return new THREE.Color(0.95, 0.98, 1.0);
    }
    if (entry.sector === "higgs") return new THREE.Color(0.94, 1.0, 0.70);
    return new THREE.Color(hairStats.rgb.r, hairStats.rgb.g, hairStats.rgb.b);
  }

  function setValenceCorePosition(out, entry, index, axis, basis, tVisS, bridge) {
    const nucleonCount = Math.max(1, (state.elementDerived?.protonCount || 0) + (state.elementDerived?.neutronCount || 0));
    const visibleNucleons = Math.min(48, nucleonCount);
    const packIndex = index % visibleNucleons;
    const packNorm = (packIndex + 0.5) / visibleNucleons;
    const packAngle = packIndex * Math.PI * (3 - Math.sqrt(5)) + 0.35 * entry.orbitPhase;
    const packRadius = (0.035 + 0.028 * Math.cbrt(nucleonCount)) * Math.sqrt(packNorm);
    const packAxial = (packNorm - 0.5) * (0.16 + 0.04 * Math.cbrt(nucleonCount));
    const colorPhase = entry.colorKey === "r" ? 0 : entry.colorKey === "g" ? TAU / 3 : entry.colorKey === "b" ? (2 * TAU) / 3 : 0;
    const subTheta = entry.orbitPhase + TAU * ((entry.sector === "gluon" ? 0.62 : 0.38) + 0.42 * bridge.confine) * tVisS + colorPhase;
    const subRadius = entry.sector === "gluon"
      ? 0.028 + 0.012 * Math.sin(tVisS * (0.9 + entry.orbitSeed) + index * 0.11)
      : (entry.flavor === "u" ? 0.018 : 0.022) * (0.82 + 0.48 * bridge.confine);
    out.copy(axis).multiplyScalar(packAxial);
    out.addScaledVector(basis.u, packRadius * Math.cos(packAngle));
    out.addScaledVector(basis.v, packRadius * Math.sin(packAngle));
    out.addScaledVector(basis.u, subRadius * Math.cos(subTheta));
    out.addScaledVector(basis.v, subRadius * Math.sin(subTheta));
    out.addScaledVector(axis, 0.012 * Math.sin(subTheta * 1.7 + index * 0.17));
    return out;
  }

  function updateStandardModelFieldCloud(tVisS, lam, bridge, hairStats, qState, benchA) {
    const measurementView = state.running ? 0 : 1;
    // Lambda fade-in: particles scale from 0→slider-value as λ rises through [0.05, 0.30].
    // Also applies 0.75 base size reduction (slider default stays as the visual "peak").
    const smLambdaFadeIn = smooth01(clamp01((state.lambdaNow - 0.05) / 0.25));
    const fieldSizeScale = uiSizeMultiplier(env.uiFieldSize) * 0.75 * smLambdaFadeIn;
    const alphaProfile = fineStructureProfile(lam);
    const photonState = photonReleaseState(lam, qState, bridge, alphaProfile);
    const lightResponse = atomicLightResponse(lam, qState, bridge, hairStats, alphaProfile, photonState);
    const preEmergenceGate = env.colliderOn
      ? 1
      : clamp01(Math.max(
        smooth01(clamp01((state.higgsVev - 0.05) / 0.16)),
        0.92 * lightResponse.openChannel,
        0.72 * lightResponse.luminance,
        0.58 * lightResponse.propagation
      ));
    const photonReleaseGate = clamp01(Math.max(
      lightResponse.openChannel,
      0.08 + 0.60 * lightResponse.luminance + 0.14 * lightResponse.propagation
    ));
    const fieldGlowScale = bloomFactor() * uiGlowMultiplier(env.uiFieldGlow) * photonReleaseGate;
    const fieldOpacityScale = uiOpacityMultiplier(env.uiFieldOpacity) * smLambdaFadeIn;
    // Physics gate: particles emerge only when λ carries enough energy — not just because simulation is running.
    const hasPhysicsEnergy = state.lambdaNow > 0.01 || state.higgsVev > 0.01;
    if (!colliderGaugeVisible() || !hasPhysicsEnergy || preEmergenceGate <= 0.001) {
      smCoreMesh.visible = false;
      smHaloMesh.visible = false;
      smCoreMeshes.forEach(mesh => { mesh.visible = false; });
      smHaloMeshes.forEach(mesh => { mesh.visible = false; });
      return {
        counts: { fermions: 0, bosons: 0, neutrinos: 0, quarks: 0, anti: 0 },
        meanActivity: 0,
        photonActivation: 0,
        leptonActivation: 0,
        latentLeptonPotential: 0,
        visibleLeptonCoupling: 0,
        photonRelease: 0,
        photonTunnel: 0,
        photonLeptonActivation: 0,
        higgsPhotonLepton: 0,
      lightChannel: 0,
      lightLuminance: 0,
      lightPropagation: 0,
      valenceMotion: 0,
      collisionRadiance: 0,
      fineStructureLock: 0,
      fineStructureDetune: 0,
      fineStructureVisible: 0,
      fineStructureEmLike: 0,
      effectiveMassMeanGeV: 0,
      massGenerationFraction: 0,
      yukawaMean: 0,
      darkWeight: 0,
      luminousWeight: 0,
      darkFraction: 0,
        luminousFraction: 1,
        gravSilentFraction: 0
      };
    }
    smCoreMesh.visible = false;
    smHaloMesh.visible = false;
    const fieldRegistry = state.fieldRegistry;
    const visibleQuarks = fieldRegistry.meta?.visibleQuarks || fieldRegistry.filter(entry => entry.sector === "quark").length;
    const quarkCrowdScale = clamp(14 / Math.sqrt(Math.max(1, visibleQuarks)), 0.18, 1.0);
    const coreFocusEnabled = !!env.valenceCoreFocus;
    const confAxis = state.confinementDirLocal.clone().normalize();
    const pointerAxis = qState.local.clone().normalize();
    const mixedAxis = confAxis.clone().lerp(pointerAxis, 0.42 + 0.18 * bridge.attract).normalize();
    const counts = {
      fermions: 0,
      bosons: 0,
      neutrinos: 0,
      quarks: 0,
      anti: 0
    };
    let activitySum = 0;
    let photonActiveWeight = 0;
    let photonWeight = 0;
    let leptonActiveWeight = 0;
    let leptonLatentWeight = 0;
    let leptonVisibleWeight = 0;
    let leptonWeight = 0;
    let darkWeight = 0;
    let luminousWeight = 0;
    let gravSilentWeight = 0;
    let registryWeight = 0;
    let massiveWeight = 0;
    let effectiveMassWeight = 0;
    let emergenceWeight = 0;
    let yukawaWeight = 0;
    let yukawaSampleWeight = 0;

    fieldRegistry.forEach((entry, index) => {
      // Bloom ON: photons are flash events — skip orbital render, accumulate weights only.
      // Bloom OFF: photons render as normal orbital particles at the electron shell.
      if (entry.sector === "photon" && env.bloomOn) {
        const act = smSectorActivation(entry, bridge, qState, lam);
        const sampleW = entry.sampleWeight || 1;
        photonActiveWeight += sampleW * clamp01(act);
        photonWeight += sampleW;
        luminousWeight += sampleW * clamp01(act);
        tmpScale.setScalar(0.0001);
        tmpMat.compose(tmpPos2.set(0, 0, 0), tmpQuat.identity(), tmpScale);
        smCoreMesh.setMatrixAt(index, tmpMat);
        smHaloMesh.setMatrixAt(index, tmpMat);
        tmpColor.setRGB(0, 0, 0);
        smCoreMesh.setColorAt(index, tmpColor);
        smHaloMesh.setColorAt(index, tmpColor);
        if (smCoreMeshes[index]) smCoreMeshes[index].visible = false;
        if (smHaloMeshes[index]) smHaloMeshes[index].visible = false;
        return;
      }

      const massState = effectiveMassState(entry, lam);
      const activation = smSectorActivation(entry, bridge, qState, lam);
      const photonVisualGate = entry.sector === "photon"
        ? clamp01(Math.max(
          lightResponse.openChannel,
          smooth01(clamp01(
            (0.20 * photonState.visible + 0.12 * photonState.tunnel + 0.18 * lightResponse.luminance + 0.16 * lightResponse.propagation + 0.10 * lightResponse.collisionRadiance + 0.10 * lightResponse.valenceMotion + 0.08 * qState.saddle + 0.04 * alphaProfile.lock - 0.08) / 0.22
          ))
        ))
        : 1;
      const displayActivation = entry.sector === "photon"
        ? clamp01(activation * (0.10 + 0.90 * photonVisualGate))
        : (entry.sector === "lepton" || entry.sector === "antilepton")
          ? clamp01(activation * (0.18 + 0.82 * alphaProfile.visible))
        : activation;
      const colorIndex = entry.colorKey === "r" ? 0 : entry.colorKey === "g" ? 1 : entry.colorKey === "b" ? 2 : 0;
      let axis = mixedAxis;
      if (entry.sector === "quark" || entry.sector === "antiquark" || entry.sector === "gluon") axis = confAxis;
      else if (entry.sector === "neutrino" || entry.sector === "antineutrino") axis = pointerAxis;

      const basis = orbitalBasis(axis);
      // Gluons are the mediating field — they don't pack into the valence nucleus.
      // Only quarks/antiquarks participate in the tight nuclear packing.
      const valenceCoreActive = coreFocusEnabled && (entry.sector === "quark" || entry.sector === "antiquark");
      if (valenceCoreActive) {
        setValenceCorePosition(tmpPos2, entry, index, axis, basis, tVisS, bridge);
      } else {
        const baseRadius =
          entry.sector === "quark" ? 0.18 + 0.04 * entry.generation + 0.025 * colorIndex :
          entry.sector === "antiquark" ? 0.34 + 0.04 * entry.generation + 0.025 * colorIndex :
          entry.sector === "gluon" ? 0.48 + 0.04 * (index % 4) :
          entry.sector === "photon" ? state.elementDerived.cloudRadius + 0.06 + 0.04 * entry.shellBand :
          entry.sector === "weak" || entry.sector === "higgs" ? 0.62 + 0.06 * entry.shellBand :
          entry.sector === "lepton" || entry.sector === "antilepton" ? state.elementDerived.cloudRadius + 0.10 + 0.05 * entry.generation :
          entry.sector === "neutrino" || entry.sector === "antineutrino" ? 1.24 + 0.08 * entry.generation :
          0.90 + 0.10 * entry.shellBand;
        const speed =
          entry.sector === "quark" || entry.sector === "antiquark" ? 0.18 + 0.18 * bridge.confine :
          entry.sector === "gluon" ? 0.34 + 0.26 * bridge.confine :
          entry.sector === "photon" ? 0.18 + 0.22 * bridge.attract :
          entry.sector === "weak" ? 0.22 + 0.18 * bridge.attract :
          entry.sector === "higgs" ? 0.12 :
          entry.sector === "neutrino" || entry.sector === "antineutrino" ? 0.11 + 0.07 * bridge.decohere :
          0.16 + 0.12 * bridge.attract;
        const theta = entry.orbitPhase + TAU * speed * tVisS + colorIndex * (TAU / 3);
        const radialPulse = 0.04 * Math.sin(tVisS * (0.5 + entry.orbitSeed) + entry.index * 0.13);
        const axialPulse = 0.08 * Math.cos(tVisS * (0.3 + 0.04 * entry.shellBand) + entry.index * 0.17);
        const radius = baseRadius + radialPulse;
        tmpPos2.copy(axis).multiplyScalar(axialPulse);
        tmpPos2.addScaledVector(basis.u, radius * Math.cos(theta));
        tmpPos2.addScaledVector(basis.v, radius * Math.sin(theta));
        tmpPos2.normalize().multiplyScalar(radius + 0.04 * axialPulse);
      }

      const activity =
        entry.sector === "quark" || entry.sector === "antiquark" ? bridge.confine :
        entry.sector === "gluon" ? clamp01(0.5 + 0.5 * bridge.confine) :
        entry.sector === "photon" ? bridge.attract :
        entry.sector === "weak" ? clamp01(0.5 * bridge.attract + 0.5 * bridge.decohere) :
        entry.sector === "higgs" ? clamp01(0.35 + 0.35 * state.psiAbs) :
        entry.sector === "neutrino" || entry.sector === "antineutrino" ? qState.saddle :
        bridge.attract;
      const size =
        entry.sector === "quark" || entry.sector === "antiquark"
          ? (valenceCoreActive ? (1.08 + 1.18 * activity) * Math.max(0.42, quarkCrowdScale * 1.6) : (0.78 + 0.86 * activity) * quarkCrowdScale)
          : entry.sector === "gluon"
            ? (valenceCoreActive ? 3.2 + 2.4 * activity : 2.8 + 2.2 * activity)
            : 0.78 + 0.62 * activity;
      const massScale = massState.massive ? (0.28 + 0.72 * massState.emergenceFrac) : 1;
      // Gluons: large semi-transparent field quanta (not point particles like quarks).
      const particleOpacityScale = entry.sector === "gluon"
        ? clamp(fieldOpacityScale * 0.32, 0, 1)
        : valenceCoreActive ? clamp(fieldOpacityScale * 1.55, 0, 1)
        : (entry.sector === "quark" || entry.sector === "antiquark") ? clamp(fieldOpacityScale * 0.85, 0, 1)
        : fieldOpacityScale;

      const isVisible = displayActivation > (
        valenceCoreActive
          ? 0.06
          : (entry.sector === "quark" || entry.sector === "antiquark" || entry.sector === "gluon")
            ? 0.04
            : 0.015
      );
      tmpScale.setScalar(size * massScale * (0.38 + 1.40 * displayActivation));
      tmpMat.compose(tmpPos2, tmpQuat.identity(), tmpScale);
      smCoreMesh.setMatrixAt(index, tmpMat);
      tmpScale.setScalar(size * massScale * (0.55 + 2.35 * displayActivation));
      tmpMat.compose(tmpPos2, tmpQuat.identity(), tmpScale);
      smHaloMesh.setMatrixAt(index, tmpMat);

      const color = standardModelColor(entry, bridge, hairStats, benchA);
      const coreColor = color.clone();
      // Nuclear particles (quarks/gluons) keep their palette color — reduce whitening so
      // gluon hot-pink/orange/purple stays visually distinct from quark red/green/blue.
      const haloWhiten = (entry.sector === "quark" || entry.sector === "antiquark" || entry.sector === "gluon")
        ? (0.04 + 0.08 * (1 - activation)) * lerp(1.0, 0.25, measurementView)
        : (0.08 + 0.18 * (1 - activation)) * lerp(1.0, 0.25, measurementView);
      const haloColor = color.clone().lerp(new THREE.Color(1, 1, 1), haloWhiten);
      const antiGlowBoost = entry.sector === "antiquark" ? 1.10 : 1.0;
      const coreOpacity = entry.sector === "antiquark" ? 0.85 : 1.0;
      const sectorGlowScale = (entry.sector === "photon"
        ? fieldGlowScale * (env.bloomOn ? (0.16 + 0.84 * photonVisualGate) : 0.10)
        : entry.sector === "gluon"
          ? fieldGlowScale * 2.8
          : fieldGlowScale) * (valenceCoreActive ? 1.35 : 1.0);
      smCoreMesh.setColorAt(index, coreColor);
      smHaloMesh.setColorAt(index, haloColor);
      if (smCoreMeshes[index]) {
        smCoreMeshes[index].visible = isVisible && particleOpacityScale > EPS;
        smCoreMeshes[index].position.copy(tmpPos2);
        smCoreMeshes[index].scale.setScalar(isVisible ? size * massScale * lerp(0.18 + 0.72 * displayActivation, 0.14 + 0.52 * displayActivation, measurementView) * fieldSizeScale : 0.001);
        smCoreMeshes[index].material.color.copy(coreColor);
        smCoreMeshes[index].material.opacity = isVisible ? coreOpacity * particleOpacityScale : 0;
      }
      if (smHaloMeshes[index]) {
        smHaloMeshes[index].visible = isVisible && sectorGlowScale > EPS;
        smHaloMeshes[index].position.copy(tmpPos2);
        smHaloMeshes[index].scale.setScalar(isVisible ? size * massScale * lerp(0.20 + 0.78 * displayActivation, 0.10 + 0.28 * displayActivation, measurementView) * fieldSizeScale : 0.001);
        smHaloMeshes[index].material.color.copy(haloColor);
        smHaloMeshes[index].material.opacity = isVisible
          ? antiGlowBoost * particleOpacityScale * sectorGlowScale * lerp(0.16 + 0.30 * displayActivation, 0.10 + 0.16 * displayActivation, measurementView)
          : 0;
      }

      const sampleWeight = entry.sampleWeight || 1;
      const integratedWeight = sampleWeight * displayActivation;
      const isLuminous =
        entry.sector === "photon" ||
        entry.sector === "lepton" ||
        entry.sector === "antilepton" ||
        Math.abs(entry.charge || 0) > EPS;
      const isDarkCandidate =
        activation > 0 &&
        entry.sector !== "photon" &&
        Math.abs(entry.charge || 0) <= EPS;
      activitySum += activity * displayActivation;
      registryWeight += integratedWeight;
      if (massState.massive) {
        massiveWeight += integratedWeight;
        effectiveMassWeight += integratedWeight * massState.effectiveMassGeV;
        emergenceWeight += integratedWeight * massState.emergenceFrac;
      }
      if (massState.yukawa > EPS) {
        yukawaWeight += integratedWeight * massState.yukawa;
        yukawaSampleWeight += integratedWeight;
      }
      if (isLuminous) luminousWeight += integratedWeight;
      if (isDarkCandidate) darkWeight += integratedWeight;
      if (entry.sector === "photon") {
        photonActiveWeight += integratedWeight;
        photonWeight += sampleWeight;
      }
      if (entry.sector === "lepton" || entry.sector === "antilepton") {
        leptonActiveWeight += integratedWeight;
        leptonLatentWeight += sampleWeight * activation;
        leptonVisibleWeight += sampleWeight * activation * alphaProfile.visible;
        leptonWeight += sampleWeight;
      }
      if (entry.charge === 0 && entry.sector !== "photon") {
        gravSilentWeight += integratedWeight;
      }
      if (entry.family === "boson" || entry.family === "scalar") counts.bosons += 1;
      else counts.fermions += 1;
      if (entry.sector === "neutrino" || entry.sector === "antineutrino") counts.neutrinos += 1;
      if (entry.sector === "quark") counts.quarks += 1;
      if (entry.sector.includes("anti")) counts.anti += 1;
    });

    for (let index = fieldRegistry.length; index < smCoreMeshes.length; index += 1) {
      if (smCoreMeshes[index]) smCoreMeshes[index].visible = false;
      if (smHaloMeshes[index]) smHaloMeshes[index].visible = false;
    }

    smCoreMesh.material.opacity = fieldOpacityScale;
    smHaloMesh.material.opacity = fieldGlowScale * (0.20 + 0.26 * lightResponse.propagation + 0.24 * lightResponse.luminance + 0.18 * clamp01(state.higgsPerturb));
    smCoreMesh.instanceMatrix.needsUpdate = true;
    smHaloMesh.instanceMatrix.needsUpdate = true;
    smCoreMesh.instanceColor.needsUpdate = true;
    smHaloMesh.instanceColor.needsUpdate = true;

    const photonActivation = photonActiveWeight / Math.max(EPS, photonWeight);
    const leptonActivation = leptonActiveWeight / Math.max(EPS, leptonWeight);
    const latentLeptonPotential = leptonLatentWeight / Math.max(EPS, leptonWeight);
    const visibleLeptonCoupling = leptonVisibleWeight / Math.max(EPS, leptonWeight);
    const photonLeptonActivation = (photonActiveWeight + leptonActiveWeight) / Math.max(EPS, photonWeight + leptonWeight);
    const higgsPhotonLepton = clamp01(state.higgsPerturb * photonLeptonActivation);
    const darkWeighted = darkWeight * clamp01(1 - photonLeptonActivation);
    const luminousWeighted = luminousWeight;
    const darkNorm = Math.max(EPS, darkWeighted + luminousWeighted);
    const darkFraction = darkWeighted / darkNorm;
    const luminousFraction = luminousWeighted / darkNorm;
    const gravSilentFraction = gravSilentWeight / Math.max(EPS, registryWeight);
    const effectiveMassMeanGeV = effectiveMassWeight / Math.max(EPS, massiveWeight);
    const massGenerationFraction = emergenceWeight / Math.max(EPS, massiveWeight);
    const yukawaMean = yukawaWeight / Math.max(EPS, yukawaSampleWeight);

    return {
      counts,
      meanActivity: activitySum / Math.max(1, fieldRegistry.length),
      photonActivation,
      leptonActivation,
      latentLeptonPotential,
      visibleLeptonCoupling,
      photonRelease: photonState.release,
      photonTunnel: photonState.tunnel,
      photonLeptonActivation,
      higgsPhotonLepton,
      lightChannel: lightResponse.openChannel,
      lightLuminance: lightResponse.luminance,
      lightPropagation: lightResponse.propagation,
      valenceMotion: lightResponse.valenceMotion,
      collisionRadiance: lightResponse.collisionRadiance,
      fineStructureLock: alphaProfile.lock,
      fineStructureDetune: alphaProfile.detune,
      fineStructureVisible: alphaProfile.visible,
      fineStructureEmLike: alphaProfile.emLike,
      effectiveMassMeanGeV,
      massGenerationFraction,
      yukawaMean,
      darkWeight: darkWeighted,
      luminousWeight: luminousWeighted,
      darkFraction,
      luminousFraction,
      gravSilentFraction
    };
  }

  function updateHairFlux(lam, Q, benchA, bridge) {
    const measurementView = state.running ? 0 : 1;
    const hairOpacityScale = uiOpacityMultiplier(env.uiHairOpacity);
    const _beField = state.pythonE8?.field;
    const effConfine = clamp01((_beField?.source === 'backend'
      ? clamp01(_beField.confine_pressure)
      : bridge.confine) * finiteOr(env.hairConfineGain, 1.0));
    const effScreen = clamp01((_beField?.source === 'backend'
      ? clamp01(_beField.screening)
      : bridge.attract) * finiteOr(env.hairScreenGain, 1.0));
    // Physics gate: same ground-state rule as SM particles
    const hasPhysicsEnergy = state.running || state.higgsVev > 0.01 || state.lambdaNow > 0.01;
    if (!colliderGaugeVisible() || !hasPhysicsEnergy) {
      hairMesh.visible = false;
      hairLines.visible = false;
      return {
        minMag: 0,
        minP: state.confinementDirLocal.clone(),
        conf: effConfine,
        cancel: 0,
        rgb: { r: 0.86, g: 0.80, b: 0.98 }
      };
    }
    // Lambda drive: scale opacity with lambda — ramps up from 0 at λ=0 to 1 at symmetry break
    const E8_SYMBREAK = 0.298;
    const hairLambdaGate = smooth01(clamp01(lam / E8_SYMBREAK));
    const hairLambdaDriveFrac = clamp01(finiteOr(env.uiHairLambdaDrive, 70) / 100);
    const effectiveOpacity = hairOpacityScale * lerp(1.0, hairLambdaGate, hairLambdaDriveFrac);
    hairMesh.visible = false;
    hairLines.visible = env.hairOn && effectiveOpacity > EPS;
    hairLineMat.opacity = 0.96 * effectiveOpacity;
    let minMag = Infinity;
    let minP = new THREE.Vector3(0, 0, 1);
    const Ah = 0.25 + 0.75 * AOfLam(lam);
    const whiteRad = env.whiteRad > 1e-6 ? 1 / (env.whiteRad * env.whiteRad) : 0;
    let confSum = 0;
    let cancelSum = 0;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;

    for (let i = 0; i < HAIR_N; i += 1) {
      const p = hairPts[i];
      const vHair = env.hairOn ? hairyTangentField(p, state.u1Phase).multiplyScalar(env.hairGain * Ah) : new THREE.Vector3();
      const vPol = env.hairOn ? polarityTangent(p, env.polGain * (0.35 + 0.65 * Ah)) : new THREE.Vector3();
      const vDef = vHair.clone().add(vPol);
      const defMag = vDef.length();
      if (defMag < minMag) {
        minMag = defMag;
        minP = p.clone();
      }
    }

    for (let i = 0; i < HAIR_N; i += 1) {
      const p = hairPts[i];
      const flow = flowTangentField(p, lam, Q);
      const v = flow.v;
      const mag = v.length();
      const dir = mag > EPS ? v.clone().normalize() : tangentSwirl(p, minP).normalize();
      tmpQuat.setFromUnitVectors(Y_AXIS, dir);
      const weights = colorWeightsFromBasin(p, minP, flow.basin, flow.Ah);
      const confine = clamp01(
        effConfine *
        (0.35 + 0.65 * weights.wQCD) *
        (0.30 + 0.70 * weights.confNear)
      );
      const screen = clamp01(effScreen * (0.25 + 0.75 * weights.wQED));
      const qcd = qcdColorFromState(p, benchA, lam);
      const cancel = clamp01(qcd.cancellation * env.cancelGain * (0.25 + 0.75 * effScreen));
      const maxC = Math.max(qcd.r, qcd.g, qcd.b, 1e-6);
      const rgbNorm = {
        r: qcd.r / maxC,
        g: qcd.g / maxC,
        b: qcd.b / maxC
      };
      const baseLen = (0.08 + 0.48 * Math.tanh(1.12 * mag) * (0.45 + 0.55 * env.eps)) *
        (0.68 + 0.82 * confine) *
        (1 - 0.40 * cancel) *
        (1 - 0.18 * screen) *
        clamp01(finiteOr(env.uiHairLength, 100) / 100);
      tmpScale.set(1, clamp(baseLen / 0.18, 0.55, 4.2), 1);
      tmpPos.copy(p).multiplyScalar(1.006 + baseLen * 0.45);
      tmpMat.compose(tmpPos, tmpQuat, tmpScale);
      hairMesh.setMatrixAt(i, tmpMat);

      let bleachByElectron = 0;
      if (env.u1On && env.eN > 0 && whiteRad > 0) {
        for (let j = 0; j < env.eN; j += 1) {
          const d = 1 - clamp(p.dot(electronState[j].dir), -1, 1);
          const w = Math.exp(-d * d * whiteRad * 6);
          if (w > bleachByElectron) bleachByElectron = w;
        }
      }
      const lamDepth = lambdaMemoryDepth(lam);
      const white = clamp01(
        (0.05 * cancel +
        0.04 * screen +
        0.05 * bleachByElectron) *
        (0.50 + 0.50 * lamDepth)
      ) * lerp(1.0, 0.20, measurementView);
      const vivid = (0.95 + 1.85 * confine + 0.55 * (1 - lamDepth) + 0.25 * flow.basin.hyperRatio) *
        clamp(finiteOr(env.uiHairGlow, 100) / 100 * finiteOr(env.hairVividGain, 1.0), 0, 8);
      const r = lerp(clamp01(rgbNorm.r * vivid), 1, white);
      const g = lerp(clamp01(rgbNorm.g * vivid), 1, white);
      const b = lerp(clamp01(rgbNorm.b * vivid), 1, white);
      hairMesh.setColorAt(i, new THREE.Color(r, g, b));
      const lineStart = p.clone().multiplyScalar(1.002);
      const lineEnd = p.clone().multiplyScalar(1.002).addScaledVector(dir, baseLen * 1.85);
      const baseIndex = i * 6;
      hairLinePositions[baseIndex + 0] = lineStart.x;
      hairLinePositions[baseIndex + 1] = lineStart.y;
      hairLinePositions[baseIndex + 2] = lineStart.z;
      hairLinePositions[baseIndex + 3] = lineEnd.x;
      hairLinePositions[baseIndex + 4] = lineEnd.y;
      hairLinePositions[baseIndex + 5] = lineEnd.z;
      hairLineColors[baseIndex + 0] = clamp01(r * 0.75);
      hairLineColors[baseIndex + 1] = clamp01(g * 0.75);
      hairLineColors[baseIndex + 2] = clamp01(b * 0.75);
      hairLineColors[baseIndex + 3] = clamp01(r);
      hairLineColors[baseIndex + 4] = clamp01(g);
      hairLineColors[baseIndex + 5] = clamp01(b);
      confSum += confine;
      cancelSum += cancel;
      rSum += r;
      gSum += g;
      bSum += b;
    }

    hairMesh.instanceMatrix.needsUpdate = true;
    hairMesh.instanceColor.needsUpdate = true;
    hairLineGeom.attributes.position.needsUpdate = true;
    hairLineGeom.attributes.color.needsUpdate = true;
    bald.position.copy(minP.clone().multiplyScalar(1.02));
    state.confinementDirLocal.copy(minP);
    const invN = 1 / HAIR_N;
    return {
      minMag,
      minP,
      conf: confSum * invN,
      cancel: cancelSum * invN,
      rgb: {
        r: rSum * invN,
        g: gSum * invN,
        b: bSum * invN
      }
    };
  }

  function updatePoles(hairStats, benchA, tVisS, bridge) {
    if (!SHOW_POLE_MARKERS) return;
    const qcd = qcdColorFromState(getPointerLocalDir(), benchA, lambdaOfTime());
    const pulse = 0.82 + 0.18 * Math.sin(tVisS * 2.8);
    const activeAxis = state.pointerLocked
      ? state.pointerLocalLocked
      : state.basinTransfer > 0.05
        ? state.basinTargetLocal
        : state.qLocal;
    const qcdColor = new THREE.Color(qcd.r, qcd.g, qcd.b);
    const poles = [
      { mesh: poleN, axis: AX_0, weight: bridge.confine, mix: 0.18 },
      { mesh: poleS, axis: AX_1, weight: bridge.confine, mix: 0.18 },
      { mesh: poleYp, axis: AX_I, weight: 0.55 * bridge.confine + 0.45 * bridge.attract, mix: 0.12 },
      { mesh: poleYm, axis: AX_MI, weight: 0.55 * bridge.confine + 0.45 * bridge.attract, mix: 0.12 },
      { mesh: attP, axis: AX_P, weight: bridge.attract + 0.35 * state.higgsPerturb, mix: 0.08 },
      { mesh: attM, axis: AX_M, weight: bridge.attract + 0.35 * state.higgsPerturb, mix: 0.08 }
    ];

    poles.forEach(({ mesh, axis, weight, mix }) => {
      const base = mesh.userData.baseColor.clone();
      const align = clamp01(0.5 + 0.5 * axis.dot(activeAxis));
      const highlight = smooth01(align);
      const emissive = base.lerp(qcdColor, mix + 0.20 * weight);
      mesh.material.emissive.copy(emissive);
      mesh.material.emissiveIntensity = pulse * (0.35 + 0.85 * weight + 1.25 * highlight + 0.35 * state.basinTransfer);
      mesh.scale.setScalar(1 + 0.22 * highlight + 0.12 * state.basinTransfer);
      mesh.userData.glowSprite.material.opacity = 0.12 + 0.18 * weight + 0.36 * highlight;
      mesh.userData.glowSprite.material.color.copy(mesh.userData.baseColor);
    });
  }

  function updateSphereAppearance(bridge, hairStats, qState, smStats, colliderStats, benchA) {
    const showSphere = !env.e8OverlayOnly;
    const qcd = qcdColorFromState(getPointerLocalDir(), benchA, lambdaOfTime());
    const screen = clamp01(bridge.screen);
    const confine = clamp01(bridge.confine);
    const attract = clamp01(bridge.attract);
    const photonActivation = clamp01(smStats?.photonActivation || 0);
    const photonRelease = clamp01(smStats?.photonRelease || 0);
    const photonTunnel = clamp01(smStats?.photonTunnel || 0);
    const lightChannel = clamp01(smStats?.lightChannel || 0);
    const lightLuminance = clamp01(smStats?.lightLuminance || 0);
    const lightPropagation = clamp01(smStats?.lightPropagation || 0);
    const valenceMotion = clamp01(smStats?.valenceMotion || (0.5 * clamp01(qState.tTrack) + 0.5 * clamp01(qState.saddle)));
    const collisionRadiance = clamp01(smStats?.collisionRadiance || (env.colliderOn ? (0.55 * clamp01(colliderStats?.overlap || 0) + 0.45 * clamp01(colliderStats?.lambdaBoost ? colliderStats.lambdaBoost / 1.8 : 0)) : 0));
    const shellOpacity = clamp(0.08 + 0.10 * confine + 0.08 * attract + 0.06 * screen + 0.10 * lightPropagation, 0.08, 0.48);
    const wireOpacity = clamp(0.06 + 0.08 * confine + 0.06 * hairStats.cancel + 0.10 * lightLuminance, 0.06, 0.34);
    sphere.visible = showSphere;
    sphere.material.color.setRGB(
      lerp(0.06, 0.12 + 0.18 * qcd.r, 0.55),
      lerp(0.09, 0.16 + 0.18 * qcd.g, 0.55),
      lerp(0.12, 0.22 + 0.18 * qcd.b, 0.55)
    );
    sphere.material.emissive.setRGB(
      (0.06 + 0.18 * photonActivation + 0.16 * lightChannel + 0.14 * lightLuminance) * qcd.r,
      (0.08 + 0.22 * photonRelease + 0.16 * lightChannel + 0.18 * lightPropagation) * qcd.g,
      (0.12 + 0.18 * photonTunnel + 0.14 * lightChannel + 0.16 * collisionRadiance) * qcd.b
    );
    sphere.material.opacity = showSphere ? shellOpacity : 0;
    sphere.material.emissiveIntensity = showSphere
      ? clamp(
        0.08 +
        0.16 * attract +
        0.12 * state.higgsPerturb +
        0.22 * lightChannel +
        0.24 * photonActivation +
        0.18 * photonRelease +
        0.12 * photonTunnel +
        0.12 * valenceMotion +
        0.18 * collisionRadiance +
        0.18 * lightLuminance,
        0.08,
        1.40
      )
      : 0;
    sphereWire.visible = showSphere;
    sphereWire.material.opacity = showSphere ? wireOpacity : 0;
  }

  function stepDynamics(dtPhysS, lam, Q) {
    const hol = updateBundleHolonomyFromPointer();
    state.bathPhase = wrapPi(state.bathPhase + omegaScaleRadPerS(env) * dtPhysS);
    const dtPhysPs = dtPhysS * 1e12;
    state.basinTransfer = Math.max(0, state.basinTransfer - 0.14 * dtPhysPs);
    const pointerLocal = getVisualPointerLocalDir();
    const omegaLocal = totalOmegaLocalPhys(pointerLocal, lam, Q);
    const omegaWorld = omegaLocal.clone().applyQuaternion(sphereGroup.quaternion).multiplyScalar(-1);
    capOmegaForRender(omegaWorld, dtPhysS, 0.35);
    sphereGroup.quaternion.premultiply(quatFromOmega(omegaWorld, dtPhysS));
    return hol;
  }

  function plotSeries(canvas, seriesList, yMin, yMax, colors = PLOT_SERIES_COLORS) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(6,9,14,0.72)";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(228,237,247,0.08)";
    ctx.lineWidth = 1;
    for (let k = 1; k <= 4; k += 1) {
      const y = (H * k) / 5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let s = 0; s < seriesList.length; s += 1) {
      const arr = seriesList[s].map(v => finiteOr(v, yMin));
      const n = arr.length;
      if (n === 1) {
        const u = clamp01((finiteOr(arr[0], yMin) - yMin) / Math.max(EPS, yMax - yMin));
        const y = 8 + (H - 16) * (1 - u);
        ctx.fillStyle = colors[s % colors.length];
        ctx.beginPath();
        ctx.arc(W - 12, y, 4, 0, TAU);
        ctx.fill();
        continue;
      }
      if (n < 2) continue;
      ctx.strokeStyle = colors[s % colors.length];
      ctx.lineWidth = 2;
      ctx.beginPath();
      let lastX = 8;
      let lastY = H - 8;
      for (let i = 0; i < n; i += 1) {
        const x = 8 + (W - 16) * (i / (n - 1));
        const y = 8 + (H - 16) * (1 - clamp01((finiteOr(arr[i], yMin) - yMin) / Math.max(EPS, yMax - yMin)));
        lastX = x;
        lastY = y;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = colors[s % colors.length];
      ctx.beginPath();
      ctx.arc(lastX, lastY, 3, 0, TAU);
      ctx.fill();
    }
  }

  const renderCtx = ui.renderPreview.getContext("2d");
  const scratch = document.createElement("canvas");
  scratch.width = ui.renderPreview.width;
  scratch.height = ui.renderPreview.height;
  const scratchCtx = scratch.getContext("2d", { willReadFrequently: true });
  const captureImageCache = new Map();

  function updateRenderStatus(label) {
    ui.renderStatus.textContent = label;
  }

  function drawCaptureFrame(index) {
    const frame = state.capture.frames[index];
    if (!frame) return;
    state.capture.previewIndex = index;
    if (frame.src) {
      let img = captureImageCache.get(frame.src);
      if (!img) {
        img = new Image();
        img.src = frame.src;
        captureImageCache.set(frame.src, img);
      }
      if (img.complete) {
        renderCtx.clearRect(0, 0, ui.renderPreview.width, ui.renderPreview.height);
        renderCtx.drawImage(img, 0, 0, ui.renderPreview.width, ui.renderPreview.height);
      } else {
        img.onload = () => {
          if (state.capture.frames[state.capture.previewIndex] === frame) {
            renderCtx.clearRect(0, 0, ui.renderPreview.width, ui.renderPreview.height);
            renderCtx.drawImage(img, 0, 0, ui.renderPreview.width, ui.renderPreview.height);
          }
        };
      }
    } else if (frame.imageData) {
      renderCtx.putImageData(frame.imageData, 0, 0);
    }
    ui.renderFrame.textContent = `${index + 1} / ${state.capture.frames.length}`;
    ui.renderMetrics.textContent =
      `q=${frame.metrics.q.toFixed(2)} z=${frame.metrics.qZ.toFixed(2)} t=${frame.metrics.qT.toFixed(2)} LQ=${frame.metrics.lambdaQ.toFixed(2)} l8=${frame.metrics.a8.toFixed(2)}`;
  }

  function refreshCapturePreview() {
    if (state.capture.frames.length > 0) {
      const index = clamp(Math.round(finiteOr(state.capture.previewIndex, 0)), 0, state.capture.frames.length - 1);
      drawCaptureFrame(index);
      return;
    }
    renderCtx.clearRect(0, 0, ui.renderPreview.width, ui.renderPreview.height);
    if (renderer && renderer.domElement) {
      renderCtx.drawImage(renderer.domElement, 0, 0, ui.renderPreview.width, ui.renderPreview.height);
    }
  }

  window.__seedRefreshCapturePreview = refreshCapturePreview;

  function startCapture() {
    state.capture.active = true;
    state.capture.elapsed = 0;
    state.capture.nextSampleAt = 0;
    state.capture.frames = [];
    captureImageCache.clear();
    state.playback.active = false;
    ui.renderFrame.textContent = "0 / 0";
    ui.renderMetrics.textContent = "0.000";
    updateRenderStatus(`capturing @ ${state.capture.sampleRate} fps`);
  }

  function stopPlayback() {
    state.playback.active = false;
    updateRenderStatus(state.capture.frames.length > 0 ? "paused" : "idle");
  }

  function startPlayback() {
    if (state.capture.frames.length === 0) return;
    state.playback.active = true;
    state.playback.accumulator = 0;
    state.playback.fps = clamp(Math.round(parseFloat(ui.playbackRateN.value || ui.playbackRate.value || state.playback.fps)), 1, 1200);
    if (state.capture.previewIndex >= state.capture.frames.length - 1) {
      state.capture.previewIndex = 0;
    }
    updateRenderStatus(`playing @ ${state.playback.fps} fps`);
    drawCaptureFrame(state.capture.previewIndex || 0);
  }

  function replayPlayback() {
    if (state.capture.frames.length === 0) return;
    stopPlayback();
    drawCaptureFrame(0);
    startPlayback();
  }

  function captureFrameIfNeeded(dtRealS) {
    if (!state.capture.active) return;
    state.capture.elapsed += dtRealS;
    const frameStep = 1 / state.capture.sampleRate;
    while (state.capture.nextSampleAt <= state.capture.elapsed + EPS) {
      scratchCtx.drawImage(renderer.domElement, 0, 0, scratch.width, scratch.height);
      state.capture.frames.push({
        src: scratch.toDataURL("image/webp", 0.82),
        metrics: {
          conf: state.liveMetrics.conf,
          attract: state.liveMetrics.attract,
          q: state.liveMetrics.q,
          qZ: state.liveMetrics.qZ,
          qT: state.liveMetrics.qT,
          lambdaQ: state.liveMetrics.lambdaQ,
          a8: state.liveMetrics.a8,
          qLocal: state.liveMetrics.qLocal
        }
      });
      state.capture.nextSampleAt += frameStep;
      if (state.capture.elapsed >= state.capture.duration || state.capture.frames.length >= state.capture.sampleRate * state.capture.duration) {
        state.capture.active = false;
        break;
      }
    }

    if (!state.capture.active) {
      updateRenderStatus(`captured ${state.capture.frames.length} frames`);
      if (state.capture.frames.length > 0) {
        drawCaptureFrame(0);
      }
    }
  }

  function updatePlayback(dtRealS) {
    if (!state.playback.active || state.capture.frames.length === 0) return;
    state.playback.accumulator += dtRealS;
    const frameStep = 1 / state.playback.fps;
    while (state.playback.accumulator >= frameStep) {
      state.playback.accumulator -= frameStep;
      const next = state.capture.previewIndex + 1;
      if (next >= state.capture.frames.length) {
        state.playback.active = false;
        updateRenderStatus("complete");
        return;
      }
      drawCaptureFrame(next);
    }
  }

  function bindPair(rangeEl, numEl, parseFn, applyFn, { affectsBench = true } = {}) {
    const fromRange = () => {
      numEl.value = rangeEl.value;
      applyFn(parseFn(rangeEl.value));
      if (affectsBench) { state.forceVisualRefresh = true; state.forceBenchPreview = true; }
      else state.forceRenderRefresh = true;
    };
    const fromNumber = () => {
      rangeEl.value = numEl.value;
      applyFn(parseFn(numEl.value));
      if (affectsBench) { state.forceVisualRefresh = true; state.forceBenchPreview = true; }
      else state.forceRenderRefresh = true;
    };
    rangeEl.addEventListener("input", fromRange);
    numEl.addEventListener("input", fromNumber);
    numEl.addEventListener("change", fromNumber);
  }

  function populateElements() {
    ELEMENTS.forEach(element => {
      const option = document.createElement("option");
      option.value = element.id;
      option.textContent = `${element.symbol} — ${element.name}`;
      ui.elementPreset.appendChild(option);
    });
    ui.elementPreset.value = "c12";
  }

  function findElementPreset(element = state.element) {
    if (!element) return null;
    return ELEMENTS.find(e =>
      e.symbol === element.symbol &&
      e.z === element.z &&
      Math.abs(e.mass - element.mass) < 1e-9
    ) || null;
  }

  function currentIsotopeLabel(element = state.element) {
    const preset = findElementPreset(element);
    if (preset) return preset.name;
    const approxMassNumber = Math.max(element?.z || 1, Math.round(finiteOr(element?.mass, element?.z || 1)));
    return `${element?.symbol || "X"}-${approxMassNumber} (custom)`;
  }

  function syncUI() {
    if (ui.mode) ui.mode.value = activeBenchMode();
    ui.lamMode.value = env.lamMode;
    ui.lamStatic.value = ui.lamStaticN.value = env.lamStatic.toFixed(3);
    ui.lamMax.value = ui.lamMaxN.value = env.lamMax.toFixed(3);
    ui.lamMin.value = ui.lamMinN.value = env.lamMin.toFixed(3);
    ui.lamFloor.value = ui.lamFloorN.value = env.lamFloor.toFixed(3);
    ui.tSweep.value = String(clamp(Math.round(env.tSweep), 1, 2000));
    ui.tSweepN.value = String(Math.round(env.tSweep));
    if (ui.bandPreview) ui.bandPreview.value = env.previewBand;
    if (ui.fineStructureOn) ui.fineStructureOn.checked = !!env.fineStructureOn;
    if (ui.fineStructureGain) ui.fineStructureGain.value = ui.fineStructureGainN.value = env.fineStructureGain.toFixed(3);
    if (ui.clockOn) ui.clockOn.checked = !!env.clockOn;
    if (ui.clockSpecies) ui.clockSpecies.value = env.clockSpecies;
    if (ui.clockVisualMode) ui.clockVisualMode.value = env.clockVisualMode;
    if (ui.clockReferenceGHz) ui.clockReferenceGHz.value = env.clockReferenceGHz.toFixed(9);
    if (ui.clockReferenceGHzN) ui.clockReferenceGHzN.value = env.clockReferenceGHz.toFixed(9);
    if (ui.clockReferencePs) ui.clockReferencePs.value = ui.clockReferencePsN.value = periodPsFromGHz(env.clockReferenceGHz).toFixed(3);
    if (ui.clockLambdaStepSec) ui.clockLambdaStepSec.value = ui.clockLambdaStepSecN.value = env.clockLambdaStepSec.toFixed(3);
    if (ui.clockEntangledOn) ui.clockEntangledOn.checked = !!env.clockEntangledOn;
    if (ui.clockEntGain) ui.clockEntGain.value = ui.clockEntGainN.value = env.clockEntGain.toFixed(3);
    if (ui.clockGain) ui.clockGain.value = ui.clockGainN.value = env.clockGain.toFixed(3);
    if (ui.erasureOn) ui.erasureOn.checked = !!env.erasureOn;
    if (ui.erasureGain) ui.erasureGain.value = ui.erasureGainN.value = env.erasureGain.toFixed(3);
    ui.simRate.value = clamp(env.simRate, 0.01, 12).toFixed(2);
    ui.simRateN.value = env.simRate.toFixed(2);
    ui.bathGHz.value = ui.bathGHzN.value = env.bathGHz.toFixed(3);
    ui.tScale.value = ui.tScaleN.value = env.tScale.toFixed(1);
    if (ui.qtomoLambdaOn) ui.qtomoLambdaOn.checked = !!env.qtomoLambdaOn;
    if (ui.qtomoMemoryOn) ui.qtomoMemoryOn.checked = !!env.qtomoMemoryOn;
    if (ui.qtomoKRunning) ui.qtomoKRunning.checked = !!env.qtomoKRunning;
    ui.omegaGain.value = ui.omegaGainN.value = env.omegaGain.toFixed(3);
    ui.gLam.value = ui.gLamN.value = env.gLam.toFixed(2);
    ui.eps.value = ui.epsN.value = env.eps.toFixed(3);
    ui.k1.value = ui.k1N.value = env.k1.toFixed(3);
    ui.k2.value = ui.k2N.value = env.k2.toFixed(3);
    ui.saddle.value = ui.saddleN.value = env.saddle.toFixed(3);
    ui.kappa.value = ui.kappaN.value = env.kappa.toFixed(3);
    ui.noether.value = ui.noetherN.value = env.noether.toFixed(3);
    ui.gen.value = env.gen;
    ui.u1On.checked = env.u1On;
    ui.u1g.value = ui.u1gN.value = env.u1g.toFixed(3);
    ui.eN.value = ui.eNN.value = String(env.eN);
    ui.eAttract.value = ui.eAttractN.value = env.eAttract.toFixed(2);
    ui.eRepel.value = ui.eRepelN.value = env.eRepel.toFixed(2);
    ui.orbitMix.value = ui.orbitMixN.value = env.orbitMix.toFixed(2);
    ui.cloudNoise.value = ui.cloudNoiseN.value = env.cloudNoise.toFixed(2);
    ui.hairOn.checked = env.hairOn;
    ui.hairGain.value = ui.hairGainN.value = env.hairGain.toFixed(3);
    ui.polGain.value = ui.polGainN.value = env.polGain.toFixed(3);
    ui.cancelGain.value = ui.cancelGainN.value = env.cancelGain.toFixed(3);
    ui.whiteRad.value = ui.whiteRadN.value = env.whiteRad.toFixed(3);
    ui.bloomOn.checked = env.bloomOn;
    ui.bloomGain.value = ui.bloomGainN.value = formatUiNumeric(env.bloomGain, 0);
    ui.bloomRadius.value = ui.bloomRadiusN.value = formatUiNumeric(env.bloomRadius, 0);
    ui.bloomOpacity.value = ui.bloomOpacityN.value = formatUiNumeric(env.bloomOpacity, 0);
    ui.bloomFeather.value = ui.bloomFeatherN.value = formatUiNumeric(env.bloomFeather, 0);
    redrawBathGlowTex(env.bloomFeather);
    ui.sceneBrightness.value = ui.sceneBrightnessN.value = env.sceneBrightness.toFixed(2);
    ui.flashBoost.value = ui.flashBoostN.value = env.flashBoost.toFixed(1);
    ui.bathSpriteSize.value = ui.bathSpriteSizeN.value = formatUiNumeric(env.bathSpriteSize, 0);
    ui.bathSpriteOpacity.value = ui.bathSpriteOpacityN.value = formatUiNumeric(env.bathSpriteOpacity, 0);
    ui.bathSpriteGlow.value = ui.bathSpriteGlowN.value = formatUiNumeric(env.bathSpriteGlow, 0);
    ui.bathSpriteIntensity.value = ui.bathSpriteIntensityN.value = formatUiNumeric(env.bathSpriteIntensity, 0);
    if (ui.cameraJuliaLock) ui.cameraJuliaLock.checked = env.cameraJuliaLock;
    if (ui.cameraPointerFaceViewer) ui.cameraPointerFaceViewer.checked = env.cameraPointerFaceViewer;
    if (ui.cameraPointerCardinal) ui.cameraPointerCardinal.value = env.cameraPointerCardinal || "";
    ui.uiElectronSize.value = ui.uiElectronSizeN.value = formatUiNumeric(env.uiElectronSize, 0);
    ui.uiElectronGlow.value = ui.uiElectronGlowN.value = formatUiNumeric(env.uiElectronGlow, 0);
    ui.uiElectronOpacity.value = ui.uiElectronOpacityN.value = formatUiNumeric(env.uiElectronOpacity, 0);
    ui.uiFieldSize.value = ui.uiFieldSizeN.value = formatUiNumeric(env.uiFieldSize, 0);
    ui.uiFieldGlow.value = ui.uiFieldGlowN.value = formatUiNumeric(env.uiFieldGlow, 0);
    ui.uiFieldOpacity.value = ui.uiFieldOpacityN.value = formatUiNumeric(env.uiFieldOpacity, 0);
    if (ui.valenceCoreFocus) ui.valenceCoreFocus.checked = !!env.valenceCoreFocus;
    ui.uiProtonSize.value = ui.uiProtonSizeN.value = formatUiNumeric(env.uiProtonSize, 2);
    ui.uiProtonGlow.value = ui.uiProtonGlowN.value = formatUiNumeric(env.uiProtonGlow, 0);
    ui.uiProtonOpacity.value = ui.uiProtonOpacityN.value = formatUiNumeric(env.uiProtonOpacity, 0);
    ui.uiHiggsSize.value = ui.uiHiggsSizeN.value = formatUiNumeric(env.uiHiggsSize, 0);
    ui.uiHiggsGlow.value = ui.uiHiggsGlowN.value = formatUiNumeric(env.uiHiggsGlow, 0);
    ui.uiHiggsOpacity.value = ui.uiHiggsOpacityN.value = formatUiNumeric(env.uiHiggsOpacity, 0);
    ui.uiHiggsHaloSize.value = ui.uiHiggsHaloSizeN.value = formatUiNumeric(env.uiHiggsHaloSize, 0);
    ui.uiHiggsHaloGlow.value = ui.uiHiggsHaloGlowN.value = formatUiNumeric(env.uiHiggsHaloGlow, 0);
    ui.uiHiggsHaloOpacity.value = ui.uiHiggsHaloOpacityN.value = formatUiNumeric(env.uiHiggsHaloOpacity, 0);
    ui.uiHiggsCoreSize.value = ui.uiHiggsCoreSizeN.value = formatUiNumeric(env.uiHiggsCoreSize, 0);
    ui.uiHiggsCoreGlow.value = ui.uiHiggsCoreGlowN.value = formatUiNumeric(env.uiHiggsCoreGlow, 0);
    ui.uiHiggsCoreOpacity.value = ui.uiHiggsCoreOpacityN.value = formatUiNumeric(env.uiHiggsCoreOpacity, 0);
    ui.uiHiggsBosonSize.value = ui.uiHiggsBosonSizeN.value = formatUiNumeric(env.uiHiggsBosonSize, 0);
    ui.uiHiggsBosonGlow.value = ui.uiHiggsBosonGlowN.value = formatUiNumeric(env.uiHiggsBosonGlow, 0);
    ui.uiHiggsBosonOpacity.value = ui.uiHiggsBosonOpacityN.value = formatUiNumeric(env.uiHiggsBosonOpacity, 0);
    ui.uiHairOpacity.value = ui.uiHairOpacityN.value = formatUiNumeric(env.uiHairOpacity, 0);
    if (ui.uiHairLength) ui.uiHairLength.value = ui.uiHairLengthN.value = formatUiNumeric(env.uiHairLength, 0);
    if (ui.uiHairGlow) ui.uiHairGlow.value = ui.uiHairGlowN.value = formatUiNumeric(env.uiHairGlow, 0);
    if (ui.uiHairLambdaDrive) ui.uiHairLambdaDrive.value = ui.uiHairLambdaDriveN.value = formatUiNumeric(env.uiHairLambdaDrive, 0);
    if (ui.hairConfineGain) ui.hairConfineGain.value = ui.hairConfineGainN.value = formatUiNumeric(env.hairConfineGain, 3);
    if (ui.hairScreenGain) ui.hairScreenGain.value = ui.hairScreenGainN.value = formatUiNumeric(env.hairScreenGain, 3);
    if (ui.hairVividGain) ui.hairVividGain.value = ui.hairVividGainN.value = formatUiNumeric(env.hairVividGain, 3);
    ui.colliderOn.checked = env.colliderOn;
    if (ui.colliderGaugeOn) ui.colliderGaugeOn.checked = !!env.colliderGaugeOn;
    ui.colliderStyle.value = env.colliderStyle;
    ui.colliderGamma.value = ui.colliderGammaN.value = env.colliderGamma.toFixed(1);
    ui.colliderSeparation.value = ui.colliderSeparationN.value = env.colliderSeparation.toFixed(2);
    ui.colliderOverlap.value = ui.colliderOverlapN.value = env.colliderOverlap.toFixed(3);
    ui.colliderShower.value = ui.colliderShowerN.value = env.colliderShower.toFixed(2);
    ui.playbackRate.value = ui.playbackRateN.value = String(clamp(Math.round(state.playback.fps), 1, 1200));
    ui.elementSymbol.value = state.element.symbol;
    ui.atomicNumber.value = String(state.element.z);
    ui.atomicMass.value = String(state.element.mass);
    ui.ionCharge.value = String(state.element.ionCharge);
    const matchingPreset = findElementPreset(state.element);
    ui.elementPreset.value = matchingPreset ? matchingPreset.id : "";
    if (ui.colliderControls) ui.colliderControls.classList.toggle("isHidden", env.uiMode !== "collider");
    if (ui.colliderHudGroup) ui.colliderHudGroup.classList.toggle("isHidden", env.uiMode !== "collider");
    if (ui.experimentBtn) ui.experimentBtn.classList.toggle("activeMode", env.uiMode === "experiment");
    if (ui.colliderBtn) ui.colliderBtn.classList.toggle("activeMode", env.uiMode === "collider");
    if (ui.bloomBtn) ui.bloomBtn.classList.toggle("activeMode", env.bloomOn);
  }

  function resetColliderModeState() {
    state.collider.qSaddleAB = 0;
    state.collider.overlap = 0;
    state.collider.lambdaBoost = 0;
    state.collider.sharedKick = 0;
    state.collider.jetMultiplicity = 0;
    state.collider.showerDensity = 0;
    state.collider.rapidity = 0;
    state.collider.trackProgress = 0;
    state.collider.hasEvent = false;
    state.collider.energyNorm = 0;
    state.collider.beamRestGeV = 0;
    state.collider.beamTotalGeV = 0;
    state.collider.beamKineticGeV = 0;
    state.collider.availableCollisionGeV = 0;
    state.collider.invariantMassGeV = 0;
    state.collider.invariantMassNorm = 0;
    state.collider.opening = 0;
    state.collider.axis.set(1, 0, 0);
    state.collider.eventCenter.set(0, 0, 0);
    state.collider.orbitPhase = 0;
    state.collider.beamA.qLocal.set(-1, 0, 0);
    state.collider.beamB.qLocal.set(1, 0, 0);
    state.collider.beamA.qScalar = state.qScalar;
    state.collider.beamB.qScalar = state.qScalar;
    state.collider.beamA.k1 = state.k1Effective;
    state.collider.beamA.k2 = state.k2Effective;
    state.collider.beamB.k1 = state.k1Effective;
    state.collider.beamB.k2 = state.k2Effective;
    state.colliderSaddleHist = [];
    state.colliderJetsHist = [];
    state.colliderBoostHist = [];
    state.colliderEnergyHist = [];
    state.colliderKineticHist = [];
    state.colliderAvailHist = [];
    state.colliderInvariantHist = [];
    state.colliderBackend.pending = false;
    state.colliderBackend.available = false;
    state.colliderBackend.error = "";
    state.colliderBackend.engine = "pending";
    state.colliderBackend.event = null;
    state.colliderBackend.lastSignature = "";
    state.colliderBackend.lastRequestMs = 0;
    clearColliderTrackGeometry();
    colliderGroup.visible = false;
    colliderJets.visible = false;
    colliderImpactCore.visible = false;
    colliderSprayMeshes.forEach(mesh => { mesh.visible = false; });
  }

  function colliderGaugeVisible() {
    return env.uiMode !== "collider" || !!env.colliderGaugeOn;
  }

  function setInterfaceMode(mode) {
    env.uiMode = mode === "collider" ? "collider" : "experiment";
    env.colliderOn = env.uiMode === "collider";
    state.running = false;
    resetColliderModeState();
    if (ui.colliderControls) ui.colliderControls.open = false;
    if (ui.colliderHudGroup) ui.colliderHudGroup.open = false;
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
    syncUI();
  }

  function hardResetState() {
    state.tPhysS = 0;
    state.lambdaClockS = 0;
    state.shotN = 0;
    state.lambdaCycleN = 0;
    state.cycleShot = 0;
    state.erasureSweepNorm = 0;
    state.erasureDirection = 1;
    state.erasureForwardPhase = 0;
    state.erasureReturnPhase = 0;
    state.erasureCollision = 0;
    state.erasureBackflow = 0;
    state.erasureTunnel = 0;
    state.erasureRetrace = 0;
    state.erasurePath = [];
    state.prevErasureDirection = 1;
    state.erasureReplayIndex = -1;
    state.erasureReplayHoldFrames = 0;
    state.erasureReplayBenchHits = 0;
    state.prevCycleN = 0;
    state.autoKickArmed = true;
    state.pointerLocked = false;
    state.pointerLocalLocked.copy(SEED_POINTER_LOCAL);
    state.basinTargetLocal.set(1, 0, 0);
    state.basinTransfer = 0;
    state.pointerManualLocal.copy(SEED_POINTER_LOCAL);
    state.qLocal.copy(SEED_POINTER_LOCAL);
    state.qMemoryLocal.copy(SEED_POINTER_LOCAL);
    state.qScalar = 0.5;
    state.qMemoryScalar = 0.5;
    state.qComplex = C(0.5, 0);
    state.qBath = 0;
    state.qZTrack = 1;
    state.qTTrack = 0.5;
    state.qSaddle = 0.5;
    state.alphaProfile = {
      alpha0: FINE_STRUCTURE_ALPHA,
      alpha100: FINE_STRUCTURE_100X,
      detune: -FINE_STRUCTURE_100X,
      lock: 0,
      visible: 0,
      latent: 0,
      emLike: 0,
      regulation: 1
    };
    state.clockBeatPhase = 0;
    state.clockCycles = 0;
    state.clockAtomicSeconds = 0;
    state.clockDriftSeconds = 0;
    state.clockLastTickIndex = -1;
    state.clockPulseLife = 0;
    state.clockPulseStart.set(0, 0, 0);
    state.clockPulseMid.set(0, 0, 0);
    state.clockPulseEnd.set(0, 0, 0);
    state.clockLastRelativeLocal.copy(SEED_POINTER_LOCAL);
    state.bathPhase = 0;
    state.qKickSource = 0.5;
    state.psi = C(0.25, 0);
    state.psiPrev = C(0.25, 0);
    state.psiQuartic = C(0.00390625, 0);
    state.psiDrive = C(0, 0);
    state.psiPhase = 0;
    state.psiAbs = 0.25;
    state.memoryKick = 0;
    state.k1Effective = env.k1;
    state.k2Effective = env.k2;
    state.kernelK = 1;
    state.higgsVev = 0;
    state.higgsPerturb = 0;
    state.lightChannelLatch = 0;
    state.cantorMean = 0;
    state.cantorSpread = 0;
    state.cantorDiag = [];
    state.dataMatrix = [];
    state.decoherence = 0;
    state.lockProgress = 0;
    state.prevTheta = null;
    state.prevPhi = null;
    state.u1Phase = 0;
    state.u1PhaseUnwrapped = 0;
    state.rho3 = embedToRho3(rho2FromBloch(new THREE.Vector3(0, 0, 1)), 0);
    state.lastBenchA = null;
    state.lastLattice = null;
    state.previewBenchA = null;
    state.previewLattice = null;
    state.confinementDirLocal.set(0, 0, 1);
    state.rx = [];
    state.ry = [];
    state.rz = [];
    state.a1 = [];
    state.a2 = [];
    state.a3 = [];
    state.a8 = [];
    state.r2a1 = [];
    state.r2a2 = [];
    state.r2a3 = [];
    state.P2 = [];
    state.S = [];
    state.colorOrder = [];
    state.qZHist = [];
    state.qTHist = [];
    state.qSaddleHist = [];
    state.memoryKickHist = [];
    state.k1EffHist = [];
    state.k2EffHist = [];
    state.kernelHist = [];
    state.epHist = [];
    state.handoffHist = [];
    state.zenoHist = [];
    state.darwinianHist = [];
    state.erasureLamHist = [];
    state.erasureReturnHist = [];
    state.erasureBackflowHist = [];
    state.erasureTunnelHist = [];
    state.psiAbsHist = [];
    state.psiPhaseHist = [];
    state.conf = [];
    state.attract = [];
    state.cancel = [];
    state.leak = [];
    state.decoh = [];
    state.spread = [];
    state.orbitFlux = [];
    state.captureRisk = [];
    state.rgbR = [];
    state.rgbG = [];
    state.rgbB = [];
    state.W1 = [];
    state.W2 = [];
    state.plaq = [];
    state.beta = [];
    state.colliderSaddleHist = [];
    state.colliderJetsHist = [];
    state.colliderBoostHist = [];
    state.colliderEnergyHist = [];
    state.colliderKineticHist = [];
    state.colliderAvailHist = [];
    state.colliderInvariantHist = [];
    state.clockLockHist = [];
    state.clockBeatHist = [];
    state.clockDriftHist = [];
    state.clockEntHist = [];
    state.clockLastLambdaSeconds = 0;
    state.clockEntangledState = normalizeComplexVector([C(0, 0), C(Math.SQRT1_2, 0), C(-Math.SQRT1_2, 0), C(0, 0)]);
    state.clockConcurrence = 1;
    state.clockSingletWeight = 1;
    state.clockBellPhase = Math.PI;
    state.liveMetrics = {
      conf: 0,
      attract: 0,
      cancel: 0,
      spread: 0,
      orbitFlux: 0,
      decoherence: 0,
      q: 0.5,
      qZ: 1,
      qT: 0.5,
      lambdaQ: 0,
      p3: 0,
      psiAbs: 0.25,
      psiPhase: 0,
      a3: 0,
      a8: 0,
      colorOrder: 0,
      qLocal: { x: 0, y: 0, z: 1 },
      rgb: { r: 0, g: 0, b: 0 },
      hairDefect: 0,
      smActivity: 0,
      higgsVev: 0,
      effectiveMassMeanGeV: 0,
      massGenerationFraction: 0,
      yukawaMean: 0,
      photonActivation: 0,
      leptonActivation: 0,
      latentLeptonPotential: 0,
      visibleLeptonCoupling: 0,
      photonRelease: 0,
      photonTunnel: 0,
      higgsPhotonLepton: 0,
      lightChannel: 0,
      lightLuminance: 0,
      lightPropagation: 0,
      valenceMotion: 0,
      collisionRadiance: 0,
      coherenceMatch: 0,
      resonance73: 0,
      diffusion73: 0,
      reemerge74: 0,
      quasi73: 0,
      alphaLock: 0,
      alphaDetune: 0,
      alphaVisible: 0,
      alphaEmLike: 0,
      clockLock: 0,
      clockBeatNorm: 0,
      clockDriftNorm: 0,
      clockDetuneMHz: 0,
      atomicSeconds: 0,
      lambdaSeconds: 0,
      entanglement: 1,
      singletWeight: 1,
      kernelK: 1,
      epDensity: 0,
      antiZenoHandoff: 0,
      zenoDomain: 0,
      darwinianDomain: 0,
      classicalCapture: 0,
      erasureDirection: 1,
      erasureCollision: 0,
      erasureBackflow: 0,
      erasureTunnel: 0,
      restEnergyGeV: 0,
      beamTotalGeV: 0,
      beamKineticGeV: 0,
      availableCollisionGeV: 0,
      colliderEnergyNorm: 0,
      invariantMassGeV: 0,
      invariantMassNorm: 0,
      darkFraction: 0,
      luminousFraction: 1,
      gravSilentFraction: 0,
      colliderSaddle: 0,
      colliderJets: 0,
      colliderBoost: 0
    };
    state.visualTimeS = 0;
    state.lastHol = { theta: 0, phi: 0, dPhi: 0, dPhase: 0 };
    state.lastBridge = null;
    state.pythonE8 = {
      available: null,
      pending: false,
      cascadeAct: null,
      rootRadius: null,
      tunnelAct: null,
      kernel: null,
      juliaOverride: null,
      qtomo: null,
      lqg: null,
      thermal: null,
      runtime: null,
      breathRaw: null,
      sectors: null,
      field: null,
      backendOrigin: null,
      requestSeq: 0
    };
    state.lastHairStats = null;
    state.lastElectronStats = null;
    state.lastSmStats = null;
    state.lastProtonStats = null;
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
    state.lastDiagUpdateMs = 0;
    state.qTrace = [];
    state.qBinary = {
      zBit: "0",
      coherenceBit: "0",
      saddleBit: "0",
      xyzBits: "000",
      p0: 1,
      p1: 0,
      traceLocal: { x: 0, y: 0, z: 1 },
      qLocal: { x: 0, y: 0, z: 1 }
    };
    state.diagCache = {
      main: "",
      field: "",
      dark: "",
      energy: "",
      clock: "",
      bloom: "",
      qtomo: "",
      kernel: "",
      erasure: "",
      bench: "",
      su2: "",
      collider: "",
      colliderEnergy: "",
      u1: "",
      su3: "",
      sm: ""
    };
    state.collider = {
      qSaddleAB: 0,
      overlap: 0,
      lambdaBoost: 0,
      sharedKick: 0,
      jetMultiplicity: 0,
      showerDensity: 0,
      rapidity: 0,
      trackProgress: 0,
      hasEvent: false,
      beamEnergy: env.colliderGamma,
      energyNorm: 0,
      beamRestGeV: 0,
      beamTotalGeV: 0,
      beamKineticGeV: 0,
      availableCollisionGeV: 0,
      orbitPhase: 0,
      axis: new THREE.Vector3(1, 0, 0),
      eventCenter: new THREE.Vector3(0, 0, 0),
      beamA: {
        qLocal: new THREE.Vector3(-1, 0, 0),
        qScalar: 0.5,
        k1: env.k1,
        k2: env.k2
      },
      beamB: {
        qLocal: new THREE.Vector3(1, 0, 0),
        qScalar: 0.5,
        k1: env.k1,
        k2: env.k2
      }
    };
    state.colliderBackend = {
      pending: false,
      available: false,
      error: "",
      engine: "pending",
      event: null,
      lastSignature: "",
      lastRequestMs: 0
    };
    latInit = false;
    higgsGroup.visible = false;
    higgsBosonGroup.visible = false;
    higgsBosonCoreMeshes.forEach(mesh => { mesh.visible = false; });
    higgsBosonHaloMeshes.forEach(mesh => { mesh.visible = false; });
    higgsCore.material.opacity = 0.18;
    higgsRing.material.opacity = 0.22;
    sphereGroup.quaternion.setFromEuler(new THREE.Euler(0.18, -0.22, 0.10));
    rig.reset();
    reanchorToCurrentView(true);
    state.fieldRegistry = buildAtomicFieldRegistry(state.element, state.elementDerived);
    resetColliderModeState();
    rebuildElectrons(env.eN);
  }

  function applyElement(symbol, z, mass, ionCharge) {
    const cleanSymbol = String(symbol || "X").slice(0, 3);
    const safeZ = Number.isFinite(z) ? z : 1;
    const safeMass = Number.isFinite(mass) ? mass : Math.max(1, safeZ);
    const safeIon = Number.isFinite(ionCharge) ? ionCharge : 0;
    state.element = {
      symbol: cleanSymbol,
      z: clamp(Math.round(safeZ), 1, 118),
      mass: Math.max(1, safeMass),
      ionCharge: clamp(Math.round(safeIon), -8, 8)
    };
    state.elementDerived = deriveElementState(state.element);
    state.fieldRegistry = buildAtomicFieldRegistry(state.element, state.elementDerived);
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
    env.eN = state.elementDerived.electronCount;
    ui.eN.value = ui.eNN.value = String(env.eN);
    rebuildElectrons(env.eN);
    syncUI();
  }

  bindPair(ui.lamStatic, ui.lamStaticN, parseFloat, v => { env.lamStatic = clamp01(v); });
  bindPair(ui.lamMax, ui.lamMaxN, parseFloat, v => { env.lamMax = clamp01(v); });
  bindPair(ui.lamMin, ui.lamMinN, parseFloat, v => { env.lamMin = clamp01(v); });
  bindPair(ui.lamFloor, ui.lamFloorN, parseFloat, v => { env.lamFloor = clamp01(v); });
  bindPair(ui.tSweep, ui.tSweepN, parseFloat, v => { env.tSweep = clamp(Math.round(v), 1, 2000); });
  bindPair(ui.fineStructureGain, ui.fineStructureGainN, parseFloat, v => { env.fineStructureGain = clamp(v, 0, 2); });
  bindPair(ui.clockReferenceGHz, ui.clockReferenceGHzN, parseFloat, v => {
    env.clockReferenceGHz = Math.max(0, v);
    resetAtomicClockState();
  });
  bindPair(ui.clockReferencePs, ui.clockReferencePsN, parseFloat, v => {
    const periodPs = Math.max(0.001, v);
    env.clockReferenceGHz = ghzFromPeriodPs(periodPs);
    resetAtomicClockState();
  });
  bindPair(ui.clockLambdaStepSec, ui.clockLambdaStepSecN, parseFloat, v => {
    env.clockLambdaStepSec = Math.max(0.001, v);
    state.forceVisualRefresh = true;
  });
  bindPair(ui.clockEntGain, ui.clockEntGainN, parseFloat, v => {
    env.clockEntGain = clamp(v, 0, 2);
    state.forceVisualRefresh = true;
  });
  bindPair(ui.clockGain, ui.clockGainN, parseFloat, v => {
    env.clockGain = clamp(v, 0, 2);
    state.forceVisualRefresh = true;
  });
  bindPair(ui.erasureGain, ui.erasureGainN, parseFloat, v => { env.erasureGain = clamp(v, 0, 2); });
  bindPair(ui.simRate, ui.simRateN, parseFloat, v => { env.simRate = Math.max(0.01, v); });
  bindPair(ui.bathGHz, ui.bathGHzN, parseFloat, v => { env.bathGHz = Math.max(0, v); });
  bindPair(ui.tScale, ui.tScaleN, parseFloat, v => { env.tScale = Math.max(0, v); });
  function resetQtomoInstrumentState() {
    state.memoryKickHist = [];
    state.k1EffHist = [];
    state.k2EffHist = [];
    state.kernelHist = [];
    state.epHist = [];
    state.handoffHist = [];
    state.zenoHist = [];
    state.darwinianHist = [];
    if (state.pythonE8) {
      state.pythonE8.requestSeq = (state.pythonE8.requestSeq || 0) + 1;
      state.pythonE8.available = false;
      state.pythonE8.cascadeAct = null;
      state.pythonE8.rootRadius = null;
      state.pythonE8.tunnelAct = null;
      state.pythonE8.kernel = null;
      state.pythonE8.juliaOverride = null;
      state.pythonE8.qtomo = null;
      state.pythonE8.lqg = null;
      state.pythonE8.thermal = null;
      state.pythonE8.runtime = null;
      state.pythonE8.breathRaw = null;
      state.pythonE8.sectors = null;
      state.pythonE8.field = null;
    }
    state.lastPythonTickMs = 0;
    state.lastDiagUpdateMs = 0;
    if (state.diagCache) {
      state.diagCache.main = "";
      state.diagCache.field = "";
      state.diagCache.qtomo = "";
      state.diagCache.kernel = "";
    }
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
  }
  if (ui.qtomoLambdaOn) {
    ui.qtomoLambdaOn.addEventListener("change", () => {
      env.qtomoLambdaOn = !!ui.qtomoLambdaOn.checked;
      resetQtomoInstrumentState();
    });
  }
  if (ui.qtomoMemoryOn) {
    ui.qtomoMemoryOn.addEventListener("change", () => {
      env.qtomoMemoryOn = !!ui.qtomoMemoryOn.checked;
      resetQtomoInstrumentState();
    });
  }
  if (ui.qtomoKRunning) {
    ui.qtomoKRunning.addEventListener("change", () => {
      env.qtomoKRunning = !!ui.qtomoKRunning.checked;
      resetQtomoInstrumentState();
    });
  }
  bindPair(ui.omegaGain, ui.omegaGainN, parseFloat, v => { env.omegaGain = Math.max(0, v); });
  bindPair(ui.gLam, ui.gLamN, parseFloat, v => { env.gLam = Math.max(0, v); });
  bindPair(ui.eps, ui.epsN, parseFloat, v => { env.eps = clamp01(v); });
  bindPair(ui.k1, ui.k1N, parseFloat, v => {
    env.k1 = clamp01(v);
    state.k1Effective = clamp01(env.k1 + state.memoryKick);
  });
  bindPair(ui.k2, ui.k2N, parseFloat, v => { env.k2 = clamp01(v); });
  bindPair(ui.saddle, ui.saddleN, parseFloat, v => { env.saddle = clamp01(v); });
  bindPair(ui.kappa, ui.kappaN, parseFloat, v => { env.kappa = clamp01(v); });
  bindPair(ui.noether, ui.noetherN, parseFloat, v => { env.noether = clamp(v, 0, 2); });
  ui.gen.addEventListener("change", () => {
    env.gen = ui.gen.value;
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
  });
  ui.bloomOn.addEventListener("change", () => {
    env.bloomOn = !!ui.bloomOn.checked;
    state.forceVisualRefresh = true;
  });
  bindPair(ui.u1g, ui.u1gN, parseFloat, v => { env.u1g = Math.max(0, v); });
  bindPair(ui.eN, ui.eNN, parseInt, v => {
    env.eN = clamp(v | 0, 0, 128);
    rebuildElectrons(env.eN);
  });
  bindPair(ui.eAttract, ui.eAttractN, parseFloat, v => { env.eAttract = Math.max(0, v); });
  bindPair(ui.eRepel, ui.eRepelN, parseFloat, v => { env.eRepel = Math.max(0, v); });
  bindPair(ui.orbitMix, ui.orbitMixN, parseFloat, v => { env.orbitMix = Math.max(0, v); });
  bindPair(ui.cloudNoise, ui.cloudNoiseN, parseFloat, v => { env.cloudNoise = Math.max(0, v); });
  bindPair(ui.hairGain, ui.hairGainN, parseFloat, v => { env.hairGain = Math.max(0, v); });
  bindPair(ui.polGain, ui.polGainN, parseFloat, v => { env.polGain = Math.max(0, v); });
  bindPair(ui.cancelGain, ui.cancelGainN, parseFloat, v => { env.cancelGain = Math.max(0, v); });
  bindPair(ui.whiteRad, ui.whiteRadN, parseFloat, v => { env.whiteRad = Math.max(0, v); });
  bindPair(ui.bloomGain, ui.bloomGainN, parseFloat, v => { env.bloomGain = clamp(v, 0, 200); }, { affectsBench: false });
  bindPair(ui.bloomRadius, ui.bloomRadiusN, parseFloat, v => { env.bloomRadius = clamp(v, 0, 800); }, { affectsBench: false });
  bindPair(ui.bloomOpacity, ui.bloomOpacityN, parseFloat, v => { env.bloomOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.bloomFeather, ui.bloomFeatherN, parseFloat, v => { env.bloomFeather = clamp(v, 0, 100); redrawBathGlowTex(v); }, { affectsBench: false });
  bindPair(ui.sceneBrightness, ui.sceneBrightnessN, parseFloat, v => { env.sceneBrightness = clamp(v, 0.1, 10); }, { affectsBench: false });
  bindPair(ui.flashBoost, ui.flashBoostN, parseFloat, v => { env.flashBoost = clamp(v, 0, 10); }, { affectsBench: false });
  bindPair(ui.blochSize, ui.blochSizeN, parseFloat, v => { env.blochSize = clamp(v, 0.1, 4); }, { affectsBench: false });
  bindPair(ui.atomicScaleOffset, ui.atomicScaleOffsetN, parseFloat, v => { env.atomicScaleOffset = clamp(v, -0.9, 3); }, { affectsBench: false });
  bindPair(ui.pointerSize, ui.pointerSizeN, parseFloat, v => { env.pointerSize = clamp(v, 0.1, 4); }, { affectsBench: false });
  bindPair(ui.uiElectronSize, ui.uiElectronSizeN, parseFloat, v => { env.uiElectronSize = clamp(v, 1, 100); }, { affectsBench: false });
  bindPair(ui.uiElectronGlow, ui.uiElectronGlowN, parseFloat, v => { env.uiElectronGlow = clamp(v, 0, 400); }, { affectsBench: false });
  bindPair(ui.uiElectronOpacity, ui.uiElectronOpacityN, parseFloat, v => { env.uiElectronOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.uiFieldSize, ui.uiFieldSizeN, parseFloat, v => { env.uiFieldSize = clamp(v, 1, 100); }, { affectsBench: false });
  bindPair(ui.uiFieldGlow, ui.uiFieldGlowN, parseFloat, v => { env.uiFieldGlow = clamp(v, 0, 200); }, { affectsBench: false });
  bindPair(ui.uiFieldOpacity, ui.uiFieldOpacityN, parseFloat, v => { env.uiFieldOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  if (ui.valenceCoreFocus) {
    ui.valenceCoreFocus.addEventListener("change", () => {
      env.valenceCoreFocus = !!ui.valenceCoreFocus.checked;
      state.forceVisualRefresh = true;
    });
  }
  bindPair(ui.uiProtonSize, ui.uiProtonSizeN, parseFloat, v => { env.uiProtonSize = clamp(v, 0.25, 400); }, { affectsBench: false });
  bindPair(ui.uiProtonGlow, ui.uiProtonGlowN, parseFloat, v => { env.uiProtonGlow = clamp(v, 0, 400); }, { affectsBench: false });
  bindPair(ui.uiProtonOpacity, ui.uiProtonOpacityN, parseFloat, v => { env.uiProtonOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.uiHiggsSize, ui.uiHiggsSizeN, parseFloat, v => { env.uiHiggsSize = clamp(v, 1, 100); }, { affectsBench: false });
  bindPair(ui.uiHiggsGlow, ui.uiHiggsGlowN, parseFloat, v => { env.uiHiggsGlow = clamp(v, 0, 400); }, { affectsBench: false });
  bindPair(ui.uiHiggsOpacity, ui.uiHiggsOpacityN, parseFloat, v => { env.uiHiggsOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.uiHiggsHaloSize, ui.uiHiggsHaloSizeN, parseFloat, v => { env.uiHiggsHaloSize = clamp(v, 1, 100); }, { affectsBench: false });
  bindPair(ui.uiHiggsHaloGlow, ui.uiHiggsHaloGlowN, parseFloat, v => { env.uiHiggsHaloGlow = clamp(v, 0, 400); }, { affectsBench: false });
  bindPair(ui.uiHiggsHaloOpacity, ui.uiHiggsHaloOpacityN, parseFloat, v => { env.uiHiggsHaloOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.uiHiggsCoreSize, ui.uiHiggsCoreSizeN, parseFloat, v => { env.uiHiggsCoreSize = clamp(v, 1, 100); }, { affectsBench: false });
  bindPair(ui.uiHiggsCoreGlow, ui.uiHiggsCoreGlowN, parseFloat, v => { env.uiHiggsCoreGlow = clamp(v, 0, 200); }, { affectsBench: false });
  bindPair(ui.uiHiggsCoreOpacity, ui.uiHiggsCoreOpacityN, parseFloat, v => { env.uiHiggsCoreOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.uiHiggsBosonSize, ui.uiHiggsBosonSizeN, parseFloat, v => { env.uiHiggsBosonSize = clamp(v, 1, 100); }, { affectsBench: false });
  bindPair(ui.uiHiggsBosonGlow, ui.uiHiggsBosonGlowN, parseFloat, v => { env.uiHiggsBosonGlow = clamp(v, 0, 200); }, { affectsBench: false });
  bindPair(ui.uiHiggsBosonOpacity, ui.uiHiggsBosonOpacityN, parseFloat, v => { env.uiHiggsBosonOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.uiHairOpacity, ui.uiHairOpacityN, parseFloat, v => { env.uiHairOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.uiHairLength, ui.uiHairLengthN, parseFloat, v => { env.uiHairLength = clamp(v, 0, 300); }, { affectsBench: false });
  bindPair(ui.uiHairGlow, ui.uiHairGlowN, parseFloat, v => { env.uiHairGlow = clamp(v, 0, 300); }, { affectsBench: false });
  bindPair(ui.uiHairLambdaDrive, ui.uiHairLambdaDriveN, parseFloat, v => { env.uiHairLambdaDrive = clamp(v, 0, 100); }, { affectsBench: false });
  if (ui.hairConfineGain) bindPair(ui.hairConfineGain, ui.hairConfineGainN, parseFloat, v => { env.hairConfineGain = clamp(v, 0, 10); }, { affectsBench: false });
  if (ui.hairScreenGain) bindPair(ui.hairScreenGain, ui.hairScreenGainN, parseFloat, v => { env.hairScreenGain = clamp(v, 0, 10); }, { affectsBench: false });
  if (ui.hairVividGain) bindPair(ui.hairVividGain, ui.hairVividGainN, parseFloat, v => { env.hairVividGain = clamp(v, 0, 10); }, { affectsBench: false });
  bindPair(ui.colliderGamma, ui.colliderGammaN, parseFloat, v => { env.colliderGamma = Math.max(1, v); });
  bindPair(ui.colliderSeparation, ui.colliderSeparationN, parseFloat, v => { env.colliderSeparation = Math.max(0.2, v); });
  bindPair(ui.colliderOverlap, ui.colliderOverlapN, parseFloat, v => { env.colliderOverlap = clamp01(v); });
  bindPair(ui.colliderShower, ui.colliderShowerN, parseFloat, v => { env.colliderShower = Math.max(0, v); });

  // C2/C3: Camera control bindings — free-look toggle and snap views
  {
    const freeLookBtn = document.getElementById("freeLookBtn");
    if (freeLookBtn) {
      freeLookBtn.addEventListener("click", () => {
        if (freeLook.active) {
          freeLookDisable();
          freeLookBtn.classList.remove("activeMode");
        } else {
          freeLookBtn.classList.add("activeMode"); // mark intent; pointer lock fires change
          freeLookEnable();
        }
      });
    }

    // C3: Snap camera views
    // Converts a Cartesian position to OrbitRig yaw/pitch/radius for snap
    function cartToOrbit(x, y, z) {
      const r = Math.sqrt(x * x + y * y + z * z);
      const pitch = Math.asin(clamp(y / (r || 1), -1, 1));
      const yaw   = Math.atan2(x, z);
      return { yaw, pitch, radius: r };
    }

    const snapBasin  = document.getElementById("snapBasin");
    const snapSaddle = document.getElementById("snapSaddle");
    const snapSide   = document.getElementById("snapSide");
    const snapTop    = document.getElementById("snapTop");

    if (snapBasin)  snapBasin.addEventListener("click",  () => { const o = cartToOrbit(0, -2.5, 0);       rig.snapTo(o.yaw, o.pitch, o.radius); });
    if (snapSaddle) snapSaddle.addEventListener("click", () => { const o = cartToOrbit(2.5, 0, 2.5);      rig.snapTo(o.yaw, o.pitch, o.radius); });
    if (snapSide)   snapSide.addEventListener("click",   () => { const o = cartToOrbit(3, 0, 0);          rig.snapTo(o.yaw, o.pitch, o.radius); });
    if (snapTop)    snapTop.addEventListener("click",    () => { const o = cartToOrbit(0, 3, 0);          rig.snapTo(o.yaw, o.pitch, o.radius); });
  }

  // E8 overlay control bindings
  if (ui.e8Visible) {
    ui.e8Visible.addEventListener("change", () => {
      env.e8Visible = ui.e8Visible.checked;
      state.forceVisualRefresh = true;
    });
  }
  if (ui.e8OverlayOnly) {
    ui.e8OverlayOnly.addEventListener("change", () => {
      env.e8OverlayOnly = ui.e8OverlayOnly.checked;
      state.forceVisualRefresh = true;
    });
  }
  bindPair(ui.e8ShellScale, ui.e8ShellScaleN, parseFloat, v => { env.e8ShellScale = clamp(v, 0.3, 2.5); }, { affectsBench: false });
  bindPair(ui.e8NodeSize, ui.e8NodeSizeN, parseFloat, v => { env.e8NodeSize = clamp(v, 0.1, 4); }, { affectsBench: false });
  bindPair(ui.e8NodeOpacity, ui.e8NodeOpacityN, parseFloat, v => { env.e8NodeOpacity = clamp01(v); }, { affectsBench: false });
  bindPair(ui.e8HaloSize, ui.e8HaloSizeN, parseFloat, v => { env.e8HaloSize = clamp(v, 0.01, 4); }, { affectsBench: false });
  bindPair(ui.e8HaloGlow, ui.e8HaloGlowN, parseFloat, v => { env.e8HaloGlow = clamp(v, 0, 3); }, { affectsBench: false });
  bindPair(ui.e8ArcOpacity, ui.e8ArcOpacityN, parseFloat, v => { env.e8ArcOpacity = clamp01(v); }, { affectsBench: false });
  bindPair(ui.e8ArcGlow, ui.e8ArcGlowN, parseFloat, v => { env.e8ArcGlow = clamp(v, 0, 5); }, { affectsBench: false });
  bindPair(ui.e8ArcContrast, ui.e8ArcContrastN, parseFloat, v => { env.e8ArcContrast = clamp(v, 0.1, 3); }, { affectsBench: false });
  bindPair(ui.e8JuliaAct, ui.e8JuliaActN, parseFloat, v => { env.e8JuliaAct = clamp(v, 0, 1000); }, { affectsBench: false });
  bindPair(ui.e8JuliaOpacity, ui.e8JuliaOpacityN, parseFloat, v => { env.e8JuliaOpacity = clamp(v, 0, 3); }, { affectsBench: false });
  bindPair(ui.e8JuliaSize, ui.e8JuliaSizeN, parseFloat, v => { env.e8JuliaSize = clamp(v, 0.1, 4); }, { affectsBench: false });
  bindPair(ui.e8JuliaGlow, ui.e8JuliaGlowN, parseFloat, v => { env.e8JuliaGlow = clamp(v, 0, 8); }, { affectsBench: false });
  bindPair(ui.e8JuliaContrast, ui.e8JuliaContrastN, parseFloat, v => { env.e8JuliaContrast = clamp(v, 0, 15); }, { affectsBench: false });
  bindPair(ui.e8RidgeBias, ui.e8RidgeBiasN, parseFloat, v => { env.e8RidgeBias = clamp(v, 0, 3); }, { affectsBench: false });
  bindPair(ui.e8JuliaSat, ui.e8JuliaSatN, parseFloat, v => { env.e8JuliaSat = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.e8GeoBoost, ui.e8GeoBoostN, parseFloat, v => { env.e8GeoBoost = clamp(v, 0.5, 6); }, { affectsBench: false });

    // ── Master Panel — Phase 13 controls ──
    const s13TauEl   = document.getElementById("s13Tau");
    const s13TauNEl  = document.getElementById("s13TauN");
    const s13NLeapEl = document.getElementById("s13NLeap");
    const s13NLeapNEl= document.getElementById("s13NLeapN");
    const s13HalfBtn = document.getElementById("s13HalfTau");

    function syncS13Tau(v) {
      const clamped = Math.min(1.5, Math.max(0.05, v));
      if (s13TauEl)  s13TauEl.value  = clamped;
      if (s13TauNEl) s13TauNEl.value = clamped.toFixed(2);
      state.s13History.baseTau = clamped;
    }
    if (s13TauEl)  s13TauEl.addEventListener("input",  () => syncS13Tau(parseFloat(s13TauEl.value)));
    if (s13TauNEl) s13TauNEl.addEventListener("change", () => syncS13Tau(parseFloat(s13TauNEl.value)));

    function syncS13NLeap(v) {
      const clamped = Math.min(20, Math.max(2, Math.round(v)));
      if (s13NLeapEl)  s13NLeapEl.value  = clamped;
      if (s13NLeapNEl) s13NLeapNEl.value = clamped;
    }
    if (s13NLeapEl)  s13NLeapEl.addEventListener("input",  () => syncS13NLeap(parseFloat(s13NLeapEl.value)));
    if (s13NLeapNEl) s13NLeapNEl.addEventListener("change", () => syncS13NLeap(parseFloat(s13NLeapNEl.value)));

    if (s13HalfBtn) s13HalfBtn.addEventListener("click", () => {
      const cur = parseFloat(s13TauEl?.value || "0.5");
      syncS13Tau(cur / 2);
    });

    // ── Experiment panel — Play / Stop ──
    const expPlayBtn = document.getElementById("expPlay");
    if (expPlayBtn) expPlayBtn.addEventListener("click", () => startRecording());
    const expStopBtn = document.getElementById("expStop");
    if (expStopBtn) expStopBtn.addEventListener("click", () => stopRecording());

    // ── Experiment panel — CSV download ──
    const expCSVBtn = document.getElementById("expDownloadCSV");
    if (expCSVBtn) {
      expCSVBtn.addEventListener("click", () => {
        const csv = buildExperimentCSV(state.experiment);
        if (!csv) return;
        const blob = new Blob([csv], { type: "text/csv" });
        const url  = URL.createObjectURL(blob);
        const a    = document.createElement("a");
        const ts   = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
        a.href     = url;
        a.download = "experiment-" + ts + ".csv";
        a.click();
        URL.revokeObjectURL(url);
      });
    }

  // ── Camera panel controls ─────────────────────────────────────────────────
  if (ui.poleLabels) {
    ui.poleLabels.addEventListener("change", () => { env.poleLabels = ui.poleLabels.checked; });
  }
  if (ui.cameraFrontOnly) {
    ui.cameraFrontOnly.addEventListener("change", () => { env.cameraFrontOnly = ui.cameraFrontOnly.checked; });
  }
  // Zoom slider → rig radius (logarithmic)
  bindPair(ui.cameraZoom, ui.cameraZoomN, parseFloat, v => {
    env.cameraZoom = clamp01(v);
    rig.st.radius = zoomToRadius(env.cameraZoom);
    rig.apply();
  }, { affectsBench: false });
  // Yaw slider → rig yaw
  bindPair(ui.cameraYaw, ui.cameraYawN, parseFloat, v => {
    env.cameraYaw = clamp(v, -Math.PI, Math.PI);
    rig.st.yaw = env.cameraYaw;
    rig.apply();
  }, { affectsBench: false });
  // Pitch slider → rig pitch
  bindPair(ui.cameraPitch, ui.cameraPitchN, parseFloat, v => {
    env.cameraPitch = clamp(v, -Math.PI / 2, Math.PI / 2);
    rig.st.pitch = env.cameraPitch;
    rig.apply();
  }, { affectsBench: false });
  if (ui.cameraComplexityLock) {
    ui.cameraComplexityLock.addEventListener("change", () => { env.cameraComplexityLock = ui.cameraComplexityLock.checked; });
  }
  if (ui.cameraFocusNode) {
    ui.cameraFocusNode.addEventListener("input", () => {
      env.cameraFocusNode = clamp(parseInt(ui.cameraFocusNode.value, 10) || 0, 0, 239);
    });
  }
  if (ui.cameraFocusNodeOn) {
    ui.cameraFocusNodeOn.addEventListener("change", () => { env.cameraFocusNodeOn = ui.cameraFocusNodeOn.checked; });
  }
  if (ui.cameraJuliaLock) {
    ui.cameraJuliaLock.addEventListener("change", () => { env.cameraJuliaLock = ui.cameraJuliaLock.checked; });
  }
  if (ui.cameraPointerFaceViewer) {
    ui.cameraPointerFaceViewer.addEventListener("change", () => {
      env.cameraPointerFaceViewer = ui.cameraPointerFaceViewer.checked;
      if (env.cameraPointerFaceViewer) env.cameraPointerCardinal = "";
      if (ui.cameraPointerCardinal) ui.cameraPointerCardinal.value = "";
    });
  }
  if (ui.cameraPointerCardinal) {
    ui.cameraPointerCardinal.addEventListener("change", () => {
      env.cameraPointerCardinal = ui.cameraPointerCardinal.value;
      if (env.cameraPointerCardinal) {
        env.cameraPointerFaceViewer = false;
        if (ui.cameraPointerFaceViewer) ui.cameraPointerFaceViewer.checked = false;
      }
    });
  }
  bindPair(ui.bathSpriteSize, ui.bathSpriteSizeN, parseFloat, v => { env.bathSpriteSize = clamp(v, 0, 400); }, { affectsBench: false });
  bindPair(ui.bathSpriteOpacity, ui.bathSpriteOpacityN, parseFloat, v => { env.bathSpriteOpacity = clamp(v, 0, 100); }, { affectsBench: false });
  bindPair(ui.bathSpriteGlow, ui.bathSpriteGlowN, parseFloat, v => { env.bathSpriteGlow = clamp(v, 0, 400); }, { affectsBench: false });
  bindPair(ui.bathSpriteIntensity, ui.bathSpriteIntensityN, parseFloat, v => { env.bathSpriteIntensity = clamp(v, 0, 400); }, { affectsBench: false });

  // Sacred geometry toggle + selector
  if (ui.sacredGeoActive) {
    ui.sacredGeoActive.addEventListener("change", () => {
      env.sacredGeoActive = ui.sacredGeoActive.checked;
      if (env.sacredGeoActive) {
        // Seed lambdaCurrent at current lambdaNow so steer starts from here
        sacredState.lambdaCurrent = state.lambdaNow || 0;
        sacredState.geoIdx = env.sacredGeoIdx;
        updateSacredResonance(sacredState.geoIdx);
        sacredState.lisiCounts = computeLisiCounts(e8LisiMap, 0.45);
      }
    });
  }
  if (ui.sacredGeoSelect) {
    ui.sacredGeoSelect.addEventListener("change", () => {
      env.sacredGeoIdx = parseInt(ui.sacredGeoSelect.value, 10);
      if (env.sacredGeoActive) {
        sacredState.geoIdx = env.sacredGeoIdx;
        updateSacredResonance(sacredState.geoIdx);
        sacredState.lisiCounts = computeLisiCounts(e8LisiMap, 0.45);
        // Reset lambda steering from current position
        sacredState.lambdaCurrent = state.lambdaNow || 0;
      }
      // Update info blurb even when inactive
      const g = SACRED_GEOMETRIES[env.sacredGeoIdx];
      if (ui.sacredGeoInfo) {
        ui.sacredGeoInfo.textContent =
          `${g.symbol} = ${g.value.toFixed(6)}  ·  ${g.form}\n` +
          `E8 subgroup: ${g.subgroup}  ·  λ_resonant = ${g.lambdaResonant.toFixed(4)}`;
      }
    });
    // Fire once on load to populate info
    ui.sacredGeoSelect.dispatchEvent(new Event("change"));
  }

  bindPair(ui.playbackRate, ui.playbackRateN, parseFloat, v => {
    state.playback.fps = clamp(Math.round(v), 1, 1200);
    if (state.playback.active) updateRenderStatus(`playing @ ${state.playback.fps} fps`);
  }, { affectsBench: false });

  if (ui.mode) {
    ui.mode.addEventListener("change", () => {
      env.mode = ui.mode.value === "B" ? "B" : "A";
      state.forceVisualRefresh = true;
      state.forceBenchPreview = true;
      syncUI();
    });
  }

  ui.lamMode.addEventListener("change", () => {
    env.lamMode = ui.lamMode.value;
    if (env.lamMode === "sweep") state.lambdaClockS = 0;
    state.pointerLocked = false;
    state.lockProgress = 0;
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
  });
  if (ui.bandPreview) {
    ui.bandPreview.addEventListener("change", () => {
      env.previewBand = ui.bandPreview.value;
      state.forceVisualRefresh = true;
      state.forceBenchPreview = true;
      syncUI();
    });
  }
  if (ui.fineStructureOn) {
    ui.fineStructureOn.addEventListener("change", () => {
      env.fineStructureOn = !!ui.fineStructureOn.checked;
      state.forceVisualRefresh = true;
      state.forceBenchPreview = true;
      syncUI();
    });
  }
  if (ui.clockOn) {
    ui.clockOn.addEventListener("change", () => {
      env.clockOn = !!ui.clockOn.checked;
      if (env.clockOn) {
        loadAtomicClockPreset(env.clockSpecies);
        env.clockOn = true;
      } else {
        resetAtomicClockState();
        state.forceVisualRefresh = true;
        state.forceBenchPreview = true;
        syncUI();
      }
    });
  }
  if (ui.clockSpecies) {
    ui.clockSpecies.addEventListener("change", () => {
      env.clockSpecies = ui.clockSpecies.value;
      if (env.clockOn) {
        loadAtomicClockPreset(env.clockSpecies);
        env.clockOn = true;
      } else {
        const preset = currentAtomicClockPreset();
        env.clockReferenceGHz = preset.referenceGHz;
        if (Number.isFinite(preset.timeScalePs)) env.tScale = preset.timeScalePs;
        resetAtomicClockState();
        state.forceVisualRefresh = true;
        state.forceBenchPreview = true;
        syncUI();
      }
    });
  }
  if (ui.clockVisualMode) {
    ui.clockVisualMode.addEventListener("change", () => {
      env.clockVisualMode = ui.clockVisualMode.value;
      if (env.clockVisualMode === "rydberg" && env.clockSpecies !== "he4") {
        env.clockSpecies = "he4";
        if (env.clockOn) {
          loadAtomicClockPreset("he4");
        } else {
          const preset = currentAtomicClockPreset();
          env.clockReferenceGHz = preset.referenceGHz;
          if (Number.isFinite(preset.timeScalePs)) env.tScale = preset.timeScalePs;
        }
      } else if (env.clockVisualMode === "atomic" && env.clockSpecies === "he4") {
        env.clockSpecies = "cs133";
        if (env.clockOn) {
          loadAtomicClockPreset("cs133");
        } else {
          const preset = currentAtomicClockPreset();
          env.clockReferenceGHz = preset.referenceGHz;
        }
      }
      state.forceVisualRefresh = true;
      syncUI();
    });
  }
  if (ui.clockEntangledOn) {
    ui.clockEntangledOn.addEventListener("change", () => {
      env.clockEntangledOn = !!ui.clockEntangledOn.checked;
      resetAtomicClockState();
      state.forceVisualRefresh = true;
      state.forceBenchPreview = true;
      syncUI();
    });
  }
  if (ui.erasureOn) {
    ui.erasureOn.addEventListener("change", () => {
      env.erasureOn = !!ui.erasureOn.checked;
      state.forceVisualRefresh = true;
      state.forceBenchPreview = true;
      syncUI();
    });
  }
  ui.u1On.addEventListener("change", () => {
    env.u1On = !!ui.u1On.checked;
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
  });
  ui.hairOn.addEventListener("change", () => {
    env.hairOn = !!ui.hairOn.checked;
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
  });
  ui.experimentBtn.addEventListener("click", () => {
    setInterfaceMode("experiment");
  });
  ui.colliderBtn.addEventListener("click", () => {
    setInterfaceMode("collider");
  });
    if (ui.bloomBtn) {
    ui.bloomBtn.addEventListener("click", () => {
      env.bloomOn = !env.bloomOn;
      state.forceVisualRefresh = true;
      syncUI();
    });
  }
  ui.colliderOn.addEventListener("change", () => {
    env.colliderOn = !!ui.colliderOn.checked;
    if (!env.colliderOn) resetColliderModeState();
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
  });
  if (ui.colliderGaugeOn) {
    ui.colliderGaugeOn.addEventListener("change", () => {
      env.colliderGaugeOn = !!ui.colliderGaugeOn.checked;
      state.forceVisualRefresh = true;
      state.forceBenchPreview = true;
      syncUI();
    });
  }
  ui.colliderStyle.addEventListener("change", () => {
    env.colliderStyle = ui.colliderStyle.value;
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
  });

  ui.elementPreset.addEventListener("change", () => {
    const preset = ELEMENTS.find(e => e.id === ui.elementPreset.value);
    if (!preset) return;
    if (preset.isOQE) {
      // OQE preset: no mass, no particles, no Higgs activation
      state.element = { symbol: "Ψ", z: 0, mass: 0, ionCharge: 0, isOQE: true };
      state.elementDerived = deriveElementState(state.element);
      state.higgsVev = 0;
      state.higgsPerturb = 0;
      state.fieldRegistry = [];
      state.forceVisualRefresh = true;
      state.forceBenchPreview = true;
      syncUI();
    } else {
      applyElement(preset.symbol, preset.z, preset.mass, 0);
    }
  });

  ui.applyElement.addEventListener("click", () => {
    applyElement(
      ui.elementSymbol.value,
      parseFloat(ui.atomicNumber.value),
      parseFloat(ui.atomicMass.value),
      parseFloat(ui.ionCharge.value)
    );
  });
  if (ui.applyClockPreset) {
    ui.applyClockPreset.addEventListener("click", () => {
      loadAtomicClockPreset(env.clockSpecies);
    });
  }
  if (ui.lockClockPeriod) {
    ui.lockClockPeriod.addEventListener("click", () => {
      lockAtomicClockPeriod(env.clockSpecies);
    });
  }

  ui.runBtn.addEventListener("click", () => {
    state.forceVisualRefresh = true;
    state.running = true;
  });
  ui.pauseBtn.addEventListener("click", () => {
    state.running = false;
    state.pointerManualLocal.copy(state.qLocal).normalize();
    state.pointerWorldCached.copy(getPointerWorldDir());
    state.forceVisualRefresh = false;
    state.forceRenderRefresh = false;
  });
  ui.stepBtn.addEventListener("click", () => {
    const lam = lambdaOfTime();
    const qState = updateQState(lam, env.bathGHz > 0 && env.tScale > 0 ? QFromEnv() : 0);
    applyKickNToN1(lam, qState);
    state.forceVisualRefresh = true;
    state.forceBenchPreview = true;
  });

  ui.resetStable.addEventListener("click", () => {
    Object.assign(env, {
      lamMode: "static",
      lamStatic: 0.92,
      lamMax: 1.0,
      lamMin: 0.0,
      lamFloor: 0.23,
      tSweep: 480,
      previewBand: "0.70-0.80",
      erasureOn: true,
      erasureGain: 1.0,
      clockOn: false,
      clockSpecies: "cs133",
      clockVisualMode: "off",
      clockReferenceGHz: 9.192631770,
      clockLambdaStepSec: 1.0,
      clockEntangledOn: true,
      clockEntGain: 1.0,
      clockGain: 1.0,
      simRate: 1.2,
      bathGHz: 833,
      tScale: 1.0,
      omegaGain: 1.0,
      gLam: 2.6,
      eps: 0.28,
      k1: 0.33,
      k2: 0.77,
      saddle: 0.335,
      kappa: 0.337,
      noether: 1.219,
      gen: "lam6",
      hairOn: true,
      hairGain: 0.52,
      polGain: 0.58,
      cancelGain: 0.85,
      whiteRad: 0.065,
      bloomOn: true,
      ...DEFAULT_UI_SETTINGS,
      u1On: true,
      u1g: 1.0,
      eAttract: 1.45,
      eRepel: 1.35,
      orbitMix: 1.2,
      cloudNoise: 0.42,
      colliderOn: false,
      colliderGaugeOn: false,
      colliderStyle: "pedagogy",
      colliderGamma: 7.0,
      colliderSeparation: 1.12,
      colliderOverlap: 0.55,
      colliderShower: 1.20,
      valenceCoreFocus: true
    });
    applyElement("C", 6, 12.0, 0);
    env.colliderOn = env.uiMode === "collider";
    state.running = false;
    syncUI();
    hardResetState();
  });

  ui.resetZero.addEventListener("click", () => {
    Object.assign(env, {
      lamMode: "static",
      lamStatic: 0.0,
      lamMax: 0.0,
      lamMin: 0.0,
      lamFloor: 0.0,
      tSweep: 480,
      previewBand: "0.70-0.80",
      erasureOn: true,
      erasureGain: 1.0,
      clockOn: false,
      clockSpecies: "cs133",
      clockVisualMode: "off",
      clockReferenceGHz: 9.192631770,
      clockLambdaStepSec: 1.0,
      clockEntangledOn: true,
      clockEntGain: 1.0,
      clockGain: 1.0,
      simRate: 1.2,
      bathGHz: 0.0,
      tScale: 0.0,
      omegaGain: 1.0,
      gLam: 0.0,
      eps: 0.0,
      k1: 0.0,
      k2: 0.0,
      saddle: 0.335,
      kappa: 0.0,
      noether: 1.219,
      gen: "lam6",
      hairOn: false,
      hairGain: 0.0,
      polGain: 0.0,
      cancelGain: 0.0,
      whiteRad: 0.065,
      bloomOn: true,
      ...DEFAULT_UI_SETTINGS,
      u1On: false,
      u1g: 0.0,
      eAttract: 0.0,
      eRepel: 0.0,
      orbitMix: 0.0,
      cloudNoise: 0.0,
      colliderOn: false,
      colliderGaugeOn: false,
      colliderStyle: "pedagogy",
      colliderGamma: 1.0,
      colliderSeparation: 1.12,
      colliderOverlap: 0.0,
      colliderShower: 0.0,
      valenceCoreFocus: true
    });
    applyElement("H", 1, 1.00782503223, 0);
    env.colliderOn = env.uiMode === "collider";
    state.running = false;
    syncUI();
    hardResetState();
  });

  ui.captureRender.addEventListener("click", () => startCapture());
  ui.playRender.addEventListener("click", () => startPlayback());
  ui.replayRender.addEventListener("click", () => replayPlayback());
  ui.stopRender.addEventListener("click", () => stopPlayback());
  ui.prevRender.addEventListener("click", () => {
    if (state.capture.frames.length === 0) return;
    stopPlayback();
    drawCaptureFrame(Math.max(0, state.capture.previewIndex - 1));
  });
  ui.nextRender.addEventListener("click", () => {
    if (state.capture.frames.length === 0) return;
    stopPlayback();
    drawCaptureFrame(Math.min(state.capture.frames.length - 1, state.capture.previewIndex + 1));
  });

  populateElements();
  applyElement("C", 6, 12.0, 0);
  syncUI();

  const clock = new THREE.Clock(true);

  const TARGET_FPS  = 30;
  const FRAME_MS    = 1000 / TARGET_FPS;  // 33.33 ms between renders
  let   _lastFrameMs = 0;

  function animate(nowRaf) {
    requestAnimationFrame(animate);
    // Throttle: skip this rAF tick if not enough time has elapsed.
    // The modulo keeps the cadence phase-stable so drift doesn't accumulate.
    if (nowRaf - _lastFrameMs < FRAME_MS) return;
    _lastFrameMs = nowRaf - ((nowRaf - _lastFrameMs) % FRAME_MS);
    const dtRealS = clamp(clock.getDelta(), 0, 0.05);
    if (dtRealS > EPS) {
      const fps = clamp(1 / dtRealS, 1, 240);
      state.liveViewFps = 0.92 * state.liveViewFps + 0.08 * fps;
    }

    const dtPhysPs = state.running ? env.simRate * dtRealS : 0;
    const dtPhysS = dtPhysPs * 1e-12;
    const isEvolving = state.running && dtPhysS > 0;
    const dtVisualS = isEvolving ? dtRealS : 0;
    if (isEvolving) {
      state.tPhysS += dtPhysS;
      state.visualTimeS += dtRealS;
    }
    if (state.running && env.lamMode === "sweep") {
      const sweepAdvance = dtRealS * Math.max(0.05, env.simRate);
      state.lambdaClockS += sweepAdvance;
      if (env.erasureOn) {
        const cycleS = Math.max(1e-6, env.tSweep);
        const halfCycleS = Math.max(1e-6, 0.5 * cycleS);
        const step = sweepAdvance / halfCycleS;
        const turnHi = 0.995;
        const turnLo = 0.005;
        if (state.erasureDirection >= 0) {
          let next = state.erasureSweepNorm + step;
          if (next >= turnHi) {
            const overshoot = next - turnHi;
            state.erasureSweepNorm = clamp01(turnHi - overshoot);
            state.erasureDirection = -1;
          } else {
            state.erasureSweepNorm = clamp01(next);
          }
        } else {
          let next = state.erasureSweepNorm - step;
          if (next <= turnLo) {
            const overshoot = turnLo - next;
            state.erasureSweepNorm = clamp01(turnLo + overshoot);
            state.erasureDirection = 1;
            state.lambdaCycleN += 1;
          } else {
            state.erasureSweepNorm = clamp01(next);
          }
        }
      }
    }

    const lam = lambdaOfTime(state.lambdaClockS);
    state.lambdaNow = lam;
    let kernel = updateDynamicKernel(lam);

    // ── E8 Breath scalar ─────────────────────────────────────────────────────
    // Raw signal: blend of Higgs symmetry-breaking amplitude, memory kernel,
    // and the .73 anti-Zeno resonance band.  Low-passed at α=0.02 so it moves
    // slowly (≈ 50-frame time constant) — purely visual, never fed back into
    // physics.  B is cosine-mapped to [0,1] for smooth pulsing.
    {
      // Use Python's breath raw signal if available, otherwise compute locally
      const rawBreath = (state.pythonE8.available && state.pythonE8.breathRaw !== null)
        ? state.pythonE8.breathRaw
        : (0.4  * clamp01(state.higgsPerturb || 0)
         + 0.3  * clamp01((state.kernelK || 1.0) / 1.75)
         + 0.3  * clamp01(state.lastBridge ? (state.lastBridge.resonance73 || 0) : 0));
      state.e8Breath  = lerp(state.e8Breath || 0, rawBreath, 0.02);
    }
    // Geometry-phase-shifted B — computed once, used in E8 draw pass below
    const _geoPhase   = env.sacredGeoActive
      ? (SACRED_GEOMETRIES[sacredState.geoIdx]?.breathPhase || 0) : 0;
    const e8B = 0.5 * (1 - Math.cos(2 * Math.PI * state.e8Breath + _geoPhase));
    // ─────────────────────────────────────────────────────────────────────────

    const qBathRaw = env.bathGHz > 0 && env.tScale > 0 ? QFromEnv() : 0;
    let qState = updateQState(lam, qBathRaw, dtRealS);
    updateQuantumErasurePath(isEvolving, qState, kernel);
    ({ qState, kernel } = applyQuantumErasureReplay(qState, kernel));
    const colliderState = updateColliderState(lam, qState, dtRealS);
    if (isEvolving && env.lamMode === "sweep" && state.lambdaCycleN !== state.prevCycleN) {
      state.prevCycleN = state.lambdaCycleN;
      state.pointerLocked = false;
      state.lockProgress = 0;
      state.basinTransfer = Math.max(0.18, 0.55 * state.basinTransfer);
      state.basinTargetLocal.copy(chooseTunnelBasin(qState));
    }
    const Q = qState.scalar;
    if (isEvolving && !(env.erasureOn && env.lamMode === "sweep" && state.erasureDirection < 0)) {
      maybeAutoKick(lam, qState);
    }
    updateQuantumMemory(qState, kernel, isEvolving);

    // ── Camera-driven pointer lock modes (visual + physics) ──────────────
    // These override pointerManualLocal every frame so physics also uses them.
    if (env.cameraPointerFaceViewer) {
      const vl = getViewerLocalDir();
      if (vl.lengthSq() > EPS) {
        state.pointerManualLocal.copy(vl.normalize());
        state.pointerLocked = false;
      }
    } else if (env.cameraPointerCardinal) {
      // World-space cardinal → local Bloch sphere space (pre-allocated, no GC)
      const _wd = _CARDINAL_DIRS[env.cameraPointerCardinal];
      if (_wd) {
        _invQTmp.copy(sphereGroup.quaternion).invert();
        _cardinalTmp.copy(_wd).applyQuaternion(_invQTmp).normalize();
        state.pointerManualLocal.copy(_cardinalTmp);
        state.pointerLocked = false;
      }
    }

    const _needPointerUpdate = isEvolving || state.forceVisualRefresh || !state.lastBridge
      || env.cameraPointerFaceViewer || !!env.cameraPointerCardinal;
    if (_needPointerUpdate) {
      state.pointerWorldCached.copy(getVisualPointerWorldDir());
    }
    pointerArrow.setDirection(state.pointerWorldCached);
    // B3: pointer marker size — scales arrow length and head proportionally
    const _ptrSz = finiteOr(env.pointerSize, 1.0);
    pointerArrow.setLength(1.12 * _ptrSz, 0.12 * _ptrSz, 0.07 * _ptrSz);

    const hol = isEvolving
      ? stepDynamics(dtPhysS, lam, Q)
      : state.lastHol;
    if (isEvolving) state.lastHol = hol;

    const psiStepState = stepPsiStandardModelBench(lam, qState, dtPhysS, isEvolving);
    enrichQuantumErasureReplayFrame(psiStepState.benchA, psiStepState.lattice, psiStepState.psiStep);
    const benchA = psiStepState.benchA;
    const lattice = psiStepState.lattice;
    const decoh = isEvolving ? updatePointerLock(dtRealS, lam, Q, benchA, qState) : state.decoherence;

    const tVisS = state.visualTimeS;
    const shouldUpdateVisuals =
      isEvolving ||
      state.forceVisualRefresh ||
      state.forceRenderRefresh ||
      !state.lastBridge ||
      !state.lastHairStats ||
      !state.lastElectronStats ||
      !state.lastSmStats;

    let bridge = state.lastBridge || computeBridgeScalars(lam, Q, benchA, lattice);
    let higgs = { vev: state.higgsVev, perturb: state.higgsPerturb };
    let hairStats = state.lastHairStats || {
      minMag: 0,
      minP: new THREE.Vector3(0, 0, 1),
      conf: 0,
      cancel: 0,
      rgb: { r: 0, g: 0, b: 0 }
    };
    let electronStats = state.lastElectronStats || {
      spread: 0,
      orbitFlux: 0,
      cluster: 0,
      effectiveMassGeV: 0,
      massFraction: 0,
      yukawa: 0,
      leptonActivation: 0,
      latentLeptonPotential: 0,
      visibleLeptonCoupling: 0
    };
    let smStats = state.lastSmStats || {
      counts: {},
      meanActivity: 0,
      photonActivation: 0,
      leptonActivation: 0,
      latentLeptonPotential: 0,
      visibleLeptonCoupling: 0,
      photonRelease: 0,
      photonTunnel: 0,
      photonLeptonActivation: 0,
      higgsPhotonLepton: 0,
      lightChannel: 0,
      fineStructureLock: 0,
      fineStructureDetune: 0,
      fineStructureVisible: 0,
      fineStructureEmLike: 0,
      gravSilentFraction: 0
    };
    let higgsBosons = {
      activation: clamp01(0.55 * state.higgsPerturb + 0.25 * state.higgsVev + 0.20 * bridge.attract),
      count: higgsBosonGroup.visible ? HIGGS_BOSON_N : 0
    };
    let protonStats = state.lastProtonStats || {
      activation: 0,
      visibleCount: 0,
      actualCount: state.elementDerived.protonCount
    };
    let clockVisualStats = { mode: env.clockVisualMode || "off", excitation: 0, collapse: 0, photonRelease: 0, tick: 0, relativeMotion: 0 };
    let colliderStats = {
      qSaddleAB: colliderState.qSaddleAB,
      overlap: colliderState.overlap,
      lambdaBoost: colliderState.lambdaBoost,
      jetMultiplicity: colliderState.jetMultiplicity,
      showerDensity: colliderState.showerDensity,
      rapidity: colliderState.rapidity,
      invariantMassGeV: state.collider.invariantMassGeV || 0,
      invariantMassNorm: state.collider.invariantMassNorm || 0,
      sprayOpening: state.collider.opening || 0
    };
    updateQTrace(qState, bridge);
    maybeRequestColliderBackend(lam, bridge);
    const shouldRequestPythonE8 = isEvolving || state.forceVisualRefresh || !state.pythonE8.available;

    if (shouldUpdateVisuals) {
      bridge = computeBridgeScalars(lam, Q, benchA, lattice);
      higgs = updateHiggsSector(tVisS, lam, qState, bridge);
      higgsBosons = updateHiggsBosonCloud(tVisS, lam, qState, bridge);
      protonStats = updateProtonMarkers(tVisS, lam, bridge, qState);
      hairStats = updateHairFlux(lam, Q, benchA, bridge);
      electronStats = updateElectrons(dtVisualS, lam, Q, tVisS, benchA, bridge);
      updateU1Shell(hairStats, electronStats, tVisS, bridge);
      updatePoles(hairStats, benchA, tVisS, bridge);
      smStats = updateStandardModelFieldCloud(tVisS, lam, bridge, hairStats, qState, benchA);
      smStats.leptonActivation = Math.max(
        finiteOr(smStats.leptonActivation, 0),
        finiteOr(electronStats.leptonActivation, 0)
      );
      smStats.latentLeptonPotential = Math.max(
        finiteOr(smStats.latentLeptonPotential, 0),
        finiteOr(electronStats.latentLeptonPotential, 0)
      );
      smStats.visibleLeptonCoupling = Math.max(
        finiteOr(smStats.visibleLeptonCoupling, 0),
        finiteOr(electronStats.visibleLeptonCoupling, 0)
      );
      smStats.photonLeptonActivation = clamp01(
        (finiteOr(smStats.photonActivation, 0) + finiteOr(smStats.leptonActivation, 0)) * 0.5
      );
      smStats.higgsPhotonLepton = clamp01(state.higgsPerturb * smStats.photonLeptonActivation);
      colliderStats = updateColliderVisuals(tVisS, lam, qState, bridge);
      if (env.colliderOn) {
        const sprayMass = computeToyInvariantMassFromSpray(state.collider, state.colliderBackend.event);
        state.collider.invariantMassGeV = sprayMass.invariantMassGeV;
        state.collider.invariantMassNorm = sprayMass.energyNorm;
        state.collider.opening = sprayMass.opening;
        colliderStats.invariantMassGeV = sprayMass.invariantMassGeV;
        colliderStats.invariantMassNorm = sprayMass.energyNorm;
        colliderStats.sprayOpening = sprayMass.opening;
      }
      updateSphereAppearance(bridge, hairStats, qState, smStats, colliderStats, benchA);
      state.lastBridge = bridge;
      state.lastHairStats = hairStats;
      state.lastElectronStats = electronStats;
      state.lastSmStats = smStats;
      state.lastProtonStats = protonStats;
      state.forceVisualRefresh = false;
      state.forceRenderRefresh = false;
      // Fire async E8 tick — throttled to ≤10 Hz (Python round-trip ~30ms;
      // no benefit firing faster than one round-trip per 100ms)
      {
        const _pnow = performance.now();
        if (shouldRequestPythonE8 && _pnow - (state.lastPythonTickMs || 0) > 100) {
          state.lastPythonTickMs = _pnow;
          firePythonE8Tick(bridge, qState, lam, kernel);
        }
      }
    }
    const kernelDomains = kernelDomainProfile(lam, bridge, kernel);
    const clockStats = computeAtomicClockState(lam, qState, bridge, kernel, dtPhysS, isEvolving);
    const entClock = computeEntangledCesiumClockState(lam, qState, bridge, kernel, clockStats, dtPhysS, isEvolving);
    clockVisualStats = updateClockVisuals(dtVisualS, tVisS, lam, qState, bridge, clockStats, entClock);
    const lambdaQ = lam * Q;
    const qcd = qcdColorFromState(getPointerLocalDir(), benchA, lam);
    const erasureWindow = currentLambdaWindow();
    const erasureLamNorm = clamp01((lam - erasureWindow.lo) / erasureWindow.span);
    const pythonLqg = state.pythonE8.available ? state.pythonE8.lqg : null;
    const pythonRuntime = state.pythonE8.available ? state.pythonE8.runtime : null;
    const liveK1 = Number.isFinite(pythonLqg?.k1) ? pythonLqg.k1 : state.k1Effective;
    const liveKs = Number.isFinite(pythonLqg?.ks) ? pythonLqg.ks : qState.saddle;
    const liveK2 = Number.isFinite(pythonLqg?.k2) ? pythonLqg.k2 : state.k2Effective;
    const liveQMem = Number.isFinite(pythonLqg?.Q_mem) ? pythonLqg.Q_mem : state.memoryKick;
    const liveKernelAbs = Number.isFinite(pythonLqg?.K_abs) ? pythonLqg.K_abs : Math.abs(kernel.K);
    const liveKernelNorm = clamp01(liveKernelAbs / (1 + liveKernelAbs));
    const displayMemoryKick = clamp(0.5 + 0.5 * finiteOr(liveQMem, 0), 0, 1);
    const displayK1Norm = clamp01(0.5 + 0.5 * finiteOr(liveK1, 0));
    const displayK2Norm = clamp01(0.5 + 0.5 * finiteOr(liveK2, 0));
    const displayKernelNorm = liveKernelNorm;
    const pythonKernel = state.pythonE8.available ? state.pythonE8.kernel : null;
    const liveKernelPanel = pythonKernel
      ? {
          epDensity: finiteOr(pythonKernel.ep_density, kernel.epDensity),
          handoff: finiteOr(pythonKernel.handoff, kernel.handoff),
          zeno: finiteOr(pythonKernel.zeno, kernelDomains.zeno),
          darwinian: finiteOr(pythonKernel.darwinian, kernelDomains.darwinian),
          classicalCapture: finiteOr(pythonKernel.classical_capture, kernelDomains.classicalCapture),
          regime: pythonKernel.regime || kernelDomains.regime,
          coalescence: finiteOr(pythonKernel.coalescence, 0),
          hyperbolic: finiteOr(pythonKernel.hyperbolic, 0),
          kSplit: finiteOr(pythonKernel.k_split, 0),
          wConf: finiteOr(pythonKernel.w_conf, 0),
          wSad: finiteOr(pythonKernel.w_sad, 0),
          wAttr: finiteOr(pythonKernel.w_attr, 0)
        }
      : {
          epDensity: kernel.epDensity,
          handoff: kernel.handoff,
          zeno: kernelDomains.zeno,
          darwinian: kernelDomains.darwinian,
          classicalCapture: kernelDomains.classicalCapture,
          regime: kernelDomains.regime,
          coalescence: 0,
          hyperbolic: 0,
          kSplit: 0,
          wConf: 0,
          wSad: 0,
          wAttr: 0
        };

    if (isEvolving) {
      pushBuf(state.conf, bridge.confine);
      pushBuf(state.attract, bridge.attract);
      pushBuf(state.cancel, hairStats.cancel);
      pushBuf(state.leak, benchA ? benchA.P2_now : 0);
      pushBuf(state.decoh, bridge.decohere);
      pushBuf(state.spread, electronStats.spread);
      pushBuf(state.orbitFlux, electronStats.orbitFlux);
      pushBuf(state.captureRisk, electronStats.cluster);
      pushBuf(state.rgbR, hairStats.rgb.r);
      pushBuf(state.rgbG, hairStats.rgb.g);
      pushBuf(state.rgbB, hairStats.rgb.b);
      pushBuf(state.qZHist, qState.zTrack);
      pushBuf(state.qTHist, qState.tTrack);
      pushBuf(state.qSaddleHist, qState.saddle);
      pushBuf(state.memoryKickHist, clamp(0.5 + 0.5 * finiteOr(liveQMem, 0), 0, 1));
      pushBuf(state.k1EffHist, clamp01(0.5 + 0.5 * finiteOr(liveK1, 0)));
      pushBuf(state.k2EffHist, clamp01(0.5 + 0.5 * finiteOr(liveK2, 0)));
      pushBuf(state.kernelHist, liveKernelNorm);
      pushBuf(state.epHist, liveKernelPanel.epDensity);
      pushBuf(state.handoffHist, liveKernelPanel.handoff);
      pushBuf(state.zenoHist, liveKernelPanel.zeno);
      pushBuf(state.darwinianHist, liveKernelPanel.darwinian);
      pushBuf(state.erasureLamHist, erasureLamNorm);
      pushBuf(state.erasureReturnHist, state.erasureDirection < 0 ? clamp01(state.erasureReturnPhase) : 0);
      pushBuf(state.erasureBackflowHist, clamp01(state.erasureBackflow));
      pushBuf(state.erasureTunnelHist, clamp01(state.erasureTunnel));
      pushBuf(state.colliderSaddleHist, colliderStats.qSaddleAB);
      pushBuf(state.colliderJetsHist, clamp01(colliderStats.jetMultiplicity / 20));
      pushBuf(state.colliderBoostHist, clamp01(colliderStats.lambdaBoost / 1.8));
      pushBuf(state.colliderEnergyHist, clamp01(state.collider.energyNorm));
      pushBuf(state.colliderKineticHist, clamp01(Math.log10(1 + Math.max(0, state.collider.beamKineticGeV || 0)) / 4));
      pushBuf(state.colliderAvailHist, clamp01(Math.log10(1 + Math.max(0, state.collider.availableCollisionGeV || 0)) / 4));
      pushBuf(state.colliderInvariantHist, clamp01(colliderStats.invariantMassNorm || 0));
      pushBuf(state.clockLockHist, clockStats.lock);
      pushBuf(state.clockBeatHist, clockStats.beatNorm);
      pushBuf(state.clockDriftHist, clockStats.driftNorm);
      pushBuf(state.clockEntHist, entClock.concurrence);

      state.liveMetrics = {
        conf: bridge.confine,
        attract: bridge.attract,
        cancel: hairStats.cancel,
        spread: electronStats.spread,
        orbitFlux: electronStats.orbitFlux,
        decoherence: bridge.decohere,
        q: qState.scalar,
        qZ: qState.zTrack,
        qT: qState.tTrack,
        lambdaQ,
        k1Eff: liveK1,
        k2Eff: liveK2,
        p3: benchA ? benchA.P2_now : 0,
        psiAbs: psiStepState.psiStep.psiAbs,
        psiPhase: psiStepState.psiStep.psiPhase,
        a3: benchA ? benchA.a3 : 0,
        a8: benchA ? benchA.a8 : 0,
        colorOrder: benchA ? benchA.colorOrder : 0,
        qLocal: { x: qState.local.x, y: qState.local.y, z: qState.local.z },
        rgb: hairStats.rgb,
        hairDefect: hairStats.minMag,
        smActivity: smStats.meanActivity,
        higgsVev: higgs.vev,
        effectiveMassMeanGeV: smStats.effectiveMassMeanGeV,
        massGenerationFraction: smStats.massGenerationFraction,
        yukawaMean: smStats.yukawaMean,
        photonActivation: smStats.photonActivation,
        leptonActivation: smStats.leptonActivation,
        latentLeptonPotential: smStats.latentLeptonPotential,
        visibleLeptonCoupling: smStats.visibleLeptonCoupling,
        photonRelease: smStats.photonRelease,
        photonTunnel: smStats.photonTunnel,
        higgsPhotonLepton: smStats.higgsPhotonLepton,
        lightChannel: smStats.lightChannel,
        lightLuminance: smStats.lightLuminance,
        lightPropagation: smStats.lightPropagation,
        valenceMotion: smStats.valenceMotion,
        collisionRadiance: smStats.collisionRadiance,
        alphaLock: smStats.fineStructureLock || state.alphaProfile.lock,
        alphaDetune: smStats.fineStructureDetune || state.alphaProfile.detune,
        alphaVisible: smStats.fineStructureVisible || state.alphaProfile.visible,
        alphaEmLike: smStats.fineStructureEmLike || state.alphaProfile.emLike,
        clockLock: clockStats.lock,
        clockBeatNorm: clockStats.beatNorm,
        clockDriftNorm: clockStats.driftNorm,
        clockDetuneMHz: clockStats.detuneMHz,
        atomicSeconds: clockStats.atomicSeconds,
        lambdaSeconds: clockStats.lambdaSeconds,
        entanglement: entClock.concurrence,
        singletWeight: entClock.singletWeight,
        coherenceMatch: bridge.coherenceMatch,
        resonance73: bridge.resonance73,
        diffusion73: bridge.diffusion73,
        reemerge74: bridge.reemerge74,
        quasi73: bridge.quasi73,
        kernelK: displayKernelNorm,
        epDensity: liveKernelPanel.epDensity,
        antiZenoHandoff: liveKernelPanel.handoff,
        zenoDomain: liveKernelPanel.zeno,
        darwinianDomain: liveKernelPanel.darwinian,
        classicalCapture: liveKernelPanel.classicalCapture,
        erasureDirection: state.erasureDirection,
        erasureCollision: state.erasureCollision,
        erasureBackflow: state.erasureBackflow,
        erasureTunnel: state.erasureTunnel,
        restEnergyGeV: state.collider.beamRestGeV || computeMassEnergyBudget(state.elementDerived, env.colliderGamma, 0).beamRestGeV,
        beamTotalGeV: state.collider.beamTotalGeV || 0,
        beamKineticGeV: state.collider.beamKineticGeV || 0,
        availableCollisionGeV: state.collider.availableCollisionGeV || 0,
        colliderEnergyNorm: state.collider.energyNorm || 0,
        invariantMassGeV: colliderStats.invariantMassGeV || 0,
        invariantMassNorm: colliderStats.invariantMassNorm || 0,
        darkFraction: smStats.darkFraction,
        luminousFraction: smStats.luminousFraction,
        gravSilentFraction: smStats.gravSilentFraction,
        colliderSaddle: colliderStats.qSaddleAB,
        colliderJets: colliderStats.jetMultiplicity,
        colliderBoost: colliderStats.lambdaBoost
      };
    }

    const benchMode = activeBenchMode();
    renderPlotTitle(ui.t1, benchMode === "B"
      ? [{ label: "Q z", color: PLOT_SERIES_COLORS[0] }, { label: "Q t", color: PLOT_SERIES_COLORS[1] }, { label: "Q saddle", color: PLOT_SERIES_COLORS[2] }]
      : [{ label: "R² a1~rx", color: PLOT_SERIES_COLORS[0] }, { label: "R² a2~ry", color: PLOT_SERIES_COLORS[1] }, { label: "R² a3~rz", color: PLOT_SERIES_COLORS[2] }]);
    renderPlotTitle(ui.t2, benchMode === "B"
      ? [{ label: "memoryKick", color: PLOT_SERIES_COLORS[0] }, { label: "k1Eff", color: PLOT_SERIES_COLORS[1] }, { label: "k2Eff", color: PLOT_SERIES_COLORS[2] }]
      : [{ label: "Leakage P3", color: PLOT_SERIES_COLORS[0] }, { label: "Decoherence", color: PLOT_SERIES_COLORS[1] }, { label: "Entropy", color: PLOT_SERIES_COLORS[2] }]);
    renderPlotTitle(ui.t3, [
      { label: "Wilson loop W1", color: PLOT_SERIES_COLORS[0] },
      { label: "Wilson loop W2", color: PLOT_SERIES_COLORS[1] }
    ]);
    renderPlotTitle(ui.t4, [
      { label: "Confine", color: PLOT_SERIES_COLORS[0] },
      { label: "Attract", color: PLOT_SERIES_COLORS[1] },
      { label: "Decohere", color: PLOT_SERIES_COLORS[2] }
    ]);
    renderPlotTitle(ui.t5, [
      { label: "Spread", color: PLOT_SERIES_COLORS[0] },
      { label: "Orbit flux", color: PLOT_SERIES_COLORS[1] },
      { label: "Capture risk", color: PLOT_SERIES_COLORS[2] }
    ]);
    renderPlotTitle(ui.t6, [
      { label: "RGB R", color: "rgba(255,82,82,0.95)" },
      { label: "RGB G", color: "rgba(77,227,107,0.95)" },
      { label: "RGB B", color: "rgba(88,146,255,0.95)" },
      { label: "Plaquette", color: "rgba(255,214,92,0.95)" }
    ]);
    renderPlotTitle(ui.tKernel, [
      { label: "K", color: "rgba(255,196,92,0.95)" },
      { label: "EP density", color: "rgba(191,225,255,0.95)" },
      { label: "anti-Zeno", color: "rgba(255,122,122,0.95)" },
      { label: "Zeno domain", color: "rgba(188,136,255,0.95)" },
      { label: "Darwinian domain", color: "rgba(167,255,132,0.94)" }
    ]);
    renderPlotTitle(ui.tErasure, [
      { label: "lambda window", color: "rgba(255,212,90,0.96)" },
      { label: "return", color: "rgba(191,225,255,0.96)" },
      { label: "backflow", color: "rgba(255,122,122,0.96)" },
      { label: "tunnel", color: "rgba(167,255,132,0.94)" }
    ]);
    renderPlotTitle(ui.tCollider, [
      { label: "Q_saddle(AB)", color: PLOT_SERIES_COLORS[0] },
      { label: "jet multiplicity", color: PLOT_SERIES_COLORS[1] },
      { label: "lambda boost", color: PLOT_SERIES_COLORS[2] }
    ]);
    renderPlotTitle(ui.tColliderEnergy, [
      { label: "energy norm", color: "rgba(255,196,92,0.95)" },
      { label: "toy invariant mass", color: "rgba(255,120,120,0.90)" },
      { label: "available collision", color: "rgba(196,238,255,0.92)" }
    ]);
    renderPlotTitle(ui.tClock, [
      { label: "lock quality", color: "rgba(167,255,132,0.94)" },
      { label: "1 Hz tick / phase", color: "rgba(191,225,255,0.96)" },
      { label: "drift", color: "rgba(255,122,122,0.96)" },
      { label: "entanglement", color: "rgba(255,132,220,0.96)" }
    ]);
    renderPlotTitle(ui.tTrace, [
      { label: "Q tomography trace", color: "#ffd45a" }
    ]);
    if (benchMode === "B") {
      plotSeries(ui.plot1, [
        seriesWithPreview(state.qZHist, qState.zTrack, !isEvolving),
        seriesWithPreview(state.qTHist, qState.tTrack, !isEvolving),
        seriesWithPreview(state.qSaddleHist, qState.saddle, !isEvolving)
      ], 0, 1);
      plotSeries(ui.plot2, [
        seriesWithPreview(state.memoryKickHist, displayMemoryKick, !isEvolving),
        seriesWithPreview(state.k1EffHist, displayK1Norm, !isEvolving),
        seriesWithPreview(state.k2EffHist, displayK2Norm, !isEvolving)
      ], 0, 1);
    } else {
      plotSeries(ui.plot1, [
        seriesWithPreview(state.r2a1, benchA ? benchA.R2_1 : 0, !isEvolving),
        seriesWithPreview(state.r2a2, benchA ? benchA.R2_2 : 0, !isEvolving),
        seriesWithPreview(state.r2a3, benchA ? benchA.R2_3 : 0, !isEvolving)
      ], 0, 1);
      plotSeries(ui.plot2, [
        seriesWithPreview(state.P2, benchA ? benchA.P2_now : 0, !isEvolving),
        seriesWithPreview(state.decoh, bridge.decohere, !isEvolving),
        seriesWithPreview(state.S, benchA ? benchA.Sproxy : 0, !isEvolving)
      ], 0, 1);
    }
    plotSeries(ui.plot3, [
      seriesWithPreview(state.W1, lattice ? lattice.W1 : 0, !isEvolving),
      seriesWithPreview(state.W2, lattice ? lattice.W2 : 0, !isEvolving)
    ], -1, 1);
    plotSeries(ui.plot4, [
      seriesWithPreview(state.conf, bridge.confine, !isEvolving),
      seriesWithPreview(state.attract, bridge.attract, !isEvolving),
      seriesWithPreview(state.decoh, bridge.decohere, !isEvolving)
    ], 0, 1);
    plotSeries(ui.plot5, [
      seriesWithPreview(state.spread, electronStats.spread, !isEvolving),
      seriesWithPreview(state.orbitFlux, electronStats.orbitFlux, !isEvolving),
      seriesWithPreview(state.captureRisk, electronStats.cluster, !isEvolving)
    ], 0, 1);
    plotSeries(ui.plot6, [
      seriesWithPreview(state.rgbR, hairStats.rgb.r, !isEvolving),
      seriesWithPreview(state.rgbG, hairStats.rgb.g, !isEvolving),
      seriesWithPreview(state.rgbB, hairStats.rgb.b, !isEvolving),
      seriesWithPreview(state.plaq, lattice ? lattice.plaq : 0, !isEvolving)
    ], 0, 1, [
      "rgba(255,82,82,0.95)",
      "rgba(77,227,107,0.95)",
      "rgba(88,146,255,0.95)",
      "rgba(255,214,92,0.95)"
    ]);
    if (ui.kernelPlot) {
      plotSeries(ui.kernelPlot, [
        seriesWithPreview(state.kernelHist, displayKernelNorm, !isEvolving),
        seriesWithPreview(state.epHist, liveKernelPanel.epDensity, !isEvolving),
        seriesWithPreview(state.handoffHist, liveKernelPanel.handoff, !isEvolving),
        seriesWithPreview(state.zenoHist, liveKernelPanel.zeno, !isEvolving),
        seriesWithPreview(state.darwinianHist, liveKernelPanel.darwinian, !isEvolving)
      ], 0, 1, [
        "rgba(255,196,92,0.95)",
        "rgba(191,225,255,0.95)",
        "rgba(255,122,122,0.95)",
        "rgba(188,136,255,0.95)",
        "rgba(167,255,132,0.94)"
      ]);
    }
    if (ui.erasurePlot) {
      plotSeries(ui.erasurePlot, [
        seriesWithPreview(state.erasureLamHist, erasureLamNorm, !isEvolving),
        seriesWithPreview(state.erasureReturnHist, state.erasureDirection < 0 ? clamp01(state.erasureReturnPhase) : 0, !isEvolving),
        seriesWithPreview(state.erasureBackflowHist, clamp01(state.erasureBackflow), !isEvolving),
        seriesWithPreview(state.erasureTunnelHist, clamp01(state.erasureTunnel), !isEvolving)
      ], 0, 1, [
        "rgba(255,212,90,0.96)",
        "rgba(191,225,255,0.96)",
        "rgba(255,122,122,0.96)",
        "rgba(167,255,132,0.94)"
      ]);
    }
    plotSeries(ui.colliderPlot, [state.colliderSaddleHist, state.colliderJetsHist, state.colliderBoostHist], 0, 1);
    if (ui.colliderEnergyPlot) {
      plotSeries(ui.colliderEnergyPlot, [
        seriesWithPreview(state.colliderEnergyHist, clamp01(state.collider.energyNorm || 0), !isEvolving),
        seriesWithPreview(state.colliderInvariantHist, clamp01(colliderStats.invariantMassNorm || 0), !isEvolving),
        seriesWithPreview(state.colliderAvailHist, clamp01(Math.log10(1 + Math.max(0, state.collider.availableCollisionGeV || 0)) / 4), !isEvolving)
      ], 0, 1, [
        "rgba(255,196,92,0.95)",
        "rgba(255,120,120,0.90)",
        "rgba(196,238,255,0.92)"
      ]);
    }
    if (ui.clockPlot) {
      plotSeries(ui.clockPlot, [
        seriesWithPreview(state.clockLockHist, clockStats.lock, !isEvolving),
        seriesWithPreview(state.clockBeatHist, clockStats.beatNorm, !isEvolving),
        seriesWithPreview(state.clockDriftHist, clockStats.driftNorm, !isEvolving),
        seriesWithPreview(state.clockEntHist, entClock.concurrence, !isEvolving)
      ], 0, 1, [
        "rgba(167,255,132,0.94)",
        "rgba(191,225,255,0.96)",
        "rgba(255,122,122,0.96)",
        "rgba(255,132,220,0.96)"
      ]);
    }

    const tps = env.bathGHz > 0 ? tDecPs() : Infinity;
    const windAmp = env.gLam * lam * Q;
    const purity = clamp(mPurity(state.rho3), 0, 1);
    const bloch = benchA ? benchA.r : getPointerLocalDir();
    const totalCharge = state.element.z - env.eN;
    const screeningLength = estimateScreeningLength(bridge);
    const activeSectors = activeStandardModelSectors(bridge, qState);
    const lattice2x2 = lattice?.sample2x2;
    const massEnergy = computeMassEnergyBudget(
      state.elementDerived,
      env.colliderGamma,
      env.colliderOn ? Math.max(state.collider.trackProgress, state.collider.overlap) : 0
    );
    const previewBand = previewBandState(lam);
    const nowMs = performance.now();
    const shouldRefreshDiag = state.running
      ? (nowMs - state.lastDiagUpdateMs >= 125)
      : (state.forceVisualRefresh || nowMs - state.lastDiagUpdateMs >= 125 || !state.diagCache.main);

    if (shouldRefreshDiag) {
      const qtAlphaEl = document.getElementById("qt-alpha");
      const qtOmegaEl = document.getElementById("qt-omegac");
      const qtTempEl = document.getElementById("qt-tempk");
      const qtBathExpEl = document.getElementById("qt-s");
      const qtPowerEl = document.getElementById("qt-power");
      const qtLqgEl = document.getElementById("qt-lqg");
      const qtE8El = document.getElementById("qt-e8");
      const qtAlpha = finiteOr(parseFloat(qtAlphaEl?.value), 0.382);
      const qtOmegaC = finiteOr(parseFloat(qtOmegaEl?.value), env.bathGHz || 833);
      const qtTempK = Math.max(0.001, finiteOr(parseFloat(qtTempEl?.value), 300));
      const qtBathExp = finiteOr(parseFloat(qtBathExpEl?.value), 1.0);
      const qtPsiPower = Math.max(1, Math.round(finiteOr(parseFloat(qtPowerEl?.value), 4)));
      const qtLqgOn = qtLqgEl ? !!qtLqgEl.checked : true;
      const qtE8On = qtE8El ? !!qtE8El.checked : true;
      const qtBackendMode = state.pythonE8?.qtomo
        ? (state.pythonE8?.available ? "backend live" : "backend qtomo")
        : "local fallback";
      const qtBackendOrigin = state.pythonE8?.backendOrigin || "pending";
      const qtJuliaAct = finiteOr(state.pythonE8?.juliaOverride?.act, env.e8JuliaAct);
      const pythonQtomo = state.pythonE8?.qtomo || null;
      const pythonThermal = state.pythonE8?.thermal || null;
      const K_B_J = 1.380649e-23;
      const H_J_S = 6.62607015e-34;
      const uiThermalFreqGHz = (K_B_J * qtTempK / H_J_S) * 1e-9;
      const uiBetaHbarOmegaC = (H_J_S * qtOmegaC * 1e9) / (K_B_J * qtTempK);
      const uiOccRatio = Math.max(1e-9, qtOmegaC / Math.max(1e-9, uiThermalFreqGHz));
      const uiBoseOcc = uiOccRatio > 60 ? 0 : (uiOccRatio < 1e-6 ? 1 / uiOccRatio : 1 / Math.expm1(uiOccRatio));
      const uiHalfRatio = 0.5 * uiOccRatio;
      const uiCoth = uiHalfRatio > 30 ? 1 : (uiHalfRatio < 1e-4 ? ((1 / uiHalfRatio) + (uiHalfRatio / 3)) : (Math.cosh(uiHalfRatio) / Math.max(1e-9, Math.sinh(uiHalfRatio))));
      const thermalSource = pythonThermal ? "backend" : "ui";
      const thermalTempK = finiteOr(pythonThermal?.temp_k, qtTempK);
      const thermalRegime = pythonThermal?.regime || (uiBetaHbarOmegaC >= 2 ? "quantum" : (uiBetaHbarOmegaC >= 0.5 ? "crossover" : "classical"));
      const thermalBathClass = formatThermalBathClass(thermalRegime);
      const thermalBetaHbarOmegaC = finiteOr(pythonThermal?.beta_hbar_omega_c, uiBetaHbarOmegaC);
      const thermalBoseOcc = finiteOr(pythonThermal?.bose_occ_omega_c, uiBoseOcc);
      const thermalCoth = finiteOr(pythonThermal?.coth_omega_c, uiCoth);
      const thermalModel = pythonThermal?.model || "ui-pending";
      const thermalKernelMode = pythonThermal?.kernel_mode || "ui-pending";
      const runtimeStepsNow = finiteOr(pythonRuntime?.steps, 0);
      const livePhaseState = resolveMeasurementPhaseState({
        lam,
        qState,
        bridge,
        higgs,
        kernelPanel: liveKernelPanel
      });
      const liveQtomoCycle = finiteOr(pythonQtomo?.cycle, 0);
      const liveBathPhase = finiteOr(pythonQtomo?.bathPhase, 0.0);
      const liveDriveX = finiteOr(pythonQtomo?.thermalDriveX, 0.0);
      const liveDriveY = finiteOr(pythonQtomo?.thermalDriveY, 0.0);
      const liveThermalFactor = finiteOr(pythonQtomo?.thermalFactor, 1.0);
      const liveThermalDrive = finiteOr(pythonQtomo?.thermalDrive, 0.0);
      const liveThermalMemKick = finiteOr(pythonQtomo?.memKick, 0.0);
      const liveT1Thermal = finiteOr(pythonQtomo?.T1_thermal, 0.0);
      const liveT2Thermal = finiteOr(pythonQtomo?.T2_thermal, 0.0);
      const liveTDec = finiteOr(pythonQtomo?.t_dec, 0.0);
      const liveBathAmp = finiteOr(pythonQtomo?.bath_amp_eff, 0.0);
      const liveQtomoZ = finiteOr(pythonQtomo?.zTrack, qState.zTrack);
      const liveQtomoT = finiteOr(pythonQtomo?.tTrack, qState.tTrack);
      const liveQtomoLambdaQ = finiteOr(pythonQtomo?.lambdaQ, lambdaQ);
      const liveThermalPacket = pythonQtomo ? "backend-step" : "waiting";

      const qtLiveSourceEl = document.getElementById("qt-live-source");
      const qtLiveStepEl = document.getElementById("qt-live-step");
      const qtLiveCycleEl = document.getElementById("qt-live-cycle");
      const qtLiveBPhaseEl = document.getElementById("qt-live-bphase");
      const qtLiveDriveEl = document.getElementById("qt-live-drive");
      const qtLiveMemKickEl = document.getElementById("qt-live-memkick");
      const qtLiveLqEl = document.getElementById("qt-live-lq");
      const qtLiveZEl = document.getElementById("qt-live-z");
      const qtLiveTEl = document.getElementById("qt-live-t");
      if (qtLiveSourceEl) qtLiveSourceEl.textContent = liveThermalPacket;
      if (qtLiveStepEl) qtLiveStepEl.textContent = runtimeStepsNow.toFixed(0);
      if (qtLiveCycleEl) qtLiveCycleEl.textContent = liveQtomoCycle.toFixed(0);
      if (qtLiveBPhaseEl) qtLiveBPhaseEl.textContent = liveBathPhase.toFixed(4);
      if (qtLiveDriveEl) qtLiveDriveEl.textContent = liveThermalDrive.toFixed(4);
      if (qtLiveMemKickEl) qtLiveMemKickEl.textContent = liveThermalMemKick.toFixed(4);
      if (qtLiveLqEl) qtLiveLqEl.textContent = liveQtomoLambdaQ.toFixed(4);
      if (qtLiveZEl) qtLiveZEl.textContent = liveQtomoZ.toFixed(4);
      if (qtLiveTEl) qtLiveTEl.textContent = liveQtomoT.toFixed(4);

      // Setup row: update from current control values (control-derived, not backend-live).
      // Mirrors Python _derive_bath(): omega_c_eff = omega_c>50 ? omega_c/1000 : omega_c
      const qtOmegaCEff = qtOmegaC > 50 ? qtOmegaC / 1000 : qtOmegaC;
      const uiT1Setup = 1.0 / Math.max(1e-15, Math.PI * qtAlpha * qtOmegaCEff * qtOmegaCEff);
      const uiBathAmpSetup = Math.sqrt(Math.max(1e-15, qtAlpha * qtOmegaCEff));
      // omega_T in rad/ps = (k_B*T/hbar) * 1e-12 = 2*pi * uiThermalFreqGHz * 1e-3
      const uiOmegaTRadPs = 2 * Math.PI * uiThermalFreqGHz * 1e-3;
      const qtT1DispEl  = document.getElementById("qt-t1-disp");
      const qtBaDispEl  = document.getElementById("qt-ba-disp");
      const qtBfDispEl  = document.getElementById("qt-bf-disp");
      const qtOtDispEl  = document.getElementById("qt-ot-disp");
      const qtBhwDispEl = document.getElementById("qt-bhw-disp");
      const qtNbDispEl  = document.getElementById("qt-nb-disp");
      const qtCothDispEl  = document.getElementById("qt-coth-disp");
      const qtRegimeDispEl = document.getElementById("qt-regime-disp");
      if (qtT1DispEl)   qtT1DispEl.textContent   = uiT1Setup.toFixed(3);
      if (qtBaDispEl)   qtBaDispEl.textContent   = uiBathAmpSetup.toFixed(3);
      if (qtBfDispEl)   qtBfDispEl.textContent   = qtOmegaC.toFixed(0);
      if (qtOtDispEl)   qtOtDispEl.textContent   = uiOmegaTRadPs.toFixed(2);
      if (qtBhwDispEl)  qtBhwDispEl.textContent  = uiBetaHbarOmegaC.toFixed(3);
      if (qtNbDispEl)   qtNbDispEl.textContent   = uiBoseOcc.toFixed(3);
      if (qtCothDispEl) qtCothDispEl.textContent = uiCoth.toFixed(3);
      if (qtRegimeDispEl) qtRegimeDispEl.textContent = thermalBathClass;

      const mainText =
        `Run\n` +
        `  running=${state.running}  mode=${env.lamMode}  bench=${activeBenchMode()}  n=${state.shotN}  cycle=${state.lambdaCycleN}\n` +
        `  lambda=${lam.toFixed(4)}  sweep=${env.lamMin.toFixed(3)}→${env.lamMax.toFixed(3)}  bathFloor=${env.lamFloor.toFixed(3)}  phase=${state.cycleShot.toFixed(3)}\n` +
        `  Q=${Q.toFixed(5)}  z=${qState.zTrack.toFixed(3)}  t=${qState.tTrack.toFixed(3)}  saddle=${qState.saddle.toFixed(3)}\n` +
        `  memoryKick=${state.memoryKick.toFixed(4)}  k1Eff=${finiteOr(liveK1, 0).toFixed(4)}  ks=${finiteOr(liveKs, 0).toFixed(4)}  k2Eff=${finiteOr(liveK2, 0).toFixed(4)}\n` +
        `  basinTarget=${poleNameForAxis(state.basinTargetLocal)}  locked=${state.pointerLocked}  decohere=${decoh.toFixed(4)}\n` +
        `  bath=${env.bathGHz.toFixed(3)} GHz  period=${isFinite(periodPsFromGHz(env.bathGHz)) ? periodPsFromGHz(env.bathGHz).toFixed(3) : "∞"} ps  t_dec=${isFinite(tps) ? tps.toFixed(3) : "∞"} ps\n` +
        `  thermal bath(${thermalSource}) T=${thermalTempK.toFixed(3)} K  bathClass=${thermalBathClass}  beta*hbar*omega_c=${thermalBetaHbarOmegaC.toFixed(4)}  nB=${thermalBoseOcc.toFixed(4)}  coth=${thermalCoth.toFixed(4)}\n` +
        `  thermal live(${liveThermalPacket}) step=${runtimeStepsNow.toFixed(0)}  cycle=${liveQtomoCycle.toFixed(0)}  bathPhase=${liveBathPhase.toFixed(4)}  driveXY=(${liveDriveX.toFixed(4)}, ${liveDriveY.toFixed(4)})  memKick=${liveThermalMemKick.toFixed(4)}\n` +
        `  phaseState=${livePhaseState}  antiZeno=${liveKernelPanel.handoff.toFixed(4)}  zeno=${liveKernelPanel.zeno.toFixed(4)}  darwinian=${liveKernelPanel.darwinian.toFixed(4)}  capture=${liveKernelPanel.classicalCapture.toFixed(4)}\n` +
        `  thermal state factor=${liveThermalFactor.toFixed(4)}  bathAmp=${liveBathAmp.toFixed(4)}  LambdaQ=${liveQtomoLambdaQ.toFixed(4)}  z=${liveQtomoZ.toFixed(4)}  t=${liveQtomoT.toFixed(4)}  T1=${liveT1Thermal.toFixed(4)}  T2=${liveT2Thermal.toFixed(4)}\n` +
        `  qtomo lambda=${env.qtomoLambdaOn ? "on" : "off"}  memory=${env.qtomoMemoryOn ? "on" : "off"}  kRunning=${env.qtomoKRunning ? "on" : "off"}  backendSteps=${runtimeStepsNow.toFixed(0)}`;

      const fieldText =
        `Field feeds\n` +
        `  confine=${bridge.confine.toFixed(4)}  attract=${bridge.attract.toFixed(4)}  decohere=${bridge.decohere.toFixed(4)}\n` +
        `  q=${qState.scalar.toFixed(4)}  z=${qState.zTrack.toFixed(4)}  t=${qState.tTrack.toFixed(4)}  mem=${qState.memory.toFixed(4)}  LambdaQ=${lambdaQ.toFixed(4)}\n` +
        (pythonLqg
          ? `  qtomo K_abs=${finiteOr(pythonLqg.K_abs, 0).toFixed(5)}  K_eff=${finiteOr(pythonLqg.K_eff, 0).toFixed(5)}  Q_mem=${finiteOr(pythonLqg.Q_mem, 0).toFixed(6)}  U_K=${finiteOr(pythonLqg.U_K, 0).toFixed(6)}\n`
          : "") +
        `  quantumErasure=${env.erasureOn ? "on" : "off"}  direction=${state.erasureDirection < 0 ? "return" : "forward"}  backflow=${state.erasureBackflow.toFixed(4)}\n` +
        `  higgsVev=${state.higgsVev.toFixed(4)}  higgsPerturb=${state.higgsPerturb.toFixed(4)}  higgsBosons=${higgsBosons.count}\n` +
        `  mEffMean=${smStats.effectiveMassMeanGeV.toFixed(4)} GeV  massFrac=${smStats.massGenerationFraction.toFixed(4)}  yukawaMean=${smStats.yukawaMean.toExponential(3)}\n` +
        `  λ.73 res=${bridge.resonance73.toFixed(4)}  diffuse=${bridge.diffusion73.toFixed(4)}  reemerge=${bridge.reemerge74.toFixed(4)}  quasi=${bridge.quasi73.toFixed(4)}\n` +
        `  α=${state.alphaProfile.alpha0.toFixed(6)}  100α=${state.alphaProfile.alpha100.toFixed(4)}  detune=${state.alphaProfile.detune.toFixed(4)}\n` +
        `  alphaLock=${state.alphaProfile.lock.toFixed(4)}  emLike=${state.alphaProfile.emLike.toFixed(4)}  eReg=${state.alphaProfile.regulation.toFixed(4)}\n` +
        `  previewBand=${previewBand.label}  gate=${previewBand.gate.toFixed(4)}  phase=${previewBand.phase.toFixed(4)}  inside=${previewBand.inside ? "yes" : "no"}\n` +
        `  photonAct=${smStats.photonActivation.toFixed(4)}  leptonLat=${smStats.latentLeptonPotential.toFixed(4)}  leptonVis=${smStats.visibleLeptonCoupling.toFixed(4)}\n` +
        `  leptonAct=${smStats.leptonActivation.toFixed(4)}  photonRelease=${smStats.photonRelease.toFixed(4)}  photonTunnel=${smStats.photonTunnel.toFixed(4)}  higgs↔EM=${smStats.higgsPhotonLepton.toFixed(4)}\n` +
        `  lightChan=${finiteOr(smStats.lightChannel, 0).toFixed(4)}  lightLum=${smStats.lightLuminance.toFixed(4)}  lightProp=${smStats.lightPropagation.toFixed(4)}  valenceMotion=${smStats.valenceMotion.toFixed(4)}  collisionLight=${smStats.collisionRadiance.toFixed(4)}\n` +
        `  luminousFrac=${smStats.luminousFraction.toFixed(4)}  darkFrac=${smStats.darkFraction.toFixed(4)}  gravSilentFrac=${smStats.gravSilentFraction.toFixed(4)}\n` +
        `  qBathNorm=${qState.bath.toFixed(4)}  qBathRaw=${qBathRaw.toFixed(4)}  wind=${windAmp.toFixed(4)}\n` +
        `  cancellation=${hairStats.cancel.toFixed(4)}  screening=${bridge.screen.toFixed(4)}\n` +
        `  spread=${electronStats.spread.toFixed(4)}  orbitFlux=${electronStats.orbitFlux.toFixed(4)}  captureRisk=${electronStats.cluster.toFixed(4)}\n` +
        `  pointerRGB=(${qcd.r.toFixed(4)}, ${qcd.g.toFixed(4)}, ${qcd.b.toFixed(4)})\n` +
        `  rgbHair=(${hairStats.rgb.r.toFixed(4)}, ${hairStats.rgb.g.toFixed(4)}, ${hairStats.rgb.b.toFixed(4)})\n` +
        `  defectPole=(${hairStats.minP.x.toFixed(3)}, ${hairStats.minP.y.toFixed(3)}, ${hairStats.minP.z.toFixed(3)})`;

      const benchText =
        `Bench\n` +
        `  R²=(${benchA ? benchA.R2_1.toFixed(4) : "0.0000"}, ${benchA ? benchA.R2_2.toFixed(4) : "0.0000"}, ${benchA ? benchA.R2_3.toFixed(4) : "0.0000"})\n` +
        `  P3=${benchA ? benchA.P2_now.toFixed(4) : "0.0000"}  entropy=${benchA ? benchA.Sproxy.toFixed(4) : "0.0000"}\n` +
        `  <lambda3>=${benchA ? benchA.a3.toFixed(4) : "0.0000"}  <lambda8>=${benchA ? benchA.a8.toFixed(4) : "0.0000"}  colorOrder=${benchA ? benchA.colorOrder.toFixed(4) : "0.0000"}\n` +
        `  beta=${lattice ? lattice.beta.toFixed(4) : "0.0000"}  plaq=${lattice ? lattice.plaq.toFixed(4) : "0.0000"}\n` +
        `  W1=${lattice ? lattice.W1.toFixed(4) : "0.0000"}  W2=${lattice ? lattice.W2.toFixed(4) : "0.0000"}`;

      const darkText =
        `Dark vs luminous\n` +
        `  lambda=${lam.toFixed(4)}  higgsPerturb=${state.higgsPerturb.toFixed(4)}  higgsVev=${state.higgsVev.toFixed(4)}\n` +
        `  α=${state.alphaProfile.alpha0.toFixed(6)}  100α=${state.alphaProfile.alpha100.toFixed(4)}  alphaLock=${state.alphaProfile.lock.toFixed(4)}\n` +
        `  photonActivation=${smStats.photonActivation.toFixed(4)}  photonRelease=${smStats.photonRelease.toFixed(4)}  photonTunnel=${smStats.photonTunnel.toFixed(4)}\n` +
        `  leptonLat=${smStats.latentLeptonPotential.toFixed(4)}  leptonVis=${smStats.visibleLeptonCoupling.toFixed(4)}\n` +
        `  higgs↔EM integrated=${smStats.higgsPhotonLepton.toFixed(4)}  gravSilentFrac=${smStats.gravSilentFraction.toFixed(4)}\n` +
        `  luminousWeight=${smStats.luminousWeight.toFixed(4)}  darkWeight=${smStats.darkWeight.toFixed(4)}\n` +
        `  luminousFraction=${smStats.luminousFraction.toFixed(4)}  darkFraction=${smStats.darkFraction.toFixed(4)}\n` +
        `  darkBand@0.361=${(Math.abs(lam - 0.361) <= 0.01 && smStats.darkFraction > smStats.luminousFraction) ? "active" : "not dominant"}`;

      const isotopeLabel = currentIsotopeLabel();

      const energyText =
        `Mass-energy\n` +
        `  isotope=${isotopeLabel}\n` +
        `  single proton mc²=${massEnergy.protonSingleGeV.toFixed(6)} GeV  single neutron mc²=${massEnergy.neutronSingleGeV.toFixed(6)} GeV  single electron mc²=${massEnergy.electronSingleGeV.toFixed(6)} GeV\n` +
        `  α=${state.alphaProfile.alpha0.toFixed(6)}  100α=${state.alphaProfile.alpha100.toFixed(4)}  detune=${state.alphaProfile.detune.toFixed(4)}\n` +
        `  alphaLock=${state.alphaProfile.lock.toFixed(4)}  visibleEM=${state.alphaProfile.visible.toFixed(4)}  emLike=${state.alphaProfile.emLike.toFixed(4)}\n` +
        `  field mEffMean=${smStats.effectiveMassMeanGeV.toFixed(4)} GeV  massFrac=${smStats.massGenerationFraction.toFixed(4)}  yukawaMean=${smStats.yukawaMean.toExponential(3)}\n` +
        `  free ${state.elementDerived.protonCount}p=${massEnergy.protonRestGeV.toFixed(4)} GeV  free ${state.elementDerived.neutronCount}n=${massEnergy.neutronRestGeV.toFixed(4)} GeV  free ${state.elementDerived.electronCount}e=${massEnergy.electronRestGeV.toFixed(4)} GeV\n` +
        `  free constituent total=${massEnergy.totalRestGeV.toFixed(4)} GeV  bound atomic mass=${massEnergy.boundAtomicMassGeV.toFixed(4)} GeV\n` +
        `  binding energy=${(massEnergy.bindingEnergyGeV * 1000).toFixed(3)} MeV  atomic mass=${state.element.mass.toFixed(9)} u\n` +
        `  gamma=${env.colliderGamma.toFixed(3)}  beam rest=${massEnergy.beamRestGeV.toFixed(4)} GeV  beam total=${(state.collider.beamTotalGeV || massEnergy.beamTotalGeV).toFixed(4)} GeV\n` +
        `  beam kinetic=${(state.collider.beamKineticGeV || massEnergy.beamKineticGeV).toFixed(4)} GeV  available collision=${(state.collider.availableCollisionGeV || massEnergy.availableCollisionGeV).toFixed(4)} GeV\n` +
        `  collider energyNorm=${(state.collider.energyNorm || massEnergy.energyNorm).toFixed(4)}  gate=${massEnergy.collisionGate.toFixed(4)}\n` +
        `  note=single masses are physical rest masses, free totals are constituent sums, and bound atomic mass comes from the selected isotope mass in the element preset.`;

      const clockText =
        `Atomic clock\n` +
        `  mode=${env.clockOn ? "active" : "off"}  species=${clockStats.preset.elementName}  matched=${clockStats.speciesMatch ? "yes" : "no"}\n` +
        `  visual=${clockVisualStats.mode}  excitation=${clockVisualStats.excitation.toFixed(4)}  collapse=${clockVisualStats.collapse.toFixed(4)}  photonRelease=${clockVisualStats.photonRelease.toFixed(4)}  relMotion=${finiteOr(clockVisualStats.relativeMotion, 0).toFixed(4)}\n` +
        `  frequency=${clockStats.refGHz.toFixed(9)} GHz  period=${isFinite(clockStats.referencePeriodPs) ? clockStats.referencePeriodPs.toFixed(3) : "∞"} ps  drive=${clockStats.driveGHz.toFixed(9)} GHz  detune=${clockStats.detuneMHz.toFixed(3)} MHz\n` +
        `  lock=${clockStats.lock.toFixed(4)}  beatPhase=${clockStats.phaseResidual.toFixed(4)}  tick1Hz=${clockStats.tickSignal.toFixed(4)}  driftNorm=${clockStats.driftNorm.toFixed(4)}\n` +
        `  coherenceGate=${clockStats.coherenceGate.toFixed(4)}  emGate=${clockStats.emGate.toFixed(4)}  regulation=${clockStats.regulationGate.toFixed(4)}\n` +
        `  quasiSupp=${clockStats.quasiSuppression.toFixed(4)}  kernelSupport=${clockStats.kernelSupport.toFixed(4)}  tickVis=${clockStats.tickVisibility.toFixed(4)}\n` +
        `  lambdaSeconds=${clockStats.lambdaSeconds.toFixed(4)}  atomicSeconds=${clockStats.atomicSeconds.toExponential(4)}  tickPhase=${clockStats.tickPhase.toFixed(4)}\n` +
        `  cycles=${clockStats.cycles.toExponential(4)}\n` +
        `  drift=${(clockStats.driftSeconds * 1e9).toFixed(6)} ns  entangled=${entClock.active ? "yes" : "no"}  concurrence=${entClock.concurrence.toFixed(4)}\n` +
        `  singletWeight=${entClock.singletWeight.toFixed(4)}  bellPhase=${entClock.bellPhase.toFixed(4)}\n` +
        `  note=bath f acts as the interrogating drive against a ${clockStats.preset.elementName} reference; the entangled clock mode evolves one composite two-body state rather than two independent rendered particles.`;

      const colliderEnergyText =
        `Collider energy\n` +
        `  sqrt(s) toy=${(2 * (state.collider.beamTotalGeV || massEnergy.beamTotalGeV)).toFixed(4)} GeV  beamRest=${(state.collider.beamRestGeV || massEnergy.beamRestGeV).toFixed(4)} GeV\n` +
        `  beamTotal=${(state.collider.beamTotalGeV || massEnergy.beamTotalGeV).toFixed(4)} GeV  beamKE=${(state.collider.beamKineticGeV || massEnergy.beamKineticGeV).toFixed(4)} GeV\n` +
        `  availableCollision=${(state.collider.availableCollisionGeV || massEnergy.availableCollisionGeV).toFixed(4)} GeV  energyNorm=${(state.collider.energyNorm || massEnergy.energyNorm).toFixed(4)}\n` +
        `  toy invariant mass=${(colliderStats.invariantMassGeV || 0).toFixed(4)} GeV  invariantNorm=${(colliderStats.invariantMassNorm || 0).toFixed(4)}  opening=${(colliderStats.sprayOpening || 0).toFixed(4)}\n` +
        `  gamma=${env.colliderGamma.toFixed(3)}  lambdaBoost=${colliderStats.lambdaBoost.toFixed(4)}  showerDensity=${colliderStats.showerDensity.toFixed(4)}\n` +
        `  toy observable: higher energyNorm should tighten sprays, raise multiplicity, and strengthen post-impact activation`;

      const bloomText =
        `Luminance / bloom\n` +
        `  bloomOn=${env.bloomOn ? "yes" : "no"}  bloomGain=${env.bloomGain.toFixed(0)}%\n` +
        `  lambda=${lam.toFixed(4)}  LambdaQ=${lambdaQ.toFixed(4)}\n` +
        `  higgsPerturb=${state.higgsPerturb.toFixed(4)}  higgsVev=${state.higgsVev.toFixed(4)}\n` +
        `  photonActivation=${smStats.photonActivation.toFixed(4)}  photonRelease=${smStats.photonRelease.toFixed(4)}  photonTunnel=${smStats.photonTunnel.toFixed(4)}\n` +
        `  leptonLat=${smStats.latentLeptonPotential.toFixed(4)}  leptonVis=${smStats.visibleLeptonCoupling.toFixed(4)}\n` +
        `  lightChannel=${finiteOr(smStats.lightChannel, 0).toFixed(4)}  lightLuminance=${smStats.lightLuminance.toFixed(4)}  propagation=${smStats.lightPropagation.toFixed(4)}  valenceMotion=${smStats.valenceMotion.toFixed(4)}  collisionLight=${smStats.collisionRadiance.toFixed(4)}\n` +
        `  higgs↔EM integrated=${smStats.higgsPhotonLepton.toFixed(4)}  luminousFraction=${smStats.luminousFraction.toFixed(4)}`;

      const qtomoText =
        `QTomo / non-Markovian
` +
        `  source=${qtBackendMode}  origin=${qtBackendOrigin}  backendSteps=${runtimeStepsNow.toFixed(0)}
` +
        `  lqg=${qtLqgOn ? "on" : "off"}  e8=${qtE8On ? "on" : "off"}  lambda=${env.qtomoLambdaOn ? "on" : "off"}  memory=${env.qtomoMemoryOn ? "on" : "off"}  kRunning=${env.qtomoKRunning ? "on" : "off"}
` +
        `  alpha=${qtAlpha.toFixed(3)}  omega_c=${qtOmegaC.toFixed(3)} GHz  s=${qtBathExp.toFixed(3)}  psiPower=${qtPsiPower}
` +
        (pythonLqg
          ? `  K_eff=${finiteOr(pythonLqg.K_eff, 0).toFixed(5)}  K_abs=${finiteOr(pythonLqg.K_abs, 0).toFixed(5)}  Q_mem=${finiteOr(pythonLqg.Q_mem, 0).toFixed(6)}  U_K=${finiteOr(pythonLqg.U_K, 0).toFixed(6)}
`
          : `  K_eff=waiting  K_abs=waiting  Q_mem=waiting  U_K=waiting
`) +
        `  thermalSource=${thermalSource}  T=${thermalTempK.toFixed(3)} K  bathClass=${thermalBathClass}  beta*hbar*omega_c=${thermalBetaHbarOmegaC.toFixed(4)}
` +
        `  nB(omega_c)=${thermalBoseOcc.toFixed(4)}  coth=${thermalCoth.toFixed(4)}  model=${thermalModel}  kernelMode=${thermalKernelMode}
` +
        `  thermalLive=${liveThermalPacket}  step=${runtimeStepsNow.toFixed(0)}  cycle=${liveQtomoCycle.toFixed(0)}  bathPhase=${liveBathPhase.toFixed(4)}  driveXY=(${liveDriveX.toFixed(4)}, ${liveDriveY.toFixed(4)})
` +
        `  phaseState=${livePhaseState}  antiZeno=${liveKernelPanel.handoff.toFixed(4)}  zeno=${liveKernelPanel.zeno.toFixed(4)}  darwinian=${liveKernelPanel.darwinian.toFixed(4)}  capture=${liveKernelPanel.classicalCapture.toFixed(4)}
` +
        `  factor=${liveThermalFactor.toFixed(4)}  bathAmp=${liveBathAmp.toFixed(4)}  memKick=${liveThermalMemKick.toFixed(4)}  LambdaQ=${liveQtomoLambdaQ.toFixed(4)}  zTrack=${liveQtomoZ.toFixed(4)}  tTrack=${liveQtomoT.toFixed(4)}
` +
        `  T1_thermal=${liveT1Thermal.toFixed(4)}  T2_thermal=${liveT2Thermal.toFixed(4)}  t_dec=${liveTDec.toFixed(4)}  driveAbs=${liveThermalDrive.toFixed(4)}
` +
        `  k1=${finiteOr(liveK1, 0).toFixed(4)}  ks=${finiteOr(liveKs, 0).toFixed(4)}  k2=${finiteOr(liveK2, 0).toFixed(4)}  juliaAct=${qtJuliaAct.toFixed(4)}
` +
        `  lambdaQ=${lambdaQ.toFixed(4)}  qMemory=${qState.memory.toFixed(4)}  zTrack=${qState.zTrack.toFixed(4)}  tTrack=${qState.tTrack.toFixed(4)}  saddle=${qState.saddle.toFixed(4)}`;

      const kernelText =
        `Kernel landscape\n` +
        `  K=${displayKernelNorm.toFixed(4)}  EP density=${liveKernelPanel.epDensity.toFixed(4)}  antiZeno=${liveKernelPanel.handoff.toFixed(4)}\n` +
        (pythonLqg
          ? `  source=qtomo-lqg  lambdaOn=${pythonRuntime?.lambda_on ? "yes" : "no"}  memoryOn=${pythonRuntime?.memory_on ? "yes" : "no"}  kRunning=${pythonRuntime?.k_running ? "yes" : "no"}\n` +
            `  K_eff=${finiteOr(pythonLqg.K_eff, 0).toFixed(5)}  K_abs=${finiteOr(pythonLqg.K_abs, 0).toFixed(5)}  k1=${finiteOr(pythonLqg.k1, 0).toFixed(5)}  ks=${finiteOr(pythonLqg.ks, 0).toFixed(5)}  k2=${finiteOr(pythonLqg.k2, 0).toFixed(5)}\n` +
            `  Q_pot=${finiteOr(pythonLqg.Q_pot, 0).toFixed(6)}  Q_drive=${finiteOr(pythonLqg.Q_drive, 0).toFixed(6)}  Q_mem=${finiteOr(pythonLqg.Q_mem, 0).toFixed(6)}  U_K=${finiteOr(pythonLqg.U_K, 0).toFixed(6)}\n` +
            `  wConf=${liveKernelPanel.wConf.toFixed(4)}  wSad=${liveKernelPanel.wSad.toFixed(4)}  wAttr=${liveKernelPanel.wAttr.toFixed(4)}  kSplit=${liveKernelPanel.kSplit.toFixed(5)}\n` +
            `  coal=${liveKernelPanel.coalescence.toFixed(4)}  hyper=${liveKernelPanel.hyperbolic.toFixed(4)}\n`
          : "") +
        `  zenoDomain=${liveKernelPanel.zeno.toFixed(4)}  darwinianDomain=${liveKernelPanel.darwinian.toFixed(4)}  classicalCapture=${liveKernelPanel.classicalCapture.toFixed(4)}\n` +
        `  k1Eff=${finiteOr(liveK1, 0).toFixed(4)}  qSaddle=${finiteOr(liveKs, 0).toFixed(4)}  k2Eff=${finiteOr(liveK2, 0).toFixed(4)}\n` +
        `  λ.73 res=${bridge.resonance73.toFixed(4)}  diffuse=${bridge.diffusion73.toFixed(4)}  reemerge=${bridge.reemerge74.toFixed(4)}  quasi=${bridge.quasi73.toFixed(4)}\n` +
        `  previewBand=${previewBand.label}  gate=${previewBand.gate.toFixed(4)}  phase=${previewBand.phase.toFixed(4)}\n` +
        `  memoryKick=${state.memoryKick.toFixed(4)}  backendQmem=${finiteOr(liveQMem, 0).toFixed(6)}  phaseState=${livePhaseState}\n` +
        `  lamDepth=${lambdaMemoryDepth(lam).toFixed(4)}  coh≈ent=${bridge.coherenceMatch.toFixed(4)}  saddle=${env.saddle.toFixed(4)}  kappa=${env.kappa.toFixed(4)}`;

      const erasureText =
        `Quantum Erasure\n` +
        `  window=${erasureWindow.lo.toFixed(3)}→${erasureWindow.hi.toFixed(3)}  lambda=${lam.toFixed(4)}  norm=${erasureLamNorm.toFixed(4)}\n` +
        `  mode=${env.erasureOn ? "active" : "off"}  direction=${state.erasureDirection < 0 ? "return / reverse time" : "forward / relative time"}\n` +
        `  forwardPhase=${state.erasureForwardPhase.toFixed(4)}  returnPhase=${state.erasureReturnPhase.toFixed(4)}  collision=${state.erasureCollision.toFixed(4)}\n` +
        `  backflow=${state.erasureBackflow.toFixed(4)}  tunnel=${state.erasureTunnel.toFixed(4)}  retrace=${state.erasureRetrace.toFixed(4)}\n` +
        `  replayIdx=${currentQuantumErasureTargetIndex()}  holdFrames=${state.erasureReplayHoldFrames}  pathLen=${state.erasurePath.length}\n` +
        `  benchReplayHits=${state.erasureReplayBenchHits}  payload=${sampleQuantumErasureReplayPayload() ? "ready" : "missing"}\n` +
        `  gain=${env.erasureGain.toFixed(4)}  qMemory=(${state.qMemoryLocal.x.toFixed(3)}, ${state.qMemoryLocal.y.toFixed(3)}, ${state.qMemoryLocal.z.toFixed(3)})\n` +
        `  qTarget=${currentQuantumErasureTarget() ? poleNameForAxis(currentQuantumErasureTarget().local) : "recording forward path"}  qKickEcho=${state.qKickSource.toFixed(4)}\n` +
        `  note=Quantum Erasure here is a model-specific bidirectional backflow diagnostic across lambda_min↔lambda_max, not the textbook optical quantum-eraser experiment.`;

      const su2Text =
        `SU(2) + recursion\n` +
        `  Psi step: psi[n+1] = psi[n]^4 + lambda Q(z,t)\n` +
        `  psiPrev=(${psiStepState.psiStep.psiPrev.re.toFixed(4)}, ${psiStepState.psiStep.psiPrev.im.toFixed(4)})  psi^4=(${psiStepState.psiStep.psiQuartic.re.toFixed(4)}, ${psiStepState.psiStep.psiQuartic.im.toFixed(4)})\n` +
        `  lambdaQ=(${psiStepState.psiStep.psiDrive.re.toFixed(4)}, ${psiStepState.psiStep.psiDrive.im.toFixed(4)})  memKick=(${psiStepState.psiStep.memKick.re.toFixed(4)}, ${psiStepState.psiStep.memKick.im.toFixed(4)})\n` +
        `  psiNext=(${psiStepState.psiStep.psiNext.re.toFixed(4)}, ${psiStepState.psiStep.psiNext.im.toFixed(4)})\n` +
        `  psiAbs=${state.psiAbs.toFixed(5)}  psiPhase=${state.psiPhase.toFixed(5)}  bathPhase=${state.bathPhase.toFixed(5)}\n` +
        `  Bloch=(${bloch.x.toFixed(4)}, ${bloch.y.toFixed(4)}, ${bloch.z.toFixed(4)})  purity=${purity.toFixed(5)}  t_dec=${isFinite(tps) ? tps.toFixed(4) : "∞"} ps\n` +
        `  holonomy dPhi=${hol.dPhi.toExponential(2)}  dChi=${hol.dPhase.toExponential(2)}\n` +
        `  u1Phase=${state.u1Phase.toFixed(4)}\n` +
        `  Qlocal=(${qState.local.x.toFixed(3)}, ${qState.local.y.toFixed(3)}, ${qState.local.z.toFixed(3)})\n` +
        `  zBit=${state.qBinary.zBit}  coherenceBit=${state.qBinary.coherenceBit}  saddleBit=${state.qBinary.saddleBit}  octant=${state.qBinary.xyzBits}\n` +
        `  Qmemory=(${state.qMemoryLocal.x.toFixed(3)}, ${state.qMemoryLocal.y.toFixed(3)}, ${state.qMemoryLocal.z.toFixed(3)})\n` +
        `  basinTarget=${poleNameForAxis(state.basinTargetLocal)}  pointerTarget=${poleNameForAxis(state.pointerLocked ? state.pointerLocalLocked : qState.local)}\n` +
        `  zTrack=${qState.zTrack.toFixed(4)}  tTrack=${qState.tTrack.toFixed(4)}  saddle=${qState.saddle.toFixed(4)}\n` +
        `  bathFloor=${env.lamFloor.toFixed(3)}  lambdaPhase=${state.cycleShot.toFixed(3)}  cycle=${state.lambdaCycleN}`;

      const colliderText =
        `Collider mode\n` +
        `  on=${env.colliderOn}  gaugeOverlay=${env.colliderGaugeOn ? "on" : "off"}  style=${env.colliderStyle}  gamma=${env.colliderGamma.toFixed(2)}\n` +
        `  qSaddleAB=${colliderStats.qSaddleAB.toFixed(4)}  overlap=${colliderStats.overlap.toFixed(4)}  lambdaBoost=${colliderStats.lambdaBoost.toFixed(4)}\n` +
        `  beamRest=${(state.collider.beamRestGeV || massEnergy.beamRestGeV).toFixed(3)} GeV  beamKE=${(state.collider.beamKineticGeV || massEnergy.beamKineticGeV).toFixed(3)} GeV  avail=${(state.collider.availableCollisionGeV || massEnergy.availableCollisionGeV).toFixed(3)} GeV\n` +
        `  invMass=${(colliderStats.invariantMassGeV || 0).toFixed(3)} GeV  sprayOpening=${(colliderStats.sprayOpening || 0).toFixed(3)}\n` +
        `  sharedKick=${state.collider.sharedKick.toFixed(4)}  rapidityProxy=${colliderStats.rapidity.toFixed(3)}  trackProgress=${state.collider.trackProgress.toFixed(3)}\n` +
        `  beamA(k1,k2)=(${state.collider.beamA.k1.toFixed(4)}, ${state.collider.beamA.k2.toFixed(4)})\n` +
        `  beamB(k1,k2)=(${state.collider.beamB.k1.toFixed(4)}, ${state.collider.beamB.k2.toFixed(4)})\n` +
        `  jets=${colliderStats.jetMultiplicity}  showerDensity=${colliderStats.showerDensity.toFixed(4)}  backend=${state.colliderBackend.engine}${state.colliderBackend.pending ? " (loading)" : ""}\n` +
        `  separation=${env.colliderSeparation.toFixed(3)}  overlapGain=${env.colliderOverlap.toFixed(3)}  shower=${env.colliderShower.toFixed(3)}`;

      const u1Text =
        `U(1) cloud\n` +
        `  on=${env.u1On}  g=${env.u1g.toFixed(3)}  electrons=${env.eN}\n` +
        `  totalCharge=${totalCharge.toFixed(3)}  cloudRadius=${state.elementDerived.cloudRadius.toFixed(4)}  screeningLength=${screeningLength.toFixed(4)}\n` +
        `  attract=${env.eAttract.toFixed(3)}  repel=${env.eRepel.toFixed(3)}  orbitMix=${env.orbitMix.toFixed(3)}  noise=${env.cloudNoise.toFixed(3)}\n` +
        `  spread=${electronStats.spread.toFixed(4)}  orbitFlux=${electronStats.orbitFlux.toFixed(4)}\n` +
        `  captureRisk=${electronStats.cluster.toFixed(4)}  screening=${bridge.screen.toFixed(4)}\n` +
        `  whiteRad=${env.whiteRad.toFixed(4)}`;

      const su3Text =
        `SU(3) / lattice\n` +
        `  gen=${env.gen}  eps=${env.eps.toFixed(3)}  noether=${env.noether.toFixed(3)}\n` +
        `  Tr(rho lambda1..8)=(${benchA ? benchA.gmAll.map(v => v.toFixed(3)).join(", ") : "0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000"})\n` +
        `  leakage P3=${benchA ? benchA.P2_now.toFixed(4) : "0.0000"}  <lambda3>=${benchA ? benchA.a3.toFixed(4) : "0.0000"}  <lambda8>=${benchA ? benchA.a8.toFixed(4) : "0.0000"}\n` +
        `  colorOrder=${benchA ? benchA.colorOrder.toFixed(4) : "0.0000"}  cancellation=${hairStats.cancel.toFixed(4)}\n` +
        `  lattice=${lattice ? `${lattice.size}x${lattice.size}` : "0x0"}  beta=${lattice ? lattice.beta.toFixed(4) : "0.0000"}  plaq=${lattice ? lattice.plaq.toFixed(4) : "0.0000"}\n` +
        `  W1=${lattice ? lattice.W1.toFixed(4) : "0.0000"}  W2=${lattice ? lattice.W2.toFixed(4) : "0.0000"}  sample2x2=${lattice2x2 ? `[${lattice2x2.p00.toFixed(3)}, ${lattice2x2.p10.toFixed(3)}; ${lattice2x2.p01.toFixed(3)}, ${lattice2x2.p11.toFixed(3)}]` : "[0.000, 0.000; 0.000, 0.000]"}\n` +
        `  Wilson(2x2)=${lattice2x2 ? lattice2x2.W2x2.toFixed(4) : "0.0000"}`;

      const fieldRegistry = state.fieldRegistry;
      const fermions = fieldRegistry.filter(entry => entry.family === "quark" || entry.family === "fermion").length;
      const bosons = fieldRegistry.filter(entry => entry.family === "boson" || entry.family === "scalar").length;
      const fieldMeta = fieldRegistry.meta || {
        protons: state.elementDerived.protonCount,
        neutrons: state.elementDerived.neutronCount,
        electrons: state.elementDerived.electronCount,
        up: state.elementDerived.upValenceCount,
        down: state.elementDerived.downValenceCount,
        valenceQuarks: state.elementDerived.valenceQuarkCount,
        gluons: 0,
        photons: 0,
        weak: 0,
        higgs: 0,
        visibleEntries: fieldRegistry.length,
        visibleQuarks: fieldRegistry.filter(entry => entry.sector === "quark").length,
        visibleGluons: fieldRegistry.filter(entry => entry.sector === "gluon").length,
        visiblePhotons: fieldRegistry.filter(entry => entry.sector === "photon").length
      };
      const smText =
        `Standard Model registry\n` +
        `  visibleEntries=${fieldMeta.visibleEntries}  visibleFermions=${fermions}  visibleBosons=${bosons}\n` +
        `  element=${state.element.symbol}  isotope=${isotopeLabel}  Z=${state.element.z}  ion=${state.element.ionCharge}\n` +
        `  protons=${fieldMeta.protons}  neutrons=${fieldMeta.neutrons}  electrons=${fieldMeta.electrons}\n` +
        `  up=${fieldMeta.up}  down=${fieldMeta.down}  valenceQuarks=${fieldMeta.valenceQuarks}\n` +
        `  visibleQuarks=${fieldMeta.visibleQuarks}  visibleGluons=${fieldMeta.visibleGluons}  visiblePhotons=${fieldMeta.visiblePhotons}\n` +
        `  valenceCore=${env.valenceCoreFocus ? "focused nucleus" : "field cloud"}\n` +
        `  protonMarkers=${protonStats.visibleCount}/${protonStats.actualCount}  protonActivation=${protonStats.activation.toFixed(4)}\n` +
        `  shells=${state.elementDerived.shellCount}  neutronExcess≈${state.elementDerived.neutronExcess.toFixed(3)}\n` +
        `  qcdBias=${state.elementDerived.confinementBias.toFixed(4)}  chargeDensity=${state.elementDerived.chargeDensity.toFixed(4)}\n` +
        `  active@lambda=${activeSectors.length ? activeSectors.join(", ") : "none"}\n` +
        `  higgsVev=${state.higgsVev.toFixed(4)}  higgsPerturb=${state.higgsPerturb.toFixed(4)}  higgsBosons=${higgsBosons.count}\n` +
        `  electron mEff=${electronStats.effectiveMassGeV.toFixed(6)} GeV  eMassFrac=${electronStats.massFraction.toFixed(4)}  yukawa_e=${electronStats.yukawa.toExponential(3)}\n` +
        `  field mEffMean=${smStats.effectiveMassMeanGeV.toFixed(4)} GeV  massFrac=${smStats.massGenerationFraction.toFixed(4)}  yukawaMean=${smStats.yukawaMean.toExponential(3)}\n` +
        `  photonActivation=${smStats.photonActivation.toFixed(4)}  leptonLat=${smStats.latentLeptonPotential.toFixed(4)}  leptonVis=${smStats.visibleLeptonCoupling.toFixed(4)}\n` +
        `  higgs↔EM integrated=${smStats.higgsPhotonLepton.toFixed(4)}  gravSilentFrac=${smStats.gravSilentFraction.toFixed(4)}\n` +
        `  luminousFraction=${smStats.luminousFraction.toFixed(4)}  darkFraction=${smStats.darkFraction.toFixed(4)}\n` +
        `  pointerRGB=(${qcd.r.toFixed(3)}, ${qcd.g.toFixed(3)}, ${qcd.b.toFixed(3)})`;

      state.diagCache = {
        main: mainText,
        field: fieldText,
        dark: darkText,
        energy: energyText,
        clock: clockText,
        bloom: bloomText,
        qtomo: qtomoText,
        kernel: kernelText,
        erasure: erasureText,
        bench: benchText,
        su2: su2Text,
        collider: colliderText,
        colliderEnergy: colliderEnergyText,
        u1: u1Text,
        su3: su3Text,
        sm: smText
      };
      state.lastDiagUpdateMs = nowMs;
    }

    // ── Experimental Master Panel ─────────────────────────────────────────────
    if (shouldRefreshDiag) {
      updateExperimentPanel();
    }

    ui.diag.textContent = state.diagCache.main;
    ui.diagField.textContent = state.diagCache.field;
    ui.diagDark.textContent = state.diagCache.dark;
    if (ui.diagEnergy) ui.diagEnergy.textContent = state.diagCache.energy;
    if (ui.diagClock) ui.diagClock.textContent = state.diagCache.clock;
    if (ui.diagBloom) ui.diagBloom.textContent = state.diagCache.bloom;
    if (ui.diagQtomo) ui.diagQtomo.textContent = state.diagCache.qtomo;
    if (ui.diagKernel) ui.diagKernel.textContent = state.diagCache.kernel;
    if (ui.diagErasure) ui.diagErasure.textContent = state.diagCache.erasure;
    ui.diagBench.textContent = state.diagCache.bench;
    ui.diagSu2.textContent = state.diagCache.su2;
    drawSu2TracePanel(qState);
    ui.diagCollider.textContent = state.diagCache.collider;
    if (ui.diagColliderEnergy) ui.diagColliderEnergy.textContent = state.diagCache.colliderEnergy;
    ui.diagU1.textContent = state.diagCache.u1;
    ui.diagSu3.textContent = state.diagCache.su3;
    ui.diagSM.textContent = state.diagCache.sm;
    updateQuantumErasureDebugReadout();
    updateLegendDisclaimer();

    // B3: Bloch sphere / atomic scene scale — always applied regardless of E8 toggle
    sphereGroup.scale.setScalar(finiteOr(env.blochSize, 1.0) * Math.max(0.01, 1.0 + finiteOr(env.atomicScaleOffset, 0)));

    // B3: Julia sphere size — always applied so slider works regardless of lambda/julia state
    e8JuliaMesh.scale.setScalar(1.0);

    // E8 Entanglement Cascade — per-frame update
    e8Block: {
      // Master E8 toggle — hides all nodes, halos, arcs in one shot
      // Use labeled break so we skip only the E8 block, not the entire animate() frame.
      if (!env.e8Visible) {
        e8Group.visible = false;
        e8JuliaMesh.visible = false;
        break e8Block;
      }
      e8JuliaMesh.visible = true;
      e8Group.visible = true;
      // Switch cull side based on camera position — FrontSide outside, BackSide inside.
      // cameraFrontOnly: lock to FrontSide (strobe effect when orbiting through sphere).
      e8JuliaMat.side = env.cameraFrontOnly ? THREE.FrontSide
        : (camera.position.length() < 1.25 ? THREE.BackSide : THREE.FrontSide);

      // ── Camera complexity lock / node focus / Julia lock ──────────────────
      if ((env.cameraComplexityLock || env.cameraFocusNodeOn || env.cameraJuliaLock) && !rig.st.drag) {
        let targetPos = null;
        if (env.cameraFocusNodeOn && e8Projected.length > 0) {
          const ni = clamp(Math.round(env.cameraFocusNode), 0, e8Projected.length - 1);
          targetPos = e8Projected[ni];
        } else if (env.cameraComplexityLock && e8CascadeAct.length > 0) {
          let maxAct = -1, maxIdx = 0;
          for (let ci = 0; ci < e8CascadeAct.length; ci++) {
            if (e8CascadeAct[ci] > maxAct) { maxAct = e8CascadeAct[ci]; maxIdx = ci; }
          }
          targetPos = e8Projected[maxIdx];
        } else if (env.cameraJuliaLock) {
          targetPos = _juliaCantorDir; // direction of Julia's active c-parameter root
        }
        if (targetPos) {
          const tLen = targetPos.length() || 1;
          const tPitch = Math.asin(clamp(targetPos.y / tLen, -1, 1));
          const tYaw   = Math.atan2(targetPos.x, targetPos.z);
          const bl = 1 - Math.exp(-dtRealS * 3.0);
          let dyaw = tYaw - rig.st.yaw;
          if (dyaw >  Math.PI) dyaw -= 2 * Math.PI;
          if (dyaw < -Math.PI) dyaw += 2 * Math.PI;
          rig.st.yaw   += dyaw * bl;
          rig.st.pitch += (tPitch - rig.st.pitch) * bl;
          rig.apply();
          // Link SM particle confinement axis to same E8 target (pre-allocated, no clone)
          _e8DirTmp.copy(targetPos).normalize();
          state.confinementDirLocal.lerp(_e8DirTmp, 1 - Math.exp(-dtRealS * 2.0));
        }
      }

      // Visibility: overlay-only mode hides atomic structure
      sphereGroup.visible = !env.e8OverlayOnly;

      // ── Sacred Geometry: steer λ toward resonant value for active geometry ──
      const dtSec = (state.dtMs || 16) / 1000;
      if (env.sacredGeoActive) {
        steerLambdaToGeometry(dtSec);
        // Recompute resonance if geometry changed
        if (env.sacredGeoIdx !== sacredState.geoIdx) {
          sacredState.geoIdx = env.sacredGeoIdx;
          updateSacredResonance(sacredState.geoIdx);
          sacredState.lisiCounts = computeLisiCounts(e8LisiMap, 0.45);
        }
      }
      const geoRes = sacredState.resonance; // Float32Array[240], 0-1 per root

      // ── Lambda visibility gate ─────────────────────────────────────────────
      // All E8 opacity = 0 at λ=0; rises smoothly to full at symmetry breaking.
      // Symmetry-breaking threshold: λ ≈ 0.298 (Julia set topological bifurcation
      // / Higgs VEV onset). smoothstep gives C2-smooth ramp, no pop.
      const E8_SYMBREAK = 0.298;
      const lNow = finiteOr(state.lambdaNow, 0);
      const lT   = Math.min(1, lNow / E8_SYMBREAK);
      const lambdaVis = lT * lT * (3 - 2 * lT);
      // Per-layer render gates — all gated on lambdaVis so nothing shows at λ=0 (pure SU(2) vacuum).
      // E8/Julia emerge only once λ crosses the symmetry-breaking threshold (~0.298).
      const nodeOpFrac     = clamp01(finiteOr(env.e8NodeOpacity, 0.9));
      const nodeRenderGate = lambdaVis * nodeOpFrac;
      const haloGlFrac     = clamp01(finiteOr(env.e8HaloGlow, 0.5) / 3);
      const haloRenderGate = lambdaVis;
      const arcOpFrac      = clamp01(finiteOr(env.e8ArcOpacity, 0.5));
      const arcGlFrac      = clamp01(finiteOr(env.e8ArcGlow, 1.0) / 5);
      const arcRenderGate  = lambdaVis;
      const juliaActFrac   = clamp01(finiteOr(env.e8JuliaAct, 300) / 1000);
      const juliaOpFrac    = clamp01(finiteOr(env.e8JuliaOpacity, 0.1) / 3);
      const juliaGlFrac0   = clamp01(finiteOr(env.e8JuliaGlow, 2.0) / 8);
      const juliaGate0     = lambdaVis;

      const fieldReg = state.fieldRegistry;
      const isOQE = state.element && state.element.isOQE;
      const hasReg = !isOQE && fieldReg && fieldReg.length > 0;
      const pyRootRadius = state.pythonE8.available && state.pythonE8.rootRadius ? state.pythonE8.rootRadius : null;
      const pyTunnelAct = state.pythonE8.available && state.pythonE8.tunnelAct ? state.pythonE8.tunnelAct : null;
      const pyLqg = state.pythonE8.available && state.pythonE8.lqg ? state.pythonE8.lqg : null;
      const pyRuntime = state.pythonE8.available && state.pythonE8.runtime ? state.pythonE8.runtime : null;

      // OQE: decoherence time from bath frequency (833 GHz = 1.2 ps default)
      const bathTau = env.bathGHz > 0 ? 1000.0 / env.bathGHz : 1.2; // ps

      // 1 + 2. Cascade activation — use Python result if available, else JS fallback
      const e8RawAct = e8RawActBuf; // hoisted — always visible to halo-sizing loop below
      if (state.pythonE8.available && state.pythonE8.cascadeAct) {
        // Python computed cascade_act[240] off-thread — lerp in and mirror to raw buf
        const pyCascade = state.pythonE8.cascadeAct;
        for (let i = 0; i < 240; i++) {
          e8CascadeAct[i] += (pyCascade[i] - e8CascadeAct[i]) * 0.12;
          e8RawAct[i] = pyCascade[i];
        }
      } else {
        // JS fallback: raw activation → BFS cascade propagation
        for (let i = 0; i < 240; i++) {
          if (isOQE) {
            const decohFactor = clamp01(1.0 - bathTau / 2.0);
            const qSadNorm = qState ? clamp01(qState.saddle || 0) : 0;
            const k1n = clamp01(state.k1Effective || 0.33);
            const k2n = clamp01(state.k2Effective || 0.77);
            e8RawAct[i] = smooth01(0.4 * decohFactor + 0.35 * qSadNorm + 0.15 * k1n + 0.10 * k2n);
          } else if (hasReg) {
            const lisiEntry = e8LisiMap[i];
            const sectorMatch = fieldReg.find(e => e.sector === lisiEntry.sector);
            const entry = sectorMatch || fieldReg[i % fieldReg.length];
            e8RawAct[i] = smSectorActivation(entry, bridge, qState);
          } else {
            e8RawAct[i] = 0.2;
          }
        }
        for (let i = 0; i < 240; i++) {
          const adj = e8AdjList[i];
          let nbMax = 0;
          for (let k = 0; k < adj.length; k++) {
            const v = e8CascadeAct[adj[k]];
            if (v > nbMax) nbMax = v;
          }
          const target = e8RawAct[i] > nbMax * 0.72 ? e8RawAct[i] : nbMax * 0.72;
          e8CascadeAct[i] += (target - e8CascadeAct[i]) * 0.12;
        }
      }

      // 3. Update node core meshes — apply env size, opacity, λ-visibility,
      //    and sacred geometry resonance (each root glows in proportion to how
      //    strongly its 8D vector projects onto the active geometry's eigenvector)
      const nodeSz    = finiteOr(env.e8NodeSize, 1.0);
      const haloSz    = finiteOr(env.e8HaloSize, 1.0);
      const nodeOpBase= finiteOr(env.e8NodeOpacity, 0.9) * nodeRenderGate;
      const haloGlBase= finiteOr(env.e8HaloGlow, 0.5) * haloRenderGate;
      const arcOp     = finiteOr(env.e8ArcOpacity, 0.5) * arcRenderGate;
      const geoBoost  = env.sacredGeoActive ? finiteOr(env.e8GeoBoost, 2.5) : 1.0;

      // E8 Breath multipliers — modulate "how loud" the overlay looks.
      // Positions are untouched; only material parameters breathe.
      const breathSizeMul   = 1.0 + 0.30 * (e8B - 0.5);                      // ±15% size pulse
      const breathNodeOpLo  = nodeOpBase * 0.4,  breathNodeOpHi  = nodeOpBase; // opacity range
      const breathHaloLo    = haloGlBase * 0.35,  breathHaloHi   = haloGlBase;
      const breathArcOpLo   = arcOp * 0.30,       breathArcOpHi  = arcOp;

      // Hoist loop-invariant breath values outside the 240-node loop
      const breathNodeOp = lerp(breathNodeOpLo, breathNodeOpHi, e8B);
      const breathHaloOp = lerp(breathHaloLo,   breathHaloHi,   e8B);
      const geoActive    = env.sacredGeoActive;

      // ── InstancedMesh update — 1 matrix + 1 color write per instance ──────
      // Opacity is encoded into instanceColor (pre-multiplied against dark bg).
      // This reduces 480 draw calls + 480 material-dirty events to 2 draw calls.
      for (let i = 0; i < 240; i++) {
        const act        = e8CascadeAct[i];
        const res        = geoRes[i];
        const rootRadius = pyRootRadius ? clamp(finiteOr(pyRootRadius[i], 1), 0.18, 1.6) : 1.0;
        const tunnelAct = pyTunnelAct ? clamp01(finiteOr(pyTunnelAct[i], 0)) : 0;
        const resNodeMod = geoActive ? (0.15 + 0.85 * res) : 1.0;
        const resHaloMod = geoActive ? res * res * geoBoost : 1.0;
        // Floors removed: nodes and halos now scale to zero at zero activation.
        // Previously: (0.12 + 0.88*act) opacity floor and (0.4 + 2.6*act) scale floor
        // kept nodes visible even when slider is minimized or activity is zero.
        const nodeOp = act * breathNodeOp * resNodeMod;
        const haloOp = (act * act * 1.4 + 0.55 * tunnelAct) * breathHaloOp * (1 + resHaloMod);

        // Node
        _e8Dummy.position.copy(e8Projected[i]).multiplyScalar(rootRadius);
        _e8Dummy.scale.setScalar(3.0 * act * nodeSz * breathSizeMul);
        _e8Dummy.updateMatrix();
        e8NodeIM.setMatrixAt(i, _e8Dummy.matrix);
        _e8Col.setRGB(e8BaseR[i] * nodeOp, e8BaseG[i] * nodeOp, e8BaseB[i] * nodeOp);
        e8NodeIM.setColorAt(i, _e8Col);

        // Halo — floor removed: was (0.8 + 5.0 * ...), now purely activity-driven
        _e8Dummy.scale.setScalar(5.0 * (e8RawAct[i] + 0.45 * tunnelAct) * (1 + res) * haloSz * breathSizeMul);
        _e8Dummy.updateMatrix();
        e8HaloIM.setMatrixAt(i, _e8Dummy.matrix);
        _e8Col.setRGB(e8BaseR[i] * haloOp, e8BaseG[i] * haloOp, e8BaseB[i] * haloOp);
        e8HaloIM.setColorAt(i, _e8Col);
      }
      e8NodeIM.instanceMatrix.needsUpdate = true;
      e8NodeIM.instanceColor.needsUpdate  = true;
      e8HaloIM.instanceMatrix.needsUpdate = true;
      e8HaloIM.instanceColor.needsUpdate  = true;

      // Apply whole-group shell scale (slider-driven, default 1.0)
      e8Group.scale.setScalar(finiteOr(env.e8ShellScale, 1.0));

      // 4. Arc shader uniforms — GPU executes all color math in the vertex shader.
      //    JS uploads only: 240-float cascade texture (~1 KB) instead of a
      //    1.3 MB vertex-color buffer.  The 107,520-iteration JS loop is gone.
      {
        const _ageo = SACRED_GEOMETRIES[sacredState.geoIdx];
        arcUniforms.uArcGl.value     = finiteOr(env.e8ArcGlow, 1.0) * arcRenderGate * lerp(0.4, 1.0, e8B);
        arcUniforms.uArcCon.value    = finiteOr(env.e8ArcContrast, 1.0);
        arcUniforms.uOpacity.value   = lerp(breathArcOpLo, breathArcOpHi, e8B);
        arcUniforms.uGeoActive.value = geoActive ? 1.0 : 0.0;
        arcUniforms.uGeoTint.value.set(_ageo._tintR || 1, _ageo._tintG || 1, _ageo._tintB || 1);
        // Sync cascade activations to GPU — 240 floats, ~1 KB
        cascadeTexData.set(e8CascadeAct);
        cascadeTex.needsUpdate = true;
        // Sync geo resonance — cheap copy, only visually different on geometry change
        geoResTexData.set(sacredState.resonance);
        geoResTex.needsUpdate = true;
      }

      // 5. Sacred geometry analytics — throttled to ~5 fps (200 ms)
      if (env.sacredGeoActive && nowMs - (state.lastSacredAnalyticsMs || 0) > 200) {
        state.lastSacredAnalyticsMs = nowMs;
        // Update Lisi particle counts for resonant roots (threshold 0.45)
        sacredState.lisiCounts = computeLisiCounts(e8LisiMap, 0.45);
        // Compute per-geometry overlap with current element's active roots
        computeAtomGeoOverlap(e8CascadeAct, 0.25);
      }

      // 6. E8 is fixed — camera orbits via OrbitRig (no auto-rotation)

      // 6. Interior Julia set — ψ^4 + λQ(z,t) shader uniforms
      {
        // Cantor diagonal: traverse E8 roots via decoherence × quasi73 × mass
        const decoh  = bridge ? (bridge.decohere  || 0) : 0;
        const quasi  = bridge ? (bridge.quasi73   || 0) : 0;

        // Yukawa mass terms — each element anchors Q at a different E8 root
        // massNorm ∈ [0,1]: H=0.0042, C=0.0504, Fe=0.235, U=1.0
        const massNorm  = isOQE ? 0
          : (state.element ? state.element.mass / 238.053 : 0.0042);
        // yukawaScale ∈ [0,1]: log scaling mirrors SM Yukawa hierarchy
        const yukawaScale = Math.log1p(massNorm * 9.0) / Math.log(10.0);
        // massPhase sweeps 0 → 3π/2 from H to U — rotates k1/k2 Lindblad basis
        const massPhase   = massNorm * Math.PI * 1.5;

        // Cantor phase includes mass offset → different element = different E8 root
        const cantorPhase = ((decoh * 7.0 + quasi * 3.0 + massNorm * 2.71828) % 1.0 + 1.0) % 1.0;
        const fallbackCantorIdx = Math.floor(cantorPhase * 240) % 240;
        const pyJulia = state.pythonE8.available && state.pythonE8.juliaOverride ? state.pythonE8.juliaOverride : null;
        const cantorIdx  = Number.isFinite(pyJulia?.primary_idx) ? pyJulia.primary_idx : fallbackCantorIdx;
        // Smooth the root vector in 3D. In sweep mode the auto-kick fires repeatedly,
        // producing a period-2 cycle between two roots. A very slow rate (0.25Hz) sits at
        // the time-average of the two states — Julia shows a stable blend, not alternation.
        // In static/manual mode use a faster rate so physics changes are responsive.
        const _rawRoot = e8Projected[cantorIdx];
        if (_rawRoot) {
          const _rootRate = env.lamMode === "sweep" ? 0.25 : 6.0;
          _cantorRootSmooth.lerp(_rawRoot, 1 - Math.exp(-dtRealS * _rootRate));
          if (_cantorRootSmooth.lengthSq() < 1e-8) _cantorRootSmooth.copy(_rawRoot);
        }
        const cantorRoot = _cantorRootSmooth;
        _juliaCantorDir.copy(cantorRoot).normalize();
        const cantorAct  = e8CascadeAct[cantorIdx];

        // Neighbor root for color blending
        const nbrIdx  = Number.isFinite(pyJulia?.secondary_idx) ? pyJulia.secondary_idx : ((cantorIdx + 1) % 240);
        const nbrAct  = e8CascadeAct[nbrIdx];

        // λ_eff = lambdaNow × Noether gain × memory kernel K
        const lEff = state.lambdaNow * (env.noether || 1.219) * (state.kernelK || 1.0);
        // Sacred geometry: Q is locked to the geometry's quadratic constant.
        // When inactive, falls back to qState.saddle (live quantum measurement).
        const qSad = env.sacredGeoActive
          ? sacredQValue()                          // locked: φ, √2, √3, √5, …
          : (qState ? (qState.saddle || 0) : 0);   // live: tunneling barrier

        // Q anchored at origin, λ drives outward in Cantor root direction.
        // Yukawa scale boosts cMag for heavier elements.
        // Sacred geometry resonance on the cantor root further modulates amplitude:
        //   resonant roots project c more strongly into the geometry's eigenvector.
        const cantorGeoRes = env.sacredGeoActive ? geoRes[cantorIdx] : 1.0;
        const cMag = lEff * qSad * (1.0 + 1.5 * yukawaScale) * (0.5 + 0.5 * cantorGeoRes);
        const cReLocal  = cMag * cantorRoot.x / E8_RADIUS;
        const cImLocal  = cMag * cantorRoot.y / E8_RADIUS;
        const cRe  = Number.isFinite(pyJulia?.c_re) ? pyJulia.c_re : cReLocal;
        const cIm  = Number.isFinite(pyJulia?.c_im) ? pyJulia.c_im : cImLocal;

        // Color of the Cantor root and its neighbor (use Lisi colors)
        const lc0 = e8LisiMap[cantorIdx].color;
        const lc1 = e8LisiMap[nbrIdx].color;

        // Smooth magnitude — slow in sweep to suppress kick-induced jumps, fast in static.
        const _cLerp = 1 - Math.exp(-dtRealS * (env.lamMode === "sweep" ? 0.5 : 6.0));
        _juliaCReSmooth += (cRe - _juliaCReSmooth) * _cLerp;
        _juliaCImSmooth += (cIm - _juliaCImSmooth) * _cLerp;

        e8JuliaUniforms.uCameraPos.value.copy(camera.position);
        e8JuliaUniforms.uC.value.set(_juliaCReSmooth, _juliaCImSmooth);
        e8JuliaUniforms.uK1.value       = Number.isFinite(pyLqg?.k1) ? pyLqg.k1 : (state.k1Effective || 0.33);
        e8JuliaUniforms.uK2.value       = Number.isFinite(pyLqg?.k2) ? pyLqg.k2 : (state.k2Effective || 0.77);
        e8JuliaUniforms.uMassPhase.value = Number.isFinite(pyJulia?.mass_phase) ? pyJulia.mass_phase : massPhase;
        e8JuliaUniforms.uYukawa.value    = Number.isFinite(pyJulia?.yukawa) ? pyJulia.yukawa : yukawaScale;
        e8JuliaUniforms.uPsi.value.set(
          qState ? (qState.complex ? qState.complex.re : 1) : 1,
          qState ? (qState.complex ? qState.complex.im : 0) : 0
        );
        e8JuliaUniforms.uColor0.value.setRGB(lc0.r, lc0.g, lc0.b);
        e8JuliaUniforms.uColor1.value.setRGB(lc1.r, lc1.g, lc1.b);
        // Julia panel needs a visible preview even before lambda crosses the symmetry-break gate.
        const juliaActEnv = finiteOr(env.e8JuliaAct, 300);
        const juliaOpacityEnv = finiteOr(env.e8JuliaOpacity, 0.1);
        const juliaGlowEnv = finiteOr(env.e8JuliaGlow, 3.0);
        const juliaSize = finiteOr(env.e8JuliaSize, 1.0);
        const juliaDrive = clamp01(juliaActEnv / 1000.0);
        const juliaPreviewFloor = 0.55 * juliaGate0;
        const juliaRenderGate = juliaDrive * Math.max(lambdaVis, juliaPreviewFloor);
        // Hide mesh only when truly invisible (opacity-driven) — avoids hard pop at low lambda
        e8JuliaMesh.visible = juliaRenderGate > 0.001;
        const juliaSignal = finiteOr(pyJulia?.act, (0.2 + 0.8 * Math.max(cantorAct, nbrAct)));
        const juliaActBase = Math.max(juliaSignal, juliaPreviewFloor);
        e8JuliaUniforms.uAct.value           = juliaActBase * juliaDrive;
        e8JuliaUniforms.uTime.value          = state.visualTimeS || 0;
        // Breath modulates Julia glow in the [50%, 100%] of env values range.
        e8JuliaUniforms.uJuliaOpacity.value  = lerp(juliaOpacityEnv * 0.5, juliaOpacityEnv, e8B) * juliaRenderGate;
        e8JuliaUniforms.uJuliaGlow.value     = lerp(juliaGlowEnv * 0.5, juliaGlowEnv, e8B) * (juliaDrive * Math.max(lambdaVis, 0.64 * juliaGate0));
        e8JuliaUniforms.uJuliaContrast.value =  finiteOr(env.e8JuliaContrast, 4.0);
        e8JuliaUniforms.uRidgeBias.value     =  clamp(env.e8RidgeBias !== undefined ? env.e8RidgeBias : 0.65, 0, 3);
        e8JuliaUniforms.uSaturation.value   =  clamp(finiteOr(env.e8JuliaSat, 100), 0, 100) / 100;
        // Julia size: scale the sphere mesh (base radius 1.25) — affects how much of scene it covers
        e8JuliaMesh.scale.setScalar(1.0); // fixed — size controls zoom, not mesh scale
        e8JuliaUniforms.uZoom.value = 1.0 / Math.max(0.1, juliaSize);

        // E8 diagnostics panel — update at reduced rate alongside other diags
        if (ui.diagE8 && state.diagCache && nowMs - (state.lastE8DiagMs || 0) > 200) {
          state.lastE8DiagMs = nowMs;
          const activeCount = e8CascadeAct.filter(a => a > 0.1).length;
          const psiRe = qState ? (qState.complex ? qState.complex.re : 1) : 1;
          const psiIm = qState ? (qState.complex ? qState.complex.im : 0) : 0;
          const lisiSect = e8LisiMap[cantorIdx].sector;
          const bathTauStr = bathTau.toFixed(3);
          const cMagDisplay = Math.sqrt(cRe*cRe + cIm*cIm);
          ui.diagE8.textContent =
            `E8 Lattice Diagnostics\n` +
            `  activeRoots=${activeCount}/240  cantorIdx=${cantorIdx}\n` +
            `  cantorSector=${lisiSect}  cantorAct=${cantorAct.toFixed(4)}\n` +
            `  cantorPos=(${cantorRoot.x.toFixed(4)}, ${cantorRoot.y.toFixed(4)}, ${cantorRoot.z.toFixed(4)})\n` +
            `  λNow=${state.lambdaNow.toFixed(4)}  noether=${(env.noether||1.219).toFixed(4)}  kernelK=${(state.kernelK||1).toFixed(4)}\n` +
            `  λ_eff=${lEff.toFixed(5)}  qSaddle=${qSad.toFixed(4)}\n` +
            `  |c|=${cMagDisplay.toFixed(5)}  cRe=${cRe.toFixed(5)}  cIm=${cIm.toFixed(5)}\n` +
            `  ψ=(${psiRe.toFixed(4)}+${psiIm.toFixed(4)}i)\n` +
            `  k1=${finiteOr(pyLqg?.k1, state.k1Effective || 0.33).toFixed(4)}  ks=${finiteOr(pyLqg?.ks, qState.saddle).toFixed(4)}  k2=${finiteOr(pyLqg?.k2, state.k2Effective || 0.77).toFixed(4)}\n` +
            `  massNorm=${massNorm.toFixed(4)}  yukawa=${yukawaScale.toFixed(4)}  massPhase=${(massPhase/Math.PI).toFixed(3)}π\n` +
            `  bath=${env.bathGHz} GHz  τ=${bathTauStr} ps\n` +
            `  mode=${isOQE ? "OQE" : (state.element ? state.element.symbol : "none")}  lambdaOn=${pyRuntime?.lambda_on ? "yes" : "no"}  memoryOn=${pyRuntime?.memory_on ? "yes" : "no"}\n` +
            `  edgeCount=${e8EdgeCount}  E8 roots=240`;

          // ── Sacred Geometry diagnostics panel ──────────────────────────────
          if (ui.diagSacred) {
            const geo       = SACRED_GEOMETRIES[sacredState.geoIdx];
            const resonantN = Array.from(sacredState.resonance).filter(r => r >= 0.45).length;
            // Frequency interpretation: k1 maps to bath-relative freq, k2 to amplitude
            const k1Hz = ((state.k1Effective || 0.33) * env.bathGHz).toFixed(1);
            const k2Amp = (state.k2Effective || 0.77).toFixed(4);
            // Lisi counts at current geometry
            const lc = sacredState.lisiCounts;
            const lcStr = Object.entries(lc)
              .sort((a,b) => b[1]-a[1])
              .map(([s,n]) => `    ${s.padEnd(14)} ${n}`)
              .join('\n');
            // Top-3 atomic geometry correlations
            const atomEl = state.element ? state.element.symbol : '—';
            const geoOverlapSorted = Array.from(sacredState.geoOverlap)
              .map((v,i) => ({ g: SACRED_GEOMETRIES[i], v }))
              .sort((a,b) => b.v - a.v);
            const topGeos = geoOverlapSorted.slice(0,3)
              .map(e => `    ${e.g.symbol.padEnd(5)} ${(e.v*100).toFixed(1)}%  ${e.g.form}`)
              .join('\n');
            // Active root highlights — top 5 most resonant roots and their particles
            const topRoots = Array.from(sacredState.resonance)
              .map((r,i) => ({ r, i }))
              .sort((a,b) => b.r - a.r)
              .slice(0,5)
              .map(e => {
                const lm = e8LisiMap[e.i];
                const pos = e8Projected[e.i];
                return `    root${String(e.i).padStart(3,'0')}  res=${e.r.toFixed(3)}  ${lm.sector.padEnd(12)} (${pos.x.toFixed(2)},${pos.y.toFixed(2)},${pos.z.toFixed(2)})`;
              }).join('\n');
            // Lisi comparison
            const lisiExpect = geo.lisiExpect;
            const lisiMatch = Object.entries(lisiExpect)
              .map(([s,expected]) => {
                const observed = lc[s] || 0;
                const diff = observed - expected;
                const flag = diff === 0 ? '✓' : diff > 0 ? `+${diff}` : `${diff}`;
                return `    ${s.padEnd(8)} expect=${expected}  obs=${observed}  ${flag}`;
              }).join('\n');

            ui.diagSacred.textContent =
              `═══ Sacred Geometry: ${geo.symbol} ${geo.name} ═══\n` +
              `  Form:      ${geo.form}\n` +
              `  E8 sub:    ${geo.subgroup}\n` +
              `  Q value:   ${geo.value.toFixed(6)}\n` +
              `  λ_target:  ${geo.lambdaResonant.toFixed(4)}\n` +
              `  λ_current: ${sacredState.lambdaCurrent.toFixed(4)}\n` +
              `  λ_delta:   ${(sacredState.lambdaCurrent - geo.lambdaResonant).toFixed(5)}\n` +
              `\n` +
              `  k₁ freq:   ${k1Hz} GHz\n` +
              `  k₂ amp:    ${k2Amp}\n` +
              `  bath τ:    ${bathTauStr} ps\n` +
              `\n` +
              `  Resonant roots (≥0.45): ${resonantN}/240\n` +
              `  Top 5 resonant roots:\n${topRoots}\n` +
              `\n` +
              `  Lisi particles at resonance:\n${lcStr || '    (none yet)'}\n` +
              `\n` +
              `  Lisi prediction comparison (${geo.symbol}):\n${lisiMatch}\n` +
              `\n` +
              `  Atom: ${atomEl} — subgeometric overlap:\n${topGeos || '    (run element first)'}`;
          }
        }
      }
    }

    // C2: Free-look WASD movement — runs every frame when pointer is locked
    if (freeLook.active) {
      const spd = freeLook.speed * (camera.position.length() || 1) * 0.25;
      // Forward/backward along camera look direction (pre-allocated, no GC)
      camera.getWorldDirection(_flFwd);
      _flRight.crossVectors(_flFwd, camera.up).normalize();
      if (freeLook.keys.w) camera.position.addScaledVector(_flFwd, spd);
      if (freeLook.keys.s) camera.position.addScaledVector(_flFwd, -spd);
      if (freeLook.keys.a) camera.position.addScaledVector(_flRight, -spd);
      if (freeLook.keys.d) camera.position.addScaledVector(_flRight, spd);
      if (freeLook.keys.q) camera.position.addScaledVector(camera.up, -spd);
      if (freeLook.keys.e) camera.position.addScaledVector(camera.up, spd);
      // Re-apply look direction from free-look angles (pre-allocated, no GC)
      const sinY = Math.sin(freeLook.yaw);
      const cosY = Math.cos(freeLook.yaw);
      const sinP = Math.sin(freeLook.pitch);
      const cosP = Math.cos(freeLook.pitch);
      _flLookDir.set(cosP * sinY, sinP, cosP * cosY).negate();
      _flLookTarget.copy(camera.position).add(_flLookDir);
      camera.lookAt(_flLookTarget);
    }

    // ── Scene brightness — slider only, no flash (flash lives in sprite only) ──
    // toneMappingExposure affects the entire scene including Julia; never strobe it.
    {
      const targetExp = finiteOr(env.sceneBrightness, 1.15);
      state.sceneBrightnessLatch += (targetExp - state.sceneBrightnessLatch) * (1 - Math.exp(-dtRealS * 6.0));
      renderer.toneMappingExposure = clamp(state.sceneBrightnessLatch, 0.1, 20);
    }

    // Bath luminance — ZERO before play; uses dedicated sprite sliders
    if (!env.bloomOn || !state.running) {
      bathGlowSprite.visible = false;
      _bgBaseSmooth = 0;
    } else {
      const sm = state.lastSmStats || {};
      const photonRel = clamp01(sm.photonRelease    || 0);
      const colRad    = clamp01(sm.collisionRadiance|| 0);
      const photonAct = clamp01(sm.photonActivation || 0);
      const lightLum  = clamp01(sm.lightLuminance   || 0);
      const bathHz = Math.max(0.1, finiteOr(env.bathGHz, 9.192));
      const visHz  = 0.8 + 2.0 * (bathHz / 9.192);
      const bathOsc = 0.45 + 0.55 * Math.sin(performance.now() * 0.001 * visHz * Math.PI * 2);
      // Non-Markovian memory: memoryKick represents sustained bath memory, not just an event.
      // Keep it in the flash signal but capped at 0.35 so it never dominates the scene.
      const bathTherm = clamp01(Math.abs(state.memoryKick || 0) * 0.5); // max 0.5 input → max 0.35 after cap
      const flashPeak = Math.max(photonRel, colRad, Math.min(bathTherm, 0.35));
      // Require sprite warmup before flash — prevents pop when toggling luminance on
      const isFlashing = flashPeak > 0.25 && _bgBaseSmooth > 0.05;
      // Quiet base: smoothed so it never looks noisy
      const baseTarget = clamp01(photonAct * 0.40 + lightLum * 0.30) * (0.30 + 0.70 * bathOsc);
      _bgBaseSmooth += (baseTarget - _bgBaseSmooth) * (isFlashing ? 0.25 : 0.04);
      // Sprite field: dedicated sliders independent of particle bloom
      const spriteSizeMult  = clamp(finiteOr(env.bathSpriteSize, 100), 0, 400) / 100;
      const spriteMaxOp     = clamp(finiteOr(env.bathSpriteOpacity, 40), 0, 100) / 100;
      const spriteGlowMult  = clamp(finiteOr(env.bathSpriteGlow, 100), 0, 400) / 100;
      const spriteIntMult   = clamp(finiteOr(env.bathSpriteIntensity, 100), 0, 400) / 100;
      const flashBoostMult  = clamp(finiteOr(env.flashBoost, 5.0) / 5.0, 0, 10); // normalised: slider 5 = ×1
      const cloudR = state.elementDerived?.cloudRadius || 1.08;
      const baseScale = spriteSizeMult * 3.0 * (cloudR / 1.08);
      if (isFlashing) {
        const flashScale = baseScale * (1.0 + flashPeak * 2.5 * spriteIntMult * flashBoostMult);
        bathGlowSprite.scale.set(flashScale, flashScale, 1);
        bathGlowSprite.material.opacity = clamp(bloomFactor() * spriteGlowMult * flashPeak * 3.0 * spriteIntMult * flashBoostMult, 0, Math.min(spriteMaxOp * 2.5, 1.0));
        bathGlowSprite.visible = true;
      } else {
        bathGlowSprite.scale.set(baseScale, baseScale, 1);
        bathGlowSprite.material.opacity = clamp(bloomFactor() * spriteGlowMult * _bgBaseSmooth * 2.0, 0, spriteMaxOp);
        bathGlowSprite.visible = _bgBaseSmooth > 0.005;
      }
    }

    // ── Camera slider sync (rig.st → sliders) ────────────────────────────────
    // .value assignment never fires input events, so no feedback loop.
    if (ui.cameraYaw && document.activeElement !== ui.cameraYaw && document.activeElement !== ui.cameraYawN) {
      const yv = rig.st.yaw.toFixed(3);
      ui.cameraYaw.value = yv;
      if (ui.cameraYawN) ui.cameraYawN.value = yv;
    }
    if (ui.cameraPitch && document.activeElement !== ui.cameraPitch && document.activeElement !== ui.cameraPitchN) {
      const pv = rig.st.pitch.toFixed(3);
      ui.cameraPitch.value = pv;
      if (ui.cameraPitchN) ui.cameraPitchN.value = pv;
    }
    if (ui.cameraZoom && document.activeElement !== ui.cameraZoom && document.activeElement !== ui.cameraZoomN) {
      const zv = radiusToZoom(rig.st.radius).toFixed(3);
      ui.cameraZoom.value = zv;
      if (ui.cameraZoomN) ui.cameraZoomN.value = zv;
    }

    // ── Pole label projection ────────────────────────────────────────────────
    if (poleLabelEls.length) {
      const labelsOn = env.poleLabels;
      if (labelsOn) {
        camera.updateMatrixWorld();
        sphereGroup.updateMatrixWorld();
        const halfW = renderer.domElement.clientWidth / 2;
        const halfH = renderer.domElement.clientHeight / 2;
        for (let pi = 0; pi < poleLabelEls.length; pi++) {
          const { el, localPos } = poleLabelEls[pi];
          _poleProjV.copy(localPos).applyMatrix4(sphereGroup.matrixWorld);
          _poleProjV.project(camera);
          if (_poleProjV.z > 1) { el.style.display = 'none'; continue; }
          el.style.display = 'block';
          el.style.left = (_poleProjV.x * halfW + halfW) + 'px';
          el.style.top  = (-_poleProjV.y * halfH + halfH) + 'px';
        }
      } else {
        for (const { el } of poleLabelEls) el.style.display = 'none';
      }
    }

    renderer.render(scene, camera);
    captureFrameIfNeeded(dtRealS);
    updatePlayback(dtRealS);
  }

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  updateRenderStatus("idle");
  updateQuantumErasureDebugReadout();
  ui.diag.textContent = "Ready. Apply an element preset and hit Run.";
  initPanelCollapse();
  hardResetState();
  animate();
})();
