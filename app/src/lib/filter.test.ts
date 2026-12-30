import { describe, it, expect } from 'vitest'
import { filterFromBar, applyFilter } from './filter'
import { profile, type Dataset, type Row } from './data'

function make(rows: Row[]): Dataset {
  const columns = [...new Set(rows.flatMap(r => Object.keys(r)))]
  return { id: 'test', name: 'test', source: 'test', rows, columns, version: 1 }
}

const numbers = make([
  { n: 0 }, { n: 5 }, { n: 10 }, { n: 20 }, { n: 30 }, { n: 40 }, { n: 50 },
  { n: 60 }, { n: 70 }, { n: 80 }, { n: 90 }, { n: 100 }, {},
])

describe('filterFromBar for numbers', () => {
  const p = profile(numbers, 'n')

  it('first bar keeps values from min up to but not including the next edge', () => {
    const f = filterFromBar(p, 0)!
    expect(f.col).toBe('n')
    expect(applyFilter(numbers.rows, f).map(r => r.n)).toEqual([0, 5])
  })

  it('last bar includes the maximum value', () => {
    const f = filterFromBar(p, 9)!
    expect(applyFilter(numbers.rows, f).map(r => r.n)).toEqual([90, 100])
  })

  it('every bar together covers every numeric row once', () => {
    const total = Array.from({ length: 10 }, (_, i) => applyFilter(numbers.rows, filterFromBar(p, i)).length)
      .reduce((a, b) => a + b, 0)
    expect(total).toBe(12) // the empty row is never matched
  })

  it('returns null for a missing bar index', () => {
    expect(filterFromBar(p, -1)).toBeNull()
    expect(filterFromBar(p, 10)).toBeNull()
  })
})

describe('filterFromBar for categories and dates', () => {
  it('matches one category value exactly', () => {
    const ds = make([{ city: 'Oslo' }, { city: 'Rome' }, { city: 'Oslo' }, { city: 'Lima' }])
    const p = profile(ds, 'city')
    const f = filterFromBar(p, 0)!
    expect(f.label).toBe('Oslo')
    expect(applyFilter(ds.rows, f).length).toBe(2)
  })

  it('matches one month of a date column', () => {
    const ds = make([{ day: '2020-01-15' }, { day: '2020-01-20' }, { day: '2020-02-03' }])
    const p = profile(ds, 'day')
    expect(p.type).toBe('date')
    const f = filterFromBar(p, 1)!
    expect(f.label).toBe('2020-02')
    expect(applyFilter(ds.rows, f).map(r => r.day)).toEqual(['2020-02-03'])
  })

  it('returns null when there is no bar for the index', () => {
    const ds = make([{ city: 'Oslo' }])
    expect(filterFromBar(profile(ds, 'city'), 5)).toBeNull()
  })
})

describe('filterFromBar for a constant column', () => {
  it('uses the top value list', () => {
    const ds = make([{ c: 'A' }, { c: 'A' }])
    const p = profile(ds, 'c')
    expect(p.type).toBe('constant')
    const f = filterFromBar(p, 0)!
    expect(applyFilter(ds.rows, f).length).toBe(2)
  })
})
