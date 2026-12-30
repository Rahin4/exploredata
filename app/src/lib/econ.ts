import type { Row } from './data'
import { isMissing, toNum } from './stats'

// Small, dependency-free econometrics helpers: Welch t-test, chi-square test, OLS.
// All p-values come from the incomplete beta and gamma functions below.

export const fmtP = (p: number) => !Number.isFinite(p) ? '—' : p < 0.0001 ? '< 0.0001' : p.toFixed(4)
const round3 = (x: number) => Number.isFinite(x) ? Math.round(x * 1000) / 1000 : x

// --- special functions (Numerical Recipes) ---
const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
]

export function lgamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x)
  x -= 1
  let a = LANCZOS[0]
  const t = x + 7.5
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (x + i)
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a)
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 200, EPS = 3e-12, FPMIN = 1e-300
  const qab = a + b, qap = a + 1, qam = a - 1
  let c = 1
  let d = 1 - qab * x / qap
  if (Math.abs(d) < FPMIN) d = FPMIN
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    h *= d * c
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < EPS) break
  }
  return h
}

export function betai(a: number, b: number, x: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b
}

// Two-sided p-value for a t statistic with df degrees of freedom.
export function tTwoSidedP(t: number, df: number): number {
  if (!(df > 0) || Number.isNaN(t)) return NaN
  if (!Number.isFinite(t)) return 0
  return betai(df / 2, 0.5, df / (df + t * t))
}

// Two-sided critical t for a confidence level (default 95%).
export function tCritical(df: number, conf = 0.95): number {
  // A two-sided 95% interval leaves 2.5% in each tail, so the target CDF is 0.975.
  const target = 1 - (1 - conf) / 2
  let lo = 0, hi = 100
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    const cdf = 1 - tTwoSidedP(mid, df) / 2
    if (cdf < target) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

function gser(a: number, x: number): number {
  let ap = a
  let sum = 1 / a
  let del = sum
  for (let n = 1; n < 200; n++) {
    ap++
    del *= x / ap
    sum += del
    if (Math.abs(del) < Math.abs(sum) * 3e-12) break
  }
  return sum * Math.exp(-x + a * Math.log(x) - lgamma(a))
}

function gcf(a: number, x: number): number {
  const FPMIN = 1e-300
  let b = x + 1 - a
  let c = 1 / FPMIN
  let d = 1 / b
  let h = d
  for (let i = 1; i < 200; i++) {
    const an = -i * (i - a)
    b += 2
    d = an * d + b
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = b + an / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 3e-12) break
  }
  return Math.exp(-x + a * Math.log(x) - lgamma(a)) * h
}

// Regularized lower incomplete gamma P(a, x).
export function gammaP(a: number, x: number): number {
  if (!(a > 0) || x < 0) return NaN
  if (x === 0) return 0
  return x < a + 1 ? gser(a, x) : 1 - gcf(a, x)
}

// Upper-tail p-value for a chi-square statistic.
export function chiSquareP(chi2: number, df: number): number {
  if (!(df > 0) || chi2 < 0) return NaN
  return 1 - gammaP(df / 2, chi2 / 2)
}

export function quartiles(values: number[]): [number, number, number, number, number] {
  if (!values.length) return [0, 0, 0, 0, 0]
  const s = [...values].sort((a, b) => a - b)
  const q = (f: number) => {
    const pos = (s.length - 1) * f
    const base = Math.floor(pos)
    const rest = pos - base
    return s[base + 1] !== undefined ? s[base] + rest * (s[base + 1] - s[base]) : s[base]
  }
  return [s[0], q(0.25), q(0.5), q(0.75), s[s.length - 1]]
}

export interface GroupSummary { label: string; n: number; mean: number; sd: number; values: number[] }
export interface WelchResult {
  a: GroupSummary; b: GroupSummary; t: number; df: number; p: number
  diff: number; ciLow: number; ciHigh: number; cohenD: number; excluded: number
}

function summarize(label: string, values: number[]): GroupSummary {
  const n = values.length
  const mean = values.reduce((a, b) => a + b, 0) / n
  const variance = n > 1 ? values.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1) : 0
  return { label, n, mean: round3(mean), sd: round3(Math.sqrt(variance)), values }
}

