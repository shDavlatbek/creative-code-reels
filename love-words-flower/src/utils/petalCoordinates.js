// Invisible positioning guides for an aconite (monkshood, Aconitum napellus): an upright leafy
// stem with deeply cut palmate leaves, crowned by a tall spike of hooded blue-violet flowers.
// Nothing here is ever rendered: every surface below only tells sentences where to stand.
import * as THREE from 'three'
import { v3, COMP, rng32, Picker, lerpColor, layLine, pack } from './typographyPlacement'

const DEG = Math.PI / 180
const GOLDEN = 137.50776 * DEG
const clamp = THREE.MathUtils.clamp
const smooth = THREE.MathUtils.smoothstep
const UP = v3(0, 1, 0)

const PAL = {
  helmet: [[0, '#140b3e'], [0.22, '#26177e'], [0.45, '#3b29b2'], [0.66, '#5b48da'], [0.84, '#8777f0'], [1, '#c6bcff']],
  inner: [[0, '#0b0624'], [0.5, '#1f1258'], [1, '#382892']],
  sepal: [[0, '#1a0f4c'], [0.35, '#3525a4'], [0.7, '#5c4cdb'], [1, '#a69af6']],
  edge: [[0, '#8d82ef'], [0.6, '#bdb3ff'], [1, '#e4deff']],
  stamen: [[0, '#cbd6be'], [0.55, '#ece6d0'], [0.8, '#6d5fa8'], [1, '#22184a']],
  bud: [[0, '#173327'], [0.45, '#2a2a6e'], [1, '#4a3cb8']],
  stem: [[0, '#0b3020'], [0.55, '#1b6040'], [1, '#3f8a5e']],
  rachis: [[0, '#3d8463'], [0.5, '#466f8c'], [1, '#5b52b4']],
  leaf: [[0, '#0d3a24'], [0.45, '#1f6a40'], [0.8, '#4f9e68'], [1, '#a2d9ad']],
}
const VIOLET = new THREE.Color('#3b2f78')
const STEM_TOP = new THREE.Color('#4a8a8c') // the upper stem turns blue-green toward the spike, as bright as below
const TINTS = [new THREE.Color('#2b3cc4'), new THREE.Color('#5a2bb8'), new THREE.Color('#3d2fa0'), new THREE.Color('#7266e8')]

/** Stem guide: a nearly upright cubic from the mirror floor to the foot of the flower spike. */
export const STEM = {
  P0: v3(0, 0, 0),
  P1: v3(0.36, 1.45, -0.2),
  P2: v3(-0.26, 2.85, 0.2),
  P3: v3(0.02, 4.15, 0.06),
}
/** Length of the flower spike (raceme) above the leafy stem, at full growth. */
export const RACEME_H = 3.9

// Timing follows growthTimeline.js: uGrow 0.06 -> 1 from 1 s to 14.5 s (sine.inOut),
// uLeaf 4.5 -> 14.5 s and uLeafOpen 9 -> 17 s (linear), uBloom 10 -> 23 s (sine.inOut),
// uAssemble 0.4 -> 22.4 s (linear).
const growAt = (t) => 1 + (13.5 * Math.acos(clamp(1 - 2 * ((t - 0.06) / 0.94), -1, 1))) / Math.PI
const bloomStart = (open) => 10 + (13 * Math.acos(1 - 2 * clamp(open, 0, 1))) / Math.PI
const arriveAt = (sec) => clamp(((sec - 0.4) / 22 - 0.06) / 0.94, 0, 1)

/** A tube around curve c(t): S(t, angle) with parallel-transported frames. */
function tube(c, radius, seg = 160, N0 = v3(1, 0, 0)) {
  const Ns = [], Bs = []
  let Nn = N0.clone()
  for (let i = 0; i <= seg; i++) {
    const t = i / seg
    const T = c(Math.min(1, t + 1e-3)).sub(c(Math.max(0, t - 1e-3))).normalize()
    Nn = Nn.clone().addScaledVector(T, -Nn.dot(T)).normalize()
    Ns.push(Nn)
    Bs.push(T.clone().cross(Nn).normalize())
  }
  return (t, ang) => {
    const tt = clamp(t, 0, 1), i = Math.round(tt * seg), r = radius(tt)
    return c(tt).addScaledVector(Ns[i], Math.cos(ang) * r).addScaledVector(Bs[i], Math.sin(ang) * r)
  }
}

