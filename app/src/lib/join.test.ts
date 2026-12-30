import { describe, it, expect } from 'vitest'
import { keyDiagnostics, type Dataset, type Row } from './data'
import { localJoinRows } from './join'

function make(rows: Row[]): Dataset {
  const columns = [...new Set(rows.flatMap(r => Object.keys(r)))]
  return { id: 'test', name: 'test', source: 'test', rows, columns, version: 1 }
}

// Left: 5 rows, key "1" appears twice, row with null key cannot match.
const left = make([
  { id: '1', city: 'Oslo' },
  { id: '2', city: 'Rome' },
  { id: '3', city: 'Lima' },
  { id: null, city: 'NullCity' },
  { id: '1', city: 'Bergen' },
])
// Right: 5 rows, key "1" appears twice, "9" and null never match.
const right = make([
  { id: '1', pop: 10 },
  { id: '1', pop: 11 },
  { id: '2', pop: 20 },
  { id: '9', pop: 90 },
  { id: null, pop: 0 },
])

describe('keyDiagnostics', () => {
  const diag = keyDiagnostics(left, right, 'id', 'id', 'inner')

  it('counts matched and unmatched rows, including rows with a missing key', () => {
    expect(diag.leftRows).toBe(5)
    expect(diag.rightRows).toBe(5)
    expect(diag.matchedLeft).toBe(3)
    expect(diag.unmatchedLeft).toBe(2)
    expect(diag.matchedPairs).toBe(5)
    expect(diag.unmatchedRight).toBe(2) // id "9" plus the null-key row
  })

  it('reports duplicate keys and fan-out per matched left row', () => {
    expect(diag.dupKeysLeft).toBe(1)
    expect(diag.dupKeysRight).toBe(1)
    expect(diag.fanOut).toBe(1.67) // 5 pairs / 3 matched left rows
  })

  it('changes projected rows for each join type', () => {
    expect(keyDiagnostics(left, right, 'id', 'id', 'inner').projectedRows).toBe(5)
    expect(keyDiagnostics(left, right, 'id', 'id', 'left').projectedRows).toBe(7)
    expect(keyDiagnostics(left, right, 'id', 'id', 'right').projectedRows).toBe(7)
    expect(keyDiagnostics(left, right, 'id', 'id', 'full').projectedRows).toBe(9)
  })
})

describe('localJoinRows', () => {
  it('returns the row count that keyDiagnostics projects, for every join type', () => {
    for (const type of ['inner', 'left', 'right', 'full']) {
      const projected = keyDiagnostics(left, right, 'id', 'id', type).projectedRows
      expect(localJoinRows(left, right, 'id', 'id', type).length).toBe(projected)
    }
  })

  it('right join keeps unmatched right rows and drops unmatched left rows', () => {
    const rows = localJoinRows(left, right, 'id', 'id', 'right')
    expect(rows.some(r => r.pop === 90)).toBe(true)   // unmatched right row is kept
    expect(rows.some(r => r.city === 'Lima')).toBe(false) // unmatched left row is dropped
    expect(rows.some(r => r.city === 'NullCity')).toBe(false)
    expect(rows.filter(r => r.city === 'Oslo').length).toBe(2) // matched left row appears twice
  })

  it('left join keeps unmatched left rows and drops unmatched right rows', () => {
    const rows = localJoinRows(left, right, 'id', 'id', 'left')
    expect(rows.some(r => r.city === 'Lima')).toBe(true)
    expect(rows.some(r => r.pop === 90)).toBe(false)
    expect(rows.filter(r => r.pop === 10 || r.pop === 11).length).toBe(4) // 2 left rows x 2 right rows
  })

  it('never matches rows with a missing key', () => {
    const rows = localJoinRows(left, right, 'id', 'id', 'inner')
    expect(rows.some(r => r.city === 'NullCity')).toBe(false)
    expect(rows.some(r => r.pop === 0)).toBe(false)
    expect(rows.length).toBe(5)
  })

  it('renames a column that exists on both sides', () => {
    const l = make([{ id: '1', name: 'left' }])
    const r = make([{ id: '1', name: 'right' }])
    const rows = localJoinRows(l, r, 'id', 'id', 'inner')
    expect(rows[0].name_r).toBe('right')
  })
})