// Welch's t-test for two group means. It does not assume equal variances.
export function welchTTest(rows: Row[], groupCol: string, valueCol: string, groupA?: string, groupB?: string): WelchResult | null {
  const groups = new Map<string, number[]>()
  let excluded = 0
  rows.forEach(r => {
    const v = toNum(r[valueCol])
    if (v === null) { excluded++; return }
    const k = isMissing(r[groupCol]) ? '(missing)' : String(r[groupCol])
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(v)
  })
  const names = groupA && groupB && groups.has(groupA) && groups.has(groupB)
    ? [groupA, groupB]
    : [...groups.entries()].sort((x, y) => y[1].length - x[1].length).slice(0, 2).map(e => e[0])
  if (names.length < 2) return null
  const a = summarize(names[0], groups.get(names[0])!)
  const b = summarize(names[1], groups.get(names[1])!)
  if (a.n < 2 || b.n < 2) return null
  const va = a.sd ** 2 / a.n, vb = b.sd ** 2 / b.n
  const se = Math.sqrt(va + vb)
  if (!(se > 0)) return null
  const t = (a.mean - b.mean) / se
  const df = (va + vb) ** 2 / (va ** 2 / (a.n - 1) + vb ** 2 / (b.n - 1))
  const crit = tCritical(df)
  const diff = a.mean - b.mean
  const pooled = Math.sqrt(((a.n - 1) * a.sd ** 2 + (b.n - 1) * b.sd ** 2) / (a.n + b.n - 2))
  return {
    a, b, t: round3(t), df: round3(df), p: tTwoSidedP(t, df), diff: round3(diff),
    ciLow: round3(diff - crit * se), ciHigh: round3(diff + crit * se),
    cohenD: round3(pooled > 0 ? diff / pooled : 0), excluded,
  }
}

export interface ChiResult {
  aLevels: string[]; bLevels: string[]; observed: number[][]; expected: number[][]
  chi2: number; df: number; p: number; cramersV: number; n: number; used: number
}

// Chi-square test of independence for two category columns.
export function chiSquareTest(rows: Row[], aCol: string, bCol: string, maxLevels = 8): ChiResult | null {
  const counts = (col: string) => {
    const m = new Map<string, number>()
    rows.forEach(r => {
      const k = isMissing(r[col]) ? '(missing)' : String(r[col])
      m.set(k, (m.get(k) ?? 0) + 1)
    })
    return m
  }
  const am = counts(aCol), bm = counts(bCol)
  const top = (m: Map<string, number>) => [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, maxLevels).map(e => e[0])
  const aLevels = top(am), bLevels = top(bm)
  if (aLevels.length < 2 || bLevels.length < 2) return null
  const aIndex = new Map(aLevels.map((l, i) => [l, i]))
  const bIndex = new Map(bLevels.map((l, i) => [l, i]))
  const observed = aLevels.map(() => bLevels.map(() => 0))
  let used = 0
  rows.forEach(r => {
    const a = isMissing(r[aCol]) ? '(missing)' : String(r[aCol])
    const b = isMissing(r[bCol]) ? '(missing)' : String(r[bCol])
    const i = aIndex.get(a), j = bIndex.get(b)
    if (i === undefined || j === undefined) return
    observed[i][j]++
    used++
  })
  if (!used) return null
  const rowTotals = observed.map(row => row.reduce((a, b) => a + b, 0))
  const colTotals = bLevels.map((_, j) => observed.reduce((a, row) => a + row[j], 0))
  const expected = observed.map((_, i) => bLevels.map((__, j) => rowTotals[i] * colTotals[j] / used))
  let chi2 = 0
  observed.forEach((row, i) => row.forEach((o, j) => {
    const e = expected[i][j]
    if (e > 0) chi2 += (o - e) ** 2 / e
  }))
  const df = (aLevels.length - 1) * (bLevels.length - 1)
  return {
    aLevels, bLevels, observed, expected: expected.map(r => r.map(v => round3(v))),
    chi2: round3(chi2), df, p: chiSquareP(chi2, df),
    cramersV: round3(Math.sqrt(chi2 / (used * Math.min(aLevels.length - 1, bLevels.length - 1)))),
    n: rows.length, used,
  }
}

