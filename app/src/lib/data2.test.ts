import { describe, it, expect } from 'vitest'
import { inferType, parseDateValue, profile, joinPreflight, appendRows, buildDictionary, dictionaryToCSV, sampleDatasets, type Dataset, type Row } from './data'

function make(rows: Row[]): Dataset { const columns = [...new Set(rows.flatMap(r => Object.keys(r)))]; return { id: 't', name: 't', source: 't', rows, columns, version: 1 } }

describe('parseDateValue', () => {
  it('parses ISO dates in UTC without day shift', () => { const d = parseDateValue('2020-01-15'); expect(d?.toISOString().slice(0,10)).toBe('2020-01-15') })
  it('parses day-first DD/MM/YYYY', () => { const d = parseDateValue('15/01/2020'); expect(d?.toISOString().slice(0,10)).toBe('2020-01-15') })
  it('parses month-first when day is impossible as month', () => { const d = parseDateValue('01/15/2020'); expect(d?.getUTCMonth()).toBe(0); expect(d?.getUTCDate()).toBe(15) })
  it('returns null for non-dates', () => { expect(parseDateValue('hello')).toBeNull(); expect(parseDateValue(null)).toBeNull() })
})

describe('inferType', () => {
  it('detects DMY date columns from a sample, not only the first row', () => {
    const ds = make([{ d: 'garbage' }, { d: '15/01/2020' }, { d: '16/01/2020' }, { d: '17/01/2020' }])
    expect(inferType(ds.rows.map(r => r.d))).not.toBe('date') // 3/4 dates = 75% < 90% threshold
    const ds2 = make(Array.from({length: 20}, (_, i) => ({ d: (i === 0 ? 'garbage' : '15/01/2020') })))
    expect(inferType(ds2.rows.map(r => r.d))).toBe('date') // 19/20 >= 90%
  })
  it('keeps leading-zero codes as text', () => { expect(inferType(['001', '002', '003'])).not.toBe('numeric') })
})

describe('joinPreflight', () => {
  it('warns on type mismatch and case/space differences', () => {
    const l = make([{ id: 1, v: 'a' }, { id: 2, v: 'b' }])
    const r = make([{ id: ' 1 ', w: 9 }, { id: '2', w: 8 }])
    const w = joinPreflight(l, r, 'id', 'id')
    expect(w.some(x => x.text.includes('Key types differ'))).toBe(true)
    expect(w.some(x => x.text.includes('case or surrounding spaces'))).toBe(true)
  })
  it('warns on empty keys', () => {
    const l = make([{ id: null }, { id: '1' }])
    const r = make([{ id: '1' }])
    expect(joinPreflight(l, r, 'id', 'id').some(x => x.text.includes('empty'))).toBe(true)
  })
})

describe('appendRows', () => {
  it('stacks rows, pads missing columns and tags _source', () => {
    const a = make([{ id: '1', x: 1 }])
    const b = make([{ id: '2', y: 2 }])
    const { rows, columns } = appendRows(a, b, { id: 'id', y: 'y' })
    expect(rows.length).toBe(2)
    expect(columns).toContain('_source')
    expect(rows[1].y).toBe(2)
    expect(rows[0].y).toBeNull()
  })
})

describe('dictionary + samples', () => {
  it('builds a dictionary row per column', () => {
    const ds = make([{ a: 1, b: 'x' }, { a: 2, b: 'y' }])
    const d = buildDictionary(ds)
    expect(d.length).toBe(2)
    expect(dictionaryToCSV(ds).startsWith('\ufeff')).toBe(true)
  })
  it('sample data has a text Year in GDP and numeric Year elsewhere', () => {
    const s = sampleDatasets()
    expect(s.length).toBeGreaterThanOrEqual(3)
    expect(typeof s[0].rows[0].Year).toBe('string')
    expect(typeof s[1].rows[0].Year).toBe('number')
    expect(profile(s[1], 'Year').type).toBe('numeric')
  })
})
