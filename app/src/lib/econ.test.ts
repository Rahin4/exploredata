import { describe, it, expect } from 'vitest'
import { tTwoSidedP, tCritical, chiSquareP, welchTTest, chiSquareTest, ols, quartiles } from './econ'
import type { Row } from './data'

function rowSet(pairs: [number, number][]): Row[] {
  return pairs.map(([x, y], i) => ({ x, y, g: i % 2 === 0 ? 'A' : 'B' }))
}

describe('t distribution', () => {
  it('gives p = 0.05 for t = 2.228 with 10 degrees of freedom', () => {
    expect(tTwoSidedP(2.228, 10)).toBeCloseTo(0.05, 2)
  })

  it('gives the 95% critical value 2.228 for 10 degrees of freedom', () => {
    expect(tCritical(10, 0.95)).toBeCloseTo(2.228, 2)
  })

  it('gives p near 0.317 for t = 1 with 10 degrees of freedom', () => {
    expect(tTwoSidedP(1, 10)).toBeCloseTo(0.3409, 2)
  })
})

describe('chi-square distribution', () => {
  it('gives p = 0.05 for chi-square 3.841 with 1 degree of freedom', () => {
    expect(chiSquareP(3.841, 1)).toBeCloseTo(0.05, 3)
  })
})

describe('quartiles', () => {
  it('returns min, Q1, median, Q3 and max', () => {
    expect(quartiles([1, 2, 3, 4, 5])).toEqual([1, 2, 3, 4, 5])
    expect(quartiles([10, 0, 20, 30, 40])).toEqual([0, 10, 20, 30, 40])
  })
})

describe('welchTTest', () => {
  const rows: Row[] = [
    { g: 'A', v: 1 }, { g: 'A', v: 2 }, { g: 'A', v: 3 }, { g: 'A', v: 4 }, { g: 'A', v: 5 },
    { g: 'B', v: 2 }, { g: 'B', v: 4 }, { g: 'B', v: 6 }, { g: 'B', v: 8 }, { g: 'B', v: 10 },
    { g: 'A', v: '' },
  ]

  it('computes the means, t, df and p for two groups', () => {
    const r = welchTTest(rows, 'g', 'v', 'A', 'B')!
    expect(r.a.n).toBe(5)
    expect(r.b.n).toBe(5)
    expect(r.a.mean).toBe(3)
    expect(r.b.mean).toBe(6)
    expect(r.t).toBeCloseTo(-1.897, 2)
    expect(r.df).toBeCloseTo(5.882, 2)
    expect(r.p).toBeGreaterThan(0.05)
    expect(r.p).toBeLessThan(0.2)
    expect(r.excluded).toBe(1)
    expect(r.ciLow).toBeLessThan(r.diff)
    expect(r.ciHigh).toBeGreaterThan(r.diff)
  })

  it('returns null when there are fewer than two groups', () => {
    const one: Row[] = [{ g: 'A', v: 1 }, { g: 'A', v: 2 }]
    expect(welchTTest(one, 'g', 'v')).toBeNull()
  })
})

describe('chiSquareTest', () => {
  it('matches a hand-calculated 2x2 table', () => {
    const rows: Row[] = []
    const add = (a: string, b: string, n: number) => { for (let i = 0; i < n; i++) rows.push({ a, b }) }
    add('a1', 'b1', 10); add('a1', 'b2', 20); add('a2', 'b1', 30); add('a2', 'b2', 40)
    const r = chiSquareTest(rows, 'a', 'b')!
    expect(r.used).toBe(100)
    expect(r.df).toBe(1)
    expect(r.chi2).toBeCloseTo(0.7937, 3)
    expect(r.p).toBeCloseTo(0.373, 2)
    expect(r.cramersV).toBeCloseTo(0.0891, 3)
    const i = r.aLevels.indexOf('a1'), j = r.bLevels.indexOf('b1')
    expect(r.observed[i][j]).toBe(10)
    expect(r.expected[i][j]).toBeCloseTo(12, 5)
  })

  it('returns null when a column has only one level', () => {
    expect(chiSquareTest([{ a: 'x', b: 'y' }, { a: 'x', b: 'y' }], 'a', 'b')).toBeNull()
  })
})

describe('ols', () => {
  it('recovers a perfect line y = 1 + 2x', () => {
    const rows = rowSet([[1, 3], [2, 5], [3, 7], [4, 9], [5, 11]])
    const r = ols(rows, 'y', ['x'])!
    expect(r.n).toBe(5)
    expect(r.coefs[0].name).toBe('Intercept')
    expect(r.coefs[0].beta).toBeCloseTo(1, 6)
    expect(r.coefs[1].beta).toBeCloseTo(2, 6)
    expect(r.r2).toBeCloseTo(1, 6)
  })

  it('fits two predictors', () => {
    const rows: Row[] = [
      { y: 2, x1: 1, x2: 0 }, { y: 3, x1: 2, x2: 0 }, { y: 4, x1: 3, x2: 0 },
      { y: 3, x1: 0, x2: 1 }, { y: 5, x1: 0, x2: 2 }, { y: 7, x1: 0, x2: 3 },
      { y: 6, x1: 1, x2: 2 }, { y: 7, x1: 2, x2: 2 },
    ]
    // Exact model: y = 1 + 1*x1 + 2*x2
    const r = ols(rows, 'y', ['x1', 'x2'])
    expect(r).not.toBeNull()
    const c = r!.coefs
    expect(c[1].beta).toBeCloseTo(1, 4)
    expect(c[2].beta).toBeCloseTo(2, 4)
  })

  it('returns null with too few complete rows', () => {
    expect(ols([{ y: 1, x: 1 }], 'y', ['x'])).toBeNull()
  })
})