function invertMatrix(A: number[][]): number[][] | null {
  const n = A.length
  const M = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r
    if (Math.abs(M[pivot][col]) < 1e-12) return null
    if (pivot !== col) { const tmp = M[pivot]; M[pivot] = M[col]; M[col] = tmp }
    const pv = M[col][col]
    for (let j = 0; j < 2 * n; j++) M[col][j] /= pv
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const f = M[r][col]
      if (!f) continue
      for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[col][j]
    }
  }
  return M.map(row => row.slice(n))
}

export interface Coef { name: string; beta: number; se: number; t: number; p: number }
export interface OlsResult {
  coefs: Coef[]; r2: number; adjR2: number; n: number; k: number
  fitted: number[]; residuals: number[]; sse: number
}

// Ordinary least squares with one or more numeric predictors.
export function ols(rows: Row[], yCol: string, xCols: string[], maxRows = 50000): OlsResult | null {
  const xs = xCols.filter(c => c && c !== yCol)
  if (!xs.length) return null
  const data: number[][] = []
  const ys: number[] = []
  for (const r of rows) {
    if (ys.length >= maxRows) break
    const y = toNum(r[yCol])
    if (y === null) continue
    const vals = xs.map(c => toNum(r[c]))
    if (vals.some(v => v === null)) continue
    data.push(vals as number[])
    ys.push(y)
  }
  const n = ys.length
  const k = xs.length + 1
  if (n <= k + 1) return null
  const X = data.map(row => [1, ...row])
  const XtX = Array.from({ length: k }, () => Array(k).fill(0))
  const Xty = Array(k).fill(0)
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < k; a++) {
      Xty[a] += X[i][a] * ys[i]
      for (let b = 0; b < k; b++) XtX[a][b] += X[i][a] * X[i][b]
    }
  }
  const inv = invertMatrix(XtX)
  if (!inv) return null
  const beta = inv.map(row => row.reduce((s, v, j) => s + v * Xty[j], 0))
  const fitted = X.map(row => row.reduce((s, v, j) => s + v * beta[j], 0))
  const residuals = ys.map((y, i) => y - fitted[i])
  const sse = residuals.reduce((s, e) => s + e * e, 0)
  const meanY = ys.reduce((a, b) => a + b, 0) / n
  const sst = ys.reduce((s, y) => s + (y - meanY) ** 2, 0)
  const r2 = sst > 0 ? 1 - sse / sst : 0
  const adjR2 = 1 - (1 - r2) * (n - 1) / (n - k)
  const sigma2 = sse / (n - k)
  const names = ['Intercept', ...xs]
  const coefs = beta.map((value, j) => {
    const se = Math.sqrt(Math.max(0, sigma2 * inv[j][j]))
    const t = se > 0 ? value / se : (value === 0 ? 0 : Infinity)
    return { name: names[j], beta: round3(value), se: round3(se), t: round3(t), p: tTwoSidedP(t, n - k) }
  })
  return { coefs, r2: round3(r2), adjR2: round3(adjR2), n, k, fitted, residuals, sse: round3(sse) }
}

// --- extra tests ---
function pairedPairs(rows: Row[], aCol: string, bCol: string) {
  const pairs: [number, number][] = []
  let excluded = 0
  rows.forEach(r => { const a = toNum(r[aCol]), b = toNum(r[bCol]); if (a === null || b === null) excluded++; else pairs.push([a, b]) })
  return { pairs, excluded }
}

