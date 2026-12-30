import { describe, it, expect } from 'vitest'
import { pairedTTest, spearman, anova, mannWhitney, kruskalWallis, oneSampleTTest, fisherExact2x2 } from './econ'

const rows = [
  { before: 10, after: 12 }, { before: 20, after: 25 }, { before: 30, after: 36 },
  { before: 40, after: 44 }, { before: 50, after: 58 }, { before: 60, after: 61 },
]
const grouped = [
  ...[1, 2, 3, 4, 5].map(v => ({ g: 'A', v })),
  ...[10, 11, 12, 13, 14].map(v => ({ g: 'B', v })),
  ...[20, 21, 22, 23, 24].map(v => ({ g: 'C', v })),
]

describe('extra stats tests', () => {
  it('paired t-test finds a clear change', () => {
    const r = pairedTTest(rows, 'after', 'before')!
    expect(r).not.toBeNull()
    expect(r.meanDiff).toBeGreaterThan(0)
    expect(r.p).toBeLessThan(0.05)
    expect(r.n).toBe(6)
  })
  it('spearman is +1 for perfect rank agreement', () => {
    const r = spearman(rows, 'before', 'after')!
    expect(r.rho).toBe(1)
    expect(r.n).toBe(6)
  })
  it('anova finds separated groups different', () => {
    const r = anova(grouped, 'g', 'v')!
    expect(r.p).toBeLessThan(0.05)
    expect(r.groups.length).toBe(3)
    expect(r.eta2).toBeGreaterThan(0.9)
  })
  it('mann-whitney separates very different groups', () => {
    const r = mannWhitney(grouped, 'g', 'v', 'A', 'C')!
    expect(r.p).toBeLessThan(0.05)
    expect(r.na).toBe(5)
  })
  it('kruskal-wallis finds separated groups different', () => {
    const r = kruskalWallis(grouped, 'g', 'v')!
    expect(r.p).toBeLessThan(0.05)
    expect(r.groups.length).toBe(3)
  })
  it('one-sample t compares average to a target', () => {
    const r = oneSampleTTest(grouped.filter(x => x.g === 'A'), 'v', 100)!
    expect(r.mean).toBe(3)
    expect(r.p).toBeLessThan(0.05)
  })
  it('fisher exact: perfect 2x2 association is significant', () => {
    const strong = fisherExact2x2(10, 0, 0, 10)
    expect(strong.p).toBeLessThan(0.01)
    const none = fisherExact2x2(5, 5, 5, 5)
    expect(none.p).toBeGreaterThan(0.5)
  })
  it('returns null when there is not enough data', () => {
    expect(pairedTTest([{ a: 1, b: 2 }], 'a', 'b')).toBeNull()
    expect(spearman([{ a: 1, b: 2 }], 'a', 'b')).toBeNull()
    expect(anova([{ g: 'A', v: 1 }, { g: 'B', v: 2 }], 'g', 'v')).toBeNull()
  })
})