/* ---- the hood (galea): its midline profile, built by integrating the turning angle ----
   angle 0 = straight up, PI/2 = forward, PI = straight down. Pose 0 is the closed bud. */
const HELMET = [0, 1].map((pose) => {
  const N = 64, L = pose ? 1.02 : 0.84
  const a0 = pose ? -0.3 : -0.1, a1 = pose ? 2.95 : 3.4, beak = pose ? 0.9 : 0
  const pts = []
  let y = 0.03, z = -0.07
  for (let k = 0; k <= N; k++) {
    const u = k / N
    const a = a0 + (a1 - a0) * (0.5 - 0.5 * Math.cos(Math.PI * u)) - beak * smooth(u, 0.82, 1)
    pts.push([y, z, a])
    y += (Math.cos(a) * L) / N
    z += (Math.sin(a) * L) / N
  }
  return pts
})

/** Hood surface in flower space (x side, y up, z forward). u: back -> over the top -> beak, v: across. */
function helmetLocal(u, v, pose, inset = 0) {
  const P = HELMET[pose], N = P.length - 1
  const f = clamp(u, 0, 1) * N, k = Math.min(N - 1, Math.floor(f)), q = f - k
  const A = P[k], B = P[k + 1]
  const y = A[0] + (B[0] - A[0]) * q, z = A[1] + (B[1] - A[1]) * q, a = A[2] + (B[2] - A[2]) * q
  const ny = -Math.sin(a), nz = Math.cos(a) // toward the hollow of the hood
  const am = pose ? 1.2 : 1.8 // how far the side walls wrap down (further in the bud: it closes)
  const hw = (0.05 + 0.085 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, u * 1.05))), 0.7) + 0.035 * (1 - u)) * (pose ? 1 : 0.9)
  const rho = hw / Math.sin(am), r2 = rho - inset
  const al = v * am
  const d = rho - Math.cos(al) * r2
  return v3(Math.sin(al) * r2, y + ny * d, z + nz * d)
}

const norm = (x, y, z) => v3(x, y, z).normalize()

/** A flat-ish sepal blade hinged at `base`, reaching along d, cupped toward the flower's face. */
function bladeLocal({ base, d, L, W, shape, cup, wDir, flip }) {
  const w = wDir.clone().addScaledVector(d, -wDir.dot(d)).normalize()
  const n = d.clone().cross(w).multiplyScalar(flip)
  return (u, v) => {
    const ww = W * shape(clamp(u, 0, 1))
    return base.clone().addScaledVector(d, u * L).addScaledVector(w, v * ww).addScaledVector(n, cup * ww * v * v)
  }
}
const roundShape = (u) => Math.sqrt(Math.max(0, 1 - Math.pow(2 * Math.pow(u, 0.85) - 1, 2)))
const lanceShape = (u) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.7))), 0.8)