export function pairedTTest(rows: Row[], aCol: string, bCol: string) {
  const { pairs, excluded } = pairedPairs(rows, aCol, bCol)
  const diffs = pairs.map(([a, b]) => a - b)
  const n = diffs.length
  if (n < 3) return null
  const mean = diffs.reduce((x, y) => x + y, 0) / n
  const sd = Math.sqrt(diffs.reduce((x, y) => x + (y - mean) ** 2, 0) / Math.max(1, n - 1))
  if (!(sd > 0)) return null
  const se = sd / Math.sqrt(n)
  const t = mean / se
  const df = n - 1
  const crit = tCritical(df)
  return { n, meanDiff: round3(mean), sdDiff: round3(sd), t: round3(t), df, p: tTwoSidedP(t, df), ciLow: round3(mean - crit * se), ciHigh: round3(mean + crit * se), excluded }
}

function ranks(values: number[]): number[] {
  const sorted = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v)
  const out = new Array(values.length)
  let i = 0
  while (i < sorted.length) {
    let j = i
    while (j + 1 < sorted.length && sorted[j + 1].v === sorted[i].v) j++
    const avg = (i + j) / 2 + 1
    for (let k = i; k <= j; k++) out[sorted[k].i] = avg
    i = j + 1
  }
  return out
}

export function spearman(rows: Row[], aCol: string, bCol: string) {
  const { pairs, excluded } = pairedPairs(rows, aCol, bCol)
  const n = pairs.length
  if (n < 3) return null
  const ra = ranks(pairs.map(p => p[0])), rb = ranks(pairs.map(p => p[1]))
  const ma = ra.reduce((x, y) => x + y, 0) / n, mb = rb.reduce((x, y) => x + y, 0) / n
  let num = 0, da = 0, db = 0
  for (let i = 0; i < n; i++) { const xa = ra[i] - ma, xb = rb[i] - mb; num += xa * xb; da += xa * xa; db += xb * xb }
  const den = Math.sqrt(da * db)
  if (!den) return null
  const rho = num / den
  const t = rho * Math.sqrt((n - 2) / Math.max(1e-12, 1 - rho * rho))
  return { rho: round3(rho), t: round3(t), df: n - 2, p: tTwoSidedP(t, n - 2), n, excluded }
}

export function anova(rows: Row[], groupCol: string, valueCol: string) {
  const groups = new Map<string, number[]>()
  let excluded = 0
  rows.forEach(r => { const v = toNum(r[valueCol]); if (v === null) { excluded++; return } const k = isMissing(r[groupCol]) ? '(missing)' : String(r[groupCol]); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(v) })
  const entries = [...groups.entries()].filter(([, v]) => v.length > 0)
  if (entries.length < 3) return null
  const all = entries.flatMap(([, v]) => v)
  const N = all.length
  const grand = all.reduce((a, b) => a + b, 0) / N
  let ssb = 0, ssw = 0
  const gs = entries.map(([label, vals]) => { const m = vals.reduce((a, b) => a + b, 0) / vals.length; ssb += vals.length * (m - grand) ** 2; vals.forEach(v => { ssw += (v - m) ** 2 }); return { label, n: vals.length, mean: round3(m) } }).sort((a, b) => b.n - a.n).slice(0, 12)
  const dfB = entries.length - 1, dfW = N - entries.length
  if (dfW < 1) return null
  const F = (ssb / dfB) / (ssw / dfW || 1e-12)
  const p = betai(dfW / 2, dfB / 2, dfW / (dfW + dfB * F))
  const eta2 = (ssb + ssw) > 0 ? ssb / (ssb + ssw) : 0
  return { F: round3(F), dfB, dfW, p, eta2: round3(eta2), n: N, excluded, groups: gs }
}

