import { describe, it, expect } from 'vitest'
import { pairRelations, trendSeries, distributionInsight, suggestedActions, filterAdvice } from './insights'
import { profile, type Dataset, type Row } from './data'

function make(rows: Row[]): Dataset { const columns = [...new Set(rows.flatMap(r => Object.keys(r)))]; return { id: 't', name: 't', source: 't', rows, columns, version: 1 } }

const rows: Row[] = Array.from({ length: 12 }, (_, i) => ({ x: i, y: i * 2 + 1, c: i % 2 === 0 ? 'A' : 'B' }))

describe('pairRelations', () => {
  it('finds a perfect positive relation', () => {
    const rels = pairRelations(rows, ['x', 'y'])
    expect(rels[0].r).toBeCloseTo(1, 2)
    expect(rels[0].strength).toBe('strong')
  })
  it('returns no relation for zero variance', () => {
    const flat = Array.from({ length: 5 }, () => ({ a: 1, b: 2 }))
    expect(pairRelations(flat, ['a', 'b'])[0].r).toBeNull()
  })
})

describe('trendSeries', () => {
  it('reads a rising trend', () => {
    const t = trendSeries(rows, 'x', 'y', 'numeric')
    expect(t.verdict).toContain('rising')
    expect(t.points.length).toBe(12)
  })
  it('handles date x by month', () => {
    const drows: Row[] = [{ m: '2020-01-01', v: 1 }, { m: '2020-02-01', v: 2 }, { m: '2020-03-01', v: 3 }, { m: '2020-04-01', v: 4 }]
    const t = trendSeries(drows, 'm', 'v', 'date')
    expect(t.points.length).toBe(4)
    expect(t.points[0].label).toBe('2020-01')
  })
})

describe('distributionInsight + suggestedActions', () => {
  it('flags constant and missing columns with drop suggestions', () => {
    const ds = make([{ a: 1, b: null, c: 'x' }, { a: 1, b: null, c: 'y' }])
    const profs = ds.columns.map(c => profile(ds, c))
    const acts = suggestedActions(ds, profs)
    expect(acts.some(a => a.title.includes('constant'))).toBe(true)
    expect(acts.some(a => a.title.includes('empty column'))).toBe(true)
  })
  it('gives numeric shape advice', () => {
    const ds = make(rows)
    const d = distributionInsight(profile(ds, 'y'))
    expect(d.shape.length).toBeGreaterThan(0)
    expect(d.suggestion.length).toBeGreaterThan(0)
  })
})

describe('filterAdvice', () => {
  it('warns when nothing or everything passes', () => {
    const ds = make(rows)
    const p = profile(ds, 'x')
    expect(filterAdvice('x', p, 0, 12).text).toContain('keeps nothing')
    expect(filterAdvice('x', p, 12, 12).text).toContain('keeps every row')
  })
})