export function buildFlower(entries, { seed = 11, density = 1 } = {}) {
  const rnd = rng32(seed)
  const ctx = { rnd, picker: new Picker(entries, rnd), out: [] }
  const sp = (x) => x / Math.sqrt(density) // line spacing scales with density
  const jit = (a) => (rnd() - 0.5) * a

  const stemCurve = new THREE.CubicBezierCurve3(STEM.P0, STEM.P1, STEM.P2, STEM.P3)
  const headBase = STEM.P3.clone()
  const axis = stemCurve.getTangent(1).normalize().lerp(UP, 0.6).normalize()
  const headM = new THREE.Matrix4().compose(headBase, new THREE.Quaternion().setFromUnitVectors(UP, axis), v3(1, 1, 1))
  const toWorld = (p) => p.applyMatrix4(headM)
  const sway = (P) => clamp(P.y / headBase.y, 0, 1.3)

  /** Fill a (u, v) blade with lines of sentences along u, then trace its two side edges. */
  function drawBlade(S, { K, fill = 1.42, maxH = 0.085, minH = 0.007, edgeH = 0, color, info }) {
    for (let j = 0; j < K; j++) {
      const v0 = -1 + ((j + 0.5) * 2) / K
      layLine(ctx, {
        S, line: (t) => [t, v0], next: (t) => [t, v0 + 2 / K], t0: 0.03, t1: 0.985, fill, minH, maxH,
        decorate: (w) => Object.assign(w, info(w.tc), { color: color(w.tc, v0, false) }),
      })
    }
    if (!edgeH) return
    for (const side of [-1, 1]) {
      layLine(ctx, {
        S, line: (t) => [t, side * 0.975], t0: 0.04, t1: 0.99, hScale: () => edgeH, gap: 0.1, minH,
        decorate: (w) => Object.assign(w, info(w.tc), { color: color(w.tc, side, true) }),
      })
    }
  }

  /* ------------------------------------------------ stem ---- */
  const stemR = (t) => 0.064 + 0.04 * Math.pow(1 - t, 1.4) + 0.06 * Math.pow(1 - smooth(t, 0, 0.05), 2)
  for (const L of [{ n: 9, r: 1, tw: 1.6, c: 1 }, { n: 7, r: 0.7, tw: -1.2, c: 0.6 }]) {
    const S = tube((t) => stemCurve.getPoint(t), (t) => stemR(t) * L.r, 300)
    for (let s = 0; s < L.n; s++) {
      const a0 = (s / L.n) * Math.PI * 2 + rnd() * 0.25
      layLine(ctx, {
        S, line: (t) => [t, a0 + L.tw * Math.PI * 2 * t],
        next: (t) => [t, a0 + (Math.PI * 2) / L.n + L.tw * Math.PI * 2 * t],
        t0: 0.004, t1: 0.995, fill: 1.25, maxH: 0.13,
        decorate: (w) => {
          // green, turning blue-green toward the flower spike
          const c = lerpColor(PAL.stem, w.tc + jit(0.18)).lerp(STEM_TOP, 0.45 * smooth(w.tc, 0.7, 1)).multiplyScalar(L.c)
          Object.assign(w, { comp: COMP.STEM, color: c, delay: w.tc, hinge: w.pose[1].P.clone(), sway: sway(w.pose[1].P) })
        },
      })
    }
  }

  /* ------------------------------------------------ leaves: palmate, cut almost to the base ---- */
  const NSEG = 5
  // blade radius (0..1) at angle tn (-1..1): five diamond-shaped segments cut almost to the base,
  // each notched again into three pointed lobes, with small teeth along the margin
  const lobe = (tn) => {
    const x = ((clamp(tn, -1, 1) + 1) / 2) * NSEG
    const j = Math.min(NSEG - 1, Math.floor(x))
    const s = 2 * (x - j) - 1, as = Math.abs(s)
    const centre = ((j + 0.5) / NSEG) * 2 - 1
    const g = 1 - 0.34 * Math.pow(Math.abs(centre), 1.6) // the backward segments are shorter
    const cut = 1 - smooth(as, 0.86, 1)
    const env = 1 - 0.5 * Math.pow(as, 1.2)
    const notch = 1 - 0.34 * Math.max(0, 1 - Math.abs(as - 0.44) / 0.1)
    const teeth = 1 - 0.05 * Math.abs(Math.sin(7.5 * Math.PI * s))
    return { r: g * (0.1 + 0.9 * cut * env * notch * teeth), s }
  }
  // leaves climb the stem right up to the spike, getting smaller
  const NLEAF = 10
  for (let li = 0; li < NLEAF; li++) {
    const q = li / (NLEAF - 1)
    const lf = {
      t: 0.1 + 0.87 * q,
      az: (li * 137.5 + 25) * DEG,
      R: (1.45 - 0.85 * q) * (0.92 + rnd() * 0.12),
      Lp: 0.62 - 0.5 * q,
      span: (128 - 10 * q) * DEG,
      e0: 34 - 8 * q,
    }
    const D = v3(Math.cos(lf.az), 0, Math.sin(lf.az))
    const Lt = D.clone().cross(UP).normalize()
    const B = stemCurve.getPoint(lf.t).addScaledVector(D, stemR(lf.t) * 0.8)
    // petiole: rises from the stem and arches out to the blade's centre (pose 0: held up against the stem)
    const pet = [0, 1].map((pose) => {
      const e = (pose ? 40 : 76) * DEG, e1 = e + 18 * DEG
      const C = B.clone().addScaledVector(D, lf.Lp * Math.cos(e)).addScaledVector(UP, lf.Lp * Math.sin(e))
      const M = B.clone().addScaledVector(D, 0.5 * lf.Lp * Math.cos(e1)).addScaledVector(UP, 0.5 * lf.Lp * Math.sin(e1))
      return { C, curve: new THREE.QuadraticBezierCurve3(B, M, C) }
    })
    const Spet = (s, v, pose) => pet[pose].curve.getPoint(clamp(s, 0, 1)).addScaledVector(Lt, v * 0.012)
    // blade: S(radius 0..1, angle -1..1); pose 0 is folded up like a closed hand
    const S = (rn, tn, pose) => {
      const th = tn * lf.span * (pose ? 1 : 0.26)
      const r = rn * lf.R * (pose ? 1 : 0.8)
      const e = (pose ? lf.e0 - 30 * rn * 0.5 : 72 - 8 * rn) * DEG
      const rh = D.clone().multiplyScalar(Math.cos(th)).addScaledVector(Lt, Math.sin(th))
      const wave = pose ? 0.03 * lf.R * Math.sin(tn * 17 + rn * 5) * rn * rn : 0
      return pet[pose].C.clone().addScaledVector(rh, r * Math.cos(e)).addScaledVector(UP, r * Math.sin(e) + wave)
    }
    const hinge = B.clone()
    // each leaf gathers just after the growing stem tip has passed it, then unfolds
    // (arrival starts at uLeaf = 0.85 * delay, unfolding at uLeafOpen = 0.75 * open: see wordShaders.js)
    const tLeaf = Math.max(4.5, growAt(lf.t) + 0.3)
    const d0 = (tLeaf - 4.5) / 8.5
    const open = clamp((tLeaf + 1.6 - 9) / 8 / 0.75, 0, 1)
    const info = (rn) => ({
      comp: COMP.LEAF, hinge, sway: sway(hinge), delay: clamp(d0 + rn * 0.12 + rnd() * 0.04, 0, 1), open,
    })
    layLine(ctx, {
      S: Spet, line: (t) => [t, 0], t0: 0.03, t1: 0.97, hScale: () => 0.034 + 0.02 * (1 - q), gap: 0.15,
      decorate: (w) => Object.assign(w, info(0), { color: lerpColor(PAL.leaf, 0.42 + jit(0.1)).lerp(VIOLET, 0.15) }),
    })
    // blade fill: concentric rows of sentences, broken wherever the blade is cut, so every
    // segment and lobe is a solid shape of text
    const nRing = Math.round(clamp(lf.R / sp(0.032), 12, 50)), dr = 0.95 / nRing
    for (let ri = 0; ri < nRing; ri++) {
      const rn = 0.05 + (ri + 0.5) * dr
      const NS = 480
      let ta = null
      for (let k = 0; k <= NS; k++) {
        const tn = -1 + (2 * k) / NS
        const inside = k < NS && lobe(tn).r * 0.97 > rn
        if (inside && ta === null) ta = tn
        if (inside || ta === null) continue
        const a = ta, b = tn
        ta = null
        layLine(ctx, {
          S, line: (t) => [rn, a + (b - a) * t], next: (t) => [rn + dr, a + (b - a) * t], t0: 0, t1: 1,
          fill: 1.35, minH: 0.012, maxH: 0.075, gap: 0.15,
          decorate: (w) => {
            const s = lobe(w.ab[1]).s
            const vein = Math.max(1 - Math.abs(s) / 0.1, 1 - Math.abs(Math.abs(s) - 0.7) / 0.08, 0)
            Object.assign(w, info(rn), { color: lerpColor(PAL.leaf, 0.3 + 0.4 * rn + 0.18 * vein + jit(0.12)) })
          },
        })
      }
    }
    // the midrib of each segment, lying just on top of the blade
    for (let j = 0; j < NSEG; j++) {
      const tc = ((j + 0.5) / NSEG) * 2 - 1
      layLine(ctx, {
        S: (a, b, pose) => S(a, b, pose).addScaledVector(UP, 0.01), line: (t) => [t, tc], t0: 0.03, t1: lobe(tc).r * 0.93,
        hScale: () => 0.02 + 0.012 * lf.R, gap: 0.12, minH: 0.01,
        decorate: (w) => Object.assign(w, info(w.ab[0]), { color: lerpColor(PAL.leaf, 0.88 + jit(0.1)) }),
      })
    }
    // the jagged leaf outline, drawn by one continuous chain of sentences
    layLine(ctx, {
      S, line: (t) => [lobe(-1 + 2 * t).r * 0.985, -1 + 2 * t], t0: 0.003, t1: 0.997,
      hScale: () => 0.026 + 0.014 * lf.R, gap: 0.1, minH: 0.01,
      decorate: (w) => Object.assign(w, info(w.ab[0]), { color: lerpColor(PAL.leaf, 0.86 + jit(0.12)) }),
    })
  }

  /* ------------------------------------------------ the flower spike (raceme) ---- */
  // head-local space: +y runs up the spike from the top of the leafy stem
  const rl = (t) => v3(0.15 * t * t, RACEME_H * t, -0.06 * t * t)
  const rachisR = (t) => 0.058 - 0.042 * Math.max(t, 0)
  // the spike's stalk starts inside the top of the stem (just thinner), so the two overlap without a seam
  const R0 = -0.12, rs = (s) => R0 + (1 - R0) * s
  for (const L of [{ n: 7, r: 1, tw: 0.8, c: 1 }, { n: 5, r: 0.7, tw: -0.6, c: 0.6 }]) {
    const S = tube((s) => toWorld(rl(rs(s))), (s) => rachisR(rs(s)) * L.r, 180)
    for (let s = 0; s < L.n; s++) {
      const a0 = (s / L.n) * Math.PI * 2 + rnd() * 0.3, tw = L.tw * Math.PI * 2
      layLine(ctx, {
        S, line: (t) => [t, a0 + tw * t], next: (t) => [t, a0 + (Math.PI * 2) / L.n + tw * t],
        t0: 0, t1: 0.99, fill: 1.25, minH: 0.006, maxH: 0.1,
        decorate: (w) => Object.assign(w, {
          comp: COMP.CENTRE, color: lerpColor(PAL.rachis, w.tc + jit(0.15)).multiplyScalar(L.c), hinge: w.pose[1].P.clone(),
          delay: clamp(0.01 + 0.25 * w.tc + jit(0.02), 0, 1), sway: 1,
        }),
      })
    }
  }

  /* ------------------------------------------------ flowers: lowest open first, the tip stays in bud ---- */
  const NF = 28
  for (let i = 0; i < NF; i++) {
    const k = i / (NF - 1)
    const t = 0.95 * Math.pow(k, 0.92)
    const th = i * GOLDEN + jit(0.3)
    const size = (1 - 0.56 * Math.pow(k, 1.3)) * (0.95 + rnd() * 0.1)
    const open = 1.12 * Math.pow(k, 1.12) + jit(0.05) // >= 1: never opens
    const budness = smooth(open, 0.75, 1.1)
    const o = v3(Math.cos(th), 0, Math.sin(th))

    // pedicel: from the spike, out and up to the receptacle Q
    const A = rl(t).addScaledVector(o, rachisR(t) * 0.7)
    const pl = (0.1 + 0.36 * Math.pow(1 - k, 1.3)) * size // the lowest flowers sit on the longest stalks
    const Q = A.clone().addScaledVector(o, pl * 0.75).addScaledVector(UP, pl * 0.7)
    const pedC = new THREE.QuadraticBezierCurve3(A, A.clone().addScaledVector(o, pl * 0.6).addScaledVector(UP, pl * 0.1), Q)
    const dHelmet = clamp(0.02 + 0.24 * k + jit(0.02), 0, 1)

    // a green bract at the foot of each lower flower stalk: leaf-like at the base of the spike, narrow higher up
    if (k < 0.45) {
      const bl = (0.34 - 0.5 * k) * (0.9 + rnd() * 0.2), bw = bl * (0.32 - 0.4 * k)
      const ob = v3(Math.cos(th + 0.5), 0, Math.sin(th + 0.5))
      const d = ob.clone().multiplyScalar(0.75).addScaledVector(UP, 0.6).normalize()
      const wv = v3(-ob.z, 0, ob.x), n = d.clone().cross(wv)
      const hingeB = toWorld(A.clone())
      drawBlade(
        (u, v) => toWorld(A.clone().addScaledVector(d, u * bl).addScaledVector(wv, v * bw * lanceShape(clamp(u, 0, 1)))
          .addScaledVector(n, 0.25 * bw * v * v - 0.06 * bl * u * u)),
        {
          K: 3, maxH: 0.04, edgeH: 0.014,
          color: (u, v, edge) => lerpColor(PAL.leaf, (edge ? 0.85 : 0.35 + 0.4 * u) + jit(0.1)),
          info: () => ({ comp: COMP.CENTRE, hinge: hingeB, delay: clamp(dHelmet - 0.01, 0, 1), sway: 1 }),
        }
      )
    }
    {
      const S = tube((s) => toWorld(pedC.getPoint(s)), () => 0.006 + 0.012 * size, 24, UP)
      for (const a0 of [0, Math.PI]) {
        layLine(ctx, {
          S, line: (s) => [s, a0 + 1.5 * s], t0: 0.02, t1: 0.98, hScale: () => 0.008 + 0.018 * size, gap: 0.15, minH: 0.004,
          decorate: (w) => Object.assign(w, {
            comp: COMP.CENTRE, color: lerpColor(PAL.rachis, 0.5 + jit(0.2)), hinge: w.pose[1].P.clone(), delay: dHelmet, sway: 1,
          }),
        })
      }
    }

    // flower frame per pose: the bud points up along the spike, the open flower faces outward
    const f1 = o.clone().addScaledVector(UP, -0.1 + jit(0.12)).add(v3(jit(0.15), 0, jit(0.15))).normalize()
    const f0 = o.clone().multiplyScalar(0.5).addScaledVector(UP, 0.86).normalize()
    const frames = [f0, f1].map((f) => {
      const uF = UP.clone().addScaledVector(f, -f.dot(UP)).normalize()
      return { f, uF, sd: uF.clone().cross(f) }
    })
    const scl = [size * 0.82, size]
    const toF = (p, pose) => {
      const F = frames[pose], s = scl[pose]
      return toWorld(Q.clone().addScaledVector(F.sd, p.x * s).addScaledVector(F.uF, p.y * s).addScaledVector(F.f, p.z * s))
    }
    const hinge = toF(v3(), 1)
    const tint = TINTS[Math.floor(rnd() * TINTS.length)], tintAmt = 0.1 + rnd() * 0.2
    const tOpen = bloomStart(open)
    const dInner = Math.max(dHelmet + 0.03, arriveAt(Math.min(tOpen - 1, 21.5)))
    const dStamen = Math.max(dInner, arriveAt(Math.min(tOpen + 0.8, 22.2)))
    const petal = (delay) => () => ({ comp: COMP.PETAL, hinge, delay: clamp(delay + jit(0.02), 0, 1), open, sway: 1 })
    const shade = (palette, tone, dim = 1) =>
      lerpColor(palette, tone).lerp(tint, tintAmt).lerp(lerpColor(PAL.bud, tone), budness * 0.7).multiplyScalar(dim)

    // the hood: outer skin, then a darker inner skin seen through the mouth
    const Kh = Math.round(clamp((0.42 * size) / sp(0.03), 6, 18))
    for (const inset of [0, 0.022]) {
      drawBlade((u, v, pose) => toF(helmetLocal(u, v, pose, inset), pose), {
        K: Kh, maxH: 0.07, edgeH: inset ? 0 : 0.02 + 0.014 * size,
        color: (u, v, edge) => {
          const top = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.1)), 0.6)
          if (edge) return shade(PAL.edge, 0.3 + 0.6 * top + jit(0.15), 0.85)
          if (inset) return shade(PAL.inner, 0.2 + 0.6 * top + jit(0.15))
          return shade(PAL.helmet, 0.14 + 0.68 * top + Math.abs(v) * 0.08 + jit(0.12), 0.6 + 0.4 * smooth(u, 0, 0.3))
        },
        info: petal(dHelmet + (inset ? 0.01 : 0)),
      })
    }

    for (const side of [-1, 1]) {
      // lateral sepals: two round "cheeks" under the hood, cupped toward the face
      const lat = [0, 1].map((pose) => bladeLocal({
        base: v3(side * 0.05, 0.13, 0.03), L: pose ? 0.36 : 0.26, W: pose ? 0.165 : 0.11, shape: roundShape,
        d: pose ? norm(side * 0.82, 0.2, 0.45) : norm(side * 0.12, 0.9, 0.3), cup: pose ? 0.55 : 1.1, wDir: UP, flip: side,
      }))
      drawBlade((u, v, pose) => toF(lat[pose](u, v), pose), {
        K: Math.round(clamp((0.33 * size) / sp(0.03), 4, 12)), maxH: 0.06, edgeH: 0.016 + 0.01 * size,
        color: (u, v, edge) => (edge ? shade(PAL.edge, 0.45 + 0.5 * u + jit(0.2), 0.85) : shade(PAL.sepal, 0.3 + 0.6 * u + jit(0.12), 0.7 + 0.3 * u)),
        info: petal(dInner),
      })
      // lower sepals: two narrow tongues hanging below the mouth
      const low = [0, 1].map((pose) => bladeLocal({
        base: v3(side * 0.03, 0.06, 0.05), L: pose ? 0.22 : 0.18, W: 0.05, shape: lanceShape,
        d: pose ? norm(side * 0.2, -0.85, 0.45) : norm(side * 0.05, 0.65, 0.55), cup: 0.3, wDir: v3(1, 0, 0), flip: side,
      }))
      drawBlade((u, v, pose) => toF(low[pose](u, v), pose), {
        K: Math.round(clamp((0.1 * size) / sp(0.034), 2, 4)), maxH: 0.045, edgeH: 0,
        color: (u) => shade(PAL.sepal, 0.25 + 0.5 * u + jit(0.15), 0.75),
        info: petal(dInner),
      })
    }

    // stamens: a tuft of pale filaments with dark anthers filling the mouth
    for (let s = 0; s < 9; s++) {
      const jx = jit(0.12), jy = jit(0.2)
      const st = [0, 1].map((pose) => {
        const base = v3(jx * 0.5, 0.07 + jy * 0.15, 0)
        const d = pose ? norm(jx * 2, -0.25 + jy, 1) : norm(jx, 0.9, 0.35)
        const len = pose ? 0.1 + rnd() * 0.05 : 0.07
        return (u, v) => base.clone().addScaledVector(d, u * len).add(v3(v * 0.008, 0, 0))
      })
      layLine(ctx, {
        S: (u, v, pose) => toF(st[pose](u, v), pose), line: (u) => [u, 0], t0: 0.05, t1: 0.99,
        hScale: () => 0.008 + 0.008 * size, gap: 0.12, minH: 0.004,
        decorate: (w) => Object.assign(w, petal(dStamen)(), { color: lerpColor(PAL.stamen, w.tc + jit(0.08)) }),
      })
    }
  }

  const attributes = pack(ctx.out, rnd)
  const langs = new Set(ctx.out.map((w) => w.ph.lang))
  return { attributes, count: ctx.out.length, languages: langs.size, headBase }
}