export function mannWhitney(rows: Row[], groupCol: string, valueCol: string, groupA?: string, groupB?: string) {
  const groups = new Map<string, number[]>()
  rows.forEach(r => { const v = toNum(r[valueCol]); if (v === null) return; const k = isMissing(r[groupCol]) ? '(missing)' : String(r[groupCol]); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(v) })
  const names = groupA && groupB && groups.has(groupA) && groups.has(groupB) && groupA !== groupB ? [groupA, groupB] : [...groups.entries()].sort((x, y) => y[1].length - x[1].length).slice(0, 2).map(e => e[0])
  if (names.length < 2) return null
  const a = groups.get(names[0])!, b = groups.get(names[1])!
  if (!a.length || !b.length) return null
  const combined = [...a.map(v => [v, 0] as const), ...b.map(v => [v, 1] as const)].sort((x, y) => x[0] - y[0])
  const rk = ranks(combined.map(c => c[0]))
  let Ra = 0; combined.forEach((c, i) => { if (c[1] === 0) Ra += rk[i] })
  const na = a.length, nb = b.length
  const Ua = Ra - na * (na + 1) / 2
  const U = Math.min(Ua, na * nb - Ua)
  const mu = na * nb / 2
  const sigma = Math.sqrt(na * nb * (na + nb + 1) / 12)
  const z = sigma > 0 ? (U - mu) / sigma : 0
  const p = 2 * (1 - gammaP(0.5, z * z / 2))
  return { aLabel: names[0], bLabel: names[1], na, nb, U: round3(U), z: round3(z), p: Math.min(1, Math.max(0, p)), excluded: rows.length - na - nb }
}

export function kruskalWallis(rows: Row[], groupCol: string, valueCol: string) {
  const groups = new Map<string, number[]>()
  let excluded = 0
  rows.forEach(r => { const v = toNum(r[valueCol]); if (v === null) { excluded++; return } const k = isMissing(r[groupCol]) ? '(missing)' : String(r[groupCol]); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(v) })
  return kruskalFromGroups(groups, excluded)
}

export function kruskalFromGroups(groups: Map<string, number[]>, excluded: number) {
  const entries = [...groups.entries()].filter(([, v]) => v.length > 0)
  if (entries.length < 3) return null
  const all = entries.flatMap(([, v]) => v)
  const N = all.length
  const rk = ranks(all)
  let idx = 0
  let H = 0
  const summaries: { label: string; n: number; meanRank: number }[] = []
  entries.forEach(([label, vals]) => { const slice = rk.slice(idx, idx + vals.length); idx += vals.length; const R = slice.reduce((a, b) => a + b, 0); H += R * R / vals.length; summaries.push({ label, n: vals.length, meanRank: round3(R / vals.length) }) })
  H = (12 / (N * (N + 1))) * H - 3 * (N + 1)
  const df = entries.length - 1
  const p = chiSquareP(Math.max(0, H), df)
  return { H: round3(H), df, p, n: N, excluded, groups: summaries.sort((a, b) => b.n - a.n).slice(0, 12) }
}

export function oneSampleTTest(rows: Row[], valueCol: string, mu: number) {
  const vals: number[] = []
  let excluded = 0
  rows.forEach(r => { const v = toNum(r[valueCol]); if (v === null) excluded++; else vals.push(v) })
  const n = vals.length
  if (n < 3) return null
  const mean = vals.reduce((a, b) => a + b, 0) / n
  const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n - 1))
  if (!(sd > 0)) return null
  const se = sd / Math.sqrt(n)
  const t = (mean - mu) / se
  const df = n - 1
  const crit = tCritical(df)
  return { n, mean: round3(mean), sd: round3(sd), mu, t: round3(t), df, p: tTwoSidedP(t, df), ciLow: round3(mean - crit * se), ciHigh: round3(mean + crit * se), excluded }
}

export function fisherExact2x2(a: number, b: number, c: number, d: number) {
  const lfact = (n: number) => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log(i); return s }
  const logComb = (n: number, k: number) => (k < 0 || k > n) ? -Infinity : lfact(n) - lfact(k) - lfact(n - k)
  const row1 = a + b, col1 = a + c, N = a + b + c + d
  const pObs = Math.exp(logComb(row1, a) + logComb(col1, a) - logComb(N, row1))
  const lo = Math.max(0, row1 + col1 - N), hi = Math.min(row1, col1)
  let p = 0
  for (let x = lo; x <= hi; x++) { const pr = Math.exp(logComb(row1, x) + logComb(col1, x) - logComb(N, row1)); if (pr <= pObs * 1.000001) p += pr }
  return { p: Math.min(1, p), oddsRatio: round3(b * c > 0 ? (a * d) / (b * c) : (a * d > 0 ? Infinity : 1)) }
}
